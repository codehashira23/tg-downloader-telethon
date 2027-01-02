"""Offline, self-contained searchable index.html generator for archived channels.

Produces a single zero-dependency HTML file inside each downloaded channel folder
pairing local files with their Telegram captions, timestamps, forum topics,
and message order. Works 100% offline over `file://` with inline preview and
localStorage study checkboxes.
"""
from __future__ import annotations

import html
import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import quote

EXT_CATEGORY = {
    ".mp4": "video", ".mkv": "video", ".mov": "video", ".webm": "video", ".avi": "video",
    ".mp3": "audio", ".m4a": "audio", ".ogg": "audio", ".wav": "audio", ".flac": "audio",
    ".pdf": "doc", ".doc": "doc", ".docx": "doc", ".ppt": "doc", ".pptx": "doc",
    ".xls": "doc", ".xlsx": "doc", ".txt": "doc", ".csv": "doc", ".md": "doc", ".epub": "doc",
    ".zip": "archive", ".rar": "archive", ".7z": "archive", ".gz": "archive", ".tar": "archive",
    ".jpg": "image", ".jpeg": "image", ".png": "image", ".webp": "image", ".gif": "image",
}


def _human_size(num_bytes: int) -> str:
    val = float(max(0, num_bytes))
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if val < 1024.0 or unit == "TB":
            return f"{val:.1f} {unit}" if unit != "B" else f"{int(val)} B"
        val /= 1024.0
    return f"{val:.1f} TB"


def _encode_rel_href(rel_path: str) -> str:
    parts = [p for p in rel_path.replace("\\", "/").split("/") if p and p != "."]
    return "/".join(quote(p, safe="") for p in parts)


def _safe_json_for_script(obj: Any) -> str:
    """Safely embed JSON inside a <script> block (prevents </script> injection)."""
    raw = json.dumps(obj, ensure_ascii=False)
    return raw.replace("</", "<\\/").replace("<!--", "<\\!--")


def _load_channel_meta(folder: Path) -> Dict[str, Any]:
    meta_path = folder / ".shelfline_meta.json"
    if meta_path.is_file():
        try:
            data = json.loads(meta_path.read_text(encoding="utf-8", errors="replace"))
            if isinstance(data, dict):
                return data
        except (OSError, json.JSONDecodeError):
            pass
    return {}


def build_index_items(folder: Path) -> List[Dict[str, Any]]:
    manifest_path = folder / "manifest.json"
    manifest: Dict[str, Any] = {}
    if manifest_path.is_file():
        try:
            raw = json.loads(manifest_path.read_text(encoding="utf-8", errors="replace"))
            if isinstance(raw, dict):
                manifest = raw
        except (OSError, json.JSONDecodeError):
            manifest = {}

    items: List[Dict[str, Any]] = []
    seen_rel: set[str] = set()
    root_resolved = folder.resolve()

    for msg_id_str, rec in sorted(
        manifest.items(),
        key=lambda kv: (
            int(kv[1].get("index")) if isinstance(kv[1], dict) and str(kv[1].get("index", "")).isdigit() else 10**9,
            int(kv[0]) if str(kv[0]).isdigit() else 0,
        ),
    ):
        if not isinstance(rec, dict):
            continue
        rel = str(rec.get("filename") or "").replace("\\", "/").strip("/")
        if not rel:
            continue
        seen_rel.add(rel.lower())

        file_path = folder / rel
        exists = False
        disk_size = 0
        mtime_str = ""
        try:
            resolved = file_path.resolve()
            resolved.relative_to(root_resolved)
            if resolved.is_file():
                exists = True
                st = resolved.stat()
                disk_size = st.st_size
                mtime_str = datetime.fromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M")
        except (OSError, ValueError):
            exists = False

        expected_size = rec.get("size")
        size_bytes = disk_size if exists else (int(expected_size) if isinstance(expected_size, (int, float)) else 0)
        ext = Path(rel).suffix.lower()
        category = EXT_CATEGORY.get(ext, "other")
        raw_status = str(rec.get("status", "pending")).lower()
        if raw_status == "done" and not exists:
            status = "missing"
        elif raw_status == "done" and (
            disk_size == 0
            or (isinstance(expected_size, (int, float)) and expected_size > 0 and disk_size != int(expected_size))
        ):
            status = "incomplete"
        else:
            status = raw_status

        date_str = str(rec.get("date") or "").strip() or mtime_str
        topic = str(rec.get("topic") or "").strip()
        # Derive topic fallback from first subfolder if nested and missing topic field
        if not topic and "/" in rel:
            first_dir = rel.split("/", 1)[0]
            topic = first_dir

        items.append(
            {
                "id": int(msg_id_str) if str(msg_id_str).isdigit() else str(msg_id_str),
                "index": int(rec["index"]) if str(rec.get("index", "")).isdigit() else len(items) + 1,
                "filename": Path(rel).name,
                "rel_path": rel,
                "href": _encode_rel_href(rel),
                "caption": str(rec.get("caption") or "").strip(),
                "date": date_str,
                "topic": topic,
                "category": category,
                "ext": ext.lstrip(".").upper() or "FILE",
                "size_bytes": size_bytes,
                "size_label": _human_size(size_bytes) if size_bytes > 0 else "—",
                "status": status,
                "exists": exists,
            }
        )

    # Also discover any unindexed local files inside the folder so nothing is hidden
    try:
        for file_path in sorted(folder.rglob("*"), key=lambda p: str(p).lower()):
            if not file_path.is_file():
                continue
            name_low = file_path.name.lower()
            if name_low in {"manifest.json", "index.html", ".shelfline_meta.json", ".shelfline_write_test"}:
                continue
            rel_parts = file_path.relative_to(folder).parts
            if name_low.endswith(".tmp") or any(p.lower().endswith(".tmp.parts") for p in rel_parts):
                continue
            rel = "/".join(rel_parts)
            if rel.lower() in seen_rel:
                continue
            try:
                st = file_path.stat()
            except OSError:
                continue
            ext = file_path.suffix.lower()
            items.append(
                {
                    "id": 0,
                    "index": len(items) + 1,
                    "filename": file_path.name,
                    "rel_path": rel,
                    "href": _encode_rel_href(rel),
                    "caption": "",
                    "date": datetime.fromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M"),
                    "topic": rel.split("/", 1)[0] if "/" in rel else "",
                    "category": EXT_CATEGORY.get(ext, "other"),
                    "ext": ext.lstrip(".").upper() or "FILE",
                    "size_bytes": st.st_size,
                    "size_label": _human_size(st.st_size),
                    "status": "local",
                    "exists": True,
                }
            )
    except OSError:
        pass

    return items


