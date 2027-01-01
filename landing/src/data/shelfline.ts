export interface SpeedTier {
  setup: string;
  detail: string;
  range: string;
  maxMb: number;
  highlight?: boolean;
}

export const SPEED_TIERS: SpeedTier[] = [
  {
    setup: 'Basic setup',
    detail: 'HDD storage or overly aggressive concurrency',
    range: '0.5–2 MB/s',
    maxMb: 2,
  },
  {
    setup: 'Tuned sequential',
    detail: 'Sequential queue + cryptg acceleration enabled',
    range: '2–4 MB/s',
    maxMb: 4,
  },
  {
    setup: 'Multipart + SSD',
    detail: '8 MB parallel parts + SSD + Defender exclusions',
    range: '4–10 MB/s',
    maxMb: 10,
  },
  {
    setup: 'Best case',
    detail: 'Strong CDN route, Ethernet / 5 GHz Wi-Fi, SSD',
    range: '10–15 MB/s',
    maxMb: 15,
    highlight: true,
  },
];

export const STUDY_FORMATS = [
  { ext: 'MP4', group: 'Video' },
  { ext: 'MKV', group: 'Video' },
  { ext: 'PDF', group: 'Notes' },
  { ext: 'DOCX', group: 'Docs' },
  { ext: 'PPTX', group: 'Slides' },
  { ext: 'XLSX', group: 'Sheets' },
  { ext: 'ZIP', group: 'Archive' },
  { ext: 'RAR', group: 'Archive' },
  { ext: '7z', group: 'Archive' },
  { ext: 'TAR.GZ', group: 'Archive' },
  { ext: 'MP3', group: 'Audio' },
  { ext: 'PNG', group: 'Images' },
  { ext: 'CSV', group: 'Data' },
  { ext: 'TXT', group: 'Notes' },
];

export interface FeedComparisonItem {
  id: string;
  raw: string;
  ordered: string;
  type: 'video' | 'pdf' | 'zip' | 'slide';
  size: string;
}

export const COMPARISON_ITEMS: FeedComparisonItem[] = [
  {
    id: '1',
    raw: 'IMG_9482_final(2).mp4',
    ordered: '0000000001 - intro_and_syllabus.mp4',
    type: 'video',
    size: '412 MB',
  },
  {
    id: '2',
    raw: 'document (14) 🔥notes.pdf',
    ordered: '0000000002 - week_01_notes.pdf',
    type: 'pdf',
    size: '18 MB',
  },
  {
    id: '3',
    raw: 'Lec2_partA_NEW_v3.mp4',
    ordered: '0000000003 - linear_algebra_basis.mp4',
    type: 'video',
    size: '684 MB',
  },
  {
    id: '4',
    raw: 'problem_set_archive.zip',
    ordered: '0000000004 - week_01_assignments.zip',
    type: 'zip',
    size: '94 MB',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Paste a channel link',
    description:
      'Drop in any public channel link, username, or private invite you already have access to. Queue multiple channels back-to-back.',
    code: 'shelfline add t.me/your_study_channel',
  },
  {
    step: '02',
    title: 'Auto-number, split & verify',
    description:
      'Large lectures split into parallel parts via multipart transfer while every filename is numbered chronologically and normalized for Windows.',
    code: '0000000012 - eigen.mp4  [4/4 · 11.8 MB/s]',
  },
  {
    step: '03',
    title: 'Resume anytime, study offline',
    description:
      'Progress flushes safely to manifest.json. Close your laptop, come back tomorrow, and continue straight in VLC or any PDF reader.',
    code: 'manifest.json · 48/48 synced · 0 skipped',
  },
];

