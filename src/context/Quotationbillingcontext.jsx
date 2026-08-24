/**
 * QuotationBillingContext.jsx
 * Central state + calculation logic for the Quotation Billing System.
 * All business logic lives here; components stay thin.
 */

import { createContext, useContext, useState, useRef, useCallback } from 'react';
import { Preferences } from '@capacitor/preferences';
import erpApi from '../api/erpApi';

// ─── Look up one ornament by "tag number" (see QuotationContext.js for the
// same helper + rationale — duplicated here since this file is a separate,
// currently-unused/orphaned quotation-billing context; see the note near
// QuotationBillingProvider below). ───────────────────────────────────────────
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
export const buildSalePayload = ({
  cart, customerInfo, gstMode, gstType,
  oldMetalRows, schemeRows,
  customerExpanded,
}) => {
  // Items
  const items = cart.map(item => ({
    tagno:        parseInt(item.tagNo)    || 0,
    metaltype:    item.metaltype          || 0,
    purity:       item.purityId           || 0,
    rate:         parseFloat(item.rate)   || 0,
    itemtype:     item.itemtype           || 0,
    design:       item.design_id          || 0,
    pcs:          parseInt(item.pcs)      || 1,
    gross:        parseFloat(item.grossWt)|| 0,
    beeds:        parseFloat(item.stoneWt)|| 0,
    wastage:      parseFloat(item.vaInGms)|| 0,
    makingcharge: parseFloat(item.mcAmount)|| 0,
    mctype:       convertMcTypeToApi(item.mcType),
    wasteperc:    parseFloat(item.vaPercent)|| 0,
    beedsvalue:   parseFloat(item.stoneCharge)|| 0,
    mcpg:         parseFloat(item.mcValue)|| 0,
    hc:           parseFloat(item.hmCharges)|| 0,
    ivalue:       parseFloat(item.total)  || 0,
    beedsdetails: item.beedsdetails || [],
  }));

  const grandtotal = cart.reduce((s, i) => s + (parseFloat(i.total) || 0), 0);
  const { cgst, sgst, igst } = calcGST(grandtotal, gstType);
  const taxamount = parseFloat((cgst + sgst + igst).toFixed(2));
  const afterGST  = parseFloat((grandtotal + taxamount).toFixed(2));

  // URD (old metal)
  const urd = oldMetalRows.map(row => ({
    metaltype:       row.metaltype  || 0,
    gross:           parseFloat(row.grossWt)  || 0,
    touch_perc:      parseFloat(row.touch)    || 0,
    lesswt:          parseFloat(row.dust)     || 0,
    netwt:           parseFloat(row.eqvWt)    || 0,
    irate:           parseFloat(row.rate)     || 0,
    ivalue:          parseFloat(row.amount)   || 0,
    note:            row.description          || '',
    puritytype:      row.purity               || 0,
    dust_perc:       parseFloat(row.dust)     || 0,
    hm:              parseFloat(row.hm)       || 0,
    bvalue:          parseFloat(row.stoneAmt) || 0,
    urd_item_type:   row.item                 || '',
    Beeds_rate:      0,
    bct:             0,
    bpcs:            0,
    beeds:           '',
    lessdust:        0,
    earlierstatus:   'Our Metal',
    gst_tax:         0,
    hsn_code:        '711299',
    urd_quotation:   '',
    ttype:           0,
  }));

  // Scheme
  const scheme = schemeRows.map(row => ({
    mgroup:       row.mgroup      || '',
    member_no:    row.member_no   || '',
    weight:       parseFloat(row.gross) || 0,
    recd_amount:  parseFloat(row.tamount) || 0,
    rate:         parseFloat(row.rate)    || 0,
    name:         row.mname       || '',
    bonus:        parseFloat(row.winamt) || 0,
  }));

  return {
    billno:                 '',
    billdate:               new Date().toISOString().split('T')[0],
    customer:               0,
    type:                   'RETAIL',
    login_name:             '',
    metaltype:              items[0]?.metaltype || 0,
    grandtotal:             parseFloat(grandtotal.toFixed(2)),
    taxamount,
    bill_recv:              afterGST,
    cash_recd:              afterGST,
    card_recd:              0,
    rate:                   parseFloat(cart[0]?.rate) || 0,
    taxtype:                60,
    totalDiscountBeforeTax: 0,
    company_id:             1,
    items,
    urd,
    scheme,
    order:      [],
    sr_items:   [],
  };
};

