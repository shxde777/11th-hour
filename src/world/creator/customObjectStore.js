import {
  makeAssetDefFromCustomObject,
  compileModelToGameObject,
} from './engine3dCore.js';
import {
  registerCustomAssetDef,
  unregisterCustomAssetDef,
  getCustomObjectSpec,
  listCustomAssetDefs,
} from '../assets/assetRegistry.js';

/**
 * Persistent Store for Custom 3D Engine Game Objects (`src/world/creator/customObjectStore.js`).
 * Bridges compiled 3D Engine models into `SHARED_ASSET_REGISTRY` (dynamic slot),
 * `localStorage`, and JSON payloads across Sandbox Studio and Open World Creator.
 */

export const CUSTOM_OBJECT_STORAGE_KEY = 'eleventhHour.custom3dObjects.v1';

let hydratedOnce = false;

function getSafeStorage(storage) {
  if (storage) return storage;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function readStoredCustomObjects(storage = null) {
  const st = getSafeStorage(storage);
  try {
    const raw = st?.getItem?.(CUSTOM_OBJECT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((o) => o && o.id && o.model) : [];
  } catch {
    return [];
  }
}

function writeStoredCustomObjects(list, storage = null) {
  const st = getSafeStorage(storage);
  try {
    st?.setItem?.(CUSTOM_OBJECT_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function hydrateCustomObjects(storage = null) {
  const list = readStoredCustomObjects(storage);
  for (const spec of list) {
    registerCustomAssetDef(makeAssetDefFromCustomObject(spec), spec);
  }
  hydratedOnce = true;
  return list;
}

export function ensureHydratedCustomObjects(storage = null) {
  if (!hydratedOnce) return hydrateCustomObjects(storage);
  return listCustomObjectSpecs();
}

export function listCustomObjectSpecs() {
  return listCustomAssetDefs()
    .map((d) => getCustomObjectSpec(d.id))
    .filter(Boolean);
}

export function saveAndRegisterCustomObject(objectSpec, { storage = null } = {}) {
  if (!objectSpec?.id || !objectSpec?.model) {
    throw new Error('Invalid Custom 3D Game Object specification');
  }
  const existing = readStoredCustomObjects(storage);
  const filtered = existing.filter((o) => o.id !== objectSpec.id);
  filtered.unshift(objectSpec);
  writeStoredCustomObjects(filtered.slice(0, 64), storage);
  const def = makeAssetDefFromCustomObject(objectSpec);
  registerCustomAssetDef(def, objectSpec);
  hydratedOnce = true;
  return { def, spec: objectSpec };
}

export function deleteCustomObject(assetId, { storage = null } = {}) {
  const existing = readStoredCustomObjects(storage);
  writeStoredCustomObjects(existing.filter((o) => o.id !== assetId), storage);
  return unregisterCustomAssetDef(assetId);
}

export function collectCustomObjectsForIds(assetIds) {
  const out = {};
  for (const id of assetIds ?? []) {
    const spec = getCustomObjectSpec(id);
    if (spec) out[id] = spec;
  }
  return out;
}

export function hydrateCustomObjectsFromPayload(customObjectsMap, storage = null) {
  if (!customObjectsMap || typeof customObjectsMap !== 'object') return 0;
  let count = 0;
  for (const spec of Object.values(customObjectsMap)) {
    if (!spec?.id || !spec?.model) continue;
    const normalized = spec.bounds ? spec : compileModelToGameObject(spec.model, spec);
    saveAndRegisterCustomObject(normalized, { storage });
    count++;
  }
  return count;
}
