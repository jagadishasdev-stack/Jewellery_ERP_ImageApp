/**
 * useQuotationPDFExporter.js
 *
 * Generates a landscape A4 PDF.
 * Supports two data shapes:
 *
 *  1. "new" mode  → quotationData[] (from scan/search API)
 *     call: exportPDF(quotationData, customerName, estNo)
 *
 *  2. "bill" mode → { header, items, is_billed } (from get_sale_bill API)
 *     call: exportBillPDF(billData)
 *
 * Both produce the same column layout. Bill mode shows
 * header info (customer name, bill date, bill number).
 */

import { useState } from 'react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import { computeRowValues } from '../components/quotation/QuotationTable';

// ─── Column definitions ───────────────────────────────────────────────────────
const COLS = [
  { key: 'sno',      label: 'S.NO',       w: 28,  align: 'center' },
  { key: 'tagno',    label: 'SKU#',        w: 62,  align: 'left'   },
  { key: 'item',     label: 'ITEM',        w: 78,  align: 'left'   },
  { key: 'design',   label: 'STYLE CODE',  w: 72,  align: 'left'   },
  { key: 'sortcode', label: 'SORT NAME',   w: 60,  align: 'left'   },
  { key: 'size',     label: 'SIZE',        w: 32,  align: 'center' },
  { key: 'pcs',      label: 'PCS',         w: 28,  align: 'center' },
  { key: 'grosswt',  label: 'G.WT',        w: 44,  align: 'right'  },
  { key: 'netwt',    label: 'NET.WT',      w: 44,  align: 'right'  },
  { key: 'purity',   label: '%',           w: 30,  align: 'center' },
  { key: 'pure',     label: 'PURE',        w: 44,  align: 'right'  },
  { key: 'avgwt',    label: 'AVG.WT',      w: 44,  align: 'right'  },
  { key: 'box',      label: 'BOX',         w: 36,  align: 'right'  },
  { key: 'mcgm',     label: 'MC/GM',       w: 38,  align: 'right'  },
  { key: 'rate',     label: 'RATE',        w: 52,  align: 'right'  },
  { key: 'amount',   label: 'AMOUNT',      w: 60,  align: 'right'  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function clipText(text, maxWidth, fontSize) {
  const approxCharWidth = fontSize * 0.52;
  const maxChars = Math.floor(maxWidth / approxCharWidth);
  if (!text) return '';
  return text.length > maxChars ? text.substring(0, maxChars - 1) + '…' : text;
}

function drawCell({
  page, x, y, width, height,
  text = '', font, boldFont,
  fontSize = 7.5,
  bold = false,
  align = 'left',
  textColor = rgb(0, 0, 0),
  fillColor = null,
  borderColor = rgb(0.6, 0.6, 0.6),
}) {
  const cellBottom = y - height;
  if (fillColor) {
    page.drawRectangle({ x, y: cellBottom, width, height, color: fillColor });
  }
  page.drawRectangle({ x, y: cellBottom, width, height, borderColor, borderWidth: 0.4 });

  if (!text && text !== '0') return;
  const usedFont = bold ? boldFont : font;
  const clipped  = clipText(String(text), width - 3, fontSize);
  const textY    = cellBottom + height / 2 - fontSize / 3;
  let textX;
  if (align === 'right') {
    const approxW = clipped.length * fontSize * 0.52;
    textX = x + width - approxW - 2;
  } else if (align === 'center') {
    const approxW = clipped.length * fontSize * 0.52;
    textX = x + (width - approxW) / 2;
  } else {
    textX = x + 2;
  }
  page.drawText(clipped, {
    x: Math.max(x + 1, textX), y: textY,
    size: fontSize, font: usedFont, color: textColor,
  });
}

function drawHeaderRow(page, startX, y, rowH, font, boldFont) {
  let x = startX;
  COLS.forEach(col => {
    drawCell({
      page, x, y, width: col.w, height: rowH,
      text: col.label, font, boldFont,
      fontSize: 7, bold: true, align: 'center',
      fillColor: null,
      textColor: rgb(0, 0, 0),
      borderColor: rgb(0, 0, 0),
    });
    x += col.w;
  });
}

function formatDateDDMMYY(dateStr) {
  if (!dateStr) {
    const d = new Date();
    return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getFullYear()).slice(2)}`;
  }
  // handles "YYYY-MM-DD"
  const [y, m, d] = dateStr.split('-');
  if (y && m && d) return `${d}-${m}-${String(y).slice(2)}`;
  return dateStr;
}

// ─── Normalize items from both API shapes ────────────────────────────────────
/**
 * Converts get_sale_bill items[] to the shape computeRowValues() expects.
 * The bill API returns slightly different field names from the scan API.
 */
function normalizeBillItem(item) {
  return {
    tagno:           item.tagno,
    tagno_alpha:     item.tagno_alpha,
    itemtype_name:   item.item_name,
    designName:      item.design_name,
    sortcode:        item.item_code,   // closest available field
    s_size_len:      '',
    pcs:             item.pcs,
    gross_orig:      item.gross,
    gross:           item.gross,
    netwt:           item.gross,       // bill API doesn't have separate netwt; use gross
    wasteperc:       item.wasteperc ?? 0,
    wastage:         item.wastage,
    puritytype_name: item.purity,
    mcpg:            item.mcpg,
    rate:            item.rate,
    makingcharge:    item.makingcharge,
    b_wt:            item.beeds ?? 0,
    totamount:       // re-derive since bill API may not have totamount
      parseFloat(item.makingcharge || 0) +
      (parseFloat(item.gross || 0) * parseFloat(item.rate || 0)),
  };
}

// ─── Core PDF builder ─────────────────────────────────────────────────────────
async function buildPDF({ rows, customerName, billNo, billDate, isBilled }) {
  const pdfDoc   = await PDFDocument.create();
  const font     = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageW      = 841.89;
  const pageH      = 595.28;
  const margin     = 20;
  const tableW     = COLS.reduce((s, c) => s + c.w, 0);
  const headerRowH = 18;
  const dataRowH   = 16;
  const sumRowH    = 18;

  let page = pdfDoc.addPage([pageW, pageH]);

  const drawOuterBorder = (p) => {
    p.drawRectangle({
      x: margin, y: margin,
      width: tableW + 1,
      height: pageH - margin * 2,
      borderColor: rgb(0, 0, 0),
      borderWidth: 0.8,
    });
  };

  drawOuterBorder(page);
  let y = pageH - margin - 12;

  // ── Document header ──────────────────────────────────────────────────────
  page.drawText(`To:  ${(customerName || 'Customer').toUpperCase()}`, {
    x: margin + 4, y,
    size: 10, font: boldFont, color: rgb(0, 0, 0),
  });

  const dateStr   = formatDateDDMMYY(billDate);
  const dateLabel = `Date:   ${dateStr}`;
  page.drawText(dateLabel, {
    x: margin + tableW - dateLabel.length * 10 * 0.55 - 4, y,
    size: 10, font: boldFont, color: rgb(0, 0, 0),
  });
  y -= 14;

  if (billNo) {
    const estLabel = `EST. No:   ${billNo}`;
    page.drawText(estLabel, {
      x: margin + tableW - estLabel.length * 10 * 0.55 - 4, y,
      size: 10, font: boldFont, color: rgb(0, 0, 0),
    });

    // SOLD watermark if already billed
    if (isBilled) {
      page.drawText('SOLD', {
        x: margin + tableW / 2 - 60, y: pageH / 2 - 20,
        size: 72, font: boldFont,
        color: rgb(1, 0, 0),
        opacity: 0.12,
        rotate: { type: 'degrees', angle: 35 },
      });
    }
    y -= 8;
  }

  page.drawLine({
    start: { x: margin, y }, end: { x: margin + tableW, y },
    color: rgb(0, 0, 0), thickness: 0.6,
  });
  y -= 2;

  // ── Column headers ────────────────────────────────────────────────────────
  drawHeaderRow(page, margin, y, headerRowH, font, boldFont);
  y -= headerRowH;

  // ── Data rows ─────────────────────────────────────────────────────────────
  let totalPcs = 0, totalGross = 0, totalNet = 0, totalMC = 0, totalAmount = 0;

  for (let idx = 0; idx < rows.length; idx++) {
    const item = rows[idx];
    const { netwt, grossOrig, pure, pcs, avgWt, box, mcpg, rate, amount } =
      computeRowValues(item, idx);

    totalPcs    += pcs;
    totalGross  += grossOrig;
    totalNet    += netwt;
    totalMC     += parseFloat(item.makingcharge) || 0;
    totalAmount += amount;

    // Page break
    if (y - dataRowH < margin + sumRowH + 10) {
      page = pdfDoc.addPage([pageW, pageH]);
      y    = pageH - margin - 12;
      drawOuterBorder(page);
      if (isBilled) {
        page.drawText('SOLD', {
          x: margin + tableW / 2 - 60, y: pageH / 2 - 20,
          size: 72, font: boldFont, color: rgb(1, 0, 0), opacity: 0.12,
          rotate: { type: 'degrees', angle: 35 },
        });
      }
      drawHeaderRow(page, margin, y, headerRowH, font, boldFont);
      y -= headerRowH;
    }

    const cellValues = {
      sno:      String(idx + 1),
      tagno:    String(item.tagno_alpha ?? item.tagno ?? ''),
      item:     item.itemtype_name || '',
      design:   item.designName   || '',
      sortcode: item.sortcode     || '',
      size:     item.s_size_len   || '',
      pcs:      pcs > 0 ? String(pcs) : '',
      grosswt:  grossOrig ? grossOrig.toFixed(2) : '',
      netwt:    netwt     ? netwt.toFixed(2)     : '',
      purity:   item.puritytype_name || '',
      pure:     pure      ? pure.toFixed(2)      : '',
      avgwt:    avgWt     ? avgWt.toFixed(2)     : '',
      box:      box       ? box.toFixed(2)       : '',
      mcgm:     mcpg      ? String(mcpg)         : '',
      rate:     rate      ? rate.toFixed(2)      : '',
      amount:   amount    ? amount.toFixed(2)    : '',
    };

    let x = margin;
    COLS.forEach(col => {
      drawCell({
        page, x, y, width: col.w, height: dataRowH,
        text: cellValues[col.key], font, boldFont,
        fontSize: 7.5, align: col.align,
        fillColor: null,
        borderColor: rgb(0.75, 0.75, 0.75),
      });
      x += col.w;
    });
    y -= dataRowH;
  }

  // ── Grand Total row ────────────────────────────────────────────────────────
  if (y - sumRowH < margin) {
    page = pdfDoc.addPage([pageW, pageH]);
    y    = pageH - margin - 12;
    drawOuterBorder(page);
  }
  y -= 4;

  const gt6W = COLS.slice(0, 6).reduce((s, c) => s + c.w, 0);
  drawCell({
    page, x: margin, y, width: gt6W, height: sumRowH,
    text: 'GRAND TOTAL', font, boldFont, fontSize: 8, bold: true,
    align: 'left', fillColor: null, borderColor: rgb(0, 0, 0),
  });

  let gx = margin + gt6W;
  const summarySpecs = [
    { col: COLS[6],  text: String(totalPcs),         align: 'center' },
    { col: COLS[7],  text: totalGross.toFixed(2),    align: 'right'  },
    { col: COLS[8],  text: totalNet.toFixed(2),      align: 'right'  },
    { col: COLS[9],  text: '',                        align: 'center' },
    { col: COLS[10], text: '',                        align: 'center' },
    { col: COLS[11], text: '',                        align: 'center' },
    { col: COLS[12], text: '',                        align: 'center' },
    { col: COLS[13], text: totalMC.toFixed(2),       align: 'right'  },
    { col: COLS[14], text: 'TOTAL',                  align: 'center' },
    { col: COLS[15], text: totalAmount.toFixed(2),   align: 'right'  },
  ];
  summarySpecs.forEach(({ col, text, align }) => {
    drawCell({
      page, x: gx, y, width: col.w, height: sumRowH,
      text, font, boldFont, fontSize: 8, bold: !!text,
      align, fillColor: null, borderColor: rgb(0, 0, 0),
      textColor: rgb(0, 0, 0),
    });
    gx += col.w;
  });

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export const useQuotationPDFExporter = () => {
  const [exporting, setExporting]               = useState(false);
  const [pdfBlob, setPdfBlob]                   = useState(null);
  const [showPdfNameModal, setShowPdfNameModal] = useState(false);

  const isNative = Capacitor.isNativePlatform();

  // ── Export from new-scan data ──────────────────────────────────────────────
  const exportPDF = async (quotationData, customerName = 'Customer', estNo = '') => {
    if (!quotationData.length) return;
    setExporting(true);
    try {
      const blob = await buildPDF({
        rows:         quotationData,
        customerName,
        billNo:       estNo,
        billDate:     null,
        isBilled:     false,
      });
      setPdfBlob(blob);
      setShowPdfNameModal(true);
    } catch (err) {
      console.error('PDF export error:', err);
      alert('❌ Failed to generate PDF: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  // ── Export from get_sale_bill data ────────────────────────────────────────
  const exportBillPDF = async (billData) => {
    if (!billData?.items?.length) return;
    setExporting(true);
    try {
      // Normalize bill items to the shape computeRowValues() expects
      const rows = billData.items.map(normalizeBillItem);
      const blob = await buildPDF({
        rows,
        customerName: billData.header?.name || 'Customer',
        billNo:       billData.header?.billno || '',
        billDate:     billData.header?.billdate || null,
        isBilled:     billData.is_billed === 1,
      });
      setPdfBlob(blob);
      setShowPdfNameModal(true);
    } catch (err) {
      console.error('PDF export error:', err);
      alert('❌ Failed to generate PDF: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  // ── Save / Share ───────────────────────────────────────────────────────────
  const savePDF = async (fileName) => {
    if (!pdfBlob) return;
    const finalName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;

    if (!isNative) {
      const url = URL.createObjectURL(pdfBlob);
      const a   = document.createElement('a');
      a.href     = url;
      a.download = finalName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShowPdfNameModal(false);
      setPdfBlob(null);
      return;
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const base64 = reader.result.split(',')[1];
          await Filesystem.writeFile({
            path: finalName, data: base64,
            directory: Directory.Documents, recursive: true,
          });
          alert('✅ PDF saved to Documents folder.');
          setShowPdfNameModal(false);
          setPdfBlob(null);
          resolve();
        } catch (err) {
          alert('❌ Failed to save PDF: ' + err.message);
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(pdfBlob);
    });
  };

  const sharePDF = async (fileName) => {
    if (!pdfBlob) return;
    const finalName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;

    if (!isNative) {
      await savePDF(finalName);
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const base64 = reader.result.split(',')[1];
        await Filesystem.writeFile({
          path: finalName, data: base64,
          directory: Directory.Cache, recursive: true,
        });
        const { uri } = await Filesystem.getUri({
          directory: Directory.Cache, path: finalName,
        });
        await Share.share({
          title: 'Share Quotation',
          text:  'Please find the quotation attached.',
          files: [uri],
        });
        setShowPdfNameModal(false);
        setPdfBlob(null);
      } catch (err) {
        alert('❌ Failed to share PDF: ' + err.message);
      }
    };
    reader.readAsDataURL(pdfBlob);
  };

  return {
    exportPDF,
    exportBillPDF,
    exporting,
    setExporting,
    pdfBlob,
    setPdfBlob,
    showPdfNameModal,
    setShowPdfNameModal,
    savePDF,
    sharePDF,
  };
};