// @ts-check

/**
 * Camera preset switcher & station Back bar (`mount` / `unmount`).
 * @param {{
 *   initialPreset: string,
 *   onPresetSelect: (viewKey: string) => void,
 *   onBack: () => void,
 * }} opts
 */
export function createPresetBar({ initialPreset, onPresetSelect, onBack }) {
  /** @type {HTMLElement | null} */
  let container = null;
  /** @type {HTMLButtonElement | null} */
  let backBtn = null;
  /** @type {HTMLButtonElement[]} */
  const presetBtns = [];
  /** @type {Array<() => void>} */
  const cleanups = [];

  const PRESETS = [
    { id: 'isometric', label: 'Diorama' },
    { id: 'desk', label: 'Desk Setup' },
    { id: 'window', label: 'Window Corner' },
    { id: 'nook', label: 'Shelf Nook' },
  ];

  /** @param {HTMLElement} root */
  function mount(root) {
    container = document.createElement('aside');
    container.className = 'hud-bottom';

    const row = document.createElement('div');
    row.className = 'hud-bottom-row';

    backBtn = document.createElement('button');
    backBtn.className = 'back-pill-btn';
    backBtn.id = 'station-back-btn';
    backBtn.textContent = '← Back';
    backBtn.hidden = true;
    const onBackClick = () => onBack();
    backBtn.addEventListener('click', onBackClick);
    cleanups.push(() => backBtn?.removeEventListener('click', onBackClick));

    const bar = document.createElement('div');
    bar.className = 'camera-presets';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Camera Presets');

    for (const p of PRESETS) {
      const btn = document.createElement('button');
      btn.className = `preset-btn${p.id === initialPreset ? ' active' : ''}`;
      btn.dataset.view = p.id;
      btn.textContent = p.label;
      const onClick = () => {
        setActivePreset(p.id);
        onPresetSelect(p.id);
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
      presetBtns.push(btn);
      bar.appendChild(btn);
    }

    const hint = document.createElement('p');
    hint.className = 'hint-text';
    hint.textContent =
      'Drag to orbit · Scroll to zoom · Click wall frame, lamps, candle, or monitor to interact';

    row.append(backBtn, bar);
    container.append(row, hint);
    root.appendChild(container);
  }

  /** @param {string} viewKey */
  function setActivePreset(viewKey) {
    presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.view === viewKey));
  }

  /** @param {boolean} inStation */
  function setStationMode(inStation) {
    if (backBtn) {
      backBtn.hidden = !inStation;
    }
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    presetBtns.length = 0;
    container?.remove();
    container = null;
    backBtn = null;
  }

  return { mount, unmount, setActivePreset, setStationMode };
}
