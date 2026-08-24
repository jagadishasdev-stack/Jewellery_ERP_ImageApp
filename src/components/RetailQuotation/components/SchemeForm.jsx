/**
 * SchemeForm.jsx
 * Adjustment drawer — Scheme tab.
 * - Fetch groups from get_groups API
 * - Searchable group dropdown
 * - Member no input → fetch member details
 * - Table with: group, member_no, name, metal, Amount, bonus, bonuswt, totalAmt, rate, VA
 * - Multiple rows, edit, delete
 */

import { useState, useEffect } from 'react';
import {
  Box, Typography, TextField, Button, IconButton,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, CircularProgress,
  Autocomplete,
} from '@mui/material';
import AddIcon    from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon   from '@mui/icons-material/Edit';
import SaveIcon   from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import { useQuotationBilling } from '../context/QuotationBillingContext';

const THEME       = '#07543a';
const THEME_LIGHT = '#e8f5ee';

const emptyForm = {
  mgroup: '', member_no: '', mname: '', gross: '',
  tamount: '', winamt: '', winwt: '', rate: '', VA: '',
  member_id: '',
};

export default function SchemeForm() {
  const { schemeRows, setSchemeRows, fetchGroups, fetchMemberDetails, showSnackbar } =
    useQuotationBilling();

  const [groups,      setGroups]      = useState([]);
  const [loadingGrp,  setLoadingGrp]  = useState(false);
  const [form,        setForm]        = useState({ ...emptyForm });
  const [memberLoading, setMemberLoading] = useState(false);
  const [showForm,    setShowForm]    = useState(false);
  const [editIdx,     setEditIdx]     = useState(null);

  useEffect(() => {
    if (showForm && !groups.length) loadGroups();
  }, [showForm]);

  const loadGroups = async () => {
    setLoadingGrp(true);
    try {
      const data = await fetchGroups();
      setGroups(data.map(g => g.code));
    } catch {
      showSnackbar('Failed to load groups', 'error');
    } finally {
      setLoadingGrp(false);
    }
  };

  const handleFetchMember = async () => {
    if (!form.mgroup || !form.member_no.trim()) {
      showSnackbar('Select group and enter member no', 'warning');
      return;
    }
    setMemberLoading(true);
    try {
      const data = await fetchMemberDetails(form.mgroup, form.member_no.trim());
      setForm(prev => ({
        ...prev,
        mname:   data.mname     || '',
        gross:   data.gross     || '',
        tamount: data.tamount   || '',
        winamt:  data.winamt?.toString()  || '0',
        winwt:   data.winwt?.toString()   || '0',
        rate:    data.rate?.toString()    || '',
        VA:      data.VA?.toString()      || '',
        member_id: data.member_id         || '',
      }));
    } catch {
      showSnackbar('Member not found', 'error');
    } finally {
      setMemberLoading(false);
    }
  };

  const openAddForm = () => {
    setEditIdx(null);
    setForm({ ...emptyForm });
    setShowForm(true);
  };

  const openEditForm = (idx) => {
    setEditIdx(idx);
    setForm({ ...schemeRows[idx] });
    setShowForm(true);
    if (!groups.length) loadGroups();
  };

  const handleSave = () => {
    if (!form.mgroup || !form.member_no) {
      showSnackbar('Group and member no are required', 'warning');
      return;
    }
    if (editIdx !== null) {
      setSchemeRows(prev => prev.map((r, i) => i === editIdx ? { ...form } : r));
      showSnackbar('Scheme updated', 'success');
    } else {
      setSchemeRows(prev => [...prev, { ...form }]);
      showSnackbar('Scheme member added', 'success');
    }
    setShowForm(false);
    setEditIdx(null);
  };

  const handleDelete = (idx) => {
    setSchemeRows(prev => prev.filter((_, i) => i !== idx));
    showSnackbar('Scheme removed', 'info');
  };

  // Total scheme adjustment
  const schemeTotal = schemeRows.reduce((s, r) => {
    return s + (parseFloat(r.tamount) || 0) + (parseFloat(r.winamt) || 0);
  }, 0);

  const cellSx   = { fontSize: '0.68rem', px: 0.5, py: 0.5, whiteSpace: 'nowrap' };
  const headerSx = { ...cellSx, fontWeight: 700, bgcolor: '#1565c0', color: 'white', fontSize: '0.65rem' };

  const TABLE_COLS = [
    { key: 'mgroup',    label: 'Group'    },
    { key: 'member_no', label: 'Member'   },
    { key: 'mname',     label: 'Name'     },
    { key: 'gross',     label: 'Metal'    },
    { key: 'tamount',   label: 'Amount'   },
    { key: 'winamt',    label: 'Bonus'    },
    { key: 'winwt',     label: 'BonusWt'  },
    { key: '_totalAmt', label: 'Total'    },
    { key: 'rate',      label: 'Rate'     },
    { key: 'VA',        label: 'VA'       },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
        <Button
          size="small" startIcon={<AddIcon />}
          onClick={openAddForm}
          sx={{
            bgcolor: '#1565c0', color: 'white',
            borderRadius: '20px', fontSize: '0.75rem',
            textTransform: 'none', px: 1.5,
            '&:hover': { bgcolor: '#0d47a1' },
          }}
        >
          Add Member
        </Button>
      </Box>

      {/* Form */}
      {showForm && (
        <Box sx={{
          bgcolor: '#fafbff', border: '1px solid #bbdefb',
          borderRadius: 2, p: 1.5, mb: 2,
        }}>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: '#1565c0', mb: 1.25 }}>
            {editIdx !== null ? 'Edit Scheme Member' : 'Add Scheme Member'}
          </Typography>

          {/* Group + Member No */}
          <Box sx={{ display: 'flex', gap: 1, mb: 1, alignItems: 'flex-start' }}>
            <Autocomplete
              options={groups}
              value={form.mgroup || null}
              onChange={(_, v) => setForm(prev => ({ ...prev, mgroup: v || '' }))}
              loading={loadingGrp}
              size="small"
              sx={{ flex: 1 }}
              renderInput={params => (
                <TextField
                  {...params}
                  label="Group"
                  sx={{ '& input': { fontSize: '0.82rem' } }}
                  InputProps={{
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {loadingGrp && <CircularProgress size={14} />}
                        {params.InputProps.endAdornment}
                      </>
                    ),
                  }}
                />
              )}
            />
            <TextField
              size="small" label="Member No"
              value={form.member_no}
              onChange={e => setForm(prev => ({ ...prev, member_no: e.target.value }))}
              sx={{ flex: 1.2, '& input': { fontSize: '0.82rem' } }}
              onKeyDown={e => e.key === 'Enter' && handleFetchMember()}
            />
            <IconButton
              onClick={handleFetchMember}
              disabled={memberLoading}
              sx={{ color: '#1565c0', mt: 0.5 }}
              size="small"
            >
              {memberLoading
                ? <CircularProgress size={18} sx={{ color: '#1565c0' }} />
                : <SearchIcon />
              }
            </IconButton>
          </Box>

          {/* Member details (auto-filled) */}
          {form.mname && (
            <Box sx={{
              bgcolor: '#e3f2fd', borderRadius: 1.5,
              px: 1.5, py: 1, mb: 1,
            }}>
              <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: '#1565c0', mb: 0.5 }}>
                {form.mname} &nbsp;|&nbsp; {form.mgroup} - {form.member_no}
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                {[
                  { label: 'Metal', value: form.gross },
                  { label: 'Amount', value: `₹${form.tamount}` },
                  { label: 'Bonus', value: `₹${form.winamt}` },
                  { label: 'Bonus Wt', value: `${form.winwt} g` },
                  { label: 'Total', value: `₹${(parseFloat(form.tamount) || 0) + (parseFloat(form.winamt) || 0)}` },
                  { label: 'Rate', value: `₹${form.rate}` },
                  { label: 'VA', value: form.VA ? `${form.VA}%` : '—' },
                ].map(({ label, value }) => (
                  <Box key={label}>
                    <Typography sx={{ fontSize: '0.65rem', color: 'text.secondary' }}>{label}</Typography>
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 700 }}>{value}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1 }}>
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
              onClick={handleSave}
              sx={{
                borderRadius: 2, textTransform: 'none', fontSize: '0.75rem',
                bgcolor: '#1565c0', '&:hover': { bgcolor: '#0d47a1' },
              }}
            >
              {editIdx !== null ? 'Update' : 'Add'}
            </Button>
          </Box>
        </Box>
      )}

      {/* Saved rows */}
      {schemeRows.length > 0 && (
        <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: 1, overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {TABLE_COLS.map(c => (
                  <TableCell key={c.key} sx={{ ...headerSx, minWidth: 55 }}>{c.label}</TableCell>
                ))}
                <TableCell sx={{ ...headerSx, minWidth: 60 }}>Act</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {schemeRows.map((row, idx) => {
                const total = (parseFloat(row.tamount) || 0) + (parseFloat(row.winamt) || 0);
                return (
                  <TableRow key={idx} sx={{ bgcolor: idx % 2 === 0 ? 'white' : '#f0f4ff' }}>
                    <TableCell sx={cellSx}>{row.mgroup}</TableCell>
                    <TableCell sx={cellSx}>{row.member_no}</TableCell>
                    <TableCell sx={cellSx}>{row.mname || '—'}</TableCell>
                    <TableCell sx={cellSx}>{row.gross}</TableCell>
                    <TableCell sx={cellSx}>₹{row.tamount}</TableCell>
                    <TableCell sx={cellSx}>₹{row.winamt}</TableCell>
                    <TableCell sx={cellSx}>{row.winwt}</TableCell>
                    <TableCell sx={{ ...cellSx, fontWeight: 700 }}>₹{total.toFixed(2)}</TableCell>
                    <TableCell sx={cellSx}>₹{row.rate}</TableCell>
                    <TableCell sx={cellSx}>{row.VA ? `${row.VA}%` : '—'}</TableCell>
                    <TableCell sx={{ ...cellSx, px: 0.25 }}>
                      <Box sx={{ display: 'flex' }}>
                        <IconButton size="small" onClick={() => openEditForm(idx)} sx={{ color: '#1565c0', p: 0.3 }}>
                          <EditIcon sx={{ fontSize: 13 }} />
                        </IconButton>
                        <IconButton size="small" onClick={() => handleDelete(idx)} sx={{ color: '#d32f2f', p: 0.3 }}>
                          <DeleteIcon sx={{ fontSize: 13 }} />
                        </IconButton>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Total */}
      {schemeRows.length > 0 && (
        <Box sx={{
          mt: 1, px: 1.5, py: 0.75,
          bgcolor: '#e3f2fd', borderRadius: 1.5,
          display: 'flex', justifyContent: 'space-between',
        }}>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: '#1565c0' }}>
            Total Scheme Adjustment
          </Typography>
          <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#1565c0' }}>
            ₹{schemeTotal.toFixed(2)}
          </Typography>
        </Box>
      )}
    </Box>
  );
}