import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  Box,
  IconButton,
  CircularProgress,
} from "@mui/material";
import {
  Share as ShareIcon,
  Info as InfoIcon,
  Close as CloseIcon,
  ChevronLeft,
  ChevronRight,
  RotateRight,
} from "@mui/icons-material";
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { useSafeAreaTop } from "../utils/safeArea";
import { useSafeAreaBottom } from "../utils/safeArea";
import { isIOS, isAndroid } from "../utils/platform";
import { Preferences } from "@capacitor/preferences";
const ImagePreviewDialog = ({
  open,
  onClose,
  currentIndex,
  images,
  onNavigate,
}) => {
  const [rotation, setRotation] = useState(0);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  
  // 👇 NEW: State for verified URL
  const [verifiedUrl, setVerifiedUrl] = useState(null);
  const [isVerifying, setIsVerifying] = useState(true);
  const [urlError, setUrlError] = useState(false);
  
  const imageRef = useRef(null);
  const containerRef = useRef(null);
  const touchDistance = useRef(0);
  const safeAreaTop = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();

  // 👇 NEW: Function to check if URL is valid
  const checkImageUrl = (url) => {
    return new Promise((resolve, reject) => {
      if (!url) return reject("No URL");

      const img = new Image();
      img.crossOrigin = "anonymous";

      img.onload = () => resolve(url);
      img.onerror = () => reject("Invalid image URL");
      
      // Add cache-busting parameter
      const bustedUrl = url.includes("?") ? `${url}&t=${Date.now()}` : `${url}?t=${Date.now()}`;
      img.src = bustedUrl;
    });
  };

  // 👇 NEW: Verify current image URL
  useEffect(() => {
    if (!open || !images || images.length === 0) return;

    const currentImage = images[currentIndex];
    if (!currentImage) return;
//console.log('current image',currentImage);

    let isMounted = true;

    const verifyUrl = async () => {
      setIsVerifying(true);
      setUrlError(false);
      setVerifiedUrl(null);

      // 1️⃣ Try original URL first
      try {
        if (currentImage.originalUrl) {
          const validUrl = await checkImageUrl(currentImage.originalUrl);
          if (isMounted) {
            const bustedUrl = validUrl.includes("?") 
              ? `${validUrl}&t=${Date.now()}` 
              : `${validUrl}?t=${Date.now()}`;
            setVerifiedUrl(bustedUrl);
            setIsVerifying(false);
            return;
          }
        }
      } catch (error) {
        console.log("Original URL failed, trying raw URL");
      }

      // 2️⃣ Try raw URL if original failed
      try {
        if (currentImage.rawImageUrl) {
          const validUrl = await checkImageUrl(currentImage.rawImageUrl);
          if (isMounted) {
            const bustedUrl = validUrl.includes("?") 
              ? `${validUrl}&t=${Date.now()}` 
              : `${validUrl}?t=${Date.now()}`;
            setVerifiedUrl(bustedUrl);
            setIsVerifying(false);
            return;
          }
        }
      } catch (error) {
        console.log("Raw URL also failed");
      }

      // 3️⃣ Both failed
      if (isMounted) {
        setVerifiedUrl(null);
        setUrlError(true);
        setIsVerifying(false);
      }
    };

    verifyUrl();

    return () => {
      isMounted = false;
    };
  }, [currentIndex, open, images]);
const handleShare = async () => {
  if (!Capacitor.isNativePlatform()) {
    alert("This feature only works in the mobile app");
    return;
  }

  if (!verifiedUrl) {
    alert("Image not available to share");
    return;
  }

  const msg = currentImage?.message;
  const tag = currentImage?.tagno;

  let storeData = null;
  
  try {
    const { value } = await Preferences.get({ key: 'storeData' });
    storeData = value ? JSON.parse(value) : null;
  } catch (e) {
    storeData = null;
  }
  
  const jewellerName = storeData?.Name || "KUMUDU IMAGE APP";
  


  const itemGrossWt = msg?.gross_orig ? `${parseFloat(msg.gross_orig).toFixed(3)}` : "";

  try {
    const response = await fetch(verifiedUrl);
    if (!response.ok) throw new Error(`Failed to fetch image: ${response.status}`);
    const blob = await response.blob();

    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const fileName = `${tag}_${Date.now()}.jpg`;

    await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    });

    const uriResult = await Filesystem.getUri({
      directory: Directory.Cache,
      path: fileName,
    });

    
    await Share.share({
         title: "Share Image",
         text: `*Greeting from ${jewellerName}*\n
           ${msg?.itemname}\n
           Gross Wt:${itemGrossWt} g`,
         files: [uriResult.uri],
       });

    setTimeout(async () => {
      try {
        await Filesystem.deleteFile({
          path: fileName,
          directory: Directory.Cache,
        });
      } catch {}
    }, 3000);

  } catch (error) {
    alert(`Failed to share image: ${error.message}`);
  }
};  

