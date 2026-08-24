import React, { useState, useCallback, useEffect } from "react";
import erpApi from "../api/erpApi";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  Fade,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  Alert,
  AlertTitle,
  Snackbar,
  Radio,
  Checkbox,
} from "@mui/material";
import {
  DeleteOutline,
  StarOutline,
  CheckCircleOutline,
  ErrorOutline,
  FolderOpen,
  Close,
  ImageOutlined,
  RefreshOutlined,
  SearchOutlined,
} from "@mui/icons-material";
import { createTheme, ThemeProvider, alpha } from "@mui/material/styles";

function useDebounce(value, delay) {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#4FC3F7" },
    error: { main: "#EF5350" },
    warning: { main: "#FFA726" },
    success: { main: "#66BB6A" },
    background: { default: "#0D1117", paper: "#161B22" },
    text: { primary: "#E6EDF3", secondary: "#8B949E" },
  },
  typography: {
    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
    h5: { fontWeight: 700, letterSpacing: "-0.02em" },
    body2: { fontSize: "0.8rem" },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none", border: "1px solid #21262D" },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            "& fieldset": { borderColor: "#30363D" },
            "&:hover fieldset": { borderColor: "#4FC3F7" },
            "&.Mui-focused fieldset": { borderColor: "#4FC3F7" },
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { textTransform: "none", fontFamily: "inherit", fontWeight: 600 },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontFamily: "inherit",
          fontWeight: 600,
          minWidth: 0,
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { fontFamily: "inherit", fontSize: "0.75rem" } },
    },
  },
});

// Uploaded image files are served from the ERP server's static root (e.g.
// "/uploads/catalog/xyz.jpg"), not under the "/api" prefix that erpApi's
// baseURL points at. Strip a trailing "/api" (if present) to get the origin
// to prefix relative Image_URL values with.
const ERP_ORIGIN = (erpApi.defaults.baseURL || "").replace(/\/?api\/?$/, "");

function imageSrc(url) {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${ERP_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

// ── helpers ────────────────────────────────────────────────────────────────────

function extractErrorMessage(err) {
  return (
    err.response?.data?.message ||
    err.response?.data?.data?.message ||
    err.message ||
    "Request failed"
  );
}

// ── sub-components ─────────────────────────────────────────────────────────────

function ResultRow({ result }) {
  const isOk = result.status !== "failed";
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 1.5,
        py: 1,
        px: 1.5,
        borderRadius: 1.5,
        bgcolor: isOk ? alpha("#66BB6A", 0.07) : alpha("#EF5350", 0.07),
        border: `1px solid ${isOk ? alpha("#66BB6A", 0.2) : alpha("#EF5350", 0.2)}`,
      }}
    >
      {isOk ? (
        <CheckCircleOutline sx={{ color: "success.main", fontSize: 18, mt: 0.1 }} />
      ) : (
        <ErrorOutline sx={{ color: "error.main", fontSize: 18, mt: 0.1 }} />
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ color: "text.primary", wordBreak: "break-all" }}>
          {result.fileName || "—"}
        </Typography>
        {!isOk && (
          <Typography variant="caption" sx={{ color: "error.main", display: "block", mt: 0.3 }}>
            {result.error}
          </Typography>
        )}
      </Box>
      <Chip
        label={result.status}
        size="small"
        color={isOk ? "success" : "error"}
        variant="outlined"
        sx={{ flexShrink: 0 }}
      />
    </Box>
  );
}

function SummaryBanner({ summary, action }) {
  if (!summary) return null;
  const allOk = summary.failed === 0;
  const mixed = summary.failed > 0 && summary.succeeded > 0;
  const severity = allOk ? "success" : mixed ? "warning" : "error";
  return (
    <Alert severity={severity} variant="outlined" sx={{ mb: 2, fontFamily: "inherit" }}>
      <AlertTitle sx={{ fontFamily: "inherit", fontWeight: 700 }}>
        {allOk
          ? `All ${summary.total} image(s) ${action === "delete" ? "deleted" : "updated"} successfully`
          : mixed
          ? `Partial success — ${summary.succeeded} ok, ${summary.failed} failed`
          : `All ${summary.failed} operation(s) failed`}
      </AlertTitle>
      {summary.total} total · {summary.succeeded} succeeded · {summary.failed} failed
    </Alert>
  );
}

// ── ArticleImagesPanel ──────────────────────────────────────────────────────────
// Loads the catalog images linked to an article number via
// GET /catalog/images?article_number=... (server route in
// server/src/routes/productCatalog.js). Unlike the old blob-storage listing
// this endpoint has no pagination/search of its own — it always returns the
// full set of images for the article, so search below is applied client-side.

