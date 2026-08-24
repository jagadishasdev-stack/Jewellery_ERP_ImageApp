/**
 * QuotationBillingContext.jsx
 * Central state + calculation logic for the Quotation Billing System.
 * All business logic lives here; components stay thin.
 */

import { createContext, useContext, useState, useRef, useCallback } from 'react';
import { Preferences } from '@capacitor/preferences';
import erpApi from '../../../api/erpApi';

// ─── Default field config (same as old code) ────────────────────────────────
export const DEFAULT_FIELD_CONFIG = {
  tagNo:               { billing: true,  print: true  },
  grossWt:             { billing: true,  print: true  },
  netWt:               { billing: true,  print: true  },
  stoneWt:             { billing: true,  print: false },
  metal:               { billing: true,  print: false },
  pcs:                 { billing: true,  print: true  },
  purity:              { billing: true,  print: true  },
  itemName:            { billing: true,  print: true  },
  designName:          { billing: true,  print: true  },
  rate:                { billing: true,  print: true  },
  vaPercent:           { billing: true,  print: true  },
  vaInGms:             { billing: true,  print: true  },
  mcType:              { billing: true,  print: false },
  mcValue:             { billing: true,  print: false },
  mcAmount:            { billing: true,  print: true  },
  stoneCharge:         { billing: true,  print: true  },
  hmCharges:           { billing: false, print: false },
  discountBeforeTax:   { billing: false, print: false },
  discountAfterTax:    { billing: false, print: false },
  oldmetal:            { billing: false, print: false },
  customerName:        { billing: true,  print: true  },
  customerAddress:     { billing: true,  print: true  },
  customerMobile:      { billing: true,  print: true  },
};

// ─── MC type conversion (API → UI) ──────────────────────────────────────────
export const convertMcTypeFromApi = (apiMcType = '') => {
  const map = {
    'MC/GM':     'mc/gm',
    'PIECE MC':  'piece_mc',
    'PIECE COST':'piece_cost',
    'MC% RATE':  'mc % rate',
    'MC % RATE': 'mc % rate',
  };
  return map[apiMcType.toUpperCase()] || 'mc/gm';
};

export const convertMcTypeToApi = (uiMcType = '') => {
  const map = {
    'mc/gm':      'MC/GM',
    'piece_mc':   'PIECE MC',
    'piece_cost': 'PIECE COST',
    'mc % rate':  'MC% RATE',
  };
  return map[uiMcType] || 'MC/GM';
};

// ─── Pure calculation helpers ────────────────────────────────────────────────
export const to3 = (val) =>
  val != null && val !== '' && !isNaN(val) ? Number(val).toFixed(3) : '';

export const calcNetWt = (grossWt, stoneWt) => {
  const g = parseFloat(grossWt) || 0;
  const s = parseFloat(stoneWt) || 0;
  return g > 0 || s > 0 ? (g - s).toFixed(3) : '';
};

export const calcVaInGms = (grossWt, vaPercent) => {
  const g = parseFloat(grossWt) || 0;
  const p = parseFloat(vaPercent) || 0;
  return g > 0 && p > 0 ? ((g * p) / 100).toFixed(3) : '';
};

export const calcVaPercent = (grossWt, vaInGms) => {
  const g = parseFloat(grossWt) || 0;
  const v = parseFloat(vaInGms) || 0;
  return g > 0 && v > 0 ? ((v / g) * 100).toFixed(2) : '';
};

export const calcMcAmount = (mcType, mcValue, grossWt, vaInGms, rate) => {
  const val    = parseFloat(mcValue)  || 0;
  const gross  = parseFloat(grossWt)  || 0;
  const va     = parseFloat(vaInGms)  || 0;
  const total  = gross + va;
  const r      = parseFloat(rate)     || 0;
  if (!val) return '';
  switch (mcType) {
    case 'mc/gm':      return total > 0 ? (val * total).toFixed(2) : '';
    case 'piece_mc':
    case 'piece_cost': return val.toFixed(2);
    case 'mc % rate':  return total > 0 && r > 0 ? ((total * r * val) / 100).toFixed(2) : '';
    default:           return val.toFixed(2);
  }
};

