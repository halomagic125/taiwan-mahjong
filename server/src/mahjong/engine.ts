import crypto from 'node:crypto';
import {
  INITIAL_CHIPS,
  SEAT_LABELS,
  SEAT_ORDER,
  SEAT_SHORT_LABELS,
  STAKES_PRESETS,
  type ActionResult,
  type LoanRequest,
  type PlayerInfo,
  type SeatKey,
  type StakesConfig,
} from '../types.js';
import {
  canWinHand,
  getClaimOptionsForSeat,
  getNextSeat,
  getSeatDistance,
  getSelfActions,
  getWinningWaits,
  type ClaimOptionSet,
  type Meld,
  type SelfActionOptions,
} from './rules.js';
import { calculateTaiwanMahjongPayout, type TaiBreakdownItem } from './scoring.js';
import {
  createFullDeck,
  getTileLabel,
  isFlowerTile,
  shuffleTiles,
  sortTiles,
  type Tile,
  type TileCode,
} from './tiles.js';

export type GamePhase = 'seat_dice' | 'opening_flowers' | 'playing_discard' | 'claiming' | 'finished';

export type GameEventType =
  | 'dice'
  | 'deal'
  | 'draw'
  | 'discard'
  | 'flower'
  | 'chi'
  | 'pong'
  | 'kong'
  | 'ting'
  | 'hu'
  | 'zimo'
  | 'liuju';

export interface GameEventLog {
  id: string;
  type: GameEventType;
  actionLabel?: string;
  seat?: SeatKey;
  tile?: Tile;
  tiles?: Tile[];
  text: string;
  timestamp: number;
}

export type ClaimActionType = 'pass' | 'chi' | 'pong' | 'minggang' | 'hu';

export interface ClaimDecision {
  action: ClaimActionType;
  chiConsumeCodes?: [TileCode, TileCode];
}

export type SeatDiceSubPhase = 'waiting_roll' | 'picking' | 'done';

export interface SeatGrabParticipant {
  playerId: string;
  nickname: string;
  avatarColor: string;
  isBot: boolean;
  initialSeat: SeatKey;
  pickedWind: SeatKey | null;
}

export interface SeatGrabCard {
  index: number;
  pickedByPlayerId: string | null;
  pickedByNickname: string | null;
  pickedByAvatarColor: string | null;
  /** 未被翻開前為 null（防作弊），翻開後揭曉東南西北 */
  revealedWind: SeatKey | null;
}

export interface SeatDiceState {
  subPhase: SeatDiceSubPhase;
  rollerSeat: SeatKey;
  rollerPlayerId: string;
  rollerNickname: string;
  dice: [number, number, number] | null;
  diceTotal: number | null;
  startSeat: SeatKey | null;
  pickOrder: SeatKey[];
  currentPickIndex: number;
  participants: Record<SeatKey, SeatGrabParticipant>;
  cards: SeatGrabCard[];
  proceedAt: number | null;
}

export interface RoundResult {
  outcome: 'zimo' | 'ron' | 'draw';
  winnerSeat?: SeatKey;
  loserSeat?: SeatKey;
  winningTile?: Tile;
  patterns: string[];
  taiItems: TaiBreakdownItem[];
  totalTai: number;
  chipDeltas: Record<SeatKey, number>;
  chipsAfter: Record<SeatKey, number>;
  matchComplete: boolean;
  revealedHands: Record<SeatKey, Tile[]>;
}

export interface ClientSeatGameState {
  seat: SeatKey;
  hand: Tile[] | null;
  handCount: number;
  drawnTileUid: string | null;
  flowers: Tile[];
  melds: Meld[];
  discards: Tile[];
  /** 是否已宣告聽牌（公開資訊，所有人可見徽章） */
  isTing: boolean;
  /** 自己聽哪幾張牌（僅本人可見，對他家與電腦一律隱藏防作弊） */
  tingWaits: TileCode[] | null;
}

export interface ClientClaimPrompt {
  discarderSeat: SeatKey;
  tile: Tile;
  deadlineAt: number;
  options: ClaimOptionSet;
  respondedAction: ClaimActionType | null;
  isRobbingKong?: boolean;
}

export interface ClientGameState {
  roundNumber: number;
  windCircle: SeatKey;
  windLabel: string;
  dealerSeat: SeatKey;
  streak: number;
  stakes: StakesConfig;
  chips: Record<SeatKey, number>;
  matchComplete: boolean;
  phase: GamePhase;
  turnSeat: SeatKey;
  seatDice: SeatDiceState | null;
  openingFlowerSeats: SeatKey[];
  wallRemaining: number;
  playableRemaining: number;
  seats: Record<SeatKey, ClientSeatGameState>;
  lastDiscard: { seat: SeatKey; tile: Tile } | null;
  lastEvent: GameEventLog;
  selfActions: SelfActionOptions | null;
  claimPrompt: ClientClaimPrompt | null;
  claimDeadlineAt: number | null;
  result: RoundResult | null;
  bankruptSeats: SeatKey[];
  pendingLoans: LoanRequest[];
}

interface ActiveClaimWindow {
  discarderSeat: SeatKey;
  tile: Tile;
  deadlineAt: number;
  eligible: Partial<Record<SeatKey, ClaimOptionSet>>;
  responses: Partial<Record<SeatKey, ClaimDecision>>;
  timer: NodeJS.Timeout | null;
  robbingKong?: {
    kongSeat: SeatKey;
    kongCode: TileCode;
  };
}

const MIN_WALL_REMAINING = 16; // 台灣麻將留 8 墩（16 張）流局
const CLAIM_TIMEOUT_MS = 12_000;
const AUTO_DRAW_DELAY_MS = 320;
const AUTO_TING_DISCARD_DELAY_MS = 820;
const DICE_REVEAL_DELAY_MS = 2_800;

const ACTION_PRIORITY: Record<ClaimActionType, number> = {
  pass: 0,
  chi: 1,
  pong: 2,
  minggang: 2,
  hu: 3,
};

export interface MahjongEngineCallbacks {
  onStateChange: () => void;
  onSystemMessage: (text: string) => void;
  onSeatsReassigned?: (orderedPlayerIds: [string, string, string, string]) => void;
}

export class MahjongEngine {
  private roundNumber = 0;
  private windCircleIndex = 0; // 0=東, 1=南, 2=西, 3=北
  private dealerSeat: SeatKey = 'east';
  private streak = 0;
  private stakes: StakesConfig = STAKES_PRESETS['30_10'];
  private chips: Record<SeatKey, number> = {
    east: INITIAL_CHIPS,
    south: INITIAL_CHIPS,
    west: INITIAL_CHIPS,
    north: INITIAL_CHIPS,
  };
  private matchComplete = false;

  private phase: GamePhase = 'seat_dice';
  private turnSeat: SeatKey = 'east';
  private wall: Tile[] = [];

  private hands: Record<SeatKey, Tile[]> = { east: [], south: [], west: [], north: [] };
  private drawnTileUid: Record<SeatKey, string | null> = { east: null, south: null, west: null, north: null };
  private flowers: Record<SeatKey, Tile[]> = { east: [], south: [], west: [], north: [] };
  private melds: Record<SeatKey, Meld[]> = { east: [], south: [], west: [], north: [] };
  private discards: Record<SeatKey, Tile[]> = { east: [], south: [], west: [], north: [] };
  private tingSeats: Record<SeatKey, boolean> = { east: false, south: false, west: false, north: false };
  private tingWaits: Record<SeatKey, TileCode[]> = { east: [], south: [], west: [], north: [] };

