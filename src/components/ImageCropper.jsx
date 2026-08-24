import React, { useRef, useState } from 'react';
import {
  Cropper,
  CircleStencil,
  RectangleStencil,
  ImageRestriction,
} from 'react-advanced-cropper';
import 'react-advanced-cropper/dist/style.css';
import 'react-advanced-cropper/dist/themes/bubble.css';
import {
  IconButton,
  Box,
  AppBar,
  Toolbar,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import DoneIcon from '@mui/icons-material/Done';
import CancelIcon from '@mui/icons-material/Cancel';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { useSafeAreaTop, useSafeAreaBottom } from "../utils/safeArea";
import FloatingBar from "./FloatingBar";

const ImageCropper = ({ image, onClose, onDone }) => {
  const cropperRef = useRef(null);
  const [stencil, setStencil] = useState('rectangle');
    const top = useSafeAreaTop();
   const bottom = useSafeAreaBottom();
  const handleReset = () => {
    cropperRef.current?.reset();
  };

//   const handleCrop = () => {
//     const cropper = cropperRef.current;
//     if (cropper) {
//       const canvas = cropper.getCanvas();
//       if (canvas) {
//         const dataUrl = canvas.toDataURL('image/jpeg', 1.0);
//         onDone(dataUrl);
//       }
//     }
//   };
const handleCrop = () => {
  const cropper = cropperRef.current;

  if (cropper) {
    const canvas = cropper.getCanvas({
      imageSmoothingEnabled: false,
      imageSmoothingQuality: 'high',
      fillColor: null,
    });

    if (canvas) {
      const dataUrl = canvas.toDataURL('image/jpeg', 1.0);
      onDone(dataUrl);
    }
  }
};

  const StencilComponent = stencil === 'circle' ? CircleStencil : RectangleStencil;

  return (
    <FloatingBar
    top={0}
        sx={{
        position: 'fixed',
        //pt: "env(safe-area-inset-top)",
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        bgcolor: 'background.default',
        zIndex: 9999999,
        display: 'flex',
        flexDirection: 'column',
         paddingTop: top,
        //paddingBottom: bottom,
        //minHeight: "100vh",
      }}
    >
      <AppBar
        position="static"
        sx={{
          backgroundColor:"transparent",
          backdropFilter: 'blur(8px)',
          boxShadow: 'none',
        }}
      >
        <Toolbar>
          <IconButton onClick={onClose}><CancelIcon /></IconButton>
          <IconButton onClick={handleReset}><RestartAltIcon /></IconButton>
          <ToggleButtonGroup
            exclusive
            value={stencil}
            onChange={(e, val) => val && setStencil(val)}
            size="small"
            sx={{ mx: 2 }}
          >
            <ToggleButton value="rectangle">▭</ToggleButton>
            <ToggleButton value="circle">◯</ToggleButton>
          </ToggleButtonGroup>
          <Box flexGrow={1} />
          <IconButton onClick={handleCrop}><DoneIcon /></IconButton>
        </Toolbar>
      </AppBar>

      <Box flexGrow={1} position="relative">
        <Cropper
          ref={cropperRef}
          src={image}
          stencilComponent={StencilComponent}
          stencilProps={{ grid: true }}
          imageRestriction={ImageRestriction.stencil}
          className="bubble-theme"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />
      </Box>
    </FloatingBar>
  );
};

export default ImageCropper;
