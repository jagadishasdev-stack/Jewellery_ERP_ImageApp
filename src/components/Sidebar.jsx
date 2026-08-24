// import {
//   Drawer,
//   List,
//   ListItem,
//   ListItemButton,
//   ListItemText,
//   Divider,
//   Box,
//   Button,
//   Avatar,
//   Typography,
//   Chip,
// } from "@mui/material";
// import CloseIcon from "@mui/icons-material/Close";
// import IconButton from "@mui/material/IconButton";
// import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
// import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
// import StraightenIcon from "@mui/icons-material/Straighten";
// import ReportProblemIcon from "@mui/icons-material/ReportProblem";
// import ImageIcon from "@mui/icons-material/Image";
// import { useNavigate, useLocation } from "react-router-dom";
// import { useAppContext } from "../context/AppContext";
// import { useEffect, useState } from "react";
// import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
// import SettingsIcon from "@mui/icons-material/Settings";
// import RefreshIcon from "@mui/icons-material/Refresh";
// import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
// import { useSafeAreaTop } from "../utils/safeArea";
// import { getStorePath } from "../utils/store";
// import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
// const drawerWidth = 320; // Increased for better mobile touch

// const Sidebar = ({ mobileOpen, handleDrawerToggle, isMobile }) => {
//   const safeAreaTop = useSafeAreaTop();
//   const navigate = useNavigate();
//   const location = useLocation();
//   const { logout, customer, switchBranch, loading, availableIPs, ip } =
//     useAppContext();
//   const [storePath, setStorePath] = useState(null);
//   const [logoLoaded, setLogoLoaded] = useState(false);
//   const [logoutDone, setLogoutDone] = useState(false);
//   const [message, setMessage] = useState("");
//   const handleLogout = () => {
//     logout();
//     setLogoutDone(true);
//     setTimeout(() => {
//       setLogoutDone(false);
//       navigate("/login");
//     }, 1000);
//   };
//   const handleSwitchBranch = async () => {
//     console.log("🖱️ Switch button clicked");

//     try {
//       const result = await switchBranch();
//       // console.log("📥 Switch result:", result);

//       // ⚠️ ONLY set message if result exists and has a message
//       // if (result && result.message) {
//       //   setMessage(result.message);

//       //   // Auto-clear message after 5 seconds
//       //   setTimeout(() => {
//       //     setMessage('');
//       //   }, 5000);
//       // } else {
//       //   console.warn("⚠️ No message in result");
//       // }
//     } catch (error) {
//       console.error("❌ handleSwitchBranch error:", error);
//       setMessage("An error occurred while switching branches.");

//       // setTimeout(() => {
//       //   setMessage('');
//       // }, 5000);
//     }
//   };
//   const handleNavigation = (path) => {
//     navigate(path);
//     handleDrawerToggle();
//   };

//   useEffect(() => {
//     const loadStorePath = async () => {
//       const path = await getStorePath();
//       setStorePath(path);
//     };
//     loadStorePath();
//   }, []);

//   const custLogoUrl1 = storePath
//     ? `https://kumuduorderapp.blob.core.windows.net/logo/${storePath}.jpeg`
//     : null;

//   const menuItems = [
//     {
//       label: "Home",
//       path: "/",
//       icon: <HomeOutlinedIcon sx={{ fontSize: 24 }} />,
//     },
//     {
//       label: "Estimate/Quotation",
//       path: "/quot",
//       icon: <ReceiptLongIcon sx={{ fontSize: 24 }} />,
//     },
//     { label: "E-Commerce Image", path: "/images", icon: <ImageIcon sx={{ fontSize: 24 }} /> },
//     {
//       label: "Settings",
//       path: "/setting",
//       icon: <SettingsIcon sx={{ fontSize: 24 }} />,
//     },
//     // {
//     //   label: "Exhibition Controls",
//     //   path: "/exhibition-control",
//     //   icon: <SettingsIcon sx={{ fontSize: 24 }} />,
//     // },
//     // {
//     //   label: "Stock",
//     //   path: "/exhibition-stock",
//     //   icon: <SettingsIcon sx={{ fontSize: 24 }} />,
//     // },
//   ];

