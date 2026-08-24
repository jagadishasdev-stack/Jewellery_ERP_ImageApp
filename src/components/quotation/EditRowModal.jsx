/**
 * EditRowModal.jsx
 *
 * Mobile-friendly bottom-sheet style dialog.
 * Opens QRScanner OUTSIDE the dialog (portal-level) to avoid z-index conflicts.
 *
 * Props:
 *   open        – boolean
 *   item        – quotation row object
 *   onClose     – fn
 *   onRescan    – fn(item, newTag)
 *   onDelete    – fn(item)
 */

import { useState } from 'react';
import {
  Dialog, DialogContent, Typography, Box,
  Button, IconButton, Divider,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import QRScanner from './QRScanner';

export default function EditRowModal({ open, onClose, item, onRescan, onDelete }) {
  const [scanning, setScanning] = useState(false);

  if (!item) return null;

  const handleRescanClick = () => {
    // Close dialog first so scanner overlay isn't trapped inside it
    onClose();
    // Small delay to let dialog close animation complete before scanner opens
    setTimeout(() => setScanning(true), 250);
  };

  const handleScannerDone = (tags) => {
    setScanning(false);
    if (tags.length > 0) {
      onRescan(item, tags[0]);
    }
  };

  const handleDelete = () => {
    onDelete(item);
    onClose();
  };

  const tagDisplay = item.tagno_alpha || item.tagno || '—';
  const itemName   = item.itemtype_name || '';
  const designName = item.designName || '';

  return (
    <>
      {/* ─── Edit Dialog ─────────────────────────────────────────────────── */}
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: 3,
            mx: 2,
          },
        }}
      >
        {/* Header */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            px: 2,
            pt: 2,
            pb: 1,
          }}
        >
          <Typography variant="h6" fontWeight={700}>Edit Item</Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>

        <DialogContent sx={{ pt: 0 }}>
          {/* Item info card */}
          <Box
            sx={{
              bgcolor: 'grey.100',
              borderRadius: 2,
              p: 1.5,
              mb: 2,
            }}
          >
            <Typography variant="caption" color="text.secondary">SKU#</Typography>
            <Typography variant="body1" fontWeight={600}>{tagDisplay}</Typography>
            {itemName && (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                  Item
                </Typography>
                <Typography variant="body2">{itemName}</Typography>
              </>
            )}
            {designName && (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                  Style Code
                </Typography>
                <Typography variant="body2">{designName}</Typography>
              </>
            )}
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* Action buttons */}
          <Box display="flex" flexDirection="column" gap={1.5}>
            {/* <Button
              variant="contained"
              color="primary"
              startIcon={<QrCodeScannerIcon />}
              onClick={handleRescanClick}
              fullWidth
              size="large"
              sx={{ borderRadius: 2, fontWeight: 600 }}
            >
              Rescan to Replace
            </Button> */}

            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteOutlineIcon />}
              onClick={handleDelete}
              fullWidth
              size="large"
              sx={{ borderRadius: 2, fontWeight: 600 }}
            >
              Delete This Item
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ─── Scanner rendered at root level (not inside dialog) ──────────── */}
      {scanning && (
        <QRScanner
          onDone={handleScannerDone}
          singleScan
        />
      )}
    </>
  );
}