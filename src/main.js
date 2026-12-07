// @ts-check
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createMaterialPalette } from './materials.js';
import { buildRoomShell } from './room/shell.js';
import { buildDeskArea } from './room/deskArea.js';
import { buildErgonomicChair } from './room/chair.js';
import { buildShelvesAndDecor } from './room/shelvesAndDecor.js';
import { buildAtmosphere } from './room/atmosphere.js';

/** @type {any} */ (window).__LOBBY_BOOTED__ = true;

const loadingScreenEl = document.getElementById('loading-screen');
const loadingStatusEl = document.getElementById('loading-status');
const loadingBarEl = document.getElementById('loading-bar');
const loadingHelpEl = document.getElementById('loading-help');

/**
 * Updates the loading overlay progress and status message.
 * @param {number} pct
 * @param {string} message
 */
function setLoadingProgress(pct, message) {
  if (loadingBarEl) {
    loadingBarEl.style.width = `${pct}%`;
  }
  if (loadingStatusEl) {
    loadingStatusEl.textContent = message;
  }
}

/**
 * Displays a friendly startup error inside the loading overlay.
 * @param {unknown} err
 */
function showLoadingError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  if (loadingStatusEl) {
    loadingStatusEl.textContent = 'Could not start WebGL 3D studio.';
  }
  if (loadingHelpEl) {
    loadingHelpEl.hidden = false;
    loadingHelpEl.textContent = msg;
  }
  if (loadingBarEl) {
    loadingBarEl.style.width = '100%';
    loadingBarEl.style.background = '#e87a64';
  }
}

function hideLoadingScreen() {
  if (loadingScreenEl) {
    loadingScreenEl.classList.add('is-hidden');
  }
}

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene-canvas'));

