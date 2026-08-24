import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  IconButton,
  Card,
  Typography,
  CircularProgress,
  Pagination,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Button,
  Dialog,
  DialogContent,
  DialogActions,
  Stack,
  Divider,
  Skeleton,
  Chip,
  Alert,
} from "@mui/material";
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  Visibility as ViewIcon,
  ImageNotSupported as NoImageIcon,
  Refresh as RefreshIcon,
  ArrowBack as ArrowBackIcon,
  Close as CloseIcon,
  AddAPhoto as AddAPhotoIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  Delete as DeleteIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import {
  listStock,
  getStockDetail,
  toAbsoluteImageUrl,
  uploadStockImage,
  setPrimaryImage,
  deleteStockImage,
} from "../../api/stockApi";
import PhotoPickerModal from "../PhotoPickerModal";
import { useSafeAreaTop, useSafeAreaBottom } from "../../utils/safeArea";
import ExhibitionNav from "./ExhibitionNav";

// ─────────────────────────────────────────────────────────────────
// Design Tokens (unchanged from the original screen)
// ─────────────────────────────────────────────────────────────────
const C = {
  forest: "#1a5f3f",
  forestDark: "#0e3d28",
  forestMid: "#246b47",
  forestTint: "#f0f9f4",
  forestMute: "#c8e6d4",
  ink: "#0f1a14",
  slate: "#4a5c54",
  mist: "#8fa49a",
  fog: "#cdddd5",
  paper: "#f7faf8",
  cream: "#fafaf7",
  white: "#ffffff",
  gold: "#b8902a",
  goldLight: "#f5ead0",
  border: "#e4ede8",
  borderDark: "#c8d8d0",
  errorFg: "#dc2626",
  errorBg: "#fee2e2",
  soldFg: "#7c2d12",
  soldBg: "#ffedd5",
};

const fmt = {
  weight: (w) => `${(Number(w) || 0).toFixed(2)}g`,
  money: (v) => `₹${(Number(v) || 0).toLocaleString("en-IN")}`,
};

// ─────────────────────────────────────────────────────────────────
// StockImage — real HTTP image now, not a local filesystem path
// ─────────────────────────────────────────────────────────────────
const StockImage = React.memo(function StockImage({ url, tagNo, width = 110, height = 110, radius = "14px 0 0 14px" }) {
  const [status, setStatus] = useState(url ? "loading" : "error");

  const containerSx = {
    width, minWidth: width, height, flexShrink: 0, overflow: "hidden",
    borderRadius: radius, bgcolor: C.paper, display: "flex", alignItems: "center", justifyContent: "center",
  };

  if (status === "error" || !url) {
    return (
      <Box sx={containerSx}>
        <NoImageIcon sx={{ fontSize: 28, color: C.fog }} />
      </Box>
    );
  }

  return (
    <Box sx={containerSx}>
      {status === "loading" && <Skeleton variant="rectangular" width={width} height={height} animation="wave" sx={{ position: "absolute", borderRadius: 0 }} />}
      <img
        src={url}
        alt={tagNo || "stock"}
        style={{ width: "100%", height: "100%", objectFit: "cover", display: status === "loading" ? "none" : "block" }}
        onLoad={() => setStatus("ok")}
        onError={() => setStatus("error")}
      />
    </Box>
  );
});

const DetailRow = ({ label, value }) => (
  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", py: 0.6 }}>
    <Typography sx={{ fontSize: 12, fontWeight: 600, color: C.mist, fontFamily: "'DM Sans', sans-serif", minWidth: 120 }}>{label}</Typography>
    <Typography sx={{ fontSize: 13, color: C.ink, fontFamily: "'DM Mono', monospace", textAlign: "right" }}>{value ?? "—"}</Typography>
  </Box>
);

