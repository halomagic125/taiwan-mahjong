import type { Server, Socket } from 'socket.io';
import { BotChatter } from './mahjong/botChatter.js';
import { BotRunner } from './mahjong/botRunner.js';
import { MahjongEngine, type ClaimDecision } from './mahjong/engine.js';
import type { TileCode } from './mahjong/tiles.js';
import { RoomState } from './roomState.js';
import type { ActionResult, BotDifficulty, PlayerInfo, SeatKey, StakesPresetId } from './types.js';

export function registerSocketHandlers(io: Server, room: RoomState): void {
  let engine: MahjongEngine | null = null;
  let lastChatterEventId: string | null = null;
  const botRunner = new BotRunner(room, () => engine);
  const botChatter = new BotChatter({
    getBots: () => room.getSeatedBots(),
    getBotAtSeat: (seat) => room.getBotAtSeat(seat),
    sendBotMessage: (bot, text) => {
      const msg = room.addBotChatMessage(bot, text);
      io.emit('chat:message', msg);
    },
  });

  /** 防作弊分視角推送：每個連線只收到自己的手牌，其餘三家僅為牌背張數 */
  const emitGameStateToSocket = (socket: Socket) => {
    if (!engine || room.getGameStatus() !== 'playing') {
      socket.emit('game:state', null);
      return;
    }
    const player = room.getPlayerBySocket(socket.id);
    const viewerSeat = player?.seat ?? null;
    socket.emit('game:state', engine.getClientState(viewerSeat));
  };

  const broadcastGameState = () => {
    for (const socket of io.sockets.sockets.values()) {
      emitGameStateToSocket(socket);
    }
  };

  const handleGraceExpired = (systemMessage: ReturnType<RoomState['addSystemMessage']>) => {
    io.emit('room:state', room.getSnapshot());
    io.emit('chat:message', systemMessage);
  };

  io.on('connection', (socket: Socket) => {
    // 連線後先推送大廳桌況預覽
    socket.emit('room:state', room.getSnapshot());

    /** 頁面重新整理時嘗試以 sessionId 無縫恢復原座位與手牌 */
    socket.on(
      'lobby:resume',
      (payload: { sessionId?: string }, callback?: (res: ActionResult<{ player: PlayerInfo }>) => void) => {
        if (!payload?.sessionId) {
          callback?.({ ok: false, error: '無效的 sessionId' });
          return;
        }
        const result = room.resumeSession(socket.id, payload.sessionId);
        if (!result.ok) {
          callback?.({ ok: false, error: '找不到先前的對局階段' });
          return;
        }

        io.emit('room:state', room.getSnapshot());
        if (result.systemMessage) {
          io.emit('chat:message', result.systemMessage);
        }
        emitGameStateToSocket(socket);
        callback?.({ ok: true, data: { player: result.player } });
      },
    );

    socket.on(
      'lobby:join',
      (
        payload: { nickname?: string; sessionId?: string },
        callback?: (res: ActionResult<{ player: PlayerInfo; resumed: boolean }>) => void,
      ) => {
        const nickname = typeof payload?.nickname === 'string' ? payload.nickname : '';
        const { player, resumed, systemMessage } = room.joinOrReconnect(socket.id, nickname, payload?.sessionId);
        io.emit('room:state', room.getSnapshot());
        io.emit('chat:message', systemMessage);
        emitGameStateToSocket(socket);
        callback?.({ ok: true, data: { player, resumed } });
      },
    );

    socket.on(
      'seat:sit',
      (payload: { seat: SeatKey }, callback?: (res: ActionResult) => void) => {
        const result = room.sitDown(socket.id, payload?.seat);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('room:state', room.getSnapshot());
        io.emit('chat:message', result.systemMessage);
        callback?.({ ok: true });
      },
    );

    socket.on('seat:stand', (callback?: (res: ActionResult) => void) => {
      const result = room.standUp(socket.id);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }
      io.emit('room:state', room.getSnapshot());
      io.emit('chat:message', result.systemMessage);
      callback?.({ ok: true });
    });

    socket.on(
      'seat:kick',
      (payload: { seat: SeatKey }, callback?: (res: ActionResult) => void) => {
        const result = room.kickFromSeat(socket.id, payload?.seat);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('room:state', room.getSnapshot());
        io.emit('chat:message', result.systemMessage);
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
        const result = room.addBot(socket.id, payload?.seat, payload?.difficulty);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('room:state', room.getSnapshot());
        io.emit('chat:message', result.systemMessage);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'bot:remove',
      (payload: { seat: SeatKey }, callback?: (res: ActionResult) => void) => {
        const result = room.removeBot(socket.id, payload?.seat);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('room:state', room.getSnapshot());
        io.emit('chat:message', result.systemMessage);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'bot:fill',
      (payload: { difficulty: BotDifficulty }, callback?: (res: ActionResult) => void) => {
        const result = room.fillBots(socket.id, payload?.difficulty);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('room:state', room.getSnapshot());
        io.emit('chat:message', result.systemMessage);
        callback?.({ ok: true });
      },
    );

    socket.on(
      'lobby:set-stakes',
      (payload: { presetId: StakesPresetId }, callback?: (res: ActionResult) => void) => {
        const result = room.setStakes(socket.id, payload?.presetId);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('room:state', room.getSnapshot());
        io.emit('chat:message', result.systemMessage);
        callback?.({ ok: true });
      },
    );

    // ===== 台灣 16 張麻將牌局控制與出牌／吃碰槓胡 =====
    socket.on('game:start', (callback?: (res: ActionResult) => void) => {
      const result = room.startGame(socket.id);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }

      if (engine) {
        engine.destroy();
      }
      botRunner.clearAll();
      botChatter.clearAll();
      lastChatterEventId = null;
      engine = new MahjongEngine({
        onStateChange: () => {
          broadcastGameState();
          botRunner.scheduleIfNeeded();
          if (engine) {
            const latestEvt = engine.getClientState(null).lastEvent;
            if (latestEvt && latestEvt.id !== lastChatterEventId) {
              lastChatterEventId = latestEvt.id;
              botChatter.onGameEvent(latestEvt);
            }
          }
        },
        onSystemMessage: (text) => {
          const msg = room.addSystemMessage(text);
          io.emit('chat:message', msg);
        },
        onSeatsReassigned: (orderedPlayerIds) => {
          room.reassignSeatsByOrder(orderedPlayerIds);
          io.emit('room:state', room.getSnapshot());
        },
      });

      io.emit('room:state', room.getSnapshot());
      io.emit('chat:message', result.systemMessage);
      engine.startMatchWithSeatDice(room.getSnapshot().seats, room.getStakes());
      callback?.({ ok: true });
    });

    socket.on('game:roll-seat-dice', (callback?: (res: ActionResult) => void) => {
      const player = room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '僅桌上玩家可操作抓位' });
        return;
      }
      if (!engine || room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前不在抓位階段' });
        return;
      }
      const res = engine.rollSeatDice(player.id);
      callback?.(res);
    });

    socket.on(
      'game:pick-seat-wind',
      (payload: { cardIndex?: number }, callback?: (res: ActionResult) => void) => {
        const player = room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '僅桌上四位玩家可抓風牌' });
          return;
        }
        if (!engine || room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前不在抓位階段' });
          return;
        }
        if (typeof payload?.cardIndex !== 'number') {
          callback?.({ ok: false, error: '未指定欲抓取的風牌' });
          return;
        }
        const res = engine.pickSeatWind(player.id, payload.cardIndex);
        callback?.(res);
      },
    );

    socket.on('game:next-round', (callback?: (res: ActionResult) => void) => {
      const player = room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '僅桌上玩家可開啟下一局' });
        return;
      }
      if (!engine || room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前沒有進行中的牌局' });
        return;
      }
      if (engine.isMatchComplete()) {
        // 一將四圈已打完：重新 5000 底金並丟骰子抓位開新將
        engine.startMatchWithSeatDice(room.getSnapshot().seats, room.getStakes());
      } else {
        engine.startNewRound(false);
      }
      callback?.({ ok: true });
    });

    socket.on('game:leave-table', (callback?: (res: ActionResult) => void) => {
      const result = room.leaveTableMidGame(socket.id);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }

      if (result.endedGame) {
        if (engine) {
          engine.destroy();
          engine = null;
        }
        botRunner.clearAll();
        botChatter.clearAll();
        lastChatterEventId = null;
      }

      io.emit('room:state', room.getSnapshot());
      io.emit('chat:message', result.systemMessage);
      broadcastGameState();
      if (!result.endedGame) {
        botRunner.scheduleIfNeeded();
      }
      callback?.({ ok: true });
    });

    socket.on('lobby:leave', (callback?: (res: ActionResult) => void) => {
      const result = room.leaveRoom(socket.id);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }

      if (result.wasInVoice) {
        socket.broadcast.emit('voice:peer-left', { peerId: socket.id });
      }
      if (result.endedGame) {
        if (engine) {
          engine.destroy();
          engine = null;
        }
        botRunner.clearAll();
        botChatter.clearAll();
        lastChatterEventId = null;
      }

      io.emit('room:state', room.getSnapshot());
      io.emit('chat:message', result.systemMessage);
      broadcastGameState();
      if (!result.endedGame) {
        botRunner.scheduleIfNeeded();
      }
      callback?.({ ok: true });
    });

    socket.on('game:return-lobby', (callback?: (res: ActionResult) => void) => {
      const result = room.returnToLobby(socket.id, handleGraceExpired);
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }
      if (engine) {
        engine.destroy();
        engine = null;
      }
      botRunner.clearAll();
      botChatter.clearAll();
      lastChatterEventId = null;
      io.emit('room:state', room.getSnapshot());
      io.emit('chat:message', result.systemMessage);
      broadcastGameState();
      callback?.({ ok: true });
    });

    socket.on('game:replace-flower', (callback?: (res: ActionResult) => void) => {
      const player = room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '您目前不在牌桌上' });
        return;
      }
      if (!engine || room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前沒有進行中的牌局' });
        return;
      }
      const res = engine.replaceFlower(player.seat);
      callback?.(res);
    });

    socket.on(
      'game:discard',
      (payload: { tileUid?: string }, callback?: (res: ActionResult) => void) => {
        const player = room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!engine || room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        if (!payload?.tileUid) {
          callback?.({ ok: false, error: '未指定欲打出的牌' });
          return;
        }
        const res = engine.discardTile(player.seat, payload.tileUid);
        callback?.(res);
      },
    );

    socket.on(
      'game:claim',
      (payload: ClaimDecision, callback?: (res: ActionResult) => void) => {
        const player = room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!engine || room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        const res = engine.submitClaim(player.seat, payload);
        callback?.(res);
      },
    );

    socket.on(
      'game:declare-ting',
      (payload: { tileUid?: string }, callback?: (res: ActionResult) => void) => {
        const player = room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!engine || room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        if (!payload?.tileUid) {
          callback?.({ ok: false, error: '請指定要打出的聽牌張' });
          return;
        }
        const res = engine.declareTing(player.seat, payload.tileUid);
        callback?.(res);
      },
    );

    socket.on('game:zimo', (callback?: (res: ActionResult) => void) => {
      const player = room.getPlayerBySocket(socket.id);
      if (!player || !player.seat) {
        callback?.({ ok: false, error: '您目前不在牌桌上' });
        return;
      }
      if (!engine || room.getGameStatus() !== 'playing') {
        callback?.({ ok: false, error: '目前沒有進行中的牌局' });
        return;
      }
      const res = engine.declareZimo(player.seat);
      callback?.(res);
    });

    socket.on(
      'game:self-kong',
      (payload: { type: 'angang' | 'jiagang'; code: TileCode }, callback?: (res: ActionResult) => void) => {
        const player = room.getPlayerBySocket(socket.id);
        if (!player || !player.seat) {
          callback?.({ ok: false, error: '您目前不在牌桌上' });
          return;
        }
        if (!engine || room.getGameStatus() !== 'playing') {
          callback?.({ ok: false, error: '目前沒有進行中的牌局' });
          return;
        }
        const res = engine.declareSelfKong(player.seat, payload?.type, payload?.code);
        callback?.(res);
      },
    );

    // ===== 文字聊天室 =====
    socket.on(
      'chat:send',
      (payload: { text?: string }, callback?: (res: ActionResult) => void) => {
        const text = typeof payload?.text === 'string' ? payload.text : '';
        const result = room.addUserChatMessage(socket.id, text);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('chat:message', result.message);
        botChatter.onHumanChat(result.message.text);
        callback?.({ ok: true });
      },
    );

    // ===== WebRTC 語音狀態與信令轉發 =====
    socket.on(
      'voice:join',
      (
        payload: { isMuted?: boolean; hasMic?: boolean },
        callback?: (res: ActionResult<{ peers: string[] }>) => void,
      ) => {
        const isMuted = Boolean(payload?.isMuted);
        const hasMic = Boolean(payload?.hasMic);
        const result = room.joinVoice(socket.id, isMuted, hasMic);
        if (!result.ok) {
          callback?.({ ok: false, error: result.error });
          return;
        }
        io.emit('room:state', room.getSnapshot());
        callback?.({ ok: true, data: { peers: result.existingPeerSocketIds } });
      },
    );

    socket.on('voice:leave', () => {
      const changed = room.leaveVoice(socket.id);
      if (changed) {
        socket.broadcast.emit('voice:peer-left', { peerId: socket.id });
        io.emit('room:state', room.getSnapshot());
      }
    });

    socket.on('voice:mute', (payload: { isMuted?: boolean }) => {
      const changed = room.setVoiceMute(socket.id, Boolean(payload?.isMuted));
      if (changed) {
        io.emit('room:state', room.getSnapshot());
      }
    });

    socket.on('voice:speaking', (payload: { isSpeaking?: boolean }) => {
      const updated = room.setVoiceSpeaking(socket.id, Boolean(payload?.isSpeaking));
      if (updated) {
        io.emit('voice:speaking-update', updated);
      }
    });

    socket.on('webrtc:offer', (payload: { targetId: string; sdp: unknown }) => {
      if (!payload?.targetId || !payload?.sdp) return;
      io.to(payload.targetId).emit('webrtc:offer', {
        fromId: socket.id,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:answer', (payload: { targetId: string; sdp: unknown }) => {
      if (!payload?.targetId || !payload?.sdp) return;
      io.to(payload.targetId).emit('webrtc:answer', {
        fromId: socket.id,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:ice-candidate', (payload: { targetId: string; candidate: unknown }) => {
      if (!payload?.targetId || !payload?.candidate) return;
      io.to(payload.targetId).emit('webrtc:ice-candidate', {
        fromId: socket.id,
        candidate: payload.candidate,
      });
    });

    socket.on('disconnect', () => {
      const disconnected = room.handleDisconnect(socket.id, handleGraceExpired);
      if (!disconnected) return;

      if (disconnected.wasInVoice) {
        socket.broadcast.emit('voice:peer-left', { peerId: socket.id });
      }
      io.emit('room:state', room.getSnapshot());
      if (disconnected.systemMessage) {
        io.emit('chat:message', disconnected.systemMessage);
      }
    });
  });
}
