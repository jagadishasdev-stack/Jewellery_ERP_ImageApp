/**
 * BillPreviewScreen.jsx
 *
 * New screen shown after Save & Print.
 * Two tabs:
 *   Tab 0 — Print Preview  : wraps the existing PrintPreviewComponent
 *   Tab 1 — Bill Lookup    : search any bill no, show summary, PDF button
 *
 * Receives via navigation state:
 *   { billno, billData, cart, gstMode }
 */

import { useState, useEffect } from 'react';
import {
  Box, Typography, IconButton, Tabs, Tab,
  TextField, Button, CircularProgress, Alert,
  Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Divider,
} from '@mui/material';
import ArrowBackIcon      from '@mui/icons-material/ArrowBack';
import PrintIcon          from '@mui/icons-material/Print';
import PictureAsPdfIcon   from '@mui/icons-material/PictureAsPdf';
import SearchIcon         from '@mui/icons-material/Search';
import ReceiptLongIcon    from '@mui/icons-material/ReceiptLong';
import PreviewIcon        from '@mui/icons-material/Preview';
import erpApi              from '../../api/erpApi';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSafeAreaTop }    from '../../utils/safeArea';
import { useSafeAreaBottom } from '../../utils/safeArea';

// Import your existing PrintPreviewComponent — adjust path as needed
import PrintPreviewComponent from '../../components/PrintPreviewComponent ';

const THEME       = '#07543a';
const THEME_DARK  = '#055a2e';
const THEME_LIGHT = '#e8f5ee';

// ─────────────────────────────────────────────────────────────────────────────
// Build the printData shape that PrintPreviewComponent expects
// (same shape as original preparePrintData)
//
// billData now comes from GET /api/sales/invoice/:number as { sale, items }
// (tbl_sales_header + tbl_sales_details rows) rather than the old
// { header, items, urd, scheme } shape returned by ?action=get_sale_bill.
// Field access below falls back to the legacy names too, so a billData
// object built elsewhere in the old shape still renders correctly.
// ─────────────────────────────────────────────────────────────────────────────
function buildPrintData(billData, gstMode, cart) {
  const printData = {};
  const items = billData?.items || cart || [];

  items.forEach((item, index) => {
    const key = `item${index + 1}`;
    printData[key] = {
      tagNo:       item.Article_Number || item.tagno_alpha || String(item.tagno || ''),
      itemName:    item.Item_Type_Name || item.item_name   || item.itemtype_name || item.itemName,
      designName:  item.Design_Name    || item.design_name || item.designName || '',
      pcs:         item.Quantity ?? item.pcs,
      purity:      item.Purity_Code    || item.puritytype_name || item.purity,
      grossWt:     item.Gross_Weight   ?? item.gross     ?? item.grossWt,
      netWt:       item.Net_Gold_Weight?? item.netwt     ?? item.netWt,
      rate:        item.Gold_Rate_Per_Gram ?? item.rate,
      vaPercent:   item.wasteperc || item.vaPercent || '',
      vaInGms:     item.Wastage_Amount_Applied ?? item.wastage ?? item.vaInGms,
      mcAmount:    item.Making_Charge_Applied  ?? item.makingcharge ?? item.mcAmount,
      stoneCharge: item.beedsvalue || item.stoneCharge || 0,
      hmCharges:   item.hc || item.hmCharges || 0,
      total:       item.Total_Line_Price ?? item.ivalue ?? item.total,
    };
  });

  const header     = billData?.sale || billData?.header || {};
  const grandtotal = parseFloat(header.Subtotal_Amount ?? header.grandtotal ?? 0);
  const taxamount  = parseFloat(header.GST_Amount ?? header.taxamount ?? 0);
  const billRecv   = parseFloat(header.Net_Payable_Amount ?? header.bill_recv ?? 0);
  const totalCGST  = gstMode === 'with' ? (taxamount / 2).toFixed(2) : '0.00';
  const totalSGST  = gstMode === 'with' ? (taxamount / 2).toFixed(2) : '0.00';

  // Old-gold-exchange / scheme-adjustment breakdown isn't returned by
  // GET /api/sales/invoice/:number (that detail lives in separate tables
  // the invoice endpoint doesn't join) — these stay empty unless billData
  // was built from the legacy shape (e.g. still in navigation state).
  const urdItems = billData?.urd || [];
  const totalUrdValue = urdItems.reduce((s, u) => s + parseFloat(u.ivalue || 0), 0);

  const schemeItems = billData?.scheme || [];
  const totalSchemeValue = schemeItems.reduce((s, sc) =>
    s + parseFloat(sc.recd_amount || sc.ivalue || 0), 0);

  // ── Other adjustments (SR, Order) ──
  const srValue    = (billData?.srItems || []).reduce((s, x) => s + parseFloat(x.ivalue || 0), 0);
  const orderValue = (billData?.order   || []).reduce((s, x) => s + parseFloat(x.ivalue || 0), 0);

  printData.Total = {
    totalItems:        items.length,
    subtotal:          grandtotal.toFixed(2),
    totalCGST,
    totalSGST,
    totalIGST:         '0.00',
    gstTotal:          taxamount.toFixed(2),
    totalDiscount:     (header.Discount_Amount ?? header.totalDiscountBeforeTax ?? '0.00').toString(),
    totalOldMetal:     totalUrdValue > 0 ? totalUrdValue.toFixed(2) : '0',
    totalSchemeValue:  totalSchemeValue > 0 ? totalSchemeValue.toFixed(2) : '0',
    totalSrValue:      srValue > 0 ? srValue.toFixed(2) : '0',
    totalOrderValue:   orderValue > 0 ? orderValue.toFixed(2) : '0',
    netAmount:         billRecv.toFixed(2),       // cash payable = bill_recv / Net_Payable_Amount
    finalAmount:       grandtotal.toFixed(2),     // before adjustments
    gstMode,
    gstType: 'gst@3',
    billno:            header.Invoice_Number || header.billno || '',        // for barcode
  };

  // ── Pass raw arrays for detail tables ──
  printData.urdItems    = urdItems;
  printData.schemeItems = schemeItems;

  return printData;
}

