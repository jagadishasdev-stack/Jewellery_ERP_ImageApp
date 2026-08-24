/**
 * ItemTable.jsx
 * Displays scanned cart items as a scrollable table.
 * Columns mirror all QuotationBillingSystem input fields.
 * Each row has Edit + Delete buttons.
 * Stone icon shows if beedsdetails exist.
 */

import { useState } from 'react';
import {
  Box, Typography, IconButton, Paper,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tooltip,
} from '@mui/material';
import DeleteIcon      from '@mui/icons-material/Delete';
import EditIcon        from '@mui/icons-material/Edit';
import DiamondIcon     from '@mui/icons-material/Diamond';
import { useQuotationBilling } from '../context/QuotationBillingContext';
import StoneDetailsDialog from './StoneDetailsDialog';

const THEME       = '#07543a';
const THEME_LIGHT = '#e8f5ee';

// All columns from the old QuotationBillingSystem input boxes
const COLUMNS = [
  { key: 'sno',        label: '#',           width: 36  },
  { key: 'tagNo',      label: 'Tag No',      width: 72  },
  { key: 'itemName',   label: 'Item',        width: 80  },
  { key: 'designName', label: 'Design',      width: 80  },
  { key: 'metal',      label: 'Metal',       width: 65  },
  { key: 'purity',     label: 'Purity',      width: 55  },
  { key: 'pcs',        label: 'Pcs',         width: 36  },
  { key: 'rate',       label: 'Rate',        width: 60  },
  { key: 'grossWt',    label: 'Gross Wt',    width: 60  },
  { key: 'stoneWt',    label: 'Stone Wt',    width: 60  },
  { key: 'netWt',      label: 'Net Wt',      width: 60  },
  { key: 'vaPercent',  label: 'VA %',        width: 45  },
  { key: 'vaInGms',    label: 'VA Gms',      width: 55  },
  { key: 'mcType',     label: 'MC Type',     width: 72  },
  { key: 'mcValue',    label: 'MC Val',      width: 55  },
  { key: 'mcAmount',   label: 'MC Amt',      width: 60  },
  { key: 'stoneCharge',label: 'Stone Chg',  width: 70  },
  { key: 'hmCharges',  label: 'HM Chg',      width: 60  },
  { key: 'total',      label: 'Total',       width: 72  },
];

const cellSx = {
  whiteSpace: 'nowrap',
  fontSize:   '0.72rem',
  px:          0.75,
  py:          0.5,
  borderRight: '1px solid rgba(224,224,224,1)',
};

const headerSx = {
  ...cellSx,
  fontWeight: 700,
  color:      'white',
  bgcolor:    THEME,
  fontSize:   '0.69rem',
  py:          0.75,
};

export default function ItemTable({ onEdit }) {
  const { cart, removeFromCart, getCartTotals } = useQuotationBilling();
  const [stoneItem, setStoneItem] = useState(null);

  if (!cart.length) return null;

  // Totals row
  const totals = getCartTotals();
  let tGross = 0, tNet = 0, tMC = 0, tTotal = 0, tPcs = 0;
  cart.forEach(i => {
    tGross += parseFloat(i.grossWt)  || 0;
    tNet   += parseFloat(i.netWt)    || 0;
    tMC    += parseFloat(i.mcAmount) || 0;
    tTotal += parseFloat(i.total)    || 0;
    tPcs   += parseInt(i.pcs)        || 0;
  });

  return (
    <Box sx={{ mt: 1.5 }}>
      <TableContainer
        component={Paper}
        sx={{
          overflowX:    'auto',
          borderRadius:  2,
          boxShadow:     2,
          maxHeight:    '50vh',
        }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {COLUMNS.map(col => (
                <TableCell key={col.key} sx={{ ...headerSx, minWidth: col.width }}>
                  {col.label}
                </TableCell>
              ))}
              {/* Stones + Actions */}
              <TableCell sx={{ ...headerSx, minWidth: 36 }}>💎</TableCell>
              <TableCell sx={{ ...headerSx, minWidth: 72 }}>Action</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {cart.map((item, idx) => {
              const rowBg = idx % 2 === 0 ? 'white' : '#f7faf8';
              const hasStones = item.beedsdetails?.length > 0;

              return (
                <TableRow key={item.id} sx={{ bgcolor: rowBg }}>
                  <TableCell sx={cellSx}>{idx + 1}</TableCell>
                  <TableCell sx={{ ...cellSx, fontWeight: 600, color: THEME }}>
                    {item.tagNo || '—'}
                  </TableCell>
                  <TableCell sx={cellSx}>{item.itemName   || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.designName || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.metal      || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.purity     || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.pcs        || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.rate       || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.grossWt    || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.stoneWt    || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.netWt      || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.vaPercent  || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.vaInGms    || '—'}</TableCell>
                  <TableCell sx={{ ...cellSx, textTransform: 'uppercase' }}>
                    {item.mcType   || '—'}
                  </TableCell>
                  <TableCell sx={cellSx}>{item.mcValue    || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.mcAmount   || '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.stoneCharge|| '—'}</TableCell>
                  <TableCell sx={cellSx}>{item.hmCharges  || '—'}</TableCell>
                  <TableCell sx={{ ...cellSx, fontWeight: 700, color: THEME }}>
                    ₹{item.total}
                  </TableCell>

                  {/* Stone details */}
                  <TableCell sx={{ ...cellSx, px: 0.25 }}>
                    {hasStones ? (
                      <Tooltip title="View stones">
                        <IconButton
                          size="small"
                          onClick={() => setStoneItem(item)}
                          sx={{ color: '#7b1fa2', p: 0.4 }}
                        >
                          <DiamondIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                      </Tooltip>
                    ) : (
                      <Box sx={{ width: 24 }} />
                    )}
                  </TableCell>

                  {/* Edit + Delete */}
                  <TableCell sx={{ ...cellSx, px: 0.5 }}>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Tooltip title="Edit item">
                        <IconButton
                          size="small"
                          onClick={() => onEdit(item)}
                          sx={{ color: THEME, p: 0.4 ,backgroundColor:THEME_LIGHT}}
                          
                        >
                          <EditIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Remove item">
                        <IconButton
                          size="small"
                          onClick={() => removeFromCart(item.id)}
                          sx={{ color: '#d32f2f', p: 0.4,backgroundColor:THEME_LIGHT }}
                        >
                          <DeleteIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}

            {/* Grand Total Row */}
            <TableRow sx={{ bgcolor: THEME_LIGHT }}>
              <TableCell colSpan={6} sx={{ ...cellSx, fontWeight: 700, fontSize: '0.75rem' }}>
                TOTAL
              </TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{tPcs}</TableCell>
              <TableCell sx={cellSx} />
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{tGross.toFixed(3)}</TableCell>
              <TableCell sx={cellSx} />
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{tNet.toFixed(3)}</TableCell>
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{tMC.toFixed(2)}</TableCell>
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
              <TableCell sx={{ ...cellSx, fontWeight: 700, color: THEME }}>
                ₹{tTotal.toFixed(2)}
              </TableCell>
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>

      {/* Stone details dialog */}
      {stoneItem && (
        <StoneDetailsDialog
          open={Boolean(stoneItem)}
          item={stoneItem}
          readOnly
          onClose={() => setStoneItem(null)}
        />
      )}
    </Box>
  );
}