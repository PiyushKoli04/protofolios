// @ts-check
import * as THREE from 'three';
import {
  disposeObject3D,
  enableShadows,
  mergeStaticMeshes,
  seededRng,
} from '../../engine/helpers.js';
import { createMaterialPalette } from '../../engine/materials.js';
import { createMandalaRugTexture } from '../../engine/textures.js';
import { buildErgonomicChair } from '../_shared/chair.js';
import { createBroadLeafPlant } from '../_shared/plants.js';

/**
 * @typedef {import('../lounge/index.js').SlotDefinition} SlotDefinition
 * @typedef {import('../lounge/index.js').RoomQualityMode} RoomQualityMode
 */

export const meta = {
  id: 'gamerDen',
  name: 'Gamer Den',
  description:
    'L-shaped dual-monitor battlestation with RGB wall wash, floor LED trim, and bean bag',
  cameraPresets: {
    isometric: {
      pos: /** @type {[number, number, number]} */ ([7.8, 6.35, 7.8]),
      target: /** @type {[number, number, number]} */ ([-0.1, 1.32, -0.1]),
    },
    desk: {
      pos: /** @type {[number, number, number]} */ ([1.55, 2.05, 2.15]),
      target: /** @type {[number, number, number]} */ ([-1.8, 1.2, -0.85]),
    },
    window: {
      pos: /** @type {[number, number, number]} */ ([-1.4, 2.1, 2.8]),
      target: /** @type {[number, number, number]} */ ([0.35, 1.2, -1.75]),
    },
    nook: {
      pos: /** @type {[number, number, number]} */ ([3.2, 2.2, 3.3]),
      target: /** @type {[number, number, number]} */ ([0.45, 0.75, 0.75]),
    },
  },
};

/** @type {Record<string, SlotDefinition>} */
export const slots = {
  screenA: {
    id: 'screenA',
    label: 'Primary Monitor',
    allowedTypes: ['Screen', 'Reel', 'Repos'],
    size: { width: 0.78, height: 0.44, depth: 0.04 },
    position: [-2.16, 1.24, -0.34],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.55, 1.3, -0.34],
      target: [-2.16, 1.24, -0.34],
    },
  },
  screenB: {
    id: 'screenB',
    label: 'Secondary Monitor',
    allowedTypes: ['Screen', 'Reel', 'Repos'],
    size: { width: 0.78, height: 0.44, depth: 0.04 },
    position: [-2.12, 1.24, -1.2],
    rotationY: Math.PI * 0.4,
    cameraPose: {
      pos: [-0.55, 1.3, -1.05],
      target: [-2.12, 1.24, -1.2],
    },
  },
  frame1: {
    id: 'frame1',
    label: 'Wall Frame Left',
    allowedTypes: ['Frame', 'Certificate', 'GitHubWall'],
    size: { width: 0.52, height: 0.62, depth: 0.05 },
    position: [-2.49, 2.04, 0.16],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.95, 2.04, 0.16],
      target: [-2.49, 2.04, 0.16],
    },
  },
  frame2: {
    id: 'frame2',
    label: 'Wall Frame Center',
    allowedTypes: ['Frame', 'Certificate', 'GitHubWall'],
    size: { width: 0.52, height: 0.62, depth: 0.05 },
    position: [-2.49, 2.04, -0.58],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.95, 2.04, -0.58],
      target: [-2.49, 2.04, -0.58],
    },
  },
  frame3: {
    id: 'frame3',
    label: 'Wall Frame Right',
    allowedTypes: ['Frame', 'Certificate', 'GitHubWall'],
    size: { width: 0.52, height: 0.62, depth: 0.05 },
    position: [-2.49, 2.04, -1.32],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.95, 2.04, -1.32],
      target: [-2.49, 2.04, -1.32],
    },
  },
  shelf: {
    id: 'shelf',
    label: 'Floating Shelf',
    allowedTypes: ['Book', 'Trophy', 'RepoCard'],
    size: { width: 0.45, height: 0.28, depth: 0.24 },
    position: [-0.85, 2.14, -2.32],
    rotationY: 0,
    cameraPose: {
      pos: [-0.85, 2.15, -0.75],
      target: [-0.85, 2.14, -2.32],
    },
  },
  consoleTray: {
    id: 'consoleTray',
    label: 'Console Coffee Table',
    allowedTypes: ['LinkObject', 'Trophy', 'Book', 'Resume'],
    size: { width: 0.5, height: 0.35, depth: 0.35 },
    position: [-0.24, 0.34, 1.48],
    rotationY: 0,
    cameraPose: {
      pos: [0.85, 1.15, 2.55],
      target: [-0.24, 0.42, 1.48],
    },
  },
};

