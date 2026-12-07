// @ts-check
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Escapes HTML special characters safely for meta tags and SVG labels.
 * @param {string} val
 */
function escapeHtml(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds schema.org JSON-LD (`Person` + `CreativeWork`) for a published house snapshot.
 * Sample items are guaranteed excluded.
 * @param {import('../../src/cloud/publishSanitizer.js').PublicHouseSnapshot} snapshot
 * @param {string} [siteUrl]
 */
export function buildPersonJsonLd(snapshot, siteUrl = 'https://lobby.example') {
  const cleanBase = siteUrl.replace(/\/+$/, '');
  const houseUrl = `${cleanBase}/${encodeURIComponent(snapshot.username)}`;
  const customItems = Object.values(snapshot.items || {}).filter((it) => !it.sample);

  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: houseUrl,
    mainEntity: {
      '@type': 'Person',
      name: snapshot.displayName || snapshot.username,
      alternateName: `@${snapshot.username}`,
      description:
        snapshot.bio ||
        `Explore ${snapshot.displayName || snapshot.username}'s interactive 3D house.`,
      url: houseUrl,
    },
    hasPart: customItems.slice(0, 12).map((item) => ({
      '@type': 'CreativeWork',
      name: item.title,
      description: item.description || item.type,
      url: item.link?.url || houseUrl,
    })),
  };
}

/**
 * Renders a crisp OG / room-poster SVG card (Satori-style layout compatible with resvg/PNG conversion).
 * @param {import('../../src/cloud/publishSanitizer.js').PublicHouseSnapshot} snapshot
 * @param {{ id?: string, name?: string }} [room]
 */
