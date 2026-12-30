import type { GameEventLog, TileCode } from '../types/mahjong';

/**
 * 全套 34 種麻將牌＋8 張花牌專屬台灣特色台詞（含台語諧音梗）
 */
export const TILE_VOICE_LINES: Record<TileCode, string> = {
  // ===== 萬子 1m ~ 9m =====
  '1m': '一萬！一萬塊先放桌上',
  '2m': '二萬！好事成雙',
  '3m': '三萬！三萬塊拿去買飲料',
  '4m': '四萬！事事如意',
  '5m': '五萬！五萬大鈔誰敢接',
  '6m': '六萬！六六大順',
  '7m': '七萬！七星高照',
  '8m': '八萬！發發發',
  '9m': '九萬！九萬送你去環島',

  // ===== 筒子 1p ~ 9p =====
  '1p': '一筒！大餅一顆',
  '2p': '二筒！眼鏡借你戴',
  '3p': '三筒！排排站',
  '4p': '四筒！四平八穩',
  '5p': '五筒！五福臨門',
  '6p': '六筒！順順打免驚啦',
  '7p': '七筒！北斗七星',
  '8p': '八筒！八仙過海',
  '9p': '九筒！滿滿九筒請慢用',

  // ===== 條子 1s ~ 9s =====
  '1s': '一條！幺雞飛走囉',
  '2s': '二條！兩支竹竿',
  '3s': '三條！打掉三條線',
  '4s': '四條！四條好漢',
  '5s': '五條！五條悟登場',
  '6s': '六條！溜溜溜滑出去',
  '7s': '七條！七上八下',
  '8s': '八條！大M送給你',
  '9s': '九條！長長久久',

  // ===== 風牌 E / S / W / N =====
  E: '東風！東風吹戰鼓擂',
  S: '打掉困難啦！南風',
  W: '塞吼哩！西風',
  N: '北風！北風吹冷吱吱',

  // ===== 三元牌 C / F / B =====
  C: '紅中！正中紅心',
  F: '發財！祝大家發大財',
  B: '白板！白白淨淨免煩惱',

  // ===== 八張花牌 f1 ~ f8 =====
  f1: '補花！春天好運來',
  f2: '補花！夏天手氣超燙',
  f3: '補花！秋天準備收錢',
  f4: '補花！冬天補一張自摸',
  f5: '補花！梅花滿天下',
  f6: '補花！蘭花台數加起來',
  f7: '補花！竹報平安',
  f8: '補花！菊花盛開好牌來',
};

let announcerEnabled = true;
let cachedZhTwVoice: SpeechSynthesisVoice | null = null;
let speechUnlocked = false;
let pendingSpeakTimer: number | null = null;

export function setVoiceAnnouncerEnabled(enabled: boolean): void {
  announcerEnabled = enabled;
  if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (pendingSpeakTimer !== null) {
      window.clearTimeout(pendingSpeakTimer);
      pendingSpeakTimer = null;
    }
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略瀏覽器不支援
    }
  }
}

export function isVoiceAnnouncerEnabled(): boolean {
  return announcerEnabled;
}

function refreshTaiwanVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const norm = (lang: string) => lang.toLowerCase().replace('_', '-');
  // 優先挑選本機離線可用的 zh-TW 語音（iOS / Android 最穩定不卡頓）
  cachedZhTwVoice =
    voices.find((v) => norm(v.lang) === 'zh-tw' && v.localService) ??
    voices.find((v) => norm(v.lang) === 'zh-tw') ??
    voices.find((v) => norm(v.lang).startsWith('zh-hant') && v.localService) ??
    voices.find((v) => norm(v.lang).startsWith('zh') && v.localService) ??
    voices.find((v) => norm(v.lang).startsWith('zh')) ??
    null;
  return cachedZhTwVoice;
}

// 監聽非同步語音清單載入（行動端 Chrome / Safari 初次呼叫 getVoices 常為空陣列）
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    refreshTaiwanVoice();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      refreshTaiwanVoice();
    });
  } catch {
    // 忽略部分舊版 WebView
  }
}

/**
 * 在使用者真實點擊／觸控手勢內同步解鎖 iOS Safari / Chrome 的 speechSynthesis 引擎！
 * 若沒在使用者手勢內解鎖，iOS 會靜默吞掉非同步 Socket 事件觸發的語音朗讀。
 */
