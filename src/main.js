// @ts-check
import * as THREE from 'three';
import { readPublicFirebaseConfig, resolveCloudEndpoints } from './cloud/firebaseConfig.js';
import { fetchPublicGithubShowcase } from './cloud/githubImport.js';
import { createPublishClient } from './cloud/publishClient.js';
import { loadPublicSnapshot } from './cloud/snapshotLoader.js';
import { loadDraft } from './core/draftStorage.js';
import { createRouter, parseTargetUsername } from './core/router.js';
import { createStore } from './core/store.js';
import { createEditorController } from './editor/editorController.js';
import { createHouseAtmosphere } from './engine/atmosphere.js';
import { createCozyAudio } from './engine/cozyAudio.js';
import { createPicker } from './engine/picking.js';
import { detectInitialQualityTier } from './engine/qualityTier.js';
import { createEngineRenderer } from './engine/renderer.js';
import { useStationCamera } from './engine/stationCamera.js';
import {
  computeHouseDoors,
  computeHouseOverviewPose,
  getRoomWorldPosition,
  getSteppedRoomId,
} from './house/houseLayout.js';
import { HOUSE_PRESETS, instantiateHousePreset } from './house/housePresets.js';
import { createRoomManager } from './house/roomManager.js';
import loungeTemplate from './rooms/lounge/index.js';
import { createEditorToolbar } from './ui/editorToolbar.js';
import { createInventoryDrawer } from './ui/inventoryDrawer.js';
import { createItemInspector } from './ui/itemInspector.js';
import { createLoadingOverlay } from './ui/loadingOverlay.js';
import { createMiniMap } from './ui/miniMap.js';
import { createMoodPicker } from './ui/moodPicker.js';
import { createOnboardingModal, shouldShowOnboarding } from './ui/onboardingModal.js';
import { createPresetBar } from './ui/presetBar.js';
import { createPresetSwitcher } from './ui/presetSwitcher.js';
import { createPublishModal } from './ui/publishModal.js';
import { createRoomSwitcher } from './ui/roomSwitcher.js';
import { createSimpleView } from './ui/simpleView.js';
import { createToast } from './ui/toast.js';

/** @type {any} */ (window).__LOBBY_BOOTED__ = true;

const loadingOverlay = createLoadingOverlay();
const appRoot = /** @type {HTMLElement} */ (document.getElementById('app'));
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene-canvas'));

