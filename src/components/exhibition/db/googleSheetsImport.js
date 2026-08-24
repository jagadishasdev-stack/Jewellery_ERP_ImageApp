// /**
//  * Convert raw CSV text into the same row-object array shape that
//  * XLSX.utils.sheet_to_json(sheet, { defval: "" }) produces.
//  */
// function csvToRows(csvText) {
//   const table = parseCsv(csvText);
//   if (table.length === 0) return [];

//   const headers = table[0].map((h) => h.trim());
//   const rows = [];

//   for (let r = 1; r < table.length; r++) {
//     const rawRow = table[r];
//     // skip fully blank rows
//     if (rawRow.every((cell) => String(cell).trim() === "")) continue;

//     const obj = {};
//     for (let c = 0; c < headers.length; c++) {
//       const key = headers[c];
//       if (!key) continue;
//       const val = rawRow[c];
//       obj[key] = val === undefined || val === null ? "" : val;
//     }
//     rows.push(obj);
//   }

//   return rows;
// }

// /**
//  * Fetch a single tab and return it as a row-object array.
//  * Returns [] if the tab is missing/unreachable, mirroring how
//  * exhibitionImport.js treats a missing Excel sheet (it just skips it).
//  */
// export async function fetchSheetTabAsRows(tabKey, sheetId) {
//   if (!sheetId) {
//     throw new Error(
//       "fetchSheetTabAsRows: sheetId is required (no hardcoded fallback configured).",
//     );
//   }
//   const tabConfig =
//     typeof tabKey === "string"
//       ? SHEET_TABS[tabKey] || { name: tabKey, gid: null }
//       : tabKey;
//   const csvText = await fetchTabCsv(sheetId, tabConfig);
//   if (!csvText) return [];
//   const rows = csvToRows(csvText);
//   console.log(
//     `[GoogleSheets] Tab "${tabConfig.name}" parsed ${rows.length} row(s).`,
//   );
//   if (rows.length > 0) {
//     console.log(
//       `[GoogleSheets] Tab "${tabConfig.name}" headers found:`,
//       Object.keys(rows[0]),
//     );
//     console.log(
//       `[GoogleSheets] Tab "${tabConfig.name}" sample row[0]:`,
//       rows[0],
//     );
//   } else {
//     console.warn(
//       `[GoogleSheets] Tab "${tabConfig.name}" fetched OK but parsed to 0 rows — ` +
//         `check the CSV actually has a header row + data rows.`,
//     );
//   }
//   return rows;
// }

// /**
//  * Fetch all three tabs (STOCK, CUSTOMER, SLAB) in parallel.
//  * Returns { stock: rows[], customer: rows[], slab: rows[] }.
//  */
// export async function fetchAllExhibitionSheetTabs(sheetId) {
//   const id = extractSheetId(sheetId);
//   if (!id) {
//     throw new Error(
//       "No Google Sheet is linked to this license (sheet_link missing). " +
//         "Cannot import until the license record includes a sheet link.",
//     );
//   }
//   const [stock, customer, slab] = await Promise.all([
//     fetchSheetTabAsRows(SHEET_TABS.STOCK, id),
//     fetchSheetTabAsRows(SHEET_TABS.CUSTOMER, id),
//     fetchSheetTabAsRows(SHEET_TABS.SLAB, id),
//   ]);
//   return { stock, customer, slab };
// }

// googleSheetsImport.js
//
// Replaces the Excel file as the data source for exhibitionImport.js.
// Fetches the entire Google Sheet as a single XLSX binary and parses it
// with the `xlsx` (SheetJS) library already used elsewhere in this app.
// This avoids Google's gviz CSV "sheet=" name lookup entirely, which is
// exact-match/case-sensitive and can silently fail on invisible
// characters (trailing spaces, non-breaking spaces, zero-width chars)
// that render identically to a normal tab name but aren't byte-identical.
//
// Tab matching happens locally against workbook.SheetNames using a
// normalized comparison (strip invisible chars, all whitespace, and
// casing), so small mismatches in the actual sheet's tab name never
// break the import. No gid, no hardcoded sheet id fallback.
//
// REQUIREMENT: the Google Sheet must be shared as
//   "Anyone with the link" → Viewer
// (File → Share → General access → Anyone with the link)

import * as XLSX from "xlsx";

// Accept a bare sheet id OR a full Google Sheets URL and return the id.
export function extractSheetId(value) {
  if (!value) return null;
  const s = String(value).trim();
  const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : s;
}

// The logical tab names we look for. Matching against the actual
// workbook is normalized (see normalizeSheetName), so exact casing/
// whitespace here doesn't need to be perfect — it's just the target
// label we're searching for.
export const SHEET_TABS = {
  STOCK: "STOCK",
  CUSTOMER: "CUSTOMER",
  SLAB: "SLAB",
};