  private lastDiscard: { seat: SeatKey; tile: Tile } | null = null;
  private lastEvent: GameEventLog = {
    id: crypto.randomUUID(),
    type: 'dice',
    text: '準備丟骰子抓位',
    timestamp: Date.now(),
  };
  private seatDiceState: SeatDiceState | null = null;
  private hiddenSeatWinds: SeatKey[] = [];
  private seatDiceTimer: NodeJS.Timeout | null = null;
  private claimWindow: ActiveClaimWindow | null = null;
  private autoDrawTimer: NodeJS.Timeout | null = null;
  private autoTingTimer: NodeJS.Timeout | null = null;
  private lastDrawWasKongSupplement = false;
  private result: RoundResult | null = null;
  private pendingLoans: LoanRequest[] = [];
  private callbacks: MahjongEngineCallbacks;

  constructor(callbacks: MahjongEngineCallbacks) {
    this.callbacks = callbacks;
  }

  public destroy(): void {
    this.clearTimers();
  }

  private clearTimers(): void {
    if (this.seatDiceTimer) {
      clearTimeout(this.seatDiceTimer);
      this.seatDiceTimer = null;
    }
    if (this.claimWindow?.timer) {
      clearTimeout(this.claimWindow.timer);
      this.claimWindow.timer = null;
    }
    if (this.autoDrawTimer) {
      clearTimeout(this.autoDrawTimer);
      this.autoDrawTimer = null;
    }
    if (this.autoTingTimer) {
      clearTimeout(this.autoTingTimer);
      this.autoTingTimer = null;
    }
  }

  public isMatchComplete(): boolean {
    return this.matchComplete;
  }

  public getBankruptSeats(): SeatKey[] {
    return SEAT_ORDER.filter((seat) => (this.chips[seat] ?? 0) <= 0);
  }

  public refillSeatChipsForBotTakeover(seat: SeatKey): void {
    if ((this.chips[seat] ?? 0) <= 0) {
      this.chips[seat] = this.stakes.initialChips;
      if (this.result) {
        this.result = {
          ...this.result,
          chipsAfter: { ...this.chips },
        };
      }
    }
    this.pendingLoans = this.pendingLoans.filter((r) => r.borrowerSeat !== seat && r.lenderSeat !== seat);
    this.callbacks.onStateChange();
  }

  /**
   * 破產（籌碼 <= 0）玩家向其他在座牌友請求借款以繼續遊戲
   * - 若對象為電腦且籌碼充足，系統立即爽快同意借款
   * - 若對象為真人，新增一筆待確認的借款請求給對方同意／婉拒
   */
  public requestLoan(
    borrowerSeat: SeatKey,
    borrower: PlayerInfo,
    lenderSeat: SeatKey,
    lender: PlayerInfo,
    customAmount?: number,
  ):
    | { ok: true; autoApproved: boolean; amount: number; request?: LoanRequest }
    | { ok: false; error: string } {
    if (this.phase !== 'finished') {
      return { ok: false, error: '目前不在局間結算階段，無法發起借款' };
    }
    if (borrowerSeat === lenderSeat) {
      return { ok: false, error: '不能向自己借錢' };
    }
    if ((this.chips[borrowerSeat] ?? 0) > 0) {
      return { ok: false, error: '您的籌碼尚未歸零，不需要借款' };
    }

    const lenderChips = this.chips[lenderSeat] ?? 0;
    const minKeep = Math.max(this.stakes.base, 1);
    const maxLendable = lenderChips - minKeep;
    if (maxLendable <= 0) {
      return { ok: false, error: `${lender.nickname} 的籌碼不足，無法借錢` };
    }

    const desired =
      typeof customAmount === 'number' && Number.isFinite(customAmount) && customAmount > 0
        ? Math.floor(customAmount)
        : this.stakes.loanAmount;
    const amount = Math.min(desired, maxLendable);
    if (amount <= 0) {
      return { ok: false, error: '可借金額不足' };
    }

    // 對象若是電腦且籌碼夠：直接自動答應借款！
    if (lender.isBot) {
      this.chips[lenderSeat] -= amount;
      this.chips[borrowerSeat] += amount;
      if (this.result) {
        this.result = {
          ...this.result,
          chipsAfter: { ...this.chips },
        };
      }
      this.pendingLoans = this.pendingLoans.filter((r) => r.borrowerSeat !== borrowerSeat);
      this.callbacks.onStateChange();
      return { ok: true, autoApproved: true, amount };
    }

    // 避免同一組借貸重複洗版
    const duplicate = this.pendingLoans.find(
      (r) => r.borrowerSeat === borrowerSeat && r.lenderSeat === lenderSeat,
    );
    if (duplicate) {
      return { ok: false, error: `已經向 ${lender.nickname} 送出借款請求，請等待對方回應` };
    }

    const req: LoanRequest = {
      id: crypto.randomUUID(),
      borrowerSeat,
      borrowerId: borrower.id,
      borrowerName: borrower.nickname,
      lenderSeat,
      lenderId: lender.id,
      lenderName: lender.nickname,
      amount,
      createdAt: Date.now(),
    };
    this.pendingLoans.push(req);
    this.callbacks.onStateChange();
    return { ok: true, autoApproved: false, amount, request: req };
  }

  public respondLoan(
    lenderSeat: SeatKey,
    requestId: string,
    accept: boolean,
  ): { ok: true; accepted: boolean; request: LoanRequest } | { ok: false; error: string } {
    const idx = this.pendingLoans.findIndex((r) => r.id === requestId && r.lenderSeat === lenderSeat);
    if (idx === -1) {
      return { ok: false, error: '找不到這筆借款請求（可能已取消或處理完畢）' };
    }
    const [req] = this.pendingLoans.splice(idx, 1);

    if (accept) {
      const lenderChips = this.chips[lenderSeat] ?? 0;
      if (lenderChips <= req.amount) {
        this.callbacks.onStateChange();
        return { ok: false, error: '您的籌碼已不足以借出這筆金額' };
      }
      this.chips[lenderSeat] -= req.amount;
      this.chips[req.borrowerSeat] += req.amount;
      if (this.result) {
        this.result = {
          ...this.result,
          chipsAfter: { ...this.chips },
        };
      }
      if (this.chips[req.borrowerSeat] > 0) {
        this.pendingLoans = this.pendingLoans.filter((r) => r.borrowerSeat !== req.borrowerSeat);
      }
    }

    this.callbacks.onStateChange();
    return { ok: true, accepted: accept, request: req };
  }

  private getCurrentWindCircle(): SeatKey {
    return SEAT_ORDER[Math.min(3, Math.max(0, this.windCircleIndex))];
  }

  private getWindLabel(): string {
    const circleChar = SEAT_SHORT_LABELS[this.getCurrentWindCircle()];
    const dealerChar = SEAT_SHORT_LABELS[this.dealerSeat];
    return `${circleChar}風${dealerChar}局`;
  }

  private setEvent(
    type: GameEventType,
    text: string,
    opts?: { seat?: SeatKey; tile?: Tile; tiles?: Tile[]; actionLabel?: string },
  ): void {
    this.lastEvent = {
      id: crypto.randomUUID(),
      type,
      actionLabel: opts?.actionLabel,
      seat: opts?.seat,
      tile: opts?.tile,
      tiles: opts?.tiles,
      text,
      timestamp: Date.now(),
    };
  }

  private canDrawSupplement(): boolean {
    return this.wall.length > MIN_WALL_REMAINING;
  }

  /** 將既有手牌整理排序，並把剛摸到的牌放在最右側不混入中間 */
  private appendDrawnTileToRight(seat: SeatKey, drawn: Tile): void {
    const sortedBase = sortTiles(this.hands[seat]);
    this.hands[seat] = [...sortedBase, drawn];
    this.drawnTileUid[seat] = drawn.uid;
  }

  private getSeatsWithFlowers(): SeatKey[] {
    return SEAT_ORDER.filter((seat) => this.hands[seat].some(isFlowerTile));
  }

