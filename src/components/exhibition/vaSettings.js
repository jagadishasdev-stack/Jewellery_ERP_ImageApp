// components/exhibition/vaSettings.js
import { Preferences } from "@capacitor/preferences";

const VA_MODE_KEY = "exhibition_va_calculation_mode";
export const VA_MODE = {
  BRAND: "brand",
  ITEM_DESIGN: "item_design",
};

export async function getVAMode() {
  try {
    const { value } = await Preferences.get({ key: VA_MODE_KEY });
    return value === VA_MODE.ITEM_DESIGN ? VA_MODE.ITEM_DESIGN : VA_MODE.BRAND;
  } catch {
    return VA_MODE.BRAND; // safe default, matches "existing users default to Brand Wise"
  }
}

export async function setVAMode(mode) {
  await Preferences.set({ key: VA_MODE_KEY, value: mode });
}
