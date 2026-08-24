/**
 * CustomerSection.jsx
 * Expandable customer details card — identical layout/logic to original code.
 * Name, Mobile (numeric, max 12 digits), Address (multiline).
 */

import { useState } from 'react';
import {
  Box, Typography, TextField, Button, Grid,
} from '@mui/material';
import AddCircleIcon       from '@mui/icons-material/AddCircle';
import DoNotDisturbOnIcon  from '@mui/icons-material/DoNotDisturbOn';
import { useDebouncedCallback } from 'use-debounce';
import { useQuotationBilling } from '../context/QuotationBillingContext';

const THEME = '#07543a';

export default function CustomerSection() {
  const {
    customerExpanded, setCustomerExpanded,
    customerInfo, setCustomerInfo,
    fieldConfig,
  } = useQuotationBilling();

  // Show section only if at least one customer field is enabled for billing
  const showSection =
    fieldConfig.customerName?.billing    ||
    fieldConfig.customerMobile?.billing  ||
    fieldConfig.customerAddress?.billing;

  

  const updateField = useDebouncedCallback((key, value) => {
    setCustomerInfo(prev => ({ ...prev, [key]: value }));
  }, 500);
if (!showSection) return null;
  return (
    <Box sx={{
      borderRadius: '12px',
      border: '2px solid #7b7f7dff',
      padding: '10px',
      mb: 1,
    }}>
      {/* Toggle button */}
      <Button
        fullWidth
        onClick={() => setCustomerExpanded(prev => !prev)}
        sx={{
          textTransform: 'none',
          color: '#333',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          position: 'relative',
          padding: 0,
          minHeight: 32,
        }}
      >
        <Typography variant="subtitle1" fontWeight="bold">
          Customer Details
        </Typography>

        {/* Show name/mobile preview when collapsed */}
        {!customerExpanded && (customerInfo.name || customerInfo.mobile) && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ ml: 1 }}
          >
            ({customerInfo.name || customerInfo.mobile})
          </Typography>
        )}

        {/* Expand/collapse icon */}
        <Box sx={{
          position: 'absolute', right: 0,
          width: 36, height: 36,
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          color: '#07543a',
          transition: '0.3s ease',
        }}>
          {customerExpanded
            ? <DoNotDisturbOnIcon fontSize="large" />
            : <AddCircleIcon     fontSize="large" />
          }
        </Box>
      </Button>

      {/* Expandable fields */}
      <Box sx={{
        maxHeight: customerExpanded ? '400px' : '0px',
        opacity:   customerExpanded ? 1 : 0,
        overflow:  'hidden',
        transition: 'all 0.3s ease-in-out',
      }}>
        <Box sx={{ pt: customerExpanded ? 2 : 0, transition: 'padding 0.3s ease-in-out' }}>
          <Grid container spacing={2}>

            {fieldConfig.customerName?.billing && (
              <Grid item xs={12} width="100%">
                <TextField
                  fullWidth size="small"
                  label="Customer Name"
                  defaultValue={customerInfo.name}
                  onChange={e => updateField('name', e.target.value)}
                />
              </Grid>
            )}

            {fieldConfig.customerMobile?.billing && (
              <Grid item xs={12} width="100%">
                <TextField
                  fullWidth size="small"
                  label="Mobile Number"
                  type="tel"
                  inputMode="numeric"
                  defaultValue={customerInfo.mobile}
                  onChange={e => {
                    let val = e.target.value.replace(/\D/g, '');
                    if (val.length > 12) val = val.slice(0, 12);
                    e.target.value = val;
                    updateField('mobile', val);
                  }}
                />
              </Grid>
            )}

            {fieldConfig.customerAddress?.billing && (
              <Grid item xs={12} width="100%">
                <TextField
                  fullWidth size="small"
                  label="Address"
                  multiline rows={2}
                  defaultValue={customerInfo.address}
                  onChange={e => updateField('address', e.target.value)}
                />
              </Grid>
            )}

          </Grid>
        </Box>
      </Box>
    </Box>
  );
}