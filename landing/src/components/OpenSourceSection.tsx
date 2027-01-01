import { ArrowUpRight, Code2, Coffee, GitFork, Github, Heart, ShieldCheck, Star } from 'lucide-react';
import { useState } from 'react';
import { SpotlightCard } from './SpotlightCard';
import { DONATION_AMOUNTS_INR, GITHUB_REPO } from '../data/shelfline';
import type { GitHubRepoStats } from '../lib/github';

interface OpenSourceSectionProps {
  onOpenDonate: (amount: number) => void;
  repoStats: GitHubRepoStats;
}

export function OpenSourceSection({ onOpenDonate, repoStats }: OpenSourceSectionProps) {
  const [selectedAmount, setSelectedAmount] = useState<number>(100);

  return (
    <section id="support" className="relative mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
      <div className="hairline-x mb-16" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Free & Open Source + GitHub Star hype */}
        <SpotlightCard className="reveal-up flex flex-col justify-between p-7 sm:p-8 lg:col-span-7">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] tracking-[0.18em] text-[#2DD4BF] uppercase">
                Open Source
              </p>

              {/* Live repo pill */}
              <a
                href={GITHUB_REPO.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#07080A] px-3 py-1 font-mono text-[11px] text-[#CBD5E1] transition hover:border-amber-400/40 hover:text-white"
              >
                <Github className="h-3.5 w-3.5" />
                <span className="truncate">{GITHUB_REPO.fullName}</span>
                <span className="h-3 w-px bg-white/10" />
                <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {repoStats.stars}
                </span>
                <span className="hidden items-center gap-1 text-[#9CA3AF] tabular-nums sm:inline-flex">
                  <GitFork className="h-3 w-3" />
                  {repoStats.forks}
                </span>
              </a>
            </div>

            <h2 className="text-balance text-2xl font-medium tracking-[-0.03em] text-[#F4F5F7] sm:text-3xl">
              Free for every student. Help it blow up with a star.
            </h2>
            <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-[#9CA3AF]">
              Shelfline is open source with no paywalls, no ads, and no cloud lock-in. If this
              saves you hours of scrolling before exams, drop a star on GitHub — it costs ₹0 and
              helps more students find it.
            </p>

            {/* Primary Star CTA */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={GITHUB_REPO.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2.5 rounded-xl border border-amber-400/40 bg-gradient-to-b from-amber-400/[0.16] to-amber-500/[0.08] px-5 py-2.5 text-[14px] font-medium text-amber-100 shadow-[0_10px_28px_-14px_rgba(251,191,36,0.55)] transition hover:border-amber-300/70 hover:from-amber-400/[0.24] hover:text-white"
              >
                <Star className="h-4 w-4 fill-amber-400 text-amber-400 transition-transform duration-200 group-hover:scale-115 group-hover:rotate-12" />
                <span>Star on GitHub</span>
                <span className="rounded-md bg-black/35 px-2 py-0.5 font-mono text-[11.5px] text-amber-300 tabular-nums">
                  ★ {repoStats.stars}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
              </a>
              <span className="font-mono text-[11px] text-[#6B7280]">
                1 click · Public repo · Free forever
              </span>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[
              { icon: Code2, title: 'Open source', sub: 'Inspect & self-build' },
              { icon: ShieldCheck, title: 'No paywalls', sub: 'Every feature free' },
              { icon: Coffee, title: 'Local-first', sub: 'Zero cloud lock-in' },
            ].map(({ icon: Icon, title, sub }) => (
              <div
                key={title}
                className="rounded-xl border border-white/[0.07] bg-[#07080A] px-3.5 py-3"
              >
                <Icon className="h-4 w-4 text-[#7C87EA]" />
                <p className="mt-2 text-[13px] font-medium text-[#F4F5F7]">{title}</p>
                <p className="text-[11.5px] text-[#6B7280]">{sub}</p>
              </div>
            ))}
          </div>
        </SpotlightCard>

        {/* Right: Optional UPI Donate card */}
        <SpotlightCard className="reveal-up flex flex-col justify-between border-rose-400/20 p-7 sm:p-8 lg:col-span-5">
          <div>
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-400/25 bg-rose-400/10 text-rose-300">
              <Heart className="h-4 w-4 fill-rose-400/50" />
            </div>
            <h3 className="text-[20px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
              Support via UPI
            </h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#9CA3AF]">
              If Shelfline saves you hours of scrolling before exams, an optional zero-fee UPI tip
              helps keep development going.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {DONATION_AMOUNTS_INR.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSelectedAmount(amt)}
                  className={`cursor-pointer rounded-xl border py-2 font-mono text-[13px] font-medium transition ${
                    selectedAmount === amt
                      ? 'border-[#2DD4BF]/60 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                      : 'border-white/[0.09] bg-[#07080A] text-[#9CA3AF] hover:border-white/[0.2] hover:text-white'
                  }`}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => onOpenDonate(selectedAmount)}
              className="btn-ghost flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-rose-400/25 bg-rose-400/[0.08] px-5 py-3 text-[14px] font-medium text-[#F4F5F7] hover:border-rose-400/45 hover:bg-rose-400/[0.14]"
            >
              <Heart className="h-4 w-4 fill-rose-400/60 text-rose-300" />
              <span>Donate ₹{selectedAmount} via UPI</span>
            </button>
            <p className="mt-2.5 text-center font-mono text-[10.5px] text-[#6B7280]">
              GPay · PhonePe · Paytm · BHIM · Zero fee
            </p>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
