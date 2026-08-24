import { useLocation, Outlet } from "react-router-dom";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Footer from "./Footer";
import { Box, useMediaQuery } from "@mui/material";
import { useEffect, useState } from "react";
import {  useSafeAreaTop,useSafeAreaBottom } from '../utils/safeArea'
const Layout = () => {
  const safeAreaBottom = useSafeAreaBottom()
  const top = useSafeAreaTop();
  const location = useLocation();
  const isScannerPage = location.pathname === "/scan"; // 👈 Check for scanner path

  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width:768px)");
  const [windowHeight, setWindowHeight] = useState(window.innerHeight);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  useEffect(() => {
    const handleResize = () => {
      setWindowHeight(window.innerHeight);
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  return (
     <>
    {!isScannerPage &&  (
      <Box
      sx={{
        display: "flex",
        flexDirection: "column",
       // minHeight: windowHeight,
         height: "100dvh",
          overflow: "hidden", // ✅ prevent body scroll
        // paddingBottom: `calc(${safeAreaBottom } + 64px)`,
        // paddingTop: `calc(${top } + 64px)`,
        ///backgroundColor: isScannerPage ? "black" : "white", // Optional: dark mode during scan
        
      }}
    >
      
      <Header onMenuClick={handleDrawerToggle} />

     
        <Box  sx={{
      display: "flex",
      flexGrow: 1,
      minHeight: 0, // ✅ IMPORTANT: allow child flexbox to shrink properly
      overflow: "hidden",
    }}>
          <Sidebar
            mobileOpen={mobileOpen}
            handleDrawerToggle={handleDrawerToggle}
            isMobile={isMobile}
          />

          <Box
            component="main"
            sx={{
              flexGrow: 1,
               p: 1,
             paddingBottom: `calc(${safeAreaBottom } + 64px)`,
        paddingTop: `calc(${top } + 68px)`,
              //mt: { xs: 8, sm: 8 },
              width: "100%",
              overflowY: "auto",
              WebkitOverflowScrolling: "touch", // ✅ smooth iOS scroll
               minHeight: 0,
            }}
          >
            <Outlet />
          </Box>
        </Box>
      

      <Footer />
    </Box>)}
   </>
  );
};

export default Layout;
