/**
 * ERP Axios instance for the Image App.
 * Points at the Jewellery ERP's Node.js backend — replaces the old
 * per-store PHP backend (test_android1/index.php?action=...) entirely.
 *
 * Auth: the Image App has no signup/login of its own. The token attached
 * here comes from a license-key activation (see ../context/TenantContext.jsx)
 * and already carries the tenant's Tenant_ID — every request is
 * automatically scoped to that tenant's own database server-side.
 */
import axios from "axios";
import { Preferences } from "@capacitor/preferences";

const ERP_BASE = process.env.REACT_APP_ERP_API_URL || "http://localhost:5001/api";

const erpApi = axios.create({ baseURL: ERP_BASE, timeout: 20000 });

erpApi.interceptors.request.use(async (config) => {
  try {
    // Prefer the staff-PIN token (see StaffContext.jsx) so every write is
    // attributed to whichever real person is currently identified on this
    // device, not just the device itself. Falls back to the license-device
    // token when no one's picked themselves yet — the app still fully works
    // either way, edits are just attributed to the device until someone does.
    const [staff, device] = await Promise.all([
      Preferences.get({ key: "erp_staff_token" }),
      Preferences.get({ key: "erp_jwt_token" }),
    ]);
    const token = staff.value || device.value;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    // no cached token yet — request goes out unauthenticated
  }
  return config;
});

erpApi.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      // The staff-PIN token (12h) expires far sooner than the license-device
      // token (7d) — if one was active, IT is almost certainly what just
      // failed, not the device token underneath it. Clear only that one so
      // the app falls back to device-level auth instead of forcing a full
      // re-license-activation over a staff session simply timing out.
      const { value: staffToken } = await Preferences.get({ key: "erp_staff_token" });
      if (staffToken) {
        await Preferences.remove({ key: "erp_staff_token" });
        await Preferences.remove({ key: "erp_active_staff" });
        // This module isn't a React component and can't call setActiveStaff
        // directly — StaffContext listens for this so its state doesn't keep
        // showing someone whose session just got cleared out from under it.
        window.dispatchEvent(new Event("staff-session-expired"));
      } else {
        // No staff session was active, so it was the device token itself —
        // TenantContext's restoreFromStorage will re-activate on next app
        // start, or the user re-enters their key.
        await Preferences.remove({ key: "erp_jwt_token" });
      }
    }
    return Promise.reject(err);
  }
);

export default erpApi;
