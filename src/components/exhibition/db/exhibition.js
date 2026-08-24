import { CapacitorSQLite, SQLiteConnection } from "@capacitor-community/sqlite";
import { restoreImportedDataIfEmpty } from "./exhibitionBackup";

const sqlite = new SQLiteConnection(CapacitorSQLite);
let exhibitionDB = null;

export async function initExhibitionDB() {
  exhibitionDB = await sqlite.createConnection(
    "exhibition_management",
    false,
    "no-encryption",
    1,
    false,
  );
  await exhibitionDB.open();

  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS staff (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      active     INTEGER DEFAULT 1,
      is_admin   INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS exhibition (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      active     INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Stock table – added "order_count" column (counter) and keep "sold" for backward compatibility
  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS stock (
      id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      tag_no               TEXT UNIQUE NOT NULL,
      pcs                  INTEGER DEFAULT 1,
      item_name            TEXT,
      design_name          TEXT,
      purity_kt            TEXT,
      gross_weight         REAL DEFAULT 0,
      less_weight          REAL DEFAULT 0,
      net_weight           REAL DEFAULT 0,
      brand_name           TEXT,
      making_charge_per_gm REAL DEFAULT 0,
      stone_amount         REAL DEFAULT 0,
      hallmark             TEXT,
      mfg_code             TEXT,
      karigar_name         TEXT,
      mrp                  REAL DEFAULT 0,
      image_paths          TEXT DEFAULT '[]',
      image_urls           TEXT DEFAULT '[]',
      sold                 INTEGER DEFAULT 0,
      order_count          INTEGER DEFAULT 0,
      created_at           TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at           TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Add missing columns for existing databases (idempotent) – these remain for backward compatibility
  try {
    await exhibitionDB.execute(
      `ALTER TABLE stock ADD COLUMN image_urls TEXT DEFAULT '[]'`,
    );
  } catch (e) {}
  try {
    await exhibitionDB.execute(
      `ALTER TABLE stock ADD COLUMN sold INTEGER DEFAULT 0`,
    );
  } catch (e) {}
  try {
    await exhibitionDB.execute(
      `ALTER TABLE stock ADD COLUMN order_count INTEGER DEFAULT 0`,
    );
  } catch (e) {}

  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS customer (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      party_name   TEXT NOT NULL,
      company_name TEXT,
      mobile_no    TEXT,
      city         TEXT,
      slab_name    TEXT,
      created_at   TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS slab (
      id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      applicable_party     TEXT,
      applicable_item      TEXT,
      applicable_design    TEXT,
      brand_name           TEXT,
      purity_touch         TEXT,
      making_charge_per_gm REAL DEFAULT 0,
      weight_from          REAL DEFAULT 0,
      weight_to            REAL DEFAULT 0,
      created_at           TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Orders table – now includes pdf_path column
  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS orders (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no      TEXT UNIQUE NOT NULL,
      exhibition_id INTEGER,
      staff_id      INTEGER,
      customer_id   INTEGER,
      status        TEXT DEFAULT 'draft',
      notes         TEXT DEFAULT '',
      pdf_path      TEXT DEFAULT '',
      order_status  TEXT DEFAULT 'Not Action',
      remark        TEXT DEFAULT '',
      created_at    TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at    TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS order_items (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id    INTEGER NOT NULL,
      stock_id    INTEGER NOT NULL,
      tag_no      TEXT NOT NULL,
      item_name   TEXT,
      design_name TEXT,
      purity_kt   TEXT,
      net_weight  REAL DEFAULT 0,
      mrp         REAL DEFAULT 0,
      va_percent REAL DEFAULT 0,
      created_at  TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(order_id) REFERENCES orders(id)
    )
  `);

  await exhibitionDB.execute(`
    CREATE TABLE IF NOT EXISTS license_info (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    license_id      INTEGER,
    licensecol      TEXT,
    customer_name   TEXT,
    customer_place  TEXT,
    customer_mobile TEXT,
    license_date    TEXT,
    serve_ip        TEXT,
    sheet_link      TEXT,
    sheet_write_link TEXT,
    is_mobile       INTEGER DEFAULT 0,
    saved_at        TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  try {
    await exhibitionDB.execute(
      `ALTER TABLE order_items ADD COLUMN va_percent REAL DEFAULT 0`,
    );
  } catch (e) {}

  try {
    await exhibitionDB.execute(
      `ALTER TABLE orders ADD COLUMN order_status TEXT DEFAULT 'Not Action'`,
    );
  } catch (e) {}
  try {
    await exhibitionDB.execute(
      `ALTER TABLE orders ADD COLUMN remark TEXT DEFAULT ''`,
    );
  } catch (e) {}
  try {
    await exhibitionDB.execute(
      `ALTER TABLE license_info ADD COLUMN sheet_link TEXT`,
    );
  } catch (e) {}
  try {
    await exhibitionDB.execute(
      `ALTER TABLE license_info ADD COLUMN sheet_write_link TEXT`,
    );
  } catch (e) {}

  // Indexes
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_staff_active ON staff(active)`,
  );
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_exhibition_active ON exhibition(active)`,
  );
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_stock_tag_no ON stock(tag_no)`,
  );
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_stock_item_name ON stock(item_name)`,
  );
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_customer_party ON customer(party_name)`,
  );
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
  );
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_stock_sold ON stock(sold)`,
  );
  await exhibitionDB.execute(
    `CREATE INDEX IF NOT EXISTS idx_stock_order_count ON stock(order_count)`,
  );

  // Safety net: if the DB came up with no imported data (e.g. fresh
  // install, reinstall, or storage was cleared by the OS), restore
  // stock/customer/slab from the last backup written by the import flow.
  // No-op if data already exists.
  try {
    const restoreResult = await restoreImportedDataIfEmpty(exhibitionDB);
    if (restoreResult.restored) {
      console.log(
        "✓ Restored imported data from backup:",
        restoreResult.counts,
      );
    }
  } catch (err) {
    console.warn("Backup restore check failed (non-fatal):", err);
  }

  return exhibitionDB;
}

export function getExhibitionDB() {
  if (!exhibitionDB) {
    throw new Error(
      "Exhibition DB not initialized. Call initExhibitionDB() first.",
    );
  }
  return exhibitionDB;
}
