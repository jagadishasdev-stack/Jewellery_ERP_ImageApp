import {
  Card,
  CardContent,
  Typography,
  IconButton,
  Box,
  Button,
  Dialog,
  DialogContent,
  CircularProgress,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import EditImage from "./EditImage";
import PhotoPickerModal from "./PhotoPickerModal";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { useSearchContext } from "../context/SearchContext";
import ReceiptIcon from '@mui/icons-material/Receipt';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { useNavigate } from "react-router-dom";
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate';
// Hook to check if image URL works
//  import QuotationBillingSystem from './Quotation'

const ItemDetail = ({ tagno, item, onRemove }) => {
//console.log('itemdetails',tagno,item);

  const BASE_IMAGE_URL = "https://kumuduorderapp.blob.core.windows.net";
  const message = item?.message?.[0];
  const Url = message?.blobUrl;
  const { newimage, setnewimage } = useSearchContext();
  const [editingImage, setEditingImage] = useState(null);
  const [updatedImage, setUpdatedImage] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [quotationPreview, setQuotationPreview] = useState(false);
  const storePath = `${message.store_id}-${message.branch_id.toLowerCase()}`
  const imageFilename = `I${message.itemtype}-D${message.design_id}.jpg`;
  const rawImageUrl = `${BASE_IMAGE_URL}/${storePath}/${imageFilename}`;
  const [editingBlobUrl, setEditingBlobUrl] = useState(null);
  const navigate = useNavigate();
  // Consolidated state for image handling
  const [imageState, setImageState] = useState({
    finalUrl: null,
    isFromRawImage: false,
    isLoading: true,
    hasValidImage: false
  });
  const [loadingImage, setLoadingImage] = useState(true); // Keep this for backward compatibility

  const originalUrl = useMemo(
    () => Url ? `${Url}${Url.includes('?') ? '&' : '?'}t=${Date.now()}` : null,
    [Url]
  );

  // Enhanced image checking function
  const checkImageAvailability = useCallback(async (url) => {
    if (!url) return false;

    try {
      const response = await fetch(url, { method: 'HEAD' });
      return response.ok;
    } catch (error) {
      console.error(`Image check failed for ${url}:`, error);
      return false;
    }
  }, []);

  // Create blob URL from remote image
  const createBlobUrl = useCallback(async (url) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      return URL.createObjectURL(blob);
    } catch (error) {
      console.error(`Failed to create blob URL from ${url}:`, error);
      return null;
    }
  }, []);

  // Main effect to handle image loading logic
  useEffect(() => {
    let isMounted = true;
    //let blobUrlToCleanup = null;

    const loadImage = async () => {
      if (!originalUrl && !rawImageUrl) {
        if (isMounted) {
          setImageState({
            finalUrl: null,
            isFromRawImage: false,
            isLoading: false,
            hasValidImage: false
          });
          setLoadingImage(false); // For backward compatibility
        }
        return;
      }

      setImageState(prev => ({ ...prev, isLoading: true }));
      setLoadingImage(true); // For backward compatibility

      try {
        // First, try originalUrl (higher priority)
        if (originalUrl) {
          //console.log('Checking originalUrl:', originalUrl);
          const isOriginalValid = await checkImageAvailability(originalUrl);

          if (isOriginalValid && isMounted) {
            // const blobUrl = await createBlobUrl(originalUrl);
            // if (blobUrl && isMounted) {
            //blobUrlToCleanup = blobUrl;
            setImageState({
              finalUrl: originalUrl,
              isFromRawImage: false, // ✅ Explicitly false for originalUrl
              isLoading: false,
              hasValidImage: true
            });
            setLoadingImage(false); // For backward compatibility
            //console.log('Using originalUrl - isFromRawImage: false');
            return;
            //}
          }
        }

        // If originalUrl fails, try rawImageUrl
        if (rawImageUrl) {
          console.log('Checking rawImageUrl:', rawImageUrl);
          const isRawValid = await checkImageAvailability(rawImageUrl);

          if (isRawValid && isMounted) {
            // For rawImageUrl, we use it directly (no blob conversion needed)
            setImageState({
              finalUrl: rawImageUrl,
              isFromRawImage: true, // ✅ Explicitly true for rawImageUrl
              isLoading: false,
              hasValidImage: true
            });
            setLoadingImage(false); // For backward compatibility
            console.log('Using rawImageUrl - isFromRawImage: true');
            return;
          }
        }

        // If both fail
        if (isMounted) {
          setImageState({
            finalUrl: null,
            isFromRawImage: false,
            isLoading: false,
            hasValidImage: false
          });
          setLoadingImage(false); // For backward compatibility
          console.log('No valid image found');
        }

      } catch (error) {
        console.error('Error in loadImage:', error);
        if (isMounted) {
          setImageState({
            finalUrl: null,
            isFromRawImage: false,
            isLoading: false,
            hasValidImage: false
          });
          setLoadingImage(false); // For backward compatibility
        }
      }
    };

    loadImage();

    // Cleanup function
    return () => {
      isMounted = false;
      // if (blobUrlToCleanup) {
      //   URL.revokeObjectURL(blobUrlToCleanup);
      // }
    };
  }, [originalUrl, rawImageUrl, checkImageAvailability]);

  //const hasValidImage = !!finalUrl;
  const { finalUrl, isFromRawImage, isLoading, hasValidImage } = imageState;


  const handleSaveEditedImage = (finalImg) => {
    setUpdatedImage(finalImg);
    setLoadingImage(false);
    setEditingImage(null);
    setnewimage(null);

    if (editingBlobUrl) {
      URL.revokeObjectURL(editingBlobUrl);
      setEditingBlobUrl(null);
    }
  };

  const handlePhotoCapture = (dataUrl) => {
    setEditingImage(dataUrl);
  };

  useEffect(() => {
    return () => {
      if (editingBlobUrl) {
        URL.revokeObjectURL(editingBlobUrl);
      }
    };
  }, [editingBlobUrl]);
