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
    getItem(key) {
      return map.has(key) ? map.get(key) || null : null;
    },
    key(index) {
      return Array.from(map.keys())[index] || null;
    },
    removeItem(key) {
      map.delete(key);
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

describe('Phase 4 Inventory, Upload Pipeline, Editor & Draft Persistence', () => {
  beforeAll(() => {
    installDomStubs();
  });

  it('rejects invalid files, missing ownership, oversized files, and room quota breaches with friendly errors', async () => {
    const { validateImageUpload, checkRoomQuota, MAX_FILE_BYTES, MAX_ITEMS_PER_ROOM } =
      await import('../src/showcase/inventory.js');

    const noConsent = validateImageUpload(
      { name: 'art.png', type: 'image/png', size: 1024 },
      { ownershipConfirmed: false }
    );
    expect(noConsent.ok).toBe(false);
    expect(noConsent.reason).toContain('own this artwork');

    const badMime = validateImageUpload(
      { name: 'payload.exe', type: 'application/x-msdownload', size: 2048 },
      { ownershipConfirmed: true }
    );
    expect(badMime.ok).toBe(false);
    expect(badMime.reason).toContain('Unsupported file');

    const emptyFile = validateImageUpload(
      { name: 'empty.webp', type: 'image/webp', size: 0 },
      { ownershipConfirmed: true }
    );
    expect(emptyFile.ok).toBe(false);
    expect(emptyFile.reason).toContain('empty');

    const tooBig = validateImageUpload(
      { name: 'huge.png', type: 'image/png', size: MAX_FILE_BYTES + 1 },
      { ownershipConfirmed: true }
    );
    expect(tooBig.ok).toBe(false);
    expect(tooBig.reason).toContain('15 MB');

    const fullPlacements = Array.from({ length: MAX_ITEMS_PER_ROOM }, (_, idx) => ({
      itemId: `item-${idx}`,
      roomId: 'artist-studio',
      slotId: `slot-${idx}`,
    }));
    const quotaFail = checkRoomQuota(fullPlacements, 'artist-studio', 'new-slot');
    expect(quotaFail.ok).toBe(false);
    expect(quotaFail.reason).toContain('Room quota reached');
  });

  it('emits pending shimmer state before transitioning uploads to ready state', async () => {
    const { processImageUpload } = await import('../src/showcase/inventory.js');

    /** @type {string[]} */
    const seenStatuses = [];
    const res = await processImageUpload({
      file: { name: 'sunset_study.png', type: 'image/png', size: 120_000 },
      itemType: 'Frame',
      ownershipConfirmed: true,
      onPending: (item) => {
        seenStatuses.push(item.status);
      },
      processor: async () => ({
        url: 'data:image/webp;base64,AAAA',
        thumbUrl: 'data:image/webp;base64,BBBB',
        width: 1600,
        height: 1200,
      }),
    });

    expect(seenStatuses).toEqual(['pending']);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.item.status).toBe('ready');
      expect(res.item.sample).toBe(false);
      expect(res.item.title).toBe('sunset study');
      expect(res.item.media.thumbUrl).toBe('data:image/webp;base64,BBBB');
    }
  });

  it('uploads 5 images, places them in Artist Studio, persists via draft storage, and restores after simulated reload', async () => {
    const { createStore } = await import('../src/core/store.js');
    const { loadDraft } = await import('../src/core/draftStorage.js');
    const { createDefaultHouseLayout } = await import('../src/house/houseLayout.js');
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');
    const { createRoomManager } = await import('../src/house/roomManager.js');
    const { createEditorController } = await import('../src/editor/editorController.js');
    const artistStudio = await import('../src/rooms/artistStudio/index.js');

    const storage = createMemoryStorage();
    const rooms = createDefaultHouseLayout();
    /** @type {Record<string, any>} */
    const defaultItems = Object.fromEntries(
      artistStudio.defaultSampleItems.map((it) => [it.id, it])
    );
    const defaultPlacements = artistStudio.defaultPlacements.map((p) => ({
      ...p,
      roomId: 'artist-studio',
    }));

    const store = createStore({
      rooms,
      activeRoomId: 'artist-studio',
      mood: 'golden',
      lampsOn: true,
      activeCameraPreset: 'isometric',
      activeStationId: null,
      editMode: true,
      selectedItemId: null,
      items: defaultItems,
      placements: defaultPlacements,
    });

    const controller = createEditorController({
      store,
      defaultItems,
      defaultPlacements,
      storage,
    });

    const fakeFiles = [1, 2, 3, 4, 5].map((n) => ({
      name: `painting_${n}.png`,
      type: 'image/png',
      size: 64_000 + n * 1000,
    }));

    const uploadRes = await controller.uploadImages(fakeFiles, {
      itemType: 'Frame',
      ownershipConfirmed: true,
      processor: async (f) => ({
        url: `data:image/png;base64,full-${f.name}`,
        thumbUrl: `data:image/png;base64,thumb-${f.name}`,
        width: 1024,
        height: 768,
      }),
    });

    expect(uploadRes.errors).toHaveLength(0);
    expect(uploadRes.uploaded).toHaveLength(5);

    const sceneA = new THREE.Scene();
    const atmoA = createHouseAtmosphere(sceneA);
    const managerA = createRoomManager({
      scene: sceneA,
      atmosphere: atmoA,
      rooms,
    });
    managerA.setShowcaseData(store.getState().items, store.getState().placements);
    const activeA = await managerA.enterRoom('artist-studio');

    const frameSlotIds = Object.values(activeA.room.slotDefs)
      .filter((def) => def.allowedTypes.includes('Frame'))
      .map((def) => def.id)
      .slice(0, 5);
    expect(frameSlotIds).toHaveLength(5);

    for (let i = 0; i < 5; i++) {
      const placeRes = controller.placeItemInSlot(
        activeA.room,
        'artist-studio',
        frameSlotIds[i],
        uploadRes.uploaded[i].id
      );
      expect(placeRes.ok).toBe(true);
    }

    // Also test incompatible placement rejection + slot guides
    const incompatibleSlot = Object.values(activeA.room.slotDefs).find(
      (def) => !def.allowedTypes.includes('Frame')
    );
    if (incompatibleSlot) {
      activeA.slotSystem?.showSlotGuides(activeA.room, uploadRes.uploaded[0]);
      const badPlace = controller.placeItemInSlot(
        activeA.room,
        'artist-studio',
        incompatibleSlot.id,
        uploadRes.uploaded[0].id
      );
      expect(badPlace.ok).toBe(false);
      expect(badPlace.reason).toContain('does not fit');
      activeA.slotSystem?.clearSlotGuides();
    }

    controller.flushAutosave();
    managerA.dispose();
    atmoA.dispose();
    controller.dispose();

    // Simulate full page reload from draftStorage
    const restoredDraft = loadDraft(storage);
    expect(restoredDraft).not.toBeNull();
    expect(Object.keys(restoredDraft?.items || {})).toEqual(
      expect.arrayContaining(uploadRes.uploaded.map((u) => u.id))
    );

    const sceneB = new THREE.Scene();
    const atmoB = createHouseAtmosphere(sceneB);
    const managerB = createRoomManager({
      scene: sceneB,
      atmosphere: atmoB,
      rooms: restoredDraft?.rooms || rooms,
    });
    managerB.setShowcaseData(restoredDraft?.items || {}, restoredDraft?.placements || []);
    const activeB = await managerB.enterRoom('artist-studio');

    for (let i = 0; i < 5; i++) {
      const mounted = activeB.slotSystem?.findMounted({ slotId: frameSlotIds[i] });
      expect(mounted).not.toBeNull();
      expect(mounted?.item.id).toBe(uploadRes.uploaded[i].id);
      expect(mounted?.item.status).toBe('ready');
    }

    managerB.dispose();
    atmoB.dispose();
  });

  it('supports undo/redo identically across placement, metadata edit, transform, remove, rename, palette, and reset', async () => {
    const { createStore } = await import('../src/core/store.js');
    const { createDefaultHouseLayout } = await import('../src/house/houseLayout.js');
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');
    const { createRoomManager } = await import('../src/house/roomManager.js');
    const { createEditorController } = await import('../src/editor/editorController.js');
    const artistStudio = await import('../src/rooms/artistStudio/index.js');

    const storage = createMemoryStorage();
    const rooms = createDefaultHouseLayout();
    /** @type {Record<string, any>} */
    const defaultItems = Object.fromEntries(
      artistStudio.defaultSampleItems.map((it) => [it.id, it])
    );
    const defaultPlacements = artistStudio.defaultPlacements.map((p) => ({
      ...p,
      roomId: 'artist-studio',
    }));

    const store = createStore({
      rooms,
      activeRoomId: 'artist-studio',
      mood: 'golden',
      lampsOn: true,
      activeCameraPreset: 'isometric',
      activeStationId: null,
      editMode: true,
      selectedItemId: null,
      items: defaultItems,
      placements: defaultPlacements,
    });

    const controller = createEditorController({
      store,
      defaultItems,
      defaultPlacements,
      storage,
    });

    const scene = new THREE.Scene();
    const atmo = createHouseAtmosphere(scene);
    const manager = createRoomManager({ scene, atmosphere: atmo, rooms });
    manager.setShowcaseData(store.getState().items, store.getState().placements);
    await manager.enterRoom('artist-studio');

    const initialTargetSlot = defaultPlacements[0].slotId;
    const initialTargetItemId = defaultPlacements[0].itemId;
    const initialSnapshot = structuredClone({
      rooms: store.getState().rooms,
      items: store.getState().items,
      placements: store.getState().placements,
    });

    // 1. Metadata + transform edit
    controller.updatePlacedItem(
      initialTargetItemId,
      { title: 'Renamed Canvas Piece', description: 'Live edit description' },
      {
        roomId: 'artist-studio',
        slotId: initialTargetSlot,
        patch: { scale: 'L', rotation: Math.PI * 0.5, tint: '#d8b36a' },
      }
    );
    expect(store.getState().items[initialTargetItemId].title).toBe('Renamed Canvas Piece');

    // 2. Rename room + change palette
    controller.renameRoom('artist-studio', 'Atelier North');
    controller.setRoomPalette('artist-studio', 'slate-loft');
    await manager.setRooms(store.getState().rooms || []);
    expect(store.getState().rooms?.find((r) => r.id === 'artist-studio')?.name).toBe(
      'Atelier North'
    );
    expect(store.getState().rooms?.find((r) => r.id === 'artist-studio')?.paletteVariant).toBe(
      'slate-loft'
    );

    // 3. Remove placement
    controller.removePlacement('artist-studio', initialTargetSlot);
    manager.setShowcaseData(store.getState().items, store.getState().placements);
    const updatedActive = manager.getActiveRoom();
    expect(updatedActive?.room.slots[initialTargetSlot].children.length).toBe(0);

    // 4. Reset room back to defaults
    controller.resetRoomToDefault('artist-studio');
    expect(store.getState().placements.some((p) => p.slotId === initialTargetSlot)).toBe(true);

    const afterResetSnapshot = structuredClone({
      rooms: store.getState().rooms,
      items: store.getState().items,
      placements: store.getState().placements,
    });

    // Undo all 5 history actions back to initialSnapshot
    for (let i = 0; i < 5; i++) {
      expect(controller.undo()).toBe(true);
    }
    expect(controller.undo()).toBe(false);

    expect(store.getState().items).toEqual(initialSnapshot.items);
    expect(store.getState().placements).toEqual(initialSnapshot.placements);
    expect(store.getState().rooms).toEqual(initialSnapshot.rooms);

    // Redo all 5 history actions back to afterResetSnapshot
    for (let i = 0; i < 5; i++) {
      expect(controller.redo()).toBe(true);
    }
    expect(controller.redo()).toBe(false);

    expect(store.getState().items).toEqual(afterResetSnapshot.items);
    expect(store.getState().placements).toEqual(afterResetSnapshot.placements);
    expect(store.getState().rooms).toEqual(afterResetSnapshot.rooms);

    controller.dispose();
    manager.dispose();
    atmo.dispose();
  });
});
