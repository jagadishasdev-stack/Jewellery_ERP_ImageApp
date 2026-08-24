export const fetchTagsInChunks = async (
  tagsArray,
  fetchItemsByTags,
  setInitialLoading = () => {},
  setAllLoading = () => {},
  cancelTokenRef
) => {
  let chunkSize = 100;
  const maxChunkSize = 1000;
  const increment = 100;
  let currentIndex = 0;

  if (tagsArray.length === 0 || cancelTokenRef?.current?.cancelled) return;

  try {
    // Double-check before doing first chunk
    const initialChunk = tagsArray.slice(currentIndex, currentIndex + chunkSize);
    if (cancelTokenRef?.current?.cancelled) return;

    await fetchItemsByTags(initialChunk,cancelTokenRef);
    currentIndex += chunkSize;

    setInitialLoading(false);
    setAllLoading(true);
  } catch (e) {
    console.error("Error loading initial chunk", e);
    setInitialLoading(false);
    return;
  }

  const loadRemainingChunks = async () => {
    while (currentIndex < tagsArray.length) {
      if (cancelTokenRef?.current?.cancelled) {
        console.log("⛔ Chunk fetch cancelled");
        break;
      }

      const nextChunk = tagsArray.slice(currentIndex, currentIndex + chunkSize);

      try {
        await fetchItemsByTags(nextChunk,cancelTokenRef);
      } catch (e) {
        console.warn(`⚠️ Error fetching chunk at index ${currentIndex}`, e);
      }

      currentIndex += chunkSize;

      if (chunkSize + increment <= maxChunkSize) {
        chunkSize += increment;
      } else {
        chunkSize = 300;
      }

      await new Promise((res) => setTimeout(res, 100));
    }

    setAllLoading(false);
  };

  // Start chunk loading only if not cancelled
  if (!cancelTokenRef?.current?.cancelled) {
    loadRemainingChunks();
  }
};




// export const getStorePath = () => {
//     const storeData = JSON.parse(localStorage.getItem("storeData"));
//     //console.log("StoreData:", storeData);

//     if (!storeData) {
//         return false; // fallback: invalid or missing
//     }

//     const store_id = storeData.message[0].store_id;
//     const branch_id = storeData.message[0].branch_id.toLowerCase();

//     return `${store_id}-${branch_id}`;
// };