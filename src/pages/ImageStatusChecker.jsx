import React, { useEffect, useRef, useState } from "react";
// Add new imports at the top
import axios from "axios";

import { useAppContext } from "../context/AppContext";
import { useImageStatus } from "../context/ImageStatusContext";
import {
  Box,
  Button,
  CircularProgress,
  Typography,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  IconButton,
  TextField,
  LinearProgress,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import Pagination from "@mui/material/Pagination";
import CheckIcon from "@mui/icons-material/Check";
import { Clipboard } from "@capacitor/clipboard";
import { PDFDocument, rgb } from 'pdf-lib';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isIOS, isAndroid } from "../utils/platform";
import * as XLSX from 'xlsx';
import DateFilterDialog from '../components/DateFilterDialog';
const FLAGS = [
  { label: "Sold Stock", value: "S" },
  { label: "Current Stock", value: "N" },
  { label: "Deleted Stock", value: "D" },
  { label: "Custom Date", value: "CUSTOM" }, // ✅ ADD THIS
];

const PAGE_SIZE = 100;

const checkImageExists = async (url) => {
  if (!url) return false;
  
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      //clearTimeout(timeout);
      resolve(true);
    };
    
    img.onerror = () => {
      //clearTimeout(timeout);
      resolve(false);
    };
    
    img.src = url;
  });
};
const ImageStatusChecker = () => {
  const { getFlagWiseStock } = useAppContext();
 const today = new Date().toISOString().split("T")[0];
  const [copyAllDone, setCopyAllDone] = useState(false);
  const [copiedTag, setCopiedTag] = useState(null);
  const [tempFlag, setTempFlag] = useState("N"); // For dialog radio selection
  const [actualFlag, setActualFlag] = useState("N"); // Tracks the real flag for API calls
const [selectedFlag, setSelectedFlag] = useState("N"); // Tracks what's shown in dropdown
  const [allTags, setAllTags] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const cancelTokenRef = useRef({ cancelled: false });
const [reportMode, setReportMode] = useState('missing'); // 'missing' or 'available'
const [allVerifiedItems, setAllVerifiedItems] = useState([]); // Store all verified items
  const [availableItems, setAvailableItems] = useState([]);
  const [notAvailableItems, setNotAvailableItems] = useState([]);
  const [displayItems, setDisplayItems] = useState([]);
  const [mode, setMode] = useState("not_available");
const [exportFileType, setExportFileType] = useState('pdf'); // 'pdf' or 'excel'
const [showDateDialog, setShowDateDialog] = useState(false);
const [tempFromDate, setTempFromDate] = useState(today);
const [tempToDate, setTempToDate] = useState(today);
const [fromDate, setFromDate] = useState(today);
const [toDate, setToDate] = useState(today);
const [isProcessingAll, setIsProcessingAll] = useState(false);
const [processingProgress, setProcessingProgress] = useState({ current: 0, total: 0 });
const [failedItems, setFailedItems] = useState([]);
const [cancelBulkProcess, setCancelBulkProcess] = useState({ cancelled: false });
const [pdfBlob, setPdfBlob] = useState(null);
const [showSaveModal, setShowSaveModal] = useState(false);
const [selectedMetal, setSelectedMetal] = useState("");
const [selectedItemtype, setSelectedItemtype] = useState("");
const [selectedDesign, setSelectedDesign] = useState("");
const [metals, setMetals] = useState([]);
const [itemTypes, setItemTypes] = useState([]);
const [designs, setDesigns] = useState([]);
const [selectedFloor, setSelectedFloor] = useState(""); // ✅ ADD THIS
const [floors, setFloors] = useState([]); // ✅ ADD THIS
//console.log('metal',metals);

// Update the useImageStatus destructuring
const { 
  clearItems, 
  addItemsByTags, 
  fetchMasterData, 
  fetchDesigns: fetchDesignsFromContext, 
  getFilteredItemTypes,
  masterData 
} = useImageStatus();

// Add useEffect to fetch master data on component mount
// Add useEffect to fetch master data on component mount
useEffect(() => {
  const loadMasterData = async () => {
    const data = await fetchMasterData();
    if (data && data.metals) {
      // Sort metals alphabetically
      const sortedMetals = [...data.metals].sort((a, b) => 
        a.name.localeCompare(b.name)
      );
      setMetals(sortedMetals);
      
      // SET FIRST METAL AS DEFAULT
      if (sortedMetals.length > 0) {
        setSelectedMetal(sortedMetals[0].id);
      }
    }
    
    // ✅ ADD FLOOR DATA LOADING
    if (data && data.floors) {
      // Sort floors alphabetically
      const sortedFloors = [...data.floors].sort((a, b) => 
        a.name.localeCompare(b.name)
      );
      setFloors(sortedFloors);
    }
  };
  
  loadMasterData();
}, []);
// Add useEffect to update item types when metal changes
useEffect(() => {
  if (masterData) {
    const filtered = getFilteredItemTypes(selectedMetal);
    const sorted = [...filtered].sort((a, b) => 
      a.name.localeCompare(b.name)
    );
    setItemTypes(sorted);
    
    // Reset dependent filters
    setSelectedItemtype("");
    setSelectedDesign("");
    setDesigns([]);
  }
}, [selectedMetal, masterData]);
// Add useEffect to fetch designs when itemtype changes
useEffect(() => {
  const loadDesigns = async () => {
    if (selectedItemtype) {
      const fetchedDesigns = await fetchDesignsFromContext(selectedItemtype);
      setDesigns(fetchedDesigns);
      setSelectedDesign("");
    } else {
      setDesigns([]);
      setSelectedDesign("");
    }
  };
  
  loadDesigns();
}, [selectedItemtype]);

  // Fetch tag list when flag changes
  useEffect(() => {
    const fetchTags = async () => {
      setLoading(true);
      cancelTokenRef.current.cancelled = true;
      cancelTokenRef.current = { cancelled: false };

      // Reset everything
      clearItems();
      setAllTags([]);
      setCurrentPage(1);
      setAvailableItems([]);
      setNotAvailableItems([]);
      setDisplayItems([]);

      try {
        // const tags = await getFlagWiseStock(selectedFlag);
        // if (Array.isArray(tags)) {
        //   setAllTags(tags);
        if (actualFlag === "N") {
  // Fetch for N, E, F and merge results
  const flagsToFetch = ["N", "E", "F"];
  let combinedTags = [];
  for (const flag of flagsToFetch) {
    const tags = await getFlagWiseStock(flag);
    if (Array.isArray(tags)) {
      combinedTags = [...combinedTags, ...tags];
    }
  }
  setAllTags(combinedTags);
} else {
  // Normal single flag
  const tags = await getFlagWiseStock(actualFlag);
  if (Array.isArray(tags)) {
    setAllTags(tags);
  }
}

        
      } catch (err) {
        console.error("Failed to fetch tags", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTags();
    return () => {
      cancelTokenRef.current.cancelled = true;
    };
  }, [actualFlag]);

const handleDateFilter = async (flag, fromDate, toDate) => {
  if (!fromDate || !toDate) {
    alert("Please select both From and To dates");
    return;
  }

  setLoading(true);
  clearItems();
  setAllTags([]);
  setCurrentPage(1);
  setAvailableItems([]);
  setNotAvailableItems([]);
  setDisplayItems([]);
  setAllVerifiedItems([]);

  try {
    let tags = [];

    if (flag === "N") {
      const flagsToFetch = ["N", "E", "F"];
      const results = await Promise.all(
        flagsToFetch.map(f => getFlagWiseStock(f, fromDate, toDate, 1))
      );
      tags = results.flat().filter(Boolean);
    } else {
      const result = await getFlagWiseStock(flag, fromDate, toDate, 1);
      tags = Array.isArray(result) ? result : [];
    }

    setAllTags(tags);
  } catch (err) {
    console.error("Failed to fetch date-wise tags", err);
  } finally {
    setLoading(false);
  }
};

const handleFlagChange = (value) => {
  if (value === "CUSTOM") {
    setShowDateDialog(true);
  } else {
    setSelectedFlag(value);
    setActualFlag(value); // ✅ Update actual flag too
  }
};


  // Fetch and validate items when page or allTags change
 

  const handleCopy = async (tagnos) => {
    const stringToCopy = Array.isArray(tagnos) ? tagnos.join("\n") : tagnos;
    await Clipboard.write({ string: stringToCopy });

    if (Array.isArray(tagnos)) {
      setCopyAllDone(true);
      setTimeout(() => setCopyAllDone(false), 1500);
    } else {
      setCopiedTag(tagnos);
      setTimeout(() => setCopiedTag(null), 1500);
    }
  };



const processAllInChunks = async () => {
  const CHUNK_SIZE = 150;
  const totalTags = allTags.length;
  
  if (totalTags === 0) {
    alert("No tags to process");
    return;
  }

  // Reset and start processing
  setIsProcessingAll(true);
  setFailedItems([]);
  setAvailableItems([]);
  setNotAvailableItems([]);
  setAllVerifiedItems([]);
  setCancelBulkProcess({ cancelled: false });
  cancelTokenRef.current.cancelled = false;
  setProcessingProgress({ current: 0, total: totalTags });
  setCurrentPage(1); // Reset to first page

  const allFailedItems = [];
  const allAvailableItemsList = [];
  
  // Build filters object
  const filters = {
    metal: selectedMetal || null,
    itemtype: selectedItemtype || null,
    design: selectedDesign || null,
    floor: selectedFloor || null,
  };

  try {
    // Process in chunks
    for (let i = 0; i < totalTags; i += CHUNK_SIZE) {
      if (cancelBulkProcess.cancelled || cancelTokenRef.current.cancelled) {
        setIsProcessingAll(false);
        break;
      }

      const chunkTags = allTags.slice(i, i + CHUNK_SIZE);
      const chunkEnd = Math.min(i + CHUNK_SIZE, totalTags);

      setProcessingProgress({ current: chunkEnd, total: totalTags });

      try {
        if (cancelTokenRef.current.cancelled) {
          break;
        }
        
        // Fetch data for this chunk WITH FILTERS
        const results = await addItemsByTags(chunkTags, cancelTokenRef, filters);

        // Verify images in smaller batches
        const VERIFY_BATCH_SIZE = 20;
        const checkedItems = [];

        for (let j = 0; j < results.length; j += VERIFY_BATCH_SIZE) {
          if (cancelTokenRef.current.cancelled) {
            break;
          }
          
          const batch = results.slice(j, j + VERIFY_BATCH_SIZE);
          
          const batchResults = await Promise.all(
            batch.map(async (item) => {
              try {
                const exists = await checkImageExists(item.bloburl);
                return { ...item, exists };
              } catch (error) {
                return { ...item, exists: false };
              }
            })
          );
          
          checkedItems.push(...batchResults);
          
          await new Promise(resolve => setTimeout(resolve, 50));
          
          if (cancelTokenRef.current.cancelled) {
            break;
          }
        }

        // Separate failed and available items
        const failedInChunk = checkedItems.filter((item) => !item.exists);
        const availableInChunk = checkedItems.filter((item) => item.exists);
        
        // Add to failed items array
        failedInChunk.forEach(item => {
          allFailedItems.push({
            tagno: item.tagno_alpha || item.tagno,
            itemname: item.itemname || "N/A",
            metal: item.metal || 'N/A',
            designname: item.designname || "N/A",
            grosswt: item.grosswt !== null && item.grosswt !== undefined
              ? Number(item.grosswt).toFixed(3)
              : "N/A",
            netwt: item.netwt !== null && item.netwt !== undefined
              ? Number(item.netwt).toFixed(3)
              : "N/A",
            exists: false
          });
        });

        // Add to available items array
        availableInChunk.forEach(item => {
          allAvailableItemsList.push({
            tagno: item.tagno_alpha || item.tagno,
            itemname: item.itemname || "N/A",
            metal: item.metal || 'N/A',
            designname: item.designname || "N/A",
            grosswt: item.grosswt !== null && item.grosswt !== undefined
              ? Number(item.grosswt).toFixed(3)
              : "N/A",
            netwt: item.netwt !== null && item.netwt !== undefined
              ? Number(item.netwt).toFixed(3)
              : "N/A",
            exists: true
          });
        });

        // ✅ UPDATE STATE IN REAL-TIME for display
        setFailedItems([...allFailedItems]);
        setAvailableItems([...allAvailableItemsList]);
        setNotAvailableItems([...allFailedItems]);
        setAllVerifiedItems([...allFailedItems, ...allAvailableItemsList]);

        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error) {
        console.error(`Error processing chunk ${i}-${chunkEnd}:`, error);
      }
    }

    setFailedItems(allFailedItems);
    setAvailableItems(allAvailableItemsList);
    setNotAvailableItems(allFailedItems);

    // Generate report based on selected mode
    const itemsToReport = reportMode === 'missing' ? allFailedItems : allAvailableItemsList;
    
    if (itemsToReport.length > 0) {
      const blob = await generateFailedItemsReport(itemsToReport, exportFileType, reportMode);
      setPdfBlob(blob);
      setShowSaveModal(true);
    } else {
      const modeText = reportMode === 'missing' ? 'missing' : 'available';
      alert(`Processing complete! No ${modeText} images found. ✅`);
    }
  } catch (error) {
    console.error("Error in bulk processing:", error);
    alert("An error occurred during processing: " + error.message);
  } finally {
    setIsProcessingAll(false);
    setProcessingProgress({ current: 0, total: 0 });
  }
};


const generateExcelReport = async (itemsList, mode = 'missing') => {
  try {
    const excelData = itemsList.map((item, index) => ({
      'Sr. No': index + 1,
      'Tag No': item.tagno || 'N/A',
      'Item Name': item.itemname || 'N/A',
      'Design': item.designname || 'N/A',
      'Metal': item.metal || 'N/A',
      'Gross Wt': item.grosswt || 'N/A',
      'Net Wt': item.netwt || 'N/A'
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);

    worksheet['!cols'] = [
      { wch: 8 },
      { wch: 15 },
      { wch: 30 },
      { wch: 20 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 }
    ];

    const workbook = XLSX.utils.book_new();
    const sheetName = mode === 'missing' ? 'Missing Images' : 'Available Images';
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

    const itemCountLabel = mode === 'missing' ? 'Total Missing Images' : 'Total Available Images';
    const metaData = [
      ['Report Generated', new Date().toLocaleString()],
      [itemCountLabel, itemsList.length],
      ['Flag Type', selectedFlag]
    ];
    const metaSheet = XLSX.utils.aoa_to_sheet(metaData);
    XLSX.utils.book_append_sheet(workbook, metaSheet, 'Report Info');

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    });

    return blob;
  } catch (error) {
    console.error("Error generating Excel:", error);
    alert("Failed to generate Excel. Error: " + error.message);
    throw error;
  }
};

// Update the generateFailedItemsReport to handle both types
const generateFailedItemsReport = async (itemsList, fileType = 'pdf', mode = 'missing') => {
  if (fileType === 'excel') {
    return await generateExcelReport(itemsList, mode);
  }

  const reportTitle = mode === 'missing' ? 'No Image Items Report' : 'Available Image Items Report';

  try {
    const pdfDoc = await PDFDocument.create();
    const pageWidth = 595.28;
    const pageHeight = 841.89;
    
    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let yPosition = pageHeight - 50;
    const margin = 40;
    const lineHeight = 20;

    page.drawText(reportTitle, {
      x: pageWidth / 2 - 80,
      y: yPosition,
      size: 20,
      color: rgb(0.8, 0.2, 0.2),
    });
    yPosition -= 30;

    const dateStr = new Date().toLocaleString();
    page.drawText(`Generated: ${dateStr}`, {
      x: margin,
      y: yPosition,
      size: 10,
      color: rgb(0, 0, 0),
    });
    yPosition -= 15;

    const itemCountLabel = mode === 'missing' ? 'Total Missing image Items' : 'Total Available image Items';
    page.drawText(`${itemCountLabel}: ${itemsList.length}`, {
      x: margin,
      y: yPosition,
      size: 10,
      color: rgb(0, 0, 0),
    });
    yPosition -= 30;
    
    // Table Header
    page.drawText("Sr.", { x: margin, y: yPosition, size: 12, color: rgb(0, 0, 0) });
    page.drawText("Tag No", { x: margin + 40, y: yPosition, size: 12, color: rgb(0, 0, 0) });
    page.drawText("Item Name", { x: margin + 140, y: yPosition, size: 12, color: rgb(0, 0, 0) });
    page.drawText("Design", { x: margin + 280, y: yPosition, size: 12, color: rgb(0, 0, 0) });
    page.drawText("Gross Wt", { x: margin + 380, y: yPosition, size: 12, color: rgb(0, 0, 0) });
    page.drawText("Net Wt", { x: margin + 450, y: yPosition, size: 12, color: rgb(0, 0, 0) });

    yPosition -= 5;
    page.drawLine({
      start: { x: margin, y: yPosition },
      end: { x: pageWidth - margin, y: yPosition },
      color: rgb(0, 0, 0),
      thickness: 1,
    });
    yPosition -= 15;

    itemsList.forEach((item, index) => {
      if (yPosition < 60) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        yPosition = pageHeight - 50;

        page.drawText("Sr.", { x: margin, y: yPosition, size: 12, color: rgb(0, 0, 0) });
        page.drawText("Tag No", { x: margin + 40, y: yPosition, size: 12, color: rgb(0, 0, 0) });
        page.drawText("Item Name", { x: margin + 140, y: yPosition, size: 12, color: rgb(0, 0, 0) });
        page.drawText("Design", { x: margin + 280, y: yPosition, size: 12, color: rgb(0, 0, 0) });
        page.drawText("Gross Wt", { x: margin + 380, y: yPosition, size: 12, color: rgb(0, 0, 0) });
        page.drawText("Net Wt", { x: margin + 450, y: yPosition, size: 12, color: rgb(0, 0, 0) });

        yPosition -= 5;
        page.drawLine({
          start: { x: margin, y: yPosition },
          end: { x: pageWidth - margin, y: yPosition },
          color: rgb(0, 0, 0),
          thickness: 1,
        });
        yPosition -= 15;
      }

      const serialNo = String(index + 1);
      const tagNo = String(item.tagno || "N/A");
      const itemName = String(item.itemname || "N/A").substring(0, 20);
      const designName = String(item.designname || "N/A").substring(0, 15);
      const grossWt = item.grosswt || "N/A";
      const netWt = item.netwt || "N/A";

      page.drawText(serialNo, { x: margin, y: yPosition, size: 9, color: rgb(0, 0, 0) });
      page.drawText(tagNo, { x: margin + 40, y: yPosition, size: 9, color: rgb(0, 0, 0) });
      page.drawText(itemName, { x: margin + 140, y: yPosition, size: 9, color: rgb(0, 0, 0) });
      page.drawText(designName, { x: margin + 280, y: yPosition, size: 9, color: rgb(0, 0, 0) });
      page.drawText(grossWt, { x: margin + 380, y: yPosition, size: 9, color: rgb(0, 0, 0) });
      page.drawText(netWt, { x: margin + 450, y: yPosition, size: 9, color: rgb(0, 0, 0) });

      yPosition -= lineHeight;
    });

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    return blob;

  } catch (error) {
    console.error("Error generating PDF:", error);
    alert("Failed to generate PDF. Error: " + error.message);
    throw error;
  }
};

const handleSavePDF = async () => {
  if (!pdfBlob) {
    alert("No file to save");
    return;
  }

  try {
    const fileExtension = exportFileType === 'excel' ? 'xlsx' : 'pdf';
    const fileName = `No_image_Items_${new Date().getTime()}.${fileExtension}`;

    const isCapacitor = typeof window !== 'undefined' && 
                       window.Capacitor && 
                       window.Capacitor.isNativePlatform();

    if (isCapacitor) {
      // Mobile: Use Capacitor Filesystem
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = reader.result.split(",")[1];
        try {
          await Filesystem.writeFile({
            path: fileName,
            data: base64Data,
            directory: Directory.Documents,
            recursive: true,
          });
          
          setShowSaveModal(false);
         // alert("✅ PDF saved to Documents folder.");
          setPdfBlob(null);
        } catch (error) {
          alert("❌ Failed to save file: " + error.message);
        }
      };
      
      reader.onerror = (error) => {
        alert("❌ Error reading file: " + error);
      };
      
      reader.readAsDataURL(pdfBlob);
    } else {
      // Web: Use browser download
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      setShowSaveModal(false);
      setPdfBlob(null);
    }
  } catch (error) {
    console.error("Error in handleSavePDF:", error);
    alert("❌ Failed to save file: " + error.message);
  }
};

const handleSharePDF = async () => {
  if (!pdfBlob) {
    alert("No file to share");
    return;
  }

  try {
    const fileExtension = exportFileType === 'excel' ? 'xlsx' : 'pdf';
    const fileName = `No_image_Items_${new Date().getTime()}.${fileExtension}`;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Data = reader.result.split(",")[1];
      try {
        await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
          recursive: true,
        });

        const uriResult = await Filesystem.getUri({
          directory: Directory.Cache,
          path: fileName,
        });

        await Share.share({
          title: "Share File",
          text: "Missing Image Items Report",
          files: [uriResult.uri],
        });

        setShowSaveModal(false);
        setPdfBlob(null);
      } catch (error) {
        alert("❌ Failed to share file: " + error.message);
      }
    };

    reader.onerror = (error) => {
      alert("❌ Error reading file: " + error);
    };

    reader.readAsDataURL(pdfBlob);
  } catch (error) {
    console.error("Error in handleSharePDF:", error);
    alert("❌ Failed to share file: " + error.message);
  }
};


