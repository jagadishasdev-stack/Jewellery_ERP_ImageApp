import React, { useRef, useState, useEffect } from "react";
import Konva from "konva";
import {
  Stage,
  Layer,
  Image as KonvaImage,
  Text,
  Rect,
  Group,
  Transformer,
} from "react-konva";
import useImage from "use-image";
import { Box, Button, IconButton } from "@mui/material";
import CropIcon from "@mui/icons-material/Crop";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import "react-profile/themes/dark";
import { openEditor } from "react-profile";
import { CircularProgress, Zoom } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PhotoPickerModal from "../components/PhotoPickerModal";
import axios from "axios";
//import watermark from "./804-jjj.png"
import { getStorePath } from "../utils/store";
import ImageCropper from "../components/ImageCropper";
import { useSafeAreaTop, useSafeAreaBottom } from "../utils/safeArea";
import { useImageSettings } from '../context/AppSettingsContext';
function getAverageBrightness(image, x, y, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    // brightness = (0.299*R + 0.587*G + 0.114*B)
    const brightness = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    total += brightness;
  }

  return total / (data.length / 4); // Average brightness
}

const DesignImageEditor = ({  imageSrc, itemDetails, onSave, onCancel }) => {
    const top = useSafeAreaTop();
    const bottom = useSafeAreaBottom();
  // ---------------------------------------------------------------------
  // 1.  LOGO LOAD (original + transparent version)
  // ---------------------------------------------------------------------
const { itemname, designname, itemid, designid } = itemDetails;
//const storePath = getStorePath();
const [storePath, setStorePath] = useState(null);
  const { settings } = useImageSettings(); 
useEffect(() => {
  const loadStorePath = async () => {
    const path = await getStorePath();
    setStorePath(path);
  };
  loadStorePath();
}, []);
// console.log("designimage",storePath);

  // const logoUrl = `https://kumuduorderapp.blob.core.windows.net/logo/${storePath}.jpeg`;

  // //const logoUrl = `https://kumuduorderapp.blob.core.windows.net/logo/804-jjj.jpeg`;
  // const watermark = `https://kumuduorderapp.blob.core.windows.net/watermark/${storePath}.png`;

  const logoUrl = (storePath && settings.showLogo)
  ? `https://kumuduorderapp.blob.core.windows.net/logo/${storePath}.jpeg`
  : null;

const watermark = (storePath && settings.showWatermark)
  ? `https://kumuduorderapp.blob.core.windows.net/watermark/${storePath}.png`
  : null;


  const [originalLogo] = useImage(logoUrl, "Anonymous");
  const transparentLogo = useTransparentLogo(settings.showLogo ? logoUrl : null); // ⬅️ improved
  //const [useTransparent, setUseTransparent] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
const [textColor, setTextColor] = useState("black");
  const [watermarkImage] = useImage(watermark, "Anonymous");
  const [showWatermark, setShowWatermark] = useState(!!watermark);

  // const logoImage = logoUrl
  //   ? transparentLogo
  //   : originalLogo;

  const logoImage = (logoUrl && transparentLogo) ? transparentLogo : originalLogo;

  // ---------------------------------------------------------------------
  // 2.  MAIN IMAGE + STAGE
  // ---------------------------------------------------------------------
  const [mainImageSrc, setMainImageSrc] = useState(imageSrc);
  const [mainImage] = useImage(mainImageSrc);

  const stageRef = useRef();
  const mainImgRef = useRef();
  const textRef = useRef();
  const logoRef = useRef();
  const trRef = useRef();
  //const [showEditor, setShowEditor] = useState(true);
  const [showCropper, setShowCropper] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  // base size constants
  const BASE_TEXT_WIDTH = 120;//120
  const BASE_TEXT_HEIGHT = 75;//75
  const BASE_FONT_SIZE = 16;

  const MIN_STICKER_W = 10;
  const MIN_STICKER_H = 40;
  const MIN_FONT = 4;

  const [textSize, setTextSize] = useState({
    width: BASE_TEXT_WIDTH,
    height: BASE_TEXT_HEIGHT,
  });
  const [textFontSize, setTextFontSize] = useState(BASE_FONT_SIZE);

  const [logoSize, setLogoSize] = useState({ width: 76, height: 60 });

  const [textPosition, setTextPosition] = useState({ x: 50, y: 350 });
  const [logoPosition, setLogoPosition] = useState({ x: 20, y: 20 });

  const STAGE_WIDTH = window.innerWidth;
  const STAGE_HEIGHT = window.visualViewport?.height || window.innerHeight;

  // ---------------------------------------------------------------------
  // 3.  Transparent‑logo helper  (unchanged)




  // ---------------------------------------------------------------------
  function useTransparentLogo(url) {
    const [image, setImage] = useState(null);

    useEffect(() => {
      if (!url) return;
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.src = url;

      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");

        ctx.drawImage(img, 0, 0);
        let imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        const THRESH = 225;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > THRESH && data[i + 1] > THRESH && data[i + 2] > THRESH)
            data[i + 3] = 0;
        }
        ctx.putImageData(imgData, 0, 0);

        imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        const w = canvas.width;
        const h = canvas.height;
        const idx = (x, y) => 4 * (y * w + x);
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const i = idx(x, y);
            if (d[i + 3] === 0) continue;
            let clear = false;
            for (let dy = -1; dy <= 1 && !clear; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const n = idx(x + dx, y + dy);
                if (d[n + 3] === 0) {
                  clear = true;
                  break;
                }
              }
            }
            if (clear && d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200)
              d[i + 3] = 0;
          }
        }
        ctx.putImageData(imgData, 0, 0);

        const t = new Image();
        t.src = canvas.toDataURL();
        t.onload = () => setImage(t);
      };
    }, [url]);

    return image;
  }

  // ---------------------------------------------------------------------
  // 4.  Fit main image and set initial sticker / logo positions once
  // ---------------------------------------------------------------------
  const getFittedImageProps = () => {
    if (!mainImage) return null;

    const scale = Math.min(
      STAGE_WIDTH / mainImage.width,
      STAGE_HEIGHT / mainImage.height,
      1
    );
    const w = mainImage.width * scale;
    const h = mainImage.height * scale;
    const x = (STAGE_WIDTH - w) / 2;
    const y = (STAGE_HEIGHT - h) / 2;
    return { width: w, height: h, x, y };
  };
  const imageProps = getFittedImageProps();

  const didInitPos = useRef(false);

  useEffect(() => {
    if (imageProps && !didInitPos.current) {
      didInitPos.current = true;

      // ✅ Logo to Top-Left
      setLogoPosition({
        x: imageProps.x + 10,
        y: imageProps.y + 5,
      });

      // ✅ Text (Sticker) to Bottom-Right
      setTextPosition({
        x: imageProps.x + imageProps.width - textSize.width - 10,
        y: imageProps.y + imageProps.height - textSize.height - 10,
      });
    }
  }, [imageProps, logoSize.width, logoSize.height, textSize.width, textSize.height]);



  // ---------------------------------------------------------------------
  // 5.  Transformer selection
  // ---------------------------------------------------------------------
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    if (selectedId === "text" && textRef.current) {
      tr.nodes([textRef.current]);
    } else if (selectedId === "logo" && logoRef.current) {
      tr.nodes([logoRef.current]);
    } else {
      tr.nodes([]);
    }
    tr.getLayer()?.batchDraw();
  }, [selectedId]);



