import {
  Bot,
  Crown,
  DoorOpen,
  Eye,
  KeyRound,
  LogOut,
  Megaphone,
  Mic,
  MicOff,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserX,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  BOT_DIFFICULTY_LABELS,
  SEAT_ORDER,
  SEAT_SHORT_LABELS,
  STAKES_PRESETS,
  type AdminRoomDetail,
  type RoomId,
  type SeatKey,
  type StakesPresetId,
} from '../types/lobby';

interface AdminPanelProps {
  open: boolean;
  isAdmin: boolean;
  rooms: AdminRoomDetail[];
  onClose: () => void;
  onLogin: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => Promise<void>;
  onEnterRoom: (roomId: RoomId) => void;
  onKickSeat: (roomId: RoomId, seat: SeatKey) => Promise<void>;
  onKickPlayer: (roomId: RoomId, targetPlayerId: string) => Promise<void>;
  onMutePlayer: (roomId: RoomId, targetPlayerId: string, muted: boolean) => Promise<void>;
  onTransferHost: (roomId: RoomId, targetPlayerId: string) => Promise<void>;
  onSetStakes: (roomId: RoomId, presetId: StakesPresetId) => Promise<void>;
  onEndGame: (roomId: RoomId) => Promise<void>;
  onResetRoom: (roomId: RoomId) => Promise<void>;
  onBroadcast: (target: 'all' | RoomId, text: string) => Promise<boolean>;
}

