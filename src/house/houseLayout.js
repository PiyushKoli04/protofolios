// @ts-check

export const ROOM_PITCH = 5.26;
export const MAX_ROOMS_PER_HOUSE = 6;

/**
 * @typedef {object} HouseRoomConfig
 * @property {string} id
 * @property {string} templateId
 * @property {string} name
 * @property {{ col: number, row: number }} gridPos
 * @property {string} [mood]
 * @property {boolean} [hasDoorOnLeft]
 * @property {boolean} [hasDoorOnBack]
 * @property {string} [paletteVariant]
 *
 * @typedef {object} HouseDoorSpec
 * @property {string} id
 * @property {string} roomAId
 * @property {string} roomBId
 * @property {'x' | 'z'} axis
 * @property {[number, number, number]} worldPosition
 * @property {number} rotationY
 */

/**
 * Converts a grid coordinate `{ col, row }` into world-space `[x, y, z]`.
 * @param {{ col: number, row: number }} gridPos
 * @returns {[number, number, number]}
 */
export function getRoomWorldPosition(gridPos) {
  return [gridPos.col * ROOM_PITCH, 0, gridPos.row * ROOM_PITCH];
}

/**
 * Computes hallway doorway specs between orthogonally adjacent rooms.
 * @param {HouseRoomConfig[]} rooms
 * @returns {HouseDoorSpec[]}
 */
export function computeHouseDoors(rooms) {
  /** @type {HouseDoorSpec[]} */
  const doors = [];

  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i];
      const b = rooms[j];
      const dc = b.gridPos.col - a.gridPos.col;
      const dr = b.gridPos.row - a.gridPos.row;

      if (Math.abs(dc) + Math.abs(dr) !== 1) continue;

      if (Math.abs(dc) === 1) {
        const rightRoom = dc > 0 ? b : a;
        const leftRoom = dc > 0 ? a : b;
        const [rx, , rz] = getRoomWorldPosition(rightRoom.gridPos);
        doors.push({
          id: `${leftRoom.id}__${rightRoom.id}`,
          roomAId: leftRoom.id,
          roomBId: rightRoom.id,
          axis: 'x',
          // Door sits on the shared partition wall (rightRoom's left wall at local X = -2.61, Z = 1.88)
          worldPosition: [rx - 2.61, 0, rz + 1.88],
          rotationY: Math.PI * 0.5,
        });
      } else {
        const frontRoom = dr > 0 ? b : a;
        const backRoom = dr > 0 ? a : b;
        const [fx, , fz] = getRoomWorldPosition(frontRoom.gridPos);
        doors.push({
          id: `${backRoom.id}__${frontRoom.id}`,
          roomAId: backRoom.id,
          roomBId: frontRoom.id,
          axis: 'z',
          worldPosition: [fx + 1.88, 0, fz - 2.61],
          rotationY: 0,
        });
      }
    }
  }

  return doors;
}

/**
 * Computes the isometric house-overview camera pose and center for a list of rooms.
 * @param {HouseRoomConfig[]} rooms
 * @param {boolean} [isMobile]
 */
