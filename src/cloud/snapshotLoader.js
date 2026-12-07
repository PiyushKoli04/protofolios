// @ts-check
import { SNAPSHOT_STORAGE_PREFIX } from './publishClient.js';
import { validateUsername } from './publishSanitizer.js';

/**
 * Loads a public read-only house snapshot for a visitor visiting `site.com/<username>`
 * or `?user=<username>`. Visitors NEVER read Firestore; order of resolution:
 * 1. Embedded pre-rendered `window.__LOBBY_SNAPSHOT__`
 * 2. Local static preview cache (`localStorage` for locally published drafts)
 * 3. Public CDN/static JSON fallback (`<snapshotBaseUrl>/<username>.json`)
 * @param {{
 *   username: string,
 *   embeddedSnapshot?: any,
 *   storage?: Storage,
 *   fetchImpl?: typeof fetch,
 *   snapshotBaseUrl?: string,
 * }} opts
 * @returns {Promise<{ ok: true, source: 'embedded' | 'local' | 'cdn', snapshot: import('./publishSanitizer.js').PublicHouseSnapshot } | { ok: false, reason: string }>}
 */
export async function loadPublicSnapshot(opts) {
  const check = validateUsername(opts.username);
  if (!check.ok) {
    return { ok: false, reason: check.reason || 'Invalid username.' };
  }
  const target = check.username;

  if (
    opts.embeddedSnapshot &&
    opts.embeddedSnapshot.version === 3 &&
    opts.embeddedSnapshot.username === target
  ) {
    return { ok: true, source: 'embedded', snapshot: opts.embeddedSnapshot };
  }

  const storage = opts.storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (storage) {
    try {
      const raw = storage.getItem(`${SNAPSHOT_STORAGE_PREFIX}${target}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 3 && parsed.username === target) {
          return { ok: true, source: 'local', snapshot: parsed };
        }
      }
    } catch {
      // Ignore storage parse failure and try HTTPS fallback
    }
  }

  const fetchFn = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  const baseUrl = (opts.snapshotBaseUrl || '/snapshots').replace(/\/+$/, '');
  if (fetchFn) {
    try {
      const res = await fetchFn(`${baseUrl}/${encodeURIComponent(target)}.json`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const parsed = /** @type {any} */ (await res.json());
        if (parsed && parsed.version === 3) {
          return { ok: true, source: 'cdn', snapshot: parsed };
        }
      }
    } catch {
      // Fall through to not found message
    }
  }

  return { ok: false, reason: `Published house for "@${target}" was not found.` };
}
