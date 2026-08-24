import { useEffect, useState } from 'react';
import { Preferences } from '@capacitor/preferences';
import { Box, CircularProgress } from '@mui/material';
import AuthValidator from '../components/AuthValidator';
import { getStorePath } from "../utils/store";
import { useImageSettings } from '../context/AppSettingsContext'; // ✅ ADD THIS
const ADMIN_ROLES = ['Client Admin', 'Super Admin'];
const AdminProtectedRoute = ({ children }) => {
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const { settings } = useImageSettings(); // ✅ ADD THIS
//   useEffect(() => {
//     checkAdmin();
//   }, []);

//   const checkAdmin = async () => {
//     const { value } = await Preferences.get({ key: 'admin_login' });

//     if (!value) {
//       setChecking(false);
//       return;
//     }

//     const data = JSON.parse(value);

//     if (
//       data.loginStatus === 'Success' &&
//       data.role === 'ADMIN' &&
//       data.floor_id === 0
//     ) {
//       setAllowed(true);
//     }

//     setChecking(false);
//   };

  useEffect(() => {
    checkAdmin();
  }, [settings.adminVerification]); // ✅ Re-check when setting changes

  const checkAdmin = async () => {
    // ✅ If admin verification is disabled, allow access immediately
    if (!settings.adminVerification) {
      setAllowed(true);
      setChecking(false);
      return;
    }

    // ✅ If enabled, check for stored admin login
    const { value } = await Preferences.get({ key: 'admin_login' });

    if (!value) {
      setChecking(false);
      return;
    }

    const data = JSON.parse(value);

    if (data.roleName && ADMIN_ROLES.includes(data.roleName)) {
      setAllowed(true);
    }

    setChecking(false);
  };

  const handleSuccess = () => {
    setAllowed(true);
  };

  if (checking) {
    return (
      <Box 
        display="flex" 
        justifyContent="center" 
        alignItems="center" 
        minHeight="100vh"
      >
        <CircularProgress sx={{ color: '#07543a' }} />
      </Box>
    );
  }

  if (!allowed) {
    return (
      <AuthValidator
        onSuccess={handleSuccess}
        getStorePath={getStorePath}
      />
    );
  }

  return children;
};

export default AdminProtectedRoute;