export function computeHouseOverviewPose(rooms, isMobile = false) {
  if (!rooms || rooms.length === 0) {
    return {
      center: /** @type {[number, number, number]} */ ([0, 0.8, 0]),
      halfExtent: 6,
      cameraPose: {
        pos: /** @type {[number, number, number]} */ ([9, 7.5, 9]),
        target: /** @type {[number, number, number]} */ ([0, 0.8, 0]),
      },
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const room of rooms) {
    const [wx, , wz] = getRoomWorldPosition(room.gridPos);
    minX = Math.min(minX, wx - 2.72);
    maxX = Math.max(maxX, wx + 2.54);
    minZ = Math.min(minZ, wz - 2.72);
    maxZ = Math.max(maxZ, wz + 2.54);
  }

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const span = Math.max(maxX - minX, maxZ - minZ);
  const mobileScale = isMobile ? 1.55 : 1.0;
  const dist = (span * 0.96 + 3.2) * mobileScale;

  return {
    center: /** @type {[number, number, number]} */ ([cx, 0.65, cz]),
    halfExtent: Math.max(5.5, span * 0.72),
    cameraPose: {
      pos: /** @type {[number, number, number]} */ ([cx + dist, dist * 0.84, cz + dist]),
      target: /** @type {[number, number, number]} */ ([cx, 0.65, cz]),
    },
  };
}

/**
 * Returns adjacent room ID when stepping through rooms (-1 or +1).
 * @param {HouseRoomConfig[]} rooms
 * @param {string} currentRoomId
 * @param {number} delta
 * @returns {string | null}
 */
export function getSteppedRoomId(rooms, currentRoomId, delta) {
  if (rooms.length <= 1) return null;
  const idx = rooms.findIndex((r) => r.id === currentRoomId);
  if (idx === -1) return rooms[0].id;
  const nextIdx = (idx + delta + rooms.length) % rooms.length;
  return rooms[nextIdx].id;
}

/**
 * Automatically populates `hasDoorOnLeft` and `hasDoorOnBack` flags based on grid neighbors,
 * and clamps the house layout to `MAX_ROOMS_PER_HOUSE` (6) rooms.
 * @param {HouseRoomConfig[]} rooms
 * @returns {HouseRoomConfig[]}
 */
export function assignAdjacentDoors(rooms) {
  const capped = rooms.slice(0, MAX_ROOMS_PER_HOUSE);
  return capped.map((room) => {
    const hasLeft = capped.some(
      (other) =>
        other.gridPos.row === room.gridPos.row && other.gridPos.col === room.gridPos.col - 1
    );
    const hasBack = capped.some(
      (other) =>
        other.gridPos.col === room.gridPos.col && other.gridPos.row === room.gridPos.row - 1
    );
    return {
      ...room,
      hasDoorOnLeft: hasLeft,
      hasDoorOnBack: hasBack,
    };
  });
}

/**
 * Finds the next available `{ col, row }` slot on a `3x2` grid, prioritizing cells
 * orthogonally adjacent to existing rooms.
 * @param {HouseRoomConfig[]} rooms
 * @returns {{ col: number, row: number } | null}
 */
export function findNextFreeGridPos(rooms) {
  if (rooms.length >= MAX_ROOMS_PER_HOUSE) return null;
  const occupied = new Set(rooms.map((r) => `${r.gridPos.col},${r.gridPos.row}`));
  /** @type {Array<{ col: number, row: number }>} */
  const candidates = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      if (!occupied.has(`${col},${row}`)) {
        candidates.push({ col, row });
      }
    }
  }
  const adjacent = candidates.find((c) =>
    rooms.some((r) => Math.abs(r.gridPos.col - c.col) + Math.abs(r.gridPos.row - c.row) === 1)
  );
  return adjacent || candidates[0] || null;
}

/**
 * Default Phase 3 house layout: Lounge hub + Gamer Den + Artist Studio connected via hallway doors.
 * @returns {HouseRoomConfig[]}
 */
export function createDefaultHouseLayout() {
  return [
    {
      id: 'lounge',
      templateId: 'lounge',
      name: 'Lounge',
      gridPos: { col: 0, row: 0 },
      mood: 'golden',
      hasDoorOnLeft: false,
    },
    {
      id: 'gamer-den',
      templateId: 'gamerDen',
      name: 'Gamer Den',
      gridPos: { col: 1, row: 0 },
      mood: 'sunset',
      hasDoorOnLeft: true,
    },
    {
      id: 'artist-studio',
      templateId: 'artistStudio',
      name: 'Artist Studio',
      gridPos: { col: 0, row: 1 },
      mood: 'golden',
      hasDoorOnBack: true,
    },
  ];
}