export function unlockSpeechSynthesis(sampleText?: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    refreshTaiwanVoice();
    if (synth.paused) {
      synth.resume();
    }

    if (sampleText) {
      // 使用者主動點開「報牌語音」時同步朗讀短確認詞，立即解鎖並驗證聲音
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
      const utter = new SpeechSynthesisUtterance(sampleText);
      utter.lang = 'zh-TW';
      const voice = cachedZhTwVoice ?? refreshTaiwanVoice();
      if (voice) utter.voice = voice;
      utter.rate = 1.12;
      utter.pitch = 1.05;
      utter.volume = 1.0;
      synth.speak(utter);
      speechUnlocked = true;
      return;
    }

    if (speechUnlocked) return;
    speechUnlocked = true;

    // 靜音空字串預熱解鎖（不干擾使用者，讓後續 Socket 出牌語音在 iOS 上順利發聲）
    const warm = new SpeechSynthesisUtterance('');
    warm.lang = 'zh-TW';
    warm.volume = 0;
    synth.speak(warm);
  } catch {
    // 忽略瀏覽器限制
  }
}

export function speakText(text: string, opts?: { rate?: number; pitch?: number; volume?: number }): void {
  if (!announcerEnabled) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (!text.trim()) return;

  try {
    const synth = window.speechSynthesis;
    if (pendingSpeakTimer !== null) {
      window.clearTimeout(pendingSpeakTimer);
      pendingSpeakTimer = null;
    }

    const doSpeak = () => {
      try {
        if (synth.paused) {
          synth.resume();
        }
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'zh-TW';
        const voice = cachedZhTwVoice ?? refreshTaiwanVoice();
        if (voice) utter.voice = voice;
        utter.rate = opts?.rate ?? 1.12;
        utter.pitch = opts?.pitch ?? 1.05;
        utter.volume = opts?.volume ?? 1.0;
        synth.speak(utter);
      } catch {
        // 忽略播放例外
      }
    };

    // 修正 iOS Safari / Android Chrome 經典 Bug：
    // 若正在講話才 cancel，並延遲 50ms 再 speak，避免 cancel() 把新排進來的語音一起砍掉！
    if (synth.speaking || synth.pending) {
      synth.cancel();
      pendingSpeakTimer = window.setTimeout(() => {
        pendingSpeakTimer = null;
        doSpeak();
      }, 50);
    } else {
      doSpeak();
    }
  } catch {
    // 忽略部分行動裝置自動播放策略阻擋
  }
}

/** 依牌局事件自動播報該張牌的專屬特色台詞或吃碰槓胡語音 */
export function speakGameEvent(event: GameEventLog): void {
  if (!announcerEnabled) return;

  if (event.type === 'discard' && event.tile) {
    const line = TILE_VOICE_LINES[event.tile.code] ?? event.tile.label;
    speakText(line, { rate: 1.18, pitch: 1.04 });
    return;
  }

  if (event.type === 'chi') {
    speakText('吃！', { rate: 1.1, pitch: 1.15 });
    return;
  }
  if (event.type === 'pong') {
    speakText('碰！', { rate: 1.1, pitch: 1.18 });
    return;
  }
  if (event.type === 'kong') {
    speakText(event.actionLabel === '暗槓' ? '暗槓！' : '槓！', { rate: 1.08, pitch: 1.12 });
    return;
  }
  if (event.type === 'flower') {
    const flowerTile = event.tiles?.[0] ?? event.tile;
    const line = flowerTile ? TILE_VOICE_LINES[flowerTile.code] : '補花！';
    speakText(line, { rate: 1.16, pitch: 1.15 });
    return;
  }
  if (event.type === 'ting') {
    speakText('聽牌囉！各位小心！', { rate: 1.12, pitch: 1.1 });
    return;
  }
  if (event.type === 'zimo') {
    speakText('自摸！通殺三家啦！', { rate: 1.05, pitch: 1.2, volume: 1.0 });
    return;
  }
  if (event.type === 'hu') {
    speakText(event.actionLabel === '搶槓胡' ? '搶槓胡！太神啦！' : '胡牌啦！', {
      rate: 1.05,
      pitch: 1.18,
      volume: 1.0,
    });
  }
}
