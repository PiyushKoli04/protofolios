// @ts-check
import * as THREE from 'three';
import { enableShadows } from '../engine/helpers.js';
import { createFrameArtworkTexture } from '../engine/textures.js';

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
 * Builds a framed wall artwork (Frame / Certificate / GitHubWall stand-in).
 * Local origin is back-center flush against the wall (`Z = 0`), extending toward `+Z`.
 * @param {import('../core/store.js').ShowcaseItem} item
 * @param {import('../rooms/lounge/index.js').SlotDefinition} slotDef
 * @param {{ tint?: string }} [opts]
 */
function buildFrameMesh(item, slotDef, opts = {}) {
  const group = new THREE.Group();
  const w = Math.min(slotDef.size.width * 0.9, 0.66);
  const h = Math.min(slotDef.size.height * 0.9, 0.82);
  const frameBorder = 0.036;
  const frameDepth = 0.034;

  const frameColor = opts.tint ? new THREE.Color(opts.tint) : new THREE.Color(0x523724);
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.48,
    metalness: 0.08,
  });

  // Top & Bottom rails
  const hRailGeo = new THREE.BoxGeometry(w, frameBorder, frameDepth);
  const topRail = new THREE.Mesh(hRailGeo, frameMat);
  topRail.position.set(0, h * 0.5 - frameBorder * 0.5, frameDepth * 0.5);
  const botRail = new THREE.Mesh(hRailGeo, frameMat);
  botRail.position.set(0, -h * 0.5 + frameBorder * 0.5, frameDepth * 0.5);

  // Left & Right rails
  const vRailGeo = new THREE.BoxGeometry(frameBorder, h - frameBorder * 2, frameDepth);
  const leftRail = new THREE.Mesh(vRailGeo, frameMat);
  leftRail.position.set(-w * 0.5 + frameBorder * 0.5, 0, frameDepth * 0.5);
  const rightRail = new THREE.Mesh(vRailGeo, frameMat);
  rightRail.position.set(w * 0.5 - frameBorder * 0.5, 0, frameDepth * 0.5);

  group.add(topRail, botRail, leftRail, rightRail);

  // Backing board
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(w - frameBorder * 1.6, h - frameBorder * 1.6, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.8 })
  );
  backing.position.set(0, 0, 0.006);
  group.add(backing);

  // Artwork canvas texture (original procedural art)
  const accent = typeof item.meta?.accent === 'string' ? item.meta.accent : '#e48d57';
  const artTex = createFrameArtworkTexture(item.title, hashId(item.id), accent);
  const artMat = new THREE.MeshStandardMaterial({
    map: artTex,
    roughness: 0.42,
    metalness: 0.02,
  });

  const artPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(w - frameBorder * 2, h - frameBorder * 2),
    artMat
  );
  artPlane.position.set(0, 0, 0.016);
  group.add(artPlane);

  // Optional custom image upgrade if browser Image + valid url is provided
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
        const oldMap = artMat.map;
        artMat.map = loadedTex;
        artMat.needsUpdate = true;
        oldMap?.dispose();
      },
      undefined,
      () => {
        // Keep procedural fallback if URL fails to load
      }
    );
  }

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

/**
 * Registry mapping ShowcaseItem types to 3D factory builders and click behaviors.
 */
export const itemRegistry = {
  /** @type {Record<string, { clickBehavior: 'zoom-inspector' | 'open-link' }>} */
  behaviors: {
    Frame: { clickBehavior: 'zoom-inspector' },
    Certificate: { clickBehavior: 'zoom-inspector' },
    GitHubWall: { clickBehavior: 'zoom-inspector' },
    Screen: { clickBehavior: 'zoom-inspector' },
    Reel: { clickBehavior: 'zoom-inspector' },
    Repos: { clickBehavior: 'zoom-inspector' },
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
      case 'Frame':
      case 'Certificate':
      case 'GitHubWall':
        return buildFrameMesh(item, slotDef, opts);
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
