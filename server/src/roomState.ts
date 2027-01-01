import crypto from 'node:crypto';
import {
  AdminRoomDetail,
  BOT_DIFFICULTY_LABELS,
  CHARACTER_PRESETS,
  ChatMessage,
  GameStatus,
  PlayerInfo,
  RoomId,
  RoomMeta,
  RoomSnapshot,
  RoomSummary,
  SEAT_LABELS,
  SEAT_ORDER,
  STAKES_PRESETS,
  SeatKey,
  type BotDifficulty,
  type CharacterPreset,
  type StakesConfig,
  type StakesPresetId,
} from './types.js';

const AVATAR_COLORS = [
  '#e11d48', // rose
  '#d97706', // amber
  '#059669', // emerald
  '#0284c7', // sky
  '#7c3aed', // violet
  '#db2777', // pink
  '#ea580c', // orange
  '#0d9488', // teal
  '#4f46e5', // indigo
  '#65a30d', // lime
];

const MAX_MESSAGES = 140;
const LOBBY_SEATED_GRACE_MS = 20_000;
const SPECTATOR_GRACE_MS = 10_000;

export class RoomState {
  public readonly roomId: RoomId;
  public readonly roomName: string;
  public readonly roomSubtitle: string;

  /** 以 sessionId 為主鍵儲存玩家 */
  private players = new Map<string, PlayerInfo>();
  /** socketId -> sessionId 對照表 */
  private socketToSession = new Map<string, string>();
  /** 斷線寬限清理計時器（key = sessionId） */
  private graceTimers = new Map<string, NodeJS.Timeout>();
  /** 座位儲存 sessionId */
  private seats: Record<SeatKey, string | null> = {
    east: null,
    south: null,
    west: null,
    north: null,
  };
  private gameStatus: GameStatus = 'waiting';
  private hostId: string | null = null;
  private stakes: StakesConfig = STAKES_PRESETS['30_10'];
  private startedBy?: string;
  private startedAt?: number;
  private messages: ChatMessage[] = [];
  private colorIndex = 0;

  constructor(meta: RoomMeta) {
    this.roomId = meta.id;
    this.roomName = meta.name;
    this.roomSubtitle = meta.subtitle;
  }

