/**
 * QuotationModule.jsx
 *
 * Dual-mode quotation screen.
 *
 *  MODE A — "NEW"    : Customer select → scan/search → table → Save & PDF
 *  MODE B — "LOOKUP" : Enter bill number → fetch → table (SOLD / IN STOCK) → PDF
 *
 * Both panes are always mounted (display:none when inactive) so all data
 * survives unlimited tab switches. Clear is the ONLY way to reset each pane.
 *
 * Fixes applied:
 *  - clearQuotation now resets flaggedTags, missingTags, savedBillNo (via context)
 *  - handleClearData also resets local manualTagText
 *  - clearBillData resets billData + local billInput + error (via handleClear)
 *  - customerName never sent in API payload (stripped in context saveQuotation)
 *  - Tab area background is white (header is THEME green)
 */

import { useState, useEffect, useRef } from 'react';
import {
  Box, Button, Typography, CircularProgress,
  Alert, TextField, IconButton, Tabs, Tab,
  Snackbar, Chip, Dialog,
} from '@mui/material';
import ArrowBackIcon        from '@mui/icons-material/ArrowBack';
import QrCodeScannerIcon    from '@mui/icons-material/QrCodeScanner';
import SearchIcon           from '@mui/icons-material/Search';
import PictureAsPdfIcon     from '@mui/icons-material/PictureAsPdf';
import DeleteSweepIcon      from '@mui/icons-material/DeleteSweep';
import SaveIcon             from '@mui/icons-material/Save';
import ReceiptLongIcon      from '@mui/icons-material/ReceiptLong';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import VisibilityIcon       from '@mui/icons-material/Visibility';
import WarningAmberIcon     from '@mui/icons-material/WarningAmber';
import AccessTimeIcon       from '@mui/icons-material/AccessTime';
import CloseIcon            from '@mui/icons-material/Close';
import InfoOutlinedIcon     from '@mui/icons-material/InfoOutlined';

import { QuotationProvider, useQuotation } from '../context/QuotationContext';
import CustomerSelect  from '../components/quotation/CustomerSelect';
import QRScanner       from '../components/quotation/QRScanner';
import QuotationTable  from '../components/quotation/QuotationTable';
import BillLookupTable from '../components/quotation/BillLookupTable';
import EditRowModal    from '../components/quotation/EditRowModal';
import PdfNameModal    from '../components/PdfNameModal';
import { useQuotationPDFExporter } from '../hooks/useQuotationPDFExporter';
import { useSafeAreaTop }    from '../utils/safeArea';
import { useSafeAreaBottom } from '../utils/safeArea';
import { useNavigate }       from 'react-router-dom';

const THEME       = '#07543a';
const THEME_DARK  = '#055a2e';
const THEME_LIGHT = '#e8f5ee';

