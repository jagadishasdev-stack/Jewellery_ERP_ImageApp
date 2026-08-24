/**
 * BillLookupTable.jsx
 *
 * Displays items fetched from get_sale_bill API.
 * - Summary card: customer name, bill no, date, grand total, gross wt, MC, tax
 * - SOLD / PENDING badge based on is_billed flag
 * - Items table with all relevant columns
 * - Grand total row at the bottom
 * - If is_billed === 1 → header turns red, "already sold" warning shown
 */

import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Box, Chip, Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

const BILL_COLUMNS = [
  { key: 'slno',         label: 'S.NO',      width: 40  },
  { key: 'tagno_alpha',  label: 'SKU#',      width: 75  },
  { key: 'item_name',    label: 'ITEM',      width: 100 },
  { key: 'design_name',  label: 'STYLE',     width: 90  },
  { key: 'item_code',    label: 'CODE',      width: 65  },
  { key: 'pcs',          label: 'PCS',       width: 36  },
  { key: 'gross',        label: 'G.WT',      width: 58  },
  { key: 'wastage',      label: 'WASTAGE',   width: 58  },
  { key: 'purity',       label: 'PURITY',    width: 48  },
  { key: 'mctype',       label: 'MC TYPE',   width: 62  },
  { key: 'makingcharge', label: 'MC',        width: 62  },
  { key: 'rate',         label: 'RATE',      width: 62  },
];

