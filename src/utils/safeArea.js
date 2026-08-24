import { SafeArea } from "capacitor-plugin-safe-area";
import { useState, useEffect } from "react";

export const getSafeAreaInsets = async () => {
  try {
    if (window.Capacitor?.isNativePlatform) {
      const { insets } = await SafeArea.getSafeAreaInsets();
      return insets;
    }
  } catch (e) {
    console.warn("SafeArea plugin failed, using fallback:", e);
  }
  return { top: 0, bottom: 0, left: 0, right: 0 }; // fallback t=34,b=20
};

// 🔹 Only top inset
export const useSafeAreaTop = () => {
  const [top, setTop] = useState("0px");

  useEffect(() => {
    getSafeAreaInsets().then((insets) => setTop(`${insets.top}px`));
    const handler = () => getSafeAreaInsets().then((insets) => setTop(`${insets.top}px`));
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  return top;
};

// 🔹 Only bottom inset
export const useSafeAreaBottom = () => {
  const [bottom, setBottom] = useState("0px");

  useEffect(() => {
    getSafeAreaInsets().then((insets) => setBottom(`${insets.bottom}px`));
    const handler = () => getSafeAreaInsets().then((insets) => setBottom(`${insets.bottom}px`));
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  return bottom;
};
