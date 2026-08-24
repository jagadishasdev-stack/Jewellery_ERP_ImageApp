import React, { useEffect, useState } from "react";
import {
  Dialog,
  Box,
  Button,
  Typography,
  IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { BarcodeScanner } from "@capacitor-community/barcode-scanner";

const QRScannerDialog = ({ open, onClose, onScanSuccess }) => {
  const [scannerActive, setScannerActive] = useState(false);

  // ✅ Auto-start scanner when dialog opens
  useEffect(() => {
    if (!open) return;

    let isMounted = true;

    const initScanner = async () => {
      try {
        // Check and request camera permission
        const permission = await BarcodeScanner.checkPermission({ force: true });
        
        if (!permission.granted) {
          alert("Camera permission denied.");
          onClose();
          return;
        }

        if (isMounted) {
          // Small delay to ensure DOM is ready
          setTimeout(() => startScan(), 300);
        }
      } catch (err) {
        console.error("Camera permission error:", err);
        alert("Camera permission denied or unavailable.");
        onClose();
      }
    };

    initScanner();

    return () => {
      isMounted = false;
      stopScan();
    };
  }, [open]);

  // ✅ Start scanning
  const startScan = async () => {
    try {
      // Hide the WebView background to show the camera
      await BarcodeScanner.hideBackground();
      
      // Add scanner-active class to body
      document.body.classList.add('scanner-active');
      
      setScannerActive(true);

      // Start the scan
      const result = await BarcodeScanner.startScan();

      if (result.hasContent) {
        const raw = result.content;
        const tag = raw.split(',')[0].trim(); // Only first part
        
        // Stop scanning and pass result
        await stopScan();
        
        // Call onScanSuccess with the scanned data
        onScanSuccess(tag);
        
        // Auto close after scan
        onClose();
      }
    } catch (err) {
      console.error("QR start error:", err);
      alert("Failed to start camera.");
      await stopScan();
    }
  };

  // ✅ Stop scanning
  const stopScan = async () => {
    try {
      // Remove scanner-active class
      document.body.classList.remove('scanner-active');
      
      // Show the WebView background
      await BarcodeScanner.showBackground();
      
      // Stop the scanner
      await BarcodeScanner.stopScan();
      
      setScannerActive(false);
    } catch (err) {
      console.warn("Stop error:", err);
    }
  };

  // ✅ Toggle scan (start/stop)
  const toggleScan = async () => {
    if (scannerActive) {
      await stopScan();
    } else {
      await startScan();
    }
  };

  const handleClose = async () => {
    await stopScan();
    onClose();
  };

  return (
    <Dialog 
      fullScreen 
      open={open} 
      onClose={handleClose}
      sx={{
        zIndex: 1500,
        // Make dialog transparent so camera shows through
        "& .MuiDialog-paper": {
          backgroundColor: "transparent",
          boxShadow: "none",
        },
        "& .MuiDialog-container": {
          backgroundColor: "transparent",
        },
        "& .MuiBackdrop-root": {
          backgroundColor: "transparent",
        }
      }}
    >
      <Box
        sx={{
          position: "fixed",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          background: "transparent",
          pointerEvents: "none",
        }}
      >
        {/* Close button at top right */}
        {/* <Box
          sx={{
            position: "absolute",
            top: 70,
            right: 16,
            zIndex: 2000,
            pointerEvents: "auto",
          }}
        >
          <IconButton
            onClick={handleClose}
            sx={{
              bgcolor: "rgba(0, 0, 0, 0.5)",
              color: "#fff",
              "&:hover": {
                bgcolor: "rgba(0, 0, 0, 0.7)",
              }
            }}
          >
            <CloseIcon />
          </IconButton>
        </Box> */}

        {/* Bottom UI Panel - same as reference */}
        <Box
          sx={{
            background: "white",
            //color: "white",
            p: 2,
            //mb: 2,
            paddingBottom: "100px",
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            pointerEvents: "auto",
          }}
        >
          <Typography variant="h6" gutterBottom>
            QR Scanner
          </Typography>

          {scannerActive && (
            <Typography variant="body2" sx={{ mb: 2 }}>
              📷 Scanning active. Point camera at QR code.
            </Typography>
          )}

          {!scannerActive && (
            <Typography variant="body2" sx={{ mb: 2 }}>
              Press Start Scanning to begin
            </Typography>
          )}

          {/* Buttons */}
          <Box sx={{ display: "flex", flexDirection: "row", justifyContent: "space-between", gap: 2 }}>
            <Button
              variant="contained"
              onClick={toggleScan}
              sx={{
                flex: 1,
                bgcolor: scannerActive ? "#d32f2f" : "#1b5e20",
                "&:hover": { 
                  bgcolor: scannerActive ? "#c62828" : "#1b5e20" 
                },
              }}
            >
              {scannerActive ? "Stop Scanning" : "Start Scanning"}
            </Button>

            <Button
              variant="contained"
              color="primary"
              onClick={handleClose}
              sx={{ flex: 1 }}
            >
              Close
            </Button>
          </Box>
        </Box>
      </Box>
    </Dialog>
  );
};

export default QRScannerDialog;