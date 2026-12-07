// @ts-check
/** @typedef {import('three').Object3D} Object3D */
/** @typedef {import('three').Material} Material */
/** @typedef {import('three').Texture} Texture */
/** @typedef {import('three').BufferGeometry} BufferGeometry */
/** @typedef {import('three').Mesh} Mesh */
/** @typedef {import('three').Points} Points */
/** @typedef {import('three').Line} Line */

/**
 * Enables castShadow and receiveShadow across all descendant meshes.
 * @template {Object3D} T
 * @param {T} object
 * @param {boolean} [cast]
 * @param {boolean} [receive]
 * @returns {T}
 */
export function enableShadows(object, cast = true, receive = true) {
  object.traverse((child) => {
    if (/** @type {Mesh} */ (child).isMesh) {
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

const TEXTURE_KEYS = /** @type {const} */ ([
  'map',
  'bumpMap',
  'roughnessMap',
  'metalnessMap',
  'normalMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'lightMap',
  'displacementMap',
  'envMap',
]);

/**
 * Disposes a single Material and any textures attached to it (unless skipped).
 * @param {Material} material
 * @param {Set<Texture>} [disposedTextures]
 * @param {Set<Material>} [disposedMaterials]
 */
export function disposeMaterial(
  material,
  disposedTextures = new Set(),
  disposedMaterials = new Set()
) {
  if (!material || disposedMaterials.has(material)) return;
  disposedMaterials.add(material);

  const anyMat = /** @type {any} */ (material);
  for (const key of TEXTURE_KEYS) {
    const tex = anyMat[key];
    if (tex && tex.isTexture && !disposedTextures.has(tex)) {
      disposedTextures.add(tex);
      tex.dispose();
    }
  }
  material.dispose();
}

/**
 * Recursively disposes all BufferGeometries, Materials, and Textures inside an Object3D tree.
 * @param {Object3D} root
 * @returns {{ geometries: number, materials: number, textures: number }}
 */
export function disposeObject3D(root) {
  /** @type {Set<BufferGeometry>} */
  const geometries = new Set();
  /** @type {Set<Material>} */
  const materials = new Set();
  /** @type {Set<Texture>} */
  const textures = new Set();

  root.traverse((obj) => {
    const mesh = /** @type {Mesh | Points | Line} */ (obj);
    if (mesh.geometry && !geometries.has(mesh.geometry)) {
      geometries.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mat = /** @type {Material | Material[] | undefined} */ (
      /** @type {any} */ (obj).material
    );
    if (Array.isArray(mat)) {
      for (const m of mat) {
        disposeMaterial(m, textures, materials);
      }
    } else if (mat) {
      disposeMaterial(mat, textures, materials);
    }
  });

  return {
    geometries: geometries.size,
    materials: materials.size,
    textures: textures.size,
  };
}
