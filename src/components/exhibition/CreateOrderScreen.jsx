import { useState, useEffect, useRef } from "react";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Preferences } from "@capacitor/preferences";
import {
  Dialog,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Snackbar,
  Alert,
  CircularProgress,
  Box,
  Stack,
  Typography,
  IconButton,
  Divider,
  Chip,
  Paper,
  Fade,
} from "@mui/material";
import {
  getActiveStaff,
  searchCustomers,
  getAllCustomers,
  createCustomer,
  getStockByTagNo,
  getActiveExhibition,
  createOrder,
  addItemToOrder,
  removeItemFromOrder,
  finalizeOrder,
  getAllSlabs,
  getNextOrderNumber,
  getOrderWithItems,
  getVAPercentForBrand,
  getVAPercent,
  updateOrderItemVA,
  updateOrderItemTouch,
  getSheetWriteLink,
} from "./db/exhibitionQueries";
import {
  buildOrderSyncPayload,
  syncOrderToGoogleSheet,
} from "./db/googleSheetsOrderSync";
import { getVAMode, VA_MODE } from "./vaSettings";
import QRScanner from "../ExbQrscanner";
import { useSafeAreaTop, useSafeAreaBottom } from "../../utils/safeArea";
import { parseImagePaths, getImageUri } from "./imageUtils";
// PDF generation removed – import commented out
import { generateAndDownloadPDF } from "./pdfUtils";
import {
  QrCodeScanner as QrCodeScannerIcon,
  CheckCircle as CheckCircleIcon,
  Delete as DeleteIcon,
  ArrowForward as ArrowForwardIcon,
  Person as PersonIcon,
  Close as CloseIcon,
  Add as AddIcon,
  Search as SearchIcon,
  Image as ImageIcon,
  CheckCircleOutline as CheckCircleOutlineIcon,
  ArrowBack as ArrowBackIcon,
  Edit as EditIcon,
  Check as CheckIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { openPdfNative } from "./nativePdfUtils";

// ─────────────────────────────────────────────────────────────────
// Design Tokens — warm luxury palette
// ─────────────────────────────────────────────────────────────────
const C = {
  forest: "#1a5f3f",
  forestDark: "#0e3d28",
  forestTint: "#f0f9f4",
  forestMute: "#c8e6d4",
  cream: "#faf8f3",
  creamDark: "#f3efe4",
  creamBorder: "#e8e1d0",
  gold: "#b8902a",
  goldLight: "#f5ead0",
  goldMid: "#d4a843",
  ink: "#1a1410",
  slate: "#5a5248",
  mist: "#9a9088",
  fog: "#ddd8cc",
  successBg: "#dcfce7",
  successFg: "#16a34a",
  errorBg: "#fee2e2",
  errorFg: "#dc2626",
  warnBg: "#fef3c7",
  warnFg: "#d97706",
  white: "#ffffff",
};

// ─────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────
function groupByBrand(items) {
  const map = {};
  for (const item of items) {
    const brand = (item.brand_name || "Other").trim();
    if (!map[brand]) map[brand] = [];
    map[brand].push(item);
  }
  return map;
}

function groupByItemDesign(items) {
  const map = {};
  for (const item of items) {
    const itemType = (item.item_name || "Other").trim();
    const design = (item.design_name || "—").trim();
    const key = `${itemType} / ${design}`;
    if (!map[key]) map[key] = [];
    map[key].push(item);
  }
  return map;
}

// Given a group key ("Ring / Solitaire" or "Kalyan") and the mode that
// produced it, pull out the fields needed for a VA% lookup on that group.
function resolveGroupLookupFields(mode, groupKey, items) {
  if (mode === VA_MODE.ITEM_DESIGN) {
    const sample = items[0] || {};
    return { itemName: sample.item_name, designName: sample.design_name };
  }
  return { brandName: groupKey };
}
// ─────────────────────────────────────────────────────────────────
// Step Indicator
// ─────────────────────────────────────────────────────────────────
function StepIndicator({ step }) {
  const labels = ["Setup", "Customer", "Scan", "Summary", "Done"];
  return (
    <Box sx={{ mb: 2.5 }}>
      <Stack direction="row" alignItems="flex-start">
        {labels.map((label, i) => {
          const num = i + 1;
          const done = step > num;
          const active = step === num;
          const isLast = i === labels.length - 1;
          return (
            <Box
              key={i}
              sx={{
                display: "flex",
                alignItems: "flex-start",
                flex: isLast ? "none" : 1,
              }}
            >
              <Stack alignItems="center" spacing={0.4} sx={{ minWidth: 44 }}>
                <Box
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    bgcolor: done ? C.forest : active ? C.forest : C.fog,
                    color: done || active ? C.white : C.mist,
                    fontSize: 12,
                    fontWeight: 800,
                    boxShadow: active ? `0 0 0 3px ${C.forestMute}` : "none",
                    transition: "all 0.3s",
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {done ? <CheckIcon sx={{ fontSize: 14 }} /> : num}
                </Box>
                <Typography
                  sx={{
                    fontSize: 9,
                    fontWeight: 700,
                    letterSpacing: 0.4,
                    color: active ? C.forest : done ? C.forest : C.mist,
                    textTransform: "uppercase",
                    fontFamily: "'DM Sans', sans-serif",
                    textAlign: "center",
                    lineHeight: 1.2,
                  }}
                >
                  {label}
                </Typography>
              </Stack>
              {!isLast && (
                <Box
                  sx={{
                    flex: 1,
                    height: 2,
                    mt: 1.8,
                    mx: 0.5,
                    bgcolor: done ? C.forest : C.fog,
                    transition: "background-color 0.3s",
                  }}
                />
              )}
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────
// Searchable Dropdown
// ─────────────────────────────────────────────────────────────────
function SearchDropdown({
  placeholder,
  value,
  onChange,
  onSelect,
  options,
  renderOption,
  emptyLabel,
  onCreateNew,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  return (
    <Box ref={ref} sx={{ position: "relative" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          bgcolor: C.cream,
          border: `1.5px solid ${open ? C.forest : C.creamBorder}`,
          borderRadius: "14px",
          px: 1.5,
          transition: "border-color 0.2s",
        }}
      >
        <SearchIcon sx={{ fontSize: 17, color: C.mist, mr: 1 }} />
        <input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          style={{
            flex: 1,
            border: "none",
            background: "transparent",
            padding: "13px 0",
            fontSize: 16, // 16px prevents iOS focus auto-zoom
            outline: "none",
            color: C.ink,
            fontFamily: "'DM Sans', sans-serif",
          }}
        />
        {value && (
          <IconButton
            size="small"
            onClick={() => {
              onChange("");
              onSelect(null);
            }}
            sx={{ p: 0.5 }}
          >
            <CloseIcon sx={{ fontSize: 16, color: C.mist }} />
          </IconButton>
        )}
      </Box>
      {open && (
        <Paper
          elevation={12}
          sx={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            zIndex: 100,
            borderRadius: "14px",
            overflow: "hidden",
            maxHeight: 300,
            overflowY: "auto",
            border: `1px solid ${C.creamBorder}`,
            boxShadow: "0 12px 40px rgba(26,20,16,0.14)",
          }}
        >
          {options.length === 0 ? (
            <Box sx={{ p: 2 }}>
              <Typography
                sx={{
                  color: C.slate,
                  fontSize: 13,
                  mb: 1.5,
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                {emptyLabel || "No results"}
              </Typography>
              {onCreateNew && (
                <Button
                  fullWidth
                  onClick={() => {
                    setOpen(false);
                    onCreateNew();
                  }}
                  sx={{
                    bgcolor: C.forestTint,
                    color: C.forest,
                    fontWeight: 700,
                    textTransform: "none",
                    borderRadius: "10px",
                    fontSize: 13,
                    fontFamily: "'DM Sans', sans-serif",
                    "&:hover": { bgcolor: C.forest, color: C.white },
                  }}
                >
                  + New Customer
                </Button>
              )}
            </Box>
          ) : (
            <>
              {options.map((opt, i) => (
                <Box
                  key={i}
                  onClick={() => {
                    onSelect(opt);
                    setOpen(false);
                  }}
                  sx={{
                    px: 2,
                    py: 1.4,
                    cursor: "pointer",
                    borderBottom:
                      i < options.length - 1 ? `1px solid ${C.cream}` : "none",
                    "&:hover": { bgcolor: C.forestTint },
                    transition: "background 0.14s",
                  }}
                >
                  {renderOption(opt)}
                </Box>
              ))}
              {onCreateNew && (
                <Box sx={{ p: 1.5, borderTop: `1px solid ${C.creamBorder}` }}>
                  <Button
                    fullWidth
                    onClick={() => {
                      setOpen(false);
                      onCreateNew();
                    }}
                    sx={{
                      bgcolor: C.forestTint,
                      color: C.forest,
                      fontWeight: 700,
                      textTransform: "none",
                      borderRadius: "10px",
                      fontSize: 13,
                      fontFamily: "'DM Sans', sans-serif",
                      "&:hover": { bgcolor: C.forest, color: C.white },
                    }}
                  >
                    + New Customer
                  </Button>
                </Box>
              )}
            </>
          )}
        </Paper>
      )}
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────
// Create Customer Modal
// ─────────────────────────────────────────────────────────────────
// function CreateCustomerModal({ open, onClose, onCreated, slabs }) {
//   const [form, setForm] = useState({
//     party_name: "",
//     company_name: "",
//     mobile_no: "",
//     city: "",
//     slab_name: "",
//   });
//   const [saving, setSaving] = useState(false);
//   const [err, setErr] = useState("");
//   const inputSx = {
//     mb: 1.5,
//     "& .MuiOutlinedInput-root": {
//       borderRadius: "12px",
//       bgcolor: C.cream,
//       fontSize: 14,
//       fontFamily: "'DM Sans', sans-serif",
//       "& fieldset": { borderColor: C.creamBorder },
//       "&:hover fieldset": { borderColor: C.forest },
//       "&.Mui-focused fieldset": { borderColor: C.forest, borderWidth: 2 },
//     },
//     "& .MuiInputLabel-root": {
//       fontFamily: "'DM Sans', sans-serif",
//       fontSize: 14,
//     },
//     "& .MuiInputLabel-root.Mui-focused": { color: C.forest },
//   };
//   const handleSave = async () => {
//     if (!form.party_name.trim()) {
//       setErr("Party name is required");
//       return;
//     }
//     setSaving(true);
//     try {
//       const id = await createCustomer(form);
//       onCreated({ ...form, id });
//       setForm({
//         party_name: "",
//         company_name: "",
//         mobile_no: "",
//         city: "",
//         slab_name: "",
//       });
//       setErr("");
//       onClose();
//     } catch (e) {
//       setErr("Error: " + e.message);
//     } finally {
//       setSaving(false);
//     }
//   };
//   return (
//     <Dialog
//       open={open}
//       onClose={onClose}
//       maxWidth="xs"
//       fullWidth
//       PaperProps={{
//         sx: {
//           borderRadius: "24px",
//           boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
//           overflow: "hidden",
//         },
//       }}
//     >
//       <Box
//         sx={{
//           background: `linear-gradient(135deg, ${C.forest}, ${C.forestDark})`,
//           px: 3,
//           py: 2.5,
//           display: "flex",
//           alignItems: "center",
//           justifyContent: "space-between",
//           position: "relative",
//           overflow: "hidden",
//           "&::after": {
//             content: '""',
//             position: "absolute",
//             top: -40,
//             right: -40,
//             width: 120,
//             height: 120,
//             borderRadius: "50%",
//             background: "rgba(255,255,255,0.07)",
//           },
//         }}
//       >
//         <Stack
//           direction="row"
//           spacing={1.5}
//           alignItems="center"
//           sx={{ position: "relative", zIndex: 1 }}
//         >
//           <Box
//             sx={{
//               width: 36,
//               height: 36,
//               borderRadius: "10px",
//               bgcolor: "rgba(255,255,255,0.18)",
//               display: "flex",
//               alignItems: "center",
//               justifyContent: "center",
//             }}
//           >
//             <PersonIcon sx={{ fontSize: 20, color: C.white }} />
//           </Box>
//           <Typography
//             sx={{
//               fontSize: 17,
//               fontWeight: 700,
//               color: C.white,
//               fontFamily: "'DM Sans', sans-serif",
//             }}
//           >
//             New Customer
//           </Typography>
//         </Stack>
//         <IconButton
//           onClick={onClose}
//           size="small"
//           sx={{
//             color: "rgba(255,255,255,0.75)",
//             "&:hover": { bgcolor: "rgba(255,255,255,0.12)" },
//             position: "relative",
//             zIndex: 1,
//           }}
//         >
//           <CloseIcon fontSize="small" />
//         </IconButton>
//       </Box>
//       <DialogContent sx={{ p: 2.5, bgcolor: C.white }}>
//         {err && (
//           <Alert
//             severity="error"
//             sx={{ mb: 2, borderRadius: "12px", fontSize: 13 }}
//           >
//             {err}
//           </Alert>
//         )}
//         <TextField
//           label="Party Name *"
//           fullWidth
//           value={form.party_name}
//           onChange={(e) => setForm({ ...form, party_name: e.target.value })}
//           sx={inputSx}
//         />
//         <TextField
//           label="Company Name"
//           fullWidth
//           value={form.company_name}
//           onChange={(e) => setForm({ ...form, company_name: e.target.value })}
//           sx={inputSx}
//         />
//         <TextField
//           label="Mobile Number"
//           type="tel"
//           fullWidth
//           value={form.mobile_no}
//           onChange={(e) => setForm({ ...form, mobile_no: e.target.value })}
//           sx={inputSx}
//         />
//         <TextField
//           label="City"
//           fullWidth
//           value={form.city}
//           onChange={(e) => setForm({ ...form, city: e.target.value })}
//           sx={inputSx}
//         />
//         <TextField
//           label="Slab"
//           fullWidth
//           value={form.slab_name}
//           onChange={(e) => setForm({ ...form, slab_name: e.target.value })}
//           sx={{ ...inputSx, mb: 0 }}
//         />
//       </DialogContent>
//       <DialogActions sx={{ px: 2.5, pb: 2.5, pt: 0, gap: 1, bgcolor: C.white }}>
//         <Button
//           onClick={onClose}
//           sx={{
//             textTransform: "none",
//             fontWeight: 600,
//             color: C.slate,
//             borderRadius: "12px",
//             fontFamily: "'DM Sans', sans-serif",
//           }}
//         >
//           Cancel
//         </Button>
//         <Button
//           variant="contained"
//           onClick={handleSave}
//           disabled={saving}
//           sx={{
//             textTransform: "none",
//             fontWeight: 700,
//             bgcolor: C.forest,
//             borderRadius: "12px",
//             px: 3,
//             fontFamily: "'DM Sans', sans-serif",
//             "&:hover": { bgcolor: C.forestDark },
//           }}
//         >
//           {saving ? (
//             <CircularProgress size={18} sx={{ color: C.white }} />
//           ) : (
//             "Create Customer"
//           )}
//         </Button>
//       </DialogActions>
//     </Dialog>
//   );
// }
// ─────────────────────────────────────────────────────────────────
// Create Customer Modal  (with invitation card camera capture)
// ─────────────────────────────────────────────────────────────────
function CreateCustomerModal({ open, onClose, onCreated, slabs }) {
  const [form, setForm] = useState({
    party_name: "",
    company_name: "",
    mobile_no: "",
    city: "",
    slab_name: "",
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  // ── Photo state ──────────────────────────────
  const [photoPreview, setPhotoPreview] = useState(null); // base64 data URL for preview
  const [photoBase64, setPhotoBase64] = useState(null); // pure base64 (no prefix)
  const [photoSaving, setPhotoSaving] = useState(false);
  const fileInputRef = useRef(null);

  const inputSx = {
    mb: 1.5,
    "& .MuiOutlinedInput-root": {
      borderRadius: "12px",
      bgcolor: C.cream,
      fontSize: 16, // must be >=16px to prevent iOS Safari auto-zoom on focus
      fontFamily: "'DM Sans', sans-serif",
      "& fieldset": { borderColor: C.creamBorder },
      "&:hover fieldset": { borderColor: C.forest },
      "&.Mui-focused fieldset": { borderColor: C.forest, borderWidth: 2 },
    },
    "& .MuiInputLabel-root": {
      fontFamily: "'DM Sans', sans-serif",
      fontSize: 14,
    },
    "& .MuiInputLabel-root.Mui-focused": { color: C.forest },
  };

  // ── Open native camera ───────────────────────
  const handleCaptureClick = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  // ── Read the captured file → base64 ─────────
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result; // e.g. "data:image/jpeg;base64,/9j/..."
      setPhotoPreview(dataUrl);
      setPhotoBase64(dataUrl.split(",")[1]); // strip the prefix
    };
    reader.readAsDataURL(file);
    // reset so the same file can be re-captured if needed
    e.target.value = "";
  };

  // ── Remove captured photo ────────────────────
  const handleRemovePhoto = () => {
    setPhotoPreview(null);
    setPhotoBase64(null);
  };

  // ── Save photo to device filesystem ─────────
  const savePhotoToDevice = async (customerName) => {
    if (!photoBase64) return null;
    // sanitise name: replace spaces / special chars
    const safeName = customerName.trim().replace(/[^a-zA-Z0-9_\-]/g, "_");
    const fileName = `visiting_${safeName}_${Date.now()}.jpg`;
    const relativePath = `ExhibitionImages/${fileName}`;
    try {
      await Filesystem.writeFile({
        path: relativePath,
        data: photoBase64,
        directory: Directory.Documents,
        recursive: true,
      });
      return relativePath;
    } catch (err) {
      console.error("Failed to save visitng card photo:", err);
      return null;
    }
  };

  const handleSave = async () => {
    if (!form.party_name.trim()) {
      setErr("Party name is required");
      return;
    }
    setSaving(true);
    setPhotoSaving(!!photoBase64);
    try {
      // Save photo first (if any)
      const visitingPhotoPath = await savePhotoToDevice(form.party_name);

      // Create customer, passing photo path so the caller / DB can store it
      const id = await createCustomer({
        ...form,
        visiting_photo: visitingPhotoPath,
      });
      onCreated({ ...form, id, visiting_photo: visitingPhotoPath });

      // Reset
      setForm({
        party_name: "",
        company_name: "",
        mobile_no: "",
        city: "",
        slab_name: "",
      });
      setPhotoPreview(null);
      setPhotoBase64(null);
      setErr("");
      onClose();
    } catch (e) {
      setErr("Error: " + e.message);
    } finally {
      setSaving(false);
      setPhotoSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "24px",
          boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
          overflow: "hidden",
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          background: `linear-gradient(135deg, ${C.forest}, ${C.forestDark})`,
          px: 3,
          py: 2.5,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          position: "relative",
          overflow: "hidden",
          "&::after": {
            content: '""',
            position: "absolute",
            top: -40,
            right: -40,
            width: 120,
            height: 120,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.07)",
          },
        }}
      >
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          sx={{ position: "relative", zIndex: 1 }}
        >
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: "10px",
              bgcolor: "rgba(255,255,255,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PersonIcon sx={{ fontSize: 20, color: C.white }} />
          </Box>
          <Typography
            sx={{
              fontSize: 17,
              fontWeight: 700,
              color: C.white,
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            New Customer
          </Typography>
        </Stack>
        <IconButton
          onClick={onClose}
          size="small"
          sx={{
            color: "rgba(255,255,255,0.75)",
            "&:hover": { bgcolor: "rgba(255,255,255,0.12)" },
            position: "relative",
            zIndex: 1,
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Body */}
      <DialogContent sx={{ p: 2.5, bgcolor: C.white }}>
        {err && (
          <Alert
            severity="error"
            sx={{ mb: 2, borderRadius: "12px", fontSize: 13 }}
          >
            {err}
          </Alert>
        )}

        <TextField
          label="Party Name *"
          fullWidth
          value={form.party_name}
          onChange={(e) => setForm({ ...form, party_name: e.target.value })}
          sx={inputSx}
        />
        <TextField
          label="Company Name"
          fullWidth
          value={form.company_name}
          onChange={(e) => setForm({ ...form, company_name: e.target.value })}
          sx={inputSx}
        />
        <TextField
          label="Mobile Number"
          type="tel"
          fullWidth
          value={form.mobile_no}
          onChange={(e) => setForm({ ...form, mobile_no: e.target.value })}
          sx={inputSx}
        />
        <TextField
          label="City"
          fullWidth
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
          sx={inputSx}
        />
        <TextField
          label="Slab"
          fullWidth
          value={form.slab_name}
          onChange={(e) => setForm({ ...form, slab_name: e.target.value })}
          sx={{ ...inputSx, mb: 2 }}
        />

        {/* ── Invitation Card Capture ── */}
        <Typography
          sx={{
            fontSize: 10,
            fontWeight: 700,
            color: C.mist,
            letterSpacing: 1.2,
            textTransform: "uppercase",
            fontFamily: "'DM Mono', monospace",
            mb: 1,
          }}
        >
          Visiting Card
        </Typography>

        {/* Hidden native file input — capture="environment" opens rear camera */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: "none" }}
          onChange={handleFileChange}
        />

        {photoPreview ? (
          /* Preview box */
          <Box
            sx={{
              position: "relative",
              borderRadius: "14px",
              overflow: "hidden",
              border: `1.5px solid ${C.forestMute}`,
              mb: 0.5,
            }}
          >
            <img
              src={photoPreview}
              alt="Visiting card"
              style={{
                width: "100%",
                maxHeight: 200,
                objectFit: "cover",
                display: "block",
              }}
            />
            {/* Overlay buttons */}
            <Stack
              direction="row"
              spacing={1}
              sx={{ position: "absolute", bottom: 8, right: 8 }}
            >
              <IconButton
                size="small"
                onClick={handleCaptureClick}
                sx={{
                  bgcolor: "rgba(255,255,255,0.88)",
                  color: C.forest,
                  borderRadius: "8px",
                  "&:hover": { bgcolor: C.white },
                }}
              >
                <EditIcon sx={{ fontSize: 15 }} />
              </IconButton>
              <IconButton
                size="small"
                onClick={handleRemovePhoto}
                sx={{
                  bgcolor: "rgba(255,255,255,0.88)",
                  color: C.errorFg,
                  borderRadius: "8px",
                  "&:hover": { bgcolor: C.white },
                }}
              >
                <DeleteIcon sx={{ fontSize: 15 }} />
              </IconButton>
            </Stack>
            {/* Saved badge */}
            <Box
              sx={{
                position: "absolute",
                top: 8,
                left: 8,
                bgcolor: C.forestTint,
                borderRadius: "8px",
                px: 1,
                py: 0.3,
                border: `1px solid ${C.forestMute}`,
              }}
            >
              <Typography
                sx={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: C.forest,
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                📷 Ready to save
              </Typography>
            </Box>
          </Box>
        ) : (
          /* Capture button */
          <Box
            onClick={handleCaptureClick}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              py: 2.5,
              bgcolor: C.cream,
              border: `1.5px dashed ${C.creamBorder}`,
              borderRadius: "14px",
              cursor: "pointer",
              transition: "all 0.18s",
              "&:hover": { bgcolor: C.forestTint, borderColor: C.forestMute },
            }}
          >
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: "12px",
                bgcolor: C.forestTint,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: `1px solid ${C.forestMute}`,
              }}
            >
              {/* inline camera icon using MUI's CameraAlt — add to your imports */}
              <ImageIcon sx={{ fontSize: 22, color: C.forest }} />
            </Box>
            <Box sx={{ textAlign: "center" }}>
              <Typography
                sx={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: C.forest,
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                Capture Visiting Card
              </Typography>
              <Typography
                sx={{
                  fontSize: 11,
                  color: C.mist,
                  fontFamily: "'DM Sans', sans-serif",
                  mt: 0.2,
                }}
              >
                Opens camera to photograph the card
              </Typography>
            </Box>
          </Box>
        )}
      </DialogContent>

      {/* Actions */}
      <DialogActions sx={{ px: 2.5, pb: 2.5, pt: 0, gap: 1, bgcolor: C.white }}>
        <Button
          onClick={onClose}
          sx={{
            textTransform: "none",
            fontWeight: 600,
            color: C.slate,
            borderRadius: "12px",
            fontFamily: "'DM Sans', sans-serif",
          }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={saving}
          sx={{
            textTransform: "none",
            fontWeight: 700,
            bgcolor: C.forest,
            borderRadius: "12px",
            px: 3,
            fontFamily: "'DM Sans', sans-serif",
            "&:hover": { bgcolor: C.forestDark },
          }}
        >
          {saving ? (
            <CircularProgress size={18} sx={{ color: C.white }} />
          ) : photoBase64 ? (
            "Save & Store Photo"
          ) : (
            "Create Customer"
          )}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────
// Scanned Item Card – only shows net weight (no MRP)
// ─────────────────────────────────────────────────────────────────
function ScannedItemCard({ item, onRemove, index }) {
  const [thumbnail, setThumbnail] = useState(null);
  const [imgLoading, setImgLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const loadImage = async () => {
      const paths = parseImagePaths(item.image_paths);
      if (paths.length > 0) {
        try {
          const uri = await getImageUri(paths[0]);
          if (!cancelled) {
            setThumbnail(uri);
            setImgLoading(false);
          }
        } catch {
          if (!cancelled) setImgLoading(false);
        }
      } else {
        setImgLoading(false);
      }
    };
    loadImage();
    return () => {
      cancelled = true;
    };
  }, [item.image_paths]);
  return (
    <Box
      sx={{
        borderRadius: "14px",
        border: `1px solid ${C.creamBorder}`,
        p: 1.5,
        mb: 1,
        bgcolor: C.white,
        "&:hover": { boxShadow: "0 3px 12px rgba(26,20,16,0.08)" },
        transition: "box-shadow 0.2s",
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Box
          sx={{
            width: 26,
            height: 26,
            borderRadius: "50%",
            bgcolor: C.forestTint,
            color: C.forest,
            fontWeight: 800,
            fontSize: 11,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          {index + 1}
        </Box>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: "10px",
            overflow: "hidden",
            flexShrink: 0,
            bgcolor: C.creamDark,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {imgLoading ? (
            <CircularProgress size={16} sx={{ color: C.forest }} />
          ) : thumbnail ? (
            <img
              src={thumbnail}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <ImageIcon sx={{ fontSize: 20, color: C.fog }} />
          )}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            sx={{
              fontWeight: 700,
              fontSize: 13,
              color: C.ink,
              lineHeight: 1.3,
              fontFamily: "'DM Sans', sans-serif",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {item.item_name || item.design_name || "Item"}
          </Typography>
          <Stack
            direction="row"
            spacing={0.6}
            mt={0.4}
            flexWrap="wrap"
            useFlexGap
          >
            <Typography
              sx={{
                fontSize: 11,
                color: C.mist,
                fontFamily: "'DM Mono', monospace",
              }}
            >
              {item.tag_no}
            </Typography>
            {item.purity_kt && (
              <Box
                sx={{
                  px: 0.8,
                  py: 0.1,
                  borderRadius: "6px",
                  bgcolor: C.forestTint,
                }}
              >
                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: C.forest,
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {item.purity_kt}
                </Typography>
              </Box>
            )}
            {item.net_weight > 0 && (
              <Box
                sx={{
                  px: 0.8,
                  py: 0.1,
                  borderRadius: "6px",
                  bgcolor: C.goldLight,
                }}
              >
                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: C.gold,
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {item.net_weight.toFixed(2)}g
                </Typography>
              </Box>
            )}
          </Stack>
        </Box>
        <IconButton
          size="small"
          onClick={onRemove}
          sx={{
            color: C.errorFg,
            width: 28,
            height: 28,
            borderRadius: "8px",
            "&:hover": { bgcolor: C.errorBg },
            flexShrink: 0,
          }}
        >
          <DeleteIcon sx={{ fontSize: 15 }} />
        </IconButton>
      </Stack>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────
// Compact Brand Card – shows items, net weight, fine weight, editable VA%
// ─────────────────────────────────────────────────────────────────
function CompactBrandCard({ brand, items, wastage, onWastageChange }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(wastage ?? ""));

  const commitEdit = () => {
    const val = parseFloat(draft);
    // No upper cap — VA% can legitimately exceed 100. Just guard against
    // negative/garbage input and round to 3 decimal places.
    if (!isNaN(val) && val >= 0) {
      onWastageChange(Math.round(val * 1000) / 1000);
    } else {
      setDraft(String(wastage ?? ""));
    }
    setEditing(false);
  };

  const netTotal = items.reduce((s, i) => s + (i.net_weight || 0), 0);
  // Fine weight = net weight * (100 - VA%) / 100
  const fineTotal = (netTotal * (wastage || 0)) / 100;

  return (
    <Box
      sx={{
        bgcolor: C.white,
        borderRadius: "16px",
        border: `1px solid ${C.creamBorder}`,
        p: 1.5,
        mb: 1.5,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={1}
      >
        <Stack direction="row" spacing={1.5} alignItems="baseline">
          <Typography sx={{ fontWeight: 800, fontSize: 16, color: C.ink }}>
            {brand}
          </Typography>
          <Chip
            label={`${items.length} item${items.length !== 1 ? "s" : ""}`}
            size="small"
            sx={{
              bgcolor: C.forestTint,
              fontWeight: 600,
              fontSize: 11,
              color: C.forest,
            }}
          />
        </Stack>
        {editing ? (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                bgcolor: C.goldLight,
                borderRadius: "20px",
                px: 1.2,
                border: `1px solid ${C.goldMid}`,
              }}
            >
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitEdit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitEdit();
                  if (e.key === "Escape") {
                    setDraft(String(wastage ?? ""));
                    setEditing(false);
                  }
                }}
                style={{
                  width: 48,
                  border: "none",
                  background: "transparent",
                  fontSize: 16, // must be >=16px to prevent iOS Safari auto-zoom on focus
                  fontWeight: 800,
                  color: C.gold,
                  outline: "none",
                  textAlign: "right",
                  fontFamily: "'DM Mono', monospace",
                  padding: "5px 0",
                }}
              />
              <Typography
                sx={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.gold,
                  fontFamily: "'DM Mono', monospace",
                  ml: 0.2,
                }}
              >
                VA%
              </Typography>
            </Box>
            <IconButton
              size="small"
              onClick={commitEdit}
              sx={{ color: C.forest, width: 24, height: 24 }}
            >
              <CheckIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Stack>
        ) : (
          <Box
            onClick={() => {
              setDraft(String(wastage ?? ""));
              setEditing(true);
            }}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              bgcolor: C.goldLight,
              borderRadius: "20px",
              px: 1.5,
              py: 0.5,
              border: `1px solid ${C.goldMid}`,
              cursor: "pointer",
              "&:hover": { bgcolor: "#f0dfa8" },
              transition: "background 0.15s",
            }}
          >
            <Typography
              sx={{
                fontSize: 13,
                fontWeight: 800,
                color: C.gold,
                fontFamily: "'DM Mono', monospace",
              }}
            >
              {parseFloat(wastage || 0)}% VA
            </Typography>
            <EditIcon sx={{ fontSize: 12, color: C.goldMid, ml: 0.3 }} />
          </Box>
        )}
      </Stack>
      <Stack direction="row" spacing={2} mt={1} flexWrap="wrap" useFlexGap>
        <Typography variant="caption" sx={{ color: C.mist }}>
          Net: <strong>{netTotal.toFixed(3)} g</strong>
        </Typography>
        <Typography variant="caption" sx={{ color: C.mist }}>
          Fine: <strong>{fineTotal.toFixed(3)} g</strong>
        </Typography>
      </Stack>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────
export default function CreateOrderScreen() {
  const STAFF_PREF_KEY = "exhibition_selected_staff_id";
  const navigate = useNavigate();
  const safeAreaTop = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();

  const [step, setStep] = useState(1);
  const [staffList, setStaffList] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [staffSearch, setStaffSearch] = useState("");
  const [activeExhibition, setActiveExhibition] = useState(null);

  const [customerSearch, setCustomerSearch] = useState("");
  const [customerOptions, setCustomerOptions] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showCreateCustomer, setShowCreateCustomer] = useState(false);
  const [slabs, setSlabs] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [scannedItems, setScannedItems] = useState([]);
  const [scanLoading, setScanLoading] = useState(false);
  const [manualTag, setManualTag] = useState("");
  const [currentOrderId, setCurrentOrderId] = useState(null);
  const [orderItemIds, setOrderItemIds] = useState({});
  const isProcessingRef = useRef(false);

  const [brandWastage, setBrandWastage] = useState({});
  const [vaMode, setVaMode] = useState(VA_MODE.BRAND);
  const [finalizing, setFinalizing] = useState(false);
  const [orderFinalized, setOrderFinalized] = useState(false);
  const [finalOrderNo, setFinalOrderNo] = useState("");
  const [generatedPdfPath, setGeneratedPdfPath] = useState("");

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });
  const showSnack = (message, severity = "success") =>
    setSnackbar({ open: true, message, severity });

  useEffect(() => {
    loadInitialData();
    getVAMode().then(setVaMode);
  }, []);

  const loadInitialData = async () => {
    const [staff, exhibition, slabList] = await Promise.all([
      getActiveStaff(),
      getActiveExhibition(),
      getAllSlabs(),
    ]);
    setStaffList(staff);
    setActiveExhibition(exhibition);
    setSlabs(slabList);

    // Restore previously selected staff for convenience
    try {
      const { value } = await Preferences.get({ key: STAFF_PREF_KEY });
      if (value) {
        const savedId = JSON.parse(value);
        const match = staff.find((s) => s.id === savedId); // active list only
        if (match) {
          setSelectedStaff(match);
          setStaffSearch(match.name);
        } else {
          await Preferences.remove({ key: STAFF_PREF_KEY }); // stale/inactive → clear
        }
      }
    } catch {
      /* ignore restore errors */
    }
  };

  useEffect(() => {
    const t = setTimeout(async () => {
      if (customerSearch.trim().length >= 1) {
        const results = await searchCustomers(customerSearch, 20);
        setCustomerOptions(results);
      } else if (customerSearch === "") {
        const results = await getAllCustomers(20, 0);
        setCustomerOptions(results);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [customerSearch]);

  useEffect(() => {
    getAllCustomers(20, 0).then(setCustomerOptions);
  }, []);

  const filteredStaff = staffSearch
    ? staffList.filter((st) =>
        st.name.toLowerCase().includes(staffSearch.toLowerCase()),
      )
    : staffList;

  const handleProceedToScan = async () => {
    if (!selectedStaff) {
      showSnack("Please select a staff member", "error");
      return;
    }
    if (!selectedCustomer) {
      showSnack("Please select a customer", "error");
      return;
    }
    try {
      const orderNo = await getNextOrderNumber(
        activeExhibition?.id,
        activeExhibition?.name || "EXH",
      );
      const { id, order_no } = await createOrder({
        order_no: orderNo,
        exhibition_id: activeExhibition?.id || null,
        staff_id: selectedStaff.id,
        customer_id: selectedCustomer.id,
        notes: "",
      });
      setCurrentOrderId(id);
      setFinalOrderNo(order_no);
      setStep(3);
    } catch (e) {
      showSnack("Failed to create order: " + e.message, "error");
    }
  };

  // The new QRScanner keeps its own internal scan loop and only calls
  // onDone once, with the full list of tags scanned during that session,
  // when the user taps "Done" or closes the scanner.
  const handleScanResult = async (tags) => {
    setScanning(false);
    if (!tags || tags.length === 0) return;
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    try {
      for (const raw of tags) {
        const tagNo = (raw || "").trim();
        if (!tagNo) continue;
        await lookupAndAddTag(tagNo);
      }
    } finally {
      isProcessingRef.current = false;
    }
  };

  const handleAddManualTag = async () => {
    const tag = manualTag.trim();
    if (!tag) {
      showSnack("Enter a tag number", "warning");
      return;
    }
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    try {
      await lookupAndAddTag(tag);
      setManualTag("");
    } finally {
      isProcessingRef.current = false;
    }
  };

  const lookupAndAddTag = async (tagNo) => {
    if (scannedItems.find((i) => i.tag_no === tagNo)) {
      showSnack(`Tag ${tagNo} already added`, "warning");
      return;
    }
    setScanLoading(true);
    try {
      const stock = await getStockByTagNo(tagNo);
      if (!stock) {
        showSnack(`Tag "${tagNo}" not found in stock`, "error");
        return;
      }
      const orderItemId = await addItemToOrder(currentOrderId, stock);
      setOrderItemIds((prev) => ({ ...prev, [tagNo]: orderItemId }));
      setScannedItems((prev) => [...prev, stock]);
      showSnack(`Added: ${stock.item_name || stock.tag_no}`, "success");
    } catch (e) {
      showSnack("Error: " + e.message, "error");
    } finally {
      setScanLoading(false);
    }
  };

  const handleRemoveItem = async (tagNo) => {
    const orderItemId = orderItemIds[tagNo];
    if (orderItemId) {
      await removeItemFromOrder(orderItemId);
      setOrderItemIds((prev) => {
        const n = { ...prev };
        delete n[tagNo];
        return n;
      });
    }
    setScannedItems((prev) => prev.filter((i) => i.tag_no !== tagNo));
    showSnack("Item removed");
  };

  const handleGoToSummary = async () => {
    if (scannedItems.length === 0) {
      showSnack("Add at least one item first", "warning");
      return;
    }
    const grouped =
      vaMode === VA_MODE.ITEM_DESIGN
        ? groupByItemDesign(scannedItems)
        : groupByBrand(scannedItems);
    const initial = {};
    for (const [groupKey, items] of Object.entries(grouped)) {
      const { brandName, itemName, designName } = resolveGroupLookupFields(
        vaMode,
        groupKey,
        items,
      );
      const va = await getVAPercent({
        mode: vaMode,
        customerSlabName: selectedCustomer?.slab_name,
        customerPartyName: selectedCustomer?.party_name,
        brandName,
        itemName,
        designName,
      });
      initial[groupKey] = va;
    }
    setBrandWastage(initial);
    setStep(4);
  };

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      // Persist the VA% shown on the summary screen to each order_item
      // row. Previously this only lived in-memory (brandWastage) and was
      // used to build the PDF, but was never saved — so order_items.va_percent
      // stayed at its DB default of 0 until someone happened to edit the
      // order later. Saving it here means the edit dialog opens showing
      // exactly the % the order was created with.
      const vaPersistJobs = [];
      for (const [groupKey, groupItems] of Object.entries(itemGroups)) {
        const vaValue = Number(brandWastage[groupKey]) || 0;
        for (const gi of groupItems) {
          const orderItemId = orderItemIds[gi.tag_no];
          if (!orderItemId) continue;
          vaPersistJobs.push(updateOrderItemVA(orderItemId, vaValue));
          vaPersistJobs.push(
            updateOrderItemTouch(orderItemId, String(vaValue)),
          );
        }
      }
      await Promise.all(vaPersistJobs);

      // Get the full order with items (now carrying the VA% just saved)
      const fullOrder = await getOrderWithItems(currentOrderId);
      if (!fullOrder) throw new Error("Order not found");

      // Generate PDF and save to device, get relative path
      const pdfPath = await generateAndDownloadPDF(
        fullOrder,
        fullOrder.items,
        selectedCustomer,
        selectedStaff,
        activeExhibition,
        brandWastage,
        // useStoredVA=false: brandWastage is the authoritative source here
        // (identical values to what was just persisted above), kept as-is
        // to avoid depending on query timing/casing between tag_no groups.
        false,
      );

      // Update order with pdf_path and mark as finalized
      await finalizeOrder(currentOrderId, pdfPath);

      try {
        const syncPayload = buildOrderSyncPayload(
          fullOrder,
          activeExhibition?.name,
        );
        syncPayload.status = "No Action";
        const writeLink = await getSheetWriteLink();
        await syncOrderToGoogleSheet(syncPayload, writeLink);
      } catch (syncErr) {
        console.warn("Order sheet sync failed:", syncErr);
      }

      // Store path for later use (e.g., "View PDF" button)
      setGeneratedPdfPath(pdfPath);

      setOrderFinalized(true);
      setStep(5);
      showSnack(`Order finalized! PDF saved`, "success");

      // Open PDF natively after finalization
      await openPdfNative(pdfPath);
    } catch (e) {
      showSnack("Error finalizing order: " + e.message, "error");
    } finally {
      setFinalizing(false);
    }
  };
  const handleNewOrder = () => {
    setStep(1);
    // selectedStaff / staffSearch intentionally retained for the next order
    setSelectedCustomer(null);
    setCustomerSearch("");
    setScannedItems([]);
    setCurrentOrderId(null);
    setOrderItemIds({});
    setOrderFinalized(false);
    setFinalOrderNo("");
    setBrandWastage({});
  };

  const totalNetWeight = scannedItems.reduce(
    (s, i) => s + (i.net_weight || 0),
    0,
  );
  let totalFineWeight = 0;
  const itemGroups =
    vaMode === VA_MODE.ITEM_DESIGN
      ? groupByItemDesign(scannedItems)
      : groupByBrand(scannedItems);
  for (const [groupKey, items] of Object.entries(itemGroups)) {
    const wastage = (brandWastage[groupKey] || 0) / 100;
    const groupNet = items.reduce((s, i) => s + (i.net_weight || 0), 0);
    totalFineWeight += groupNet * wastage;
  }
  const sectionCard = {
    bgcolor: C.white,
    borderRadius: "20px",
    border: `1px solid ${C.creamBorder}`,
    p: 2.5,
    boxShadow: "0 2px 16px rgba(26,20,16,0.06)",
  };

  const labelSx = {
    fontSize: 10,
    fontWeight: 700,
    color: C.mist,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    fontFamily: "'DM Mono', monospace",
    mb: 1.25,
  };

  const nextButtonSx = {
    py: 1.75,
    fontSize: 14,
    fontWeight: 700,
    textTransform: "none",
    borderRadius: "14px",
    bgcolor: C.forest,
    fontFamily: "'DM Sans', sans-serif",
    boxShadow: "0 6px 20px rgba(26,95,63,0.28)",
    "&:hover": { bgcolor: C.forestDark },
    "&:disabled": { bgcolor: C.fog, boxShadow: "none" },
  };

  const outlineButtonSx = {
    py: 1.75,
    fontSize: 14,
    fontWeight: 700,
    textTransform: "none",
    borderRadius: "14px",
    borderColor: C.creamBorder,
    color: C.slate,
    fontFamily: "'DM Sans', sans-serif",
    "&:hover": {
      borderColor: C.forest,
      color: C.forest,
      bgcolor: C.forestTint,
    },
  };

  return (
    <>
      {/* When scanning, render ONLY the QRScanner — nothing else in the
          WebView may paint over the screen, or the native camera preview
          (which sits behind the transparent WebView) gets covered up and
          never shows through. */}
      {scanning && <QRScanner onDone={handleScanResult} />}

      {!scanning && (
        <Box
          sx={{
            minHeight: "100vh",
            bgcolor: C.cream,
            pt: safeAreaTop,
            pb: safeAreaBottom + 24,
            fontFamily: "'DM Sans', sans-serif",
          }}
        >
          <Box sx={{ px: 2, maxWidth: 560, mx: "auto" }}>
            <Box
              sx={{
                py: 2.5,
                pb: 2,
                display: "flex",
                width: "100%",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                {" "}
                <IconButton
                  onClick={() => navigate(-1)}
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: "12px",
                    bgcolor: C.forestTint,
                    color: C.forest,
                    border: `1px solid ${C.forestMute}`,
                    "&:hover": { bgcolor: C.forest, color: C.white },
                    transition: "all 0.18s",
                  }}
                >
                  <ArrowBackIcon />
                </IconButton>
                <Typography
                  sx={{
                    fontSize: 22,
                    fontWeight: 800,
                    color: C.ink,
                    letterSpacing: "-0.5px",
                    lineHeight: 1.2,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  New Order
                </Typography>
              </Box>

              {activeExhibition && (
                <Typography
                  sx={{
                    mt: 0.4,
                    fontSize: 12,
                    color: C.forest,
                    fontWeight: 600,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  📍 {activeExhibition.name}
                </Typography>
              )}
            </Box>

            <StepIndicator step={step} />

            {/* STEP 1 */}
            {step === 1 && (
              <Fade in timeout={280}>
                <Stack spacing={2}>
                  <Box sx={sectionCard}>
                    <Typography sx={labelSx}>Staff Member</Typography>
                    <SearchDropdown
                      placeholder="Search staff…"
                      value={staffSearch}
                      onChange={setStaffSearch}
                      onSelect={(s) => {
                        setSelectedStaff(s);
                        setStaffSearch(s ? s.name : "");
                        if (s?.id != null) {
                          Preferences.set({
                            key: STAFF_PREF_KEY,
                            value: JSON.stringify(s.id),
                          });
                        } else {
                          Preferences.remove({ key: STAFF_PREF_KEY });
                        }
                      }}
                      options={filteredStaff}
                      renderOption={(opt) => (
                        <Box>
                          <Typography
                            sx={{
                              fontWeight: 600,
                              fontSize: 14,
                              color: C.ink,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {opt.name}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: 11,
                              color: C.mist,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {opt.is_admin ? "Admin" : "Staff"}
                          </Typography>
                        </Box>
                      )}
                      emptyLabel="No active staff found"
                    />
                    {selectedStaff && (
                      <Box
                        sx={{
                          mt: 1.5,
                          p: 1.5,
                          bgcolor: C.forestTint,
                          borderRadius: "12px",
                          display: "flex",
                          alignItems: "center",
                          gap: 1.5,
                        }}
                      >
                        <Box
                          sx={{
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            bgcolor: C.forest,
                            color: C.white,
                            fontWeight: 800,
                            fontSize: 15,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          {selectedStaff.name[0].toUpperCase()}
                        </Box>
                        <Box flex={1}>
                          <Typography
                            sx={{
                              fontWeight: 700,
                              fontSize: 14,
                              color: C.forest,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {selectedStaff.name}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: 11,
                              color: C.forest,
                              opacity: 0.7,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {selectedStaff.is_admin ? "Admin" : "Staff"}
                          </Typography>
                        </Box>
                        <CheckCircleIcon
                          sx={{ fontSize: 18, color: C.forest }}
                        />
                      </Box>
                    )}
                  </Box>
                  <Button
                    fullWidth
                    variant="contained"
                    endIcon={<ArrowForwardIcon />}
                    onClick={() =>
                      selectedStaff
                        ? setStep(2)
                        : showSnack("Select a staff member first", "error")
                    }
                    disabled={!selectedStaff}
                    sx={nextButtonSx}
                  >
                    Next: Select Customer
                  </Button>
                </Stack>
              </Fade>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <Fade in timeout={280}>
                <Stack spacing={2}>
                  <Box sx={sectionCard}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ mb: 1.25 }}
                    >
                      <Typography sx={{ ...labelSx, mb: 0 }}>
                        Customer
                      </Typography>
                      <Button
                        size="small"
                        startIcon={<AddIcon sx={{ fontSize: 16 }} />}
                        onClick={() => setShowCreateCustomer(true)}
                        sx={{
                          textTransform: "none",
                          fontWeight: 700,
                          fontSize: 12,
                          color: C.forest,
                          bgcolor: C.forestTint,
                          border: `1px solid ${C.forestMute}`,
                          borderRadius: "10px",
                          px: 1.25,
                          py: 0.4,
                          fontFamily: "'DM Sans', sans-serif",
                          "&:hover": { bgcolor: C.forest, color: C.white },
                        }}
                      >
                        Create Customer
                      </Button>
                    </Stack>
                    <SearchDropdown
                      placeholder="Search by name or mobile…"
                      value={customerSearch}
                      onChange={setCustomerSearch}
                      onSelect={(c) => {
                        setSelectedCustomer(c);
                        setCustomerSearch(c ? c.party_name : "");
                      }}
                      options={selectedCustomer ? [] : customerOptions}
                      renderOption={(opt) => (
                        <Box>
                          <Typography
                            sx={{
                              fontWeight: 600,
                              fontSize: 14,
                              color: C.ink,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {opt.party_name}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: 11,
                              color: C.mist,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {[opt.mobile_no, opt.city, opt.slab_name]
                              .filter(Boolean)
                              .join(" · ")}
                          </Typography>
                        </Box>
                      )}
                      emptyLabel={
                        customerSearch.length > 0
                          ? `No customer found for "${customerSearch}"`
                          : "Start typing to search"
                      }
                      onCreateNew={() => setShowCreateCustomer(true)}
                    />
                    {selectedCustomer && (
                      <Box
                        sx={{
                          mt: 1.5,
                          p: 1.75,
                          bgcolor: C.forestTint,
                          borderRadius: "14px",
                        }}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="flex-start"
                        >
                          <Box flex={1}>
                            <Typography
                              sx={{
                                fontWeight: 800,
                                fontSize: 15,
                                color: C.forest,
                                fontFamily: "'DM Sans', sans-serif",
                              }}
                            >
                              {selectedCustomer.party_name}
                            </Typography>
                            {selectedCustomer.company_name && (
                              <Typography
                                sx={{
                                  fontSize: 12,
                                  color: C.forest,
                                  opacity: 0.7,
                                  mt: 0.2,
                                  fontFamily: "'DM Sans', sans-serif",
                                }}
                              >
                                {selectedCustomer.company_name}
                              </Typography>
                            )}
                            <Stack
                              direction="row"
                              spacing={0.6}
                              mt={0.8}
                              flexWrap="wrap"
                              useFlexGap
                            >
                              {selectedCustomer.mobile_no && (
                                <Box
                                  sx={{
                                    px: 0.9,
                                    py: 0.2,
                                    borderRadius: "8px",
                                    bgcolor: C.white,
                                  }}
                                >
                                  <Typography
                                    sx={{
                                      fontSize: 10,
                                      fontWeight: 600,
                                      color: C.forest,
                                      fontFamily: "'DM Mono', monospace",
                                    }}
                                  >
                                    📞 {selectedCustomer.mobile_no}
                                  </Typography>
                                </Box>
                              )}
                              {selectedCustomer.city && (
                                <Box
                                  sx={{
                                    px: 0.9,
                                    py: 0.2,
                                    borderRadius: "8px",
                                    bgcolor: C.white,
                                  }}
                                >
                                  <Typography
                                    sx={{
                                      fontSize: 10,
                                      fontWeight: 600,
                                      color: C.forest,
                                      fontFamily: "'DM Mono', monospace",
                                    }}
                                  >
                                    📍 {selectedCustomer.city}
                                  </Typography>
                                </Box>
                              )}
                              {selectedCustomer.slab_name && (
                                <Box
                                  sx={{
                                    px: 0.9,
                                    py: 0.2,
                                    borderRadius: "8px",
                                    bgcolor: C.goldLight,
                                  }}
                                >
                                  <Typography
                                    sx={{
                                      fontSize: 10,
                                      fontWeight: 700,
                                      color: C.gold,
                                      fontFamily: "'DM Mono', monospace",
                                    }}
                                  >
                                    Slab: {selectedCustomer.slab_name}
                                  </Typography>
                                </Box>
                              )}
                            </Stack>
                          </Box>
                          <IconButton
                            size="small"
                            onClick={() => {
                              setSelectedCustomer(null);
                              setCustomerSearch("");
                            }}
                            sx={{
                              color: C.mist,
                              "&:hover": { color: C.errorFg },
                            }}
                          >
                            <CloseIcon sx={{ fontSize: 18 }} />
                          </IconButton>
                        </Stack>
                      </Box>
                    )}
                  </Box>
                  <Stack direction="row" spacing={1.5}>
                    <Button
                      variant="outlined"
                      onClick={() => setStep(1)}
                      sx={{ ...outlineButtonSx, flex: 1 }}
                    >
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      endIcon={<ArrowForwardIcon />}
                      onClick={handleProceedToScan}
                      disabled={!selectedCustomer}
                      sx={{ ...nextButtonSx, flex: 2 }}
                    >
                      Start Scanning
                    </Button>
                  </Stack>
                </Stack>
              </Fade>
            )}

            {/* STEP 3 – shows only total net weight, no MRP */}
            {step === 3 && (
              <Fade in timeout={280}>
                <Stack spacing={1.75}>
                  <Box
                    sx={{
                      background: `linear-gradient(135deg, ${C.forest}, ${C.forestDark})`,
                      borderRadius: "18px",
                      p: 2,
                      color: C.white,
                      boxShadow: "0 6px 24px rgba(14,61,40,0.28)",
                      position: "relative",
                      overflow: "hidden",
                      "&::before": {
                        content: '""',
                        position: "absolute",
                        top: -30,
                        right: -30,
                        width: 90,
                        height: 90,
                        borderRadius: "50%",
                        background: "rgba(255,255,255,0.07)",
                      },
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                    >
                      <Box>
                        <Typography
                          sx={{
                            fontSize: 9,
                            opacity: 0.7,
                            fontWeight: 700,
                            letterSpacing: 1.2,
                            textTransform: "uppercase",
                            fontFamily: "'DM Mono', monospace",
                          }}
                        >
                          Order
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 14,
                            fontWeight: 800,
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          {finalOrderNo}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: "center" }}>
                        <Typography
                          sx={{
                            fontSize: 28,
                            fontWeight: 900,
                            lineHeight: 1,
                            fontFamily: "'DM Mono', monospace",
                          }}
                        >
                          {scannedItems.length}
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 10,
                            opacity: 0.7,
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          Items
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: "right" }}>
                        <Typography
                          sx={{
                            fontSize: 10,
                            opacity: 0.7,
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          Total Net
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 16,
                            fontWeight: 800,
                            fontFamily: "'DM Mono', monospace",
                          }}
                        >
                          {totalNetWeight.toFixed(3)} g
                        </Typography>
                      </Box>
                    </Stack>
                  </Box>

                  <Box sx={{ ...sectionCard, p: 1.75 }}>
                    <Stack
                      direction="row"
                      spacing={0}
                      divider={
                        <Divider
                          orientation="vertical"
                          flexItem
                          sx={{ borderColor: C.creamBorder }}
                        />
                      }
                    >
                      <Box sx={{ flex: 1, pr: 1.5 }}>
                        <Typography sx={{ ...labelSx, mb: 0.4 }}>
                          Staff
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: C.ink,
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          {selectedStaff?.name}
                        </Typography>
                      </Box>
                      <Box sx={{ flex: 1, pl: 1.5 }}>
                        <Typography sx={{ ...labelSx, mb: 0.4 }}>
                          Customer
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: C.ink,
                            fontFamily: "'DM Sans', sans-serif",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {selectedCustomer?.party_name}
                        </Typography>
                      </Box>
                    </Stack>
                  </Box>

                  <Box
                    sx={{
                      bgcolor: C.white,
                      borderRadius: "18px",
                      border: `1px solid ${C.creamBorder}`,
                      p: 2,
                      boxShadow: "0 2px 16px rgba(26,20,16,0.06)",
                    }}
                  >
                    {scannedItems.length > 0 && (
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          bgcolor: C.cream,
                          borderRadius: "10px",
                          px: 1.5,
                          py: 0.5,
                          mb: 1.5,
                          border: `1px solid ${C.creamBorder}`,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: C.slate,
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          Total Net Weight
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: C.ink,
                            fontFamily: "'DM Mono', monospace",
                          }}
                        >
                          {totalNetWeight.toFixed(3)} g
                        </Typography>
                      </Box>
                    )}
                    <Stack direction="row" spacing={1.25}>
                      <Button
                        variant="contained"
                        startIcon={scanLoading ? null : <QrCodeScannerIcon />}
                        onClick={() => setScanning(true)}
                        disabled={scanLoading}
                        sx={{
                          flex: 1,
                          py: 2,
                          fontSize: 15,
                          fontWeight: 700,
                          textTransform: "none",
                          borderRadius: "14px",
                          bgcolor: C.warnFg,
                          color: C.white,
                          boxShadow: "0 4px 16px rgba(217,119,6,0.3)",
                          fontFamily: "'DM Sans', sans-serif",
                          "&:hover": { bgcolor: "#b45309" },
                        }}
                      >
                        {scanLoading ? (
                          <CircularProgress size={20} sx={{ color: C.white }} />
                        ) : (
                          "Scan QR"
                        )}
                      </Button>
                      <Button
                        variant="contained"
                        endIcon={<ArrowForwardIcon sx={{ fontSize: 15 }} />}
                        onClick={handleGoToSummary}
                        disabled={scannedItems.length === 0}
                        sx={{
                          flex: 1,
                          py: 2,
                          fontSize: 15,
                          fontWeight: 700,
                          textTransform: "none",
                          borderRadius: "14px",
                          bgcolor: C.forest,
                          fontFamily: "'DM Sans', sans-serif",
                          boxShadow:
                            scannedItems.length > 0
                              ? "0 4px 14px rgba(26,95,63,0.28)"
                              : "none",
                          "&:hover": { bgcolor: C.forestDark },
                          "&:disabled": { bgcolor: C.fog, boxShadow: "none" },
                        }}
                      >
                        Next Step
                      </Button>
                    </Stack>

                    {/* Manual tag entry - add an item without scanning */}
                    <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                      <TextField
                        fullWidth
                        size="small"
                        value={manualTag}
                        onChange={(e) => setManualTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddManualTag();
                        }}
                        placeholder="Enter tag no. manually"
                        inputProps={{
                          style: { fontSize: 16 }, // prevents iOS auto-zoom
                          enterKeyHint: "done",
                        }}
                        sx={{
                          "& .MuiOutlinedInput-root": {
                            borderRadius: "12px",
                            bgcolor: C.cream,
                            fontFamily: "'DM Sans', sans-serif",
                            "& fieldset": { borderColor: C.creamBorder },
                            "&:hover fieldset": { borderColor: C.forest },
                            "&.Mui-focused fieldset": {
                              borderColor: C.forest,
                              borderWidth: 2,
                            },
                          },
                        }}
                      />
                      <Button
                        variant="contained"
                        onClick={handleAddManualTag}
                        disabled={scanLoading || !manualTag.trim()}
                        startIcon={<AddIcon />}
                        sx={{
                          px: 2.5,
                          borderRadius: "12px",
                          textTransform: "none",
                          fontWeight: 700,
                          bgcolor: C.forest,
                          fontFamily: "'DM Sans', sans-serif",
                          whiteSpace: "nowrap",
                          "&:hover": { bgcolor: C.forestDark },
                          "&:disabled": { bgcolor: C.fog },
                        }}
                      >
                        Add
                      </Button>
                    </Stack>
                  </Box>

                  {scannedItems.length === 0 ? (
                    <Box sx={{ textAlign: "center", py: 5 }}>
                      <QrCodeScannerIcon
                        sx={{ fontSize: 52, color: C.fog, mb: 1.25 }}
                      />
                      <Typography
                        sx={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: C.mist,
                          fontFamily: "'DM Sans', sans-serif",
                        }}
                      >
                        No items scanned yet
                      </Typography>
                      <Typography
                        sx={{
                          mt: 0.5,
                          fontSize: 12,
                          color: C.mist,
                          fontFamily: "'DM Sans', sans-serif",
                        }}
                      >
                        Tap "Scan QR" to begin
                      </Typography>
                    </Box>
                  ) : (
                    <>
                      <Typography sx={{ ...labelSx, mb: 0.5 }}>
                        Scanned Items ({scannedItems.length})
                      </Typography>
                      {scannedItems.map((item, i) => (
                        <ScannedItemCard
                          key={item.tag_no}
                          item={item}
                          index={i}
                          onRemove={() => handleRemoveItem(item.tag_no)}
                        />
                      ))}
                    </>
                  )}
                </Stack>
              </Fade>
            )}

            {/* STEP 4 – brand cards and final summary (only net & fine) */}
            {step === 4 && (
              <Fade in timeout={280}>
                <Stack spacing={1.5}>
                  <Typography
                    sx={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: C.mist,
                      letterSpacing: 1.5,
                      textTransform: "uppercase",
                      fontFamily: "'DM Mono', monospace",
                      mb: 0.5,
                    }}
                  >
                    {vaMode === VA_MODE.ITEM_DESIGN
                      ? "Items by Type / Design"
                      : "Items by Brand"}
                  </Typography>

                  {Object.entries(itemGroups).map(([groupKey, items]) => (
                    <CompactBrandCard
                      key={groupKey}
                      brand={groupKey}
                      items={items}
                      wastage={brandWastage[groupKey]}
                      onWastageChange={(val) =>
                        setBrandWastage((prev) => ({
                          ...prev,
                          [groupKey]: val,
                        }))
                      }
                    />
                  ))}

                  <Box
                    sx={{
                      bgcolor: C.white,
                      borderRadius: "18px",
                      border: `1px solid ${C.creamBorder}`,
                      p: 2,
                      mt: 1,
                    }}
                  >
                    <Typography fontWeight={800} mb={1.5}>
                      Summary
                    </Typography>
                    <Stack spacing={1}>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2">Total Items</Typography>
                        <Typography fontWeight={700}>
                          {scannedItems.length}
                        </Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2">
                          Total Net Weight
                        </Typography>
                        <Typography fontWeight={700}>
                          {totalNetWeight.toFixed(3)} g
                        </Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2">
                          Total Fine Weight
                        </Typography>
                        <Typography fontWeight={700}>
                          {totalFineWeight.toFixed(3)} g
                        </Typography>
                      </Stack>
                    </Stack>
                  </Box>

                  <Stack direction="row" spacing={1.5}>
                    <Button
                      variant="outlined"
                      startIcon={<ArrowBackIcon />}
                      onClick={() => setStep(3)}
                      sx={outlineButtonSx}
                    >
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      endIcon={finalizing ? null : <CheckCircleOutlineIcon />}
                      onClick={handleFinalize}
                      disabled={finalizing}
                      sx={nextButtonSx}
                      flex={1}
                    >
                      {finalizing ? (
                        <CircularProgress size={24} />
                      ) : (
                        "Finalize Order"
                      )}
                    </Button>
                  </Stack>
                </Stack>
              </Fade>
            )}

            {/* STEP 5 – done screen (no MRP) */}
            {step === 5 && (
              <Fade in timeout={400}>
                <Box sx={{ textAlign: "center", py: 3 }}>
                  <Box
                    sx={{
                      width: 80,
                      height: 80,
                      borderRadius: "50%",
                      bgcolor: C.forestTint,
                      mx: "auto",
                      mb: 3,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: `0 8px 24px rgba(26,95,63,0.2)`,
                      border: `3px solid ${C.forestMute}`,
                    }}
                  >
                    <CheckCircleIcon sx={{ fontSize: 44, color: C.forest }} />
                  </Box>
                  <Typography
                    sx={{
                      color: C.ink,
                      fontWeight: 800,
                      fontSize: 24,
                      mb: 0.75,
                      letterSpacing: "-0.5px",
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    Order Finalized!
                  </Typography>
                  <Typography
                    sx={{
                      color: C.mist,
                      fontSize: 14,
                      mb: 3,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    Order{" "}
                    <strong style={{ color: C.forest }}>{finalOrderNo}</strong>{" "}
                    has been saved.
                  </Typography>

                  <Box sx={{ ...sectionCard, textAlign: "left", mb: 2.5 }}>
                    {[
                      { label: "Staff", value: selectedStaff?.name },
                      {
                        label: "Customer",
                        value: selectedCustomer?.party_name,
                      },
                      { label: "Items", value: scannedItems.length },
                      {
                        label: "Total Net Weight",
                        value: `${totalNetWeight.toFixed(3)} g`,
                      },
                      {
                        label: "Total Fine Weight",
                        value: `${totalFineWeight.toFixed(3)} g`,
                      },
                    ].map((row, i, arr) => (
                      <Box key={row.label}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          py={1.25}
                        >
                          <Typography
                            sx={{
                              fontSize: 13,
                              color: C.mist,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {row.label}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: C.ink,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {row.value}
                          </Typography>
                        </Stack>
                        {i < arr.length - 1 && (
                          <Divider sx={{ borderColor: C.cream }} />
                        )}
                      </Box>
                    ))}
                  </Box>

                  <Button
                    fullWidth
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={handleNewOrder}
                    sx={{
                      py: 2,
                      fontSize: 15,
                      fontWeight: 700,
                      textTransform: "none",
                      borderRadius: "14px",
                      bgcolor: C.forest,
                      boxShadow: "0 6px 20px rgba(26,95,63,0.28)",
                      fontFamily: "'DM Sans', sans-serif",
                      "&:hover": { bgcolor: C.forestDark },
                    }}
                  >
                    New Order
                  </Button>
                  {generatedPdfPath && (
                    <Button
                      variant="outlined"
                      onClick={() => openPdfNative(generatedPdfPath)}
                      sx={{ mt: 1 }}
                    >
                      View PDF
                    </Button>
                  )}
                </Box>
              </Fade>
            )}
          </Box>

          <CreateCustomerModal
            open={showCreateCustomer}
            onClose={() => setShowCreateCustomer(false)}
            slabs={slabs}
            onCreated={(customer) => {
              setSelectedCustomer(customer);
              setCustomerSearch(customer.party_name);
              showSnack(`Customer "${customer.party_name}" created`);
            }}
          />

          <Snackbar
            open={snackbar.open}
            autoHideDuration={3500}
            onClose={() => setSnackbar({ ...snackbar, open: false })}
            anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
          >
            <Alert
              severity={snackbar.severity}
              onClose={() => setSnackbar({ ...snackbar, open: false })}
              sx={{
                borderRadius: "14px",
                fontWeight: 600,
                fontSize: 13,
                boxShadow: "0 6px 20px rgba(0,0,0,0.16)",
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              {snackbar.message}
            </Alert>
          </Snackbar>
        </Box>
      )}
    </>
  );
}