// ─── Context ─────────────────────────────────────────────────────────────────
const QuotationBillingContext = createContext(null);

// NOTE: this context (QuotationBillingProvider / useQuotationBilling) does not
// appear to be imported anywhere in the app anymore — it looks superseded by
// the near-identical copy at
// ../components/RetailQuotation/context/QuotationBillingContext.jsx, which
// is the one actually wired up in QuotationBillingSystem.jsx. It's migrated
// below for consistency (removing the dead baseURL/axios dependency), but if
// it's confirmed dead it's a candidate for deletion in a follow-up cleanup.
export function QuotationBillingProvider({ children }) {
  // ── Preferences / settings ────────────────────────────────────────────────
  const [fieldConfig,   setFieldConfig]   = useState(DEFAULT_FIELD_CONFIG);
  const [discountType,  setDiscountType]  = useState('after_tax');
  const [gstMode,       setGstMode]       = useState('with');
  const [gstType,       setGstType]       = useState('gst@3');

  // ── Customer ──────────────────────────────────────────────────────────────
  const [customerExpanded, setCustomerExpanded] = useState(false);
  const [customerInfo, setCustomerInfo] = useState({ name: '', address: '', mobile: '' });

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

  // ─────────────────────────────────────────────────────────────────────────
  // Fetch item by tag
  // ─────────────────────────────────────────────────────────────────────────
  // Migrated from ?action=getRFIDDataalpha_new (single-tag call) → the ERP
  // catalog's GET /api/catalog/search (barcode match, falling back to RFID
  // tag match). Returns the raw ornament row — see mapApiItemToForm() below
  // for the legacy-field remap consumed by the rest of this context.
  const fetchItemByTag = useCallback(async (tag) => {
    if (!tag) return null;
    setLoading(true);
    try {
      const item = await lookupItemByTag(tag);
      if (item) return item;
      showSnackbar('No stock found for this tag number', 'error');
      return null;
    } catch (err) {
      showSnackbar('Error loading item. Please try again.', 'error');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // Map ERP ornament row → formData shape
  //
  // Migrated from the old PHP field names (gross_orig, b_wt, netwt, wasteperc,
  // wastage, puritytype_name, tagno, itemtype_name, designName, mctype, mcpg,
  // makingcharge, beedsvalue, hc, metaltype, purity, itemtype, design_id,
  // beedsdetails) to tbl_ornament_master's columns.
  //
  // GAP: there's no MC-type column, no separate "metal type" master, and no
  // stone-charge/hallmark-charge columns on tbl_ornament_master — mcType
  // always defaults to 'mc/gm', metal/stoneCharge/hmCharges come back empty,
  // and beedsdetails is always []. These need manual entry in the UI until
  // (if ever) the ERP schema grows equivalent fields.
  const mapApiItemToForm = (item) => {
    const gross   = to3(item.Gross_Weight);
    const stoneWt = to3(item.Stone_Weight);
    const net     = to3(item.Net_Gold_Weight);
    const vaP     = item.Wastage_Percentage || '';
    let   vaG     = '';
    if (Number(item.Wastage_Weight) > 0) {
      vaG = Number(item.Wastage_Weight).toFixed(3);
    } else if (item.Wastage_Percentage && item.Gross_Weight) {
      vaG = ((parseFloat(item.Gross_Weight) * parseFloat(item.Wastage_Percentage)) / 100).toFixed(3);
    }
    return {
      metal:        '',                                    // no metal-type master in ERP schema
      pcs:          '1',
      grossWt:      gross,
      stoneWt:      stoneWt,
      netWt:        net,
      purity:       item.Purity_Code?.toString()      || '',
      tagNo:        (item.Article_Number || item.RFID_Tag || '').toString(),
      itemName:     item.Type_Name                    || '',
      designName:   item.Design_Name                  || '',
      rate:         item.Current_Gold_Rate?.toString() || '',
      vaPercent:    vaP?.toString()                    || '',
      vaInGms:      vaG,
      mcType:       'mc/gm',                                // no MC-type column on tbl_ornament_master
      mcValue:      item.Base_Making_Charge_Per_Gram?.toString() || '',
      mcAmount:     item.Final_Making_Charge_Total ? parseFloat(item.Final_Making_Charge_Total).toFixed(2) : '',
      stoneCharge:  '',                                    // no stone-charge column on tbl_ornament_master
      hmCharges:    '',                                    // no hallmark-charge column on tbl_ornament_master
      discountBeforeTax: '',
      discountAfterTax:  '',
      // ids for payload
      metaltype:    0,
      purityId:     item.Purity_ID    || 0,
      itemtype:     item.Type_ID      || 0,
      design_id:    item.Design_ID    || 0,
      beedsdetails: [],
      // kept for the sale-bridge in saveBill() below
      Ornament_ID:  item.Ornament_ID,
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
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Save to API
  //
  // GAP: migrated from ?action=add_sale (arbitrary tagno/mctype/urd/scheme
  // payload, no real inventory linkage) → POST /api/sales/create, which
  // requires each line item to carry a real Ornament_ID, locks + marks those
  // ornaments Is_Sold, and posts double-entry accounting. There is NO ERP
  // equivalent at all for the old-metal (urd) or scheme-redemption rows this
  // context builds (buildSalePayload's `urd` / `scheme` arrays) — the ERP's
  // Old_Gold_Exchange_ID / Scheme_Adjustments fields reference *existing*
  // exchange vouchers / scheme members, not raw old-metal weigh-in rows, so
  // those adjustments cannot be sent here without a completely different
  // flow (see server/src/routes/oldGold.js / scheme.js, both out of scope
  // for this migration). This bridge therefore only saves the cart's
  // ornament line items; if oldMetalRows/schemeRows are populated, it throws
  // rather than silently dropping the customer's adjustment.
  // ─────────────────────────────────────────────────────────────────────────
  const saveBill = async () => {
    if (oldMetalRows.length > 0 || schemeRows.length > 0) {
      throw new Error(
        'Old metal exchange and scheme redemption are not yet supported by the ERP sale API from this screen.'
      );
    }
    if (!cart.length) throw new Error('Cart is empty.');

    const items = cart.map(item => ({
      Ornament_ID:      item.Ornament_ID,
      Gross_Weight:     parseFloat(item.grossWt)  || 0,
      Net_Gold_Weight:  parseFloat(item.netWt)     || 0,
      Stone_Weight:     parseFloat(item.stoneWt)   || 0,
      Purity_Code:      item.purity,
      Gold_Rate_Per_Gram: parseFloat(item.rate)    || 0,
      Making_Charge_Applied: parseFloat(item.mcAmount) || 0,
      Taxable_Value:    parseFloat(item.total)     || 0,
      Total_Line_Price: parseFloat(item.finalAmount ?? item.total) || 0,
    }));

    if (items.some(i => !i.Ornament_ID)) {
      throw new Error('One or more cart items could not be matched to a real inventory item — cannot save sale.');
    }

    const res = await erpApi.post('/sales/create', {
      items,
      Customer_Name:   customerInfo.name || 'Walk-in Customer',
      Customer_Mobile: customerInfo.mobile || null,
      Payment_Mode:    'Cash',
    });
    const invoiceNumber = res.data?.data?.sale?.Invoice_Number;
    if (invoiceNumber) return invoiceNumber;
    throw new Error(res.data?.message || 'Save failed');
  };

  const fetchBillByNo = async (billno) => {
    const res = await erpApi.get(`/sales/invoice/${encodeURIComponent(billno)}`);
    if (res.data?.success && res.data.data?.sale) return res.data.data;
    throw new Error('Bill not found');
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Scheme API helpers
  //
  // GAP: the old ?action=get_groups / ?action=get_member_details endpoints
  // (savings-scheme "group"/"member number" lookup) have no matching ERP
  // route — server/src/routes/scheme.js exposes /enrollments (filterable by
  // customerId/status) and /pay-installment, but nothing keyed by a
  // group+member_no pair. These are left as documented no-ops rather than
  // guessing at an endpoint shape.
  // ─────────────────────────────────────────────────────────────────────────
  const fetchGroups = async () => {
    console.warn('fetchGroups: no ERP endpoint for savings-scheme groups — returning empty list.');
    return [];
  };

  const fetchMemberDetails = async (mgroup, member_no) => {
    throw new Error('Scheme member lookup by group/member number is not available in the ERP API yet.');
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