import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getVAPercentForBrand } from "./db/exhibitionQueries";
import { parseImagePaths, getImageUri } from "./imageUtils";

// ----------------------------------------------------------------------
// Helper: resize image to base64 (max 300px, quality 1.0)
// ----------------------------------------------------------------------
async function resizeImageToBase64(filePath, maxSize = 800, quality = 1.0) {
  try {
    const uri = await getImageUri(filePath);
    const img = new Image();
    return new Promise((resolve) => {
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          const ratio = Math.min(maxSize / w, maxSize / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        const base64 = canvas.toDataURL("image/jpeg", quality);
        resolve({ base64, width: w, height: h });
      };
      img.onerror = () => resolve(null);
      img.src = uri;
    });
  } catch {
    return null;
  }
}

// ----------------------------------------------------------------------
// Write PDF to device – tries Documents, falls back to Data
// Returns { uri, usedFallback, path }
// ----------------------------------------------------------------------
async function writePDF(fileName, base64Data) {
  let usedFallback = false;
  let uri;
  let path = fileName; // relative path

  // Delete any existing copy first (in either possible location) so we
  // never end up with a stale duplicate lingering after a regeneration —
  // this is what makes "edit order → PDF updates" replace cleanly instead
  // of relying on write-overwrite semantics, which can differ by platform.
  for (const directory of [Directory.Documents, Directory.Data]) {
    try {
      await Filesystem.deleteFile({ path: fileName, directory });
    } catch {
      // no existing file at this location — fine, nothing to clean up
    }
  }

  try {
    await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
    uri = (
      await Filesystem.getUri({
        path: fileName,
        directory: Directory.Documents,
      })
    ).uri;
  } catch (docErr) {
    console.warn("Documents write failed, falling back to Data dir:", docErr);
    usedFallback = true;
    await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Data,
      recursive: true,
    });
    uri = (
      await Filesystem.getUri({
        path: fileName,
        directory: Directory.Data,
      })
    ).uri;
  }

  return { uri, usedFallback, path };
}

