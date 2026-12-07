// @ts-check

/**
 * @typedef {{ mode: 'overview' | 'room' | 'station', roomId: string | null, stationId: string | null }} RouteState
 */

/**
 * Parses a location hash string into a normalized Lobby RouteState.
 * Examples:
 * - "" | "#overview" -> { mode: 'overview', roomId: null, stationId: null }
 * - "#room/lounge" -> { mode: 'room', roomId: 'lounge', stationId: null }
 * - "#room/lounge/wallMain" -> { mode: 'station', roomId: 'lounge', stationId: 'wallMain' }
 * @param {string} hash
 * @returns {RouteState}
 */
export function parseHashRoute(hash) {
  const clean = (hash || '').replace(/^#\/?/, '').trim();
  if (!clean || clean === 'overview') {
    return { mode: 'overview', roomId: null, stationId: null };
  }

  const parts = clean.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'room' && parts[1]) {
    if (parts[2]) {
      return { mode: 'station', roomId: parts[1], stationId: parts[2] };
    }
    return { mode: 'room', roomId: parts[1], stationId: null };
  }

  return { mode: 'overview', roomId: null, stationId: null };
}

/**
 * Serializes a RouteState back into a hash string.
 * @param {RouteState} route
 * @returns {string}
 */
export function formatHashRoute(route) {
  if (route.mode === 'overview' || !route.roomId) {
    return '#overview';
  }
  if (route.mode === 'station' && route.stationId) {
    return `#room/${encodeURIComponent(route.roomId)}/${encodeURIComponent(route.stationId)}`;
  }
  return `#room/${encodeURIComponent(route.roomId)}`;
}

/**
 * Creates a hash router syncing browser history and deep links.
 * @param {{ onChange: (route: RouteState) => void }} opts
 */
export function createRouter({ onChange }) {
  let current = parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '');

  function handleHashChange() {
    const next = parseHashRoute(window.location.hash);
    if (
      next.mode === current.mode &&
      next.roomId === current.roomId &&
      next.stationId === current.stationId
    ) {
      return;
    }
    current = next;
    onChange(current);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', handleHashChange);
  }

  /**
   * Navigates to a target route and updates window.location.hash without reloading.
   * @param {RouteState} route
   * @param {{ silent?: boolean }} [opts]
   */
  function navigate(route, opts = {}) {
    current = route;
    const targetHash = formatHashRoute(route);
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      if (typeof history !== 'undefined' && history.replaceState && opts.silent) {
        history.replaceState(null, '', targetHash);
      } else {
        window.location.hash = targetHash;
      }
    }
    if (!opts.silent) {
      onChange(current);
    }
  }

  function getCurrent() {
    return current;
  }

  function dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('hashchange', handleHashChange);
    }
  }

  return {
    getCurrent,
    navigate,
    navigateToOverview: (/** @type {{ silent?: boolean }} */ opts = {}) =>
      navigate({ mode: 'overview', roomId: null, stationId: null }, opts),
    navigateToRoom: (/** @type {string} */ roomId, /** @type {{ silent?: boolean }} */ opts = {}) =>
      navigate({ mode: 'room', roomId, stationId: null }, opts),
    navigateToStation: (
      /** @type {string} */ roomId,
      /** @type {string} */ stationId,
      /** @type {{ silent?: boolean }} */ opts = {}
    ) => navigate({ mode: 'station', roomId, stationId }, opts),
    dispose,
  };
}
