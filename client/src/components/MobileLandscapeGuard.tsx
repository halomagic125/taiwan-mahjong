import { Maximize2, RotateCw, Smartphone } from 'lucide-react';
import { useState } from 'react';

interface MobileLandscapeGuardProps {
  visible: boolean;
  onDismissTemporarily: () => void;
}

export function MobileLandscapeGuard({ visible, onDismissTemporarily }: MobileLandscapeGuardProps) {
  const [hint, setHint] = useState<string | null>(null);

  if (!visible) return null;

  const handleRequestLandscape = async () => {
    setHint(null);
    try {
      const root = document.documentElement;
      if (root.requestFullscreen && !document.fullscreenElement) {
        await root.requestFullscreen();
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (type: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
        return;
      }
      setHint('請確認已關閉手機「直向鎖定」，並直接將手機橫拿即可自動切換！');
    } catch {
      setHint('此瀏覽器不支援自動鎖定橫屏，請解除系統旋轉鎖定並將手機橫拿！');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stone-950/92 px-6 text-center backdrop-blur-md">
      <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-gradient-to-b from-emerald-950/95 via-stone-900 to-stone-950 p-6 shadow-2xl">
        {/* 旋轉手機動畫圖示 */}
        <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-400/35 bg-emerald-900/50">
          <Smartphone className="phone-rotate-anim h-11 w-11 text-amber-300" />
          <RotateCw className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-amber-400 p-1 text-stone-950 shadow-md" />
        </div>

        <h2 className="text-xl font-black tracking-wide text-amber-200">請將手機轉為橫向遊玩</h2>
        <p className="mt-2 text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
          牌局已經開始！橫拿手機即可在單一畫面完整顯示
          <strong className="text-amber-300">四家牌桌、所有棄牌牌河與 17 張大字手牌</strong>
          ，吃碰槓胡操作更順手。
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleRequestLandscape}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-4 py-3 text-sm font-black text-stone-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 active:scale-95"
          >
            <Maximize2 className="h-4 w-4" />
            <span>一鍵切換橫向全螢幕</span>
          </button>

          {hint && (
            <p className="rounded-xl border border-amber-400/35 bg-amber-950/50 px-3 py-2 text-[11px] font-medium text-amber-200">
              {hint}
            </p>
          )}

          <button
            type="button"
            onClick={onDismissTemporarily}
            className="mt-1 rounded-xl border border-stone-700/80 bg-stone-900/80 px-3 py-2 text-xs font-medium text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
          >
            暫時先用直向繼續
          </button>
        </div>
      </div>
    </div>
  );
}
