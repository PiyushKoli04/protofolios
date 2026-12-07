// @ts-check
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

/**
 * Installs minimal DOM/Canvas2D stubs so procedural Three.js builders can run in Node.
 */
function installDomStubs() {
  const fakeCtx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
          return () => ({ addColorStop: () => {} });
        }
        if (prop === 'measureText') {
          return () => ({ width: 50 });
        }
        return () => {};
      },
    }
  );

  /** @type {any} */
  const g = globalThis;
  if (!g.document) {
    g.document = {
      createElement: () => ({ width: 512, height: 512, getContext: () => fakeCtx }),
      getElementById: () => null,
      querySelectorAll: () => [],
    };
  }
}

describe('Phase 0 Studio Baseline', () => {
  beforeAll(() => {
    installDomStubs();
  });

  it('builds complete room scene without NaN geometry or missing materials', async () => {
    const { createMaterialPalette } = await import('../src/materials.js');
    const { buildRoomShell } = await import('../src/room/shell.js');
    const { buildDeskArea } = await import('../src/room/deskArea.js');
    const { buildErgonomicChair } = await import('../src/room/chair.js');
    const { buildShelvesAndDecor } = await import('../src/room/shelvesAndDecor.js');
    const { buildAtmosphere } = await import('../src/room/atmosphere.js');

    const mats = createMaterialPalette();
    expect(mats.ledWashMat).toBeDefined();
    expect(mats.windowSky).toBeDefined();

    const shell = buildRoomShell(mats);
    const desk = buildDeskArea(mats);
    const chair = buildErgonomicChair(mats);
    const decor = buildShelvesAndDecor(mats);

    const scene = new THREE.Scene();
    scene.add(shell.group, desk.group, chair, decor.group);

    const atmosphere = buildAtmosphere(scene, mats, {
      deskLampLight: desk.deskLampLight,
      mushroomLight: decor.mushroomLight,
      candleLight: decor.candleLight,
      ledLights: desk.ledLights,
    });

    let meshCount = 0;
    let triangleCount = 0;
    const interactiveNames = new Set();

    scene.traverse((obj) => {
      const mesh = /** @type {THREE.Mesh} */ (obj);
      if (mesh.isMesh) {
        meshCount += 1;
        mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox;
        expect(box).not.toBeNull();
        expect(Number.isFinite(box.min.x)).toBe(true);
        expect(Number.isFinite(box.max.y)).toBe(true);

        const idx = mesh.geometry.getIndex();
        const pos = mesh.geometry.getAttribute('position');
        triangleCount += idx ? idx.count / 3 : pos.count / 3;

        if (mesh.name.startsWith('interactive-')) {
          interactiveNames.add(mesh.name);
        }
      }
    });

    expect(meshCount).toBeGreaterThan(500);
    expect(triangleCount).toBeLessThan(120_000);
    expect(interactiveNames).toEqual(
      new Set([
        'interactive-monitor',
        'interactive-desk-lamp',
        'interactive-mushroom-lamp',
        'interactive-candle',
      ])
    );

    // Exercise mood transitions & lamp toggle cleanly
    atmosphere.setMood('sunset');
    atmosphere.setMood('night');
    atmosphere.setMood('golden');
    atmosphere.setLampsEnabled(false);
    expect(atmosphere.isLampsEnabled()).toBe(false);
    atmosphere.setLampsEnabled(true);
    expect(atmosphere.isLampsEnabled()).toBe(true);
    atmosphere.update(1.25);
  });

  it('produces deterministic seeded PRNG sequences', async () => {
    const { seededRng } = await import('../src/room/helpers.js');
    const a = seededRng(777);
    const b = seededRng(777);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
