"""pywebview JS <-> Python API bridge for Shelfline Windows desktop app."""
from __future__ import annotations

import os
import subprocess
import webbrowser
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend import updater
from backend.config_store import (
    APP_VERSION,
    AVAILABLE_THEMES,
    GITHUB_REPO_URL,
    SPEED_PRESETS,
    ConfigStore,
)
from backend.engine import DesktopEngine
from backend.library import read_manifest_preview, scan_library


def _open_in_os(target: Path) -> None:
    if os.name == "nt":
        os.startfile(str(target))  # type: ignore[attr-defined]
    else:
        subprocess.Popen(["xdg-open", str(target)])


class ShelflineAPI:
    def __init__(self) -> None:
        self.store = ConfigStore()
        self.engine = DesktopEngine(self.store)
        self._window: Any = None

    def attach_window(self, window: Any) -> None:
        self._window = window

    # --- Initial state & settings ---

    def get_bootstrap(self) -> Dict[str, Any]:
        return {
            "config": self.store.load(),
            "meta": self.store.metadata(),
            "snapshot": self.engine.get_snapshot(),
        }

    def get_config(self) -> Dict[str, Any]:
        return {
            "config": self.store.load(),
            "meta": self.store.metadata(),
        }

    def save_config(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        try:
            saved = self.store.save(updates)
            meta = self.store.metadata()
            self.engine.log("info", f"Settings saved ({meta['credential_storage']}).")
            return {"ok": True, "config": saved, "meta": meta}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def set_theme(self, theme_id: str) -> Dict[str, Any]:
        """Persist only the selected UI theme without altering other settings."""
        normalized = str(theme_id or "").strip().lower()
        if normalized not in AVAILABLE_THEMES:
            return {"ok": False, "error": f"Unknown theme: {theme_id}"}
        try:
            self.store.save({"SHELFLINE_THEME": normalized})
            return {"ok": True, "theme": normalized}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def apply_preset(self, preset_id: str) -> Dict[str, Any]:
        preset = SPEED_PRESETS.get(preset_id)
        if not preset:
            return {"ok": False, "error": f"Unknown preset: {preset_id}"}
        fields = {k: v for k, v in preset.items() if k.startswith("TG_")}
        return self.save_config(fields)

    def reset_defaults(self) -> Dict[str, Any]:
        cfg = self.store.load()
        # Preserve user's API credentials, session name, and chosen theme
        balanced = {k: v for k, v in SPEED_PRESETS["balanced"].items() if k.startswith("TG_")}
        balanced.update(
            {
                "TG_API_ID": cfg["TG_API_ID"],
                "TG_API_HASH": cfg["TG_API_HASH"],
                "TG_SESSION_NAME": cfg["TG_SESSION_NAME"],
                "SHELFLINE_THEME": cfg.get("SHELFLINE_THEME", "midnight"),
                "TG_MAX_RETRIES": 5,
                "TG_MANIFEST_FLUSH_FILES": 20,
                "TG_MANIFEST_FLUSH_SECONDS": 30,
                "TG_PROGRESS_UPDATE_SEC": 1.0,
            }
        )
        return self.save_config(balanced)

    def browse_output_dir(self) -> Dict[str, Any]:
        """Open a reliable native Windows folder picker that supports external drives & creating new folders."""
        start_path = self.store.resolve_output_dir()
        initial = str(start_path if start_path.exists() else Path.home())

        # Use native Tk/Win32 IFileOpenDialog instead of pywebview's reflection-based OpenFolderDialog,
        # which throws popups on Windows 11 when creating and selecting a new folder.
        try:
            import tkinter as tk
            from tkinter import filedialog

            root = tk.Tk()
            try:
                root.withdraw()
                root.attributes("-topmost", True)
                root.lift()
                root.focus_force()
                chosen = filedialog.askdirectory(
                    parent=root,
                    initialdir=initial,
                    title="Select Shelfline Downloads Folder",
                    mustexist=False,
                )
            finally:
                root.destroy()

            if not chosen:
                return {"ok": False, "cancelled": True}

            resolved = Path(chosen).expanduser()
            try:
                resolved = resolved.resolve(strict=False)
            except OSError:
                pass
            self.store.validate_output_dir(resolved)
            return {"ok": True, "path": str(resolved)}
        except ValueError as val_exc:
            return {"ok": False, "error": str(val_exc)}
        except Exception as exc:
            return {"ok": False, "error": f"Could not open folder picker: {exc}"}

    # --- Auth ---

    def check_session(self) -> Dict[str, Any]:
        return self.engine.check_session_status()

    def login_send_code(self, phone: str) -> Dict[str, Any]:
        try:
            return {"ok": True, **self.engine.start_login(phone)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def login_verify_otp(self, code: str) -> Dict[str, Any]:
        try:
            return {"ok": True, **self.engine.complete_login_otp(code)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def login_verify_password(self, password: str) -> Dict[str, Any]:
        try:
            return {"ok": True, **self.engine.complete_login_password(password)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def logout_session(self) -> Dict[str, Any]:
        try:
            return self.engine.logout_session()
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def wipe_credentials(self) -> Dict[str, Any]:
        try:
            res = self.engine.wipe_all_secrets()
            res["config"] = self.store.load()
            res["meta"] = self.store.metadata()
            return res
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    # --- In-app updates ---

    def check_for_updates(self) -> Dict[str, Any]:
        return updater.check_for_updates(APP_VERSION)

    def install_update(self, download_url: str, expected_sha256: str = "") -> Dict[str, Any]:
        res = updater.download_and_launch_update(
            download_url=download_url,
            app_version=APP_VERSION,
            expected_sha256=expected_sha256,
        )
        if res.get("ok") and self._window is not None:
            # Close gracefully shortly after installer launches so files unlock cleanly
            import threading

            def _close_later() -> None:
                try:
                    self._window.destroy()
                except Exception:
                    pass

            threading.Timer(1.2, _close_later).start()
        return res

    # --- Download control & telemetry ---

    def get_snapshot(self) -> Dict[str, Any]:
        return self.engine.get_snapshot()

    def start_download(
        self,
        channels_text: str,
        from_id: Optional[str] = None,
        to_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        try:
            lines = [ln.strip() for ln in str(channels_text).replace(",", "\n").splitlines() if ln.strip()]
            f_id = int(from_id) if (from_id is not None and str(from_id).strip() != "") else None
            t_id = int(to_id) if (to_id is not None and str(to_id).strip() != "") else None
            return self.engine.start_download(lines, from_id=f_id, to_id=t_id)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def toggle_pause(self) -> Dict[str, Any]:
        return self.engine.toggle_pause()

    def stop_download(self) -> Dict[str, Any]:
        return self.engine.stop_download()

    def clear_logs(self) -> Dict[str, Any]:
        self.engine.clear_logs()
        return {"ok": True}

    def export_logs(self) -> Dict[str, Any]:
        try:
            snap = self.engine.get_snapshot()
            lines = [f"[{e['time']}] [{e['level'].upper()}] {e['message']}" for e in snap["logs"]]
            text = "\n".join(lines) + "\n"
            out = self.store.data_dir / "shelfline-activity.log"
            out.write_text(text, encoding="utf-8")
            return {"ok": True, "path": str(out)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    # --- Library ---

    def scan_library(self) -> Dict[str, Any]:
        output_dir = self.store.resolve_output_dir()
        return scan_library(output_dir)

    def read_manifest(self, manifest_path: str) -> Dict[str, Any]:
        try:
            return {"ok": True, **read_manifest_preview(manifest_path)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    # --- External & source links ---

    def open_folder(self, path_str: str) -> Dict[str, Any]:
        try:
            target = Path(path_str)
            if not target.exists():
                target.mkdir(parents=True, exist_ok=True)
            _open_in_os(target)
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def open_output_dir(self) -> Dict[str, Any]:
        return self.open_folder(str(self.store.resolve_output_dir()))

    def open_data_dir(self) -> Dict[str, Any]:
        return self.open_folder(str(self.store.data_dir))

    def open_url(self, url: str) -> Dict[str, Any]:
        allowed_prefixes = ("https://github.com/", "https://my.telegram.org/")
        if not any(url.startswith(p) for p in allowed_prefixes):
            return {"ok": False, "error": "Unsupported external URL."}
        try:
            webbrowser.open(url)
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def open_github(self) -> Dict[str, Any]:
        return self.open_url(GITHUB_REPO_URL)

    def open_source_file(self, file_id: str, mode: str = "auto") -> Dict[str, Any]:
        """Open a repository source file locally (editor/default app) or on GitHub."""
        files = self.store.build_source_files()
        match = next((f for f in files if f["id"] == file_id), None)
        if not match:
            return {"ok": False, "error": "Unknown source file."}
        if mode == "github" or not match["local_exists"]:
            return self.open_url(match["github_url"])
        try:
            target = Path(match["local_path"])
            if mode == "reveal" and os.name == "nt":
                subprocess.Popen(["explorer", "/select,", str(target)])
            else:
                _open_in_os(target)
            return {"ok": True, "opened": str(target)}
        except Exception:
            return self.open_url(match["github_url"])

    def open_repo_root(self) -> Dict[str, Any]:
        if self.store.repo_root is not None:
            return self.open_folder(str(self.store.repo_root))
        return self.open_github()
