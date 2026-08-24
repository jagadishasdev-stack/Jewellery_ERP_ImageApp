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
    const { value } = await Preferences.get({ key: "erp_jwt_token" });
    if (value) config.headers.Authorization = `Bearer ${value}`;
  } catch {
    // no cached token yet — request goes out unauthenticated
  }
  return config;
});

erpApi.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      // Token expired/invalid — TenantContext's restoreFromStorage will
      // re-activate on next app start, or the user re-enters their key.
      await Preferences.remove({ key: "erp_jwt_token" });
    }
    return Promise.reject(err);
  }
);

export default erpApi;
