import type { RoomState } from '../roomState.js';
import { SEAT_ORDER, type SeatKey } from '../types.js';
import { decideBotClaim, decideBotSelfTurn } from './ai.js';
import type { MahjongEngine } from './engine.js';

function randomDelay(minMs: number, maxMs: number): number {
  return minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
}

/**
 * 電腦玩家自動排程器：
 * 每次牌局狀態變更時檢查哪些電腦有合法動作，並嚴格透過 engine.getClientState(seat)
 * 取得該電腦的個人視角（無他家手牌）後，以自然擬真的思考延遲送出動作。
 */
export class BotRunner {
  private timers = new Map<SeatKey, { key: string; timer: NodeJS.Timeout }>();
  private getEngine: () => MahjongEngine | null;
  private room: RoomState;

  constructor(room: RoomState, getEngine: () => MahjongEngine | null) {
    this.room = room;
    this.getEngine = getEngine;
  }

  public clearAll(): void {
    for (const entry of this.timers.values()) {
      clearTimeout(entry.timer);
    }
    this.timers.clear();
  }

  private clearSeat(seat: SeatKey): void {
    const entry = this.timers.get(seat);
    if (entry) {
      clearTimeout(entry.timer);
      this.timers.delete(seat);
    }
  }

  public scheduleIfNeeded(): void {
    const engine = this.getEngine();
    if (!engine || this.room.getGameStatus() !== 'playing') {
      this.clearAll();
      return;
    }

    for (const seat of SEAT_ORDER) {
      const auto = this.room.getAutoPlaySeat(seat);
      if (!auto) {
        this.clearSeat(seat);
        continue;
      }

      const bot = auto.player;
      // 嚴格防作弊：電腦與暫離代打皆僅能取得跟真人完全相同的單一視角 ClientGameState
      const view = engine.getClientState(seat);
      const difficulty = auto.difficulty;

      if (view.phase === 'finished') {
        this.clearSeat(seat);
        continue;
      }

      // 0. 開局抓位：東位電腦自動丟骰子，輪到電腦時自動從蓋著的風牌中抓一張
      if (view.phase === 'seat_dice' && view.seatDice) {
        const sd = view.seatDice;
        if (sd.subPhase === 'waiting_roll' && sd.rollerPlayerId === bot.id) {
          const actionKey = `seat_dice_roll:${bot.id}`;
          this.scheduleOnce(seat, actionKey, randomDelay(600, 1000), () => {
            const currentEngine = this.getEngine();
            currentEngine?.rollSeatDice(bot.id);
          });
        } else if (sd.subPhase === 'picking') {
          const currentPickSeat = sd.pickOrder[sd.currentPickIndex];
          const currentPicker = currentPickSeat ? sd.participants[currentPickSeat] : null;
          if (currentPicker && currentPicker.playerId === bot.id) {
            const unpicked = sd.cards.filter((c) => c.pickedByPlayerId === null);
            if (unpicked.length > 0) {
              const actionKey = `seat_pick:${sd.currentPickIndex}:${bot.id}`;
              this.scheduleOnce(seat, actionKey, randomDelay(550, 900), () => {
                const currentEngine = this.getEngine();
                if (!currentEngine) return;
                const latest = currentEngine.getClientState(seat).seatDice;
                if (!latest || latest.subPhase !== 'picking') return;
                const avail = latest.cards.filter((c) => c.pickedByPlayerId === null);
                if (avail.length === 0) return;
                const chosen = avail[Math.floor(Math.random() * avail.length)];
                currentEngine.pickSeatWind(bot.id, chosen.index);
              });
            }
          } else {
            this.clearSeat(seat);
          }
        } else {
          this.clearSeat(seat);
        }
        continue;
      }

      // 1. 開局補花
      if (view.phase === 'opening_flowers') {
        const pendingFlowers = view.selfActions?.pendingFlowers ?? [];
        if (pendingFlowers.length > 0) {
          const actionKey = `open_flower:${view.roundNumber}:${pendingFlowers.map((f) => f.uid).join(',')}`;
          this.scheduleOnce(seat, actionKey, randomDelay(550, 950), () => {
            const currentEngine = this.getEngine();
            currentEngine?.replaceFlower(seat);
          });
        } else {
          this.clearSeat(seat);
        }
        continue;
      }

      // 2. 輪到電腦自己回合（補花 / 自摸 / 暗加槓 / 出牌）
      if (view.phase === 'playing_discard' && view.turnSeat === seat) {
        const pendingFlowers = view.selfActions?.pendingFlowers ?? [];
        if (pendingFlowers.length > 0) {
          const actionKey = `turn_flower:${view.lastEvent.id}:${pendingFlowers.map((f) => f.uid).join(',')}`;
          this.scheduleOnce(seat, actionKey, randomDelay(600, 900), () => {
            const currentEngine = this.getEngine();
            currentEngine?.replaceFlower(seat);
          });
        } else {
          const actionKey = `turn_play:${view.lastEvent.id}:${view.seats[seat].handCount}`;
          this.scheduleOnce(seat, actionKey, randomDelay(700, 1150), () => {
            const currentEngine = this.getEngine();
            if (!currentEngine) return;
            const latestView = currentEngine.getClientState(seat);
            if (latestView.phase !== 'playing_discard' || latestView.turnSeat !== seat) return;
            if ((latestView.selfActions?.pendingFlowers.length ?? 0) > 0) {
              currentEngine.replaceFlower(seat);
              return;
            }
            const decision = decideBotSelfTurn(latestView, seat, difficulty);
            if (decision.type === 'zimo') {
              currentEngine.declareZimo(seat);
            } else if (decision.type === 'self_kong') {
              currentEngine.declareSelfKong(seat, decision.kongType, decision.code);
            } else {
              currentEngine.discardTile(seat, decision.tileUid);
            }
          });
        }
        continue;
      }

      // 3. 他家出牌後的吃／碰／明槓／胡決策
      if (view.phase === 'claiming' && view.claimPrompt && view.claimPrompt.respondedAction === null) {
        const actionKey = `claim:${view.claimPrompt.tile.uid}:${view.claimPrompt.deadlineAt}`;
        this.scheduleOnce(seat, actionKey, randomDelay(550, 950), () => {
          const currentEngine = this.getEngine();
          if (!currentEngine) return;
          const latestView = currentEngine.getClientState(seat);
          if (latestView.phase !== 'claiming' || !latestView.claimPrompt || latestView.claimPrompt.respondedAction) {
            return;
          }
          const claimDecision = decideBotClaim(latestView, seat, difficulty);
          currentEngine.submitClaim(seat, claimDecision);
        });
        continue;
      }

      this.clearSeat(seat);
    }
  }

  private scheduleOnce(seat: SeatKey, key: string, delayMs: number, fn: () => void): void {
    const existing = this.timers.get(seat);
    if (existing && existing.key === key) {
      return;
    }
    this.clearSeat(seat);
    const timer = setTimeout(() => {
      this.timers.delete(seat);
      fn();
    }, delayMs);
    this.timers.set(seat, { key, timer });
  }
}