export const moods = ['golden', 'sunset', 'night'];

/** @type {import('../../core/store.js').ShowcaseItem[]} */
export const defaultSampleItems = [
  {
    id: 'sample-gamer-screen-a',
    type: 'Screen',
    title: 'Shader & Audio Synth',
    description: 'Sample interactive visual workspace displayed on the main monitor.',
    tags: ['Sample', 'WebGL', 'Shader'],
    media: { kind: 'none' },
    meta: { accent: '#ec6fb8' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-gamer-screen-b',
    type: 'Screen',
    title: 'Scene Graph Inspector',
    description: 'Secondary monitor previewing frame telemetry and node hierarchy.',
    tags: ['Sample', 'Tools'],
    media: { kind: 'none' },
    meta: { accent: '#79d6f4' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-gamer-frame-1',
    type: 'Frame',
    title: 'Neon Ridge I',
    description: 'Original procedural print under gallery wall spotlight.',
    tags: ['Sample', 'Art'],
    media: { kind: 'none' },
    meta: { accent: '#c96ae8' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-gamer-frame-2',
    type: 'Frame',
    title: 'Violet Dawn II',
    description: 'Original procedural print under gallery wall spotlight.',
    tags: ['Sample', 'Art'],
    media: { kind: 'none' },
    meta: { accent: '#f082b4' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-gamer-frame-3',
    type: 'Frame',
    title: 'Cyber Dusk III',
    description: 'Original procedural print under gallery wall spotlight.',
    tags: ['Sample', 'Art'],
    media: { kind: 'none' },
    meta: { accent: '#6d9cf4' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-gamer-trophy',
    type: 'Trophy',
    title: 'Game Jam Finalist',
    description: '48-hour original WebGL build showcase award.',
    tags: ['Sample', 'Award'],
    media: { kind: 'none' },
    meta: {},
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-gamer-console',
    type: 'LinkObject',
    title: 'Arcade Portfolio',
    description: 'Playable WebGL experiments and interactive builds.',
    tags: ['Sample', 'Games'],
    media: { kind: 'none' },
    meta: {},
    sample: true,
    status: 'ready',
  },
];

export const defaultPlacements = [
  { slotId: 'screenA', itemId: 'sample-gamer-screen-a' },
  { slotId: 'screenB', itemId: 'sample-gamer-screen-b' },
  { slotId: 'frame1', itemId: 'sample-gamer-frame-1' },
  { slotId: 'frame2', itemId: 'sample-gamer-frame-2' },
  { slotId: 'frame3', itemId: 'sample-gamer-frame-3' },
  { slotId: 'shelf', itemId: 'sample-gamer-trophy' },
  { slotId: 'consoleTray', itemId: 'sample-gamer-console' },
];

/**
 * Builds the Gamer Den room template with merged static architecture and instanced props.
 * @param {{ roomId?: string, hasDoorOnLeft?: boolean, palette?: Record<string, number> }} [ctx]
 */
export function build(ctx = {}) {
  const hasDoorOnLeft = ctx.hasDoorOnLeft ?? false;
  const mats = createMaterialPalette({
    wallColor: 0x454d52,
    trimColor: 0xd8d6df,
    slabColor: 0x35373e,
    floorTint: 0xe6c8a8,
    accentLed: 0xe26cf2,
    ...ctx.palette,
  });

  const group = new THREE.Group();
  group.name = `room-${ctx.roomId || 'gamerDen'}`;

  const lowerWalls = new THREE.Group();
  const upperWalls = new THREE.Group();
  const cutawayCaps = new THREE.Group();
  cutawayCaps.visible = false;
  const upperDecorGroup = new THREE.Group();
  const upperSlotGroup = new THREE.Group();
  group.add(lowerWalls, upperWalls, cutawayCaps, upperDecorGroup, upperSlotGroup);

  const cutH = 1.46;
  const wallH = 3.45;
  const wallT = 0.22;

  // 1. Cutaway Slab, Oak Floor & Glowing White/Violet LED Floor Edge
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.16, 5.26), mats.dioramaSlab);
  baseSlab.position.set(-0.09, -0.082, -0.09);
  group.add(enableShadows(baseSlab, true, true));

  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.02, 0.016, 5.02), mats.oakFloor);
  floor.position.set(-0.01, -0.004, -0.01);
  floor.receiveShadow = true;
  group.add(floor);

  // Glowing floor-edge LED trim along open front edges (+X and +Z)
  const floorLedMat = new THREE.MeshStandardMaterial({
    color: 0xffd7fa,
    emissive: 0xdc6bf5,
    emissiveIntensity: 2.2,
    roughness: 0.35,
  });
  const edgeFrontX = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 5.28), floorLedMat);
  edgeFrontX.position.set(2.53, -0.01, -0.09);
  const edgeFrontZ = new THREE.Mesh(new THREE.BoxGeometry(5.28, 0.035, 0.035), floorLedMat);
  edgeFrontZ.position.set(-0.09, -0.01, 2.53);
  group.add(mergeStaticMeshes([edgeFrontX, edgeFrontZ], floorLedMat));

  // 2. Merged Static Cutaway Walls (Left slate wall + Right light/cool wall with tall window)
  const rightWallMat = new THREE.MeshStandardMaterial({ color: 0xd6d2da, roughness: 0.86 });
  /** @type {THREE.Mesh[]} */
  const leftLowMeshes = [];
  /** @type {THREE.Mesh[]} */
  const leftUpMeshes = [];
  /** @type {THREE.Mesh[]} */
  const rightLowMeshes = [];
  /** @type {THREE.Mesh[]} */
  const rightUpMeshes = [];
  /** @type {THREE.Mesh[]} */
  const capMeshes = [];

  function pushSplit(targetLow, targetUp, x, z, w, d, maxH = wallH) {
    const lowH = Math.min(cutH, maxH);
    const mLow = new THREE.Mesh(new THREE.BoxGeometry(w, lowH, d), mats.plasterWall);
    mLow.position.set(x, lowH * 0.5, z);
    targetLow.push(mLow);
    if (maxH > cutH) {
      const mUp = new THREE.Mesh(new THREE.BoxGeometry(w, maxH - cutH, d), mats.plasterWall);
      mUp.position.set(x, cutH + (maxH - cutH) * 0.5, z);
      targetUp.push(mUp);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, 0.03, d + 0.01), mats.plasterTrim);
      cap.position.set(x, cutH + 0.015, z);
      capMeshes.push(cap);
    }
  }

  if (hasDoorOnLeft) {
    pushSplit(leftLowMeshes, leftUpMeshes, -2.61, -0.62, wallT, 4.2);
    pushSplit(leftLowMeshes, leftUpMeshes, -2.61, 2.41, wallT, 0.26);
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, wallH - 2.15, 0.8),
      mats.plasterWall
    );
    header.position.set(-2.61, 2.15 + (wallH - 2.15) * 0.5, 1.88);
    leftUpMeshes.push(header);
  } else {
    pushSplit(leftLowMeshes, leftUpMeshes, -2.61, -0.09, wallT, 5.26);
  }

  // Right wall with tall narrow glowing studio window (X = 1.32 .. 1.98, Y = 0.68 .. 2.75)
  pushSplit(rightLowMeshes, rightUpMeshes, -0.7, -2.61, 4.04, wallT);
  pushSplit(rightLowMeshes, rightUpMeshes, 2.26, -2.61, 0.56, wallT);
  pushSplit(rightLowMeshes, rightUpMeshes, 1.65, -2.61, 0.66, wallT, 0.68);
  const winTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, wallH - 2.75, wallT), rightWallMat);
  winTop.position.set(1.65, 2.75 + (wallH - 2.75) * 0.5, -2.61);
  rightUpMeshes.push(winTop);

  lowerWalls.add(
    mergeStaticMeshes(leftLowMeshes, mats.plasterWall),
    mergeStaticMeshes(rightLowMeshes, rightWallMat)
  );
  upperWalls.add(
    mergeStaticMeshes(leftUpMeshes, mats.plasterWall),
    mergeStaticMeshes(rightUpMeshes, rightWallMat)
  );
  cutawayCaps.add(mergeStaticMeshes(capMeshes, mats.plasterTrim));

  // Window frame + glowing sky pane
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.11, 0.24), mats.charcoalMat);
  winFrame.position.set(1.65, 1.715, -2.61);
  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.98), mats.windowSky);
  winGlow.position.set(1.65, 1.715, -2.49);
  upperWalls.add(winFrame, winGlow);

  // 3. Round Woven Mandala Rug
  const mandalaRug = new THREE.Mesh(
    new THREE.CylinderGeometry(1.32, 1.32, 0.014, 36),
    new THREE.MeshStandardMaterial({ map: createMandalaRugTexture(), roughness: 0.94 })
  );
  mandalaRug.position.set(-0.28, 0.011, -0.35);
  mandalaRug.receiveShadow = true;
  group.add(mandalaRug);

  // 4. L-Shaped Desk (merged trestle legs + tabletop + 5-drawer dark unit)
  const deskY = 0.84;
  const oakTopMat = new THREE.MeshStandardMaterial({ color: 0xdab996, roughness: 0.52 });
  /** @type {THREE.Mesh[]} */
  const deskWoodMeshes = [];
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.042, 3.46), oakTopMat);
  wingL.position.set(-2.06, deskY - 0.021, -0.72);
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.042, 0.8), oakTopMat);
  wingR.position.set(-0.36, deskY - 0.021, -2.08);
  deskWoodMeshes.push(wingL, wingR);

  // Trestle legs under left & corner wings
  [
    [-2.06, 0.86],
    [-2.06, -1.78],
  ].forEach(([lx, lz]) => {
    const legA = new THREE.Mesh(new THREE.BoxGeometry(0.68, deskY - 0.04, 0.045), oakTopMat);
    legA.position.set(lx, (deskY - 0.04) * 0.5, lz - 0.1);
    legA.rotation.x = 0.24;
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.68, deskY - 0.04, 0.045), oakTopMat);
    legB.position.set(lx, (deskY - 0.04) * 0.5, lz + 0.1);
    legB.rotation.x = -0.24;
    deskWoodMeshes.push(legA, legB);
  });
  group.add(mergeStaticMeshes(deskWoodMeshes, oakTopMat));

  // Dark 5-drawer unit, stand, keyboard pad, PC case, laptop base, and console table merged into 1 draw call
  /** @type {THREE.Mesh[]} */
  const charcoalStatic = [];
  const drawerUnit = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, deskY - 0.04, 0.74),
    mats.charcoalMat
  );
  drawerUnit.position.set(0.62, (deskY - 0.04) * 0.5, -2.08);
  charcoalStatic.push(drawerUnit);

  // RGB LED Strips & Pink/Violet Wall-Wash Halos along back of L-desk
  const rgbWashMat = new THREE.MeshBasicMaterial({
    color: 0xe86bf5,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 3.2), mats.ledStrip);
  stripL.position.set(-2.488, deskY + 0.01, -0.75);
  const stripR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.025, 0.02), mats.ledStrip);
  stripR.position.set(-0.45, deskY + 0.01, -2.488);
  const trayLed = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.028, 0.48), mats.ledStrip);
  trayLed.position.set(-0.24, 0.02, 1.48);
  group.add(mergeStaticMeshes([stripL, stripR, trayLed], mats.ledStrip));

  const washL = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.7), rgbWashMat);
  washL.rotation.y = Math.PI * 0.5;
  washL.position.set(-2.495, 1.15, -0.75);
  const washR = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), rgbWashMat);
  washR.position.set(-0.45, 1.15, -2.495);
  group.add(washL, washR);

  // 5. Dual Monitor Stand + Keyboard (Instanced keys) + Gaming PC Tower + Laptop
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 1.32), mats.charcoalMat);
  standBase.position.set(-2.22, deskY + 0.03, -0.76);
  charcoalStatic.push(standBase);

  const kbPad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.008, 1.1), mats.charcoalMat);
  kbPad.position.set(-1.88, deskY + 0.004, -0.74);
  charcoalStatic.push(kbPad);

  const keyGeo = new THREE.BoxGeometry(0.02, 0.01, 0.024);
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xe6dcf2, roughness: 0.48 });
  const keyInst = new THREE.InstancedMesh(keyGeo, keyMat, 52);
  const dummy = new THREE.Object3D();
  let ki = 0;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 13; c++) {
      dummy.position.set(-1.95 + r * 0.028, deskY + 0.015, -0.92 + c * 0.03);
      dummy.updateMatrix();
      keyInst.setMatrixAt(ki++, dummy.matrix);
    }
  }
  keyInst.instanceMatrix.needsUpdate = true;
  group.add(keyInst);

  // Glass-side PC Tower with 3 glowing front fans (merged)
  const pcCase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.46), mats.charcoalMat);
  pcCase.position.set(-1.98, deskY + 0.24, -2.06);
  charcoalStatic.push(pcCase);
  const fanMat = new THREE.MeshStandardMaterial({
    color: 0xff70d9,
    emissive: 0xe64df5,
    emissiveIntensity: 2.2,
  });
  /** @type {THREE.Mesh[]} */
  const fanMeshes = [];
  for (let f = 0; f < 3; f++) {
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 8, 18), fanMat);
    fan.position.set(-1.98, deskY + 0.24 - 0.14 + f * 0.14, -2.06 + 0.232);
    fanMeshes.push(fan);
  }
  group.add(mergeStaticMeshes(fanMeshes, fanMat));

  // Laptop on stand (right desk wing)
  const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.014, 0.24), mats.charcoalMat);
  lapBase.position.set(-0.28, deskY + 0.07, -2.05);
  charcoalStatic.push(lapBase);

  const lapScreen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.23, 0.012), mats.deskLampGlow);
  lapScreen.position.set(-0.28, deskY + 0.185, -2.16);
  lapScreen.rotation.x = -0.2;
  group.add(lapScreen);

  // 6. Upper Wall Spotlights + Floating Shelves (merged + instanced books)
  const spotMat = mats.charcoalMat;
  /** @type {THREE.Mesh[]} */
  const upperStaticMeshes = [];
  [-0.58, 0.16, -1.32].forEach((sz) => {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.09), spotMat);
    hood.position.set(-2.44, 2.48, sz);
    upperStaticMeshes.push(hood);
  });
  const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.036, 0.28), mats.whiteMatte);
  shelfBoard.position.set(-0.85, 2.12, -2.35);
  upperDecorGroup.add(mergeStaticMeshes(upperStaticMeshes, spotMat), enableShadows(shelfBoard));

  // Instanced books on floating shelf (single draw call!)
  const bookGeo = new THREE.BoxGeometry(0.032, 0.21, 0.15);
  const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  const bookInst = new THREE.InstancedMesh(bookGeo, bookMat, 9);
  const rng = seededRng(512);
  const bookColors = [0xd6c7d9, 0x5c536e, 0xe89ab4, 0x7392b7, 0xf2e4dc];
  for (let b = 0; b < 9; b++) {
    dummy.position.set(-1.32 + b * 0.04, 2.24, -2.35 + (rng() - 0.5) * 0.02);
    dummy.rotation.set(0, 0, b === 8 ? -0.15 : 0);
    dummy.updateMatrix();
    bookInst.setMatrixAt(b, dummy.matrix);
    bookInst.setColorAt(b, new THREE.Color(bookColors[b % bookColors.length]));
  }
  bookInst.instanceMatrix.needsUpdate = true;
  if (bookInst.instanceColor) bookInst.instanceColor.needsUpdate = true;
  upperDecorGroup.add(bookInst);

  // 7. Gaming Chair, Cozy Bean Bag, Low Console Table & Corner Plants
  const chair = buildErgonomicChair(mats);
  chair.position.set(-1.05, 0.016, -0.58);
  chair.rotation.y = Math.PI * 0.5 - 0.18;
  group.add(chair);

  // Cozy Bean Bag lounger (merged pouf + pillow)
  const beanBagMat = new THREE.MeshStandardMaterial({ color: 0x7b827f, roughness: 0.92 });
  const beanBag = new THREE.Group();
  beanBag.position.set(1.06, 0.02, 0.42);
  beanBag.rotation.y = -0.65;
  const seatPouf = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), beanBagMat);
  seatPouf.scale.set(1.15, 0.56, 1.15);
  seatPouf.position.y = 0.24;
  const backPouf = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), beanBagMat);
  backPouf.scale.set(1.1, 1.05, 0.72);
  backPouf.position.set(0, 0.5, -0.26);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xe6dfe8, roughness: 0.85 })
  );
  pillow.position.set(0.05, 0.42, 0.02);
  pillow.rotation.x = -0.45;
  beanBag.add(mergeStaticMeshes([seatPouf, backPouf], beanBagMat), enableShadows(pillow));
  group.add(beanBag);

  // Low Glowing Console Table (charcoal base merged with desk charcoal static)
  const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.46), mats.charcoalMat);
  trayBase.position.set(-0.24, 0.17, 1.48);
  charcoalStatic.push(trayBase);
  group.add(mergeStaticMeshes(charcoalStatic, mats.charcoalMat));

  const consoleTower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.22), mats.whiteMatte);
  consoleTower.position.set(0.32, 0.18, 1.48);
  group.add(enableShadows(consoleTower));

  // Corner Plants + Floor Lamp
  const cornerPlant = createBroadLeafPlant({
    potMat: mats.creamCeramic,
    leafMat: mats.leafRich,
    leafLightMat: mats.leafLight,
    soilMat: mats.soil,
    potRadius: 0.14,
    potHeight: 0.22,
    leafCount: 12,
    leafHeight: 0.48,
    seed: 612,
  });
  cornerPlant.position.set(-2.05, 0, 1.98);
  const winPlant = createBroadLeafPlant({
    potMat: mats.creamCeramic,
    leafMat: mats.leafRich,
    leafLightMat: mats.leafLight,
    soilMat: mats.soil,
    potRadius: 0.14,
    potHeight: 0.2,
    leafCount: 12,
    leafHeight: 0.52,
    seed: 615,
  });
  winPlant.position.set(2.05, 0, -1.98);
  group.add(cornerPlant, winPlant);

  // 8. Interior Point Lights (strictly 3 <= budget 4)
  const rgbWashLight = new THREE.PointLight(0xe466f5, 1.5, 4.2, 1.6);
  rgbWashLight.position.set(-1.9, 1.65, -0.9);
  const deskLampLight = new THREE.PointLight(0xffbe7b, 1.1, 3.0, 1.6);
  deskLampLight.position.set(-1.85, 1.45, 0.65);
  const pcLight = new THREE.PointLight(0x88b4ff, 0.75, 2.5, 1.7);
  pcLight.position.set(-1.35, 1.35, -1.9);
  group.add(rgbWashLight, deskLampLight, pcLight);

  // 9. Slot Anchors
  /** @type {Record<string, THREE.Object3D>} */
  const slotAnchors = {};
  for (const def of Object.values(slots)) {
    const anchor = new THREE.Group();
    anchor.name = `slot-${def.id}`;
    anchor.position.set(def.position[0], def.position[1], def.position[2]);
    anchor.rotation.y = def.rotationY;
    anchor.userData.slotId = def.id;
    anchor.userData.slotDef = def;

    const isUpper =
      def.id === 'frame1' || def.id === 'frame2' || def.id === 'frame3' || def.id === 'shelf';
    (isUpper ? upperSlotGroup : group).add(anchor);
    slotAnchors[def.id] = anchor;
  }

  /** @type {RoomQualityMode} */
  let qualityMode = 'full';
  let lampEnabled = true;

  /** @type {WeakMap<THREE.Mesh, boolean>} */
  const origShadow = new WeakMap();
  group.traverse((o) => {
    const m = /** @type {THREE.Mesh} */ (o);
    if (m.isMesh) origShadow.set(m, m.castShadow);
  });

  /** @param {RoomQualityMode} mode */
  function setQualityMode(mode) {
    qualityMode = mode;
    const isFull = mode === 'full';
    const isOverview = mode === 'overview';
    const isNeighbor = mode === 'neighbor';

    upperWalls.visible = isFull;
    cutawayCaps.visible = !isFull;
    upperDecorGroup.visible = isFull;
    upperSlotGroup.visible = isFull;

    group.traverse((o) => {
      const m = /** @type {THREE.Mesh} */ (o);
      if (m.isMesh) {
        m.castShadow = isFull ? (origShadow.get(m) ?? false) : false;
        m.receiveShadow = isFull || isOverview;
      }
    });

    if (isNeighbor) {
      rgbWashLight.intensity = 0;
      deskLampLight.intensity = 0;
      pcLight.intensity = 0;
    }
  }

  /**
   * Applies global mood config and lamps toggle.
   * @param {{ windowSkyColor: number, windowSkyEmissive: number, lampBoost: number }} moodConfig
   * @param {boolean} lampsOn
   * @param {boolean} isOverview
   */
  function applyLighting(moodConfig, lampsOn, isOverview) {
    mats.windowSky.emissive.setHex(moodConfig.windowSkyColor);
    mats.windowSky.emissiveIntensity = moodConfig.windowSkyEmissive;

    if (qualityMode === 'neighbor') return;
    const scale = isOverview ? 0.4 : 1.0;
    const boost = lampsOn ? moodConfig.lampBoost * scale : 0;

    rgbWashLight.intensity = 1.5 * boost;
    deskLampLight.intensity = lampEnabled ? 1.1 * boost : 0;
    pcLight.intensity = 0.75 * boost;

    mats.ledStrip.emissiveIntensity = lampsOn ? 2.6 : 0.05;
    floorLedMat.emissiveIntensity = lampsOn ? 2.1 : 0.05;
    rgbWashMat.opacity = lampsOn ? (isOverview ? 0.16 : 0.34) : 0.0;
  }

  /** @param {string} interactiveId */
  function toggleBuiltIn(interactiveId) {
    if (interactiveId === 'interactive-desk-lamp') {
      lampEnabled = !lampEnabled;
      deskLampLight.visible = lampEnabled;
      return `Accent lamp ${lampEnabled ? 'on' : 'off'}`;
    }
    return null;
  }

  function update() {}

  function dispose() {
    const stats = disposeObject3D(group);
    mats.dispose();
    group.removeFromParent();
    return stats;
  }

  return {
    meta,
    group,
    slots: slotAnchors,
    slotDefs: slots,
    lights: {
      deskLampLight,
      mushroomLight: rgbWashLight,
      candleLight: null,
      ledLights: [pcLight],
    },
    setQualityMode,
    getQualityMode: () => qualityMode,
    applyLighting,
    toggleBuiltIn,
    update,
    dispose,
  };
}

export default {
  meta,
  slots,
  moods,
  defaultSampleItems,
  defaultPlacements,
  build,
};
