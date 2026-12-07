// @ts-check

/**
 * Accessible 2D Simple View fallback & mobile/keyboard directory displaying every room
 * and placed ShowcaseItem without requiring WebGL interaction.
 * @param {{
 *   onToggleMode: (nextSimple: boolean) => void,
 *   onFocusRoom: (roomId: string) => void,
 *   onFocusStation: (roomId: string, slotId: string) => void,
 * }} opts
 */
export function createSimpleView({ onToggleMode, onFocusRoom, onFocusStation }) {
  /** @type {HTMLButtonElement | null} */
  let toggleBtn = null;
  /** @type {HTMLElement | null} */
  let panel = null;
  /** @type {HTMLElement | null} */
  let listRoot = null;
  /** @type {HTMLButtonElement | null} */
  let switch3dBtn = null;
  let isOpen = false;
  let webglAvailable = true;
  /** @type {Array<() => void>} */
  const cleanups = [];

  /**
   * Renders current house rooms and placed items cleanly.
   * @param {{
   *   title: string,
   *   rooms: import('../house/houseLayout.js').HouseRoomConfig[],
   *   items: Record<string, import('../core/store.js').ShowcaseItem>,
   *   placements: import('../core/store.js').Placement[],
   * }} data
   */
  function update(data) {
    if (!listRoot || !toggleBtn) return;
    toggleBtn.textContent = isOpen ? '3D House' : '2D View';
    toggleBtn.setAttribute('aria-pressed', String(isOpen));
    toggleBtn.hidden = !webglAvailable;

    if (switch3dBtn) {
      switch3dBtn.hidden = !webglAvailable;
    }

    if (!isOpen) return;

    listRoot.replaceChildren();

    const intro = document.createElement('p');
    intro.className = 'simple-view-intro';
    intro.textContent = `${data.title} — ${data.rooms.length} room(s) · Full keyboard & screen-reader accessible overview.`;
    listRoot.appendChild(intro);

    for (const room of data.rooms) {
      const section = document.createElement('section');
      section.className = 'simple-room-section';
      section.setAttribute('aria-label', room.name);

      const rHead = document.createElement('div');
      rHead.className = 'simple-room-head';
      const h3 = document.createElement('h2');
      h3.textContent = room.name;
      rHead.appendChild(h3);

      if (webglAvailable) {
        const enterBtn = document.createElement('button');
        enterBtn.type = 'button';
        enterBtn.className = 'editor-btn';
        enterBtn.textContent = `Enter ${room.name} in 3D →`;
        enterBtn.addEventListener('click', () => {
          setOpen(false);
          onToggleMode(false);
          onFocusRoom(room.id);
        });
        rHead.appendChild(enterBtn);
      }

      const grid = document.createElement('div');
      grid.className = 'simple-items-grid';

      const roomPlacements = data.placements.filter((p) => p.roomId === room.id);
      if (roomPlacements.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'simple-empty';
        empty.textContent = 'No showcase items placed in this room yet.';
        grid.appendChild(empty);
      } else {
        for (const p of roomPlacements) {
          const item = data.items[p.itemId];
          if (!item) continue;

          const card = document.createElement('article');
          card.className = 'simple-item-card';

          const metaRow = document.createElement('div');
          metaRow.className = 'simple-card-badges';
          const badge = document.createElement('span');
          badge.className = 'inspector-chip';
          badge.textContent = item.type;
          metaRow.appendChild(badge);
          if (item.sample) {
            const sBadge = document.createElement('span');
            sBadge.className = 'inspector-chip sample';
            sBadge.textContent = 'Sample';
            metaRow.appendChild(sBadge);
          }

          if (item.media?.thumbUrl || item.media?.url) {
            const img = document.createElement('img');
            img.className = 'simple-card-thumb';
            img.src = item.media.thumbUrl || item.media.url || '';
            img.alt = item.title;
            img.loading = 'lazy';
            card.appendChild(img);
          }

          const titleEl = document.createElement('h3');
          titleEl.textContent = item.title;

          const descEl = document.createElement('p');
          descEl.className = 'simple-card-desc';
          descEl.textContent = item.description || `Mounted in slot: ${p.slotId}`;

          const actions = document.createElement('div');
          actions.className = 'simple-card-actions';

          if (item.link?.url) {
            const link = document.createElement('a');
            link.href = item.link.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'editor-btn';
            link.textContent = `${item.link.label || 'Open Link'} ↗`;
            actions.appendChild(link);
          }

          if (webglAvailable) {
            const focusBtn = document.createElement('button');
            focusBtn.type = 'button';
            focusBtn.className = 'editor-btn subtle';
            focusBtn.textContent = 'Focus in 3D';
            focusBtn.addEventListener('click', () => {
              setOpen(false);
              onToggleMode(false);
              onFocusStation(room.id, p.slotId);
            });
            actions.appendChild(focusBtn);
          }

          card.append(metaRow, titleEl, descEl, actions);
          grid.appendChild(card);
        }
      }

      section.append(rHead, grid);
      listRoot.appendChild(section);
    }
  }

  /** @param {boolean} nextOpen */
  function setOpen(nextOpen) {
    isOpen = nextOpen;
    if (panel) {
      panel.hidden = !isOpen;
    }
    if (toggleBtn) {
      toggleBtn.textContent = isOpen ? '3D House' : '2D View';
      toggleBtn.setAttribute('aria-pressed', String(isOpen));
    }
  }

  /** @param {boolean} available */
  function setWebglAvailable(available) {
    webglAvailable = available;
    if (!available) {
      setOpen(true);
    }
  }

  /** @param {HTMLElement} root */
  function mount(root) {
    toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'simple-view-toggle-btn';
    toggleBtn.textContent = '2D View';
    toggleBtn.setAttribute('aria-label', 'Toggle 2D Simple View');
    const onToggle = () => {
      const next = !isOpen;
      setOpen(next);
      onToggleMode(next);
    };
    toggleBtn.addEventListener('click', onToggle);
    cleanups.push(() => toggleBtn?.removeEventListener('click', onToggle));
    root.appendChild(toggleBtn);

    panel = document.createElement('main');
    panel.id = 'simple-view';
    panel.className = 'simple-view-overlay';
    panel.setAttribute('aria-label', '2D Accessible House View');
    panel.hidden = true;

    const topBar = document.createElement('div');
    topBar.className = 'simple-view-header';
    const titleEl = document.createElement('h1');
    titleEl.textContent = 'Lobby · 2D House View';
    switch3dBtn = document.createElement('button');
    switch3dBtn.type = 'button';
    switch3dBtn.className = 'inspector-back-btn';
    switch3dBtn.textContent = '← Return to 3D House';
    const onBack = () => {
      setOpen(false);
      onToggleMode(false);
    };
    switch3dBtn.addEventListener('click', onBack);
    cleanups.push(() => switch3dBtn?.removeEventListener('click', onBack));
    topBar.append(titleEl, switch3dBtn);

    listRoot = document.createElement('div');
    listRoot.className = 'simple-view-content';

    panel.append(topBar, listRoot);
    root.appendChild(panel);
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    toggleBtn?.remove();
    panel?.remove();
    toggleBtn = null;
    panel = null;
    listRoot = null;
    switch3dBtn = null;
  }

  return { mount, unmount, update, setOpen, setWebglAvailable, isOpen: () => isOpen };
}
