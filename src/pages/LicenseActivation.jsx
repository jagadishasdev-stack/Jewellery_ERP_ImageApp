import { useState } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  CircularProgress,
  Container,
  Paper,
  Modal,
  Zoom,
  Link as MuiLink,
  Collapse,
  Alert,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import VpnKeyRoundedIcon from "@mui/icons-material/VpnKeyRounded";
import { useNavigate } from "react-router-dom";
import { useTenant } from "../context/TenantContext";

const LicenseActivation = () => {
  const { activateLicense, isLoading, error, requestDeviceAccess, getDeviceId } = useTenant();
  const [licenseKey, setLicenseKey] = useState("");
  const [localError, setLocalError] = useState("");
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  // ── "Don't have a key yet?" — Per-Device tenants only ─────────────────────
  const [showRequest, setShowRequest] = useState(false);
  const [reqTenantId, setReqTenantId] = useState("");
  const [reqNote, setReqNote] = useState("");
  const [reqSending, setReqSending] = useState(false);
  const [reqResult, setReqResult] = useState(null); // { success, error?, deviceId? }
  const [deviceIdPreview, setDeviceIdPreview] = useState("");

  const handleOpenRequest = async () => {
    setShowRequest(true);
    setReqResult(null);
    const id = await getDeviceId();
    setDeviceIdPreview(id || "");
  };

  const handleSendRequest = async () => {
    if (!reqTenantId.trim()) {
      setReqResult({ success: false, error: "Enter your Tenant ID." });
      return;
    }
    setReqSending(true);
    const result = await requestDeviceAccess(reqTenantId, reqNote);
    setReqResult(result);
    setReqSending(false);
  };

  const handleActivate = async () => {
    setLocalError("");
    if (!licenseKey.trim()) {
      setLocalError("License key is required.");
      return;
    }

    const result = await activateLicense(licenseKey.trim().toUpperCase());

    if (!result.success) {
      setLocalError(result.error || "Invalid license key or server not responding.");
    } else {
      setSuccess(true);
      setTimeout(() => navigate("/"), 900);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "#f3f3f3",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Container maxWidth="xs">
        <Paper elevation={4} sx={{ borderRadius: 2, p: 4 }}>
          <Box sx={{ textAlign: "center", mb: 3 }}>
            <VpnKeyRoundedIcon sx={{ fontSize: 36, color: "#B8860B", mb: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Activate This Device
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Enter your store's license key to continue
            </Typography>
          </Box>

          <TextField
            fullWidth
            label="License Key"
            variant="outlined"
            placeholder="e.g. JWL-2026-YRL-XXXX"
            value={licenseKey}
            onChange={(e) => { setLicenseKey(e.target.value.toUpperCase()); setLocalError(""); }}
            onKeyDown={(e) => e.key === "Enter" && handleActivate()}
            InputProps={{ sx: { fontFamily: "monospace", letterSpacing: 1 } }}
            sx={{ mb: 2 }}
          />

          <Button
            fullWidth
            variant="contained"
            onClick={handleActivate}
            disabled={isLoading || !licenseKey.trim()}
            sx={{ py: 1.2, background: "#B8860B", "&:hover": { background: "#9a701f" } }}
          >
            Activate
          </Button>

          {(localError || error) && (
            <Typography color="error" sx={{ mt: 2, fontSize: "0.9rem" }}>
              {localError || error}
            </Typography>
          )}

          <Typography sx={{ textAlign: "center", fontSize: 12, color: "#999", mt: 3 }}>
            Don't have a license key?{" "}
            <MuiLink component="button" type="button" onClick={handleOpenRequest} sx={{ fontSize: 12 }}>
              Request device access
            </MuiLink>
          </Typography>

          <Collapse in={showRequest}>
            <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid #eee" }}>
              <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                Request access for this device
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
                Only needed if your store uses per-device approval. Enter your Tenant ID (ask your
                store admin if unsure) — your provider will review the request and send you a license
                key for this exact device.
              </Typography>

              <TextField
                fullWidth size="small" label="Tenant ID" placeholder="e.g. DLJ"
                value={reqTenantId}
                onChange={(e) => { setReqTenantId(e.target.value.toUpperCase()); setReqResult(null); }}
                sx={{ mb: 1.5 }}
              />
              <TextField
                fullWidth size="small" label="Note (optional)" placeholder="e.g. Front counter tablet"
                value={reqNote}
                onChange={(e) => setReqNote(e.target.value)}
                sx={{ mb: 1.5 }}
              />
              {deviceIdPreview && (
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5, wordBreak: "break-all" }}>
                  Device ID: {deviceIdPreview}
                </Typography>
              )}

              {reqResult && (
                <Alert severity={reqResult.success ? "success" : "error"} sx={{ mb: 1.5 }}>
                  {reqResult.success
                    ? "Request sent. Your provider will issue a license key once approved."
                    : reqResult.error}
                </Alert>
              )}

              <Button
                fullWidth variant="outlined" onClick={handleSendRequest}
                disabled={reqSending || !reqTenantId.trim() || reqResult?.success}
                sx={{ borderColor: "#B8860B", color: "#B8860B" }}
              >
                {reqSending ? <CircularProgress size={20} /> : "Send Request"}
              </Button>
            </Box>
          </Collapse>
        </Paper>
      </Container>

      <Modal
        open={isLoading || success}
        sx={{ display: "flex", justifyContent: "center", alignItems: "center" }}
      >
        <Box>
          {success ? (
            <Zoom in>
              <CheckCircleIcon sx={{ fontSize: 80, color: "limegreen" }} />
            </Zoom>
          ) : (
            <CircularProgress size={60} />
          )}
        </Box>
      </Modal>
    </Box>
  );
};

export default LicenseActivation;
