/**
 * StoneDetailsDialog.jsx
 * Shows beedsdetails for an item.
 * readOnly=false → editable with CT/rate/amount reverse calc.
 * Used from ItemTable row AND from EditItemDrawer.
 */

import { useState, useEffect } from 'react';
import {
  Dialog, Box, Typography, IconButton, TextField,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, Button, Divider,
} from '@mui/material';
import CloseIcon  from '@mui/icons-material/Close';
import AddIcon    from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import DiamondIcon from '@mui/icons-material/Diamond';

const THEME       = '#07543a';
const THEME_LIGHT = '#e8f5ee';

const emptyStone = { beedname: '', pcs: '', wt_in_gms: '', rate: '', cost: '' };

export default function StoneDetailsDialog({ open, item, readOnly = true, onClose, onSave }) {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (open) {
      setRows(
        item?.beedsdetails?.length
          ? item.beedsdetails.map(s => ({ ...s }))
          : []
      );
    }
  }, [open, item]);

  const handleChange = (idx, field, value) => {
    setRows(prev => {
      const updated = prev.map((r, i) => i !== idx ? r : { ...r, [field]: value });
      const row = updated[idx];
      // CT × rate = cost; reverse: cost / CT = rate
      if (field === 'wt_in_gms' || field === 'rate') {
        const ct   = parseFloat(updated[idx].wt_in_gms) || 0;
        const rt   = parseFloat(updated[idx].rate)      || 0;
        updated[idx].cost = ct > 0 && rt > 0 ? (ct * rt).toFixed(2) : updated[idx].cost;
      }
      if (field === 'cost') {
        const ct   = parseFloat(updated[idx].wt_in_gms) || 0;
        const cost = parseFloat(value) || 0;
        if (ct > 0 && cost > 0) {
          updated[idx].rate = (cost / ct).toFixed(2);
        }
      }
      return updated;
    });
  };

  const addRow    = () => setRows(prev => [...prev, { ...emptyStone }]);
  const deleteRow = (idx) => setRows(prev => prev.filter((_, i) => i !== idx));

  const handleSave = () => {
    if (onSave) onSave(rows);
    onClose();
  };

  const cellSx = {
    fontSize: '0.72rem', px: 0.75, py: 0.5,
    borderRight: '1px solid rgba(224,224,224,1)',
  };
  const headerSx = {
    ...cellSx, fontWeight: 700, color: 'white',
    bgcolor: '#4a148c', fontSize: '0.69rem',
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          position: 'fixed', bottom: 0, left: 0, right: 0,
          m: 0, width: '100%', maxWidth: '100vw',
          maxHeight: '80vh', borderRadius: '20px 20px 0 0',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        },
      }}
    >
      {/* Drag handle */}
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1, pb: 0.5, flexShrink: 0 }}>
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: '#ddd' }} />
      </Box>

      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, pb: 1.5, flexShrink: 0 }}>
        <DiamondIcon sx={{ fontSize: 18, color: '#7b1fa2', mr: 1 }} />
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: '0.95rem' }}>
          Stone / Beeds Details
        </Typography>
        {!readOnly && (
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={addRow}
            sx={{
              color: THEME, bgcolor: THEME_LIGHT,
              border: `1px solid ${THEME}44`,
              borderRadius: '20px', fontSize: '0.72rem',
              textTransform: 'none', mr: 1, py: 0.3,
            }}
          >
            Add
          </Button>
        )}
        <IconButton
          size="small" onClick={onClose}
          sx={{ bgcolor: '#f5f5f5', width: 28, height: 28, borderRadius: '50%' }}
        >
          <CloseIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>

      <Divider />

      {/* Table */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: 1.5 }}>
        {rows.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.82rem' }}>
              No stone details available
            </Typography>
          </Box>
        ) : (
          <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: 1 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Stone Name', 'Pcs', 'CT (Wt)', 'Rate', 'Amount'].map(h => (
                    <TableCell key={h} sx={{ ...headerSx, minWidth: 70 }}>{h}</TableCell>
                  ))}
                  {!readOnly && <TableCell sx={{ ...headerSx, minWidth: 36 }} />}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row, idx) => (
                  <TableRow key={idx} sx={{ bgcolor: idx % 2 === 0 ? 'white' : '#faf3ff' }}>
                    <TableCell sx={cellSx}>
                      {readOnly ? (row.beedname || '—') : (
                        <TextField
                          size="small" variant="standard" value={row.beedname || ''}
                          onChange={e => handleChange(idx, 'beedname', e.target.value)}
                          sx={{ width: 90, '& input': { fontSize: '0.72rem' } }}
                          InputProps={{ disableUnderline: false }}
                        />
                      )}
                    </TableCell>
                    <TableCell sx={cellSx}>
                      {readOnly ? (row.pcs || '—') : (
                        <TextField
                          size="small" variant="standard" type="number"
                          value={row.pcs || ''}
                          onChange={e => handleChange(idx, 'pcs', e.target.value)}
                          sx={{ width: 48, '& input': { fontSize: '0.72rem' } }}
                          InputProps={{ disableUnderline: false }}
                        />
                      )}
                    </TableCell>
                    <TableCell sx={cellSx}>
                      {readOnly ? (row.wt_in_gms ?? '—') : (
                        <TextField
                          size="small" variant="standard" type="number"
                          value={row.wt_in_gms ?? ''}
                          onChange={e => handleChange(idx, 'wt_in_gms', e.target.value)}
                          sx={{ width: 56, '& input': { fontSize: '0.72rem' } }}
                          InputProps={{ disableUnderline: false }}
                        />
                      )}
                    </TableCell>
                    <TableCell sx={cellSx}>
                      {readOnly ? (row.rate ?? '—') : (
                        <TextField
                          size="small" variant="standard" type="number"
                          value={row.rate ?? ''}
                          onChange={e => handleChange(idx, 'rate', e.target.value)}
                          sx={{ width: 60, '& input': { fontSize: '0.72rem' } }}
                          InputProps={{ disableUnderline: false }}
                        />
                      )}
                    </TableCell>
                    <TableCell sx={{ ...cellSx, fontWeight: 600 }}>
                      {readOnly ? (row.cost ?? '—') : (
                        <TextField
                          size="small" variant="standard" type="number"
                          value={row.cost ?? ''}
                          onChange={e => handleChange(idx, 'cost', e.target.value)}
                          sx={{ width: 70, '& input': { fontSize: '0.72rem', fontWeight: 600 } }}
                          InputProps={{ disableUnderline: false }}
                        />
                      )}
                    </TableCell>
                    {!readOnly && (
                      <TableCell sx={{ ...cellSx, px: 0.25 }}>
                        <IconButton size="small" onClick={() => deleteRow(idx)}
                          sx={{ color: '#d32f2f', p: 0.3 }}>
                          <DeleteIcon sx={{ fontSize: 13 }} />
                        </IconButton>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Box>

      {/* Save button if editable */}
      {!readOnly && rows.length > 0 && (
        <Box sx={{ p: 1.5, borderTop: '1px solid #eee', flexShrink: 0 }}>
          <Button
            fullWidth variant="contained" onClick={handleSave}
            sx={{
              bgcolor: THEME, color: 'white', borderRadius: 2,
              textTransform: 'none', fontWeight: 600,
              '&:hover': { bgcolor: '#055a2e' },
            }}
          >
            Save Stone Details
          </Button>
        </Box>
      )}
    </Dialog>
  );
}