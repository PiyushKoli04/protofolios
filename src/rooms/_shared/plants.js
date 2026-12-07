// @ts-check
import * as THREE from 'three';
import { enableShadows, mergeStaticMeshes, seededRng } from '../../engine/helpers.js';
import { createLatheVessel } from './shelfKit.js';

/**
 * Creates a curved broad-leaf indoor plant in a ceramic pot.
 * @param {{
 *   potMat: THREE.Material,
 *   leafMat: THREE.Material,
 *   leafLightMat: THREE.Material,
 *   soilMat: THREE.Material,
 *   potRadius?: number,
 *   potHeight?: number,
 *   leafCount?: number,
 *   leafHeight?: number,
 *   seed?: number,
 * }} opts
 */
export function createBroadLeafPlant({
  potMat,
  leafMat,
  leafLightMat,
  soilMat,
  potRadius = 0.13,
  potHeight = 0.2,
  leafCount = 13,
  leafHeight = 0.38,
  seed = 301,
}) {
  const group = new THREE.Group();
  const rng = seededRng(seed);

  /** @type {Array<[number, number]>} */
  const potProfile = [
    [0, 0],
    [potRadius * 0.78, 0],
    [potRadius * 0.96, potHeight * 0.45],
    [potRadius, potHeight],
    [potRadius * 0.86, potHeight],
    [potRadius * 0.82, potHeight * 0.75],
    [0, potHeight * 0.75],
  ];
  const pot = createLatheVessel(potProfile, potMat, 24);
  group.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(potRadius * 0.85, potRadius * 0.85, 0.02, 18),
    soilMat
  );
  soil.position.y = potHeight * 0.84;
  group.add(soil);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.055, 0.14, 0.068, 0.42, 0.0, 0.72);
  leafShape.bezierCurveTo(-0.068, 0.42, -0.055, 0.14, 0, 0);

  const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const bend = Math.pow(y / 0.72, 1.8) * 0.22;
    const cup = Math.abs(x) * 0.25;
    pos.setZ(i, bend - cup);
  }
  leafGeo.computeVertexNormals();

  /** @type {THREE.Mesh[]} */
  const darkLeaves = [];
  /** @type {THREE.Mesh[]} */
  const lightLeaves = [];

  for (let i = 0; i < leafCount; i++) {
    const angle = (i / leafCount) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const scale = (leafHeight / 0.72) * (0.72 + rng() * 0.38);
    const isLight = i % 3 === 0;

    const pivot = new THREE.Group();
    pivot.position.set(
      Math.cos(angle) * potRadius * 0.22,
      potHeight * 0.84,
      Math.sin(angle) * potRadius * 0.22
    );
    pivot.rotation.y = angle;
    pivot.rotation.x = 0.22 + rng() * 0.38;

    const leaf = new THREE.Mesh(leafGeo.clone(), isLight ? leafLightMat : leafMat);
    leaf.scale.set(scale * (0.85 + rng() * 0.3), scale, scale);
    pivot.add(leaf);
    pivot.updateMatrixWorld(true);
    leaf.applyMatrix4(pivot.matrixWorld);
    (isLight ? lightLeaves : darkLeaves).push(leaf);
  }
  leafGeo.dispose();

  if (darkLeaves.length > 0) group.add(mergeStaticMeshes(darkLeaves, leafMat));
  if (lightLeaves.length > 0) group.add(mergeStaticMeshes(lightLeaves, leafLightMat));

  return enableShadows(group);
}

/**
 * Creates a small rosette succulent in a mini pot.
 * @param {THREE.Material} potMat
 * @param {THREE.Material} leafMat
 * @param {THREE.Material} soilMat
 * @param {number} [seed]
 */
