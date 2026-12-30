import { AlertTriangle, Coins, Dices, HandCoins, LogOut, Play, RotateCcw, Trophy } from 'lucide-react';
import { SEAT_LABELS, SEAT_ORDER, type PlayerInfo, type SeatKey } from '../types/lobby';
import type { ClientGameState } from '../types/mahjong';
import { AvatarPortrait } from './AvatarPortrait';
import { MahjongTile } from './MahjongTile';

interface RoundResultModalProps {
  gameState: ClientGameState;
  seatPlayers: Record<SeatKey, PlayerInfo | null>;
  isSeatedPlayer: boolean;
  mySeat: SeatKey | null;
  onNextRound: () => void;
  onLeaveTable: () => void;
  onRequestLoan: (lenderSeat: SeatKey, amount?: number) => void;
  onRespondLoan: (requestId: string, accept: boolean) => void;
  onReturnToLobby: () => void;
}

export function RoundResultModal({
  gameState,
  seatPlayers,
  isSeatedPlayer,
  mySeat,
  onNextRound,
  onLeaveTable,
  onRequestLoan,
  onRespondLoan,
  onReturnToLobby,
}: RoundResultModalProps) {
  const { result, roundNumber, stakes, windLabel, bankruptSeats = [], pendingLoans = [] } = gameState;
  if (!result) return null;

  const amIBankrupt = Boolean(mySeat && bankruptSeats.includes(mySeat));
  const incomingLoans = mySeat ? pendingLoans.filter((r) => r.lenderSeat === mySeat) : [];
  const myOutgoingLoanLenders = new Set(
    mySeat ? pendingLoans.filter((r) => r.borrowerSeat === mySeat).map((r) => r.lenderSeat) : [],
  );
  const hasUnresolvedBankruptcy = !result.matchComplete && bankruptSeats.length > 0;

  const winnerPlayer = result.winnerSeat ? seatPlayers[result.winnerSeat] : null;
  const loserPlayer = result.loserSeat ? seatPlayers[result.loserSeat] : null;

  const title =
    result.outcome === 'zimo'
      ? `🎉 ${winnerPlayer?.nickname ?? SEAT_LABELS[result.winnerSeat!]} 自摸胡牌！`
      : result.outcome === 'ron'
        ? `🎉 ${winnerPlayer?.nickname ?? SEAT_LABELS[result.winnerSeat!]} 胡牌！`
        : '🌊 本局海底流局';

  const finalRanking = result.matchComplete
    ? [...SEAT_ORDER].sort((a, b) => (result.chipsAfter[b] ?? 0) - (result.chipsAfter[a] ?? 0))
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/85 p-2.5 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/50 bg-stone-900 shadow-2xl">
        {/* 固定頂部橫幅（永不被裁切或捲走） */}
        <div className="shrink-0 border-b border-stone-800 bg-gradient-to-r from-emerald-950 via-stone-900 to-amber-950/60 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-emerald-300 sm:text-xs">
                  第 {roundNumber} 局・{stakes.label}
                  {result.matchComplete ? '・🏆 東南西北四圈完賽！' : `・下局：${windLabel}`}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-black text-amber-200 sm:text-xl">{title}</h2>
                  {result.outcome === 'ron' && loserPlayer && result.loserSeat && (
                    <span className="rounded-md bg-rose-950/80 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                      放槍：{loserPlayer.nickname}（{SEAT_LABELS[result.loserSeat]}）
                    </span>
                  )}
                </div>
              </div>
            </div>

            {result.winningTile && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-stone-950/70 px-2.5 py-1">
                <span className="text-[11px] text-stone-300">胡牌張</span>
                <MahjongTile tile={result.winningTile} size="xs" highlighted />
              </div>
            )}
          </div>

          {/* 台數明細列 */}
          {result.taiItems.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-stone-950/60 px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {result.taiItems.map((item, idx) => (
                  <span
                    key={`${item.name}-${idx}`}
                    className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-100"
                  >
                    {item.name}
                    {item.tai > 0 ? ` +${item.tai}台` : ''}
                  </span>
                ))}
              </div>
              <span className="shrink-0 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-stone-950">
                合計 {result.totalTai} 台
              </span>
            </div>
          )}
        </div>

        {/* 中間可捲動內容（籌碼結算＋四家攤牌） */}
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
          {/* 本局四家籌碼加減與最新餘額 */}
          <div className="border-b border-stone-800 bg-stone-950/60 px-4 py-2.5 sm:px-5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {result.matchComplete
                  ? '🏆 一將四圈最終籌碼排行'
                  : `本局籌碼結算（起始底金 $${stakes.initialChips.toLocaleString()}）`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(finalRanking ?? SEAT_ORDER).map((seatKey, rankIdx) => {
                const p = seatPlayers[seatKey];
                const delta = result.chipDeltas[seatKey] ?? 0;
                const after = result.chipsAfter[seatKey] ?? stakes.initialChips;
                const isWinner = result.winnerSeat === seatKey;
                const isBankrupt = after <= 0;

                return (
                  <div
                    key={`chips-${seatKey}`}
                    className={`rounded-xl border px-2.5 py-1.5 ${
                      isBankrupt
                        ? 'border-rose-500/80 bg-rose-950/45'
                        : isWinner
                          ? 'border-amber-400/70 bg-amber-950/35'
                          : 'border-stone-800 bg-stone-900/90'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-amber-300">
                        {finalRanking ? `#${rankIdx + 1} ` : ''}
                        {SEAT_LABELS[seatKey]}
                      </span>
                      <span
                        className={`font-black ${
                          delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-rose-400' : 'text-stone-400'
                        }`}
                      >
                        {delta > 0
                          ? `+$${delta.toLocaleString()}`
                          : delta < 0
                            ? `-$${Math.abs(delta).toLocaleString()}`
                            : '$0'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <div className="flex min-w-0 items-center gap-1">
                        <AvatarPortrait
                          avatarId={p?.avatarId}
                          nickname={p?.nickname}
                          avatarColor={p?.avatarColor}
                          isBot={Boolean(p?.isBot)}
                          className="h-5 w-5"
                        />
                        <span className="truncate text-xs font-bold text-stone-100">{p?.nickname ?? '玩家'}</span>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-black ${
                          isBankrupt ? 'text-rose-300' : 'text-amber-200'
                        }`}
                      >
                        {isBankrupt ? `破產 $${after.toLocaleString()}` : `$${after.toLocaleString()}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 破產玩家專屬處置區：只能離桌或向其他牌友借錢繼續拚！ */}
            {!result.matchComplete && amIBankrupt && mySeat && (
              <div className="mt-2.5 rounded-2xl border-2 border-rose-500/75 bg-rose-950/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-rose-200 sm:text-sm">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>💸 您的籌碼已歸零！請選擇「向牌友借錢」繼續拚，或是「離桌」</span>
                  </div>
                  <button
                    type="button"
                    onClick={onLeaveTable}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-400/70 bg-rose-600 px-3 py-1.5 text-xs font-black text-white shadow hover:bg-rose-500 active:scale-95"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>離桌退場</span>
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-200">
                    <HandCoins className="h-3.5 w-3.5" />
                    向牌友借款（每次 ${stakes.loanAmount.toLocaleString()}）：
                  </span>
                  {SEAT_ORDER.filter((s) => s !== mySeat).map((s) => {
                    const candidate = seatPlayers[s];
                    const chips = result.chipsAfter[s] ?? 0;
                    const canLend = chips > stakes.base;
                    const alreadyAsked = myOutgoingLoanLenders.has(s);
                    if (!candidate) return null;
                    return (
                      <button
                        key={`loan-btn-${s}`}
                        type="button"
                        disabled={!canLend || alreadyAsked}
                        onClick={() => onRequestLoan(s, stakes.loanAmount)}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-100 transition hover:bg-amber-500/35 disabled:cursor-not-allowed disabled:opacity-45 active:scale-95"
                      >
                        <span>
                          {alreadyAsked
                            ? `已問 ${candidate.nickname}（等待回應）`
                            : !canLend
                              ? `${candidate.nickname}（餘額不足）`
                              : `向 ${candidate.nickname} 借 $${Math.min(stakes.loanAmount, chips - stakes.base).toLocaleString()}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 收到破產牌友的借款請求 */}
            {!result.matchComplete && incomingLoans.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {incomingLoans.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400/80 bg-amber-950/60 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-100">
                      <HandCoins className="h-4 w-4 text-amber-300" />
                      <span>
                        💰 <strong>{req.borrowerName}</strong> 籌碼輸光了，想向您借{' '}
                        <strong className="text-amber-300">${req.amount.toLocaleString()}</strong> 繼續玩！
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRespondLoan(req.id, true)}
                        className="rounded-xl bg-emerald-500 px-3 py-1 text-xs font-black text-stone-950 shadow hover:bg-emerald-400 active:scale-95"
                      >
                        義氣借給他
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondLoan(req.id, false)}
                        className="rounded-xl border border-stone-600 bg-stone-800 px-2.5 py-1 text-xs font-bold text-stone-300 hover:text-white active:scale-95"
                      >
                        婉拒
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 四家手牌一覽（桌機 2x2 精簡排列，幾乎免捲動） */}
          <div className="grid grid-cols-1 gap-2.5 p-3.5 sm:p-4 lg:grid-cols-2">
            {SEAT_ORDER.map((seatKey) => {
              const p = seatPlayers[seatKey];
              const isWinner = result.winnerSeat === seatKey;
              const seatData = gameState.seats[seatKey];
              const handTiles = result.revealedHands[seatKey] ?? [];

              return (
                <div
                  key={seatKey}
                  className={`rounded-xl border p-2.5 ${
                    isWinner ? 'border-amber-400/70 bg-amber-950/25' : 'border-stone-800 bg-stone-950/60'
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                        {SEAT_LABELS[seatKey]}
                      </span>
                      <span className="font-bold text-stone-100">{p?.nickname ?? '玩家'}</span>
                      {isWinner && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-stone-950">
                          胡牌贏家
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-stone-400">
                      <span>花 {seatData.flowers.length}</span>
                      <span>•</span>
                      <span>副露 {seatData.melds.length}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-0.5">
                    {seatData.melds.map((meld, mIdx) => (
                      <div
                        key={`${seatKey}-m-${mIdx}`}
                        className="mr-1 flex items-center gap-0.5 rounded-md border border-emerald-500/30 bg-emerald-950/40 p-0.5"
                      >
                        {meld.tiles.map((t, tIdx) => (
                          <MahjongTile
                            key={t.uid}
                            tile={t}
                            size="xs"
                            chiEatenHighlight={
                              meld.type === 'chi' &&
                              (meld.claimedTileUid ? t.uid === meld.claimedTileUid : tIdx === 1)
                            }
                          />
                        ))}
                      </div>
                    ))}
                    {handTiles.map((tile) => (
                      <MahjongTile
                        key={tile.uid}
                        tile={tile}
                        size="xs"
                        highlighted={Boolean(isWinner && result.winningTile?.uid === tile.uid)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 固定底部操作列（永遠可見免捲動） */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-stone-800 bg-stone-950/90 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onReturnToLobby}
            className="flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-4 py-2 text-sm font-semibold text-stone-200 transition hover:bg-stone-700 active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
            <span>返回牌桌大廳</span>
          </button>

          {isSeatedPlayer && (
            <button
              type="button"
              disabled={hasUnresolvedBankruptcy}
              onClick={onNextRound}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-5 py-2 text-sm font-black text-stone-950 shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 active:scale-95"
            >
              {result.matchComplete ? (
                <>
                  <Dices className="h-4 w-4" />
                  <span>再打一將（重設 ${stakes.initialChips.toLocaleString()} 並丟骰抓位）</span>
                </>
              ) : hasUnresolvedBankruptcy ? (
                <span>等待破產玩家借款或離桌...</span>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-stone-950" />
                  <span>下一局（{windLabel}）</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
