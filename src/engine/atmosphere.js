// @ts-check
import * as THREE from 'three';
import { createRadialGlowTexture, createStudioBackdropTexture } from './textures.js';
import { disposeObject3D, seededRng } from './helpers.js';

/**
 * Global House & Active-Room Atmosphere Rig.
 * Maintains ONE shadow-casting directional sun, hemisphere & rim fill lights,
 * volumetric sunbeam & dust motes positioned on the active room, and studio backdrop.
 * @param {THREE.Scene} scene
 */
export function createHouseAtmosphere(scene) {
  const group = new THREE.Group();
  const studioBackdrop = createStudioBackdropTexture();
  scene.background = studioBackdrop.texture;

  // 1. Primary Window Sunlight (follows active room or widens across house overview)
  const sunLight = new THREE.DirectionalLight(0xffd79e, 3.1);
  sunLight.position.set(0.75, 6.6, -7.5);
  sunLight.target.position.set(0.0, 1.2, 0.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1.5;
  sunLight.shadow.camera.far = 26;
  sunLight.shadow.camera.left = -4.8;
  sunLight.shadow.camera.right = 4.8;
  sunLight.shadow.camera.top = 4.8;
  sunLight.shadow.camera.bottom = -4.8;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.016;
  group.add(sunLight, sunLight.target);

  // 2. Warm Global Hemisphere Bounce
  const hemiLight = new THREE.HemisphereLight(0xffe9ca, 0x7a624a, 0.78);
  group.add(hemiLight);

  // 3. Soft Isometric Front-Left Rim Fill
  const fillLight = new THREE.DirectionalLight(0xffe5c4, 0.42);
  fillLight.position.set(-5.0, 4.5, 5.5);
  group.add(fillLight);

  // 4. Active-Room Window Portal Bounce Light
  const windowBounce = new THREE.PointLight(0xffcf8b, 1.85, 6.2, 1.5);
  windowBounce.position.set(0.48, 2.24, -1.95);
  group.add(windowBounce);

  // 5. Subtle Translucent Volumetric Sunbeam Shafts (local to active room)
  const activeEffectGroup = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffdf9e,
    transparent: true,
    opacity: 0.042,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const beamDir = new THREE.Vector3(0.5 - 1.0, 2.2 - 5.8, -2.5 - -7.5).normalize();
  const beamGeo = new THREE.CylinderGeometry(0.95, 1.55, 4.2, 16, 1, true);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0.48, 2.24, -2.5).addScaledVector(beamDir, 2.0);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamDir);
  activeEffectGroup.add(beam);

  // 6. Floating Warm Dust Motes drifting gently in the sunbeams
  const moteCount = 85;
  const rng = seededRng(2026);
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = -1.6 + rng() * 3.4;
    motePositions[i * 3 + 1] = 0.4 + rng() * 2.5;
    motePositions[i * 3 + 2] = -2.2 + rng() * 3.6;
    moteSeeds[i * 3] = rng() * Math.PI * 2;
    moteSeeds[i * 3 + 1] = 0.25 + rng() * 0.55;
    moteSeeds[i * 3 + 2] = 0.02 + rng() * 0.04;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteTex = createRadialGlowTexture('rgba(255, 236, 194, 0.95)', 'rgba(255, 226, 168, 0)');
  const moteMat = new THREE.PointsMaterial({
    size: 0.055,
    map: moteTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  activeEffectGroup.add(dustMotes);

  // 7. Studio Ground Shadow Catcher + Subtle Warm Reflection under Diorama
  const studioGround = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 54),
    new THREE.ShadowMaterial({ opacity: 0.22 })
  );
  studioGround.rotation.x = -Math.PI * 0.5;
  studioGround.position.y = -0.165;
  studioGround.receiveShadow = true;
  group.add(studioGround);

  const glowTex = createRadialGlowTexture('rgba(255, 224, 178, 0.42)', 'rgba(255, 224, 178, 0)');
  const reflectionGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  reflectionGlow.rotation.x = -Math.PI * 0.5;
  reflectionGlow.position.set(-0.2, -0.168, 0.2);
  activeEffectGroup.add(reflectionGlow);

  const streakMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const streak1 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.42), streakMat);
  streak1.rotation.x = -Math.PI * 0.5;
  streak1.rotation.z = -0.25;
  streak1.position.set(-1.3, -0.162, 3.25);

  const streak2 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.34), streakMat);
  streak2.rotation.x = -Math.PI * 0.5;
  streak2.rotation.z = -0.25;
  streak2.position.set(-1.55, -0.162, 3.85);
  activeEffectGroup.add(streak1, streak2);

  group.add(activeEffectGroup);
  scene.add(group);

  const MOODS = {
    golden: {
      bgTop: '#c4c2aa',
      bgMid: '#a3a089',
      bgBot: '#84816d',
      sunColor: 0xffd79e,
      sunIntensity: 3.1,
      hemiSky: 0xffe9ca,
      hemiGround: 0x7a624a,
      hemiIntensity: 0.78,
      fillIntensity: 0.42,
      windowSkyColor: 0xffd28a,
      windowSkyEmissive: 2.35,
      windowBounceColor: 0xffcf8b,
      windowBounceIntensity: 1.85,
      beamOpacity: 0.042,
      moteOpacity: 0.55,
      lampBoost: 1.0,
    },
    sunset: {
      bgTop: '#9c7d78',
      bgMid: '#6e575c',
      bgBot: '#463842',
      sunColor: 0xff8947,
      sunIntensity: 2.55,
      hemiSky: 0xffb388,
      hemiGround: 0x5c3e3a,
      hemiIntensity: 0.55,
      fillIntensity: 0.32,
      windowSkyColor: 0xff7b42,
      windowSkyEmissive: 2.15,
      windowBounceColor: 0xff9254,
      windowBounceIntensity: 1.45,
      beamOpacity: 0.055,
      moteOpacity: 0.65,
      lampBoost: 1.25,
    },
    night: {
      bgTop: '#2a3348',
      bgMid: '#1d2232',
      bgBot: '#121520',
      sunColor: 0x8ea8e6,
      sunIntensity: 0.9,
      hemiSky: 0x6278ad,
      hemiGround: 0x3b2c24,
      hemiIntensity: 0.34,
      fillIntensity: 0.22,
      windowSkyColor: 0x51689e,
      windowSkyEmissive: 0.85,
      windowBounceColor: 0x7f9bd8,
      windowBounceIntensity: 0.65,
      beamOpacity: 0.015,
      moteOpacity: 0.25,
      lampBoost: 1.65,
    },
  };

  /** @type {'golden' | 'sunset' | 'night'} */
  let currentMood = 'golden';
  let lampsOn = true;
  let isOverview = false;
  /** @type {ReturnType<import('../rooms/lounge/index.js').build> | null} */
  let activeRoom = null;

  function applyMoodToScene() {
    const m = MOODS[currentMood];
    sunLight.color.setHex(m.sunColor);
    sunLight.intensity = isOverview ? Math.max(m.sunIntensity * 0.95, 1.35) : m.sunIntensity;
    hemiLight.color.setHex(m.hemiSky);
    hemiLight.groundColor.setHex(m.hemiGround);
    hemiLight.intensity = isOverview ? Math.max(m.hemiIntensity, 0.62) : m.hemiIntensity;
    fillLight.intensity = m.fillIntensity;

    windowBounce.color.setHex(m.windowBounceColor);
    windowBounce.intensity = isOverview ? 0 : m.windowBounceIntensity;

    beamMat.opacity = isOverview ? 0 : m.beamOpacity;
    moteMat.opacity = isOverview ? 0 : m.moteOpacity;

    const appEl = document.getElementById('app');
    if (appEl) {
      appEl.style.background = `radial-gradient(circle at 62% 34%, ${m.bgTop} 0%, ${m.bgMid} 45%, ${m.bgBot} 100%)`;
    }
    studioBackdrop.updateColors(m.bgTop, m.bgMid, m.bgBot);

    if (activeRoom) {
      activeRoom.applyLighting(m, lampsOn, isOverview);
    }
  }

  /**
   * Focuses lighting & shadow frustum onto a single active room.
   * @param {ReturnType<import('../rooms/lounge/index.js').build>} room
   * @param {[number, number, number]} worldPos
   */
  function focusRoom(room, worldPos) {
    isOverview = false;
    activeRoom = room;
    activeEffectGroup.visible = true;
    activeEffectGroup.position.set(worldPos[0], worldPos[1], worldPos[2]);

    sunLight.position.set(worldPos[0] + 0.75, 6.6, worldPos[2] - 7.5);
    sunLight.target.position.set(worldPos[0], 1.2, worldPos[2]);
    sunLight.shadow.camera.left = -4.8;
    sunLight.shadow.camera.right = 4.8;
    sunLight.shadow.camera.top = 4.8;
    sunLight.shadow.camera.bottom = -4.8;
    sunLight.shadow.camera.updateProjectionMatrix();

    windowBounce.position.set(worldPos[0] + 0.48, 2.24, worldPos[2] - 1.95);
    studioGround.position.set(worldPos[0], -0.165, worldPos[2]);

    applyMoodToScene();
  }

  /**
   * Focuses lighting & shadow frustum across the entire house overview.
   * @param {[number, number, number]} center
   * @param {number} [halfExtent]
   */
  function focusOverview(center, halfExtent = 8.5) {
    isOverview = true;
    activeRoom = null;
    activeEffectGroup.visible = false;

    sunLight.position.set(center[0] + 2.5, 9.5, center[2] - 9.5);
    sunLight.target.position.set(center[0], 0.8, center[2]);
    sunLight.shadow.camera.left = -halfExtent;
    sunLight.shadow.camera.right = halfExtent;
    sunLight.shadow.camera.top = halfExtent;
    sunLight.shadow.camera.bottom = -halfExtent;
    sunLight.shadow.camera.updateProjectionMatrix();

    studioGround.position.set(center[0], -0.165, center[2]);
    applyMoodToScene();
  }

  /** @param {string} moodName */
  function setMood(moodName) {
    if (moodName === 'golden' || moodName === 'sunset' || moodName === 'night') {
      currentMood = moodName;
      applyMoodToScene();
    }
  }

  /** @param {boolean} enabled */
  function setLampsEnabled(enabled) {
    lampsOn = enabled;
    applyMoodToScene();
  }

  /** @param {number} elapsed */
  function update(elapsed) {
    if (activeRoom && lampsOn && !isOverview && activeRoom.lights.candleLight) {
      const boost = MOODS[currentMood].lampBoost;
      const flicker = 1.0 + Math.sin(elapsed * 5.2) * 0.06 + Math.sin(elapsed * 11.7) * 0.04;
      activeRoom.lights.candleLight.intensity = 1.2 * boost * flicker;
    }

    if (!isOverview) {
      const posAttr = moteGeo.attributes.position;
      for (let i = 0; i < moteCount; i++) {
        const phase = moteSeeds[i * 3];
        const speed = moteSeeds[i * 3 + 1];
        const amp = moteSeeds[i * 3 + 2];
        const y = posAttr.getY(i) + Math.sin(elapsed * speed + phase) * amp * 0.03;
        const x = posAttr.getX(i) + Math.cos(elapsed * speed * 0.8 + phase) * amp * 0.025;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    }
  }

  function getCurrentMoodConfig() {
    return MOODS[currentMood];
  }

  function dispose() {
    sunLight.shadow.map?.dispose();
    studioBackdrop.texture.dispose();
    scene.background = null;
    disposeObject3D(group);
    scene.remove(group);
  }

  applyMoodToScene();

  return {
    group,
    focusRoom,
    focusOverview,
    setMood,
    setLampsEnabled,
    isLampsEnabled: () => lampsOn,
    getMood: () => currentMood,
    getCurrentMoodConfig,
    update,
    dispose,
  };
}
