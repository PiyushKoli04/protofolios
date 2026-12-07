// @ts-check
import * as THREE from 'three';
import { disposeObject3D } from '../../engine/helpers.js';
import { createMaterialPalette } from '../../engine/materials.js';
import { buildErgonomicChair } from '../_shared/chair.js';
import { buildCutawayShell } from '../_shared/shell.js';
import { buildDeskArea } from './deskArea.js';
import { buildShelvesAndDecor } from './shelvesAndDecor.js';

/**
 * @typedef {object} SlotDefinition
 * @property {string} id
 * @property {string} label
 * @property {string[]} allowedTypes
 * @property {{ width: number, height: number, depth: number }} size
 * @property {[number, number, number]} position
 * @property {number} rotationY
 * @property {{ pos: [number, number, number], target: [number, number, number] }} cameraPose
 *
 * @typedef {'full' | 'overview' | 'neighbor'} RoomQualityMode
 *
 * @typedef {object} RoomInstance
 * @property {{ id: string, name: string, description: string, cameraPresets: Record<string, import('../../engine/stationCamera.js').CameraPose> }} meta
 * @property {THREE.Group} group
 * @property {Record<string, THREE.Object3D>} slots
 * @property {Record<string, SlotDefinition>} slotDefs
 * @property {{ deskLampLight: THREE.PointLight, mushroomLight: THREE.PointLight, candleLight: THREE.PointLight | null, ledLights: THREE.PointLight[], screenLight?: THREE.PointLight }} lights
 * @property {any} [monitorController]
 * @property {(mode: RoomQualityMode) => void} setQualityMode
 * @property {() => RoomQualityMode} getQualityMode
 * @property {(moodConfig: any, lampsOn: boolean, isOverview: boolean) => void} applyLighting
 * @property {(interactiveId: string) => string | null} toggleBuiltIn
 * @property {(dt: number, elapsed: number) => void} update
 * @property {() => { geometries: number, materials: number, textures: number }} dispose
 */

export const meta = {
  id: 'lounge',
  name: 'Lounge',
  description: 'Cozy sunlit studio hub with desk, curved display, shelves, and gallery wall',
  cameraPresets: {
    isometric: {
      pos: /** @type {[number, number, number]} */ ([7.8, 6.35, 7.8]),
      target: /** @type {[number, number, number]} */ ([-0.1, 1.32, -0.1]),
    },
    desk: {
      pos: /** @type {[number, number, number]} */ ([1.55, 2.08, 2.25]),
      target: /** @type {[number, number, number]} */ ([-1.95, 1.24, -0.34]),
    },
    window: {
      pos: /** @type {[number, number, number]} */ ([-1.35, 2.15, 2.75]),
      target: /** @type {[number, number, number]} */ ([0.38, 1.25, -1.95]),
    },
    nook: {
      pos: /** @type {[number, number, number]} */ ([2.15, 2.05, 3.65]),
      target: /** @type {[number, number, number]} */ ([-2.15, 1.48, 1.85]),
    },
  },
};

/** @type {Record<string, SlotDefinition>} */
export const slots = {
  wallMain: {
    id: 'wallMain',
    label: 'Right Gallery Wall',
    allowedTypes: ['Frame', 'Certificate', 'GitHubWall'],
    size: { width: 0.72, height: 0.9, depth: 0.06 },
    position: [-1.35, 2.08, -2.49],
    rotationY: 0,
    cameraPose: {
      pos: [-1.35, 2.08, -0.58],
      target: [-1.35, 2.08, -2.49],
    },
  },
  wallSide: {
    id: 'wallSide',
    label: 'Desk Side Wall',
    allowedTypes: ['Frame', 'Certificate', 'GitHubWall'],
    size: { width: 0.48, height: 0.62, depth: 0.05 },
    position: [-2.49, 2.05, 1.08],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.85, 2.05, 1.08],
      target: [-2.49, 2.05, 1.08],
    },
  },
  monitor: {
    id: 'monitor',
    label: 'Ultrawide Monitor',
    allowedTypes: ['Screen', 'Reel', 'Repos'],
    size: { width: 1.44, height: 0.58, depth: 0.12 },
    position: [-2.18, 1.35, -0.34],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.45, 1.4, -0.34],
      target: [-2.18, 1.35, -0.34],
    },
  },
  shelfA: {
    id: 'shelfA',
    label: 'Top Floating Shelf',
    allowedTypes: ['Book', 'Trophy', 'RepoCard'],
    size: { width: 0.45, height: 0.3, depth: 0.24 },
    position: [-2.32, 2.502, -0.82],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.75, 2.48, -0.82],
      target: [-2.32, 2.48, -0.82],
    },
  },
  shelfB: {
    id: 'shelfB',
    label: 'Bottom Floating Shelf',
    allowedTypes: ['Book', 'Trophy', 'RepoCard'],
    size: { width: 0.45, height: 0.3, depth: 0.24 },
    position: [-2.32, 2.002, -0.02],
    rotationY: Math.PI * 0.5,
    cameraPose: {
      pos: [-0.75, 1.98, -0.02],
      target: [-2.32, 1.98, -0.02],
    },
  },
  sideTable: {
    id: 'sideTable',
    label: 'Window Bookcase Top',
    allowedTypes: ['LinkObject', 'Resume', 'Trophy'],
    size: { width: 0.6, height: 0.45, depth: 0.4 },
    position: [0.3, 0.92, -2.18],
    rotationY: 0,
    cameraPose: {
      pos: [0.3, 1.62, -0.35],
      target: [0.3, 1.05, -2.18],
    },
  },
};

