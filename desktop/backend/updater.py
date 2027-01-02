"""In-app update checker and verified Windows installer launcher for Shelfline.

Checks GitHub Releases for `codehashira23/tg-downloader-telethon`, compares
semantic versions, downloads `Shelfline-Setup-x64.exe` into %TEMP%, verifies
its SHA-256 digest against `SHA256SUMS.txt` (mandatory; refuses without it), and starts the
installer with `/CLOSEAPPLICATIONS /RESTARTAPPLICATIONS`.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

GITHUB_REPO_FULL = "codehashira23/tg-downloader-telethon"
LATEST_RELEASE_API = f"https://api.github.com/repos/{GITHUB_REPO_FULL}/releases/latest"
RELEASES_PAGE_URL = f"https://github.com/{GITHUB_REPO_FULL}/releases"
SETUP_ASSET_NAME = "Shelfline-Setup-x64.exe"
CHECKSUMS_ASSET_NAME = "SHA256SUMS.txt"


def parse_version(tag: str) -> Tuple[int, ...]:
    """Parse semver tags like 'v0.5.0', '0.5.1-beta' into comparable int tuples."""
    cleaned = str(tag or "").strip().lstrip("vV")
    core = re.split(r"[-+]", cleaned, maxsplit=1)[0]
    nums = []
    for part in core.split("."):
        if part.isdigit():
            nums.append(int(part))
        else:
            break
    return tuple(nums) if nums else (0,)


def is_newer_version(latest_tag: str, current_version: str) -> bool:
    a = parse_version(latest_tag)
    b = parse_version(current_version)
    length = max(len(a), len(b))
    a_pad = a + (0,) * (length - len(a))
    b_pad = b + (0,) * (length - len(b))
    return a_pad > b_pad


def parse_sha256sums(text: str, asset_name: str = SETUP_ASSET_NAME) -> Optional[str]:
    """Extract the expected lowercase SHA-256 hex digest for `asset_name`."""
    target = asset_name.lower()
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        # Format: "<hash>  <filename>" or "<hash> *<filename>"
        match = re.match(r"^([a-fA-F0-9]{64})\s+\*?(.+)$", line)
        if not match:
            continue
        digest, fname = match.group(1).lower(), match.group(2).strip()
        if Path(fname).name.lower() == target:
            return digest
    return None


def _http_get_bytes(url: str, app_version: str, timeout: int = 12) -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": f"Shelfline/{app_version}",
            "Accept": "application/vnd.github+json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def check_for_updates(current_version: str) -> Dict[str, Any]:
    """Query GitHub Releases API and return structured update metadata."""
    try:
        raw = _http_get_bytes(LATEST_RELEASE_API, current_version, timeout=12)
        data = json.loads(raw.decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return {
                "ok": True,
                "update_available": False,
                "current_version": current_version,
                "latest_version": current_version,
                "message": "No GitHub Releases published yet.",
                "release_url": RELEASES_PAGE_URL,
            }
        return {
            "ok": False,
            "error": f"GitHub returned HTTP {exc.code}. Try again later.",
            "release_url": RELEASES_PAGE_URL,
        }
    except Exception as exc:
        return {
            "ok": False,
            "error": f"Could not reach GitHub ({exc.__class__.__name__}).",
            "release_url": RELEASES_PAGE_URL,
        }

    tag = str(data.get("tag_name") or "").strip()
    latest = tag.lstrip("vV") or current_version
    release_url = str(data.get("html_url") or RELEASES_PAGE_URL)
    notes = str(data.get("body") or "").strip()
    assets = data.get("assets") or []

    setup_asset = next(
        (a for a in assets if str(a.get("name", "")).lower() == SETUP_ASSET_NAME.lower()),
        None,
    )
    checksums_asset = next(
        (a for a in assets if str(a.get("name", "")).lower() == CHECKSUMS_ASSET_NAME.lower()),
        None,
    )

    expected_sha256: Optional[str] = None
    if checksums_asset and checksums_asset.get("browser_download_url"):
        try:
            sums_bytes = _http_get_bytes(
                str(checksums_asset["browser_download_url"]),
                current_version,
                timeout=10,
            )
            expected_sha256 = parse_sha256sums(sums_bytes.decode("utf-8", errors="replace"))
        except Exception:
            expected_sha256 = None

    newer = is_newer_version(latest, current_version)
    return {
        "ok": True,
        "update_available": newer,
        "current_version": current_version,
        "latest_version": latest,
        "tag_name": tag or f"v{latest}",
        "release_url": release_url,
        "release_notes": notes[:1200],
        "download_url": str(setup_asset.get("browser_download_url")) if setup_asset else "",
        "asset_name": str(setup_asset.get("name")) if setup_asset else "",
        "asset_size_mb": round(int(setup_asset.get("size", 0)) / (1024 * 1024), 1)
        if setup_asset
        else 0,
        "expected_sha256": expected_sha256 or "",
        "message": (
            f"Shelfline v{latest} is available!"
            if newer
            else f"You're up to date (v{current_version})."
        ),
    }


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest().lower()


def download_and_launch_update(
    download_url: str,
    app_version: str,
    expected_sha256: str = "",
) -> Dict[str, Any]:
    """Download the Windows setup into %TEMP%, verify SHA-256, and launch it."""
    if not download_url.startswith("https://github.com/"):
        return {"ok": False, "error": "Refusing untrusted update URL."}

    temp_dir = Path(tempfile.gettempdir()) / "Shelfline-Update"
    temp_dir.mkdir(parents=True, exist_ok=True)
    target = temp_dir / SETUP_ASSET_NAME

    try:
        req = urllib.request.Request(
            download_url,
            headers={"User-Agent": f"Shelfline/{app_version}"},
        )
        with urllib.request.urlopen(req, timeout=120) as resp, target.open("wb") as out:
            while True:
                chunk = resp.read(256 * 1024)
                if not chunk:
                    break
                out.write(chunk)
    except Exception as exc:
        target.unlink(missing_ok=True)
        return {"ok": False, "error": f"Update download failed: {exc}"}

    if not expected_sha256 or not re.fullmatch(r"[a-fA-F0-9]{64}", expected_sha256.strip()):
        target.unlink(missing_ok=True)
        return {"ok": False, "error": "SHA-256 checksum missing for this release. Refusing to launch unverified installer; please download manually from GitHub Releases."}
    actual_hash = _sha256_file(target)
    if actual_hash != expected_sha256.strip().lower():
        target.unlink(missing_ok=True)
        return {"ok": False, "error": "SHA-256 checksum mismatch! Download aborted for safety. Please check GitHub Releases manually."}
    verified = True

    if os.name == "nt":
        # Inno Setup switches: close running Shelfline cleanly, upgrade in place, relaunch!
        subprocess.Popen(
            [str(target), "/CLOSEAPPLICATIONS", "/RESTARTAPPLICATIONS"],
            creationflags=getattr(subprocess, "DETACHED_PROCESS", 0),
            close_fds=True,
        )
    else:
        return {
            "ok": False,
            "error": f"Downloaded to {target}, but automatic install is Windows-only.",
        }

    return {
        "ok": True,
        "installer_path": str(target),
        "sha256": actual_hash,
        "verified": verified,
        "message": (
            "Update verified (SHA-256 OK) and installer launched. Shelfline will close to finish updating."
        ),
    }
