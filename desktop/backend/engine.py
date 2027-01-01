"""Async Telethon engine wrapper for the Shelfline Windows desktop app.

Reuses core parsing, filename safety, manifest resume, multipart streaming,
and FloodWait logic directly from the root `tg_downloader.py` module.
"""
from __future__ import annotations

import asyncio
import shutil
import sys
import threading
import time
from collections import deque
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Deque, Dict, List, Optional

from backend import secure_store
from backend.config_store import ConfigStore, detect_repo_root

# Ensure tg_downloader.py is importable both from source and frozen builds.
_repo = detect_repo_root()
if _repo is not None and str(_repo) not in sys.path:
    sys.path.insert(0, str(_repo))

import tg_downloader as core  # noqa: E402
from telethon import TelegramClient  # noqa: E402
from telethon.errors import FloodWaitError, RPCError, SessionPasswordNeededError  # noqa: E402
from telethon.network.connection.tcpabridged import ConnectionTcpAbridged  # noqa: E402
from telethon.sessions import StringSession  # noqa: E402


def _now_hms() -> str:
    return datetime.now().strftime("%H:%M:%S")


def _build_core_settings(store: ConfigStore, cfg: Dict[str, Any]) -> core.Settings:
    api_id_raw = str(cfg.get("TG_API_ID", "")).strip()
    api_hash = str(cfg.get("TG_API_HASH", "")).strip()
    if not api_id_raw or not api_hash:
        raise ValueError(
            "API credentials are missing. Open Settings → Account & API and add TG_API_ID and TG_API_HASH."
        )
    try:
        api_id = int(api_id_raw)
    except ValueError as exc:
        raise ValueError("TG_API_ID must be a numeric integer.") from exc

    session_path = store.resolve_session_path(cfg)
    # Telethon appends .session automatically, so pass path without suffix
    session_base = str(session_path.with_suffix(""))
    output_dir = store.resolve_output_dir(cfg)
    conc = max(1, int(cfg.get("TG_MAX_GLOBAL_DOWNLOADS") or cfg.get("TG_CONCURRENCY") or 2))

    return core.Settings(
        api_id=api_id,
        api_hash=api_hash,
        session_name=session_base,
        output_dir=output_dir,
        concurrency=conc,
        max_retries=max(0, int(cfg.get("TG_MAX_RETRIES", 5))),
        download_delay=max(0.0, float(cfg.get("TG_DOWNLOAD_DELAY", 0.0))),
        request_size_bytes=max(65536, int(cfg.get("TG_REQUEST_SIZE_BYTES", 2097152))),
        manifest_flush_files=max(1, int(cfg.get("TG_MANIFEST_FLUSH_FILES", 20))),
        manifest_flush_seconds=max(5, int(cfg.get("TG_MANIFEST_FLUSH_SECONDS", 30))),
        progress_update_sec=max(0.5, float(cfg.get("TG_PROGRESS_UPDATE_SEC", 1.0))),
        enable_multipart=bool(cfg.get("TG_ENABLE_MULTIPART", True)),
        part_size_bytes=max(1024 * 1024, int(cfg.get("TG_PART_SIZE_MB", 8)) * 1024 * 1024),
        max_parallel_parts=max(1, int(cfg.get("TG_MAX_PARALLEL_PARTS", 4))),
        merge_buffer_bytes=max(1024 * 1024, int(cfg.get("TG_MERGE_BUFFER_MB", 16)) * 1024 * 1024),
    )


def _make_metered_connection(on_wire_bytes: Callable[[int], None]) -> type:
    """ConnectionTcpAbridged subclass that counts raw incoming TCP socket bytes in real time."""

    class _MeteredTcpAbridged(ConnectionTcpAbridged):
        async def _connect(self, timeout: Any = None, ssl: Any = None) -> None:
            await super()._connect(timeout=timeout, ssl=ssl)
            reader = getattr(self, "_reader", None)
            if reader is not None and hasattr(reader, "feed_data"):
                # Account for any bytes that arrived during the initial drain()
                initial_buf = getattr(reader, "_buffer", None)
                if initial_buf:
                    on_wire_bytes(len(initial_buf))
                orig_feed = reader.feed_data

                def metered_feed_data(data: Any) -> Any:
                    if data:
                        on_wire_bytes(len(data))
                    return orig_feed(data)

                reader.feed_data = metered_feed_data

    return _MeteredTcpAbridged


