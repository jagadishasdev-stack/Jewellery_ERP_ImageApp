import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Grid,
  Button,
  Select,
  MenuItem,
  CircularProgress,
  Typography,
  Box,
  Pagination,
  LinearProgress,
  Skeleton,
  TextField,
  Backdrop,
  IconButton,
  Drawer,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  InputAdornment,
  Menu
} from "@mui/material";
import ShareIcon from '@mui/icons-material/Share';
import SaveIcon from '@mui/icons-material/Save';
import CloseIcon from "@mui/icons-material/Close";
import { isIOS, isAndroid } from "../utils/platform";
export default function PdfNameModal({ visible, defaultName, onClose, onSave, onShare }) {
  const [fileName, setFileName] = useState(defaultName);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setFileName(defaultName);
      setSaving(false);
    }
  }, [visible, defaultName]);

  return (
    <Dialog
      open={visible}
      onClose={(event, reason) => {
        if (reason !== "backdropClick" && reason !== "escapeKeyDown") {
          onClose();
        }
      }}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            p: 1,
          },
        },
      }}
    >
      <DialogTitle sx={{ fontWeight: 600, textAlign: "center" }}>
        Save or Share PDF
      </DialogTitle>

      <DialogContent>
        <TextField
          fullWidth
          label="PDF Name"
          variant="outlined"
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
          sx={{ mt: 1 }}
        />
      </DialogContent>

      <DialogActions sx={{ flexDirection: "column", px: 3, pb: 2 }}>
        <Stack direction="row" spacing={2} sx={{ width: "100%" }}>
          
          {/* Save Button */}
         {true && ( <Button
            variant="contained"
            color="primary"
            fullWidth
            onClick={async () => {
              setSaving(true);
              await onSave(fileName);
              setSaving(false);
            }}
            disabled={saving}
            startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
          >
            {saving ? "Saving..." : "Save"}
          </Button>)}

          {/* Share Button */}
          <Button
            variant="contained"
            color="success"
            fullWidth
            onClick={() => {onShare(fileName)}}
            disabled={saving}
            startIcon={<ShareIcon />}
          >
             {isIOS()?"Save and Share" : "Share"}
          </Button>

        </Stack>

        <Button
          fullWidth
          variant="outlined"
          color="error"
          onClick={onClose}
          startIcon={<CloseIcon />}
          sx={{
            mt: 2,
            textTransform: "none",
            fontWeight: 500,
            mr: 1
          }}
        >
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
}
