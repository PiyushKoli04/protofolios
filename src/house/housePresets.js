// @ts-check
import artistStudioTemplate from '../rooms/artistStudio/index.js';
import certificateHallTemplate from '../rooms/certificateHall/index.js';
import devDenTemplate from '../rooms/devDen/index.js';
import gamerDenTemplate from '../rooms/gamerDen/index.js';
import garageTemplate from '../rooms/garage/index.js';
import { assignAdjacentDoors } from './houseLayout.js';

/**
 * @typedef {object} HousePresetSpec
 * @property {string} id
 * @property {string} name
 * @property {string} tagline
 * @property {import('../core/store.js').RoomMood} mood
 * @property {import('./houseLayout.js').HouseRoomConfig[]} rooms
 */

const LOUNGE_DEFAULT_ITEMS = /** @type {import('../core/store.js').ShowcaseItem[]} */ ([
  {
    id: 'sample-horizon-frame',
    type: 'Frame',
    title: 'Golden Horizon Study',
    description:
      'Sample framed artwork mounted in the Lounge gallery slot. Click Back or press Escape to return to the room view.',
    tags: ['Sample', 'Illustration', 'Warm Light'],
    media: { kind: 'none' },
    meta: { accent: '#e48d57' },
    sample: true,
    status: 'ready',
  },
]);

const LOUNGE_DEFAULT_PLACEMENTS = [{ slotId: 'wallMain', itemId: 'sample-horizon-frame' }];

/** @type {Record<string, { items: import('../core/store.js').ShowcaseItem[], placements: Array<{ slotId: string, itemId: string }> }>} */
const TEMPLATE_DEFAULTS = {
  lounge: {
    items: LOUNGE_DEFAULT_ITEMS,
    placements: LOUNGE_DEFAULT_PLACEMENTS,
  },
  gamerDen: {
    items: gamerDenTemplate.defaultSampleItems,
    placements: gamerDenTemplate.defaultPlacements,
  },
  artistStudio: {
    items: artistStudioTemplate.defaultSampleItems,
    placements: artistStudioTemplate.defaultPlacements,
  },
  devDen: {
    items: devDenTemplate.defaultSampleItems,
    placements: devDenTemplate.defaultPlacements,
  },
  garage: {
    items: garageTemplate.defaultSampleItems,
    placements: garageTemplate.defaultPlacements,
  },
  certificateHall: {
    items: certificateHallTemplate.defaultSampleItems,
    placements: certificateHallTemplate.defaultPlacements,
  },
};

/**
 * Curated 3 House Presets combining the 6 room templates cleanly (up to 6 rooms max).
 * @type {HousePresetSpec[]}
 */
