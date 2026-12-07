// @ts-check
import * as THREE from 'three';
import { createSlotSystem } from '../showcase/slotSystem.js';
import {
  computeHouseDoors,
  computeHouseOverviewPose,
  getRoomWorldPosition,
} from './houseLayout.js';
import { createHouseOverviewLayer } from './houseOverview.js';

/**
 * @typedef {() => Promise<{ default?: any, meta: any, slots: any, moods: string[], build: any }>} TemplateLoader
 */

const DEFAULT_LOADERS = /** @type {Record<string, TemplateLoader>} */ ({
  lounge: () => import('../rooms/lounge/index.js'),
  placeholder: () => import('../rooms/placeholder/index.js'),
  gamerDen: () => import('../rooms/gamerDen/index.js'),
  artistStudio: () => import('../rooms/artistStudio/index.js'),
});

/**
 * Coordinates lazy-loading, single-active-room quality enforcement, slot mounting, and eviction.
 * @param {{
 *   scene: THREE.Scene,
 *   atmosphere: ReturnType<import('../engine/atmosphere.js').createHouseAtmosphere>,
 *   rooms: import('./houseLayout.js').HouseRoomConfig[],
 *   loaders?: Record<string, TemplateLoader>,
 *   evictDelayMs?: number,
 * }} opts
 */
