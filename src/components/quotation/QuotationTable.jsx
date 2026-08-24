/**
 * QuotationTable.jsx
 *
 * Displays quotation data in a scrollable table.
 * - No image column
 * - All columns always shown (blank if no data)
 * - Edit icon per row
 * - Grand total summary row matching the PDF layout
 */

import { useState } from 'react';
import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Typography, Box, IconButton, Alert, Avatar,
} from '@mui/material';
// import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuotation } from '../../context/QuotationContext';
import ImagePreviewModal from './ImagePreviewModal';
// ─── Column definitions (single source of truth, reused in PDF too) ──────────
export const QUOTATION_COLUMNS = [
  { key: 'sno',     label: 'S.NO',       width: 45 },
  // { key: 'image', label: 'IMAGE', width: 55 },
  { key: 'tagno',   label: 'SKU#',       width: 70 },
  { key: 'item',    label: 'ITEM',       width: 80 },
  { key: 'design',  label: 'STYLE CODE', width: 75 },
  { key: 'sortcode',label: 'SORT NAME',  width: 70 },
  { key: 'size',    label: 'SIZE',       width: 40 },
  { key: 'pcs',     label: 'PCS',        width: 35 },
  { key: 'grosswt', label: 'G.WT',       width: 52 },
  { key: 'netwt',   label: 'NET.WT',     width: 52 },
  { key: 'purity',  label: '%',          width: 38 },
  { key: 'pure',    label: 'PURE',       width: 52 },
  { key: 'avgwt',   label: 'AVG.WT',     width: 52 },
  { key: 'box',     label: 'BOX',        width: 45 },
  { key: 'mcgm',    label: 'MC/GM',      width: 50 },
  { key: 'rate',    label: 'RATE',       width: 58 },
  { key: 'amount',  label: 'AMOUNT',     width: 70 },
];

// ─── Helper: compute derived values for one item ──────────────────────────────
export function computeRowValues(item, idx) {
  const netwt    = parseFloat(item.netwt) || 0;
  const grossOrig = parseFloat(item.gross_orig ?? item.gross) || 0;
  const wasteperc = parseFloat(item.wasteperc) || 0;

  // wastage: use item.wastage if available, else calculate netwt * wasteperc/100
  const wastage = item.wastage != null
    ? parseFloat(item.wastage)
    : netwt * (wasteperc / 100);

  const pure   = grossOrig + wastage;
  const pcs    = parseInt(item.pcs) || 0;
  const avgWt  = pcs > 0 ? grossOrig / pcs : 0;
  const box    = parseFloat(item.b_wt) || 0;
  const mcpg   = item.mcpg || '';
  const rate   = parseFloat(item.rate) || 0;
  const amount = parseFloat(item.totamount) || 0;

  return { netwt, grossOrig, wastage, pure, pcs, avgWt, box, mcpg, rate, amount };
}

