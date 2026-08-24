import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  getActiveExhibition,
  getAllOrders,
  getOrderWithItems,
  getTopPicksForExhibition,
  removeItemFromOrder,
  updateOrderItemVA,
  updateOrderItemTouch,
  updateOrderMeta,
  getSheetWriteLink,
} from "./db/exhibitionQueries";
import {
  buildOrderSyncPayload,
  syncOrderToGoogleSheet,
} from "./db/googleSheetsOrderSync";
import { useSafeAreaTop, useSafeAreaBottom } from "../../utils/safeArea";
import { parseImagePaths, getImageUri } from "./imageUtils";
import { openPdfNative, sharePdf } from "./nativePdfUtils";
import { generateAndDownloadPDF } from "./pdfUtils";
import {
  Dialog,
  DialogContent,
  IconButton,
  CircularProgress,
  Box,
  Typography,
  Stack,
  Divider,
  Button,
  Snackbar,
  Alert,
  Tooltip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  TextField,
} from "@mui/material";
import {
  Close as CloseIcon,
  ArrowBack as ArrowBackIcon,
  Download as DownloadIcon,
  Share as ShareIcon,
  PictureAsPdf as PictureAsPdfIcon,
  Search as SearchIcon,
  Clear as ClearIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
} from "@mui/icons-material";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import AddIcon from "@mui/icons-material/Add";
import ExhibitionNav from "./ExhibitionNav";

// Design tokens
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
  errorBg: "#fee2e2",
  errorFg: "#dc2626",
};

const statusConfig = {
  draft: { label: "Draft", color: "#92400e", bg: "#fef3c7" },
  finalized: { label: "Finalized", color: C.forest, bg: C.forestTint },
};

const ORDER_STATUS_OPTIONS = [
  "No Action",
  "Quotation Sent",
  "Follow Up",
  "Finalized",
  "Cancelled",
];

