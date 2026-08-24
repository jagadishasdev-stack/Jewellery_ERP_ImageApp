// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { CssBaseline } from "@mui/material";
import { ThemeModeProvider } from "./context/ThemeContext";
// import App from './components/QuotationBillingSystem/App'
import "./index.css"

ReactDOM.createRoot(document.getElementById("root")).render(
  //<React.StrictMode>
    <ThemeModeProvider>
      <CssBaseline />
      <App />
    </ThemeModeProvider>
  //</React.StrictMode>
);
