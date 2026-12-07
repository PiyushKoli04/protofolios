// @ts-check
import * as THREE from 'three';
import { enableShadows } from '../../engine/helpers.js';
import { createMiniClockTexture, createMonitorDisplayTexture } from '../../engine/textures.js';
import {
  createBroadLeafPlant,
  createSucculentPlant,
  createTrailingPothos,
} from '../_shared/plants.js';
import { createBookRow, createBookStack, createLatheVessel } from '../_shared/shelfKit.js';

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
    pos.setZ(i, t * t * curveDepth);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the Lounge desk, 5-drawer unit, floating shelves, monitor, lamp, and accessories.
 * @param {ReturnType<import('../../engine/materials.js').createMaterialPalette>} mats
 */
export function buildDeskArea(mats) {
  const group = new THREE.Group();
  const deskY = 0.89;
  const deskZCenter = -0.34;
  const deskLength = 2.96;
  const deskDepth = 0.94;
  const deskXCenter = -2.5 + deskDepth * 0.5;

  // 1. White Tabletop
  const tabletop = new THREE.Mesh(
    new THREE.BoxGeometry(deskDepth, 0.045, deskLength),
    mats.whiteMatte
  );
  tabletop.position.set(deskXCenter, deskY - 0.0225, deskZCenter);
  group.add(enableShadows(tabletop));

  // 2. Alex 5-Drawer Unit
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

    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.14), mats.deskPullDark);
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

  const deskWash = new THREE.Mesh(
    new THREE.PlaneGeometry(deskLength - 0.08, 0.64),
    mats.ledWashMat
  );
  deskWash.rotation.y = Math.PI * 0.5;
  deskWash.position.set(-2.495, deskY + 0.1, deskZCenter);
  ledGroup.add(deskWash);

  const upperGroup = new THREE.Group();
  group.add(upperGroup);

  const shelfW = 2.34;
  const shelfD = 0.32;
  const shelfT = 0.045;
  const shelfZ = -0.45;
  const shelfY1 = 1.98;
  const shelfY2 = 2.48;

  [shelfY1, shelfY2].forEach((sy) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(shelfD, shelfT, shelfW), mats.walnut);
    shelf.position.set(-2.5 + shelfD * 0.5, sy, shelfZ);
    upperGroup.add(enableShadows(shelf));

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, shelfW - 0.08), mats.ledStrip);
    strip.position.set(-2.489, sy + 0.015, shelfZ);
    upperGroup.add(strip);

    const shelfWash = new THREE.Mesh(new THREE.PlaneGeometry(shelfW + 0.08, 0.52), mats.ledWashMat);
    shelfWash.rotation.y = Math.PI * 0.5;
    shelfWash.position.set(-2.495, sy + 0.02, shelfZ);
    upperGroup.add(shelfWash);
  });
  group.add(ledGroup);

  const ledLightDesk = new THREE.PointLight(0xffb56b, 0.85, 2.4, 1.8);
  ledLightDesk.position.set(-2.36, 1.05, deskZCenter);
  const ledLightShelf1 = new THREE.PointLight(0xffb56b, 0.65, 2.0, 1.8);
  ledLightShelf1.position.set(-2.36, shelfY1 + 0.12, shelfZ);
  const ledLightShelf2 = new THREE.PointLight(0xffb56b, 0.55, 2.0, 1.8);
  ledLightShelf2.position.set(-2.36, shelfY2 + 0.12, shelfZ);
  group.add(ledLightDesk);
  upperGroup.add(ledLightShelf1, ledLightShelf2);

  // 4. Floating Shelf Decor
  const topSurf = shelfY2 + shelfT * 0.5;
  const botSurf = shelfY1 + shelfT * 0.5;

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
  upperGroup.add(pebbleVase);

  const topStack = createBookStack(mats.pageMat, 3, 0.21, 0.16, 11);
  topStack.position.set(-2.33, topSurf, -0.02);
  topStack.rotation.y = 0.2;
  upperGroup.add(topStack);

  const topBookRow = createBookRow(mats.pageMat, 8, 0.44, 0.23, 0.16, 22);
  topBookRow.rotation.y = Math.PI * 0.5;
  topBookRow.position.set(-2.34, topSurf, -0.35);
  upperGroup.add(topBookRow);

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
  upperGroup.add(darkVase);

  const pothos = createTrailingPothos(mats.charcoalMat, mats.leafRich, mats.leafLight, mats.soil);
  pothos.position.set(-2.3, botSurf, 0.54);
  upperGroup.add(pothos);

  const botBookRow = createBookRow(mats.pageMat, 6, 0.32, 0.21, 0.16, 33);
  botBookRow.rotation.y = Math.PI * 0.5;
  botBookRow.position.set(-2.34, botSurf, 0.26);
  upperGroup.add(botBookRow);

  const botStack = createBookStack(mats.pageMat, 3, 0.22, 0.15, 45);
  botStack.position.set(-2.33, botSurf, -0.34);
  botStack.rotation.y = -0.15;
  upperGroup.add(botStack);

  const shelfSucculent = createSucculentPlant(mats.terracotta, mats.leafLight, mats.soil, 67);
  shelfSucculent.position.set(-2.31, botSurf, -0.82);
  upperGroup.add(shelfSucculent);

  const rightEndBooks = createBookStack(mats.pageMat, 2, 0.22, 0.16, 99);
  rightEndBooks.position.set(-2.32, botSurf, -1.32);
  rightEndBooks.rotation.y = 0.35;
  upperGroup.add(rightEndBooks);

  // 5. Curved Ultrawide Monitor + Arm Stand
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(-2.22, deskY, -0.34);

  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.22), mats.monitorFrame);
  standBase.position.set(-0.14, 0.007, 0);
  const standNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 0.44, 14),
    mats.monitorFrame
  );
  standNeck.position.set(-0.16, 0.22, 0);
  const standArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.044), mats.monitorFrame);
  standArm.position.set(-0.08, 0.42, 0);
  monitorGroup.add(enableShadows(standBase), enableShadows(standNeck), enableShadows(standArm));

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
  screenHolder.rotation.y = Math.PI * 0.5;

  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.name = 'interactive-monitor';
  screenHolder.add(screenMesh);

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

  const chinGeo = createCurvedPanelGeometry(screenW + 0.036, 0.024, curveDepth, 36);
  const chin = new THREE.Mesh(chinGeo, mats.monitorFrame);
  chin.position.set(0, -screenH * 0.5 - 0.008, 0.004);
  screenHolder.add(chin);

  monitorGroup.add(screenHolder);

  const screenLight = new THREE.PointLight(0xffcb96, 0.5, 1.4, 2);
  screenLight.position.set(0.28, 0.46, 0);
  monitorGroup.add(screenLight);
  group.add(monitorGroup);

  // 6. Desk Pad, Mechanical Keyboard, and Wireless Mouse
  const deskMat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.006, 1.18), mats.charcoalMat);
  deskMat.position.set(-1.86, deskY + 0.003, -0.34);
  deskMat.receiveShadow = true;
  group.add(deskMat);

  const kbGroup = new THREE.Group();
  kbGroup.position.set(-1.92, deskY + 0.016, -0.26);
  const kbBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.42), mats.charcoalMat);
  kbGroup.add(enableShadows(kbBody));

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

  const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), mats.charcoalMat);
  mouse.scale.set(1.25, 0.58, 0.85);
  mouse.position.set(-1.89, deskY + 0.016, -0.76);
  group.add(enableShadows(mouse));

  // 7. Cylindrical Glowing Desk Lamp
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-2.26, deskY, 0.92);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.14, 20), mats.walnut);
  lampBase.position.y = 0.07;
  lampBase.name = 'interactive-desk-lamp';

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.064, 0.24, 24),
    mats.deskLampGlow
  );
  lampShade.position.y = 0.25;
  lampShade.name = 'interactive-desk-lamp';

  const lampCap = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.012, 24), mats.walnut);
  lampCap.position.y = 0.372;
  lampCap.name = 'interactive-desk-lamp';

  const deskLampLight = new THREE.PointLight(0xffb866, 1.35, 3.0, 1.6);
  deskLampLight.position.set(0, 0.28, 0);
  deskLampLight.castShadow = false;

  lampGroup.add(enableShadows(lampBase), lampShade, lampCap, deskLampLight);
  group.add(lampGroup);

  // 8. Desk Accessories
  const deskBooks = createBookStack(mats.pageMat, 3, 0.24, 0.17, 150);
  deskBooks.position.set(-1.82, deskY, 0.86);
  deskBooks.rotation.y = 0.35;
  group.add(deskBooks);

  const penCupGroup = new THREE.Group();
  penCupGroup.position.set(-2.24, deskY, 0.56);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.11, 18), mats.creamCeramic);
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

  const clockGroup = new THREE.Group();
  clockGroup.position.set(-2.14, deskY, 0.26);
  clockGroup.rotation.y = Math.PI * 0.36;
  const clockCase = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.072, 0.055), mats.whiteMatte);
  clockCase.position.y = 0.036;
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, 0.048),
    new THREE.MeshBasicMaterial({ map: createMiniClockTexture() })
  );
  clockFace.position.set(0, 0.04, 0.0285);
  clockGroup.add(enableShadows(clockCase), clockFace);
  group.add(clockGroup);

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

  const mugGroup = new THREE.Group();
  mugGroup.position.set(-1.95, deskY, -1.52);
  const coaster = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, 0.11), mats.charcoalMat);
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
    upperGroup,
    deskLampLight,
    ledLights: [ledLightDesk, ledLightShelf1, ledLightShelf2],
    screenLight,
    monitorController,
  };
}
