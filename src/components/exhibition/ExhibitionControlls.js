import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { importExhibitionFromGoogleSheets } from "./db/exhibitionImport";
import ExhibitionNav from "./ExhibitionNav";
import { getVAMode, setVAMode, VA_MODE } from "./vaSettings";
import {
  getAllStaff,
  createStaff,
  updateStaff,
  deleteStaff,
  toggleStaffActive,
  getAllExhibitions,
  getActiveExhibition,
  createExhibition,
  updateExhibition,
  deleteExhibition,
  toggleExhibitionActive,
  getSheetLink,
} from "./db/exhibitionQueries";
import {
  deleteAllImages,
  deleteUnusedImages,
  getImageStorageStats,
} from "./imageUtils";

import {
  Dialog,
  DialogContent,
  DialogActions,
  TextField,
  Switch,
  FormControlLabel,
  Button,
  Snackbar,
  Alert,
  LinearProgress,
  Typography,
  IconButton,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Stack,
  Box,
  Fade,
  Collapse,
  CircularProgress,
  Skeleton,
} from "@mui/material";
import {
  UploadFile as UploadIcon,
  PersonAdd as PersonAddIcon,
  AddBusiness as AddBusinessIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  ArrowBack as ArrowBackIcon,
  Inventory2 as InventoryIcon,
  WarningAmber as WarningIcon,
  Close as CloseIcon,
  People as PeopleIcon,
  Event as EventIcon,
  DeleteSweep as DeleteSweepIcon,
  CleaningServices as CleaningServicesIcon,
  Storage as StorageIcon,
} from "@mui/icons-material";
import { red } from "@mui/material/colors";
import { useSafeAreaTop, useSafeAreaBottom } from "../../utils/safeArea";
// import { useSafeAreaBottom } from "../utils/safeArea";

// ─────────────────────────────────────────────────────────────────
// Design Tokens
// ─────────────────────────────────────────────────────────────────
const C = {
  forest: "#1a5f3f",
  forestDark: "#0e3d28",
  forestMid: "#246b47",
  forestTint: "#f0f9f4",
  forestMute: "#d1ead9",

  ink: "#0f1f17",
  slate: "#4a5c54",
  mist: "#8fa49a",
  fog: "#cdddd5",
  paper: "#f7faf8",
  white: "#ffffff",

  successBg: "#dcfce7",
  successFg: "#16a34a",
  errorBg: "#fee2e2",
  errorFg: "#dc2626",
  warnBg: "#fef9c3",
  warnFg: "#ca8a04",

  // Stat card accent palettes — each stat gets its own colour
  stockBg: "#e8f4ff",
  stockFg: "#2563eb",
  custBg: "#f3e8ff",
  custFg: "#7c3aed",
  slabBg: "#fff7e6",
  slabFg: "#d97706",
};

// ─────────────────────────────────────────────────────────────────
// Tiny helpers
// ─────────────────────────────────────────────────────────────────
function Toggle({ on, onChange }) {
  return (
    <Box
      onClick={onChange}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        width: 40,
        height: 22,
        borderRadius: 11,
        bgcolor: on ? C.forest : C.fog,
        position: "relative",
        cursor: "pointer",
        transition: "background 0.25s",
        flexShrink: 0,
        boxShadow: on ? `0 0 0 3px ${C.forestMute}` : "none",
      }}
    >
      <Box
        sx={{
          position: "absolute",
          left: on ? 20 : 3,
          width: 16,
          height: 16,
          borderRadius: "50%",
          bgcolor: C.white,
          transition: "left 0.22s cubic-bezier(.4,0,.2,1)",
          boxShadow: "0 1px 4px rgba(0,0,0,0.22)",
        }}
      />
    </Box>
  );
}

function StatusPill({ active }) {
  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.6,
        px: 1.2,
        py: 0.3,
        borderRadius: "20px",
        bgcolor: active ? C.successBg : "#f1f5f3",
        border: `1px solid ${active ? "#86efac" : C.fog}`,
      }}
    >
      <Box
        sx={{
          width: 5,
          height: 5,
          borderRadius: "50%",
          bgcolor: active ? C.successFg : C.mist,
        }}
      />
      <Typography
        sx={{
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: 0.6,
          color: active ? C.successFg : C.mist,
          fontFamily: "'DM Mono', monospace",
        }}
      >
        {active ? "ACTIVE" : "INACTIVE"}
      </Typography>
    </Box>
  );
}

function RolePill({ isAdmin }) {
  return (
    <Box
      sx={{
        display: "inline-block",
        px: 1.2,
        py: 0.3,
        borderRadius: "20px",
        bgcolor: isAdmin ? C.errorBg : C.paper,
        border: `1px solid ${isAdmin ? "#fca5a5" : C.fog}`,
      }}
    >
      <Typography
        sx={{
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: 0.6,
          color: isAdmin ? C.errorFg : C.slate,
          fontFamily: "'DM Mono', monospace",
        }}
      >
        {isAdmin ? "ADMIN" : "STAFF"}
      </Typography>
    </Box>
  );
}

