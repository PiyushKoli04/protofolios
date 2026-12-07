// @ts-check
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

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

describe('Phase 6 Publishing Pipeline, GitHub Enrichment, Snapshot Loader & SEO Prerender', () => {
  it('blocks anonymous publish, validates handles, strips sample & pending items, and sanitizes links', async () => {
    const { validateUsername, sanitizeHomeForPublish } =
      await import('../src/cloud/publishSanitizer.js');
    const { instantiateHousePreset } = await import('../src/house/housePresets.js');

    expect(validateUsername('admin').ok).toBe(false);
    expect(validateUsername('a--b').ok).toBe(false);
    expect(validateUsername('ab').ok).toBe(false);
    expect(validateUsername('@Aman-Studio').username).toBe('aman-studio');

    const preset = instantiateHousePreset('creator-house');
    /** @type {import('../src/core/store.js').AppState} */
    const state = {
      rooms: preset.rooms,
      activeRoomId: 'lounge',
      mood: 'golden',
      lampsOn: true,
      activeCameraPreset: 'isometric',
      activeStationId: null,
      items: {
        ...preset.items,
        'custom-art-1': {
          id: 'custom-art-1',
          type: 'Frame',
          title: 'Original Horizon Print',
          description: 'Signed archival print',
          tags: ['Art'],
          media: { kind: 'image', url: 'data:image/webp;base64,ABC' },
          link: { url: 'javascript:alert(1)', label: 'Bad' },
          meta: {},
          sample: false,
          status: 'ready',
        },
        'pending-art-2': {
          id: 'pending-art-2',
          type: 'Frame',
          title: 'Uploading Draft',
          tags: ['Upload'],
          media: { kind: 'image' },
          meta: {},
          sample: false,
          status: 'pending',
        },
      },
      placements: [
        ...preset.placements,
        { roomId: 'lounge', slotId: 'wallMain', itemId: 'custom-art-1' },
      ],
    };

    // Anonymous users cannot publish
    const anonRes = sanitizeHomeForPublish({
      username: 'aman-studio',
      user: { uid: 'anon-1', isAnonymous: true },
      state,
    });
    expect(anonRes.ok).toBe(false);

    // Authenticated creator publishes sanitized snapshot with ZERO sample or pending items
    const pubRes = sanitizeHomeForPublish({
      username: 'aman-studio',
      displayName: 'Aman Sharma',
      bio: 'Graphics & Interactive Tools',
      user: { uid: 'creator-1', isAnonymous: false, displayName: 'Aman' },
      state,
    });
    expect(pubRes.ok).toBe(true);
    if (pubRes.ok) {
      expect(pubRes.stats.publishedItems).toBe(1);
      expect(pubRes.stats.excludedPendingCount).toBe(1);
      expect(pubRes.stats.excludedSampleCount).toBeGreaterThan(5);
      expect(Object.keys(pubRes.snapshot.items)).toEqual(['custom-art-1']);
      expect(pubRes.snapshot.items['custom-art-1'].link).toBeUndefined();
      expect(pubRes.snapshot.placements).toHaveLength(1);
      expect(pubRes.snapshot.placements[0].itemId).toBe('custom-art-1');
    }
  });

  it('enforces username ownership collisions and loads public snapshots without Firestore', async () => {
    const { createPublishClient } = await import('../src/cloud/publishClient.js');
    const { loadPublicSnapshot } = await import('../src/cloud/snapshotLoader.js');
    const { parseTargetUsername } = await import('../src/core/router.js');
    const { instantiateHousePreset } = await import('../src/house/housePresets.js');

    expect(parseTargetUsername({ search: '?user=Aman-Studio', pathname: '/' })).toBe('aman-studio');
    expect(parseTargetUsername({ search: '', pathname: '/aman-studio' })).toBe('aman-studio');
    expect(parseTargetUsername({ search: '', pathname: '/index.html' })).toBeNull();
    expect(parseTargetUsername({ search: '', pathname: '/' })).toBeNull();

    const sharedStorage = createMemoryStorage();
    const clientA = createPublishClient({ storage: sharedStorage });

    // Anonymous user rejected on claim & publish
    const anonClaim = await clientA.claimUsername('aman-studio');
    expect(anonClaim.ok).toBe(false);

    clientA.signInAsCreator({ displayName: 'Aman' });
    const preset = instantiateHousePreset('creator-house');
    const pub = await clientA.publishHouse({
      username: 'aman-studio',
      displayName: 'Aman',
      bio: '3D Maker',
      state: {
        rooms: preset.rooms,
        activeRoomId: 'lounge',
        mood: 'golden',
        lampsOn: true,
        activeCameraPreset: 'isometric',
        activeStationId: null,
        items: {
          ...preset.items,
          'custom-1': {
            id: 'custom-1',
            type: 'Frame',
            title: 'Public Study',
            tags: ['Showcase'],
            media: { kind: 'none' },
            link: { url: 'https://example.com/work', label: 'Case Study' },
            meta: {},
            sample: false,
            status: 'ready',
          },
        },
        placements: [{ roomId: 'lounge', slotId: 'wallMain', itemId: 'custom-1' }],
      },
    });
    expect(pub.ok).toBe(true);

    // Second session cannot claim an already-owned handle
    const clientB = createPublishClient({ storage: sharedStorage });
    clientB.signOutToAnonymous();
    clientB.signInAsCreator({ displayName: 'Other User' });
    const collision = await clientB.claimUsername('aman-studio');
    expect(collision.ok).toBe(false);
    expect(collision.reason).toContain('already claimed');

    // Visitor loads from local published cache or CDN JSON fallback (zero Firestore)
    const localLoaded = await loadPublicSnapshot({
      username: 'aman-studio',
      storage: sharedStorage,
    });
    expect(localLoaded.ok).toBe(true);
    if (localLoaded.ok) {
      expect(localLoaded.source).toBe('local');
      expect(Object.values(localLoaded.snapshot.items).every((i) => !i.sample)).toBe(true);
    }

    const cdnLoaded = await loadPublicSnapshot({
      username: 'remote-dev',
      storage: createMemoryStorage(),
      fetchImpl: async (url) =>
        /** @type {any} */ ({
          ok: String(url).endsWith('/remote-dev.json'),
          json: async () => ({
            version: 3,
            username: 'remote-dev',
            displayName: 'Remote Dev',
            bio: '',
            publishedAt: Date.now(),
            mood: 'night',
            lampsOn: true,
            rooms: preset.rooms,
            items: {},
            placements: [],
          }),
        }),
    });
    expect(cdnLoaded.ok).toBe(true);
    if (cdnLoaded.ok) {
      expect(cdnLoaded.source).toBe('cdn');
      expect(cdnLoaded.snapshot.mood).toBe('night');
    }
  });

  it('imports public read-only GitHub showcase items cleanly without client tokens', async () => {
    const { fetchPublicGithubShowcase } = await import('../src/cloud/githubImport.js');

    const res = await fetchPublicGithubShowcase('@octocat', {
      fetchImpl: async (url) => {
        if (String(url).endsWith('/users/octocat')) {
          return /** @type {any} */ ({
            ok: true,
            status: 200,
            json: async () => ({
              login: 'octocat',
              name: 'The Octocat',
              bio: 'Open source mascot & builder',
              public_repos: 8,
              followers: 4200,
              html_url: 'https://github.com/octocat',
            }),
          });
        }
        return /** @type {any} */ ({
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 101,
              name: 'Spoon-Knife',
              description: 'Forking practice repo',
              stargazers_count: 12000,
              language: 'HTML',
              fork: false,
              html_url: 'https://github.com/octocat/Spoon-Knife',
            },
            {
              id: 102,
              name: 'Hello-World',
              description: 'First repository',
              stargazers_count: 2500,
              language: 'JavaScript',
              fork: false,
              html_url: 'https://github.com/octocat/Hello-World',
            },
          ],
        });
      },
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.profile.totalStars).toBe(14500);
      expect(res.items.length).toBeGreaterThanOrEqual(3);
      expect(res.items.every((it) => it.sample === false && it.status === 'ready')).toBe(true);
      expect(res.items[0].type).toBe('GitHubWall');
      expect(res.items[1].type).toBe('Repos');
    }

    const notFound = await fetchPublicGithubShowcase('missing-user-404', {
      fetchImpl: async () => /** @type {any} */ ({ ok: false, status: 404 }),
    });
    expect(notFound.ok).toBe(false);
    if (!('items' in notFound)) {
      expect(notFound.reason).toContain('not found');
    }
  });

  it('builds static HTML, JSON-LD, SVG posters, CDN snapshots, and XML sitemap in apps/prerender', async () => {
    const { writePrerenderBundle } = await import('../apps/prerender/buildSeo.js');
    const { sanitizeHomeForPublish } = await import('../src/cloud/publishSanitizer.js');
    const { instantiateHousePreset } = await import('../src/house/housePresets.js');

    const preset = instantiateHousePreset('creator-house');
    const sanitized = sanitizeHomeForPublish({
      username: 'aman-studio',
      displayName: 'Aman Sharma',
      bio: 'Creative Technologist',
      user: { uid: 'uid-1', isAnonymous: false, displayName: 'Aman' },
      state: {
        rooms: preset.rooms,
        activeRoomId: 'lounge',
        mood: 'golden',
        lampsOn: true,
        activeCameraPreset: 'isometric',
        activeStationId: null,
        items: {
          ...preset.items,
          'hero-1': {
            id: 'hero-1',
            type: 'Frame',
            title: 'Shader Meadow Artwork',
            tags: ['WebGL'],
            media: { kind: 'none' },
            link: { url: 'https://example.com/meadow', label: 'Inspect' },
            meta: {},
            sample: false,
            status: 'ready',
          },
        },
        placements: [{ roomId: 'lounge', slotId: 'wallMain', itemId: 'hero-1' }],
      },
    });
    expect(sanitized.ok).toBe(true);
    if (!sanitized.ok) return;

    const tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), 'lobby-prerender-'));
    try {
      const templateHtml =
        '<!doctype html><html><head><title>Lobby</title></head><body><div id="app"></div></body></html>';
      await writePrerenderBundle({
        snapshots: [sanitized.snapshot],
        templateHtml,
        outDir: tmpOut,
        siteUrl: 'https://lobby.example',
      });

      const userHtml = await fs.readFile(path.join(tmpOut, 'aman-studio', 'index.html'), 'utf8');
      expect(userHtml).toContain('Aman Sharma — Lobby 3D House');
      expect(userHtml).toContain('application/ld+json');
      expect(userHtml).toContain('Shader Meadow Artwork');
      expect(userHtml).not.toContain('sample-horizon-frame');
      expect(userHtml).toContain('window.__LOBBY_SNAPSHOT__=');

      const ogSvg = await fs.readFile(path.join(tmpOut, 'og', 'aman-studio.svg'), 'utf8');
      expect(ogSvg).toContain('<svg');
      expect(ogSvg).toContain('Aman Sharma');

      // Per-room SVG poster exists for each room
      for (const r of sanitized.snapshot.rooms) {
        const poster = await fs.readFile(
          path.join(tmpOut, 'posters', `aman-studio-${r.id}.svg`),
          'utf8'
        );
        expect(poster).toContain(r.name);
      }

      const sitemap = await fs.readFile(path.join(tmpOut, 'sitemap.xml'), 'utf8');
      expect(sitemap).toContain('https://lobby.example/aman-studio');
    } finally {
      await fs.rm(tmpOut, { recursive: true, force: true });
    }
  });
});
