// @ts-check

/**
 * Creates a lightweight typed event emitter.
 */
export function createEventBus() {
  /** @type {Map<string, Set<(payload?: any) => void>>} */
  const listeners = new Map();

  /**
   * Subscribes to an event name and returns an unsubscribe function.
   * @param {string} event
   * @param {(payload?: any) => void} handler
   * @returns {() => void}
   */
  function on(event, handler) {
    let set = listeners.get(event);
    if (!set) {
      set = new Set();
      listeners.set(event, set);
    }
    set.add(handler);
    return () => off(event, handler);
  }

  /**
   * Unsubscribes a handler from an event name.
   * @param {string} event
   * @param {(payload?: any) => void} handler
   */
  function off(event, handler) {
    const set = listeners.get(event);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) {
      listeners.delete(event);
    }
  }

  /**
   * Emits an event payload to all subscribed handlers.
   * @param {string} event
   * @param {any} [payload]
   */
  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set) return;
    for (const handler of Array.from(set)) {
      handler(payload);
    }
  }

  function clear() {
    listeners.clear();
  }

  return { on, off, emit, clear };
}