// ─────────────────────────────────────────────────────────────────────────────
// buildSalePayload
//
// getRFIDDataalpha_new → add_sale field mapping:
//   item.tagno              → items[].tagno
//   item.metaltype          → items[].metaltype   (numeric id)
//   item.purity             → items[].purity      (numeric id, NOT puritytype_name)
//   item.rate               → items[].rate
//   item.itemtype           → items[].itemtype    (numeric id)
//   item.design_id          → items[].design
//   item.pcs                → items[].pcs
//   item.gross_orig | gross → items[].gross
//   item.b_wt               → items[].beeds
//   item.wastage            → items[].wastage
//   item.makingcharge       → items[].makingcharge
//   item.mcpg               → items[].mcpg
//   item.totamount          → items[].totamount
//   item.mctype             → items[].mctype
//
//   root metaltype          = first item's metaltype (no cross-item check)
//   grandtotal              = sum of item.totamount (pre-GST)
//   taxamount               = grandtotal × 3%
//   bill_recv / cash_recd   = grandtotal + taxamount (post-GST)
//   type                    = "WHOLESALE" always
//   billno                  = "" always (server assigns)
//   NO company_id, NO taxtype, NO customerName sent to API
// ─────────────────────────────────────────────────────────────────────────────
function buildSalePayload(quotationData, customer) {
  const grandtotal = quotationData.reduce(
    (sum, item) => sum + (parseFloat(item.totamount) || 0), 0
  );
  const taxamount = parseFloat((grandtotal * 0.03).toFixed(2));
  const afterGST  = parseFloat((grandtotal + taxamount).toFixed(2));
  const rootMetal = parseInt(quotationData[0]?.metaltype) || 0;

  const items = quotationData.map(item => ({
    tagno:        parseInt(item.tagno)                      || 0,
    metaltype:    parseInt(item.metaltype)                  || 0,
    purity:       parseInt(item.purity)                     || 0,
    rate:         parseFloat(item.rate)                     || 0,
    itemtype:     parseInt(item.itemtype)                   || 0,
    design:       parseInt(item.design_id)                  || 0,
    pcs:          parseInt(item.pcs)                        || 1,
    gross:        parseFloat(item.gross_orig ?? item.gross) || 0,
    beeds:        parseFloat(item.b_wt)                     || 0,
    wastage:      parseFloat(item.wastage)                  || 0,
    makingcharge: parseFloat(item.makingcharge)             || 0,
    mcpg:         parseFloat(item.mcpg)                     || 0,
    totamount:    parseFloat(item.totamount)                || 0,
    mctype:       item.mctype                               || 'MC/GM',
  }));

  return {
    type:                   'WHOLESALE',
    billno:                 '',
    billdate:               new Date().toISOString().split('T')[0],
    customer:               customer.Customer_id,
    grandtotal:             parseFloat(grandtotal.toFixed(2)),
    taxamount,
    bill_recv:              afterGST,
    cash_recd:              afterGST,
    card_recd:              0,
    metaltype:              rootMetal,
    rate:                   parseFloat(quotationData[0]?.rate) || 0,
    totalDiscountBeforeTax: 0,
    items,
    // ↓ internal only — stripped in context before API call
    customerName:           customer.Customer_name,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// ItemDetailModal
//
// Bottom-sheet dialog. Layout:
//   ┌─────────────────────────────────┐
//   │  drag handle                    │
//   │  "Item Details (3)"        [X]  │
//   │  ─────────────────────────────  │
//   │  SKU chips (scrollable horiz.)  │  ← tap to select
//   │  #455555  #588565  #5855855     │
//   │  ─────────────────────────────  │
//   │  ← swipe or tap chips to nav →  │
//   │  [ single item detail panel ]   │  ← vertically scrollable
//   └─────────────────────────────────┘
//
// Works on iOS/Android Capacitor — uses touch events for swipe,
// no external gesture library needed.
// ─────────────────────────────────────────────────────────────────────────────
function ItemDetailModal({ open, items, onClose }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const touchStartX = useRef(null);
  const contentRef  = useRef(null);

  useEffect(() => {
    if (open) setActiveIdx(0);
  }, [open]);

  if (!items?.length) return null;

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 40) return;
    if (dx < 0 && activeIdx < items.length - 1) {
      setActiveIdx(i => i + 1);
      if (contentRef.current) contentRef.current.scrollTop = 0;
    } else if (dx > 0 && activeIdx > 0) {
      setActiveIdx(i => i - 1);
      if (contentRef.current) contentRef.current.scrollTop = 0;
    }
  };

  const goTo = (idx) => {
    setActiveIdx(idx);
    if (contentRef.current) contentRef.current.scrollTop = 0;
  };

  // ── Field: label left / value right (for text fields) ──────────────────
  const Field = ({ label, value }) => {
    if (value === undefined || value === null || value === '') return null;
    return (
      <Box sx={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-start', py: 0.65,
        borderBottom: '1px solid #f0f4f2', gap: 1,
      }}>
        <Typography sx={{ fontSize: '0.74rem', color: 'text.secondary', flexShrink: 0, minWidth: 96 }}>
          {label}
        </Typography>
        <Typography sx={{ fontSize: '0.74rem', fontWeight: 600, color: 'text.primary', textAlign: 'right', wordBreak: 'break-word' }}>
          {value}
        </Typography>
      </Box>
    );
  };

  // ── CardField: label on top / value below (for numeric fields) ──────────
  const CardField = ({ label, value }) => {
    if (value === undefined || value === null || value === '') return null;
    return (
      <Box sx={{
        bgcolor: '#f7faf8',
        border: '1px solid #e8f0eb',
        borderRadius: 2,
        p: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.3,
      }}>
        <Typography sx={{
          fontSize: '0.68rem',
          color: 'text.secondary',
          fontWeight: 500,
          lineHeight: 1,
        }}>
          {label}
        </Typography>
        <Typography sx={{
          fontSize: '0.8rem',
          fontWeight: 700,
          color: 'text.primary',
          lineHeight: 1.3,
        }}>
          {value}
        </Typography>
      </Box>
    );
  };

  // ── TwoColGrid wrapper ───────────────────────────────────────────────────
  const TwoColGrid = ({ children }) => (
    <Box sx={{
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 0.75,
      mt: 1,
      mb: 0.5,
    }}>
      {children}
    </Box>
  );

  // ── Section label ────────────────────────────────────────────────────────
  const SectionLabel = ({ label }) => (
    <Typography sx={{
      fontSize: '0.67rem',
      fontWeight: 700,
      color: THEME,
      textTransform: 'uppercase',
      letterSpacing: '0.5px',
      mt: 1.5,
      mb: 0.5,
    }}>
      {label}
    </Typography>
  );

  // ── Compute display values ───────────────────────────────────────────────
  const item      = items[activeIdx];
  const grossOrig = parseFloat(item.gross_orig ?? item.gross) || 0;
  const netwt     = parseFloat(item.netwt)     || 0;
  const pcs       = parseInt(item.pcs)         || 0;
  const wastage   = parseFloat(
    item.wastage != null ? item.wastage : netwt * (parseFloat(item.wasteperc) || 0) / 100
  ) || 0;
  const pure   = grossOrig + wastage;
  const avgWt  = pcs > 0 ? grossOrig / pcs : 0;
  const rate   = parseFloat(item.rate)         || 0;
  const amount = parseFloat(item.totamount)    || 0;
  const mc     = parseFloat(item.makingcharge) || 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          m: 0,
          width: '100%',
          maxWidth: '100vw',
          maxHeight: '88vh',
          borderRadius: '20px 20px 0 0',
          bgcolor: 'white',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        },
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* ── Drag handle ── */}
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1, pb: 0.5, flexShrink: 0 }}>
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: '#ddd' }} />
      </Box>

      {/* ── Header ── */}
      <Box sx={{
        display: 'flex', alignItems: 'center',
        px: 2, pb: 1.25, flexShrink: 0,
      }}>
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: '0.95rem', color: 'text.primary' }}>
          Item Details
          {items.length > 1 && (
            <Box component="span" sx={{ ml: 0.75, fontSize: '0.8rem', fontWeight: 500, color: 'text.secondary' }}>
              ({activeIdx + 1} / {items.length})
            </Box>
          )}
        </Typography>
        <IconButton
          onClick={onClose}
          size="small"
          sx={{
            color: 'text.secondary',
            bgcolor: '#f5f5f5',
            borderRadius: '50%',
            width: 30, height: 30,
            '&:hover': { bgcolor: '#ebebeb' },
          }}
        >
          <CloseIcon sx={{ fontSize: 17 }} />
        </IconButton>
      </Box>

      {/* ── SKU chip selector ── */}
      {items.length > 1 && (
        <Box sx={{ flexShrink: 0, borderTop: '1px solid #f0f0f0', borderBottom: '1px solid #f0f0f0' }}>
          {/* <Typography sx={{ fontSize: 10, fontWeight: 700, color: THEME, px: 2, pt: 0.75, pb: 0.25, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            # SKU — tap to view
          </Typography> */}
          <Box sx={{
            display: 'flex',
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            px: 1.5, pb: 1, pt: 0.5, gap: 0.75,
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}>
            {items.map((it, idx) => {
              const sku      = String(it.tagno_alpha || it.tagno);
              const isActive = idx === activeIdx;
              return (
                <Box
                  key={idx}
                  onClick={() => goTo(idx)}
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
                    {sku}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {/* ── Scrollable detail panel ── */}
      <Box
        ref={contentRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        sx={{
          flex: 1,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          px: 2, py: 1.25,
          overflowX: 'hidden',
        }}
      >
        {/* Active item badge */}
        <Box sx={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          mb: 1, pb: 0.75, borderBottom: `2px solid ${THEME}`,
        }}>
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: THEME }}>
            {String(item.tagno_alpha || item.tagno)}
          </Typography>
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: THEME }}>
            ₹ {amount.toFixed(2)}
          </Typography>
        </Box>
{/* ── Identity section (single full-width card per field) ── */}
{/* ── Identity section (all fields inside one card) ── */}
<SectionLabel  />
<Box sx={{
  bgcolor: '#f7faf8',
  border: '1px solid #e8f0eb',
  borderRadius: 2,
  px: 1.5,
  py: 0.5,
}}>
  <Field label="Item"       value={item.itemtype_name} />
  <Field label="Style Code" value={item.designName} />
  <Field label="Sort Name"  value={item.sortcode} />
  <Field label="Size"       value={item.s_size_len} />
  <Field label="Purity"     value={item.puritytype_name} />
  <Field label="Metal"      value={item.metaltype_name} />
  <Field label="PCS"        value={pcs || undefined} />
  <Field label="Floor"      value={item.floorname} />
  <Field label="Brand"      value={item.brand_name} />
</Box>
{/* ── Weight section ── */}
<SectionLabel label="Weight" />
<TwoColGrid>
  <CardField label="Gross Wt"  value={grossOrig ? `${grossOrig.toFixed(3)} g` : undefined} />
  <CardField label="Net Wt"    value={netwt     ? `${netwt.toFixed(3)} g`     : undefined} />
  <CardField label="Pure"      value={pure      ? `${pure.toFixed(3)} g`      : undefined} />
  <CardField label="Avg Wt"    value={avgWt     ? `${avgWt.toFixed(3)} g`     : undefined} />
</TwoColGrid>
      {/* ── Pricing section ── */}
<SectionLabel label="Pricing" />
<TwoColGrid>
  <CardField label="Box Wt"        value={item.b_wt ? `${parseFloat(item.b_wt).toFixed(3)} g` : undefined} />
  <CardField label="Wastage %"     value={item.wasteperc ? `${item.wasteperc}%` : undefined} />
  <CardField label="Wastage"       value={wastage   ? `${wastage.toFixed(3)} g` : undefined} />
  <CardField label="Rate"          value={rate ? `₹ ${rate.toFixed(2)}`         : undefined} />
  <CardField label="MC/GM"         value={item.mcpg} />
  <CardField label="MC Type"       value={item.mctype} />
  <CardField label="Making Charge" value={mc   ? `₹ ${mc.toFixed(2)}`          : undefined} />
</TwoColGrid>

        {/* ── Total amount highlight ── */}
        <Box sx={{
          mt: 1.5, mb: 1, p: 1.25, borderRadius: 2,
          bgcolor: THEME_LIGHT,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          border: `1px solid ${THEME}33`,
        }}>
          <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: THEME }}>Total Amount</Typography>
          <Typography sx={{ fontSize: '0.95rem', fontWeight: 800, color: THEME }}>₹ {amount.toFixed(2)}</Typography>
        </Box>

        {/* Swipe hint */}
        {items.length > 1 && (
          <Typography sx={{
            textAlign: 'center', fontSize: '0.68rem', color: 'text.disabled',
            pb: 1, userSelect: 'none',
          }}>
            ← swipe to navigate items →
          </Typography>
        )}
      </Box>

      {/* ── Dot indicators ── */}
      {items.length > 1 && (
        <Box sx={{
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          gap: 0.5, py: 1, flexShrink: 0,
          borderTop: '1px solid #f5f5f5',
        }}>
          {items.map((_, idx) => (
            <Box
              key={idx}
              onClick={() => goTo(idx)}
              sx={{
                width:  idx === activeIdx ? 18 : 7,
                height: 7,
                borderRadius: '4px',
                bgcolor: idx === activeIdx ? THEME : '#ddd',
                transition: 'all 0.2s',
                cursor: 'pointer',
              }}
            />
          ))}
        </Box>
      )}
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RecentBillsRow
// ─────────────────────────────────────────────────────────────────────────────
function RecentBillsRow({ recentBillNos, onView }) {
  if (!recentBillNos?.length) return null;
  return (
    <Box sx={{ bgcolor: 'white', borderRadius: 2, p: 1.5, mt: 1.5, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
        <AccessTimeIcon sx={{ fontSize: 14, color: THEME }} />
        <Typography sx={{ fontSize: 11, fontWeight: 700, color: THEME, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Recent Quotations
        </Typography>
      </Box>
      <Typography sx={{ fontSize: 11, color: 'text.secondary', mb: 1, lineHeight: 1.4 }}>
        Tap a bill no. to check its status
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        {recentBillNos.map((entry) => (
          <Chip
            key={entry.billno}
            label={entry.billno}
            size="small"
            icon={<VisibilityIcon sx={{ fontSize: '13px !important' }} />}
            onClick={() => onView(entry.billno)}
            sx={{
              bgcolor: THEME_LIGHT, color: THEME, fontWeight: 700, fontSize: '0.75rem',
              height: 28, border: `1.5px solid ${THEME}33`, cursor: 'pointer',
              '& .MuiChip-icon': { color: THEME },
              '&:hover': { bgcolor: '#c8e6d8', border: `1.5px solid ${THEME}` },
              '&:active': { transform: 'scale(0.96)' },
              transition: 'all 0.15s',
            }}
          />
        ))}
      </Box>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SavedBillBanner — tappable banner after saving
// ─────────────────────────────────────────────────────────────────────────────
function SavedBillBanner({ billNo, onView }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!billNo) return;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(timer);
  }, [billNo]);

  if (!billNo || !visible) return null;

  return (
    <Box
      onClick={() => onView(billNo)}
      sx={{
        mt: 1.5, p: 1.5, borderRadius: 2,
        bgcolor: THEME_LIGHT,
        border: `1.5px solid ${THEME}55`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        cursor: 'pointer',
        '&:active': { opacity: 0.8 },
        transition: 'opacity 0.15s',
      }}
    >
      <Box>
        <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: THEME }}>
          ✅ Saved as Bill No: <strong>{billNo}</strong>
        </Typography>
      </Box>
      <VisibilityIcon sx={{ fontSize: 20, color: THEME, flexShrink: 0, ml: 1 }} />
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// FlaggedTagsAlert — sold / deleted warnings
// ─────────────────────────────────────────────────────────────────────────────
function FlaggedTagsAlert({ flaggedTags }) {
  if (!flaggedTags?.length) return null;
  return (
    <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {flaggedTags.map((ft, i) => (
        <Alert
          key={i}
          severity={ft.flag === 'S' ? 'error' : 'warning'}
          icon={<WarningAmberIcon fontSize="small" />}
          sx={{ borderRadius: 2, py: 0.5, fontSize: '0.78rem' }}
        >
          {ft.flag === 'S'
            ? `Tag ${ft.tagno} has already been sold `
            : `⚠️ Tag ${ft.tagno} has been deleted`}
        </Alert>
      ))}
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SearchBar — reusable pill input
// ─────────────────────────────────────────────────────────────────────────────
function SearchBar({ value, onChange, onSearch, onKeyDown, disabled, placeholder, loading: isLoading, uppercase }) {
  return (
    <Box sx={{
      display: 'flex', alignItems: 'center',
      border: '1.5px solid',
      borderColor: !disabled ? THEME : 'grey.300',
      borderRadius: '50px',
      bgcolor: 'white',
      overflow: 'hidden',
      px: 0.5,
      height: '44px',
      minWidth: 0,
      flex: 1,
      boxShadow: !disabled ? `0 0 0 3px ${THEME}15` : 'none',
      transition: 'all 0.2s',
    }}>
      <IconButton
        onClick={onSearch}
        disabled={disabled || !value?.trim()}
        size="small"
        sx={{ color: !disabled && value?.trim() ? THEME : 'grey.400', flexShrink: 0, p: '6px' }}
      >
        {isLoading
          ? <CircularProgress size={18} sx={{ color: THEME }} />
          : <SearchIcon sx={{ fontSize: 20 }} />
        }
      </IconButton>
      <TextField
        placeholder={placeholder}
        size="small"
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        disabled={disabled}
        variant="standard"
        sx={{
          flex: 1, minWidth: 0, mx: 0.5,
          '& .MuiInput-underline:before':                          { borderBottom: 'none' },
          '& .MuiInput-underline:after':                           { borderBottom: 'none' },
          '& .MuiInput-underline:hover:not(.Mui-disabled):before': { borderBottom: 'none' },
          '& input': {
            fontSize: '0.9rem', py: 0.8,
            textTransform: uppercase ? 'uppercase' : 'none',
            fontWeight: uppercase ? 600 : 400,
            letterSpacing: uppercase ? '0.5px' : 'normal',
          },
        }}
        InputProps={{ disableUnderline: true }}
      />
    </Box>
  );
}

// function QuotationSummaryCard({ quotationData, customerName, onViewDetails }) {
//   if (!quotationData?.length) return null;

//   const totalPcs      = quotationData.reduce((s, i) => s + (parseInt(i.pcs)                        || 0), 0);
//   const totalGrossWt  = quotationData.reduce((s, i) => s + (parseFloat(i.gross_orig ?? i.gross)    || 0), 0);
//   const totalNetWt    = quotationData.reduce((s, i) => s + (parseFloat(i.netwt)                    || 0), 0);
//   const totalMC       = quotationData.reduce((s, i) => s + (parseFloat(i.makingcharge)             || 0), 0);
//   const grandTotal    = quotationData.reduce((s, i) => s + (parseFloat(i.totamount)                || 0), 0);

//   return (
//     <Box sx={{
//       bgcolor: 'white',
//       borderRadius: 2,
//       p: 1.5,
//       mt: 1.5,
//       boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
//       border: `1px solid ${THEME}22`,
//     }}>
//       {/* Header row */}
//       <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
//         <Box>
//           <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', color: THEME }}>
//             {customerName || '—'}
//           </Typography>
//           <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', mt: 0.2 }}>
//             {quotationData.length} item{quotationData.length !== 1 ? 's' : ''} added
//           </Typography>
//         </Box>
//         <Box
//           onClick={onViewDetails}
//           sx={{
//             display: 'flex', alignItems: 'center', gap: 0.5,
//             px: 1.25, py: 0.5,
//             bgcolor: THEME_LIGHT,
//             border: `1.5px solid ${THEME}44`,
//             borderRadius: '20px',
//             cursor: 'pointer',
//             '&:active': { opacity: 0.75 },
//           }}
//         >
//           <InfoOutlinedIcon sx={{ fontSize: 13, color: THEME }} />
//           <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: THEME }}>
//             View Details
//           </Typography>
//         </Box>
//       </Box>

//    {/* Metrics row — card style like BillLookup */}
// <Box sx={{
//   display: 'grid',
//   gridTemplateColumns: 'repeat(5, 1fr)',
//   gap: 0.75,
//   mt: 0.75,
// }}>
//   {[
//     { label: 'TOTAL PCS',   value: totalPcs },
//     { label: 'GRAND TOTAL', value: `₹ ${grandTotal.toFixed(2)}` },
//     { label: 'GROSS WT',    value: `${totalGrossWt.toFixed(3)} g` },
//     { label: 'NET WT',      value: `${totalNetWt.toFixed(3)} g` },
//     { label: 'TOTAL MC',    value: `₹ ${totalMC.toFixed(2)}` },
//   ].map(({ label, value }) => (
//     <Box key={label} sx={{
//       bgcolor: THEME_LIGHT,
//       border: `1px solid ${THEME}33`,
//       borderRadius: 1.5,
//       px: 0.75,
//       py: 0.75,
//       display: 'flex',
//       flexDirection: 'column',
//       gap: 0.3,
//     }}>
//       <Typography sx={{
//         fontSize: '0.58rem',
//         fontWeight: 700,
//         color: THEME,
//         letterSpacing: '0.4px',
//         textTransform: 'uppercase',
//         lineHeight: 1,
//       }}>
//         {label}
//       </Typography>
//       <Typography sx={{
//         fontSize: '0.75rem',
//         fontWeight: 700,
//         color: 'text.primary',
//         lineHeight: 1.2,
//       }}>
//         {value}
//       </Typography>
//     </Box>
//   ))}
// </Box>
//     </Box>
//   );
// }

function QuotationSummaryCard({ quotationData, customerName, onViewDetails }) {
  if (!quotationData?.length) return null;

  const totalGrossWt = quotationData.reduce((s, i) => s + (parseFloat(i.gross_orig ?? i.gross) || 0), 0);
  const totalMC      = quotationData.reduce((s, i) => s + (parseFloat(i.makingcharge)          || 0), 0);
  const grandTotal   = quotationData.reduce((s, i) => s + (parseFloat(i.totamount)             || 0), 0);
const totalPcs = quotationData.reduce((s, i) => s + (parseInt(i.pcs) || 0), 0);
  return (
    <Box sx={{
      bgcolor: 'white',
      borderRadius: 2,
      p: 1.5,
      mt: 1.5,
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
      border: `1px solid ${THEME}22`,
    }}>
      {/* Header row */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
      <Box>
  <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', color: THEME }}>
    {customerName || '—'}
  </Typography>
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.95, mt: 0.3 }}>
    <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
      {quotationData.length} item{quotationData.length !== 1 ? 's' : ''} added
    </Typography>
    <Box sx={{
      display: 'flex', alignItems: 'center', gap: 0.4,
      px: 0.85, py: 0.25,
      bgcolor: THEME_LIGHT,
      border: `1.5px solid ${THEME}44`,
      borderRadius: '20px',
    }}>
      <Typography sx={{ fontSize: '0.6rem', fontWeight: 700, color: THEME,lineHeight:1.2 }}>
        PCS: {totalPcs}
      </Typography>
    </Box>
  </Box>
</Box>
        <Box
          onClick={onViewDetails}
          sx={{
            display: 'flex', alignItems: 'center', gap: 0.5,
            px: 1.25, py: 0.5,
            bgcolor: THEME_LIGHT,
            border: `1.5px solid ${THEME}44`,
            borderRadius: '20px',
            cursor: 'pointer',
            '&:active': { opacity: 0.75 },
          }}
        >
          <InfoOutlinedIcon sx={{ fontSize: 13, color: THEME }} />
          <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: THEME }}>
            View Details
          </Typography>
        </Box>
      </Box>

      {/* Metrics — 3 columns, fits all mobile screens */}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 0.75,
        mt: 0.75,
      }}>
        {[
          { label: 'GRAND TOTAL', value: `₹ ${grandTotal.toFixed(2)}` },
          { label: 'GROSS WT',    value: `${totalGrossWt.toFixed(3)} g` },
          { label: 'TOTAL MC',    value: `₹ ${totalMC.toFixed(2)}` },
        ].map(({ label, value }) => (
          <Box key={label} sx={{
            bgcolor: THEME_LIGHT,
            border: `1px solid ${THEME}33`,
            borderRadius: 1.5,
            px: 0.75,
            py: 0.75,
            display: 'flex',
            flexDirection: 'column',
            gap: 0.3,
          }}>
            <Typography sx={{
              fontSize: '0.58rem',
              fontWeight: 700,
              color: THEME,
              letterSpacing: '0.4px',
              textTransform: 'uppercase',
              lineHeight: 1,
            }}>
              {label}
            </Typography>
            <Typography sx={{
              fontSize: '0.78rem',
              fontWeight: 700,
              color: 'text.primary',
              lineHeight: 1.2,
            }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Mode A — New Quotation pane
// ─────────────────────────────────────────────────────────────────────────────

function NewQuotationPane({ safeAreaBottom, onViewBill, visible, onScanDoneRef, setShowScanner }) {
  const {
    selectedCustomer,
    scannedTags, setScannedTags,
    quotationData,
    fetchQuotationData,
    clearQuotation,
    replaceScannedTag,
    removeScannedTag,
    saving,
    saveQuotation,
    savedBillNo,
    fetchBillData,
    loading,
    missingTags,
    flaggedTags,
    recentBillNos,
  } = useQuotation();

  // const [showScanner, setShowScanner]     = useState(false);
  const [manualTagText, setManualTagText] = useState('');
  const [editItem, setEditItem]           = useState(null);
  const [detailOpen, setDetailOpen]       = useState(false);
  const [toast, setToast]                 = useState({ open: false, msg: '' });

  const {
    exportPDF, exporting,
    showPdfNameModal, setShowPdfNameModal,
    savePDF, sharePDF,
  } = useQuotationPDFExporter();

  const showToast = (msg) => setToast({ open: true, msg });

  // Reset when customer changes
  useEffect(() => {
    clearQuotation();
    setManualTagText('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomer?.Customer_id]);



  // const onTagsReady = (newTags) => {
  //   if (!selectedCustomer) { alert('Please select a customer first'); return; }
  //   if (!newTags.length) return;
  //   setScannedTags(prev => {
  //     const merged = [...new Set([...prev, ...newTags])];
  //     fetchQuotationData(merged, selectedCustomer.Customer_id);
  //     return merged;
  //   });
  // };


  const onTagsReady = (newTags) => {
  if (!selectedCustomer) { alert('Please select a customer first'); return; }
  if (!newTags.length) return;

  // filter out tags already scanned
  const trulyNew = newTags.filter(
    t => !scannedTags.some(
      existing => String(existing).toLowerCase() === String(t).toLowerCase()
    )
  );

  if (!trulyNew.length) return; // all duplicates — nothing to fetch

  // send ONLY new tags to API
  fetchQuotationData(trulyNew, selectedCustomer.Customer_id);

  // merge into scannedTags
  setScannedTags(prev => [...new Set([...prev, ...trulyNew])]);
};
useEffect(() => {
  if (onScanDoneRef) onScanDoneRef.current = onTagsReady;
}, [onTagsReady]);

  const handleManualSearch = () => {
    const tags = manualTagText.trim().split(/[\s,]+/).filter(Boolean);
    if (!tags.length) return;
    onTagsReady(tags);
    setManualTagText('');
  };

  // ── Clear ALL New Quotation state ─────────────────────────────────────────
  // clearQuotation() resets: scannedTags, quotationData, missingTags,
  //                           flaggedTags, savedBillNo  (in context)
  // We also reset local: manualTagText
  const handleClearData = () => {
    clearQuotation();
    setManualTagText('');
  };

  const handleSaveAndPDF = async () => {
    if (!quotationData.length) { alert('No items to save'); return; }
    if (!selectedCustomer)     { alert('Please select a customer'); return; }
    try {
      const payload = buildSalePayload(quotationData, selectedCustomer);
      const billno  = await saveQuotation(payload); // strips customerName internally
      showToast(`✅ Saved! Bill No: ${billno}`);
      await fetchBillData(billno);
      exportPDF(quotationData, selectedCustomer.Customer_name, billno);
    } catch (err) {
      showToast(`❌ ${err.message}`);
    }
  };

  const hasData = quotationData.length > 0;
  const hasAny  = hasData
    || scannedTags.length > 0
    || (flaggedTags?.length > 0)
    || (missingTags?.length > 0);

  // Scanner renders fullscreen outside the hidden wrapper
  // if (showScanner) {
  //   return (
  //     <QRScanner
  //       onDone={(tags) => {
  //         setShowScanner(false);
  //         if (tags.length > 0) onTagsReady(tags);
  //       }}
  //       existingTags={scannedTags}
  //     />
  //   );
  // }

  return (
    
    <Box sx={{ display: visible ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0 }}>

      {/* ── Scrollable content ── */}
      <Box sx={{
        flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch',
        px: 1.5, py: 1.5, pb:safeAreaBottom,
      }}>

        {/* Customer */}
        <Box sx={{ bgcolor: 'white', borderRadius: 2, p: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <Typography sx={{ fontSize: 11, fontWeight: 700, color: THEME, mb: 1, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Customer
          </Typography>
          <CustomerSelect />
        </Box>

        {/* Tag search */}
        <Box sx={{ mt: 1.5 }}>
          <SearchBar
            value={manualTagText}
            onChange={(e) => setManualTagText(e.target.value)}
            onSearch={handleManualSearch}
            onKeyDown={(e) => e.key === 'Enter' && handleManualSearch()}
            disabled={!selectedCustomer}
            placeholder="Enter tag no..."
          />
        </Box>

        {/* Loading */}
        {loading.quotation && (
          <Box display="flex" alignItems="center" gap={1} mt={2}>
            <CircularProgress size={18} sx={{ color: THEME }} />
            <Typography variant="body2" color="text.secondary">Fetching data…</Typography>
          </Box>
        )}

        {/* Flagged tags */}
        <FlaggedTagsAlert flaggedTags={flaggedTags} />

        {/* Missing tags */}
        {missingTags?.length > 0 && (
          <Alert severity="warning" sx={{ mt: 1.5, borderRadius: 2, fontSize: '0.78rem' }}>
            No data found for: <strong>{missingTags.join(', ')}</strong>
          </Alert>
        )}

        {/* Scanned but no valid data yet */}
        {scannedTags.length > 0 && !hasData && !loading.quotation && (
          <Alert severity="info" sx={{ mt: 1.5, borderRadius: 2, fontSize: '0.78rem' }}>
            Scanned: {scannedTags.join(', ')}
          </Alert>
        )}

        {/* Saved bill banner */}
        <SavedBillBanner billNo={savedBillNo} onView={onViewBill} />

        {/* Recent bills */}
        <RecentBillsRow recentBillNos={recentBillNos} onView={onViewBill} />

        {/* Table + View Details button */}
   {/* Summary card + Table */}
{hasData && (
  <Box sx={{ mt: 1.5 }}>
    <QuotationSummaryCard
      quotationData={quotationData}
      customerName={selectedCustomer?.Customer_name}
      onViewDetails={() => setDetailOpen(true)}
    />
    <Box sx={{ mt: 1.5 }}>
      <QuotationTable onEdit={(item) => setEditItem(item)} />
    </Box>
  </Box>
)}
      </Box>

      {/* ── Bottom bar ── */}
      <BottomBar
        safeAreaBottom={safeAreaBottom}
        onScannerOpen={() => {
          if (!selectedCustomer) { alert('Please select a customer first'); return; }
          setShowScanner(true);
        }}
        scannerDisabled={!selectedCustomer}
        leftAction={{
          label: 'Clear', icon: <DeleteSweepIcon />,
          onClick: handleClearData,
          disabled: !hasAny,
          color: 'warning', variant: 'outlined',
        }}
        rightAction={{
          label: saving ? 'Saving…' : 'Save & PDF',
          icon:  saving ? <CircularProgress size={14} color="inherit" /> : <SaveIcon />,
          onClick: handleSaveAndPDF,
          disabled: !hasData || saving || exporting,
          variant: 'contained',
        }}
      />

      {/* Edit row modal */}
      {editItem && (
        <EditRowModal
          open={Boolean(editItem)}
          item={editItem}
          onClose={() => setEditItem(null)}
          onRescan={(item, newTag) => {
            const oldTag = String(item.tagno_alpha ?? item.tagno);
            replaceScannedTag(oldTag, newTag);
            setScannedTags(prev => {
              const updated = [...new Set([
                ...prev.filter(t => String(t).toLowerCase() !== oldTag.toLowerCase()),
                newTag,
              ])];
              fetchQuotationData(updated, selectedCustomer?.Customer_id);
              return updated;
            });
          }}
          onDelete={(item) => removeScannedTag(String(item.tagno_alpha ?? item.tagno))}
//            onDelete={(item) => {
//   const tagKey = String(item.tagno_alpha ?? item.tagno);
//   removeScannedTag(tagKey);
// }}
        />
      )}

      {/* Item detail modal */}
      <ItemDetailModal
        open={detailOpen}
        items={quotationData}
        onClose={() => setDetailOpen(false)}
      />

      {/* PDF modal */}
      <PdfNameModal
        visible={showPdfNameModal}
        defaultName={`Quotation_${selectedCustomer?.Customer_name || 'export'}_${Date.now()}.pdf`}
        onClose={() => setShowPdfNameModal(false)}
        onSave={savePDF}
        onShare={sharePDF}
      />

      {/* Toast */}
      <Snackbar
        open={toast.open}
        autoHideDuration={3500}
        onClose={() => setToast(t => ({ ...t, open: false }))}
        message={toast.msg}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ bottom: `${safeAreaBottom + 100}px` }}
      />
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Mode B — Bill Lookup pane
// ─────────────────────────────────────────────────────────────────────────────
function BillLookupPane({ safeAreaBottom, initialBillNo, onInitialConsumed, visible }) {
  const { billData, billLoading, fetchBillData, clearBillData, recentBillNos } = useQuotation();

  const [billInput, setBillInput]   = useState('');
  const [error, setError]           = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const didAutoSearch               = useRef(false);

  const {
    exportBillPDF, exporting,
    showPdfNameModal, setShowPdfNameModal,
    savePDF, sharePDF,
  } = useQuotationPDFExporter();

  // Auto-search when navigated here from a saved bill chip
  useEffect(() => {
    if (initialBillNo && !didAutoSearch.current && visible) {
      didAutoSearch.current = true;
      setBillInput(initialBillNo);
      setError('');
      fetchBillData(initialBillNo).catch(() =>
        setError(`Bill "${initialBillNo}" not found`)
      );
      if (onInitialConsumed) onInitialConsumed();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBillNo, visible]);

  // Reset guard when a new bill no arrives
  useEffect(() => {
    if (initialBillNo) didAutoSearch.current = false;
  }, [initialBillNo]);

  const handleSearch = async () => {
    if (!billInput.trim()) return;
    setError('');
    try {
      await fetchBillData(billInput.trim());
    } catch {
      setError(`Bill "${billInput.trim()}" not found`);
    }
  };

  // ── Clear ALL Bill Lookup state ───────────────────────────────────────────
  // clearBillData() resets billData in context.
  // We also reset local: billInput, error.
  const handleClear = () => {
    clearBillData();
    setBillInput('');
    setError('');
  };

  const quickLoad = (billno) => {
    setBillInput(billno);
    setError('');
    fetchBillData(billno).catch(() => setError(`Bill "${billno}" not found`));
  };

  const defaultPdfName = billData
    ? `Bill_${billData.header?.billno || 'export'}_${billData.header?.name || ''}.pdf`
    : 'bill.pdf';

  // Normalise bill items into the same shape as quotationData for ItemDetailModal
  const detailItems = (billData?.items || []).map(item => ({
    tagno:           item.tagno,
    tagno_alpha:     item.tagno_alpha,
    itemtype_name:   item.item_name,
    designName:      item.design_name,
    sortcode:        item.item_code,
    s_size_len:      '',
    pcs:             item.pcs,
    gross_orig:      item.gross,
    gross:           item.gross,
    netwt:           item.gross,
    wasteperc:       item.wasteperc,
    wastage:         item.wastage,
    puritytype_name: String(item.purity || ''),
    mcpg:            item.mcpg,
    mctype:          item.mctype,
    rate:            item.rate,
    makingcharge:    item.makingcharge,
    b_wt:            item.beeds,
    totamount:       parseFloat(item.makingcharge || 0) +
                       parseFloat(item.gross || 0) * parseFloat(item.rate || 0),
  }));

  const hasAnything = !!billData || !!billInput.trim() || !!error;

  return (
    <Box sx={{ display: visible ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0 }}>

      <Box sx={{
        flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch',
        px: 1.5, py: 1.5, pb: `${safeAreaBottom + 90}px`,
      }}>

        {/* Bill number input */}
        <Box sx={{ bgcolor: 'white', borderRadius: 2, p: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <Typography sx={{ fontSize: 11, fontWeight: 700, color: THEME, mb: 1, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Bill Number
          </Typography>
          <SearchBar
            value={billInput}
            onChange={(e) => setBillInput(e.target.value.toUpperCase())}
            onSearch={handleSearch}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Enter bill number (e.g. Q518)…"
            loading={billLoading}
            uppercase
          />
        </Box>

        {/* Recent bills quick access (only when no result loaded) */}
        {recentBillNos?.length > 0 && !billData && (
          <Box sx={{ bgcolor: 'white', borderRadius: 2, p: 1.5, mt: 1.5, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
              <AccessTimeIcon sx={{ fontSize: 14, color: THEME }} />
              <Typography sx={{ fontSize: 11, fontWeight: 700, color: THEME, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Quick Access
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {recentBillNos.map((entry) => (
                <Chip
                  key={entry.billno}
                  label={entry.billno}
                  size="small"
                  onClick={() => quickLoad(entry.billno)}
                  sx={{
                    bgcolor: THEME_LIGHT, color: THEME, fontWeight: 700, fontSize: '0.75rem',
                    height: 28, border: `1.5px solid ${THEME}33`, cursor: 'pointer',
                    '&:hover': { bgcolor: '#c8e6d8' }, '&:active': { transform: 'scale(0.96)' },
                    transition: 'all 0.15s',
                  }}
                />
              ))}
            </Box>
          </Box>
        )}

        {/* Error */}
        {error && (
          <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2, fontSize: '0.78rem' }}>{error}</Alert>
        )}

        {/* Bill table + View Details */}
        {billData && (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.5, mb: 0.75 }}>
              <Button
                size="small"
                startIcon={<InfoOutlinedIcon sx={{ fontSize: 15 }} />}
                onClick={() => setDetailOpen(true)}
                sx={{
                  color: THEME, bgcolor: THEME_LIGHT,
                  border: `1px solid ${THEME}44`, borderRadius: '20px',
                  textTransform: 'none', fontSize: '0.75rem', fontWeight: 600,
                  py: 0.4, px: 1.5,
                  '&:hover': { bgcolor: '#c8e6d8' },
                }}
              >
                View Details
              </Button>
            </Box>
            <BillLookupTable billData={billData} />
          </Box>
        )}
      </Box>

      {/* ── Bottom bar (no scanner FAB) ── */}
      <BottomBar
        safeAreaBottom={safeAreaBottom}
        scannerHidden
        leftAction={{
          label: 'Clear', icon: <DeleteSweepIcon />,
          onClick: handleClear,
          disabled: !hasAnything,
          color: 'warning', variant: 'outlined',
        }}
        rightAction={{
          label: exporting ? 'Generating…' : 'Export PDF',
          icon:  exporting ? <CircularProgress size={14} color="inherit" /> : <PictureAsPdfIcon />,
          onClick: () => exportBillPDF(billData),
          disabled: !billData || exporting,
          variant: 'contained',
        }}
      />

      {/* Item detail modal */}
      <ItemDetailModal
        open={detailOpen}
        items={detailItems}
        onClose={() => setDetailOpen(false)}
      />

      {/* PDF modal */}
      <PdfNameModal
        visible={showPdfNameModal}
        defaultName={defaultPdfName}
        onClose={() => setShowPdfNameModal(false)}
        onSave={savePDF}
        onShare={sharePDF}
      />
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared BottomBar
// ─────────────────────────────────────────────────────────────────────────────
function BottomBar({
  safeAreaBottom = 0,
  onScannerOpen,
  scannerDisabled = false,
  scannerHidden   = false,
  leftAction,
  rightAction,
}) {
  return (
    <Box sx={{ position: 'relative', flexShrink: 0, pb:safeAreaBottom }}>
      <svg width="100%" height="75" viewBox="0 0 375 75" preserveAspectRatio="none">
        <defs>
          <filter id="bbar-shadow" x="-10%" y="-50%" width="120%" height="200%">
            <feDropShadow dx="0" dy="-3" stdDeviation="4" floodColor="rgba(0,0,0,0.14)" />
          </filter>
        </defs>
        {scannerHidden ? (
          <rect x="0" y="12" width="375" height="63" fill="#ffffff" filter="url(#bbar-shadow)" />
        ) : (
          <path
            d="M0,12 L132,12 Q150,12 154,35 Q162,60 187.5,60 Q213,60 221,35 Q225,12 243,12 L375,12 L375,75 L0,75 Z"
            fill="#ffffff"
            filter="url(#bbar-shadow)"
          />
        )}
      </svg>

      <Box sx={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        px: 2.5,paddingBottom:safeAreaBottom
      }}>
        <Button
          variant={leftAction.variant}
          color={leftAction.color}
          onClick={leftAction.onClick}
          disabled={leftAction.disabled}
          size="small"
          sx={{
            flex: 1, borderRadius: 2, fontWeight: 600, fontSize: '0.75rem',
            textTransform: 'none', py: 0.8, px: 0,
            mr: scannerHidden ? 1 : 1.5, minHeight: 36,
          }}
        >
          {leftAction.icon}
          <Box component="span" sx={{ ml: 0.5 }}>{leftAction.label}</Box>
        </Button>

        {!scannerHidden && <Box sx={{ width: 70, flexShrink: 0 }} />}

        <Button
          variant={rightAction.variant}
          onClick={rightAction.onClick}
          disabled={rightAction.disabled}
          size="small"
          sx={{
            flex: 1, borderRadius: 2, fontWeight: 600, fontSize: '0.75rem',
            textTransform: 'none', py: 1, px: 0,
            ml: scannerHidden ? 1 : 1.5, minHeight: 36,
            bgcolor:         rightAction.variant === 'contained' ? THEME      : undefined,
            color:           rightAction.variant === 'contained' ? 'white'    : undefined,
            '&:hover':       rightAction.variant === 'contained' ? { bgcolor: THEME_DARK } : undefined,
            '&.Mui-disabled': rightAction.variant === 'contained'
              ? { bgcolor: '#a5c8b8 !important', color: 'white !important' }
              : undefined,
          }}
        >
          {rightAction.icon}
          <Box component="span" sx={{ ml: 0.5 }}>{rightAction.label}</Box>
        </Button>
      </Box>

      {/* Scanner FAB */}
      {!scannerHidden && (
        <Box sx={{ position: 'absolute', top: -7, left: '50%', transform: 'translateX(-50%)' }}>
          <IconButton
            onClick={onScannerOpen}
            disabled={scannerDisabled}
            sx={{
              width: 62, height: 62, borderRadius: '50%',
              bgcolor: scannerDisabled ? 'grey.300' : THEME,
              color:   scannerDisabled ? 'grey.500' : '#fff',
              border: '3px solid #fff',
              boxShadow: '0 4px 14px rgba(0,0,0,0.22)',
              transition: 'all 0.2s',
              '&:hover': { bgcolor: scannerDisabled ? 'grey.400' : THEME_DARK },
              '&.Mui-disabled': { bgcolor: 'grey.200', color: 'grey.400', boxShadow: '0 2px 6px rgba(0,0,0,0.08)' },
            }}
          >
            <QrCodeScannerIcon sx={{ fontSize: 26 }} />
          </IconButton>
        </Box>
      )}
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// QuotationInner — header + tabs + both panes always mounted
// ─────────────────────────────────────────────────────────────────────────────
function QuotationInner() {
  const [mode, setMode]                   = useState(0);   // 0 = New, 1 = Lookup
  const [pendingBillNo, setPendingBillNo] = useState('');  // auto-load in Lookup
   const [showScanner, setShowScanner] = useState(false);
  const safeAreaTop                       = useSafeAreaTop();
  const safeAreaBottom                    = useSafeAreaBottom();
  const navigate                          = useNavigate();
const onScanDone = useRef(null);
  const handleViewBill = (billNo) => {
    setPendingBillNo(billNo);
    setMode(1);
  };
  return (
<>
{showScanner && (
  <QRScanner
    onDone={(tags) => {
      setShowScanner(false);
      if (tags.length > 0 && onScanDone.current) onScanDone.current(tags);
    }}
    existingTags={[]}
  />
)}

    <Box sx={{
      display:showScanner ? 'none' : 'flex', flexDirection: 'column',
      height: '100dvh',
      bgcolor: '#f0f4f2',
      overflow: 'hidden',
    }}>

      {/* ── Top bar — theme green ── */}
      <Box sx={{
        display: 'flex', alignItems: 'center',
        px: 1, py: 0.75,
        bgcolor: THEME,
        pt: safeAreaTop,
        boxShadow: `0 4px 12px ${THEME}44`,
        flexShrink: 0, zIndex: 100,
      }}>
        <IconButton onClick={() => navigate(-1)} size="medium" sx={{ color: 'white', p: 0.75 }}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h6" fontWeight={700} sx={{
          flex: 1, textAlign: 'center', fontSize: '1.05rem',
          color: 'white', letterSpacing: '0.3px',
        }}>
          Estimate / Quotation
        </Typography>
        <Box sx={{ width: 40 }} />
      </Box>

      {/* ── Tabs — white background as requested ── */}
      <Box sx={{ bgcolor: 'white', flexShrink: 0, borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <Tabs
          value={mode}
          onChange={(_, v) => setMode(v)}
          variant="fullWidth"
          sx={{
            minHeight: 44,
            '& .MuiTab-root': {
              minHeight: 44, fontSize: '0.8rem', fontWeight: 600,
              textTransform: 'none', color: 'text.secondary',
              '&.Mui-selected': { color: THEME },
            },
            '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0', bgcolor: THEME },
          }}
        >
          <Tab icon={<AddCircleOutlineIcon sx={{ fontSize: 15 }} />} iconPosition="start" label="New Quotation" />
          <Tab icon={<ReceiptLongIcon      sx={{ fontSize: 15 }} />} iconPosition="start" label="Bill Lookup"   />
        </Tabs>
      </Box>

      {/* ── Both panes always mounted; visibility toggled via display:none ── */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
        <NewQuotationPane
          safeAreaBottom={safeAreaBottom}
          onViewBill={handleViewBill}
          visible={mode === 0}
          onScanDoneRef={onScanDone}
  setShowScanner={setShowScanner}
        />
        <BillLookupPane
          safeAreaBottom={safeAreaBottom}
          initialBillNo={pendingBillNo}
          onInitialConsumed={() => setPendingBillNo('')}
          visible={mode === 1}
        />
      </Box>
    </Box>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
export default function QuotationModule() {
  return (
    <QuotationProvider>
      <QuotationInner />
    </QuotationProvider>
  );
}