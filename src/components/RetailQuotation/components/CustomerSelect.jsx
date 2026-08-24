import { useState, useEffect } from 'react';
import {
  Autocomplete, TextField, Box, IconButton,
  InputAdornment, Typography, ListItem,
} from '@mui/material';
import SearchIcon             from '@mui/icons-material/Search';
import AddCircleOutlineIcon   from '@mui/icons-material/AddCircleOutline';
import { useQuotationBilling } from '../context/QuotationBillingContext';
import CustomerCreateModal from './CustomerCreateModal'; // keep your existing modal

export default function CustomerSelect() {
  const {
    customers, fetchCustomers,
    selectedCustomer, setSelectedCustomer,
    loadingCustomers,
  } = useQuotationBilling();

  const [open,       setOpen]       = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [modalOpen,  setModalOpen]  = useState(false);

  useEffect(() => {
    fetchCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = inputValue.trim().length === 0
    ? customers.slice(0, 50)
    : customers.filter(c => {
        const q = inputValue.trim().toLowerCase();
        return (
          c.Customer_name.toLowerCase().startsWith(q) ||
          (c.Mobile || '').includes(q)
        );
      });

  return (
    <Box
      display="flex"
      alignItems="center"
      gap={1}
      sx={{
        border: '1.5px solid',
        borderColor: selectedCustomer ? 'primary.main' : 'grey.400',
        borderRadius: '50px',
        bgcolor: 'white',
        px: 1,
        height: '46px',
        transition: 'border-color 0.2s',
        overflow: 'visible',
        position: 'relative',
      }}
    >
      <SearchIcon sx={{ color: selectedCustomer ? 'primary.main' : 'grey.400', fontSize: 22, flexShrink: 0 }} />

      <Autocomplete
        fullWidth
        disablePortal
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        inputValue={inputValue}
        onInputChange={(_, v) => setInputValue(v)}
        value={selectedCustomer}
        onChange={(_, newVal) => setSelectedCustomer(newVal)}
        options={filtered}
        filterOptions={(x) => x}
        getOptionLabel={(opt) =>
          opt ? `${opt.Customer_name}${opt.Mobile ? ' - ' + opt.Mobile : ''}` : ''
        }
        isOptionEqualToValue={(opt, val) => opt.Customer_id === val?.Customer_id}
        loading={loadingCustomers}
        forcePopupIcon={false}
        ListboxProps={{ style: { maxHeight: 300 } }}
        noOptionsText={
          inputValue.trim().length === 0 ? 'Start typing to search' : 'No customer found'
        }
        componentsProps={{
          paper: {
            sx: { borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', mt: 1.5 },
          },
          popper: { sx: { width: '100% !important' } },
        }}
        renderOption={(props, option) => (
          <ListItem {...props} key={option.Customer_id} dense sx={{ py: 0.8, px: 1.5 }}>
            <Box>
              <Typography sx={{ fontWeight: 600, fontSize: 14, color: '#1a1a2e' }}>
                {option.Customer_name}
              </Typography>
              {option.Mobile && (
                <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                  {option.Mobile}
                </Typography>
              )}
            </Box>
          </ListItem>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder="Search by name or mobile..."
            variant="standard"
            InputProps={{
              ...params.InputProps,
              disableUnderline: true,
              sx: { fontSize: '0.9rem' },
            }}
          />
        )}
      />

      <IconButton
        color="primary"
        onClick={() => setModalOpen(true)}
        title="Add New Customer"
        size="small"
        sx={{ flexShrink: 0, '&:hover': { bgcolor: 'primary.50' } }}
      >
        <AddCircleOutlineIcon sx={{ fontSize: 22 }} />
      </IconButton>

      <CustomerCreateModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(newCustomer) => {
          // auto-select after create
          setSelectedCustomer(newCustomer);
          setModalOpen(false);
        }}
      />
    </Box>
  );
}