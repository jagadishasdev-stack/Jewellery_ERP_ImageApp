import { getExhibitionDB } from "./exhibition";
import { downloadImagesForStock } from "../imageUtils";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { clearUriCache } from "../imageUtils";
import { VA_MODE } from "../vaSettings";

// ======================================================
//  STAFF QUERIES
// ======================================================
export async function getAllStaff() {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM staff ORDER BY name");
  return res.values || [];
}

export async function getActiveStaff() {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM staff WHERE active = 1 ORDER BY name",
  );
  return res.values || [];
}

export async function getStaffById(id) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM staff WHERE id = ?", [id]);
  return res.values?.[0] || null;
}

export async function searchStaff(keyword) {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM staff WHERE name LIKE ? ORDER BY name LIMIT 50",
    [`%${keyword}%`],
  );
  return res.values || [];
}

export async function createStaff(name, isAdmin = 0) {
  const db = getExhibitionDB();
  const res = await db.run(
    "INSERT INTO staff (name, active, is_admin) VALUES (?, 1, ?)",
    [name.trim(), isAdmin ? 1 : 0],
  );
  return res.changes?.lastId || null;
}

export async function updateStaff(id, name, active, isAdmin) {
  const db = getExhibitionDB();
  await db.run(
    "UPDATE staff SET name = ?, active = ?, is_admin = ? WHERE id = ?",
    [name.trim(), active ? 1 : 0, isAdmin ? 1 : 0, id],
  );
  return true;
}

export async function deleteStaff(id) {
  const db = getExhibitionDB();
  await db.run("DELETE FROM staff WHERE id = ?", [id]);
  return true;
}

export async function toggleStaffActive(id) {
  const db = getExhibitionDB();
  await db.run("UPDATE staff SET active = NOT active WHERE id = ?", [id]);
  return await getStaffById(id);
}

// ======================================================
//  EXHIBITION QUERIES
// ======================================================
export async function ensureStockImages(tagNo) {
  const stock = await getStockByTagNo(tagNo);
  if (!stock) return [];
  let imagePaths = JSON.parse(stock.image_paths || "[]");
  const imageUrls = JSON.parse(stock.image_urls || "[]");
  if (imageUrls.length === 0) return [];

  if (imagePaths.length === imageUrls.length && imagePaths.every((p) => p)) {
    return imagePaths;
  }

  const newPaths = await downloadImagesForStock(imageUrls, tagNo);
  const db = getExhibitionDB();
  await db.run(`UPDATE stock SET image_paths = ? WHERE tag_no = ?`, [
    JSON.stringify(newPaths),
    tagNo,
  ]);
  return newPaths;
}

export async function getAllExhibitions() {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM exhibition ORDER BY created_at DESC",
  );
  return res.values || [];
}

export async function getActiveExhibition() {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM exhibition WHERE active = 1 LIMIT 1",
  );
  return res.values?.[0] || null;
}

export async function getExhibitionById(id) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM exhibition WHERE id = ?", [id]);
  return res.values?.[0] || null;
}

export async function createExhibition(name) {
  const db = getExhibitionDB();
  const res = await db.run(
    "INSERT INTO exhibition (name, active) VALUES (?, 0)",
    [name.trim()],
  );
  return res.changes?.lastId || null;
}

export async function updateExhibition(id, name) {
  const db = getExhibitionDB();
  await db.run("UPDATE exhibition SET name = ? WHERE id = ?", [
    name.trim(),
    id,
  ]);
  return true;
}

export async function deleteExhibition(id) {
  const db = getExhibitionDB();
  await db.run("DELETE FROM exhibition WHERE id = ?", [id]);
  return true;
}

export async function setActiveExhibition(id) {
  const db = getExhibitionDB();
  await db.run("UPDATE exhibition SET active = 0");
  await db.run("UPDATE exhibition SET active = 1 WHERE id = ?", [id]);
  return await getExhibitionById(id);
}

export async function toggleExhibitionActive(id) {
  const db = getExhibitionDB();
  const current = await getExhibitionById(id);
  if (!current) return null;
  if (current.active === 0) {
    return await setActiveExhibition(id);
  } else {
    await db.run("UPDATE exhibition SET active = 0 WHERE id = ?", [id]);
    return await getExhibitionById(id);
  }
}

