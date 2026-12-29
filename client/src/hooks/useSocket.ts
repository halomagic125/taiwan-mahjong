import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ActionResult,
  BotChatterBubble,
  BotDifficulty,
  ChatMessage,
  PlayerInfo,
  RoomId,
  RoomSnapshot,
  RoomSummary,
  SeatKey,
  StakesPresetId,
} from '../types/lobby';
import type { ClaimDecision, ClientGameState, TileCode } from '../types/mahjong';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;
const SESSION_ID_KEY = 'tw_mahjong_session_id';
const NICKNAME_KEY = 'tw_mahjong_nickname';

function createFreshSessionId(): string {
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  try {
    window.sessionStorage.setItem(SESSION_ID_KEY, generated);
  } catch {
    // 忽略儲存限制
  }
  return generated;
}

function getOrCreateSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    return createFreshSessionId();
  } catch {
    return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function getSavedNickname(): string | null {
  try {
    return window.sessionStorage.getItem(NICKNAME_KEY);
  } catch {
    return null;
  }
}

function saveNickname(name: string): void {
  try {
    window.sessionStorage.setItem(NICKNAME_KEY, name);
  } catch {
    // 忽略隱私模式儲存限制
  }
}

export interface UseSocketReturn {
  socket: Socket | null;
  connected: boolean;
  resuming: boolean;
  sessionId: string;
  nickname: string | null;
  lobbyRooms: RoomSummary[];
  currentRoomId: RoomId | null;
  inRoom: boolean;
  resumedNotice: string | null;
  kickedNotice: { id: number; text: string } | null;
  hostMuteNotice: { id: number; text: string; muted: boolean } | null;
  room: RoomSnapshot | null;
  gameState: ClientGameState | null;
  messages: ChatMessage[];
  latestBotChatter: BotChatterBubble | null;
  myPlayer: PlayerInfo | null;
  speakingMap: Record<string, boolean>;
  setProfileNickname: (name: string) => void;
  joinRoom: (
    roomId: RoomId,
    nicknameOverride?: string,
  ) => Promise<ActionResult<{ player: PlayerInfo; resumed: boolean; roomId: RoomId }>>;
  leaveRoom: () => Promise<ActionResult>;
  sitDown: (seat: SeatKey) => Promise<ActionResult>;
  standUp: () => Promise<ActionResult>;
  leaveTableMidGame: () => Promise<ActionResult>;
  kickFromSeat: (seat: SeatKey) => Promise<ActionResult>;
  hostMuteSpectator: (targetPlayerId: string, muted: boolean) => Promise<ActionResult>;
  addBot: (seat: SeatKey, difficulty: BotDifficulty) => Promise<ActionResult>;
  removeBot: (seat: SeatKey) => Promise<ActionResult>;
  fillBots: (difficulty: BotDifficulty) => Promise<ActionResult>;
  setStakes: (presetId: StakesPresetId) => Promise<ActionResult>;
  startGame: () => Promise<ActionResult>;
  rollSeatDice: () => Promise<ActionResult>;
  pickSeatWind: (cardIndex: number) => Promise<ActionResult>;
  nextRound: () => Promise<ActionResult>;
  returnToLobby: () => Promise<ActionResult>;
  discardTile: (tileUid: string) => Promise<ActionResult>;
  declareTing: (tileUid: string) => Promise<ActionResult>;
  replaceFlower: () => Promise<ActionResult>;
  submitClaim: (decision: ClaimDecision) => Promise<ActionResult>;
  declareZimo: () => Promise<ActionResult>;
  declareSelfKong: (type: 'angang' | 'jiagang', code: TileCode) => Promise<ActionResult>;
  sendChat: (text: string) => Promise<ActionResult>;
}

export function useSocket(): UseSocketReturn {
  const [sessionId, setSessionId] = useState<string>(() => getOrCreateSessionId());
  const sessionIdRef = useRef<string>(sessionId);
  const initialNick = useMemo(() => getSavedNickname(), []);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [resuming, setResuming] = useState<boolean>(() => Boolean(initialNick));
  const [nickname, setNickname] = useState<string | null>(initialNick);
  const [lobbyRooms, setLobbyRooms] = useState<RoomSummary[]>([]);
  const [currentRoomId, setCurrentRoomId] = useState<RoomId | null>(null);
  const [resumedNotice, setResumedNotice] = useState<string | null>(null);
  const [kickedNotice, setKickedNotice] = useState<{ id: number; text: string } | null>(null);
  const [hostMuteNotice, setHostMuteNotice] = useState<{ id: number; text: string; muted: boolean } | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [latestBotChatter, setLatestBotChatter] = useState<BotChatterBubble | null>(null);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});

  const nicknameRef = useRef<string | null>(initialNick);
  const currentRoomIdRef = useRef<RoomId | null>(null);

  useEffect(() => {
    const s = io(SOCKET_URL, {
      path: '/socket.io',
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    setSocket(s);

    const onConnect = () => {
      setConnected(true);
      const activeSessionId = sessionIdRef.current;

      // 優先嘗試用既有 sessionId 恢復先前的房間與座位（例如 F5 重整或短暫斷線）
      if (nicknameRef.current || currentRoomIdRef.current) {
        setResuming(true);
        s.emit(
          'lobby:resume',
          { sessionId: activeSessionId },
          (res: ActionResult<{ player: PlayerInfo; roomId: RoomId }>) => {
            setResuming(false);
            if (res?.ok && res.data?.player && res.data?.roomId) {
              nicknameRef.current = res.data.player.nickname;
              saveNickname(res.data.player.nickname);
              setNickname(res.data.player.nickname);
              currentRoomIdRef.current = res.data.roomId;
              setCurrentRoomId(res.data.roomId);
              setResumedNotice(`已恢復連線（${res.data.player.nickname}）`);
              return;
            }

            // 若剛才正待在某個房間裡但伺服器剛重啟，自動重新進入原本房間
            if (currentRoomIdRef.current && nicknameRef.current) {
              const roomIdToRejoin = currentRoomIdRef.current;
              s.emit(
                'room:join',
                { roomId: roomIdToRejoin, nickname: nicknameRef.current, sessionId: activeSessionId },
                (joinRes: ActionResult<{ player: PlayerInfo; resumed: boolean; roomId: RoomId }>) => {
                  if (joinRes?.ok && joinRes.data?.roomId) {
                    currentRoomIdRef.current = joinRes.data.roomId;
                    setCurrentRoomId(joinRes.data.roomId);
                  }
                },
              );
            }
          },
        );
      } else {
        setResuming(false);
      }
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onLobbyRooms = (summaries: RoomSummary[]) => {
      setLobbyRooms(summaries);
    };

    const onRoomState = (snapshot: RoomSnapshot) => {
      // 忽略已經離開的舊房間廣播
      if (currentRoomIdRef.current && snapshot.roomId !== currentRoomIdRef.current) {
        return;
      }
      setRoom(snapshot);
      if (snapshot.gameStatus !== 'playing') {
        setGameState(null);
      }
      setMessages((prev) => {
        // 若剛切換房間或目前無訊息，直接以該房間的歷史訊息為準
        if (prev.length === 0) return snapshot.messages;
        const byId = new Map<string, ChatMessage>();
        for (const msg of snapshot.messages) byId.set(msg.id, msg);
        for (const msg of prev) byId.set(msg.id, msg);
        return Array.from(byId.values())
          .sort((a, b) => a.timestamp - b.timestamp)
          .slice(-160);
      });
      setSpeakingMap(() => {
        const next: Record<string, boolean> = {};
        for (const p of snapshot.players) {
          if (p.inVoice && !p.isMuted && !p.isHostMuted && p.isSpeaking) {
            next[p.id] = true;
          }
        }
        return next;
      });
    };

    const onGameState = (state: ClientGameState | null) => {
      setGameState(state);
    };

    const onChatMessage = (msg: ChatMessage) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev.slice(-159), msg];
      });
    };

    const onBotChatter = (bubble: BotChatterBubble) => {
      setLatestBotChatter(bubble);
    };

    const onSpeakingUpdate = ({ playerId, isSpeaking }: { playerId: string; isSpeaking: boolean }) => {
      setSpeakingMap((prev) => {
        if (Boolean(prev[playerId]) === isSpeaking) return prev;
        return { ...prev, [playerId]: isSpeaking };
      });
    };

    const onSeatKicked = ({ hostNickname, seatLabel }: { hostNickname: string; seatLabel: string }) => {
      setKickedNotice({
        id: Date.now(),
        text: `房長「${hostNickname}」已將您請離 ${seatLabel}，目前切換為旁觀者`,
      });
    };

    const onVoiceHostMuted = ({ muted, hostNickname }: { muted: boolean; hostNickname: string }) => {
      setHostMuteNotice({
        id: Date.now(),
        muted,
        text: muted
          ? `房長「${hostNickname}」已將您的麥克風靜音（您目前不在牌桌上，仍可收聽與文字聊天）`
          : `房長「${hostNickname}」已解除您的麥克風靜音，現在可以自由開麥發言`,
      });
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('lobby:rooms', onLobbyRooms);
    s.on('room:state', onRoomState);
    s.on('game:state', onGameState);
    s.on('chat:message', onChatMessage);
    s.on('table:bot-chatter', onBotChatter);
    s.on('voice:speaking-update', onSpeakingUpdate);
    s.on('seat:kicked', onSeatKicked);
    s.on('voice:host-muted', onVoiceHostMuted);

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('lobby:rooms', onLobbyRooms);
      s.off('room:state', onRoomState);
      s.off('game:state', onGameState);
      s.off('chat:message', onChatMessage);
      s.off('table:bot-chatter', onBotChatter);
      s.off('voice:speaking-update', onSpeakingUpdate);
      s.off('seat:kicked', onSeatKicked);
      s.off('voice:host-muted', onVoiceHostMuted);
      s.disconnect();
    };
  }, []);

  const emitWithAck = useCallback(
    <T = undefined>(event: string, payload?: unknown): Promise<ActionResult<T>> => {
      return new Promise((resolve) => {
        if (!socket || !socket.connected) {
          resolve({ ok: false, error: '尚未連上伺服器，請稍候再試' });
          return;
        }
        if (payload === undefined) {
          socket.emit(event, (res: ActionResult<T>) => {
            resolve(res ?? { ok: false, error: '伺服器未回應' });
          });
        } else {
          socket.emit(event, payload, (res: ActionResult<T>) => {
            resolve(res ?? { ok: false, error: '伺服器未回應' });
          });
        }
      });
    },
    [socket],
  );

  const setProfileNickname = useCallback((name: string) => {
    const cleaned = name.trim().replace(/\s+/g, ' ').slice(0, 16);
    const finalName = cleaned.length > 0 ? cleaned : `雀神_${Math.floor(1000 + Math.random() * 9000)}`;
    nicknameRef.current = finalName;
    saveNickname(finalName);
    setNickname(finalName);
  }, []);

  const joinRoom = useCallback(
    async (
      roomId: RoomId,
      nicknameOverride?: string,
    ): Promise<ActionResult<{ player: PlayerInfo; resumed: boolean; roomId: RoomId }>> => {
      const targetName = (nicknameOverride ?? nicknameRef.current ?? '').trim();
      // 先清空舊房間殘留訊息，避免兩間房聊天紀錄混雜
      setMessages([]);
      setLatestBotChatter(null);
      setRoom(null);
      setGameState(null);
      setSpeakingMap({});
      currentRoomIdRef.current = roomId;

      const res = await emitWithAck<{ player: PlayerInfo; resumed: boolean; roomId: RoomId }>('room:join', {
        roomId,
        nickname: targetName,
        sessionId: sessionIdRef.current,
      });
      if (res.ok && res.data?.player) {
        nicknameRef.current = res.data.player.nickname;
        saveNickname(res.data.player.nickname);
        setNickname(res.data.player.nickname);
        currentRoomIdRef.current = res.data.roomId;
        setCurrentRoomId(res.data.roomId);
      } else {
        currentRoomIdRef.current = null;
        setCurrentRoomId(null);
      }
      return res;
    },
    [emitWithAck],
  );

  const leaveRoom = useCallback(async (): Promise<ActionResult> => {
    const res = await emitWithAck('room:leave');
    if (res.ok) {
      // 保留玩家暱稱讓使用者可以直接在大廳選擇另一間房，同時換發新 sessionId 避免殘留舊狀態
      const nextSession = createFreshSessionId();
      sessionIdRef.current = nextSession;
      setSessionId(nextSession);
      currentRoomIdRef.current = null;
      setCurrentRoomId(null);
      setRoom(null);
      setMessages([]);
      setLatestBotChatter(null);
      setGameState(null);
      setSpeakingMap({});
      setResumedNotice(null);
    }
    return res;
  }, [emitWithAck]);

  const sitDown = useCallback((seat: SeatKey) => emitWithAck('seat:sit', { seat }), [emitWithAck]);
  const standUp = useCallback(() => emitWithAck('seat:stand'), [emitWithAck]);
  const leaveTableMidGame = useCallback(() => emitWithAck('game:leave-table'), [emitWithAck]);
  const kickFromSeat = useCallback((seat: SeatKey) => emitWithAck('seat:kick', { seat }), [emitWithAck]);
  const hostMuteSpectator = useCallback(
    (targetPlayerId: string, muted: boolean) => emitWithAck('voice:host-mute', { targetPlayerId, muted }),
    [emitWithAck],
  );
  const addBot = useCallback(
    (seat: SeatKey, difficulty: BotDifficulty) => emitWithAck('bot:add', { seat, difficulty }),
    [emitWithAck],
  );
  const removeBot = useCallback((seat: SeatKey) => emitWithAck('bot:remove', { seat }), [emitWithAck]);
  const fillBots = useCallback((difficulty: BotDifficulty) => emitWithAck('bot:fill', { difficulty }), [emitWithAck]);
  const setStakes = useCallback((presetId: StakesPresetId) => emitWithAck('lobby:set-stakes', { presetId }), [emitWithAck]);
  const startGame = useCallback(() => emitWithAck('game:start'), [emitWithAck]);
  const rollSeatDice = useCallback(() => emitWithAck('game:roll-seat-dice'), [emitWithAck]);
  const pickSeatWind = useCallback(
    (cardIndex: number) => emitWithAck('game:pick-seat-wind', { cardIndex }),
    [emitWithAck],
  );
  const nextRound = useCallback(() => emitWithAck('game:next-round'), [emitWithAck]);
  const returnToLobby = useCallback(() => emitWithAck('game:return-lobby'), [emitWithAck]);
  const discardTile = useCallback((tileUid: string) => emitWithAck('game:discard', { tileUid }), [emitWithAck]);
  const declareTing = useCallback((tileUid: string) => emitWithAck('game:declare-ting', { tileUid }), [emitWithAck]);
  const replaceFlower = useCallback(() => emitWithAck('game:replace-flower'), [emitWithAck]);
  const submitClaim = useCallback((decision: ClaimDecision) => emitWithAck('game:claim', decision), [emitWithAck]);
  const declareZimo = useCallback(() => emitWithAck('game:zimo'), [emitWithAck]);
  const declareSelfKong = useCallback(
    (type: 'angang' | 'jiagang', code: TileCode) => emitWithAck('game:self-kong', { type, code }),
    [emitWithAck],
  );
  const sendChat = useCallback((text: string) => emitWithAck('chat:send', { text }), [emitWithAck]);

  const myPlayer = useMemo(() => {
    if (!room) return null;
    return room.players.find((p) => p.id === sessionId) ?? null;
  }, [room, sessionId]);

  return {
    socket,
    connected,
    resuming,
    sessionId,
    nickname,
    lobbyRooms,
    currentRoomId,
    inRoom: Boolean(currentRoomId),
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
  };
}
