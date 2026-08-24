/**
 * StaffContext — "who's actually holding this device right now."
 * ────────────────────────────────────────────────────────────────
 * The device itself is already identified via TenantContext's license
 * token, but that's shared by every staff member who ever picks up this
 * tablet — every edit was attributed to the device, not a person. This
 * layers a real per-person identity on top: pick your name from the
 * tenant's staff list, enter your PIN (set by an admin in the ERP's Manage
 * Users panel), and every stock edit/image upload for the rest of this
 * session carries YOUR name (see erpApi.js's request interceptor, which
 * prefers this token over the device one whenever it's present).
 *
 * Deliberately NOT the same lifetime as the license token — this clears
 * on its own 12h expiry (a rough "shift") or via explicit Switch User,
 * not tied to app restarts, so leaving the app open all day still prompts
 * a switch eventually rather than silently keeping yesterday's identity.
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { Preferences } from "@capacitor/preferences";
import erpApi from "../api/erpApi";
import { useTenant } from "./TenantContext";

export const StaffContext = createContext();

const PREF_KEY_STAFF_TOKEN = "erp_staff_token";
const PREF_KEY_ACTIVE_STAFF = "erp_active_staff"; // { userId, fullName, username }

export const StaffProvider = ({ children }) => {
  const { isConfigured } = useTenant();
  const [activeStaff, setActiveStaff] = useState(null); // null = no one identified yet
  const [isLoading, setIsLoading] = useState(true);
  const [staffList, setStaffList] = useState([]);
  const [staffListLoading, setStaffListLoading] = useState(false);
  const [staffListError, setStaffListError] = useState("");
  // In-memory only, on purpose — resets on cold start, so leaving the picker
  // unanswered doesn't permanently bypass it; skipping just gets past it for
  // THIS app session. Never blocks device-level usage entirely — no tenant
  // should be locked out of an app they were already using just because no
  // admin has set any staff PINs up yet.
  const [skippedThisSession, setSkippedThisSession] = useState(false);

  // ── Restore whichever staff session is still cached ───────────────────────
  useEffect(() => {
    const restore = async () => {
      try {
        const [{ value: token }, { value: activeJson }] = await Promise.all([
          Preferences.get({ key: PREF_KEY_STAFF_TOKEN }),
          Preferences.get({ key: PREF_KEY_ACTIVE_STAFF }),
        ]);
        if (token && activeJson) setActiveStaff(JSON.parse(activeJson));
      } catch (err) {
        console.error("StaffContext restore error:", err);
      } finally {
        setIsLoading(false);
      }
    };
    restore();

    // See erpApi.js's response interceptor — it clears the cached staff
    // token/preference itself (it isn't a React component, can't call
    // setActiveStaff), then fires this so this state doesn't drift from
    // what's actually still in storage.
    const onExpired = () => setActiveStaff(null);
    window.addEventListener("staff-session-expired", onExpired);
    return () => window.removeEventListener("staff-session-expired", onExpired);
  }, []);

  // ── Load the tenant's staff list (only those with a PIN set show up) ─────
  const loadStaffList = useCallback(async () => {
    if (!isConfigured) return;
    setStaffListLoading(true);
    setStaffListError("");
    try {
      const res = await erpApi.get("/mobile/staff-list");
      setStaffList(res.data?.data || []);
    } catch (err) {
      setStaffListError(err.response?.data?.message || "Could not load the staff list.");
      setStaffList([]);
    } finally {
      setStaffListLoading(false);
    }
  }, [isConfigured]);

  // ── PIN login ──────────────────────────────────────────────────────────────
  const pinLogin = useCallback(async (userId, pin) => {
    try {
      const res = await erpApi.post("/mobile/staff-pin-login", { userId, pin });
      const { token, user } = res.data.data;
      await Promise.all([
        Preferences.set({ key: PREF_KEY_STAFF_TOKEN, value: token }),
        Preferences.set({ key: PREF_KEY_ACTIVE_STAFF, value: JSON.stringify(user) }),
      ]);
      setActiveStaff(user);
      return { success: true, user };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "PIN login failed." };
    }
  }, []);

  // ── Switch User — clears the staff session, device identity remains ──────
  const switchUser = useCallback(async () => {
    await Promise.all([
      Preferences.remove({ key: PREF_KEY_STAFF_TOKEN }),
      Preferences.remove({ key: PREF_KEY_ACTIVE_STAFF }),
    ]);
    setActiveStaff(null);
  }, []);

  return (
    <StaffContext.Provider
      value={{
        activeStaff,
        isLoading,
        staffList,
        staffListLoading,
        staffListError,
        loadStaffList,
        pinLogin,
        switchUser,
        skippedThisSession,
        skipForNow: () => setSkippedThisSession(true),
      }}
    >
      {children}
    </StaffContext.Provider>
  );
};

export const useStaff = () => useContext(StaffContext);