// ─────────────────────────────────────────────────────────────────
// StockCard — field names mapped onto the real ERP schema
// ─────────────────────────────────────────────────────────────────
const StockCard = React.memo(function StockCard({ item, onView }) {
  return (
    <Card
      elevation={0}
      sx={{
        display: "flex", flexDirection: "row", borderRadius: "18px",
        border: `1px solid ${C.border}`, bgcolor: C.white, overflow: "hidden", height: 110,
        transition: "all 0.2s", opacity: item.Is_Sold ? 0.7 : 1,
        "&:hover": { boxShadow: "0 6px 24px rgba(15,26,20,0.1)", transform: "translateY(-1px)" },
      }}
    >
      <StockImage url={toAbsoluteImageUrl(item.Product_Image_URL)} tagNo={item.Article_Number} width={110} height={110} radius="14px 0 0 14px" />

      <Box sx={{ flex: 1, px: 1.75, py: 1.4, display: "flex", flexDirection: "column", justifyContent: "space-between", minWidth: 0, overflow: "hidden" }}>
        <Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.4 }}>
            <Typography sx={{ fontSize: 9, fontWeight: 700, color: C.forest, letterSpacing: 1.2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", lineHeight: 1 }}>
              {item.Article_Number}
            </Typography>
            {item.Is_Sold && (
              <Chip label="SOLD" size="small" sx={{ bgcolor: C.soldBg, color: C.soldFg, fontWeight: 700, fontSize: 9, height: 16, "& .MuiChip-label": { px: 0.7 } }} />
            )}
          </Box>
          <Typography sx={{ fontSize: 14, fontWeight: 700, color: C.ink, lineHeight: 1.25, fontFamily: "'DM Sans', sans-serif", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {item.Type_Name || item.Design_Name || "Untitled"}
          </Typography>
          {item.Design_Name && item.Design_Name !== item.Type_Name && (
            <Typography sx={{ fontSize: 11, color: C.mist, fontFamily: "'DM Sans', sans-serif", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.3 }}>
              {item.Design_Name}
            </Typography>
          )}
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 0.75, mt: 0.5 }}>
          <Stack direction="row" spacing={0.5} sx={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
            {item.Purity_Code && (
              <Chip label={item.Purity_Code} size="small" sx={{ bgcolor: C.forestTint, color: C.forest, fontWeight: 700, fontSize: 10, height: 22, "& .MuiChip-label": { px: 0.9 } }} />
            )}
            {item.Metal_Type && (
              <Chip label={item.Metal_Type} size="small" sx={{ bgcolor: C.goldLight, color: C.gold, fontWeight: 700, fontSize: 10, height: 22, "& .MuiChip-label": { px: 0.9 } }} />
            )}
            {(item.Net_Gold_Weight || item.Gross_Weight) > 0 && (
              <Chip label={fmt.weight(item.Net_Gold_Weight || item.Gross_Weight)} size="small" sx={{ bgcolor: C.paper, border: `1px solid ${C.border}`, fontSize: 10, height: 22, fontWeight: 600, color: C.slate, "& .MuiChip-label": { px: 0.9 } }} />
            )}
          </Stack>

          <IconButton
            size="small"
            onClick={() => onView(item.Article_Number)}
            sx={{ width: 30, height: 30, borderRadius: "10px", bgcolor: C.forestTint, color: C.forest, border: `1px solid ${C.forestMute}`, "&:hover": { bgcolor: C.forest, color: C.white } }}
          >
            <ViewIcon sx={{ fontSize: 15 }} />
          </IconButton>
        </Box>
      </Box>
    </Card>
  );
});

// ─────────────────────────────────────────────────────────────────
// StockPage — reads/writes real ERP inventory (tbl_ornament_master)
// ─────────────────────────────────────────────────────────────────
const STOCK_FILTERS = [
  { value: "all", label: "All Stock" },
  { value: "current", label: "Current (unsold)" },
  { value: "sold", label: "Sold" },
];

const StockPage = () => {
  const safeAreaTop = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [searchKeyword, setSearchKeyword] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [selectedItem, setSelectedItem] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  // Image upload
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const soldFilter = stockFilter === "current" ? false : stockFilter === "sold" ? true : undefined;

  const loadStock = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await listStock({ page, limit, search: searchKeyword.trim(), soldFilter });
      setItems(data.items || []);
      setTotalCount(data.total || 0);
    } catch (err) {
      console.error("loadStock error:", err);
      setItems([]);
      setTotalCount(0);
      setLoadError(err.response?.data?.message || "Failed to load stock. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchKeyword, soldFilter]);

  useEffect(() => { loadStock(); }, [loadStock]);

  const handleSearchChange = (e) => {
    setSearchKeyword(e.target.value);
    setPage(1);
  };

  const handleViewDetails = async (articleNumber) => {
    setModalOpen(true);
    setDetailLoading(true);
    setSelectedItem(null);
    setUploadError("");
    try {
      const item = await getStockDetail(articleNumber);
      setSelectedItem(item);
    } catch (err) {
      console.error("Detail load error:", err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedItem(null);
  };

  const refreshDetail = async () => {
    if (!selectedItem) return;
    const item = await getStockDetail(selectedItem.Article_Number);
    setSelectedItem(item);
  };

  const handleImagePicked = async (blobUrl) => {
    if (!selectedItem) return;
    setUploading(true);
    setUploadError("");
    try {
      const response = await fetch(blobUrl);
      const blob = await response.blob();
      await uploadStockImage(selectedItem.Ornament_ID, blob, { isPrimary: (selectedItem.images || []).length === 0 });
      await refreshDetail();
      await loadStock(); // list's thumbnail may now show a primary image
    } catch (err) {
      console.error("Image upload error:", err);
      setUploadError(err.response?.data?.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (imageId) => {
    if (!selectedItem) return;
    try {
      await setPrimaryImage(imageId, selectedItem.Ornament_ID);
      await refreshDetail();
      await loadStock();
    } catch (err) {
      setUploadError(err.response?.data?.message || "Failed to set primary image.");
    }
  };

  const handleDeleteImage = async (imageId) => {
    try {
      await deleteStockImage(imageId);
      await refreshDetail();
      await loadStock();
    } catch (err) {
      setUploadError(err.response?.data?.message || "Failed to delete image.");
    }
  };

  const totalPages = Math.ceil(totalCount / limit);

  return (
    <Box sx={{ bgcolor: C.cream, minHeight: "100vh", fontFamily: "'DM Sans', sans-serif", pt: safeAreaTop, pb: safeAreaBottom }}>
      {/* ── Sticky Header ────────────────────────────────────────── */}
      <Box sx={{ position: "sticky", top: safeAreaTop, zIndex: 100, bgcolor: C.white, borderBottom: `1px solid ${C.border}`, boxShadow: "0 2px 16px rgba(15,26,20,0.06)" }}>
        <Box sx={{ maxWidth: 680, mx: "auto", px: 2, py: 1.75 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1.5 }}>
            <IconButton onClick={() => navigate(-1)} size="small" sx={{ width: 36, height: 36, borderRadius: "12px", bgcolor: C.forestTint, color: C.forest, border: `1px solid ${C.forestMute}`, "&:hover": { bgcolor: C.forest, color: C.white } }}>
              <ArrowBackIcon sx={{ fontSize: 18 }} />
            </IconButton>
            <Box flex={1}>
              <Typography sx={{ fontSize: 18, fontWeight: 800, color: C.ink, letterSpacing: "-0.4px", lineHeight: 1.2 }}>Stock Inventory</Typography>
              <Typography sx={{ fontSize: 11, color: C.mist, fontWeight: 500 }}>
                {totalCount.toLocaleString()} item{totalCount === 1 ? "" : "s"} {stockFilter !== "all" ? `(${STOCK_FILTERS.find((f) => f.value === stockFilter)?.label.toLowerCase()})` : "total"}
              </Typography>
            </Box>
            <IconButton onClick={loadStock} size="small" sx={{ width: 36, height: 36, borderRadius: "12px", bgcolor: C.paper, color: C.slate, border: `1px solid ${C.border}`, "&:hover": { bgcolor: C.forestTint, color: C.forest, borderColor: C.forestMute } }}>
              <RefreshIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Box>
          <ExhibitionNav />

          <Box sx={{ display: "flex", gap: 1, alignItems: "center", mt: 1 }}>
            <Box sx={{ flex: 7, minWidth: 0, display: "flex", alignItems: "center", bgcolor: C.paper, border: `1.5px solid ${C.border}`, borderRadius: "14px", px: 1.5, "&:focus-within": { borderColor: C.forest, bgcolor: C.white }, transition: "border-color 0.2s, background 0.2s" }}>
              <SearchIcon sx={{ fontSize: 17, color: C.mist, mr: 1, flexShrink: 0 }} />
              <input
                value={searchKeyword}
                onChange={handleSearchChange}
                placeholder="Search barcode, item, design…"
                style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", padding: "11px 0", fontSize: 16, outline: "none", color: C.ink }}
              />
              {searchKeyword && (
                <IconButton size="small" onClick={() => { setSearchKeyword(""); setPage(1); }} sx={{ p: 0.5, color: C.mist, "&:hover": { color: C.errorFg } }}>
                  <ClearIcon sx={{ fontSize: 16 }} />
                </IconButton>
              )}
            </Box>
            <FormControl size="small" sx={{ flex: 4, minWidth: 0, "& .MuiOutlinedInput-root": { borderRadius: "10px", bgcolor: C.paper, fontSize: 13, "& fieldset": { borderColor: C.border } } }}>
              <Select value={stockFilter} onChange={(e) => { setStockFilter(e.target.value); setPage(1); }}>
                {STOCK_FILTERS.map((f) => <MenuItem key={f.value} value={f.value} sx={{ fontSize: 13 }}>{f.label}</MenuItem>)}
              </Select>
            </FormControl>
          </Box>
        </Box>
      </Box>

      {/* ── Content ──────────────────────────────────────────────── */}
      <Box sx={{ maxWidth: 680, mx: "auto", px: 2, py: 2 }}>
        {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}

        {loading ? (
          <Stack spacing={1.25}>
            {[...Array(6)].map((_, i) => (
              <Box key={i} sx={{ display: "flex", height: 110, borderRadius: "18px", overflow: "hidden", bgcolor: C.white, border: `1px solid ${C.border}` }}>
                <Skeleton variant="rectangular" width={110} height={110} animation="wave" />
                <Box sx={{ flex: 1, p: 1.75 }}>
                  <Skeleton width="30%" height={14} sx={{ mb: 0.75 }} />
                  <Skeleton width="65%" height={18} sx={{ mb: 0.5 }} />
                  <Skeleton width="45%" height={13} />
                </Box>
              </Box>
            ))}
          </Stack>
        ) : items.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 8 }}>
            <Box sx={{ width: 72, height: 72, borderRadius: "50%", bgcolor: C.paper, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", mx: "auto", mb: 2 }}>
              <NoImageIcon sx={{ fontSize: 32, color: C.fog }} />
            </Box>
            <Typography sx={{ fontSize: 15, fontWeight: 700, color: C.slate, mb: 0.5 }}>
              {searchKeyword ? "No results found" : "No stock items"}
            </Typography>
            <Typography sx={{ fontSize: 13, color: C.mist }}>
              {searchKeyword ? "Try a different search term" : "Stock added in the ERP will appear here automatically."}
            </Typography>
          </Box>
        ) : (
          <>
            <Stack spacing={1.25}>
              {items.map((item) => (
                <StockCard key={item.Ornament_ID} item={item} onView={handleViewDetails} />
              ))}
            </Stack>

            {totalPages > 1 && (
              <Box sx={{ display: "flex", justifyContent: "center", mt: 3, mb: 1 }}>
                <Pagination
                  count={totalPages}
                  page={page}
                  onChange={(_, v) => setPage(v)}
                  size="small"
                  sx={{
                    "& .MuiPaginationItem-root": { borderRadius: "10px", fontFamily: "'DM Mono', monospace", fontSize: 12, fontWeight: 700, color: C.slate },
                    "& .MuiPaginationItem-root.Mui-selected": { bgcolor: C.forest, color: C.white, "&:hover": { bgcolor: C.forestDark } },
                    "& .MuiPaginationItem-root:hover": { bgcolor: C.forestTint, color: C.forest },
                  }}
                />
              </Box>
            )}
          </>
        )}
      </Box>

      {/* ── Detail Modal ─────────────────────────────────────────── */}
      <Dialog open={modalOpen} onClose={handleCloseModal} maxWidth="sm" fullWidth sx={{ zIndex: 1400 }}
        BackdropProps={{ sx: { backgroundColor: "rgba(10, 20, 15, 0.72)", backdropFilter: "blur(4px)" } }}
        PaperProps={{ sx: { borderRadius: "24px", boxShadow: "0 24px 64px rgba(0,0,0,0.22)", overflow: "hidden", bgcolor: C.white } }}
      >
        <Box sx={{ background: `linear-gradient(135deg, ${C.forest}, ${C.forestDark})`, px: 3, py: 2.25, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.65)", letterSpacing: 1.2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", mb: 0.3 }}>
              Product Details
            </Typography>
            <Typography sx={{ fontSize: 17, fontWeight: 800, color: C.white, letterSpacing: "-0.3px" }}>
              {selectedItem?.Type_Name || selectedItem?.Design_Name || "Loading…"}
            </Typography>
          </Box>
          <IconButton onClick={handleCloseModal} size="small" sx={{ color: "rgba(255,255,255,0.75)", "&:hover": { bgcolor: "rgba(255,255,255,0.12)", color: C.white } }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 0, bgcolor: C.white }}>
          {detailLoading ? (
            <Box sx={{ p: 4, textAlign: "center" }}>
              <CircularProgress sx={{ color: C.forest }} size={28} />
              <Typography sx={{ mt: 1.5, color: C.mist, fontSize: 13 }}>Loading…</Typography>
            </Box>
          ) : selectedItem ? (
            <Box>
              {/* Images strip — tap the star to make an image primary, trash to remove */}
              <Box sx={{ display: "flex", gap: 1, p: 2, bgcolor: C.paper, borderBottom: `1px solid ${C.border}`, overflowX: "auto" }}>
                {(selectedItem.images || []).map((img) => (
                  <Box key={img.Image_ID} sx={{ position: "relative", width: 100, height: 100, borderRadius: "12px", overflow: "hidden", flexShrink: 0 }}>
                    <StockImage url={toAbsoluteImageUrl(img.Image_URL)} tagNo={selectedItem.Article_Number} width={100} height={100} radius="12px" />
                    <Box sx={{ position: "absolute", top: 2, right: 2, display: "flex", gap: 0.25 }}>
                      <IconButton size="small" onClick={() => handleSetPrimary(img.Image_ID)} sx={{ bgcolor: "rgba(255,255,255,0.9)", width: 22, height: 22, "&:hover": { bgcolor: C.white } }}>
                        {img.Is_Primary ? <StarIcon sx={{ fontSize: 13, color: C.gold }} /> : <StarBorderIcon sx={{ fontSize: 13, color: C.slate }} />}
                      </IconButton>
                      <IconButton size="small" onClick={() => handleDeleteImage(img.Image_ID)} sx={{ bgcolor: "rgba(255,255,255,0.9)", width: 22, height: 22, "&:hover": { bgcolor: C.errorBg } }}>
                        <DeleteIcon sx={{ fontSize: 13, color: C.errorFg }} />
                      </IconButton>
                    </Box>
                  </Box>
                ))}
                <Box
                  onClick={() => setPickerOpen(true)}
                  sx={{
                    width: 100, height: 100, borderRadius: "12px", flexShrink: 0, cursor: uploading ? "default" : "pointer",
                    border: `2px dashed ${C.forestMute}`, bgcolor: C.forestTint, display: "flex", flexDirection: "column",
                    alignItems: "center", justifyContent: "center", gap: 0.5, opacity: uploading ? 0.6 : 1,
                  }}
                >
                  {uploading ? <CircularProgress size={22} sx={{ color: C.forest }} /> : <AddAPhotoIcon sx={{ fontSize: 22, color: C.forest }} />}
                  <Typography sx={{ fontSize: 10, fontWeight: 700, color: C.forest }}>{uploading ? "Uploading…" : "Add Photo"}</Typography>
                </Box>
              </Box>

              {uploadError && <Alert severity="error" sx={{ m: 2, mb: 0 }} onClose={() => setUploadError("")}>{uploadError}</Alert>}

              {/* Tag badge */}
              <Box sx={{ px: 2.5, pt: 2, pb: 0.5, display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                <Box sx={{ px: 1.25, py: 0.4, borderRadius: "10px", bgcolor: C.forestTint, border: `1px solid ${C.forestMute}` }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 700, color: C.forest, fontFamily: "'DM Mono', monospace", letterSpacing: 0.5 }}>
                    {selectedItem.Article_Number}
                  </Typography>
                </Box>
                {selectedItem.Purity_Code && (
                  <Box sx={{ px: 1.25, py: 0.4, borderRadius: "10px", bgcolor: C.goldLight, border: "1px solid #e0c87a" }}>
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: C.gold, fontFamily: "'DM Mono', monospace" }}>{selectedItem.Purity_Code}</Typography>
                  </Box>
                )}
                {selectedItem.Is_Sold && (
                  <Box sx={{ px: 1.25, py: 0.4, borderRadius: "10px", bgcolor: C.soldBg }}>
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: C.soldFg }}>SOLD</Typography>
                  </Box>
                )}
              </Box>

              <Box sx={{ px: 2.5, py: 1.5 }}>
                <Typography sx={{ fontSize: 9, fontWeight: 700, color: C.mist, letterSpacing: 1.2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", mb: 1 }}>Identification</Typography>
                <Box sx={{ bgcolor: C.paper, borderRadius: "14px", px: 1.75, py: 0.5, border: `1px solid ${C.border}`, mb: 2 }}>
                  <DetailRow label="Item Type" value={selectedItem.Type_Name} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="Design" value={selectedItem.Design_Name} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="HUID" value={selectedItem.HUID_Number} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="RFID Tag" value={selectedItem.RFID_Tag} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="Hallmark Cert." value={selectedItem.Hallmark_Certificate_No} />
                </Box>

                <Typography sx={{ fontSize: 9, fontWeight: 700, color: C.mist, letterSpacing: 1.2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", mb: 1 }}>Weight</Typography>
                <Box sx={{ bgcolor: C.paper, borderRadius: "14px", px: 1.75, py: 0.5, border: `1px solid ${C.border}`, mb: 2 }}>
                  <DetailRow label="Gross Weight" value={fmt.weight(selectedItem.Gross_Weight)} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="Net Gold Weight" value={fmt.weight(selectedItem.Net_Gold_Weight)} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="Stone Weight" value={fmt.weight(selectedItem.Stone_Weight)} />
                </Box>

                <Typography sx={{ fontSize: 9, fontWeight: 700, color: C.mist, letterSpacing: 1.2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", mb: 1 }}>Pricing</Typography>
                <Box sx={{ bgcolor: C.paper, borderRadius: "14px", px: 1.75, py: 0.5, border: `1px solid ${C.border}`, mb: 2 }}>
                  <DetailRow label="Gold Rate" value={fmt.money(selectedItem.Current_Gold_Rate)} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="Making Charge" value={fmt.money(selectedItem.Final_Making_Charge_Total)} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="Total Price" value={fmt.money(selectedItem.Total_Price)} />
                </Box>

                <Typography sx={{ fontSize: 9, fontWeight: 700, color: C.mist, letterSpacing: 1.2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", mb: 1 }}>Last Updated</Typography>
                <Box sx={{ bgcolor: C.paper, borderRadius: "14px", px: 1.75, py: 0.5, border: `1px solid ${C.border}` }}>
                  <DetailRow label="By" value={selectedItem.Last_Updated_By || selectedItem.Created_By} />
                  <Divider sx={{ borderColor: C.border }} />
                  <DetailRow label="When" value={selectedItem.Last_Updated_Date ? new Date(selectedItem.Last_Updated_Date).toLocaleString() : (selectedItem.Created_Date ? new Date(selectedItem.Created_Date).toLocaleString() : "—")} />
                </Box>
              </Box>
            </Box>
          ) : (
            <Box sx={{ p: 4, textAlign: "center" }}>
              <Typography sx={{ color: C.mist }}>Failed to load details.</Typography>
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 2.5, pb: 2.5, pt: 0, bgcolor: C.white, justifyContent: "flex-end" }}>
          <Button onClick={handleCloseModal} sx={{ textTransform: "none", fontWeight: 700, borderRadius: "14px", color: C.slate, border: `1px solid ${C.border}`, "&:hover": { bgcolor: C.paper, borderColor: C.borderDark } }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <PhotoPickerModal open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={handleImagePicked} />
    </Box>
  );
};

export default StockPage;
