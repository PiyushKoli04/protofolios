// @ts-check
import { sanitizeHomeForPublish, validateUsername } from './publishSanitizer.js';

export const SNAPSHOT_STORAGE_PREFIX = 'lobby_snapshot_v3_';
export const USERNAME_REGISTRY_KEY = 'lobby_usernames_v3';
export const SESSION_STORAGE_KEY = 'lobby_auth_session_v3';

/**
 * @typedef {{ uid: string, isAnonymous: boolean, displayName?: string, email?: string, claimedUsername?: string }} AuthSession
 */

/**
 * Creates a publishing & auth client adapter.
 * Defaults to a static/localStorage sandbox publisher when no Cloud Function endpoints are configured,
 * and supports injecting Firebase Auth + Cloud Functions v2 HTTP transport cleanly with zero client secrets.
 * @param {{
 *   storage?: Storage,
 *   endpoints?: { claimUsernameUrl?: string, publishHomeUrl?: string },
 *   getAuthToken?: () => Promise<string | null>,
 *   fetchImpl?: typeof fetch,
 * }} [opts]
 */
export function createPublishClient(opts = {}) {
  const storage = opts.storage || (typeof localStorage !== 'undefined' ? localStorage : undefined);
  const fetchFn = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);

  /** @returns {AuthSession} */
  function loadSession() {
    if (storage) {
      try {
        const raw = storage.getItem(SESSION_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.uid === 'string') return parsed;
        }
      } catch {
        // Ignore malformed local session
      }
    }
    const anon = {
      uid: `anon-${Math.random().toString(36).slice(2, 10)}`,
      isAnonymous: true,
    };
    saveSession(anon);
    return anon;
  }

  /** @param {AuthSession} s */
  function saveSession(s) {
    if (!storage) return;
    try {
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(s));
    } catch {
      // Ignore storage quota issues
    }
  }

  let session = loadSession();

  /** @returns {Record<string, string>} */
  function readUsernameRegistry() {
    if (!storage) return {};
    try {
      const raw = storage.getItem(USERNAME_REGISTRY_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  /** @param {Record<string, string>} map */
  function writeUsernameRegistry(map) {
    if (!storage) return;
    try {
      storage.setItem(USERNAME_REGISTRY_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota issues
    }
  }

  function getUser() {
    return session;
  }

  /**
   * Upgrades an anonymous draft session to an authenticated Creator account.
   * @param {{ displayName: string, email?: string }} profile
   */
  function signInAsCreator(profile) {
    session = {
      ...session,
      uid: session.isAnonymous ? `creator-${session.uid.replace(/^anon-/, '')}` : session.uid,
      isAnonymous: false,
      displayName: (profile.displayName || 'Creator').trim().slice(0, 40),
      email: profile.email,
    };
    saveSession(session);
    return session;
  }

  function signOutToAnonymous() {
    session = {
      uid: `anon-${Math.random().toString(36).slice(2, 10)}`,
      isAnonymous: true,
    };
    saveSession(session);
    return session;
  }

  /**
   * Checks username format and local/remote claim availability.
   * @param {string} rawUsername
   */
  async function checkUsernameAvailability(rawUsername) {
    const check = validateUsername(rawUsername);
    if (!check.ok) {
      return { available: false, username: check.username, reason: check.reason };
    }
    const registry = readUsernameRegistry();
    const ownerUid = registry[check.username];
    if (ownerUid && ownerUid !== session.uid) {
      return {
        available: false,
        username: check.username,
        reason: `"${check.username}" is already claimed by another creator.`,
      };
    }
    return { available: true, username: check.username };
  }

  /**
   * Claims a username for the current signed-in user (rejects anonymous sessions).
   * @param {string} rawUsername
   */
  async function claimUsername(rawUsername) {
    if (session.isAnonymous) {
      return {
        ok: false,
        reason: 'Anonymous users cannot claim usernames. Please sign in first.',
      };
    }
    const avail = await checkUsernameAvailability(rawUsername);
    if (!avail.available) {
      return { ok: false, reason: avail.reason || 'Username unavailable.' };
    }

    if (opts.endpoints?.claimUsernameUrl && fetchFn && opts.getAuthToken) {
      const token = await opts.getAuthToken();
      const res = await fetchFn(opts.endpoints.claimUsernameUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ username: avail.username }),
      });
      if (!res.ok) {
        const body = /** @type {any} */ (await res.json().catch(() => ({})));
        return { ok: false, reason: body.error || `Failed to claim username (${res.status}).` };
      }
    }

    const registry = readUsernameRegistry();
    // Release prior handle owned by this uid if switching
    for (const [handle, uid] of Object.entries(registry)) {
      if (uid === session.uid && handle !== avail.username) {
        delete registry[handle];
      }
    }
    registry[avail.username] = session.uid;
    writeUsernameRegistry(registry);

    session = { ...session, claimedUsername: avail.username };
    saveSession(session);
    return { ok: true, username: avail.username };
  }

  /**
   * Sanitizes and publishes a creator's house snapshot.
   * Strips sample items & enforces non-anonymous authentication before storing/uploading.
   * @param {{
   *   username: string,
   *   displayName?: string,
   *   bio?: string,
   *   state: import('../core/store.js').AppState,
   * }} payload
   */
  async function publishHouse({ username, displayName, bio, state }) {
    const sanitized = sanitizeHomeForPublish({
      username,
      displayName,
      bio,
      user: session,
      state,
    });
    if (!('snapshot' in sanitized)) {
      return { ok: false, reason: sanitized.reason };
    }

    const claim = await claimUsername(sanitized.snapshot.username);
    if (!claim.ok) {
      return { ok: false, reason: claim.reason || 'Failed to reserve username.' };
    }

    if (opts.endpoints?.publishHomeUrl && fetchFn && opts.getAuthToken) {
      const token = await opts.getAuthToken();
      const res = await fetchFn(opts.endpoints.publishHomeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ snapshot: sanitized.snapshot }),
      });
      if (!res.ok) {
        const body = /** @type {any} */ (await res.json().catch(() => ({})));
        return { ok: false, reason: body.error || `Publish failed (${res.status}).` };
      }
    }

    if (storage) {
      try {
        storage.setItem(
          `${SNAPSHOT_STORAGE_PREFIX}${sanitized.snapshot.username}`,
          JSON.stringify(sanitized.snapshot)
        );
      } catch (err) {
        return {
          ok: false,
          reason: err instanceof Error ? err.message : 'Unable to save public snapshot.',
        };
      }
    }

    return {
      ok: true,
      snapshot: sanitized.snapshot,
      stats: sanitized.stats,
      publicQuery: `?user=${encodeURIComponent(sanitized.snapshot.username)}`,
    };
  }

  return {
    getUser,
    signInAsCreator,
    signOutToAnonymous,
    checkUsernameAvailability,
    claimUsername,
    publishHouse,
  };
}
