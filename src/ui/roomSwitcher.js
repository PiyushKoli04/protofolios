// @ts-check

/**
 * Room switcher chip bar (`House` overview + each room in the house).
 * Supports both live room renaming and full room layout preset swaps.
 * @param {{
 *   rooms: import('../house/houseLayout.js').HouseRoomConfig[],
 *   onSelectOverview: () => void,
 *   onSelectRoom: (roomId: string) => void,
 * }} opts
 */
export function createRoomSwitcher({ rooms, onSelectOverview, onSelectRoom }) {
  /** @type {HTMLElement | null} */
  let container = null;
  /** @type {HTMLButtonElement | null} */
  let overviewBtn = null;
  /** @type {Map<string, HTMLButtonElement>} */
  const roomBtns = new Map();
  /** @type {Array<() => void>} */
  const cleanups = [];
  /** @type {Array<() => void>} */
  const chipCleanups = [];
  /** @type {string | null} */
  let currentActiveId = null;

  /** @param {import('../house/houseLayout.js').HouseRoomConfig[]} list */
  function buildRoomChips(list) {
    if (!container) return;
    chipCleanups.forEach((fn) => fn());
    chipCleanups.length = 0;
    for (const btn of roomBtns.values()) {
      btn.remove();
    }
    roomBtns.clear();

    for (const room of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'room-chip';
      btn.dataset.target = room.id;
      btn.textContent = room.name;
      btn.classList.toggle('active', room.id === currentActiveId);
      const onRoom = () => onSelectRoom(room.id);
      btn.addEventListener('click', onRoom);
      chipCleanups.push(() => btn.removeEventListener('click', onRoom));
      roomBtns.set(room.id, btn);
      container.appendChild(btn);
    }
  }

  /** @param {HTMLElement} root */
  function mount(root) {
    container = document.createElement('nav');
    container.className = 'room-switcher';
    container.setAttribute('aria-label', 'Rooms');

    overviewBtn = document.createElement('button');
    overviewBtn.type = 'button';
    overviewBtn.className = 'room-chip active';
    overviewBtn.dataset.target = 'overview';
    overviewBtn.textContent = 'House';
    const onOverview = () => onSelectOverview();
    overviewBtn.addEventListener('click', onOverview);
    cleanups.push(() => overviewBtn?.removeEventListener('click', onOverview));
    container.appendChild(overviewBtn);

    buildRoomChips(rooms);
    root.appendChild(container);
  }

  /** @param {string | null} activeRoomId */
  function setActive(activeRoomId) {
    currentActiveId = activeRoomId;
    overviewBtn?.classList.toggle('active', activeRoomId === null);
    for (const [id, btn] of roomBtns.entries()) {
      btn.classList.toggle('active', id === activeRoomId);
    }
  }

  /** @param {import('../house/houseLayout.js').HouseRoomConfig[]} nextRooms */
  function setRooms(nextRooms) {
    const existingIds = Array.from(roomBtns.keys()).join(',');
    const nextIds = nextRooms.map((r) => r.id).join(',');
    if (existingIds !== nextIds) {
      buildRoomChips(nextRooms);
      return;
    }
    for (const room of nextRooms) {
      const btn = roomBtns.get(room.id);
      if (btn) btn.textContent = room.name;
    }
  }

  function unmount() {
    chipCleanups.forEach((fn) => fn());
    chipCleanups.length = 0;
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    roomBtns.clear();
    container?.remove();
    container = null;
    overviewBtn = null;
  }

  return { mount, unmount, setActive, setRooms };
}