function ArticleImagesPanel({ articleNumber, images, loading, indexing, error, onRefresh, search, onSearchChange }) {
  const filtered = (images || []).filter((img) =>
    (img.Image_URL || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Paper elevation={0} sx={{ p: 2.5, mb: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" gap={0.5}>
          <ImageOutlined sx={{ color: "primary.main", fontSize: 18 }} />
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", fontWeight: 700, letterSpacing: "0.06em" }}
          >
            IMAGES FOR ARTICLE
          </Typography>
          {images && (
            <Chip
              label={`${images.length} image${images.length !== 1 ? "s" : ""}`}
              size="small"
              color="primary"
              variant="outlined"
              sx={{ height: 20, fontSize: "0.7rem" }}
            />
          )}
        </Stack>
        <Tooltip title={indexing ? "Loading…" : "Refresh"}>
          <span>
            <IconButton
              size="small"
              onClick={onRefresh}
              disabled={indexing || loading || !articleNumber.trim()}
              sx={{ color: "text.secondary" }}
            >
              {indexing || loading ? (
                <CircularProgress size={14} color="inherit" />
              ) : (
                <RefreshOutlined fontSize="small" />
              )}
            </IconButton>
          </span>
        </Tooltip>
      </Stack>

      {!articleNumber.trim() && (
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          Enter an article number above to see its uploaded images.
        </Typography>
      )}

      {error && (
        <Alert severity="error" variant="outlined" sx={{ fontFamily: "inherit", py: 0.5 }}>
          {error}
        </Alert>
      )}

      {indexing && (
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <CircularProgress size={16} />
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            Loading images…
          </Typography>
        </Stack>
      )}

      {articleNumber.trim() && !indexing && images && (
        <>
          <TextField
            fullWidth
            size="small"
            placeholder="Filter loaded images…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            sx={{ mb: 1.5 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlined sx={{ fontSize: 16, color: "text.secondary" }} />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => onSearchChange("")}>
                    <Close fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
          />

          {filtered.length === 0 ? (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {search ? `No images matching "${search}"` : "No images uploaded for this article yet."}
            </Typography>
          ) : (
            <Box
              sx={{
                maxHeight: 220,
                overflowY: "auto",
                borderRadius: 1.5,
                border: "1px solid #21262D",
                "&::-webkit-scrollbar": { width: 6 },
                "&::-webkit-scrollbar-thumb": { background: "#30363D", borderRadius: 3 },
              }}
            >
              {filtered.map((img) => (
                <Box
                  key={img.Image_ID}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    px: 1.5,
                    py: 0.75,
                    borderBottom: "1px solid #21262D",
                    "&:last-child": { borderBottom: "none" },
                  }}
                >
                  <Box
                    component="img"
                    src={imageSrc(img.Image_URL)}
                    alt=""
                    sx={{ width: 28, height: 28, objectFit: "cover", borderRadius: 0.5, flexShrink: 0 }}
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                  <Typography variant="body2" sx={{ color: "text.primary", wordBreak: "break-all", flex: 1 }}>
                    {img.Image_URL}
                  </Typography>
                  {img.Is_Primary && (
                    <Chip label="primary" size="small" color="success" variant="outlined" sx={{ height: 20, fontSize: "0.65rem" }} />
                  )}
                </Box>
              ))}
            </Box>
          )}
        </>
      )}
    </Paper>
  );
}

// ── DeleteTab ─────────────────────────────────────────────────────────────────
// DELETE /catalog/images/:id — deletes one image record at a time (no bulk
// delete endpoint exists server-side), so multi-select deletes are issued
// sequentially and aggregated into the same summary/results shape the old
// blob-delete response used.

function DeleteTab({ images, onChanged }) {
  const [selected, setSelected] = useState(() => new Set());
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [snack, setSnack] = useState({ open: false, msg: "", sev: "info" });

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleSubmit = async () => {
    if (selected.size === 0) {
      setSnack({ open: true, msg: "Select at least one image to delete.", sev: "error" });
      return;
    }

    setLoading(true);
    setResponse(null);
    const results = [];
    for (const img of images.filter((i) => selected.has(i.Image_ID))) {
      try {
        await erpApi.delete(`/catalog/images/${img.Image_ID}`);
        results.push({ fileName: img.Image_URL, status: "success" });
      } catch (err) {
        results.push({ fileName: img.Image_URL, status: "failed", error: extractErrorMessage(err) });
      }
    }
    const succeeded = results.filter((r) => r.status === "success").length;
    setResponse({ summary: { total: results.length, succeeded, failed: results.length - succeeded }, results });
    setSelected(new Set());
    setLoading(false);
    onChanged();
  };

  if (!images || images.length === 0) {
    return (
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Load an article's images above to delete any of them.
      </Typography>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Stack spacing={0.5}>
        {images.map((img) => (
          <Fade in key={img.Image_ID}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Checkbox
                size="small"
                checked={selected.has(img.Image_ID)}
                onChange={() => toggle(img.Image_ID)}
              />
              <Box
                component="img"
                src={imageSrc(img.Image_URL)}
                alt=""
                sx={{ width: 28, height: 28, objectFit: "cover", borderRadius: 0.5, flexShrink: 0 }}
                onError={(e) => {
                  e.target.style.display = "none";
                }}
              />
              <Typography variant="body2" sx={{ color: "text.primary", wordBreak: "break-all", flex: 1 }}>
                {img.Image_URL}
              </Typography>
              {img.Is_Primary && (
                <Chip label="primary" size="small" color="success" variant="outlined" sx={{ height: 20, fontSize: "0.65rem" }} />
              )}
            </Box>
          </Fade>
        ))}
      </Stack>

      <Stack direction="row" spacing={1.5} flexWrap="wrap">
        <Button
          variant="contained"
          color="error"
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <DeleteOutline />}
          disabled={loading || selected.size === 0}
          onClick={handleSubmit}
          sx={{ ml: "auto !important" }}
        >
          {loading ? "Deleting..." : `Delete ${selected.size || ""} image(s)`}
        </Button>
      </Stack>

      <Collapse in={!!response}>
        {response && (
          <Box>
            <SummaryBanner summary={response.summary} action="delete" />
            <Stack spacing={1}>
              {response.results.map((r, i) => (
                <ResultRow key={i} result={r} />
              ))}
            </Stack>
          </Box>
        )}
      </Collapse>

      <Snackbar
        open={snack.open}
        autoHideDuration={4000}
        onClose={() => setSnack((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={snack.sev} onClose={() => setSnack((p) => ({ ...p, open: false }))} variant="filled">
          {snack.msg}
        </Alert>
      </Snackbar>
    </Stack>
  );
}

// ── SetPrimaryTab ─────────────────────────────────────────────────────────────
// Replaces the old "Rename" tab. The ERP has no blob-rename endpoint — the
// closest equivalent capability actually exposed by the server is
// PUT /catalog/images/:id/set-primary, so this tab lets the user pick which
// image is the article's primary/cover image instead.

function SetPrimaryTab({ articleNumber, images, onChanged }) {
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [snack, setSnack] = useState({ open: false, msg: "", sev: "info" });

  const handleSubmit = async () => {
    if (!selectedId) {
      setSnack({ open: true, msg: "Select an image to set as primary.", sev: "error" });
      return;
    }
    const target = images.find((i) => i.Image_ID === selectedId);
    setLoading(true);
    setResponse(null);
    try {
      await erpApi.put(`/catalog/images/${selectedId}/set-primary`, {
        article_number: articleNumber.trim(),
      });
      setResponse({
        summary: { total: 1, succeeded: 1, failed: 0 },
        results: [{ fileName: target?.Image_URL, status: "success" }],
      });
      onChanged();
    } catch (err) {
      setResponse({
        summary: { total: 1, succeeded: 0, failed: 1 },
        results: [{ fileName: target?.Image_URL, status: "failed", error: extractErrorMessage(err) }],
      });
    } finally {
      setLoading(false);
    }
  };

  if (!images || images.length === 0) {
    return (
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Load an article's images above to choose a primary image.
      </Typography>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Alert severity="info" variant="outlined" sx={{ fontFamily: "inherit", py: 0.5 }}>
        Renaming stored files isn't supported by the ERP API — this sets which image is used as
        the article's primary/cover image instead.
      </Alert>

      <Stack spacing={0.5}>
        {images.map((img) => (
          <Fade in key={img.Image_ID}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Radio
                size="small"
                checked={selectedId === img.Image_ID}
                onChange={() => setSelectedId(img.Image_ID)}
              />
              <Box
                component="img"
                src={imageSrc(img.Image_URL)}
                alt=""
                sx={{ width: 28, height: 28, objectFit: "cover", borderRadius: 0.5, flexShrink: 0 }}
                onError={(e) => {
                  e.target.style.display = "none";
                }}
              />
              <Typography variant="body2" sx={{ color: "text.primary", wordBreak: "break-all", flex: 1 }}>
                {img.Image_URL}
              </Typography>
              {img.Is_Primary && (
                <Chip label="current primary" size="small" color="success" variant="outlined" sx={{ height: 20, fontSize: "0.65rem" }} />
              )}
            </Box>
          </Fade>
        ))}
      </Stack>

      <Stack direction="row" spacing={1.5} flexWrap="wrap">
        <Button
          variant="contained"
          color="primary"
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <StarOutline />}
          disabled={loading || !selectedId}
          onClick={handleSubmit}
          sx={{ ml: "auto !important" }}
        >
          {loading ? "Updating..." : "Set as primary"}
        </Button>
      </Stack>

      <Collapse in={!!response}>
        {response && (
          <Box>
            <SummaryBanner summary={response.summary} action="set-primary" />
            <Stack spacing={1}>
              {response.results.map((r, i) => (
                <ResultRow key={i} result={r} />
              ))}
            </Stack>
          </Box>
        )}
      </Collapse>

      <Snackbar
        open={snack.open}
        autoHideDuration={4000}
        onClose={() => setSnack((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={snack.sev} onClose={() => setSnack((p) => ({ ...p, open: false }))} variant="filled">
          {snack.msg}
        </Alert>
      </Snackbar>
    </Stack>
  );
}

// ── Root ───────────────────────────────────────────────────────────────────────

export default function ImageManager() {
  const [tab, setTab] = useState(0);
  const [articleNumber, setArticleNumber] = useState("");
  const [images, setImages] = useState(null); // image record[] | null
  const [loading, setLoading] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const debouncedArticle = useDebounce(articleNumber, 600);

  const load = useCallback(
    async (isInitial) => {
      const trimmed = articleNumber.trim();
      if (!trimmed) return;
      isInitial ? setIndexing(true) : setLoading(true);
      setError("");
      try {
        const res = await erpApi.get("/catalog/images", {
          params: { article_number: trimmed },
        });
        setImages(res.data?.data ?? []);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setIndexing(false);
        setLoading(false);
      }
    },
    [articleNumber]
  );

  // Load whenever the (debounced) article number settles
  useEffect(() => {
    if (!debouncedArticle.trim()) {
      setImages(null);
      setError("");
      return;
    }
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedArticle]);

  return (
    <ThemeProvider theme={theme}>
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "background.default",
          display: "flex",
          justifyContent: "center",
          alignItems: "flex-start",
          py: 6,
          px: 2,
        }}
      >
        <Box sx={{ width: "100%", maxWidth: 720 }}>
          {/* Header */}
          <Stack direction="row" alignItems="center" spacing={1.5} mb={1}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                bgcolor: alpha("#4FC3F7", 0.12),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <FolderOpen sx={{ color: "primary.main", fontSize: 20 }} />
            </Box>
            <Box>
              <Typography variant="h5" sx={{ color: "text.primary", lineHeight: 1.2 }}>
                Image Manager
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Product Catalog · Delete & Set Primary
              </Typography>
            </Box>
          </Stack>

          <Divider sx={{ borderColor: "#21262D", mb: 3, mt: 2 }} />

          {/* Article number input */}
          <Paper elevation={0} sx={{ p: 2.5, mb: 3 }}>
            <Typography
              variant="caption"
              sx={{ color: "text.secondary", mb: 1, display: "block", fontWeight: 700 }}
            >
              ARTICLE NUMBER
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="e.g. ART-00123"
              value={articleNumber}
              onChange={(e) => setArticleNumber(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <FolderOpen sx={{ color: "text.secondary", fontSize: 18 }} />
                  </InputAdornment>
                ),
              }}
            />
          </Paper>

          <ArticleImagesPanel
            articleNumber={articleNumber}
            images={images}
            loading={loading}
            indexing={indexing}
            error={error}
            onRefresh={() => load(false)}
            search={search}
            onSearchChange={setSearch}
          />

          {/* Delete / Set Primary tabs */}
          <Paper elevation={0} sx={{ overflow: "hidden" }}>
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              sx={{
                px: 2,
                pt: 1,
                borderBottom: "1px solid #21262D",
                "& .MuiTabs-indicator": {
                  bgcolor: tab === 0 ? "error.main" : "primary.main",
                },
              }}
            >
              <Tab
                icon={<DeleteOutline fontSize="small" />}
                iconPosition="start"
                label="Delete"
                sx={{ color: tab === 0 ? "error.main" : "text.secondary" }}
              />
              <Tab
                icon={<StarOutline fontSize="small" />}
                iconPosition="start"
                label="Set Primary"
                sx={{ color: tab === 1 ? "primary.main" : "text.secondary" }}
              />
            </Tabs>

            <Box sx={{ p: 3 }}>
              {tab === 0 && <DeleteTab images={images} onChanged={() => load(false)} />}
              {tab === 1 && (
                <SetPrimaryTab articleNumber={articleNumber} images={images} onChanged={() => load(false)} />
              )}
            </Box>
          </Paper>

          <Typography
            variant="caption"
            sx={{ display: "block", textAlign: "center", mt: 3, color: "text.secondary" }}
          >
            Operations are permanent and cannot be undone. Renaming stored files is not supported by the ERP API.
          </Typography>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
