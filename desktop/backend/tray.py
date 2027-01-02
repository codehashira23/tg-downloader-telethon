"""Zero-dependency Windows System Tray icon & native notification helper.

Uses Win32 `Shell_NotifyIconW` via `ctypes` so Shelfline can minimize to the
system tray, offer a Show / Pause / Quit context menu, and display native
Windows notifications when download batches finish — with no extra pip packages
required. Degrades gracefully to a no-op stub on non-Windows platforms.
"""
from __future__ import annotations

import os
import threading
from pathlib import Path
from typing import Callable, Optional

if os.name == "nt":
    import ctypes
    from ctypes import wintypes

    user32 = ctypes.windll.user32
    shell32 = ctypes.windll.shell32
    kernel32 = ctypes.windll.kernel32

    WM_DESTROY = 0x0002
    WM_CLOSE = 0x0010
    WM_COMMAND = 0x0111
    WM_USER = 0x0400
    WM_TRAYICON = WM_USER + 20

    WM_LBUTTONUP = 0x0202
    WM_LBUTTONDBLCLK = 0x0203
    WM_RBUTTONUP = 0x0205

    NIF_MESSAGE = 0x00000001
    NIF_ICON = 0x00000002
    NIF_TIP = 0x00000004
    NIF_INFO = 0x00000010

    NIM_ADD = 0x00000000
    NIM_MODIFY = 0x00000001
    NIM_DELETE = 0x00000002

    NIIF_INFO = 0x00000001
    NIIF_WARNING = 0x00000002
    NIIF_ERROR = 0x00000003

    IMAGE_ICON = 1
    LR_LOADFROMFILE = 0x0010
    LR_DEFAULTSIZE = 0x0040
    IDI_APPLICATION = 32512

    MF_STRING = 0x0000
    MF_SEPARATOR = 0x0800
    TPM_BOTTOMALIGN = 0x0020
    TPM_LEFTALIGN = 0x0000
    TPM_RIGHTBUTTON = 0x0002

    CMD_SHOW = 1001
    CMD_TOGGLE_PAUSE = 1002
    CMD_QUIT = 1003

    LRESULT = ctypes.c_ssize_t
    WNDPROC = ctypes.WINFUNCTYPE(LRESULT, wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)

    class WNDCLASSW(ctypes.Structure):
        _fields_ = [
            ("style", wintypes.UINT),
            ("lpfnWndProc", WNDPROC),
            ("cbClsExtra", ctypes.c_int),
            ("cbWndExtra", ctypes.c_int),
            ("hInstance", wintypes.HINSTANCE),
            ("hIcon", wintypes.HICON),
            ("hCursor", wintypes.HANDLE),
            ("hbrBackground", wintypes.HBRUSH),
            ("lpszMenuName", wintypes.LPCWSTR),
            ("lpszClassName", wintypes.LPCWSTR),
        ]

    class NOTIFYICONDATAW(ctypes.Structure):
        _fields_ = [
            ("cbSize", wintypes.DWORD),
            ("hWnd", wintypes.HWND),
            ("uID", wintypes.UINT),
            ("uFlags", wintypes.UINT),
            ("uCallbackMessage", wintypes.UINT),
            ("hIcon", wintypes.HICON),
            ("szTip", wintypes.WCHAR * 128),
            ("dwState", wintypes.DWORD),
            ("dwStateMask", wintypes.DWORD),
            ("szInfo", wintypes.WCHAR * 256),
            ("uTimeoutOrVersion", wintypes.UINT),
            ("szInfoTitle", wintypes.WCHAR * 64),
            ("dwInfoFlags", wintypes.DWORD),
        ]

    # Explicit 64-bit safe prototypes
    user32.DefWindowProcW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    user32.DefWindowProcW.restype = LRESULT
    user32.RegisterClassW.argtypes = [ctypes.POINTER(WNDCLASSW)]
    user32.RegisterClassW.restype = wintypes.ATOM
    user32.CreateWindowExW.argtypes = [
        wintypes.DWORD, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.DWORD,
        ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int,
        wintypes.HWND, wintypes.HMENU, wintypes.HINSTANCE, wintypes.LPVOID,
    ]
    user32.CreateWindowExW.restype = wintypes.HWND
    user32.LoadImageW.argtypes = [wintypes.HINSTANCE, wintypes.LPCWSTR, wintypes.UINT, ctypes.c_int, ctypes.c_int, wintypes.UINT]
    user32.LoadImageW.restype = wintypes.HANDLE
    user32.LoadIconW.argtypes = [wintypes.HINSTANCE, wintypes.LPCWSTR]
    user32.LoadIconW.restype = wintypes.HICON
    user32.DestroyIcon.argtypes = [wintypes.HICON]
    user32.DestroyIcon.restype = wintypes.BOOL
    user32.UnregisterClassW.argtypes = [wintypes.LPCWSTR, wintypes.HINSTANCE]
    user32.UnregisterClassW.restype = wintypes.BOOL
    user32.PostMessageW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    user32.PostMessageW.restype = wintypes.BOOL
    user32.CreatePopupMenu.restype = wintypes.HMENU
    user32.AppendMenuW.argtypes = [wintypes.HMENU, wintypes.UINT, ctypes.c_size_t, wintypes.LPCWSTR]
    user32.TrackPopupMenu.argtypes = [wintypes.HMENU, wintypes.UINT, ctypes.c_int, ctypes.c_int, ctypes.c_int, wintypes.HWND, ctypes.c_void_p]
    user32.DestroyMenu.argtypes = [wintypes.HMENU]
    user32.SetForegroundWindow.argtypes = [wintypes.HWND]
    user32.GetCursorPos.argtypes = [ctypes.POINTER(wintypes.POINT)]
    user32.GetMessageW.argtypes = [ctypes.POINTER(wintypes.MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT]
    user32.TranslateMessage.argtypes = [ctypes.POINTER(wintypes.MSG)]
    user32.DispatchMessageW.argtypes = [ctypes.POINTER(wintypes.MSG)]
    user32.PostQuitMessage.argtypes = [ctypes.c_int]
    user32.DestroyWindow.argtypes = [wintypes.HWND]
    shell32.Shell_NotifyIconW.argtypes = [wintypes.DWORD, ctypes.POINTER(NOTIFYICONDATAW)]
    shell32.Shell_NotifyIconW.restype = wintypes.BOOL
    kernel32.GetModuleHandleW.argtypes = [wintypes.LPCWSTR]
    kernel32.GetModuleHandleW.restype = wintypes.HMODULE


class SystemTray:
    """Thread-safe Windows system tray controller."""

    def __init__(
        self,
        icon_path: Optional[Path] = None,
        tooltip: str = "Shelfline — Offline Study Archiver",
        on_show: Optional[Callable[[], None]] = None,
        on_toggle_pause: Optional[Callable[[], None]] = None,
        on_quit: Optional[Callable[[], None]] = None,
        get_pause_label: Optional[Callable[[], Optional[str]]] = None,
    ) -> None:
        self.icon_path = icon_path
        self._tooltip = str(tooltip)[:127]
        self._on_show = on_show
        self._on_toggle_pause = on_toggle_pause
        self._on_quit = on_quit
        self._get_pause_label = get_pause_label

        self._thread: Optional[threading.Thread] = None
        self._ready = threading.Event()
        self._hwnd: int = 0
        self._hicon: int = 0
        self._owns_icon = False
        self._active = False
        self._wndproc_ref: Optional[object] = None
        self._lock = threading.Lock()
        self._class_name = f"ShelflineTrayWnd_{id(self)}"

    @property
    def active(self) -> bool:
        return self._active

    def start(self) -> bool:
        if os.name != "nt":
            return False
        with self._lock:
            if self._thread is not None and self._thread.is_alive():
                return self._active
            self._ready.clear()
            self._thread = threading.Thread(target=self._run, name="ShelflineTray", daemon=True)
            self._thread.start()
        self._ready.wait(timeout=3.0)
        return self._active

    def _make_nid(self, flags: int) -> "NOTIFYICONDATAW":
        nid = NOTIFYICONDATAW()
        nid.cbSize = ctypes.sizeof(NOTIFYICONDATAW)
        nid.hWnd = self._hwnd
        nid.uID = 1
        nid.uFlags = flags
        nid.uCallbackMessage = WM_TRAYICON
        nid.hIcon = self._hicon
        nid.szTip = self._tooltip[:127]
        return nid

    def _show_context_menu(self) -> None:
        menu = user32.CreatePopupMenu()
        if not menu:
            return
        try:
            user32.AppendMenuW(menu, MF_STRING, CMD_SHOW, "Show Shelfline")
            pause_label = self._get_pause_label() if self._get_pause_label else None
            if pause_label:
                user32.AppendMenuW(menu, MF_STRING, CMD_TOGGLE_PAUSE, pause_label)
            user32.AppendMenuW(menu, MF_SEPARATOR, 0, None)
            user32.AppendMenuW(menu, MF_STRING, CMD_QUIT, "Quit Shelfline")

            pt = wintypes.POINT()
            user32.GetCursorPos(ctypes.byref(pt))
            user32.SetForegroundWindow(self._hwnd)
            user32.TrackPopupMenu(
                menu,
                TPM_BOTTOMALIGN | TPM_LEFTALIGN | TPM_RIGHTBUTTON,
                pt.x,
                pt.y,
                0,
                self._hwnd,
                None,
            )
            user32.PostMessageW(self._hwnd, 0, 0, 0)
        finally:
            user32.DestroyMenu(menu)

    def _dispatch_async(self, fn: Optional[Callable[[], None]]) -> None:
        if fn is None:
            return
        threading.Thread(target=self._safe_call, args=(fn,), daemon=True).start()

    @staticmethod
    def _safe_call(fn: Callable[[], None]) -> None:
        try:
            fn()
        except Exception:
            pass

    def _run(self) -> None:
        try:
            hinst = kernel32.GetModuleHandleW(None)

            def wnd_proc(hwnd: int, msg: int, wparam: int, lparam: int) -> int:
                if msg == WM_TRAYICON:
                    event = lparam & 0xFFFF
                    if event in (WM_LBUTTONUP, WM_LBUTTONDBLCLK):
                        self._dispatch_async(self._on_show)
                        return 0
                    if event == WM_RBUTTONUP:
                        self._show_context_menu()
                        return 0
                elif msg == WM_COMMAND:
                    cmd = wparam & 0xFFFF
                    if cmd == CMD_SHOW:
                        self._dispatch_async(self._on_show)
                    elif cmd == CMD_TOGGLE_PAUSE:
                        self._dispatch_async(self._on_toggle_pause)
                    elif cmd == CMD_QUIT:
                        self._dispatch_async(self._on_quit)
                    return 0
                elif msg == WM_CLOSE:
                    user32.DestroyWindow(hwnd)
                    return 0
                elif msg == WM_DESTROY:
                    try:
                        nid = self._make_nid(0)
                        shell32.Shell_NotifyIconW(NIM_DELETE, ctypes.byref(nid))
                    except Exception:
                        pass
                    user32.PostQuitMessage(0)
                    return 0
                return user32.DefWindowProcW(hwnd, msg, wparam, lparam)

            self._wndproc_ref = WNDPROC(wnd_proc)
            wc = WNDCLASSW()
            wc.lpfnWndProc = self._wndproc_ref
            wc.hInstance = hinst
            wc.lpszClassName = self._class_name
            user32.RegisterClassW(ctypes.byref(wc))

            hwnd = user32.CreateWindowExW(
                0, self._class_name, "ShelflineTray", 0,
                0, 0, 0, 0, None, None, hinst, None,
            )
            if not hwnd:
                self._ready.set()
                return
            self._hwnd = hwnd

            hicon = None
            self._owns_icon = False
            if self.icon_path is not None and self.icon_path.is_file():
                hicon = user32.LoadImageW(
                    None, str(self.icon_path), IMAGE_ICON, 0, 0, LR_LOADFROMFILE | LR_DEFAULTSIZE
                )
                if hicon:
                    self._owns_icon = True
            if not hicon:
                hicon = user32.LoadIconW(None, ctypes.cast(IDI_APPLICATION, wintypes.LPCWSTR))
            self._hicon = hicon or 0

            nid = self._make_nid(NIF_MESSAGE | NIF_ICON | NIF_TIP)
            ok = bool(shell32.Shell_NotifyIconW(NIM_ADD, ctypes.byref(nid)))
            self._active = ok
            self._ready.set()
            if not ok:
                user32.DestroyWindow(hwnd)
                return

            msg_struct = wintypes.MSG()
            while user32.GetMessageW(ctypes.byref(msg_struct), None, 0, 0) > 0:
                user32.TranslateMessage(ctypes.byref(msg_struct))
                user32.DispatchMessageW(ctypes.byref(msg_struct))
        except Exception:
            self._active = False
            self._ready.set()
        finally:
            self._active = False
            self._hwnd = 0
            if os.name == "nt":
                if self._owns_icon and self._hicon:
                    try:
                        user32.DestroyIcon(self._hicon)
                    except Exception:
                        pass
                self._hicon = 0
                self._owns_icon = False
                try:
                    user32.UnregisterClassW(self._class_name, kernel32.GetModuleHandleW(None))
                except Exception:
                    pass

    def update_tooltip(self, text: str) -> None:
        self._tooltip = str(text or "Shelfline")[:127]
        if os.name != "nt" or not self._active or not self._hwnd:
            return
        try:
            nid = self._make_nid(NIF_TIP)
            shell32.Shell_NotifyIconW(NIM_MODIFY, ctypes.byref(nid))
        except Exception:
            pass

    def show_notification(self, title: str, message: str, level: str = "info") -> bool:
        """Show a native Windows notification balloon/toast via the tray icon."""
        if os.name != "nt" or not self._active or not self._hwnd:
            return False
        try:
            nid = self._make_nid(NIF_INFO)
            nid.szInfoTitle = str(title or "Shelfline")[:63]
            nid.szInfo = str(message or "")[:255]
            flag_map = {"info": NIIF_INFO, "warning": NIIF_WARNING, "error": NIIF_ERROR}
            nid.dwInfoFlags = flag_map.get(level, NIIF_INFO)
            return bool(shell32.Shell_NotifyIconW(NIM_MODIFY, ctypes.byref(nid)))
        except Exception:
            return False

    def stop(self) -> None:
        if os.name != "nt":
            return
        hwnd = self._hwnd
        if hwnd:
            try:
                user32.PostMessageW(hwnd, WM_CLOSE, 0, 0)
            except Exception:
                pass
        thread = self._thread
        if thread is not None and thread.is_alive() and threading.current_thread() is not thread:
            thread.join(timeout=2.0)
        self._active = False