function SectionCard({ icon: Icon, title, subtitle, action, children }) {
  return (
    <Box
      sx={{
        bgcolor: C.white,
        borderRadius: "20px",
        border: `1px solid ${C.fog}`,
        overflow: "hidden",
        boxShadow: "0 2px 16px rgba(15,31,23,0.06)",
      }}
    >
      {/* Card header */}
      <Box
        sx={{
          px: 2.5,
          pt: 2.5,
          pb: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${C.paper}`,
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: "10px",
              bgcolor: C.forestTint,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon sx={{ fontSize: 20, color: C.forest }} />
          </Box>
          <Box>
            <Typography
              sx={{
                fontSize: 15,
                fontWeight: 700,
                color: C.ink,
                fontFamily: "'DM Sans', sans-serif",
                lineHeight: 1.2,
              }}
            >
              {title}
            </Typography>
            {subtitle && (
              <Typography
                sx={{
                  fontSize: 11,
                  color: C.mist,
                  fontWeight: 500,
                  mt: 0.2,
                }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
        </Stack>
        {action}
      </Box>
      {children}
    </Box>
  );
}

function AddButton({ label, icon: Icon, onClick }) {
  return (
    <Button
      size="small"
      startIcon={Icon ? <Icon sx={{ fontSize: 15 }} /> : null}
      onClick={onClick}
      sx={{
        height: 32,
        fontSize: 12,
        fontWeight: 700,
        textTransform: "none",
        color: C.forest,
        bgcolor: C.forestTint,
        border: `1px solid ${C.forestMute}`,
        borderRadius: "10px",
        px: 1.5,
        fontFamily: "'DM Sans', sans-serif",
        "&:hover": {
          bgcolor: C.forest,
          color: C.white,
          borderColor: C.forest,
        },
        transition: "all 0.18s",
      }}
    >
      {label}
    </Button>
  );
}

// Premium dialog chrome (gradient header)
function DialogHeader({ icon: Icon, title, onClose }) {
  return (
    <Box
      sx={{
        background: `linear-gradient(135deg, ${C.forest} 0%, ${C.forestDark} 100%)`,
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
            width: 38,
            height: 38,
            borderRadius: "10px",
            bgcolor: "rgba(255,255,255,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon sx={{ fontSize: 20, color: C.white }} />
        </Box>
        <Typography
          sx={{
            fontSize: 17,
            fontWeight: 700,
            color: C.white,
            fontFamily: "'DM Sans', sans-serif",
          }}
        >
          {title}
        </Typography>
      </Stack>
      <IconButton
        onClick={onClose}
        sx={{
          color: "rgba(255,255,255,0.75)",
          "&:hover": { bgcolor: "rgba(255,255,255,0.12)", color: C.white },
          position: "relative",
          zIndex: 1,
        }}
        size="small"
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────
// Helper function to format bytes
// ─────────────────────────────────────────────────────────────────
function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

// ─────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────
export default function ExhibitionControlls() {
  const safeAreaTop = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [importProgress, setImportProgress] = useState(null);
  const [lastImportResult, setLastImportResult] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const [staffList, setStaffList] = useState([]);
  const [exhibitionList, setExhibitionList] = useState([]);
  const [activeExhibition, setActiveExhibition] = useState(null);
  const [vaMode, setVaModeState] = useState(VA_MODE.BRAND);
  const [vaModeLoading, setVaModeLoading] = useState(true);

  const [staffDialog, setStaffDialog] = useState({
    open: false,
    mode: "add",
    data: null,
  });
  const [exhibitionDialog, setExhibitionDialog] = useState({
    open: false,
    mode: "add",
    data: null,
  });
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: "",
    message: "",
    onConfirm: null,
  });

  const [imageStatsLoading, setImageStatsLoading] = useState(false);
  // Image management states
  const [imageStats, setImageStats] = useState(null);
  const [imageManagementDialog, setImageManagementDialog] = useState(false);
  const [deletingImages, setDeletingImages] = useState(false);

  useEffect(() => {
    loadAllData();
    loadImageStats();
    getVAMode().then((mode) => {
      setVaModeState(mode);
      setVaModeLoading(false);
    });
  }, []);

  const handleVaModeChange = async (mode) => {
    setVaModeState(mode); // optimistic UI
    await setVAMode(mode);
    showSnack(
      `Touch % calculation set to ${mode === VA_MODE.ITEM_DESIGN ? "Item Type + Design Wise" : "Brand Wise"}`,
    );
  };

  const showSnack = (message, severity) =>
    setSnackbar({ open: true, message, severity: severity || "success" });

  const loadAllData = async () => {
    try {
      const [staff, exhibitions, active] = await Promise.all([
        getAllStaff(),
        getAllExhibitions(),
        getActiveExhibition(),
      ]);
      setStaffList(staff);
      setExhibitionList(exhibitions);
      setActiveExhibition(active);
    } catch (err) {
      showSnack("Error loading data: " + err.message, "error");
    }
  };

  const loadImageStats = async () => {
    setImageStatsLoading(true);
    try {
      const stats = await getImageStorageStats();
      setImageStats(stats);
    } catch (err) {
      console.error("Failed to load image stats:", err);
    } finally {
      setImageStatsLoading(false);
    }
  };

  // ─── IMAGE MANAGEMENT ─────────────────────────────────────────
  const handleDeleteAllImages = () => {
    setConfirmDialog({
      open: true,
      title: "Delete All Images",
      message: `This will delete all ${imageStats?.totalImages || 0} images (${formatBytes(imageStats?.totalSize || 0)}) from your device. This action cannot be undone.`,
      onConfirm: async () => {
        setDeletingImages(true);
        try {
          const result = await deleteAllImages();
          showSnack(
            `Deleted ${result.deleted} images, freed ${formatBytes(result.freedSpace)}`,
            "success",
          );
          await loadImageStats();
          setImageManagementDialog(false);
        } catch (err) {
          showSnack("Failed to delete images: " + err.message, "error");
        } finally {
          setDeletingImages(false);
        }
      },
    });
  };

  const handleDeleteUnusedImages = () => {
    setConfirmDialog({
      open: true,
      title: "Delete Unused Images",
      message:
        "This will delete images for stock items that no longer exist in the database. Active stock images will be kept.",
      onConfirm: async () => {
        setDeletingImages(true);
        try {
          const result = await deleteUnusedImages();
          if (result.deleted === 0) {
            showSnack("No unused images found", "info");
          } else {
            showSnack(
              `Deleted ${result.deleted} unused images, freed ${formatBytes(result.freedSpace)}`,
              "success",
            );
          }
          await loadImageStats();
          setImageManagementDialog(false);
        } catch (err) {
          showSnack("Failed to delete unused images: " + err.message, "error");
        } finally {
          setDeletingImages(false);
        }
      },
    });
  };

  // ─── IMPORT (from Google Sheets) ───────────────────────────────
  const handleImport = async () => {
    try {
      setLoading(true);
      setImportProgress({
        stage: "Fetching Google Sheet…",
        current: 0,
        total: 0,
      });

      const licenseSheetId = await getSheetLink();
      if (!licenseSheetId) {
        throw new Error(
          "No Google Sheet is linked to this license yet. Please contact support to configure it.",
        );
      }

      const counts = await importExhibitionFromGoogleSheets((progress) => {
        setImportProgress({
          stage:
            progress.sheet === "FETCH"
              ? "Fetching Google Sheet…"
              : progress.sheet === "STOCK_IMAGES"
                ? `Downloading images… (${progress.current}/${progress.total})`
                : `Importing ${progress.sheet}…`,
          current: progress.current,
          total: progress.total,
          inserted: progress.inserted,
          skipped: progress.skipped,
          imagesFailed: progress.imagesFailed || 0,
        });
      }, licenseSheetId); // ← was missing before

      setImportProgress(null);
      setLoading(false);
      setLastImportResult(counts);

      const parts = [];
      if (counts.stock) parts.push(`📦 ${counts.stock.inserted} stocks`);
      if (counts.customer)
        parts.push(`👥 ${counts.customer.inserted} customers`);
      if (counts.slab) parts.push(`📋 ${counts.slab.inserted} slabs`);

      const msg = parts.length
        ? "Import complete!  " + parts.join("  •  ")
        : "Import complete (no data found)";
      const sev = counts.stock?.imagesFailed > 0 ? "warning" : "success";
      showSnack(msg, sev);
      await loadAllData();
      await loadImageStats(); // Refresh image stats after import
    } catch (err) {
      console.error("[IMPORT] Error:", err);
      setImportProgress(null);
      setLoading(false);
      showSnack("Import failed: " + err.message, "error");
    }
  };

  // ─── Staff handlers ───────────────────────────────────────────
  const handleStaffSave = async () => {
    try {
      const { mode, data } = staffDialog;
      const name = data?.name?.trim();
      if (!name) {
        showSnack("Name is required", "error");
        return;
      }
      if (mode === "add") {
        await createStaff(name, data.is_admin ? 1 : 0);
        showSnack("Staff member added");
      } else {
        await updateStaff(data.id, name, data.active, data.is_admin);
        showSnack("Staff member updated");
      }
      setStaffDialog({ open: false, mode: "add", data: null });
      await loadAllData();
    } catch (err) {
      showSnack("Error saving staff: " + err.message, "error");
    }
  };

  const handleStaffDelete = (id) => {
    setConfirmDialog({
      open: true,
      title: "Delete Staff Member",
      message: "Are you sure? This cannot be undone.",
      onConfirm: async () => {
        await deleteStaff(id);
        showSnack("Staff member deleted");
        await loadAllData();
      },
    });
  };

  // ─── Exhibition handlers ──────────────────────────────────────
  const handleExhibitionSave = async () => {
    try {
      const { mode, data } = exhibitionDialog;
      const name = data?.name?.trim();
      if (!name) {
        showSnack("Exhibition name is required", "error");
        return;
      }
      if (mode === "add") {
        await createExhibition(name);
        showSnack("Exhibition created");
      } else {
        await updateExhibition(data.id, name);
        showSnack("Exhibition updated");
      }
      setExhibitionDialog({ open: false, mode: "add", data: null });
      await loadAllData();
    } catch (err) {
      showSnack("Error saving exhibition: " + err.message, "error");
    }
  };

  const handleExhibitionDelete = (id) => {
    setConfirmDialog({
      open: true,
      title: "Delete Exhibition",
      message: "Are you sure? This cannot be undone.",
      onConfirm: async () => {
        await deleteExhibition(id);
        showSnack("Exhibition deleted");
        await loadAllData();
      },
    });
  };

  // ─── Progress helpers ─────────────────────────────────────────
  const progressPercent =
    importProgress?.total > 0
      ? Math.min(100, (importProgress.current / importProgress.total) * 100)
      : 0;

  // Only the stats that actually have data
  const importStats = lastImportResult
    ? [
        lastImportResult.stock && {
          key: "stock",
          label: "Stocks",
          value: lastImportResult.stock.inserted,
          bg: C.stockBg,
          fg: C.stockFg,
          emoji: "📦",
        },
        lastImportResult.customer && {
          key: "customer",
          label: "Customers",
          value: lastImportResult.customer.inserted,
          bg: C.custBg,
          fg: C.custFg,
          emoji: "👥",
        },
        lastImportResult.slab && {
          key: "slab",
          label: "Slabs",
          value: lastImportResult.slab.inserted,
          bg: C.slabBg,
          fg: C.slabFg,
          emoji: "📋",
        },
      ].filter(Boolean)
    : [];

  // ─────────────────────────────────────────────────────────────
  // Shared input styles
  // ─────────────────────────────────────────────────────────────
  const inputSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: "12px",
      fontFamily: "'DM Sans', sans-serif",
      fontSize: 14,
      "& fieldset": { borderColor: C.fog },
      "&:hover fieldset": { borderColor: C.forestMid },
      "&.Mui-focused fieldset": { borderColor: C.forest, borderWidth: 2 },
    },
    "& .MuiInputLabel-root.Mui-focused": { color: C.forest },
    "& .MuiInputLabel-root": {
      fontFamily: "'DM Sans', sans-serif",
      fontSize: 14,
    },
  };

  const switchSx = (fg) => ({
    "& .MuiSwitch-switchBase.Mui-checked": { color: fg },
    "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
      backgroundColor: fg,
    },
  });

  const dialogPaperSx = {
    borderRadius: "24px",
    boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
    overflow: "hidden",
  };

  const saveButtonSx = (bg) => ({
    textTransform: "none",
    fontWeight: 700,
    bgcolor: bg,
    borderRadius: "12px",
    px: 3,
    fontFamily: "'DM Sans', sans-serif",
    fontSize: 14,
    "&:hover": { bgcolor: C.forestDark },
    transition: "all 0.18s",
  });

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────
  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: C.paper,
        pt: safeAreaTop,
        pb: safeAreaBottom,
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      {/* ── Page wrapper ──────────────────────────────────────── */}
      <Box sx={{ maxWidth: 560, mx: "auto", px: 2, py: 2.5 }}>
        <Stack spacing={2.5}>
          {/* ── Top nav bar ───────────────────────────────────── */}
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <IconButton
              onClick={() => navigate(-1)}
              size="small"
              sx={{
                width: 38,
                height: 38,
                bgcolor: C.white,
                border: `1px solid ${C.fog}`,
                borderRadius: "12px",
                color: C.ink,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                "&:hover": {
                  bgcolor: C.forestTint,
                  borderColor: C.forestMute,
                  color: C.forest,
                },
                transition: "all 0.18s",
              }}
            >
              <ArrowBackIcon sx={{ fontSize: 18 }} />
            </IconButton>

            <Box flex={1}>
              <Typography
                sx={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: C.ink,
                  letterSpacing: "-0.4px",
                  lineHeight: 1.2,
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                Exhibition Control
              </Typography>
              <Typography
                sx={{ fontSize: 12, color: C.mist, fontWeight: 500, mt: 0.25 }}
              >
                Manage exhibitions, staff &amp; data import
              </Typography>
            </Box>
          </Stack>
          <ExhibitionNav />
          {/* ── Active Exhibition Banner ───────────────────────── */}
          {activeExhibition && (
            <Fade in={!!activeExhibition}>
              <Box
                sx={{
                  background: `linear-gradient(135deg, ${C.forest} 0%, ${C.forestDark} 100%)`,
                  borderRadius: "20px",
                  px: 2.5,
                  py: 2,
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  position: "relative",
                  overflow: "hidden",
                  boxShadow: "0 8px 28px rgba(14,61,40,0.28)",
                  "&::before": {
                    content: '""',
                    position: "absolute",
                    top: -30,
                    right: -30,
                    width: 110,
                    height: 110,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.08)",
                  },
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    bottom: -20,
                    right: 40,
                    width: 70,
                    height: 70,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.05)",
                  },
                }}
              >
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: "12px",
                    bgcolor: "rgba(255,255,255,0.18)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    position: "relative",
                    zIndex: 1,
                  }}
                >
                  <EventIcon sx={{ fontSize: 22, color: C.white }} />
                </Box>
                <Box sx={{ position: "relative", zIndex: 1 }}>
                  <Typography
                    sx={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: "rgba(255,255,255,0.6)",
                      letterSpacing: 1.2,
                      textTransform: "uppercase",
                      fontFamily: "'DM Mono', monospace",
                      mb: 0.3,
                    }}
                  >
                    Active Exhibition
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 18,
                      fontWeight: 800,
                      color: C.white,
                      letterSpacing: "-0.3px",
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    {activeExhibition?.name || "—"}
                  </Typography>
                </Box>
              </Box>
            </Fade>
          )}
          {/* ── VA% Calculation Mode ─────────────────────────────── */}
          {!vaModeLoading && (
            <Box
              sx={{
                bgcolor: C.white,
                borderRadius: "20px",
                border: `1px solid ${C.fog}`,
                p: 2.5,
                boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
              }}
            >
              <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
                sx={{ mb: 1.5 }}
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
                  }}
                >
                  <Typography sx={{ fontSize: 18 }}>⚖️</Typography>
                </Box>
                <Box>
                  <Typography
                    sx={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: C.ink,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    Touch % Calculation Mode
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 11,
                      color: C.mist,
                      fontWeight: 500,
                      mt: 0.2,
                    }}
                  >
                    How VA% is looked up during order creation
                  </Typography>
                </Box>
              </Stack>

              <Box
                sx={{
                  display: "flex",
                  gap: 1,
                  bgcolor: C.paper,
                  borderRadius: "12px",
                  p: 0.5,
                }}
              >
                {[
                  { value: VA_MODE.BRAND, label: "Brand Wise" },
                  {
                    value: VA_MODE.ITEM_DESIGN,
                    label: "Item Type + Design Wise",
                  },
                ].map((opt) => {
                  const active = vaMode === opt.value;
                  return (
                    <Box
                      key={opt.value}
                      onClick={() => !active && handleVaModeChange(opt.value)}
                      sx={{
                        flex: 1,
                        textAlign: "center",
                        py: 1.1,
                        borderRadius: "10px",
                        bgcolor: active ? C.forest : "transparent",
                        color: active ? C.white : C.slate,
                        fontWeight: 700,
                        fontSize: 12.5,
                        fontFamily: "'DM Sans', sans-serif",
                        cursor: active ? "default" : "pointer",
                        transition: "all 0.18s",
                        "&:hover": active
                          ? {}
                          : { bgcolor: "rgba(26,95,63,0.08)" },
                      }}
                    >
                      {opt.label}
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}

          {/* ── Image Storage Card ─────────────────────────────── */}
          {/* Storage calculation in progress */}
          {imageStatsLoading && (
            <Box
              sx={{
                bgcolor: C.white,
                borderRadius: "20px",
                border: `1px solid ${C.fog}`,
                p: 2.5,
                boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Skeleton
                  variant="rounded"
                  width={48}
                  height={48}
                  sx={{ borderRadius: "14px" }}
                />
                <Box flex={1}>
                  <Skeleton variant="text" width="55%" height={20} />
                  <Skeleton variant="text" width="35%" height={16} />
                </Box>
                <CircularProgress size={18} sx={{ color: C.forest }} />
              </Stack>
              <Typography
                sx={{ fontSize: 12, color: C.mist, fontWeight: 500, mt: 1 }}
              >
                Calculating image storage…
              </Typography>
            </Box>
          )}
          {!imageStatsLoading && imageStats && imageStats.totalImages > 0 && (
            <Box
              onClick={() => setImageManagementDialog(true)}
              sx={{
                bgcolor: C.white,
                borderRadius: "20px",
                border: `1px solid ${C.fog}`,
                p: 2.5,
                cursor: "pointer",
                transition: "all 0.2s",
                boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
                "&:hover": {
                  borderColor: C.forestMute,
                  transform: "translateY(-2px)",
                  boxShadow: "0 6px 20px rgba(26,95,63,0.12)",
                },
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: "14px",
                    bgcolor: C.stockBg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: `1px solid ${C.stockFg}22`,
                  }}
                >
                  <StorageIcon sx={{ fontSize: 24, color: C.stockFg }} />
                </Box>
                <Box flex={1}>
                  <Typography
                    sx={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: C.ink,
                      fontFamily: "'DM Sans', sans-serif",
                      lineHeight: 1.2,
                    }}
                  >
                    Image Storage
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 12,
                      color: C.mist,
                      fontWeight: 500,
                      mt: 0.3,
                    }}
                  >
                    {imageStats.totalImages} images •{" "}
                    {formatBytes(imageStats.totalSize)}
                  </Typography>
                </Box>
                <Typography
                  sx={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: C.forest,
                    letterSpacing: 0.3,
                  }}
                >
                  Manage →
                </Typography>
              </Stack>
            </Box>
          )}

          {/* ── Import Progress ────────────────────────────────── */}
          <Collapse in={!!importProgress}>
            <Box
              sx={{
                bgcolor: C.white,
                borderRadius: "16px",
                border: `1px solid ${C.fog}`,
                p: 2.5,
                boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
              }}
            >
              <Stack spacing={1.5}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Typography
                    sx={{
                      fontSize: 14,
                      fontWeight: 600,
                      color: C.ink,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    {importProgress?.stage}
                  </Typography>
                  {importProgress?.total > 0 && (
                    <Typography
                      sx={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: C.forest,
                        fontFamily: "'DM Mono', monospace",
                      }}
                    >
                      {importProgress.current} / {importProgress.total}
                    </Typography>
                  )}
                </Stack>

                {importProgress?.total > 0 && (
                  <LinearProgress
                    variant="determinate"
                    value={progressPercent}
                    sx={{
                      height: 5,
                      borderRadius: "99px",
                      bgcolor: C.forestMute,
                      "& .MuiLinearProgress-bar": {
                        bgcolor: C.forest,
                        borderRadius: "99px",
                      },
                    }}
                  />
                )}

                {importProgress?.inserted !== undefined && (
                  <Stack direction="row" spacing={1}>
                    <Box
                      sx={{
                        px: 1.2,
                        py: 0.4,
                        borderRadius: "8px",
                        bgcolor: C.successBg,
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: C.successFg,
                        }}
                      >
                        ✓ {importProgress.inserted} inserted
                      </Typography>
                    </Box>
                    {importProgress.skipped > 0 && (
                      <Box
                        sx={{
                          px: 1.2,
                          py: 0.4,
                          borderRadius: "8px",
                          bgcolor: C.paper,
                        }}
                      >
                        <Typography
                          sx={{ fontSize: 11, fontWeight: 700, color: C.slate }}
                        >
                          ⊘ {importProgress.skipped} skipped
                        </Typography>
                      </Box>
                    )}
                    {importProgress.imagesFailed > 0 && (
                      <Box
                        sx={{
                          px: 1.2,
                          py: 0.4,
                          borderRadius: "8px",
                          bgcolor: C.warnBg,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: C.warnFg,
                          }}
                        >
                          ⚠ {importProgress.imagesFailed} images failed
                        </Typography>
                      </Box>
                    )}
                  </Stack>
                )}
              </Stack>
            </Box>
          </Collapse>

          {/* ── Import Summary Cards ───────────────────────────── */}
          {importStats.length > 0 && (
            <Collapse in={importStats.length > 0}>
              {importStats.length > 0 && (
                <Box
                  sx={{
                    bgcolor: C.white,
                    borderRadius: "20px",
                    border: `1px solid ${C.fog}`,
                    p: 2.5,
                    boxShadow: "0 2px 16px rgba(0,0,0,0.05)",
                  }}
                >
                  {/* Header row */}
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    mb={2}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          bgcolor: C.successFg,
                          boxShadow: `0 0 0 3px ${C.successBg}`,
                        }}
                      />
                      <Typography
                        sx={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: C.ink,
                          fontFamily: "'DM Sans', sans-serif",
                        }}
                      >
                        Import Complete
                      </Typography>
                    </Stack>

                    {/* Only show "View Stock" when stock was imported */}
                    {lastImportResult?.stock && (
                      <Button
                        size="small"
                        startIcon={<InventoryIcon sx={{ fontSize: 14 }} />}
                        onClick={() => navigate("/exhibition-stock")}
                        sx={{
                          height: 28,
                          fontSize: 11,
                          fontWeight: 700,
                          textTransform: "none",
                          color: C.forest,
                          bgcolor: C.forestTint,
                          border: `1px solid ${C.forestMute}`,
                          borderRadius: "10px",
                          px: 1.5,
                          fontFamily: "'DM Sans', sans-serif",
                          "&:hover": {
                            bgcolor: C.forest,
                            color: C.white,
                            borderColor: C.forest,
                          },
                          transition: "all 0.18s",
                        }}
                      >
                        View Stock
                      </Button>
                    )}
                  </Stack>

                  <Box
                    sx={{
                      display: "flex",
                      gap: 1.5,
                      justifyContent: "space-between",
                    }}
                  >
                    {importStats.map(({ key, label, value, bg, fg, emoji }) => (
                      <Box
                        key={key}
                        sx={{
                          flex: 1,
                          bgcolor: bg,
                          borderRadius: "14px",
                          p: 1.8,
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 0.5,
                          border: `1px solid ${fg}22`,
                          minWidth: 0,
                        }}
                      >
                        <Typography sx={{ fontSize: 20 }}>{emoji}</Typography>
                        <Typography
                          sx={{
                            fontSize: 26,
                            fontWeight: 800,
                            color: fg,
                            lineHeight: 1,
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          {value}
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: fg,
                            opacity: 0.8,
                            fontFamily: "'DM Mono', monospace",
                            letterSpacing: 0.5,
                          }}
                        >
                          {label}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}
            </Collapse>
          )}

          {/* ── Import Excel Button ────────────────────────────── */}
          <Box
            onClick={!loading ? handleImport : undefined}
            sx={{
              bgcolor: C.white,
              borderRadius: "20px",
              border: `2px dashed ${loading ? C.fog : C.forest}`,
              p: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.6 : 1,
              transition: "all 0.2s",
              "&:hover": loading
                ? {}
                : {
                    bgcolor: C.forestTint,
                    borderColor: C.forestDark,
                    transform: "translateY(-1px)",
                    boxShadow: "0 6px 20px rgba(26,95,63,0.12)",
                  },
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                sx={{
                  width: 46,
                  height: 46,
                  borderRadius: "14px",
                  bgcolor: C.forestTint,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: `1px solid ${C.forestMute}`,
                }}
              >
                <UploadIcon sx={{ fontSize: 22, color: C.forest }} />
              </Box>
              <Box>
                <Typography
                  sx={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: C.ink,
                    fontFamily: "'DM Sans', sans-serif",
                    lineHeight: 1.25,
                  }}
                >
                  {loading ? "Importing…" : "Import from Google Sheets"}
                </Typography>
                <Typography
                  sx={{ fontSize: 11, color: C.mist, fontWeight: 500, mt: 0.3 }}
                >
                  Stock · Customers · Slabs
                </Typography>
              </Box>
            </Stack>
            <Typography
              sx={{
                fontSize: 12,
                fontWeight: 700,
                color: C.forest,
                letterSpacing: 0.3,
              }}
            >
              Sync →
            </Typography>
          </Box>

          {/* ── Staff Section ──────────────────────────────────── */}
          <SectionCard
            icon={PeopleIcon}
            title="Staff Members"
            subtitle={
              staffList.length === 0
                ? "None yet"
                : `${staffList.length} member${staffList.length !== 1 ? "s" : ""}`
            }
            action={
              <AddButton
                label="Add"
                icon={PersonAddIcon}
                onClick={() =>
                  setStaffDialog({
                    open: true,
                    mode: "add",
                    data: { name: "", active: 1, is_admin: 0 },
                  })
                }
              />
            }
          >
            {staffList.length === 0 ? (
              <Box sx={{ py: 5, textAlign: "center" }}>
                <PeopleIcon sx={{ fontSize: 44, color: C.fog, mb: 1 }} />
                <Typography
                  sx={{
                    fontSize: 13,
                    color: C.mist,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  No staff members yet
                </Typography>
              </Box>
            ) : (
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: C.paper }}>
                    {["Name", "Active", "Role", ""].map((h, i) => (
                      <TableCell
                        key={i}
                        align={i > 1 ? "center" : "left"}
                        sx={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: C.mist,
                          letterSpacing: 0.8,
                          textTransform: "uppercase",
                          py: 1.2,
                          fontFamily: "'DM Mono', monospace",
                          borderBottom: `1px solid ${C.fog}`,
                        }}
                      >
                        {h}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {staffList.map((staff, idx) => (
                    <TableRow
                      key={staff.id}
                      sx={{
                        "&:hover": { bgcolor: C.paper },
                        "& td": {
                          borderBottom:
                            idx === staffList.length - 1
                              ? "none"
                              : `1px solid ${C.paper}`,
                        },
                        transition: "background 0.15s",
                      }}
                    >
                      <TableCell sx={{ py: 1.5, pl: 2.5 }}>
                        <Typography
                          sx={{
                            fontSize: 13,
                            fontWeight: 600,
                            color: C.ink,
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                        >
                          {staff.name}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Toggle
                          on={staff.active === 1}
                          onChange={() =>
                            toggleStaffActive(staff.id).then(loadAllData)
                          }
                        />
                      </TableCell>
                      <TableCell align="center" sx={{ py: 1.5 }}>
                        <RolePill isAdmin={staff.is_admin === 1} />
                      </TableCell>
                      <TableCell align="right" sx={{ py: 1.5, pr: 2 }}>
                        <Stack
                          direction="row"
                          spacing={0.5}
                          justifyContent="flex-end"
                        >
                          <IconButton
                            size="small"
                            onClick={() =>
                              setStaffDialog({
                                open: true,
                                mode: "edit",
                                data: { ...staff },
                              })
                            }
                            sx={{
                              width: 30,
                              height: 30,
                              borderRadius: "8px",
                              color: C.forest,
                              "&:hover": { bgcolor: C.forestTint },
                            }}
                          >
                            <EditIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => handleStaffDelete(staff.id)}
                            sx={{
                              width: 30,
                              height: 30,
                              borderRadius: "8px",
                              color: C.errorFg,
                              "&:hover": { bgcolor: C.errorBg },
                            }}
                          >
                            <DeleteIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </SectionCard>

          {/* ── Exhibition Section ─────────────────────────────── */}
          <SectionCard
            icon={EventIcon}
            title="Exhibitions"
            subtitle={
              exhibitionList.length === 0
                ? "None yet"
                : `${exhibitionList.length} total · one active at a time`
            }
            action={
              <AddButton
                label="Add"
                icon={AddBusinessIcon}
                onClick={() =>
                  setExhibitionDialog({
                    open: true,
                    mode: "add",
                    data: { name: "", active: 0 },
                  })
                }
              />
            }
          >
            {exhibitionList.length === 0 ? (
              <Box sx={{ py: 5, textAlign: "center" }}>
                <EventIcon sx={{ fontSize: 44, color: C.fog, mb: 1 }} />
                <Typography
                  sx={{
                    fontSize: 13,
                    color: C.mist,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  No exhibitions yet
                </Typography>
              </Box>
            ) : (
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: C.paper }}>
                    {["Name", "Active", ""].map((h, i) => (
                      <TableCell
                        key={i}
                        align={i === 2 ? "right" : "left"}
                        sx={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: C.mist,
                          letterSpacing: 0.8,
                          textTransform: "uppercase",
                          py: 1.2,
                          fontFamily: "'DM Mono', monospace",
                          borderBottom: `1px solid ${C.fog}`,
                        }}
                      >
                        {h}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {exhibitionList.map((ex, idx) => (
                    <TableRow
                      key={ex.id}
                      sx={{
                        bgcolor: ex.active === 1 ? C.forestTint : "transparent",
                        "&:hover": {
                          bgcolor: ex.active === 1 ? C.forestTint : C.paper,
                        },
                        "& td": {
                          borderBottom:
                            idx === exhibitionList.length - 1
                              ? "none"
                              : `1px solid ${C.paper}`,
                        },
                        transition: "background 0.15s",
                      }}
                    >
                      <TableCell sx={{ py: 1.5, pl: 2.5 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography
                            sx={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: C.ink,
                              fontFamily: "'DM Sans', sans-serif",
                            }}
                          >
                            {ex.name}
                          </Typography>
                          {ex.active === 1 && (
                            <Box
                              sx={{
                                px: 1,
                                py: 0.25,
                                borderRadius: "6px",
                                bgcolor: C.forest,
                              }}
                            >
                              <Typography
                                sx={{
                                  fontSize: 9,
                                  fontWeight: 800,
                                  color: C.white,
                                  letterSpacing: 0.8,
                                  fontFamily: "'DM Mono', monospace",
                                }}
                              >
                                ACTIVE
                              </Typography>
                            </Box>
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Toggle
                          on={ex.active === 1}
                          onChange={() =>
                            toggleExhibitionActive(ex.id).then(loadAllData)
                          }
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ py: 1.5, pr: 2 }}>
                        <Stack
                          direction="row"
                          spacing={0.5}
                          justifyContent="flex-end"
                        >
                          <IconButton
                            size="small"
                            onClick={() =>
                              setExhibitionDialog({
                                open: true,
                                mode: "edit",
                                data: { ...ex },
                              })
                            }
                            sx={{
                              width: 30,
                              height: 30,
                              borderRadius: "8px",
                              color: C.forest,
                              "&:hover": { bgcolor: C.forestTint },
                            }}
                          >
                            <EditIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => handleExhibitionDelete(ex.id)}
                            sx={{
                              width: 30,
                              height: 30,
                              borderRadius: "8px",
                              color: C.errorFg,
                              "&:hover": { bgcolor: C.errorBg },
                            }}
                          >
                            <DeleteIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </SectionCard>
        </Stack>
      </Box>

      {/* ─── Image Management Dialog ─────────────────────────────── */}
      <Dialog
        open={imageManagementDialog}
        onClose={() => setImageManagementDialog(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogHeader
          icon={StorageIcon}
          title="Image Storage Management"
          onClose={() => setImageManagementDialog(false)}
        />
        <DialogContent sx={{ p: 3 }}>
          <Stack spacing={2.5}>
            {/* Storage Stats */}
            <Box
              sx={{
                bgcolor: C.paper,
                borderRadius: "16px",
                p: 2.5,
                border: `1px solid ${C.fog}`,
              }}
            >
              <Stack spacing={1.5}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography
                    sx={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: C.mist,
                      fontFamily: "'DM Mono', monospace",
                      letterSpacing: 0.5,
                    }}
                  >
                    TOTAL IMAGES
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 20,
                      fontWeight: 800,
                      color: C.ink,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    {imageStats?.totalImages || 0}
                  </Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between">
                  <Typography
                    sx={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: C.mist,
                      fontFamily: "'DM Mono', monospace",
                      letterSpacing: 0.5,
                    }}
                  >
                    STORAGE USED
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 20,
                      fontWeight: 800,
                      color: C.stockFg,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    {formatBytes(imageStats?.totalSize || 0)}
                  </Typography>
                </Stack>
              </Stack>
            </Box>

            {/* Action Buttons */}
            <Stack spacing={1.5}>
              {/* Delete Unused */}
              <Box
                onClick={deletingImages ? undefined : handleDeleteUnusedImages}
                sx={{
                  bgcolor: C.white,
                  border: `1.5px solid ${C.warnFg}33`,
                  borderRadius: "16px",
                  p: 2,
                  cursor: deletingImages ? "not-allowed" : "pointer",
                  opacity: deletingImages ? 0.5 : 1,
                  transition: "all 0.18s",
                  "&:hover": deletingImages
                    ? {}
                    : {
                        bgcolor: C.warnBg,
                        borderColor: C.warnFg,
                        transform: "translateY(-1px)",
                      },
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: "12px",
                      bgcolor: C.warnBg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <CleaningServicesIcon
                      sx={{ fontSize: 20, color: C.warnFg }}
                    />
                  </Box>
                  <Box flex={1}>
                    <Typography
                      sx={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: C.ink,
                        fontFamily: "'DM Sans', sans-serif",
                        lineHeight: 1.2,
                      }}
                    >
                      Delete Unused Images
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: 11,
                        color: C.mist,
                        fontWeight: 500,
                        mt: 0.3,
                      }}
                    >
                      Remove orphaned images
                    </Typography>
                  </Box>
                </Stack>
              </Box>

              {/* Delete All */}
              <Box
                onClick={deletingImages ? undefined : handleDeleteAllImages}
                sx={{
                  bgcolor: C.white,
                  border: `1.5px solid ${C.errorFg}33`,
                  borderRadius: "16px",
                  p: 2,
                  cursor: deletingImages ? "not-allowed" : "pointer",
                  opacity: deletingImages ? 0.5 : 1,
                  transition: "all 0.18s",
                  "&:hover": deletingImages
                    ? {}
                    : {
                        bgcolor: C.errorBg,
                        borderColor: C.errorFg,
                        transform: "translateY(-1px)",
                      },
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: "12px",
                      bgcolor: C.errorBg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <DeleteSweepIcon sx={{ fontSize: 20, color: C.errorFg }} />
                  </Box>
                  <Box flex={1}>
                    <Typography
                      sx={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: C.ink,
                        fontFamily: "'DM Sans', sans-serif",
                        lineHeight: 1.2,
                      }}
                    >
                      Delete All Images
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: 11,
                        color: C.mist,
                        fontWeight: 500,
                        mt: 0.3,
                      }}
                    >
                      Clear entire image cache
                    </Typography>
                  </Box>
                </Stack>
              </Box>
            </Stack>

            {deletingImages && (
              <Box sx={{ textAlign: "center", py: 2 }}>
                <CircularProgress size={32} sx={{ color: C.forest }} />
                <Typography
                  sx={{
                    fontSize: 12,
                    color: C.mist,
                    mt: 1.5,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  Deleting images...
                </Typography>
              </Box>
            )}
          </Stack>
        </DialogContent>
      </Dialog>

      {/* ─── Staff Dialog ─────────────────────────────────────────── */}
      <Dialog
        open={staffDialog.open}
        onClose={() => setStaffDialog({ open: false, mode: "add", data: null })}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogHeader
          icon={PersonAddIcon}
          title={
            staffDialog.mode === "add"
              ? "New Staff Member"
              : "Edit Staff Member"
          }
          onClose={() =>
            setStaffDialog({ open: false, mode: "add", data: null })
          }
        />
        <DialogContent sx={{ p: 3 }}>
          <TextField
            autoFocus
            label="Full Name"
            fullWidth
            value={staffDialog.data?.name || ""}
            onChange={(e) =>
              setStaffDialog({
                ...staffDialog,
                data: { ...staffDialog.data, name: e.target.value },
              })
            }
            sx={{ ...inputSx, mb: 2 }}
          />
          {staffDialog.mode === "edit" && (
            <FormControlLabel
              control={
                <Switch
                  checked={staffDialog.data?.active === 1}
                  onChange={(e) =>
                    setStaffDialog({
                      ...staffDialog,
                      data: {
                        ...staffDialog.data,
                        active: e.target.checked ? 1 : 0,
                      },
                    })
                  }
                  sx={switchSx(C.successFg)}
                />
              }
              label={
                <Typography
                  sx={{
                    fontSize: 14,
                    fontWeight: 500,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  Active
                </Typography>
              }
              sx={{ display: "flex", mb: 1 }}
            />
          )}
          <FormControlLabel
            control={
              <Switch
                checked={staffDialog.data?.is_admin === 1}
                onChange={(e) =>
                  setStaffDialog({
                    ...staffDialog,
                    data: {
                      ...staffDialog.data,
                      is_admin: e.target.checked ? 1 : 0,
                    },
                  })
                }
                sx={switchSx(C.errorFg)}
              />
            }
            label={
              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 500,
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                Admin Access
              </Typography>
            }
            sx={{ display: "flex" }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 0, gap: 1 }}>
          <Button
            onClick={() =>
              setStaffDialog({ open: false, mode: "add", data: null })
            }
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
            onClick={handleStaffSave}
            sx={saveButtonSx(C.forest)}
          >
            {staffDialog.mode === "add" ? "Add Staff" : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ─── Exhibition Dialog ────────────────────────────────────── */}
      <Dialog
        open={exhibitionDialog.open}
        onClose={() =>
          setExhibitionDialog({ open: false, mode: "add", data: null })
        }
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogHeader
          icon={AddBusinessIcon}
          title={
            exhibitionDialog.mode === "add"
              ? "New Exhibition"
              : "Edit Exhibition"
          }
          onClose={() =>
            setExhibitionDialog({ open: false, mode: "add", data: null })
          }
        />
        <DialogContent sx={{ p: 3 }}>
          <TextField
            autoFocus
            label="Exhibition Name"
            fullWidth
            value={exhibitionDialog.data?.name || ""}
            onChange={(e) =>
              setExhibitionDialog({
                ...exhibitionDialog,
                data: { ...exhibitionDialog.data, name: e.target.value },
              })
            }
            sx={inputSx}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 0, gap: 1 }}>
          <Button
            onClick={() =>
              setExhibitionDialog({ open: false, mode: "add", data: null })
            }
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
            onClick={handleExhibitionSave}
            sx={saveButtonSx(C.forest)}
          >
            {exhibitionDialog.mode === "add"
              ? "Create Exhibition"
              : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ─── Confirm Delete Dialog ────────────────────────────────── */}
      <Dialog
        open={confirmDialog.open}
        onClose={() => setConfirmDialog({ ...confirmDialog, open: false })}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <Box sx={{ p: 3.5, textAlign: "center" }}>
          <Box
            sx={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              bgcolor: C.errorBg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              mx: "auto",
              mb: 2,
            }}
          >
            <WarningIcon sx={{ fontSize: 32, color: C.errorFg }} />
          </Box>
          <Typography
            sx={{
              fontSize: 17,
              fontWeight: 800,
              color: C.ink,
              mb: 1,
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            {confirmDialog.title}
          </Typography>
          <Typography
            sx={{
              fontSize: 13,
              color: C.slate,
              lineHeight: 1.6,
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            {confirmDialog.message}
          </Typography>
        </Box>
        <DialogActions
          sx={{ px: 3, pb: 3, pt: 0, justifyContent: "center", gap: 1.5 }}
        >
          <Button
            onClick={() => setConfirmDialog({ ...confirmDialog, open: false })}
            sx={{
              textTransform: "none",
              fontWeight: 600,
              color: C.slate,
              borderRadius: "12px",
              px: 2.5,
              fontFamily: "'DM Sans', sans-serif",
              border: `1px solid ${C.fog}`,
            }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              confirmDialog.onConfirm?.();
              setConfirmDialog({
                open: false,
                title: "",
                message: "",
                onConfirm: null,
              });
            }}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              bgcolor: C.errorFg,
              borderRadius: "12px",
              px: 3,
              fontFamily: "'DM Sans', sans-serif",
              "&:hover": { bgcolor: red[700] },
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* ─── Snackbar ─────────────────────────────────────────────── */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={7000}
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
            "& .MuiAlert-icon": { fontSize: 20 },
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
