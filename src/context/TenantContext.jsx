/**
 * TenantContext — license-only activation for the Image App.
 * ────────────────────────────────────────────────────────────
 * There is no signup/login in this app: entering a valid license key IS the
 * full authentication. One key activates the device to one tenant, forever
 * (until the license is revoked/expires or the user deactivates it).
 *
 * Flow:
 *   1. User enters License Key on the LicenseActivation screen
 *   2. POST /api/mobile/license-login → { token, tenantId, companyName, ... }
 *   3. token + tenant info persisted via Capacitor Preferences
 *   4. On every cold start, silently re-POST with the cached key to refresh
 *      the token and catch a revoked/expired license within a week.
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { Preferences } from "@capacitor/preferences";
import { Device } from "@capacitor/device";
import erpApi from "../api/erpApi";

export const TenantContext = createContext();

const PREF_KEY_TENANT  = "erp_tenant_config";
const PREF_KEY_LICENSE = "erp_license_key";
const PREF_KEY_TOKEN   = "erp_jwt_token";

// Stable per-install identifier (Capacitor's Device.getId()) — used both for
// Per-Device license binding (see request-device-access/license-login) and
// sent along with every activation attempt even on tenants that don't use
// that mode, since it's harmless there (recorded for information only).
let cachedDeviceId = null;
const getDeviceId = async () => {
  if (cachedDeviceId) return cachedDeviceId;
  try {
    const info = await Device.getId();
    cachedDeviceId = info.identifier;
  } catch (err) {
    console.error("Device.getId() failed:", err);
    cachedDeviceId = null;
  }
  return cachedDeviceId;
};

export const TenantProvider = ({ children }) => {
  const [tenantConfig, setTenantConfig] = useState(null); // { tenantId, companyName, city, ... }
  const [licenseKey,   setLicenseKey]   = useState("");
  const [isLoading,    setIsLoading]    = useState(true);  // true until restoreFromStorage settles
  const [error,        setError]        = useState("");
  const [isConfigured, setIsConfigured] = useState(false);

  useEffect(() => {
    restoreFromStorage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Activate (or silently re-activate) a license key ─────────────────────
  const activateLicense = useCallback(async (key) => {
    setIsLoading(true);
    setError("");
    try {
      const deviceId = await getDeviceId();
      const res = await erpApi.post("/mobile/license-login", { licenseKey: key, deviceId });
      const data = res.data.data;

      await Promise.all([
        Preferences.set({ key: PREF_KEY_TOKEN,   value: data.token }),
        Preferences.set({ key: PREF_KEY_LICENSE, value: key }),
        Preferences.set({ key: PREF_KEY_TENANT,  value: JSON.stringify(data) }),
      ]);

      setTenantConfig(data);
      setLicenseKey(key);
      setIsConfigured(true);
      setIsLoading(false);
      return { success: true, tenant: data };
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid license key. Please try again.";
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  }, []);

  // ── On app start: restore cached config, then silently re-validate ───────
  const restoreFromStorage = async () => {
    try {
      const [tenantRes, licRes] = await Promise.all([
        Preferences.get({ key: PREF_KEY_TENANT }),
        Preferences.get({ key: PREF_KEY_LICENSE }),
      ]);
      const cachedTenant = tenantRes.value ? JSON.parse(tenantRes.value) : null;
      const cachedKey    = licRes.value || "";

      if (cachedTenant) {
        // Show cached data immediately (instant app start)...
        setTenantConfig(cachedTenant);
        setLicenseKey(cachedKey);
        setIsConfigured(true);
      }

      if (cachedKey) {
        // ...then silently refresh in the background to catch revocation/expiry.
        const result = await activateLicense(cachedKey);
        if (!result.success) {
          await resetLicense();
        }
      } else {
        setIsLoading(false);
      }
    } catch (err) {
      console.error("TenantContext restore error:", err);
      setIsLoading(false);
    }
  };

  // ── File a per-device access request (Per-Device tenants only) ───────────
  // Doesn't require any license key yet — just this device's own captured
  // ID plus the Tenant ID the store already knows. Super Admin reviews it
  // in the dashboard and, if approved, hands back a license key out of band
  // (call/message) that only activates on THIS device.
  const requestDeviceAccess = useCallback(async (tenantId, contactNote) => {
    const deviceId = await getDeviceId();
    if (!deviceId) {
      return { success: false, error: "Could not read this device's ID. Please try again." };
    }
    try {
      const deviceModel = `${navigator.platform || ""} ${navigator.userAgent?.slice(0, 60) || ""}`.trim() || null;
      const res = await erpApi.post("/mobile/request-device-access", {
        tenantId: tenantId.trim(), deviceId, deviceModel, contactNote: contactNote || null,
      });
      return { success: true, status: res.data.data?.status, deviceId };
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to send request. Check your connection.";
      return { success: false, error: msg };
    }
  }, []);

  // ── Deactivate this device (Settings action) ──────────────────────────────
  const resetLicense = useCallback(async () => {
    await Promise.all([
      Preferences.remove({ key: PREF_KEY_TENANT }),
      Preferences.remove({ key: PREF_KEY_LICENSE }),
      Preferences.remove({ key: PREF_KEY_TOKEN }),
    ]);
    setTenantConfig(null);
    setLicenseKey("");
    setIsConfigured(false);
    setError("");
    setIsLoading(false);
  }, []);

  const tenantId    = tenantConfig?.tenantId    || null;
  const companyName = tenantConfig?.companyName || "";

  return (
    <TenantContext.Provider
      value={{
        tenantConfig,
        licenseKey,
        isLoading,
        error,
        isConfigured,
        tenantId,
        companyName,
        activateLicense,
        resetLicense,
        requestDeviceAccess,
        getDeviceId,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = () => useContext(TenantContext);
