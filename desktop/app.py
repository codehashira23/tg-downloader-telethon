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


def main() -> None:
    api = ShelflineAPI()
    ui_index = get_ui_dir() / "index.html"
    icon_path = get_icon_path()
    theme = api.store.load().get("SHELFLINE_THEME", DEFAULT_THEME)
    bg_color = THEME_BG_COLORS.get(theme, THEME_BG_COLORS[DEFAULT_THEME])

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

    start_kwargs = {"gui": "edgechromium", "debug": False}
    if icon_path is not None:
        start_kwargs["icon"] = str(icon_path)
    webview.start(**start_kwargs)


if __name__ == "__main__":
    main()
