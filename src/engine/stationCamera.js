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
 * Normalizes a CameraPose tuple or Vector3 pair into cloned Vector3s, optionally shifted by a world offset.
 * @param {CameraPose} pose
 * @param {[number, number, number]} [offset]
 * @returns {{ pos: THREE.Vector3, target: THREE.Vector3 }}
 */
function normalizePose(pose, offset = [0, 0, 0]) {
  const pos = Array.isArray(pose.pos)
    ? new THREE.Vector3(pose.pos[0], pose.pos[1], pose.pos[2])
    : pose.pos.clone();
  const target = Array.isArray(pose.target)
    ? new THREE.Vector3(pose.target[0], pose.target[1], pose.target[2])
    : pose.target.clone();
  pos.x += offset[0];
  pos.y += offset[1];
  pos.z += offset[2];
  target.x += offset[0];
  target.y += offset[1];
  target.z += offset[2];
  return { pos, target };
}

/**
 * Smooth cubic ease-in-out curve for 900-1000ms camera moves.
 * @param {number} t
 */
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Unified camera controller serving overview, room, and station modes across desktop & mobile.
 * @param {{
 *   camera: THREE.PerspectiveCamera,
 *   domElement: HTMLElement | null,
 *   presets: Record<string, CameraPose>,
 *   initialPreset?: string,
 *   initialMode?: CameraMode,
 *   overviewPose?: CameraPose,
 *   reducedMotion?: boolean,
 *   mobileViewport?: boolean,
 *   onModeChange?: (mode: CameraMode, stationId: string | null) => void,
 * }} opts
 */
