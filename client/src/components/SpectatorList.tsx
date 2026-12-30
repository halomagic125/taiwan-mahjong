import { Crown, Eye, Mic, MicOff, Volume2 } from 'lucide-react';
import type { PlayerInfo } from '../types/lobby';

interface SpectatorListProps {
  spectators: PlayerInfo[];
  hostId: string | null;
  myPlayerId: string | null;
  speakingMap: Record<string, boolean>;
  isAdmin?: boolean;
  compact?: boolean;
  onHostMute?: (targetPlayerId: string, muted: boolean) => void;
}

export function SpectatorList({
  spectators,
  hostId,
  myPlayerId,
  speakingMap,
  isAdmin = false,
  compact = false,
  onHostMute,
}: SpectatorListProps) {
  const canManageSpectators = Boolean(isAdmin || (hostId && myPlayerId && hostId === myPlayerId));

  return (
    <div
      className={`rounded-2xl border border-stone-800 bg-stone-900/80 ${
        compact ? 'px-2.5 py-1.5 sm:px-3.5 sm:py-2' : 'px-3.5 py-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-300 sm:text-xs">
          <Eye className="h-3.5 w-3.5 text-amber-300 sm:h-4 sm:w-4" />
          <span>旁觀／聊天（{spectators.length} 人）</span>
          {canManageSpectators && spectators.some((s) => s.id !== myPlayerId) && (
            <span className="hidden rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 sm:inline">
              {isAdmin ? '管理者／房長可靜音非牌桌麥克風' : '房長可靜音非牌桌麥克風'}
            </span>
          )}
        </div>

        {spectators.length === 0 ? (
          <span className="text-xs text-stone-500">目前沒有旁觀聊天成員</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {spectators.map((spec) => {
              const isMe = spec.id === myPlayerId;
              const isHostMuted = Boolean(spec.isHostMuted);
              const isSpeaking = !isHostMuted && Boolean(speakingMap[spec.id]);
              const canHostToggleMute = canManageSpectators && !isMe && Boolean(onHostMute);

              return (
                <span
                  key={spec.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition sm:text-xs ${
                    isHostMuted
                      ? 'border-rose-500/50 bg-rose-950/60 text-rose-100'
                      : isSpeaking
                        ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200 shadow shadow-emerald-500/30'
                        : isMe
                          ? 'border-amber-400/50 bg-amber-950/40 text-amber-100'
                          : 'border-stone-700/80 bg-stone-800/80 text-stone-200'
                  }`}
                >
                  <span
                    style={{ backgroundColor: spec.avatarColor }}
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${isSpeaking ? 'ring-2 ring-emerald-400' : ''}`}
                  />
                  {hostId === spec.id && <Crown className="h-3 w-3 shrink-0 text-amber-300" />}
                  <span className="max-w-[100px] truncate font-medium sm:max-w-[120px]">
                    {spec.nickname}
                    {isMe ? '（你）' : ''}
                  </span>

                  {isHostMuted ? (
                    <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/25 px-1 py-0.5 text-[9px] font-bold text-rose-200">
                      <MicOff className="h-2.5 w-2.5" />
                      房長靜音
                    </span>
                  ) : (
                    spec.inVoice && (
                      <span>
                        {spec.isMuted ? (
                          <MicOff className="h-3 w-3 text-rose-400" />
                        ) : isSpeaking ? (
                          <Volume2 className="h-3 w-3 animate-pulse text-emerald-300" />
                        ) : (
                          <Mic className="h-3 w-3 text-emerald-400" />
                        )}
                      </span>
                    )
                  )}

                  {canHostToggleMute && (
                    <button
                      type="button"
                      onClick={() => onHostMute?.(spec.id, !isHostMuted)}
                      title={
                        isHostMuted
                          ? `解除「${spec.nickname}」的麥克風靜音`
                          : `將非牌桌成員「${spec.nickname}」的麥克風靜音`
                      }
                      className={`ml-0.5 inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-bold transition active:scale-95 ${
                        isHostMuted
                          ? 'border-emerald-400/60 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900'
                          : 'border-rose-400/60 bg-rose-950/80 text-rose-200 hover:bg-rose-900'
                      }`}
                    >
                      {isHostMuted ? (
                        <>
                          <Mic className="h-2.5 w-2.5" />
                          <span>解除</span>
                        </>
                      ) : (
                        <>
                          <MicOff className="h-2.5 w-2.5" />
                          <span>靜音</span>
                        </>
                      )}
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