export const calcMcValueFromAmount = (mcType, mcAmount, grossWt, vaInGms, rate) => {
  const amt   = parseFloat(mcAmount)  || 0;
  const gross = parseFloat(grossWt)   || 0;
  const va    = parseFloat(vaInGms)   || 0;
  const total = gross + va;
  const r     = parseFloat(rate)      || 0;
  switch (mcType) {
    case 'mc/gm':      return total > 0 ? (amt / total).toFixed(2) : '';
    case 'piece_mc':
    case 'piece_cost': return amt.toFixed(2);
    case 'mc % rate':  return total > 0 && r > 0 ? ((amt / (total * r)) * 100).toFixed(2) : '';
    default:           return amt.toFixed(2);
  }
};

export const calcItemTotal = (formData) => {
  const net      = parseFloat(formData.netWt)            || 0;
  const va       = parseFloat(formData.vaInGms)          || 0;
  const rate     = parseFloat(formData.rate)             || 0;
  const mc       = parseFloat(formData.mcAmount)         || 0;
  const stone    = parseFloat(formData.stoneCharge)      || 0;
  const hm       = parseFloat(formData.hmCharges)        || 0;
  const discPre  = parseFloat(formData.discountBeforeTax)|| 0;
  return (net + va) * rate + mc + stone + hm - discPre;
};

export const calcGST = (amount, gstType) => {
  if (!gstType?.includes('@')) return { igst: 0, cgst: 0, sgst: 0 };
  const r      = parseFloat(gstType.split('@')[1]) / 100;
  const isIGST = gstType.toLowerCase().includes('igst');
  if (isIGST) return { igst: amount * r, cgst: 0, sgst: 0 };
  const h = r / 2;
  return { cgst: amount * h, sgst: amount * h, igst: 0 };
};

export const calcFinalAmount = (total, gstType, gstMode, discountAfterTax, oldmetal) => {
  const { cgst, sgst, igst } = calcGST(total, gstType);
  const discPost = parseFloat(discountAfterTax) || 0;
  const old      = parseFloat(oldmetal)         || 0;
  let final = gstMode === 'with'
    ? total + cgst + sgst + igst - discPost - old
    : total - discPost - old;
  return Math.round(final);
};

// ─── Old Metal calculation ───────────────────────────────────────────────────
export const calcOldMetalEqvWt = (gross, dust, touch) => {
  const g = parseFloat(gross) || 0;
  const d = parseFloat(dust)  || 0;
  const t = parseFloat(touch) || 0;
  return g > 0 ? (((g - d) * t) / 100).toFixed(3) : '';
};

export const calcOldMetalAmount = (eqvWt, rate) => {
  const e = parseFloat(eqvWt) || 0;
  const r = parseFloat(rate)  || 0;
  return e > 0 && r > 0 ? (e * r).toFixed(2) : '';
};

export const calcStoneAmount = (ct, rate) => {
  const c = parseFloat(ct)   || 0;
  const r = parseFloat(rate) || 0;
  return c > 0 && r > 0 ? (c * r).toFixed(2) : '';
};

export const calcStoneRateFromAmount = (ct, amount) => {
  const c = parseFloat(ct)     || 0;
  const a = parseFloat(amount) || 0;
  return c > 0 && a > 0 ? (a / c).toFixed(2) : '';
};

