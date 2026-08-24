import { useState, useEffect, useRef } from "react";
import { getStorePath } from "../utils/store";

const BASE_IMAGE_URL = "https://kumuduorderapp.blob.core.windows.net";

// cache for image existence checks
const urlExistCache = new Map();
const checkImageExists = (url) => {
  if (urlExistCache.has(url)) return Promise.resolve(urlExistCache.get(url));
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { urlExistCache.set(url, true); resolve(true); };
    img.onerror = () => { urlExistCache.set(url, false); resolve(false); };
    img.src = url;
  });
};

// ✅ Custom hook
export function useValidateDesignImages({ filteredDesigns, selectedItem, selectedItemName, selectedMetalName }) {
  //const storePath = getStorePath();
  const [storePath, setStorePath] = useState(null);

  const [statusMap, setStatusMap] = useState({});
  const [notAvailable, setNotAvailable] = useState([]);
  const runIdRef = useRef(0);
useEffect(() => {
  const loadStorePath = async () => {
    const path = await getStorePath();
    setStorePath(path);
  };
  loadStorePath();
}, []);

  // reset when designs change
  useEffect(() => {
    setStatusMap({});
    setNotAvailable([]);
    runIdRef.current += 1;
  }, [filteredDesigns, selectedItem, storePath]);

  // validate images
  useEffect(() => {
    if (!filteredDesigns?.length || !storePath) return;
    const thisRun = runIdRef.current;

    filteredDesigns.forEach((design, idx) => {
      const imageFilename = `I${selectedItem}-D${design.id}.jpg`;
      const rawImageUrl = `${BASE_IMAGE_URL}/${storePath}/${imageFilename}`;

      checkImageExists(rawImageUrl).then((exists) => {
        if (runIdRef.current !== thisRun) return;

        if (exists) {
          setStatusMap((prev) => ({
            ...prev,
            [idx]: { exists: true, url: rawImageUrl, name: design.name,description:design.description },
          }));
        } else {
          setStatusMap((prev) => ({
            ...prev,
            [idx]: { exists: false },
          }));
          setNotAvailable((prev) => [
            ...prev,
            [
              design.description? design.name:selectedItemName || "",   // itemname
              design.description || design.name || "",        // designname
              selectedItem || "",       // itemid
              design.id || "",          // designid
              selectedMetalName || "",  // metalname
            ],
          ]);
        }
      });
    });
  }, [filteredDesigns, selectedItem, selectedItemName, selectedMetalName, storePath]);

  return { statusMap, notAvailable };
}