//   const drawerContent = (
//     <Box
//       sx={{
//         height: "100%",
//         display: "flex",
//         flexDirection: "column",
//         background: "linear-gradient(180deg, #f0f4f3 0%, #ffffff 100%)",
//       }}
//     >
//       {/* Header Section */}
//       <Box
//         sx={{
//           pt: 1,
//           pb: 0.5,
//           px: 3,
//           background: "#07543a",
//           color: "white",
//           position: "relative",
//           overflow: "hidden",
//           display: "flex",
//           alignItems: "center",
//           justifyContent: "space-between",
//           "&::before": {
//             content: '""',
//             position: "absolute",
//             top: 0,
//             left: 0,
//             right: 0,
//             bottom: 0,
//             background:
//               "radial-gradient(circle at top right, rgba(255,255,255,0.1), transparent)",
//             pointerEvents: "none",
//           },
//         }}
//       >
//         {/* Swipe Indicator for Mobile */}
//         <Box
//           sx={{
//             position: "absolute",
//             top: `calc(${safeAreaTop}px + 8px)`,
//             left: "50%",
//             transform: "translateX(-50%)",
//             width: 40,
//             height: 4,
//             backgroundColor: "rgba(255, 255, 255, 0.3)",
//             borderRadius: 2,
//             zIndex: 2,
//           }}
//         />

//         {/* Empty div for spacing */}
//         <Box sx={{ width: 44 }} />

//         {/* Close Button - Centered */}
//         <IconButton
//           onClick={handleDrawerToggle}
//           sx={{
//             color: "white",
//             zIndex: 1,
//             width: 44,
//             height: 44,
//             backgroundColor: "rgba(255, 255, 255, 0.1)",
//             "&:active": {
//               backgroundColor: "rgba(255, 255, 255, 0.3)",
//             },
//           }}
//         >
//           <CloseIcon sx={{ fontSize: 24 }} />
//         </IconButton>
//       </Box>

//       {/* Customer Profile Card - Now under header with animations */}
//       {storePath && (
//         <Box
//           sx={{
//             mx: 0.5,
//             mt: 0.8,
//             mb: 0.5,
//             backgroundColor: "#ffffff",
//             borderRadius: 3,
//             padding: 1.5,
//             border: "1px solid #e2e8f0",
//             boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
//             animation: "slideIn 0.4s ease-out",
//             "@keyframes slideIn": {
//               from: {
//                 opacity: 0,
//                 transform: "translateY(-20px)",
//               },
//               to: {
//                 opacity: 1,
//                 transform: "translateY(0)",
//               },
//             },
//           }}
//         >
//           <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
//             {/* Avatar with pulse animation */}
//             {custLogoUrl1 && logoLoaded ? (
//               <Avatar
//                 src={custLogoUrl1}
//                 alt="Logo"
//                 sx={{
//                   width: 72,
//                   height: 72,
//                   border: "3px solid #07543a",
//                   boxShadow: "0 4px 12px rgba(7, 84, 58, 0.2)",
//                   animation: "avatarPulse 2s ease-in-out infinite",
//                   "@keyframes avatarPulse": {
//                     "0%, 100%": {
//                       boxShadow: "0 4px 12px rgba(7, 84, 58, 0.2)",
//                     },
//                     "50%": {
//                       boxShadow: "0 4px 20px rgba(7, 84, 58, 0.4)",
//                     },
//                   },
//                 }}
//                 onLoad={() => setLogoLoaded(true)}
//                 onError={() => setLogoLoaded(false)}
//               />
//             ) : (
//               <Avatar
//                 sx={{
//                   width: 72,
//                   height: 72,
//                   backgroundColor: "#07543a",
//                   color: "white",
//                   fontSize: 32,
//                   fontWeight: 700,
//                   border: "3px solid #07543a",
//                   boxShadow: "0 4px 12px rgba(7, 84, 58, 0.2)",
//                   animation: "avatarPulse 2s ease-in-out infinite",
//                   "@keyframes avatarPulse": {
//                     "0%, 100%": {
//                       boxShadow: "0 4px 12px rgba(7, 84, 58, 0.2)",
//                     },
//                     "50%": {
//                       boxShadow: "0 4px 20px rgba(7, 84, 58, 0.4)",
//                     },
//                   },
//                 }}
//               >
//                 {customer?.CustName?.[0]?.toUpperCase() || "?"}
//               </Avatar>
//             )}

