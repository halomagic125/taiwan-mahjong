import type { GameEventType } from '../types/mahjong';

let sharedAudioCtx: AudioContext | null = null;
let sfxEnabled = true;

function getAudioContext(): AudioContext | null {
  if (!sfxEnabled) return null;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function setSoundEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return sfxEnabled;
}

/** 合成單次清脆的麻將碰桌木質／象牙敲擊聲 */
function triggerTileClack(ctx: AudioContext, startTime: number, gainScale = 1, pitchShift = 1): void {
  // 1. 高頻短噪音脈衝（模擬麻將牌面脆響）
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(1950 * pitchShift, startTime);
  bandpass.Q.setValueAtTime(1.8, startTime);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.45 * gainScale, startTime);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.042);

  noise.connect(bandpass);
  bandpass.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(startTime);

  // 2. 短促中頻桌體叩響
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(560 * pitchShift, startTime);
  osc.frequency.exponentialRampToValueAtTime(190 * pitchShift, startTime + 0.045);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.28 * gainScale, startTime);
  oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.048);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + 0.052);
}

/** 出牌清脆「啪！」聲 */
export function playDiscardSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  triggerTileClack(ctx, ctx.currentTime, 1.0, 1.0);
}

/** 選取手牌輕微點擊聲 */
export function playSelectSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(740, now);
  osc.frequency.exponentialRampToValueAtTime(980, now + 0.03);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.04);
}

/** 摸牌輕微摩擦敲擊聲 */
export function playDrawSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  triggerTileClack(ctx, ctx.currentTime, 0.38, 1.25);
}

/** 吃／碰／槓雙重脆響與提示音 */
export function playMeldSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  triggerTileClack(ctx, now, 1.15, 0.92);
  triggerTileClack(ctx, now + 0.075, 1.05, 1.12);

  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(660, now + 0.06);
  osc.frequency.exponentialRampToValueAtTime(990, now + 0.19);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.14, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now + 0.06);
  osc.stop(now + 0.24);
}

/** 補花輕快叮咚音 */
export function playFlowerSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [880, 1174.66];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.08;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.2);
  });
}

/** 重低音衝擊波（胡牌／自摸震撼感基底） */
function triggerBassImpact(ctx: AudioContext, startTime: number, volume = 0.42): void {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(135, startTime);
  osc.frequency.exponentialRampToValueAtTime(36, startTime + 0.38);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, startTime);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.42);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + 0.45);
}

/** 放槍胡／搶槓胡：重低音衝擊＋戲劇性和弦 */
export function playHuSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  triggerBassImpact(ctx, now, 0.45);
  triggerTileClack(ctx, now, 1.25, 0.85);

  const notes = [440, 554.37, 659.25, 880];
  notes.forEach((freq, idx) => {
    const start = now + 0.05 + idx * 0.075;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.48);
  });
}

/** 自摸胡牌：雙重震撼低音＋華麗上揚金色號角與閃爍鈴聲 */
export function playZimoSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  triggerBassImpact(ctx, now, 0.52);
  triggerBassImpact(ctx, now + 0.16, 0.35);
  triggerTileClack(ctx, now, 1.3, 1.0);

  const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
  fanfare.forEach((freq, idx) => {
    const start = now + 0.04 + idx * 0.075;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.58);
  });
}

/** 胡牌慶祝和弦（向下相容別名） */
export function playWinSound(): void {
  playHuSound();
}

/** 擲骰子清脆滾動彈跳聲 */
export function playDiceSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const offsets = [0, 0.055, 0.11, 0.175, 0.25];
  offsets.forEach((dt, i) => {
    triggerTileClack(ctx, now + dt, 0.55 - i * 0.07, 1.35 + i * 0.08);
  });
}

/** 宣告聽牌雙重清亮警示音 */
export function playTingSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  triggerTileClack(ctx, now, 1.15, 1.05);
  const notes = [659.25, 987.77, 1318.51];
  notes.forEach((freq, idx) => {
    const start = now + 0.03 + idx * 0.065;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.34);
  });
}

/** 玩家發送牌桌互動 Sticker 時依情緒播放生動漫畫音效 */
export function playEmojiSound(mood: 'rage' | 'laugh' | 'hungry' | 'joy' | 'default' = 'default'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (mood === 'rage') {
    // 翻桌暴怒：低沉砸桌＋急促下滑震動
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
    return;
  }

  if (mood === 'laugh') {
    // 哈哈爆笑：三連跳躍輕快笑聲節奏
    [520, 660, 820].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.06);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    });
    return;
  }

  if (mood === 'hungry') {
    // 委屈餓扁：下滑滑音
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
    return;
  }

  // 開心／預設彈跳啵一聲
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(1080, now + 0.1);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.15, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playGameEventSound(eventType: GameEventType): void {
  switch (eventType) {
    case 'dice':
      playDiceSound();
      break;
    case 'ting':
      playTingSound();
      break;
    case 'discard':
      playDiscardSound();
      break;
    case 'chi':
    case 'pong':
    case 'kong':
      playMeldSound();
      break;
    case 'flower':
      playFlowerSound();
      break;
    case 'hu':
      playHuSound();
      break;
    case 'zimo':
      playZimoSound();
      break;
    case 'draw':
      playDrawSound();
      break;
    case 'deal':
      playMeldSound();
      break;
    default:
      break;
  }
}
