import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MessageSquare, Send, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage } from '../types/lobby';

interface ChatPanelProps {
  messages: ChatMessage[];
  myPlayerId: string | null;
  phoneLandscape?: boolean;
  externalOpen?: boolean;
  hiddenOnDesktop?: boolean;
  onExternalClose?: () => void;
  onUnreadChange?: (count: number) => void;
  onSend: (text: string) => Promise<void>;
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function ChatPanel({
  messages,
  myPlayerId,
  phoneLandscape = false,
  externalOpen = false,
  hiddenOnDesktop = false,
  onExternalClose,
  onUnreadChange,
  onSend,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [desktopUnreadCount, setDesktopUnreadCount] = useState(0);

  const desktopEndRef = useRef<HTMLDivElement | null>(null);
  const mobileEndRef = useRef<HTMLDivElement | null>(null);
  const prevLenRef = useRef(messages.length);

  const isLandscapeDrawerOpen = phoneLandscape && externalOpen;
  const effectiveMobileOpen = phoneLandscape ? isLandscapeDrawerOpen : mobileOpen;

  // 新訊息到達時自動捲動，並在手機／桌機收合時累計未讀
  useEffect(() => {
    const added = messages.length - prevLenRef.current;
    prevLenRef.current = messages.length;

    if (!desktopCollapsed) {
      desktopEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (added > 0) {
      setDesktopUnreadCount((c) => c + added);
    }

    if (effectiveMobileOpen) {
      mobileEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setUnreadCount(0);
    } else if (added > 0) {
      setUnreadCount((c) => c + added);
    }
  }, [messages, effectiveMobileOpen, desktopCollapsed]);

  useEffect(() => {
    onUnreadChange?.(unreadCount);
  }, [unreadCount, onUnreadChange]);

  const handleToggleDesktop = () => {
    setDesktopCollapsed((prev) => {
      const next = !prev;
      if (!next) setDesktopUnreadCount(0);
      return next;
    });
  };

  const handleToggleMobile = () => {
    setMobileOpen((prev) => {
      const next = !prev;
      if (next) setUnreadCount(0);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSend(trimmed);
      setInput('');
    } finally {
      setSending(false);
    }
  };

  const renderMessageList = (endRef: React.RefObject<HTMLDivElement | null>) => (
    <div className="custom-scrollbar flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
      {messages.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center py-8 text-center text-xs text-stone-500">
          <MessageSquare className="mb-2 h-6 w-6 opacity-40" />
          <p>歡迎來到牌桌聊天室！打聲招呼吧</p>
        </div>
      ) : (
        messages.map((msg) => {
          if (msg.type === 'system') {
            return (
              <div key={msg.id} className="flex justify-center">
                <div className="inline-flex max-w-[92%] items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-950/50 px-3 py-1 text-center text-[11px] text-emerald-200/90">
                  <span>{msg.text}</span>
                  <span className="shrink-0 text-[10px] text-emerald-300/55">{formatTime(msg.timestamp)}</span>
                </div>
              </div>
            );
          }

          const isMine = msg.senderId === myPlayerId;
          return (
            <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
              <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] text-stone-400">
                {!isMine && (
                  <span
                    style={{ backgroundColor: msg.avatarColor ?? '#10b981' }}
                    className="h-2 w-2 rounded-full"
                  />
                )}
                <span className={isMine ? 'font-semibold text-amber-300/90' : 'font-medium text-stone-300'}>
                  {isMine ? '你' : msg.senderName}
                </span>
                <span className="text-[10px] text-stone-500">{formatTime(msg.timestamp)}</span>
              </div>
              <div
                className={`max-w-[85%] break-words rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                  isMine
                    ? 'rounded-tr-sm bg-emerald-600/90 text-white'
                    : 'rounded-tl-sm border border-stone-700/80 bg-stone-800/90 text-stone-100'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })
      )}
      <div ref={endRef} />
    </div>
  );

  const renderInputForm = () => (
    <form onSubmit={handleSubmit} className="border-t border-stone-800 bg-stone-900/95 p-2.5">
      <div className="flex items-center gap-2">
        <input
          type="text"
          maxLength={300}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="輸入訊息按 Enter 送出..."
          className="flex-1 rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-emerald-400"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="送出訊息"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40 active:scale-95"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </form>
  );

  const latestMsg = messages[messages.length - 1];

  return (
    <>
      {/* 桌面版：右側聊天室（貼圖面板開啟時暫時讓位給右側貼圖欄，不擠壓牌桌也不遮牌） */}
      {hiddenOnDesktop ? null : desktopCollapsed ? (
        <aside className="hidden h-full w-12 shrink-0 flex-col items-center justify-between border-l border-stone-800 bg-stone-900/95 py-3 lg:flex">
          <button
            type="button"
            onClick={handleToggleDesktop}
            title="展開即時聊天室"
            className="flex flex-col items-center gap-2 rounded-xl border border-stone-700/80 bg-stone-800/80 px-1.5 py-2.5 text-stone-200 transition hover:border-emerald-400/60 hover:bg-emerald-950/60 hover:text-emerald-200"
          >
            <ChevronLeft className="h-4 w-4 text-emerald-400" />
            <div className="relative">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              {desktopUnreadCount > 0 && (
                <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                  {desktopUnreadCount > 99 ? '99+' : desktopUnreadCount}
                </span>
              )}
            </div>
            <span className="text-[11px] font-bold tracking-widest text-stone-300 [writing-mode:vertical-rl]">
              聊天室
            </span>
          </button>

          <span className="text-[10px] font-bold text-stone-500">{messages.length}</span>
        </aside>
      ) : (
        <aside className="hidden h-full w-80 shrink-0 flex-col border-l border-stone-800 bg-stone-900/90 lg:flex xl:w-96">
          <div className="flex items-center justify-between border-b border-stone-800 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-stone-100">即時牌桌聊天室</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-stone-800 px-2 py-0.5 text-[11px] text-stone-400">
                {messages.length} 則
              </span>
              <button
                type="button"
                onClick={handleToggleDesktop}
                title="縮小聊天室"
                className="flex items-center gap-0.5 rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-semibold text-stone-300 transition hover:border-amber-400/50 hover:text-amber-200 active:scale-95"
              >
                <span>縮小</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          {renderMessageList(desktopEndRef)}
          {renderInputForm()}
        </aside>
      )}

      {/* 手機橫向模式：觸發鈕已整合至頂部精簡條（絕不遮擋牌桌），展開時由右側滑出 */}
      {phoneLandscape ? (
        isLandscapeDrawerOpen ? (
          <div className="fixed inset-0 z-40 flex justify-end bg-stone-950/50 backdrop-blur-[1px] lg:hidden">
            <button
              type="button"
              aria-label="關閉聊天室"
              className="flex-1"
              onClick={onExternalClose}
            />
            <div className="flex h-full w-72 max-w-[82vw] flex-col border-l border-stone-700 bg-stone-900/98 pr-[env(safe-area-inset-right)] shadow-2xl">
              <div className="flex items-center justify-between border-b border-stone-800 px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="h-4 w-4 text-emerald-400" />
                  <span className="text-xs font-bold text-stone-100">即時聊天室</span>
                  <span className="rounded-full bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-400">
                    {messages.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onExternalClose}
                  className="rounded-lg border border-stone-700 bg-stone-800 p-1 text-stone-300 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {renderMessageList(mobileEndRef)}
              {renderInputForm()}
            </div>
          </div>
        ) : null
      ) : (
        /* 手機直向模式：底部精簡可收合聊天抽屜 */
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-700/90 bg-stone-900/98 shadow-2xl backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={handleToggleMobile}
            className="flex w-full items-center justify-between px-3 py-2 text-left"
          >
            <div className="flex min-w-0 items-center gap-2">
              <MessageSquare className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="shrink-0 text-sm font-bold text-stone-100">聊天室</span>
              {!mobileOpen && unreadCount > 0 && (
                <span className="shrink-0 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
              {!mobileOpen && latestMsg && (
                <span className="truncate text-xs text-stone-400">
                  {latestMsg.type === 'system'
                    ? latestMsg.text
                    : `${latestMsg.senderName}：${latestMsg.text}`}
                </span>
              )}
            </div>
            <span className="ml-2 flex items-center gap-1 text-xs text-stone-400">
              <span>{mobileOpen ? '收合' : '展開'}</span>
              {mobileOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </span>
          </button>

          {mobileOpen && (
            <div className="flex h-[48vh] max-h-[420px] flex-col border-t border-stone-800">
              {renderMessageList(mobileEndRef)}
              {renderInputForm()}
            </div>
          )}
        </div>
      )}
    </>
  );
}
