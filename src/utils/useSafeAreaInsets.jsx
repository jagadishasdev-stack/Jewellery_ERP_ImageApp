import { SafeArea } from '@capacitor-community/safe-area';
import { useState, useEffect } from 'react';

export const useSafeAreaInsets = () => {
  const [insets, setInsets] = useState({ top: 0, bottom: 0, left: 0, right: 0 });

  useEffect(() => {
    const fetchInsets = async () => {
      try {
        const result = await SafeArea.getSafeAreaInsets();
        setInsets(result.insets);
      } catch (e) {
        console.warn('SafeArea plugin failed', e);
      }
    };
    fetchInsets();

    // Optionally add event listener for inset changes
    SafeArea.addListener('safeAreaInsetsChanged', (event) => {
      setInsets(event.insets);
    });
  }, []);

  return insets;
};
