import { RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { SEAT_LABELS, SEAT_ORDER, SEAT_SHORT_LABELS, type PlayerInfo, type SeatKey } from '../types/lobby';

interface GamePlaceholderProps {
  seats: Record<SeatKey, PlayerInfo | null>;
  startedBy?: string;
  myPlayerId: string | null;
  speakingMap: Record<string, boolean>;
  onReturnToLobby: () => void;
}

const DEMO_TILES = ['一萬', '二萬', '三萬', '五筒', '六筒', '七筒', '二條', '二條', '東', '東', '紅中', '發財', '白板'];

export function GamePlaceholder({
  seats,
  startedBy,
  myPlayerId,
  speakingMap,
  onReturnToLobby,
}: GamePlaceholderProps) {
  return (
    <div className="flex w-full flex-col items-center justify-center px-2 py-3 sm:px-4 sm:py-5">
      <div className="mahjong-wood-frame w-full max-w-[720px] rounded-[2rem] p-3 sm:p-4">
        <div className="mahjong-felt relative flex min-h-[470px] flex-col justify-between rounded-[1.5rem] border-2 border-amber-400/35 p-4 sm:min-h-[540px] sm:p-6">
          {/* 頂部開局標題 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/15 pb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950">
                <Sparkles className="h-3.5 w-3.5" />
                牌局進行中
              </span>
              <span className="text-xs text-emerald-100/80">
                {startedBy ? `由 ${startedBy} 啟動開局` : '台灣 16 張麻將'}
              </span>
            </div>

            <button
              type="button"
              onClick={onReturnToLobby}
              className="flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-stone-950/70 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-stone-900 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>返回牌桌大廳</span>
            </button>
          </div>

          {/* 四家在席狀態卡片 */}
          <div className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SEAT_ORDER.map((seatKey) => {
              const p = seats[seatKey];
              const isMe = Boolean(p && p.id === myPlayerId);
              const isSpeaking = Boolean(p && speakingMap[p.id]);
              return (
                <div
                  key={seatKey}
                  className={`flex flex-col items-center rounded-2xl border p-3 text-center backdrop-blur-sm ${
                    isMe ? 'border-amber-400/70 bg-stone-950/80' : 'border-emerald-300/25 bg-stone-950/60'
                  }`}
                >
                  <span className="mb-1.5 rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                    {SEAT_SHORT_LABELS[seatKey]}・{SEAT_LABELS[seatKey]}
                  </span>
                  {p ? (
                    <>
                      <div className="relative my-1">
                        <div
                          style={{ backgroundColor: p.avatarColor }}
                          className={`flex h-11 w-11 items-center justify-center rounded-full text-base font-black text-white ${
                            isSpeaking ? 'speaking-glow ring-4 ring-emerald-400' : 'ring-2 ring-white/20'
                          }`}
                        >
                          {Array.from(p.nickname)[0] ?? '雀'}
                        </div>
                        {isSpeaking && (
                          <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-stone-950">
                            <Volume2 className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <span className="w-full truncate text-xs font-bold text-stone-100">
                        {p.nickname}
                        {isMe ? '（你）' : ''}
                      </span>
                    </>
                  ) : (
                    <span className="py-4 text-xs text-stone-400">空位</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* 第一階段牌局預留提示與示範牌面 */}
          <div className="rounded-2xl border border-emerald-200/20 bg-stone-950/60 p-4 text-center">
            <h3 className="text-base font-black text-amber-200 sm:text-lg">
              台灣 16 張麻將牌局畫面（預留區塊）
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
              第一階段已完成多人入座同步、文字聊天與 WebRTC 語音通話。
              <br />
              第二階段將在此實作洗牌、配 16 張手牌、摸打、吃碰槓胡與台數結算！
            </p>

            {/* 裝飾用麻將牌列 */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
              {DEMO_TILES.map((tile, idx) => (
                <div
                  key={`${tile}-${idx}`}
                  className="flex h-11 w-8 flex-col items-center justify-center rounded-md border border-stone-300 bg-gradient-to-b from-amber-50 to-stone-200 text-[11px] font-black leading-tight text-stone-800 shadow"
                >
                  <span
                    className={
                      tile.includes('萬') || tile === '紅中'
                        ? 'text-rose-700'
                        : tile.includes('條') || tile === '發財'
                          ? 'text-emerald-700'
                          : 'text-sky-800'
                    }
                  >
                    {tile}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
