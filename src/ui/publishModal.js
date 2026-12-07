// @ts-check
import { sanitizeHomeForPublish } from '../cloud/publishSanitizer.js';

/**
 * Publish, username claim, and optional public GitHub enrichment dialog UI module.
 * @param {{
 *   getUser: () => import('../cloud/publishClient.js').AuthSession,
 *   getState: () => import('../core/store.js').AppState,
 *   onSignIn: (displayName: string) => void,
 *   onSignOut: () => void,
 *   onCheckUsername: (username: string) => Promise<{ available: boolean, username: string, reason?: string }>,
 *   onImportGithub: (handle: string) => Promise<{ ok: boolean, message: string }>,
 *   onPublish: (opts: { username: string, displayName: string, bio: string }) => Promise<{ ok: boolean, reason?: string, publicQuery?: string }>,
 *   onExportJson: (snapshot: any) => void,
 *   onOpenPublicUrl: (publicQuery: string) => void,
 * }} opts
 */
export function createPublishModal({
  getUser,
  getState,
  onSignIn,
  onSignOut,
  onCheckUsername,
  onImportGithub,
  onPublish,
  onExportJson,
  onOpenPublicUrl,
}) {
  /** @type {HTMLButtonElement | null} */
  let triggerBtn = null;
  /** @type {HTMLElement | null} */
  let backdrop = null;
  /** @type {HTMLElement | null} */
  let authBox = null;
  /** @type {HTMLInputElement | null} */
  let usernameInput = null;
  /** @type {HTMLElement | null} */
  let usernameHint = null;
  /** @type {HTMLInputElement | null} */
  let displayNameInput = null;
  /** @type {HTMLInputElement | null} */
  let bioInput = null;
  /** @type {HTMLInputElement | null} */
  let githubInput = null;
  /** @type {HTMLElement | null} */
  let githubStatus = null;
  /** @type {HTMLElement | null} */
  let preflightBox = null;
  /** @type {HTMLButtonElement | null} */
  let publishBtn = null;
  /** @type {HTMLButtonElement | null} */
  let exportBtn = null;
  /** @type {HTMLElement | null} */
  let resultBox = null;
  /** @type {Array<() => void>} */
  const cleanups = [];
  let hiddenInVisitorMode = false;

  function setOpen(open) {
    if (!backdrop) return;
    backdrop.hidden = !open;
    if (open) {
      renderDynamicSections();
    }
  }

  /** @param {boolean} isVisitor */
  function setVisitorHidden(isVisitor) {
    hiddenInVisitorMode = isVisitor;
    if (triggerBtn) triggerBtn.hidden = isVisitor;
    if (isVisitor && backdrop) backdrop.hidden = true;
  }

  function renderAuthSection() {
    if (!authBox) return;
    authBox.replaceChildren();
    const user = getUser();

    if (user.isAnonymous) {
      const warn = document.createElement('p');
      warn.className = 'publish-auth-warn';
      warn.textContent =
        'Draft session active: anonymous users can design freely, but must sign in to claim a handle or publish.';

      const row = document.createElement('div');
      row.className = 'publish-inline-row';
      const nameField = document.createElement('input');
      nameField.type = 'text';
      nameField.className = 'editor-input publish-grow';
      nameField.placeholder = 'Your creator name (e.g. Aman)';
      nameField.value = displayNameInput?.value || '';

      const signInBtn = document.createElement('button');
      signInBtn.type = 'button';
      signInBtn.className = 'upload-pick-btn';
      signInBtn.textContent = 'Continue as Creator';
      signInBtn.addEventListener('click', () => {
        const cleanName = nameField.value.trim() || 'Creator';
        onSignIn(cleanName);
        if (displayNameInput && !displayNameInput.value) {
          displayNameInput.value = cleanName;
        }
        renderDynamicSections();
      });

      row.append(nameField, signInBtn);
      authBox.append(warn, row);
    } else {
      const okRow = document.createElement('div');
      okRow.className = 'publish-auth-ok';
      const txt = document.createElement('span');
      txt.textContent = `Signed in as ${user.displayName || 'Creator'}${
        user.claimedUsername ? ` (@${user.claimedUsername})` : ''
      }`;
      const signOutBtn = document.createElement('button');
      signOutBtn.type = 'button';
      signOutBtn.className = 'editor-btn subtle';
      signOutBtn.textContent = 'Sign out';
      signOutBtn.addEventListener('click', () => {
        onSignOut();
        renderDynamicSections();
      });
      okRow.append(txt, signOutBtn);
      authBox.appendChild(okRow);

      if (usernameInput && !usernameInput.value && user.claimedUsername) {
        usernameInput.value = user.claimedUsername;
      }
      if (displayNameInput && !displayNameInput.value && user.displayName) {
        displayNameInput.value = user.displayName;
      }
    }
  }

  function renderPreflightSummary() {
    if (!preflightBox || !publishBtn || !exportBtn) return;
    const user = getUser();
    const state = getState();
    const slug = usernameInput?.value || 'creator-demo';

    const check = sanitizeHomeForPublish({
      username: slug,
      displayName: displayNameInput?.value || user.displayName || slug,
      bio: bioInput?.value || '',
      user: { uid: 'preview', isAnonymous: false },
      state,
    });

    if ('snapshot' in check) {
      preflightBox.textContent = `Ready to publish: ${check.snapshot.rooms.length} room(s), ${check.stats.publishedItems} custom item(s), ${check.stats.publishedPlacements} placed (${check.stats.excludedSampleCount} sample items & ${check.stats.excludedPendingCount} pending items stripped).`;
    } else {
      preflightBox.textContent = check.reason;
    }

    publishBtn.disabled = user.isAnonymous;
    exportBtn.disabled = !check.ok;
  }

  function renderDynamicSections() {
    renderAuthSection();
    renderPreflightSummary();
  }

  /** @param {HTMLElement} root */
  function mount(root) {
    triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = 'publish-trigger-btn';
    triggerBtn.textContent = 'Publish & Share';
    triggerBtn.hidden = hiddenInVisitorMode;
    const onOpen = () => setOpen(true);
    triggerBtn.addEventListener('click', onOpen);
    cleanups.push(() => triggerBtn?.removeEventListener('click', onOpen));
    root.appendChild(triggerBtn);

    backdrop = document.createElement('div');
    backdrop.className = 'preset-modal-backdrop';
    backdrop.hidden = true;

    const modal = document.createElement('section');
    modal.className = 'preset-modal publish-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', 'Publish House & Claim Username');

    const head = document.createElement('div');
    head.className = 'preset-modal-head';
    const title = document.createElement('h2');
    title.textContent = 'Publish Your House';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'inspector-back-btn';
    closeBtn.textContent = 'Close';
    const onClose = () => setOpen(false);
    closeBtn.addEventListener('click', onClose);
    cleanups.push(() => closeBtn.removeEventListener('click', onClose));
    head.append(title, closeBtn);

    authBox = document.createElement('div');
    authBox.className = 'publish-section';

    // Handle + identity inputs
    const identitySec = document.createElement('div');
    identitySec.className = 'publish-section';

    const userField = document.createElement('label');
    userField.className = 'inspector-field';
    userField.textContent = 'Public Address (site.com/<username>)';
    usernameInput = document.createElement('input');
    usernameInput.type = 'text';
    usernameInput.maxLength = 24;
    usernameInput.placeholder = 'e.g. aman-studio';
    usernameHint = document.createElement('span');
    usernameHint.className = 'publish-hint';
    usernameHint.textContent = '3-24 lowercase letters, numbers, or single hyphens.';

    const onHandleInput = async () => {
      renderPreflightSummary();
      if (!usernameInput || !usernameHint) return;
      const val = usernameInput.value;
      if (!val.trim()) {
        usernameHint.textContent = '3-24 lowercase letters, numbers, or single hyphens.';
        usernameHint.className = 'publish-hint';
        return;
      }
      const res = await onCheckUsername(val);
      usernameHint.textContent = res.available
        ? `Available: site.com/${res.username}`
        : res.reason || 'Unavailable';
      usernameHint.className = `publish-hint ${res.available ? 'ok' : 'err'}`;
    };
    usernameInput.addEventListener('input', () => {
      void onHandleInput();
    });
    userField.append(usernameInput, usernameHint);

    const profileRow = document.createElement('div');
    profileRow.className = 'inspector-link-grid';
    const dnField = document.createElement('label');
    dnField.className = 'inspector-field';
    dnField.textContent = 'Display Name';
    displayNameInput = document.createElement('input');
    displayNameInput.type = 'text';
    displayNameInput.maxLength = 40;
    displayNameInput.placeholder = 'Aman Sharma';
    dnField.appendChild(displayNameInput);

    const bioField = document.createElement('label');
    bioField.className = 'inspector-field';
    bioField.textContent = 'Short Tagline';
    bioInput = document.createElement('input');
    bioInput.type = 'text';
    bioInput.maxLength = 160;
    bioInput.placeholder = '3D Graphics & Tools';
    bioField.appendChild(bioInput);
    profileRow.append(dnField, bioField);

    identitySec.append(userField, profileRow);

    // Optional Public GitHub Import (Zero tokens)
    const ghSec = document.createElement('div');
    ghSec.className = 'publish-section';
    const ghLabel = document.createElement('span');
    ghLabel.className = 'publish-sec-label';
    ghLabel.textContent = 'Optional Public GitHub Import (read-only, zero tokens)';
    const ghRow = document.createElement('div');
    ghRow.className = 'publish-inline-row';
    githubInput = document.createElement('input');
    githubInput.type = 'text';
    githubInput.className = 'editor-input publish-grow';
    githubInput.placeholder = 'GitHub handle (e.g. octocat)';
    const ghBtn = document.createElement('button');
    ghBtn.type = 'button';
    ghBtn.className = 'editor-btn';
    ghBtn.textContent = 'Import Repos';
    githubStatus = document.createElement('p');
    githubStatus.className = 'publish-hint';
    githubStatus.hidden = true;

    const handleGhImport = async () => {
      if (!githubInput || !githubStatus) return;
      ghBtn.disabled = true;
      githubStatus.hidden = false;
      githubStatus.className = 'publish-hint';
      githubStatus.textContent = 'Fetching public GitHub profile & starred repos...';
      const res = await onImportGithub(githubInput.value);
      ghBtn.disabled = false;
      githubStatus.textContent = res.message;
      githubStatus.className = `publish-hint ${res.ok ? 'ok' : 'err'}`;
      renderPreflightSummary();
    };
    ghBtn.addEventListener('click', () => {
      void handleGhImport();
    });
    ghRow.append(githubInput, ghBtn);
    ghSec.append(ghLabel, ghRow, githubStatus);

    // Preflight strip
    preflightBox = document.createElement('div');
    preflightBox.className = 'publish-preflight';

    // Actions
    const actionRow = document.createElement('div');
    actionRow.className = 'publish-inline-row';
    publishBtn = document.createElement('button');
    publishBtn.type = 'button';
    publishBtn.className = 'upload-pick-btn publish-grow';
    publishBtn.textContent = 'Publish House Snapshot';

    exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'editor-btn';
    exportBtn.textContent = 'Export JSON';

    resultBox = document.createElement('div');
    resultBox.className = 'publish-result';
    resultBox.hidden = true;

    const handlePublishClick = async () => {
      if (!resultBox || !publishBtn) return;
      publishBtn.disabled = true;
      const res = await onPublish({
        username: usernameInput?.value || '',
        displayName: displayNameInput?.value || '',
        bio: bioInput?.value || '',
      });
      publishBtn.disabled = getUser().isAnonymous;
      resultBox.hidden = false;
      resultBox.replaceChildren();

      if (!res.ok) {
        resultBox.className = 'publish-result err';
        resultBox.textContent = res.reason || 'Publish failed.';
        return;
      }

      resultBox.className = 'publish-result ok';
      const msg = document.createElement('span');
      msg.textContent = `Published cleanly! Sample content stripped.`;
      resultBox.appendChild(msg);
      if (res.publicQuery) {
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'editor-btn';
        openBtn.textContent = `Preview Public (${res.publicQuery}) →`;
        openBtn.addEventListener('click', () => {
          setOpen(false);
          onOpenPublicUrl(res.publicQuery || '');
        });
        resultBox.appendChild(openBtn);
      }
      renderAuthSection();
    };

    const handleExportClick = () => {
      const check = sanitizeHomeForPublish({
        username: usernameInput?.value || 'my-house',
        displayName: displayNameInput?.value || getUser().displayName || 'Creator',
        bio: bioInput?.value || '',
        user: { uid: getUser().uid || 'export', isAnonymous: false },
        state: getState(),
      });
      if (check.ok) {
        onExportJson(check.snapshot);
      }
    };

    publishBtn.addEventListener('click', () => {
      void handlePublishClick();
    });
    exportBtn.addEventListener('click', handleExportClick);
    actionRow.append(publishBtn, exportBtn);

    const onBackdropClick = (/** @type {MouseEvent} */ e) => {
      if (e.target === backdrop) setOpen(false);
    };
    const onKeyDown = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape' && backdrop && !backdrop.hidden) setOpen(false);
    };
    backdrop.addEventListener('click', onBackdropClick);
    window.addEventListener('keydown', onKeyDown);
    cleanups.push(() => {
      backdrop?.removeEventListener('click', onBackdropClick);
      window.removeEventListener('keydown', onKeyDown);
    });

    modal.append(head, authBox, identitySec, ghSec, preflightBox, actionRow, resultBox);
    backdrop.appendChild(modal);
    root.appendChild(backdrop);
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    triggerBtn?.remove();
    backdrop?.remove();
    triggerBtn = null;
    backdrop = null;
  }

  return { mount, unmount, setOpen, setVisitorHidden, refresh: renderDynamicSections };
}
