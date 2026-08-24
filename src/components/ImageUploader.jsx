// src/components/ImageUploader.jsx
import React, { useState, useRef } from "react";
import EditCanvas from "./ImageCanvas";
import { openEditor } from "react-profile";
import PhotoPickerModal from "./PhotoPickerModal";
import { Box, Button, Zoom, CircularProgress } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";

const ImageUploader = ({ tag, imageSrc, itemDetails, onSave, onCancel }) => {
  const [mainImageSrc, setMainImageSrc] = useState(imageSrc);
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);
  const [showEditor, setShowEditor] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const stageRef = useRef();

  const handleCropDone = async () => {
    try {
      setShowEditor(false);
      const result = await openEditor({ src: mainImageSrc });
      const editedImage = result?.editedImage?.getDataURL();
      if (editedImage) {
        setMainImageSrc(editedImage);
      }
    } catch (err) {
      console.error("Image crop failed:", err);
    } finally {
      setShowEditor(true);
    }
  };

  const handleFinalSave = () => {
    const uri = stageRef.current?.toDataURL({ pixelRatio: 2 });
    onSave(uri);
  };

  const handlePhotoCapture = (dataUrl) => {
    setMainImageSrc(dataUrl);
  };

  const handleUpload = async () => {
    try {
      setUploading(true);
      setUploadDone(false);
      const uri = stageRef.current?.toDataURL({ pixelRatio: 2 });
      const blob = await (await fetch(uri)).blob();
      const formData = new FormData();

      formData.append("image", blob, `${tag.toUpperCase()}.jpg`);
      formData.append(
        "containerName",
        `${itemDetails?.message[0].store_id}-${itemDetails?.message[0].branch_id.toLowerCase()}`
      );

      const res = await fetch("https://savingappbackend-etducad0cuhkbud8.centralindia-01.azurewebsites.net/api/admin/uploadimagetoblob", {
        method: "POST",
        body: formData,
        headers: { Accept: "application/json" },
      });

      if (res.ok) {
        setUploadDone(true);
        setTimeout(() => {
          setUploading(false);
          handleFinalSave();
        }, 1000);
      } else {
        alert("Upload failed");
        setUploading(false);
      }
    } catch (err) {
      console.error("Upload error:", err);
      alert("Upload error");
      setUploading(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 9999 }}>
      {uploading && (
        <Box sx={{
          position: "absolute", inset: 0, bgcolor: "rgba(0,0,0,0.5)",
          display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", zIndex: 9999
        }}>
          {!uploadDone ? (
            <>
              <CircularProgress size={60} />
              <Box color="#fff" mt={1}>Uploading…</Box>
            </>
          ) : (
            <Zoom in={uploadDone}>
              <CheckCircleIcon sx={{ fontSize: 80, color: "limegreen" }} />
            </Zoom>
          )}
        </Box>
      )}

      <PhotoPickerModal open={showPicker} onClose={() => setShowPicker(false)} onPick={handlePhotoCapture} />

      {showEditor && (
        <EditCanvas
          imageSrc={mainImageSrc}
          tag={tag}
          itemDetails={itemDetails}
          stageRef={stageRef}
          onBack={onCancel}
          onCrop={handleCropDone}
          onUpload={handleUpload}
          onPhotoPicker={() => setShowPicker(true)}
        />
      )}
    </div>
  );
};

export default ImageUploader;
