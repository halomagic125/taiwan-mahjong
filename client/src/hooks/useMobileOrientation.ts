import { useEffect, useState } from 'react';

export interface MobileOrientationState {
  /** 是否為手機尺寸（直立或橫放皆算） */
  isPhoneViewport: boolean;
  /** 手機直立（高 > 寬，且屬於行動裝置／窄螢幕） */
  isPhonePortrait: boolean;
  /** 手機橫向（寬 > 高，且螢幕高度偏矮 <= 540px） */
  isPhoneLandscape: boolean;
}

function readOrientationState(): MobileOrientationState {
  if (typeof window === 'undefined') {
    return { isPhoneViewport: false, isPhonePortrait: false, isPhoneLandscape: false };
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const shortSide = Math.min(w, h);
  const longSide = Math.max(w, h);

  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;

  // 手機判定：短邊 <= 540px 且長邊 <= 1024px（含實體手機與瀏覽器行動裝置模擬器）
  const isSmallMobileFormFactor = shortSide <= 540 && longSide <= 1024;
  const isPhoneViewport = isSmallMobileFormFactor && (coarsePointer || hasTouch || shortSide <= 460);

  const isPhonePortrait = isPhoneViewport && h > w;
  const isPhoneLandscape = w > h && h <= 540 && w <= 1050;

  return {
    isPhoneViewport,
    isPhonePortrait,
    isPhoneLandscape,
  };
}

export function useMobileOrientation(): MobileOrientationState {
  const [state, setState] = useState<MobileOrientationState>(() => readOrientationState());

  useEffect(() => {
    const update = () => {
      setState(readOrientationState());
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    const mq =
      typeof window.matchMedia === 'function' ? window.matchMedia('(orientation: landscape)') : null;
    mq?.addEventListener?.('change', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  return state;
}
