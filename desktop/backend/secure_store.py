"""Secure OS-level credential storage for Shelfline (Windows Credential Manager / DPAPI).

Uses `keyring` on Windows (backed by Windows Credential Manager / DPAPI per-user
encryption) so API ID, API Hash, and the Telethon StringSession never sit in
plaintext `.env` or unencrypted `.session` files when running the installed app.
"""
from __future__ import annotations

import logging
from typing import Dict, Optional, Tuple

logger = logging.getLogger(__name__)

SERVICE_NAME = "Shelfline"
KEY_API_ID = "tg_api_id"
KEY_API_HASH = "tg_api_hash"
KEY_STRING_SESSION = "tg_string_session"

try:
    import keyring  # type: ignore
    from keyring.errors import KeyringError  # type: ignore
except ImportError:
    keyring = None  # type: ignore
    KeyringError = Exception  # type: ignore


def keyring_available() -> bool:
    """Return True when a real OS keyring backend is available."""
    if keyring is None:
        return False
    try:
        backend = keyring.get_keyring()
        name = f"{backend.__class__.__module__}.{backend.__class__.__name__}".lower()
        # Reject null/fail backends that do not actually persist secrets
        if "fail" in name or "null" in name:
            return False
        return True
    except Exception:
        return False


def backend_label() -> str:
    if not keyring_available():
        return "Local .env (keyring unavailable)"
    try:
        backend = keyring.get_keyring()
        cls_name = backend.__class__.__name__
        if "winvault" in cls_name.lower() or "windows" in cls_name.lower():
            return "Windows Credential Manager (DPAPI)"
        return f"OS Keyring ({cls_name})"
    except Exception:
        return "OS Keyring"


def _get(key: str) -> Optional[str]:
    if not keyring_available():
        return None
    try:
        val = keyring.get_password(SERVICE_NAME, key)
        return val if val else None
    except KeyringError as exc:
        logger.debug("Keyring read failed for %s: %s", key, exc)
        return None
    except Exception:
        return None


def _set(key: str, value: str) -> bool:
    if not keyring_available():
        return False
    try:
        if value:
            keyring.set_password(SERVICE_NAME, key, value)
        else:
            _delete(key)
        return True
    except KeyringError as exc:
        logger.debug("Keyring write failed for %s: %s", key, exc)
        return False
    except Exception:
        return False


def _delete(key: str) -> bool:
    if not keyring_available():
        return False
    try:
        keyring.delete_password(SERVICE_NAME, key)
        return True
    except Exception:
        return False


def get_api_credentials() -> Tuple[Optional[str], Optional[str]]:
    return _get(KEY_API_ID), _get(KEY_API_HASH)


def save_api_credentials(api_id: str, api_hash: str) -> bool:
    ok_id = _set(KEY_API_ID, api_id.strip())
    ok_hash = _set(KEY_API_HASH, api_hash.strip())
    return ok_id and ok_hash


def delete_api_credentials() -> None:
    _delete(KEY_API_ID)
    _delete(KEY_API_HASH)


def get_string_session() -> Optional[str]:
    return _get(KEY_STRING_SESSION)


def save_string_session(session_str: str) -> bool:
    return _set(KEY_STRING_SESSION, session_str.strip())


def delete_string_session() -> None:
    _delete(KEY_STRING_SESSION)


def has_credentials() -> bool:
    api_id, api_hash = get_api_credentials()
    return bool(api_id and api_hash)


def has_string_session() -> bool:
    return bool(get_string_session())


def wipe_all() -> Dict[str, bool]:
    return {
        "api_id": _delete(KEY_API_ID),
        "api_hash": _delete(KEY_API_HASH),
        "session": _delete(KEY_STRING_SESSION),
    }