export function buildPosterSvg(snapshot, room) {
  const title = escapeHtml(
    room?.name ? `${snapshot.displayName} · ${room.name}` : `${snapshot.displayName}'s Lobby House`
  );
  const sub = escapeHtml(
    snapshot.bio ||
      `${snapshot.rooms.length} explorable 3D rooms · ${Object.keys(snapshot.items || {}).length} showcase items`
  );
  const handle = escapeHtml(`/${snapshot.username}${room?.id ? `#room/${room.id}` : ''}`);
  const pills = snapshot.rooms
    .slice(0, 6)
    .map((r, idx) => {
      const x = 64 + idx * 176;
      return `<g transform="translate(${x}, 488)"><rect width="164" height="44" rx="22" fill="rgba(255,244,228,0.12)" stroke="rgba(243,181,98,0.48)"/><text x="82" y="28" text-anchor="middle" fill="#fff5e8" font-family="Segoe UI, sans-serif" font-size="16" font-weight="600">${escapeHtml(r.name)}</text></g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2c241d"/>
      <stop offset="55%" stop-color="#3c3329"/>
      <stop offset="100%" stop-color="#1e1915"/>
    </linearGradient>
    <radialGradient id="glow" cx="76%" cy="34%" r="48%">
      <stop offset="0%" stop-color="#f3b562" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#f3b562" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="28" y="28" width="1144" height="574" rx="28" fill="none" stroke="rgba(255,232,198,0.22)" stroke-width="2"/>
  <text x="64" y="102" fill="#f3b562" font-family="Segoe UI, sans-serif" font-size="22" font-weight="700">LOBBY · INTERACTIVE 3D HOUSE</text>
  <text x="64" y="198" fill="#fff8ed" font-family="Segoe UI, sans-serif" font-size="58" font-weight="800">${title}</text>
  <text x="64" y="262" fill="#e8dccb" font-family="Segoe UI, sans-serif" font-size="26">${sub}</text>
  <text x="64" y="346" fill="#ffd38c" font-family="monospace" font-size="24">${handle}</text>
  ${pills}
</svg>`;
}

/**
 * Generates static pre-built HTML for `site.com/<username>` with OpenGraph, JSON-LD,
 * and embedded snapshot JSON so visitors load instantly without reading Firestore.
 * @param {{
 *   snapshot: import('../../src/cloud/publishSanitizer.js').PublicHouseSnapshot,
 *   templateHtml: string,
 *   siteUrl?: string,
 * }} opts
 */
export function buildStaticHomeHtml({ snapshot, templateHtml, siteUrl = 'https://lobby.example' }) {
  const cleanBase = siteUrl.replace(/\/+$/, '');
  const houseUrl = `${cleanBase}/${encodeURIComponent(snapshot.username)}`;
  const ogImageUrl = `${cleanBase}/og/${encodeURIComponent(snapshot.username)}.svg`;
  const title = escapeHtml(`${snapshot.displayName || snapshot.username} — Lobby 3D House`);
  const desc = escapeHtml(
    snapshot.bio ||
      `Explore ${snapshot.displayName || snapshot.username}'s interactive ${snapshot.rooms.length}-room 3D house.`
  );
  const jsonLd = JSON.stringify(buildPersonJsonLd(snapshot, siteUrl)).replace(/</g, '\\u003c');
  const embeddedJson = JSON.stringify(snapshot).replace(/</g, '\\u003c');

  const seoHead = `
    <title>${title}</title>
    <link rel="canonical" href="${escapeHtml(houseUrl)}" />
    <meta name="description" content="${desc}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${desc}" />
    <meta property="og:url" content="${escapeHtml(houseUrl)}" />
    <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />
    <script type="application/ld+json">${jsonLd}</script>
    <script>window.__LOBBY_SNAPSHOT__=${embeddedJson};</script>
  </head>`;

  const withoutOldTitle = templateHtml.replace(/<title>[\s\S]*?<\/title>/i, '');
  return withoutOldTitle.replace(/<\/head>/i, seoHead);
}

/**
 * Generates an XML sitemap across published homes and their room deep links.
 * @param {import('../../src/cloud/publishSanitizer.js').PublicHouseSnapshot[]} snapshots
 * @param {string} [siteUrl]
 */
export function buildSitemapXml(snapshots, siteUrl = 'https://lobby.example') {
  const cleanBase = siteUrl.replace(/\/+$/, '');
  const urls = [];
  for (const snap of snapshots) {
    const base = `${cleanBase}/${encodeURIComponent(snap.username)}`;
    const lastmod = new Date(snap.publishedAt || Date.now()).toISOString().slice(0, 10);
    urls.push(`  <url><loc>${escapeHtml(base)}</loc><lastmod>${lastmod}</lastmod></url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/**
 * Writes static pre-built HTML, JSON snapshot, OG SVG, per-room SVG posters, and sitemap to disk.
 * @param {{
 *   snapshots: import('../../src/cloud/publishSanitizer.js').PublicHouseSnapshot[],
 *   templateHtml: string,
 *   outDir: string,
 *   siteUrl?: string,
 * }} opts
 */
export async function writePrerenderBundle({
  snapshots,
  templateHtml,
  outDir,
  siteUrl = 'https://lobby.example',
}) {
  await fs.mkdir(path.join(outDir, 'snapshots'), { recursive: true });
  await fs.mkdir(path.join(outDir, 'og'), { recursive: true });
  await fs.mkdir(path.join(outDir, 'posters'), { recursive: true });

  for (const snap of snapshots) {
    const userDir = path.join(outDir, snap.username);
    await fs.mkdir(userDir, { recursive: true });

    const html = buildStaticHomeHtml({ snapshot: snap, templateHtml, siteUrl });
    await fs.writeFile(path.join(userDir, 'index.html'), html, 'utf8');
    await fs.writeFile(
      path.join(outDir, 'snapshots', `${snap.username}.json`),
      JSON.stringify(snap, null, 2),
      'utf8'
    );
    await fs.writeFile(
      path.join(outDir, 'og', `${snap.username}.svg`),
      buildPosterSvg(snap),
      'utf8'
    );

    for (const room of snap.rooms) {
      await fs.writeFile(
        path.join(outDir, 'posters', `${snap.username}-${room.id}.svg`),
        buildPosterSvg(snap, room),
        'utf8'
      );
    }
  }

  await fs.writeFile(path.join(outDir, 'sitemap.xml'), buildSitemapXml(snapshots, siteUrl), 'utf8');
}
