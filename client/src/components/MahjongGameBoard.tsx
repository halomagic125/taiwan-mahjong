import { Bot, Clock, Coins, Flame, Flower2, Lock, LogOut, MessageCircle, PauseCircle, PlayCircle, RotateCcw, Send, Smile, Sparkles, Volume2, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  BOT_DIFFICULTY_LABELS,
  SEAT_LABELS,
  SEAT_ORDER,
  SEAT_SHORT_LABELS,
  type BotChatterBubble,
  type ChatMessage,
  type PlayerInfo,
  type SeatKey,
  type TableEmojiEvent,
} from '../types/lobby';
import { getCodeLabel, type ClaimDecision, type ClientGameState, type GameEventLog, type Meld, type Tile, type TileCode } from '../types/mahjong';
import { playEmojiSound, playGameEventSound, playSelectSound } from '../utils/sound';
import { speakGameEvent, unlockSpeechSynthesis } from '../utils/tileVoiceLines';
import { ActionEffectOverlay } from './ActionEffectOverlay';
import { ActionPromptBar } from './ActionPromptBar';
import { AvatarPortrait } from './AvatarPortrait';
import { MahjongTile } from './MahjongTile';
import { RoundResultModal } from './RoundResultModal';
import { SeatDiceStage } from './SeatDiceStage';
import { matchStickerPreset, TableStickerStage, type StickerSlot } from './TableStickers';
import { TileWallCounter } from './TileWallCounter';
import { WinDramaticOverlay } from './WinDramaticOverlay';

