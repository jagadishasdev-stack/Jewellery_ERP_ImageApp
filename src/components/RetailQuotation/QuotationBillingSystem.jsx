/**
 * QuotationBillingSystem.jsx  (NEW)
 *
 * Main screen — New Quotation flow:
 *  1. Scan / type tag → fetches data → adds row to table (no input fields shown)
 *  2. "View Details" button above table → opens EditItemDrawer (bottom drawer)
 *     - Tag chips to switch items
 *     - All editable input fields + same calculations
 *  3. Each table row has Edit + Delete buttons
 *  4. Stone details button per row if beedsdetails exist
 *  5. Adjustment section below table
 *  6. Bill summary + "Save & Print" button
 *
 * GST mode toggled by tapping title (same as old code).
 * Company settings / printer — passed through to BillPreviewScreen.
 */

import { useEffect, useState } from 'react';
import {
  Box, Typography, IconButton, TextField, Button,
  CircularProgress, Snackbar, Alert, InputAdornment,
  Card, CardContent,Tabs,Tab 
} from '@mui/material';
import ArrowBackIcon        from '@mui/icons-material/ArrowBack';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SearchIcon           from '@mui/icons-material/Search';
import QrCodeScannerIcon    from '@mui/icons-material/QrCodeScanner';
import InfoOutlinedIcon     from '@mui/icons-material/InfoOutlined';
import SaveIcon             from '@mui/icons-material/Save';
import DeleteSweepIcon      from '@mui/icons-material/DeleteSweep';
import { useNavigate, useLocation } from 'react-router-dom';

import { QuotationBillingProvider, useQuotationBilling } from './context/QuotationBillingContext';
import CustomerSection   from './components/Customersection';
import ItemTable         from './components/ItemTable';
import EditItemDrawer    from './components/EditItemDrawer';
import AdjustmentDrawer  from './components/Adjustmentdrawer';
import AdjustmentSummary from './components/Adjustmentsummary';
import SettingsDrawer    from './components/SettingsDrawer';
import QRScannerDialog   from '../QRScannerDialog'; // adjust path
import QRScanner from '../../components/quotation/QRScanner';
import CustomerSelect from './components/CustomerSelect';
import { useSafeAreaTop }    from '../../utils/safeArea';
import { useSafeAreaBottom } from '../../utils/safeArea';
import BillLookupPane from './components/BillLookupPane';
import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
const THEME      = '#07543a';
const THEME_DARK = '#055a2e';
const THEME_LIGHT= '#e8f5ee';

// ─────────────────────────────────────────────────────────────────────────────
// Inner component (inside Provider)
// ─────────────────────────────────────────────────────────────────────────────
function QuotationInner() {
  const navigate       = useNavigate();
  const location       = useLocation();
  const safeAreaTop    = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();

  const {
    cart, gstMode, setGstMode,
    tagNo, setTagNo,
    loading,
    fetchItemByTag, mapApiItemToForm,
    addToCart,
    resetAll,
    saveBill, fetchBillByNo,
    snackbar, closeSnackbar, showSnackbar,
    setAdjustDrawerOpen,
    loadPreferences,
    calcItemTotal,
    getCartTotals,
    fieldConfig,
  } = useQuotationBilling();
const [showTagSearch, setShowTagSearch] = useState(false);
  const [settingsOpen,  setSettingsOpen]  = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editItemId,    setEditItemId]    = useState(null);
  const [scannerOpen,   setScannerOpen]   = useState(false);
  const [saving,        setSaving]        = useState(false);
