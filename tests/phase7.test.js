// @ts-check
import { afterEach, describe, expect, it } from 'vitest';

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

/**
 * Minimal DOM tree mock so Vitest can mount, click, and inspect vanilla UI modules without jsdom.
 */
function createMockDom() {
  const winListeners = /** @type {Map<string, Set<Function>>} */ (new Map());

  /** @param {string} tagName */
  function createEl(tagName) {
    /** @type {Set<string>} */
    const classSet = new Set();
    /** @type {Map<string, Set<Function>>} */
    const listeners = new Map();
    /** @type {Map<string, string>} */
    const attrs = new Map();
    /** @type {any[]} */
    const children = [];
    /** @type {any} */
    let parent = null;

    const el = {
      tagName: tagName.toUpperCase(),
      id: '',
      type: '',
      value: '',
      href: '',
      src: '',
      alt: '',
      loading: '',
      target: '',
      rel: '',
      placeholder: '',
      hidden: false,
      disabled: false,
      textContent: '',
      className: '',
      children,
      classList: {
        add: (...cls) => cls.forEach((c) => classSet.add(c)),
        remove: (...cls) => cls.forEach((c) => classSet.delete(c)),
        toggle: (c, force) => {
          if (force === true) classSet.add(c);
          else if (force === false) classSet.delete(c);
          else if (classSet.has(c)) classSet.delete(c);
          else classSet.add(c);
        },
        contains: (c) => classSet.has(c),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      appendChild: (child) => {
        if (child) {
          child._parent = el;
          children.push(child);
        }
        return child;
      },
      append: (...nodes) => nodes.forEach((n) => el.appendChild(n)),
      replaceChildren: (...nodes) => {
        children.length = 0;
        nodes.forEach((n) => el.appendChild(n));
      },
      remove: () => {
        if (parent) {
          const idx = parent.children.indexOf(el);
          if (idx >= 0) parent.children.splice(idx, 1);
          parent = null;
        }
      },
      addEventListener: (ev, fn) => {
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev)?.add(fn);
      },
      removeEventListener: (ev, fn) => listeners.get(ev)?.delete(fn),
      click: async () => {
        for (const fn of listeners.get('click') || []) {
          await fn({ target: el });
        }
      },
      /** @param {string} val */
      findText: (val) => {
        if ((el.textContent || '').includes(val)) return true;
        return children.some((c) => c.findText(val));
      },
      /** @param {string} tag @returns {any[]} */
      findByTag: (tag) => {
        const match = el.tagName === tag.toUpperCase() ? [el] : [];
        return children.reduce((acc, c) => acc.concat(c.findByTag(tag)), match);
      },
    };
    Object.defineProperty(el, '_parent', {
      get: () => parent,
      set: (v) => {
        parent = v;
      },
    });
    return el;
  }

  return {
    root: createEl('div'),
    document: { createElement: createEl },
    window: {
      addEventListener: (ev, fn) => {
        if (!winListeners.has(ev)) winListeners.set(ev, new Set());
        winListeners.get(ev)?.add(fn);
      },
      removeEventListener: (ev, fn) => winListeners.get(ev)?.delete(fn),
    },
  };
}

