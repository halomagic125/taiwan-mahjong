import { useEffect, useRef, useState } from 'react';

interface TileWallCounterProps {
  playableRemaining: number;
  wallRemaining: number;
  compact?: boolean;
}

const TOTAL_PLAYABLE_SLOTS = 64; // 32 墩可摸區
const DEAD_WALL_SLOTS = 16; // 最後 8 墩（16 張）海底保留不能摸

/**
 * 1:1 視覺化麻將牌山倒數元件（共 40 墩 = 80 張，分上下兩排各 20 墩）：
 * - 前 32 墩（64 張）：翡翠綠可摸牌，每摸 1 張就精準少掉 1 張（先抽上層再抽下層）
 * - 最後 8 墩（16 張）：紅金色海底保留牆，以虛線分隔，標示不可再摸（摸至此線即流局）
 */
export function TileWallCounter({ playableRemaining, wallRemaining, compact = false }: TileWallCounterProps) {
  const prevCountRef = useRef(playableRemaining);
  const [pulseId, setPulseId] = useState(0);

  useEffect(() => {
    if (playableRemaining < prevCountRef.current) {
      setPulseId((n) => n + 1);
    }
    prevCountRef.current = playableRemaining;
  }, [playableRemaining]);

  const clampedPlayable = Math.max(0, Math.min(TOTAL_PLAYABLE_SLOTS, playableRemaining));
  const drawnCount = TOTAL_PLAYABLE_SLOTS - clampedPlayable; // 已從左邊抽走的張數（0..64）
  const deadCount = Math.max(0, Math.min(DEAD_WALL_SLOTS, wallRemaining - playableRemaining));

  const isCritical = clampedPlayable <= 10;
  const isLow = clampedPlayable > 10 && clampedPlayable <= 22;

  // 計算剛被摸走的那一張牌的座標，用來放置彈飛微動畫
  const lastDrawnSlot = Math.max(0, Math.min(TOTAL_PLAYABLE_SLOTS - 1, drawnCount - 1));
  const lastStack = Math.floor(lastDrawnSlot / 2);
  const lastRow = lastStack < 20 ? 0 : 1;
  const lastCol = lastStack % 20;
  const popLeftPct = ((lastCol + 0.5) / 20) * 100;
  const popTopPct = lastRow === 0 ? 18 : 62;

  const badgeTone = isCritical
    ? 'border-rose-400/90 bg-rose-950/85 text-rose-200 shadow-rose-500/30'
    : isLow
      ? 'border-amber-400/80 bg-amber-950/75 text-amber-200 shadow-amber-500/20'
      : 'border-emerald-400/55 bg-stone-950/85 text-emerald-100 shadow-emerald-950/40';

  const numberTone = isCritical ? 'text-rose-300' : isLow ? 'text-amber-300' : 'text-amber-200';

  const renderWallRow = (rowIdx: 0 | 1) => {
    const startStack = rowIdx * 20;
    const yBase = rowIdx === 0 ? 2 : 30;

    return Array.from({ length: 20 }).map((_, col) => {
      const stackIdx = startStack + col;
      const isDeadStack = stackIdx >= 32; // 第 32..39 墩 = 最後 8 墩（16 張）
      const topSlot = stackIdx * 2;
      const botSlot = stackIdx * 2 + 1;

      const x = 2 + col * 10.2 + (isDeadStack ? 3 : 0); // 紅金留底牆前多留 3px 間隔

      let topPresent: boolean;
      let botPresent: boolean;
      if (isDeadStack) {
        const deadOffset = (stackIdx - 32) * 2;
        topPresent = deadOffset < deadCount;
        botPresent = deadOffset + 1 < deadCount;
      } else {
        topPresent = topSlot >= drawnCount;
        botPresent = botSlot >= drawnCount;
      }

      const topFill = isDeadStack
        ? '#be123c'
        : isCritical
          ? '#f59e0b'
          : '#10b981';
      const topStroke = isDeadStack
        ? '#fda4af'
        : isCritical
          ? '#fde68a'
          : '#6ee7b7';
      const botFill = isDeadStack
        ? '#881337'
        : isCritical
          ? '#b45309'
          : '#047857';
      const botStroke = isDeadStack ? '#fb7185' : '#34d399';

      return (
        <g key={stackIdx}>
          {/* 留底 16 張前的金色虛線分隔線 */}
          {stackIdx === 32 && (
            <line
              x1={x - 2.2}
              y1={yBase - 1}
              x2={x - 2.2}
              y2={yBase + 22}
              stroke="#fbbf24"
              strokeWidth="1.2"
              strokeDasharray="2 1.5"
            />
          )}

          {/* 下層牌 */}
          <rect
            x={x}
            y={yBase + 10.5}
            width="8.4"
            height="9.8"
            rx="1.5"
            fill={botPresent ? botFill : '#1c1917'}
            stroke={botPresent ? botStroke : '#44403c'}
            strokeWidth="0.7"
            opacity={botPresent ? 1 : 0.25}
          />
          {botPresent && (
            <rect
              x={x + 0.6}
              y={yBase + 18.2}
              width="7.2"
              height="1.7"
              rx="0.5"
              fill={isDeadStack ? '#fde68a' : '#fef3c7'}
            />
          )}

          {/* 上層牌 */}
          <rect
            x={x}
            y={yBase + 1}
            width="8.4"
            height="9.8"
            rx="1.5"
            fill={topPresent ? topFill : '#1c1917'}
            stroke={topPresent ? topStroke : '#44403c'}
            strokeWidth="0.75"
            opacity={topPresent ? 1 : 0.22}
          />
          {topPresent && (
            <rect
              x={x + 0.6}
              y={yBase + 8.8}
              width="7.2"
              height="1.6"
              rx="0.5"
              fill={isDeadStack ? '#fef08a' : '#fffbeb'}
            />
          )}
        </g>
      );
    });
  };

  return (
    <div
      className={`flex w-full flex-col gap-1 rounded-xl border shadow-md transition-colors ${badgeTone} ${
        compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5 lg:px-3 lg:py-1.5'
      }`}
      title={`可摸剩 ${clampedPlayable} 張，最後 ${deadCount} 張（8 墩）為海底保留流局牆`}
    >
      {/* 上排：大字剩餘可摸張數＋色塊圖例 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 leading-none">
        <div className="flex items-baseline gap-1.5">
          <span className={compact ? 'text-[10px] font-bold opacity-85' : 'text-xs font-bold opacity-90 lg:text-sm'}>
            {isCritical ? '🔥 海底剩' : '可摸剩'}
          </span>
          <span
            key={`num-${pulseId}-${clampedPlayable}`}
            className={`count-bump-anim inline-block font-black tabular-nums ${numberTone} ${
              compact ? 'text-base' : 'text-2xl lg:text-3xl'
            }`}
          >
            {clampedPlayable}
          </span>
          <span className={compact ? 'text-[10px] font-bold opacity-85' : 'text-xs font-bold opacity-90 lg:text-sm'}>
            張
          </span>
        </div>

        <div className={`flex items-center gap-2 font-bold ${compact ? 'text-[9px]' : 'text-[11px] lg:text-xs'}`}>
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <span className={compact ? 'h-2 w-2 rounded-[2px] bg-emerald-400' : 'h-2.5 w-2.5 rounded-[2px] bg-emerald-400 lg:h-3 lg:w-3'} />
            可摸
          </span>
          <span className="inline-flex items-center gap-1 text-rose-300">
            <span className={compact ? 'h-2 w-2 rounded-[2px] border border-amber-300 bg-rose-600' : 'h-2.5 w-2.5 rounded-[2px] border border-amber-300 bg-rose-600 lg:h-3 lg:w-3'} />
            留底16張
          </span>
        </div>
      </div>

      {/* 下排：1:1 真實逐張減少的 40 墩（80 張）牌牆圖示（限制最大高度，避免在寬螢幕撐出垂直捲軸） */}
      <div className="relative mx-auto w-full max-w-[240px]">
        <svg viewBox="0 0 212 54" className="h-auto max-h-[54px] w-full" aria-label="麻將剩餘牌牆">
          {renderWallRow(0)}
          {renderWallRow(1)}
        </svg>

        {pulseId > 0 && drawnCount > 0 && (
          <div
            key={pulseId}
            style={{ left: `${popLeftPct}%`, top: `${popTopPct}%` }}
            className="tile-draw-pop pointer-events-none absolute h-3.5 w-2.5 -translate-x-1/2 rounded-[2px] border border-amber-200 bg-gradient-to-b from-emerald-400 to-emerald-700 shadow"
          />
        )}
      </div>
    </div>
  );
}