const [activeTab, setActiveTab] = useState(0);
const [isSafeArea, setIsSafeArea] = useState(true);
  // Load preferences on mount
  useEffect(() => { loadPreferences(); }, []);

  // Pre-populate from navigation state (when coming from stock screen)
  useEffect(() => {
    const state = location.state;
    if (state?.tagno && state?.initialData) {
      const item = state.initialData?.message?.[0] || {};
      // Will be handled by scan below
    }
  }, []);

  // ── Scan / search ──────────────────────────────────────────────────────
  // const handleFetch = async (tag) => {
  //   const t = (tag || tagNo).trim();
  //   if (!t) return;

  //   // Prevent duplicate
  //   if (cart.some(i => String(i.tagNo).toString().toLowerCase() === t.toString().toLowerCase())) {
  //     showSnackbar(`Tag ${t} already added`, 'warning');
  //     setTagNo('');
  //     return;
  //   }

  //   const apiItem = await fetchItemByTag(t);
  //   if (!apiItem) { setTagNo(''); return; }

  //   const formItem = mapApiItemToForm(apiItem);

  //   // Inline total calculation (same formula as calcItemTotal)
  //   const net     = parseFloat(formItem.netWt)     || 0;
  //   const va      = parseFloat(formItem.vaInGms)   || 0;
  //   const rate    = parseFloat(formItem.rate)       || 0;
  //   const mc      = parseFloat(formItem.mcAmount)  || 0;
  //   const stone   = parseFloat(formItem.stoneCharge)|| 0;
  //   const hm      = parseFloat(formItem.hmCharges) || 0;
  //   const total   = (net + va) * rate + mc + stone + hm;

  //   addToCart(formItem, total);
  //   showSnackbar(`Tag ${t} added`, 'success');
  //   setTagNo('');
  // };
const shouldUseSafeArea = async () => {
  if (Capacitor.getPlatform() !== 'android') {
    return true;
  }

  const info = await Device.getInfo();
  const version = Number(info.osVersion);
// alert(JSON.stringify(info, null, 2));
  return version > 14;
};



