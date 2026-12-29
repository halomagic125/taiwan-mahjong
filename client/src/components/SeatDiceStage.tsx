import { ArrowRight, Bot, Dices, Hand, RotateCcw, Sparkles } from 'lucide-react';
import { INITIAL_CHIPS, SEAT_LABELS, SEAT_ORDER, SEAT_SHORT_LABELS, type StakesConfig } from '../types/lobby';
import type { SeatDiceState } from '../types/mahjong';

interface SeatDiceStageProps {
  seatDice: SeatDiceState;
  stakes: StakesConfig;
  myPlayerId: string | null;
  onRoll: () => void;
  onPickWind: (cardIndex: number) => void;
  onReturnToLobby: () => void;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

/** 台灣麻將經典骰子（1 點與 4 點為朱紅色） */
function DieFace({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-600 bg-stone-800/80 text-sm font-black text-stone-500 shadow-inner sm:h-12 sm:w-12">
        ?
      </div>
    );
  }

  const pips = PIP_POSITIONS[value] ?? [];
  const isRed = value === 1 || value === 4;

  return (
    <div className="relative h-11 w-11 rounded-xl border border-stone-300 bg-gradient-to-br from-white via-amber-50 to-stone-200 shadow-md sm:h-12 sm:w-12">
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 18 : 11}
            fill={isRed ? '#dc2626' : '#1c1917'}
          />
        ))}
      </svg>
    </div>
  );
}

