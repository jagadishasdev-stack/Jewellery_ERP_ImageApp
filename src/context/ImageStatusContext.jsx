import React, { createContext, useContext, useState } from "react";
import erpApi from "../api/erpApi";

const ImageStatusContext = createContext();

// ─── Look up one ornament by "tag number" ──────────────────────────────────
// See QuotationContext.js for the same helper + full rationale.
async function lookupItemByTag(tag) {
  const trimmed = String(tag).trim();
  try {
    let res = await erpApi.get('/catalog/search', { params: { barcode: trimmed } });
    let items = res.data?.data?.items || [];
    if (!items.length) {
      res = await erpApi.get('/catalog/search', { params: { tag: trimmed } });
      items = res.data?.data?.items || [];
    }
    return items[0] || null;
  } catch (err) {
    console.error(`lookupItemByTag(${trimmed}) failed:`, err.message);
    return null;
  }
}

export const ImageStatusProvider = ({ children }) => {
  const [items, setItems] = useState([]);
// Add new state for master data
const [masterData, setMasterData] = useState(null);

// Migrated from ?action=getAllMasterData → the ERP has no single bundled
// "all master data" endpoint; item types + purities are fetched separately
// and combined into the old {items, purity} shape.
// GAP: the old "metal type" grouping (masterData.items filtered by metal in
// getFilteredItemTypes below) has no ERP equivalent — tbl_item_type_master
// carries no metal-type column — so that filter is now a no-op.
const fetchMasterData = async () => {
  try {
    const [typesRes, purityRes] = await Promise.all([
      erpApi.get('/master/item-types'),
      erpApi.get('/master/purities'),
    ]);
    const data = {
      items: (typesRes.data?.data || []).map(t => ({ id: t.Type_ID, name: t.Type_Name, metaltype: null, ...t })),
      purity: (purityRes.data?.data || []).map(p => ({ id: p.Purity_ID, name: p.Purity_Code, ...p })),
    };
    setMasterData(data);
    return data;
  } catch (err) {
    console.error("Error fetching master data:", err);
  }
  return null;
};
 //console.log('data',masterData);
// Migrated from ?action=getItemwiseDesign (server-side itemid filter) →
// GET /api/master/designs returns ALL designs joined with their item type,
// filtered client-side here by Type_ID since the ERP route has no itemid
// query param.
const fetchDesigns = async (itemtypeId) => {
  if (!itemtypeId) return [];

  try {
    const res = await erpApi.get('/master/designs');
    const all = res.data?.data || [];
    const ids = (Array.isArray(itemtypeId) ? itemtypeId : [itemtypeId]).map(String);
    return all
      .filter(d => ids.includes(String(d.Type_ID)))
      .map(d => ({ id: d.Design_ID, name: d.Design_Name, ...d }))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  } catch (err) {
    console.error("Error fetching designs:", err);
  }
  return [];
};

// Add function to get filtered item types
// GAP: selectedMetal filtering is a no-op now — see fetchMasterData() note
// above; there's no metal-type column to filter on, so the full item list
// is always returned regardless of selectedMetal.
const getFilteredItemTypes = (selectedMetal) => {
  if (!masterData || !masterData.items) return [];
  return masterData.items;
};

//console.log(masterData);


// Migrated from ?action=getRFIDDataalpha_new (batch lookup) — each tag is
// now resolved individually via lookupItemByTag(). Legacy field names are
// preserved on the mapped rows since ImageStatusChecker.jsx (out of scope)
// still reads them by those names.
// GAP: floor filtering has no equivalent — tbl_ornament_master carries no
// floor column — so filters.floor never matches anything; metal filtering
// is likewise unsupported (see notes above) and metalid/metal always come
// back null.
const addItemsByTags = async (allTags, cancelTokenRef, filters = {}) => {
  let results = [];

  try {
    const lookups = await Promise.all(allTags.map(async (tag) => {
      const item = await lookupItemByTag(tag);
      return { tag, item };
    }));

    if (cancelTokenRef?.current?.cancelled) return [];

    let processed = lookups
      .filter(({ item }) => item?.Product_Image_URL && item?.Gross_Weight)
      .map(({ tag, item }) => ({
        itemname: item.Type_Name || "",
        designname: item.Design_Name || '',
        designid: item.Design_ID,
        bloburl: item.Product_Image_URL,
        isimage: true,
        itemid: item.Type_ID || 0,
        tagno: tag,
        tagno_alpha: item.Article_Number || item.RFID_Tag || tag,
        grosswt: item.Gross_Weight,
        netwt: item.Net_Gold_Weight,
        metal: null,     // no metal-type master in ERP schema
        metalid: null,
        floor: null,      // no floor master in ERP schema
      }));

      // Apply filters
      let filtered = processed;

      // Filter by metal — no-op (no metal-type data available, see GAP above)
      if (filters.metal) {
        filtered = filtered.filter(
          item => String(item.metalid) === String(filters.metal)
        );
      }

      // Filter by item type
      if (filters.itemtype) {
        filtered = filtered.filter(
          item => String(item.itemid) === String(filters.itemtype)
        );
      }

      // Filter by design
      if (filters.design) {
        filtered = filtered.filter(
          item => String(item.designid) === String(filters.design)
        );
      }

// Filter by floor — no-op (no floor data available, see GAP above)
if (filters.floor) {
  filtered = filtered.filter(
    item => String(item.floor) === String(filters.floor)
  );
}
      results = filtered;
      setItems(filtered);
  } catch (err) {
    console.error("Error fetching RFID data:", err);
  }

  return results;
};

  const clearItems = () => {
    setItems([]);
  };


return (
  <ImageStatusContext.Provider
    value={{
      items,
      addItemsByTags,
      clearItems,
      fetchMasterData,
      fetchDesigns,
      getFilteredItemTypes,
      masterData
    }}
  >
    {children}
  </ImageStatusContext.Provider>
);
};

export const useImageStatus = () => useContext(ImageStatusContext);