useEffect(() => {
  const checkSafeArea = async () => {
    const result = await shouldUseSafeArea();
    setIsSafeArea(result);
  };

  checkSafeArea();
}, []);

  const handleFetch = async (rawInput) => {
  const input = (rawInput || tagNo).trim();
  if (!input) return;

  // Split by comma or space — supports multiple tags
  const tags = input.split(/[\s,]+/).filter(Boolean);

  // Filter out already-in-cart tags
  const existingKeys = new Set(cart.map(i => String(i.tagNo).toLowerCase()));
  const newTags = tags.filter(t => {
    if (existingKeys.has(t.toLowerCase())) {
      showSnackbar(`Tag ${t} already added`, 'warning');
      return false;
    }
    return true;
  });

  if (!newTags.length) { setTagNo(''); return; }

  const apiItems = await fetchItemByTag(newTags);
  if (!apiItems.length) { setTagNo(''); return; }

  let addedCount = 0;
  let soldCount  = 0;

  apiItems.forEach(apiItem => {
    if (apiItem.flag === 'S') {
      soldCount++;
      showSnackbar(`Tag ${apiItem.tagno_alpha || apiItem.tagno} already sold`, 'error');
      return;
    }

    const formItem = mapApiItemToForm(apiItem);
    const net   = parseFloat(formItem.netWt)      || 0;
    const va    = parseFloat(formItem.vaInGms)    || 0;
    const rate  = parseFloat(formItem.rate)        || 0;
    const mc    = parseFloat(formItem.mcAmount)   || 0;
    const stone = parseFloat(formItem.stoneCharge) || 0;
    const hm    = parseFloat(formItem.hmCharges)  || 0;
    const total = (net + va) * rate + mc + stone + hm;

    addToCart(formItem, total);
    addedCount++;
  });

  if (addedCount > 0) showSnackbar(`${addedCount} item(s) added`, 'success');
  setTagNo('');
};
  const handleScanSuccess = (decodedText) => {
    setScannerOpen(false);
    setTagNo(decodedText);
    handleFetch(decodedText);
  };

  // ── Edit ───────────────────────────────────────────────────────────────
  const handleEditItem = (item) => {
    setEditItemId(item.id);
    setEditDrawerOpen(true);
  };

  const handleViewDetails = () => {
    if (!cart.length) return;
    setEditItemId(cart[0].id);
    setEditDrawerOpen(true);
  };

  // ── Save & Print ───────────────────────────────────────────────────────
  const handleSaveAndPrint = async () => {
    if (!cart.length) { showSnackbar('No items in cart', 'warning'); return; }
    setSaving(true);
    try {
      const billno  = await saveBill();
      const billData = await fetchBillByNo(billno);
      showSnackbar(`Saved! Bill No: ${billno}`, 'success');
      setTimeout(() => {
        navigate('/bill-preview', {
          state: { billno, billData, cart, gstMode },
        });
      }, 600);
    } catch (err) {
      showSnackbar(`Save failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const { subtotal, netAmount } = getCartTotals();

  return (
     <>
    {scannerOpen && (
  <QRScanner
    onDone={(tags) => {
      setScannerOpen(false);
      if (tags.length > 0) handleFetch(tags.join(' '));
    }}
    existingTags={cart.map(i => i.tagNo)}
  />
)}
 {/* {scannerOpen && (
      <QRScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
        fullScreen  // if your QRScannerDialog supports this
      />
    )} */}
    {!scannerOpen && (<Box sx={{
      display: 'flex', flexDirection: 'column',
      height: '100dvh', bgcolor: '#f0f4f2', overflow: 'hidden',
    }}>
      {/* ── Header ── */}
      <Box sx={{
        display: 'flex', alignItems: 'center',
        px: 1, py: 0.75,
        bgcolor: THEME,
         pt: isSafeArea?safeAreaTop:0,
        flexShrink: 0, zIndex: 10,
      }}>
        <IconButton onClick={() => navigate(-1)} size="medium" sx={{ color: 'white', p: 0.75 }}>
          <ArrowBackIcon />
        </IconButton>
        <Typography
          variant="h6" fontWeight={700}
          sx={{
            flex: 1, textAlign: 'center', fontSize: '1.05rem',
            color: 'white', letterSpacing: '0.3px', cursor: 'pointer', userSelect: 'none',
          }}
          onClick={() => setGstMode(prev => prev === 'with' ? 'without' : 'with')}
        >
          {gstMode === 'with' ? 'Quotation Billing' : 'Quotation Billing 2'}
        </Typography>
        <IconButton onClick={() => setSettingsOpen(true)} sx={{ color: 'white' }}>
          <SettingsOutlinedIcon
            sx={{
              transform:  settingsOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: '0.3s ease',
            }}
          />
        </IconButton>
      </Box>
<Box sx={{ bgcolor: 'white', flexShrink: 0, borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
  <Tabs
    value={activeTab}
    onChange={(_, v) => setActiveTab(v)}
    variant="fullWidth"
    sx={{
      minHeight: 44,
      '& .MuiTab-root': { minHeight: 44, fontSize: '0.8rem', fontWeight: 600, textTransform: 'none', '&.Mui-selected': { color: THEME } },
      '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0', bgcolor: THEME },
    }}
  >
    <Tab label="New Quotation" />
    <Tab label="Bill Lookup" />
  </Tabs>
</Box>
      {/* ── Scrollable content ── */}
   {activeTab === 0 &&(   <Box sx={{
        flex: 1, overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        px: 1.5, py: 1.5,
        pb: isSafeArea?safeAreaBottom:0,
      }}>

        {/* Customer section */}
        {/* <Card sx={{ mb: 1.5, borderRadius: 2,overflow:"unset" }}>
          <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
            <CustomerSelect/>

            
            <TextField
              type="search"
              inputMode="search"
              placeholder="Search Tag No..."
              variant="outlined"
              value={tagNo}
              onChange={e => setTagNo(e.target.value)}
              disabled={loading}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); handleFetch(); }
              }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <IconButton
                        onClick={() => handleFetch()}
                        edge="start" size="small"
                        disabled={loading}
                        sx={{ color: THEME }}
                      >
                        {loading
                          ? <CircularProgress size={20} />
                          : <SearchIcon />
                        }
                      </IconButton>
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setScannerOpen(true)}
                        edge="end" size="small"
                        disabled={loading}
                        sx={{
                          bgcolor: 'rgba(7,84,58,0.1)', color: '#0abb5dff',
                          '&:hover': { bgcolor: 'rgba(7,84,58,0.18)' },
                          padding: '14px', marginRight: '-10px',
                        }}
                      >
                        <QrCodeScannerIcon />
                      </IconButton>
                    </InputAdornment>
                  ),
                  sx: {
                    borderRadius: 8,
                    backgroundColor: '#fafbfbff',
                    boxShadow: 3,
                  },
                },
                htmlInput: { enterKeyHint: 'search', inputMode: 'search' },
              }}
              fullWidth
              sx={{ mt: 1 }}
            />
          </CardContent>
        </Card> */}

        <Card sx={{ mb: 1.5, borderRadius: 2,overflow:"unset"}}>
  <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>

    {/* Customer dropdown + search icon in same row */}
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <CustomerSelect />
      </Box>
      <IconButton
        onClick={() => setShowTagSearch(prev => !prev)}
        sx={{
          flexShrink: 0,
          bgcolor: showTagSearch ? THEME : THEME_LIGHT,
          color:   showTagSearch ? 'white' : THEME,
          border: `1.5px solid ${THEME}44`,
          width: 44, height: 44,
          '&:hover': { bgcolor: showTagSearch ? THEME_DARK : '#c8e6d8' },
        }}
      >
        <SearchIcon />
      </IconButton>
    </Box>

    {/* Tag search — only when toggled open */}
    {showTagSearch && (
      <TextField
        type="search"
        inputMode="search"
        placeholder="Search Tag No..."
        variant="outlined"
        value={tagNo}
        onChange={e => setTagNo(e.target.value)}
        disabled={loading}
        autoFocus
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); handleFetch(); }
        }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <IconButton
                  onClick={() => handleFetch()}
                  edge="start" size="small"
                  disabled={loading}
                  sx={{ color: THEME }}
                >
                  {loading ? <CircularProgress size={20} /> : <SearchIcon />}
                </IconButton>
              </InputAdornment>
            ),
            sx: {
              borderRadius: 8,
              backgroundColor: '#fafbfbff',
              boxShadow: 3,
              height:"45px"
            },
          },
          htmlInput: { enterKeyHint: 'search', inputMode: 'search' },
        }}
        fullWidth
        sx={{ mt: 1 }}
      />
    )}
  </CardContent>
</Card>

        {/* Item table + View Details */}
        {cart.length > 0 && (
          <Card sx={{ mb: 1.5, borderRadius: 2 }}>
            <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
              {/* Header row */}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.88rem', color: 'text.primary' }}>
                  Items ({cart.length})
                </Typography>
                <Button
                  size="small"
                  startIcon={<InfoOutlinedIcon sx={{ fontSize: 14 }} />}
                  onClick={handleViewDetails}
                  sx={{
                    color: THEME, bgcolor: THEME_LIGHT,
                    border: `1px solid ${THEME}44`, borderRadius: '20px',
                    textTransform: 'none', fontSize: '0.72rem', fontWeight: 600,
                    py: 0.4, px: 1.25,
                    '&:hover': { bgcolor: '#c8e6d8' },
                  }}
                >
                  View Details
                </Button>
              </Box>

              {/* The table */}
              <ItemTable onEdit={handleEditItem} />
            </CardContent>
          </Card>
        )}

        {/* Adjustment section */}
        {cart.length > 0 && (
          <Card sx={{ mb: 1.5, borderRadius: 2 }}>
            <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
              <AdjustmentSummary />
            </CardContent>
          </Card>
        )}

      </Box>
)}

{activeTab === 1 && <BillLookupPane onEditLoaded={() => setActiveTab(0)} />}
      {/* ── Bottom bar ── */}
      <BottomBar
        safeAreaBottom={isSafeArea?safeAreaBottom:0}
        onScan={() => setScannerOpen(true)}
        onClear={resetAll}
        onSave={handleSaveAndPrint}
        hasItems={cart.length > 0}
        saving={saving}
        netAmount={netAmount}
      />

      {/* Drawers & Dialogs */}
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <AdjustmentDrawer />
      <EditItemDrawer
        open={editDrawerOpen}
        initialItemId={editItemId}
        onClose={() => { setEditDrawerOpen(false); setEditItemId(null); }}
      />
      {/* <QRScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      /> */}

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={closeSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ bottom:"120px" }}
      >
        <Alert
          onClose={closeSnackbar}
          severity={snackbar.severity}
          sx={{ width: '100%', boxShadow: 3 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>)}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BottomBar with curved scanner FAB (same SVG as QuotationModule reference)
// ─────────────────────────────────────────────────────────────────────────────
function BottomBar({ safeAreaBottom, onScan, onClear, onSave, hasItems, saving, netAmount }) {
  return (
    <Box sx={{ position: 'relative', flexShrink: 0, pb:safeAreaBottom }}>
      <svg width="100%" height="75" viewBox="0 0 375 75" preserveAspectRatio="none">
        <defs>
          <filter id="bbar-shadow2" x="-10%" y="-50%" width="120%" height="200%">
            <feDropShadow dx="0" dy="-3" stdDeviation="4" floodColor="rgba(0,0,0,0.14)" />
          </filter>
        </defs>
        <path
          d="M0,12 L132,12 Q150,12 154,35 Q162,60 187.5,60 Q213,60 221,35 Q225,12 243,12 L375,12 L375,75 L0,75 Z"
          fill="#ffffff"
          filter="url(#bbar-shadow2)"
        />
      </svg>

      <Box sx={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        px: 2.5, paddingBottom: safeAreaBottom,
      }}>
        {/* Clear */}
        <Button
          variant="outlined" color="warning"
          startIcon={<DeleteSweepIcon />}
          onClick={onClear}
          disabled={!hasItems}
          size="small"
          sx={{
            flex: 1, borderRadius: 2, fontWeight: 600, fontSize: '0.75rem',
            textTransform: 'none', py: 0.8, mr: 1.5, minHeight: 36, maxWidth:"180px", 
          }}
        >
          Clear
        </Button>

        {/* Spacer for FAB */}
        <Box sx={{ width: 70, flexShrink: 0 }} />

        {/* Save & Print */}
        <Button
          variant="contained"
          startIcon={saving ? <CircularProgress size={14} color="inherit" /> : ""}
          onClick={onSave}
          disabled={!hasItems || saving}
          size="small"
          sx={{
            flex: 1, borderRadius: 2, fontWeight: 600, fontSize: '0.72rem',
            textTransform: 'none', py: 1, ml: 1.5, minHeight: 36, maxWidth:"180px",
            bgcolor: THEME, color: 'white',
            '&:hover': { bgcolor: THEME_DARK },
            '&.Mui-disabled': { bgcolor: '#a5c8b8 !important', color: 'white !important' },
          }}
        >
          {saving ? 'Saving...':'Save & Print'}
        </Button>
      </Box>

      {/* Scanner FAB */}
      <Box sx={{ position: 'absolute', top: -7, left: '50%', transform: 'translateX(-50%)' }}>
        <IconButton
          onClick={onScan}
          sx={{
            width: 62, height: 62, borderRadius: '50%',
            bgcolor: THEME, color: '#fff',
            border: '3px solid #fff',
            boxShadow: '0 4px 14px rgba(0,0,0,0.22)',
            transition: 'all 0.2s',
            '&:hover': { bgcolor: THEME_DARK },
          }}
        >
          <QrCodeScannerIcon sx={{ fontSize: 26 }} />
        </IconButton>
      </Box>
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Export wrapped in Provider
// ─────────────────────────────────────────────────────────────────────────────
export default function QuotationBillingSystem() {
  return (
    <QuotationBillingProvider>
      <QuotationInner />
    </QuotationBillingProvider>
  );
}