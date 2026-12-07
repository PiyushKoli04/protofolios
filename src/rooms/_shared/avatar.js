// @ts-check
import * as THREE from 'three';
import { enableShadows, mergeStaticMeshes } from '../../engine/helpers.js';

/**
 * Per-template standing/nook coordinates clear of furniture slots and doorway openings.
 * @type {Record<string, { pos: [number, number, number], rotY: number, badge: string, accent: number }>}
 */
export const AVATAR_ANCHORS = {
  lounge: { pos: [1.18, 0, 1.48], rotY: -0.52, badge: 'Studio Host', accent: 0xd9734e },
  gamerDen: { pos: [0.22, 0, 1.56], rotY: -0.35, badge: 'Co-op Host', accent: 0x7b5be0 },
  artistStudio: { pos: [1.48, 0, 1.52], rotY: -0.68, badge: 'Gallery Host', accent: 0xc24942 },
  devDen: { pos: [1.35, 0, 1.42], rotY: -0.58, badge: 'Dev Host', accent: 0x4ca88b },
  garage: { pos: [-1.42, 0, 1.55], rotY: 0.54, badge: 'Workshop Host', accent: 0xd98b3e },
  certificateHall: { pos: [1.55, 0, 1.52], rotY: -0.62, badge: 'Curator Host', accent: 0x9c383d },
};

/**
 * Resolves a cozy floor-clear host position & greeting label for any room templateId.
 * @param {string} templateId
 */
export function getAvatarAnchor(templateId) {
  return AVATAR_ANCHORS[templateId] || AVATAR_ANCHORS.lounge;
}

/**
 * Builds a low-draw-call stylized companion character figurine (`<= 5` draw calls, `< 700` triangles).
 * @param {{ sweaterColor?: number, skinColor?: number, hairColor?: number }} [opts]
 */
export function createRoomAvatar(opts = {}) {
  const group = new THREE.Group();
  group.name = 'cozy-host-avatar';

  const sweaterMat = new THREE.MeshStandardMaterial({
    color: opts.sweaterColor ?? 0xd9734e,
    roughness: 0.72,
    metalness: 0.02,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x2f3642,
    roughness: 0.78,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor ?? 0xf1c29b,
    roughness: 0.58,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: opts.hairColor ?? 0x3a2a21,
    roughness: 0.65,
    metalness: 0.05,
  });

  // 1. Merged dark lower body (shoes + legs + glasses rims) -> 1 draw call
  const darkParts = [];
  for (const lx of [-0.075, 0.075]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.44, 8), pantsMat);
    leg.position.set(lx, 0.24, 0);
    darkParts.push(leg);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.14), pantsMat);
    shoe.position.set(lx, 0.03, 0.025);
    darkParts.push(shoe);
  }
  const glassesBridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.02), pantsMat);
  glassesBridge.position.set(0, 0.99, 0.148);
  darkParts.push(glassesBridge);
  group.add(enableShadows(mergeStaticMeshes(darkParts, pantsMat), true, true));

  // 2. Merged cozy knit sweater torso + sleeve arms -> 1 draw call
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.38, 10), sweaterMat);
  torso.position.set(0, 0.63, 0);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.3, 8), sweaterMat);
  armL.position.set(-0.165, 0.61, 0.02);
  armL.rotation.z = 0.22;
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.3, 8), sweaterMat);
  armR.position.set(0.165, 0.61, 0.02);
  armR.rotation.z = -0.22;
  const sweaterMesh = enableShadows(mergeStaticMeshes([torso, armL, armR], sweaterMat), true, true);
  group.add(sweaterMesh);

  // 3. Head pivot (nods/breathes subtly) -> 2 draw calls (skin sphere + hair cap)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.84, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 9), skinMat);
  head.position.set(0, 0.14, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), skinMat);
  handL.position.set(-0.2, -0.37, 0.04);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), skinMat);
  handR.position.set(0.2, -0.37, 0.04);
  headPivot.add(enableShadows(mergeStaticMeshes([head, handL, handR], skinMat), true, true));

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCrown.position.set(0, 0.16, -0.012);
  hairCrown.rotation.x = -0.18;
  headPivot.add(enableShadows(hairCrown, true, false));

  group.add(headPivot);

  group.traverse((o) => {
    o.userData.interactiveId = 'interactive-avatar';
  });

  /** @param {number} elapsed */
  function update(elapsed) {
    headPivot.rotation.y = Math.sin(elapsed * 0.85) * 0.12;
    headPivot.rotation.x = Math.sin(elapsed * 1.35) * 0.04;
    sweaterMesh.scale.y = 1 + Math.sin(elapsed * 2.1) * 0.015;
  }

  return { group, update };
}
