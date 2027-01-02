"""Shelfline for Windows — desktop launcher using Microsoft Edge WebView2."""
from __future__ import annotations

import sys
from pathlib import Path

# Allow running directly as `python desktop/app.py` from repo root.
_DESKTOP_DIR = Path(__file__).resolve().parent
if str(_DESKTOP_DIR) not in sys.path:
    sys.path.insert(0, str(_DESKTOP_DIR))

import webview  # noqa: E402
from backend.api import ShelflineAPI  # noqa: E402
from backend.config_store import DEFAULT_THEME, THEME_BG_COLORS, get_icon_path, get_ui_dir  # noqa: E402
from backend.tray import SystemTray  # noqa: E402


def main() -> None:
    api = ShelflineAPI()
    ui_index = get_ui_dir() / "index.html"
    icon_path = get_icon_path()
    theme = api.store.load().get("SHELFLINE_THEME", DEFAULT_THEME)
    bg_color = THEME_BG_COLORS.get(theme, THEME_BG_COLORS[DEFAULT_THEME])
    state = {"exiting": False, "notified_tray": False}

    window = webview.create_window(
        title="Shelfline — Offline Study Archiver",
        url=ui_index.as_uri(),
        js_api=api,
        width=1180,
        height=760,
        min_size=(940, 640),
        background_color=bg_color,
        text_select=True,
    )
    api.attach_window(window)

    def _show_window() -> None:
        try:
            window.show()
            window.restore()
        except Exception:
            pass

    def _toggle_pause() -> None:
        api.engine.toggle_pause()

    def _pause_menu_label() -> str | None:
        snap = api.engine.get_snapshot()
        st = snap.get("status", "idle")
        if st in {"connecting", "scanning", "downloading"}:
            return "Pause Download"
        if st == "paused":
            return "Resume Download"
        return None

    def _quit_app() -> None:
        state["exiting"] = True
        tray.stop()
        try:
            window.destroy()
        except Exception:
            pass

    tray = SystemTray(
        icon_path=icon_path,
        tooltip="Shelfline — Offline Study Archiver",
        on_show=_show_window,
        on_toggle_pause=_toggle_pause,
        on_quit=_quit_app,
        get_pause_label=_pause_menu_label,
    )
    tray.start()
    api.attach_tray(tray)

    def _on_closing() -> bool:
        if state["exiting"]:
            return True
        cfg = api.store.load()
        if cfg.get("SHELFLINE_MINIMIZE_TO_TRAY", True) and tray.active:
            try:
                window.hide()
                if not state["notified_tray"]:
                    state["notified_tray"] = True
                    snap = api.engine.get_snapshot()
                    note = (
                        "Download continues in the background. Right-click the tray icon to quit."
                        if snap.get("status") in {"connecting", "scanning", "downloading", "paused"}
                        else "Minimized to the system tray. Click the icon to restore."
                    )
                    tray.show_notification("Shelfline", note, level="info")
                return False
            except Exception:
                return True
        return True

    window.events.closing += _on_closing

    start_kwargs = {"gui": "edgechromium", "debug": False}
    if icon_path is not None:
        start_kwargs["icon"] = str(icon_path)
    try:
        webview.start(**start_kwargs)
    finally:
        state["exiting"] = True
        tray.stop()


if __name__ == "__main__":
    main()
