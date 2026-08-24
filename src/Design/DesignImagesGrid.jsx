import React, { useState, useMemo, useRef, useLayoutEffect } from "react";
import {
  Box,
  Typography,
  CircularProgress,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  TextField,
  IconButton,
  LinearProgress,
} from "@mui/material";
import { FixedSizeGrid as Grid } from "react-window";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import CloseIcon from "@mui/icons-material/Close";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutMapIcon from '@mui/icons-material/ZoomOutMap';
import { useValidateDesignImages } from "../utils/useValidateDesignImages";
import { useDesignPDFExporter } from "./Usedesignpdfexporter ";

const DesignImagesGrid = ({
  filteredDesigns,
  selectedItem,
  selectedItemName,
  selectedMetalName,
}) => {
  const { statusMap, notAvailable } = useValidateDesignImages({
    filteredDesigns,
    selectedItem,
    selectedItemName,
    selectedMetalName,
  });

  const {
    exporting,
    exportProgress,
    pdfBlob,
    showPdfModal,
    setShowPdfModal,
    handleExportPDF,
    handleExportPDFwithData,
    handleSavePDF,
    handleSharePDF,
  } = useDesignPDFExporter();

  const [popupImage, setPopupImage] = useState(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedDesigns, setSelectedDesigns] = useState(new Set());
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [pdfFileName, setPdfFileName] = useState("");
  const [masterChecked, setMasterChecked] = useState(false);

  // responsive container
  const containerRef = useRef(null);
  const [containerSize, setContainerSize] = useState({ width: 360, height: 600 });

  useLayoutEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setContainerSize({
          width: Math.max(300, Math.floor(width)),
          height: Math.max(300, Math.floor(height || 600)),
        });
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // only designs that passed validation
  const validDesigns = useMemo(() => {
    const entries = Object.entries(statusMap).filter(([, v]) => v && v.exists);
    entries.sort((a, b) => Number(a[0]) - Number(b[0]));
    return entries.map(([, v]) => ({ ...v }));
  }, [statusMap]);

  const totalCount = filteredDesigns.length;
  const availableCount = validDesigns.length;
  const columnCount = 5;
  const rowCount = Math.ceil(validDesigns.length / columnCount);
  const cellWidth = Math.floor(containerSize.width / columnCount);
  const cellHeight = 120;

  // Toggle selection mode
  const handleToggleSelectionMode = () => {
    const newMode = !selectionMode;
    setSelectionMode(newMode);
    if (!newMode) {
      setSelectedDesigns(new Set()); // Clear selection when turning off
      setMasterChecked(false);
    }
  };

  // Handle master checkbox
  const handleMasterCheckbox = (e) => {
    const checked = e.target.checked;
    setMasterChecked(checked);
    if (checked) {
      const allIndexes = validDesigns.map((_, idx) => idx);
      setSelectedDesigns(new Set(allIndexes));
    } else {
      setSelectedDesigns(new Set());
    }
  };

  // Toggle individual selection
  const toggleSelection = (idx) => {
    const newSet = new Set(selectedDesigns);
    if (newSet.has(idx)) {
      newSet.delete(idx);
    } else {
      newSet.add(idx);
    }
    setSelectedDesigns(newSet);
    
    // Update master checkbox state
    if (newSet.size === validDesigns.length) {
      setMasterChecked(true);
    } else {
      setMasterChecked(false);
    }
  };

  // Open template selection dialog
  const handleOpenTemplateDialog = () => {
    // If selection mode is off or no selection, use all valid designs
    if (!selectionMode || selectedDesigns.size === 0) {
      if (validDesigns.length === 0) {
        alert("⚠️ No images available.");
        return;
      }
    }
    setTemplateDialogOpen(true);
  };

  // Handle PDF generation
  const handleGeneratePDF = async (templateType) => {
    setTemplateDialogOpen(false);

    // Use selected designs if in selection mode, otherwise use all valid designs
    let designsToExport;
    if (selectionMode && selectedDesigns.size > 0) {
      designsToExport = Array.from(selectedDesigns).map((idx) => validDesigns[idx]);
    } else {
      designsToExport = validDesigns;
    }

    if (templateType === "grid") {
      await handleExportPDF(designsToExport, selectedItemName);
    } else {
      await handleExportPDFwithData(designsToExport, selectedItemName);
    }
  };

  // Handle save from modal
  const handleSaveFromModal = async () => {
    if (!pdfFileName.trim()) {
      alert("⚠️ Please enter a file name.");
      return;
    }
    await handleSavePDF(pdfFileName);
    setShowPdfModal(false);
    setPdfFileName("");
    setSelectionMode(false);
    setSelectedDesigns(new Set());
    setMasterChecked(false);
  };

  // Handle share from modal
  const handleShareFromModal = async () => {
    const fileName = pdfFileName.trim() || `${selectedItemName}_designs`;
    await handleSharePDF(fileName);
    setShowPdfModal(false);
    setPdfFileName("");
    setSelectionMode(false);
    setSelectedDesigns(new Set());
    setMasterChecked(false);
  };

  const Cell = ({ columnIndex, rowIndex, style }) => {
    const idx = rowIndex * columnCount + columnIndex;
    if (idx >= validDesigns.length) return null;

    const s = validDesigns[idx];
    if (!s) return null;

    const isSelected = selectedDesigns.has(idx);

    return (
      <Box
        style={style}
        textAlign="center"
        sx={{
          cursor: selectionMode ? "default" : "pointer",
          p: 0.5,
          position: "relative",
        }}
        onClick={() => {
          // Only open popup when NOT in selection mode
          if (!selectionMode) {
            setPopupImage(s.url);
          }
        }}
      >
        {/* Simple checkbox overlay - only in selection mode */}
        {selectionMode && (
         <Checkbox
         left
  checked={isSelected}
  onClick={(e) => {
    e.stopPropagation();
    toggleSelection(idx);
  }}
  sx={{
    position: "absolute",
    top: 0,
    right: 6,
    zIndex: 2,
    p: "4px",

    "&:hover": {
      backgroundColor: "transparent",
    },

    // icon size
    "& .MuiSvgIcon-root": {
      fontSize: 20,
      backgroundColor: "#ffffff",   // ← white layer
      borderRadius: "4px",
      left:0
    },

    // unchecked border color
    color: "#2b2b2b",

    // checked = green (drawn on white bg)
    "&.Mui-checked": {
      color: "#4be119ff",
    },
  }}
/>

        )}

        {/* Zoom preview icon - only in selection mode */}
        {selectionMode && (
          <IconButton
            size="small"
            sx={{
              position: "absolute",
              bottom: 38,
              borderRadius:'20%',
              left: 5.5,
              zIndex: 2,
              bgcolor: "rgba(255, 255, 255, 0.8)",
              "&:hover": {
                bgcolor: "rgba(255, 255, 255, 0.95)",
              },
              padding: "2px",
            }}
            onClick={(e) => {
              e.stopPropagation();
              setPopupImage(s.url);
            }}
          >
            <ZoomOutMapIcon fontSize="small" />
          </IconButton>
        )}

        <img
          src={s.url}
          alt={s.name}
          style={{
            width: "90%",
            height: "80px",
            objectFit: "cover",
            borderRadius: 6,
          }}
        />
        <Typography
          variant="caption"
          noWrap
          sx={{
            display: "block",
            maxWidth: "90%",
            mx: "auto",
          }}
        >
          {s.description ? s.description : s.name}
        </Typography>
      </Box>
    );
  };

  return (
    <Box
      ref={containerRef}
      sx={{ width: "100%", height: { xs: "80vh", md: 600 } }}
    >
      {/* Header with counts and controls */}
      {/* <Box display="flex" alignItems="center" mb={1} px={0.5} gap={1}>
        <CircularProgress
          size={18}
          sx={{
            mr: 1,
            visibility:
              Object.keys(statusMap).length < totalCount ? "visible" : "hidden",
          }}
        />
        <Typography variant="body2" sx={{ flex: 1 }}>
          {availableCount} / {totalCount}
        </Typography> */}
        <Box display="flex" alignItems="center" mb={1} px={0.5} gap={1}>

  {Object.keys(statusMap).length < totalCount && (
    <CircularProgress
      size={18}
      sx={{ mr: 1 }}
    />
  )}

  <Typography variant="body2" sx={{ flex: 1 }}>
    Available:{availableCount} / {totalCount}
  </Typography>


       {/* Select / Cancel Toggle */}
  <Button
    variant={selectionMode ? "contained" : "outlined"}
    onClick={handleToggleSelectionMode}
    disabled={exporting}
    sx={{
      minWidth: 70,
      height: 30,
      px: 1.5,
      fontSize: 12,
      borderRadius: 2,
      textTransform: "none",
      boxShadow: selectionMode ? 2 : 0,
    }}
  >
    {selectionMode ? "Cancel" : "Select"}
  </Button>

  {/* Master Checkbox */}
  {selectionMode && (
    <Checkbox
      checked={masterChecked}
      onChange={handleMasterCheckbox}
      disabled={exporting}
      sx={{
        p: "3px",
        transform: "scale(0.9)",
      }}
    />
  )}

  {/* PDF Export Button */}
  <Button
    variant="contained"
    color="error"
    startIcon={<PictureAsPdfIcon sx={{ fontSize: 16 }} />}
    onClick={handleOpenTemplateDialog}
    disabled={validDesigns.length === 0 || exporting}
    sx={{
      minWidth: 60,
      height: 30,
      px: 1.5,
      fontSize: 12,
      borderRadius: 2,
      textTransform: "none",
      boxShadow: 2,
    }}
  >
    PDF
    {selectionMode && selectedDesigns.size > 0 && ` (${selectedDesigns.size})`}
  </Button>
      </Box>

      {/* Progress Bar - shown during export */}
      {exporting && exportProgress < 100 && (
        <Box sx={{ width: "100%", mb: 1, px: 0.5 }}>
          <LinearProgress variant="determinate" value={exportProgress} />
          <Typography variant="caption" sx={{ display: "block", textAlign: "center", mt: 0.5 }}>
            Exporting PDF... {exportProgress}%
          </Typography>
        </Box>
      )}

      {/* Virtualized Grid */}
      <Grid
        columnCount={columnCount}
        columnWidth={cellWidth}
        height={containerSize.height - 40}
        rowCount={rowCount}
        rowHeight={cellHeight}
        width={containerSize.width}
        overscanRowCount={2}
      >
        {Cell}
      </Grid>

      {/* Image Popup */}
      {popupImage && (
        <Box
          sx={{
            position: "fixed",
            inset: 0,
            bgcolor: "rgba(0,0,0,0.9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
          }}
          onClick={() => setPopupImage(null)}
        >
          <Box
            onClick={(e) => e.stopPropagation()}
            sx={{
              maxWidth: "95vw",
              maxHeight: "95vh",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <TransformWrapper>
              <TransformComponent>
                <img
                  src={popupImage}
                  alt="zoom"
                  style={{ maxWidth: "95vw", maxHeight: "95vh", borderRadius: 8 }}
                />
              </TransformComponent>
            </TransformWrapper>
          </Box>
        </Box>
      )}

      {/* Template Selection Dialog */}
      <Dialog
        open={templateDialogOpen}
        onClose={() => setTemplateDialogOpen(false)}
        PaperProps={{
          sx: {
            borderRadius: 3,
            padding: 3,
            minWidth: 260,
            textAlign: "center",
          },
        }}
      >
        <Typography variant="h6" sx={{ mb: 2, fontSize: "1.3rem" }}>
          Select Template
        </Typography>

        {/* Button 1 - Single View */}
        <Button
          onClick={() => handleGeneratePDF("single")}
          fullWidth
          sx={{
            mb: 1.5,
            padding: "10px 14px",
            borderRadius: 2,
            bgcolor: "rgba(0, 128, 0, 0.15)",
            "&:hover": { bgcolor: "rgba(6, 72, 6, 0.3)" },
            display: "flex",
            gap: 1,
            justifyContent: "center",
            fontWeight: "bold",
          }}
        >
          <PictureAsPdfIcon color="error" /> Single View ImagePDF
        </Button>

        {/* Button 2 - Grid View */}
        <Button
          onClick={() => handleGeneratePDF("grid")}
          fullWidth
          sx={{
            padding: "10px 14px",
            borderRadius: 2,
            bgcolor: "rgba(0, 128, 0, 0.15)",
            "&:hover": { bgcolor: "rgba(0, 128, 0, 0.30)" },
            display: "flex",
            gap: 1,
            justifyContent: "center",
            fontWeight: "bold",
          }}
        >
          <PictureAsPdfIcon color="error" /> Grid View ImagePDF
        </Button>
      </Dialog>

      {/* PDF Save/Share Modal */}
      <Dialog
        open={showPdfModal}
        onClose={() => !exporting && setShowPdfModal(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              {exporting ? "Generating PDF..." : "Save PDF"}
            </Typography>
            {!exporting && (
              <IconButton onClick={() => setShowPdfModal(false)}>
                <CloseIcon />
              </IconButton>
            )}
          </Box>
        </DialogTitle>
        <DialogContent>
          {exporting ? (
            <Box textAlign="center" py={3}>
              <CircularProgress />
              <Typography mt={2} variant="h6">
                {exportProgress}%
              </Typography>
              <LinearProgress 
                variant="determinate" 
                value={exportProgress} 
                sx={{ mt: 2, height: 8, borderRadius: 1 }}
              />
              <Typography mt={1} variant="body2" color="text.secondary">
                Please wait while we generate your PDF...
              </Typography>
            </Box>
          ) : (
            <>
              <TextField
                fullWidth
                label="File Name"
                value={pdfFileName}
                onChange={(e) => setPdfFileName(e.target.value)}
                placeholder={`${selectedItemName}_designs`}
                sx={{ mb: 2 }}
              />
              <Box display="flex" gap={2}>
                <Button
                  fullWidth
                  variant="contained"
                  color="primary"
                  onClick={handleSaveFromModal}
                >
                  Save
                </Button>
                <Button
                  fullWidth
                  variant="contained"
                  color="secondary"
                  onClick={handleShareFromModal}
                >
                  Share
                </Button>
              </Box>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default DesignImagesGrid;