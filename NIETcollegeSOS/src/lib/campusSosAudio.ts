// Emergency Siren Audio Controller for Campus SOS System
// Uses the supplied audio file with a Web Audio API dual-tone fallback for cross-browser reliability.

const SUPPLIED_SIREN_PATH =
  '/assets/aistudio/danger_sound_effect__transition__danger__sound_256k__029e89c4.mp3';

let activeAudioEl: HTMLAudioElement | null = null;
let audioCtx: AudioContext | null = null;
let oscNode: OscillatorNode | null = null;
let gainNode: GainNode | null = null;
let sweepInterval: number | null = null;
let testTimeout: number | null = null;
let playing = false;

function stopWebAudioFallback() {
  if (sweepInterval !== null) {
    window.clearInterval(sweepInterval);
    sweepInterval = null;
  }
  try {
    oscNode?.stop();
    oscNode?.disconnect();
  } catch {
    // ignore
  }
  oscNode = null;
  try {
    gainNode?.disconnect();
  } catch {
    // ignore
  }
  gainNode = null;
  if (audioCtx && audioCtx.state !== 'closed') {
    audioCtx.close().catch(() => {});
  }
  audioCtx = null;
}

function startWebAudioFallback() {
  stopWebAudioFallback();
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  const ctx = new Ctx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(660, ctx.currentTime);
  gain.gain.setValueAtTime(0.22, ctx.currentTime);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();

  let high = true;
  sweepInterval = window.setInterval(() => {
    if (!audioCtx || audioCtx.state === 'closed') return;
    high = !high;
    osc.frequency.exponentialRampToValueAtTime(high ? 960 : 540, audioCtx.currentTime + 0.32);
  }, 360);

  audioCtx = ctx;
  oscNode = osc;
  gainNode = gain;
}

export async function startEmergencySiren(): Promise<void> {
  stopEmergencySiren();
  playing = true;

  try {
    const audio = new Audio(SUPPLIED_SIREN_PATH);
    audio.loop = true;
    audio.volume = 1.0;
    audio.preload = 'auto';
    activeAudioEl = audio;
    await audio.play();
  } catch {
    if (playing) {
      startWebAudioFallback();
    }
  }
}

export async function testEmergencySiren(durationMs = 2500): Promise<void> {
  await startEmergencySiren();
  testTimeout = window.setTimeout(() => {
    stopEmergencySiren();
  }, durationMs);
}

export function stopEmergencySiren(): void {
  playing = false;
  if (testTimeout !== null) {
    window.clearTimeout(testTimeout);
    testTimeout = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  stopWebAudioFallback();
}

export function isEmergencySirenPlaying(): boolean {
  return playing;
}
