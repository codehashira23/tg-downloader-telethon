import { useEffect, useRef } from 'react';
import { ArrowUpRight, Github, Monitor, Star, Terminal, X } from 'lucide-react';
import { CLI_SNIPPET, GITHUB_REPO, type PlatformDownload } from '../data/shelfline';
import { LottieBadge } from './LottieBadge';
import { manifestCheckLottie } from '../lottie/animations';

interface WindowsDownloadModalProps {
  platform: PlatformDownload | null;
  onClose: () => void;
}

export function WindowsDownloadModal({ platform, onClose }: WindowsDownloadModalProps) {
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!platform) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocusRef.current?.focus?.();
    };
  }, [platform, onClose]);

  if (!platform) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-white/[0.12] bg-[#0F1218] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close download dialog"
          className="absolute top-4 right-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] text-[#9CA3AF] transition hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <LottieBadge animationData={manifestCheckLottie} className="h-11 w-11 shrink-0" />
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-2.5 py-0.5 font-mono text-[10px] text-[#2DD4BF]">
              <Monitor className="h-3 w-3" />
              WINDOWS 10 / 11 · SETUP
            </span>
            <h3
              id="download-modal-title"
              className="mt-1 text-xl font-medium tracking-[-0.02em] text-[#F4F5F7]"
            >
              {platform.fileName ?? 'Shelfline Windows Setup'}
            </h3>
          </div>
        </div>

        <p className="mt-4 text-[14px] leading-relaxed text-[#9CA3AF]">
          Your first release (<code className="font-mono text-[12px] text-[#D1D5DB]">v0.5.0</code>)
          will publish <code className="font-mono text-[12px] text-[#D1D5DB]">Shelfline-Setup-x64.exe</code>{' '}
          with SHA-256 verification and encrypted Windows Credential Manager storage.
        </p>

        <a
          href={`${GITHUB_REPO.url}/releases`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-medium text-white"
        >
          <Github className="h-4 w-4" />
          <span>Open GitHub Releases</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>

        <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#07080A] p-3.5">
          <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-[#6B7280] uppercase">
            <Terminal className="h-3 w-3 text-[#2DD4BF]" />
            Or run the Python CLI right now
          </p>
          <code className="block break-words font-mono text-[11px] text-[#CBD5E1]">
            {CLI_SNIPPET}
          </code>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <a
            href={GITHUB_REPO.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#CBD5E1] transition hover:text-amber-300"
          >
            <Github className="h-3.5 w-3.5" />
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            <span>Star {GITHUB_REPO.name}</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost cursor-pointer rounded-xl px-4 py-2 text-[13px] font-medium text-[#F4F5F7]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