  /**
   * 開始全新一將（東南西北四風圈）：
   * 重設四人籌碼為 5000 元，並先進入「丟骰子抓位」階段！
   */
  public startMatchWithSeatDice(
    seatPlayers: Record<SeatKey, PlayerInfo | null>,
    stakes: StakesConfig,
  ): void {
    this.clearTimers();
    this.stakes = stakes;
    this.roundNumber = 0;
    this.windCircleIndex = 0;
    this.dealerSeat = 'east';
    this.streak = 0;
    this.matchComplete = false;
    const startChips = stakes.initialChips || INITIAL_CHIPS;
    this.chips = {
      east: startChips,
      south: startChips,
      west: startChips,
      north: startChips,
    };
    this.claimWindow = null;
    this.result = null;
    this.pendingLoans = [];
    this.lastDiscard = null;
    this.hands = { east: [], south: [], west: [], north: [] };
    this.drawnTileUid = { east: null, south: null, west: null, north: null };
    this.flowers = { east: [], south: [], west: [], north: [] };
    this.melds = { east: [], south: [], west: [], north: [] };
    this.discards = { east: [], south: [], west: [], north: [] };
    this.tingSeats = { east: false, south: false, west: false, north: false };
    this.tingWaits = { east: [], south: [], west: [], north: [] };

    const participants = {} as Record<SeatKey, SeatGrabParticipant>;
    for (const seat of SEAT_ORDER) {
      const p = seatPlayers[seat];
      participants[seat] = {
        playerId: p?.id ?? `unknown_${seat}`,
        nickname: p?.nickname ?? SEAT_LABELS[seat],
        avatarColor: p?.avatarColor ?? '#059669',
        isBot: Boolean(p?.isBot),
        initialSeat: seat,
        pickedWind: null,
      };
    }

    // 洗亂 4 張蓋著的東南西北風牌（僅存於伺服器私密陣列，翻開前不傳給前端）
    const winds: SeatKey[] = ['east', 'south', 'west', 'north'];
    for (let i = winds.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(0, i + 1);
      const tmp = winds[i];
      winds[i] = winds[j];
      winds[j] = tmp;
    }
    this.hiddenSeatWinds = winds;

    const cards: SeatGrabCard[] = [0, 1, 2, 3].map((index) => ({
      index,
      pickedByPlayerId: null,
      pickedByNickname: null,
      pickedByAvatarColor: null,
      revealedWind: null,
    }));

    const eastPlayer = participants.east;
    this.seatDiceState = {
      subPhase: 'waiting_roll',
      rollerSeat: 'east',
      rollerPlayerId: eastPlayer.playerId,
      rollerNickname: eastPlayer.nickname,
      dice: null,
      diceTotal: null,
      startSeat: null,
      pickOrder: [],
      currentPickIndex: 0,
      participants,
      cards,
      proceedAt: null,
    };
    this.phase = 'seat_dice';

    const msg = `新的一將開始（${stakes.label}・每人底金 $${INITIAL_CHIPS.toLocaleString()}），請東位「${eastPlayer.nickname}」丟骰子決定抓風順序！`;
    this.setEvent('dice', msg);
    this.callbacks.onSystemMessage(msg);
    this.callbacks.onStateChange();
  }

  /** 抓位步驟 1：僅由目前坐東風位的人丟 3 顆骰子，決定由誰起逆時針抓東南西北風牌 */
  public rollSeatDice(playerId: string): ActionResult {
    if (this.phase !== 'seat_dice' || !this.seatDiceState) {
      return { ok: false, error: '目前不在抓位階段' };
    }
    if (this.seatDiceState.subPhase !== 'waiting_roll') {
      return { ok: false, error: '已經丟過骰子，請依序抓風牌' };
    }
    if (playerId !== this.seatDiceState.rollerPlayerId) {
      return { ok: false, error: `請由目前東位「${this.seatDiceState.rollerNickname}」丟骰子` };
    }

    const d1 = crypto.randomInt(1, 7);
    const d2 = crypto.randomInt(1, 7);
    const d3 = crypto.randomInt(1, 7);
    const total = d1 + d2 + d3;

    // 依台灣麻將逆時針數起：1=東、2=南、3=西、4=北、5=東...
    const startIdx = (total - 1) % 4;
    const startSeat = SEAT_ORDER[startIdx];
    const pickOrder: SeatKey[] = [0, 1, 2, 3].map((offset) => SEAT_ORDER[(startIdx + offset) % 4]);

    this.seatDiceState.dice = [d1, d2, d3];
    this.seatDiceState.diceTotal = total;
    this.seatDiceState.startSeat = startSeat;
    this.seatDiceState.pickOrder = pickOrder;
    this.seatDiceState.currentPickIndex = 0;
    this.seatDiceState.subPhase = 'picking';

    const firstPicker = this.seatDiceState.participants[startSeat];
    const msg = `東位「${this.seatDiceState.rollerNickname}」擲出 [${d1}, ${d2}, ${d3}] 共 ${total} 點，由 ${SEAT_LABELS[startSeat]}「${firstPicker.nickname}」起逆時針抓風牌！`;
    this.setEvent('dice', msg);
    this.callbacks.onSystemMessage(msg);
    this.callbacks.onStateChange();
    return { ok: true };
  }

  /** 抓位步驟 2：依骰子點數決定的順序，每人從 4 張蓋著的東南西北風牌中抓 1 張 */
  public pickSeatWind(playerId: string, cardIndex: number): ActionResult {
    if (this.phase !== 'seat_dice' || !this.seatDiceState) {
      return { ok: false, error: '目前不在抓位階段' };
    }
    if (this.seatDiceState.subPhase !== 'picking') {
      return { ok: false, error: '目前尚未開放抓風牌' };
    }
    if (!Number.isInteger(cardIndex) || cardIndex < 0 || cardIndex > 3) {
      return { ok: false, error: '無效的牌位編號' };
    }

    const currentSeat = this.seatDiceState.pickOrder[this.seatDiceState.currentPickIndex];
    const picker = this.seatDiceState.participants[currentSeat];
    if (!picker || picker.playerId !== playerId) {
      return { ok: false, error: `目前輪到「${picker?.nickname ?? ''}」抓風牌，請稍候` };
    }

    const card = this.seatDiceState.cards[cardIndex];
    if (!card || card.pickedByPlayerId !== null) {
      return { ok: false, error: '這張牌已經被抓走了，請點選其他蓋著的牌' };
    }

    const revealedWind = this.hiddenSeatWinds[cardIndex];
    card.pickedByPlayerId = picker.playerId;
    card.pickedByNickname = picker.nickname;
    card.pickedByAvatarColor = picker.avatarColor;
    card.revealedWind = revealedWind;
    picker.pickedWind = revealedWind;

    this.seatDiceState.currentPickIndex += 1;

    const pickMsg = `${picker.nickname} 抓到「${SEAT_LABELS[revealedWind]}」！`;
    this.setEvent('discard', pickMsg);

    // 若四張皆已翻開，依各自抓到的風位正式入座！
    if (this.seatDiceState.currentPickIndex >= 4) {
      this.seatDiceState.subPhase = 'done';
      this.seatDiceState.proceedAt = Date.now() + DICE_REVEAL_DELAY_MS;

      const byWind = {} as Record<SeatKey, SeatGrabParticipant>;
      for (const s of SEAT_ORDER) {
        const p = this.seatDiceState.participants[s];
        if (p.pickedWind) {
          byWind[p.pickedWind] = p;
        }
      }

      const orderedIds: [string, string, string, string] = [
        byWind.east.playerId,
        byWind.south.playerId,
        byWind.west.playerId,
        byWind.north.playerId,
      ];
      this.callbacks.onSeatsReassigned?.(orderedIds);

      const summary = SEAT_ORDER.map((w) => `${SEAT_SHORT_LABELS[w]}：${byWind[w].nickname}`).join('｜');
      const doneMsg = `抓位完成！${summary}（${byWind.east.nickname} 抓到東風為首局莊家）`;
      this.setEvent('deal', doneMsg);
      this.callbacks.onSystemMessage(doneMsg);
      this.callbacks.onStateChange();

      this.seatDiceTimer = setTimeout(() => {
        this.seatDiceTimer = null;
        this.startNewRound(true);
      }, DICE_REVEAL_DELAY_MS);
      return { ok: true };
    }

    this.callbacks.onSystemMessage(pickMsg);
    this.callbacks.onStateChange();
    return { ok: true };
  }