async function boot() {
  loadingOverlay.setProgress(22, 'Initializing WebGL house...');

  const starterPreset = instantiateHousePreset(HOUSE_PRESETS[0].id);
  const embeddedSnapshot = /** @type {any} */ (window).__LOBBY_SNAPSHOT__ || null;
  const visitedUsername = parseTargetUsername() || embeddedSnapshot?.username || null;
  let isVisitorMode = false;
  let visitorDisplayLabel = '';
  let visitorMissingNotice = '';

  const draft = visitedUsername ? null : loadDraft();
  let initialRooms = draft?.rooms && draft.rooms.length > 0 ? draft.rooms : starterPreset.rooms;
  let initialItems =
    draft?.items && Object.keys(draft.items).length > 0 ? draft.items : starterPreset.items;
  let initialPlacements = Array.isArray(draft?.placements)
    ? draft.placements
    : starterPreset.placements;
  let initialMood = /** @type {import('./core/store.js').RoomMood} */ (
    draft?.mood === 'golden' || draft?.mood === 'sunset' || draft?.mood === 'night'
      ? draft.mood
      : starterPreset.mood
  );
  let initialLampsOn = typeof draft?.lampsOn === 'boolean' ? draft.lampsOn : true;

  const cloudEndpoints = resolveCloudEndpoints(readPublicFirebaseConfig());
  if (visitedUsername) {
    const snapRes = await loadPublicSnapshot({
      username: visitedUsername,
      embeddedSnapshot,
      snapshotBaseUrl: cloudEndpoints.snapshotBaseUrl,
    });
    if ('snapshot' in snapRes) {
      isVisitorMode = true;
      visitorDisplayLabel = snapRes.snapshot.displayName || `@${snapRes.snapshot.username}`;
      initialRooms = snapRes.snapshot.rooms;
      initialItems = snapRes.snapshot.items;
      initialPlacements = snapRes.snapshot.placements;
      initialMood = /** @type {import('./core/store.js').RoomMood} */ (snapRes.snapshot.mood);
      initialLampsOn = snapRes.snapshot.lampsOn;
    } else {
      visitorMissingNotice = snapRes.reason;
    }
  }

  const isMobileViewport = () => window.innerWidth <= 640;
  const overviewInfo = computeHouseOverviewPose(initialRooms, isMobileViewport());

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

  const toast = createToast();
  toast.mount(appRoot);

  const brandPrefix = isVisitorMode ? visitorDisplayLabel : 'Lobby';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, window.innerWidth / window.innerHeight, 0.1, 100);
  /** @type {ReturnType<typeof createEngineRenderer> | null} */
  let engine = null;
  try {
    engine = createEngineRenderer({
      canvas,
      scene,
      camera,
      qualityTier: detectInitialQualityTier(),
    });
  } catch (webglErr) {
    console.warn('WebGL unavailable, falling back cleanly to 2D Simple View:', webglErr);
  }

  if (!engine) {
    const fallbackView = createSimpleView({
      onToggleMode: () => {},
      onFocusRoom: () => {},
      onFocusStation: () => {},
    });
    fallbackView.mount(appRoot);
    fallbackView.setWebglAvailable(false);
    fallbackView.update({
      title: `${brandPrefix} · House`,
      rooms: initialRooms,
      items: initialItems,
      placements: initialPlacements,
    });
    loadingOverlay.setProgress(100, 'Ready (2D Mode)');
    loadingOverlay.hide();
    if (visitorMissingNotice) toast.show(visitorMissingNotice);
    return;
  }

  const atmosphere = createHouseAtmosphere(scene);
  atmosphere.setMood(initialMood);
  atmosphere.setLampsEnabled(initialLampsOn);

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  /** @type {ReturnType<typeof createPresetSwitcher>} */
  let presetSwitcher;
  /** @type {ReturnType<typeof createPublishModal>} */
  let publishModal;
  /** @type {ReturnType<typeof createSimpleView>} */
  let simpleView;
  /** @type {ReturnType<typeof createOnboardingModal>} */
  let onboardingModal;
  /** @type {ReturnType<typeof createRouter>} */
  let router;
  const publishClient = createPublishClient({ endpoints: cloudEndpoints });
  /** @type {string | null} */
  let activeDragItemId = null;
  /** @type {string | undefined} */
  let pendingAnimateKey = undefined;
  /** @type {{ roomId: string, slotId: string } | null} */
  let openInspectorSlot = null;

  const editorController = createEditorController({
    store,
    defaultItems: starterPreset.items,
    defaultPlacements: starterPreset.placements,
    onAutosaveState: (status, detail) => editorToolbar?.setAutosaveStatus(status, detail),
  });
  const cozyAudio = createCozyAudio();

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
    cozyAudio.playChime('snap');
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
      moodPicker.setTitle(`${brandPrefix} · House`);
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
    moodPicker.setTitle(`${brandPrefix} · ${roomConfig.name}`);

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
    onSoundToggle: (nextSound) => {
      cozyAudio.setEnabled(nextSound);
      if (nextSound) cozyAudio.playChime('ui');
      toast.show(nextSound ? 'Cozy soundscape on' : 'Cozy soundscape muted');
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
    onAddRoom: (templateId) => {
      const res = editorController.addRoom(templateId);
      if ('room' in res) {
        cozyAudio.playChime('door');
        toast.show(`Added ${res.room.name} to house`);
        router.navigateToRoom(res.room.id);
      } else {
        toast.show(res.reason);
      }
    },
    onRemoveRoom: (roomId) => {
      const res = editorController.removeRoom(roomId);
      if (res.ok) {
        toast.show('Removed room from house');
        router.navigateToOverview();
      } else {
        toast.show(res.reason || 'Cannot remove room');
      }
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

  presetSwitcher = createPresetSwitcher({
    presets: HOUSE_PRESETS,
    initialPresetId: HOUSE_PRESETS[0].id,
    onSelectPreset: (presetId) => {
      const snap = editorController.applyHousePreset(presetId);
      atmosphere.setMood(snap.mood);
      moodPicker.setMood(snap.mood);
      router.navigateToOverview();
      toast.show(`Loaded house preset: ${snap.preset.name}`);
    },
  });
  presetSwitcher.mount(appRoot);
  presetSwitcher.setHidden(isVisitorMode);
  editorToolbar.setHidden(isVisitorMode);

  /**
   * Shared public GitHub import + optional auto-placement into matching Developer Den / Lounge slots.
   * @param {string} handle
   */
  async function importPublicGithubShowcase(handle) {
    const res = await fetchPublicGithubShowcase(handle);
    if (!('items' in res)) {
      return { ok: false, message: res.reason };
    }
    store.setState(
      (draftState) => {
        const nextItems = { ...draftState.items };
        for (const it of res.items) {
          nextItems[it.id] = it;
        }
        const nextPlacements = [...draftState.placements];
        const roomsList = draftState.rooms || initialRooms;
        const devRoom = roomsList.find((r) => r.templateId === 'devDen');
        const loungeRoom = roomsList.find((r) => r.templateId === 'lounge');
        const wallItem = res.items.find((i) => i.type === 'GitHubWall');
        const reposScreen = res.items.find((i) => i.type === 'Repos');
        const repoCards = res.items.filter((i) => i.type === 'RepoCard');

        /** @param {string} roomId @param {string} slotId @param {string} itemId */
        const upsertSlot = (roomId, slotId, itemId) => {
          const idx = nextPlacements.findIndex((p) => p.roomId === roomId && p.slotId === slotId);
          const entry = { roomId, slotId, itemId, scale: /** @type {const} */ ('M') };
          if (idx >= 0) nextPlacements[idx] = entry;
          else nextPlacements.push(entry);
        };

        if (devRoom && wallItem) upsertSlot(devRoom.id, 'wallGitHub', wallItem.id);
        else if (loungeRoom && wallItem) upsertSlot(loungeRoom.id, 'wallMain', wallItem.id);

        if (devRoom && reposScreen) upsertSlot(devRoom.id, 'monitor', reposScreen.id);
        if (devRoom && repoCards[0]) upsertSlot(devRoom.id, 'shelfRepo1', repoCards[0].id);
        if (devRoom && repoCards[1]) upsertSlot(devRoom.id, 'shelfRepo2', repoCards[1].id);

        return {
          items: nextItems,
          placements: nextPlacements,
          selectedItemId: res.items[0]?.id || null,
        };
      },
      { recordHistory: true }
    );
    editorController.flushAutosave();
    return {
      ok: true,
      message: `Imported @${res.handle} (${res.items.length} showcase items mounted & added to Inventory).`,
    };
  }

  publishModal = createPublishModal({
    getUser: () => publishClient.getUser(),
    getState: () => store.getState(),
    onSignIn: (displayName) => {
      publishClient.signInAsCreator({ displayName });
      toast.show(`Signed in as ${displayName}`);
    },
    onSignOut: () => {
      publishClient.signOutToAnonymous();
      toast.show('Signed out to draft session');
    },
    onCheckUsername: (handle) => publishClient.checkUsernameAvailability(handle),
    onImportGithub: importPublicGithubShowcase,
    onPublish: async ({ username, displayName, bio }) => {
      const res = await publishClient.publishHouse({
        username,
        displayName,
        bio,
        state: store.getState(),
      });
      if (res.ok) {
        toast.show(`Published /${res.snapshot.username}!`);
      }
      return res;
    },
    onExportJson: (snapshot) => {
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lobby-${snapshot.username}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.show(`Exported lobby-${snapshot.username}.json`);
    },
    onOpenPublicUrl: (publicQuery) => {
      window.location.href = `${window.location.pathname}${publicQuery}#overview`;
    },
  });
  publishModal.mount(appRoot);
  publishModal.setVisitorHidden(isVisitorMode);

  simpleView = createSimpleView({
    onToggleMode: (isSimple) => {
      if (isSimple) {
        const s = store.getState();
        simpleView.update({
          title: `${brandPrefix} · House`,
          rooms: s.rooms || initialRooms,
          items: s.items,
          placements: s.placements,
        });
      }
    },
    onFocusRoom: (roomId) => router.navigateToRoom(roomId),
    onFocusStation: (roomId, slotId) => router.navigateToStation(roomId, slotId),
  });
  simpleView.mount(appRoot);
  if (
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === '2d'
  ) {
    simpleView.setOpen(true);
  }

  onboardingModal = createOnboardingModal({
    presets: HOUSE_PRESETS,
    initialPresetId: HOUSE_PRESETS[0].id,
    onSelectPreset: (presetId) => {
      const snap = editorController.applyHousePreset(presetId);
      atmosphere.setMood(snap.mood);
      moodPicker.setMood(snap.mood);
      presetSwitcher.setActivePreset(presetId);
      router.navigateToOverview();
    },
    onImportGithub: importPublicGithubShowcase,
    onComplete: (openEditor) => {
      if (openEditor) {
        store.setState({ editMode: true });
        toast.show('Edit Mode active — drop images or click glowing green slots');
      }
    },
  });
  onboardingModal.mount(appRoot);

  /** @type {HTMLButtonElement | null} */
  let visitorExitBtn = null;
  if (isVisitorMode && typeof window !== 'undefined' && !embeddedSnapshot) {
    visitorExitBtn = document.createElement('button');
    visitorExitBtn.type = 'button';
    visitorExitBtn.className = 'preset-trigger-btn visitor-exit-btn';
    visitorExitBtn.textContent = '← Creator Mode';
    visitorExitBtn.addEventListener('click', () => {
      window.location.href = `${window.location.pathname}#overview`;
    });
    appRoot.appendChild(visitorExitBtn);
  }
  if (visitorMissingNotice) {
    toast.show(visitorMissingNotice);
  }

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
      roomCount: (s.rooms || initialRooms).length,
      activeRoom: activeCfg,
    });

    inventoryDrawer.update({
      editMode: Boolean(s.editMode),
      items: s.items,
      placements: s.placements,
      activeRoomId: activeCfg?.id || null,
      selectedItemId: s.selectedItemId || null,
    });

    if (simpleView?.isOpen()) {
      simpleView.update({
        title: `${brandPrefix} · House`,
        rooms: s.rooms || initialRooms,
        items: s.items,
        placements: s.placements,
      });
    }
  }

  const unsubStore = store.subscribe((next, prev) => {
    if (next.items !== prev.items || next.placements !== prev.placements) {
      const animKey = pendingAnimateKey;
      pendingAnimateKey = undefined;
      roomManager.setShowcaseData(next.items, next.placements, { animateKey: animKey });
    }

    if (next.rooms !== prev.rooms && next.rooms) {
      const nextRooms = next.rooms;
      roomSwitcher.setRooms(nextRooms);
      miniMap.setLayout(nextRooms, computeHouseDoors(nextRooms));
      void roomManager.setRooms(nextRooms).then((res) => {
        if (res.topologyChanged && stationCamera.getMode() === 'overview') {
          const ov = computeHouseOverviewPose(nextRooms, isMobileViewport());
          stationCamera.enterOverview(ov.cameraPose);
        }
        refreshSlotGuides();
        syncEditorUI();
      });
      const activeId = roomManager.getActiveRoom()?.roomConfig.id;
      const renamedActive = activeId ? nextRooms.find((r) => r.id === activeId) : null;
      if (renamedActive && stationCamera.getMode() !== 'overview') {
        moodPicker.setTitle(`${brandPrefix} · ${renamedActive.name}`);
      }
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
        cozyAudio.playChime('door');
        toast.show(
          `Entering ${currentRooms.find((r) => r.id === targetRoomId)?.name || targetRoomId}`
        );
        router.navigateToRoom(targetRoomId);
        return;
      }

      if (hit.interactiveId === 'interactive-avatar') {
        const activeRoomName = roomManager.getActiveRoom()?.roomConfig.name || 'this studio';
        cozyAudio.playChime('ui');
        toast.show(
          `Host: Welcome to ${activeRoomName}! Click any frame, screen, or object to inspect.`
        );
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
      presetSwitcher.unmount();
      publishModal.unmount();
      simpleView.unmount();
      onboardingModal.unmount();
      visitorExitBtn?.remove();
      cozyAudio.dispose();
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
      requestAnimationFrame(() => {
        loadingOverlay.hide();
        if (shouldShowOnboarding({ hasDraft: Boolean(draft), isVisitorMode })) {
          onboardingModal.open();
        }
      });
    }
  }

  animate();
}

boot().catch((err) => {
  console.error(err);
  loadingOverlay.showError(err);
});
