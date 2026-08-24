import React, { useEffect, useState, useMemo } from "react";
import erpApi from "../api/erpApi";
import {
  Box,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
  CircularProgress,
  TextField,
  Autocomplete,
} from "@mui/material";
import { FixedSizeList as List } from "react-window";
import CartItem from "../Design/CartItem";
import DesignImagesGrid from "../Design/DesignImagesGrid";
import NoImageDesigns from "../Design/NoImageDesigns";
import { useValidateDesignImages } from "../utils/useValidateDesignImages";
//import { getStorePath } from "../utils/store";
const ItemDesignSelector = ({ onSelect }) => {
  const [itemTypes, setItemTypes] = useState([]);
  const [selectedItem, setSelectedItem] = useState("");
  const [designs, setDesigns] = useState([]);
  const [loadingDesigns, setLoadingDesigns] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedDesign, setSelectedDesign] = useState(null);
const [viewMode, setViewMode] = useState("allDesign"); // "allDesign" | "allImages" | "noImage"

  const selectedItemObj = itemTypes.find((i) => i.id === selectedItem);
  const selectedItemName = selectedItemObj?.name;
  const selectedMetalName = selectedItemObj?.metalname;

  useEffect(() => {
    const fetchItemStockData = async () => {
      try {
        // Migrated from `?action=itemstockdata`. productCatalog.js has no
        // item-type listing endpoint, so this uses the ERP's existing item
        // type master (GET /api/master/item-types) instead. That table has
        // no direct "metal name" field (only Is_Gold/Is_Silver flags), so
        // metalname below is a best-effort derivation, not a real column.
        const res = await erpApi.get("/master/item-types");
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        const items = rows
          .map((row) => ({
            id: row.Type_ID,
            name: row.Type_Name,
            metalname: row.Is_Gold ? "Gold" : row.Is_Silver ? "Silver" : "Other",
          }))
          .filter((item) => item.id && item.name && item.metalname);
        setItemTypes(items);
        if (items.length > 0) setSelectedItem(items[0].id);
      } catch (err) {
        console.error("Error fetching item types", err);
      }
    };

    fetchItemStockData();
  }, []);

  useEffect(() => {
    const fetchDesigns = async () => {
      if (!selectedItem) return;
      setLoadingDesigns(true);
      try {
        // Migrated from `?action=getItemwiseDesign` (FormData itemid) to
        // GET /api/catalog/designs. That endpoint doesn't accept an
        // item-type filter param (and only returns designs that still have
        // unsold stock), so we filter client-side by matching the design's
        // item-type name against the selected item type's name.
        const res = await erpApi.get("/catalog/designs");
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        const filtered = list.filter(
          (d) =>
            (d.Type_Name || "").toLowerCase() ===
            (selectedItemName || "").toLowerCase(),
        );
        const mapped = filtered.map((d) => ({
          id: d.Design_ID,
          name: d.Design_Name,
          code: d.Design_Code,
          itemCount: d.item_count,
          sampleImage: d.sample_image,
        }));
        const sorted = mapped.sort((a, b) =>
          (a.name || "").localeCompare(b.name || ""),
        );
        setDesigns(sorted);
      } catch (err) {
        console.error("Error fetching designs", err);
        setDesigns([]);
      } finally {
        setLoadingDesigns(false);
        // setSearchText("");
        setSelectedDesign(null);
      }
    };

    fetchDesigns();
  }, [selectedItem, selectedItemName]);

  const handleDelete = (id) => {
    setDesigns((prev) => prev.filter((d) => d.id !== id));
  };

  // const filteredDesigns = useMemo(() => {
  //   if (!searchText) return designs;
  //   return designs.filter((d) =>
  //     d.name.toLowerCase().includes(searchText.toLowerCase())
  //   );
  // }, [searchText, designs]);


//   const filteredDesigns = useMemo(() => {
//   if (!searchText) return designs;

//   const text = searchText.toLowerCase();

//   // Split into two groups
//   const byDescription = designs.filter(
//     (d) => d.description && d.description.toLowerCase().includes(text)
//   );

//   const byName = designs.filter(
//     (d) =>
//       (!d.description || !d.description.toLowerCase().includes(text)) && // avoid duplicates
//       d.name?.toLowerCase().includes(text)
//   );

