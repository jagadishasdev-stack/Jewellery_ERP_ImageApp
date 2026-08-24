import { createContext, useContext, useState, useCallback } from 'react';
import erpApi from '../api/erpApi';

const QuotationContext = createContext(null);
const MAX_RECENT = 5;

// ─── Look up one ornament by "tag number" ──────────────────────────────────
// The legacy PHP backend indexed everything by a single RFID "tagno" (often
// alphanumeric, e.g. "SAA63"). The ERP catalog has two related fields on
// tbl_ornament_master — Article_Number (barcode) and RFID_Tag — so we try an
// exact Article_Number match first (the common case for these barcodes) and
// fall back to an RFID_Tag match.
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

// ─── Map an ERP ornament row → the legacy field names the Quotation UI
// (QuotationModule.jsx, QuotationTable.jsx, EditRowModal.jsx, etc — all out
// of scope for this migration) already expects on each quotationData row.
// NOTE — fields with no ERP equivalent (mc type/value, wastage %, floor,
// brand, metal-type) are left undefined; the old PHP-only concepts of a
// separate "metal type" master and per-item MC type don't exist in the new
// ornament schema.
function mapOrnamentToQuotationRow(o, requestedTag) {
  return {
    tagno: requestedTag,
    tagno_alpha: o.Article_Number || o.RFID_Tag || requestedTag,
    itemtype: o.Type_ID,
    itemtype_name: o.Type_Name,
    design_id: o.Design_ID,
    designName: o.Design_Name || '',
    purity: o.Purity_ID,
    puritytype_name: o.Purity_Code,
    metaltype: undefined,     // no metal-type master in the new schema
    metaltype_name: undefined,
    gross_orig: o.Gross_Weight,
    gross: o.Gross_Weight,
    netwt: o.Net_Gold_Weight,
    b_wt: o.Stone_Weight,
    wasteperc: o.Wastage_Percentage,
    wastage: o.Wastage_Weight,
    rate: o.Current_Gold_Rate,
    makingcharge: o.Final_Making_Charge_Total,
    mcpg: o.Base_Making_Charge_Per_Gram,
    mctype: undefined,        // no MC-type column found on tbl_ornament_master
    pcs: 1,
    totamount: o.Total_Price,
    blobUrl: o.Product_Image_URL,
    Ornament_ID: o.Ornament_ID,
    flag: o.Is_Sold ? 'S' : '',
  };
}

