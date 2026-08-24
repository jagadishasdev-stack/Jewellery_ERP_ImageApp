// import React from 'react';
import { useState  } from 'react'; // At the top
import erpApi from '../api/erpApi';
import {
  Box,
  Typography,
  Switch,
  FormControlLabel,
  FormGroup,
  Paper,
  Divider,
  Button,
   FormControl,     // ✅ Add
  InputLabel,      // ✅ Add
  Select,          // ✅ Add
  MenuItem,
  LinearProgress,
  Slider,   
   Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Checkbox,     // ✅ Add
} from '@mui/material';
import { useImageSettings } from '../context/AppSettingsContext';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import { useTenant } from "../context/TenantContext";
import DeleteIcon from '@mui/icons-material/Delete';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import IconButton from '@mui/material/IconButton';
import AddCircleOutlinedIcon from '@mui/icons-material/AddCircleOutlined';
const AppSettings = () => {
  const { settings, updateSettings, resetSettings, loading } = useImageSettings();
  const navigate = useNavigate();
// Inside AppSettings component, add these states:
const [disableDialogOpen, setDisableDialogOpen] = useState(false);
const [adminCreds, setAdminCreds] = useState({ uname: '', pwd: '' });
const [authError, setAuthError] = useState('');
const { tenantConfig, tenantId, resetLicense } = useTenant();
const [deactivateDialogOpen, setDeactivateDialogOpen] = useState(false);
// ✅ Multi Branch States
// Multi Branch Dialog
const [branchErrors, setBranchErrors] = useState([]);
const [branchDialogOpen, setBranchDialogOpen] = useState(false);
const [branches, setBranches] = useState([
  { storeId: "", branchId: "", place: "" },
  { storeId: "", branchId: "", place: "" }
]);


const handleAddBranch = () => {
  setBranches([...branches, { storeId: "", branchId: "", place: "" }]);
};
const handleBranchChange = (index, field, value) => {
  const updated = [...branches];
  updated[index][field] = value;
  setBranches(updated);

  const errorUpdated = [...branchErrors];
  if (errorUpdated[index]) {
    errorUpdated[index][field] = false;
    setBranchErrors(errorUpdated);
  }
};
const handleSaveBranches = () => {

  let errors = [];
  let isValid = true;

  branches.forEach((b, index) => {
    const errorObj = {
      storeId: !b.storeId,
      branchId: !b.branchId,
      place: !b.place
    };

    if (errorObj.storeId || errorObj.branchId || errorObj.place) {
      isValid = false;
    }

    errors[index] = errorObj;
  });

  setBranchErrors(errors);

  if (!isValid) {
    return; // ❌ Stop saving
  }

  // const formatted = branches.map(b => [
  //   `${b.storeId}-${b.branchId}`,
  //   false,
  //   b.place
  // ]);
const formatted = branches.map(b => {

  const formattedBranchId = b.branchId
    .trim()                // remove extra spaces start/end
    .toLowerCase()         // convert to lowercase
    .replace(/\s+/g, ""); // replace spaces 
  return [
    `${b.storeId}-${formattedBranchId}`,
    false,
    b.place.trim()
  ];
});

  updateSettings({
    multiBranchEnabled: true,
    branchList: formatted
  });

  setBranchDialogOpen(false);
};

// Add this handler function:
const handleAdminVerificationToggle = async (checked) => {
  if (checked) {
    // Enabling verification - no auth needed
    updateSettings({ adminVerification: true });
  } else {
    // Disabling verification - show dialog
    setDisableDialogOpen(true);
  }
};

const ADMIN_ROLES = ['Client Admin', 'Super Admin'];

const handleDisableVerification = async () => {
  if (!tenantId) {
    setAuthError('Store not activated. Please activate your license key first.');
    return;
  }

  try {
    const response = await erpApi.post('/mobile/login', {
      tenantId,
      username: adminCreds.uname,
      password: adminCreds.pwd,
      loginType: 'staff',
    });

    const roleName = response.data?.data?.user?.roleName;

    if (roleName && ADMIN_ROLES.includes(roleName)) {
      // Admin verified - disable verification
      await updateSettings({ adminVerification: false });
      setDisableDialogOpen(false);
      setAdminCreds({ uname: '', pwd: '' });
      setAuthError('');
    } else {
      setAuthError(`Admin credentials required (your role: ${roleName || 'unknown'}).`);
    }
  } catch (err) {
    setAuthError(err.response?.data?.message || 'Authentication failed');
  }
};

// Deactivate License — deactivates this device and returns to the
// license-activation screen (replaces the old per-store IP/branch switching).
const handleDeactivateLicense = async () => {
  await resetLicense();
  setDeactivateDialogOpen(false);
  navigate('/login');
};

  if (loading) return <Typography>Loading settings...</Typography>;

  return (
    <Box sx={{ p: 1, maxWidth: 600, mx: 'auto' }}>
         <Button onClick={() => navigate(-1)} startIcon={<ArrowBackIcon />}>
          Back
        </Button>
      <Box sx={{ textAlign: 'center', mb: 2 }}>
       
        <Typography variant="h5" sx={{ ml: 2 }}>
          Image Editor Settings
        </Typography>
      </Box>

      <Paper sx={{ p: 3 }}>
        <FormGroup>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Company Logo
          </Typography>

          <FormControlLabel
            control={
              <Switch
                checked={settings.showLogo}
                onChange={(e) => updateSettings({ showLogo: e.target.checked })}
              />
            }
            label="Show Logo With Image"
          />

          <FormControlLabel
            control={
              <Switch
                checked={settings.showWatermark}
                onChange={(e) => updateSettings({ showWatermark: e.target.checked })}
              />
            }
            label="Show Watermark With Image"
          />

          <Divider sx={{ my: 2 }} />

          <Typography variant="h6" sx={{ mb: 2 }}>
            Item Details
          </Typography>

          <FormControlLabel
            control={
              <Switch
                checked={settings.showItemDetails}
                onChange={(e) => updateSettings({ showItemDetails: e.target.checked })}
              />
            }
            label="Show Item Details With Image"
          />

          {settings.showItemDetails && (
            <Box sx={{ ml: 4, display: "flex", flexWrap: "wrap", gap: 1.5 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.grossWt}
                    onChange={(e) => updateSettings({ grossWt: e.target.checked })}
                  />
                }
                label="Show Gross Weight"
              />

              <FormControlLabel
                control={
                  <Switch
                    checked={settings.netWt}
                    onChange={(e) => updateSettings({ netWt: e.target.checked })}
                  />
                }
                label="Show Net Weight"
              />
               <FormControlLabel
                control={
                  <Switch
                    checked={settings.purity}
                    onChange={(e) => updateSettings({ purity: e.target.checked })}
                  />
                }
                label="Show Purity"
              />
            </Box>
          )}

         
    <Divider sx={{ my: 2 }} />
      <Typography variant="h6" sx={{ mb: 2 }}>
            Image From Design
          </Typography>

          <FormControlLabel
            control={
              <Switch
                checked={settings.Dimage}
                onChange={(e) => updateSettings({ Dimage: e.target.checked })}
              />
            }
            label="Show Image From Design"
          />
          <Divider sx={{ my: 2 }} />
<Typography variant="h6" sx={{ mb: 2 }}>
  Security Settings
</Typography>

<FormControlLabel
  control={
    <Switch
      checked={settings.adminVerification}
      onChange={(e) => handleAdminVerificationToggle(e.target.checked)}
    />
  }
  label="Require Admin Verification"
/>
<Divider sx={{ my: 2 }} />

<Typography variant="h6" sx={{ mb: 2 }}>
  MRP Filter Settings
</Typography>

<FormControlLabel
  control={
    <Switch
      checked={settings.mc_filter}
      onChange={(e) => updateSettings({ mc_filter: e.target.checked })}
    />
  }
  label="Enable MRP Filter (Piece Cost)"
/>

{/* <Typography variant="caption" color="text.secondary" sx={{ ml: 4, display: 'block', mt: 1 }}>
  When enabled, admin credentials will be required to access protected pages
</Typography> */}

 <Divider sx={{ my: 2 }} />

 <Typography variant="h6" sx={{ mb: 2 }}>
            PDF Export Table Configuration
          </Typography>
{/* <Box sx={{ ml: 4, display: "flex", flexWrap: "wrap", gap: 1.5 }}> */}
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.pdfgrossWt}
                    onChange={(e) => updateSettings({ pdfgrossWt: e.target.checked })}
                  />
                }
                label="Show Gross Weight"
              />

              <FormControlLabel
                control={
                  <Switch
                    checked={settings.pdfnetWt}
                    onChange={(e) => updateSettings({ pdfnetWt: e.target.checked })}
                  />
                }
                label="Show Net Weight"
              />
               <FormControlLabel
                control={
                  <Switch
                    checked={settings.pdfpurity}
                    onChange={(e) => updateSettings({ pdfpurity: e.target.checked })}
                  />
                }
                label="Show Purity"
              />
               <FormControlLabel
                control={
                  <Switch
                    checked={settings.pdfdesign}
                    onChange={(e) => updateSettings({ pdfdesign: e.target.checked })}
                  />
                }
                label="Show Design"
              />
              <FormControlLabel
  control={
    <Switch
      checked={settings.pdfmrp}
      onChange={(e) => updateSettings({ pdfmrp: e.target.checked })}
    />
  }
  label="Show MRP (Piece Cost)"
