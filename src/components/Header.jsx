// src/components/Header.jsx
import { AppBar, Toolbar, Typography, IconButton, Button, Box } from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import { useThemeMode } from "../context/ThemeContext";
import { useTheme } from "@mui/material/styles";
import { useState ,useEffect} from "react";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import { useNavigate } from "react-router-dom";
import { useSafeAreaTop } from '../utils/safeArea'
import { Preferences } from '@capacitor/preferences';
// import { useEffect, useState } from "react";
//import { Navigate } from "react-router-dom";
const Header = ({ onMenuClick }) => {
  const { toggleTheme } = useThemeMode();
  const theme = useTheme();
  const navigate = useNavigate();
  const [menuAnimate, setMenuAnimate] = useState(false);
  const [themeAnimate, setThemeAnimate] = useState(false);
  const [headerTitle, setHeaderTitle] = useState("JewelPic");
 const safeAreaTop = useSafeAreaTop()
  const handleMenuClick = () => {
    setMenuAnimate(true);
    onMenuClick();
    setTimeout(() => setMenuAnimate(false), 500);
  };

  const handleThemeClick = () => {
    setThemeAnimate(true);
    toggleTheme();
    setTimeout(() => setThemeAnimate(false), 500);
  };
// useEffect(() => {
//   const checkApiIP = async () => {
//     try {
//       const available = await Preferences.get({ key: "available_ips"});
//       const api = await Preferences.get({ key: "api_ip" });
// // console.log(available);

//       if (available.value && api.value) {
//         const availableIps = JSON.parse(available.value); // convert string → array
//         const apiIp = api.value || "";
//         // console.log(apiIp);
//         //  console.log("192.168.10.100:1234" === availableIps[0]);
//         // ✅ Condition 1: Only one or zero IP
//         if (availableIps.length <= 1) {
//           setHeaderTitle("JewelPic");
//         }
//         // ✅ Condition 2: First IP matched
//         else if (apiIp === "192.168.10.100:1234") {       
//           setHeaderTitle("JewelPic-BAGEPALLI");
//         }
//         // ✅ Condition 3: Otherwise
//         else if (availableIps[1] && apiIp === "192.168.1.100:1234") {
//           setHeaderTitle("JewelPic-Chintamani");
//         }else {
//           setHeaderTitle("JewelPic");
//         }
//       }
//     } catch (error) {
//       console.error("Error reading preferences:", error);
//     }
//   };

//   checkApiIP();
// }, []);
  
return (
    <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer - 1,  pt: safeAreaTop}}>
      <Toolbar>
        {/* Menu Icon with Animation */}
        <IconButton
          color="inherit"
          edge="start"
          onClick={handleMenuClick}
          sx={{ mr: 2 }}
        >
          <MenuIcon
            className={`menu-icon ${menuAnimate ? "menu-icon-animate" : ""}`}
          />
        </IconButton>

        {/* Title */}
        <Typography variant="h6" sx={{ flexGrow: 1 }}>
           {headerTitle}
        </Typography>
        {/* <IconButton
          onClick={() => navigate("/scan")}
          sx={{ mr: 1 }}
        >
          <QrCodeScannerIcon sx={{ color: "#fff",fontSize:32 }} />
        </IconButton> */}

        {/* Theme Toggle Icon with Rotation Animation */}
        {/* onClick={handleThemeClick} */}
        <IconButton color="inherit" >
       <Box
  sx={{
    width: 34,
    height: 34,
    borderRadius: "50%", // circular container
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    padding: "4px",
  }}
>
  <Box
    component="img"
    src="/applogo.png"
    alt="App Logo"
    sx={{
      maxWidth: "100%",
      maxHeight: "100%",
      objectFit: "contain", // keeps aspect ratio
    }}
  />
</Box>


        </IconButton>
      </Toolbar>
    </AppBar>
  );
};

export default Header;
