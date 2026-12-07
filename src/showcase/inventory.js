// @ts-check

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_STORAGE_BYTES = 100 * 1024 * 1024;
export const MAX_ITEMS_PER_HOUSE = 120;
export const MAX_ITEMS_PER_ROOM = 24;
export const MAX_IMAGE_DIM = 2048;
export const THUMB_IMAGE_DIM = 256;

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_IMAGE_EXT = /\.(png|jpe?g|webp)$/i;

/**
 * Validates a ShowcaseItem object shape cleanly (lightweight client validator matching v3 schema).
 * @param {any} item
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateShowcaseItem(item) {
  /** @type {string[]} */
  const errors = [];
  if (!item || typeof item !== 'object') {
    return { ok: false, errors: ['Item must be an object.'] };
  }
  if (typeof item.id !== 'string' || !item.id.trim()) errors.push('Missing item id.');
  if (typeof item.type !== 'string' || !item.type.trim()) errors.push('Missing item type.');
  if (typeof item.title !== 'string' || !item.title.trim()) errors.push('Title is required.');
  if (!Array.isArray(item.tags)) errors.push('Tags must be an array.');
  if (!item.media || typeof item.media.kind !== 'string') errors.push('Missing media kind.');
  if (typeof item.sample !== 'boolean') errors.push('Sample flag must be boolean.');
  if (!['pending', 'ready', 'rejected'].includes(item.status)) {
    errors.push('Invalid status.');
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Validates an uploaded image file before processing.
 * @param {{ name: string, type: string, size: number }} file
 * @param {{
 *   ownershipConfirmed: boolean,
 *   existingItemCount?: number,
 *   existingBytes?: number,
 * }} opts
 * @returns {{ ok: boolean, reason?: string }}
 */
export function validateImageUpload(file, opts) {
  if (!opts.ownershipConfirmed) {
    return {
      ok: false,
      reason: 'Please confirm you own this artwork or have the right to display it.',
    };
  }
  if (!file) {
    return { ok: false, reason: 'No file selected.' };
  }
  const hasValidMime = ALLOWED_IMAGE_TYPES.has((file.type || '').toLowerCase());
  const hasValidExt = ALLOWED_IMAGE_EXT.test(file.name || '');
  if (!hasValidMime && (!file.type ? !hasValidExt : true)) {
    return {
      ok: false,
      reason: `Unsupported file "${file.name}". Please upload PNG, JPEG, or WebP images.`,
    };
  }
  if (file.size <= 0) {
    return { ok: false, reason: `File "${file.name}" is empty.` };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      reason: `"${file.name}" exceeds the 15 MB per-file limit.`,
    };
  }
  if ((opts.existingItemCount || 0) >= MAX_ITEMS_PER_HOUSE) {
    return { ok: false, reason: `House quota reached (max ${MAX_ITEMS_PER_HOUSE} items).` };
  }
  if ((opts.existingBytes || 0) + file.size > MAX_STORAGE_BYTES) {
    return { ok: false, reason: 'House storage quota reached (100 MB max).' };
  }
  return { ok: true };
}

/**
 * Checks whether placing one more item into `roomId` respects the 24-items-per-room limit.
 * @param {import('../core/store.js').Placement[]} placements
 * @param {string} roomId
 * @param {string} slotId
 */
export function checkRoomQuota(placements, roomId, slotId) {
  const alreadyOccupiesSlot = placements.some((p) => p.roomId === roomId && p.slotId === slotId);
  if (alreadyOccupiesSlot) return { ok: true };
  const roomCount = placements.filter((p) => p.roomId === roomId).length;
  if (roomCount >= MAX_ITEMS_PER_ROOM) {
    return { ok: false, reason: `Room quota reached (max ${MAX_ITEMS_PER_ROOM} placed items).` };
  }
  return { ok: true };
}

/**
 * Strips EXIF and resizes an uploaded image via an offscreen HTMLCanvasElement.
 * Falls back cleanly in non-DOM test environments if a custom `processor` is supplied.
 * @param {Blob} file
 * @returns {Promise<{ url: string, thumbUrl: string, width: number, height: number }>}
 */
export async function defaultClientImageProcessor(file) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return { url: dataUrl, thumbUrl: dataUrl, width: 512, height: 512 };
  }

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Image file is corrupted or unreadable.'));
    el.src = dataUrl;
  });

  /** @param {number} maxDim */
  const encodeResized = (maxDim) => {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 512) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 512) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, w, h);
    }
    let encoded = '';
    try {
      encoded = canvas.toDataURL('image/webp', 0.88);
    } catch {
      encoded = canvas.toDataURL('image/jpeg', 0.88);
    }
    if (!encoded.startsWith('data:image/')) {
      encoded = canvas.toDataURL('image/png');
    }
    return { encoded, w, h };
  };

  const full = encodeResized(MAX_IMAGE_DIM);
  const thumb = encodeResized(THUMB_IMAGE_DIM);
  return {
    url: full.encoded,
    thumbUrl: thumb.encoded,
    width: full.w,
    height: full.h,
  };
}

/**
 * Executes the client-side upload pipeline:
 * 1. Validates file & ownership.
 * 2. Emits an immediate `pending` ShowcaseItem with shimmer preview.
 * 3. Processes image (EXIF strip, max 2048px, 256px thumb) and returns `ready` item.
 * @param {{
 *   file: File | { name: string, type: string, size: number },
 *   itemType?: 'Frame' | 'Canvas' | 'Screen' | 'Certificate',
 *   ownershipConfirmed: boolean,
 *   existingItemCount?: number,
 *   existingBytes?: number,
 *   processor?: (file: any) => Promise<{ url: string, thumbUrl: string, width: number, height: number }>,
 *   onPending?: (pendingItem: import('../core/store.js').ShowcaseItem) => void,
 * }} opts
 * @returns {Promise<{ ok: true, item: import('../core/store.js').ShowcaseItem } | { ok: false, reason: string }>}
 */
export async function processImageUpload(opts) {
  const check = validateImageUpload(opts.file, {
    ownershipConfirmed: opts.ownershipConfirmed,
    existingItemCount: opts.existingItemCount,
    existingBytes: opts.existingBytes,
  });
  if (!check.ok) {
    return { ok: false, reason: check.reason || 'Upload rejected.' };
  }

  const baseName = (opts.file.name || 'Artwork').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  /** @type {import('../core/store.js').ShowcaseItem} */
  const pendingItem = {
    id,
    type: opts.itemType || 'Frame',
    title: baseName.slice(0, 48) || 'Uploaded Artwork',
    description: 'Uploaded artwork',
    tags: ['Upload'],
    media: { kind: 'image' },
    meta: { sizeBytes: opts.file.size },
    sample: false,
    status: 'pending',
  };

  opts.onPending?.(pendingItem);

  try {
    const runProcess = opts.processor || defaultClientImageProcessor;
    const processed = await runProcess(opts.file);
    /** @type {import('../core/store.js').ShowcaseItem} */
    const readyItem = {
      ...pendingItem,
      media: {
        kind: 'image',
        url: processed.url,
        thumbUrl: processed.thumbUrl,
        width: processed.width,
        height: processed.height,
      },
      status: 'ready',
    };
    return { ok: true, item: readyItem };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Failed to process image upload.',
    };
  }
}
