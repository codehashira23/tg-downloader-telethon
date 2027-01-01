import { useEffect, useState } from 'react';
import { GITHUB_REPO } from '../data/shelfline';

export interface GitHubRepoStats {
  stars: number;
  forks: number;
  live: boolean;
}

const CACHE_KEY = 'shelfline_gh_stats_v1';
const CACHE_TTL_MS = 10 * 60 * 1000;

interface CachedStats {
  stars: number;
  forks: number;
  ts: number;
}

function readCache(): CachedStats | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedStats;
    if (
      typeof parsed.stars === 'number' &&
      typeof parsed.forks === 'number' &&
      typeof parsed.ts === 'number' &&
      Date.now() - parsed.ts < CACHE_TTL_MS
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function useGitHubRepoStats(): GitHubRepoStats {
  const [stats, setStats] = useState<GitHubRepoStats>(() => {
    if (typeof window !== 'undefined') {
      const cached = readCache();
      if (cached) return { stars: cached.stars, forks: cached.forks, live: true };
    }
    return {
      stars: GITHUB_REPO.stargazersFallback,
      forks: GITHUB_REPO.forksFallback,
      live: false,
    };
  });

  useEffect(() => {
    if (readCache()) return;

    const controller = new AbortController();
    fetch(`https://api.github.com/repos/${GITHUB_REPO.fullName}`, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || typeof data.stargazers_count !== 'number') return;
        const next: CachedStats = {
          stars: data.stargazers_count,
          forks: typeof data.forks_count === 'number' ? data.forks_count : GITHUB_REPO.forksFallback,
          ts: Date.now(),
        };
        try {
          window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        setStats({ stars: next.stars, forks: next.forks, live: true });
      })
      .catch(() => {
        // Keep fallback stats silently if offline or rate-limited
      });

    return () => controller.abort();
  }, []);

  return stats;
}
