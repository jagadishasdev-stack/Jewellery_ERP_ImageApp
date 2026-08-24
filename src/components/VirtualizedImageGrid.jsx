// src/components/VirtualizedImageGrid.jsx
import React, { useMemo } from "react";
import { Grid } from "@mui/material";
import SoldImageGrid from "./SoldImageGrid";

const VirtualizedImageGrid = ({
  items,
  currentPage,
  selectionMode,
  selectedMap,
  onToggleSelect,
}) => {
  // ✅ Memoize allItems array to prevent recreation on every render
  //console.log('item',items);
  
  const allItems = useMemo(
    () =>
      items.map((itm) => ({
        tagno: itm.tagno,
        message: [
          {
            blobUrl: itm.blobUrl,
            gross_orig: itm.gross_orig,
            design_id: itm.design_id,
            designName: itm.designName,
            item_id: itm.itemtype,
            itemname: itm.itemtype_name,
            storeid: itm.store_id,
            branchid: itm.branch_id,
            Netwt: itm.netwt_new,
            purity: itm.purity,
            purity_name: itm.purity_name,
            making_charge:itm.makingcharge,
            mc_type:itm.mctype
          },
        ],
      })),
    [items] // Only recreate when items change
  );

  // ✅ Memoize the entire grid to prevent unnecessary re-renders
  const renderedGrid = useMemo(
    () => (
      <Grid
        container
        columns={20}
        spacing={1}
        justifyContent="center"
        alignItems="flex-start"
        sx={{ rowGap: 1, columnGap: 0 }}
      >
        {items.map((item, i) => (
          <Grid item xs={4} key={item.tagno + "-" + i}>
            <SoldImageGrid
              tagno={item.tagno}
              item={{
                message: [
                  {
                    blobUrl: item.blobUrl,
                    gross_orig: item.gross_orig,
                    design_id: item.design_id,
                    designName: item.designName,
                    item_id: item.itemtype,
                    itemname: item.itemtype_name,
                    storeid: item.store_id,
                    branchid: item.branch_id,
                    Netwt: item.netwt_new,
                    purity: item.purity,
                    purity_name: item.purity_name,
                    making_charge:item.makingcharge,
                    mc_type:item.mctype
                  },
                ],
              }}
              lazyLoad={currentPage !== 1}
              page={currentPage}
              isSelectable={selectionMode}
              isSelected={!!selectedMap[item.tagno]}
              onToggleSelect={() => onToggleSelect(item)}
              allItems={allItems} // ✅ Use memoized allItems
              currentItemIndex={i}
            />
          </Grid>
        ))}
      </Grid>
    ),
    [items, currentPage, selectionMode, selectedMap, allItems, onToggleSelect]
    // ✅ Only rebuild when these dependencies change
  );

  return renderedGrid;
};

// ✅ Custom comparison function for React.memo
// Only re-render when these specific values change
export default React.memo(
  VirtualizedImageGrid,
  (prevProps, nextProps) => {
    return (
      prevProps.items === nextProps.items &&
      prevProps.currentPage === nextProps.currentPage &&
      prevProps.selectionMode === nextProps.selectionMode &&
      prevProps.selectedMap === nextProps.selectedMap
    );
  }
);