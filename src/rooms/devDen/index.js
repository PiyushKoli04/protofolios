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
import { buildErgonomicChair } from '../_shared/chair.js';
import { createBroadLeafPlant } from '../_shared/plants.js';

/**
 * @typedef {import('../lounge/index.js').SlotDefinition} SlotDefinition
 * @typedef {import('../lounge/index.js').RoomQualityMode} RoomQualityMode
 */

export const meta = {
  id: 'devDen',
  name: 'Developer Den',
  description:
    'Slate & walnut coding study with acoustic slat backdrop, tower workstation, dual displays, and shelf repo deck',
  cameraPresets: {
    isometric: {
      pos: /** @type {[number, number, number]} */ ([7.8, 6.35, 7.8]),
      target: /** @type {[number, number, number]} */ ([-0.1, 1.32, -0.1]),
    },
    desk: {
      pos: /** @type {[number, number, number]} */ ([1.55, 1.98, 2.15]),
      target: /** @type {[number, number, number]} */ ([-0.35, 1.18, -2.05]),
    },
    window: {
      pos: /** @type {[number, number, number]} */ ([2.2, 2.0, 2.35]),
      target: /** @type {[number, number, number]} */ ([-1.85, 1.25, -0.4]),
    },
    nook: {
      pos: /** @type {[number, number, number]} */ ([2.25, 2.05, 2.75]),
      target: /** @type {[number, number, number]} */ ([-1.85, 1.85, -1.6]),
    },
  },
};

/** @type {Record<string, SlotDefinition>} */
export const slots = {
  monitor: {
    id: 'monitor',
    label: 'Primary IDE Monitor',
    allowedTypes: ['Screen', 'Repos', 'Frame'],
    size: { width: 1.36, height: 0.62, depth: 0.04 },
    position: [-0.28, 1.34, -2.14],
    rotationY: 0,
    cameraPose: { pos: [-0.28, 1.38, -0.58], target: [-0.28, 1.34, -2.14] },
  },
  wallGitHub: {
    id: 'wallGitHub',
    label: 'GitHub Metrics Board',
    allowedTypes: ['GitHubWall', 'Frame', 'Certificate'],
    size: { width: 0.92, height: 0.62, depth: 0.04 },
    position: [-0.28, 2.32, -2.47],
    rotationY: 0,
    cameraPose: { pos: [-0.28, 2.24, -0.78], target: [-0.28, 2.32, -2.47] },
  },
  deskResume: {
    id: 'deskResume',
    label: 'Desk Architecture Dossier',
    allowedTypes: ['Resume', 'Book', 'RepoCard'],
    size: { width: 0.22, height: 0.25, depth: 0.08 },
    position: [0.82, 0.84, -1.94],
    rotationY: -0.25,
    cameraPose: { pos: [1.35, 1.36, -0.72], target: [0.82, 0.96, -1.94] },
  },
  shelfRepo1: {
    id: 'shelfRepo1',
    label: 'Shelf Repo Showcase A',
    allowedTypes: ['RepoCard', 'Book', 'LinkObject', 'Trophy'],
    size: { width: 0.22, height: 0.26, depth: 0.14 },
    position: [-2.18, 1.72, -1.2],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.68, 1.76, -1.2], target: [-2.18, 1.78, -1.2] },
  },
  shelfRepo2: {
    id: 'shelfRepo2',
    label: 'Shelf Repo Showcase B',
    allowedTypes: ['LinkObject', 'Book', 'Trophy', 'RepoCard'],
    size: { width: 0.22, height: 0.26, depth: 0.14 },
    position: [-2.18, 2.3, -0.6],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.68, 2.28, -0.6], target: [-2.18, 2.32, -0.6] },
  },
};

export const moods = ['golden', 'sunset', 'night'];

