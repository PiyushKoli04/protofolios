// @ts-check
import * as THREE from 'three';

/**
 * Deterministic PRNG for procedural textures.
 * @param {number} [seed]
 * @returns {() => number}
 */
function createRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates paired color, bump, and roughness maps for honey-oak wood planks.
 */
export function createWoodFloorTextures() {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  const rng = createRng(1087);
  const rows = 8;
  const plankH = size / rows;

  const tones = [
    [194, 140, 86],
    [182, 128, 76],
    [203, 150, 94],
    [172, 119, 70],
    [188, 134, 81],
  ];

  for (let row = 0; row < rows; row++) {
    const y = row * plankH;
    const cols = 3;
    const offset = (row % 2 === 0 ? 0.15 : 0.55) * (size / cols);

    for (let col = -1; col <= cols; col++) {
      const plankW = size / cols;
      const x = col * plankW + offset;
      const tone = tones[Math.floor(rng() * tones.length)];
      const jitter = (rng() - 0.5) * 14;
      const r = Math.min(255, Math.max(0, tone[0] + jitter));
      const g = Math.min(255, Math.max(0, tone[1] + jitter * 0.8));
      const b = Math.min(255, Math.max(0, tone[2] + jitter * 0.6));

      cCtx.fillStyle = `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
      cCtx.fillRect(x, y, plankW, plankH);

      bCtx.fillStyle = 'rgb(185, 185, 185)';
      bCtx.fillRect(x, y, plankW, plankH);

      const roughVal = 120 + Math.floor(rng() * 35);
      rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rCtx.fillRect(x, y, plankW, plankH);

      // Fine longitudinal wood grain lines
      for (let i = 0; i < 42; i++) {
        const gy = y + rng() * plankH;
        const alpha = 0.04 + rng() * 0.09;
        const dark = rng() > 0.35;
        cCtx.strokeStyle = dark
          ? `rgba(110, 65, 28, ${alpha})`
          : `rgba(235, 190, 130, ${alpha * 0.8})`;
        cCtx.lineWidth = 0.8 + rng() * 1.8;
        cCtx.beginPath();
        cCtx.moveTo(x, gy);
        const midY = gy + (rng() - 0.5) * 6;
        cCtx.quadraticCurveTo(x + plankW * 0.5, midY, x + plankW, gy + (rng() - 0.5) * 4);
        cCtx.stroke();

        bCtx.strokeStyle = `rgba(130, 130, 130, ${alpha * 1.5})`;
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(x, gy);
        bCtx.lineTo(x + plankW, gy);
        bCtx.stroke();
      }

      // Plank seams (vertical + horizontal)
      cCtx.strokeStyle = 'rgba(84, 48, 22, 0.55)';
      cCtx.lineWidth = 2.5;
      cCtx.strokeRect(x, y, plankW, plankH);

      bCtx.strokeStyle = 'rgb(40, 40, 40)';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(x, y, plankW, plankH);

      rCtx.strokeStyle = 'rgb(215, 215, 215)';
      rCtx.lineWidth = 3;
      rCtx.strokeRect(x, y, plankW, plankH);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 2.2);
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.2, 2.2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.2, 2.2);

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates warm walnut / oak wood grain texture for shelves and bookcases.
 */
export function createWalnutWoodTexture(baseRgb = [132, 86, 54], seed = 202) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed);

  ctx.fillStyle = `rgb(${baseRgb[0]}, ${baseRgb[1]}, ${baseRgb[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const y = rng() * size;
    const dark = rng() > 0.3;
    const alpha = 0.04 + rng() * 0.1;
    ctx.strokeStyle = dark ? `rgba(48, 26, 12, ${alpha})` : `rgba(198, 146, 102, ${alpha * 0.7})`;
    ctx.lineWidth = 1 + rng() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.33,
      y + (rng() - 0.5) * 14,
      size * 0.66,
      y + (rng() - 0.5) * 14,
      size,
      y + (rng() - 0.5) * 8
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates vertical fluted wood panel texture for the left cabinet doors.
 */
export function createFlutedWoodTexture() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  const flutes = 24;
  const step = size / flutes;

  for (let i = 0; i < flutes; i++) {
    const x = i * step;
    const grad = cCtx.createLinearGradient(x, 0, x + step, 0);
    grad.addColorStop(0, '#5a3822');
    grad.addColorStop(0.25, '#8f5f3c');
    grad.addColorStop(0.55, '#9d6a45');
    grad.addColorStop(0.85, '#6a4329');
    grad.addColorStop(1, '#4c2d19');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, step, size);

    const bGrad = bCtx.createLinearGradient(x, 0, x + step, 0);
    bGrad.addColorStop(0, 'rgb(45,45,45)');
    bGrad.addColorStop(0.5, 'rgb(230,230,230)');
    bGrad.addColorStop(1, 'rgb(45,45,45)');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, step, size);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  return { map, bumpMap };
}

/**
 * Generates dark terracotta brick + light mortar textures for the corner pillar.
 */
export function createBrickTextures() {
  const w = 512;
  const h = 1024;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = w;
  colorCanvas.height = bumpCanvas.height = h;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rng = createRng(771);

  // Warm sand mortar background
  cCtx.fillStyle = '#c5aa92';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = 'rgb(60, 60, 60)';
  bCtx.fillRect(0, 0, w, h);

  const rows = 20;
  const cols = 3;
  const mortar = 7;
  const rowH = h / rows;
  const colW = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset + mortar * 0.5;
      const by = r * rowH + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;

      const shade = (rng() - 0.5) * 18;
      const rr = Math.min(255, Math.max(0, 108 + shade));
      const gg = Math.min(255, Math.max(0, 54 + shade * 0.55));
      const bb = Math.min(255, Math.max(0, 38 + shade * 0.4));

      cCtx.fillStyle = `rgb(${rr | 0}, ${gg | 0}, ${bb | 0})`;
      cCtx.fillRect(bx, by, bw, bh);

      // Subtle brick surface mottling
      for (let s = 0; s < 14; s++) {
        cCtx.fillStyle = rng() > 0.5 ? 'rgba(42, 18, 12, 0.14)' : 'rgba(165, 96, 68, 0.12)';
        cCtx.fillRect(bx + rng() * (bw - 10), by + rng() * (bh - 6), 6 + rng() * 16, 3 + rng() * 8);
      }

      // Highlight top lip on bump
      bCtx.fillStyle = 'rgb(205, 205, 205)';
      bCtx.fillRect(bx, by, bw, bh);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Generates soft woven oatmeal rug texture and bump map.
 */
export function createRugTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rng = createRng(993);

  cCtx.fillStyle = '#ddd3c4';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(140, 140, 140)';
  bCtx.fillRect(0, 0, size, size);

  // Subtle woven threads
  for (let y = 0; y < size; y += 3) {
    const shade = 212 + Math.floor((rng() - 0.5) * 16);
    cCtx.fillStyle = `rgba(${shade}, ${shade - 8}, ${shade - 22}, 0.35)`;
    cCtx.fillRect(0, y, size, 1.5);

    const bShade = 120 + Math.floor(rng() * 55);
    bCtx.fillStyle = `rgb(${bShade}, ${bShade}, ${bShade})`;
    bCtx.fillRect(0, y, size, 1.5);
  }

  for (let x = 0; x < size; x += 4) {
    cCtx.fillStyle = 'rgba(182, 168, 150, 0.22)';
    cCtx.fillRect(x, 0, 1.5, size);
  }

  // Subtle stitched hem border
  cCtx.strokeStyle = 'rgba(192, 178, 158, 0.7)';
  cCtx.lineWidth = 10;
  cCtx.strokeRect(8, 8, size - 16, size - 16);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  return { map, bumpMap };
}

/**
 * Generates crisp breathable fabric weave for the ergonomic mesh chair.
 */
export function createMeshFabricTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#cfc9c0';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#a8a298';
  for (let y = 0; y < size; y += 4) {
    for (let x = y % 8 === 0 ? 0 : 2; x < size; x += 4) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

/**
 * Creates a dynamic CanvasTexture for the curved ultrawide monitor.
 * Includes sunset mountains, cozy widgets, live time, calendar, and weather.
 */
export function createMonitorDisplayTexture() {
  const w = 1280;
  const h = 540;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  let themeIndex = 0;

  function draw(customTimeText) {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    const timeStr = customTimeText || `${hours}:${mins}`;

    // 1. Sunset sky / theme wallpaper
    const sky = ctx.createLinearGradient(0, 0, w, h);
    if (themeIndex === 0) {
      // Reference image sunset purple-gold-peach sky
      sky.addColorStop(0, '#4f467a');
      sky.addColorStop(0.38, '#8a5d84');
      sky.addColorStop(0.68, '#df8f6b');
      sky.addColorStop(1, '#f8c57c');
    } else {
      // Cozy midnight lofi twilight
      sky.addColorStop(0, '#181c36');
      sky.addColorStop(0.45, '#3b2e58');
      sky.addColorStop(0.78, '#7c4566');
      sky.addColorStop(1, '#d38068');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm setting sun glow
    const sunGrad = ctx.createRadialGradient(w * 0.42, h * 0.58, 12, w * 0.42, h * 0.58, 320);
    sunGrad.addColorStop(0, 'rgba(255, 240, 198, 0.92)');
    sunGrad.addColorStop(0.25, 'rgba(255, 195, 125, 0.55)');
    sunGrad.addColorStop(1, 'rgba(255, 160, 100, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // Distant mountain range silhouette 1
    ctx.fillStyle = themeIndex === 0 ? '#74557a' : '#2d2647';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.lineTo(w * 0.14, h * 0.48);
    ctx.lineTo(w * 0.28, h * 0.62);
    ctx.lineTo(w * 0.48, h * 0.44);
    ctx.lineTo(w * 0.68, h * 0.63);
    ctx.lineTo(w * 0.86, h * 0.49);
    ctx.lineTo(w, h * 0.6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Closer mountain range silhouette 2
    ctx.fillStyle = themeIndex === 0 ? '#4e3758' : '#1b1730';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.lineTo(w * 0.22, h * 0.62);
    ctx.lineTo(w * 0.36, h * 0.72);
    ctx.lineTo(w * 0.6, h * 0.57);
    ctx.lineTo(w * 0.82, h * 0.74);
    ctx.lineTo(w, h * 0.66);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Lake reflection band
    const lake = ctx.createLinearGradient(0, h * 0.76, 0, h);
    lake.addColorStop(0, '#f4b57e');
    lake.addColorStop(0.5, '#9d6b80');
    lake.addColorStop(1, '#392c4d');
    ctx.fillStyle = lake;
    ctx.fillRect(0, h * 0.77, w, h * 0.23);

    // Glassy Desktop Widgets (Right-center cluster like reference)
    const drawCard = (x, y, cw, ch, alpha = 0.26) => {
      ctx.save();
      ctx.fillStyle = `rgba(38, 34, 58, ${alpha})`;
      ctx.strokeStyle = 'rgba(255, 240, 224, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, cw, ch, 18);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // Main Clock Widget
    drawCard(580, 56, 255, 118, 0.32);
    ctx.fillStyle = '#fff8ee';
    ctx.font = '700 60px "Segoe UI", sans-serif';
    ctx.fillText(timeStr, 608, 126);
    ctx.fillStyle = 'rgba(255, 244, 228, 0.78)';
    ctx.font = '500 18px "Segoe UI", sans-serif';
    ctx.fillText('Cozy Focus Session', 610, 155);

    // Weather Widget
    drawCard(855, 56, 210, 118, 0.3);
    ctx.fillStyle = '#ffd582';
    ctx.beginPath();
    ctx.arc(902, 102, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8ee';
    ctx.font = '600 32px "Segoe UI", sans-serif';
    ctx.fillText('21°C', 940, 112);
    ctx.font = '500 16px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255, 244, 228, 0.78)';
    ctx.fillText('Golden Hour', 882, 150);

    // Calendar Widget
    drawCard(580, 192, 255, 210, 0.34);
    ctx.fillStyle = '#fff5e8';
    ctx.font = '600 19px "Segoe UI", sans-serif';
    ctx.fillText('December', 604, 226);
    ctx.font = '500 15px "Segoe UI", sans-serif';
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = 'rgba(255, 238, 220, 0.6)';
      ctx.fillText(days[i], 605 + i * 31, 256);
    }
    let d = 1;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 7; c++) {
        if (d > 28) break;
        const dx = 602 + c * 31;
        const dy = 285 + r * 28;
        if (d === 7) {
          ctx.fillStyle = '#f3b562';
          ctx.beginPath();
          ctx.arc(dx + 7, dy - 5, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#2b2028';
        } else {
          ctx.fillStyle = 'rgba(255, 246, 236, 0.85)';
        }
        ctx.fillText(String(d), dx, dy);
        d++;
      }
    }

    // Notes / Music Widget
    drawCard(855, 192, 210, 210, 0.3);
    ctx.fillStyle = '#fff6ea';
    ctx.font = '600 19px "Segoe UI", sans-serif';
    ctx.fillText('Lo-Fi Study', 880, 226);
    ctx.fillStyle = 'rgba(255, 244, 232, 0.75)';
    ctx.font = '400 15px "Segoe UI", sans-serif';
    ctx.fillText('• Warm Tea Ready', 880, 264);
    ctx.fillText('• Sketch Portfolio', 880, 294);
    ctx.fillText('• Evening Sunbeams', 880, 324);

    // Bottom Dock Bar
    drawCard(410, 468, 460, 48, 0.38);
    const dockColors = [
      '#f6b467',
      '#89c4f4',
      '#a7e3a1',
      '#f398b2',
      '#d7b2f8',
      '#ffdf8c',
      '#98e2d8',
    ];
    for (let i = 0; i < dockColors.length; i++) {
      ctx.fillStyle = dockColors[i];
      ctx.beginPath();
      ctx.roundRect(442 + i * 58, 478, 28, 28, 7);
      ctx.fill();
    }

    texture.needsUpdate = true;
  }

  draw();

  return {
    texture,
    refresh: () => draw(),
    toggleTheme: () => {
      themeIndex = (themeIndex + 1) % 2;
      draw();
    },
  };
}

/**
 * Generates a miniature retro desk clock face texture.
 */
export function createMiniClockTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1d1c22';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#ffe5b8';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('10:24', 24, 72);

  ctx.fillStyle = '#f3a452';
  ctx.font = '18px monospace';
  ctx.fillText('COZY · 21°C', 24, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates cute cube character speaker/bot face texture for the low bookcase.
 */
export function createCubeBotFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#eae2d6';
  ctx.fillRect(0, 0, 256, 256);

  // Inner dark screen
  ctx.fillStyle = '#252126';
  ctx.beginPath();
  ctx.roundRect(26, 40, 204, 152, 24);
  ctx.fill();

  // Cute X and O eyes + smile
  ctx.strokeStyle = '#ffcb80';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  // Left X eye
  ctx.beginPath();
  ctx.moveTo(64, 90);
  ctx.lineTo(92, 118);
  ctx.moveTo(92, 90);
  ctx.lineTo(64, 118);
  ctx.stroke();

  // Right O eye
  ctx.beginPath();
  ctx.arc(176, 104, 15, 0, Math.PI * 2);
  ctx.stroke();

  // Smile
  ctx.beginPath();
  ctx.arc(128, 134, 22, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial gradient texture used for studio ground contact shadow & dust particles.
 */
export function createRadialGlowTexture(
  innerColor = 'rgba(255, 226, 178, 1)',
  outerColor = 'rgba(255, 226, 178, 0)'
) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an updatable radial studio backdrop texture for scene.background.
 */
export function createStudioBackdropTexture() {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  function updateColors(topColor, midColor, botColor) {
    const grad = ctx.createRadialGradient(w * 0.62, h * 0.34, 16, w * 0.56, h * 0.44, w * 0.78);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, botColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    tex.needsUpdate = true;
  }

  return { texture: tex, updateColors };
}

/**
 * Generates a soft vertical-gradient glow texture for LED wall-wash halos.
 */
export function createLinearWashTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Vertical soft glow peaked at center, fading smoothly top/bottom
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, 'rgba(255, 194, 118, 0)');
  vGrad.addColorStop(0.32, 'rgba(255, 194, 118, 0.25)');
  vGrad.addColorStop(0.5, 'rgba(255, 212, 146, 0.72)');
  vGrad.addColorStop(0.68, 'rgba(255, 194, 118, 0.25)');
  vGrad.addColorStop(1, 'rgba(255, 194, 118, 0)');

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft horizontal edge fade so ends feather naturally
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.12, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.88, 'rgba(255,255,255,1)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an original procedural abstract artwork CanvasTexture for Frame slots.
 * @param {string} [title]
 * @param {number} [seed]
 * @param {string} [accentHex]
 */
export function createFrameArtworkTexture(
  title = 'Golden Horizon',
  seed = 101,
  accentHex = '#e48d57'
) {
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed);

  // Cream warm archival paper mat
  ctx.fillStyle = '#f6efe3';
  ctx.fillRect(0, 0, w, h);

  // Inner artwork window
  const pad = 42;
  const aw = w - pad * 2;
  const ah = h - pad * 2 - 32;
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, aw, ah);
  ctx.clip();

  // Warm sunset / painterly gradient
  const sky = ctx.createLinearGradient(pad, pad, pad, pad + ah);
  sky.addColorStop(0, '#f3d8b8');
  sky.addColorStop(0.55, accentHex);
  sky.addColorStop(1, '#4c465d');
  ctx.fillStyle = sky;
  ctx.fillRect(pad, pad, aw, ah);

  // Stylized warm sun circle
  ctx.fillStyle = 'rgba(255, 244, 212, 0.9)';
  ctx.beginPath();
  ctx.arc(pad + aw * (0.35 + rng() * 0.3), pad + ah * 0.36, 62, 0, Math.PI * 2);
  ctx.fill();

  // Minimalist layered geometric hills
  const hillColors = ['#9c655c', '#694a59', '#3b3349'];
  hillColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    const baseY = pad + ah * (0.56 + i * 0.13);
    ctx.moveTo(pad, baseY + (rng() - 0.5) * 28);
    ctx.bezierCurveTo(
      pad + aw * 0.33,
      baseY - 45 + rng() * 50,
      pad + aw * 0.66,
      baseY + 35 - rng() * 45,
      pad + aw,
      baseY + (rng() - 0.5) * 24
    );
    ctx.lineTo(pad + aw, pad + ah);
    ctx.lineTo(pad, pad + ah);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();

  // Subtle caption on cream mat
  ctx.fillStyle = '#5c4f44';
  ctx.font = '600 18px "Segoe UI", sans-serif';
  ctx.fillText(title, pad, h - 30);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an original procedural synth/workspace screen CanvasTexture for monitors.
 * @param {string} [title]
 * @param {number} [seed]
 * @param {string} [accentHex]
 */
export function createCodeScreenTexture(title = 'Shader Lab', seed = 303, accentHex = '#d57cf8') {
  const w = 768;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed);

  // Deep nocturnal editor background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#141526');
  bg.addColorStop(1, '#241936');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Left viewport card (stylized wireframe / 3D grid preview)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.roundRect(24, 24, 410, 356, 14);
  ctx.fill();

  // Isometric wireframe cube & glowing waveform inside viewport
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    const y = 140 + i * 32;
    ctx.beginPath();
    ctx.moveTo(46, y);
    for (let x = 46; x <= 410; x += 26) {
      const wave = Math.sin(x * 0.03 + i * 0.8 + seed) * (12 + rng() * 14);
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // Right inspector / code lines panel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.roundRect(452, 24, 292, 356, 14);
  ctx.fill();

  ctx.fillStyle = '#f8efff';
  ctx.font = '700 22px "Segoe UI", sans-serif';
  ctx.fillText(title, 474, 62);

  const lineColors = [accentHex, '#6ee7d4', '#ffd089', 'rgba(255,255,255,0.45)'];
  for (let r = 0; r < 11; r++) {
    const lw = 60 + rng() * 165;
    ctx.fillStyle = lineColors[r % lineColors.length];
    ctx.beginPath();
    ctx.roundRect(474 + (r % 3) * 14, 92 + r * 24, lw, 9, 4);
    ctx.fill();
  }

  // Bottom status bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(24, 396, w - 48, 22);
  ctx.fillStyle = '#d4c8ec';
  ctx.font = '500 13px monospace';
  ctx.fillText(`ACTIVE SCENE · ${title.toUpperCase()}`, 36, 412);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an expressive original procedural painting CanvasTexture for Easel Canvas or Gallery Frames.
 * @param {string} [title]
 * @param {number} [seed]
 * @param {string[]} [palette]
 */
export function createCanvasPaintingTexture(
  title = 'Coral Noon',
  seed = 515,
  palette = ['#f2d6b3', '#e85d44', '#2c4c63', '#f4a259']
) {
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed);

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, palette[0]);
  bg.addColorStop(0.55, palette[1]);
  bg.addColorStop(1, palette[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Expressive layered geometric & organic shapes
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.35 + rng() * 0.45;
    ctx.beginPath();
    if (i % 2 === 0) {
      ctx.arc(rng() * w, rng() * h, 42 + rng() * 110, 0, Math.PI * 2);
    } else {
      ctx.roundRect(rng() * w * 0.7, rng() * h * 0.7, 90 + rng() * 180, 90 + rng() * 200, 26);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Painterly brush strokes
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let s = 0; s < 10; s++) {
    const sx = rng() * w;
    const sy = rng() * h;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(
      sx + (rng() - 0.5) * 140,
      sy + (rng() - 0.5) * 140,
      sx + (rng() - 0.5) * 160,
      sy + (rng() - 0.5) * 120
    );
    ctx.stroke();
  }

  // Subtle artist title watermark strip at bottom edge
  ctx.fillStyle = 'rgba(20, 18, 22, 0.35)';
  ctx.fillRect(0, h - 38, w, 38);
  ctx.fillStyle = '#fff5ea';
  ctx.font = '600 16px "Segoe UI", sans-serif';
  ctx.fillText(title, 20, h - 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a warm concentric woven mandala round rug CanvasTexture.
 * @param {string} [baseHex]
 * @param {string} [accentHex]
 */
export function createMandalaRugTexture(baseHex = '#cabbb2', accentHex = '#9a7e8a') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const rings = [230, 190, 145, 100, 56];
  rings.forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? accentHex : '#efe4dc';
    ctx.lineWidth = idx === 0 ? 10 : 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const petals = 16 + idx * 4;
    ctx.fillStyle = idx % 2 === 0 ? '#efe4dc' : accentHex;
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an original framed award/certificate parchment CanvasTexture.
 * @param {string} title
 * @param {number} [seed]
 * @param {string} [accentHex]
 */
export function createCertificateTexture(title, seed = 101, accentHex = '#c59643') {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm archival paper
  ctx.fillStyle = '#faf3e4';
  ctx.fillRect(0, 0, w, h);

  // Subtle corner shading
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, 300);
  grad.addColorStop(0, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(218,198,164,0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Outer & inner embossed borders
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, w - 40, h - 40);
  ctx.strokeStyle = '#3b332c';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  // Header ornament
  ctx.fillStyle = accentHex;
  ctx.font = '700 16px "Segoe UI", sans-serif';
  ctx.fillText('CERTIFICATE OF RECOGNITION', 120, 82);

  // Title centerpiece
  ctx.fillStyle = '#25211e';
  ctx.font = '700 28px Georgia, serif';
  const cleanTitle = (title || 'Achievement').slice(0, 28);
  const measured = ctx.measureText(cleanTitle).width;
  ctx.fillText(cleanTitle, Math.max(48, (w - measured) * 0.5), 165);

  // Decorative signature rules
  ctx.fillStyle = '#6f655c';
  const rng = createRng(seed);
  for (let i = 0; i < 3; i++) {
    const lineW = 140 + rng() * 140;
    ctx.fillRect((w - lineW) * 0.5, 206 + i * 24, lineW, 4);
  }

  // Gold ribbon & seal emblem
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(w - 110, h - 102);
  ctx.lineTo(w - 124, h - 44);
  ctx.lineTo(w - 104, h - 56);
  ctx.lineTo(w - 86, h - 44);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(w - 104, h - 104, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f9e6b3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w - 104, h - 104, 20, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an epoxy concrete garage floor texture with subtle bay trim lines.
 * @param {string} [baseHex]
 * @param {string} [stripeHex]
 */
export function createEpoxyFloorTexture(baseHex = '#373c42', stripeHex = '#dfb14b') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(709);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Concrete aggregate speckles
  for (let i = 0; i < 1600; i++) {
    const shade = 40 + Math.floor(rng() * 65);
    ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 6}, 0.28)`;
    ctx.fillRect(rng() * size, rng() * size, 2 + rng() * 3, 2 + rng() * 3);
  }

  // Subtle floor grid seams
  ctx.strokeStyle = 'rgba(20, 22, 26, 0.42)';
  ctx.lineWidth = 3;
  for (let g = 128; g < size; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(size, g);
    ctx.stroke();
  }

  // Subtle bay guide stripe accent around perimeter
  ctx.strokeStyle = stripeHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
