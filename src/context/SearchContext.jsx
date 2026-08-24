import { createContext, useContext, useState,useRef,React } from "react";
import erpApi from "../api/erpApi";

const SearchContext = createContext();

// ─── Look up one ornament by "tag number" and wrap it in the legacy
// { message: [item] } envelope that ItemDetail.jsx (out of scope for this
// migration) still expects on `item.message[0]`. ────────────────────────────
async function lookupItemByTag(tag) {
  const trimmed = String(tag).trim();
  try {
    let res = await erpApi.get('/catalog/search', { params: { barcode: trimmed } });
    let items = res.data?.data?.items || [];
    if (!items.length) {
      res = await erpApi.get('/catalog/search', { params: { tag: trimmed } });
      items = res.data?.data?.items || [];
    }
    const item = items[0];
    if (!item) return null;

    // Remap to the legacy field names ItemDetail.jsx reads off message[0]
    // (blobUrl, store_id, branch_id, itemtype, design_id, designName,
    // gross_orig). GAP: store_id/branch_id have no clean 1:1 ERP field —
    // Tenant_ID stands in for store_id and branch_id is left empty since
    // there's no per-branch code exposed on this endpoint.
    return {
      message: [{
        tagno_alpha:   item.Article_Number || item.RFID_Tag || trimmed,
        tagno:         item.Article_Number || item.RFID_Tag || trimmed,
        blobUrl:       item.Product_Image_URL,
        gross_orig:    item.Gross_Weight,
        itemtype:      item.Type_ID,
        itemtype_name: item.Type_Name,
        design_id:     item.Design_ID,
        designName:    item.Design_Name || '',
        store_id:      item.Tenant_ID,
        branch_id:     '',
        Is_Sold:       item.Is_Sold,
      }],
    };
  } catch (err) {
    console.error(`lookupItemByTag(${trimmed}) failed:`, err.message);
    return null;
  }
}

