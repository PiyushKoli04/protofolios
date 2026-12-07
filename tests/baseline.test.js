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

describe('Lounge Template Baseline', () => {
  beforeAll(() => {
    installDomStubs();
  });

  it('builds complete Lounge scene without NaN geometry or missing interactive props', async () => {
    const loungeModule = await import('../src/rooms/lounge/index.js');
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');

    const scene = new THREE.Scene();
    const atmosphere = createHouseAtmosphere(scene);
    const room = loungeModule.build({ roomId: 'lounge' });
    scene.add(room.group);

    room.setQualityMode('full');
    atmosphere.focusRoom(room, [0, 0, 0]);

    let meshCount = 0;
    let triangleCount = 0;
    const interactiveNames = new Set();

    room.group.traverse((obj) => {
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

    atmosphere.setMood('sunset');
    atmosphere.setMood('night');
    atmosphere.setMood('golden');
    atmosphere.setLampsEnabled(false);
    expect(atmosphere.isLampsEnabled()).toBe(false);
    atmosphere.setLampsEnabled(true);
    expect(atmosphere.isLampsEnabled()).toBe(true);
    atmosphere.update(1.25);

    room.dispose();
    atmosphere.dispose();
  });

  it('produces deterministic seeded PRNG sequences', async () => {
    const { seededRng } = await import('../src/engine/helpers.js');
    const a = seededRng(777);
    const b = seededRng(777);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
