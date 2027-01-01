import type { Tile } from '../types/mahjong';
import { DragonSvg, FlowerSvg, TiaoSvg, TongSvg } from './TileArtwork';

interface MahjongTileProps {
  tile?: Tile;
  faceDown?: boolean;
  size?: 'xs' | 'meld' | 'sm' | 'hand';
  selected?: boolean;
  highlighted?: boolean;
  flowerGlow?: boolean;
  scoringFlower?: boolean;
  chiEatenHighlight?: boolean;
  newlyDrawn?: boolean;
  interactive?: boolean;
  onClick?: () => void;
}

const CN_RANK = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

function getSizeClasses(size: 'xs' | 'meld' | 'sm' | 'hand'): string {
  if (size === 'meld') {
    // 副露專用精巧尺寸：桌機版清晰易讀，同時讓左右兩家一排可並排顯示 2 組吃碰槓（4 組只需 2 排絕不爆高捲動）
    return 'mj-tile-xs h-[25px] w-[18px] rounded-[3px] text-[9px] border-b min-[390px]:h-[27px] min-[390px]:w-[19px] sm:h-8 sm:w-[24px] sm:rounded sm:text-[11px] sm:border-b-2 lg:h-[34px] lg:w-[25px] lg:rounded lg:text-[11px] xl:h-[37px] xl:w-[27px] xl:text-xs 2xl:h-[40px] 2xl:w-[29px] 2xl:text-[13px]';
  }
  if (size === 'xs') {
    // 牌河與花牌：手機版維持精巧不爆版；桌機版清晰放大，並可於單頁內完整容納多排牌河
    return 'mj-tile-xs h-[26px] w-[19px] rounded-[3px] text-[9px] border-b min-[390px]:h-[28px] min-[390px]:w-[20px] sm:h-9 sm:w-[27px] sm:rounded sm:text-xs sm:border-b-2 lg:h-[40px] lg:w-[30px] lg:rounded-md lg:text-xs xl:h-[44px] xl:w-[33px] xl:text-sm 2xl:h-[46px] 2xl:w-[35px] 2xl:text-[15px]';
  }
  if (size === 'sm') {
    return 'mj-tile-sm h-11 w-8 rounded-md text-xs border-b-[3px] sm:h-14 sm:w-11 sm:text-base lg:h-[60px] lg:w-[45px] lg:text-lg';
  }
  // 自己手牌：手機透過 hand-cq 精算單排永不突出；桌機清晰大方，確保整桌 100% 一屏免捲動
  return 'mj-tile-hand h-[58px] w-[35px] rounded-md text-[15px] border-b-[4px] min-[375px]:h-[62px] min-[375px]:w-[37px] min-[375px]:text-[16px] min-[390px]:h-[66px] min-[390px]:w-[39px] min-[390px]:text-[17px] min-[412px]:h-[70px] min-[412px]:w-[41px] min-[412px]:text-[18px] min-[430px]:h-[72px] min-[430px]:w-[43px] min-[430px]:text-[19px] sm:h-[68px] sm:w-[47px] sm:rounded-lg sm:text-lg sm:border-b-4 lg:h-[74px] lg:w-[51px] lg:text-xl xl:h-[80px] xl:w-[55px] xl:text-2xl 2xl:h-[84px] 2xl:w-[58px] 2xl:rounded-xl 2xl:text-[24px] 2xl:border-b-[5px]';
}

