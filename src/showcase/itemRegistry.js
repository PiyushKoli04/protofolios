// @ts-check
import * as THREE from 'three';
import { enableShadows, mergeStaticMeshes } from '../engine/helpers.js';
import {
  createCanvasPaintingTexture,
  createCodeScreenTexture,
  createFrameArtworkTexture,
} from '../engine/textures.js';

/**
 * Deterministic numeric hash from an item ID string.
 * @param {string} id
 */
function hashId(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Marks all descendants with interactive metadata for picking.
 * @param {THREE.Object3D} root
 * @param {string} itemId
 * @param {string} slotId
 */
function tagInteractive(root, itemId, slotId) {
  root.userData.interactiveId = `item-${itemId}`;
  root.userData.itemId = itemId;
  root.userData.slotId = slotId;
  root.traverse((obj) => {
    obj.userData.interactiveId = `item-${itemId}`;
    obj.userData.itemId = itemId;
    obj.userData.slotId = slotId;
  });
}

/**
 * Loads an optional user image URL onto an art material, keeping procedural art as instant fallback/shimmer.
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {THREE.MeshStandardMaterial} mat
 */
function attachImageUpgradeIfNeeded(item, mat) {
  if (
    item.media.kind === 'image' &&
    item.media.url &&
    typeof THREE.TextureLoader === 'function' &&
    typeof Image !== 'undefined'
  ) {
    const loader = new THREE.TextureLoader();
    loader.load(
      item.media.url,
      (loadedTex) => {
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        const oldMap = mat.map;
        mat.map = loadedTex;
        mat.needsUpdate = true;
        oldMap?.dispose();
      },
      undefined,
      () => {
        // Keep procedural fallback if image cannot load
      }
    );
  }
}

/**
 * Builds a framed wall artwork (Frame / Certificate / GitHubWall).
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 * @param {{ tint?: string }} [opts]
 */
function buildFrameMesh(item, slotDef, opts = {}) {
  const group = new THREE.Group();
  const w = Math.min(slotDef.size.width * 0.92, 0.85);
  const h = Math.min(slotDef.size.height * 0.92, 0.92);
  const frameBorder = 0.032;
  const frameDepth = 0.032;

  const frameColor = opts.tint ? new THREE.Color(opts.tint) : new THREE.Color(0x523724);
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.48,
    metalness: 0.08,
  });

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, frameBorder, frameDepth), frameMat);
  topRail.position.set(0, h * 0.5 - frameBorder * 0.5, frameDepth * 0.5);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, frameBorder, frameDepth), frameMat);
  botRail.position.set(0, -h * 0.5 + frameBorder * 0.5, frameDepth * 0.5);

  const vRailGeo = new THREE.BoxGeometry(frameBorder, h - frameBorder * 2, frameDepth);
  const leftRail = new THREE.Mesh(vRailGeo, frameMat);
  leftRail.position.set(-w * 0.5 + frameBorder * 0.5, 0, frameDepth * 0.5);
  const rightRail = new THREE.Mesh(vRailGeo.clone(), frameMat);
  rightRail.position.set(w * 0.5 - frameBorder * 0.5, 0, frameDepth * 0.5);

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(w - frameBorder * 1.6, h - frameBorder * 1.6, 0.012),
    frameMat
  );
  backing.position.set(0, 0, 0.006);

  group.add(mergeStaticMeshes([topRail, botRail, leftRail, rightRail, backing], frameMat));

  const accent = typeof item.meta?.accent === 'string' ? item.meta.accent : '#e48d57';
  const artTex =
    item.meta?.style === 'painting'
      ? createCanvasPaintingTexture(item.title, hashId(item.id), [
          '#f2e6d5',
          accent,
          '#2b3f52',
          '#f4b560',
        ])
      : createFrameArtworkTexture(item.title, hashId(item.id), accent);

  const artMat = new THREE.MeshStandardMaterial({
    map: artTex,
    roughness: 0.42,
    metalness: 0.02,
  });

  if (item.status === 'pending') {
    artMat.emissive.setHex(0xffe1b5);
    artMat.emissiveIntensity = 0.25;
  }

  const artPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(w - frameBorder * 2, h - frameBorder * 2),
    artMat
  );
  artPlane.position.set(0, 0, 0.016);
  group.add(artPlane);

  attachImageUpgradeIfNeeded(item, artMat);
  enableShadows(group, true, true);
  tagInteractive(group, item.id, slotDef.id);
  return group;
}

/**
 * Builds a stretched gallery Canvas (no outer wood frame, deep wrapped canvas edge for easels/walls).
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 */
function buildCanvasMesh(item, slotDef) {
  const group = new THREE.Group();
  const w = slotDef.size.width;
  const h = slotDef.size.height;
  const depth = 0.036;

  const accent = typeof item.meta?.accent === 'string' ? item.meta.accent : '#e85d44';
  const artTex = createCanvasPaintingTexture(item.title, hashId(item.id), [
    '#f5e5cf',
    accent,
    '#253e52',
    '#f2b149',
  ]);
  const artMat = new THREE.MeshStandardMaterial({
    map: artTex,
    roughness: 0.55,
    metalness: 0.02,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xefe3d2, roughness: 0.78 });

  const canvasBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    artMat,
    sideMat,
  ]);
  canvasBox.position.set(0, 0, depth * 0.5);
  group.add(canvasBox);

  attachImageUpgradeIfNeeded(item, artMat);
  enableShadows(group, true, true);
  tagInteractive(group, item.id, slotDef.id);
  return group;
}

