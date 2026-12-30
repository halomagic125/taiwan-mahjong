/**
 * 純前端 Web Audio API 合成東方古風五聲音階麻將館輕音樂（Pentatonic Lounge BGM）
 * 溫潤古箏撥弦＋柔和低音墊底，零外部音檔依賴、支援獨立開關。
 */

const PENTATONIC_MELODY = [
  // C 大調五聲音階（C4, D4, E4, G4, A4, C5, D5, E5）溫柔循環樂句
  261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63,
  293.66, 392.0, 440.0, 587.33, 523.25, 440.0, 392.0, 293.66,
  329.63, 392.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0,
  261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63,
];

const BASS_ROOTS = [130.81, 146.83, 164.81, 130.81]; // C3, D3, E3, C3

let bgmCtx: AudioContext | null = null;
let bgmTimer: number | null = null;
let bgmMasterGain: GainNode | null = null;
let bgmRunning = false;
let stepIndex = 0;

function ensureBgmContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!bgmCtx || bgmCtx.state === 'closed') {
    bgmCtx = new AudioCtx();
    bgmMasterGain = bgmCtx.createGain();
    bgmMasterGain.gain.setValueAtTime(0.11, bgmCtx.currentTime);
    bgmMasterGain.connect(bgmCtx.destination);
  }
  if (bgmCtx.state === 'suspended') {
    bgmCtx.resume().catch(() => {});
  }
  return bgmCtx;
}

function playGuzhengPluck(ctx: AudioContext, dest: AudioNode, freq: number, startTime: number, vol = 0.22): void {
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startTime);

  const overtone = ctx.createOscillator();
  overtone.type = 'sine';
  overtone.frequency.setValueAtTime(freq * 2, startTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq * 3.8, startTime);
  filter.frequency.exponentialRampToValueAtTime(freq * 1.1, startTime + 0.75);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(vol, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.95);

  const overGain = ctx.createGain();
  overGain.gain.setValueAtTime(vol * 0.25, startTime);
  overGain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.45);

  osc.connect(filter);
  overtone.connect(overGain);
  overGain.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc.start(startTime);
  overtone.start(startTime);
  osc.stop(startTime + 1.0);
  overtone.stop(startTime + 0.5);
}

function playWarmPad(ctx: AudioContext, dest: AudioNode, freq: number, startTime: number): void {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(0.14, startTime + 0.35);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + 2.5);

  osc.connect(gain);
  gain.connect(dest);

  osc.start(startTime);
  osc.stop(startTime + 2.6);
}

export function startBgm(): void {
  if (bgmRunning) return;
  const ctx = ensureBgmContext();
  if (!ctx || !bgmMasterGain) return;

  bgmRunning = true;
  const tick = () => {
    if (!bgmRunning || !bgmCtx || !bgmMasterGain) return;
    if (bgmCtx.state === 'suspended') {
      bgmCtx.resume().catch(() => {});
    }
    const now = bgmCtx.currentTime;
    const note = PENTATONIC_MELODY[stepIndex % PENTATONIC_MELODY.length];

    // 柔和錯落撥弦（偶爾空拍留白，聽起來更像茶館古箏輕音樂）
    if (stepIndex % 8 !== 7) {
      playGuzhengPluck(bgmCtx, bgmMasterGain, note, now, stepIndex % 4 === 0 ? 0.26 : 0.18);
    }

    // 每 8 拍鋪一層溫潤低音和弦
    if (stepIndex % 8 === 0) {
      const barIdx = Math.floor(stepIndex / 8) % BASS_ROOTS.length;
      playWarmPad(bgmCtx, bgmMasterGain, BASS_ROOTS[barIdx], now);
    }

    stepIndex = (stepIndex + 1) % PENTATONIC_MELODY.length;
  };

  tick();
  bgmTimer = window.setInterval(tick, 460);
}

export function stopBgm(): void {
  bgmRunning = false;
  if (bgmTimer !== null) {
    window.clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

export function setBgmEnabled(enabled: boolean): void {
  if (enabled) startBgm();
  else stopBgm();
}

export function isBgmEnabled(): boolean {
  return bgmRunning;
}