/>
            {/* </Box> */}
             {settings.showItemDetails && (
  <>

{/* <Divider sx={{ my: 2 }} />
 <Typography variant="h6" sx={{ mb: 2 }}>
             Multiple Branch
          </Typography>
<Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
  <FormControlLabel
    control={
      <Switch
  checked={settings.multiBranchEnabled}
  onChange={(e) => {
    if (e.target.checked) {

      if (settings.branchList && settings.branchList.length > 0) {
        updateSettings({ multiBranchEnabled: true });
      } else {
        setBranches([
          { storeId: "", branchId: "", place: "" },
          { storeId: "", branchId: "", place: "" }
        ]);
        setBranchDialogOpen(true);
      }

    } else {

      // ✅ Uncheck all branches when disabling
      const clearedBranches = settings.branchList.map(branch => [
        branch[0],
        false,
        branch[2]
      ]);

      updateSettings({
        multiBranchEnabled: false,
        branchList: clearedBranches
      });
    }
  }}
/>
    }
    label="Multi Branch"
  />

  {settings.multiBranchEnabled && (
    <Button onClick={() => setBranchDialogOpen(true)}>
     <EditNoteRoundedIcon sx={{fontSize:40}}   />
    </Button>
  )}
</Box> */}


{settings.multiBranchEnabled && settings.branchList.map((item, index) => (
  <Box
    key={index}
    sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      mt:0.8,
      px: 1,
      bgcolor: "#f5f5f5",
      borderRadius: 2,
      border: "1px solid",
      borderColor: item[1] ? "primary.main" : "transparent",
      transition: "border-color 0.2s",
    }}
  >
    <FormControlLabel
      control={
        <Checkbox
          checked={item[1]}
          onChange={(e) => {
            const updated = [...settings.branchList];
            updated[index][1] = e.target.checked;
            updateSettings({ branchList: updated });
          }}
        //  size='medium'
          color="primary"
        />
      }
      label={
        <Typography variant="body2" fontWeight={item[1] ? 600 : 400}>
          {item[2]}
        </Typography>
      }
    />

    <IconButton
      size="small"
      color="error"
      onClick={() => {
        const updated = settings.branchList.filter((_, i) => i !== index);
        updateSettings({ branchList: updated });
      }}
    >
      <DeleteIcon fontSize="small" />
    </IconButton>
  </Box>
))}