export function AdminPanel({
  open,
  isAdmin,
  rooms,
  onClose,
  onLogin,
  onLogout,
  onEnterRoom,
  onKickSeat,
  onKickPlayer,
  onMutePlayer,
  onTransferHost,
  onSetStakes,
  onEndGame,
  onResetRoom,
  onBroadcast,
}: AdminPanelProps) {
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [broadcastTarget, setBroadcastTarget] = useState<'all' | RoomId>('all');
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastSending, setBroadcastSending] = useState(false);

  if (!open) return null;

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim() || submitting) return;
    setSubmitting(true);
    setLoginError(null);
    try {
      const res = await onLogin(password.trim());
      if (!res.ok) {
        setLoginError(res.error || '管理者密碼錯誤');
      } else {
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = broadcastText.trim();
    if (!trimmed || broadcastSending) return;
    setBroadcastSending(true);
    try {
      const ok = await onBroadcast(broadcastTarget, trimmed);
      if (ok) {
        setBroadcastText('');
      }
    } finally {
      setBroadcastSending(false);
    }
  };

  // 未驗證管理者時顯示登入驗證彈窗
  if (!isAdmin) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/85 p-4 backdrop-blur-md">
        <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-violet-400/40 bg-gradient-to-b from-stone-900 to-stone-950 shadow-2xl">
          <div className="flex items-center justify-between border-b border-stone-800 bg-violet-950/40 px-5 py-4">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/50 bg-violet-500/20 text-violet-300">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-stone-100">全域管理者登入</h2>
                <p className="text-[11px] text-violet-200/75">驗證後可跨房管理所有房間與成員</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4 p-5">
            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-stone-300">
                管理者密碼
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
                <input
                  id="admin-password"
                  type="password"
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="請輸入管理者密碼..."
                  className="w-full rounded-xl border border-stone-700 bg-stone-950 py-2.5 pl-9 pr-3 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-violet-400"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-stone-400">
                預設密碼為 <code className="rounded bg-stone-800 px-1 py-0.5 text-violet-300">admin1234</code>（可在 Render 環境變數設定{' '}
                <code className="rounded bg-stone-800 px-1 py-0.5 text-amber-300">ADMIN_PASSWORD</code> 自訂）。
              </p>
            </div>

            {loginError && (
              <div className="rounded-xl border border-rose-500/45 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !password.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-black text-white shadow-lg transition hover:brightness-110 disabled:opacity-50 active:scale-95"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{submitting ? '驗證中...' : '驗證並開啟管理後台'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/85 p-2 backdrop-blur-md sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-violet-400/45 bg-stone-950 shadow-2xl">
        {/* 頂部管理列 */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-gradient-to-r from-violet-950/75 via-stone-900 to-stone-900 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-400/50 bg-violet-500/20 text-violet-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-stone-100 sm:text-base">全域管理者後台（全部房間）</h2>
              <p className="text-[11px] text-violet-200/75">
                可跨房踢人、請離座位、強制靜音、指派房長、改底台、強制結束牌局與清空房間
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await onLogout();
                onClose();
              }}
              className="flex items-center gap-1 rounded-xl border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-semibold text-stone-300 transition hover:border-rose-400/60 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>登出管理者</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-700 bg-stone-800 p-1.5 text-stone-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 可捲動主內容 */}
        <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-3 sm:p-4">
          {/* 全館／指定房間廣播公告列 */}
          <form
            onSubmit={handleSendBroadcast}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-950/20 p-2.5 sm:p-3"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Megaphone className="h-4 w-4" />
              <span>全館廣播</span>
            </div>
            <select
              value={broadcastTarget}
              onChange={(e) => setBroadcastTarget(e.target.value as 'all' | RoomId)}
              className="rounded-xl border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-stone-200 outline-none focus:border-amber-400"
            >
              <option value="all">全部房間</option>
              {rooms.map((r) => (
                <option key={r.roomId} value={r.roomId}>
                  {r.roomName}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={200}
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              placeholder="輸入公告內容（同步發送至目標房間聊天室與通知條）..."
              className="min-w-[180px] flex-1 rounded-xl border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={broadcastSending || !broadcastText.trim()}
              className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-black text-stone-950 transition hover:bg-amber-300 disabled:opacity-45 active:scale-95"
            >
              發送公告
            </button>
          </form>

          {/* 所有房間管理卡片 */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {rooms.map((room) => {
              const isPlaying = room.gameStatus === 'playing';
              return (
                <div
                  key={room.roomId}
                  className="flex flex-col gap-3 rounded-2xl border border-stone-800 bg-stone-900/80 p-3.5 shadow-lg"
                >
                  {/* 房間標題與快捷控制 */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-800 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-stone-100">{room.roomName}</h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isPlaying
                              ? 'bg-rose-500/20 text-rose-200'
                              : room.gameStatus === 'ready'
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-emerald-500/20 text-emerald-200'
                          }`}
                        >
                          {isPlaying ? '牌局進行中' : room.gameStatus === 'ready' ? '已滿 4 人' : '等待中'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-400">
                        真人 {room.onlineCount} 人・電腦 {room.botCount} 位・語音 {room.voiceCount} 人
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onEnterRoom(room.roomId);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-900"
                      >
                        <DoorOpen className="h-3 w-3" />
                        <span>進房</span>
                      </button>

                      {isPlaying && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`確定要強制結束「${room.roomName}」目前進行中的牌局嗎？`)) {
                              void onEndGame(room.roomId);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-950/60 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-900"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>結束牌局</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `確定要清空並重設「${room.roomName}」嗎？\n此操作會結束牌局並將房內所有玩家移回大廳、清除所有電腦與紀錄。`,
                            )
                          ) {
                            void onResetRoom(room.roomId);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-950/60 px-2 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-900"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>清空房間</span>
                      </button>
                    </div>
                  </div>

                  {/* 底台快速設定 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/60 px-2.5 py-1.5 text-xs">
                    <span className="font-semibold text-stone-400">底／台設定</span>
                    <div className="flex items-center gap-1">
                      {(['30_10', '300_100', '3000_1000'] as StakesPresetId[]).map((presetId) => {
                        const preset = STAKES_PRESETS[presetId];
                        const active = room.stakes.id === presetId;
                        return (
                          <button
                            key={presetId}
                            type="button"
                            disabled={isPlaying}
                            onClick={() => void onSetStakes(room.roomId, presetId)}
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-45 ${
                              active
                                ? 'border-amber-300 bg-amber-400 text-stone-950'
                                : 'border-stone-700 bg-stone-800 text-stone-300 hover:border-amber-400/50'
                            }`}
                          >
                            {preset.base}/{preset.tai}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4 個麻將桌座位名單 */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-emerald-300">牌桌座位（東／南／西／北）</div>
                    {SEAT_ORDER.map((seat) => {
                      const p = room.seats[seat];
                      const isHost = Boolean(p && room.hostId === p.id);
                      const isMutedByAdmin = Boolean(p?.isHostMuted);
                      return (
                        <div
                          key={seat}
                          className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-stone-800 bg-stone-950/70 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-amber-500/20 text-[10px] font-black text-amber-300">
                              {SEAT_SHORT_LABELS[seat]}
                            </span>
                            {p ? (
                              <>
                                <span
                                  style={{ backgroundColor: p.avatarColor }}
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                />
                                {isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                                <span className="truncate font-bold text-stone-100">{p.nickname}</span>
                                {p.isBot && p.botDifficulty && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-200">
                                    <Bot className="h-2.5 w-2.5" />
                                    {BOT_DIFFICULTY_LABELS[p.botDifficulty]}
                                  </span>
                                )}
                                {!p.isBot && !p.isConnected && (
                                  <span className="rounded bg-amber-500/20 px-1 text-[9px] text-amber-300">斷線</span>
                                )}
                                {isMutedByAdmin && (
                                  <span className="rounded bg-rose-500/25 px-1 text-[9px] font-bold text-rose-200">
                                    已靜音
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-stone-500">空位</span>
                            )}
                          </div>

                          {p && (
                            <div className="flex flex-wrap items-center gap-1">
                              {!p.isBot && p.isConnected && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void onMutePlayer(room.roomId, p.id, !isMutedByAdmin)}
                                    title={isMutedByAdmin ? '解除麥克風靜音' : '強制靜音麥克風'}
                                    className={`inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold ${
                                      isMutedByAdmin
                                        ? 'border-emerald-400/50 bg-emerald-950/70 text-emerald-200'
                                        : 'border-rose-400/50 bg-rose-950/70 text-rose-200'
                                    }`}
                                  >
                                    {isMutedByAdmin ? <Mic className="h-2.5 w-2.5" /> : <MicOff className="h-2.5 w-2.5" />}
                                    <span>{isMutedByAdmin ? '解靜音' : '靜音'}</span>
                                  </button>

                                  {!isHost && (
                                    <button
                                      type="button"
                                      onClick={() => void onTransferHost(room.roomId, p.id)}
                                      title="指派為此房房長"
                                      className="inline-flex items-center gap-0.5 rounded-lg border border-amber-400/45 bg-amber-950/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
                                    >
                                      <Crown className="h-2.5 w-2.5" />
                                      <span>設房長</span>
                                    </button>
                                  )}
                                </>
                              )}

                              {!isPlaying && (
                                <button
                                  type="button"
                                  onClick={() => void onKickSeat(room.roomId, seat)}
                                  className="inline-flex items-center gap-0.5 rounded-lg border border-stone-600 bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-200 hover:border-amber-400"
                                >
                                  <UserMinus className="h-2.5 w-2.5" />
                                  <span>離座</span>
                                </button>
                              )}

                              {!p.isBot && (
                                <button
                                  type="button"
                                  onClick={() => void onKickPlayer(room.roomId, p.id)}
                                  className="inline-flex items-center gap-0.5 rounded-lg border border-rose-500/60 bg-rose-950/70 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-900"
                                >
                                  <UserX className="h-2.5 w-2.5" />
                                  <span>踢出</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* 旁觀／聊天成員名單 */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-amber-300">
                      <Eye className="h-3.5 w-3.5" />
                      <span>旁觀／聊天成員（{room.spectators.length} 人）</span>
                    </div>
                    {room.spectators.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-stone-800 px-2.5 py-2 text-center text-[11px] text-stone-500">
                        目前沒有旁觀成員
                      </div>
                    ) : (
                      room.spectators.map((spec) => {
                        const isHost = room.hostId === spec.id;
                        const isMuted = Boolean(spec.isHostMuted);
                        return (
                          <div
                            key={spec.id}
                            className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-stone-800 bg-stone-950/70 px-2.5 py-1.5 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                style={{ backgroundColor: spec.avatarColor }}
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                              />
                              {isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                              <span className="truncate font-bold text-stone-100">{spec.nickname}</span>
                              {isMuted && (
                                <span className="rounded bg-rose-500/25 px-1 text-[9px] font-bold text-rose-200">
                                  已靜音
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void onMutePlayer(room.roomId, spec.id, !isMuted)}
                                className={`inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold ${
                                  isMuted
                                    ? 'border-emerald-400/50 bg-emerald-950/70 text-emerald-200'
                                    : 'border-rose-400/50 bg-rose-950/70 text-rose-200'
                                }`}
                              >
                                {isMuted ? <Mic className="h-2.5 w-2.5" /> : <MicOff className="h-2.5 w-2.5" />}
                                <span>{isMuted ? '解靜音' : '靜音'}</span>
                              </button>
                              {!isHost && (
                                <button
                                  type="button"
                                  onClick={() => void onTransferHost(room.roomId, spec.id)}
                                  className="inline-flex items-center gap-0.5 rounded-lg border border-amber-400/45 bg-amber-950/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
                                >
                                  <Crown className="h-2.5 w-2.5" />
                                  <span>設房長</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void onKickPlayer(room.roomId, spec.id)}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-rose-500/60 bg-rose-950/70 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-900"
                              >
                                <UserX className="h-2.5 w-2.5" />
                                <span>踢出</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
