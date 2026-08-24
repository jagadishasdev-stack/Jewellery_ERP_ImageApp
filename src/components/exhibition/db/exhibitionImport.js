import * as XLSX from "xlsx";
import { getExhibitionDB } from "./exhibition";
import { downloadImagesForStock, parseImagePaths } from "../imageUtils";
import { fetchAllExhibitionSheetTabs } from "./googleSheetsImport";
import { backupImportedData } from "./exhibitionBackup";

function getSheet(workbook, exactName) {
  if (workbook.Sheets[exactName]) return workbook.Sheets[exactName];
  const found = workbook.SheetNames.find(
    (n) => n.trim().toLowerCase() === exactName.toLowerCase(),
  );
  return found ? workbook.Sheets[found] : null;
}

// ─────────────────────────────────────────────────────────────────
// Case-insensitive / whitespace-tolerant field lookup.
//
// Excel headers and Google Sheets headers don't always match casing
// exactly (e.g. "name" vs "Name" vs " Name "). Row objects are keyed
// by the literal header text, and plain `row.name` lookups are
// case-sensitive, so a mismatch silently produces undefined → rows
// get skipped. This builds a normalized lookup map per row so any of
// the expected key spellings will match regardless of case/spacing.
// ─────────────────────────────────────────────────────────────────
function normalizeKey(key) {
  return String(key).trim().toLowerCase().replace(/\s+/g, "");
}

function buildNormalizedRow(row) {
  const map = {};
  for (const key of Object.keys(row)) {
    map[normalizeKey(key)] = row[key];
  }
  return map;
}

/**
 * Look up the first matching field from a row, trying each candidate
 * key case-insensitively (ignoring whitespace too).
 */
function getField(normalizedRow, candidateKeys, defaultValue = "") {
  for (const key of candidateKeys) {
    const val = normalizedRow[normalizeKey(key)];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return val;
    }
  }
  return defaultValue;
}

function getImageUrlsFromRow(row) {
  // row may have 'imageurl' (new) or 'image_urls' (old), any casing
  const nr = buildNormalizedRow(row);
  const raw = getField(nr, ["imageurl", "image_urls"]);
  if (!raw) return [];
  // if it's already a JSON array string, parse it; otherwise treat as single URL or comma-separated
  if (raw.trim().startsWith("[")) {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  // comma-separated URLs
  if (raw.includes(",")) {
    return raw
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);
  }
  // single URL
  return raw ? [raw] : [];
}

function getCell(row, possibleKeys, defaultValue = "") {
  for (const key of possibleKeys) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== "") {
      return row[key];
    }
  }
  return defaultValue;
}

