import { useState, useRef,useEffect  } from 'react';
import { Dialog, IconButton, Box, Typography, Slider } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

export default function ImagePreviewModal({ open, images, currentIndex, onClose }) {
  const [index, setIndex] = useState(currentIndex);
  const [scale, setScale] = useState(1);
  const imgRef = useRef();

  const handlePrev = () => setIndex(prev => (prev - 1 + images.length) % images.length);
  const handleNext = () => setIndex(prev => (prev + 1) % images.length);
useEffect(() => setIndex(currentIndex), [currentIndex]);
  if (!images.length) return null;
  const currentImg = images[index];

  return (
    <Dialog open={open} onClose={onClose} fullScreen>
      <Box sx={{ height: '100vh', bgcolor: 'black', display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}>
          <IconButton onClick={onClose} color="inherit">
            <CloseIcon sx={{ color: 'white' }} />
          </IconButton>
        </Box>
        {/* Main Image with zoom */}
        <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <IconButton onClick={handlePrev} sx={{ position: 'absolute', left: 8, color: 'white', zIndex: 1 }}>
            <ChevronLeftIcon fontSize="large" />
          </IconButton>
          <img
            ref={imgRef}
            src={currentImg.url}
            alt={currentImg.tag}
            style={{
              maxWidth: '90%',
              maxHeight: '90%',
              transform: `scale(${scale})`,
              transition: 'transform 0.2s',
              cursor: 'zoom-in',
            }}
            onClick={() => setScale(s => (s === 1 ? 2 : 1))}
          />
          <IconButton onClick={handleNext} sx={{ position: 'absolute', right: 8, color: 'white', zIndex: 1 }}>
            <ChevronRightIcon fontSize="large" />
          </IconButton>
        </Box>
        {/* Bottom thumbnail slider */}
        {images.length > 1 && (
          <Box sx={{ display: 'flex', overflowX: 'auto', p: 1, gap: 1, justifyContent: 'center', bgcolor: 'rgba(0,0,0,0.5)' }}>
            {images.map((img, i) => (
              <Box
                key={i}
                onClick={() => setIndex(i)}
                sx={{
                  border: i === index ? '2px solid white' : '2px solid transparent',
                  borderRadius: 1,
                  cursor: 'pointer',
                  opacity: i === index ? 1 : 0.6,
                }}
              >
                <img src={img.url} alt={img.tag} style={{ width: 48, height: 48, objectFit: 'cover' }} />
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Dialog>
  );
}