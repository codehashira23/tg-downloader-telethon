"""Scan the local Shelfline downloads directory and read manifest.json summaries."""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List

MEDIA_EXTS_CATEGORY = {
    ".mp4": "video",
    ".mkv": "video",
    ".mov": "video",
    ".webm": "video",
    ".avi": "video",
    ".mp3": "audio",
    ".m4a": "audio",
    ".ogg": "audio",
    ".wav": "audio",
    ".flac": "audio",
    ".pdf": "doc",
    ".doc": "doc",
    ".docx": "doc",
    ".ppt": "doc",
    ".pptx": "doc",
    ".xls": "doc",
    ".xlsx": "doc",
    ".txt": "doc",
    ".csv": "doc",
    ".md": "doc",
    ".epub": "doc",
    ".zip": "archive",
    ".rar": "archive",
    ".7z": "archive",
    ".gz": "archive",
    ".tar": "archive",
    ".jpg": "image",
    ".jpeg": "image",
    ".png": "image",
    ".webp": "image",
    ".gif": "image",
}


def human_size(num_bytes: int) -> str:
    val = float(max(0, num_bytes))
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if val < 1024.0 or unit == "TB":
            return f"{val:.1f} {unit}" if unit != "B" else f"{int(val)} B"
        val /= 1024.0
    return f"{val:.1f} TB"


def scan_library(output_dir: Path) -> Dict[str, Any]:
    channels: List[Dict[str, Any]] = []
    total_bytes = 0
    total_files = 0

    if not output_dir.exists() or not output_dir.is_dir():
        return {
            "output_dir": str(output_dir),
            "exists": False,
            "channel_count": 0,
            "total_files": 0,
            "total_bytes": 0,
            "total_size_label": "0 B",
            "channels": [],
        }

    try:
        entries = sorted(
            [p for p in output_dir.iterdir() if p.is_dir() and not p.name.startswith(".")],
            key=lambda p: p.name.lower(),
        )
    except OSError:
        entries = []

    for folder in entries:
        manifest_path = folder / "manifest.json"
        has_manifest = manifest_path.is_file()
        done_count = 0
        pending_count = 0
        manifest_total = 0

        if has_manifest:
            try:
                raw = json.loads(manifest_path.read_text(encoding="utf-8", errors="replace"))
                if isinstance(raw, dict):
                    manifest_total = len(raw)
                    for rec in raw.values():
                        if isinstance(rec, dict) and rec.get("status") == "done":
                            done_count += 1
                        else:
                            pending_count += 1
            except (OSError, json.JSONDecodeError):
                pass

        file_count = 0
        folder_bytes = 0
        latest_mtime = 0.0
        breakdown = {"video": 0, "doc": 0, "audio": 0, "image": 0, "archive": 0, "other": 0}
        temp_count = 0

        try:
            for item in folder.iterdir():
                if not item.is_file():
                    continue
                if item.name == "manifest.json":
                    try:
                        latest_mtime = max(latest_mtime, item.stat().st_mtime)
                    except OSError:
                        pass
                    continue
                if item.name.endswith(".tmp"):
                    temp_count += 1
                    continue
                try:
                    st = item.stat()
                except OSError:
                    continue
                file_count += 1
                folder_bytes += st.st_size
                latest_mtime = max(latest_mtime, st.st_mtime)
                ext = item.suffix.lower()
                cat = MEDIA_EXTS_CATEGORY.get(ext, "other")
                breakdown[cat] += 1
        except OSError:
            pass

        total_bytes += folder_bytes
        total_files += file_count
        completion_pct = (
            round(done_count / manifest_total * 100.0, 1) if manifest_total > 0 else (100.0 if file_count > 0 else 0.0)
        )
        updated_at = (
            datetime.fromtimestamp(latest_mtime).strftime("%Y-%m-%d %H:%M") if latest_mtime > 0 else "—"
        )

        channels.append(
            {
                "name": folder.name,
                "path": str(folder),
                "has_manifest": has_manifest,
                "manifest_path": str(manifest_path) if has_manifest else "",
                "file_count": file_count,
                "total_bytes": folder_bytes,
                "size_label": human_size(folder_bytes),
                "done_count": done_count,
                "pending_count": pending_count + temp_count,
                "manifest_total": manifest_total,
                "completion_pct": completion_pct,
                "breakdown": breakdown,
                "updated_at": updated_at,
            }
        )

    channels.sort(key=lambda c: c["updated_at"], reverse=True)
    return {
        "output_dir": str(output_dir),
        "exists": True,
        "channel_count": len(channels),
        "total_files": total_files,
        "total_bytes": total_bytes,
        "total_size_label": human_size(total_bytes),
        "channels": channels,
    }


def read_manifest_preview(manifest_path: str, max_entries: int = 80) -> Dict[str, Any]:
    path = Path(manifest_path)
    if not path.is_file() or path.name != "manifest.json":
        raise FileNotFoundError("manifest.json not found.")
    raw = json.loads(path.read_text(encoding="utf-8", errors="replace"))
    if not isinstance(raw, dict):
        return {"total": 0, "done": 0, "pending": 0, "entries": []}
    done = sum(1 for v in raw.values() if isinstance(v, dict) and v.get("status") == "done")
    total = len(raw)
    items = []
    for msg_id, rec in sorted(
        raw.items(),
        key=lambda kv: int(kv[0]) if str(kv[0]).isdigit() else 0,
    )[:max_entries]:
        if not isinstance(rec, dict):
            continue
        size_val = rec.get("size")
        items.append(
            {
                "id": str(msg_id),
                "status": str(rec.get("status", "unknown")),
                "filename": str(rec.get("filename", "")),
                "size_label": human_size(int(size_val)) if isinstance(size_val, (int, float)) else "—",
            }
        )
    return {
        "path": str(path),
        "total": total,
        "done": done,
        "pending": total - done,
        "entries": items,
        "truncated": total > max_entries,
    }