//             {/* Customer Info with fade-in animation */}
//             <Box
//               sx={{
//                 flex: 1,
//                 minWidth: 0,
//                 animation: "fadeIn 0.6s ease-out 0.2s both",
//                 "@keyframes fadeIn": {
//                   from: {
//                     opacity: 0,
//                     transform: "translateX(-10px)",
//                   },
//                   to: {
//                     opacity: 1,
//                     transform: "translateX(0)",
//                   },
//                 },
//               }}
//             >
//               <Typography
//                 variant="subtitle1"
//                 sx={{
//                   fontWeight: 600,
//                   fontSize: 17,
//                   color: "#1a1a1a",
//                   overflow: "hidden",
//                   textOverflow: "ellipsis",
//                   whiteSpace: "nowrap",
//                   mb: 0.5,
//                 }}
//               >
//                 {customer?.CustName || "Guest"}
//               </Typography>
//               <Typography
//                 variant="body2"
//                 sx={{
//                   color: "#64748b",
//                   fontSize: 14,
//                   display: "block",
//                   overflow: "hidden",
//                   textOverflow: "ellipsis",
//                   whiteSpace: "nowrap",
//                   mb: 0.25,
//                 }}
//               >
//                 📱 {customer?.mobile || ""}
//               </Typography>
//               <Typography
//                 variant="body2"
//                 sx={{
//                   color: "#64748b",
//                   fontSize: 14,
//                   display: "block",
//                   overflow: "hidden",
//                   textOverflow: "ellipsis",
//                   whiteSpace: "nowrap",
//                 }}
//               >
//                 📍 {customer?.place || ""}
//                 {/* {availableIPs.indexOf(ip) === 0
//     ? 'Bagepalli'
//     : 'Chintamani'} */}
//               </Typography>
//             </Box>
//           </Box>
//         </Box>
//       )}

//       {/* Navigation Menu */}
//       <Box sx={{ flex: 1, overflowY: "auto", py: 3 }}>
//         <List sx={{ px: 2.5 }}>
//           {menuItems.map(({ label, path, icon }) => {
//             const isActive = location.pathname === path;
//             return (
//               <ListItem key={label} disablePadding sx={{ mb: 1 }}>
//                 <ListItemButton
//                   onClick={() => handleNavigation(path)}
//                   sx={{
//                     borderRadius: 3,
//                     py: 2,
//                     px: 2.5,
//                     minHeight: 56, // Minimum touch target for mobile
//                     transition: "all 0.2s ease",
//                     backgroundColor: isActive
//                       ? "rgba(7, 84, 58, 0.12)"
//                       : "transparent",
//                     color: isActive ? "#07543a" : "#64748b",
//                     "&:active": {
//                       transform: "scale(0.98)",
//                       backgroundColor: isActive
//                         ? "rgba(7, 84, 58, 0.18)"
//                         : "rgba(0, 0, 0, 0.08)",
//                     },
//                     ...(isActive && {
//                       borderLeft: "5px solid #07543a",
//                       pl: 2,
//                       boxShadow: "0 2px 8px rgba(7, 84, 58, 0.15)",
//                     }),
//                   }}
//                 >
//                   <Box
//                     sx={{
//                       mr: 2.5,
//                       display: "flex",
//                       alignItems: "center",
//                       color: isActive ? "#07543a" : "#94a3b8",
//                       transition: "all 0.2s ease",
//                     }}
//                   >
//                     {icon}
//                   </Box>
//                   <ListItemText
//                     primary={label}
//                     primaryTypographyProps={{
//                       fontWeight: isActive ? 600 : 500,
//                       fontSize: "1rem",
//                     }}
//                   />
//                 </ListItemButton>
//               </ListItem>
//             );
//           })}
//         </List>
//       </Box>

