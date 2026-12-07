// @ts-check
import { beforeAll, describe, expect, it, vi } from 'vitest';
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

describe('Phase 1 Template, Slots, Camera & Disposal', () => {
  beforeAll(() => {
    installDomStubs();
  });

  it('supports pub-sub state updates with undo/redo history', async () => {
    const { createStore } = await import('../src/core/store.js');
    const store = createStore({
      activeRoomId: 'lounge',
      mood: 'golden',
      lampsOn: true,
      activeCameraPreset: 'isometric',
      activeStationId: null,
      items: {},
      placements: [],
    });

    const listener = vi.fn();
    const unsub = store.subscribe(listener);

    store.setState({ mood: 'sunset' }, { recordHistory: true });
    store.setState({ mood: 'night' }, { recordHistory: true });
    expect(store.getState().mood).toBe('night');
    expect(store.canUndo()).toBe(true);

    expect(store.undo()).toBe(true);
    expect(store.getState().mood).toBe('sunset');
    expect(store.undo()).toBe(true);
    expect(store.getState().mood).toBe('golden');
    expect(store.canRedo()).toBe(true);

    expect(store.redo()).toBe(true);
    expect(store.getState().mood).toBe('sunset');

    unsub();
    store.setState({ lampsOn: false });
    expect(listener).toHaveBeenCalledTimes(5);
  });

  it('mounts a Frame item into Lounge wallMain slot, rejects incompatible items, and zooms/returns', async () => {
    const loungeModule = await import('../src/rooms/lounge/index.js');
    const { createSlotSystem, isSlotCompatible } = await import('../src/showcase/slotSystem.js');
    const { useStationCamera } = await import('../src/engine/stationCamera.js');
    const { resolveInteractiveHit } = await import('../src/engine/picking.js');

    const scene = new THREE.Scene();
    const room = loungeModule.build({ scene, mood: 'golden' });
    scene.add(room.group);

    const slotSystem = createSlotSystem();

    /** @type {import('../src/core/store.js').ShowcaseItem} */
    const frameItem = {
      id: 'frame-1',
      type: 'Frame',
      title: 'Test Artwork',
      tags: ['Sample'],
      media: { kind: 'none' },
      meta: {},
      sample: true,
      status: 'ready',
    };

    /** @type {import('../src/core/store.js').ShowcaseItem} */
    const screenItem = {
      id: 'screen-1',
      type: 'Screen',
      title: 'Repo Reel',
      tags: [],
      media: { kind: 'none' },
      meta: {},
      sample: true,
      status: 'ready',
    };

    expect(isSlotCompatible(room.slotDefs.wallMain, frameItem)).toBe(true);
    expect(isSlotCompatible(room.slotDefs.wallMain, screenItem)).toBe(false);

    const badPlace = slotSystem.placeItem({ room, slotId: 'wallMain', item: screenItem });
    expect(badPlace.ok).toBe(false);

    const goodPlace = slotSystem.placeItem({ room, slotId: 'wallMain', item: frameItem });
    expect(goodPlace.ok).toBe(true);
    expect(room.slots.wallMain.children.length).toBe(1);

    // Clicking any child mesh of the mounted frame resolves to frame-1 / wallMain
    const leafChild = goodPlace.mesh.children[0];
    const hit = resolveInteractiveHit(leafChild);
    expect(hit).not.toBeNull();
    expect(hit?.itemId).toBe('frame-1');
    expect(hit?.slotId).toBe('wallMain');

    // Camera enters station mode on Frame click and returns cleanly on exitStation()
    const camera = new THREE.PerspectiveCamera(27, 1.6, 0.1, 80);
    const stationCamera = useStationCamera({
      camera,
      domElement: null,
      presets: loungeModule.meta.cameraPresets,
      initialPreset: 'isometric',
      reducedMotion: false,
    });

    expect(stationCamera.getMode()).toBe('room');
    const startPos = camera.position.clone();

    stationCamera.enterStation(room.slotDefs.wallMain.cameraPose, frameItem.id);
    expect(stationCamera.getMode()).toBe('station');
    expect(stationCamera.getActiveStationId()).toBe('frame-1');

    // Advance 1s to complete the 900ms glide
    stationCamera.update(1.0);
    expect(camera.position.x).toBeCloseTo(room.slotDefs.wallMain.cameraPose.pos[0], 3);
    expect(camera.position.y).toBeCloseTo(room.slotDefs.wallMain.cameraPose.pos[1], 3);
    expect(camera.position.z).toBeCloseTo(room.slotDefs.wallMain.cameraPose.pos[2], 3);

    // Back returns to saved room pose
    expect(stationCamera.exitStation()).toBe(true);
    expect(stationCamera.getMode()).toBe('room');
    stationCamera.update(1.0);
    expect(camera.position.distanceTo(startPos)).toBeLessThan(0.001);

    stationCamera.dispose();
    slotSystem.disposeAll();
    room.dispose();
  });

  it('disposes all geometries, materials, and textures with zero growth across room cycles', async () => {
    const loungeModule = await import('../src/rooms/lounge/index.js');
    const { createSlotSystem } = await import('../src/showcase/slotSystem.js');

    /** @type {Set<THREE.BufferGeometry>} */
    const activeGeos = new Set();
    /** @type {Set<THREE.Material>} */
    const activeMats = new Set();
    /** @type {Set<THREE.Texture>} */
    const activeTexs = new Set();

    const origGeoDispose = THREE.BufferGeometry.prototype.dispose;
    const origMatDispose = THREE.Material.prototype.dispose;
    const origTexDispose = THREE.Texture.prototype.dispose;

    const geoSpy = vi
      .spyOn(THREE.BufferGeometry.prototype, 'dispose')
      .mockImplementation(function () {
        activeGeos.delete(this);
        return origGeoDispose.call(this);
      });
    const matSpy = vi.spyOn(THREE.Material.prototype, 'dispose').mockImplementation(function () {
      activeMats.delete(this);
      return origMatDispose.call(this);
    });
    const texSpy = vi.spyOn(THREE.Texture.prototype, 'dispose').mockImplementation(function () {
      activeTexs.delete(this);
      return origTexDispose.call(this);
    });

    const cycleStats = [];

    for (let c = 0; c < 3; c++) {
      const scene = new THREE.Scene();
      const room = loungeModule.build({ scene, mood: 'golden' });
      scene.add(room.group);

      const slotSystem = createSlotSystem();
      slotSystem.placeItem({
        room,
        slotId: 'wallMain',
        item: {
          id: `cycle-frame-${c}`,
          type: 'Frame',
          title: 'Cycle Study',
          tags: ['Sample'],
          media: { kind: 'none' },
          meta: {},
          sample: true,
          status: 'ready',
        },
      });

      scene.traverse((obj) => {
        const anyObj = /** @type {any} */ (obj);
        if (anyObj.geometry) activeGeos.add(anyObj.geometry);
        const m = anyObj.material;
        const list = Array.isArray(m) ? m : m ? [m] : [];
        for (const mat of list) {
          activeMats.add(mat);
          if (mat.map) activeTexs.add(mat.map);
          if (mat.bumpMap) activeTexs.add(mat.bumpMap);
          if (mat.roughnessMap) activeTexs.add(mat.roughnessMap);
          if (mat.emissiveMap) activeTexs.add(mat.emissiveMap);
        }
      });

      slotSystem.disposeAll();
      const disposed = room.dispose();
      cycleStats.push(disposed);

      expect(activeGeos.size).toBe(0);
      expect(activeMats.size).toBe(0);
      expect(activeTexs.size).toBe(0);
    }

    expect(cycleStats[0]).toEqual(cycleStats[1]);
    expect(cycleStats[1]).toEqual(cycleStats[2]);

    geoSpy.mockRestore();
    matSpy.mockRestore();
    texSpy.mockRestore();
  });
});
