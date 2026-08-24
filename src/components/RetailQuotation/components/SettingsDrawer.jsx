/**
 * SettingsDrawer.jsx
 * Left-side drawer: field visibility (billing/print checkboxes),
 * discount type toggle. Identical logic to original code.
 */

import {
  Drawer, Box, Typography, IconButton, Button,
  Checkbox, FormControl, InputLabel, Select,
  MenuItem, Divider,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useQuotationBilling, DEFAULT_FIELD_CONFIG } from '../context/QuotationBillingContext';
import { Preferences } from '@capacitor/preferences';
import { useSafeAreaTop }    from '../../../utils/safeArea';
import { useSafeAreaBottom } from '../../../utils/safeArea';

const THEME = '#07543a';

// Human-readable labels for each field key
const FIELD_LABELS = {
  tagNo:             'Tag No',
  grossWt:           'Gross Weight',
  netWt:             'Net Weight',
  stoneWt:           'Stone Weight',
  metal:             'Metal',
  pcs:               'Pieces',
  purity:            'Purity',
  itemName:          'Item Name',
  designName:        'Design Name',
  rate:              'Rate',
  vaPercent:         'VA %',
  vaInGms:           'VA in Gms',
  mcType:            'MC Type',
  mcValue:           'MC Value',
  mcAmount:          'MC Amount',
  stoneCharge:       'Stone Charge',
  hmCharges:         'HM Charges',
  discountBeforeTax: 'Discount (Before Tax)',
  discountAfterTax:  'Discount (After Tax)',
  oldmetal:          'Old Metal',
  customerName:      'Customer Name',
  customerAddress:   'Customer Address',
  customerMobile:    'Customer Mobile',
};

