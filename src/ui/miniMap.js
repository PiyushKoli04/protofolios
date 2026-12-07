// @ts-check

/**
 * Interactive 2D architectural grid mini-map showing rooms and hallway doors.
 * @param {{
 *   rooms: import('../house/houseLayout.js').HouseRoomConfig[],
 *   doors: import('../house/houseLayout.js').HouseDoorSpec[],
 *   onSelectOverview: () => void,
 *   onSelectRoom: (roomId: string) => void,
 * }} opts
 */
export function createMiniMap({ rooms, doors, onSelectOverview, onSelectRoom }) {
  /** @type {HTMLElement | null} */
  let container = null;
  /** @type {HTMLElement | null} */
  let gridEl = null;
  /** @type {Map<string, HTMLButtonElement>} */
  const cellBtns = new Map();
  /** @type {Array<() => void>} */
  const cleanups = [];
  /** @type {Array<() => void>} */
  const cellCleanups = [];
  /** @type {string | null} */
  let currentActiveId = null;

  /**
   * @param {import('../house/houseLayout.js').HouseRoomConfig[]} roomList
   * @param {import('../house/houseLayout.js').HouseDoorSpec[]} doorList
   */
  function buildGrid(roomList, doorList) {
    if (!gridEl) return;
    cellCleanups.forEach((fn) => fn());
    cellCleanups.length = 0;
    cellBtns.clear();
    gridEl.replaceChildren();

    const maxCol = Math.max(...roomList.map((r) => r.gridPos.col), 0) + 1;
    const maxRow = Math.max(...roomList.map((r) => r.gridPos.row), 0) + 1;

    gridEl.style.gridTemplateColumns = `repeat(${maxCol}, minmax(44px, 1fr))`;
    gridEl.style.gridTemplateRows = `repeat(${maxRow}, 38px)`;

    for (const room of roomList) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'mini-map-cell';
      cell.style.gridColumn = String(room.gridPos.col + 1);
      cell.style.gridRow = String(room.gridPos.row + 1);
      cell.title = `Enter ${room.name}`;
      cell.textContent = room.name.split(' ')[0];
      cell.classList.toggle('active', room.id === currentActiveId);

      const hasRightDoor = doorList.some((d) => d.axis === 'x' && d.roomAId === room.id);
      if (hasRightDoor) cell.classList.add('has-door-right');
      const hasBottomDoor = doorList.some((d) => d.axis === 'z' && d.roomAId === room.id);
      if (hasBottomDoor) cell.classList.add('has-door-bottom');

      const onClick = () => onSelectRoom(room.id);
      cell.addEventListener('click', onClick);
      cellCleanups.push(() => cell.removeEventListener('click', onClick));
      cellBtns.set(room.id, cell);
      gridEl.appendChild(cell);
    }
  }

  /** @param {HTMLElement} root */
  function mount(root) {
    container = document.createElement('aside');
    container.className = 'mini-map';
    container.setAttribute('aria-label', 'House Floor Mini-Map');

    const header = document.createElement('button');
    header.type = 'button';
    header.className = 'mini-map-title';
    header.textContent = 'Floor Plan';
    const onHeader = () => onSelectOverview();
    header.addEventListener('click', onHeader);
    cleanups.push(() => header.removeEventListener('click', onHeader));

    gridEl = document.createElement('div');
    gridEl.className = 'mini-map-grid';
    buildGrid(rooms, doors);

    container.append(header, gridEl);
    root.appendChild(container);
  }

  /** @param {string | null} activeRoomId */
  function setActiveRoom(activeRoomId) {
    currentActiveId = activeRoomId;
    for (const [id, btn] of cellBtns.entries()) {
      btn.classList.toggle('active', id === activeRoomId);
    }
  }

  /** @param {import('../house/houseLayout.js').HouseRoomConfig[]} nextRooms */
  function setRooms(nextRooms) {
    for (const room of nextRooms) {
      const cell = cellBtns.get(room.id);
      if (cell) {
        cell.title = `Enter ${room.name}`;
        cell.textContent = room.name.split(' ')[0];
      }
    }
  }

  /**
   * Rebuilds the grid when room count, coordinates, or hallway doors change.
   * @param {import('../house/houseLayout.js').HouseRoomConfig[]} nextRooms
   * @param {import('../house/houseLayout.js').HouseDoorSpec[]} nextDoors
   */
  function setLayout(nextRooms, nextDoors) {
    buildGrid(nextRooms, nextDoors);
  }

  function unmount() {
    cellCleanups.forEach((fn) => fn());
    cellCleanups.length = 0;
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    cellBtns.clear();
    container?.remove();
    container = null;
    gridEl = null;
  }

  return { mount, unmount, setActiveRoom, setRooms, setLayout };
}
