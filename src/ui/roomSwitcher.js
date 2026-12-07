// @ts-check

/**
 * Room switcher chip bar (`House` overview + each room in the house).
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

    for (const room of rooms) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'room-chip';
      btn.dataset.target = room.id;
      btn.textContent = room.name;
      const onRoom = () => onSelectRoom(room.id);
      btn.addEventListener('click', onRoom);
      cleanups.push(() => btn.removeEventListener('click', onRoom));
      roomBtns.set(room.id, btn);
      container.appendChild(btn);
    }

    root.appendChild(container);
  }

  /** @param {string | null} activeRoomId */
  function setActive(activeRoomId) {
    overviewBtn?.classList.toggle('active', activeRoomId === null);
    for (const [id, btn] of roomBtns.entries()) {
      btn.classList.toggle('active', id === activeRoomId);
    }
  }

  /** @param {import('../house/houseLayout.js').HouseRoomConfig[]} nextRooms */
  function setRooms(nextRooms) {
    for (const room of nextRooms) {
      const btn = roomBtns.get(room.id);
      if (btn) btn.textContent = room.name;
    }
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    roomBtns.clear();
    container?.remove();
    container = null;
    overviewBtn = null;
  }

  return { mount, unmount, setActive, setRooms };
}