export function SeatDiceStage({
  seatDice,
  stakes,
  myPlayerId,
  onRoll,
  onPickWind,
  onReturnToLobby,
}: SeatDiceStageProps) {
  const isRoller = myPlayerId !== null && myPlayerId === seatDice.rollerPlayerId;
  const canRoll = seatDice.subPhase === 'waiting_roll' && isRoller;

  const currentPickSeat =
    seatDice.subPhase === 'picking' ? seatDice.pickOrder[seatDice.currentPickIndex] ?? null : null;
  const currentPicker = currentPickSeat ? seatDice.participants[currentPickSeat] : null;
  const isMyPickTurn =
    seatDice.subPhase === 'picking' && currentPicker !== null && currentPicker.playerId === myPlayerId;

  return (
    <div className="custom-scrollbar flex h-full min-h-0 w-full flex-col overflow-y-auto py-1 sm:justify-center">
      <div className="mahjong-wood-frame mx-auto my-auto w-full max-w-2xl rounded-2xl p-2 sm:rounded-3xl sm:p-4">
        <div className="mahjong-felt flex flex-col gap-2.5 rounded-xl border-2 border-amber-400/35 p-3 sm:gap-4 sm:rounded-2xl sm:p-6">
          {/* 標題列 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/15 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Dices className="h-5 w-5 text-amber-300" />
                <h2 className="text-base font-black text-amber-200 sm:text-xl">搬風抓位・東位擲骰抓東南西北</h2>
              </div>
              <p className="mt-1 text-xs text-emerald-100/80">
                {stakes.label}・每人起始底金 ${INITIAL_CHIPS.toLocaleString()}・東位擲骰決定起抓位，抓到什麼風就坐哪個位子
              </p>
            </div>

            <button
              type="button"
              onClick={onReturnToLobby}
              className="flex items-center gap-1 rounded-lg border border-stone-600/80 bg-stone-950/75 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/60 hover:text-amber-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>返回大廳</span>
            </button>
          </div>

          {/* 步驟 1：東位丟 3 顆骰子 */}
          <div className="rounded-2xl border border-amber-400/35 bg-stone-950/65 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-amber-300">
                  步驟 1：目前東位「{seatDice.rollerNickname}」丟骰子
                </div>
                {seatDice.diceTotal !== null && seatDice.startSeat ? (
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-emerald-200 sm:text-sm">
                    <span>
                      擲出 <strong className="text-amber-300">{seatDice.diceTotal} 點</strong>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      由 <strong className="text-amber-200">{SEAT_LABELS[seatDice.startSeat]}</strong>（
                      {seatDice.participants[seatDice.startSeat].nickname}）開始逆時針抓牌！
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-stone-300">
                    {isRoller
                      ? '您目前坐東風位，請點擊右側按鈕丟 3 顆骰子！'
                      : `等待東位「${seatDice.rollerNickname}」丟骰子...`}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <DieFace value={seatDice.dice?.[0] ?? null} />
                <DieFace value={seatDice.dice?.[1] ?? null} />
                <DieFace value={seatDice.dice?.[2] ?? null} />
              </div>
            </div>

            {canRoll && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={onRoll}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-7 py-2.5 text-sm font-black text-stone-950 shadow-xl shadow-amber-500/30 transition hover:brightness-110 active:scale-95 sm:text-base"
                >
                  <Dices className="h-5 w-5" />
                  <span>東位按此丟骰子！</span>
                </button>
              </div>
            )}
          </div>

          {/* 步驟 2：桌面 4 張蓋著的東南西北風牌 */}
          <div className="rounded-2xl border border-emerald-300/25 bg-stone-950/55 p-3.5 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-emerald-200 sm:text-sm">
                步驟 2：四家依序從 4 張蓋牌中抓「東・南・西・北」風牌
              </div>
              {seatDice.subPhase === 'picking' && currentPicker && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black ${
                    isMyPickTurn
                      ? 'animate-pulse bg-amber-400 text-stone-950 shadow'
                      : 'border border-amber-400/40 bg-amber-950/60 text-amber-200'
                  }`}
                >
                  <Hand className="h-3.5 w-3.5" />
                  <span>{isMyPickTurn ? '輪到你！請點選任一張蓋著的牌' : `輪到「${currentPicker.nickname}」抓牌...`}</span>
                </span>
              )}
            </div>

            {/* 4 張風牌卡片 */}
            <div className="grid grid-cols-4 gap-2 sm:gap-4">
              {seatDice.cards.map((card) => {
                const isRevealed = card.revealedWind !== null;
                const isEast = card.revealedWind === 'east';
                const canClick = isMyPickTurn && !isRevealed;

                if (isRevealed && card.revealedWind) {
                  return (
                    <div
                      key={card.index}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2 text-center transition sm:p-3 ${
                        isEast
                          ? 'border-amber-400 bg-amber-950/45 shadow-lg shadow-amber-500/25'
                          : 'border-emerald-400/40 bg-stone-900/80'
                      }`}
                    >
                      {/* 翻開後的麻將風牌 */}
                      <div className="flex h-16 w-12 items-center justify-center rounded-xl border border-stone-300 border-b-4 border-b-emerald-800/80 bg-gradient-to-b from-amber-50 via-white to-stone-200 text-2xl font-black text-stone-900 shadow-md sm:h-20 sm:w-14 sm:text-3xl">
                        {SEAT_SHORT_LABELS[card.revealedWind]}
                      </div>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-black sm:text-xs ${
                          isEast ? 'bg-amber-400 text-stone-950' : 'bg-emerald-900/90 text-emerald-200'
                        }`}
                      >
                        {SEAT_LABELS[card.revealedWind]}
                        {isEast ? '（莊）' : ''}
                      </span>
                      <div className="w-full truncate text-[11px] font-bold text-stone-100">
                        {card.pickedByNickname}
                      </div>
                    </div>
                  );
                }

                // 尚未翻開的蓋著麻將牌背
                return (
                  <button
                    key={card.index}
                    type="button"
                    disabled={!canClick}
                    onClick={() => onPickWind(card.index)}
                    className={`group flex flex-col items-center gap-1.5 rounded-2xl border p-2 text-center transition sm:p-3 ${
                      canClick
                        ? 'cursor-pointer border-amber-400/85 bg-emerald-950/75 shadow-lg shadow-amber-500/20 hover:-translate-y-1 hover:border-amber-300 hover:bg-emerald-900/80 active:scale-95'
                        : 'cursor-default border-emerald-300/20 bg-stone-950/50 opacity-85'
                    }`}
                  >
                    <div
                      className={`flex h-16 w-12 items-center justify-center rounded-xl border-2 border-b-4 bg-gradient-to-b from-emerald-600 via-emerald-700 to-emerald-900 shadow-md transition sm:h-20 sm:w-14 ${
                        canClick
                          ? 'border-amber-300/90 group-hover:scale-105'
                          : 'border-emerald-300/40'
                      }`}
                    >
                      <div className="flex h-[76%] w-[72%] items-center justify-center rounded border border-emerald-200/30 bg-emerald-800/40 text-lg font-black text-emerald-200/75">
                        ?
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-200/80">
                      {canClick ? '點此抓取' : '蓋牌'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 抓牌順序條 */}
            {seatDice.pickOrder.length === 4 && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 border-t border-emerald-200/15 pt-2.5 text-[11px]">
                <span className="text-stone-400">抓牌順序：</span>
                {seatDice.pickOrder.map((seatKey, idx) => {
                  const p = seatDice.participants[seatKey];
                  const isCurrent = seatDice.subPhase === 'picking' && idx === seatDice.currentPickIndex;
                  const done = p.pickedWind !== null;
                  return (
                    <span
                      key={seatKey}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                        done
                          ? 'bg-emerald-950 text-emerald-300'
                          : isCurrent
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {p.isBot && <Bot className="h-3 w-3" />}
                      <span>
                        {idx + 1}. {p.nickname}
                      </span>
                      {p.pickedWind && <span>→{SEAT_SHORT_LABELS[p.pickedWind]}</span>}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* 完成橫幅 */}
          {seatDice.subPhase === 'done' && (
            <div className="flex justify-center">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/70 bg-amber-950/70 px-5 py-2.5 text-sm font-black text-amber-200 shadow-lg">
                <Sparkles className="h-4 w-4 animate-pulse text-amber-300" />
                <span>抓位完成！已依風牌入座，即將進入「東風東局」發牌...</span>
              </div>
            </div>
          )}

          {/* 尚未擲骰時的四家一覽 */}
          {seatDice.subPhase === 'waiting_roll' && (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {SEAT_ORDER.map((seatKey) => {
                const p = seatDice.participants[seatKey];
                return (
                  <div
                    key={seatKey}
                    className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs ${
                      seatKey === 'east'
                        ? 'border-amber-400/60 bg-amber-950/40 text-amber-100'
                        : 'border-emerald-200/15 bg-stone-950/50 text-stone-300'
                    }`}
                  >
                    <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[10px] font-black text-amber-300">
                      {SEAT_SHORT_LABELS[seatKey]}
                    </span>
                    <span className="truncate font-semibold">{p.nickname}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