/** @type {import('../../core/store.js').ShowcaseItem[]} */
export const defaultSampleItems = [
  {
    id: 'sample-dev-ide',
    type: 'Screen',
    title: 'Distributed Query Engine',
    description:
      'Live profiling dashboard & query planner sample. Click Edit House to swap in your project screenshots or repo links.',
    tags: ['Sample', 'Systems', 'TypeScript'],
    media: { kind: 'none' },
    meta: { accent: '#5be0b6' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-dev-github',
    type: 'GitHubWall',
    title: 'Annual Commit Telemetry',
    description: 'Contribution heatmap & release milestone board mounted above the coding desk.',
    tags: ['Sample', 'Open Source', 'Telemetry'],
    media: { kind: 'none' },
    meta: { accent: '#7ab8ff' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-dev-resume',
    type: 'Resume',
    title: 'Staff Systems CV (Sample)',
    description: 'Technical leadership & distributed systems résumé folio kept within easy reach.',
    tags: ['Sample', 'Resume'],
    media: { kind: 'none' },
    meta: { accent: '#e49d56' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-dev-repo1',
    type: 'RepoCard',
    title: 'ZeroCopy Mesh SDK',
    description: 'Pinned repository card featuring benchmark notes and API design guide.',
    tags: ['Sample', 'WebGL', 'SDK'],
    media: { kind: 'none' },
    meta: { accent: '#6ec4a8' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-dev-repo2',
    type: 'LinkObject',
    title: 'Engineering Notes Blog',
    description: 'Deep-dive essays on frame budgets, lockstep networking, and local-first tools.',
    tags: ['Sample', 'Writing'],
    media: { kind: 'none' },
    meta: { accent: '#df8c5b' },
    sample: true,
    status: 'ready',
  },
];

export const defaultPlacements = [
  { slotId: 'monitor', itemId: 'sample-dev-ide' },
  { slotId: 'wallGitHub', itemId: 'sample-dev-github' },
  { slotId: 'deskResume', itemId: 'sample-dev-resume' },
  { slotId: 'shelfRepo1', itemId: 'sample-dev-repo1' },
  { slotId: 'shelfRepo2', itemId: 'sample-dev-repo2' },
];

/**
 * Builds the Developer Den template under strict triangle/draw-call/light budgets.
 * @param {{ roomId?: string, hasDoorOnLeft?: boolean, hasDoorOnBack?: boolean, palette?: Record<string, number> }} [ctx]
 */
export function build(ctx = {}) {
  const hasDoorOnLeft = ctx.hasDoorOnLeft ?? false;
  const hasDoorOnBack = ctx.hasDoorOnBack ?? false;
  const mats = createMaterialPalette({
    wallColor: 0x2c313a,
    trimColor: 0x3b424d,
    slabColor: 0x20242a,
    floorTint: 0xd5ab80,
    accentLed: 0x56d8b0,
    ...ctx.palette,
  });

  const group = new THREE.Group();
  group.name = `room-${ctx.roomId || 'devDen'}`;

  const lowerWalls = new THREE.Group();
  const upperWalls = new THREE.Group();
  const cutawayCaps = new THREE.Group();
  cutawayCaps.visible = false;
  const upperSlotGroup = new THREE.Group();
  group.add(lowerWalls, upperWalls, cutawayCaps, upperSlotGroup);

  const cutH = 1.46;
  const wallH = 3.45;
  const wallT = 0.22;

  // 1. Cutaway slab + oak planks
  const slab = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.16, 5.26), mats.dioramaSlab);
  slab.position.set(-0.09, -0.082, -0.09);
  group.add(enableShadows(slab, true, true));

  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.02, 0.016, 5.02), mats.oakFloor);
  floor.position.set(-0.01, -0.004, -0.01);
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Merged Cutaway Walls with left & back doorway openings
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

  // Acoustic walnut slats on back wall (merged into 1 draw call)
  /** @type {THREE.Mesh[]} */
  const slatMeshes = [];
  for (let i = 0; i < 16; i++) {
    const sx = -1.6 + i * 0.175;
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, wallH - cutH - 0.15, 0.03),
      mats.walnut
    );
    slat.position.set(sx, cutH + (wallH - cutH - 0.15) * 0.5, -2.49);
    slatMeshes.push(slat);
  }
  upperWalls.add(mergeStaticMeshes(slatMeshes, mats.walnut));

  // 3. Navy Slate Woven Area Rug
  const navyRugMat = new THREE.MeshStandardMaterial({ color: 0x2a394a, roughness: 0.92 });
  const areaRug = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.016, 2.25), navyRugMat);
  areaRug.position.set(0.25, 0.012, 0.18);
  areaRug.receiveShadow = true;
  group.add(areaRug);

  // 4. Merged Standing / L-Workstation Desk
  const deskY = 0.82;
  /** @type {THREE.Mesh[]} */
  const woodParts = [];
  /** @type {THREE.Mesh[]} */
  const frameDarkParts = [];

  const mainTop = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.045, 0.86), mats.walnut);
  mainTop.position.set(-0.22, deskY - 0.022, -2.04);
  const sideTop = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.045, 1.38), mats.walnut);
  sideTop.position.set(1.04, deskY - 0.022, -1.62);
  const shelf1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 1.6), mats.walnut);
  shelf1.position.set(-2.34, 1.66, -1.2);
  const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 1.45), mats.walnut);
  shelf2.position.set(-2.34, 2.24, -0.75);
  woodParts.push(mainTop, sideTop);
  group.add(enableShadows(mergeStaticMeshes(woodParts, mats.walnut), true, true));

  const upperShelfGroup = enableShadows(
    mergeStaticMeshes([shelf1, shelf2], mats.walnut),
    true,
    true
  );
  upperWalls.add(upperShelfGroup);

  const legPositions = [
    [-1.46, -2.35],
    [-1.46, -1.7],
    [1.32, -2.28],
    [1.32, -1.0],
    [0.72, -1.0],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, deskY - 0.04, 0.05), mats.charcoalMat);
    leg.position.set(lx, (deskY - 0.04) * 0.5, lz);
    frameDarkParts.push(leg);
  }
  const pcChassis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.44), mats.charcoalMat);
  pcChassis.position.set(-1.24, deskY + 0.24, -2.02);
  const kbTray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.16), mats.charcoalMat);
  kbTray.position.set(-0.28, deskY + 0.01, -1.82);
  const padMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.008, 0.34), mats.charcoalMat);
  padMesh.position.set(-0.24, deskY + 0.004, -1.86);
  const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.08), mats.charcoalMat);
  monitorStand.position.set(-0.28, deskY + 0.09, -2.28);
  frameDarkParts.push(pcChassis, kbTray, padMesh, monitorStand);

  // Secondary vertical terminal screen bezel
  const sideDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.58, 0.025), mats.charcoalMat);
  sideDisplay.position.set(-0.98, deskY + 0.36, -2.06);
  sideDisplay.rotation.y = 0.28;
  frameDarkParts.push(sideDisplay);
  group.add(enableShadows(mergeStaticMeshes(frameDarkParts, mats.charcoalMat), true, true));

  const sideScreenTex = createCodeScreenTexture('DEV SHELL // LOGS', 904, '#56d8b0');
  const sideScreenMat = new THREE.MeshStandardMaterial({
    map: sideScreenTex,
    emissive: 0xffffff,
    emissiveMap: sideScreenTex,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  const sideScreenFace = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.54), sideScreenMat);
  sideScreenFace.position.set(-0.975, deskY + 0.36, -2.044);
  sideScreenFace.rotation.y = 0.28;
  group.add(sideScreenFace);

  // Subtle status LED strip along PC tower & desk underglow
  const statusMat = new THREE.MeshStandardMaterial({
    color: 0x74ffd4,
    emissive: 0x45dba8,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const towerLed = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.02), statusMat);
  towerLed.position.set(-1.12, deskY + 0.24, -1.8);
  const deskLed = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.018, 0.02), statusMat);
  deskLed.position.set(-0.22, deskY - 0.05, -2.44);
  deskLed.userData.interactiveId = 'interactive-dev-led';
  group.add(towerLed, deskLed);

  // Desk Task Lamp (interactive)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(1.18, deskY, -2.14);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 14), mats.charcoalMat);
  lBase.position.y = 0.015;
  const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), mats.charcoalMat);
  lStem.position.y = 0.22;
  const lShade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 14), mats.terracotta);
  lShade.position.set(-0.08, 0.42, 0.06);
  lShade.rotation.z = 0.45;
  lampGroup.add(lBase, lStem, lShade);
  lampGroup.traverse((o) => {
    o.userData.interactiveId = 'interactive-dev-lamp';
  });
  group.add(lampGroup);

  // 5. Ergonomic Chair + Potted Snake Plant + Shelf Book InstancedMesh
  const chair = buildErgonomicChair(mats);
  chair.position.set(-0.22, 0, -1.16);
  chair.rotation.y = Math.PI * 0.92;
  group.add(chair);

  const cornerPlant = createBroadLeafPlant({
    potMat: mats.creamCeramic,
    leafMat: mats.leafRich,
    leafLightMat: mats.leafLight,
    soilMat: mats.soil,
    seed: 511,
  });
  cornerPlant.position.set(-2.12, 0, -2.02);
  group.add(cornerPlant);

  const bookGeo = new THREE.BoxGeometry(0.18, 0.24, 0.046);
  const bookMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const booksInst = new THREE.InstancedMesh(bookGeo, bookMat, 12);
  const rng = seededRng(884);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const bookPalette = [0x4c7c73, 0xd87a4e, 0x3b4d63, 0xd4a45a, 0x7b5e7b];
  for (let i = 0; i < 12; i++) {
    const rowTop = i >= 6;
    const idxInRow = rowTop ? i - 6 : i;
    dummy.position.set(
      -2.32,
      (rowTop ? 2.26 : 1.68) + 0.12,
      (rowTop ? -1.2 : -1.78) + idxInRow * 0.065
    );
    dummy.rotation.set(0, 0, (rng() - 0.5) * 0.05);
    dummy.updateMatrix();
    booksInst.setMatrixAt(i, dummy.matrix);
    col.setHex(bookPalette[Math.floor(rng() * bookPalette.length)]);
    booksInst.setColorAt(i, col);
  }
  booksInst.instanceMatrix.needsUpdate = true;
  if (booksInst.instanceColor) booksInst.instanceColor.needsUpdate = true;
  upperWalls.add(booksInst);

  // 6. Lighting (3 PointLights max)
  const keyFill = new THREE.PointLight(0xd9e8ff, 1.25, 7.2, 1.8);
  keyFill.position.set(-0.2, 2.45, -0.45);
  const deskLampLight = new THREE.PointLight(0xffcc88, 1.45, 4.4, 2.0);
  deskLampLight.position.set(1.06, 1.24, -2.06);
  const ledLight = new THREE.PointLight(0x62f2c8, 1.1, 4.5, 2.0);
  ledLight.position.set(-0.22, 0.92, -2.2);
  group.add(keyFill, deskLampLight, ledLight);

  // 7. Showcase Slot Anchors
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
  let lampOn = true;
  let ledOn = true;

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
      keyFill.intensity = 0;
      deskLampLight.intensity = 0;
      ledLight.intensity = 0;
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
    keyFill.intensity = 1.2 * boost;
    deskLampLight.intensity = lampOn ? 1.45 * boost : 0;
    ledLight.intensity = ledOn ? 1.05 * boost : 0;
  }

  /** @param {string} interactiveId */
  function toggleBuiltIn(interactiveId) {
    if (interactiveId === 'interactive-dev-lamp') {
      lampOn = !lampOn;
      deskLampLight.visible = lampOn;
      return `Desk lamp ${lampOn ? 'on' : 'off'}`;
    }
    if (interactiveId === 'interactive-dev-led') {
      ledOn = !ledOn;
      ledLight.visible = ledOn;
      statusMat.emissiveIntensity = ledOn ? 1.4 : 0.08;
      return `Rig accent strip ${ledOn ? 'on' : 'off'}`;
    }
    return null;
  }

  /** @param {number} _dt @param {number} [elapsed] */
  function update(_dt, elapsed = 0) {
    if (ledOn) {
      statusMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 2.2) * 0.25;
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
      mushroomLight: keyFill,
      candleLight: null,
      ledLights: [ledLight],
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
