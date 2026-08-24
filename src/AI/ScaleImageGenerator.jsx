import React, { useState, useRef, useEffect } from 'react';
import { Camera } from 'lucide-react';

import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import PhotoPickerModal from '../components/PhotoPickerModal';

// Component 1: Scale Editor - Auto-fit jewelry to detected size
 const JewelryScaleEditorAutoFit = ({ imageUrl, itemWidth, itemHeight, unit, onSaveComplete }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedImage, setProcessedImage] = useState(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (imageUrl && itemWidth && itemHeight) {
      processImage();
    }
  }, [imageUrl, itemWidth, itemHeight, unit]);

  // Unit conversion
  const convertToCm = (value, fromUnit) => {
    if (fromUnit === 'inch') return value * 2.54;
    if (fromUnit === 'mm') return value / 10;
    return value; // cm
  };

  const convertFromCm = (valueCm, toUnit) => {
    if (toUnit === 'inch') return valueCm / 2.54;
    if (toUnit === 'mm') return valueCm * 10;
    return valueCm; // cm
  };

  // Ultra-advanced background removal
  const removeBackgroundAdvanced = (imageData) => {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    const getSampleColor = () => {
      const cornerSize = Math.min(30, Math.floor(width / 4), Math.floor(height / 4));
      const samples = [];
      
      for (let y = 0; y < cornerSize; y++) {
        for (let x = 0; x < cornerSize; x++) {
          samples.push([x, y]);
          samples.push([width - 1 - x, y]);
          samples.push([x, height - 1 - y]);
          samples.push([width - 1 - x, height - 1 - y]);
        }
      }
      
      let r = 0, g = 0, b = 0;
      samples.forEach(([x, y]) => {
        const idx = (y * width + x) * 4;
        r += data[idx];
        g += data[idx + 1];
        b += data[idx + 2];
      });
      
      return { r: r / samples.length, g: g / samples.length, b: b / samples.length };
    };
    
    const bgColor = getSampleColor();
    
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      
      const diffR = Math.abs(r - bgColor.r);
      const diffG = Math.abs(g - bgColor.g);
      const diffB = Math.abs(b - bgColor.b);
      
      // Better threshold handling (±40 tolerance)
      if (diffR < 40 && diffG < 40 && diffB < 40) {
        data[i + 3] = 0;
      } else if (a < 50) {
        data[i + 3] = 0;
      }
    }
    
    return imageData;
  };

  // Get tight jewelry bounds with flood fill
  const getImageBounds = (imageData) => {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    let minX = width, minY = height, maxX = 0, maxY = 0;
    let hasContent = false;
    const pixelMap = [];
    
    for (let y = 0; y < height; y++) {
      pixelMap[y] = [];
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 30) {
          hasContent = true;
          pixelMap[y][x] = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    
    if (!hasContent) {
      return { minX: 0, minY: 0, maxX: width, maxY: height };
    }
    
    const visited = {};
    let largestComponent = { pixels: [], size: 0 };
    
    const floodFill = (startX, startY) => {
      const component = [];
      const queue = [[startX, startY]];
      visited[`${startX},${startY}`] = true;
      
      while (queue.length > 0) {
        const [x, y] = queue.shift();
        component.push([x, y]);
        
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            const key = `${nx},${ny}`;
            
            if (nx >= 0 && nx < width && ny >= 0 && ny < height && 
                !visited[key] && pixelMap[ny] && pixelMap[ny][nx]) {
              visited[key] = true;
              queue.push([nx, ny]);
            }
          }
        }
      }
      
      return component;
    };
    
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (pixelMap[y] && pixelMap[y][x] && !visited[`${x},${y}`]) {
          const component = floodFill(x, y);
          
          if (component.length > largestComponent.size) {
            largestComponent = { pixels: component, size: component.length };
          }
        }
      }
    }
    
    if (largestComponent.pixels.length > 0) {
      minX = width;
      minY = height;
      maxX = 0;
      maxY = 0;
      
      largestComponent.pixels.forEach(([x, y]) => {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      });
    }
    
    const padding = 3;
    return { 
      minX: Math.max(0, minX - padding), 
      minY: Math.max(0, minY - padding), 
      maxX: Math.min(width, maxX + padding), 
      maxY: Math.min(height, maxY + padding) 
    };
  };

  // Draw grid for CM
  const drawGridCm = (ctx, startX, startY, width, height, totalCmX, totalCmY) => {
    const cmToPxX = width / totalCmX;
    const cmToPxY = height / totalCmY;
    
    // MM grid
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 0.5;
    
    for (let i = 0; i <= totalCmX * 10; i++) {
      const x = startX + (i * cmToPxX / 10);
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, startY + height);
      ctx.stroke();
    }
    
    for (let i = 0; i <= totalCmY * 10; i++) {
      const y = startY + (i * cmToPxY / 10);
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + width, y);
      ctx.stroke();
    }
    
    // CM grid
    ctx.strokeStyle = '#d0d0d0';
    ctx.lineWidth = 1;
    
    for (let i = 0; i <= totalCmX; i++) {
      const x = startX + (i * cmToPxX);
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, startY + height);
      ctx.stroke();
    }
    
    for (let i = 0; i <= totalCmY; i++) {
      const y = startY + (i * cmToPxY);
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + width, y);
      ctx.stroke();
    }
  };

  // Draw grid for Inches
  const drawGridInch = (ctx, startX, startY, width, height, totalInchX, totalInchY) => {
    const inchToPxX = width / totalInchX;
    const inchToPxY = height / totalInchY;
    
    // 1/16 inch grid (fine)
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 0.3;
    
    for (let i = 0; i <= totalInchX * 16; i++) {
      const x = startX + (i * inchToPxX / 16);
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, startY + height);
      ctx.stroke();
    }
    
    for (let i = 0; i <= totalInchY * 16; i++) {
      const y = startY + (i * inchToPxY / 16);
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + width, y);
      ctx.stroke();
    }
    
    // 1/4 inch grid
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 0.7;
    
    for (let i = 0; i <= totalInchX * 4; i++) {
      const x = startX + (i * inchToPxX / 4);
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, startY + height);
      ctx.stroke();
    }
    
    for (let i = 0; i <= totalInchY * 4; i++) {
      const y = startY + (i * inchToPxY / 4);
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + width, y);
      ctx.stroke();
    }
    
    // Inch grid
    ctx.strokeStyle = '#d0d0d0';
    ctx.lineWidth = 1;
    
    for (let i = 0; i <= totalInchX; i++) {
      const x = startX + (i * inchToPxX);
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, startY + height);
      ctx.stroke();
    }
    
    for (let i = 0; i <= totalInchY; i++) {
      const y = startY + (i * inchToPxY);
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + width, y);
      ctx.stroke();
    }
  };

  // Draw horizontal scale for CM
  const drawHorizontalScaleCm = (ctx, x, y, width, totalCm) => {
    const cmToPx = width / totalCm;
    
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();
    
    // Major marks (cm)
    for (let i = 0; i <= totalCm; i++) {
      const xPos = x + (i * cmToPx);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(xPos, y);
      ctx.lineTo(xPos, y + 40);
      ctx.stroke();
    }
    
    // Minor marks (mm)
    ctx.lineWidth = 0.8;
    for (let i = 0; i < totalCm; i++) {
      for (let mm = 1; mm < 10; mm++) {
        const xPos = x + ((i + mm / 10) * cmToPx);
        const tickLength = mm === 5 ? 30 : 15;
        
        ctx.beginPath();
        ctx.moveTo(xPos, y);
        ctx.lineTo(xPos, y + tickLength);
        ctx.stroke();
      }
    }
    
    // Numbers
    ctx.fillStyle = '#000';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    
    for (let i = 0; i <= totalCm; i++) {
      const xPos = x + (i * cmToPx);
      ctx.fillText(i.toString(), xPos, y + 70);
    }
    
    // Unit label
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Cm', x - 50, y - 10);
  };

  // Draw horizontal scale for Inches
  const drawHorizontalScaleInch = (ctx, x, y, width, totalInch) => {
    const inchToPx = width / totalInch;
    
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();
    
    // Draw all subdivisions for each inch
    for (let i = 0; i <= Math.floor(totalInch); i++) {
      const xBase = x + (i * inchToPx);
      
      // Major mark (whole inch) - longest
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xBase, y);
      ctx.lineTo(xBase, y + 40);
      ctx.stroke();
      
      // Only draw subdivisions if not the last inch
      if (i < Math.floor(totalInch)) {
        // 1/16 inch marks (16 subdivisions per inch)
        ctx.lineWidth = 0.6;
        for (let j = 1; j < 16; j++) {
          const xPos = xBase + (j * inchToPx / 16);
          let tickLength;
          
          // Determine tick length based on fraction
          if (j === 8) {
            // 1/2 inch - second longest
            tickLength = 30;
            ctx.lineWidth = 1.0;
          } else if (j % 4 === 0) {
            // 1/4 inch (4, 12) - medium long
            tickLength = 25;
            ctx.lineWidth = 0.9;
          } else if (j % 2 === 0) {
            // 1/8 inch (2, 6, 10, 14) - medium
            tickLength = 20;
            ctx.lineWidth = 0.7;
          } else {
            // 1/16 inch (1, 3, 5, 7, 9, 11, 13, 15) - shortest
            tickLength = 15;
            ctx.lineWidth = 0.6;
          }
          
          ctx.beginPath();
          ctx.moveTo(xPos, y);
          ctx.lineTo(xPos, y + tickLength);
          ctx.stroke();
        }
      }
    }
    
    // Handle fractional last inch if exists
    if (totalInch % 1 !== 0) {
      const lastWholeInch = Math.floor(totalInch);
      const fraction = totalInch - lastWholeInch;
      const xBase = x + (lastWholeInch * inchToPx);
      const remainingPx = fraction * inchToPx;
      
      // Draw appropriate subdivisions for the fractional part
      const sixteenthsPx = inchToPx / 16;
      const numSixteenths = Math.floor((remainingPx / sixteenthsPx));
      
      ctx.lineWidth = 0.6;
      for (let j = 1; j <= numSixteenths; j++) {
        const xPos = xBase + (j * sixteenthsPx);
        let tickLength;
        
        if (j === 8) {
          tickLength = 30;
          ctx.lineWidth = 1.0;
        } else if (j % 4 === 0) {
          tickLength = 25;
          ctx.lineWidth = 0.9;
        } else if (j % 2 === 0) {
          tickLength = 20;
          ctx.lineWidth = 0.7;
        } else {
          tickLength = 15;
          ctx.lineWidth = 0.6;
        }
        
        ctx.beginPath();
        ctx.moveTo(xPos, y);
        ctx.lineTo(xPos, y + tickLength);
        ctx.stroke();
      }
      
      // Final mark at the end
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + width, y);
      ctx.lineTo(x + width, y + 40);
      ctx.stroke();
    }
    
    // Numbers (whole inches only)
    ctx.fillStyle = '#000';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    
    for (let i = 0; i <= Math.ceil(totalInch); i++) {
      const xPos = x + (i * inchToPx);
      if (xPos <= x + width) {
        ctx.fillText(i.toString(), xPos, y + 70);
      }
    }
    
    // Unit label
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Inch', x - 50, y - 10);
  };

  // Draw vertical scale for CM
  const drawVerticalScaleCm = (ctx, x, y, height, totalCm) => {
    const cmToPx = height / totalCm;
    
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + height);
    ctx.stroke();
    
    // Major marks (cm)
    for (let i = 0; i <= totalCm; i++) {
      const yPos = y + height - (i * cmToPx);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, yPos);
      ctx.lineTo(x - 40, yPos);
      ctx.stroke();
    }
    
    // Minor marks (mm)
    ctx.lineWidth = 0.8;
    for (let i = 0; i < totalCm; i++) {
      for (let mm = 1; mm < 10; mm++) {
        const yPos = y + height - ((i + mm / 10) * cmToPx);
        const tickLength = mm === 5 ? 30 : 15;
        
        ctx.beginPath();
        ctx.moveTo(x, yPos);
        ctx.lineTo(x - tickLength, yPos);
        ctx.stroke();
      }
    }
    
    // Numbers
    ctx.fillStyle = '#000';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    
    for (let i = 0; i <= totalCm; i++) {
      const yPos = y + height - (i * cmToPx);
      ctx.fillText(i.toString(), x - 70, yPos + 6);
    }
    
    // Unit label
    ctx.font = 'bold 14px Arial';
    ctx.save();
    ctx.translate(x - 95, y + height + 25);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Cm', 0, 0);
    ctx.restore();
  };

  // Draw vertical scale for Inches
  const drawVerticalScaleInch = (ctx, x, y, height, totalInch) => {
    const inchToPx = height / totalInch;
    
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + height);
    ctx.stroke();
    
    // Draw all subdivisions for each inch (from bottom to top, 0 at bottom)
    for (let i = 0; i <= Math.floor(totalInch); i++) {
      const yBase = y + height - (i * inchToPx);
      
      // Major mark (whole inch) - longest
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, yBase);
      ctx.lineTo(x - 40, yBase);
      ctx.stroke();
      
      // Only draw subdivisions if not the last inch
      if (i < Math.floor(totalInch)) {
        // 1/16 inch marks (16 subdivisions per inch)
        ctx.lineWidth = 0.6;
        for (let j = 1; j < 16; j++) {
          const yPos = yBase - (j * inchToPx / 16);
          let tickLength;
          
          // Determine tick length based on fraction
          if (j === 8) {
            // 1/2 inch - second longest
            tickLength = 30;
            ctx.lineWidth = 1.0;
          } else if (j % 4 === 0) {
            // 1/4 inch (4, 12) - medium long
            tickLength = 25;
            ctx.lineWidth = 0.9;
          } else if (j % 2 === 0) {
            // 1/8 inch (2, 6, 10, 14) - medium
            tickLength = 20;
            ctx.lineWidth = 0.7;
          } else {
            // 1/16 inch (1, 3, 5, 7, 9, 11, 13, 15) - shortest
            tickLength = 15;
            ctx.lineWidth = 0.6;
          }
          
          ctx.beginPath();
          ctx.moveTo(x, yPos);
          ctx.lineTo(x - tickLength, yPos);
          ctx.stroke();
        }
      }
    }
    
    // Handle fractional last inch if exists
    if (totalInch % 1 !== 0) {
      const lastWholeInch = Math.floor(totalInch);
      const fraction = totalInch - lastWholeInch;
      const yBase = y + height - (lastWholeInch * inchToPx);
      const remainingPx = fraction * inchToPx;
      
      // Draw appropriate subdivisions for the fractional part
      const sixteenthsPx = inchToPx / 16;
      const numSixteenths = Math.floor((remainingPx / sixteenthsPx));
      
      ctx.lineWidth = 0.6;
      for (let j = 1; j <= numSixteenths; j++) {
        const yPos = yBase - (j * sixteenthsPx);
        let tickLength;
        
        if (j === 8) {
          tickLength = 30;
          ctx.lineWidth = 1.0;
        } else if (j % 4 === 0) {
          tickLength = 25;
          ctx.lineWidth = 0.9;
        } else if (j % 2 === 0) {
          tickLength = 20;
          ctx.lineWidth = 0.7;
        } else {
          tickLength = 15;
          ctx.lineWidth = 0.6;
        }
        
        ctx.beginPath();
        ctx.moveTo(x, yPos);
        ctx.lineTo(x - tickLength, yPos);
        ctx.stroke();
      }
      
      // Final mark at the end
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 40, y);
      ctx.stroke();
    }
    
    // Numbers (whole inches only, from bottom to top)
    ctx.fillStyle = '#000';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    
    for (let i = 0; i <= Math.ceil(totalInch); i++) {
      const yPos = y + height - (i * inchToPx);
      if (yPos >= y) {
        ctx.fillText(i.toString(), x - 70, yPos + 6);
      }
    }
    
    // Unit label
    ctx.font = 'bold 14px Arial';
    ctx.save();
    ctx.translate(x - 95, y + height + 25);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Inch', 0, 0);
    ctx.restore();
  };

  const processImage = async () => {
    setIsProcessing(true);
    
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
      
      tempCanvas.width = img.width;
      tempCanvas.height = img.height;
      
      tempCtx.drawImage(img, 0, 0);
      
      const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
      const processedData = removeBackgroundAdvanced(imageData);
      const bounds = getImageBounds(processedData);
      
      const contentWidth = bounds.maxX - bounds.minX;
      const contentHeight = bounds.maxY - bounds.minY;
      
      const croppedCanvas = document.createElement('canvas');
      const croppedCtx = croppedCanvas.getContext('2d');
      croppedCanvas.width = contentWidth;
      croppedCanvas.height = contentHeight;
      
      tempCtx.putImageData(processedData, 0, 0);
      croppedCtx.drawImage(
        tempCanvas,
        bounds.minX, bounds.minY, contentWidth, contentHeight,
        0, 0, contentWidth, contentHeight
      );
      
      // Convert input to cm for calculation
      const itemWCm = convertToCm(parseFloat(itemWidth), unit);
      const itemHCm = convertToCm(parseFloat(itemHeight), unit);
      
      // Fixed pixels per cm
      const pxPerCm = 100;
      
      // Calculate scale dimensions based on display unit
      let totalScaleWidth, totalScaleHeight;
      
      if (unit === 'inch') {
        totalScaleWidth = convertFromCm(itemWCm + 3, 'inch');
        totalScaleHeight = convertFromCm(itemHCm + 3, 'inch');
      } else {
        // For mm, convert to cm for display
        totalScaleWidth = itemWCm + 3;
        totalScaleHeight = itemHCm + 3;
      }
      
      const scaleMarginLeft = 130;
      const scaleMarginBottom = 130;
      
      let finalScaleWidth, finalScaleHeight;
      
      if (unit === 'inch') {
        finalScaleWidth = totalScaleWidth * (pxPerCm * 2.54); // inch to px
        finalScaleHeight = totalScaleHeight * (pxPerCm * 2.54);
      } else {
        finalScaleWidth = totalScaleWidth * pxPerCm;
        finalScaleHeight = totalScaleHeight * pxPerCm;
      }
      
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      canvas.width = scaleMarginLeft + finalScaleWidth;
      canvas.height = finalScaleHeight + scaleMarginBottom;
      
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw grid and scales based on unit
      if (unit === 'inch') {
        drawGridInch(ctx, scaleMarginLeft, 0, finalScaleWidth, finalScaleHeight, totalScaleWidth, totalScaleHeight);
        drawVerticalScaleInch(ctx, scaleMarginLeft, 0, finalScaleHeight, totalScaleHeight);
        drawHorizontalScaleInch(ctx, scaleMarginLeft, finalScaleHeight, finalScaleWidth, totalScaleWidth);
      } else {
        // cm or mm (display in cm)
        drawGridCm(ctx, scaleMarginLeft, 0, finalScaleWidth, finalScaleHeight, totalScaleWidth, totalScaleHeight);
        drawVerticalScaleCm(ctx, scaleMarginLeft, 0, finalScaleHeight, totalScaleHeight);
        drawHorizontalScaleCm(ctx, scaleMarginLeft, finalScaleHeight, finalScaleWidth, totalScaleWidth);
      }
      
      // Stretch image to fit exact dimensions
      const targetWidthPx = itemWCm * pxPerCm;
      const targetHeightPx = itemHCm * pxPerCm;
      
      const jewelryX = scaleMarginLeft;
      const jewelryY = finalScaleHeight - targetHeightPx;
      
      ctx.drawImage(croppedCanvas, jewelryX, jewelryY, targetWidthPx, targetHeightPx);
      
      const dataUrl = canvas.toDataURL('image/png');
      setProcessedImage(dataUrl);
      setIsProcessing(false);
      // new line added 
      if (onSaveComplete) {
  onSaveComplete(dataUrl);
}
    };
    
    img.onerror = () => {
      setIsProcessing(false);
      alert('Error loading image');
    };
    
    img.src = imageUrl;
  };

//   const handleSave = () => {
//     if (processedImage && onSaveComplete) {
//       onSaveComplete(processedImage);
//     }
//   };

  return (
    <div >
     

   {/* {isProcessing && (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Processing image...</p>
        </div>
      )} */}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};


export default JewelryScaleEditorAutoFit;
