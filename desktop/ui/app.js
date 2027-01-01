/* Shelfline Windows Desktop UI Controller */
(() => {
  const GITHUB_REPO = 'https://github.com/codehashira23/tg-downloader-telethon';

  const TAB_META = {
    download: {
      title: 'Download',
      subtitle: 'Archive courses, lectures, PDFs, and notes in exact chronological order.',
    },
    library: {
      title: 'Library',
      subtitle: 'Browse saved offline channel folders, disk usage, and manifest completion.',
    },
    activity: {
      title: 'Activity',
      subtitle: 'Real-time transfer speed, retries, FloodWait pauses, and session logs.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure API credentials, storage, speed tuning, and inspect source code.',
    },
  };

  const state = {
    config: {},
    meta: {},
    snapshot: null,
    library: null,
    logFilter: 'all',
    pollTimer: null,
    toastTimer: null,
    dirty: false,
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function hasApi() {
    return Boolean(window.pywebview && window.pywebview.api);
  }

  function showToast(msg, isError = false) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.toggle('error', isError);
    el.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3200);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}h ${m}m ${r}s`;
    if (m > 0) return `${m}m ${r}s`;
    return `${r}s`;
  }

  async function copyText(text, successLabel = 'Copied to clipboard') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successLabel);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? successLabel : 'Copy failed', !ok);
    }
  }

  // --- Navigation ---

  function switchTab(tabId) {
    if (!TAB_META[tabId]) return;
    $$('.nav-item').forEach((btn) => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    $$('.view').forEach((view) => {
      view.hidden = view.id !== `view-${tabId}`;
    });
    $('#page-title').textContent = TAB_META[tabId].title;
    $('#page-subtitle').textContent = TAB_META[tabId].subtitle;

    if (tabId === 'library') {
      refreshLibrary();
    } else if (tabId === 'activity' && state.snapshot) {
      drawSparkline(state.snapshot.speed_history || []);
    }
  }

  function switchSubtab(subId) {
    $$('.subtab').forEach((btn) => {
      const active = btn.dataset.subtab === subId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    $$('.subview').forEach((panel) => {
      panel.hidden = panel.id !== `subview-${subId}`;
    });
    // Hide save bar on About & Source tab since it's read-only
    $('#settings-savebar').hidden = subId === 'about';
  }

  // --- Populate Config & Metadata ---

  function populateConfig(cfg, meta) {
    state.config = cfg || {};
    state.meta = meta || {};
    state.dirty = false;

    $('#app-version-tag').textContent = `v${meta.app_version || '0.1.0'} · Win`;
    $('#about-runtime-meta').textContent =
      `v${meta.app_version || '0.1.0'} · Python ${meta.python_version || '3.11'} + Edge WebView2${meta.frozen ? ' (Standalone EXE)' : ' (Dev mode)'}`;

    $('#cfg-api-id').value = cfg.TG_API_ID ?? '';
    $('#cfg-api-hash').value = cfg.TG_API_HASH ?? '';
    $('#cfg-session-name').value = cfg.TG_SESSION_NAME ?? 'tg_downloader';
    $('#cfg-output-dir').value = cfg.TG_OUTPUT_DIR ?? 'downloads';
    $('#cfg-max-retries').value = cfg.TG_MAX_RETRIES ?? 5;
    $('#cfg-delay').value = cfg.TG_DOWNLOAD_DELAY ?? 0;
    $('#cfg-flush-files').value = cfg.TG_MANIFEST_FLUSH_FILES ?? 20;
    $('#cfg-flush-secs').value = cfg.TG_MANIFEST_FLUSH_SECONDS ?? 30;
    $('#cfg-progress-sec').value = cfg.TG_PROGRESS_UPDATE_SEC ?? 1.0;

    $('#cfg-concurrency').value = cfg.TG_MAX_GLOBAL_DOWNLOADS ?? cfg.TG_CONCURRENCY ?? 2;
    $('#cfg-multipart').checked = Boolean(cfg.TG_ENABLE_MULTIPART);
    $('#cfg-part-size').value = cfg.TG_PART_SIZE_MB ?? 8;
    $('#cfg-parallel-parts').value = cfg.TG_MAX_PARALLEL_PARTS ?? 4;
    $('#cfg-request-size').value = String(cfg.TG_REQUEST_SIZE_BYTES ?? 2097152);
    $('#cfg-merge-buf').value = cfg.TG_MERGE_BUFFER_MB ?? 16;

    // Labels & status pills
    const verTag = $('#app-version-tag');
    if (verTag && meta.app_version) verTag.textContent = `v${meta.app_version} · Win`;
    const aboutMeta = $('#about-runtime-meta');
    if (aboutMeta && meta.app_version) {
      aboutMeta.textContent = `v${meta.app_version} · Python ${meta.python_version || ''} + Edge WebView2`;
    }
    $('#cfg-env-path-label').textContent = meta.env_path || '.env';
    const storageLbl = $('#cfg-storage-label');
    if (storageLbl) storageLbl.textContent = meta.credential_storage || 'Windows Credential Manager (DPAPI)';
    const envBadge = $('#cfg-env-badge');
    envBadge.textContent = meta.keyring_available ? 'DPAPI encrypted' : (meta.env_exists ? '.env loaded' : 'new .env');
    envBadge.classList.toggle('teal-chip', Boolean(meta.keyring_available));
    $('#dl-output-preview').textContent = `Output: ${meta.output_dir_resolved || cfg.TG_OUTPUT_DIR || 'downloads'}`;
    $('#defender-cmd-text').textContent = meta.defender_command || 'Add-MpPreference -ExclusionPath "downloads"';

    const cryptgOk = Boolean(meta.cryptg_available);
    $('#sidebar-cryptg-chip').textContent = cryptgOk ? 'cryptg on' : 'cryptg off';
    $('#speed-cryptg-badge').textContent = cryptgOk ? 'cryptg accelerated ✓' : 'cryptg missing (slower)';
    $('#speed-cryptg-badge').classList.toggle('teal-chip', cryptgOk);

    const activePreset = meta.active_preset || 'custom';
    const presetLabel = activePreset.charAt(0).toUpperCase() + activePreset.slice(1);
    $('#sidebar-preset-chip').textContent = presetLabel;
    $('#active-preset-chip').textContent = `Active: ${presetLabel}`;
    $('#dl-preset-summary').textContent = cfg.TG_ENABLE_MULTIPART
      ? `Multipart · ${cfg.TG_MAX_GLOBAL_DOWNLOADS}×${cfg.TG_MAX_PARALLEL_PARTS}`
      : `Stream · ${cfg.TG_MAX_GLOBAL_DOWNLOADS}×`;

    $$('.preset-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.preset === activePreset);
    });

    // Source files table
    renderSourceFiles(meta.source_files || [], Boolean(meta.repo_mode));

    // Session dot preview before async online verify
    const sDot = $('#sidebar-session-dot');
    if (!cfg.TG_API_ID || !cfg.TG_API_HASH) {
      sDot.className = 'dot warn';
      $('#sidebar-session-text').textContent = 'Setup API keys';
    } else if (meta.session_exists) {
      sDot.className = 'dot ok';
      $('#sidebar-session-text').textContent = 'Session saved';
    } else {
      sDot.className = 'dot warn';
      $('#sidebar-session-text').textContent = 'Sign in needed';
    }
    $('#settings-save-status').textContent = 'Changes are written cleanly to your local .env file.';
  }

  function renderSourceFiles(files, repoMode) {
    $('#source-mode-hint').textContent = repoMode
      ? 'Running inside the repository — click Open to edit locally, Folder to reveal in Explorer, or GitHub to view online.'
      : 'Running standalone — buttons open the exact source files on GitHub so anyone can read, fork, or build.';
    const tbody = $('#source-files-body');
    if (!files.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="empty-cell">No source entries available.</td></tr>';
      return;
    }
    tbody.innerHTML = files
      .map((f) => {
        const localBtn = f.local_exists
          ? `<button class="btn btn-ghost sm-btn" data-src-id="${esc(f.id)}" data-src-mode="auto" type="button">Open</button>
             <button class="btn btn-ghost sm-btn" data-src-id="${esc(f.id)}" data-src-mode="reveal" type="button">Folder</button>`
          : '';
        return `
          <tr>
            <td class="primary mono">${esc(f.label)}</td>
            <td>${esc(f.role)}</td>
            <td class="right">
              <div class="action-buttons" style="justify-content:flex-end;">
                ${localBtn}
                <button class="btn btn-ghost sm-btn" data-src-id="${esc(f.id)}" data-src-mode="github" type="button">GitHub</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-src-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!hasApi()) return showToast('Desktop API unavailable in preview mode.', true);
        window.pywebview.api.open_source_file(btn.dataset.srcId, btn.dataset.srcMode);
      });
    });
  }

  function collectConfigForm() {
    return {
      TG_API_ID: $('#cfg-api-id').value.trim(),
      TG_API_HASH: $('#cfg-api-hash').value.trim(),
      TG_SESSION_NAME: $('#cfg-session-name').value.trim() || 'tg_downloader',
      TG_OUTPUT_DIR: $('#cfg-output-dir').value.trim() || 'downloads',
      TG_MAX_RETRIES: Number($('#cfg-max-retries').value || 5),
      TG_DOWNLOAD_DELAY: Number($('#cfg-delay').value || 0),
      TG_MANIFEST_FLUSH_FILES: Number($('#cfg-flush-files').value || 20),
      TG_MANIFEST_FLUSH_SECONDS: Number($('#cfg-flush-secs').value || 30),
      TG_PROGRESS_UPDATE_SEC: Number($('#cfg-progress-sec').value || 1.0),
      TG_CONCURRENCY: Number($('#cfg-concurrency').value || 2),
      TG_MAX_GLOBAL_DOWNLOADS: Number($('#cfg-concurrency').value || 2),
      TG_ENABLE_MULTIPART: $('#cfg-multipart').checked,
      TG_PART_SIZE_MB: Number($('#cfg-part-size').value || 8),
      TG_MAX_PARALLEL_PARTS: Number($('#cfg-parallel-parts').value || 4),
      TG_REQUEST_SIZE_BYTES: Number($('#cfg-request-size').value || 2097152),
      TG_MERGE_BUFFER_MB: Number($('#cfg-merge-buf').value || 16),
    };
  }

  // --- Session & Auth ---

  async function verifySessionStatus() {
    if (!hasApi()) return;
    $('#auth-badge-label').textContent = 'Checking…';
    $('#auth-badge-dot').className = 'dot busy';
    try {
      const res = await window.pywebview.api.check_session();
      const ok = Boolean(res.authorized);
      $('#auth-badge-dot').className = ok ? 'dot ok' : 'dot warn';
      $('#auth-badge-label').textContent = ok
        ? (res.user?.handle || res.user?.name || 'Authorized')
        : (res.configured ? 'Login needed' : 'No API keys');
      $('#auth-status-detail').textContent = res.reason || '';

      $('#sidebar-session-dot').className = ok ? 'dot ok' : 'dot warn';
      $('#sidebar-session-text').textContent = ok
        ? (res.user?.name || 'Signed in')
        : (res.configured ? 'Login needed' : 'Setup API keys');
    } catch {
      $('#auth-badge-dot').className = 'dot err';
      $('#auth-badge-label').textContent = 'Check failed';
    }
  }

  // --- Snapshot Rendering ---

  function renderSnapshot(snap) {
    if (!snap) return;
    state.snapshot = snap;

    const status = snap.status || 'idle';
    const running = ['connecting', 'scanning', 'downloading', 'paused'].includes(status);
    const stopping = status === 'stopping';

    $('#global-status-dot').className = `dot ${stopping ? 'warn' : status}`;
    $('#global-status-label').textContent = status.charAt(0).toUpperCase() + status.slice(1);

    const activeBadge = $('#nav-active-badge');
    activeBadge.hidden = !running && !stopping && snap.active_workers === 0;
    activeBadge.textContent = String(snap.active_workers || (running ? '•' : 0));

    $('#btn-start').disabled = running || stopping;
    $('#btn-pause').disabled = !running || stopping;
    $('#btn-stop').disabled = !running || stopping;
    $('#btn-pause').textContent = snap.paused ? 'Resume' : 'Pause';
    $('#btn-stop').textContent = stopping ? 'Stopping…' : 'Stop';

    const flood = Number(snap.flood_wait_sec || 0);
    $('#flood-banner').hidden = flood <= 0;
    $('#flood-secs').textContent = `${flood}s`;

    const speedMb = Number(snap.speed_mbps || 0).toFixed(2);
    const speedBits = Number(snap.speed_bits_mbps ?? (snap.speed_bps ? (snap.speed_bps * 8) / 1e6 : 0)).toFixed(1);
    $('#kpi-speed').innerHTML = `${speedMb} <small>MB/s</small>`;
    const bitsEl = $('#kpi-speed-bits');
    if (bitsEl) bitsEl.textContent = `${speedBits} Mbps · Task Manager scale`;
    $('#kpi-completed').textContent = String(snap.completed || 0);
    $('#kpi-skipped').textContent = String(snap.skipped || 0);
    $('#kpi-bytes').textContent = snap.bytes_label || '0 B';

    $('#progress-title').textContent = snap.channel_name
      ? `${snap.channel_name}${snap.channel_total > 1 ? ` (${snap.channel_index}/${snap.channel_total})` : ''}`
      : (running ? 'Connecting…' : 'No active job');
    $('#progress-detail').textContent = snap.message || 'Ready.';
    $('#progress-pct').textContent = `${Number(snap.progress_pct || 0).toFixed(1)}%`;
    $('#overall-progress-bar').style.width = `${Math.min(100, Number(snap.progress_pct || 0))}%`;

    // Active worker lanes
    const qList = $('#active-queue-list');
    const activeItems = snap.active_items || [];
    if (!activeItems.length) {
      qList.innerHTML = `<div class="empty-inline">${running ? 'Waiting for next media item…' : 'Active multipart and stream transfers will appear here in real time.'}</div>`;
    } else {
      qList.innerHTML = activeItems
        .map(
          (item) => `
          <div class="queue-item">
            <span class="queue-name mono" title="${esc(item.filename)}">${esc(item.filename)}</span>
            <span class="queue-meta mono">${esc(item.mode)} · ${esc(item.size_label)} · ${Number(item.pct || 0).toFixed(1)}%</span>
            <div class="progress-track thin queue-bar">
              <div class="progress-fill" style="width:${Math.min(100, Number(item.pct || 0))}%"></div>
            </div>
          </div>
        `
        )
        .join('');
    }

    // Recent finished
    const recent = snap.recent_items || [];
    $('#recent-count').textContent = `${recent.length} item${recent.length === 1 ? '' : 's'}`;
    const rBody = $('#recent-items-body');
    if (!recent.length) {
      rBody.innerHTML = '<tr><td colspan="4" class="empty-cell">No files completed in this session yet.</td></tr>';
    } else {
      rBody.innerHTML = recent
        .slice(0, 18)
        .map(
          (r) => `
          <tr>
            <td class="primary mono" style="max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(r.filename)}">${esc(r.filename)}</td>
            <td class="mono">${esc(r.size_label)}</td>
            <td><span class="status-tag ${esc(r.status)}">${esc(r.status)}</span></td>
            <td class="mono">${esc(r.time)}</td>
          </tr>
        `
        )
        .join('');
    }

    // Activity KPIs + Sparkline + Logs
    $('#spark-current').textContent = `${speedMb} MB/s · ${speedBits} Mbps`;
    $('#act-completed').textContent = String(snap.completed || 0);
    $('#act-skipped').textContent = String(snap.skipped || 0);
    $('#act-retries').textContent = String(snap.retries || 0);
    $('#act-failed').textContent = String(snap.failed || 0);
    $('#act-elapsed').textContent = formatDuration(snap.elapsed_sec || 0);

    if (!$('#view-activity').hidden) {
      drawSparkline(snap.speed_history || []);
    }
    renderLogs(snap.logs || []);
  }

  function renderLogs(logs) {
    const filter = state.logFilter;
    const filtered = filter === 'all' ? logs : logs.filter((l) => l.level === filter);
    const box = $('#log-console');
    if (!filtered.length) {
      box.innerHTML = '<div class="log-line info"><span class="ts">--:--:--</span><span class="lvl">INFO</span><span>No matching log entries.</span></div>';
      return;
    }
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = filtered
      .slice(-180)
      .map(
        (l) => `
        <div class="log-line ${esc(l.level)}">
          <span class="ts">${esc(l.time)}</span>
          <span class="lvl">${esc(l.level.toUpperCase())}</span>
          <span>${esc(l.message)}</span>
        </div>
      `
      )
      .join('');
    if (atBottom) box.scrollTop = box.scrollHeight;
  }

  function drawSparkline(samples) {
    const canvas = $('#speed-sparkline');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const padX = 36;
    const padY = 16;
    const plotW = w - padX - 12;
    const plotH = h - padY * 2;
    const maxVal = Math.max(4, ...samples, 1);

    // Gridlines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#6b7280';
    for (let i = 0; i <= 2; i++) {
      const y = padY + (plotH * i) / 2;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(w - 12, y);
      ctx.stroke();
      const label = (maxVal * (1 - i / 2)).toFixed(0);
      ctx.fillText(label, 8, y + 4);
    }

    if (!samples.length) {
      ctx.fillStyle = '#6b7280';
      ctx.font = '12px Segoe UI, sans-serif';
      ctx.fillText('Speed samples appear here once a download starts.', padX + 16, h / 2 + 4);
      return;
    }

    const pts = samples.map((v, idx) => ({
      x: padX + (samples.length === 1 ? plotW : (idx / (samples.length - 1)) * plotW),
      y: padY + plotH - (v / maxVal) * plotH,
    }));

    const grad = ctx.createLinearGradient(0, padY, 0, padY + plotH);
    grad.addColorStop(0, 'rgba(45, 212, 191, 0.28)');
    grad.addColorStop(1, 'rgba(94, 106, 210, 0.02)');

    ctx.beginPath();
    ctx.moveTo(pts[0].x, padY + plotH);
    pts.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length - 1].x, padY + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // --- Library ---

  async function refreshLibrary() {
    if (!hasApi()) return;
    const lib = await window.pywebview.api.scan_library();
    state.library = lib;
    $('#nav-lib-badge').textContent = String(lib.channel_count || 0);
    $('#lib-kpi-channels').textContent = String(lib.channel_count || 0);
    $('#lib-kpi-files').textContent = String(lib.total_files || 0);
    $('#lib-kpi-size').textContent = lib.total_size_label || '0 B';
    $('#lib-kpi-path').textContent = lib.output_dir || 'downloads';
    $('#lib-kpi-path').title = lib.output_dir || '';
    renderLibraryCards();
  }

  function renderLibraryCards() {
    const lib = state.library;
    const grid = $('#library-grid');
    if (!lib || !lib.channels || !lib.channels.length) {
      grid.innerHTML = '<div class="empty-cell">No archived channel folders found yet. Start a download to build your offline shelf.</div>';
      return;
    }
    const q = $('#lib-search-input').value.trim().toLowerCase();
    const list = q ? lib.channels.filter((c) => c.name.toLowerCase().includes(q)) : lib.channels;
    if (!list.length) {
      grid.innerHTML = '<div class="empty-cell">No folders match your search.</div>';
      return;
    }
    grid.innerHTML = list
      .map((c) => {
        const b = c.breakdown || {};
        const parts = [];
        if (b.video) parts.push(`${b.video} video`);
        if (b.doc) parts.push(`${b.doc} docs`);
        if (b.audio) parts.push(`${b.audio} audio`);
        if (b.image) parts.push(`${b.image} img`);
        if (b.archive) parts.push(`${b.archive} zip`);
        return `
          <div class="lib-card">
            <div class="lib-title">${esc(c.name)}</div>
            <div class="lib-meta mono">
              <span>${c.file_count} files · ${esc(c.size_label)}</span>
              <span class="${c.pending_count === 0 ? 'teal' : ''}">${c.completion_pct}%</span>
            </div>
            <div class="progress-track thin">
              <div class="progress-fill" style="width:${Math.min(100, c.completion_pct)}%"></div>
            </div>
            <div class="lib-breakdown mono">${esc(parts.join(' · ') || 'Empty')} · Updated ${esc(c.updated_at)}</div>
            <div class="lib-actions">
              <button class="btn btn-ghost sm-btn" data-open-folder="${esc(c.path)}" type="button">Open Folder</button>
              ${c.has_manifest ? `<button class="btn btn-ghost sm-btn" data-manifest="${esc(c.manifest_path)}" data-ch-name="${esc(c.name)}" type="button">Manifest</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-open-folder]').forEach((btn) => {
      btn.addEventListener('click', () => window.pywebview.api.open_folder(btn.dataset.openFolder));
    });
    grid.querySelectorAll('[data-manifest]').forEach((btn) => {
      btn.addEventListener('click', () => openManifestModal(btn.dataset.manifest, btn.dataset.chName));
    });
  }

  async function openManifestModal(manifestPath, channelName) {
    const res = await window.pywebview.api.read_manifest(manifestPath);
    if (!res.ok) return showToast(res.error || 'Could not read manifest.json', true);
    $('#manifest-modal-title').textContent = `${channelName} — manifest.json`;
    $('#manifest-modal-meta').textContent =
      `${res.done}/${res.total} done · ${res.pending} pending${res.truncated ? ' (showing first 80)' : ''}`;
    $('#manifest-modal-body').innerHTML = (res.entries || [])
      .map(
        (e) => `
        <tr>
          <td class="mono">${esc(e.id)}</td>
          <td><span class="status-tag ${esc(e.status)}">${esc(e.status)}</span></td>
          <td class="primary mono" style="max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(e.filename)}</td>
          <td class="mono">${esc(e.size_label)}</td>
        </tr>
      `
      )
      .join('') || '<tr><td colspan="4" class="empty-cell">Manifest is empty.</td></tr>';
    $('#manifest-modal').hidden = false;
  }

  // --- Event Binding ---

  function bindEvents() {
    $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    $$('.subtab').forEach((btn) => btn.addEventListener('click', () => switchSubtab(btn.dataset.subtab)));

    $('#sidebar-session-card').addEventListener('click', () => {
      switchTab('settings');
      switchSubtab('account');
    });
    $('#sidebar-session-card').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchTab('settings');
        switchSubtab('account');
      }
    });

    const openGithub = () => {
      if (hasApi()) window.pywebview.api.open_github();
      else copyText(GITHUB_REPO, 'GitHub URL copied');
    };
    $('#sidebar-github-btn').addEventListener('click', openGithub);
    $('#btn-about-github').addEventListener('click', openGithub);
    $('#btn-about-copy-clone').addEventListener('click', () =>
      copyText(`git clone ${GITHUB_REPO}.git`, 'git clone command copied')
    );
    $('#btn-about-open-data').addEventListener('click', () => hasApi() && window.pywebview.api.open_data_dir());
    $('#btn-open-repo-folder').addEventListener('click', () => hasApi() && window.pywebview.api.open_repo_root());
    $('#btn-open-downloads').addEventListener('click', () => hasApi() && window.pywebview.api.open_output_dir());
    $('#btn-lib-open-root').addEventListener('click', () => hasApi() && window.pywebview.api.open_output_dir());

    $$('[data-open-url]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (hasApi()) window.pywebview.api.open_url(btn.dataset.openUrl);
        else copyText(btn.dataset.openUrl, 'URL copied');
      });
    });

    // Download actions
    $('#btn-start').addEventListener('click', async () => {
      if (!hasApi()) return showToast('Run inside the Shelfline Windows app to start downloads.', true);
      const res = await window.pywebview.api.start_download(
        $('#channels-input').value,
        $('#from-id-input').value,
        $('#to-id-input').value
      );
      if (!res.ok) return showToast(res.error || 'Could not start download.', true);
      showToast('Download job started.');
      pollNow();
    });

    $('#btn-pause').addEventListener('click', async () => {
      if (!hasApi()) return;
      const res = await window.pywebview.api.toggle_pause();
      if (res.ok) {
        if (res.snapshot) renderSnapshot(res.snapshot);
        showToast(res.paused ? 'Download paused.' : 'Download resumed.');
      } else {
        showToast(res.message || 'Could not pause download.', true);
      }
      pollNow();
    });

    $('#btn-stop').addEventListener('click', async () => {
      if (!hasApi()) return;
      const res = await window.pywebview.api.stop_download();
      if (res.ok) {
        if (res.snapshot) renderSnapshot(res.snapshot);
        showToast('Stopping and flushing manifest.json…');
      } else {
        showToast(res.message || 'No active download to stop.', true);
      }
      pollNow();
    });

    // Library
    $('#btn-lib-refresh').addEventListener('click', refreshLibrary);
    $('#lib-search-input').addEventListener('input', renderLibraryCards);
    $('#btn-close-manifest').addEventListener('click', () => ($('#manifest-modal').hidden = true));
    $('#manifest-modal').addEventListener('click', (e) => {
      if (e.target === $('#manifest-modal')) $('#manifest-modal').hidden = true;
    });

    // Activity logs
    $$('[data-log-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.logFilter = btn.dataset.logFilter;
        $$('[data-log-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        renderLogs(state.snapshot?.logs || []);
      });
    });
    $('#btn-copy-logs').addEventListener('click', () => {
      const lines = (state.snapshot?.logs || []).map((l) => `[${l.time}] [${l.level.toUpperCase()}] ${l.message}`);
      copyText(lines.join('\n') || 'No logs yet.', 'Activity logs copied');
    });
    $('#btn-export-logs').addEventListener('click', async () => {
      if (!hasApi()) return;
      const res = await window.pywebview.api.export_logs();
      showToast(res.ok ? `Saved ${res.path}` : (res.error || 'Export failed'), !res.ok);
    });
    $('#btn-clear-logs').addEventListener('click', async () => {
      if (!hasApi()) return;
      await window.pywebview.api.clear_logs();
      pollNow();
    });

    // Settings inputs
    $('#btn-toggle-hash').addEventListener('click', () => {
      const inp = $('#cfg-api-hash');
      const showing = inp.type === 'text';
      inp.type = showing ? 'password' : 'text';
      $('#btn-toggle-hash').textContent = showing ? 'Show' : 'Hide';
    });

    $('#btn-browse-dir').addEventListener('click', async () => {
      if (!hasApi()) return showToast('Desktop API unavailable in preview mode.', true);
      const res = await window.pywebview.api.browse_output_dir();
      if (res.ok && res.path) {
        $('#cfg-output-dir').value = res.path;
        markDirty();
        showToast('Folder selected — click Save Settings to apply.');
      } else if (!res.cancelled && res.error) {
        showToast(res.error, true);
      }
    });

    $('#btn-copy-defender').addEventListener('click', () => {
      copyText($('#defender-cmd-text').textContent, 'Defender exclusion command copied');
    });

    $$('.preset-card').forEach((card) => {
      card.addEventListener('click', async () => {
        if (!hasApi()) return;
        const res = await window.pywebview.api.apply_preset(card.dataset.preset);
        if (res.ok) {
          populateConfig(res.config, res.meta);
          showToast(`Applied ${card.dataset.preset} preset.`);
        } else {
          showToast(res.error || 'Could not apply preset.', true);
        }
      });
    });

    $('#btn-save-settings').addEventListener('click', async () => {
      if (!hasApi()) return showToast('Desktop API unavailable in preview mode.', true);
      const res = await window.pywebview.api.save_config(collectConfigForm());
      if (res.ok) {
        populateConfig(res.config, res.meta);
        showToast('Settings saved to .env');
        refreshLibrary();
        verifySessionStatus();
      } else {
        showToast(res.error || 'Failed to save settings.', true);
      }
    });

    $('#btn-reset-settings').addEventListener('click', async () => {
      if (!hasApi()) return;
      const res = await window.pywebview.api.reset_defaults();
      if (res.ok) {
        populateConfig(res.config, res.meta);
        showToast('Reset to Balanced defaults (API credentials kept).');
      }
    });

    // Track unsaved edits
    $$('#view-settings input, #view-settings select').forEach((el) => {
      if (el.id.startsWith('auth-')) return;
      el.addEventListener('input', markDirty);
      el.addEventListener('change', markDirty);
    });

    // Auth flow
    $('#btn-auth-check').addEventListener('click', verifySessionStatus);
    $('#btn-auth-send-code').addEventListener('click', async () => {
      if (!hasApi()) return;
      $('#auth-feedback').textContent = 'Requesting OTP…';
      const res = await window.pywebview.api.login_send_code($('#auth-phone').value);
      if (!res.ok) {
        $('#auth-feedback').textContent = res.error || 'Could not send OTP.';
        return showToast(res.error || 'Login failed', true);
      }
      $('#auth-feedback').textContent = res.message || '';
      if (res.step === 'otp') $('#auth-otp-row').hidden = false;
      if (res.step === 'authorized') verifySessionStatus();
    });

    $('#btn-auth-verify-otp').addEventListener('click', async () => {
      if (!hasApi()) return;
      const res = await window.pywebview.api.login_verify_otp($('#auth-otp').value);
      if (!res.ok) {
        $('#auth-feedback').textContent = res.error || 'OTP rejected.';
        return showToast(res.error || 'OTP failed', true);
      }
      $('#auth-feedback').textContent = res.message || '';
      if (res.step === 'password') {
        $('#auth-pwd-row').hidden = false;
      } else if (res.step === 'authorized') {
        $('#auth-otp-row').hidden = true;
        $('#auth-pwd-row').hidden = true;
        verifySessionStatus();
        showToast('Signed in successfully.');
      }
    });

    $('#btn-auth-verify-pwd').addEventListener('click', async () => {
      if (!hasApi()) return;
      const res = await window.pywebview.api.login_verify_password($('#auth-pwd').value);
      if (!res.ok) {
        $('#auth-feedback').textContent = res.error || 'Password rejected.';
        return showToast(res.error || '2FA failed', true);
      }
      $('#auth-otp-row').hidden = true;
      $('#auth-pwd-row').hidden = true;
      $('#auth-feedback').textContent = res.message || '';
      verifySessionStatus();
      showToast('Signed in successfully.');
    });

    $('#btn-auth-logout').addEventListener('click', async () => {
      if (!hasApi()) return;
      const res = await window.pywebview.api.logout_session();
      if (!res.ok) return showToast(res.error || 'Sign out failed', true);
      showToast(res.message || 'Signed out.');
      verifySessionStatus();
    });

    const wipeBtn = $('#btn-auth-wipe');
    if (wipeBtn) {
      wipeBtn.addEventListener('click', async () => {
        if (!hasApi()) return;
        const res = await window.pywebview.api.wipe_credentials();
        if (!res.ok) return showToast(res.error || 'Could not wipe credentials.', true);
        populateConfig(res.config, res.meta);
        showToast(res.message || 'All credentials wiped.');
        verifySessionStatus();
      });
    }

    // In-app updater
    let pendingUpdate = null;
    const checkUpdBtn = $('#btn-check-updates');
    const installUpdBtn = $('#btn-install-update');
    const updStatus = $('#update-status-text');
    if (checkUpdBtn && installUpdBtn && updStatus) {
      checkUpdBtn.addEventListener('click', async () => {
        if (!hasApi()) return showToast('Update check requires the desktop app.', true);
        checkUpdBtn.disabled = true;
        checkUpdBtn.textContent = 'Checking…';
        updStatus.textContent = 'Contacting GitHub Releases…';
        installUpdBtn.hidden = true;
        pendingUpdate = null;
        try {
          const res = await window.pywebview.api.check_for_updates();
          if (!res.ok) {
            updStatus.textContent = res.error || 'Update check failed.';
            showToast(res.error || 'Could not check for updates.', true);
          } else if (res.update_available && res.download_url) {
            pendingUpdate = res;
            const sizeTxt = res.asset_size_mb ? ` (${res.asset_size_mb} MB)` : '';
            updStatus.textContent = `Update ready: v${res.latest_version}${sizeTxt} · SHA-256 ${res.expected_sha256 ? 'available' : 'pending'}`;
            installUpdBtn.hidden = false;
            installUpdBtn.textContent = `Install v${res.latest_version}`;
            showToast(`Shelfline v${res.latest_version} is available!`);
          } else {
            updStatus.textContent = res.message || 'You are up to date.';
            showToast(res.message || 'You are up to date.');
          }
        } finally {
          checkUpdBtn.disabled = false;
          checkUpdBtn.textContent = 'Check for Updates';
        }
      });

      installUpdBtn.addEventListener('click', async () => {
        if (!pendingUpdate || !hasApi()) return;
        installUpdBtn.disabled = true;
        installUpdBtn.textContent = 'Downloading & verifying…';
        updStatus.textContent = `Downloading v${pendingUpdate.latest_version} from GitHub Releases…`;
        const res = await window.pywebview.api.install_update(
          pendingUpdate.download_url,
          pendingUpdate.expected_sha256 || ''
        );
        if (!res.ok) {
          installUpdBtn.disabled = false;
          installUpdBtn.textContent = `Install v${pendingUpdate.latest_version}`;
          updStatus.textContent = res.error || 'Update failed.';
          showToast(res.error || 'Update failed.', true);
        } else {
          updStatus.textContent = res.message || 'Installer launched.';
          showToast(res.message || 'Launching updater…');
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#manifest-modal').hidden) {
        $('#manifest-modal').hidden = true;
      }
    });
  }

  function markDirty() {
    state.dirty = true;
    $('#settings-save-status').textContent = 'Unsaved changes — click Save Settings to write to .env.';
  }

  // --- Polling & Init ---

  function schedulePoll(isActive) {
    clearTimeout(state.pollTimer);
    state.pollTimer = setTimeout(pollNow, isActive ? 350 : 1000);
  }

  async function pollNow() {
    if (!hasApi()) return;
    let active = false;
    try {
      const snap = await window.pywebview.api.get_snapshot();
      renderSnapshot(snap);
      active = ['connecting', 'scanning', 'downloading', 'paused', 'stopping'].includes(snap.status);
    } catch {
      // ignore transient shutdown calls
    } finally {
      schedulePoll(active);
    }
  }

  async function init() {
    bindEvents();
    drawSparkline([]);

    if (!hasApi()) {
      // Browser preview fallback
      $('#sidebar-session-text').textContent = 'UI preview mode';
      $('#sidebar-cryptg-chip').textContent = 'cryptg on';
      renderSourceFiles(
        [
          { id: 'engine_core', label: 'tg_downloader.py', role: 'Core Telethon CLI & reusable download engine', local_exists: false, github_url: `${GITHUB_REPO}/blob/main/tg_downloader.py` },
          { id: 'desktop_entry', label: 'desktop/app.py', role: 'Windows app launcher & WebView2 window', local_exists: false, github_url: `${GITHUB_REPO}/blob/main/desktop/app.py` },
          { id: 'desktop_engine', label: 'desktop/backend/engine.py', role: 'Async download runner, pause/stop & login flow', local_exists: false, github_url: `${GITHUB_REPO}/blob/main/desktop/backend/engine.py` },
        ],
        false
      );
      return;
    }

    const boot = await window.pywebview.api.get_bootstrap();
    populateConfig(boot.config, boot.meta);
    renderSnapshot(boot.snapshot);
    refreshLibrary();
    verifySessionStatus();

    const active = ['connecting', 'scanning', 'downloading', 'paused', 'stopping'].includes(boot.snapshot?.status);
    schedulePoll(active);
  }

  window.addEventListener('pywebviewready', init);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (!hasApi()) setTimeout(init, 250);
    });
  } else if (!hasApi()) {
    setTimeout(init, 250);
  }
})();
