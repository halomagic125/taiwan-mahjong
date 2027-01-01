import { Crown, DoorOpen, Eye, Headphones, Pencil, Play, Sparkles, Users } from 'lucide-react';
import { SEAT_ORDER, SEAT_SHORT_LABELS, type RoomId, type RoomSummary } from '../types/lobby';
import { AvatarPortrait } from './AvatarPortrait';

interface RoomLobbyProps {
  nickname: string;
  avatarId: string;
  rooms: RoomSummary[];
  connected: boolean;
  joiningRoomId: RoomId | null;
  onEnterRoom: (roomId: RoomId) => void;
  onEditNickname: () => void;
}

const FALLBACK_ROOMS: RoomSummary[] = [
  {
    id: 'room-1',
    name: '竹林一號房',
    subtitle: '經典牌桌 #1・可入座打牌或旁觀聊天',
    gameStatus: 'waiting',
    stakes: { id: '30_10', base: 30, tai: 10, initialChips: 1000, loanAmount: 500, label: '30 底 / 10 台' },
    hostName: null,
    seatedCount: 0,
    humanSeatedCount: 0,
    botCount: 0,
    spectatorCount: 0,
    onlineCount: 0,
    voiceCount: 0,
    seatedPlayers: [],
  },
  {
    id: 'room-2',
    name: '金龍二號房',
    subtitle: '經典牌桌 #2・可入座打牌或旁觀聊天',
    gameStatus: 'waiting',
    stakes: { id: '30_10', base: 30, tai: 10, initialChips: 1000, loanAmount: 500, label: '30 底 / 10 台' },
    hostName: null,
    seatedCount: 0,
    humanSeatedCount: 0,
    botCount: 0,
    spectatorCount: 0,
    onlineCount: 0,
    voiceCount: 0,
    seatedPlayers: [],
  },
];

