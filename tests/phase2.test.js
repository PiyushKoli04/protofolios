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

describe('Phase 2 House Layout, Doors, Routing & Single-Active Quality', () => {
  beforeAll(() => {
    installDomStubs();
  });

  it('parses and formats overview, room, and station deep links', async () => {
    const { parseHashRoute, formatHashRoute } = await import('../src/core/router.js');

    expect(parseHashRoute('')).toEqual({ mode: 'overview', roomId: null, stationId: null });
    expect(parseHashRoute('#overview')).toEqual({
      mode: 'overview',
      roomId: null,
      stationId: null,
    });
    expect(parseHashRoute('#room/lounge')).toEqual({
      mode: 'room',
      roomId: 'lounge',
      stationId: null,
    });
    expect(parseHashRoute('#room/cool-studio/wallMain')).toEqual({
      mode: 'station',
      roomId: 'cool-studio',
      stationId: 'wallMain',
    });

    expect(formatHashRoute({ mode: 'overview', roomId: null, stationId: null })).toBe('#overview');
    expect(formatHashRoute({ mode: 'room', roomId: 'lounge', stationId: null })).toBe(
      '#room/lounge'
    );
    expect(formatHashRoute({ mode: 'station', roomId: 'lounge', stationId: 'wallMain' })).toBe(
      '#room/lounge/wallMain'
    );
  });

  it('computes grid positions, doors, mobile overview pose, and room stepping', async () => {
    const {
      ROOM_PITCH,
      createDefaultHouseLayout,
      computeHouseDoors,
      computeHouseOverviewPose,
      getRoomWorldPosition,
      getSteppedRoomId,
    } = await import('../src/house/houseLayout.js');

    const rooms = createDefaultHouseLayout();
    expect(rooms.length).toBe(3);
    expect(getRoomWorldPosition(rooms[0].gridPos)).toEqual([0, 0, 0]);
    expect(getRoomWorldPosition(rooms[1].gridPos)).toEqual([ROOM_PITCH, 0, 0]);
    expect(getRoomWorldPosition(rooms[2].gridPos)).toEqual([0, 0, ROOM_PITCH]);

    const doors = computeHouseDoors(rooms);
    expect(doors).toHaveLength(2);
    expect(doors[0].roomAId).toBe('lounge');
    expect(doors[0].roomBId).toBe('gamer-den');
    expect(doors[1].roomAId).toBe('lounge');
    expect(doors[1].roomBId).toBe('artist-studio');

    const desktopPose = computeHouseOverviewPose(rooms, false);
    const mobilePose = computeHouseOverviewPose(rooms, true);
    expect(mobilePose.cameraPose.pos[0]).toBeGreaterThan(desktopPose.cameraPose.pos[0]);

    expect(getSteppedRoomId(rooms, 'lounge', 1)).toBe('gamer-den');
    expect(getSteppedRoomId(rooms, 'artist-studio', 1)).toBe('lounge');
  });

  it('enforces only one room at full quality, supports overview cutaway and door travel, and evicts distant rooms', async () => {
    const { createHouseAtmosphere } = await import('../src/engine/atmosphere.js');
    const { createRoomManager } = await import('../src/house/roomManager.js');
    const { useStationCamera } = await import('../src/engine/stationCamera.js');
    const loungeModule = await import('../src/rooms/lounge/index.js');

    const scene = new THREE.Scene();
    const atmosphere = createHouseAtmosphere(scene);

    const rooms = [
      { id: 'lounge', templateId: 'lounge', name: 'Lounge', gridPos: { col: 0, row: 0 } },
      {
        id: 'cool-studio',
        templateId: 'placeholder',
        name: 'Cool Studio',
        gridPos: { col: 1, row: 0 },
        hasDoorOnLeft: true,
      },
      { id: 'far-room', templateId: 'placeholder', name: 'Far Room', gridPos: { col: 2, row: 0 } },
    ];

    const roomManager = createRoomManager({
      scene,
      atmosphere,
      rooms,
      evictDelayMs: 40,
    });

    // 1. Overview mode: all rooms in low-wall cutaway mode ('overview')
    const ov = await roomManager.enterOverview(false);
    expect(ov.cameraPose.pos).toHaveLength(3);
    for (const r of rooms) {
      const inst = roomManager.getRoomInstance(r.id);
      expect(inst).not.toBeNull();
      expect(inst?.getQualityMode()).toBe('overview');
    }

    // 2. Enter Lounge -> ONLY Lounge is 'full', Cool Studio is 'neighbor' (0 lights, 0 shadow casts)
    await roomManager.enterRoom('lounge');
    const loungeInst = roomManager.getRoomInstance('lounge');
    const coolInst = roomManager.getRoomInstance('cool-studio');
    expect(loungeInst?.getQualityMode()).toBe('full');
    expect(coolInst?.getQualityMode()).toBe('neighbor');
    expect(loungeInst?.lights.deskLampLight.intensity).toBeGreaterThan(0);
    expect(coolInst?.lights.deskLampLight.intensity).toBe(0);

    let coolShadowMeshes = 0;
    coolInst?.group.traverse((o) => {
      if (/** @type {THREE.Mesh} */ (o).isMesh && o.castShadow) coolShadowMeshes++;
    });
    expect(coolShadowMeshes).toBe(0);

    // Non-neighbor far-room gets evicted cleanly after evictDelayMs
    await new Promise((r) => setTimeout(r, 80));
    expect(roomManager.getRoomInstance('far-room')).toBeNull();

    // 3. Switch via doorway to Cool Studio -> Cool Studio becomes 'full', Lounge drops to 'neighbor'
    await roomManager.enterRoom('cool-studio');
    expect(coolInst?.getQualityMode()).toBe('full');
    expect(loungeInst?.getQualityMode()).toBe('neighbor');
    expect(coolInst?.lights.deskLampLight.intensity).toBeGreaterThan(0);
    expect(loungeInst?.lights.deskLampLight.intensity).toBe(0);

    // 4. Camera overview <-> room <-> mobile 390px mode
    const camera = new THREE.PerspectiveCamera(27, 390 / 844, 0.1, 100);
    const stationCam = useStationCamera({
      camera,
      domElement: null,
      presets: loungeModule.meta.cameraPresets,
      initialMode: 'overview',
      overviewPose: ov.cameraPose,
      mobileViewport: true,
    });
    expect(stationCam.getMode()).toBe('overview');
    stationCam.setRoomContext(loungeModule.meta.cameraPresets, [5.26, 0, 0]);
    stationCam.flyToPreset('isometric');
    expect(stationCam.getMode()).toBe('room');
    stationCam.update(1.0);
    expect(camera.position.x).toBeGreaterThan(10);

    stationCam.dispose();
    roomManager.dispose();
    atmosphere.dispose();
  });
});