  /** 開新局（第一局為東風東局；後續局依胡牌結果延續風圈、輪莊或連莊） */
  public startNewRound(resetMatch = false): void {
    this.clearTimers();
    this.seatDiceState = null;
    this.claimWindow = null;
    this.lastDrawWasKongSupplement = false;
    this.result = null;
    this.pendingLoans = [];
    this.lastDiscard = null;

    if (resetMatch || this.roundNumber === 0) {
      this.roundNumber = 1;
      this.windCircleIndex = 0;
      this.dealerSeat = 'east';
      this.streak = 0;
      this.matchComplete = false;
    } else {
      this.roundNumber += 1;
    }

    this.wall = shuffleTiles(createFullDeck());
    this.hands = { east: [], south: [], west: [], north: [] };
    this.drawnTileUid = { east: null, south: null, west: null, north: null };
    this.flowers = { east: [], south: [], west: [], north: [] };
    this.melds = { east: [], south: [], west: [], north: [] };
    this.discards = { east: [], south: [], west: [], north: [] };
    this.tingSeats = { east: false, south: false, west: false, north: false };
    this.tingWaits = { east: [], south: [], west: [], north: [] };

    const dealOrder: SeatKey[] = [];
    let cursor = this.dealerSeat;
    for (let i = 0; i < 4; i += 1) {
      dealOrder.push(cursor);
      cursor = getNextSeat(cursor);
    }

    for (const seat of dealOrder) {
      const base16: Tile[] = [];
      for (let i = 0; i < 16; i += 1) {
        base16.push(this.wall.shift()!);
      }
      this.hands[seat] = sortTiles(base16);
    }

    // 莊家第 17 張獨立放在最右側
    const dealerExtra = this.wall.shift()!;
    this.hands[this.dealerSeat] = [...this.hands[this.dealerSeat], dealerExtra];
    this.drawnTileUid[this.dealerSeat] = dealerExtra.uid;

    this.turnSeat = this.dealerSeat;
    const windLabel = this.getWindLabel();
    const streakHint = this.streak > 0 ? ` 連 ${this.streak} 拉 ${this.streak}` : '';

    const flowerSeats = this.getSeatsWithFlowers();
    if (flowerSeats.length > 0) {
      this.phase = 'opening_flowers';
      const dealMsg = `【${windLabel}${streakHint}】發牌完成（莊家：${SEAT_LABELS[this.dealerSeat]}），請持有花牌的玩家點擊「補花」！`;
      this.setEvent('deal', dealMsg, { seat: this.dealerSeat });
      this.callbacks.onSystemMessage(dealMsg);
    } else {
      this.phase = 'playing_discard';
      const dealMsg = `【${windLabel}${streakHint}】發牌完成（莊家：${SEAT_LABELS[this.dealerSeat]}），請莊家出牌！`;
      this.setEvent('deal', dealMsg, { seat: this.dealerSeat });
      this.callbacks.onSystemMessage(dealMsg);
    }

    this.callbacks.onStateChange();
  }

  /** 玩家手動點擊「補花」 */
  public replaceFlower(seat: SeatKey): ActionResult {
    if (this.phase !== 'opening_flowers' && this.phase !== 'playing_discard') {
      return { ok: false, error: '目前無法補花' };
    }
    if (this.phase === 'playing_discard' && this.turnSeat !== seat) {
      return { ok: false, error: '目前不是您的回合，無法補花' };
    }

    const handFlowers = this.hands[seat].filter(isFlowerTile);
    if (handFlowers.length === 0) {
      return { ok: false, error: '您目前手上沒有花牌可補' };
    }

    const remainingNonFlowers = this.hands[seat].filter((t) => !isFlowerTile(t));
    this.flowers[seat].push(...handFlowers);

    const newlyDrawn: Tile[] = [];
    for (let i = 0; i < handFlowers.length; i += 1) {
      if (this.wall.length <= MIN_WALL_REMAINING) {
        this.hands[seat] = sortTiles(remainingNonFlowers);
        this.finishWithDraw();
        return { ok: true };
      }
      newlyDrawn.push(this.wall.pop()!);
    }

    if (newlyDrawn.length === 1) {
      this.hands[seat] = [...sortTiles(remainingNonFlowers), newlyDrawn[0]];
      this.drawnTileUid[seat] = newlyDrawn[0].uid;
    } else {
      const last = newlyDrawn[newlyDrawn.length - 1];
      const earlier = newlyDrawn.slice(0, -1);
      this.hands[seat] = [...sortTiles([...remainingNonFlowers, ...earlier]), last];
      this.drawnTileUid[seat] = last?.uid ?? null;
    }

    const flowerNames = handFlowers.map((f) => f.label).join('、');
    const msg = `${SEAT_LABELS[seat]} 補花（${flowerNames}）！`;

    if (this.phase === 'opening_flowers') {
      const stillPending = this.getSeatsWithFlowers();
      if (stillPending.length === 0) {
        this.phase = 'playing_discard';
        this.turnSeat = this.dealerSeat;
        for (const s of SEAT_ORDER) {
          if (s !== this.dealerSeat) {
            this.hands[s] = sortTiles(this.hands[s]);
            this.drawnTileUid[s] = null;
          } else if (!this.drawnTileUid[s]) {
            const dealerHand = sortTiles(this.hands[s]);
            this.hands[s] = dealerHand;
            this.drawnTileUid[s] = dealerHand[dealerHand.length - 1]?.uid ?? null;
          }
        }
      }
    }

    this.setEvent('flower', msg, {
      seat,
      tile: handFlowers[handFlowers.length - 1],
      tiles: handFlowers,
      actionLabel: '補花',
    });
    this.callbacks.onSystemMessage(msg);
    this.callbacks.onStateChange();

    // 若已聽牌且剛補完花，排程自動摸打（若補到自摸則停下給玩家按自摸）
    if (this.phase === 'playing_discard' && this.turnSeat === seat && this.tingSeats[seat]) {
      this.scheduleAutoTingTurn(seat);
    }
    return { ok: true };
  }

  /**
   * 玩家宣告「聽牌（報聽）」並打出指定牌：
   * 一旦聽牌後手牌完全鎖定，不可再換牌／吃碰槓，之後輪到自己將自動摸打（自摸時停下供按下自摸）
   */
  public declareTing(seat: SeatKey, tileUid: string): ActionResult {
    if (this.phase !== 'playing_discard') {
      return { ok: false, error: '目前不是出牌階段，無法聽牌' };
    }
    if (this.turnSeat !== seat) {
      return { ok: false, error: '還沒輪到您的回合' };
    }
    if (this.tingSeats[seat]) {
      return { ok: false, error: '您已經宣告聽牌了' };
    }
    if (this.hands[seat].some(isFlowerTile)) {
      return { ok: false, error: '請先補花再宣告聽牌' };
    }

    const hand = this.hands[seat];
    const idx = hand.findIndex((t) => t.uid === tileUid);
    if (idx === -1) {
      return { ok: false, error: '手牌中找不到這張牌' };
    }

    const remainingCodes = hand.filter((_, i) => i !== idx).map((t) => t.code);
    const waits = getWinningWaits(remainingCodes, this.melds[seat].length);
    if (waits.length === 0) {
      return { ok: false, error: '打出這張牌無法聽牌，請選擇可聽的牌' };
    }

    this.tingSeats[seat] = true;
    this.tingWaits[seat] = waits;

    const tingMsg = `${SEAT_LABELS[seat]} 宣告聽牌！鎖定手牌不再換牌！`;
    this.callbacks.onSystemMessage(tingMsg);

    return this.executeDiscard(seat, tileUid, { announceTing: true });
  }

