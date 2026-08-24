import React, { useState, useRef, useEffect, useCallback } from "react";
import erpApi from "../api/erpApi";
import {
  Box,
  Button,
  CircularProgress,
  Grid,
  TextField,
  Typography,
  Card,
  CardMedia,
  IconButton,
  InputAdornment,
  Dialog,
  Fade,
} from "@mui/material";
import { PhotoCamera, CheckCircle, Search, QrCodeScanner } from "@mui/icons-material";
import CropIcon from "@mui/icons-material/Crop";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import QRScannerDialog from "./QRScannerDialog";
import { Close, ArrowBackIos, ArrowForwardIos } from "@mui/icons-material";
import PhotoPickerModal from "./PhotoPickerModal";
import ImageCropper from "./ImageCropper";

const IMAGE_KEYS = ["img1", "img2", "img3", "img4"];

// ─── Thumb width + gap (px) used to compute center-scroll offset ────────────
const THUMB_W = 68;
const THUMB_GAP = 10;

// erpApi's baseURL is the API root (".../api"); uploaded images are served
// from the server's static root, so strip the "/api" suffix to get the
// origin used to resolve the relative "/uploads/..." paths the server hands back.
const ERP_ORIGIN = (erpApi.defaults.baseURL || "").replace(/\/api\/?$/, "");
const resolveImageUrl = (url) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${ERP_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
};

