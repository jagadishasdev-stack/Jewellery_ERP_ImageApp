// src/components/SoldImageGrid.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { Preferences } from '@capacitor/preferences';
import {
  CircularProgress,
  Dialog,
  DialogContent,
  Box,
  Typography,
  useMediaQuery,
  useTheme,
  IconButton,
  Checkbox,
} from "@mui/material";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import Zoom from "react-medium-image-zoom";
import "react-medium-image-zoom/dist/styles.css";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Media } from "@capacitor-community/media"; // 👈 install this  final code need improvment
import {
  Share as ShareIcon,
  Edit as EditIcon,
  Info as InfoIcon,
} from "@mui/icons-material";
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Clipboard } from "@capacitor/clipboard";
import ImagePreviewDialog from "./ImagePreviewDialog";
import { isIOS, isAndroid } from "../utils/platform";
import { useImageSettings } from '../context/AppSettingsContext';
import { useInView } from 'react-intersection-observer';
import { ClosedCaptionIcon } from "lucide-react";

// const compressImage = (url, targetSizeKB = 30) => {
//   return new Promise((resolve, reject) => {
//     if (!url) return reject("No URL");

//     const img = new Image();
//     img.crossOrigin = "anonymous";

//     img.onload = () => {
//       const canvas = document.createElement("canvas");
//       const ctx = canvas.getContext("2d");

//       const maxWidth = 60;
//       const maxHeight = 60;
//       let { width, height } = img;

//       const aspectRatio = width / height;

//       if (aspectRatio > 1) {
//         width = Math.min(width, maxWidth);
//         height = width / aspectRatio;
//       } else {
//         height = Math.min(height, maxHeight);
//         width = height * aspectRatio;
//       }

//       canvas.width = Math.floor(width);
//       canvas.height = Math.floor(height);

//       ctx.imageSmoothingEnabled = false;
//       ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

//       const quality = 0.2; // one-shot compression
//       canvas.toBlob(
//         (blob) => {
//           if (!blob) return reject("Compression failed");
//           resolve(URL.createObjectURL(blob)); // ✅ only return compressed URL
//         },
//         "image/jpeg",
//         quality
//       );
//     };

//     img.onerror = () => reject("Invalid image URL");
//     img.src = url;
//     //console.log(img.src);
//   });
// };

// const compressImage = (url, targetSizeKB = 150) => {  // ✅ Increased target size
//   return new Promise((resolve, reject) => {
//     if (!url) return reject("No URL");

//     const img = new Image();
//     img.crossOrigin = "anonymous";

//     img.onload = () => {
//       const canvas = document.createElement("canvas");
//       const ctx = canvas.getContext("2d");

//       // ✅ BALANCED SETTINGS FOR MOBILE
//       const maxWidth = 250;    // ✅ Good for grid display (was 60)
//       const maxHeight = 250;   // ✅ Good for grid display (was 60)
//       let { width, height } = img;

//       const aspectRatio = width / height;

//       // Resize while maintaining aspect ratio
//       if (aspectRatio > 1) {
//         width = Math.min(width, maxWidth);
//         height = width / aspectRatio;
//       } else {
//         height = Math.min(height, maxHeight);
//         width = height * aspectRatio;
//       }

//       canvas.width = Math.floor(width);
//       canvas.height = Math.floor(height);

//       ctx.imageSmoothingEnabled = true;  // ✅ Smooth scaling (was false)
//       ctx.imageSmoothingQuality = 'medium';  // ✅ Better quality
//       ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

//       const quality = 0.65;  // ✅ 75% quality (was 0.2 = 20%)
//       canvas.toBlob(
//         (blob) => {
//           if (!blob) return reject("Compression failed");
//           resolve(URL.createObjectURL(blob));
//         },
//         "image/jpeg",
//         quality
//       );
//     };

//     img.onerror = () => reject("Invalid image URL");
//     img.src = url;
//   });
// };