  /** 輪到該座位玩家出牌 */
  public discardTile(seat: SeatKey, tileUid: string): ActionResult {
    if (this.phase === 'opening_flowers') {
      return { ok: false, error: '開局補花尚未完成，請先點擊補花' };
    }
    if (this.phase !== 'playing_discard') {
      return { ok: false, error: '目前不是出牌階段' };
    }
    if (this.turnSeat !== seat) {
      return { ok: false, error: '還沒輪到您出牌' };
    }
    if (this.hands[seat].some(isFlowerTile)) {
      return { ok: false, error: '您摸到了花牌，請先點擊「補花」再出牌' };
    }

    // 若已宣告聽牌，禁止更換原本的手牌（僅能打出剛摸進來的那張）
    if (this.tingSeats[seat] && tileUid !== this.drawnTileUid[seat]) {
      return { ok: false, error: '您已宣告聽牌，手牌已鎖定無法換牌！' };
    }

    return this.executeDiscard(seat, tileUid);
  }

  private executeDiscard(
    seat: SeatKey,
    tileUid: string,
    opts?: { announceTing?: boolean },
  ): ActionResult {
    if (this.autoTingTimer) {
      clearTimeout(this.autoTingTimer);
      this.autoTingTimer = null;
    }

    const hand = this.hands[seat];
    const idx = hand.findIndex((t) => t.uid === tileUid);
    if (idx === -1) {
      return { ok: false, error: '手牌中找不到這張牌' };
    }

    const [discarded] = hand.splice(idx, 1);
    this.hands[seat] = sortTiles(hand);
    this.drawnTileUid[seat] = null;
    this.discards[seat].push(discarded);
    this.lastDiscard = { seat, tile: discarded };
    this.lastDrawWasKongSupplement = false;

    if (opts?.announceTing) {
      this.setEvent('ting', `${SEAT_LABELS[seat]} 聽牌！打出「${discarded.label}」`, {
        seat,
        tile: discarded,
        actionLabel: '聽牌',
      });
    } else {
      this.setEvent('discard', `${SEAT_LABELS[seat]} 打出「${discarded.label}」`, {
        seat,
        tile: discarded,
      });
    }

    const eligible: Partial<Record<SeatKey, ClaimOptionSet>> = {};
    let hasAnyEligible = false;
    const canSupplement = this.canDrawSupplement();

    for (const other of SEAT_ORDER) {
      if (other === seat) continue;
      const claimOpts = getClaimOptionsForSeat(
        other,
        seat,
        discarded,
        this.hands[other],
        this.melds[other],
        canSupplement,
        this.tingSeats[other],
      );
      if (claimOpts) {
        eligible[other] = claimOpts;
        hasAnyEligible = true;
      }
    }

    if (hasAnyEligible) {
      const deadlineAt = Date.now() + CLAIM_TIMEOUT_MS;
      this.phase = 'claiming';
      this.claimWindow = {
        discarderSeat: seat,
        tile: discarded,
        deadlineAt,
        eligible,
        responses: {},
        timer: setTimeout(() => {
          this.resolveClaims(true);
        }, CLAIM_TIMEOUT_MS),
      };
      this.callbacks.onStateChange();
      return { ok: true };
    }

    this.callbacks.onStateChange();
    const nextSeat = getNextSeat(seat);
    this.autoDrawTimer = setTimeout(() => {
      this.autoDrawTimer = null;
      this.advanceToDraw(nextSeat);
    }, AUTO_DRAW_DELAY_MS);

    return { ok: true };
  }

  /** 已聽牌玩家輪到自己時：摸到花自動補花、摸到自摸則停下給玩家按自摸、否則短暫展示後自動打出剛摸的牌 */
  private scheduleAutoTingTurn(seat: SeatKey): void {
    if (this.autoTingTimer) {
      clearTimeout(this.autoTingTimer);
      this.autoTingTimer = null;
    }
    if (this.phase !== 'playing_discard' || this.turnSeat !== seat || !this.tingSeats[seat]) {
      return;
    }

    const hand = this.hands[seat];
    if (hand.some(isFlowerTile)) {
      this.autoTingTimer = setTimeout(() => {
        this.autoTingTimer = null;
        if (this.phase === 'playing_discard' && this.turnSeat === seat && this.tingSeats[seat]) {
          this.replaceFlower(seat);
        }
      }, 650);
      return;
    }

    if (canWinHand(hand.map((t) => t.code), this.melds[seat].length)) {
      return;
    }

    const drawnUid = this.drawnTileUid[seat];
    if (!drawnUid) return;
    this.autoTingTimer = setTimeout(() => {
      this.autoTingTimer = null;
      if (this.phase === 'playing_discard' && this.turnSeat === seat && this.tingSeats[seat]) {
        this.executeDiscard(seat, drawnUid);
      }
    }, AUTO_TING_DISCARD_DELAY_MS);
  }

  public submitClaim(seat: SeatKey, decision: ClaimDecision): ActionResult {
    if (this.phase !== 'claiming' || !this.claimWindow) {
      return { ok: false, error: '目前不在吃碰槓胡決策階段' };
    }

    const opts = this.claimWindow.eligible[seat];
    if (!opts) {
      return { ok: false, error: '您目前沒有可執行的動作' };
    }
    if (this.claimWindow.responses[seat]) {
      return { ok: false, error: '您已經完成選擇，請等待其他玩家' };
    }

    if (decision.action === 'hu' && !opts.canHu) {
      return { ok: false, error: '目前牌型無法胡牌' };
    }
    if (decision.action === 'minggang' && !opts.canMinggang) {
      return { ok: false, error: '手牌不足無法明槓' };
    }
    if (decision.action === 'pong' && !opts.canPong) {
      return { ok: false, error: '手牌不足無法碰牌' };
    }
    if (decision.action === 'chi') {
      if (opts.chiOptions.length === 0) {
        return { ok: false, error: '無法吃這張牌' };
      }
      const chosen = decision.chiConsumeCodes;
      const validChi = opts.chiOptions.find(
        (opt) => chosen && opt.consumeCodes[0] === chosen[0] && opt.consumeCodes[1] === chosen[1],
      );
      if (!validChi) {
        if (opts.chiOptions.length === 1) {
          decision = { action: 'chi', chiConsumeCodes: opts.chiOptions[0].consumeCodes };
        } else {
          return { ok: false, error: '請選擇正確的吃牌順子組合' };
        }
      }
    }

    this.claimWindow.responses[seat] = decision;

    if (this.canResolveClaimsEarly()) {
      this.resolveClaims(false);
    } else {
      this.callbacks.onStateChange();
    }

    return { ok: true };
  }

  private getMaxPossiblePriority(opts: ClaimOptionSet): number {
    if (opts.canHu) return ACTION_PRIORITY.hu;
    if (opts.canMinggang || opts.canPong) return ACTION_PRIORITY.pong;
    if (opts.chiOptions.length > 0) return ACTION_PRIORITY.chi;
    return 0;
  }

