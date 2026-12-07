// @ts-check
import * as THREE from 'three';
import { disposeObject3D, enableShadows, mergeStaticMeshes } from '../../engine/helpers.js';
import { createMaterialPalette } from '../../engine/materials.js';
import { createBroadLeafPlant } from '../_shared/plants.js';

/**
 * @typedef {import('../lounge/index.js').SlotDefinition} SlotDefinition
 * @typedef {import('../lounge/index.js').RoomQualityMode} RoomQualityMode
 */

export const meta = {
  id: 'certificateHall',
  name: 'Trophy Hall',
  description:
    'Warm museum gallery & certificate wing with crimson runner rug, marble-brass plinths, and alcove spotlights',
  cameraPresets: {
    isometric: {
      pos: /** @type {[number, number, number]} */ ([7.8, 6.35, 7.8]),
      target: /** @type {[number, number, number]} */ ([-0.1, 1.32, -0.1]),
    },
    desk: {
      pos: /** @type {[number, number, number]} */ ([2.2, 2.15, 2.2]),
      target: /** @type {[number, number, number]} */ ([0, 1.15, -0.1]),
    },
    window: {
      pos: /** @type {[number, number, number]} */ ([1.9, 2.1, 2.4]),
      target: /** @type {[number, number, number]} */ ([-2.2, 1.9, -0.5]),
    },
    nook: {
      pos: /** @type {[number, number, number]} */ ([0.3, 2.2, 2.8]),
      target: /** @type {[number, number, number]} */ ([-0.4, 2.05, -2.3]),
    },
  },
};

/** @type {Record<string, SlotDefinition>} */
export const slots = {
  cert1: {
    id: 'cert1',
    label: 'Honor Plaque 1',
    allowedTypes: ['Certificate', 'Frame', 'Resume'],
    size: { width: 0.72, height: 0.54, depth: 0.04 },
    position: [-2.47, 2.06, -1.45],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.85, 2.04, -1.45], target: [-2.47, 2.06, -1.45] },
  },
  cert2: {
    id: 'cert2',
    label: 'Honor Plaque 2',
    allowedTypes: ['Certificate', 'Frame'],
    size: { width: 0.72, height: 0.54, depth: 0.04 },
    position: [-2.47, 2.06, 0.15],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.85, 2.04, 0.15], target: [-2.47, 2.06, 0.15] },
  },
  cert3: {
    id: 'cert3',
    label: 'Center Crest 1',
    allowedTypes: ['Certificate', 'Frame'],
    size: { width: 0.76, height: 0.56, depth: 0.04 },
    position: [-1.18, 2.12, -2.47],
    rotationY: 0,
    cameraPose: { pos: [-1.18, 2.08, -0.78], target: [-1.18, 2.12, -2.47] },
  },
  cert4: {
    id: 'cert4',
    label: 'Center Crest 2',
    allowedTypes: ['Certificate', 'Frame'],
    size: { width: 0.76, height: 0.56, depth: 0.04 },
    position: [0.15, 2.12, -2.47],
    rotationY: 0,
    cameraPose: { pos: [0.15, 2.08, -0.78], target: [0.15, 2.12, -2.47] },
  },
  trophy1: {
    id: 'trophy1',
    label: 'Center Plinth Award',
    allowedTypes: ['Trophy', 'Turntable'],
    size: { width: 0.28, height: 0.34, depth: 0.28 },
    position: [-0.45, 1.06, -0.45],
    rotationY: 0.45,
    cameraPose: { pos: [0.95, 1.48, 0.95], target: [-0.45, 1.18, -0.45] },
  },
  trophy2: {
    id: 'trophy2',
    label: 'Left Plinth Award',
    allowedTypes: ['Trophy', 'Turntable'],
    size: { width: 0.26, height: 0.32, depth: 0.26 },
    position: [-1.72, 0.92, -0.65],
    rotationY: 0.65,
    cameraPose: { pos: [-0.35, 1.38, 0.55], target: [-1.72, 1.05, -0.65] },
  },
  trophy3: {
    id: 'trophy3',
    label: 'Right Plinth Award',
    allowedTypes: ['Trophy', 'Turntable'],
    size: { width: 0.26, height: 0.32, depth: 0.26 },
    position: [0.85, 0.92, -1.35],
    rotationY: -0.35,
    cameraPose: { pos: [1.45, 1.42, 0.15], target: [0.85, 1.05, -1.35] },
  },
  pedestalResume: {
    id: 'pedestalResume',
    label: 'Visitor Dossier Lectern',
    allowedTypes: ['Resume', 'Book', 'LinkObject'],
    size: { width: 0.24, height: 0.26, depth: 0.12 },
    position: [1.18, 0.96, 0.85],
    rotationY: -0.58,
    cameraPose: { pos: [1.95, 1.45, 1.85], target: [1.18, 1.08, 0.85] },
  },
};

