import { SEAT_ORDER, type BotDifficulty, type SeatKey } from '../types.js';
import type { ClaimDecision, ClientGameState } from './engine.js';
import { getTileInfo, isSuitedCode, makeSuitedCode, type Tile, type TileCode } from './tiles.js';

const ALL_STANDARD_CODES: TileCode[] = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  'E', 'S', 'W', 'N', 'C', 'F', 'B',
];

export type BotSelfTurnAction =
  | { type: 'zimo' }
  | { type: 'self_kong'; kongType: 'angang' | 'jiagang'; code: TileCode }
  | { type: 'discard'; tileUid: string };

/**
 * 針對單一花色（counts[1..9]）尋找所有最優的 (完整面子數, 搭子數) 組合。
 * 採剪枝回溯，僅處理 9 格陣列，運算時間小於 0.05ms。
 */
function extractSuitBestPairs(counts: number[]): Array<[number, number]> {
  const bestByMelds = new Map<number, number>();

  const dfs = (idx: number, melds: number, protos: number) => {
    let i = idx;
    while (i <= 9 && counts[i] === 0) i += 1;

    if (i > 9) {
      const prev = bestByMelds.get(melds);
      if (prev === undefined || protos > prev) {
        bestByMelds.set(melds, protos);
      }
      return;
    }

    // 1. 拆刻子
    if (counts[i] >= 3) {
      counts[i] -= 3;
      dfs(i, melds + 1, protos);
      counts[i] += 3;
    }

    // 2. 拆順子
    if (i <= 7 && counts[i + 1] > 0 && counts[i + 2] > 0) {
      counts[i] -= 1;
      counts[i + 1] -= 1;
      counts[i + 2] -= 1;
      dfs(i, melds + 1, protos);
      counts[i] += 1;
      counts[i + 1] += 1;
      counts[i + 2] += 1;
    }

    // 3. 拆對子搭子
    if (counts[i] >= 2) {
      counts[i] -= 2;
      dfs(i, melds, protos + 1);
      counts[i] += 2;
    }

    // 4. 拆兩面／邊張搭子 (i, i+1)
    if (i <= 8 && counts[i + 1] > 0) {
      counts[i] -= 1;
      counts[i + 1] -= 1;
      dfs(i, melds, protos + 1);
      counts[i] += 1;
      counts[i + 1] += 1;
    }

    // 5. 拆坎張搭子 (i, i+2)
    if (i <= 7 && counts[i + 2] > 0) {
      counts[i] -= 1;
      counts[i + 2] -= 1;
      dfs(i, melds, protos + 1);
      counts[i] += 1;
      counts[i + 2] += 1;
    }

    // 6. 略過此孤張
    const saved = counts[i];
    counts[i] = 0;
    dfs(i + 1, melds, protos);
    counts[i] = saved;
  };

  dfs(1, 0, 0);
  return Array.from(bestByMelds.entries());
}

/**
 * 計算台灣 16 張麻將「向聽數 (shanten)」：
 * -1 = 已胡牌、0 = 聽牌、1 = 一向聽 ...
 * 僅使用電腦自己的手牌與副露數，絕不讀取他家資訊。
 */
export function calculateShanten16(handCodes: TileCode[], meldCount: number): number {
  const neededMelds = Math.max(0, 5 - meldCount);
  const freq = new Map<TileCode, number>();
  for (const code of handCodes) {
    const info = getTileInfo(code);
    if (info.suit === 'flower') continue;
    freq.set(code, (freq.get(code) ?? 0) + 1);
  }

  let bestShanten = neededMelds * 2;

  const evaluateWithoutEye = (hasEye: number) => {
    const wan = new Array<number>(10).fill(0);
    const tong = new Array<number>(10).fill(0);
    const tiao = new Array<number>(10).fill(0);
    let honorMelds = 0;
    let honorProtos = 0;

    for (const [code, count] of freq.entries()) {
      if (count <= 0) continue;
      const info = getTileInfo(code);
      if (info.suit === 'wan') wan[info.rank] = count;
      else if (info.suit === 'tong') tong[info.rank] = count;
      else if (info.suit === 'tiao') tiao[info.rank] = count;
      else if (info.suit === 'wind' || info.suit === 'dragon') {
        if (count >= 3) {
          honorMelds += 1;
        } else if (count === 2) {
          honorProtos += 1;
        }
      }
    }

    const wPairs = extractSuitBestPairs(wan);
    const pPairs = extractSuitBestPairs(tong);
    const sPairs = extractSuitBestPairs(tiao);

    for (const [wm, wp] of wPairs) {
      for (const [pm, pp] of pPairs) {
        for (const [sm, sp] of sPairs) {
          const totalM = Math.min(neededMelds, wm + pm + sm + honorMelds);
          const totalP = wp + pp + sp + honorProtos;
          const usableP = Math.min(totalP, neededMelds - totalM);
          const shanten = 2 * neededMelds - 2 * totalM - usableP - hasEye;
          if (shanten < bestShanten) {
            bestShanten = shanten;
          }
        }
      }
    }
  };

  // 不選眼
  evaluateWithoutEye(0);

  // 嘗試將任一對子當作眼
  for (const [code, count] of freq.entries()) {
    if (count < 2) continue;
    freq.set(code, count - 2);
    evaluateWithoutEye(1);
    freq.set(code, count);
    if (bestShanten === -1) break;
  }

  return bestShanten;
}