export function RoomLobby({
  nickname,
  avatarId,
  rooms,
  connected,
  joiningRoomId,
  onEnterRoom,
  onEditNickname,
}: RoomLobbyProps) {
  const displayRooms = rooms.length > 0 ? rooms : FALLBACK_ROOMS;
  const totalOnline = displayRooms.reduce((acc, r) => acc + r.onlineCount, 0);

  return (
    <div className="custom-scrollbar flex flex-1 flex-col items-center overflow-y-auto px-2.5 py-2.5 sm:px-6 sm:py-6">
      <div className="w-full max-w-4xl space-y-3 sm:space-y-5">
        {/* 大廳歡迎橫幅 */}
        <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-950/80 via-stone-900/95 to-stone-950 p-3.5 shadow-2xl sm:rounded-3xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 sm:px-3 sm:py-1 sm:text-xs">
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>台灣 16 張多人連線麻將大廳</span>
              </div>
              <h2 className="mt-1.5 text-lg font-black tracking-wide text-stone-100 sm:mt-2.5 sm:text-2xl">
                選擇要進入的牌桌房間
              </h2>
              <p className="mt-0.5 text-[11px] text-stone-400 sm:mt-1 sm:text-sm">
                大廳共開放 <span className="font-bold text-amber-200">2 間獨立房間</span>，每間房各有 1 張麻將桌、專屬聊天室與語音頻道；未入座也可進房觀戰聊天！
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-2xl border border-stone-700/80 bg-stone-900/90 px-3 py-1.5 text-xs">
                <AvatarPortrait avatarId={avatarId} nickname={nickname} className="h-7 w-7 ring-1 ring-amber-300/70" />
                <span className="font-bold text-amber-200">{nickname}</span>
                <button
                  type="button"
                  onClick={onEditNickname}
                  title="更換暱稱與角色頭像"
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2 py-0.5 text-[11px] font-medium text-stone-300 transition hover:border-amber-400/60 hover:text-amber-200"
                >
                  <Pencil className="h-3 w-3" />
                  <span>換造型</span>
                </button>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-200">
                <Users className="h-3.5 w-3.5 text-emerald-400" />
                <span>全館在線 {totalOnline} 人</span>
              </div>
            </div>
          </div>
        </div>

        {/* 雙房間卡片清單 */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {displayRooms.map((room, index) => {
            const isPlaying = room.gameStatus === 'playing';
            const isReady = room.gameStatus === 'ready';
            const isJoining = joiningRoomId === room.id;
            const seatMap = new Map(room.seatedPlayers.map((p) => [p.seat, p]));

            const statusBadge = isPlaying
              ? {
                  label: '牌局進行中',
                  cls: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
                }
              : isReady
                ? {
                    label: '已滿 4 人・可開打',
                    cls: 'border-amber-400/60 bg-amber-500/20 text-amber-200',
                  }
                : {
                    label: '等待入座中',
                    cls: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
                  };

            return (
              <div
                key={room.id}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border p-5 shadow-xl transition ${
                  index === 0
                    ? 'border-emerald-500/35 bg-gradient-to-b from-emerald-950/60 via-stone-900/95 to-stone-950 hover:border-emerald-400/70'
                    : 'border-amber-500/35 bg-gradient-to-b from-amber-950/40 via-stone-900/95 to-stone-950 hover:border-amber-400/70'
                }`}
              >
                <div>
                  {/* 房名與狀態 */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl text-sm font-black shadow ${
                            index === 0
                              ? 'border border-emerald-400/40 bg-emerald-900/90 text-emerald-200'
                              : 'border border-amber-400/40 bg-amber-900/80 text-amber-200'
                          }`}
                        >
                          {index === 1 ? '龍' : '竹'}
                        </span>
                        <div>
                          <h3 className="text-lg font-black text-stone-100">{room.name}</h3>
                          <p className="text-[11px] text-stone-400">{room.subtitle}</p>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusBadge.cls}`}
                    >
                      {statusBadge.label}
                    </span>
                  </div>

                  {/* 底台與房長資訊 */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-lg border border-stone-700/80 bg-stone-800/80 px-2.5 py-1 font-semibold text-amber-200">
                      {room.stakes.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg border border-stone-700/80 bg-stone-800/80 px-2.5 py-1 text-stone-300">
                      <Crown className="h-3.5 w-3.5 text-amber-400" />
                      <span>房長：{room.hostName ?? '尚無（首位進房擔任）'}</span>
                    </span>
                  </div>

                  {/* 4 個牌桌座位即時狀態 */}
                  <div className="mt-4 rounded-2xl border border-stone-800 bg-stone-950/70 p-3">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-stone-400">
                      <span>麻將桌座位（{room.seatedCount} / 4）</span>
                      <span>
                        {room.botCount > 0 ? `含電腦 ${room.botCount} 位` : '1 桌獨立對局'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {SEAT_ORDER.map((seat) => {
                        const occupant = seatMap.get(seat);
                        return (
                          <div
                            key={seat}
                            className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                              occupant
                                ? 'border-emerald-500/30 bg-emerald-950/35 text-stone-100'
                                : 'border-dashed border-stone-800 bg-stone-900/40 text-stone-500'
                            }`}
                          >
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black ${
                                occupant
                                  ? 'bg-amber-400/20 text-amber-300'
                                  : 'bg-stone-800 text-stone-500'
                              }`}
                            >
                              {SEAT_SHORT_LABELS[seat]}
                            </span>
                            {occupant ? (
                              <div className="flex min-w-0 items-center gap-1.5">
                                <AvatarPortrait
                                  avatarId={occupant.avatarId}
                                  nickname={occupant.nickname}
                                  avatarColor={occupant.avatarColor}
                                  isBot={occupant.isBot}
                                  className="h-5 w-5 ring-1 ring-white/20"
                                />
                                <span className="truncate font-medium">
                                  {occupant.nickname}
                                  {occupant.isBot ? '（電腦）' : ''}
                                </span>
                              </div>
                            ) : (
                              <span className="truncate">空位</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 旁觀與語音統計 */}
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-stone-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-emerald-400" />
                      <span>真人 {room.onlineCount} 人</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5 text-amber-300" />
                      <span>旁觀聊天 {room.spectatorCount} 人</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Headphones className="h-3.5 w-3.5 text-sky-400" />
                      <span>語音中 {room.voiceCount} 人</span>
                    </span>
                  </div>
                </div>

                {/* 進入房間按鈕 */}
                <button
                  type="button"
                  disabled={!connected || joiningRoomId !== null}
                  onClick={() => onEnterRoom(room.id)}
                  className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-black shadow-lg transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                    index === 0
                      ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                      : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                  }`}
                >
                  {isPlaying || room.seatedCount >= 4 ? (
                    <>
                      <DoorOpen className="h-4 w-4" />
                      <span>{isJoining ? '進入中...' : '進入房間（觀戰 / 聊天）'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      <span>{isJoining ? '進入中...' : `進入 ${room.name}`}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* 底部貼心說明 */}
        <div className="rounded-2xl border border-stone-800/90 bg-stone-900/60 px-4 py-3 text-xs text-stone-400">
          <p>
            💡 提示：進入任一房間後可選擇入座打牌，或直接留在旁觀區打字聊天與語音互動。房長除了可將座位上的玩家請離座位外，也可針對<strong className="text-amber-200">不在牌桌上的旁觀成員</strong>進行麥克風靜音管理，確保牌桌通話清晰不吵雜。
          </p>
        </div>
      </div>
    </div>
  );
}