// ======================================================
//  STOCK QUERIES
// ======================================================
export async function getAllStock(limit = 50, offset = 0) {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM stock ORDER BY created_at DESC LIMIT ? OFFSET ?",
    [limit, offset],
  );
  return res.values || [];
}

export async function getStockCount() {
  const db = getExhibitionDB();
  const res = await db.query("SELECT COUNT(*) as count FROM stock");
  return res.values?.[0]?.count || 0;
}

export async function getStockByTagNo(tagNo) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM stock WHERE tag_no = ?", [tagNo]);
  return res.values?.[0] || null;
}

export async function getStockById(id) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM stock WHERE id = ?", [id]);
  return res.values?.[0] || null;
}

export async function searchStock(keyword, limit = 50) {
  const db = getExhibitionDB();
  const like = `%${keyword}%`;
  const res = await db.query(
    `SELECT * FROM stock
     WHERE tag_no       LIKE ?
        OR item_name    LIKE ?
        OR design_name  LIKE ?
        OR brand_name   LIKE ?
        OR karigar_name LIKE ?
        OR mfg_code     LIKE ?
     ORDER BY tag_no
     LIMIT ?`,
    [like, like, like, like, like, like, limit],
  );
  return res.values || [];
}

export async function filterStock({
  itemName = null,
  purityKt = null,
  brandName = null,
  limit = 50,
  offset = 0,
} = {}) {
  const db = getExhibitionDB();
  const conditions = [];
  const params = [];
  if (itemName) {
    conditions.push("item_name LIKE ?");
    params.push(`%${itemName}%`);
  }
  if (purityKt) {
    conditions.push("purity_kt = ?");
    params.push(purityKt);
  }
  if (brandName) {
    conditions.push("brand_name LIKE ?");
    params.push(`%${brandName}%`);
  }
  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  params.push(limit, offset);
  const res = await db.query(
    `SELECT * FROM stock ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    params,
  );
  return res.values || [];
}

export async function createStock({
  tag_no,
  pcs = 1,
  item_name = "",
  design_name = "",
  purity_kt = "",
  gross_weight = 0,
  less_weight = 0,
  net_weight = 0,
  brand_name = "",
  making_charge_per_gm = 0,
  stone_amount = 0,
  hallmark = "",
  mfg_code = "",
  karigar_name = "",
  mrp = 0,
  image_paths = [],
}) {
  const db = getExhibitionDB();
  const res = await db.run(
    `INSERT INTO stock (tag_no, pcs, item_name, design_name, purity_kt, gross_weight, less_weight, net_weight, brand_name, making_charge_per_gm, stone_amount, hallmark, mfg_code, karigar_name, mrp, image_paths)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tag_no.trim(),
      pcs,
      item_name.trim(),
      design_name.trim(),
      purity_kt.trim(),
      gross_weight,
      less_weight,
      net_weight,
      brand_name.trim(),
      making_charge_per_gm,
      stone_amount,
      hallmark.trim(),
      mfg_code.trim(),
      karigar_name.trim(),
      mrp,
      JSON.stringify(image_paths),
    ],
  );
  return res.changes?.lastId || null;
}

export async function updateStock(tagNo, fields = {}) {
  const db = getExhibitionDB();
  const allowed = [
    "pcs",
    "item_name",
    "design_name",
    "purity_kt",
    "gross_weight",
    "less_weight",
    "net_weight",
    "brand_name",
    "making_charge_per_gm",
    "stone_amount",
    "hallmark",
    "mfg_code",
    "karigar_name",
    "mrp",
    "image_paths",
  ];
  const setClauses = [];
  const params = [];
  for (const key of allowed) {
    if (key in fields) {
      setClauses.push(`${key} = ?`);
      params.push(
        key === "image_paths" ? JSON.stringify(fields[key]) : fields[key],
      );
    }
  }
  if (setClauses.length === 0) return false;
  setClauses.push("updated_at = CURRENT_TIMESTAMP");
  params.push(tagNo);
  await db.run(
    `UPDATE stock SET ${setClauses.join(", ")} WHERE tag_no = ?`,
    params,
  );
  return true;
}