//       {/* Action Buttons - Moved to Bottom */}
//       <Box
//         sx={{ px: 3, py: 3, display: "flex", flexDirection: "column", gap: 2 }}
//       >
//         {/* Switch Branch Button - NEW */}
//         {availableIPs && availableIPs.length >= 2 && (
//           <>
//           <Typography variant="h6" color="black" fontSize={15} textAlign={'center'}>
//   {availableIPs.indexOf(ip) === 0
//     ? 'Now app is connected in Bagepalli branch'
//     : 'Now app is connected in Chintamani branch'}
// </Typography>
//             <Button
//               fullWidth
//               variant="contained"
//               onClick={handleSwitchBranch}
//               disabled={loading}
//               startIcon={
//                 loading ? (
//                   <RefreshIcon
//                     sx={{ fontSize: 22, animation: "spin 1s linear infinite" }}
//                   />
//                 ) : (
//                   <SwapHorizIcon sx={{ fontSize: 22 }} />
//                 )
//               }
//               sx={{
//                 borderRadius: 3,
//                 py: 1.75,
//                 minHeight: 52,
//                 background: loading ? "#94a3b8" : "#07543a", // Cyan color to differentiate from logout
//                 textTransform: "none",
//                 fontWeight: 600,
//                 fontSize: 16,
//                 boxShadow: "0 4px 12px rgba(8, 145, 178, 0.3)",
//                 transition: "all 0.2s ease",
//                 "&:active": {
//                   transform: "scale(0.97)",
//                   background: "#07543a",
//                   boxShadow: "0 2px 8px rgba(8, 145, 178, 0.4)",
//                 },
//                 "&:disabled": {
//                   background: "#94a3b8",
//                   color: "white",
//                 },
//                 "@keyframes spin": {
//                   from: { transform: "rotate(0deg)" },
//                   to: { transform: "rotate(360deg)" },
//                 },
//               }}
//             >
//               {loading
//                 ? "Switching..."
//                 : availableIPs.indexOf(ip) === 0
//                   ? "Switch To Chintamani"
//                   : "Switch To Bagepalli"}
//             </Button>

//             {/* Message Toast */}
//             {message && (
//               <Box
//                 sx={{
//                   mt: 1,
//                   p: 1.5,
//                   backgroundColor:
//                     message.includes("not responding") ||
//                     message.includes("Failed")
//                       ? "#fee2e2"
//                       : "#d1fae5",
//                   color:
//                     message.includes("not responding") ||
//                     message.includes("Failed")
//                       ? "#991b1b"
//                       : "#065f46",
//                   borderRadius: 2,
//                   fontSize: 14,
//                   fontWeight: 500,
//                   textAlign: "center",
//                   border:
//                     message.includes("not responding") ||
//                     message.includes("Failed")
//                       ? "1px solid #fca5a5"
//                       : "1px solid #86efac",
//                   animation: "fadeIn 0.3s ease-out",
//                   "@keyframes fadeIn": {
//                     from: { opacity: 0, transform: "translateY(-10px)" },
//                     to: { opacity: 1, transform: "translateY(0)" },
//                   },
//                 }}
//               >
//                 {message}
//               </Box>
//             )}
//           </>
//         )}

//         {/* <Button
//           fullWidth
//           variant="outlined"
//           onClick={() => window.location.reload()}
//           startIcon={<RefreshIcon sx={{ fontSize: 22 }} />}
//           sx={{
//             borderRadius: 3,
//             py: 1.75,
//             minHeight: 52, // Mobile-friendly touch target
//             borderWidth: 2,
//             borderColor: "#e2e8f0",
//             color: "#64748b",
//             textTransform: "none",
//             fontWeight: 600,
//             fontSize: 16,
//             transition: "all 0.2s ease",
//             "&:active": {
//               transform: "scale(0.97)",
//               borderColor: "#07543a",
//               backgroundColor: "rgba(7, 84, 58, 0.08)",
//               color: "#07543a",
//             },
//           }}
//         >
//           Reboot
//         </Button> */}
//         <Button
//           fullWidth
//           variant="contained"
//           onClick={handleLogout}
//           startIcon={<LogoutOutlinedIcon sx={{ fontSize: 22 }} />}
//           sx={{
//             borderRadius: 3,
//             py: 1.75,
//             minHeight: 52, // Mobile-friendly touch target
//             background: "#07543a",
//             textTransform: "none",
//             fontWeight: 600,
//             fontSize: 16,
//             boxShadow: "0 4px 12px rgba(7, 84, 58, 0.3)",
//             transition: "all 0.2s ease",
//             "&:active": {
//               transform: "scale(0.97)",
//               background: "#064131",
//               boxShadow: "0 2px 8px rgba(7, 84, 58, 0.4)",
//             },
//           }}
//         >
//           Logout
//         </Button>
//       </Box>

