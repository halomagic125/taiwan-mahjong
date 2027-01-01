import { Check, Shuffle, Sparkles } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  AVATAR_CATEGORIES,
  CHARACTER_AVATARS,
  DEFAULT_AVATAR_ID,
  getCharacterAvatar,
  type AvatarCategory,
} from '../utils/avatars';
import { AvatarPortrait } from './AvatarPortrait';

interface NicknameModalProps {
  connected: boolean;
  initialNickname?: string | null;
  initialAvatarId?: string | null;
  onSubmit: (nickname: string, avatarId: string) => Promise<void>;
}

function generateRandomNickname(): string {
  const prefixes = ['雀神', '自摸王', '清一色', '大三元', '碰碰胡', '聽牌高手', '連莊霸主'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}_${num}`;
}

export function NicknameModal({
  connected,
  initialNickname,
  initialAvatarId,
  onSubmit,
}: NicknameModalProps) {
  const [nickname, setNickname] = useState<string>(
    () => initialNickname?.trim() || `雀神_${Math.floor(1000 + Math.random() * 9000)}`,
  );
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(
    () => initialAvatarId?.trim() || DEFAULT_AVATAR_ID,
  );
  const [activeCategory, setActiveCategory] = useState<'all' | AvatarCategory>('all');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCharacter = useMemo(() => getCharacterAvatar(selectedAvatarId), [selectedAvatarId]);

  const visibleAvatars = useMemo(() => {
    if (activeCategory === 'all') return CHARACTER_AVATARS;
    return CHARACTER_AVATARS.filter((c) => c.category === activeCategory);
  }, [activeCategory]);

  const handleRandomize = () => {
    setNickname(generateRandomNickname());
    const randChar = CHARACTER_AVATARS[Math.floor(Math.random() * CHARACTER_AVATARS.length)];
    setSelectedAvatarId(randChar.id);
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
      await onSubmit(trimmed, selectedAvatarId);
    } catch (err) {
      setError(err instanceof Error ? err.message : '進入大廳失敗，請重試');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-2.5 backdrop-blur-md sm:p-4">
      <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-b from-stone-900 to-stone-950 shadow-2xl">
        {/* 頂部預覽列 */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-800 bg-emerald-950/60 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <AvatarPortrait
              avatarId={selectedAvatarId}
              nickname={nickname}
              className="h-14 w-14 ring-2 ring-amber-300 shadow-lg shadow-amber-500/20 sm:h-16 sm:w-16"
            />
            <div>
              <h1 className="text-lg font-black tracking-wide text-amber-100 sm:text-xl">
                台灣麻將（16 張）登入
              </h1>
              <p className="mt-0.5 text-xs text-emerald-200/85">
                已選角色：
                <span className="font-bold text-amber-300">
                  {selectedCharacter.title}・{selectedCharacter.name}
                </span>
                <span className="ml-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                  {selectedCharacter.categoryLabel}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRandomize}
            title="隨機暱稱與角色"
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800/90 px-3 py-2 text-xs font-bold text-stone-200 transition hover:border-amber-400/60 hover:text-amber-200 active:scale-95"
          >
            <Shuffle className="h-3.5 w-3.5 text-amber-300" />
            <span>隨機搭配</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {/* 暱稱輸入 */}
            <div>
              <label htmlFor="nickname-input" className="mb-1.5 block text-xs font-bold text-stone-300">
                1. 輸入您的玩家暱稱
              </label>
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
                className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm font-medium text-stone-100 placeholder-stone-500 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/30"
              />
            </div>

            {/* 18 位角色頭像選擇器（放大半身卡片，完整展現穿搭、身材與氣質特色） */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-stone-300">2. 選擇您的專屬角色造型（18 位・男女皆有）</span>
                <div className="flex flex-wrap items-center gap-1">
                  {AVATAR_CATEGORIES.map((cat) => {
                    const active = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                          active
                            ? 'border-amber-300 bg-amber-400 text-stone-950'
                            : 'border-stone-700 bg-stone-800/80 text-stone-300 hover:border-amber-400/50'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {visibleAvatars.map((char) => {
                  const selected = selectedAvatarId === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => setSelectedAvatarId(char.id)}
                      className={`group relative flex flex-col items-center overflow-hidden rounded-2xl border p-1.5 text-center transition active:scale-95 ${
                        selected
                          ? 'border-amber-300 bg-amber-500/20 shadow-lg shadow-amber-500/25 ring-1 ring-amber-300'
                          : 'border-stone-800 bg-stone-900/85 hover:border-emerald-400/50 hover:bg-stone-800/80'
                      }`}
                    >
                      {selected && (
                        <span className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                      <AvatarPortrait
                        avatarId={char.id}
                        shape="card"
                        className={`aspect-[4/5] w-full transition duration-200 group-hover:scale-[1.03] ${
                          selected ? 'ring-2 ring-amber-300' : 'ring-1 ring-white/15'
                        }`}
                      />
                      <div className="mt-1.5 w-full truncate text-xs font-black text-stone-100">
                        {char.name}
                      </div>
                      <div className="w-full truncate text-[10px] font-medium text-amber-200/85">
                        {char.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}
          </div>

          {/* 固定底部按鈕 */}
          <div className="shrink-0 border-t border-stone-800 bg-stone-950/90 px-4 py-3 sm:px-5">
            <button
              type="submit"
              disabled={submitting || !connected}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-5 py-3 text-sm font-black text-white shadow-lg shadow-emerald-950/60 transition hover:from-emerald-500 hover:to-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.99] sm:text-base"
            >
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
              {!connected ? '連線伺服器中...' : submitting ? '進入大廳中...' : '確認造型並進入大廳'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
