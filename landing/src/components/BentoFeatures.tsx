import { useState } from 'react';
import {
  FileArchive,
  FileText,
  Film,
  Gauge,
  ListOrdered,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SpotlightCard } from './SpotlightCard';
import { LottieBadge } from './LottieBadge';
import { manifestCheckLottie, queuePulseLottie } from '../lottie/animations';
import { COMPARISON_ITEMS, FLOODWAIT_EVENTS, STUDY_FORMATS } from '../data/shelfline';

export function BentoFeatures() {
  const [speedMode, setSpeedMode] = useState<'multipart' | 'sequential'>('multipart');
  const [ordered, setOrdered] = useState(true);
  const [resumeState, setResumeState] = useState<'synced' | 'paused'>('synced');
  const [resumeKey, setResumeKey] = useState(1);

  const toggleResume = () => {
    setResumeState((prev) => {
      const next = prev === 'synced' ? 'paused' : 'synced';
      if (next === 'synced') setResumeKey((k) => k + 1);
      return next;
    });
  };

  return (
    <section id="features" className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
      <div className="reveal-up mb-12 max-w-2xl">
        <p className="mb-2.5 font-mono text-[11px] tracking-[0.18em] text-[#7C87EA] uppercase">
          Engineered for Offline Study
        </p>
        <h2 className="text-balance text-3xl font-medium tracking-[-0.03em] text-[#F4F5F7] sm:text-4xl">
          Every detail built for huge lecture channels.
        </h2>
        <p className="mt-3 text-[15.5px] leading-relaxed text-[#9CA3AF]">
          Scrolling through hundreds of scattered posts wastes study time. Shelfline brings order,
          speed, and crash-safe recovery to Windows.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
        {/* Tile 1: Wide Multipart Speed Engine */}
        <SpotlightCard className="reveal-up flex flex-col justify-between p-6 md:col-span-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-md">
              <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#5E6AD2]/15 text-[#8A94F0]">
                <Gauge className="h-4 w-4" />
              </div>
              <h3 className="text-[19px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
                Multipart speed engine
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#9CA3AF]">
                Large videos download in parallel 8 MB segments with{' '}
                <code className="font-mono text-[12.5px] text-[#D1D5DB]">cryptg</code> acceleration —
                reaching 10–15 MB/s in best-case SSD conditions.
              </p>
            </div>

            <div className="inline-flex rounded-full border border-white/[0.08] bg-[#07080A] p-0.5 font-mono text-[11px]">
              <button
                type="button"
                aria-pressed={speedMode === 'multipart'}
                onClick={() => setSpeedMode('multipart')}
                className={`cursor-pointer rounded-full px-3 py-1 transition ${
                  speedMode === 'multipart'
                    ? 'bg-[#5E6AD2] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Multipart
              </button>
              <button
                type="button"
                aria-pressed={speedMode === 'sequential'}
                onClick={() => setSpeedMode('sequential')}
                className={`cursor-pointer rounded-full px-3 py-1 transition ${
                  speedMode === 'sequential'
                    ? 'bg-white/15 text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Sequential
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-white/[0.06] bg-[#07080A]/90 p-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-[11px] text-[#6B7280] uppercase">
                {speedMode === 'multipart' ? '4 parallel parts · 8 MB chunks' : 'Single-stream fallback'}
              </span>
              <span className="font-mono text-[20px] font-semibold text-[#F4F5F7]">
                {speedMode === 'multipart' ? '12.4' : '2.8'}
                <span className="ml-1 text-[12px] font-normal text-[#2DD4BF]">MB/s</span>
              </span>
            </div>

            <svg
              viewBox="0 0 560 100"
              className="h-24 w-full"
              role="img"
              aria-label="Throughput comparison graph"
            >
              <defs>
                <linearGradient id="speedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={speedMode === 'multipart' ? '#5E6AD2' : '#6B7280'}
                    stopOpacity="0.44"
                  />
                  <stop offset="100%" stopColor="#07080A" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[
                { y: 18, label: '15' },
                { y: 44, label: '10' },
                { y: 70, label: '5' },
              ].map((tick) => (
                <g key={tick.y}>
                  <line
                    x1="28"
                    y1={tick.y}
                    x2="560"
                    y2={tick.y}
                    stroke="rgba(255,255,255,0.055)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x="0"
                    y={tick.y + 3.5}
                    fill="#6B7280"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}
              {speedMode === 'multipart' ? (
                <>
                  <path
                    d="M28,86 C82,78 118,46 176,40 C234,34 274,20 338,24 C402,28 455,14 560,16 L560,96 L28,96 Z"
                    fill="url(#speedFill)"
                    className="transition-all duration-500"
                  />
                  <path
                    d="M28,86 C82,78 118,46 176,40 C234,34 274,20 338,24 C402,28 455,14 560,16"
                    fill="none"
                    stroke="#7C87EA"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                  <circle cx="484" cy="17" r="9" fill="#2DD4BF" fillOpacity="0.18" />
                  <circle cx="484" cy="17" r="4" fill="#2DD4BF" />
                </>
              ) : (
                <>
                  <path
                    d="M28,88 C100,84 162,74 238,76 C318,78 386,70 468,72 C508,74 536,70 560,71 L560,96 L28,96 Z"
                    fill="url(#speedFill)"
                    className="transition-all duration-500"
                  />
                  <path
                    d="M28,88 C100,84 162,74 238,76 C318,78 386,70 468,72 C508,74 536,70 560,71"
                    fill="none"
                    stroke="#9CA3AF"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                  <circle cx="468" cy="72" r="3.5" fill="#9CA3AF" />
                </>
              )}
            </svg>
          </div>
        </SpotlightCard>

        {/* Tile 2: Crash-Safe Resume with fixed Lottie */}
        <SpotlightCard className="reveal-up flex flex-col justify-between p-6 md:col-span-2">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <LottieBadge
                animationData={resumeState === 'synced' ? manifestCheckLottie : queuePulseLottie}
                loop={resumeState === 'paused'}
                playKey={`${resumeState}-${resumeKey}`}
                className="h-10 w-10"
              />
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] ${
                  resumeState === 'synced'
                    ? 'border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]'
                    : 'border-[#5E6AD2]/35 bg-[#5E6AD2]/15 text-[#9BA3F2]'
                }`}
              >
                {resumeState === 'synced' ? 'manifest synced' : 'resuming...'}
              </span>
            </div>
            <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
              Crash-safe resume
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9CA3AF]">
              Completed files flush to{' '}
              <code className="font-mono text-[12px] text-[#D1D5DB]">manifest.json</code> so
              re-running skips finished lectures automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleResume}
            className="btn-ghost mt-5 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3.5 py-2 font-mono text-[12px] text-[#D1D5DB]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${resumeState === 'paused' ? 'animate-spin' : ''}`} />
            <span>{resumeState === 'synced' ? 'Simulate interrupt' : 'Complete resume'}</span>
          </button>
        </SpotlightCard>

        {/* Tile 3: Chronological Auto-Numbering */}
        <SpotlightCard className="reveal-up flex flex-col justify-between p-6 md:col-span-3">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#2DD4BF]/12 text-[#2DD4BF]">
                <ListOrdered className="h-4 w-4" />
              </div>
              <button
                type="button"
                aria-pressed={ordered}
                onClick={() => setOrdered((v) => !v)}
                className="cursor-pointer rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-[#D1D5DB] transition hover:border-white/[0.2] hover:bg-white/[0.08]"
              >
                {ordered ? 'View raw feed' : 'Apply Shelfline'}
              </button>
            </div>
            <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
              Chronological numbering
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9CA3AF]">
              No more guessing which lecture comes next. Every item receives a 10-digit sortable
              prefix and clean caption name.
            </p>
          </div>

          <div className="mt-5 space-y-2">
            {COMPARISON_ITEMS.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 font-mono text-[11.5px] transition-all duration-300 ${
                  ordered
                    ? 'border-[#2DD4BF]/20 bg-[#2DD4BF]/[0.05] text-[#E5E7EB]'
                    : 'border-white/[0.06] bg-[#07080A] text-[#9CA3AF]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  {item.type === 'video' ? (
                    <Film className="h-3.5 w-3.5 shrink-0 text-[#7C87EA]" />
                  ) : item.type === 'zip' ? (
                    <FileArchive className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />
                  )}
                  <span className="truncate">{ordered ? item.ordered : item.raw}</span>
                </span>
                <span className="shrink-0 text-[10.5px] text-[#6B7280]">{item.size}</span>
              </div>
            ))}
          </div>
        </SpotlightCard>

        {/* Tile 4: Windows & VLC Path-Safe Names */}
        <SpotlightCard className="reveal-up flex flex-col justify-between p-6 md:col-span-3">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.05] text-[#F4F5F7]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="font-mono text-[10.5px] tracking-wider text-[#6B7280] uppercase">
                ASCII · Path-capped
              </span>
            </div>
            <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
              Windows &amp; VLC safe paths
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9CA3AF]">
              Long titles and illegal characters break Windows players with &ldquo;unable to open
              MRL&rdquo;. Shelfline sanitizes filenames automatically before saving.
            </p>
          </div>

          <div className="mt-5 space-y-2.5 rounded-xl border border-white/[0.06] bg-[#07080A] p-3.5 font-mono text-[11.5px]">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] tracking-wider text-rose-400/90 uppercase">Before</span>
                <span className="text-[10px] text-rose-400/70">illegal : | ? &amp; emoji</span>
              </div>
              <p className="mt-1 truncate text-[#9CA3AF]">
                Ch.04
                <span className="mx-0.5 rounded bg-rose-500/20 px-0.5 text-rose-300">:</span>
                Thermodynamics{' '}
                <span className="rounded bg-rose-500/20 px-0.5 text-rose-300">⚡</span> Part-2{' '}
                <span className="rounded bg-rose-500/20 px-0.5 text-rose-300">|</span> PYQs
                <span className="rounded bg-rose-500/20 px-0.5 text-rose-300">??</span>.mp4
              </p>
            </div>
            <div className="h-px bg-white/[0.06]" />
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] tracking-wider text-[#2DD4BF] uppercase">After</span>
                <span className="text-[10px] text-[#2DD4BF]/80">VLC ready</span>
              </div>
              <p className="mt-1 truncate text-[#F4F5F7]">
                0000000004 - Ch_04_Thermodynamics_Part-2_PYQs.mp4
              </p>
            </div>
          </div>
        </SpotlightCard>

        {/* Tile 5: FloodWait Auto-Recovery */}
        <SpotlightCard className="reveal-up flex flex-col justify-between p-6 md:col-span-3">
          <div>
            <div className="mb-3 flex items-center gap-2.5">
              <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#5E6AD2]/15 text-[#8A94F0]">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="font-mono text-[11px] text-[#6B7280]">AUTO-BACKOFF</span>
            </div>
            <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
              FloodWait &amp; retry recovery
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9CA3AF]">
              Large channels trigger rate limits. Shelfline waits out pauses gracefully, retries
              failed chunks, and verifies integrity before moving on.
            </p>
          </div>

          <div className="mt-5 space-y-2 rounded-xl border border-white/[0.06] bg-[#07080A] p-3.5 font-mono text-[11px]">
            {FLOODWAIT_EVENTS.map((ev) => (
              <div key={ev.time} className="flex items-start gap-2.5">
                <span className="shrink-0 text-[#6B7280]">{ev.time}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] leading-none font-medium ${
                    ev.tag === 'OK'
                      ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]'
                      : ev.tag === 'RESUME'
                        ? 'bg-[#5E6AD2]/20 text-[#9BA3F2]'
                        : 'bg-amber-400/15 text-amber-300'
                  }`}
                >
                  {ev.tag}
                </span>
                <span className="text-[#CBD5E1]">{ev.msg}</span>
              </div>
            ))}
          </div>
        </SpotlightCard>

        {/* Tile 6: Supported Study Formats */}
        <SpotlightCard className="reveal-up flex flex-col justify-between p-6 md:col-span-3">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-wider text-[#2DD4BF] uppercase">
                {STUDY_FORMATS.length}+ study types
              </span>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
                skips stickers &amp; links
              </span>
            </div>
            <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
              Every format you study with
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9CA3AF]">
              Videos, slides, PDFs, Office documents, and archives are preserved in sequence.
              Stickers and link-only previews are skipped automatically.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {STUDY_FORMATS.map((f) => (
              <span
                key={f.ext}
                title={f.group}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#07080A] px-2.5 py-1.5 font-mono text-[11.5px] text-[#E5E7EB] transition hover:border-[#5E6AD2]/50 hover:text-white"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#5E6AD2]/80" />
                {f.ext}
              </span>
            ))}
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
