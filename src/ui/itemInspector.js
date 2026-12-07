// @ts-check

/**
 * Inspector card / mobile bottom sheet displayed when zooming to a ShowcaseItem.
 * @param {{ onClose: () => void }} opts
 */
export function createItemInspector({ onClose }) {
  /** @type {HTMLElement | null} */
  let card = null;
  /** @type {Array<() => void>} */
  const cleanups = [];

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
   */
  function show(item, slotLabel) {
    if (!card) return;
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

    const title = document.createElement('h2');
    title.className = 'inspector-title';
    title.textContent = item.title;

    const slotMeta = document.createElement('p');
    slotMeta.className = 'inspector-slot';
    slotMeta.textContent = slotLabel;

    card.append(header, title, slotMeta);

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

    if (item.link?.url) {
      const linkBtn = document.createElement('a');
      linkBtn.className = 'inspector-link-btn';
      linkBtn.href = item.link.url;
      linkBtn.target = '_blank';
      linkBtn.rel = 'noopener noreferrer';
      linkBtn.textContent = `${item.link.label || 'Open Link'} →`;
      card.appendChild(linkBtn);
    }

    card.hidden = false;
    requestAnimationFrame(() => {
      card?.classList.add('is-open');
    });
  }

  function hide() {
    if (!card) return;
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
