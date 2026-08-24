import React from "react";
import { Box, Typography } from "@mui/material";

const NoImageDesigns = ({ filteredDesigns }) => {
  return (
    <Box display="flex" flexDirection="column" gap={1}>
      {filteredDesigns.map((design) => (
        <Box
          key={design.id}
          p={1}
          border="1px solid #ddd"
          borderRadius={4}
          bgcolor="#fafafa"
        >
          <Typography>{design.name}</Typography>
        </Box>
      ))}
    </Box>
  );
};

export default NoImageDesigns;



// import React, { useState, useMemo, useRef, useLayoutEffect, useEffect, useRef as useRefAlias } from "react";
// import { Box, Typography, CircularProgress } from "@mui/material";
// import { FixedSizeGrid as Grid } from "react-window";
// import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
// import { getStorePath } from "../utils/fetchTagsInChunks";
// import { validateDesignImages } from "../utils/validateDesignImages";
// const BASE_IMAGE_URL = "https://kumuduorderapp.blob.core.windows.net";

// // Robust image validation using real image load (works on mobile too)
// const urlExistCache = new Map();
// const checkImageExists = (url) => {
//   if (urlExistCache.has(url)) return Promise.resolve(urlExistCache.get(url));
//   return new Promise((resolve) => {
//     const img = new Image();
//     // no crossOrigin needed since we don't read pixels; we just display
//     img.onload = () => { urlExistCache.set(url, true); resolve(true); };
//     img.onerror = () => { urlExistCache.set(url, false); resolve(false); };
//     img.src = url;
//   });
// };

// const DesignImagesGrid = ({ filteredDesigns, selectedItem }) => {
//   const storePath = getStorePath();

//   const [statusMap, setStatusMap] = useState({});
//   const [popupImage, setPopupImage] = useState(null);

//   // token to ignore late resolves from previous runs (prevents missed/duplicated updates)
//   const runIdRef = useRefAlias(0);

//   // reset validation when list changes
//   useEffect(() => {
//     setStatusMap({});
//     runIdRef.current += 1;
//   }, [filteredDesigns, selectedItem, storePath]);

//   // responsive container
//   const containerRef = useRef(null);
//   const [containerSize, setContainerSize] = useState({ width: 360, height: 600 });

//   useLayoutEffect(() => {
//     if (!containerRef.current) return;
//     const ro = new ResizeObserver((entries) => {
//       for (const entry of entries) {
//         const { width, height } = entry.contentRect;
//         setContainerSize({
//           width: Math.max(300, Math.floor(width)),
//           height: Math.max(300, Math.floor(height || 600)),
//         });
//       }
//     });
//     ro.observe(containerRef.current);
//     return () => ro.disconnect();
//   }, []);

//   // total should be original designs length (not only validated)
//   const totalCount = filteredDesigns.length;
//   const columnCount = 5;

//   // validate designs asynchronously (update as soon as each resolves)
//   useEffect(() => {
//     if (filteredDesigns.length === 0) return;
//     const thisRun = runIdRef.current;

//     filteredDesigns.forEach((design, idx) => {
//       const imageFilename = `I${selectedItem}-D${design.id}.jpg`;
//       const rawImageUrl = `${BASE_IMAGE_URL}/${storePath}/${imageFilename}`;

//       checkImageExists(rawImageUrl).then((exists) => {
//         // ignore late results from a previous run
//         if (runIdRef.current !== thisRun) return;

//         setStatusMap((prev) => ({
//           ...prev,
//           [idx]: exists
//             ? { exists: true, url: rawImageUrl, name: design.name }
//             : { exists: false },
//         }));
//       });
//     });
//   }, [filteredDesigns, selectedItem, storePath]);

//   // only designs that passed validation — sorted by numeric index to keep order stable
//   const validDesigns = useMemo(() => {
//     const entries = Object.entries(statusMap).filter(([, v]) => v && v.exists);
//     entries.sort((a, b) => Number(a[0]) - Number(b[0]));
//     return entries.map(([, v]) => ({ ...v }));
//   }, [statusMap]);

//   // number of available valid images
//   const availableCount = validDesigns.length;

//   const rowCount = useMemo(
//     () => Math.ceil(validDesigns.length / columnCount),
//     [validDesigns.length]
//   );

//   const cellWidth = Math.floor(containerSize.width / columnCount);
//   const cellHeight = 120;

//   const Cell = ({ columnIndex, rowIndex, style }) => {
//     const idx = rowIndex * columnCount + columnIndex;
//     if (idx >= validDesigns.length) return null; // no filler cell

//     const s = validDesigns[idx];
//     if (!s) return null; // guard while list is growing

//     return (
//       <Box
//         style={style}
//         textAlign="center"
//         sx={{ cursor: "pointer", p: 0.5 }}
//         onClick={() => setPopupImage(s.url)}
//       >
//         <img
//           src={s.url}
//           alt={s.name}
//           style={{
//             width: "90%",
//             height: "80px",
//             objectFit: "cover",
//             borderRadius: 6,
//           }}
//         />
//         <Typography
//           variant="caption"
//           noWrap
//           sx={{ display: "block", maxWidth: "90%", mx: "auto" }}
//         >
//           {s.name}
//         </Typography>
//       </Box>
//     );
//   };

//   return (
//     <Box
//       ref={containerRef}
//       sx={{ width: "100%", height: { xs: "80vh", md: 600 } }}
//     >
//       {/* Count */}
//       <Box display="flex" alignItems="center" mb={1} px={0.5}>
//         <CircularProgress
//           size={18}
//           sx={{
//             mr: 1,
//             visibility:
//               Object.keys(statusMap).length < totalCount ? "visible" : "hidden",
//           }}
//         />
//         <Typography variant="body2">
//           Available: {availableCount} / {totalCount}
//         </Typography>
//       </Box>

//       {/* Virtualized Grid */}
//       <Grid
//         columnCount={columnCount}
//         columnWidth={cellWidth}
//         height={containerSize.height - 40}
//         rowCount={rowCount}
//         rowHeight={cellHeight}
//         width={containerSize.width}
//         overscanRowCount={2}
//       >
//         {Cell}
//       </Grid>

//       {/* Popup */}
//       {popupImage && (
//         <Box
//           sx={{
//             position: "fixed",
//             inset: 0,
//             bgcolor: "rgba(0,0,0,0.9)",
//             display: "flex",
//             alignItems: "center",
//             justifyContent: "center",
//             zIndex: 2000,
//           }}
//           onClick={() => setPopupImage(null)}
//         >
//           <Box
//             onClick={(e) => e.stopPropagation()}
//             sx={{
//               maxWidth: "95vw",
//               maxHeight: "95vh",
//               display: "flex",
//               alignItems: "center",
//               justifyContent: "center",
//             }}
//           >
//             <TransformWrapper>
//               <TransformComponent>
//                 <img
//                   src={popupImage}
//                   alt="zoom"
//                   style={{ maxWidth: "95vw", maxHeight: "95vh", borderRadius: 8 }}
//                 />
//               </TransformComponent>
//             </TransformWrapper>
//           </Box>
//         </Box>
//       )}
//     </Box>
//   );
// };

// export default DesignImagesGrid;