const compressImage = (url, qualityPercent = 50) => {
  return new Promise((resolve, reject) => {
    if (!url) return reject("No URL");

    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      // ✅ Updated sizing based on quality
      let maxWidth, maxHeight;
      if (qualityPercent <= 25) {
        maxWidth = maxHeight = 60;
      } else if (qualityPercent <= 30) {
        maxWidth = maxHeight = 100;
      } else if (qualityPercent <= 40) {
        maxWidth = maxHeight = 200;
      } else if (qualityPercent <= 50) {
        maxWidth = maxHeight = 250;
      } else if (qualityPercent <= 70) {
        maxWidth = maxHeight = 350;
      } else if (qualityPercent <= 85) {
        maxWidth = maxHeight = 450;
      } else {
        maxWidth = maxHeight = 600;
      }

      let { width, height } = img;
      const aspectRatio = width / height;

      if (aspectRatio > 1) {
        width = Math.min(width, maxWidth);
        height = width / aspectRatio;
      } else {
        height = Math.min(height, maxHeight);
        width = height * aspectRatio;
      }

      canvas.width = Math.floor(width);
      canvas.height = Math.floor(height);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = qualityPercent > 70 ? 'high' : qualityPercent > 50 ? 'medium' : 'low';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const quality = qualityPercent / 100;

      canvas.toBlob(
        (blob) => {
          if (!blob) return reject("Compression failed");
          resolve(URL.createObjectURL(blob));
        },
        "image/jpeg",
        quality
      );
    };

    img.onerror = () => reject("Invalid image URL");
    img.src = url;
  });
};

const SoldImageGrid = ({
  tagno,
  item,
  lazyLoad = true,
  page,
  isSelectable = false,
  isSelected = false,
  onToggleSelect,
  allItems = [], // Array of all items for gallery
  currentItemIndex = -1, // Current item's index in allItems
}) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showPreview1, setShowPreview1] = useState(false);
 const [boxWidth] = useState(() => {
  const w = window.innerWidth;
  return w >= 390 ? 110 : w >= 360 ? 100 : 85;
});

  const [previewIndex, setPreviewIndex] = useState(0);

 // 👇 ADD THIS HERE
  const { ref, inView } = useInView({
    triggerOnce: true,
    rootMargin: '200px',
    threshold: 0.01,
  });


  const BASE_IMAGE_URL = "https://kumuduorderapp.blob.core.windows.net";
  const message = item?.message?.[0];
  const originalUrl = message?.blobUrl;
  const item_name = message?.itemname;
  const design_name = message?.designName;
  const purity = message?.purity;
  const grossWt = message?.gross_orig
    ? `${parseFloat(message.gross_orig).toFixed(3)}`
    : "";
  const netwt = message?.Netwt;
  const makingCharge = message?.making_charge || "";
  const storePath = `${message.storeid}-${message.branchid}`;
  const imageFilename = `I${message.item_id}-D${message.design_id}.jpg`;
  const rawImageUrl = `${BASE_IMAGE_URL}/${storePath}/${imageFilename}`;
