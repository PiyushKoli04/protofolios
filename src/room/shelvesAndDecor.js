// @ts-check
import * as THREE from 'three';
import {
  createBookRow,
  createBookStack,
  createBroadLeafPlant,
  createLatheVessel,
  enableShadows,
  seededRng,
} from './helpers.js';
import { createCubeBotFaceTexture } from '../textures.js';

/**
 * Builds an orange vase with golden pompom blooms.
 * @param {THREE.Material} vaseMat
 */
function createPompomFlowerBouquet(vaseMat) {
  const group = new THREE.Group();
  const rng = seededRng(412);

  // Bright orange spherical vase
  const vase = createLatheVessel(
    [
      [0, 0],
      [0.065, 0],
      [0.145, 0.085],
      [0.148, 0.16],
      [0.068, 0.21],
      [0.074, 0.235],
      [0.056, 0.235],
    ],
    vaseMat,
    24
  );
  group.add(vase);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f6d34, roughness: 0.7 });
  const bloomColors = [0xe89c31, 0xf2b249, 0xd88524, 0xf7c565];

  const clusterOffsets = [
    [0, 0.34, 0, 0.062],
    [-0.085, 0.31, 0.03, 0.054],
    [0.082, 0.305, -0.02, 0.056],
    [0.02, 0.31, 0.085, 0.052],
    [-0.035, 0.295, -0.08, 0.05],
    [0.05, 0.37, 0.04, 0.048],
    [-0.05, 0.365, -0.035, 0.046],
    [0.085, 0.25, 0.06, 0.042],
  ];

  clusterOffsets.forEach(([fx, fy, fz, rad], idx) => {
    const stemLen = Math.hypot(fx, fy - 0.14, fz);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, stemLen, 6),
      stemMat
    );
    stem.position.set(fx * 0.5, 0.14 + (fy - 0.14) * 0.5, fz * 0.5);
    stem.lookAt(fx, fy, fz);
    stem.rotateX(Math.PI * 0.5);
    group.add(stem);

    const bloomMat = new THREE.MeshStandardMaterial({
      color: bloomColors[idx % bloomColors.length],
      roughness: 0.85,
    });
    // Fluffy cluster of tiny spheres per pompom
    const puff = new THREE.Group();
    puff.position.set(fx, fy, fz);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), bloomMat);
    puff.add(core);
    for (let b = 0; b < 5; b++) {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.55, 8, 8), bloomMat);
      bump.position.set(
        (rng() - 0.5) * rad * 0.8,
        (rng() - 0.5) * rad * 0.8,
        (rng() - 0.5) * rad * 0.8
      );
      puff.add(bump);
    }
    group.add(puff);
  });

  return enableShadows(group);
}

