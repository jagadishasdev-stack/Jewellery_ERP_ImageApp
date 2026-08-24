// googleSheetsOrderSync.js
//
// Pushes order data to the Apps Script Web App deployed on the same
// Google Sheet used for STOCK/CUSTOMER/SLAB import (see
// googleSheetsImport.js). The script appends a new row to the
// "ORDERS" tab, or — if a row with the same Order No already exists —
// overwrites that row in place. So we call this:
//   - once when an order is finalized (creates the row)
//   - again every time the order is edited & saved (updates the row)

// 1. Paste the "Web app URL" from your Apps Script deployment here.
// const ORDERS_WEBAPP_URL =
//   "https://script.google.com/macros/s/AKfycbxn8b8R9W-kp31tTq2BgZzOQEyH6mCk7VDaIucG-6pbkJBPHkBbDLziHuLHnfcUUMaz/exec";

/**
 * Build the payload shape doPost() expects, from a "full order" object
 * (the shape returned by getOrderWithItems()).
 */

export function resolveOrdersWebAppUrl(value) {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://script.google.com/macros/s/${trimmed}/exec`;
}
export function buildOrderSyncPayload(fullOrder, exhibitionNameOverride) {
  const items = fullOrder?.items || [];
  const pcs = items.reduce((s, i) => s + (Number(i.pcs) || 1), 0);
  const grossWeight = items.reduce(
    (s, i) => s + (Number(i.gross_weight) || 0),
    0,
  );
  const netWeight = items.reduce((s, i) => s + (Number(i.net_weight) || 0), 0);

  return {
    orderNo: fullOrder?.order_no || "",
    exhibitionName: exhibitionNameOverride || fullOrder?.exhibition_name || "",
    date: fullOrder?.created_at
      ? new Date(fullOrder.created_at).toLocaleDateString("en-IN")
      : "",
    pcs,
    grossWeight: Number(grossWeight.toFixed(3)),
    netWeight: Number(netWeight.toFixed(3)),
    customerName: fullOrder?.customer_name || "",
    phoneNo: fullOrder?.customer_mobile || "",
    address: fullOrder?.customer_city || fullOrder?.customer_slab || "",
    status: fullOrder?.order_status || fullOrder?.status || "",
    remark: fullOrder?.remark || "",
  };
}

/**
 * POST the payload to the Apps Script endpoint. Never throws — a
 * sheet-sync failure should never block order creation/editing in the
 * app itself, so errors are logged and swallowed by the caller.
 */
export async function syncOrderToGoogleSheet(payload, sheetWriteLink) {
  const webAppUrl = resolveOrdersWebAppUrl(sheetWriteLink);
  if (!webAppUrl) {
    console.warn(
      "[OrdersSync] No sheet_write_link configured for this license — skipping sheet sync.",
    );
    return { ok: false, error: "not_configured" };
  }
  try {
    const res = await fetch(webAppUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!json || json.ok !== true) {
      console.warn("[OrdersSync] Sync responded with failure:", json);
      return json || { ok: false, error: "bad_response" };
    }
    console.log(
      `[OrdersSync] Order ${payload.orderNo} synced (updated=${json.updated})`,
    );
    return json;
  } catch (err) {
    console.warn("[OrdersSync] Sync request failed:", err);
    return { ok: false, error: String(err) };
  }
}
