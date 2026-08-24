import { useState, useEffect } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  CircularProgress,
  Container,
  Paper,
  List,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
  IconButton,
  Alert,
  Link as MuiLink,
} from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useStaff } from "../context/StaffContext";

// Shown once per staff session (see ProtectedRoute.jsx) — "who's using this
// device right now," not a full login. Staff with no PIN set by an admin
// simply don't appear in the list at all.
const StaffPinScreen = () => {
  const { staffList, staffListLoading, staffListError, loadStaffList, pinLogin, skipForNow } = useStaff();
  const [selected, setSelected] = useState(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadStaffList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelect = (staff) => {
    setSelected(staff);
    setPin("");
    setError("");
  };

  const handleBack = () => {
    setSelected(null);
    setPin("");
    setError("");
  };

  const handleSubmit = async () => {
    if (pin.length < 4) {
      setError("Enter your 4-6 digit PIN.");
      return;
    }
    setSubmitting(true);
    setError("");
    const result = await pinLogin(selected.User_ID, pin);
    setSubmitting(false);
    if (!result.success) {
      setError(result.error);
      setPin("");
    }
    // success: activeStaff flips in context, ProtectedRoute re-renders past this screen
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "#f3f3f3",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: 2,
      }}
    >
      <Container maxWidth="xs">
        <Paper elevation={4} sx={{ borderRadius: 2, p: 4, position: "relative" }}>
          {selected && (
            <IconButton onClick={handleBack} sx={{ position: "absolute", top: 8, left: 8 }}>
              <ArrowBackIcon />
            </IconButton>
          )}

          <Box sx={{ textAlign: "center", mb: 3 }}>
            <PersonIcon sx={{ fontSize: 36, color: "#B8860B", mb: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {selected ? selected.Full_Name : "Who's using this device?"}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {selected
                ? "Enter your PIN to continue"
                : "Pick your name — this identifies you on any edit you make"}
            </Typography>
          </Box>

          {!selected ? (
            staffListLoading ? (
              <Box sx={{ textAlign: "center", py: 3 }}>
                <CircularProgress size={28} sx={{ color: "#B8860B" }} />
              </Box>
            ) : staffListError ? (
              <>
                <Alert severity="error" sx={{ mb: 2 }}>{staffListError}</Alert>
                <Button fullWidth variant="outlined" onClick={loadStaffList}>Retry</Button>
              </>
            ) : staffList.length === 0 ? (
              <Alert severity="info">
                No staff have a PIN set yet. Ask your admin to set one in Manage Users on the ERP.
              </Alert>
            ) : (
              <List sx={{ maxHeight: 360, overflowY: "auto" }}>
                {staffList.map((s) => (
                  <ListItemButton
                    key={s.User_ID}
                    onClick={() => handleSelect(s)}
                    sx={{ borderRadius: 2, mb: 0.5, "&:hover": { backgroundColor: "#faf3e0" } }}
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ bgcolor: "#B8860B" }}>{s.Full_Name?.[0]?.toUpperCase() || "?"}</Avatar>
                    </ListItemAvatar>
                    <ListItemText primary={s.Full_Name} secondary={`@${s.Username}`} />
                  </ListItemButton>
                ))}
              </List>
            )
          ) : (
            <>
              <TextField
                fullWidth
                autoFocus
                label="PIN"
                type="tel"
                value={pin}
                onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                InputProps={{ sx: { fontFamily: "monospace", letterSpacing: 4, textAlign: "center" } }}
                inputProps={{ style: { textAlign: "center" } }}
                sx={{ mb: 2 }}
              />

              <Button
                fullWidth
                variant="contained"
                onClick={handleSubmit}
                disabled={submitting || pin.length < 4}
                sx={{ py: 1.2, background: "#B8860B", "&:hover": { background: "#9a701f" } }}
              >
                {submitting ? <CircularProgress size={20} sx={{ color: "#fff" }} /> : "Continue"}
              </Button>

              {error && (
                <Typography color="error" sx={{ mt: 2, fontSize: "0.9rem", textAlign: "center" }}>
                  {error}
                </Typography>
              )}
            </>
          )}

          {!selected && (
            <Typography sx={{ textAlign: "center", fontSize: 12, color: "#999", mt: 3 }}>
              <MuiLink component="button" type="button" onClick={skipForNow} sx={{ fontSize: 12 }}>
                Skip for now — continue without identifying myself
              </MuiLink>
            </Typography>
          )}
        </Paper>
      </Container>
    </Box>
  );
};

export default StaffPinScreen;
