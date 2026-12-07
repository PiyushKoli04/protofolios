// @ts-check
import * as THREE from 'three';
import { loadDraft } from './core/draftStorage.js';
import { createRouter } from './core/router.js';
import { createStore } from './core/store.js';
import { createEditorController } from './editor/editorController.js';
import { createHouseAtmosphere } from './engine/atmosphere.js';
import { createPicker } from './engine/picking.js';
import { detectInitialQualityTier } from './engine/qualityTier.js';
import { createEngineRenderer } from './engine/renderer.js';
import { useStationCamera } from './engine/stationCamera.js';
import {
  computeHouseOverviewPose,
  createDefaultHouseLayout,
  getRoomWorldPosition,
  getSteppedRoomId,
} from './house/houseLayout.js';
import { createRoomManager } from './house/roomManager.js';
import artistStudioTemplate from './rooms/artistStudio/index.js';
import gamerDenTemplate from './rooms/gamerDen/index.js';
import loungeTemplate from './rooms/lounge/index.js';
import { createEditorToolbar } from './ui/editorToolbar.js';
import { createInventoryDrawer } from './ui/inventoryDrawer.js';
import { createItemInspector } from './ui/itemInspector.js';
import { createLoadingOverlay } from './ui/loadingOverlay.js';
import { createMiniMap } from './ui/miniMap.js';
import { createMoodPicker } from './ui/moodPicker.js';
import { createPresetBar } from './ui/presetBar.js';
import { createRoomSwitcher } from './ui/roomSwitcher.js';
import { createToast } from './ui/toast.js';

/** @type {any} */ (window).__LOBBY_BOOTED__ = true;

const loadingOverlay = createLoadingOverlay();
const appRoot = /** @type {HTMLElement} */ (document.getElementById('app'));
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene-canvas'));

/**
 * Builds the default sample item dictionary and initial placements for all 3 rooms.
 */
function buildDefaultSampleShowcase() {
  /** @type {Record<string, import('./core/store.js').ShowcaseItem>} */
  const items = {
    'sample-horizon-frame': {
      id: 'sample-horizon-frame',
      type: 'Frame',
      title: 'Golden Horizon Study',
      description:
        'Sample framed artwork mounted in the Lounge gallery slot. Click Back or press Escape to return to the room view.',
      tags: ['Sample', 'Illustration', 'Warm Light'],
      media: { kind: 'none' },
      meta: { accent: '#e48d57' },
      sample: true,
      status: 'ready',
    },
  };

  /** @type {import('./core/store.js').Placement[]} */
  const placements = [
    {
      itemId: 'sample-horizon-frame',
      roomId: 'lounge',
      slotId: 'wallMain',
      scale: 'M',
    },
  ];

  for (const item of gamerDenTemplate.defaultSampleItems) {
    items[item.id] = item;
  }
  for (const p of gamerDenTemplate.defaultPlacements) {
    placements.push({ roomId: 'gamer-den', slotId: p.slotId, itemId: p.itemId });
  }

  for (const item of artistStudioTemplate.defaultSampleItems) {
    items[item.id] = item;
  }
  for (const p of artistStudioTemplate.defaultPlacements) {
    placements.push({ roomId: 'artist-studio', slotId: p.slotId, itemId: p.itemId });
  }

  return { items, placements };
}

