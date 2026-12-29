import { useEffect, useRef, useState } from 'react';

interface TileWallCounterProps {
  playableRemaining: number;
  compact?: boolean;
}

const MAX_PLAYABLE_TILES = 64; // 144 - 65(開局四家手牌) - 16(海底保留) ≈ 63 張

/**
 * 視覺化麻將牌山倒數元件：
 * - 以立體翡翠牌墩 SVG 顯示剩餘牌量（隨張數減少而遞減）
 * - 每次張數減少觸發「摸牌飛起」微動畫與大字號跳動
 * - 剩餘 <= 10 張進入紅金海底倒數警示
 */
export function TileWallCounter({ playableRemaining, compact = false }: TileWallCounterProps) {
  const prevCountRef = useRef(playableRemaining);
  const [pulseId, setPulseId] = useState(0);

  useEffect(() => {
    if (playableRemaining < prevCountRef.current) {
      setPulseId((n) => n + 1);
    }
    prevCountRef.current = playableRemaining;
  }, [playableRemaining]);

  const pct = Math.max(0, Math.min(100, (playableRemaining / MAX_PLAYABLE_TILES) * 100));
  const totalStacks = 8;
  const activeStacks = playableRemaining === 0 ? 0 : Math.max(1, Math.ceil((pct / 100) * totalStacks));

  const isCritical = playableRemaining <= 10;
  const isLow = playableRemaining > 10 && playableRemaining <= 22;

  const badgeTone = isCritical
    ? 'border-rose-400/90 bg-rose-950/85 text-rose-200 shadow-rose-500/30'
    : isLow
      ? 'border-amber-400/80 bg-amber-950/75 text-amber-200 shadow-amber-500/20'
      : 'border-emerald-400/55 bg-stone-950/85 text-emerald-100 shadow-emerald-950/40';

  const numberTone = isCritical
    ? 'text-rose-300'
    : isLow
      ? 'text-amber-300'
      : 'text-amber-200';

  const barTone = isCritical ? 'bg-rose-500' : isLow ? 'bg-amber-400' : 'bg-emerald-400';

  return (
    <div
      className={`relative flex items-center gap-2 rounded-xl border shadow-md transition-colors ${badgeTone} ${
        compact ? 'px-2 py-1' : 'px-3 py-1.5'
      } ${isCritical ? 'animate-pulse' : ''}`}
      title={`牌牆還可摸 ${playableRemaining} 張（留 16 張流局）`}
    >
      {/* 3D 麻將牌山圖片＋抽牌彈飛動畫 */}
      <div className="relative shrink-0">
        <svg
          viewBox="0 0 88 32"
          className={compact ? 'h-6 w-14' : 'h-7 w-16 sm:h-8 sm:w-20'}
          aria-label="剩餘麻將牌山"
        >
          {/* 8 落雙層麻將牌墩 */}
          {Array.from({ length: totalStacks }).map((_, idx) => {
            const filled = idx < activeStacks;
            const x = 3 + idx * 10.2;
            return (
              <g key={idx} opacity={filled ? 1 : 0.16}>
                {/* 下層牌身 */}
                <rect
                  x={x}
                  y={16}
                  width="8.5"
                  height="11"
                  rx="1.6"
                  fill={filled ? '#065f46' : '#292524'}
                  stroke={filled ? '#34d399' : '#57534e'}
                  strokeWidth="0.7"
                />
                {/* 下層白色牌底邊 */}
                <rect x={x} y={24.5} width="8.5" height="2.6" rx="0.8" fill={filled ? '#fef3c7' : '#44403c'} />
                {/* 上層牌身 */}
                <rect
                  x={x}
                  y={7}
                  width="8.5"
                  height="10.5"
                  rx="1.6"
                  fill={filled ? (isCritical ? '#dc2626' : '#059669') : '#292524'}
                  stroke={filled ? (isCritical ? '#fca5a5' : '#6ee7b7') : '#57534e'}
                  strokeWidth="0.8"
                />
                {/* 上層白色牌底邊 */}
                <rect x={x} y={15} width="8.5" height="2.4" rx="0.8" fill={filled ? '#fffbeb' : '#44403c'} />
              </g>
            );
          })}
        </svg>

        {/* 每次剩餘張數減少時，在牌山右端觸發一張牌被摸走的彈起特效 */}
        {pulseId > 0 && (
          <div
            key={pulseId}
            className="tile-draw-pop pointer-events-none absolute -top-1 right-0 h-4 w-3 rounded-[2px] border border-amber-200 bg-gradient-to-b from-emerald-400 to-emerald-700 shadow"
          />
        )}
      </div>

      {/* 醒目剩餘張數與進度條 */}
      <div className="flex min-w-[54px] flex-col leading-none">
        <div className="flex items-baseline gap-1">
          <span className="text-[10px] font-bold opacity-80">{isCritical ? '海底剩' : '剩餘'}</span>
          <span
            key={`num-${pulseId}-${playableRemaining}`}
            className={`count-bump-anim inline-block font-black tabular-nums ${numberTone} ${
              compact ? 'text-base' : 'text-xl sm:text-2xl'
            }`}
          >
            {playableRemaining}
          </span>
          <span className="text-[10px] font-bold opacity-80">張</span>
        </div>
        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-stone-800">
          <div style={{ width: `${pct}%` }} className={`h-full transition-all duration-300 ${barTone}`} />
        </div>
      </div>
    </div>
  );
}