export function createSucculentPlant(potMat, leafMat, soilMat, seed = 555) {
  const group = new THREE.Group();
  const rng = seededRng(seed);

  const pot = createLatheVessel(
    [
      [0, 0],
      [0.048, 0],
      [0.064, 0.085],
      [0.054, 0.085],
      [0.05, 0.068],
      [0, 0.068],
    ],
    potMat,
    18
  );
  group.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 14), soilMat);
  soil.position.y = 0.072;
  group.add(soil);

  const petalGeo = new THREE.ConeGeometry(0.018, 0.068, 6);
  petalGeo.translate(0, 0.034, 0);

  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 7 : 5;
    const tilt = ring === 0 ? 0.82 : 0.42;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + ring * 0.4 + rng() * 0.2;
      const petal = new THREE.Mesh(petalGeo, leafMat);
      petal.position.set(0, 0.075, 0);
      petal.rotation.order = 'YXZ';
      petal.rotation.y = ang;
      petal.rotation.x = tilt;
      group.add(petal);
    }
  }

  return enableShadows(group);
}

/**
 * Creates a trailing pothos plant with draping vines.
 * @param {THREE.Material} potMat
 * @param {THREE.Material} leafMat
 * @param {THREE.Material} leafLightMat
 * @param {THREE.Material} soilMat
 */
export function createTrailingPothos(potMat, leafMat, leafLightMat, soilMat) {
  const group = new THREE.Group();
  const rng = seededRng(808);

  const pot = createLatheVessel(
    [
      [0, 0],
      [0.068, 0],
      [0.088, 0.13],
      [0.078, 0.13],
      [0.072, 0.1],
      [0, 0.1],
    ],
    potMat,
    20
  );
  group.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.015, 16), soilMat);
  soil.position.y = 0.105;
  group.add(soil);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.028, 0.015, 0.032, 0.045, 0, 0.075);
  leafShape.bezierCurveTo(-0.032, 0.045, -0.028, 0.015, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rng() * 0.4;
    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat : leafLightMat);
    leaf.position.set(Math.cos(a) * 0.04, 0.125 + rng() * 0.04, Math.sin(a) * 0.04);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = a;
    leaf.rotation.x = 0.75 + rng() * 0.5;
    leaf.scale.setScalar(0.85 + rng() * 0.45);
    group.add(leaf);
  }

  const vineDefs = [
    { startZ: -0.03, drop: 0.62, swayZ: -0.06, outX: 0.16 },
    { startZ: 0.02, drop: 0.78, swayZ: 0.05, outX: 0.18 },
    { startZ: 0.06, drop: 0.5, swayZ: 0.09, outX: 0.15 },
    { startZ: -0.06, drop: 0.44, swayZ: -0.09, outX: 0.14 },
  ];

  vineDefs.forEach((v, idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 0.12, v.startZ),
      new THREE.Vector3(v.outX * 0.7, 0.14, v.startZ + v.swayZ * 0.3),
      new THREE.Vector3(v.outX, -0.08, v.startZ + v.swayZ * 0.6),
      new THREE.Vector3(v.outX + 0.02, -v.drop * 0.55, v.startZ + v.swayZ),
      new THREE.Vector3(v.outX - 0.01, -v.drop, v.startZ + v.swayZ * 0.7),
    ]);
    const vineGeo = new THREE.TubeGeometry(curve, 18, 0.0045, 5, false);
    const vine = new THREE.Mesh(vineGeo, leafMat);
    group.add(vine);

    const steps = 11;
    for (let s = 2; s <= steps; s++) {
      const t = s / steps;
      const pt = curve.getPoint(t);
      const leaf = new THREE.Mesh(leafGeo, (s + idx) % 3 === 0 ? leafLightMat : leafMat);
      leaf.position.copy(pt);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = (s % 2 === 0 ? 1 : -1) * (0.7 + rng() * 0.7) + Math.PI * 0.5;
      leaf.rotation.x = 1.2 + rng() * 0.55;
      leaf.scale.setScalar(0.68 + rng() * 0.42);
      group.add(leaf);
    }
  });

  return enableShadows(group);
}