// ─────────────────────────────────────────────────────────────────
//  STOCK SHEET – new column names mapped to DB fields
// ─────────────────────────────────────────────────────────────────
async function importStockSheet(db, rows, onProgress) {
  await db.execute("DELETE FROM stock");

  let inserted = 0;
  let skipped = 0;
  const seenTags = new Set();
  const statements = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const nr = buildNormalizedRow(r);

    // Map new column names (case-insensitive / whitespace-tolerant)
    const tagNo = String(getField(nr, ["tagno", "tag_no"])).trim();
    if (!tagNo || seenTags.has(tagNo)) {
      skipped++;
      continue;
    }
    seenTags.add(tagNo);

    const pcs = Number(getField(nr, ["pcs"], 1)) || 1;
    const itemName = String(getField(nr, ["itemtype"])).trim();
    const designName = String(getField(nr, ["design", "design_name"])).trim();
    const purityKt = String(getField(nr, ["touch", "purity_kt"])).trim();
    const grossWeight = Number(getField(nr, ["gross", "gross_weight"], 0)) || 0;
    const lessWeight = Number(getField(nr, ["less", "less_weight"], 0)) || 0;
    const netWeight = Number(getField(nr, ["net", "net_weight"], 0)) || 0;
    const brandName = String(getField(nr, ["brand", "brand_name"])).trim();
    const makingCharge =
      Number(getField(nr, ["mcpg", "making_charge_per_gm"], 0)) || 0;
    const stoneAmount =
      Number(getField(nr, ["stanamt", "stone_amount"], 0)) || 0;
    const hallmark = String(getField(nr, ["hm", "hallmark"])).trim();
    // Optional mfg_code / karigar_name – not present in new sheet, leave blank
    const mfgCode = String(getField(nr, ["mfg_code"])).trim();
    const karigarName = String(getField(nr, ["karigar_name"])).trim();
    const mrp = Number(getField(nr, ["mrp"], 0)) || 0; // not in new sheet, default 0

    const imageUrls = getImageUrlsFromRow(r);

    statements.push({
      statement: `INSERT OR REPLACE INTO stock (
        tag_no, pcs, item_name, design_name, purity_kt,
        gross_weight, less_weight, net_weight, brand_name,
        making_charge_per_gm, stone_amount, hallmark, mfg_code,
        karigar_name, mrp, image_urls, image_paths, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      values: [
        tagNo,
        pcs,
        itemName,
        designName,
        purityKt,
        grossWeight,
        lessWeight,
        netWeight,
        brandName,
        makingCharge,
        stoneAmount,
        hallmark,
        mfgCode,
        karigarName,
        mrp,
        JSON.stringify(imageUrls),
        JSON.stringify([]), // Start with empty image_paths
      ],
    });
    inserted++;
    if (onProgress && (i % 10 === 0 || i === rows.length - 1)) {
      onProgress({
        sheet: "STOCK",
        current: i + 1,
        total: rows.length,
        inserted,
        skipped,
        imagesFailed: 0,
      });
    }
  }

  if (statements.length > 0) {
    try {
      await db.executeSet(statements, { transaction: true });
    } catch (err) {
      console.error("Batch insert failed:", err);
      throw err;
    }
  }

  // Phase 2: Download images (or retrieve existing paths) - NOW WITH PARALLEL DOWNLOADS
  const stockWithImages = await db.query(
    `SELECT tag_no, image_urls FROM stock WHERE image_urls != '[]' AND image_urls IS NOT NULL`,
  );
  const items = stockWithImages.values || [];

  let totalImages = 0;
  for (const item of items) {
    try {
      const urls = JSON.parse(item.image_urls);
      totalImages += urls.length;
    } catch (err) {
      console.error(`Failed to parse image_urls for ${item.tag_no}:`, err);
    }
  }

  let imagesFailed = 0;
  let completedImages = 0;

  // OPTIMIZATION: Process items in parallel batches
  const BATCH_SIZE = 5; // Process 5 stock items at a time

  for (
    let batchStart = 0;
    batchStart < items.length;
    batchStart += BATCH_SIZE
  ) {
    const batch = items.slice(batchStart, batchStart + BATCH_SIZE);

    await Promise.all(
      batch.map(async (item) => {
        let urls = [];
        try {
          urls = JSON.parse(item.image_urls);
        } catch (err) {
          console.error(`Failed to parse image_urls for ${item.tag_no}:`, err);
          return;
        }

        if (!urls.length) return;

        if (onProgress) {
          onProgress({
            sheet: "STOCK_IMAGES",
            current: completedImages,
            total: totalImages,
            imagesFailed,
          });
        }

        let savedPaths = [];
        try {
          // This function now downloads images in parallel
          savedPaths = await downloadImagesForStock(urls, item.tag_no);
        } catch (err) {
          console.error(`Download/check failed for ${item.tag_no}:`, err);
        }

        const successCount = savedPaths.filter((p) => p).length;
        imagesFailed += urls.length - successCount;
        completedImages += urls.length;

        // Always update database with paths
        if (savedPaths.length > 0) {
          try {
            await db.run(
              `UPDATE stock SET image_paths = ?, updated_at = CURRENT_TIMESTAMP WHERE tag_no = ?`,
              [JSON.stringify(savedPaths), item.tag_no],
            );
          } catch (err) {
            console.error(`Failed to update DB for ${item.tag_no}:`, err);
          }
        } else {
          imagesFailed += urls.length - successCount;
        }
      }),
    );
  }

  if (onProgress) {
    onProgress({
      sheet: "STOCK",
      current: rows.length,
      total: rows.length,
      inserted,
      skipped,
      imagesFailed,
    });
  }

  return { inserted, skipped, imagesFailed };
}

// ─────────────────────────────────────────────────────────────────
//  CUSTOMER SHEET – new column names mapped
// ─────────────────────────────────────────────────────────────────
async function importCustomerSheet(db, rows) {
  await db.execute("DELETE FROM customer");
  const statements = [];
  let inserted = 0,
    skipped = 0;
  let loggedSample = false;

  for (const r of rows) {
    const nr = buildNormalizedRow(r);
    const partyName = String(getField(nr, ["name", "party_name"])).trim();

    if (!partyName) {
      skipped++;
      if (!loggedSample) {
        // Log once so it's easy to see WHY rows are being skipped —
        // e.g. a header-name mismatch between the sheet and the code.
        console.warn(
          "[CUSTOMER import] Skipping row — no party name found. " +
            "Row keys present:",
          Object.keys(r),
          "Expected one of: name / party_name. Raw row:",
          r,
        );
        loggedSample = true;
      }
      continue;
    }
    const companyName = String(getField(nr, ["name1", "company_name"])).trim();
    const mobileNo = String(getField(nr, ["mobileno", "mobile_no"])).trim();
    const city = String(getField(nr, ["place", "city"])).trim();
    const slabName = String(getField(nr, ["slab", "slab_name"])).trim();

    statements.push({
      statement: `INSERT INTO customer (party_name, company_name, mobile_no, city, slab_name) VALUES (?, ?, ?, ?, ?)`,
      values: [partyName, companyName, mobileNo, city, slabName],
    });
    inserted++;
  }

  if (statements.length > 0) {
    await db.executeSet(statements, { transaction: true });
  }
  console.log(`[CUSTOMER import] inserted=${inserted}, skipped=${skipped}`);
  return { inserted, skipped };
}

// ─────────────────────────────────────────────────────────────────
//  SLAB SHEET – new column names mapped
// ─────────────────────────────────────────────────────────────────
async function importSlabSheet(db, rows) {
  await db.execute("DELETE FROM slab");
  const statements = [];
  let inserted = 0,
    skipped = 0;

  for (const r of rows) {
    // Skip empty rows
    const hasValue = Object.values(r).some(
      (v) => String(v || "").trim() !== "",
    );
    if (!hasValue) {
      skipped++;
      continue;
    }

    const nr = buildNormalizedRow(r);
    const applicableParty = String(
      getField(nr, ["name", "applicable_party"]),
    ).trim();
    const applicableItem = String(
      getField(nr, ["itemtype", "applicable_item"]),
    ).trim();
    const applicableDesign = String(
      getField(nr, ["design", "applicable_design"]),
    ).trim();
    const brandName = String(getField(nr, ["brand", "brand_name"])).trim();
    const purityTouch = String(getField(nr, ["touch", "purity_touch"])).trim();
    const makingCharge =
      Number(getField(nr, ["mcpg", "making_charge_per_gm"], 0)) || 0;
    const weightFrom = Number(getField(nr, ["wtfrom", "weight_from"], 0)) || 0;
    const weightTo = Number(getField(nr, ["wtto", "weight_to"], 0)) || 0;

    statements.push({
      statement: `INSERT INTO slab (
        applicable_party, applicable_item, applicable_design,
        brand_name, purity_touch, making_charge_per_gm,
        weight_from, weight_to
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      values: [
        applicableParty,
        applicableItem,
        applicableDesign,
        brandName,
        purityTouch,
        makingCharge,
        weightFrom,
        weightTo,
      ],
    });
    inserted++;
  }

  if (statements.length > 0) {
    await db.executeSet(statements, { transaction: true });
  }
  return { inserted, skipped };
}