async function boot() {
  loadingOverlay.setProgress(22, 'Initializing WebGL house...');

  const defaultRooms = createDefaultHouseLayout();
  const draft = loadDraft();
  const initialRooms = draft?.rooms && draft.rooms.length > 0 ? draft.rooms : defaultRooms;
  const isMobileViewport = () => window.innerWidth <= 640;
  const overviewInfo = computeHouseOverviewPose(initialRooms, isMobileViewport());
  const sampleData = buildDefaultSampleShowcase();
  const initialItems =
    draft?.items && Object.keys(draft.items).length > 0 ? draft.items : sampleData.items;
  const initialPlacements = Array.isArray(draft?.placements)
    ? draft.placements
    : sampleData.placements;
  const initialMood = /** @type {import('./core/store.js').RoomMood} */ (
    draft?.mood === 'golden' || draft?.mood === 'sunset' || draft?.mood === 'night'
      ? draft.mood
      : 'golden'
  );
  const initialLampsOn = typeof draft?.lampsOn === 'boolean' ? draft.lampsOn : true;

  const store = createStore({
    rooms: initialRooms,
    activeRoomId: initialRooms[0].id,
    mood: initialMood,
    lampsOn: initialLampsOn,
    activeCameraPreset: 'isometric',
    activeStationId: null,
    editMode: false,
    selectedItemId: null,
    items: initialItems,
    placements: initialPlacements,
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, window.innerWidth / window.innerHeight, 0.1, 100);
  const engine = createEngineRenderer({
    canvas,
    scene,
    camera,
    qualityTier: detectInitialQualityTier(),
  });
  const atmosphere = createHouseAtmosphere(scene);
  atmosphere.setMood(initialMood);
  atmosphere.setLampsEnabled(initialLampsOn);

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const toast = createToast();
  toast.mount(appRoot);

  const roomManager = createRoomManager({
    scene,
    atmosphere,
    rooms: initialRooms,
  });
  roomManager.setShowcaseData(store.getState().items, store.getState().placements);

  /** @type {ReturnType<typeof createPresetBar>} */
  let presetBar;
  /** @type {ReturnType<typeof createItemInspector>} */
  let inspector;
  /** @type {ReturnType<typeof createRoomSwitcher>} */
  let roomSwitcher;
  /** @type {ReturnType<typeof createMiniMap>} */
  let miniMap;
  /** @type {ReturnType<typeof createMoodPicker>} */
  let moodPicker;
  /** @type {ReturnType<typeof createEditorToolbar>} */
  let editorToolbar;
  /** @type {ReturnType<typeof createInventoryDrawer>} */
  let inventoryDrawer;
  /** @type {ReturnType<typeof createRouter>} */
  let router;
  /** @type {string | null} */
  let activeDragItemId = null;
  /** @type {string | undefined} */
  let pendingAnimateKey = undefined;
  /** @type {{ roomId: string, slotId: string } | null} */
  let openInspectorSlot = null;

  const editorController = createEditorController({
    store,
    defaultItems: sampleData.items,
    defaultPlacements: sampleData.placements,
    onAutosaveState: (status, detail) => editorToolbar?.setAutosaveStatus(status, detail),
  });

  function refreshSlotGuides() {
    const s = store.getState();
    const active = roomManager.getActiveRoom();
    if (!active) return;
    const previewId = activeDragItemId || s.selectedItemId;
    if (s.editMode && previewId && s.items[previewId]) {
      active.slotSystem.showSlotGuides(active.room, s.items[previewId]);
    } else {
      active.slotSystem.clearSlotGuides();
    }
  }

  /**
   * Attempts placing `itemId` into `slotId` inside the active room with spring snap or invalid shake.
   * @param {string} slotId
   * @param {string} itemId
   */
  function tryPlaceItemInSlot(slotId, itemId) {
    const active = roomManager.getActiveRoom();
    if (!active) return false;
    pendingAnimateKey = `${active.roomConfig.id}:${slotId}`;
    const res = editorController.placeItemInSlot(active.room, active.roomConfig.id, slotId, itemId);
    if (!res.ok) {
      pendingAnimateKey = undefined;
      active.slotSystem.triggerInvalidShake(slotId);
      toast.show(res.reason || 'Incompatible slot');
      return false;
    }
    activeDragItemId = null;
    refreshSlotGuides();
    toast.show('Item placed in slot');
    return true;
  }

  const stationCamera = useStationCamera({
    camera,
    domElement: engine.renderer.domElement,
    presets: loungeTemplate.meta.cameraPresets,
    initialPreset: 'isometric',
    initialMode: 'overview',
    overviewPose: overviewInfo.cameraPose,
    reducedMotion,
    mobileViewport: isMobileViewport(),
    onModeChange: (mode, stationId) => {
      presetBar?.setMode(mode);
      store.setState({ activeStationId: stationId });
      if (mode !== 'station') {
        openInspectorSlot = null;
        inspector?.hide();
      }
    },
  });

  /** @param {import('./core/router.js').RouteState} route */
  async function applyRoute(route) {
    if (route.mode === 'overview' || !route.roomId) {
      const { cameraPose } = await roomManager.enterOverview(isMobileViewport());
      stationCamera.enterOverview(cameraPose);
      roomSwitcher.setActive(null);
      miniMap.setActiveRoom(null);
      moodPicker.setTitle('Lobby · House');
      openInspectorSlot = null;
      inspector.hide();
      syncEditorUI();
      return;
    }

    const active = await roomManager.enterRoom(route.roomId);
    const { roomConfig, room, worldPos, slotSystem } = active;
    store.setState({ activeRoomId: roomConfig.id });
    roomSwitcher.setActive(roomConfig.id);
    miniMap.setActiveRoom(roomConfig.id);
    moodPicker.setTitle(`Lobby · ${roomConfig.name}`);

    const aspectBoost = window.innerWidth < window.innerHeight ? 1.38 : 1.0;
    const basePresets = room.meta.cameraPresets;
    const scaledPresets = {
      ...basePresets,
      isometric: {
        pos: /** @type {[number, number, number]} */ ([
          7.8 * aspectBoost,
          6.35 * aspectBoost,
          7.8 * aspectBoost,
        ]),
        target: basePresets.isometric.target,
      },
    };
    stationCamera.setRoomContext(scaledPresets, worldPos);
    presetBar.setActivePreset('isometric');

    if (route.mode === 'station' && route.stationId && slotSystem) {
      const mounted =
        slotSystem.findMounted({ slotId: route.stationId }) ||
        slotSystem.findMounted({ itemId: route.stationId });
      if (mounted) {
        const slotDef = room.slotDefs[mounted.slotId];
        stationCamera.enterStation(slotDef.cameraPose, mounted.item.id, worldPos);
        openInspectorSlot = { roomId: roomConfig.id, slotId: mounted.slotId };
        inspector.show(mounted.item, slotDef.label, {
          editMode: Boolean(store.getState().editMode),
          roomId: roomConfig.id,
          placement: mounted.placement,
        });
        refreshSlotGuides();
        syncEditorUI();
        return;
      }
    }

    openInspectorSlot = null;
    inspector.hide();
    stationCamera.flyToPreset('isometric');
    refreshSlotGuides();
    syncEditorUI();
  }

  router = createRouter({
    onChange: (route) => {
      void applyRoute(route);
    },
  });

  loadingOverlay.setProgress(55, 'Building rooms & hallway doors...');

  moodPicker = createMoodPicker({
    initialMood: store.getState().mood,
    initialLampsOn: store.getState().lampsOn,
    onMoodSelect: (mood, label) => {
      store.setState({ mood: /** @type {any} */ (mood) });
      atmosphere.setMood(mood);
      roomManager.refreshOverviewLighting();
      editorController.flushAutosave();
      toast.show(`Atmosphere: ${label}`);
    },
    onLampsToggle: (nextOn) => {
      store.setState({ lampsOn: nextOn });
      atmosphere.setLampsEnabled(nextOn);
      roomManager.refreshOverviewLighting();
      editorController.flushAutosave();
      toast.show(nextOn ? 'All cozy lights on' : 'All cozy lights off');
    },
  });
  moodPicker.mount(appRoot);

  roomSwitcher = createRoomSwitcher({
    rooms: initialRooms,
    onSelectOverview: () => router.navigateToOverview(),
    onSelectRoom: (roomId) => router.navigateToRoom(roomId),
  });
  roomSwitcher.mount(appRoot);

  miniMap = createMiniMap({
    rooms: initialRooms,
    doors: roomManager.doors,
    onSelectOverview: () => router.navigateToOverview(),
    onSelectRoom: (roomId) => router.navigateToRoom(roomId),
  });
  miniMap.mount(appRoot);

  presetBar = createPresetBar({
    initialPreset: 'isometric',
    onPresetSelect: (viewKey) => {
      store.setState({ activeCameraPreset: viewKey });
      stationCamera.flyToPreset(viewKey);
      const active = roomManager.getActiveRoom();
      if (active) {
        router.navigateToRoom(active.roomConfig.id, { silent: true });
      }
    },
    onBack: () => {
      openInspectorSlot = null;
      stationCamera.exitStation();
      const active = roomManager.getActiveRoom();
      if (active) {
        router.navigateToRoom(active.roomConfig.id, { silent: true });
      }
    },
    onStepRoom: (delta) => {
      const currentRooms = store.getState().rooms || initialRooms;
      const currentId = roomManager.getActiveRoom()?.roomConfig.id || currentRooms[0].id;
      const nextId = getSteppedRoomId(currentRooms, currentId, delta);
      if (nextId) {
        router.navigateToRoom(nextId);
      }
    },
  });
  presetBar.mount(appRoot);

  inspector = createItemInspector({
    onClose: () => {
      openInspectorSlot = null;
      stationCamera.exitStation();
      const active = roomManager.getActiveRoom();
      if (active) {
        router.navigateToRoom(active.roomConfig.id, { silent: true });
      }
    },
    onUpdateItem: (itemId, itemPatch, placementUpdate) => {
      editorController.updatePlacedItem(itemId, itemPatch, placementUpdate);
    },
    onRemovePlacement: (roomId, slotId) => {
      editorController.removePlacement(roomId, slotId);
      openInspectorSlot = null;
      stationCamera.exitStation();
      toast.show('Removed item from slot');
    },
  });
  inspector.mount(appRoot);

  editorToolbar = createEditorToolbar({
    onToggleEditMode: () => {
      const nextEdit = !store.getState().editMode;
      store.setState({ editMode: nextEdit, selectedItemId: null });
      toast.show(nextEdit ? 'Edit Mode active' : 'Preview Mode');
    },
    onUndo: () => {
      if (editorController.undo()) toast.show('Undone');
    },
    onRedo: () => {
      if (editorController.redo()) toast.show('Redone');
    },
    onResetRoom: (roomId) => {
      editorController.resetRoomToDefault(roomId);
      toast.show('Room reset to default showcase');
    },
    onRenameRoom: (roomId, name) => {
      editorController.renameRoom(roomId, name);
    },
    onPaletteChange: (roomId, variant) => {
      editorController.setRoomPalette(roomId, variant);
    },
  });
  editorToolbar.mount(appRoot);

  inventoryDrawer = createInventoryDrawer({
    onSelectItem: (itemId) => {
      const current = store.getState().selectedItemId;
      const nextSelected = current === itemId ? null : itemId;
      store.setState({ selectedItemId: nextSelected });
      if (nextSelected && stationCamera.getMode() === 'overview') {
        const roomsList = store.getState().rooms || initialRooms;
        const targetId = store.getState().activeRoomId || roomsList[0].id;
        toast.show('Entering room to place item');
        router.navigateToRoom(targetId);
      }
    },
    onDragStartItem: (itemId) => {
      activeDragItemId = itemId;
      refreshSlotGuides();
    },
    onDragEndItem: () => {
      activeDragItemId = null;
      refreshSlotGuides();
    },
    onUploadFiles: async (files, itemType, ownershipConfirmed) => {
      const res = await editorController.uploadImages(files, {
        itemType,
        ownershipConfirmed,
      });
      if (res.uploaded.length > 0) {
        const latest = res.uploaded[res.uploaded.length - 1];
        store.setState({ selectedItemId: latest.id });
        toast.show(
          `Uploaded ${res.uploaded.length} item${res.uploaded.length > 1 ? 's' : ''} to inventory`
        );
      }
      return { errors: res.errors };
    },
  });
  inventoryDrawer.mount(appRoot);

  function syncEditorUI() {
    const s = store.getState();
    const active = roomManager.getActiveRoom();
    const activeCfg =
      active && stationCamera.getMode() !== 'overview'
        ? (s.rooms || initialRooms).find((r) => r.id === active.roomConfig.id) || active.roomConfig
        : null;

    editorToolbar.update({
      editMode: Boolean(s.editMode),
      canUndo: store.canUndo(),
      canRedo: store.canRedo(),
      activeRoom: activeCfg,
    });

    inventoryDrawer.update({
      editMode: Boolean(s.editMode),
      items: s.items,
      placements: s.placements,
      activeRoomId: activeCfg?.id || null,
      selectedItemId: s.selectedItemId || null,
    });
  }

  const unsubStore = store.subscribe((next, prev) => {
    if (next.rooms !== prev.rooms && next.rooms) {
      roomSwitcher.setRooms(next.rooms);
      miniMap.setRooms(next.rooms);
      void roomManager.setRooms(next.rooms).then(() => {
        refreshSlotGuides();
        syncEditorUI();
      });
      const activeId = roomManager.getActiveRoom()?.roomConfig.id;
      const renamedActive = activeId ? next.rooms.find((r) => r.id === activeId) : null;
      if (renamedActive && stationCamera.getMode() !== 'overview') {
        moodPicker.setTitle(`Lobby · ${renamedActive.name}`);
      }
    }

    if (next.items !== prev.items || next.placements !== prev.placements) {
      const animKey = pendingAnimateKey;
      pendingAnimateKey = undefined;
      roomManager.setShowcaseData(next.items, next.placements, { animateKey: animKey });
    }

    if (
      openInspectorSlot &&
      (next.items !== prev.items ||
        next.placements !== prev.placements ||
        next.editMode !== prev.editMode)
    ) {
      const active = roomManager.getActiveRoom();
      if (active && active.roomConfig.id === openInspectorSlot.roomId) {
        const mounted = active.slotSystem.findMounted({ slotId: openInspectorSlot.slotId });
        const slotDef = active.room.slotDefs[openInspectorSlot.slotId];
        if (mounted && slotDef) {
          inspector.show(mounted.item, slotDef.label, {
            editMode: Boolean(next.editMode),
            roomId: active.roomConfig.id,
            placement: mounted.placement,
          });
        } else {
          openInspectorSlot = null;
          inspector.hide();
        }
      }
    }

    if (next.editMode !== prev.editMode || next.selectedItemId !== prev.selectedItemId) {
      refreshSlotGuides();
    }

    syncEditorUI();
  });

  syncEditorUI();

  const picker = createPicker({
    domElement: canvas,
    camera,
    getRoot: () => roomManager.houseGroup,
    onHover: (hit) => {
      if (stationCamera.getMode() === 'overview') {
        const hoveredId = hit?.object.userData?.overviewRoomId || null;
        roomManager.overviewLayer.setHoveredRoom(hoveredId);
      } else {
        roomManager.overviewLayer.setHoveredRoom(null);
      }
    },
    onSelect: (hit) => {
      const ovRoomId = hit.object.userData?.overviewRoomId;
      if (ovRoomId && stationCamera.getMode() === 'overview') {
        router.navigateToRoom(String(ovRoomId));
        return;
      }

      if (hit.interactiveId.startsWith('door-')) {
        const roomA = String(hit.object.userData.doorRoomA);
        const roomB = String(hit.object.userData.doorRoomB);
        const currentId = roomManager.getActiveRoom()?.roomConfig.id;
        const targetRoomId = currentId === roomA ? roomB : roomA;
        const currentRooms = store.getState().rooms || initialRooms;
        toast.show(
          `Entering ${currentRooms.find((r) => r.id === targetRoomId)?.name || targetRoomId}`
        );
        router.navigateToRoom(targetRoomId);
        return;
      }

      const active = roomManager.getActiveRoom();
      if (!active) return;

      if (hit.interactiveId.startsWith('slot-guide-')) {
        const slotId = String(hit.object.userData.guideSlotId || '');
        const selId = store.getState().selectedItemId;
        if (slotId && selId) {
          tryPlaceItemInSlot(slotId, selId);
        }
        return;
      }

      if (hit.itemId) {
        const mounted = active.slotSystem.findMounted({ slotId: hit.slotId, itemId: hit.itemId });
        const slotDef = hit.slotId ? active.room.slotDefs[hit.slotId] : null;
        if (mounted && slotDef) {
          stationCamera.enterStation(slotDef.cameraPose, mounted.item.id, active.worldPos);
          openInspectorSlot = { roomId: active.roomConfig.id, slotId: mounted.slotId };
          inspector.show(mounted.item, slotDef.label, {
            editMode: Boolean(store.getState().editMode),
            roomId: active.roomConfig.id,
            placement: mounted.placement,
          });
          router.navigateToStation(active.roomConfig.id, mounted.slotId, { silent: true });
        }
        return;
      }

      const feedback = active.room.toggleBuiltIn(hit.interactiveId);
      if (feedback) {
        toast.show(feedback);
      }
    },
  });

  // Canvas drag & drop placement onto slot guides or occupied slot meshes
  const onCanvasDragOver = (/** @type {DragEvent} */ e) => {
    if (!store.getState().editMode) return;
    if (activeDragItemId || e.dataTransfer?.types?.includes('text/plain')) {
      e.preventDefault();
    }
  };
  const onCanvasDrop = (/** @type {DragEvent} */ e) => {
    if (!store.getState().editMode) return;
    const droppedId = e.dataTransfer?.getData('text/plain') || activeDragItemId;
    if (!droppedId) return;
    e.preventDefault();
    const hit = picker.pickAtPoint(e.clientX, e.clientY);
    const slotId = hit?.object?.userData?.guideSlotId || hit?.slotId;
    if (slotId) {
      tryPlaceItemInSlot(String(slotId), droppedId);
    } else {
      toast.show('Drop onto a glowing green slot guide in the room');
    }
    activeDragItemId = null;
    refreshSlotGuides();
  };
  canvas.addEventListener('dragover', onCanvasDragOver);
  canvas.addEventListener('drop', onCanvasDrop);

  // Undo / Redo keyboard shortcuts in Edit Mode
  const onEditorKeyDown = (/** @type {KeyboardEvent} */ e) => {
    if (!store.getState().editMode) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      if (editorController.undo()) toast.show('Undone');
    } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
      e.preventDefault();
      if (editorController.redo()) toast.show('Redone');
    }
  };
  window.addEventListener('keydown', onEditorKeyDown);

  // Optional ?debug overlay displaying live FPS & draw-call counts
  /** @type {HTMLElement | null} */
  let debugBadge = null;
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')) {
    debugBadge = document.createElement('div');
    debugBadge.style.cssText =
      'position:fixed;top:68px;right:20px;z-index:40;padding:6px 12px;border-radius:12px;background:rgba(15,15,18,0.78);color:#d7f9d7;font:12px monospace;pointer-events:none;';
    appRoot.appendChild(debugBadge);
  }

  loadingOverlay.setProgress(86, 'Applying initial view...');
  await applyRoute(router.getCurrent());

  const handleViewportChange = () => {
    stationCamera.setMobileViewport(isMobileViewport());
  };
  window.addEventListener('resize', handleViewportChange);

  /** @type {any} */ (window).__LOBBY_APP__ = {
    getInfo: () => engine.getInfo(),
    getMode: () => stationCamera.getMode(),
    getLoadedRooms: () => roomManager.getLoadedRoomIds(),
    setQualityTier: (/** @type {any} */ tier) => engine.setQualityTier(tier),
    getRoomWorldPosition,
    enterOverview: () => router.navigateToOverview(),
    enterRoom: (/** @type {string} */ id) => router.navigateToRoom(id),
    disposeAll: () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('keydown', onEditorKeyDown);
      canvas.removeEventListener('dragover', onCanvasDragOver);
      canvas.removeEventListener('drop', onCanvasDrop);
      unsubStore();
      debugBadge?.remove();
      router.dispose();
      picker.dispose();
      moodPicker.unmount();
      roomSwitcher.unmount();
      miniMap.unmount();
      presetBar.unmount();
      inspector.unmount();
      editorToolbar.unmount();
      inventoryDrawer.unmount();
      editorController.dispose();
      toast.unmount();
      roomManager.dispose();
      atmosphere.dispose();
      stationCamera.dispose();
      engine.dispose();
    },
  };

  const clock = new THREE.Clock();
  let firstFrameRendered = false;
  let fpsFrames = 0;
  let fpsTimer = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    stationCamera.update(dt);
    atmosphere.update(elapsed);
    roomManager.update(dt, elapsed);
    engine.render();

    if (debugBadge) {
      fpsFrames += 1;
      fpsTimer += dt;
      if (fpsTimer >= 0.5) {
        const fps = Math.round(fpsFrames / fpsTimer);
        const info = engine.getInfo();
        debugBadge.textContent = `${fps} fps | calls ${info.render.calls} | tris ${info.render.triangles} | tier ${info.qualityTier}`;
        fpsFrames = 0;
        fpsTimer = 0;
      }
    }

    if (!firstFrameRendered) {
      firstFrameRendered = true;
      loadingOverlay.setProgress(100, 'Ready');
      requestAnimationFrame(() => loadingOverlay.hide());
    }
  }

  animate();
}

boot().catch((err) => {
  console.error(err);
  loadingOverlay.showError(err);
});