export function QuotationProvider({ children }) {
  // ── Existing state ─────────────────────────────────────────────────────────
  const [customers, setCustomers]               = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [scannedTags, setScannedTags]           = useState([]);
  const [quotationData, setQuotationData]       = useState([]);
  const [loading, setLoading]                   = useState({ customers: false, quotation: false });
  const [missingTags, setMissingTags]           = useState([]);

  // ── Save / bill lookup state ───────────────────────────────────────────────
  const [saving, setSaving]           = useState(false);
  const [savedBillNo, setSavedBillNo] = useState('');
  const [billData, setBillData]       = useState(null);
  const [billLoading, setBillLoading] = useState(false);

  // ── Flagged tags (flag=S sold, flag=D deleted) ────────────────────────────
  // NOTE: the ERP schema only exposes Is_Sold — there's no "soft-deleted"
  // flag equivalent to the old flag=D, so deleted items simply surface as
  // missingTags now instead of a distinct 'D' flag.
  const [flaggedTags, setFlaggedTags] = useState([]); // [{ tagno, flag }]

  // ── Recent saved bills (last 5) ───────────────────────────────────────────
  const [recentBillNos, setRecentBillNos] = useState([]); // [{ billno }]

  // ─── Fetch customers ──────────────────────────────────────────────────────
  // Migrated from ?action=get_DeptwiseCustomer → GET /api/customers.
  // The "dept" (multi-department) filter has no ERP equivalent — customers
  // aren't scoped by department in the new schema, so every tenant customer
  // is returned instead. Response fields are remapped to the legacy
  // Customer_id/Customer_name/Mobile shape expected by CustomerSelect.jsx /
  // CustomerCreateModal.jsx (both out of scope here).
  const fetchCustomers = useCallback(async () => {
    setLoading(prev => ({ ...prev, customers: true }));
    try {
      const res = await erpApi.get('/customers', { params: { limit: 1000 } });
      const items = res.data?.data?.items || [];
      setCustomers(items.map(c => ({
        Customer_id:   c.Customer_ID,
        Customer_name: c.Customer_Name,
        Mobile:        c.Mobile_1,
        ...c,
      })));
    } catch (err) {
      console.error('fetchCustomers error:', err);
    } finally {
      setLoading(prev => ({ ...prev, customers: false }));
    }
  }, []);

  // ─── Add new customer ─────────────────────────────────────────────────────
  // Migrated from ?action=add_newcustomer → POST /api/customers.
  // CustomerCreateModal.jsx's form uses legacy field names (cust_name, mobile,
  // place, store_name, group_code, dept, is_local) — remapped here to the
  // ERP's Customer_Name/Mobile_1/Address shape. Price-slab (group_code),
  // department, and is_local have no ERP equivalent and are dropped.
  const addCustomer = useCallback(async (formData) => {
    try {
      const res = await erpApi.post('/customers', {
        Customer_Name: formData.cust_name,
        Mobile_1:      formData.mobile,
        Address:       formData.place,
      });
      const customer = res.data?.data;
      if (customer) await fetchCustomers();
      return { success: true, customer_id: customer?.Customer_ID, customer };
    } catch (err) {
      console.error('addCustomer error:', err);
      return { success: false, message: err.response?.data?.message || 'Failed to add customer.' };
    }
  }, [fetchCustomers]);

  // ─── Fetch quotation data for scanned/searched tags ───────────────────────
  //
  // Migrated from ?action=getRFIDDataalpha_new (batch lookup) → the ERP
  // catalog has no batch-by-tag endpoint, so each tag is resolved with its
  // own GET /api/catalog/search call (barcode match, falling back to RFID
  // tag match) and the results are merged back into one row set.
  //
  // Items with Is_Sold=true are treated like the old flag=S (sold) and are
  // excluded from quotationData; there's no equivalent to the old flag=D
  // (deleted) so those simply fall into missingTags now.
  const fetchQuotationData = useCallback(async (tags, custId) => {
    if (!tags.length) return;
    setLoading(prev => ({ ...prev, quotation: true }));
    setMissingTags([]);
    setFlaggedTags([]);
    try {
      const results = await Promise.all(tags.map(async (tag) => {
        const item = await lookupItemByTag(tag);
        return { tag, item };
      }));

      const flagged    = [];
      const missing     = [];
      const validItems  = [];
      results.forEach(({ tag, item }) => {
        if (!item) { missing.push(tag); return; }
        if (item.Is_Sold) { flagged.push({ tagno: String(tag), flag: 'S' }); return; }
        validItems.push(mapOrnamentToQuotationRow(item, tag));
      });

      setFlaggedTags(flagged);
      setMissingTags(missing);

      setQuotationData(prev => {
        const existingKeys = new Set(
          prev.map(d => String(d.tagno_alpha || d.tagno).toLowerCase())
        );
        const newItems = validItems.filter(
          d => !existingKeys.has(String(d.tagno_alpha || d.tagno).toLowerCase())
        );
        return [...prev, ...newItems];
      });
    } catch (err) {
      console.error('fetchQuotationData error:', err);
    } finally {
      setLoading(prev => ({ ...prev, quotation: false }));
    }
  }, []);

  // ─── Replace one scanned tag (for rescan) ────────────────────────────────
  const replaceScannedTag = useCallback((oldTag, newTag) => {
    setScannedTags(prev => {
      const filtered = prev.filter(
        t => String(t).toLowerCase() !== String(oldTag).toLowerCase()
      );
      return [...new Set([...filtered, newTag])];
    });
    setQuotationData(prev =>
      prev.filter(
        d => String(d.tagno_alpha || d.tagno).toLowerCase() !== String(oldTag).toLowerCase()
      )
    );
  }, []);

  // ─── Remove a scanned tag & its data row ─────────────────────────────────
  const removeScannedTag = useCallback((tag) => {
    const key = String(tag).toLowerCase();
    setScannedTags(prev => prev.filter(t => String(t).toLowerCase() !== key));
    setQuotationData(prev =>
      prev.filter(d => String(d.tagno_alpha || d.tagno).toLowerCase() !== key)
    );
  }, []);

  // ─── Clear New Quotation pane — does NOT touch billData or recentBillNos ──
  const clearQuotation = useCallback(() => {
    setScannedTags([]);
    setQuotationData([]);
    setMissingTags([]);
    setFlaggedTags([]);
    setSavedBillNo('');
  }, []);

  // ─── Clear Bill Lookup pane — does NOT touch quotationData ───────────────
  const clearBillData = useCallback(() => {
    setBillData(null);
    // intentionally do NOT clear savedBillNo here — it lives in New Quotation
  }, []);

  // ─── Save quotation → POST add_sale → returns billno ─────────────────────
  //
  // GAP: QuotationModule.jsx's buildSalePayload() (out of scope here) still
  // builds the OLD PHP shape — items keyed by tagno/metaltype/purity/mctype
  // etc, no Ornament_ID, no GST/payment breakdown. The ERP's
  // POST /api/sales/create needs items with a real Ornament_ID and
  // Total_Line_Price/Taxable_Value, plus a Payment_Mode, and it locks +
  // marks the referenced ornaments as sold. To bridge the two, each item is
  // re-resolved by tagno (as an Article_Number barcode — this will miss
  // alphanumeric tag numbers that got flattened to parseInt() by the
  // caller's buildSalePayload) to recover its Ornament_ID before posting.
  // GST split, multi-payment-mode, old-gold and scheme adjustments are not
  // supported by this bridge — Payment_Mode defaults to 'Cash' and the full
  // bill_recv amount is sent as Amount_Paid.
  const saveQuotation = useCallback(async (payload) => {
    setSaving(true);
    setSavedBillNo('');
    try {
      // eslint-disable-next-line no-unused-vars
      const { customerName: _cn, items = [], ...rest } = payload;

      const resolvedItems = await Promise.all(items.map(async (item) => {
        const ornament = await lookupItemByTag(item.tagno);
        if (!ornament) return null;
        return {
          Ornament_ID:     ornament.Ornament_ID,
          Article_Number:  ornament.Article_Number,
          Item_Type_Name:  ornament.Type_Name,
          Gross_Weight:    ornament.Gross_Weight ?? item.gross,
          Net_Gold_Weight: ornament.Net_Gold_Weight,
          Stone_Weight:    ornament.Stone_Weight,
          Purity_Code:     ornament.Purity_Code,
          Gold_Rate_Per_Gram: item.rate,
          Making_Charge_Applied: item.makingcharge,
          Taxable_Value:   item.totamount,
          Total_Line_Price: item.totamount,
        };
      }));

      if (resolvedItems.some(i => !i)) {
        throw new Error('Some scanned items could not be matched to current inventory — cannot save sale.');
      }

      const res = await erpApi.post('/sales/create', {
        ...rest,
        items:          resolvedItems,
        Customer_ID:    payload.customer,
        Customer_Name:  _cn,
        Payment_Mode:   'Cash',
        Amount_Paid:    payload.bill_recv,
      });

      const sale = res.data?.data?.sale;
      const billno = sale?.Invoice_Number;
      if (billno) {
        setSavedBillNo(billno);
        setRecentBillNos(prev => {
          const entry    = { billno };
          const filtered = prev.filter(b => b.billno !== billno);
          return [entry, ...filtered].slice(0, MAX_RECENT);
        });
        return billno;
      }
      throw new Error(res.data?.message || 'Save failed');
    } catch (err) {
      console.error('saveQuotation error:', err);
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  // ─── Fetch bill data → GET get_sale_bill ─────────────────────────────────
  // Migrated to GET /api/sales/invoice/:number. The ERP's sale/line-item
  // field names differ from the old bill shape (header vs sale, item_name
  // vs Item_Type_Name, etc) — BillLookupTable.jsx / ItemDetailModal (out of
  // scope) expect the old names, so the response is remapped here as best-
  // effort. is_billed has no ERP equivalent (there's no separate "quotation
  // vs finalized bill" concept — every /sales/create row is final) so it's
  // always reported as 1.
  const fetchBillData = useCallback(async (billno) => {
    if (!billno?.trim()) return null;
    setBillLoading(true);
    setBillData(null);
    try {
      const res = await erpApi.get(`/sales/invoice/${encodeURIComponent(billno.trim())}`);
      const { sale, items } = res.data?.data || {};
      if (!sale) throw new Error('Bill not found');

      const result = {
        header: {
          billno:   sale.Invoice_Number,
          name:     sale.Customer_Name,
          billdate: sale.Sale_Date,
        },
        items: (items || []).map(i => ({
          tagno:         i.Article_Number,
          tagno_alpha:   i.Article_Number,
          item_name:     i.Item_Type_Name,
          gross:         i.Gross_Weight,
          rate:          i.Gold_Rate_Per_Gram,
          makingcharge:  i.Making_Charge_Applied,
          wastage:       i.Wastage_Amount_Applied,
          purity:        i.Purity_Code,
          beeds:         i.Stone_Weight,
        })),
        is_billed: 1,
      };
      setBillData(result);
      return result;
    } catch (err) {
      console.error('fetchBillData error:', err);
      throw err;
    } finally {
      setBillLoading(false);
    }
  }, []);

  return (
    <QuotationContext.Provider value={{
      // ── existing (unchanged) ──────────────────────────────────────────────
      customers,
      fetchCustomers,
      addCustomer,
      selectedCustomer,
      setSelectedCustomer,
      scannedTags,
      setScannedTags,
      quotationData,
      setQuotationData,
      fetchQuotationData,
      replaceScannedTag,
      removeScannedTag,
      clearQuotation,
      loading,
      missingTags,
      // ── save / bill lookup ────────────────────────────────────────────────
      saving,
      savedBillNo,
      setSavedBillNo,
      saveQuotation,
      billData,
      setBillData,
      billLoading,
      fetchBillData,
      clearBillData,
      // ── flagged tags ──────────────────────────────────────────────────────
      flaggedTags,
      // ── recent bills ──────────────────────────────────────────────────────
      recentBillNos,
    }}>
      {children}
    </QuotationContext.Provider>
  );
}

export function useQuotation() {
  const ctx = useContext(QuotationContext);
  if (!ctx) throw new Error('useQuotation must be used inside QuotationProvider');
  return ctx;
}