/**
 * Builds an illuminated monitor screen display overlay/panel for Screen / Reel / Repos slots.
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 */
function buildScreenMesh(item, slotDef) {
  const group = new THREE.Group();
  const w = slotDef.size.width;
  const h = slotDef.size.height;
  const accent = typeof item.meta?.accent === 'string' ? item.meta.accent : '#d57cf8';

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.024),
    new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.35, metalness: 0.35 })
  );
  bezel.position.set(0, 0, -0.012);
  group.add(bezel);

  const screenTex = createCodeScreenTexture(item.title, hashId(item.id), accent);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat);
  plane.position.set(0, 0, 0.002);
  group.add(plane);

  attachImageUpgradeIfNeeded(item, screenMat);
  enableShadows(group, true, true);
  tagInteractive(group, item.id, slotDef.id);
  return group;
}

/**
 * Builds an animated rotating turntable sculpture for Pedestal slots.
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 */
function buildTurntableMesh(item, slotDef) {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x262528,
    roughness: 0.45,
    metalness: 0.3,
  });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0xd98a63, roughness: 0.52 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf4c469,
    roughness: 0.28,
    metalness: 0.65,
  });

  const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.032, 24), baseMat);
  platter.position.y = 0.016;
  group.add(platter);

  const spinner = new THREE.Group();
  spinner.position.y = 0.032;
  spinner.userData.isTurntable = true;

  const torso = new THREE.Mesh(new THREE.TorusKnotGeometry(0.085, 0.026, 48, 8, 2, 3), clayMat);
  torso.position.y = 0.14;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.009, 10, 28), accentMat);
  ring.position.y = 0.14;
  ring.rotation.x = Math.PI * 0.3;

  spinner.add(torso, ring);
  group.add(spinner);

  enableShadows(group, true, true);
  tagInteractive(group, item.id, slotDef.id);
  return group;
}

/**
 * Builds a small stylized trophy / award pedestal object.
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 */
function buildTrophyMesh(item, slotDef) {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x2d2420, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0be62,
    roughness: 0.25,
    metalness: 0.85,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.11), baseMat);
  plinth.position.y = 0.025;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.09, 12), goldMat);
  stem.position.y = 0.09;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.026, 0.09, 16), goldMat);
  cup.position.y = 0.17;

  group.add(plinth, stem, cup);
  enableShadows(group, true, true);
  tagInteractive(group, item.id, slotDef.id);
  return group;
}

/**
 * Builds a standing showcase book / link object on a shelf or side table.
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 */
function buildBookOrLinkMesh(item, slotDef) {
  const group = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({
    color: item.type === 'LinkObject' ? 0xd9734e : 0x566c63,
    roughness: 0.58,
  });
  const pagesMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.21, 0.042), coverMat);
  body.position.y = 0.105;
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.195, 0.032), pagesMat);
  pages.position.set(0.008, 0.105, 0);

  group.add(body, pages);
  enableShadows(group, true, true);
  tagInteractive(group, item.id, slotDef.id);
  return group;
}

export const itemRegistry = {
  behaviors: {
    Frame: { clickBehavior: 'zoom-inspector' },
    Canvas: { clickBehavior: 'zoom-inspector' },
    Certificate: { clickBehavior: 'zoom-inspector' },
    GitHubWall: { clickBehavior: 'zoom-inspector' },
    Screen: { clickBehavior: 'zoom-inspector' },
    Reel: { clickBehavior: 'zoom-inspector' },
    Repos: { clickBehavior: 'zoom-inspector' },
    Turntable: { clickBehavior: 'zoom-inspector' },
    Trophy: { clickBehavior: 'zoom-inspector' },
    Book: { clickBehavior: 'zoom-inspector' },
    RepoCard: { clickBehavior: 'zoom-inspector' },
    Resume: { clickBehavior: 'zoom-inspector' },
    LinkObject: { clickBehavior: 'zoom-inspector' },
  },

  /**
   * Creates a 3D mesh group for any ShowcaseItem compatible with a slot.
   * @param {import('../core/store.js').ShowcaseItem} item
   * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
   * @param {{ tint?: string }} [opts]
   */
  createMesh(item, slotDef, opts = {}) {
    switch (item.type) {
      case 'Canvas':
        return buildCanvasMesh(item, slotDef);
      case 'Frame':
      case 'Certificate':
      case 'GitHubWall':
        return buildFrameMesh(item, slotDef, opts);
      case 'Screen':
      case 'Reel':
      case 'Repos':
        return buildScreenMesh(item, slotDef);
      case 'Turntable':
        return buildTurntableMesh(item, slotDef);
      case 'Trophy':
        return buildTrophyMesh(item, slotDef);
      case 'Book':
      case 'RepoCard':
      case 'Resume':
      case 'LinkObject':
      default:
        return buildBookOrLinkMesh(item, slotDef);
    }
  },
};
