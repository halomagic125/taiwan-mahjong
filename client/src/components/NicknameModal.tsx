import { Shuffle, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';

interface NicknameModalProps {
  connected: boolean;
  initialNickname?: string | null;
  onSubmit: (nickname: string) => Promise<void>;
}

function generateRandomNickname(): string {
  const prefixes = ['雀神', '自摸王', '清一色', '大三元', '碰碰胡', '聽牌高手', '連莊霸主'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}_${num}`;
}

export function NicknameModal({ connected, initialNickname, onSubmit }: NicknameModalProps) {
  const [nickname, setNickname] = useState<string>(
    () => initialNickname?.trim() || `雀神_${Math.floor(1000 + Math.random() * 9000)}`,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRandomize = () => {
    setNickname(generateRandomNickname());
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError('請輸入您的暱稱');
      return;
    }
    if (!connected) {
      setError('正在連線至伺服器，請稍候...');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : '進入大廳失敗，請重試');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/85 p-4 backdrop-blur-md">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-b from-stone-900 to-stone-950 shadow-2xl">
        {/* 頂部裝飾列 */}
        <div className="border-b border-stone-800 bg-emerald-950/60 px-6 py-5 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-emerald-900/80 text-2xl font-black text-amber-300 shadow-lg">
            發
          </div>
          <h1 className="text-2xl font-bold tracking-wide text-amber-100">台灣麻將（16 張）</h1>
          <p className="mt-1 text-sm text-emerald-200/80">多人即時連線牌桌大廳・支援文字聊天與語音通話</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div>
            <label htmlFor="nickname-input" className="mb-2 block text-sm font-medium text-stone-300">
              輸入您的玩家暱稱
            </label>
            <div className="flex gap-2">
              <input
                id="nickname-input"
                type="text"
                maxLength={16}
                autoFocus
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  setError(null);
                }}
                placeholder="例如：雀神_1234"
                className="flex-1 rounded-xl border border-stone-700 bg-stone-900/90 px-4 py-3 text-base text-stone-100 placeholder-stone-500 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/30"
              />
              <button
                type="button"
                onClick={handleRandomize}
                title="隨機產生暱稱"
                className="flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800/80 px-3.5 py-3 text-sm font-medium text-stone-200 transition hover:border-amber-400/50 hover:bg-stone-800 active:scale-95"
              >
                <Shuffle className="h-4 w-4 text-amber-300" />
                <span className="hidden sm:inline">隨機</span>
              </button>
            </div>
            <p className="mt-1.5 text-xs text-stone-400">最多 16 個字元，入座後將即時顯示給桌上所有牌友</p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !connected}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-950/60 transition hover:from-emerald-500 hover:to-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.99]"
          >
            <Sparkles className="h-5 w-5" />
            {!connected ? '連線伺服器中...' : submitting ? '進入大廳中...' : '進入牌桌大廳'}
          </button>

          <div className="flex items-center justify-center gap-2 text-xs text-stone-400">
            <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'}`} />
            <span>{connected ? '已連上即時伺服器' : '正在建立伺服器連線...'}</span>
          </div>
        </form>
      </div>
    </div>
  );
}
