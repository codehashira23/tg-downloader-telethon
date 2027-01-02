"""Download folder & filename template engine for Shelfline.

Provides standard presets, safe token rendering (no arbitrary format-string
access), Windows 240-character path clamping, path-traversal protection, and
live preview formatting.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

FOLDER_TEMPLATE_PRESETS: Dict[str, Dict[str, str]] = {
    "flat": {
        "label": "Flat (Default)",
        "template": "",
        "description": "All files directly inside the channel folder.",
    },
    "month": {
        "label": "By Month (YYYY-MM)",
        "template": "{year}-{month}",
        "description": "Group into monthly folders like 2026-03/.",
    },
    "year_month": {
        "label": "Year / Month (YYYY/MM)",
        "template": "{year}/{month}",
        "description": "Nested folders like 2026/03/.",
    },
    "topic": {
        "label": "By Forum Topic",
        "template": "{topic}",
        "description": "Group messages by Telegram Forum Topic name (falls back to General).",
    },
    "topic_month": {
        "label": "Topic / Month",
        "template": "{topic}/{year}-{month}",
        "description": "Forum Topic folder containing YYYY-MM subfolders.",
    },
}

FILENAME_TEMPLATE_PRESETS: Dict[str, Dict[str, str]] = {
    "standard": {
        "label": "Standard (Default)",
        "template": "{index:010d} - {caption}",
        "description": "Chronological 10-digit index + caption (0000000001 - Lecture.mp4).",
    },
    "short_index": {
        "label": "Short Index + Caption",
        "template": "{index:03d}_{caption}",
        "description": "Compact numbering like 001_Lecture.mp4.",
    },
    "index_filename": {
        "label": "Index + Original Filename",
        "template": "{index:03d}_{filename}",
        "description": "Compact index with Telegram's original filename.",
    },
    "date_index": {
        "label": "Date + Index + Caption",
        "template": "{date}_{index:03d}_{caption}",
        "description": "Sortable date prefix (2026-03-02_001_Lecture.mp4).",
    },
    "date_filename": {
        "label": "Date + Original Filename",
        "template": "{date}_{filename}",
        "description": "Date prefix with original filename (2026-03-02_slides.pdf).",
    },
    "caption_only": {
        "label": "Caption Only",
        "template": "{caption}",
        "description": "Clean caption only (falls back to original filename).",
    },
    "filename_only": {
        "label": "Original Filename Only",
        "template": "{filename}",
        "description": "Keep Telegram's original filename as-is.",
    },
}

DEFAULT_FOLDER_PRESET = "flat"
DEFAULT_FOLDER_TEMPLATE = ""
DEFAULT_FILENAME_PRESET = "standard"
DEFAULT_FILENAME_TEMPLATE = "{index:010d} - {caption}"

SUPPORTED_TOKENS: List[Dict[str, str]] = [
    {"token": "{index:03d}", "desc": "Order number (padded 001, 002…)"},
    {"token": "{index:010d}", "desc": "Order number (10-digit default)"},
    {"token": "{msg_id}", "desc": "Telegram message ID"},
    {"token": "{caption}", "desc": "Caption (or filename fallback)"},
    {"token": "{filename}", "desc": "Original filename (or caption fallback)"},
    {"token": "{date}", "desc": "Date (YYYY-MM-DD)"},
    {"token": "{year}", "desc": "Year (YYYY)"},
    {"token": "{month}", "desc": "Month (MM)"},
    {"token": "{day}", "desc": "Day (DD)"},
    {"token": "{topic}", "desc": "Forum topic name"},
]

_TOKEN_RE = re.compile(r"\{([a-zA-Z_][a-zA-Z0-9_]*)(?::([^}]*))?\}")
_ALLOWED_TOKEN_NAMES = {
    "index",
    "msg_id",
    "id",
    "caption",
    "title",
    "filename",
    "date",
    "year",
    "month",
    "day",
    "topic",
}
_INT_FORMAT_RE = re.compile(r"^0?(?:[1-9]|1[0-2])d$")
_COMPOUND_EXTS = (
    ".tar.gz",
    ".tar.bz2",
    ".tar.xz",
    ".tar.zst",
    ".tar.lz",
    ".tar.lzma",
    ".tar.7z",
)
_RESERVED_NAMES = {
    "CON", "PRN", "AUX", "NUL",
    "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
    "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
}


def sanitize_segment(name: str) -> str:
    """ASCII-safe single path segment compatible with Windows/Linux/macOS."""
    cleaned = unicodedata.normalize("NFKD", str(name or ""))
    cleaned = cleaned.encode("ascii", "ignore").decode("ascii")
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1F]', " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .")
    if not cleaned:
        return "unnamed"
    if cleaned.upper() in _RESERVED_NAMES:
        cleaned = f"_{cleaned}"
    return cleaned


def is_default_naming(
    folder_template: str,
    filename_template: str,
    group_by_topic: bool = False,
) -> bool:
    return (
        not group_by_topic
        and str(folder_template or "").strip() == DEFAULT_FOLDER_TEMPLATE
        and str(filename_template or "").strip() == DEFAULT_FILENAME_TEMPLATE
    )


def effective_folder_template(folder_template: str, group_by_topic: bool = False) -> str:
    tpl = str(folder_template or "").strip().replace("\\", "/").strip("/")
    if group_by_topic and "{topic}" not in tpl:
        return f"{{topic}}/{tpl}" if tpl else "{topic}"
    return tpl


def _build_token_values(
    *,
    index: int,
    msg_id: int,
    caption: str,
    original_stem: str,
    msg_date: Optional[datetime],
    topic: str,
) -> Dict[str, Any]:
    cap_clean = re.sub(r"\s+", " ", str(caption or "")).strip()
    orig_clean = re.sub(r"\s+", " ", str(original_stem or "")).strip()
    cap_safe = sanitize_segment(cap_clean) if cap_clean else sanitize_segment(orig_clean or "file")
    orig_safe = sanitize_segment(orig_clean) if orig_clean else sanitize_segment(cap_clean or "file")
    topic_safe = sanitize_segment(topic) if str(topic or "").strip() else "General"

    dt = msg_date if isinstance(msg_date, datetime) else datetime.now()
    return {
        "index": max(0, int(index)),
        "msg_id": max(0, int(msg_id)),
        "id": max(0, int(msg_id)),
        "caption": cap_safe,
        "title": cap_safe,
        "filename": orig_safe,
        "date": dt.strftime("%Y-%m-%d"),
        "year": dt.strftime("%Y"),
        "month": dt.strftime("%m"),
        "day": dt.strftime("%d"),
        "topic": topic_safe,
    }


def _substitute_tokens(template: str, values: Dict[str, Any]) -> str:
    def _replace(match: re.Match[str]) -> str:
        name = match.group(1)
        spec = (match.group(2) or "").strip()
        if name not in _ALLOWED_TOKEN_NAMES:
            return ""
        val = values.get(name, "")
        if isinstance(val, int) and spec and _INT_FORMAT_RE.match(spec):
            try:
                return format(val, spec)
            except (ValueError, TypeError):
                return str(val)
        return str(val)

    return _TOKEN_RE.sub(_replace, template)


def validate_template(template: str, *, allow_slashes: bool, fallback: str = "") -> str:
    """Validate and normalize a user-entered naming template."""
    raw = str(template if template is not None else fallback).strip()
    raw = raw.replace("\\", "/")
    if not raw:
        return ""
    if len(raw) > 160:
        raise ValueError("Template is too long (max 160 characters).")
    # Reject drive letters or control chars
    if re.search(r"[\x00-\x1F]", raw):
        raise ValueError("Template cannot contain control characters.")
    if re.match(r"^[a-zA-Z]:", raw):
        raise ValueError("Template must be relative (no drive letters like C:).")
    raw = raw.strip("/")
    # Reject path traversal segments BEFORE replacing slashes for filename templates
    for part in raw.split("/"):
        if part.strip() in {"..", "."}:
            raise ValueError("Template cannot contain '..' or '.' path segments.")
    if not allow_slashes:
        raw = raw.replace("/", "_")
    # Validate brace nesting/order strictly (reject 'a}b{c', '{{x}}', unbalanced braces)
    depth = 0
    for ch in raw:
        if ch == "{":
            if depth > 0:
                raise ValueError("Nested curly braces are not supported in template.")
            depth += 1
        elif ch == "}":
            if depth == 0:
                raise ValueError("Unbalanced curly braces in template.")
            depth -= 1
    if depth != 0:
        raise ValueError("Unbalanced curly braces in template.")
    # Reject disallowed or malformed brace tokens to prevent typos / confusion
    for brace_match in re.finditer(r"\{([^}]*)\}", raw):
        inner = brace_match.group(1)
        m = re.fullmatch(r"([a-zA-Z_][a-zA-Z0-9_]*)(?::([^}]*))?", inner)
        if not m:
            raise ValueError(f"Invalid template token '{{{inner}}}'.")
        name = m.group(1)
        if name not in _ALLOWED_TOKEN_NAMES:
            allowed = ", ".join(sorted(k for k in _ALLOWED_TOKEN_NAMES if k not in {"id", "title"}))
            raise ValueError(f"Unknown template token '{{{name}}}'. Supported: {allowed}.")
        spec = (m.group(2) or "").strip()
        if spec:
            if name not in {"index", "msg_id", "id"} or not _INT_FORMAT_RE.match(spec):
                raise ValueError(
                    f"Unsupported format specifier ':{spec}' on '{{{name}}}'. Use e.g. {{index:03d}} (width 1–12)."
                )
    return raw


def render_relative_path(
    *,
    root: Path,
    index: int,
    msg_id: int,
    caption: str,
    original_stem: str,
    ext: str,
    msg_date: Optional[datetime] = None,
    topic: str = "",
    folder_template: str = DEFAULT_FOLDER_TEMPLATE,
    filename_template: str = DEFAULT_FILENAME_TEMPLATE,
    group_by_topic: bool = False,
    max_total_path: int = 240,
) -> Tuple[str, str]:
    """Return `(rel_posix_path, safe_filename)` guaranteed safe within `root`."""
    values = _build_token_values(
        index=index,
        msg_id=msg_id,
        caption=caption,
        original_stem=original_stem,
        msg_date=msg_date,
        topic=topic,
    )

    eff_folder_tpl = effective_folder_template(folder_template, group_by_topic=group_by_topic)
    folder_parts: List[str] = []
    if eff_folder_tpl:
        for raw_part in eff_folder_tpl.replace("\\", "/").split("/"):
            rendered_part = _substitute_tokens(raw_part, values)
            if not rendered_part.strip():
                continue
            seg = sanitize_segment(rendered_part)
            if seg in {".", ".."}:
                continue
            # Keep folder segments compact for Windows path limits
            folder_parts.append(seg[:60].rstrip(" .") or "folder")

    rel_folder = "/".join(folder_parts)
    target_dir = root.joinpath(*folder_parts) if folder_parts else root

    safe_ext = sanitize_segment(ext).replace(" ", "")
    if not safe_ext.startswith("."):
        safe_ext = f".{safe_ext}" if safe_ext else ".bin"
    # Prevent double extension if user typed {ext} (we strip unsupported tokens anyway)
    fn_tpl = str(filename_template or "").strip() or DEFAULT_FILENAME_TEMPLATE
    if fn_tpl == DEFAULT_FILENAME_TEMPLATE:
        # Preserve byte-for-byte parity with tg_downloader.build_filename
        prefix = f"{values['index']:010d} - "
        chosen = values["caption"] if str(caption or "").strip() else values["filename"]
        max_len = max(40, max_total_path - len(str(target_dir)) - 1)
        room = max(1, max_len - len(prefix) - len(safe_ext))
        safe_stem = chosen[:room].rstrip(" .") or "unnamed"
        filename = f"{prefix}{safe_stem}{safe_ext}"
    else:
        # Preserve token contents verbatim (do NOT mangle hyphens/underscores inside dates/captions)
        raw_stem = _substitute_tokens(fn_tpl, values)
        safe_stem = sanitize_segment(raw_stem).strip(" _-.") or sanitize_segment(f"file_{msg_id}")
        # Prevent accidental trailing duplicate extension
        if safe_stem.lower().endswith(safe_ext.lower()) and len(safe_stem) > len(safe_ext):
            safe_stem = safe_stem[: -len(safe_ext)].rstrip(" .") or f"file_{msg_id}"
        max_len = max(40, max_total_path - len(str(target_dir)) - 1)
        room = max(1, max_len - len(safe_ext))
        safe_stem = safe_stem[:room].rstrip(" .") or f"file_{msg_id}"
        filename = f"{safe_stem}{safe_ext}"

    rel_posix = f"{rel_folder}/{filename}" if rel_folder else filename
    return rel_posix, filename


def resolve_unique_rel_path(
    *,
    rel_posix: str,
    used_paths: set[str],
    msg_id: int,
    root: Path,
    max_total_path: int = 240,
) -> str:
    """Avoid collisions when two messages resolve to the same templated path."""
    key = rel_posix.lower()
    if key not in used_paths:
        used_paths.add(key)
        return rel_posix

    parts = rel_posix.split("/")
    filename = parts[-1]
    folder_prefix = "/".join(parts[:-1])
    low_fn = filename.lower()
    ext = ""
    for compound in _COMPOUND_EXTS:
        if low_fn.endswith(compound) and len(filename) > len(compound):
            ext = filename[-len(compound):]
            stem = filename[:-len(compound)]
            break
    else:
        stem = Path(filename).stem
        ext = Path(filename).suffix
    suffix = f"_{msg_id}"
    target_dir = root.joinpath(*parts[:-1]) if parts[:-1] else root
    max_len = max(40, max_total_path - len(str(target_dir)) - 1)
    room = max(1, max_len - len(suffix) - len(ext))
    new_filename = f"{stem[:room].rstrip(' .') or 'file'}{suffix}{ext}"
    candidate = f"{folder_prefix}/{new_filename}" if folder_prefix else new_filename
    counter = 2
    while candidate.lower() in used_paths:
        alt_suffix = f"_{msg_id}_{counter}"
        room = max(1, max_len - len(alt_suffix) - len(ext))
        new_filename = f"{stem[:room].rstrip(' .') or 'file'}{alt_suffix}{ext}"
        candidate = f"{folder_prefix}/{new_filename}" if folder_prefix else new_filename
        counter += 1
    used_paths.add(candidate.lower())
    return candidate


def preview_naming(
    *,
    channel_name: str = "AI Engineering Course",
    folder_template: str = DEFAULT_FOLDER_TEMPLATE,
    filename_template: str = DEFAULT_FILENAME_TEMPLATE,
    group_by_topic: bool = False,
) -> Dict[str, Any]:
    """Generate sample preview paths for the Settings UI."""
    fake_root = Path("downloads") / sanitize_segment(channel_name)
    samples = [
        (1, 104, "Introduction to Neural Networks", "lec_01_intro", ".mp4", datetime(2026, 3, 2, 10, 30), "Week 1 - Basics"),
        (2, 105, "", "course_syllabus_v2", ".pdf", datetime(2026, 3, 5, 14, 15), "Resources"),
        (12, 142, "Transformers Deep Dive", "transformers", ".mp4", datetime(2026, 4, 11, 9, 0), "Week 2 - Attention"),
    ]
    examples: List[str] = []
    safe_channel = sanitize_segment(channel_name)
    for idx, mid, cap, orig, ext, dt, topic in samples:
        rel, _ = render_relative_path(
            root=fake_root,
            index=idx,
            msg_id=mid,
            caption=cap,
            original_stem=orig,
            ext=ext,
            msg_date=dt,
            topic=topic,
            folder_template=folder_template,
            filename_template=filename_template,
            group_by_topic=group_by_topic,
        )
        examples.append(f"{safe_channel}/{rel}")
    return {
        "ok": True,
        "examples": examples,
        "effective_folder_template": effective_folder_template(folder_template, group_by_topic),
        "filename_template": filename_template or DEFAULT_FILENAME_TEMPLATE,
    }


def detect_folder_preset(template: str) -> str:
    norm = str(template or "").strip().replace("\\", "/").strip("/")
    for pid, meta in FOLDER_TEMPLATE_PRESETS.items():
        if meta["template"] == norm:
            return pid
    return "custom"


def detect_filename_preset(template: str) -> str:
    norm = str(template or "").strip()
    for pid, meta in FILENAME_TEMPLATE_PRESETS.items():
        if meta["template"] == norm:
            return pid
    return "custom"


def get_naming_catalog() -> Dict[str, Any]:
    return {
        "folder_presets": FOLDER_TEMPLATE_PRESETS,
        "filename_presets": FILENAME_TEMPLATE_PRESETS,
        "tokens": SUPPORTED_TOKENS,
        "defaults": {
            "folder_preset": DEFAULT_FOLDER_PRESET,
            "folder_template": DEFAULT_FOLDER_TEMPLATE,
            "filename_preset": DEFAULT_FILENAME_PRESET,
            "filename_template": DEFAULT_FILENAME_TEMPLATE,
        },
    }
