import type { SeatKey } from '../types.js';
import { SEAT_ORDER } from '../types.js';
import {
  getTileInfo,
  isSuitedCode,
  makeSuitedCode,
  sortTileCodes,
  type Tile,
  type TileCode,
} from './tiles.js';

export type MeldType = 'chi' | 'pong' | 'minggang' | 'angang' | 'jiagang';

export interface Meld {
  type: MeldType;
  tiles: Tile[];
  fromSeat?: SeatKey;
  /** 被吃／碰／明槓的那張來源牌 UID（吃牌時固定擺於中間並可高亮區分） */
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

const ALL_STANDARD_CODES: TileCode[] = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  'E', 'S', 'W', 'N', 'C', 'F', 'B',
];

/** 計算 16 張（或 3k+1 張）手牌目前聽哪幾種牌 */
export function getWinningWaits(handCodes: TileCode[], meldCount: number): TileCode[] {
  const expected = (5 - meldCount) * 3 + 1;
  if (handCodes.length !== expected) return [];
  const waits: TileCode[] = [];
  for (const candidate of ALL_STANDARD_CODES) {
    if (canWinHand([...handCodes, candidate], meldCount)) {
      waits.push(candidate);
    }
  }
  return sortTileCodes(waits);
}

/** 檢查 17 張（或 3k+2 張）手牌打出哪些牌可進入聽牌，並列出對應聽的牌 */
export function getTingDiscardOptions(hand: Tile[], melds: Meld[]): TingDiscardOption[] {
  const codes = hand.map((t) => t.code);
  const tried = new Set<TileCode>();
  const options: TingDiscardOption[] = [];

  for (let i = 0; i < codes.length; i += 1) {
    const code = codes[i];
    if (tried.has(code)) continue;
    tried.add(code);

    const remaining = [...codes.slice(0, i), ...codes.slice(i + 1)];
    const waits = getWinningWaits(remaining, melds.length);
    if (waits.length > 0) {
      options.push({ discardCode: code, waits });
    }
  }

  return options;
}

export function getNextSeat(seat: SeatKey): SeatKey {
  const idx = SEAT_ORDER.indexOf(seat);
  return SEAT_ORDER[(idx + 1) % SEAT_ORDER.length];
}

export function getSeatDistance(fromSeat: SeatKey, targetSeat: SeatKey): number {
  const fromIdx = SEAT_ORDER.indexOf(fromSeat);
  const targetIdx = SEAT_ORDER.indexOf(targetSeat);
  return (targetIdx - fromIdx + SEAT_ORDER.length) % SEAT_ORDER.length;
}

/** 檢查單一花色（rank 1..9）的牌數陣列能否完全拆分為順子與刻子 */
function canFormSuitedMelds(counts: number[]): boolean {
  let first = -1;
  for (let r = 1; r <= 9; r += 1) {
    if (counts[r] > 0) {
      first = r;
      break;
    }
  }
  if (first === -1) return true;

  // 優先嘗試拆刻子
  if (counts[first] >= 3) {
    counts[first] -= 3;
    if (canFormSuitedMelds(counts)) {
      counts[first] += 3;
      return true;
    }
    counts[first] += 3;
  }

  // 嘗試拆順子
  if (first <= 7 && counts[first + 1] > 0 && counts[first + 2] > 0) {
    counts[first] -= 1;
    counts[first + 1] -= 1;
    counts[first + 2] -= 1;
    if (canFormSuitedMelds(counts)) {
      counts[first] += 1;
      counts[first + 1] += 1;
      counts[first + 2] += 1;
      return true;
    }
    counts[first] += 1;
    counts[first + 1] += 1;
    counts[first + 2] += 1;
  }

  return false;
}

/**
 * 台灣 16 張麻將標準胡牌判定：
 * 副露數 meldCount + 手牌組成面子數 = 5 組面子，外加 1 對眼（共 (5 - meldCount) * 3 + 2 張手牌）
 */