// ─── Build API payload ───────────────────────────────────────────────────────
// NOTE: this now builds the payload for POST /api/sales/create (see
// server/src/routes/sales.js), which is a materially different contract
// from the old PHP `add_sale` action:
//  - Items are keyed by Ornament_ID (server validates it's real, unsold,
//    tenant-owned stock) instead of a free-form tag number. Items added to
//    the cart via a re-loaded/edited bill, or any flow that doesn't fetch
//    a live catalog record, won't carry an Ornament_ID and will be
//    rejected by the server's `body('items.*.Ornament_ID').isInt()` check.
//  - Payment_Mode is required server-side but there is no payment-mode
//    selection UI anywhere in this quotation flow, so it defaults to
//    'Cash' with the full net amount marked as paid.
//  - Old-gold-exchange / scheme-adjustment rows collected in this UI
//    (oldMetalRows / schemeRows) reference a legacy weight-based
//    group/member model that has no Member_ID/Exchange_ID mapping onto
//    the new ERP's tbl_old_gold_exchange / tbl_scheme_members, so they are
//    NOT forwarded to the server — only reflected in the local total.
export const buildSalePayload = ({
  cart, customerInfo, gstMode, gstType,
  oldMetalRows, schemeRows,
  selectedCustomer, editingBillNo, paymentMode = 'Cash',
}) => {
  const items = cart.map(item => {
    const total = parseFloat(item.total) || 0;
    const gstPercent = gstType?.includes('@') ? parseFloat(gstType.split('@')[1]) || 0 : 0;
    return {
      Ornament_ID:                 item.ornamentId || undefined,
      Article_Number:              item.tagNo || '',
      Item_Type_Name:              item.itemName || '',
      Quantity:                    parseInt(item.pcs) || 1,
      Gross_Weight:                parseFloat(item.grossWt) || 0,
      Net_Gold_Weight:             parseFloat(item.netWt) || 0,
      Stone_Weight:                parseFloat(item.stoneWt) || 0,
      Purity_Code:                 item.purity || '',
      Gold_Rate_Per_Gram:          parseFloat(item.rate) || 0,
      Making_Charge_Applied:       parseFloat(item.mcAmount) || 0,
      Wastage_Amount_Applied:      parseFloat(item.vaInGms) || 0,
      Discount_Percentage_Applied: 0,
      Discount_Amount_Applied:     parseFloat(item.discountBeforeTax) || 0,
      Taxable_Value:               total,
      GST_Percentage_Applied:      gstPercent,
      GST_Amount:                  (parseFloat(item.cgst) || 0) + (parseFloat(item.sgst) || 0) + (parseFloat(item.igst) || 0),
      Total_Line_Price:            parseFloat(item.finalAmount) || total,
    };
  });

  const netPayable = cart.reduce((s, i) => s + (parseFloat(i.finalAmount) || 0), 0);

  // Old metal / scheme totals are still reflected in Notes for visibility
  // even though they aren't posted as structured adjustments (see NOTE above).
  const oldMetalTotal = oldMetalRows.reduce((s, r) => s + (parseFloat(r.amount) || 0) + (parseFloat(r.stoneAmt) || 0), 0);
  const schemeTotal = schemeRows.reduce((s, r) => s + (parseFloat(r.tamount) || 0) + (parseFloat(r.winamt) || 0), 0);
  const adjustmentNotes = [];
  if (oldMetalTotal > 0) adjustmentNotes.push(`Old metal exchange (not posted): ₹${oldMetalTotal.toFixed(2)}`);
  if (schemeTotal > 0) adjustmentNotes.push(`Scheme adjustment (not posted): ₹${schemeTotal.toFixed(2)}`);
  if (editingBillNo) adjustmentNotes.push(`Re-saved from quotation ${editingBillNo}`);

  return {
    Customer_ID:      selectedCustomer?.Customer_id || null,
    Customer_Name:    selectedCustomer?.Customer_name || customerInfo?.name || 'Walk-in Customer',
    Customer_Mobile:  selectedCustomer?.Mobile || customerInfo?.mobile || null,
    Payment_Mode:     paymentMode,
    Amount_Paid:      netPayable,
    Sale_Type:        'Retail',
    Invoice_Type:     'Tax Invoice',
    Notes:            adjustmentNotes.length ? adjustmentNotes.join(' | ') : null,
    items,
  };
};

// ─── Context ─────────────────────────────────────────────────────────────────
const QuotationBillingContext = createContext(null);

