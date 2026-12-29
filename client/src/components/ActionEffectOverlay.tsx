import { SEAT_LABELS, type PlayerInfo, type SeatKey } from '../types/lobby';
import type { GameEventLog } from '../types/mahjong';
import { MahjongTile } from './MahjongTile';

interface ActionEffectOverlayProps {
  event: GameEventLog | null;
  seatPlayers: Record<SeatKey, PlayerInfo | null>;
}

const THEME_MAP: Record<
  string,
  {
    stamp: string;
    border: string;
    bg: string;
    titleColor: string;
    badgeBg: string;
    petals?: boolean;
  }
> = {
  chi: {
    stamp: '吃！',
    border: 'border-sky-400/80',
    bg: 'from-sky-950/95 via-stone-950/95 to-sky-900/90',
    titleColor: 'text-sky-300',
    badgeBg: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  },
  pong: {
    stamp: '碰！',
    border: 'border-emerald-400/80',
    bg: 'from-emerald-950/95 via-stone-950/95 to-emerald-900/90',
    titleColor: 'text-emerald-300',
    badgeBg: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  },
  kong: {
    stamp: '槓！',
    border: 'border-amber-400/85',
    bg: 'from-amber-950/95 via-stone-950/95 to-orange-950/90',
    titleColor: 'text-amber-300',
    badgeBg: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  ting: {
    stamp: '聽牌！',
    border: 'border-amber-300',
    bg: 'from-violet-950/95 via-stone-950/95 to-amber-950/95',
    titleColor: 'text-amber-300',
    badgeBg: 'bg-amber-500/25 text-amber-100 border-amber-300/60',
    petals: true,
  },
  flower: {
    stamp: '補花！',
    border: 'border-pink-400/85',
    bg: 'from-fuchsia-950/95 via-stone-950/95 to-pink-950/90',
    titleColor: 'text-pink-300',
    badgeBg: 'bg-pink-500/20 text-pink-100 border-pink-400/40',
    petals: true,
  },
  hu: {
    stamp: '胡牌！',
    border: 'border-rose-400',
    bg: 'from-rose-950/95 via-red-950/95 to-amber-950/95',
    titleColor: 'text-amber-300',
    badgeBg: 'bg-rose-500/25 text-amber-200 border-amber-400/60',
    petals: true,
  },
  zimo: {
    stamp: '自摸！',
    border: 'border-amber-300',
    bg: 'from-rose-950/95 via-amber-950/95 to-red-950/95',
    titleColor: 'text-yellow-300',
    badgeBg: 'bg-amber-400/25 text-yellow-200 border-amber-300/70',
    petals: true,
  },
};

const PETAL_POSITIONS = [
  { left: '12%', delay: '0ms', icon: '🌸' },
  { left: '28%', delay: '120ms', icon: '✨' },
  { left: '50%', delay: '60ms', icon: '🌺' },
  { left: '72%', delay: '160ms', icon: '✨' },
  { left: '86%', delay: '90ms', icon: '🌸' },
];

export function ActionEffectOverlay({ event, seatPlayers }: ActionEffectOverlayProps) {
  if (!event) return null;
  const theme = THEME_MAP[event.type];
  if (!theme) return null;

  const actorSeat = event.seat;
  const actorPlayer = actorSeat ? seatPlayers[actorSeat] : null;
  const displayStamp = event.actionLabel ? `${event.actionLabel}！` : theme.stamp;

  // 若為暗槓，他家視覺仍保持神祕，只顯示事件主標；明副露／補花／胡牌顯示對應牌面
  const tilesToShow =
    event.actionLabel === '暗槓'
      ? []
      : event.tiles && event.tiles.length > 0
        ? event.tiles
        : event.tile
          ? [event.tile]
          : [];

  return (
    <div
      key={event.id}
      className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4 sm:inset-0 sm:items-center"
    >
      <div
        className={`action-stamp-anim relative flex min-w-[200px] max-w-xs flex-col items-center gap-2 overflow-hidden rounded-3xl border-2 bg-gradient-to-br px-5 py-3.5 text-center shadow-2xl backdrop-blur-md sm:min-w-[240px] sm:max-w-sm sm:gap-2.5 sm:px-7 sm:py-5 ${theme.border} ${theme.bg}`}
      >
        {/* 補花／胡牌飄散花瓣與星芒 */}
        {theme.petals &&
          PETAL_POSITIONS.map((p, idx) => (
            <span
              key={idx}
              style={{ left: p.left, animationDelay: p.delay }}
              className="petal-float pointer-events-none absolute bottom-2 text-lg"
            >
              {p.icon}
            </span>
          ))}

        {/* 大字動作印章 */}
        <div
          className={`text-4xl font-black tracking-widest drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)] sm:text-5xl ${theme.titleColor}`}
        >
          {displayStamp}
        </div>

        {/* 執行動作的玩家身分 */}
        {actorSeat && (
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-bold sm:text-sm ${theme.badgeBg}`}
          >
            <span
              style={{ backgroundColor: actorPlayer?.avatarColor ?? '#10b981' }}
              className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black text-white"
            >
              {actorPlayer ? Array.from(actorPlayer.nickname)[0] : '雀'}
            </span>
            <span>{actorPlayer?.nickname ?? SEAT_LABELS[actorSeat]}</span>
            <span className="opacity-75">（{SEAT_LABELS[actorSeat]}）</span>
          </div>
        )}

        {/* 對應牌面預覽 */}
        {tilesToShow.length > 0 && (
          <div className="mt-1 flex items-center justify-center gap-1">
            {tilesToShow.map((t) => (
              <MahjongTile key={t.uid} tile={t} size="sm" highlighted />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