const handleDownload = async () => {
  try {
    if (!verifiedUrl) {
      alert("Image not available to download.");
      return;
    }

    const tag = currentImage?.tagno;

    const response = await fetch(verifiedUrl);
    if (!response.ok) throw new Error(`Failed to fetch image: ${response.status}`);
    const blob = await response.blob();

    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const fileName = `${tag}.jpg`;

    if (Capacitor.isNativePlatform()) {
      await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });

      alert("✅ Image saved to Documents folder.");
    } else {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = fileName;
      link.click();
    }
  } catch (error) {
    console.error("❌ Download failed:", error);
    alert("Failed to download image: " + error.message);
  }
};

const handleInfo = () => {
  const msg = currentImage?.message;
  const tag = currentImage?.tagno;
  const gWt = msg?.gross_orig ? `${parseFloat(msg.gross_orig).toFixed(3)}` : "";
  const nWt = msg?.Netwt ? `${parseFloat(msg.Netwt).toFixed(3)}` : "";

  const infoText = `
Item Details:
Tag: ${tag}
GrossWt / NetWt: ${gWt} gms / ${nWt} gms
Pice cost:${msg.making_charge}
Item: ${msg?.itemname}
Design: ${msg?.designName}
Purity: ${msg?.purity_name}
Store: ${msg?.storeid}-${msg?.branchid}
  `.trim();
  alert(infoText);
};
  // Reset zoom/rotation when image changes
  useEffect(() => {
    setRotation(0);
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setIsDragging(false);
  }, [currentIndex]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setRotation(0);
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setIsDragging(false);
      setVerifiedUrl(null);
      setIsVerifying(true);
      setUrlError(false);
    }
  }, [open]);

  if (!images || images.length === 0 || currentIndex < 0 || currentIndex >= images.length) {
    return null;
  }

  const currentImage = images[currentIndex];
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < images.length - 1;

  const handleRotate = () => {
    setRotation((prev) => prev + 90);
  };

