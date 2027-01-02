# -*- mode: python ; coding: utf-8 -*-
from pathlib import Path
from PyInstaller.utils.hooks import collect_all

desktop_dir = Path(SPECPATH).resolve()
repo_root = desktop_dir.parent

datas = [
    (str(desktop_dir / "ui"), "ui"),
    (str(desktop_dir / "assets"), "assets"),
]
binaries = []
hiddenimports = [
    "tg_downloader",
    "cryptg",
    "dotenv",
    "rich",
    "rich.progress",
    "tqdm",
    "telethon",
    "telethon.sessions",
    "keyring",
    "keyring.backends",
    "keyring.backends.Windows",
    "backend",
    "backend.api",
    "backend.config_store",
    "backend.engine",
    "backend.index_generator",
    "backend.library",
    "backend.naming",
    "backend.secure_store",
    "backend.tray",
    "backend.updater",
    "webview.platforms.edgechromium",
    "webview.platforms.winforms",
]

for pkg in ("webview", "cryptg", "keyring"):
    tmp_ret = collect_all(pkg)
    datas += tmp_ret[0]
    binaries += tmp_ret[1]
    hiddenimports += tmp_ret[2]

a = Analysis(
    [str(desktop_dir / "app.py")],
    pathex=[str(desktop_dir), str(repo_root)],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["torch", "torchvision", "torchaudio", "tensorflow", "matplotlib", "scipy", "pandas", "numpy", "cv2", "PIL.ImageTk", "pytest"],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="Shelfline",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
    icon=str(desktop_dir / "assets" / "shelfline.ico"),
)