export const moods = ['golden', 'sunset', 'night'];

/** @type {import('../../core/store.js').ShowcaseItem[]} */
export const defaultSampleItems = [
  {
    id: 'sample-hall-cert1',
    type: 'Certificate',
    title: 'Systems Architecture Honors',
    description: 'Sample certificate recognizing scalable real-time graphics & modular UI craft.',
    tags: ['Sample', 'Honors', 'Architecture'],
    media: { kind: 'none' },
    meta: { accent: '#c59643' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-hall-cert2',
    type: 'Certificate',
    title: 'Open Source Maintainer Award',
    description: 'Recognized for community tooling, documentation & accessible WebGL UX.',
    tags: ['Sample', 'Open Source'],
    media: { kind: 'none' },
    meta: { accent: '#5c8468' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-hall-cert3',
    type: 'Certificate',
    title: 'Design Engineering Fellowship',
    description: 'Cohort showcase certificate mounted cleanly on the center gallery wall.',
    tags: ['Sample', 'Design'],
    media: { kind: 'none' },
    meta: { accent: '#486892' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-hall-cert4',
    type: 'Certificate',
    title: 'Graphics Performance Citation',
    description: 'Milestone certification for sub-60k triangle low-latency scene engineering.',
    tags: ['Sample', 'WebGL', 'Performance'],
    media: { kind: 'none' },
    meta: { accent: '#a84f48' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-hall-trophy1',
    type: 'Trophy',
    title: 'Grand Jury Innovation Cup',
    description: 'Centerpiece brass trophy honoring creative engineering craft.',
    tags: ['Sample', 'Award'],
    media: { kind: 'none' },
    meta: { accent: '#f2c15a' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-hall-trophy2',
    type: 'Trophy',
    title: 'Hackathon Best UX Trophy',
    description: 'First place trophy for intuitive tactile browser interaction.',
    tags: ['Sample', 'Hackathon'],
    media: { kind: 'none' },
    meta: { accent: '#d8b470' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-hall-trophy3',
    type: 'Turntable',
    title: 'Kinetic Geometry Sculpture',
    description: 'Rotating centerpiece honoring creative coding and procedural form.',
    tags: ['Sample', 'Sculpture'],
    media: { kind: 'none' },
    meta: { accent: '#e08456' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-hall-lectern',
    type: 'Resume',
    title: 'Curriculum Vitae & Press Kit',
    description: 'Visitor guestbook & downloadable press folio on the entrance lectern.',
    tags: ['Sample', 'CV', 'Press'],
    media: { kind: 'none' },
    meta: { accent: '#983539' },
    sample: true,
    status: 'ready',
  },
];

export const defaultPlacements = [
  { slotId: 'cert1', itemId: 'sample-hall-cert1' },
  { slotId: 'cert2', itemId: 'sample-hall-cert2' },
  { slotId: 'cert3', itemId: 'sample-hall-cert3' },
  { slotId: 'cert4', itemId: 'sample-hall-cert4' },
  { slotId: 'trophy1', itemId: 'sample-hall-trophy1' },
  { slotId: 'trophy2', itemId: 'sample-hall-trophy2' },
  { slotId: 'trophy3', itemId: 'sample-hall-trophy3' },
  { slotId: 'pedestalResume', itemId: 'sample-hall-lectern' },
];

/**
 * Builds the Certificate & Trophy Hall template under strict budgets.
 * @param {{ roomId?: string, hasDoorOnLeft?: boolean, hasDoorOnBack?: boolean, palette?: Record<string, number> }} [ctx]
 */
export function build(ctx = {}) {
  const hasDoorOnLeft = ctx.hasDoorOnLeft ?? false;
  const hasDoorOnBack = ctx.hasDoorOnBack ?? false;
  const mats = createMaterialPalette({
    wallColor: 0xf2ebe0,
    trimColor: 0xf7f2ea,
    slabColor: 0x3b302a,
    floorTint: 0xe6c396,
    accentLed: 0xf0be62,
    ...ctx.palette,
  });

  const group = new THREE.Group();
  group.name = `room-${ctx.roomId || 'certificateHall'}`;

  const lowerWalls = new THREE.Group();
  const upperWalls = new THREE.Group();
  const cutawayCaps = new THREE.Group();
  cutawayCaps.visible = false;
  const upperSlotGroup = new THREE.Group();
  group.add(lowerWalls, upperWalls, cutawayCaps, upperSlotGroup);

  const cutH = 1.46;
  const wallH = 3.45;
  const wallT = 0.22;

  // 1. Cutaway slab & warm oak floor
  const slab = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.16, 5.26), mats.dioramaSlab);
  slab.position.set(-0.09, -0.082, -0.09);
  group.add(enableShadows(slab, true, true));

  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.02, 0.016, 5.02), mats.oakFloor);
  floor.position.set(-0.01, -0.004, -0.01);
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Merged Cutaway Gallery Walls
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

  if (hasDoorOnLeft) {
    pushWall(-2.61, -0.62, wallT, 4.2);
    pushWall(-2.61, 2.41, wallT, 0.26);
    const doorHeadL = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, wallH - 2.15, 0.8),
      mats.plasterWall
    );
    doorHeadL.position.set(-2.61, 2.15 + (wallH - 2.15) * 0.5, 1.88);
    wallUpMeshes.push(doorHeadL);
  } else {
    pushWall(-2.61, -0.09, wallT, 5.26);
  }

  if (hasDoorOnBack) {
    pushWall(-0.62, -2.61, 4.2, wallT);
    pushWall(2.41, -2.61, 0.26, wallT);
    const doorHeadB = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, wallH - 2.15, wallT),
      mats.plasterWall
    );
    doorHeadB.position.set(1.88, 2.15 + (wallH - 2.15) * 0.5, -2.61);
    wallUpMeshes.push(doorHeadB);
  } else {
    pushWall(-0.09, -2.61, 5.26, wallT);
  }

  lowerWalls.add(mergeStaticMeshes(wallLowMeshes, mats.plasterWall));
  upperWalls.add(mergeStaticMeshes(wallUpMeshes, mats.plasterWall));
  cutawayCaps.add(mergeStaticMeshes(capMeshes, mats.plasterTrim));

  // 3. Crimson Velvet Gallery Runner Rug
  const runnerMat = new THREE.MeshStandardMaterial({ color: 0x7d2326, roughness: 0.92 });
  const runner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.016, 1.65), runnerMat);
  runner.position.set(-0.25, 0.012, -0.45);
  runner.receiveShadow = true;
  group.add(runner);

  // 4. Merged Display Plinths, Lectern, and Wainscot Molding
  /** @type {THREE.Mesh[]} */
  const stonePlinths = [];
  /** @type {THREE.Mesh[]} */
  const woodParts = [];
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b05b,
    roughness: 0.28,
    metalness: 0.82,
  });
  /** @type {THREE.Mesh[]} */
  const plinthBrassParts = [];
  /** @type {THREE.Mesh[]} */
  const picLightParts = [];

  const plinthSpecs = [
    [-0.45, 1.06, -0.45, 0.58],
    [-1.72, 0.92, -0.65, 0.46],
    [0.85, 0.92, -1.35, 0.46],
  ];
  for (const [px, ph, pz, pw] of plinthSpecs) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(pw, ph - 0.06, pw), mats.plasterTrim);
    col.position.set(px, (ph - 0.06) * 0.5, pz);
    stonePlinths.push(col);

    const woodCap = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.04, 0.06, pw + 0.04), mats.walnut);
    woodCap.position.set(px, ph - 0.03, pz);
    woodParts.push(woodCap);

    const trimRing = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.05, 0.02, pw + 0.05), brassMat);
    trimRing.position.set(px, ph - 0.07, pz);
    plinthBrassParts.push(trimRing);
  }

  // Entrance Lectern Stand
  const lecternPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), mats.walnut);
  lecternPost.position.set(1.18, 0.46, 0.85);
  const lecternDeck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.34), mats.walnut);
  lecternDeck.position.set(1.18, 0.94, 0.85);
  lecternDeck.rotation.y = -0.58;
  const lecternBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.36), mats.plasterTrim);
  lecternBase.position.set(1.18, 0.025, 0.85);
  woodParts.push(lecternPost, lecternDeck);
  stonePlinths.push(lecternBase);

  group.add(enableShadows(mergeStaticMeshes(stonePlinths, mats.plasterTrim), true, true));
  group.add(enableShadows(mergeStaticMeshes(woodParts, mats.walnut), true, true));
  group.add(enableShadows(mergeStaticMeshes(plinthBrassParts, brassMat), true, true));

  // Miniature Brass Picture Lights above gallery frames (in upperWalls)
  for (const [lx, lz, rot] of [
    [-2.35, -1.45, Math.PI * 0.5],
    [-2.35, 0.15, Math.PI * 0.5],
    [-1.18, -2.35, 0],
    [0.15, -2.35, 0],
  ]) {
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 10), brassMat);
    shade.position.set(lx, 2.54, lz);
    shade.rotation.z = Math.PI * 0.5;
    if (rot !== 0) shade.rotation.y = rot;
    picLightParts.push(shade);
  }
  const mergedPicLights = enableShadows(mergeStaticMeshes(picLightParts, brassMat), true, true);
  mergedPicLights.userData.interactiveId = 'interactive-gallery-lights';
  upperWalls.add(mergedPicLights);

  // Corner Plant accent
  const plant = createBroadLeafPlant({
    potMat: mats.creamCeramic,
    leafMat: mats.leafRich,
    leafLightMat: mats.leafLight,
    soilMat: mats.soil,
    leafHeight: 0.44,
    seed: 619,
  });
  plant.position.set(-2.15, 0, -2.12);
  group.add(plant);

  // 5. Lighting (3 PointLights max)
  const galleryWash = new THREE.PointLight(0xffe9c2, 1.35, 8.2, 1.55);
  galleryWash.position.set(-0.35, 2.75, -0.35);
  const plinthSpot = new THREE.PointLight(0xffd78c, 1.3, 5.2, 1.8);
  plinthSpot.position.set(-0.45, 2.2, -0.45);
  const alcoveFill = new THREE.PointLight(0xffe0ad, 1.1, 6.0, 1.8);
  alcoveFill.position.set(-1.55, 2.25, -1.55);
  group.add(galleryWash, plinthSpot, alcoveFill);

  // 6. Slot Anchors
  /** @type {Record<string, THREE.Object3D>} */
  const slotAnchors = {};
  for (const [slotId, def] of Object.entries(slots)) {
    const anchor = new THREE.Group();
    anchor.name = `slot-${slotId}`;
    anchor.position.set(def.position[0], def.position[1], def.position[2]);
    anchor.rotation.y = def.rotationY;
    slotAnchors[slotId] = anchor;
    if (def.position[1] > cutH + 0.1) {
      upperSlotGroup.add(anchor);
    } else {
      group.add(anchor);
    }
  }

  let qualityMode = /** @type {RoomQualityMode} */ ('full');
  let lightsEnabled = true;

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
      galleryWash.intensity = 0;
      plinthSpot.intensity = 0;
      alcoveFill.intensity = 0;
    }
  }

  /**
   * @param {{ lampBoost: number }} moodConfig
   * @param {boolean} lampsOn
   * @param {boolean} isOverview
   */
  function applyLighting(moodConfig, lampsOn, isOverview) {
    if (qualityMode === 'neighbor') return;
    const scale = isOverview ? 0.42 : 1.0;
    const boost = lampsOn && lightsEnabled ? moodConfig.lampBoost * scale : 0;
    galleryWash.intensity = 1.35 * boost;
    plinthSpot.intensity = 1.25 * boost;
    alcoveFill.intensity = 1.05 * boost;
  }

  /** @param {string} interactiveId */
  function toggleBuiltIn(interactiveId) {
    if (interactiveId === 'interactive-gallery-lights') {
      lightsEnabled = !lightsEnabled;
      galleryWash.visible = lightsEnabled;
      plinthSpot.visible = lightsEnabled;
      alcoveFill.visible = lightsEnabled;
      return `Gallery picture lights ${lightsEnabled ? 'on' : 'off'}`;
    }
    return null;
  }

  /** @param {number} dt */
  function update(dt) {
    for (const key of ['trophy1', 'trophy2', 'trophy3']) {
      const anchor = slotAnchors[key];
      anchor?.traverse((child) => {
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
      deskLampLight: plinthSpot,
      mushroomLight: galleryWash,
      candleLight: null,
      ledLights: [alcoveFill],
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
