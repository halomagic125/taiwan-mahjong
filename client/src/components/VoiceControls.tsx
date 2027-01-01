import { AlertCircle, Headphones, Mic, MicOff, PhoneCall, PhoneOff, Radio, Volume2 } from 'lucide-react';
import type { VoiceConnectionState } from '../types/lobby';

interface VoiceControlsProps {
  voiceState: VoiceConnectionState;
  isMuted: boolean;
  isHostMuted?: boolean;
  hasMic: boolean;
  isLocalSpeaking: boolean;
  connectedPeerCount: number;
  inVoiceTotalCount: number;
  voiceError: string | null;
  audioBlocked: boolean;
  compact?: boolean;
  onJoinVoice: (startMuted?: boolean) => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
}

export function VoiceControls({
  voiceState,
  isMuted,
  isHostMuted = false,
  hasMic,
  isLocalSpeaking,
  connectedPeerCount,
  inVoiceTotalCount,
  voiceError,
  audioBlocked,
  compact = false,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onUnlockAudio,
}: VoiceControlsProps) {
  const isConnected = voiceState === 'connected';
  const isConnecting = voiceState === 'connecting';

  const statusText = (() => {
    if (isConnecting) return '語音連線中...';
    if (isConnected) {
      if (inVoiceTotalCount <= 1) return '語音已連線（等待其他牌友加入）';
      return `語音已連線（${connectedPeerCount + 1}/${inVoiceTotalCount} 人通話中）`;
    }
    if (voiceState === 'error') return '語音連線異常';
    return inVoiceTotalCount > 0 ? `語音未連線（目前 ${inVoiceTotalCount} 人在通話中）` : '語音未連線（手動開啟）';
  })();

  return (
    <div
      className={`rounded-2xl border border-stone-800 bg-stone-900/90 shadow-md backdrop-blur-sm ${
        compact ? 'px-2 py-1 sm:px-3.5 sm:py-2' : 'px-3.5 py-2.5'
      }`}
    >
      <div className={`flex items-center justify-between gap-1.5 sm:gap-2 ${compact ? 'flex-nowrap' : 'flex-wrap'}`}>
        {/* 語音連線狀態 */}
        <div className={`flex min-w-0 items-center gap-1.5 ${compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'}`}>
          <span
            className={`flex h-2.5 w-2.5 shrink-0 rounded-full ${
              isConnected
                ? isLocalSpeaking
                  ? 'animate-ping bg-emerald-400'
                  : 'bg-emerald-400'
                : isConnecting
                  ? 'animate-pulse bg-amber-400'
                  : voiceState === 'error'
                    ? 'bg-rose-500'
                    : 'bg-stone-500'
            }`}
          />
          <Radio className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${isConnected ? 'text-emerald-400' : 'text-stone-400'}`} />
          <span className={`truncate font-medium ${isConnected ? 'text-emerald-200' : 'text-stone-300'}`}>{statusText}</span>
        </div>

        {/* 操作按鈕列 */}
        <div className={`flex shrink-0 items-center gap-1.5 sm:gap-2 ${compact ? 'flex-nowrap' : 'flex-wrap'}`}>
          {!isConnected ? (
            <>
              <button
                type="button"
                disabled={isConnecting || isHostMuted}
                onClick={() => onJoinVoice(false)}
                title={isHostMuted ? '房長已將您的麥克風靜音，僅可使用靜音收聽' : '開啟麥克風通話'}
                className={`flex items-center gap-1 rounded-xl bg-emerald-600 font-bold text-white shadow transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45 active:scale-95 ${
                  compact ? 'px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
                }`}
              >
                {isHostMuted ? (
                  <MicOff className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                ) : (
                  <PhoneCall className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                )}
                <span>
                  {isHostMuted
                    ? '房長禁麥'
                    : isConnecting
                      ? '連線中...'
                      : compact
                        ? '開語音'
                        : '開啟麥克風通話'}
                </span>
              </button>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => onJoinVoice(true)}
                title="加入語音頻道但預設靜音，先收聽大家說話"
                className={`flex items-center gap-1 rounded-xl border border-stone-700 bg-stone-800 font-medium text-stone-200 transition hover:border-emerald-500/50 hover:bg-stone-700 disabled:opacity-50 active:scale-95 ${
                  compact ? 'px-2 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs' : 'px-3 py-2 text-xs sm:text-sm'
                }`}
              >
                <Headphones className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-emerald-300`} />
                <span>{compact ? '收聽' : '靜音收聽'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                disabled={!hasMic || isHostMuted}
                title={
                  isHostMuted
                    ? '房長已將您的麥克風靜音（非牌桌成員僅能收聽）'
                    : !hasMic
                      ? '目前為僅收聽模式（無可用麥克風）'
                      : isMuted
                        ? '點擊開啟麥克風'
                        : '點擊靜音麥克風'
                }
                className={`flex items-center gap-1 rounded-xl font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
                  compact ? 'px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
                } ${
                  isHostMuted
                    ? 'border border-rose-500/70 bg-rose-950/90 text-rose-200'
                    : !hasMic || isMuted
                      ? 'border border-rose-500/50 bg-rose-950/70 text-rose-200 hover:bg-rose-900/80'
                      : isLocalSpeaking
                        ? 'bg-emerald-500 text-stone-950 shadow-lg shadow-emerald-500/30'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500'
                }`}
              >
                {!hasMic || isMuted || isHostMuted ? (
                  <MicOff className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                ) : (
                  <Mic className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                )}
                <span>
                  {isHostMuted ? '房長靜音中' : !hasMic ? '僅收聽' : isMuted ? '開麥克風' : '靜音'}
                </span>
              </button>

              <button
                type="button"
                onClick={onLeaveVoice}
                className={`flex items-center gap-1 rounded-xl border border-stone-700 bg-stone-800 font-medium text-stone-300 transition hover:border-rose-500/60 hover:bg-rose-950/60 hover:text-rose-200 active:scale-95 ${
                  compact ? 'px-2 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs' : 'px-3 py-2 text-xs sm:text-sm'
                }`}
              >
                <PhoneOff className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                <span>{compact ? '掛斷' : '掛斷語音'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {audioBlocked && isConnected && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-1.5 text-xs text-emerald-200">
          <span>手機瀏覽器暫停了遠端語音播放，請點擊右側按鈕解鎖聲音</span>
          <button
            type="button"
            onClick={onUnlockAudio}
            className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 font-bold text-stone-950 transition hover:bg-emerald-400 active:scale-95"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>解鎖語音播放</span>
          </button>
        </div>
      )}

      {isHostMuted && (
        <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/50 px-2.5 py-1 text-[11px] font-medium text-rose-200">
          <MicOff className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>您目前不在牌桌上，房長已將您的麥克風靜音（仍可收聽語音與文字聊天）</span>
        </div>
      )}

      {voiceError && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-950/40 px-2.5 py-1.5 text-xs text-amber-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{voiceError}</span>
        </div>
      )}
    </div>
  );
}
