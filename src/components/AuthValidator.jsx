// src/components/AuthValidator.jsx
import { useState, useEffect } from 'react';
import erpApi from '../api/erpApi';
import { useTenant } from '../context/TenantContext';
import {
  Box,
  Card,
  TextField,
  Button,
  Typography,
  InputAdornment,
  IconButton,
  Alert,
  CircularProgress,
  Container,
  Fade,
  Grow
} from '@mui/material';
import {
  Shield,
  Lock,
  Person,
  Visibility,
  VisibilityOff,
  CheckCircle,
  Error as ErrorIcon,
  ArrowBack
} from '@mui/icons-material';
import { styled } from '@mui/material/styles';
import { Preferences } from '@capacitor/preferences';
import { useNavigate } from 'react-router-dom';
import { useSafeAreaTop } from '../utils/safeArea';
const GradientBackground = styled(Box)(({ theme }) => ({
  position: 'fixed',
  inset: 0,
  background: 'linear-gradient(135deg, #07543a 0%, #0a6b4a 100%)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 9999,
}));

const StyledCard = styled(Card)(({ theme }) => ({
  maxWidth: 440,
  width: '100%',
  padding: theme.spacing(5),
  borderRadius: theme.spacing(3),
  boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
  [theme.breakpoints.down('sm')]: {
    padding: theme.spacing(3.5, 3),
  }
}));

const ShieldWrapper = styled(Box)(({ theme }) => ({
  display: 'inline-flex',
  padding: theme.spacing(2),
  background: 'linear-gradient(135deg, #07543a 0%, #0a6b4a 100%)',
  borderRadius: '50%',
  marginBottom: theme.spacing(2),
  animation: 'pulse 2s infinite',
  '@keyframes pulse': {
    '0%, 100%': { transform: 'scale(1)' },
    '50%': { transform: 'scale(1.05)' },
  }
}));

const GradientButton = styled(Button)(({ theme, success }) => ({
  padding: theme.spacing(2),
  background: success 
    ? 'linear-gradient(135deg, #48bb78 0%, #38a169 100%)'
    : 'linear-gradient(135deg, #07543a 0%, #0a6b4a 100%)',
  fontWeight: 600,
  fontSize: '16px',
  textTransform: 'none',
  '&:hover': {
    background: success
      ? 'linear-gradient(135deg, #38a169 0%, #2f855a 100%)'
      : 'linear-gradient(135deg, #0a6b4a 0%, #07543a 100%)',
    transform: 'translateY(-2px)',
    boxShadow: success
      ? '0 10px 25px rgba(72, 187, 120, 0.4)'
      : '0 10px 25px rgba(7, 84, 58, 0.4)',
  },
  transition: 'all 0.3s ease',
}));

const BackButton = styled(Button)(({ theme }) => ({
  position: 'absolute',
  top: theme.spacing(2),
  left: theme.spacing(2),
  color: '#fff',
  fontWeight: 600,
  textTransform: 'none',
  '&:hover': {
    background: 'rgba(255, 255, 255, 0.1)',
  },
}));

const LogoImage = styled('img')({
  width: '80px',
  height: '80px',
  objectFit: 'contain',
  marginBottom: '16px',
  borderRadius: '12px',
});

const ADMIN_ROLES = ['Client Admin', 'Super Admin'];

