"""Configuration storage (.env reader/writer) and app paths for Shelfline."""
from __future__ import annotations

import importlib.util
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend import naming, secure_store

GITHUB_REPO_URL = "https://github.com/codehashira23/tg-downloader-telethon"
GITHUB_BLOB_BASE = f"{GITHUB_REPO_URL}/blob/main"
APP_VERSION = "0.5.0"

AVAILABLE_THEMES = ("midnight", "amoled", "daylight", "sand")
DEFAULT_THEME = "midnight"
THEME_BG_COLORS: Dict[str, str] = {
    "midnight": "#07080A",
    "amoled": "#000000",
    "daylight": "#F5F7FB",
    "sand": "#F4EFE6",
}

SOURCE_FILES_META = [
    {
        "id": "engine_core",
        "label": "tg_downloader.py",
        "rel_path": "tg_downloader.py",
        "role": "Core Telethon CLI & reusable download engine",
    },
    {
        "id": "desktop_entry",
        "label": "desktop/app.py",
        "rel_path": "desktop/app.py",
        "role": "Windows app launcher & WebView2 window",
    },
    {
        "id": "desktop_engine",
        "label": "desktop/backend/engine.py",
        "rel_path": "desktop/backend/engine.py",
        "role": "Async download runner, pause/stop & login flow",
    },
    {
        "id": "desktop_config",
        "label": "desktop/backend/config_store.py",
        "rel_path": "desktop/backend/config_store.py",
        "role": ".env parser, presets & path resolution",
    },
    {
        "id": "desktop_ui",
        "label": "desktop/ui/app.js",
        "rel_path": "desktop/ui/app.js",
        "role": "Desktop interface logic & telemetry views",
    },
    {
        "id": "desktop_styles",
        "label": "desktop/ui/styles.css",
        "rel_path": "desktop/ui/styles.css",
        "role": "Obsidian precision-studio theme tokens",
    },
    {
        "id": "env_example",
        "label": ".env.example",
        "rel_path": ".env.example",
        "role": "Documented environment variable template",
    },
    {
        "id": "requirements",
        "label": "requirements.txt",
        "rel_path": "requirements.txt",
        "role": "Python dependencies for CLI & engine",
    },
    {
        "id": "readme",
        "label": "README.md",
        "rel_path": "README.md",
        "role": "Docs, speed tuning & demo video",
    },
]

SPEED_PRESETS: Dict[str, Dict[str, Any]] = {
    "safe": {
        "label": "Safe",
        "summary": "Lowest FloodWait risk · Best for slow Wi-Fi or overnight runs",
        "TG_CONCURRENCY": 1,
        "TG_MAX_GLOBAL_DOWNLOADS": 1,
        "TG_DOWNLOAD_DELAY": 0.5,
        "TG_ENABLE_MULTIPART": False,
        "TG_PART_SIZE_MB": 8,
        "TG_MAX_PARALLEL_PARTS": 2,
        "TG_REQUEST_SIZE_BYTES": 1048576,
        "TG_MERGE_BUFFER_MB": 8,
    },
    "balanced": {
        "label": "Balanced",
        "summary": "Recommended default · Fast & stable on Windows SSDs",
        "TG_CONCURRENCY": 2,
        "TG_MAX_GLOBAL_DOWNLOADS": 2,
        "TG_DOWNLOAD_DELAY": 0.0,
        "TG_ENABLE_MULTIPART": True,
        "TG_PART_SIZE_MB": 8,
        "TG_MAX_PARALLEL_PARTS": 4,
        "TG_REQUEST_SIZE_BYTES": 2097152,
        "TG_MERGE_BUFFER_MB": 16,
    },
    "aggressive": {
        "label": "Aggressive",
        "summary": "Max throughput · Higher FloodWait risk · SSD + Defender exclusions recommended",
        "TG_CONCURRENCY": 2,
        "TG_MAX_GLOBAL_DOWNLOADS": 2,
        "TG_DOWNLOAD_DELAY": 0.0,
        "TG_ENABLE_MULTIPART": True,
        "TG_PART_SIZE_MB": 16,
        "TG_MAX_PARALLEL_PARTS": 6,
        "TG_REQUEST_SIZE_BYTES": 4194304,
        "TG_MERGE_BUFFER_MB": 16,
    },
}

