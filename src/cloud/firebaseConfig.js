// @ts-check

/**
 * @typedef {object} PublicFirebaseConfig
 * @property {string} projectId
 * @property {string} [apiKey]
 * @property {string} [authDomain]
 * @property {string} [storageBucket]
 * @property {string} [region]
 */

/**
 * Reads optional public Firebase Web client identifiers from `window.__LOBBY_FIREBASE_CONFIG__`
 * or Vite `VITE_FIREBASE_*` public env vars. Never reads or stores server secrets in the browser.
 * @param {Record<string, any>} [envOverride]
 * @param {any} [winOverride]
 * @returns {PublicFirebaseConfig | null}
 */
export function readPublicFirebaseConfig(
  envOverride = /** @type {any} */ (import.meta)?.env || {},
  winOverride = typeof window !== 'undefined' ? window : undefined
) {
  const fromWin = winOverride?.__LOBBY_FIREBASE_CONFIG__;
  if (fromWin && typeof fromWin.projectId === 'string' && fromWin.projectId.trim()) {
    return {
      projectId: fromWin.projectId.trim(),
      apiKey: fromWin.apiKey,
      authDomain: fromWin.authDomain,
      storageBucket: fromWin.storageBucket,
      region: fromWin.region || 'us-central1',
    };
  }

  const projectId = envOverride.VITE_FIREBASE_PROJECT_ID;
  if (typeof projectId === 'string' && projectId.trim()) {
    return {
      projectId: projectId.trim(),
      apiKey: envOverride.VITE_FIREBASE_API_KEY,
      authDomain: envOverride.VITE_FIREBASE_AUTH_DOMAIN,
      storageBucket: envOverride.VITE_FIREBASE_STORAGE_BUCKET,
      region: envOverride.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1',
    };
  }

  return null;
}

/**
 * Resolves Cloud Functions v2 callable URLs and public CDN snapshot base URL
 * from public project identifiers cleanly.
 * @param {PublicFirebaseConfig | null} config
 */
export function resolveCloudEndpoints(config) {
  if (!config) {
    return {
      enabled: false,
      claimUsernameUrl: undefined,
      publishHomeUrl: undefined,
      snapshotBaseUrl: '/snapshots',
    };
  }

  const region = config.region || 'us-central1';
  const baseFn = `https://${region}-${encodeURIComponent(config.projectId)}.cloudfunctions.net`;
  const bucketHost = config.storageBucket
    ? `https://storage.googleapis.com/${encodeURIComponent(config.storageBucket)}/snapshots`
    : '/snapshots';

  return {
    enabled: true,
    claimUsernameUrl: `${baseFn}/claimUsername`,
    publishHomeUrl: `${baseFn}/publishHome`,
    snapshotBaseUrl: bucketHost,
  };
}
