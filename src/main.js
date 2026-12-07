// @ts-check
import * as THREE from 'three';
import { createRouter } from './core/router.js';
import { createStore } from './core/store.js';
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

  const houseRooms = createDefaultHouseLayout();
  const isMobileViewport = () => window.innerWidth <= 640;
  const overviewInfo = computeHouseOverviewPose(houseRooms, isMobileViewport());
  const sampleData = buildDefaultSampleShowcase();

  const store = createStore({
    activeRoomId: 'lounge',
    mood: 'golden',
    lampsOn: true,
    activeCameraPreset: 'isometric',
    activeStationId: null,
    items: sampleData.items,
    placements: sampleData.placements,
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

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const toast = createToast();
  toast.mount(appRoot);

  const roomManager = createRoomManager({
    scene,
    atmosphere,
    rooms: houseRooms,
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
  /** @type {ReturnType<typeof createRouter>} */
  let router;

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
      inspector.hide();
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
        inspector.show(mounted.item, slotDef.label);
        return;
      }
    }

    inspector.hide();
    stationCamera.flyToPreset('isometric');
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
      toast.show(`Atmosphere: ${label}`);
    },
    onLampsToggle: (nextOn) => {
      store.setState({ lampsOn: nextOn });
      atmosphere.setLampsEnabled(nextOn);
      roomManager.refreshOverviewLighting();
      toast.show(nextOn ? 'All cozy lights on' : 'All cozy lights off');
    },
  });
  moodPicker.mount(appRoot);

  roomSwitcher = createRoomSwitcher({
    rooms: houseRooms,
    onSelectOverview: () => router.navigateToOverview(),
    onSelectRoom: (roomId) => router.navigateToRoom(roomId),
  });
  roomSwitcher.mount(appRoot);

  miniMap = createMiniMap({
    rooms: houseRooms,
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
      stationCamera.exitStation();
      const active = roomManager.getActiveRoom();
      if (active) {
        router.navigateToRoom(active.roomConfig.id, { silent: true });
      }
    },
    onStepRoom: (delta) => {
      const currentId = roomManager.getActiveRoom()?.roomConfig.id || houseRooms[0].id;
      const nextId = getSteppedRoomId(houseRooms, currentId, delta);
      if (nextId) {
        router.navigateToRoom(nextId);
      }
    },
  });
  presetBar.mount(appRoot);

  inspector = createItemInspector({
    onClose: () => {
      stationCamera.exitStation();
      const active = roomManager.getActiveRoom();
      if (active) {
        router.navigateToRoom(active.roomConfig.id, { silent: true });
      }
    },
  });
  inspector.mount(appRoot);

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
        toast.show(
          `Entering ${houseRooms.find((r) => r.id === targetRoomId)?.name || targetRoomId}`
        );
        router.navigateToRoom(targetRoomId);
        return;
      }

      const active = roomManager.getActiveRoom();
      if (!active) return;

      if (hit.itemId) {
        const mounted = active.slotSystem.findMounted({ slotId: hit.slotId, itemId: hit.itemId });
        const slotDef = hit.slotId ? active.room.slotDefs[hit.slotId] : null;
        if (mounted && slotDef) {
          stationCamera.enterStation(slotDef.cameraPose, mounted.item.id, active.worldPos);
          inspector.show(mounted.item, slotDef.label);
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
      debugBadge?.remove();
      router.dispose();
      picker.dispose();
      moodPicker.unmount();
      roomSwitcher.unmount();
      miniMap.unmount();
      presetBar.unmount();
      inspector.unmount();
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
