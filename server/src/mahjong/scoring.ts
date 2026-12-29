import { SEAT_ORDER, type SeatKey, type StakesConfig } from '../types.js';
import { canWinHand, type Meld } from './rules.js';
import { getTileInfo, type Tile, type TileCode } from './tiles.js';

export interface TaiBreakdownItem {
  name: string;
  tai: number;
}

export interface PayoutSummary {
  /** 基礎牌型台數明細（不含因他家為莊家而個別加計的莊家台） */
  baseTaiItems: TaiBreakdownItem[];
  baseTaiTotal: number;
  /** 若放槍胡且涉莊家，或自摸贏家是莊家，則直接併入顯示的總台數 */
  displayTaiItems: TaiBreakdownItem[];
  displayTaiTotal: number;
  /** 各座位本局金額異動（正數代表贏錢，負數代表輸錢） */
  chipDeltas: Record<SeatKey, number>;
  /** 結算後各座位最新籌碼餘額 */
  chipsAfter: Record<SeatKey, number>;
}

const SEAT_WIND_CODE: Record<SeatKey, TileCode> = {
  east: 'E',
  south: 'S',
  west: 'W',
  north: 'N',
};

const SEAT_WIND_NAME: Record<SeatKey, string> = {
  east: '東',
  south: '南',
  west: '西',
  north: '北',
};

const SEAT_FLOWER_INDEX: Record<SeatKey, number> = {
  east: 1,
  south: 2,
  west: 3,
  north: 4,
};

const ALL_STANDARD_CODES: TileCode[] = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  'E', 'S', 'W', 'N', 'C', 'F', 'B',
];

/** 判斷是否為「獨聽」（移除胡牌張後，僅唯一一種牌可以胡） */
function isSingleWait(fullHand: Tile[], winningTile: Tile | undefined, meldCount: number): boolean {
  if (!winningTile) return false;
  const codes = fullHand.map((t) => t.code);
  const idx = codes.indexOf(winningTile.code);
  if (idx === -1) return false;
  const waiting16 = [...codes.slice(0, idx), ...codes.slice(idx + 1)];

  let winWays = 0;
  for (const candidate of ALL_STANDARD_CODES) {
    if (canWinHand([...waiting16, candidate], meldCount)) {
      winWays += 1;
      if (winWays > 1) return false;
    }
  }
  return winWays === 1;
}

/** 統計手牌與副露中的字牌刻子（>=3 張）與字牌對子（=2 張） */
function analyzeHonorGroups(hand: Tile[], melds: Meld[]): { triplets: Set<TileCode>; pairs: Set<TileCode> } {
  const triplets = new Set<TileCode>();
  const pairs = new Set<TileCode>();

  for (const m of melds) {
    const code = m.tiles[0]?.code;
    if (!code) continue;
    const info = getTileInfo(code);
    if (info.suit === 'wind' || info.suit === 'dragon') {
      triplets.add(code);
    }
  }

  const freq = new Map<TileCode, number>();
  for (const t of hand) {
    if (t.suit === 'wind' || t.suit === 'dragon') {
      freq.set(t.code, (freq.get(t.code) ?? 0) + 1);
    }
  }
  for (const [code, count] of freq.entries()) {
    if (count >= 3) triplets.add(code);
    else if (count === 2) pairs.add(code);
  }

  return { triplets, pairs };
}

/** 判斷手牌是否全數為刻子／槓子（碰碰胡） */
function isAllTripletsHand(hand: Tile[], melds: Meld[]): boolean {
  if (melds.some((m) => m.type === 'chi')) return false;
  const freq = new Map<TileCode, number>();
  for (const t of hand) {
    freq.set(t.code, (freq.get(t.code) ?? 0) + 1);
  }
  let pairs = 0;
  for (const count of freq.values()) {
    if (count === 2) pairs += 1;
    else if (count !== 3) return false;
  }
  return pairs === 1;
}

/**
 * 台灣 16 張麻將完整算台與底台金額結算
 */
