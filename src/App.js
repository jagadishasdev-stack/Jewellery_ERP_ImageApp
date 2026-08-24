// // src/App.jsx
// import {
//   BrowserRouter,
//   Routes,
//   Route,
//   useNavigate,
//   useLocation,
//   Outlet,
// } from "react-router-dom";
// import { useEffect, useState } from "react";
// import { App as CapacitorApp } from "@capacitor/app";
// import { AppProvider } from "./context/AppContext";
// import ProtectedRoute from "./routes/ProtectedRoute";
// import Login from "./pages/Login";
// import SoldReport from "./pages/SoldReport";
// import Layout from "./components/Layout";
// import "./App.css";
// import { SoldProvider } from "./context/SoldContext";
// import ScanPage from "./pages/ScanPage";
// import { SearchProvider } from "./context/SearchContext";
// import SearchInput from "./components/SearchInput";
// import ItemDesignSelector from "./pages/Designwiseimg";
// import { ImageStatusProvider } from "./context/ImageStatusContext";
// import ImageStatusChecker from "./pages/ImageStatusChecker";
// import { AppSettingsProvider } from "./context/AppSettingsContext";
// import AppSettings from "./pages/AppSettings";
// // import Quot from './components/Quotation'
// import QuotationBillingSystem from "./components/RetailQuotation/QuotationBillingSystem";
// import { lazy, Suspense } from "react";
// import { detectPlatform } from "./utils/platform";
// import AuthValidator from "./components/AuthValidator";
// import AdminProtectedRoute from "./routes/AdminProtectedRoute";
// import BlobManager from "./components/deleteimage";
// import ExhibitionControlls from "./components/exhibition/ExhibitionControlls";
// import QuotationModule from './pages/QuotationModule';
// import { initExhibitionDB } from "./components/exhibition/db/exhibition";
// import ErrorBoundary from "./components/exhibition/ErrorBoundary";
// import StockPage from "./components/exhibition/StockPage";
// import BillPreviewScreen from "./components/RetailQuotation/Billpreviewscreen";

// const Quot = lazy(() => import("./components/Quotation"));


// //import ImgApp from './AI/Imgscale'
// //import ScaleImageGenerator from "./AI/ScaleImage"
// // import JewelleryScaleApp from './AI/ImageWithScale'
// //import ImgApp from './AI/ImageWithScale'
// //import MultiImage from './components/MultiImage'
// const MultiImage = lazy(() => import("./components/MultiImage"));
// //import ImageGenerator from './AI/ImageGenerator'

// //import ImageCropperComponent from "./pages/ImageCropperComponent";
// //import { useSafeAreaTop, useSafeAreaBottom } from "./utils/safeArea";
// function AppRoutes() {
//   const navigate = useNavigate();
//   const location = useLocation();
//   //   const top = useSafeAreaTop();
//   // const bottom = useSafeAreaBottom();

//   useEffect(() => {
//     let handler;

//     (async () => {
//       handler = await CapacitorApp.addListener("backButton", () => {
//         if (location.pathname === "/" || location.pathname === "/login") {
//           CapacitorApp.exitApp();
//         } else {
//           navigate(-1);
//         }
//       });
//     })();

//     return () => {
//       if (handler) handler.remove();
//     };
//   }, [location, navigate]);

//   return (
//     <Suspense
//       fallback={
//         <div style={{ textAlign: "center", padding: 20 }}>Loading...</div>
//       }
//     >
//       <Routes>
//         {/* <Route path='/scan' element={<ScanPage />} /> */}
//         <Route path="/login" element={<Login />} />
//         <Route
//           path="/"
//           element={
//             <ProtectedRoute>
//               <Layout />
//             </ProtectedRoute>
//           }
//         >
//           <Route index element={<SearchInput />} />
//           <Route
//             path="sold-report"
//             element={
//               <AdminProtectedRoute>
//                 <SoldProvider>
//                   <SoldReport />
//                 </SoldProvider>
//               </AdminProtectedRoute>
//             }
//           />
//           <Route path="images-not-found" element={<ImageStatusChecker />} />
//           <Route path="design" element={<ItemDesignSelector />} />
//           <Route path="setting" element={<AppSettings />} />
//           {/* <Route path='edit' element={<Quot />} /><MultiImage /> */}
//           <Route path="images" element={ <MultiImage />} />
//           <Route path="/bill-preview" element={<BillPreviewScreen />} />
//           <Route path="manage-blob-check" element={<BlobManager />} />
//         </Route>
//         {/* <Route path="/quot" element={<QuotationBillingSystem />}>
//   <Route index element={<QuotationModule />} />
// </Route> */}
//         <Route path="/quot" element={<QuotationBillingSystem />} />
//         <Route
//           path="exhibition-control"
//           element={
//             <ErrorBoundary>
//               <ExhibitionControlls />
//             </ErrorBoundary>
//           }
//         />{" "}
//         {/* <Route path="exhibition-control" element={<StockPage />} /> */}
//         {/* <Route path="images" element={ <MultiImage /> } /> */}
//       </Routes>
//     </Suspense>
//   );
// }