  public addSystemMessage(text: string): ChatMessage {
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      type: 'system',
      text,
      timestamp: Date.now(),
    };
    this.messages.push(msg);
    if (this.messages.length > MAX_MESSAGES) {
      this.messages.shift();
    }
    return msg;
  }

  private sanitizeNickname(raw: string): string {
    const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
    if (cleaned.length > 0) return cleaned;
    const suffix = Math.floor(1000 + Math.random() * 9000);
    return `雀神_${suffix}`;
  }

  private sanitizeSessionId(raw?: string): string {
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (/^[a-zA-Z0-9_-]{8,64}$/.test(trimmed)) {
        return trimmed;
      }
    }
    return crypto.randomUUID();
  }

  /** 為補位／代打電腦挑選房內尚未被使用的角色（頭像與人物名稱皆不重複） */
  private pickUnusedCharacter(extraUsedIds?: Set<string>, extraUsedNames?: Set<string>): {
    preset: CharacterPreset;
    nickname: string;
  } {
    const usedIds = new Set<string>(extraUsedIds);
    const usedNames = new Set<string>(extraUsedNames);
    for (const p of this.players.values()) {
      if (p.avatarId) usedIds.add(p.avatarId);
      usedNames.add(p.nickname);
    }

    const unusedPresets = CHARACTER_PRESETS.filter((c) => !usedIds.has(c.id));
    const pool = unusedPresets.length > 0 ? unusedPresets : CHARACTER_PRESETS;
    const preset = pool[Math.floor(Math.random() * pool.length)];

    let nickname = preset.name;
    if (usedNames.has(nickname)) {
      nickname = `${preset.title}・${preset.name}`.slice(0, 16);
    }
    if (usedNames.has(nickname)) {
      nickname = `${preset.name}_${Math.floor(10 + Math.random() * 90)}`;
    }
    return { preset, nickname };
  }

  private clearGraceTimer(sessionId: string): void {
    const timer = this.graceTimers.get(sessionId);
    if (timer) {
      clearTimeout(timer);
      this.graceTimers.delete(sessionId);
    }
  }

  /** 確保房間永遠有有效房長（優先指派最早加入且在線的真人玩家） */
  private ensureHost(): PlayerInfo | null {
    if (this.hostId) {
      const current = this.players.get(this.hostId);
      if (current && !current.isBot) return null;
      this.hostId = null;
    }

    const humans = Array.from(this.players.values())
      .filter((p) => !p.isBot)
      .sort((a, b) => {
        if (a.isConnected !== b.isConnected) return a.isConnected ? -1 : 1;
        return a.joinedAt - b.joinedAt;
      });

    if (humans.length === 0) {
      this.hostId = null;
      return null;
    }

    this.hostId = humans[0].id;
    return humans[0];
  }

  public getHostId(): string | null {
    return this.hostId;
  }

  private recomputeGameStatus(): void {
    const seatedCount = SEAT_ORDER.filter((key) => this.seats[key] !== null).length;
    if (this.gameStatus === 'playing') {
      if (seatedCount < 4) {
        this.gameStatus = 'waiting';
        this.startedBy = undefined;
        this.startedAt = undefined;
      }
      return;
    }
    this.gameStatus = seatedCount === 4 ? 'ready' : 'waiting';
  }

  public getPlayerBySocket(socketId: string): PlayerInfo | undefined {
    const sessionId = this.socketToSession.get(socketId);
    if (!sessionId) return undefined;
    return this.players.get(sessionId);
  }

  public getPlayerBySession(sessionId: string): PlayerInfo | undefined {
    return this.players.get(sessionId);
  }

  /** 重新整理網頁時以原 sessionId 自動恢復座位與手牌 */
  public resumeSession(
    socketId: string,
    rawSessionId: string,
  ): { ok: true; player: PlayerInfo; systemMessage: ChatMessage | null } | { ok: false } {
    const sessionId = this.sanitizeSessionId(rawSessionId);
    const existing = this.players.get(sessionId);
    if (!existing) return { ok: false };

    const wasDisconnected = !existing.isConnected;
    this.clearGraceTimer(sessionId);

    if (existing.socketId && existing.socketId !== socketId) {
      this.socketToSession.delete(existing.socketId);
    }

    existing.socketId = socketId;
    existing.isConnected = true;
    this.socketToSession.set(socketId, sessionId);

    let systemMessage: ChatMessage | null = null;
    if (wasDisconnected) {
      systemMessage = this.addSystemMessage(`${existing.nickname} 已重新連線回到「${this.roomName}」`);
    }

    return { ok: true, player: existing, systemMessage };
  }

  public joinOrReconnect(
    socketId: string,
    rawNickname: string,
    rawSessionId?: string,
    rawAvatarId?: string,
  ): { player: PlayerInfo; resumed: boolean; systemMessage: ChatMessage } {
    const sessionId = this.sanitizeSessionId(rawSessionId);
    const avatarId =
      typeof rawAvatarId === 'string' && /^[a-z0-9_-]{2,24}$/.test(rawAvatarId.trim())
        ? rawAvatarId.trim()
        : undefined;
    const existing = this.players.get(sessionId);

    if (existing) {
      this.clearGraceTimer(sessionId);
      if (existing.socketId && existing.socketId !== socketId) {
        this.socketToSession.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.isConnected = true;
      if (this.gameStatus !== 'playing' && rawNickname.trim().length > 0) {
        existing.nickname = this.sanitizeNickname(rawNickname);
      }
      if (avatarId) {
        existing.avatarId = avatarId;
      }
      this.socketToSession.set(socketId, sessionId);

      const systemMessage = this.addSystemMessage(`${existing.nickname} 已重新連線`);
      return { player: existing, resumed: true, systemMessage };
    }

    const nickname = this.sanitizeNickname(rawNickname);
    const avatarColor = AVATAR_COLORS[this.colorIndex % AVATAR_COLORS.length];
    this.colorIndex += 1;

    const player: PlayerInfo = {
      id: sessionId,
      socketId,
      nickname,
      avatarColor,
      avatarId: avatarId ?? 'manni',
      seat: null,
      isConnected: true,
      isAway: false,
      inVoice: false,
      isMuted: true,
      isHostMuted: false,
      isSpeaking: false,
      hasMic: false,
      joinedAt: Date.now(),
    };

    this.players.set(sessionId, player);
    this.socketToSession.set(socketId, sessionId);

    const becameHost = this.hostId === null;
    if (becameHost) {
      this.hostId = sessionId;
    }

    const systemMessage = this.addSystemMessage(`${nickname} 進入了「${this.roomName}」`);
    return { player, resumed: false, systemMessage };
  }

  /**
   * 處理 Socket 斷線：
   * - 牌局進行中入座者：保留座位與手牌等待重連
   * - 大廳等待中入座者：保留 20 秒寬限期，逾時才釋放座位
   * - 觀戰者：保留 10 秒寬限期供重整恢復
   */
  public handleDisconnect(
    socketId: string,
    onGraceExpired: (systemMessage: ChatMessage) => void,
  ): { player: PlayerInfo; wasInVoice: boolean; systemMessage: ChatMessage | null } | null {
    const sessionId = this.socketToSession.get(socketId);
    if (!sessionId) return null;
    this.socketToSession.delete(socketId);

    const player = this.players.get(sessionId);
    if (!player) return null;

    // 若該玩家已透過新 socket 重連，忽略舊連線的 disconnect
    if (player.socketId !== socketId) {
      return null;
    }

    const wasInVoice = player.inVoice;
    player.socketId = null;
    player.isConnected = false;
    player.inVoice = false;
    player.isMuted = true;
    player.isSpeaking = false;

    if (this.gameStatus === 'playing' && player.seat !== null) {
      const systemMessage = this.addSystemMessage(`${player.nickname} 暫時斷線`);
      return { player, wasInVoice, systemMessage };
    }

    this.scheduleGraceRemoval(sessionId, player.seat !== null ? LOBBY_SEATED_GRACE_MS : SPECTATOR_GRACE_MS, onGraceExpired);

    return { player, wasInVoice, systemMessage: null };
  }

  private scheduleGraceRemoval(
    sessionId: string,
    delayMs: number,
    onGraceExpired: (systemMessage: ChatMessage) => void,
  ): void {
    this.clearGraceTimer(sessionId);
    const timer = setTimeout(() => {
      this.graceTimers.delete(sessionId);
      const p = this.players.get(sessionId);
      if (!p || p.isConnected) return;
      // 若剛好進入牌局且佔有座位，則不移除
      if (this.gameStatus === 'playing' && p.seat !== null) return;

      const prevSeat = p.seat;
      const wasHost = this.hostId === sessionId;
      if (prevSeat && this.seats[prevSeat] === sessionId) {
        this.seats[prevSeat] = null;
      }
      this.players.delete(sessionId);
      if (wasHost) {
        this.hostId = null;
      }
      const newHost = wasHost ? this.ensureHost() : null;
      this.recomputeGameStatus();

      const msg = this.addSystemMessage(`${p.nickname} 離開了「${this.roomName}」`);
      onGraceExpired(msg);
    }, delayMs);

    this.graceTimers.set(sessionId, timer);
  }

  public sitDown(
    socketId: string,
    targetSeat: SeatKey,
  ): { ok: true } | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '尚未加入大廳，請先輸入暱稱' };
    if (!SEAT_ORDER.includes(targetSeat)) return { ok: false, error: '無效的座位方位' };
    if (this.gameStatus === 'playing') return { ok: false, error: '牌局進行中，暫時無法更換座位' };

    const occupantSession = this.seats[targetSeat];
    if (occupantSession && occupantSession !== player.id) {
      return { ok: false, error: `${SEAT_LABELS[targetSeat]} 已經有玩家入座了` };
    }
    if (occupantSession === player.id) {
      return { ok: false, error: '您已經在這個座位上了' };
    }

    const prevSeat = player.seat;
    if (prevSeat && this.seats[prevSeat] === player.id) {
      this.seats[prevSeat] = null;
    }

    this.seats[targetSeat] = player.id;
    player.seat = targetSeat;
    // 入座成為牌桌成員後，自動解除非牌桌旁觀者靜音限制
    if (player.isHostMuted) {
      player.isHostMuted = false;
    }
    this.recomputeGameStatus();

    return { ok: true };
  }

  public standUp(socketId: string): { ok: true } | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '尚未加入大廳' };
    if (!player.seat) return { ok: false, error: '您目前尚未入座' };
    if (this.gameStatus === 'playing') return { ok: false, error: '牌局進行中無法離座' };

    const prevSeat = player.seat;
    if (this.seats[prevSeat] === player.id) {
      this.seats[prevSeat] = null;
    }
    player.seat = null;
    player.isAway = false;
    this.recomputeGameStatus();

    return { ok: true };
  }

  /** 房長或全域管理者：將指定座位上的人（真人或電腦，含斷線保留座位者）請離座位 */
  public kickFromSeat(
    socketId: string,
    targetSeat: SeatKey,
    isAdminOverride = false,
  ):
    | {
        ok: true;
        kickedSocketId: string | null;
        hostNickname: string;
        seatLabel: string;
      }
    | { ok: false; error: string } {
    const requester = this.getPlayerBySocket(socketId);
    if (!requester) return { ok: false, error: '尚未加入大廳' };
    if (!isAdminOverride && requester.id !== this.hostId) {
      return { ok: false, error: '只有房長或管理者可以將人請離座位' };
    }
    if (this.gameStatus === 'playing') return { ok: false, error: '牌局進行中無法請離座位，請先返回大廳' };
    if (!SEAT_ORDER.includes(targetSeat)) return { ok: false, error: '無效的座位方位' };

    const occupantId = this.seats[targetSeat];
    if (!occupantId) return { ok: false, error: '該座位目前是空的' };
    if (occupantId === requester.id) return { ok: false, error: '請直接點擊自己的「離座／站起」' };

    const occupant = this.players.get(occupantId);
    if (!occupant) {
      this.seats[targetSeat] = null;
      this.recomputeGameStatus();
      return { ok: false, error: '找不到該座位上的玩家' };
    }

    this.seats[targetSeat] = null;
    const seatLabel = SEAT_LABELS[targetSeat];

    if (occupant.isBot) {
      this.players.delete(occupantId);
    } else if (!occupant.isConnected) {
      // 若是被請離的斷線保留座位玩家，直接清除寬限計時器並移除
      this.clearGraceTimer(occupantId);
      this.players.delete(occupantId);
    } else {
      occupant.seat = null;
    }

    this.recomputeGameStatus();

    return {
      ok: true,
      kickedSocketId: occupant.isBot ? null : occupant.socketId,
      hostNickname: isAdminOverride && requester.id !== this.hostId ? `管理者 ${requester.nickname}` : requester.nickname,
      seatLabel,
    };
  }

  /**
   * 牌局進行中「中途離桌」：
   * - 若桌上還有其他真人玩家，原座位改由中級代打電腦接手，離桌者退為觀戰者
   * - 若桌上已無任何真人玩家，結束牌局並返回大廳
   */
  public leaveTableMidGame(
    socketId: string,
  ):
    | { ok: true; endedGame: boolean; seat: SeatKey }
    | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '尚未加入大廳' };
    if (this.gameStatus !== 'playing') return { ok: false, error: '目前不在牌局中，請直接點離座' };
    if (!player.seat) return { ok: false, error: '您目前不在牌桌上' };

    const seat = player.seat;
    const otherHumanSeated = SEAT_ORDER.some((s) => {
      if (s === seat) return false;
      const sid = this.seats[s];
      if (!sid) return false;
      const p = this.players.get(sid);
      return Boolean(p && !p.isBot);
    });

    if (!otherHumanSeated) {
      // 桌上已無其他真人：直接站起並結束牌局返回大廳
      this.seats[seat] = null;
      player.seat = null;
      this.gameStatus = 'waiting';
      this.startedBy = undefined;
      this.startedAt = undefined;
      this.recomputeGameStatus();
      return { ok: true, endedGame: true, seat };
    }

    // 尚有其他真人在打：安排中級代打電腦接手原座位與手牌，原玩家轉為觀戰者
    const subBotId = `bot_${seat}_${crypto.randomUUID().slice(0, 8)}`;
    const { preset } = this.pickUnusedCharacter();
    const subBot: PlayerInfo = {
      id: subBotId,
      socketId: null,
      nickname: `代打_${preset.name}`.slice(0, 16),
      avatarColor: preset.color,
      avatarId: preset.id,
      seat,
      isConnected: true,
      isBot: true,
      botDifficulty: 'medium',
      inVoice: false,
      isMuted: true,
      isHostMuted: false,
      isSpeaking: false,
      hasMic: false,
      joinedAt: Date.now(),
    };

    player.seat = null;
    this.players.set(subBotId, subBot);
    this.seats[seat] = subBotId;

    return { ok: true, endedGame: false, seat };
  }

  /**
   * 玩家主動「退出房間」：
   * - 立即清除座位（牌局中若有其他真人則交由電腦代打，否則結束牌局）
   * - 立即移出玩家名單（不留斷線寬限幽靈），若為房長自動交接給下一位真人
   */
  public leaveRoom(
    socketId: string,
  ):
    | {
        ok: true;
        wasInVoice: boolean;
        endedGame: boolean;
        systemMessage: ChatMessage;
      }
    | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '尚未加入房間' };

    const sessionId = player.id;
    const wasInVoice = player.inVoice;
    const prevSeat = player.seat;
    const wasHost = this.hostId === sessionId;
    let endedGame = false;
    let takeoverNote = '';

    this.clearGraceTimer(sessionId);
    this.socketToSession.delete(socketId);

    if (prevSeat && this.seats[prevSeat] === sessionId) {
      if (this.gameStatus === 'playing') {
        const otherHumanSeated = SEAT_ORDER.some((s) => {
          if (s === prevSeat) return false;
          const sid = this.seats[s];
          if (!sid) return false;
          const p = this.players.get(sid);
          return Boolean(p && !p.isBot);
        });

        if (otherHumanSeated) {
          const subBotId = `bot_${prevSeat}_${crypto.randomUUID().slice(0, 8)}`;
          const { preset } = this.pickUnusedCharacter();
          const subBot: PlayerInfo = {
            id: subBotId,
            socketId: null,
            nickname: `代打_${preset.name}`.slice(0, 16),
            avatarColor: preset.color,
            avatarId: preset.id,
            seat: prevSeat,
            isConnected: true,
            isBot: true,
            botDifficulty: 'medium',
            inVoice: false,
            isMuted: true,
            isHostMuted: false,
            isSpeaking: false,
            hasMic: false,
            joinedAt: Date.now(),
          };
          this.players.set(subBotId, subBot);
          this.seats[prevSeat] = subBotId;
          takeoverNote = `，${SEAT_LABELS[prevSeat]}改由電腦代打`;
        } else {
          this.seats[prevSeat] = null;
          this.gameStatus = 'waiting';
          this.startedBy = undefined;
          this.startedAt = undefined;
          endedGame = true;
          takeoverNote = '，牌局已結束返回大廳';
        }
      } else {
        this.seats[prevSeat] = null;
      }
    }

    this.players.delete(sessionId);
    if (wasHost) {
      this.hostId = null;
    }
    this.ensureHost();
    this.recomputeGameStatus();

    const systemMessage = this.addSystemMessage(`${player.nickname} 離開了「${this.roomName}」`);
    return { ok: true, wasInVoice, endedGame, systemMessage };
  }

  /** 在指定空位加入指定難度的電腦玩家 */
  public addBot(
    socketId: string,
    targetSeat: SeatKey,
    difficulty: BotDifficulty,
  ): { ok: true; bot: PlayerInfo } | { ok: false; error: string } {
    const requester = this.getPlayerBySocket(socketId);
    if (!requester) return { ok: false, error: '請先輸入暱稱加入大廳' };
    if (!SEAT_ORDER.includes(targetSeat)) return { ok: false, error: '無效的座位方位' };
    if (!(['weak', 'medium', 'strong'] as const).includes(difficulty)) {
      return { ok: false, error: '無效的電腦難度' };
    }
    if (this.gameStatus === 'playing') return { ok: false, error: '牌局進行中無法增減電腦' };
    if (this.seats[targetSeat] !== null) {
      return { ok: false, error: `${SEAT_LABELS[targetSeat]} 已經有人入座了` };
    }

    const { preset, nickname: baseName } = this.pickUnusedCharacter();
    const botId = `bot_${targetSeat}_${crypto.randomUUID().slice(0, 8)}`;

    const bot: PlayerInfo = {
      id: botId,
      socketId: null,
      nickname: baseName,
      avatarColor: preset.color,
      avatarId: preset.id,
      seat: targetSeat,
      isConnected: true,
      isBot: true,
      botDifficulty: difficulty,
      inVoice: false,
      isMuted: true,
      isHostMuted: false,
      isSpeaking: false,
      hasMic: false,
      joinedAt: Date.now(),
    };

    this.players.set(botId, bot);
    this.seats[targetSeat] = botId;
    this.recomputeGameStatus();

    return { ok: true, bot };
  }

  /** 移除指定座位上的電腦玩家 */
  public removeBot(
    socketId: string,
    targetSeat: SeatKey,
  ): { ok: true } | { ok: false; error: string } {
    const requester = this.getPlayerBySocket(socketId);
    if (!requester) return { ok: false, error: '請先加入大廳' };
    if (this.gameStatus === 'playing') return { ok: false, error: '牌局進行中無法移除電腦' };

    const occupantId = this.seats[targetSeat];
    if (!occupantId) return { ok: false, error: '該座位目前是空的' };
    const occupant = this.players.get(occupantId);
    if (!occupant || !occupant.isBot) return { ok: false, error: '只能移除電腦玩家' };

    this.seats[targetSeat] = null;
    this.players.delete(occupantId);
    this.recomputeGameStatus();

    return { ok: true };
  }

  /** 一鍵用指定難度電腦補滿所有空位 */
  public fillBots(
    socketId: string,
    difficulty: BotDifficulty,
  ): { ok: true; addedCount: number } | { ok: false; error: string } {
    const requester = this.getPlayerBySocket(socketId);
    if (!requester) return { ok: false, error: '請先輸入暱稱加入大廳' };
    if (this.gameStatus === 'playing') return { ok: false, error: '牌局進行中無法補滿電腦' };
    if (!(['weak', 'medium', 'strong'] as const).includes(difficulty)) {
      return { ok: false, error: '無效的電腦難度' };
    }

    const emptySeats = SEAT_ORDER.filter((s) => this.seats[s] === null);
    if (emptySeats.length === 0) {
      return { ok: false, error: '座位已經坐滿 4 人了' };
    }

    const pickedIds = new Set<string>();
    const pickedNames = new Set<string>();
    let addedCount = 0;

    for (const seat of emptySeats) {
      const { preset, nickname: baseName } = this.pickUnusedCharacter(pickedIds, pickedNames);
      pickedIds.add(preset.id);
      pickedNames.add(baseName);
      const botId = `bot_${seat}_${crypto.randomUUID().slice(0, 8)}`;

      const bot: PlayerInfo = {
        id: botId,
        socketId: null,
        nickname: baseName,
        avatarColor: preset.color,
        avatarId: preset.id,
        seat,
        isConnected: true,
        isBot: true,
        botDifficulty: difficulty,
        inVoice: false,
        isMuted: true,
        isHostMuted: false,
        isSpeaking: false,
        hasMic: false,
        joinedAt: Date.now() + addedCount,
      };
      this.players.set(botId, bot);
      this.seats[seat] = botId;
      addedCount += 1;
    }

    this.recomputeGameStatus();
    return { ok: true, addedCount };
  }

  /** 取得指定座位上的電腦資訊（若為真人或空位回傳 null） */
  public getBotAtSeat(seat: SeatKey): PlayerInfo | null {
    const sid = this.seats[seat];
    if (!sid) return null;
    const p = this.players.get(sid);
    return p?.isBot ? p : null;
  }

  /** 取得指定座位是否由系統自動代打（原生電腦玩家，或真人開啟「暫離代打」） */
  public getAutoPlaySeat(seat: SeatKey): { player: PlayerInfo; difficulty: BotDifficulty } | null {
    const sid = this.seats[seat];
    if (!sid) return null;
    const p = this.players.get(sid);
    if (!p) return null;
    if (p.isBot) {
      return { player: p, difficulty: p.botDifficulty ?? 'medium' };
    }
    if (p.isAway) {
      return { player: p, difficulty: 'medium' };
    }
    return null;
  }

  /** 玩家切換「暫離（電腦代打）」模式 */
  public toggleAway(
    socketId: string,
    away?: boolean,
  ): { ok: true; isAway: boolean; seat: SeatKey; player: PlayerInfo } | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '尚未加入房間' };
    if (this.gameStatus !== 'playing') return { ok: false, error: '牌局進行中才可使用暫離代打' };
    if (!player.seat) return { ok: false, error: '僅在牌桌上的玩家可以使用暫離代打' };
    const next = typeof away === 'boolean' ? away : !Boolean(player.isAway);
    player.isAway = next;
    return { ok: true, isAway: next, seat: player.seat, player };
  }

  public startGame(socketId: string): { ok: true } | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '尚未加入大廳' };
    if (!player.seat) return { ok: false, error: '僅已入座的玩家可以開始遊戲' };

    const seatedCount = SEAT_ORDER.filter((key) => this.seats[key] !== null).length;
    if (seatedCount < 4) return { ok: false, error: '需坐滿 4 位玩家才能開始遊戲' };
    if (this.gameStatus === 'playing') return { ok: false, error: '遊戲已經開始' };

    // 取消任何等待中座位的逾時計時器並重設暫離狀態
    for (const key of SEAT_ORDER) {
      const sid = this.seats[key];
      if (sid) {
        this.clearGraceTimer(sid);
        const seated = this.players.get(sid);
        if (seated) seated.isAway = false;
      }
    }

    this.gameStatus = 'playing';
    this.startedBy = player.nickname;
    this.startedAt = Date.now();

    return { ok: true };
  }

  public returnToLobby(
    socketId: string,
    onGraceExpired: (systemMessage: ChatMessage) => void,
  ): { ok: true } | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '尚未加入大廳' };
    if (this.gameStatus !== 'playing') return { ok: false, error: '目前不在牌局狀態' };

    this.gameStatus = 'waiting';
    this.startedBy = undefined;
    this.startedAt = undefined;
    for (const p of this.players.values()) {
      p.isAway = false;
    }
    this.recomputeGameStatus();

    // 若返回大廳時仍有斷線中的真人玩家，啟動 20 秒寬限清理
    for (const p of this.players.values()) {
      if (!p.isBot && !p.isConnected) {
        this.scheduleGraceRemoval(p.id, p.seat ? LOBBY_SEATED_GRACE_MS : SPECTATOR_GRACE_MS, onGraceExpired);
      }
    }

    return { ok: true };
  }

  public addUserChatMessage(
    socketId: string,
    rawText: string,
  ): { ok: true; message: ChatMessage } | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '請先輸入暱稱加入大廳' };

    const text = rawText.trim().slice(0, 300);
    if (!text) return { ok: false, error: '訊息內容不能為空' };

    const message: ChatMessage = {
      id: crypto.randomUUID(),
      type: 'user',
      senderId: player.id,
      senderName: player.nickname,
      avatarColor: player.avatarColor,
      text,
      timestamp: Date.now(),
    };
    this.messages.push(message);
    if (this.messages.length > MAX_MESSAGES) {
      this.messages.shift();
    }
    return { ok: true, message };
  }

  /** 電腦發送牌桌聊天／垃圾話訊息 */
  public addBotChatMessage(bot: PlayerInfo, rawText: string): ChatMessage {
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      type: 'user',
      senderId: bot.id,
      senderName: bot.nickname,
      avatarColor: bot.avatarColor,
      text: rawText.trim().slice(0, 200),
      timestamp: Date.now(),
    };
    this.messages.push(message);
    if (this.messages.length > MAX_MESSAGES) {
      this.messages.shift();
    }
    return message;
  }

  public getSeatedBots(): PlayerInfo[] {
    return SEAT_ORDER.map((s) => this.getBotAtSeat(s)).filter((b): b is PlayerInfo => b !== null);
  }

  /** 房長或全域管理者：將「非牌桌上（旁觀聊天者）」的麥克風強制靜音或解除靜音 */
  public setSpectatorHostMute(
    requesterSocketId: string,
    targetPlayerId: string,
    muted: boolean,
    isAdminOverride = false,
  ):
    | {
        ok: true;
        targetSocketId: string | null;
        targetPlayerId: string;
        muted: boolean;
        hostNickname: string;
      }
    | { ok: false; error: string } {
    const requester = this.getPlayerBySocket(requesterSocketId);
    if (!requester) return { ok: false, error: '尚未加入房間' };
    if (!isAdminOverride && requester.id !== this.hostId) {
      return { ok: false, error: '只有房長或管理者可以管理非牌桌成員的麥克風' };
    }

    const target = this.players.get(targetPlayerId);
    if (!target || target.isBot || !target.isConnected) {
      return { ok: false, error: '找不到該名在線成員' };
    }
    if (target.id === requester.id) {
      return { ok: false, error: '無法對自己執行房長靜音' };
    }
    if (target.seat !== null) {
      return { ok: false, error: '只能靜音未在牌桌上的旁觀／聊天成員，無法靜音牌桌上的玩家' };
    }

    target.isHostMuted = muted;
    if (muted) {
      target.isMuted = true;
      target.isSpeaking = false;
    }

    return {
      ok: true,
      targetSocketId: target.socketId,
      targetPlayerId: target.id,
      muted,
      hostNickname: isAdminOverride && requester.id !== this.hostId ? `管理者 ${requester.nickname}` : requester.nickname,
    };
  }

  // ===== 全域管理者專屬：可跨房管理任何房間、座位、成員與牌局 =====

  public adminKickFromSeat(
    targetSeat: SeatKey,
  ):
    | { ok: true; kickedSocketId: string | null; seatLabel: string }
    | { ok: false; error: string } {
    if (!SEAT_ORDER.includes(targetSeat)) return { ok: false, error: '無效的座位方位' };
    if (this.gameStatus === 'playing') {
      return { ok: false, error: '該房正在牌局中，請先點「強制結束牌局」或「移出房間」' };
    }
    const occupantId = this.seats[targetSeat];
    if (!occupantId) return { ok: false, error: '該座位目前是空的' };

    const occupant = this.players.get(occupantId);
    this.seats[targetSeat] = null;
    const seatLabel = SEAT_LABELS[targetSeat];

    if (occupant) {
      if (occupant.isBot) {
        this.players.delete(occupantId);
      } else if (!occupant.isConnected) {
        this.clearGraceTimer(occupantId);
        this.players.delete(occupantId);
      } else {
        occupant.seat = null;
      }
    }

    this.recomputeGameStatus();
    return {
      ok: true,
      kickedSocketId: occupant && !occupant.isBot ? occupant.socketId : null,
      seatLabel,
    };
  }

  public adminKickPlayer(
    targetPlayerId: string,
  ):
    | {
        ok: true;
        targetSocketId: string | null;
        nickname: string;
        wasInVoice: boolean;
        endedGame: boolean;
        systemMessage: ChatMessage | null;
      }
    | { ok: false; error: string } {
    const player = this.players.get(targetPlayerId);
    if (!player) return { ok: false, error: '找不到該名成員' };

    const targetSocketId = player.socketId;
    const wasInVoice = player.inVoice;
    const prevSeat = player.seat;
    const wasHost = this.hostId === player.id;
    let endedGame = false;

    this.clearGraceTimer(player.id);
    if (targetSocketId) {
      this.socketToSession.delete(targetSocketId);
    }

    if (prevSeat && this.seats[prevSeat] === player.id) {
      if (this.gameStatus === 'playing') {
        const otherHumanSeated = SEAT_ORDER.some((s) => {
          if (s === prevSeat) return false;
          const sid = this.seats[s];
          if (!sid) return false;
          const p = this.players.get(sid);
          return Boolean(p && !p.isBot);
        });

        if (otherHumanSeated) {
          const subBotId = `bot_${prevSeat}_${crypto.randomUUID().slice(0, 8)}`;
          const { preset } = this.pickUnusedCharacter();
          const subBot: PlayerInfo = {
            id: subBotId,
            socketId: null,
            nickname: `代打_${preset.name}`.slice(0, 16),
            avatarColor: preset.color,
            avatarId: preset.id,
            seat: prevSeat,
            isConnected: true,
            isBot: true,
            botDifficulty: 'medium',
            inVoice: false,
            isMuted: true,
            isHostMuted: false,
            isSpeaking: false,
            hasMic: false,
            joinedAt: Date.now(),
          };
          this.players.set(subBotId, subBot);
          this.seats[prevSeat] = subBotId;
        } else {
          this.seats[prevSeat] = null;
          this.gameStatus = 'waiting';
          this.startedBy = undefined;
          this.startedAt = undefined;
          endedGame = true;
        }
      } else {
        this.seats[prevSeat] = null;
      }
    }

    this.players.delete(player.id);
    if (wasHost) {
      this.hostId = null;
    }
    this.ensureHost();
    this.recomputeGameStatus();

    const systemMessage = !player.isBot
      ? this.addSystemMessage(`${player.nickname} 已被管理者請出「${this.roomName}」`)
      : null;

    return {
      ok: true,
      targetSocketId,
      nickname: player.nickname,
      wasInVoice,
      endedGame,
      systemMessage,
    };
  }

  public adminSetMute(
    targetPlayerId: string,
    muted: boolean,
  ):
    | { ok: true; targetSocketId: string | null; targetPlayerId: string; muted: boolean }
    | { ok: false; error: string } {
    const target = this.players.get(targetPlayerId);
    if (!target || target.isBot || !target.isConnected) {
      return { ok: false, error: '找不到該名在線真人成員' };
    }
    target.isHostMuted = muted;
    if (muted) {
      target.isMuted = true;
      target.isSpeaking = false;
    }
    return {
      ok: true,
      targetSocketId: target.socketId,
      targetPlayerId: target.id,
      muted,
    };
  }

  public adminTransferHost(targetPlayerId: string): { ok: true; newHostName: string } | { ok: false; error: string } {
    const target = this.players.get(targetPlayerId);
    if (!target || target.isBot || !target.isConnected) {
      return { ok: false, error: '只能將房長指派給在線的真人玩家' };
    }
    this.hostId = target.id;
    return { ok: true, newHostName: target.nickname };
  }

  public adminSetStakes(presetId: StakesPresetId): { ok: true } | { ok: false; error: string } {
    if (this.gameStatus === 'playing') {
      return { ok: false, error: '牌局進行中無法修改底與台' };
    }
    const next = STAKES_PRESETS[presetId];
    if (!next) return { ok: false, error: '無效的底台設定' };
    this.stakes = next;
    return { ok: true };
  }

  public adminForceEndGame(
    onGraceExpired: (systemMessage: ChatMessage) => void,
  ): { ok: true } | { ok: false; error: string } {
    if (this.gameStatus !== 'playing') {
      return { ok: false, error: '此房間目前沒有進行中的牌局' };
    }
    this.gameStatus = 'waiting';
    this.startedBy = undefined;
    this.startedAt = undefined;
    this.recomputeGameStatus();

    for (const p of this.players.values()) {
      if (!p.isBot && !p.isConnected) {
        this.scheduleGraceRemoval(p.id, p.seat ? LOBBY_SEATED_GRACE_MS : SPECTATOR_GRACE_MS, onGraceExpired);
      }
    }
    return { ok: true };
  }

  /** 全域管理者：一鍵清空並重設整間房（結束牌局、清出所有人與電腦、重設底台與訊息） */
  public adminResetRoom(): { kickedSocketIds: string[] } {
    const kickedSocketIds: string[] = [];
    for (const p of this.players.values()) {
      this.clearGraceTimer(p.id);
      if (!p.isBot && p.socketId) {
        kickedSocketIds.push(p.socketId);
      }
    }
    this.players.clear();
    this.socketToSession.clear();
    this.seats = { east: null, south: null, west: null, north: null };
    this.hostId = null;
    this.gameStatus = 'waiting';
    this.stakes = STAKES_PRESETS['30_10'];
    this.startedBy = undefined;
    this.startedAt = undefined;
    this.messages = [];
    return { kickedSocketIds };
  }

  public getAdminDetail(): AdminRoomDetail {
    const snapshot = this.getSnapshot();
    const onlineCount = snapshot.players.filter((p) => !p.isBot && p.isConnected).length;
    const botCount = snapshot.players.filter((p) => p.isBot).length;
    const voiceCount = snapshot.players.filter((p) => p.inVoice && p.isConnected).length;
    return {
      roomId: this.roomId,
      roomName: this.roomName,
      subtitle: this.roomSubtitle,
      gameStatus: this.gameStatus,
      stakes: this.stakes,
      hostId: this.hostId,
      seats: snapshot.seats,
      spectators: snapshot.spectators,
      onlineCount,
      botCount,
      voiceCount,
    };
  }

  /** WebRTC Peer 仍以當前在線 socketId 建立連線 */
  public joinVoice(
    socketId: string,
    isMuted: boolean,
    hasMic: boolean,
  ): { ok: true; existingPeerSocketIds: string[]; forcedMuted: boolean } | { ok: false; error: string } {
    const player = this.getPlayerBySocket(socketId);
    if (!player) return { ok: false, error: '請先加入房間' };

    const existingPeerSocketIds = Array.from(this.players.values())
      .filter((p) => p.id !== player.id && p.inVoice && p.isConnected && p.socketId)
      .map((p) => p.socketId as string);

    const forcedMuted = Boolean(player.isHostMuted);
    player.inVoice = true;
    player.hasMic = hasMic;
    player.isMuted = forcedMuted ? true : hasMic ? isMuted : true;
    player.isSpeaking = false;

    return { ok: true, existingPeerSocketIds, forcedMuted };
  }

  public leaveVoice(socketId: string): boolean {
    const player = this.getPlayerBySocket(socketId);
    if (!player || !player.inVoice) return false;
    player.inVoice = false;
    player.isMuted = true;
    player.isSpeaking = false;
    return true;
  }

  public setVoiceMute(socketId: string, isMuted: boolean): boolean {
    const player = this.getPlayerBySocket(socketId);
    if (!player || !player.inVoice) return false;
    // 若被房長或管理者強制靜音，禁止自行解除靜音
    if (player.isHostMuted && !isMuted) {
      player.isMuted = true;
      player.isSpeaking = false;
      return true;
    }
    player.isMuted = player.hasMic ? isMuted : true;
    if (player.isMuted) {
      player.isSpeaking = false;
    }
    return true;
  }

  public setVoiceSpeaking(socketId: string, isSpeaking: boolean): { playerId: string; isSpeaking: boolean } | null {
    const player = this.getPlayerBySocket(socketId);
    if (!player || !player.inVoice) return null;
    const blocked = player.isMuted || Boolean(player.isHostMuted);
    const next = blocked ? false : Boolean(isSpeaking);
    if (player.isSpeaking === next) return null;
    player.isSpeaking = next;
    return { playerId: player.id, isSpeaking: next };
  }

  public getOnlineCount(): number {
    return Array.from(this.players.values()).filter((p) => !p.isBot && p.isConnected).length;
  }

  public getStakes(): StakesConfig {
    return this.stakes;
  }

  public setStakes(
    socketId: string,
    presetId: StakesPresetId,
  ): { ok: true } | { ok: false; error: string } {
    const requester = this.getPlayerBySocket(socketId);
    if (!requester) return { ok: false, error: '請先加入大廳' };
    if (this.gameStatus === 'playing') return { ok: false, error: '牌局進行中無法修改底與台' };
    const next = STAKES_PRESETS[presetId];
    if (!next) return { ok: false, error: '無效的底台設定' };

    this.stakes = next;
    return { ok: true };
  }

  /** 丟骰子抓位完成後，依點數排名將四位玩家重新分配至東／南／西／北座位 */
  public reassignSeatsByOrder(orderedPlayerIds: [string, string, string, string]): void {
    const newSeats: Record<SeatKey, string | null> = {
      east: orderedPlayerIds[0],
      south: orderedPlayerIds[1],
      west: orderedPlayerIds[2],
      north: orderedPlayerIds[3],
    };

    for (const seat of SEAT_ORDER) {
      const pid = newSeats[seat];
      if (!pid) continue;
      const p = this.players.get(pid);
      if (p) {
        p.seat = seat;
      }
    }
    this.seats = newSeats;
  }

  public getGameStatus(): GameStatus {
    return this.gameStatus;
  }

  public getSummary(): RoomSummary {
    const seatedPlayers: RoomSummary['seatedPlayers'] = [];
    let humanSeatedCount = 0;
    let botCount = 0;
    for (const seat of SEAT_ORDER) {
      const sid = this.seats[seat];
      if (!sid) continue;
      const p = this.players.get(sid);
      if (!p) continue;
      seatedPlayers.push({
        seat,
        nickname: p.nickname,
        avatarColor: p.avatarColor,
        avatarId: p.avatarId,
        isBot: p.isBot,
      });
      if (p.isBot) botCount += 1;
      else humanSeatedCount += 1;
    }

    const allPlayers = Array.from(this.players.values());
    const spectatorCount = allPlayers.filter((p) => p.seat === null && !p.isBot && p.isConnected).length;
    const onlineCount = allPlayers.filter((p) => !p.isBot && p.isConnected).length;
    const voiceCount = allPlayers.filter((p) => p.inVoice && p.isConnected).length;
    const host = this.hostId ? this.players.get(this.hostId) : null;

    return {
      id: this.roomId,
      name: this.roomName,
      subtitle: this.roomSubtitle,
      gameStatus: this.gameStatus,
      stakes: this.stakes,
      hostName: host?.nickname ?? null,
      seatedCount: seatedPlayers.length,
      humanSeatedCount,
      botCount,
      spectatorCount,
      onlineCount,
      voiceCount,
      seatedPlayers,
    };
  }

  public getSnapshot(): RoomSnapshot {
    const seats: Record<SeatKey, PlayerInfo | null> = {
      east: this.seats.east ? (this.players.get(this.seats.east) ?? null) : null,
      south: this.seats.south ? (this.players.get(this.seats.south) ?? null) : null,
      west: this.seats.west ? (this.players.get(this.seats.west) ?? null) : null,
      north: this.seats.north ? (this.players.get(this.seats.north) ?? null) : null,
    };

    const players = Array.from(this.players.values()).sort((a, b) => a.joinedAt - b.joinedAt);
    const spectators = players.filter((p) => p.seat === null && p.isConnected);

    return {
      roomId: this.roomId,
      roomName: this.roomName,
      hostId: this.hostId,
      seats,
      players,
      spectators,
      gameStatus: this.gameStatus,
      stakes: this.stakes,
      messages: [...this.messages],
      startedBy: this.startedBy,
      startedAt: this.startedAt,
    };
  }
}