export function calculateTaiwanMahjongPayout(params: {
  winnerSeat: SeatKey;
  loserSeat?: SeatKey;
  isZimo: boolean;
  isRobbingKong?: boolean;
  isKongBloom?: boolean;
  dealerSeat: SeatKey;
  windCircle: SeatKey;
  streak: number;
  hand: Tile[];
  winningTile?: Tile;
  melds: Meld[];
  flowers: Tile[];
  stakes: StakesConfig;
  currentChips: Record<SeatKey, number>;
}): PayoutSummary {
  const {
    winnerSeat,
    loserSeat,
    isZimo,
    isRobbingKong,
    isKongBloom,
    dealerSeat,
    windCircle,
    streak,
    hand,
    winningTile,
    melds,
    flowers,
    stakes,
    currentChips,
  } = params;

  const baseItems: TaiBreakdownItem[] = [];
  const hasOpenMeld = melds.some((m) => m.type !== 'angang');

  // 1. 門清 / 自摸 / 門清一摸三
  if (!hasOpenMeld) {
    if (isZimo) {
      baseItems.push({ name: '門清一摸三', tai: 3 });
    } else {
      baseItems.push({ name: '門清', tai: 1 });
    }
  } else if (isZimo) {
    baseItems.push({ name: '自摸', tai: 1 });
  }

  // 2. 特殊胡法
  if (isRobbingKong) baseItems.push({ name: '搶槓胡', tai: 1 });
  if (isKongBloom) baseItems.push({ name: '槓上開花', tai: 1 });

  const openMeldCount = melds.filter((m) => m.type !== 'angang').length;
  if (!isZimo && openMeldCount === 5) {
    baseItems.push({ name: '全求人', tai: 2 });
  }

  const singleWait = isSingleWait(hand, winningTile, melds.length);
  if (singleWait) {
    baseItems.push({ name: '獨聽', tai: 1 });
  }

  // 3. 花牌計算（正花每張 +1、四季/四君子花槓 +2、八仙過海 +8）
  const seasonFlowers = flowers.filter((f) => f.rank >= 1 && f.rank <= 4);
  const plantFlowers = flowers.filter((f) => f.rank >= 5 && f.rank <= 8);
  if (flowers.length === 8) {
    baseItems.push({ name: '八仙過海', tai: 8 });
  } else {
    if (seasonFlowers.length === 4) baseItems.push({ name: '春夏秋冬（花槓）', tai: 2 });
    if (plantFlowers.length === 4) baseItems.push({ name: '梅蘭竹菊（花槓）', tai: 2 });
    const myFlowerIdx = SEAT_FLOWER_INDEX[winnerSeat];
    const matchingFlowers = flowers.filter((f) => (f.rank <= 4 ? f.rank : f.rank - 4) === myFlowerIdx);
    if (matchingFlowers.length > 0) {
      baseItems.push({
        name: `正花（${matchingFlowers.map((f) => f.label).join('、')}）`,
        tai: matchingFlowers.length,
      });
    }
  }

  // 4. 字牌大台（大小四喜、大小三元）與圈風／門風／三元刻
  const { triplets, pairs } = analyzeHonorGroups(hand, melds);
  const windCodes: TileCode[] = ['E', 'S', 'W', 'N'];
  const dragonCodes: TileCode[] = ['C', 'F', 'B'];

  const windTripletCount = windCodes.filter((c) => triplets.has(c)).length;
  const windPairCount = windCodes.filter((c) => pairs.has(c)).length;
  const dragonTripletCount = dragonCodes.filter((c) => triplets.has(c)).length;
  const dragonPairCount = dragonCodes.filter((c) => pairs.has(c)).length;

  let countedBigWinds = false;
  if (windTripletCount === 4) {
    baseItems.push({ name: '大四喜', tai: 16 });
    countedBigWinds = true;
  } else if (windTripletCount === 3 && windPairCount === 1) {
    baseItems.push({ name: '小四喜', tai: 8 });
    countedBigWinds = true;
  }

  if (!countedBigWinds) {
    const circleCode = SEAT_WIND_CODE[windCircle];
    const seatCode = SEAT_WIND_CODE[winnerSeat];
    if (triplets.has(circleCode)) {
      baseItems.push({ name: `圈風刻（${SEAT_WIND_NAME[windCircle]}）`, tai: 1 });
    }
    if (triplets.has(seatCode)) {
      baseItems.push({ name: `門風刻（${SEAT_WIND_NAME[winnerSeat]}）`, tai: 1 });
    }
  }

  if (dragonTripletCount === 3) {
    baseItems.push({ name: '大三元', tai: 8 });
  } else if (dragonTripletCount === 2 && dragonPairCount === 1) {
    baseItems.push({ name: '小三元', tai: 4 });
  } else {
    if (triplets.has('C')) baseItems.push({ name: '紅中刻', tai: 1 });
    if (triplets.has('F')) baseItems.push({ name: '青發刻', tai: 1 });
    if (triplets.has('B')) baseItems.push({ name: '白板刻', tai: 1 });
  }

  // 5. 花色大台與碰碰胡／平胡
  const allTiles = [...hand, ...melds.flatMap((m) => m.tiles)];
  const suits = new Set(allTiles.map((t) => t.suit));
  const numberSuits = ['wan', 'tong', 'tiao'].filter((s) => suits.has(s as Tile['suit']));
  const hasHonors = suits.has('wind') || suits.has('dragon');

  if (numberSuits.length === 0 && hasHonors) {
    baseItems.push({ name: '字一色', tai: 8 });
  } else if (numberSuits.length === 1 && !hasHonors) {
    baseItems.push({ name: '清一色', tai: 8 });
  } else if (numberSuits.length === 1 && hasHonors) {
    baseItems.push({ name: '混一色', tai: 4 });
  }

  const allTriplets = isAllTripletsHand(hand, melds);
  if (allTriplets) {
    baseItems.push({ name: '碰碰胡', tai: 4 });
  } else if (
    !isZimo &&
    !singleWait &&
    flowers.length === 0 &&
    !hasHonors &&
    melds.every((m) => m.type === 'chi')
  ) {
    // 簡易平胡判定：無花無字無刻非自摸非獨聽
    const freq = new Map<TileCode, number>();
    for (const t of hand) freq.set(t.code, (freq.get(t.code) ?? 0) + 1);
    const hasConcealedTriplet = Array.from(freq.values()).some((c) => c >= 3);
    if (!hasConcealedTriplet) {
      baseItems.push({ name: '平胡', tai: 2 });
    }
  }

  const baseTaiTotal = baseItems.reduce((sum, item) => sum + item.tai, 0);

  // 6. 莊家與連莊台數（台灣麻將：莊家 1 台 + 連 N 拉 N = 2*N 台）
  const dealerBonusItems: TaiBreakdownItem[] = [{ name: '莊家', tai: 1 }];
  if (streak > 0) {
    dealerBonusItems.push({ name: `連 ${streak} 拉 ${streak}`, tai: streak * 2 });
  }
  const dealerBonusTai = 1 + streak * 2;

  // 計算各家加減金額
  const chipDeltas: Record<SeatKey, number> = { east: 0, south: 0, west: 0, north: 0 };
  const displayTaiItems: TaiBreakdownItem[] = [...baseItems];

  const winnerIsDealer = winnerSeat === dealerSeat;

  if (isZimo) {
    // 自摸：三家皆付錢；若贏家是莊家三家都加莊台；若贏家是閒家僅莊家多付莊台
    if (winnerIsDealer) {
      displayTaiItems.push(...dealerBonusItems);
    }

    let totalWinMoney = 0;
    for (const payer of SEAT_ORDER) {
      if (payer === winnerSeat) continue;
      const payerInvolvedDealer = winnerIsDealer || payer === dealerSeat;
      const taiForPayer = baseTaiTotal + (payerInvolvedDealer ? dealerBonusTai : 0);
      const amount = stakes.base + taiForPayer * stakes.tai;
      chipDeltas[payer] = -amount;
      totalWinMoney += amount;
    }
    chipDeltas[winnerSeat] = totalWinMoney;
  } else if (loserSeat) {
    // 放槍胡：放槍者獨付；只要贏家或放槍者其中之一是莊家即加莊家／連莊台
    const involvedDealer = winnerIsDealer || loserSeat === dealerSeat;
    if (involvedDealer) {
      displayTaiItems.push(...dealerBonusItems);
    }
    const finalTai = baseTaiTotal + (involvedDealer ? dealerBonusTai : 0);
    const amount = stakes.base + finalTai * stakes.tai;
    chipDeltas[loserSeat] = -amount;
    chipDeltas[winnerSeat] = amount;
  }

  if (displayTaiItems.length === 0) {
    displayTaiItems.push({ name: '屁胡（無台，僅算底）', tai: 0 });
  }

  const displayTaiTotal = displayTaiItems.reduce((sum, item) => sum + item.tai, 0);

  const chipsAfter: Record<SeatKey, number> = {
    east: currentChips.east + chipDeltas.east,
    south: currentChips.south + chipDeltas.south,
    west: currentChips.west + chipDeltas.west,
    north: currentChips.north + chipDeltas.north,
  };

  return {
    baseTaiItems: baseItems,
    baseTaiTotal,
    displayTaiItems,
    displayTaiTotal,
    chipDeltas,
    chipsAfter,
  };
}
