import crypto from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { BotChatter } from './mahjong/botChatter.js';
import { BotRunner } from './mahjong/botRunner.js';
import { MahjongEngine, type ClaimDecision } from './mahjong/engine.js';
import type { TileCode } from './mahjong/tiles.js';
import { RoomState } from './roomState.js';
import {
  ROOM_IDS,
  type ActionResult,
  type AdminRoomDetail,
  type BotDifficulty,
  type PlayerInfo,
  type RoomId,
  type RoomSummary,
  type SeatKey,
  type StakesPresetId,
} from './types.js';

/** 全域管理者密碼：可在 Render 環境變數設定 ADMIN_PASSWORD，未設定時預設為 admin1234 */
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || 'admin1234').trim();

interface RoomController {
  roomId: RoomId;
  room: RoomState;
  engine: MahjongEngine | null;
  lastChatterEventId: string | null;
  botRunner: BotRunner;
  botChatter: BotChatter;
}

export function registerSocketHandlers(io: Server, rooms: Map<RoomId, RoomState>): void {
  const controllers = new Map<RoomId, RoomController>();
  const socketToRoom = new Map<string, RoomId>();
  /** 已通過密碼驗證的管理者連線與 sessionId（支援重整自動恢復管理者權限） */
  const adminSockets = new Set<string>();
  const adminSessions = new Set<string>();
  const socketToSessionId = new Map<string, string>();

  const isAdminSocket = (socketId: string): boolean => {
    if (adminSockets.has(socketId)) return true;
    const sess = socketToSessionId.get(socketId);
    return Boolean(sess && adminSessions.has(sess));
  };

  const getLobbySummaries = (): RoomSummary[] => {
    return ROOM_IDS.map((id) => rooms.get(id)?.getSummary()).filter((s): s is RoomSummary => Boolean(s));
  };

  const getAdminDetails = (): AdminRoomDetail[] => {
    return ROOM_IDS.map((id) => rooms.get(id)?.getAdminDetail()).filter(
      (d): d is AdminRoomDetail => Boolean(d),
    );
  };

  const broadcastAdminState = () => {
    if (adminSockets.size === 0) return;
    const details = getAdminDetails();
    for (const sid of adminSockets) {
      io.to(sid).emit('admin:state', details);
    }
  };

  const broadcastLobbySummaries = () => {
    io.emit('lobby:rooms', getLobbySummaries());
    broadcastAdminState();
  };

  for (const [roomId, room] of rooms.entries()) {
    const ctrl: RoomController = {
      roomId,
      room,
      engine: null,
      lastChatterEventId: null,
      botRunner: null as unknown as BotRunner,
      botChatter: null as unknown as BotChatter,
    };

    ctrl.botRunner = new BotRunner(room, () => ctrl.engine);
    ctrl.botChatter = new BotChatter({
      getBots: () => room.getSeatedBots(),
      getBotAtSeat: (seat) => room.getBotAtSeat(seat),
      sendBotMessage: (bot, text) => {
        // 電腦垃圾話直接以短暫牌桌氣泡推送至牌桌畫面，不寫入右側聊天室紀錄
        io.to(roomId).emit('table:bot-chatter', {
          id: crypto.randomUUID(),
          senderId: bot.id,
          senderName: bot.nickname,
          avatarColor: bot.avatarColor,
          seat: bot.seat,
          text: text.trim().slice(0, 200),
          timestamp: Date.now(),
        });
      },
    });

    controllers.set(roomId, ctrl);
  }

  const getControllerBySocket = (socketId: string): RoomController | null => {
    const roomId = socketToRoom.get(socketId);
    if (!roomId) return null;
    return controllers.get(roomId) ?? null;
  };

  const broadcastRoomState = (ctrl: RoomController) => {
    io.to(ctrl.roomId).emit('room:state', ctrl.room.getSnapshot());
    broadcastLobbySummaries();
  };

  /** 防作弊分視角推送：每個連線只收到自己的手牌，其餘三家僅為牌背張數 */
  const emitGameStateToSocket = (ctrl: RoomController, socket: Socket) => {
    if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
      socket.emit('game:state', null);
      return;
    }
    const player = ctrl.room.getPlayerBySocket(socket.id);
    const viewerSeat = player?.seat ?? null;
    socket.emit('game:state', ctrl.engine.getClientState(viewerSeat));
  };

  const broadcastGameState = (ctrl: RoomController) => {
    const memberIds = io.sockets.adapter.rooms.get(ctrl.roomId);
    if (!memberIds) return;
    for (const sid of memberIds) {
      const sock = io.sockets.sockets.get(sid);
      if (sock) {
        emitGameStateToSocket(ctrl, sock);
      }
    }
  };

  const makeGraceExpiredHandler = (ctrl: RoomController) => {
    return (systemMessage: ReturnType<RoomState['addSystemMessage']>) => {
      broadcastRoomState(ctrl);
      io.to(ctrl.roomId).emit('chat:message', systemMessage);
    };
  };

  /** 離開目前所在房間（共用於退房、切換房間） */
  const leaveCurrentRoomInternal = (socket: Socket): ActionResult => {
    const ctrl = getControllerBySocket(socket.id);
    if (!ctrl) {
      return { ok: true };
    }

    const result = ctrl.room.leaveRoom(socket.id);
    socket.leave(ctrl.roomId);
    socketToRoom.delete(socket.id);

    if (!result.ok) {
      broadcastLobbySummaries();
      return { ok: true };
    }

    if (result.wasInVoice) {
      io.to(ctrl.roomId).emit('voice:peer-left', { peerId: socket.id });
    }
    if (result.endedGame) {
      if (ctrl.engine) {
        ctrl.engine.destroy();
        ctrl.engine = null;
      }
      ctrl.botRunner.clearAll();
      ctrl.botChatter.clearAll();
      ctrl.lastChatterEventId = null;
    }

    broadcastRoomState(ctrl);
    io.to(ctrl.roomId).emit('chat:message', result.systemMessage);
    broadcastGameState(ctrl);
    socket.emit('game:state', null);
    if (!result.endedGame) {
      ctrl.botRunner.scheduleIfNeeded();
    }
    return { ok: true };
  };

  io.on('connection', (socket: Socket) => {
    // 連線後立即推送雙房大廳即時摘要
    socket.emit('lobby:rooms', getLobbySummaries());

    socket.on('lobby:get-rooms', (callback?: (res: ActionResult<{ rooms: RoomSummary[] }>) => void) => {
      callback?.({ ok: true, data: { rooms: getLobbySummaries() } });
    });

    /** 頁面重新整理時嘗試以 sessionId 在兩間房中無縫恢復原房間、座位與手牌 */
    socket.on(
      'lobby:resume',
      (
        payload: { sessionId?: string },
        callback?: (res: ActionResult<{ player: PlayerInfo; roomId: RoomId }>) => void,
      ) => {
        if (!payload?.sessionId) {
          callback?.({ ok: false, error: '無效的 sessionId' });
          return;
        }
        socketToSessionId.set(socket.id, payload.sessionId);
        if (adminSessions.has(payload.sessionId)) {
          adminSockets.add(socket.id);
          socket.emit('admin:state', getAdminDetails());
        }

        for (const ctrl of controllers.values()) {
          const result = ctrl.room.resumeSession(socket.id, payload.sessionId);
          if (result.ok) {
            socket.join(ctrl.roomId);
            socketToRoom.set(socket.id, ctrl.roomId);
            broadcastRoomState(ctrl);
            if (result.systemMessage) {
              io.to(ctrl.roomId).emit('chat:message', result.systemMessage);
            }
            emitGameStateToSocket(ctrl, socket);
            callback?.({ ok: true, data: { player: result.player, roomId: ctrl.roomId } });
            return;
          }
        }

        callback?.({ ok: false, error: '找不到先前的房間對局階段' });
      },
    );

    const handleJoinRoom = (
      payload: { roomId?: RoomId; nickname?: string; sessionId?: string; avatarId?: string },
      callback?: (res: ActionResult<{ player: PlayerInfo; resumed: boolean; roomId: RoomId }>) => void,
    ) => {
      const targetRoomId: RoomId =
        payload?.roomId && controllers.has(payload.roomId) ? payload.roomId : ROOM_IDS[0];
      const ctrl = controllers.get(targetRoomId);
      if (!ctrl) {
        callback?.({ ok: false, error: '找不到指定的房間' });
        return;
      }

      // 若原本在另一間房，先乾淨離開原本的房間
      const currentRoomId = socketToRoom.get(socket.id);
      if (currentRoomId && currentRoomId !== targetRoomId) {
        leaveCurrentRoomInternal(socket);
      }

      const nickname = typeof payload?.nickname === 'string' ? payload.nickname : '';
      if (payload?.sessionId) {
        socketToSessionId.set(socket.id, payload.sessionId);
        if (adminSessions.has(payload.sessionId)) {
          adminSockets.add(socket.id);
        }
      }
      socket.join(targetRoomId);
      socketToRoom.set(socket.id, targetRoomId);

      const { player, resumed, systemMessage } = ctrl.room.joinOrReconnect(
        socket.id,
        nickname,
        payload?.sessionId,
        payload?.avatarId,
      );
      broadcastRoomState(ctrl);
      io.to(targetRoomId).emit('chat:message', systemMessage);
      emitGameStateToSocket(ctrl, socket);
      callback?.({ ok: true, data: { player, resumed, roomId: targetRoomId } });
    };

    socket.on('room:join', handleJoinRoom);
    // 向下相容舊事件名稱
    socket.on('lobby:join', handleJoinRoom);

    const handleLeaveRoom = (callback?: (res: ActionResult) => void) => {
      const res = leaveCurrentRoomInternal(socket);
      callback?.(res);
    };

    socket.on('room:leave', handleLeaveRoom);
    socket.on('lobby:leave', handleLeaveRoom);

    socket.on(
      'seat:sit',
      (payload: { seat: SeatKey }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const result = ctrl.room.sitDown(socket.id, payload?.seat);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    socket.on('seat:stand', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const result = ctrl.room.standUp(socket.id);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }
      broadcastRoomState(ctrl);
      callback?.({ ok: true });
    });

    socket.on(
      'seat:kick',
      (payload: { seat: SeatKey }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const result = ctrl.room.kickFromSeat(socket.id, payload?.seat, isAdminSocket(socket.id));
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        broadcastRoomState(ctrl);
        if (result.kickedSocketId) {
          io.to(result.kickedSocketId).emit('seat:kicked', {
            hostNickname: result.hostNickname,
            seatLabel: result.seatLabel,
          });
        }
        callback?.({ ok: true });
      },
    );

    // ===== 電腦玩家管理（加入 / 移除 / 一鍵補滿） =====
    socket.on(
      'bot:add',
      (payload: { seat: SeatKey; difficulty: BotDifficulty }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const result = ctrl.room.addBot(socket.id, payload?.seat, payload?.difficulty);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'bot:remove',
      (payload: { seat: SeatKey }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const result = ctrl.room.removeBot(socket.id, payload?.seat);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'bot:fill',
      (payload: { difficulty: BotDifficulty }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const result = ctrl.room.fillBots(socket.id, payload?.difficulty);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'lobby:set-stakes',
      (payload: { presetId: StakesPresetId }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const result = ctrl.room.setStakes(socket.id, payload?.presetId);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    // ===== 台灣 16 張麻將牌局控制與出牌／吃碰槓胡 =====
    socket.on('game:start', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const result = ctrl.room.startGame(socket.id);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }

      if (ctrl.engine) {
        ctrl.engine.destroy();
      }
      ctrl.botRunner.clearAll();
      ctrl.botChatter.clearAll();
      ctrl.lastChatterEventId = null;

      ctrl.engine = new MahjongEngine({
        onStateChange: () => {
          broadcastGameState(ctrl);
          ctrl.botRunner.scheduleIfNeeded();
          if (ctrl.engine) {
            const latestEvt = ctrl.engine.getClientState(null).lastEvent;
            if (latestEvt && latestEvt.id !== ctrl.lastChatterEventId) {
              ctrl.lastChatterEventId = latestEvt.id;
              ctrl.botChatter.onGameEvent(latestEvt);
            }
          }
        },
        onSystemMessage: () => {
          // 聊天室僅保留真人進出房間與聊天打字，不洗版發牌、抓位、吃碰槓胡、補花等牌局系統訊息
        },
        onSeatsReassigned: (orderedPlayerIds) => {
          ctrl.room.reassignSeatsByOrder(orderedPlayerIds);
          broadcastRoomState(ctrl);
        },
      });

      broadcastRoomState(ctrl);
      ctrl.engine.startMatchWithSeatDice(ctrl.room.getSnapshot().seats, ctrl.room.getStakes());
      callback?.({ ok: true });
    });

    socket.on('game:roll-seat-dice', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const player = ctrl.room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '僅桌上玩家可操作抓位' });
        return;
      }
      if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前不在抓位階段' });
        return;
      }
      const res = ctrl.engine.rollSeatDice(player.id);
      callback?.(res);
    });

    socket.on(
      'game:pick-seat-wind',
      (payload: { cardIndex?: number }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const player = ctrl.room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '僅桌上四位玩家可抓風牌' });
          return;
        }
        if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前不在抓位階段' });
          return;
        }
        if (typeof payload?.cardIndex !== 'number') {
          callback?.({ ok: false, error: '未指定欲抓取的風牌' });
          return;
        }
        const res = ctrl.engine.pickSeatWind(player.id, payload.cardIndex);
        callback?.(res);
      },
    );

    socket.on('game:next-round', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const player = ctrl.room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '僅桌上玩家可開啟下一局' });
        return;
      }
      if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前沒有進行中的牌局' });
        return;
      }
      if (ctrl.engine.isMatchComplete()) {
        ctrl.engine.startMatchWithSeatDice(ctrl.room.getSnapshot().seats, ctrl.room.getStakes());
      } else {
        const bankrupt = ctrl.engine.getBankruptSeats();
        if (bankrupt.length > 0) {
          callback?.({
            ok: false,
            error: '尚有玩家籌碼歸零（破產），需向牌友借錢或離桌後才能繼續下一局！',
          });
          return;
        }
        ctrl.engine.startNewRound(false);
      }
      callback?.({ ok: true });
    });

    // ===== 玩家暫離（交由電腦代打／取消代打） =====
    socket.on(
      'game:toggle-away',
      (payload: { away?: boolean } | undefined, callback?: (res: ActionResult<{ isAway: boolean }>) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const res = ctrl.room.toggleAway(socket.id, payload?.away);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        broadcastRoomState(ctrl);
        ctrl.botRunner.scheduleIfNeeded();
        callback?.({ ok: true, data: { isAway: res.isAway } });
      },
    );

    // ===== 破產向牌友借錢／同意借款 =====
    socket.on(
      'game:request-loan',
      (
        payload: { lenderSeat?: SeatKey; amount?: number },
        callback?: (res: ActionResult<{ autoApproved: boolean; amount: number }>) => void,
      ) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl || !ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前不在牌局結算階段' });
          return;
        }
        const borrower = ctrl.room.getPlayerBySocket(socket.id);
        if (!borrower || !borrower.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!payload?.lenderSeat) {
          callback?.({ ok: false, error: '請選擇要借款的對象' });
          return;
        }
        const lender = ctrl.room.getSnapshot().seats[payload.lenderSeat];
        if (!lender) {
          callback?.({ ok: false, error: '找不到指定的借款對象' });
          return;
        }
        const res = ctrl.engine.requestLoan(borrower.seat, borrower, payload.lenderSeat, lender, payload.amount);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        if (res.autoApproved) {
          io.to(ctrl.roomId).emit('admin:announcement', {
            text: `💰 ${lender.nickname} 義氣相挺，借給 ${borrower.nickname} $${res.amount.toLocaleString()} 繼續拚！`,
          });
        } else if (lender.socketId) {
          io.to(lender.socketId).emit('admin:announcement', {
            text: `💰 ${borrower.nickname} 籌碼歸零，請求向您借 $${res.amount.toLocaleString()}！`,
          });
        }
        callback?.({ ok: true, data: { autoApproved: res.autoApproved, amount: res.amount } });
      },
    );

    socket.on(
      'game:respond-loan',
      (
        payload: { requestId?: string; accept?: boolean },
        callback?: (res: ActionResult) => void,
      ) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl || !ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前不在牌局結算階段' });
          return;
        }
        const lender = ctrl.room.getPlayerBySocket(socket.id);
        if (!lender || !lender.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!payload?.requestId || typeof payload.accept !== 'boolean') {
          callback?.({ ok: false, error: '借款回應參數不完整' });
          return;
        }
        const res = ctrl.engine.respondLoan(lender.seat, payload.requestId, payload.accept);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        io.to(ctrl.roomId).emit('admin:announcement', {
          text: res.accepted
            ? `💰 ${res.request.lenderName} 爽快借給 ${res.request.borrowerName} $${res.request.amount.toLocaleString()}，繼續開打！`
            : `😅 ${res.request.lenderName} 婉拒了 ${res.request.borrowerName} 的借款請求`,
        });
        callback?.({ ok: true });
      },
    );

    // ===== 玩家牌桌即時互動 Emoji 表情 =====
    socket.on(
      'table:emoji',
      (
        payload: { emoji?: string; label?: string },
        callback?: (res: ActionResult) => void,
      ) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const player = ctrl.room.getPlayerBySocket(socket.id);
        if (!player) {
          callback?.({ ok: false, error: '找不到玩家資訊' });
          return;
        }
        const emoji = typeof payload?.emoji === 'string' ? payload.emoji.trim().slice(0, 8) : '';
        const label = typeof payload?.label === 'string' ? payload.label.trim().slice(0, 24) : '';
        if (!emoji) {
          callback?.({ ok: false, error: '無效的表情符號' });
          return;
        }
        io.to(ctrl.roomId).emit('table:emoji', {
          id: crypto.randomUUID(),
          senderId: player.id,
          senderName: player.nickname,
          seat: player.seat,
          emoji,
          label,
          timestamp: Date.now(),
        });
        callback?.({ ok: true });
      },
    );

    socket.on('game:leave-table', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const result = ctrl.room.leaveTableMidGame(socket.id);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }

      if (result.endedGame) {
        if (ctrl.engine) {
          ctrl.engine.destroy();
          ctrl.engine = null;
        }
        ctrl.botRunner.clearAll();
        ctrl.botChatter.clearAll();
        ctrl.lastChatterEventId = null;
      } else if (ctrl.engine) {
        // 若破產者選擇離桌由電腦替補，幫代打電腦補回起始底金以利其餘牌友繼續下一局
        ctrl.engine.refillSeatChipsForBotTakeover(result.seat);
      }

      broadcastRoomState(ctrl);
      broadcastGameState(ctrl);
      if (!result.endedGame) {
        ctrl.botRunner.scheduleIfNeeded();
      }
      callback?.({ ok: true });
    });

    socket.on('game:return-lobby', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const result = ctrl.room.returnToLobby(socket.id, makeGraceExpiredHandler(ctrl));
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }
      if (ctrl.engine) {
        ctrl.engine.destroy();
        ctrl.engine = null;
      }
      ctrl.botRunner.clearAll();
      ctrl.botChatter.clearAll();
      ctrl.lastChatterEventId = null;
      broadcastRoomState(ctrl);
      broadcastGameState(ctrl);
      callback?.({ ok: true });
    });

    socket.on('game:replace-flower', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const player = ctrl.room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '您目前不在牌桌上' });
        return;
      }
      if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前沒有進行中的牌局' });
        return;
      }
      const res = ctrl.engine.replaceFlower(player.seat);
      callback?.(res);
    });

    socket.on(
      'game:discard',
      (payload: { tileUid?: string }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const player = ctrl.room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        if (!payload?.tileUid) {
          callback?.({ ok: false, error: '未指定欲打出的牌' });
          return;
        }
        const res = ctrl.engine.discardTile(player.seat, payload.tileUid);
        callback?.(res);
      },
    );

    socket.on(
      'game:claim',
      (payload: ClaimDecision, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const player = ctrl.room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        const res = ctrl.engine.submitClaim(player.seat, payload);
        callback?.(res);
      },
    );

    socket.on(
      'game:declare-ting',
      (payload: { tileUid?: string }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const player = ctrl.room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        if (!payload?.tileUid) {
          callback?.({ ok: false, error: '請指定要打出的聽牌張' });
          return;
        }
        const res = ctrl.engine.declareTing(player.seat, payload.tileUid);
        callback?.(res);
      },
    );

    socket.on('game:zimo', (callback?: (res: ActionResult) => void) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) {
        callback?.({ ok: false, error: '請先進入房間' });
        return;
      }
      const player = ctrl.room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '您目前不在牌桌上' });
        return;
      }
      if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前沒有進行中的牌局' });
        return;
      }
      const res = ctrl.engine.declareZimo(player.seat);
      callback?.(res);
    });

    socket.on(
      'game:self-kong',
      (payload: { type: 'angang' | 'jiagang'; code: TileCode }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        const player = ctrl.room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!ctrl.engine || ctrl.room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        const res = ctrl.engine.declareSelfKong(player.seat, payload?.type, payload?.code);
        callback?.(res);
      },
    );

    // ===== 文字聊天室（限定同房間廣播） =====
    socket.on(
      'chat:send',
      (payload: { text?: string }, callback?: (res: ActionResult) => void) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間才能聊天' });
          return;
        }
        const text = typeof payload?.text === 'string' ? payload.text : '';
        const result = ctrl.room.addUserChatMessage(socket.id, text);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.to(ctrl.roomId).emit('chat:message', result.message);
        ctrl.botChatter.onHumanChat(result.message.text);
        callback?.({ ok: true });
      },
    );

    // ===== 房長專屬：靜音／解除靜音「非牌桌成員（旁觀者）」麥克風 =====
    socket.on(
      'voice:host-mute',
      (
        payload: { targetPlayerId?: string; muted?: boolean },
        callback?: (res: ActionResult) => void,
      ) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間' });
          return;
        }
        if (!payload?.targetPlayerId || typeof payload.muted !== 'boolean') {
          callback?.({ ok: false, error: '缺少目標玩家或靜音狀態' });
          return;
        }

        const result = ctrl.room.setSpectatorHostMute(
          socket.id,
          payload.targetPlayerId,
          payload.muted,
          isAdminSocket(socket.id),
        );
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }

        broadcastRoomState(ctrl);
        if (result.muted) {
          io.to(ctrl.roomId).emit('voice:speaking-update', {
            playerId: result.targetPlayerId,
            isSpeaking: false,
          });
        }
        if (result.targetSocketId) {
          io.to(result.targetSocketId).emit('voice:host-muted', {
            muted: result.muted,
            hostNickname: result.hostNickname,
          });
        }
        callback?.({ ok: true });
      },
    );

    // ===== WebRTC 語音狀態與信令轉發（嚴格限制於同房間內） =====
    socket.on(
      'voice:join',
      (
        payload: { isMuted?: boolean; hasMic?: boolean },
        callback?: (res: ActionResult<{ peers: string[]; forcedMuted?: boolean }>) => void,
      ) => {
        const ctrl = getControllerBySocket(socket.id);
        if (!ctrl) {
          callback?.({ ok: false, error: '請先進入房間再開啟語音' });
          return;
        }
        const isMuted = Boolean(payload?.isMuted);
        const hasMic = Boolean(payload?.hasMic);
        const result = ctrl.room.joinVoice(socket.id, isMuted, hasMic);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({
          ok: true,
          data: { peers: result.existingPeerSocketIds, forcedMuted: result.forcedMuted },
        });
      },
    );

    socket.on('voice:leave', () => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) return;
      const changed = ctrl.room.leaveVoice(socket.id);
      if (changed) {
        socket.to(ctrl.roomId).emit('voice:peer-left', { peerId: socket.id });
        broadcastRoomState(ctrl);
      }
    });

    socket.on('voice:mute', (payload: { isMuted?: boolean }) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) return;
      const changed = ctrl.room.setVoiceMute(socket.id, Boolean(payload?.isMuted));
      if (changed) {
        broadcastRoomState(ctrl);
      }
    });

    socket.on('voice:speaking', (payload: { isSpeaking?: boolean }) => {
      const ctrl = getControllerBySocket(socket.id);
      if (!ctrl) return;
      const updated = ctrl.room.setVoiceSpeaking(socket.id, Boolean(payload?.isSpeaking));
      if (updated) {
        io.to(ctrl.roomId).emit('voice:speaking-update', updated);
      }
    });

    const isSameRoom = (targetSocketId: string): boolean => {
      const myRoom = socketToRoom.get(socket.id);
      const targetRoom = socketToRoom.get(targetSocketId);
      return Boolean(myRoom && targetRoom && myRoom === targetRoom);
    };

    socket.on('webrtc:offer', (payload: { targetId: string; sdp: unknown }) => {
      if (!payload?.targetId || !payload?.sdp) return;
      if (!isSameRoom(payload.targetId)) return;
      io.to(payload.targetId).emit('webrtc:offer', {
        fromId: socket.id,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:answer', (payload: { targetId: string; sdp: unknown }) => {
      if (!payload?.targetId || !payload?.sdp) return;
      if (!isSameRoom(payload.targetId)) return;
      io.to(payload.targetId).emit('webrtc:answer', {
        fromId: socket.id,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:ice-candidate', (payload: { targetId: string; candidate: unknown }) => {
      if (!payload?.targetId || !payload?.candidate) return;
      if (!isSameRoom(payload.targetId)) return;
      io.to(payload.targetId).emit('webrtc:ice-candidate', {
        fromId: socket.id,
        candidate: payload.candidate,
      });
    });

    // ===== 全域管理者認證與跨所有房間控制 =====
    socket.on(
      'admin:login',
      (
        payload: { password?: string; sessionId?: string },
        callback?: (res: ActionResult<{ rooms: AdminRoomDetail[] }>) => void,
      ) => {
        const input = typeof payload?.password === 'string' ? payload.password.trim() : '';
        if (!input || input !== ADMIN_PASSWORD) {
          callback?.({ ok: false, error: '管理者密碼錯誤' });
          return;
        }
        adminSockets.add(socket.id);
        if (payload?.sessionId) {
          socketToSessionId.set(socket.id, payload.sessionId);
          adminSessions.add(payload.sessionId);
        }
        const details = getAdminDetails();
        socket.emit('admin:state', details);
        callback?.({ ok: true, data: { rooms: details } });
      },
    );

    socket.on(
      'admin:resume',
      (
        payload: { sessionId?: string },
        callback?: (res: ActionResult<{ isAdmin: boolean; rooms?: AdminRoomDetail[] }>) => void,
      ) => {
        const sid = payload?.sessionId;
        if (sid && adminSessions.has(sid)) {
          socketToSessionId.set(socket.id, sid);
          adminSockets.add(socket.id);
          const details = getAdminDetails();
          socket.emit('admin:state', details);
          callback?.({ ok: true, data: { isAdmin: true, rooms: details } });
          return;
        }
        callback?.({ ok: true, data: { isAdmin: false } });
      },
    );

    socket.on('admin:logout', (callback?: (res: ActionResult) => void) => {
      adminSockets.delete(socket.id);
      const sess = socketToSessionId.get(socket.id);
      if (sess) adminSessions.delete(sess);
      callback?.({ ok: true });
    });

    socket.on('admin:get-state', (callback?: (res: ActionResult<{ rooms: AdminRoomDetail[] }>) => void) => {
      if (!isAdminSocket(socket.id)) {
        callback?.({ ok: false, error: '需要管理者權限' });
        return;
      }
      callback?.({ ok: true, data: { rooms: getAdminDetails() } });
    });

    socket.on(
      'admin:kick-seat',
      (payload: { roomId?: RoomId; seat?: SeatKey }, callback?: (res: ActionResult) => void) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const ctrl = payload?.roomId ? controllers.get(payload.roomId) : null;
        if (!ctrl || !payload?.seat) {
          callback?.({ ok: false, error: '無效的房間或座位' });
          return;
        }
        const res = ctrl.room.adminKickFromSeat(payload.seat);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        broadcastRoomState(ctrl);
        if (res.kickedSocketId) {
          io.to(res.kickedSocketId).emit('seat:kicked', {
            hostNickname: '全域管理者',
            seatLabel: res.seatLabel,
          });
        }
        callback?.({ ok: true });
      },
    );

    socket.on(
      'admin:kick-player',
      (payload: { roomId?: RoomId; targetPlayerId?: string }, callback?: (res: ActionResult) => void) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const ctrl = payload?.roomId ? controllers.get(payload.roomId) : null;
        if (!ctrl || !payload?.targetPlayerId) {
          callback?.({ ok: false, error: '無效的房間或成員' });
          return;
        }
        const res = ctrl.room.adminKickPlayer(payload.targetPlayerId);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }

        if (res.targetSocketId) {
          const targetSock = io.sockets.sockets.get(res.targetSocketId);
          if (targetSock) {
            targetSock.leave(ctrl.roomId);
            socketToRoom.delete(targetSock.id);
            targetSock.emit('game:state', null);
            targetSock.emit('admin:kicked-room', {
              roomName: ctrl.room.roomName,
              reason: `您已被全域管理者請出「${ctrl.room.roomName}」`,
            });
          }
          if (res.wasInVoice) {
            io.to(ctrl.roomId).emit('voice:peer-left', { peerId: res.targetSocketId });
          }
        }

        if (res.endedGame) {
          if (ctrl.engine) {
            ctrl.engine.destroy();
            ctrl.engine = null;
          }
          ctrl.botRunner.clearAll();
          ctrl.botChatter.clearAll();
          ctrl.lastChatterEventId = null;
        }

        broadcastRoomState(ctrl);
        if (res.systemMessage) {
          io.to(ctrl.roomId).emit('chat:message', res.systemMessage);
        }
        broadcastGameState(ctrl);
        if (!res.endedGame) {
          ctrl.botRunner.scheduleIfNeeded();
        }
        callback?.({ ok: true });
      },
    );

    socket.on(
      'admin:mute-player',
      (
        payload: { roomId?: RoomId; targetPlayerId?: string; muted?: boolean },
        callback?: (res: ActionResult) => void,
      ) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const ctrl = payload?.roomId ? controllers.get(payload.roomId) : null;
        if (!ctrl || !payload?.targetPlayerId || typeof payload.muted !== 'boolean') {
          callback?.({ ok: false, error: '無效的房間、成員或靜音參數' });
          return;
        }
        const res = ctrl.room.adminSetMute(payload.targetPlayerId, payload.muted);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        broadcastRoomState(ctrl);
        if (res.muted) {
          io.to(ctrl.roomId).emit('voice:speaking-update', {
            playerId: res.targetPlayerId,
            isSpeaking: false,
          });
        }
        if (res.targetSocketId) {
          io.to(res.targetSocketId).emit('voice:host-muted', {
            muted: res.muted,
            hostNickname: '全域管理者',
          });
        }
        callback?.({ ok: true });
      },
    );

    socket.on(
      'admin:transfer-host',
      (payload: { roomId?: RoomId; targetPlayerId?: string }, callback?: (res: ActionResult) => void) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const ctrl = payload?.roomId ? controllers.get(payload.roomId) : null;
        if (!ctrl || !payload?.targetPlayerId) {
          callback?.({ ok: false, error: '無效的房間或目標玩家' });
          return;
        }
        const res = ctrl.room.adminTransferHost(payload.targetPlayerId);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'admin:set-stakes',
      (payload: { roomId?: RoomId; presetId?: StakesPresetId }, callback?: (res: ActionResult) => void) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const ctrl = payload?.roomId ? controllers.get(payload.roomId) : null;
        if (!ctrl || !payload?.presetId) {
          callback?.({ ok: false, error: '無效的房間或底台設定' });
          return;
        }
        const res = ctrl.room.adminSetStakes(payload.presetId);
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'admin:end-game',
      (payload: { roomId?: RoomId }, callback?: (res: ActionResult) => void) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const ctrl = payload?.roomId ? controllers.get(payload.roomId) : null;
        if (!ctrl) {
          callback?.({ ok: false, error: '無效的房間' });
          return;
        }
        const res = ctrl.room.adminForceEndGame(makeGraceExpiredHandler(ctrl));
        if (!res.ok) {
          callback?.({ ok: false, error: res.error });
          return;
        }
        if (ctrl.engine) {
          ctrl.engine.destroy();
          ctrl.engine = null;
        }
        ctrl.botRunner.clearAll();
        ctrl.botChatter.clearAll();
        ctrl.lastChatterEventId = null;
        broadcastRoomState(ctrl);
        broadcastGameState(ctrl);
        io.to(ctrl.roomId).emit('admin:announcement', {
          text: `全域管理者已結束「${ctrl.room.roomName}」目前牌局並返回桌邊`,
        });
        callback?.({ ok: true });
      },
    );

    socket.on(
      'admin:reset-room',
      (payload: { roomId?: RoomId }, callback?: (res: ActionResult) => void) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const ctrl = payload?.roomId ? controllers.get(payload.roomId) : null;
        if (!ctrl) {
          callback?.({ ok: false, error: '無效的房間' });
          return;
        }
        if (ctrl.engine) {
          ctrl.engine.destroy();
          ctrl.engine = null;
        }
        ctrl.botRunner.clearAll();
        ctrl.botChatter.clearAll();
        ctrl.lastChatterEventId = null;

        const { kickedSocketIds } = ctrl.room.adminResetRoom();
        for (const sid of kickedSocketIds) {
          const s = io.sockets.sockets.get(sid);
          if (s) {
            s.leave(ctrl.roomId);
            socketToRoom.delete(s.id);
            s.emit('game:state', null);
            s.emit('admin:kicked-room', {
              roomName: ctrl.room.roomName,
              reason: `全域管理者已重設並清空「${ctrl.room.roomName}」，請重新選擇房間`,
            });
          }
        }
        broadcastRoomState(ctrl);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'admin:broadcast',
      (
        payload: { target?: 'all' | RoomId; text?: string },
        callback?: (res: ActionResult) => void,
      ) => {
        if (!isAdminSocket(socket.id)) {
          callback?.({ ok: false, error: '需要管理者權限' });
          return;
        }
        const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 200) : '';
        if (!text) {
          callback?.({ ok: false, error: '公告內容不能為空' });
          return;
        }
        const target = payload?.target ?? 'all';
        const targetRooms =
          target === 'all'
            ? Array.from(controllers.values())
            : controllers.get(target)
              ? [controllers.get(target)!]
              : [];

        const formatted = `📢【管理者公告】${text}`;
        for (const ctrl of targetRooms) {
          const msg = ctrl.room.addSystemMessage(formatted);
          io.to(ctrl.roomId).emit('chat:message', msg);
          io.to(ctrl.roomId).emit('admin:announcement', { text: formatted });
        }
        if (target === 'all') {
          io.emit('admin:announcement', { text: formatted });
        }
        callback?.({ ok: true });
      },
    );

    socket.on('disconnect', () => {
      adminSockets.delete(socket.id);
      socketToSessionId.delete(socket.id);
      const ctrl = getControllerBySocket(socket.id);
      socketToRoom.delete(socket.id);
      if (!ctrl) return;

      const disconnected = ctrl.room.handleDisconnect(socket.id, makeGraceExpiredHandler(ctrl));
      if (!disconnected) return;

      if (disconnected.wasInVoice) {
        io.to(ctrl.roomId).emit('voice:peer-left', { peerId: socket.id });
      }
      broadcastRoomState(ctrl);
      if (disconnected.systemMessage) {
        io.to(ctrl.roomId).emit('chat:message', disconnected.systemMessage);
      }
    });
  });
}
