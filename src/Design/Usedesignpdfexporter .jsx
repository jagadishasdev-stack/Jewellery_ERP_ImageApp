// src/hooks/useDesignPDFExporter.js
import { useState } from "react";
import { PDFDocument, rgb } from "pdf-lib";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export const useDesignPDFExporter = () => {
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [pdfBlob, setPdfBlob] = useState(null);
  const [showPdfModal, setShowPdfModal] = useState(false);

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

        canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.95);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  };

  // PDF Export function (Grid View) - 3 images per row
  const handleExportPDF = async (selectedDesigns, itemName) => {
    if (!selectedDesigns.length) {
      alert("⚠️ No images selected.");
      return;
    }

    setExporting(true);
    setExportProgress(0);

    try {
      const pdfDoc = await PDFDocument.create();
      const pageWidth = 595.28; // A4 width in points
      const pageHeight = 841.89; // A4 height in points

      const itemsPerRow = 3; // Changed from 5 to 3
      const rowsPerPage = 3;
      const cellWidth = 160; // Increased from 100
      const cellHeight = 200; // Increased from 120
      const marginX = 35;
      const marginY = 40;
      const spacingX = 10;
      const spacingY = 15;

      let x = marginX;
      let y = pageHeight - marginY - cellHeight;
      let rowCount = 0;
      let pageRowCount = 0;
      let page = pdfDoc.addPage([pageWidth, pageHeight]);

      // Add heading at the top of first page
      page.drawText(itemName.toUpperCase(), {
        x: pageWidth / 2 - (itemName.length * 6), // Approximate centering
        y: pageHeight - 30,
        size: 16,
        color: rgb(0, 0, 0),
      });

      for (let i = 0; i < selectedDesigns.length; i++) {
        const { name, url, description } = selectedDesigns[i];
        if (!url) continue;

        try {
          await new Promise((res) => setTimeout(res, 0)); // Yield thread

          const blob = await compressImage(url);
          if (!blob) continue;

          const imgBytes = await blob.arrayBuffer();
          const img = await pdfDoc.embedJpg(imgBytes);

          // Manual scaling calculation for larger images
          const aspectRatio = img.width / img.height;
          let scaledWidth = cellWidth - 10;
          let scaledHeight = scaledWidth / aspectRatio;
          if (scaledHeight > cellHeight - 40) {
            scaledHeight = cellHeight - 40;
            scaledWidth = scaledHeight * aspectRatio;
          }

          const offsetX = x + (cellWidth - scaledWidth) / 2;
          const offsetY = y + (cellHeight - 40 - scaledHeight) / 2 + 25;

          page.drawImage(img, {
            x: offsetX,
            y: offsetY,
            width: scaledWidth,
            height: scaledHeight,
          });

          // Draw design name below image
          const designText = description || name;
          const textWidth = designText.length * 4; // Approximate width
          page.drawText(designText, {
            x: x + (cellWidth - textWidth) / 2,
            y: y + 5,
            size: 9,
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
            // Add heading on new page too
            page.drawText(itemName.toUpperCase(), {
              x: pageWidth / 2 - (itemName.length * 6),
              y: pageHeight - 30,
              size: 16,
              color: rgb(0, 0, 0),
            });
            x = marginX;
            y = pageHeight - marginY - cellHeight;
            pageRowCount = 0;
          }

          setExportProgress(Math.round(((i + 1) / selectedDesigns.length) * 100));
        } catch (error) {
          console.warn(`⚠️ Failed to render item ${i + 1}`, error);
        }
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });

      setPdfBlob(blob);
      setShowPdfModal(true);
    } catch (error) {
      console.error("PDF generation failed:", error);
      alert("❌ Failed to generate PDF: " + error.message);
    } finally {
      setExporting(false);
    }
  };

  // PDF Export function (Single View) - One image per page
  const handleExportPDFwithData = async (selectedDesigns, itemName) => {
    if (!selectedDesigns.length) {
      alert("⚠️ No images selected.");
      return;
    }

    setExporting(true);

    const pdfDoc = await PDFDocument.create();
    const pageWidth = 595.28; // A4 width in points
    const pageHeight = 841.89; // A4 height in points

    // Process each item on a separate page
    for (let i = 0; i < selectedDesigns.length; i++) {
      const { name, url, description } = selectedDesigns[i];

      if (!url) continue;

      try {
        await new Promise((res) => setTimeout(res, 0)); // Yield thread

        const blob = await compressImage(url);
        if (!blob) continue;

        const imgBytes = await blob.arrayBuffer();
        const img = await pdfDoc.embedJpg(imgBytes);

        // Create new page for each item
        const page = pdfDoc.addPage([pageWidth, pageHeight]);

        // Calculate image dimensions (centered, larger size)
        const maxImgWidth = 500; // Increased from 400
        const maxImgHeight = 650; // Increased from 500
        const aspectRatio = img.width / img.height;

        let imgWidth = maxImgWidth;
        let imgHeight = imgWidth / aspectRatio;

        if (imgHeight > maxImgHeight) {
          imgHeight = maxImgHeight;
          imgWidth = imgHeight * aspectRatio;
        }

        // Center image horizontally, position from top
        const imgX = (pageWidth - imgWidth) / 2;
        const imgY = pageHeight - 80 - imgHeight; // 80pt from top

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

        // Draw heading and design name below image (centered)
        const designText = `${itemName} - ${description || name}`;
        const designFontSize = 14;
        const designTextWidth = designText.length * (designFontSize * 0.5);
        const designTextX = (pageWidth - designTextWidth) / 2;
        const designTextY = imgY - 35;

        page.drawText(designText.toUpperCase(), {
          x: designTextX,
          y: designTextY,
          size: designFontSize,
          color: rgb(0, 0, 0),
        });

        setExportProgress(Math.round(((i + 1) / selectedDesigns.length) * 100));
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

      // Check if running in browser (web)
      const isWeb = !window.Capacitor || !window.Capacitor.isNativePlatform();

      if (isWeb) {
        // Browser download
        try {
          const url = URL.createObjectURL(pdfBlob);
          const a = document.createElement("a");
          a.href = url;
          a.download = finalName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          alert("✅ PDF downloaded.");
          resolve();
        } catch (error) {
          alert("❌ Browser download failed: " + error.message);
          reject(error);
        } finally {
          setExporting(false);
          setExportProgress(0);
        }
      } else {
        // Mobile device save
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
            resolve();
          } catch (error) {
            alert("❌ Failed to save PDF: " + error.message);
            reject(error);
          } finally {
            setExporting(false);
            setExportProgress(0);
          }
        };
        reader.onerror = reject;
        reader.readAsDataURL(pdfBlob);
      }
    });
  };

  // Share PDF function
  const handleSharePDF = async (fileName) => {
    if (!pdfBlob) return;

    const finalName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;

    // Check if running in browser (web)
    const isWeb = !window.Capacitor || !window.Capacitor.isNativePlatform();

    if (isWeb) {
      // Browser - try Web Share API if available, otherwise download
      if (navigator.share && navigator.canShare) {
        try {
          const file = new File([pdfBlob], finalName, { type: "application/pdf" });
          await navigator.share({
            title: "Share PDF",
            text: "Here is the generated PDF.",
            files: [file],
          });
        } catch (error) {
          // If share fails or is cancelled, fall back to download
          console.log("Share cancelled or failed, downloading instead");
          const url = URL.createObjectURL(pdfBlob);
          const a = document.createElement("a");
          a.href = url;
          a.download = finalName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      } else {
        // Web Share API not available, just download
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = finalName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        alert("✅ PDF downloaded.");
      }
      setExporting(false);
      setExportProgress(0);
    } else {
      // Mobile device share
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
            text: "Here is the generated PDF.",
            files: [uriResult.uri],
          });
        } catch (error) {
          alert("❌ Failed to share PDF: " + error.message);
        } finally {
          setExporting(false);
          setExportProgress(0);
        }
      };

      reader.readAsDataURL(pdfBlob);
    }
  };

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