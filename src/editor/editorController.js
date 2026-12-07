// @ts-check
import { saveDraft } from '../core/draftStorage.js';
import {
  assignAdjacentDoors,
  findNextFreeGridPos,
  MAX_ROOMS_PER_HOUSE,
} from '../house/houseLayout.js';
import { buildShowcaseDataForHouse, instantiateHousePreset } from '../house/housePresets.js';
import { checkRoomQuota, processImageUpload } from '../showcase/inventory.js';
import { isSlotCompatible } from '../showcase/slotSystem.js';

const TEMPLATE_DISPLAY_NAMES = /** @type {Record<string, string>} */ ({
  lounge: 'Lounge',
  gamerDen: 'Gamer Den',
  artistStudio: 'Artist Studio',
  devDen: 'Developer Den',
  garage: 'Garage',
  certificateHall: 'Trophy Hall',
});

/**
 * Curated palette variants (3 per template) that recolor room finishes cleanly.
 * @type {Record<string, Array<{ id: string, label: string, palette: Record<string, number> }>>}
 */
export const ROOM_PALETTE_VARIANTS = {
  lounge: [
    { id: 'warm-oak', label: 'Warm Oak', palette: {} },
    {
      id: 'sage-mist',
      label: 'Sage Mist',
      palette: { wallColor: 0xe3eae3, slabColor: 0xd0dad0, ceramicA: 0x5c8468 },
    },
    {
      id: 'espresso',
      label: 'Espresso',
      palette: { wallColor: 0xdfd4c7, slabColor: 0x453b35, accentLed: 0xff9e54 },
    },
  ],
  gamerDen: [
    { id: 'neon-violet', label: 'Neon Violet', palette: {} },
    {
      id: 'cyber-teal',
      label: 'Cyber Teal',
      palette: { wallColor: 0x2c3b42, accentLed: 0x48e5d8, floorTint: 0xc8d8de },
    },
    {
      id: 'sunset-coral',
      label: 'Sunset Coral',
      palette: { wallColor: 0x4b3b44, accentLed: 0xff7a68, floorTint: 0xe8c4b0 },
    },
  ],
  artistStudio: [
    { id: 'gallery-cream', label: 'Gallery Cream', palette: {} },
    {
      id: 'warm-linen',
      label: 'Warm Linen',
      palette: { wallColor: 0xefe5d4, slabColor: 0x4a3d33, floorTint: 0xf0cfa8 },
    },
    {
      id: 'slate-loft',
      label: 'Slate Loft',
      palette: { wallColor: 0xd9dfe3, slabColor: 0x2e3338, accentLed: 0x8cb8e8 },
    },
  ],
  devDen: [
    { id: 'slate-walnut', label: 'Slate Walnut', palette: {} },
    {
      id: 'obsidian-mint',
      label: 'Obsidian Mint',
      palette: { wallColor: 0x1d2329, slabColor: 0x14181d, floorTint: 0xc2b29d },
    },
    {
      id: 'warm-nordic',
      label: 'Warm Nordic',
      palette: { wallColor: 0xded9d0, slabColor: 0x44403b, floorTint: 0xead4b3 },
    },
  ],
  garage: [
    { id: 'workshop-slate', label: 'Workshop Slate', palette: {} },
    {
      id: 'pit-crimson',
      label: 'Pit Crimson',
      palette: { wallColor: 0xc7c2ba, slabColor: 0x3b2220 },
    },
    {
      id: 'mint-bay',
      label: 'Mint Steel',
      palette: { wallColor: 0xcfdad6, slabColor: 0x263235 },
    },
  ],
  certificateHall: [
    { id: 'museum-ivory', label: 'Museum Ivory', palette: {} },
    {
      id: 'archive-sage',
      label: 'Archive Sage',
      palette: { wallColor: 0xe2eae2, slabColor: 0x2f3b32, floorTint: 0xdcc49d },
    },
    {
      id: 'obsidian-vault',
      label: 'Obsidian Vault',
      palette: { wallColor: 0x2a2c32, trimColor: 0x383a42, slabColor: 0x1b1c20 },
    },
  ],
};

