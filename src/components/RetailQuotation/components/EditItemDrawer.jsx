/**
 * EditItemDrawer.jsx
 * Bottom drawer opened via "View Details" or row Edit button.
 * - Tag chips on top to switch between cart items
 * - All input fields from original QuotationBillingSystem
 * - Same calculations (VA%, VA Gms, MC, Net Wt)
 * - Stone details button per item
 * - Save updates cart; Close dismisses
 */

import { useState, useEffect, useRef } from 'react';
import {
  Dialog, Box, Typography, IconButton, TextField,
  Button, FormControl, InputLabel, Select, MenuItem,
  Divider,
} from '@mui/material';
import CloseIcon   from '@mui/icons-material/Close';
import SaveIcon    from '@mui/icons-material/Save';
import DiamondIcon from '@mui/icons-material/Diamond';
import {
  useQuotationBilling,
  calcNetWt, calcVaInGms, calcVaPercent,
  calcMcAmount, calcMcValueFromAmount, calcItemTotal,
  calcGST, calcFinalAmount,
} from '../context/QuotationBillingContext';
import StoneDetailsDialog from './StoneDetailsDialog';

const THEME       = '#07543a';
const THEME_DARK  = '#055a2e';
const THEME_LIGHT = '#e8f5ee';

// ── Small field wrapper ──────────────────────────────────────────────────────
const F = ({ label, value, onChange, type = 'text', disabled = false, children }) => (
  <TextField
    fullWidth size="small" label={label}
    value={value ?? ''}
    onChange={onChange ? (e => onChange(e.target.value)) : undefined}
    type={type}
    disabled={disabled}
    inputProps={{ inputMode: type === 'number' ? 'decimal' : undefined }}
    sx={{ '& .MuiInputBase-input': { fontSize: '0.82rem' } }}
  >
    {children}
  </TextField>
);

// ── Section label ────────────────────────────────────────────────────────────
const SL = ({ label }) => (
  <Typography sx={{
    fontSize: '0.67rem', fontWeight: 700, color: THEME,
    textTransform: 'uppercase', letterSpacing: '0.5px',
    mt: 2, mb: 0.75,
  }}>
    {label}
  </Typography>
);

// ── Two-col row ──────────────────────────────────────────────────────────────
const Row2 = ({ children }) => (
  <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>{children}</Box>
);