export function createRoomManager({
  scene,
  atmosphere,
  rooms,
  loaders = DEFAULT_LOADERS,
  evictDelayMs = 30000,
}) {
  const houseGroup = new THREE.Group();
  houseGroup.name = 'lobby-house';
  scene.add(houseGroup);

  const doors = computeHouseDoors(rooms);
  const overviewLayer = createHouseOverviewLayer({ rooms, doors });
  houseGroup.add(overviewLayer.group);

  /** @type {Map<string, import('../rooms/lounge/index.js').RoomInstance>} */
  const loadedRooms = new Map();
  /** @type {Map<string, ReturnType<typeof createSlotSystem>>} */
  const roomSlotSystems = new Map();
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const evictionTimers = new Map();

  /** @type {import('../core/store.js').ShowcaseItem[]} */
  let knownItems = [];
  /** @type {import('../core/store.js').Placement[]} */
  let knownPlacements = [];
  /** @type {string | null} */
  let activeRoomId = null;

  /**
   * Checks whether two rooms are orthogonally adjacent on the grid.
   * @param {string} idA
   * @param {string} idB
   */
  function areNeighbors(idA, idB) {
    const a = rooms.find((r) => r.id === idA);
    const b = rooms.find((r) => r.id === idB);
    if (!a || !b) return false;
    return Math.abs(a.gridPos.col - b.gridPos.col) + Math.abs(a.gridPos.row - b.gridPos.row) === 1;
  }

  /**
   * Syncs placements into a newly loaded room's SlotSystem.
   * @param {string} roomId
   */
  function syncPlacementsForRoom(roomId) {
    const room = loadedRooms.get(roomId);
    const slots = roomSlotSystems.get(roomId);
    if (!room || !slots) return;

    const itemMap = new Map(knownItems.map((it) => [it.id, it]));
    for (const p of knownPlacements) {
      if (p.roomId !== roomId) continue;
      const item = itemMap.get(p.itemId);
      if (!item) continue;
      slots.placeItem({ room, slotId: p.slotId, item, placement: p });
    }
  }

  /**
   * Lazily loads and builds a room instance if not already mounted.
   * @param {string} roomId
   */
  async function ensureRoomLoaded(roomId) {
    const existingTimer = evictionTimers.get(roomId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      evictionTimers.delete(roomId);
    }

    const existing = loadedRooms.get(roomId);
    if (existing) {
      existing.group.visible = true;
      return existing;
    }

    const cfg = rooms.find((r) => r.id === roomId);
    if (!cfg) throw new Error(`Unknown room "${roomId}"`);

    const loader = loaders[cfg.templateId];
    if (!loader) throw new Error(`Unknown template "${cfg.templateId}"`);

    const mod = await loader();
    const tpl = mod.default || mod;
    const built = tpl.build({
      roomId: cfg.id,
      hasDoorOnLeft: cfg.hasDoorOnLeft,
      hasDoorOnBack: cfg.hasDoorOnBack,
      hasLeftNiche: !cfg.hasDoorOnLeft,
    });

    const [wx, wy, wz] = getRoomWorldPosition(cfg.gridPos);
    built.group.position.set(wx, wy, wz);
    houseGroup.add(built.group);

    loadedRooms.set(roomId, built);
    roomSlotSystems.set(roomId, createSlotSystem());
    syncPlacementsForRoom(roomId);

    return built;
  }

  /**
   * Disposes an inactive room that has been out of view.
   * @param {string} roomId
   */
  function disposeRoom(roomId) {
    if (roomId === activeRoomId) return;
    const slots = roomSlotSystems.get(roomId);
    slots?.disposeAll();
    roomSlotSystems.delete(roomId);

    const room = loadedRooms.get(roomId);
    room?.dispose();
    loadedRooms.delete(roomId);

    const timer = evictionTimers.get(roomId);
    if (timer) {
      clearTimeout(timer);
      evictionTimers.delete(roomId);
    }
  }

  /**
   * Activates House Overview mode: loads all rooms in lite cutaway state, shadows off.
   * @param {boolean} [isMobile]
   */
  async function enterOverview(isMobile = false) {
    activeRoomId = null;
    await Promise.all(rooms.map((r) => ensureRoomLoaded(r.id)));

    const moodCfg = atmosphere.getCurrentMoodConfig();
    const lampsOn = atmosphere.isLampsEnabled();

    for (const r of rooms) {
      const inst = loadedRooms.get(r.id);
      if (!inst) continue;
      inst.group.visible = true;
      inst.setQualityMode('overview');
      inst.applyLighting(moodCfg, lampsOn, true);
    }

    overviewLayer.setOverviewActive(true);
    const { center, halfExtent, cameraPose } = computeHouseOverviewPose(rooms, isMobile);
    atmosphere.focusOverview(center, halfExtent);

    return { cameraPose, center };
  }

  /**
   * Activates a single room at full quality while keeping neighbors dimmed and scheduling eviction for others.
   * @param {string} roomId
   */
  async function enterRoom(roomId) {
    const cfg = rooms.find((r) => r.id === roomId) || rooms[0];
    activeRoomId = cfg.id;

    // Ensure active room and direct neighbors are loaded
    await ensureRoomLoaded(cfg.id);
    for (const other of rooms) {
      if (other.id !== cfg.id && areNeighbors(cfg.id, other.id)) {
        await ensureRoomLoaded(other.id);
      }
    }

    overviewLayer.setOverviewActive(false);

    const activeInst = loadedRooms.get(cfg.id);
    if (!activeInst) throw new Error(`Failed to mount room "${cfg.id}"`);

    const worldPos = getRoomWorldPosition(cfg.gridPos);
    const moodCfg = atmosphere.getCurrentMoodConfig();
    const lampsOn = atmosphere.isLampsEnabled();

    for (const [id, inst] of loadedRooms.entries()) {
      if (id === cfg.id) {
        inst.group.visible = true;
        inst.setQualityMode('full');
        inst.applyLighting(moodCfg, lampsOn, false);
      } else if (areNeighbors(cfg.id, id)) {
        inst.group.visible = true;
        inst.setQualityMode('neighbor');
        inst.applyLighting(moodCfg, lampsOn, true);
      } else {
        inst.setQualityMode('neighbor');
        inst.group.visible = false;
        if (!evictionTimers.has(id)) {
          const timer = setTimeout(() => disposeRoom(id), evictDelayMs);
          evictionTimers.set(id, timer);
        }
      }
    }

    atmosphere.focusRoom(activeInst, worldPos);

    return {
      roomConfig: cfg,
      room: activeInst,
      worldPos,
      slotSystem: roomSlotSystems.get(cfg.id),
    };
  }

  /**
   * Registers showcase items & placements so loaded and lazily-loaded rooms display them.
   * @param {Record<string, import('../core/store.js').ShowcaseItem>} items
   * @param {import('../core/store.js').Placement[]} placements
   */
  function setShowcaseData(items, placements) {
    knownItems = Object.values(items);
    knownPlacements = placements;
    for (const roomId of loadedRooms.keys()) {
      syncPlacementsForRoom(roomId);
    }
  }

  /**
   * Re-applies lighting to all overview rooms if mood/lamps change during overview.
   */
  function refreshOverviewLighting() {
    if (activeRoomId !== null) return;
    const moodCfg = atmosphere.getCurrentMoodConfig();
    const lampsOn = atmosphere.isLampsEnabled();
    for (const inst of loadedRooms.values()) {
      inst.applyLighting(moodCfg, lampsOn, true);
    }
  }

  /** @param {number} dt @param {number} elapsed */
  function update(dt, elapsed) {
    if (activeRoomId) {
      loadedRooms.get(activeRoomId)?.update(dt, elapsed);
    }
  }

  function getActiveRoom() {
    if (!activeRoomId) return null;
    const cfg = rooms.find((r) => r.id === activeRoomId);
    const room = loadedRooms.get(activeRoomId);
    const slotSystem = roomSlotSystems.get(activeRoomId);
    if (!cfg || !room || !slotSystem) return null;
    return {
      roomConfig: cfg,
      room,
      worldPos: getRoomWorldPosition(cfg.gridPos),
      slotSystem,
    };
  }

  function getLoadedRoomIds() {
    return Array.from(loadedRooms.keys());
  }

  function getRoomInstance(roomId) {
    return loadedRooms.get(roomId) || null;
  }

  function dispose() {
    for (const timer of evictionTimers.values()) {
      clearTimeout(timer);
    }
    evictionTimers.clear();
    for (const slots of roomSlotSystems.values()) {
      slots.disposeAll();
    }
    roomSlotSystems.clear();
    for (const room of loadedRooms.values()) {
      room.dispose();
    }
    loadedRooms.clear();
    overviewLayer.dispose();
    houseGroup.removeFromParent();
  }

  return {
    houseGroup,
    doors,
    overviewLayer,
    enterOverview,
    enterRoom,
    setShowcaseData,
    refreshOverviewLighting,
    update,
    getActiveRoom,
    getLoadedRoomIds,
    getRoomInstance,
    disposeRoom,
    dispose,
  };
}
