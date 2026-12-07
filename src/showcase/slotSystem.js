// @ts-check
import * as THREE from 'three';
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
 * Manages mounting, swapping, slot guides, spring snap animations, and disposing ShowcaseItems.
 */
export function createSlotSystem() {
  /** @type {Map<string, { slotId: string, item: import('../core/store.js').ShowcaseItem, mesh: Object3D, placement: import('../core/store.js').Placement, targetScale: number }>} */
  const mounted = new Map();
  /** @type {Map<string, { mesh: Object3D, compatible: boolean, shakeTime: number }>} */
  const guideMeshes = new Map();
  /** @type {Map<string, { mesh: Object3D, targetScale: number, elapsed: number }>} */
  const springAnims = new Map();

  /**
   * Places an item into a room slot anchor, validating compatibility and disposing any prior occupant.
   * @param {{
   *   room: import('../rooms/lounge/index.js').RoomInstance,
   *   slotId: string,
   *   item: import('../core/store.js').ShowcaseItem,
   *   placement?: Partial<import('../core/store.js').Placement>,
   *   animate?: boolean,
   * }} args
   */
  function placeItem({ room, slotId, item, placement = {}, animate = false }) {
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

    removeItem(slotId);

    const mesh = itemRegistry.createMesh(item, slotDef, { tint: placement.tint });
    if (typeof placement.rotation === 'number') {
      mesh.rotation.z = placement.rotation;
    }
    const scaleFactor = placement.scale ? SCALE_PRESETS[placement.scale] || 1 : 1;
    if (animate) {
      mesh.scale.setScalar(scaleFactor * 0.68);
      springAnims.set(slotId, { mesh, targetScale: scaleFactor, elapsed: 0 });
    } else {
      mesh.scale.setScalar(scaleFactor);
    }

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

    mounted.set(slotId, { slotId, item, mesh, placement: fullPlacement, targetScale: scaleFactor });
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
   * Removes and disposes the mesh occupying a given slotId.
   * @param {string} slotId
   * @returns {boolean}
   */
  function removeItem(slotId) {
    springAnims.delete(slotId);
    const existing = mounted.get(slotId);
    if (!existing) return false;
    existing.mesh.removeFromParent();
    disposeObject3D(existing.mesh);
    mounted.delete(slotId);
    return true;
  }

  /**
   * Displays glowing visual guides on all slots in `room` for a selected/dragged inventory item.
   * @param {import('../rooms/lounge/index.js').RoomInstance} room
   * @param {import('../core/store.js').ShowcaseItem} item
   */
  function showSlotGuides(room, item) {
    clearSlotGuides();
    for (const [slotId, anchor] of Object.entries(room.slots)) {
      const def = room.slotDefs[slotId];
      if (!def) continue;
      const compatible = isSlotCompatible(def, item);

      const guideMat = new THREE.MeshBasicMaterial({
        color: compatible ? 0x7fd3a6 : 0xe87a64,
        transparent: true,
        opacity: compatible ? 0.55 : 0.24,
        depthWrite: false,
      });
      const guideBox = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.max(0.28, def.size.width * 0.92),
          Math.max(0.24, def.size.height * 0.92),
          Math.max(0.12, def.size.depth + 0.06)
        ),
        guideMat
      );
      guideBox.position.set(0, 0, 0.04);
      guideBox.userData.interactiveId = `slot-guide-${slotId}`;
      guideBox.userData.guideSlotId = slotId;
      guideBox.userData.guideCompatible = compatible;

      anchor.add(guideBox);
      guideMeshes.set(slotId, { mesh: guideBox, compatible, shakeTime: 0 });
    }
  }

  /** @param {string} slotId */
  function triggerInvalidShake(slotId) {
    const entry = guideMeshes.get(slotId);
    if (entry) {
      entry.shakeTime = 0.4;
    }
  }

  function clearSlotGuides() {
    for (const entry of guideMeshes.values()) {
      entry.mesh.removeFromParent();
      disposeObject3D(entry.mesh);
    }
    guideMeshes.clear();
  }

  /**
   * Advances spring snap animations and invalid-slot shake animations.
   * @param {number} dt
   * @param {number} [elapsed]
   */
  function update(dt, elapsed = 0) {
    for (const [slotId, anim] of Array.from(springAnims.entries())) {
      anim.elapsed += dt;
      const t = Math.min(1, anim.elapsed / 0.28);
      // Slight spring overshoot
      const s = 1 + Math.sin(t * Math.PI) * 0.12 * (1 - t);
      const val = THREE.MathUtils.lerp(0.68, 1.0, t) * s;
      anim.mesh.scale.setScalar(anim.targetScale * val);
      if (t >= 1) {
        anim.mesh.scale.setScalar(anim.targetScale);
        springAnims.delete(slotId);
      }
    }

    for (const entry of guideMeshes.values()) {
      if (entry.compatible) {
        const mat = /** @type {THREE.MeshBasicMaterial} */ (
          /** @type {THREE.Mesh} */ (entry.mesh).material
        );
        mat.opacity = 0.42 + Math.sin(elapsed * 4.5) * 0.18;
      }
      if (entry.shakeTime > 0) {
        entry.shakeTime = Math.max(0, entry.shakeTime - dt);
        entry.mesh.position.x = Math.sin(entry.shakeTime * 48) * 0.055 * (entry.shakeTime / 0.4);
      } else {
        entry.mesh.position.x = 0;
      }
    }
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
    clearSlotGuides();
    for (const slotId of Array.from(mounted.keys())) {
      removeItem(slotId);
    }
  }

  return {
    placeItem,
    removeItem,
    showSlotGuides,
    triggerInvalidShake,
    clearSlotGuides,
    update,
    findMounted,
    listMounted,
    disposeAll,
  };
}
