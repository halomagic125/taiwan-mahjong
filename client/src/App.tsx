import {
  Crown,
  DoorOpen,
  Eye,
  Headphones,
  LogOut,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PhoneCall,
  PhoneOff,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChatPanel } from './components/ChatPanel';
import { MahjongGameBoard } from './components/MahjongGameBoard';
import { MahjongTable } from './components/MahjongTable';
import { MobileLandscapeGuard } from './components/MobileLandscapeGuard';
import { NicknameModal } from './components/NicknameModal';
import { RoomLobby } from './components/RoomLobby';
import { SpectatorList } from './components/SpectatorList';
import { VoiceControls } from './components/VoiceControls';
import { useMobileOrientation } from './hooks/useMobileOrientation';
import { useSocket } from './hooks/useSocket';
import { useWebRTC } from './hooks/useWebRTC';
import {
  SEAT_LABELS,
  STAKES_PRESETS,
  type BotDifficulty,
  type RoomId,
  type SeatKey,
  type StakesPresetId,
} from './types/lobby';
import type { ClaimDecision, TileCode } from './types/mahjong';
import { setSoundEnabled } from './utils/sound';

export function App() {
  const {
    socket,
    connected,
    resuming,
    sessionId,
    nickname,
    lobbyRooms,
    inRoom,
    resumedNotice,
    kickedNotice,
    hostMuteNotice,
    room,
    gameState,
    messages,
    latestBotChatter,
    myPlayer,
    speakingMap,
    setProfileNickname,
    joinRoom,
    leaveRoom,
    sitDown,
    standUp,
    leaveTableMidGame,
    kickFromSeat,
    hostMuteSpectator,
    addBot,
    removeBot,
    fillBots,
    setStakes,
    startGame,
    rollSeatDice,
    pickSeatWind,
    nextRound,
    returnToLobby,
    discardTile,
    declareTing,
    replaceFlower,
    submitClaim,
    declareZimo,
    declareSelfKong,
    sendChat,
  } = useSocket();

  const isHostMuted = Boolean(myPlayer?.isHostMuted && !myPlayer?.seat);

  const hostMutedSocketIds = useMemo(() => {
    if (!room) return [];
    return room.players
      .filter((p) => p.isHostMuted && !p.seat && p.socketId)
      .map((p) => p.socketId as string);
  }, [room]);

  const {
    voiceState,
    isMuted,
    hasMic,
    isLocalSpeaking,
    connectedPeerCount,
    voiceError,
    audioBlocked,
    joinVoice,
    leaveVoice,
    toggleMute,
    unlockAudio,
  } = useWebRTC(socket, inRoom, isHostMuted, hostMutedSocketIds);

  const [toast, setToast] = useState<string | null>(null);
  const [sfxOn, setSfxOn] = useState(true);
  const [editingNickname, setEditingNickname] = useState(false);
  const [joiningRoomId, setJoiningRoomId] = useState<RoomId | null>(null);
  const [landscapeGuardDismissed, setLandscapeGuardDismissed] = useState(false);
  const [landscapeSpectatorsOpen, setLandscapeSpectatorsOpen] = useState(false);
  const [landscapeChatOpen, setLandscapeChatOpen] = useState(false);
  const [landscapeChatUnread, setLandscapeChatUnread] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { isPhonePortrait, isPhoneLandscape } = useMobileOrientation();

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // iOS Safari 等不支援原生 Fullscreen API 時略過
    }
  };

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((current) => (current === text ? null : current));
    }, 3400);
  }, []);

  useEffect(() => {
    if (resumedNotice) {
      showToast(resumedNotice);
    }
  }, [resumedNotice, showToast]);

  useEffect(() => {
    if (kickedNotice) {
      showToast(kickedNotice.text);
    }
  }, [kickedNotice, showToast]);

  useEffect(() => {
    if (hostMuteNotice) {
      showToast(hostMuteNotice.text);
    }
  }, [hostMuteNotice, showToast]);

  const handleToggleSfx = () => {
    setSfxOn((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      return next;
    });
  };

  // 將本地端即時講話狀態合併進 speakingMap（以 sessionId 為 key）
  const mergedSpeakingMap = useMemo(() => {
    if (!sessionId) return speakingMap;
    return {
      ...speakingMap,
      [sessionId]: isHostMuted ? false : isLocalSpeaking,
    };
  }, [isHostMuted, isLocalSpeaking, sessionId, speakingMap]);

  const inVoiceTotalCount = useMemo(() => {
    if (!room) return 0;
    return room.players.filter((p) => p.inVoice && p.isConnected).length;
  }, [room]);

  const onlineCount = useMemo(() => {
    if (inRoom && room) {
      return room.players.filter((p) => !p.isBot && p.isConnected).length;
    }
    return lobbyRooms.reduce((acc, r) => acc + r.onlineCount, 0);
  }, [inRoom, lobbyRooms, room]);

  const botCount = useMemo(() => {
    if (!room) return 0;
    return room.players.filter((p) => p.isBot).length;
  }, [room]);

  const handleConfirmNickname = async (inputName: string) => {
    setProfileNickname(inputName);
    setEditingNickname(false);
  };

  const handleEnterRoom = async (roomId: RoomId) => {
    if (!nickname) {
      setEditingNickname(true);
      return;
    }
    setJoiningRoomId(roomId);
    const res = await joinRoom(roomId, nickname);
    setJoiningRoomId(null);
    if (!res.ok && res.error) {
      showToast(res.error);
    }
  };

  const handleSit = async (seat: SeatKey) => {
    const res = await sitDown(seat);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleStand = async () => {
    const res = await standUp();
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleLeaveTable = async () => {
    const confirmed = window.confirm(
      '確定要中途離桌嗎？\n若桌上還有其他牌友，您的位置將改由中級電腦代打接手；若無其他真人則直接返回房間桌邊。',
    );
    if (!confirmed) return;
    const res = await leaveTableMidGame();
    if (!res.ok && res.error) {
      showToast(res.error);
    } else {
      showToast('您已中途離桌');
    }
  };

  const handleLeaveRoom = async () => {
    const isPlayingSeated = Boolean(room?.gameStatus === 'playing' && myPlayer?.seat);
    const confirmed = window.confirm(
      isPlayingSeated
        ? '目前正在打牌中，確定要離開房間回到雙房大廳嗎？\n若桌上還有其他牌友，您的座位將改由電腦代打接手。'
        : '確定要離開目前房間並回到雙房大廳嗎？',
    );
    if (!confirmed) return;

    leaveVoice();
    const res = await leaveRoom();
    if (!res.ok && res.error) {
      showToast(res.error);
    } else {
      showToast('已返回雙房大廳');
    }
  };

  const handleKick = async (seat: SeatKey) => {
    const res = await kickFromSeat(seat);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleHostMuteSpectator = async (targetPlayerId: string, muted: boolean) => {
    const res = await hostMuteSpectator(targetPlayerId, muted);
    if (!res.ok && res.error) {
      showToast(res.error);
    }
  };

  const handleAddBot = async (seat: SeatKey, difficulty: BotDifficulty) => {
    const res = await addBot(seat, difficulty);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleRemoveBot = async (seat: SeatKey) => {
    const res = await removeBot(seat);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleFillBots = async (difficulty: BotDifficulty) => {
    const res = await fillBots(difficulty);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleSetStakes = async (presetId: StakesPresetId) => {
    const res = await setStakes(presetId);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleRollSeatDice = async () => {
    const res = await rollSeatDice();
    if (!res.ok && res.error) showToast(res.error);
  };

  const handlePickSeatWind = async (cardIndex: number) => {
    const res = await pickSeatWind(cardIndex);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleStartGame = async () => {
    const res = await startGame();
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleNextRound = async () => {
    const res = await nextRound();
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleReturnToLobby = async () => {
    const res = await returnToLobby();
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleDiscard = async (tileUid: string) => {
    const res = await discardTile(tileUid);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleDeclareTing = async (tileUid: string) => {
    const res = await declareTing(tileUid);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleReplaceFlower = async () => {
    const res = await replaceFlower();
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleClaim = async (decision: ClaimDecision) => {
    const res = await submitClaim(decision);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleZimo = async () => {
    const res = await declareZimo();
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleSelfKong = async (type: 'angang' | 'jiagang', code: TileCode) => {
    const res = await declareSelfKong(type, code);
    if (!res.ok && res.error) showToast(res.error);
  };

  const handleSendChat = async (text: string) => {
    const res = await sendChat(text);
    if (!res.ok && res.error) showToast(res.error);
  };

  const isPlayingBoard = Boolean(inRoom && room?.gameStatus === 'playing' && gameState);
  // 手機橫向進房（不論等待入座或開打中）皆套用精簡 32px 頂條＋右側滑出聊天，徹底避免重疊與裁切！
  const isPhoneLandscapeInRoom = Boolean(inRoom && isPhoneLandscape);
  const showNicknameModal = (!nickname || editingNickname) && !resuming;

  // 離開牌局或已成功轉為橫向時，重設直向提醒的「暫時略過」狀態
  useEffect(() => {
    if (!isPlayingBoard || isPhoneLandscape) {
      setLandscapeGuardDismissed(false);
    }
    if (!isPhoneLandscapeInRoom) {
      setLandscapeSpectatorsOpen(false);
      setLandscapeChatOpen(false);
    }
  }, [isPlayingBoard, isPhoneLandscape, isPhoneLandscapeInRoom]);

  return (
    <div
      className={`flex h-dvh w-full flex-col overflow-hidden bg-stone-950 text-stone-100 ${
        isPhoneLandscape
          ? 'pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]'
          : ''
      }`}
    >
      {/* 手機直立開打時，引導使用者改為橫拿遊玩 */}
      <MobileLandscapeGuard
        visible={isPlayingBoard && isPhonePortrait && !landscapeGuardDismissed}
        onDismissTemporarily={() => setLandscapeGuardDismissed(true)}
      />

      {/* 重整自動恢復連線中畫面 */}
      {!inRoom && resuming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 backdrop-blur-md">
          <div className="rounded-2xl border border-emerald-500/30 bg-stone-900 px-6 py-5 text-center shadow-2xl">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
            <p className="text-sm font-bold text-emerald-200">正在恢復您的房間與座位狀態...</p>
          </div>
        </div>
      )}

      {/* 進入大廳前的暱稱設定彈窗 */}
      {showNicknameModal && (
        <NicknameModal connected={connected} initialNickname={nickname} onSubmit={handleConfirmNickname} />
      )}

      {/* 錯誤／操作提示浮動條 */}
      {toast && (
        <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-xl border border-amber-400/50 bg-stone-900/95 px-4 py-2 text-center text-sm font-medium text-amber-200 shadow-xl">
          {toast}
        </div>
      )}

      {/* 頂部導覽列（手機橫向進房極致精簡為 32px 單列；手機直向保證不換行不擁擠） */}
      <header
        className={`flex shrink-0 items-center justify-between gap-1.5 border-b border-stone-800 bg-stone-900/95 ${
          isPhoneLandscapeInRoom
            ? 'h-8 px-2 py-0.5'
            : 'px-2.5 py-1.5 sm:gap-2 sm:px-5 sm:py-2.5'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <div
            className={`flex shrink-0 items-center justify-center rounded-lg border border-amber-400/50 bg-emerald-900 font-black text-amber-300 ${
              isPhoneLandscapeInRoom ? 'h-5 w-5 text-[10px]' : 'h-7 w-7 text-xs sm:h-8 sm:w-8 sm:text-sm'
            }`}
          >
            發
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1
                className={`truncate whitespace-nowrap font-bold tracking-wide text-amber-100 ${
                  isPhoneLandscapeInRoom
                    ? 'text-[11px]'
                    : inRoom
                      ? 'hidden text-xs sm:block sm:text-base'
                      : 'text-xs sm:text-base'
                }`}
              >
                台灣麻將
                {!isPhoneLandscapeInRoom && '（16 張）'}
              </h1>
              {inRoom && room?.roomName && (
                <span
                  className={`shrink-0 whitespace-nowrap rounded-md border border-emerald-400/45 bg-emerald-950/80 font-bold text-emerald-200 ${
                    isPhoneLandscapeInRoom ? 'px-1 py-0 text-[9.5px]' : 'px-1.5 py-0.5 text-[11px] sm:text-xs'
                  }`}
                >
                  {room.roomName}
                </span>
              )}
              {!inRoom && (
                <span className="hidden shrink-0 whitespace-nowrap rounded-md border border-amber-400/35 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 sm:inline">
                  雙房大廳
                </span>
              )}
            </div>
            {!isPhoneLandscapeInRoom && (
              <div className="flex items-center gap-1.5 whitespace-nowrap text-[10px] text-stone-400 sm:gap-2 sm:text-[11px]">
                <span className="inline-flex items-center gap-1">
                  {connected ? (
                    <Wifi className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <WifiOff className="h-3 w-3 text-rose-400" />
                  )}
                  <span className="hidden sm:inline">{connected ? '連線正常' : '重新連線中...'}</span>
                </span>
                <span className="hidden sm:inline">•</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3 text-amber-300" />
                  <span>
                    {inRoom
                      ? `房內 ${onlineCount}人${botCount > 0 ? `・電腦${botCount}` : ''}`
                      : `大廳在線 ${onlineCount}人`}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 右側控制列：手機橫向進房直接內嵌語音／旁觀／聊天／全螢幕，省下整排垂直高度 */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {isPhoneLandscapeInRoom && (
            <>
              {voiceState !== 'connected' ? (
                <>
                  <button
                    type="button"
                    disabled={voiceState === 'connecting' || isHostMuted}
                    onClick={() => joinVoice(false)}
                    className="flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-lg bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white disabled:opacity-45"
                  >
                    {isHostMuted ? <MicOff className="h-3 w-3" /> : <PhoneCall className="h-3 w-3" />}
                    <span>{isHostMuted ? '禁麥' : '開語音'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={voiceState === 'connecting'}
                    onClick={() => joinVoice(true)}
                    className="flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-lg border border-stone-700 bg-stone-800 px-1.5 py-0.5 text-[10px] font-medium text-emerald-200"
                  >
                    <Headphones className="h-3 w-3" />
                    <span>收聽</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={toggleMute}
                    disabled={!hasMic || isHostMuted}
                    className={`flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-lg px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-55 ${
                      isHostMuted || !hasMic || isMuted
                        ? 'border border-rose-500/60 bg-rose-950/80 text-rose-200'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {isHostMuted || !hasMic || isMuted ? (
                      <MicOff className="h-3 w-3" />
                    ) : (
                      <Mic className="h-3 w-3" />
                    )}
                    <span>{isHostMuted ? '房長靜音' : !hasMic ? '僅收聽' : isMuted ? '開麥' : '靜音'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={leaveVoice}
                    className="flex shrink-0 items-center gap-0.5 rounded-lg border border-stone-700 bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300"
                  >
                    <PhoneOff className="h-3 w-3" />
                  </button>
                </>
              )}

              {(room?.spectators.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setLandscapeSpectatorsOpen((prev) => !prev)}
                  className="flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-lg border border-amber-400/45 bg-amber-950/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
                >
                  <Eye className="h-3 w-3" />
                  <span>旁觀({room?.spectators.length ?? 0})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setLandscapeChatOpen((prev) => !prev);
                  setLandscapeChatUnread(0);
                }}
                className="relative flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-lg border border-emerald-400/45 bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200"
              >
                <MessageSquare className="h-3 w-3" />
                <span>聊天</span>
                {landscapeChatUnread > 0 && !landscapeChatOpen && (
                  <span className="rounded-full bg-rose-500 px-1 text-[8.5px] font-black text-white">
                    {landscapeChatUnread > 99 ? '99+' : landscapeChatUnread}
                  </span>
                )}
              </button>

              {typeof document !== 'undefined' && document.fullscreenEnabled && (
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title={isFullscreen ? '退出全螢幕' : '切換全螢幕'}
                  className="flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-lg border border-stone-700 bg-stone-800 px-1.5 py-0.5 text-[10px] font-medium text-stone-200"
                >
                  {isFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                  <span>{isFullscreen ? '退出' : '全螢幕'}</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleToggleSfx}
            title={sfxOn ? '關閉打牌音效' : '開啟打牌音效'}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border font-medium transition active:scale-95 ${
              isPhoneLandscapeInRoom ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1.5 text-xs sm:px-2.5'
            } ${
              sfxOn
                ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60'
                : 'border-stone-700 bg-stone-800 text-stone-400 hover:text-stone-200'
            }`}
          >
            {sfxOn ? (
              <Volume2 className={isPhoneLandscapeInRoom ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
            ) : (
              <VolumeX className={isPhoneLandscapeInRoom ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
            )}
            {!isPhoneLandscapeInRoom && <span className="hidden sm:inline">{sfxOn ? '音效開' : '音效關'}</span>}
          </button>

          {inRoom && myPlayer && (
            <>
              {!isPhoneLandscapeInRoom && (
                <div className="flex items-center gap-1.5 rounded-xl border border-stone-700/80 bg-stone-800/80 px-2 py-1 text-xs sm:gap-2 sm:px-2.5 sm:py-1.5">
                  <span
                    style={{ backgroundColor: myPlayer.avatarColor }}
                    className={`h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5 ${
                      !isHostMuted && isLocalSpeaking ? 'ring-2 ring-emerald-400' : ''
                    }`}
                  />
                  {room?.hostId === myPlayer.id && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black text-stone-950">
                      <Crown className="h-2.5 w-2.5" />
                      房長
                    </span>
                  )}
                  <span className="max-w-[72px] truncate font-bold text-stone-100 sm:max-w-[130px]">
                    {myPlayer.nickname}
                  </span>
                  <span
                    className={`hidden shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-bold sm:inline ${
                      myPlayer.seat ? 'bg-amber-500/20 text-amber-300' : 'bg-stone-700 text-stone-300'
                    }`}
                  >
                    {myPlayer.seat ? SEAT_LABELS[myPlayer.seat] : '旁觀聊天'}
                  </span>
                </div>
              )}

              {myPlayer.seat && room?.gameStatus !== 'playing' && (
                <button
                  type="button"
                  onClick={handleStand}
                  className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/60 hover:bg-amber-950/50 hover:text-amber-200 sm:flex"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>離座</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleLeaveRoom}
                title="離開目前房間並回到雙房大廳"
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-rose-500/45 bg-rose-950/55 font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-900/75 active:scale-95 ${
                  isPhoneLandscapeInRoom ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1.5 text-[11px] sm:px-2.5 sm:text-xs'
                }`}
              >
                <DoorOpen className={isPhoneLandscapeInRoom ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
                <span className={isPhoneLandscapeInRoom ? '' : 'hidden sm:inline'}>
                  {isPhoneLandscapeInRoom ? '大廳' : '返回大廳'}
                </span>
                {!isPhoneLandscapeInRoom && <span className="sm:hidden">大廳</span>}
              </button>
            </>
          )}
        </div>
      </header>

      {/* 手機橫向進房時的浮動旁觀管理彈窗（讓房長橫屏一樣能一鍵靜音旁觀者） */}
      {isPhoneLandscapeInRoom && landscapeSpectatorsOpen && (room?.spectators.length ?? 0) > 0 && (
        <div className="fixed right-2 top-9 z-40 w-80 max-w-[92vw] rounded-2xl border border-amber-400/40 bg-stone-950/95 p-2 shadow-2xl backdrop-blur-md">
          <div className="mb-1 flex items-center justify-between px-1 text-[11px] font-bold text-amber-200">
            <span>旁觀／聊天成員管理</span>
            <button
              type="button"
              onClick={() => setLandscapeSpectatorsOpen(false)}
              className="rounded p-0.5 text-stone-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <SpectatorList
            spectators={room?.spectators ?? []}
            hostId={room?.hostId ?? null}
            myPlayerId={sessionId}
            speakingMap={mergedSpeakingMap}
            compact
            onHostMute={handleHostMuteSpectator}
          />
        </div>
      )}

      {/* 主內容區：未進房顯示雙房大廳；進房後顯示獨立麻將桌＋語音＋聊天室 */}
      {!inRoom ? (
        <RoomLobby
          nickname={nickname ?? '玩家'}
          rooms={lobbyRooms}
          connected={connected}
          joiningRoomId={joiningRoomId}
          onEnterRoom={handleEnterRoom}
          onEditNickname={() => setEditingNickname(true)}
        />
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main
            className={`flex min-h-0 flex-1 flex-col ${
              isPhoneLandscapeInRoom
                ? 'gap-0 overflow-hidden p-0.5'
                : isPlayingBoard
                  ? 'gap-1 overflow-hidden px-0.5 pb-10 pt-0.5 sm:gap-3 sm:px-5 sm:pt-2.5 lg:pb-4'
                  : 'custom-scrollbar gap-2 overflow-y-auto px-1.5 pb-14 pt-1.5 sm:gap-3 sm:px-5 sm:pt-2.5 lg:pb-4'
            }`}
          >
            {/* 語音控制列（手機橫向進房時已整合至頂部精簡條） */}
            {!isPhoneLandscapeInRoom && (
              <div className="shrink-0">
                <VoiceControls
                  voiceState={voiceState}
                  isMuted={isMuted}
                  isHostMuted={isHostMuted}
                  hasMic={hasMic}
                  isLocalSpeaking={!isHostMuted && isLocalSpeaking}
                  connectedPeerCount={connectedPeerCount}
                  inVoiceTotalCount={inVoiceTotalCount}
                  voiceError={voiceError}
                  audioBlocked={audioBlocked}
                  compact={isPlayingBoard}
                  onJoinVoice={joinVoice}
                  onLeaveVoice={leaveVoice}
                  onToggleMute={toggleMute}
                  onUnlockAudio={unlockAudio}
                />
              </div>
            )}

            {/* 該房間的單一麻將桌或正式 16 張牌局（非牌局中不強加 min-h-0 flex-1 以免重疊遮擋上下區塊！） */}
            <div
              className={
                isPlayingBoard || isPhoneLandscapeInRoom
                  ? 'flex min-h-0 flex-1 items-stretch'
                  : 'my-auto flex w-full shrink-0 justify-center'
              }
            >
              {isPlayingBoard && gameState && room ? (
                <MahjongGameBoard
                  gameState={gameState}
                  seatPlayers={room.seats}
                  messages={messages}
                  latestBotChatter={latestBotChatter}
                  myPlayerId={sessionId}
                  mySeat={myPlayer?.seat ?? null}
                  speakingMap={mergedSpeakingMap}
                  phoneLandscape={isPhoneLandscape}
                  onRollSeatDice={handleRollSeatDice}
                  onPickSeatWind={handlePickSeatWind}
                  onDiscard={handleDiscard}
                  onDeclareTing={handleDeclareTing}
                  onReplaceFlower={handleReplaceFlower}
                  onClaim={handleClaim}
                  onZimo={handleZimo}
                  onSelfKong={handleSelfKong}
                  onNextRound={handleNextRound}
                  onLeaveTable={handleLeaveTable}
                  onReturnToLobby={handleReturnToLobby}
                />
              ) : (
                <MahjongTable
                  seats={
                    room?.seats ?? {
                      east: null,
                      south: null,
                      west: null,
                      north: null,
                    }
                  }
                  gameStatus={room?.gameStatus ?? 'waiting'}
                  hostId={room?.hostId ?? null}
                  stakes={room?.stakes ?? STAKES_PRESETS['30_10']}
                  myPlayerId={sessionId}
                  mySeat={myPlayer?.seat ?? null}
                  speakingMap={mergedSpeakingMap}
                  phoneLandscape={isPhoneLandscape}
                  onSit={handleSit}
                  onStand={handleStand}
                  onKick={handleKick}
                  onAddBot={handleAddBot}
                  onRemoveBot={handleRemoveBot}
                  onFillBots={handleFillBots}
                  onSetStakes={handleSetStakes}
                  onStartGame={handleStartGame}
                />
              )}
            </div>

            {/* 旁觀／聊天成員名單（手機橫向進房時已收至頂部「旁觀」彈窗，不佔牌桌空間） */}
            {!isPhoneLandscapeInRoom && !(isPlayingBoard && (room?.spectators.length ?? 0) === 0) && (
              <div className="shrink-0">
                <SpectatorList
                  spectators={room?.spectators ?? []}
                  hostId={room?.hostId ?? null}
                  myPlayerId={sessionId}
                  speakingMap={mergedSpeakingMap}
                  compact={isPlayingBoard}
                  onHostMute={handleHostMuteSpectator}
                />
              </div>
            )}
          </main>

          {/* 該房間獨立的即時聊天室 */}
          <ChatPanel
            messages={messages}
            myPlayerId={sessionId}
            phoneLandscape={isPhoneLandscapeInRoom}
            externalOpen={landscapeChatOpen}
            onExternalClose={() => setLandscapeChatOpen(false)}
            onUnreadChange={setLandscapeChatUnread}
            onSend={handleSendChat}
          />
        </div>
      )}
    </div>
  );
}

export default App;