// ----------------------------------------------------------------------
// TopPickCard (unchanged)
// ----------------------------------------------------------------------
function TopPickCard({ item, rank }) {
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

  return (
    <Box
      sx={{
        flexShrink: 0,
        width: 108,
        bgcolor: C.white,
        border: `1px solid ${C.creamBorder}`,
        borderRadius: "14px",
        overflow: "hidden",
        cursor: "pointer",
        transition: "transform 0.15s",
        "&:active": { transform: "scale(0.97)" },
      }}
    >
      <Box
        sx={{
          width: "100%",
          height: 84,
          bgcolor: C.cream,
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
            sx={{ width: 36, height: 36, borderRadius: "50%", bgcolor: C.fog }}
          />
        )}
        <Box
          sx={{
            position: "absolute",
            top: 6,
            right: 6,
            bgcolor: badgeColor,
            color: C.white,
            fontSize: 10,
            fontWeight: 700,
            borderRadius: "20px",
            px: 0.8,
            py: 0.3,
          }}
        >
          🔥{" "}
          {item.exhibition_order_count > 0
            ? item.exhibition_order_count
            : item.order_count}
          x
        </Box>
      </Box>
      <Box sx={{ p: "8px 8px 10px" }}>
        <Typography
          sx={{
            fontSize: 12,
            fontWeight: 700,
            color: C.ink,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {item.item_name || item.design_name || "Item"}
        </Typography>
        <Typography sx={{ fontSize: 10, color: C.mist, mt: 0.3 }}>
          {item.tag_no}
        </Typography>
        <Typography
          sx={{ fontSize: 10, fontWeight: 600, color: C.mist, mt: 0.3 }}
        >
          {Number(item.net_weight).toFixed(2)}g
        </Typography>
      </Box>
    </Box>
  );
}

// ----------------------------------------------------------------------
// TopPicks section
// ----------------------------------------------------------------------
function TopPicks({ exhibitionId, navigate }) {
  const [picks, setPicks] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    getTopPicksForExhibition(exhibitionId, 3)
      .then(setPicks)
      .catch(() => setPicks([]))
      .finally(() => setLoading(false));
  }, [exhibitionId]);

  if (loading || picks.length === 0) return null;
  const displayPicks = picks.slice(0, 3);

  return (
    <Box sx={{ mb: 2.5 }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 1.2 }}
      >
        <Typography sx={{ fontSize: 13, fontWeight: 700, color: C.forestDark }}>
          🔥 Top picks
        </Typography>
        <Box
          onClick={() => navigate("/top-picks")}
          sx={{
            cursor: "pointer",
            fontSize: 11,
            color: C.forest,
            fontWeight: 700,
            bgcolor: C.forestTint,
            px: 1.5,
            py: 0.5,
            borderRadius: "20px",
            border: `1px solid ${C.forestMute}`,
            transition: "all 0.2s",
            "&:hover": { bgcolor: C.forest, color: C.white },
          }}
        >
          View More →
        </Box>
      </Stack>
      <Box
        sx={{
          display: "flex",
          gap: 1.2,
          overflowX: "auto",
          pb: 0.5,
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        {displayPicks.map((item, idx) => (
          <TopPickCard key={item.id} item={item} rank={idx} />
        ))}
      </Box>
    </Box>
  );
}

// ----------------------------------------------------------------------
// OrderItemRow (read-only display, thumbnail + details)
// ----------------------------------------------------------------------
function OrderItemRow({ item }) {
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

  return (
    <Box
      sx={{
        display: "flex",
        gap: 1.5,
        pb: 1.5,
        borderBottom: `1px solid ${C.creamBorder}`,
      }}
    >
      <Box
        sx={{
          width: 56,
          height: 56,
          borderRadius: "10px",
          overflow: "hidden",
          bgcolor: C.cream,
          flexShrink: 0,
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
            sx={{ width: 24, height: 24, bgcolor: C.fog, borderRadius: 6 }}
          />
        )}
      </Box>
      <Box flex={1}>
        <Typography sx={{ fontWeight: 700, fontSize: 13 }}>
          {item.item_name || item.design_name || "Item"}
        </Typography>
        <Typography sx={{ fontSize: 11, color: C.mist }}>
          {item.tag_no}
        </Typography>
        <Typography sx={{ fontSize: 11, fontWeight: 600, mt: 0.3 }}>
          {item.net_weight?.toFixed(2)}g
        </Typography>
      </Box>
    </Box>
  );
}

// ----------------------------------------------------------------------
// OrderEditItemRow (editable: Touch%, VA%, remove)
// ----------------------------------------------------------------------
function OrderEditItemRow({ item, onChange, onRemove }) {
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

  return (
    <Box
      sx={{
        display: "flex",
        gap: 1.25,
        alignItems: "center",
        pb: 1.5,
        mb: 1.5,
        borderBottom: `1px solid ${C.creamBorder}`,
      }}
    >
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: "10px",
          overflow: "hidden",
          bgcolor: C.cream,
          flexShrink: 0,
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
            sx={{ width: 20, height: 20, bgcolor: C.fog, borderRadius: 6 }}
          />
        )}
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: 12,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {item.item_name || item.design_name || item.tag_no}
        </Typography>
        <Typography sx={{ fontSize: 10, color: C.mist }}>
          {item.tag_no} · {Number(item.net_weight || 0).toFixed(2)}g
        </Typography>
      </Box>

      <TextField
        size="small"
        label="VA%"
        type="number"
        value={item.va_percent ?? 0}
        onChange={(e) => {
          // VA% and Touch% are the same value (the PDF only ever prints
          // one "Touch (VA%)" column), so a single field keeps both in
          // sync instead of showing two inputs for one number. No upper
          // cap — VA% can exceed 100.
          const raw = e.target.value;
          const val = raw === "" ? 0 : parseFloat(raw);
          const safeVal = isNaN(val) || val < 0 ? 0 : val;
          onChange(item.id, {
            va_percent: safeVal,
            purity_kt: String(safeVal),
          });
        }}
        inputProps={{ step: "0.001", min: 0 }}
        sx={{
          width: 90,
          "& .MuiInputBase-input": { fontSize: 16 },
        }}
      />
      <IconButton
        size="small"
        color="error"
        onClick={() => onRemove(item.id)}
        sx={{ flexShrink: 0 }}
      >
        <DeleteIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}

