import { Dialog, DialogTitle, List, ListItemButton, ListItemText } from '@mui/material';
import { useQuotation } from '../../context/QuotationContext';

export default function ScannerSelectorModal({ open, onClose }) {
  const { setScannerMode } = useQuotation();

  const selectScanner = (mode) => {
    setScannerMode(mode);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>Choose Scanner</DialogTitle>
      <List>
        <ListItemButton onClick={() => selectScanner('single')}>
          <ListItemText primary="Single Scan (loop)" secondary="Scan one at a time, stays open" />
        </ListItemButton>
        <ListItemButton onClick={() => selectScanner('continuous')}>
          <ListItemText primary="Continuous Scan" secondary="Keep scanning until you press Done" />
        </ListItemButton>
      </List>
    </Dialog>
  );
}