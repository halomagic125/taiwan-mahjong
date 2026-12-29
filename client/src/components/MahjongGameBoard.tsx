import { Bot, Clock, Coins, Flame, Flower2, Lock, LogOut, MessageCircle, RotateCcw, Send, Volume2, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BOT_DIFFICULTY_LABELS,
  SEAT_LABELS,
  SEAT_ORDER,
  SEAT_SHORT_LABELS,
  type ChatMessage,
  type PlayerInfo,
  type SeatKey,
} from '../types/lobby';
import { getCodeLabel, type ClaimDecision, type ClientGameState, type GameEventLog, type Meld, type TileCode } from '../types/mahjong';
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
  myPlayerId: string | null;
  mySeat: SeatKey | null;
  speakingMap: Record<string, boolean>;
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
        return <MahjongTile key={t.uid} tile={t} faceDown={hideFace} size="xs" />;
      })}
    </div>
  );
}

export function MahjongGameBoard({
  gameState,
  seatPlayers,
  messages,
  myPlayerId,
  mySeat,
  speakingMap,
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
  const [now, setNow] = useState(() => Date.now());
  const [activeEffect, setActiveEffect] = useState<GameEventLog | null>(null);
  const [showWinOverlay, setShowWinOverlay] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [seatBubbles, setSeatBubbles] = useState<Record<string, { id: string; text: string }>>({});

  const lastHandledEventIdRef = useRef<string | null>(null);
  const lastBubbleMsgIdRef = useRef<string | null>(messages[messages.length - 1]?.id ?? null);
  const effectTimerRef = useRef<number | null>(null);
  const resultDelayTimerRef = useRef<number | null>(null);
  const bubbleTimersRef = useRef<Map<string, number>>(new Map());
  const handScrollRef = useRef<HTMLDivElement | null>(null);

  // 監聽聊天室新訊息，在該玩家頭像旁顯示短暫對話氣泡
  useEffect(() => {
    const latest = messages[messages.length - 1];
    if (!latest || latest.id === lastBubbleMsgIdRef.current) return;
    lastBubbleMsgIdRef.current = latest.id;
    if (latest.type !== 'user' || !latest.senderId) return;

    const senderId = latest.senderId;
    const msgId = latest.id;
    setSeatBubbles((prev) => ({
      ...prev,
      [senderId]: { id: msgId, text: latest.text },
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
    }, 4200);
    bubbleTimersRef.current.set(senderId, timer);
  }, [messages]);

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
        className={`rounded-xl border px-2 py-1.5 transition ${
          isLastDiscarder
            ? 'border-amber-400/60 bg-emerald-950/75 shadow-inner shadow-amber-500/10'
            : 'border-emerald-200/15 bg-stone-950/35'
        }`}
      >
        {discards.length === 0 ? (
          <div className="py-1 text-center text-[10px] text-emerald-100/35">尚未出牌</div>
        ) : (
          <div
            className={`flex flex-wrap gap-0.5 sm:gap-1 ${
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
        className={`relative flex flex-col gap-1 rounded-xl border px-2 py-1.5 backdrop-blur-sm transition sm:rounded-2xl sm:px-2.5 sm:py-1.5 ${
          isTurn
            ? 'border-amber-400/85 bg-emerald-950/90 shadow-md shadow-amber-500/20'
            : 'border-emerald-300/20 bg-stone-950/65'
        }`}
      >
        {/* 牌桌短暫聊天／垃圾話氣泡 */}
        {bubble && (
          <div className="pointer-events-none flex items-start gap-1 rounded-lg border border-amber-300/50 bg-stone-900/95 px-2 py-1 text-[10px] font-medium leading-snug text-amber-100 shadow-lg sm:text-[11px]">
            <MessageCircle className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
            <span>{bubble.text}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-2">
            {/* 醒目大方塊方位印章（東／南／西／北） */}
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 text-base font-black shadow-md sm:h-9 sm:w-9 sm:text-lg ${
                isTurn
                  ? 'border-amber-200 bg-gradient-to-br from-amber-400 to-amber-500 text-stone-950 shadow-amber-400/40'
                  : 'border-amber-400/75 bg-gradient-to-br from-emerald-900 to-stone-950 text-amber-300'
              }`}
              title={SEAT_LABELS[seatKey]}
            >
              {SEAT_SHORT_LABELS[seatKey]}
            </div>

            <div className="relative shrink-0">
              <div
                style={{ backgroundColor: player?.avatarColor ?? '#059669' }}
                className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-black text-white sm:h-8 sm:w-8 sm:text-xs ${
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
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-xs font-bold text-stone-100 sm:text-sm">
                  {player?.nickname ?? SEAT_LABELS[seatKey]}
                </span>
                {player?.isBot && player.botDifficulty && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/20 px-1 py-0.5 text-[10px] font-bold text-sky-200">
                    <Bot className="h-2.5 w-2.5" />
                    {BOT_DIFFICULTY_LABELS[player.botDifficulty]}
                  </span>
                )}
                {isDealer && (
                  <span className="inline-flex items-center gap-0.5 rounded-lg border-2 border-amber-300 bg-gradient-to-br from-rose-600 to-red-700 px-2 py-0.5 text-xs font-black leading-none text-amber-100 shadow-md shadow-rose-950/70 sm:text-sm">
                    莊{gameState.streak > 0 ? ` 連${gameState.streak}` : ''}
                  </span>
                )}
                {data.isTing && (
                  <span className="inline-flex items-center gap-0.5 rounded-lg border border-violet-300 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1.5 py-0.5 text-[11px] font-black leading-none text-white shadow">
                    <Flame className="h-3 w-3 text-amber-300" />
                    聽牌中
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[10px] text-emerald-200/75">
                <span>{positionLabel}</span>
                <span>•</span>
                <span>{data.handCount} 張</span>
                <span>•</span>
                <span className="font-bold text-amber-300">
                  ${(gameState.chips[seatKey] ?? 5000).toLocaleString()}
                </span>
                {isOffline && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 text-amber-300">
                    <WifiOff className="h-2.5 w-2.5" />
                    重連中
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 橫向精簡模式（對家）：副露與牌背併入右側，大幅節省垂直高度 */}
          {horizontal && data.melds.length > 0 && (
            <div className="hidden flex-wrap items-center gap-1 sm:flex">
              {data.melds.map((meld, idx) => (
                <MeldBadge key={`${seatKey}-meld-h-${idx}`} meld={meld} isOwner={false} />
              ))}
            </div>
          )}

          {data.flowers.length > 0 && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
              {data.flowers.map((f) => (
                <span
                  key={f.uid}
                  className="rounded border border-purple-400/40 bg-purple-950/70 px-1 py-0.5 text-[9px] font-bold text-purple-200"
                >
                  {f.label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 隱藏手牌牌背（非橫向精簡卡片才單獨占一行） */}
        {!horizontal && (
          <div className="hidden flex-wrap items-center gap-0.5 sm:flex">
            {Array.from({ length: visibleBacks }).map((_, idx) => (
              <div
                key={`${seatKey}-back-${idx}`}
                className="h-4 w-3 rounded-[2px] border border-emerald-300/35 bg-gradient-to-b from-emerald-600 to-emerald-900"
              />
            ))}
          </div>
        )}

        {data.melds.length > 0 && (
          <div className={`flex flex-wrap gap-1 pt-0.5 ${horizontal ? 'sm:hidden' : ''}`}>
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

  const hasPromptActive = Boolean(gameState.claimPrompt || gameState.selfActions);

  /** 中央輪次與視覺化牌山剩餘張數指示盤 */
  const renderCenterCompass = (compact = false) => (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-400/35 bg-stone-950/75 px-2.5 py-2 text-center shadow-inner">
      <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-black text-amber-300">
        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-black text-stone-950">
          {gameState.windLabel}
        </span>
        {gameState.phase === 'opening_flowers' ? (
          <span className="inline-flex items-center gap-1 text-pink-200">
            <Flower2 className="h-3.5 w-3.5 text-pink-300" />
            補花中：{openingFlowerNames}
          </span>
        ) : gameState.phase === 'claiming' ? (
          <span className="inline-flex items-center gap-1">
            <span>等待吃碰槓胡</span>
            {claimSecLeft !== null && (
              <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-amber-200">
                <Clock className="h-3 w-3" />
                {claimSecLeft}s
              </span>
            )}
          </span>
        ) : gameState.phase === 'finished' ? (
          <span>本局結束</span>
        ) : (
          <span>
            輪到 {SEAT_SHORT_LABELS[gameState.turnSeat]}・
            {seatPlayers[gameState.turnSeat]?.nickname ?? SEAT_LABELS[gameState.turnSeat]}
          </span>
        )}
      </div>

      {/* 1:1 逐張減少的麻將牌山與最後 16 張紅金流局牆 */}
      <TileWallCounter
        playableRemaining={gameState.playableRemaining}
        wallRemaining={gameState.wallRemaining}
        compact={compact}
      />
    </div>
  );

  return (
    <div className={`flex h-full min-h-0 w-full flex-col gap-1.5 sm:gap-2.5 ${shaking ? 'win-screen-shake' : ''}`}>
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

      {/* 經典絨布牌桌外框（在手機上填滿上方空間可捲動，下方自己手牌與吃碰固定不跑掉） */}
      <div className="mahjong-wood-frame flex min-h-0 flex-1 flex-col rounded-2xl p-1 sm:rounded-[2.25rem] sm:p-3">
        <div className="mahjong-felt flex min-h-0 flex-1 flex-col justify-between gap-1.5 rounded-xl border-2 border-amber-400/30 p-1.5 sm:gap-3 sm:rounded-[1.75rem] sm:p-3.5">
          {/* 頂部對局資訊條 */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-emerald-200/15 pb-1.5 sm:pb-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs">
              <span className="rounded-md bg-amber-400 px-1.5 py-0.5 font-black text-stone-950 sm:px-2">
                {gameState.windLabel}
                {gameState.streak > 0 ? ` 連${gameState.streak}拉${gameState.streak}` : ''}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-stone-950/60 px-1.5 py-0.5 font-bold text-amber-200 sm:px-2">
                <Coins className="h-3 w-3 text-amber-300" />
                {gameState.stakes.base}/{gameState.stakes.tai}
              </span>
              <span className="rounded-md border border-emerald-300/30 bg-stone-950/60 px-1.5 py-0.5 font-semibold text-emerald-100 sm:px-2">
                剩 {gameState.playableRemaining} 張
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="hidden max-w-[220px] truncate rounded-full bg-stone-950/60 px-2.5 py-0.5 text-[11px] text-emerald-200 md:inline">
                {gameState.lastEvent.text}
              </span>
              {mySeat !== null && (
                <button
                  type="button"
                  onClick={onLeaveTable}
                  title="中途離桌（若桌上仍有其他真人將由電腦代打接手）"
                  className="flex items-center gap-1 rounded-lg border border-rose-500/60 bg-rose-950/75 px-2 py-1 text-[11px] font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-900/80 active:scale-95 sm:px-2.5 sm:text-xs"
                >
                  <LogOut className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>中途離桌</span>
                </button>
              )}
              <button
                type="button"
                onClick={onReturnToLobby}
                className="flex items-center gap-1 rounded-lg border border-stone-600/80 bg-stone-950/75 px-2 py-1 text-[11px] font-medium text-stone-200 transition hover:border-amber-400/60 hover:text-amber-200 active:scale-95 sm:px-2.5 sm:text-xs"
              >
                <RotateCcw className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>大廳</span>
              </button>
            </div>
          </div>

          {/* ===== 四家牌桌與「打在各家正前方」的四方牌河 ===== */}
          <div className="custom-scrollbar flex min-h-0 flex-1 flex-col justify-between gap-1.5 overflow-y-auto pr-0.5 sm:gap-2">
            {/* 1. 對家（最上方）＋ 對家正前方的牌河 */}
            <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-1">
              <div className="w-full max-w-xl">{renderOpponentCard(layout.top, '對家', true, true)}</div>
              <div className="w-full max-w-lg">{renderFrontRiver(layout.top, 'center')}</div>
            </div>

            {/* 2. 中列：桌面版為「上家｜上家牌河｜中央指示盤｜下家牌河｜下家」，手機版為精簡左右兩欄 */}
            <div className="my-auto flex flex-col gap-1.5">
              {/* 手機版中央輪次與牌山條 */}
              <div className="lg:hidden">{renderCenterCompass(true)}</div>

              {/* 手機版左右兩欄（上家＋正前方牌河 | 下家＋正前方牌河） */}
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

              {/* 桌面版正統十字排法：左(上家+正前方牌河) - 中(輪次與牌山動畫盤) - 右(正前方牌河+下家) */}
              <div className="hidden items-center gap-2 lg:grid lg:grid-cols-12">
                <div className="col-span-2">{renderOpponentCard(layout.left, '上家')}</div>
                <div className="col-span-3">{renderFrontRiver(layout.left, 'left')}</div>
                <div className="col-span-2">{renderCenterCompass(false)}</div>
                <div className="col-span-3">{renderFrontRiver(layout.right, 'right')}</div>
                <div className="col-span-2">{renderOpponentCard(layout.right, '下家')}</div>
              </div>
            </div>

            {/* 3. 自己正前方的牌河（完整顯示不被裁切） */}
            <div className="mx-auto w-full max-w-lg pb-0.5">
              {renderFrontRiver(layout.bottom, 'center')}
            </div>
          </div>

          {/* ===== 下方操作錨點區（在手機上永遠鎖定在畫面內，吃碰槓胡直接浮在手牌正上方，絕不錯過！） ===== */}
          <div className="relative shrink-0">
            {/* 吃碰槓胡／補花／自摸／聽牌浮動提示列 */}
            {hasPromptActive && (
              <div className="mb-2 lg:mb-2">
                <ActionPromptBar
                  claimPrompt={gameState.claimPrompt}
                  selfActions={gameState.selfActions}
                  tingMode={tingMode}
                  onToggleTingMode={() => {
                    setTingMode((prev) => {
                      const next = !prev;
                      setSelectedTileUid(null);
                      return next;
                    });
                  }}
                  onClaim={onClaim}
                  onReplaceFlower={onReplaceFlower}
                  onZimo={onZimo}
                  onSelfKong={onSelfKong}
                />
              </div>
            )}

            {/* 自己的手牌與副露區 */}
            <div
              className={`rounded-xl border p-1.5 transition sm:rounded-2xl sm:p-2.5 ${
                hasPendingFlowers
                  ? 'border-pink-400 bg-stone-950/90 shadow-lg shadow-pink-500/20'
                  : isMyTurnToDiscard
                    ? 'border-amber-400 bg-stone-950/85 shadow-lg shadow-amber-500/20'
                    : 'border-emerald-300/25 bg-stone-950/70'
              }`}
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  {/* 自己座位的醒目大方位印章 */}
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 text-lg font-black shadow-md sm:h-10 sm:w-10 sm:text-xl ${
                      isMyTurnToDiscard
                        ? 'border-amber-200 bg-gradient-to-br from-amber-400 to-amber-500 text-stone-950 shadow-amber-400/40'
                        : 'border-amber-400/80 bg-gradient-to-br from-emerald-900 to-stone-950 text-amber-300'
                    }`}
                    title={SEAT_LABELS[layout.bottom]}
                  >
                    {SEAT_SHORT_LABELS[layout.bottom]}
                  </div>

                  <div
                    style={{ backgroundColor: bottomPlayer?.avatarColor ?? '#059669' }}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white sm:h-8 sm:w-8 ${
                      bottomPlayer && speakingMap[bottomPlayer.id]
                        ? 'speaking-glow ring-2 ring-emerald-400'
                        : 'ring-2 ring-amber-300/60'
                    }`}
                  >
                    {bottomPlayer ? Array.from(bottomPlayer.nickname)[0] : SEAT_SHORT_LABELS[layout.bottom]}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                      <span className="truncate font-bold text-stone-100">
                        {bottomPlayer?.nickname ?? '玩家'}
                        {bottomPlayer?.id === myPlayerId ? '（你）' : ''}
                      </span>
                      {gameState.dealerSeat === layout.bottom && (
                        <span className="inline-flex items-center gap-0.5 rounded-lg border-2 border-amber-300 bg-gradient-to-br from-rose-600 to-red-700 px-2 py-0.5 text-xs font-black leading-none text-amber-100 shadow-md shadow-rose-950/70 sm:text-sm">
                          莊{gameState.streak > 0 ? ` 連${gameState.streak}` : ''}
                        </span>
                      )}
                      {bottomSeatData.isTing && (
                        <span className="inline-flex items-center gap-0.5 rounded-lg border border-violet-300 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-2 py-0.5 text-xs font-black leading-none text-white shadow">
                          <Lock className="h-3 w-3 text-amber-300" />
                          已聽牌
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-black text-amber-300">
                        <Coins className="h-3 w-3" />
                        ${(gameState.chips[layout.bottom] ?? 5000).toLocaleString()}
                      </span>
                    </div>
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
                        <MahjongTile key={f.uid} tile={f} size="xs" />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 自己的手牌：手機版自動雙排完整顯示免滑動，桌機版單排呈現並以虛線隔開剛摸的牌 */}
              <div
                ref={handScrollRef}
                className="custom-scrollbar flex items-end justify-center pb-0.5 pt-3.5 sm:overflow-x-auto sm:pb-0.5 sm:pt-4"
              >
                {baseHandTiles ? (
                  <div
                    className={`flex flex-wrap items-end justify-center gap-x-0.5 gap-y-2 sm:flex-nowrap sm:gap-1.5 ${
                      bottomSeatData.isTing ? 'opacity-80' : ''
                    }`}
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
                        className={`ml-1.5 flex items-end border-l-2 border-dashed border-amber-400/55 pl-1.5 sm:ml-4 sm:pl-4 ${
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
