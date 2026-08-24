import { useContext, useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Stack,
  TextField,
  Typography,
  CircularProgress,
  InputAdornment,
  Fab,
  IconButton,
} from "@mui/material";
import { useSearchContext } from "../context/SearchContext";
import SearchIcon from "@mui/icons-material/Search";
import ItemDetail from "./ItemDetail";
import { useNavigate } from "react-router-dom";
import DeleteIcon from "@mui/icons-material/Delete";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import AddIcon from "@mui/icons-material/Add";
import AddCircleIcon from "@mui/icons-material/AddCircle";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
const SearchInput = () => {
  const {
    validateAndAddTags,
    addNextTag,
    removeTag,
    invalidTags,
    searchLoading,
    plusLoading,
    tagnos,
    clearTags,
  } = useSearchContext();

  // const { showQR ,setShowQR} =  useAppContext();
  const [manualInput, setManualInput] = useState("");
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  //const [atBottom, setAtBottom] = useState(false);

  const bottomRef = useRef(null);
  const navigate = useNavigate();
  const handleManualSubmit = async () => {
    const input = manualInput.trim();
    if (!input) return;
    const tags = input.split(/[,\s]+/).filter(Boolean);
    await validateAndAddTags(tags);
    setManualInput("");
    // setTimeout(() => {
    //   bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    // }, 300);
  };

//console.log('tagno',tagnos);

// useEffect(() => {
//   const handleScroll = () => {
//     setShowScrollToTop(window.scrollY > 100);
//   };

//   window.addEventListener("scroll", handleScroll);
//   return () => window.removeEventListener("scroll", handleScroll);
// }, []);

  return (
    <Box>
      {/* Manual Tag Input search box with ➕ Add Next Button (only when at least 1 tag present) */}

      <TextField
        type="text"
        placeholder="Search Tag... "
        value={manualInput}
        onChange={(e) => setManualInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault(); // prevents form submission reload
            handleManualSubmit();
          }
        }}
        error={invalidTags.length > 0}
        helperText={
          invalidTags.length > 0 ? (
            <span style={{ color: "red" }}> Tag: {invalidTags.join(", ")} not found in stock </span>
          ) : (
            ""
          )
        }
        slotProps={{
          input: {
            inputProps: {
              enterKeyHint: "search",
              "enter-key-hint": "search", // alternative format
            },
            startAdornment: (
              <InputAdornment position="start">
                <IconButton
                  onClick={handleManualSubmit}
                  edge="start"
                  size="small"
                  disabled={searchLoading}
                >
                  {searchLoading ? (
                    <CircularProgress size={20} color="inherit" />
                  ) : (
                    <SearchIcon />
                  )}
                </IconButton>
              </InputAdornment>
            ),
            endAdornment: tagnos.length > 0 && (
              <InputAdornment position="end" sx={{ marginLeft: "0px" }}>
                <IconButton
                  //padding={0}
                  onClick={addNextTag}
                  edge="end"
                  size="large"
                  disabled={plusLoading}
                  sx={{
                    bgcolor: (theme) =>
                      theme.palette.mode === "light"
                        ? "rgba(46, 125, 50, 0.1)"
                        : "rgba(76, 175, 80, 0.1)",
                    color: (theme) =>
                      theme.palette.mode === "light" ? "#2e7d32" : "#4caf50",
                    "&:hover": {
                      bgcolor: (theme) =>
                        theme.palette.mode === "light"
                          ? "rgba(46, 125, 50, 0.2)"
                          : "rgba(76, 175, 80, 0.2)",
                    },
                    "&:disabled": {
                      bgcolor: (theme) =>
                        theme.palette.mode === "light"
                          ? "rgba(0, 0, 0, 0.05)"
                          : "rgba(255, 255, 255, 0.05)",
                    },
                    padding: "0px 0px",
                    marginLeft: "0px",
                    marginRight: "-8px",
                  }}
                >
                  {plusLoading ? (
                    <CircularProgress size={30} bgcolor="#7d2e61ff" />
                  ) : (
                    <AddIcon
                      sx={{
                        width: "1.5em",
                        height: "1.5em",
                      }}
                    />
                  )}
                </IconButton>
              </InputAdornment>
            ),
            sx: {
              borderRadius: 8,
              backgroundColor: (theme) =>
                theme.palette.mode === "light" ? "#fafbfbff" : "#403f3fff",
              boxShadow: 3,
            },
          },
          htmlInput: {
            //enterKeyHint: "search",
            style: {
              padding: "12.5px 14px",
            },
          },
        }}
        sx={{
          "& .MuiInputLabel-root": {
            fontSize: "0.9rem",
          },
        }}
        fullWidth
      />

      {/* Display found items */}
      <Stack spacing={2} sx={{ mt: 3 }}>
        {tagnos.map((t) => (
          <ItemDetail
            key={t.tagno}
            tagno={t.tagno}
            item={t.item}
            onRemove={() => removeTag(t.tagno)}
          />
        ))}
        <div ref={bottomRef} />
      </Stack>

      {/* All clear Button  */}
      {tagnos.length > 0 && (
        <Stack
          direction="row"
          spacing={2}
          mt={1}
          sx={{ display: "flex", justifyContent: "flex-end" }}
        >
          <Button
            //variant="outlined"
            onClick={clearTags}
          >
            <DeleteIcon color="error" /> clear All
          </Button>
        </Stack>
      )}

{/* {showScrollToTop && (
  <Fab
    color="primary"
    size="medium"
    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    sx={{
      position: "fixed",
      bottom: 80,
      right: 16,
      zIndex: 9999,
    }}
  >
    <ArrowUpwardIcon />
  </Fab>
)} */}

    </Box>
  );
};

export default SearchInput;
