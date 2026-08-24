// exhibitionBackup.js
//
// Safety net for imported data (stock / customer / slab).
//
// The SQLite DB created by capacitor-community/sqlite already lives in the
// app's persistent storage, so a normal "tap Update" on the Play/App Store
// should not wipe it. But to guard against edge cases — manual reinstalls,
// aggressive OEM storage clearing, users clearing app data, etc. — this
// module mirrors the three imported tables out to a plain JSON file in the
// Documents directory after every successful import, and restores from
// that file automatically on next app startup if the DB tables come up
// empty (e.g. after a fresh/wiped install).
//
// This intentionally does NOT back up staff / exhibitions / orders, since
// those are live operational data the user actively manages in-app, not
// "imported" data. Restoring stale orders/staff over fresh state on every
// reinstall would be more harmful than helpful.

import { Filesystem, Directory } from "@capacitor/filesystem";

const BACKUP_FILE = "exhibition_data_backup.json";
const BACKUP_VERSION = 1;

/**
 * Snapshot the stock / customer / slab tables to a JSON file in
 * Documents. Called automatically after every successful import
 * (Google Sheets or Excel). Failure here is logged but never thrown —
 * a failed backup should never block or break the import itself.
 */
export async function backupImportedData(db) {
  try {
    const [stockRes, customerRes, slabRes] = await Promise.all([
      db.query("SELECT * FROM stock"),
      db.query("SELECT * FROM customer"),
      db.query("SELECT * FROM slab"),
    ]);

    const payload = {
      version: BACKUP_VERSION,
      backed_up_at: new Date().toISOString(),
      stock: stockRes.values || [],
      customer: customerRes.values || [],
      slab: slabRes.values || [],
    };

    await Filesystem.writeFile({
      path: BACKUP_FILE,
      data: JSON.stringify(payload),
      directory: Directory.Documents,
      recursive: true,
      encoding: "utf8",
    });

    console.log(
      `[Backup] Saved ${payload.stock.length} stock, ${payload.customer.length} customer, ` +
        `${payload.slab.length} slab row(s) to ${BACKUP_FILE}`,
    );
  } catch (err) {
    // Non-fatal — don't let a backup failure break the import flow.
    console.warn("[Backup] Failed to write backup file:", err);
  }
}

async function readBackupFile() {
  try {
    const result = await Filesystem.readFile({
      path: BACKUP_FILE,
      directory: Directory.Documents,
      encoding: "utf8",
    });
    return JSON.parse(result.data);
  } catch (err) {
    // No backup file yet, or unreadable — treat as "nothing to restore"
    return null;
  }
}

async function tableIsEmpty(db, tableName) {
  try {
    const res = await db.query(`SELECT COUNT(*) as count FROM ${tableName}`);
    return (res.values?.[0]?.count || 0) === 0;
  } catch {
    return true;
  }
}

function buildInsertStatements(tableName, columns, rows) {
  const placeholders = columns.map(() => "?").join(", ");
  return rows.map((row) => ({
    statement: `INSERT OR REPLACE INTO ${tableName} (${columns.join(", ")}) VALUES (${placeholders})`,
    values: columns.map((c) => (row[c] === undefined ? null : row[c])),
  }));
}

/**
 * Restore stock / customer / slab from the backup file, but ONLY if all
 * three tables are currently empty (i.e. this looks like a fresh/wiped
 * DB rather than a deliberate "delete all stock" the user did on
 * purpose). Safe to call on every app startup — it's a no-op once data
 * already exists.
 */
export async function restoreImportedDataIfEmpty(db) {
  try {
    const [stockEmpty, customerEmpty, slabEmpty] = await Promise.all([
      tableIsEmpty(db, "stock"),
      tableIsEmpty(db, "customer"),
      tableIsEmpty(db, "slab"),
    ]);

    // Only auto-restore when EVERYTHING is empty — this avoids
    // clobbering a deliberate partial clear (e.g. "Delete All Stock")
    // with stale backup data.
    if (!stockEmpty || !customerEmpty || !slabEmpty) {
      return { restored: false, reason: "tables not empty" };
    }

    const backup = await readBackupFile();
    if (!backup) {
      return { restored: false, reason: "no backup file" };
    }

    const stockColumns = [
      "tag_no",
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
      "image_urls",
      "sold",
      "order_count",
    ];
    const customerColumns = [
      "party_name",
      "company_name",
      "mobile_no",
      "city",
      "slab_name",
    ];
    const slabColumns = [
      "applicable_party",
      "applicable_item",
      "applicable_design",
      "brand_name",
      "purity_touch",
      "making_charge_per_gm",
      "weight_from",
      "weight_to",
    ];

    const statements = [
      ...buildInsertStatements("stock", stockColumns, backup.stock || []),
      ...buildInsertStatements(
        "customer",
        customerColumns,
        backup.customer || [],
      ),
      ...buildInsertStatements("slab", slabColumns, backup.slab || []),
    ];

    if (statements.length > 0) {
      await db.executeSet(statements, { transaction: true });
    }

    console.log(
      `[Backup] Restored ${backup.stock?.length || 0} stock, ` +
        `${backup.customer?.length || 0} customer, ${backup.slab?.length || 0} slab row(s) ` +
        `from backup (backed up at ${backup.backed_up_at}).`,
    );

    return {
      restored: true,
      counts: {
        stock: backup.stock?.length || 0,
        customer: backup.customer?.length || 0,
        slab: backup.slab?.length || 0,
      },
    };
  } catch (err) {
    console.warn("[Backup] Restore check failed:", err);
    return { restored: false, reason: "error", error: err.message };
  }
}
