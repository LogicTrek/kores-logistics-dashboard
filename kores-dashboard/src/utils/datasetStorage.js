/**
 * Lightweight IndexedDB wrapper to store and retrieve previously uploaded Excel workbooks.
 * IndexedDB stores raw ArrayBuffers / files without the 5MB localStorage quota limit.
 */

const DB_NAME = 'kores_datasets_db';
const DB_VERSION = 1;
const STORE_NAME = 'datasets';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported in this environment'));
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Save an uploaded workbook buffer into IndexedDB.
 * Keeps up to the 10 most recent files.
 */
export async function saveDataset(fileName, arrayBuffer, stats = {}) {
  try {
    const db = await openDB();
    const id = fileName + '_' + Date.now();
    const record = {
      id,
      fileName,
      timestamp: new Date().toISOString(),
      buffer: arrayBuffer,
      recordCount: stats.total || 0,
      destinations: stats.destinations || [],
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = (err) => reject(err);
    });

    // Cleanup: keep max 10 records
    await pruneOldDatasets(db, 10);
    return id;
  } catch (err) {
    console.warn('Failed to save dataset to IndexedDB:', err);
    return null;
  }
}

/**
 * List all saved datasets metadata (excluding raw buffer to save memory).
 */
export async function listDatasets() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = req.result || [];
        // Map to lightweight metadata and sort newest first
        const meta = items.map(({ id, fileName, timestamp, recordCount, destinations }) => ({
          id,
          fileName,
          timestamp,
          recordCount,
          destinations,
        })).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        resolve(meta);
      };
      req.onerror = (err) => reject(err);
    });
  } catch (err) {
    console.warn('Failed to list datasets:', err);
    return [];
  }
}

/**
 * Get a specific dataset by its id, including its raw ArrayBuffer.
 */
export async function getDatasetById(id) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = (err) => reject(err);
    });
  } catch (err) {
    console.warn('Failed to get dataset:', err);
    return null;
  }
}

/**
 * Delete a dataset by id.
 */
export async function deleteDataset(id) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = (err) => reject(err);
    });
    return true;
  } catch (err) {
    console.warn('Failed to delete dataset:', err);
    return false;
  }
}

/**
 * Prune older datasets exceeding maxCount.
 */
async function pruneOldDatasets(db, maxCount = 10) {
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = req.result || [];
      if (items.length > maxCount) {
        items.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        const toDelete = items.slice(0, items.length - maxCount);
        toDelete.forEach((item) => store.delete(item.id));
      }
    };
  } catch (e) {
    // ignore pruning errors
  }
}
