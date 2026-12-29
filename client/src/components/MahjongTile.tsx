import type { Tile } from '../types/mahjong';
import { DragonSvg, FlowerSvg, TiaoSvg, TongSvg } from './TileArtwork';

interface MahjongTileProps {
  tile?: Tile;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'hand';
  selected?: boolean;
  highlighted?: boolean;
  flowerGlow?: boolean;
  newlyDrawn?: boolean;
  interactive?: boolean;
  onClick?: () => void;
}

const CN_RANK = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

function getSizeClasses(size: 'xs' | 'sm' | 'hand'): string {
  if (size === 'xs') {
    return 'h-7 w-[22px] rounded text-[9px] border-b-2 sm:h-9 sm:w-6.5 sm:text-[10px]';
  }
  if (size === 'sm') {
    return 'h-10 w-7 rounded-md text-xs border-b-[3px] sm:h-12 sm:w-8.5';
  }
  // 手機採適中拇指尺寸讓 9 張／排雙排完整顯示，桌機維持大牌面
  return 'h-[48px] w-[34px] rounded-md text-xs border-b-[3px] min-[390px]:h-[52px] min-[390px]:w-[37px] sm:h-[70px] sm:w-12 sm:rounded-lg sm:text-base sm:border-b-4';
}

export function MahjongTile({
  tile,
  faceDown = false,
  size = 'sm',
  selected = false,
  highlighted = false,
  flowerGlow = false,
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
        className={`${sizeCls} ${stateClasses} relative inline-flex shrink-0 select-none items-center justify-center border border-stone-300 border-b-emerald-800/80 bg-gradient-to-b from-amber-50 via-white to-stone-200 shadow transition-all duration-150`}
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
      title={claimBadge ? `${tile.label}（已被${claimBadge.text}）` : tile.label}
      className={`${sizeCls} ${stateClasses} ${claimSurface} relative inline-flex shrink-0 select-none items-center justify-center border shadow-sm`}
    >
      {claimBadge && (
        <span
          className={`pointer-events-none absolute -right-1 -top-1 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] font-black shadow ${claimBadge.cls}`}
        >
          {claimBadge.text}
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
