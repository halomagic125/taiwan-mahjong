import { Bot, Coins, Dices, Users } from 'lucide-react';
import {
  BOT_DIFFICULTY_LABELS,
  SEAT_ORDER,
  STAKES_PRESETS,
  type BotDifficulty,
  type GameStatus,
  type PlayerInfo,
  type SeatKey,
  type StakesConfig,
  type StakesPresetId,
} from '../types/lobby';
import { SeatCard } from './SeatCard';

interface MahjongTableProps {
  seats: Record<SeatKey, PlayerInfo | null>;
  hostId: string | null;
  gameStatus: GameStatus;
  stakes: StakesConfig;
  myPlayerId: string | null;
  mySeat: SeatKey | null;
  speakingMap: Record<string, boolean>;
  isAdmin?: boolean;
  phoneLandscape?: boolean;
  onSit: (seat: SeatKey) => void;
  onStand: () => void;
  onKick: (seat: SeatKey) => void;
  onAddBot: (seat: SeatKey, difficulty: BotDifficulty) => void;
  onRemoveBot: (seat: SeatKey) => void;
  onFillBots: (difficulty: BotDifficulty) => void;
  onSetStakes: (presetId: StakesPresetId) => void;
  onStartGame: () => void;
}

export function MahjongTable({
  seats,
  hostId,
  gameStatus,
  stakes,
  myPlayerId,
  mySeat,
  speakingMap,
  isAdmin = false,
  phoneLandscape = false,
  onSit,
  onStand,
  onKick,
  onAddBot,
  onRemoveBot,
  onFillBots,
  onSetStakes,
  onStartGame,
}: MahjongTableProps) {
  const seatedCount = SEAT_ORDER.filter((key) => seats[key] !== null).length;
  const isFull = seatedCount === 4;
  const canInteract = gameStatus !== 'playing';
  const viewerIsHost = Boolean(isAdmin || (myPlayerId && hostId && myPlayerId === hostId));

  const renderSeat = (seatKey: SeatKey, compact = false) => {
    const occupant = seats[seatKey];
    const isMe = Boolean(occupant && myPlayerId && occupant.id === myPlayerId);
    const isHostPlayer = Boolean(occupant && hostId && occupant.id === hostId);
    const isSpeaking = Boolean(occupant && speakingMap[occupant.id]);

    return (
      <SeatCard
        seatKey={seatKey}
        player={occupant}
        isMe={isMe}
        isHostPlayer={isHostPlayer}
        viewerIsHost={viewerIsHost}
        isSpeaking={isSpeaking}
        canInteract={canInteract}
        compact={compact}
        onSit={onSit}
        onStand={onStand}
        onKick={onKick}
        onAddBot={onAddBot}
        onRemoveBot={onRemoveBot}
      />
    );
  };

  // 手機橫向專用：一屏 3 欄完整呈現 4 個座位＋底台＋補滿電腦＋開始遊戲（免捲動、零裁切）
  if (phoneLandscape) {
    return (
      <div className="flex h-full min-h-0 w-full items-center justify-center p-0.5">
        <div className="mahjong-wood-frame flex h-full w-full max-w-[820px] flex-col rounded-2xl p-1">
          <div className="mahjong-felt grid h-full min-h-0 flex-1 grid-cols-12 items-center gap-2 rounded-xl border border-amber-400/30 p-2">
            {/* 左欄：北風位＋西風位 */}
            <div className="col-span-4 flex flex-col gap-1.5">
              {renderSeat('west', true)}
              {renderSeat('north', true)}
            </div>

            {/* 中央控制盤：已入座、底台選擇、一鍵補滿電腦或開始遊戲 */}
            <div
              className={`col-span-4 flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center shadow-inner ${
                isFull
                  ? 'border-amber-400/75 bg-stone-950/85'
                  : 'border-emerald-300/25 bg-stone-950/65'
              }`}
            >
              <div className="mb-1 inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-950/80 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                <Users className="h-3 w-3 text-amber-300" />
                <span>已入座 {seatedCount} / 4 人</span>
              </div>

              {canInteract && (
                <div className="my-1 w-full rounded-lg border border-amber-400/25 bg-stone-900/80 p-1.5">
                  <div className="mb-1 flex items-center justify-center gap-1 text-[9.5px] font-bold text-amber-300">
                    <Coins className="h-2.5 w-2.5" />
                    <span>底／台（起始 ${stakes.initialChips.toLocaleString()}）</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['30_10', '300_100', '3000_1000'] as StakesPresetId[]).map((presetId) => {
                      const preset = STAKES_PRESETS[presetId];
                      const active = stakes.id === presetId;
                      return (
                        <button
                          key={presetId}
                          type="button"
                          onClick={() => onSetStakes(presetId)}
                          className={`rounded border px-0.5 py-0.5 text-[9px] font-black leading-tight transition active:scale-95 ${
                            active
                              ? 'border-amber-300 bg-amber-400 text-stone-950'
                              : 'border-stone-700 bg-stone-800 text-stone-300'
                          }`}
                        >
                          <div>{preset.base}/{preset.tai}</div>
                          <div className="text-[8px] font-bold opacity-80">
                            ${(preset.initialChips / 1000).toLocaleString()}K
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isFull ? (
                mySeat ? (
                  <button
                    type="button"
                    onClick={onStartGame}
                    className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-2 py-2 text-xs font-black text-stone-950 shadow-lg active:scale-95"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    <span>開始遊戲（丟骰抓位）</span>
                  </button>
                ) : (
                  <p className="mt-1 text-[10px] text-amber-200">已滿 4 人，等待桌上開打</p>
                )
              ) : (
                canInteract && (
                  <div className="mt-1 w-full border-t border-emerald-200/15 pt-1.5">
                    <div className="mb-1 flex items-center justify-center gap-1 text-[9.5px] font-semibold text-emerald-200">
                      <Bot className="h-3 w-3 text-amber-300" />
                      <span>一鍵補滿電腦</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['weak', 'medium', 'strong'] as BotDifficulty[]).map((diff) => (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => onFillBots(diff)}
                          className={`rounded border py-1 text-[10px] font-bold transition active:scale-95 ${
                            diff === 'weak'
                              ? 'border-slate-500/60 bg-slate-800 text-slate-200'
                              : diff === 'medium'
                                ? 'border-sky-500/60 bg-sky-950 text-sky-200'
                                : 'border-amber-500/70 bg-amber-950 text-amber-200'
                          }`}
                        >
                          {BOT_DIFFICULTY_LABELS[diff]}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>

            {/* 右欄：南風位＋東風位 */}
            <div className="col-span-4 flex flex-col gap-1.5">
              {renderSeat('south', true)}
              {renderSeat('east', true)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center justify-center px-1 py-0.5 sm:px-4 sm:py-5">
      {/* 經典麻將桌容器：手機直向採 2x2 精簡座位＋中央控制盤，一頁完整看到四家與所有按鈕免捲動 */}
      <div className="mahjong-wood-frame relative w-full max-w-[680px] rounded-2xl p-1.5 sm:rounded-[2.5rem] sm:p-4">
        <div className="mahjong-felt relative flex flex-col justify-between gap-2 rounded-xl border-2 border-amber-400/25 p-2 sm:min-h-[540px] sm:gap-0 sm:rounded-[2rem] sm:p-6">
          {/* 桌面內框裝飾線 */}
          <div className="pointer-events-none absolute inset-2 rounded-lg border border-emerald-200/10 sm:inset-4 sm:rounded-[1.5rem]" />

          {/* 手機直向專用：上排 西風位＋北風位（一頁全覽不裁切） */}
          <div className="relative z-10 grid w-full grid-cols-2 gap-1.5 sm:hidden">
            {renderSeat('west', true)}
            {renderSeat('north', true)}
          </div>

          {/* 桌機上方座位：西風位 */}
          <div className="relative z-10 hidden justify-center sm:flex">{renderSeat('west')}</div>

          {/* 中列：左北風位 + 中央牌桌狀態 + 右南風位 */}
          <div className="relative z-10 flex flex-col items-center justify-between gap-2 sm:my-4 sm:flex-row sm:gap-3">
            {/* 桌面版左側：北風位 */}
            <div className="hidden sm:block">{renderSeat('north')}</div>

            {/* 桌面中央控制盤 */}
            <div
              className={`flex w-full max-w-[320px] flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center shadow-inner transition-all sm:min-h-[190px] sm:max-w-[290px] sm:px-3.5 sm:py-3.5 ${
                isFull
                  ? 'border-amber-400/70 bg-stone-950/80 shadow-amber-500/20'
                  : 'border-emerald-300/20 bg-stone-950/60'
              }`}
            >
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-950/80 px-3 py-0.5 text-xs font-black text-emerald-200 sm:mb-1.5">
                <Users className="h-3.5 w-3.5 text-amber-300" />
                <span>已入座 {seatedCount} / 4 人</span>
              </div>

              {/* 底與台選擇器（開局前皆可調整） */}
              {canInteract && (
                <div className="my-1 w-full rounded-xl border border-amber-400/25 bg-stone-900/75 p-1.5 sm:my-1.5 sm:p-2">
                  <div className="mb-1 flex items-center justify-center gap-1 text-[11px] font-black text-amber-300 sm:text-[10px]">
                    <Coins className="h-3 w-3" />
                    <span>選擇底／台（起始 ${stakes.initialChips.toLocaleString()}）</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['30_10', '300_100', '3000_1000'] as StakesPresetId[]).map((presetId) => {
                      const preset = STAKES_PRESETS[presetId];
                      const active = stakes.id === presetId;
                      return (
                        <button
                          key={presetId}
                          type="button"
                          onClick={() => onSetStakes(presetId)}
                          className={`rounded-lg border px-1 py-1 text-[11px] font-black leading-tight transition active:scale-95 sm:text-[10px] ${
                            active
                              ? 'border-amber-300 bg-amber-400 text-stone-950 shadow'
                              : 'border-stone-700 bg-stone-800/90 text-stone-300 hover:border-amber-400/50 hover:text-amber-100'
                          }`}
                        >
                          <div>{preset.base}/{preset.tai}</div>
                          <div className="text-[9px] font-bold opacity-80">
                            起 ${preset.initialChips.toLocaleString()}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isFull ? (
                <>
                  <p className="mt-0.5 text-sm font-black tracking-wide text-amber-300 sm:mt-1 sm:text-base">
                    已滿 4 人，準備開打！
                  </p>
                  <p className="text-[10px] text-emerald-200/75">
                    東南西北四風圈・{stakes.label}
                  </p>
                  {mySeat ? (
                    <button
                      type="button"
                      onClick={onStartGame}
                      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-4 py-2 text-sm font-black text-stone-950 shadow-lg shadow-amber-500/30 transition hover:brightness-110 active:scale-95 sm:mt-2.5 sm:py-2.5"
                    >
                      <Dices className="h-4 w-4" />
                      <span>開始遊戲（丟骰抓位）</span>
                    </button>
                  ) : (
                    <p className="mt-1.5 rounded-lg bg-stone-900/80 px-3 py-1 text-xs text-stone-300">
                      您目前為觀戰者，等待桌上玩家點擊開始遊戲
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-[11px] leading-snug text-emerald-100/80 sm:mt-0.5 sm:text-xs">
                    {mySeat
                      ? `尚缺 ${4 - seatedCount} 位，可邀好友或補滿電腦`
                      : '點擊空位入座（開局後會丟骰子抓位）'}
                  </p>
                  {canInteract && (
                    <div className="mt-1.5 w-full border-t border-emerald-200/15 pt-1.5 sm:mt-2 sm:pt-2">
                      <div className="mb-1 flex items-center justify-center gap-1 text-[10px] font-semibold text-emerald-200/90">
                        <Bot className="h-3 w-3 text-amber-300" />
                        <span>一鍵補滿電腦（不作弊）</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['weak', 'medium', 'strong'] as BotDifficulty[]).map((diff) => (
                          <button
                            key={diff}
                            type="button"
                            onClick={() => onFillBots(diff)}
                            className={`rounded-lg border px-1.5 py-1 text-xs font-bold transition active:scale-95 ${
                              diff === 'weak'
                                ? 'border-slate-500/60 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                                : diff === 'medium'
                                  ? 'border-sky-500/60 bg-sky-950/90 text-sky-200 hover:bg-sky-800'
                                  : 'border-amber-500/70 bg-amber-950/90 text-amber-200 hover:bg-amber-800'
                            }`}
                          >
                            {BOT_DIFFICULTY_LABELS[diff]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 桌面版右側：南風位 */}
            <div className="hidden sm:block">{renderSeat('south')}</div>
          </div>

          {/* 手機直向專用：下排 南風位＋東風位 */}
          <div className="relative z-10 grid w-full grid-cols-2 gap-1.5 sm:hidden">
            {renderSeat('south', true)}
            {renderSeat('east', true)}
          </div>

          {/* 桌機下方座位：東風位 */}
          <div className="relative z-10 hidden justify-center sm:flex">{renderSeat('east')}</div>
        </div>
      </div>
    </div>
  );
}
