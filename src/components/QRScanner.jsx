import { useEffect, useRef } from "react";
import { CapacitorBarcodeScanner, CapacitorBarcodeScannerCameraDirection } from "@capacitor/barcode-scanner";

function QRScanner({ onDone }) {
  const hasScanned = useRef(false);

  useEffect(() => {
    startScan();
  }, []);

  const startScan = async () => {
    hasScanned.current = false;

    try {
      const result = await CapacitorBarcodeScanner.scanBarcode({
        hint: 17,                          // ALL barcode formats
        scanInstructions: "Point camera at any QR or Barcode",
        scanButton: false,
        scanText: "",
        cameraDirection: CapacitorBarcodeScannerCameraDirection.BACK,
        scanOrientation: 3,                // ADAPTIVE orientation
        vibrateOnSuccess: true,            // Instant haptic feedback on scan
        android: {
          scanningLibrary: "zxing",
          tryHarder: true,                 // More aggressive decoding for speed
        },
        web: {
          showCameraSelection: true,
          scannerFPS: 30,                  // Increased from 15 → faster detection
        },
      });

      if (result?.ScanResult && !hasScanned.current) {
        hasScanned.current = true;
        const raw = result.ScanResult.trim();
        const tag = raw.split(",")[0].trim();
        if (tag) {
          onDone([tag], null);
        } else {
          onDone([], null);
        }
      } else {
        // User cancelled (pressed X)
        onDone([], null);
      }
    } catch (err) {
      console.error("Scan error:", err);
      onDone([], null);
    }
  };

  // No UI needed — scanner opens natively
  return null;
}

export default QRScanner;



// import { useEffect, useState } from "react";
// import { Box, Button, Typography } from "@mui/material";
// import { BarcodeScanner } from "@capacitor-community/barcode-scanner";
// import PhotoPickerModal from "./PhotoPickerModal";
// import { useSafeAreaBottom } from '../utils/safeArea'
// function QRScanner({ onDone }) {
//   const [scannedTags, setScannedTags] = useState([]);
//   const [showScanner, setShowScanner] = useState(true); // Keep track of scanner state
//   const [showPicker, setShowPicker] = useState(false);
//   const [editingImage, setEditingImage] = useState(null);
//   const safeAreaBottom = useSafeAreaBottom()
//   const handlePhotoCapture = (dataUrl) => {
//     setEditingImage(dataUrl);
//   };
//   useEffect(() => {
//     const startScan = async () => {
//       // It's good practice to ensure permissions are checked
//       await BarcodeScanner.checkPermission({ force: true });

//       // This is the key: tell Capacitor to hide the WebView background
//       BarcodeScanner.hideBackground();

//       // Add a class to the body to reinforce transparency during scan
//       document.body.classList.add('scanner-active');

//       const result = await BarcodeScanner.startScan();

//       if (result.hasContent) {
//  const raw = result.content;
//   const tag = raw.split(',')[0].trim(); // ✅ only first part
//         if (tag && !scannedTags.includes(tag)) {
//           const updated = [...scannedTags, tag];
//           setScannedTags(updated);

//           if (updated.length >= 10) {
//             handleDone(updated); // Automatically call done if 10 tags are scanned
//           }
//         }
//       }
//     };

//     if (showScanner) {
//       startScan();
//     }


//     // Cleanup function for useEffect
//     return () => {
//       // Remove the class when the component unmounts or scanner stops
//       document.body.classList.remove('scanner-active');
//       // Important: Show the WebView background again
//       BarcodeScanner.showBackground();
//       // Stop the native scanner
//       BarcodeScanner.stopScan();
//     };
//   }, [showScanner, scannedTags]); // Dependencies: re-run if showScanner or scannedTags change

//   const handleDone = (finalTags = scannedTags) => {
//     // Ensure cleanup happens even if done is called manually or by max tags
//     document.body.classList.remove('scanner-active');
//     BarcodeScanner.showBackground();
//     BarcodeScanner.stopScan();
//     setShowScanner(false); // Update local state to stop scanning effect
//     onDone(finalTags, editingImage); // Call the prop function to pass tags to parent
    
//     setScannedTags([]);
//     setEditingImage(null);
//   };

//   useEffect(() => {
//     if (editingImage && scannedTags.length > 0) {
//       handleDone();
//     }
//   }, [editingImage]);


//   return (
//     <Box
//       sx={{
//         position: "fixed",
//         inset: 0,
//         zIndex: 1000,
//         display: "flex",
//         flexDirection: "column",
//         justifyContent: "flex-end",
//         background: "transparent", // This outer box itself must be transparent
//         pointerEvents: "none", // Allows clicks/interactions to pass through to elements *underneath* this box
//         // Add other styles for the full screen overlay if needed, e.g.,
//         // alignItems: "center",
//         // justifyContent: "center",
//       }}
//     >
//       <PhotoPickerModal
//         open={showPicker}
//         onClose={() => setShowPicker(false)}
//         onPick={handlePhotoCapture}
//       />
//       {/* Bottom UI Panel - this is the part that will have a background */}
//       <Box
//         sx={{
//           background: "rgba(0, 0, 0, 0.75)", // Opaque background for the controls panel
//           color: "white",
//           p: 2,
//           mb: 2,
//           // pb: "env(safe-area-inset-bottom)",
//           paddingBottom:safeAreaBottom,
//           borderTopLeftRadius: 16,
//           borderTopRightRadius: 16,
//           pointerEvents: "auto", // Make content within this box clickable
//         }}
//       >
//         <Typography variant="h6" gutterBottom>
//           Scan QR Codes (Max 10)
//         </Typography>

//         {showScanner && (
//           <Typography variant="body2" sx={{ mb: 1 }}>
//             📷 Scanning active. Point to a QR code.
//           </Typography>
//         )}

//         {scannedTags.length > 0 && (
//           <Box sx={{ mb: 1 }}>
//             <Typography>Scanned ({scannedTags.length}/10):</Typography>
//             {scannedTags.map((tag, idx) => (
//               <Typography key={idx} sx={{ fontSize: "0.9rem" }}>
//                 🔹 {tag}
//               </Typography>
//             ))}
//           </Box>
//         )}
//         <Box sx={{ display: "flex", flexDirection: "row", justifyContent: "space-between" }}>

//           <Button

//             variant="contained"
//             color="primary"
//             onClick={() => handleDone()}
//           >
//             ✅ Done ({scannedTags.length})
//           </Button>
//           <Button
//             variant="contained"
//             color="primary"
//             onClick={() => {
//               setShowPicker(true);
//               setShowScanner(false);
//             }}
//             disabled={scannedTags.length === 0}
//           >
//             Take image
//           </Button>
//         </Box>


//       </Box>
//     </Box>
//   );
// }

// export default QRScanner;
