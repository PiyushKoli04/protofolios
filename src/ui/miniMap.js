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
  /** @type {Map<string, HTMLButtonElement>} */
  const cellBtns = new Map();
  /** @type {Array<() => void>} */
  const cleanups = [];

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

    const maxCol = Math.max(...rooms.map((r) => r.gridPos.col), 0) + 1;
    const maxRow = Math.max(...rooms.map((r) => r.gridPos.row), 0) + 1;

    const grid = document.createElement('div');
    grid.className = 'mini-map-grid';
    grid.style.gridTemplateColumns = `repeat(${maxCol}, minmax(44px, 1fr))`;
    grid.style.gridTemplateRows = `repeat(${maxRow}, 38px)`;

    for (const room of rooms) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'mini-map-cell';
      cell.style.gridColumn = String(room.gridPos.col + 1);
      cell.style.gridRow = String(room.gridPos.row + 1);
      cell.title = `Enter ${room.name}`;
      cell.textContent = room.name.split(' ')[0];

      // Mark right/bottom door connectors visually
      const hasRightDoor = doors.some((d) => d.axis === 'x' && d.roomAId === room.id);
      if (hasRightDoor) {
        cell.classList.add('has-door-right');
      }
      const hasBottomDoor = doors.some((d) => d.axis === 'z' && d.roomAId === room.id);
      if (hasBottomDoor) {
        cell.classList.add('has-door-bottom');
      }

      const onClick = () => onSelectRoom(room.id);
      cell.addEventListener('click', onClick);
      cleanups.push(() => cell.removeEventListener('click', onClick));
      cellBtns.set(room.id, cell);
      grid.appendChild(cell);
    }

    container.append(header, grid);
    root.appendChild(container);
  }

  /** @param {string | null} activeRoomId */
  function setActiveRoom(activeRoomId) {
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

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    cellBtns.clear();
    container?.remove();
    container = null;
  }

  return { mount, unmount, setActiveRoom, setRooms };
}