class _ManagedDownloader(core.TelegramBulkDownloader):
    """Subclass of core.TelegramBulkDownloader supporting instant chunk-level Pause & Stop."""

    def __init__(
        self,
        client: TelegramClient,
        settings: core.Settings,
        pause_gate: Callable[[], Any],
        is_cancelled: Callable[[], bool],
        sleep_interruptible: Callable[[float], Any],
    ) -> None:
        super().__init__(client, settings)
        self._pause_gate = pause_gate
        self._is_cancelled = is_cancelled
        self._sleep_interruptible = sleep_interruptible

    async def _download_single_stream(
        self,
        file_input: Any,
        temp_path: Path,
        expected_size: Optional[int],
        on_progress: Any,
    ) -> None:
        with temp_path.open("wb") as out_fh:
            current = 0
            async for chunk in self.client.iter_download(
                file_input,
                request_size=self.settings.request_size_bytes,
            ):
                await self._pause_gate()
                if not chunk:
                    continue
                out_fh.write(chunk)
                current += len(chunk)
                on_progress(current, int(expected_size or 0))

    async def _download_multipart(
        self,
        file_input: Any,
        temp_path: Path,
        expected_size: int,
        on_progress: Any,
    ) -> None:
        part_size = self.settings.part_size_bytes
        part_count = max(1, (expected_size + part_size - 1) // part_size)
        parts_dir = temp_path.parent / f"{temp_path.name}.parts"
        parts_dir.mkdir(parents=True, exist_ok=True)

        sem = asyncio.Semaphore(self.settings.max_parallel_parts)
        downloaded_total = 0
        total_lock = asyncio.Lock()

        async def part_worker(part_index: int) -> None:
            nonlocal downloaded_total
            async with sem:
                await self._pause_gate()
                start = part_index * part_size
                end = min(expected_size, start + part_size)
                target_len = end - start
                part_path = parts_dir / f"part{part_index:05d}.tmp"

                existing = part_path.stat().st_size if part_path.exists() else 0
                if existing > target_len:
                    part_path.unlink(missing_ok=True)
                    existing = 0

                offset = start + existing
                remaining = target_len - existing

                async with total_lock:
                    downloaded_total += existing
                    on_progress(downloaded_total, expected_size)

                part_attempt = 0
                while True:
                    await self._pause_gate()
                    try:
                        if remaining <= 0:
                            break

                        if part_path.exists():
                            current_size = part_path.stat().st_size
                            expected_part_size = offset - start
                            if current_size > expected_part_size:
                                with part_path.open("r+b") as fh:
                                    fh.truncate(expected_part_size)

                        mode = "ab" if part_path.exists() else "wb"
                        with part_path.open(mode) as part_fh:
                            async for chunk in self.client.iter_download(
                                file_input,
                                offset=offset,
                                request_size=self.settings.request_size_bytes,
                                limit=remaining,
                            ):
                                await self._pause_gate()
                                if not chunk:
                                    continue
                                if len(chunk) > remaining:
                                    chunk = chunk[:remaining]
                                part_fh.write(chunk)
                                wrote = len(chunk)
                                remaining -= wrote
                                offset += wrote
                                async with total_lock:
                                    downloaded_total += wrote
                                    on_progress(downloaded_total, expected_size)
                                if remaining <= 0:
                                    break

                        if part_path.stat().st_size == target_len:
                            break
                        raise IOError(
                            f"part size mismatch for {part_path.name}: expected {target_len}, got {part_path.stat().st_size}"
                        )
                    except asyncio.CancelledError:
                        raise
                    except (RPCError, IOError, OSError, TypeError, ValueError) as exc:
                        if self._is_cancelled():
                            raise asyncio.CancelledError() from exc
                        part_attempt += 1
                        if part_attempt > self.settings.max_retries:
                            raise exc
                        await self._sleep_interruptible(min(30, 2 ** part_attempt))

        await asyncio.gather(*(part_worker(i) for i in range(part_count)))

        await self._pause_gate()
        with temp_path.open("wb") as out_fh:
            for i in range(part_count):
                if self._is_cancelled():
                    raise asyncio.CancelledError()
                part_path = parts_dir / f"part{i:05d}.tmp"
                with part_path.open("rb") as in_fh:
                    while True:
                        buf = in_fh.read(self.settings.merge_buffer_bytes)
                        if not buf:
                            break
                        out_fh.write(buf)

        shutil.rmtree(parts_dir, ignore_errors=True)


class DesktopEngine:
    """Thread-safe controller owning a background asyncio loop for Telethon."""

    def __init__(self, store: ConfigStore) -> None:
        self.store = store
        self._lock = threading.RLock()
        self._loop = asyncio.new_event_loop()
        self._loop_thread = threading.Thread(target=self._run_loop, name="ShelflineAsyncLoop", daemon=True)
        self._loop_thread.start()

        self._active_task: Optional[Any] = None  # concurrent.futures.Future
        self._inner_task: Optional[asyncio.Task[Any]] = None  # real asyncio.Task on event loop
        self._pause_event = threading.Event()
        self._pause_event.set()  # set == running, cleared == paused
        self._pre_pause_status = "downloading"
        self._cancel_requested = False
        self._speed_bytes_ref: Optional[Dict[str, Any]] = None

        # Login state (in-memory only; never persisted or logged)
        self._auth_client: Optional[TelegramClient] = None
        self._auth_phone: str = ""
        self._auth_phone_hash: str = ""

        # Live telemetry state
        self._status = "idle"  # idle | connecting | scanning | downloading | paused | done | stopped | error
        self._message = "Ready to archive"
        self._channel_name = ""
        self._channel_index = 0
        self._channel_total = 0
        self._total_files = 0
        self._completed = 0
        self._skipped = 0
        self._failed = 0
        self._retries = 0
        self._active_workers = 0
        self._bytes_downloaded = 0
        self._total_bytes_est = 0
        self._speed_bps = 0.0
        self._wire_bps = 0.0
        self._wire_ema_bps = 0.0
        self._flood_wait_sec = 0
        self._started_at: Optional[float] = None
        self._last_error = ""

        self._active_items: Dict[int, Dict[str, Any]] = {}
        self._recent_items: Deque[Dict[str, Any]] = deque(maxlen=40)
        self._speed_history: Deque[float] = deque(maxlen=120)
        self._logs: Deque[Dict[str, str]] = deque(maxlen=250)

        self.log("info", "Shelfline engine initialized.")

    def _run_loop(self) -> None:
        asyncio.set_event_loop(self._loop)
        self._loop.run_forever()

    def _submit(self, coro: Any) -> Any:
        return asyncio.run_coroutine_threadsafe(coro, self._loop)

    def log(self, level: str, message: str) -> None:
        entry = {"time": _now_hms(), "level": level, "message": message}
        with self._lock:
            self._logs.append(entry)

    def clear_logs(self) -> None:
        with self._lock:
            self._logs.clear()

    def get_snapshot(self) -> Dict[str, Any]:
        with self._lock:
            return self._snapshot_unlocked()

    # --- Auth & session management ---

    def _resolve_telethon_session(self, settings: core.Settings, for_new_login: bool = False) -> tuple[Any, bool]:
        """Return (session_arg, use_string_session).

        Prefers encrypted StringSession stored in Windows Credential Manager (DPAPI).
        Falls back cleanly to legacy SQLite `.session` file when present.
        """
        kr_ok = secure_store.keyring_available()
        if kr_ok:
            saved_str = secure_store.get_string_session()
            if saved_str:
                return StringSession(saved_str), True
            legacy_file = Path(f"{settings.session_name}.session")
            if for_new_login or not legacy_file.is_file():
                return StringSession(), True
        return settings.session_name, False

    def _create_client(
        self,
        settings: core.Settings,
        connection: Any = ConnectionTcpAbridged,
        for_new_login: bool = False,
    ) -> tuple[TelegramClient, bool]:
        session_arg, is_string = self._resolve_telethon_session(settings, for_new_login=for_new_login)
        client = TelegramClient(
            session_arg,
            settings.api_id,
            settings.api_hash,
            connection=connection,
        )
        return client, is_string

    def check_session_status(self) -> Dict[str, Any]:
        cfg = self.store.load()
        session_path = self.store.resolve_session_path(cfg)
        kr_session_exists = secure_store.keyring_available() and secure_store.has_string_session()
        any_session_exists = kr_session_exists or session_path.is_file()
        has_creds = bool(cfg.get("TG_API_ID") and cfg.get("TG_API_HASH"))
        if not has_creds:
            return {
                "configured": False,
                "session_exists": any_session_exists,
                "authorized": False,
                "user": None,
                "reason": "Add TG_API_ID and TG_API_HASH in Settings → Account & API.",
            }
        if not any_session_exists:
            return {
                "configured": True,
                "session_exists": False,
                "authorized": False,
                "user": None,
                "reason": "No saved session yet. Sign in below to create an encrypted session.",
            }

        async def _probe() -> Dict[str, Any]:
            settings = _build_core_settings(self.store, cfg)
            client, is_string = self._create_client(settings, connection=ConnectionTcpAbridged)
            try:
                await client.connect()
                if not await client.is_user_authorized():
                    return {
                        "configured": True,
                        "session_exists": True,
                        "authorized": False,
                        "user": None,
                        "reason": "Session exists but is not signed in.",
                    }
                me = await client.get_me()
                display = " ".join(filter(None, [getattr(me, "first_name", ""), getattr(me, "last_name", "")])).strip()
                handle = f"@{me.username}" if getattr(me, "username", None) else ""
                mode = "encrypted Credential Manager" if is_string else "local .session file"
                return {
                    "configured": True,
                    "session_exists": True,
                    "authorized": True,
                    "user": {"name": display or "Authorized account", "handle": handle},
                    "reason": f"Session verified ({mode}).",
                }
            finally:
                await client.disconnect()

        try:
            return self._submit(_probe()).result(timeout=18)
        except Exception as exc:
            return {
                "configured": True,
                "session_exists": any_session_exists,
                "authorized": False,
                "user": None,
                "reason": f"Could not verify online ({exc.__class__.__name__}). Session is saved locally.",
            }

    def start_login(self, phone: str) -> Dict[str, Any]:
        phone_clean = phone.strip()
        if not phone_clean:
            raise ValueError("Enter your phone number with country code (e.g. +919876543210).")
        cfg = self.store.load()
        settings = _build_core_settings(self.store, cfg)

        async def _send_code() -> Dict[str, Any]:
            await self._close_auth_client()
            client, is_string = self._create_client(
                settings,
                connection=ConnectionTcpAbridged,
                for_new_login=True,
            )
            await client.connect()
            if await client.is_user_authorized():
                me = await client.get_me()
                if is_string:
                    secure_store.save_string_session(client.session.save())
                await client.disconnect()
                name = getattr(me, "first_name", "Account")
                return {"step": "authorized", "message": f"Already signed in as {name}."}
            sent = await client.send_code_request(phone_clean)
            self._auth_client = client
            self._auth_is_string_session = is_string
            self._auth_phone = phone_clean
            self._auth_phone_hash = sent.phone_code_hash
            self.log("info", "Login OTP requested.")
            return {"step": "otp", "message": "OTP code sent to your account. Enter it below."}

        return self._submit(_send_code()).result(timeout=25)

    def complete_login_otp(self, code: str) -> Dict[str, Any]:
        code_clean = code.strip()
        if not code_clean:
            raise ValueError("Enter the OTP code you received.")

        async def _verify() -> Dict[str, Any]:
            if self._auth_client is None:
                raise ValueError("Request an OTP code first.")
            try:
                await self._auth_client.sign_in(
                    phone=self._auth_phone,
                    code=code_clean,
                    phone_code_hash=self._auth_phone_hash,
                )
            except SessionPasswordNeededError:
                self.log("info", "Two-step verification password required.")
                return {"step": "password", "message": "Two-step verification is enabled. Enter your password."}
            me = await self._auth_client.get_me()
            if getattr(self, "_auth_is_string_session", False):
                if secure_store.save_string_session(self._auth_client.session.save()):
                    self.log("info", "Session encrypted and saved to Windows Credential Manager.")
            await self._close_auth_client()
            name = getattr(me, "first_name", "Account")
            self.log("info", f"Signed in as {name}.")
            return {"step": "authorized", "message": f"Signed in successfully as {name}."}

        return self._submit(_verify()).result(timeout=25)

    def complete_login_password(self, password: str) -> Dict[str, Any]:
        if not password:
            raise ValueError("Enter your two-step verification password.")

        async def _verify_pwd() -> Dict[str, Any]:
            if self._auth_client is None:
                raise ValueError("Start login flow again.")
            await self._auth_client.sign_in(password=password)
            me = await self._auth_client.get_me()
            if getattr(self, "_auth_is_string_session", False):
                if secure_store.save_string_session(self._auth_client.session.save()):
                    self.log("info", "Session encrypted and saved to Windows Credential Manager.")
            await self._close_auth_client()
            name = getattr(me, "first_name", "Account")
            self.log("info", f"Signed in as {name} (2FA).")
            return {"step": "authorized", "message": f"Signed in successfully as {name}."}

        return self._submit(_verify_pwd()).result(timeout=25)

    def logout_session(self) -> Dict[str, Any]:
        cfg = self.store.load()
        session_path = self.store.resolve_session_path(cfg)
        self._submit(self._close_auth_client()).result(timeout=10)
        if self.is_running():
            raise ValueError("Stop the active download before signing out.")
        secure_store.delete_string_session()
        if session_path.is_file():
            session_path.unlink(missing_ok=True)
        journal = session_path.with_suffix(".session-journal")
        journal.unlink(missing_ok=True)
        self.log("info", "Encrypted session and local session file removed.")
        return {"ok": True, "message": "Signed out and saved session wiped."}

    def wipe_all_secrets(self) -> Dict[str, Any]:
        if self.is_running():
            raise ValueError("Stop the active download before wiping credentials.")
        self.logout_session()
        secure_store.wipe_all()
        if self.store.repo_root is None:
            # Also clear any legacy plaintext API entries inside installed app .env
            self.store.save({"TG_API_ID": "", "TG_API_HASH": ""})
        self.log("info", "All saved API credentials and sessions wiped from this PC.")
        return {"ok": True, "message": "All saved API credentials and sessions wiped."}

    async def _close_auth_client(self) -> None:
        if self._auth_client is not None:
            try:
                await self._auth_client.disconnect()
            except Exception:
                pass
            self._auth_client = None
            self._auth_phone = ""
            self._auth_phone_hash = ""

    # --- Download lifecycle ---

    def is_running(self) -> bool:
        with self._lock:
            if self._inner_task is not None and not self._inner_task.done():
                return True
            if self._active_task is not None and not self._active_task.done():
                return True
            return self._status in {"connecting", "scanning", "downloading", "paused", "stopping"}

    def _is_cancelled(self) -> bool:
        return self._cancel_requested

    def _cancel_inner_on_loop(self) -> None:
        task = self._inner_task
        if task is not None and not task.done():
            task.cancel()

    async def _sleep_interruptible(self, seconds: float) -> None:
        remaining = max(0.0, float(seconds))
        while remaining > 0:
            if self._cancel_requested:
                raise asyncio.CancelledError()
            step = min(0.2, remaining)
            await asyncio.sleep(step)
            remaining -= step

    def start_download(
        self,
        channels: List[str],
        from_id: Optional[int] = None,
        to_id: Optional[int] = None,
    ) -> Dict[str, Any]:
        clean_channels = [c.strip() for c in channels if c and c.strip()]
        if not clean_channels:
            raise ValueError("Paste at least one channel link, username, or invite.")
        if self.is_running():
            raise ValueError("A download job is already running. Stop it before starting a new batch.")
        if from_id is not None and to_id is not None and from_id > to_id:
            raise ValueError("From ID cannot be greater than To ID.")

        cfg = self.store.load()
        settings = _build_core_settings(self.store, cfg)

        with self._lock:
            self._cancel_requested = False
            self._pause_event.set()
            self._status = "connecting"
            self._message = "Connecting to service…"
            self._channel_name = ""
            self._channel_index = 0
            self._channel_total = len(clean_channels)
            self._total_files = 0
            self._completed = 0
            self._skipped = 0
            self._failed = 0
            self._retries = 0
            self._active_workers = 0
            self._bytes_downloaded = 0
            self._speed_bps = 0.0
            self._wire_bps = 0.0
            self._wire_ema_bps = 0.0
            self._flood_wait_sec = 0
            self._started_at = time.monotonic()
            self._last_error = ""
            self._active_items.clear()
            self._recent_items.clear()
            self._speed_history.clear()

        self.log("info", f"Starting batch ({len(clean_channels)} channel(s)).")
        future = self._submit(self._run_batch(clean_channels, settings, from_id, to_id))
        with self._lock:
            self._active_task = future
        return {"ok": True, "message": "Download started."}

    def toggle_pause(self) -> Dict[str, Any]:
        if not self.is_running():
            return {"ok": False, "paused": False, "message": "No active download."}
        with self._lock:
            if self._cancel_requested or self._status == "stopping":
                return {"ok": False, "paused": False, "message": "Download is stopping."}
            if self._pause_event.is_set():
                self._pre_pause_status = self._status if self._status != "paused" else "downloading"
                self._pause_event.clear()
                self._status = "paused"
                self._speed_bps = 0.0
                self._wire_bps = 0.0
                self._wire_ema_bps = 0.0
                self._message = "Paused — active chunk streams frozen safely"
                self.log("info", "Download paused by user.")
                return {"ok": True, "paused": True, "snapshot": self._snapshot_unlocked()}
            else:
                self._pause_event.set()
                self._status = self._pre_pause_status or "downloading"
                if self._speed_bytes_ref is not None:
                    now_t = time.monotonic()
                    self._speed_bytes_ref["last_bytes"] = self._speed_bytes_ref["bytes"]
                    self._speed_bytes_ref["last_t"] = now_t
                    self._speed_bytes_ref["wire_samples"].clear()
                    self._speed_bytes_ref["wire_samples"].append((now_t, self._speed_bytes_ref["wire_bytes"]))
                self._message = f"Resumed {self._channel_name}" if self._channel_name else "Resumed"
                self.log("info", "Download resumed by user.")
                return {"ok": True, "paused": False, "snapshot": self._snapshot_unlocked()}

    def stop_download(self) -> Dict[str, Any]:
        with self._lock:
            running = (
                (self._inner_task is not None and not self._inner_task.done())
                or (self._active_task is not None and not self._active_task.done())
                or self._status in {"connecting", "scanning", "downloading", "paused"}
            )
            if not running:
                return {"ok": False, "message": "No active download."}
            self._cancel_requested = True
            self._pause_event.set()  # wake any paused workers immediately
            self._status = "stopping"
            self._speed_bps = 0.0
            self._message = "Stopping and flushing manifest.json…"
            fut = self._active_task
        self.log("info", "Stop requested — cancelling active transfers and flushing manifest.json.")
        # Cancel the real asyncio.Task on the event loop thread!
        self._loop.call_soon_threadsafe(self._cancel_inner_on_loop)
        # Also cancel future if coroutine hasn't started on the loop yet
        if fut is not None and not fut.done():
            fut.cancel()
        return {"ok": True, "message": "Stopping download.", "snapshot": self.get_snapshot()}

    def _snapshot_unlocked(self) -> Dict[str, Any]:
        done_total = self._completed + self._skipped + self._failed
        pct = round((done_total / self._total_files) * 100.0, 1) if self._total_files > 0 else 0.0
        elapsed = (time.monotonic() - self._started_at) if self._started_at else 0.0
        active_list = sorted(self._active_items.values(), key=lambda x: x.get("index", 0))
        return {
            "status": self._status,
            "message": self._message,
            "channel_name": self._channel_name,
            "channel_index": self._channel_index,
            "channel_total": self._channel_total,
            "total_files": self._total_files,
            "completed": self._completed,
            "skipped": self._skipped,
            "failed": self._failed,
            "retries": self._retries,
            "active_workers": self._active_workers,
            "bytes_downloaded": self._bytes_downloaded,
            "bytes_label": core.human_bytes(self._bytes_downloaded),
            "speed_bps": self._speed_bps,
            "speed_mbps": round(self._speed_bps / (1024 * 1024), 2),
            "speed_bits_mbps": round((self._speed_bps * 8.0) / 1_000_000.0, 1),
            "wire_bps": self._wire_bps,
            "progress_pct": pct,
            "flood_wait_sec": self._flood_wait_sec,
            "elapsed_sec": round(elapsed, 1),
            "last_error": self._last_error,
            "paused": not self._pause_event.is_set(),
            "active_items": active_list,
            "recent_items": list(self._recent_items),
            "speed_history": list(self._speed_history),
            "logs": list(self._logs),
        }

    async def _wait_if_paused(self) -> None:
        if self._cancel_requested:
            raise asyncio.CancelledError()
        while not self._pause_event.is_set():
            if self._cancel_requested:
                raise asyncio.CancelledError()
            await asyncio.sleep(0.15)

    async def _run_batch(
        self,
        channels: List[str],
        settings: core.Settings,
        from_id: Optional[int],
        to_id: Optional[int],
    ) -> None:
        with self._lock:
            self._inner_task = asyncio.current_task()
        settings.output_dir.mkdir(parents=True, exist_ok=True)
        now_init = time.monotonic()
        speed_bytes_ref: Dict[str, Any] = {
            "bytes": 0,
            "last_bytes": 0,
            "last_t": now_init,
            "wire_bytes": 0,
            "wire_samples": deque([(now_init, 0)], maxlen=32),
            "app_samples": deque([(now_init, 0)], maxlen=32),
        }
        with self._lock:
            self._speed_bytes_ref = speed_bytes_ref

        def _on_wire_bytes(count: int) -> None:
            speed_bytes_ref["wire_bytes"] += count

        client, _ = self._create_client(
            settings,
            connection=_make_metered_connection(_on_wire_bytes),
        )
        stop_sampler = asyncio.Event()

        async def _speed_sampler() -> None:
            tick = 0
            last_flood_tick = now_init
            window_sec = 2.0
            while not stop_sampler.is_set():
                await asyncio.sleep(0.25)
                tick += 1
                now = time.monotonic()

                # Append latest raw socket bytes (live TCP arrival, matches Task Manager!)
                w_samples: Deque[tuple[float, int]] = speed_bytes_ref["wire_samples"]
                w_cur = int(speed_bytes_ref["wire_bytes"])
                w_samples.append((now, w_cur))
                while len(w_samples) > 2 and (now - w_samples[0][0]) > window_sec:
                    w_samples.popleft()
                w_dt = max(0.25, now - w_samples[0][0])
                raw_wire_bps = max(0.0, (w_cur - w_samples[0][1]) / w_dt)

                # Fallback rolling window on completed/yielded payload bytes
                a_samples: Deque[tuple[float, int]] = speed_bytes_ref["app_samples"]
                a_cur = int(speed_bytes_ref["bytes"])
                a_samples.append((now, a_cur))
                while len(a_samples) > 2 and (now - a_samples[0][0]) > 3.0:
                    a_samples.popleft()
                a_dt = max(0.25, now - a_samples[0][0])
                raw_app_bps = max(0.0, (a_cur - a_samples[0][1]) / a_dt)

                # Prefer raw live socket bytes so throughput never drops to 0.00 mid-chunk
                live_bps = raw_wire_bps if raw_wire_bps > 0 or raw_app_bps == 0 else raw_app_bps

                with self._lock:
                    if not self._pause_event.is_set() or self._cancel_requested:
                        self._wire_bps = 0.0
                        self._wire_ema_bps = 0.0
                        self._speed_bps = 0.0
                    else:
                        self._wire_bps = raw_wire_bps
                        if self._wire_ema_bps <= 0.0 and live_bps > 0.0:
                            self._wire_ema_bps = live_bps
                        else:
                            alpha = 0.45 if live_bps >= self._wire_ema_bps else 0.30
                            self._wire_ema_bps = alpha * live_bps + (1.0 - alpha) * self._wire_ema_bps
                            if live_bps == 0.0 and self._wire_ema_bps < 1024:
                                self._wire_ema_bps = 0.0
                        self._speed_bps = self._wire_ema_bps

                    if tick % 2 == 0 and self._status in {"downloading", "paused"}:
                        self._speed_history.append(round(self._speed_bps / (1024 * 1024), 2))
                    if (now - last_flood_tick) >= 1.0:
                        last_flood_tick = now
                        if self._flood_wait_sec > 0 and self._pause_event.is_set():
                            self._flood_wait_sec = max(0, self._flood_wait_sec - 1)

        sampler_task = asyncio.create_task(_speed_sampler())
        try:
            await client.connect()
            if self._cancel_requested:
                raise asyncio.CancelledError()
            if not await client.is_user_authorized():
                raise ValueError(
                    "Not signed in yet. Open Settings → Account & API to sign in with your phone and OTP."
                )

            downloader = _ManagedDownloader(
                client,
                settings,
                pause_gate=self._wait_if_paused,
                is_cancelled=self._is_cancelled,
                sleep_interruptible=self._sleep_interruptible,
            )
            for idx, ch in enumerate(channels, start=1):
                if self._cancel_requested:
                    break
                with self._lock:
                    self._channel_index = idx
                    self._status = "scanning"
                    self._message = f"Resolving channel ({idx}/{len(channels)})…"
                self.log("info", f"Resolving channel {idx}/{len(channels)}: {ch}")
                await self._download_channel_gui(downloader, client, settings, ch, from_id, to_id, speed_bytes_ref)

            with self._lock:
                if self._cancel_requested:
                    self._status = "stopped"
                    self._message = "Stopped cleanly — manifest.json flushed."
                else:
                    self._status = "done"
                    self._message = f"Finished {len(channels)} channel(s) · {self._completed} new, {self._skipped} skipped."
            self.log("info", self._message)
        except asyncio.CancelledError:
            with self._lock:
                self._status = "stopped"
                self._message = "Stopped cleanly — completed files preserved in manifest.json."
            self.log("info", "Batch stopped cleanly.")
        except Exception as exc:
            err_msg = str(exc) or exc.__class__.__name__
            with self._lock:
                self._status = "error"
                self._last_error = err_msg
                self._message = f"Error: {err_msg}"
            self.log("error", err_msg)
        finally:
            stop_sampler.set()
            sampler_task.cancel()
            with self._lock:
                self._active_workers = 0
                self._speed_bps = 0.0
                self._wire_bps = 0.0
                self._wire_ema_bps = 0.0
                self._flood_wait_sec = 0
                self._active_items.clear()
                self._inner_task = None
                self._speed_bytes_ref = None
                self._pause_event.set()
            try:
                await client.disconnect()
            except Exception:
                pass

    async def _download_channel_gui(
        self,
        downloader: core.TelegramBulkDownloader,
        client: TelegramClient,
        settings: core.Settings,
        channel: str,
        from_id: Optional[int],
        to_id: Optional[int],
        speed_bytes_ref: Dict[str, Any],
    ) -> None:
        entity = await downloader.resolve_entity(channel)
        channel_name = core.sanitize_filename(getattr(entity, "title", str(channel)))
        root = settings.output_dir / channel_name
        root.mkdir(parents=True, exist_ok=True)

        manifest = core.Manifest(root / "manifest.json")
        downloader._normalize_existing_manifest_filenames(root, manifest)

        with self._lock:
            self._channel_name = channel_name
            self._message = f"Indexing media in {channel_name}…"

        messages = []
        iter_kwargs: Dict[str, Any] = {}
        if from_id is not None:
            iter_kwargs["min_id"] = max(0, from_id - 1)
        if to_id is not None:
            iter_kwargs["max_id"] = to_id + 1

        async for msg in client.iter_messages(entity, reverse=True, **iter_kwargs):
            await self._wait_if_paused()
            if msg and msg.media and core.is_supported_media(msg):
                if from_id is not None and msg.id < from_id:
                    continue
                if to_id is not None and msg.id > to_id:
                    continue
                messages.append(msg)

        if not messages:
            self.log("info", f"No supported media found in {channel_name}.")
            return

        with self._lock:
            self._total_files += len(messages)
            self._status = "downloading"
            self._message = f"Archiving {channel_name} ({len(messages)} items)"
        self.log("info", f"Queued {len(messages)} items from '{channel_name}'.")

        sem = asyncio.Semaphore(settings.concurrency)
        pending_writes = 0
        last_flush = time.monotonic()

        def flush_manifest(force: bool = False) -> None:
            nonlocal pending_writes, last_flush
            now = time.monotonic()
            if (
                force
                or pending_writes >= settings.manifest_flush_files
                or (now - last_flush) >= settings.manifest_flush_seconds
            ):
                try:
                    manifest.save()
                except OSError:
                    pass
                pending_writes = 0
                last_flush = now

        async def worker(index: int, msg: Any) -> None:
            nonlocal pending_writes
            async with sem:
                await self._wait_if_paused()
                if self._cancel_requested:
                    return

                expected_size = getattr(getattr(msg, "file", None), "size", None)
                base_name = getattr(getattr(msg, "file", None), "name", "") or "file"
                ext = core.detect_extension(msg, base_name)
                caption = getattr(msg, "message", "") or ""
                fallback_base = core.sanitize_filename(Path(base_name).stem or "file")
                max_filename_len = max(40, 240 - len(str(root)) - 1)
                existing_name = manifest.filename_for(msg.id)
                if existing_name and len(str(root / existing_name)) <= 240:
                    filename = existing_name
                else:
                    filename = core.build_filename(
                        index=index,
                        caption=caption,
                        fallback_base=fallback_base,
                        ext=ext,
                        max_len=max_filename_len,
                    )

                if manifest.is_done(msg.id, expected_size, root):
                    with self._lock:
                        self._skipped += 1
                    return

                await downloader.flood.wait_if_needed()
                final_path = root / filename
                temp_path = root / f"{filename}.tmp"
                manifest.reserve_filename(msg.id, filename)
                if temp_path.exists():
                    temp_path.unlink(missing_ok=True)

                with self._lock:
                    self._active_workers += 1
                    self._active_items[msg.id] = {
                        "id": msg.id,
                        "index": index,
                        "filename": filename,
                        "pct": 0.0,
                        "downloaded": 0,
                        "total": int(expected_size or 0),
                        "size_label": core.human_bytes(expected_size or 0),
                        "mode": "multipart"
                        if (
                            settings.enable_multipart
                            and expected_size is not None
                            and expected_size >= (settings.part_size_bytes * 2)
                        )
                        else "stream",
                        "status": "downloading",
                    }

                attempt = 0
                try:
                    while not self._cancel_requested:
                        try:
                            if not client.is_connected():
                                self.log("retry", "Reconnecting client…")
                                await client.connect()
                            if settings.download_delay > 0:
                                await asyncio.sleep(settings.download_delay)

                            last_cur = 0

                            def on_progress(current: int, total_bytes: int) -> None:
                                nonlocal last_cur
                                delta = max(0, current - last_cur)
                                last_cur = current
                                speed_bytes_ref["bytes"] += delta
                                pct = round((current / total_bytes * 100.0), 1) if total_bytes else 0.0
                                with self._lock:
                                    self._bytes_downloaded += delta
                                    item = self._active_items.get(msg.id)
                                    if item is not None:
                                        item["downloaded"] = current
                                        item["total"] = total_bytes
                                        item["pct"] = pct

                            file_input = getattr(msg, "document", None) or getattr(msg, "photo", None)
                            if file_input is None:
                                raise IOError("Unsupported media payload.")

                            can_multi = (
                                settings.enable_multipart
                                and expected_size is not None
                                and expected_size >= (settings.part_size_bytes * 2)
                            )
                            if can_multi:
                                await downloader._download_multipart(
                                    file_input=file_input,
                                    temp_path=temp_path,
                                    expected_size=int(expected_size),
                                    on_progress=on_progress,
                                )
                            else:
                                await downloader._download_single_stream(
                                    file_input=file_input,
                                    temp_path=temp_path,
                                    expected_size=expected_size,
                                    on_progress=on_progress,
                                )

                            if not temp_path.exists():
                                raise IOError("Download produced no output file.")
                            if expected_size is not None and temp_path.stat().st_size != expected_size:
                                raise IOError("Size mismatch after download.")
                            if not core.quick_header_valid(temp_path):
                                raise IOError("Header integrity verification failed.")

                            temp_path.replace(final_path)
                            manifest.mark_done(msg.id, filename, expected_size)
                            pending_writes += 1
                            flush_manifest()

                            with self._lock:
                                self._completed += 1
                                self._recent_items.appendleft(
                                    {
                                        "id": msg.id,
                                        "filename": filename,
                                        "size_label": core.human_bytes(expected_size or final_path.stat().st_size),
                                        "status": "done",
                                        "time": _now_hms(),
                                    }
                                )
                            return
                        except FloodWaitError as fw:
                            secs = int(fw.seconds)
                            with self._lock:
                                self._flood_wait_sec = max(self._flood_wait_sec, secs)
                            self.log("flood", f"FloodWait: pausing globally for {secs}s.")
                            await self._sleep_interruptible(secs)
                        except asyncio.CancelledError:
                            downloader._cleanup_temp_artifacts(temp_path)
                            raise
                        except (RPCError, IOError, OSError, TypeError, ValueError) as exc:
                            if self._cancel_requested:
                                downloader._cleanup_temp_artifacts(temp_path)
                                raise asyncio.CancelledError() from exc
                            attempt += 1
                            with self._lock:
                                self._retries += 1
                            if isinstance(exc, TypeError):
                                attempt = settings.max_retries + 1
                            if attempt > settings.max_retries:
                                downloader._cleanup_temp_artifacts(temp_path)
                                with self._lock:
                                    self._failed += 1
                                    self._recent_items.appendleft(
                                        {
                                            "id": msg.id,
                                            "filename": filename,
                                            "size_label": core.human_bytes(expected_size or 0),
                                            "status": "failed",
                                            "time": _now_hms(),
                                        }
                                    )
                                self.log("error", f"Failed #{msg.id} ({filename[:40]}): {exc}")
                                return
                            backoff = min(60, 2 ** attempt)
                            self.log(
                                "retry",
                                f"Retry #{msg.id} attempt {attempt}/{settings.max_retries} in {backoff}s ({exc})",
                            )
                            await self._sleep_interruptible(backoff)
                finally:
                    with self._lock:
                        self._active_workers = max(0, self._active_workers - 1)
                        self._active_items.pop(msg.id, None)

        try:
            await asyncio.gather(*(worker(i, m) for i, m in enumerate(messages, start=1)))
        finally:
            flush_manifest(force=True)