export const SearchProvider = ({ children }) => {
  const [tagnos, setTagnos] = useState([]);
  const [invalidTags, setInvalidTags] = useState([]);
  //const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
const [plusLoading, setPlusLoading] = useState(false);
  const [plusCount, setPlusCount] = useState(1);
const [newimage ,setnewimage]=useState(null);
const prevBaseRef = useRef(null); // keep track of the tag that started the current incrementing sequence

  // Migrated from ?action=getRFIDDataalpha_new (per-tag) → per-tag
  // GET /api/catalog/search lookup via lookupItemByTag().
  const validateAndAddTags = async (tagArray) => {
    setSearchLoading(true);
    const validated = [];
    const invalid = [];

    await Promise.all(
      tagArray.map(async (tag) => {
        try {
          const data = await lookupItemByTag(tag);

          if (data?.message?.length) {
            if (!tagnos.find((t) => t.tagno === tag)) {
              validated.push({ tagno: tag, item: data });
            }
          } else {
            invalid.push(tag);
          }
        }  catch (err){
           console.error(`Error fetching tag ${tag}:`, err.message);
          invalid.push(tag);
        }
      })
    );

    setTagnos((prev) => [...prev,...validated]);
    setInvalidTags(invalid);
    setSearchLoading(false);
    console.log("✅ Valid:", validated);
    console.log("❌ Invalid:", invalid);
  };


const addNextTag = async () => {
  if (tagnos.length === 0) return;

  setPlusLoading(true);

  // use a trimmed stable base for all operations
  const lastTagRaw = tagnos[0].tagno;
  const lastTagTrim = String(lastTagRaw).trim();
  //console.log("addNextTag start — base:", lastTagTrim, "current plusCount:", plusCount, tagnos);

  // compute local startOffset from current state (do this BEFORE calling setPlusCount)
  let startOffset = Number(plusCount) || 0;

  // If user manually entered a different tag than we were previously incrementing from,
  // reset startOffset for THIS click immediately and also update state for next clicks.
  if (prevBaseRef.current !== lastTagTrim) {
    startOffset = 0;          // use +1..+10 starting from this click
    setPlusCount(0);          // update react state for future clicks (async)
    prevBaseRef.current = lastTagTrim;
  }

  const isAlpha = isNaN(Number(lastTagTrim)); // true for strings like "SAA63", false for "455"

// extracts trailing number, increments it, and merges with prefix
const getNextAlphaTag = (tag, increment) => {
  const clean = String(tag).trim();

  // find start index of trailing digits
  let i = clean.length - 1;
  while (i >= 0 && /\d/.test(clean[i])) i--;
  const digitStart = i + 1; // index where digits begin (or clean.length if none)

  const prefix = clean.slice(0, digitStart);
  const suffix = clean.slice(digitStart); // may be "" or e.g. "18" or "3"

  if (suffix === "") {
    // no trailing number -> append increment (start from 1)
    return prefix + String(increment);
  }

  // parse and increment
  const origWidth = suffix.length; // remember width to preserve padding
  const num = parseInt(suffix, 10);
  const newNum = num + increment;

  // preserve leading zeros if present in original suffix
  const newSuffix = String(newNum).padStart(origWidth, "0");

  return prefix + newSuffix;
};

const getNextNumericTag = (tag, increment) => {
  // robust numeric increment; trims and handles leading zeros removal
  const clean = String(tag).trim();
  const num = parseInt(clean, 10);
  if (Number.isNaN(num)) return clean + String(increment); // fallback
  return String(num + increment);
};


  let found = false;

  // try increments startOffset+1 .. startOffset+10
  for (let i = 1; i <= 10 && !found; i++) {
    const trialIncrement = startOffset + i;
    const trialTag = isAlpha
      ? getNextAlphaTag(lastTagTrim, trialIncrement)
      : getNextNumericTag(lastTagTrim, trialIncrement);

    const trialTagTrim = String(trialTag).trim();

    // debug: show exactly which candidate we are trying
    //console.log(`Trying candidate #${i}: increment=${trialIncrement} -> ${trialTagTrim}`);

    // skip duplicates present locally
    if (tagnos.some((t) => String(t.tagno).trim() === trialTagTrim)) {
      //console.log("Skipping duplicate (already present):", trialTagTrim);
      continue;
    }

    try {
      const data = await lookupItemByTag(trialTagTrim);

      if (data?.message?.length) {
        // found a valid tag — add it to tagnos
        setTagnos((prev) => {
          if (prev.some((t) => String(t.tagno).trim() === trialTagTrim)) return prev;
          return [ ...prev,{ tagno: trialTagTrim, item: data }];
        });

        // After a successful find we want future clicks to start from this new tag and restart offsets
        setPlusCount(0);                     // reset for next click (async)
        prevBaseRef.current = trialTagTrim;  // new base stored trimmed
        found = true;
        //console.log("Found and added tag:", trialTagTrim);
        break;
      } else {
        //console.log("Not found:", trialTagTrim);
      }
    } catch (err) {
      console.log("API error for", trialTagTrim, err);
      // treat as not found and continue
    }
  }

  if (!found) {
    // none found in this batch — advance state by 10 so next click will start after these
    setPlusCount((prev) => (Number(prev) || 0) + 10);
    //console.log("No tag found in this batch. Advancing plusCount by 10.");
  }

  setPlusLoading(false);
};


  const removeTag = (tagno) => {
  setTagnos((prev) => prev.filter((t) => t.tagno !== tagno));
};
const clearTags = () => {
  setTagnos([]);           // Clear all items
  setInvalidTags([]);      // Clear invalid list
  setnewimage(null);       // Clear any new image state
 setPlusCount(0);         // Reset plus counter if needed
};
  //console.log("✅ tag:", tagnos,plusCount);
  return (
    <SearchContext.Provider
      value={{
        tagnos,
        invalidTags,
        searchLoading,
         plusLoading,
        validateAndAddTags,
        addNextTag,
        setTagnos,
        setInvalidTags,
        removeTag,
        newimage ,
        setnewimage,
        clearTags,
      }}
    >
      {children}
    </SearchContext.Provider>
  );
};

export const useSearchContext = () => useContext(SearchContext);
