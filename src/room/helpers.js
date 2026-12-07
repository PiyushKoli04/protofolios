// @ts-check
import * as THREE from 'three';

const pageMat = new THREE.MeshStandardMaterial({
  color: 0xf1e6d2,
  roughness: 0.9,
});

/**
 * Enables castShadow and receiveShadow across all descendant meshes.
 * @template {THREE.Object3D} T
 * @param {T} object
 * @param {boolean} [cast]
 * @param {boolean} [receive]
 * @returns {T}
 */
export function enableShadows(object, cast = true, receive = true) {
  object.traverse((child) => {
    if (/** @type {THREE.Mesh} */ (child).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return object;
}

/**
 * Deterministic linear congruential generator.
 * @param {number} [seed]
 * @returns {() => number}
 */
export function seededRng(seed = 123) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Creates a realistic hardcover book with cover wrap and recessed cream pages.
 */
export function createBook(thickness = 0.036, height = 0.22, depth = 0.16, coverColor = 0x7b5642) {
  const group = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({
    color: coverColor,
    roughness: 0.72,
    metalness: 0.03,
  });

  // Page block (slightly inset from top/bottom/spine)
  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(thickness * 0.8, height - 0.014, depth - 0.012),
    pageMat
  );
  pages.position.set(0, 0, -0.002);
  group.add(pages);

  // Spine facing +Z (outward toward room viewer on shelves)
  const spine = new THREE.Mesh(
    new THREE.BoxGeometry(thickness, height, 0.012),
    coverMat
  );
  spine.position.set(0, 0, depth * 0.5 - 0.006);
  group.add(spine);

  // Left & Right boards
  const boardGeo = new THREE.BoxGeometry(0.006, height, depth);
  const leftBoard = new THREE.Mesh(boardGeo, coverMat);
  leftBoard.position.x = -thickness * 0.5 + 0.003;
  const rightBoard = new THREE.Mesh(boardGeo, coverMat);
  rightBoard.position.x = thickness * 0.5 - 0.003;
  group.add(leftBoard, rightBoard);

  return enableShadows(group);
}

const BOOK_PALETTE = [
  0xd9cfc2,
  0x6b5648,
  0x8b4c39,
  0x4f6158,
  0xc8a97e,
  0x363438,
  0xa4795d,
  0x6f7c85,
  0xe4d6c4,
];

/**
 * Creates a natural row of upright/slightly-leaning books along X.
 */
export function createBookRow(count = 7, maxW = 0.36, baseH = 0.22, depth = 0.16, seed = 44) {
  const group = new THREE.Group();
  const rng = seededRng(seed);
  let cursor = 0;

  for (let i = 0; i < count; i++) {
    const thick = 0.025 + rng() * 0.024;
    if (cursor + thick > maxW) break;
    const h = baseH * (0.82 + rng() * 0.24);
    const d = depth * (0.88 + rng() * 0.14);
    const color = BOOK_PALETTE[Math.floor(rng() * BOOK_PALETTE.length)];
    const book = createBook(thick, h, d, color);

    const lean = i === count - 1 && rng() > 0.35 ? -0.14 : (rng() - 0.5) * 0.03;
    book.position.set(cursor + thick * 0.5 + (lean < 0 ? 0.015 : 0), h * 0.5, (rng() - 0.5) * 0.018);
    book.rotation.z = lean;
    group.add(book);
    cursor += thick + 0.004;
  }

  return group;
}

/**
 * Creates a horizontal stack of books resting on Y = 0.
 */
export function createBookStack(count = 3, width = 0.22, depth = 0.16, seed = 88) {
  const group = new THREE.Group();
  const rng = seededRng(seed);
  let y = 0;

  for (let i = 0; i < count; i++) {
    const thick = 0.026 + rng() * 0.014;
    const w = width * (0.88 + rng() * 0.12);
    const d = depth * (0.88 + rng() * 0.12);
    const color = BOOK_PALETTE[Math.floor(rng() * BOOK_PALETTE.length)];
    const book = createBook(thick, w, d, color);
    book.rotation.z = Math.PI / 2;
    book.rotation.y = (rng() - 0.5) * 0.16;
    book.position.set((rng() - 0.5) * 0.012, y + thick * 0.5, (rng() - 0.5) * 0.012);
    group.add(book);
    y += thick + 0.001;
  }

  return group;
}

/**
 * Creates a smooth lathe ceramic vase or pot from normalized [radius, y] pairs.
 */
export function createLatheVessel(points, material, segments = 24) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  const mesh = new THREE.Mesh(geo, material);
  return enableShadows(mesh);
}

/**
 * Creates a curved broad-leaf indoor plant in a ceramic pot.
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

  // Pot body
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

  // Soil disc
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(potRadius * 0.85, potRadius * 0.85, 0.02, 18),
    soilMat
  );
  soil.position.y = potHeight * 0.84;
  group.add(soil);

  // Sculpted curved leaf shape
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.055, 0.14, 0.068, 0.42, 0.0, 0.72);
  leafShape.bezierCurveTo(-0.068, 0.42, -0.055, 0.14, 0, 0);

  const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
  // Gently bend the leaf backwards along its length
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const bend = Math.pow(y / 0.72, 1.8) * 0.22;
    const cup = Math.abs(x) * 0.25;
    pos.setZ(i, bend - cup);
  }
  leafGeo.computeVertexNormals();

  for (let i = 0; i < leafCount; i++) {
    const angle = (i / leafCount) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const scale = (leafHeight / 0.72) * (0.72 + rng() * 0.38);
    const mat = i % 3 === 0 ? leafLightMat : leafMat;

    const pivot = new THREE.Group();
    pivot.position.set(
      Math.cos(angle) * potRadius * 0.22,
      potHeight * 0.84,
      Math.sin(angle) * potRadius * 0.22
    );
    pivot.rotation.y = angle;
    pivot.rotation.x = 0.22 + rng() * 0.38;

    const leaf = new THREE.Mesh(leafGeo, mat);
    leaf.scale.set(scale * (0.85 + rng() * 0.3), scale, scale);
    pivot.add(leaf);
    group.add(pivot);
  }

  return enableShadows(group);
}

/**
 * Creates a small rosette succulent in a mini pot.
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