export const HOUSE_PRESETS = [
  {
    id: 'creator-house',
    name: "Creator's House",
    tagline: 'Cozy Lounge, Neon Gamer Den, Painter Studio & Trophy Hall (4 rooms)',
    mood: 'golden',
    rooms: assignAdjacentDoors([
      {
        id: 'lounge',
        templateId: 'lounge',
        name: 'Lounge',
        gridPos: { col: 0, row: 0 },
        paletteVariant: 'warm-oak',
      },
      {
        id: 'gamer-den',
        templateId: 'gamerDen',
        name: 'Gamer Den',
        gridPos: { col: 1, row: 0 },
        paletteVariant: 'neon-violet',
      },
      {
        id: 'artist-studio',
        templateId: 'artistStudio',
        name: 'Artist Studio',
        gridPos: { col: 0, row: 1 },
        paletteVariant: 'gallery-cream',
      },
      {
        id: 'certificate-hall',
        templateId: 'certificateHall',
        name: 'Trophy Hall',
        gridPos: { col: 1, row: 1 },
        paletteVariant: 'museum-ivory',
      },
    ]),
  },
  {
    id: 'engineer-villa',
    name: "Engineer's Villa",
    tagline: 'Studio Lounge, Developer Den, Maker Garage & Trophy Hall (4 rooms)',
    mood: 'sunset',
    rooms: assignAdjacentDoors([
      {
        id: 'lounge',
        templateId: 'lounge',
        name: 'Lounge',
        gridPos: { col: 0, row: 0 },
        paletteVariant: 'espresso',
      },
      {
        id: 'dev-den',
        templateId: 'devDen',
        name: 'Developer Den',
        gridPos: { col: 1, row: 0 },
        paletteVariant: 'slate-walnut',
      },
      {
        id: 'garage',
        templateId: 'garage',
        name: 'Garage',
        gridPos: { col: 0, row: 1 },
        paletteVariant: 'workshop-slate',
      },
      {
        id: 'certificate-hall',
        templateId: 'certificateHall',
        name: 'Trophy Hall',
        gridPos: { col: 1, row: 1 },
        paletteVariant: 'museum-ivory',
      },
    ]),
  },
  {
    id: 'grand-estate',
    name: 'Grand Studio Estate',
    tagline: 'All 6 interactive rooms connected on one cutaway floor plan',
    mood: 'golden',
    rooms: assignAdjacentDoors([
      {
        id: 'lounge',
        templateId: 'lounge',
        name: 'Lounge',
        gridPos: { col: 0, row: 0 },
        paletteVariant: 'warm-oak',
      },
      {
        id: 'dev-den',
        templateId: 'devDen',
        name: 'Developer Den',
        gridPos: { col: 1, row: 0 },
        paletteVariant: 'slate-walnut',
      },
      {
        id: 'gamer-den',
        templateId: 'gamerDen',
        name: 'Gamer Den',
        gridPos: { col: 2, row: 0 },
        paletteVariant: 'neon-violet',
      },
      {
        id: 'artist-studio',
        templateId: 'artistStudio',
        name: 'Artist Studio',
        gridPos: { col: 0, row: 1 },
        paletteVariant: 'gallery-cream',
      },
      {
        id: 'certificate-hall',
        templateId: 'certificateHall',
        name: 'Trophy Hall',
        gridPos: { col: 1, row: 1 },
        paletteVariant: 'museum-ivory',
      },
      {
        id: 'garage',
        templateId: 'garage',
        name: 'Garage',
        gridPos: { col: 2, row: 1 },
        paletteVariant: 'workshop-slate',
      },
    ]),
  },
];

/**
 * Collects all sample showcase items across all 6 templates and generates placements for `rooms`.
 * @param {import('./houseLayout.js').HouseRoomConfig[]} rooms
 */
export function buildShowcaseDataForHouse(rooms) {
  /** @type {Record<string, import('../core/store.js').ShowcaseItem>} */
  const items = {};
  for (const tplData of Object.values(TEMPLATE_DEFAULTS)) {
    for (const item of tplData.items) {
      items[item.id] = structuredClone(item);
    }
  }

  /** @type {import('../core/store.js').Placement[]} */
  const placements = [];
  for (const room of rooms) {
    const tplData = TEMPLATE_DEFAULTS[room.templateId];
    if (!tplData) continue;
    for (const p of tplData.placements) {
      placements.push({
        roomId: room.id,
        slotId: p.slotId,
        itemId: p.itemId,
        scale: 'M',
      });
    }
  }

  return { items, placements };
}

/**
 * Returns a fresh snapshot for a named House Preset id (defaulting to Creator's House).
 * @param {string} presetId
 */
export function instantiateHousePreset(presetId) {
  const preset = HOUSE_PRESETS.find((p) => p.id === presetId) || HOUSE_PRESETS[0];
  const rooms = assignAdjacentDoors(structuredClone(preset.rooms));
  const showcase = buildShowcaseDataForHouse(rooms);
  return {
    preset,
    rooms,
    mood: preset.mood,
    items: showcase.items,
    placements: showcase.placements,
  };
}
