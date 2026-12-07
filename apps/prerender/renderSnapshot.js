// @ts-check
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Captures real WebGL screenshots (overview + each room poster) via Playwright + SwiftShader
 * in CI / build environments where Playwright Chromium is installed.
 * @param {{
 *   baseUrl: string,
 *   snapshot: import('../../src/cloud/publishSanitizer.js').PublicHouseSnapshot,
 *   outDir: string,
 * }} opts
 */
export async function captureHousePosters({ baseUrl, snapshot, outDir }) {
  /** @type {any} */
  let playwrightMod;
  try {
    const pkgName = 'playwright';
    playwrightMod = await import(pkgName);
  } catch {
    return {
      ok: false,
      captured: 0,
      reason: 'Playwright is not installed locally; SVG posters generated as static fallback.',
    };
  }

  await fs.mkdir(outDir, { recursive: true });
  const browser = await playwrightMod.chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  const capturedFiles = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const cleanBase = baseUrl.replace(/\/+$/, '');

    // Capture House Overview
    await page.goto(`${cleanBase}/?user=${encodeURIComponent(snapshot.username)}#overview`, {
      waitUntil: 'networkidle',
    });
    await page.waitForTimeout(900);
    const ovPath = path.join(outDir, `${snapshot.username}-overview.png`);
    await page.screenshot({ path: ovPath });
    capturedFiles.push(ovPath);

    // Capture each room
    for (const room of snapshot.rooms) {
      await page.goto(
        `${cleanBase}/?user=${encodeURIComponent(snapshot.username)}#room/${encodeURIComponent(room.id)}`,
        { waitUntil: 'networkidle' }
      );
      await page.waitForTimeout(900);
      const roomPath = path.join(outDir, `${snapshot.username}-${room.id}.png`);
      await page.screenshot({ path: roomPath });
      capturedFiles.push(roomPath);
    }

    return { ok: true, captured: capturedFiles.length, files: capturedFiles };
  } finally {
    await browser.close();
  }
}
