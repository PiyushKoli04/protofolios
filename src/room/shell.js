// @ts-check
import * as THREE from 'three';
import { enableShadows } from './helpers.js';

/**
 * Builds the cutaway room shell, brick pillar, 3x3 window, and rug.
 * @param {ReturnType<import('../materials.js').createMaterialPalette>} mats
 */
export function buildRoomShell(mats) {
  const group = new THREE.Group();
  const wallH = 3.45;
  const wallT = 0.22;

  // 1. Cutaway Diorama Slab & Oak Hardwood Floor
  const baseSlab = new THREE.Mesh(
    new THREE.BoxGeometry(5.26, 0.16, 5.26),
    mats.dioramaSlab
  );
  baseSlab.position.set(-0.09, -0.082, -0.09);
  enableShadows(baseSlab, true, true);
  group.add(baseSlab);

  // Subtle cream baseboard outer trim lip on exposed front sides
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(5.02, 0.016, 5.02),
    mats.oakFloor
  );
  floor.position.set(-0.01, -0.004, -0.01);
  floor.receiveShadow = true;
  floor.castShadow = false;
  group.add(floor);

  // 2. Left Wall (X = -2.5 inner surface) with recessed tall bookcase niche (Z = 1.44 .. 2.38)
  const leftMain = new THREE.Mesh(
    new THREE.BoxGeometry(wallT, wallH, 4.16),
    mats.plasterWall
  );
  leftMain.position.set(-2.5 - wallT * 0.5, wallH * 0.5, -0.64);
  group.add(enableShadows(leftMain));

  // Front edge pillar next to niche (Z = 2.38 .. 2.54)
  const leftFrontPillar = new THREE.Mesh(
    new THREE.BoxGeometry(wallT, wallH, 0.16),
    mats.plasterWall
  );
  leftFrontPillar.position.set(-2.5 - wallT * 0.5, wallH * 0.5, 2.46);
  group.add(enableShadows(leftFrontPillar));

  // Header above recessed niche (Z = 1.44 .. 2.38, Y = 2.98 .. 3.45)
  const nicheTopH = wallH - 2.98;
  const leftNicheHeader = new THREE.Mesh(
    new THREE.BoxGeometry(wallT, nicheTopH, 0.94),
    mats.plasterWall
  );
  leftNicheHeader.position.set(-2.5 - wallT * 0.5, 2.98 + nicheTopH * 0.5, 1.91);
  group.add(enableShadows(leftNicheHeader));

  // Back backing behind recessed niche (X = -2.72 .. -2.68)
  const leftNicheBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 2.98, 0.94),
    mats.plasterWall
  );
  leftNicheBack.position.set(-2.695, 2.98 * 0.5, 1.91);
  group.add(enableShadows(leftNicheBack));

  // 3. Right Wall (Z = -2.5 inner surface) built around real 3D window opening
  // Window opening: X in [-0.72, 1.68], Y in [1.46, 3.02]
  const winX1 = -0.72;
  const winX2 = 1.68;
  const winY1 = 1.46;
  const winY2 = 3.02;
  const winW = winX2 - winX1;
  const winH = winY2 - winY1;
  const winCenterX = (winX1 + winX2) * 0.5;
  const winCenterY = (winY1 + winY2) * 0.5;

  // Left segment of right wall: X in [-2.72, -0.72]
  const rightSegLeftW = winX1 - -2.72;
  const rightSegLeft = new THREE.Mesh(
    new THREE.BoxGeometry(rightSegLeftW, wallH, wallT),
    mats.plasterWall
  );
  rightSegLeft.position.set(-2.72 + rightSegLeftW * 0.5, wallH * 0.5, -2.5 - wallT * 0.5);
  group.add(enableShadows(rightSegLeft));

  // Right segment of right wall: X in [1.68, 2.54]
  const rightSegRightW = 2.54 - winX2;
  const rightSegRight = new THREE.Mesh(
    new THREE.BoxGeometry(rightSegRightW, wallH, wallT),
    mats.plasterWall
  );
  rightSegRight.position.set(winX2 + rightSegRightW * 0.5, wallH * 0.5, -2.5 - wallT * 0.5);
  group.add(enableShadows(rightSegRight));

  // Below window: Y in [0, 1.46]
  const rightSegBottom = new THREE.Mesh(
    new THREE.BoxGeometry(winW, winY1, wallT),
    mats.plasterWall
  );
  rightSegBottom.position.set(winCenterX, winY1 * 0.5, -2.5 - wallT * 0.5);
  group.add(enableShadows(rightSegBottom));

  // Above window: Y in [3.02, 3.45]
  const rightTopH = wallH - winY2;
  const rightSegTop = new THREE.Mesh(
    new THREE.BoxGeometry(winW, rightTopH, wallT),
    mats.plasterWall
  );
  rightSegTop.position.set(winCenterX, winY2 + rightTopH * 0.5, -2.5 - wallT * 0.5);
  group.add(enableShadows(rightSegTop));

  // 4. Multi-pane 3x3 White Window Frame & Muntins (casts real grid shadow!)
  const windowGroup = new THREE.Group();
  const frameDepth = 0.24;
  const outerBar = 0.06;

  // Outer perimeter bars
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(winW + 0.06, outerBar, frameDepth + 0.04),
    mats.windowFrame
  );
  sill.position.set(winCenterX, winY1 + outerBar * 0.5, -2.5 - wallT * 0.5 + 0.01);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(winW, outerBar, frameDepth),
    mats.windowFrame
  );
  head.position.set(winCenterX, winY2 - outerBar * 0.5, -2.5 - wallT * 0.5);

  const jambL = new THREE.Mesh(
    new THREE.BoxGeometry(outerBar, winH, frameDepth),
    mats.windowFrame
  );
  jambL.position.set(winX1 + outerBar * 0.5, winCenterY, -2.5 - wallT * 0.5);

  const jambR = new THREE.Mesh(
    new THREE.BoxGeometry(outerBar, winH, frameDepth),
    mats.windowFrame
  );
  jambR.position.set(winX2 - outerBar * 0.5, winCenterY, -2.5 - wallT * 0.5);

  windowGroup.add(sill, head, jambL, jambR);

  // Inner 3x3 muntin grid (2 vertical, 2 horizontal)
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
  group.add(enableShadows(windowGroup, true, true));

  // Glowing golden sky pane just behind the window (never casts shadow so sunlight enters cleanly!)
  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(winW - 0.04, winH - 0.04),
    mats.windowSky
  );
  skyBackdrop.position.set(winCenterX, winCenterY, -2.725);
  skyBackdrop.rotation.y = 0; // faces +Z into the room
  skyBackdrop.castShadow = false;
  skyBackdrop.receiveShadow = false;
  group.add(skyBackdrop);

  // 5. Exposed Brick Corner Pillar + Plaster Cap
  const pillarSize = 0.56;
  const brickH = 3.23;
  const brickPillar = new THREE.Mesh(
    new THREE.BoxGeometry(pillarSize, brickH, pillarSize),
    mats.brick
  );
  brickPillar.position.set(-2.5 + pillarSize * 0.5, brickH * 0.5, -2.5 + pillarSize * 0.5);
  group.add(enableShadows(brickPillar));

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
  group.add(enableShadows(pillarCap));

  // 6. Soft Oatmeal Area Rug in center-front of room
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.016, 2.55),
    mats.rug
  );
  rug.position.set(0.18, 0.012, 0.42);
  rug.receiveShadow = true;
  rug.castShadow = false;
  group.add(rug);

  return {
    group,
    windowCenter: new THREE.Vector3(winCenterX, winCenterY, -2.5),
  };
}

