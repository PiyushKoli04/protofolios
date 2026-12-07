// @ts-check

/**
 * Floating toast banner UI module (`mount` / `unmount` + `show`).
 */
export function createToast() {
  /** @type {HTMLElement | null} */
  let el = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  /** @param {HTMLElement} root */
  function mount(root) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    root.appendChild(el);
  }

  /** @param {string} message */
  function show(message) {
    if (!el) return;
    el.textContent = message;
    el.classList.add('visible');
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      el?.classList.remove('visible');
    }, 1800);
  }

  function unmount() {
    if (timer) clearTimeout(timer);
    el?.remove();
    el = null;
  }

  return { mount, unmount, show };
}
