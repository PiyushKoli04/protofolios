// @ts-check

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_STORAGE_BYTES = 100 * 1024 * 1024;
export const MAX_ITEMS_PER_HOUSE = 120;
export const MAX_ITEMS_PER_ROOM = 24;
export const MAX_IMAGE_DIM = 2048;
export const THUMB_IMAGE_DIM = 256;

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_IMAGE_EXT = /\.(png|jpe?g|webp)$/i;
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);
const ALLOWED_VIDEO_EXT = /\.(mp4|webm)$/i;
const ALLOWED_PDF_EXT = /\.pdf$/i;
const ALLOWED_GLB_EXT = /\.glb$/i;

/**
 * Verifies the 4-byte binary GLB magic header (`glTF` = 0x67, 0x6c, 0x54, 0x46).
 * @param {ArrayBuffer | Uint8Array} buffer
 * @returns {boolean}
 */
export function hasGlbMagicHeader(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x67 &&
    bytes[1] === 0x6c &&
    bytes[2] === 0x54 &&
    bytes[3] === 0x46
  );
}

/**
 * Detects normalized media category (`image`, `pdf`, `glb`, `video`, or `unsupported`).
 * @param {{ name?: string, type?: string }} file
 * @returns {'image' | 'pdf' | 'glb' | 'video' | 'unsupported'}
 */
export function detectMediaKind(file) {
  const mime = (file?.type || '').toLowerCase();
  const name = file?.name || '';
  if (ALLOWED_IMAGE_TYPES.has(mime) || (!mime && ALLOWED_IMAGE_EXT.test(name))) return 'image';
  if (
    mime === 'application/pdf' ||
    (!mime && ALLOWED_PDF_EXT.test(name)) ||
    ALLOWED_PDF_EXT.test(name)
  ) {
    return 'pdf';
  }
  if (
    mime === 'model/gltf-binary' ||
    ((!mime || mime === 'application/octet-stream') && ALLOWED_GLB_EXT.test(name))
  ) {
    return 'glb';
  }
  if (ALLOWED_VIDEO_TYPES.has(mime) || (!mime && ALLOWED_VIDEO_EXT.test(name))) return 'video';
  return 'unsupported';
}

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
 * Validates any uploaded creator media file (`PNG/JPEG/WebP`, `PDF`, `GLB`, `MP4/WebM`) cleanly.
 * @param {{ name: string, type: string, size: number }} file
 * @param {{
 *   ownershipConfirmed: boolean,
 *   existingItemCount?: number,
 *   existingBytes?: number,
 *   allowAllMedia?: boolean,
 * }} opts
 * @returns {{ ok: boolean, kind?: 'image' | 'pdf' | 'glb' | 'video', reason?: string }}
 */
export function validateMediaUpload(file, opts) {
  if (!opts.ownershipConfirmed) {
    return {
      ok: false,
      reason: 'Please confirm you own this artwork or have the right to display it.',
    };
  }
  if (!file) {
    return { ok: false, reason: 'No file selected.' };
  }
  const kind = detectMediaKind(file);
  if (kind === 'unsupported' || (!opts.allowAllMedia && kind !== 'image')) {
    return {
      ok: false,
      reason: opts.allowAllMedia
        ? `Unsupported file "${file.name}". Supported: PNG, JPEG, WebP, PDF, GLB, MP4, WebM.`
        : `Unsupported file "${file.name}". Please upload PNG, JPEG, or WebP images.`,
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
  return { ok: true, kind };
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
  const res = validateMediaUpload(file, { ...opts, allowAllMedia: false });
  return { ok: res.ok, reason: res.reason };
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
 * Reads a non-image File/Blob cleanly into a browser Data URL.
 * @param {any} file
 * @returns {Promise<string>}
 */
async function readFileAsDataUrl(file) {
  if (typeof FileReader === 'undefined' || !(file instanceof Blob)) {
    return `lobby-local://${encodeURIComponent(file?.name || 'asset')}`;
  }
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Unified multi-format upload pipeline supporting Images (`PNG/JPEG/WebP`), `PDF`, `GLB`, and `MP4/WebM`.
 * Emits `status: 'pending'` shimmer state before transitioning cleanly to `'ready'`.
 * @param {{
 *   file: File | { name: string, type: string, size: number, arrayBuffer?: () => Promise<ArrayBuffer> },
 *   itemType?: string,
 *   ownershipConfirmed: boolean,
 *   existingItemCount?: number,
 *   existingBytes?: number,
 *   processor?: (file: any) => Promise<{ url: string, thumbUrl?: string, width?: number, height?: number }>,
 *   onPending?: (pendingItem: import('../core/store.js').ShowcaseItem) => void,
 * }} opts
 * @returns {Promise<{ ok: true, item: import('../core/store.js').ShowcaseItem } | { ok: false, reason: string }>}
 */
export async function processMediaUpload(opts) {
  const check = validateMediaUpload(opts.file, {
    ownershipConfirmed: opts.ownershipConfirmed,
    existingItemCount: opts.existingItemCount,
    existingBytes: opts.existingBytes,
    allowAllMedia: true,
  });
  if (!check.ok || !check.kind) {
    return { ok: false, reason: check.reason || 'Upload rejected.' };
  }

  const kind = check.kind;
  if (kind === 'glb' && typeof opts.file.arrayBuffer === 'function') {
    const buf = await opts.file.arrayBuffer();
    if (!hasGlbMagicHeader(buf)) {
      return { ok: false, reason: `"${opts.file.name}" is not a valid binary .glb model.` };
    }
  }

  const defaultTypeByKind = {
    image: 'Frame',
    pdf: 'Resume',
    glb: 'Turntable',
    video: 'Screen',
  };
  const resolvedType = opts.itemType || defaultTypeByKind[kind];
  const baseName = (opts.file.name || 'Upload').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  /** @type {import('../core/store.js').ShowcaseItem} */
  const pendingItem = {
    id,
    type: resolvedType,
    title: baseName.slice(0, 48) || 'Uploaded Asset',
    description: `Uploaded ${kind.toUpperCase()} asset`,
    tags: ['Upload', kind.toUpperCase()],
    media: { kind },
    meta: { sizeBytes: opts.file.size },
    sample: false,
    status: 'pending',
  };

  opts.onPending?.(pendingItem);

  try {
    if (kind === 'image') {
      const runProcess = opts.processor || defaultClientImageProcessor;
      const processed = await runProcess(opts.file);
      return {
        ok: true,
        item: {
          ...pendingItem,
          media: {
            kind: 'image',
            url: processed.url,
            thumbUrl: processed.thumbUrl,
            width: processed.width,
            height: processed.height,
          },
          status: 'ready',
        },
      };
    }

    const url = opts.processor
      ? (await opts.processor(opts.file)).url
      : await readFileAsDataUrl(opts.file);
    return {
      ok: true,
      item: {
        ...pendingItem,
        media: { kind, url },
        status: 'ready',
      },
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Failed to process file upload.',
    };
  }
}

/**
 * Executes the client-side image upload pipeline (delegates cleanly to `processMediaUpload`).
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
  return processMediaUpload(opts);
}
