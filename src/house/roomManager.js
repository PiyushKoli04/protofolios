// @ts-check
import * as THREE from 'three';
import { disposeObject3D } from '../engine/helpers.js';
import { createRoomAvatar, getAvatarAnchor } from '../rooms/_shared/avatar.js';
import { createSlotSystem } from '../showcase/slotSystem.js';
import {
  computeHouseDoors,
  computeHouseOverviewPose,
  getRoomWorldPosition,
} from './houseLayout.js';
import { createHouseOverviewLayer } from './houseOverview.js';
import { ROOM_PALETTE_VARIANTS } from '../editor/editorController.js';

/**
 * @typedef {() => Promise<{ default?: any, meta: any, slots: any, moods: string[], build: any }>} TemplateLoader
 */

const DEFAULT_LOADERS = /** @type {Record<string, TemplateLoader>} */ ({
  lounge: () => import('../rooms/lounge/index.js'),
  placeholder: () => import('../rooms/placeholder/index.js'),
  gamerDen: () => import('../rooms/gamerDen/index.js'),
  artistStudio: () => import('../rooms/artistStudio/index.js'),
  devDen: () => import('../rooms/devDen/index.js'),
  garage: () => import('../rooms/garage/index.js'),
  certificateHall: () => import('../rooms/certificateHall/index.js'),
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

  const hostAvatar = createRoomAvatar();
  hostAvatar.group.visible = false;
  houseGroup.add(hostAvatar.group);

  let doors = computeHouseDoors(rooms);
  let overviewLayer = createHouseOverviewLayer({ rooms, doors });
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
  /** @type {Map<string, string>} */
  const syncedSignatures = new Map();

  /**
   * Computes a deterministic signature for a placed item so unchanged slots do not rebuild.
   * @param {import('../core/store.js').ShowcaseItem} item
   * @param {import('../core/store.js').Placement} p
   */
  function getPlacementSignature(item, p) {
    return [
      item.id,
      item.status,
      item.title,
      item.media?.url || '',
      p.scale || 'M',
      String(p.rotation ?? 0),
      p.tint || '',
    ].join('|');
  }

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
   * Syncs placements into a loaded room's SlotSystem, removing vacated slots cleanly.
   * @param {string} roomId
   * @param {string} [animateKey]
   */
  function syncPlacementsForRoom(roomId, animateKey) {
    const room = loadedRooms.get(roomId);
    const slots = roomSlotSystems.get(roomId);
    if (!room || !slots) return;

    const itemMap = new Map(knownItems.map((it) => [it.id, it]));
    const roomPlacements = knownPlacements.filter((p) => p.roomId === roomId);
    const desiredSlots = new Set(roomPlacements.map((p) => p.slotId));

    for (const mounted of slots.listMounted()) {
      if (!desiredSlots.has(mounted.slotId)) {
        slots.removeItem(mounted.slotId);
        syncedSignatures.delete(`${roomId}:${mounted.slotId}`);
      }
    }

    for (const p of roomPlacements) {
      const item = itemMap.get(p.itemId);
      if (!item) continue;
      const key = `${roomId}:${p.slotId}`;
      const sig = getPlacementSignature(item, p);
      if (syncedSignatures.get(key) === sig && slots.findMounted({ slotId: p.slotId })) {
        continue;
      }
      const res = slots.placeItem({
        room,
        slotId: p.slotId,
        item,
        placement: p,
        animate: animateKey === key,
      });
      if (res.ok) {
        syncedSignatures.set(key, sig);
      }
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
    const paletteEntry = ROOM_PALETTE_VARIANTS[cfg.templateId]?.find(
      (v) => v.id === cfg.paletteVariant
    );
    const built = tpl.build({
      roomId: cfg.id,
      hasDoorOnLeft: cfg.hasDoorOnLeft,
      hasDoorOnBack: cfg.hasDoorOnBack,
      hasLeftNiche: !cfg.hasDoorOnLeft,
      palette: paletteEntry?.palette,
    });

    const [wx, wy, wz] = getRoomWorldPosition(cfg.gridPos);
    built.group.position.set(wx, wy, wz);
    houseGroup.add(built.group);

    loadedRooms.set(roomId, built);
    roomSlotSystems.set(roomId, createSlotSystem());
    syncPlacementsForRoom(roomId);

    return built;
  }

  /** @param {string} roomId */
  function disposeLoadedRoomImmediate(roomId) {
    for (const key of Array.from(syncedSignatures.keys())) {
      if (key.startsWith(`${roomId}:`)) {
        syncedSignatures.delete(key);
      }
    }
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
   * Disposes an inactive room that has been out of view.
   * @param {string} roomId
   */
  function disposeRoom(roomId) {
    if (roomId === activeRoomId) return;
    disposeLoadedRoomImmediate(roomId);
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
    hostAvatar.group.visible = false;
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

    const anchor = getAvatarAnchor(cfg.templateId);
    hostAvatar.group.position.set(
      worldPos[0] + anchor.pos[0],
      worldPos[1] + anchor.pos[1],
      worldPos[2] + anchor.pos[2]
    );
    hostAvatar.group.rotation.y = anchor.rotY;
    hostAvatar.group.visible = true;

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
   * @param {{ animateKey?: string }} [opts]
   */
  function setShowcaseData(items, placements, opts = {}) {
    knownItems = Object.values(items);
    knownPlacements = placements;
    for (const roomId of loadedRooms.keys()) {
      syncPlacementsForRoom(roomId, opts.animateKey);
    }
  }

  /**
   * Rebuilds a loaded room (for example after changing its palette variant).
   * @param {string} roomId
   */
  async function rebuildRoom(roomId) {
    if (!loadedRooms.has(roomId)) return null;
    disposeLoadedRoomImmediate(roomId);
    const rebuilt = await ensureRoomLoaded(roomId);
    const moodCfg = atmosphere.getCurrentMoodConfig();
    const lampsOn = atmosphere.isLampsEnabled();

    if (activeRoomId === null) {
      rebuilt.group.visible = true;
      rebuilt.setQualityMode('overview');
      rebuilt.applyLighting(moodCfg, lampsOn, true);
    } else if (activeRoomId === roomId) {
      const cfg = rooms.find((r) => r.id === roomId);
      rebuilt.group.visible = true;
      rebuilt.setQualityMode('full');
      rebuilt.applyLighting(moodCfg, lampsOn, false);
      if (cfg) {
        atmosphere.focusRoom(rebuilt, getRoomWorldPosition(cfg.gridPos));
      }
    } else if (areNeighbors(activeRoomId, roomId)) {
      rebuilt.group.visible = true;
      rebuilt.setQualityMode('neighbor');
      rebuilt.applyLighting(moodCfg, lampsOn, true);
    } else {
      rebuilt.setQualityMode('neighbor');
      rebuilt.group.visible = false;
    }
    return rebuilt;
  }

  /**
   * Checks whether two room layouts differ structurally (rooms, templates, grid positions, or doors).
   * @param {import('./houseLayout.js').HouseRoomConfig[]} prevList
   * @param {import('./houseLayout.js').HouseRoomConfig[]} nextList
   */
  function hasStructuralLayoutChange(prevList, nextList) {
    if (prevList.length !== nextList.length) return true;
    for (let i = 0; i < nextList.length; i++) {
      const a = prevList[i];
      const b = nextList[i];
      if (
        !a ||
        a.id !== b.id ||
        a.templateId !== b.templateId ||
        a.gridPos.col !== b.gridPos.col ||
        a.gridPos.row !== b.gridPos.row ||
        Boolean(a.hasDoorOnLeft) !== Boolean(b.hasDoorOnLeft) ||
        Boolean(a.hasDoorOnBack) !== Boolean(b.hasDoorOnBack)
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Updates house room configs (name, paletteVariant, or full preset layout swap).
   * @param {import('./houseLayout.js').HouseRoomConfig[]} nextRooms
   */
  async function setRooms(nextRooms) {
    const topologyChanged = hasStructuralLayoutChange(rooms, nextRooms);

    /** @type {string[]} */
    const paletteChangedIds = [];
    for (const nextRoom of nextRooms) {
      const prev = rooms.find((r) => r.id === nextRoom.id);
      if (
        !topologyChanged &&
        prev &&
        prev.paletteVariant !== nextRoom.paletteVariant &&
        loadedRooms.has(nextRoom.id)
      ) {
        paletteChangedIds.push(nextRoom.id);
      }
    }

    if (topologyChanged) {
      for (const loadedId of Array.from(loadedRooms.keys())) {
        disposeLoadedRoomImmediate(loadedId);
      }
      overviewLayer.dispose();
      rooms = nextRooms;
      doors = computeHouseDoors(rooms);
      overviewLayer = createHouseOverviewLayer({ rooms, doors });
      houseGroup.add(overviewLayer.group);
      if (activeRoomId && !rooms.some((r) => r.id === activeRoomId)) {
        activeRoomId = null;
      }
      overviewLayer.setOverviewActive(activeRoomId === null);
      if (activeRoomId === null) {
        await enterOverview();
      } else {
        await enterRoom(activeRoomId);
      }
      return { topologyChanged: true };
    }

    rooms = nextRooms;
    for (const id of paletteChangedIds) {
      await rebuildRoom(id);
    }
    return { topologyChanged: false };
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
      roomSlotSystems.get(activeRoomId)?.update(dt, elapsed);
      if (hostAvatar.group.visible) {
        hostAvatar.update(elapsed);
      }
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
    disposeObject3D(hostAvatar.group);
    houseGroup.removeFromParent();
  }

  return {
    houseGroup,
    get doors() {
      return doors;
    },
    get overviewLayer() {
      return overviewLayer;
    },
    getDoors: () => doors,
    getOverviewLayer: () => overviewLayer,
    getRooms: () => rooms,
    enterOverview,
    enterRoom,
    setShowcaseData,
    setRooms,
    rebuildRoom,
    refreshOverviewLighting,
    update,
    getActiveRoom,
    getLoadedRoomIds,
    getRoomInstance,
    disposeRoom,
    dispose,
  };
}
