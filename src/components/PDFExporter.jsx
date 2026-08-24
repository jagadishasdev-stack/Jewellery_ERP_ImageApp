// src/hooks/usePDFExporter.js
import { useState } from "react";
import { PDFDocument, rgb } from "pdf-lib";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from "@capacitor/core";
import { useImageSettings } from '../context/AppSettingsContext';
export const usePDFExporter = () => {
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  
  const [pdfBlob, setPdfBlob] = useState(null);
  const [showPdfModal, setShowPdfModal] = useState(false);
const { settings } = useImageSettings();
  // Improved compression function

  // PDF Export function (Grid View)
  const handleExportPDF = async  (data, currentPage, paginatedItems, sortOption) => {
    //console.log("data",data);

    const snapshotData = data ?? paginatedItems.map(item => ({
    tagno: item.tagno,
    cleanUrl: item.blobUrl,
    gross_wt: item.gross_orig,
    Netwt: item.netwt_new,
    designname: item.designName,
    itemname: item.itemtype_name,
    purity: item.purity,
    mc_type: item.mctype,            // ADD
  making_charge: item.makingcharge, // ADD
  }));
    //console.log("pdfdata=", snapshotData);

    if (!snapshotData.length) {
      alert("⚠️ Image not available for this page.");
      return;
    }

    const snapshotPage = currentPage;

    if (!snapshotData.length) {
      alert("⚠️ Image not available for this page.");
      return;
    }

    setExporting(true);

    const pdfDoc = await PDFDocument.create();
    const pageWidth = 595.28; // A4 width in points
    const pageHeight = 841.89; // A4 height in points

    const itemsPerRow = 5;
    const rowsPerPage = 5;
    const cellWidth = 100;
    const cellHeight = 120;
    const marginX = 20;
    const marginY = 20;
    const spacingX = 4;
    const spacingY = 10;

    let x = marginX;
    let y = pageHeight - marginY - cellHeight;
    let rowCount = 0;
    let pageRowCount = 0;
    let page = pdfDoc.addPage([pageWidth, pageHeight]);

    // Improved compression function
    const compressImage = async (url) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          const MAX_WIDTH = 800;
          const MAX_HEIGHT = 1000;

          let scale = Math.min(
            MAX_WIDTH / img.width,
            MAX_HEIGHT / img.height,
            1
          );
          const canvas = document.createElement("canvas");
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;

          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.95); // higher quality
        };
        img.onerror = () => resolve(null);
        img.src = url;
      });
    };

    //let sortedItems = [...currentPageArray.valid];
    let sortedItems = snapshotData;
    const firstTag = sortedItems[0]?.tagno;
    const isNumericTagno = /^\d+$/.test(firstTag);

    if (sortOption === "tagno") {
      if (isNumericTagno) {
        sortedItems.sort(
          (a, b) => parseInt(a.tagno, 10) - parseInt(b.tagno, 10)
        );
      }
    } else if (sortOption === "gross") {
      sortedItems.sort((a, b) => (a.gross_wt || 0) - (b.gross_wt || 0));
    } else if (sortOption === "netwt") {
      sortedItems.sort((a, b) => (a.Netwt || 0) - (b.Netwt || 0));
    }else if (sortOption === "mrp") {
  sortedItems.sort((a, b) => (parseFloat(a.making_charge) || 0) - (parseFloat(b.making_charge) || 0));
}

    for (let i = 0; i < sortedItems.length; i++) {
      const { tagno, cleanUrl, gross_wt } = sortedItems[i];
      const gross_orig = gross_wt; // reuse for consistency
      const blobUrl = cleanUrl; // rename so rest of code works unchanged
      if (!blobUrl) continue;

      try {
        await new Promise((res) => setTimeout(res, 0)); // Yield thread

        const blob = await compressImage(blobUrl);
        if (!blob) continue;

        const imgBytes = await blob.arrayBuffer();
        const img = await pdfDoc.embedJpg(imgBytes);

        // Manual scaling calculation
        const aspectRatio = img.width / img.height;
        let scaledWidth = cellWidth;
        let scaledHeight = scaledWidth / aspectRatio;
        if (scaledHeight > cellHeight - 20) {
          scaledHeight = cellHeight - 20;
          scaledWidth = scaledHeight * aspectRatio;
        }

        const offsetX = x + (cellWidth - scaledWidth) / 2;
        const offsetY = y + (cellHeight - 20 - scaledHeight) / 2 + 10;

        page.drawImage(img, {
          x: offsetX,
          y: offsetY,
          width: scaledWidth,
          height: scaledHeight,
        });

//         page.drawText(
//           `${tagno} \t\t\t ${parseFloat(gross_orig || 0).toFixed(3)}`,
//           {
//             x: x + 2,
//             y: y + 2,
//             size: 8,
//             color: rgb(0, 0, 0),
//           }
//         );
// const { making_charge, mc_type } = sortedItems[i];
// const bottomText = mc_type === "PIECE COST"
//   ? `${tagno}  ${parseFloat(making_charge || 0).toFixed(2)}`
//   : `${tagno}  ${parseFloat(gross_orig || 0).toFixed(3)}`;

// page.drawText(bottomText, {
//   x: x + 2,
//   y: y + 2,
//   size: 8,
//   color: rgb(0, 0, 0),
// });

const { making_charge } = sortedItems[i];
const bottomText = settings.pdfmrp
  ? `${tagno} \t\t\t ${parseFloat(making_charge || 0).toFixed(0)}`
  : `${tagno} \t\t\t ${parseFloat(gross_orig || 0).toFixed(3)}`;

page.drawText(bottomText, {
  x: x + 2,
  y: y + 2,
  size: 8,
  color: rgb(0, 0, 0),
});
        x += cellWidth + spacingX;
        rowCount++;

        if (rowCount === itemsPerRow) {
          x = marginX;
          y -= cellHeight + spacingY;
          rowCount = 0;
          pageRowCount++;
        }

        if (pageRowCount === rowsPerPage) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          x = marginX;
          y = pageHeight - marginY - cellHeight;
          pageRowCount = 0;
        }

        //setExportProgress(Math.round(((i + 1) / paginatedItems.length) * 100));
        setExportProgress(Math.round(((i + 1) / snapshotData.length) * 100));
      } catch (error) {
        console.warn(`⚠️ Failed to render item ${i + 1}`, error);
      }
    }

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });

    // 🔸 Instead of saving immediately:
    setPdfBlob(blob);
    setShowPdfModal(true);
  };

  // PDF Export function (Single View with Data)
  const handleExportPDFwithData = async (data, paginatedItems, sortOption) => {
    //console.log('data',data,'item',paginatedItems);
    
    const snapshotData = data ?? paginatedItems.map(item => ({
    tagno: item.tagno,
    cleanUrl: item.blobUrl,
    gross_wt: item.gross_orig,
    Netwt: item.netwt_new,
    designname: item.designName,
    itemname: item.itemtype_name,
    purity_name: item.purity_name,
    mc_type: item.mctype,           // ADD
  making_charge: item.makingcharge, // ADD
  }));
    //console.log('snap',snapshotData);

    if (!snapshotData.length) {
      alert("⚠️ Image not available for this page.");
      return;
    }

    setExporting(true);

    const pdfDoc = await PDFDocument.create();
    const pageWidth = 595.28; // A4 width in points
    const pageHeight = 841.89; // A4 height in points

    // Same compression as handleExportPDF
    const compressImage = async (url) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          const MAX_WIDTH = 800;
          const MAX_HEIGHT = 1000;

          let scale = Math.min(
            MAX_WIDTH / img.width,
            MAX_HEIGHT / img.height,
            1
          );
          const canvas = document.createElement("canvas");
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;

          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.95); // Same quality as handleExportPDF
        };
        img.onerror = () => resolve(null);
        img.src = url;
      });
    };

    // Sort items based on sortOption
    let sortedItems = [...snapshotData];
    const firstTag = sortedItems[0]?.tagno;
    const isNumericTagno = /^\d+$/.test(firstTag);

    if (sortOption === "tagno") {
      if (isNumericTagno) {
        sortedItems.sort(
          (a, b) => parseInt(a.tagno, 10) - parseInt(b.tagno, 10)
        );
      }
    } else if (sortOption === "gross") {
      sortedItems.sort((a, b) => (a.gross_wt || 0) - (b.gross_wt || 0));
    } else if (sortOption === "netwt") {
      sortedItems.sort((a, b) => (a.Netwt || 0) - (b.Netwt || 0));
    }else if (sortOption === "mrp") {
  sortedItems.sort((a, b) => (parseFloat(a.making_charge) || 0) - (parseFloat(b.making_charge) || 0));
}

    // Process each item on a separate page
    for (let i = 0; i < sortedItems.length; i++) {
      const { tagno, cleanUrl, gross_wt, Netwt, itemname, designname, purity_name , mc_type, making_charge} =
        sortedItems[i];
      const blobUrl = cleanUrl;

      if (!blobUrl) continue;

      try {
        await new Promise((res) => setTimeout(res, 0)); // Yield thread

        const blob = await compressImage(blobUrl);
        if (!blob) continue;

        const imgBytes = await blob.arrayBuffer();
        const img = await pdfDoc.embedJpg(imgBytes);

        // Create new page for each item
        const page = pdfDoc.addPage([pageWidth, pageHeight]);

        // Calculate image dimensions (centered, max 400x500)
        const maxImgWidth = 400;
        const maxImgHeight = 500;
        const aspectRatio = img.width / img.height;

        let imgWidth = maxImgWidth;
        let imgHeight = imgWidth / aspectRatio;

        if (imgHeight > maxImgHeight) {
          imgHeight = maxImgHeight;
          imgWidth = imgHeight * aspectRatio;
        }

        // Center image horizontally, position from top
        const imgX = (pageWidth - imgWidth) / 2;
        const imgY = pageHeight - 100 - imgHeight; // 100pt from top

        // Draw border around image
        page.drawRectangle({
          x: imgX - 5,
          y: imgY - 5,
          width: imgWidth + 10,
          height: imgHeight + 10,
          borderColor: rgb(0.7, 0.55, 0.3), // Golden border
          borderWidth: 2,
        });

        // Draw image
        page.drawImage(img, {
          x: imgX,
          y: imgY,
          width: imgWidth,
          height: imgHeight,
        });

        // Draw item name below image (centered)
        const itemNameText = itemname || "ITEM NAME";
        const itemNameFontSize = 16;
        const itemNameWidth = itemNameText.length * (itemNameFontSize * 0.5); // Approximate width
        const itemNameX = (pageWidth - itemNameWidth) / 2.2;
        const itemNameY = imgY - 30;

        page.drawText(`${String(tagno)}-${itemNameText}`.toUpperCase(), {
          x: itemNameX,
          y: itemNameY,
          size: itemNameFontSize,
          color: rgb(0, 0, 0),
        });

        // Draw table below item name (label | value format)
        const tableY = itemNameY - 60;
        const tableX = (pageWidth - 320) / 2; // Center table
        const tableWidth = 320;
        const rowHeight = 25;
        const labelColWidth = 160;
        const valueColWidth = 160;

        // Prepare data
        const tagnoValue = tagno || "";
        const grosswtValue = parseFloat(gross_wt || 0).toFixed(3);
        const netwtValue = parseFloat(Netwt || 0).toFixed(3);
        const design = designname || "";
        const purity = purity_name || "";
// NEW CODE - Build dynamic fields array based on settings
const fieldsToShow = [];

if (settings.pdfdesign) {
  fieldsToShow.push({ label: 'Design', value: design.toString() });
}
if (settings.pdfgrossWt) {
  fieldsToShow.push({ label: 'GROSS WT', value: grosswtValue });
}
if (settings.pdfpurity) {
  fieldsToShow.push({ label: 'PURITY', value: purity.toString() });
}
if (settings.pdfnetWt) {
  fieldsToShow.push({ label: 'NET WT', value: netwtValue });
}
if (settings.pdfmrp) {
  const { mc_type, making_charge } = sortedItems[i];
  if (mc_type === "PIECE COST") {
    const mrpValue = parseFloat(making_charge || 0).toFixed(2);
    fieldsToShow.push({ label: 'MRP', value: mrpValue });
  }
}
const rowCount = fieldsToShow.length;
// If no fields to show, skip table drawing
if (rowCount === 0) continue;
        // // Draw outer border
        // page.drawRectangle({
        //   x: tableX,
        //   y: tableY - rowHeight * 2,
        //   width: tableWidth,
        //   height: rowHeight * 2,
        //   borderColor: rgb(0.7, 0.55, 0.3),
        //   borderWidth: 2,
        // });
// Draw outer border with dynamic height
page.drawRectangle({
  x: tableX,
  y: tableY - rowHeight * rowCount,
  width: tableWidth,
  height: rowHeight * rowCount,
  borderColor: rgb(0.7, 0.55, 0.3),
  borderWidth: 2,
});
        // // Draw vertical line to separate label and value columns
        // page.drawLine({
        //   start: { x: tableX + labelColWidth, y: tableY },
        //   end: { x: tableX + labelColWidth, y: tableY - rowHeight * 2 },
        //   color: rgb(0.7, 0.55, 0.3),
        //   thickness: 1,
        // });
// Draw vertical line to separate label and value columns
page.drawLine({
  start: { x: tableX + labelColWidth, y: tableY },
  end: { x: tableX + labelColWidth, y: tableY - rowHeight * rowCount },
  color: rgb(0.7, 0.55, 0.3),
  thickness: 1,
});

// Draw rows dynamically
fieldsToShow.forEach((field, index) => {
  // Draw horizontal line between rows (except after last row)
  if (index < fieldsToShow.length - 1) {
    page.drawLine({
      start: { x: tableX, y: tableY - rowHeight * (index + 1) },
      end: { x: tableX + tableWidth, y: tableY - rowHeight * (index + 1) },
      color: rgb(0.7, 0.55, 0.3),
      thickness: 1,
    });
  }

  // Draw label
  page.drawText(field.label, {
    x: tableX + 15,
    y: tableY - rowHeight * index - rowHeight / 2 - 3,
    size: 12,
    color: rgb(0, 0, 0),
  });

  // Draw value
  page.drawText(field.value, {
    x: tableX + labelColWidth + 15,
    y: tableY - rowHeight * index - rowHeight / 2 - 3,
    size: 12,
    color: rgb(0, 0, 0),
  });
});
        // // Draw horizontal lines between rows
        // page.drawLine({
        //   start: { x: tableX, y: tableY - rowHeight },
        //   end: { x: tableX + tableWidth, y: tableY - rowHeight },
        //   color: rgb(0.7, 0.55, 0.3),
        //   thickness: 1,
        // });

        // page.drawLine({
        //   start: { x: tableX, y: tableY - rowHeight * 2 },
        //   end: { x: tableX + tableWidth, y: tableY - rowHeight * 2 },
        //   color: rgb(0.7, 0.55, 0.3),
        //   thickness: 1,
        // });
        // page.drawLine({
        //   start: { x: tableX, y: tableY - rowHeight * 3 },
        //   end: { x: tableX + tableWidth, y: tableY - rowHeight * 3 },
        //   color: rgb(0.7, 0.55, 0.3),
        //   thickness: 1,
        // });

        // // Row 1: TAGNO | value
        // page.drawText("TAGNO", {
        //   x: tableX + 15,
        //   y: tableY - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        // page.drawText(tagnoValue.toString(), {
        //   x: tableX + labelColWidth + 15,
        //   y: tableY - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        // Row 1: designname | value
        // page.drawText("Design", {
        //   x: tableX + 15,
        //   y: tableY - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        // page.drawText(design.toString(), {
        //   x: tableX + labelColWidth + 15,
        //   y: tableY - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });
        // // Row 2: GROSS WT | value
        // page.drawText("GROSS WT", {
        //   x: tableX + 15,
        //   y: tableY - rowHeight - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        // page.drawText(grosswtValue, {
        //   x: tableX + labelColWidth + 15,
        //   y: tableY - rowHeight - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        // Row 3: NET WT | value
        // page.drawText("NET WT", {
        //   x: tableX + 15,
        //   y: tableY - rowHeight * 2 - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        // page.drawText(netwtValue, {
        //   x: tableX + labelColWidth + 15,
        //   y: tableY - rowHeight * 2 - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });
        // page.drawText("PURITY", {
        //   x: tableX + 15,
        //   y: tableY - rowHeight * 3 - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        // page.drawText(purity_name.toString(), {
        //   x: tableX + labelColWidth + 15,
        //   y: tableY - rowHeight * 3 - rowHeight / 2 - 3,
        //   size: 12,
        //   color: rgb(0, 0, 0),
        // });

        setExportProgress(Math.round(((i + 1) / sortedItems.length) * 100));
      } catch (error) {
        console.warn(`⚠️ Failed to render item ${i + 1}`, error);
      }
    }

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });

    setPdfBlob(blob);
    setShowPdfModal(true);
    setExporting(false);
  };

  // Save PDF function
   const handleSavePDF = async (fileName) => {
      return new Promise((resolve, reject) => {
        if (!pdfBlob) return resolve();
        const finalName = fileName.endsWith(".pdf")
          ? fileName
          : `${fileName}.pdf`;
  
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64Data = reader.result.split(",")[1];
          try {
            await Filesystem.writeFile({
              path: finalName,
              data: base64Data,
              directory: Directory.Documents,
              recursive: true,
            });
            alert("✅ PDF saved to Documents folder.");
            resolve(); // <-- VERY IMPORTANT
          } catch (error) {
            alert("❌ Failed to save PDF: " + error.message);
            reject(error);
          } finally {
            // setShowPdfModal(false);
            // setPdfBlob(null);
            setExporting(false);
            setExportProgress(0);
          }
        };
        reader.onerror = reject;
        reader.readAsDataURL(pdfBlob);
      });
    };

  // Share PDF function
  const handleSharePDF = async (fileName) => {
    if (!pdfBlob) return;

    const finalName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
let storeData = null;

try {
  const { value } = await Preferences.get({ key: 'storeData' });
  storeData = value ? JSON.parse(value) : null;
} catch (e) {
  storeData = null;
}

const jewellerName = storeData?.Name || "KUMUDU IMAGE APP";

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Data = reader.result.split(",")[1];
      try {
        await Filesystem.writeFile({
          path: finalName,
          data: base64Data,
          directory: Directory.Cache,
          recursive: true,
        });

        const uriResult = await Filesystem.getUri({
          directory: Directory.Cache,
          path: finalName,
        });

        await Share.share({
          title: "Share PDF",
          text: `*Greeting from ${jewellerName}*`,
          files: [uriResult.uri],
        });
      } catch (error) {
        alert("❌ Failed to share PDF: " + error.message);
      } finally {
        //setShowPdfModal(false);
        //setPdfBlob(null);
        setExporting(false);
        setExportProgress(0);
      }
    };

    reader.readAsDataURL(pdfBlob);
  };

