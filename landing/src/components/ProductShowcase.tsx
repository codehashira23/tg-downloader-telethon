import { useEffect, useRef, useState } from 'react';
import { Activity, Film, Gauge, Layers, Pause, Play, Terminal, Volume2, VolumeX } from 'lucide-react';
import { usePrefersReducedMotion } from '../lib/motion';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function ProductShowcase() {
  const reduced = usePrefersReducedMotion();
  const [tab, setTab] = useState<'film' | 'cli'>('film');
  const [playing, setPlaying] = useState(!reduced);
  const [muted, setMuted] = useState(true);
  const [videoMissing, setVideoMissing] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(22);
  const videoRef = useRef<HTMLVideoElement>(null);
  const wasPlayingBeforeTabRef = useRef(!reduced);
  const filmTabRef = useRef<HTMLButtonElement>(null);
  const cliTabRef = useRef<HTMLButtonElement>(null);
  const draggingRef = useRef(false);

  const activeTab = videoMissing ? 'cli' : tab;

  // Respect dynamic prefers-reduced-motion changes
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (reduced) {
      v.pause();
      setPlaying(false);
    }
  }, [reduced]);

  // Pause video smoothly while viewing the CLI tab, and restore playback intent when returning
  useEffect(() => {
    const v = videoRef.current;
    if (!v || videoMissing) return;
    if (activeTab === 'cli') {
      wasPlayingBeforeTabRef.current = !v.paused;
      v.pause();
    } else if (wasPlayingBeforeTabRef.current && !reduced) {
      v.play().catch(() => setPlaying(false));
    }
  }, [activeTab, videoMissing, reduced]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play()
        .then(() => {
          setPlaying(true);
          wasPlayingBeforeTabRef.current = true;
        })
        .catch(() => {
          setPlaying(false);
          wasPlayingBeforeTabRef.current = false;
        });
    } else {
      v.pause();
      setPlaying(false);
      wasPlayingBeforeTabRef.current = false;
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const seekToClientX = (el: HTMLElement, clientX: number) => {
    const v = videoRef.current;
    if (!v || !duration) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const next = ratio * duration;
    v.currentTime = next;
    setCurrentTime(next);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent) => {
    if (videoMissing) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = activeTab === 'film' ? 'cli' : 'film';
      setTab(next);
      (next === 'film' ? filmTabRef.current : cliTabRef.current)?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setTab('film');
      filmTabRef.current?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setTab('cli');
      cliTabRef.current?.focus();
    }
  };

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <section id="showcase" className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
      <div className="reveal-up mb-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2.5 font-mono text-[11px] tracking-[0.18em] text-[#2DD4BF] uppercase">
            Product Showcase
          </p>
          <h2 className="text-balance text-3xl font-medium tracking-[-0.03em] text-[#F4F5F7] sm:text-4xl">
            From noisy feed to quiet local shelf.
          </h2>
        </div>

        <div
          className="inline-flex rounded-full border border-white/[0.08] bg-[#0E1015] p-1"
          role="tablist"
          aria-label="Product showcase view"
          onKeyDown={handleTabKeyDown}
        >
          <button
            ref={filmTabRef}
            id="tab-film"
            type="button"
            role="tab"
            aria-selected={activeTab === 'film'}
            aria-controls="panel-film"
            tabIndex={activeTab === 'film' ? 0 : -1}
            onClick={() => !videoMissing && setTab('film')}
            disabled={videoMissing}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${
              activeTab === 'film'
                ? 'bg-[#1B1F2A] text-[#F4F5F7] shadow-sm'
                : 'text-[#9CA3AF] hover:text-[#F4F5F7] disabled:cursor-not-allowed disabled:opacity-40'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span>Product Film</span>
          </button>
          <button
            ref={cliTabRef}
            id="tab-cli"
            type="button"
            role="tab"
            aria-selected={activeTab === 'cli'}
            aria-controls="panel-cli"
            tabIndex={activeTab === 'cli' ? 0 : -1}
            onClick={() => setTab('cli')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${
              activeTab === 'cli'
                ? 'bg-[#1B1F2A] text-[#F4F5F7] shadow-sm'
                : 'text-[#9CA3AF] hover:text-[#F4F5F7]'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Real CLI Demo</span>
          </button>
        </div>
      </div>

      {/* Precision floating frame */}
      <div className="reveal-up relative rounded-2xl border border-white/[0.09] bg-[#0B0D12] p-2 shadow-[0_32px_90px_-30px_rgba(94,106,210,0.28)]">
        {/* Ambient top glow hairline */}
        <div
          className="pointer-events-none absolute -top-px right-16 left-16 h-px bg-gradient-to-r from-transparent via-[#5E6AD2]/65 to-transparent"
          aria-hidden="true"
        />

        {/* Window chrome */}
        <div className="mb-2 flex items-center justify-between rounded-t-xl border border-white/[0.06] bg-[#10131A] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </div>
          <span className="truncate px-3 font-mono text-[11px] text-[#9CA3AF]">
            {activeTab === 'film'
              ? `shelfline-promo.mp4 · 1080p · ${formatTime(currentTime)} / ${formatTime(duration)}`
              : 'PowerShell · Live CLI Session'}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {activeTab === 'film' ? (
              <>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? 'Pause product film' : 'Play product film'}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.04] text-[#D1D5DB] transition hover:bg-white/[0.09]"
                >
                  {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute video' : 'Mute video'}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.04] text-[#D1D5DB] transition hover:bg-white/[0.09]"
                >
                  {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded bg-[#2DD4BF]/12 px-2 py-0.5 font-mono text-[10px] text-[#2DD4BF]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2DD4BF]" />
                LIVE CAPTURE
              </span>
            )}
          </div>
        </div>

        {/* Film tabpanel (kept mounted to preserve playback position, buffer & mute state) */}
        <div
          id="panel-film"
          role="tabpanel"
          aria-labelledby="tab-film"
          hidden={activeTab !== 'film'}
          className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/[0.06] bg-[#07080A]"
        >
          <video
            ref={videoRef}
            src="/media/shelfline-promo.mp4"
            poster="/media/shelfline-poster.png"
            autoPlay={!reduced}
            loop
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuration(d);
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onError={() => setVideoMissing(true)}
            className="h-full w-full object-cover"
          />
          {/* Clickable, draggable & keyboard-accessible progress scrub hairline */}
          <div
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              seekToClientX(e.currentTarget, e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              seekToClientX(e.currentTarget, e.clientX);
            }}
            onPointerUp={(e) => {
              if (draggingRef.current) {
                draggingRef.current = false;
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
            role="slider"
            aria-label="Product film playback progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            tabIndex={0}
            onKeyDown={(e) => {
              const v = videoRef.current;
              if (!v) return;
              const step = e.shiftKey ? 5 : 2;
              let next: number | null = null;
              if (e.key === 'ArrowRight') next = Math.min(duration, v.currentTime + step);
              else if (e.key === 'ArrowLeft') next = Math.max(0, v.currentTime - step);
              else if (e.key === 'Home') next = 0;
              else if (e.key === 'End') next = duration;
              if (next !== null) {
                e.preventDefault();
                v.currentTime = next;
                setCurrentTime(next);
              }
            }}
            className="group absolute right-0 bottom-0 left-0 h-4 cursor-pointer touch-none bg-gradient-to-t from-black/55 to-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] focus-visible:ring-inset"
          >
            <div className="absolute right-0 bottom-0 left-0 h-[3px] bg-white/10 transition-all group-hover:h-[4px]">
              <div
                className="h-full bg-gradient-to-r from-[#5E6AD2] to-[#2DD4BF]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Real CLI Demo tabpanel */}
        <div
          id="panel-cli"
          role="tabpanel"
          aria-labelledby="tab-cli"
          hidden={activeTab !== 'cli'}
          className="relative overflow-hidden rounded-xl border border-white/[0.06] bg-[#07080A] p-5 sm:p-10"
        >
          <div
            className="bg-precision-grid pointer-events-none absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_75%_75%_at_50%_50%,#000_30%,transparent_100%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-4xl">
            {/* Sleek nested PowerShell frame sized naturally for the 800x91 capture */}
            <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-[#0A0C10] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]">
              <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#12151D] px-4 py-2 font-mono text-[11px] text-[#9CA3AF]">
                <span className="flex items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>Windows PowerShell · Rich Multi-Line Progress</span>
                </span>
                <span className="hidden text-[#6B7280] sm:inline">Python CLI Engine</span>
              </div>
              <div className="p-3 sm:p-5">
                <img
                  src="/media/cli-demo.gif"
                  alt="Shelfline live terminal download progress showing 4 concurrent files with multipart transfers"
                  className="block h-auto w-full rounded-md"
                />
              </div>
            </div>

            {/* Telemetry breakdown strip to ground the real capture */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0D1016]/90 px-4 py-3">
                <Layers className="h-4 w-4 shrink-0 text-[#7C87EA]" />
                <div>
                  <p className="font-mono text-[12px] font-medium text-[#F4F5F7]">4 concurrent files</p>
                  <p className="text-[11.5px] text-[#6B7280]">Active multipart queue</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0D1016]/90 px-4 py-3">
                <Gauge className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
                <div>
                  <p className="font-mono text-[12px] font-medium text-[#F4F5F7]">~5.6 MB/s combined</p>
                  <p className="text-[11.5px] text-[#6B7280]">Unedited session capture</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0D1016]/90 px-4 py-3">
                <Activity className="h-4 w-4 shrink-0 text-[#8A94F0]" />
                <div>
                  <p className="font-mono text-[12px] font-medium text-[#F4F5F7]">Live ETA + size</p>
                  <p className="text-[11.5px] text-[#6B7280]">Chronological 10-digit prefix</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center font-mono text-[11.5px] text-[#6B7280]">
        {activeTab === 'film'
          ? 'Generated in code with Remotion · Switch to "Real CLI Demo" to see the working Python engine.'
          : 'Unedited terminal capture from the current Python CLI engine running multipart concurrency.'}
      </p>
    </section>
  );
}
