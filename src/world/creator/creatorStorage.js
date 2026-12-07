/**
 * Open World Creator Project Storage (`src/world/creator/creatorStorage.js`).
 * Persists custom world projects, rolling autosave snapshots, and prefabs into IndexedDB
 * (with automatic localStorage fallback cleanly supported in tests and restricted contexts)
 * plus clean JSON export/import and Playable Custom World resolution.
 */

const DB_NAME = 'eleventhHour_worldCreator_v1';
const STORE_NAME = 'projects';
const LS_INDEX_KEY = 'eleventhHour.creatorProjectsIndex.v1';
const LS_PROJ_PREFIX = 'eleventhHour.creatorProject.';

function lsGet(storage, k) {
  try { return storage?.getItem?.(k) ?? null; } catch { return null; }
}
function lsSet(storage, k, v) {
  try { storage?.setItem?.(k, v); return true; } catch { return false; }
}

function openCreatorDb() {
  return new Promise((resolve) => {
    const idb = globalThis.indexedDB;
    if (!idb?.open) return resolve(null);
    try {
      const req = idb.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export class CreatorStorage {
  constructor(storage = null) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  }

  _readIndex() {
    try {
      const raw = lsGet(this.storage, LS_INDEX_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _writeIndex(list) {
    lsSet(this.storage, LS_INDEX_KEY, JSON.stringify(list));
  }

  async saveProject(project, { autosave = false } = {}) {
    const rec = {
      ...project,
      id: project.id,
      updatedAt: new Date().toISOString(),
      autosave: !!autosave,
    };
    const json = JSON.stringify(rec);
    lsSet(this.storage, `${LS_PROJ_PREFIX}${rec.id}`, json);

    const idx = this._readIndex().filter((p) => p.id !== rec.id);
    idx.unshift({
      id: rec.id,
      name: rec.name,
      templateId: rec.templateId,
      updatedAt: rec.updatedAt,
      assetCount: rec.placedAssets?.length ?? 0,
      roadCount: rec.roads?.length ?? 0,
    });
    this._writeIndex(idx.slice(0, 32));

    const db = await openCreatorDb();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(rec);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
      db.close?.();
    }
    return rec;
  }

  async loadProject(projectId) {
    const db = await openCreatorDb();
    if (db) {
      const hit = await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(projectId);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      db.close?.();
      if (hit) return hit;
    }
    const raw = lsGet(this.storage, `${LS_PROJ_PREFIX}${projectId}`);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }

  async listProjects() {
    const lsList = this._readIndex();
    const db = await openCreatorDb();
    if (!db) return lsList;
    const dbList = await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    db.close?.();
    const byId = new Map(lsList.map((p) => [p.id, p]));
    for (const r of dbList) {
      byId.set(r.id, {
        id: r.id,
        name: r.name,
        templateId: r.templateId,
        updatedAt: r.updatedAt,
        assetCount: r.placedAssets?.length ?? 0,
        roadCount: r.roads?.length ?? 0,
      });
    }
    return [...byId.values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  async deleteProject(projectId) {
    try { this.storage?.removeItem?.(`${LS_PROJ_PREFIX}${projectId}`); } catch { /* ignore */ }
    this._writeIndex(this._readIndex().filter((p) => p.id !== projectId));
    const db = await openCreatorDb();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(projectId);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
      db.close?.();
    }
    return true;
  }

  exportProjectJson(project) {
    return JSON.stringify({
      format: 'eleventh_hour_world_project',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...project,
    }, null, 2);
  }

  importProjectJson(raw) {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.placedAssets)) {
      throw new Error('Invalid Open World Creator project JSON');
    }
    return {
      ...parsed,
      id: parsed.id || `proj_${Date.now().toString(36)}`,
      name: parsed.name || 'Imported Custom World',
      templateId: parsed.templateId || 'saved_custom',
      roads: Array.isArray(parsed.roads) ? parsed.roads : [],
      surfaceBrushes: Array.isArray(parsed.surfaceBrushes) ? parsed.surfaceBrushes : [],
      prefabs: Array.isArray(parsed.prefabs) ? parsed.prefabs : [],
      encounters: Array.isArray(parsed.encounters) ? parsed.encounters : [],
      interactables: Array.isArray(parsed.interactables) ? parsed.interactables : [],
    };
  }
}