<Divider sx={{ my: 2 }} />

<Typography variant="h6" sx={{ mb: 2 }}>
  Image Quality Settings
</Typography>

<Box sx={{ width: "100%" }}>

  {/* Progress Bar + Percentage Circle */}
  <Box sx={{ position: "relative", mb: 3 }}>
    <LinearProgress
      variant="determinate"
      value={settings.imageQuality}
      sx={{
        height: 12,
        borderRadius: 6,
        transition: "all 0.4s ease",
        bgcolor: "grey.300",
        "& .MuiLinearProgress-bar": {
          borderRadius: 6,
          transition: "all 0.4s ease",
        },
      }}
    />

    {/* Percentage Circle */}
    <Box
      sx={{
        position: "absolute",
        right: -6,
        top: "50%",
        transform: "translateY(-50%)",
        width: 36,
        height: 36,
        borderRadius: "50%",
        bgcolor: "primary.main",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: 3,
      }}
    >
      <Typography variant="caption" sx={{ fontWeight: 700 }}>
        {settings.imageQuality}%
      </Typography>
    </Box>
  </Box>

  {/* Smooth Slider */}
  <Box  sx={{ width: "100%" }}>
  <Slider
    value={settings.imageQuality}
    min={5}
    max={100}
    step={5}
    valueLabelDisplay="off"
    onChange={(e, value) => updateSettings({ imageQuality: value })}
    sx={{
      width: "100%",

      /* Track */
      "& .MuiSlider-track": {
        height: 10,
        borderRadius: 5,
      },

      /* Rail */
      "& .MuiSlider-rail": {
        height: 10,
        borderRadius: 5,
      },

      /* ✅ Thumb fixed to track center */
      "& .MuiSlider-thumb": {
        height: 30,
        width: 30,
        boxShadow: 3,
        transition: "0.2s ease",
      },

      "& .MuiSlider-thumb:hover": {
        boxShadow: 6,
      },

      "& .MuiSlider-thumb.Mui-active": {
        boxShadow: 8,
      },
    }}
  />