/**
 * Coordinates all undoable editor actions, image uploads, slot placement, and debounced autosave.
 * @param {{
 *   store: ReturnType<import('../core/store.js').createStore>,
 *   defaultItems: Record<string, import('../core/store.js').ShowcaseItem>,
 *   defaultPlacements: import('../core/store.js').Placement[],
 *   storage?: Storage,
 *   onAutosaveState?: (status: 'saving' | 'saved' | 'error', detail?: string) => void,
 * }} opts
 */
export function createEditorController({
  store,
  defaultItems,
  defaultPlacements,
  storage,
  onAutosaveState,
}) {
  /** @type {ReturnType<typeof setTimeout> | null} */
  let saveTimer = null;

  function flushAutosave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const s = store.getState();
    const res = saveDraft(
      {
        rooms: s.rooms || [],
        items: s.items,
        placements: s.placements,
        mood: s.mood,
        lampsOn: s.lampsOn,
      },
      storage
    );
    onAutosaveState?.(res.ok ? 'saved' : 'error', res.reason);
    return res;
  }

  function scheduleAutosave() {
    onAutosaveState?.('saving');
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      flushAutosave();
    }, 100);
  }

  /**
   * Places an inventory item into a room slot, recording undo history and autosaving.
   * @param {import('../rooms/lounge/index.js').RoomInstance} room
   * @param {string} roomId
   * @param {string} slotId
   * @param {string} itemId
   */
  function placeItemInSlot(room, roomId, slotId, itemId) {
    const state = store.getState();
    const item = state.items[itemId];
    const slotDef = room.slotDefs[slotId];
    if (!item || !slotDef) {
      return { ok: false, reason: 'Invalid slot or item.' };
    }

    if (!isSlotCompatible(slotDef, item)) {
      return {
        ok: false,
        reason: `"${item.type}" does not fit in ${slotDef.label} (accepts: ${slotDef.allowedTypes.join(', ')}).`,
      };
    }

    const quota = checkRoomQuota(state.placements, roomId, slotId);
    if (!quota.ok) {
      return { ok: false, reason: quota.reason };
    }

    store.setState(
      (draft) => {
        // Remove any prior item in this slot or previous placement of same itemId in same room
        const filtered = draft.placements.filter(
          (p) => !(p.roomId === roomId && (p.slotId === slotId || p.itemId === itemId))
        );
        filtered.push({
          itemId,
          roomId,
          slotId,
          scale: 'M',
          rotation: 0,
        });
        return { placements: filtered, selectedItemId: null };
      },
      { recordHistory: true }
    );

    scheduleAutosave();
    return { ok: true };
  }

  /**
   * Removes an item from its slot (returns to inventory, never deletes item).
   * @param {string} roomId
   * @param {string} slotId
   */
  function removePlacement(roomId, slotId) {
    store.setState(
      (draft) => ({
        placements: draft.placements.filter((p) => !(p.roomId === roomId && p.slotId === slotId)),
        activeStationId: null,
      }),
      { recordHistory: true }
    );
    scheduleAutosave();
  }

  /**
   * Updates an item's metadata or its placement transforms (`scale`, `rotation`, `tint`).
   * @param {string} itemId
   * @param {Partial<import('../core/store.js').ShowcaseItem>} itemPatch
   * @param {{ roomId: string, slotId: string, patch: Partial<import('../core/store.js').Placement> }} [placementUpdate]
   */
  function updatePlacedItem(itemId, itemPatch, placementUpdate) {
    store.setState(
      (draft) => {
        const existing = draft.items[itemId];
        if (!existing) return {};
        const items = {
          ...draft.items,
          [itemId]: { ...existing, ...itemPatch },
        };
        let placements = draft.placements;
        if (placementUpdate) {
          placements = draft.placements.map((p) =>
            p.roomId === placementUpdate.roomId && p.slotId === placementUpdate.slotId
              ? { ...p, ...placementUpdate.patch }
              : p
          );
        }
        return { items, placements };
      },
      { recordHistory: true }
    );
    scheduleAutosave();
  }

  /**
   * Resets a single room back to its preset sample placements and items (undoable).
   * @param {string} roomId
   */
  function resetRoomToDefault(roomId) {
    store.setState(
      (draft) => {
        const restoredItems = { ...draft.items };
        let roomDefaultPlacements = defaultPlacements.filter((p) => p.roomId === roomId);
        /** @type {Record<string, import('../core/store.js').ShowcaseItem>} */
        let sourceItems = defaultItems;

        if (roomDefaultPlacements.length === 0) {
          const roomCfg = (draft.rooms || []).find((r) => r.id === roomId);
          if (roomCfg) {
            const tplFallback = buildShowcaseDataForHouse([roomCfg]);
            roomDefaultPlacements = tplFallback.placements;
            sourceItems = tplFallback.items;
          }
        }

        for (const p of roomDefaultPlacements) {
          if (sourceItems[p.itemId]) {
            restoredItems[p.itemId] = structuredClone(sourceItems[p.itemId]);
          }
        }
        const others = draft.placements.filter((p) => p.roomId !== roomId);
        return {
          items: restoredItems,
          placements: [...others, ...structuredClone(roomDefaultPlacements)],
          activeStationId: null,
        };
      },
      { recordHistory: true }
    );
    scheduleAutosave();
  }

  /**
   * Switches the house to one of the curated House Presets (undoable, preserves user uploads in inventory).
   * @param {string} presetId
   */
  function applyHousePreset(presetId) {
    const snap = instantiateHousePreset(presetId);
    store.setState(
      (draft) => {
        /** @type {Record<string, import('../core/store.js').ShowcaseItem>} */
        const preservedUploads = {};
        for (const [id, item] of Object.entries(draft.items)) {
          if (!item.sample) {
            preservedUploads[id] = item;
          }
        }
        return {
          rooms: snap.rooms,
          activeRoomId: snap.rooms[0]?.id || 'lounge',
          mood: snap.mood,
          items: { ...snap.items, ...preservedUploads },
          placements: snap.placements,
          activeStationId: null,
          selectedItemId: null,
        };
      },
      { recordHistory: true }
    );
    flushAutosave();
    return snap;
  }

  /**
   * Adds a new themed room to the house (up to `MAX_ROOMS_PER_HOUSE = 6`) on the next free grid cell (undoable).
   * @param {string} templateId
   * @returns {{ ok: true, room: import('../house/houseLayout.js').HouseRoomConfig } | { ok: false, reason: string }}
   */
  function addRoom(templateId) {
    const state = store.getState();
    const currentRooms = state.rooms || [];
    if (currentRooms.length >= MAX_ROOMS_PER_HOUSE) {
      return { ok: false, reason: `House limit reached (max ${MAX_ROOMS_PER_HOUSE} rooms).` };
    }
    const gridPos = findNextFreeGridPos(currentRooms);
    if (!gridPos) {
      return { ok: false, reason: 'No open grid coordinates available.' };
    }
    const existingIds = new Set(currentRooms.map((r) => r.id));
    const baseSlug = templateId.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    let newId = baseSlug;
    let counter = 2;
    while (existingIds.has(newId)) {
      newId = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const baseName = TEMPLATE_DISPLAY_NAMES[templateId] || 'Studio Room';
    const defaultVariant = ROOM_PALETTE_VARIANTS[templateId]?.[0]?.id;
    /** @type {import('../house/houseLayout.js').HouseRoomConfig} */
    const newRoom = {
      id: newId,
      templateId,
      name: existingIds.has(baseSlug) ? `${baseName} ${counter - 1}` : baseName,
      gridPos,
      paletteVariant: defaultVariant,
    };

    const nextRooms = assignAdjacentDoors([...currentRooms, newRoom]);
    const samplePack = buildShowcaseDataForHouse([newRoom]);

    store.setState(
      (draft) => {
        const nextItems = { ...draft.items };
        for (const [id, item] of Object.entries(samplePack.items)) {
          if (!nextItems[id]) {
            nextItems[id] = item;
          }
        }
        return {
          rooms: nextRooms,
          items: nextItems,
          placements: [...draft.placements, ...samplePack.placements],
        };
      },
      { recordHistory: true }
    );
    flushAutosave();
    return { ok: true, room: newRoom };
  }

  /**
   * Removes an existing room from the house while keeping at least 1 room active (undoable).
   * @param {string} roomId
   */
  function removeRoom(roomId) {
    const state = store.getState();
    const currentRooms = state.rooms || [];
    if (currentRooms.length <= 1) {
      return { ok: false, reason: 'Your house must have at least 1 room.' };
    }
    if (!currentRooms.some((r) => r.id === roomId)) {
      return { ok: false, reason: 'Room not found.' };
    }

    const nextRooms = assignAdjacentDoors(currentRooms.filter((r) => r.id !== roomId));
    store.setState(
      (draft) => ({
        rooms: nextRooms,
        activeRoomId: draft.activeRoomId === roomId ? nextRooms[0].id : draft.activeRoomId,
        placements: draft.placements.filter((p) => p.roomId !== roomId),
        activeStationId: null,
      }),
      { recordHistory: true }
    );
    flushAutosave();
    return { ok: true };
  }

  /**
   * Renames a room in the house layout (undoable).
   * @param {string} roomId
   * @param {string} name
   */
  function renameRoom(roomId, name) {
    const clean = name.trim().slice(0, 32);
    if (!clean) return;
    store.setState(
      (draft) => ({
        rooms: (draft.rooms || []).map((r) => (r.id === roomId ? { ...r, name: clean } : r)),
      }),
      { recordHistory: true }
    );
    scheduleAutosave();
  }

  /**
   * Sets a room's palette variant id (undoable).
   * @param {string} roomId
   * @param {string} paletteVariant
   */
  function setRoomPalette(roomId, paletteVariant) {
    store.setState(
      (draft) => ({
        rooms: (draft.rooms || []).map((r) => (r.id === roomId ? { ...r, paletteVariant } : r)),
      }),
      { recordHistory: true }
    );
    scheduleAutosave();
  }

  /**
   * Uploads one or more media files (`PNG/JPEG/WebP`, `PDF`, `GLB`, `MP4/WebM`) cleanly.
   * @param {Array<File | { name: string, type: string, size: number }>} files
   * @param {{
   *   itemType?: string,
   *   ownershipConfirmed: boolean,
   *   processor?: (file: any) => Promise<{ url: string, thumbUrl: string, width: number, height: number }>,
   * }} opts
   */
  async function uploadImages(files, opts) {
    /** @type {import('../core/store.js').ShowcaseItem[]} */
    const uploaded = [];
    /** @type {string[]} */
    const errors = [];

    for (const file of files) {
      const state = store.getState();
      const existingCount = Object.keys(state.items).length;
      const existingBytes = Object.values(state.items).reduce(
        (sum, it) => sum + (typeof it.meta?.sizeBytes === 'number' ? it.meta.sizeBytes : 0),
        0
      );

      const res = await processImageUpload({
        file,
        itemType: /** @type {any} */ (opts.itemType),
        ownershipConfirmed: opts.ownershipConfirmed,
        existingItemCount: existingCount,
        existingBytes,
        processor: opts.processor,
        onPending: (pendingItem) => {
          store.setState((draft) => ({
            items: { ...draft.items, [pendingItem.id]: pendingItem },
          }));
        },
      });

      if ('item' in res) {
        store.setState((draft) => ({
          items: { ...draft.items, [res.item.id]: res.item },
        }));
        uploaded.push(res.item);
      } else {
        errors.push(res.reason);
      }
    }

    if (uploaded.length > 0) {
      flushAutosave();
    }

    return { uploaded, errors };
  }

  function undo() {
    const ok = store.undo();
    if (ok) flushAutosave();
    return ok;
  }

  function redo() {
    const ok = store.redo();
    if (ok) flushAutosave();
    return ok;
  }

  function dispose() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
  }

  return {
    placeItemInSlot,
    removePlacement,
    updatePlacedItem,
    resetRoomToDefault,
    applyHousePreset,
    addRoom,
    removeRoom,
    renameRoom,
    setRoomPalette,
    uploadImages,
    undo,
    redo,
    flushAutosave,
    dispose,
  };
}
