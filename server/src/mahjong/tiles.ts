import crypto from 'node:crypto';

export type TileSuit = 'wan' | 'tong' | 'tiao' | 'wind' | 'dragon' | 'flower';

export type SuitedTileCode =
  | '1m' | '2m' | '3m' | '4m' | '5m' | '6m' | '7m' | '8m' | '9m'
  | '1p' | '2p' | '3p' | '4p' | '5p' | '6p' | '7p' | '8p' | '9p'
  | '1s' | '2s' | '3s' | '4s' | '5s' | '6s' | '7s' | '8s' | '9s';

export type HonorTileCode = 'E' | 'S' | 'W' | 'N' | 'C' | 'F' | 'B';
export type FlowerTileCode = 'f1' | 'f2' | 'f3' | 'f4' | 'f5' | 'f6' | 'f7' | 'f8';
export type TileCode = SuitedTileCode | HonorTileCode | FlowerTileCode;

export type DiscardClaimTag = 'chi' | 'pong' | 'minggang' | 'hu';

export interface Tile {
  uid: string;
  code: TileCode;
  suit: TileSuit;
  rank: number;
  label: string;
  /** 若此張棄牌已被他家吃／碰／槓／胡，仍保留於出牌者牌河並以此欄位標示不同顏色 */
  claimedByAction?: DiscardClaimTag;
}

const CN_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

const WIND_DEFS: Array<{ code: HonorTileCode; rank: number; label: string }> = [
  { code: 'E', rank: 1, label: '東' },
  { code: 'S', rank: 2, label: '南' },
  { code: 'W', rank: 3, label: '西' },
  { code: 'N', rank: 4, label: '北' },
];

const DRAGON_DEFS: Array<{ code: HonorTileCode; rank: number; label: string }> = [
  { code: 'C', rank: 1, label: '中' },
  { code: 'F', rank: 2, label: '發' },
  { code: 'B', rank: 3, label: '白' },
];

const FLOWER_DEFS: Array<{ code: FlowerTileCode; rank: number; label: string }> = [
  { code: 'f1', rank: 1, label: '春' },
  { code: 'f2', rank: 2, label: '夏' },
  { code: 'f3', rank: 3, label: '秋' },
  { code: 'f4', rank: 4, label: '冬' },
  { code: 'f5', rank: 5, label: '梅' },
  { code: 'f6', rank: 6, label: '蘭' },
  { code: 'f7', rank: 7, label: '竹' },
  { code: 'f8', rank: 8, label: '菊' },
];

const TILE_INFO_MAP = new Map<TileCode, { suit: TileSuit; rank: number; label: string; sortWeight: number }>();

for (let r = 1; r <= 9; r += 1) {
  TILE_INFO_MAP.set(`${r}m` as TileCode, { suit: 'wan', rank: r, label: `${CN_NUMS[r]}萬`, sortWeight: 10 + r });
  TILE_INFO_MAP.set(`${r}p` as TileCode, { suit: 'tong', rank: r, label: `${CN_NUMS[r]}筒`, sortWeight: 20 + r });
  TILE_INFO_MAP.set(`${r}s` as TileCode, { suit: 'tiao', rank: r, label: `${CN_NUMS[r]}條`, sortWeight: 30 + r });
}
for (const w of WIND_DEFS) {
  TILE_INFO_MAP.set(w.code, { suit: 'wind', rank: w.rank, label: w.label, sortWeight: 40 + w.rank });
}
for (const d of DRAGON_DEFS) {
  TILE_INFO_MAP.set(d.code, { suit: 'dragon', rank: d.rank, label: d.label, sortWeight: 50 + d.rank });
}
for (const f of FLOWER_DEFS) {
  TILE_INFO_MAP.set(f.code, { suit: 'flower', rank: f.rank, label: f.label, sortWeight: 60 + f.rank });
}