export function canWinHand(handCodes: TileCode[], meldCount: number): boolean {
  const expectedLength = (5 - meldCount) * 3 + 2;
  if (expectedLength < 2 || handCodes.length !== expectedLength) {
    return false;
  }

  const freq = new Map<TileCode, number>();
  for (const code of handCodes) {
    const info = getTileInfo(code);
    if (info.suit === 'flower') return false;
    freq.set(code, (freq.get(code) ?? 0) + 1);
  }

  const candidates = Array.from(freq.keys());
  for (const pairCode of candidates) {
    const pairCount = freq.get(pairCode) ?? 0;
    if (pairCount < 2) continue;

    freq.set(pairCode, pairCount - 2);

    // 1. 檢查字牌（風牌、三元牌）只能全數為刻子（3 的倍數）
    let honorsValid = true;
    const wan = new Array<number>(10).fill(0);
    const tong = new Array<number>(10).fill(0);
    const tiao = new Array<number>(10).fill(0);

    for (const [code, count] of freq.entries()) {
      if (count === 0) continue;
      const info = getTileInfo(code);
      if (info.suit === 'wind' || info.suit === 'dragon') {
        if (count % 3 !== 0) {
          honorsValid = false;
          break;
        }
      } else if (info.suit === 'wan') {
        wan[info.rank] = count;
      } else if (info.suit === 'tong') {
        tong[info.rank] = count;
      } else if (info.suit === 'tiao') {
        tiao[info.rank] = count;
      }
    }

    if (
      honorsValid &&
      canFormSuitedMelds(wan) &&
      canFormSuitedMelds(tong) &&
      canFormSuitedMelds(tiao)
    ) {
      freq.set(pairCode, pairCount);
      return true;
    }

    freq.set(pairCode, pairCount);
  }

  return false;
}

/** 檢查輪到自己出牌時可執行的補花、自摸、暗槓、加槓與報聽 */
export function getSelfActions(
  hand: Tile[],
  melds: Meld[],
  canDrawSupplement: boolean,
  isTing = false,
): SelfActionOptions {
  const pendingFlowers = hand.filter((t) => t.suit === 'flower');
  // 尚有花牌未補時，優先要求玩家補花
  if (pendingFlowers.length > 0) {
    return {
      canZimo: false,
      angangCodes: [],
      jiagangCodes: [],
      pendingFlowers,
      tingOptions: [],
    };
  }

  const codes = hand.map((t) => t.code);
  const canZimo = canWinHand(codes, melds.length);

  // 已報聽（鎖定手牌）：只能自摸，不能再換牌／暗槓／加槓或重複報聽
  if (isTing) {
    return {
      canZimo,
      angangCodes: [],
      jiagangCodes: [],
      pendingFlowers: [],
      tingOptions: [],
    };
  }

  const freq = new Map<TileCode, number>();
  for (const code of codes) {
    freq.set(code, (freq.get(code) ?? 0) + 1);
  }

  const angangCodes: TileCode[] = [];
  const jiagangCodes: TileCode[] = [];

  if (canDrawSupplement) {
    for (const [code, count] of freq.entries()) {
      if (count === 4) {
        angangCodes.push(code);
      }
    }

    const pongCodes = new Set<TileCode>();
    for (const meld of melds) {
      if (meld.type === 'pong' && meld.tiles[0]) {
        pongCodes.add(meld.tiles[0].code);
      }
    }
    for (const code of pongCodes) {
      if ((freq.get(code) ?? 0) >= 1) {
        jiagangCodes.push(code);
      }
    }
  }

  const tingOptions = getTingDiscardOptions(hand, melds);

  return {
    canZimo,
    angangCodes: sortTileCodes(angangCodes),
    jiagangCodes: sortTileCodes(jiagangCodes),
    pendingFlowers: [],
    tingOptions,
  };
}

