/**
 * WebAudio sound synthesizer for Emberfall Vale.
 * Produces procedural sound effects with OscillatorNode and noise buffers.
 * Zero external audio files required.
 */

let audioCtx = null;
let fireNoiseNode = null;
let fireGainNode = null;
let soundEnabled = true;

/**
 * Initializes or resumes the AudioContext upon user interaction.
 */
export function initAudio() {
  if (typeof window === 'undefined') return;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

/**
 * Creates a short white noise buffer for clicks and crackles.
 * @param {number} durationSeconds
 * @returns {AudioBuffer|null}
 */
function createNoiseBuffer(durationSeconds) {
  if (!audioCtx) return null;
  const sampleRate = audioCtx.sampleRate;
  const bufferSize = Math.floor(sampleRate * durationSeconds);
  const buffer = audioCtx.createBuffer(1, bufferSize, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Plays a wooden "thock" sound when chopping a tree or mining stone.
 */
export function playChopSound() {
  if (!soundEnabled || !audioCtx) return;
  initAudio();
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(35, now + 0.08);

  gain.gain.setValueAtTime(0.4, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.09);
}

/**
 * Plays a bright "plip" sound when collecting an item.
 */
export function playPickupSound() {
  if (!soundEnabled || !audioCtx) return;
  initAudio();
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(440, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);

  gain.gain.setValueAtTime(0.25, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.12);
}

/**
 * Plays a low snarling wolf growl using frequency modulation.
 */
export function playWolfGrowl() {
  if (!soundEnabled || !audioCtx) return;
  initAudio();
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const lfo = audioCtx.createOscillator();
  const lfoGain = audioCtx.createGain();
  const masterGain = audioCtx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(85, now);
  osc.frequency.linearRampToValueAtTime(65, now + 0.5);

  lfo.type = 'sawtooth';
  lfo.frequency.setValueAtTime(28, now);
  lfoGain.gain.setValueAtTime(30, now);

  lfo.connect(osc.frequency);

  masterGain.gain.setValueAtTime(0.2, now);
  masterGain.gain.linearRampToValueAtTime(0.25, now + 0.2);
  masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

  osc.connect(masterGain);
  masterGain.connect(audioCtx.destination);

  lfo.start(now);
  osc.start(now);
  lfo.stop(now + 0.55);
  osc.stop(now + 0.55);
}

/**
 * Plays a bite impact sound when a wolf attacks the player.
 */
export function playBiteSound() {
  if (!soundEnabled || !audioCtx) return;
  initAudio();
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(40, now + 0.18);

  gain.gain.setValueAtTime(0.5, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.2);
}

/**
 * Plays a rewarding chord when crafting an item or structure.
 */
export function playCraftSound() {
  if (!soundEnabled || !audioCtx) return;
  initAudio();
  const now = audioCtx.currentTime;

  [330, 440, 660].forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.05);

    gain.gain.setValueAtTime(0.18, now + idx * 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.25);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now + idx * 0.05);
    osc.stop(now + idx * 0.05 + 0.25);
  });
}

/**
 * Plays a pleasant eating sound when consuming food.
 */
export function playEatSound() {
  if (!soundEnabled || !audioCtx) return;
  initAudio();
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);

  gain.gain.setValueAtTime(0.3, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.1);
}

/**
 * Updates campfire crackle sound volume based on player distance to active fire.
 * @param {number} volume (0.0 to 1.0)
 */
export function updateFireAudio(volume) {
  if (!soundEnabled || !audioCtx) return;
  const clampedVol = Math.max(0, Math.min(1, volume)) * 0.15;

  if (!fireGainNode && clampedVol > 0.01) {
    try {
      const buffer = createNoiseBuffer(1.0);
      if (!buffer) return;
      fireNoiseNode = audioCtx.createBufferSource();
      fireNoiseNode.buffer = buffer;
      fireNoiseNode.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 800;
      filter.Q.value = 1.2;

      fireGainNode = audioCtx.createGain();
      fireGainNode.gain.setValueAtTime(clampedVol, audioCtx.currentTime);

      fireNoiseNode.connect(filter);
      filter.connect(fireGainNode);
      fireGainNode.connect(audioCtx.destination);

      fireNoiseNode.start();
    } catch (_) {}
  } else if (fireGainNode) {
    fireGainNode.gain.setValueAtTime(clampedVol, audioCtx.currentTime);
  }
}
