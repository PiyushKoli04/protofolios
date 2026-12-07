// @ts-check
import * as THREE from 'three';
import {
  createBrickTextures,
  createFlutedWoodTexture,
  createLinearWashTexture,
  createMeshFabricTexture,
  createRugTextures,
  createWalnutWoodTexture,
  createWoodFloorTextures,
} from './textures.js';
import { disposeMaterial } from './helpers.js';

/**
 * Creates a shared PBR material palette with explicit resource disposal and optional color overrides.
 * @param {{
 *   wallColor?: number,
 *   trimColor?: number,
 *   slabColor?: number,
 *   rugTint?: number,
 *   floorTint?: number,
 *   woodTint?: number,
 *   accentLed?: number,
 *   ceramicA?: number,
 *   ceramicB?: number,
 * }} [overrides]
 */
export function createMaterialPalette(overrides = {}) {
  const floorTex = createWoodFloorTextures();
  const brickTex = createBrickTextures();
  const rugTex = createRugTextures();
  const flutedTex = createFlutedWoodTexture();
  const walnutTex = createWalnutWoodTexture([136, 88, 52], 314);
  const darkWoodTex = createWalnutWoodTexture([86, 56, 36], 512);
  const meshTex = createMeshFabricTexture();

  const plasterWall = new THREE.MeshStandardMaterial({
    color: overrides.wallColor ?? 0xf4eadb,
    roughness: 0.88,
    metalness: 0.02,
  });

  const plasterTrim = new THREE.MeshStandardMaterial({
    color: overrides.trimColor ?? 0xf9f1e4,
    roughness: 0.72,
    metalness: 0.02,
  });

  const dioramaSlab = new THREE.MeshStandardMaterial({
    color: overrides.slabColor ?? 0xe6dccb,
    roughness: 0.75,
    metalness: 0.05,
  });

  const oakFloor = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.015,
    roughnessMap: floorTex.roughnessMap,
    color: overrides.floorTint ?? 0xffffff,
    roughness: 0.56,
    metalness: 0.04,
  });

  const brick = new THREE.MeshStandardMaterial({
    map: brickTex.map,
    bumpMap: brickTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.03,
  });

  const walnut = new THREE.MeshStandardMaterial({
    map: walnutTex,
    color: overrides.woodTint ?? 0xffffff,
    roughness: 0.58,
    metalness: 0.04,
  });

  const darkWalnut = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    color: overrides.woodTint ?? 0xffffff,
    roughness: 0.62,
    metalness: 0.04,
  });

  const flutedWood = new THREE.MeshStandardMaterial({
    map: flutedTex.map,
    bumpMap: flutedTex.bumpMap,
    bumpScale: 0.028,
    color: overrides.woodTint ?? 0xffffff,
    roughness: 0.64,
    metalness: 0.04,
  });

  const rug = new THREE.MeshStandardMaterial({
    map: rugTex.map,
    bumpMap: rugTex.bumpMap,
    bumpScale: 0.016,
    color: overrides.rugTint ?? 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
  });

  const whiteMatte = new THREE.MeshStandardMaterial({
    color: 0xf7f2ea,
    roughness: 0.45,
    metalness: 0.04,
  });

  const deskPullDark = new THREE.MeshStandardMaterial({
    color: 0x2f2926,
    roughness: 0.55,
    metalness: 0.15,
  });

  const charcoalMat = new THREE.MeshStandardMaterial({
    color: 0x262426,
    roughness: 0.78,
    metalness: 0.08,
  });

  const monitorFrame = new THREE.MeshStandardMaterial({
    color: 0x1d1c20,
    roughness: 0.35,
    metalness: 0.35,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe6e4df,
    roughness: 0.18,
    metalness: 0.92,
  });

  const chairFrame = new THREE.MeshStandardMaterial({
    color: 0xdfd8ce,
    roughness: 0.42,
    metalness: 0.08,
  });

  const chairMesh = new THREE.MeshStandardMaterial({
    map: meshTex,
    color: 0xd8d1c7,
    roughness: 0.85,
    metalness: 0.02,
  });

  const windowFrame = new THREE.MeshStandardMaterial({
    color: 0xfbf5eb,
    roughness: 0.38,
    metalness: 0.05,
  });

  const windowSky = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: 0xffd28a,
    emissiveIntensity: 2.35,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });

  const ledStrip = new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: overrides.accentLed ?? 0xffb35c,
    emissiveIntensity: 2.8,
    roughness: 0.4,
  });

  const ledWashMat = new THREE.MeshBasicMaterial({
    map: createLinearWashTexture(),
    color: overrides.accentLed ?? 0xffffff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const deskLampGlow = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffbe66,
    emissiveIntensity: 2.6,
    roughness: 0.32,
  });

  const mushroomLampGlow = new THREE.MeshStandardMaterial({
    color: 0xff8d4d,
    emissive: 0xff6b2c,
    emissiveIntensity: 1.85,
    roughness: 0.28,
  });

  const candleGlow = new THREE.MeshStandardMaterial({
    color: 0xff843a,
    emissive: 0xff6d1c,
    emissiveIntensity: 2.4,
    roughness: 0.35,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    color: 0xb95f3c,
    roughness: 0.72,
    metalness: 0.02,
  });

  const creamCeramic = new THREE.MeshStandardMaterial({
    color: 0xeadfd1,
    roughness: 0.48,
    metalness: 0.04,
  });

  const sageCeramic = new THREE.MeshStandardMaterial({
    color: overrides.ceramicA ?? 0x8e9a78,
    roughness: 0.46,
    metalness: 0.04,
  });

  const peachCeramic = new THREE.MeshStandardMaterial({
    color: overrides.ceramicB ?? 0xd89f82,
    roughness: 0.42,
    metalness: 0.05,
  });

  const orangeCeramic = new THREE.MeshStandardMaterial({
    color: 0xde4b27,
    roughness: 0.36,
    metalness: 0.05,
  });

  const leafRich = new THREE.MeshStandardMaterial({
    color: 0x3b6333,
    roughness: 0.62,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const leafLight = new THREE.MeshStandardMaterial({
    color: 0x5c8442,
    roughness: 0.58,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const soil = new THREE.MeshStandardMaterial({
    color: 0x3a281d,
    roughness: 0.95,
  });

  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xf1e6d2,
    roughness: 0.9,
  });

  const materials = {
    plasterWall,
    plasterTrim,
    dioramaSlab,
    oakFloor,
    brick,
    walnut,
    darkWalnut,
    flutedWood,
    rug,
    whiteMatte,
    deskPullDark,
    charcoalMat,
    monitorFrame,
    chrome,
    chairFrame,
    chairMesh,
    windowFrame,
    windowSky,
    ledStrip,
    ledWashMat,
    deskLampGlow,
    mushroomLampGlow,
    candleGlow,
    terracotta,
    creamCeramic,
    sageCeramic,
    peachCeramic,
    orangeCeramic,
    leafRich,
    leafLight,
    soil,
    pageMat,
  };

  function dispose() {
    const texSet = new Set();
    const matSet = new Set();
    for (const mat of Object.values(materials)) {
      disposeMaterial(mat, texSet, matSet);
    }
  }

  return {
    ...materials,
    dispose,
  };
}
