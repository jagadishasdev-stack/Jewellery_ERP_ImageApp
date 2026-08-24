import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  getTopPicksForExhibition,
  getActiveExhibition,
} from "./db/exhibitionQueries";
import { useSafeAreaTop, useSafeAreaBottom } from "../../utils/safeArea";
import { parseImagePaths, getImageUri } from "./imageUtils";
import {
  Box,
  Typography,
  Stack,
  IconButton,
  CircularProgress,
  TextField,
  InputAdornment,
  Button,
  Snackbar,
  Alert,
  Divider,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  TrendingUp as TrendingUpIcon,
  Download as DownloadIcon,
} from "@mui/icons-material";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

const C = {
  forest: "#1a5f3f",
  forestDark: "#1b4332",
  forestTint: "#d8f3dc",
  forestMute: "#c8e6d4",
  goldLight: "#f5ead0",
  goldMid: "#d4a843",
  cream: "#faf8f3",
  creamBorder: "#e8e1d0",
  ink: "#1a1410",
  mist: "#9a9088",
  fog: "#ddd8cc",
  white: "#ffffff",
  successBg: "#dcfce7",
  successFg: "#16a34a",
};

// ─────────────────────────────────────────────────────────────────
// Compact TopPickItemCard
// ─────────────────────────────────────────────────────────────────
function TopPickItemCard({ item, rank }) {
  const [thumbnail, setThumbnail] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const paths = parseImagePaths(item.image_paths);
      if (paths.length) {
        try {
          const uri = await getImageUri(paths[0]);
          if (!cancelled) setThumbnail(uri);
        } catch {}
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.image_paths]);

  const badgeColor =
    rank === 0
      ? "#b45309"
      : rank === 1
        ? "#1a5f3f"
        : rank === 2
          ? "#374151"
          : C.mist;

  const orderCount =
    item.exhibition_order_count > 0
      ? item.exhibition_order_count
      : item.order_count;

  return (
    <Box
      sx={{
        bgcolor: C.white,
        border: `1px solid ${C.creamBorder}`,
        borderRadius: "14px",
        overflow: "hidden",
        mb: 1.2,
        boxShadow: "0 1px 6px rgba(0,0,0,0.04)",
        transition: "transform 0.15s, box-shadow 0.15s",
        "&:active": { transform: "scale(0.985)" },
        "&:hover": { boxShadow: "0 3px 14px rgba(0,0,0,0.07)" },
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ p: 1.5 }}>
        {/* Thumbnail */}
        <Box
          sx={{
            width: 68,
            height: 68,
            borderRadius: "10px",
            overflow: "hidden",
            bgcolor: C.cream,
            flexShrink: 0,
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {thumbnail ? (
            <img
              src={thumbnail}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <Box
              sx={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                bgcolor: C.fog,
              }}
            />
          )}

          {/* Rank circle */}
          {rank < 3 && (
            <Box
              sx={{
                position: "absolute",
                top: 4,
                left: 4,
                bgcolor: badgeColor,
                color: C.white,
                fontSize: 9,
                fontWeight: 800,
                borderRadius: "50%",
                width: 20,
                height: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              #{rank + 1}
            </Box>
          )}
        </Box>

        {/* Info */}
        <Box sx={{ flex: 1, minWidth: 0, py: 0.3 }}>
          {/* Top row: name + order badge */}
          <Stack
            direction="row"
            alignItems="flex-start"
            justifyContent="space-between"
            spacing={1}
          >
            <Typography
              sx={{
                fontSize: 13,
                fontWeight: 700,
                color: C.ink,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                flex: 1,
              }}
            >
              {item.item_name || item.design_name || "Item"}
            </Typography>

            {/* 🔥 Order count pill */}
            <Box
              sx={{
                flexShrink: 0,
                display: "inline-flex",
                alignItems: "center",
                gap: 0.3,
                bgcolor: badgeColor,
                color: C.white,
                fontSize: 11,
                fontWeight: 700,
                borderRadius: "20px",
                px: 1,
                py: 0.3,
                lineHeight: 1.4,
              }}
            >
              🔥 {orderCount}x
            </Box>
          </Stack>

          {/* Tag + weight row */}
          <Stack direction="row" spacing={1.5} sx={{ mt: 0.5 }}>
            <Typography sx={{ fontSize: 11, color: C.mist }}>
              {item.tag_no}
            </Typography>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: C.mist }}>
              {Number(item.net_weight).toFixed(2)}g
            </Typography>
            {item.purity_kt ? (
              <Typography sx={{ fontSize: 11, color: C.mist }}>
                {item.purity_kt}kt
              </Typography>
            ) : null}
          </Stack>

          {/* Brand + extra detail row */}
          <Stack direction="row" spacing={1.5} sx={{ mt: 0.4 }}>
            {item.brand_name ? (
              <Typography sx={{ fontSize: 10, color: C.mist, fontWeight: 600 }}>
                {item.brand_name}
              </Typography>
            ) : null}
            {item.gross_weight > 0 ? (
              <Typography sx={{ fontSize: 10, color: C.mist }}>
                Gross {Number(item.gross_weight).toFixed(2)}g
              </Typography>
            ) : null}
            {item.stone_amount > 0 ? (
              <Typography sx={{ fontSize: 10, color: C.mist }}>
                Stone ₹{Number(item.stone_amount).toFixed(0)}
              </Typography>
            ) : null}
          </Stack>

          {/* All-time count if different from exhibition count */}
          {item.exhibition_order_count > 0 &&
          item.order_count > item.exhibition_order_count ? (
            <Typography sx={{ fontSize: 10, color: C.mist, mt: 0.4 }}>
              All-time: {item.order_count}x
            </Typography>
          ) : null}
        </Box>
      </Stack>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────
// EmptyState
// ─────────────────────────────────────────────────────────────────
function EmptyState({ minCount }) {
  return (
    <Box sx={{ textAlign: "center", py: 8 }}>
      <Typography sx={{ fontSize: 48, mb: 1.5 }}>📊</Typography>
      <Typography sx={{ fontWeight: 700, fontSize: 17, color: C.ink, mb: 0.5 }}>
        No top picks yet
      </Typography>
      <Typography sx={{ fontSize: 12, color: C.mist }}>
        No items ordered {minCount}+ times yet
      </Typography>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────
// TopPicksItem (Main Component)
// ─────────────────────────────────────────────────────────────────
export default function TopPicksItem() {
  const navigate = useNavigate();
  const safeAreaTop = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();

  const [picks, setPicks] = useState([]);
  const [activeExhibition, setActiveExhibition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [minOrderCount, setMinOrderCount] = useState(2);
  const [inputValue, setInputValue] = useState("3");
  const [exporting, setExporting] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const showSnack = (msg, sev = "success") =>
    setSnackbar({ open: true, message: msg, severity: sev });

  useEffect(() => {
    loadActiveExhibition();
  }, []);

  useEffect(() => {
    if (activeExhibition !== null) {
      loadTopPicks();
    }
  }, [activeExhibition, minOrderCount]);

  const loadActiveExhibition = async () => {
    try {
      const exhibition = await getActiveExhibition();
      setActiveExhibition(exhibition);
    } catch (err) {
      console.error("Failed to load exhibition:", err);
      setActiveExhibition(null);
    }
  };

  const loadTopPicks = async () => {
    setLoading(true);
    try {
      const data = await getTopPicksForExhibition(
        activeExhibition?.id,
        minOrderCount,
      );
      setPicks(data);
    } catch (err) {
      console.error("Failed to load top picks:", err);
      setPicks([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInputValue(value);
    const num = parseInt(value, 10);
    if (!isNaN(num) && num > 0) {
      setMinOrderCount(num);
    }
  };

  // ─────────────────────────────────────────────────────────────────
  // Excel Export
  // Columns: Rank, Tag No, Item Name, Design, Brand, Purity, Pcs,
  //          Gross Wt, Less Wt, Net Wt, Making/gm, Stone Amt,
  //          Hallmark, Karigar, MRP, Times Ordered (exhibition),
  //          All-Time Orders
  // ─────────────────────────────────────────────────────────────────
  const exportToExcel = async () => {
    if (picks.length === 0) {
      showSnack("No items to export", "warning");
      return;
    }

    setExporting(true);
    try {
      const rows = [];

      // Running totals for summary
      let totalNetWeight = 0;
      let totalGrossWeight = 0;
      let totalStoneAmount = 0;
      let totalMRP = 0;
      let totalExhibitionOrders = 0;
      let totalAllTimeOrders = 0;

      picks.forEach((item, index) => {
        const netWeight = item.net_weight != null ? Number(item.net_weight) : 0;
        const grossWeight =
          item.gross_weight != null ? Number(item.gross_weight) : 0;
        const stoneAmount =
          item.stone_amount != null ? Number(item.stone_amount) : 0;
        const makingCharge =
          item.making_charge_per_gm != null
            ? Number(item.making_charge_per_gm)
            : 0;
        const mrp = item.mrp != null ? Number(item.mrp) : 0;
        const exhibitionOrders =
          item.exhibition_order_count > 0 ? item.exhibition_order_count : 0;
        const allTimeOrders = item.order_count || 0;

        totalNetWeight += netWeight;
        totalGrossWeight += grossWeight;
        totalStoneAmount += stoneAmount;
        totalMRP += mrp;
        totalExhibitionOrders += exhibitionOrders;
        totalAllTimeOrders += allTimeOrders;

        rows.push({
          Rank: index + 1,
          "Tag No": item.tag_no || "",
          "Item Name": item.item_name || "",
          "Design Name": item.design_name || "",
          Brand: item.brand_name || "",
          "Purity (Kt)": item.purity_kt || "",
          Pcs: item.pcs || 1,
          "Gross Wt (g)": grossWeight > 0 ? grossWeight.toFixed(3) : "",
          "Less Wt (g)":
            item.less_weight > 0 ? Number(item.less_weight).toFixed(3) : "",
          "Net Wt (g)": netWeight > 0 ? netWeight.toFixed(3) : "",
          "Making/gm": makingCharge > 0 ? makingCharge.toFixed(2) : "",
          "Stone Amt": stoneAmount > 0 ? stoneAmount.toFixed(2) : "",
          Hallmark: item.hallmark || "",
          Karigar: item.karigar_name || "",
          MRP: mrp > 0 ? mrp.toFixed(2) : "",
          // The two key count columns
          "This Exhibition": exhibitionOrders || "",
          "All-Time Orders": allTimeOrders || "",
        });
      });

      // Summary row (prepended)
      const summaryRow = {
        Rank: "",
        "Tag No": "SUMMARY",
        "Item Name": `${picks.length} Items`,
        "Design Name": "",
        Brand: "",
        "Purity (Kt)": "",
        Pcs: "",
        "Gross Wt (g)": totalGrossWeight > 0 ? totalGrossWeight.toFixed(3) : "",
        "Less Wt (g)": "",
        "Net Wt (g)": totalNetWeight > 0 ? totalNetWeight.toFixed(3) : "",
        "Making/gm": "",
        "Stone Amt": totalStoneAmount > 0 ? totalStoneAmount.toFixed(2) : "",
        Hallmark: "",
        Karigar: "",
        MRP: totalMRP > 0 ? totalMRP.toFixed(2) : "",
        "This Exhibition": totalExhibitionOrders || "",
        "All-Time Orders": totalAllTimeOrders || "",
      };

      rows.unshift(summaryRow);

      const ws = XLSX.utils.json_to_sheet(rows);

      // Row heights
      ws["!rows"] = [{ hpx: 18 }, { hpx: 22 }];

      // Auto column widths
      ws["!cols"] = Object.keys(rows[0]).map((key) => ({
        wch:
          Math.max(
            key.length,
            ...rows.map((r) => String(r[key] ?? "").length),
          ) + 2,
      }));

      // Bold + amber fill on summary row (r:1 = Excel row 2, after header)
      const columnKeys = Object.keys(rows[0]);
      columnKeys.forEach((_, colIdx) => {
        const cellAddress = XLSX.utils.encode_cell({ r: 1, c: colIdx });
        if (!ws[cellAddress]) return;
        ws[cellAddress].s = {
          font: { bold: true },
          fill: { fgColor: { rgb: "FFF3E0" } },
          alignment: { vertical: "center" },
        };
      });

      // Also bold the "This Exhibition" and "All-Time Orders" header cells (row 0)
      ["This Exhibition", "All-Time Orders"].forEach((col) => {
        const colIdx = columnKeys.indexOf(col);
        if (colIdx === -1) return;
        const cellAddress = XLSX.utils.encode_cell({ r: 0, c: colIdx });
        if (!ws[cellAddress]) return;
        ws[cellAddress].s = { font: { bold: true } };
      });

      const sheetName = activeExhibition
        ? `${activeExhibition.name.slice(0, 20)} Picks`
        : "Top Picks";

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, sheetName);

      const base64 = XLSX.write(wb, {
        bookType: "xlsx",
        type: "base64",
        cellStyles: true,
      });

      const timestamp = new Date()
        .toISOString()
        .slice(0, 19)
        .replace(/:/g, "-");
      const fileName = `top_picks_${minOrderCount}plus_${timestamp}.xlsx`;

      let uri = null;
      let usedFallback = false;
      try {
        await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Documents,
          recursive: true,
        });
        uri = (
          await Filesystem.getUri({
            path: fileName,
            directory: Directory.Documents,
          })
        ).uri;
      } catch (docErr) {
        console.warn("Documents write failed:", docErr);
        await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Data,
          recursive: true,
        });
        uri = (
          await Filesystem.getUri({ path: fileName, directory: Directory.Data })
        ).uri;
        usedFallback = true;
      }

      if (usedFallback && uri) {
        try {
          await Share.share({
            title: "Export Top Picks",
            url: uri,
            dialogTitle: "Save or Share Excel",
          });
        } catch {}
      }

      showSnack(`Exported ${picks.length} items to ${fileName}`, "success");
    } catch (err) {
      console.error("Export error:", err);
      showSnack("Export failed: " + err.message, "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Box
      sx={{
        background: C.cream,
        minHeight: "100vh",
        pt: safeAreaTop,
        pb: safeAreaBottom + 20,
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      <Box sx={{ px: 2, maxWidth: 560, mx: "auto" }}>
        {/* ── Header ── */}
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ py: 2, mb: 1 }}
        >
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <IconButton
              onClick={() => navigate(-1)}
              size="small"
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
                fontSize: 18,
                fontWeight: 800,
                color: C.forestDark,
                letterSpacing: "-0.3px",
              }}
            >
              🔥 Top Picks
            </Typography>
          </Box>

          {/* Export button in header */}
          <Button
            variant="contained"
            onClick={exportToExcel}
            disabled={exporting || picks.length === 0}
            startIcon={
              exporting ? (
                <CircularProgress size={14} sx={{ color: "white" }} />
              ) : (
                <DownloadIcon />
              )
            }
            sx={{
              bgcolor: "#1976d2",
              borderRadius: "28px",
              px: 2,
              py: 0.8,
              fontSize: 12,
              fontWeight: 700,
              textTransform: "none",
              "&:hover": { bgcolor: "#1565c0" },
              "&.Mui-disabled": { bgcolor: C.fog, color: C.mist },
            }}
          >
            {exporting ? "Exporting…" : "Export"}
          </Button>
        </Stack>

        {/* ── Active Exhibition Info ── */}
        {activeExhibition ? (
          <Typography
            sx={{ mb: 2, fontSize: 12, color: C.forest, fontWeight: 600 }}
          >
            📍 {activeExhibition.name}
          </Typography>
        ) : (
          <Typography
            sx={{ mb: 2, fontSize: 12, color: "#f59e0b", fontWeight: 600 }}
          >
            ⚠️ No active exhibition
          </Typography>
        )}

        {/* ── Filter + Stats row ── */}
        <Box
          sx={{
            bgcolor: C.white,
            borderRadius: "16px",
            p: 1.5,
            mb: 2,
            boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
            border: `1px solid ${C.creamBorder}`,
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <TextField
              type="number"
              value={inputValue}
              onChange={handleInputChange}
              placeholder="Min orders"
              inputProps={{ min: 1 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <TrendingUpIcon sx={{ color: C.forest, fontSize: 18 }} />
                  </InputAdornment>
                ),
              }}
              sx={{
                width: 140,
                "& .MuiOutlinedInput-root": {
                  borderRadius: "10px",
                  bgcolor: C.cream,
                  "& fieldset": { borderColor: C.creamBorder },
                  "&:hover fieldset": { borderColor: C.forestMute },
                  "&.Mui-focused fieldset": { borderColor: C.forest },
                },
                "& .MuiInputBase-input": {
                  fontSize: 16,
                  fontWeight: 600,
                  color: C.ink,
                  py: 1,
                },
              }}
            />

            <Box sx={{ flex: 1 }} />

            {/* Stats inline */}
            <Box sx={{ textAlign: "right" }}>
              <Typography
                sx={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: C.forest,
                  lineHeight: 1,
                }}
              >
                {loading ? "—" : picks.length}
              </Typography>
              <Typography sx={{ fontSize: 10, fontWeight: 600, color: C.mist }}>
                items
              </Typography>
            </Box>

            <Divider
              orientation="vertical"
              flexItem
              sx={{ borderColor: C.creamBorder }}
            />

            <Box sx={{ textAlign: "right" }}>
              <Typography sx={{ fontSize: 11, fontWeight: 700, color: C.mist }}>
                Min orders
              </Typography>
              <Typography
                sx={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: C.forestDark,
                  lineHeight: 1,
                }}
              >
                {minOrderCount}+
              </Typography>
            </Box>
          </Stack>

          <Typography sx={{ fontSize: 11, color: C.mist, mt: 1 }}>
            Showing items ordered {minOrderCount}+ times (all-time)
          </Typography>
        </Box>

        {/* ── Items List ── */}
        {loading ? (
          <Box sx={{ textAlign: "center", py: 8 }}>
            <CircularProgress sx={{ color: C.forest }} />
            <Typography sx={{ mt: 2, fontSize: 13, color: C.mist }}>
              Loading top picks…
            </Typography>
          </Box>
        ) : picks.length === 0 ? (
          <EmptyState minCount={minOrderCount} />
        ) : (
          picks.map((item, idx) => (
            <TopPickItemCard key={item.id} item={item} rank={idx} />
          ))
        )}
      </Box>

      {/* ── Snackbar ── */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={snackbar.severity}
          sx={{ borderRadius: "14px", fontWeight: 600 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
