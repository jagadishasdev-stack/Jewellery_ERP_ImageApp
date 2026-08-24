import React, { useRef, useState, useEffect } from "react";
import {
  Dialog, DialogTitle, DialogContent,
  Button, Stack, Box, IconButton, Typography
} from "@mui/material";
import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import FlipCameraAndroidIcon from "@mui/icons-material/FlipCameraAndroid";
import CloseIcon from "@mui/icons-material/Close";
import CameraAltIcon from "@mui/icons-material/CameraAlt";

const isNative = Capacitor.isNativePlatform();
const isAndroid = Capacitor.getPlatform() === "android";
const isIOS = Capacitor.getPlatform() === "ios";

// ─── Get device RAM (Android only) ───────────────────────────
const getDeviceRAM = () => {
  return navigator.deviceMemory || 99;
};

// ─── Compress image (used only for low RAM Android) ──────────
const compressImage = (file) => {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 1920;
      let w = img.width;
      let h = img.height;
      if (w > h && w > MAX) { h = (h * MAX) / w; w = MAX; }
      else if (h > MAX) { w = (w * MAX) / h; h = MAX; }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.95));
    };
    img.src = url;
  });
};

// ─── In-App Camera (low RAM Android only) ────────────────────
const InAppCamera = ({ onCapture, onClose }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState("environment");
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);

  const startCamera = async (facing) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
    }
    setReady(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setReady(true);
        };
      }
    } catch (err) {
      console.error("Camera error:", err);
      setError("Camera access denied or not available.");
    }
  };

  useEffect(() => {
    startCamera(facingMode);
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const handleFlip = () => {
    const newFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(newFacing);
    startCamera(newFacing);
  };

  const handleCapture = () => {
    if (!videoRef.current || !ready) return;
    const video = videoRef.current;
    const MAX = 1920;
    let w = video.videoWidth;
    let h = video.videoHeight;
    if (w > h && w > MAX) { h = (h * MAX) / w; w = MAX; }
    else if (h > MAX) { w = (w * MAX) / h; h = MAX; }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(video, 0, 0, w, h);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
    }
    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    onCapture(dataUrl);
  };

  if (error) {
    return (
      <Box sx={{
        position: "fixed", inset: 0, bgcolor: "#000",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        zIndex: 99999999
      }}>
        <Typography color="white" sx={{ mb: 2, px: 3, textAlign: "center" }}>
          {error}
        </Typography>
        <Button variant="contained" onClick={onClose}>Go Back</Button>
      </Box>
    );
  }

  return (
    <Box sx={{
      position: "fixed", inset: 0, bgcolor: "#000",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      zIndex: 99999999
    }}>
      <IconButton
        onClick={onClose}
        sx={{ position: "absolute", top: 16, left: 16, color: "#fff", zIndex: 10 }}
      >
        <CloseIcon />
      </IconButton>

      <IconButton
        onClick={handleFlip}
        sx={{ position: "absolute", top: 16, right: 16, color: "#fff", zIndex: 10 }}
      >
        <FlipCameraAndroidIcon />
      </IconButton>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />

      <Box sx={{
        position: "absolute", bottom: 40,
        display: "flex", justifyContent: "center", width: "100%"
      }}>
        <IconButton
          onClick={handleCapture}
          disabled={!ready}
          sx={{
            bgcolor: "white",
            width: 72, height: 72,
            border: "4px solid rgba(255,255,255,0.5)",
            "&:hover": { bgcolor: "#eee" },
            "&:disabled": { bgcolor: "grey" }
          }}
        >
          <CameraAltIcon sx={{ fontSize: 36, color: "#000" }} />
        </IconButton>
      </Box>
    </Box>
  );
};

