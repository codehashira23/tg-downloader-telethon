import { useEffect, useState } from 'react';
import { ShelflineLogo } from './ShelflineLogo';
import { usePrefersReducedMotion } from '../lib/motion';

interface SmoothLoaderProps {
  onComplete: () => void;
}

export function SmoothLoader({ onComplete }: SmoothLoaderProps) {
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = useState<'loading' | 'leaving' | 'done'>(() =>
    reduced ? 'done' : 'loading'
  );

  useEffect(() => {
    if (reduced) {
      setPhase('done');
      onComplete();
      return;
    }

    const leaveTimer = window.setTimeout(() => setPhase('leaving'), 480);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 760);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, [reduced, onComplete]);

  if (phase === 'done') return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07080A] transition-opacity duration-300 ease-out ${
        phase === 'leaving' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      aria-hidden={phase === 'leaving'}
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className={`transition-transform duration-300 ${
            phase === 'leaving' ? 'scale-95 opacity-0' : 'scale-100 opacity-100'
          }`}
        >
          <ShelflineLogo size={34} withWordmark />
        </div>
        <div className="relative h-[2px] w-40 overflow-hidden rounded-full bg-white/[0.08]">
          <div className="loader-sweep absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-[#5E6AD2] via-[#8A94F0] to-[#2DD4BF]" />
        </div>
        <span className="font-mono text-[10.5px] tracking-[0.18em] text-[#6B7280] uppercase">
          Indexing study shelf
        </span>
      </div>
    </div>
  );
}
