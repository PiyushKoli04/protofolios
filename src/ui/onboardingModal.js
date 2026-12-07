// @ts-check

export const ONBOARDING_STORAGE_KEY = 'lobby_onboarding_done_v3';

/**
 * Determines whether the quick onboarding flow should open automatically on boot.
 * @param {{ hasDraft: boolean, isVisitorMode: boolean, storage?: Storage }} opts
 */
export function shouldShowOnboarding({
  hasDraft,
  isVisitorMode,
  storage = typeof localStorage !== 'undefined' ? localStorage : undefined,
}) {
  if (hasDraft || isVisitorMode) return false;
  if (!storage) return true;
  try {
    return storage.getItem(ONBOARDING_STORAGE_KEY) !== '1';
  } catch {
    return true;
  }
}

/** @param {Storage} [storage] */
export function markOnboardingCompleted(
  storage = typeof localStorage !== 'undefined' ? localStorage : undefined
) {
  if (!storage) return;
  try {
    storage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Two-step fast onboarding dialog (~2 minute target budget):
 * Step 1: Pick one of the 3 curated multi-room House Presets (live preview behind glass modal).
 * Step 2: Optionally connect public GitHub handle or jump straight into customizing your house.
 * @param {{
 *   presets: import('../house/housePresets.js').HousePresetSpec[],
 *   initialPresetId?: string,
 *   onSelectPreset: (presetId: string) => void,
 *   onImportGithub: (handle: string) => Promise<{ ok: boolean, message: string }>,
 *   onComplete: (openEditor: boolean) => void,
 * }} opts
 */
export function createOnboardingModal({
  presets,
  initialPresetId,
  onSelectPreset,
  onImportGithub,
  onComplete,
}) {
  /** @type {HTMLElement | null} */
  let backdrop = null;
  /** @type {HTMLElement | null} */
  let bodyEl = null;
  /** @type {HTMLElement | null} */
  let stepBadge = null;
  let step = 1;
  let selectedPresetId = initialPresetId || presets[0]?.id || '';
  let githubStatusMsg = '';
  let githubStatusOk = false;
  /** @type {Array<() => void>} */
  const cleanups = [];

  function closeAndFinish(openEditor) {
    if (backdrop) backdrop.hidden = true;
    markOnboardingCompleted();
    onComplete(openEditor);
  }

  function renderStep() {
    if (!bodyEl || !stepBadge) return;
    bodyEl.replaceChildren();
    stepBadge.textContent = `Step ${step} of 2`;

    if (step === 1) {
      const heading = document.createElement('h3');
      heading.className = 'onboard-heading';
      heading.textContent = 'Choose your starting 3D house';

      const sub = document.createElement('p');
      sub.className = 'preset-modal-sub';
      sub.textContent =
        'Pick a multi-room floor plan below — you can swap rooms, palettes, and artwork anytime.';

      const list = document.createElement('div');
      list.className = 'preset-card-list';

      for (const preset of presets) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'preset-card';
        card.classList.toggle('is-active', preset.id === selectedPresetId);

        const top = document.createElement('div');
        top.className = 'preset-card-top';
        const nm = document.createElement('strong');
        nm.textContent = preset.name;
        const cnt = document.createElement('span');
        cnt.className = 'drawer-count';
        cnt.textContent = `${preset.rooms.length} rooms`;
        top.append(nm, cnt);

        const desc = document.createElement('p');
        desc.className = 'preset-card-desc';
        desc.textContent = preset.tagline;

        card.append(top, desc);
        card.addEventListener('click', () => {
          selectedPresetId = preset.id;
          onSelectPreset(preset.id);
          renderStep();
        });
        list.appendChild(card);
      }

      const footer = document.createElement('div');
      footer.className = 'onboard-actions';
      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'editor-btn subtle';
      skipBtn.textContent = 'Skip Intro';
      skipBtn.addEventListener('click', () => closeAndFinish(false));

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'upload-pick-btn';
      nextBtn.textContent = 'Next: Add Your Work →';
      nextBtn.addEventListener('click', () => {
        step = 2;
        renderStep();
      });

      footer.append(skipBtn, nextBtn);
      bodyEl.append(heading, sub, list, footer);
    } else {
      const heading = document.createElement('h3');
      heading.className = 'onboard-heading';
      heading.textContent = 'Connect your work (optional)';

      const sub = document.createElement('p');
      sub.className = 'preset-modal-sub';
      sub.textContent =
        'Pull public GitHub stats and top starred repos now, or jump straight into Edit Mode to upload artwork.';

      const ghBox = document.createElement('div');
      ghBox.className = 'publish-section';
      const ghRow = document.createElement('div');
      ghRow.className = 'publish-inline-row';
      const ghIn = document.createElement('input');
      ghIn.type = 'text';
      ghIn.className = 'editor-input publish-grow';
      ghIn.placeholder = 'GitHub handle (optional, e.g. octocat)';
      const ghBtn = document.createElement('button');
      ghBtn.type = 'button';
      ghBtn.className = 'editor-btn';
      ghBtn.textContent = 'Import';

      const status = document.createElement('p');
      status.className = `publish-hint ${githubStatusOk ? 'ok' : ''}`;
      status.textContent =
        githubStatusMsg || 'No tokens required. Sample placeholders stay local until replaced.';

      ghBtn.addEventListener('click', async () => {
        ghBtn.disabled = true;
        status.textContent = 'Importing public repositories...';
        const res = await onImportGithub(ghIn.value);
        ghBtn.disabled = false;
        githubStatusOk = res.ok;
        githubStatusMsg = res.message;
        status.textContent = res.message;
        status.className = `publish-hint ${res.ok ? 'ok' : 'err'}`;
      });
      ghRow.append(ghIn, ghBtn);
      ghBox.append(ghRow, status);

      const footer = document.createElement('div');
      footer.className = 'onboard-actions';
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'editor-btn subtle';
      backBtn.textContent = '← Back';
      backBtn.addEventListener('click', () => {
        step = 1;
        renderStep();
      });

      const exploreBtn = document.createElement('button');
      exploreBtn.type = 'button';
      exploreBtn.className = 'editor-btn';
      exploreBtn.textContent = 'Explore 3D House';
      exploreBtn.addEventListener('click', () => closeAndFinish(false));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'upload-pick-btn';
      editBtn.textContent = 'Open House Editor →';
      editBtn.addEventListener('click', () => closeAndFinish(true));

      footer.append(backBtn, exploreBtn, editBtn);
      bodyEl.append(heading, sub, ghBox, footer);
    }
  }

  /** @param {HTMLElement} root */
  function mount(root) {
    backdrop = document.createElement('div');
    backdrop.className = 'preset-modal-backdrop onboard-backdrop';
    backdrop.hidden = true;

    const modal = document.createElement('section');
    modal.className = 'preset-modal onboard-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', 'Lobby Welcome Onboarding');

    const head = document.createElement('div');
    head.className = 'preset-modal-head';
    const title = document.createElement('h2');
    title.textContent = 'Welcome to Lobby';
    stepBadge = document.createElement('span');
    stepBadge.className = 'drawer-count';
    stepBadge.textContent = 'Step 1 of 2';
    head.append(title, stepBadge);

    bodyEl = document.createElement('div');
    bodyEl.className = 'onboard-body';

    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape' && backdrop && !backdrop.hidden) {
        closeAndFinish(false);
      }
    };
    window.addEventListener('keydown', onKey);
    cleanups.push(() => window.removeEventListener('keydown', onKey));

    modal.append(head, bodyEl);
    backdrop.appendChild(modal);
    root.appendChild(backdrop);
  }

  function open() {
    if (!backdrop) return;
    step = 1;
    renderStep();
    backdrop.hidden = false;
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    backdrop?.remove();
    backdrop = null;
    bodyEl = null;
    stepBadge = null;
  }

  return { mount, unmount, open };
}