// ----------------------------------------------------------------------
// OrderDetailDialog – view + edit mode (items, Touch%, VA%, status, remark)
// ----------------------------------------------------------------------
function OrderDetailDialog({ open, order, onClose, onSaved }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editItems, setEditItems] = useState([]); // working copy for edit mode
  const [editStatus, setEditStatus] = useState("No Action");
  const [editRemark, setEditRemark] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && order) {
      setLoading(true);
      setEditMode(false);
      getOrderWithItems(order.id)
        .then((d) => {
          setDetails(d);
          setEditItems(d?.items || []);
          setEditStatus(d?.order_status || "No Action");
          setEditRemark(d?.remark || "");
        })
        .catch(console.error)
        .finally(() => setLoading(false));
    } else {
      setDetails(null);
    }
  }, [open, order]);

  const editTotalNet = editItems.reduce(
    (s, i) => s + (Number(i.net_weight) || 0),
    0,
  );
  const editTotalFine = editItems.reduce(
    (s, i) =>
      s + ((Number(i.net_weight) || 0) * (Number(i.va_percent) || 0)) / 100,
    0,
  );

  const handleItemChange = (itemId, patch) => {
    setEditItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
    );
  };

  const handleRemoveEditItem = (orderItemId) => {
    setEditItems((prev) => prev.filter((i) => i.id !== orderItemId));
  };

  const handleEnterEdit = () => {
    setEditItems(details?.items || []);
    setEditStatus(details?.order_status || "No Action");
    setEditRemark(details?.remark || "");
    setEditMode(true);
  };

  const handleCancelEdit = () => {
    setEditItems(details?.items || []);
    setEditStatus(details?.order_status || "No Action");
    setEditRemark(details?.remark || "");
    setEditMode(false);
  };

  const handleSaveEdit = async () => {
    if (editItems.length === 0) {
      alert("An order must have at least one item.");
      return;
    }
    setSaving(true);
    try {
      // 1. Remove items dropped during edit
      const removedIds = (details.items || [])
        .filter((orig) => !editItems.find((e) => e.id === orig.id))
        .map((i) => i.id);
      for (const id of removedIds) {
        await removeItemFromOrder(id);
      }
      // 2. Update touch%/VA% on remaining items
      for (const item of editItems) {
        await updateOrderItemTouch(item.id, item.purity_kt);
        await updateOrderItemVA(item.id, item.va_percent);
      }
      // 3. Update status + remark
      await updateOrderMeta(order.id, {
        order_status: editStatus,
        remark: editRemark,
      });
      // 4. Refresh dialog with saved data
      let refreshed = await getOrderWithItems(order.id);

      try {
        const syncPayload = buildOrderSyncPayload(refreshed);
        const writeLink = await getSheetWriteLink();
        await syncOrderToGoogleSheet(syncPayload, writeLink);
      } catch (syncErr) {
        console.warn("Order sheet sync failed:", syncErr);
      }

      // 5. Regenerate the invoice PDF so it reflects the edited items,
      // VA%, and totals. writePDF() deletes any existing copy at the same
      // path before writing, so this cleanly replaces the old invoice —
      // no leftover stale PDF, no separate cleanup step needed. The
      // filename is derived from order_no, which never changes, so
      // pdf_path in the DB stays valid without needing an update.
      if (refreshed?.pdf_path) {
        try {
          await generateAndDownloadPDF(
            refreshed,
            refreshed.items,
            {
              party_name: refreshed.customer_name,
              mobile_no: refreshed.customer_mobile,
              slab_name: refreshed.customer_slab,
            },
            { name: refreshed.staff_name },
            { name: refreshed.exhibition_name },
            {},
            true, // useStoredVA — use each item's just-saved va_percent
          );
        } catch (pdfErr) {
          console.error("PDF regeneration failed:", pdfErr);
          alert(
            "Changes were saved, but regenerating the PDF failed: " +
              pdfErr.message,
          );
        }
      }

      setDetails(refreshed);
      setEditItems(refreshed.items || []);
      setEditMode(false);
      onSaved?.(); // tells parent list to reload
    } catch (err) {
      console.error("Save order edit failed:", err);
      alert("Failed to save changes: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    if (details?.pdf_path) {
      await openPdfNative(details.pdf_path);
    }
  };

  const handleShare = async () => {
    if (details?.pdf_path && details?.order_no) {
      await sharePdf(details.pdf_path, details.order_no);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "24px",
          maxHeight: "85vh",
          overflow: "hidden",
          bgcolor: C.white,
        },
      }}
      BackdropProps={{ sx: { backgroundColor: "rgba(0,0,0,0.7)" } }}
    >
      {loading ? (
        <Box sx={{ p: 4, textAlign: "center" }}>
          <CircularProgress sx={{ color: C.forest }} />
        </Box>
      ) : details ? (
        <>
          <Box
            sx={{
              px: 2.5,
              py: 2,
              borderBottom: `1px solid ${C.creamBorder}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              bgcolor: C.cream,
            }}
          >
            <Typography
              sx={{ fontWeight: 800, fontSize: 18, color: C.forestDark }}
            >
              {details.order_no}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              {!editMode && (
                <IconButton size="small" onClick={handleEnterEdit}>
                  <EditIcon sx={{ fontSize: 18, color: C.forest }} />
                </IconButton>
              )}
              <IconButton
                onClick={() => {
                  if (!saving) onClose();
                }}
                size="small"
              >
                <CloseIcon />
              </IconButton>
            </Stack>
          </Box>

          <DialogContent dividers sx={{ p: 2.5, overflowY: "auto" }}>
            <Typography sx={{ fontWeight: 700, fontSize: 14, mb: 1 }}>
              {details.customer_name || "Customer"}
            </Typography>
            {details.customer_mobile && (
              <Typography sx={{ fontSize: 12, color: C.mist, mb: 0.5 }}>
                📞 {details.customer_mobile}
              </Typography>
            )}
            <Typography sx={{ fontSize: 12, color: C.mist, mb: 1.5 }}>
              Staff: {details.staff_name || "—"}
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            <Typography sx={{ fontWeight: 700, fontSize: 14, mb: 1.5 }}>
              Items ({editMode ? editItems.length : details.items.length})
            </Typography>

            {editMode ? (
              <Stack>
                {editItems.map((item) => (
                  <OrderEditItemRow
                    key={item.id}
                    item={item}
                    onChange={handleItemChange}
                    onRemove={handleRemoveEditItem}
                  />
                ))}
                {editItems.length === 0 && (
                  <Typography
                    sx={{
                      fontSize: 12,
                      color: C.mist,
                      textAlign: "center",
                      py: 2,
                    }}
                  >
                    No items left — add at least one before saving.
                  </Typography>
                )}

                <Box
                  sx={{
                    bgcolor: C.cream,
                    borderRadius: "12px",
                    px: 1.5,
                    py: 1,
                    mt: 1,
                    mb: 2,
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <Typography sx={{ fontSize: 12, fontWeight: 600 }}>
                    Net: {editTotalNet.toFixed(3)}g
                  </Typography>
                  <Typography sx={{ fontSize: 12, fontWeight: 600 }}>
                    Fine: {editTotalFine.toFixed(3)}g
                  </Typography>
                </Box>

                <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={editStatus}
                    label="Status"
                    onChange={(e) => setEditStatus(e.target.value)}
                    sx={{ "& .MuiSelect-select": { fontSize: 16 } }}
                  >
                    {ORDER_STATUS_OPTIONS.map((s) => (
                      <MenuItem key={s} value={s}>
                        {s}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <TextField
                  fullWidth
                  multiline
                  minRows={2}
                  label="Remarks"
                  value={editRemark}
                  onChange={(e) => setEditRemark(e.target.value)}
                  sx={{
                    mb: 2,
                    "& .MuiInputBase-input": { fontSize: 16 },
                  }}
                />

                <Stack direction="row" spacing={1.5}>
                  <Button
                    fullWidth
                    variant="outlined"
                    onClick={handleCancelEdit}
                    disabled={saving}
                    sx={{
                      borderColor: C.creamBorder,
                      color: C.mist,
                      textTransform: "none",
                      borderRadius: "12px",
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    fullWidth
                    variant="contained"
                    startIcon={
                      saving ? (
                        <CircularProgress size={16} sx={{ color: C.white }} />
                      ) : (
                        <SaveIcon />
                      )
                    }
                    onClick={handleSaveEdit}
                    disabled={saving}
                    sx={{
                      bgcolor: C.forest,
                      "&:hover": { bgcolor: C.forestDark },
                      textTransform: "none",
                      borderRadius: "12px",
                    }}
                  >
                    {saving ? "Saving…" : "Save"}
                  </Button>
                </Stack>
              </Stack>
            ) : (
              <>
                <Stack spacing={1.5}>
                  {details.items.map((item, idx) => (
                    <OrderItemRow key={idx} item={item} />
                  ))}
                </Stack>

                {(details.order_status || details.remark) && (
                  <Box sx={{ mt: 2.5 }}>
                    {details.order_status && (
                      <Box
                        sx={{
                          display: "inline-block",
                          px: 1.25,
                          py: 0.4,
                          borderRadius: "20px",
                          bgcolor: C.forestTint,
                          border: `1px solid ${C.forestMute}`,
                          mb: details.remark ? 1.25 : 0,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: C.forest,
                          }}
                        >
                          {details.order_status}
                        </Typography>
                      </Box>
                    )}
                    {details.remark && (
                      <Box
                        sx={{
                          bgcolor: C.cream,
                          borderRadius: "12px",
                          p: 1.5,
                          border: `1px solid ${C.creamBorder}`,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: C.mist,
                            letterSpacing: 0.6,
                            textTransform: "uppercase",
                            mb: 0.5,
                          }}
                        >
                          Remarks
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 13,
                            color: C.ink,
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {details.remark}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                )}

                {/* PDF Actions */}
                {details.pdf_path && (
                  <Stack direction="row" spacing={1.5} sx={{ mt: 3 }}>
                    <Button
                      variant="contained"
                      startIcon={<PictureAsPdfIcon />}
                      onClick={handlePreview}
                      sx={{
                        flex: 1,
                        bgcolor: C.forest,
                        "&:hover": { bgcolor: C.forestDark },
                        textTransform: "none",
                        borderRadius: "12px",
                      }}
                    >
                      Preview Invoice
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<ShareIcon />}
                      onClick={handleShare}
                      sx={{
                        flex: 1,
                        borderColor: C.forest,
                        color: C.forest,
                        "&:hover": { bgcolor: C.forestTint },
                        textTransform: "none",
                        borderRadius: "12px",
                      }}
                    >
                      Share
                    </Button>
                  </Stack>
                )}
              </>
            )}
          </DialogContent>
        </>
      ) : null}
    </Dialog>
  );
}

// ----------------------------------------------------------------------
// OrderCard (list item)
// ----------------------------------------------------------------------
function OrderCard({ order, onClick }) {
  const cfg = statusConfig[order.status] || statusConfig.draft;
  const date = new Date(order.created_at).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const time = new Date(order.created_at).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <Box
      onClick={onClick}
      sx={{
        bgcolor: C.white,
        borderRadius: "18px",
        p: 2,
        mb: 1.5,
        boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
        border: `1px solid ${C.creamBorder}`,
        cursor: "pointer",
        transition: "transform 0.15s, box-shadow 0.15s",
        "&:active": { transform: "scale(0.98)" },
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
      >
        <Box>
          <Typography
            sx={{ fontWeight: 800, fontSize: 16, color: C.forestDark }}
          >
            {order.order_no}
          </Typography>
          <Typography sx={{ fontSize: 12, color: C.mist, mt: 0.3 }}>
            {date} at {time}
          </Typography>
        </Box>
        <Stack direction="row" spacing={0.75} alignItems="center">
          {order.order_status && order.order_status !== "No Action" && (
            <Box
              sx={{
                bgcolor: C.forestTint,
                color: C.forest,
                fontSize: 10,
                fontWeight: 700,
                borderRadius: "20px",
                px: 1,
                py: 0.35,
                border: `1px solid ${C.forestMute}`,
              }}
            >
              {order.order_status}
            </Box>
          )}
          <Box
            sx={{
              bgcolor: cfg.bg,
              color: cfg.color,
              fontSize: 11,
              fontWeight: 700,
              borderRadius: "20px",
              px: 1.2,
              py: 0.4,
            }}
          >
            {cfg.label}
          </Box>
        </Stack>
      </Stack>
      <Divider sx={{ my: 1.5, borderColor: C.creamBorder }} />
      <Stack direction="row" spacing={2}>
        {order.staff_name && (
          <Box>
            <Typography sx={{ fontSize: 10, color: C.mist, fontWeight: 600 }}>
              STAFF
            </Typography>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: C.ink }}>
              {order.staff_name}
            </Typography>
          </Box>
        )}
        {order.customer_name && (
          <Box>
            <Typography sx={{ fontSize: 10, color: C.mist, fontWeight: 600 }}>
              CUSTOMER
            </Typography>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: C.ink }}>
              {order.customer_name}
            </Typography>
          </Box>
        )}
        {order.exhibition_name && (
          <Box>
            <Typography sx={{ fontSize: 10, color: C.mist, fontWeight: 600 }}>
              EXHIBITION
            </Typography>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: C.ink }}>
              {order.exhibition_name}
            </Typography>
          </Box>
        )}
      </Stack>
    </Box>
  );
}

// ----------------------------------------------------------------------
// EmptyState
// ----------------------------------------------------------------------
function EmptyState() {
  return (
    <Box sx={{ textAlign: "center", py: 6 }}>
      <Typography sx={{ fontSize: 48, mb: 1 }}>📋</Typography>
      <Typography sx={{ fontWeight: 700, fontSize: 18, color: "#555" }}>
        No orders yet
      </Typography>
      <Typography sx={{ fontSize: 13, color: "#aaa", mt: 0.5 }}>
        Tap "Create" to get started
      </Typography>
    </Box>
  );
}

// ----------------------------------------------------------------------
// Main ExhibitionOrdersScreen
// ----------------------------------------------------------------------
export default function ExhibitionOrdersScreen() {
  const navigate = useNavigate();
  const safeAreaTop = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();
  const [orders, setOrders] = useState([]);
  const [activeExhibition, setActiveExhibition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const showSnack = (msg, sev = "success") =>
    setSnackbar({ open: true, message: msg, severity: sev });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [orderList, exhibition] = await Promise.all([
        getAllOrders(100, 0),
        getActiveExhibition(),
      ]);
      setOrders(orderList);
      setActiveExhibition(exhibition);
    } finally {
      setLoading(false);
    }
  };

  const filtered = orders
    .filter((o) => (filter === "all" ? true : o.status === filter))
    .filter((o) =>
      searchQuery.trim()
        ? (o.customer_name || "")
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase())
        : true,
    );

  const draftCount = orders.filter((o) => o.status === "draft").length;
  const finalizedCount = orders.filter((o) => o.status === "finalized").length;

  // ------------------------------------------------------------------
  // Excel Export with Summary Row
  // ------------------------------------------------------------------
  const exportToExcel = async () => {
    const dataToExport = filtered.length > 0 ? filtered : orders;
    if (dataToExport.length === 0) {
      showSnack("No orders to export", "warning");
      return;
    }

    setExporting(true);
    try {
      const rows = [];
      let totalOrders = 0,
        totalItems = 0,
        totalNetWeight = 0,
        totalGrossWeight = 0,
        totalStoneAmount = 0;

      for (const o of dataToExport) {
        const fullOrder = await getOrderWithItems(o.id);
        if (!fullOrder) continue;
        totalOrders++;
        const items = fullOrder.items || [];

        if (items.length === 0) {
          rows.push({
            "Order No": fullOrder.order_no || "",
            Exhibition: fullOrder.exhibition_name || "",
            Customer: fullOrder.customer_name || "",
            Slab: fullOrder.customer_slab || "",
            Date: fullOrder.created_at
              ? new Date(fullOrder.created_at).toLocaleDateString("en-IN")
              : "",
            "Order Taken By": fullOrder.staff_name || "",
            Status: fullOrder.status === "finalized" ? "Finalized" : "Draft",
            "Order Status": fullOrder.order_status || "",
            Remark: fullOrder.remark || "",
            "Tag No": "",
            Pcs: "",
            Item: "",
            Design: "",
            Brand: "",
            Net: "",
            Gross: "",
            Stone: "",
            "VA%": "",
          });
        } else {
          items.forEach((item) => {
            totalItems++;
            const netWeight =
              item.net_weight != null ? Number(item.net_weight) : 0;
            const grossWeight =
              item.gross_weight != null ? Number(item.gross_weight) : 0;
            const stoneAmount =
              item.stone_amount != null ? Number(item.stone_amount) : 0;
            const purityKt = item.purity_kt ? parseFloat(item.purity_kt) : 0;
            const vaPercent = (netWeight * purityKt) / 100;

            totalNetWeight += netWeight;
            totalGrossWeight += grossWeight;
            totalStoneAmount += stoneAmount;

            rows.push({
              "Order No": fullOrder.order_no || "",
              Exhibition: fullOrder.exhibition_name || "",
              Customer: fullOrder.customer_name || "",
              Slab: fullOrder.customer_slab || "",
              Date: fullOrder.created_at
                ? new Date(fullOrder.created_at).toLocaleDateString("en-IN")
                : "",
              "Order Taken By": fullOrder.staff_name || "",
              Status: fullOrder.status === "finalized" ? "Finalized" : "Draft",
              "Order Status": fullOrder.order_status || "",
              Remark: fullOrder.remark || "",
              "Tag No": item.tag_no || "",
              Pcs: item.pcs || 1,
              Item: item.item_name || "",
              Design: item.design_name || "",
              Brand: item.brand_name || "",
              Net: netWeight > 0 ? netWeight.toFixed(3) : "",
              Gross: grossWeight > 0 ? grossWeight.toFixed(3) : "",
              Stone: stoneAmount > 0 ? stoneAmount.toFixed(2) : "",
              "VA%": vaPercent > 0 ? vaPercent.toFixed(3) : "",
            });
          });
        }
      }

      if (rows.length === 0) {
        showSnack("No data found in orders", "warning");
        return;
      }

      const summaryRow = {
        "Order No": "SUMMARY",
        Exhibition: `${totalOrders} Orders`,
        Customer: `${totalItems} Items`,
        Slab: "",
        Date: "",
        "Order Taken By": "",
        Status: "",
        "Order Status": "",
        Remark: "",
        "Tag No": "",
        Pcs: "",
        Item: "",
        Design: "",
        Brand: "TOTAL →",
        Net: totalNetWeight > 0 ? totalNetWeight.toFixed(3) : "",
        Gross: totalGrossWeight > 0 ? totalGrossWeight.toFixed(3) : "",
        Stone: totalStoneAmount > 0 ? totalStoneAmount.toFixed(2) : "",
        "VA%": "",
      };
      rows.unshift(summaryRow);

      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!rows"] = [{ hpx: 18 }, { hpx: 22 }];
      ws["!cols"] = Object.keys(rows[0]).map((key) => ({
        wch:
          Math.max(
            key.length,
            ...rows.map((r) => String(r[key] ?? "").length),
          ) + 2,
      }));

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Orders");
      const base64 = XLSX.write(wb, {
        bookType: "xlsx",
        type: "base64",
        cellStyles: true,
      });
      const fileName = `orders_${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.xlsx`;

      let uri = null;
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
        await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Data,
          recursive: true,
        });
        uri = (
          await Filesystem.getUri({ path: fileName, directory: Directory.Data })
        ).uri;
        await Share.share({
          title: "Export Orders",
          url: uri,
          dialogTitle: "Save or Share Excel",
        });
      }
      showSnack(`Exported ${rows.length} rows to ${fileName}`, "success");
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
        pb: safeAreaBottom + 80,
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      <Box sx={{ px: 2, maxWidth: 560, mx: "auto" }}>
        {/* Header */}
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ py: 2 }}
        >
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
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
              }}
            >
              <ArrowBackIcon />
            </IconButton>
            <Typography
              sx={{ fontSize: 18, fontWeight: 800, color: C.forestDark }}
            >
              Orders
            </Typography>
          </Box>
          <Stack direction="row" spacing={0.75}>
            <Tooltip title={exporting ? "Exporting…" : "Export to Excel"} arrow>
              <span>
                <IconButton
                  onClick={exportToExcel}
                  disabled={exporting}
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: "12px",
                    bgcolor: "#e3f0fb",
                    color: "#1976d2",
                    border: "1px solid #90caf9",
                    "&:hover": { bgcolor: "#1976d2", color: C.white },
                    "&.Mui-disabled": {
                      bgcolor: C.fog,
                      color: C.mist,
                      border: `1px solid ${C.fog}`,
                    },
                    transition: "all 0.18s",
                  }}
                >
                  {exporting ? (
                    <CircularProgress size={16} sx={{ color: "#1976d2" }} />
                  ) : (
                    <DownloadIcon sx={{ fontSize: 18 }} />
                  )}
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Create Order" arrow>
              <IconButton
                onClick={() => navigate("/exhibition-create-order")}
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: "12px",
                  bgcolor: "#fff3e0",
                  color: "#f57c00",
                  border: "1px solid #ffb74d",
                  "&:hover": { bgcolor: "#f57c00", color: C.white },
                  transition: "all 0.18s",
                }}
              >
                <AddIcon sx={{ fontSize: 20 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        <ExhibitionNav />

        {/* Search bar */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            bgcolor: C.white,
            border: `1.5px solid ${C.creamBorder}`,
            borderRadius: "14px",
            px: 1.5,
            mb: 2,
            mt: 2,
            "&:focus-within": { borderColor: C.forest },
            transition: "border-color 0.2s",
          }}
        >
          <SearchIcon
            sx={{ fontSize: 17, color: C.mist, mr: 1, flexShrink: 0 }}
          />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by customer name…"
            style={{
              flex: 1,
              minWidth: 0,
              border: "none",
              background: "transparent",
              padding: "11px 0",
              fontSize: 16, // prevents iOS Safari auto-zoom on focus
              outline: "none",
              color: C.ink,
              fontFamily: "'DM Sans', sans-serif",
            }}
          />
          {searchQuery && (
            <IconButton
              size="small"
              onClick={() => setSearchQuery("")}
              sx={{ p: 0.5, color: C.mist, "&:hover": { color: C.errorFg } }}
            >
              <ClearIcon sx={{ fontSize: 16 }} />
            </IconButton>
          )}
        </Box>

        {/* Active exhibition label */}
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

        {/* Stats row */}
        <Stack direction="row" spacing={1.5} sx={{ mb: 2.5 }}>
          {[
            {
              label: "Total",
              value: orders.length,
              color: C.forestDark,
              bg: C.white,
            },
            {
              label: "Finalized",
              value: finalizedCount,
              color: C.successFg,
              bg: C.successBg,
            },
            {
              label: "Draft",
              value: draftCount,
              color: "#92400e",
              bg: "#fef3c7",
            },
          ].map((stat) => (
            <Box
              key={stat.label}
              sx={{
                flex: 1,
                bgcolor: stat.bg,
                borderRadius: "14px",
                p: 1.5,
                textAlign: "center",
                border: `1px solid ${C.creamBorder}`,
              }}
            >
              <Typography
                sx={{ fontSize: 22, fontWeight: 800, color: stat.color }}
              >
                {stat.value}
              </Typography>
              <Typography sx={{ fontSize: 11, fontWeight: 600, color: C.mist }}>
                {stat.label}
              </Typography>
            </Box>
          ))}
        </Stack>

        {/* Top Picks */}
        <TopPicks exhibitionId={activeExhibition?.id} navigate={navigate} />

        {/* Filter tabs */}
        <Box
          sx={{
            display: "flex",
            bgcolor: C.white,
            borderRadius: "12px",
            p: 0.5,
            mb: 2,
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}
        >
          {["all", "finalized", "draft"].map((f) => (
            <Box
              key={f}
              onClick={() => setFilter(f)}
              sx={{
                flex: 1,
                textAlign: "center",
                py: 1,
                borderRadius: "10px",
                bgcolor: filter === f ? C.forest : "transparent",
                color: filter === f ? C.white : C.mist,
                fontWeight: 700,
                fontSize: 13,
                textTransform: "capitalize",
                cursor: "pointer",
              }}
            >
              {f === "all" ? "All" : f}
            </Box>
          ))}
        </Box>

        {/* Orders list */}
        {loading ? (
          <Box sx={{ textAlign: "center", py: 5 }}>
            <CircularProgress sx={{ color: C.forest }} />
          </Box>
        ) : filtered.length === 0 ? (
          searchQuery.trim() ? (
            <Box sx={{ textAlign: "center", py: 6 }}>
              <Typography sx={{ fontSize: 48, mb: 1 }}>🔍</Typography>
              <Typography sx={{ fontWeight: 700, fontSize: 18, color: "#555" }}>
                No orders found
              </Typography>
              <Typography sx={{ fontSize: 13, color: "#aaa", mt: 0.5 }}>
                No customer matches "{searchQuery}"
              </Typography>
            </Box>
          ) : (
            <EmptyState />
          )
        ) : (
          filtered.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onClick={() => setSelectedOrder(order)}
            />
          ))
        )}
      </Box>

      {/* Order detail dialog with view/edit + PDF preview/share */}
      <OrderDetailDialog
        open={!!selectedOrder}
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onSaved={loadData}
      />

      {/* Snackbar */}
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
