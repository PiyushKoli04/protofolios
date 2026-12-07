// @ts-check
import * as THREE from 'three';
import { disposeObject3D, enableShadows, mergeStaticMeshes } from '../../engine/helpers.js';
import { createMaterialPalette } from '../../engine/materials.js';
import { createEpoxyFloorTexture } from '../../engine/textures.js';

/**
 * @typedef {import('../lounge/index.js').SlotDefinition} SlotDefinition
 * @typedef {import('../lounge/index.js').RoomQualityMode} RoomQualityMode
 */

export const meta = {
  id: 'garage',
  name: 'Garage',
  description:
    'Epoxy floor maker bay with dual vehicle showcase bays, rolling tool chest, and heavy butcher-block workbench',
  cameraPresets: {
    isometric: {
      pos: /** @type {[number, number, number]} */ ([7.8, 6.35, 7.8]),
      target: /** @type {[number, number, number]} */ ([-0.1, 1.25, -0.1]),
    },
    desk: {
      pos: /** @type {[number, number, number]} */ ([1.55, 1.95, 1.85]),
      target: /** @type {[number, number, number]} */ ([-1.85, 1.1, -0.6]),
    },
    window: {
      pos: /** @type {[number, number, number]} */ ([2.3, 2.1, 3.1]),
      target: /** @type {[number, number, number]} */ ([0.45, 0.55, 0.35]),
    },
    nook: {
      pos: /** @type {[number, number, number]} */ ([1.9, 2.05, 2.3]),
      target: /** @type {[number, number, number]} */ ([-0.85, 1.9, -2.2]),
    },
  },
};

/** @type {Record<string, SlotDefinition>} */
export const slots = {
  'car-1': {
    id: 'car-1',
    label: 'Vehicle Bay 1',
    allowedTypes: ['Vehicle', 'Turntable'],
    size: { width: 1.1, height: 0.72, depth: 1.95 },
    position: [-0.42, 0.01, 0.35],
    rotationY: 0.16,
    cameraPose: { pos: [1.35, 1.25, 2.35], target: [-0.42, 0.35, 0.35] },
  },
  'car-2': {
    id: 'car-2',
    label: 'Vehicle Bay 2',
    allowedTypes: ['Vehicle', 'Turntable'],
    size: { width: 1.1, height: 0.72, depth: 1.95 },
    position: [1.18, 0.01, 0.35],
    rotationY: -0.14,
    cameraPose: { pos: [2.75, 1.25, 2.35], target: [1.18, 0.35, 0.35] },
  },
  workbench: {
    id: 'workbench',
    label: 'Workbench Showcase',
    allowedTypes: ['Trophy', 'Turntable', 'Book', 'LinkObject'],
    size: { width: 0.34, height: 0.36, depth: 0.34 },
    position: [-2.05, 0.92, -0.58],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.62, 1.48, -0.58], target: [-2.05, 1.05, -0.58] },
  },
  pegboardWall: {
    id: 'pegboardWall',
    label: 'Workbench Schematic',
    allowedTypes: ['Frame', 'Certificate', 'Screen'],
    size: { width: 0.78, height: 0.58, depth: 0.04 },
    position: [-2.44, 1.82, -0.58],
    rotationY: Math.PI * 0.5,
    cameraPose: { pos: [-0.72, 1.82, -0.58], target: [-2.44, 1.82, -0.58] },
  },
};

export const moods = ['golden', 'sunset', 'night'];