useEffect(() => {
  if (!mainImage || !imageProps || !didInitPos.current) return;
if (!settings.showItemDetails) return;
  // Set logo and text positions once
  didInitPos.current = true;

  const textX = imageProps.x + imageProps.width - textSize.width - 10;
  const textY = imageProps.y + imageProps.height - textSize.height - 10;

  //setTextPosition({ x: textX, y: textY });

  // ✅ Calculate relative coords in image
  const relativeX = (textX - imageProps.x) / (imageProps.width / mainImage.width);
  const relativeY = (textY - imageProps.y) / (imageProps.height / mainImage.height);
  const sampleW = textSize.width / (imageProps.width / mainImage.width);
  const sampleH = textSize.height / (imageProps.height / mainImage.height);

  // ✅ Get brightness
  const brightness = getAverageBrightness(mainImage, relativeX, relativeY, sampleW, sampleH);

  console.log("Avg brightness under sticker:", brightness);

  setTextColor(brightness < 128 ? "white" : "black");
}, [imageProps, mainImage,settings.showItemDetails]);


  // ---------------------------------------------------------------------
  // 6.  EXPORT / CROP (unchanged)
  // ---------------------------------------------------------------------
  const handleExport = () => {
    if (!imageProps) return;
    const { x, y, width, height } = imageProps;
    return stageRef.current.toDataURL({
      pixelRatio: 2,
      x,
      y,
      width,
      height,
    });
  };

