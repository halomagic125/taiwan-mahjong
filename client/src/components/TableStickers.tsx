import { Sparkles, X } from 'lucide-react';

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

/** 牌桌座位上彈出的超大生動漫畫風 Sticker 氣泡 */
export function TableStickerBubble({
  emoji,
  label,
  placement,
  compact = false,
}: {
  emoji: string;
  label: string;
  placement: 'top' | 'bottom' | 'left' | 'right';
  compact?: boolean;
}) {
  const preset = matchStickerPreset(emoji, label);
  const motionCls = getMotionClass(preset.motion);

  const positionCls =
    placement === 'top'
      ? 'top-full mt-1.5 left-1/2 -translate-x-1/2'
      : placement === 'bottom'
        ? 'bottom-full mb-2 left-1/2 -translate-x-1/2'
        : placement === 'left'
          ? '-top-14 left-0 sm:-top-16'
          : '-top-14 right-0 sm:-top-16';

  return (
    <div
      className={`sticker-pop-in pointer-events-none absolute z-50 ${positionCls}`}
    >
      <div
        className={`relative flex items-center gap-2 rounded-[1.5rem] border-[3px] ${preset.borderClass} bg-gradient-to-br ${preset.gradient} shadow-[0_12px_30px_rgba(0,0,0,0.65)] ${
          compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2 sm:gap-3 sm:px-4 sm:py-2.5'
        }`}
      >
        {/* 內層亮光質感 */}
        <div className="pointer-events-none absolute inset-0 rounded-[1.35rem] bg-gradient-to-b from-white/25 via-transparent to-black/25" />

        {/* 動態手繪／漫畫貼圖本體 */}
        <div className={`relative z-10 ${motionCls}`}>
          <StickerArtwork preset={preset} size={compact ? 'sm' : 'lg'} />
        </div>

        {/* 放大粗體漫畫描邊台詞 */}
        {label && (
          <div className="relative z-10 flex flex-col items-start">
            <span className="mb-0.5 inline-flex items-center rounded-full bg-stone-950/70 px-2 py-0.5 text-[10px] font-black tracking-wider text-amber-200 sm:text-xs">
              {preset.badge}
            </span>
            <span
              className={`sticker-comic-text whitespace-nowrap font-black leading-tight tracking-wide text-white ${
                compact ? 'text-sm' : 'text-base sm:text-xl lg:text-2xl'
              }`}
            >
              {label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/** 放大易讀的生動貼圖選擇面板 */
export function EmojiStickerPicker({
  onSelect,
  onClose,
}: {
  onSelect: (sticker: TableStickerPreset) => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute bottom-full right-0 z-50 mb-2 w-[min(94vw,680px)] rounded-2xl border-2 border-amber-400/75 bg-stone-950/95 p-3 shadow-[0_18px_50px_rgba(0,0,0,0.85)] backdrop-blur-md">
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-stone-800 pb-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <span className="text-sm font-black text-amber-200 sm:text-base">
            麻將嘴砲生動貼圖（點選即送出）
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-stone-700 bg-stone-900 p-1 text-stone-300 transition hover:border-amber-400 hover:text-amber-200"
          aria-label="關閉貼圖選單"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="custom-scrollbar grid max-h-[52vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {TABLE_STICKERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item)}
            className={`group flex items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition hover:-translate-y-0.5 hover:brightness-110 active:scale-95 ${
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
              <p className="text-sm font-black leading-snug text-stone-100 group-hover:text-amber-200 sm:text-[15px]">
                {item.label}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