// const handleSavePDF = async (fileName) => {
//     if (!pdfBlob) return;

//     const finalName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;

//     // 👉 If running in Browser
//     if (!Capacitor.isNativePlatform()) {
//       try {
//         const url = URL.createObjectURL(pdfBlob);
//         const a = document.createElement("a");
//         a.href = url;
//         a.download = finalName;
//         document.body.appendChild(a);
//         a.click();
//         document.body.removeChild(a);
//         URL.revokeObjectURL(url);

//         alert("✅ PDF downloaded in browser.");
//       } catch (error) {
//         alert("❌ Browser download failed: " + error.message);
//       } finally {
//         setShowPdfModal(false);
//         setPdfBlob(null);
//         setExporting(false);
//         setExportProgress(0);
//       }

//       return; // prevent device logic from running
//     }

//     // 👉 If running on Device (iOS/Android)
//     const reader = new FileReader();
//     reader.onloadend = async () => {
//       const base64Data = reader.result.split(",")[1];
//       try {
//         await Filesystem.writeFile({
//           path: finalName,
//           data: base64Data,
//           directory: Directory.Documents,
//           recursive: true,
//         });

//         alert("✅ PDF saved to Documents folder.");
//       } catch (error) {
//         alert("❌ Failed to save PDF: " + error.message);
//       } finally {
//         setShowPdfModal(false);
//         setPdfBlob(null);
//         setExporting(false);
//         setExportProgress(0);
//       }
//     };

//     reader.readAsDataURL(pdfBlob);
//   };



  return {
    exporting,
    setExporting,
    exportProgress,
    setExportProgress,
    pdfBlob,
    setPdfBlob,
    showPdfModal,
    setShowPdfModal,
    handleExportPDF,
    handleExportPDFwithData,
    handleSavePDF,
    handleSharePDF,
  };
};