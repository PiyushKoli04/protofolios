// @ts-check
import * as THREE from 'three';
import {
  disposeObject3D,
  enableShadows,
  mergeStaticMeshes,
  seededRng,
} from '../../engine/helpers.js';
import { createMaterialPalette } from '../../engine/materials.js';
import { createCodeScreenTexture } from '../../engine/textures.js';

/**
 * @typedef {import('../lounge/index.js').SlotDefinition} SlotDefinition
 * @typedef {import('../lounge/index.js').RoomQualityMode} RoomQualityMode
 */

export const meta = {
  id: 'artistStudio',
  name: 'Artist Studio',
  description:
    'Painter studio with timber easel, 8-frame gallery wall, plywood L-desk, and red accent rug',
  cameraPresets: {
    isometric: {
      pos: /** @type {[number, number, number]} */ ([7.8, 6.35, 7.8]),
      target: /** @type {[number, number, number]} */ ([-0.1, 1.32, -0.1]),
    },
    desk: {
      pos: /** @type {[number, number, number]} */ ([1.55, 2.05, 2.15]),
      target: /** @type {[number, number, number]} */ ([-1.75, 1.2, -1.15]),
    },
    window: {
      pos: /** @type {[number, number, number]} */ ([-1.6, 2.05, 2.3]),
      target: /** @type {[number, number, number]} */ ([1.15, 1.05, 0.55]),
    },
    nook: {
      pos: /** @type {[number, number, number]} */ ([2.2, 2.1, 3.2]),
      target: /** @type {[number, number, number]} */ ([-0.4, 1.75, -2.1]),
    },
  },
};

/** @type {Record<string, SlotDefinition>} */
export const slots = {
  easel: {
    id: 'easel',
    label: 'Hero Easel Canvas',
    allowedTypes: ['Canvas', 'Frame'],
    size: { width: 0.84, height: 1.08, depth: 0.05 },
    position: [1.14, 1.26, 0.56],
    rotationY: -0.78,
    cameraPose: {
      pos: [-0.35, 1.35, 1.95],
      target: [1.14, 1.26, 0.56],
    },
  },
  frame1: {
    id: 'frame1',
    label: 'Gallery Frame 1',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.56, height: 0.72, depth: 0.04 },
    position: [-2.49, 2.18, 1.55],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.95, 2.12, 1.55], target: [-2.49, 2.18, 1.55] },
  },
  frame2: {
    id: 'frame2',
    label: 'Gallery Frame 2',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.36, height: 0.44, depth: 0.04 },
    position: [-2.49, 2.26, 0.65],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-1.05, 2.2, 0.65], target: [-2.49, 2.26, 0.65] },
  },
  frame3: {
    id: 'frame3',
    label: 'Gallery Frame 3',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.42, height: 0.52, depth: 0.04 },
    position: [-2.49, 1.82, 0.05],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-1.05, 1.82, 0.05], target: [-2.49, 1.82, 0.05] },
  },
  frame4: {
    id: 'frame4',
    label: 'Gallery Frame 4',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.56, height: 0.72, depth: 0.04 },
    position: [-2.49, 2.18, -1.1],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.95, 2.14, -1.1], target: [-2.49, 2.18, -1.1] },
  },
  frame5: {
    id: 'frame5',
    label: 'Gallery Frame 5',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.82, height: 0.58, depth: 0.04 },
    position: [-0.92, 2.46, -2.49],
    rotationY: 0,
    cameraPose: { pos: [-0.92, 2.38, -0.82], target: [-0.92, 2.46, -2.49] },
  },
  frame6: {
    id: 'frame6',
    label: 'Gallery Frame 6',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.42, height: 0.5, depth: 0.04 },
    position: [-1.18, 1.76, -2.49],
    rotationY: 0,
    cameraPose: { pos: [-1.18, 1.76, -0.92], target: [-1.18, 1.76, -2.49] },
  },
  frame7: {
    id: 'frame7',
    label: 'Gallery Frame 7',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.42, height: 0.5, depth: 0.04 },
    position: [-0.48, 1.74, -2.49],
    rotationY: 0,
    cameraPose: { pos: [-0.48, 1.74, -0.92], target: [-0.48, 1.74, -2.49] },
  },
  frame8: {
    id: 'frame8',
    label: 'Gallery Frame 8',
    allowedTypes: ['Frame', 'Certificate'],
    size: { width: 0.74, height: 0.54, depth: 0.04 },
    position: [0.46, 2.04, -2.49],
    rotationY: 0,
    cameraPose: { pos: [0.46, 2.02, -0.78], target: [0.46, 2.04, -2.49] },
  },
  supplyShelf: {
    id: 'supplyShelf',
    label: 'Art Supply Shelf',
    allowedTypes: ['Book', 'Trophy', 'LinkObject'],
    size: { width: 0.45, height: 0.28, depth: 0.24 },
    position: [-2.12, 1.18, 1.52],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.75, 1.25, 1.52], target: [-2.12, 1.18, 1.52] },
  },
  pedestal: {
    id: 'pedestal',
    label: 'Sculpture Pedestal',
    allowedTypes: ['Turntable', 'Trophy'],
    size: { width: 0.44, height: 0.5, depth: 0.44 },
    position: [-0.08, 0.82, 1.65],
    rotationY: 0,
    cameraPose: { pos: [1.15, 1.45, 2.8], target: [-0.08, 1.0, 1.65] },
  },
};