const { settings } = useImageSettings();
  //✅ Memoized cache-busted URL
  const cacheBustedUrl = useMemo(
    () =>
      originalUrl
        ? `${originalUrl}${
            originalUrl.includes("?") ? "&" : "?"
          }t=${Date.now()}`
        : null,
    [originalUrl]
  );

  // if (error) return null;


  const [finalUrl, setFinalUrl] = useState(null);
  const [sourceType, setSourceType] = useState(null); // NEW

  // Long press refs
  const longPressTimer = useRef(null);
  const longPressMs = 600;
  const startPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
     if (!inView) return;
    let isMounted = true;
    const checkUrls = async () => {
      try {
        if (originalUrl) {
          const busted = `${originalUrl}${
            originalUrl.includes("?") ? "&" : "?"
          }t=${Date.now()}`;
          const compressedUrl = await compressImage(busted,settings.imageQuality);
          if (isMounted) {
            setFinalUrl(compressedUrl);
            setSourceType("original");

          }
          return;
        }
      } catch {}
if (settings.Dimage) {
      try {
        if (rawImageUrl) {
          const busted = `${rawImageUrl}?t=${Date.now()}`;
          const compressedUrl = await compressImage(busted,settings.imageQuality);
          if (isMounted) {
            setFinalUrl(compressedUrl);
            setSourceType("raw");

          }
          return;
        }
      } catch {}
    }
      // 3️⃣ Both failed
      if (isMounted) {
        setFinalUrl(null);
        setSourceType(null);
        setError(true);

      }
    };

    checkUrls();
    return () => {
      isMounted = false;
    };
  }, [originalUrl, rawImageUrl,settings.Dimage,inView]);

  // Prepare gallery images
  const galleryImages = useMemo(() => {
    if (!allItems || allItems.length === 0) {
      return [];
      
    }

    // 👇 Just pass raw data, NO verification here
    return allItems.map((itm, idx) => {
      const msg = itm?.message?.[0];
      const origUrl = msg?.blobUrl;
      const storePth = `${msg?.storeid}-${msg?.branchid}`;
      const imgFilename = `I${msg?.item_id}-D${msg?.design_id}.jpg`;
      const rawUrl = `${BASE_IMAGE_URL}/${storePth}/${imgFilename}`;

      return {
        tagno: itm.tagno,
        originalUrl: origUrl,
        rawImageUrl: rawUrl,
        message: msg,
        item: itm,
        originalIndex: idx,
      };
    });
  }, [allItems]);

  const handleImageClick = () => {
    if (error) return; // 👈 ADD THIS - don't open if image failed

    // 👇 FIND the index in filtered valid images
    const validIndex = galleryImages.findIndex(
      (img) => img.originalIndex === currentItemIndex
    );

    setPreviewIndex(validIndex >= 0 ? validIndex : 0);
    setShowPreview1(true);
  };

  // Handle navigation in preview
  const handleNavigate = (newIndex) => {
    setPreviewIndex(newIndex);
  };

  const handleShare = async () => {
    if (!Capacitor.isNativePlatform()) {
      alert("This feature only works in the mobile app");
      return;
    }

    let url = finalUrl;
    if (sourceType === "original") url = originalUrl;
    else if (sourceType === "raw") url = rawImageUrl;

    if (!url) {
      alert("Image not available to share");
      return;
    }

    // // ✅ Fetch jeweller name from localStorage
let storeData = null;

try {
  const { value } = await Preferences.get({ key: 'storeData' });
  storeData = value ? JSON.parse(value) : null;
} catch (e) {
  storeData = null;
}

const jewellerName = storeData?.Name || "KUMUDU IMAGE APP";



    try {
      // Fetch image
      const response = await fetch(url);
      if (!response.ok)
        throw new Error(`Failed to fetch image: ${response.status}`);
      const blob = await response.blob();

      // Convert Blob → Base64
      const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result.split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const fileName = `${tagno}_${Date.now()}.jpg`;

      // Save file in Cache dir
      await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
      });

      // ✅ Get native file URI
      const uriResult = await Filesystem.getUri({
        directory: Directory.Cache,
        path: fileName,
      });

      // ✅ Share with files[] (works with WhatsApp, Insta, etc.)
      await Share.share({
        title: "Share Image",
        text: `*Greeting from ${jewellerName}*\n${message?.itemname}\nGross Wt:${grossWt} g`,
        files: [uriResult.uri], // 🔑 this makes it work
        //dialogTitle: "Share Image",
      });

      // Optional cleanup
      setTimeout(async () => {
        try {
          await Filesystem.deleteFile({
            path: fileName,
            directory: Directory.Cache,
          });
        } catch {}
      }, 3000);
    } catch (error) {
      alert(`Failed to share image: ${error.message}`);
    }
  };


  const handleDownload = async () => {
    try {
      let url = sourceType === "original" ? originalUrl : rawImageUrl;
      if (!url) {
        alert("Image not available to download.");
        return;
      }

      // Fetch → Blob
      const response = await fetch(url);
      if (!response.ok)
        throw new Error(`Failed to fetch image: ${response.status}`);
      const blob = await response.blob();

      // Blob → Base64
      const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = reader.result.split(",")[1]; // strip "data:image/..;base64,"
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const fileName = `${tagno}.jpg`;

      if (Capacitor.isNativePlatform()) {
        // ✅ Save into Documents folder
        await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Documents,
          recursive: true,
        });

        alert("✅ Image saved to Documents folder.");
      } else {
        // Fallback for web browser
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        link.click();
      }
    } catch (error) {
      console.error("❌ Download failed:", error);
      alert("Failed to download image: " + error.message);
    }
  };

  const handleInfo = () => {
    // Add your info functionality here
    //console.log('Info clicked for item:', tagno);
    // You can show detailed info modal or navigate to info screen
    const infoText = `
Item Details:
Tag: ${tagno}
GrossWt / NewWt : ${grossWt} gms / ${netwt} gms
Pice cost:${makingCharge}
Item : ${message?.itemname}
Design: ${message?.designName}
Purity: ${message?.purity_name}
Store: ${message?.storeid}-${message?.branchid}
    `;
    alert(infoText);
  };

  