try {
  setLoadingProgress(25, 'Initializing WebGL studio...');

  // 1. Renderer setup with ACESFilmicToneMapping & soft shadow maps
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  // 2. Scene & Subtle Warm IBL Environment
  const scene = new THREE.Scene();
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.38;

  // 3. Isometric-feel Narrow-FOV Camera & Orbit Controls
  const camera = new THREE.PerspectiveCamera(27, window.innerWidth / window.innerHeight, 0.1, 80);
  const defaultAspectBoost = window.innerWidth < window.innerHeight ? 1.38 : 1.0;
  camera.position.set(
    7.8 * defaultAspectBoost,
    6.35 * defaultAspectBoost,
    7.8 * defaultAspectBoost
  );

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(-0.1, 1.32, -0.1);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 2.8;
  controls.maxDistance = 22;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minAzimuthAngle = -0.55;
  controls.maxAzimuthAngle = Math.PI * 0.49;
  controls.update();

  setLoadingProgress(55, 'Crafting furniture & textures...');

  // 4. Build Cozy Room Diorama
  const mats = createMaterialPalette();
  const roomRoot = new THREE.Group();
  scene.add(roomRoot);

  const shell = buildRoomShell(mats);
  const desk = buildDeskArea(mats);
  const chair = buildErgonomicChair(mats);
  const decor = buildShelvesAndDecor(mats);

  roomRoot.add(shell.group, desk.group, chair, decor.group);

  const lightsRegistry = {
    deskLampLight: desk.deskLampLight,
    mushroomLight: decor.mushroomLight,
    candleLight: decor.candleLight,
    ledLights: desk.ledLights,
  };

  setLoadingProgress(82, 'Setting warm sunlight & bloom...');
  const atmosphere = buildAtmosphere(scene, mats, lightsRegistry);

  // 5. Post-Processing Pipeline (Bloom for window sun, lamps, candle & LEDs)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.34, // strength
    0.65, // radius
    0.86 // threshold so only emissive lights & bright sun glow
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // 6. Camera Presets & Smooth Glide
  const CAMERA_PRESETS = {
    isometric: {
      pos: new THREE.Vector3(
        7.8 * defaultAspectBoost,
        6.35 * defaultAspectBoost,
        7.8 * defaultAspectBoost
      ),
      target: new THREE.Vector3(-0.1, 1.32, -0.1),
    },
    desk: {
      pos: new THREE.Vector3(1.55, 2.08, 2.25),
      target: new THREE.Vector3(-1.95, 1.24, -0.34),
    },
    window: {
      pos: new THREE.Vector3(-1.35, 2.15, 2.75),
      target: new THREE.Vector3(0.38, 1.25, -1.95),
    },
    nook: {
      pos: new THREE.Vector3(2.15, 2.05, 3.65),
      target: new THREE.Vector3(-2.15, 1.48, 1.85),
    },
  };

  let cameraTransition = null;

  /**
   * Smoothly animates camera and target to a named preset.
   * @param {string} viewKey
   */
  function flyToView(viewKey) {
    const preset = CAMERA_PRESETS[viewKey];
    if (!preset) return;
    cameraTransition = {
      startPos: camera.position.clone(),
      endPos: preset.pos.clone(),
      startTarget: controls.target.clone(),
      endTarget: preset.target.clone(),
      progress: 0,
    };
  }

  // Cancel preset glide if user manually grabs the camera
  controls.addEventListener('start', () => {
    cameraTransition = null;
  });

  // 7. Toast Feedback Helper
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  /**
   * Displays a temporary status pill toast.
   * @param {string} msg
   */
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 1800);
  }

  // 8. Interactive Raycasting on Room Props
  const raycaster = new THREE.Raycaster();
  const pointerDownPos = new THREE.Vector2();
  const pointerNDC = new THREE.Vector2();

  let deskLampIndividuallyOn = true;
  let mushroomIndividuallyOn = true;
  let candleIndividuallyOn = true;

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownPos.set(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerup', (e) => {
    const dragDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dragDist > 6) return; // ignore orbit drags

    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(roomRoot.children, true);
    const interactive = hits.find((h) => h.object.name && h.object.name.startsWith('interactive-'));
    if (!interactive) return;

    const name = interactive.object.name;
    if (name === 'interactive-monitor') {
      desk.monitorController.toggleTheme();
      showToast('Switched monitor wallpaper');
    } else if (name === 'interactive-desk-lamp') {
      deskLampIndividuallyOn = !deskLampIndividuallyOn;
      desk.deskLampLight.visible = deskLampIndividuallyOn;
      mats.deskLampGlow.emissiveIntensity = deskLampIndividuallyOn ? 2.6 : 0.05;
      showToast(`Desk lamp ${deskLampIndividuallyOn ? 'on' : 'off'}`);
    } else if (name === 'interactive-mushroom-lamp') {
      mushroomIndividuallyOn = !mushroomIndividuallyOn;
      decor.mushroomLight.visible = mushroomIndividuallyOn;
      mats.mushroomLampGlow.emissiveIntensity = mushroomIndividuallyOn ? 1.85 : 0.05;
      showToast(`Mushroom lamp ${mushroomIndividuallyOn ? 'on' : 'off'}`);
    } else if (name === 'interactive-candle') {
      candleIndividuallyOn = !candleIndividuallyOn;
      decor.candleLight.visible = candleIndividuallyOn;
      mats.candleGlow.emissiveIntensity = candleIndividuallyOn ? 2.4 : 0.08;
      showToast(`Shelf candle ${candleIndividuallyOn ? 'lit' : 'snuffed'}`);
    }
  });

  // 9. HUD Controls Binding
  const moodButtons = /** @type {NodeListOf<HTMLElement>} */ (
    document.querySelectorAll('.pill-btn[data-mood]')
  );
  moodButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      moodButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      atmosphere.setMood(btn.dataset.mood || 'golden');
      showToast(`Atmosphere: ${(btn.textContent || '').trim()}`);
    });
  });

  const presetButtons = /** @type {NodeListOf<HTMLElement>} */ (
    document.querySelectorAll('.preset-btn[data-view]')
  );
  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      flyToView(btn.dataset.view || 'isometric');
    });
  });

  const toggleLampsBtn = document.getElementById('toggle-lamps-btn');
  if (toggleLampsBtn) {
    toggleLampsBtn.addEventListener('click', () => {
      const next = !atmosphere.isLampsEnabled();
      atmosphere.setLampsEnabled(next);
      desk.deskLampLight.visible = next;
      decor.mushroomLight.visible = next;
      decor.candleLight.visible = next;
      deskLampIndividuallyOn = next;
      mushroomIndividuallyOn = next;
      candleIndividuallyOn = next;
      toggleLampsBtn.textContent = `Lamps: ${next ? 'On' : 'Off'}`;
      toggleLampsBtn.setAttribute('aria-pressed', String(next));
      showToast(next ? 'All cozy lights on' : 'All cozy lights off');
    });
  }

  // 10. Refresh Monitor Live Clock Periodically
  setInterval(() => {
    desk.monitorController.refresh();
  }, 15000);

  // 11. Handle Window Resize Cleanly
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  });

  // 12. Render Loop
  const clock = new THREE.Clock();
  let firstFrameRendered = false;

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    if (cameraTransition) {
      cameraTransition.progress = Math.min(1, cameraTransition.progress + delta * 1.9);
      const t = 1 - Math.pow(1 - cameraTransition.progress, 3);
      camera.position.lerpVectors(cameraTransition.startPos, cameraTransition.endPos, t);
      controls.target.lerpVectors(cameraTransition.startTarget, cameraTransition.endTarget, t);
      if (cameraTransition.progress >= 1) {
        cameraTransition = null;
      }
    }

    atmosphere.update(elapsed);
    controls.update();
    composer.render();

    if (!firstFrameRendered) {
      firstFrameRendered = true;
      setLoadingProgress(100, 'Ready');
      requestAnimationFrame(hideLoadingScreen);
    }
  }

  animate();
} catch (err) {
  console.error(err);
  showLoadingError(err);
}