def generate_channel_index(folder: Path, channel_title: str = "") -> Path:
    """Write a self-contained offline searchable `index.html` into `folder`."""
    if not folder.exists() or not folder.is_dir():
        raise FileNotFoundError(f"Channel folder not found: {folder}")

    meta = _load_channel_meta(folder)
    title = channel_title.strip() or str(meta.get("channel_title") or "").strip() or folder.name
    generated_at = datetime.now().strftime("%Y-%m-%d %H:%M")
    items = build_index_items(folder)
    topics = sorted({it["topic"] for it in items if it.get("topic")})
    total_bytes = sum(int(it.get("size_bytes", 0)) for it in items if it.get("exists"))

    payload = {
        "title": title,
        "generated_at": generated_at,
        "total_size": _human_size(total_bytes),
        "storage_key": f"shelfline_study_{folder.name}",
        "is_forum": bool(meta.get("is_forum", False)),
        "topics": topics,
        "items": items,
    }

    safe_title = html.escape(title)
    safe_json = _safe_json_for_script(payload)

    page = f"""<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{safe_title} — Shelfline Study Index</title>
<style>
:root {{
  --bg: #07080a; --panel: #0e1015; --card: #14171f; --border: rgba(255,255,255,.09);
  --ink: #f4f5f7; --ink2: #a1a8b5; --ink3: #6b7280; --accent: #5e6ad2; --teal: #2dd4bf;
  --warn: #f59e0b; --err: #f87171; --hover: rgba(255,255,255,.045);
}}
[data-theme="light"] {{
  --bg: #f5f7fb; --panel: #ffffff; --card: #f0f3f9; --border: rgba(15,23,42,.11);
  --ink: #0f172a; --ink2: #475569; --ink3: #64748b; --accent: #4f46e5; --teal: #0f766e;
  --warn: #b45309; --err: #dc2626; --hover: rgba(15,23,42,.04);
}}
* {{ box-sizing: border-box; }}
body {{
  margin: 0; font-family: "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;
  background: var(--bg); color: var(--ink); line-height: 1.5;
}}
.wrap {{ max-width: 1120px; margin: 0 auto; padding: 22px 20px 60px; }}
.header {{
  display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
  padding-bottom: 16px; border-bottom: 1px solid var(--border); flex-wrap: wrap;
}}
.brand {{ font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--teal); font-weight: 600; }}
h1 {{ margin: 4px 0 4px; font-size: 22px; letter-spacing: -.02em; }}
.meta {{ font-size: 12.5px; color: var(--ink2); }}
.btn {{
  padding: 7px 12px; border-radius: 8px; border: 1px solid var(--border);
  background: var(--panel); color: var(--ink); font-size: 12.5px; cursor: pointer;
  text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
}}
.btn:hover {{ background: var(--hover); }}
.btn.primary {{ background: var(--accent); border-color: var(--accent); color: #fff; }}
.toolbar {{
  display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
  margin: 16px 0; padding: 12px; background: var(--panel); border: 1px solid var(--border); border-radius: 12px;
}}
.search {{
  flex: 1 1 260px; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--border);
  background: var(--bg); color: var(--ink); font-size: 13px;
}}
select {{
  padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border);
  background: var(--bg); color: var(--ink); font-size: 12.5px;
}}
.pills {{ display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }}
.pill {{
  padding: 5px 11px; border-radius: 999px; border: 1px solid var(--border);
  background: transparent; color: var(--ink2); font-size: 12px; cursor: pointer;
}}
.pill.active {{ background: rgba(94,106,210,.16); border-color: var(--accent); color: var(--ink); }}
.stats {{ font-size: 12px; color: var(--ink2); margin-bottom: 12px; display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }}
.progress-bar {{ width: 160px; height: 6px; border-radius: 99px; background: var(--border); overflow: hidden; display: inline-block; vertical-align: middle; }}
.progress-fill {{ height: 100%; background: var(--teal); transition: width .2s ease; }}
.list {{ display: flex; flex-direction: column; gap: 10px; }}
.item {{
  display: grid; grid-template-columns: 28px 1fr auto; gap: 12px; align-items: start;
  padding: 13px 14px; background: var(--panel); border: 1px solid var(--border); border-radius: 12px;
}}
.item.checked {{ opacity: .68; }}
.item-check {{ width: 17px; height: 17px; margin-top: 3px; accent-color: var(--teal); cursor: pointer; }}
.item-top {{ display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }}
.idx {{ font-family: Consolas, monospace; font-size: 11px; color: var(--ink3); }}
.badge {{
  font-size: 10.5px; padding: 1px 7px; border-radius: 999px; font-weight: 600;
  background: var(--card); color: var(--ink2); border: 1px solid var(--border);
}}
.badge.video {{ color: var(--accent); }}
.badge.doc {{ color: var(--teal); }}
.badge.missing, .badge.incomplete, .badge.failed {{ color: var(--err); }}
.badge.pending {{ color: var(--warn); }}
.title {{ font-weight: 600; font-size: 14px; word-break: break-word; color: var(--ink); text-decoration: none; }}
.title:hover {{ text-decoration: underline; }}
.caption {{
  margin: 6px 0 0; font-size: 12.5px; color: var(--ink2); white-space: pre-wrap; word-break: break-word;
}}
.sub {{ margin-top: 6px; font-size: 11.5px; color: var(--ink3); display: flex; gap: 10px; flex-wrap: wrap; }}
.actions {{ display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }}
.empty {{ padding: 40px; text-align: center; color: var(--ink3); border: 1px dashed var(--border); border-radius: 12px; }}
.modal {{
  position: fixed; inset: 0; background: rgba(0,0,0,.78); display: flex;
  align-items: center; justify-content: center; padding: 18px; z-index: 50;
}}
.modal[hidden] {{ display: none; }}
.modal-box {{
  width: min(980px, 96vw); max-height: 92vh; background: var(--panel); border: 1px solid var(--border);
  border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;
}}
.modal-head {{ display: flex; justify-content: space-between; align-items: center; gap: 10px; }}
.modal-media {{ width: 100%; max-height: 70vh; border-radius: 8px; background: #000; }}
iframe.modal-media {{ height: 70vh; border: none; background: #fff; }}
@media (max-width: 700px) {{
  .item {{ grid-template-columns: 24px 1fr; }}
  .actions {{ grid-column: 1 / -1; justify-content: flex-start; }}
}}
</style>
</head>
<body>
<div class="wrap">
  <header class="header">
    <div>
      <div class="brand">Shelfline Offline Study Index</div>
      <h1 id="ch-title">{safe_title}</h1>
      <div class="meta" id="ch-meta">Generated {generated_at}</div>
    </div>
    <div style="display:flex;gap:8px;align-items:center;">
      <button class="btn" id="theme-toggle" type="button">Light / Dark</button>
    </div>
  </header>

  <div class="toolbar">
    <input class="search" id="search-input" type="search" placeholder="Search captions, filenames, dates, topics, or #message ID…" />
    <select id="topic-select" hidden><option value="">All topics</option></select>
    <select id="sort-select">
      <option value="order">Sort: Message order ↑</option>
      <option value="newest">Sort: Newest first ↓</option>
      <option value="name">Sort: Filename A–Z</option>
      <option value="size">Sort: Largest first</option>
    </select>
  </div>

  <div class="pills" id="type-pills">
    <button class="pill active" data-cat="all" type="button">All</button>
    <button class="pill" data-cat="video" type="button">Video</button>
    <button class="pill" data-cat="doc" type="button">Docs / PDF</button>
    <button class="pill" data-cat="audio" type="button">Audio</button>
    <button class="pill" data-cat="image" type="button">Images</button>
    <button class="pill" data-cat="archive" type="button">Archives</button>
    <button class="pill" data-cat="unchecked" type="button">Not studied yet</button>
  </div>

  <div class="stats" id="stats-row"></div>
  <div class="list" id="item-list"></div>
</div>

<div class="modal" id="preview-modal" hidden>
  <div class="modal-box">
    <div class="modal-head">
      <strong id="preview-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Preview</strong>
      <div style="display:flex;gap:8px;">
        <a class="btn" id="preview-open" target="_blank" rel="noopener">Open in browser</a>
        <button class="btn" id="preview-close" type="button">Close</button>
      </div>
    </div>
    <div id="preview-body"></div>
  </div>
</div>

<script>
const DATA = {safe_json};
(function () {{
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  const THEME_KEY = 'shelfline_index_theme';
  let activeCat = 'all';
  let doneMap = {{}};
  try {{ doneMap = JSON.parse(localStorage.getItem(DATA.storage_key) || '{{}}') || {{}}; }} catch {{ doneMap = {{}}; }}

  let savedTheme = null;
  try {{ savedTheme = localStorage.getItem(THEME_KEY); }} catch {{ savedTheme = null; }}
  if (savedTheme === 'light' || savedTheme === 'dark') document.documentElement.setAttribute('data-theme', savedTheme);
  $('#theme-toggle').addEventListener('click', () => {{
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {{ localStorage.setItem(THEME_KEY, next); }} catch {{}}
  }});

  $('#ch-meta').textContent = `${{DATA.items.length}} items · ${{DATA.total_size}} · Generated ${{DATA.generated_at}}`;

  if (DATA.topics && DATA.topics.length > 0) {{
    const sel = $('#topic-select');
    sel.hidden = false;
    sel.options[0].textContent = DATA.is_forum ? 'All topics' : 'All folders / topics';
    const labelPrefix = DATA.is_forum ? 'Topic' : 'Folder';
    DATA.topics.forEach((t) => {{
      const opt = document.createElement('option');
      opt.value = t; opt.textContent = `${{labelPrefix}}: ${{t}}`;
      sel.appendChild(opt);
    }});
  }}

  function saveDone() {{
    try {{ localStorage.setItem(DATA.storage_key, JSON.stringify(doneMap)); }} catch {{}}
  }}

  function canPreview(it) {{
    return it.exists && (['video','audio','image'].includes(it.category) || it.ext === 'PDF');
  }}

  function openPreview(it) {{
    $('#preview-title').textContent = it.filename;
    $('#preview-open').href = it.href;
    const body = $('#preview-body');
    if (it.category === 'video') body.innerHTML = `<video class="modal-media" controls autoplay src="${{esc(it.href)}}"></video>`;
    else if (it.category === 'audio') body.innerHTML = `<audio style="width:100%;" controls autoplay src="${{esc(it.href)}}"></audio>`;
    else if (it.category === 'image') body.innerHTML = `<img class="modal-media" style="object-fit:contain;" src="${{esc(it.href)}}" alt="${{esc(it.filename)}}" />`;
    else if (it.ext === 'PDF') body.innerHTML = `<iframe class="modal-media" src="${{esc(it.href)}}"></iframe>`;
    $('#preview-modal').hidden = false;
  }}

  function closePreview() {{
    $('#preview-modal').hidden = true;
    $('#preview-body').innerHTML = '';
  }}
  $('#preview-close').addEventListener('click', closePreview);
  $('#preview-modal').addEventListener('click', (e) => {{ if (e.target === $('#preview-modal')) closePreview(); }});
  document.addEventListener('keydown', (e) => {{ if (e.key === 'Escape' && !$('#preview-modal').hidden) closePreview(); }});

  function render() {{
    const q = $('#search-input').value.trim().toLowerCase();
    const topic = $('#topic-select').value;
    const sort = $('#sort-select').value;

    const studiedCount = DATA.items.filter((it) => doneMap[it.rel_path]).length;
    const pct = DATA.items.length ? Math.round((studiedCount / DATA.items.length) * 100) : 0;

    let rows = DATA.items.filter((it) => {{
      if (activeCat === 'unchecked' && doneMap[it.rel_path]) return false;
      else if (activeCat !== 'all' && activeCat !== 'unchecked' && it.category !== activeCat) return false;
      if (topic && it.topic !== topic) return false;
      if (q) {{
        const hay = `${{it.filename}} ${{it.caption}} ${{it.topic}} ${{it.date}} #${{it.id}} ${{it.rel_path}}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }}
      return true;
    }});

    if (sort === 'newest') rows.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.index - a.index));
    else if (sort === 'name') rows.sort((a, b) => a.filename.localeCompare(b.filename));
    else if (sort === 'size') rows.sort((a, b) => (b.size_bytes || 0) - (a.size_bytes || 0));
    else rows.sort((a, b) => (a.index - b.index));

    $('#stats-row').innerHTML = `
      <span>Showing <strong>${{rows.length}}</strong> of ${{DATA.items.length}}</span>
      <span>·</span>
      <span>Studied: <strong>${{studiedCount}}/${{DATA.items.length}}</strong> (${{pct}}%)
        <span class="progress-bar"><span class="progress-fill" style="width:${{pct}}%"></span></span>
      </span>
    `;

    const list = $('#item-list');
    if (!rows.length) {{
      list.innerHTML = '<div class="empty">No archived files match your current search or filter.</div>';
      return;
    }}

    list.innerHTML = rows.map((it) => {{
      const checked = Boolean(doneMap[it.rel_path]);
      const stBadge = it.status && it.status !== 'done' && it.status !== 'local'
        ? `<span class="badge ${{esc(it.status)}}">${{esc(it.status)}}</span>` : '';
      const topicBadge = it.topic ? `<span class="badge">${{esc(it.topic)}}</span>` : '';
      const capHtml = it.caption && it.caption !== it.filename
        ? `<p class="caption">${{esc(it.caption)}}</p>` : '';
      return `
        <article class="item ${{checked ? 'checked' : ''}}">
          <input class="item-check" type="checkbox" data-rel="${{esc(it.rel_path)}}" ${{checked ? 'checked' : ''}} title="Mark as studied" />
          <div>
            <div class="item-top">
              <span class="idx">#${{esc(it.id || it.index)}}</span>
              <span class="badge ${{esc(it.category)}}">${{esc(it.ext)}}</span>
              ${{topicBadge}}
              ${{stBadge}}
              ${{it.exists
                ? `<a class="title" href="${{esc(it.href)}}" target="_blank" rel="noopener">${{esc(it.filename)}}</a>`
                : `<span class="title">${{esc(it.filename)}}</span>`}}
            </div>
            ${{capHtml}}
            <div class="sub">
              <span>${{esc(it.size_label)}}</span>
              ${{it.date ? `<span>${{esc(it.date)}}</span>` : ''}}
              ${{it.rel_path !== it.filename ? `<span>${{esc(it.rel_path)}}</span>` : ''}}
            </div>
          </div>
          <div class="actions">
            ${{canPreview(it) ? `<button class="btn primary" data-preview="${{esc(it.rel_path)}}" type="button">Preview</button>` : ''}}
            ${{it.exists ? `<a class="btn" href="${{esc(it.href)}}" target="_blank" rel="noopener">Open</a>` : ''}}
          </div>
        </article>
      `;
    }}).join('');

    list.querySelectorAll('.item-check').forEach((cb) => {{
      cb.addEventListener('change', () => {{
        if (cb.checked) doneMap[cb.dataset.rel] = true;
        else delete doneMap[cb.dataset.rel];
        saveDone();
        render();
      }});
    }});
    list.querySelectorAll('[data-preview]').forEach((btn) => {{
      btn.addEventListener('click', () => {{
        const match = DATA.items.find((x) => x.rel_path === btn.dataset.preview);
        if (match) openPreview(match);
      }});
    }});
  }}

  $('#search-input').addEventListener('input', render);
  $('#topic-select').addEventListener('change', render);
  $('#sort-select').addEventListener('change', render);
  document.querySelectorAll('[data-cat]').forEach((btn) => {{
    btn.addEventListener('click', () => {{
      activeCat = btn.dataset.cat;
      document.querySelectorAll('[data-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      render();
    }});
  }});

  render();
}})();
</script>
</body>
</html>
"""
    out_path = folder / "index.html"
    out_path.write_text(page, encoding="utf-8")
    return out_path
