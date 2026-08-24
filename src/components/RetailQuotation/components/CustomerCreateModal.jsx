/**
 * CustomerCreateModal.jsx
 */

import { useState } from 'react';
import erpApi from '../../../api/erpApi';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Button, IconButton, Typography, Box, CircularProgress,
  MenuItem, Divider, Alert,
} from '@mui/material';
import CloseIcon      from '@mui/icons-material/Close';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PersonIcon     from '@mui/icons-material/Person';
import { useQuotationBilling } from '../context/QuotationBillingContext';

const THEME       = '#07543a';
const THEME_LIGHT = '#e8f5ee';

// const SLAB_OPTIONS = [
//   'SLAB R1', 'SLAB R', 'SLAB 3', 'SLAB 2',
//   'SLAB 1', 'R QOUTE', 'R', 'A',
// ];

const SLAB_OPTIONS =[]

const INITIAL_FORM = {
  store_name: '',
  cust_name:  '',
  mobile:     '',
  place:      '',
  group_code: '',
  stone_perc: '90',
  dept:       [],
  groupname:  '',
  is_local:   '0',
  retail:     '1',
};

export default function CustomerCreateModal({ open, onClose,onCreated }) {
  const { fetchCustomers, setSelectedCustomer } = useQuotationBilling();
  const [form, setForm]         = useState(INITIAL_FORM);
  const [saving, setSaving]     = useState(false);
  const [savedData, setSavedData] = useState(null); // holds form data after success
  const [saveError, setSaveError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  // NOTE: tbl_customer_master (server/src/routes/customers.js) only has
  // Customer_Name / Mobile_1 plus generic address/contact fields — the
  // legacy price-slab/department fields (group_code, stone_perc, dept,
  // groupname, is_local, retail) have no equivalent column, so they're
  // collected in the form (kept for UI continuity) but not sent to the
  // server. store_name/place are folded into Notes/City respectively as a
  // best-effort mapping.
  const handleSave = async () => {
    if (!form.cust_name.trim()) return;
    setSaving(true);
    setSaveError('');
    try {
      const payload = {
        Customer_Name: form.cust_name.trim(),
        Mobile_1:      form.mobile.trim(),
      };
      if (form.place)      payload.City = form.place;
      if (form.store_name) payload.Notes = `Store: ${form.store_name}`;

      const { data } = await erpApi.post('/customers', payload);

      if (data.success) {
        setSavedData({ ...form }); // capture what user entered

        const created = data.data;
        const newCustomer = {
          Customer_id:   created.Customer_ID,
          Customer_name: created.Customer_Name,
          Mobile:        created.Mobile_1,
        };
        setSelectedCustomer(newCustomer);
        if (onCreated) onCreated(newCustomer);

        // Refresh the dropdown list in context
        await fetchCustomers();
      } else {
        setSaveError(data.message || 'Failed to add customer.');
      }
    } catch (err) {
      console.error('Save customer error:', err);
      setSaveError(err.response?.data?.message || 'Failed to add customer.');
    } finally {
      setSaving(false);
    }
  };
  const handleClose = () => {
    setForm(INITIAL_FORM);
    setSavedData(null);
    setSaveError('');
    onClose();
  };

  // ── Success dialog ───────────────────────────────────────────────────────
  if (savedData) {
    return (
      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, mx: 2 } }}
      >
        <DialogContent sx={{ pt: 3, pb: 2 }}>

          {/* Icon + heading */}
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 2.5 }}>
            <Box sx={{
              width: 56, height: 56, borderRadius: '50%',
              bgcolor: THEME_LIGHT,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              mb: 1.5,
            }}>
              <CheckCircleIcon sx={{ fontSize: 32, color: THEME }} />
            </Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary' }}>
              Customer Added!
            </Typography>
            <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary', mt: 0.4, textAlign: 'center' }}>
              New customer has been saved successfully.
            </Typography>
          </Box>

          {/* Details card */}
          <Box sx={{
            bgcolor: THEME_LIGHT,
            border: `1px solid ${THEME}33`,
            borderRadius: 2,
            px: 2, py: 1.5,
          }}>
            {/* Avatar row */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5 }}>
              <Box sx={{
                width: 38, height: 38, borderRadius: '50%',
                bgcolor: THEME,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <PersonIcon sx={{ fontSize: 20, color: 'white' }} />
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.92rem', color: THEME, lineHeight: 1.2 }}>
                  {savedData.cust_name}
                </Typography>
                {savedData.store_name ? (
                  <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                    {savedData.store_name}
                  </Typography>
                ) : null}
              </Box>
            </Box>

            <Divider sx={{ mb: 1.25, borderColor: `${THEME}22` }} />

            {/* Detail rows */}
            {[
              { label: 'Mobile',    value: savedData.mobile     },
              { label: 'Place',     value: savedData.place      },
              { label: 'Price Slab',value: savedData.group_code },
            ].map(({ label, value }) =>
              value ? (
                <Box
                  key={label}
                  sx={{
                    display: 'flex', justifyContent: 'space-between',
                    alignItems: 'center', py: 0.5,
                    borderBottom: `1px solid ${THEME}18`,
                    '&:last-child': { borderBottom: 'none' },
                  }}
                >
                  <Typography sx={{ fontSize: '0.74rem', color: 'text.secondary' }}>
                    {label}
                  </Typography>
                  <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: 'text.primary' }}>
                    {value}
                  </Typography>
                </Box>
              ) : null
            )}
          </Box>

        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={handleClose}
            variant="contained"
            fullWidth
            sx={{
              bgcolor: THEME, color: 'white', borderRadius: 2,
              fontWeight: 700, textTransform: 'none',
              '&:hover': { bgcolor: '#055a2e' },
            }}
          >
            Done
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  // ── Create form ──────────────────────────────────────────────────────────
  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3, mx: 2 } }}
    >
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
        <Typography variant="h6" fontWeight={700}>Add New Customer</Typography>
        <IconButton onClick={handleClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent>
        <Box display="flex" flexDirection="column" gap={2} pt={0.5}>
          <TextField
            name="cust_name"
            label="Customer Name *"
            fullWidth size="small"
            value={form.cust_name}
            onChange={handleChange}
            autoFocus
          />
          <TextField
            name="mobile"
            label="Mobile"
            fullWidth size="small"
            inputProps={{ inputMode: 'numeric' }}
            value={form.mobile}
            onChange={handleChange}
          />
          <TextField
            name="place"
            label="Place"
            fullWidth size="small"
            value={form.place}
            onChange={handleChange}
          />
          <TextField
            name="store_name"
            label="Store Name"
            fullWidth size="small"
            value={form.store_name}
            onChange={handleChange}
          />

          {/* Price Slab dropdown */}
          <TextField
            name="group_code"
            label="Price Slab"
            fullWidth size="small"
            select
            value={form.group_code}
            onChange={handleChange}
            helperText="Optional — leave blank if not applicable"
          >
            <MenuItem value="">
              <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>— None —</Typography>
            </MenuItem>
            {SLAB_OPTIONS.map(slab => (
              <MenuItem key={slab} value={slab}>{slab}</MenuItem>
            ))}
          </TextField>

          {saveError && (
            <Alert severity="error" sx={{ borderRadius: 2 }}>{saveError}</Alert>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} variant="outlined" size="small" disabled={saving}>
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          size="small"
          disabled={saving || !form.cust_name.trim()}
          startIcon={saving ? <CircularProgress size={14} color="inherit" /> : null}
          sx={{
            bgcolor: THEME, color: 'white',
            '&:hover': { bgcolor: '#055a2e' },
            '&.Mui-disabled': { bgcolor: '#a5c8b8 !important', color: 'white !important' },
          }}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}