// ─── Main PhotoPickerModal ────────────────────────────────────
const PhotoPickerModal = ({ open, onClose, onPick }) => {
  const galleryRef = useRef();
  const fileInputRef = useRef();
  const [showInAppCamera, setShowInAppCamera] = useState(false);

  const ram = isAndroid ? getDeviceRAM() : 99;
  const isLowRAMAndroid = isAndroid && ram <= 4;
//alert(`Device RAM: ${ram} GB | isAndroid: ${isAndroid} | isLowRAMAndroid: ${isLowRAMAndroid}`);
  // ── Gallery handler — same for all devices ────────────────
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const imageUrl = URL.createObjectURL(file);
      onPick(imageUrl);
      onClose();
    }
  };

  // ── Gallery handler for low RAM Android — with compress ───
  const handleFileChangeCompressed = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImage(file);
    onPick(compressed);
    onClose();
    e.target.value = '';
  };

  // ── Take photo using Capacitor Camera (iOS + high RAM Android)
  const takePhoto = async () => {
    try {
      const photo = await Camera.getPhoto({
        quality: 100,
        resultType: CameraResultType.Uri,
        source: CameraSource.Camera,
        correctOrientation: true,
        preserveAspectRatio: true,
      });
      const response = await fetch(photo.webPath);
      const blob = await response.blob();
      const imageUrl = URL.createObjectURL(blob);
      onPick(imageUrl);
      onClose();
    } catch (err) {
      console.warn("Camera cancelled or failed:", err);
    }
  };

  // ── Handle Take Photo button click ────────────────────────
  const handleTakePhoto = () => {
    if (isLowRAMAndroid) {
      // Low RAM Android → in-app camera, never leaves app
      setShowInAppCamera(true);
    } else {
      // iOS or high RAM Android → use Capacitor Camera
      takePhoto();
    }
  };

  // ── In-app camera capture handler ─────────────────────────
  const handleInAppCapture = (dataUrl) => {
    setShowInAppCamera(false);
    onPick(dataUrl);
    onClose();
  };

  // ── Render in-app camera fullscreen ───────────────────────
  if (showInAppCamera) {
    return (
      <InAppCamera
        onCapture={handleInAppCapture}
        onClose={() => setShowInAppCamera(false)}
      />
    );
  }

  // ── Main dialog ───────────────────────────────────────────
  return (
    <Dialog
      open={open}
      onClose={onClose}
      slotProps={{ paper: { sx: { zIndex: 999999999 } } }}
      sx={{
        zIndex: 999999999,
        WebkitTransform: "translate3d(0,0,0)",
        isolation: "isolate",
        pointerEvents: "auto",
      }}
    >
      <DialogTitle>Select Image</DialogTitle>
      <DialogContent>
        <Stack spacing={2} direction="column" sx={{ mt: 1 }}>

          {/* Take Photo button */}
          <Button variant="contained" onClick={handleTakePhoto}>
            📷 Take Photo
          </Button>

          {/* Choose from Gallery */}
          <Button
            variant="outlined"
            onClick={() => galleryRef.current?.click()}
          >
            🖼️ Choose from Gallery
          </Button>

          {/* 
            Gallery input:
            - Low RAM Android → compressed
            - iOS + high RAM Android → direct blob URL (no compress)
          */}
          <input
            type="file"
            accept="image/*"
            ref={galleryRef}
            style={{ display: "none" }}
            onChange={isLowRAMAndroid ? handleFileChangeCompressed : handleFileChange}
          />

          {/* 
            File input for take photo only used on web fallback
            (not used on native — native uses takePhoto or InAppCamera)
          */}
          {!isNative && (
            <input
              type="file"
              accept="image/*"
              capture="environment"
              ref={fileInputRef}
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
          )}

        </Stack>
      </DialogContent>
    </Dialog>
  );
};

export default PhotoPickerModal;



// import React, { useRef } from "react";
// import {
//   Dialog,
//   DialogTitle,
//   DialogContent,
//   Button,
//   Stack,
// } from "@mui/material";
// import { Capacitor } from "@capacitor/core";
// import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
// //import Crop from "cordova-plugin-crop";
// const isNative = Capacitor.isNativePlatform();

// const PhotoPickerModal = ({ open, onClose, onPick }) => {
//   const cameraRef = useRef();
//   const galleryRef = useRef();

//   const handleFileChange = (e) => {
//     const file = e.target.files?.[0];
//     if (file) {
//       const imageUrl = URL.createObjectURL(file);
//       onPick(imageUrl);
//       onClose();
//     }
//   };



// const takePhoto = async () => {
//   try {
//     const photo = await Camera.getPhoto({

//  quality: 100, // Max quality
//   resultType: CameraResultType.Uri,
//   source: CameraSource.Camera,
//   correctOrientation: true,
//   preserveAspectRatio: true,

//     });

//     const response = await fetch(photo.webPath);
//     const blob = await response.blob();
//     const imageUrl = URL.createObjectURL(blob);
//     onPick(imageUrl);
//     onClose();
//   } catch (err) {
//     console.warn("Camera cancelled or failed:", err);
//   }
// };
//   return (
//     <Dialog
//       open={open}
//       onClose={onClose}
//       slotProps={{
//         paper: {
//           sx: { zIndex: 999999999 },
//         },
//       }}
//       sx={{
//         zIndex: 999999999, // always on top
//         WebkitTransform: "translate3d(0,0,0)", // iOS Safari fix
//         isolation: "isolate",
//         pointerEvents: "auto",

//       }}
//     >
//       <DialogTitle>Select Image</DialogTitle>
//       <DialogContent>
//         <Stack spacing={2} direction="column" sx={{ mt: 1 }}>
//           {isNative ? (
//             <>
//               <Button variant="contained" onClick={takePhoto}>
//                 📷 Take Photo
//               </Button>
//               <Button variant="outlined"  onClick={() => galleryRef.current?.click()}>
//                 🖼️ Choose from Gallery
//               </Button>
//               <input
//                 type="file"
//                 accept="image/*"
//                 ref={galleryRef}
//                 style={{ display: "none" }}
//                 onChange={handleFileChange}
//               />
//             </>
//           ) : (
//             <>
//               <Button
//                 variant="contained"
//                 onClick={() => cameraRef.current?.click()}
//               >
//                 📷 Take Photo
//               </Button>
              
//               <Button
//                 variant="outlined"
//                 onClick={() => galleryRef.current?.click()}
//               >
//                 🖼️ Choose from Gallery
//               </Button>
//               {/* Web fallback inputs */}
//               <input
//                 type="file"
//                 accept="image/*"
//                 capture="environment"
//                 ref={cameraRef}
//                 style={{ display: "none" }}
//                 onChange={handleFileChange}
//               />
//               <input
//                 type="file"
//                 accept="image/*"
//                 ref={galleryRef}
//                 style={{ display: "none" }}
//                 onChange={handleFileChange}
//               />
//             </>
//           )}
//         </Stack>
//       </DialogContent>
//     </Dialog>
//   );
// };

// export default PhotoPickerModal;
