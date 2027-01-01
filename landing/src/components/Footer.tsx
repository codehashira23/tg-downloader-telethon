import { Github, Star } from 'lucide-react';
import { ShelflineLogo } from './ShelflineLogo';
import { GITHUB_REPO } from '../data/shelfline';
import type { GitHubRepoStats } from '../lib/github';

interface FooterProps {
  repoStats: GitHubRepoStats;
}

export function Footer({ repoStats }: FooterProps) {
  return (
    <footer className="border-t border-white/[0.07] bg-[#07080A]">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <ShelflineLogo size={24} />
          <div className="flex flex-wrap items-center gap-6 text-[13px] text-[#9CA3AF]">
            <a href="#showcase" className="transition hover:text-[#F4F5F7]">
              Showcase
            </a>
            <a href="#features" className="transition hover:text-[#F4F5F7]">
              Features
            </a>
            <a href="#speed" className="transition hover:text-[#F4F5F7]">
              Speed
            </a>
            <a href="#roadmap" className="transition hover:text-[#F4F5F7]">
              Roadmap
            </a>
            <a href="#support" className="transition hover:text-[#F4F5F7]">
              Support / Donate
            </a>
            <a
              href={GITHUB_REPO.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#CBD5E1] transition hover:text-amber-300"
            >
              <Github className="h-3.5 w-3.5" />
              <span>{GITHUB_REPO.name}</span>
              <span className="inline-flex items-center gap-0.5 text-amber-300 tabular-nums">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {repoStats.stars}
              </span>
            </a>
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-white/[0.06] bg-[#0B0D12] px-4 py-3 text-[12px] leading-relaxed text-[#6B7280]">
          <strong className="font-medium text-[#9CA3AF]">Responsible archival notice:</strong>{' '}
          Shelfline is an independent tool designed for students and learners to organize personal offline backups of study content they already have the right to access and keep. It is not affiliated with or endorsed by any messaging platform. Always comply with channel rules, terms of service, and local copyright laws.
        </div>

        <p className="mt-6 font-mono text-[11px] text-[#6B7280]">
          © {new Date().getFullYear()} Shelfline · Free &amp; open source for Windows 10/11 offline study.
        </p>
      </div>
    </footer>
  );
}