export const ROADMAP_PHASES = [
  {
    version: 'v0.1',
    status: 'Available now',
    active: false,
    title: 'Open Python CLI Engine',
    items: [
      'Multipart segmented downloads + cryptg speed boost',
      'Chronological numbering & Windows ASCII-safe paths',
      'manifest.json resume & automatic FloodWait backoff',
      'Live Rich multi-line terminal dashboard',
    ],
  },
  {
    version: 'v0.5',
    status: 'Now · Windows',
    active: true,
    title: 'Windows 10/11 Desktop App',
    items: [
      'Free, open-source Windows installer (no Python setup)',
      'Drag-and-drop channel queue & visual speed tuner',
      'Built-in SSD & Windows Defender setup checklist',
      'Safe pause/resume tray icon for overnight backups',
    ],
  },
  {
    version: 'v1.0',
    status: 'Soon · All OS',
    active: false,
    title: 'Cross-Platform Study Shelf',
    items: [
      'macOS (Apple Silicon & Intel) and Linux builds',
      'Android & iOS companion offline shelf apps',
      'Searchable course shelf with lecture progress',
      'Zero paywalls, zero cloud lock-in — files stay local',
    ],
  },
];

export const CLI_SNIPPET = 'python tg_downloader.py https://t.me/your_channel_username';

export const FLOODWAIT_EVENTS = [
  { time: '20:41:08', tag: 'RATE', msg: 'Server asked to pause 14s on chunk 3 — holding queue cleanly' },
  { time: '20:41:22', tag: 'RESUME', msg: 'Reconnected session · continuing 0000000014 - graphs.mp4' },
  { time: '20:41:25', tag: 'OK', msg: 'Integrity verified · 4/4 parts merged · 9.6 MB/s' },
];

/**
 * Platform downloads configuration.
 * Drop your live GitHub Release / installer URL into `windows.url` when ready.
 * Leave `url` empty to display the honest setup-placeholder modal instead of a dead link.
 */
export interface PlatformDownload {
  id: 'windows' | 'mac' | 'linux' | 'android' | 'ios';
  label: string;
  subtitle: string;
  available: boolean;
  badge: string;
  fileName?: string;
  url: string;
}

export const PLATFORM_DOWNLOADS: PlatformDownload[] = [
  {
    id: 'windows',
    label: 'Windows',
    subtitle: 'Windows 10 / 11 · x64 Setup (.exe)',
    available: true,
    badge: 'Setup',
    fileName: 'Shelfline-Setup-x64.exe',
    url: '',
  },
  {
    id: 'mac',
    label: 'macOS',
    subtitle: 'Apple Silicon & Intel',
    available: false,
    badge: 'Soon',
    url: '',
  },
  {
    id: 'linux',
    label: 'Linux',
    subtitle: 'AppImage · .deb',
    available: false,
    badge: 'Soon',
    url: '',
  },
  {
    id: 'android',
    label: 'Android',
    subtitle: 'APK · Mobile shelf',
    available: false,
    badge: 'Soon',
    url: '',
  },
  {
    id: 'ios',
    label: 'iOS',
    subtitle: 'iPhone & iPad',
    available: false,
    badge: 'Soon',
    url: '',
  },
];

/**
 * Real GitHub repository metadata & fallback stats (live count fetched via GitHub API).
 */
export const GITHUB_REPO = {
  owner: 'codehashira23',
  name: 'tg-downloader-telethon',
  fullName: 'codehashira23/tg-downloader-telethon',
  url: 'https://github.com/codehashira23/tg-downloader-telethon',
  stargazersFallback: 7,
  forksFallback: 1,
};

/**
 * Direct UPI donation config (zero fees, no GST required).
 */
export const UPI_CONFIG = {
  upiId: '6260620260@axl',
  payeeName: 'Divyansh Jaiswal',
  note: 'Support Shelfline',
  qrImage: '/media/upi-qr.png',
};

export const DONATION_AMOUNTS_INR = [50, 100, 200] as const;

export function buildUpiUri(amount?: number): string {
  const parts = [
    `pa=${encodeURIComponent(UPI_CONFIG.upiId.trim())}`,
    `pn=${encodeURIComponent(UPI_CONFIG.payeeName.trim() || 'Shelfline')}`,
    'cu=INR',
    `tn=${encodeURIComponent(UPI_CONFIG.note)}`,
  ];
  if (amount && amount > 0) {
    parts.push(`am=${Math.round(amount)}`);
  }
  return `upi://pay?${parts.join('&')}`;
}
