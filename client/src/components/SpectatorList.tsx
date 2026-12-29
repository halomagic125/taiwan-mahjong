import { Crown, Eye, Mic, MicOff, Volume2 } from 'lucide-react';
import type { PlayerInfo } from '../types/lobby';

interface SpectatorListProps {
  spectators: PlayerInfo[];
  hostId: string | null;
  myPlayerId: string | null;
  speakingMap: Record<string, boolean>;
}

export function SpectatorList({ spectators, hostId, myPlayerId, speakingMap }: SpectatorListProps) {
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900/75 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-300">
          <Eye className="h-4 w-4 text-amber-300" />
          <span>觀戰區（{spectators.length} 人）</span>
        </div>

        {spectators.length === 0 ? (
          <span className="text-xs text-stone-500">目前沒有觀戰者</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {spectators.map((spec) => {
              const isMe = spec.id === myPlayerId;
              const isSpeaking = Boolean(speakingMap[spec.id]);
              return (
                <span
                  key={spec.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                    isSpeaking
                      ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200 shadow shadow-emerald-500/30'
                      : isMe
                        ? 'border-amber-400/50 bg-amber-950/40 text-amber-100'
                        : 'border-stone-700/80 bg-stone-800/80 text-stone-200'
                  }`}
                >
                  <span
                    style={{ backgroundColor: spec.avatarColor }}
                    className={`h-2.5 w-2.5 rounded-full ${isSpeaking ? 'ring-2 ring-emerald-400' : ''}`}
                  />
                  {hostId === spec.id && (
                    <Crown className="h-3 w-3 shrink-0 text-amber-300" />
                  )}
                  <span className="max-w-[110px] truncate font-medium">
                    {spec.nickname}
                    {isMe ? '（你）' : ''}
                  </span>
                  {spec.inVoice && (
                    <span>
                      {spec.isMuted ? (
                        <MicOff className="h-3 w-3 text-rose-400" />
                      ) : isSpeaking ? (
                        <Volume2 className="h-3 w-3 animate-pulse text-emerald-300" />
                      ) : (
                        <Mic className="h-3 w-3 text-emerald-400" />
                      )}
                    </span>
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