// Calculate pagination for verified items
const totalPages = Math.ceil(
  (mode === "available" 
    ? availableItems.length 
    : notAvailableItems.length) / PAGE_SIZE
);

const filteredItems = mode === "available" ? availableItems : notAvailableItems;

// Get current page items
const startIdx = (currentPage - 1) * PAGE_SIZE;
const paginatedItems = filteredItems.slice(startIdx, startIdx + PAGE_SIZE);



  return (
    <Box sx={{ overflowY: "auto" ,
    // pt: "env(safe-area-inset-top)"
  }}
    >
     
 <Box mt={0.8}>
   <Typography mb={0.5} variant="subtitle1"
              sx={{
                fontWeight: "bold",
                textAlign: "left",
                color: (theme) =>
                  theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
              }}>Filter Stock</Typography>

      {/* Row 1: Image Type and Metal Type */}
<Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
  
   {/* Metal Filter */}
  <FormControl fullWidth size="small">
    <InputLabel>Metal Type</InputLabel>
    <Select
      value={selectedMetal}
      onChange={(e) => setSelectedMetal(e.target.value)}
      label="Metal Type"
    >
      <MenuItem value="">All Metals</MenuItem>
      {metals.map((metal) => (
        <MenuItem key={metal.id} value={metal.id}>
          {metal.name}
        </MenuItem>
      ))}
    </Select>
  </FormControl>
  {/* Image Type Dropdown */}
 <FormControl fullWidth size="small">
  <InputLabel>Image Type</InputLabel>
  <Select
    value={selectedFlag}
    onChange={(e) => handleFlagChange(e.target.value)}
    label="Image Type"
  >
    {FLAGS.map((flag) => (
      <MenuItem key={flag.value} value={flag.value}>
        {flag.label}
      </MenuItem>
    ))}
  </Select>
</FormControl>

 
</Box>

{/* Row 2: Item Type and Design */}
<Box sx={{ display: 'flex', gap: 2, height:"45px" }}>
  {/* Item Type Filter */}
  <FormControl fullWidth size="small">
    <InputLabel>Item Type</InputLabel>
    <Select
      value={selectedItemtype}
      onChange={(e) => setSelectedItemtype(e.target.value)}
      label="Item Type"
      disabled={!selectedMetal}
    >
      <MenuItem value="">All Item Types</MenuItem>
      {itemTypes.map((item) => (
        <MenuItem key={item.id} value={item.id}>
          {item.name}
        </MenuItem>
      ))}
    </Select>
  </FormControl>

  {/* Design Filter */}
  <FormControl fullWidth size="small">
    <InputLabel>Design</InputLabel>
    <Select
      value={selectedDesign}
      onChange={(e) => setSelectedDesign(e.target.value)}
      label="Design"
      disabled={!selectedItemtype}
    >
      <MenuItem value="">All Designs</MenuItem>
      {designs.map((design) => (
        <MenuItem key={design.id} value={design.id}>
          {design.name}
        </MenuItem>
      ))}
    </Select>
  </FormControl>
  {/* Row 3: Floor */}
<FormControl fullWidth sx={{ mb: 2 }} size="small">
  <InputLabel>Floor</InputLabel>
  <Select
    value={selectedFloor}
    onChange={(e) => setSelectedFloor(e.target.value)}
    label="Floor"
  >
    <MenuItem value="">All Floors</MenuItem>
    {floors.map((floor) => (
      <MenuItem key={floor.id} value={floor.id}>
        {floor.name}
      </MenuItem>
    ))}
  </Select>
</FormControl>

</Box>
 <Typography mb={1}  variant="subtitle1"
              sx={{
                fontWeight: "bold",
                textAlign: "left",
                color: (theme) =>
                  theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
              }}>Generate Report</Typography>

<Box mb={2} sx={{ display: "flex", gap: 1, flexDirection: 'column' }}>
  
 

    {/* Export Type and Report Mode Selection */}
  <Box sx={{ display: "flex", gap: 2 }}>
    {/* File Type Dropdown */}
    <FormControl fullWidth size="small">
      <InputLabel>File Type</InputLabel>
      <Select
        value={exportFileType}
        onChange={(e) => setExportFileType(e.target.value)}
        label="File Type"
      >
        <MenuItem value="pdf">PDF</MenuItem>
        <MenuItem value="excel">Excel</MenuItem>
      </Select>
    </FormControl>

    {/* Report Mode Dropdown */}
    <FormControl fullWidth size="small">
      <InputLabel>Report Mode</InputLabel>
      <Select
        value={reportMode}
        onChange={(e) => setReportMode(e.target.value)}
        label="Report Mode"
      >
        <MenuItem value="missing">Missing Images</MenuItem>
        <MenuItem value="available">Available Images</MenuItem>
      </Select>
    </FormControl>
  </Box>
  
  {/* Generate Report Button */}
  <Button
    variant="contained"
    color={reportMode=== 'missing' ? 'error':'success'}
    onClick={processAllInChunks}
    disabled={isProcessingAll || allTags.length === 0}
    fullWidth
  >
    {isProcessingAll ? (
      `Generating........`
    ) : (
      `Generate ${reportMode=== 'missing' ? 'Missing':'Available'} Image ${exportFileType === 'pdf' ? 'PDF' : 'Excel'}`
    )}
  </Button>

  {/* Cancel Button */}
  {isProcessingAll && (
    <Button
      variant="outlined"
      color="warning"
      onClick={() => {
        cancelTokenRef.current.cancelled = true;
      }}
      fullWidth
    >
      Cancel Processing
    </Button>
  )}

  {/* Progress Info with Percentage Bar */}
  {isProcessingAll && (
    <Box sx={{ p: 2, bgcolor: '#f5f5f5', borderRadius: 1 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
        {/* <Typography variant="body2" color="text.secondary">
          Processing: {processingProgress.current} / {processingProgress.total} tags
        </Typography> */}
        <Typography variant="body2" color="text.secondary" fontWeight="bold">
          {Math.round((processingProgress.current / processingProgress.total) * 100)}%
        </Typography>
      </Box>
      
     
      {/* Progress Bar */}
<LinearProgress 
  variant="determinate" 
  value={(processingProgress.current / processingProgress.total) * 100} 
  sx={{ mb: 1, height: 10, borderRadius: 0.9 }}
/>
      
      <Typography variant="body2" color="text.secondary">
        Missing images found: {failedItems.length}
      </Typography>
    </Box>
  )}
</Box>


   <Box sx={{ display: "flex", gap: 1 }}>
    <Button
      variant={mode === "available" ? "contained" : "outlined"}
      onClick={() => setMode("available")}
    >
      Available ({availableItems.length})
    </Button>
    <Button
      variant={mode === "not_available" ? "contained" : "outlined"}
      onClick={() => setMode("not_available")}
    >
      Not Available ({notAvailableItems.length})
    </Button>
    <Button
      variant="outlined"
      onClick={() => handleCopy(filteredItems.map((item) => item.tagno))}
      startIcon={copyAllDone ? <CheckIcon color="success" /> : <ContentCopyIcon />}
    >
      Copy
    </Button>
  </Box>

        

        {/* Pagination */}
        <Box sx={{ mt: 3, position: "sticky", bottom: 0, py: 1, display: "flex", justifyContent: "center" }}>
          <Pagination
            count={totalPages}
            page={currentPage}
            onChange={(event, page) => setCurrentPage(page)}
            variant="contained"
            shape="circular"
            siblingCount={1}
            boundaryCount={1}
          />
        </Box>

        {/* Tag display */}
       {loading ? (
  <Box sx={{ height: "50vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
    <CircularProgress />
  </Box>
) : (
  <Box>
    {paginatedItems.map((item) => (
      <Box
        key={item.tagno}
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          border: "1px solid #ccc",
          borderRadius: "4px",
          p: 1,
          mb: 1,
          backgroundColor: item.exists ? "#e0f7e9" : "#ffe0e0",
        }}
      >
        <Typography color="black">
          <b style={{ color: item.exists ? "green" : "red" }}>{item.tagno}</b> -{" "}
          {item.itemname}
        </Typography>
        {/* <IconButton onClick={() => handleCopy(item.tagno)} color="primary" size="small">
          {copiedTag === item.tagno ? <CheckIcon color="success" /> : <ContentCopyIcon />}
        </IconButton> */}
      </Box>
    ))}
  </Box>
)}
      </Box>
      {/* Save PDF Modal */}

{showSaveModal && (
  <Box
    sx={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      bgcolor: 'rgba(0,0,0,0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
    }}
  >
    <Box
      sx={{
        bgcolor: 'white',
        borderRadius: 2,
        p: 3,
        maxWidth: '90%',
        width: 400,
      }}
    >
      <Typography variant="h6" mb={2}>
        {exportFileType === 'pdf' ? 'PDF' : 'Excel'} Generated Successfully
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={3}>
        {/* ✅ Dynamic message based on report mode */}
        Found {reportMode === 'missing' ? failedItems.length : availableItems.length} {reportMode === 'missing' ? 'missing' : 'available'} images.
        Click Save to download {exportFileType === 'pdf' ? 'PDF' : 'Excel'} to your Documents folder.
      </Typography>
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Button
          variant="contained"
          color="primary"
          fullWidth
          onClick={isIOS() ? handleSharePDF : handleSavePDF}
        >
          {isIOS() ? `Save and Share ${exportFileType === 'pdf' ? 'PDF' : 'Excel'}` : `Save ${exportFileType === 'pdf' ? 'PDF' : 'Excel'}`}
        </Button>
        <Button
          variant="outlined"
          fullWidth
          onClick={() => {
            setShowSaveModal(false);
            setPdfBlob(null);
          }}
        >
          Cancel
        </Button>
      </Box>
    </Box>
  </Box>
)}
{/* Date Filter Dialog */}
<DateFilterDialog
  open={showDateDialog}
  onClose={() => {
    setShowDateDialog(false);
    setSelectedFlag("N"); // Reset to Current Stock
  }}
  onApply={(flag, from, to) => {
    setShowDateDialog(false);
    setSelectedFlag("CUSTOM"); // ✅ Keep dropdown showing "Custom Date"
    setActualFlag(flag); // ✅ Store the actual flag for API
    handleDateFilter(flag, from, to);
  }}
  defaultFlag={tempFlag}
  defaultFromDate={tempFromDate}
  defaultToDate={tempToDate}
/>
    </Box>
  );
};

export default ImageStatusChecker;
