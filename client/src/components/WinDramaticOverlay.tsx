import { CloudLightning, Crown, Flame, Sparkles, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { SEAT_LABELS, SEAT_ORDER, type PlayerInfo, type SeatKey } from '../types/lobby';
import type { ClientGameState } from '../types/mahjong';
import { AvatarPortrait } from './AvatarPortrait';
import { MahjongTile } from './MahjongTile';

interface WinDramaticOverlayProps {
  gameState: ClientGameState;
  seatPlayers: Record<SeatKey, PlayerInfo | null>;
  onSkip: () => void;
}

const GUNNER_ANGUISH_LINES = [
  '啊啊啊！早知道打另一張啦！！😫',
  '手賤打出這張...我的錢包在哭泣 💸',
  '天啊！居然剛好放槍給這張！！⚡',
  '怎麼會這樣...我心好痛 😭',
  '不敢相信！竟然一槍斃命 💀',
];

const ZIMO_PARTICLES = [
  { left: '5%', delay: '0ms', icon: '✨' },
  { left: '12%', delay: '180ms', icon: '💰' },
  { left: '20%', delay: '90ms', icon: '🎆' },
  { left: '28%', delay: '320ms', icon: '🌟' },
  { left: '36%', delay: '60ms', icon: '🔥' },
  { left: '44%', delay: '240ms', icon: '🀄' },
  { left: '52%', delay: '140ms', icon: '💰' },
  { left: '60%', delay: '360ms', icon: '🎉' },
  { left: '68%', delay: '100ms', icon: '✨' },
  { left: '76%', delay: '280ms', icon: '🎆' },
  { left: '84%', delay: '160ms', icon: '🌟' },
  { left: '92%', delay: '390ms', icon: '💰' },
];

export function WinDramaticOverlay({ gameState, seatPlayers, onSkip }: WinDramaticOverlayProps) {
  const { result, lastEvent } = gameState;

  const anguishQuote = useMemo(() => {
    const seed = lastEvent.id.charCodeAt(0) + lastEvent.id.charCodeAt(lastEvent.id.length - 1);
    return GUNNER_ANGUISH_LINES[seed % GUNNER_ANGUISH_LINES.length];
  }, [lastEvent.id]);

  if (!result || result.outcome === 'draw' || !result.winnerSeat) return null;

  const isZimo = result.outcome === 'zimo';
  const isRobbingKong = lastEvent.actionLabel === '搶槓胡';
  const winnerSeat = result.winnerSeat;
  const winner = seatPlayers[winnerSeat];
  const winAmount = result.chipDeltas[winnerSeat] ?? 0;

  const loserSeat = result.loserSeat;
  const loser = loserSeat ? seatPlayers[loserSeat] : null;
  const loseAmount = loserSeat ? Math.abs(result.chipDeltas[loserSeat] ?? 0) : 0;

  const highlightTags = result.taiItems
    .filter((i) => i.tai > 0)
    .slice(0, 4)
    .map((i) => `${i.name} +${i.tai}台`);

  return (
    <div
      onClick={onSkip}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSkip();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-stone-950/88 p-3 backdrop-blur-md"
    >
      {/* 背景衝擊波與自摸專屬旋轉金光 */}
      <div
        className={`zimo-sunburst pointer-events-none absolute h-[155vmax] w-[155vmax] ${
          isZimo ? 'opacity-95' : 'opacity-45'
        }`}
      />
      <div
        className={`shockwave-ring pointer-events-none absolute h-72 w-72 rounded-full border-[10px] ${
          isZimo ? 'border-yellow-300 shadow-[0_0_120px_#facc15]' : 'border-rose-500 shadow-[0_0_100px_#f43f5e]'
        }`}
      />
      <div
        className={`shockwave-ring pointer-events-none absolute h-56 w-56 rounded-full border-[6px] ${
          isZimo ? 'border-amber-200 shadow-[0_0_80px_#fde047]' : 'border-amber-400'
        }`}
        style={{ animationDelay: '140ms' }}
      />
      <div
        className={`shockwave-ring pointer-events-none absolute h-40 w-40 rounded-full border-4 ${
          isZimo ? 'border-white' : 'border-rose-300'
        }`}
        style={{ animationDelay: '280ms' }}
      />

      {/* 飄散金幣與星芒特效 */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ZIMO_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            style={{ left: p.left, animationDelay: p.delay }}
            className="confetti-pop absolute bottom-12 text-2xl sm:text-3xl"
          >
            {p.icon}
          </span>
        ))}
      </div>

      {/* 主視覺內容卡片 */}
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-3.5 text-center sm:gap-5">
        {/* 巨型震撼砸入大字 */}
        <div className="win-title-slam flex flex-col items-center gap-1.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1 text-xs font-black tracking-widest shadow-lg sm:text-sm ${
              isZimo
                ? 'border-yellow-300 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-stone-950'
                : 'border-rose-400/80 bg-rose-950/90 text-amber-200'
            }`}
          >
            {isZimo ? <Sparkles className="h-4 w-4" /> : <Flame className="h-4 w-4 text-rose-400" />}
            <span>{isZimo ? '天選之人・三家通殺！' : isRobbingKong ? '驚天逆轉・搶槓成功！' : '一槍斃命・精準胡牌！'}</span>
          </div>

          <h2
            className={`text-6xl font-black tracking-[0.16em] sm:text-8xl ${
              isZimo
                ? 'bg-gradient-to-b from-white via-yellow-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_10px_36px_rgba(250,204,21,0.95)]'
                : 'bg-gradient-to-b from-amber-100 via-rose-400 to-red-600 bg-clip-text text-transparent drop-shadow-[0_10px_36px_rgba(244,63,94,0.95)]'
            }`}
          >
            {isZimo ? '自 摸 ！' : isRobbingKong ? '搶 槓 胡 ！' : '胡 牌 ！'}
          </h2>
        </div>

        {/* ===== 自摸模式：超華麗贏家主秀 + 三家集體哀嚎 ===== */}
        {isZimo ? (
          <div className="flex w-full flex-col items-center gap-3">
            {/* 贏家黃金主卡片 */}
            <div className="w-full rounded-3xl border-2 border-yellow-300 bg-gradient-to-br from-amber-950/95 via-stone-900/95 to-yellow-950/90 p-4 shadow-[0_0_50px_rgba(250,204,21,0.4)] sm:p-6">
              <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
                <div className="relative">
                  <AvatarPortrait
                    avatarId={winner?.avatarId}
                    nickname={winner?.nickname}
                    avatarColor={winner?.avatarColor}
                    isBot={Boolean(winner?.isBot)}
                    className="h-20 w-20 ring-4 ring-yellow-300 shadow-[0_0_32px_#facc15] sm:h-24 sm:w-24"
                  />
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-yellow-300 p-1.5 text-stone-950 shadow-lg">
                    <Crown className="h-4 w-4" />
                  </span>
                </div>

                <div className="text-left">
                  <div className="text-xs font-bold text-yellow-300">{SEAT_LABELS[winnerSeat]}・自摸大贏家</div>
                  <div className="text-xl font-black text-white sm:text-2xl">{winner?.nickname ?? '玩家'}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-yellow-400 px-2.5 py-0.5 text-sm font-black text-stone-950">
                      {result.totalTai} 台
                    </span>
                    <span className="text-xl font-black text-emerald-400 sm:text-2xl">
                      +${winAmount.toLocaleString()}
                    </span>
                  </div>
                </div>

                {result.winningTile && (
                  <div className="flex flex-col items-center gap-1 rounded-2xl border border-yellow-300/60 bg-stone-950/75 px-3 py-2 shadow-inner">
                    <span className="text-[10px] font-bold text-yellow-300">自摸張</span>
                    <MahjongTile tile={result.winningTile} size="hand" highlighted />
                  </div>
                )}
              </div>

              {highlightTags.length > 0 && (
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {highlightTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-yellow-300/50 bg-yellow-400/15 px-2.5 py-0.5 text-xs font-bold text-yellow-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 三家齊聲哀嚎區 */}
            <div className="grid w-full grid-cols-3 gap-2">
              {SEAT_ORDER.filter((s) => s !== winnerSeat).map((s) => {
                const victim = seatPlayers[s];
                const loss = Math.abs(result.chipDeltas[s] ?? 0);
                return (
                  <div
                    key={s}
                    className="flex flex-col items-center gap-1 rounded-2xl border border-indigo-400/30 bg-slate-950/90 px-2 py-2.5 text-center"
                  >
                    <div className="gunner-shake relative">
                      <AvatarPortrait
                        avatarId={victim?.avatarId}
                        nickname={victim?.nickname}
                        avatarColor={victim?.avatarColor}
                        isBot={Boolean(victim?.isBot)}
                        className="h-10 w-10 opacity-85 grayscale-[35%] ring-2 ring-indigo-400/60"
                      />
                      <span className="absolute -right-1.5 -top-1 text-sm">😭</span>
                    </div>
                    <div className="w-full truncate text-[11px] font-bold text-slate-200">
                      {victim?.nickname ?? SEAT_LABELS[s]}
                    </div>
                    <span className="text-xs font-black text-rose-400">-${loss.toLocaleString()}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ===== 放槍胡／搶槓胡模式：贏家榮耀 vs 放槍者烏雲閃電超懊惱對比 ===== */
          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
            {/* 左：胡牌大贏家 */}
            <div className="flex flex-col items-center justify-between gap-2.5 rounded-3xl border-2 border-amber-400 bg-gradient-to-br from-emerald-950/95 via-stone-900/95 to-amber-950/90 p-4 shadow-[0_0_36px_rgba(251,191,36,0.35)]">
              <div className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-black text-stone-950">
                <Crown className="h-3.5 w-3.5" />
                <span>胡牌贏家</span>
              </div>

              <div className="flex items-center gap-3">
                <AvatarPortrait
                  avatarId={winner?.avatarId}
                  nickname={winner?.nickname}
                  avatarColor={winner?.avatarColor}
                  isBot={Boolean(winner?.isBot)}
                  className="h-16 w-16 ring-4 ring-amber-300 shadow-lg sm:h-20 sm:w-20"
                />
                {result.winningTile && <MahjongTile tile={result.winningTile} size="sm" highlighted />}
              </div>

              <div>
                <div className="text-lg font-black text-white">{winner?.nickname ?? SEAT_LABELS[winnerSeat]}</div>
                <div className="text-xs text-amber-200/80">{SEAT_LABELS[winnerSeat]}</div>
                <div className="mt-1 flex items-center justify-center gap-2">
                  <span className="rounded-md bg-amber-500/25 px-2 py-0.5 text-xs font-black text-amber-200">
                    {result.totalTai} 台
                  </span>
                  <span className="text-xl font-black text-emerald-400">+${winAmount.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* 右：放槍者烏雲閃電超懊惱卡片 */}
            {loserSeat && (
              <div className="relative flex flex-col items-center justify-between gap-2.5 overflow-hidden rounded-3xl border-2 border-indigo-400/70 bg-gradient-to-b from-slate-900/98 via-indigo-950/95 to-stone-950/98 p-4 shadow-[0_0_36px_rgba(99,102,241,0.35)]">
                {/* 頭頂烏雲與閃電 */}
                <div className="pointer-events-none absolute right-3 top-2 flex items-center gap-1 text-sky-300/80">
                  <CloudLightning className="lightning-flash h-7 w-7 text-amber-300" />
                </div>
                <div className="pointer-events-none absolute left-3 top-3">
                  <Zap className="lightning-flash h-5 w-5 text-sky-300" style={{ animationDelay: '350ms' }} />
                </div>

                <div className="inline-flex items-center gap-1 rounded-full border border-rose-400/70 bg-rose-600 px-3 py-0.5 text-xs font-black text-white shadow">
                  <span>💥 {isRobbingKong ? '加槓被搶！' : '慘遭放槍！'}</span>
                </div>

                {/* 抖動懊惱頭像 */}
                <div className="gunner-shake relative my-0.5">
                  <AvatarPortrait
                    avatarId={loser?.avatarId}
                    nickname={loser?.nickname}
                    avatarColor={loser?.avatarColor}
                    isBot={Boolean(loser?.isBot)}
                    className="h-16 w-16 opacity-85 grayscale-[45%] ring-4 ring-indigo-400/80 sm:h-20 sm:w-20"
                  />
                  <span className="absolute -bottom-1 -right-2 text-2xl drop-shadow">😫</span>
                  <span className="absolute -left-2 -top-1 text-lg">💦</span>
                </div>

                <div>
                  <div className="text-lg font-black text-indigo-100">{loser?.nickname ?? SEAT_LABELS[loserSeat]}</div>
                  <div className="text-xs text-indigo-300/80">{SEAT_LABELS[loserSeat]}</div>
                  <div className="mt-1 text-xl font-black text-rose-400">-${loseAmount.toLocaleString()}</div>
                </div>

                {/* 爆笑懊惱台詞氣泡 */}
                <div className="w-full rounded-xl border border-indigo-400/35 bg-stone-950/85 px-3 py-1.5 text-xs font-bold text-indigo-200">
                  「{anguishQuote}」
                </div>
              </div>
            )}
          </div>
        )}

        <p className="text-[11px] font-medium text-stone-400">即將顯示詳細算台與四家攤牌（點擊任意處可立即略過）</p>
      </div>
    </div>
  );
}
