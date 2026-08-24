/**
 * AdjustmentDrawer.jsx
 * Bottom drawer with tabs: Old Metal | Order | Scheme | SR
 * Order and SR are "Coming Soon" placeholders.
 */

import {
  Dialog, Box, Typography, IconButton, Tabs, Tab,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useQuotationBilling } from '../context/QuotationBillingContext';
import OldMetalForm from './OldMetalForm';
import SchemeForm   from './SchemeForm';

const THEME = '#07543a';

const TABS = [
  { label: 'Old Metal', color: THEME        },
  { label: 'Order',     color: '#e65100'    },
  { label: 'Scheme',    color: '#1565c0'    },
  { label: 'SR',        color: '#6a1b9a'    },
];

const ComingSoon = ({ label }) => (
  <Box sx={{
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    py: 8, gap: 1,
  }}>
    <Typography sx={{ fontSize: '2rem' }}>🚧</Typography>
    <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: 'text.secondary' }}>
      {label} — Coming Soon
    </Typography>
    <Typography sx={{ fontSize: '0.75rem', color: 'text.disabled', textAlign: 'center', px: 4 }}>
      This adjustment type will be available in a future update.
    </Typography>
  </Box>
);

export default function AdjustmentDrawer() {
  const {
    adjustDrawerOpen, setAdjustDrawerOpen,
    adjustActiveTab,  setAdjustActiveTab,
  } = useQuotationBilling();

  return (
    <Dialog
      open={adjustDrawerOpen}
      onClose={() => setAdjustDrawerOpen(false)}
      PaperProps={{
        sx: {
          position: 'fixed', bottom: 0, left: 0, right: 0,
          m: 0, width: '100%', maxWidth: '100vw',
          maxHeight: '90vh',
          borderRadius: '20px 20px 0 0',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
        },
      }}
    >
      {/* Drag handle */}
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1.25, flexShrink: 0 }}>
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: '#ddd' }} />
      </Box>

      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, pt: 0.5, pb: 1, flexShrink: 0 }}>
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: '1rem' }}>
          Add Adjustment
        </Typography>
        <IconButton
          size="small" onClick={() => setAdjustDrawerOpen(false)}
          sx={{ bgcolor: '#f5f5f5', width: 30, height: 30, borderRadius: '50%' }}
        >
          <CloseIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>

      {/* Tabs */}
      <Box sx={{ borderBottom: '1px solid #e0e0e0', flexShrink: 0 }}>
        <Tabs
          value={adjustActiveTab}
          onChange={(_, v) => setAdjustActiveTab(v)}
          variant="fullWidth"
          sx={{
            minHeight: 42,
            '& .MuiTab-root': {
              minHeight: 42, fontSize: '0.75rem', fontWeight: 600,
              textTransform: 'none',
            },
            '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
          }}
        >
          {TABS.map((tab, i) => (
            <Tab
              key={tab.label}
              label={tab.label}
              sx={{
                color: adjustActiveTab === i ? tab.color : 'text.secondary',
                '&.Mui-selected': { color: tab.color },
              }}
            />
          ))}
        </Tabs>
      </Box>

      {/* Tab content */}
      <Box sx={{
        flex: 1, overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        p: 2,
      }}>
        {adjustActiveTab === 0 && <OldMetalForm />}
        {adjustActiveTab === 1 && <ComingSoon label="Order" />}
        {adjustActiveTab === 2 && <SchemeForm />}
        {adjustActiveTab === 3 && <ComingSoon label="SR" />}
      </Box>
    </Dialog>
  );
}