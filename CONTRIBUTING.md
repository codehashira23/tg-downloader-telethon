# Contributing to Shelfline

Thanks for helping students archive study material offline.

## Setup
- Python 3.11+; `pip install -r requirements.txt` for CLI, `pip install -r desktop/requirements-desktop.txt` for desktop.
- Landing: `cd landing && pnpm install && pnpm dev`.
- Never commit `.env`, `*.session`, credentials, downloads, or personal data.

## Before a PR
- Run `python -m pytest tests -q` and `python -m compileall desktop/backend tg_downloader.py`.
- Keep changes small, explain user impact, add tests for pure logic.
- Privacy is a feature: analytics must stay opt-in (default off) and must never include channel names, file names, phone numbers, or credentials.
- Updater changes must keep SHA-256 verification mandatory.

## Issues
Include OS, Shelfline version, steps to reproduce, and logs with secrets removed.