export const moods = ['golden', 'sunset', 'night'];

/** @type {import('../../core/store.js').ShowcaseItem[]} */
export const defaultSampleItems = [
  {
    id: 'sample-artist-easel',
    type: 'Canvas',
    title: 'Crimson Summer Study',
    description: 'Large original procedural painting mounted on the wooden studio easel.',
    tags: ['Sample', 'Acrylic', 'Original'],
    media: { kind: 'none' },
    meta: { accent: '#e84c38', style: 'painting' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-turntable',
    type: 'Turntable',
    title: 'Terracotta Knot Form',
    description: 'Rotating clay and brass sculptural study displayed on the gallery pedestal.',
    tags: ['Sample', 'Sculpture', '3D'],
    media: { kind: 'none' },
    meta: {},
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f1',
    type: 'Frame',
    title: 'Portrait in Ochre',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#d87e4b', style: 'painting' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f2',
    type: 'Frame',
    title: 'Sketch Study I',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#798b7c' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f3',
    type: 'Frame',
    title: 'Warm Light Study',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#cfa052' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f4',
    type: 'Frame',
    title: 'Evening Form',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#567892', style: 'painting' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f5',
    type: 'Frame',
    title: 'Desert Horizon',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#c86a42', style: 'painting' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f6',
    type: 'Frame',
    title: 'Sunlit Stillness',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#e2a148' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f7',
    type: 'Frame',
    title: 'Cobalt Breeze',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#4876a8', style: 'painting' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-artist-f8',
    type: 'Frame',
    title: 'Botanical Canopy',
    tags: ['Sample'],
    media: { kind: 'none' },
    meta: { accent: '#52875b', style: 'painting' },
    sample: true,
    status: 'ready',
  },
];

export const defaultPlacements = [
  { slotId: 'easel', itemId: 'sample-artist-easel' },
  { slotId: 'pedestal', itemId: 'sample-artist-turntable' },
  { slotId: 'frame1', itemId: 'sample-artist-f1' },
  { slotId: 'frame2', itemId: 'sample-artist-f2' },
  { slotId: 'frame3', itemId: 'sample-artist-f3' },
  { slotId: 'frame4', itemId: 'sample-artist-f4' },
  { slotId: 'frame5', itemId: 'sample-artist-f5' },
  { slotId: 'frame6', itemId: 'sample-artist-f6' },
  { slotId: 'frame7', itemId: 'sample-artist-f7' },
  { slotId: 'frame8', itemId: 'sample-artist-f8' },
];

/**
 * Builds the Artist Studio / Gallery template with easel, 8 wall frame slots, red round rug, and merged geometry.
 * @param {{ roomId?: string, hasDoorOnBack?: boolean, palette?: Record<string, number> }} [ctx]
 */
export function build(ctx = {}) {
  const hasDoorOnBack = ctx.hasDoorOnBack ?? false;
  const mats = createMaterialPalette({
    wallColor: 0xf0ebe3,
    trimColor: 0xf7f2eb,
    slabColor: 0x3b3532,
    floorTint: 0xebc99e,
    accentLed: 0xf4b562,
    ...ctx.palette,
  });

  const group = new THREE.Group();
  group.name = `room-${ctx.roomId || 'artistStudio'}`;

  const lowerWalls = new THREE.Group();
  const upperWalls = new THREE.Group();
  const cutawayCaps = new THREE.Group();
  cutawayCaps.visible = false;
  const upperSlotGroup = new THREE.Group();
  group.add(lowerWalls, upperWalls, cutawayCaps, upperSlotGroup);

  const cutH = 1.46;
  const wallH = 3.45;
  const wallT = 0.22;

  // 1. Cutaway Slab & Warm Oak Floor
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.16, 5.26), mats.dioramaSlab);
  baseSlab.position.set(-0.09, -0.082, -0.09);
  group.add(enableShadows(baseSlab, true, true));

  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.02, 0.016, 5.02), mats.oakFloor);
  floor.position.set(-0.01, -0.004, -0.01);
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Merged Static Cutaway Gallery Walls
  /** @type {THREE.Mesh[]} */
  const wallLowMeshes = [];
  /** @type {THREE.Mesh[]} */
  const wallUpMeshes = [];
  /** @type {THREE.Mesh[]} */
  const capMeshes = [];

  function pushWall(x, z, w, d, maxH = wallH) {
    const lowH = Math.min(cutH, maxH);
    const ml = new THREE.Mesh(new THREE.BoxGeometry(w, lowH, d), mats.plasterWall);
    ml.position.set(x, lowH * 0.5, z);
    wallLowMeshes.push(ml);
    if (maxH > cutH) {
      const mu = new THREE.Mesh(new THREE.BoxGeometry(w, maxH - cutH, d), mats.plasterWall);
      mu.position.set(x, cutH + (maxH - cutH) * 0.5, z);
      wallUpMeshes.push(mu);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, 0.03, d + 0.01), mats.plasterTrim);
      cap.position.set(x, cutH + 0.015, z);
      capMeshes.push(cap);
    }
  }

  // Left solid gallery wall
  pushWall(-2.61, -0.09, wallT, 5.26);

  // Back gallery wall (with optional doorway at X = +1.48 .. +2.28 connecting up to Lounge)
  if (hasDoorOnBack) {
    pushWall(-0.62, -2.61, 4.2, wallT);
    pushWall(2.41, -2.61, 0.26, wallT);
    const doorHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, wallH - 2.15, wallT),
      mats.plasterWall
    );
    doorHead.position.set(1.88, 2.15 + (wallH - 2.15) * 0.5, -2.61);
    wallUpMeshes.push(doorHead);
  } else {
    pushWall(-0.09, -2.61, 5.26, wallT);
  }

  lowerWalls.add(mergeStaticMeshes(wallLowMeshes, mats.plasterWall));
  upperWalls.add(mergeStaticMeshes(wallUpMeshes, mats.plasterWall));
  cutawayCaps.add(mergeStaticMeshes(capMeshes, mats.plasterTrim));

  // 3. Bold Red Round Accent Rug (matching painter reference)
  const redRug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.016, 36),
    new THREE.MeshStandardMaterial({ color: 0xa61c17, roughness: 0.92 })
  );
  redRug.position.set(-0.78, 0.012, -0.42);
  redRug.receiveShadow = true;
  group.add(redRug);

  // 4. Merged Warm Plywood L-Desk & Supply Bookcase
  const deskY = 0.82;
  const plyMat = mats.walnut;
  /** @type {THREE.Mesh[]} */
  const woodMeshes = [];

  // L-desk surfaces
  const deskWingL = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 2.18), plyMat);
  deskWingL.position.set(-2.12, deskY - 0.02, -1.24);
  const deskWingR = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.04, 0.72), plyMat);
  deskWingR.position.set(-0.78, deskY - 0.02, -2.14);
  woodMeshes.push(deskWingL, deskWingR);

  // Drawer unit + right support leg
  const deskDrawers = new THREE.Mesh(new THREE.BoxGeometry(0.5, deskY - 0.04, 0.62), plyMat);
  deskDrawers.position.set(-2.12, (deskY - 0.04) * 0.5, -0.5);
  const deskLegR = new THREE.Mesh(new THREE.BoxGeometry(0.06, deskY - 0.04, 0.62), plyMat);
  deskLegR.position.set(0.16, (deskY - 0.04) * 0.5, -2.14);
  woodMeshes.push(deskDrawers, deskLegR);

  // Left 2x3 open oak supply bookcase (Z = 0.96 .. 2.08, X = -2.44 .. -1.82)
  const sbX = -2.12;
  const sbZ = 1.52;
  const sbW = 1.12;
  const sbD = 0.52;
  const sbH = 1.16;
  [0.02, 0.4, 0.78, sbH].forEach((py) => {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(sbD, 0.032, sbW), plyMat);
    sh.position.set(sbX, py, sbZ);
    woodMeshes.push(sh);
  });
  [-0.54, 0, 0.54].forEach((dz) => {
    const v = new THREE.Mesh(new THREE.BoxGeometry(sbD, sbH, 0.032), plyMat);
    v.position.set(sbX, sbH * 0.5, sbZ + dz);
    woodMeshes.push(v);
  });

  // Timber A-frame Easel Stand at (1.14, 0, 0.56) rotated -0.78 rad
  const easelPos = new THREE.Vector3(1.14, 0, 0.56);
  const easelGroup = new THREE.Group();
  easelGroup.position.copy(easelPos);
  easelGroup.rotation.y = -0.78;
  const easelMat = new THREE.MeshStandardMaterial({ color: 0xb67b4d, roughness: 0.6 });
  /** @type {THREE.Mesh[]} */
  const easelBars = [];
  const legLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.85, 0.045), easelMat);
  legLeft.position.set(-0.26, 0.9, 0.02);
  legLeft.rotation.z = -0.14;
  legLeft.rotation.x = -0.14;
  const legRight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.85, 0.045), easelMat);
  legRight.position.set(0.26, 0.9, 0.02);
  legRight.rotation.z = 0.14;
  legRight.rotation.x = -0.14;
  const legRear = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.75, 0.045), easelMat);
  legRear.position.set(0, 0.82, -0.36);
  legRear.rotation.x = 0.34;
  const trayBar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.045, 0.09), easelMat);
  trayBar.position.set(0, 0.72, 0.04);
  easelBars.push(legLeft, legRight, legRear, trayBar);
  easelGroup.add(mergeStaticMeshes(easelBars, easelMat));

  // Artist stool + paint tray table beside easel
  const stoolTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.036, 0.32), easelMat);
  stoolTop.position.set(-0.62, 0.48, 0.42);
  const stoolLegA = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.48, 0.3), easelMat);
  stoolLegA.position.set(-0.76, 0.24, 0.42);
  const stoolLegB = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.48, 0.3), easelMat);
  stoolLegB.position.set(-0.48, 0.24, 0.42);
  easelGroup.add(mergeStaticMeshes([stoolTop, stoolLegA, stoolLegB], easelMat));

  // Spare unmounted blank canvases leaning behind easel
  const spareCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.95, 0.032), mats.creamCeramic);
  spareCanvas.position.set(0.18, 0.48, -0.32);
  spareCanvas.rotation.x = -0.14;
  easelGroup.add(enableShadows(spareCanvas));

  group.add(mergeStaticMeshes(woodMeshes, plyMat), easelGroup);

  // 5. Instanced Books in Supply Bookcase (1 draw call!)
  const bookGeo = new THREE.BoxGeometry(0.18, 0.23, 0.036);
  const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  const bookInst = new THREE.InstancedMesh(bookGeo, bookMat, 16);
  const dummy = new THREE.Object3D();
  const rng = seededRng(842);
  const colors = [0x4c5a65, 0x9e5344, 0xd8c3a5, 0x3b3838, 0x6c7c66];
  let bi = 0;
  for (let shelf = 0; shelf < 2; shelf++) {
    const by = shelf === 0 ? 0.14 : 0.52;
    for (let k = 0; k < 8; k++) {
      dummy.position.set(sbX + 0.06, by, sbZ - 0.44 + k * 0.044 + (k >= 4 ? 0.34 : 0));
      dummy.rotation.set((rng() - 0.5) * 0.08, 0, 0);
      dummy.updateMatrix();
      bookInst.setMatrixAt(bi, dummy.matrix);
      bookInst.setColorAt(bi, new THREE.Color(colors[bi % colors.length]));
      bi++;
    }
  }
  bookInst.instanceMatrix.needsUpdate = true;
  if (bookInst.instanceColor) bookInst.instanceColor.needsUpdate = true;
  group.add(bookInst);

  // 6. Desk Monitor + Sketch Stand + Articulated Task Lamp + White Drafting Chair
  const deskMon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.68), mats.monitorFrame);
  deskMon.position.set(-2.22, deskY + 0.28, -1.24);
  const deskMonFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.38),
    new THREE.MeshBasicMaterial({ map: createCodeScreenTexture('Canvas Studio', 710, '#f4b562') })
  );
  deskMonFace.rotation.y = Math.PI * 0.5;
  deskMonFace.position.set(-2.203, deskY + 0.28, -1.24);
  group.add(enableShadows(deskMon), deskMonFace);

  // Articulated dark task lamp on left desk corner
  const taskLamp = new THREE.Group();
  taskLamp.position.set(-2.12, deskY, -0.34);
  const lampStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.02, 0.48, 8),
    mats.charcoalMat
  );
  lampStem.position.y = 0.24;
  const lampHead = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.12, 14), mats.charcoalMat);
  lampHead.position.set(0.12, 0.46, -0.1);
  lampHead.rotation.z = 0.65;
  lampHead.name = 'interactive-desk-lamp';
  taskLamp.add(enableShadows(lampStem), enableShadows(lampHead));
  group.add(taskLamp);

  // Simple white shell drafting chair
  const shellChair = new THREE.Group();
  shellChair.position.set(-1.12, 0, -1.16);
  shellChair.rotation.y = Math.PI * 0.35;
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.4), mats.whiteMatte);
  cSeat.position.y = 0.46;
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.04), mats.whiteMatte);
  cBack.position.set(0, 0.65, 0.19);
  cBack.rotation.x = -0.14;
  const cLegs = [];
  [
    [-0.17, -0.16],
    [0.17, -0.16],
    [-0.17, 0.16],
    [0.17, 0.16],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.46, 8), mats.chrome);
    leg.position.set(lx, 0.23, lz);
    cLegs.push(leg);
  });
  shellChair.add(enableShadows(cSeat), enableShadows(cBack), mergeStaticMeshes(cLegs, mats.chrome));
  group.add(shellChair);

  // 7. Gallery Sculpture Pedestal (under pedestal slot at -0.08, 0, 1.65)
  const pedColumn = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.82, 0.44), mats.plasterTrim);
  pedColumn.position.set(-0.08, 0.41, 1.65);
  group.add(enableShadows(pedColumn));

  // 8. Interior Point Lights (3 <= budget 4)
  const galleryFill = new THREE.PointLight(0xffe6c7, 1.25, 5.2, 1.5);
  galleryFill.position.set(-0.45, 2.35, -0.8);
  const easelSpot = new THREE.PointLight(0xffdca6, 1.45, 3.6, 1.6);
  easelSpot.position.set(0.45, 2.1, 1.05);
  const deskLampLight = new THREE.PointLight(0xffcb85, 1.15, 2.8, 1.6);
  deskLampLight.position.set(-1.85, 1.35, -0.5);
  group.add(galleryFill, easelSpot, deskLampLight);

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

    const isUpperWallFrame = def.id.startsWith('frame');
    (isUpperWallFrame ? upperSlotGroup : group).add(anchor);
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
    upperSlotGroup.visible = isFull;

    group.traverse((o) => {
      const m = /** @type {THREE.Mesh} */ (o);
      if (m.isMesh) {
        m.castShadow = isFull ? (origShadow.get(m) ?? false) : false;
        m.receiveShadow = isFull || isOverview;
      }
    });

    if (isNeighbor) {
      galleryFill.intensity = 0;
      easelSpot.intensity = 0;
      deskLampLight.intensity = 0;
    }
  }

  /**
   * @param {{ lampBoost: number }} moodConfig
   * @param {boolean} lampsOn
   * @param {boolean} isOverview
   */
  function applyLighting(moodConfig, lampsOn, isOverview) {
    if (qualityMode === 'neighbor') return;
    const scale = isOverview ? 0.4 : 1.0;
    const boost = lampsOn ? moodConfig.lampBoost * scale : 0;

    galleryFill.intensity = 1.25 * boost;
    easelSpot.intensity = 1.45 * boost;
    deskLampLight.intensity = lampEnabled ? 1.15 * boost : 0;
  }

  /** @param {string} interactiveId */
  function toggleBuiltIn(interactiveId) {
    if (interactiveId === 'interactive-desk-lamp') {
      lampEnabled = !lampEnabled;
      deskLampLight.visible = lampEnabled;
      return `Studio task lamp ${lampEnabled ? 'on' : 'off'}`;
    }
    return null;
  }

  /** @param {number} dt */
  function update(dt) {
    // Rotate any Turntable sculpture mounted on pedestal
    const ped = slotAnchors.pedestal;
    if (ped) {
      ped.traverse((child) => {
        if (child.userData.isTurntable) {
          child.rotation.y += dt * 0.55;
        }
      });
    }
  }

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
      mushroomLight: easelSpot,
      candleLight: null,
      ledLights: [galleryFill],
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