export function useStationCamera({
  camera,
  domElement,
  presets,
  initialPreset = 'isometric',
  initialMode = 'room',
  overviewPose,
  reducedMotion = false,
  mobileViewport = false,
  onModeChange,
}) {
  /** @type {CameraMode} */
  let mode = initialMode;
  /** @type {string | null} */
  let activeStationId = null;
  /** @type {string} */
  let activePresetKey = initialPreset;
  /** @type {Record<string, CameraPose>} */
  let activePresets = { ...presets };
  /** @type {[number, number, number]} */
  let roomOffset = [0, 0, 0];
  let isMobile = mobileViewport;
  let autoDrift = initialMode === 'overview' && !reducedMotion;

  const fallbackOverview = overviewPose || {
    pos: [12.5, 11.2, 12.5],
    target: [2.6, 0.8, 0.0],
  };

  const initial =
    mode === 'overview'
      ? normalizePose(fallbackOverview)
      : normalizePose(activePresets[initialPreset] || Object.values(activePresets)[0]);

  camera.position.copy(initial.pos);

  const controls = domElement ? new OrbitControls(camera, domElement) : null;
  const fallbackTarget = initial.target.clone();

  if (controls) {
    controls.target.copy(initial.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    applyClampsForMode(mode);
    controls.update();
  }

  /** @type {{ pos: THREE.Vector3, target: THREE.Vector3, presetKey: string } | null} */
  let savedRoomPose = null;
  /** @type {CameraTransition | null} */
  let transition = null;

  /** @param {CameraMode} targetMode */
  function applyClampsForMode(targetMode) {
    if (!controls) return;
    if (targetMode === 'overview') {
      controls.minDistance = isMobile ? 7.5 : 5.5;
      controls.maxDistance = isMobile ? 28 : 34;
      controls.minPolarAngle = 0.35;
      controls.maxPolarAngle = Math.PI * 0.44;
      controls.minAzimuthAngle = -Math.PI * 0.35;
      controls.maxAzimuthAngle = Math.PI * 0.55;
      controls.enablePan = false;
      return;
    }

    if (targetMode === 'station') {
      controls.minDistance = 0.8;
      controls.maxDistance = 6.5;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI * 0.52;
      controls.minAzimuthAngle = -Math.PI;
      controls.maxAzimuthAngle = Math.PI;
      controls.enablePan = false;
      return;
    }

    controls.minDistance = 2.8;
    controls.maxDistance = isMobile ? 19 : 22;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minAzimuthAngle = -0.55;
    controls.maxAzimuthAngle = Math.PI * 0.49;
    controls.enablePan = !isMobile;
  }

  const onControlsStart = () => {
    transition = null;
    autoDrift = false;
  };
  controls?.addEventListener('start', onControlsStart);

  /**
   * Starts a 900-950ms camera transition (or instant cut under reducedMotion).
   * @param {CameraPose} pose
   * @param {number} [durationSec]
   * @param {[number, number, number]} [offset]
   */
  function glideTo(pose, durationSec = 0.9, offset = [0, 0, 0]) {
    const next = normalizePose(pose, offset);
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
   * Updates active room presets and world offset when switching rooms.
   * @param {Record<string, CameraPose>} nextPresets
   * @param {[number, number, number]} [nextOffset]
   */
  function setRoomContext(nextPresets, nextOffset = [0, 0, 0]) {
    activePresets = { ...nextPresets };
    roomOffset = [...nextOffset];
  }

  /**
   * Updates mobile viewport flag (disables free pan on mobile).
   * @param {boolean} mobile
   */
  function setMobileViewport(mobile) {
    isMobile = mobile;
    applyClampsForMode(mode);
  }

  /**
   * Transitions to House Overview mode with optional pose override.
   * @param {CameraPose} [poseOverride]
   */
  function enterOverview(poseOverride) {
    mode = 'overview';
    activeStationId = null;
    savedRoomPose = null;
    autoDrift = !reducedMotion;
    applyClampsForMode('overview');
    glideTo(poseOverride || fallbackOverview, 0.95);
    onModeChange?.(mode, null);
  }

  /**
   * Moves into a room preset (default 'isometric') using current roomOffset.
   * @param {string} [presetKey]
   */
  function flyToPreset(presetKey = activePresetKey) {
    const preset = activePresets[presetKey] || Object.values(activePresets)[0];
    if (!preset) return false;
    activePresetKey = presetKey;
    mode = 'room';
    activeStationId = null;
    savedRoomPose = null;
    autoDrift = false;
    applyClampsForMode('room');
    glideTo(preset, 0.95, roomOffset);
    onModeChange?.(mode, null);
    return true;
  }

  /**
   * Saves the current room pose and glides to focus on a specific station or placed item.
   * @param {CameraPose} stationPose
   * @param {string} stationId
   * @param {[number, number, number]} [customOffset]
   */
  function enterStation(stationPose, stationId, customOffset = roomOffset) {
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
    autoDrift = false;
    applyClampsForMode('station');
    glideTo(stationPose, 0.9, customOffset);
    onModeChange?.(mode, activeStationId);
  }

  /**
   * Returns smoothly from station mode back to the saved room pose.
   * @returns {boolean}
   */
  function exitStation() {
    if (mode !== 'station') return false;
    const restorePose = savedRoomPose || activePresets[activePresetKey] || initial;
    const useOffset = savedRoomPose ? [0, 0, 0] : roomOffset;
    mode = 'room';
    activeStationId = null;
    savedRoomPose = null;
    applyClampsForMode('room');
    glideTo(restorePose, 0.9, /** @type {[number, number, number]} */ (useOffset));
    onModeChange?.(mode, null);
    return true;
  }

  function stopAutoDrift() {
    autoDrift = false;
  }

  /**
   * Advances active transition, overview auto-drift, and OrbitControls damping.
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
    } else if (mode === 'overview' && autoDrift) {
      const target = controls ? controls.target : fallbackTarget;
      const offset = camera.position.clone().sub(target);
      const angle = dt * 0.045;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const nx = offset.x * cos - offset.z * sin;
      const nz = offset.x * sin + offset.z * cos;
      offset.x = nx;
      offset.z = nz;
      camera.position.copy(target).add(offset);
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

  function isAutoDrifting() {
    return autoDrift;
  }

  function dispose() {
    controls?.removeEventListener('start', onControlsStart);
    controls?.dispose();
  }

  return {
    controls,
    setRoomContext,
    setMobileViewport,
    enterOverview,
    flyToPreset,
    enterStation,
    exitStation,
    stopAutoDrift,
    update,
    getMode,
    getActiveStationId,
    getActivePresetKey,
    isAutoDrifting,
    dispose,
  };
}
