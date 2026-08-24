/**
 * AdjustmentSummary.jsx
 * Shows after items table.
 * - "Adjustment" heading + "+" button
 * - Per-type mini tables (only the types that have data)
 * - Final payable amount row
 */

import {
  Box, Typography, IconButton, Paper,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tabs, Tab, Divider,
} from '@mui/material';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import { useState } from 'react';
import { useQuotationBilling } from '../context/QuotationBillingContext';

const THEME       = '#07543a';
const THEME_LIGHT = '#e8f5ee';

const cellSx   = { fontSize: '0.68rem', px: 0.6, py: 0.5, whiteSpace: 'nowrap' };
const headerSx = { ...cellSx, fontWeight: 700, color: 'white', fontSize: '0.65rem' };

// ── Old Metal mini-table ─────────────────────────────────────────────────────
function OldMetalTable({ rows }) {
  const COLS = [
    { key: 'metal',       label: 'Metal'   },
    { key: 'description', label: 'Desc'    },
    { key: 'hm',          label: 'HM'      },
    { key: 'grossWt',     label: 'WT'      },
    { key: 'dust',        label: 'Dust'    },
    { key: 'touch',       label: 'Touch'   },
    { key: 'melting',     label: 'ML'      },
    { key: 'eqvWt',       label: 'Eqv Wt' },
    { key: 'rate',        label: 'Rate'    },
    { key: 'amount',      label: 'Value'   },
    { key: 'stoneAmt',    label: 'Stone'   },
  ];

  const total = rows.reduce(
    (s, r) => s + (parseFloat(r.amount) || 0) + (parseFloat(r.stoneAmt) || 0), 0
  );

  return (
    <Box sx={{ mb: 2 }}>
      <TableContainer component={Paper} sx={{ borderRadius: 1.5, boxShadow: 1, overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {COLS.map(c => (
                <TableCell key={c.key} sx={{ ...headerSx, bgcolor: THEME, minWidth: 48 }}>
                  {c.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, idx) => (
              <TableRow key={idx} sx={{ bgcolor: idx % 2 === 0 ? 'white' : '#f7faf8' }}>
                {COLS.map(c => (
                  <TableCell key={c.key} sx={cellSx}>
                    {c.key === 'amount' || c.key === 'stoneAmt'
                      ? (row[c.key] ? `₹${row[c.key]}` : '—')
                      : (row[c.key] || '—')}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Box sx={{ mt: 0.75, px: 1, display: 'flex', justifyContent: 'flex-end' }}>
        <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: THEME }}>
          Old Metal Total: ₹{total.toFixed(2)}
        </Typography>
      </Box>
    </Box>
  );
}

// ── Scheme mini-table ────────────────────────────────────────────────────────
function SchemeTable({ rows }) {
  const total = rows.reduce(
    (s, r) => s + (parseFloat(r.tamount) || 0) + (parseFloat(r.winamt) || 0), 0
  );
  const COLS = [
    { key: 'mgroup',    label: 'Group'  },
    { key: 'member_no', label: 'Member' },
    { key: 'mname',     label: 'Name'   },
    { key: 'gross',     label: 'Metal'  },
    { key: 'tamount',   label: 'Amt'    },
    { key: 'winamt',    label: 'Bonus'  },
    { key: 'winwt',     label: 'BonWt'  },
    { key: '_total',    label: 'Total'  },
    { key: 'rate',      label: 'Rate'   },
    { key: 'VA',        label: 'VA'     },
  ];

  return (
    <Box sx={{ mb: 2 }}>
      <TableContainer component={Paper} sx={{ borderRadius: 1.5, boxShadow: 1, overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {COLS.map(c => (
                <TableCell key={c.key} sx={{ ...headerSx, bgcolor: '#1565c0', minWidth: 50 }}>
                  {c.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, idx) => {
              const rowTotal = (parseFloat(row.tamount) || 0) + (parseFloat(row.winamt) || 0);
              return (
                <TableRow key={idx} sx={{ bgcolor: idx % 2 === 0 ? 'white' : '#f0f4ff' }}>
                  <TableCell sx={cellSx}>{row.mgroup}</TableCell>
                  <TableCell sx={cellSx}>{row.member_no}</TableCell>
                  <TableCell sx={cellSx}>{row.mname || '—'}</TableCell>
                  <TableCell sx={cellSx}>{row.gross}</TableCell>
                  <TableCell sx={cellSx}>₹{row.tamount}</TableCell>
                  <TableCell sx={cellSx}>₹{row.winamt}</TableCell>
                  <TableCell sx={cellSx}>{row.winwt}</TableCell>
                  <TableCell sx={{ ...cellSx, fontWeight: 700 }}>₹{rowTotal.toFixed(2)}</TableCell>
                  <TableCell sx={cellSx}>₹{row.rate}</TableCell>
                  <TableCell sx={cellSx}>{row.VA ? `${row.VA}%` : '—'}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <Box sx={{ mt: 0.75, px: 1, display: 'flex', justifyContent: 'flex-end' }}>
        <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#1565c0' }}>
          Scheme Total: ₹{total.toFixed(2)}
        </Typography>
      </Box>
    </Box>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export default function AdjustmentSummary() {
  const {
    oldMetalRows, schemeRows,
    setAdjustDrawerOpen, setAdjustActiveTab,
    getCartTotals, cart, gstMode,
  } = useQuotationBilling();

  const [activeTab, setActiveTab] = useState(0);

  const hasOldMetal = oldMetalRows.length > 0;
  const hasScheme   = schemeRows.length   > 0;
  const hasAny      = hasOldMetal || hasScheme;

  // Build visible tabs
  const visibleTabs = [
    hasOldMetal && { label: 'Old Metal', color: THEME,     idx: 0 },
    hasScheme   && { label: 'Scheme',    color: '#1565c0', idx: 2 },
  ].filter(Boolean);

  const { subtotal, gstTotal, totalAdjustment, netAmount } = getCartTotals();

  const openAdjustment = (tabIdx = 0) => {
    setAdjustActiveTab(tabIdx);
    setAdjustDrawerOpen(true);
  };

  return (
    <Box sx={{ mt: 2 }}>
      {/* Heading row */}
      <Box sx={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between',
        mb: 1,
      }}>
        <Typography sx={{ fontWeight: 700, fontSize: '0.88rem', color: 'text.primary' }}>
          Adjustment
        </Typography>
        <IconButton
          onClick={() => openAdjustment(0)}
          size="small"
          sx={{
            color: THEME,
            bgcolor: THEME_LIGHT,
            border: `1.5px solid ${THEME}44`,
            borderRadius: '50%',
            width: 32, height: 32,
            '&:hover': { bgcolor: '#c8e6d8' },
          }}
        >
          <AddCircleOutlineIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>

      {/* Per-type tables — with tab selector if multiple */}
      {hasAny && (
        <Box sx={{
          bgcolor: 'white', borderRadius: 2,
          border: '1px solid #e0e0e0',
          overflow: 'hidden', mb: 1.5,
        }}>
          {/* Tab selector (only if >1 type) */}
          {visibleTabs.length > 1 && (
            <Box sx={{ borderBottom: '1px solid #e0e0e0' }}>
              <Tabs
                value={activeTab}
                onChange={(_, v) => setActiveTab(v)}
                variant="fullWidth"
                sx={{
                  minHeight: 36,
                  '& .MuiTab-root': {
                    minHeight: 36, fontSize: '0.72rem',
                    fontWeight: 600, textTransform: 'none',
                  },
                }}
              >
                {visibleTabs.map((t, i) => (
                  <Tab
                    key={t.label}
                    label={t.label}
                    sx={{ color: activeTab === i ? t.color : 'text.secondary', '&.Mui-selected': { color: t.color } }}
                  />
                ))}
              </Tabs>
            </Box>
          )}

          <Box sx={{ p: 1.25 }}>
            {/* Show correct table */}
            {visibleTabs.length <= 1 ? (
              <>
                {hasOldMetal && <OldMetalTable rows={oldMetalRows} />}
                {hasScheme   && <SchemeTable   rows={schemeRows}   />}
              </>
            ) : (
              <>
                {activeTab === 0 && hasOldMetal && <OldMetalTable rows={oldMetalRows} />}
                {activeTab === 1 && hasScheme   && <SchemeTable   rows={schemeRows}   />}
              </>
            )}
          </Box>
        </Box>
      )}

      {/* Final bill summary — always shown if cart has items */}
      {cart.length > 0 && (
        <Box sx={{
          bgcolor: 'white', borderRadius: 2,
          border: `1px solid ${THEME}22`,
          overflow: 'hidden',
        }}>
          <Box sx={{ bgcolor: THEME_LIGHT, px: 1.5, py: 0.75 }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: THEME, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Bill Summary
            </Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 1 }}>
            <SummaryRow label="Items Subtotal"    value={`₹${subtotal}`} />
            {gstMode === 'with' && (
              <SummaryRow label="Total GST"       value={`₹${gstTotal}`} />
            )}
            {hasAny && (
              <SummaryRow
                label="Total Adjustment (−)"
                value={`−₹${totalAdjustment}`}
                color="#d32f2f"
              />
            )}
            <Divider sx={{ my: 0.75 }} />
            <Box sx={{
              display: 'flex', justifyContent: 'space-between',
              alignItems: 'center',
              bgcolor: THEME_LIGHT, px: 1, py: 0.75, borderRadius: 1.5,
              border: `1px solid ${THEME}33`,
            }}>
              <Typography sx={{ fontWeight: 700, fontSize: '0.88rem', color: THEME }}>
                Net Payable
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: THEME }}>
                ₹{netAmount}
              </Typography>
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
}

function SummaryRow({ label, value, color = 'text.primary' }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.4 }}>
      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{label}</Typography>
      <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color }}>{value}</Typography>
    </Box>
  );
}