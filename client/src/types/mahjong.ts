import type { LoanRequest, SeatKey, StakesConfig } from './lobby';

export type TileSuit = 'wan' | 'tong' | 'tiao' | 'wind' | 'dragon' | 'flower';

export type TileCode =
  | '1m' | '2m' | '3m' | '4m' | '5m' | '6m' | '7m' | '8m' | '9m'
  | '1p' | '2p' | '3p' | '4p' | '5p' | '6p' | '7p' | '8p' | '9p'
  | '1s' | '2s' | '3s' | '4s' | '5s' | '6s' | '7s' | '8s' | '9s'
  | 'E' | 'S' | 'W' | 'N'
  | 'C' | 'F' | 'B'
  | 'f1' | 'f2' | 'f3' | 'f4' | 'f5' | 'f6' | 'f7' | 'f8';

export type DiscardClaimTag = 'chi' | 'pong' | 'minggang' | 'hu';

export interface Tile {
  uid: string;
  code: TileCode;
  suit: TileSuit;
  rank: number;
  label: string;
  claimedByAction?: DiscardClaimTag;
}

export type MeldType = 'chi' | 'pong' | 'minggang' | 'angang' | 'jiagang';

export interface Meld {
  type: MeldType;
  tiles: Tile[];
  fromSeat?: SeatKey;
  claimedTileUid?: string;
}

export interface ChiOption {
  consumeCodes: [TileCode, TileCode];
  displayCodes: [TileCode, TileCode, TileCode];
}

export interface ClaimOptionSet {
  canHu: boolean;
  canMinggang: boolean;
  canPong: boolean;
  chiOptions: ChiOption[];
}

export interface TingDiscardOption {
  discardCode: TileCode;
  waits: TileCode[];
}

export interface SelfActionOptions {
  canZimo: boolean;
  angangCodes: TileCode[];
  jiagangCodes: TileCode[];
  pendingFlowers: Tile[];
  tingOptions: TingDiscardOption[];
}

export type ClaimActionType = 'pass' | 'chi' | 'pong' | 'minggang' | 'hu';

export interface ClaimDecision {
  action: ClaimActionType;
  chiConsumeCodes?: [TileCode, TileCode];
}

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

export interface TaiBreakdownItem {
  name: string;
  tai: number;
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
  isTing: boolean;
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
  /** 籌碼 <= 0 破產的座位，需借款或離桌才能進入下一局 */
  bankruptSeats: SeatKey[];
  /** 等待回應中的借款請求 */
  pendingLoans: LoanRequest[];
}

const CODE_LABEL_MAP: Record<TileCode, string> = {
  '1m': '一萬', '2m': '二萬', '3m': '三萬', '4m': '四萬', '5m': '五萬',
  '6m': '六萬', '7m': '七萬', '8m': '八萬', '9m': '九萬',
  '1p': '一筒', '2p': '二筒', '3p': '三筒', '4p': '四筒', '5p': '五筒',
  '6p': '六筒', '7p': '七筒', '8p': '八筒', '9p': '九筒',
  '1s': '一條', '2s': '二條', '3s': '三條', '4s': '四條', '5s': '五條',
  '6s': '六條', '7s': '七條', '8s': '八條', '9s': '九條',
  E: '東', S: '南', W: '西', N: '北',
  C: '中', F: '發', B: '白',
  f1: '春', f2: '夏', f3: '秋', f4: '冬',
  f5: '梅', f6: '蘭', f7: '竹', f8: '菊',
};

export function getCodeLabel(code: TileCode): string {
  return CODE_LABEL_MAP[code] ?? code;
}
