import { useNavigate, useLocation } from "react-router-dom";
import { Box } from "@mui/material";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import InventoryRoundedIcon from '@mui/icons-material/InventoryRounded';

const TABS = [
  { label: "Orders", path: "/exhibition-orders", icon: InventoryRoundedIcon },
  { label: "Stocks", path: "/exhibition-stock", icon: Inventory2OutlinedIcon },
  { label: "Import", path: "/exhibition-control", icon: FileUploadOutlinedIcon },
];

const FOREST = "#1a5f3f";

export default function ExhibitionNav() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Box
      role="tablist"
      sx={{
        display: "flex",
        gap: 0.5,
        p: 0.5,
        bgcolor: "rgba(26,95,63,0.06)",
        borderRadius: "14px",
        border: "1px solid rgba(26,95,63,0.10)",
      }}
    >
      {TABS.map(({ label, path, icon: Icon }) => {
        const active = location.pathname === path;
        return (
          <Box
            key={path}
            role="tab"
            aria-selected={active}
            onClick={() => !active && navigate(path)}
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.75,
              minHeight: 40,
              px: 1,
              borderRadius: "11px",
              cursor: active ? "default" : "pointer",
              userSelect: "none",
              fontFamily: "'DM Sans', sans-serif",
              fontSize: 13,
              fontWeight: active ? 700 : 600,
              color: active ? "#fff" : FOREST,
              bgcolor: active ? FOREST : "transparent",
              boxShadow: active ? "0 2px 8px rgba(26,95,63,0.25)" : "none",
              transition: "all 0.18s ease",
              "&:active": { transform: "scale(0.97)" },
              "@media (hover:hover)": {
                "&:hover": active ? {} : { bgcolor: "rgba(26,95,63,0.12)" },
              },
            }}
          >
            <Icon sx={{ fontSize: 18 }} />
            <Box component="span" sx={{ "@media (max-width:340px)": { display: "none" } }}>
              {label}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}