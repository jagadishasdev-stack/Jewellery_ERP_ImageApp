/**
 * BillLookupPane.jsx
 * Search bill by number, show read-only details.
 */
import { useState } from 'react';
import {
  Box, Typography, TextField, Button, CircularProgress,
  Alert, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Divider, Card, CardContent,
} from '@mui/material';
import SearchIcon   from '@mui/icons-material/Search';
import DiamondIcon  from '@mui/icons-material/Diamond';
import { useQuotationBilling } from '../context/QuotationBillingContext';
import StoneDetailsDialog from './StoneDetailsDialog';
import PrintIcon from '@mui/icons-material/Print';
import { useNavigate } from 'react-router-dom';
import EditIcon from '@mui/icons-material/Edit';
// const { fetchBillByNo, loadBillForEdit } = useQuotationBilling();
const THEME       = '#07543a';
const THEME_LIGHT = '#e8f5ee';

const cellSx   = { fontSize: '0.72rem', px: 0.75, py: 0.5, whiteSpace: 'nowrap' };
const headerSx = { ...cellSx, fontWeight: 700, color: 'white', bgcolor: THEME };

export default function BillLookupPane({ onEditLoaded }) {
  const { fetchBillByNo,loadBillForEdit } = useQuotationBilling();

  const [billInput,  setBillInput]  = useState('');
  const [billData,   setBillData]   = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [stoneItem,  setStoneItem]  = useState(null);
const navigate = useNavigate();
  const handleSearch = async () => {
    if (!billInput.trim()) return;
    setLoading(true);
    setError('');
    setBillData(null);
    try {
      const data = await fetchBillByNo(billInput.trim());
      setBillData(data);
    } catch {
      setError(`Bill "${billInput.trim()}" not found`);
    } finally {
      setLoading(false);
    }
  };

  const h = billData?.header || {};
  const items = billData?.items || [];

  return (
    <Box sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: 1.5 }}>

      {/* Search box */}
      <Card sx={{ mb: 1.5, borderRadius: 2 }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: THEME, mb: 1, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Bill Number
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField
              size="small" fullWidth
              placeholder="Enter bill no (e.g. Q55)..."
              value={billInput}
              onChange={e => setBillInput(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              sx={{ '& input': { fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.5px',} ,'& .MuiOutlinedInput-root': {
      borderRadius: '23px',
    },}}
            />
            <Button
              variant="contained" size="small"
              onClick={handleSearch}
              disabled={loading || !billInput.trim()}
              sx={{
                minWidth: 38, borderRadius: "50%",padding:"8px 10px",
                bgcolor: THEME, '&:hover': { bgcolor: '#055a2e' },
                '&.Mui-disabled': { bgcolor: '#a5c8b8 !important' },
              }}
            >
              {loading ? <CircularProgress size={18} sx={{ color: 'white' }} /> : <SearchIcon />}
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Error */}
      {error && <Alert severity="error" sx={{ mb: 1.5, borderRadius: 2 }}>{error}</Alert>}

      {/* Bill header summary */}
      {billData && (
        <>
          <Card sx={{ mb: 1.5, borderRadius: 2 }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', color: THEME }}>
                  Bill No: {h.billno}
                </Typography>
                <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
                  {h.billdate}
                </Typography>
              </Box>
              <Divider sx={{ mb: 1 }} />
              {[
                { label: 'Customer',   value: h.name          },
                { label: 'Place',      value: h.place         },
                { label: 'Grand Total',value: `₹${parseFloat(h.grandtotal || 0).toFixed(2)}`  },
                { label: 'Tax',        value: `₹${parseFloat(h.taxamount  || 0).toFixed(2)}`  },
                { label: 'Bill Recv',  value: `₹${parseFloat(h.bill_recv  || 0).toFixed(2)}`  },
                { label: 'Gross Wt',   value: `${parseFloat(h.gross_wt    || 0).toFixed(3)} g` },
                { label: 'Status',     value: billData.is_billed ? 'Billed' : 'Quotation'      },
              ].map(r => r.value && (
                <Box key={r.label} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.3 }}>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{r.label}</Typography>
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600 }}>{r.value}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>

          {/* Items table */}
          {items.length > 0 && (
            <Card sx={{ borderRadius: 2 }}>
              <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.82rem', mb: 1, px: 0.5 }}>
                  Items ({items.length})
                </Typography>
                <TableContainer component={Paper} sx={{ borderRadius: 1.5, boxShadow: 1, overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        {['#','Tag','Item','Design','Pcs','Gross','Rate','MC','Stones','Amount'].map(h => (
                          <TableCell key={h} sx={{ ...headerSx, minWidth: 44 }}>{h}</TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {items.map((item, idx) => (
                        <TableRow key={idx} sx={{ bgcolor: idx % 2 === 0 ? 'white' : '#f7faf8' }}>
                          <TableCell sx={cellSx}>{idx + 1}</TableCell>
                          <TableCell sx={{ ...cellSx, fontWeight: 600, color: THEME }}>
                            {item.tagno_alpha || item.tagno}
                          </TableCell>
                          <TableCell sx={cellSx}>{item.item_name  || '—'}</TableCell>
                          <TableCell sx={cellSx}>{item.design_name || '—'}</TableCell>
                          <TableCell sx={cellSx}>{item.pcs}</TableCell>
                          <TableCell sx={cellSx}>{parseFloat(item.gross || 0).toFixed(3)}</TableCell>
                          <TableCell sx={cellSx}>{parseFloat(item.rate  || 0).toFixed(2)}</TableCell>
                          <TableCell sx={cellSx}>{parseFloat(item.makingcharge || 0).toFixed(2)}</TableCell>
                          <TableCell sx={{ ...cellSx, px: 0.25 }}>
                            {item.beedsdetails?.length > 0 ? (
                              <Button
                                size="small"
                                onClick={() => setStoneItem(item)}
                                sx={{ minWidth: 0, p: 0.3, color: '#7b1fa2' }}
                              >
                                <DiamondIcon sx={{ fontSize: 14 }} />
                              </Button>
                            ) : '—'}
                          </TableCell>
                          <TableCell sx={{ ...cellSx, fontWeight: 700, color: THEME }}>
                            ₹{parseFloat(item.ivalue || 0).toFixed(2)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                {/* Grand total row */}
                <Box sx={{ mt: 1, px: 1, py: 0.75, bgcolor: THEME_LIGHT, borderRadius: 1.5, display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: THEME }}>Net Bill Value</Typography>
                  <Typography sx={{ fontSize: '0.88rem', fontWeight: 800, color: THEME }}>
                    ₹{parseFloat(h.bill_recv || 0).toFixed(2)}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          )}
         <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
  <Button
    fullWidth variant="contained"
    startIcon={<PrintIcon />}
    // onClick={() => navigate('/bill-preview', { state: { billData, gstMode: 'with' } })}
    onClick={() => {
  const taxamount = parseFloat(billData.header.taxamount || 0);
  const grandtotal = parseFloat(billData.header.grandtotal || 0);
  const bill_recv = parseFloat(billData.header.bill_recv || 0);

  // Sum all URD ivalue entries
  const totalUrdValue = (billData.urd || []).reduce(
    (sum, u) => sum + parseFloat(u.ivalue || 0), 0
  );

  // Sum all srItems itemvalue entries
  const totalSrValue = (billData.srItems || billData.sr_items || []).reduce(
    (sum, s) => sum + parseFloat(s.itemvalue || 0), 0
  );

  // Sum all order advances
  const totalOrderAdv = (billData.order || []).reduce(
    (sum, o) => sum + parseFloat(o.o_totc_adv || 0), 0
  );

  // Sum all scheme recd_amount entries
  const totalSchemeAmt = (billData.scheme || []).reduce(
    (sum, s) => sum + parseFloat(s.recd_amount || 0), 0
  );

  const modifiedBillData = {
    ...billData,
    header: {
      ...billData.header,
      grandtotal: (grandtotal + taxamount).toFixed(0),
      bill_recv:  (bill_recv - totalUrdValue- totalSrValue- totalOrderAdv- totalSchemeAmt).toFixed(0),
    },
    items: billData.items.map(item => {
      const iv = parseFloat(item.ivalue || 0);
      return {
        ...item,
        ivalue: (iv * 1.03).toFixed(0),
      };
    }),
  };

  navigate('/bill-preview', { state: { billData: modifiedBillData, gstMode: 'with' } });
}}
    sx={{ bgcolor: THEME, color: 'white', borderRadius: 2, textTransform: 'none', fontWeight: 600, '&:hover': { bgcolor: '#055a2e' } }}
  >
    View Print Preview
  </Button>
  <Button
    fullWidth variant="outlined"
    startIcon={<EditIcon />}
    onClick={() => {
  loadBillForEdit(billData);
  if (onEditLoaded) onEditLoaded();
}}
    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600, borderColor: THEME, color: THEME }}
  >
    Edit Bill
  </Button>
</Box>
        </>
      )}

      {/* Stone details popup (read-only) */}
      {stoneItem && (
        <StoneDetailsDialog
          open={Boolean(stoneItem)}
          item={{ beedsdetails: stoneItem.beedsdetails }}
          readOnly
          onClose={() => setStoneItem(null)}
        />
      )}
    </Box>
  );
}