/**
 * Normalize a sheet/tab name for comparison: strips zero-width spaces,
 * non-breaking spaces, and all other whitespace, then lowercases.
 * This lets "CUSTOMER", " CUSTOMER", "Customer\u00A0", "customer " etc.
 * all be treated as the same tab.
 */
function normalizeSheetName(name) {
  return String(name)
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "") // zero-width & non-breaking spaces
    .replace(/\s+/g, "")
    .toLowerCase();
}

/**
 * Find a sheet in the workbook whose name normalizes to match
 * targetName. Returns the worksheet object, or null if no match.
 */
function findSheetByName(workbook, targetName) {
  const targetNormalized = normalizeSheetName(targetName);
  const matchName = workbook.SheetNames.find(
    (n) => normalizeSheetName(n) === targetNormalized,
  );
  if (!matchName) return null;
  console.log(
    `[GoogleSheets] Matched target "${targetName}" to actual tab "${matchName}"`,
  );
  return workbook.Sheets[matchName];
}

/**
 * Fetch the full spreadsheet as an XLSX binary and parse it into a
 * SheetJS workbook. Single network request for all tabs.
 */
async function fetchWorkbook(sheetId) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  } catch (err) {
    throw new Error(
      `Network error fetching Google Sheet: ${err.message || err}`,
    );
  }
  if (!response.ok) {
    throw new Error(
      `Failed to fetch Google Sheet (HTTP ${response.status}). ` +
        `Check the sheet is shared "Anyone with the link can view".`,
    );
  }
  const arrayBuffer = await response.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: "array" });
  console.log("[GoogleSheets] Workbook tabs found:", workbook.SheetNames);
  return workbook;
}

/**
 * Convert a worksheet into the same row-object array shape that
 * XLSX.utils.sheet_to_json(sheet, { defval: "" }) has always produced
 * for this app — array of { headerName: cellValue, ... }.
 */
function sheetToRows(sheet, label) {
  if (!sheet) {
    console.warn(
      `[GoogleSheets] Tab "${label}" not found in workbook — returning empty rows.`,
    );
    return [];
  }
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  console.log(`[GoogleSheets] Tab "${label}" parsed ${rows.length} row(s).`);
  if (rows.length > 0) {
    console.log(
      `[GoogleSheets] Tab "${label}" headers found:`,
      Object.keys(rows[0]),
    );
    console.log(`[GoogleSheets] Tab "${label}" sample row[0]:`, rows[0]);
  } else {
    console.warn(
      `[GoogleSheets] Tab "${label}" found but parsed to 0 rows — ` +
        `check the sheet actually has a header row + data rows.`,
    );
  }
  return rows;
}

/**
 * Fetch a single tab (by logical name) as a row-object array.
 * Kept for callers that want one tab at a time; internally still does
 * a full workbook fetch since Google doesn't offer a lighter single-tab
 * binary endpoint. Prefer fetchAllExhibitionSheetTabs when you need
 * more than one tab, to avoid redundant fetches.
 */
export async function fetchSheetTabAsRows(tabName, sheetId) {
  if (!sheetId) {
    throw new Error(
      "fetchSheetTabAsRows: sheetId is required (no hardcoded fallback configured).",
    );
  }
  const id = extractSheetId(sheetId);
  const workbook = await fetchWorkbook(id);
  const sheet = findSheetByName(workbook, tabName);
  return sheetToRows(sheet, tabName);
}

/**
 * Fetch all three tabs (STOCK, CUSTOMER, SLAB) from the sheet in a
 * single request. Returns { stock: rows[], customer: rows[], slab: rows[] }.
 */
export async function fetchAllExhibitionSheetTabs(sheetId) {
  const id = extractSheetId(sheetId);
  if (!id) {
    throw new Error(
      "No Google Sheet is linked to this license (sheet_link missing). " +
        "Cannot import until the license record includes a sheet link.",
    );
  }

  const workbook = await fetchWorkbook(id);

  const stockSheet = findSheetByName(workbook, SHEET_TABS.STOCK);
  const customerSheet = findSheetByName(workbook, SHEET_TABS.CUSTOMER);
  const slabSheet = findSheetByName(workbook, SHEET_TABS.SLAB);

  const stock = sheetToRows(stockSheet, SHEET_TABS.STOCK);
  const customer = sheetToRows(customerSheet, SHEET_TABS.CUSTOMER);
  const slab = sheetToRows(slabSheet, SHEET_TABS.SLAB);

  return { stock, customer, slab };
}
