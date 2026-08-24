import {
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Fab,
  Paper,
} from "@mui/material";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import HomeIcon from "@mui/icons-material/Home";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ImageIcon from "@mui/icons-material/Image";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";

const Footer = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [value, setValue] = useState(0);

  // map tab to route
  useEffect(() => {
    if (location.pathname === "/") setValue(0);
    else if (location.pathname === "/sold-report") setValue(1);
    else if (location.pathname === "/scan") setValue(2);
    else if (location.pathname === "/images-not-found") setValue(3);
    else if (location.pathname === "/design") setValue(4);
  }, [location.pathname]);

  const handleChange = (event, newValue) => {
    setValue(newValue);
    if (newValue === 0) navigate("/");
    else if (newValue === 1) navigate("/sold-report");
    else if (newValue === 2) navigate("/scan");
    else if (newValue === 3) navigate("/images-not-found");
    else if (newValue === 4) navigate("/design");
  };

  return (
    <Box sx={{ pb: "env(safe-area-inset-bottom)" }}>
      <Paper
        sx={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 1300,
        }}
        elevation={8}
      >
        <BottomNavigation value={value} onChange={handleChange} showLabels>
          <BottomNavigationAction
            label="Home"
            icon={value === 0 ? <HomeIcon /> : <HomeOutlinedIcon />}
          />
          <BottomNavigationAction label="Report" icon={<AssignmentTurnedInIcon />} />

          {/* QR button inside bottom bar, styled like FAB */}
          <BottomNavigationAction
            // label="QR"
            icon={
              <Fab color="primary" size="larze">
                <QrCodeScannerIcon sx={{ fontSize: 32 }}/>
              </Fab>
            }
          />

          <BottomNavigationAction label="Status" icon={<ImageIcon />} />
          <BottomNavigationAction label="Design" icon={<ImageIcon />} />
        </BottomNavigation>
      </Paper>
    </Box>
  );
};

export default Footer;
