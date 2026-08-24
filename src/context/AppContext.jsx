// src/context/AppContext.jsx
//
// Legacy device-license-server + per-store-IP machinery (checkDeviceLicense,
// verifyIP, switchBranch between physical store IPs, baseURL pointing at the
// old PHP backend) has been removed — replaced by license-key activation via
// TenantContext.jsx, which scopes every request to the tenant's own ERP
// database automatically. What's left here is state genuinely unrelated to
// that: local UI toggles, safe-area detection, and the exhibition
// subsystem's cached mobile/sheet flags.
import React, { createContext, useState, useEffect, useContext } from "react";
import { Device } from "@capacitor/device";
import { Preferences } from "@capacitor/preferences";
import { Capacitor } from "@capacitor/core";
import { useTenant } from "./TenantContext";
import erpApi from "../api/erpApi";

export const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const { resetLicense } = useTenant();
  const [showQR, setShowQR] = useState(false);
  const [customer, setCustomer] = useState({ CustName: "", mobile: "", place: "" });
  const [isMobile, setIsMobile] = useState(0);
  const [isSafeArea, setIsSafeArea] = useState(true);
  const [sheetLink, setSheetLink] = useState("");
  const [sheetWriteLink, setSheetWriteLink] = useState("");

  const getStoredData = async (key) => {
    const { value } = await Preferences.get({ key });
    return value ? JSON.parse(value) : null;
  };

  const shouldUseSafeArea = async () => {
    if (Capacitor.getPlatform() !== "android") return true;
    const info = await Device.getInfo();
    return Number(info.osVersion) > 14;
  };

  // ── getFlagWiseStock — now backed by the ERP catalog search endpoint ──────
  // flag 'N' = available (not sold) stock, matching the old PHP contract.
  // Date-range filtering (from_date/to_date/is_datewise) isn't supported by
  // the new endpoint yet and is currently ignored.
  const getFlagWiseStock = async (flag) => {
    try {
      const res = await erpApi.get("/catalog/search", {
        params: { isSold: flag !== "N", limit: 500 },
      });
      const items = res.data?.data?.items || [];
      return items.map((item) => item.RFID_Tag || item.Article_Number).filter(Boolean);
    } catch (err) {
      console.error("Error in getFlagWiseStock:", err);
      return [];
    }
  };

  // ── logout — deactivates this device's license and returns to activation ──
  const logout = async () => {
    await resetLicense();
  };

  useEffect(() => {
    shouldUseSafeArea().then(setIsSafeArea);
    // Restore exhibition-mode cached flags (set by the exhibition subsystem
    // independently of license activation) so Sidebar/Layout keep working.
    (async () => {
      const cachedMobile = await getStoredData("is_mobile");
      if (cachedMobile !== null) setIsMobile(cachedMobile);
      const cachedSheet = await getStoredData("sheet_link");
      if (cachedSheet) setSheetLink(cachedSheet);
      const cachedSheetWrite = await getStoredData("sheet_write_link");
      if (cachedSheetWrite) setSheetWriteLink(cachedSheetWrite);
    })();
  }, []);

  return (
    <AppContext.Provider
      value={{
        logout,
        getFlagWiseStock,
        showQR,
        setShowQR,
        customer,
        setCustomer,
        // Multi-branch-via-separate-IP no longer applies — one tenant is one
        // ERP database now. Kept as empty/no-op so Sidebar's branch-switch UI
        // (hidden whenever there are fewer than 2 IPs) degrades gracefully.
        switchBranch: async () => ({ success: false, message: "Not available." }),
        availableIPs: [],
        isMobile,
        isSafeArea,
        sheetLink,
        sheetWriteLink,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