async function deleteStockImages(tagNo) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT image_paths FROM stock WHERE tag_no = ?", [
    tagNo,
  ]);
  const raw = res.values?.[0]?.image_paths;
  if (!raw) return;
  let paths = [];
  try {
    paths = JSON.parse(raw);
  } catch {
    return;
  }
  for (const path of paths) {
    if (!path) continue;
    try {
      await Filesystem.deleteFile({ path, directory: Directory.Documents });
    } catch (e) {
      console.warn("Could not delete image file:", path, e);
    }
  }
}

export async function deleteStock(tagNo) {
  await deleteStockImages(tagNo);
  const db = getExhibitionDB();
  await db.run("DELETE FROM stock WHERE tag_no = ?", [tagNo]);
  return true;
}

export async function getStockImages(tagNo) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT image_paths FROM stock WHERE tag_no = ?", [
    tagNo,
  ]);
  const raw = res.values?.[0]?.image_paths || "[]";
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

// ======================================================
//  CUSTOMER QUERIES
// ======================================================
export async function getAllCustomers(limit = 50, offset = 0) {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM customer ORDER BY party_name LIMIT ? OFFSET ?",
    [limit, offset],
  );
  return res.values || [];
}

export async function getCustomerCount() {
  const db = getExhibitionDB();
  const res = await db.query("SELECT COUNT(*) as count FROM customer");
  return res.values?.[0]?.count || 0;
}

export async function getCustomerById(id) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM customer WHERE id = ?", [id]);
  return res.values?.[0] || null;
}

export async function searchCustomers(keyword, limit = 50) {
  const db = getExhibitionDB();
  const like = `%${keyword}%`;
  const res = await db.query(
    `SELECT * FROM customer
     WHERE party_name   LIKE ?
        OR company_name LIKE ?
        OR mobile_no    LIKE ?
        OR city         LIKE ?
     ORDER BY party_name
     LIMIT ?`,
    [like, like, like, like, limit],
  );
  return res.values || [];
}

export async function getCustomersBySlab(slabName) {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM customer WHERE slab_name = ? ORDER BY party_name",
    [slabName],
  );
  return res.values || [];
}

export async function createCustomer({
  party_name,
  company_name = "",
  mobile_no = "",
  city = "",
  slab_name = "",
}) {
  const db = getExhibitionDB();
  const res = await db.run(
    `INSERT INTO customer (party_name, company_name, mobile_no, city, slab_name) VALUES (?, ?, ?, ?, ?)`,
    [
      party_name.trim(),
      company_name.trim(),
      mobile_no.trim(),
      city.trim(),
      slab_name.trim(),
    ],
  );
  return res.changes?.lastId || null;
}

export async function updateCustomer(
  id,
  { party_name, company_name, mobile_no, city, slab_name },
) {
  const db = getExhibitionDB();
  await db.run(
    `UPDATE customer SET party_name = ?, company_name = ?, mobile_no = ?, city = ?, slab_name = ? WHERE id = ?`,
    [
      party_name.trim(),
      company_name.trim(),
      mobile_no.trim(),
      city.trim(),
      slab_name.trim(),
      id,
    ],
  );
  return true;
}

export async function deleteCustomer(id) {
  const db = getExhibitionDB();
  await db.run("DELETE FROM customer WHERE id = ?", [id]);
  return true;
}

// ======================================================
//  SLAB QUERIES
// ======================================================
export async function getAllSlabs() {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM slab ORDER BY applicable_party, weight_from",
  );
  return res.values || [];
}

export async function getSlabById(id) {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM slab WHERE id = ?", [id]);
  return res.values?.[0] || null;
}

export async function getSlabsByParty(partyName) {
  const db = getExhibitionDB();
  const res = await db.query(
    `SELECT * FROM slab WHERE applicable_party = ? OR applicable_party = '' OR applicable_party IS NULL ORDER BY weight_from`,
    [partyName],
  );
  return res.values || [];
}