//       {/* Footer */}
//       <Box
//         sx={{
//           textAlign: "center",
//           py: 2.5,
//           px: 2,
//           borderTop: "1px solid #e2e8f0",
//           backgroundColor: "#f8f9fa",
//           pb: `calc(env(safe-area-inset-bottom) + 16px)`, // Safe area for iOS
//         }}
//       >
//         <Typography
//           variant="caption"
//           sx={{
//             color: "#94a3b8",
//             display: "block",
//             mb: 0.5,
//             fontSize: 12,
//             lineHeight: 1.6,
//           }}
//         >
//           Powered by Jewellery ERP
//         </Typography>
//         <Typography
//           variant="caption"
//           sx={{
//             color: "#94a3b8",
//             display: "block",
//             mb: 1.5,
//             fontSize: 12,
//             lineHeight: 1.6,
//           }}
//         >
//           © 2025 JewelPic
//         </Typography>
//         <Chip
//           label="v101.5.0"
//           size="small"
//           sx={{
//             backgroundColor: "#e2e8f0",
//             color: "#64748b",
//             fontWeight: 600,
//             fontSize: 11,
//             height: 26,
//             borderRadius: 2,
//           }}
//         />
//       </Box>
//     </Box>
//   );

//   return (
//     <Drawer
//       variant="temporary"
//       open={mobileOpen}
//       onClose={handleDrawerToggle}
//       ModalProps={{
//         keepMounted: true, // Better mobile performance
//       }}
//       sx={{
//         "& .MuiDrawer-paper": {
//           boxSizing: "border-box",
//           paddingTop: safeAreaTop,
//           width: drawerWidth,
//           maxWidth: "85vw", // Responsive width for smaller devices
//           zIndex: 1301,
//           position: "fixed",
//           top: 0,
//           height: "100vh",
//           border: "none",
//           boxShadow: "4px 0 24px rgba(0, 0, 0, 0.12)",
//         },
//         "& .MuiBackdrop-root": {
//           backgroundColor: "rgba(0, 0, 0, 0.5)", // Darker backdrop for mobile
//         },
//       }}
//       transitionDuration={{ enter: 300, exit: 250 }} // Smooth animations
//     >
//       {drawerContent}
//     </Drawer>
//   );
// };

// export default Sidebar;

// Sidebar.jsx
// Sidebar.jsx


import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Divider,
  Box,
  Button,
  Avatar,
  Typography,
  Chip,
  Link as MuiLink,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import IconButton from "@mui/material/IconButton";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import SettingsIcon from "@mui/icons-material/Settings";
import RefreshIcon from "@mui/icons-material/Refresh";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import StorefrontIcon from "@mui/icons-material/Storefront";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import ImageIcon from "@mui/icons-material/Image"; // ← RESTORED (was missing)
import { useNavigate, useLocation } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import { useStaff } from "../context/StaffContext";
import { useEffect, useState } from "react";
import { useSafeAreaTop } from "../utils/safeArea";
import { getStorePath } from "../utils/store";

const drawerWidth = 320;

function SectionLabel({ children }) {
  return (
    <Typography
      sx={{
        px: 2.5,
        pt: 1.5,
        pb: 0.5,
        fontSize: 10,
        fontWeight: 800,
        letterSpacing: 1.2,
        color: "#b0bec5",
        textTransform: "uppercase",
      }}
    >
      {children}
    </Typography>
  );
}

