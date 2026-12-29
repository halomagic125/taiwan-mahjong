import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ActionResult,
  BotDifficulty,
  ChatMessage,
  PlayerInfo,
  RoomSnapshot,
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

function clearSavedSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_ID_KEY);
    window.sessionStorage.removeItem(NICKNAME_KEY);
  } catch {
    // 忽略儲存限制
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
  savedNickname: string | null;
  joined: boolean;
  resumedNotice: string | null;
  kickedNotice: { id: number; text: string } | null;
  room: RoomSnapshot | null;
  gameState: ClientGameState | null;
  messages: ChatMessage[];
  myPlayer: PlayerInfo | null;
  speakingMap: Record<string, boolean>;
  joinLobby: (nickname: string) => Promise<ActionResult<{ player: PlayerInfo; resumed: boolean }>>;
  leaveRoom: () => Promise<ActionResult>;
  sitDown: (seat: SeatKey) => Promise<ActionResult>;
  standUp: () => Promise<ActionResult>;
  leaveTableMidGame: () => Promise<ActionResult>;
  kickFromSeat: (seat: SeatKey) => Promise<ActionResult>;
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
  const savedNick = useMemo(() => getSavedNickname(), []);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [resuming, setResuming] = useState<boolean>(() => Boolean(savedNick));
  const [joined, setJoined] = useState(false);
  const [resumedNotice, setResumedNotice] = useState<string | null>(null);
  const [kickedNotice, setKickedNotice] = useState<{ id: number; text: string } | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});

  const nicknameRef = useRef<string | null>(savedNick);
  const hasJoinedOnceRef = useRef(false);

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
      const sessionId = sessionIdRef.current;

      // 優先嘗試用既有 sessionId 無縫恢復原座位與手牌（包含 F5 重整網頁）
      if (nicknameRef.current || hasJoinedOnceRef.current) {
        setResuming(true);
        s.emit('lobby:resume', { sessionId }, (res: ActionResult<{ player: PlayerInfo }>) => {
          setResuming(false);
          if (res?.ok && res.data?.player) {
            nicknameRef.current = res.data.player.nickname;
            saveNickname(res.data.player.nickname);
            hasJoinedOnceRef.current = true;
            setJoined(true);
            setResumedNotice(`已恢復連線（${res.data.player.nickname}）`);
            return;
          }

          // 若曾在此頁面登入過但後端剛重啟，自動重新加入大廳
          if (hasJoinedOnceRef.current && nicknameRef.current) {
            s.emit(
              'lobby:join',
              { nickname: nicknameRef.current, sessionId },
              (joinRes: ActionResult<{ player: PlayerInfo; resumed: boolean }>) => {
                if (joinRes?.ok) {
                  setJoined(true);
                }
              },
            );
          }
        });
      } else {
        setResuming(false);
      }
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onRoomState = (snapshot: RoomSnapshot) => {
      setRoom(snapshot);
      if (snapshot.gameStatus !== 'playing') {
        setGameState(null);
      }
      setMessages((prev) => {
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
          if (p.inVoice && !p.isMuted && p.isSpeaking) {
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

    const onSpeakingUpdate = ({ playerId, isSpeaking }: { playerId: string; isSpeaking: boolean }) => {
      setSpeakingMap((prev) => {
        if (Boolean(prev[playerId]) === isSpeaking) return prev;
        return { ...prev, [playerId]: isSpeaking };
      });
    };

    const onSeatKicked = ({ hostNickname, seatLabel }: { hostNickname: string; seatLabel: string }) => {
      setKickedNotice({
        id: Date.now(),
        text: `房長「${hostNickname}」已將您請離 ${seatLabel}，目前切換為觀戰者`,
      });
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('room:state', onRoomState);
    s.on('game:state', onGameState);
    s.on('chat:message', onChatMessage);
    s.on('voice:speaking-update', onSpeakingUpdate);
    s.on('seat:kicked', onSeatKicked);

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('room:state', onRoomState);
      s.off('game:state', onGameState);
      s.off('chat:message', onChatMessage);
      s.off('voice:speaking-update', onSpeakingUpdate);
      s.off('seat:kicked', onSeatKicked);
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

  const joinLobby = useCallback(
    async (nickname: string): Promise<ActionResult<{ player: PlayerInfo; resumed: boolean }>> => {
      const trimmed = nickname.trim();
      const res = await emitWithAck<{ player: PlayerInfo; resumed: boolean }>('lobby:join', {
        nickname: trimmed,
        sessionId: sessionIdRef.current,
      });
      if (res.ok && res.data?.player) {
        nicknameRef.current = res.data.player.nickname;
        saveNickname(res.data.player.nickname);
        hasJoinedOnceRef.current = true;
        setJoined(true);
      }
      return res;
    },
    [emitWithAck],
  );

  const sitDown = useCallback((seat: SeatKey) => emitWithAck('seat:sit', { seat }), [emitWithAck]);
  const standUp = useCallback(() => emitWithAck('seat:stand'), [emitWithAck]);
  const leaveTableMidGame = useCallback(() => emitWithAck('game:leave-table'), [emitWithAck]);
  const kickFromSeat = useCallback((seat: SeatKey) => emitWithAck('seat:kick', { seat }), [emitWithAck]);

  const leaveRoom = useCallback(async (): Promise<ActionResult> => {
    const res = await emitWithAck('lobby:leave');
    if (res.ok) {
      clearSavedSession();
      const nextSession = createFreshSessionId();
      sessionIdRef.current = nextSession;
      setSessionId(nextSession);
      nicknameRef.current = null;
      hasJoinedOnceRef.current = false;
      setJoined(false);
      setGameState(null);
      setResumedNotice(null);
    }
    return res;
  }, [emitWithAck]);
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
    savedNickname: savedNick,
    joined,
    resumedNotice,
    kickedNotice,
    room,
    gameState,
    messages,
    myPlayer,
    speakingMap,
    joinLobby,
    leaveRoom,
    sitDown,
    standUp,
    leaveTableMidGame,
    kickFromSeat,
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
