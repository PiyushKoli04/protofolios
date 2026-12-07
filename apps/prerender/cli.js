// @ts-check
import fs from 'node:fs/promises';
import path from 'node:path';
import { writePrerenderBundle } from './buildSeo.js';

/**
 * CLI entrypoint generating static per-user HTML, JSON snapshots, OG SVG cards, and sitemap.xml.
 * Usage: node apps/prerender/cli.js [--input snapshot.json] [--out dist-homes] [--site https://lobby.example]
 * @param {string[]} argv
 */
export async function runPrerenderCli(argv = process.argv.slice(2)) {
  const getArg = (/** @type {string} */ flag) => {
    const idx = argv.indexOf(flag);
    return idx >= 0 && argv[idx + 1] ? argv[idx + 1] : null;
  };

  const outDir = path.resolve(process.cwd(), getArg('--out') || 'dist-homes');
  const siteUrl = getArg('--site') || 'https://lobby.example';
  const inputFile = getArg('--input');
  const templatePath = path.join(process.cwd(), 'dist', 'index.html');
  let templateHtml =
    '<!doctype html><html><head><title>Lobby</title></head><body><div id="app"></div></body></html>';

  try {
    templateHtml = await fs.readFile(templatePath, 'utf8');
  } catch {
    // Use minimal static shell fallback when dist/index.html is not yet built
  }

  /** @type {import('../../src/cloud/publishSanitizer.js').PublicHouseSnapshot[]} */
  const snapshots = [];

  if (inputFile) {
    const raw = await fs.readFile(path.resolve(process.cwd(), inputFile), 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) snapshots.push(...parsed);
    else snapshots.push(parsed);
  } else {
    const { HOUSE_PRESETS } = await import('../../src/house/housePresets.js');
    snapshots.push({
      version: 3,
      username: 'demo-house',
      displayName: 'Demo House Showcase',
      bio: 'Sample pre-rendered Lobby public house snapshot',
      publishedAt: Date.now(),
      mood: HOUSE_PRESETS[0].mood,
      lampsOn: true,
      rooms: HOUSE_PRESETS[0].rooms,
      items: {},
      placements: [],
    });
  }

  await writePrerenderBundle({
    snapshots,
    templateHtml,
    outDir,
    siteUrl,
  });

  return { outDir, count: snapshots.length };
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`) {
  runPrerenderCli().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