// ─────────────────────────────────────────────────────────────────────────────
// BillSummaryCard — shown in Bill Lookup tab
// ─────────────────────────────────────────────────────────────────────────────
function BillSummaryCard({ billData }) {
  if (!billData) return null;
  const h = billData.sale || billData.header || {};
  const items = billData.items || [];
  // tbl_sales_header has no aggregate "MC" column — sum it from the line items.
  const totalMc = items.reduce((s, i) => s + parseFloat(i.Making_Charge_Applied ?? i.makingcharge ?? 0), 0);

  const rows = [
    { label: 'Bill No',    value: h.Invoice_Number || h.billno },
    { label: 'Date',       value: h.Sale_Date ? new Date(h.Sale_Date).toLocaleDateString('en-IN') : h.billdate },
    { label: 'Grand Total',value: `₹${parseFloat(h.Net_Payable_Amount ?? h.grandtotal ?? 0).toFixed(2)}` },
    { label: 'Tax',        value: `₹${parseFloat(h.GST_Amount ?? h.taxamount ?? 0).toFixed(2)}` },
    { label: 'Gross Wt',   value: `${parseFloat(h.Total_Gross_Weight ?? h.gross_wt ?? 0).toFixed(3)} g` },
    { label: 'MC',         value: `₹${totalMc.toFixed(2)}` },
    { label: 'Status',     value: h.Payment_Status || (billData.is_billed ? 'Billed' : 'Quotation') },
  ];

  return (
    <Box sx={{
      bgcolor: 'white', borderRadius: 2, p: 1.5, mb: 1.5,
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
    }}>
      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: THEME, mb: 1, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        Bill Header
      </Typography>
      {rows.map(r => r.value != null && (
        <Box key={r.label} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.3 }}>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{r.label}</Typography>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 600 }}>{r.value}</Typography>
        </Box>
      ))}
    </Box>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BillItemsTable — compact items table for lookup tab
