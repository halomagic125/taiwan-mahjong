import { Bot, Crown, LogOut, Mic, MicOff, Plus, Trash2, UserMinus, Volume2, WifiOff } from 'lucide-react';
import {
  BOT_DIFFICULTY_LABELS,
  SEAT_LABELS,
  SEAT_SHORT_LABELS,
  type BotDifficulty,
  type PlayerInfo,
  type SeatKey,
} from '../types/lobby';
import { AvatarPortrait } from './AvatarPortrait';

interface SeatCardProps {
  seatKey: SeatKey;
  player: PlayerInfo | null;
  isMe: boolean;
  isHostPlayer: boolean;
  viewerIsHost: boolean;
  isSpeaking: boolean;
  canInteract: boolean;
  /** 玩家尚未入座時，放大凸顯「點擊入座」主按鈕 */
  highlightSit?: boolean;
  /** 是否在空位下方顯示單座加電腦按鈕（未入座時隱藏，減少畫面干擾） */
  showBotButtons?: boolean;
  compact?: boolean;
  onSit: (seat: SeatKey) => void;
  onStand: () => void;
  onKick: (seat: SeatKey) => void;
  onAddBot: (seat: SeatKey, difficulty: BotDifficulty) => void;
  onRemoveBot: (seat: SeatKey) => void;
}

const BOT_DIFF_BADGE: Record<BotDifficulty, string> = {
  weak: 'border-slate-400/50 bg-slate-700/60 text-slate-200',
  medium: 'border-sky-400/50 bg-sky-900/70 text-sky-200',
  strong: 'border-amber-400/60 bg-amber-900/70 text-amber-200',
};

const BOT_DIFF_BTN: Record<BotDifficulty, string> = {
  weak: 'border-slate-500/50 bg-slate-800/90 text-slate-200 hover:bg-slate-700',
  medium: 'border-sky-500/50 bg-sky-950/80 text-sky-200 hover:bg-sky-800/80',
  strong: 'border-amber-500/60 bg-amber-950/80 text-amber-200 hover:bg-amber-800/80',
};

