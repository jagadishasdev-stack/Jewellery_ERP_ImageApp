// src/theme.js
import { createTheme } from "@mui/material/styles";
import { red } from "@mui/material/colors";

// 👇 Import your font in `index.html` or via Google Fonts CDN
// We'll assume "Poppins" is used
const commonSettings = {
    typography: {
        fontFamily: "'Poppins', 'Roboto', 'Arial', sans-serif",
        h6: { fontWeight: 600 },
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    borderRadius: 4,
                    textTransform: "none",
                    padding: "8px 16px",
                },
            },
        },
        MuiAppBar: {
            styleOverrides: {
                root: {
                    backgroundColor: "#07543a",
                },
            },
        },
        MuiDrawer: {
            styleOverrides: {
                paper: {
                    backgroundColor: "#07543a",
                    color: "#fff",
                },
            },
        },
        MuiListItemButton: {
            styleOverrides: {
                root: {
                    "&.Mui-selected": {
                        backgroundColor: "#043525",
                    },
                    "&:hover": {
                        backgroundColor: "#05643f",
                    },
                },
            },
        },

        MuiPaginationItem: {
            styleOverrides: {
                root: {
                    "&.Mui-selected": {
                        backgroundColor: "#07543a", // your primary.main
                        color: "#fff",
                        "&:hover": {
                            backgroundColor: "#06422d", // slightly darker on hover
                        },
                    },
                },
            },
        },

MuiBottomNavigationAction: {
  styleOverrides: {
    root: {
      minWidth: 0, // ✅ Remove default min width (80px)
      //padding: "4px 0",
    },
  },
},

    },
};

export const getTheme = (mode = "light") =>
    createTheme({
        ...commonSettings,
        palette: {
            mode,
            primary: {
                main: "#07543a",

            },
            secondary: {
                //main: "#f50057",
                main: '#1976d2'
            },
            error: {
                main: red.A400,
            },
            background: {
                default: mode === "light" ? "#f3f3f3" : "#121212",
                paper: mode === "light" ? "#fff" : "#1e1e1e",
            },
            text: {
                primary: mode === "light" ? "#111" : "#fff",
            },
        },

        zIndex: {
            appBar: 5,
            drawer: 4,
            modal: 6,
            tooltip: 7,
            customOverlay: 8, // <- you can use this for your topmost overlays
        },
    });