  private canResolveClaimsEarly(): boolean {
    if (!this.claimWindow) return false;
    const { eligible, responses, discarderSeat } = this.claimWindow;
    const eligibleSeats = Object.keys(eligible) as SeatKey[];
    const pendingSeats = eligibleSeats.filter((s) => !responses[s]);

    if (pendingSeats.length === 0) return true;

    let bestPriority = 0;
    let bestSeat: SeatKey | null = null;
    for (const s of eligibleSeats) {
      const resp = responses[s];
      if (!resp) continue;
      const p = ACTION_PRIORITY[resp.action];
      if (
        p > bestPriority ||
        (p === bestPriority &&
          p > 0 &&
          bestSeat !== null &&
          getSeatDistance(discarderSeat, s) < getSeatDistance(discarderSeat, bestSeat))
      ) {
        bestPriority = p;
        bestSeat = s;
      }
    }

    if (bestPriority === 0) return false;

    for (const pSeat of pendingSeats) {
      const opts = eligible[pSeat];
      if (!opts) continue;
      const maxP = this.getMaxPossiblePriority(opts);
      if (maxP > bestPriority) return false;
      if (
        maxP === bestPriority &&
        bestPriority === ACTION_PRIORITY.hu &&
        bestSeat !== null &&
        getSeatDistance(discarderSeat, pSeat) < getSeatDistance(discarderSeat, bestSeat)
      ) {
        return false;
      }
    }

    return true;
  }

  private resolveClaims(timedOut: boolean): void {
    const win = this.claimWindow;
    if (!win) return;
    if (win.timer) {
      clearTimeout(win.timer);
      win.timer = null;
    }

    const { discarderSeat, tile, eligible, responses, robbingKong } = win;
    const eligibleSeats = Object.keys(eligible) as SeatKey[];

    let chosenSeat: SeatKey | null = null;
    let chosenDecision: ClaimDecision | null = null;
    let bestPriority = 0;

    for (const s of eligibleSeats) {
      const resp = responses[s] ?? (timedOut ? { action: 'pass' as const } : undefined);
      if (!resp || resp.action === 'pass') continue;
      const p = ACTION_PRIORITY[resp.action];
      if (
        p > bestPriority ||
        (p === bestPriority &&
          chosenSeat !== null &&
          getSeatDistance(discarderSeat, s) < getSeatDistance(discarderSeat, chosenSeat))
      ) {
        bestPriority = p;
        chosenSeat = s;
        chosenDecision = resp;
      }
    }

    this.claimWindow = null;

    if (robbingKong) {
      const { kongSeat, kongCode } = robbingKong;
      const meld = this.melds[kongSeat].find((m) => m.type === 'jiagang' && m.tiles[0]?.code === kongCode);

      if (chosenSeat && chosenDecision?.action === 'hu') {
        if (meld) {
          meld.type = 'pong';
          const idx = meld.tiles.findIndex((t) => t.uid === tile.uid);
          if (idx !== -1) meld.tiles.splice(idx, 1);
        }
        this.finishWithRon(chosenSeat, kongSeat, tile, true);
        return;
      }

      this.turnSeat = kongSeat;
      this.phase = 'playing_discard';
      const msg = `${SEAT_LABELS[kongSeat]} 加槓「${tile.label}」並補牌！`;
      this.callbacks.onSystemMessage(msg);
      this.drawSupplementAfterKong(kongSeat, tile, meld ? [...meld.tiles] : [tile], '加槓', msg);
      return;
    }

    if (!chosenSeat || !chosenDecision) {
      this.advanceToDraw(getNextSeat(discarderSeat));
      return;
    }

    // 被吃／碰／槓／胡的牌仍保留於出牌者牌河中，但標記為已領走並以不同顏色顯示
    if (chosenDecision.action === 'pass') {
      this.advanceToDraw(getNextSeat(discarderSeat));
      return;
    }
    const claimAction = chosenDecision.action;
    const discardPile = this.discards[discarderSeat];
    if (discardPile[discardPile.length - 1]?.uid === tile.uid) {
      discardPile[discardPile.length - 1] = {
        ...discardPile[discardPile.length - 1],
        claimedByAction: claimAction,
      };
    }
    this.lastDiscard = null;

    // 放入副露或胡牌手牌的副本維持乾淨牌面（不帶棄牌標記）
    const cleanTile: Tile = {
      uid: tile.uid,
      code: tile.code,
      suit: tile.suit,
      rank: tile.rank,
      label: tile.label,
    };

    if (chosenDecision.action === 'hu') {
      this.finishWithRon(chosenSeat, discarderSeat, cleanTile, false);
      return;
    }

    if (chosenDecision.action === 'pong') {
      const removed = this.removeTilesByCode(chosenSeat, cleanTile.code, 2);
      const meldTiles = sortTiles([...removed, cleanTile]);
      this.melds[chosenSeat].push({
        type: 'pong',
        tiles: meldTiles,
        fromSeat: discarderSeat,
        claimedTileUid: cleanTile.uid,
      });
      this.turnSeat = chosenSeat;
      this.phase = 'playing_discard';
      this.drawnTileUid[chosenSeat] = null;
      const msg = `${SEAT_LABELS[chosenSeat]} 碰「${cleanTile.label}」！`;
      this.setEvent('pong', msg, {
        seat: chosenSeat,
        tile: cleanTile,
        tiles: meldTiles,
        actionLabel: '碰',
      });
      this.callbacks.onSystemMessage(msg);
      this.callbacks.onStateChange();
      return;
    }

    if (chosenDecision.action === 'minggang') {
      const removed = this.removeTilesByCode(chosenSeat, cleanTile.code, 3);
      const meldTiles = sortTiles([...removed, cleanTile]);
      this.melds[chosenSeat].push({
        type: 'minggang',
        tiles: meldTiles,
        fromSeat: discarderSeat,
        claimedTileUid: cleanTile.uid,
      });
      this.turnSeat = chosenSeat;
      this.phase = 'playing_discard';
      const msg = `${SEAT_LABELS[chosenSeat]} 明槓「${cleanTile.label}」並補牌！`;
      this.callbacks.onSystemMessage(msg);
      this.drawSupplementAfterKong(chosenSeat, cleanTile, meldTiles, '明槓', msg);
      return;
    }

    if (chosenDecision.action === 'chi' && chosenDecision.chiConsumeCodes) {
      const [c1, c2] = chosenDecision.chiConsumeCodes;
      const t1 = this.removeTilesByCode(chosenSeat, c1, 1);
      const t2 = this.removeTilesByCode(chosenSeat, c2, 1);
      // 台灣麻將慣例：吃進來的那張牌固定放在 3 張順子的「正中間」
      const ownPair = sortTiles([...t1, ...t2]);
      const meldTiles = ownPair.length === 2 ? [ownPair[0], cleanTile, ownPair[1]] : sortTiles([...ownPair, cleanTile]);
      this.melds[chosenSeat].push({
        type: 'chi',
        tiles: meldTiles,
        fromSeat: discarderSeat,
        claimedTileUid: cleanTile.uid,
      });
      this.turnSeat = chosenSeat;
      this.phase = 'playing_discard';
      this.drawnTileUid[chosenSeat] = null;
      const msg = `${SEAT_LABELS[chosenSeat]} 吃「${cleanTile.label}」！`;
      this.setEvent('chi', msg, {
        seat: chosenSeat,
        tile: cleanTile,
        tiles: meldTiles,
        actionLabel: '吃',
      });
      this.callbacks.onSystemMessage(msg);
      this.callbacks.onStateChange();
    }
  }

  /** 依勝負結果更新連莊、輪莊與東南西北風圈 */
  private advanceDealerAndWindCircle(winnerSeat: SeatKey | null): void {
    if (winnerSeat === null || winnerSeat === this.dealerSeat) {
      // 流局或莊家胡牌 -> 連莊
      this.streak += 1;
      return;
    }

    // 閒家胡牌 -> 下莊，換下一家作莊
    this.streak = 0;
    if (this.dealerSeat === 'north') {
      if (this.windCircleIndex >= 3) {
        // 北風北局下莊 -> 完成一整將（東南西北四圈）！
        this.matchComplete = true;
      } else {
        this.windCircleIndex += 1;
        this.dealerSeat = 'east';
      }
    } else {
      this.dealerSeat = getNextSeat(this.dealerSeat);
    }
  }

