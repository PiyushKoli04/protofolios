// @ts-check
import { ROOM_PALETTE_VARIANTS } from '../editor/editorController.js';

/**
 * Top editor controls bar + Edit House / Preview toggle pill.
 * @param {{
 *   onToggleEditMode: () => void,
 *   onUndo: () => void,
 *   onRedo: () => void,
 *   onResetRoom: (roomId: string) => void,
 *   onRenameRoom: (roomId: string, name: string) => void,
 *   onPaletteChange: (roomId: string, paletteVariant: string) => void,
 *   onAddRoom?: (templateId: string) => void,
 *   onRemoveRoom?: (roomId: string) => void,
 * }} opts
 */
export function createEditorToolbar({
  onToggleEditMode,
  onUndo,
  onRedo,
  onResetRoom,
  onRenameRoom,
  onPaletteChange,
  onAddRoom,
  onRemoveRoom,
}) {
  /** @type {HTMLButtonElement | null} */
  let toggleBtn = null;
  /** @type {HTMLElement | null} */
  let bar = null;
  /** @type {HTMLButtonElement | null} */
  let undoBtn = null;
  /** @type {HTMLButtonElement | null} */
  let redoBtn = null;
  /** @type {HTMLInputElement | null} */
  let renameInput = null;
  /** @type {HTMLSelectElement | null} */
  let paletteSelect = null;
  /** @type {HTMLButtonElement | null} */
  let resetBtn = null;
  /** @type {HTMLButtonElement | null} */
  let removeRoomBtn = null;
  /** @type {HTMLSelectElement | null} */
  let addRoomSelect = null;
  /** @type {HTMLButtonElement | null} */
  let addRoomBtn = null;
  /** @type {HTMLElement | null} */
  let roomControlsGroup = null;
  /** @type {HTMLElement | null} */
  let overviewHint = null;
  /** @type {HTMLElement | null} */
  let autosavePill = null;
  /** @type {string | null} */
  let currentRoomId = null;
  /** @type {Array<() => void>} */
  const cleanups = [];

  /** @param {HTMLElement} root */
  function mount(root) {
    toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'edit-toggle-btn';
    toggleBtn.textContent = 'Edit House';
    const onToggle = () => onToggleEditMode();
    toggleBtn.addEventListener('click', onToggle);
    cleanups.push(() => toggleBtn?.removeEventListener('click', onToggle));
    root.appendChild(toggleBtn);

    bar = document.createElement('div');
    bar.className = 'editor-toolbar';
    bar.setAttribute('aria-label', 'House Editor Toolbar');
    bar.hidden = true;

    undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'editor-btn';
    undoBtn.textContent = '↶ Undo';
    undoBtn.title = 'Undo (Ctrl+Z)';
    const handleUndo = () => onUndo();
    undoBtn.addEventListener('click', handleUndo);
    cleanups.push(() => undoBtn?.removeEventListener('click', handleUndo));

    redoBtn = document.createElement('button');
    redoBtn.type = 'button';
    redoBtn.className = 'editor-btn';
    redoBtn.textContent = '↷ Redo';
    redoBtn.title = 'Redo (Ctrl+Shift+Z)';
    const handleRedo = () => onRedo();
    redoBtn.addEventListener('click', handleRedo);
    cleanups.push(() => redoBtn?.removeEventListener('click', handleRedo));

    roomControlsGroup = document.createElement('div');
    roomControlsGroup.className = 'editor-room-controls';

    const renameLabel = document.createElement('label');
    renameLabel.className = 'editor-field';
    renameLabel.textContent = 'Room';
    renameInput = document.createElement('input');
    renameInput.type = 'text';
    renameInput.maxLength = 32;
    renameInput.className = 'editor-input';
    renameInput.placeholder = 'Room name';
    const commitRename = () => {
      if (currentRoomId && renameInput) {
        onRenameRoom(currentRoomId, renameInput.value);
      }
    };
    const onRenameKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Enter') {
        commitRename();
        renameInput?.blur();
      }
    };
    renameInput.addEventListener('change', commitRename);
    renameInput.addEventListener('keydown', onRenameKey);
    cleanups.push(() => {
      renameInput?.removeEventListener('change', commitRename);
      renameInput?.removeEventListener('keydown', onRenameKey);
    });
    renameLabel.appendChild(renameInput);

    const paletteLabel = document.createElement('label');
    paletteLabel.className = 'editor-field';
    paletteLabel.textContent = 'Palette';
    paletteSelect = document.createElement('select');
    paletteSelect.className = 'editor-select';
    const handlePalette = () => {
      if (currentRoomId && paletteSelect) {
        onPaletteChange(currentRoomId, paletteSelect.value);
      }
    };
    paletteSelect.addEventListener('change', handlePalette);
    cleanups.push(() => paletteSelect?.removeEventListener('change', handlePalette));
    paletteLabel.appendChild(paletteSelect);

    resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'editor-btn subtle';
    resetBtn.textContent = 'Reset room';
    const handleReset = () => {
      if (currentRoomId) {
        onResetRoom(currentRoomId);
      }
    };
    resetBtn.addEventListener('click', handleReset);
    cleanups.push(() => resetBtn?.removeEventListener('click', handleReset));

    removeRoomBtn = document.createElement('button');
    removeRoomBtn.type = 'button';
    removeRoomBtn.className = 'editor-btn subtle';
    removeRoomBtn.textContent = 'Remove';
    removeRoomBtn.title = 'Remove active room from house';
    const handleRemoveRoom = () => {
      if (currentRoomId) {
        onRemoveRoom?.(currentRoomId);
      }
    };
    removeRoomBtn.addEventListener('click', handleRemoveRoom);
    cleanups.push(() => removeRoomBtn?.removeEventListener('click', handleRemoveRoom));

    roomControlsGroup.append(renameLabel, paletteLabel, resetBtn, removeRoomBtn);

    const addGroup = document.createElement('div');
    addGroup.className = 'editor-room-controls';
    addRoomSelect = document.createElement('select');
    addRoomSelect.className = 'editor-select';
    addRoomSelect.setAttribute('aria-label', 'New room template');
    for (const [val, label] of [
      ['lounge', 'Lounge'],
      ['devDen', 'Developer Den'],
      ['gamerDen', 'Gamer Den'],
      ['artistStudio', 'Artist Studio'],
      ['certificateHall', 'Trophy Hall'],
      ['garage', 'Garage'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      addRoomSelect.appendChild(opt);
    }
    addRoomBtn = document.createElement('button');
    addRoomBtn.type = 'button';
    addRoomBtn.className = 'editor-btn';
    addRoomBtn.textContent = '+ Room';
    const handleAddRoom = () => {
      if (addRoomSelect) {
        onAddRoom?.(addRoomSelect.value);
      }
    };
    addRoomBtn.addEventListener('click', handleAddRoom);
    cleanups.push(() => addRoomBtn?.removeEventListener('click', handleAddRoom));
    addGroup.append(addRoomSelect, addRoomBtn);

    overviewHint = document.createElement('span');
    overviewHint.className = 'editor-overview-hint';
    overviewHint.textContent = 'Click a room to customize its palette and slots';
    overviewHint.hidden = true;

    autosavePill = document.createElement('span');
    autosavePill.className = 'autosave-pill';
    autosavePill.textContent = 'Draft ready';

    bar.append(undoBtn, redoBtn, roomControlsGroup, addGroup, overviewHint, autosavePill);
    root.appendChild(bar);
  }

  /**
   * Synchronizes toolbar visibility and room controls with current state.
   * @param {{
   *   editMode: boolean,
   *   canUndo: boolean,
   *   canRedo: boolean,
   *   roomCount?: number,
   *   activeRoom: import('../house/houseLayout.js').HouseRoomConfig | null,
   * }} info
   */
  function update({ editMode, canUndo, canRedo, roomCount = 1, activeRoom }) {
    if (!bar || !toggleBtn) return;
    toggleBtn.textContent = editMode ? 'Preview' : 'Edit House';
    toggleBtn.classList.toggle('active', editMode);
    bar.hidden = !editMode;

    if (undoBtn) undoBtn.disabled = !canUndo;
    if (redoBtn) redoBtn.disabled = !canRedo;
    if (addRoomBtn) addRoomBtn.disabled = roomCount >= 6;
    if (addRoomSelect) addRoomSelect.disabled = roomCount >= 6;
    if (removeRoomBtn) removeRoomBtn.disabled = roomCount <= 1;

    currentRoomId = activeRoom ? activeRoom.id : null;
    if (roomControlsGroup && overviewHint) {
      roomControlsGroup.hidden = !activeRoom;
      overviewHint.hidden = Boolean(activeRoom);
    }

    if (activeRoom && renameInput && paletteSelect) {
      if (document.activeElement !== renameInput) {
        renameInput.value = activeRoom.name;
      }

      const variants = ROOM_PALETTE_VARIANTS[activeRoom.templateId] || [];
      const existingOpts = Array.from(paletteSelect.options).map((o) => o.value);
      const nextOpts = variants.map((v) => v.id);
      if (existingOpts.join(',') !== nextOpts.join(',')) {
        paletteSelect.replaceChildren();
        for (const v of variants) {
          const opt = document.createElement('option');
          opt.value = v.id;
          opt.textContent = v.label;
          paletteSelect.appendChild(opt);
        }
      }
      if (variants.length > 0) {
        paletteSelect.value = activeRoom.paletteVariant || variants[0].id;
      }
      paletteSelect.disabled = variants.length === 0;
    }
  }

  /**
   * Updates the autosave status pill cleanly.
   * @param {'saving' | 'saved' | 'error'} status
   * @param {string} [detail]
   */
  function setAutosaveStatus(status, detail) {
    if (!autosavePill) return;
    autosavePill.classList.remove('is-saving', 'is-error');
    if (status === 'saving') {
      autosavePill.textContent = 'Saving...';
      autosavePill.classList.add('is-saving');
    } else if (status === 'error') {
      autosavePill.textContent = detail || 'Save failed';
      autosavePill.classList.add('is-error');
    } else {
      autosavePill.textContent = 'Saved';
    }
  }

  /** @param {boolean} hidden */
  function setHidden(hidden) {
    if (toggleBtn) toggleBtn.hidden = hidden;
    if (hidden && bar) bar.hidden = true;
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    toggleBtn?.remove();
    bar?.remove();
    toggleBtn = null;
    bar = null;
    undoBtn = null;
    redoBtn = null;
    renameInput = null;
    paletteSelect = null;
    resetBtn = null;
    removeRoomBtn = null;
    addRoomSelect = null;
    addRoomBtn = null;
    roomControlsGroup = null;
    overviewHint = null;
    autosavePill = null;
  }

  return { mount, unmount, update, setAutosaveStatus, setHidden };
}