const Sidebar = ({ mobileOpen, handleDrawerToggle }) => {
  const safeAreaTop = useSafeAreaTop();
  const navigate = useNavigate();
  const location = useLocation();
  const { activeStaff, switchUser } = useStaff();
  const {
    logout,
    customer,
    switchBranch,
    loading,
    availableIPs,
    ip,
    isMobile, // ← from AppContext
  } = useAppContext();
  const [storePath, setStorePath] = useState(null);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [message, setMessage] = useState("");

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleSwitchBranch = async () => {
    try {
      const result = await switchBranch();
      if (result?.message) setMessage(result.message);
    } catch (error) {
      setMessage("An error occurred while switching branches.");
    }
  };

  const handleNavigation = (path) => {
    navigate(path);
    handleDrawerToggle();
  };

  useEffect(() => {
    const loadStorePath = async () => {
      const path = await getStorePath();
      setStorePath(path);
    };
    loadStorePath();
  }, []);

  const custLogoUrl1 = storePath
    ? `https://kumuduorderapp.blob.core.windows.net/logo/${storePath}.jpeg`
    : null;

  const mainMenuItems = [
    {
      label: "Home",
      path: "/",
      icon: <HomeOutlinedIcon sx={{ fontSize: 22 }} />,
    },
    {
      label: "Estimate / Quotation",
      path: "/quot",
      icon: <ReceiptLongIcon sx={{ fontSize: 22 }} />,
    },
    {
      // ← RESTORED (was completely missing in the new code)
      label: "E-Commerce Image",
      path: "/images",
      icon: <ImageIcon sx={{ fontSize: 22 }} />,
    },
    {
      label: "Settings",
      path: "/setting",
      icon: <SettingsIcon sx={{ fontSize: 22 }} />,
    },
  ];

  const exhibitionMenuItems = [
    {
      label: "Exhibition Control",
      path: "/exhibition-control",
      icon: <StorefrontIcon sx={{ fontSize: 22 }} />,
      description: "Staff, exhibitions & import",
    },
    {
      label: "Stock Inventory",
      path: "/exhibition-stock",
      icon: <Inventory2OutlinedIcon sx={{ fontSize: 22 }} />,
      description: "Browse & search stock",
    },
    {
      label: "Orders",
      path: "/exhibition-orders",
      icon: <AddShoppingCartIcon sx={{ fontSize: 22 }} />,
      description: "View & create orders",
    },
  ];

  const NavItem = ({ label, path, icon, description }) => {
    const isActive = location.pathname === path;
    return (
      <ListItem disablePadding sx={{ mb: 0.5 }}>
        <ListItemButton
          onClick={() => handleNavigation(path)}
          sx={{
            borderRadius: 3,
            py: 1.5,
            px: 2,
            minHeight: 52,
            transition: "all 0.18s ease",
            backgroundColor: isActive ? "rgba(7,84,58,0.10)" : "transparent",
            color: isActive ? "#07543a" : "#4a5568",
            borderLeft: isActive
              ? "4px solid #07543a"
              : "4px solid transparent",
            "&:active": {
              transform: "scale(0.98)",
              backgroundColor: isActive
                ? "rgba(7,84,58,0.16)"
                : "rgba(0,0,0,0.06)",
            },
          }}
        >
          <Box
            sx={{
              mr: 2,
              display: "flex",
              alignItems: "center",
              color: isActive ? "#07543a" : "#94a3b8",
              transition: "color 0.18s",
            }}
          >
            {icon}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              sx={{
                fontWeight: isActive ? 700 : 500,
                fontSize: "0.925rem",
                lineHeight: 1.2,
                color: "inherit",
              }}
            >
              {label}
            </Typography>
            {description && (
              <Typography
                sx={{
                  fontSize: "0.72rem",
                  color: isActive ? "#52b788" : "#b0bec5",
                  mt: 0.2,
                  lineHeight: 1.2,
                }}
              >
                {description}
              </Typography>
            )}
          </Box>
          {isActive && (
            <Box
              sx={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "#07543a",
                flexShrink: 0,
              }}
            />
          )}
        </ListItemButton>
      </ListItem>
    );
  };

  const drawerContent = (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "linear-gradient(180deg, #f0f4f3 0%, #ffffff 100%)",
      }}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <Box
        sx={{
          pt: 1,
          pb: 0.5,
          px: 3,
          background: "#07543a",
          color: "white",
          position: "relative",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          "&::before": {
            content: '""',
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background:
              "radial-gradient(circle at top right, rgba(255,255,255,0.1), transparent)",
            pointerEvents: "none",
          },
        }}
      >
        <Box
          sx={{
            position: "absolute",
            top: `calc(${safeAreaTop}px + 8px)`,
            left: "50%",
            transform: "translateX(-50%)",
            width: 40,
            height: 4,
            backgroundColor: "rgba(255,255,255,0.3)",
            borderRadius: 2,
            zIndex: 2,
          }}
        />
        <Box sx={{ width: 44 }} />
        <IconButton
          onClick={handleDrawerToggle}
          sx={{
            color: "white",
            zIndex: 1,
            width: 44,
            height: 44,
            backgroundColor: "rgba(255,255,255,0.1)",
            "&:active": { backgroundColor: "rgba(255,255,255,0.3)" },
          }}
        >
          <CloseIcon sx={{ fontSize: 24 }} />
        </IconButton>
      </Box>

      {/* ── Profile card ───────────────────────────────────────── */}
      {storePath && (
        <Box
          sx={{
            mx: 0.5,
            mt: 0.8,
            mb: 0.5,
            backgroundColor: "#fff",
            borderRadius: 3,
            padding: 1.5,
            border: "1px solid #e2e8f0",
            boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
            animation: "slideIn 0.4s ease-out",
            "@keyframes slideIn": {
              from: { opacity: 0, transform: "translateY(-20px)" },
              to: { opacity: 1, transform: "translateY(0)" },
            },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            {custLogoUrl1 && logoLoaded ? (
              <Avatar
                src={custLogoUrl1}
                alt="Logo"
                sx={{
                  width: 72,
                  height: 72,
                  border: "3px solid #07543a",
                  boxShadow: "0 4px 12px rgba(7,84,58,0.2)",
                }}
                onLoad={() => setLogoLoaded(true)}
                onError={() => setLogoLoaded(false)}
              />
            ) : (
              <Avatar
                sx={{
                  width: 72,
                  height: 72,
                  backgroundColor: "#07543a",
                  color: "white",
                  fontSize: 32,
                  fontWeight: 700,
                  border: "3px solid #07543a",
                  boxShadow: "0 4px 12px rgba(7,84,58,0.2)",
                }}
              >
                {customer?.CustName?.[0]?.toUpperCase() || "?"}
              </Avatar>
            )}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                sx={{
                  fontWeight: 600,
                  fontSize: 17,
                  color: "#1a1a1a",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  mb: 0.5,
                }}
              >
                {customer?.CustName || "Guest"}
              </Typography>
              <Typography
                sx={{
                  color: "#64748b",
                  fontSize: 14,
                  display: "block",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  mb: 0.25,
                }}
              >
                📱 {customer?.mobile || ""}
              </Typography>
              <Typography
                sx={{
                  color: "#64748b",
                  fontSize: 14,
                  display: "block",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                📍 {customer?.place || ""}
              </Typography>
            </Box>
          </Box>
        </Box>
      )}

      {/* ── Navigation ─────────────────────────────────────────── */}
      <Box sx={{ flex: 1, overflowY: "auto", py: 1 }}>
        <List sx={{ px: 1.5 }}>
          {/* Main section — always visible */}
          <SectionLabel>Main</SectionLabel>
          {mainMenuItems.map((item) => (
            <NavItem key={item.path} {...item} />
          ))}

          {/* Exhibition section — only when isMobile === 1 */}
          {/* Exhibition section — always visible (no condition/role/flag) */}

          <Box sx={{ mx: 2, my: 1.5 }}>
            <Divider sx={{ borderColor: "#e8f5e9" }} />
          </Box>
          <SectionLabel>Exhibition</SectionLabel>
          {exhibitionMenuItems.map((item) => (
            <NavItem key={item.path} {...item} />
          ))}
        </List>
      </Box>

      {/* ── Action buttons ──────────────────────────────────────── */}
      <Box
        sx={{
          px: 3,
          py: 2,
          display: "flex",
          flexDirection: "column",
          gap: 1.5,
        }}
      >
        {availableIPs && availableIPs.length >= 2 && (
          <>
            {/* ← RESTORED: branch-connection status text (was completely missing).
                Wording adapted to the new Remote / Home naming for consistency. */}
            <Typography
              variant="h6"
              color="black"
              fontSize={14}
              textAlign="center"
            >
              {availableIPs.indexOf(ip) === 0
                ? "Now app is connected in Home branch"
                : "Now app is connected in Remote branch"}
            </Typography>

            <Button
              fullWidth
              variant="contained"
              onClick={handleSwitchBranch}
              disabled={loading}
              startIcon={
                loading ? (
                  <RefreshIcon
                    sx={{ fontSize: 20, animation: "spin 1s linear infinite" }}
                  />
                ) : (
                  <SwapHorizIcon sx={{ fontSize: 20 }} />
                )
              }
              sx={{
                borderRadius: 3,
                py: 1.2,
                minHeight: 40,
                background: loading ? "#94a3b8" : "#2c7da0",
                textTransform: "none",
                fontWeight: 600,
                fontSize: 14,
                boxShadow: "0 2px 8px rgba(44,125,160,0.25)",
                transition: "all 0.2s ease",
                "&:hover": { background: loading ? "#94a3b8" : "#1f5e7a" },
                "&:active": {
                  transform: "scale(0.97)",
                  boxShadow: "0 1px 4px rgba(44,125,160,0.3)",
                },
                "&:disabled": { background: "#94a3b8", color: "white" },
                "@keyframes spin": {
                  from: { transform: "rotate(0deg)" },
                  to: { transform: "rotate(360deg)" },
                },
              }}
            >
              {loading
                ? "Switching..."
                : availableIPs.indexOf(ip) === 0
                  ? "Switch To Remote"
                  : "Switch To Home"}
            </Button>

            {message && (
              <Box
                sx={{
                  mt: 0.5,
                  p: 1,
                  backgroundColor:
                    message.includes("not responding") ||
                    message.includes("Failed")
                      ? "#fee2e2"
                      : "#d1fae5",
                  color:
                    message.includes("not responding") ||
                    message.includes("Failed")
                      ? "#991b1b"
                      : "#065f46",
                  borderRadius: 2,
                  fontSize: 13,
                  fontWeight: 500,
                  textAlign: "center",
                  border: message.includes("error")
                    ? "1px solid #fca5a5"
                    : "1px solid #86efac",
                }}
              >
                {message}
              </Box>
            )}
          </>
        )}

        <Button
          fullWidth
          variant="contained"
          onClick={handleLogout}
          startIcon={<LogoutOutlinedIcon sx={{ fontSize: 20 }} />}
          sx={{
            borderRadius: 3,
            py: 1.2,
            minHeight: 40,
            background: "#d32f2f",
            textTransform: "none",
            fontWeight: 600,
            fontSize: 14,
            boxShadow: "0 2px 8px rgba(211,47,47,0.25)",
            transition: "all 0.2s ease",
            "&:hover": { background: "#b71c1c" },
            "&:active": {
              transform: "scale(0.97)",
              background: "#a31515",
              boxShadow: "0 1px 4px rgba(211,47,47,0.3)",
            },
          }}
        >
          Logout
        </Button>
      </Box>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <Box
        sx={{
          textAlign: "center",
          py: 2.5,
          px: 2,
          borderTop: "1px solid #e2e8f0",
          backgroundColor: "#f8f9fa",
          pb: `calc(env(safe-area-inset-bottom) + 16px)`,
        }}
      >
        {activeStaff && (
          <Typography
            variant="caption"
            sx={{ color: "#64748b", display: "block", mb: 0.75, fontSize: 12, lineHeight: 1.6 }}
          >
            Signed in as <b>{activeStaff.fullName}</b> ·{" "}
            <MuiLink component="button" type="button" onClick={switchUser} sx={{ fontSize: 12 }}>
              Switch User
            </MuiLink>
          </Typography>
        )}
        <Typography
          variant="caption"
          sx={{
            color: "#94a3b8",
            display: "block",
            mb: 0.5,
            fontSize: 12,
            lineHeight: 1.6,
          }}
        >
          Powered by Jewellery ERP
        </Typography>
        <Typography
          variant="caption"
          sx={{
            color: "#94a3b8",
            display: "block",
            mb: 1.5,
            fontSize: 12,
            lineHeight: 1.6,
          }}
        >
          © 2025 JewelPic
        </Typography>
        <Chip
          label="v101.5.0"
          size="small"
          sx={{
            backgroundColor: "#e2e8f0",
            color: "#64748b",
            fontWeight: 600,
            fontSize: 11,
            height: 26,
            borderRadius: 2,
          }}
        />
      </Box>
    </Box>
  );

  return (
    <Drawer
      variant="temporary"
      open={mobileOpen}
      onClose={handleDrawerToggle}
      ModalProps={{ keepMounted: true }}
      sx={{
        "& .MuiDrawer-paper": {
          boxSizing: "border-box",
          paddingTop: safeAreaTop,
          width: drawerWidth,
          maxWidth: "85vw",
          zIndex: 1301,
          position: "fixed",
          top: 0,
          height: "100vh",
          border: "none",
          boxShadow: "4px 0 24px rgba(0,0,0,0.12)",
        },
        "& .MuiBackdrop-root": {
          backgroundColor: "rgba(0,0,0,0.5)",
        },
      }}
      transitionDuration={{ enter: 300, exit: 250 }}
    >
      {drawerContent}
    </Drawer>
  );
};

export default Sidebar;
