import { Filesystem, Directory } from "@capacitor/filesystem";
import { FileOpener } from "@capacitor-community/file-opener";
import { Share } from "@capacitor/share";

/**
 * Get full system URI for a stored PDF file
 * @param {string} relativePath - filename like "ORD-001_invoice.pdf"
 * @returns {Promise<string>} file:// URI
 */
export async function getPdfUri(relativePath) {
  try {
    const result = await Filesystem.getUri({
      path: relativePath,
      directory: Directory.Documents,
    });
    return result.uri;
  } catch (e) {
    const result = await Filesystem.getUri({
      path: relativePath,
      directory: Directory.Data,
    });
    return result.uri;
  }
}

/**
 * Open PDF with native viewer
 */
export async function openPdfNative(relativePath) {
  const uri = await getPdfUri(relativePath);
  await FileOpener.open({ filePath: uri });
}

/**
 * Share PDF file using Capacitor Share
 */
export async function sharePdf(relativePath, orderNo) {
  const uri = await getPdfUri(relativePath);
  await Share.share({
    title: `Order ${orderNo}`,
    text: `Invoice for order ${orderNo}`,
    url: uri,
    dialogTitle: "Share Invoice",
  });
}