export function buildShelvesAndDecor(mats) {
  const group = new THREE.Group();

  // =========================================================================
  // 1. LEFT WALL RECESSED TALL BOOKCASE (Z = 1.44 .. 2.38, X = -2.67 .. -2.47)
  // =========================================================================
  const nicheGroup = new THREE.Group();
  const nicheZMin = 1.44;
  const nicheZMax = 2.38;
  const nicheW = nicheZMax - nicheZMin; // 0.94
  const nicheZMid = (nicheZMin + nicheZMax) * 0.5; // 1.91
  const nicheXBack = -2.66;
  const nicheDepth = 0.21;
  const nicheXMid = nicheXBack + nicheDepth * 0.5;
  const boardT = 0.026;

  // Back wood panel
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 2.97, nicheW),
    mats.darkWalnut
  );
  backPanel.position.set(nicheXBack, 2.97 * 0.5, nicheZMid);
  nicheGroup.add(enableShadows(backPanel));

  // Side frames + top + center vertical divider
  [-1, 1].forEach((s) => {
    const side = new THREE.Mesh(
      new THREE.BoxGeometry(nicheDepth, 2.97, boardT),
      mats.darkWalnut
    );
    side.position.set(nicheXMid, 2.97 * 0.5, nicheZMid + s * (nicheW * 0.5 - boardT * 0.5));
    nicheGroup.add(enableShadows(side));
  });

  const divider = new THREE.Mesh(
    new THREE.BoxGeometry(nicheDepth - 0.01, 2.3, boardT),
    mats.darkWalnut
  );
  divider.position.set(nicheXMid, 0.67 + 2.3 * 0.5, nicheZMid);
  nicheGroup.add(enableShadows(divider));

  // Horizontal shelves: Y = 0.67, 1.24, 1.81, 2.38, 2.96
  const shelfHeights = [0.67, 1.24, 1.81, 2.38, 2.96];
  shelfHeights.forEach((sy) => {
    const sh = new THREE.Mesh(
      new THREE.BoxGeometry(nicheDepth, boardT, nicheW),
      mats.darkWalnut
    );
    sh.position.set(nicheXMid, sy, nicheZMid);
    nicheGroup.add(enableShadows(sh));
  });

  // Lower fluted walnut doors (Y = 0.01 .. 0.66)
  [-1, 1].forEach((s) => {
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.64, nicheW * 0.48),
      mats.flutedWood
    );
    door.position.set(nicheXBack + nicheDepth - 0.012, 0.335, nicheZMid + s * (nicheW * 0.245));
    nicheGroup.add(enableShadows(door));
  });

  // Props inside the 8 cubbies (left col Z = 2.13, right col Z = 1.69)
  const colLeftZ = 2.13;
  const colRightZ = 1.69;

  // Row 4 Top (Y = 2.393)
  const sageVase = createLatheVessel(
    [
      [0, 0],
      [0.04, 0],
      [0.072, 0.09],
      [0.062, 0.2],
      [0.028, 0.25],
      [0.032, 0.27],
      [0.024, 0.27],
    ],
    mats.sageCeramic,
    20
  );
  sageVase.position.set(nicheXMid + 0.01, 2.393, colLeftZ);
  nicheGroup.add(sageVase);

  const darkBottle = createLatheVessel(
    [
      [0, 0],
      [0.045, 0],
      [0.052, 0.14],
      [0.022, 0.2],
      [0.024, 0.25],
      [0.018, 0.25],
    ],
    mats.charcoalMat,
    18
  );
  darkBottle.position.set(nicheXMid + 0.01, 2.393, colRightZ);
  nicheGroup.add(darkBottle);

  // Row 3 (Y = 1.823) -> Glowing Orange Candle + Retro White Square Clock
  const candleJar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.064, 0.17, 20),
    mats.candleGlow
  );
  candleJar.position.set(nicheXMid + 0.02, 1.823 + 0.085, colLeftZ);
  candleJar.name = 'interactive-candle';
  nicheGroup.add(candleJar);

  const candleLight = new THREE.PointLight(0xff7722, 1.2, 1.3, 1.8);
  candleLight.position.set(nicheXMid + 0.06, 1.97, colLeftZ);
  nicheGroup.add(candleLight);

  const cubbyClock = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.14, 0.14),
    mats.whiteMatte
  );
  cubbyClock.position.set(nicheXMid + 0.02, 1.823 + 0.07, colRightZ);
  const cubbyClockDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x262426, roughness: 0.5 })
  );
  cubbyClockDial.rotation.y = Math.PI * 0.5;
  cubbyClockDial.position.set(nicheXMid + 0.046, 1.823 + 0.07, colRightZ);
  nicheGroup.add(enableShadows(cubbyClock), cubbyClockDial);

  // Row 2 (Y = 1.253) -> Dusty lavender vase + Horizontal books
  const lavenderMat = new THREE.MeshStandardMaterial({ color: 0x7d7484, roughness: 0.5 });
  const lavVase = createLatheVessel(
    [
      [0, 0],
      [0.045, 0],
      [0.075, 0.08],
      [0.068, 0.16],
      [0.036, 0.2],
      [0.03, 0.2],
    ],
    lavenderMat,
    20
  );
  lavVase.position.set(nicheXMid + 0.01, 1.253, colLeftZ);
  nicheGroup.add(lavVase);

  const cubbyStack = createBookStack(4, 0.22, 0.15, 211);
  cubbyStack.position.set(nicheXMid + 0.01, 1.253, colRightZ);
  nicheGroup.add(cubbyStack);

  // Row 1 (Y = 0.683) -> Books + green bowl on left, books + terracotta vase on right
  const cubbyBooksL = createBookRow(5, 0.24, 0.22, 0.15, 222);
  cubbyBooksL.rotation.y = Math.PI * 0.5;
  cubbyBooksL.position.set(nicheXMid + 0.01, 0.683, colLeftZ + 0.12);
  nicheGroup.add(cubbyBooksL);

  const redVase = createLatheVessel(
    [
      [0, 0],
      [0.044, 0],
      [0.074, 0.09],
      [0.062, 0.18],
      [0.032, 0.22],
      [0.025, 0.22],
    ],
    mats.terracotta,
    20
  );
  redVase.position.set(nicheXMid + 0.01, 0.683, colRightZ);
  nicheGroup.add(redVase);

  group.add(nicheGroup);

  // Tall Floor Plant in front of Left Niche
  const floorPlant = createBroadLeafPlant({
    potMat: mats.creamCeramic,
    leafMat: mats.leafRich,
    leafLightMat: mats.leafLight,
    soilMat: mats.soil,
    potRadius: 0.155,
    potHeight: 0.24,
    leafCount: 15,
    leafHeight: 0.56,
    seed: 901,
  });
  floorPlant.position.set(-2.02, 0, 1.92);
  group.add(floorPlant);

  // =========================================================================
  // 2. RIGHT WALL LONG LOW WALNUT BOOKCASE (X = -1.92 .. +2.38, Z = -2.49 .. -1.94)
  // =========================================================================
  const lowGroup = new THREE.Group();
  const lowXMin = -1.92;
  const lowXMax = 2.38;
  const lowW = lowXMax - lowXMin; // 4.30
  const lowXMid = (lowXMin + lowXMax) * 0.5; // +0.23
  const lowD = 0.54;
  const lowZMid = -2.49 + lowD * 0.5; // -2.22
  const lowH = 0.92;
  const t = 0.036;

  // Top, Middle, and Bottom Planks
  [t * 0.5, lowH * 0.5, lowH - t * 0.5].forEach((py) => {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(lowW, t, lowD),
      mats.walnut
    );
    plank.position.set(lowXMid, py, lowZMid);
    lowGroup.add(enableShadows(plank));
  });

  // Back Board
  const lowBack = new THREE.Mesh(
    new THREE.BoxGeometry(lowW, lowH, 0.02),
    mats.darkWalnut
  );
  lowBack.position.set(lowXMid, lowH * 0.5, -2.48);
  lowGroup.add(enableShadows(lowBack));

  // 5 Vertical Dividers -> 4 equal columns
  const colW = (lowW - t) / 4;
  for (let c = 0; c <= 4; c++) {
    const vx = lowXMin + t * 0.5 + c * colW;
    const vert = new THREE.Mesh(
      new THREE.BoxGeometry(t, lowH - t * 2, lowD),
      mats.walnut
    );
    vert.position.set(vx, lowH * 0.5, lowZMid);
    lowGroup.add(enableShadows(vert));
  }

  // Cubby Contents (4 columns x 2 rows)
  const topCubbyY = lowH * 0.5 + t * 0.5;
  const botCubbyY = t;
  const colCenters = [0, 1, 2, 3].map((c) => lowXMin + t * 0.5 + (c + 0.5) * colW);

  // Bottom Col 0: Cute White Cube Robot Character + small book stack
  const botGroup = new THREE.Group();
  botGroup.position.set(colCenters[0] - 0.16, botCubbyY + 0.095, lowZMid + 0.08);
  botGroup.rotation.y = 0.18;
  const botMaterials = [
    mats.whiteMatte,
    mats.whiteMatte,
    mats.whiteMatte,
    mats.whiteMatte,
    new THREE.MeshStandardMaterial({ map: createCubeBotFaceTexture(), roughness: 0.45 }),
    mats.whiteMatte,
  ];
  const cubeBot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.19, 0.16), botMaterials);
  botGroup.add(enableShadows(cubeBot));
  lowGroup.add(botGroup);

  const b0Stack = createBookStack(3, 0.24, 0.18, 301);
  b0Stack.position.set(colCenters[0] + 0.18, botCubbyY, lowZMid + 0.04);
  lowGroup.add(b0Stack);

  // Top Col 0: Full cozy row of vertical books
  const t0Books = createBookRow(12, 0.65, 0.29, 0.2, 310);
  t0Books.position.set(colCenters[0] - 0.36, topCubbyY, lowZMid + 0.04);
  lowGroup.add(t0Books);

  // Top Col 1: Book stack + sculptural white S-curve bookend/lamp piece
  const t1Stack = createBookStack(3, 0.26, 0.19, 320);
  t1Stack.position.set(colCenters[1] - 0.2, topCubbyY, lowZMid + 0.04);
  lowGroup.add(t1Stack);

  const curveObj = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(-0.04, 0.12, 0.02),
    new THREE.Vector3(0.05, 0.22, -0.02),
    new THREE.Vector3(-0.02, 0.31, 0),
  ]);
  const sculpture = new THREE.Mesh(
    new THREE.TubeGeometry(curveObj, 20, 0.028, 10, false),
    new THREE.MeshStandardMaterial({
      color: 0xf7f1e8,
      emissive: 0xffd5a0,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    })
  );
  sculpture.position.set(colCenters[1] + 0.15, topCubbyY, lowZMid + 0.06);
  lowGroup.add(enableShadows(sculpture));

  // Bottom Col 1 & 2: Rows of vertical books
  const b1Books = createBookRow(13, 0.72, 0.29, 0.2, 330);
  b1Books.position.set(colCenters[1] - 0.38, botCubbyY, lowZMid + 0.04);
  lowGroup.add(b1Books);

  const b2Books = createBookRow(12, 0.68, 0.28, 0.2, 340);
  b2Books.position.set(colCenters[2] - 0.36, botCubbyY, lowZMid + 0.04);
  lowGroup.add(b2Books);

  // Top Col 2 & 3: Natural spaced book clusters
  const t2Stack = createBookStack(4, 0.24, 0.18, 350);
  t2Stack.position.set(colCenters[2] + 0.14, topCubbyY, lowZMid + 0.03);
  lowGroup.add(t2Stack);

  const t3Books = createBookRow(6, 0.32, 0.26, 0.18, 360);
  t3Books.position.set(colCenters[3] - 0.34, topCubbyY, lowZMid + 0.04);
  lowGroup.add(t3Books);

  // Bottom Col 3: Book stack + small round pot
  const b3Stack = createBookStack(3, 0.25, 0.18, 370);
  b3Stack.position.set(colCenters[3] - 0.18, botCubbyY, lowZMid + 0.04);
  lowGroup.add(b3Stack);

  const smallBowl = createLatheVessel(
    [
      [0, 0],
      [0.055, 0],
      [0.088, 0.075],
      [0.072, 0.135],
      [0.045, 0.135],
    ],
    mats.creamCeramic,
    18
  );
  smallBowl.position.set(colCenters[3] + 0.22, botCubbyY, lowZMid + 0.06);
  lowGroup.add(smallBowl);

  // Top Surface Props of Long Low Bookcase (Y = lowH = 0.92)
  // Left-side tall peach amphora vase
  const amphora = createLatheVessel(
    [
      [0, 0],
      [0.085, 0],
      [0.145, 0.14],
      [0.138, 0.24],
      [0.068, 0.34],
      [0.076, 0.41],
      [0.058, 0.41],
    ],
    mats.peachCeramic,
    24
  );
  amphora.position.set(-1.58, lowH, -2.26);
  lowGroup.add(amphora);

  // Orange round vase with golden pompom flowers
  const flowers = createPompomFlowerBouquet(mats.orangeCeramic);
  flowers.position.set(-1.14, lowH, -2.14);
  lowGroup.add(flowers);

  // Far-Right Mushroom Glowing Table Lamp
  const mushGroup = new THREE.Group();
  mushGroup.position.set(1.66, lowH, -2.15);

  const mushStem = createLatheVessel(
    [
      [0, 0],
      [0.075, 0],
      [0.045, 0.03],
      [0.025, 0.14],
      [0.035, 0.22],
    ],
    mats.creamCeramic,
    20
  );
  mushStem.name = 'interactive-mushroom-lamp';

  const mushDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.mushroomLampGlow
  );
  mushDome.position.y = 0.19;
  mushDome.name = 'interactive-mushroom-lamp';

  const mushLight = new THREE.PointLight(0xff7d3a, 1.15, 2.2, 1.7);
  mushLight.position.set(0, 0.24, 0.06);

  mushGroup.add(mushStem, mushDome, mushLight);
  lowGroup.add(mushGroup);

  // Far-Right Corner Potted Plant on Bookcase
  const rightPlant = createBroadLeafPlant({
    potMat: mats.creamCeramic,
    leafMat: mats.leafRich,
    leafLightMat: mats.leafLight,
    soilMat: mats.soil,
    potRadius: 0.125,
    potHeight: 0.18,
    leafCount: 13,
    leafHeight: 0.46,
    seed: 950,
  });
  rightPlant.position.set(2.08, lowH, -2.22);
  lowGroup.add(rightPlant);

  group.add(lowGroup);

  return {
    group,
    candleLight,
    mushroomLight: mushLight,
  };
}

