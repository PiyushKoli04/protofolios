// @ts-check
import loungeTemplate from '../lounge/index.js';

export const meta = {
  id: 'placeholder',
  name: 'Cool Studio',
  description: 'Recolored cool-toned Lounge template used to test multi-room navigation and doors',
  cameraPresets: loungeTemplate.meta.cameraPresets,
};

export const slots = loungeTemplate.slots;
export const moods = loungeTemplate.moods;

const COOL_PALETTE = {
  wallColor: 0xe2eaec,
  trimColor: 0xf1f6f7,
  slabColor: 0xcad6d8,
  floorTint: 0xdce6e8,
  woodTint: 0xc6d0d4,
  rugTint: 0xd6e4e7,
  accentLed: 0x5ed4c8,
  ceramicA: 0x568d94,
  ceramicB: 0x5b7699,
};

/**
 * Builds a cool-toned variant of the Lounge with a connecting left-wall hallway doorway.
 * @param {Parameters<typeof loungeTemplate.build>[0]} [ctx]
 */
export function build(ctx = {}) {
  return loungeTemplate.build({
    ...ctx,
    roomId: ctx.roomId || 'placeholder',
    palette: { ...COOL_PALETTE, ...ctx.palette },
    hasLeftNiche: ctx.hasLeftNiche ?? false,
    hasDoorOnLeft: ctx.hasDoorOnLeft ?? true,
    hasBrickPillar: true,
  });
}

export default {
  meta,
  slots,
  moods,
  build,
};
