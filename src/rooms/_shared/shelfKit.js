// @ts-check
import * as THREE from 'three';
import { enableShadows, seededRng } from '../../engine/helpers.js';

const BOOK_PALETTE = [
  0xd9cfc2, 0x6b5648, 0x8b4c39, 0x4f6158, 0xc8a97e, 0x363438, 0xa4795d, 0x6f7c85, 0xe4d6c4,
];

/**
 * Creates a realistic hardcover book with cover wrap and recessed cream pages.
 * @param {THREE.Material} pageMat
 * @param {number} [thickness]
 * @param {number} [height]
 * @param {number} [depth]
 * @param {number} [coverColor]
 */
export function createBook(
  pageMat,
  thickness = 0.036,
  height = 0.22,
  depth = 0.16,
  coverColor = 0x7b5642
) {
  const group = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({
    color: coverColor,
    roughness: 0.72,
    metalness: 0.03,
  });

  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(thickness * 0.8, height - 0.014, depth - 0.012),
    pageMat
  );
  pages.position.set(0, 0, -0.002);
  group.add(pages);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(thickness, height, 0.012), coverMat);
  spine.position.set(0, 0, depth * 0.5 - 0.006);
  group.add(spine);

  const boardGeo = new THREE.BoxGeometry(0.006, height, depth);
  const leftBoard = new THREE.Mesh(boardGeo, coverMat);
  leftBoard.position.x = -thickness * 0.5 + 0.003;
  const rightBoard = new THREE.Mesh(boardGeo, coverMat);
  rightBoard.position.x = thickness * 0.5 - 0.003;
  group.add(leftBoard, rightBoard);

  return enableShadows(group);
}

/**
 * Creates a natural row of upright/slightly-leaning books along X.
 * @param {THREE.Material} pageMat
 * @param {number} [count]
 * @param {number} [maxW]
 * @param {number} [baseH]
 * @param {number} [depth]
 * @param {number} [seed]
 */
export function createBookRow(
  pageMat,
  count = 7,
  maxW = 0.36,
  baseH = 0.22,
  depth = 0.16,
  seed = 44
) {
  const group = new THREE.Group();
  const rng = seededRng(seed);
  let cursor = 0;

  for (let i = 0; i < count; i++) {
    const thick = 0.025 + rng() * 0.024;
    if (cursor + thick > maxW) break;
    const h = baseH * (0.82 + rng() * 0.24);
    const d = depth * (0.88 + rng() * 0.14);
    const color = BOOK_PALETTE[Math.floor(rng() * BOOK_PALETTE.length)];
    const book = createBook(pageMat, thick, h, d, color);

    const lean = i === count - 1 && rng() > 0.35 ? -0.14 : (rng() - 0.5) * 0.03;
    book.position.set(
      cursor + thick * 0.5 + (lean < 0 ? 0.015 : 0),
      h * 0.5,
      (rng() - 0.5) * 0.018
    );
    book.rotation.z = lean;
    group.add(book);
    cursor += thick + 0.004;
  }

  return group;
}

/**
 * Creates a horizontal stack of books resting on Y = 0.
 * @param {THREE.Material} pageMat
 * @param {number} [count]
 * @param {number} [width]
 * @param {number} [depth]
 * @param {number} [seed]
 */
export function createBookStack(pageMat, count = 3, width = 0.22, depth = 0.16, seed = 88) {
  const group = new THREE.Group();
  const rng = seededRng(seed);
  let y = 0;

  for (let i = 0; i < count; i++) {
    const thick = 0.026 + rng() * 0.014;
    const w = width * (0.88 + rng() * 0.12);
    const d = depth * (0.88 + rng() * 0.12);
    const color = BOOK_PALETTE[Math.floor(rng() * BOOK_PALETTE.length)];
    const book = createBook(pageMat, thick, w, d, color);
    book.rotation.z = Math.PI / 2;
    book.rotation.y = (rng() - 0.5) * 0.16;
    book.position.set((rng() - 0.5) * 0.012, y + thick * 0.5, (rng() - 0.5) * 0.012);
    group.add(book);
    y += thick + 0.001;
  }

  return group;
}

/**
 * Creates a smooth lathe ceramic vase or pot from [radius, y] profile pairs.
 * @param {Array<[number, number]>} points
 * @param {THREE.Material} material
 * @param {number} [segments]
 */
export function createLatheVessel(points, material, segments = 24) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  const mesh = new THREE.Mesh(geo, material);
  return enableShadows(mesh);
}
