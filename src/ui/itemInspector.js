// @ts-check

const TINT_SWATCHES = [
  { id: '', label: 'Default', hex: '#523724' },
  { id: '#2d2520', label: 'Espresso', hex: '#2d2520' },
  { id: '#d8b36a', label: 'Brass', hex: '#d8b36a' },
  { id: '#d46a6e', label: 'Rosewood', hex: '#d46a6e' },
  { id: '#5f8d72', label: 'Sage', hex: '#5f8d72' },
  { id: '#e4ddd2', label: 'Birch', hex: '#e4ddd2' },
];

/**
 * Inspector card / mobile bottom sheet displayed when zooming to a ShowcaseItem.
 * In visitor mode it shows rich item details; in Edit Mode it exposes live controls.
 * @param {{
 *   onClose: () => void,
 *   onUpdateItem?: (
 *     itemId: string,
 *     itemPatch: Partial<import('../core/store.js').ShowcaseItem>,
 *     placementUpdate?: {
 *       roomId: string,
 *       slotId: string,
 *       patch: Partial<import('../core/store.js').Placement>,
 *     }
 *   ) => void,
 *   onRemovePlacement?: (roomId: string, slotId: string) => void,
 * }} opts
 */
export function createItemInspector({ onClose, onUpdateItem, onRemovePlacement }) {
  /** @type {HTMLElement | null} */
  let card = null;
  /** @type {Array<() => void>} */
  const cleanups = [];
  /** @type {string | null} */
  let openKey = null;

  /** @param {HTMLElement} root */
  function mount(root) {
    card = document.createElement('section');
    card.id = 'item-inspector';
    card.className = 'item-inspector';
    card.setAttribute('aria-label', 'Showcase Item Details');
    card.hidden = true;
    root.appendChild(card);

    /** @param {KeyboardEvent} e */
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && card && !card.hidden) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    cleanups.push(() => window.removeEventListener('keydown', onKeyDown));
  }

  /**
   * Opens the inspector for a clicked ShowcaseItem.
   * @param {import('../core/store.js').ShowcaseItem} item
   * @param {string} slotLabel
   * @param {{
   *   editMode?: boolean,
   *   roomId?: string,
   *   placement?: import('../core/store.js').Placement,
   * }} [editOpts]
   */
  function show(item, slotLabel, editOpts = {}) {
    if (!card) return;
    const isEditing = Boolean(editOpts.editMode && editOpts.placement && editOpts.roomId);
    const nextKey = `${item.id}|${editOpts.roomId || ''}|${editOpts.placement?.slotId || ''}|${isEditing}`;

    // Skip rebuilding DOM while the user is actively typing in an input inside this same inspector card
    if (
      !card.hidden &&
      openKey === nextKey &&
      document.activeElement &&
      card.contains(document.activeElement) &&
      (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')
    ) {
      return;
    }

    openKey = nextKey;
    card.replaceChildren();

    const header = document.createElement('div');
    header.className = 'inspector-header';

    const badges = document.createElement('div');
    badges.className = 'inspector-badges';

    const typeBadge = document.createElement('span');
    typeBadge.className = 'inspector-chip';
    typeBadge.textContent = item.type;
    badges.appendChild(typeBadge);

    if (item.sample) {
      const sampleBadge = document.createElement('span');
      sampleBadge.className = 'inspector-chip sample';
      sampleBadge.textContent = 'Sample';
      badges.appendChild(sampleBadge);
    }

    const closeBtn = document.createElement('button');
    closeBtn.className = 'inspector-back-btn';
    closeBtn.type = 'button';
    closeBtn.textContent = '← Back';
    closeBtn.addEventListener('click', () => onClose());

    header.append(badges, closeBtn);
    card.appendChild(header);

    if (!isEditing) {
      const title = document.createElement('h2');
      title.className = 'inspector-title';
      title.textContent = item.title;

      const slotMeta = document.createElement('p');
      slotMeta.className = 'inspector-slot';
      slotMeta.textContent = slotLabel;

      card.append(title, slotMeta);

      if (item.description) {
        const desc = document.createElement('p');
        desc.className = 'inspector-desc';
        desc.textContent = item.description;
        card.appendChild(desc);
      }

      if (item.tags && item.tags.length > 0) {
        const tagRow = document.createElement('div');
        tagRow.className = 'inspector-tags';
        for (const tag of item.tags) {
          const t = document.createElement('span');
          t.className = 'inspector-tag';
          t.textContent = tag;
          tagRow.appendChild(t);
        }
        card.appendChild(tagRow);
      }

      if (item.media?.kind === 'pdf' && item.media.url) {
        const pdfBtn = document.createElement('a');
        pdfBtn.className = 'inspector-link-btn';
        pdfBtn.href = item.media.url;
        pdfBtn.target = '_blank';
        pdfBtn.rel = 'noopener noreferrer';
        pdfBtn.textContent = 'View PDF Document ↗';
        card.appendChild(pdfBtn);
      }

      if (item.link?.url) {
        const linkBtn = document.createElement('a');
        linkBtn.className = 'inspector-link-btn';
        linkBtn.href = item.link.url;
        linkBtn.target = '_blank';
        linkBtn.rel = 'noopener noreferrer';
        linkBtn.textContent = `${item.link.label || 'Open Link'} →`;
        card.appendChild(linkBtn);
      }
    } else if (editOpts.placement && editOpts.roomId) {
      const placement = editOpts.placement;
      const roomId = editOpts.roomId;

      const slotMeta = document.createElement('p');
      slotMeta.className = 'inspector-slot';
      slotMeta.textContent = `Editing slot: ${slotLabel}`;
      card.appendChild(slotMeta);

      const form = document.createElement('div');
      form.className = 'inspector-edit-form';

      // Title
      const titleField = document.createElement('label');
      titleField.className = 'inspector-field';
      titleField.textContent = 'Title';
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.maxLength = 48;
      titleInput.value = item.title;
      titleInput.addEventListener('input', () => {
        const val = titleInput.value.trim();
        if (val) onUpdateItem?.(item.id, { title: val });
      });
      titleField.appendChild(titleInput);

      // Description
      const descField = document.createElement('label');
      descField.className = 'inspector-field';
      descField.textContent = 'Description';
      const descInput = document.createElement('textarea');
      descInput.rows = 2;
      descInput.maxLength = 220;
      descInput.value = item.description || '';
      descInput.addEventListener('input', () => {
        onUpdateItem?.(item.id, { description: descInput.value });
      });
      descField.appendChild(descInput);

      // Link
      const linkRow = document.createElement('div');
      linkRow.className = 'inspector-link-grid';
      const urlField = document.createElement('label');
      urlField.className = 'inspector-field';
      urlField.textContent = 'Link URL';
      const urlInput = document.createElement('input');
      urlInput.type = 'url';
      urlInput.placeholder = 'https://...';
      urlInput.value = item.link?.url || '';

      const lblField = document.createElement('label');
      lblField.className = 'inspector-field';
      lblField.textContent = 'Link Label';
      const lblInput = document.createElement('input');
      lblInput.type = 'text';
      lblInput.placeholder = 'View Project';
      lblInput.value = item.link?.label || '';

      const commitLink = () => {
        const url = urlInput.value.trim();
        const label = lblInput.value.trim() || 'View Link';
        onUpdateItem?.(item.id, {
          link: url ? { url, label } : undefined,
        });
      };
      urlInput.addEventListener('change', commitLink);
      lblInput.addEventListener('change', commitLink);
      urlField.appendChild(urlInput);
      lblField.appendChild(lblInput);
      linkRow.append(urlField, lblField);

      // Frame / accent color swatches
      const swatchBlock = document.createElement('div');
      swatchBlock.className = 'inspector-field';
      const swatchTitle = document.createElement('span');
      swatchTitle.textContent = 'Frame / Accent Tint';
      const swatchRow = document.createElement('div');
      swatchRow.className = 'swatch-row';
      for (const sw of TINT_SWATCHES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tint-swatch';
        btn.title = sw.label;
        btn.style.backgroundColor = sw.hex;
        btn.classList.toggle('active', (placement.tint || '') === sw.id);
        btn.addEventListener('click', () => {
          onUpdateItem?.(item.id, {}, { roomId, slotId: placement.slotId, patch: { tint: sw.id } });
        });
        swatchRow.appendChild(btn);
      }
      swatchBlock.append(swatchTitle, swatchRow);

      // Scale (S/M/L) + Rotate 90°
      const transformRow = document.createElement('div');
      transformRow.className = 'inspector-transform-row';

      const scaleSeg = document.createElement('div');
      scaleSeg.className = 'scale-seg';
      for (const sz of /** @type {const} */ (['S', 'M', 'L'])) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'scale-btn';
        btn.textContent = sz;
        btn.classList.toggle('active', (placement.scale || 'M') === sz);
        btn.addEventListener('click', () => {
          onUpdateItem?.(item.id, {}, { roomId, slotId: placement.slotId, patch: { scale: sz } });
        });
        scaleSeg.appendChild(btn);
      }

      const rotateBtn = document.createElement('button');
      rotateBtn.type = 'button';
      rotateBtn.className = 'rotate-btn';
      rotateBtn.textContent = '↻ Rotate 90°';
      rotateBtn.addEventListener('click', () => {
        const nextRot = ((placement.rotation || 0) + Math.PI * 0.5) % (Math.PI * 2);
        onUpdateItem?.(
          item.id,
          {},
          { roomId, slotId: placement.slotId, patch: { rotation: nextRot } }
        );
      });

      transformRow.append(scaleSeg, rotateBtn);

      // Remove from slot button
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'inspector-remove-btn';
      removeBtn.textContent = 'Remove from slot (keep in inventory)';
      removeBtn.addEventListener('click', () => {
        onRemovePlacement?.(roomId, placement.slotId);
      });

      form.append(titleField, descField, linkRow, swatchBlock, transformRow, removeBtn);
      card.appendChild(form);
    }

    card.hidden = false;
    requestAnimationFrame(() => {
      card?.classList.add('is-open');
    });
  }

  function hide() {
    if (!card) return;
    openKey = null;
    card.classList.remove('is-open');
    card.hidden = true;
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    card?.remove();
    card = null;
  }

  return { mount, unmount, show, hide };
}