export function MahjongTile({
  tile,
  faceDown = false,
  size = 'sm',
  selected = false,
  highlighted = false,
  flowerGlow = false,
  scoringFlower = false,
  chiEatenHighlight = false,
  newlyDrawn = false,
  interactive = false,
  onClick,
}: MahjongTileProps) {
  const sizeCls = getSizeClasses(size);

  if (faceDown || !tile) {
    return (
      <div
        className={`${sizeCls} relative inline-flex shrink-0 items-center justify-center border border-emerald-300/35 bg-gradient-to-b from-emerald-600 via-emerald-700 to-emerald-900 shadow-sm`}
      >
        <div className="h-[72%] w-[70%] rounded-[2px] border border-emerald-300/25 bg-emerald-800/40" />
      </div>
    );
  }

  const renderFace = () => {
    if (tile.suit === 'wan') {
      return (
        <div className="flex flex-col items-center justify-center leading-none">
          <span className="font-black text-stone-900">{CN_RANK[tile.rank]}</span>
          <span className="mt-0.5 text-[0.82em] font-black text-rose-700">萬</span>
        </div>
      );
    }
    if (tile.suit === 'tong') {
      return <TongSvg rank={tile.rank} />;
    }
    if (tile.suit === 'tiao') {
      return <TiaoSvg rank={tile.rank} />;
    }
    if (tile.suit === 'wind') {
      return <span className="text-[1.2em] font-black text-stone-900">{tile.label}</span>;
    }
    if (tile.suit === 'dragon') {
      return <DragonSvg code={tile.code as 'C' | 'F' | 'B'} />;
    }
    // 花牌：圖案＋繁體字＋角落花號
    return <FlowerSvg rank={tile.rank} label={tile.label} />;
  };

  const stateClasses = [
    selected ? '-translate-y-3 ring-2 ring-amber-400 shadow-lg shadow-amber-400/40 z-10' : '',
    flowerGlow ? 'flower-shimmer -translate-y-1.5 ring-2 ring-pink-400 shadow-lg shadow-pink-500/40' : '',
    scoringFlower ? 'ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.9)]' : '',
    chiEatenHighlight ? 'ring-2 ring-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]' : '',
    highlighted ? 'ring-2 ring-amber-400 shadow-md shadow-amber-400/50' : '',
    interactive && !selected ? 'hover:-translate-y-1.5 hover:border-amber-400 cursor-pointer' : '',
    interactive ? 'cursor-pointer active:scale-95' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={selected ? `再點一次打出「${tile.label}」` : `選取「${tile.label}」`}
        className={`${sizeCls} ${stateClasses} relative inline-flex shrink-0 select-none items-center justify-center border border-stone-300/95 border-b-emerald-800/90 bg-gradient-to-b from-white via-amber-50/70 to-stone-200/95 shadow-md transition-all duration-150`}
      >
        {selected && (
          <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow sm:-top-5 sm:px-1.5 sm:text-[10px]">
            出牌
          </span>
        )}
        {!selected && newlyDrawn && (
          <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-emerald-400 px-1 py-0.5 text-[9px] font-black leading-none text-stone-950 shadow sm:-top-5 sm:px-1.5 sm:text-[10px]">
            {tile.suit === 'flower' ? '花牌' : '剛摸'}
          </span>
        )}
        {renderFace()}
      </button>
    );
  }

  const claimTag = tile.claimedByAction;

  const claimSurface =
    claimTag === 'chi'
      ? 'border-sky-400 border-b-sky-700 bg-gradient-to-b from-sky-100 via-sky-50 to-sky-200 ring-1 ring-sky-400/70 opacity-85'
      : claimTag === 'pong'
        ? 'border-emerald-400 border-b-emerald-700 bg-gradient-to-b from-emerald-100 via-emerald-50 to-emerald-200 ring-1 ring-emerald-400/70 opacity-85'
        : claimTag === 'minggang'
          ? 'border-amber-400 border-b-amber-700 bg-gradient-to-b from-amber-100 via-amber-50 to-amber-200 ring-1 ring-amber-400/70 opacity-85'
          : claimTag === 'hu'
            ? 'border-rose-400 border-b-rose-700 bg-gradient-to-b from-rose-100 via-rose-50 to-rose-200 ring-1 ring-rose-400/80 opacity-90'
            : 'border-stone-300 border-b-emerald-800/80 bg-gradient-to-b from-amber-50 via-white to-stone-200';

  const claimBadge =
    claimTag === 'chi'
      ? { text: '吃', cls: 'bg-sky-500 text-stone-950' }
      : claimTag === 'pong'
        ? { text: '碰', cls: 'bg-emerald-500 text-stone-950' }
        : claimTag === 'minggang'
          ? { text: '槓', cls: 'bg-amber-400 text-stone-950' }
          : claimTag === 'hu'
            ? { text: '胡', cls: 'bg-rose-500 text-white' }
            : null;

  return (
    <div
      title={
        scoringFlower
          ? `${tile.label}（正花／花槓有台！）`
          : claimBadge
            ? `${tile.label}（已被${claimBadge.text}）`
            : tile.label
      }
      className={`${sizeCls} ${stateClasses} ${claimSurface} relative inline-flex shrink-0 select-none items-center justify-center border shadow-sm`}
    >
      {claimBadge && (
        <span
          className={`pointer-events-none absolute -right-0.5 -top-0.5 z-10 flex h-3 w-3 items-center justify-center rounded-full text-[7px] font-black shadow sm:-right-1 sm:-top-1 sm:h-3.5 sm:w-3.5 sm:text-[8px] ${claimBadge.cls}`}
        >
          {claimBadge.text}
        </span>
      )}
      {scoringFlower && !claimBadge && (
        <span className="pointer-events-none absolute -right-1.5 -top-1.5 z-10 rounded-full border border-amber-200 bg-gradient-to-br from-amber-400 to-rose-500 px-1 py-0.5 text-[8px] font-black leading-none text-white shadow">
          台
        </span>
      )}
      {newlyDrawn && (
        <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-pink-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950 shadow">
          {tile.suit === 'flower' ? '花牌' : '剛摸'}
        </span>
      )}
      {renderFace()}
    </div>
  );
}
