// @ts-check

export const DRAFT_STORAGE_KEY = 'lobby_house_draft_v3';

/**
 * @typedef {object} DraftPayload
 * @property {number} version
 * @property {number} savedAt
 * @property {import('../house/houseLayout.js').HouseRoomConfig[]} rooms
 * @property {Record<string, import('./store.js').ShowcaseItem>} items
 * @property {import('./store.js').Placement[]} placements
 * @property {string} mood
 * @property {boolean} lampsOn
 */

/**
 * Persists a draft snapshot to localStorage (or custom Storage adapter).
 * @param {Omit<DraftPayload, 'version' | 'savedAt'>} data
 * @param {Storage} [storage]
 * @returns {{ ok: boolean, reason?: string }}
 */
export function saveDraft(
  data,
  storage = typeof localStorage !== 'undefined' ? localStorage : undefined
) {
  if (!storage) return { ok: false, reason: 'Storage unavailable' };
  try {
    /** @type {DraftPayload} */
    const payload = {
      version: 3,
      savedAt: Date.now(),
      rooms: data.rooms,
      items: data.items,
      placements: data.placements,
      mood: data.mood,
      lampsOn: data.lampsOn,
    };
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Failed to save draft',
    };
  }
}

/**
 * Loads a previously autosaved draft snapshot from localStorage (or custom Storage adapter).
 * @param {Storage} [storage]
 * @returns {DraftPayload | null}
 */
export function loadDraft(
  storage = typeof localStorage !== 'undefined' ? localStorage : undefined
) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 3 || !Array.isArray(parsed.rooms) || !parsed.items) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Clears the stored draft snapshot.
 * @param {Storage} [storage]
 */
export function clearDraft(
  storage = typeof localStorage !== 'undefined' ? localStorage : undefined
) {
  if (!storage) return;
  try {
    storage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage clear errors
  }
}
