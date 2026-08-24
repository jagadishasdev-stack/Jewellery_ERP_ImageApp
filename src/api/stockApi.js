/**
 * Live ERP stock/catalog API — replaces the old local, Excel-imported
 * SQLite catalog (exhibitionQueries.js) that StockPage.js used to read
 * from. This talks to the real tbl_ornament_master data through the same
 * routes the admin panel uses (server/src/routes/ornaments.js and
 * productCatalog.js) — so "current stock" here means the actual live
 * inventory, sold items included when asked for, real barcode fields,
 * and a real image upload that lands in tbl_product_images.
 */
import erpApi from "./erpApi";

// erpApi's baseURL already ends in /api — images are served from the
// server's origin at /uploads/..., not under /api, so strip it back off.
const ERP_ORIGIN = (erpApi.defaults.baseURL || "").replace(/\/api\/?$/, "");

export const toAbsoluteImageUrl = (relativeUrl) => {
  if (!relativeUrl) return null;
  if (/^https?:\/\//i.test(relativeUrl)) return relativeUrl;
  return `${ERP_ORIGIN}${relativeUrl}`;
};

// soldFilter: undefined = all, true = sold only, false = current/available only
export const listStock = ({ page = 1, limit = 20, search = "", soldFilter } = {}) => {
  const params = { page, limit };
  if (search) params.search = search;
  if (soldFilter !== undefined) params.isSold = soldFilter;
  return erpApi.get("/ornaments", { params }).then((r) => r.data.data); // { items, total, page, limit }
};

export const getStockDetail = (articleNumber) =>
  erpApi.get(`/catalog/item/${encodeURIComponent(articleNumber)}`).then((r) => r.data.data);

export const uploadStockImage = (ornamentId, blob, { isPrimary = false } = {}) => {
  const form = new FormData();
  form.append("image", blob, `stock_${ornamentId}_${Date.now()}.jpg`);
  form.append("ornament_id", ornamentId);
  form.append("sort_order", isPrimary ? 0 : 1);
  return erpApi.post("/catalog/upload-image", form, {
    headers: { "Content-Type": "multipart/form-data" },
  }).then((r) => r.data.data);
};

export const setPrimaryImage = (imageId, ornamentId) =>
  erpApi.put(`/catalog/images/${imageId}/set-primary`, { ornament_id: ornamentId }).then((r) => r.data.data);

export const deleteStockImage = (imageId) =>
  erpApi.delete(`/catalog/images/${imageId}`).then((r) => r.data.data);