// function App() {
//   const [dbReady, setDbReady] = useState(false);
//   const [dbError, setDbError] = useState(null);

//   // useEffect(() => {
//   //   const platform = detectPlatform();
//   //   console.log("App started on platform:", platform);

//   //   // Initialize databases
//   //   const initDatabases = async () => {
//   //     try {
//   //       console.log("🔄 Initializing databases...");

//   //       // Initialize main stock database
//   //       // await initDB();
//   //       // console.log("✓ Stock database initialized");

//   //       // Initialize exhibition database
//   //       await initExhibitionDB();
//   //       console.log("✓ Exhibition database initialized");

//   //       console.log("✅ All databases ready!");
//   //       setDbReady(true);
//   //     } catch (error) {
//   //       console.error("❌ Database initialization failed:", error);
//   //       setDbError(error.message);
//   //     }
//   //   };

//   //   initDatabases();
//   // }, []); // 👈 EMPTY dependency → runs once

//   // Show loading screen while databases initialize
//   // if (!dbReady) {
//   //   if (dbError) {
//   //     return (
//   //       <div
//   //         style={{
//   //           display: "flex",
//   //           justifyContent: "center",
//   //           alignItems: "center",
//   //           height: "100vh",
//   //           flexDirection: "column",
//   //           gap: "16px",
//   //           padding: "20px",
//   //           textAlign: "center",
//   //         }}
//   //       >
//   //         <h2 style={{ color: "#d32f2f" }}>⚠️ Database Error</h2>
//   //         <p style={{ color: "#666" }}>{dbError}</p>
//   //         <button
//   //           onClick={() => window.location.reload()}
//   //           style={{
//   //             padding: "10px 20px",
//   //             background: "#1976d2",
//   //             color: "white",
//   //             border: "none",
//   //             borderRadius: "4px",
//   //             cursor: "pointer",
//   //             fontSize: "14px",
//   //           }}
//   //         >
//   //           🔄 Retry
//   //         </button>
//   //       </div>
//   //     );
//   //   }

//   //   return (
//   //     <div
//   //       style={{
//   //         display: "flex",
//   //         justifyContent: "center",
//   //         alignItems: "center",
//   //         height: "100vh",
//   //         flexDirection: "column",
//   //         gap: "16px",
//   //       }}
//   //     >
//   //       <div>Initializing Database...</div>
//   //       <div
//   //         style={{
//   //           width: "40px",
//   //           height: "40px",
//   //           border: "4px solid #f3f3f3",
//   //           borderTop: "4px solid #3498db",
//   //           borderRadius: "50%",
//   //           animation: "spin 1s linear infinite",
//   //         }}
//   //       />
//   //       <style>{`
//   //         @keyframes spin {
//   //           0% { transform: rotate(0deg); }
//   //           100% { transform: rotate(360deg); }
//   //         }
//   //       `}</style>
//   //     </div>
//   //   );
//   // }

//   return (
//     <BrowserRouter>
//       <AppSettingsProvider>
//         <AppProvider>
//           <SearchProvider>
//             <ImageStatusProvider>
//               <AppRoutes />
//             </ImageStatusProvider>
//           </SearchProvider>
//         </AppProvider>
//       </AppSettingsProvider>
//     </BrowserRouter>
//   );
// }

// export default App;


// src/App.jsx
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  useLocation,
  Outlet,
} from "react-router-dom";
import { useEffect, useState } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { AppProvider } from "./context/AppContext";
import { TenantProvider } from "./context/TenantContext";
import { StaffProvider } from "./context/StaffContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import LicenseActivation from "./pages/LicenseActivation";
import SoldReport from "./pages/SoldReport";
import Layout from "./components/Layout";
import "./App.css";
import { SoldProvider } from "./context/SoldContext";
import ScanPage from "./pages/ScanPage";
import { SearchProvider } from "./context/SearchContext";
import SearchInput from "./components/SearchInput";
import ItemDesignSelector from "./pages/Designwiseimg";
import { ImageStatusProvider } from "./context/ImageStatusContext";
import ImageStatusChecker from "./pages/ImageStatusChecker";
import { AppSettingsProvider } from "./context/AppSettingsContext";
import AppSettings from "./pages/AppSettings";
// import Quot from './components/Quotation'
import { lazy, Suspense } from "react";
import { detectPlatform } from "./utils/platform";
import AuthValidator from "./components/AuthValidator";
import AdminProtectedRoute from "./routes/AdminProtectedRoute";
import BlobManager from "./components/deleteimage";
import ExhibitionControlls from "./components/exhibition/ExhibitionControlls";
import BillPreviewScreen from "./components/RetailQuotation/Billpreviewscreen";
import ErrorBoundary from "./components/exhibition/ErrorBoundary";
import StockPage from "./components/exhibition/StockPage";
import ExhibitionOrdersScreen from "./components/exhibition/ExhibitionOrdersScreen";
import CreateOrderScreen from "./components/exhibition/CreateOrderScreen";

// import { requestStoragePermission } from "./components/exhibition/imageUtils";
import { initExhibitionDB } from "./components/exhibition/db/exhibition";
import TopPicksItem from "./components/exhibition/TopPicksItem";
import QuotationBillingSystem from "./components/RetailQuotation/QuotationBillingSystem";

