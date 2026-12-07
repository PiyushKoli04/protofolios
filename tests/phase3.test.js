// @ts-check
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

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

/**
 * Counts triangles, mesh draw calls (counting InstancedMesh as 1), and point lights in a room.
 * @param {THREE.Object3D} root
 */
function measureRoomBudget(root) {
  let drawCalls = 0;
  let triangles = 0;
  let pointLights = 0;

  root.traverse((obj) => {
    const anyObj = /** @type {any} */ (obj);
    if (anyObj.isMesh && obj.visible) {
      drawCalls += 1;
      const idx = anyObj.geometry.getIndex();
      const pos = anyObj.geometry.getAttribute('position');
      const baseTris = idx ? idx.count / 3 : pos.count / 3;
      const count = anyObj.isInstancedMesh ? anyObj.count : 1;
      triangles += baseTris * count;
    }
    if (anyObj.isPointLight) {
      pointLights += 1;
    }
  });

  return { drawCalls, triangles: Math.round(triangles), pointLights };
}

describe('Phase 3 Gamer Den & Artist Studio Templates', () => {
  beforeAll(() => {
    installDomStubs();
  });

  it('builds Gamer Den within triangle/draw-call/light budgets, supports 3 moods and sample slots', async () => {
    const gamerDen = await import('../src/rooms/gamerDen/index.js');
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');
    const { createSlotSystem } = await import('../src/showcase/slotSystem.js');

    const scene = new THREE.Scene();
    const atmosphere = createHouseAtmosphere(scene);
    const room = gamerDen.build({ roomId: 'gamer-den', hasDoorOnLeft: true });
    scene.add(room.group);
    room.setQualityMode('full');

    const propStats = measureRoomBudget(room.group);
    expect(propStats.drawCalls).toBeLessThanOrEqual(40);

    const slots = createSlotSystem();
    const itemMap = new Map(gamerDen.defaultSampleItems.map((it) => [it.id, it]));
    for (const p of gamerDen.defaultPlacements) {
      const res = slots.placeItem({ room, slotId: p.slotId, item: itemMap.get(p.itemId) });
      expect(res.ok).toBe(true);
    }

    const stats = measureRoomBudget(room.group);
    expect(stats.triangles).toBeLessThan(60_000);
    expect(stats.drawCalls).toBeLessThanOrEqual(60);
    expect(stats.pointLights).toBeLessThanOrEqual(4);

    for (const m of ['golden', 'sunset', 'night']) {
      atmosphere.setMood(m);
      atmosphere.focusRoom(room, [0, 0, 0]);
    }

    slots.disposeAll();
    const disposed = room.dispose();
    expect(disposed.geometries).toBeGreaterThan(0);
    atmosphere.dispose();
  });

  it('builds Artist Studio with easel, 8 wall frames, turntable pedestal, and passes budgets', async () => {
    const artistStudio = await import('../src/rooms/artistStudio/index.js');
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');
    const { createSlotSystem } = await import('../src/showcase/slotSystem.js');

    const scene = new THREE.Scene();
    const atmosphere = createHouseAtmosphere(scene);
    const room = artistStudio.build({ roomId: 'artist-studio', hasDoorOnBack: true });
    scene.add(room.group);
    room.setQualityMode('full');

    const propStats = measureRoomBudget(room.group);
    expect(propStats.drawCalls).toBeLessThanOrEqual(40);

    const slots = createSlotSystem();
    const itemMap = new Map(artistStudio.defaultSampleItems.map((it) => [it.id, it]));
    for (const p of artistStudio.defaultPlacements) {
      const res = slots.placeItem({ room, slotId: p.slotId, item: itemMap.get(p.itemId) });
      expect(res.ok).toBe(true);
    }

    // Verify turntable animation hook spins pedestal sculpture cleanly
    let spinnerRotBefore = 0;
    let spinnerObj = null;
    room.slots.pedestal.traverse((o) => {
      if (o.userData.isTurntable) {
        spinnerObj = o;
        spinnerRotBefore = o.rotation.y;
      }
    });
    expect(spinnerObj).not.toBeNull();
    room.update(0.5);
    expect(/** @type {any} */ (spinnerObj).rotation.y).toBeGreaterThan(spinnerRotBefore);

    const stats = measureRoomBudget(room.group);
    expect(stats.triangles).toBeLessThan(60_000);
    expect(stats.drawCalls).toBeLessThanOrEqual(50);
    expect(stats.pointLights).toBeLessThanOrEqual(4);

    for (const m of ['golden', 'sunset', 'night']) {
      atmosphere.setMood(m);
      atmosphere.focusRoom(room, [0, 0, 0]);
    }

    slots.disposeAll();
    room.dispose();
    atmosphere.dispose();
  });
});
