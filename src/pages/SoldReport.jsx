// src/pages/SoldReport.jsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Grid,
  Button,
  Select,
  MenuItem,
  CircularProgress,
  Typography,
  Box,
  Pagination,
  LinearProgress,
  Skeleton,
  TextField,
  Backdrop,
  IconButton,
  Drawer,
  Stack,
  Dialog,
  InputAdornment,
  Menu,
  InputLabel,
  FormControl,
} from "@mui/material";

import { useAppContext } from "../context/AppContext";
import { useSoldContext } from "../context/SoldContext";
import { fetchTagsInChunks } from "../utils/fetchTagsInChunks";
import FilterAltIcon from "@mui/icons-material/FilterAlt";
import CloseIcon from "@mui/icons-material/Close";
import erpApi from "../api/erpApi";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import FloatingBar from "../components/FloatingBar";
import PdfNameModal from "../components/PdfNameModal";
import SearchIcon from "@mui/icons-material/Search";
import FilterDrawer from "../components/FilterDrawer";
import VirtualizedImageGrid from "../components/VirtualizedImageGrid";
import { useImageSettings } from '../context/AppSettingsContext';
// import VirtualizedSoldImageGrid from "./components/VirtualizedSoldImageGrid";
import { usePDFExporter } from "../components/PDFExporter";
const ITEMS_PER_PAGE = 100;

const SoldReport = () => {
  const { getFlagWiseStock } = useAppContext();
  const {
    soldImages,
    getSoldItemsByDate,
    fetchItemsByTags,
    stockItems,
    loading,
    setSoldImages,
    setMetal,
  } = useSoldContext();
  const [tagnoArray, setTagnoArray] = useState([]);
  const [localLoading, setLocalLoading] = useState(false);
  const [fromDate, setFromDate] = useState(
    () => new Date().toISOString().split("T")[0],
  );
  const [toDate, setToDate] = useState(
    () => new Date().toISOString().split("T")[0],
  );
  const [selectedItemtype, setSelectedItemtype] = useState("");
  const [selectedPurity, setSelectedPurity] = useState("");
  const [filteredItems, setFilteredItems] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [AllLoading, setAllLoading] = useState(false);
  const [selectedFlag, setSelectedFlag] = useState(" ");
  const cancelTokenRef = useRef({ cancelled: false });
  const [wtFrom, setWtFrom] = useState("");
  const [wtTo, setWtTo] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [grossFrom, setGrossFrom] = useState("");
  const [grossTo, setGrossTo] = useState("");
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMsg, setSnackbarMsg] = useState("");
  const [snackbarColor, setSnackbarColor] = useState("success");
  const [sortOption, setSortOption] = useState(""); // "", "tagno", "gross", "netwt"
  const [designs, setDesigns] = useState([]);
  const [selectedDesign, setSelectedDesign] = useState("");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMap, setSelectedMap] = useState({}); // { tagno: item }
  const [actionBarOpen, setActionBarOpen] = useState(false);
  const today = new Date().toISOString().split("T")[0];
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedFloor, setSelectedFloor] = useState("");
  const [applyFilterTrigger, setApplyFilterTrigger] = useState(0);
  const [selectedMetal, setSelectedMetal] = useState("");
  const { settings } = useImageSettings();
  // ADD THESE TWO:
const [mcFrom, setMcFrom] = useState("");
const [mcTo, setMcTo] = useState("");
  // ✅ ADD THIS - Replace deleted states with hook
  const {
    exporting,
    setExporting,
    exportProgress,
    setExportProgress,
    pdfBlob,
    setPdfBlob,
    showPdfModal,
    setShowPdfModal,
    handleExportPDF,
    handleExportPDFwithData,
    handleSavePDF,
    handleSharePDF,
  } = usePDFExporter();
  // Add this with your other useRef declarations at the top of the component
  const itemTypeRefs = useRef({});
  // --- put this inside your component ---
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  const handleOpenMenu = (event) => setAnchorEl(event.currentTarget);
  const handleCloseMenu = () => setAnchorEl(null);

  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchTags, setSearchTags] = useState([]); // Array of tag numbers to search
  // console.log("sotck item",stockItems);

  // Reset data when page change
  useEffect(() => {
    setCurrentPage(1); // ✅ Reset page to 1
  }, [
    selectedItemtype,
    sortOption,
    applyFilterTrigger,
    selectedMetal,
    searchTags,
  ]);

  // All filters and sorting  functions
  useEffect(() => {
    let result = soldImages;
    // 🔍 Tag number search filter (FIRST PRIORITY)
    if (searchTags.length > 0) {
      result = result.filter((item) => {
        const itemTag = String(item.tagno).toUpperCase().trim();
        return searchTags.some((searchTag) => itemTag.startsWith(searchTag));
      });
    }
    //  Metal filter
    if (selectedMetal) {
      result = result.filter(
        (item) => item.metal_name?.toString() === selectedMetal,
      );
    }
    // item type filter
    if (selectedItemtype) {
      result = result.filter(
        (item) => item.itemtype?.toString() === selectedItemtype,
      );
    }
    //purity filter
    if (selectedPurity) {
      result = result.filter(
        (item) => item.purity?.toString() === selectedPurity,
      );
    }

    // Design filter
    if (selectedDesign) {
      result = result.filter(
        (item) => item.design_id?.toString() == selectedDesign,
      );
    }
    // 🔥 NEW: Brand filter
    if (selectedBrand) {
      result = result.filter(
        (item) => item.brand_name?.toString() === selectedBrand,
      );
    }

    // 🔥 NEW: Floor filter
    if (selectedFloor) {
      result = result.filter(
        (item) => item.floor?.toString() === selectedFloor,
      );
    }
    //console.log("design",selectedDesign);

    const from = parseFloat(wtFrom);
    const to = parseFloat(wtTo);

    if (!isNaN(from) && !isNaN(to)) {
      result = result.filter((item) => {
        const wt = parseFloat(item.netwt_new);
        return !isNaN(wt) && wt >= from && wt <= to;
      });
    }

    // 🔥 Gross Wt filter
    const fromGross = parseFloat(grossFrom);
    const toGross = parseFloat(grossTo);
    if (!isNaN(fromGross) && !isNaN(toGross)) {
      result = result.filter((item) => {
        const gross = parseFloat(item.gross_orig);
        return !isNaN(gross) && gross >= fromGross && gross <= toGross;
      });
    }

// 🔥 MRP (Making Charge) filter - only when mc_filter enabled
if (settings.mc_filter) {
  const fromMc = parseFloat(mcFrom);
  const toMc = parseFloat(mcTo);
  if (!isNaN(fromMc) && !isNaN(toMc)) {
    result = result.filter((item) => {
      if (item.mctype !== "PIECE COST") return true;
      const mc = parseFloat(item.makingcharge);
      return !isNaN(mc) && mc >= fromMc && mc <= toMc;
    });
  }
}

    // sorting
    if (sortOption) {
      const firstTag = result[0]?.tagno;
      const isNumericTagno = /^\d+$/.test(firstTag);

      result = [...result].sort((a, b) => {
        if (sortOption === "tagno") {
          if (isNumericTagno) {
            return parseInt(a.tagno, 10) - parseInt(b.tagno, 10);
          }
          return 0; // keep order if alphanumeric
        } else if (sortOption === "gross") {
          return (a.gross_orig || 0) - (b.gross_orig || 0);
        } else if (sortOption === "netwt") {
          return (a.netwt_new || 0) - (b.netwt_new || 0);
        } else if (sortOption === "mrp") {
  return (parseFloat(a.makingcharge) || 0) - (parseFloat(b.makingcharge) || 0);
}
        return 0;
      });
    }

    //console.log("result",result);
    setFilteredItems(result);
  }, [
    soldImages,
    selectedItemtype,
    sortOption,
    applyFilterTrigger,
    selectedMetal,
    searchTags,
  ]);

  // Debounced search effect
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim()) {
        // Split by comma, semicolon, space, or newline and clean up
        const tags = searchInput
          .split(/[,;\s\n]+/)
          .map((tag) => tag.trim().toUpperCase())
          .filter((tag) => tag.length > 0);

        setSearchTags(tags);
      } else {
        setSearchTags([]);
      }
    }, 1500); // 500ms debounce (5ms is too fast, consider 300-500ms)

    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleClearFilters = () => {
    //setSelectedMetal("");
    setSelectedItemtype("");
    setSortOption("");
    setSelectedPurity(""); // ✅ Reset purity
    setSelectedBrand(""); // 🔥 NEW
    setSelectedFloor("");
    setWtFrom("");
    setWtTo("");
    setGrossFrom("");
    setGrossTo("");
    setSearchInput(""); // 🔍 NEW: Clear search
    setSearchTags([]); // 🔍 NEW: Clear search tags
    setSearchExpanded(false); // 🔍 NEW: Collapse search
    setSelectedDesign("");
    setFilteredItems(soldImages);
    setDrawerOpen(false); // Close drawer
    // 🔥 Trigger filtering to show all items
    setMcFrom("");
setMcTo("");
    setApplyFilterTrigger((prev) => prev + 1);
  };

  //console.log('filter item',filteredItems);

  const totalPages = Math.ceil(filteredItems.length / ITEMS_PER_PAGE);
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );
  const handleApplyFilters = () => {
    // 🔥 Trigger the filtering useEffect
    setApplyFilterTrigger((prev) => prev + 1);

    // Close drawer
    setDrawerOpen(false);
  };

  // --- NEW: toggle perticular item select helper*************************************************************************

  const [selectionOrder, setSelectionOrder] = useState([]);

  const toggleSelect = (item) => {
    const key = String(item.tagno); // normalize tagno (numeric, alpha, or mixed)
    setSelectedMap((prev) => {
      const next = { ...prev };
      const exists = !!next[key];

      if (exists) {
        delete next[key];
        setSelectionOrder((prevOrder) => prevOrder.filter((id) => id !== key));
      } else {
        next[key] = item;
        setSelectionOrder((prevOrder) => [...prevOrder, key]);
      }

      return next;
    });
  };

  const handleSelectedPdf = () => {
    if (!selectionOrder.length) {
      setSnackbarMsg("No items selected");
      setSnackbarColor("warning");
      setSnackbarOpen(true);
      return;
    }

    const payload = selectionOrder.map((key) => {
      const it = selectedMap[key];
      return {
        tagno: it.tagno,
        cleanUrl: it.blobUrl,
        gross_wt: it.gross_orig,
        Netwt: it.netwt_new,
        designname: it.designName,
        itemname: it.itemtype_name,
        purity: it.purity,
        making_charge:it.makingcharge,
        purity_name: it.purity_name,
        page: 0,
      };
    });

    // console.log("PDF Export Data:", payload);

    // ✅ NEW CALL - Pass additional parameters
    handleExportPDF(payload, currentPage, paginatedItems, sortOption);

    setActionBarOpen(false);
    setSelectionMode(false);
    setSelectedMap({});
    setSelectionOrder([]);
  };

  // design dropdown data*******************************************

  const handleSelectedPdf2 = () => {
    if (!selectionOrder.length) {
      setSnackbarMsg("No items selected");
      setSnackbarColor("warning");
      setSnackbarOpen(true);
      return;
    }

    const payload = selectionOrder.map((key) => {
      const it = selectedMap[key];
      return {
        tagno: it.tagno,
        cleanUrl: it.blobUrl,
        gross_wt: it.gross_orig,
        Netwt: it.netwt_new,
        designname: it.designName,
        itemname: it.itemtype_name,
        purity: it.purity,
        mc_type:it.mctype,
        making_charge:it.makingcharge,
        purity_name: it.purity_name,
        page: 0,
      };
    });
    // console.log(payload, "khkjh", selectionOrder);

    // ✅ NEW CALL - Pass additional parameters
    handleExportPDFwithData(payload, paginatedItems, sortOption);

    setActionBarOpen(false);
    setSelectionMode(false);
    setSelectedMap({});
    setSelectionOrder([]);
  };

  useEffect(() => {
    const fetchDesigns = async () => {
      if (!selectedItemtype) {
        setSelectedDesign("");
        setDesigns([]);
        return;
      }
      //setLoadingDesigns(true);
      setSelectedDesign("");
      try {
        // Migrated from `?action=getItemwiseDesign` (FormData itemid) to
        // GET /api/catalog/designs. NOTE: the new endpoint (unlike the old
        // PHP action) does not accept an item-type filter and only returns
        // designs that still have unsold stock — so this now lists all such
        // designs rather than just the ones for `selectedItemtype`.
        const res = await erpApi.get("/catalog/designs");
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        const mapped = list.map((d) => ({
          id: d.Design_ID,
          name: d.Design_Name,
          code: d.Design_Code,
          itemTypeName: d.Type_Name,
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
        //setLoadingDesigns(false);
        //setSearchText("");
      }
    };

    fetchDesigns();
  }, [selectedItemtype]);

  const stripTimestamp = (url) => {
    if (!url) return url;
    return url.replace(/([?&])t=\d+(&|$)/, "$1").replace(/[?&]$/, "");
  };

  const fetchTags = async (
    flag,
    fromDate = "",
    toDate = "",
    isDatewise = 0,
  ) => {
    setAllLoading(true);
    setTagnoArray([]);
    try {
      cancelTokenRef.current.cancelled = true;

      if (Array.isArray(flag)) {
        // Handle multiple flags (N, E, F) for CURRENT STOCK
        let allTags = [];
        for (const singleFlag of flag) {
          const tags = await getFlagWiseStock(
            singleFlag,
            fromDate,
            toDate,
            isDatewise,
          );
          allTags = [...allTags, ...tags];
        }
        setTagnoArray(allTags);
        if (isDatewise) {
          handleAllSoldItems(allTags);
        }
      } else {
        // Handle single flag as before
        const tags = await getFlagWiseStock(flag, fromDate, toDate, isDatewise);
        setTagnoArray(tags);
        if (isDatewise) {
          handleAllSoldItems(tags);
        }
      }
    } catch (error) {
      console.error("Error fetching tags:", error);
    } finally {
      setAllLoading(false);
    }
  };

  const handleAllSoldItems = async (tags = tagnoArray) => {
    //console.log(tags);
    cancelTokenRef.current.cancelled = true;
    if (tags.length > 0) {
      cancelTokenRef.current.cancelled = true;
      setSoldImages([]);
      setFilteredItems([]);
      // Reset for new runx
      cancelTokenRef.current = { cancelled: false };

      setLocalLoading(true);

      await fetchTagsInChunks(
        tags,
        fetchItemsByTags,
        setLocalLoading,
        setAllLoading,
        cancelTokenRef,
      );
    }
  };

  // ✅ Rebuild only when page changes

  useEffect(() => {
    return () => {
      cancelTokenRef.current.cancelled = true;
      setSoldImages([]);
      setFilteredItems([]);
    };
  }, []);
  //console.log(paginatedItems);
  // Add this useEffect after your other useEffect hooks
  useEffect(() => {
    if (drawerOpen && selectedItemtype) {
      // Small delay to ensure drawer is fully rendered
      setTimeout(() => scrollToItemType(selectedItemtype), 150);
    }
  }, [drawerOpen, selectedItemtype]);
  // Auto-scroll function for item type in drawer
  const scrollToItemType = (itemId) => {
    if (itemTypeRefs.current[itemId]) {
      itemTypeRefs.current[itemId].scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center", // This centers the item horizontally
      });
    }
  };

  return (
    <Box
      mt={1}
      // sx={{ pt: "env(safe-area-inset-top)", }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          mb: "10px",
          flexWrap: "nowrap",
          width: "100%",
        }}
      >
        {stockItems?.metals?.length > 1 && (
          <FormControl size="small" sx={{ flex: 1, minWidth: 60 }}>
            <InputLabel id="metal-select-label">Metal</InputLabel>
            <Select
              labelId="metal-select-label"
              value={selectedMetal} // ✅ Keep as selectedMetal
              label="Metal"
              onChange={(e) => {
                const selectedName = e.target.value;
                setSelectedMetal(selectedName); // Store name

                // Find the metal object by name to get the ID
                const selectedMetalObj = stockItems?.metals?.find(
                  (m) => m.name === selectedName,
                );
                setMetal(selectedMetalObj?.id || null); // ✅ Store ID

                //console.log('Selected Name:', selectedName);
                //console.log('Selected ID:', selectedMetalObj?.id);
              }}
            >
              <MenuItem value="">
                <em>Metal</em>
              </MenuItem>
              {stockItems?.metals?.map((metal) => (
                <MenuItem key={metal.id} value={metal.name}>
                  {" "}
                  {/* value is name */}
                  {metal.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        {/* Selector */}

        <Select
          size="small"
          value={selectedFlag}
          onChange={async (e) => {
            const value = e.target.value;
            if (value === selectedFlag) return;

            cancelTokenRef.current.cancelled = true;
            setSelectedFlag(value);
            setSoldImages([]);
            setFilteredItems([]);
            setWtFrom("");
            setWtTo("");
            // Handle multiple flags for CURRENT STOCK
            if (value === "N") {
              await fetchTags(["N", "E", "F"]);
            } else {
              await fetchTags(value);
            }
          }}
          sx={{
            flex: 1,
            minWidth: 80,
          }}
        >
          <MenuItem value=" ">SELECT STOCK</MenuItem>
          <MenuItem value="N">
            <strong>CURRENT STOCK IMAGES</strong>
          </MenuItem>
          <MenuItem value="S">
            <strong>SOLD STOCK IMAGES</strong>
          </MenuItem>
          <MenuItem value="D">
            <strong>DELETED STOCK IMAGES</strong>
          </MenuItem>
        </Select>
        <Select
          size="small"
          value={sortOption}
          onChange={(e) => setSortOption(e.target.value)}
          displayEmpty
          sx={{ minWidth: 60 }}
        >
          <MenuItem value="">Sort By</MenuItem>
          <MenuItem value="tagno">Tag No</MenuItem>
          <MenuItem value="gross">Gross Wt</MenuItem>
          <MenuItem value="netwt">Net Wt</MenuItem>
          {settings.pdfmrp && (
  <MenuItem value="mrp">MRP/PC COST</MenuItem>
)}
        </Select>
        {/* View Button */}
        <Button
          variant="outlined"
          onClick={() => handleAllSoldItems()}
          disabled={AllLoading}
          sx={{
            flexShrink: 0,
            fontSize: "0.75rem",
            minWidth: 65,
            padding: "6px 8px",
          }}
        >
          View
        </Button>

        {/* --- Center Popup Dialog --- */}
        <Dialog
          open={open}
          onClose={handleCloseMenu}
          PaperProps={{
            sx: {
              borderRadius: 3,
              padding: 3,
              minWidth: 260,
              textAlign: "center",
            },
          }}
        >
          <Typography variant="h6" sx={{ mb: 2, fontSize: "1.3rem" }}>
            Select Template
          </Typography>

          {/* Button 1 */}
          <Button
            onClick={() => {
              handleCloseMenu();
              handleExportPDFwithData(null, paginatedItems, sortOption); // ✅ NEW CALL
            }}
            fullWidth
            sx={{
              mb: 1.5,
              padding: "10px 14px",
              borderRadius: 2,
              bgcolor: "rgba(0, 128, 0, 0.15)", // light green
              "&:hover": { bgcolor: "rgba(6, 72, 6, 0.3)" },
              display: "flex",
              gap: 1,
              justifyContent: "center",
              fontWeight: "bold",
            }}
          >
            <PictureAsPdfIcon color="error" /> Single View ImagePDF
          </Button>

          {/* Button 2 */}
          <Button
            onClick={() => {
              handleCloseMenu();
              handleExportPDF(null, currentPage, paginatedItems, sortOption); // ✅ NEW CALL
            }}
            fullWidth
            sx={{
              padding: "10px 14px",
              borderRadius: 2,
              bgcolor: "rgba(0, 128, 0, 0.15)", // light green
              "&:hover": { bgcolor: "rgba(0, 128, 0, 0.30)" },
              display: "flex",
              gap: 1,
              justifyContent: "center",
              fontWeight: "bold",
            }}
          >
            <PictureAsPdfIcon color="error" /> Grid View ImagePDF
          </Button>
        </Dialog>
      </Box>

      {/* SEARCH + FILTER ICON */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: 1,
          width: "100%",
          mb: 1,
        }}
      >
        {/* ITEM TYPE SELECTOR */}
        <Select
          fullWidth
          size="small"
          displayEmpty
          value={selectedItemtype}
          onChange={(e) => setSelectedItemtype(e.target.value)}
          sx={{
            minWidth: 100, // optional (just to keep it usable)
            maxWidth: "100%",
          }}
          MenuProps={{
            PaperProps: {
              sx: {
                maxWidth: "100%", // dropdown won’t exceed parent width
              },
            },
          }}
        >
          <MenuItem value="">Item Types</MenuItem>
          {stockItems?.items?.map((item) => (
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
              title={item.name} // shows full name on hover
            >
              {item.name}
            </MenuItem>
          ))}
        </Select>

        <Button
          variant="outlined"
          onClick={(event) => {
            if (selectionMode) {
              setActionBarOpen((prev) => !prev);
            } else {
              handleOpenMenu(event);
            }
          }}
          disabled={!filteredItems.length || exporting}
          sx={{
            flexShrink: 0,
            fontSize: "0.75rem",
            minWidth: 65,
            padding: "6px 8px",
          }}
        >
          <PictureAsPdfIcon
            color={filteredItems.length > 0 ? "error" : "inherit"}
          />
          PDF
        </Button>

        {/* Search Icon Button - Always visible */}
        <IconButton
          onClick={() => setSearchExpanded(!searchExpanded)}
          sx={{
            color: searchTags.length > 0 ? "#05643f" : "inherit",
            backgroundColor:
              searchTags.length > 0 ? "rgba(5, 100, 63, 0.1)" : "transparent",
            transition: "all 0.3s ease",
            flexShrink: 0,
            "&:hover": {
              backgroundColor:
                searchTags.length > 0
                  ? "rgba(5, 100, 63, 0.2)"
                  : "rgba(0, 0, 0, 0.04)",
            },
          }}
        >
          <SearchIcon />
        </IconButton>

        <IconButton
          onClick={() => setDrawerOpen(true)}
          sx={{
            //backgroundColor: "#05643f",
            color: "#05643f",
            //borderRadius: 2,
            height: "40px",
            width: "40px",
            flexShrink: 0,
          }}
        >
          <FilterAltIcon sx={{ fontSize: 40 }} />
        </IconButton>

        <Typography
          variant="body2"
          sx={{
            fontSize: 16,
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexShrink: 0,
            whiteSpace: "nowrap",
          }}
        >
          <strong>{filteredItems.length}</strong>
          {AllLoading && (
            <CircularProgress size={16} thickness={5} color="inherit" />
          )}
        </Typography>
      </Box>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          gap: 1,
        }}
      >
        {/* Search Input Box - Slides down from top when expanded */}
        {searchExpanded && (
          <TextField
            size="small"
            placeholder="Enter tag numbers (comma or Space separated)"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onBlur={() => {
              // Collapse only if empty
              if (!searchInput.trim()) {
                setSearchExpanded(false);
              }
            }}
            autoFocus
            fullWidth
            sx={{
              animation: "slideDown 0.4s ease-out",
              "@keyframes slideDown": {
                "0%": {
                  opacity: 0,
                  transform: "translateY(-20px)",
                  maxHeight: 0,
                },
                "100%": {
                  opacity: 1,
                  transform: "translateY(0)",
                  maxHeight: "60px",
                },
              },
              "& .MuiOutlinedInput-root": {
                borderRadius: "20px",
                backgroundColor: "rgba(5, 100, 63, 0.05)",
              },
            }}
            InputProps={{
              endAdornment: searchInput && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => {
                      setSearchInput("");
                      setSearchTags([]);
                      setSearchExpanded(false);
                    }}
                    sx={{
                      "&:hover": {
                        backgroundColor: "rgba(229, 23, 37, 0.1)",
                      },
                    }}
                  >
                    <CloseIcon fontSize="small" sx={{ color: "#e51725" }} />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        )}
      </Box>

      {/* Around line 985-990, after the search box */}
      <FilterDrawer
        // Drawer control
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        // Filter states
        selectedMetal={selectedMetal}
        setSelectedMetal={setSelectedMetal}
        selectedItemtype={selectedItemtype}
        setSelectedItemtype={setSelectedItemtype}
        selectedPurity={selectedPurity}
        setSelectedPurity={setSelectedPurity}
        selectedDesign={selectedDesign}
        setSelectedDesign={setSelectedDesign}
        selectedBrand={selectedBrand}
        setSelectedBrand={setSelectedBrand}
        selectedFloor={selectedFloor}
        setSelectedFloor={setSelectedFloor}
        wtFrom={wtFrom}
        setWtFrom={setWtFrom}
        wtTo={wtTo}
        setWtTo={setWtTo}
        grossFrom={grossFrom}
        setGrossFrom={setGrossFrom}
        grossTo={grossTo}
        setGrossTo={setGrossTo}
        mcFrom={mcFrom}
setMcFrom={setMcFrom}
mcTo={mcTo}
setMcTo={setMcTo}
mcFilterEnabled={settings.mc_filter} 
        fromDate={fromDate}
        setFromDate={setFromDate}
        toDate={toDate}
        setToDate={setToDate}
        searchInput={searchInput}
        setSearchInput={setSearchInput}
        searchExpanded={searchExpanded}
        setSearchExpanded={setSearchExpanded}
        setSearchTags={setSearchTags}
        // Stock items data
        stockItems={stockItems}
        // Other states
        selectedFlag={selectedFlag}
        fetchTags={fetchTags}
        AllLoading={AllLoading}
        selectionMode={selectionMode}
        setSelectionMode={setSelectionMode}
        actionBarOpen={actionBarOpen}
        setActionBarOpen={setActionBarOpen}
        filteredItems={filteredItems}
        // Callbacks
        onApplyFilters={handleApplyFilters}
        onClearFilters={handleClearFilters}
        setMetal={setMetal}
      />

      {exporting && (
        <Box my={2}>
          <Typography variant="body2">
            Exporting PDF: {exportProgress}%
          </Typography>
          <LinearProgress variant="determinate" value={exportProgress} />
        </Box>
      )}
      {/* Top action bar for selection mode***************************************************** */}
      {/* {actionBarOpen && (
        <FloatingBar
          top={60}
          sx={{
            display: "flex",
            gap: 1,
            background: (theme) => theme.palette.background.paper,
            boxShadow: 3,
            borderRadius: 2,
            px: 2,
            py: 1,
            width: "98%",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Typography variant="body2" sx={{ mr: 1 }}>
            <strong style={{ fontSize: 24 }}>
              {Object.keys(selectedMap).length}
            </strong>
          </Typography>

        

          <Button
            variant="contained"
            color="error"
            onClick={handleSelectedPdf2}
          >
            <PictureAsPdfIcon fontSize="50" /> Single
          </Button>
          <Button variant="contained" color="error" onClick={handleSelectedPdf}>
            <PictureAsPdfIcon fontSize="50" /> Grid
          </Button>

          <Button
            onClick={() => {
              setActionBarOpen(false);
              setSelectionMode(false);
              setSelectedMap({});
            }}
            sx={{
              minWidth: 0,
              paddingRight: 1,
              py: 0.5, // reduce padding
            }}
          >
            <CloseIcon
              sx={{ color: "red", fontWeight: "bold", fontSize: "30px" }}
            />
          </Button>
        </FloatingBar>
      )} */}

      <Dialog
        open={actionBarOpen}
        onClose={() => {
          setActionBarOpen(false);
          setSelectionMode(false);
          setSelectedMap({});
        }}
        PaperProps={{
          sx: {
            borderRadius: 3,
            padding: 3,
            minWidth: 260,
            textAlign: "center",
          },
        }}
      >
        <Typography variant="h6" sx={{ mb: 2, fontSize: "1.3rem" }}>
          Selecte Template
        </Typography>
        <Typography variant="h7" sx={{ mb: 1, fontSize: "1rem" }}>
          Selected Items: {Object.keys(selectedMap).length}
        </Typography>

        {/* Button 1 - Single View */}
        <Button
          onClick={handleSelectedPdf2}
          fullWidth
          sx={{
            mb: 1.5,
            padding: "10px 14px",
            borderRadius: 2,
            bgcolor: "rgba(0, 128, 0, 0.15)", // light green
            "&:hover": { bgcolor: "rgba(6, 72, 6, 0.3)" },
            display: "flex",
            gap: 1,
            justifyContent: "center",
            fontWeight: "bold",
          }}
        >
          <PictureAsPdfIcon color="error" /> Single View ImagePDF
        </Button>

        {/* Button 2 - Grid View */}
        <Button
          onClick={handleSelectedPdf}
          fullWidth
          sx={{
            padding: "10px 14px",
            borderRadius: 2,
            bgcolor: "rgba(0, 128, 0, 0.15)", // light green
            "&:hover": { bgcolor: "rgba(0, 128, 0, 0.30)" },
            display: "flex",
            gap: 1,
            justifyContent: "center",
            fontWeight: "bold",
          }}
        >
          <PictureAsPdfIcon color="error" /> Grid View ImagePDF
        </Button>
      </Dialog>

      {/* ************************************************************************************ */}
      <Backdrop open={loading || localLoading} sx={{ zIndex: 9999 }}>
        <CircularProgress color="inherit" />
      </Backdrop>

      {!loading && (
        <Box>
          <VirtualizedImageGrid
            items={paginatedItems}
            currentPage={currentPage}
            selectionMode={selectionMode}
            selectedMap={selectedMap}
            onToggleSelect={toggleSelect}
          />
        </Box>
      )}

      {totalPages > 0 && (
        <Box mt={2} display="flex" justifyContent="center">
          <Pagination
            count={totalPages}
            page={currentPage}
            onChange={(e, value) => setCurrentPage(value)}
            shape="circular"
            disabled={loading}
          />
        </Box>
      )}

      <PdfNameModal
        visible={showPdfModal}
        defaultName={`StockImagePDF_${Date.now()}.pdf`}
        //defaultName={`ImagePDF_${Date.now()}.pdf`}
        onClose={() => {
          setShowPdfModal(false);
          setExporting(false);
          setExportProgress(0);
        }}
        onSave={handleSavePDF}
        onShare={handleSharePDF}
      />
    </Box>
  );
};

export default SoldReport;
