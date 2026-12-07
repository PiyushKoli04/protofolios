// @ts-check
import * as THREE from 'three';
import { enableShadows, seededRng } from '../../engine/helpers.js';
import { createCubeBotFaceTexture } from '../../engine/textures.js';
import { createBroadLeafPlant } from '../_shared/plants.js';
import { createBookRow, createBookStack, createLatheVessel } from '../_shared/shelfKit.js';

/**
 * Builds an orange vase with golden pompom blooms.
 * @param {THREE.Material} vaseMat
 */
function createPompomFlowerBouquet(vaseMat) {
  const group = new THREE.Group();
  const rng = seededRng(412);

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
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, stemLen, 6), stemMat);
    stem.position.set(fx * 0.5, 0.14 + (fy - 0.14) * 0.5, fz * 0.5);
    stem.lookAt(fx, fy, fz);
    stem.rotateX(Math.PI * 0.5);
    group.add(stem);

    const bloomMat = new THREE.MeshStandardMaterial({
      color: bloomColors[idx % bloomColors.length],
      roughness: 0.85,
    });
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

/**
 * Builds the Lounge tall recessed bookcase, low walnut bookcase, plants, candle, and decor.
 * @param {ReturnType<import('../../engine/materials.js').createMaterialPalette>} mats
 * @param {{ hasLeftNiche?: boolean }} [opts]
 */