/**
 * 僅統計「公開可見資訊」（電腦自己的手牌 + 四家牌河 + 四家明副露）中各牌已出現張數。
 * 嚴格不作弊：絕不查看他家暗牌或牌牆順序。
 */
function buildPublicVisibleCounts(view: ClientGameState, botSeat: SeatKey): Map<TileCode, number> {
  const visible = new Map<TileCode, number>();
  const inc = (code: TileCode) => {
    visible.set(code, (visible.get(code) ?? 0) + 1);
  };

  const myHand = view.seats[botSeat].hand ?? [];
  for (const t of myHand) {
    if (t.suit !== 'flower') inc(t.code);
  }

  for (const seat of SEAT_ORDER) {
    const sData = view.seats[seat];
    for (const d of sData.discards) {
      // 已被他家吃碰槓走的牌會計入對方副露，這裡略過以免重複計算
      if (d.claimedByAction) continue;
      inc(d.code);
    }
    for (const m of sData.melds) {
      // 他家的暗槓不可偷看（僅計入自己暗槓或明副露）
      if (m.type === 'angang' && seat !== botSeat) continue;
      for (const t of m.tiles) {
        inc(t.code);
      }
    }
  }

  return visible;
}

/** 計算手牌在剩餘公開未現牌中的有效進張總數（Ukeire） */
function calculatePublicUkeire(
  handAfterDiscard: TileCode[],
  meldCount: number,
  currentShanten: number,
  visibleCounts: Map<TileCode, number>,
): number {
  let ukeire = 0;
  for (const candidate of ALL_STANDARD_CODES) {
    const seen = visibleCounts.get(candidate) ?? 0;
    const remaining = Math.max(0, 4 - seen);
    if (remaining === 0) continue;

    handAfterDiscard.push(candidate);
    const nextShanten = calculateShanten16(handAfterDiscard, meldCount);
    handAfterDiscard.pop();

    if (nextShanten < currentShanten) {
      ukeire += remaining;
    }
  }
  return ukeire;
}

/**
 * 依據公開牌河與可見張數評估一張牌的「安全度」（分數越高越不容易放槍）。
 * 完全模擬真人高手讀牌河：現物（大家打過的熟張）、高現張字牌、邊張較安全。
 */
function calculatePublicSafetyScore(
  code: TileCode,
  view: ClientGameState,
  botSeat: SeatKey,
  visibleCounts: Map<TileCode, number>,
): number {
  let score = 0;
  const info = getTileInfo(code);
  const seenTotal = visibleCounts.get(code) ?? 0;

  // 1. 他家牌河現物（尤其是最近剛打出的牌）最安全
  let opponentRiverCount = 0;
  let recentSafeBonus = 0;
  for (const seat of SEAT_ORDER) {
    if (seat === botSeat) continue;
    const discards = view.seats[seat].discards;
    const len = discards.length;
    for (let i = 0; i < len; i += 1) {
      if (discards[i].code === code) {
        opponentRiverCount += 1;
        if (i >= len - 4) recentSafeBonus += 3.5;
      }
    }
  }
  score += opponentRiverCount * 5 + recentSafeBonus;

  // 2. 字牌若桌面上已見多張非常安全
  if (info.suit === 'wind' || info.suit === 'dragon') {
    if (seenTotal >= 3) score += 14;
    else if (seenTotal === 2) score += 7;
    else score += 2.5;
    return score;
  }

  // 3. 么九邊張比中張（4/5/6）安全
  if (info.rank === 1 || info.rank === 9) score += 4;
  else if (info.rank === 2 || info.rank === 8) score += 2;
  else if (info.rank >= 4 && info.rank <= 6) score -= 2.5;

  // 4. 斷壁（壁 / Kabe）：若相鄰牌已現 4 張，此張較不易被順子胡
  if (isSuitedCode(code)) {
    const suit = info.suit as 'wan' | 'tong' | 'tiao';
    if (info.rank > 1) {
      const prevCode = makeSuitedCode(suit, info.rank - 1);
      if ((visibleCounts.get(prevCode) ?? 0) >= 4) score += 3.5;
    }
    if (info.rank < 9) {
      const nextCode = makeSuitedCode(suit, info.rank + 1);
      if ((visibleCounts.get(nextCode) ?? 0) >= 4) score += 3.5;
    }
  }

  return score;
}