const MultiImage = () => {
  const [tagNo, setTagNo]             = useState("");
  const [scannedTag, setScannedTag]   = useState("");
  const [dataRes, setDataRes]         = useState(null);
  const [loading, setLoading]         = useState(false);
  const [statusMsg, setStatusMsg]     = useState("");

  const [showPicker, setShowPicker]   = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null);

  const [previewUrls, setPreviewUrls] = useState({ img1: "", img2: "", img3: "", img4: "" });
  const [images, setImages]           = useState({ img1: null, img2: null, img3: null, img4: null });
  const [uploading, setUploading]     = useState({ img1: false, img2: false, img3: false, img4: false });
  const [showSuccess, setShowSuccess] = useState({ img1: false, img2: false, img3: false, img4: false });
  const [uploadingAll, setUploadingAll] = useState(false);

  const [cropperState, setCropperState] = useState({ open: false, src: "", target: "" });

  const [previewOpen, setPreviewOpen]         = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  // Separate "visible" index for the main image so we can animate between them
  const [displayedIndex, setDisplayedIndex]   = useState(0);
  const [imgVisible, setImgVisible]           = useState(true);   // controls Fade on main image

  const [scannerOpen, setScannerOpen] = useState(false);
  const scannerRef  = useRef(null);
  const thumbsRef   = useRef(null); // ref for the thumbnail scroll container

  // ─── Helpers ────────────────────────────────────────────────────────────────
  const getAvailableImages = useCallback(() =>
    IMAGE_KEYS
      .map((key) => ({ key, url: previewUrls[key] }))
      .filter((img) => img.url),
  [previewUrls]);

  // ─── Fetch ──────────────────────────────────────────────────────────────────
  // Old PHP flow: POST ?action=getRFIDDataalpha_new {tagno:[tag]} → {message:[{blobUrl,...}]},
  // then guessed 3 extra filenames (_IMG1/_IMG2/_IMG3) and HEAD-checked each.
  // New flow: GET /catalog/search?tag= to resolve the RFID tag to an Article_Number,
  // then GET /catalog/item/:barcode for the full record + its authoritative
  // tbl_product_images list (no more filename-guessing/HEAD-checking needed).
  const fetchData = async (tag) => {
    setLoading(true);
    setStatusMsg("");
    setDataRes(null);
    setPreviewUrls({ img1: "", img2: "", img3: "", img4: "" });
    setImages({ img1: null, img2: null, img3: null, img4: null });

    try {
      const searchRes = await erpApi.get("/catalog/search", { params: { tag, limit: 1 } });
      const items = searchRes.data?.data?.items || [];
      if (!items.length) { setStatusMsg("Invalid Tag Number"); return; }

      const barcode = items[0].Article_Number;
      const detailRes = await erpApi.get(`/catalog/item/${barcode}`);
      const item = detailRes.data?.data;
      if (!item) { setStatusMsg("Invalid Tag Number"); return; }

      setDataRes(item);
      setStatusMsg("Valid Tag Number");

      const sortedImages = [...(item.images || [])].sort(
        (a, b) => (a.Sort_Order ?? 0) - (b.Sort_Order ?? 0)
      );
      const urls = { img1: "", img2: "", img3: "", img4: "" };
      IMAGE_KEYS.forEach((key, idx) => {
        if (sortedImages[idx]) urls[key] = resolveImageUrl(sortedImages[idx].Image_URL);
      });
      if (!sortedImages.length && item.Product_Image_URL) {
        urls.img1 = resolveImageUrl(item.Product_Image_URL);
      }
      setPreviewUrls(urls);
    } catch (err) {
      console.error(err);
      setStatusMsg("Error fetching data");
    } finally {
      setLoading(false);
    }
  };

  const handleFetch = () => {
    if (!tagNo) return alert("Please enter a tag number");
    setScannedTag(tagNo);
    fetchData(tagNo);
  };

  const handleScanSuccess = (decodedText) => {
    setScannerOpen(false);
    setTagNo(decodedText);
    setScannedTag(decodedText);
    fetchData(decodedText);
  };

  useEffect(() => {
    return () => {
      try { scannerRef.current?.clear(); } catch {}
    };
  }, []);

  // ─── Upload helpers ──────────────────────────────────────────────────────────
  const fileNameForType = (type) => {
    const tag = scannedTag.toUpperCase();
    switch (type) {
      case "img1": return `${tag}.jpg`;
      case "img2": return `${tag}_IMG1.jpg`;
      case "img3": return `${tag}_IMG2.jpg`;
      case "img4": return `${tag}_IMG3.jpg`;
      default:     return `${tag}.jpg`;
    }
  };

  // Old flow: separate direct call to the Azure blob-storage backend
  // (`${REACT_APP_IMAGE_UPLOAD}/api/admin/uploadimagetoblob`) keyed by a
  // `${store_id}-${branch_id}` container name. New flow: ERP's own
  // POST /catalog/upload-image, linked directly to the ornament by
  // article_number — no separate blob container concept needed anymore.
  const uploadOne = async (type) => {
    const file        = images[type];
    const itemDetails = dataRes;
    if (!file || !itemDetails) return false;

    const fileName  = fileNameForType(type);
    const sortOrder = IMAGE_KEYS.indexOf(type);

    try {
      setUploading((p) => ({ ...p, [type]: true }));
      const formData = new FormData();
      formData.append("image", file, fileName);
      formData.append("article_number", itemDetails.Article_Number);
      formData.append("sort_order", sortOrder);
      formData.append("image_type", type);

      const res = await erpApi.post("/catalog/upload-image", formData);

      const ok = !!res.data?.success;

      if (ok) {
        const uploadedUrl = res.data?.data?.url;
        if (uploadedUrl) {
          setPreviewUrls((p) => ({ ...p, [type]: resolveImageUrl(uploadedUrl) }));
        }
        setShowSuccess((p) => ({ ...p, [type]: true }));
        setTimeout(() => setShowSuccess((p) => ({ ...p, [type]: false })), 1500);
        return true;
      }
      return false;
    } catch (err) {
      console.error(err);
      return false;
    } finally {
      setUploading((p) => ({ ...p, [type]: false }));
    }
  };

  const handleUpload = async (type) => {
    if (!images[type]) return alert("Please select an image first");
    if (!dataRes)      return alert("No item data found");
    const ok = await uploadOne(type);
    if (!ok) alert("Upload failed");
  };

  const handleUploadAll = async () => {
    if (!dataRes) return alert("No item data found");
    const toUpload = IMAGE_KEYS.filter((t) => images[t]);
    if (!toUpload.length) return alert("Please select at least one image first");

    setUploadingAll(true);
    let failed = 0;
    for (const type of toUpload) {
      const ok = await uploadOne(type);
      if (!ok) failed++;
    }
    setUploadingAll(false);
    if (failed) alert(`${failed} image(s) failed to upload. Please retry those.`);
  };

  // ─── Photo capture ───────────────────────────────────────────────────────────
  const handlePhotoCapture = async (dataUrl) => {
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], "captured_image.jpg", { type: "image/jpeg" });
      setImages((p)      => ({ ...p, [pickerTarget]: file }));
      setPreviewUrls((p) => ({ ...p, [pickerTarget]: dataUrl }));
      setShowPicker(false);
    } catch {
      alert("Failed to process image");
    }
  };

  // ─── Preview: animated image switch ─────────────────────────────────────────
  // When selectedImageIndex changes, fade out → update displayedIndex → fade in
  useEffect(() => {
    if (!previewOpen) return;
    setImgVisible(false);
    const t = setTimeout(() => {
      setDisplayedIndex(selectedImageIndex);
      setImgVisible(true);
    }, 160); // matches transition duration below
    return () => clearTimeout(t);
  }, [selectedImageIndex, previewOpen]);

  // Sync displayedIndex when dialog first opens
  useEffect(() => {
    if (previewOpen) {
      setDisplayedIndex(selectedImageIndex);
      setImgVisible(true);
    }
  }, [previewOpen]); // eslint-disable-line

  // ─── Thumbnail auto-scroll: keep selected thumb centered ────────────────────
  useEffect(() => {
    if (!previewOpen || !thumbsRef.current) return;
    const container = thumbsRef.current;
    // offset to center the active thumb
    const offset =
      selectedImageIndex * (THUMB_W + THUMB_GAP) -
      container.clientWidth / 2 +
      THUMB_W / 2;
    container.scrollTo({ left: offset, behavior: "smooth" });
  }, [selectedImageIndex, previewOpen]);

  // ─── Preview dialog navigation ───────────────────────────────────────────────
  const availableImages = getAvailableImages();
  const handlePrev = () =>
    setSelectedImageIndex((p) => (p === 0 ? availableImages.length - 1 : p - 1));
  const handleNext = () =>
    setSelectedImageIndex((p) => (p === availableImages.length - 1 ? 0 : p + 1));

  const openPreview = (key) => {
    const idx = availableImages.findIndex((img) => img.key === key);
    setSelectedImageIndex(idx);
    setDisplayedIndex(idx);
    setImgVisible(true);
    setPreviewOpen(true);
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <>
      <QRScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />

      {/* ── Full-Screen Image Preview Dialog ── */}
      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        fullScreen
        // No TransitionComponent override → uses MUI default Fade, which avoids
        // the "background flash" because the dialog mounts/unmounts with opacity
        sx={{
          "& .MuiDialog-paper": {
            bgcolor: "black",
            // ensure dialog paper itself never shows white flash
            background: "black",
          },
        }}
      >
        {/* Black backdrop layer so main page NEVER shows through during transitions */}
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            bgcolor: "black",
            zIndex: 0,
          }}
        />

        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            height: "100%",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Close button */}
          <IconButton
            onClick={() => setPreviewOpen(false)}
            sx={{
              position: "absolute",
              top: 50,
              left: 16,
              bgcolor: "rgba(255,255,255,0.9)",
              zIndex: 3,
              "&:hover": { bgcolor: "white" },
            }}
          >
            <Close />
          </IconButton>

          {/* Image counter top-right */}
          <Box
            sx={{
              position: "absolute",
              top: 54,
              right: 16,
              zIndex: 3,
              bgcolor: "rgba(0,0,0,0.55)",
              borderRadius: 4,
              px: 1.5,
              py: 0.4,
            }}
          >
            <Typography sx={{ color: "white", fontSize: 13, fontWeight: 500 }}>
              {selectedImageIndex + 1} / {availableImages.length}
            </Typography>
          </Box>

          {/* ── Main Image area with cross-fade animation ── */}
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              p: 2,
              pt: 10,
              pb: 2,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <Fade in={imgVisible} timeout={160}>
              <img
                key={displayedIndex}
                src={availableImages[displayedIndex]?.url}
                alt="Preview"
                style={{
                  maxWidth: "100%",
                  maxHeight: "100%",
                  objectFit: "contain",
                  display: "block",
                }}
              />
            </Fade>
          </Box>

          {/* ── Bottom thumbnail strip ── */}
          <Box
            sx={{
              bgcolor: "rgba(0,0,0,0.88)",
              pt: 1.5,
              pb: 2.5,
              px: 1,
              display: "flex",
              alignItems: "center",
              gap: 0.5,
            }}
          >
            {/* Prev arrow */}
            <IconButton
              onClick={handlePrev}
              disabled={availableImages.length <= 1}
              sx={{ color: "white", flexShrink: 0, p: 0.5 }}
            >
              <ArrowBackIos fontSize="small" />
            </IconButton>

            {/* Scrollable thumb row */}
            <Box
              ref={thumbsRef}
              sx={{
                flex: 1,
                display: "flex",
                gap: `${THUMB_GAP}px`,
                overflowX: "auto",
                alignItems: "center",
                py: 1,
                px: 1,
                scrollSnapType: "x mandatory",
                // hide scrollbar on all browsers
                "&::-webkit-scrollbar": { display: "none" },
                scrollbarWidth: "none",
                msOverflowStyle: "none",
              }}
            >
              {availableImages.map((img, idx) => {
                const isActive = selectedImageIndex === idx;
                return (
                  <Box
                    key={img.key}
                    onClick={() => setSelectedImageIndex(idx)}
                    sx={{
                      width:    `${THUMB_W}px`,
                      height:   `${THUMB_W}px`,
                      flexShrink: 0,
                      scrollSnapAlign: "center",
                      borderRadius: "10px",
                      overflow: "hidden",
                      cursor: "pointer",
                      // active state: white border + subtle scale-up
                      border: isActive
                        ? "2.5px solid #ffffff"
                        : "2px solid rgba(255,255,255,0.25)",
                      opacity:   isActive ? 1 : 0.5,
                      transform: isActive ? "scale(1.08)" : "scale(1)",
                      transition: "transform 0.2s ease, opacity 0.2s ease, border 0.2s ease",
                      boxShadow: isActive ? "0 0 10px rgba(255,255,255,0.35)" : "none",
                    }}
                  >
                    <img
                      src={img.url}
                      alt={`Thumb ${idx + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </Box>
                );
              })}
            </Box>

            {/* Next arrow */}
            <IconButton
              onClick={handleNext}
              disabled={availableImages.length <= 1}
              sx={{ color: "white", flexShrink: 0, p: 0.5 }}
            >
              <ArrowForwardIos fontSize="small" />
            </IconButton>
          </Box>
        </Box>
      </Dialog>

      {/* ── Main page ── */}
      {!scannerOpen && (
        <>
          {/* Search bar */}
          <TextField
            type="search"
            placeholder="Search Tag..."
            variant="outlined"
            value={tagNo}
            onChange={(e) => setTagNo(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleFetch(); } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <IconButton
                      onClick={handleFetch}
                      edge="start"
                      size="small"
                      sx={{ color: (t) => t.palette.mode === "light" ? "#07543a" : "#8b9aff" }}
                    >
                      <Search />
                    </IconButton>
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setScannerOpen(true)}
                      edge="end"
                      size="small"
                      sx={{
                        bgcolor: (t) =>
                          t.palette.mode === "light" ? "rgba(102,126,234,0.1)" : "rgba(139,154,255,0.1)",
                        color: (t) =>
                          t.palette.mode === "light" ? "#0abb5dff" : "#8b9aff",
                        "&:hover": {
                          bgcolor: (t) =>
                            t.palette.mode === "light" ? "rgba(83,114,90,0.2)" : "rgba(139,154,255,0.2)",
                        },
                        padding: "14px",
                        marginRight: "-10px",
                      }}
                    >
                      <QrCodeScanner />
                    </IconButton>
                  </InputAdornment>
                ),
                sx: {
                  borderRadius: 8,
                  backgroundColor: (t) =>
                    t.palette.mode === "light" ? "#fafbfbff" : "#403f3fff",
                  boxShadow: 3,
                },
              },
              htmlInput: { enterKeyHint: "search" },
            }}
            fullWidth
            sx={{ mb: 2 }}
          />

          {loading && (
            <Box sx={{ display: "flex", justifyContent: "center", my: 2 }}>
              <CircularProgress size={28} />
            </Box>
          )}

          {statusMsg && (
            <Typography
              align="center"
              sx={{ mb: 2 }}
              color={statusMsg === "Valid Tag Number" ? "green" : "red"}
              fontWeight="bold"
            >
              {statusMsg !== "Valid Tag Number" && `${statusMsg}: ${scannedTag}`}
            </Typography>
          )}

{/* ── Image Cards ── */}
{statusMsg === "Valid Tag Number" && (
  <>
    {/* ── Section header ── */}
    <Box sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      mb: 1.5,
      mt: 0.5,
    }}>
      <Typography sx={{
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: 1.2,
        textTransform: "uppercase",
        color: (t) => t.palette.mode === "light" ? "#07543a" : "#8b9aff",
      }}>
        Product Images
      </Typography>
      <Typography sx={{
        fontSize: 11,
        color: "text.secondary",
        fontWeight: 500,
      }}>
        {Object.values(previewUrls).filter(Boolean).length} / 4 added
      </Typography>
    </Box>

    {/* ── Cards grid ── */}
    <Box sx={{
      display: "flex",
      flexWrap: "wrap",
      gap: 1.5,
      justifyContent: "center",
    }}>
      {IMAGE_KEYS.map((type, idx) => {
        const isUploading = uploading[type];
        const isSuccess   = showSuccess[type];
        const hasImage    = !!previewUrls[type];
        const hasFile     = !!images[type];

        return (
          <Box key={type} sx={{ width: "calc(50% - 6px)", maxWidth: 160 }}>

            {/* ── Card ── */}
            <Card
              onClick={() => {
                if (hasImage) {
                  openPreview(type);
                } else {
                  setPickerTarget(type);
                  setShowPicker(true);
                }
              }}
              sx={{
                borderRadius: "16px",
                position: "relative",
                width: "100%",
                height: 155,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                cursor: "pointer",
                overflow: "hidden",
                flexShrink: 0,
                // Premium layered shadow
                boxShadow: hasImage
                  ? "0 4px 20px rgba(0,0,0,0.13), 0 1px 4px rgba(0,0,0,0.08)"
                  : "0 2px 8px rgba(0,0,0,0.07), 0 1px 3px rgba(0,0,0,0.05)",
                // Dashed border when empty
                border: hasImage
                  ? "none"
                  : (t) => `1.5px dashed ${t.palette.mode === "light" ? "#c8d8d0" : "#3a3f4a"}`,
                bgcolor: hasImage
                  ? "#000"
                  : (t) => t.palette.mode === "light" ? "#f7faf9" : "#23272f",
                transition: "box-shadow 0.2s ease, transform 0.15s ease",
                "&:active": {
                  transform: "scale(0.97)",
                },
              }}
            >
              {/* ── Uploading spinner overlay ── */}
              {isUploading && (
                <Box sx={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 4,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 0.8,
                  bgcolor: "rgba(0,0,0,0.45)",
                  borderRadius: "16px",
                }}>
                  <CircularProgress
                    size={32}
                    thickness={3.5}
                    sx={{ color: "white" }}
                  />
                  <Typography sx={{
                    color: "white",
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: 0.5,
                  }}>
                    Uploading...
                  </Typography>
                </Box>
              )}

              {/* ── Success overlay ── */}
              {isSuccess && (
                <Box sx={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 4,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 0.5,
                  bgcolor: "rgba(7,84,58,0.82)",
                  borderRadius: "16px",
                }}>
                  <CheckCircle sx={{ color: "white", fontSize: 36 }} />
                  <Typography sx={{
                    color: "white",
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: 0.5,
                  }}>
                    Uploaded!
  </Typography>
                </Box>
              )}

              {hasImage ? (
                <>
                  {/* Image */}
                  <CardMedia
                    component="img"
                    image={previewUrls[type]}
                    alt={`Image ${idx + 1}`}
                    sx={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />

                  {/* Gradient overlay at bottom for label */}
                  <Box sx={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: "38%",
                    background: "linear-gradient(to top, rgba(0,0,0,0.55) 0%, transparent 100%)",
                    zIndex: 1,
                    borderRadius: "0 0 16px 16px",
                  }} />

                  {/* Image label bottom-left */}
                  <Typography sx={{
                    position: "absolute",
                    bottom: 6,
                    left: 8,
                    zIndex: 2,
                    color: "white",
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: 0.4,
                  }}>
                    IMG {idx + 1}
                  </Typography>

                  {/* ── Top action row ── */}
                  {/* Camera — change photo */}
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPickerTarget(type);
                      setShowPicker(true);
                    }}
                    sx={{
                      position: "absolute",
                      top: 6,
                      right: 6,
                      zIndex: 3,
                      bgcolor: "rgba(255,255,255,0.92)",
                      backdropFilter: "blur(4px)",
                      width: 28,
                      height: 28,
                      "&:hover": { bgcolor: "white", transform: "scale(1.1)" },
                      transition: "transform 0.15s ease",
                      boxShadow: "0 1px 4px rgba(0,0,0,0.18)",
                    }}
                  >
                    <PhotoCamera sx={{ fill: "#07543a", fontSize: 14 }} />
                  </IconButton>

                  {/* Crop */}
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCropperState({ open: true, src: previewUrls[type], target: type });
                    }}
                    sx={{
                      position: "absolute",
                      top: 6,
                      left: 6,
                      zIndex: 3,
                      bgcolor: "rgba(255,255,255,0.92)",
                      backdropFilter: "blur(4px)",
                      width: 28,
                      height: 28,
                      "&:hover": { bgcolor: "white", transform: "scale(1.1)" },
                      transition: "transform 0.15s ease",
                      boxShadow: "0 1px 4px rgba(0,0,0,0.18)",
                    }}
                  >
                    <CropIcon sx={{ fill: "#07543a", fontSize: 14 }} />
                  </IconButton>

                  
                  
                </>
              ) : (
                /* ── Empty slot ── */
                <Box sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 0.8,
                  px: 1,
                  pointerEvents: "none",
                }}>
                  {/* Icon circle */}
                  <Box sx={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    bgcolor: (t) => t.palette.mode === "light" ? "#e8f4f0" : "#2a3040",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>
                    <PhotoCamera sx={{
                      fontSize: 22,
                      color: (t) => t.palette.mode === "light" ? "#07543a" : "#8b9aff",
                      opacity: 0.7,
                    }} />
                  </Box>
                  <Typography sx={{
                    fontSize: 10,
                    fontWeight: 600,
                    color: "text.secondary",
                    letterSpacing: 0.3,
                    textAlign: "center",
                    lineHeight: 1.3,
                  }}>
                    Tap to add{"\n"}Image {idx + 1}
                  </Typography>
                </Box>
              )}
            </Card>

            {/* ── Upload button ── */}
            <Button
              onClick={() => handleUpload(type)}
              fullWidth
              variant={hasFile && !isSuccess ? "contained" : "outlined"}
              sx={{
                mt: 0.8,
                borderRadius: "10px",
                fontWeight: 600,
                fontSize: 11,
                height: 34,
                minHeight: 34,
                letterSpacing: 0.4,
                textTransform: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.5,
                transition: "all 0.2s ease",
                ...(isSuccess
                  ? {
                      bgcolor: "#07543a",
                      color: "white",
                      borderColor: "#07543a",
                      "&:hover": { bgcolor: "#07543a" },
                    }
                  : hasFile
                  ? {
                      bgcolor: "#1976d2",
                      color: "white",
                      boxShadow: "0 2px 8px rgba(25,118,210,0.35)",
                      "&:hover": { bgcolor: "#125ea3" },
                    }
                  : {
                      borderColor: (t) =>
                        t.palette.mode === "light" ? "#c8d8d0" : "#3a3f4a",
                      color: "text.secondary",
                      bgcolor: "transparent",
                      "&:hover": { borderColor: "#1976d2", color: "#1976d2" },
                    }),
              }}
            >
              {isUploading ? (
                <CircularProgress size={14} color="inherit" />
              ) : isSuccess ? (
                <>
                  <CheckCircle sx={{ fontSize: 13 }} />
                  Done
                </>
              ) : (
                "Upload"
              )}
            </Button>
          </Box>
        );
      })}
    </Box>

    {/* ── Upload All ── */}
    <Button
      onClick={handleUploadAll}
      fullWidth
      variant="contained"
      disabled={uploadingAll}
      sx={{
        mt: 2,
        height: 46,
        minHeight: 46,
        borderRadius: "14px",
        fontWeight: 700,
        fontSize: 13,
        letterSpacing: 0.6,
        textTransform: "none",
        bgcolor: "#07543a",
        background: "linear-gradient(135deg, #07543a 0%, #0a7a54 100%)",
        boxShadow: "0 4px 16px rgba(7,84,58,0.30)",
        "&:hover": {
          background: "linear-gradient(135deg, #053f2c 0%, #07543a 100%)",
          boxShadow: "0 6px 20px rgba(7,84,58,0.40)",
        },
        "&:disabled": {
          background: "rgba(0,0,0,0.12)",
          boxShadow: "none",
        },
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 1,
      }}
    >
      {uploadingAll ? (
        <>
          <CircularProgress size={18} thickness={3} sx={{ color: "rgba(255,255,255,0.8)" }} />
          <Typography sx={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>
            Uploading all images...
          </Typography>
        </>
      ) : (
        <>
          <CloudUploadIcon sx={{ fontSize: 18 }} />
          Upload All Images
        </>
      )}
    </Button>
  </>
)}

          <PhotoPickerModal
            open={showPicker}
            onClose={() => setShowPicker(false)}
            onPick={handlePhotoCapture}
          />

          {cropperState.open && (
            <ImageCropper
              image={cropperState.src}
              onDone={(croppedImg) => {
                if (croppedImg) {
                  setPreviewUrls((p) => ({ ...p, [cropperState.target]: croppedImg }));
                  fetch(croppedImg)
                    .then((r) => r.blob())
                    .then((blob) => {
                      const file = new File([blob], `cropped_${cropperState.target}.jpg`, {
                        type: "image/jpeg",
                      });
                      setImages((p) => ({ ...p, [cropperState.target]: file }));
                    });
                }
                setCropperState({ open: false, src: "", target: "" });
              }}
              onClose={() => setCropperState({ open: false, src: "", target: "" })}
            />
          )}

          {/* Item details */}
          {dataRes && (
            <Box
              sx={{
                mt: 3,
                p: 2,
                backgroundColor: (t) =>
                  t.palette.mode === "light" ? "#eaf0ee" : "#403f3fff",
                borderRadius: 3,
                boxShadow: 3,
              }}
            >
              <Typography fontSize={14}><b>Tag No:</b>      {dataRes.RFID_Tag || scannedTag}</Typography>
              <Typography fontSize={14}><b>Item Name:</b>   {dataRes.Type_Name || "-"}</Typography>
              <Typography fontSize={14}>
                <b>Gross Wt:</b>{" "}
                {dataRes.Gross_Weight != null
                  ? Number(dataRes.Gross_Weight).toFixed(3)
                  : "-"}
              </Typography>
              <Typography fontSize={14}><b>Design Name:</b> {dataRes.Design_Name || "-"}</Typography>
            </Box>
          )}
        </>
      )}
    </>
  );
};

export default MultiImage;