  public declareZimo(seat: SeatKey): ActionResult {
    if (this.phase !== 'playing_discard' || this.turnSeat !== seat) {
      return { ok: false, error: '目前無法宣告自摸' };
    }
    if (this.hands[seat].some(isFlowerTile)) {
      return { ok: false, error: '請先補花' };
    }
    const hand = this.hands[seat];
    const canWin = canWinHand(
      hand.map((t) => t.code),
      this.melds[seat].length,
    );
    if (!canWin) {
      return { ok: false, error: '手牌尚未達胡牌條件' };
    }

    const winningTile = hand.find((t) => t.uid === this.drawnTileUid[seat]) ?? hand[hand.length - 1];
    const payout = calculateTaiwanMahjongPayout({
      winnerSeat: seat,
      isZimo: true,
      isKongBloom: this.lastDrawWasKongSupplement,
      dealerSeat: this.dealerSeat,
      windCircle: this.getCurrentWindCircle(),
      streak: this.streak,
      hand,
      winningTile,
      melds: this.melds[seat],
      flowers: this.flowers[seat],
      stakes: this.stakes,
      currentChips: this.chips,
    });

    this.chips = payout.chipsAfter;
    this.advanceDealerAndWindCircle(seat);

    const patterns = payout.displayTaiItems.map((it) => (it.tai > 0 ? `${it.name} +${it.tai}台` : it.name));

    this.phase = 'finished';
    this.result = {
      outcome: 'zimo',
      winnerSeat: seat,
      winningTile,
      patterns,
      taiItems: payout.displayTaiItems,
      totalTai: payout.displayTaiTotal,
      chipDeltas: payout.chipDeltas,
      chipsAfter: payout.chipsAfter,
      matchComplete: this.matchComplete,
      revealedHands: {
        east: sortTiles(this.hands.east),
        south: sortTiles(this.hands.south),
        west: sortTiles(this.hands.west),
        north: sortTiles(this.hands.north),
      },
    };

    const msg = `${SEAT_LABELS[seat]} 自摸胡牌「${winningTile?.label ?? ''}」（${payout.displayTaiTotal} 台，贏得 $${payout.chipDeltas[seat].toLocaleString()}）！`;
    this.setEvent('zimo', msg, { seat, tile: winningTile, actionLabel: '自摸' });
    this.callbacks.onSystemMessage(msg);
    this.callbacks.onStateChange();
    return { ok: true };
  }

  public declareSelfKong(seat: SeatKey, type: 'angang' | 'jiagang', code: TileCode): ActionResult {
    if (this.phase !== 'playing_discard' || this.turnSeat !== seat) {
      return { ok: false, error: '目前不是您的回合' };
    }
    if (this.tingSeats[seat]) {
      return { ok: false, error: '已宣告聽牌，手牌已鎖定無法開槓' };
    }
    if (this.hands[seat].some(isFlowerTile)) {
      return { ok: false, error: '請先補花' };
    }
    if (!this.canDrawSupplement()) {
      return { ok: false, error: '剩餘牌牆不足，無法開槓補牌' };
    }

    if (type === 'angang') {
      const matching = this.hands[seat].filter((t) => t.code === code);
      if (matching.length < 4) {
        return { ok: false, error: '手牌中不足 4 張相同牌，無法暗槓' };
      }
      const removed = this.removeTilesByCode(seat, code, 4);
      this.melds[seat].push({
        type: 'angang',
        tiles: removed,
      });
      const msg = `${SEAT_LABELS[seat]} 暗槓「${getTileLabel(code)}」並補牌！`;
      this.callbacks.onSystemMessage(msg);
      this.drawSupplementAfterKong(seat, removed[0], removed, '暗槓', msg);
      return { ok: true };
    }

    const pongMeld = this.melds[seat].find((m) => m.type === 'pong' && m.tiles[0]?.code === code);
    if (!pongMeld) {
      return { ok: false, error: '沒有對應的碰牌副露，無法加槓' };
    }
    const matching = this.hands[seat].filter((t) => t.code === code);
    if (matching.length < 1) {
      return { ok: false, error: '手牌中沒有第 4 張牌可加槓' };
    }
    const [extra] = this.removeTilesByCode(seat, code, 1);
    pongMeld.type = 'jiagang';
    pongMeld.tiles.push(extra);
    this.drawnTileUid[seat] = null;

    // 檢查其餘三家是否可以搶槓胡
    const eligibleRobbers: Partial<Record<SeatKey, ClaimOptionSet>> = {};
    let hasRobber = false;
    for (const other of SEAT_ORDER) {
      if (other === seat) continue;
      const otherCodes = this.hands[other].map((t) => t.code);
      if (canWinHand([...otherCodes, extra.code], this.melds[other].length)) {
        eligibleRobbers[other] = {
          canHu: true,
          canMinggang: false,
          canPong: false,
          chiOptions: [],
        };
        hasRobber = true;
      }
    }

    if (hasRobber) {
      const deadlineAt = Date.now() + CLAIM_TIMEOUT_MS;
      this.phase = 'claiming';
      this.claimWindow = {
        discarderSeat: seat,
        tile: extra,
        deadlineAt,
        eligible: eligibleRobbers,
        responses: {},
        timer: setTimeout(() => {
          this.resolveClaims(true);
        }, CLAIM_TIMEOUT_MS),
        robbingKong: {
          kongSeat: seat,
          kongCode: code,
        },
      };
      const warnMsg = `${SEAT_LABELS[seat]} 宣告加槓「${extra.label}」，等待他家確認是否搶槓胡！`;
      this.setEvent('discard', warnMsg, { seat, tile: extra });
      this.callbacks.onSystemMessage(warnMsg);
      this.callbacks.onStateChange();
      return { ok: true };
    }

    const msg = `${SEAT_LABELS[seat]} 加槓「${extra.label}」並補牌！`;
    this.callbacks.onSystemMessage(msg);
    this.drawSupplementAfterKong(seat, extra, [...pongMeld.tiles], '加槓', msg);
    return { ok: true };
  }

  private drawSupplementAfterKong(
    seat: SeatKey,
    kongTile: Tile,
    meldTiles: Tile[],
    actionLabel: string,
    kongMessage: string,
  ): void {
    if (this.wall.length <= MIN_WALL_REMAINING) {
      this.finishWithDraw();
      return;
    }

    const drawn = this.wall.pop()!;
    this.lastDrawWasKongSupplement = true;
    this.appendDrawnTileToRight(seat, drawn);
    this.setEvent('kong', kongMessage, {
      seat,
      tile: kongTile,
      tiles: meldTiles,
      actionLabel,
    });
    this.callbacks.onStateChange();
  }

  private advanceToDraw(seat: SeatKey): void {
    if (this.phase === 'finished') return;

    if (this.wall.length <= MIN_WALL_REMAINING) {
      this.finishWithDraw();
      return;
    }

    const drawn = this.wall.shift()!;
    this.lastDrawWasKongSupplement = false;
    this.turnSeat = seat;
    this.phase = 'playing_discard';
    this.appendDrawnTileToRight(seat, drawn);

    if (isFlowerTile(drawn)) {
      this.setEvent('draw', `${SEAT_LABELS[seat]} 摸到了花牌，等待補花`, { seat });
    } else {
      this.setEvent('draw', `輪到 ${SEAT_LABELS[seat]} 摸牌出牌`, { seat });
    }

    this.callbacks.onStateChange();

    // 若該玩家已宣告聽牌，啟動自動摸打（自摸時會停下給玩家按自摸）
    if (this.tingSeats[seat]) {
      this.scheduleAutoTingTurn(seat);
    }
  }