interface MahjongGameBoardProps {
  gameState: ClientGameState;
  seatPlayers: Record<SeatKey, PlayerInfo | null>;
  messages: ChatMessage[];
  latestBotChatter: BotChatterBubble | null;
  latestEmoji: TableEmojiEvent | null;
  myPlayerId: string | null;
  mySeat: SeatKey | null;
  speakingMap: Record<string, boolean>;
  phoneLandscape?: boolean;
  stickerPickerOpen?: boolean;
  onToggleStickerPicker?: () => void;
  onRollSeatDice: () => void;
  onPickSeatWind: (cardIndex: number) => void;
  onDiscard: (tileUid: string) => void;
  onDeclareTing: (tileUid: string) => void;
  onReplaceFlower: () => void;
  onClaim: (decision: ClaimDecision) => void;
  onZimo: () => void;
  onSelfKong: (type: 'angang' | 'jiagang', code: TileCode) => void;
  onNextRound: () => void;
  onToggleAway: () => void;
  onRequestLoan: (lenderSeat: SeatKey, amount?: number) => void;
  onRespondLoan: (requestId: string, accept: boolean) => void;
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
    <div className="inline-flex shrink-0 items-center gap-[1px] rounded border border-amber-400/35 bg-stone-950/65 px-0.5 py-[1px] sm:gap-0.5 sm:rounded-lg sm:px-1.5 sm:py-0.5">
      <span className="mr-0.5 text-[8px] font-black text-amber-300 sm:text-[11px] lg:text-xs">{label}</span>
      {meld.tiles.map((t, i) => {
        const hideFace = meld.type === 'angang' && (!isOwner || i !== 0);
        const isEatenMiddle =
          meld.type === 'chi' && (meld.claimedTileUid ? t.uid === meld.claimedTileUid : i === 1);
        return (
          <MahjongTile
            key={t.uid}
            tile={t}
            faceDown={hideFace}
            size="meld"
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
  latestEmoji,
  myPlayerId,
  mySeat,
  speakingMap,
  phoneLandscape = false,
  stickerPickerOpen = false,
  onToggleStickerPicker,
  onRollSeatDice,
  onPickSeatWind,
  onDiscard,
  onDeclareTing,
  onReplaceFlower,
  onClaim,
  onZimo,
  onSelfKong,
  onNextRound,
  onToggleAway,
  onRequestLoan,
  onRespondLoan,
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
  const [seatEmojis, setSeatEmojis] = useState<Record<string, TableEmojiEvent>>({});

  const lastHandledEventIdRef = useRef<string | null>(null);
  const lastBubbleMsgIdRef = useRef<string | null>(messages[messages.length - 1]?.id ?? null);
  const lastBotChatterIdRef = useRef<string | null>(latestBotChatter?.id ?? null);
  const lastEmojiIdRef = useRef<string | null>(latestEmoji?.id ?? null);
  const effectTimerRef = useRef<number | null>(null);
  const resultDelayTimerRef = useRef<number | null>(null);
  const bubbleTimersRef = useRef<Map<string, number>>(new Map());
  const emojiTimersRef = useRef<Map<string, number>>(new Map());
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

  // 監聽玩家即時互動 Emoji 貼圖，依發送者方位停靠於該家專屬無牌空白區約 4.2 秒（四家可同時發送互不蓋掉，且絕不擋住任何麻將牌！）
  useEffect(() => {
    if (!latestEmoji || latestEmoji.id === lastEmojiIdRef.current) return;
    lastEmojiIdRef.current = latestEmoji.id;
    const matched = matchStickerPreset(latestEmoji.emoji, latestEmoji.label);
    playEmojiSound(matched.soundMood);

    const senderId = latestEmoji.senderId;
    const emojiId = latestEmoji.id;

    setSeatEmojis((prev) => ({
      ...prev,
      [senderId]: latestEmoji,
    }));

    const oldTimer = emojiTimersRef.current.get(senderId);
    if (oldTimer !== undefined) window.clearTimeout(oldTimer);
    const timer = window.setTimeout(() => {
      emojiTimersRef.current.delete(senderId);
      setSeatEmojis((prev) => {
        if (prev[senderId]?.id !== emojiId) return prev;
        const next = { ...prev };
        delete next[senderId];
        return next;
      });
    }, 4200);
    emojiTimersRef.current.set(senderId, timer);
  }, [latestEmoji]);

  useEffect(() => {
    return () => {
      bubbleTimersRef.current.forEach((t) => window.clearTimeout(t));
      bubbleTimersRef.current.clear();
      emojiTimersRef.current.forEach((t) => window.clearTimeout(t));
      emojiTimersRef.current.clear();
    };
  }, []);

  // 播放合成音效、每張牌特色語音朗讀與吃／碰／槓／胡／補花全場動畫
  useEffect(() => {
    const evt = gameState.lastEvent;
    if (!evt) return;
    if (lastHandledEventIdRef.current === evt.id) return;
    lastHandledEventIdRef.current = evt.id;

    playGameEventSound(evt.type);
    speakGameEvent(evt);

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
    unlockSpeechSynthesis();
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
          phoneLandscape
            ? 'px-1 py-[2px]'
            : 'px-1 py-0.5 sm:min-h-[42px] sm:rounded-xl sm:px-2 sm:py-1 lg:min-h-[48px] lg:px-2.5 lg:py-1'
        } ${
          isLastDiscarder
            ? 'border-amber-400/65 bg-emerald-950/75 shadow-inner shadow-amber-500/15'
            : 'border-emerald-200/20 bg-stone-950/38'
        }`}
      >
        {discards.length === 0 ? (
          <div
            className={`flex h-full items-center justify-center text-center text-emerald-100/40 ${
              phoneLandscape ? 'py-0 text-[8px]' : 'py-0.5 text-[10px] sm:py-1 sm:text-xs lg:text-sm'
            }`}
          >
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
    const activeEmoji = player ? seatEmojis[player.id] : undefined;
    const visibleBacks = Math.min(data.handCount, compact ? 10 : 17);

    return (
      <div
        className={`relative flex flex-col rounded-xl border backdrop-blur-sm transition ${
          phoneLandscape
            ? 'gap-0.5 px-1 py-0.5'
            : horizontal
              ? 'gap-0.5 px-1.5 py-0.5 sm:gap-1 sm:rounded-2xl sm:px-3 sm:py-1 lg:px-3.5 lg:py-1'
              : 'gap-0.5 px-1.5 py-0.5 sm:gap-1.5 sm:rounded-2xl sm:px-2.5 sm:py-1.5 lg:px-3 lg:py-1.5'
        } ${
          activeEmoji
            ? 'border-amber-300 bg-emerald-950/90 ring-2 ring-amber-300/90 shadow-lg shadow-amber-400/35'
            : isTurn
              ? 'border-amber-400/85 bg-emerald-950/90 shadow-lg shadow-amber-500/20'
              : 'border-emerald-300/25 bg-stone-950/70'
        }`}
      >
        {/* 牌桌短暫聊天／電腦垃圾話氣泡（一律懸浮於卡片上方，絕不擠壓牌桌高度！） */}
        {bubble && (
          <div
            className={`pointer-events-none absolute left-1/2 z-30 flex w-max -translate-x-1/2 items-center gap-1 rounded-xl border border-amber-300/80 bg-stone-900/95 font-bold leading-snug text-amber-100 shadow-lg shadow-amber-950/60 ${
              phoneLandscape
                ? '-top-6 max-w-[190px] px-2 py-0.5 text-[10px]'
                : '-top-7 max-w-[230px] px-2.5 py-1 text-[11px]'
            }`}
          >
            <MessageCircle className="h-3 w-3 shrink-0 text-amber-300" />
            <span className="truncate">{bubble.text}</span>
          </div>
        )}

        <div className={`flex items-center justify-between gap-1 sm:gap-1.5 ${phoneLandscape && horizontal ? 'flex-nowrap' : 'flex-wrap'}`}>
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            {/* 醒目方位印章 */}
            <div
              className={`flex shrink-0 items-center justify-center rounded-lg border-2 font-black shadow-md ${
                phoneLandscape
                  ? 'h-5 w-5 text-[10px]'
                  : 'h-6 w-6 text-xs sm:h-9 sm:w-9 sm:rounded-xl sm:text-lg lg:h-10 lg:w-10 lg:text-xl'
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

            <div className="relative shrink-0">
              <AvatarPortrait
                avatarId={player?.avatarId}
                nickname={player?.nickname}
                avatarColor={player?.avatarColor}
                isBot={Boolean(player?.isBot)}
                className={`${
                  phoneLandscape
                    ? 'h-6 w-6'
                    : horizontal
                      ? 'h-7 w-7 sm:h-9 sm:w-9 lg:h-11 lg:w-11'
                      : 'h-7 w-7 sm:h-10 sm:w-10 lg:h-12 lg:w-12'
                } ${isSpeaking ? 'speaking-glow ring-2 ring-emerald-400' : 'ring-2 ring-white/30'}`}
              />
              {isSpeaking && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-stone-950">
                  <Volume2 className="h-2.5 w-2.5" />
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                <span
                  className={`truncate font-black text-stone-100 ${
                    phoneLandscape ? 'max-w-[78px] text-[11px]' : 'text-xs sm:text-base lg:text-lg'
                  }`}
                >
                  {player?.nickname ?? SEAT_LABELS[seatKey]}
                </span>
                {activeEmoji && (
                  <span className="inline-flex animate-bounce items-center rounded-full bg-amber-400/25 px-1 text-xs leading-none">
                    {activeEmoji.emoji}
                  </span>
                )}
                {player?.isAway && !player?.isBot && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-black text-amber-200 sm:text-xs">
                    <Bot className="h-3 w-3" />
                    代打中
                  </span>
                )}
                {player?.isBot && player.botDifficulty && !phoneLandscape && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 sm:text-xs">
                    <Bot className="h-3 w-3" />
                    {BOT_DIFFICULTY_LABELS[player.botDifficulty]}
                  </span>
                )}
                {isDealer && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-md border border-amber-300 bg-gradient-to-br from-rose-600 to-red-700 font-black leading-none text-amber-100 shadow-md shadow-rose-950/70 ${
                      phoneLandscape
                        ? 'px-1 py-0.5 text-[9px]'
                        : 'px-1.5 py-0.5 text-[10px] sm:rounded-lg sm:border-2 sm:px-2 sm:py-0.5 sm:text-xs lg:text-sm'
                    }`}
                  >
                    莊{gameState.streak > 0 ? `連${gameState.streak}` : ''}
                  </span>
                )}
                {data.isTing && (
                  <span className="inline-flex items-center gap-0.5 rounded-md border border-violet-300 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow sm:text-xs">
                    <Flame className="h-3 w-3 text-amber-300" />
                    聽
                  </span>
                )}
              </div>
              <div
                className={`flex flex-wrap items-center gap-1 text-emerald-200/85 ${
                  phoneLandscape ? 'text-[8.5px] leading-tight' : 'text-[10px] sm:text-xs lg:text-sm'
                }`}
              >
                {!phoneLandscape && (
                  <>
                    <span className="font-semibold">{positionLabel}</span>
                    <span>•</span>
                  </>
                )}
                <span className="font-bold">{data.handCount}張</span>
                <span>•</span>
                <span className="font-black text-amber-300">
                  ${(gameState.chips[seatKey] ?? gameState.stakes.initialChips).toLocaleString()}
                </span>
                {isOffline && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 text-amber-300">
                    <WifiOff className="h-3 w-3" />
                    重連
                  </span>
                )}
                {/* 左右側家花牌直接併入資訊列，不額外佔用一整排高度 */}
                {!horizontal && data.flowers.length > 0 && (
                  <span className="ml-0.5 inline-flex flex-wrap items-center gap-0.5">
                    {data.flowers.map((f) => {
                      const hasTai = isScoringFlower(f, seatKey, data.flowers);
                      return (
                        <span
                          key={f.uid}
                          title={hasTai ? `${f.label}（正花／花槓有台！）` : `${f.label}（無台花牌）`}
                          className={`inline-flex items-center gap-0.5 rounded font-black leading-none transition ${
                            phoneLandscape ? 'px-1 py-0.5 text-[8px]' : 'px-1.5 py-0.5 text-[10px] lg:text-xs'
                          } ${
                            hasTai
                              ? 'border border-amber-200 bg-gradient-to-br from-amber-400 via-yellow-300 to-amber-500 text-stone-950 shadow-[0_0_6px_rgba(251,191,36,0.85)]'
                              : 'border border-purple-400/35 bg-purple-950/75 text-purple-200/90'
                          }`}
                        >
                          <span>{f.label}</span>
                          {hasTai && <span className="text-[9px] font-black text-rose-700">台</span>}
                        </span>
                      );
                    })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 橫向精簡模式（對家）：副露併入右側，手機橫向採單排不換行避免對家撐高壓縮牌河 */}
          {horizontal && data.melds.length > 0 && (
            <div
              className={
                phoneLandscape
                  ? 'custom-scrollbar flex min-w-0 flex-nowrap items-center gap-0.5 overflow-x-auto'
                  : 'hidden flex-wrap items-center gap-1 sm:flex'
              }
            >
              {data.melds.map((meld, idx) => (
                <MeldBadge key={`${seatKey}-meld-h-${idx}`} meld={meld} isOwner={false} />
              ))}
            </div>
          )}

          {horizontal && data.flowers.length > 0 && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
              {data.flowers.map((f) => {
                const hasTai = isScoringFlower(f, seatKey, data.flowers);
                return (
                  <span
                    key={f.uid}
                    title={hasTai ? `${f.label}（正花／花槓有台！）` : `${f.label}（無台花牌）`}
                    className={`inline-flex items-center gap-0.5 rounded-md font-black transition ${
                      phoneLandscape ? 'px-1 py-0 text-[8.5px]' : 'px-1.5 py-0.5 text-[11px] sm:px-2 sm:py-0.5 sm:text-xs lg:px-2 lg:py-0.5 lg:text-sm'
                    } ${
                      hasTai
                        ? 'border border-amber-200 bg-gradient-to-br from-amber-400 via-yellow-300 to-amber-500 text-stone-950 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                        : 'border border-purple-400/35 bg-purple-950/65 text-purple-200/85'
                    }`}
                  >
                    <span>{f.label}</span>
                    {hasTai && <span className="text-[9px] font-black text-rose-700 lg:text-[11px]">台</span>}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* 隱藏手牌牌背（桌機非橫向且尚未吃碰槓時才顯示，一有副露就讓出空間絕不擠高） */}
        {!horizontal && !phoneLandscape && data.melds.length === 0 && (
          <div className="hidden flex-wrap items-center gap-1 pt-0.5 sm:flex">
            {Array.from({ length: visibleBacks }).map((_, idx) => (
              <div
                key={`${seatKey}-back-${idx}`}
                className="h-4 w-3 rounded-[3px] border border-emerald-300/40 bg-gradient-to-b from-emerald-600 to-emerald-900 lg:h-4 lg:w-3"
              />
            ))}
          </div>
        )}

        {/* 副露列：手機直向與手機橫向皆維持「單排不換行（多組可輕滑）」，確保吃碰 4 組也絕不向下推擠中間牌河！ */}
        {data.melds.length > 0 && !(horizontal && phoneLandscape) && (
          <div
            className={`custom-scrollbar flex gap-0.5 sm:gap-1 ${
              phoneLandscape
                ? 'flex-nowrap overflow-x-auto'
                : 'flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible'
            } ${horizontal ? 'sm:hidden' : ''}`}
          >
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
  const renderCenterCompass = (compact = false) => {
    const playableRatio = Math.max(0, Math.min(100, Math.round((gameState.playableRemaining / 64) * 100)));

    // 手機直向與橫向皆採精簡超省高單條（看得到誰剛打了什麼牌＋剩餘張數），把寶貴畫面完整讓給「四家打出的牌」！
    if (compact || phoneLandscape) {
      const lastD = gameState.lastDiscard;
      const lastDSeatLabel = lastD ? SEAT_SHORT_LABELS[lastD.seat] : null;
      return (
        <div
          className={`flex items-center justify-between gap-1 rounded-xl border border-amber-400/45 bg-stone-950/85 shadow-inner ${
            phoneLandscape ? 'flex-col justify-center gap-0.5 px-1.5 py-0.5 text-center' : 'flex-nowrap px-2 py-0.5'
          }`}
        >
          {/* 放大重點資訊：輪到誰 */}
          <div className={`flex min-w-0 items-center gap-1 font-black text-amber-200 ${phoneLandscape ? 'justify-center text-[10px]' : 'text-[11px] sm:text-sm'}`}>
            {phoneLandscape && (
              <span className="shrink-0 rounded bg-amber-400 px-1 py-0 text-[9.5px] font-black text-stone-950">
                {gameState.windLabel}
              </span>
            )}
            {gameState.phase === 'opening_flowers' ? (
              <span className="inline-flex items-center gap-1 truncate text-pink-200">
                <Flower2 className="h-3 w-3 shrink-0 text-pink-300" />
                {phoneLandscape ? '補花中' : `補花：${openingFlowerNames}`}
              </span>
            ) : gameState.phase === 'claiming' ? (
              <span className="shrink-0 text-amber-300">吃碰槓胡</span>
            ) : gameState.phase === 'finished' ? (
              <span>本局結束</span>
            ) : (
              <span className="truncate text-amber-100">
                輪 <strong className="text-amber-300">{SEAT_SHORT_LABELS[gameState.turnSeat]}</strong>・
                {seatPlayers[gameState.turnSeat]?.nickname ?? SEAT_LABELS[gameState.turnSeat]}
              </span>
            )}
          </div>

          {/* 吃碰槓胡倒數時：超醒目放大倒數秒數；否則顯示剛打出哪一張牌，一眼看清中間出牌 */}
          {gameState.phase === 'claiming' && claimSecLeft !== null ? (
            <div
              className={`flex shrink-0 items-center justify-center gap-1 rounded-lg border-2 px-2 py-0.5 shadow-lg ${
                claimSecLeft <= 3
                  ? 'animate-pulse border-rose-400 bg-rose-950/90 text-rose-200'
                  : 'border-amber-400 bg-amber-950/80 text-amber-200'
              }`}
            >
              <Clock className="h-3 w-3" />
              <span className="text-base font-black leading-none tabular-nums sm:text-xl">{claimSecLeft}</span>
              <span className="text-[9px] font-bold">秒</span>
            </div>
          ) : lastD && lastDSeatLabel ? (
            <div className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
              <span className="text-emerald-200">{lastDSeatLabel}打</span>
              <span className="text-amber-300">「{lastD.tile.label}」</span>
            </div>
          ) : null}

          {/* 精巧剩餘張數＋迷你進度條（紅金段＝留底 16 張） */}
          <div className="flex shrink-0 items-center gap-1 text-[10px] font-bold text-emerald-200">
            <span>
              剩 <strong className="text-xs font-black text-amber-300 tabular-nums">{gameState.playableRemaining}</strong> 張
            </span>
            {!phoneLandscape && (
              <div className="hidden h-2 w-12 overflow-hidden rounded-full border border-emerald-500/40 bg-stone-900 min-[390px]:flex">
                <div
                  style={{ width: `${Math.round(playableRatio * 0.78)}%` }}
                  className="h-full bg-emerald-400 transition-all"
                />
                <div className="ml-auto h-full w-[22%] bg-rose-500/85" title="留底 16 張不摸" />
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-amber-400/45 bg-stone-950/80 px-3 py-2 text-center shadow-xl lg:px-3.5 lg:py-2">
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-black text-amber-300 lg:text-base">
          <span className="rounded-md bg-amber-400 px-2 py-0.5 text-xs font-black text-stone-950 lg:text-sm">
            {gameState.windLabel}
          </span>
          {gameState.phase === 'opening_flowers' ? (
            <span className="inline-flex items-center gap-1 text-pink-200">
              <Flower2 className="h-4 w-4 text-pink-300" />
              補花中：{openingFlowerNames}
            </span>
          ) : gameState.phase === 'claiming' ? (
            <span className="inline-flex items-center gap-1.5 text-amber-200">
              <span>吃碰槓胡</span>
              {claimSecLeft !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border-2 px-2 py-0.5 text-xl font-black leading-none tabular-nums shadow ${
                    claimSecLeft <= 3
                      ? 'animate-pulse border-rose-400 bg-rose-950/90 text-rose-200'
                      : 'border-amber-400 bg-amber-950/85 text-amber-200'
                  }`}
                >
                  <Clock className={`h-4 w-4 ${claimSecLeft <= 3 ? 'text-rose-400' : 'text-amber-300'}`} />
                  {claimSecLeft}秒
                </span>
              )}
            </span>
          ) : gameState.phase === 'finished' ? (
            <span>本局結束</span>
          ) : (
            <span className="truncate">
              輪到 {SEAT_SHORT_LABELS[gameState.turnSeat]}・
              {seatPlayers[gameState.turnSeat]?.nickname ?? SEAT_LABELS[gameState.turnSeat]}
            </span>
          )}
        </div>

        {/* 桌面版：完整 1:1 逐張減少的麻將牌山與最後 16 張紅金流局牆 */}
        <TileWallCounter
          playableRemaining={gameState.playableRemaining}
          wallRemaining={gameState.wallRemaining}
          compact={false}
        />
      </div>
    );
  };

  return (
    <div
      data-phone-landscape={phoneLandscape ? 'true' : undefined}
      className={`relative flex h-full min-h-0 w-full flex-col ${phoneLandscape ? 'gap-0.5' : 'gap-1.5 sm:gap-2.5'} ${shaking ? 'win-screen-shake' : ''}`}
    >
      {/* 全場吃／碰／槓／補花大字動畫 */}
      <ActionEffectOverlay event={activeEffect} seatPlayers={seatPlayers} />

      {/* 依發送者方位精準呈現的不遮牌 Sticker 氣泡（對家正上、上家左上、下家右上、自己左下／正下，一眼知道是誰按的且絕不擋住任何牌！） */}
      {Object.values(seatEmojis).map((evt) => {
        const senderSeat: SeatKey | null =
          evt.seat ??
          (SEAT_ORDER.find((s) => seatPlayers[s]?.id === evt.senderId) ?? null);
        const slot: StickerSlot =
          senderSeat === layout.top
            ? 'top'
            : senderSeat === layout.left
              ? 'left'
              : senderSeat === layout.right
                ? 'right'
                : senderSeat === layout.bottom
                  ? 'bottom'
                  : 'spectator';
        const senderPlayer = senderSeat ? seatPlayers[senderSeat] : null;
        return (
          <TableStickerStage
            key={evt.id}
            slot={slot}
            senderName={evt.senderName}
            senderAvatarId={senderPlayer?.avatarId}
            senderAvatarColor={senderPlayer?.avatarColor}
            senderSeatLabel={senderSeat ? SEAT_SHORT_LABELS[senderSeat] : undefined}
            emoji={evt.emoji}
            label={evt.label}
            phoneLandscape={phoneLandscape}
          />
        );
      })}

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

      {/* 結算視窗（含破產離桌／向牌友借款功能） */}
      {gameState.phase === 'finished' && showResultModal && (
        <RoundResultModal
          gameState={gameState}
          seatPlayers={seatPlayers}
          isSeatedPlayer={mySeat !== null}
          mySeat={mySeat}
          onNextRound={onNextRound}
          onLeaveTable={onLeaveTable}
          onRequestLoan={onRequestLoan}
          onRespondLoan={onRespondLoan}
          onReturnToLobby={onReturnToLobby}
        />
      )}

      {/* 經典絨布牌桌外框（桌機與手機皆收緊邊距確保四家＋全部副露＋四方牌河＋手牌一次看全） */}
      <div
        className={`mahjong-wood-frame flex min-h-0 flex-1 flex-col ${
          phoneLandscape ? 'rounded-xl p-0.5' : 'rounded-2xl p-0.5 sm:rounded-[2rem] sm:p-2'
        }`}
      >
        <div
          className={`mahjong-felt flex min-h-0 flex-1 flex-col justify-between border-amber-400/30 ${
            phoneLandscape
              ? 'gap-0.5 rounded-lg border p-1'
              : 'gap-1 rounded-xl border-2 p-1 sm:gap-1.5 sm:rounded-[1.6rem] sm:p-2.5'
          }`}
        >
          {/* 頂部對局資訊條（手機橫向改併入下方對家左右兩側，手機直向超精簡省高） */}
          {!phoneLandscape && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-emerald-200/15 pb-0.5 sm:gap-1.5 sm:pb-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-xs sm:gap-2 sm:text-sm lg:text-base">
                <span className="rounded-lg bg-amber-400 px-2 py-0.5 font-black text-stone-950 sm:px-3">
                  {gameState.windLabel}
                  {gameState.streak > 0 ? ` 連${gameState.streak}拉${gameState.streak}` : ''}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-stone-950/70 px-2 py-0.5 font-bold text-amber-200 sm:px-3">
                  <Coins className="h-3 w-3 text-amber-300 sm:h-4 sm:w-4" />
                  {gameState.stakes.base}/{gameState.stakes.tai}
                </span>
                <span className="rounded-lg border border-emerald-300/35 bg-stone-950/70 px-2 py-0.5 font-bold text-emerald-100 sm:px-3">
                  剩 {gameState.playableRemaining} 張
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="hidden max-w-[260px] truncate rounded-full bg-stone-950/65 px-3 py-1 text-xs font-semibold text-emerald-200 md:inline lg:text-sm">
                  {gameState.lastEvent.text}
                </span>
                {mySeat !== null && (
                  <>
                    <button
                      type="button"
                      onClick={onToggleAway}
                      title={bottomPlayer?.isAway ? '我回來了：取消電腦代打恢復手動' : '暫離：暫時交由電腦幫你代打'}
                      className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition active:scale-95 sm:px-3 sm:py-1.5 sm:text-sm ${
                        bottomPlayer?.isAway
                          ? 'animate-pulse border-amber-300 bg-amber-400 text-stone-950 shadow'
                          : 'border-sky-500/60 bg-sky-950/75 text-sky-200 hover:border-sky-400 hover:bg-sky-900/80'
                      }`}
                    >
                      {bottomPlayer?.isAway ? (
                        <PlayCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <PauseCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      )}
                      <span>{bottomPlayer?.isAway ? '取消代打' : '暫離代打'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onLeaveTable}
                      title="中途離桌（若桌上仍有其他真人將由電腦代打接手）"
                      className="flex items-center gap-1 rounded-lg border border-rose-500/60 bg-rose-950/75 px-2 py-1 text-xs font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-900/80 active:scale-95 sm:px-3 sm:py-1.5 sm:text-sm"
                    >
                      <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span>離桌</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="flex items-center gap-1 rounded-lg border border-stone-600/80 bg-stone-950/75 px-2 py-1 text-xs font-medium text-stone-200 transition hover:border-amber-400/60 hover:text-amber-200 active:scale-95 sm:px-3 sm:py-1.5 sm:text-sm"
                >
                  <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>結束</span>
                </button>
              </div>
            </div>
          )}

          {/* ===== 四家牌桌與「打在各家正前方」的四方牌河（確保桌機一頁免捲動完整看齊四家） ===== */}
          <div
            className={`custom-scrollbar flex min-h-0 flex-1 flex-col justify-between overflow-y-auto pr-0.5 ${
              phoneLandscape ? 'gap-0.5' : 'gap-1 sm:gap-1.5'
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
                      <>
                        <button
                          type="button"
                          onClick={onToggleAway}
                          className={`flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-bold active:scale-95 ${
                            bottomPlayer?.isAway
                              ? 'animate-pulse border-amber-300 bg-amber-400 text-stone-950'
                              : 'border-sky-500/60 bg-sky-950/75 text-sky-200'
                          }`}
                        >
                          {bottomPlayer?.isAway ? (
                            <PlayCircle className="h-2.5 w-2.5" />
                          ) : (
                            <PauseCircle className="h-2.5 w-2.5" />
                          )}
                          <span>{bottomPlayer?.isAway ? '恢復' : '暫離'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onLeaveTable}
                          className="flex items-center gap-0.5 rounded-md border border-rose-500/60 bg-rose-950/75 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 active:scale-95"
                        >
                          <LogOut className="h-2.5 w-2.5" />
                          <span>離桌</span>
                        </button>
                      </>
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
              <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-1">
                <div className="w-full max-w-5xl">{renderOpponentCard(layout.top, '對家', true, true)}</div>
                <div className="w-full max-w-4xl">{renderFrontRiver(layout.top, 'center')}</div>
              </div>
            )}

            {/* 2. 中列：手機橫向與桌面版皆採正統十字排法；桌機版寬幅 5 欄填滿整面綠絨桌面 */}
            <div className={`my-auto flex flex-col ${phoneLandscape ? 'gap-0.5' : 'gap-2'}`}>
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

              {/* 正統十字排法（手機橫向＋桌機寬幅 5 欄）：左右卡片足夠寬讓吃碰槓 2 組並排，4 組副露僅佔 2 排絕不爆高 */}
              <div
                className={
                  phoneLandscape
                    ? 'grid grid-cols-12 items-center gap-1'
                    : 'hidden items-center gap-2.5 lg:grid lg:grid-cols-[minmax(215px,1.18fr)_minmax(160px,1fr)_minmax(220px,1.05fr)_minmax(160px,1fr)_minmax(215px,1.18fr)] xl:grid-cols-[minmax(248px,1.22fr)_minmax(180px,1.02fr)_minmax(240px,1.08fr)_minmax(180px,1.02fr)_minmax(248px,1.22fr)] xl:gap-3.5'
                }
              >
                <div className={phoneLandscape ? 'col-span-2' : ''}>
                  {renderOpponentCard(layout.left, '上家', phoneLandscape)}
                </div>
                <div className={phoneLandscape ? 'col-span-3' : ''}>
                  {renderFrontRiver(layout.left, 'left')}
                </div>
                <div className={phoneLandscape ? 'col-span-2' : ''}>{renderCenterCompass(phoneLandscape)}</div>
                <div className={phoneLandscape ? 'col-span-3' : ''}>
                  {renderFrontRiver(layout.right, 'right')}
                </div>
                <div className={phoneLandscape ? 'col-span-2' : ''}>
                  {renderOpponentCard(layout.right, '下家', phoneLandscape)}
                </div>
              </div>
            </div>

            {/* 3. 自己正前方的牌河（寬幅顯示，多張牌也能單排看完不撐高） */}
            <div className="mx-auto w-full max-w-4xl">
              {renderFrontRiver(layout.bottom, 'center')}
            </div>
          </div>

          {/* ===== 下方操作錨點區（吃碰槓胡與輪到出牌提示一律懸浮於手牌正上方，絕不把四家牌河與副露往下擠裁切！） ===== */}
          <div className="relative shrink-0">
            {/* 吃碰槓胡／補花／自摸／聽牌浮動提示列 */}
            {hasPromptActive && (
              <div className="absolute bottom-full left-1/2 z-30 mb-1.5 w-max max-w-[96vw] -translate-x-1/2 sm:max-w-[92%]">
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

            {/* 輪到自己出牌時的超醒目發光提示（懸浮於手牌正上方，不佔用牌桌垂直空間） */}
            {isMyTurnToDiscard && !tingMode && !phoneLandscape && !hasPromptActive && (
              <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 flex w-max max-w-[94%] -translate-x-1/2 items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-stone-950/95 px-4 py-1 text-xs font-black text-amber-200 shadow-lg shadow-amber-500/25 sm:px-5 sm:py-1.5 sm:text-sm lg:text-base">
                <Sparkles className="h-4 w-4 animate-pulse text-yellow-300" />
                <span>
                  {selectedTile
                    ? `換你出牌！已選「${selectedTile.label}」，再點一次打出`
                    : '換你出牌！點一下選牌、再點一次打出'}
                </span>
              </div>
            )}

            {/* 自己的手牌與副露區 */}
            <div
              className={`relative rounded-xl border transition ${
                phoneLandscape ? 'px-1.5 py-1' : 'px-1.5 py-1 sm:rounded-2xl sm:px-3 sm:py-1.5 lg:px-3.5 lg:py-1.5'
              } ${
                hasPendingFlowers
                  ? 'border-pink-400 bg-stone-950/90 shadow-lg shadow-pink-500/20'
                  : bottomPlayer && seatEmojis[bottomPlayer.id]
                    ? 'border-amber-300 bg-stone-950/90 ring-2 ring-amber-300/90 shadow-lg shadow-amber-400/30'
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
              <div
                className={`flex items-center justify-between gap-1 ${
                  phoneLandscape
                    ? 'mb-0.5 flex-nowrap'
                    : 'mb-0.5 flex-wrap px-0.5 sm:mb-1 sm:gap-1.5 sm:px-0'
                }`}
              >
                <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
                  {/* 自己座位的醒目大方位印章 */}
                  <div
                    className={`flex shrink-0 items-center justify-center rounded-lg border-2 font-black shadow-md ${
                      phoneLandscape ? 'h-5 w-5 text-[10px]' : 'h-6 w-6 text-xs sm:h-11 sm:w-11 sm:rounded-xl sm:text-2xl lg:h-12 lg:w-12'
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

                  <div className="shrink-0">
                    <AvatarPortrait
                      avatarId={bottomPlayer?.avatarId}
                      nickname={bottomPlayer?.nickname}
                      avatarColor={bottomPlayer?.avatarColor}
                      isBot={Boolean(bottomPlayer?.isBot)}
                      className={`${phoneLandscape ? 'h-6 w-6' : 'h-6 w-6 sm:h-10 sm:w-10 lg:h-12 lg:w-12'} ${
                        bottomPlayer && speakingMap[bottomPlayer.id]
                          ? 'speaking-glow ring-2 ring-emerald-400'
                          : 'ring-2 ring-amber-300/80'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
            {/* 自己的方位印章、名稱、籌碼放大強調 */}
            <div className={`flex flex-wrap items-center gap-1 sm:gap-2 ${phoneLandscape ? 'text-[11px]' : 'text-xs sm:text-lg lg:text-xl'}`}>
              <span className="max-w-[82px] truncate font-black text-stone-100 sm:max-w-none">
                {bottomPlayer?.nickname ?? '玩家'}
                {bottomPlayer?.id === myPlayerId ? '（你）' : ''}
              </span>
              {bottomPlayer && seatEmojis[bottomPlayer.id] && (
                <span className="inline-flex animate-bounce items-center rounded-full bg-amber-400/25 px-1 text-xs leading-none">
                  {seatEmojis[bottomPlayer.id].emoji}
                </span>
              )}
              {phoneLandscape && isMyTurnToDiscard && !tingMode && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950">
                  <Sparkles className="h-3 w-3" />
                  換你出牌！
                </span>
              )}
              {gameState.dealerSeat === layout.bottom && (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-md border border-amber-300 bg-gradient-to-br from-rose-600 to-red-700 font-black leading-none text-amber-100 shadow-md shadow-rose-950/70 ${
                    phoneLandscape ? 'px-1 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[10px] sm:rounded-lg sm:border-2 sm:px-2.5 sm:py-1 sm:text-base'
                  }`}
                >
                  莊{gameState.streak > 0 ? `連${gameState.streak}` : ''}
                </span>
              )}
              {bottomSeatData.isTing && (
                <span className="inline-flex items-center gap-0.5 rounded-md border border-violet-300 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow sm:px-2 sm:text-sm">
                  <Lock className="h-3 w-3 text-amber-300 sm:h-3.5 sm:w-3.5" />
                  已聽牌
                </span>
              )}
              <span className="inline-flex items-center gap-0.5 rounded-lg bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-black text-amber-300 sm:gap-1 sm:px-2.5 sm:text-base lg:text-lg">
                <Coins className="h-3 w-3 sm:h-4 sm:w-4" />
                ${(gameState.chips[layout.bottom] ?? gameState.stakes.initialChips).toLocaleString()}
              </span>
            </div>
                    {!phoneLandscape && (
                      <p className={`truncate text-[10px] font-medium text-emerald-200/85 sm:block sm:text-xs lg:text-sm ${bottomSeatData.melds.length > 0 ? 'hidden' : ''}`}>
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

                {/* 自己副露：手機版採單排不換行（多組橫向收納），絕不撐高底部手牌區擠掉上方牌河！ */}
                {bottomSeatData.melds.length > 0 && (
                  <div
                    className={`custom-scrollbar flex min-w-0 items-center gap-0.5 sm:gap-1 ${
                      phoneLandscape
                        ? 'flex-nowrap overflow-x-auto'
                        : 'w-full flex-nowrap overflow-x-auto sm:w-auto sm:flex-wrap sm:overflow-visible'
                    }`}
                  >
                    {bottomSeatData.melds.map((meld, idx) => (
                      <MeldBadge key={`self-meld-${idx}`} meld={meld} isOwner={mySeat === layout.bottom} />
                    ))}
                  </div>
                )}

                <div className={`flex shrink-0 items-center gap-1 sm:gap-1.5 ${phoneLandscape ? 'flex-nowrap' : 'flex-wrap'}`}>
                  {/* 暫離代打中：直接內嵌於操作列，不額外撐高整張牌桌 */}
                  {mySeat !== null && bottomPlayer?.isAway && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/80 bg-amber-500/20 px-2 py-0.5 text-xs font-black text-amber-200">
                      <Bot className="h-3.5 w-3.5 text-amber-300" />
                      <span>代打中</span>
                      <button
                        type="button"
                        onClick={onToggleAway}
                        className="rounded bg-amber-400 px-2 py-0.5 text-xs font-black text-stone-950 shadow hover:bg-amber-300 active:scale-95"
                      >
                        我回來了
                      </button>
                    </div>
                  )}

                  {/* 互動 Emoji 貼圖按鈕（開啟於不遮牌的側邊／頂部專屬區） */}
                  <button
                    type="button"
                    onClick={() => onToggleStickerPicker?.()}
                    title="開啟牌桌生動貼圖（不會擋住任何麻將牌）"
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-bold transition active:scale-95 sm:px-3 sm:py-1 sm:text-sm ${
                      stickerPickerOpen
                        ? 'border-amber-300 bg-amber-400 text-stone-950 shadow'
                        : 'border-amber-400/45 bg-amber-950/45 text-amber-200 hover:bg-amber-900/60'
                    }`}
                  >
                    <Smile className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    <span>貼圖</span>
                  </button>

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

              {/* 自己的手牌：無論手機直向、橫向或桌機，一律維持「單排不換行」並依張數自動縮放，最後一張剛摸的牌 100% 完整顯示絕不突出！ */}
              <div
                ref={handScrollRef}
                style={
                  {
                    '--hand-slots': Math.max(1, (baseHandTiles?.length ?? 0) + (drawnTile ? 1 : 0)),
                  } as CSSProperties
                }
                className={`hand-cq custom-scrollbar flex w-full items-end justify-center ${
                  phoneLandscape
                    ? 'overflow-x-visible pb-0 pt-2'
                    : 'overflow-x-visible pb-0 pt-2 sm:overflow-x-auto sm:pb-0.5 sm:pt-2.5'
                }`}
              >
                {baseHandTiles ? (
                  <div
                    className={`flex w-full flex-nowrap items-end justify-center ${
                      phoneLandscape ? 'gap-[2px]' : 'gap-[1px] sm:gap-1.5'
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
                        className={`flex shrink-0 items-end border-l-2 border-dashed border-amber-400/80 ${
                          phoneLandscape ? 'ml-1 pl-1' : 'ml-[3px] pl-[3px] sm:ml-4 sm:pl-4'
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
                          highlighted={tingMode ? tingDiscardMap.has(drawnTile.code) : true}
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
