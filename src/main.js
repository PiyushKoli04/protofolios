// @ts-check
import * as THREE from 'three';
import { createStore } from './core/store.js';
import { createPicker } from './engine/picking.js';
import { createEngineRenderer } from './engine/renderer.js';
import { useStationCamera } from './engine/stationCamera.js';
import loungeTemplate from './rooms/lounge/index.js';
import { createSlotSystem } from './showcase/slotSystem.js';
import { createItemInspector } from './ui/itemInspector.js';
import { createLoadingOverlay } from './ui/loadingOverlay.js';
import { createMoodPicker } from './ui/moodPicker.js';
import { createPresetBar } from './ui/presetBar.js';
import { createToast } from './ui/toast.js';

/** @type {any} */ (window).__LOBBY_BOOTED__ = true;

const loadingOverlay = createLoadingOverlay();
const appRoot = /** @type {HTMLElement} */ (document.getElementById('app'));
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene-canvas'));

/** @type {import('./core/store.js').ShowcaseItem} */
const SAMPLE_FRAME_ITEM = {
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
};

try {
  loadingOverlay.setProgress(25, 'Initializing WebGL studio...');

  const store = createStore({
    activeRoomId: 'lounge',
    mood: 'golden',
    lampsOn: true,
    activeCameraPreset: 'isometric',
    activeStationId: null,
    items: {
      [SAMPLE_FRAME_ITEM.id]: SAMPLE_FRAME_ITEM,
    },
    placements: [
      {
        itemId: SAMPLE_FRAME_ITEM.id,
        roomId: 'lounge',
        slotId: 'wallMain',
        scale: 'M',
      },
    ],
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, window.innerWidth / window.innerHeight, 0.1, 80);
  const aspectBoost = window.innerWidth < window.innerHeight ? 1.38 : 1.0;

  /** @type {Record<string, import('./engine/stationCamera.js').CameraPose>} */
  const scaledPresets = {
    ...loungeTemplate.meta.cameraPresets,
    isometric: {
      pos: [7.8 * aspectBoost, 6.35 * aspectBoost, 7.8 * aspectBoost],
      target: loungeTemplate.meta.cameraPresets.isometric.target,
    },
  };

  const engine = createEngineRenderer({ canvas, scene, camera });

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const toast = createToast();
  toast.mount(appRoot);

  /** @type {ReturnType<typeof createPresetBar>} */
  let presetBar;
  /** @type {ReturnType<typeof createItemInspector>} */
  let inspector;

  const stationCamera = useStationCamera({
    camera,
    domElement: engine.renderer.domElement,
    presets: scaledPresets,
    initialPreset: 'isometric',
    reducedMotion,
    onModeChange: (mode, stationId) => {
      presetBar?.setStationMode(mode === 'station');
      store.setState({ activeStationId: stationId });
      if (mode !== 'station') {
        inspector?.hide();
      }
    },
  });

  loadingOverlay.setProgress(58, 'Building Lounge diorama & slots...');

  const slotSystem = createSlotSystem();
  /** @type {ReturnType<typeof loungeTemplate.build>} */
  let activeRoom = loungeTemplate.build({ scene, mood: store.getState().mood });
  scene.add(activeRoom.group);

  function mountStorePlacements() {
    const state = store.getState();
    for (const p of state.placements) {
      if (p.roomId !== activeRoom.meta.id) continue;
      const item = state.items[p.itemId];
      if (!item) continue;
      slotSystem.placeItem({
        room: activeRoom,
        slotId: p.slotId,
        item,
        placement: p,
      });
    }
  }

  mountStorePlacements();

  /**
   * Unmounts and disposes the active room, then rebuilds (memory-leak verification helper).
   */
  function cycleRoom() {
    slotSystem.disposeAll();
    activeRoom.dispose();
    activeRoom = loungeTemplate.build({ scene, mood: store.getState().mood });
    scene.add(activeRoom.group);
    activeRoom.setLampsEnabled(store.getState().lampsOn);
    mountStorePlacements();
    return engine.getInfo();
  }

  loadingOverlay.setProgress(84, 'Mounting UI & interactions...');

  const moodPicker = createMoodPicker({
    initialMood: store.getState().mood,
    initialLampsOn: store.getState().lampsOn,
    onMoodSelect: (mood, label) => {
      store.setState({ mood: /** @type {any} */ (mood) });
      activeRoom.atmosphere.setMood(mood);
      toast.show(`Atmosphere: ${label}`);
    },
    onLampsToggle: (nextOn) => {
      store.setState({ lampsOn: nextOn });
      activeRoom.setLampsEnabled(nextOn);
      toast.show(nextOn ? 'All cozy lights on' : 'All cozy lights off');
    },
  });
  moodPicker.mount(appRoot);

  presetBar = createPresetBar({
    initialPreset: store.getState().activeCameraPreset,
    onPresetSelect: (viewKey) => {
      store.setState({ activeCameraPreset: viewKey });
      stationCamera.flyToPreset(viewKey);
    },
    onBack: () => {
      stationCamera.exitStation();
    },
  });
  presetBar.mount(appRoot);

  inspector = createItemInspector({
    onClose: () => {
      stationCamera.exitStation();
    },
  });
  inspector.mount(appRoot);

  const picker = createPicker({
    domElement: canvas,
    camera,
    getRoot: () => activeRoom.group,
    onSelect: (hit) => {
      if (hit.itemId) {
        const mounted = slotSystem.findMounted({ slotId: hit.slotId, itemId: hit.itemId });
        const slotDef = hit.slotId ? activeRoom.slotDefs[hit.slotId] : null;
        if (mounted && slotDef) {
          stationCamera.enterStation(slotDef.cameraPose, mounted.item.id);
          inspector.show(mounted.item, slotDef.label);
        }
        return;
      }

      const feedback = activeRoom.toggleBuiltIn(hit.interactiveId);
      if (feedback) {
        toast.show(feedback);
      }
    },
  });

  /** @type {any} */ (window).__LOBBY_APP__ = {
    getInfo: () => engine.getInfo(),
    cycleRoom,
    placeItem: (/** @type {string} */ slotId, /** @type {any} */ item) =>
      slotSystem.placeItem({ room: activeRoom, slotId, item }),
    exitStation: () => stationCamera.exitStation(),
    disposeAll: () => {
      picker.dispose();
      moodPicker.unmount();
      presetBar.unmount();
      inspector.unmount();
      toast.unmount();
      slotSystem.disposeAll();
      activeRoom.dispose();
      stationCamera.dispose();
      engine.dispose();
    },
  };

  const clock = new THREE.Clock();
  let firstFrameRendered = false;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    stationCamera.update(dt);
    activeRoom.update(dt, elapsed);
    engine.render();

    if (!firstFrameRendered) {
      firstFrameRendered = true;
      loadingOverlay.setProgress(100, 'Ready');
      requestAnimationFrame(() => loadingOverlay.hide());
    }
  }

  animate();
} catch (err) {
  console.error(err);
  loadingOverlay.showError(err);
}