//console.log("jhghg",newimage);
  return (
    <Card variant="outlined"  sx={{ mb: 2, borderRadius:"14px",boxShadow: 3, border:"none"}}>
      <CardContent   sx={{
        padding: "4px 14px",
        "&:last-child": { paddingBottom: '8px', paddingRight:"8px"},
      }}>
        <Box display="flex" alignItems="center" gap={2}>
          {/* ✅ Image Box */}
          {(loadingImage || isLoading) ? (
            <Box
              sx={{
                width: 70,
                height: 70,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#f5f5f5",
                borderRadius: 1,
              }}
            >
              <CircularProgress size={24} />
            </Box>
          ) : (hasValidImage || updatedImage) ? (
            <Box
              sx={{
                width: 70,
                height: 70,
                flexShrink: 0,
                borderRadius: 1,
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#f5f5f5",
                cursor: "pointer",
                position: "relative", // needed for overlay
              }}
              onClick={() => setShowPreview(true)}
            >
              <img
                src={updatedImage || finalUrl}
                alt="item"
                style={{
                  //maxWidth: "100%",
                  //maxHeight: "100%",
                  objectFit: "contain", // ✅ same as working version
                }}
              />

              {isFromRawImage && !updatedImage && (
                <figcaption
                  style={{
                    position: "absolute",
                    top: 6,
                    right: 6,
                    backgroundColor: "green",
                    color: "white",
                    fontSize: "10px",
                    fontWeight: "bold",
                    borderRadius: "3px",
                    padding: "2px 4px",
                    //zIndex: 1,
                  }}
                >
                  D
                </figcaption>
              )}
            </Box>


          ) : null}

          {/* ✅ Details */}
          <Box flexGrow={1}>
            {/* <Typography variant="subtitle1" fontWeight="bold" >
              Tag No: {tagno.toString().toUpperCase()}
            </Typography> */}
            <Typography fontSize="15px" variant="subtitle1">
  <Typography component="span" fontWeight="bold">
    {tagno.toString().toUpperCase()}
  </Typography>
  <Typography component="span" fontWeight="regular">
    - {message.designName}
  </Typography>
</Typography>

            {message ? (
              <>
                {/* <Typography fontSize="0.8rem">Name: {message.itemtype_name}</Typography>
                <Typography fontSize="0.8rem">Design: {message.designName}</Typography> */}
                <Typography fontSize="0.8rem">
                  Weight: {parseFloat(message.gross_orig).toFixed(3)} Gms
                </Typography>
              </>
            ) : (
              <Typography color="error">Item Not Found</Typography>
            )}

            {/* ✅ Conditional Buttons */}
            {!(loadingImage || isLoading) && (hasValidImage || updatedImage) ? (
              <Button
                variant="outlined"
                size="small"
                sx={{
                  mt: 1,
                  py: 0.3,
                  px: 1.2,
                  minWidth: "unset",
                }}
                //onClick={() => setEditingImage(updatedImage || finalUrl)}
                onClick={async () => {
                  const imageToEdit = updatedImage || finalUrl;

                  // Clean up any previous editing blob URL
                  if (editingBlobUrl) {
                    URL.revokeObjectURL(editingBlobUrl);
                    setEditingBlobUrl(null);
                  }


                  // Convert ALL images to blob for editing (not just rawImages)
                  if (!updatedImage && !imageToEdit.startsWith('blob:') && !imageToEdit.startsWith('data:')) {
                    console.log('Converting image to blob for editing...');
                    const blobUrl = await createBlobUrl(imageToEdit);
                    console.log("image",blobUrl);
                    
                    if (blobUrl) {
                      setEditingBlobUrl(blobUrl); // Track for cleanup
                      setEditingImage(blobUrl);
                    } else {
                      alert('Failed to convert image to blob for editing');
                      // Fallback to original URL (might still cause CORS, but user will see the error)
                      setEditingImage(imageToEdit);
                    }
                  } else {
                    // Already a blob URL or updatedImage, use directly
                    setEditingImage(imageToEdit);
                  }
                  
                }}
              >
                Edit Image
              </Button>
            ) : (
              !(loadingImage || isLoading) && (
                <>
                  <Button
                    variant="outlined"
                    size="small"
                    sx={{
                      mt: 1,
                      py: 0.3,
                      px: 1.2,
                      minWidth: "unset",
                    }}
                    onClick={() => setShowPicker(true)}
                  >
                    <AddPhotoAlternateIcon/>Add Image
                  </Button>

                  <PhotoPickerModal
                    open={showPicker}
                    onClose={() => setShowPicker(false)}
                    onPick={handlePhotoCapture}
                  />
                  
                </>
              )
            )}
          </Box>

          {/* Delete */}
          <Box sx={{ height: "100%",display: "flex",flexDirection: "column",justifyContent: "space-between",alignSelf: "flex-start",gap:"6px"}}>
          <IconButton onClick={onRemove}>
            <DeleteIcon color="error" />
          </IconButton>
        <IconButton
  onClick={() => {
    navigate("/quot", { 
      state: { 
        tagno: tagno,
        initialData: item 
      }
    });
  }}
>
  <ReceiptIcon color="success"/>
</IconButton>
          </Box>
        </Box>
        {/* ✅ Editor */}
        {editingImage && (
          <Box mt={2}>
            <EditImage
              imageSrc={editingImage}
              tag={tagno}
              itemDetails={item}
              onSave={handleSaveEditedImage}
              // onCancel={() => setEditingImage(null)}
              onCancel={() => {
                setEditingImage(null);
                // Clean up editing blob URL
                if (editingBlobUrl) {
                  URL.revokeObjectURL(editingBlobUrl);
                  setEditingBlobUrl(null);
                }
              }}
            />
          </Box>
        )}
        {newimage && (
          <Box mt={2}>
            <EditImage
              imageSrc={newimage}
              tag={tagno}
              itemDetails={item}
              onSave={handleSaveEditedImage}
              // onCancel={() => setnewimage(null)}

              onCancel={() => {
                setnewimage(null);
                // Clean up editing blob URL
                if (editingBlobUrl) {
                  URL.revokeObjectURL(editingBlobUrl);
                  setEditingBlobUrl(null);
                }
              }}
            />
          </Box>
        )}


        {/* ✅ Fullscreen Preview */}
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
            //onClick={() => setShowPreview(false)}
            style={{
              padding: 0,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              background: "rgba(0,0,0,0.85)",
            }}
          >
            <TransformWrapper>
              <TransformComponent>
                <img
                  src={updatedImage || finalUrl}
                  alt="Preview"
                  style={{
                    maxWidth: "90vw",
                    maxHeight: "90vh",
                    objectFit: "contain",
                  }}
                />
              </TransformComponent>
            </TransformWrapper>

          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default ItemDetail;