DEFAULT_CONFIG: Dict[str, Any] = {
    "TG_API_ID": "",
    "TG_API_HASH": "",
    "TG_SESSION_NAME": "tg_downloader",
    "TG_OUTPUT_DIR": "downloads",
    "TG_CONCURRENCY": 2,
    "TG_MAX_GLOBAL_DOWNLOADS": 2,
    "TG_MAX_RETRIES": 5,
    "TG_DOWNLOAD_DELAY": 0.0,
    "TG_REQUEST_SIZE_BYTES": 2097152,
    "TG_MANIFEST_FLUSH_FILES": 20,
    "TG_MANIFEST_FLUSH_SECONDS": 30,
    "TG_PROGRESS_UPDATE_SEC": 1.0,
    "TG_ENABLE_MULTIPART": True,
    "TG_PART_SIZE_MB": 8,
    "TG_MAX_PARALLEL_PARTS": 4,
    "TG_MERGE_BUFFER_MB": 16,
    "TG_MAX_SPEED_MBPS": 0.0,
    "TG_FOLDER_TEMPLATE_PRESET": naming.DEFAULT_FOLDER_PRESET,
    "TG_FOLDER_TEMPLATE": naming.DEFAULT_FOLDER_TEMPLATE,
    "TG_FILENAME_TEMPLATE_PRESET": naming.DEFAULT_FILENAME_PRESET,
    "TG_FILENAME_TEMPLATE": naming.DEFAULT_FILENAME_TEMPLATE,
    "TG_GROUP_BY_TOPIC": False,
    "SHELFLINE_MINIMIZE_TO_TRAY": True,
    "SHELFLINE_NOTIFY_ON_COMPLETE": True,
    "SHELFLINE_CHECK_UPDATES_ON_LAUNCH": True,
    "SHELFLINE_THEME": DEFAULT_THEME,
    "SHELFLINE_ANALYTICS_OPT_IN": False,  # opt-in only, default OFF
}


def detect_repo_root() -> Optional[Path]:
    """Locate the repository root containing tg_downloader.py when available."""
    candidates: List[Path] = []
    if getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        candidates.extend([exe_dir, exe_dir.parent, exe_dir.parent.parent, exe_dir.parent.parent.parent])
    else:
        here = Path(__file__).resolve()
        candidates.extend([here.parent.parent.parent, here.parent.parent, Path.cwd()])

    seen = set()
    for path in candidates:
        try:
            resolved = path.resolve()
        except OSError:
            continue
        if resolved in seen:
            continue
        seen.add(resolved)
        if (resolved / "tg_downloader.py").is_file():
            return resolved
    return None


def get_app_data_dir(repo_root: Optional[Path] = None) -> Path:
    """Use repo root when running inside the repo; otherwise %LOCALAPPDATA%/Shelfline."""
    if repo_root is not None:
        return repo_root
    local_app = os.environ.get("LOCALAPPDATA") or os.environ.get("APPDATA")
    base = Path(local_app) if local_app else (Path.home() / ".shelfline")
    data_dir = base / "Shelfline"
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir


def get_ui_dir() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS) / "ui"  # type: ignore[attr-defined]
    return Path(__file__).resolve().parent.parent / "ui"


def get_icon_path() -> Optional[Path]:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        p = Path(sys._MEIPASS) / "assets" / "shelfline.ico"  # type: ignore[attr-defined]
    else:
        p = Path(__file__).resolve().parent.parent / "assets" / "shelfline.ico"
    return p if p.is_file() else None