if (error) return null;

  return (
    <Box
    ref={ref} 
      sx={{
        width: `${boxWidth}px`,
        //width: "100%",      // ✅ take full width of react-window cell

        m: 0.5,
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Box
        sx={{
          width: "100%",
          height: `${boxWidth * 1.1}px`,
          //height: "100%",
          border: "1px solid #ddd",
          borderRadius: 1,
          overflow: "hidden",
          position: "relative",
        }}
      >
        {!loaded && !error && (
          <Box
            sx={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
            }}
          >
            <CircularProgress size={20} />
          </Box>
        )}

        {finalUrl && !error && (
          <img
            src={finalUrl} // ✅ Using memoized cache-busted URL
            alt={tagno}
            decoding="async"
            loading={lazyLoad ? "lazy" : "eager"}
            onLoad={() => setLoaded(true)}
            onError={() => {
              setError(true);
              setLoaded(false);
            }}
            onClick={() => setShowPreview(true)}
            //onClick={handleImageClick}  // 👈 CHANGE THIS LINE
            
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              //display: loaded ? "block" : "none",
              visibility: loaded ? "visible" : "hidden",
              cursor: "pointer",
            }}
          />
        )}

        {/* Checkbox overlay shown when page is in selection mode */}
        {isSelectable && (
          <Box
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.();
            }}
            sx={{
              position: "absolute",
              top: 2,
              left: 2,
              width: 26,
              height: 26,
              //borderRadius: "6px",
              //backgroundColor: isSelected ? "#1976d2" : "rgba(36, 184, 43, 0.9)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              //zIndex: 30,
              //boxShadow: 1,
            }}
          >
            <input
              type="checkbox"
              checked={isSelected}
              readOnly
              style={{
                width: 20,
                height: 20,
                transform: "scale(1.0)",
                accentColor: isSelected ? "#4be119ff" : undefined,
                cursor: "pointer",
                borderRadius: "50%",
              }}
            />
          </Box>
        )}

        {sourceType === "raw" && (
          <figcaption
            style={{
              position: "absolute",
              top: 4,
              right: 4,
              backgroundColor: "green",
              color: "white",
              fontSize: "10px",
              fontWeight: "bold",
              borderRadius: "3px",
              padding: "2px 4px",
            }}
          >
            D
          </figcaption>
        )}
      </Box>

      {!error && (
        <Box
          sx={{
            width: "100%",
            mt: 0.3,
            px: 0.5,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontWeight: "bold",
              fontSize: `${Math.max(boxWidth * 0.09, 7)}px`,
            }}
          >
            {tagno}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              fontWeight: "bold",
              fontSize: `${Math.max(boxWidth * 0.09, 7)}px`,
            }}
          >
            {/* {grossWt} */}
            {settings.mc_filter ? makingCharge : grossWt}
          </Typography>
        </Box>
      )}

      {/* <Dialog
        open={showPreview}
        onClose={() => setShowPreview(false)}
        fullWidth
        maxWidth="md"
        slotProps={{
          paper: {
            sx: {
              background: "transparent",
              boxShadow: "none",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              p: 0,
            },
          },
        }}
      >
        <DialogContent
          style={{
            padding: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            background: "rgba(0,0,0,0.85)",
            position: "relative",
          }}
        >
          <Box onClick={handleImageClick}>
            <img
              src={sourceType === "raw" ? rawImageUrl : cacheBustedUrl}
              alt="Preview"
              decoding="async"
              style={{
                maxWidth: "90vw",
                maxHeight: "80vh",
                objectFit: "contain",
              }}
            />
          </Box>

          <Box
            sx={{
              position: "absolute",
              bottom: 15,
              left: 0,
              right: 0, // 👈 make box full width
              display: "flex",
              justifyContent: "space-between", // 👈 left / middle / right
              alignItems: "center",
              px: 2, // padding left & right
              //backgroundColor: "rgba(0,0,0,0.7)",
            }}
          >
            <IconButton
              onClick={handleShare}
              sx={{
                color: "#07543a",
                backgroundColor: "rgba(255,255,255,0.86)",
                "&:hover": {
                  backgroundColor: "rgba(255,255,255,0.95)",
                },
              }}
              size="large"
            >
              <ShareIcon />
            </IconButton>

          {isAndroid() && (  <IconButton
              onClick={handleDownload}
              sx={{
                color: "#07543a",
                backgroundColor: "rgba(255,255,255,0.86)",
                "&:hover": {
                  backgroundColor: "rgba(255,255,255,0.95)",
                },
              }}
              size="large"
            >
              <FileDownloadIcon />
            </IconButton>)}

            <IconButton
              onClick={handleInfo}
              sx={{
                color: "#07543a",
                backgroundColor: "rgba(255, 255, 255, 0.86)",
                "&:hover": {
                  backgroundColor: "rgba(255, 255, 255, 0.95)",
                },
              }}
              size="large"
            >
              <InfoIcon />
            </IconButton>
          </Box>
        </DialogContent>
      </Dialog> */}
