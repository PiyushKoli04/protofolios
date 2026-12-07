// @ts-check
import * as THREE from 'three';
import {
  createBookRow,
  createBookStack,
  createBroadLeafPlant,
  createLatheVessel,
  createSucculentPlant,
  enableShadows,
  seededRng,
} from './helpers.js';
import { createMiniClockTexture, createMonitorDisplayTexture } from '../textures.js';

/**
 * Builds a curved planar geometry for the ultrawide display.
 * @param {number} width
 * @param {number} height
 * @param {number} curveDepth
 * @param {number} [segX]
 */
function createCurvedPanelGeometry(width, height, curveDepth, segX = 32) {
  const geo = new THREE.PlaneGeometry(width, height, segX, 1);
  const pos = geo.attributes.position;
  const halfW = width * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = x / halfW;
    // Curve edges forward (+Z local) towards viewer
    pos.setZ(i, t * t * curveDepth);
  }
  geo.computeVertexNormals();
  return geo;
}

function createTrailingPothos(potMat, leafMat, leafLightMat, soilMat) {
  const group = new THREE.Group();
  const rng = seededRng(808);

  const pot = createLatheVessel(
    [
      [0, 0],
      [0.068, 0],
      [0.088, 0.13],
      [0.078, 0.13],
      [0.072, 0.1],
      [0, 0.1],
    ],
    potMat,
    20
  );
  group.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.015, 16), soilMat);
  soil.position.y = 0.105;
  group.add(soil);

  // Leaf blade geometry
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.028, 0.015, 0.032, 0.045, 0, 0.075);
  leafShape.bezierCurveTo(-0.032, 0.045, -0.028, 0.015, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);

  // Crown bush leaves
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rng() * 0.4;
    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat : leafLightMat);
    leaf.position.set(Math.cos(a) * 0.04, 0.125 + rng() * 0.04, Math.sin(a) * 0.04);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = a;
    leaf.rotation.x = 0.75 + rng() * 0.5;
    leaf.scale.setScalar(0.85 + rng() * 0.45);
    group.add(leaf);
  }

  // Trailing vines hanging down over the front (+X in world -> local +X/+Z)
  const vineDefs = [
    { startZ: -0.03, drop: 0.62, swayZ: -0.06, outX: 0.16 },
    { startZ: 0.02, drop: 0.78, swayZ: 0.05, outX: 0.18 },
    { startZ: 0.06, drop: 0.5, swayZ: 0.09, outX: 0.15 },
    { startZ: -0.06, drop: 0.44, swayZ: -0.09, outX: 0.14 },
  ];

  vineDefs.forEach((v, idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 0.12, v.startZ),
      new THREE.Vector3(v.outX * 0.7, 0.14, v.startZ + v.swayZ * 0.3),
      new THREE.Vector3(v.outX, -0.08, v.startZ + v.swayZ * 0.6),
      new THREE.Vector3(v.outX + 0.02, -v.drop * 0.55, v.startZ + v.swayZ),
      new THREE.Vector3(v.outX - 0.01, -v.drop, v.startZ + v.swayZ * 0.7),
    ]);
    const vineGeo = new THREE.TubeGeometry(curve, 18, 0.0045, 5, false);
    const vine = new THREE.Mesh(vineGeo, leafMat);
    group.add(vine);

    const steps = 11;
    for (let s = 2; s <= steps; s++) {
      const t = s / steps;
      const pt = curve.getPoint(t);
      const leaf = new THREE.Mesh(leafGeo, (s + idx) % 3 === 0 ? leafLightMat : leafMat);
      leaf.position.copy(pt);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = (s % 2 === 0 ? 1 : -1) * (0.7 + rng() * 0.7) + Math.PI * 0.5;
      leaf.rotation.x = 1.2 + rng() * 0.55;
      leaf.scale.setScalar(0.68 + rng() * 0.42);
      group.add(leaf);
    }
  });

  return enableShadows(group);
}

