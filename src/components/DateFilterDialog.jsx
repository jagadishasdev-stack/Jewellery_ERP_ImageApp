import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  RadioGroup,
  FormControlLabel,
  Radio,
  TextField,
  Box,
  FormControl,
  FormLabel,
} from '@mui/material';

const DateFilterDialog = ({ 
  open, 
  onClose, 
  onApply,
  defaultFlag = "N",
  defaultFromDate,
  defaultToDate
}) => {
  const [selectedFlag, setSelectedFlag] = React.useState(defaultFlag);
  const [fromDate, setFromDate] = React.useState(defaultFromDate);
  const [toDate, setToDate] = React.useState(defaultToDate);

  const handleApply = () => {
    if (!fromDate || !toDate) {
      alert("Please select both From and To dates");
      return;
    }
    onApply(selectedFlag, fromDate, toDate);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Custom Date Filter</DialogTitle>
      <DialogContent>
        {/* Radio Buttons for Flag Selection */}
        <FormControl component="fieldset" fullWidth sx={{ mb: 3, mt: 1 }}>
          <FormLabel component="legend">Stock Type</FormLabel>
          <RadioGroup
            row
            value={selectedFlag}
            onChange={(e) => setSelectedFlag(e.target.value)}
          >
            <FormControlLabel value="N" control={<Radio />} label="Current" />
            <FormControlLabel value="S" control={<Radio />} label="Sold" />
            <FormControlLabel value="D" control={<Radio />} label="Deleted" />
          </RadioGroup>
        </FormControl>

        {/* Date Selection */}
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField
            type="date"
            label="From Date"
            InputLabelProps={{ shrink: true }}
            fullWidth
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
          <TextField
            type="date"
            label="To Date"
            InputLabelProps={{ shrink: true }}
            fullWidth
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} variant="outlined">
          Cancel
        </Button>
        <Button onClick={handleApply} variant="contained" color="primary">
          Apply
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DateFilterDialog;