export default function SettingsDrawer({ open, onClose }) {
  const safeAreaTop    = useSafeAreaTop();
  const safeAreaBottom = useSafeAreaBottom();
  const {
    fieldConfig, setFieldConfig,
    discountType, setDiscountType,
  } = useQuotationBilling();

  const handleDiscountTypeChange = (newType) => {
    setDiscountType(newType);
    if (newType === 'before_tax') {
      setFieldConfig(prev => ({
        ...prev,
        discountBeforeTax: { billing: true,  print: true  },
        discountAfterTax:  { billing: false, print: false },
      }));
    } else {
      setFieldConfig(prev => ({
        ...prev,
        discountBeforeTax: { billing: false, print: false },
        discountAfterTax:  { billing: true,  print: true  },
      }));
    }
  };

  const handleApply = async () => {
    await Preferences.set({ key: 'fieldConfig',  value: JSON.stringify(fieldConfig) });
    await Preferences.set({ key: 'discountType', value: discountType });
    onClose();
  };

  const handleReset = async () => {
    setFieldConfig(DEFAULT_FIELD_CONFIG);
    setDiscountType('after_tax');
    await Preferences.set({ key: 'fieldConfig',  value: JSON.stringify(DEFAULT_FIELD_CONFIG) });
    await Preferences.set({ key: 'discountType', value: 'after_tax' });
    onClose();
  };

  const toggleField = (key, col, checked) => {
    setFieldConfig(prev => ({
      ...prev,
      [key]: { ...prev[key], [col]: checked },
    }));
  };

  const cellSx = { fontSize: '0.75rem', color: 'text.secondary', flex: 1 };

  return (
    <Drawer
      anchor="left"
      open={open}
      onClose={onClose}
      sx={{
        '& .MuiDrawer-paper': {
          width: { xs: '90%', sm: '400px' },
          maxWidth: '400px',
          pt: `${safeAreaTop}px`,
          pb: `${safeAreaBottom}px`,
          backgroundColor: 'transparent',
        },
      }}
    >
      <Box sx={{
        width: '100%', height: '100%',
        display: 'flex', flexDirection: 'column',
        backgroundColor: 'white',
      }}>
        {/* Header */}
        <Box sx={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          p: 2, borderBottom: '1px solid #eee',
        }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Settings</Typography>
          <IconButton
            onClick={onClose} size="small"
            sx={{ bgcolor: '#f5f5f5', '&:hover': { bgcolor: '#e0e0e0' } }}
          >
            <CloseIcon />
          </IconButton>
        </Box>

        {/* Scrollable content */}
        <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>

          {/* Discount type */}
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            Discount Configuration
          </Typography>
          <FormControl fullWidth size="small" sx={{ mb: 3 }}>
            <InputLabel>Discount Type</InputLabel>
            <Select
              value={discountType}
              label="Discount Type"
              onChange={e => handleDiscountTypeChange(e.target.value)}
              sx={{ fontSize: '0.85rem' }}
            >
              <MenuItem value="after_tax">Discount After Tax</MenuItem>
              <MenuItem value="before_tax">Discount Before Tax</MenuItem>
            </Select>
          </FormControl>

          <Divider sx={{ my: 2 }} />

          {/* Field visibility */}
          <Typography variant="h6" fontWeight="bold" gutterBottom>
            Fields Visibility
          </Typography>

          {/* Column headers */}
          <Box sx={{ display: 'flex', gap: 2, mb: 1, px: 1 }}>
            <Typography sx={{ ...cellSx, flex: 2, fontWeight: 700, color: 'text.primary', fontSize: '0.75rem' }}>
              Field
            </Typography>
            <Typography sx={{ width: 64, fontWeight: 700, textAlign: 'center', fontSize: '0.72rem' }}>
              Billing
            </Typography>
            <Typography sx={{ width: 64, fontWeight: 700, textAlign: 'center', fontSize: '0.72rem' }}>
              Print
            </Typography>
          </Box>
          <Divider sx={{ mb: 1 }} />

          {Object.keys(fieldConfig).map(key => {
            const isDiscountField = key === 'discountBeforeTax' || key === 'discountAfterTax';
            const isDisabled =
              (key === 'discountBeforeTax' && discountType === 'after_tax') ||
              (key === 'discountAfterTax'  && discountType === 'before_tax');

            return (
              <Box
                key={key}
                sx={{
                  display: 'flex', gap: 2, alignItems: 'center',
                  py: 0.4, px: 1,
                  opacity: isDisabled ? 0.4 : 1,
                  borderRadius: 1,
                  '&:hover': { bgcolor: '#f5f5f5' },
                }}
              >
                <Typography sx={{ ...cellSx, flex: 2 }}>
                  {FIELD_LABELS[key] || key}
                </Typography>
                <Box sx={{ width: 64, display: 'flex', justifyContent: 'center' }}>
                  <Checkbox
                    size="small"
                    checked={fieldConfig[key]?.billing ?? false}
                    disabled={isDisabled}
                    onChange={e => toggleField(key, 'billing', e.target.checked)}
                    sx={{ color: THEME, '&.Mui-checked': { color: THEME } }}
                  />
                </Box>
                <Box sx={{ width: 64, display: 'flex', justifyContent: 'center' }}>
                  <Checkbox
                    size="small"
                    checked={fieldConfig[key]?.print ?? false}
                    disabled={isDisabled}
                    onChange={e => toggleField(key, 'print', e.target.checked)}
                    sx={{ color: THEME, '&.Mui-checked': { color: THEME } }}
                  />
                </Box>
              </Box>
            );
          })}
        </Box>

        {/* Footer */}
        <Box sx={{ p: 2, borderTop: '1px solid #eee', bgcolor: 'white' }}>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Button
              fullWidth variant="contained"
              onClick={handleApply}
              sx={{
                bgcolor: THEME, color: 'white',
                borderRadius: 2, textTransform: 'none', fontWeight: 600,
                '&:hover': { bgcolor: '#055a2e' },
              }}
            >
              Apply & Save
            </Button>
            <Button
              fullWidth variant="outlined"
              onClick={handleReset}
              sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
            >
              Reset
            </Button>
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
}