describe('Phase 7 Firebase Public Config, Onboarding Wizard & Accessible 2D Simple View', () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  afterEach(() => {
    /** @type {any} */ (globalThis).document = prevDoc;
    /** @type {any} */ (globalThis).window = prevWin;
  });

  it('resolves public Firebase client config from env or window without client secrets', async () => {
    const { readPublicFirebaseConfig, resolveCloudEndpoints } =
      await import('../src/cloud/firebaseConfig.js');

    const emptyCfg = readPublicFirebaseConfig({}, {});
    expect(emptyCfg).toBeNull();
    expect(resolveCloudEndpoints(emptyCfg)).toEqual({
      enabled: false,
      claimUsernameUrl: undefined,
      publishHomeUrl: undefined,
      snapshotBaseUrl: '/snapshots',
    });

    const envCfg = readPublicFirebaseConfig(
      {
        VITE_FIREBASE_PROJECT_ID: 'lobby-prod-demo',
        VITE_FIREBASE_STORAGE_BUCKET: 'lobby-prod-demo.appspot.com',
        VITE_FIREBASE_FUNCTIONS_REGION: 'europe-west1',
      },
      {}
    );
    expect(envCfg?.projectId).toBe('lobby-prod-demo');
    const endpoints = resolveCloudEndpoints(envCfg);
    expect(endpoints.enabled).toBe(true);
    expect(endpoints.claimUsernameUrl).toBe(
      'https://europe-west1-lobby-prod-demo.cloudfunctions.net/claimUsername'
    );
    expect(endpoints.publishHomeUrl).toBe(
      'https://europe-west1-lobby-prod-demo.cloudfunctions.net/publishHome'
    );
    expect(endpoints.snapshotBaseUrl).toBe(
      'https://storage.googleapis.com/lobby-prod-demo.appspot.com/snapshots'
    );
  });

  it('controls onboarding visibility, renders 2-step preset/GitHub wizard, and persists completion', async () => {
    const { createOnboardingModal, shouldShowOnboarding, markOnboardingCompleted } =
      await import('../src/ui/onboardingModal.js');
    const { HOUSE_PRESETS } = await import('../src/house/housePresets.js');

    const storage = createMemoryStorage();
    expect(shouldShowOnboarding({ hasDraft: false, isVisitorMode: false, storage })).toBe(true);
    expect(shouldShowOnboarding({ hasDraft: true, isVisitorMode: false, storage })).toBe(false);
    expect(shouldShowOnboarding({ hasDraft: false, isVisitorMode: true, storage })).toBe(false);

    const dom = createMockDom();
    /** @type {any} */ (globalThis).document = dom.document;
    /** @type {any} */ (globalThis).window = dom.window;

    /** @type {string[]} */
    const selectedPresets = [];
    let completedEditor = null;

    const wizard = createOnboardingModal({
      presets: HOUSE_PRESETS,
      initialPresetId: HOUSE_PRESETS[0].id,
      onSelectPreset: (id) => selectedPresets.push(id),
      onImportGithub: async (handle) => ({ ok: true, message: `Imported @${handle}` }),
      onComplete: (openEditor) => {
        completedEditor = openEditor;
      },
    });
    wizard.mount(/** @type {any} */ (dom.root));
    wizard.open();

    // Verify all 3 presets appear in Step 1 and clicking Grand Studio Estate selects it
    const step1Buttons = dom.root.findByTag('button');
    const estateBtn = step1Buttons.find((b) => b.findText('Grand Studio Estate'));
    expect(estateBtn).toBeDefined();
    await estateBtn.click();
    expect(selectedPresets).toContain('grand-estate');

    // Advance to Step 2
    const nextBtn = dom.root.findByTag('button').find((b) => b.findText('Next: Add Your Work'));
    expect(nextBtn).toBeDefined();
    await nextBtn.click();
    expect(dom.root.findText('Step 2 of 2')).toBe(true);

    // Finish directly into editor
    const openEditorBtn = dom.root.findByTag('button').find((b) => b.findText('Open House Editor'));
    expect(openEditorBtn).toBeDefined();
    await openEditorBtn.click();
    expect(completedEditor).toBe(true);

    markOnboardingCompleted(storage);
    expect(shouldShowOnboarding({ hasDraft: false, isVisitorMode: false, storage })).toBe(false);
    wizard.unmount();
  });

  it('renders accessible 2D Simple View across all 6 rooms and handles WebGL fallback automatically', async () => {
    const { createSimpleView } = await import('../src/ui/simpleView.js');
    const { instantiateHousePreset } = await import('../src/house/housePresets.js');

    const dom = createMockDom();
    /** @type {any} */ (globalThis).document = dom.document;
    /** @type {any} */ (globalThis).window = dom.window;

    const estate = instantiateHousePreset('grand-estate');
    /** @type {string[]} */
    const focusedStations = [];

    const view = createSimpleView({
      onToggleMode: () => {},
      onFocusRoom: () => {},
      onFocusStation: (roomId, slotId) => focusedStations.push(`${roomId}/${slotId}`),
    });
    view.mount(/** @type {any} */ (dom.root));
    expect(view.isOpen()).toBe(false);

    // Toggle into 2D mode
    view.setOpen(true);
    view.update({
      title: 'Grand Estate',
      rooms: estate.rooms,
      items: estate.items,
      placements: estate.placements,
    });

    expect(view.isOpen()).toBe(true);
    const headings = dom.root.findByTag('h2').map((h) => h.textContent);
    expect(headings).toEqual(
      expect.arrayContaining([
        'Lounge',
        'Developer Den',
        'Gamer Den',
        'Artist Studio',
        'Trophy Hall',
        'Garage',
      ])
    );

    const focusBtns = dom.root.findByTag('button').filter((b) => b.textContent === 'Focus in 3D');
    expect(focusBtns.length).toBeGreaterThan(10);
    await focusBtns[0].click();
    expect(focusedStations.length).toBe(1);
    expect(view.isOpen()).toBe(false);

    // WebGL unavailable fallback forces Simple View open and hides 3D buttons cleanly
    view.setWebglAvailable(false);
    view.update({
      title: 'Fallback House',
      rooms: estate.rooms,
      items: estate.items,
      placements: estate.placements,
    });
    expect(view.isOpen()).toBe(true);
    expect(
      dom.root.findByTag('button').filter((b) => b.textContent === 'Focus in 3D')
    ).toHaveLength(0);

    view.unmount();
  });
});
