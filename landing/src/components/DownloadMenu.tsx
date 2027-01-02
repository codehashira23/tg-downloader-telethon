import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Monitor,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { PLATFORM_DOWNLOADS, type PlatformDownload } from '../data/shelfline';
import { captureDownload } from '../lib/analytics';

function PlatformIcon({ id, active }: { id: PlatformDownload['id']; active: boolean }) {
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

interface DownloadMenuProps {
  label?: string;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  onSelectWindows: (platform: PlatformDownload) => void;
}

export function DownloadMenu({
  label = 'Download',
  size = 'sm',
  align = 'right',
  onSelectWindows,
}: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleChoose = (platform: PlatformDownload) => {
    captureDownload(platform.id);
    if (!platform.available) return;
    setOpen(false);
    if (platform.url) {
      window.open(platform.url, '_blank', 'noopener,noreferrer');
    } else {
      onSelectWindows(platform);
    }
  };

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`btn-primary inline-flex cursor-pointer items-center gap-2 rounded-full font-medium text-white ${
          size === 'sm' ? 'px-3.5 py-1.5 text-[13px]' : 'px-5 py-2.5 text-[14px] sm:px-6 sm:py-3'
        }`}
      >
        <Download className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        <span>{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 opacity-80 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Download Shelfline by operating system"
          className={`absolute z-50 mt-2 w-80 rounded-2xl border border-white/[0.12] bg-[#0D1017]/95 p-1.5 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85)] backdrop-blur-xl ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <p className="px-3 pt-2 pb-1.5 font-mono text-[10px] tracking-[0.16em] text-[#6B7280] uppercase">
            Choose your platform
          </p>

          <div className="space-y-0.5">
            {PLATFORM_DOWNLOADS.map((platform) => (
              <button
                key={platform.id}
                type="button"
                role="menuitem"
                disabled={!platform.available}
                onClick={() => handleChoose(platform)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  platform.available
                    ? 'cursor-pointer bg-white/[0.04] text-[#F4F5F7] hover:bg-[#5E6AD2]/20 hover:ring-1 hover:ring-[#5E6AD2]/40'
                    : 'cursor-not-allowed text-[#6B7280] opacity-75'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <PlatformIcon id={platform.id} active={platform.available} />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-medium leading-tight">
                      {platform.label}
                    </span>
                    <span className="block truncate text-[11px] text-[#6B7280]">
                      {platform.subtitle}
                    </span>
                  </span>
                </span>

                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9.5px] tracking-wider uppercase ${
                    platform.available
                      ? 'border border-[#2DD4BF]/35 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                      : 'border border-white/[0.08] bg-white/[0.03] text-[#6B7280]'
                  }`}
                >
                  {platform.badge}
                </span>
              </button>
            ))}
          </div>

          <p className="mt-1 border-t border-white/[0.06] px-3 pt-2 pb-1.5 font-mono text-[10px] whitespace-nowrap text-[#6B7280]">
            Free &amp; open source · More OS soon
          </p>
        </div>
      )}
    </div>
  );
}