/** 簡單孤張評分（供弱／中難度與平手破局使用，分數越低越優先打出） */
function getTileKeepHeuristic(code: TileCode, handCodes: TileCode[]): number {
  const info = getTileInfo(code);
  const sameCount = handCodes.filter((c) => c === code).length;
  let value = sameCount * 4;

  if (info.suit === 'wind' || info.suit === 'dragon') {
    return sameCount >= 2 ? value + 2 : 0.5;
  }

  // 中張彈性較高
  const centerBonus = 5 - Math.abs(info.rank - 5);
  value += centerBonus * 0.45;

  const suit = info.suit as 'wan' | 'tong' | 'tiao';
  const hasNeighbor = (offset: number) => {
    const r = info.rank + offset;
    if (r < 1 || r > 9) return false;
    return handCodes.includes(makeSuitedCode(suit, r));
  };

  if (hasNeighbor(-1)) value += 3.2;
  if (hasNeighbor(1)) value += 3.2;
  if (hasNeighbor(-2)) value += 1.5;
  if (hasNeighbor(2)) value += 1.5;

  return value;
}

/** 檢查桌面公開資訊判斷是否進入需要適度防守的中後期（完全只看公開副露與剩餘張數） */
function getPublicDangerLevel(view: ClientGameState, botSeat: SeatKey): number {
  let danger = 0;
  if (view.playableRemaining <= 24) danger += 1;
  if (view.playableRemaining <= 12) danger += 1;

  for (const seat of SEAT_ORDER) {
    if (seat === botSeat) continue;
    const openMeldCount = view.seats[seat].melds.length;
    if (view.seats[seat].isTing) danger += 1.6; // 公開的「已聽牌」徽章（完全不偷看聽什麼牌）
    if (openMeldCount >= 3) danger += 1.5;
    else if (openMeldCount === 2 && view.playableRemaining <= 35) danger += 0.6;
  }
  return danger;
}

/**
 * 輪到電腦自己回合時（已無待補花牌）的決策：自摸／暗槓／加槓／出牌。
 * 僅接收電腦視角的 ClientGameState，完全無作弊可能。
 */
export function decideBotSelfTurn(
  view: ClientGameState,
  botSeat: SeatKey,
  difficulty: BotDifficulty,
): BotSelfTurnAction {
  const myData = view.seats[botSeat];
  const hand = myData.hand ?? [];
  const meldCount = myData.melds.length;
  const selfActions = view.selfActions;

  // 所有難度能自摸都會自摸胡牌
  if (selfActions?.canZimo) {
    return { type: 'zimo' };
  }

  // 暗槓／加槓判斷
  if (selfActions && (selfActions.angangCodes.length > 0 || selfActions.jiagangCodes.length > 0)) {
    const danger = getPublicDangerLevel(view, botSeat);
    const shouldKong =
      difficulty === 'weak'
        ? Math.random() < 0.75
        : difficulty === 'medium'
          ? true
          : danger < 2.2; // 強 AI 若對手極危險時會略微保守

    if (shouldKong) {
      if (selfActions.angangCodes.length > 0) {
        return { type: 'self_kong', kongType: 'angang', code: selfActions.angangCodes[0] };
      }
      if (selfActions.jiagangCodes.length > 0) {
        return { type: 'self_kong', kongType: 'jiagang', code: selfActions.jiagangCodes[0] };
      }
    }
  }

  // 選出欲打出的手牌
  const chosenTile = chooseDiscardTile(view, botSeat, hand, meldCount, difficulty);
  return { type: 'discard', tileUid: chosenTile.uid };
}

