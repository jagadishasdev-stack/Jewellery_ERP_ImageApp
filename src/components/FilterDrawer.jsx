// src/components/FilterDrawer.jsx
import React, { useState, useEffect, useRef } from "react";
import {
  Drawer,
  Box,
  Typography,
  Button,
  IconButton,
  Select,
  MenuItem,
  TextField,
  FormControl,
  InputLabel,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import erpApi from "../api/erpApi";

const FilterDrawer = ({
  // Drawer control
  open,
  onClose,

  // Filter states
  selectedMetal,
  setSelectedMetal,
  selectedItemtype,
  setSelectedItemtype,
  selectedPurity,
  setSelectedPurity,
  selectedDesign,
  setSelectedDesign,
  selectedBrand,
  setSelectedBrand,
  selectedFloor,
  setSelectedFloor,
  wtFrom,
  setWtFrom,
  wtTo,
  setWtTo,
  grossFrom,
  setGrossFrom,
  grossTo,
  setGrossTo,
  mcFrom,
setMcFrom,
mcTo,
setMcTo,
mcFilterEnabled, 
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  searchInput,
  setSearchInput,
  searchExpanded,
  setSearchExpanded,
  setSearchTags,

  // Stock items data
  stockItems,

  // Other states
  selectedFlag,
  fetchTags,
  AllLoading,
  selectionMode,
  setSelectionMode,
  actionBarOpen,
  setActionBarOpen,
  filteredItems,

  // Callbacks
  onApplyFilters,
  onClearFilters,
  setMetal,
}) => {
  const [designs, setDesigns] = useState([]);
  const itemTypeRefs = useRef({});
  const today = new Date().toISOString().split("T")[0];

  // Fetch designs when item type changes.
  // Old PHP flow: POST ?action=getItemwiseDesign {itemid} → array of {id, name}.
  // New flow: the ERP catalog module has no "designs for a given item type"
  // endpoint — GET /catalog/designs returns ALL designs across every item
  // type (grouped by Design_ID, tagged with Type_Name, no Type_ID). As the
  // closest available match, fetch the full list and filter client-side by
  // matching the selected item type's name against each design's Type_Name.
  useEffect(() => {
    const fetchDesigns = async () => {
      if (!selectedItemtype) {
        setSelectedDesign("");
        setDesigns([]);
        return;
      }
      setSelectedDesign("");
      try {
        const res = await erpApi.get("/catalog/designs");
        const rows = res.data?.data || [];

        const itemTypeName = stockItems?.items?.find(
          (i) => i.id === selectedItemtype
        )?.name;

        const filtered = itemTypeName
          ? rows.filter(
              (d) =>
                (d.Type_Name || "").toLowerCase() === itemTypeName.toLowerCase()
            )
          : rows;

        const mapped = filtered
          .map((d) => ({
            id: d.Design_ID,
            name: d.Design_Name || d.Design_Code || `Design ${d.Design_ID}`,
          }))
          .sort((a, b) => a.name.localeCompare(b.name));

        setDesigns(mapped);
      } catch (err) {
        console.error("Error fetching designs", err);
        setDesigns([]);
      }
    };

    fetchDesigns();
  }, [selectedItemtype, stockItems, setSelectedDesign]);

  // Auto-scroll to selected item type
  useEffect(() => {
    if (open && selectedItemtype) {
      setTimeout(() => scrollToItemType(selectedItemtype), 150);
    }
  }, [open, selectedItemtype]);

  const scrollToItemType = (itemId) => {
    if (itemTypeRefs.current[itemId]) {
      itemTypeRefs.current[itemId].scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  };

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
            p: 3,
            backgroundColor: (theme) =>
              theme.palette.mode === "light" ? "#eaf0ee" : "#1e1e1e",
            height: "80vh",
          },
        },
      }}
    >
      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between" }}>
        <Typography
          sx={{
            color: (theme) =>
              theme.palette.mode === "light" ? "#1e1e1e" : "#eaf0ee",
          }}
        >
          Filters
        </Typography>

        {/* Select Button */}
        {filteredItems.length > 0 && (
          <Button
            variant="outlined"
            onClick={() => {
              setSelectionMode((prev) => !prev);
              //setActionBarOpen((prev) => !prev);
              onClose();
            }}
            sx={{
              minWidth: "60px",
              height: "32px",
              borderRadius: "20px",
              textTransform: "none",
              fontSize: "0.85rem",
              px: 3,
              borderWidth: "1.5px",
              color: selectionMode ? "#fff" : "#1C1C1E",
              backgroundColor: selectionMode ? "#e51725ff" : "#4bbc67ff",
              "&:hover": {
                backgroundColor: selectionMode ? "#e51725ff" : "#4bbc67ff",
              },
              transition: "all 0.25s ease",
            }}
          >
            {selectionMode ? "Cancel" : "Select"}
          </Button>
        )}

        <IconButton onClick={onClose}>
          <CloseIcon sx={{ position: "absolute", fontSize: 28 }} />
        </IconButton>
      </Box>

      {/* Item Types */}
      <Typography
        variant="subtitle1"
        sx={{
          fontWeight: "bold",
          mt: 2,
          textAlign: "left",
          color: (theme) =>
            theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
        }}
      >
        ItemTypes
        {selectedItemtype && (
          <span style={{ color: "red", marginLeft: 4, fontSize: 20 }}>*</span>
        )}
      </Typography>

      <Box mt={1}>
        <Box
          sx={{
            display: "flex",
            gap: 1.5,
            overflowX: "auto",
            "&::-webkit-scrollbar": { display: "none" },
            scrollBehavior: "smooth",
          }}
        >
          {stockItems?.items?.map((item) => {
            const isSelected = selectedItemtype === item.id;

            return (
              <Box
                key={item.id}
                ref={(el) => (itemTypeRefs.current[item.id] = el)}
                onClick={() => {
                  setSelectedItemtype(isSelected ? "" : item.id);
                }}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  px: 1.3,
                  py: 0.6,
                  borderRadius: "20px",
                  border: "1.8px solid",
                  borderColor: isSelected ? "green" : "#c7c7c7",
                  backgroundColor: isSelected ? "green" : "white",
                  color: isSelected ? "white" : "black",
                  fontSize: "12px",
                  fontWeight: 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "0.2s",
                  minWidth: "fit-content",
                }}
              >
                {item.name}
                {isSelected && (
                  <CloseIcon sx={{ fontSize: 14, color: "white" }} />
                )}
              </Box>
            );
          })}
        </Box>
      </Box>

      {/* Design & Purity */}
      <Typography
        variant="subtitle1"
        sx={{
          fontWeight: "bold",
          mt: 2,
          textAlign: "left",
          color: (theme) =>
            theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
        }}
      >
        Design & Purity
        {(selectedDesign || selectedPurity) && (
          <span style={{ color: "red", marginLeft: 4, fontSize: 20 }}>*</span>
        )}
      </Typography>

      <Box
        sx={{
          mt: 0.5,
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          flexWrap: "nowrap",
          gap: 1,
          alignItems: "center",
        }}
      >
        <Select
          fullWidth
          size="small"
          displayEmpty
          value={selectedDesign}
          onChange={(e) => setSelectedDesign(e.target.value)}
          sx={{
            minWidth: 120,
            maxWidth: "100%",
          }}
          MenuProps={{
            PaperProps: {
              sx: {
                maxWidth: "100%",
              },
            },
          }}
        >
          <MenuItem value="">Select Designs</MenuItem>
          {designs?.map((item) => (
            <MenuItem
              key={item.id}
              value={item.id}
              sx={{
                display: "block",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                maxWidth: "100%",
              }}
              title={item.name}
            >
              {item.name}
            </MenuItem>
          ))}
        </Select>

        <Select
          fullWidth
          size="small"
          displayEmpty
          value={selectedPurity}
          onChange={(e) => setSelectedPurity(e.target.value)}
        >
          <MenuItem value="">Purity</MenuItem>
          {stockItems?.purity?.map((purity) => (
            <MenuItem key={purity.id} value={purity.id}>
              {purity.name}
            </MenuItem>
          ))}
        </Select>
      </Box>

      {/* Brand & Floor */}
      {stockItems?.brands?.success === 1 ? (
        <>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: "bold",
              mt: 2,
              textAlign: "left",
              color: (theme) =>
                theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
            }}
          >
            Brand & Floor
            {(selectedBrand || selectedFloor) && (
              <span style={{ color: "red", marginLeft: 4, fontSize: 20 }}>
                *
              </span>
            )}
          </Typography>
          <Box
            sx={{
              mt: 0.5,
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
              flexWrap: "nowrap",
              gap: 1,
              alignItems: "center",
            }}
          >
            <Select
              fullWidth
              size="small"
              displayEmpty
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              sx={{
                minWidth: 120,
                maxWidth: "100%",
              }}
              MenuProps={{
                PaperProps: {
                  sx: {
                    maxWidth: "100%",
                  },
                },
              }}
            >
              <MenuItem value="">Select Brand</MenuItem>
              {stockItems?.brands?.message?.map((brand) => (
                <MenuItem
                  key={brand.brand_id}
                  value={brand.brand_name}
                  sx={{
                    display: "block",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    maxWidth: "100%",
                  }}
                  title={brand.brand_name}
                >
                  {brand.brand_name}
                </MenuItem>
              ))}
            </Select>

            <Select
              fullWidth
              size="small"
              displayEmpty
              value={selectedFloor}
              onChange={(e) => setSelectedFloor(e.target.value)}
              sx={{
                minWidth: 120,
                maxWidth: "100%",
              }}
              MenuProps={{
                PaperProps: {
                  sx: {
                    maxWidth: "100%",
                  },
                },
              }}
            >
              <MenuItem value="">Floor</MenuItem>
              {stockItems?.floors?.map((floor) => (
                <MenuItem
                  key={floor.id}
                  value={floor.id}
                  sx={{
                    display: "block",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    maxWidth: "100%",
                  }}
                  title={floor.name}
                >
                  {floor.name}
                </MenuItem>
              ))}
            </Select>
          </Box>
        </>
      ) : (
        <>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: "bold",
              mt: 2,
              textAlign: "left",
              color: (theme) =>
                theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
            }}
          >
            Floor
            {selectedFloor && (
              <span style={{ color: "red", marginLeft: 4, fontSize: 20 }}>
                *
              </span>
            )}
          </Typography>
          <Select
            fullWidth
            size="small"
            displayEmpty
            value={selectedFloor}
            onChange={(e) => setSelectedFloor(e.target.value)}
            sx={{
              mt: 0.5,
              minWidth: 120,
              maxWidth: "100%",
            }}
            MenuProps={{
              PaperProps: {
                sx: {
                  maxWidth: "100%",
                },
              },
            }}
          >
            <MenuItem value="">Select Floor</MenuItem>
            {stockItems?.floors?.map((floor) => (
              <MenuItem
                key={floor.id}
                value={floor.id}
                sx={{
                  display: "block",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  maxWidth: "100%",
                }}
                title={floor.name}
              >
                {floor.name}
              </MenuItem>
            ))}
          </Select>
        </>
      )}

      {/* Weight Ranges */}
      <Typography
        variant="subtitle1"
        sx={{
          fontWeight: "bold",
          mt: 2,
          textAlign: "left",
          color: (theme) =>
            theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
        }}
      >
        Weight Ranges
        {(wtTo || grossTo) && (
          <span style={{ color: "red", marginLeft: 4, fontSize: 20 }}>*</span>
        )}
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          flexWrap: "nowrap",
          gap: 1,
          alignItems: "center",
          mt: 1,
          width: "100%",
        }}
      >
        <TextField
          label="NetWt From"
          type="number"
          size="small"
          value={wtFrom}
          onChange={(e) => setWtFrom(e.target.value)}
          sx={{ flex: 1, minWidth: 80 }}
        />

        <TextField
          label="NetWt To"
          type="number"
          size="small"
          value={wtTo}
          onChange={(e) => setWtTo(e.target.value)}
          sx={{ flex: 1, minWidth: 80 }}
        />
      </Box>

      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          flexWrap: "nowrap",
          gap: 1,
          alignItems: "center",
          mt: 1,
          width: "100%",
        }}
      >
        <TextField
          label="GrossWt From"
          type="number"
          size="small"
          value={grossFrom}
          onChange={(e) => setGrossFrom(e.target.value)}
          sx={{ flex: 1, minWidth: 80 }}
        />

        <TextField
          label="GrossWt To"
          type="number"
          size="small"
          value={grossTo}
          onChange={(e) => setGrossTo(e.target.value)}
          sx={{ flex: 1, minWidth: 80 }}
        />
      </Box>
{/* MRP / Making Charge Range */}
{mcFilterEnabled && (
  <>
<Typography
  variant="subtitle1"
  sx={{
    fontWeight: "bold",
    mt: 2,
    textAlign: "left",
    color: (theme) =>
      theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
  }}
>
  MRP Range (Piece Cost)
  {(mcFrom || mcTo) && (
    <span style={{ color: "red", marginLeft: 4, fontSize: 20 }}>*</span>
  )}
</Typography>

<Box
  sx={{
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "nowrap",
    gap: 1,
    alignItems: "center",
    mt: 1,
    width: "100%",
  }}
>
  <TextField
    label="MRP From"
    type="number"
    size="small"
    value={mcFrom}
    onChange={(e) => setMcFrom(e.target.value)}
    sx={{ flex: 1, minWidth: 80 }}
  />

  <TextField
    label="MRP To"
    type="number"
    size="small"
    value={mcTo}
    onChange={(e) => setMcTo(e.target.value)}
    sx={{ flex: 1, minWidth: 80 }}
  />
</Box>
</>
)}
      {/* Apply/Clear Filter Buttons */}
      <Box sx={{ display: "flex", justifyContent: "space-between", mt: 3 }}>
        <Button
          variant="contained"
          color="error"
          onClick={onClearFilters}
          sx={{
            minWidth: 100,
            borderRadius: "20px",
            padding: "6px",
            fontSize: "0.8rem",
          }}
        >
          Clear Filter
        </Button>

        <Button
          variant="contained"
          onClick={onApplyFilters}
          sx={{
            minWidth: 100,
            borderRadius: "20px",
            padding: "6px",
            fontSize: "0.8rem",
          }}
        >
          Apply Filters
        </Button>
      </Box>

      {/* Date Range Filters */}
      {selectedFlag !== " " && (
        <Typography
          variant="subtitle1"
          sx={{
            fontWeight: "bold",
            mt: 2,
            textAlign: "left",
            color: (theme) =>
              theme.palette.mode === "light" ? "#020202ff" : "#eaf0ee",
          }}
        >
          Date Ranges
        </Typography>
      )}

      {selectedFlag !== " " && (
        <Box
          sx={{
            border: "1.5px dashed #ccc",
            borderRadius: "12px",
            p: 1,
            mt: 1,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
              flexWrap: "nowrap",
              gap: 1,
              width: "100%",
              mt: 2,
            }}
          >
            <TextField
              label="From Date"
              type="date"
              size="small"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              sx={{ flex: 1, minWidth: 100 }}
              slotProps={{
                inputLabel: { shrink: true },
              }}
            />

            <TextField
              label="To Date"
              type="date"
              size="small"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              sx={{ flex: 1, minWidth: 100 }}
              slotProps={{
                inputLabel: { shrink: true },
              }}
            />
          </Box>

          <Button
            onClick={() => {
              if (selectedFlag === "N") {
                fetchTags(["N", "E", "F"], fromDate, toDate, 1);
              } else {
                fetchTags(selectedFlag, fromDate, toDate, 1);
              }
              onClose();
            }}
            disabled={AllLoading}
            sx={{
              backgroundColor: "#05643f",
              color: "#fff",
              borderRadius: 10,
              alignSelf: "end",
              mt: 1,
              fontSize: "0.8rem",
            }}
          >
            {fromDate === today && toDate === today
              ? "Today image"
              : "Apply Date Filter"}
          </Button>
        </Box>
      )}
    </Drawer>
  );
};

export default FilterDrawer;