// ─────────────────────────────────────────────────────────────────
//  MAIN IMPORT FUNCTION - REORDERED: SLAB → CUSTOMER → STOCK → IMAGES
// ─────────────────────────────────────────────────────────────────
export async function importExhibitionExcel(fileData, format, onProgress) {
  if (typeof format === "function") {
    onProgress = format;
    format = "base64";
  }
  format = format || "base64";
  const workbook = XLSX.read(fileData, { type: format });
  const db = getExhibitionDB();
  const results = {};

  // STEP 1: Import SLAB first
  const slabSheet = getSheet(workbook, "SLAB");
  if (slabSheet) {
    const rows = XLSX.utils.sheet_to_json(slabSheet, { defval: "" });
    if (onProgress)
      onProgress({ sheet: "SLAB", current: 0, total: rows.length });
    results.slab = await importSlabSheet(db, rows);
    if (onProgress) {
      onProgress({
        sheet: "SLAB",
        current: rows.length,
        total: rows.length,
        ...results.slab,
      });
    }
  }

  // STEP 2: Import CUSTOMER second
  const customerSheet = getSheet(workbook, "CUSTOMER");
  if (customerSheet) {
    const rows = XLSX.utils.sheet_to_json(customerSheet, { defval: "" });
    if (onProgress)
      onProgress({ sheet: "CUSTOMER", current: 0, total: rows.length });
    results.customer = await importCustomerSheet(db, rows);
    if (onProgress) {
      onProgress({
        sheet: "CUSTOMER",
        current: rows.length,
        total: rows.length,
        ...results.customer,
      });
    }
  }

  // STEP 3: Import STOCK third (includes parallel image downloads)
  const stockSheet = getSheet(workbook, "STOCK");
  if (stockSheet) {
    const rows = XLSX.utils.sheet_to_json(stockSheet, { defval: "" });
    if (onProgress)
      onProgress({ sheet: "STOCK", current: 0, total: rows.length });
    results.stock = await importStockSheet(db, rows, onProgress);
  }

  if (Object.keys(results).length === 0) {
    throw new Error("No recognised sheets found (STOCK, CUSTOMER, SLAB)");
  }

  // Mirror imported data to a backup file so it survives app updates,
  // reinstalls, or storage clears even if the SQLite DB is wiped.
  await backupImportedData(db);

  return results;
}

