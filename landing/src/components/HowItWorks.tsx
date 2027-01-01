import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy } from 'lucide-react';
import { SpotlightCard } from './SpotlightCard';
import { CLI_SNIPPET, HOW_IT_WORKS_STEPS } from '../data/shelfline';

function copyViaTextarea(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function HowItWorks() {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(CLI_SNIPPET);
        ok = true;
      } else {
        ok = copyViaTextarea(CLI_SNIPPET);
      }
    } catch {
      ok = copyViaTextarea(CLI_SNIPPET);
    }

    setCopyState(ok ? 'copied' : 'error');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      timerRef.current = null;
    }, 1800);
  };

  return (
    <section className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
      <div className="hairline-x mb-20" />

      <div className="reveal-up mb-12 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2.5 font-mono text-[11px] tracking-[0.18em] text-[#7C87EA] uppercase">
            How It Works
          </p>
          <h2 className="text-balance text-3xl font-medium tracking-[-0.03em] text-[#F4F5F7] sm:text-4xl">
            Three steps to an offline library.
          </h2>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-live="polite"
          aria-label={
            copyState === 'copied'
              ? 'Command copied to clipboard'
              : copyState === 'error'
                ? 'Could not copy command'
                : 'Copy current CLI command'
          }
          className="btn-ghost inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 font-mono text-[11.5px] text-[#CBD5E1]"
          title="Copy current CLI command"
        >
          <span className="max-w-[260px] truncate">
            {copyState === 'copied'
              ? 'Copied command'
              : copyState === 'error'
                ? 'Copy failed'
                : CLI_SNIPPET}
          </span>
          {copyState === 'copied' ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />
          ) : copyState === 'error' ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          ) : (
            <Copy className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {HOW_IT_WORKS_STEPS.map((item) => (
          <SpotlightCard
            key={item.step}
            className="reveal-up flex flex-col justify-between p-6"
          >
            <div>
              <span className="font-mono text-[12px] font-medium text-[#5E6AD2]">
                STEP {item.step}
              </span>
              <h3 className="mt-3 text-[19px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
                {item.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#9CA3AF]">
                {item.description}
              </p>
            </div>

            <div className="mt-6 rounded-lg border border-white/[0.06] bg-[#07080A] px-3 py-2.5 font-mono text-[10.5px] leading-relaxed text-[#CBD5E1]">
              <span className="mr-1.5 text-[#2DD4BF]">$</span>
              <span className="break-words">{item.code}</span>
            </div>
          </SpotlightCard>
        ))}
      </div>
    </section>
  );
}
