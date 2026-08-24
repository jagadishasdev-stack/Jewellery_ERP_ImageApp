/**
 * OldMetalForm.jsx
 * Tab content inside the Adjustment drawer for Old Metal.
 * Handles: metal, item, purity, grosswt, dust, touch%, melting%(input only),
 *          eqv wt (auto), rate, amount (auto).
 * Plus stone sub-table (stone name, pcs, CT, rate, amount — reverse calc).
 * Multiple rows, edit, delete.
 */

import { useState } from 'react';
import {
  Box, Typography, TextField, Button, IconButton,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, Divider,
} from '@mui/material';
import AddIcon     from '@mui/icons-material/Add';
import DeleteIcon  from '@mui/icons-material/Delete';
import EditIcon    from '@mui/icons-material/Edit';
import SaveIcon    from '@mui/icons-material/Save';
import CloseIcon   from '@mui/icons-material/Close';
import DiamondIcon from '@mui/icons-material/Diamond';
import {
  useQuotationBilling,
  calcOldMetalEqvWt,
  calcOldMetalAmount,
  calcStoneAmount,
  calcStoneRateFromAmount,
} from '../context/QuotationBillingContext';

const THEME       = '#07543a';
const THEME_LIGHT = '#e8f5ee';

const emptyRow = {
  metal: '', item: '', purity: '', grossWt: '', dust: '',
  touch: '', melting: '', eqvWt: '', rate: '', amount: '', hm: '',
  description: '',
  stoneAmt: '',
  stones: [], // array of {beedname, pcs, ct, rate, cost}
};

const emptyStone = { beedname: '', pcs: '', ct: '', rate: '', cost: '' };

// ── Inline text field ────────────────────────────────────────────────────────
const TF = ({ value, onChange, type = 'text', width = 72, placeholder = '' }) => (
  <TextField
    size="small" variant="standard"
    type={type} value={value ?? ''}
    onChange={e => onChange(e.target.value)}
    placeholder={placeholder}
    inputProps={{ inputMode: type === 'number' ? 'decimal' : undefined }}
    sx={{
      width,
      '& input': { fontSize: '0.72rem', py: 0.25 },
      '& .MuiInput-underline:before': { borderBottomColor: '#ccc' },
    }}
  />
);