</Box>

  {/* Quality Description */}
  <Box sx={{ mt: 2, p: 1, bgcolor: "grey.100", borderRadius: 2 }}>
    <strong variant="caption">
      {settings.imageQuality <= 30
        ? "🔴 Very Low Quality (Fastest)"
        : settings.imageQuality <= 50
        ? "🟠 Low Quality (Fast)"
        : settings.imageQuality <= 70
        ? "🟡 Medium Quality (Balanced)"
        : settings.imageQuality <= 85
        ? "🟢 High Quality (Good)"
        : "🟢 Premium Quality (Slower)"}
    </strong>
  </Box>

</Box>

<Divider sx={{ my: 2 }} />
    <Typography variant="h6" sx={{ mb: 1 }}>
      Text Sticker Appearance
    </Typography>

    <FormControlLabel
      control={
        <Switch
          checked={settings.sticker_bg}
          onChange={(e) => updateSettings({ sticker_bg: e.target.checked })}
        />
      }
      label="Show Background Color"
    />
 <Typography variant="h9" sx={{ mb: 0.1 ,mt:0.1,fontWeight:"bold"}}>
      Text Alignment
    </Typography>

    <Box sx={{ ml: 4, mt: 2 }}>
      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel>Horizontal Alignment</InputLabel>
        <Select
          value={settings.horizontal}
          onChange={(e) => updateSettings({ horizontal: e.target.value })}
          label="Horizontal Alignment"
        >
          <MenuItem value="left">Left</MenuItem>
          <MenuItem value="center">Center</MenuItem>
          <MenuItem value="right">Right</MenuItem>
        </Select>
      </FormControl>

      <FormControl fullWidth>
        <InputLabel>Vertical Alignment</InputLabel>
        <Select
          value={settings.vertical}
          onChange={(e) => updateSettings({ vertical: e.target.value })}
          label="Vertical Alignment"
        >
          <MenuItem value="top">Top</MenuItem>
          <MenuItem value="middle">Middle</MenuItem>
          <MenuItem value="bottom">Bottom</MenuItem>
        </Select>
      </FormControl>
    </Box>
  </>
)}


<Dialog
  open={branchDialogOpen}
 onClose={() => {
  setBranchDialogOpen(false);
  setBranchErrors([]);
}}
  fullWidth
  maxWidth="sm"