/** @type {import('../../core/store.js').ShowcaseItem[]} */
export const defaultSampleItems = [
  {
    id: 'sample-garage-car1',
    type: 'Vehicle',
    title: 'Rally Coupe Build (Sample)',
    description:
      'Custom suspension restoration & telemetry build parked in Bay 1. Swap paint tint or link a build log in Edit Mode.',
    tags: ['Sample', 'Restomod', 'Telemetry'],
    media: { kind: 'none' },
    meta: { accent: '#d8573b' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-garage-car2',
    type: 'Vehicle',
    title: 'Electric Roadster EV (Sample)',
    description: 'Prototype electric commuter chassis built cleanly in Bay 2.',
    tags: ['Sample', 'EV', 'CAD'],
    media: { kind: 'none' },
    meta: { accent: '#428f8b' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-garage-trophy',
    type: 'Trophy',
    title: 'Maker Fair Fabrication Prize',
    description: 'CNC aluminum precision gear award displayed on the butcher-block workbench.',
    tags: ['Sample', 'Fabrication'],
    media: { kind: 'none' },
    meta: { accent: '#ebb252' },
    sample: true,
    status: 'ready',
  },
  {
    id: 'sample-garage-blueprint',
    type: 'Frame',
    title: 'Chassis Suspension Blueprint',
    description: 'Clean schematic drawing pinned cleanly above the workbench pegboard.',
    tags: ['Sample', 'Schematic', 'Engineering'],
    media: { kind: 'none' },
    meta: { accent: '#4f9cd9' },
    sample: true,
    status: 'ready',
  },
];

export const defaultPlacements = [
  { slotId: 'car-1', itemId: 'sample-garage-car1' },
  { slotId: 'car-2', itemId: 'sample-garage-car2' },
  { slotId: 'workbench', itemId: 'sample-garage-trophy' },
  { slotId: 'pegboardWall', itemId: 'sample-garage-blueprint' },
];

/**
 * Builds the Garage template under strict budget constraints.
 * @param {{ roomId?: string, hasDoorOnLeft?: boolean, hasDoorOnBack?: boolean, palette?: Record<string, number> }} [ctx]
 */
export function build(ctx = {}) {
  const hasDoorOnLeft = ctx.hasDoorOnLeft ?? false;
  const hasDoorOnBack = ctx.hasDoorOnBack ?? false;
  const mats = createMaterialPalette({
    wallColor: 0xd5d2cb,
    trimColor: 0xe3dfd8,
    slabColor: 0x2f3338,
    accentLed: 0xf4c45c,
    ...ctx.palette,
  });

  const group = new THREE.Group();
  group.name = `room-${ctx.roomId || 'garage'}`;

  const lowerWalls = new THREE.Group();
  const upperWalls = new THREE.Group();
  const cutawayCaps = new THREE.Group();
  cutawayCaps.visible = false;
  const upperSlotGroup = new THREE.Group();
  group.add(lowerWalls, upperWalls, cutawayCaps, upperSlotGroup);

  const cutH = 1.46;
  const wallH = 3.45;
  const wallT = 0.22;

  // 1. Cutaway slab + speckled concrete epoxy floor
  const slab = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.16, 5.26), mats.dioramaSlab);
  slab.position.set(-0.09, -0.082, -0.09);
  group.add(enableShadows(slab, true, true));

  const epoxyTex = createEpoxyFloorTexture('#3a3f46', '#d8a648');
  const epoxyFloorMat = new THREE.MeshStandardMaterial({
    map: epoxyTex,
    roughness: 0.44,
    metalness: 0.08,
  });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.02, 0.016, 5.02), epoxyFloorMat);
  floor.position.set(-0.01, -0.004, -0.01);
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Merged Cutaway Concrete/Plaster Walls with Left & Back Doorway Openings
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

  // Roll-up Sectional Garage Door Paneling along Back Wall (-1.2 .. +1.2)
  const garageDoorMat = new THREE.MeshStandardMaterial({
    color: 0xc2c6cc,
    roughness: 0.45,
    metalness: 0.22,
  });
  /** @type {THREE.Mesh[]} */
  const doorPanels = [];
  for (let p = 0; p < 4; p++) {
    const py = 0.34 + p * 0.58;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.54, 0.045), garageDoorMat);
    panel.position.set(-0.05, py, -2.47);
    doorPanels.push(panel);
  }
  // Put lower panels in group and upper ones in upperWalls
  group.add(enableShadows(mergeStaticMeshes(doorPanels.slice(0, 2), garageDoorMat), true, true));
  upperWalls.add(enableShadows(mergeStaticMeshes(doorPanels.slice(2), garageDoorMat), true, true));

  // 3. Heavy Timber Workbench + Steel Frame + Red Tool Chest
  const benchY = 0.92;
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 2.05), mats.walnut);
  benchTop.position.set(-2.08, benchY - 0.03, -0.58);
  group.add(enableShadows(benchTop, true, true));

  /** @type {THREE.Mesh[]} */
  const steelParts = [];
  for (const lz of [-1.52, 0.36]) {
    for (const lx of [-2.4, -1.76]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, benchY - 0.06, 0.05),
        mats.charcoalMat
      );
      leg.position.set(lx, (benchY - 0.06) * 0.5, lz);
      steelParts.push(leg);
    }
  }
  const underShelf = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 1.92), mats.charcoalMat);
  underShelf.position.set(-2.08, 0.26, -0.58);
  const pegBack = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.85, 1.9), mats.charcoalMat);
  pegBack.position.set(-2.46, 1.82, -0.58);
  steelParts.push(underShelf);
  group.add(enableShadows(mergeStaticMeshes(steelParts, mats.charcoalMat), true, true));
  upperWalls.add(enableShadows(pegBack, true, true));

  // Rolling Red Tool Chest near back-left corner
  const chestMat = new THREE.MeshStandardMaterial({
    color: 0xb4332a,
    roughness: 0.36,
    metalness: 0.32,
  });
  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.92, 0.78), chestMat);
  chestBody.position.set(-2.12, 0.5, -2.02);
  group.add(enableShadows(chestBody, true, true));

  // Overhead Linear Shop Light (interactive) + Workbench Lamp
  const shopGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e0,
    emissive: 0xffdf9e,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const fixtureHousing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.16), mats.charcoalMat);
  fixtureHousing.position.set(0.35, 3.12, 0.2);
  const lightTube = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.025, 0.11), shopGlowMat);
  lightTube.position.set(0.35, 3.08, 0.2);
  lightTube.userData.interactiveId = 'interactive-shop-light';
  upperWalls.add(fixtureHousing, lightTube);

  const benchLamp = new THREE.Group();
  benchLamp.position.set(-2.22, benchY, -1.35);
  const blStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.44, 8), mats.charcoalMat);
  blStem.position.y = 0.22;
  const blHood = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 14), chestMat);
  blHood.position.set(0.12, 0.42, 0);
  blHood.rotation.z = -0.55;
  benchLamp.add(blStem, blHood);
  benchLamp.traverse((o) => {
    o.userData.interactiveId = 'interactive-bench-lamp';
  });
  group.add(benchLamp);

  // 4. Lighting (3 PointLights max)
  const shopOverheadLight = new THREE.PointLight(0xfff0d4, 1.55, 9.0, 1.5);
  shopOverheadLight.position.set(0.35, 2.95, 0.25);
  const benchLight = new THREE.PointLight(0xffcb82, 1.35, 4.5, 1.9);
  benchLight.position.set(-1.95, 1.38, -1.32);
  const bayRimLight = new THREE.PointLight(0x9bc4ff, 0.9, 6.5, 1.8);
  bayRimLight.position.set(1.4, 2.2, 1.6);
  group.add(shopOverheadLight, benchLight, bayRimLight);

  // 5. Slot Anchors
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
  let shopLightOn = true;
  let benchLampOn = true;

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
      shopOverheadLight.intensity = 0;
      benchLight.intensity = 0;
      bayRimLight.intensity = 0;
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
    const boost = lampsOn ? moodConfig.lampBoost * scale : 0;
    shopOverheadLight.intensity = shopLightOn ? 1.55 * boost : 0;
    benchLight.intensity = benchLampOn ? 1.3 * boost : 0;
    bayRimLight.intensity = 0.85 * boost;
  }

  /** @param {string} interactiveId */
  function toggleBuiltIn(interactiveId) {
    if (interactiveId === 'interactive-shop-light') {
      shopLightOn = !shopLightOn;
      shopOverheadLight.visible = shopLightOn;
      shopGlowMat.emissiveIntensity = shopLightOn ? 1.2 : 0.1;
      return `Shop ceiling light ${shopLightOn ? 'on' : 'off'}`;
    }
    if (interactiveId === 'interactive-bench-lamp') {
      benchLampOn = !benchLampOn;
      benchLight.visible = benchLampOn;
      return `Workbench lamp ${benchLampOn ? 'on' : 'off'}`;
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
      deskLampLight: benchLight,
      mushroomLight: shopOverheadLight,
      candleLight: null,
      ledLights: [bayRimLight],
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
