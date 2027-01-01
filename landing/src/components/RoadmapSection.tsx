import { CheckCircle2, Download, Monitor, Smartphone, Terminal } from 'lucide-react';
import { SpotlightCard } from './SpotlightCard';
import {
  PLATFORM_DOWNLOADS,
  ROADMAP_PHASES,
  type PlatformDownload,
} from '../data/shelfline';

interface RoadmapSectionProps {
  onSelectWindows: (platform: PlatformDownload) => void;
}

function OsIcon({ id, active }: { id: PlatformDownload['id']; active: boolean }) {
  const cls = `h-4 w-4 shrink-0 ${active ? 'text-[#2DD4BF]' : 'text-[#6B7280]'}`;
  switch (id) {
    case 'windows':
      return <Monitor className={cls} />;
    case 'mac':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden="true">
          <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
        </svg>
      );
    case 'linux':
      return <Terminal className={cls} />;
    case 'android':
    case 'ios':
      return <Smartphone className={cls} />;
  }
}

export function RoadmapSection({ onSelectWindows }: RoadmapSectionProps) {
  const handlePlatformClick = (platform: PlatformDownload) => {
    if (!platform.available) return;
    if (platform.url) {
      window.open(platform.url, '_blank', 'noopener,noreferrer');
    } else {
      onSelectWindows(platform);
    }
  };

  return (
    <section id="roadmap" className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
      <div className="hairline-x mb-20" />

      <div className="reveal-up mb-12 max-w-2xl">
        <p className="mb-2.5 font-mono text-[11px] tracking-[0.18em] text-[#7C87EA] uppercase">
          Roadmap &amp; Downloads
        </p>
        <h2 className="text-balance text-3xl font-medium tracking-[-0.03em] text-[#F4F5F7] sm:text-4xl">
          Windows first. Every platform next.
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[#9CA3AF]">
          Start with the Windows 10/11 setup or the Python CLI engine today. Native macOS, Linux,
          Android, and iOS builds are on the roadmap.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {ROADMAP_PHASES.map((phase) => (
          <SpotlightCard
            key={phase.version}
            className={`reveal-up flex flex-col p-6 ${
              phase.active ? 'border-[#5E6AD2]/45 shadow-[0_20px_50px_-28px_rgba(94,106,210,0.45)]' : ''
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono text-[12px] font-semibold text-[#F4F5F7]">
                {phase.version}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] tracking-wider uppercase ${
                  phase.active
                    ? 'bg-[#5E6AD2] text-white'
                    : 'border border-white/[0.08] bg-white/[0.03] text-[#9CA3AF]'
                }`}
              >
                {phase.status}
              </span>
            </div>

            <h3 className="text-[19px] font-medium tracking-[-0.02em] text-[#F4F5F7]">
              {phase.title}
            </h3>

            <ul className="mt-4 space-y-2.5">
              {phase.items.map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-[13.5px] text-[#9CA3AF]">
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      phase.active ? 'text-[#2DD4BF]' : 'text-[#5E6AD2]/80'
                    }`}
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </SpotlightCard>
        ))}
      </div>

      {/* All-OS Download Panel (replaces waitlist banner) */}
      <div
        id="downloads"
        className="reveal-up relative mt-12 overflow-hidden rounded-3xl border border-white/[0.1] bg-[#0D1017] p-7 sm:p-10"
      >
        <div
          className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-[#5E6AD2]/20 blur-[90px]"
          aria-hidden="true"
        />

        <div className="relative">
          <div className="mb-7 text-center">
            <p className="mb-2 font-mono text-[11px] tracking-[0.18em] text-[#2DD4BF] uppercase">
              Downloads · Free &amp; Open Source
            </p>
            <h3 className="text-balance text-2xl font-medium tracking-[-0.03em] text-[#F4F5F7] sm:text-3xl">
              Get Shelfline for your OS.
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-[14.5px] text-[#9CA3AF]">
              Windows 10/11 setup is ready first. macOS, Linux, Android, and iOS releases are
              marked soon below.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PLATFORM_DOWNLOADS.map((platform) => (
              <button
                key={platform.id}
                type="button"
                disabled={!platform.available}
                onClick={() => handlePlatformClick(platform)}
                className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition ${
                  platform.available
                    ? 'cursor-pointer border-[#5E6AD2]/55 bg-gradient-to-b from-[#5E6AD2]/[0.16] to-[#07080A] text-[#F4F5F7] hover:border-[#7C87EA] hover:shadow-[0_14px_34px_-16px_rgba(94,106,210,0.65)]'
                    : 'cursor-not-allowed border-white/[0.07] bg-[#07080A]/80 text-[#6B7280]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <OsIcon id={platform.id} active={platform.available} />
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] tracking-wider uppercase ${
                      platform.available
                        ? 'border border-[#2DD4BF]/35 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                        : 'border border-white/[0.08] bg-white/[0.03] text-[#6B7280]'
                    }`}
                  >
                    {platform.badge}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="flex items-center gap-1.5 text-[15px] font-medium">
                    <span>{platform.label}</span>
                    {platform.available && <Download className="h-3.5 w-3.5 text-[#2DD4BF]" />}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#6B7280]">{platform.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
