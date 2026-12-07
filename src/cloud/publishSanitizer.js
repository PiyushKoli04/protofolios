// @ts-check
import { assignAdjacentDoors, MAX_ROOMS_PER_HOUSE } from '../house/houseLayout.js';

export const RESERVED_USERNAMES = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'build',
  'create',
  'dashboard',
  'editor',
  'explore',
  'help',
  'home',
  'index',
  'lobby',
  'login',
  'logout',
  'overview',
  'privacy',
  'profile',
  'room',
  'rooms',
  'settings',
  'signup',
  'sitemap',
  'snapshots',
  'static',
  'support',
  'terms',
  'user',
  'users',
]);

/**
 * @typedef {object} PublicHouseSnapshot
 * @property {3} version
 * @property {string} username
 * @property {string} displayName
 * @property {string} bio
 * @property {number} publishedAt
 * @property {string} mood
 * @property {boolean} lampsOn
 * @property {import('../house/houseLayout.js').HouseRoomConfig[]} rooms
 * @property {Record<string, import('../core/store.js').ShowcaseItem>} items
 * @property {import('../core/store.js').Placement[]} placements
 */

/**
 * Validates and normalizes a creator username slug (`site.com/<username>`).
 * @param {string} raw
 * @returns {{ ok: boolean, username: string, reason?: string }}
 */
export function validateUsername(raw) {
  const clean = (raw || '').trim().toLowerCase().replace(/^@+/, '');
  if (!clean) {
    return { ok: false, username: '', reason: 'Choose a username between 3 and 24 characters.' };
  }
  if (clean.length < 3 || clean.length > 24) {
    return {
      ok: false,
      username: clean,
      reason: 'Username must be between 3 and 24 characters long.',
    };
  }
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(clean) || clean.includes('--')) {
    return {
      ok: false,
      username: clean,
      reason: 'Use lowercase letters, numbers, and single hyphens only.',
    };
  }
  if (RESERVED_USERNAMES.has(clean)) {
    return {
      ok: false,
      username: clean,
      reason: `"${clean}" is reserved. Please pick another username.`,
    };
  }
  return { ok: true, username: clean };
}

/**
 * Strips non-HTTP(S) links to prevent `javascript:` / unsafe URI injection in public snapshots.
 * @param {string | undefined} rawUrl
 * @returns {string | undefined}
 */
export function sanitizeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Produces a strictly sanitized, visitor-safe public house snapshot:
 * - Rejects anonymous users (can draft/preview, never publish or claim)
 * - Validates username format and reserved word checks
 * - Excludes ALL sample items (`sample === true`) and unfinished (`status !== 'ready'`) items
 * - Drops orphaned placements and sanitizes links/text
 * @param {{
 *   username: string,
 *   displayName?: string,
 *   bio?: string,
 *   user: { uid: string, isAnonymous: boolean, displayName?: string } | null,
 *   state: import('../core/store.js').AppState,
 * }} opts
 * @returns {{
 *   ok: true,
 *   snapshot: PublicHouseSnapshot,
 *   stats: {
 *     publishedItems: number,
 *     publishedPlacements: number,
 *     excludedSampleCount: number,
 *     excludedPendingCount: number,
 *   }
 * } | { ok: false, reason: string }}
 */
export function sanitizeHomeForPublish({ username, displayName, bio, user, state }) {
  if (!user || user.isAnonymous) {
    return {
      ok: false,
      reason: 'Anonymous sessions can draft and preview only. Sign in before publishing.',
    };
  }

  const handleCheck = validateUsername(username);
  if (!handleCheck.ok) {
    return { ok: false, reason: handleCheck.reason || 'Invalid username.' };
  }

  const rooms = assignAdjacentDoors(
    (state.rooms || []).slice(0, MAX_ROOMS_PER_HOUSE).map((r) => ({
      id: String(r.id),
      templateId: String(r.templateId),
      name: String(r.name || r.id)
        .trim()
        .slice(0, 32),
      gridPos: { col: Number(r.gridPos?.col || 0), row: Number(r.gridPos?.row || 0) },
      mood: r.mood,
      paletteVariant: r.paletteVariant,
    }))
  );
  const validRoomIds = new Set(rooms.map((r) => r.id));

  /** @type {Record<string, import('../core/store.js').ShowcaseItem>} */
  const cleanItems = {};
  let excludedSampleCount = 0;
  let excludedPendingCount = 0;

  for (const [id, item] of Object.entries(state.items || {})) {
    if (!item) continue;
    if (item.sample) {
      excludedSampleCount += 1;
      continue;
    }
    if (item.status !== 'ready') {
      excludedPendingCount += 1;
      continue;
    }

    const safeUrl = sanitizeExternalUrl(item.link?.url);
    cleanItems[id] = {
      id: item.id,
      type: item.type,
      title: String(item.title || 'Untitled')
        .trim()
        .slice(0, 48),
      description: item.description ? String(item.description).trim().slice(0, 220) : undefined,
      tags: Array.isArray(item.tags)
        ? item.tags.slice(0, 5).map((t) => String(t).slice(0, 20))
        : [],
      media: {
        kind: item.media?.kind || 'none',
        url: item.media?.url,
        thumbUrl: item.media?.thumbUrl,
        width: item.media?.width,
        height: item.media?.height,
      },
      link: safeUrl
        ? { url: safeUrl, label: String(item.link?.label || 'Open Link').slice(0, 28) }
        : undefined,
      meta: { ...(item.meta || {}) },
      sample: false,
      status: 'ready',
    };
  }

  const cleanPlacements = (state.placements || [])
    .filter((p) => validRoomIds.has(p.roomId) && Boolean(cleanItems[p.itemId]))
    .map((p) => ({
      itemId: p.itemId,
      roomId: p.roomId,
      slotId: p.slotId,
      scale: p.scale || 'M',
      rotation: typeof p.rotation === 'number' ? p.rotation : 0,
      tint: typeof p.tint === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.tint) ? p.tint : undefined,
    }));

  const safeMood =
    state.mood === 'golden' || state.mood === 'sunset' || state.mood === 'night'
      ? state.mood
      : 'golden';

  /** @type {PublicHouseSnapshot} */
  const snapshot = {
    version: 3,
    username: handleCheck.username,
    displayName: String(displayName || user.displayName || handleCheck.username)
      .trim()
      .slice(0, 40),
    bio: String(bio || '')
      .trim()
      .slice(0, 160),
    publishedAt: Date.now(),
    mood: safeMood,
    lampsOn: typeof state.lampsOn === 'boolean' ? state.lampsOn : true,
    rooms,
    items: cleanItems,
    placements: cleanPlacements,
  };

  return {
    ok: true,
    snapshot,
    stats: {
      publishedItems: Object.keys(cleanItems).length,
      publishedPlacements: cleanPlacements.length,
      excludedSampleCount,
      excludedPendingCount,
    },
  };
}
