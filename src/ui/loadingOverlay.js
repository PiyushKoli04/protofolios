// @ts-check

/**
 * Controls the pre-rendered #loading-screen overlay.
 */
export function createLoadingOverlay() {
  const screenEl = document.getElementById('loading-screen');
  const statusEl = document.getElementById('loading-status');
  const barEl = document.getElementById('loading-bar');
  const helpEl = document.getElementById('loading-help');

  /**
   * @param {number} pct
   * @param {string} message
   */
  function setProgress(pct, message) {
    if (barEl) barEl.style.width = `${pct}%`;
    if (statusEl) statusEl.textContent = message;
  }

  /** @param {unknown} err */
  function showError(err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (statusEl) statusEl.textContent = 'Could not start WebGL 3D studio.';
    if (helpEl) {
      helpEl.hidden = false;
      helpEl.textContent = msg;
    }
    if (barEl) {
      barEl.style.width = '100%';
      barEl.style.background = '#e87a64';
    }
  }

  function hide() {
    screenEl?.classList.add('is-hidden');
  }

  return { setProgress, showError, hide };
}
