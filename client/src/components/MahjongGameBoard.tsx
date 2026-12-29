import { Bot, Clock, Coins, Flame, Flower2, Lock, LogOut, MessageCircle, RotateCcw, Send, Sparkles, Volume2, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BOT_DIFFICULTY_LABELS,
  SEAT_LABELS,
  SEAT_ORDER,
  SEAT_SHORT_LABELS,
  type BotChatterBubble,
  type ChatMessage,
  type PlayerInfo,
  type SeatKey,
} from '../types/lobby';
import { getCodeLabel, type ClaimDecision, type ClientGameState, type GameEventLog, type Meld, type Tile, type TileCode } from '../types/mahjong';
import { playGameEventSound, playSelectSound } from '../utils/sound';
import { ActionEffectOverlay } from './ActionEffectOverlay';
import { ActionPromptBar } from './ActionPromptBar';
import { MahjongTile } from './MahjongTile';
import { RoundResultModal } from './RoundResultModal';
import { SeatDiceStage } from './SeatDiceStage';
import { TileWallCounter } from './TileWallCounter';
import { WinDramaticOverlay } from './WinDramaticOverlay';

interface MahjongGameBoardProps {
  gameState: ClientGameState;
  seatPlayers: Record<SeatKey, PlayerInfo | null>;
  messages: ChatMessage[];
  latestBotChatter: BotChatterBubble | null;
  myPlayerId: string | null;
  mySeat: SeatKey | null;
  speakingMap: Record<string, boolean>;
  phoneLandscape?: boolean;
  onRollSeatDice: () => void;
  onPickSeatWind: (cardIndex: number) => void;
  onDiscard: (tileUid: string) => void;
  onDeclareTing: (tileUid: string) => void;
  onReplaceFlower: () => void;
  onClaim: (decision: ClaimDecision) => void;
  onZimo: () => void;
  onSelfKong: (type: 'angang' | 'jiagang', code: TileCode) => void;
  onNextRound: () => void;
  onLeaveTable: () => void;
  onReturnToLobby: () => void;
}

// 吃／碰／槓／補花／聽牌使用輕量中央印章動畫；胡牌／自摸由專屬震撼全螢幕 WinDramaticOverlay 演出！
const OVERLAY_EVENT_TYPES = new Set(['chi', 'pong', 'kong', 'flower', 'ting']);

function getRelativeSeats(baseSeat: SeatKey): {
  bottom: SeatKey;
  right: SeatKey;
  top: SeatKey;
  left: SeatKey;
} {
  const idx = SEAT_ORDER.indexOf(baseSeat);
  return {
    bottom: SEAT_ORDER[idx],
    right: SEAT_ORDER[(idx + 1) % 4],
    top: SEAT_ORDER[(idx + 2) % 4],
    left: SEAT_ORDER[(idx + 3) % 4],
  };
}

const SEAT_FLOWER_NUM: Record<SeatKey, number> = {
  east: 1,
  south: 2,
  west: 3,
  north: 4,
};

/** 判斷這張花牌對該座位而言是否為「有台」的正花或四季／四君子花槓 */
function isScoringFlower(tile: Tile, seat: SeatKey, allFlowers: Tile[]): boolean {
  const num = tile.rank <= 4 ? tile.rank : tile.rank - 4;
  if (num === SEAT_FLOWER_NUM[seat]) return true;
  if (tile.rank <= 4 && allFlowers.filter((f) => f.rank <= 4).length === 4) return true;
  if (tile.rank >= 5 && allFlowers.filter((f) => f.rank >= 5).length === 4) return true;
  return false;
}

function MeldBadge({ meld, isOwner }: { meld: Meld; isOwner: boolean }) {
  const label =
    meld.type === 'chi'
      ? '吃'
      : meld.type === 'pong'
        ? '碰'
        : meld.type === 'angang'
          ? '暗槓'
          : '槓';

  return (
    <div className="inline-flex items-center gap-0.5 rounded-md border border-amber-400/30 bg-stone-950/65 px-1 py-0.5">
      <span className="mr-0.5 text-[9px] font-bold text-amber-300">{label}</span>
      {meld.tiles.map((t, i) => {
        const hideFace = meld.type === 'angang' && (!isOwner || i !== 0);
        const isEatenMiddle =
          meld.type === 'chi' && (meld.claimedTileUid ? t.uid === meld.claimedTileUid : i === 1);
        return (
          <MahjongTile
            key={t.uid}
            tile={t}
            faceDown={hideFace}
            size="xs"
            chiEatenHighlight={isEatenMiddle}
          />
        );
      })}
    </div>
  );
}