def has_cryptg() -> bool:
    return importlib.util.find_spec("cryptg") is not None


def _parse_bool(val: Any, default: bool = True) -> bool:
    if isinstance(val, bool):
        return val
    s = str(val).strip().lower()
    if s in {"1", "true", "yes", "on"}:
        return True
    if s in {"0", "false", "no", "off"}:
        return False
    return default


def _parse_int(val: Any, default: int, lo: int, hi: int) -> int:
    try:
        parsed = int(float(str(val).strip()))
    except (ValueError, TypeError):
        return default
    return max(lo, min(hi, parsed))


def _parse_float(val: Any, default: float, lo: float, hi: float) -> float:
    try:
        parsed = float(str(val).strip())
    except (ValueError, TypeError):
        return default
    return max(lo, min(hi, parsed))


def _parse_theme(val: Any, default: str = DEFAULT_THEME) -> str:
    s = str(val or "").strip().lower()
    return s if s in AVAILABLE_THEMES else default


def parse_env_file(env_path: Path) -> Dict[str, str]:
    values: Dict[str, str] = {}
    if not env_path.is_file():
        return values
    try:
        lines = env_path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return values
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in {"'", '"'}:
            val = val[1:-1]
        if key:
            values[key] = val
    return values


class ConfigStore:
    def __init__(self) -> None:
        self.repo_root: Optional[Path] = detect_repo_root()
        self.data_dir: Path = get_app_data_dir(self.repo_root)
        self.env_path: Path = self.data_dir / ".env"

    def default_output_dir(self) -> Path:
        if self.repo_root is not None:
            return self.repo_root / "downloads"
        return Path.home() / "Downloads" / "Shelfline"

    def load(self) -> Dict[str, Any]:
        raw = parse_env_file(self.env_path)
        cfg = dict(DEFAULT_CONFIG)

        if self.repo_root is None and "TG_OUTPUT_DIR" not in raw:
            cfg["TG_OUTPUT_DIR"] = str(self.default_output_dir())
        else:
            cfg["TG_OUTPUT_DIR"] = raw.get("TG_OUTPUT_DIR", "downloads").strip() or "downloads"

        cfg["TG_API_ID"] = raw.get("TG_API_ID", "").strip()
        cfg["TG_API_HASH"] = raw.get("TG_API_HASH", "").strip()
        if secure_store.keyring_available():
            kr_id, kr_hash = secure_store.get_api_credentials()
            if kr_id:
                cfg["TG_API_ID"] = kr_id
            if kr_hash:
                cfg["TG_API_HASH"] = kr_hash
        cfg["TG_SESSION_NAME"] = raw.get("TG_SESSION_NAME", "tg_downloader").strip() or "tg_downloader"

        conc_raw = raw.get("TG_MAX_GLOBAL_DOWNLOADS") or raw.get("TG_CONCURRENCY") or "2"
        conc = _parse_int(conc_raw, 2, 1, 8)
        cfg["TG_CONCURRENCY"] = conc
        cfg["TG_MAX_GLOBAL_DOWNLOADS"] = conc

        cfg["TG_MAX_RETRIES"] = _parse_int(raw.get("TG_MAX_RETRIES"), 5, 0, 20)
        cfg["TG_DOWNLOAD_DELAY"] = _parse_float(raw.get("TG_DOWNLOAD_DELAY"), 0.0, 0.0, 30.0)
        cfg["TG_REQUEST_SIZE_BYTES"] = _parse_int(raw.get("TG_REQUEST_SIZE_BYTES"), 2097152, 65536, 8388608)
        cfg["TG_MANIFEST_FLUSH_FILES"] = _parse_int(raw.get("TG_MANIFEST_FLUSH_FILES"), 20, 1, 500)
        cfg["TG_MANIFEST_FLUSH_SECONDS"] = _parse_int(raw.get("TG_MANIFEST_FLUSH_SECONDS"), 30, 5, 600)
        cfg["TG_PROGRESS_UPDATE_SEC"] = _parse_float(raw.get("TG_PROGRESS_UPDATE_SEC"), 1.0, 0.5, 10.0)
        cfg["TG_ENABLE_MULTIPART"] = _parse_bool(raw.get("TG_ENABLE_MULTIPART"), True)
        cfg["TG_PART_SIZE_MB"] = _parse_int(raw.get("TG_PART_SIZE_MB"), 8, 1, 64)
        cfg["TG_MAX_PARALLEL_PARTS"] = _parse_int(raw.get("TG_MAX_PARALLEL_PARTS"), 4, 1, 12)
        cfg["TG_MERGE_BUFFER_MB"] = _parse_int(raw.get("TG_MERGE_BUFFER_MB"), 16, 1, 128)
        cfg["TG_MAX_SPEED_MBPS"] = round(_parse_float(raw.get("TG_MAX_SPEED_MBPS"), 0.0, 0.0, 500.0), 2)
        folder_tpl_raw = raw.get("TG_FOLDER_TEMPLATE", naming.DEFAULT_FOLDER_TEMPLATE)
        filename_tpl_raw = raw.get("TG_FILENAME_TEMPLATE", naming.DEFAULT_FILENAME_TEMPLATE) or naming.DEFAULT_FILENAME_TEMPLATE
        try:
            folder_tpl = naming.validate_template(folder_tpl_raw, allow_slashes=True, fallback=naming.DEFAULT_FOLDER_TEMPLATE)
        except ValueError:
            folder_tpl = naming.DEFAULT_FOLDER_TEMPLATE
        try:
            filename_tpl = (
                naming.validate_template(filename_tpl_raw, allow_slashes=False, fallback=naming.DEFAULT_FILENAME_TEMPLATE)
                or naming.DEFAULT_FILENAME_TEMPLATE
            )
        except ValueError:
            filename_tpl = naming.DEFAULT_FILENAME_TEMPLATE
        cfg["TG_FOLDER_TEMPLATE"] = folder_tpl
        cfg["TG_FOLDER_TEMPLATE_PRESET"] = naming.detect_folder_preset(folder_tpl)
        cfg["TG_FILENAME_TEMPLATE"] = filename_tpl
        cfg["TG_FILENAME_TEMPLATE_PRESET"] = naming.detect_filename_preset(filename_tpl)
        cfg["TG_GROUP_BY_TOPIC"] = _parse_bool(raw.get("TG_GROUP_BY_TOPIC"), False)
        cfg["SHELFLINE_MINIMIZE_TO_TRAY"] = _parse_bool(raw.get("SHELFLINE_MINIMIZE_TO_TRAY"), True)
        cfg["SHELFLINE_NOTIFY_ON_COMPLETE"] = _parse_bool(raw.get("SHELFLINE_NOTIFY_ON_COMPLETE"), True)
        cfg["SHELFLINE_CHECK_UPDATES_ON_LAUNCH"] = _parse_bool(raw.get("SHELFLINE_CHECK_UPDATES_ON_LAUNCH"), True)
        cfg["SHELFLINE_THEME"] = _parse_theme(raw.get("SHELFLINE_THEME"), DEFAULT_THEME)
        return cfg

    def sanitize_update(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        current = self.load()
        merged = dict(current)

        if "TG_API_ID" in updates:
            val = str(updates["TG_API_ID"]).strip()
            if val and not val.isdigit():
                raise ValueError("TG_API_ID must contain only digits (get it from my.telegram.org/apps).")
            merged["TG_API_ID"] = val

        if "TG_API_HASH" in updates:
            val = str(updates["TG_API_HASH"]).strip()
            if val and len(val) < 16:
                raise ValueError("TG_API_HASH looks too short. Copy the full hash from my.telegram.org/apps.")
            merged["TG_API_HASH"] = val

        if "TG_SESSION_NAME" in updates:
            name = str(updates["TG_SESSION_NAME"]).strip()
            safe = "".join(ch for ch in name if ch.isalnum() or ch in {"_", "-"})
            merged["TG_SESSION_NAME"] = safe or "tg_downloader"

        if "TG_OUTPUT_DIR" in updates:
            out = str(updates["TG_OUTPUT_DIR"]).strip().strip('"').strip("'").strip()
            if out:
                out = os.path.expandvars(out)
                # Normalize bare Windows drive like "D:" -> "D:\"
                if len(out) == 2 and out[0].isalpha() and out[1] == ":":
                    out = out + "\\"
                # Strip accidental trailing separator except drive root ("D:\")
                if len(out) > 3:
                    out = out.rstrip("\\/")
            merged["TG_OUTPUT_DIR"] = out or str(self.default_output_dir())

        if "TG_MAX_GLOBAL_DOWNLOADS" in updates or "TG_CONCURRENCY" in updates:
            raw_c = updates.get("TG_MAX_GLOBAL_DOWNLOADS", updates.get("TG_CONCURRENCY"))
            conc = _parse_int(raw_c, current["TG_MAX_GLOBAL_DOWNLOADS"], 1, 8)
            merged["TG_CONCURRENCY"] = conc
            merged["TG_MAX_GLOBAL_DOWNLOADS"] = conc

        if "TG_MAX_RETRIES" in updates:
            merged["TG_MAX_RETRIES"] = _parse_int(updates["TG_MAX_RETRIES"], current["TG_MAX_RETRIES"], 0, 20)
        if "TG_DOWNLOAD_DELAY" in updates:
            merged["TG_DOWNLOAD_DELAY"] = round(
                _parse_float(updates["TG_DOWNLOAD_DELAY"], current["TG_DOWNLOAD_DELAY"], 0.0, 30.0), 2
            )
        if "TG_REQUEST_SIZE_BYTES" in updates:
            merged["TG_REQUEST_SIZE_BYTES"] = _parse_int(
                updates["TG_REQUEST_SIZE_BYTES"], current["TG_REQUEST_SIZE_BYTES"], 65536, 8388608
            )
        if "TG_MANIFEST_FLUSH_FILES" in updates:
            merged["TG_MANIFEST_FLUSH_FILES"] = _parse_int(
                updates["TG_MANIFEST_FLUSH_FILES"], current["TG_MANIFEST_FLUSH_FILES"], 1, 500
            )
        if "TG_MANIFEST_FLUSH_SECONDS" in updates:
            merged["TG_MANIFEST_FLUSH_SECONDS"] = _parse_int(
                updates["TG_MANIFEST_FLUSH_SECONDS"], current["TG_MANIFEST_FLUSH_SECONDS"], 5, 600
            )
        if "TG_PROGRESS_UPDATE_SEC" in updates:
            merged["TG_PROGRESS_UPDATE_SEC"] = round(
                _parse_float(updates["TG_PROGRESS_UPDATE_SEC"], current["TG_PROGRESS_UPDATE_SEC"], 0.5, 10.0), 2
            )
        if "TG_ENABLE_MULTIPART" in updates:
            merged["TG_ENABLE_MULTIPART"] = _parse_bool(updates["TG_ENABLE_MULTIPART"], current["TG_ENABLE_MULTIPART"])
        if "TG_PART_SIZE_MB" in updates:
            merged["TG_PART_SIZE_MB"] = _parse_int(updates["TG_PART_SIZE_MB"], current["TG_PART_SIZE_MB"], 1, 64)
        if "TG_MAX_PARALLEL_PARTS" in updates:
            merged["TG_MAX_PARALLEL_PARTS"] = _parse_int(
                updates["TG_MAX_PARALLEL_PARTS"], current["TG_MAX_PARALLEL_PARTS"], 1, 12
            )
        if "TG_MERGE_BUFFER_MB" in updates:
            merged["TG_MERGE_BUFFER_MB"] = _parse_int(
                updates["TG_MERGE_BUFFER_MB"], current["TG_MERGE_BUFFER_MB"], 1, 128
            )
        if "TG_MAX_SPEED_MBPS" in updates:
            merged["TG_MAX_SPEED_MBPS"] = round(
                _parse_float(updates["TG_MAX_SPEED_MBPS"], current["TG_MAX_SPEED_MBPS"], 0.0, 500.0), 2
            )
        if "TG_FOLDER_TEMPLATE_PRESET" in updates and "TG_FOLDER_TEMPLATE" not in updates:
            pid = str(updates["TG_FOLDER_TEMPLATE_PRESET"]).strip().lower()
            if pid in naming.FOLDER_TEMPLATE_PRESETS:
                merged["TG_FOLDER_TEMPLATE_PRESET"] = pid
                merged["TG_FOLDER_TEMPLATE"] = naming.FOLDER_TEMPLATE_PRESETS[pid]["template"]
        if "TG_FOLDER_TEMPLATE" in updates:
            validated_folder = naming.validate_template(
                updates["TG_FOLDER_TEMPLATE"], allow_slashes=True, fallback=""
            )
            merged["TG_FOLDER_TEMPLATE"] = validated_folder
            merged["TG_FOLDER_TEMPLATE_PRESET"] = naming.detect_folder_preset(validated_folder)
        if "TG_FILENAME_TEMPLATE_PRESET" in updates and "TG_FILENAME_TEMPLATE" not in updates:
            pid = str(updates["TG_FILENAME_TEMPLATE_PRESET"]).strip().lower()
            if pid in naming.FILENAME_TEMPLATE_PRESETS:
                merged["TG_FILENAME_TEMPLATE_PRESET"] = pid
                merged["TG_FILENAME_TEMPLATE"] = naming.FILENAME_TEMPLATE_PRESETS[pid]["template"]
        if "TG_FILENAME_TEMPLATE" in updates:
            validated_fn = naming.validate_template(
                updates["TG_FILENAME_TEMPLATE"],
                allow_slashes=False,
                fallback=naming.DEFAULT_FILENAME_TEMPLATE,
            ) or naming.DEFAULT_FILENAME_TEMPLATE
            merged["TG_FILENAME_TEMPLATE"] = validated_fn
            merged["TG_FILENAME_TEMPLATE_PRESET"] = naming.detect_filename_preset(validated_fn)
        if "TG_GROUP_BY_TOPIC" in updates:
            merged["TG_GROUP_BY_TOPIC"] = _parse_bool(updates["TG_GROUP_BY_TOPIC"], current["TG_GROUP_BY_TOPIC"])
        if "SHELFLINE_MINIMIZE_TO_TRAY" in updates:
            merged["SHELFLINE_MINIMIZE_TO_TRAY"] = _parse_bool(
                updates["SHELFLINE_MINIMIZE_TO_TRAY"], current["SHELFLINE_MINIMIZE_TO_TRAY"]
            )
        if "SHELFLINE_NOTIFY_ON_COMPLETE" in updates:
            merged["SHELFLINE_NOTIFY_ON_COMPLETE"] = _parse_bool(
                updates["SHELFLINE_NOTIFY_ON_COMPLETE"], current["SHELFLINE_NOTIFY_ON_COMPLETE"]
            )
        if "SHELFLINE_CHECK_UPDATES_ON_LAUNCH" in updates:
            merged["SHELFLINE_CHECK_UPDATES_ON_LAUNCH"] = _parse_bool(
                updates["SHELFLINE_CHECK_UPDATES_ON_LAUNCH"], current["SHELFLINE_CHECK_UPDATES_ON_LAUNCH"]
            )
        if "SHELFLINE_THEME" in updates:
            theme_val = str(updates["SHELFLINE_THEME"]).strip().lower()
            if theme_val not in AVAILABLE_THEMES:
                raise ValueError(
                    f"Unknown theme '{theme_val}'. Choose one of: {', '.join(AVAILABLE_THEMES)}."
                )
            merged["SHELFLINE_THEME"] = theme_val
        return merged

    def validate_output_dir(self, path: Path) -> None:
        """Ensure an output directory (inside or outside repo) can be created and written to."""
        try:
            path.mkdir(parents=True, exist_ok=True)
        except OSError as exc:
            raise ValueError(
                f"Cannot create folder '{path}'. Check the drive letter and permissions ({exc})."
            ) from exc

        probe = path / ".shelfline_write_test"
        try:
            probe.write_text("ok", encoding="utf-8")
            probe.unlink(missing_ok=True)
        except OSError as exc:
            raise ValueError(
                f"Folder '{path}' is not writable. Choose another folder or run with proper permissions ({exc})."
            ) from exc

    def save(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        merged = self.sanitize_update(updates)
        if "TG_OUTPUT_DIR" in updates:
            self.validate_output_dir(self.resolve_output_dir(merged))

        # Store API credentials encrypted in Windows Credential Manager (DPAPI) when available.
        # In installed app mode (no repo_root), strip secrets from plaintext .env completely.
        kr_ready = secure_store.keyring_available()
        stored_in_keyring = False
        if kr_ready and ("TG_API_ID" in updates or "TG_API_HASH" in updates):
            stored_in_keyring = secure_store.save_api_credentials(
                str(merged.get("TG_API_ID", "")),
                str(merged.get("TG_API_HASH", "")),
            )
        elif kr_ready and self.repo_root is None:
            # Ensure existing secrets also live in keyring when saving other settings
            if merged.get("TG_API_ID") and merged.get("TG_API_HASH"):
                stored_in_keyring = secure_store.save_api_credentials(
                    str(merged["TG_API_ID"]),
                    str(merged["TG_API_HASH"]),
                )

        omit_secret_keys = set()
        if stored_in_keyring or (kr_ready and self.repo_root is None and secure_store.has_credentials()):
            # Avoid leaving plaintext API keys on disk for installed desktop users
            if self.repo_root is None:
                omit_secret_keys = {"TG_API_ID", "TG_API_HASH"}

        # Preserve any unknown custom lines from existing .env
        existing_lines: List[str] = []
        if self.env_path.is_file():
            try:
                existing_lines = self.env_path.read_text(encoding="utf-8", errors="replace").splitlines()
            except OSError:
                existing_lines = []

        managed_keys = set(DEFAULT_CONFIG.keys())
        out_lines: List[str] = []
        seen_keys = set()

        def format_val(k: str, v: Any) -> str:
            if isinstance(v, bool):
                return "true" if v else "false"
            return str(v)

        for raw in existing_lines:
            stripped = raw.strip()
            if stripped and not stripped.startswith("#") and "=" in stripped:
                key = stripped.split("=", 1)[0].strip()
                if key in omit_secret_keys:
                    seen_keys.add(key)
                    continue
                if key in managed_keys:
                    if key not in seen_keys:
                        out_lines.append(f"{key}={format_val(key, merged[key])}")
                        seen_keys.add(key)
                    continue
            out_lines.append(raw)

        missing = [k for k in DEFAULT_CONFIG.keys() if k not in seen_keys and k not in omit_secret_keys]
        if missing:
            if out_lines and out_lines[-1].strip() != "":
                out_lines.append("")
            out_lines.append("# Shelfline desktop configuration")
            for k in missing:
                out_lines.append(f"{k}={format_val(k, merged[k])}")

        self.env_path.write_text("\n".join(out_lines) + "\n", encoding="utf-8")
        return merged

    def resolve_output_dir(self, cfg: Optional[Dict[str, Any]] = None) -> Path:
        data = cfg if cfg is not None else self.load()
        raw = str(data.get("TG_OUTPUT_DIR", "downloads")).strip().strip('"').strip("'").strip() or "downloads"
        raw = os.path.expandvars(raw)
        if len(raw) == 2 and raw[0].isalpha() and raw[1] == ":":
            raw = raw + "\\"
        p = Path(raw).expanduser()
        if not p.is_absolute():
            p = (self.data_dir / p).resolve()
        else:
            try:
                p = p.resolve(strict=False)
            except OSError:
                pass
        return p

    def resolve_session_path(self, cfg: Optional[Dict[str, Any]] = None) -> Path:
        data = cfg if cfg is not None else self.load()
        session_name = str(data.get("TG_SESSION_NAME", "tg_downloader")).strip() or "tg_downloader"
        p = Path(session_name)
        if not p.is_absolute():
            p = self.data_dir / p
        return p.with_suffix(".session")

    def detect_active_preset(self, cfg: Dict[str, Any]) -> str:
        compare_keys = [
            "TG_MAX_GLOBAL_DOWNLOADS",
            "TG_DOWNLOAD_DELAY",
            "TG_ENABLE_MULTIPART",
            "TG_PART_SIZE_MB",
            "TG_MAX_PARALLEL_PARTS",
            "TG_REQUEST_SIZE_BYTES",
        ]
        for preset_id, preset in SPEED_PRESETS.items():
            if all(cfg.get(k) == preset.get(k) for k in compare_keys):
                return preset_id
        return "custom"

    def build_source_files(self) -> List[Dict[str, Any]]:
        result: List[Dict[str, Any]] = []
        for item in SOURCE_FILES_META:
            rel = item["rel_path"]
            local_exists = False
            local_path = ""
            if self.repo_root is not None:
                candidate = self.repo_root / rel
                if candidate.is_file():
                    local_exists = True
                    local_path = str(candidate)
            result.append(
                {
                    **item,
                    "local_exists": local_exists,
                    "local_path": local_path,
                    "github_url": f"{GITHUB_BLOB_BASE}/{rel}",
                }
            )
        return result

    def metadata(self) -> Dict[str, Any]:
        cfg = self.load()
        session_path = self.resolve_session_path(cfg)
        output_dir = self.resolve_output_dir(cfg)
        kr_ok = secure_store.keyring_available()
        has_kr_session = kr_ok and secure_store.has_string_session()
        has_kr_creds = kr_ok and secure_store.has_credentials()
        return {
            "app_version": APP_VERSION,
            "github_url": GITHUB_REPO_URL,
            "repo_mode": self.repo_root is not None,
            "repo_root": str(self.repo_root) if self.repo_root else "",
            "data_dir": str(self.data_dir),
            "env_path": str(self.env_path),
            "env_exists": self.env_path.is_file(),
            "output_dir_resolved": str(output_dir),
            "session_path": str(session_path),
            "session_exists": session_path.is_file() or has_kr_session,
            "secure_session_exists": has_kr_session,
            "secure_creds_exists": has_kr_creds,
            "keyring_available": kr_ok,
            "credential_storage": secure_store.backend_label(),
            "session_mode": (
                "StringSession (encrypted)"
                if (has_kr_session or (kr_ok and not session_path.is_file()))
                else "SQLite .session file"
            ),
            "cryptg_available": has_cryptg(),
            "active_preset": self.detect_active_preset(cfg),
            "presets": SPEED_PRESETS,
            "naming_catalog": naming.get_naming_catalog(),
            "theme": cfg.get("SHELFLINE_THEME", DEFAULT_THEME),
            "available_themes": list(AVAILABLE_THEMES),
            "python_version": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
            "frozen": bool(getattr(sys, "frozen", False)),
            "source_files": self.build_source_files(),
            "defender_command": (
                f'Add-MpPreference -ExclusionPath "{self.data_dir}", "{output_dir}"'
            ),
        }
