// @ts-check
import * as THREE from 'three';
import { disposeObject3D, enableShadows } from '../engine/helpers.js';
import { getRoomWorldPosition } from './houseLayout.js';

/**
 * Builds clickable hallway door portals and overview room selection highlights.
 * @param {{
 *   rooms: import('./houseLayout.js').HouseRoomConfig[],
 *   doors: import('./houseLayout.js').HouseDoorSpec[],
 * }} opts
 */
export function createHouseOverviewLayer({ rooms, doors }) {
  const group = new THREE.Group();
  group.name = 'house-overview-layer';

  const doorGroup = new THREE.Group();
  const overviewHitGroup = new THREE.Group();
  group.add(doorGroup, overviewHitGroup);

  /** @type {THREE.Object3D[]} */
  const doorUpperParts = [];
  const woodFrameMat = new THREE.MeshStandardMaterial({ color: 0x6b472f, roughness: 0.52 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4eadb, roughness: 0.65 });
  const thresholdGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd79e,
    emissive: 0xffb35c,
    emissiveIntensity: 0.85,
    roughness: 0.4,
  });

  // 1. Hallway Door Portals between adjacent rooms
  for (const door of doors) {
    const portal = new THREE.Group();
    portal.position.set(door.worldPosition[0], door.worldPosition[1], door.worldPosition[2]);
    portal.rotation.y = door.rotationY;

    const doorW = 0.8;
    const cutH = 1.46;
    const doorH = 2.15;
    const jambW = 0.065;
    const depth = 0.28;

    // Lower jambs (always visible)
    [-1, 1].forEach((side) => {
      const jambLow = new THREE.Mesh(new THREE.BoxGeometry(jambW, cutH, depth), woodFrameMat);
      jambLow.position.set(side * (doorW * 0.5 - jambW * 0.5), cutH * 0.5, 0);
      portal.add(enableShadows(jambLow));
    });

    // Upper jambs + lintel (hidden in overview low-wall cutaway mode)
    const upperDoor = new THREE.Group();
    const upH = doorH - cutH;
    [-1, 1].forEach((side) => {
      const jambUp = new THREE.Mesh(new THREE.BoxGeometry(jambW, upH, depth), woodFrameMat);
      jambUp.position.set(side * (doorW * 0.5 - jambW * 0.5), cutH + upH * 0.5, 0);
      upperDoor.add(enableShadows(jambUp));
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.08, depth + 0.02), woodFrameMat);
    lintel.position.set(0, doorH - 0.04, 0);
    upperDoor.add(enableShadows(lintel));
    portal.add(upperDoor);
    doorUpperParts.push(upperDoor);

    // Warm threshold plate
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(doorW - jambW * 2, 0.018, depth + 0.06),
      thresholdGlowMat
    );
    threshold.position.set(0, 0.009, 0);
    portal.add(threshold);

    // Semi-open door leaf angled slightly inward for clear doorway read
    const leafPivot = new THREE.Group();
    leafPivot.position.set(-doorW * 0.5 + jambW, 0, 0);
    leafPivot.rotation.y = 0.42;

    const leafLow = new THREE.Mesh(
      new THREE.BoxGeometry(doorW - jambW * 2, cutH - 0.04, 0.04),
      trimMat
    );
    leafLow.position.set((doorW - jambW * 2) * 0.5, (cutH - 0.04) * 0.5, 0);
    leafPivot.add(enableShadows(leafLow));

    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), thresholdGlowMat);
    handle.position.set(doorW - jambW * 2 - 0.08, 0.96, 0);
    leafPivot.add(handle);

    const leafUp = new THREE.Mesh(
      new THREE.BoxGeometry(doorW - jambW * 2, doorH - cutH - 0.06, 0.04),
      trimMat
    );
    leafUp.position.set((doorW - jambW * 2) * 0.5, cutH + (doorH - cutH - 0.06) * 0.5, 0);
    leafPivot.add(enableShadows(leafUp));
    doorUpperParts.push(leafUp);

    portal.add(leafPivot);

    // Invisible spacious tap target for doorway clicking (min ~48px mobile friendly)
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(doorW + 0.16, doorH, depth + 0.3),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitBox.position.set(0, doorH * 0.5, 0);
    portal.add(hitBox);

    portal.traverse((child) => {
      child.userData.interactiveId = `door-${door.id}`;
      child.userData.doorRoomA = door.roomAId;
      child.userData.doorRoomB = door.roomBId;
    });

    doorGroup.add(portal);
  }

  // 2. Overview Hover Highlight Borders & Floor Pick Planes
  /** @type {Map<string, { borderMat: THREE.MeshBasicMaterial }>} */
  const roomHighlights = new Map();

  for (const room of rooms) {
    const [wx, , wz] = getRoomWorldPosition(room.gridPos);
    const roomOverlay = new THREE.Group();
    roomOverlay.position.set(wx - 0.09, 0.025, wz - 0.09);

    // Floor tap plane (transparent, clickable in overview mode)
    const pickPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.15, 5.15),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    pickPlane.rotation.x = -Math.PI * 0.5;
    pickPlane.userData.interactiveId = `overview-room-${room.id}`;
    pickPlane.userData.overviewRoomId = room.id;
    roomOverlay.add(pickPlane);

    // Perimeter highlight border frame
    const borderMat = new THREE.MeshBasicMaterial({
      color: 0xffcf7a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const edgeThick = 0.09;
    const span = 5.26;

    const bars = [
      [0, -span * 0.5, span, edgeThick],
      [0, span * 0.5, span, edgeThick],
      [-span * 0.5, 0, edgeThick, span],
      [span * 0.5, 0, edgeThick, span],
    ];
    for (const [bx, bz, bw, bd] of bars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.03, bd), borderMat);
      bar.position.set(bx, 0, bz);
      roomOverlay.add(bar);
    }

    overviewHitGroup.add(roomOverlay);
    roomHighlights.set(room.id, { borderMat });
  }

  let overviewActive = false;

  /** @param {boolean} active */
  function setOverviewActive(active) {
    overviewActive = active;
    overviewHitGroup.visible = active;
    for (const up of doorUpperParts) {
      up.visible = !active;
    }
    if (!active) {
      setHoveredRoom(null);
    }
  }

  /** @param {string | null} hoveredId */
  function setHoveredRoom(hoveredId) {
    for (const [id, entry] of roomHighlights.entries()) {
      entry.borderMat.opacity = overviewActive && id === hoveredId ? 0.85 : 0.0;
    }
  }

  function dispose() {
    disposeObject3D(group);
    group.removeFromParent();
  }

  return {
    group,
    setOverviewActive,
    setHoveredRoom,
    dispose,
  };
}
