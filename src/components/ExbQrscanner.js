import { useEffect, useRef, useState, useCallback } from 'react';
import { Box, Button, Typography, Chip, IconButton } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloseIcon from '@mui/icons-material/Close';
import { BarcodeScanner } from '@capacitor-community/barcode-scanner';
import { useSafeAreaBottom } from '../utils/safeArea';

export default function QRScanner({ onDone, singleScan = false, existingTags = [] }) {
  // Tags scanned in THIS session only
  const [sessionTags, setSessionTags] = useState([]);
  const sessionTagsRef = useRef([]);
  const stoppedRef = useRef(false);
  const safeAreaBottom = useSafeAreaBottom();

  // Keep ref in sync with state (needed inside async loop)
  useEffect(() => {
    sessionTagsRef.current = sessionTags;
  }, [sessionTags]);

  const addTag = useCallback((raw) => {
    if (!raw) return;
    const tag = raw.split(',')[0].trim();
    if (!tag) return;
    setSessionTags(prev => {
      if (prev.includes(tag)) return prev; // deduplicate
      return [...prev, tag];
    });
    return tag;
  }, []);

  const stopEverything = useCallback(() => {
    stoppedRef.current = true;
    try {
      BarcodeScanner.showBackground();
      BarcodeScanner.stopScan();
    } catch (_) { /* ignore if already stopped */ }
    document.documentElement.style.background = '';
    document.documentElement.style.backgroundColor = '';
    document.body.style.background = '';
    document.body.style.backgroundColor = '';
    document.body.classList.remove('scanner-active');
  }, []);

  const handleDone = useCallback(() => {
    stopEverything();
    onDone(sessionTagsRef.current);
  }, [stopEverything, onDone]);

  // ─── Scanning loop ─────────────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;

    const runScanLoop = async () => {
      try {
        // 1. Permissions
        const permission = await BarcodeScanner.checkPermission({ force: true });
        if (!permission.granted && !permission.neverAsked) {
          // Permission denied
          onDone([]);
          return;
        }

        // 2. Make camera visible through the WebView
        //    This is the KEY fix for the black screen:
        //    We must make html/body transparent so the native camera shows through.
        document.documentElement.style.background = 'transparent';
        document.documentElement.style.backgroundColor = 'transparent';
        document.body.style.background = 'transparent';
        document.body.style.backgroundColor = 'transparent';
        document.body.classList.add('scanner-active');
        BarcodeScanner.hideBackground();

        // 3. Loop: call startScan() repeatedly until stopped
        while (!stoppedRef.current && mounted) {
          let result;
          try {
            result = await BarcodeScanner.startScan();
          } catch (scanErr) {
            // A single failed/aborted scan attempt (e.g. pointed at something
            // with no decodable pattern) should NOT kill the whole session —
            // just log it, briefly pause, and try again.
            console.error('QRScanner scan attempt error:', scanErr);
            if (stoppedRef.current || !mounted) break;
            await new Promise((res) => setTimeout(res, 300));
            continue;
          }

          if (!mounted || stoppedRef.current) break;

          if (result?.hasContent && result.content) {
            const tag = addTag(result.content);
            if (tag && singleScan) {
              // Single scan mode: return immediately
              stopEverything();
              onDone([tag]);
              return;
            }
          }
          // If no content (user pressed back or scanner returned empty), break
          // Only break for no-content in singleScan mode; in continuous mode keep going
          if (!result?.hasContent && singleScan) {
            break;
          }
        }
      } catch (err) {
        console.error('QRScanner error:', err);
      } finally {
        if (mounted && !stoppedRef.current) {
          stopEverything();
        }
      }
    };

    runScanLoop();

    return () => {
      mounted = false;
      stopEverything();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        // Must be transparent so camera shows through
        background: 'transparent',
        pointerEvents: 'none',
      }}
    >
      {/* Bottom panel – always rendered (pointerEvents re-enabled) */}
      <Box
        sx={{
          background: 'rgba(0, 0, 0, 0.80)',
          color: 'white',
          p: 2,
          pb: safeAreaBottom,
          mb:1.5,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          pointerEvents: 'auto',
          mx: 0,
        }}
      >
        {/* Title row */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {singleScan ? 'Scan Replacement Tag' : 'Scan QR / Barcode'}
          </Typography>
          <IconButton size="small" onClick={handleDone} sx={{ color: 'white' }}>
            <CloseIcon />
          </IconButton>
        </Box>

        <Typography variant="body2" sx={{ mb: 1.5, opacity: 0.8 }}>
          📷 Scanning active — point camera at a QR or barcode
        </Typography>

        {/* Session scanned tags (only new ones this session) */}
        {sessionTags.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="caption" sx={{ opacity: 0.7, display: 'block', mb: 0.5 }}>
              Scanned this session ({sessionTags.length}):
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {sessionTags.map((tag, i) => (
                <Chip
                  key={i}
                  label={tag}
                  size="small"
                  sx={{
                    bgcolor: 'rgba(76, 175, 80, 0.85)',
                    color: 'white',
                    fontWeight: 600,
                    fontSize: '0.75rem',
                  }}
                />
              ))}
            </Box>
          </Box>
        )}

        {/* Done button – only in continuous mode */}
        {!singleScan && (
          <Button
            variant="contained"
            color="success"
            startIcon={<CheckCircleIcon />}
            onClick={handleDone}
            fullWidth
            sx={{ mt: 0.5, fontWeight: 700, borderRadius: 2 }}
          >
            Done ({sessionTags.length} scanned)
          </Button>
        )}
      </Box>
    </Box>
  );
}