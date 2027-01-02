# Shelfline (`tg-downloader-telethon`)

[![Website](https://img.shields.io/badge/Website-shelfline--two.vercel.app-5E6AD2?style=flat-square&logo=vercel&logoColor=white)](https://shelfline-two.vercel.app/)
[![GitHub Stars](https://img.shields.io/github/stars/codehashira23/tg-downloader-telethon?style=flat-square&color=FBBF24)](https://github.com/codehashira23/tg-downloader-telethon/stargazers)
[![Latest Release](https://img.shields.io/github/v/release/codehashira23/tg-downloader-telethon?style=flat-square&color=2DD4BF&include_prereleases)](https://github.com/codehashira23/tg-downloader-telethon/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D4?style=flat-square&logo=windows&logoColor=white)](https://github.com/codehashira23/tg-downloader-telethon/releases/latest)

**Free, open-source offline study archiver for Windows 10/11** — built for students and self-learners who want to save, chronologically number, and resume lectures, PDFs, slides, and notes they have the right to keep.

🌐 **Live Website:** [shelfline-two.vercel.app](https://shelfline-two.vercel.app/)

> If Shelfline saves you hours of scrolling before exams, please give this repo a **Star** — it costs ₹0 and helps other students find it!

![Shelfline live terminal demo](ASSETS/ScreenRecording2026-05-28204134-ezgif.com-video-to-gif-converter.gif)

---

## Downloads

| Platform | Status | Download |
|---|---|---|
| **Windows 10 / 11 (x64)** | Setup installer (`.exe`) | [GitHub Releases](https://github.com/codehashira23/tg-downloader-telethon/releases/latest) |
| **macOS** (Apple Silicon & Intel) | Soon | — |
| **Linux** (AppImage / `.deb`) | Soon | — |
| **Android & iOS** | Soon | — |

> **SmartScreen note:** Unsigned open-source builds may show *"Windows protected your PC"* on first launch. Click **More info → Run anyway**, and verify integrity using the `SHA256SUMS.txt` attached to each release (`Get-FileHash Shelfline-Setup-x64.exe -Algorithm SHA256`).

---

## Features

- **Chronological auto-numbering:** `0000000001 - intro_and_syllabus.mp4`
- **Windows & VLC-safe filenames:** ASCII-safe, illegal-character sanitized, length-capped paths
- **Multipart speed engine:** Parallel 8 MB segments + `cryptg` acceleration (**up to 10–15 MB/s** best case on SSD; typical speeds vary with ISP/CDN/AV)
- **Crash-safe resume:** Flushes completed items to `manifest.json` so re-running skips finished lectures automatically
- **FloodWait & retry recovery:** Waits out rate limits cleanly and retries failed chunks
- **Study formats:** Video (`MP4`, `MKV`), `PDF`, Office docs (`DOCX`, `PPTX`, `XLSX`), archives (`ZIP`, `RAR`, `7z`, `TAR.GZ`), audio, images, `CSV`, `TXT` *(skips stickers and link-only previews)*
- **Encrypted desktop credentials:** Uses **Windows Credential Manager (DPAPI)** via `keyring` + encrypted Telethon `StringSession` — no plaintext `.env` or exposed `.session` file for installed app users
- **In-app updater:** Check for updates, verify SHA-256, and install new Windows releases right from **Settings → About & Source → Check for Updates**

---

## Repository Layout

```text
tg-downloader-telethon/
├── tg_downloader.py                  # Core Telethon CLI & reusable download engine
├── requirements.txt                  # Python CLI dependencies
├── .env.example                      # Documented environment template
├── desktop/                          # Windows 10/11 desktop app (PyWebView + Edge WebView2)
│   ├── app.py                        # Desktop entry point
│   ├── backend/
│   │   ├── secure_store.py           # Windows Credential Manager (DPAPI) + StringSession
│   │   ├── updater.py                # GitHub Releases updater + SHA-256 verifier
│   │   ├── config_store.py           # Config store, presets & path resolution
│   │   ├── engine.py                 # Async download runner & login flow
│   │   ├── library.py                # Offline shelf scanner & manifest reader
│   │   └── api.py                    # JS <-> Python bridge
│   ├── ui/                           # Obsidian studio UI (HTML/CSS/JS)
│   ├── Shelfline.spec                # PyInstaller spec
│   ├── installer.iss                 # Inno Setup 6 per-user Windows installer
│   └── build.ps1                     # Local Windows build helper
├── landing/                          # Shelfline landing page (React + Vite + Three.js + GSAP + Lottie)
├── video/                            # Remotion product film generator (1080p, 22s)
└── .github/workflows/
    └── release-windows.yml           # Auto-builds Shelfline-Setup-x64.exe & publishes Release on v* tags
```

---

## Quick Start (Python CLI)

**Requirements:** Windows 10/11 (or Linux/macOS), Python 3.11+ (3.12 recommended), and your own API credentials from [my.telegram.org/apps](https://my.telegram.org/apps).

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Fill in TG_API_ID and TG_API_HASH in .env
```

### Usage

```powershell
# Public channel by username or link
python tg_downloader.py https://t.me/your_channel_username

# Multiple channels sequentially
python tg_downloader.py https://t.me/channel_one https://t.me/channel_two

# Private invite link
python tg_downloader.py https://t.me/+YourInviteHash

# Download a specific message ID range
python tg_downloader.py @examplechannel --from-id 1000 --to-id 2000
```

Files are saved under `downloads/<Channel Name>/` alongside `manifest.json`.

---

## Security Model

- **No Shelfline servers; opt-in anonymous analytics only:** Credentials go strictly from your computer to Telegram's servers. Analytics is **off by default**; if you opt in in Settings, only anonymous usage events (app opened, download counts, version, OS) are sent to PostHog — never channel names, file names, phone numbers, or credentials.
- **Per-user OS encryption:** The installed Windows app stores `TG_API_ID`, `TG_API_HASH`, and your Telethon `StringSession` inside **Windows Credential Manager (DPAPI)** — never in plaintext `.env` inside `Program Files`.
- **One-click wipe:** Use **Settings → Account & API → Wipe secrets** to erase all saved credentials and sessions immediately.
- **Safe defaults:** `.env`, `*.session`, `*.session-journal`, `downloads/`, and build outputs are git-ignored.

---

## Building & Publishing Releases

Tagging a version automatically runs GitHub Actions (`.github/workflows/release-windows.yml`) on `windows-latest`, builds `Shelfline.exe` with PyInstaller, packages `Shelfline-Setup-x64.exe` with Inno Setup, generates `SHA256SUMS.txt`, and publishes a GitHub Release:

```powershell
git tag -a v0.5.0 -m "Shelfline v0.5.0 — Windows 10/11 Setup"
git push origin v0.5.0
```

For local desktop development:

```powershell
pip install -r desktop/requirements-desktop.txt
python desktop/app.py
```

---

## Support the Project

Shelfline is free and open source — no subscriptions or paywalls. If it helped you study offline:
- **Star this repository** on GitHub so more students discover it.
- **Optional UPI tip (zero fee):** `6260620260@axl` (Divyansh Jaiswal)

---

## License

MIT — see [LICENSE](LICENSE). Contributions welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Responsible Use

Shelfline is an independent tool intended for personal offline backups of study content you already have the right to access and keep. It is not affiliated with or endorsed by any messaging platform. Always comply with channel rules, platform terms, and local copyright laws.
