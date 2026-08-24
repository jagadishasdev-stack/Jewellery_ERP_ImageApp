import React from "react";
import { Navigate } from "react-router-dom";
import { Box, Typography } from "@mui/material";
import { useTenant } from "../context/TenantContext";
import { useStaff } from "../context/StaffContext";
import StaffPinScreen from "../pages/StaffPinScreen";

const ProtectedRoute = ({ children }) => {
  const { isConfigured, isLoading } = useTenant();
  const { activeStaff, isLoading: staffLoading, skippedThisSession } = useStaff();

  // While restoring/refreshing the cached license on app start
  if (isLoading || staffLoading) {
    return (
      <Box
        sx={{
          backgroundColor: "#fff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "center",
          height: "100vh",
          p: 5,
          pb: "env(safe-area-inset-bottom)",
        }}
      >
        <style>{`
          .loader {
            position: relative;
            display: flex;
          }
          .loader:before,
          .loader:after {
            content: '';
            width: 15px;
            height: 15px;
            display: inline-block;
            position: relative;
            margin: 0 5px;
            border-radius: 50%;
            color: #788078ff;
            background: currentColor;
            box-shadow: 50px 0, -50px 0;
            animation: left 1s infinite ease-in-out;
          }
          .loader:after {
            color: #788078ff;
            animation: right 1.1s infinite ease-in-out;
          }
          @keyframes right {
            0%, 100% { transform: translateY(-10px); }
            50% { transform: translateY(10px); }
          }
          @keyframes left {
            0%, 100% { transform: translateY(10px); }
            50% { transform: translateY(-10px); }
          }
          @keyframes bounceInFwd {
            0% { transform: scale(0.3) translateZ(-2000px); opacity: 0; }
            80% { transform: scale(1.05) translateZ(0); opacity: 1; }
            100% { transform: scale(1) translateZ(0); }
          }
          .logo-bounce { animation: bounceInFwd 1.2s ease forwards; }
        `}</style>

        <Box />

        <Box display="flex" flexDirection="column" alignItems="center">
          <img
            src={"/applogo.png"}
            alt="App Logo"
            className="logo-bounce"
            style={{ width: 120, height: 240 }}
          />
          <div className="loader" style={{ marginTop: "280px", position: "absolute" }}></div>
        </Box>

        <Typography variant="body2" sx={{ mb: 5, fontWeight: 500, color: "gray", textAlign: "center" }}>
          from <br />
          <b>Jewellery ERP</b>
        </Typography>
      </Box>
    );
  }

  if (!isConfigured) {
    return <Navigate to="/login" replace />;
  }

  // Device is licensed, but no one's identified themselves yet on it this
  // session — show the picker. "Skip for now" (or no staff having a PIN set
  // at all) lets the app be used exactly as before, attributed to the device.
  if (!activeStaff && !skippedThisSession) {
    return <StaffPinScreen />;
  }

  return children;
};

export default ProtectedRoute;
