// @ts-check
import * as THREE from 'three';
import { enableShadows, mergeStaticMeshes } from '../../engine/helpers.js';

/**
 * Builds an ergonomic mesh office chair with merged geometry for minimal draw calls.
 * @param {ReturnType<import('../../engine/materials.js').createMaterialPalette>} mats
 */
export function buildErgonomicChair(mats) {
  const chair = new THREE.Group();

  const casterMat = new THREE.MeshStandardMaterial({ color: 0x262527, roughness: 0.55 });
  const armPadMat = new THREE.MeshStandardMaterial({ color: 0xb09f8d, roughness: 0.65 });

  /** @type {THREE.Mesh[]} */
  const chromeMeshes = [];
  /** @type {THREE.Mesh[]} */
  const casterMeshes = [];
  /** @type {THREE.Mesh[]} */
  const frameMeshes = [];
  /** @type {THREE.Mesh[]} */
  const padMeshes = [];

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.06, 18), mats.chrome);
  hub.position.y = 0.11;
  const lift = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.34, 16), mats.chrome);
  lift.position.y = 0.29;
  chromeMeshes.push(hub, lift);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = angle;

    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.026, 0.31), mats.chrome);
    spoke.position.set(0, 0.095, 0.155);
    spoke.rotation.x = 0.12;
    pivot.add(spoke);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.028, 12), casterMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(0, 0.028, 0.29);
    pivot.add(wheel);

    pivot.updateMatrixWorld(true);
    spoke.applyMatrix4(pivot.matrixWorld);
    wheel.applyMatrix4(pivot.matrixWorld);
    chromeMeshes.push(spoke);
    casterMeshes.push(wheel);
  }

  const mech = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.24), mats.chairFrame);
  mech.position.set(0, 0.45, 0.02);
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.052, 0.47), mats.chairFrame);
  seatBase.position.set(0, 0.495, 0);
  frameMeshes.push(mech, seatBase);

  const seatMeshTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.038, 0.43), mats.chairMesh);
  seatMeshTop.position.set(0, 0.52, -0.01);
  const frontLip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.47, 14),
    mats.chairMesh
  );
  frontLip.rotation.z = Math.PI * 0.5;
  frontLip.position.set(0, 0.506, -0.22);

  [-1, 1].forEach((side) => {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.22, 0.48, 0.06),
      new THREE.Vector3(side * 0.28, 0.5, 0.05),
      new THREE.Vector3(side * 0.28, 0.72, 0.02),
    ]);
    const armSupport = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, 12, 0.018, 8, false),
      mats.chairFrame
    );
    frameMeshes.push(armSupport);

    const armPad = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.028, 0.25), armPadMat);
    armPad.position.set(side * 0.28, 0.735, -0.02);
    padMeshes.push(armPad);
  });

  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.47, 0.08),
    new THREE.Vector3(0, 0.52, 0.25),
    new THREE.Vector3(0, 0.84, 0.29),
    new THREE.Vector3(0, 1.12, 0.25),
  ]);
  const spine = new THREE.Mesh(
    new THREE.TubeGeometry(spineCurve, 14, 0.024, 8, false),
    mats.chairFrame
  );
  const backFrameCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.21, 0.63, 0.22),
    new THREE.Vector3(-0.24, 0.88, 0.24),
    new THREE.Vector3(-0.18, 1.12, 0.22),
    new THREE.Vector3(0, 1.15, 0.23),
    new THREE.Vector3(0.18, 1.12, 0.22),
    new THREE.Vector3(0.24, 0.88, 0.24),
    new THREE.Vector3(0.21, 0.63, 0.22),
  ]);
  const backFrame = new THREE.Mesh(
    new THREE.TubeGeometry(backFrameCurve, 24, 0.02, 8, false),
    mats.chairFrame
  );
  const lumbarBar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.026), mats.chairFrame);
  lumbarBar.position.set(0, 0.72, 0.25);
  const headStem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.024), mats.chairFrame);
  headStem.position.set(0, 1.2, 0.23);
  const headRestFrame = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.13, 0.034), mats.chairFrame);
  headRestFrame.position.set(0, 1.31, 0.21);
  headRestFrame.rotation.x = 0.18;
  frameMeshes.push(spine, backFrame, lumbarBar, headStem, headRestFrame);

  const backMeshGeo = new THREE.PlaneGeometry(0.41, 0.48, 12, 10);
  const bPos = backMeshGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const curveZ = -Math.pow(x / 0.21, 2) * 0.032 + Math.sin((y / 0.24) * 1.4) * 0.015;
    bPos.setZ(i, curveZ);
  }
  backMeshGeo.computeVertexNormals();
  const backMeshMat = mats.chairMesh.clone();
  backMeshMat.side = THREE.DoubleSide;
  const backPanel = new THREE.Mesh(backMeshGeo, backMeshMat);
  backPanel.position.set(0, 0.89, 0.245);

  const headRestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.038), mats.chairMesh);
  headRestMesh.position.set(0, 1.31, 0.205);
  headRestMesh.rotation.x = 0.18;

  chair.add(
    mergeStaticMeshes(chromeMeshes, mats.chrome),
    mergeStaticMeshes(casterMeshes, casterMat),
    mergeStaticMeshes(frameMeshes, mats.chairFrame),
    mergeStaticMeshes(padMeshes, armPadMat),
    mergeStaticMeshes([seatMeshTop, frontLip, headRestMesh], mats.chairMesh),
    backPanel
  );

  chair.position.set(-0.76, 0.016, -0.22);
  chair.rotation.y = Math.PI * 0.5 - 0.24;

  return enableShadows(chair);
}