<Dialog
  open={showPreview}
  onClose={() => setShowPreview(false)}
  maxWidth="sm"  // ✅ Changed from "md" to "sm" for mobile-friendly size
  fullWidth
  slotProps={{
    paper: {
      sx: {
        background: "white",
        boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
        borderRadius: "12px",
        m: 2,
        maxWidth: "90vw",  // ✅ Added - max 90% of viewport width
        maxHeight: "85vh",  // ✅ Changed from 95vh to 85vh
      },
    },
  }}
>
  <DialogContent
    sx={{
      p: 0,
      display: "flex",
      flexDirection: "column",
      position: "relative",
      overflow: "hidden",
    }}
  >
    {/* Close button - Top Left */}
    <Box
      sx={{
        position: "absolute",
        top: 8,
        left: 8,
        zIndex: 10,
      }}
    >
      <IconButton
        onClick={() => setShowPreview(false)}
        sx={{
          color: "white",
          backgroundColor: "rgba(0,0,0,0.6)",
          "&:hover": {
            backgroundColor: "rgba(0,0,0,0.8)",
          },
        }}
        size="small"
      >
        <CloseRoundedIcon />
      </IconButton>
    </Box>

    {/* Action buttons - Top Right */}
    <Box
      sx={{
        position: "absolute",
        top: 8,
        right: 8,
        zIndex: 10,
        display: "flex",
        gap: 1,
      }}
    >
      {isAndroid() && (
        <IconButton
          onClick={handleDownload}
          sx={{
              color: "white",
          backgroundColor: "#07543a",
          "&:hover": {
            backgroundColor: "#064a31",
          },
          boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
          }}
          size="small"
        >
          <FileDownloadIcon fontSize="small" />
        </IconButton>
      )}
      <IconButton
        onClick={handleShare}
        sx={{
          color: "white",
          backgroundColor: "#07543a",
          "&:hover": {
            backgroundColor: "#064a31",
          },
          boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
        }}
        size="small"
      >
        <ShareIcon fontSize="small" />
      </IconButton>
    </Box>

    {/* Image Container */}
    <Box 
      onClick={handleImageClick}
      sx={{
        p: 1.5,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#f5f5f5",
        minHeight: "80px",
        maxHeight: "51vh",  // ✅ Added - limits image height
      }}
    >
      <img
        src={sourceType === "raw" ? rawImageUrl : cacheBustedUrl}
        alt="Preview"
        decoding="async"
        style={{
          maxWidth: "100%",
          maxHeight: "50vh",  // ✅ Changed from 70vh to 50vh
          width: "auto",
          height: "auto",
          objectFit: "contain",  // ✅ Maintains aspect ratio
          display: "block",
          borderRadius: "8px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
        }}
      />
    </Box>

    {/* Item Details - Bottom */}
    <Box
      sx={{
        backgroundColor: "white",
        borderTop: "2px solid #f0f0f0",
        px: 2,
        py: 1.5,
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 1.5,
          flexWrap: "wrap",
        }}
      >
       <Box sx={{ flex: 1, minWidth: "120px", maxWidth: "60%" }}>  {/* ✅ Added maxWidth */}
  <Typography
    variant="body2"
    sx={{
      color: "#333",
      fontWeight: "600",
      fontSize: "0.9rem",
      mb: 0.3,
      wordWrap: "break-word",  // ✅ Added - breaks long words
      overflowWrap: "break-word",  // ✅ Added - wraps text
      whiteSpace: "normal",  // ✅ Added - allows multi-line
    }}
  >
    {item_name}
  </Typography>
  <Typography
    variant="caption"
    sx={{
      color: "#666",
      fontSize: "0.8rem",
      wordWrap: "break-word",  // ✅ Added - breaks long words
      overflowWrap: "break-word",  // ✅ Added - wraps text
      whiteSpace: "normal",  // ✅ Added - allows multi-line
      display: "block",  // ✅ Added - ensures proper block display
    }}
  >
    {design_name} • {message?.purity_name}
  </Typography>
