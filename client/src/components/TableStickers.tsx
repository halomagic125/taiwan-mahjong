import { Sparkles, X } from 'lucide-react';
import { AvatarPortrait } from './AvatarPortrait';

export type StickerMotion = 'rage' | 'laugh' | 'hungry' | 'joy' | 'cool' | 'wobble';
export type StickerSoundMood = 'rage' | 'laugh' | 'hungry' | 'joy' | 'default';

export interface TableStickerPreset {
  id: string;
  emoji: string;
  label: string;
  badge: string;
  gradient: string;
  borderClass: string;
  textClass: string;
  accentIcons: [string, string];
  motion: StickerMotion;
  soundMood: StickerSoundMood;
  featured?: boolean;
}

export const TABLE_STICKERS: TableStickerPreset[] = [
  {
    id: 'hungry',
    emoji: '🍜',
    label: '肚子餓了，都不餵我吃牌',
    badge: '餓扁啦',
    gradient: 'from-orange-500 via-amber-500 to-yellow-400',
    borderClass: 'border-amber-200',
    textClass: 'text-amber-50',
    accentIcons: ['🥢', '💧'],
    motion: 'hungry',
    soundMood: 'hungry',
    featured: true,
  },
  {
    id: 'gunner_laugh',
    emoji: '🤣',
    label: '你又放槍了，哈哈哈！',
    badge: '爆笑',
    gradient: 'from-yellow-400 via-amber-400 to-orange-500',
    borderClass: 'border-yellow-200',
    textClass: 'text-yellow-50',
    accentIcons: ['💥', '😂'],
    motion: 'laugh',
    soundMood: 'laugh',
    featured: true,
  },
  {
    id: 'flip_table',
    emoji: '💢',
    label: '冰的啦！都不進牌！',
    badge: '翻桌',
    gradient: 'from-rose-600 via-red-600 to-orange-500',
    borderClass: 'border-rose-200',
    textClass: 'text-rose-50',
    accentIcons: ['🔥', '💢'],
    motion: 'rage',
    soundMood: 'rage',
    featured: true,
  },
  {
    id: 'misplay',
    emoji: '😫',
    label: '打錯了！手滑啦！',
    badge: '懊惱',
    gradient: 'from-indigo-600 via-blue-600 to-slate-700',
    borderClass: 'border-sky-300',
    textClass: 'text-sky-50',
    accentIcons: ['💦', '😱'],
    motion: 'wobble',
    soundMood: 'hungry',
  },
  {
    id: 'good_draw',
    emoji: '😆',
    label: '進好牌！爽啦！',
    badge: '神進張',
    gradient: 'from-emerald-500 via-green-500 to-teal-500',
    borderClass: 'border-emerald-200',
    textClass: 'text-emerald-50',
    accentIcons: ['✨', '🌟'],
    motion: 'joy',
    soundMood: 'joy',
  },
  {
    id: 'ting_cool',
    emoji: '😎',
    label: '穩聽啦！別亂打喔',
    badge: '聽牌',
    gradient: 'from-violet-600 via-purple-600 to-amber-500',
    borderClass: 'border-violet-200',
    textClass: 'text-violet-50',
    accentIcons: ['⚡', '🎯'],
    motion: 'cool',
    soundMood: 'joy',
  },
  {
    id: 'almost_gunner',
    emoji: '😱',
    label: '差點放槍！嚇死我',
    badge: '好險',
    gradient: 'from-fuchsia-600 via-rose-600 to-purple-700',
    borderClass: 'border-pink-200',
    textClass: 'text-pink-50',
    accentIcons: ['⚡', '💦'],
    motion: 'rage',
    soundMood: 'rage',
  },
  {
    id: 'pray_zimo',
    emoji: '🙏',
    label: '拜託自摸！天靈靈',
    badge: '求自摸',
    gradient: 'from-amber-400 via-yellow-500 to-orange-500',
    borderClass: 'border-yellow-200',
    textClass: 'text-amber-50',
    accentIcons: ['✨', '🀄'],
    motion: 'joy',
    soundMood: 'joy',
  },
  {
    id: 'on_fire',
    emoji: '🔥',
    label: '手氣發燙！連莊啦！',
    badge: '發燙',
    gradient: 'from-orange-600 via-red-500 to-amber-400',
    borderClass: 'border-amber-200',
    textClass: 'text-amber-50',
    accentIcons: ['🔥', '👑'],
    motion: 'joy',
    soundMood: 'joy',
  },
  {
    id: 'broke',
    emoji: '💸',
    label: '荷包失血！救命啊',
    badge: '失血',
    gradient: 'from-pink-600 via-rose-600 to-red-700',
    borderClass: 'border-rose-200',
    textClass: 'text-rose-50',
    accentIcons: ['💸', '😭'],
    motion: 'hungry',
    soundMood: 'hungry',
  },
  {
    id: 'hurry_up',
    emoji: '🐢',
    label: '打快一點啦～睡著囉',
    badge: '催牌',
    gradient: 'from-teal-600 via-cyan-600 to-emerald-600',
    borderClass: 'border-cyan-200',
    textClass: 'text-cyan-50',
    accentIcons: ['💤', '⏰'],
    motion: 'wobble',
    soundMood: 'default',
  },
  {
    id: 'watching_you',
    emoji: '👀',
    label: '這張你敢打？盯著你',
    badge: '盯梢',
    gradient: 'from-amber-600 via-yellow-600 to-orange-700',
    borderClass: 'border-amber-200',
    textClass: 'text-amber-50',
    accentIcons: ['🔍', '⚠️'],
    motion: 'cool',
    soundMood: 'default',
  },
  {
    id: 'clown',
    emoji: '🤡',
    label: '我只是來陪打的...',
    badge: '陪打',
    gradient: 'from-sky-600 via-indigo-600 to-purple-700',
    borderClass: 'border-sky-200',
    textClass: 'text-sky-50',
    accentIcons: ['🎪', '💧'],
    motion: 'hungry',
    soundMood: 'hungry',
  },
  {
    id: 'thanks_boss',
    emoji: '🤑',
    label: '謝謝老闆！加減賺！',
    badge: '感謝',
    gradient: 'from-emerald-500 via-amber-500 to-yellow-500',
    borderClass: 'border-yellow-200',
    textClass: 'text-yellow-50',
    accentIcons: ['💰', '✨'],
    motion: 'laugh',
    soundMood: 'laugh',
  },
  {
    id: 'freezing',
    emoji: '🥶',
    label: '手氣超冷！發抖中',
    badge: '冰凍',
    gradient: 'from-cyan-500 via-sky-600 to-blue-700',
    borderClass: 'border-cyan-200',
    textClass: 'text-cyan-50',
    accentIcons: ['❄️', '🧊'],
    motion: 'rage',
    soundMood: 'hungry',
  },
  {
    id: 'confident',
    emoji: '🏆',
    label: '這把我看穩贏的啦！',
    badge: '霸氣',
    gradient: 'from-yellow-500 via-amber-500 to-rose-500',
    borderClass: 'border-yellow-200',
    textClass: 'text-yellow-50',
    accentIcons: ['👑', '✨'],
    motion: 'joy',
    soundMood: 'joy',
  },
];

