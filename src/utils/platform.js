import { Capacitor } from "@capacitor/core";
import { Device } from "@capacitor/device";

let cachedPlatform = null;

/**
 * Detect platform only once
 */
export const detectPlatform = () => {
  if (!cachedPlatform) {
    cachedPlatform = Capacitor.getPlatform(); // ios | android | web
  }
  return cachedPlatform;
};

/**
 * Helpers (already used elsewhere — unchanged)
 */
export const isIOS = () => detectPlatform() === "ios";
export const isAndroid = () => detectPlatform() === "android";
export const isWeb = () => detectPlatform() === "web";
export const isNative = () => Capacitor.isNativePlatform();

/**
 * ✅ NEW: Android RAM check (≤ 4GB = true)
 * ALSO returns platform so existing logic stays intact
 */
export const getPlatformWithRamCheck = async () => {
  const platform = detectPlatform();

  let isLowRamAndroid = false;

  if (platform === "android") {
    try {
      const info = await Device.getInfo();
      const ramInGB = info.mem / 1024; // mem is in MB
      isLowRamAndroid = ramInGB <= 5;
    } catch (e) {
      console.error("RAM detection failed", e);
    }
  }

  return {
    platform,
    isLowRamAndroid, // true = 4GB or less, false = more than 4GB
  };
};

