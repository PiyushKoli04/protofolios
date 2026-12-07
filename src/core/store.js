// @ts-check

/**
 * @typedef {'golden' | 'sunset' | 'night'} RoomMood
 *
 * @typedef {object} ShowcaseMedia
 * @property {'image' | 'glb' | 'pdf' | 'video' | 'none'} kind
 * @property {string} [url]
 * @property {string} [thumbUrl]
 * @property {number} [width]
 * @property {number} [height]
 *
 * @typedef {object} ShowcaseItem
 * @property {string} id
 * @property {string} type
 * @property {string} title
 * @property {string} [description]
 * @property {string[]} tags
 * @property {ShowcaseMedia} media
 * @property {{ url: string, label: string }} [link]
 * @property {Record<string, string | number>} meta
 * @property {boolean} sample
 * @property {'pending' | 'ready' | 'rejected'} status
 *
 * @typedef {object} Placement
 * @property {string} itemId
 * @property {string} roomId
 * @property {string} slotId
 * @property {number} [rotation]
 * @property {'S' | 'M' | 'L'} [scale]
 * @property {string} [tint]
 *
 * @typedef {object} AppState
 * @property {import('../house/houseLayout.js').HouseRoomConfig[]} [rooms]
 * @property {string} activeRoomId
 * @property {RoomMood} mood
 * @property {boolean} lampsOn
 * @property {string} activeCameraPreset
 * @property {string | null} activeStationId
 * @property {boolean} [editMode]
 * @property {string | null} [selectedItemId]
 * @property {Record<string, ShowcaseItem>} items
 * @property {Placement[]} placements
 */

/**
 * Deep-clones plain JSON-compatible state for immutable snapshots.
 * @template T
 * @param {T} val
 * @returns {T}
 */
function cloneSnapshot(val) {
  return structuredClone(val);
}

/**
 * Creates the pub-sub application store with an undo/redo history stack.
 * @param {AppState} initialState
 * @param {{ maxHistory?: number }} [options]
 */
export function createStore(initialState, options = {}) {
  const maxHistory = options.maxHistory ?? 50;
  let state = cloneSnapshot(initialState);
  /** @type {AppState[]} */
  let past = [];
  /** @type {AppState[]} */
  let future = [];
  /** @type {Set<(nextState: AppState, prevState: AppState, meta?: { fromHistory?: boolean }) => void>} */
  const subscribers = new Set();

  /**
   * Returns current state snapshot.
   * @returns {AppState}
   */
  function getState() {
    return state;
  }

  /**
   * Notifies all subscribers of a state transition.
   * @param {AppState} prev
   * @param {{ fromHistory?: boolean }} [meta]
   */
  function notify(prev, meta) {
    for (const listener of Array.from(subscribers)) {
      listener(state, prev, meta);
    }
  }

  /**
   * Updates state. Pass `recordHistory = true` for undoable mutations.
   * @param {Partial<AppState> | ((draft: AppState) => Partial<AppState> | AppState)} updater
   * @param {{ recordHistory?: boolean }} [opts]
   */
  function setState(updater, opts = {}) {
    const prev = state;
    const patch = typeof updater === 'function' ? updater(cloneSnapshot(prev)) : updater;
    const next = { ...prev, ...patch };

    if (opts.recordHistory) {
      past.push(cloneSnapshot(prev));
      if (past.length > maxHistory) {
        past.shift();
      }
      future = [];
    }

    state = next;
    notify(prev, { fromHistory: false });
  }

  /**
   * Restores the previous state from the undo stack.
   * @returns {boolean}
   */
  function undo() {
    if (past.length === 0) return false;
    const prev = state;
    const restored = past.pop();
    if (!restored) return false;
    future.push(cloneSnapshot(prev));
    state = { ...restored, editMode: prev.editMode, activeStationId: null };
    notify(prev, { fromHistory: true });
    return true;
  }

  /**
   * Reapplies a state from the redo stack.
   * @returns {boolean}
   */
  function redo() {
    if (future.length === 0) return false;
    const prev = state;
    const restored = future.pop();
    if (!restored) return false;
    past.push(cloneSnapshot(prev));
    state = { ...restored, editMode: prev.editMode, activeStationId: null };
    notify(prev, { fromHistory: true });
    return true;
  }

  function canUndo() {
    return past.length > 0;
  }

  function canRedo() {
    return future.length > 0;
  }

  function clearHistory() {
    past = [];
    future = [];
  }

  /**
   * Subscribes to store changes and returns an unsubscribe function.
   * @param {(nextState: AppState, prevState: AppState, meta?: { fromHistory?: boolean }) => void} listener
   * @returns {() => void}
   */
  function subscribe(listener) {
    subscribers.add(listener);
    return () => {
      subscribers.delete(listener);
    };
  }

  return {
    getState,
    setState,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
    subscribe,
  };
}