export function QuotationBillingProvider({ children }) {
  // ── Preferences / settings ────────────────────────────────────────────────
  const [fieldConfig,   setFieldConfig]   = useState(DEFAULT_FIELD_CONFIG);
  const [discountType,  setDiscountType]  = useState('after_tax');
  const [gstMode,       setGstMode]       = useState('with');
  const [gstType,       setGstType]       = useState('gst@3');
const [customers,        setCustomers]        = useState([]);
const [selectedCustomer, setSelectedCustomer] = useState(null);
const [loadingCustomers, setLoadingCustomers] = useState(false);
  // ── Customer ──────────────────────────────────────────────────────────────
  const [customerExpanded, setCustomerExpanded] = useState(false);
  const [customerInfo, setCustomerInfo] = useState({ name: '', address: '', mobile: '' });
const [editingBillNo, setEditingBillNo] = useState('');
  // ── Cart ──────────────────────────────────────────────────────────────────
  const [cart, setCart] = useState([]);   // saved / confirmed items

  // ── Current form data (the item being composed) ───────────────────────────
  const emptyForm = {
    metal: '', pcs: '', grossWt: '', stoneWt: '', netWt: '',
    purity: '', tagNo: '', itemName: '', designName: '',
    rate: '', vaPercent: '', vaInGms: '',
    mcType: 'mc/gm', mcValue: '', mcAmount: '',
    stoneCharge: '', hmCharges: '',
    discountBeforeTax: '', discountAfterTax: '',
    // raw API ids (kept for payload)
    metaltype: 0, purityId: 0, itemtype: 0, design_id: 0,
    ornamentId: 0,
    beedsdetails: [],
  };
  const [formData, setFormData] = useState(emptyForm);

  // ── UI state ──────────────────────────────────────────────────────────────
  const [tagNo,       setTagNo]       = useState('');
  const [loading,     setLoading]     = useState(false);
  const [snackbar,    setSnackbar]    = useState({ open: false, message: '', severity: 'success' });
  const [drawerOpen,  setDrawerOpen]  = useState(false); // settings drawer

  // ── Adjustment state ──────────────────────────────────────────────────────
  const [adjustDrawerOpen, setAdjustDrawerOpen]   = useState(false);
  const [adjustActiveTab,  setAdjustActiveTab]    = useState(0);
  const [oldMetalRows,     setOldMetalRows]        = useState([]);
  const [schemeRows,       setSchemeRows]          = useState([]);

  // ── Refs for loop-prevention ──────────────────────────────────────────────
  const isCalcVA = useRef(false);
  const isCalcMC = useRef(false);

  // ─────────────────────────────────────────────────────────────────────────
  // Preferences load/save
  // ─────────────────────────────────────────────────────────────────────────
  const loadPreferences = async () => {
    const { value: fc }  = await Preferences.get({ key: 'fieldConfig' });
    const { value: dt }  = await Preferences.get({ key: 'discountType' });
    if (fc) setFieldConfig(JSON.parse(fc));
    if (dt) setDiscountType(dt);
  };

  const savePreferences = async (fc, dt) => {
    await Preferences.set({ key: 'fieldConfig',   value: JSON.stringify(fc) });
    await Preferences.set({ key: 'discountType',  value: dt });
  };

// Customers list is normalized to the old {Customer_id, Customer_name,
// Mobile} shape (alongside the raw ERP fields) because several components
// downstream of this context (CustomerSelect.jsx etc.) still key off those
// legacy field names.
const fetchCustomers = useCallback(async () => {
  setLoadingCustomers(true);
  try {
    const res = await erpApi.get('/customers', { params: { limit: 1000 } });
    const items = res.data?.data?.items || [];
    setCustomers(items.map(c => ({
      ...c,
      Customer_id:   c.Customer_ID,
      Customer_name: c.Customer_Name,
      Mobile:        c.Mobile_1,
    })));
  } catch (err) {
    console.error('fetchCustomers error:', err);
  } finally {
    setLoadingCustomers(false);
  }
}, []);

// Kept for API-compatibility with older call sites — CustomerCreateModal.jsx
// now calls POST /api/customers directly instead of going through this.
const addCustomer = useCallback(async (formData) => {
  try {
    const res = await erpApi.post('/customers', {
      Customer_Name: formData.cust_name,
      Mobile_1:      formData.mobile,
      City:          formData.place || undefined,
      Notes:         formData.store_name ? `Store: ${formData.store_name}` : undefined,
    });
    const created = res.data?.data;
    if (res.data?.success && created) {
      await fetchCustomers();
      setSelectedCustomer({
        Customer_id:   created.Customer_ID,
        Customer_name: created.Customer_Name,
        Mobile:        created.Mobile_1,
      });
    }
    return { success: res.data?.success, customer_id: created?.Customer_ID, message: res.data?.message };
  } catch (err) {
    console.error('addCustomer error:', err);
    return { success: false, message: err.response?.data?.message || 'Failed to add customer.' };
  }
}, [fetchCustomers]);

  // ─────────────────────────────────────────────────────────────────────────
  // Fetch item(s) by tag — was RFID-tag based (getRFIDDataalpha_new); now
  // resolves each tag against the live ERP catalog (Article_Number is the
  // "tag"/barcode used across the ERP). Fetches each tag individually since
  // GET /api/catalog/item/:barcode takes a single barcode.
  // ─────────────────────────────────────────────────────────────────────────
const fetchItemByTag = useCallback(async (tags) => {
  const tagArray = Array.isArray(tags) ? tags : [tags];
  if (!tagArray.length) return [];
  setLoading(true);
  try {
    const results = await Promise.all(tagArray.map(async (tag) => {
      try {
        const res = await erpApi.get(`/catalog/item/${encodeURIComponent(tag)}`);
        const raw = res.data?.data;
        if (!raw) return null;
        // `flag`/`tagno_alpha`/`tagno` kept alongside the raw ERP fields —
        // QuotationBillingSystem.jsx checks these directly before calling
        // mapApiItemToForm.
        return { ...raw, flag: raw.Is_Sold ? 'S' : '', tagno_alpha: raw.Article_Number, tagno: raw.Article_Number };
      } catch {
        return null;
      }
    }));
    const found = results.filter(Boolean);
    if (!found.length) showSnackbar('No stock found', 'error');
    return found;
  } catch (err) {
    showSnackbar('Error loading items. Please try again.', 'error');
    return [];
  } finally {
    setLoading(false);
  }
}, []);
  // ─────────────────────────────────────────────────────────────────────────
  // Map API item → formData shape
  //
  // NOTE: the new catalog item only carries a per-gram making charge
  // (Base_Making_Charge_Per_Gram) and a final computed total
  // (Final_Making_Charge_Total) — the legacy mc-type breakdown (mc/gm vs
  // piece MC vs mc% rate) doesn't exist server-side any more, so mcType is
  // always defaulted to 'mc/gm' here.
  // ─────────────────────────────────────────────────────────────────────────
  const mapApiItemToForm = (item) => {
    const gross   = to3(item.Gross_Weight);
    const stoneWt = to3(item.Stone_Weight);
    const net     = to3(item.Net_Gold_Weight);
    const vaP     = item.Wastage_Percentage != null ? item.Wastage_Percentage.toString() : '';
    const vaG     = item.Wastage_Weight != null ? Number(item.Wastage_Weight).toFixed(3) : '';
    return {
      metal:        '',
      pcs:          '1',
      grossWt:      gross,
      stoneWt:      stoneWt,
      netWt:        net,
      purity:       item.Purity_Code || '',
      tagNo:        item.Article_Number || '',
      itemName:     item.Type_Name || '',
      designName:   item.Design_Name || '',
      rate:         item.Current_Gold_Rate != null ? item.Current_Gold_Rate.toString() : '',
      vaPercent:    vaP,
      vaInGms:      vaG,
      mcType:       'mc/gm',
      mcValue:      item.Base_Making_Charge_Per_Gram != null ? item.Base_Making_Charge_Per_Gram.toString() : '',
      mcAmount:     item.Final_Making_Charge_Total ? parseFloat(item.Final_Making_Charge_Total).toFixed(2) : '',
      stoneCharge:  '',
      hmCharges:    '',
      discountBeforeTax: '',
      discountAfterTax:  '',
      // ids for payload
      metaltype:    0,
      purityId:     item.Purity_ID   || 0,
      itemtype:     item.Type_ID     || 0,
      design_id:    item.Design_ID   || 0,
      ornamentId:   item.Ornament_ID || 0,
      beedsdetails: [],
    };
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Add item to cart
  // ─────────────────────────────────────────────────────────────────────────
  const addToCart = (formItem, total) => {
    const { cgst, sgst, igst } = calcGST(total, gstType);
    const finalAmt = calcFinalAmount(
      total, gstType, gstMode,
      formItem.discountAfterTax, formItem.oldmetal
    );
    setCart(prev => [...prev, {
      ...formItem,
      total:       total.toFixed(2),
      cgst:        cgst.toFixed(2),
      sgst:        sgst.toFixed(2),
      igst:        igst.toFixed(2),
      gstType,
      finalAmount: finalAmt.toString(),
      gstMode,
      id:          Date.now(),
    }]);
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(i => i.id !== id));

  const updateCartItem = (id, updatedForm, total) => {
    const { cgst, sgst, igst } = calcGST(total, gstType);
    const finalAmt = calcFinalAmount(
      total, gstType, gstMode,
      updatedForm.discountAfterTax, updatedForm.oldmetal
    );
    setCart(prev => prev.map(i => i.id !== id ? i : {
      ...i, ...updatedForm,
      total:       total.toFixed(2),
      cgst:        cgst.toFixed(2),
      sgst:        sgst.toFixed(2),
      igst:        igst.toFixed(2),
      gstType, gstMode,
      finalAmount: finalAmt.toString(),
    }));
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Cart totals
  // ─────────────────────────────────────────────────────────────────────────
  const getCartTotals = () => {
    let subtotal = 0, totalCGST = 0, totalSGST = 0, totalIGST = 0;
    let discBefore = 0, discAfter = 0;
    cart.forEach(i => {
      subtotal   += parseFloat(i.total)              || 0;
      totalCGST  += parseFloat(i.cgst)               || 0;
      totalSGST  += parseFloat(i.sgst)               || 0;
      totalIGST  += parseFloat(i.igst)               || 0;
      discBefore += parseFloat(i.discountBeforeTax)  || 0;
      discAfter  += parseFloat(i.discountAfterTax)   || 0;
    });
    const gstTotal = totalCGST + totalSGST + totalIGST;

    // Adjustment totals
    const oldMetalTotal = oldMetalRows.reduce((s, r) => {
      return s + (parseFloat(r.amount) || 0) + (parseFloat(r.stoneAmt) || 0);
    }, 0);
    const schemeTotal = schemeRows.reduce((s, r) => {
      const ta = parseFloat(r.tamount) || 0;
      const win = parseFloat(r.winamt) || 0;
      return s + ta + win;
    }, 0);
    const totalAdjustment = oldMetalTotal + schemeTotal;

    const netAmount = Math.round(
      subtotal + gstTotal - discAfter - totalAdjustment
    );

    return {
      subtotal:          subtotal.toFixed(2),
      totalCGST:         totalCGST.toFixed(2),
      totalSGST:         totalSGST.toFixed(2),
      totalIGST:         totalIGST.toFixed(2),
      gstTotal:          gstTotal.toFixed(2),
      discountBeforeTax: discBefore.toFixed(2),
      discountAfterTax:  discAfter.toFixed(2),
      oldMetalTotal:     oldMetalTotal.toFixed(2),
      schemeTotal:       schemeTotal.toFixed(2),
      totalAdjustment:   totalAdjustment.toFixed(2),
      netAmount,
    };
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Snackbar helper
  // ─────────────────────────────────────────────────────────────────────────
  const showSnackbar = (message, severity = 'success') =>
    setSnackbar({ open: true, message, severity });

  const closeSnackbar = () => setSnackbar(s => ({ ...s, open: false }));

// billData now comes from GET /api/sales/invoice/:number, shaped as
// { sale, items } (tbl_sales_header + tbl_sales_details rows) instead of
// the old { header, items, urd, scheme } shape. Falls back to the legacy
// field names too, so a billData object built elsewhere in the old shape
// still loads correctly.
const loadBillForEdit = (billData) => {
  const h = billData.sale || billData.header || {};
  const items = billData.items || [];

  // ── Reset existing state first ──────────────────────────────────────────
  resetAll();

  // ── Customer info ────────────────────────────────────────────────────────
  setCustomerInfo({
    name:    h.Customer_Name || h.name || '',
    address: '', // not returned by the sale header — no address join here
    mobile:  h.Customer_Mobile || '',
  });
  if (h.Customer_ID || h.binid) {
    setSelectedCustomer({
      Customer_id:   h.Customer_ID || h.binid,
      Customer_name: h.Customer_Name || h.name || '',
      Mobile:        h.Customer_Mobile || '',
    });
  }

  // ── GST mode / type ──────────────────────────────────────────────────────
  setGstMode('with');
  setGstType('gst@3');

  // ── Build cart items ──────────────────────────────────────────────────────
  const newCart = items.map((item, idx) => {
    const grossWt = parseFloat(item.Gross_Weight ?? item.gross) || 0;
    const stoneWt = parseFloat(item.Stone_Weight ?? item.beeds) || 0;
    const netWt   = parseFloat(item.Net_Gold_Weight ?? (grossWt - stoneWt)) || 0;
    const rate    = parseFloat(item.Gold_Rate_Per_Gram ?? item.rate) || 0;
    const mcAmount= parseFloat(item.Making_Charge_Applied ?? item.makingcharge) || 0;
    const vaInGms = parseFloat(item.Wastage_Amount_Applied ?? item.wastage) || 0;
    const total   = parseFloat(item.Total_Line_Price ?? item.ivalue) || 0;

    const { cgst, sgst, igst } = calcGST(total, 'gst@3');
    const finalAmt = calcFinalAmount(total, 'gst@3', 'with', '', '');

    return {
      // mapped form fields
      metal:        '',
      pcs:          (item.Quantity ?? item.pcs)?.toString() || '1',
      grossWt:      grossWt.toFixed(3),
      stoneWt:      stoneWt.toFixed(3),
      netWt:        netWt.toFixed(3),
      purity:       item.Purity_Code || item.purity?.toString() || '',
      tagNo:        item.Article_Number || item.tagno_alpha || item.tagno?.toString() || '',
      itemName:     item.Item_Type_Name || item.item_name || '',
      designName:   item.Design_Name || item.design_name || '', // not stored on tbl_sales_details — usually blank
      rate:         rate.toString(),
      vaPercent:    '', // not stored on tbl_sales_details — only the applied amount is
      vaInGms:      vaInGms.toFixed(3),
      mcType:       'mc/gm',
      mcValue:      '',
      mcAmount:     mcAmount.toFixed(2),
      stoneCharge:  '0',
      hmCharges:    '0',
      discountBeforeTax: (item.Discount_Amount_Applied ?? '').toString(),
      discountAfterTax:  '',
      // ids for payload
      metaltype:    0,
      purityId:     0,
      itemtype:     0,
      design_id:    0,
      ornamentId:   item.Ornament_ID || 0,
      beedsdetails: [],
      // computed
      total:        total.toFixed(2),
      cgst:         cgst.toFixed(2),
      sgst:         sgst.toFixed(2),
      igst:         igst.toFixed(2),
      gstType:      'gst@3',
      gstMode:      'with',
      finalAmount:  finalAmt.toString(),
      id:           Date.now() + idx,
    };
  });
  setCart(newCart);

  // Old-gold-exchange / scheme-adjustment breakdown isn't returned by
  // GET /api/sales/invoice/:number (that data lives in separate
  // tbl_old_gold_exchange / tbl_scheme_transactions tables the invoice
  // endpoint doesn't join) — clear these rows rather than show stale data.
  setOldMetalRows([]);
  setSchemeRows([]);

  // ── Store original bill no for re-save ────────────────────────────────────
  const billNo = h.Invoice_Number || h.billno || '';
  setEditingBillNo(billNo);

  showSnackbar(`Bill ${billNo} loaded for editing`, 'success');
};

  // ─────────────────────────────────────────────────────────────────────────
  // Reset
  // ─────────────────────────────────────────────────────────────────────────
  const resetAll = () => {
    setCart([]);
    setFormData(emptyForm);
    setTagNo('');
    setOldMetalRows([]);
    setSchemeRows([]);
    setCustomerInfo({ name: '', address: '', mobile: '' });
    setEditingBillNo('');
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Save to API
  // ─────────────────────────────────────────────────────────────────────────
  // paymentMode isn't collected anywhere in this quotation UI yet — defaults
  // to 'Cash' (see the NOTE on buildSalePayload above for the full list of
  // contract gaps vs. the old add_sale action).
  const saveBill = async (paymentMode = 'Cash') => {
    const payload = buildSalePayload({
      cart, customerInfo, gstMode, gstType,
      oldMetalRows, schemeRows, selectedCustomer, editingBillNo, paymentMode,
    });
    const res = await erpApi.post('/sales/create', payload);
    if (res.data?.success) return res.data.data?.sale?.Invoice_Number;
    throw new Error(res.data?.message || 'Save failed');
  };

  const fetchBillByNo = async (billno) => {
    const res = await erpApi.get(`/sales/invoice/${encodeURIComponent(billno)}`);
    if (res.data?.success) return res.data.data;
    throw new Error('Bill not found');
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Scheme API helpers
  //
  // GAP: the legacy 'get_groups' / 'get_member_details' actions backed a
  // weight-based scheme/member system (VA%, weight bonus) used only for the
  // Old-Metal/Scheme adjustment drawer in this quotation screen. The new
  // ERP's savings-scheme module (server/src/routes/savingsScheme.js, mounted
  // at /api/savings) is a *different* data model — monetary installment
  // schemes keyed by Group_ID/Member_ID rather than group-code/member-number,
  // with a Bonus_Amount instead of a weight-based bonus — so there is no
  // safe 1:1 mapping without a product decision on where this feature lives.
  // Left as graceful no-ops so the Scheme adjustment drawer doesn't crash;
  // it will just show no groups / fail to find a member until this is
  // revisited.
  // ─────────────────────────────────────────────────────────────────────────
  const fetchGroups = async () => {
    return [];
  };

  const fetchMemberDetails = async (mgroup, member_no) => {
    throw new Error('Scheme member lookup is not available yet on the new ERP backend.');
  };

  return (
    <QuotationBillingContext.Provider value={{
      // Settings
      fieldConfig, setFieldConfig,
      discountType, setDiscountType,
      gstMode, setGstMode,
      gstType, setGstType,
      loadPreferences, savePreferences,
      drawerOpen, setDrawerOpen,
      // Customer
      customerExpanded, setCustomerExpanded,
      customerInfo, setCustomerInfo,
      customers, fetchCustomers,
selectedCustomer, setSelectedCustomer,
addCustomer, loadingCustomers,
      // Cart
      cart, setCart,
      addToCart, removeFromCart, updateCartItem,
      getCartTotals,
      // Form
      formData, setFormData,
      emptyForm,
      tagNo, setTagNo,
      loading,
      // Fetch
      fetchItemByTag,
      mapApiItemToForm,
      // Adjustment
      adjustDrawerOpen, setAdjustDrawerOpen,
      adjustActiveTab,  setAdjustActiveTab,
      oldMetalRows,     setOldMetalRows,
      schemeRows,       setSchemeRows,
      // Snackbar
      snackbar, showSnackbar, closeSnackbar,
      // API
      saveBill, fetchBillByNo,
      fetchGroups, fetchMemberDetails,
      // Reset
      resetAll,
      isCalcVA, isCalcMC,
      loadBillForEdit,
      editingBillNo, 
      setEditingBillNo,
    }}>
      {children}
    </QuotationBillingContext.Provider>
  );
}

export const useQuotationBilling = () => {
  const ctx = useContext(QuotationBillingContext);
  if (!ctx) throw new Error('useQuotationBilling must be used inside QuotationBillingProvider');
  return ctx;
};