// ─────────────────────────────────────────────────────────────────────────────
function BillItemsTable({ items }) {
  const cellSx   = { fontSize: '0.68rem', px: 0.75, py: 0.5, whiteSpace: 'nowrap' };
  const headerSx = { ...cellSx, fontWeight: 700, color: 'white', bgcolor: THEME };

  return (
    <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: 1, overflowX: 'auto', mb: 1.5 }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {['#', 'Tag', 'Item', 'Design', 'Pcs', 'Gross', 'Rate', 'MC', 'Amount'].map(h => (
              <TableCell key={h} sx={{ ...headerSx, minWidth: 44 }}>{h}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((item, idx) => (
            <TableRow key={idx} sx={{ bgcolor: idx % 2 === 0 ? 'white' : '#f7faf8' }}>
              <TableCell sx={cellSx}>{idx + 1}</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 600, color: THEME }}>
                {item.Article_Number || item.tagno_alpha || item.tagno}
              </TableCell>
              <TableCell sx={cellSx}>{item.Item_Type_Name || item.item_name  || '—'}</TableCell>
              <TableCell sx={cellSx}>{item.Design_Name    || item.design_name || '—'}</TableCell>
              <TableCell sx={cellSx}>{item.Quantity ?? item.pcs}</TableCell>
              <TableCell sx={cellSx}>{parseFloat(item.Gross_Weight ?? item.gross ?? 0).toFixed(3)}</TableCell>
              <TableCell sx={cellSx}>{parseFloat(item.Gold_Rate_Per_Gram ?? item.rate ?? 0).toFixed(2)}</TableCell>
              <TableCell sx={cellSx}>{parseFloat(item.Making_Charge_Applied ?? item.makingcharge ?? 0).toFixed(2)}</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700, color: THEME }}>
                ₹{parseFloat(item.Total_Line_Price ?? item.ivalue ?? 0).toFixed(2)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────────────────────────────────────
export default function BillPreviewScreen() {
  const navigate       = useNavigate();
  const location       = useLocation();
  const safeAreaTop    = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();

  const {
    billno:    navBillno,
    billData:  navBillData,
    cart:      navCart,
    gstMode:   navGstMode,
  } = location.state || {};

  const [tab,          setTab]          = useState(0);
  const [billInput,    setBillInput]    = useState(navBillno || '');
  const [billData,     setBillData]     = useState(navBillData || null);
  const [lookupLoading,setLookupLoading]= useState(false);
  const [lookupError,  setLookupError]  = useState('');
  const [gstMode,      setGstMode]      = useState(navGstMode || 'with');

  // Build printData from bill
  const printData = billData
    ? buildPrintData(billData, gstMode, navCart)
    : null;

  // Default fieldConfig for PrintPreviewComponent
  const fieldConfig = {
    tagNo:      { billing: true, print: true },
    itemName:   { billing: true, print: true },
    designName: { billing: true, print: true },
    pcs:        { billing: true, print: true },
    purity:     { billing: true, print: true },
    grossWt:    { billing: true, print: true },
    netWt:      { billing: true, print: true },
    rate:       { billing: true, print: true },
    vaPercent:  { billing: true, print: true },
    vaInGms:    { billing: true, print: true },
    mcAmount:   { billing: true, print: true },
    stoneCharge:{ billing: true, print: true },
    hmCharges:  { billing: false, print: false },
  };

  const handleLookup = async () => {
    if (!billInput.trim()) return;
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await erpApi.get(`/sales/invoice/${encodeURIComponent(billInput.trim())}`);
      if (res.data?.success) {
        setBillData(res.data.data);
      } else {
        setLookupError(`Bill "${billInput.trim()}" not found`);
        setBillData(null);
      }
    } catch (err) {
      setLookupError(
        err.response?.status === 404
          ? `Bill "${billInput.trim()}" not found`
          : 'Error fetching bill. Please try again.'
      );
      setBillData(null);
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <Box sx={{
      display: 'flex', flexDirection: 'column',
      height: '100dvh', bgcolor: '#f0f4f2', overflow: 'hidden',
    }}>

      {/* Header */}
      <Box sx={{
        display: 'flex', alignItems: 'center',
        px: 1, py: 0.75, bgcolor: THEME,
        pt: safeAreaTop,
        flexShrink: 0,
      }}>
        <IconButton onClick={() => navigate(-1)} size="medium" sx={{ color: 'white', p: 0.75 }}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h6" fontWeight={700} sx={{
          flex: 1, textAlign: 'center', fontSize: '1.05rem',
          color: 'white', letterSpacing: '0.3px',
        }}>
          {navBillno ? `Bill ${navBillno}` : 'Bill Preview'}
        </Typography>
        <Box sx={{ width: 40 }} />
      </Box>

      {/* Tabs */}
      <Box sx={{ bgcolor: 'white', flexShrink: 0, borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="fullWidth"
          sx={{
            minHeight: 44,
            '& .MuiTab-root': {
              minHeight: 44, fontSize: '0.8rem', fontWeight: 600,
              textTransform: 'none',
              '&.Mui-selected': { color: THEME },
            },
            '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0', bgcolor: THEME },
          }}
        >
          <Tab icon={<PreviewIcon sx={{ fontSize: 15 }} />}    iconPosition="start" label="Print Preview" />
          <Tab icon={<ReceiptLongIcon sx={{ fontSize: 15 }} />} iconPosition="start" label="Bill Lookup"   />
        </Tabs>
      </Box>

      {/* ── Tab 0: Print Preview ── */}
      {tab === 0 && (
        <Box sx={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {printData ? (
            <PrintPreviewComponent
              itemDetails={printData}
              fieldConfig={fieldConfig}
              gstMode={gstMode}
              onClose={() => navigate(-1)}
            />
          ) : (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 1, p: 3 }}>
              <PrintIcon sx={{ fontSize: 48, color: 'text.disabled' }} />
              <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem', textAlign: 'center' }}>
                No bill data to preview.{'\n'}Search a bill number in Bill Lookup tab.
              </Typography>
            </Box>
          )}
        </Box>
      )}

      {/* ── Tab 1: Bill Lookup ── */}
      {tab === 1 && (
        <Box sx={{
          flex: 1, overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          px: 1.5, py: 1.5,
          pb: safeAreaBottom,
        }}>
          {/* Search */}
          <Box sx={{ bgcolor: 'white', borderRadius: 2, p: 1.5, mb: 1.5, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
            <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: THEME, mb: 1, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Bill Number
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                size="small" fullWidth
                placeholder="Enter bill no (e.g. Q55)..."
                value={billInput}
                onChange={e => setBillInput(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === 'Enter' && handleLookup()}
                sx={{
                  '& input': { fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.5px' },
                  '& .MuiOutlinedInput-root': { borderRadius: 2 },
                }}
              />
              <Button
                variant="contained" size="small"
                onClick={handleLookup}
                disabled={lookupLoading || !billInput.trim()}
                sx={{
                  minWidth: 48, borderRadius: 2,
                  bgcolor: THEME, '&:hover': { bgcolor: THEME_DARK },
                  '&.Mui-disabled': { bgcolor: '#a5c8b8 !important' },
                }}
              >
                {lookupLoading
                  ? <CircularProgress size={18} sx={{ color: 'white' }} />
                  : <SearchIcon />
                }
              </Button>
            </Box>
          </Box>

          {/* Error */}
          {lookupError && (
            <Alert severity="error" sx={{ mb: 1.5, borderRadius: 2 }}>{lookupError}</Alert>
          )}

          {/* Bill data */}
          {billData && (
            <>
              <BillSummaryCard billData={billData} />
              {billData.items?.length > 0 && <BillItemsTable items={billData.items} />}

              {/* View in print preview */}
              <Button
                fullWidth variant="contained"
                startIcon={<PrintIcon />}
                onClick={() => setTab(0)}
                sx={{
                  bgcolor: THEME, color: 'white', borderRadius: 2,
                  textTransform: 'none', fontWeight: 600, mt: 1,
                  '&:hover': { bgcolor: THEME_DARK },
                }}
              >
                View Print Preview
              </Button>
            </>
          )}
        </Box>
      )}
    </Box>
  );
}