export default function QuotationTable({ onEdit }) {
  const { quotationData, missingTags } = useQuotation();
const [previewImages, setPreviewImages] = useState([]);
const [previewIndex, setPreviewIndex]   = useState(0);
const [modalOpen, setModalOpen]         = useState(false);
  // ─── Compute totals ─────────────────────────────────────────────────────────
  let totalPcs = 0, totalGross = 0, totalNet = 0, totalMC = 0, totalAmount = 0;
  quotationData.forEach(item => {
    const v = computeRowValues(item);
    totalPcs    += v.pcs;
    totalGross  += v.grossOrig;
    totalNet    += v.netwt;
    totalMC     += parseFloat(item.makingcharge) || 0;
    totalAmount += v.amount;
  });

  const cellSx = {
    whiteSpace: 'nowrap',
    fontSize: '0.75rem',
    px: 0.75,
    py: 0.5,
    borderRight: '1px solid rgba(224,224,224,1)',
  };

  const headerSx = {
    ...cellSx,
    fontWeight: 700,
    color: 'white',
    bgcolor: '#1a237e',
    fontSize: '0.72rem',
  };
const openImage = (clickedItem) => {
  const images = quotationData
    .filter(item => item.blobUrl && item.blobUrl.startsWith('http'))
    .map(item => ({ url: item.blobUrl, tag: item.tagno_alpha || item.tagno }));
  if (!images.length) return;
  // find which index this item is in the filtered list
  const idx = images.findIndex(
    img => img.tag === (clickedItem.tagno_alpha || clickedItem.tagno)
  );
  setPreviewImages(images);
  setPreviewIndex(idx >= 0 ? idx : 0);
  setModalOpen(true);
};
  return (
    <Box sx={{ mt: 2 }}>
      {/* Missing tags warning */}
      {/* {missingTags.length > 0 && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          No data found for tag(s): <strong>{missingTags.join(', ')}</strong>
        </Alert>
      )} */}

      <TableContainer
        component={Paper}
        sx={{
          overflowX: 'auto',
          borderRadius: 2,
          boxShadow: 2,
          maxHeight: '60vh',
        }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {QUOTATION_COLUMNS.map(col => (
                <TableCell key={col.key} sx={{ ...headerSx, minWidth: col.width }}>
                  {col.label}
                </TableCell>
              ))}
              {/* Action column */}
              <TableCell sx={{ ...headerSx, minWidth: 44 }}>EDIT</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {quotationData.map((item, idx) => {
              const { netwt, grossOrig, pure, pcs, avgWt, box, mcpg, rate, amount } =
                computeRowValues(item, idx);

              const rowBg = idx % 2 === 0 ? 'white' : '#f5f5f5';

              return (
                <TableRow key={idx} sx={{ bgcolor: rowBg }}>
                  <TableCell sx={cellSx}>{idx + 1}</TableCell>
                  {/* <TableCell sx={cellSx}>
  {item.blobUrl && item.blobUrl.startsWith('http') ? (
    <Box
      onClick={() => openImage(item)}
      sx={{ cursor: 'pointer' }}
    >
      <Avatar
        src={item.blobUrl}
        variant="rounded"
        sx={{ width: 36, height: 36 }}
      />
    </Box>
  ) : (
    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
      No img
    </Typography>
  )}
</TableCell> */}
                  <TableCell sx={cellSx}>{item.tagno_alpha || item.tagno || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.itemtype_name || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.designName || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.sortcode || ''}</TableCell>
                  <TableCell sx={cellSx}>{item.s_size_len || ''}</TableCell>
                  <TableCell sx={cellSx}>{pcs || ''}</TableCell>
                  <TableCell sx={cellSx}>{grossOrig ? grossOrig.toFixed(2) : ''}</TableCell>
                  <TableCell sx={cellSx}>{netwt ? netwt.toFixed(2) : ''}</TableCell>
                  <TableCell sx={cellSx}>{item.puritytype_name || ''}</TableCell>
                  <TableCell sx={cellSx}>{pure ? pure.toFixed(2) : ''}</TableCell>
                  <TableCell sx={cellSx}>{avgWt ? avgWt.toFixed(2) : ''}</TableCell>
                  <TableCell sx={cellSx}>{box ? box.toFixed(2) : ''}</TableCell>
                  <TableCell sx={cellSx}>{mcpg || ''}</TableCell>
                  <TableCell sx={cellSx}>{rate ? rate.toFixed(2) : ''}</TableCell>
                  <TableCell sx={cellSx}>{amount ? amount.toFixed(2) : ''}</TableCell>
                  <TableCell sx={{ ...cellSx, px: 0.25 }}>
                    <IconButton
                      size="small"
                      onClick={() => onEdit(item)}
                      sx={{ color: 'red', p: 0.5 }}
                    >
                      <DeleteIcon  sx={{ fontSize: 16 }} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}

            {/* ─── Grand Total Row ─── */}
            <TableRow sx={{ bgcolor: '#e8eaf6' }}>
              <TableCell
                colSpan={6}
                sx={{ ...cellSx, fontWeight: 700, fontSize: '0.78rem' }}
              >
                GRAND TOTAL
              </TableCell>
              {/* <TableCell sx={cellSx} /> */}
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{totalPcs || ''}</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{totalGross.toFixed(2)}</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{totalNet.toFixed(2)}</TableCell>
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
              <TableCell sx={cellSx} />
              {/* MC: total making charge */}
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>
                {totalMC ? totalMC.toFixed(2) : ''}
              </TableCell>
              <TableCell sx={cellSx} />
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{totalAmount.toFixed(2)}</TableCell>
              <TableCell sx={cellSx} />
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      <ImagePreviewModal
  open={modalOpen}
  images={previewImages}
  currentIndex={previewIndex}
  onClose={() => setModalOpen(false)}
/>
    </Box>
  );
}