export const moods = ['golden', 'sunset', 'night'];

/**
 * Builds the Lounge room template (or palette/doorway variant) with full resource disposal.
 * @param {{
 *   roomId?: string,
 *   palette?: Parameters<typeof createMaterialPalette>[0],
 *   hasLeftNiche?: boolean,
 *   hasDoorOnLeft?: boolean,
 *   hasBrickPillar?: boolean,
 * }} [ctx]
 */
export function build(ctx = {}) {
  const hasLeftNiche = ctx.hasLeftNiche ?? !ctx.hasDoorOnLeft;
  const hasDoorOnLeft = ctx.hasDoorOnLeft ?? false;
  const hasBrickPillar = ctx.hasBrickPillar ?? true;

  const mats = createMaterialPalette(ctx.palette);
  const group = new THREE.Group();
  group.name = `room-${ctx.roomId || 'lounge'}`;

  const shell = buildCutawayShell(mats, {
    hasLeftNiche,
    hasDoorOnLeft,
    hasBrickPillar,
  });
  const desk = buildDeskArea(mats);
  const chair = buildErgonomicChair(mats);
  const decor = buildShelvesAndDecor(mats, { hasLeftNiche });

  group.add(shell.group, desk.group, chair, decor.group);

  // Upper wall slot anchors live inside upperSlotGroup so overview cutaway hides them cleanly
  const upperSlotGroup = new THREE.Group();
  group.add(upperSlotGroup);

  /** @type {Record<string, THREE.Object3D>} */
  const slotAnchors = {};
  for (const def of Object.values(slots)) {
    const anchor = new THREE.Group();
    anchor.name = `slot-${def.id}`;
    anchor.position.set(def.position[0], def.position[1], def.position[2]);
    anchor.rotation.y = def.rotationY;
    anchor.userData.slotId = def.id;
    anchor.userData.slotDef = def;

    const isUpperAttachment =
      def.id === 'wallMain' || def.id === 'wallSide' || def.id === 'shelfA' || def.id === 'shelfB';
    (isUpperAttachment ? upperSlotGroup : group).add(anchor);
    slotAnchors[def.id] = anchor;
  }

  const lightsRegistry = {
    deskLampLight: desk.deskLampLight,
    mushroomLight: decor.mushroomLight,
    candleLight: decor.candleLight,
    ledLights: desk.ledLights,
    screenLight: desk.screenLight,
  };

  let deskLampOn = true;
  let mushroomLampOn = true;
  let candleLit = true;
  /** @type {RoomQualityMode} */
  let qualityMode = 'full';

  // Record original castShadow flags so restoring full quality never enables shadows on flat rugs
  /** @type {WeakMap<THREE.Mesh, boolean>} */
  const originalCastShadow = new WeakMap();
  group.traverse((obj) => {
    const mesh = /** @type {THREE.Mesh} */ (obj);
    if (mesh.isMesh) {
      originalCastShadow.set(mesh, mesh.castShadow);
    }
  });

  const clockInterval =
    typeof setInterval === 'function'
      ? setInterval(() => {
          desk.monitorController.refresh();
        }, 15000)
      : null;

  /**
   * Switches room render mode:
   * - 'full': full walls, active point lights, shadow casting enabled.
   * - 'overview': low cutaway walls (1.46m), shadows off, subtle dimmed lights.
   * - 'neighbor': low cutaway walls, shadows off, point lights disabled, dimmed emissives.
   * @param {RoomQualityMode} mode
   */
  function setQualityMode(mode) {
    qualityMode = mode;
    const isFull = mode === 'full';
    const isOverview = mode === 'overview';
    const isNeighbor = mode === 'neighbor';

    shell.setLowCutaway(!isFull);
    desk.upperGroup.visible = isFull;
    decor.upperGroup.visible = isFull;
    upperSlotGroup.visible = isFull;

    group.traverse((obj) => {
      const mesh = /** @type {THREE.Mesh} */ (obj);
      if (mesh.isMesh) {
        mesh.castShadow = isFull ? (originalCastShadow.get(mesh) ?? false) : false;
        mesh.receiveShadow = isFull || isOverview;
      }
    });

    if (isNeighbor) {
      desk.deskLampLight.intensity = 0;
      decor.mushroomLight.intensity = 0;
      if (decor.candleLight) decor.candleLight.intensity = 0;
      desk.screenLight.intensity = 0;
      desk.ledLights.forEach((l) => {
        l.intensity = 0;
      });
      mats.deskLampGlow.emissiveIntensity = 0.45;
      mats.mushroomLampGlow.emissiveIntensity = 0.4;
      mats.ledStrip.emissiveIntensity = 0.4;
      mats.ledWashMat.opacity = 0.1;
    } else if (isOverview) {
      desk.deskLampLight.intensity = 0.55;
      decor.mushroomLight.intensity = 0.45;
      if (decor.candleLight) decor.candleLight.intensity = 0;
      desk.screenLight.intensity = 0.25;
      desk.ledLights.forEach((l) => {
        l.intensity = 0;
      });
    }
  }

  /**
   * Applies global mood config and lamps toggle when active (or overview).
   * @param {{ windowSkyColor: number, windowSkyEmissive: number, lampBoost: number }} moodConfig
   * @param {boolean} lampsOn
   * @param {boolean} isOverview
   */
  function applyLighting(moodConfig, lampsOn, isOverview) {
    mats.windowSky.emissive.setHex(moodConfig.windowSkyColor);
    mats.windowSky.emissiveIntensity = moodConfig.windowSkyEmissive;

    if (qualityMode === 'neighbor') return;

    const scale = isOverview ? 0.45 : 1.0;
    const boost = lampsOn ? moodConfig.lampBoost * scale : 0;

    desk.deskLampLight.intensity = deskLampOn ? 1.35 * boost : 0;
    decor.mushroomLight.intensity = mushroomLampOn ? 1.15 * boost : 0;
    if (decor.candleLight) {
      decor.candleLight.intensity = candleLit && !isOverview ? 1.2 * boost : 0;
    }
    desk.screenLight.intensity = isOverview ? 0.25 : 0.5;
    desk.ledLights.forEach((l, idx) => {
      const base = idx === 0 ? 0.85 : idx === 1 ? 0.65 : 0.55;
      l.intensity = isOverview ? 0 : base * boost;
    });

    mats.deskLampGlow.emissiveIntensity = lampsOn && deskLampOn ? 2.6 : 0.05;
    mats.mushroomLampGlow.emissiveIntensity = lampsOn && mushroomLampOn ? 1.85 : 0.05;
    mats.candleGlow.emissiveIntensity = lampsOn && candleLit ? 2.4 : 0.08;
    mats.ledStrip.emissiveIntensity = lampsOn ? 2.8 : 0.04;
    mats.ledWashMat.opacity = lampsOn ? (isOverview ? 0.25 : 0.55) : 0.0;
  }

  /**
   * Toggles a built-in Lounge interactive prop.
   * @param {string} interactiveId
   * @returns {string | null}
   */
  function toggleBuiltIn(interactiveId) {
    if (interactiveId === 'interactive-monitor') {
      desk.monitorController.toggleTheme();
      return 'Switched monitor wallpaper';
    }
    if (interactiveId === 'interactive-desk-lamp') {
      deskLampOn = !deskLampOn;
      desk.deskLampLight.visible = deskLampOn;
      mats.deskLampGlow.emissiveIntensity = deskLampOn ? 2.6 : 0.05;
      return `Desk lamp ${deskLampOn ? 'on' : 'off'}`;
    }
    if (interactiveId === 'interactive-mushroom-lamp') {
      mushroomLampOn = !mushroomLampOn;
      decor.mushroomLight.visible = mushroomLampOn;
      mats.mushroomLampGlow.emissiveIntensity = mushroomLampOn ? 1.85 : 0.05;
      return `Mushroom lamp ${mushroomLampOn ? 'on' : 'off'}`;
    }
    if (interactiveId === 'interactive-candle') {
      candleLit = !candleLit;
      if (decor.candleLight) decor.candleLight.visible = candleLit;
      mats.candleGlow.emissiveIntensity = candleLit ? 2.4 : 0.08;
      return `Shelf candle ${candleLit ? 'lit' : 'snuffed'}`;
    }
    return null;
  }

  function getQualityMode() {
    return qualityMode;
  }

  /**
   * @param {number} _dt
   * @param {number} _elapsed
   */
  function update(_dt, _elapsed) {
    // Per-room animation hook (handled via atmosphere or future animated props)
  }

  function dispose() {
    if (clockInterval !== null) {
      clearInterval(clockInterval);
    }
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
    lights: lightsRegistry,
    monitorController: desk.monitorController,
    setQualityMode,
    getQualityMode,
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
  build,
};
