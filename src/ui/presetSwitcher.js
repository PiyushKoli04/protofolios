// @ts-check

/**
 * House Presets selector button & modal sheet allowing visitors and creators to try
 * all curated multi-room house presets (up to 6 rooms).
 * @param {{
 *   presets: import('../house/housePresets.js').HousePresetSpec[],
 *   initialPresetId?: string,
 *   onSelectPreset: (presetId: string) => void,
 * }} opts
 */
export function createPresetSwitcher({ presets, initialPresetId, onSelectPreset }) {
  /** @type {HTMLButtonElement | null} */
  let triggerBtn = null;
  /** @type {HTMLElement | null} */
  let backdrop = null;
  /** @type {Map<string, HTMLButtonElement>} */
  const cardBtns = new Map();
  let activeId = initialPresetId || presets[0]?.id || '';
  /** @type {Array<() => void>} */
  const cleanups = [];

  function setModalOpen(open) {
    if (!backdrop) return;
    backdrop.hidden = !open;
  }

  /** @param {string} id */
  function setActivePreset(id) {
    activeId = id;
    for (const [key, btn] of cardBtns.entries()) {
      btn.classList.toggle('is-active', key === id);
    }
  }

  /** @param {HTMLElement} root */
  function mount(root) {
    triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = 'preset-trigger-btn';
    triggerBtn.textContent = 'House Presets';
    const onOpen = () => setModalOpen(true);
    triggerBtn.addEventListener('click', onOpen);
    cleanups.push(() => triggerBtn?.removeEventListener('click', onOpen));
    root.appendChild(triggerBtn);

    backdrop = document.createElement('div');
    backdrop.className = 'preset-modal-backdrop';
    backdrop.hidden = true;

    const modal = document.createElement('section');
    modal.className = 'preset-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', 'Choose a House Preset');

    const head = document.createElement('div');
    head.className = 'preset-modal-head';
    const title = document.createElement('h2');
    title.textContent = 'Choose House Preset';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'inspector-back-btn';
    closeBtn.textContent = 'Close';
    const onClose = () => setModalOpen(false);
    closeBtn.addEventListener('click', onClose);
    cleanups.push(() => closeBtn.removeEventListener('click', onClose));
    head.append(title, closeBtn);

    const subtitle = document.createElement('p');
    subtitle.className = 'preset-modal-sub';
    subtitle.textContent =
      'Explore all 6 room templates across 3 curated floor plans. Your uploaded items remain in inventory.';

    const list = document.createElement('div');
    list.className = 'preset-card-list';

    for (const preset of presets) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'preset-card';
      card.classList.toggle('is-active', preset.id === activeId);

      const topRow = document.createElement('div');
      topRow.className = 'preset-card-top';
      const name = document.createElement('strong');
      name.textContent = preset.name;
      const badge = document.createElement('span');
      badge.className = 'drawer-count';
      badge.textContent = `${preset.rooms.length} rooms`;
      topRow.append(name, badge);

      const desc = document.createElement('p');
      desc.className = 'preset-card-desc';
      desc.textContent = preset.tagline;

      const roomsRow = document.createElement('div');
      roomsRow.className = 'preset-rooms-pills';
      for (const r of preset.rooms) {
        const pill = document.createElement('span');
        pill.className = 'inspector-tag';
        pill.textContent = r.name;
        roomsRow.appendChild(pill);
      }

      card.append(topRow, desc, roomsRow);

      const onPick = () => {
        setActivePreset(preset.id);
        setModalOpen(false);
        onSelectPreset(preset.id);
      };
      card.addEventListener('click', onPick);
      cleanups.push(() => card.removeEventListener('click', onPick));
      cardBtns.set(preset.id, card);
      list.appendChild(card);
    }

    const onBackdropClick = (/** @type {MouseEvent} */ e) => {
      if (e.target === backdrop) setModalOpen(false);
    };
    const onKeyDown = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape' && backdrop && !backdrop.hidden) setModalOpen(false);
    };
    backdrop.addEventListener('click', onBackdropClick);
    window.addEventListener('keydown', onKeyDown);
    cleanups.push(() => {
      backdrop?.removeEventListener('click', onBackdropClick);
      window.removeEventListener('keydown', onKeyDown);
    });

    modal.append(head, subtitle, list);
    backdrop.appendChild(modal);
    root.appendChild(backdrop);
  }

  /** @param {boolean} hidden */
  function setHidden(hidden) {
    if (triggerBtn) triggerBtn.hidden = hidden;
    if (hidden) setModalOpen(false);
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    cardBtns.clear();
    triggerBtn?.remove();
    backdrop?.remove();
    triggerBtn = null;
    backdrop = null;
  }

  return { mount, unmount, setActivePreset, setHidden };
}
