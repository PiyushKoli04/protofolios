// @ts-check

/**
 * Pure Web Audio API synthesized cozy soundscape & wooden UI chimes.
 * Muted by default until explicitly enabled by the user.
 */
export function createCozyAudio() {
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {GainNode | null} */
  let ambientGain = null;
  /** @type {AudioBufferSourceNode | null} */
  let noiseSrc = null;
  let enabled = false;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || /** @type {any} */ (window).webkitAudioContext
        : null;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    // Create warm low-passed pink-noise loop (~3 seconds seamless)
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.14;
    }

    noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0;

    noiseSrc.connect(lp);
    lp.connect(ambientGain);
    ambientGain.connect(ctx.destination);
    noiseSrc.start();

    return ctx;
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    const audio = ensureContext();
    if (!audio || !ambientGain) return enabled;
    if (audio.state === 'suspended' && enabled) {
      void audio.resume().catch(() => {});
    }
    const now = audio.currentTime;
    ambientGain.gain.cancelScheduledValues(now);
    ambientGain.gain.setTargetAtTime(enabled ? 0.055 : 0.0, now, 0.18);
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  /** @param {'snap' | 'door' | 'ui'} kind */
  function playChime(kind = 'ui') {
    if (!enabled) return;
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = 'triangle';
    const freqs = { snap: [440, 587], door: [330, 440], ui: [523, 659] };
    const [f0, f1] = freqs[kind] || freqs.ui;

    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + 0.09);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function dispose() {
    try {
      noiseSrc?.stop();
    } catch {
      // Ignore already stopped buffer source
    }
    if (ctx && typeof ctx.close === 'function') {
      void ctx.close().catch(() => {});
    }
    ctx = null;
    ambientGain = null;
    noiseSrc = null;
  }

  return {
    toggle,
    setEnabled,
    isEnabled: () => enabled,
    playChime,
    dispose,
  };
}

