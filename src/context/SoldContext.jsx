import { createContext, useContext, useState, useEffect } from "react";
import erpApi from "../api/erpApi";
import { fetchTagsInChunks } from '../utils/fetchTagsInChunks';
const SoldContext = createContext();

// ─── Look up one ornament by "tag number" ──────────────────────────────────
// See QuotationContext.js for the same helper + full rationale: the ERP
// catalog has no batch-by-tag endpoint, so each tag is resolved individually
// via GET /api/catalog/search (exact Article_Number/barcode match, falling
// back to an RFID_Tag match).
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

export const SoldProvider = ({ children }) => {
  const [soldTagnos, setSoldTagnos] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [soldImages, setSoldImages] = useState([]);
  const [loading, setLoading] = useState(false);
const [metal, setMetal] = useState(null); // ✅ No default value
const [brandsData, setBrandsData] = useState(null); // ✅ Store brands separately

// Migrated from ?action=getbrand → GET /api/master/brands.
 const fetchBrandsData = async () => {
  try {
    const res = await erpApi.get('/master/brands');
    const items = res.data?.data || [];

    setBrandsData(items.length
      ? { success: 1, message: items }
      : { success: 0, message: 'No brands available' });
  } catch (err) {
    console.error("Error fetching brands", err);
  }
};


// Migrated from ?action=getAllMasterData → the ERP has no single bundled
// "all master data" endpoint; item types + purities are fetched separately
// from GET /api/master/item-types and GET /api/master/purities and combined
// into the old {items, purity, brands} shape.
//
// GAP: the old selectedMetal filter (items/purity filtered by a "metal type"
// like Gold/Silver) has no ERP equivalent — tbl_item_type_master and
// tbl_purity_master carry no metal-type column — so that filter is now a
// no-op and the full unfiltered lists are always returned.
const fetchItemStockData = async (selectedMetal) => {
  try {
    const [typesRes, purityRes] = await Promise.all([
      erpApi.get('/master/item-types'),
      erpApi.get('/master/purities'),
    ]);

    const allData = {
      items: (typesRes.data?.data || []).map(t => ({ id: t.Type_ID, name: t.Type_Name, ...t })),
      purity: (purityRes.data?.data || []).map(p => ({ id: p.Purity_ID, name: p.Purity_Code, ...p })),
      metals: [], // no metal-type master in the ERP schema
      brands: brandsData, // ✅ Use stored brands
    };

    setStockItems(allData);
    return allData;
  } catch (err) {
    console.error("Error fetching stock data", err);
    return null;
  }
};


// Fetch item data by tag array (ordered)
// Migrated from ?action=getRFIDDataalpha_new (batch lookup) — each tag is
// now resolved individually via lookupItemByTag(). Legacy field names are
// preserved on the mapped rows since SoldReport.jsx (out of scope) still
// reads soldImages by those names.
// GAP: floor/floorname, brand_name, metal_id/metal_name and mctype have no
// equivalent columns on tbl_ornament_master and always come back null.
 const fetchItemsByTags = async (tags,cancelTokenRef) => {
const currentCancelToken = cancelTokenRef?.current;

  try {
    if (currentCancelToken?.cancelled) return;

    const results = await Promise.all(tags.map(async (tag) => {
      const item = await lookupItemByTag(tag);
      return { tag, item };
    }));

    if (currentCancelToken?.cancelled) {
      console.log("Fetch cancelled - skipping update");
      return;
    }

    const sortedItems = results
      .map(({ tag, item }) => {
        if (!item) return null;
        return {
          tagno: tag,
          blobUrl: item.Product_Image_URL,
          gross_orig: item.Gross_Weight,
          itemtype: item.Type_ID,
          netwt_new: item.Net_Gold_Weight,
          design_id: item.Design_ID,
          designName: item.Design_Name || '',
          store_id: item.Tenant_ID,
          branch_id: '',
          purity: item.Purity_ID,
          itemtype_name: item.Type_Name,
          purity_name: item.Purity_Code,
          floor: null,       // no floor master in ERP schema
          floorname: null,
          brand_name: null,  // no per-item brand column in ERP schema
          metal_id: null,    // no metal-type master in ERP schema
          metal_name: null,
          mctype: null,      // no MC-type column in ERP schema
          makingcharge: item.Final_Making_Charge_Total,
        };
      })
      .filter(Boolean);

    if (currentCancelToken?.cancelled) {
      console.log("Cancelled after processing - not setting state");
      return;
    }

    if (sortedItems.length) {
      setSoldImages((prev) => [...prev, ...sortedItems]);
    } else if (!currentCancelToken?.cancelled) {
      setSoldImages([]);
    }
  } catch (err) {
    console.error("Error fetching RFID item data", err);
    if (!currentCancelToken?.cancelled) {
      setSoldImages([]);
    }
  }
};


const getSoldItemsByDate = async (from_date, to_date, setAllLoading, cancelTokenRef) => {
  if (cancelTokenRef?.current?.cancelled) return;

  setLoading(true);

  try {
    // Migrated from ?action=get_soldstock → GET /api/catalog/sold-report,
    // which returns actual sold sale-line records (Article_Number etc) for
    // the date range rather than a bare tagno list.
    const res = await erpApi.get('/catalog/sold-report', {
      params: { fromDate: from_date, toDate: to_date, limit: 500 },
    });

    if (cancelTokenRef?.current?.cancelled) {
      console.log("Fetch cancelled - sold stock result ignored");
      setLoading(false);
      return;
    }

    const items = res.data?.data?.items || [];
    const tagnoArray = [...new Set(items.map((item) => item.Article_Number).filter(Boolean))];

    await fetchTagsInChunks(
      tagnoArray,
      fetchItemsByTags,
      setLoading,
      setAllLoading,
      cancelTokenRef
    );

  } catch (err) {
    console.error("Error fetching sold items", err);
    if (!cancelTokenRef?.current?.cancelled) {
      setLoading(false);
    }
  }
};


  // Fetch brands only once on mount
useEffect(() => {
  fetchBrandsData();
  //fetchItemStockData(metal);
}, []);

// ✅ Single useEffect for both first load and metal changes
useEffect(() => {
  if (metal || brandsData) {
    fetchItemStockData(metal);
  }
}, [metal, brandsData]);

  return (
    <SoldContext.Provider
      value={{
        soldTagnos,
        stockItems,
        soldImages,
        getSoldItemsByDate,
        fetchItemsByTags,
        setSoldImages,
        loading,
        metal,           // Add this
      setMetal,
      }}
    >
      {children}
    </SoldContext.Provider>
  );
};

export const useSoldContext = () => useContext(SoldContext);