export async function getApplicableSlab({
  partyName,
  itemName,
  designName,
  brandName,
  purityTouch,
  netWeight,
}) {
  const db = getExhibitionDB();
  const res = await db.query(
    `SELECT * FROM slab
     WHERE (applicable_party  = ? OR applicable_party  = '' OR applicable_party  IS NULL)
       AND (applicable_item   = ? OR applicable_item   = '' OR applicable_item   IS NULL)
       AND (applicable_design = ? OR applicable_design = '' OR applicable_design IS NULL)
       AND (brand_name        = ? OR brand_name        = '' OR brand_name        IS NULL)
       AND (purity_touch      = ? OR purity_touch      = '' OR purity_touch      IS NULL)
       AND (weight_from = 0 OR weight_from <= ?)
       AND (weight_to   = 0 OR weight_to   >= ?)
     ORDER BY
       applicable_party  DESC,
       applicable_item   DESC,
       applicable_design DESC,
       brand_name        DESC,
       purity_touch      DESC
     LIMIT 1`,
    [
      partyName,
      itemName,
      designName,
      brandName,
      purityTouch,
      netWeight,
      netWeight,
    ],
  );
  return res.values?.[0] || null;
}

export async function createSlab({
  applicable_party = "",
  applicable_item = "",
  applicable_design = "",
  brand_name = "",
  purity_touch = "",
  making_charge_per_gm = 0,
  weight_from = 0,
  weight_to = 0,
}) {
  const db = getExhibitionDB();
  const res = await db.run(
    `INSERT INTO slab (applicable_party, applicable_item, applicable_design, brand_name, purity_touch, making_charge_per_gm, weight_from, weight_to) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      applicable_party.trim(),
      applicable_item.trim(),
      applicable_design.trim(),
      brand_name.trim(),
      purity_touch.trim(),
      making_charge_per_gm,
      weight_from,
      weight_to,
    ],
  );
  return res.changes?.lastId || null;
}

export async function updateSlab(
  id,
  {
    applicable_party,
    applicable_item,
    applicable_design,
    brand_name,
    purity_touch,
    making_charge_per_gm,
    weight_from,
    weight_to,
  },
) {
  const db = getExhibitionDB();
  await db.run(
    `UPDATE slab SET applicable_party = ?, applicable_item = ?, applicable_design = ?, brand_name = ?, purity_touch = ?, making_charge_per_gm = ?, weight_from = ?, weight_to = ? WHERE id = ?`,
    [
      applicable_party.trim(),
      applicable_item.trim(),
      applicable_design.trim(),
      brand_name.trim(),
      purity_touch.trim(),
      making_charge_per_gm,
      weight_from,
      weight_to,
      id,
    ],
  );
  return true;
}

export async function deleteSlab(id) {
  const db = getExhibitionDB();
  await db.run("DELETE FROM slab WHERE id = ?", [id]);
  return true;
}

// ======================================================
//  ORDER QUERIES (with order_count increment, no sold check)
// ======================================================

export async function getNextOrderNumber(exhibitionId, exhibitionName) {
  const db = getExhibitionDB();
  const sanitized = (exhibitionName || "EXH")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 10);
  const prefix = `${sanitized}-`;
  const res = await db.query(
    `SELECT order_no FROM orders WHERE order_no LIKE ? ORDER BY order_no DESC LIMIT 1`,
    [`${prefix}%`],
  );
  let nextNum = 1;
  if (res.values && res.values.length > 0) {
    const last = res.values[0].order_no;
    const match = last.match(/\d+$/);
    if (match) nextNum = parseInt(match[0], 10) + 1;
  }
  const padded = nextNum.toString().padStart(4, "0");
  return `${prefix}${padded}`;
}

export async function createOrder({
  order_no,
  exhibition_id,
  staff_id,
  customer_id,
  notes = "",
}) {
  const db = getExhibitionDB();
  const res = await db.run(
    `INSERT INTO orders (order_no, exhibition_id, staff_id, customer_id, notes, status) VALUES (?, ?, ?, ?, ?, 'draft')`,
    [order_no, exhibition_id, staff_id, customer_id, notes],
  );
  return { id: res.changes?.lastId, order_no };
}

export async function initOrderTable() {
  const db = getExhibitionDB();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS orders (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no     TEXT UNIQUE NOT NULL,
      exhibition_id INTEGER,
      staff_id     INTEGER,
      customer_id  INTEGER,
      status       TEXT DEFAULT 'draft',
      notes        TEXT DEFAULT '',
      created_at   TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at   TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS order_items (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id   INTEGER NOT NULL,
      stock_id   INTEGER NOT NULL,
      tag_no     TEXT NOT NULL,
      item_name  TEXT,
      design_name TEXT,
      purity_kt  TEXT,
      net_weight REAL DEFAULT 0,
      mrp        REAL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(order_id) REFERENCES orders(id)
    )
  `);
}

