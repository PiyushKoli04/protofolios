// @ts-check
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { getQualityTierConfig } from './qualityTier.js';

/**
 * Creates the WebGLRenderer, scene environment IBL, post-processing composer, and quality-tier controls.
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   scene: THREE.Scene,
 *   camera: THREE.PerspectiveCamera,
 *   qualityTier?: import('./qualityTier.js').QualityTierName,
 * }} options
 */
export function createEngineRenderer({ canvas, scene, camera, qualityTier = 'high' }) {
  let currentTier = getQualityTierConfig(qualityTier);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentTier.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = currentTier.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRt = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRt.texture;
  scene.environmentIntensity = 0.38;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.34,
    0.65,
    0.86
  );
  bloomPass.enabled = currentTier.bloom;
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  /** @param {import('./qualityTier.js').QualityTierName} nextTier */
  function setQualityTier(nextTier) {
    currentTier = getQualityTierConfig(nextTier);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentTier.maxPixelRatio));
    renderer.shadowMap.enabled = currentTier.shadows;
    bloomPass.enabled = currentTier.bloom;
    handleResize();
  }

  function handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  }

  window.addEventListener('resize', handleResize);

  function render() {
    composer.render();
  }

  function getInfo() {
    return {
      memory: { ...renderer.info.memory },
      render: { ...renderer.info.render },
      qualityTier: currentTier.name,
    };
  }

  function dispose() {
    window.removeEventListener('resize', handleResize);
    composer.dispose();
    bloomPass.dispose();
    envRt.dispose();
    pmremGenerator.dispose();
    renderer.dispose();
  }

  return {
    renderer,
    composer,
    bloomPass,
    setQualityTier,
    getQualityTier: () => currentTier,
    render,
    getInfo,
    dispose,
  };
}
