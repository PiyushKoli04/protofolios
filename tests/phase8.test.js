// @ts-check
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Counts mesh draw calls and triangles for budget assertions.
 * @param {any} root
 */
function measureMeshStats(root) {
  let drawCalls = 0;
  let triangles = 0;
  root.traverse((o) => {
    const anyObj = /** @type {any} */ (o);
    if (anyObj.isMesh) {
      drawCalls += 1;
      const idx = anyObj.geometry.getIndex();
      const pos = anyObj.geometry.getAttribute('position');
      if (pos) triangles += idx ? idx.count / 3 : pos.count / 3;
    }
  });
  return { drawCalls, triangles: Math.round(triangles) };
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

describe('Phase 8 Stylized Host Avatar, Multi-Format Media, Custom Room Builder & Prerender CLI', () => {
  it('builds stylized cozy host avatar under strict draw-call & triangle budgets across all 6 templates', async () => {
    const { createRoomAvatar, getAvatarAnchor } = await import('../src/rooms/_shared/avatar.js');
    const avatar = createRoomAvatar();
    const stats = measureMeshStats(avatar.group);

    expect(stats.drawCalls).toBeLessThanOrEqual(5);
    expect(stats.triangles).toBeLessThan(800);

    let tagged = false;
    avatar.group.traverse((o) => {
      if (o.userData.interactiveId === 'interactive-avatar') tagged = true;
    });
    expect(tagged).toBe(true);

    avatar.update(1.25);

    for (const tpl of [
      'lounge',
      'gamerDen',
      'artistStudio',
      'devDen',
      'garage',
      'certificateHall',
    ]) {
      const anchor = getAvatarAnchor(tpl);
      expect(anchor.pos).toHaveLength(3);
      expect(anchor.badge).toBeTruthy();
    }
  });

  it('validates & processes PDF, valid binary GLB, and MP4 video uploads while rejecting fake GLBs', async () => {
    const { processMediaUpload, hasGlbMagicHeader } = await import('../src/showcase/inventory.js');

    // Valid binary glTF magic header (`glTF` = 0x67, 0x6c, 0x54, 0x46)
    const validGlbBytes = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]);
    expect(hasGlbMagicHeader(validGlbBytes)).toBe(true);

    const glbRes = await processMediaUpload({
      file: {
        name: 'sculpture.glb',
        type: 'model/gltf-binary',
        size: 64_000,
        arrayBuffer: async () => validGlbBytes.buffer,
      },
      ownershipConfirmed: true,
    });
    expect(glbRes.ok).toBe(true);
    if (glbRes.ok) {
      expect(glbRes.item.type).toBe('Turntable');
      expect(glbRes.item.media.kind).toBe('glb');
      expect(glbRes.item.status).toBe('ready');
    }

    // Corrupted fake .glb fails cleanly
    const fakeGlb = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const badGlbRes = await processMediaUpload({
      file: {
        name: 'corrupt.glb',
        type: 'model/gltf-binary',
        size: 4096,
        arrayBuffer: async () => fakeGlb.buffer,
      },
      ownershipConfirmed: true,
    });
    expect(badGlbRes.ok).toBe(false);
    if (!('item' in badGlbRes)) {
      expect(badGlbRes.reason).toContain('not a valid binary .glb');
    }

    // PDF résumé
    const pdfRes = await processMediaUpload({
      file: { name: 'Aman_Resume.pdf', type: 'application/pdf', size: 120_000 },
      ownershipConfirmed: true,
    });
    expect(pdfRes.ok).toBe(true);
    if (pdfRes.ok) {
      expect(pdfRes.item.type).toBe('Resume');
      expect(pdfRes.item.media.kind).toBe('pdf');
    }

    // MP4 Reel
    const videoRes = await processMediaUpload({
      file: { name: 'shader_reel.mp4', type: 'video/mp4', size: 420_000 },
      ownershipConfirmed: true,
    });
    expect(videoRes.ok).toBe(true);
    if (videoRes.ok) {
      expect(videoRes.item.type).toBe('Screen');
      expect(videoRes.item.media.kind).toBe('video');
    }
  });

  it('adds and removes rooms dynamically up to 6 rooms with neighbor doorways and undo/redo', async () => {
    const { createStore } = await import('../src/core/store.js');
    const { createDefaultHouseLayout, computeHouseDoors } =
      await import('../src/house/houseLayout.js');
    const { createEditorController } = await import('../src/editor/editorController.js');

    const rooms = createDefaultHouseLayout(); // 3 starter rooms
    const store = createStore({
      rooms,
      activeRoomId: rooms[0].id,
      mood: 'golden',
      lampsOn: true,
      activeCameraPreset: 'isometric',
      activeStationId: null,
      editMode: true,
      selectedItemId: null,
      items: {},
      placements: [],
    });

    const controller = createEditorController({
      store,
      defaultItems: {},
      defaultPlacements: [],
      storage: createMemoryStorage(),
    });

    expect(controller.addRoom('devDen').ok).toBe(true); // 4th
    expect(controller.addRoom('garage').ok).toBe(true); // 5th
    expect(controller.addRoom('certificateHall').ok).toBe(true); // 6th
    expect(store.getState().rooms).toHaveLength(6);
    expect(computeHouseDoors(store.getState().rooms || [])).toHaveLength(7);

    // 7th room blocked cleanly
    const overMax = controller.addRoom('lounge');
    expect(overMax.ok).toBe(false);
    if (!('room' in overMax)) {
      expect(overMax.reason).toContain('max 6 rooms');
    }

    // Remove one room cleanly & confirm undo/redo works
    const rmRes = controller.removeRoom('garage');
    expect(rmRes.ok).toBe(true);
    expect(store.getState().rooms).toHaveLength(5);
    expect(controller.undo()).toBe(true);
    expect(store.getState().rooms).toHaveLength(6);
    expect(controller.redo()).toBe(true);
    expect(store.getState().rooms).toHaveLength(5);

    controller.dispose();
  });

  it('safely handles headless cozyAudio and executes prerender CLI output cleanly', async () => {
    const { createCozyAudio } = await import('../src/engine/cozyAudio.js');
    const { runPrerenderCli } = await import('../apps/prerender/cli.js');

    const audio = createCozyAudio();
    expect(audio.isEnabled()).toBe(false);
    expect(audio.toggle()).toBe(true);
    audio.playChime('snap');
    audio.dispose();

    const tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), 'lobby-cli-'));
    try {
      const cliRes = await runPrerenderCli(['--out', tmpOut, '--site', 'https://lobby.example']);
      expect(cliRes.count).toBe(1);
      const html = await fs.readFile(path.join(tmpOut, 'demo-house', 'index.html'), 'utf8');
      expect(html).toContain('Demo House Showcase');
      const sitemap = await fs.readFile(path.join(tmpOut, 'sitemap.xml'), 'utf8');
      expect(sitemap).toContain('https://lobby.example/demo-house');
    } finally {
      await fs.rm(tmpOut, { recursive: true, force: true });
    }
  });
});
