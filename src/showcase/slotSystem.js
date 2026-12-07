// @ts-check
import { disposeObject3D } from '../engine/helpers.js';
import { itemRegistry } from './itemRegistry.js';

/** @typedef {import('three').Object3D} Object3D */

/** @type {Record<'S' | 'M' | 'L', number>} */
const SCALE_PRESETS = {
  S: 0.85,
  M: 1.0,
  L: 1.15,
};

/**
 * Checks whether a ShowcaseItem type is accepted by a slot definition.
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 * @param {{ type: string }} item
 * @returns {boolean}
 */
export function isSlotCompatible(slotDef, item) {
  if (!slotDef || !item) return false;
  return slotDef.allowedTypes.includes(item.type);
}

/**
 * Manages mounting, swapping, highlighting, and disposing ShowcaseItems inside room slot anchors.
 */
export function createSlotSystem() {
  /** @type {Map<string, { slotId: string, item: import('../core/store.js').ShowcaseItem, mesh: Object3D, placement: import('../core/store.js').Placement }>} */
  const mounted = new Map();

  /**
   * Places an item into a room slot anchor, validating compatibility and disposing any prior occupant.
   * @param {{
   *   room: ReturnType<import('../rooms/lounge/index.js').build>,
   *   slotId: string,
   *   item: import('../core/store.js').ShowcaseItem,
   *   placement?: Partial<import('../core/store.js').Placement>,
   * }} args
   */
  function placeItem({ room, slotId, item, placement = {} }) {
    const anchor = room.slots[slotId];
    const slotDef = room.slotDefs[slotId];
    if (!anchor || !slotDef) {
      return { ok: false, reason: `Unknown slot "${slotId}"` };
    }

    if (!isSlotCompatible(slotDef, item)) {
      return {
        ok: false,
        reason: `Item type "${item.type}" is not compatible with "${slotDef.label}" (${slotDef.allowedTypes.join(', ')})`,
      };
    }

    // Remove and dispose any existing occupant in this slot
    removeItem(slotId);

    const mesh = itemRegistry.createMesh(item, slotDef, { tint: placement.tint });
    if (typeof placement.rotation === 'number') {
      mesh.rotation.z = placement.rotation;
    }
    const scaleFactor = placement.scale ? SCALE_PRESETS[placement.scale] || 1 : 1;
    mesh.scale.setScalar(scaleFactor);

    anchor.add(mesh);

    /** @type {import('../core/store.js').Placement} */
    const fullPlacement = {
      itemId: item.id,
      roomId: room.meta.id,
      slotId,
      rotation: placement.rotation,
      scale: placement.scale,
      tint: placement.tint,
    };

    mounted.set(slotId, { slotId, item, mesh, placement: fullPlacement });
    return {
      ok: true,
      slotId,
      item,
      mesh,
      cameraPose: slotDef.cameraPose,
      placement: fullPlacement,
    };
  }

  /**
   * Unmounts and disposes the mesh occupying a given slotId.
   * @param {string} slotId
   * @returns {boolean}
   */
  function removeItem(slotId) {
    const existing = mounted.get(slotId);
    if (!existing) return false;
    existing.mesh.removeFromParent();
    disposeObject3D(existing.mesh);
    mounted.delete(slotId);
    return true;
  }

  /**
   * Looks up a mounted entry by slotId or itemId.
   * @param {{ slotId?: string, itemId?: string }} query
   */
  function findMounted({ slotId, itemId }) {
    if (slotId && mounted.has(slotId)) {
      return mounted.get(slotId) || null;
    }
    if (itemId) {
      for (const entry of mounted.values()) {
        if (entry.item.id === itemId) return entry;
      }
    }
    return null;
  }

  function listMounted() {
    return Array.from(mounted.values());
  }

  function disposeAll() {
    for (const slotId of Array.from(mounted.keys())) {
      removeItem(slotId);
    }
  }

  return {
    placeItem,
    removeItem,
    findMounted,
    listMounted,
    disposeAll,
  };
}