export default function EditItemDrawer({ open, initialItemId, onClose }) {
  const {
    cart, updateCartItem, gstMode, gstType, setGstType,
    fieldConfig, showSnackbar,
  } = useQuotationBilling();

  const [activeId,  setActiveId]  = useState(null);
  const [form,      setForm]      = useState({});
  const [stoneOpen, setStoneOpen] = useState(false);

  const isCalcVA = useRef(false);
  const isCalcMC = useRef(false);

  // Sync active item when drawer opens
  useEffect(() => {
    if (open && cart.length > 0) {
      const id = initialItemId || cart[0].id;
      setActiveId(id);
      const item = cart.find(i => i.id === id);
      if (item) setForm({ ...item });
    }
  }, [open, initialItemId]);

  // Switch item via chip
  const switchTo = (id) => {
    setActiveId(id);
    const item = cart.find(i => i.id === id);
    if (item) setForm({ ...item });
  };

  // ── Field change helpers ────────────────────────────────────────────────
  const set = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  const handleGrossWtChange = (val) => {
    setForm(prev => {
      const net = calcNetWt(val, prev.stoneWt);
      let vaG = prev.vaInGms;
      let vaP = prev.vaPercent;
      if (!isCalcVA.current && prev.vaPercent) {
        vaG = calcVaInGms(val, prev.vaPercent);
      }
      return { ...prev, grossWt: val, netWt: net, vaInGms: vaG };
    });
  };

  const handleStoneWtChange = (val) => {
    setForm(prev => ({
      ...prev,
      stoneWt: val,
      netWt: calcNetWt(prev.grossWt, val),
    }));
  };

  const handleVaPercentChange = (val) => {
    if (isCalcVA.current) return;
    isCalcVA.current = true;
    setForm(prev => ({
      ...prev,
      vaPercent: val,
      vaInGms:  calcVaInGms(prev.grossWt, val),
    }));
    setTimeout(() => { isCalcVA.current = false; }, 100);
  };

  const handleVaInGmsChange = (val) => {
    if (isCalcVA.current) return;
    isCalcVA.current = true;
    setForm(prev => ({
      ...prev,
      vaInGms:   val,
      vaPercent: calcVaPercent(prev.grossWt, val),
    }));
    setTimeout(() => { isCalcVA.current = false; }, 100);
  };

  const handleMcValueChange = (val) => {
    if (isCalcMC.current) return;
    isCalcMC.current = true;
    setForm(prev => ({
      ...prev,
      mcValue:  val,
      mcAmount: calcMcAmount(prev.mcType, val, prev.grossWt, prev.vaInGms, prev.rate),
    }));
    setTimeout(() => { isCalcMC.current = false; }, 100);
  };

  const handleMcAmountChange = (val) => {
    if (isCalcMC.current) return;
    isCalcMC.current = true;
    setForm(prev => ({
      ...prev,
      mcAmount: val,
      mcValue:  calcMcValueFromAmount(prev.mcType, val, prev.grossWt, prev.vaInGms, prev.rate),
    }));
    setTimeout(() => { isCalcMC.current = false; }, 100);
  };

  const handleMcTypeChange = (val) => {
    setForm(prev => ({
      ...prev,
      mcType:   val,
      mcAmount: calcMcAmount(val, prev.mcValue, prev.grossWt, prev.vaInGms, prev.rate),
    }));
  };

  // ── Computed display values ────────────────────────────────────────────
  const total    = calcItemTotal(form);
  const { cgst, sgst, igst } = calcGST(total, gstType);
  const finalAmt = calcFinalAmount(total, gstType, gstMode, form.discountAfterTax, '');
  const totalWt  = (parseFloat(form.netWt) || 0) + (parseFloat(form.vaInGms) || 0);

  // ── Save ──────────────────────────────────────────────────────────────
  const handleSave = () => {
    updateCartItem(activeId, form, total);
    showSnackbar('Item updated', 'success');
    onClose();
  };

  if (!cart.length) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          position: 'fixed', bottom: 0, left: 0, right: 0,
          m: 0, width: '100%', maxWidth: '100vw',
          maxHeight: '90vh',
          borderRadius: '20px 20px 0 0',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
        },
      }}
    >
      {/* Drag handle */}
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1.25, flexShrink: 0 }}>
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: '#ddd' }} />
      </Box>

      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, pt: 0.5, pb: 1, flexShrink: 0 }}>
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: '1rem' }}>
          Item Details
          {cart.length > 1 && (
            <Box component="span" sx={{ ml: 1, fontSize: '0.78rem', fontWeight: 400, color: 'text.secondary' }}>
              ({cart.findIndex(i => i.id === activeId) + 1} / {cart.length})
            </Box>
          )}
        </Typography>
        <IconButton
          size="small" onClick={onClose}
          sx={{ bgcolor: '#f5f5f5', width: 30, height: 30, borderRadius: '50%' }}
        >
          <CloseIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>

      {/* Tag chips (only if multiple items) */}
      {cart.length > 1 && (
        <Box sx={{
          flexShrink: 0,
          borderTop: '1px solid #f0f0f0',
          borderBottom: '1px solid #f0f0f0',
        }}>
          <Box sx={{
            display: 'flex', overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            px: 1.5, py: 0.75, gap: 0.75,
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}>
            {cart.map(item => {
              const isActive = item.id === activeId;
              return (
                <Box
                  key={item.id}
                  onClick={() => switchTo(item.id)}
                  sx={{
                    flexShrink: 0, px: 1.5, py: 0.6,
                    borderRadius: '20px',
                    border: `1.5px solid ${isActive ? THEME : '#e0e0e0'}`,
                    bgcolor: isActive ? THEME : 'white',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    '&:active': { transform: 'scale(0.95)' },
                  }}
                >
                  <Typography sx={{
                    fontSize: '0.73rem', fontWeight: 700,
                    color: isActive ? 'white' : 'text.secondary',
                    lineHeight: 1, userSelect: 'none',
                  }}>
                    {item.tagNo || `Item ${cart.findIndex(i => i.id === item.id) + 1}`}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {/* Scrollable form */}
      <Box sx={{
        flex: 1, overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        px: 2, py: 1,
      }}>

        {/* Active tag badge */}
        <Box sx={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          mb: 1, pb: 0.75, borderBottom: `2px solid ${THEME}`,
        }}>
          <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: THEME }}>
            {form.tagNo || 'Item'}
          </Typography>
          {/* Stone details button */}
          <Button
            size="small"
            startIcon={<DiamondIcon sx={{ fontSize: 14 }} />}
            onClick={() => setStoneOpen(true)}
            sx={{
              color: '#7b1fa2',
              bgcolor: '#f3e5f5',
              border: '1px solid #ce93d8',
              borderRadius: '20px',
              fontSize: '0.72rem',
              textTransform: 'none',
              py: 0.3, px: 1.25,
            }}
          >
            Stones {form.beedsdetails?.length ? `(${form.beedsdetails.length})` : ''}
          </Button>
        </Box>

        {/* ── IDENTITY ── */}
        <SL label="Identity" />
        <Row2>
          <F label="Item Name"   value={form.itemName}   onChange={v => set('itemName',   v)} />
          <F label="Design Name" value={form.designName} onChange={v => set('designName', v)} />
        </Row2>
        <Row2>
          <F label="Metal"   value={form.metal}  onChange={v => set('metal',  v)} />
          <F label="Purity"  value={form.purity} onChange={v => set('purity', v)} />
          <F label="Pcs"     value={form.pcs}    onChange={v => set('pcs',    v)} type="number" />
        </Row2>

        {/* ── WEIGHTS ── */}
        <SL label="Weights" />
        <Row2>
          <F label="Gross Wt" value={form.grossWt} onChange={handleGrossWtChange}   type="number" />
          <F label="Stone Wt" value={form.stoneWt} onChange={handleStoneWtChange}   type="number" />
          <F label="Net Wt"   value={form.netWt}   onChange={v => set('netWt', v)}  type="number" />
        </Row2>

        {/* ── RATE & VA ── */}
        <SL label="Rate & Wastage" />
        <Row2>
          <F label="Rate"    value={form.rate}      onChange={v => set('rate', v)}        type="number" />
          <F label="VA %"    value={form.vaPercent}  onChange={handleVaPercentChange}      type="number" />
          <F label="VA Gms"  value={form.vaInGms}   onChange={handleVaInGmsChange}         type="number" />
        </Row2>

        {/* Total weight display */}
        <Box sx={{ bgcolor: '#f5f5f5', borderRadius: 1.5, px: 1.5, py: 0.75, mb: 1, display: 'flex', justifyContent: 'space-between' }}>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Total Weight</Typography>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 700 }}>{totalWt.toFixed(3)} gms</Typography>
        </Box>

        {/* ── MAKING CHARGE ── */}
        <SL label="Making Charge" />
        <Box sx={{ mb: 1 }}>
          <FormControl fullWidth size="small" sx={{ mb: 1 }}>
            <InputLabel sx={{ fontSize: '0.82rem' }}>MC Type</InputLabel>
            <Select
              value={form.mcType || 'mc/gm'}
              label="MC Type"
              onChange={e => handleMcTypeChange(e.target.value)}
              sx={{ fontSize: '0.82rem' }}
            >
              <MenuItem value="mc/gm">MC/Gms</MenuItem>
              <MenuItem value="piece_mc">Piece MC</MenuItem>
              <MenuItem value="piece_cost">Piece Cost</MenuItem>
              <MenuItem value="mc % rate">MC % Rate</MenuItem>
            </Select>
          </FormControl>
        </Box>
        <Row2>
          <F
            label={form.mcType === 'mc/gm' ? 'MC/Gms' : form.mcType === 'mc % rate' ? 'MC % Rate' : 'MC Value'}
            value={form.mcValue}
            onChange={handleMcValueChange}
            type="number"
          />
          <F label="MC Amount" value={form.mcAmount} onChange={handleMcAmountChange} type="number" />
        </Row2>

        {/* ── OTHER CHARGES ── */}
        <SL label="Other Charges" />
        <Row2>
          <F label="Stone Charge" value={form.stoneCharge} onChange={v => set('stoneCharge', v)} type="number" />
          <F label="HM Charges"   value={form.hmCharges}   onChange={v => set('hmCharges',   v)} type="number" />
        </Row2>

        {/* ── GST & DISCOUNTS ── */}
        <SL label="GST & Discounts" />
        <Box sx={{ bgcolor: '#f9f9f9', borderRadius: 1.5, p: 1.25, mb: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
            <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>Subtotal</Typography>
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 700 }}>₹{total.toFixed(2)}</Typography>
          </Box>
          {gstMode === 'with' && (
            <>
              <FormControl variant="standard" fullWidth size="small" sx={{ mb: 0.75 }}>
                <Select
                  value={gstType}
                  onChange={e => setGstType(e.target.value)}
                  sx={{ fontSize: '0.78rem' }}
                  disableUnderline={false}
                >
                  <MenuItem value="gst@3">GST @ 3%</MenuItem>
                  <MenuItem value="igst@3">IGST @ 3%</MenuItem>
                  <MenuItem value="gst@6">GST @ 6%</MenuItem>
                  <MenuItem value="igst@6">IGST @ 6%</MenuItem>
                  <MenuItem value="gst@18">GST @ 18%</MenuItem>
                  <MenuItem value="igst@18">IGST @ 18%</MenuItem>
                </Select>
              </FormControl>
              {gstType.toLowerCase().includes('igst') ? (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>IGST</Typography>
                  <Typography sx={{ fontSize: '0.75rem' }}>₹{igst.toFixed(2)}</Typography>
                </Box>
              ) : (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      CGST @{parseFloat(gstType.split('@')[1]) / 2}%
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem' }}>₹{cgst.toFixed(2)}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      SGST @{parseFloat(gstType.split('@')[1]) / 2}%
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem' }}>₹{sgst.toFixed(2)}</Typography>
                  </Box>
                </>
              )}
            </>
          )}
        </Box>

        {fieldConfig.discountBeforeTax?.billing && (
          <Box sx={{ mb: 1 }}>
            <F
              label="Discount (Before Tax)"
              value={form.discountBeforeTax}
              onChange={v => set('discountBeforeTax', v)}
              type="number"
            />
          </Box>
        )}
        {fieldConfig.discountAfterTax?.billing && (
          <Box sx={{ mb: 1 }}>
            <F
              label="Discount (After Tax)"
              value={form.discountAfterTax}
              onChange={v => set('discountAfterTax', v)}
              type="number"
            />
          </Box>
        )}

        {/* Final amount highlight */}
        <Box sx={{
          mt: 1, p: 1.5, borderRadius: 2,
          bgcolor: THEME_LIGHT, border: `1px solid ${THEME}33`,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: THEME }}>
            Final Amount
          </Typography>
          <Typography sx={{ fontSize: '1rem', fontWeight: 800, color: THEME }}>
            ₹{finalAmt.toFixed(2)}
          </Typography>
        </Box>

        <Box sx={{ height: 16 }} />
      </Box>

      {/* Footer */}
      <Box sx={{
        px: 2, py: 1.5, borderTop: '1px solid #eee',
        flexShrink: 0, bgcolor: 'white',
        display: 'flex', gap: 1,
      }}>
        <Button
          fullWidth variant="outlined"
          onClick={onClose}
          sx={{
            borderRadius: 2, textTransform: 'none',
            fontWeight: 600, color: 'text.secondary',
            borderColor: '#ddd',
          }}
        >
          Cancel
        </Button>
        <Button
          fullWidth variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          sx={{
            borderRadius: 2, textTransform: 'none',
            fontWeight: 600,
            bgcolor: THEME, color: 'white',
            '&:hover': { bgcolor: THEME_DARK },
          }}
        >
          Save
        </Button>
      </Box>

      {/* Stone details dialog */}
      <StoneDetailsDialog
        open={stoneOpen}
        item={form}
        readOnly={false}
        onClose={() => setStoneOpen(false)}
        onSave={(stones) => setForm(prev => ({ ...prev, beedsdetails: stones }))}
      />
    </Dialog>
  );
}