export function buildDeskArea(mats) {
  const group = new THREE.Group();
  const deskY = 0.89;
  const deskZCenter = -0.34;
  const deskLength = 2.96;
  const deskDepth = 0.94;
  const deskXCenter = -2.5 + deskDepth * 0.5; // -2.03

  // 1. White Tabletop
  const tabletop = new THREE.Mesh(
    new THREE.BoxGeometry(deskDepth, 0.045, deskLength),
    mats.whiteMatte
  );
  tabletop.position.set(deskXCenter, deskY - 0.0225, deskZCenter);
  group.add(enableShadows(tabletop));

  // 2. Alex 5-Drawer Unit on left side of desk (Z = +0.58 .. +1.12)
  const drawerUnitW = 0.54;
  const drawerUnitD = 0.86;
  const drawerUnitH = deskY - 0.045;
  const drawerZ = 0.85;
  const drawerX = -2.5 + drawerUnitD * 0.5;

  const drawerBody = new THREE.Mesh(
    new THREE.BoxGeometry(drawerUnitD - 0.02, drawerUnitH, drawerUnitW),
    mats.whiteMatte
  );
  drawerBody.position.set(drawerX - 0.01, drawerUnitH * 0.5, drawerZ);
  group.add(enableShadows(drawerBody));

  // 5 Individual Drawer Fronts + Recessed Finger Pulls facing +X
  const drawerCount = 5;
  const gap = 0.012;
  const eachH = (drawerUnitH - gap * (drawerCount + 1)) / drawerCount;
  for (let i = 0; i < drawerCount; i++) {
    const dy = gap + eachH * 0.5 + i * (eachH + gap);
    const face = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, eachH, drawerUnitW - 0.016),
      mats.whiteMatte
    );
    face.position.set(-2.5 + drawerUnitD - 0.008, dy, drawerZ);
    group.add(enableShadows(face));

    const pull = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.018, 0.14),
      mats.deskPullDark
    );
    pull.position.set(-2.5 + drawerUnitD + 0.002, dy + eachH * 0.34, drawerZ);
    group.add(pull);
  }

  // Right-side slender desk legs
  const legGeo = new THREE.BoxGeometry(0.052, drawerUnitH, 0.052);
  const legZ = deskZCenter - deskLength * 0.5 + 0.065;
  const legBack = new THREE.Mesh(legGeo, mats.whiteMatte);
  legBack.position.set(-2.41, drawerUnitH * 0.5, legZ);
  const legFront = new THREE.Mesh(legGeo, mats.whiteMatte);
  legFront.position.set(-1.62, drawerUnitH * 0.5, legZ);
  group.add(enableShadows(legBack), enableShadows(legFront));

  // 3. Warm LED Backlight Strips (Desk + 2 Floating Shelves)
  const ledGroup = new THREE.Group();
  const deskLedMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.025, deskLength - 0.14),
    mats.ledStrip
  );
  deskLedMesh.position.set(-2.488, deskY - 0.01, deskZCenter);
  ledGroup.add(deskLedMesh);

  // Soft wall-wash glow halo along wall behind desk
  const deskWash = new THREE.Mesh(
    new THREE.PlaneGeometry(deskLength - 0.08, 0.64),
    mats.ledWashMat
  );
  deskWash.rotation.y = Math.PI * 0.5;
  deskWash.position.set(-2.495, deskY + 0.1, deskZCenter);
  ledGroup.add(deskWash);

  // Floating Shelves
  const shelfW = 2.34;
  const shelfD = 0.32;
  const shelfT = 0.045;
  const shelfZ = -0.45;
  const shelfY1 = 1.98;
  const shelfY2 = 2.48;

  [shelfY1, shelfY2].forEach((sy) => {
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(shelfD, shelfT, shelfW),
      mats.walnut
    );
    shelf.position.set(-2.5 + shelfD * 0.5, sy, shelfZ);
    group.add(enableShadows(shelf));

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.022, shelfW - 0.08),
      mats.ledStrip
    );
    strip.position.set(-2.489, sy + 0.015, shelfZ);
    ledGroup.add(strip);

    const shelfWash = new THREE.Mesh(
      new THREE.PlaneGeometry(shelfW + 0.08, 0.52),
      mats.ledWashMat
    );
    shelfWash.rotation.y = Math.PI * 0.5;
    shelfWash.position.set(-2.495, sy + 0.02, shelfZ);
    ledGroup.add(shelfWash);
  });
  group.add(ledGroup);

  // Wall-washing warm glow lights for LED strips
  const ledLightDesk = new THREE.PointLight(0xffb56b, 0.85, 2.4, 1.8);
  ledLightDesk.position.set(-2.36, 1.05, deskZCenter);
  const ledLightShelf1 = new THREE.PointLight(0xffb56b, 0.65, 2.0, 1.8);
  ledLightShelf1.position.set(-2.36, shelfY1 + 0.12, shelfZ);
  const ledLightShelf2 = new THREE.PointLight(0xffb56b, 0.55, 2.0, 1.8);
  ledLightShelf2.position.set(-2.36, shelfY2 + 0.12, shelfZ);
  group.add(ledLightDesk, ledLightShelf1, ledLightShelf2);

  // 4. Floating Shelf Decor (Top shelf Y = 2.502, Bottom shelf Y = 2.002)
  const topSurf = shelfY2 + shelfT * 0.5;
  const botSurf = shelfY1 + shelfT * 0.5;

  // Top Shelf: cream round pebble vase, tilted books, row of books, dark charcoal vase
  const pebbleVase = createLatheVessel(
    [
      [0, 0],
      [0.055, 0],
      [0.095, 0.06],
      [0.098, 0.12],
      [0.042, 0.17],
      [0.035, 0.19],
      [0.025, 0.19],
    ],
    mats.creamCeramic,
    24
  );
  pebbleVase.position.set(-2.33, topSurf, 0.36);
  group.add(pebbleVase);

  const topStack = createBookStack(3, 0.21, 0.16, 11);
  topStack.position.set(-2.33, topSurf, -0.02);
  topStack.rotation.y = 0.2;
  group.add(topStack);

  const topBookRow = createBookRow(8, 0.44, 0.23, 0.16, 22);
  topBookRow.rotation.y = Math.PI * 0.5;
  topBookRow.position.set(-2.34, topSurf, -0.35);
  group.add(topBookRow);

  const darkVase = createLatheVessel(
    [
      [0, 0],
      [0.065, 0],
      [0.105, 0.09],
      [0.095, 0.17],
      [0.052, 0.22],
      [0.058, 0.24],
      [0.046, 0.24],
    ],
    mats.charcoalMat,
    24
  );
  darkVase.position.set(-2.32, topSurf, -1.32);
  group.add(darkVase);

  // Bottom Shelf: hanging pothos, book row, stack, small succulent, angled book
  const pothos = createTrailingPothos(
    mats.charcoalMat,
    mats.leafRich,
    mats.leafLight,
    mats.soil
  );
  pothos.position.set(-2.3, botSurf, 0.54);
  group.add(pothos);

  const botBookRow = createBookRow(6, 0.32, 0.21, 0.16, 33);
  botBookRow.rotation.y = Math.PI * 0.5;
  botBookRow.position.set(-2.34, botSurf, 0.26);
  group.add(botBookRow);

  const botStack = createBookStack(3, 0.22, 0.15, 45);
  botStack.position.set(-2.33, botSurf, -0.34);
  botStack.rotation.y = -0.15;
  group.add(botStack);

  const shelfSucculent = createSucculentPlant(mats.terracotta, mats.leafLight, mats.soil, 67);
  shelfSucculent.position.set(-2.31, botSurf, -0.82);
  group.add(shelfSucculent);

  const rightEndBooks = createBookStack(2, 0.22, 0.16, 99);
  rightEndBooks.position.set(-2.32, botSurf, -1.32);
  rightEndBooks.rotation.y = 0.35;
  group.add(rightEndBooks);

  // 5. Curved Ultrawide Monitor + Arm Stand
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(-2.22, deskY, -0.34);

  // Stand arm & base
  const standBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.014, 0.22),
    mats.monitorFrame
  );
  standBase.position.set(-0.14, 0.007, 0);
  const standNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 0.44, 14),
    mats.monitorFrame
  );
  standNeck.position.set(-0.16, 0.22, 0);
  const standArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.036, 0.044),
    mats.monitorFrame
  );
  standArm.position.set(-0.08, 0.42, 0);
  monitorGroup.add(enableShadows(standBase), enableShadows(standNeck), enableShadows(standArm));

  // Curved screen mesh
  const screenW = 1.44;
  const screenH = 0.58;
  const curveDepth = 0.11;
  const monitorController = createMonitorDisplayTexture();

  const screenGeo = createCurvedPanelGeometry(screenW, screenH, curveDepth, 36);
  const screenMat = new THREE.MeshStandardMaterial({
    map: monitorController.texture,
    emissive: 0xffffff,
    emissiveMap: monitorController.texture,
    emissiveIntensity: 0.92,
    roughness: 0.28,
    metalness: 0.05,
  });

  const screenHolder = new THREE.Group();
  screenHolder.position.set(0.02, 0.46, 0);
  screenHolder.rotation.y = Math.PI * 0.5; // local +Z faces +X into the room

  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.name = 'interactive-monitor';
  screenHolder.add(screenMesh);

  // Curved rear shell & bezel behind screen
  const backShellGeo = createCurvedPanelGeometry(screenW + 0.036, screenH + 0.036, curveDepth, 36);
  const backShell = new THREE.Mesh(
    backShellGeo,
    new THREE.MeshStandardMaterial({
      color: 0x1b1a1e,
      roughness: 0.4,
      metalness: 0.3,
      side: THREE.DoubleSide,
    })
  );
  backShell.position.z = -0.012;
  backShell.castShadow = true;
  screenHolder.add(backShell);

  // Bottom chin bezel
  const chinGeo = createCurvedPanelGeometry(screenW + 0.036, 0.024, curveDepth, 36);
  const chin = new THREE.Mesh(chinGeo, mats.monitorFrame);
  chin.position.set(0, -screenH * 0.5 - 0.008, 0.004);
  screenHolder.add(chin);

  monitorGroup.add(screenHolder);

  // Subtle screen glow light
  const screenLight = new THREE.PointLight(0xffcb96, 0.5, 1.4, 2);
  screenLight.position.set(0.28, 0.46, 0);
  monitorGroup.add(screenLight);
  group.add(monitorGroup);

  // 6. Desk Pad, Mechanical Keyboard, and Wireless Mouse
  const deskMat = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.006, 1.18),
    mats.charcoalMat
  );
  deskMat.position.set(-1.86, deskY + 0.003, -0.34);
  deskMat.receiveShadow = true;
  group.add(deskMat);

  // Keyboard
  const kbGroup = new THREE.Group();
  kbGroup.position.set(-1.92, deskY + 0.016, -0.26);
  const kbBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.018, 0.42),
    mats.charcoalMat
  );
  kbGroup.add(enableShadows(kbBody));

  // Subtle warm keyboard backlight plate
  const kbGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.006, 0.4),
    new THREE.MeshStandardMaterial({
      color: 0xffd092,
      emissive: 0xffa84c,
      emissiveIntensity: 0.9,
    })
  );
  kbGlow.position.y = 0.008;
  kbGroup.add(kbGlow);

  // Keycap grid rows
  const keyMatLight = new THREE.MeshStandardMaterial({ color: 0xe9dfd2, roughness: 0.55 });
  const keyMatAccent = new THREE.MeshStandardMaterial({ color: 0x3b383b, roughness: 0.55 });
  for (let r = 0; r < 5; r++) {
    const kx = -0.056 + r * 0.028;
    const cols = r === 4 ? 8 : 13;
    for (let c = 0; c < cols; c++) {
      const kw = r === 4 && c === 3 ? 0.095 : 0.022;
      const kz = -0.18 + c * (r === 4 ? 0.048 : 0.03);
      const key = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.009, kw),
        c === 0 || c === cols - 1 ? keyMatAccent : keyMatLight
      );
      key.position.set(kx, 0.014, kz);
      kbGroup.add(key);
    }
  }
  group.add(kbGroup);

  // Mouse
  const mouse = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 16, 12),
    mats.charcoalMat
  );
  mouse.scale.set(1.25, 0.58, 0.85);
  mouse.position.set(-1.89, deskY + 0.016, -0.76);
  group.add(enableShadows(mouse));

  // 7. Cylindrical Glowing Desk Lamp (Left of desk)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-2.26, deskY, 0.92);

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.072, 0.14, 20),
    mats.walnut
  );
  lampBase.position.y = 0.07;
  lampBase.name = 'interactive-desk-lamp';

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.064, 0.24, 24),
    mats.deskLampGlow
  );
  lampShade.position.y = 0.25;
  lampShade.name = 'interactive-desk-lamp';

  const lampCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.066, 0.066, 0.012, 24),
    mats.walnut
  );
  lampCap.position.y = 0.372;
  lampCap.name = 'interactive-desk-lamp';

  const deskLampLight = new THREE.PointLight(0xffb866, 1.35, 3.0, 1.6);
  deskLampLight.position.set(0, 0.28, 0);
  deskLampLight.castShadow = false;

  lampGroup.add(enableShadows(lampBase), lampShade, lampCap, deskLampLight);
  group.add(lampGroup);

  // 8. Desk Accessories: Book Stack, Pen Cup, Mini Clock, Terracotta Plant, Mug on Coaster
  const deskBooks = createBookStack(3, 0.24, 0.17, 150);
  deskBooks.position.set(-1.82, deskY, 0.86);
  deskBooks.rotation.y = 0.35;
  group.add(deskBooks);

  // Ribbed Pen Cup + Pens
  const penCupGroup = new THREE.Group();
  penCupGroup.position.set(-2.24, deskY, 0.56);
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.04, 0.11, 18),
    mats.creamCeramic
  );
  cup.position.y = 0.055;
  penCupGroup.add(enableShadows(cup));
  const penColors = [0x2e2e32, 0xc76b48, 0x627c63, 0xd4a96a];
  for (let p = 0; p < 4; p++) {
    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.15, 8),
      new THREE.MeshStandardMaterial({ color: penColors[p], roughness: 0.5 })
    );
    pen.position.set((p - 1.5) * 0.01, 0.095, (p % 2 === 0 ? 1 : -1) * 0.012);
    pen.rotation.z = (p - 1.5) * 0.12;
    pen.rotation.x = (p % 2 === 0 ? 1 : -1) * 0.1;
    penCupGroup.add(pen);
  }
  group.add(penCupGroup);

  // Mini Retro Desk Clock
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-2.14, deskY, 0.26);
  clockGroup.rotation.y = Math.PI * 0.36;
  const clockCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.072, 0.055),
    mats.whiteMatte
  );
  clockCase.position.y = 0.036;
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, 0.048),
    new THREE.MeshBasicMaterial({ map: createMiniClockTexture() })
  );
  clockFace.position.set(0, 0.04, 0.0285);
  clockGroup.add(enableShadows(clockCase), clockFace);
  group.add(clockGroup);

  // Small Potted Striped Plant on right side of desk
  const deskPlant = createBroadLeafPlant({
    potMat: mats.terracotta,
    leafMat: mats.leafRich,
    leafLightMat: mats.leafLight,
    soilMat: mats.soil,
    potRadius: 0.078,
    potHeight: 0.12,
    leafCount: 11,
    leafHeight: 0.22,
    seed: 707,
  });
  deskPlant.position.set(-2.22, deskY, -1.24);
  group.add(deskPlant);

  // Ceramic Coffee Mug on dark coaster
  const mugGroup = new THREE.Group();
  mugGroup.position.set(-1.95, deskY, -1.52);
  const coaster = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.008, 0.11),
    mats.charcoalMat
  );
  coaster.position.y = 0.004;
  const mugBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.035, 0.088, 20),
    mats.creamCeramic
  );
  mugBody.position.y = 0.052;
  const mugCoffee = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.033, 0.006, 18),
    new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.25 })
  );
  mugCoffee.position.y = 0.091;
  const mugHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.0055, 8, 16, Math.PI),
    mats.creamCeramic
  );
  mugHandle.rotation.z = -Math.PI * 0.5;
  mugHandle.position.set(0.036, 0.054, 0);
  mugGroup.add(enableShadows(coaster), enableShadows(mugBody), mugCoffee, enableShadows(mugHandle));
  group.add(mugGroup);

  return {
    group,
    deskLampLight,
    ledLights: [ledLightDesk, ledLightShelf1, ledLightShelf2],
    screenLight,
    monitorController,
  };
}

