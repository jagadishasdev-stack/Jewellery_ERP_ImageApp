import { useLocation, useNavigate } from "react-router-dom";
import QRScanner from "../components/QRScanner";
import { useSearchContext } from "../context/SearchContext";
import { Box, Dialog } from "@mui/material";
const ScanPage = () => {
  const navigate = useNavigate();
  const { validateAndAddTags, newimage, setnewimage } = useSearchContext();
  const location = useLocation();
  let isScannerPage = location.pathname === "/scan";


  const handleDone = async (tags, image) => {
    //isScannerPage=false;
    // setnewimage(image)
    //console.log("image",image);
    if (image){
setnewimage(image)
//console.log("setimage",image);
    }
    if (tags?.length) {
      await validateAndAddTags(tags);
    }
    navigate("/");
  };

  return (
    <Dialog
      open={isScannerPage}
      fullScreen // Use fullScreen for a true full-screen overlay
      slots={{ paper: "div" }} // This maps the paper component to a div
      slotProps={{
        paper: {
          style: {
            // Styles for the actual dialog content container
            backgroundColor: "transparent", // Make the dialog content transparent
            boxShadow: "none", // Remove any shadows that might create opacity
            overflow: "hidden", // Important for full screen, prevent scrollbars
            // Your existing styles (width, maxWidth, margin, borderRadius) can remain,
            // but ensure they don't add opaque backgrounds.
            width: "100%",
            maxWidth: "800px",
            margin: "8px",
            borderRadius: "16px",
          },
        },
      }}
      // Styles applied directly to the Dialog's root element and its internal components
      sx={{
        // Target the MuiDialog-paper class directly
        "& .MuiDialog-paper": {
          backgroundColor: "transparent",
          boxShadow: "none",
        },
        // Target the MuiDialog-container (which wraps the paper)
        "& .MuiDialog-container": {
          backgroundColor: "transparent",
          boxShadow: "none",
        },
        // Target the MuiBackdrop-root (the overlay behind the dialog)
        "& .MuiBackdrop-root": {
          backgroundColor: "transparent", // This is crucial for the camera to show through
          boxShadow: "none",
        }
      }}
    >
      <QRScanner onDone={handleDone} />
    </Dialog>
  );
};

export default ScanPage;
