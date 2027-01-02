"""Opt-in anonymous PostHog analytics for Shelfline desktop.

Privacy contract: default OFF, explicit consent required, only anonymous
usage events. Never send channel names, file names, phone numbers,
credentials, session data, or message content. Failures are silent:
monitoring must never break the product.
"""
from __future__ import annotations
import json, os, platform, threading, urllib.request, uuid
from typing import Any, Dict, Optional

ALLOWED_EVENTS={"app_opened","download_started","download_completed","download_failed","update_checked"}
_ALLOWED_PROPS={"app_version","os","file_count","size_bucket","status"}

def size_bucket(total_bytes:int)->str:
    mb=max(0,int(total_bytes or 0))/(1024*1024)
    return "<10MB" if mb<10 else "10-100MB" if mb<100 else "100MB-1GB" if mb<1024 else ">1GB"

class Analytics:
    def __init__(self, *, enabled:bool=False, api_key:Optional[str]=None, host:Optional[str]=None, app_version:str=""):
        self.enabled=bool(enabled)
        self.api_key=(api_key if api_key is not None else os.environ.get("POSTHOG_API_KEY","")).strip()
        self.host=(host or os.environ.get("POSTHOG_HOST","https://us.i.posthog.com")).rstrip("/")
        self.app_version=app_version
        self.distinct_id=str(uuid.uuid4())  # per-process anonymous id, not persisted
    def capture(self,event:str,properties:Optional[Dict[str,Any]]=None)->bool:
        if not self.enabled or not self.api_key or event not in ALLOWED_EVENTS:
            return False
        props={k:v for k,v in (properties or {}).items() if k in _ALLOWED_PROPS}
        props.setdefault("app_version",self.app_version)
        props.setdefault("os",platform.system())
        payload=json.dumps({"api_key":self.api_key,"event":event,"distinct_id":self.distinct_id,"properties":props}).encode()
        def _send():
            try:
                req=urllib.request.Request(f"{self.host}/capture/",data=payload,headers={"Content-Type":"application/json"})
                urllib.request.urlopen(req,timeout=5).read()
            except Exception:
                pass
        threading.Thread(target=_send,daemon=True).start()
        return True