// const Quot = lazy(() => import("./components/Quotation"));

//import ImgApp from './AI/Imgscale'
//import ScaleImageGenerator from "./AI/ScaleImage"
// import JewelleryScaleApp from './AI/ImageWithScale'
//import ImgApp from './AI/ImageWithScale'
//import MultiImage from './components/MultiImage'
const MultiImage = lazy(() => import("./components/MultiImage"));
//import ImageGenerator from './AI/ImageGenerator'

//import ImageCropperComponent from "./pages/ImageCropperComponent";
//import { useSafeAreaTop, useSafeAreaBottom } from "./utils/safeArea";
function AppRoutes() {
  const navigate = useNavigate();
  const location = useLocation();
  //   const top = useSafeAreaTop();
  // const bottom = useSafeAreaBottom();

  useEffect(() => {
    let handler;

    (async () => {
      handler = await CapacitorApp.addListener("backButton", () => {
        if (location.pathname === "/" || location.pathname === "/login") {
          CapacitorApp.exitApp();
        } else {
          navigate(-1);
        }
      });
    })();

    return () => {
      if (handler) handler.remove();
    };
  }, [location, navigate]);
  // useEffect(() => {
  //   const init = async () => {
  //     // await requestStoragePermission();
  //     await initExhibitionDB();
  //   };
  //   init();
  // }, []);

  return (
    <Suspense
      fallback={
        <div style={{ textAlign: "center", padding: 20 }}>Loading...</div>
      }
    >
      <Routes>
        {/* <Route path='/scan' element={<ScanPage />} /> */}
        <Route path="/login" element={<LicenseActivation />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<SearchInput />} />
          <Route
            path="sold-report"
            element={
              <AdminProtectedRoute>
                <SoldProvider>
                  <SoldReport />
                </SoldProvider>
              </AdminProtectedRoute>
            }
          />
          <Route path="images-not-found" element={<ImageStatusChecker />} />
          <Route path="design" element={<ItemDesignSelector />} />
          <Route path="setting" element={<AppSettings />} />
          {/* <Route path='edit' element={<Quot />} /> */}
          <Route path="images" element={<MultiImage />} />
          <Route path="bill-preview" element={<BillPreviewScreen />} />
          <Route path="manage-blob-check" element={<BlobManager />} />
        </Route>
        {/* <Route path="/quot" element={<Outlet />}>
  <Route index element={<Quot />} />
</Route> */}
      <Route path="/quot" element={<QuotationBillingSystem />} />
        <Route
          path="exhibition-control"
          element={
            <ErrorBoundary>
              <ExhibitionControlls />
            </ErrorBoundary>
          }
        />
        <Route
          path="exhibition-orders"
          element={
            <ErrorBoundary>
              <ExhibitionOrdersScreen />
            </ErrorBoundary>
          }
        />
        <Route
          path="exhibition-create-order"
          element={
            <ErrorBoundary>
              <CreateOrderScreen />
            </ErrorBoundary>
          }
        />

        <Route
          path="exhibition-stock"
          element={
            <ErrorBoundary>
              <StockPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="top-picks"
          element={
            <ErrorBoundary>
              <TopPicksItem />
            </ErrorBoundary>
          }
        />
      </Routes>
    </Suspense>
  );
}

function App() {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState(null);

  useEffect(() => {
    const platform = detectPlatform();
    console.log("App started on platform:", platform);

    // Initialize databases
    const initDatabases = async () => {
      try {
        console.log("🔄 Initializing databases...");

        // Initialize main stock database
        // await initDB();
        // console.log("✓ Stock database initialized");

        // Initialize exhibition database
        await initExhibitionDB();
        console.log("✓ Exhibition database initialized");

        console.log("✅ All databases ready!");
        setDbReady(true);
      } catch (error) {
        console.error("❌ Database initialization failed:", error);
        setDbError(error.message);
      }
    };

    initDatabases();
  }, []); // 👈 EMPTY dependency → runs once

  // Show loading screen while databases initialize
  if (false) {
    if (dbError) {
      return (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "100vh",
            flexDirection: "column",
            gap: "16px",
            padding: "20px",
            textAlign: "center",
          }}
        >
          <h2 style={{ color: "#d32f2f" }}>⚠️ Database Error</h2>
          <p style={{ color: "#666" }}>{dbError}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: "10px 20px",
              background: "#1976d2",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            🔄 Retry
          </button>
        </div>
      );
    }

    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div>Initializing Database...</div>
        <div
          style={{
            width: "40px",
            height: "40px",
            border: "4px solid #f3f3f3",
            borderTop: "4px solid #3498db",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
          }}
        />
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <TenantProvider>
        <StaffProvider>
          <AppSettingsProvider>
            <AppProvider>
              <SearchProvider>
                <ImageStatusProvider>
                  <AppRoutes />
                </ImageStatusProvider>
              </SearchProvider>
            </AppProvider>
          </AppSettingsProvider>
        </StaffProvider>
      </TenantProvider>
    </BrowserRouter>
  );
}


export default App;