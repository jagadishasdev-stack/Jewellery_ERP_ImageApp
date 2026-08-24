import React, { createContext, useContext, useState, useEffect } from 'react';
import { Preferences } from '@capacitor/preferences';

const AppSettingsContext = createContext();

const DEFAULT_SETTINGS = {
  showLogo: false,
  showWatermark: false,
  showItemDetails: true,
  grossWt: true,
  netWt: true,
  purity: false,
  pdfgrossWt: true,
  pdfnetWt: false,
  pdfpurity: false,
  pdfdesign: true,
  Dimage:false,
   adminVerification:false,
  sticker_bg: false,        // ✅ Add this
  horizontal: 'right',      // ✅ Add this
  vertical: 'bottom',       // ✅ Add this
  imageQuality: 45,  // ✅ NEW: Default 75% quality
  multiBranchEnabled: false,
   pdfmrp: false,
   mc_filter:false,
  branchList: []   // will store your array format
};

export const AppSettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const { value } = await Preferences.get({ key: 'imageSettings' });
      if (value) {
        setSettings(JSON.parse(value));
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateSettings = async (newSettings) => {
    try {
      let updated = { ...settings, ...newSettings };

      // ✅ If showItemDetails is being turned OFF, also turn off related settings
      if (newSettings.hasOwnProperty('showItemDetails') && !newSettings.showItemDetails) {
        updated = {
          ...updated,
          grossWt: false,
          netWt: false,
          purity: false,
        };
      }

      await Preferences.set({
        key: 'imageSettings',
        value: JSON.stringify(updated),
      });
      setSettings(updated);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  const resetSettings = async () => {
    try {
      await Preferences.remove({ key: 'imageSettings' });
      setSettings(DEFAULT_SETTINGS);
    } catch (error) {
      console.error('Failed to reset settings:', error);
    }
  };

  return (
    <AppSettingsContext.Provider
      value={{ settings, updateSettings, resetSettings, loading }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
};

export const useImageSettings = () => {
  const context = useContext(AppSettingsContext);
  if (!context) {
    throw new Error('useImageSettings must be used within ImageSettingsProvider');
  }
  return context;
};