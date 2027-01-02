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
    guide: {
      title: 'Telegram API Setup',
      subtitle: 'Get your free api_id and api_hash from my.telegram.org and connect Shelfline in 2 minutes.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure API credentials, storage, speed tuning, themes, and source code.',
    },
  };

  const THEME_STORAGE_KEY = 'shelfline-theme';
  const THEMES = [
    {
      id: 'midnight',
      name: 'Midnight',
      mode: 'dark',
      isDefault: true,
      desc: 'Deep obsidian studio slate with balanced indigo and teal precision accents.',
      preview: {
        canvas: '#07080a',
        sidebar: '#0e1015',
        card: '#14171f',
        ink: '#f4f5f7',
        accent: '#5e6ad2',
        signal: '#2dd4bf',
      },
      spark: {
        line: '#2dd4bf',
        fillTop: 'rgba(45, 212, 191, 0.28)',
        fillBot: 'rgba(94, 106, 210, 0.02)',
        grid: 'rgba(255, 255, 255, 0.07)',
        text: '#6b7280',
      },
    },
    {
      id: 'amoled',
      name: 'AMOLED',
      mode: 'dark',
      desc: 'True pitch-black OLED surface with crisp hairlines, violet & cyan glow.',
      preview: {
        canvas: '#000000',
        sidebar: '#070709',
        card: '#111118',
        ink: '#fafafa',
        accent: '#7c5cff',
        signal: '#38bdf8',
      },
      spark: {
        line: '#38bdf8',
        fillTop: 'rgba(56, 189, 248, 0.26)',
        fillBot: 'rgba(124, 92, 255, 0.02)',
        grid: 'rgba(255, 255, 255, 0.09)',
        text: '#707887',
      },
    },
    {
      id: 'daylight',
      name: 'Daylight',
      mode: 'light',
      desc: 'Clean, airy neutral workspace with crisp slate typography and indigo accents.',
      preview: {
        canvas: '#f5f7fb',
        sidebar: '#ffffff',
        card: '#eef2f7',
        ink: '#0f172a',
        accent: '#4f46e5',
        signal: '#0f766e',
      },
      spark: {
        line: '#0f766e',
        fillTop: 'rgba(15, 118, 110, 0.20)',
        fillBot: 'rgba(79, 70, 229, 0.02)',
        grid: 'rgba(15, 23, 42, 0.09)',
        text: '#64748b',
      },
    },
    {
      id: 'sand',
      name: 'Sand',
      mode: 'light',
      desc: 'Warm paper-toned reading theme with espresso ink, terracotta & sage tones.',
      preview: {
        canvas: '#f4efe6',
        sidebar: '#fbf8f2',
        card: '#ebe2d2',
        ink: '#2b241d',
        accent: '#c25e2e',
        signal: '#1b6b61',
      },
      spark: {
        line: '#1b6b61',
        fillTop: 'rgba(27, 107, 97, 0.20)',
        fillBot: 'rgba(194, 94, 46, 0.02)',
        grid: 'rgba(58, 44, 30, 0.11)',
        text: '#7d6d5b',
      },
    },
  ];
  const THEME_MAP = Object.fromEntries(THEMES.map((t) => [t.id, t]));

  const state = {
    config: {},
    meta: {},
    snapshot: null,
    library: null,
    theme: 'midnight',
    authStatus: null,
    logFilter: 'all',
    pollTimer: null,
    toastTimer: null,
    dirty: false,
    // Joined Channels Browser
    joinedChannels: [],
    joinedFilter: 'all',
    joinedSelected: new Set(),
    // Manifest Inspector
    manifestPath: '',
    manifestFolder: '',
    manifestChannelName: '',
    manifestChannelTarget: '',
    manifestEntries: [],
    manifestVerified: false,
    manifestIssuesOnly: false,
    // Naming Rules
    lastFocusedTemplateInput: null,
    namingPreviewTimer: null,
    // Silent updater
    pendingUpdate: null,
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

  // --- Themes (2 Dark + 2 Light, Free) ---

  function getSavedLocalTheme() {
    try {
      const val = (localStorage.getItem(THEME_STORAGE_KEY) || '').trim().toLowerCase();
      return THEME_MAP[val] ? val : 'midnight';
    } catch {
      return 'midnight';
    }
  }

  function renderThemeGallery() {
    const darkHost = $('#theme-gallery-dark');
    const lightHost = $('#theme-gallery-light');
    if (!darkHost || !lightHost) return;

    const makeCard = (t) => {
      const p = t.preview;
      const active = t.id === state.theme;
      const modeLabel = t.mode === 'dark' ? 'Dark' : 'Light';
      return `
        <button class="theme-card ${active ? 'active' : ''}" data-theme-card="${esc(t.id)}" type="button" aria-pressed="${active}">
          <div class="theme-preview" style="background:${p.canvas};" aria-hidden="true">
            <div class="tp-sidebar" style="background:${p.sidebar};">
              <div class="tp-nav active" style="background:${p.accent};"></div>
              <div class="tp-nav" style="background:${p.ink};"></div>
              <div class="tp-nav" style="background:${p.ink};width:75%;"></div>
            </div>
            <div class="tp-main">
              <div class="tp-row">
                <span class="tp-title" style="background:${p.ink};opacity:0.8;"></span>
                <span class="tp-pill" style="background:${p.accent};"></span>
              </div>
              <div class="tp-cards">
                <div class="tp-card" style="background:${p.card};">
                  <div class="tp-line" style="background:${p.ink};"></div>
                  <div class="tp-bar" style="background:rgba(128,128,128,0.22);">
                    <div class="tp-bar-fill" style="width:72%;background:${p.signal};"></div>
                  </div>
                </div>
                <div class="tp-card" style="background:${p.card};">
                  <div class="tp-line" style="background:${p.ink};width:52%;"></div>
                  <div class="tp-bar" style="background:rgba(128,128,128,0.22);">
                    <div class="tp-bar-fill" style="width:45%;background:${p.accent};"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="theme-meta">
            <div class="theme-title-row">
              <span class="theme-name">${esc(t.name)}</span>
              ${t.isDefault ? '<span class="badge-mode mono">Default</span>' : ''}
            </div>
            <div class="theme-badges mono">
              <span class="badge-mode">${modeLabel}</span>
              <span class="badge-free">Free</span>
              <span class="badge-active" ${active ? '' : 'hidden'}>Active</span>
            </div>
          </div>
          <p class="theme-desc">${esc(t.desc)}</p>
        </button>
      `;
    };

    darkHost.innerHTML = THEMES.filter((t) => t.mode === 'dark').map(makeCard).join('');
    lightHost.innerHTML = THEMES.filter((t) => t.mode === 'light').map(makeCard).join('');

    $$('[data-theme-card]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeCard));
    });
  }

  function applyTheme(themeId, { persist = true, silent = false } = {}) {
    const normalized = String(themeId || '').trim().toLowerCase();
    const theme = THEME_MAP[normalized] || THEME_MAP.midnight;
    state.theme = theme.id;

    document.documentElement.setAttribute('data-theme', theme.id);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme.id);
    } catch {
      // ignore storage errors
    }

    $$('[data-theme-btn]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.themeBtn === theme.id));
    });

    $$('[data-theme-card]').forEach((card) => {
      const active = card.dataset.themeCard === theme.id;
      card.classList.toggle('active', active);
      card.setAttribute('aria-pressed', String(active));
      const badge = card.querySelector('.badge-active');
      if (badge) badge.hidden = !active;
    });

    const curLbl = $('#appearance-current-label');
    if (curLbl) {
      curLbl.textContent = `${theme.name} (${theme.mode === 'dark' ? 'Dark' : 'Light'} · Free)`;
    }

    if (!$('#view-activity').hidden) {
      drawSparkline(state.snapshot?.speed_history || []);
    }

    if (persist && hasApi() && typeof window.pywebview.api.set_theme === 'function') {
      window.pywebview.api.set_theme(theme.id).catch(() => {});
    }
    if (!silent) {
      showToast(`Theme switched to ${theme.name} (${theme.mode === 'dark' ? 'Dark' : 'Light'})`);
    }
  }

  function setStatusPill(el, dotClass, text) {
    if (!el) return;
    el.innerHTML = `<span class="dot ${esc(dotClass)}"></span><span>${esc(text)}</span>`;
  }

  function updateGuideStatus() {
    const hasId = Boolean(String(state.config?.TG_API_ID || '').trim());
    const hasHash = Boolean(String(state.config?.TG_API_HASH || '').trim());
    const missing = !hasId || !hasHash;

    setStatusPill($('#guide-status-id'), hasId ? 'ok' : 'warn', hasId ? 'TG_API_ID: Configured' : 'TG_API_ID: Not set');
    setStatusPill($('#guide-status-hash'), hasHash ? 'ok' : 'warn', hasHash ? 'TG_API_HASH: Configured' : 'TG_API_HASH: Not set');

    const auth = state.authStatus;
    if (auth) {
      if (auth.authorized) {
        setStatusPill($('#guide-status-session'), 'ok', `Session: ${auth.label || 'Signed in'}`);
      } else if (auth.label === 'Check failed') {
        setStatusPill($('#guide-status-session'), 'err', 'Session: Check failed');
      } else {
        setStatusPill($('#guide-status-session'), 'warn', `Session: ${auth.label || 'Sign in needed'}`);
      }
    } else if (state.meta?.session_exists) {
      setStatusPill($('#guide-status-session'), 'ok', 'Session: Saved locally');
    } else if (!missing) {
      setStatusPill($('#guide-status-session'), 'warn', 'Session: Sign in needed');
    } else {
      setStatusPill($('#guide-status-session'), 'warn', 'Session: Add keys first');
    }

    const storageEl = $('#guide-storage-label');
    if (storageEl && state.meta?.credential_storage) {
      storageEl.textContent = state.meta.credential_storage;
    }

    const navBadge = $('#nav-guide-badge');
    if (navBadge) {
      navBadge.hidden = !missing;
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
    const mainArea = $('.main-area');
    if (mainArea) mainArea.scrollTop = 0;

    if (tabId === 'library') {
      refreshLibrary();
    } else if (tabId === 'guide') {
      updateGuideStatus();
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
    // Hide save bar on read-only / instant-apply subtabs
    $('#settings-savebar').hidden = subId === 'about' || subId === 'appearance';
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

    // Speed limit
    const speedLim = Number(cfg.TG_MAX_SPEED_MBPS ?? 0);
    const speedInp = $('#cfg-speed-limit');
    if (speedInp) speedInp.value = String(speedLim);
    syncQuickSpeedSelect(speedLim);

    // Naming rules & templates
    const folderPresetEl = $('#cfg-folder-preset');
    const folderTplEl = $('#cfg-folder-template');
    const fnPresetEl = $('#cfg-filename-preset');
    const fnTplEl = $('#cfg-filename-template');
    const groupTopicEl = $('#cfg-group-by-topic');
    if (folderPresetEl) folderPresetEl.value = cfg.TG_FOLDER_TEMPLATE_PRESET || 'flat';
    if (folderTplEl) folderTplEl.value = cfg.TG_FOLDER_TEMPLATE ?? '';
    if (fnPresetEl) fnPresetEl.value = cfg.TG_FILENAME_TEMPLATE_PRESET || 'standard';
    if (fnTplEl) fnTplEl.value = cfg.TG_FILENAME_TEMPLATE || '{index:010d} - {caption}';
    if (groupTopicEl) groupTopicEl.checked = Boolean(cfg.TG_GROUP_BY_TOPIC);
    refreshNamingPreview();

    // System tray & notifications & update toggle
    const minTrayEl = $('#cfg-minimize-tray');
    if (minTrayEl) minTrayEl.checked = cfg.SHELFLINE_MINIMIZE_TO_TRAY !== false;
    const notifyEl = $('#cfg-notify-complete');
    if (notifyEl) notifyEl.checked = cfg.SHELFLINE_NOTIFY_ON_COMPLETE !== false;
    const analyticsEl = $('#cfg-analytics-opt-in');
    if (analyticsEl) analyticsEl.checked = cfg.SHELFLINE_ANALYTICS_OPT_IN === true;
    const updToggleEl = $('#cfg-check-updates-launch');
    if (updToggleEl) updToggleEl.checked = cfg.SHELFLINE_CHECK_UPDATES_ON_LAUNCH !== false;
    const trayBtn = $('#btn-minimize-tray');
    if (trayBtn) trayBtn.hidden = !Boolean(meta.tray_available);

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
    updateGuideStatus();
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
      TG_MAX_SPEED_MBPS: Number($('#cfg-speed-limit')?.value || 0),
      TG_FOLDER_TEMPLATE_PRESET: $('#cfg-folder-preset')?.value || 'flat',
      TG_FOLDER_TEMPLATE: $('#cfg-folder-template')?.value || '',
      TG_FILENAME_TEMPLATE_PRESET: $('#cfg-filename-preset')?.value || 'standard',
      TG_FILENAME_TEMPLATE: $('#cfg-filename-template')?.value || '{index:010d} - {caption}',
      TG_GROUP_BY_TOPIC: Boolean($('#cfg-group-by-topic')?.checked),
      SHELFLINE_MINIMIZE_TO_TRAY: Boolean($('#cfg-minimize-tray')?.checked),
      SHELFLINE_NOTIFY_ON_COMPLETE: Boolean($('#cfg-notify-complete')?.checked),
      SHELFLINE_ANALYTICS_OPT_IN: Boolean($('#cfg-analytics-opt-in')?.checked),
      SHELFLINE_CHECK_UPDATES_ON_LAUNCH: Boolean($('#cfg-check-updates-launch')?.checked),
    };
  }

  function syncQuickSpeedSelect(mbps) {
    const sel = $('#quick-speed-limit');
    if (!sel) return;
    const num = Number(mbps || 0);
    const match = Array.from(sel.options).find((opt) => Number(opt.value) === num);
    if (match) sel.value = match.value;
    else {
      // Show custom value option dynamically if user set e.g. 3.5 MB/s
      const existingCustom = sel.querySelector('option[data-custom="1"]');
      if (num > 0) {
        if (existingCustom) {
          existingCustom.value = String(num);
          existingCustom.textContent = `${num} MB/s`;
        } else {
          const opt = document.createElement('option');
          opt.value = String(num);
          opt.textContent = `${num} MB/s`;
          opt.dataset.custom = '1';
          sel.appendChild(opt);
        }
        sel.value = String(num);
      } else {
        sel.value = '0';
      }
    }
  }

  // --- Naming Rules Live Preview ---

  function refreshNamingPreview() {
    clearTimeout(state.namingPreviewTimer);
    state.namingPreviewTimer = setTimeout(async () => {
      const listEl = $('#naming-preview-list');
      const errEl = $('#naming-preview-error');
      if (!listEl) return;
      const folderTpl = $('#cfg-folder-template')?.value ?? '';
      const fnTpl = $('#cfg-filename-template')?.value ?? '{index:010d} - {caption}';
      const groupByTopic = Boolean($('#cfg-group-by-topic')?.checked);

      if (hasApi() && typeof window.pywebview.api.preview_naming === 'function') {
        const res = await window.pywebview.api.preview_naming(folderTpl, fnTpl, groupByTopic);
        if (!res.ok) {
          if (errEl) {
            errEl.textContent = res.error || 'Invalid template.';
            errEl.hidden = false;
          }
          return;
        }
        if (errEl) errEl.hidden = true;
        listEl.textContent = (res.examples || []).join('\n');
      } else {
        if (errEl) errEl.hidden = true;
        const folderPart = (groupByTopic && !folderTpl.includes('{topic}'))
          ? (folderTpl ? `{topic}/${folderTpl}` : '{topic}')
          : folderTpl;
        const prefix = folderPart ? `${folderPart}/` : '';
        listEl.textContent = `AI Engineering Course/${prefix}${fnTpl}.mp4`;
      }
    }, 120);
  }

  // --- Joined Channels Browser ---

  function openJoinedModal() {
    $('#joined-modal').hidden = false;
    if (!state.joinedChannels.length) {
      loadJoinedChannels();
    } else {
      renderJoinedChannels();
    }
  }

  async function loadJoinedChannels() {
    if (!hasApi()) {
      $('#joined-list').innerHTML = '<div class="empty-cell">Desktop API unavailable in preview mode.</div>';
      return;
    }
    const metaEl = $('#joined-modal-meta');
    const refreshBtn = $('#btn-joined-refresh');
    metaEl.textContent = 'Fetching public & private channels/groups from your account…';
    if (refreshBtn) refreshBtn.disabled = true;
    $('#joined-list').innerHTML = '<div class="empty-cell">Loading your joined channels and groups…</div>';
    try {
      const res = await window.pywebview.api.list_joined_channels();
      if (!res.ok) {
        metaEl.textContent = res.error || 'Could not load joined channels.';
        $('#joined-list').innerHTML = `<div class="empty-cell">${esc(res.error || 'Sign in first in Settings → Account & API.')}</div>`;
        return;
      }
      state.joinedChannels = res.channels || [];
      const validTargets = new Set(state.joinedChannels.map((c) => c.target));
      state.joinedSelected = new Set(
        Array.from(state.joinedSelected).filter((t) => validTargets.has(t))
      );
      metaEl.textContent = `Found ${state.joinedChannels.length} channel(s) & group(s). Check items to archive without copying links.`;
      renderJoinedChannels();
    } finally {
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  function getFilteredJoined() {
    const q = ($('#joined-search-input')?.value || '').trim().toLowerCase();
    const f = state.joinedFilter;
    return state.joinedChannels.filter((c) => {
      if (f === 'channel' && c.kind !== 'channel') return false;
      if (f === 'group' && c.kind !== 'group' && c.kind !== 'supergroup') return false;
      if (f === 'public' && c.is_private) return false;
      if (f === 'private' && !c.is_private) return false;
      if (f === 'forum' && !c.is_forum) return false;
      if (q) {
        const hay = `${c.title} ${c.username} ${c.id} ${c.kind}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function updateJoinedSelectedCount() {
    const el = $('#joined-selected-count');
    if (el) el.textContent = `${state.joinedSelected.size} selected`;
  }

  function renderJoinedChannels() {
    const listEl = $('#joined-list');
    const items = getFilteredJoined();
    updateJoinedSelectedCount();
    if (!items.length) {
      listEl.innerHTML = '<div class="empty-cell">No joined channels or groups match your filter.</div>';
      return;
    }
    listEl.innerHTML = items
      .map((c) => {
        const checked = state.joinedSelected.has(c.target);
        const members = c.participants_count > 0 ? `${c.participants_count.toLocaleString()} members` : '';
        return `
          <label class="joined-row ${checked ? 'selected' : ''}" data-joined-target="${esc(c.target)}">
            <input type="checkbox" ${checked ? 'checked' : ''} />
            <div>
              <div class="joined-title">${esc(c.title)}</div>
              <div class="joined-sub mono">${esc(c.username || `ID: ${c.id}`)}${members ? ` · ${esc(members)}` : ''}</div>
            </div>
            <div class="joined-badges mono">
              <span class="mini-tag">${esc(c.kind)}</span>
              <span class="mini-tag ${c.is_private ? 'priv' : 'pub'}">${c.is_private ? 'private' : 'public'}</span>
              ${c.is_forum ? '<span class="mini-tag forum">forum</span>' : ''}
            </div>
          </label>
        `;
      })
      .join('');

    listEl.querySelectorAll('.joined-row').forEach((row) => {
      const cb = row.querySelector('input[type="checkbox"]');
      const target = row.dataset.joinedTarget;
      cb.addEventListener('change', () => {
        if (cb.checked) state.joinedSelected.add(target);
        else state.joinedSelected.delete(target);
        row.classList.toggle('selected', cb.checked);
        updateJoinedSelectedCount();
      });
    });
  }

  function appendSelectedToQueue({ startImmediately = false } = {}) {
    const targets = Array.from(state.joinedSelected);
    if (!targets.length) return showToast('Select at least one channel or group first.', true);
    if (startImmediately && $('#btn-start').disabled) {
      return showToast('A download is already running. Use "Add to Queue" or stop the current job first.', true);
    }
    const input = $('#channels-input');
    if (startImmediately) {
      input.value = targets.join('\n');
    } else {
      const existing = input.value
        .replace(/,/g, '\n')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const merged = Array.from(new Set([...existing, ...targets]));
      input.value = merged.join('\n');
    }
    $('#joined-modal').hidden = true;
    showToast(`Added ${targets.length} channel(s) to queue.`);
    if (startImmediately) {
      $('#btn-start').click();
    }
  }

  // --- Silent Update Badge Helpers ---

  function applyUpdateResultToUi(res) {
    const navBadge = $('#nav-settings-badge');
    const subBadge = $('#subtab-about-badge');
    const installUpdBtn = $('#btn-install-update');
    const updStatus = $('#update-status-text');

    if (res && res.ok && res.update_available) {
      state.pendingUpdate = res;
      if (navBadge) {
        navBadge.textContent = `v${res.latest_version}`;
        navBadge.hidden = false;
      }
      if (subBadge) {
        subBadge.textContent = `v${res.latest_version}`;
        subBadge.hidden = false;
      }
      if (updStatus) {
        const sizeTxt = res.asset_size_mb ? ` (${res.asset_size_mb} MB)` : '';
        updStatus.textContent = `Update ready: v${res.latest_version}${sizeTxt} · SHA-256 ${res.expected_sha256 ? 'available' : 'pending'}`;
      }
      if (installUpdBtn && res.download_url) {
        installUpdBtn.hidden = false;
        installUpdBtn.textContent = `Install v${res.latest_version}`;
      }
    } else {
      if (navBadge) navBadge.hidden = true;
      if (subBadge) subBadge.hidden = true;
    }
  }

  async function runSilentUpdateCheck() {
    if (!hasApi()) return;
    if (state.config?.SHELFLINE_CHECK_UPDATES_ON_LAUNCH === false) return;
    try {
      const res = await window.pywebview.api.check_for_updates(true);
      if (res && res.ok) {
        applyUpdateResultToUi(res);
      }
    } catch {
      // Silent on launch — never bother user if offline or rate-limited
    }
  }

  // --- Session & Auth ---

  async function verifySessionStatus() {
    if (!hasApi()) return;
    $('#auth-badge-label').textContent = 'Checking…';
    $('#auth-badge-dot').className = 'dot busy';
    try {
      const res = await window.pywebview.api.check_session();
      const ok = Boolean(res.authorized);
      const label = ok
        ? (res.user?.handle || res.user?.name || 'Authorized')
        : (res.configured ? 'Login needed' : 'No API keys');
      state.authStatus = { authorized: ok, configured: Boolean(res.configured), label };
      $('#auth-badge-dot').className = ok ? 'dot ok' : 'dot warn';
      $('#auth-badge-label').textContent = label;
      $('#auth-status-detail').textContent = res.reason || '';

      $('#sidebar-session-dot').className = ok ? 'dot ok' : 'dot warn';
      $('#sidebar-session-text').textContent = ok
        ? (res.user?.name || 'Signed in')
        : (res.configured ? 'Login needed' : 'Setup API keys');
      updateGuideStatus();
    } catch {
      state.authStatus = { authorized: false, configured: false, label: 'Check failed' };
      $('#auth-badge-dot').className = 'dot err';
      $('#auth-badge-label').textContent = 'Check failed';
      updateGuideStatus();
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
    const sparkPalette = (THEME_MAP[state.theme] || THEME_MAP.midnight).spark;

    // Gridlines
    ctx.strokeStyle = sparkPalette.grid;
    ctx.lineWidth = 1;
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = sparkPalette.text;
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
      ctx.fillStyle = sparkPalette.text;
      ctx.font = '12px Segoe UI, sans-serif';
      ctx.fillText('Speed samples appear here once a download starts.', padX + 16, h / 2 + 4);
      return;
    }

    const pts = samples.map((v, idx) => ({
      x: padX + (samples.length === 1 ? plotW : (idx / (samples.length - 1)) * plotW),
      y: padY + plotH - (v / maxVal) * plotH,
    }));

    const grad = ctx.createLinearGradient(0, padY, 0, padY + plotH);
    grad.addColorStop(0, sparkPalette.fillTop);
    grad.addColorStop(1, sparkPalette.fillBot);

    ctx.beginPath();
    ctx.moveTo(pts[0].x, padY + plotH);
    pts.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length - 1].x, padY + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = sparkPalette.line;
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
              <button class="btn btn-ghost sm-btn" data-study-index="${esc(c.path)}" type="button" title="Generate and open offline searchable index.html">Study Index</button>
              ${c.has_manifest ? `<button class="btn btn-ghost sm-btn" data-manifest="${esc(c.manifest_path)}" data-ch-name="${esc(c.name)}" type="button">Manifest</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-open-folder]').forEach((btn) => {
      btn.addEventListener('click', () => window.pywebview.api.open_folder(btn.dataset.openFolder));
    });
    grid.querySelectorAll('[data-study-index]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await window.pywebview.api.generate_channel_index(btn.dataset.studyIndex, true);
        if (res.ok) showToast('Offline Study Index (index.html) opened.');
        else showToast(res.error || 'Could not generate index.html', true);
      });
    });
    grid.querySelectorAll('[data-manifest]').forEach((btn) => {
      btn.addEventListener('click', () => openManifestModal(btn.dataset.manifest, btn.dataset.chName));
    });
  }

  function renderManifestRows() {
    const entries = state.manifestEntries || [];
    const filtered = state.manifestIssuesOnly
      ? entries.filter((e) => (state.manifestVerified ? e.disk_status !== 'ok' : e.status !== 'done'))
      : entries;
    const diskCol = $('#manifest-disk-col');
    if (diskCol) diskCol.hidden = !state.manifestVerified;
    const colspan = state.manifestVerified ? 5 : 4;
    $('#manifest-modal-body').innerHTML = filtered
      .map((e) => {
        const diskCell = state.manifestVerified
          ? `<td><span class="status-tag ${esc(e.disk_status)}">${esc(e.disk_status === 'ok' ? 'OK' : e.disk_status)}</span></td>`
          : '';
        const sizeTxt = state.manifestVerified && e.disk_status === 'incomplete'
          ? `${e.disk_size_label} / ${e.size_label}`
          : e.size_label;
        return `
        <tr>
          <td class="mono">${esc(e.id)}</td>
          <td><span class="status-tag ${esc(e.status)}">${esc(e.status)}</span></td>
          ${diskCell}
          <td class="primary mono" style="max-width:380px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(e.filename)}">${esc(e.filename)}</td>
          <td class="mono">${esc(sizeTxt)}</td>
        </tr>`;
      })
      .join('') || `<tr><td colspan="${colspan}" class="empty-cell">${state.manifestIssuesOnly ? 'No missing or pending items found!' : 'Manifest is empty.'}</td></tr>`;
  }

  async function openManifestModal(manifestPath, channelName) {
    const res = await window.pywebview.api.read_manifest(manifestPath);
    if (!res.ok) return showToast(res.error || 'Could not read manifest.json', true);
    state.manifestPath = manifestPath;
    state.manifestFolder = res.folder || '';
    state.manifestChannelName = channelName;
    state.manifestChannelTarget = res.channel_target || '';
    state.manifestEntries = res.entries || [];
    state.manifestVerified = false;
    state.manifestIssuesOnly = false;
    $('#btn-manifest-filter-all').classList.add('active');
    $('#btn-manifest-filter-issues').classList.remove('active');
    const retryBtn = $('#btn-manifest-retry');
    if (retryBtn) retryBtn.textContent = 'Retry Missing / Failed';
    const hasMetaTarget = Boolean(res.channel_target);
    $('#manifest-retry-channel-row').hidden = hasMetaTarget;
    $('#manifest-retry-channel-input').value = res.channel_target || channelName || '';
    $('#manifest-modal-title').textContent = `${channelName} — manifest.json`;
    $('#manifest-modal-meta').textContent =
      `${res.done}/${res.total} done · ${res.pending} pending${res.truncated ? ` (showing first ${state.manifestEntries.length})` : ''}`;
    renderManifestRows();
    $('#manifest-modal').hidden = false;
  }

  async function runManifestVerify() {
    if (!state.manifestPath || !hasApi()) return;
    const btn = $('#btn-manifest-verify');
    btn.disabled = true;
    btn.textContent = 'Verifying…';
    try {
      const res = await window.pywebview.api.verify_manifest(state.manifestPath, false);
      if (!res.ok) return showToast(res.error || 'Verification failed', true);
      state.manifestEntries = res.entries || [];
      state.manifestVerified = true;
      if (res.channel_target) state.manifestChannelTarget = res.channel_target;
      const issues = Number(res.issues_count || 0);
      $('#manifest-modal-meta').textContent =
        `Verified: ${res.ok_count} OK · ${res.missing_count} missing · ${res.incomplete_count} incomplete · ${res.pending_count} pending${res.truncated ? ` (showing first ${state.manifestEntries.length})` : ''}`;
      const retryBtn = $('#btn-manifest-retry');
      if (retryBtn) retryBtn.textContent = issues > 0 ? `Retry Missing / Failed (${issues})` : 'Retry Missing / Failed';
      renderManifestRows();
      showToast(issues > 0 ? `Found ${issues} missing, incomplete, or pending item(s).` : 'All files verified OK on disk!');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Verify Files on Disk';
    }
  }

  async function runManifestRetry(channelOverride = '') {
    if (!state.manifestPath || !hasApi()) return;
    const rowEl = $('#manifest-retry-channel-row');
    const typedTarget = rowEl && !rowEl.hidden ? ($('#manifest-retry-channel-input')?.value || '').trim() : '';
    const target = channelOverride || typedTarget || state.manifestChannelTarget || '';
    const res = await window.pywebview.api.retry_manifest_items(state.manifestPath, target);
    if (!res.ok) {
      if (res.error && /find joined channel|not found|resolve/i.test(res.error)) {
        $('#manifest-retry-channel-row').hidden = false;
      }
      return showToast(res.error || 'Could not start retry.', true);
    }
    if (res.nothing_to_retry) {
      return showToast(res.message || 'Nothing to retry — all files are complete!');
    }
    $('#manifest-modal').hidden = true;
    switchTab('download');
    showToast(res.message || 'Retrying missing/failed items…');
    pollNow();
  }

  // --- Event Binding ---

  function bindEvents() {
    $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    $$('.subtab').forEach((btn) => btn.addEventListener('click', () => switchSubtab(btn.dataset.subtab)));
    $$('[data-theme-btn]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn));
    });
    $$('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
    });
    $$('[data-goto-account]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab('settings');
        switchSubtab('account');
        const idInp = $('#cfg-api-id');
        if (idInp) {
          setTimeout(() => {
            idInp.focus();
            idInp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 40);
        }
      });
    });
    $$('[data-goto-appearance]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab('settings');
        switchSubtab('appearance');
      });
    });
    $$('[data-copy-text]').forEach((btn) => {
      btn.addEventListener('click', () => {
        copyText(btn.dataset.copyText, btn.dataset.copyLabel || 'Copied to clipboard');
      });
    });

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

    // Joined Channels Browser
    const browseJoinedBtn = $('#btn-browse-joined');
    if (browseJoinedBtn) browseJoinedBtn.addEventListener('click', openJoinedModal);
    const closeJoinedBtn = $('#btn-close-joined');
    if (closeJoinedBtn) closeJoinedBtn.addEventListener('click', () => ($('#joined-modal').hidden = true));
    const joinedModal = $('#joined-modal');
    if (joinedModal) {
      joinedModal.addEventListener('click', (e) => {
        if (e.target === joinedModal) joinedModal.hidden = true;
      });
    }
    const joinedRefreshBtn = $('#btn-joined-refresh');
    if (joinedRefreshBtn) joinedRefreshBtn.addEventListener('click', loadJoinedChannels);
    const joinedSearch = $('#joined-search-input');
    if (joinedSearch) joinedSearch.addEventListener('input', renderJoinedChannels);
    $$('[data-joined-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.joinedFilter = btn.dataset.joinedFilter;
        $$('[data-joined-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        renderJoinedChannels();
      });
    });
    const selVisBtn = $('#btn-joined-select-visible');
    if (selVisBtn) {
      selVisBtn.addEventListener('click', () => {
        getFilteredJoined().forEach((c) => state.joinedSelected.add(c.target));
        renderJoinedChannels();
      });
    }
    const clearSelBtn = $('#btn-joined-clear');
    if (clearSelBtn) {
      clearSelBtn.addEventListener('click', () => {
        state.joinedSelected.clear();
        renderJoinedChannels();
      });
    }
    const addQueueBtn = $('#btn-joined-add-queue');
    if (addQueueBtn) addQueueBtn.addEventListener('click', () => appendSelectedToQueue({ startImmediately: false }));
    const archiveSelBtn = $('#btn-joined-archive-now');
    if (archiveSelBtn) archiveSelBtn.addEventListener('click', () => appendSelectedToQueue({ startImmediately: true }));

    // Tray minimize button
    const minTrayBtn = $('#btn-minimize-tray');
    if (minTrayBtn) {
      minTrayBtn.addEventListener('click', async () => {
        if (!hasApi()) return;
        const res = await window.pywebview.api.minimize_to_tray();
        if (!res.ok) showToast(res.error || 'System tray unavailable.', true);
      });
    }

    // Quick speed limit dropdown on Download tab
    const quickSpeed = $('#quick-speed-limit');
    if (quickSpeed) {
      quickSpeed.addEventListener('change', async () => {
        const val = Number(quickSpeed.value || 0);
        const cfgSpeed = $('#cfg-speed-limit');
        if (cfgSpeed) cfgSpeed.value = String(val);
        if (!hasApi()) return;
        const res = await window.pywebview.api.set_speed_limit(val);
        if (res.ok) showToast(val > 0 ? `Speed capped at ${val} MB/s.` : 'Speed limit removed (unlimited).');
      });
    }

    // Speed limit quick chips in Settings -> Speed
    $$('[data-set-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.setSpeed || 0);
        $('#cfg-speed-limit').value = String(val);
        markDirty();
      });
    });

    // Naming rules & template controls
    const folderPresetEl = $('#cfg-folder-preset');
    const folderTplEl = $('#cfg-folder-template');
    const fnPresetEl = $('#cfg-filename-preset');
    const fnTplEl = $('#cfg-filename-template');
    const groupTopicEl = $('#cfg-group-by-topic');
    const FOLDER_PRESETS = {
      flat: '',
      month: '{year}-{month}',
      year_month: '{year}/{month}',
      topic: '{topic}',
      topic_month: '{topic}/{year}-{month}',
    };
    const FN_PRESETS = {
      standard: '{index:010d} - {caption}',
      short_index: '{index:03d}_{caption}',
      index_filename: '{index:03d}_{filename}',
      date_index: '{date}_{index:03d}_{caption}',
      date_filename: '{date}_{filename}',
      caption_only: '{caption}',
      filename_only: '{filename}',
    };
    if (folderPresetEl && folderTplEl) {
      folderPresetEl.addEventListener('change', () => {
        if (folderPresetEl.value in FOLDER_PRESETS) {
          folderTplEl.value = FOLDER_PRESETS[folderPresetEl.value];
        }
        refreshNamingPreview();
      });
      folderTplEl.addEventListener('focus', () => (state.lastFocusedTemplateInput = folderTplEl));
      folderTplEl.addEventListener('input', () => {
        const val = folderTplEl.value.trim().replace(/\\/g, '/').replace(/^\/|\/$/g, '');
        const match = Object.entries(FOLDER_PRESETS).find(([, tpl]) => tpl === val);
        folderPresetEl.value = match ? match[0] : 'custom';
        refreshNamingPreview();
      });
    }
    if (fnPresetEl && fnTplEl) {
      fnPresetEl.addEventListener('change', () => {
        if (fnPresetEl.value in FN_PRESETS) {
          fnTplEl.value = FN_PRESETS[fnPresetEl.value];
        }
        refreshNamingPreview();
      });
      fnTplEl.addEventListener('focus', () => (state.lastFocusedTemplateInput = fnTplEl));
      fnTplEl.addEventListener('input', () => {
        const val = fnTplEl.value.trim();
        const match = Object.entries(FN_PRESETS).find(([, tpl]) => tpl === val);
        fnPresetEl.value = match ? match[0] : 'custom';
        refreshNamingPreview();
      });
    }
    if (groupTopicEl) {
      groupTopicEl.addEventListener('change', refreshNamingPreview);
    }
    $$('[data-insert-token]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const target = state.lastFocusedTemplateInput || fnTplEl;
        if (!target) return;
        const tok = chip.dataset.insertToken;
        const start = target.selectionStart ?? target.value.length;
        const end = target.selectionEnd ?? target.value.length;
        target.value = target.value.slice(0, start) + tok + target.value.slice(end);
        target.focus();
        target.setSelectionRange(start + tok.length, start + tok.length);
        target.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });
    const resetNamingBtn = $('#btn-reset-naming');
    if (resetNamingBtn) {
      resetNamingBtn.addEventListener('click', () => {
        if (folderPresetEl) folderPresetEl.value = 'flat';
        if (folderTplEl) folderTplEl.value = '';
        if (fnPresetEl) fnPresetEl.value = 'standard';
        if (fnTplEl) fnTplEl.value = '{index:010d} - {caption}';
        if (groupTopicEl) groupTopicEl.checked = false;
        markDirty();
        refreshNamingPreview();
        showToast('Naming rules reset to defaults (click Save Settings to apply).');
      });
    }

    // Instant toggle for silent update check on launch
    const updToggle = $('#cfg-check-updates-launch');
    if (updToggle) {
      updToggle.addEventListener('change', async () => {
        if (!hasApi()) return;
        const res = await window.pywebview.api.set_preference(
          'SHELFLINE_CHECK_UPDATES_ON_LAUNCH',
          updToggle.checked
        );
        if (res.ok) {
          state.config.SHELFLINE_CHECK_UPDATES_ON_LAUNCH = updToggle.checked;
          showToast(updToggle.checked ? 'Will check for updates silently on launch.' : 'Launch update checks disabled.');
        }
      });
    }

    // Library
    $('#btn-lib-refresh').addEventListener('click', refreshLibrary);
    $('#lib-search-input').addEventListener('input', renderLibraryCards);
    $('#btn-close-manifest').addEventListener('click', () => ($('#manifest-modal').hidden = true));
    $('#manifest-modal').addEventListener('click', (e) => {
      if (e.target === $('#manifest-modal')) $('#manifest-modal').hidden = true;
    });
    $('#btn-manifest-verify').addEventListener('click', runManifestVerify);
    $('#btn-manifest-retry').addEventListener('click', () => runManifestRetry());
    $('#btn-manifest-retry-confirm').addEventListener('click', () => {
      runManifestRetry($('#manifest-retry-channel-input').value.trim());
    });
    $('#btn-manifest-open-index').addEventListener('click', async () => {
      if (!state.manifestFolder || !hasApi()) return;
      const res = await window.pywebview.api.generate_channel_index(state.manifestFolder, true);
      if (res.ok) showToast('Offline Study Index opened in browser.');
      else showToast(res.error || 'Could not generate index.html', true);
    });
    $('#btn-manifest-filter-all').addEventListener('click', () => {
      state.manifestIssuesOnly = false;
      $('#btn-manifest-filter-all').classList.add('active');
      $('#btn-manifest-filter-issues').classList.remove('active');
      renderManifestRows();
    });
    $('#btn-manifest-filter-issues').addEventListener('click', () => {
      state.manifestIssuesOnly = true;
      $('#btn-manifest-filter-issues').classList.add('active');
      $('#btn-manifest-filter-all').classList.remove('active');
      renderManifestRows();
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

    const browseBtn = $('#btn-browse-dir');
    browseBtn.addEventListener('click', async () => {
      if (!hasApi()) return showToast('Desktop API unavailable in preview mode.', true);
      if (browseBtn.disabled) return;
      browseBtn.disabled = true;
      try {
        const res = await window.pywebview.api.browse_output_dir();
        if (res.ok && res.path) {
          $('#cfg-output-dir').value = res.path;
          markDirty();
          showToast('Folder selected — click Save Settings to apply.');
        } else if (!res.cancelled && res.error) {
          showToast(res.error, true);
        }
      } finally {
        browseBtn.disabled = false;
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
        state.authStatus = null;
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

    // Track unsaved edits (exclude auth inputs and auto-saved toggles)
    $$('#view-settings input, #view-settings select').forEach((el) => {
      if (el.id.startsWith('auth-') || el.id === 'cfg-check-updates-launch') return;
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
      state.authStatus = null;
      showToast(res.message || 'Signed out.');
      verifySessionStatus();
    });

    const wipeBtn = $('#btn-auth-wipe');
    if (wipeBtn) {
      wipeBtn.addEventListener('click', async () => {
        if (!hasApi()) return;
        const res = await window.pywebview.api.wipe_credentials();
        if (!res.ok) return showToast(res.error || 'Could not wipe credentials.', true);
        state.authStatus = null;
        populateConfig(res.config, res.meta);
        showToast(res.message || 'All credentials wiped.');
        verifySessionStatus();
      });
    }

    // In-app updater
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
        state.pendingUpdate = null;
        try {
          const res = await window.pywebview.api.check_for_updates(false);
          if (!res.ok) {
            updStatus.textContent = res.error || 'Update check failed.';
            showToast(res.error || 'Could not check for updates.', true);
          } else if (res.update_available && res.download_url) {
            applyUpdateResultToUi(res);
            showToast(`Shelfline v${res.latest_version} is available!`);
          } else {
            applyUpdateResultToUi(res);
            updStatus.textContent = res.message || 'You are up to date.';
            showToast(res.message || 'You are up to date.');
          }
        } finally {
          checkUpdBtn.disabled = false;
          checkUpdBtn.textContent = 'Check for Updates';
        }
      });

      installUpdBtn.addEventListener('click', async () => {
        const pending = state.pendingUpdate;
        if (!pending || !hasApi()) return;
        installUpdBtn.disabled = true;
        installUpdBtn.textContent = 'Downloading & verifying…';
        updStatus.textContent = `Downloading v${pending.latest_version} from GitHub Releases…`;
        const res = await window.pywebview.api.install_update(
          pending.download_url,
          pending.expected_sha256 || ''
        );
        if (!res.ok) {
          installUpdBtn.disabled = false;
          installUpdBtn.textContent = `Install v${pending.latest_version}`;
          updStatus.textContent = res.error || 'Update failed.';
          showToast(res.error || 'Update failed.', true);
        } else {
          updStatus.textContent = res.message || 'Installer launched.';
          showToast(res.message || 'Launching updater…');
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('#manifest-modal').hidden) $('#manifest-modal').hidden = true;
        if ($('#joined-modal') && !$('#joined-modal').hidden) $('#joined-modal').hidden = true;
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

  let eventsBound = false;
  let apiInitialized = false;

  async function init() {
    if (apiInitialized) return;
    if (!eventsBound) {
      renderThemeGallery();
      applyTheme(getSavedLocalTheme(), { persist: false, silent: true });
      bindEvents();
      drawSparkline([]);
      eventsBound = true;
    }

    if (!hasApi()) {
      // Browser preview fallback
      $('#sidebar-session-text').textContent = 'UI preview mode';
      $('#sidebar-cryptg-chip').textContent = 'cryptg on';
      updateGuideStatus();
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

    apiInitialized = true;
    const boot = await window.pywebview.api.get_bootstrap();
    const backendTheme = boot.config?.SHELFLINE_THEME || boot.meta?.theme;
    if (backendTheme && THEME_MAP[backendTheme]) {
      applyTheme(backendTheme, { persist: false, silent: true });
    }
    populateConfig(boot.config, boot.meta);
    renderSnapshot(boot.snapshot);
    if (boot.cached_update) {
      applyUpdateResultToUi(boot.cached_update);
    }
    refreshLibrary();
    verifySessionStatus();
    setTimeout(runSilentUpdateCheck, 2200);

    const active = ['connecting', 'scanning', 'downloading', 'paused', 'stopping'].includes(boot.snapshot?.status);
    schedulePoll(active);
  }

  window.addEventListener('pywebviewready', init);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (hasApi()) init();
      else setTimeout(init, 250);
    });
  } else if (hasApi()) {
    init();
  } else {
    setTimeout(init, 250);
  }
})();
