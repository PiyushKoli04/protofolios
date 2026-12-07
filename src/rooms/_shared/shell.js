// @ts-check
import * as THREE from 'three';
import { enableShadows } from '../../engine/helpers.js';

/**
 * Builds the cutaway room shell with clean lower/upper wall split (for overview low-wall mode),
 * optional left recessed niche or hallway doorway, brick corner pillar, 3x3 window, and rug.
 * @param {ReturnType<import('../../engine/materials.js').createMaterialPalette>} mats
 * @param {{ hasLeftNiche?: boolean, hasBrickPillar?: boolean, hasDoorOnLeft?: boolean }} [opts]
 */
export function buildCutawayShell(mats, opts = {}) {
  const hasLeftNiche = opts.hasLeftNiche ?? true;
  const hasDoorOnLeft = opts.hasDoorOnLeft ?? false;
  const hasBrickPillar = opts.hasBrickPillar ?? true;

  const group = new THREE.Group();
  const lowerWalls = new THREE.Group();
  const upperWalls = new THREE.Group();
  const cutawayCaps = new THREE.Group();
  cutawayCaps.visible = false;

  group.add(lowerWalls, upperWalls, cutawayCaps);

  const cutH = 1.46;
  const wallH = 3.45;
  const upperH = wallH - cutH;
  const wallT = 0.22;

  // 1. Cutaway Diorama Slab & Oak Hardwood Floor
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.16, 5.26), mats.dioramaSlab);
  baseSlab.position.set(-0.09, -0.082, -0.09);
  enableShadows(baseSlab, true, true);
  group.add(baseSlab);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.02, 0.016, 5.02), mats.oakFloor);
  floor.position.set(-0.01, -0.004, -0.01);
  floor.receiveShadow = true;
  floor.castShadow = false;
  group.add(floor);

  /**
   * Helper to add a wall block split cleanly at cutH = 1.46 so overview lowers walls cleanly.
   * @param {number} x
   * @param {number} z
   * @param {number} w
   * @param {number} d
   * @param {number} [maxH]
   */
  function addSplitWallBlock(x, z, w, d, maxH = wallH) {
    const lowH = Math.min(cutH, maxH);
    const low = new THREE.Mesh(new THREE.BoxGeometry(w, lowH, d), mats.plasterWall);
    low.position.set(x, lowH * 0.5, z);
    lowerWalls.add(enableShadows(low));

    if (maxH > cutH) {
      const topH = maxH - cutH;
      const up = new THREE.Mesh(new THREE.BoxGeometry(w, topH, d), mats.plasterWall);
      up.position.set(x, cutH + topH * 0.5, z);
      upperWalls.add(enableShadows(up));

      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, 0.03, d + 0.01), mats.plasterTrim);
      cap.position.set(x, cutH + 0.015, z);
      cutawayCaps.add(enableShadows(cap));
    }
  }

  // 2. Left Wall (X = -2.5 inner surface)
  if (hasLeftNiche) {
    addSplitWallBlock(-2.5 - wallT * 0.5, -0.64, wallT, 4.16);
    addSplitWallBlock(-2.5 - wallT * 0.5, 2.46, wallT, 0.16);

    const nicheTopH = wallH - 2.98;
    const leftNicheHeader = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, nicheTopH, 0.94),
      mats.plasterWall
    );
    leftNicheHeader.position.set(-2.5 - wallT * 0.5, 2.98 + nicheTopH * 0.5, 1.91);
    upperWalls.add(enableShadows(leftNicheHeader));

    // Back backing behind recessed niche split at cutH
    addSplitWallBlock(-2.695, 1.91, 0.05, 0.94, 2.98);
  } else if (hasDoorOnLeft) {
    // Wall up to doorway opening (Z = -2.72 .. +1.48)
    addSplitWallBlock(-2.5 - wallT * 0.5, -0.62, wallT, 4.2);
    // Front edge pillar past doorway (Z = +2.28 .. +2.54)
    addSplitWallBlock(-2.5 - wallT * 0.5, 2.41, wallT, 0.26);
    // Header above doorway (Z = +1.48 .. +2.28, Y = 2.15 .. 3.45)
    const doorHeadH = wallH - 2.15;
    const doorHeader = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, doorHeadH, 0.8),
      mats.plasterWall
    );
    doorHeader.position.set(-2.5 - wallT * 0.5, 2.15 + doorHeadH * 0.5, 1.88);
    upperWalls.add(enableShadows(doorHeader));
  } else {
    addSplitWallBlock(-2.5 - wallT * 0.5, -0.09, wallT, 5.26);
  }

  // 3. Right Wall (Z = -2.5 inner surface) built around real 3D window opening
  const winX1 = -0.72;
  const winX2 = 1.68;
  const winY1 = 1.46;
  const winY2 = 3.02;
  const winW = winX2 - winX1;
  const winH = winY2 - winY1;
  const winCenterX = (winX1 + winX2) * 0.5;
  const winCenterY = (winY1 + winY2) * 0.5;

  const rightSegLeftW = winX1 - -2.72;
  addSplitWallBlock(-2.72 + rightSegLeftW * 0.5, -2.5 - wallT * 0.5, rightSegLeftW, wallT);

  const rightSegRightW = 2.54 - winX2;
  addSplitWallBlock(winX2 + rightSegRightW * 0.5, -2.5 - wallT * 0.5, rightSegRightW, wallT);

  // Below window sill (Y = 0..1.46) stays cleanly in lowerWalls
  addSplitWallBlock(winCenterX, -2.5 - wallT * 0.5, winW, wallT, winY1);

  const rightTopH = wallH - winY2;
  const rightSegTop = new THREE.Mesh(
    new THREE.BoxGeometry(winW, rightTopH, wallT),
    mats.plasterWall
  );
  rightSegTop.position.set(winCenterX, winY2 + rightTopH * 0.5, -2.5 - wallT * 0.5);
  upperWalls.add(enableShadows(rightSegTop));

  // 4. Multi-pane 3x3 White Window Frame & Muntins (upperWalls)
  const windowGroup = new THREE.Group();
  const frameDepth = 0.24;
  const outerBar = 0.06;

  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(winW + 0.06, outerBar, frameDepth + 0.04),
    mats.windowFrame
  );
  sill.position.set(winCenterX, winY1 + outerBar * 0.5, -2.5 - wallT * 0.5 + 0.01);

  const head = new THREE.Mesh(new THREE.BoxGeometry(winW, outerBar, frameDepth), mats.windowFrame);
  head.position.set(winCenterX, winY2 - outerBar * 0.5, -2.5 - wallT * 0.5);

  const jambL = new THREE.Mesh(new THREE.BoxGeometry(outerBar, winH, frameDepth), mats.windowFrame);
  jambL.position.set(winX1 + outerBar * 0.5, winCenterY, -2.5 - wallT * 0.5);

  const jambR = new THREE.Mesh(new THREE.BoxGeometry(outerBar, winH, frameDepth), mats.windowFrame);
  jambR.position.set(winX2 - outerBar * 0.5, winCenterY, -2.5 - wallT * 0.5);

  windowGroup.add(sill, head, jambL, jambR);

  const muntinThick = 0.042;
  const muntinDepth = 0.07;
  for (let i = 1; i <= 2; i++) {
    const mx = winX1 + (winW * i) / 3;
    const vBar = new THREE.Mesh(
      new THREE.BoxGeometry(muntinThick, winH - outerBar * 1.5, muntinDepth),
      mats.windowFrame
    );
    vBar.position.set(mx, winCenterY, -2.5 - wallT * 0.5 + 0.02);
    windowGroup.add(vBar);

    const my = winY1 + (winH * i) / 3;
    const hBar = new THREE.Mesh(
      new THREE.BoxGeometry(winW - outerBar * 1.5, muntinThick, muntinDepth),
      mats.windowFrame
    );
    hBar.position.set(winCenterX, my, -2.5 - wallT * 0.5 + 0.02);
    windowGroup.add(hBar);
  }
  upperWalls.add(enableShadows(windowGroup, true, true));

  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(winW - 0.04, winH - 0.04),
    mats.windowSky
  );
  skyBackdrop.position.set(winCenterX, winCenterY, -2.725);
  skyBackdrop.castShadow = false;
  skyBackdrop.receiveShadow = false;
  upperWalls.add(skyBackdrop);

  // 5. Exposed Brick Corner Pillar + Plaster Cap (split at cutH)
  if (hasBrickPillar) {
    const pillarSize = 0.56;
    const brickH = 3.23;

    const brickLow = new THREE.Mesh(
      new THREE.BoxGeometry(pillarSize, cutH, pillarSize),
      mats.brick
    );
    brickLow.position.set(-2.5 + pillarSize * 0.5, cutH * 0.5, -2.5 + pillarSize * 0.5);
    lowerWalls.add(enableShadows(brickLow));

    const brickUpH = brickH - cutH;
    const brickUp = new THREE.Mesh(
      new THREE.BoxGeometry(pillarSize, brickUpH, pillarSize),
      mats.brick
    );
    brickUp.position.set(-2.5 + pillarSize * 0.5, cutH + brickUpH * 0.5, -2.5 + pillarSize * 0.5);
    upperWalls.add(enableShadows(brickUp));

    const pillarCapH = wallH - brickH;
    const pillarCap = new THREE.Mesh(
      new THREE.BoxGeometry(pillarSize + 0.02, pillarCapH, pillarSize + 0.02),
      mats.plasterTrim
    );
    pillarCap.position.set(
      -2.5 + pillarSize * 0.5,
      brickH + pillarCapH * 0.5,
      -2.5 + pillarSize * 0.5
    );
    upperWalls.add(enableShadows(pillarCap));

    const pillarCutCap = new THREE.Mesh(
      new THREE.BoxGeometry(pillarSize + 0.015, 0.03, pillarSize + 0.015),
      mats.plasterTrim
    );
    pillarCutCap.position.set(-2.5 + pillarSize * 0.5, cutH + 0.015, -2.5 + pillarSize * 0.5);
    cutawayCaps.add(enableShadows(pillarCutCap));
  }

  // 6. Soft Oatmeal Area Rug in center-front of room
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.016, 2.55), mats.rug);
  rug.position.set(0.18, 0.012, 0.42);
  rug.receiveShadow = true;
  rug.castShadow = false;
  group.add(rug);

  /**
   * Switches between full room height (for active room) and low cutaway walls (for overview/neighbor).
   * @param {boolean} lowCutaway
   */
  function setLowCutaway(lowCutaway) {
    upperWalls.visible = !lowCutaway;
    cutawayCaps.visible = lowCutaway;
  }

  // Unused helper variable guard
  void upperH;

  return {
    group,
    lowerWalls,
    upperWalls,
    windowCenter: new THREE.Vector3(winCenterX, winCenterY, -2.5),
    setLowCutaway,
  };
}
