// @ts-check
import * as THREE from 'three';
import { createAtmosphere } from '../../engine/atmosphere.js';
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
 * Builds the Lounge room template with named slot anchors, atmosphere, and full disposal.
 * @param {{ scene?: THREE.Scene, mood?: string }} [ctx]
 */
export function build(ctx = {}) {
  const mats = createMaterialPalette();
  const group = new THREE.Group();
  group.name = 'room-lounge';

  const shell = buildCutawayShell(mats, { hasLeftNiche: true, hasBrickPillar: true });
  const desk = buildDeskArea(mats);
  const chair = buildErgonomicChair(mats);
  const decor = buildShelvesAndDecor(mats);

  group.add(shell.group, desk.group, chair, decor.group);

  // Create semantic Object3D slot anchors inside the room hierarchy
  /** @type {Record<string, THREE.Object3D>} */
  const slotAnchors = {};
  for (const def of Object.values(slots)) {
    const anchor = new THREE.Group();
    anchor.name = `slot-${def.id}`;
    anchor.position.set(def.position[0], def.position[1], def.position[2]);
    anchor.rotation.y = def.rotationY;
    anchor.userData.slotId = def.id;
    anchor.userData.slotDef = def;
    group.add(anchor);
    slotAnchors[def.id] = anchor;
  }

  const lightsRegistry = {
    deskLampLight: desk.deskLampLight,
    mushroomLight: decor.mushroomLight,
    candleLight: decor.candleLight,
    ledLights: desk.ledLights,
  };

  const targetScene = ctx.scene || new THREE.Scene();
  if (!ctx.scene) {
    targetScene.add(group);
  }
  const atmosphere = createAtmosphere(targetScene, mats, lightsRegistry);
  if (ctx.mood) {
    atmosphere.setMood(ctx.mood);
  }

  let deskLampOn = true;
  let mushroomLampOn = true;
  let candleLit = true;

  const clockInterval =
    typeof setInterval === 'function'
      ? setInterval(() => {
          desk.monitorController.refresh();
        }, 15000)
      : null;

  /**
   * Toggles a built-in Lounge interactive prop (lamp, candle, or monitor theme).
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
      decor.candleLight.visible = candleLit;
      mats.candleGlow.emissiveIntensity = candleLit ? 2.4 : 0.08;
      return `Shelf candle ${candleLit ? 'lit' : 'snuffed'}`;
    }
    return null;
  }

  /**
   * Master lamp toggle synchronized with individual built-in fixtures.
   * @param {boolean} enabled
   */
  function setLampsEnabled(enabled) {
    atmosphere.setLampsEnabled(enabled);
    deskLampOn = enabled;
    mushroomLampOn = enabled;
    candleLit = enabled;
    desk.deskLampLight.visible = enabled;
    decor.mushroomLight.visible = enabled;
    decor.candleLight.visible = enabled;
  }

  /**
   * Advances room animations (candle flicker, dust motes).
   * @param {number} _dt
   * @param {number} elapsed
   */
  function update(_dt, elapsed) {
    atmosphere.update(elapsed);
  }

  function dispose() {
    if (clockInterval !== null) {
      clearInterval(clockInterval);
    }
    atmosphere.dispose();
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
    atmosphere,
    monitorController: desk.monitorController,
    toggleBuiltIn,
    setLampsEnabled,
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
