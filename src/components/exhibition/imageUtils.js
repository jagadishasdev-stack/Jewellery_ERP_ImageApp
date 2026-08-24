import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { getExhibitionDB } from "./db/exhibition";

export const IMAGE_DIR = "ExhibitionImages";
export const TARGET_QUALITY = 0.9;
export const MAX_CONCURRENT = 5; // INCREASED from 3 to 5 for faster downloads
export const MAX_RETRIES = 2;

const uriCache = new Map();
export const clearUriCache = () => uriCache.clear();

export async function requestStoragePermission() {
  return true; // not needed for public Documents
}

// ─── Parse image URLs ──────────────────────────────────────
export function parseImagePaths(raw) {
  if (!raw) return [];
  const str = String(raw).trim();
  if (str === "[]" || str === "") return [];
  if (str.startsWith("http://") || str.startsWith("https://")) return [str];
  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed))
      return parsed.filter((u) => typeof u === "string");
  } catch {}
  return [];
}

// ─── Compress using canvas ─────────────────────────────────
function compressImage(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const MAX_DIM = 2600;
      let w = img.width,
        h = img.height;
      if (w > MAX_DIM || h > MAX_DIM) {
        const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", TARGET_QUALITY));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

// ─── Check if file exists ──────────────────────────────────
async function fileExists(relativePath) {
  try {
    await Filesystem.stat({
      path: relativePath,
      directory: Directory.Documents,
    });
    return true;
  } catch (err) {
    return false;
  }
}

// ─── Download & save → returns RELATIVE PATH ────────────────
async function downloadImageAsFile(url, fileName, onProgress) {
  const relativePath = `${IMAGE_DIR}/${fileName}`;

  // Check if file already exists
  const exists = await fileExists(relativePath);
  if (exists) {
    console.log(`✓ Image already exists: ${fileName}`);
    if (onProgress) onProgress(fileName, "exists");
    return relativePath;
  }

  console.log(`📥 Downloading: ${fileName}`);
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(15000), // 15 second timeout
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob || blob.size === 0) throw new Error("Empty blob");

      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const compressed = await compressImage(dataUrl);
      const base64 = compressed.split(",")[1]; // after "data:image/jpeg;base64,"

      await Filesystem.writeFile({
        path: relativePath,
        data: base64,
        directory: Directory.Documents,
        recursive: true,
      });

      console.log(`✅ Saved: ${fileName}`);
      if (onProgress) onProgress(fileName, "saved");
      return relativePath;
    } catch (err) {
      console.error(`❌ Attempt ${attempt} failed for ${fileName}:`, err);
      if (attempt === MAX_RETRIES) {
        if (onProgress) onProgress(fileName, "failed");
        return null;
      }
      // Shorter retry delay for faster overall speed
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
  return null;
}

// ─── OPTIMIZED: Download images in parallel ────────────────
export async function downloadImagesForStock(urls, tagNo, onProgress) {
  if (!urls.length) return [];

  // Download all images for this stock item in parallel
  const downloadPromises = urls.map((url, index) => {
    if (!url) return Promise.resolve(null);

    const fileName = `${tagNo}_${index + 1}.jpg`;
    return downloadImageAsFile(url, fileName, onProgress);
  });

  // Wait for all downloads to complete
  const savedRelativePaths = await Promise.all(downloadPromises);

  const successCount = savedRelativePaths.filter((p) => p !== null).length;
  console.log(`📸 ${tagNo}: ${successCount}/${urls.length} images saved/found`);
  return savedRelativePaths;
}

// ─── Get displayable URI (WORKS FOR WEBVIEW) ────────────────
export async function getImageUri(relativePath) {
  if (!relativePath) return null;
  if (uriCache.has(relativePath)) return uriCache.get(relativePath);

  try {
    const result = await Filesystem.getUri({
      path: relativePath,
      directory: Directory.Documents,
    });
    let uri = result.uri;
    // Convert to a URL that the WebView can load
    if (uri.startsWith("file://")) {
      uri = Capacitor.convertFileSrc(uri);
    }
    uriCache.set(relativePath, uri);
    return uri;
  } catch (err) {
    console.error("getImageUri failed:", err);
    uriCache.set(relativePath, null);
    return null;
  }
}

// Utility to delete a file (for cleanup)
export async function deleteImageFile(relativePath) {
  try {
    await Filesystem.deleteFile({
      path: relativePath,
      directory: Directory.Documents,
    });
    uriCache.delete(relativePath);
    console.log(`🗑️ Deleted: ${relativePath}`);
  } catch (err) {
    console.warn("deleteImageFile failed:", relativePath, err);
  }
}

// Get storage statistics
export async function getImageStorageStats() {
  try {
    const { files } = await Filesystem.readdir({
      path: IMAGE_DIR,
      directory: Directory.Documents,
    });

    let totalSize = 0;
    const imageFiles = [];

    for (const file of files) {
      try {
        const stat = await Filesystem.stat({
          path: `${IMAGE_DIR}/${file.name}`,
          directory: Directory.Documents,
        });
        totalSize += stat.size || 0;
        imageFiles.push({
          name: file.name,
          size: stat.size || 0,
        });
      } catch (err) {
        console.warn(`Failed to stat ${file.name}:`, err);
      }
    }

    return {
      totalImages: imageFiles.length,
      totalSize: totalSize,
      files: imageFiles,
    };
  } catch (err) {
    console.error("getImageStorageStats failed:", err);
    return {
      totalImages: 0,
      totalSize: 0,
      files: [],
    };
  }
}

// Delete all images from storage
export async function deleteAllImages() {
  try {
    const { files } = await Filesystem.readdir({
      path: IMAGE_DIR,
      directory: Directory.Documents,
    });

    let deleted = 0;
    let freedSpace = 0;

    for (const file of files) {
      try {
        // Get file size before deleting
        const stat = await Filesystem.stat({
          path: `${IMAGE_DIR}/${file.name}`,
          directory: Directory.Documents,
        });
        freedSpace += stat.size || 0;

        // Delete the file
        await Filesystem.deleteFile({
          path: `${IMAGE_DIR}/${file.name}`,
          directory: Directory.Documents,
        });

        deleted++;
        uriCache.delete(`${IMAGE_DIR}/${file.name}`);
      } catch (err) {
        console.warn(`Failed to delete ${file.name}:`, err);
      }
    }

    // Also clear all image_paths in database
    try {
      const db = getExhibitionDB();
      await db.execute(`UPDATE stock SET image_paths = '[]'`);
    } catch (err) {
      console.warn("Failed to clear database image_paths:", err);
    }

    return { deleted, freedSpace };
  } catch (err) {
    console.error("deleteAllImages failed:", err);
    throw err;
  }
}

// Delete only images that are not referenced in the database
export async function deleteUnusedImages() {
  try {
    const db = getExhibitionDB();

    // Get all tag_no values from database
    const result = await db.query(`SELECT tag_no FROM stock`);
    const activeTags = new Set((result.values || []).map((row) => row.tag_no));

    const { files } = await Filesystem.readdir({
      path: IMAGE_DIR,
      directory: Directory.Documents,
    });

    let deleted = 0;
    let freedSpace = 0;

    for (const file of files) {
      // Extract tag_no from filename (format: tagNo_index.jpg)
      const match = file.name.match(/^(.+)_\d+\.jpg$/);
      if (!match) continue;

      const tagNo = match[1];

      // If this tag_no doesn't exist in database, delete the image
      if (!activeTags.has(tagNo)) {
        try {
          // Get file size before deleting
          const stat = await Filesystem.stat({
            path: `${IMAGE_DIR}/${file.name}`,
            directory: Directory.Documents,
          });
          freedSpace += stat.size || 0;

          // Delete the file
          await Filesystem.deleteFile({
            path: `${IMAGE_DIR}/${file.name}`,
            directory: Directory.Documents,
          });

          deleted++;
          uriCache.delete(`${IMAGE_DIR}/${file.name}`);
          console.log(`🗑️ Deleted unused image: ${file.name}`);
        } catch (err) {
          console.warn(`Failed to delete ${file.name}:`, err);
        }
      }
    }

    return { deleted, freedSpace };
  } catch (err) {
    console.error("deleteUnusedImages failed:", err);
    throw err;
  }
}