export function MahjongGameBoard({
  gameState,
  seatPlayers,
  messages,
  latestBotChatter,
  myPlayerId,
  mySeat,
  speakingMap,
  phoneLandscape = false,
  onRollSeatDice,
  onPickSeatWind,
  onDiscard,
  onDeclareTing,
  onReplaceFlower,
  onClaim,
  onZimo,
  onSelfKong,
  onNextRound,
  onLeaveTable,
  onReturnToLobby,
}: MahjongGameBoardProps) {
  const [selectedTileUid, setSelectedTileUid] = useState<string | null>(null);
  const [tingMode, setTingMode] = useState(false);
  const [deferredKongKeys, setDeferredKongKeys] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [activeEffect, setActiveEffect] = useState<GameEventLog | null>(null);
  const [showWinOverlay, setShowWinOverlay] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [seatBubbles, setSeatBubbles] = useState<Record<string, { id: string; text: string }>>({});

  const lastHandledEventIdRef = useRef<string | null>(null);
  const lastBubbleMsgIdRef = useRef<string | null>(messages[messages.length - 1]?.id ?? null);
  const lastBotChatterIdRef = useRef<string | null>(latestBotChatter?.id ?? null);
  const effectTimerRef = useRef<number | null>(null);
  const resultDelayTimerRef = useRef<number | null>(null);
  const bubbleTimersRef = useRef<Map<string, number>>(new Map());
  const handScrollRef = useRef<HTMLDivElement | null>(null);

  const showSeatBubble = (senderId: string, msgId: string, text: string, durationMs = 4000) => {
    setSeatBubbles((prev) => ({
      ...prev,
      [senderId]: { id: msgId, text },
    }));

    const oldTimer = bubbleTimersRef.current.get(senderId);
    if (oldTimer !== undefined) window.clearTimeout(oldTimer);
    const timer = window.setTimeout(() => {
      bubbleTimersRef.current.delete(senderId);
      setSeatBubbles((prev) => {
        if (prev[senderId]?.id !== msgId) return prev;
        const next = { ...prev };
        delete next[senderId];
        return next;
      });
    }, durationMs);
    bubbleTimersRef.current.set(senderId, timer);
  };

  // 監聽真人聊天室新訊息，在該玩家頭像旁顯示短暫對話氣泡
  useEffect(() => {
    const latest = messages[messages.length - 1];
    if (!latest || latest.id === lastBubbleMsgIdRef.current) return;
    lastBubbleMsgIdRef.current = latest.id;
    if (latest.type !== 'user' || !latest.senderId) return;
    showSeatBubble(latest.senderId, latest.id, latest.text, 4000);
  }, [messages]);

  // 監聽電腦專屬牌桌垃圾話（僅在牌桌上顯示約 4 秒，不洗版右側聊天室）
  useEffect(() => {
    if (!latestBotChatter || latestBotChatter.id === lastBotChatterIdRef.current) return;
    lastBotChatterIdRef.current = latestBotChatter.id;
    showSeatBubble(latestBotChatter.senderId, latestBotChatter.id, latestBotChatter.text, 4000);
  }, [latestBotChatter]);

  useEffect(() => {
    return () => {
      bubbleTimersRef.current.forEach((t) => window.clearTimeout(t));
      bubbleTimersRef.current.clear();
    };
  }, []);

  // 播放合成音效與吃／碰／槓／胡／補花全場動畫
  useEffect(() => {
    const evt = gameState.lastEvent;
    if (!evt) return;
    if (lastHandledEventIdRef.current === evt.id) return;
    lastHandledEventIdRef.current = evt.id;

    playGameEventSound(evt.type);

    if (OVERLAY_EVENT_TYPES.has(evt.type)) {
      setActiveEffect(evt);
      if (effectTimerRef.current !== null) {
        window.clearTimeout(effectTimerRef.current);
      }
      effectTimerRef.current = window.setTimeout(() => {
        setActiveEffect((curr) => (curr?.id === evt.id ? null : curr));
      }, 1750);
    }
  }, [gameState.lastEvent]);

  // 胡牌／自摸時先觸發震撼抖動＋全螢幕勝利與放槍懊惱特效，2.7 秒後切入詳細結算視窗
  useEffect(() => {
    if (resultDelayTimerRef.current !== null) {
      window.clearTimeout(resultDelayTimerRef.current);
      resultDelayTimerRef.current = null;
    }

    if (gameState.phase !== 'finished') {
      setShowWinOverlay(false);
      setShowResultModal(false);
      setShaking(false);
      return;
    }

    if (gameState.result?.outcome === 'draw') {
      setShowWinOverlay(false);
      setShowResultModal(true);
      return;
    }

    setShaking(true);
    setShowWinOverlay(true);
    setShowResultModal(false);
    const shakeTimer = window.setTimeout(() => setShaking(false), 550);

    resultDelayTimerRef.current = window.setTimeout(() => {
      setShowWinOverlay(false);
      setShowResultModal(true);
    }, 2700);

    return () => {
      window.clearTimeout(shakeTimer);
      if (resultDelayTimerRef.current !== null) {
        window.clearTimeout(resultDelayTimerRef.current);
      }
    };
  }, [gameState.phase, gameState.roundNumber, gameState.result?.outcome]);

  useEffect(() => {
    return () => {
      if (effectTimerRef.current !== null) window.clearTimeout(effectTimerRef.current);
      if (resultDelayTimerRef.current !== null) window.clearTimeout(resultDelayTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!gameState.claimDeadlineAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [gameState.claimDeadlineAt]);

  const hasPendingFlowers = Boolean(gameState.selfActions && gameState.selfActions.pendingFlowers.length > 0);
  const mySeatIsTing = mySeat !== null ? gameState.seats[mySeat].isTing : false;
  const isMyTurnToDiscard =
    gameState.phase === 'playing_discard' &&
    mySeat !== null &&
    gameState.turnSeat === mySeat &&
    !hasPendingFlowers &&
    !mySeatIsTing;

  useEffect(() => {
    if (!isMyTurnToDiscard) {
      setSelectedTileUid(null);
      setTingMode(false);
    }
  }, [isMyTurnToDiscard, gameState.turnSeat, gameState.roundNumber]);

  // 新一局開始時清空「已收旁邊的槓牌紀錄」
  useEffect(() => {
    setDeferredKongKeys([]);
  }, [gameState.roundNumber]);

  // 區分「第一次出現的可槓牌（放中央正常選）」與「之後收在旁邊自由選的槓牌」
  const { promptAngangCodes, promptJiagangCodes, sideAngangCodes, sideJiagangCodes } = useMemo(() => {
    const deferred = new Set(deferredKongKeys);
    const allAn = gameState.selfActions?.angangCodes ?? [];
    const allJia = gameState.selfActions?.jiagangCodes ?? [];
    return {
      promptAngangCodes: allAn.filter((c) => !deferred.has(`angang:${c}`)),
      promptJiagangCodes: allJia.filter((c) => !deferred.has(`jiagang:${c}`)),
      sideAngangCodes: allAn.filter((c) => deferred.has(`angang:${c}`)),
      sideJiagangCodes: allJia.filter((c) => deferred.has(`jiagang:${c}`)),
    };
  }, [deferredKongKeys, gameState.selfActions?.angangCodes, gameState.selfActions?.jiagangCodes]);

  const deferCurrentPromptKongs = () => {
    const toAdd = [
      ...promptAngangCodes.map((c) => `angang:${c}`),
      ...promptJiagangCodes.map((c) => `jiagang:${c}`),
    ];
    if (toAdd.length === 0) return;
    setDeferredKongKeys((prev) => Array.from(new Set([...prev, ...toAdd])));
  };

  const tingDiscardMap = useMemo(() => {
    const map = new Map<TileCode, TileCode[]>();
    const opts = gameState.selfActions?.tingOptions ?? [];
    for (const opt of opts) {
      map.set(opt.discardCode, opt.waits);
    }
    return map;
  }, [gameState.selfActions?.tingOptions]);

  const layout = useMemo(() => getRelativeSeats(mySeat ?? 'east'), [mySeat]);

  const bottomSeatData = gameState.seats[layout.bottom];
  const bottomPlayer = seatPlayers[layout.bottom];

  const { baseHandTiles, drawnTile } = useMemo(() => {
    const hand = bottomSeatData.hand;
    if (!hand) return { baseHandTiles: null, drawnTile: null };
    const drawnUid = bottomSeatData.drawnTileUid;
    if (!drawnUid) return { baseHandTiles: hand, drawnTile: null };
    const found = hand.find((t) => t.uid === drawnUid) ?? null;
    if (!found) return { baseHandTiles: hand, drawnTile: null };
    return {
      baseHandTiles: hand.filter((t) => t.uid !== drawnUid),
      drawnTile: found,
    };
  }, [bottomSeatData.hand, bottomSeatData.drawnTileUid]);

  const selectedTile = useMemo(
    () => bottomSeatData.hand?.find((t) => t.uid === selectedTileUid) ?? null,
    [bottomSeatData.hand, selectedTileUid],
  );

  // 自己的手牌在手機版改為雙排完整呈現，不需自動橫向捲動
  useEffect(() => {
    if (!drawnTile?.uid || !handScrollRef.current) return;
    const el = handScrollRef.current;
    if (el.scrollWidth > el.clientWidth) {
      el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
    }
  }, [drawnTile?.uid]);

  const selectedTingWaits = useMemo(() => {
    if (!tingMode || !selectedTile) return null;
    return tingDiscardMap.get(selectedTile.code) ?? null;
  }, [selectedTile, tingDiscardMap, tingMode]);

  const handleHandTileClick = (tileUid: string, tileCode: TileCode, isFlower: boolean) => {
    if (isFlower && hasPendingFlowers) {
      onReplaceFlower();
      return;
    }
    if (!isMyTurnToDiscard) return;

    if (tingMode) {
      if (!tingDiscardMap.has(tileCode)) return;
      if (selectedTileUid === tileUid) {
        setSelectedTileUid(null);
        setTingMode(false);
        onDeclareTing(tileUid);
      } else {
        playSelectSound();
        setSelectedTileUid(tileUid);
      }
      return;
    }

    if (selectedTileUid === tileUid) {
      setSelectedTileUid(null);
      // 若第一次跳出暗槓／加槓時沒槓直接出牌，之後就把該槓自動收在旁邊
      deferCurrentPromptKongs();
      onDiscard(tileUid);
    } else {
      playSelectSound();
      setSelectedTileUid(tileUid);
    }
  };

  // 開局「東位丟骰子＋蓋牌抓東南西北風」階段
  if (gameState.phase === 'seat_dice' && gameState.seatDice) {
    return (
      <SeatDiceStage
        seatDice={gameState.seatDice}
        stakes={gameState.stakes}
        myPlayerId={myPlayerId}
        onRoll={onRollSeatDice}
        onPickWind={onPickSeatWind}
        onReturnToLobby={onReturnToLobby}
      />
    );
  }

  /** 單家正前方的牌河區塊 */
  const renderFrontRiver = (seatKey: SeatKey, align: 'center' | 'left' | 'right' = 'center') => {
    const discards = gameState.seats[seatKey].discards;
    const isLastDiscarder = gameState.lastDiscard?.seat === seatKey;

    return (
      <div
        className={`rounded-lg border transition ${
          phoneLandscape ? 'px-1 py-0.5' : 'px-1 py-1 sm:rounded-xl sm:px-2 sm:py-1.5'
        } ${
          isLastDiscarder
            ? 'border-amber-400/60 bg-emerald-950/75 shadow-inner shadow-amber-500/10'
            : 'border-emerald-200/15 bg-stone-950/35'
        }`}
      >
        {discards.length === 0 ? (
          <div className={`text-center text-emerald-100/35 ${phoneLandscape ? 'py-0 text-[8px]' : 'py-0.5 text-[9px] sm:py-1 sm:text-[10px]'}`}>
            尚未出牌
          </div>
        ) : (
          <div
            className={`flex flex-wrap ${phoneLandscape ? 'gap-[1.5px]' : 'gap-[2px] sm:gap-1'} ${
              align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start'
            }`}
          >
            {discards.map((tile) => {
              const isLatest = gameState.lastDiscard?.tile.uid === tile.uid;
              return <MahjongTile key={tile.uid} tile={tile} size="xs" highlighted={isLatest} />;
            })}
          </div>
        )}
      </div>
    );
  };

  /** 他家玩家資訊卡片（含頭像、講話綠框、手牌張數、花牌、副露與聊天氣泡） */
  const renderOpponentCard = (seatKey: SeatKey, positionLabel: string, compact = false, horizontal = false) => {
    const player = seatPlayers[seatKey];
    const data = gameState.seats[seatKey];
    const isTurn =
      (gameState.phase === 'playing_discard' && gameState.turnSeat === seatKey) ||
      (gameState.phase === 'opening_flowers' && gameState.openingFlowerSeats.includes(seatKey));
    const isDealer = gameState.dealerSeat === seatKey;
    const isSpeaking = Boolean(player && speakingMap[player.id]);
    const isOffline = Boolean(player && !player.isConnected);
    const bubble = player ? seatBubbles[player.id] : undefined;
    const visibleBacks = Math.min(data.handCount, compact ? 10 : 17);

    return (
      <div
        className={`relative flex flex-col rounded-xl border backdrop-blur-sm transition ${
          phoneLandscape
            ? 'gap-0.5 px-1.5 py-0.5'
            : 'gap-0.5 px-1.5 py-1 sm:gap-1 sm:rounded-2xl sm:px-2.5 sm:py-1.5'
        } ${
          isTurn
            ? 'border-amber-400/85 bg-emerald-950/90 shadow-md shadow-amber-500/20'
            : 'border-emerald-300/20 bg-stone-950/65'
        }`}
      >
        {/* 牌桌短暫聊天／電腦垃圾話氣泡（手機橫向改為懸浮不擠壓牌桌高度） */}
        {bubble && (
          <div
            className={`pointer-events-none flex items-start gap-1 rounded-xl border border-amber-300/75 bg-stone-900/95 font-bold leading-snug text-amber-100 shadow-lg shadow-amber-950/50 ${
              phoneLandscape
                ? 'absolute -top-6 left-1/2 z-30 w-max max-w-[190px] -translate-x-1/2 px-2 py-0.5 text-[10px]'
                : 'px-2 py-1 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs'
            }`}
          >
            <MessageCircle className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
            <span className={phoneLandscape ? 'truncate' : ''}>{bubble.text}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-1 sm:gap-1.5">
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            {/* 醒目方位印章 */}
            <div
              className={`flex shrink-0 items-center justify-center rounded-lg border-2 font-black shadow-md ${
                phoneLandscape ? 'h-5 w-5 text-[10px]' : 'h-6 w-6 text-xs sm:h-9 sm:w-9 sm:rounded-xl sm:text-lg'
              } ${
                isSpeaking
                  ? 'speaking-glow border-emerald-400 bg-emerald-900 text-emerald-200 ring-2 ring-emerald-400 sm:ring-0'
                  : isTurn
                    ? 'border-amber-200 bg-gradient-to-br from-amber-400 to-amber-500 text-stone-950 shadow-amber-400/40'
                    : 'border-amber-400/75 bg-gradient-to-br from-emerald-900 to-stone-950 text-amber-300'
              }`}
              title={SEAT_LABELS[seatKey]}
            >
              {SEAT_SHORT_LABELS[seatKey]}
            </div>

            <div className={`relative shrink-0 ${phoneLandscape ? 'hidden' : 'hidden sm:block'}`}>
              <div
                style={{ backgroundColor: player?.avatarColor ?? '#059669' }}
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-white ${
                  isSpeaking ? 'speaking-glow ring-2 ring-emerald-400' : 'ring-1 ring-white/25'
                }`}
              >
                {player ? Array.from(player.nickname)[0] : SEAT_SHORT_LABELS[seatKey]}
              </div>
              {isSpeaking && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 text-stone-950">
                  <Volume2 className="h-2.5 w-2.5" />
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1">
                <span
                  className={`truncate font-bold text-stone-100 ${
                    phoneLandscape ? 'max-w-[74px] text-[10px]' : 'text-[11px] sm:text-sm'
                  }`}
                >
                  {player?.nickname ?? SEAT_LABELS[seatKey]}
                </span>
                {player?.isBot && player.botDifficulty && !phoneLandscape && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-200 sm:text-[10px]">
                    <Bot className="h-2.5 w-2.5" />
                    {BOT_DIFFICULTY_LABELS[player.botDifficulty]}
                  </span>
                )}
                {isDealer && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-md border border-amber-300 bg-gradient-to-br from-rose-600 to-red-700 font-black leading-none text-amber-100 shadow-md shadow-rose-950/70 ${
                      phoneLandscape ? 'px-1 py-0.5 text-[9px]' : 'px-1.5 py-0.5 text-[10px] sm:rounded-lg sm:border-2 sm:px-2 sm:text-sm'
                    }`}
                  >
                    莊{gameState.streak > 0 ? `連${gameState.streak}` : ''}
                  </span>
                )}
                {data.isTing && (
                  <span className="inline-flex items-center gap-0.5 rounded-md border border-violet-300 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1 py-0.5 text-[9px] font-black leading-none text-white shadow">
                    <Flame className="h-2.5 w-2.5 text-amber-300" />
                    聽
                  </span>
                )}
              </div>
              <div
                className={`flex flex-wrap items-center gap-1 text-emerald-200/75 ${
                  phoneLandscape ? 'text-[8.5px] leading-tight' : 'text-[9px] sm:text-[10px]'
                }`}
              >
                {!phoneLandscape && (
                  <>
                    <span>{positionLabel}</span>
                    <span>•</span>
                  </>
                )}
                <span>{data.handCount}張</span>
                <span>•</span>
                <span className="font-bold text-amber-300">
                  ${(gameState.chips[seatKey] ?? 5000).toLocaleString()}
                </span>
                {isOffline && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 text-amber-300">
                    <WifiOff className="h-2.5 w-2.5" />
                    重連
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 橫向精簡模式（對家）：副露併入右側，大幅節省垂直高度 */}
          {horizontal && data.melds.length > 0 && (
            <div className={phoneLandscape ? 'flex flex-wrap items-center gap-0.5' : 'hidden flex-wrap items-center gap-1 sm:flex'}>
              {data.melds.map((meld, idx) => (
                <MeldBadge key={`${seatKey}-meld-h-${idx}`} meld={meld} isOwner={false} />
              ))}
            </div>
          )}

          {data.flowers.length > 0 && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5 sm:gap-1">
              {data.flowers.map((f) => {
                const hasTai = isScoringFlower(f, seatKey, data.flowers);
                return (
                  <span
                    key={f.uid}
                    title={hasTai ? `${f.label}（正花／花槓有台！）` : `${f.label}（無台花牌）`}
                    className={`inline-flex items-center gap-0.5 rounded font-black transition ${
                      phoneLandscape ? 'px-1 py-0 text-[8.5px]' : 'px-1.5 py-0.5 text-[10px]'
                    } ${
                      hasTai
                        ? 'border border-amber-200 bg-gradient-to-br from-amber-400 via-yellow-300 to-amber-500 text-stone-950 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                        : 'border border-purple-400/35 bg-purple-950/65 text-purple-200/80'
                    }`}
                  >
                    <span>{f.label}</span>
                    {hasTai && <span className="text-[7.5px] font-black text-rose-700">台</span>}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* 隱藏手牌牌背（桌機非橫向精簡卡片才顯示，手機橫向省略以省高度） */}
        {!horizontal && !phoneLandscape && (
          <div className="hidden flex-wrap items-center gap-0.5 sm:flex">
            {Array.from({ length: visibleBacks }).map((_, idx) => (
              <div
                key={`${seatKey}-back-${idx}`}
                className="h-4 w-3 rounded-[2px] border border-emerald-300/35 bg-gradient-to-b from-emerald-600 to-emerald-900"
              />
            ))}
          </div>
        )}

        {data.melds.length > 0 && !(horizontal && phoneLandscape) && (
          <div className={`flex flex-wrap gap-0.5 pt-0.5 sm:gap-1 ${horizontal ? 'sm:hidden' : ''}`}>
            {data.melds.map((meld, idx) => (
              <MeldBadge key={`${seatKey}-meld-${idx}`} meld={meld} isOwner={false} />
            ))}
          </div>
        )}
      </div>
    );
  };

  const claimSecLeft = gameState.claimDeadlineAt
    ? Math.max(0, Math.ceil((gameState.claimDeadlineAt - now) / 1000))
    : null;

  const openingFlowerNames = gameState.openingFlowerSeats
    .map((s) => seatPlayers[s]?.nickname ?? SEAT_LABELS[s])
    .join('、');

  const hasCenterSelfPrompt = Boolean(
    gameState.selfActions &&
      (gameState.selfActions.pendingFlowers.length > 0 ||
        gameState.selfActions.canZimo ||
        gameState.selfActions.tingOptions.length > 0 ||
        promptAngangCodes.length > 0 ||
        promptJiagangCodes.length > 0),
  );
  const hasPromptActive = Boolean(gameState.claimPrompt || hasCenterSelfPrompt);

  /** 中央輪次、特大號倒數秒數與視覺化牌山剩餘張數指示盤 */
  const renderCenterCompass = (compact = false) => (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-amber-400/35 bg-stone-950/75 text-center shadow-inner ${
        phoneLandscape ? 'gap-0.5 rounded-xl px-1.5 py-1' : 'gap-1.5 px-2.5 py-2'
      }`}
    >
      <div
        className={`flex flex-wrap items-center justify-center font-black text-amber-300 ${
          phoneLandscape ? 'gap-1 text-[9.5px]' : 'gap-1.5 text-xs'
        }`}
      >
        <span
          className={`rounded bg-amber-400 font-black text-stone-950 ${
            phoneLandscape ? 'px-1 py-0 text-[9px]' : 'px-1.5 py-0.5 text-[11px]'
          }`}
        >
          {gameState.windLabel}
        </span>
        {gameState.phase === 'opening_flowers' ? (
          <span className="inline-flex items-center gap-0.5 text-pink-200">
            <Flower2 className="h-3 w-3 text-pink-300" />
            {phoneLandscape ? '補花中' : `補花中：${openingFlowerNames}`}
          </span>
        ) : gameState.phase === 'claiming' ? (
          <span className="inline-flex items-center gap-0.5 text-amber-200">吃碰槓胡</span>
        ) : gameState.phase === 'finished' ? (
          <span>本局結束</span>
        ) : (
          <span className="truncate">
            輪到 {SEAT_SHORT_LABELS[gameState.turnSeat]}・
            {seatPlayers[gameState.turnSeat]?.nickname ?? SEAT_LABELS[gameState.turnSeat]}
          </span>
        )}
      </div>

      {/* 吃碰槓胡倒數時：在牌桌正中央顯示超大號倒數秒數！ */}
      {gameState.phase === 'claiming' && claimSecLeft !== null && (
        <div
          className={`flex items-center justify-center gap-1.5 rounded-xl border-2 shadow-lg ${
            phoneLandscape ? 'px-2.5 py-0.5' : 'px-4 py-1'
          } ${
            claimSecLeft <= 3
              ? 'animate-pulse border-rose-400 bg-rose-950/90 text-rose-200 shadow-rose-500/40'
              : 'border-amber-400 bg-amber-950/80 text-amber-200 shadow-amber-500/30'
          }`}
        >
          <Clock
            className={`${phoneLandscape ? 'h-3.5 w-3.5' : 'h-5 w-5'} ${
              claimSecLeft <= 3 ? 'text-rose-400' : 'text-amber-300'
            }`}
          />
          <span
            className={`font-black leading-none tabular-nums ${
              phoneLandscape ? 'text-xl' : 'text-3xl sm:text-4xl'
            }`}
          >
            {claimSecLeft}
          </span>
          <span className="text-[10px] font-bold opacity-85">秒</span>
        </div>
      )}

      {/* 1:1 逐張減少的麻將牌山與最後 16 張紅金流局牆 */}
      {phoneLandscape ? (
        <div className="flex items-center gap-1 text-[9.5px] font-bold text-emerald-200">
          <span>剩</span>
          <span className="text-xs font-black text-amber-300 tabular-nums">{gameState.playableRemaining}</span>
          <span>張</span>
          <span className="text-[8.5px] text-rose-300/80">(鐵8墩)</span>
        </div>
      ) : (
        <TileWallCounter
          playableRemaining={gameState.playableRemaining}
          wallRemaining={gameState.wallRemaining}
          compact={compact}
        />
      )}
    </div>
  );

  return (
    <div
      data-phone-landscape={phoneLandscape ? 'true' : undefined}
      className={`flex h-full min-h-0 w-full flex-col ${phoneLandscape ? 'gap-0.5' : 'gap-1.5 sm:gap-2.5'} ${shaking ? 'win-screen-shake' : ''}`}
    >
      {/* 全場吃／碰／槓／補花大字動畫 */}
      <ActionEffectOverlay event={activeEffect} seatPlayers={seatPlayers} />

      {/* 震撼胡牌／自摸與放槍者烏雲閃電懊惱全螢幕特效 */}
      {gameState.phase === 'finished' && showWinOverlay && (
        <WinDramaticOverlay
          gameState={gameState}
          seatPlayers={seatPlayers}
          onSkip={() => {
            if (resultDelayTimerRef.current !== null) {
              window.clearTimeout(resultDelayTimerRef.current);
              resultDelayTimerRef.current = null;
            }
            setShowWinOverlay(false);
            setShowResultModal(true);
          }}
        />
      )}

      {/* 結算視窗 */}
      {gameState.phase === 'finished' && showResultModal && (
        <RoundResultModal
          gameState={gameState}
          seatPlayers={seatPlayers}
          isSeatedPlayer={mySeat !== null}
          onNextRound={onNextRound}
          onReturnToLobby={onReturnToLobby}
        />
      )}

      {/* 經典絨布牌桌外框（手機橫向收緊邊距確保四家＋牌河＋17張手牌全部一屏顯示） */}
      <div
        className={`mahjong-wood-frame flex min-h-0 flex-1 flex-col ${
          phoneLandscape ? 'rounded-xl p-0.5' : 'rounded-2xl p-0.5 sm:rounded-[2.25rem] sm:p-3'
        }`}
      >
        <div
          className={`mahjong-felt flex min-h-0 flex-1 flex-col justify-between border-amber-400/30 ${
            phoneLandscape
              ? 'gap-0.5 rounded-lg border p-1'
              : 'gap-1 rounded-xl border-2 p-1 sm:gap-3 sm:rounded-[1.75rem] sm:p-3.5'
          }`}
        >
          {/* 頂部對局資訊條（手機橫向改併入下方對家左右兩側，再省出 26px 給四方牌河與手牌！） */}
          {!phoneLandscape && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-emerald-200/15 pb-1.5 sm:pb-2">
              <div className="flex flex-wrap items-center gap-1 text-[11px] sm:gap-1.5 sm:text-xs">
                <span className="rounded-md bg-amber-400 px-1.5 py-0.5 font-black text-stone-950 sm:px-2">
                  {gameState.windLabel}
                  {gameState.streak > 0 ? ` 連${gameState.streak}拉${gameState.streak}` : ''}
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-400/40 bg-stone-950/60 px-1.5 py-0.5 font-bold text-amber-200 sm:px-2">
                  <Coins className="h-2.5 w-2.5 text-amber-300 sm:h-3 sm:w-3" />
                  {gameState.stakes.base}/{gameState.stakes.tai}
                </span>
                <span className="rounded-md border border-emerald-300/30 bg-stone-950/60 px-1.5 py-0.5 font-semibold text-emerald-100 sm:px-2">
                  剩 {gameState.playableRemaining} 張
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5">
                <span className="hidden max-w-[220px] truncate rounded-full bg-stone-950/60 px-2.5 py-0.5 text-[11px] text-emerald-200 md:inline">
                  {gameState.lastEvent.text}
                </span>
                {mySeat !== null && (
                  <button
                    type="button"
                    onClick={onLeaveTable}
                    title="中途離桌（若桌上仍有其他真人將由電腦代打接手）"
                    className="flex items-center gap-0.5 rounded-lg border border-rose-500/60 bg-rose-950/75 px-2 py-1 text-[11px] font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-900/80 active:scale-95 sm:px-2.5 sm:text-xs"
                  >
                    <LogOut className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    <span>離桌</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="flex items-center gap-0.5 rounded-lg border border-stone-600/80 bg-stone-950/75 px-2 py-1 text-[11px] font-medium text-stone-200 transition hover:border-amber-400/60 hover:text-amber-200 active:scale-95 sm:px-2.5 sm:text-xs"
                >
                  <RotateCcw className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>結束</span>
                </button>
              </div>
            </div>
          )}

          {/* ===== 四家牌桌與「打在各家正前方」的四方牌河 ===== */}
          <div
            className={`custom-scrollbar flex min-h-0 flex-1 flex-col justify-between overflow-y-auto pr-0.5 ${
              phoneLandscape ? 'gap-0.5' : 'gap-1.5 sm:gap-2'
            }`}
          >
            {/* 1. 對家（最上方）＋ 對家正前方的牌河 */}
            {phoneLandscape ? (
              <div className="flex w-full flex-col gap-0.5">
                <div className="grid grid-cols-12 items-center gap-1">
                  <div className="col-span-3 flex flex-wrap items-center gap-1 text-[9px]">
                    <span className="rounded bg-amber-400 px-1 py-0.5 font-black text-stone-950">
                      {gameState.windLabel}
                      {gameState.streak > 0 ? ` 連${gameState.streak}` : ''}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded border border-amber-400/40 bg-stone-950/60 px-1 py-0.5 font-bold text-amber-200">
                      {gameState.stakes.base}/{gameState.stakes.tai}
                    </span>
                  </div>
                  <div className="col-span-6">{renderOpponentCard(layout.top, '對家', true, true)}</div>
                  <div className="col-span-3 flex items-center justify-end gap-1">
                    {mySeat !== null && (
                      <button
                        type="button"
                        onClick={onLeaveTable}
                        className="flex items-center gap-0.5 rounded-md border border-rose-500/60 bg-rose-950/75 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 active:scale-95"
                      >
                        <LogOut className="h-2.5 w-2.5" />
                        <span>離桌</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onReturnToLobby}
                      className="flex items-center gap-0.5 rounded-md border border-stone-600/80 bg-stone-950/75 px-1.5 py-0.5 text-[9px] font-medium text-stone-200 active:scale-95"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>結束</span>
                    </button>
                  </div>
                </div>
                <div className="mx-auto w-full max-w-lg">{renderFrontRiver(layout.top, 'center')}</div>
              </div>
            ) : (
              <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-1">
                <div className="w-full max-w-xl">{renderOpponentCard(layout.top, '對家', true, true)}</div>
                <div className="w-full max-w-lg">{renderFrontRiver(layout.top, 'center')}</div>
              </div>
            )}

            {/* 2. 中列：手機橫向與桌面版皆採正統 12 欄十字排法；手機直向採上下兩欄 */}
            <div className={`my-auto flex flex-col ${phoneLandscape ? 'gap-0.5' : 'gap-1.5'}`}>
              {!phoneLandscape && (
                <>
                  {/* 手機直向中央輪次與牌山條 */}
                  <div className="lg:hidden">{renderCenterCompass(true)}</div>

                  {/* 手機直向左右兩欄（上家＋正前方牌河 | 下家＋正前方牌河） */}
                  <div className="grid grid-cols-2 gap-1.5 lg:hidden">
                    <div className="flex flex-col gap-1">
                      {renderOpponentCard(layout.left, '上家', true)}
                      {renderFrontRiver(layout.left, 'left')}
                    </div>
                    <div className="flex flex-col gap-1">
                      {renderOpponentCard(layout.right, '下家', true)}
                      {renderFrontRiver(layout.right, 'right')}
                    </div>
                  </div>
                </>
              )}

              {/* 正統十字排法（手機橫向＋桌機版）：左(上家+牌河) - 中(羅盤+倒數) - 右(牌河+下家) */}
              <div
                className={
                  phoneLandscape
                    ? 'grid grid-cols-12 items-center gap-1'
                    : 'hidden items-center gap-2 lg:grid lg:grid-cols-12'
                }
              >
                <div className="col-span-2">{renderOpponentCard(layout.left, '上家', phoneLandscape)}</div>
                <div className="col-span-3">{renderFrontRiver(layout.left, 'left')}</div>
                <div className="col-span-2">{renderCenterCompass(phoneLandscape)}</div>
                <div className="col-span-3">{renderFrontRiver(layout.right, 'right')}</div>
                <div className="col-span-2">{renderOpponentCard(layout.right, '下家', phoneLandscape)}</div>
              </div>
            </div>

            {/* 3. 自己正前方的牌河（完整顯示不被裁切） */}
            <div className="mx-auto w-full max-w-lg">
              {renderFrontRiver(layout.bottom, 'center')}
            </div>
          </div>

          {/* ===== 下方操作錨點區（吃碰槓胡浮在手牌正上方，絕不擠掉手牌！） ===== */}
          <div className="relative shrink-0">
            {/* 吃碰槓胡／補花／自摸／聽牌浮動提示列 */}
            {hasPromptActive && (
              <div
                className={
                  phoneLandscape
                    ? 'absolute bottom-full left-1/2 z-30 mb-1 w-max max-w-[96vw] -translate-x-1/2'
                    : 'mb-2 lg:mb-2'
                }
              >
                <ActionPromptBar
                  claimPrompt={gameState.claimPrompt}
                  selfActions={gameState.selfActions}
                  promptAngangCodes={promptAngangCodes}
                  promptJiagangCodes={promptJiagangCodes}
                  tingMode={tingMode}
                  onToggleTingMode={() => {
                    setTingMode((prev) => {
                      const next = !prev;
                      setSelectedTileUid(null);
                      return next;
                    });
                  }}
                  onDeferKongs={deferCurrentPromptKongs}
                  onClaim={onClaim}
                  onReplaceFlower={onReplaceFlower}
                  onZimo={onZimo}
                  onSelfKong={onSelfKong}
                />
              </div>
            )}

            {/* 輪到自己出牌時的超醒目發光提示橫條（手機橫向改併入下方手牌標題列以節省高度） */}
            {isMyTurnToDiscard && !tingMode && !phoneLandscape && (
              <div className="mb-1.5 flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-500/25 via-yellow-400/35 to-amber-500/25 px-3 py-1 text-xs font-black text-amber-200 shadow sm:text-sm">
                <Sparkles className="h-4 w-4 animate-pulse text-yellow-300" />
                <span>
                  {selectedTile
                    ? `換你出牌！已選取「${selectedTile.label}」，再點一次確認打出`
                    : '換你出牌！請點選一張手牌浮起，再點一次打出'}
                </span>
              </div>
            )}

            {/* 自己的手牌與副露區 */}
            <div
              className={`rounded-xl border transition ${
                phoneLandscape ? 'px-1.5 py-1' : 'px-1 py-1.5 sm:rounded-2xl sm:p-2.5'
              } ${
                hasPendingFlowers
                  ? 'border-pink-400 bg-stone-950/90 shadow-lg shadow-pink-500/20'
                  : isMyTurnToDiscard
                    ? 'my-turn-glow border-amber-300 bg-stone-950/90'
                    : 'border-emerald-300/25 bg-stone-950/70'
              }`}
            >
              {bottomPlayer && seatBubbles[bottomPlayer.id] && (
                <div className="pointer-events-none mb-1 flex items-center gap-1.5 rounded-xl border border-amber-300/75 bg-stone-900/95 px-2.5 py-1 text-[11px] font-bold text-amber-100 shadow sm:text-xs">
                  <MessageCircle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{seatBubbles[bottomPlayer.id].text}</span>
                </div>
              )}
              <div className={`flex flex-wrap items-center justify-between gap-1 ${phoneLandscape ? 'mb-0.5' : 'mb-1 px-0.5 sm:gap-1.5 sm:px-0'}`}>
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  {/* 自己座位的醒目大方位印章 */}
                  <div
                    className={`flex shrink-0 items-center justify-center rounded-lg border-2 font-black shadow-md ${
                      phoneLandscape ? 'h-6 w-6 text-xs' : 'h-7 w-7 text-sm sm:h-10 sm:w-10 sm:rounded-xl sm:text-xl'
                    } ${
                      bottomPlayer && speakingMap[bottomPlayer.id]
                        ? 'speaking-glow border-emerald-400 bg-emerald-900 text-emerald-200 ring-2 ring-emerald-400 sm:ring-0'
                        : isMyTurnToDiscard
                          ? 'border-amber-200 bg-gradient-to-br from-amber-400 to-amber-500 text-stone-950 shadow-amber-400/40'
                          : 'border-amber-400/80 bg-gradient-to-br from-emerald-900 to-stone-950 text-amber-300'
                    }`}
                    title={SEAT_LABELS[layout.bottom]}
                  >
                    {SEAT_SHORT_LABELS[layout.bottom]}
                  </div>

                  <div
                    style={{ backgroundColor: bottomPlayer?.avatarColor ?? '#059669' }}
                    className={`h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black text-white ${
                      phoneLandscape ? 'hidden' : 'hidden sm:flex'
                    } ${
                      bottomPlayer && speakingMap[bottomPlayer.id]
                        ? 'speaking-glow ring-2 ring-emerald-400'
                        : 'ring-2 ring-amber-300/60'
                    }`}
                  >
                    {bottomPlayer ? Array.from(bottomPlayer.nickname)[0] : SEAT_SHORT_LABELS[layout.bottom]}
                  </div>
                  <div className="min-w-0">
                    <div className={`flex flex-wrap items-center gap-1 ${phoneLandscape ? 'text-[11px]' : 'gap-1.5 text-xs sm:text-sm'}`}>
                      <span className="truncate font-bold text-stone-100">
                        {bottomPlayer?.nickname ?? '玩家'}
                        {bottomPlayer?.id === myPlayerId ? '（你）' : ''}
                      </span>
                      {phoneLandscape && isMyTurnToDiscard && !tingMode && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950">
                          <Sparkles className="h-2.5 w-2.5" />
                          換你出牌！
                        </span>
                      )}
                      {gameState.dealerSeat === layout.bottom && (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-md border border-amber-300 bg-gradient-to-br from-rose-600 to-red-700 font-black leading-none text-amber-100 shadow-md shadow-rose-950/70 ${
                            phoneLandscape ? 'px-1 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs sm:rounded-lg sm:border-2 sm:text-sm'
                          }`}
                        >
                          莊{gameState.streak > 0 ? `連${gameState.streak}` : ''}
                        </span>
                      )}
                      {bottomSeatData.isTing && (
                        <span className="inline-flex items-center gap-0.5 rounded-md border border-violet-300 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow">
                          <Lock className="h-2.5 w-2.5 text-amber-300" />
                          已聽牌
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black text-amber-300 sm:text-[11px]">
                        <Coins className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                        ${(gameState.chips[layout.bottom] ?? 5000).toLocaleString()}
                      </span>
                    </div>
                    {!phoneLandscape && (
                      <p className="truncate text-[10px] text-emerald-200/80 sm:text-[11px]">
                        {mySeat === null
                          ? '觀戰視角'
                          : bottomSeatData.isTing
                            ? `🔒 手牌已鎖定（自動摸打中）${
                                bottomSeatData.tingWaits && bottomSeatData.tingWaits.length > 0
                                  ? `・聽：${bottomSeatData.tingWaits.map((c) => getCodeLabel(c)).join('、')}`
                                  : ''
                              }`
                            : hasPendingFlowers
                              ? '請點擊上方「補花」或閃爍花牌'
                              : gameState.phase === 'opening_flowers'
                                ? '等待其他玩家補花...'
                                : tingMode
                                  ? selectedTile && selectedTingWaits
                                    ? `打出「${selectedTile.label}」→ 聽：${selectedTingWaits.map((c) => getCodeLabel(c)).join('、')}`
                                    : '請點選發亮的可聽手牌預覽聽張，再點一次確認聽牌！'
                                  : isMyTurnToDiscard
                                    ? selectedTile
                                      ? `已選「${selectedTile.label}」，再點一次出牌`
                                      : '輪到你！點一下選牌、再點出牌'
                                    : `手牌 ${bottomSeatData.handCount} 張・等待他家`}
                      </p>
                    )}
                  </div>
                </div>

                {/* 副露直接併入頂部同一列（大幅省出上方牌河高度！） */}
                {bottomSeatData.melds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {bottomSeatData.melds.map((meld, idx) => (
                      <MeldBadge key={`self-meld-${idx}`} meld={meld} isOwner={mySeat === layout.bottom} />
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* 已收在旁邊的暗槓／加槓選項：輪到自己時隨時可自己決定要不要槓！ */}
                  {isMyTurnToDiscard && !tingMode && (sideAngangCodes.length > 0 || sideJiagangCodes.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-950/45 px-1.5 py-0.5">
                      <span className="text-[10px] font-bold text-amber-200">可補槓：</span>
                      {sideAngangCodes.map((code) => (
                        <button
                          key={`side-an-${code}`}
                          type="button"
                          onClick={() => onSelfKong('angang', code)}
                          className="rounded bg-amber-500 px-2 py-0.5 text-[11px] font-black text-stone-950 transition hover:bg-amber-400 active:scale-95"
                        >
                          暗槓 {getCodeLabel(code)}
                        </button>
                      ))}
                      {sideJiagangCodes.map((code) => (
                        <button
                          key={`side-jia-${code}`}
                          type="button"
                          onClick={() => onSelfKong('jiagang', code)}
                          className="rounded bg-emerald-500 px-2 py-0.5 text-[11px] font-black text-stone-950 transition hover:bg-emerald-400 active:scale-95"
                        >
                          加槓 {getCodeLabel(code)}
                        </button>
                      ))}
                    </div>
                  )}

                  {isMyTurnToDiscard && selectedTile && (
                    <button
                      type="button"
                      onClick={() => {
                        const uid = selectedTile.uid;
                        setSelectedTileUid(null);
                        if (tingMode) {
                          setTingMode(false);
                          onDeclareTing(uid);
                        } else {
                          deferCurrentPromptKongs();
                          onDiscard(uid);
                        }
                      }}
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black shadow transition active:scale-95 ${
                        tingMode
                          ? 'bg-gradient-to-r from-violet-500 to-amber-400 text-stone-950 hover:brightness-110'
                          : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                      }`}
                    >
                      {tingMode ? <Flame className="h-3 w-3" /> : <Send className="h-3 w-3" />}
                      <span>{tingMode ? `確認聽牌打出「${selectedTile.label}」` : `打出「${selectedTile.label}」`}</span>
                    </button>
                  )}

                  {bottomSeatData.flowers.length > 0 && (
                    <div className="flex items-center gap-1">
                      {bottomSeatData.flowers.map((f) => (
                        <MahjongTile
                          key={f.uid}
                          tile={f}
                          size="xs"
                          scoringFlower={isScoringFlower(f, layout.bottom, bottomSeatData.flowers)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 自己的手牌：手機橫向採單排 17 張全展開免滑動；手機直向雙排顯示；桌機單排呈現 */}
              <div
                ref={handScrollRef}
                className={`custom-scrollbar flex items-end justify-center ${
                  phoneLandscape
                    ? 'overflow-x-visible pb-0 pt-2.5'
                    : 'pb-0.5 pt-3.5 sm:overflow-x-auto sm:pb-0.5 sm:pt-4'
                }`}
              >
                {baseHandTiles ? (
                  <div
                    className={`flex items-end justify-center ${
                      phoneLandscape
                        ? 'flex-nowrap gap-[2px]'
                        : 'flex-wrap gap-x-[2px] gap-y-2.5 sm:flex-nowrap sm:gap-1.5'
                    } ${bottomSeatData.isTing ? 'opacity-80' : ''}`}
                  >
                    {baseHandTiles.map((tile) => {
                      const isFlower = tile.suit === 'flower';
                      const isTingCandidate = tingMode && tingDiscardMap.has(tile.code);
                      const dimmedForTing = tingMode && !isTingCandidate;
                      const canClick = tingMode
                        ? isTingCandidate
                        : isMyTurnToDiscard || (isFlower && hasPendingFlowers);
                      return (
                        <div key={tile.uid} className={dimmedForTing ? 'opacity-35 transition' : 'transition'}>
                          <MahjongTile
                            tile={tile}
                            size="hand"
                            interactive={canClick}
                            selected={selectedTileUid === tile.uid}
                            highlighted={isTingCandidate}
                            flowerGlow={isFlower && hasPendingFlowers}
                            onClick={() => handleHandTileClick(tile.uid, tile.code, isFlower)}
                          />
                        </div>
                      );
                    })}

                    {drawnTile && (
                      <div
                        className={`flex items-end border-l-2 border-dashed border-amber-400/70 ${
                          phoneLandscape ? 'ml-1.5 pl-1.5' : 'ml-1 pl-1 sm:ml-4 sm:pl-4'
                        } ${
                          tingMode && !tingDiscardMap.has(drawnTile.code) ? 'opacity-35 transition' : 'transition'
                        }`}
                      >
                        <MahjongTile
                          tile={drawnTile}
                          size="hand"
                          newlyDrawn
                          interactive={
                            tingMode
                              ? tingDiscardMap.has(drawnTile.code)
                              : isMyTurnToDiscard || (drawnTile.suit === 'flower' && hasPendingFlowers)
                          }
                          selected={selectedTileUid === drawnTile.uid}
                          highlighted={tingMode && tingDiscardMap.has(drawnTile.code)}
                          flowerGlow={drawnTile.suit === 'flower' && hasPendingFlowers}
                          onClick={() => handleHandTileClick(drawnTile.uid, drawnTile.code, drawnTile.suit === 'flower')}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-end justify-center gap-0.5 sm:gap-1">
                    {Array.from({ length: bottomSeatData.handCount }).map((_, idx) => (
                      <MahjongTile key={`spec-back-${idx}`} faceDown size="xs" />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