// ✅ Removed sold check – same tag can be ordered by multiple customers
export async function addItemToOrder(order_id, stockItem) {
  const db = getExhibitionDB();
  const res = await db.run(
    `INSERT INTO order_items (order_id, stock_id, tag_no, item_name, design_name, purity_kt, net_weight, mrp)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      order_id,
      stockItem.id,
      stockItem.tag_no,
      stockItem.item_name,
      stockItem.design_name,
      stockItem.purity_kt,
      stockItem.net_weight,
      stockItem.mrp,
    ],
  );
  return res.changes?.lastId || null;
}

export async function removeItemFromOrder(order_item_id) {
  const db = getExhibitionDB();
  await db.run("DELETE FROM order_items WHERE id = ?", [order_item_id]);
  return true;
}

export async function getOrderItems(order_id) {
  const db = getExhibitionDB();
  const res = await db.query(
    "SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at",
    [order_id],
  );
  return res.values || [];
}

// ✅ Increment order_count instead of marking as sold
// export async function finalizeOrder(order_id) {
//   const db = getExhibitionDB();
//   await db.run(
//     "UPDATE orders SET status = 'finalized', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
//     [order_id],
//   );
//   await db.run(
//     `UPDATE stock SET order_count = order_count + 1
//      WHERE id IN (SELECT stock_id FROM order_items WHERE order_id = ?)`,
//     [order_id],
//   );
//   return true;
// }
export async function finalizeOrder(order_id, pdfPath = "") {
  const db = getExhibitionDB();
  await db.run(
    `UPDATE orders SET status = 'finalized', pdf_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [pdfPath, order_id],
  );
  await db.run(
    `UPDATE stock SET order_count = order_count + 1 
     WHERE id IN (SELECT stock_id FROM order_items WHERE order_id = ?)`,
    [order_id],
  );
  return true;
}

export async function getAllOrders(limit = 50, offset = 0) {
  const db = getExhibitionDB();
  const res = await db.query(
    `SELECT o.*, s.name as staff_name, c.party_name as customer_name, e.name as exhibition_name
     FROM orders o
     LEFT JOIN staff s ON o.staff_id = s.id
     LEFT JOIN customer c ON o.customer_id = c.id
     LEFT JOIN exhibition e ON o.exhibition_id = e.id
     ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    [limit, offset],
  );
  return res.values || [];
}

// ============================================================================
// UPDATE this query in your exhibitionQueries.js file
// ============================================================================

// export async function getOrderWithItems(orderId) {
//   const db = getExhibitionDB();
//   const orderRes = await db.query(
//     `SELECT o.*,
//             s.name as staff_name,
//             c.party_name as customer_name,
//             c.mobile_no as customer_mobile,
//             c.slab_name as customer_slab,
//             e.name as exhibition_name
//      FROM orders o
//      LEFT JOIN staff s ON o.staff_id = s.id
//      LEFT JOIN customer c ON o.customer_id = c.id
//      LEFT JOIN exhibition e ON o.exhibition_id = e.id
//      WHERE o.id = ?`,
//     [orderId],
//   );

//   order.items = itemsRes.values || [];
//   return order;
// }
export async function getOrderWithItems(orderId) {
  const db = getExhibitionDB();
  const orderRes = await db.query(
    `SELECT o.*, o.pdf_path, 
            s.name as staff_name, 
            c.party_name as customer_name,
            c.mobile_no as customer_mobile, 
            c.city as customer_city,
            c.slab_name as customer_slab,
            
            e.name as exhibition_name
     FROM orders o
     LEFT JOIN staff s ON o.staff_id = s.id
     LEFT JOIN customer c ON o.customer_id = c.id
     LEFT JOIN exhibition e ON o.exhibition_id = e.id
     WHERE o.id = ?`,
    [orderId],
  );
  const order = orderRes.values?.[0];
  if (!order) return null;
  const itemsRes = await db.query(
    `SELECT oi.*, 
            st.image_paths, 
            st.brand_name,
            st.making_charge_per_gm,
            st.stone_amount,
            st.design_name,
            st.purity_kt,
            st.gross_weight,
            st.net_weight as stock_net_weight,
            st.pcs
     FROM order_items oi
     JOIN stock st ON oi.stock_id = st.id
     WHERE oi.order_id = ?`,
    [orderId],
  );
  order.items = itemsRes.values || [];
  return order;
}

// ======================================================
//  VA% HELPER (used in order creation)
// ======================================================

export async function getVAPercent({
  mode,
  customerSlabName,
  customerPartyName,
  brandName,
  itemName,
  designName,
}) {
  if (mode === VA_MODE.ITEM_DESIGN) {
    return getVAPercentForItemDesign(
      customerSlabName,
      customerPartyName,
      itemName,
      designName,
    );
  }
  return getVAPercentForBrand(customerSlabName, customerPartyName, brandName);
}

export async function getVAPercentForBrand(
  customerSlabName,
  customerPartyName,
  brandName,
) {
  if (!brandName) return 0;
  const trimmedBrand = brandName.trim(); // NEW

  const db = getExhibitionDB();
  let matchValue = null;

  // Step 1: If customer has a slab name, try that first
  if (customerSlabName && customerSlabName.trim() !== "") {
    const res = await db.query(
      `SELECT purity_touch FROM slab 
       WHERE applicable_party COLLATE NOCASE = ? 
         AND brand_name COLLATE NOCASE = ? 
       LIMIT 1`,
      [customerSlabName.trim(), brandName],
    );
    if (res.values?.[0]?.purity_touch !== undefined) {
      matchValue = res.values[0].purity_touch;
    }
  }

  // Step 2: If not found (or no slab name), try customer's party name
  if (
    matchValue === null &&
    customerPartyName &&
    customerPartyName.trim() !== ""
  ) {
    const res = await db.query(
      `SELECT purity_touch FROM slab 
       WHERE applicable_party COLLATE NOCASE = ? 
         AND brand_name COLLATE NOCASE = ? 
       LIMIT 1`,
      [customerPartyName.trim(), brandName],
    );
    if (res.values?.[0]?.purity_touch !== undefined) {
      matchValue = res.values[0].purity_touch;
    }
  }

  return matchValue !== null ? parseFloat(matchValue) : 0;
}

export async function getVAPercentForItemDesign(
  customerSlabName,
  customerPartyName,
  itemName,
  designName,
) {
  if (!itemName && !designName) return 0;
  const db = getExhibitionDB();
  let matchValue = null;

  if (customerSlabName && customerSlabName.trim() !== "") {
    const res = await db.query(
      `SELECT purity_touch FROM slab 
       WHERE applicable_party COLLATE NOCASE = ? 
         AND applicable_item COLLATE NOCASE = ?
         AND applicable_design COLLATE NOCASE = ?
       LIMIT 1`,
      [customerSlabName.trim(), itemName || "", designName || ""],
    );
    if (res.values?.[0]?.purity_touch !== undefined) {
      matchValue = res.values[0].purity_touch;
    }
  }

  if (
    matchValue === null &&
    customerPartyName &&
    customerPartyName.trim() !== ""
  ) {
    const res = await db.query(
      `SELECT purity_touch FROM slab 
       WHERE applicable_party COLLATE NOCASE = ? 
         AND applicable_item COLLATE NOCASE = ?
         AND applicable_design COLLATE NOCASE = ?
       LIMIT 1`,
      [customerPartyName.trim(), itemName || "", designName || ""],
    );
    if (res.values?.[0]?.purity_touch !== undefined) {
      matchValue = res.values[0].purity_touch;
    }
  }

  return matchValue !== null ? parseFloat(matchValue) : 0;
}

export async function getAllStockTagNos() {
  const db = getExhibitionDB();
  const res = await db.query("SELECT tag_no FROM stock ORDER BY tag_no");
  return (res.values || []).map((row) => row.tag_no);
}

export async function deleteAllStock() {
  const db = getExhibitionDB();

  // Get count before deletion (for the return value)
  const countRes = await db.query("SELECT COUNT(*) as count FROM stock");
  const totalCount = countRes.values?.[0]?.count || 0;

  if (totalCount === 0) return 0;

  // 1. Delete all stock records in ONE SQL statement (instant)
  await db.run("DELETE FROM stock");

  // 2. Nuke the entire image directory at once instead of file-by-file
  try {
    await Filesystem.rmdir({
      path: "ExhibitionImages",
      directory: Directory.Documents,
      recursive: true, // deletes all contents in one shot
    });
  } catch (e) {
    console.warn("Could not delete ExhibitionImages dir:", e);
  }

  // 3. Re-create the empty directory so future downloads still work
  try {
    await Filesystem.mkdir({
      path: "ExhibitionImages",
      directory: Directory.Documents,
      recursive: true,
    });
  } catch (e) {
    console.warn("Could not recreate ExhibitionImages dir:", e);
  }

  // 4. Clear the in-memory URI cache
  clearUriCache(); // imported from imageUtils

  return totalCount;
}

export async function getTopPicksForExhibition(
  exhibitionId,
  minOrderCount = 5,
) {
  const db = getExhibitionDB();

  // Count how many times each stock item appears in the active exhibition's orders
  const exhibitionCountSubquery = exhibitionId
    ? `
    (SELECT COUNT(*) FROM order_items oi2
     JOIN orders o2 ON oi2.order_id = o2.id
     WHERE oi2.stock_id = st.id AND o2.exhibition_id = ${exhibitionId})
  `
    : `0`;

  const res = await db.query(
    `SELECT st.*, ${exhibitionCountSubquery} as exhibition_order_count
     FROM stock st
     WHERE st.order_count >= ?
     ORDER BY exhibition_order_count DESC, st.order_count DESC`,
    [minOrderCount],
  );
  return res.values || [];
}

// ======================================================
//  LICENSE INFO QUERIES
// ======================================================

export async function saveLicenseInfo(data) {
  const db = getExhibitionDB();
  await db.run("DELETE FROM license_info");
  const res = await db.run(
    `INSERT INTO license_info
      (license_id, licensecol, customer_name, customer_place, customer_mobile, license_date, serve_ip, sheet_link, sheet_write_link, is_mobile)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.idLicense,
      data.Licensecol,
      data.Customer_name,
      data.Customer_Place,
      data.Customer_mobile,
      data.LicensecDate,
      data.Serve_ip,
      data.sheet_link ?? null,
      data.sheet_write_link ?? null,
      data.ismobile ?? 0,
    ],
  );
  return res.changes?.lastId || null;
}

export async function getLicenseInfo() {
  const db = getExhibitionDB();
  const res = await db.query("SELECT * FROM license_info LIMIT 1");
  return res.values?.[0] || null;
}

export async function getIsMobile() {
  const info = await getLicenseInfo();
  return info?.is_mobile ?? 0;
}

export async function getSheetLink() {
  const info = await getLicenseInfo();
  const link = info?.sheet_link;
  return link && String(link).trim() ? String(link).trim() : null;
}

export async function getSheetWriteLink() {
  const info = await getLicenseInfo();
  const link = info?.sheet_write_link;
  return link && String(link).trim() ? String(link).trim() : null;
}

export async function updateOrderMeta(orderId, { order_status, remark }) {
  const db = getExhibitionDB();
  const setClauses = [];
  const params = [];
  if (order_status !== undefined) {
    setClauses.push("order_status = ?");
    params.push(order_status);
  }
  if (remark !== undefined) {
    setClauses.push("remark = ?");
    params.push(remark);
  }
  if (setClauses.length === 0) return false;
  setClauses.push("updated_at = CURRENT_TIMESTAMP");
  params.push(orderId);
  await db.run(
    `UPDATE orders SET ${setClauses.join(", ")} WHERE id = ?`,
    params,
  );
  return true;
}

export async function updateOrderItemVA(orderItemId, vaPercent) {
  const db = getExhibitionDB();
  await db.run("UPDATE order_items SET va_percent = ? WHERE id = ?", [
    vaPercent,
    orderItemId,
  ]);
  return true;
}

export async function updateOrderItemTouch(orderItemId, purityKt) {
  const db = getExhibitionDB();
  await db.run("UPDATE order_items SET purity_kt = ? WHERE id = ?", [
    purityKt,
    orderItemId,
  ]);
  return true;
}