// ----------------------------------------------------------------------
// Main export function – generates PDF, saves it, returns relative path
// ----------------------------------------------------------------------
export async function generateAndDownloadPDF(
  order,
  items,
  customer,
  staff,
  exhibition,
  brandWastageOverrides = {}, // NEW
  useStoredVA = false, // true when regenerating after an order edit — use
  // each item's already-saved va_percent instead of re-deriving it from
  // brand/slab lookups, so per-item edits made in the edit dialog are
  // reflected in the regenerated PDF.
) {
  const itemsWithData = await Promise.all(
    items.map(async (item, idx) => {
      const brand = (item.brand_name || "Other").trim();
      let vaPercent;
      if (useStoredVA) {
        vaPercent = Number(item.va_percent) || 0;
      } else {
        const hasOverride = Object.prototype.hasOwnProperty.call(
          brandWastageOverrides,
          brand,
        );
        vaPercent = hasOverride
          ? Number(brandWastageOverrides[brand]) || 0
          : await getVAPercentForBrand(
              customer?.slab_name,
              customer?.party_name,
              item.brand_name,
            );
      }

      const fineWeight = (item.net_weight || 0) * (vaPercent / 100);

      let imageData = null;
      const paths = parseImagePaths(item.image_paths);
      if (paths.length > 0) {
        imageData = await resizeImageToBase64(paths[0], 800, 1.0);
      }

      return { ...item, vaPercent, fineWeight, imageData, slNo: idx + 1 };
    }),
  );

  // ----- 2. Create PDF document -----
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 20;

  // Header: "JJJ Jewellers Bangalore"
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  doc.setFont("helvetica", "normal");
  doc.text("JJJ Jewellers Bangalore", margin, y);

  // Title "Order"
  doc.setFontSize(18);
  doc.setTextColor(40, 80, 60);
  doc.setFont("helvetica", "bold");
  doc.text("Order", pageWidth / 2, y, { align: "center" });
  y += 10;

  // Order info table (compact)
  const headerLines = [
    [
      `Order No: ${order.order_no}`,
      `Date: ${new Date(order.created_at).toLocaleString()}`,
    ],
    [
      exhibition?.name ? `Exhibition: ${exhibition.name}` : "",
      `Customer: ${customer?.party_name || "N/A"}`,
    ],
    [
      customer?.mobile_no ? `Mobile: ${customer.mobile_no}` : "",
      `Attended by: ${staff?.name || "N/A"}`,
    ],
  ];

  autoTable(doc, {
    startY: y,
    body: headerLines,
    theme: "plain",
    styles: {
      fontSize: 9,
      textColor: [80, 80, 80],
      cellPadding: { top: 1, bottom: 1, left: 2, right: 2 },
      font: "helvetica",
      fontStyle: "normal",
      halign: "left",
    },
    columnStyles: {
      0: { cellWidth: (pageWidth - margin * 2) / 2 },
      1: { cellWidth: (pageWidth - margin * 2) / 2 },
    },
    margin: { left: margin, right: margin },
  });

  y = doc.lastAutoTable.finalY + 6;

  // ----- 3. Items table with image column -----
  const tableData = itemsWithData.map((item) => [
    item.slNo,
    "",
    item.tag_no || "-",
    item.item_name || item.design_name || "-",
    item.brand_name || "-",
    (item.net_weight || 0).toFixed(3),
    item.fineWeight.toFixed(3),
    (item.stone_amount || 0).toFixed(2),
    `${item.vaPercent.toFixed(3)}%`,
  ]);

  const colWidths = {
    0: 12, // SL No
    1: 24, // Image
    2: 20, // Tag No
    3: 28, // Item
    4: 28, // Brand
    5: 20, // Net Wt
    6: 20, // Fine Wt
    7: 20, // Stone Amt
    8: 15, // Touch
  };

  autoTable(doc, {
    startY: y,
    head: [
      [
        "SL No",
        "Image",
        "Tag No",
        "Item",
        "Brand",
        "Net Wt (g)",
        "Fine Wt (g)",
        "Stone Amt",
        "Touch (VA%)",
      ],
    ],
    body: tableData,
    theme: "striped",
    tableWidth: "auto",
    headStyles: {
      fillColor: [45, 106, 79],
      textColor: 255,
      fontStyle: "bold",
      halign: "left",
      fontSize: 8,
    },
    bodyStyles: {
      minCellHeight: 28,
      valign: "middle",
      fontSize: 8,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: colWidths[0] },
      1: { halign: "center", cellWidth: colWidths[1] },
      2: { halign: "left", cellWidth: colWidths[2] },
      3: { halign: "left", cellWidth: colWidths[3] },
      4: { halign: "left", cellWidth: colWidths[4] },
      5: { halign: "left", cellWidth: colWidths[5] },
      6: { halign: "left", cellWidth: colWidths[6] },
      7: { halign: "right", cellWidth: colWidths[7] },
      8: { halign: "left", cellWidth: colWidths[8] },
    },
    didDrawCell: (data) => {
      // Draw image in column index 1
      if (data.section !== "body" || data.column.index !== 1) return;
      const imageData = itemsWithData[data.row.index]?.imageData;
      if (!imageData?.base64) return;

      const cellWidth = data.cell.width;
      const cellHeight = data.cell.height;
      let drawWidth = cellWidth - 3;
      let drawHeight = (imageData.height / imageData.width) * drawWidth;
      if (drawHeight > cellHeight - 3) {
        drawHeight = cellHeight - 3;
        drawWidth = (imageData.width / imageData.height) * drawHeight;
      }

      const x = data.cell.x + (cellWidth - drawWidth) / 2;
      const yPos = data.cell.y + (cellHeight - drawHeight) / 2;
      try {
        doc.addImage(
          imageData.base64,
          "JPEG",
          x,
          yPos,
          drawWidth,
          drawHeight,
          undefined,
          "FAST",
        );
      } catch (e) {
        console.warn(`Thumbnail draw failed (row ${data.row.index}):`, e);
      }
    },
    margin: { left: margin, right: margin },
  });

  // ----- 4. Summary totals box -----
  const totalNetWeight = items.reduce((s, i) => s + (i.net_weight || 0), 0);
  const totalFineWeight = itemsWithData.reduce((s, i) => s + i.fineWeight, 0);
  const totalStoneAmount = items.reduce((s, i) => s + (i.stone_amount || 0), 0);

  const finalY = doc.lastAutoTable.finalY + 8;
  const colW = (pageWidth - margin * 2) / 3;

  autoTable(doc, {
    startY: finalY,
    body: [
      [
        `Total Items: ${items.length}`,
        `Total Net Weight: ${totalNetWeight.toFixed(3)} g`,
        `Total Fine Weight: ${totalFineWeight.toFixed(3)} g`,
      ],
    ],
    theme: "plain",
    styles: {
      fontSize: 9,
      fontStyle: "bold",
      textColor: [0, 0, 0],
      cellPadding: 4,
      lineColor: [45, 106, 79],
      lineWidth: 0.5,
      halign: "center",
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: colW },
      1: { cellWidth: colW },
      2: { cellWidth: colW },
    },
    tableLineColor: [45, 106, 79],
    tableLineWidth: 0.5,
    margin: { left: margin, right: margin },
  });

  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Total Stone Amount: ₹ ${totalStoneAmount.toFixed(2)}`,
    margin,
    doc.lastAutoTable.finalY + 6,
  );

  // Footer
  doc.setFontSize(9);
  doc.setTextColor(150);
  doc.setFont("helvetica", "italic");
  doc.text(
    "Thank you for your business!",
    pageWidth / 2,
    doc.internal.pageSize.getHeight() - 10,
    { align: "center" },
  );

  // ----- 5. Save file and return path -----
  const dataUri = doc.output("datauristring");
  const base64Data = dataUri.split(",")[1];
  if (!base64Data) throw new Error("PDF generation produced empty output");

  const fileName = `${order.order_no}_invoice.pdf`;
  const { path, usedFallback, uri } = await writePDF(fileName, base64Data);

  // If we had to fallback to Data (no external storage permission), share it automatically
  if (usedFallback) {
    try {
      await Share.share({
        title: `Order ${order.order_no}`,
        text: `Invoice for order ${order.order_no}`,
        url: uri,
        dialogTitle: "Save or Share Invoice",
      });
    } catch (shareErr) {
      console.warn("Share sheet failed:", shareErr);
    }
  }

  // Return only the relative path for database storage
  return path;
}
