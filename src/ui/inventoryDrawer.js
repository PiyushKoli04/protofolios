// @ts-check

/**
 * Floating left inventory drawer (desktop) and draggable bottom sheet (mobile).
 * @param {{
 *   onSelectItem: (itemId: string) => void,
 *   onDragStartItem: (itemId: string) => void,
 *   onDragEndItem: () => void,
 *   onUploadFiles: (files: File[], itemType: string | undefined, ownershipConfirmed: boolean) => Promise<{ errors: string[] }>,
 * }} opts
 */
export function createInventoryDrawer({
  onSelectItem,
  onDragStartItem,
  onDragEndItem,
  onUploadFiles,
}) {
  /** @type {HTMLElement | null} */
  let drawer = null;
  /** @type {HTMLElement | null} */
  let countPill = null;
  /** @type {HTMLElement | null} */
  let activeHint = null;
  /** @type {HTMLElement | null} */
  let gridEl = null;
  /** @type {HTMLElement | null} */
  let errorBox = null;
  /** @type {HTMLInputElement | null} */
  let ownershipCheck = null;
  /** @type {HTMLSelectElement | null} */
  let uploadTypeSelect = null;
  /** @type {HTMLInputElement | null} */
  let fileInput = null;
  /** @type {'all' | 'uploads' | 'sample'} */
  let filterTab = 'all';
  /** @type {string | null} */
  let lastSelectedId = null;
  /** @type {import('../core/store.js').ShowcaseItem[]} */
  let cachedItems = [];
  /** @type {import('../core/store.js').Placement[]} */
  let cachedPlacements = [];
  /** @type {string | null} */
  let cachedRoomId = null;
  /** @type {Array<() => void>} */
  const cleanups = [];

  /** @param {string[]} errors */
  function renderErrors(errors) {
    if (!errorBox) return;
    if (!errors || errors.length === 0) {
      errorBox.hidden = true;
      errorBox.textContent = '';
      return;
    }
    errorBox.hidden = false;
    errorBox.textContent = errors.join(' ');
  }

  /** @param {FileList | File[] | null} fileList */
  async function handleFiles(fileList) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const itemType = uploadTypeSelect?.value || undefined;
    const confirmed = Boolean(ownershipCheck?.checked);
    renderErrors([]);
    const res = await onUploadFiles(files, itemType, confirmed);
    if (res.errors.length > 0) {
      renderErrors(res.errors);
    }
  }

  function renderGrid() {
    if (!gridEl || !countPill || !activeHint) return;

    const filtered = cachedItems.filter((it) => {
      if (filterTab === 'uploads') return !it.sample;
      if (filterTab === 'sample') return it.sample;
      return true;
    });

    countPill.textContent = `${cachedItems.length}`;
    if (lastSelectedId) {
      const sel = cachedItems.find((it) => it.id === lastSelectedId);
      activeHint.textContent = sel
        ? `Placing "${sel.title}" — tap a glowing green slot in the room`
        : 'Select or drag an item onto a room slot';
    } else {
      activeHint.textContent = 'Select or drag an item onto a glowing green slot';
    }

    const placedInActive = new Set(
      cachedPlacements.filter((p) => p.roomId === cachedRoomId).map((p) => p.itemId)
    );
    const placedAnywhere = new Map();
    for (const p of cachedPlacements) {
      placedAnywhere.set(p.itemId, (placedAnywhere.get(p.itemId) || 0) + 1);
    }

    gridEl.replaceChildren();
    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'inventory-empty';
      empty.textContent =
        filterTab === 'uploads'
          ? 'No uploaded artwork yet. Drop images above to start.'
          : 'No items match this filter.';
      gridEl.appendChild(empty);
      return;
    }

    for (const item of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'inventory-card';
      card.dataset.itemId = item.id;
      const isSelected = lastSelectedId === item.id;
      card.classList.toggle('is-selected', isSelected);
      card.classList.toggle('is-pending', item.status === 'pending');

      const canDrag = item.status !== 'pending';
      card.draggable = canDrag;

      const thumb = document.createElement('div');
      thumb.className = 'inventory-thumb';
      if (item.status === 'pending') {
        const shimmer = document.createElement('div');
        shimmer.className = 'thumb-shimmer';
        thumb.appendChild(shimmer);
      } else if (item.media?.thumbUrl || item.media?.url) {
        const img = document.createElement('img');
        img.src = item.media.thumbUrl || item.media.url || '';
        img.alt = item.title;
        img.loading = 'lazy';
        thumb.appendChild(img);
      } else {
        const icon = document.createElement('span');
        icon.className = 'thumb-fallback';
        icon.textContent = item.type.slice(0, 3).toUpperCase();
        thumb.appendChild(icon);
      }

      const body = document.createElement('div');
      body.className = 'inventory-card-body';

      const title = document.createElement('span');
      title.className = 'inventory-card-title';
      title.textContent = item.title;

      const metaRow = document.createElement('div');
      metaRow.className = 'inventory-card-meta';

      const typeBadge = document.createElement('span');
      typeBadge.className = 'inv-badge';
      typeBadge.textContent = item.type;
      metaRow.appendChild(typeBadge);

      if (item.status === 'pending') {
        const pBadge = document.createElement('span');
        pBadge.className = 'inv-badge pending';
        pBadge.textContent = 'Processing';
        metaRow.appendChild(pBadge);
      } else if (placedInActive.has(item.id)) {
        const plBadge = document.createElement('span');
        plBadge.className = 'inv-badge placed';
        plBadge.textContent = 'In room';
        metaRow.appendChild(plBadge);
      } else if (item.sample) {
        const sBadge = document.createElement('span');
        sBadge.className = 'inv-badge sample';
        sBadge.textContent = 'Sample';
        metaRow.appendChild(sBadge);
      } else if (placedAnywhere.has(item.id)) {
        const elsewhereBadge = document.createElement('span');
        elsewhereBadge.className = 'inv-badge';
        elsewhereBadge.textContent = 'Placed';
        metaRow.appendChild(elsewhereBadge);
      }

      body.append(title, metaRow);
      card.append(thumb, body);

      card.addEventListener('click', () => {
        if (item.status === 'pending') return;
        onSelectItem(item.id);
      });

      card.addEventListener('dragstart', (e) => {
        if (!canDrag) {
          e.preventDefault();
          return;
        }
        if (e.dataTransfer) {
          e.dataTransfer.setData('text/plain', item.id);
          e.dataTransfer.effectAllowed = 'copy';
        }
        onDragStartItem(item.id);
      });

      card.addEventListener('dragend', () => {
        onDragEndItem();
      });

      gridEl.appendChild(card);
    }
  }

  /** @param {HTMLElement} root */
  function mount(root) {
    drawer = document.createElement('aside');
    drawer.id = 'inventory-drawer';
    drawer.className = 'inventory-drawer';
    drawer.setAttribute('aria-label', 'Showcase Inventory');
    drawer.hidden = true;

    // Mobile sheet drag handle
    const dragHandle = document.createElement('div');
    dragHandle.className = 'drawer-drag-handle';
    dragHandle.setAttribute('aria-label', 'Drag sheet height');
    let sheetHeightVh = 44;
    let draggingSheet = false;
    let startY = 0;
    let startHeight = sheetHeightVh;

    const onHandleDown = (/** @type {PointerEvent} */ e) => {
      draggingSheet = true;
      startY = e.clientY;
      startHeight = sheetHeightVh;
      dragHandle.setPointerCapture?.(e.pointerId);
    };
    const onHandleMove = (/** @type {PointerEvent} */ e) => {
      if (!draggingSheet || !drawer || window.innerWidth > 640) return;
      const dyVh = ((startY - e.clientY) / Math.max(320, window.innerHeight)) * 100;
      sheetHeightVh = Math.max(22, Math.min(80, Math.round(startHeight + dyVh)));
      drawer.style.height = `${sheetHeightVh}vh`;
    };
    const onHandleUp = () => {
      if (!draggingSheet || !drawer) return;
      draggingSheet = false;
      // Snap softly to peek (24vh), mid (48vh), or full (78vh)
      if (sheetHeightVh < 34) sheetHeightVh = 24;
      else if (sheetHeightVh < 62) sheetHeightVh = 48;
      else sheetHeightVh = 78;
      if (window.innerWidth <= 640) {
        drawer.style.height = `${sheetHeightVh}vh`;
      }
    };
    dragHandle.addEventListener('pointerdown', onHandleDown);
    dragHandle.addEventListener('pointermove', onHandleMove);
    dragHandle.addEventListener('pointerup', onHandleUp);
    dragHandle.addEventListener('pointercancel', onHandleUp);
    cleanups.push(() => {
      dragHandle.removeEventListener('pointerdown', onHandleDown);
      dragHandle.removeEventListener('pointermove', onHandleMove);
      dragHandle.removeEventListener('pointerup', onHandleUp);
      dragHandle.removeEventListener('pointercancel', onHandleUp);
    });

    const header = document.createElement('div');
    header.className = 'drawer-header';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'drawer-title-wrap';
    const h2 = document.createElement('h2');
    h2.textContent = 'Inventory';
    countPill = document.createElement('span');
    countPill.className = 'drawer-count';
    countPill.textContent = '0';
    titleWrap.append(h2, countPill);
    header.appendChild(titleWrap);

    activeHint = document.createElement('p');
    activeHint.className = 'drawer-hint';
    activeHint.textContent = 'Select or drag an item onto a glowing green slot';

    // Upload Dropzone
    const uploadBox = document.createElement('div');
    uploadBox.className = 'upload-dropzone';

    const uploadControlsRow = document.createElement('div');
    uploadControlsRow.className = 'upload-row';

    uploadTypeSelect = document.createElement('select');
    uploadTypeSelect.className = 'upload-type-select';
    uploadTypeSelect.setAttribute('aria-label', 'Upload item type');
    for (const [val, label] of [
      ['', 'Auto (by file)'],
      ['Frame', 'Wall Frame'],
      ['Canvas', 'Easel Canvas'],
      ['Certificate', 'Certificate'],
      ['Resume', 'PDF / Resume'],
      ['Turntable', '3D Model (.glb)'],
      ['Screen', 'Video / Screen'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      uploadTypeSelect.appendChild(opt);
    }

    const pickBtn = document.createElement('button');
    pickBtn.type = 'button';
    pickBtn.className = 'upload-pick-btn';
    pickBtn.textContent = '+ Upload Media';

    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept =
      '.png,.jpg,.jpeg,.webp,.pdf,.glb,.mp4,.webm,image/png,image/jpeg,image/webp,application/pdf,model/gltf-binary,video/mp4,video/webm';
    fileInput.multiple = true;
    fileInput.hidden = true;

    const onPickClick = () => fileInput?.click();
    const onInputChange = () => {
      if (fileInput?.files) {
        void handleFiles(fileInput.files);
        fileInput.value = '';
      }
    };
    pickBtn.addEventListener('click', onPickClick);
    fileInput.addEventListener('change', onInputChange);
    cleanups.push(() => {
      pickBtn.removeEventListener('click', onPickClick);
      fileInput?.removeEventListener('change', onInputChange);
    });
    uploadControlsRow.append(uploadTypeSelect, pickBtn, fileInput);

    const dropHint = document.createElement('p');
    dropHint.className = 'upload-drop-hint';
    dropHint.textContent = 'PNG, JPEG, WebP, PDF, GLB, MP4, WebM (<= 15 MB)';

    const ownLabel = document.createElement('label');
    ownLabel.className = 'upload-ownership';
    ownershipCheck = document.createElement('input');
    ownershipCheck.type = 'checkbox';
    ownershipCheck.checked = false;
    const ownText = document.createElement('span');
    ownText.textContent = 'I own this artwork or have permission to display it';
    ownLabel.append(ownershipCheck, ownText);

    errorBox = document.createElement('div');
    errorBox.className = 'upload-errors';
    errorBox.hidden = true;

    const onDragOver = (/** @type {DragEvent} */ e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        uploadBox.classList.add('is-dragover');
      }
    };
    const onDragLeave = () => uploadBox.classList.remove('is-dragover');
    const onDrop = (/** @type {DragEvent} */ e) => {
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
        uploadBox.classList.remove('is-dragover');
        void handleFiles(e.dataTransfer.files);
      }
    };
    uploadBox.addEventListener('dragover', onDragOver);
    uploadBox.addEventListener('dragleave', onDragLeave);
    uploadBox.addEventListener('drop', onDrop);
    cleanups.push(() => {
      uploadBox.removeEventListener('dragover', onDragOver);
      uploadBox.removeEventListener('dragleave', onDragLeave);
      uploadBox.removeEventListener('drop', onDrop);
    });

    uploadBox.append(uploadControlsRow, dropHint, ownLabel, errorBox);

    // Filter tabs
    const tabs = document.createElement('div');
    tabs.className = 'drawer-tabs';
    /** @type {Array<{ id: 'all' | 'uploads' | 'sample', label: string }>} */
    const tabDefs = [
      { id: 'all', label: 'All' },
      { id: 'uploads', label: 'Uploads' },
      { id: 'sample', label: 'Samples' },
    ];
    /** @type {HTMLButtonElement[]} */
    const tabBtns = [];
    for (const t of tabDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'drawer-tab';
      btn.classList.toggle('active', t.id === filterTab);
      btn.textContent = t.label;
      const onTab = () => {
        filterTab = t.id;
        tabBtns.forEach((b, idx) => b.classList.toggle('active', tabDefs[idx].id === filterTab));
        renderGrid();
      };
      btn.addEventListener('click', onTab);
      cleanups.push(() => btn.removeEventListener('click', onTab));
      tabBtns.push(btn);
      tabs.appendChild(btn);
    }

    gridEl = document.createElement('div');
    gridEl.className = 'inventory-grid';

    drawer.append(dragHandle, header, activeHint, uploadBox, tabs, gridEl);
    root.appendChild(drawer);
  }

  /**
   * Refreshes drawer state and card list.
   * @param {{
   *   editMode: boolean,
   *   items: Record<string, import('../core/store.js').ShowcaseItem>,
   *   placements: import('../core/store.js').Placement[],
   *   activeRoomId: string | null,
   *   selectedItemId: string | null,
   * }} state
   */
  function update({ editMode, items, placements, activeRoomId, selectedItemId }) {
    if (!drawer) return;
    drawer.hidden = !editMode;
    drawer.classList.toggle('is-open', editMode);
    if (!editMode) {
      drawer.style.height = '';
      return;
    }

    cachedItems = Object.values(items).sort((a, b) => {
      if (a.sample !== b.sample) return a.sample ? 1 : -1;
      return a.title.localeCompare(b.title);
    });
    cachedPlacements = placements;
    cachedRoomId = activeRoomId;
    lastSelectedId = selectedItemId;
    renderGrid();
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    drawer?.remove();
    drawer = null;
    countPill = null;
    activeHint = null;
    gridEl = null;
    errorBox = null;
    ownershipCheck = null;
    uploadTypeSelect = null;
    fileInput = null;
  }

  return { mount, unmount, update };
}
