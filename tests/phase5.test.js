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
 * Counts triangles, mesh draw calls (InstancedMesh = 1), and point lights.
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

/** @returns {Storage} */
function createMemoryStorage() {
  /** @type {Map<string, string>} */
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k) {
      return map.get(k) ?? null;
    },
    key(i) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k) {
      map.delete(k);
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
  };
}

describe('Phase 5 Remaining 3 Room Templates, Garage/Hall Props & 3 House Presets', () => {
  beforeAll(() => {
    installDomStubs();
  });

  it('builds Developer Den, Garage, and Certificate Hall within draw-call, triangle, and light budgets', async () => {
    const devDen = await import('../src/rooms/devDen/index.js');
    const garage = await import('../src/rooms/garage/index.js');
    const certificateHall = await import('../src/rooms/certificateHall/index.js');
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');
    const { createSlotSystem } = await import('../src/showcase/slotSystem.js');

    /** @type {Record<string, any>} */
    const measurements = {};

    /** @type {Array<[string, any]>} */
    const templates = [
      ['devDen', devDen],
      ['garage', garage],
      ['certificateHall', certificateHall],
    ];
    for (const [key, tpl] of templates) {
      const scene = new THREE.Scene();
      const atmosphere = createHouseAtmosphere(scene);
      const room = tpl.build({
        roomId: key,
        hasDoorOnLeft: true,
        hasDoorOnBack: true,
      });
      scene.add(room.group);
      room.setQualityMode('full');

      const propStats = measureRoomBudget(room.group);
      expect(propStats.drawCalls).toBeLessThanOrEqual(40);
      expect(propStats.pointLights).toBeLessThanOrEqual(4);

      const slots = createSlotSystem();
      const itemMap = new Map(tpl.defaultSampleItems.map((it) => [it.id, it]));
      for (const p of tpl.defaultPlacements) {
        const res = slots.placeItem({
          room,
          slotId: p.slotId,
          item: itemMap.get(p.itemId),
        });
        expect(res.ok).toBe(true);
      }

      const fullStats = measureRoomBudget(room.group);
      expect(fullStats.triangles).toBeLessThan(60_000);
      expect(fullStats.pointLights).toBeLessThanOrEqual(4);

      for (const mood of ['golden', 'sunset', 'night']) {
        atmosphere.setMood(mood);
        atmosphere.focusRoom(room, [0, 0, 0]);
      }

      measurements[key] = { props: propStats, withSamples: fullStats };

      slots.disposeAll();
      const disposed = room.dispose();
      expect(disposed.geometries).toBeGreaterThan(0);
      atmosphere.dispose();
    }

    // Check explicit Vehicle bay deep slot IDs on Garage
    expect(Object.keys(garage.slots)).toEqual(
      expect.arrayContaining(['car-1', 'car-2', 'workbench', 'pegboardWall'])
    );
    expect(measurements.devDen.props.drawCalls).toBeLessThanOrEqual(40);
    expect(measurements.garage.props.drawCalls).toBeLessThanOrEqual(40);
    expect(measurements.certificateHall.props.drawCalls).toBeLessThanOrEqual(40);
  });

  it('ships 3 curated House Presets covering all 6 templates, switches live up to 6 rooms, preserves uploads, and enforces single-active quality', async () => {
    const { HOUSE_PRESETS, instantiateHousePreset } = await import('../src/house/housePresets.js');
    const { computeHouseDoors, assignAdjacentDoors } = await import('../src/house/houseLayout.js');
    const { createStore } = await import('../src/core/store.js');
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');
    const { createRoomManager } = await import('../src/house/roomManager.js');
    const { createEditorController } = await import('../src/editor/editorController.js');

    expect(HOUSE_PRESETS).toHaveLength(3);
    const estate = instantiateHousePreset('grand-estate');
    expect(estate.rooms).toHaveLength(6);

    const templateSet = new Set(estate.rooms.map((r) => r.templateId));
    expect(templateSet).toEqual(
      new Set(['lounge', 'devDen', 'gamerDen', 'artistStudio', 'certificateHall', 'garage'])
    );

    // 3x2 connected grid produces 7 orthogonal hallway doors
    expect(computeHouseDoors(assignAdjacentDoors(estate.rooms))).toHaveLength(7);

    // Start in Preset 1 (4 rooms), add custom user upload, then switch to 6-room Grand Studio Estate
    const creator = instantiateHousePreset('creator-house');
    expect(creator.rooms).toHaveLength(4);

    const storage = createMemoryStorage();
    const store = createStore({
      rooms: creator.rooms,
      activeRoomId: creator.rooms[0].id,
      mood: creator.mood,
      lampsOn: true,
      activeCameraPreset: 'isometric',
      activeStationId: null,
      editMode: true,
      selectedItemId: null,
      items: {
        ...creator.items,
        'user-custom-photo': {
          id: 'user-custom-photo',
          type: 'Frame',
          title: 'My Custom Photo',
          tags: ['Upload'],
          media: { kind: 'image', url: 'data:image/png;base64,ABC' },
          meta: {},
          sample: false,
          status: 'ready',
        },
      },
      placements: creator.placements,
    });

    const controller = createEditorController({
      store,
      defaultItems: creator.items,
      defaultPlacements: creator.placements,
      storage,
    });

    const scene = new THREE.Scene();
    const atmo = createHouseAtmosphere(scene);
    const manager = createRoomManager({
      scene,
      atmosphere: atmo,
      rooms: creator.rooms,
      evictDelayMs: 40,
    });
    manager.setShowcaseData(store.getState().items, store.getState().placements);
    await manager.enterOverview(false);
    expect(manager.getLoadedRoomIds()).toHaveLength(4);

    // Switch live to 6-room Grand Studio Estate
    const switched = controller.applyHousePreset('grand-estate');
    expect(switched.rooms).toHaveLength(6);
    expect(store.getState().items['user-custom-photo']).toBeDefined();

    manager.setShowcaseData(store.getState().items, store.getState().placements);
    const syncRes = await manager.setRooms(store.getState().rooms || []);
    expect(syncRes.topologyChanged).toBe(true);
    expect(manager.getLoadedRoomIds()).toHaveLength(6);
    expect(manager.getDoors()).toHaveLength(7);

    // Enter Garage at (2,1) -> only Garage at 'full', neighbors at 'neighbor', non-neighbors hidden
    const garageActive = await manager.enterRoom('garage');
    expect(garageActive.roomConfig.id).toBe('garage');
    expect(garageActive.room.getQualityMode()).toBe('full');
    expect(manager.getRoomInstance('gamer-den')?.getQualityMode()).toBe('neighbor');
    expect(manager.getRoomInstance('certificate-hall')?.getQualityMode()).toBe('neighbor');
    expect(manager.getRoomInstance('lounge')?.group.visible).toBe(false);

    // Vehicle bay sample car-2 is mounted cleanly inside Garage
    expect(garageActive.slotSystem?.findMounted({ slotId: 'car-2' })?.item.type).toBe('Vehicle');

    // Undo restores Creator's House cleanly
    expect(controller.undo()).toBe(true);
    expect(store.getState().rooms).toHaveLength(4);
    expect(controller.redo()).toBe(true);
    expect(store.getState().rooms).toHaveLength(6);

    controller.dispose();
    manager.dispose();
    atmo.dispose();
  });
});