export default function OldMetalForm() {
  const { oldMetalRows, setOldMetalRows, showSnackbar } = useQuotationBilling();
  const [editIdx,     setEditIdx]    = useState(null); // null = adding new, number = editing
  const [form,        setForm]       = useState({ ...emptyRow });
  const [showForm,    setShowForm]   = useState(false);
  const [stoneRows,   setStoneRows]  = useState([]);
  const [showStones,  setShowStones] = useState(false);

  const setF = (key, val) => {
    setForm(prev => {
      const updated = { ...prev, [key]: val };
      // Auto-calculate eqvWt and amount
      if (['grossWt', 'dust', 'touch'].includes(key)) {
        updated.eqvWt  = calcOldMetalEqvWt(updated.grossWt, updated.dust, updated.touch);
        updated.amount = calcOldMetalAmount(updated.eqvWt, updated.rate);
      }
      if (key === 'rate') {
        updated.amount = calcOldMetalAmount(updated.eqvWt, val);
      }
      if (key === 'amount') {
        // reverse: amount / eqvWt = rate
        const e = parseFloat(updated.eqvWt) || 0;
        const a = parseFloat(val)           || 0;
        if (e > 0 && a > 0) updated.rate = (a / e).toFixed(2);
      }
      return updated;
    });
  };

  // Stone table handlers
  const handleStoneChange = (idx, field, val) => {
    setStoneRows(prev => {
      const rows = prev.map((r, i) => i !== idx ? r : { ...r, [field]: val });
      if (field === 'ct' || field === 'rate') {
        const ct = parseFloat(rows[idx].ct)   || 0;
        const rt = parseFloat(rows[idx].rate) || 0;
        rows[idx].cost = ct > 0 && rt > 0 ? (ct * rt).toFixed(2) : rows[idx].cost;
      }
      if (field === 'cost') {
        const ct   = parseFloat(rows[idx].ct) || 0;
        const cost = parseFloat(val)          || 0;
        if (ct > 0) rows[idx].rate = (cost / ct).toFixed(2);
      }
      return rows;
    });
  };

  const totalStoneAmt = stoneRows.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);

  const openAddForm = () => {
    setEditIdx(null);
    setForm({ ...emptyRow });
    setStoneRows([]);
    setShowForm(true);
    setShowStones(false);
  };

  const openEditForm = (idx) => {
    setEditIdx(idx);
    const row = oldMetalRows[idx];
    setForm({ ...row });
    setStoneRows(row.stones || []);
    setShowForm(true);
    setShowStones(false);
  };

  const handleSaveRow = () => {
    const stone_total = stoneRows.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);
    const row = { ...form, stones: stoneRows, stoneAmt: stone_total.toFixed(2) };
    if (editIdx !== null) {
      setOldMetalRows(prev => prev.map((r, i) => i === editIdx ? row : r));
      showSnackbar('Old metal updated', 'success');
    } else {
      setOldMetalRows(prev => [...prev, row]);
      showSnackbar('Old metal added', 'success');
    }
    setShowForm(false);
    setEditIdx(null);
  };

  const handleDelete = (idx) => {
    setOldMetalRows(prev => prev.filter((_, i) => i !== idx));
    showSnackbar('Old metal removed', 'info');
  };

  const cellSx   = { fontSize: '0.68rem', px: 0.5, py: 0.5, whiteSpace: 'nowrap' };
  const headerSx = { ...cellSx, fontWeight: 700, bgcolor: THEME, color: 'white', fontSize: '0.65rem' };

  // ── Main table columns ───────────────────────────────────────────────────
  const TABLE_COLS = [
    { key: 'metal',       label: 'Metal',   w: 55  },
    { key: 'description', label: 'Desc',    w: 60  },
    { key: 'hm',          label: 'HM',      w: 40  },
    { key: 'grossWt',     label: 'WT',      w: 45  },
    { key: 'dust',        label: 'Dust',    w: 40  },
    { key: 'touch',       label: 'Touch',   w: 45  },
    { key: 'melting',     label: 'ML',      w: 40  },
    { key: 'eqvWt',       label: 'Eqv Wt', w: 50  },
    { key: 'rate',        label: 'Rate',    w: 55  },
    { key: 'amount',      label: 'Value',   w: 65  },
    { key: 'stoneAmt',    label: 'Stone',   w: 55  },
  ];

  return (
    <Box>
      {/* Add button */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
        <Button
          size="small" startIcon={<AddIcon />}
          onClick={openAddForm}
          sx={{
            bgcolor: THEME, color: 'white',
            borderRadius: '20px', fontSize: '0.75rem',
            textTransform: 'none', px: 1.5,
            '&:hover': { bgcolor: '#055a2e' },
          }}
        >
          Add Old Metal
        </Button>
      </Box>

      {/* Add / Edit Form */}
      {showForm && (
        <Box sx={{
          bgcolor: '#fafafa', border: '1px solid #e0e0e0',
          borderRadius: 2, p: 1.5, mb: 2,
        }}>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: THEME, mb: 1 }}>
            {editIdx !== null ? 'Edit Old Metal' : 'Add Old Metal'}
          </Typography>

          {/* Row 1 */}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
            {[
              { key: 'metal',       label: 'Metal'  },
              { key: 'item',        label: 'Item'   },
              { key: 'purity',      label: 'Purity' },
              { key: 'description', label: 'Desc'   },
              { key: 'hm',          label: 'HM'     },
            ].map(f => (
              <TextField
                key={f.key}
                size="small" label={f.label}
                value={form[f.key] || ''}
                onChange={e => setF(f.key, e.target.value)}
                sx={{ flex: '1 1 80px', '& input': { fontSize: '0.8rem' } }}
              />
            ))}
          </Box>

          {/* Row 2 — weight & calculations */}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
            {[
              { key: 'grossWt', label: 'Gross Wt' },
              { key: 'dust',    label: 'Dust'     },
              { key: 'touch',   label: 'Touch %'  },
              { key: 'melting', label: 'Melting %'},
            ].map(f => (
              <TextField
                key={f.key}
                size="small" label={f.label} type="number"
                value={form[f.key] || ''}
                onChange={e => setF(f.key, e.target.value)}
                sx={{ flex: '1 1 75px', '& input': { fontSize: '0.8rem' } }}
              />
            ))}
          </Box>

          {/* Row 3 — calculated */}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
            <TextField
              size="small" label="Eqv Wt"
              value={form.eqvWt || ''}
              onChange={e => setF('eqvWt', e.target.value)}
              sx={{ flex: '1 1 75px', '& input': { fontSize: '0.8rem', color: THEME, fontWeight: 700 } }}
              InputProps={{ readOnly: false }}
            />
            <TextField
              size="small" label="Rate" type="number"
              value={form.rate || ''}
              onChange={e => setF('rate', e.target.value)}
              sx={{ flex: '1 1 75px', '& input': { fontSize: '0.8rem' } }}
            />
            <TextField
              size="small" label="Amount"
              value={form.amount || ''}
              onChange={e => setF('amount', e.target.value)}
              sx={{ flex: '1 1 90px', '& input': { fontSize: '0.8rem', fontWeight: 700, color: THEME } }}
            />
          </Box>

          {/* Calculation preview */}
          {form.eqvWt && form.rate && (
            <Box sx={{ bgcolor: THEME_LIGHT, borderRadius: 1, px: 1.25, py: 0.6, mb: 1 }}>
              <Typography sx={{ fontSize: '0.72rem', color: THEME }}>
                ({form.grossWt || 0} − {form.dust || 0}) × {form.touch || 0}% = {form.eqvWt} g
                &nbsp;&nbsp;×&nbsp;&nbsp;₹{form.rate} = <strong>₹{form.amount}</strong>
              </Typography>
            </Box>
          )}

          {/* Stone sub-section toggle */}
          <Button
            size="small"
            startIcon={<DiamondIcon sx={{ fontSize: 14 }} />}
            onClick={() => setShowStones(s => !s)}
            sx={{
              color: '#7b1fa2', bgcolor: '#f3e5f5',
              border: '1px solid #ce93d8',
              borderRadius: '20px', fontSize: '0.72rem',
              textTransform: 'none', mb: showStones ? 1 : 0,
            }}
          >
            Stones {stoneRows.length > 0 ? `(${stoneRows.length}) ₹${totalStoneAmt.toFixed(2)}` : ''}
          </Button>

          {/* Stone rows */}
          {showStones && (
            <Box sx={{ border: '1px solid #e1bee7', borderRadius: 1.5, p: 1, mb: 1 }}>
              {stoneRows.map((s, si) => (
                <Box key={si} sx={{ display: 'flex', gap: 0.75, mb: 0.75, alignItems: 'center' }}>
                  <TF placeholder="Name"   value={s.beedname} onChange={v => handleStoneChange(si, 'beedname', v)} width={70} />
                  <TF placeholder="Pcs"    value={s.pcs}      onChange={v => handleStoneChange(si, 'pcs',      v)} type="number" width={42} />
                  <TF placeholder="CT"     value={s.ct}       onChange={v => handleStoneChange(si, 'ct',       v)} type="number" width={46} />
                  <TF placeholder="Rate"   value={s.rate}     onChange={v => handleStoneChange(si, 'rate',     v)} type="number" width={55} />
                  <TF placeholder="Amt"    value={s.cost}     onChange={v => handleStoneChange(si, 'cost',     v)} type="number" width={60} />
                  <IconButton size="small" onClick={() => setStoneRows(p => p.filter((_, i) => i !== si))}
                    sx={{ color: '#d32f2f', p: 0.3 }}>
                    <DeleteIcon sx={{ fontSize: 13 }} />
                  </IconButton>
                </Box>
              ))}
              <Button size="small" startIcon={<AddIcon />}
                onClick={() => setStoneRows(p => [...p, { ...emptyStone }])}
                sx={{ color: THEME, fontSize: '0.7rem', textTransform: 'none' }}>
                Add Stone
              </Button>
            </Box>
          )}

          {/* Form actions */}
          <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
            <Button
              size="small" variant="outlined" fullWidth
              onClick={() => setShowForm(false)}
              sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.75rem' }}
            >
              Cancel
            </Button>
            <Button
              size="small" variant="contained" fullWidth
              startIcon={<SaveIcon sx={{ fontSize: 14 }} />}
              onClick={handleSaveRow}
              sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.75rem', bgcolor: THEME, '&:hover': { bgcolor: '#055a2e' } }}
            >
              {editIdx !== null ? 'Update' : 'Add'}
            </Button>
          </Box>
        </Box>
      )}

      {/* Saved rows table */}
      {oldMetalRows.length > 0 && (
        <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: 1, overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {TABLE_COLS.map(c => (
                  <TableCell key={c.key} sx={{ ...headerSx, minWidth: c.w }}>{c.label}</TableCell>
                ))}
                <TableCell sx={{ ...headerSx, minWidth: 64 }}>Act</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {oldMetalRows.map((row, idx) => (
                <TableRow key={idx} sx={{ bgcolor: idx % 2 === 0 ? 'white' : '#f7faf8' }}>
                  {TABLE_COLS.map(c => (
                    <TableCell key={c.key} sx={cellSx}>
                      {c.key === 'amount' || c.key === 'stoneAmt'
                        ? (row[c.key] ? `₹${row[c.key]}` : '—')
                        : row[c.key] || '—'
                      }
                    </TableCell>
                  ))}
                  <TableCell sx={{ ...cellSx, px: 0.25 }}>
                    <Box sx={{ display: 'flex' }}>
                      <IconButton size="small" onClick={() => openEditForm(idx)} sx={{ color: THEME, p: 0.3 }}>
                        <EditIcon sx={{ fontSize: 13 }} />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleDelete(idx)} sx={{ color: '#d32f2f', p: 0.3 }}>
                        <DeleteIcon sx={{ fontSize: 13 }} />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Total */}
      {oldMetalRows.length > 0 && (
        <Box sx={{
          mt: 1, px: 1.5, py: 0.75,
          bgcolor: THEME_LIGHT, borderRadius: 1.5,
          display: 'flex', justifyContent: 'space-between',
        }}>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: THEME }}>
            Total Old Metal Value
          </Typography>
          <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: THEME }}>
            ₹{oldMetalRows.reduce((s, r) => s + (parseFloat(r.amount) || 0) + (parseFloat(r.stoneAmt) || 0), 0).toFixed(2)}
          </Typography>
        </Box>
      )}
    </Box>
  );
}