//   // Put description matches first
//   return [...byDescription, ...byName];
// }, [searchText, designs]);

const filteredDesigns = useMemo(() => {
  if (!selectedDesign) return designs;
  return designs.filter((d) => d.id === selectedDesign.id);
}, [selectedDesign, designs]);

  const { notAvailable } = useValidateDesignImages({
  filteredDesigns,
  selectedItem,
  selectedItemName,
  selectedMetalName,
});

//console.log('sdgdddgf',filteredDesigns);

  return (
    <Box 
    // sx={{ pt: "env(safe-area-inset-top)" }}
    >
      <Grid display="grid" container spacing={1}>
        {/* Item Type Dropdown */}
      <Box sx={{ display: "flex", gap: 2 }}>
  {/* ✅ Searchable Dropdown (Item Type) */}
  <Autocomplete
    size="small"
    options={itemTypes}
    getOptionLabel={(option) => option.name}
    value={itemTypes.find((item) => item.id === selectedItem) || null}
    onChange={(e, newValue) => setSelectedItem(newValue ? newValue.id : "")}
    renderInput={(params) => (
      <TextField {...params} label="Item Type" fullWidth />
    )}
     disableClearable
    sx={{ flex: 1 }}
  />

  {/* ✅ Normal Dropdown (View) */}
  <FormControl fullWidth size="small" sx={{ flex: 1 }}>
    <InputLabel>View</InputLabel>
    <Select
      label="View"
      value={viewMode}
      onChange={(e) => setViewMode(e.target.value)}
    >
      <MenuItem value="allDesign">All Design</MenuItem>
      <MenuItem value="allImages">All Images</MenuItem>
      <MenuItem value="noImage">No Image</MenuItem>
    </Select>
  </FormControl>
</Box>

        

        {/* design dropdown with Search Box */}
        <Autocomplete
  size="small"
  options={designs}
  getOptionLabel={(option) =>
    option.description || option.name || ""
  }
  value={selectedDesign}
  onChange={(e, newValue) => setSelectedDesign(newValue)}
  renderInput={(params) => (
    <TextField {...params} label="Search Design" fullWidth />
  )}
  isClearable
  sx={{ flex: 1 }}
/>
      </Grid>

      {/* Render area */}
      <Box mt={3}>
        {loadingDesigns ? (
          <Box display="flex" alignItems="center" justifyContent={'center'}>
            <CircularProgress size={20} sx={{ mr: 1 }} />
            <Typography>Loading designs...</Typography>
          </Box>
        ) : filteredDesigns.length === 0 ? (
          <Typography>No designs found</Typography>
        ) : viewMode === "allDesign" ? (
          <List
            height={800}
            itemCount={filteredDesigns.length}
            itemSize={96}
            width="100%"
          >
            {({ index, style }) => {
              const design = filteredDesigns[index];
              return (
                <div style={style} key={design.id}>
                  <CartItem
                    cart={{
                      itemid: selectedItem,
                      itemname:design.description? design.name: selectedItemName,
                      metalname: selectedMetalName,
                      designid: design.id,
                      designname:design.description || design.name,
                    }}
                    flag={"available"}
                    onRemove={handleDelete}
                    onSelect={onSelect}
                  />
                </div>
              );
            }}
          </List>
        ) : viewMode === "allImages" ? (
          <DesignImagesGrid
            filteredDesigns={filteredDesigns}
            selectedItem={selectedItem}
            selectedItemName={selectedItemName}
            selectedMetalName={selectedMetalName}
          />
        ) :(
        // 👇 render "noImage" list
        <List
          height={800}
          itemCount={notAvailable.length}
          itemSize={100}
          width="100%"
        >
          {({ index, style }) => {
            const [
              itemname,
              designname,
              itemid,
              designid,
              metalname,
            ] = notAvailable[index];
            return (
              <div style={style} key={designid}>
                <CartItem
                  cart={{
                      itemid: itemid,
                      itemname: itemname,
                      metalname: metalname,
                      designid: designid,
                      designname: designname,
                    }}
                    flag={"notAvailable"}
                  onRemove={handleDelete}
                  onSelect={onSelect}

                />
              </div>
            );
          }}
        </List>
        )}
      </Box>
    </Box>
  );

};

export default ItemDesignSelector;