>
  <DialogTitle sx={{ fontWeight: 600 }}>
    Manage Branch
  </DialogTitle>

  <DialogContent dividers sx={{ bgcolor: "#fafafa" }}>
    {branches.map((branch, index) => (
      <Box
        key={index}
        sx={{
          mb: 1,
          p: 2,
          borderRadius: 4,
          bgcolor: "#ffffff",
          boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
          position: "relative",
          border: "1px solid #eee"
        }}
      >
        {/* Delete Icon */}
        <IconButton
          size="small"
          color="error"
          onClick={() => {
            const updated = branches.filter((_, i) => i !== index);
            setBranches(
              updated.length
                ? updated
                : [{ storeId: "", branchId: "", place: "" }]
            );
          }}
          sx={{
            position: "absolute",
            right: -12,
            top: -12,
            bgcolor: "#fee"
          }}
        >
          <DeleteIcon fontSize="small" />
        </IconButton>

        {/* Store + Branch Same Line */}
        <Box sx={{ display: "flex", gap: 1, mb: 0 }}>
          <TextField
            fullWidth
            size="small"
            label="Store ID *"
            value={branch.storeId}
            error={!!branchErrors[index]?.storeId}
            helperText={
              branchErrors[index]?.storeId || " "
            }
            FormHelperTextProps={{
              sx: { minHeight: 20 }
            }}
            inputProps={{ inputMode: "numeric" }}
           onChange={(e) => {
  const onlyNumbers = e.target.value.replace(/\D/g, "");
  handleBranchChange(index, "storeId", onlyNumbers);
}}
          />

          <TextField
            fullWidth
            size="small"
            label="Branch ID *"
            value={branch.branchId}
            error={!!branchErrors[index]?.branchId}
            helperText={
              branchErrors[index]?.branchId || " "
            }
            FormHelperTextProps={{
              sx: { minHeight: 20 }
            }}
            onChange={(e) =>
              handleBranchChange(index, "branchId", e.target.value)
            }
          />
        </Box>

        {/* Place Name */}
        <TextField
          fullWidth
          size="small"
          label="Place Name *"
          value={branch.place}
          error={!!branchErrors[index]?.place}
          // helperText={
          //   branchErrors[index]?.place || " "
          // }
          FormHelperTextProps={{
            sx: { minHeight: 20 }
          }}
          onChange={(e) =>
            handleBranchChange(index, "place", e.target.value)
          }
        />
      </Box>
    ))}
  </DialogContent>

  <DialogActions sx={{ px: 3, py: 2 }}>
    {/* + Icon Button (Left Side) */}
    <IconButton
      color="primary"
      onClick={handleAddBranch}
      sx={{
        mr: "auto",
        // border: "1px solid",
        // borderColor: "primary.main",
        // borderRadius: 2
      }}
    >
      <AddCircleOutlinedIcon sx={{fontSize:40}} />
    </IconButton >

    <Button
      onClick={() => {
        setBranchDialogOpen(false);
        setBranchErrors([]);
      }
      }

     
      color="inherit"
      variant="outlined"
      size='small'
    >
      Cancel
    </Button>

    <Button
      variant="contained"
      onClick={handleSaveBranches}
    >
      Save
    </Button>
  </DialogActions>
</Dialog>

          <Divider sx={{ my: 2 }} />

          <Typography variant="h6" sx={{ mb: 2 }}>
            License
          </Typography>

          {tenantConfig?.companyName && (
            <Typography variant="body2" sx={{ mb: 0.5 }}>
              Company: {tenantConfig.companyName}
            </Typography>
          )}
          {tenantId && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Tenant ID: {tenantId}
            </Typography>
          )}

          <Button
            variant="outlined"
            color="error"
            onClick={() => setDeactivateDialogOpen(true)}
            sx={{ mb: 2 }}
          >
            Deactivate License
          </Button>

          <Divider sx={{ my: 2 }} />

          <Button
            variant="contained"
            color="error"
            onClick={resetSettings}
            sx={{ mt: 2 }}
          >
            Reset to Default
          </Button>
        </FormGroup>
      </Paper>


<Dialog open={disableDialogOpen} onClose={() => setDisableDialogOpen(false)}>
  <DialogTitle>Disable Admin Verification</DialogTitle>
  <DialogContent>
    <Typography variant="body2" sx={{ mb: 2 }}>
      Please enter admin credentials to disable verification
    </Typography>
    <TextField
      fullWidth
      label="Username"
      value={adminCreds.uname}
      onChange={(e) => setAdminCreds({ ...adminCreds, uname: e.target.value })}
      sx={{ mb: 2 }}
    />
    <TextField
      fullWidth
      label="Password"
      type="password"
      value={adminCreds.pwd}
      onChange={(e) => setAdminCreds({ ...adminCreds, pwd: e.target.value })}
    />
    {authError && (
      <Typography color="error" variant="caption" sx={{ mt: 1 }}>
        {authError}
      </Typography>
    )}
  </DialogContent>
  <DialogActions>
    <Button onClick={() => setDisableDialogOpen(false)}>Cancel</Button>
    <Button onClick={handleDisableVerification} variant="contained">
      Verify & Disable
    </Button>
  </DialogActions>
</Dialog>

<Dialog open={deactivateDialogOpen} onClose={() => setDeactivateDialogOpen(false)}>
  <DialogTitle>Deactivate License</DialogTitle>
  <DialogContent>
    <Typography variant="body2">
      This will deactivate the license on this device and sign you out. You'll need to
      re-enter your license key to use the app again. Continue?
    </Typography>
  </DialogContent>
  <DialogActions>
    <Button onClick={() => setDeactivateDialogOpen(false)}>Cancel</Button>
    <Button onClick={handleDeactivateLicense} variant="contained" color="error">
      Deactivate
    </Button>
  </DialogActions>
</Dialog>

    </Box>
  );
};

export default AppSettings;