const AuthValidator = ({ onSuccess, getStorePath }) => {
  const { tenantId } = useTenant();
  const [credentials, setCredentials] = useState({ uname: '', pwd: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [storePath, setStorePath] = useState('');
  const navigate = useNavigate();
// Add this state at the top with your other states
const safeAreaTop = useSafeAreaTop();
const [logoLoaded, setLogoLoaded] = useState(false);
const [logoError, setLogoError] = useState(false);
  useEffect(() => {
    const loadStorePath = async () => {
      if (getStorePath) {
        const path = await getStorePath();
        setStorePath(path);
      }
    };
    loadStorePath();
  }, [getStorePath]);

  const custLogoUrl = storePath
    ? `https://kumuduorderapp.blob.core.windows.net/logo/${storePath}.jpeg`
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (!tenantId) {
      setError('Store not activated. Please activate your license key first.');
      setLoading(false);
      return;
    }

    try {
      const response = await erpApi.post('/mobile/login', {
        tenantId,
        username: credentials.uname,
        password: credentials.pwd,
        loginType: 'staff',
      });

      const user = response.data?.data?.user;
      const roleName = user?.roleName;

      if (roleName && ADMIN_ROLES.includes(roleName)) {
        // Store only what's needed to skip re-auth next time this session
        const adminPref = { roleName, tenantId };

        await Preferences.set({
          key: 'admin_login',
          value: JSON.stringify(adminPref)
        });

        setSuccess(true);
        setTimeout(() => {
          onSuccess?.(user);
        }, 800);
      } else {
        setError(`Your role is ${roleName || 'unknown'}. Admin login required to access this page.`);
      }
    } catch (err) {
      console.error('Auth error:', err);
      if (err.response) {
        setError(err.response.data?.message || 'Invalid credentials. Please try again.');
      } else if (err.request) {
        setError('Connection failed. Please check your network.');
      } else {
        setError('An error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <GradientBackground sx={{paddingTop:`${safeAreaTop}`}}>
      <BackButton
        startIcon={<ArrowBack />}
        onClick={() => navigate(-1)}
      >
        Go Back
      </BackButton>

      <Container maxWidth="sm">
        <Fade in={true} timeout={400}>
          <StyledCard elevation={10}>
          <Box textAlign="center" mb={4}>

{custLogoUrl && !logoError ? (
  <Box display="inline-block" mb={2}>
    <Box
      sx={{
        width: 110,
        height: 110,
        borderRadius: '50%',
        border: '4px solid #07543a',
        padding: '6px',
        background: 'linear-gradient(135deg, #07543a 0%, #0a6b4a 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <Box
        component="img"
        src={custLogoUrl}
        alt="Logo"
        onLoad={() => setLogoLoaded(true)}
        onError={() => {
          setLogoError(true);
        }}
        sx={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          borderRadius: '50%',
          backgroundColor: '#fff'
        }}
      />
    </Box>
  </Box>
) : (
  <ShieldWrapper>
    <Shield sx={{ fontSize: 48, color: 'white' }} />
  </ShieldWrapper>
)}

  <Typography
    variant="h5"
    fontWeight={700}
    color="text.primary"
    gutterBottom
  >
    Authentication Required
  </Typography>

  <Typography variant="body2" color="text.secondary">
    Please verify your credentials to access this page
  </Typography>

</Box>

            <Box component="form" onSubmit={handleSubmit}>
              <TextField
                fullWidth
                label="Username"
                variant="outlined"
                value={credentials.uname}
                onChange={(e) => setCredentials({ ...credentials, uname: e.target.value })}
                disabled={loading || success}
                required
                sx={{ mb: 2.5 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Person color="action" />
                    </InputAdornment>
                  ),
                }}
              />

              <TextField
                fullWidth
                label="Password"
                type={showPassword ? 'text' : 'password'}
                variant="outlined"
                value={credentials.pwd}
                onChange={(e) => setCredentials({ ...credentials, pwd: e.target.value })}
                disabled={loading || success}
                required
                sx={{ mb: 2.5 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Lock color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        disabled={loading || success}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              {error && (
                <Grow in={true}>
                  <Alert 
                    severity="error" 
                    icon={<ErrorIcon />}
                    sx={{ mb: 2.5 }}
                  >
                    {error}
                  </Alert>
                </Grow>
              )}

              {success && (
                <Grow in={true}>
                  <Alert 
                    severity="success" 
                    icon={<CheckCircle />}
                    sx={{ mb: 2.5 }}
                  >
                    Authentication successful!
                  </Alert>
                </Grow>
              )}

              <GradientButton
                type="submit"
                fullWidth
                variant="contained"
                disabled={loading || success}
                success={success}
               // Replace the button's startIcon section:
startIcon={
  loading ? (
    <CircularProgress size={20} color="inherit" />
  ) : success ? (
    <CheckCircle />
  ) : custLogoUrl && !logoError ? (
    <Box 
      component="img" 
      src={custLogoUrl}
      alt="Logo"
      sx={{ 
        width: 24, 
        height: 24, 
        objectFit: 'contain',
        borderRadius: '4px'
      }}
      onError={() => setLogoError(true)}
    />
  ) : (
    <Shield />
  )
}
              >
                {loading ? 'Verifying...' : success ? 'Verified' : 'Verify Access'}
              </GradientButton>
            </Box>
          </StyledCard>
        </Fade>
      </Container>
    </GradientBackground>
  );
};

export default AuthValidator;