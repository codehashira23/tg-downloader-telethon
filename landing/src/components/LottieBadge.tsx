import { useEffect, useRef } from 'react';
import lottie from 'lottie-web/build/player/lottie_light';
import type { AnimationItem } from 'lottie-web';
import { usePrefersReducedMotion } from '../lib/motion';

interface LottieBadgeProps {
  animationData: object;
  loop?: boolean;
  className?: string;
  playKey?: number | string;
}

export function LottieBadge({
  animationData,
  loop = false,
  className = 'w-8 h-8',
  playKey,
}: LottieBadgeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Clone so lottie-web never mutates shared module constants across remounts
    const cloned =
      typeof structuredClone === 'function'
        ? structuredClone(animationData)
        : JSON.parse(JSON.stringify(animationData));

    const anim = lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: reduced ? false : loop,
      autoplay: !reduced,
      animationData: cloned,
    });
    animRef.current = anim;

    const snapToEnd = () => {
      if (reduced && anim.totalFrames > 0) {
        anim.goToAndStop(anim.totalFrames - 1, true);
      }
    };

    if (reduced) {
      if (anim.totalFrames > 0) snapToEnd();
      else anim.addEventListener('DOMLoaded', snapToEnd);
    }

    return () => {
      anim.destroy();
      animRef.current = null;
    };
  }, [animationData, loop, reduced, playKey]);

  return <div ref={containerRef} className={className} aria-hidden="true" />;
}
