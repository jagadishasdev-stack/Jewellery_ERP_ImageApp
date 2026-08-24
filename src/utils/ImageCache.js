// src/utils/ImageCache.js

/**
 * IndexedDB-based image cache for persistent storage
 * Stores compressed images in browser's disk cache
 */

const DB_NAME = "ImageCacheDB";
const DB_VERSION = 1;
const STORE_NAME = "images";
const MAX_CACHE_SIZE = 500; // Maximum number of images to cache

class ImageCache {
  constructor() {
    this.db = null;
    this.initPromise = this.initDB();
  }

  async initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("timestamp", "timestamp", { unique: false });
        }
      };
    });
  }

  async ensureDB() {
    if (!this.db) {
      await this.initPromise;
    }
    return this.db;
  }

  /**
   * Generate cache key from URL
   */
  getCacheKey(url) {
    return `img_${btoa(url).substring(0, 100)}`;
  }

  /**
   * Get image from cache
   */
  async get(url) {
    try {
      await this.ensureDB();
      
      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction([STORE_NAME], "readonly");
        const store = transaction.objectStore(STORE_NAME);
        const key = this.getCacheKey(url);
        const request = store.get(key);

        request.onsuccess = () => {
          if (request.result) {
            resolve(request.result.blob);
          } else {
            resolve(null);
          }
        };
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error("Cache get error:", error);
      return null;
    }
  }

  /**
   * Save image to cache
   */
  async set(url, blob) {
    try {
      await this.ensureDB();
      
      // Clean old entries if cache is full
      await this.cleanOldEntries();

      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction([STORE_NAME], "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const key = this.getCacheKey(url);

        const data = {
          key,
          url,
          blob,
          timestamp: Date.now(),
        };

        const request = store.put(data);
        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error("Cache set error:", error);
      return false;
    }
  }

  /**
   * Remove image from cache
   */
  async remove(url) {
    try {
      await this.ensureDB();
      
      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction([STORE_NAME], "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const key = this.getCacheKey(url);
        const request = store.delete(key);

        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error("Cache remove error:", error);
      return false;
    }
  }

  /**
   * Clean old entries when cache is full
   */
  async cleanOldEntries() {
    try {
      await this.ensureDB();
      
      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction([STORE_NAME], "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const countRequest = store.count();

        countRequest.onsuccess = () => {
          const count = countRequest.result;
          
          if (count >= MAX_CACHE_SIZE) {
            // Get all entries sorted by timestamp
            const index = store.index("timestamp");
            const getAllRequest = index.openCursor();
            const entries = [];

            getAllRequest.onsuccess = (event) => {
              const cursor = event.target.result;
              if (cursor) {
                entries.push({ key: cursor.value.key, timestamp: cursor.value.timestamp });
                cursor.continue();
              } else {
                // Sort by timestamp and delete oldest 20%
                entries.sort((a, b) => a.timestamp - b.timestamp);
                const toDelete = Math.floor(MAX_CACHE_SIZE * 0.2);
                
                for (let i = 0; i < toDelete; i++) {
                  store.delete(entries[i].key);
                }
                resolve(true);
              }
            };
          } else {
            resolve(true);
          }
        };

        countRequest.onerror = () => reject(countRequest.error);
      });
    } catch (error) {
      console.error("Cache clean error:", error);
      return false;
    }
  }

  /**
   * Clear entire cache
   */
  async clear() {
    try {
      await this.ensureDB();
      
      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction([STORE_NAME], "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.clear();

        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error("Cache clear error:", error);
      return false;
    }
  }

  /**
   * Get cache size
   */
  async getSize() {
    try {
      await this.ensureDB();
      
      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction([STORE_NAME], "readonly");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.count();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error("Cache size error:", error);
      return 0;
    }
  }
}

// Export singleton instance
export const imageCache = new ImageCache();