</Box>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            // flexDirection:"column",
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              display: "flex",
              textAlign: "right",
              flexDirection:"column",
            }}
          >
            <Typography
              variant="body2"
              sx={{
                color: "#333",
                fontWeight: "bold",
                fontSize: "0.9rem",
              }}
            >
              {tagno}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: "#666",
                fontSize: "0.8rem",
              }}
            >
              {grossWt} g {netwt && `/ ${netwt} g`}
            </Typography>
           {settings.mc_filter &&( <Typography
              variant="caption"
              sx={{
                color: "#666",
                fontSize: "0.8rem",
              }}
            >
              MC:{makingCharge}
            </Typography>)}
          </Box>

          {/* {isAndroid() &&  && (
            <IconButton
              onClick={handleDownload}
              sx={{
                color: "white",
                backgroundColor: "#07543a",
                "&:hover": {
                  backgroundColor: "#064a31",
                },
                padding: "6px",
              }}
              size="small"
            >
              <FileDownloadIcon fontSize="small" />
            </IconButton>
          )} */}
        </Box>
      </Box>
    </Box>
  </DialogContent>
</Dialog>
      <ImagePreviewDialog
        open={showPreview1}
        onClose={() => setShowPreview1(false)}
        currentIndex={previewIndex}
        images={galleryImages}
        onNavigate={handleNavigate}
      />
    </Box>
  );
};

//export default SoldImageGrid;
export default React.memo(SoldImageGrid, (prevProps, nextProps) => {
  // Re-render when page changes or selection flags for this item change or when item reference changes
  return (
    prevProps.page === nextProps.page &&
    prevProps.isSelectable === nextProps.isSelectable &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.tagno === nextProps.tagno
  );
});