/** 檢查他家打出一張牌時，目標座位可執行的吃、碰、明槓、胡 */
export function getClaimOptionsForSeat(
  seat: SeatKey,
  discarderSeat: SeatKey,
  discardTile: Tile,
  hand: Tile[],
  melds: Meld[],
  canDrawSupplement: boolean,
  isTing = false,
): ClaimOptionSet | null {
  if (seat === discarderSeat) return null;

  const handCodes = hand.map((t) => t.code);
  const canHu = canWinHand([...handCodes, discardTile.code], melds.length);

  // 已聽牌鎖定手牌時，僅能胡牌，不能再吃／碰／明槓破壞聽牌
  if (isTing) {
    if (!canHu) return null;
    return {
      canHu: true,
      canMinggang: false,
      canPong: false,
      chiOptions: [],
    };
  }

  const sameCount = handCodes.filter((c) => c === discardTile.code).length;
  const isFromPrevSeat = seat === getNextSeat(discarderSeat);
  // 台灣麻將規則：上家打出的牌不能明槓（僅對家與下家可明槓；上家仍可吃、碰、胡）
  const canMinggang = !isFromPrevSeat && canDrawSupplement && sameCount >= 3;
  const canPong = sameCount >= 2;

  const chiOptions: ChiOption[] = [];
  if (seat === getNextSeat(discarderSeat) && isSuitedCode(discardTile.code)) {
    const info = getTileInfo(discardTile.code);
    const suit = info.suit as 'wan' | 'tong' | 'tiao';
    const r = info.rank;
    const codeSet = new Set(handCodes);

    const patterns: Array<[number, number]> = [
      [r - 2, r - 1],
      [r - 1, r + 1],
      [r + 1, r + 2],
    ];

    for (const [a, b] of patterns) {
      if (a < 1 || b > 9) continue;
      const cA = makeSuitedCode(suit, a);
      const cB = makeSuitedCode(suit, b);
      if (codeSet.has(cA) && codeSet.has(cB)) {
        const display = sortTileCodes([cA, cB, discardTile.code]) as [TileCode, TileCode, TileCode];
        chiOptions.push({
          consumeCodes: [cA, cB],
          displayCodes: display,
        });
      }
    }
  }

  if (!canHu && !canMinggang && !canPong && chiOptions.length === 0) {
    return null;
  }

  return {
    canHu,
    canMinggang,
    canPong,
    chiOptions,
  };
}

/** 簡易牌型標籤（供結算視窗顯示參考） */
export function describeWinPatterns(params: {
  isZimo: boolean;
  isRobbingKong?: boolean;
  isKongBloom?: boolean;
  isDealer: boolean;
  streak: number;
  hand: Tile[];
  melds: Meld[];
  flowers: Tile[];
}): string[] {
  const patterns: string[] = [];
  const { isZimo, isRobbingKong, isKongBloom, isDealer, streak, hand, melds, flowers } = params;

  if (isRobbingKong) {
    patterns.push('搶槓胡');
  }
  if (isKongBloom) {
    patterns.push('槓上開花');
  }

  const hasOpenMeld = melds.some((m) => m.type !== 'angang');
  if (!hasOpenMeld) {
    patterns.push(isZimo ? '門清一摸三' : '門清');
  } else if (isZimo) {
    patterns.push('自摸');
  }

  if (isDealer) {
    patterns.push(streak > 0 ? `莊家連 ${streak} 拉 ${streak}` : '莊家');
  }

  const allTiles = [...hand, ...melds.flatMap((m) => m.tiles)];
  const suits = new Set(allTiles.map((t) => t.suit));
  const numberSuits = ['wan', 'tong', 'tiao'].filter((s) => suits.has(s as Tile['suit']));
  const hasHonors = suits.has('wind') || suits.has('dragon');

  if (numberSuits.length === 0 && hasHonors) {
    patterns.push('字一色');
  } else if (numberSuits.length === 1 && !hasHonors) {
    patterns.push('清一色');
  } else if (numberSuits.length === 1 && hasHonors) {
    patterns.push('混一色');
  }

  // 檢查是否全部為刻子／槓子（碰碰胡）
  const hasChiMeld = melds.some((m) => m.type === 'chi');
  if (!hasChiMeld) {
    const freq = new Map<TileCode, number>();
    for (const t of hand) {
      freq.set(t.code, (freq.get(t.code) ?? 0) + 1);
    }
    let pairs = 0;
    let allTriplets = true;
    for (const count of freq.values()) {
      if (count === 2) pairs += 1;
      else if (count !== 3) allTriplets = false;
    }
    if (allTriplets && pairs === 1) {
      patterns.push('碰碰胡');
    }
  }

  if (flowers.length > 0) {
    patterns.push(`花牌 × ${flowers.length}`);
  }

  if (patterns.length === 0) {
    patterns.push('平胡基本牌型');
  }

  return patterns;
}