// ─────────────────────────────────────────────────────────────────
//  NEW: GOOGLE SHEETS IMPORT
//
//  Same overall flow and same SQLite write logic as
//  importExhibitionExcel() above (SLAB → CUSTOMER → STOCK → IMAGES).
//  The ONLY difference is where the row-object arrays come from:
//  instead of XLSX.utils.sheet_to_json() on a workbook parsed from a
//  file, rows are fetched live from the public Google Sheet as CSV
//  and parsed into the identical { headerName: value, ... } shape.
//
//  importStockSheet / importCustomerSheet / importSlabSheet are reused
//  completely unchanged — they only care about row-object arrays.
// ─────────────────────────────────────────────────────────────────
export async function importExhibitionFromGoogleSheets(onProgress, sheetId) {
  const db = getExhibitionDB();
  const results = {};

  if (onProgress) {
    onProgress({ sheet: "FETCH", current: 0, total: 0 });
  }

  const { stock, customer, slab } = await fetchAllExhibitionSheetTabs(sheetId);

  // STEP 1: Import SLAB first (mirrors importExhibitionExcel order)
  if (slab.length > 0) {
    if (onProgress)
      onProgress({ sheet: "SLAB", current: 0, total: slab.length });
    results.slab = await importSlabSheet(db, slab);
    if (onProgress) {
      onProgress({
        sheet: "SLAB",
        current: slab.length,
        total: slab.length,
        ...results.slab,
      });
    }
  }

  // STEP 2: Import CUSTOMER second
  if (customer.length > 0) {
    if (onProgress)
      onProgress({ sheet: "CUSTOMER", current: 0, total: customer.length });
    results.customer = await importCustomerSheet(db, customer);
    if (onProgress) {
      onProgress({
        sheet: "CUSTOMER",
        current: customer.length,
        total: customer.length,
        ...results.customer,
      });
    }
  }

  // STEP 3: Import STOCK third (includes parallel image downloads,
  // identical logic to the Excel path — image URLs still come from
  // the row's imageurl / image_urls column, unchanged)
  if (stock.length > 0) {
    if (onProgress)
      onProgress({ sheet: "STOCK", current: 0, total: stock.length });
    results.stock = await importStockSheet(db, stock, onProgress);
  }

  if (Object.keys(results).length === 0) {
    throw new Error(
      "No recognised tabs found in the Google Sheet (STOCK, CUSTOMER, SLAB), " +
        "or the sheet is not publicly accessible. Make sure sharing is set to " +
        '"Anyone with the link can view".',
    );
  }

  // Mirror imported data to a backup file so it survives app updates,
  // reinstalls, or storage clears even if the SQLite DB is wiped.
  await backupImportedData(db);

  return results;
}