export function getTileInfo(code: TileCode): { suit: TileSuit; rank: number; label: string; sortWeight: number } {
  const info = TILE_INFO_MAP.get(code);
  if (!info) {
    throw new Error(`Unknown tile code: ${code}`);
  }
  return info;
}

export function getTileLabel(code: TileCode): string {
  return getTileInfo(code).label;
}

export function isFlowerTile(tile: Tile): boolean {
  return tile.suit === 'flower';
}

export function isSuitedCode(code: TileCode): code is SuitedTileCode {
  const suit = getTileInfo(code).suit;
  return suit === 'wan' || suit === 'tong' || suit === 'tiao';
}

export function makeSuitedCode(suit: 'wan' | 'tong' | 'tiao', rank: number): SuitedTileCode {
  const suffix = suit === 'wan' ? 'm' : suit === 'tong' ? 'p' : 's';
  return `${rank}${suffix}` as SuitedTileCode;
}

/** 建立完整 144 張台灣麻將牌（萬36 + 筒36 + 條36 + 風16 + 三元12 + 花8） */
export function createFullDeck(): Tile[] {
  const deck: Tile[] = [];

  const pushCopies = (code: TileCode, copies: number) => {
    const info = getTileInfo(code);
    for (let i = 0; i < copies; i += 1) {
      deck.push({
        uid: `${code}-${i}`,
        code,
        suit: info.suit,
        rank: info.rank,
        label: info.label,
      });
    }
  };

  for (let r = 1; r <= 9; r += 1) {
    pushCopies(`${r}m` as TileCode, 4);
    pushCopies(`${r}p` as TileCode, 4);
    pushCopies(`${r}s` as TileCode, 4);
  }
  for (const w of WIND_DEFS) pushCopies(w.code, 4);
  for (const d of DRAGON_DEFS) pushCopies(d.code, 4);
  for (const f of FLOWER_DEFS) pushCopies(f.code, 1);

  return deck;
}

/** 模擬真實麻將徹底洗牌：多輪加密 Fisher-Yates + 隨機切牌交錯洗牌（Riffle） */
export function shuffleTiles(tiles: Tile[]): Tile[] {
  let arr = [...tiles];

  const fisherYates = (list: Tile[]) => {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(0, i + 1);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
  };

  // 先做兩輪雙向加密洗牌徹底打散原始同花色順序
  fisherYates(arr);
  arr.reverse();
  fisherYates(arr);

  // 再做 5 輪「隨機切牌＋交錯搓牌＋加密 Fisher-Yates」確保牌面完全均勻分散
  for (let round = 0; round < 5; round += 1) {
    const cut = crypto.randomInt(Math.floor(arr.length * 0.3), Math.floor(arr.length * 0.7));
    const left = arr.slice(0, cut);
    const right = arr.slice(cut);
    const riffled: Tile[] = [];
    let li = 0;
    let ri = 0;

    while (li < left.length || ri < right.length) {
      const takeLeft =
        li < left.length && (ri >= right.length || crypto.randomInt(0, 2) === 0);
      if (takeLeft) {
        const chunk = Math.min(crypto.randomInt(1, 3), left.length - li);
        for (let k = 0; k < chunk; k += 1) riffled.push(left[li++]);
      } else {
        const chunk = Math.min(crypto.randomInt(1, 3), right.length - ri);
        for (let k = 0; k < chunk; k += 1) riffled.push(right[ri++]);
      }
    }

    // 隨機轉切牌山起點
    const rot = crypto.randomInt(0, riffled.length);
    arr = [...riffled.slice(rot), ...riffled.slice(0, rot)];
    fisherYates(arr);
  }

  return arr;
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => {
    const diff = getTileInfo(a.code).sortWeight - getTileInfo(b.code).sortWeight;
    if (diff !== 0) return diff;
    return a.uid.localeCompare(b.uid);
  });
}

export function sortTileCodes(codes: TileCode[]): TileCode[] {
  return [...codes].sort((a, b) => getTileInfo(a).sortWeight - getTileInfo(b).sortWeight);
}
