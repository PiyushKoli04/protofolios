// @ts-check

/**
 * Bottom navigation bar: camera presets in room mode, Back button in station mode,
 * and room-swipe gesture / step arrows for mobile & desktop.
 * @param {{
 *   initialPreset: string,
 *   onPresetSelect: (viewKey: string) => void,
 *   onBack: () => void,
 *   onStepRoom?: (delta: number) => void,
 * }} opts
 */
export function createPresetBar({ initialPreset, onPresetSelect, onBack, onStepRoom }) {
  /** @type {HTMLElement | null} */
  let container = null;
  /** @type {HTMLButtonElement | null} */
  let backBtn = null;
  /** @type {HTMLElement | null} */
  let presetBar = null;
  /** @type {HTMLElement | null} */
  let hintEl = null;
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

    presetBar = document.createElement('div');
    presetBar.className = 'camera-presets';
    presetBar.setAttribute('role', 'group');
    presetBar.setAttribute('aria-label', 'Camera Presets');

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
      presetBar.appendChild(btn);
    }

    hintEl = document.createElement('p');
    hintEl.className = 'hint-text';
    hintEl.textContent = 'Tap any room to enter · Drag to orbit · Scroll or pinch to zoom';

    // Horizontal swipe on bottom bar switches rooms cleanly on mobile without interfering with 3D orbit
    let touchStartX = 0;
    let touchStartY = 0;
    /** @param {TouchEvent} e */
    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    };
    /** @param {TouchEvent} e */
    const onTouchEnd = (e) => {
      if (!onStepRoom || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dy) < 35) {
        onStepRoom(dx < 0 ? 1 : -1);
      }
    };
    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchend', onTouchEnd, { passive: true });
    cleanups.push(() => {
      container?.removeEventListener('touchstart', onTouchStart);
      container?.removeEventListener('touchend', onTouchEnd);
    });

    row.append(backBtn, presetBar);
    container.append(row, hintEl);
    root.appendChild(container);
  }

  /** @param {string} viewKey */
  function setActivePreset(viewKey) {
    presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.view === viewKey));
  }

  /** @param {'overview' | 'room' | 'station'} mode */
  function setMode(mode) {
    if (backBtn) {
      backBtn.hidden = mode !== 'station';
    }
    if (presetBar) {
      presetBar.hidden = mode === 'overview';
    }
    if (hintEl) {
      if (mode === 'overview') {
        hintEl.textContent =
          'Click or tap any room to enter · Drag to orbit · Scroll or pinch to zoom';
      } else if (mode === 'station') {
        hintEl.textContent = 'Viewing item · Press Escape or Back to return to room';
      } else {
        hintEl.textContent =
          'Click wall frame, doorway, lamps, or monitor · Swipe bar on mobile to switch rooms';
      }
    }
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    presetBtns.length = 0;
    container?.remove();
    container = null;
    backBtn = null;
    presetBar = null;
    hintEl = null;
  }

  return { mount, unmount, setActivePreset, setMode };
}