export function buildShelvesAndDecor(mats, opts = {}) {
  const hasLeftNiche = opts.hasLeftNiche ?? true;
  const group = new THREE.Group();
  const upperGroup = new THREE.Group();
  group.add(upperGroup);

  /** @type {THREE.PointLight | null} */
  let candleLight = null;

  if (hasLeftNiche) {
    // 1. Left Wall Recessed Tall Bookcase (split at Y=1.46 so overview hides upper cubbies cleanly)
    const nicheGroup = new THREE.Group();
    const nicheZMin = 1.44;
    const nicheZMax = 2.38;
    const nicheW = nicheZMax - nicheZMin;
    const nicheZMid = (nicheZMin + nicheZMax) * 0.5;
    const nicheXBack = -2.66;
    const nicheDepth = 0.21;
    const nicheXMid = nicheXBack + nicheDepth * 0.5;
    const boardT = 0.026;
    const cutH = 1.46;

    const backLow = new THREE.Mesh(new THREE.BoxGeometry(0.016, cutH, nicheW), mats.darkWalnut);
    backLow.position.set(nicheXBack, cutH * 0.5, nicheZMid);
    nicheGroup.add(enableShadows(backLow));

    const backUp = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 2.97 - cutH, nicheW),
      mats.darkWalnut
    );
    backUp.position.set(nicheXBack, cutH + (2.97 - cutH) * 0.5, nicheZMid);
    upperGroup.add(enableShadows(backUp));

    [-1, 1].forEach((s) => {
      const sideLow = new THREE.Mesh(
        new THREE.BoxGeometry(nicheDepth, cutH, boardT),
        mats.darkWalnut
      );
      sideLow.position.set(nicheXMid, cutH * 0.5, nicheZMid + s * (nicheW * 0.5 - boardT * 0.5));
      nicheGroup.add(enableShadows(sideLow));

      const sideUp = new THREE.Mesh(
        new THREE.BoxGeometry(nicheDepth, 2.97 - cutH, boardT),
        mats.darkWalnut
      );
      sideUp.position.set(
        nicheXMid,
        cutH + (2.97 - cutH) * 0.5,
        nicheZMid + s * (nicheW * 0.5 - boardT * 0.5)
      );
      upperGroup.add(enableShadows(sideUp));
    });

    const divLow = new THREE.Mesh(
      new THREE.BoxGeometry(nicheDepth - 0.01, cutH - 0.67, boardT),
      mats.darkWalnut
    );
    divLow.position.set(nicheXMid, 0.67 + (cutH - 0.67) * 0.5, nicheZMid);
    nicheGroup.add(enableShadows(divLow));

    const divUp = new THREE.Mesh(
      new THREE.BoxGeometry(nicheDepth - 0.01, 2.97 - cutH, boardT),
      mats.darkWalnut
    );
    divUp.position.set(nicheXMid, cutH + (2.97 - cutH) * 0.5, nicheZMid);
    upperGroup.add(enableShadows(divUp));

    [0.67, 1.24].forEach((sy) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(nicheDepth, boardT, nicheW), mats.darkWalnut);
      sh.position.set(nicheXMid, sy, nicheZMid);
      nicheGroup.add(enableShadows(sh));
    });

    [1.81, 2.38, 2.96].forEach((sy) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(nicheDepth, boardT, nicheW), mats.darkWalnut);
      sh.position.set(nicheXMid, sy, nicheZMid);
      upperGroup.add(enableShadows(sh));
    });

    [-1, 1].forEach((s) => {
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.64, nicheW * 0.48),
        mats.flutedWood
      );
      door.position.set(nicheXBack + nicheDepth - 0.012, 0.335, nicheZMid + s * (nicheW * 0.245));
      nicheGroup.add(enableShadows(door));
    });

    const colLeftZ = 2.13;
    const colRightZ = 1.69;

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
    upperGroup.add(sageVase);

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
    upperGroup.add(darkBottle);

    const candleJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.064, 0.17, 20),
      mats.candleGlow
    );
    candleJar.position.set(nicheXMid + 0.02, 1.823 + 0.085, colLeftZ);
    candleJar.name = 'interactive-candle';
    upperGroup.add(candleJar);

    candleLight = new THREE.PointLight(0xff7722, 1.2, 1.3, 1.8);
    candleLight.position.set(nicheXMid + 0.06, 1.97, colLeftZ);
    upperGroup.add(candleLight);

    const cubbyClock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.14), mats.whiteMatte);
    cubbyClock.position.set(nicheXMid + 0.02, 1.823 + 0.07, colRightZ);
    const cubbyClockDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 16),
      new THREE.MeshStandardMaterial({ color: 0x262426, roughness: 0.5 })
    );
    cubbyClockDial.rotation.y = Math.PI * 0.5;
    cubbyClockDial.position.set(nicheXMid + 0.046, 1.823 + 0.07, colRightZ);
    upperGroup.add(enableShadows(cubbyClock), cubbyClockDial);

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

    const cubbyStack = createBookStack(mats.pageMat, 4, 0.22, 0.15, 211);
    cubbyStack.position.set(nicheXMid + 0.01, 1.253, colRightZ);
    nicheGroup.add(cubbyStack);

    const cubbyBooksL = createBookRow(mats.pageMat, 5, 0.24, 0.22, 0.15, 222);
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
  }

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
  floorPlant.position.set(hasLeftNiche ? -2.02 : -1.85, 0, hasLeftNiche ? 1.92 : 2.15);
  group.add(floorPlant);

  // 2. Right Wall Long Low Walnut Bookcase
  const lowGroup = new THREE.Group();
  const lowXMin = -1.92;
  const lowXMax = 2.38;
  const lowW = lowXMax - lowXMin;
  const lowXMid = (lowXMin + lowXMax) * 0.5;
  const lowD = 0.54;
  const lowZMid = -2.49 + lowD * 0.5;
  const lowH = 0.92;
  const t = 0.036;

  [t * 0.5, lowH * 0.5, lowH - t * 0.5].forEach((py) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(lowW, t, lowD), mats.walnut);
    plank.position.set(lowXMid, py, lowZMid);
    lowGroup.add(enableShadows(plank));
  });

  const lowBack = new THREE.Mesh(new THREE.BoxGeometry(lowW, lowH, 0.02), mats.darkWalnut);
  lowBack.position.set(lowXMid, lowH * 0.5, -2.48);
  lowGroup.add(enableShadows(lowBack));

  const colW = (lowW - t) / 4;
  for (let c = 0; c <= 4; c++) {
    const vx = lowXMin + t * 0.5 + c * colW;
    const vert = new THREE.Mesh(new THREE.BoxGeometry(t, lowH - t * 2, lowD), mats.walnut);
    vert.position.set(vx, lowH * 0.5, lowZMid);
    lowGroup.add(enableShadows(vert));
  }

  const topCubbyY = lowH * 0.5 + t * 0.5;
  const botCubbyY = t;
  const colCenters = [0, 1, 2, 3].map((c) => lowXMin + t * 0.5 + (c + 0.5) * colW);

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

  const b0Stack = createBookStack(mats.pageMat, 3, 0.24, 0.18, 301);
  b0Stack.position.set(colCenters[0] + 0.18, botCubbyY, lowZMid + 0.04);
  lowGroup.add(b0Stack);

  const t0Books = createBookRow(mats.pageMat, 12, 0.65, 0.29, 0.2, 310);
  t0Books.position.set(colCenters[0] - 0.36, topCubbyY, lowZMid + 0.04);
  lowGroup.add(t0Books);

  const t1Stack = createBookStack(mats.pageMat, 3, 0.26, 0.19, 320);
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

  const b1Books = createBookRow(mats.pageMat, 13, 0.72, 0.29, 0.2, 330);
  b1Books.position.set(colCenters[1] - 0.38, botCubbyY, lowZMid + 0.04);
  lowGroup.add(b1Books);

  const b2Books = createBookRow(mats.pageMat, 12, 0.68, 0.28, 0.2, 340);
  b2Books.position.set(colCenters[2] - 0.36, botCubbyY, lowZMid + 0.04);
  lowGroup.add(b2Books);

  const t2Stack = createBookStack(mats.pageMat, 4, 0.24, 0.18, 350);
  t2Stack.position.set(colCenters[2] + 0.14, topCubbyY, lowZMid + 0.03);
  lowGroup.add(t2Stack);

  const t3Books = createBookRow(mats.pageMat, 6, 0.32, 0.26, 0.18, 360);
  t3Books.position.set(colCenters[3] - 0.34, topCubbyY, lowZMid + 0.04);
  lowGroup.add(t3Books);

  const b3Stack = createBookStack(mats.pageMat, 3, 0.25, 0.18, 370);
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

  const flowers = createPompomFlowerBouquet(mats.orangeCeramic);
  flowers.position.set(-1.14, lowH, -2.14);
  lowGroup.add(flowers);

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
    upperGroup,
    candleLight,
    mushroomLight: mushLight,
  };
}