function chooseDiscardTile(
  view: ClientGameState,
  botSeat: SeatKey,
  hand: Tile[],
  meldCount: number,
  difficulty: BotDifficulty,
): Tile {
  const nonFlowers = hand.filter((t) => t.suit !== 'flower');
  if (nonFlowers.length === 0) return hand[0];
  if (nonFlowers.length === 1) return nonFlowers[0];

  const allCodes = nonFlowers.map((t) => t.code);

  // 去重同牌面，避免重複算分
  const uniqueTiles: Tile[] = [];
  const seenCodes = new Set<TileCode>();
  for (const t of nonFlowers) {
    if (!seenCodes.has(t.code)) {
      seenCodes.add(t.code);
      uniqueTiles.push(t);
    }
  }

  // ===== 弱（菜鳥）：粗糙孤張判斷 + 隨機失誤，不計算進張與防守 =====
  if (difficulty === 'weak') {
    const scored = uniqueTiles
      .map((tile) => ({
        tile,
        keep: getTileKeepHeuristic(tile.code, allCodes) + (Math.random() - 0.5) * 4.5,
      }))
      .sort((a, b) => a.keep - b.keep);

    const topPool = scored.slice(0, Math.min(3, scored.length));
    return topPool[Math.floor(Math.random() * topPool.length)].tile;
  }

  // ===== 中（普通）：計算各切牌後的向聽數，維持最低向聽數並挑最孤張打出 =====
  const shantenCandidates = uniqueTiles.map((tile) => {
    const idx = allCodes.indexOf(tile.code);
    const remaining = [...allCodes.slice(0, idx), ...allCodes.slice(idx + 1)];
    const shanten = calculateShanten16(remaining, meldCount);
    return { tile, remaining, shanten };
  });

  const minShanten = Math.min(...shantenCandidates.map((c) => c.shanten));

  if (difficulty === 'medium') {
    const bestGroup = shantenCandidates
      .filter((c) => c.shanten === minShanten)
      .map((c) => ({
        tile: c.tile,
        keep: getTileKeepHeuristic(c.tile.code, allCodes) + (Math.random() - 0.5) * 1.2,
      }))
      .sort((a, b) => a.keep - b.keep);
    return bestGroup[0].tile;
  }

  // ===== 強（雀神）：向聽數 + 公開牌真實進張數 (Ukeire) + 公開牌河防守安全度 =====
  const visibleCounts = buildPublicVisibleCounts(view, botSeat);
  const danger = getPublicDangerLevel(view, botSeat);

  // 若已聽牌（minShanten === 0）全力追最大胡牌張數；若尚遠離聽牌且後期危險則納入安全度權衡
  const allowDefensiveFallback = minShanten >= 2 && danger >= 1.8;
  const evalPool = shantenCandidates.filter((c) =>
    allowDefensiveFallback ? c.shanten <= minShanten + 1 : c.shanten === minShanten,
  );

  const ranked = evalPool
    .map((c) => {
      const ukeire = calculatePublicUkeire(c.remaining, meldCount, c.shanten, visibleCounts);
      const safety = calculatePublicSafetyScore(c.tile.code, view, botSeat, visibleCounts);
      const keep = getTileKeepHeuristic(c.tile.code, allCodes);

      // 進張越多越好；安全度在中後期加權；孤張優先切出
      const shantenPenalty = (c.shanten - minShanten) * 26;
      const safetyWeight = minShanten === 0 ? 0.25 : 0.45 + danger * 0.65;
      const totalScore = ukeire * 3.2 + safety * safetyWeight - keep * 0.45 - shantenPenalty;

      return { tile: c.tile, totalScore };
    })
    .sort((a, b) => b.totalScore - a.totalScore);

  return ranked[0].tile;
}

/**
 * 他家出牌時電腦的吃／碰／明槓／胡／跳過決策。
 * 僅讀取電腦自己的手牌與桌面公開資訊，絕不偷看他家手牌。
 */