const handleWheel = (e) => {
  e.preventDefault();
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  setScale((prev) => {
    const newScale = Math.max(0.5, Math.min(prev * delta, 10));
    // Reset position when zooming back to 1x or below
    if (newScale <= 1 && prev > 1) {
      setPosition({ x: 0, y: 0 });
    }
    return newScale;
  });
};

  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(
        touch2.clientX - touch1.clientX,
        touch2.clientY - touch1.clientY
      );
      touchDistance.current = distance;
    } else if (e.touches.length === 1 && scale > 1) {
      const touch = e.touches[0];
      setIsDragging(true);
      setDragStart({ x: touch.clientX - position.x, y: touch.clientY - position.y });
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(
        touch2.clientX - touch1.clientX,
        touch2.clientY - touch1.clientY
      );
      
   if (touchDistance.current > 0) {
  const delta = distance / touchDistance.current;
  setScale((prev) => {
    const newScale = Math.max(0.5, Math.min(prev * delta, 10));
    // Reset position when pinch-zooming back to 1x or below
    if (newScale <= 1 && prev > 1) {
      setPosition({ x: 0, y: 0 });
    }
    return newScale;
  });
}
touchDistance.current = distance;
    } else if (e.touches.length === 1 && isDragging && scale > 1) {
      e.preventDefault();
      const touch = e.touches[0];
      setPosition({
        x: touch.clientX - dragStart.x,
        y: touch.clientY - dragStart.y,
      });
    }
  };

  const handleTouchEnd = (e) => {
    setIsDragging(false);
    if (e.touches.length < 2) {
      touchDistance.current = 0;
    }
  };

  const handleMouseDown = (e) => {
    if (scale > 1) {
      e.preventDefault();
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging && scale > 1) {
      e.preventDefault();
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleDoubleClick = () => {
    if (scale === 1) {
      setScale(2.5);
    } else {
      setScale(1);
      setPosition({ x: 0, y: 0 });
    }
  };

  const handlePrev = () => {
    if (hasPrev) {
      onNavigate?.(currentIndex - 1);
    }
  };

  const handleNext = () => {
    if (hasNext) {
      onNavigate?.(currentIndex + 1);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen
      PaperProps={{
        sx: {
          pb: safeAreaBottom, 
          pt: safeAreaTop,
          background: "rgba(0,0,0,0.95)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        },
      }}
    >
      <DialogContent
        ref={containerRef}
        sx={{
          padding: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          position: "relative",
          overflow: "hidden",
          width: "100%",
          height: "100%",
          touchAction: scale > 1 ? "none" : "auto",
        }}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Close Button */}
        <IconButton
          onClick={onClose}
          sx={{
            position: "absolute",
            top: 10,
            right: 10,
            zIndex: 10,
            color: "white",
            backgroundColor: "rgba(0,0,0,0.5)",
            "&:hover": {
              backgroundColor: "rgba(0,0,0,0.7)",
            },
          }}
        >
          <CloseIcon />
        </IconButton>

        {/* Image Counter */}
        {images.length > 1 && (
          <Box
            sx={{
              position: "absolute",
              top: 10,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 10,
              color: "white",
              backgroundColor: "rgba(0,0,0,0.6)",
              px: 2,
              py: 0.5,
              borderRadius: 2,
              fontSize: "14px",
              fontWeight: "bold",
            }}
          >
            {currentIndex + 1} / {images.length}
          </Box>
        )}

        {/* 👇 Loading Indicator */}
        {isVerifying && (
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              minHeight: "50vh",
            }}
          >
            <CircularProgress size={50} sx={{ color: "white" }} />
          </Box>
        )}

        {/* 👇 Error Message */}
        {urlError && !isVerifying && (
          <Box
            sx={{
              color: "white",
              fontSize: "16px",
              textAlign: "center",
            }}
          >
            Image not available
          </Box>
        )}

        {/* 👇 Main Image - Only show when verified */}
        {!isVerifying && !urlError && verifiedUrl && (
          <Box
            ref={imageRef}
            onDoubleClick={handleDoubleClick}
            sx={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale}) rotate(${rotation}deg)`,
              transition: isDragging ? "none" : "transform 0.2s ease-out",
              cursor: scale > 1 ? (isDragging ? "grabbing" : "grab") : "zoom-in",
              userSelect: "none",
              maxWidth: "90vw",
              maxHeight: "70vh",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <img
              src={verifiedUrl}
              alt={currentImage.tagno || "Preview"}
              style={{
                maxWidth: "100%",
                maxHeight: "100%",
                objectFit: "contain",
                pointerEvents: "none",
              }}
              draggable={false}
            />
          </Box>
        )}

        {/* Previous Button */}
        {hasPrev && (
          <IconButton
            onClick={handlePrev}
            sx={{
              position: "absolute",
              left: 10,
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 10,
              color: "white",
              backgroundColor: "rgba(0,0,0,0.5)",
              "&:hover": {
                backgroundColor: "rgba(0,0,0,0.7)",
              },
              width: 50,
              height: 50,
            }}
          >
            <ChevronLeft sx={{ fontSize: 40 }} />
          </IconButton>
        )}

        {/* Next Button */}
        {hasNext && (
          <IconButton
            onClick={handleNext}
            sx={{
              position: "absolute",
              right: 10,
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 10,
              color: "white",
              backgroundColor: "rgba(0,0,0,0.5)",
              "&:hover": {
                backgroundColor: "rgba(0,0,0,0.7)",
              },
              width: 50,
              height: 50,
            }}
          >
            <ChevronRight sx={{ fontSize: 40 }} />
          </IconButton>
        )}

        {/* Bottom Action Buttons */}
        <Box
          sx={{
            position: "absolute",
            bottom: 15,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent:"space-evenly",
            alignItems: "center",
            //gap: 2,
            //px: 2,
          }}
        >
          <IconButton
            onClick={handleShare}
            sx={{
              color: "#07543a",
              backgroundColor: "rgba(255,255,255,0.86)",
              "&:hover": {
                backgroundColor: "rgba(255,255,255,0.95)",
              },
            }}
            size="large"
            disabled={isVerifying || urlError}
          >
            <ShareIcon />
          </IconButton>

        {isAndroid() && (  <IconButton
             onClick={handleDownload}
            sx={{
              color: "#07543a",
              backgroundColor: "rgba(255,255,255,0.86)",
              "&:hover": {
                backgroundColor: "rgba(255,255,255,0.95)",
              },
            }}
            size="large"
            disabled={isVerifying || urlError}
          >
            <FileDownloadIcon />
          </IconButton>)}

          <IconButton
            onClick={handleRotate}
            sx={{
              color: "#07543a",
              backgroundColor: "rgba(255,255,255,0.86)",
              "&:hover": {
                backgroundColor: "rgba(255,255,255,0.95)",
              },
            }}
            size="large"
            disabled={isVerifying || urlError}
          >
            <RotateRight />
          </IconButton>

          <IconButton
            onClick={handleInfo}
            sx={{
              color: "#07543a",
              backgroundColor: "rgba(255, 255, 255, 0.86)",
              "&:hover": {
                backgroundColor: "rgba(255, 255, 255, 0.95)",
              },
            }}
            size="large"
          >
            <InfoIcon />
          </IconButton>
        </Box>

        {/* Zoom Indicator */}
        {scale !== 1 && !isVerifying && (
          <Box
            sx={{
              position: "absolute",
              top: 50,
              right: 10,
              color: "white",
              backgroundColor: "rgba(0,0,0,0.6)",
              px: 1.5,
              py: 0.5,
              borderRadius: 1,
              fontSize: "12px",
              fontWeight: "bold",
            }}
          >
            {Math.round(scale * 100)}%
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ImagePreviewDialog;