export function SeatCard({
  seatKey,
  player,
  isMe,
  isHostPlayer,
  viewerIsHost,
  isSpeaking,
  canInteract,
  highlightSit = false,
  showBotButtons = true,
  compact = false,
  onSit,
  onStand,
  onKick,
  onAddBot,
  onRemoveBot,
}: SeatCardProps) {
  const shortWind = SEAT_SHORT_LABELS[seatKey];
  const fullWind = SEAT_LABELS[seatKey];

  // 空位樣式：尚未入座時放大凸顯「點擊入座」並隱藏多餘加電腦按鈕；已入座後才顯示單座加電腦選項
  if (!player) {
    if (compact) {
      return (
        <div
          className={`flex w-full flex-col gap-1 rounded-xl border px-2 py-1.5 backdrop-blur-sm transition ${
            highlightSit
              ? 'border-emerald-400/80 bg-emerald-950/60 shadow-md shadow-emerald-950/50'
              : 'border-dashed border-emerald-300/35 bg-stone-950/55'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-amber-400/75 bg-amber-500/20 text-xs font-black text-amber-300">
                {shortWind}
              </span>
              <span className="whitespace-nowrap text-xs font-bold text-emerald-100">{fullWind}</span>
            </div>
            <button
              type="button"
              disabled={!canInteract}
              onClick={() => onSit(seatKey)}
              className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg font-black transition active:scale-95 disabled:opacity-50 ${
                highlightSit
                  ? 'bg-emerald-400 px-3 py-1.5 text-xs text-stone-950 shadow-md shadow-emerald-500/30 hover:bg-emerald-300'
                  : 'border border-emerald-500/40 bg-emerald-900/70 px-2 py-1 text-[11px] text-emerald-100 hover:bg-emerald-800'
              }`}
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
              <span>{highlightSit ? '點此入座' : '換坐'}</span>
            </button>
          </div>
          {canInteract && showBotButtons && (
            <div className="flex items-center gap-1 border-t border-emerald-200/15 pt-1">
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[9.5px] text-stone-400">
                <Bot className="h-2.5 w-2.5 text-emerald-300" />
                加電腦
              </span>
              <div className="grid flex-1 grid-cols-3 gap-1">
                {(['weak', 'medium', 'strong'] as BotDifficulty[]).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => onAddBot(seatKey, diff)}
                    className={`rounded border py-0.5 text-[10px] font-bold transition active:scale-95 ${BOT_DIFF_BTN[diff]}`}
                  >
                    {BOT_DIFFICULTY_LABELS[diff]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className={`flex w-full max-w-[180px] flex-col items-center gap-1.5 rounded-2xl border-2 px-2.5 py-2.5 text-center backdrop-blur-sm transition sm:w-48 sm:max-w-none sm:px-3.5 sm:py-3.5 ${
          highlightSit
            ? 'border-emerald-400/80 bg-emerald-950/55 shadow-lg shadow-emerald-950/60 hover:border-amber-300 hover:bg-emerald-900/60'
            : 'border-dashed border-emerald-300/30 bg-stone-950/50 hover:border-emerald-300/55'
        }`}
      >
        <button
          type="button"
          disabled={!canInteract}
          onClick={() => onSit(seatKey)}
          className="group flex w-full flex-col items-center gap-1.5 rounded-xl py-1 transition disabled:cursor-not-allowed disabled:opacity-50"
        >
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-amber-400/75 bg-amber-500/20 text-xs font-black text-amber-300 sm:h-7 sm:w-7 sm:text-sm">
              {shortWind}
            </span>
            <span className="text-xs font-bold text-emerald-100/90 sm:text-sm">{fullWind}</span>
          </div>

          {highlightSit ? (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-stone-950 shadow-lg shadow-emerald-500/35 transition group-hover:scale-110 group-hover:from-amber-300 group-hover:to-amber-400 sm:h-12 sm:w-12">
                <Plus className="h-6 w-6 stroke-[3]" />
              </div>
              <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-sm font-black tracking-wide text-emerald-200 transition group-hover:bg-amber-400/25 group-hover:text-amber-200">
                點擊入座
              </span>
            </>
          ) : (
            <div className="flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-950/60 px-2.5 py-1 text-xs font-bold text-emerald-200 transition group-hover:border-amber-300/70 group-hover:text-amber-200">
              <Plus className="h-3.5 w-3.5" />
              <span>換到此位</span>
            </div>
          )}
        </button>

        {canInteract && showBotButtons && (
          <div className="w-full border-t border-emerald-200/15 pt-1.5">
            <div className="mb-1 flex items-center justify-center gap-1 text-[10px] text-stone-400">
              <Bot className="h-3 w-3 text-emerald-300/80" />
              <span>此位加電腦</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['weak', 'medium', 'strong'] as BotDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onAddBot(seatKey, diff)}
                  className={`rounded-md border py-1 text-[11px] font-bold transition active:scale-95 ${BOT_DIFF_BTN[diff]}`}
                >
                  {BOT_DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const isBot = Boolean(player.isBot);
  const diff = player.botDifficulty ?? 'medium';

  if (compact) {
    return (
      <div
        className={`flex w-full flex-col gap-1 rounded-xl border px-2 py-1.5 backdrop-blur-md ${
          isMe
            ? 'border-amber-400/75 bg-stone-900/90'
            : isBot
              ? 'border-sky-400/45 bg-stone-950/85'
              : 'border-emerald-300/35 bg-stone-950/80'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-amber-400/75 bg-amber-500/20 text-xs font-black text-amber-300">
              {shortWind}
            </span>
            <AvatarPortrait
              avatarId={player.avatarId}
              nickname={player.nickname}
              avatarColor={player.avatarColor}
              isBot={isBot}
              className={`h-7 w-7 ${isSpeaking ? 'speaking-glow ring-2 ring-emerald-400' : ''}`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[11px] font-bold text-stone-100">
                {isHostPlayer && <Crown className="h-3 w-3 shrink-0 text-amber-400" />}
                <span className="truncate">{player.nickname}</span>
                {isMe && <span className="shrink-0 text-[10px] text-amber-300">(你)</span>}
              </div>
              {isBot && (
                <span className="text-[9px] text-sky-300">電腦・{BOT_DIFFICULTY_LABELS[diff]}</span>
              )}
            </div>
          </div>

          <div className="shrink-0">
            {isMe && canInteract && (
              <button
                type="button"
                onClick={onStand}
                className="rounded-lg border border-stone-600 bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-200 hover:border-rose-400 hover:text-rose-200"
              >
                離座
              </button>
            )}
            {!isMe && !isBot && viewerIsHost && canInteract && (
              <button
                type="button"
                onClick={() => onKick(seatKey)}
                className="rounded-lg border border-rose-500/60 bg-rose-950/70 px-1.5 py-0.5 text-[10px] font-bold text-rose-200"
              >
                請離
              </button>
            )}
            {isBot && canInteract && (
              <button
                type="button"
                onClick={() => onRemoveBot(seatKey)}
                className="rounded-lg border border-stone-600 bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-300 hover:border-rose-400 hover:text-rose-200"
              >
                移除
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex w-full max-w-[180px] flex-col items-center gap-1.5 rounded-2xl border px-2.5 py-2.5 backdrop-blur-md transition sm:w-48 sm:max-w-none sm:px-3.5 sm:py-3 ${
        isMe
          ? 'border-amber-400/80 bg-stone-900/90 shadow-lg shadow-amber-950/40'
          : isBot
            ? 'border-sky-400/40 bg-stone-950/85 shadow-lg shadow-black/40'
            : 'border-emerald-300/30 bg-stone-950/80 shadow-lg shadow-black/40'
      }`}
    >
      {/* 方位標籤與精簡語音／電腦難度徽章 */}
      <div className="flex w-full items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/75 bg-amber-500/20 px-1.5 py-0.5 text-xs font-black text-amber-300">
          <span>{shortWind}</span>
        </span>

        {isBot ? (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold ${BOT_DIFF_BADGE[diff]}`}
          >
            <Bot className="h-2.5 w-2.5" />
            <span>電腦・{BOT_DIFFICULTY_LABELS[diff]}</span>
          </span>
        ) : player.inVoice ? (
          <span
            title={player.isMuted ? '語音已連線（靜音中）' : isSpeaking ? '正在講話' : '麥克風已開啟'}
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-medium ${
              isSpeaking
                ? 'bg-emerald-500/25 text-emerald-300'
                : player.isMuted
                  ? 'bg-stone-800 text-stone-400'
                  : 'bg-emerald-950/80 text-emerald-300'
            }`}
          >
            {player.isMuted ? (
              <MicOff className="h-2.5 w-2.5 text-rose-400" />
            ) : isSpeaking ? (
              <Volume2 className="h-2.5 w-2.5 animate-pulse text-emerald-300" />
            ) : (
              <Mic className="h-2.5 w-2.5 text-emerald-400" />
            )}
            <span className="hidden sm:inline">{player.isMuted ? '靜音' : isSpeaking ? '講話中' : '語音'}</span>
          </span>
        ) : null}
      </div>

      {/* 放大角色人物肖像 */}
      <div className="relative my-0.5">
        <AvatarPortrait
          avatarId={player.avatarId}
          nickname={player.nickname}
          avatarColor={player.avatarColor}
          isBot={isBot}
          className={`h-14 w-14 transition-all sm:h-18 sm:w-18 ${
            isSpeaking
              ? 'speaking-glow ring-4 ring-emerald-400'
              : isMe
                ? 'ring-2 ring-amber-300'
                : 'ring-2 ring-white/25'
          }`}
        />
        {isSpeaking && (
          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-stone-950 shadow">
            <Volume2 className="h-3 w-3" />
          </span>
        )}
      </div>

      {/* 暱稱與房長徽章 */}
      <div className="flex w-full items-center justify-center gap-1 truncate text-center text-xs font-bold text-stone-100 sm:text-sm" title={player.nickname}>
        {isHostPlayer && (
          <span
            title="本房房長"
            className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black text-stone-950"
          >
            <Crown className="h-2.5 w-2.5" />
            房長
          </span>
        )}
        <span className="truncate">{player.nickname}</span>
        {isMe && <span className="shrink-0 text-[11px] font-semibold text-amber-300">（你）</span>}
      </div>

      {!isBot && !player.isConnected && (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-950/70 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
          <WifiOff className="h-3 w-3" />
          <span>斷線重連中...</span>
        </span>
      )}

      {/* 自己的離座按鈕 */}
      {isMe && canInteract && (
        <button
          type="button"
          onClick={onStand}
          className="mt-0.5 flex w-full items-center justify-center gap-1 rounded-lg border border-stone-600/80 bg-stone-800/90 px-2 py-1 text-[11px] font-medium text-stone-200 transition hover:border-rose-400/70 hover:bg-rose-950/70 hover:text-rose-200 active:scale-95"
        >
          <LogOut className="h-3 w-3" />
          <span>離座／站起</span>
        </button>
      )}

      {/* 房長請離其他玩家座位按鈕 */}
      {!isMe && !isBot && viewerIsHost && canInteract && (
        <button
          type="button"
          onClick={() => onKick(seatKey)}
          className="mt-0.5 flex w-full items-center justify-center gap-1 rounded-lg border border-rose-500/50 bg-rose-950/60 px-2 py-1 text-[11px] font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-900/80 active:scale-95"
        >
          <UserMinus className="h-3 w-3" />
          <span>請離座位</span>
        </button>
      )}

      {/* 移除電腦按鈕 */}
      {isBot && canInteract && (
        <button
          type="button"
          onClick={() => onRemoveBot(seatKey)}
          className="mt-0.5 flex w-full items-center justify-center gap-1 rounded-lg border border-stone-600/80 bg-stone-800/90 px-2 py-1 text-[11px] font-medium text-stone-200 transition hover:border-rose-400/70 hover:bg-rose-950/70 hover:text-rose-200 active:scale-95"
        >
          <Trash2 className="h-3 w-3" />
          <span>移除電腦</span>
        </button>
      )}
    </div>
  );
}
