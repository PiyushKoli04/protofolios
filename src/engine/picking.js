// @ts-check
import * as THREE from 'three';

/**
 * Walks upward from a hit Object3D to find interactive metadata (`slotId`, `itemId`, or `interactive-` name).
 * @param {THREE.Object3D | null} obj
 * @returns {{ object: THREE.Object3D, interactiveId: string, itemId?: string, slotId?: string } | null}
 */
export function resolveInteractiveHit(obj) {
  let curr = obj;
  while (curr) {
    if (curr.userData && curr.userData.interactiveId) {
      return {
        object: curr,
        interactiveId: String(curr.userData.interactiveId),
        itemId: curr.userData.itemId ? String(curr.userData.itemId) : undefined,
        slotId: curr.userData.slotId ? String(curr.userData.slotId) : undefined,
      };
    }
    if (curr.name && curr.name.startsWith('interactive-')) {
      return {
        object: curr,
        interactiveId: curr.name,
        itemId: curr.userData?.itemId ? String(curr.userData.itemId) : undefined,
        slotId: curr.userData?.slotId ? String(curr.userData.slotId) : undefined,
      };
    }
    curr = curr.parent;
  }
  return null;
}

/**
 * Pointer raycaster separating clicks from orbit drags, with hover cursor feedback.
 * @param {{
 *   domElement: HTMLElement,
 *   camera: THREE.Camera,
 *   getRoot: () => THREE.Object3D | null,
 *   onSelect: (hit: NonNullable<ReturnType<typeof resolveInteractiveHit>>) => void,
 *   onHover?: (hit: ReturnType<typeof resolveInteractiveHit>) => void,
 * }} opts
 */
export function createPicker({ domElement, camera, getRoot, onSelect, onHover }) {
  const raycaster = new THREE.Raycaster();
  const downPos = new THREE.Vector2();
  const ndc = new THREE.Vector2();
  /** @type {string | null} */
  let hoveredId = null;

  /**
   * Performs a raycast from viewport client coordinates.
   * @param {number} clientX
   * @param {number} clientY
   */
  function pickAtPoint(clientX, clientY) {
    const root = getRoot();
    if (!root) return null;
    const rect = domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(root.children, true);
    for (const h of hits) {
      if (!h.object.visible) continue;
      const resolved = resolveInteractiveHit(h.object);
      if (resolved) return resolved;
    }
    return null;
  }

  /**
   * Performs a raycast from pointer coordinates.
   * @param {PointerEvent} e
   */
  function pickAtEvent(e) {
    return pickAtPoint(e.clientX, e.clientY);
  }

  /** @param {PointerEvent} e */
  function handlePointerDown(e) {
    downPos.set(e.clientX, e.clientY);
  }

  /** @param {PointerEvent} e */
  function handlePointerMove(e) {
    const hit = pickAtEvent(e);
    const nextId = hit ? hit.interactiveId : null;
    domElement.style.cursor = hit ? 'pointer' : '';
    if (nextId !== hoveredId) {
      hoveredId = nextId;
      onHover?.(hit);
    }
  }

  /** @param {PointerEvent} e */
  function handlePointerUp(e) {
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    if (dist > 6) return;
    const hit = pickAtEvent(e);
    if (hit) {
      onSelect(hit);
    }
  }

  domElement.addEventListener('pointerdown', handlePointerDown);
  domElement.addEventListener('pointermove', handlePointerMove);
  domElement.addEventListener('pointerup', handlePointerUp);

  function dispose() {
    domElement.removeEventListener('pointerdown', handlePointerDown);
    domElement.removeEventListener('pointermove', handlePointerMove);
    domElement.removeEventListener('pointerup', handlePointerUp);
    domElement.style.cursor = '';
  }

  return {
    pickAtEvent,
    pickAtPoint,
    dispose,
  };
}