export function decideBotClaim(
  view: ClientGameState,
  botSeat: SeatKey,
  difficulty: BotDifficulty,
): ClaimDecision {
  const prompt = view.claimPrompt;
  if (!prompt) return { action: 'pass' };

  const { options, tile } = prompt;
  const myData = view.seats[botSeat];
  const hand = myData.hand ?? [];
  const handCodes = hand.filter((t) => t.suit !== 'flower').map((t) => t.code);
  const meldCount = myData.melds.length;

  // 所有難度能胡就胡
  if (options.canHu) {
    return { action: 'hu' };
  }

  // ===== 弱（菜鳥）：喜歡有碰就碰、有吃就吃，較少考慮牌效 =====
  if (difficulty === 'weak') {
    if (options.canMinggang && Math.random() < 0.7) {
      return { action: 'minggang' };
    }
    if (options.canPong && Math.random() < 0.75) {
      return { action: 'pong' };
    }
    if (options.chiOptions.length > 0 && Math.random() < 0.65) {
      const pick = options.chiOptions[Math.floor(Math.random() * options.chiOptions.length)];
      return { action: 'chi', chiConsumeCodes: pick.consumeCodes };
    }
    return { action: 'pass' };
  }

  // 計算不吃碰前目前的向聽數
  const baseShanten = calculateShanten16(handCodes, meldCount);

  // 評估移除指定牌、多一組副露並切掉最佳棄牌後的向聽數
  const evaluateBestShantenAfterMeld = (consumeCodes: TileCode[]): { bestShanten: number; bestUkeire: number } => {
    const rest = [...handCodes];
    for (const c of consumeCodes) {
      const idx = rest.indexOf(c);
      if (idx !== -1) rest.splice(idx, 1);
    }

    const nextMeldCount = meldCount + 1;
    let minS = 99;
    let bestUkeire = -1;
    const visible = difficulty === 'strong' ? buildPublicVisibleCounts(view, botSeat) : null;
    const tried = new Set<TileCode>();

    for (let i = 0; i < rest.length; i += 1) {
      const drop = rest[i];
      if (tried.has(drop)) continue;
      tried.add(drop);
      const afterDrop = [...rest.slice(0, i), ...rest.slice(i + 1)];
      const s = calculateShanten16(afterDrop, nextMeldCount);
      if (s < minS) {
        minS = s;
        bestUkeire = visible ? calculatePublicUkeire(afterDrop, nextMeldCount, s, visible) : 0;
      } else if (s === minS && visible) {
        const u = calculatePublicUkeire(afterDrop, nextMeldCount, s, visible);
        if (u > bestUkeire) bestUkeire = u;
      }
    }

    return { bestShanten: minS, bestUkeire };
  };

  // 明槓評估：中級看到就槓，強級僅在未破壞聽牌或向聽數不退步時開槓
  if (options.canMinggang) {
    if (difficulty === 'medium') {
      return { action: 'minggang' };
    }
    const rest = handCodes.filter((c) => c !== tile.code);
    const afterKongShanten = calculateShanten16(rest, meldCount + 1);
    if (afterKongShanten <= baseShanten) {
      return { action: 'minggang' };
    }
  }

  // 碰評估
  if (options.canPong) {
    const { bestShanten, bestUkeire } = evaluateBestShantenAfterMeld([tile.code, tile.code]);
    if (difficulty === 'medium') {
      if (bestShanten < baseShanten) {
        return { action: 'pong' };
      }
    } else {
      // 強級：碰完可直接聽牌（且有不錯進張）或明顯縮短向聽數才碰，保護門清價值
      const improvesMeaningfully =
        (bestShanten === 0 && bestUkeire >= 3) ||
        (bestShanten < baseShanten && (meldCount > 0 || baseShanten >= 2 || bestUkeire >= 8));
      if (improvesMeaningfully) {
        return { action: 'pong' };
      }
    }
  }

  // 吃評估（多組順子選最優者）
  if (options.chiOptions.length > 0) {
    let bestChi: { consumeCodes: [TileCode, TileCode]; shanten: number; ukeire: number } | null = null;
    for (const opt of options.chiOptions) {
      const { bestShanten, bestUkeire } = evaluateBestShantenAfterMeld(opt.consumeCodes);
      if (
        !bestChi ||
        bestShanten < bestChi.shanten ||
        (bestShanten === bestChi.shanten && bestUkeire > bestChi.ukeire)
      ) {
        bestChi = { consumeCodes: opt.consumeCodes, shanten: bestShanten, ukeire: bestUkeire };
      }
    }

    if (bestChi) {
      if (difficulty === 'medium' && bestChi.shanten < baseShanten) {
        return { action: 'chi', chiConsumeCodes: bestChi.consumeCodes };
      }
      if (difficulty === 'strong') {
        const shouldChi =
          (bestChi.shanten === 0 && bestChi.ukeire >= 4) ||
          (bestChi.shanten < baseShanten && (meldCount > 0 || bestChi.ukeire >= 10));
        if (shouldChi) {
          return { action: 'chi', chiConsumeCodes: bestChi.consumeCodes };
        }
      }
    }
  }

  return { action: 'pass' };
}
