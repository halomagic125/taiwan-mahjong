import { Clock, Flame, Flower2, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SEAT_LABELS } from '../types/lobby';
import {
  getCodeLabel,
  type ClaimDecision,
  type ClientClaimPrompt,
  type SelfActionOptions,
  type TileCode,
} from '../types/mahjong';
import { MahjongTile } from './MahjongTile';

interface ActionPromptBarProps {
  claimPrompt: ClientClaimPrompt | null;
  selfActions: SelfActionOptions | null;
  promptAngangCodes: TileCode[];
  promptJiagangCodes: TileCode[];
  tingMode: boolean;
  onToggleTingMode: () => void;
  onDeferKongs: () => void;
  onClaim: (decision: ClaimDecision) => void;
  onReplaceFlower: () => void;
  onZimo: () => void;
  onSelfKong: (type: 'angang' | 'jiagang', code: TileCode) => void;
}

const TOTAL_CLAIM_MS = 12_000;

export function ActionPromptBar({
  claimPrompt,
  selfActions,
  promptAngangCodes,
  promptJiagangCodes,
  tingMode,
  onToggleTingMode,
  onDeferKongs,
  onClaim,
  onReplaceFlower,
  onZimo,
  onSelfKong,
}: ActionPromptBarProps) {
  const [now, setNow] = useState(() => Date.now());
  const [choosingChi, setChoosingChi] = useState(false);

  useEffect(() => {
    setChoosingChi(false);
  }, [claimPrompt?.tile.uid, claimPrompt?.deadlineAt]);

  useEffect(() => {
    if (!claimPrompt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 120);
    return () => window.clearInterval(id);
  }, [claimPrompt]);

  // 1. 他家出牌後的吃／碰／明槓／胡倒數提示列（附倒數進度條與大尺寸拇指按鈕）
  if (claimPrompt) {
    const remainingMs = Math.max(0, claimPrompt.deadlineAt - now);
    const remainingSec = Math.ceil(remainingMs / 1000);
    const progressPct = Math.min(100, Math.max(0, (remainingMs / TOTAL_CLAIM_MS) * 100));
    const { options, respondedAction, tile, discarderSeat, isRobbingKong } = claimPrompt;

    return (
      <div
        className={`mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border-2 bg-stone-950/95 shadow-2xl backdrop-blur-md ${
          isRobbingKong
            ? 'border-rose-400 shadow-rose-950/80'
            : 'border-amber-400 shadow-amber-950/80'
        }`}
      >
        {/* 頂部倒數進度條 */}
        {!respondedAction && (
          <div className="h-1.5 w-full bg-stone-800">
            <div
              style={{ width: `${progressPct}%` }}
              className={`h-full transition-[width] duration-100 ${
                remainingSec <= 3 ? 'bg-rose-500' : 'bg-amber-400'
              }`}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2">
            <MahjongTile tile={tile} size="xs" highlighted />
            <div className="text-xs sm:text-sm">
              <div className={`font-black ${isRobbingKong ? 'text-rose-300' : 'text-amber-200'}`}>
                {isRobbingKong
                  ? `🔥 ${SEAT_LABELS[discarderSeat]} 加槓「${tile.label}」— 可搶槓胡！`
                  : `${SEAT_LABELS[discarderSeat]} 打出「${tile.label}」`}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-stone-300">
                <Clock className={`h-3.5 w-3.5 ${remainingSec <= 3 ? 'animate-pulse text-rose-400' : 'text-amber-400'}`} />
                <span>{respondedAction ? '已送出選擇，等待他家回應' : `請快點選擇（剩 ${remainingSec} 秒）`}</span>
              </div>
            </div>
          </div>

          {respondedAction ? (
            <span className="rounded-xl border border-emerald-400/40 bg-emerald-950/70 px-3 py-1.5 text-xs font-bold text-emerald-200">
              已選擇：
              {respondedAction === 'pass'
                ? '跳過'
                : respondedAction === 'chi'
                  ? '吃'
                  : respondedAction === 'pong'
                    ? '碰'
                    : respondedAction === 'minggang'
                      ? '槓'
                      : '胡'}
            </span>
          ) : (
            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
              {options.canHu && (
                <button
                  type="button"
                  onClick={() => onClaim({ action: 'hu' })}
                  className="flex min-w-[76px] flex-1 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-rose-600 via-red-500 to-amber-500 px-4 py-2.5 text-base font-black text-white shadow-lg shadow-rose-900/60 transition hover:brightness-110 active:scale-95 sm:flex-none sm:py-2"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{isRobbingKong ? '搶槓胡！' : '胡！'}</span>
                </button>
              )}

              {options.canMinggang && (
                <button
                  type="button"
                  onClick={() => onClaim({ action: 'minggang' })}
                  className="min-w-[64px] flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-base font-black text-stone-950 shadow transition hover:bg-amber-400 active:scale-95 sm:flex-none sm:py-2"
                >
                  槓
                </button>
              )}

              {options.canPong && (
                <button
                  type="button"
                  onClick={() => onClaim({ action: 'pong' })}
                  className="min-w-[64px] flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-base font-black text-stone-950 shadow transition hover:bg-emerald-400 active:scale-95 sm:flex-none sm:py-2"
                >
                  碰
                </button>
              )}

              {options.chiOptions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (options.chiOptions.length === 1) {
                      onClaim({
                        action: 'chi',
                        chiConsumeCodes: options.chiOptions[0].consumeCodes,
                      });
                    } else {
                      setChoosingChi((prev) => !prev);
                    }
                  }}
                  className="min-w-[64px] flex-1 rounded-xl bg-sky-500 px-4 py-2.5 text-base font-black text-stone-950 shadow transition hover:bg-sky-400 active:scale-95 sm:flex-none sm:py-2"
                >
                  吃{options.chiOptions.length > 1 ? `(${options.chiOptions.length})` : ''}
                </button>
              )}

              <button
                type="button"
                onClick={() => onClaim({ action: 'pass' })}
                className="flex min-w-[68px] items-center justify-center gap-1 rounded-xl border border-stone-600 bg-stone-800 px-3.5 py-2.5 text-sm font-bold text-stone-200 transition hover:bg-stone-700 active:scale-95 sm:py-2"
              >
                <X className="h-4 w-4" />
                <span>跳過</span>
              </button>
            </div>
          )}
        </div>

        {/* 多組吃牌順子選擇器 */}
        {choosingChi && !respondedAction && options.chiOptions.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-stone-800 bg-stone-900/90 px-3 py-2.5">
            <span className="text-xs font-semibold text-sky-300">選擇吃牌組合：</span>
            {options.chiOptions.map((opt) => {
              const key = opt.consumeCodes.join('-');
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onClaim({ action: 'chi', chiConsumeCodes: opt.consumeCodes })}
                  className="rounded-lg border border-sky-400/60 bg-sky-950/90 px-3 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-800 active:scale-95"
                >
                  {opt.displayCodes.map((c) => getCodeLabel(c)).join('・')}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 2. 手上有花牌待補（開局起手拿花或摸到花牌）
  if (selfActions && selfActions.pendingFlowers.length > 0) {
    const names = selfActions.pendingFlowers.map((f) => f.label).join('、');
    return (
      <div className="flower-shimmer mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-pink-400/90 bg-gradient-to-r from-fuchsia-950/95 via-stone-950/95 to-pink-950/95 px-3.5 py-2 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            {selfActions.pendingFlowers.map((f) => (
              <MahjongTile key={f.uid} tile={f} size="xs" flowerGlow />
            ))}
          </div>
          <div className="text-xs sm:text-sm">
            <div className="font-black text-pink-200">拿到花牌（{names}）！</div>
            <div className="hidden text-[11px] text-pink-200/75 sm:block">點擊右側按鈕補花並從牌尾補牌</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onReplaceFlower}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-amber-400 px-4 py-2 text-sm font-black text-stone-950 shadow-lg transition hover:brightness-110 active:scale-95"
        >
          <Flower2 className="h-4 w-4" />
          <span>補花（{selfActions.pendingFlowers.length} 張）</span>
        </button>
      </div>
    );
  }

  // 3. 輪到自己出牌時的自摸／聽牌／首次暗槓／首次加槓按鈕列
  if (selfActions) {
    const canTing = selfActions.tingOptions.length > 0;
    const hasFirstTimeKong = promptAngangCodes.length > 0 || promptJiagangCodes.length > 0;
    if (!selfActions.canZimo && !canTing && !hasFirstTimeKong) {
      return null;
    }

    return (
      <div
        className={`mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 shadow-xl backdrop-blur-md ${
          tingMode
            ? 'border-violet-400 bg-violet-950/95 shadow-violet-900/60'
            : 'border-amber-400/70 bg-stone-950/95'
        }`}
      >
        <span className="text-xs font-bold text-amber-200 sm:text-sm">
          {tingMode
            ? '🔥 聽牌模式：請點選發亮的手牌打出（鎖牌後自動摸打，不能再換牌）'
            : '特殊動作（或直接出牌）：'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {selfActions.canZimo && (
            <button
              type="button"
              onClick={onZimo}
              className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-rose-600 via-red-500 to-amber-500 px-4 py-2 text-sm font-black text-white shadow-lg transition hover:brightness-110 active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              <span>自摸胡！</span>
            </button>
          )}

          {canTing && (
            <button
              type="button"
              onClick={onToggleTingMode}
              className={`flex items-center gap-1 rounded-xl px-4 py-2 text-sm font-black shadow-lg transition active:scale-95 ${
                tingMode
                  ? 'border border-stone-500 bg-stone-800 text-stone-200 hover:bg-stone-700'
                  : 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 text-stone-950 hover:brightness-110'
              }`}
            >
              <Flame className="h-4 w-4" />
              <span>{tingMode ? '取消聽牌' : '聽牌！'}</span>
            </button>
          )}

          {!tingMode &&
            promptAngangCodes.map((code) => (
              <button
                key={`an-${code}`}
                type="button"
                onClick={() => onSelfKong('angang', code)}
                className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black text-stone-950 shadow transition hover:bg-amber-400 active:scale-95 sm:text-sm"
              >
                暗槓（{getCodeLabel(code)}）
              </button>
            ))}

          {!tingMode &&
            promptJiagangCodes.map((code) => (
              <button
                key={`jia-${code}`}
                type="button"
                onClick={() => onSelfKong('jiagang', code)}
                className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-stone-950 shadow transition hover:bg-emerald-400 active:scale-95 sm:text-sm"
              >
                加槓（{getCodeLabel(code)}）
              </button>
            ))}

          {!tingMode && hasFirstTimeKong && (
            <button
              type="button"
              onClick={onDeferKongs}
              className="rounded-xl border border-stone-600 bg-stone-800 px-3 py-2 text-xs font-bold text-stone-200 transition hover:bg-stone-700 active:scale-95"
            >
              先不槓（放旁邊）
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
}