export default function BillLookupTable({ billData }) {
  if (!billData) return null;

  const { header, items, is_billed } = billData;
  const isSold = is_billed === 1;

  // ── Totals ──────────────────────────────────────────────────────────────
  let totalPcs = 0, totalGross = 0, totalMC = 0;
  items.forEach(item => {
    totalPcs   += parseInt(item.pcs)              || 0;
    totalGross += parseFloat(item.gross)          || 0;
    totalMC    += parseFloat(item.makingcharge)   || 0;
  });

  // ── Styles ───────────────────────────────────────────────────────────────
  const headerBg  = isSold ? '#b71c1c' : '#1a237e';
  const rowBorder = '1px solid rgba(224,224,224,1)';

  const cellSx = {
    whiteSpace: 'nowrap',
    fontSize: '0.75rem',
    px: 0.75,
    py: 0.5,
    borderRight: rowBorder,
  };

  const headerCellSx = {
    ...cellSx,
    fontWeight: 700,
    color: 'white',
    bgcolor: headerBg,
    fontSize: '0.72rem',
  };

  const totalCellSx = {
    ...cellSx,
    fontWeight: 700,
    bgcolor: isSold ? '#ffebee' : '#e8eaf6',
  };

  return (
    <Box sx={{ mt: 2 }}>

      {/* ── Summary card ──────────────────────────────────────────────────── */}
      <Box sx={{
        bgcolor: 'white',
        borderRadius: 2,
        p: 1.5,
        mb: 1.5,
        boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
        border: `1.5px solid ${isSold ? '#ef9a9a' : '#c5cae9'}`,
      }}>

        {/* Top row: customer name + badge */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', color: '#1a237e', lineHeight: 1.2 }}>
              {header?.name || '—'}
            </Typography>
            <Typography sx={{ fontSize: '0.74rem', color: 'text.secondary', mt: 0.3 }}>
              Bill No: <strong>{header?.billno || '—'}</strong>
              {'  ·  '}
              Date: <strong>{header?.billdate || '—'}</strong>
            </Typography>
          </Box>

          <Chip
            icon={isSold
              ? <CheckCircleIcon sx={{ fontSize: '14px !important' }} />
              : <PendingActionsIcon sx={{ fontSize: '14px !important' }} />
            }
            label={isSold ? 'SOLD' : 'IN Stock'}
            size="small"
            sx={{
              fontWeight: 700,
              fontSize: '0.72rem',
              height: 24,
              bgcolor: isSold ? '#ffebee' : '#e8f5e9',
              color:   isSold ? '#c62828' : '#2e7d32',
              border:  `1px solid ${isSold ? '#ef9a9a' : '#a5d6a7'}`,
              '& .MuiChip-icon': { color: isSold ? '#c62828' : '#2e7d32' },
            }}
          />
        </Box>

        {/* Summary numbers */}
        <Box sx={{ display: 'flex', gap: 0, mt: 1.5, flexWrap: 'wrap', mx: -0.5 }}>
          {[
            { label: 'Grand Total', value: `₹ ${parseFloat(header?.grandtotal || 0).toFixed(2)}` },
            { label: 'Gross Wt',    value: `${parseFloat(header?.gross_wt || 0).toFixed(3)} g`   },
            { label: 'Total MC',    value: parseFloat(header?.mc || 0).toFixed(2)                },
            { label: 'Tax',         value: `₹ ${parseFloat(header?.taxamount || 0).toFixed(2)}`  },
          ].map(({ label, value }) => (
            <Box key={label} sx={{
              flex: '1 1 80px',
              minWidth: 72,
              mx: 0.5,
              bgcolor: isSold ? '#fff5f5' : '#f5f6ff',
              borderRadius: 1.5,
              px: 1,
              py: 0.6,
            }}>
              <Typography sx={{ fontSize: '0.62rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.4px', lineHeight: 1 }}>
                {label}
              </Typography>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: 'text.primary', mt: 0.2 }}>
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* ── Items table ───────────────────────────────────────────────────── */}
      <TableContainer
        component={Paper}
        sx={{
          overflowX: 'auto',
          borderRadius: 2,
          boxShadow: 2,
          maxHeight: '50vh',
        }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {BILL_COLUMNS.map(col => (
                <TableCell key={col.key} sx={{ ...headerCellSx, minWidth: col.width }}>
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {items.map((item, idx) => {
              const rowBg = idx % 2 === 0 ? 'white' : '#f5f5f5';
              return (
                <TableRow key={idx} sx={{ bgcolor: rowBg }}>
                  <TableCell sx={cellSx}>{idx + 1}</TableCell>
                  <TableCell sx={cellSx}>{item.tagno_alpha || item.tagno || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.item_name   || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.design_name || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.item_code   || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.pcs         || ''}</TableCell>
                  <TableCell sx={cellSx}>{parseFloat(item.gross        || 0).toFixed(3)}</TableCell>
                  <TableCell sx={cellSx}>{parseFloat(item.wastage      || 0).toFixed(3)}</TableCell>
                  <TableCell sx={cellSx}>{item.purity  || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.mctype  || ''}</TableCell>
                  <TableCell sx={cellSx}>{parseFloat(item.makingcharge || 0).toFixed(2)}</TableCell>
                  <TableCell sx={cellSx}>{parseFloat(item.rate        || 0).toFixed(2)}</TableCell>
                </TableRow>
              );
            })}

            {/* Grand total row */}
            <TableRow>
              <TableCell colSpan={5} sx={{ ...totalCellSx, fontSize: '0.78rem' }}>
                GRAND TOTAL
              </TableCell>
              <TableCell sx={totalCellSx}>{totalPcs || ''}</TableCell>
              <TableCell sx={totalCellSx}>{totalGross.toFixed(3)}</TableCell>
              <TableCell sx={totalCellSx} />
              <TableCell sx={totalCellSx} />
              <TableCell sx={totalCellSx} />
              <TableCell sx={totalCellSx}>{totalMC.toFixed(2)}</TableCell>
              <TableCell sx={totalCellSx} />
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>

      {/* ── Sold warning ──────────────────────────────────────────────────── */}
      {isSold && (
        <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'center' }}>
          <Chip
            icon={<WarningAmberIcon sx={{ fontSize: '15px !important' }} />}
            label="This bill has already been sold and cannot be re-issued"
            size="small"
            sx={{
              bgcolor: '#ffebee',
              color: '#b71c1c',
              fontSize: '0.72rem',
              fontWeight: 600,
              border: '1px solid #ef9a9a',
              height: 28,
              '& .MuiChip-icon': { color: '#b71c1c' },
            }}
          />
        </Box>
      )}
    </Box>
  );
}