// @ts-check
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * @typedef {'room' | 'station' | 'overview'} CameraMode
 *
 * @typedef {object} CameraPose
 * @property {THREE.Vector3 | [number, number, number]} pos
 * @property {THREE.Vector3 | [number, number, number]} target
 *
 * @typedef {object} CameraTransition
 * @property {THREE.Vector3} startPos
 * @property {THREE.Vector3} endPos
 * @property {THREE.Vector3} startTarget
 * @property {THREE.Vector3} endTarget
 * @property {number} elapsed
 * @property {number} duration
 */

/**
 * Normalizes a CameraPose tuple or Vector3 pair into cloned Vector3s.
 * @param {CameraPose} pose
 * @returns {{ pos: THREE.Vector3, target: THREE.Vector3 }}
 */
function normalizePose(pose) {
  const pos = Array.isArray(pose.pos)
    ? new THREE.Vector3(pose.pos[0], pose.pos[1], pose.pos[2])
    : pose.pos.clone();
  const target = Array.isArray(pose.target)
    ? new THREE.Vector3(pose.target[0], pose.target[1], pose.target[2])
    : pose.target.clone();
  return { pos, target };
}

/**
 * Smooth cubic ease-in-out curve for 900ms camera moves.
 * @param {number} t
 */
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Unified camera controller serving room, station, and future overview modes.
 * @param {{
 *   camera: THREE.PerspectiveCamera,
 *   domElement: HTMLElement | null,
 *   presets: Record<string, CameraPose>,
 *   initialPreset?: string,
 *   reducedMotion?: boolean,
 *   onModeChange?: (mode: CameraMode, stationId: string | null) => void,
 * }} opts
 */
export function useStationCamera({
  camera,
  domElement,
  presets,
  initialPreset = 'isometric',
  reducedMotion = false,
  onModeChange,
}) {
  /** @type {CameraMode} */
  let mode = 'room';
  /** @type {string | null} */
  let activeStationId = null;
  /** @type {string} */
  let activePresetKey = initialPreset;

  const initial = normalizePose(presets[initialPreset] || Object.values(presets)[0]);
  camera.position.copy(initial.pos);

  const controls = domElement ? new OrbitControls(camera, domElement) : null;
  const fallbackTarget = initial.target.clone();

  if (controls) {
    controls.target.copy(initial.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    applyRoomClamps();
    controls.update();
  }

  /** @type {{ pos: THREE.Vector3, target: THREE.Vector3, presetKey: string } | null} */
  let savedRoomPose = null;
  /** @type {CameraTransition | null} */
  let transition = null;

  function applyRoomClamps() {
    if (!controls) return;
    controls.minDistance = 2.8;
    controls.maxDistance = 22;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minAzimuthAngle = -0.55;
    controls.maxAzimuthAngle = Math.PI * 0.49;
    controls.enablePan = true;
  }

  function applyStationClamps() {
    if (!controls) return;
    controls.minDistance = 0.8;
    controls.maxDistance = 6.5;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minAzimuthAngle = -Math.PI;
    controls.maxAzimuthAngle = Math.PI;
    controls.enablePan = false;
  }

  const onControlsStart = () => {
    transition = null;
  };
  controls?.addEventListener('start', onControlsStart);

  /**
   * Starts a 900ms camera transition (or instant cut under reducedMotion).
   * @param {CameraPose} pose
   * @param {number} [durationSec]
   */
  function glideTo(pose, durationSec = 0.9) {
    const next = normalizePose(pose);
    const currentTarget = controls ? controls.target : fallbackTarget;

    if (reducedMotion || durationSec <= 0) {
      camera.position.copy(next.pos);
      currentTarget.copy(next.target);
      controls?.update();
      transition = null;
      return;
    }

    transition = {
      startPos: camera.position.clone(),
      endPos: next.pos,
      startTarget: currentTarget.clone(),
      endTarget: next.target,
      elapsed: 0,
      duration: durationSec,
    };
  }

  /**
   * Moves to a named room preset while returning to room mode.
   * @param {string} presetKey
   */
  function flyToPreset(presetKey) {
    const preset = presets[presetKey];
    if (!preset) return false;
    activePresetKey = presetKey;
    mode = 'room';
    activeStationId = null;
    savedRoomPose = null;
    applyRoomClamps();
    glideTo(preset, 0.9);
    onModeChange?.(mode, activeStationId);
    return true;
  }

  /**
   * Saves the current room pose and glides to focus on a specific station or placed item.
   * @param {CameraPose} stationPose
   * @param {string} stationId
   */
  function enterStation(stationPose, stationId) {
    const currentTarget = controls ? controls.target : fallbackTarget;
    if (mode === 'room') {
      savedRoomPose = {
        pos: camera.position.clone(),
        target: currentTarget.clone(),
        presetKey: activePresetKey,
      };
    }
    mode = 'station';
    activeStationId = stationId;
    applyStationClamps();
    glideTo(stationPose, 0.9);
    onModeChange?.(mode, activeStationId);
  }

  /**
   * Returns smoothly from station mode back to the saved room pose.
   * @returns {boolean}
   */
  function exitStation() {
    if (mode !== 'station') return false;
    const restorePose = savedRoomPose || presets[activePresetKey] || initial;
    mode = 'room';
    activeStationId = null;
    savedRoomPose = null;
    applyRoomClamps();
    glideTo(restorePose, 0.9);
    onModeChange?.(mode, activeStationId);
    return true;
  }

  /**
   * Advances active transition and OrbitControls damping.
   * @param {number} dt
   */
  function update(dt) {
    if (transition) {
      transition.elapsed = Math.min(transition.duration, transition.elapsed + dt);
      const raw = transition.elapsed / transition.duration;
      const t = easeInOutCubic(raw);
      camera.position.lerpVectors(transition.startPos, transition.endPos, t);
      const target = controls ? controls.target : fallbackTarget;
      target.lerpVectors(transition.startTarget, transition.endTarget, t);
      if (raw >= 1) {
        transition = null;
      }
    }
    controls?.update();
  }

  function getMode() {
    return mode;
  }

  function getActiveStationId() {
    return activeStationId;
  }

  function getActivePresetKey() {
    return activePresetKey;
  }

  function dispose() {
    controls?.removeEventListener('start', onControlsStart);
    controls?.dispose();
  }

  return {
    controls,
    flyToPreset,
    enterStation,
    exitStation,
    update,
    getMode,
    getActiveStationId,
    getActivePresetKey,
    dispose,
  };
}
