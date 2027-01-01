import { Bot, Coins, Dices, Sparkles, UserPlus, Users } from 'lucide-react';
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
  const firstEmptySeat = SEAT_ORDER.find((key) => seats[key] === null) ?? null;
  const isFull = seatedCount === 4;
  const canInteract = gameStatus !== 'playing';
  const viewerIsHost = Boolean(isAdmin || (myPlayerId && hostId && myPlayerId === hostId));
  const needsToSit = Boolean(canInteract && !mySeat && !isFull);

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
        highlightSit={needsToSit}
        showBotButtons={Boolean(mySeat)}
        compact={compact}
        onSit={onSit}
        onStand={onStand}
        onKick={onKick}
        onAddBot={onAddBot}
        onRemoveBot={onRemoveBot}
      />
    );
  };

  /** 精簡版底台切換列（退居次要位置，絕不搶走主要按鈕焦點） */
  const renderCompactStakes = (tight = false) => {
    if (!canInteract) return null;
    return (
      <div className={`w-full border-t border-emerald-200/15 ${tight ? 'mt-1.5 pt-1.5' : 'mt-3 pt-2.5'}`}>
        <div className="mb-1 flex items-center justify-between gap-1 px-0.5 text-[10px] text-stone-400">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Coins className="h-3 w-3 text-amber-400/80" />
            底／台
          </span>
          <span className="font-bold text-amber-200/85">起始底金 ${stakes.initialChips.toLocaleString()}</span>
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
                className={`rounded-lg border px-1 py-1 text-[10.5px] font-bold transition active:scale-95 ${
                  active
                    ? 'border-amber-400/80 bg-amber-400/20 text-amber-200'
                    : 'border-stone-800 bg-stone-900/75 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                }`}
              >
                {preset.base}/{preset.tai}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  /** 中央動態步驟主控台：永遠只放大凸顯「當下最該按的那一步」 */
  const renderCenterActionPanel = (tight = false) => {
    // 步驟 3：已滿 4 人 → 巨型金色「開始遊戲」按鈕
    if (isFull) {
      return (
        <div
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-amber-400/85 bg-stone-950/88 text-center shadow-2xl shadow-amber-500/25 ${
            tight ? 'px-2.5 py-2' : 'max-w-[340px] px-4 py-4 sm:px-5 sm:py-5'
          }`}
        >
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
            <Sparkles className="h-3 w-3" />
            已滿 4 人・準備開打！
          </span>

          {mySeat ? (
            <button
              type="button"
              onClick={onStartGame}
              className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 font-black text-stone-950 shadow-xl shadow-amber-500/40 ring-2 ring-yellow-200/80 transition hover:brightness-110 active:scale-95 ${
                tight ? 'px-3 py-2.5 text-sm' : 'px-5 py-3.5 text-base sm:text-lg'
              }`}
            >
              <Dices className={tight ? 'h-4 w-4' : 'h-5 w-5'} />
              <span>開始遊戲（丟骰抓位）</span>
            </button>
          ) : (
            <p className="mt-2 rounded-xl bg-stone-900/90 px-3 py-2 text-xs font-semibold text-amber-200">
              您目前為觀戰者，等待桌上玩家點擊開始
            </p>
          )}

          {renderCompactStakes(tight)}
        </div>
      );
    }

    // 步驟 1：尚未入座 → 巨型翠綠「立即入座」主按鈕（讓人第一眼就知道先按這裡！）
    if (!mySeat) {
      return (
        <div
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-emerald-400/75 bg-stone-950/85 text-center shadow-2xl shadow-emerald-950/70 ${
            tight ? 'px-2.5 py-2' : 'max-w-[340px] px-4 py-4 sm:px-5 sm:py-5'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-black text-emerald-300">
            <Users className="h-3 w-3" />
            <span>步驟 1：請先入座（目前 {seatedCount}/4 人）</span>
          </div>

          {firstEmptySeat && canInteract && (
            <button
              type="button"
              onClick={() => onSit(firstEmptySeat)}
              className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-300 to-teal-400 font-black text-stone-950 shadow-xl shadow-emerald-500/35 ring-2 ring-emerald-200/70 transition hover:brightness-110 active:scale-95 ${
                tight ? 'px-3 py-2.5 text-sm' : 'px-5 py-3.5 text-base sm:text-lg'
              }`}
            >
              <UserPlus className={tight ? 'h-4 w-4' : 'h-5 w-5 stroke-[2.5]'} />
              <span>立即入座</span>
            </button>
          )}

          {!tight && (
            <p className="mt-1.5 text-[11px] text-emerald-100/70">
              或直接點擊四周任一「點擊入座」空位
            </p>
          )}

          {renderCompactStakes(tight)}
        </div>
      );
    }

    // 步驟 2：已入座但尚缺人 → 放大凸顯「一鍵補滿電腦」主操作區
    return (
      <div
        className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-amber-400/65 bg-stone-950/85 text-center shadow-2xl shadow-amber-950/50 ${
          tight ? 'px-2.5 py-2' : 'max-w-[340px] px-4 py-4 sm:px-5 sm:py-5'
        }`}
      >
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
          <Bot className="h-3.5 w-3.5" />
          <span>步驟 2：尚缺 {4 - seatedCount} 人・選擇電腦補位</span>
        </div>

        <p className={`mt-1 font-bold text-stone-200 ${tight ? 'text-[10.5px]' : 'text-xs'}`}>
          等朋友入座，或按下方一鍵補滿電腦馬上開打
        </p>

        {canInteract && (
          <div className={`grid w-full grid-cols-3 gap-1.5 ${tight ? 'mt-2' : 'mt-3 gap-2'}`}>
            {(['weak', 'medium', 'strong'] as BotDifficulty[]).map((diff) => {
              const isRec = diff === 'medium';
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onFillBots(diff)}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 font-black shadow-lg transition active:scale-95 ${
                    tight ? 'py-2 text-xs' : 'py-2.5 text-sm sm:py-3'
                  } ${
                    isRec
                      ? 'border-sky-300 bg-gradient-to-b from-sky-400 to-sky-500 text-stone-950 shadow-sky-500/35 hover:brightness-110'
                      : diff === 'weak'
                        ? 'border-slate-500/80 bg-slate-800 text-slate-100 hover:border-slate-300 hover:bg-slate-700'
                        : 'border-amber-400/80 bg-amber-950/90 text-amber-200 hover:border-amber-300 hover:bg-amber-900'
                  }`}
                >
                  <span>{BOT_DIFFICULTY_LABELS[diff]}電腦</span>
                  {!tight && (
                    <span className={`text-[9.5px] font-bold ${isRec ? 'text-stone-900/85' : 'opacity-70'}`}>
                      {diff === 'weak' ? '輕鬆打' : isRec ? '推薦' : '高手級'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {renderCompactStakes(tight)}
      </div>
    );
  };

  // 手機橫向專用：一屏 3 欄完整呈現 4 個座位＋中央主控台（免捲動、零裁切）
  if (phoneLandscape) {
    return (
      <div className="flex h-full min-h-0 w-full items-center justify-center p-0.5">
        <div className="mahjong-wood-frame flex h-full w-full max-w-[820px] flex-col rounded-2xl p-1">
          <div className="mahjong-felt grid h-full min-h-0 flex-1 grid-cols-12 items-center gap-2 rounded-xl border border-amber-400/30 p-2">
            {/* 左欄：西風位＋北風位 */}
            <div className="col-span-4 flex flex-col gap-1.5">
              {renderSeat('west', true)}
              {renderSeat('north', true)}
            </div>

            {/* 中央主控台 */}
            <div className="col-span-4 flex items-center justify-center">
              {renderCenterActionPanel(true)}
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
    <div className="flex w-full flex-col items-center justify-center px-1 py-0.5 sm:px-4 sm:py-3">
      {/* 放大桌機牌桌視野（max-w-820px），讓角色頭像與下一步重點按鈕一目了然 */}
      <div className="mahjong-wood-frame relative w-full max-w-[820px] rounded-2xl p-1.5 sm:rounded-[2.5rem] sm:p-4">
        <div className="mahjong-felt relative flex flex-col justify-between gap-2 rounded-xl border-2 border-amber-400/25 p-2 sm:min-h-[580px] sm:gap-0 sm:rounded-[2rem] sm:p-6">
          {/* 桌面內框裝飾線 */}
          <div className="pointer-events-none absolute inset-2 rounded-lg border border-emerald-200/10 sm:inset-4 sm:rounded-[1.5rem]" />

          {/* 手機直向專用：上排 西風位＋北風位 */}
          <div className="relative z-10 grid w-full grid-cols-2 gap-1.5 sm:hidden">
            {renderSeat('west', true)}
            {renderSeat('north', true)}
          </div>

          {/* 桌機上方座位：西風位 */}
          <div className="relative z-10 hidden justify-center sm:flex">{renderSeat('west')}</div>

          {/* 中列：左北風位 + 中央主控台 + 右南風位 */}
          <div className="relative z-10 flex flex-col items-center justify-between gap-2 sm:my-4 sm:flex-row sm:gap-4">
            {/* 桌面版左側：北風位 */}
            <div className="hidden sm:block">{renderSeat('north')}</div>

            {/* 中央動態焦點主控台 */}
            {renderCenterActionPanel(false)}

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
