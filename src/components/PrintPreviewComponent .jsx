import React, { useState, useEffect,useRef } from 'react';
import { X,Printer as PrinterIcon, Settings, ChevronLeft, ChevronRight, Share2 } from 'lucide-react';
import { BluetoothSerial } from '@awesome-cordova-plugins/bluetooth-serial';
import JsBarcode from 'jsbarcode';
import { Printer } from '@bcyesil/capacitor-plugin-printer';
// import { useEffect, useRef } from 'react';
//import { firstValueFrom } from 'rxjs';  // Add this line
 import { useSafeAreaTop } from '../utils/safeArea';
  import { useSafeAreaBottom } from '../utils/safeArea';
  import { useAppContext } from '../context/AppContext';
// For Capacitor platform detection
const getPlatform = () => {
  if (typeof window !== 'undefined' && window.Capacitor) {
    return window.Capacitor.getPlatform();
  }
  return 'web';
};
// Add this component above PrintPreviewComponent definition
const BarcodeDisplay = ({ value }) => {
  const svgRef = useRef(null);
  useEffect(() => {
    if (svgRef.current && value) {
      try {
        JsBarcode(svgRef.current, value, {
          format: 'CODE128',
          width: 1.5,
          height: 35,
          displayValue: true,
          fontSize: 10,
          margin: 2,
        });
      } catch(e) { console.error('Barcode error', e); }
    }
  }, [value]);
  if (!value) return null;
  return <svg ref={svgRef} style={{ maxWidth: '100%' }} />;
};
const PrintPreviewComponent = ({ itemDetails,fieldConfig, onClose, gstMode = 'with' }) => {
  const [selectedTemplate, setSelectedTemplate] = useState('template1');
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [printerDialogOpen, setPrinterDialogOpen] = useState(false);
  const [printers, setPrinters] = useState([]);
  const [bluetoothStatus, setBluetoothStatus] = useState(false);
  const [connectingPrinter, setConnectingPrinter] = useState(null); 
  const safeAreaTop = useSafeAreaTop()
  const safeAreaBottom = useSafeAreaBottom()
  const [printFields, setPrintFields] = useState({});
  const [printMethodDialogOpen, setPrintMethodDialogOpen] = useState(false);
  const { isSafeArea } = useAppContext();
// ESC/POS formatting commands - Enhanced for MAXIMUM BOLD
   const ESC_POS = {
  // Initialization
  INIT_PRINTER: '\x1B\x40',
  
  // REGULAR BOLD (for labels and values)
  BOLD_ON: '\x1B\x45\x01\x1B\x47\x01',  // Bold + Emphasized
  BOLD_OFF: '\x1B\x45\x00\x1B\x47\x00',
  
  // MEGA BOLD (for headings and NET AMOUNT) - Double width makes it bigger and bolder
  MEGA_BOLD_ON: '\x1B\x45\x01\x1B\x47\x01\x1B\x21\x20',  // Bold + Emphasized + Double Width
  MEGA_BOLD_OFF: '\x1B\x45\x00\x1B\x47\x00\x1B\x21\x00',
  
  // Alignment
  ALIGN_LEFT: '\x1B\x61\x00',
  ALIGN_CENTER: '\x1B\x61\x01',
  ALIGN_RIGHT: '\x1B\x61\x02',
  
  // Other
  LINE_FEED: '\n',
  DENSITY_DARK: '\x1D\x7C\x02',
};

// const printWithNativeDialog = async () => {
//   const html = generatePrintHTML(); // your existing function
//   await Printer.print(html, {
//     name: 'Estimate',
//     duplex: false,
//   });
// };
const printWithNativeDialog = async () => {
  // Generate HTML
  const htmlContent = selectedTemplate === 'template1'
    ? generateTemplate3HTML()
    : selectedTemplate === 'template2'
    ? generateTemplate1HTML()
    : generateTemplate2HTML();

  // For template1, render barcode into HTML before printing
  let finalHTML = htmlContent;
  if (selectedTemplate === 'template1' && totalData.billno) {
    // Render barcode to canvas, get data URL, inject as <img>
    try {
      const canvas = document.createElement('canvas');
      JsBarcode(canvas, String(totalData.billno), {
        format: 'CODE128',
        width: 1.5,
        height: 40,
        displayValue: false,
        margin: 0,
      });
      const dataUrl = canvas.toDataURL('image/png');
      // Replace the svg placeholder with an img tag
      finalHTML = finalHTML.replace(
        '<svg id="preview-barcode-svg" style="display:block;"></svg>',
        `<img src="${dataUrl}" style="height:40px; display:block;" />`
      );
    } catch(e) {
      console.error('Barcode canvas error:', e);
      // Remove the placeholder if barcode fails
      finalHTML = finalHTML.replace(
        '<svg id="preview-barcode-svg" style="display:block;"></svg>',
        ''
      );
    }
  }

  const fullHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        @media print {
          @page { size: 80mm auto; margin: 0; }
          body { margin: 0; }
        }
        body {
          font-family: 'Arial', 'Helvetica', sans-serif;
          font-size: 11px;
          width: 74mm;
          margin: 0 auto;
        }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #000; padding: 2px 5px; font-size: 10px; }
        th { font-weight: bold; }
      </style>
    </head>
    <body>${finalHTML}</body>
    </html>
  `;

  await Printer.print({
    content: fullHTML,
    name: `Estimate-${totalData.billno || new Date().getTime()}`,
    orientation: 'portrait',
  });
};
  // Build print fields from fieldConfig on mount/update
  useEffect(() => {
    if (!fieldConfig) return;

    const newPrintFields = Object.keys(fieldConfig).reduce((acc, key) => {
      acc[key] = fieldConfig[key]?.print ?? false;
      return acc;
    }, {});

    setPrintFields(newPrintFields);
  }, [fieldConfig]);
//console.log("item",itemDetails);

const items = Object.keys(itemDetails)
  .filter(key => key.startsWith('item'))
  .map(key => itemDetails[key]);

const totalData = itemDetails.Total || itemDetails.total || {};

console.log("Items:", items);
console.log("Total:", totalData);


  // Check platform
  const platform = getPlatform();

  useEffect(() => {
    if (platform === 'android') {
      console.log('Platform:', platform);
      console.log('BluetoothSerial available:', typeof window.BluetoothSerial !== 'undefined');
      console.log('Capacitor available:', typeof window.Capacitor !== 'undefined');
      
      requestBluetoothPermissions();
      //loadDefaultPrinter();
    } else {
      console.log('Not Android platform, Bluetooth features disabled');
    }
  }, []);

  // Request Bluetooth runtime permissions (Android 12+)
  const requestBluetoothPermissions = async () => {
    if (platform !== 'android') return;

    try {
      // Check if cordova-plugin-android-permissions is available
      if (window.cordova && window.cordova.plugins && window.cordova.plugins.permissions) {
        const permissions = window.cordova.plugins.permissions;
        
        const requiredPermissions = [
          permissions.BLUETOOTH_CONNECT,
          permissions.BLUETOOTH_SCAN,
        ];

        console.log('🔐 Requesting Bluetooth permissions...');

        // Check and request each permission
        for (const permission of requiredPermissions) {
          try {
            await new Promise((resolve, reject) => {
              permissions.checkPermission(permission, (status) => {
                if (status.hasPermission) {
                  console.log(`✅ ${permission} already granted`);
                  resolve();
                } else {
                  console.log(`⚠️ ${permission} not granted, requesting...`);
                  permissions.requestPermission(
                    permission,
                    (result) => {
                      if (result.hasPermission) {
                        console.log(`✅ ${permission} granted`);
                        resolve();
                      } else {
                        console.log(`❌ ${permission} denied`);
                        reject(new Error(`Permission ${permission} denied`));
                      }
                    },
                    (error) => {
                      console.error(`❌ Error requesting ${permission}:`, error);
                      reject(error);
                    }
                  );
                }
              }, (error) => {
                console.error(`❌ Error checking ${permission}:`, error);
                reject(error);
              });
            });
          } catch (permError) {
            console.error('Permission error:', permError);
            // Continue even if one permission fails
          }
        }

        console.log('✅ All permission checks completed');
        checkBluetooth();
      } else {
        // Fallback: If permission plugin not available, try to proceed anyway
        console.warn('⚠️ cordova-plugin-android-permissions not found, attempting without explicit permission checks');
        
        // Try using native Android permission request if available
        if (window.BluetoothSerial && window.BluetoothSerial.requestPermissions) {
          try {
            await window.BluetoothSerial.requestPermissions();
            console.log('✅ Permissions requested via BluetoothSerial');
          } catch (error) {
            console.warn('Could not request permissions via BluetoothSerial:', error);
          }
        }
        
        checkBluetooth();
      }
    } catch (error) {
      console.error('❌ Permission request failed:', error);
      alert('Bluetooth permissions are required. Please enable them in Android Settings > Apps > Your App > Permissions');
      checkBluetooth(); // Try anyway
    }
  };

  
  // Check Bluetooth
  const checkBluetooth = async () => {
    console.log('📡 Checking Bluetooth... Platform:', platform);
    
    try {
      const enabled = await BluetoothSerial.isEnabled();
      // console.log('✅ Bluetooth enabled:', enabled);
      setBluetoothStatus(true);
      //checkAnyPrinterConnected();
    } catch (error) {
      // console.error('❌ Bluetooth check error:', error);
      setBluetoothStatus(false);
      
      // Try to enable Bluetooth
      try {
        await BluetoothSerial.enable();
        console.log('✅ Bluetooth enabled successfully');
        setBluetoothStatus(true);
       // checkAnyPrinterConnected();
      } catch (enableError) {
        // console.error('❌ Could not enable Bluetooth:', enableError);
        alert('Please enable Bluetooth manually and try again');
      }
    }
  };

 

const scanPrinters = () => {
  console.log('📋 Scanning for printers...');
  
  const found = [];
  if (window.bluetoothSerial) {
    window.bluetoothSerial.list(
      (classicDevices) => {
        found.push(
          ...classicDevices.map((dev) => ({ ...dev, type: "classic", id: dev.address }))
        );
        console.log('✅ Classic devices found:', classicDevices);
        
        if (window.ble) {
          window.ble.scan(
            [],
            5,
            (bleDevice) => {
              if (bleDevice.name?.toLowerCase().includes("printer")) {
                found.push({ ...bleDevice, type: "ble", id: bleDevice.id });
              }
              setPrinters([...found]);
            },
            (err) => console.log("BLE scan error", err)
          );
        } else {
          setPrinters([...found]);
        }
        
        if (found.length === 0) {
          alert('No paired Bluetooth devices found.\n\nPlease:\n1. Go to Android Settings > Bluetooth\n2. Pair your printer\n3. Come back and try again');
        }
      },
      (err) => {
        console.log("Bluetooth Serial error", err);
        alert('Error fetching printers.\n\nPlease make sure:\n1. Bluetooth is ON\n2. Location permission is granted\n3. Printer is paired in Android Bluetooth settings');
      }
    );
  } else {
    alert('Bluetooth plugin not available');
  }
};
const connectAndPrint = (printer) => {
  setConnectingPrinter(printer.id);
  console.log('🔌 Connecting to printer:', printer.name, printer.id);
  
  // Generate the print data
  // const htmlContent = selectedTemplate === 'template1' 
  //   ? generateTemplate1HTML() 
  //   : selectedTemplate === 'template2'
  //   ? generateTemplate2HTML()
  //   : generateTemplate3HTML();
   let escposData = ""
    try {
   escposData = selectedTemplate === 'template1'
  ? generateTemplate3Thermal()
  : selectedTemplate === 'template2'
  ?convertHTMLToThermalText(generateTemplate1HTML()) 
  :convertHTMLToThermalText(generateTemplate2HTML())// ← directly returns ESC/POS, skips HTML converter
   } catch (e) {
     console.error('Print data generation error:', e);
    alert('Print data error: ' + e.message);
    setConnectingPrinter(null);
    return;
  }
  // const escposData = convertHTMLToThermalText(htmlContent);
  
  // Convert to byte array with proper encoding
  const encoder = new TextEncoder();
  const byteArray = encoder.encode(escposData);

  if (printer.type === "classic") {
    window.bluetoothSerial.connect(
      printer.id,
      () => {
        console.log('✅ Connected successfully');
        // For Xprinters, try sending in chunks
        const chunkSize = 100;
        let offset = 0;

        const sendNextChunk = () => {
          if (offset >= byteArray.length) {
            // All data sent
            setTimeout(() => {
              window.bluetoothSerial.disconnect(
                () => {
                  console.log("Disconnected");
                  setConnectingPrinter(null);
                  setPrinterDialogOpen(false);
                  //alert(`Printed successfully to ${printer.name}`);
                },
                (err) => {
                  console.log("Disconnect error", err);
                  setConnectingPrinter(null);
                }
              );
            }, 500);
            return;
          }

          const chunk = byteArray.slice(offset, offset + chunkSize);
          offset += chunkSize;

          window.bluetoothSerial.write(
            chunk.buffer, 
            sendNextChunk, 
            (err) => {
              alert("Write error: " + err);
              window.bluetoothSerial.disconnect();
              setConnectingPrinter(null);
            }
          );
        };

        sendNextChunk();
      },
      (err) => {
        alert("Connect failed: " + err);
        setConnectingPrinter(null);
      }
    );
  } else if (printer.type === "ble") {
    window.ble.connect(
      printer.id,
      (peripheral) => {
        //console.log('✅ BLE Connected successfully');
        const service = "0000FFE0-0000-1000-8000-00805F9B34FB";
        const characteristic = "0000FFE1-0000-1000-8000-00805F9B34FB";

        // Send data in chunks for BLE
        const chunkSize = 20; // BLE typically has smaller MTU
        let offset = 0;

        const sendNextChunk = () => {
          if (offset >= byteArray.length) {
            // All data sent
            setTimeout(() => {
              window.ble.disconnect(
                printer.id,
                () => {
                  console.log("Disconnected");
                  setConnectingPrinter(null);
                  setPrinterDialogOpen(false);
                  //alert(`Printed successfully to ${printer.name}`);
                },
                (err) => {
                  console.log("Disconnect error", err);
                  setConnectingPrinter(null);
                }
              );
            }, 500);
            return;
          }

          const chunk = byteArray.slice(offset, offset + chunkSize);
          offset += chunkSize;

          window.ble.write(
            printer.id,
            service,
            characteristic,
            chunk.buffer,
            sendNextChunk,
            (err) => {
              alert("BLE write error: " + err);
              window.ble.disconnect(printer.id);
              setConnectingPrinter(null);
            }
          );
        };

        sendNextChunk();
      },
      (err) => {
        alert("BLE connect failed: " + err);
        setConnectingPrinter(null);
      }
    );
  }
};


// Main print function
// const handlePrint = async () => {
//   if (platform === 'android') {
//     // Open printer dialog and scan for printers
//     await printWithNativeDialog();
//     setPrinterDialogOpen(true);
//     scanPrinters();
//   } else {
//     printToWeb();
//   }
// };
const handlePrint = async () => {
  if (platform === 'android') {
    try {
      await printWithNativeDialog();
    } catch (e) {
      console.error('Native print error:', e);
      alert('Print error: ' + (e?.message || JSON.stringify(e)));
    }
  } else {
    printToWeb();
  }
};

const handleNativePrint = async () => {
  setPrintMethodDialogOpen(false);
  try {
    await printWithNativeDialog();
  } catch (e) {
    console.error('Native print error:', e);
    alert('Print error: ' + (e?.message || JSON.stringify(e)));
  }
};

const handleBluetoothPrint = () => {
  setPrintMethodDialogOpen(false);
  setPrinterDialogOpen(true);
  scanPrinters();
};
//  const generateTemplate3Thermal = () => {
//   const W = 42; // total char width for 80mm paper
  
//   // Helper: pad string to fixed width
//   const padR = (str, len) => String(str || "").substring(0, len).padEnd(len, " ");
//   const padL = (str, len) => String(str || "").substring(0, len).padStart(len, " ");

//   // Helper: fixed-width table row  
//   // cols = [{text, width, align}]  align: 'L' or 'R'
//   const tableRow = (cols) => {
//     let line = "";
//     cols.forEach(col => {
//       if (col.align === "R") {
//         line += padL(col.text, col.width);
//       } else {
//         line += padR(col.text, col.width);
//       }
//     });
//     return line.substring(0, W) + "\n";
//   };

//   // Helper: wrap long text to multiple lines at given width
//   const wrapText = (text, width) => {
//     const words = String(text || "").split(" ");
//     const lines = [];
//     let current = "";
//     words.forEach(word => {
//       if ((current + " " + word).trim().length <= width) {
//         current = (current + " " + word).trim();
//       } else {
//         if (current) lines.push(current);
//         current = word;
//       }
//     });
//     if (current) lines.push(current);
//     return lines.length ? lines : [""];
//   };

//   const divider = (char = "-") => char.repeat(W) + "\n";

//   let text = ESC_POS.INIT_PRINTER;
//   text += ESC_POS.DENSITY_DARK;

//   // --- HEADING ---
//   text += ESC_POS.ALIGN_CENTER;
//   text += ESC_POS.MEGA_BOLD_ON;
//   text += "ESTIMATION\n";
//   text += ESC_POS.MEGA_BOLD_OFF;

//   text += ESC_POS.ALIGN_LEFT;
//   text += divider("=");

//   // --- DATE / TIME ---
//   const first = items[0] || {};
//   const goldRate  = first.rate ? first.rate : "";
//   const silverRate= first.metal?.toLowerCase().includes("silver") ? first.rate : "";

//   text += ESC_POS.BOLD_ON;
//   text += tableRow([
//     { text: "Date:", width: 10, align: "L" },
//     { text: new Date().toLocaleDateString("en-GB"), width: 16, align: "L" },
//     { text: "Time:", width: 6, align: "L" },
//     { text: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), width: 10, align: "L" },
//   ]);

//   if (goldRate)   text += ` Rate : ${goldRate}\n`;
//   if (silverRate) text += `Silver Rate: ${silverRate}\n`;
//   text += ESC_POS.BOLD_OFF;

//   text += divider("=");

//   // --- TABLE HEADER ---
//   // Columns: Desc(16) QTY(5) Gr.Wt(7) VA(6) AMT(8)
//   const COL = { DESC: 16, QTY: 5, GWT: 7, VA: 6, AMT: 8 };

//   text += ESC_POS.BOLD_ON;
//   text += tableRow([
//     { text: "Desc",  width: COL.DESC, align: "L" },
//     { text: "QTY",   width: COL.QTY,  align: "R" },
//     { text: "Gr.Wt", width: COL.GWT,  align: "R" },
//     { text: "VA",    width: COL.VA,   align: "R" },
//     { text: "AMT",   width: COL.AMT,  align: "R" },
//   ]);
//   text += ESC_POS.BOLD_OFF;
//   text += divider("=");

//   // --- ITEMS ---
//   items.forEach((i) => {
//     const row1 = [i.tagNo, i.purity, i.itemName, i.designName]
//       .filter(Boolean).join(" - ");

//     // Row 1: wrap info text across full width
//     const infoLines = wrapText(row1, W);
//     text += ESC_POS.BOLD_ON;
//     infoLines.forEach(line => {
//       text += line + "\n";
//     });
//     text += ESC_POS.BOLD_OFF;

//     // Row 2: values in columns
//     text += tableRow([
//       { text: "",           width: COL.DESC, align: "L" },
//       { text: i.pcs || "",  width: COL.QTY,  align: "R" },
//       { text: i.grossWt || "", width: COL.GWT, align: "R" },
//       { text: i.vaInGms || "", width: COL.VA,  align: "R" },
//       { text: i.total || "", width: COL.AMT,  align: "R" },
//     ]);

//     text += divider("-");
//   });

//   // --- TOTAL ROW ---
//   text += ESC_POS.BOLD_ON;
//   text += tableRow([
//     { text: "Total",   width: COL.DESC, align: "L" },
//     { text: String(items.reduce((s, x) => s + parseFloat(x.pcs || 0), 0) || ""),
//       width: COL.QTY, align: "R" },
//     { text: items.reduce((s, x) => s + parseFloat(x.grossWt || 0), 0).toFixed(3),
//       width: COL.GWT, align: "R" },
//     { text: "",        width: COL.VA,   align: "R" },
//     { text: totalData.subtotal || "0.00", width: COL.AMT, align: "R" },
//   ]);
//   text += ESC_POS.BOLD_OFF;
//   text += divider("=");

//   // --- CHARGES ---
//   if (totalData.totalDiscount && parseFloat(totalData.totalDiscount) > 0) {
//     text += ESC_POS.BOLD_ON;
//     text += tableRow([
//       { text: "Discount:", width: W - 10, align: "L" },
//       { text: parseFloat(totalData.totalDiscount).toFixed(2), width: 10, align: "R" },
//     ]);
//     text += ESC_POS.BOLD_OFF;
//   }

//   if (gstMode === "with") {
//     text += ESC_POS.BOLD_ON;
//     text += tableRow([{ text: "GST Value:", width: W - 10, align: "L" }, { text: totalData.gstTotal || "0.00", width: 10, align: "R" }]);
//     text += tableRow([{ text: "CGST@1.50%:", width: W - 10, align: "L" }, { text: totalData.totalCGST || "0.00", width: 10, align: "R" }]);
//     text += tableRow([{ text: "SGST@1.50%:", width: W - 10, align: "L" }, { text: totalData.totalSGST || "0.00", width: 10, align: "R" }]);
//     text += ESC_POS.BOLD_OFF;
//   }

//   // Final Amt
//   // text += divider("-");
//   // text += ESC_POS.BOLD_ON;
//   // text += tableRow([
//   //   { text: "Final Amt =>", width: W - 10, align: "L" },
//   //   { text: totalData.finalAmount || "0.00", width: 10, align: "R" },
//   // ]);
//   // text += ESC_POS.BOLD_OFF;

//   // // Old Metal (after Final Amt)
//   // if (totalData.oldMetal && parseFloat(totalData.oldMetal) > 0) {
//   //   text += ESC_POS.BOLD_ON;
//   //   text += tableRow([
//   //     { text: "(-) Old:", width: W - 10, align: "L" },
//   //     { text: String(totalData.oldMetal), width: 10, align: "R" },
//   //   ]);
//   //   text += ESC_POS.BOLD_OFF;
//   // }
// // Final Amt + Old Metal — only show both when oldMetal exists
//   if (totalData.totalOldMetal && parseFloat(totalData.totalOldMetal) > 0) {
//     text += divider("-");
//     text += ESC_POS.BOLD_ON;
//     text += tableRow([
//       { text: "Final Amt =>", width: W - 10, align: "L" },
//       { text:totalData.netAmount-totalData.totalOldMetal || "0.00", width: 10, align: "R" },
//     ]);
//     text += tableRow([
//       { text: "(-) Old:", width: W - 10, align: "L" },
//       { text: String(totalData.totalOldMetal), width: 10, align: "R" },
//     ]);
//     text += ESC_POS.BOLD_OFF;
//   }
//   // Net Amount — MEGA BOLD
//   // text += divider("=");
//   text += ESC_POS.ALIGN_CENTER;
//   text += ESC_POS.MEGA_BOLD_ON;
//   // MEGA BOLD is double-width so use half width (21 chars)
//   const netLabel = "NET AMT:";
//   const netValue = String(totalData.netAmount || "0.00");
//   const netSpaces = 21 - netLabel.length - netValue.length;
//   text += netLabel + " ".repeat(Math.max(1, netSpaces)) + netValue + "\n";
//   text += ESC_POS.MEGA_BOLD_OFF;

//   text += "\n\n\n";
//   return text;
// };

const generateTemplate3Thermal = () => {
  const W = 42;

  const padR = (str, len) => String(str ?? "").substring(0, len).padEnd(len, " ");
  const padL = (str, len) => String(str ?? "").substring(0, len).padStart(len, " ");

  // bordered table — ASCII only, safe for TextEncoder
  const tTop = (cols) => {
    let line = "+";
    cols.forEach(c => { line += "-".repeat(c.width + 2) + "+"; });
    return line + "\n";
  };
  const tRow = (cols, cells) => {
    let line = "|";
    cols.forEach((c, i) => {
      const val = String(cells[i] ?? "");
      const cell = c.align === "R"
        ? val.substring(0, c.width).padStart(c.width, " ")
        : val.substring(0, c.width).padEnd(c.width, " ");
      line += " " + cell + " |";
    });
    return line + "\n";
  };

  const divEq   = "=".repeat(W) + "\n";
  const divDash = "-".repeat(W) + "\n";

  let text = ESC_POS.INIT_PRINTER + ESC_POS.DENSITY_DARK;

  // ── HEADING ──
  text += ESC_POS.ALIGN_CENTER;
  text += ESC_POS.MEGA_BOLD_ON;
  text += "Rough Estimate\n";
  text += ESC_POS.MEGA_BOLD_OFF;
  text += "\n";

  // ── BARCODE ──
  // Must be sent as raw bytes SEPARATELY — cannot go through TextEncoder
  // So we use a marker that connectAndPrint will handle
  // For now just print bill no as text fallback
  if (totalData.billno) {
    text += ESC_POS.ALIGN_LEFT;
    text += `* ${totalData.billno} *\n`;  // text fallback until raw byte fix
  }

  // ── DATE / EST / RATE ──
  text += ESC_POS.ALIGN_LEFT;
  text += ESC_POS.BOLD_ON;
  const first = items[0] || {};
  text += `Date ${new Date().toLocaleDateString("en-GB")}\n`;
  if (totalData.billno) text += `Est No: ${totalData.billno}\n`;
  if (first.rate)       text += `Rate : ${first.rate}\n`;
  text += ESC_POS.BOLD_OFF;
  text += divDash;

  // ── ITEMS — plain rows, no grid ──
  // Col widths: Item(16) Qty(4) GrWt(8) VA(6) Amt(8) = 42 exactly
  // text += ESC_POS.BOLD_ON;
  // text += padR("Item",16) + padL("Qty",4) + padL("Gr Wt",8) + padL("V.A",6) + padL("Amt",8) + "\n";
  // text += ESC_POS.BOLD_OFF;
  // text += divDash;

  // items.forEach(i => {
  //   const nameStr = [i.tagNo, i.itemName, i.designName].filter(Boolean).join(" ");
  //   text += nameStr.substring(0, W) + "\n";
  //   text += padR("", 16)
  //     + padL(i.pcs || "", 4)
  //     + padL(i.grossWt ? parseFloat(i.grossWt).toFixed(3) : "", 8)
  //     + padL(i.vaInGms ? parseFloat(i.vaInGms).toFixed(2) : "", 6)
  //     + padL(i.total   ? parseFloat(i.total).toFixed(0)   : "", 8)
  //     + "\n";
  //   text += divDash;
  // });

  // // Total row
  // text += ESC_POS.BOLD_ON;
  // text += padR("Total", 16)
  //   + padL(String(items.reduce((s,x) => s + parseFloat(x.pcs||0), 0)), 4)
  //   + padL(items.reduce((s,x) => s + parseFloat(x.grossWt||0), 0).toFixed(3), 8)
  //   + padL(items.reduce((s,x) => s + parseFloat(x.vaInGms||0), 0).toFixed(2), 6)
  //   + padL(parseFloat(totalData.subtotal||0).toLocaleString("en-IN"), 8)
  //   + "\n";
  // text += ESC_POS.BOLD_OFF;
  // text += divEq + "\n";

  // ── ITEMS — plain rows, no grid ──
  // Col widths: Item(10) Qty(4) GrWt(9) VA(8) Amt(11) = 42 exactly
  text += ESC_POS.BOLD_ON;
  text += padR("Item",10) + padL("Qty",4) + padL("Gr Wt",9) + padL("V.A",8) + padL("Amt",11) + "\n";
  text += ESC_POS.BOLD_OFF;
  text += divDash;

  items.forEach(i => {
    const nameStr = [i.tagNo, i.itemName, i.designName].filter(Boolean).join(" ");
    text += nameStr.substring(0, W) + "\n";
    text += padR("", 10)
      + padL(i.pcs || "", 4)
      + padL(i.grossWt ? parseFloat(i.grossWt).toFixed(3) : "", 9)
      + padL(i.vaInGms ? parseFloat(i.vaInGms).toFixed(3) : "", 8)
      + padL(i.total   ? parseFloat(i.total).toFixed(0)   : "", 11)
      + "\n";
    text += divDash;
  });

  // Total row
  text += ESC_POS.BOLD_ON;
  text += padR("Total", 10)
    + padL(String(items.reduce((s,x) => s + parseFloat(x.pcs||0), 0)), 4)
    + padL(items.reduce((s,x) => s + parseFloat(x.grossWt||0), 0).toFixed(3), 9)
    + padL(items.reduce((s,x) => s + parseFloat(x.vaInGms||0), 0).toFixed(3), 8)
    + padL(parseFloat(totalData.subtotal||0).toLocaleString("en-IN"), 11)
    + "\n";
  text += ESC_POS.BOLD_OFF;
  text += divEq + "\n";

  // ── SUMMARY — right aligned ──
  const urdItems    = (itemDetails && itemDetails.urdItems)    || [];
  const schemeItems = (itemDetails && itemDetails.schemeItems) || [];
  const hasOld    = urdItems.length > 0    && parseFloat(totalData.totalOldMetal    || 0) > 0;
  const hasScheme = schemeItems.length > 0 && parseFloat(totalData.totalSchemeValue || 0) > 0;
  const hasSr     = parseFloat(totalData.totalSrValue   || 0) > 0;
  const hasOrder  = parseFloat(totalData.totalOrderValue|| 0) > 0;

  text += ESC_POS.BOLD_ON;

  const fAmt = parseFloat(totalData.finalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });
  text += padL(`Final Amt => ${fAmt}`, W) + "\n";

  if (hasOld) {
    const v = parseFloat(totalData.totalOldMetal).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    text += padL(`(Old) => ${v}`, W) + "\n";
  }
  if (hasScheme) {
    const v = parseFloat(totalData.totalSchemeValue).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    text += padL(`(Scheme) => ${v}`, W) + "\n";
  }
  if (hasSr) {
    const v = parseFloat(totalData.totalSrValue).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    text += padL(`(Sale Return) => ${v}`, W) + "\n";
  }
  if (hasOrder) {
    const v = parseFloat(totalData.totalOrderValue).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    text += padL(`(Order Adv) => ${v}`, W) + "\n";
  }

  const nAmt = parseFloat(totalData.netAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });
  text += padL(`Net Amt => ${nAmt}`, W) + "\n";
  text += ESC_POS.BOLD_OFF;

  text += "\n";

  // ── CASH PAYABLE — MEGA BOLD ──
  text += ESC_POS.ALIGN_LEFT;
  text += ESC_POS.MEGA_BOLD_ON;
  text += `Cash Payable => ${nAmt}\n`;
  text += ESC_POS.MEGA_BOLD_OFF;
  text += "\n\n";

  // ── URD TABLE ──
  // Cols: Item(7) Gross(6) Dt/St(5) Wast(5) Rate(6) Amt(7) = 36 + 7 borders×3 = 57 TOO WIDE
  // Fix: use narrower cols that fit in 42
  // +--col--+--col--+ each col = width+3 (space+pipe+space on left, pipe on right)
  // 6 cols: try Item(6)+Gross(5)+Dt/St(5)+Wast(4)+Rate(5)+Amt(6) = 31 + 7*3 = 52 still too wide
  // 6 cols need: total_content = W - (ncols+1) = 42-7 = 35, minus 2 spaces per col = 35-12=23
  // So 6 cols sharing 23 content chars: 5+4+4+3+4+3 = 23
  if (hasOld) {
    text += ESC_POS.BOLD_ON;
    text += `[OLD Purchase] GOLD Value:${parseFloat(totalData.totalOldMetal).toLocaleString("en-IN",{minimumFractionDigits:2})}\n`;
    text += ESC_POS.BOLD_OFF;

    // 6 cols, total content 35 chars (42 - 7 separators)
    // Each col content width: Item(8) Gross(6) Dt/St(5) Wast(5) Rate(5) Amt(6) = 35
    const urdCols = [
      { width: 8, align: "L" },  // Item
      { width: 6, align: "R" },  // Gross
      { width: 5, align: "R" },  // Dt/St
      { width: 5, align: "R" },  // Wast
      { width: 5, align: "R" },  // Rate
      { width: 6, align: "R" },  // Amt
    ];
    // verify: 8+6+5+5+5+6 = 35 content + 7*(+2 spaces) = 35+14 = 49... still over
    // Real formula: total line = sum(width+2) + (ncols+1) pipes
    // = (35 + 12) + 7 = 54. Still over 42.
    // For 42: sum(width)+2*ncols+(ncols+1) = 42
    // sum(width) + 2*6 + 7 = 42 → sum(width) = 42-12-7 = 23
    // So 6 cols sharing 23: Item(5) Gross(4) Dt/St(4) Wast(3) Rate(4) Amt(3) = 23
    const urdColsFit = [
      { width: 5, align: "L" },  // Item
      { width: 4, align: "R" },  // Gross
      { width: 4, align: "R" },  // Dt/St
      { width: 3, align: "R" },  // Wast
      { width: 4, align: "R" },  // Rate
      { width: 3, align: "R" },  // Amt
    ];

    text += tTop(urdColsFit);
    text += tRow(urdColsFit, ["Item","Gross","Dt/St","Wast","Rate","Amt"]);
    text += tTop(urdColsFit);

    let grossTot = 0, amtTot = 0;
    urdItems.forEach(u => {
      const gross = parseFloat(u.gross    || 0);
      const dt    = parseFloat(u.lessdust || 0);
      const wast  = parseFloat(u.netwt    || 0);
      const rate  = parseFloat(u.irate    || 0);
      const amt   = parseFloat(u.ivalue   || 0);
      grossTot += gross;
      amtTot   += amt;
      text += tRow(urdColsFit, [
        u.puritytype || String(u.purity || ""),
        gross.toFixed(3),
        dt.toFixed(3),
        wast.toFixed(3),
        rate.toFixed(0),
        amt.toFixed(2),
      ]);
    });

    text += tTop(urdColsFit);
    text += tRow(urdColsFit, ["Total", grossTot.toFixed(3), "", "", "", amtTot.toFixed(2)]);
    text += tTop(urdColsFit);
    text += "\n";
  }

  // ── SCHEME TABLE ──
  // 3 cols: Scheme(name)+Months+Amt
  // sum(width)+2*3+(3+1) = 42 → sum(width) = 42-6-4 = 32
  // Scheme(18)+Months(7)+Amt(7) = 32 ✓
  if (hasScheme) {
    text += ESC_POS.BOLD_ON;
    text += `[Scheme Adjustment]:${parseFloat(totalData.totalSchemeValue).toLocaleString("en-IN",{minimumFractionDigits:2})}\n`;
    text += ESC_POS.BOLD_OFF;

    const scCols = [
      { width: 18, align: "L" },
      { width:  7, align: "R" },
      { width:  7, align: "R" },
    ];

    text += tTop(scCols);
    text += tRow(scCols, ["Name(No)", "Grp", "Amt"]);
    text += tTop(scCols);

    schemeItems.forEach(sc => {
  text += tRow(scCols, [
    `${sc.name || ""} ${sc.member_no ? "("+sc.member_no+")" : ""}`,
    sc.mgroup || "",
    parseFloat(sc.recd_amount || sc.ivalue || 0).toFixed(2),
  ]);
});
    text += tTop(scCols);
   text += tRow(scCols, [
  "Total", "",
  schemeItems.reduce((s,sc) => s + parseFloat(sc.recd_amount||sc.ivalue||0), 0).toFixed(2),
]);
    text += tTop(scCols);
    text += "\n";
  }

  // text += "\n\n\n";
  text += "\n\n\n\n\n\n";
  return text;
};

const convertHTMLToThermalText = (html) => {
  let text = ESC_POS.INIT_PRINTER; // Reset printer
  text += ESC_POS.DENSITY_DARK; // Dark printing for better visibility
  
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  
  // Helper function to create centered row with left-right alignment
const createCenteredRow = (label, value, useMegaBold = false, useRegularBold = true) => {
//  const totalWidth = 42; // Was: 32 // CHANGED: 3-inch (80mm) paper = 42 characters
const totalWidth = useMegaBold ? 21 : 42; // Half width for double-width text
  
  // CHANGED: Don't add colon - it's already in the label
  const labelText = label.endsWith(':') ? label : label + ':';
  const spaces = totalWidth - labelText.length - value.length;
  const row = labelText + ' '.repeat(Math.max(1, spaces)) + value;
    
    let result = ESC_POS.ALIGN_CENTER;
    
    if (useMegaBold) {
      result += ESC_POS.MEGA_BOLD_ON;
      result += row;
      result += ESC_POS.MEGA_BOLD_OFF;
    } else if (useRegularBold) {
      result += ESC_POS.BOLD_ON;
      result += row;
      result += ESC_POS.BOLD_OFF;
    } else {
      result += row;
    }
    
    result += ESC_POS.LINE_FEED;
    return result;
  };
  
  const processElement = (element) => {
    let result = '';
    
    // Handle centered text (headings)
    if (element.classList.contains('center')) {
      const content = element.textContent.trim();
      if (!content) return '';
      
      // Check if it's a heading (should be MEGA BOLD)
      const isHeading = element.classList.contains('bold') || 
                       element.style.fontWeight === '900' ||
                       element.style.fontWeight === 'bold' ||
                       parseInt(element.style.fontWeight) >= 700;
      
      // Set center alignment
      result += ESC_POS.ALIGN_CENTER;
      
      // Apply MEGA BOLD for headings
      if (isHeading) {
        result += ESC_POS.MEGA_BOLD_ON;
      }
      
      // Print the content
      result += content + ESC_POS.LINE_FEED;
      
      // Reset formatting
      if (isHeading) {
        result += ESC_POS.MEGA_BOLD_OFF;
      }
    } 
   // Handle divider lines
else if (element.classList.contains('divider')) {
  result += ESC_POS.ALIGN_CENTER;
  result += '==========================================' + ESC_POS.LINE_FEED; // 42 characters
}
    // Handle row (label-value pairs)
    else if (element.classList.contains('row')) {
      const spans = element.querySelectorAll('span');
      if (spans.length === 2) {
        const label = spans[0].textContent.trim();
        const value = spans[1].textContent.trim();
        
        // Check if this is the NET AMOUNT row (should be MEGA BOLD)
        const isNetAmountRow = label.toUpperCase().includes('NET AMOUNT');
        
        // Check if entire row should be bold
        const isRowBold = element.classList.contains('bold') ||
                         element.style.fontWeight === '900' ||
                         element.style.fontWeight === 'bold' ||
                         parseInt(element.style.fontWeight) >= 700;
        
        if (isNetAmountRow) {
          // NET AMOUNT - Use MEGA BOLD
          result += createCenteredRow(label, value, true, false);
        } else if (isRowBold) {
          // Other bold rows (like Item Total) - Use REGULAR BOLD
          result += createCenteredRow(label, value, false, true);
        } else {
          // Regular rows - Use REGULAR BOLD
          result += createCenteredRow(label, value, false, true);
        }
      }
    }
   // Handle dotted border
else if (element.style.borderTop && element.style.borderTop.includes('dotted')) {
  result += ESC_POS.ALIGN_CENTER;
  result += '..........................................' + ESC_POS.LINE_FEED; // 42 characters
}
    // Handle total section
else if (element.classList.contains('total-section')) {
  result += ESC_POS.ALIGN_CENTER;
  result += '==========================================' + ESC_POS.LINE_FEED; // 42 characters
      // Process children
      element.childNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          result += processElement(node);
        }
      });
    }
    // Default: process child nodes
    else {
      element.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) {
          const txt = node.textContent.trim();
          if (txt) {
            result += ESC_POS.ALIGN_CENTER;
            result += txt + ESC_POS.LINE_FEED;
          }
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          result += processElement(node);
        }
      });
    }
    
    return result;
  };
  
  text += processElement(doc.body);
  text += ESC_POS.LINE_FEED + ESC_POS.LINE_FEED + ESC_POS.LINE_FEED;
  
  return text;
};

  // Print to web browser
  const printToWeb = () => {
    const printContent = generatePrintHTML();
    const printWindow = window.open('', '', 'width=300,height=600');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
  };

  
const generatePrintHTML = () => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        @media print {
          @page { size: 80mm auto; margin: 0; }
          body { margin: 0mm; }
        }
        body {
          font-family: 'Arial', 'Helvetica', sans-serif;
          font-size: 11px;
          width: 74mm;
          margin: 0 auto;
        }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #000; padding: 2px 5px; font-size: 10px; }
        th { font-weight: bold; }
      </style>
    </head>
    <body>
      ${selectedTemplate === 'template1'
        ? generateTemplate3HTML()
        : selectedTemplate === 'template2'
        ? generateTemplate1HTML()
        : generateTemplate2HTML()}
    </body>
    </html>
  `;
};


const generateTemplate1HTML = () => {
  const customerData = itemDetails.Customer || {};
  return `
   <div class="center bold" style="font-size: 14px; font-weight: 900;">RAUGH ESTIMATE</div>
    <div class="divider"></div>
    <div class="row"><span>Date:</span><span style="font-weight: 900;">${new Date().toLocaleDateString()}</span></div>
    
    <div class="divider"></div>
    
    ${customerData.name || customerData.mobile || customerData.address ? `
      <div style="margin-bottom: 10px;">
        <div class="center bold" style="background: #e8f5e9; padding: 5px; font-weight: 900;">CUSTOMER DETAILS</div>
        ${customerData.name ? `<div class="row"><span>Name:</span><span style="font-weight: 900;">${customerData.name}</span></div>` : ''}
        ${customerData.mobile ? `<div class="row"><span>Mobile:</span><span style="font-weight: 900;">${customerData.mobile}</span></div>` : ''}
        ${customerData.address ? `<div class="row"><span>Address:</span><span style="font-weight: 900;">${customerData.address}</span></div>` : ''}
      </div>
      <div class="divider"></div>
    ` : ''}

    ${items.map((item, index) => `
      <div style="margin-bottom: 15px;">
        <div class="center bold" style="background: #f0f0f0; padding: 5px; margin: 10px 0; font-weight: 900;">ITEM ${index + 1}</div>
        
        ${printFields.tagNo && item.tagNo ? `<div class="row"><span>Tag No:</span><span style="font-weight: 900;">${item.tagNo}</span></div>` : ''}
        ${printFields.itemName && item.itemName ? `<div class="row"><span>Item:</span><span style="font-weight: 900;">${item.itemName}</span></div>` : ''}
        ${printFields.designName && item.designName ? `<div class="row"><span>Design:</span><span style="font-weight: 900;">${item.designName}</span></div>` : ''}
        ${printFields.pcs && item.pcs ? `<div class="row"><span>Pcs:</span><span style="font-weight: 900;">${item.pcs}</span></div>` : ''}
        ${printFields.purity && item.purity ? `<div class="row"><span>Purity:</span><span style="font-weight: 900;">${item.purity}</span></div>` : ''}
        
        <div style="border-top: 1px dotted #000; margin: 5px 0;"></div>
        
        ${printFields.grossWt && item.grossWt ? `<div class="row"><span>Gross Wt:</span><span style="font-weight: 900;">${item.grossWt} gm</span></div>` : ''}
        ${printFields.netWt && item.netWt ? `<div class="row"><span>Net Wt:</span><span style="font-weight: 900;">${item.netWt} gm</span></div>` : ''}
        ${printFields.rate && item.rate ? `<div class="row"><span>Rate:</span><span style="font-weight: 900;">${item.rate}</span></div>` : ''}
        ${(printFields.vaInGms || printFields.vaPercent) && (item.vaInGms || item.vaPercent) ? `<div class="row"><span>VA:</span><span style="font-weight: 900;">${printFields.vaInGms && printFields.vaPercent && item.vaInGms && item.vaPercent ? `${item.vaInGms} gm (${item.vaPercent}%)` : printFields.vaInGms && item.vaInGms ? `${item.vaInGms} gm` : printFields.vaPercent && item.vaPercent ? `${item.vaPercent}%` : ''}</span></div>` : ''}
        ${printFields.makingCharge && item.mcAmount ? `<div class="row"><span>Making:</span><span style="font-weight: 900;">${item.mcAmount}</span></div>` : ''}
        ${printFields.stoneAmount && item.stoneCharge ? `<div class="row"><span>Stone:</span><span style="font-weight: 900;">${item.stoneCharge}</span></div>` : ''}
        
        <div class="row bold" style="font-weight: 900; margin-top: 5px;">
          <span>Item Total:</span><span style="font-weight: 900;">${item.total}</span>
        </div>
      </div>
    `).join('')}
    
    <div class="total-section">
      <div class="row"><span>Total Items:</span><span style="font-weight: 900;">${totalData.totalItems || items.length}</span></div>
      <div class="row"><span>Total:</span><span style="font-weight: 900;">${totalData.subtotal || '0.00'}</span></div>
      ${gstMode === 'with' && totalData.gstMode === 'with' ? `
        <div class="row"><span>CGST:</span><span style="font-weight: 900;">${totalData.totalCGST || '0.00'}</span></div>
        <div class="row"><span>SGST:</span><span style="font-weight: 900;">${totalData.totalSGST || '0.00'}</span></div>
      ` : ''}
      ${totalData.totalDiscount && parseFloat(totalData.totalDiscount) > 0 ? `
        <div class="row"><span>Discount:</span><span style="font-weight: 900;">-${parseFloat(totalData.totalDiscount).toFixed(2)}</span></div>
      ` : ''}
      
      <!-- THIS IS THE KEY CHANGE: Added 'bold' class to the entire row -->
      <div class="row bold" style="font-size: 13px; margin-top: 5px; font-weight: 900;">
        <span>NET AMOUNT:</span><span style="font-size: 15px; font-weight: 900;">${totalData.netAmount || '0.00'}</span>
      </div>
    </div>

    <div class="center" style="margin-top: 15px; font-size: 10px; font-weight: 700;">   </div>
  `;
};

const generateTemplate2HTML = () => {
  return `
    <div class="center bold" style="font-size: 16px; margin-bottom: 10px;">RAUGH ESTIMATE</div>
    <div class="center" style="margin-bottom: 10px;">Date: ${new Date().toLocaleDateString()}</div>
    <div class="divider"></div>
    
    ${items.map((item, index) => `
      <div style="margin-bottom: 15px;">
        <div class="center bold" style="background: #f9f9f9; padding: 3px;">ITEM ${index + 1}</div>
        ${printFields.itemName && item.itemName ? `<div class="center bold" style="margin: 5px 0;">${item.itemName}</div>` : ''}
        ${printFields.designName && item.designName ? `<div class="center" style="margin: 5px 0;">${item.designName}</div>` : ''}
        ${printFields.tagNo && item.tagNo ? `<div class="center" style="margin: 5px 0;">Tag: ${item.tagNo}</div>` : ''}
        
        <div style="border-top: 1px dotted #000; margin: 10px 0;"></div>
        
        ${printFields.grossWt && item.grossWt ? `<div class="row"><span>Gross Wt</span><span>${item.grossWt} gm</span></div>` : ''}
        ${printFields.netWt && item.netWt ? `<div class="row"><span>Net Wt</span><span>${item.netWt} gm</span></div>` : ''}
        ${printFields.rate && item.rate ? `<div class="row"><span>Rate</span><span>${item.rate}</span></div>` : ''}
        ${printFields.makingCharge && item.mcAmount ? `<div class="row"><span>Making</span><span>${item.mcAmount}</span></div>` : ''}
        
        <div class="row bold"><span>Total</span><span>${item.total}</span></div>
      </div>
    `).join('')}
    
    <div class="divider"></div>
    <div class="row bold" style="font-size: 13px;">
      <span>GRAND TOTAL</span><span>${totalData.netAmount || '0.00'}</span>
    </div>
    <div class="divider"></div>
    
    <div class="center" style="font-size: 9px; margin-top: 10px;">
      <div>Terms & Conditions</div>
      <div>Thank you for doing business with us.</div>
    </div>
  `;
};

// const generateTemplate3HTML = () => {
//   const customer = itemDetails.Customer || {};
//   const first = items[0] || {};

//   const goldRate =
//     first.metal?.toLowerCase().includes("gold") ? first.rate : "";
//   const silverRate =
//     first.metal?.toLowerCase().includes("silver") ? first.rate : "";

//   return `
//   <div style="border:1px solid #000; padding:6px; font-size:10px; width:100%;">

//       <div style="text-align:center; font-weight:bold; font-size:12px; margin-bottom:5px;">
//         ESTIMATION
//       </div>

//       <!-- Customer Info -->
//       <div style="font-size:10px; line-height:14px;">
//         Cust Name : ${customer.name || ""}<br/>
//         Mobile No : ${customer.mobile || ""}<br/>
//         Address   : ${customer.address || ""}<br/>
//       </div>

//       <div style="border-top:1px dashed #000; margin:6px 0;"></div>

//       <!-- Estimation Info -->
//       <div style="font-size:10px; margin-bottom:4px;">
//         Est No: Q${Math.floor(Math.random() * 99 + 10)}<br/>
//         Staff : ${customer.name || "----"}<br/>
//         Date  : ${new Date().toLocaleDateString("en-GB")}<br/>
//         Time  : ${new Date().toLocaleTimeString("en-GB", {
//           hour: "2-digit",
//           minute: "2-digit",
//         })}
//       </div>

//       <div style="font-size:10px; margin-top:4px; margin-bottom:6px;">
//         ${goldRate ? `GOLD 18K Rate: ${goldRate}<br/>` : ""}
//         ${silverRate ? `SILVER Rate : ${silverRate}<br/>` : ""}
//       </div>

//       <div style="border-top:1px solid #000; border-bottom:1px solid #000; padding:3px 0; font-weight:bold; font-size:10px;">
//         <div style="display:flex;">
//           <div style="width:10%;">S.N</div>
//           <div style="width:30%;">Description</div>
//           <div style="width:15%; text-align:right;">Gr.wt</div>
//           <div style="width:15%; text-align:right;">Nt wt</div>
//           <div style="width:10%; text-align:right;">VA</div>
//           <div style="width:10%; text-align:right;">MC/gm</div>
//           <div style="width:20%; text-align:right;">Amt</div>
//         </div>
//       </div>

//       <!-- Items -->
//       ${items
//         .map(
//           (i, idx) => `
//       <div style="font-size:10px; padding:2px 0; border-bottom:1px dotted #ccc;">
//         <div style="display:flex;">
//           <div style="width:10%;">${idx + 1}</div>
//           <div style="width:30%;">${i.itemName || ""}</div>
//           <div style="width:15%; text-align:right;">${i.grossWt || ""}</div>
//           <div style="width:15%; text-align:right;">${i.netWt || ""}</div>
//           <div style="width:10%; text-align:right;">${i.vaInGms || ""}</div>
//           <div style="width:10%; text-align:right;">${i.mcValue || ""}</div>
//           <div style="width:20%; text-align:right;">${i.total || ""}</div>
//         </div>
//       </div>
//       `
//         )
//         .join("")}

//       <!-- TOTAL Row -->
//       <div style="border-top:1px solid #000; padding-top:4px; font-size:10px;">
//         <div style="display:flex;">
//           <div style="width:40%;"></div>
//           <div style="width:15%; text-align:right; font-weight:bold;">
//             ${items
//               .reduce((sum, x) => sum + parseFloat(x.grossWt || 0), 0)
//               .toFixed(3)}
//           </div>
//           <div style="width:15%; text-align:right; font-weight:bold;">
//             ${items
//               .reduce((sum, x) => sum + parseFloat(x.netWt || 0), 0)
//               .toFixed(3)}
//           </div>
//           <div style="width:10%;"></div>
//           <div style="width:20%; text-align:right; font-weight:bold;">
//             ${totalData.subtotal || "0.00"}
//           </div>
//         </div>
//       </div>

//       <!-- Charges Section -->
//       <div style="margin-top:6px; font-size:10px;">
        
//         ${
//           totalData.totalDiscount && parseFloat(totalData.totalDiscount) > 0
//             ? `
//           <div style="display:flex; justify-content:space-between;">
//             <span>Discount</span>
//             <span>${parseFloat(totalData.totalDiscount).toFixed(2)}</span>
//           </div>`
//             : ""
//         }

//         ${
//           gstMode === "with"
//             ? `
//           <div style="display:flex; justify-content:space-between;">
//             <span>GST Value</span>
//             <span>${totalData.gstTotal || "0.00"}</span>
//           </div>

//           <div style="display:flex; justify-content:space-between;">
//             <span>CGST@1.50%</span>
//             <span>${totalData.totalCGST || "0.00"}</span>
//           </div>

//           <div style="display:flex; justify-content:space-between;">
//             <span>SGST@1.50%</span>
//             <span>${totalData.totalSGST || "0.00"}</span>
//           </div>
//         `
//             : ""
//         }

//         ${
//           totalData.oldMetal && parseFloat(totalData.oldMetal) > 0
//             ? `
//           <div style="display:flex; justify-content:space-between;">
//             <span>(-) OLD</span>
//             <span>${totalData.oldMetal}</span>
//           </div>`
//             : ""
//         }

//         <div style="display:flex; justify-content:space-between; font-weight:bold; border-top:1px solid #000; padding-top:5px;">
//           <span>Final Amt ⇒</span>
//           <span>${totalData.finalAmount || "0.00"}</span>
//         </div>

//         <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:bold; margin-top:4px;">
//           <span>Net Amount:</span>
//           <span>${totalData.netAmount || "0.00"}</span>
//         </div>

//       </div>

//   </div>
//   `;
// };

// const generateTemplate3HTML = () => {
//   const customer = itemDetails.Customer || {};
//   const first = items[0] || {};

//   const goldRate =
//     first.metal?.toLowerCase().includes("gold") ? first.rate : "";
//   const silverRate =
//     first.metal?.toLowerCase().includes("silver") ? first.rate : "";

//   return `
//   <div style="border:1px solid #000; padding:6px; font-family:'Arial','Helvetica',sans-serif; font-size:10px; width:100%;">

//       <div style="text-align:center; font-weight:900; font-size:14px; margin-bottom:5px; letter-spacing:0.3px;">
//         ESTIMATION
//       </div>

//       <div style="border-top:1px dashed #000; margin:6px 0;"></div>

//       <!-- Estimation Info -->
//       <div style="font-size:10px; margin-bottom:4px;">

//         Date  : ${new Date().toLocaleDateString("en-GB")} : ${new Date().toLocaleTimeString("en-GB", {
//           hour: "2-digit",
//           minute: "2-digit",
//         })}
//       </div>

//       <div style="font-size:10px; margin-top:4px; margin-bottom:6px;">
//         ${items[0].rate ? ` Rate: ${items[0].rate}<br/>` : ""}
//       </div>

//       <!-- Table Header -->
//       <div style="border-top:1px solid #000; border-bottom:1px solid #000; padding:3px 0; font-weight:900; font-size:10px;">
//         <div style="display:flex;">
//           <div style="width:32%;">Description</div>
//           <div style="width:14%; text-align:right;">QTY</div>
//           <div style="width:18%; text-align:right;">Gr.Wt</div>
//           <div style="width:14%; text-align:right;">VA</div>
//           <div style="width:22%; text-align:right;">AMT</div>
//         </div>
//       </div>

//       <!-- Items: 2 rows per item -->
//       ${items
//         .map(
//           (i) => {
//             // Row 1: tag - purity - itemName - designName (wraps naturally)
//             const row1Parts = [
//               i.tagNo       || "",
//               i.purity      || "",
//               i.itemName    || "",
//               i.designName  || "",
//             ].filter(Boolean).join(" - ");

//             return `
//       <div style="font-size:10px; padding:2px 0; border-bottom:1px dotted #ccc;">
//         <!-- Row 1: Info line -->
//         <div style="font-weight:700; word-break:break-word; white-space:normal; line-height:14px; padding-bottom:2px;">
//           ${row1Parts}
//         </div>
//         <!-- Row 2: Values aligned to columns -->
//         <div style="display:flex;">
//           <div style="width:32%;"></div>
//           <div style="width:14%; text-align:right;">${i.pcs || ""}</div>
//           <div style="width:18%; text-align:right;">${i.grossWt || ""}</div>
//           <div style="width:14%; text-align:right;">${i.vaInGms || ""}</div>
//           <div style="width:22%; text-align:right;">${i.total || ""}</div>
//         </div>
//       </div>
//             `;
//           }
//         )
//         .join("")}

//       <!-- TOTAL Row -->
//       <div style="border-top:1px solid #000; padding-top:4px; font-size:10px; font-weight:900;">
//         <div style="display:flex;">
//           <div style="width:32%;">Total</div>
//           <div style="width:14%; text-align:right;">
//             ${items.reduce((sum, x) => sum + parseFloat(x.pcs || 0), 0) || ""}
//           </div>
//           <div style="width:18%; text-align:right;">
//             ${items.reduce((sum, x) => sum + parseFloat(x.grossWt || 0), 0).toFixed(3)}
//           </div>
//           <div style="width:14%;"></div>
//           <div style="width:22%; text-align:right;">
//             ${totalData.subtotal || "0.00"}
//           </div>
//         </div>
//       </div>

//       <!-- Charges Section -->
//       <div style="margin-top:6px; font-size:10px;">

//         ${
//           totalData.totalDiscount && parseFloat(totalData.totalDiscount) > 0
//             ? `
//           <div style="display:flex; justify-content:space-between;">
//             <span>Discount</span>
//             <span>${parseFloat(totalData.totalDiscount).toFixed(2)}</span>
//           </div>`
//             : ""
//         }

//         ${
//           gstMode === "with"
//             ? `
//           <div style="display:flex; justify-content:space-between;">
//             <span>GST Value</span>
//             <span>${totalData.gstTotal || "0.00"}</span>
//           </div>
//           <div style="display:flex; justify-content:space-between;">
//             <span>CGST@1.50%</span>
//             <span>${totalData.totalCGST || "0.00"}</span>
//           </div>
//           <div style="display:flex; justify-content:space-between;">
//             <span>SGST@1.50%</span>
//             <span>${totalData.totalSGST || "0.00"}</span>
//           </div>`
//             : ""
//         }

//         <!-- Final Amt -->
//         ${
//           totalData.totalOldMetal && parseFloat(totalData.totalOldMetal) > 0
//             ? `
//         <div style="display:flex; justify-content:space-between; font-weight:900; border-top:1px solid #000; padding-top:5px; margin-top:4px;">
//           <span>Final Amt ⇒</span>
//           <span>${totalData.netAmount || "0.00"}</span>
//         </div>

//         <!-- Old Metal (shown AFTER Final Amt) -->
        
//           <div style="display:flex; justify-content:space-between; font-size:10px; margin-top:3px;">
//             <span>(-) Old</span>
//             <span>${totalData.totalOldMetal}</span>
//           </div>`
//             : ""
//         }

//         <!-- Net Amount -->
//         <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:900; margin-top:4px; border-top:1px solid #000; padding-top:4px; letter-spacing:0.3px;">
//           <span>Net Amount:</span>
//           <span>${totalData.netAmount-totalData.totalOldMetal || "0.00"}</span>
//         </div>

//       </div>

//   </div>
//   `;
// };

const generateTemplate3HTML = () => {
  const first       = items[0] || {};
  const rate        = first.rate || "";
  const urdItems    = itemDetails.urdItems    || [];
  const schemeItems = itemDetails.schemeItems || [];
  const hasOld    = urdItems.length > 0    && parseFloat(totalData.totalOldMetal    || 0) > 0;
  const hasScheme = schemeItems.length > 0 && parseFloat(totalData.totalSchemeValue || 0) > 0;

  const fmt = (v, dec = 2) =>
    parseFloat(v || 0).toLocaleString("en-IN", { minimumFractionDigits: dec });

  // shared table cell styles — same as picture
  const thL = `style="border:1px solid #000; padding:3px 6px; font-weight:bold; font-size:11px; text-align:left;"`;
  const thR = `style="border:1px solid #000; padding:3px 6px; font-weight:bold; font-size:11px; text-align:right;"`;
  const tdL = `style="border:1px solid #000; padding:3px 6px; font-size:11px; text-align:left;"`;
  const tdR = `style="border:1px solid #000; padding:3px 6px; font-size:11px; text-align:right;"`;
  const tdLB= `style="border:1px solid #000; padding:3px 6px; font-size:11px; font-weight:bold; text-align:left;"`;
  const tdRB= `style="border:1px solid #000; padding:3px 6px; font-size:11px; font-weight:bold; text-align:right;"`;

  return `
  <div style="font-family:'Arial','Helvetica',sans-serif; font-size:12px; width:100%; box-sizing:border-box;">

    <!-- HEADING — large, centered -->
    <div style="text-align:center; font-size:20px; font-weight:normal; margin-bottom:10px; letter-spacing:0.3px;">
      Rough Estimate
    </div>

   <!-- BARCODE — left aligned, height reserved only when billno exists -->
${totalData.billno ? `<div style="margin-bottom:4px; min-height:0;">
  <svg id="preview-barcode-svg" style="display:block;"></svg>
</div>` : ""}

    <!-- DATE / EST / RATE — bold -->
    <div style="font-weight:bold; font-size:12px; margin-bottom:1px;">Date ${new Date().toLocaleDateString("en-GB").replace(/\//g, '/')}</div>
    ${totalData.billno ? `<div style="font-size:12px; margin-bottom:1px;"><b>Est No:</b> ${totalData.billno}</div>` : ""}
    ${rate ? `<div style="font-weight:bold; font-size:12px; margin-bottom:1px;">Rate : ${rate}</div>` : ""}

    <!-- DASHED SEPARATOR -->
    <div style="border-top:1px dashed #000; margin:6px 0;"></div>

    <!-- ITEMS — plain text, no table grid, like picture -->
    <div style="display:flex; font-weight:bold; font-size:12px; margin-bottom:4px;">
      <div style="width:20%;">Item</div>
      <div style="width:10%; text-align:right;">Qty</div>
      <div style="width:22%; text-align:right;">Gr Wt</div>
      <div style="width:18%; text-align:right;">V.A</div>
      <div style="width:22%; text-align:right;">Amt</div>
    </div>
    <div style="border-top:1px solid #000; margin-bottom:4px;"></div>

    ${items.map(i => `
    <div style="margin-bottom:2px;">
      <div style="font-size:12px; font-weight:normal; margin-bottom:1px;">${[i.tagNo, i.itemName, i.designName].filter(Boolean).join(" ")}</div>
      <div style="display:flex; font-size:12px;">
        <div style="width:20%;"></div>
        <div style="width:10%; text-align:right;">${i.pcs || ""}</div>
        <div style="width:22%; text-align:right;">${i.grossWt ? fmt(i.grossWt, 3) : ""}</div>
        <div style="width:18%; text-align:right;">${i.vaInGms ? fmt(i.vaInGms, 2) : ""}</div>
        <div style="width:26%; text-align:right;">${i.total ? fmt(i.total, 0) : ""}</div>
      </div>
    </div>
    <div style="border-top:1px solid #000; margin:3px 0;"></div>
    `).join("")}

    <!-- TOTAL ROW — bold -->
    <div style="display:flex; font-weight:bold; font-size:12px; margin-bottom:8px;">
      <div style="width:20%;">Total</div>
      <div style="width:10%; text-align:right;">${items.reduce((s,x)=>s+parseFloat(x.pcs||0),0)||0}</div>
      <div style="width:22%; text-align:right;">${items.reduce((s,x)=>s+parseFloat(x.grossWt||0),0).toFixed(3)}</div>
      <div style="width:18%; text-align:right;">${items.reduce((s,x)=>s+parseFloat(x.vaInGms||0),0).toFixed(2)}</div>
      <div style="width:26%; text-align:right;">${fmt(totalData.subtotal, 0)}</div>
    </div>
    <div style="border-top:1px solid #000; margin-bottom:10px;"></div>

    <!-- SUMMARY — right aligned, bold, like picture -->
    <div style="text-align:right; font-size:13px; font-weight:bold; line-height:1.9; margin-bottom:10px;">
      <div>Final Amt =&gt; ${fmt(totalData.finalAmount)}</div>
      ${hasOld    ? `<div>(Old) =&gt; ${fmt(totalData.totalOldMetal)}</div>`        : ""}
      ${hasScheme ? `<div>(Scheme) =&gt; ${fmt(totalData.totalSchemeValue)}</div>`  : ""}
      ${parseFloat(totalData.totalSrValue   ||0)>0 ? `<div>(Sale Return) =&gt; ${fmt(totalData.totalSrValue)}</div>`    : ""}
      ${parseFloat(totalData.totalOrderValue||0)>0 ? `<div>(Order Adv) =&gt; ${fmt(totalData.totalOrderValue)}</div>`   : ""}
      <div>Net Amt =&gt; ${fmt(totalData.netAmount)}</div>
    </div>

    <!-- CASH PAYABLE — bold, larger, left -->
    <div style="font-weight:bold; font-size:15px; margin-bottom:16px;">
      Cash Payable =&gt; ${fmt(totalData.netAmount)}
    </div>

    <!-- URD TABLE — only if urd exists -->
    ${hasOld ? `
    <div style="font-size:13px; font-weight:normal; margin-bottom:6px;">
      [OLD Purchase] GOLD Value:${fmt(totalData.totalOldMetal, 0)}
    </div>
    <table style="width:100%; border-collapse:collapse; margin-bottom:12px; margin-left:0mm; margin-right:auto;">
      <thead>
        <tr>
          <th ${thL}>Item</th>
          <th ${thR}>Gross</th>
          <th ${thR}>Dt/St</th>
          <th ${thR}>Wast</th>
          <th ${thR}>Rate</th>
          <th ${thR}>Amt</th>
        </tr>
      </thead>
      <tbody>
        ${urdItems.map(u => `
        <tr>
          <td ${tdL}>${u.puritytype || u.purity || ""}</td>
          <td ${tdR}>${parseFloat(u.gross    ||0).toFixed(3)}</td>
          <td ${tdR}>${parseFloat(u.lessdust ||0).toFixed(3)}</td>
          <td ${tdR}>${parseFloat(u.netwt    ||0).toFixed(3)}</td>
          <td ${tdR}>${parseFloat(u.irate    ||0).toFixed(0)}</td>
          <td ${tdR}>${parseFloat(u.ivalue   ||0).toFixed(2)}</td>
        </tr>`).join("")}
        <tr>
          <td ${tdLB}>Total</td>
          <td ${tdRB}>${urdItems.reduce((s,u)=>s+parseFloat(u.gross ||0),0).toFixed(3)}</td>
          <td ${tdR}></td>
          <td ${tdR}></td>
          <td ${tdR}></td>
          <td ${tdRB}>${urdItems.reduce((s,u)=>s+parseFloat(u.ivalue||0),0).toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
    ` : ""}

    <!-- SCHEME TABLE — only if scheme exists -->
    ${hasScheme ? `
    <div style="font-size:13px; font-weight:normal; margin-bottom:6px;">
      Scheme Adjustment: ${fmt(totalData.totalSchemeValue, 0)}
    </div>
    <table style="width:100%; border-collapse:collapse; margin-bottom:12px; margin-left:0mm; margin-right:auto;">
      <thead>
        <tr>
          <th ${thL}>Scheme</th>
          <th ${thR}>Group</th>
          <th ${thR}>Amt</th>
        </tr>
      </thead>
      <tbody>
       ${schemeItems.map(sc => `
<tr>
  <td ${tdL}>${sc.name || sc.scheme_name || ""} (${sc.member_no || ""})</td>
  <td ${tdR}>${sc.mgroup || ""}</td>
  <td ${tdR}>${parseFloat(sc.recd_amount || sc.ivalue || 0).toFixed(2)}</td>
</tr>`).join("")}
        <tr>
          <td ${tdLB}>Total</td>
          <td ${tdR}></td>
          <td ${tdRB}>${schemeItems.reduce((s,sc)=>s+parseFloat(sc.recd_amount||sc.ivalue||0),0).toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
    ` : ""}

  </div>
  `;
};
  return (
    <div style={{ paddingBottom: isSafeArea?safeAreaBottom:0, paddingTop: isSafeArea?safeAreaTop:0 }} className="fixed inset-0 bg-gray-100 z-50 flex flex-col">
      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg p-6 flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
            <p className="text-gray-700 font-medium">Processing...</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
          
          <h1 className="text-lg font-semibold">Preview</h1>
          
          <div className="flex gap-2">
            <button
              onClick={handlePrint}
              className="flex flex-col items-center p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <PrinterIcon  className="w-6 h-6" />
              <span className="text-xs mt-1">Print</span>
            </button>
            <button
              onClick={() => setSettingsDrawerOpen(true)}
              className="flex flex-col items-center p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Settings className="w-6 h-6" />
              <span className="text-xs mt-1">Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Template Selector */}
      {/* <div className="bg-white px-4 py-3 border-b border-gray-200">
        <div className="flex items-center justify-center gap-2 mb-2">
          <span className="text-sm font-medium text-gray-700">Template:</span>
          <select
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value)}
            className="px-3 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          >
            <option value="template1">Thermal Theme 1</option>
            <option value="template2">Thermal Theme 2</option>
          </select>
        </div>
      </div> */}

      {/* Preview Area */}
<div className="flex-1 overflow-auto p-4 flex items-start justify-center pt-8">
        <div className="relative">
         {/* Navigation Arrows */}
<button
  onClick={() => {
    const templates = ['template1', 'template2', 'template3'];
    const currentIndex = templates.indexOf(selectedTemplate);
    const prevIndex = currentIndex === 0 ? templates.length - 1 : currentIndex - 1;
    setSelectedTemplate(templates[prevIndex]);
  }}
  className="absolute left-5 top-1/2 -translate-y-1/2 -translate-x-16 bg-gray-400 hover:bg-gray-500 text-white rounded-full p-4 shadow-lg transition-colors z-10"
>
  <ChevronLeft className="w-6 h-6" />
</button>

<button
  onClick={() => {
    const templates = ['template1', 'template2', 'template3'];
    const currentIndex = templates.indexOf(selectedTemplate);
    const nextIndex = (currentIndex + 1) % templates.length;
    setSelectedTemplate(templates[nextIndex]);
  }}
  className="absolute right-5 top-1/2 -translate-y-1/2 translate-x-16 bg-gray-400 hover:bg-gray-500 text-white rounded-full p-4 shadow-lg transition-colors z-10"
>
  <ChevronRight className="w-6 h-6" />
</button>

          {/* Print Preview */}
          <div className="bg-white shadow-2xl rounded-lg overflow-hidden" style={{ width: '300px', minHeight: '400px' }}>
            {/* <div className="p-6 font-mono text-xs leading-relaxed" style={{ fontFamily: 'Courier New, monospace' }}>
              <div dangerouslySetInnerHTML={{ __html: selectedTemplate === 'template1' ? generateTemplate1HTML() : generateTemplate2HTML() }} />
            </div> */}
<div className="p-2">
  <style dangerouslySetInnerHTML={{ __html: `
    .preview-content {
      font-family: 'Arial', 'Helvetica', sans-serif;
      font-size: 12px;
      line-height: 1.4;
    }
    .preview-content table { border-collapse: collapse; }
  `}} />
  <div
    className="preview-content"
    ref={el => {
      if (!el) return;
      // inject HTML first
      el.innerHTML = selectedTemplate === 'template1'
        ? generateTemplate3HTML()
        : selectedTemplate === 'template2'
        ? generateTemplate1HTML()
        : generateTemplate2HTML();
      // then render barcode into the svg inside it
      if (selectedTemplate === 'template1' && totalData.billno) {
        const svgEl = el.querySelector('#preview-barcode-svg');
        if (svgEl) {
          try {
            JsBarcode(svgEl, String(totalData.billno), {
              format: 'CODE128',
              width: 1.5,
              height: 40,
              displayValue: false,
              margin: 0,
            });
          } catch(e) { console.error('barcode err', e); }
        }
      }
    }}
  />
</div>
          </div>

          {/* Share Button */}
          {/* <button
            onClick={handlePrint}
            className="absolute -bottom-8 left-1/2 -translate-x-1/2 translate-y-full bg-orange-500 hover:bg-orange-600 text-white rounded-full p-5 shadow-xl transition-colors"
          >
            <Share2 className="w-6 h-6" />
          </button> */}
        </div>
      </div>

      {/* Close Button */}
      <div className="bg-white border-t border-gray-200 px-4 py-2">
        <button
          onClick={onClose}
          className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 rounded-lg transition-colors"
        >
          Close
        </button>
      </div>

{/* Settings Drawer */}
{settingsDrawerOpen && (
  <>
    <div
      className="fixed inset-0 bg-opacity-50 z-40"
      onClick={() => setSettingsDrawerOpen(false)}
    />
    <div 
      style={{ paddingTop: isSafeArea?safeAreaTop:0, paddingBottom: isSafeArea?safeAreaBottom:0 }} 
      className="fixed right-0 top-0 bottom-0 w-80 bg-white shadow-xl z-50 overflow-y-auto"
    >
      <div className="p-4">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold">Settings</h2>
          <button
            onClick={() => setSettingsDrawerOpen(false)}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Empty for now - add settings later */}
        <div className="text-center text-gray-500 py-8">
          Settings 
        </div>
      </div>
    </div>
  </>
)}
   {/* Printer Selection Dialog */}
{printerDialogOpen && (
  <>
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-50"
      onClick={() => setPrinterDialogOpen(false)}
    />
    <div 
      style={{ paddingTop: isSafeArea?safeAreaTop:0, paddingBottom: isSafeArea?safeAreaBottom:0 }}
      className="fixed inset-x-4 top-1/2 -translate-y-1/2 bg-white rounded-lg shadow-2xl z-50 max-w-md mx-auto"
    >
      <div className="p-4 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold">Select Printer</h2>
          <button
            onClick={() => setPrinterDialogOpen(false)}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-4 max-h-96 overflow-y-auto">
        {printers.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No printers found. Scanning...
          </div>
        ) : (
          <div className="space-y-2">
            {printers.map((printer, idx) => {
              const isConnecting = connectingPrinter === printer.id;
              
              return (
                <div
                  key={idx}
                  className={`flex justify-between items-center p-3 border rounded-lg transition-colors ${
                    isConnecting 
                      ? 'bg-gray-50 border-gray-300' 
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex-1">
                    <div className="font-medium text-gray-800 flex items-center gap-2">
                      {printer.name || printer.id}
                      {isConnecting && (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                      )}
                    </div>
                    <div className="text-xs text-gray-600">
                      {printer.type} • {printer.id}
                    </div>
                  </div>
                  <button
                    onClick={() => connectAndPrint(printer)}
                    disabled={isConnecting}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                      isConnecting
                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isConnecting ? 'Printing...' : 'Print'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-gray-200">
        <button
          onClick={() => setPrinterDialogOpen(false)}
          className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-2 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  </>
)}
{/* Print Method Chooser */}
{printMethodDialogOpen && (
  <>
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-50"
      onClick={() => setPrintMethodDialogOpen(false)}
    />
    <div className="fixed inset-x-8 top-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl z-50 overflow-hidden">
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-bold text-center">Select Print Method</h2>
      </div>
      <div className="p-4 flex flex-col gap-3">

        {/* Native System Print — opens Android print dialog */}
        <button
          onClick={handleNativePrint}
          className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-4 rounded-xl flex items-center justify-center gap-3 transition-colors"
        >
          <PrinterIcon className="w-6 h-6" />
          <div className="text-left">
            <div className="font-bold">System Print</div>
            <div className="text-xs opacity-80">Opens Android print dialog (Save PDF / Any printer)</div>
          </div>
        </button>

        {/* Bluetooth Thermal Print */}
        <button
          onClick={handleBluetoothPrint}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 rounded-xl flex items-center justify-center gap-3 transition-colors"
        >
          <PrinterIcon className="w-6 h-6" />
          <div className="text-left">
            <div className="font-bold">Bluetooth Thermal</div>
            <div className="text-xs opacity-80">Print to ESC/POS Bluetooth printer</div>
          </div>
        </button>

        <button
          onClick={() => setPrintMethodDialogOpen(false)}
          className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-3 rounded-xl transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  </>
)}
    </div>
  );
};

export default PrintPreviewComponent;