export function matchStickerPreset(emoji: string, label: string): TableStickerPreset {
  const byLabel = TABLE_STICKERS.find((s) => s.label === label);
  if (byLabel) return byLabel;
  const byEmoji = TABLE_STICKERS.find((s) => s.emoji === emoji);
  if (byEmoji) return byEmoji;
  return {
    id: 'custom',
    emoji,
    label,
    badge: '表情',
    gradient: 'from-amber-500 via-orange-500 to-rose-500',
    borderClass: 'border-amber-200',
    textClass: 'text-amber-50',
    accentIcons: ['✨', '💬'],
    motion: 'joy',
    soundMood: 'default',
  };
}

function getMotionClass(motion: StickerMotion): string {
  switch (motion) {
    case 'rage':
      return 'sticker-flip-rage';
    case 'laugh':
      return 'sticker-laugh-bounce';
    case 'hungry':
      return 'sticker-hungry-wobble';
    case 'joy':
      return 'sticker-joy-jump';
    case 'cool':
      return 'sticker-cool-float';
    default:
      return 'sticker-wobble';
  }
}

/** 熱門麻將台詞專屬生動手繪漫畫風 SVG 貼圖（其餘貼圖搭配圓徽漫畫星爆底圖） */
export function StickerArtwork({
  preset,
  size = 'md',
}: {
  preset: TableStickerPreset;
  size?: 'sm' | 'md' | 'lg';
}) {
  const boxCls =
    size === 'lg'
      ? 'h-14 w-14 sm:h-16 sm:w-16'
      : size === 'md'
        ? 'h-11 w-11 sm:h-12 sm:w-12'
        : 'h-9 w-9';

  // 1. 肚子餓了，都不餵我吃牌：端空碗敲筷子＋淚眼流口水超生動貼圖
  if (preset.id === 'hungry') {
    return (
      <div className={`relative inline-flex shrink-0 items-center justify-center ${boxCls}`}>
        <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]">
          {/* 白色貼紙描邊底圓 */}
          <circle cx="40" cy="40" r="36" fill="#fff7ed" stroke="#ffffff" strokeWidth="4" />
          <circle cx="40" cy="40" r="33" fill="#ffedd5" />
          {/* 臉部 */}
          <circle cx="40" cy="31" r="19" fill="#fde047" stroke="#9a3412" strokeWidth="2.5" />
          {/* 委屈八字眉 + 淚眼 */}
          <path d="M29 24 L35 27" stroke="#9a3412" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M51 24 L45 27" stroke="#9a3412" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="33" cy="31" r="3.2" fill="#451a03" />
          <circle cx="32" cy="30" r="1.1" fill="#ffffff" />
          <circle cx="47" cy="31" r="3.2" fill="#451a03" />
          <circle cx="46" cy="30" r="1.1" fill="#ffffff" />
          {/* 眼淚 */}
          <path d="M28 34 Q25 38 28 41 Q31 38 28 34 Z" fill="#38bdf8" />
          <path d="M52 34 Q49 38 52 41 Q55 38 52 34 Z" fill="#38bdf8" />
          {/* 大張哭餓嘴巴 + 口水 */}
          <ellipse cx="40" cy="41" rx="6.5" ry="5" fill="#dc2626" stroke="#7c2d12" strokeWidth="1.8" />
          <path d="M44 44 Q46 51 43 52 Q40 50 42 44 Z" fill="#7dd3fc" />
          {/* 空飯碗 */}
          <path d="M18 52 Q40 56 62 52 Q58 68 40 68 Q22 68 18 52 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="2.4" />
          <ellipse cx="40" cy="52" rx="22" ry="4.5" fill="#ffffff" stroke="#7c2d12" strokeWidth="2" />
          {/* 雙筷子敲碗 */}
          <line x1="52" y1="36" x2="72" y2="25" stroke="#b45309" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="54" y1="42" x2="74" y2="34" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
          {/* 肚子咕嚕聲波 */}
          <text x="11" y="23" fontSize="11" fontWeight="900" fill="#ea580c">餓</text>
        </svg>
      </div>
    );
  }

  // 2. 你又放槍了，哈哈哈！：爆笑噴淚＋指人嘲諷漫畫星爆貼圖
  if (preset.id === 'gunner_laugh') {
    return (
      <div className={`relative inline-flex shrink-0 items-center justify-center ${boxCls}`}>
        <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]">
          {/* 漫畫星爆背景 */}
          <polygon
            points="40,3 49,17 65,11 63,27 78,34 65,45 73,60 57,61 54,77 40,67 26,77 23,61 7,60 15,45 2,34 17,27 15,11 31,17"
            fill="#fef08a"
            stroke="#ffffff"
            strokeWidth="3.5"
          />
          {/* 歪頭大笑臉 */}
          <g transform="rotate(-10 40 42)">
            <circle cx="40" cy="42" r="22" fill="#facc15" stroke="#92400e" strokeWidth="2.6" />
            {/* 笑到彎起的眼睛 > < */}
            <path d="M27 34 L35 38 L27 41" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M53 34 L45 38 L53 41" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {/* 噴飛笑淚 */}
            <path d="M22 39 Q12 43 16 49 Q23 48 25 42 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.2" />
            <path d="M58 39 Q68 43 64 49 Q57 48 55 42 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.2" />
            {/* 超大張嘴爆笑 */}
            <path d="M26 46 Q40 44 54 46 Q52 61 40 61 Q28 61 26 46 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2.2" />
            <path d="M30 47 Q40 46 50 47 L49 51 Q40 50 31 51 Z" fill="#ffffff" />
            <ellipse cx="40" cy="57" rx="7" ry="3.5" fill="#fb7185" />
          </g>
          {/* 漫畫「哈！」字標 */}
          <text x="53" y="21" fontSize="14" fontWeight="900" fill="#dc2626" stroke="#ffffff" strokeWidth="2" paintOrder="stroke">
            哈!
          </text>
        </svg>
      </div>
    );
  }

  // 3. 冰的啦！都不進牌！：暴怒火紅翻麻將桌＋麻將牌滿天飛貼圖！
  if (preset.id === 'flip_table') {
    return (
      <div className={`relative inline-flex shrink-0 items-center justify-center ${boxCls}`}>
        <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]">
          {/* 爆炸衝擊紅底 */}
          <polygon
            points="40,2 50,15 67,9 65,26 79,35 66,47 74,63 56,63 50,78 40,67 28,78 24,63 6,63 14,47 1,35 15,26 13,9 30,15"
            fill="#fee2e2"
            stroke="#ffffff"
            strokeWidth="3.5"
          />
          {/* 飛起來的麻將牌 */}
          <g transform="rotate(-24 20 18)">
            <rect x="13" y="10" width="11" height="15" rx="2" fill="#ffffff" stroke="#065f46" strokeWidth="1.6" />
            <circle cx="18.5" cy="17.5" r="2.8" fill="#dc2626" />
          </g>
          <g transform="rotate(28 62 19)">
            <rect x="56" y="11" width="11" height="15" rx="2" fill="#ffffff" stroke="#065f46" strokeWidth="1.6" />
            <text x="61.5" y="21.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#15803d">發</text>
          </g>
          {/* 被掀翻的綠色麻將桌 */}
          <g transform="rotate(-22 44 55)">
            <rect x="18" y="45" width="48" height="11" rx="3" fill="#10b981" stroke="#78350f" strokeWidth="2.8" />
            <line x1="25" y1="56" x2="22" y2="69" stroke="#78350f" strokeWidth="3.8" strokeLinecap="round" />
            <line x1="59" y1="56" x2="62" y2="69" stroke="#78350f" strokeWidth="3.8" strokeLinecap="round" />
          </g>
          {/* 暴怒漲紅臉 */}
          <circle cx="34" cy="36" r="15" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.4" />
          {/* 暴怒眼眉 */}
          <path d="M25 30 L32 34" stroke="#450a0a" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M43 30 L36 34" stroke="#450a0a" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="29" cy="36" r="2.3" fill="#ffffff" />
          <circle cx="39" cy="36" r="2.3" fill="#ffffff" />
          {/* 吼叫大嘴 */}
          <path d="M27 42 Q34 39 41 42 Q39 49 34 49 Q29 49 27 42 Z" fill="#450a0a" />
          {/* 爆青筋 💢 */}
          <path d="M43 22 L46 25 L49 22 M43 28 L46 25 L49 28" stroke="#fef08a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  // 其餘 13 款：漫畫白邊大貼紙圓章＋雙飄浮動態小圖示
  const emojiSize =
    size === 'lg' ? 'text-4xl sm:text-[42px]' : size === 'md' ? 'text-3xl' : 'text-2xl';
  const decoSize = size === 'lg' ? 'text-sm sm:text-base' : 'text-[11px]';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-br ${preset.gradient} shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${boxCls}`}
    >
      <span className={`leading-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.4)] ${emojiSize}`}>
        {preset.emoji}
      </span>
      <span className={`pointer-events-none absolute -right-1.5 -top-1.5 leading-none drop-shadow ${decoSize}`}>
        {preset.accentIcons[0]}
      </span>
      <span className={`pointer-events-none absolute -bottom-1 -left-1.5 leading-none drop-shadow ${decoSize}`}>
        {preset.accentIcons[1]}
      </span>
    </div>
  );
}

export type StickerSlot = 'top' | 'bottom' | 'left' | 'right' | 'spectator';

/** 依發送者方位（對家／上家／下家／自己）精準停靠於該家專屬無牌空白區，帶指向箭頭一眼知道是誰按的，且 100% 不會擋住手牌、牌河與吃碰槓！ */
export function TableStickerStage({
  slot,
  senderName,
  senderAvatarId,
  senderAvatarColor,
  senderSeatLabel,
  emoji,
  label,
  phoneLandscape = false,
}: {
  slot: StickerSlot;
  senderName: string;
  senderAvatarId?: string;
  senderAvatarColor?: string;
  senderSeatLabel?: string;
  emoji: string;
  label: string;
  phoneLandscape?: boolean;
}) {
  const preset = matchStickerPreset(emoji, label);
  const motionCls = getMotionClass(preset.motion);

  // 1. 手機橫向：停靠於各家角落無牌區（對家＝頂中、上家＝左上、下家＝右上、自己＝左下）
  if (phoneLandscape) {
    const posCls =
      slot === 'left'
        ? 'left-1.5 top-[30px]'
        : slot === 'right'
          ? 'right-1.5 top-[30px]'
          : slot === 'bottom'
            ? 'bottom-[86px] left-1.5'
            : 'left-1/2 top-0.5 -translate-x-1/2';

    const tailAlignCls =
      slot === 'left' || slot === 'bottom'
        ? 'left-5'
        : slot === 'right'
          ? 'right-5'
          : 'left-1/2 -translate-x-1/2';

    return (
      <div className={`sticker-pop-in pointer-events-none absolute z-[60] max-w-[46vw] ${posCls}`}>
        <div
          className={`relative flex items-center gap-1.5 rounded-2xl border-2 ${preset.borderClass} bg-gradient-to-r ${preset.gradient} px-2 py-1 shadow-[0_8px_22px_rgba(0,0,0,0.75)]`}
        >
          <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-b from-white/25 via-transparent to-black/25" />
          <div className={`relative z-10 shrink-0 ${motionCls}`}>
            <span className="text-xl leading-none drop-shadow">{preset.emoji}</span>
          </div>
          <div className="relative z-10 min-w-0">
            <div className="flex items-center gap-1 text-[9px] font-black leading-none text-amber-100">
              {senderSeatLabel && (
                <span className="rounded bg-stone-950/75 px-1 py-0.5 text-amber-300">{senderSeatLabel}</span>
              )}
              <span className="max-w-[68px] truncate drop-shadow">{senderName}</span>
            </div>
            <span className="sticker-comic-text block truncate text-xs font-black leading-tight text-white">
              {label}
            </span>
          </div>
          {/* 指向發送者座位的對話小尖角 */}
          {slot !== 'spectator' && (
            <span
              className={`pointer-events-none absolute -bottom-1.5 h-3 w-3 rotate-45 border-b-2 border-r-2 ${preset.borderClass} bg-gradient-to-br ${preset.gradient} ${tailAlignCls}`}
            />
          )}
        </div>
      </div>
    );
  }

  // 2. 桌機版（lg+）停靠於牌桌四角無牌綠絨空白區（上家左上、下家右上、對家正上、自己左下）＋ 手機直向停靠於頂部／底部無牌條（上家左上、下家右上、對家正上、自己正下）
  const containerPosCls =
    slot === 'left'
      ? 'fixed left-1.5 top-1 lg:absolute lg:left-3 lg:top-[10%] xl:left-4'
      : slot === 'right'
        ? 'fixed right-1.5 top-1 lg:absolute lg:right-3 lg:top-[10%] xl:right-4'
        : slot === 'bottom'
          ? 'fixed bottom-1 left-1/2 -translate-x-1/2 lg:absolute lg:bottom-[150px] lg:left-3 lg:translate-x-0 xl:bottom-[158px] xl:left-4'
          : 'fixed left-1/2 top-1 -translate-x-1/2 lg:absolute lg:top-0.5';

  const maxWCls =
    slot === 'left' || slot === 'right'
      ? 'max-w-[84vw] lg:max-w-[265px] xl:max-w-[325px]'
      : slot === 'bottom'
        ? 'max-w-[94vw] lg:max-w-[295px] xl:max-w-[350px]'
        : 'max-w-[94vw] lg:max-w-[460px]';

  const directionHint =
    slot === 'left'
      ? '↙ 上家'
      : slot === 'right'
        ? '下家 ↘'
        : slot === 'top'
          ? '▼ 對家'
          : slot === 'bottom'
            ? '▼ 你'
            : '旁觀';

  const desktopTailCls =
    slot === 'left' || slot === 'bottom'
      ? 'left-7'
      : slot === 'right'
        ? 'right-7'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div className={`sticker-pop-in pointer-events-none z-[60] ${containerPosCls} ${maxWCls}`}>
      <div
        className={`relative flex items-center gap-2 rounded-[1.4rem] border-[3px] ${preset.borderClass} bg-gradient-to-br ${preset.gradient} px-3 py-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.78)] sm:gap-2.5 sm:px-3.5 sm:py-2`}
      >
        {/* 內層亮光質感 */}
        <div className="pointer-events-none absolute inset-0 rounded-[1.25rem] bg-gradient-to-b from-white/25 via-transparent to-black/25" />

        {/* 動態手繪／漫畫貼圖本體 */}
        <div className={`relative z-10 shrink-0 ${motionCls}`}>
          <StickerArtwork preset={preset} size="md" />
        </div>

        {/* 發送者方位＋頭像＋超大粗體漫畫描邊台詞 */}
        <div className="relative z-10 flex min-w-0 flex-col items-start">
          <div className="mb-0.5 flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-950/80 px-2 py-0.5 text-[10px] font-black text-amber-200 sm:text-xs">
              <AvatarPortrait
                avatarId={senderAvatarId}
                nickname={senderName}
                avatarColor={senderAvatarColor}
                className="h-4 w-4 ring-1 ring-amber-300/80"
              />
              {senderSeatLabel && <span className="text-amber-300">{senderSeatLabel}・</span>}
              <span className="max-w-[90px] truncate sm:max-w-[120px]">{senderName}</span>
            </span>
            <span className="inline-flex items-center rounded-full bg-stone-950/65 px-1.5 py-0.5 text-[10px] font-black tracking-wide text-yellow-200">
              {directionHint}
            </span>
          </div>
          {label && (
            <span className="sticker-comic-text text-sm font-black leading-snug tracking-wide text-white sm:text-lg lg:text-xl">
              {label}
            </span>
          )}
        </div>

        {/* 桌機版與對家／上家／下家：向下的漫畫對話尖角，直指發送者頭像 */}
        {slot !== 'spectator' && (
          <span
            className={`pointer-events-none absolute h-3.5 w-3.5 rotate-45 ${preset.borderClass} bg-gradient-to-br ${preset.gradient} ${
              slot === 'bottom'
                ? '-top-2 left-1/2 -translate-x-1/2 border-l-[3px] border-t-[3px] lg:-bottom-2 lg:left-7 lg:top-auto lg:translate-x-0 lg:border-b-[3px] lg:border-l-0 lg:border-r-[3px] lg:border-t-0'
                : `-bottom-2 border-b-[3px] border-r-[3px] ${desktopTailCls}`
            }`}
          />
        )}
      </div>
    </div>
  );
}

/** 不遮擋任何麻將牌（含吃碰槓）的貼圖選擇面板：
 *  - 桌機版：停靠於右側欄位（取代聊天欄，不覆蓋牌桌任何一吋）
 *  - 手機橫向：停靠於右側 Flex 欄（牌桌自然縮放於左側，不覆蓋牌面）
 *  - 手機直向：停靠於最頂端導覽／語音區（橫向滑動快選條，下方四家牌河、吃碰槓與手牌 100% 完整露出來！）
 */
export function StickerDockPanel({
  phoneLandscape = false,
  onSelect,
  onClose,
}: {
  phoneLandscape?: boolean;
  onSelect: (sticker: TableStickerPreset) => void;
  onClose: () => void;
}) {
  return (
    <>
      {/* 1. 桌機版（lg+）：右側專屬 Flex 貼圖欄，零遮擋所有麻將牌與吃碰槓 */}
      <aside className="hidden h-full w-80 shrink-0 flex-col border-l-2 border-amber-400/45 bg-stone-950/95 shadow-2xl lg:flex xl:w-96">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-300" />
            <span className="text-sm font-black text-amber-200">麻將嘴砲貼圖（不遮牌）</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-900 px-2 py-1 text-xs font-bold text-stone-300 transition hover:border-amber-400 hover:text-amber-200"
            aria-label="關閉貼圖選單"
          >
            <X className="h-3.5 w-3.5" />
            <span>關閉</span>
          </button>
        </div>

        <div className="custom-scrollbar flex-1 space-y-2 overflow-y-auto p-3">
          {TABLE_STICKERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className={`group flex w-full items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition hover:-translate-y-0.5 hover:brightness-110 active:scale-95 ${
                item.featured
                  ? 'border-amber-400/80 bg-gradient-to-r from-amber-950/85 via-stone-900 to-stone-900 shadow-md shadow-amber-500/15'
                  : 'border-stone-800 bg-stone-900/90 hover:border-amber-400/70'
              }`}
            >
              <div className="transition-transform duration-200 group-hover:scale-110">
                <StickerArtwork preset={item} size="sm" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center gap-1">
                  <span
                    className={`rounded-md bg-gradient-to-r ${item.gradient} px-1.5 py-0.5 text-[10px] font-black text-stone-950`}
                  >
                    {item.badge}
                  </span>
                  {item.featured && (
                    <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-black text-rose-300">
                      熱門
                    </span>
                  )}
                </div>
                <p className="text-sm font-black leading-snug text-stone-100 group-hover:text-amber-200">
                  {item.label}
                </p>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* 2. 手機橫向：右側 Flex 精巧貼圖欄（與牌桌並列，絕不覆蓋任何一張牌） */}
      {phoneLandscape ? (
        <aside className="flex h-full w-[225px] shrink-0 flex-col border-l-2 border-amber-400/50 bg-stone-950/98 pr-[env(safe-area-inset-right)] shadow-2xl lg:hidden">
          <div className="flex shrink-0 items-center justify-between gap-1 border-b border-stone-800 px-2 py-1.5">
            <div className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span className="text-xs font-black text-amber-200">嘴砲貼圖</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-stone-700 bg-stone-900 p-1 text-stone-300 hover:text-amber-200"
              aria-label="關閉貼圖選單"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="custom-scrollbar flex-1 space-y-1.5 overflow-y-auto p-1.5">
            {TABLE_STICKERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                className={`flex w-full items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition active:scale-95 ${
                  item.featured
                    ? 'border-amber-400/80 bg-amber-950/65'
                    : 'border-stone-800 bg-stone-900/90'
                }`}
              >
                <StickerArtwork preset={item} size="sm" />
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-black leading-snug text-stone-100">
                    {item.label}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </aside>
      ) : (
        /* 3. 手機直向：停靠於最上方導覽列／語音列區塊（84px 內橫向快選），下方牌桌所有牌含吃碰槓 100% 無遮擋！ */
        <div className="fixed inset-x-0 top-0 z-50 flex h-[84px] flex-col justify-center border-b-2 border-amber-400/75 bg-stone-950/98 px-2 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.8)] backdrop-blur-md lg:hidden">
          <div className="mb-1 flex items-center justify-between gap-2 px-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              左右滑動點選貼圖（不擋下方牌桌）
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-0.5 rounded-md border border-stone-700 bg-stone-900 px-2 py-0.5 text-[11px] font-bold text-stone-200 active:scale-95"
            >
              <X className="h-3 w-3" />
              <span>關閉</span>
            </button>
          </div>
          <div className="custom-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
            {TABLE_STICKERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-1 text-left transition active:scale-95 ${
                  item.featured
                    ? 'border-amber-400/85 bg-gradient-to-r from-amber-950/90 to-stone-900'
                    : 'border-stone-700 bg-stone-900'
                }`}
              >
                <StickerArtwork preset={item} size="sm" />
                <span className="whitespace-nowrap text-xs font-black text-stone-100">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