  private finishWithRon(
    winnerSeat: SeatKey,
    loserSeat: SeatKey,
    winningTile: Tile,
    isRobbingKong = false,
  ): void {
    const fullHand = sortTiles([...this.hands[winnerSeat], winningTile]);
    this.hands[winnerSeat] = fullHand;
    this.drawnTileUid[winnerSeat] = winningTile.uid;

    const payout = calculateTaiwanMahjongPayout({
      winnerSeat,
      loserSeat,
      isZimo: false,
      isRobbingKong,
      dealerSeat: this.dealerSeat,
      windCircle: this.getCurrentWindCircle(),
      streak: this.streak,
      hand: fullHand,
      winningTile,
      melds: this.melds[winnerSeat],
      flowers: this.flowers[winnerSeat],
      stakes: this.stakes,
      currentChips: this.chips,
    });

    this.chips = payout.chipsAfter;
    this.advanceDealerAndWindCircle(winnerSeat);

    const patterns = payout.displayTaiItems.map((it) => (it.tai > 0 ? `${it.name} +${it.tai}台` : it.name));

    this.phase = 'finished';
    this.result = {
      outcome: 'ron',
      winnerSeat,
      loserSeat,
      winningTile,
      patterns,
      taiItems: payout.displayTaiItems,
      totalTai: payout.displayTaiTotal,
      chipDeltas: payout.chipDeltas,
      chipsAfter: payout.chipsAfter,
      matchComplete: this.matchComplete,
      revealedHands: {
        east: sortTiles(this.hands.east),
        south: sortTiles(this.hands.south),
        west: sortTiles(this.hands.west),
        north: sortTiles(this.hands.north),
      },
    };

    const msg = isRobbingKong
      ? `${SEAT_LABELS[winnerSeat]} 搶槓胡了 ${SEAT_LABELS[loserSeat]} 的「${winningTile.label}」（${payout.displayTaiTotal} 台，贏得 $${payout.chipDeltas[winnerSeat].toLocaleString()}）！`
      : `${SEAT_LABELS[winnerSeat]} 胡了 ${SEAT_LABELS[loserSeat]} 打出的「${winningTile.label}」（${payout.displayTaiTotal} 台，贏得 $${payout.chipDeltas[winnerSeat].toLocaleString()}）！`;
    this.setEvent('hu', msg, {
      seat: winnerSeat,
      tile: winningTile,
      actionLabel: isRobbingKong ? '搶槓胡' : '胡牌',
    });
    this.callbacks.onSystemMessage(msg);
    this.callbacks.onStateChange();
  }

  private finishWithDraw(): void {
    this.clearTimers();
    this.claimWindow = null;
    this.phase = 'finished';
    this.advanceDealerAndWindCircle(null);

    this.result = {
      outcome: 'draw',
      patterns: ['海底留 16 張流局（無籌碼異動，莊家連莊）'],
      taiItems: [],
      totalTai: 0,
      chipDeltas: { east: 0, south: 0, west: 0, north: 0 },
      chipsAfter: { ...this.chips },
      matchComplete: false,
      revealedHands: {
        east: sortTiles(this.hands.east),
        south: sortTiles(this.hands.south),
        west: sortTiles(this.hands.west),
        north: sortTiles(this.hands.north),
      },
    };

    const msg = `牌牆剩餘 ${this.wall.length} 張，本局流局！（莊家 ${SEAT_LABELS[this.dealerSeat]} 連莊）`;
    this.setEvent('liuju', msg);
    this.callbacks.onSystemMessage(msg);
    this.callbacks.onStateChange();
  }

  private removeTilesByCode(seat: SeatKey, code: TileCode, count: number): Tile[] {
    const removed: Tile[] = [];
    const remaining: Tile[] = [];
    for (const t of this.hands[seat]) {
      if (t.code === code && removed.length < count) {
        removed.push(t);
      } else {
        remaining.push(t);
      }
    }
    this.hands[seat] = sortTiles(remaining);
    return removed;
  }

  public getClientState(viewerSeat: SeatKey | null): ClientGameState {
    const revealAll = this.phase === 'finished';

    const seatsState = {} as Record<SeatKey, ClientSeatGameState>;
    for (const s of SEAT_ORDER) {
      const canSeeHand = revealAll || (viewerSeat !== null && viewerSeat === s);
      const isSelf = viewerSeat !== null && viewerSeat === s;
      seatsState[s] = {
        seat: s,
        hand: canSeeHand ? [...this.hands[s]] : null,
        handCount: this.hands[s].length,
        drawnTileUid: canSeeHand ? this.drawnTileUid[s] : null,
        flowers: [...this.flowers[s]],
        melds: this.melds[s].map((m) => ({ ...m, tiles: [...m.tiles] })),
        discards: [...this.discards[s]],
        isTing: this.tingSeats[s],
        tingWaits: isSelf && this.tingSeats[s] ? [...this.tingWaits[s]] : null,
      };
    }

    let selfActions: SelfActionOptions | null = null;
    if (viewerSeat !== null) {
      if (this.phase === 'opening_flowers') {
        const pendingFlowers = this.hands[viewerSeat].filter(isFlowerTile);
        if (pendingFlowers.length > 0) {
          selfActions = {
            canZimo: false,
            angangCodes: [],
            jiagangCodes: [],
            pendingFlowers,
            tingOptions: [],
          };
        }
      } else if (this.phase === 'playing_discard' && viewerSeat === this.turnSeat) {
        const opts = getSelfActions(
          this.hands[viewerSeat],
          this.melds[viewerSeat],
          this.canDrawSupplement(),
          this.tingSeats[viewerSeat],
        );
        if (
          opts.pendingFlowers.length > 0 ||
          opts.canZimo ||
          opts.angangCodes.length > 0 ||
          opts.jiagangCodes.length > 0 ||
          opts.tingOptions.length > 0
        ) {
          selfActions = opts;
        }
      }
    }

    let claimPrompt: ClientClaimPrompt | null = null;
    if (this.phase === 'claiming' && this.claimWindow && viewerSeat !== null) {
      const opts = this.claimWindow.eligible[viewerSeat];
      if (opts) {
        claimPrompt = {
          discarderSeat: this.claimWindow.discarderSeat,
          tile: this.claimWindow.tile,
          deadlineAt: this.claimWindow.deadlineAt,
          options: opts,
          respondedAction: this.claimWindow.responses[viewerSeat]?.action ?? null,
          isRobbingKong: Boolean(this.claimWindow.robbingKong),
        };
      }
    }

    return {
      roundNumber: this.roundNumber,
      windCircle: this.getCurrentWindCircle(),
      windLabel: this.getWindLabel(),
      dealerSeat: this.dealerSeat,
      streak: this.streak,
      stakes: this.stakes,
      chips: { ...this.chips },
      matchComplete: this.matchComplete,
      phase: this.phase,
      turnSeat: this.turnSeat,
      seatDice: this.seatDiceState
        ? {
            ...this.seatDiceState,
            dice: this.seatDiceState.dice ? [...this.seatDiceState.dice] : null,
            pickOrder: [...this.seatDiceState.pickOrder],
            participants: {
              east: { ...this.seatDiceState.participants.east },
              south: { ...this.seatDiceState.participants.south },
              west: { ...this.seatDiceState.participants.west },
              north: { ...this.seatDiceState.participants.north },
            },
            cards: this.seatDiceState.cards.map((c) => ({ ...c })),
          }
        : null,
      openingFlowerSeats: this.phase === 'opening_flowers' ? this.getSeatsWithFlowers() : [],
      wallRemaining: this.wall.length,
      playableRemaining: Math.max(0, this.wall.length - MIN_WALL_REMAINING),
      seats: seatsState,
      lastDiscard: this.lastDiscard,
      lastEvent: this.lastEvent,
      selfActions,
      claimPrompt,
      claimDeadlineAt: this.claimWindow?.deadlineAt ?? null,
      result: this.result,
      bankruptSeats: this.getBankruptSeats(),
      pendingLoans: [...this.pendingLoans],
    };
  }
}