const handleCropDone = () => {
  setShowCropper(true);
};
  //*******For change image ************* */
  const handlePhotoCapture = (dataUrl) => {
    didInitPos.current = false;
    setMainImageSrc(dataUrl);
  };

  const handleFinalSave = () => onSave(handleExport());
  const handleUpload = async () => {
    try {
      setUploading(true);
      setUploadDone(false);

      const uri = handleExport();
      const blob = await (await fetch(uri)).blob();
      const formData = new FormData();
      //formData.append("image", blob, `${tag.toString().toUpperCase()}.jpg`);
      formData.append("image", blob, `I${itemid}-D${designid}.jpg`);
      //formData.append("containerName",`testing`);
      formData.append(
        "containerName",
        `${storePath}`
      );
      //⬅️ extra field

      // 3. POST with Accept header
      const res = await axios.post(
      `https://${process.env.REACT_APP_IMAGE_UPLOAD}/api/admin/uploadimagetoblob`,
      formData,
      {
        headers: {
          Accept: "application/json",
           // ⬅️ Important for FormData
        },
      }
    );
      //const data = await res.json();
      //console.log(res);

      if (res.status === 201) {
        // NOTE: the legacy PHP backend had a `?action=update_design_sync`
        // call here to refresh a design-level image cache after upload.
        // The new ERP catalog API (server/src/routes/productCatalog.js) has
        // no design-level equivalent — images there are linked per-ornament
        // (Ornament_ID/Article_Number) via /catalog/upload-image, not per
        // design_id — so there is nothing to call. This step is a no-op for
        // now; the blob upload above already succeeded and that's what
        // matters for this flow.
        setUploadDone(true);
        setTimeout(() => {
          setUploading(false);
          //alert("✅ Upload successful: " + data.statusMessage);
          handleFinalSave(); // Call final save after tick
        }, 1000);
      } else {
        setUploading(false);
        alert("Upload failed");
      }
    } catch (err) {
      console.error("❌ Upload error:", err);
      setUploading(false);
      alert("Upload error");
    }
  };

  // ---------------------------------------------------------------------
  // 7.  RENDER
  // ---------------------------------------------------------------------
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "#000",
        zIndex: 10,
        //display: showEditor ? "flex" : "none",
        flexDirection: "column",
        //  paddingTop: top,
        // paddingBottom: bottom,
      }}
    >
      {uploading && (
        <Box
          sx={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: "rgba(0,0,0,0.5)",
            zIndex: 9999,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexDirection: "column",
          }}
        >
          {!uploadDone ? (
            <>
              <CircularProgress size={60} />
              <Box sx={{ color: "#fff", mt: 1 }}>Uploading…</Box>
            </>
          ) : (
            <Zoom in={uploadDone}>
              <CheckCircleIcon sx={{ fontSize: 80, color: "limegreen" }} />
            </Zoom>
          )}
        </Box>
      )}
      <PhotoPickerModal
        open={showPicker}
        onClose={() => setShowPicker(false)}
        onPick={handlePhotoCapture}
      />
{showCropper && (
  <ImageCropper
    image={mainImageSrc}
    onDone={(croppedImg) => {
      if (croppedImg) {
        didInitPos.current = false;
        setMainImageSrc(croppedImg);
      }
      setShowCropper(false);
    }}
    onClose={() => setShowCropper(false)}
  />
)}
      {mainImage && (
        <>
          <Stage
            width={STAGE_WIDTH}
            height={STAGE_HEIGHT}
            ref={stageRef}
            style={{ flex: 1, background: "black", touchAction: "none" ,}}
            onMouseDown={(e) =>
              e.target === e.target.getStage() && setSelectedId(null)
            }
            onTouchStart={(e) =>
              e.target === e.target.getStage() && setSelectedId(null)
            }
          >
            <Layer>
              <KonvaImage
                ref={mainImgRef}
                image={mainImage}
                {...imageProps}
                onClick={() => setSelectedId(null)}
                onTap={() => setSelectedId(null)}
              />
                {watermarkImage && showWatermark && imageProps && settings.showWatermark && (
                (() => {
                  let maxWidth = 190;//190
                  let maxHeight = 80;
                  if (storePath === "804-jjj") {
                    maxWidth = 300;//190
                    maxHeight = 200;//80
                  } else {
                    maxWidth = 190;//190
                    maxHeight = 80;//80
                  }

                  const iw = watermarkImage.width;
                  const ih = watermarkImage.height;
                  const ratio = Math.min(maxWidth / iw, maxHeight / ih);

                  const wmWidth = iw * ratio;
                  const wmHeight = ih * ratio;

                  const wmX = imageProps.x + imageProps.width / 2 - wmWidth / 2;
                  const wmY = imageProps.y + imageProps.height / 2 - wmHeight / 2;

                  return (
                    <KonvaImage
                      image={watermarkImage}
                      x={wmX}
                      y={wmY}
                      width={wmWidth}
                      height={wmHeight}
                      //opacity={0.5} // Optional: set opacity to make watermark subtle
                      listening={false}
                    />
                  );
                })()
              )}


              {/* ------------------ TEXT STICKER ------------------ */}
               {settings.showItemDetails && (<Group
                ref={textRef}
                x={textPosition.x}
                y={textPosition.y}
                draggable
                onClick={() => setSelectedId("text")}
                onTap={() => setSelectedId("text")}
                onDragEnd={(e) =>
                  setTextPosition({ x: e.target.x(), y: e.target.y() })
                }
                onTransformEnd={() => {
                  const grp = textRef.current;
                  const scaleX = grp.scaleX();
                  const scaleY = grp.scaleY();

                  const newW = Math.max(MIN_STICKER_W, textSize.width * scaleX);
                  const newH = Math.max(
                    MIN_STICKER_H,
                    textSize.height * scaleY
                  );

                  // update children
                  const rectNode = grp.findOne("Rect");
                  const textNode = grp.findOne("Text");
                  rectNode.width(newW);
                  rectNode.height(newH);
                  textNode.width(newW);
                  textNode.height(newH);

                  // reset scale
                  grp.scaleX(1);
                  grp.scaleY(1);

                  // react state
                  setTextSize({ width: newW, height: newH });

                  const calcFont = Math.max(
                    MIN_FONT,
                    (newH / BASE_TEXT_HEIGHT) * BASE_FONT_SIZE
                  );
                  setTextFontSize(calcFont);

                  // refresh transformer
                  if (trRef.current) {
                    trRef.current.nodes([grp]);
                    trRef.current.getLayer().batchDraw();
                  }
                }}
              >
                <Rect
                  width={textSize.width}
                  height={textSize.height}
                  fill={settings.sticker_bg ? "white" : "transparent"}
                cornerRadius={5}
                />
                <Text
                  text={
                `${itemname}\n${designname}`
                  }

                 fill={settings.sticker_bg ? "black" : textColor}
                  fontSize={textFontSize}
                  fontStyle="bold"
                  padding={3}
                  fontFamily="Times New Roman"
                  width={textSize.width}
                  height={textSize.height}
                  align={settings.horizontal}
                  verticalAlign={settings.vertical}
                />
              </Group>)}

              {/* -------------------- LOGO ------------------------ */}
              {logoImage && settings.showLogo && (
                <KonvaImage
                  ref={logoRef}
                  image={logoImage}
                  x={logoPosition.x}
                  y={logoPosition.y}
                  width={logoSize.width}
                  height={logoSize.height}
                  draggable
                  onClick={() => setSelectedId("logo")}
                  onTap={() => setSelectedId("logo")}
                  onDragEnd={(e) =>
                    setLogoPosition({ x: e.target.x(), y: e.target.y() })
                  }
                  onTransformEnd={() => {
                    const n = logoRef.current;
                    const sX = n.scaleX();
                    const sY = n.scaleY();
                    n.scaleX(1);
                    n.scaleY(1);
                    setLogoSize((prev) => ({
                      width: prev.width * sX,
                      height: prev.height * sY,
                    }));
                  }}
                />
              )}

              {/* ---- Visible Transformer (blue border + anchors) ---- */}
              <Transformer
                ref={trRef}
                keepRatio
                rotateEnabled={false}
                anchorSize={10}
                anchorStroke="#00A3FF"
                anchorFill="#FFFFFF"
                boundBoxFunc={(oldBox, newBox) =>
                  // 30 px for logo, but text sticker min handled inside onTransformEnd
                  newBox.width < 30 || newBox.height < 30 ? oldBox : newBox
                }
              />
            </Layer>
          </Stage>

          {/* ------------------ TOP BAR ------------------ */}
          <Box
            sx={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "space-between",
             // mt:6,
              p: 1,
              height: 30,//40
              color: "#fff",
              zIndex: 10,
              paddingTop: top,
    
            }}
          >
            <IconButton onClick={onCancel} sx={{ color: "#fff",mt:2 }}>
              <ArrowBackIcon />
            </IconButton>
            <IconButton onClick={handleCropDone} sx={{ color: "#fff",mt:2 }}>
              <CropIcon />
            </IconButton>
          </Box>

          {/* ----------------- BOTTOM BAR ---------------- */}
          <Box
            sx={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              display: "flex",
              flexWrap: "wrap", // ✅ Allow buttons to wrap if space is less
              justifyContent: "space-between",
              alignItems: "center",
              p: 1,
              //mb:5,
              //pb: "env(safe-area-inset-bottom)",
              height: "auto", // ✅ auto height for responsive wrap
              background: "rgba(0,0,0,0.5)",
              zIndex: 10,
              gap: 1, // optional spacing between buttons
              paddingBottom: bottom,
            }}
          >
            {/* -------- Change image input  -------- */}
            <Button
              sx={{
                backgroundColor: "blue",
                color: "#fff",
                mb:1,
                px: 3,
                py: 0.5,
                lineHeight: 1.2,
                fontSize: "0.75rem",
                minWidth: 70,
                textAlign: "center", // ✅ wrap & center
                whiteSpace: "normal", // ✅ allow wrapping
              }}
              onClick={() => setShowPicker(true)}
            >
              Change<br />Image
            </Button>

          {watermarkImage && settings.showWatermark && (<Button
              onClick={() => setShowWatermark((prev) => !prev)}
              sx={{
                backgroundColor: showWatermark ?  "blue":"dark",
                color: "#fff",
                px: 1,
                mb:1,
                py: 0.5,
                lineHeight: 1.2,
                fontSize: "0.75rem",
                minWidth: 70,
                textAlign: "center",
                whiteSpace: "normal",
              }}
            >
              {showWatermark ? (
                <>
                  Hide<br />Watermark
                </>
              ) : (
                <>
                  Show<br />Watermark
                </>
              )}
            </Button>)}

            <Button
              onClick={handleUpload}
              disabled={uploading}
              sx={{
                backgroundColor: "blue",
                color: "#fff",
                mb:1,
                px: 3,
                py: 1.1,
                fontSize: "0.75rem",
                whiteSpace: "nowrap",
              }}
            >
              Upload
            </Button>
          </Box>

        </>
      )}
    </div>
  );
};

export default DesignImageEditor;
