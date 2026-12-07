// @ts-check
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Creates the WebGLRenderer, scene environment IBL, and post-processing EffectComposer.
 * @param {{ canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera }} options
 */
export function createEngineRenderer({ canvas, scene, camera }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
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
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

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
    render,
    getInfo,
    dispose,
  };
}
