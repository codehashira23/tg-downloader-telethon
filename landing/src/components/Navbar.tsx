import { useEffect, useState } from 'react';
import { Github, Heart, Star } from 'lucide-react';
import { ShelflineLogo } from './ShelflineLogo';
import { DownloadMenu } from './DownloadMenu';
import { GITHUB_REPO, type PlatformDownload } from '../data/shelfline';
import type { GitHubRepoStats } from '../lib/github';

interface NavbarProps {
  onSelectWindows: (platform: PlatformDownload) => void;
  onOpenDonate: () => void;
  repoStats: GitHubRepoStats;
}

const NAV_LINKS = [
  { href: '#showcase', label: 'Showcase' },
  { href: '#features', label: 'Features' },
  { href: '#speed', label: 'Speed' },
  { href: '#roadmap', label: 'Roadmap' },
  { href: '#support', label: 'Support' },
];

export function Navbar({ onSelectWindows, onOpenDonate, repoStats }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      setScrolled(y > 24);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, y / max)));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <header
      className={`fixed top-0 right-0 left-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'border-b border-white/[0.08] bg-[#07080A]/82 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <a
          href="#top"
          className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2]"
        >
          <ShelflineLogo size={26} />
        </a>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[13.5px] font-medium text-[#9CA3AF] transition-colors duration-150 hover:text-[#F4F5F7]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={GITHUB_REPO.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Star ${GITHUB_REPO.fullName} on GitHub (${repoStats.stars} stars)`}
            className="btn-ghost group inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono text-[12px] text-[#D1D5DB] hover:border-amber-400/40 hover:bg-amber-400/[0.08] hover:text-white"
          >
            <Github className="h-3.5 w-3.5" />
            <Star className="hidden h-3 w-3 text-amber-400 transition-transform duration-150 group-hover:scale-110 group-hover:fill-amber-400 sm:inline" />
            <span className="hidden tabular-nums sm:inline">{repoStats.stars}</span>
          </a>
          <button
            type="button"
            onClick={onOpenDonate}
            aria-label="Support and donate to Shelfline"
            className="btn-ghost inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12.5px] font-medium text-[#D1D5DB] hover:border-rose-400/35 hover:bg-rose-400/[0.08] hover:text-white sm:px-3"
          >
            <Heart className="h-3.5 w-3.5 text-rose-300" />
            <span className="hidden sm:inline">Donate</span>
          </button>
          <DownloadMenu
            label="Download"
            size="sm"
            align="right"
            onSelectWindows={onSelectWindows}
          />
        </div>
      </div>

      {/* Ultra-thin GPU scroll progress hairline */}
      <div
        className="pointer-events-none absolute right-0 bottom-[-1px] left-0 h-[1.5px] origin-left bg-gradient-to-r from-[#5E6AD2] via-[#8A94F0] to-[#2DD4BF] transition-opacity duration-200"
        style={{
          transform: `scaleX(${progress})`,
          opacity: scrolled ? 0.9 : 0,
        }}
        aria-hidden="true"
      />
    </header>
  );
}
