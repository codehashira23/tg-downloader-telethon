"""pywebview JS <-> Python API bridge for Shelfline Windows desktop app."""
from __future__ import annotations

import os
import subprocess
import threading
import webbrowser
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend import analytics as analytics_mod
from backend import index_generator, naming, updater
from backend.config_store import (
    APP_VERSION,
    AVAILABLE_THEMES,
    GITHUB_REPO_URL,
    SPEED_PRESETS,
    ConfigStore,
)
from backend.engine import DesktopEngine
from backend.library import read_manifest_preview, scan_library, verify_manifest


def _open_in_os(target: Path) -> None:
    if os.name == "nt":
        os.startfile(str(target))  # type: ignore[attr-defined]
    else:
        subprocess.Popen(["xdg-open", str(target)])


class ShelflineAPI:
    def __init__(self) -> None:
        self.store = ConfigStore()
        self._tray: Any = None
        self._last_update_result: Optional[Dict[str, Any]] = None
        self.engine = DesktopEngine(self.store, on_batch_complete=self._handle_batch_complete)
        self._window: Any = None
        self._browse_lock = threading.Lock()
        cfg=self.store.load()
        self.analytics=analytics_mod.Analytics(enabled=bool(cfg.get('SHELFLINE_ANALYTICS_OPT_IN',False)),app_version=APP_VERSION)
        self.analytics.capture('app_opened')

    def attach_window(self, window: Any) -> None:
        self._window = window

    def attach_tray(self, tray: Any) -> None:
        self._tray = tray

    def _handle_batch_complete(self, summary: Dict[str, Any]) -> None:
        failed=int(summary.get('failed',0) or 0)
        self.analytics.capture('download_failed' if summary.get('status')=='error' or failed else 'download_completed',{'file_count':int(summary.get('completed',summary.get('done',0)) or 0),'status':str(summary.get('status','done'))})
        cfg = self.store.load()
        if not cfg.get("SHELFLINE_NOTIFY_ON_COMPLETE", True):
            return
        if self._tray is None or not getattr(self._tray, "active", False):
            return
        status = summary.get("status", "done")
        if status == "error":
            title = "Shelfline — Archive Error"
            level = "error"
            msg = str(summary.get("message") or "A download error occurred.")
        else:
            failed = int(summary.get("failed", 0) or 0)
            title = "Shelfline — Archive Complete" if failed == 0 else "Shelfline — Finished with Errors"
            level = "info" if failed == 0 else "warning"
            msg = str(summary.get("message") or "Batch finished.")
        self._tray.show_notification(title, msg, level=level)

    # --- Initial state & settings ---

    def _meta_with_runtime(self) -> Dict[str, Any]:
        meta = self.store.metadata()
        meta["tray_available"] = bool(self._tray is not None and getattr(self._tray, "active", False))
        return meta

    def get_bootstrap(self) -> Dict[str, Any]:
        return {
            "config": self.store.load(),
            "meta": self._meta_with_runtime(),
            "snapshot": self.engine.get_snapshot(),
            "cached_update": self._last_update_result,
        }

    def get_config(self) -> Dict[str, Any]:
        return {
            "config": self.store.load(),
            "meta": self._meta_with_runtime(),
        }

    def save_config(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        try:
            saved = self.store.save(updates)
            if "TG_MAX_SPEED_MBPS" in updates:
                self.engine.set_speed_limit_mbps(float(saved.get("TG_MAX_SPEED_MBPS", 0.0)))
            meta = self._meta_with_runtime()
            self.engine.log("info", f"Settings saved ({meta['credential_storage']}).")
            return {"ok": True, "config": saved, "meta": meta}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def set_preference(self, key: str, value: Any) -> Dict[str, Any]:
        allowed = {
            "SHELFLINE_CHECK_UPDATES_ON_LAUNCH",
            "SHELFLINE_MINIMIZE_TO_TRAY",
            "SHELFLINE_NOTIFY_ON_COMPLETE",
            "SHELFLINE_ANALYTICS_OPT_IN",
            "TG_GROUP_BY_TOPIC",
        }
        if key not in allowed:
            return {"ok": False, "error": f"Unsupported preference key: {key}"}
        try:
            saved = self.store.save({key: value})
            if key=='SHELFLINE_ANALYTICS_OPT_IN': self.analytics.enabled=bool(value)
            return {"ok": True, "key": key, "value": saved.get(key)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def set_speed_limit(self, mbps: Any) -> Dict[str, Any]:
        try:
            val = float(mbps or 0.0)
            saved = self.store.save({"TG_MAX_SPEED_MBPS": val})
            applied = self.engine.set_speed_limit_mbps(float(saved.get("TG_MAX_SPEED_MBPS", 0.0)))
            return {"ok": True, "limit_mbps": applied}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def preview_naming(
        self,
        folder_template: str = "",
        filename_template: str = "",
        group_by_topic: bool = False,
    ) -> Dict[str, Any]:
        try:
            f_tpl = naming.validate_template(folder_template, allow_slashes=True, fallback="")
            fn_tpl = (
                naming.validate_template(
                    filename_template,
                    allow_slashes=False,
                    fallback=naming.DEFAULT_FILENAME_TEMPLATE,
                )
                or naming.DEFAULT_FILENAME_TEMPLATE
            )
            return naming.preview_naming(
                folder_template=f_tpl,
                filename_template=fn_tpl,
                group_by_topic=bool(group_by_topic),
            )
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def minimize_to_tray(self) -> Dict[str, Any]:
        if self._tray is None or not getattr(self._tray, "active", False):
            return {"ok": False, "error": "System tray is unavailable."}
        if self._window is None:
            return {"ok": False, "error": "Window is not attached."}
        try:
            self._window.hide()
            return {"ok": True}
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
                "TG_MAX_SPEED_MBPS": 0.0,
                "TG_FOLDER_TEMPLATE_PRESET": naming.DEFAULT_FOLDER_PRESET,
                "TG_FOLDER_TEMPLATE": naming.DEFAULT_FOLDER_TEMPLATE,
                "TG_FILENAME_TEMPLATE_PRESET": naming.DEFAULT_FILENAME_PRESET,
                "TG_FILENAME_TEMPLATE": naming.DEFAULT_FILENAME_TEMPLATE,
                "TG_GROUP_BY_TOPIC": False,
                "SHELFLINE_CHECK_UPDATES_ON_LAUNCH": cfg.get("SHELFLINE_CHECK_UPDATES_ON_LAUNCH", True),
                "SHELFLINE_MINIMIZE_TO_TRAY": cfg.get("SHELFLINE_MINIMIZE_TO_TRAY", True),
                "SHELFLINE_NOTIFY_ON_COMPLETE": cfg.get("SHELFLINE_NOTIFY_ON_COMPLETE", True),
            }
        )
        return self.save_config(balanced)

    def browse_output_dir(self) -> Dict[str, Any]:
        """Open a reliable native Windows folder picker that supports external drives & creating new folders."""
        if not self._browse_lock.acquire(blocking=False):
            return {"ok": False, "cancelled": True}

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
        finally:
            self._browse_lock.release()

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
            res["meta"] = self._meta_with_runtime()
            return res
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    # --- In-app updates ---

    def check_for_updates(self, silent: bool = False) -> Dict[str, Any]:
        res = updater.check_for_updates(APP_VERSION)
        if res.get("ok"):
            self._last_update_result = res
        elif not silent:
            self._last_update_result = res
        return res

    def get_cached_update(self) -> Dict[str, Any]:
        return {"ok": True, "result": self._last_update_result}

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

    # --- Joined Channels Browser ---

    def list_joined_channels(self) -> Dict[str, Any]:
        return self.engine.list_joined_dialogs()

    # --- Download control & telemetry ---

    def get_snapshot(self) -> Dict[str, Any]:
        snap = self.engine.get_snapshot()
        if self._tray is not None and getattr(self._tray, "active", False):
            st = snap.get("status", "idle")
            if st in {"downloading", "scanning", "connecting"}:
                tip = f"Shelfline — {snap.get('speed_mbps', 0):.1f} MB/s · {snap.get('progress_pct', 0):.0f}%"
            elif st == "paused":
                tip = "Shelfline — Paused"
            else:
                tip = "Shelfline — Offline Study Archiver"
            self._tray.update_tooltip(tip)
        return snap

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

    def verify_manifest(self, manifest_path: str, mark_issues_pending: bool = False) -> Dict[str, Any]:
        try:
            return {"ok": True, **verify_manifest(manifest_path, mark_issues_pending=bool(mark_issues_pending))}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def retry_manifest_items(self, manifest_path: str, channel_override: str = "") -> Dict[str, Any]:
        try:
            return self.engine.retry_manifest_issues(manifest_path, channel_override=channel_override)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def generate_channel_index(self, folder_path: str, open_after: bool = False) -> Dict[str, Any]:
        try:
            folder = Path(folder_path)
            out_path = index_generator.generate_channel_index(folder)
            if open_after:
                _open_in_os(out_path)
            return {"ok": True, "path": str(out_path)}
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
