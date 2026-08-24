import {
  Box,
  Card,
  CardContent,
  Typography,
  IconButton,
  Button,
  Dialog,
  DialogContent,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import { useEffect, useState } from "react";
import PhotoPickerModal from "../components/PhotoPickerModal";
import Zoom from "react-medium-image-zoom";
import "react-medium-image-zoom/dist/styles.css";
import DesignImageEditor from "./DesignImageEditor";
import { getStorePath } from "../utils/store";
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate';
const BASE_IMAGE_URL = "https://kumuduorderapp.blob.core.windows.net";

// Utility hook to check if an image URL exists
const useImageExists = (url) => {
  const [exists, setExists] = useState(false);

  useEffect(() => {
    if (!url) return setExists(false);
    let isMounted = true;

    const img = new Image();
    img.src = url;
    img.onload = () => isMounted && setExists(true);
    img.onerror = () => isMounted && setExists(false);

    return () => {
      isMounted = false;
    };
  }, [url]);

  return exists;
};

const CartItem = ({ cart, onRemove, flag }) => {
  //const storePath = getStorePath();
  const { itemname, designname, itemid, designid, metalname } = cart;
  // const imageFilename = `I${itemid}-D${designid}.jpg`;
  // const rawImageUrl = `${BASE_IMAGE_URL}/${storePath}/${imageFilename}`;
   const [rawImageUrl, setRawImageUrl] = useState("");

  useEffect(() => {
    const buildImageUrl = async () => {
      if (flag !== "available") return;

      const storePath = await getStorePath();
      if (!storePath) return;

      const imageFilename = `I${itemid}-D${designid}.jpg`;
      const url = `${BASE_IMAGE_URL}/${storePath}/${imageFilename}`;

      setRawImageUrl(url);
    };

    buildImageUrl();
  }, [flag, itemid, designid]);

// let rawImageUrl = "";
// if (flag === "available") {
//   //const storePath = getStorePath();
//   const imageFilename = `I${itemid}-D${designid}.jpg`;
//   rawImageUrl = `${BASE_IMAGE_URL}/${storePath}/${imageFilename}`;
// }

  const [editingImage, setEditingImage] = useState(null);
  const [updatedImage, setUpdatedImage] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [imageUrlWithCacheBust, setImageUrlWithCacheBust] = useState("");

 // Only check images if available
 const imageExists = useImageExists(rawImageUrl);
  // const imageExists = flag === "available" ? useImageExists(rawImageUrl) : false;

  useEffect(() => {
    if (flag === "available" && imageExists) {
      setImageUrlWithCacheBust(`${rawImageUrl}?t=${new Date().getTime()}`);
    } else {
      setImageUrlWithCacheBust("");
    }
  }, [flag, imageExists, rawImageUrl]);
// 🟢 If not available → after saving image, auto-remove from cart
  const handleSaveEditedImage = (finalImg) => {
    setUpdatedImage(finalImg);
    setEditingImage(null);

    if (flag === "notAvailable") {
      onRemove(designid);
    }
  };

  const handlePhotoCapture = (dataUrl) => {
    setEditingImage(dataUrl);
  };

  const toDataURL = async (url) => {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  };

  const shouldShowImage = updatedImage || imageUrlWithCacheBust;

  return (
    <Card variant="outlined" sx={{ mb: 0.2, borderRadius:"10px",  }}>
    <CardContent   sx={{
        padding: "8px 16px",
        "&:last-child": { paddingBottom: '8px' },
      }}>
        <Box display="flex" gap={2} alignItems="flex-start">
          {/* Image Preview */}
          {shouldShowImage && (
            <Box
              sx={{
                width: 70,
                height: 70,
                borderRadius: 1,
                overflow: "hidden",
                backgroundColor: "#f5f5f5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
              onClick={() => setShowPreview(true)}
            >
              <img
                src={updatedImage || imageUrlWithCacheBust}
                alt="item"
                style={{
                  //maxWidth: "100%",
                  //maxHeight: "100%",
                  objectFit: "contain",
                }}
              />
            </Box>
          )}

          {/* Item Details and Actions */}
          <Box flexGrow={1}>
            <Typography fontSize={12}>{itemname}</Typography>
            <Typography fontSize={12} variant="subtitle1" fontWeight="bold">
              {designname}
            </Typography>

            <Box mt={0.4}>
              {shouldShowImage ? (
                <Button
                  variant="outlined"
                  size="small"
                  sx={{
                    minWidth: 'auto',
                    fontSize: '0.7rem',
                    padding: '2px 6px',
                    lineHeight: 1,
                    height: '24px',
                  }}
                  onClick={async () => {
                    if (updatedImage) {
                      setEditingImage(updatedImage);
                    } else {
                      const base64 = await toDataURL(rawImageUrl);
                      setEditingImage(base64);
                    }
                  }}
                >
                  Edit Image
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  size="small"
                   sx={{
                    minWidth: 'auto',
                    fontSize: '0.7rem',
                    padding: '2px 6px',
                    lineHeight: 1,
                    height: '30px',
                  }}
                  onClick={() => setShowPicker(true)}
                >
                 <AddPhotoAlternateIcon/> Add Image
                </Button>
              )}
            </Box>

            <PhotoPickerModal
              open={showPicker}
              onClose={() => setShowPicker(false)}
              onPick={handlePhotoCapture}
            />
          </Box>

          {/* Delete Icon and Metal Label */}
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              height: '100%',
            }}
          >
            <IconButton onClick={() => onRemove(designid)}>
              <DeleteIcon color="error" />
            </IconButton>

            <Typography
              variant="body2"
              sx={{
                px: 0.9,
                py: 0.4,
                fontSize:12,
                borderRadius: 1,
                backgroundColor:
                  metalname?.trim().toLowerCase() === "gold"
                    ? "#fbc02d"
                    : metalname?.trim().toLowerCase() === "silver"
                      ? "#c0c0c0"
                      : "primary.main",
                color:
                  metalname?.trim().toLowerCase() === "gold" ||
                    metalname?.trim().toLowerCase() === "silver"
                    ? "black"
                    : "white",
              }}
            >
              {metalname}
            </Typography>
          </Box>
        </Box>

        {/* Image Editor */}
        {/* {editingImage && (
          <Box mt={2}>
            <DesignImageEditor
              imageSrc={editingImage}
              itemDetails={cart}
              onSave={handleSaveEditedImage}
              onCancel={() => setEditingImage(null)}
            />
          </Box>
        )} */}
        <Dialog
          open={!!editingImage}
          onClose={() => setEditingImage(null)}
        >
          {editingImage && (
            <Box mt={2}>
              <DesignImageEditor
                imageSrc={editingImage}
                itemDetails={cart}
                onSave={handleSaveEditedImage}
                onCancel={() => setEditingImage(null)}
              />
            </Box>
          )}
        </Dialog>
        {/* Fullscreen Preview */}
        <Dialog
          open={showPreview}
          onClose={() => setShowPreview(false)}
          fullWidth
          maxWidth="md"
          slotProps={{
            paper: {
              sx: {
                background: "transparent",
                boxShadow: "none",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                p: 0,
              },
            },
          }}
        >
          <DialogContent
            style={{
              padding: 0,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              background: "rgba(0,0,0,0.85)",
            }}
          >
            <Zoom>
              <img
                src={updatedImage || imageUrlWithCacheBust}
                alt="Preview"
                style={{
                  maxWidth: "90vw",
                  maxHeight: "90vh",
                  objectFit: "contain",
                }}
              />
            </Zoom>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default CartItem;
