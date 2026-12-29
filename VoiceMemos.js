// iOS 5.1 Voice Memos: 1:1 recreation matching Apple's iPhone User Guide (pp. 133-135)
(() => {
  'use strict';

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('ios5.' + key)) ?? fallback; }
    catch { return fallback; }
  };
  function save(key, value) {
    try { localStorage.setItem('ios5.' + key, JSON.stringify(value)); }
    catch { /* Nonpersistent session still works. */ }
  }
  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pad = n => String(Math.floor(Math.max(0, n))).padStart(2, '0');
  const fmtDur = ms => `${pad(Math.floor(ms / 60000))}:${pad(Math.floor(ms / 1000) % 60)}`;
  const fmtShortDur = ms => `${Math.floor(ms / 60000)}:${pad(Math.floor(ms / 1000) % 60)}`;

  function playEffect(name) {
    const s = window.PhoneUI?.settings;
    if (s && (s.muted || !s.volume)) return;
    const vol = (s?.volume ?? 10) / 16;
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'play', kind: 'system', name, volume: vol })?.catch?.(() => {});
  }

  const LABELS = ['Memo', 'Podcast', 'Interview', 'Lecture', 'Idea', 'Meeting'];

  const MIC_SVG = `<svg class="vm-mic-svg" viewBox="0 0 160 220" aria-hidden="true">
    <defs>
      <linearGradient id="vm-chrome" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#4e5259"/><stop offset="22%" stop-color="#e4e7ec"/>
        <stop offset="48%" stop-color="#8b9098"/><stop offset="76%" stop-color="#eef1f5"/>
        <stop offset="100%" stop-color="#3e4248"/>
      </linearGradient>
      <linearGradient id="vm-body" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#22252a"/><stop offset="30%" stop-color="#646a73"/>
        <stop offset="65%" stop-color="#32363d"/><stop offset="100%" stop-color="#17191d"/>
      </linearGradient>
      <pattern id="vm-mesh" width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M0 0L6 6M6 0L0 6" stroke="#181a1e" stroke-width="1.2"/>
        <path d="M0 3H6M3 0V6" stroke="#ffffff2c" stroke-width=".6"/>
      </pattern>
      <radialGradient id="vm-cap" cx="38%" cy="32%" r="65%">
        <stop offset="0%" stop-color="#eef1f6"/><stop offset="55%" stop-color="#8a9099"/><stop offset="100%" stop-color="#2a2d33"/>
      </radialGradient>
    </defs>
    <!-- Studio condenser capsule -->
    <rect x="44" y="14" width="72" height="96" rx="36" fill="url(#vm-cap)" stroke="#1b1d21" stroke-width="1.5"/>
    <rect x="46" y="16" width="68" height="92" rx="34" fill="url(#vm-mesh)" opacity=".88"/>
    <rect x="42" y="64" width="76" height="9" rx="3" fill="url(#vm-chrome)" stroke="#23262b" stroke-width="1"/>
    <!-- Lower microphone body -->
    <rect x="52" y="108" width="56" height="44" rx="5" fill="url(#vm-body)" stroke="#15171a" stroke-width="1.4"/>
    <rect x="58" y="122" width="44" height="5" rx="2" fill="#181a1e"/>
    <!-- U-shaped swivel yoke mount -->
    <path d="M36 92v48c0 24 18 36 44 36s44-12 44-36V92" fill="none" stroke="url(#vm-chrome)" stroke-width="8" stroke-linecap="round"/>
    <circle cx="36" cy="92" r="7" fill="url(#vm-chrome)" stroke="#222" stroke-width="1.2"/>
    <circle cx="124" cy="92" r="7" fill="url(#vm-chrome)" stroke="#222" stroke-width="1.2"/>
    <!-- Stand stem & weighted desk base -->
    <rect x="74" y="176" width="12" height="22" fill="url(#vm-chrome)"/>
    <ellipse cx="80" cy="202" rx="50" ry="11" fill="url(#vm-body)" stroke="#4c5159" stroke-width="1.2"/>
    <ellipse cx="80" cy="199" rx="44" ry="7" fill="url(#vm-chrome)" opacity=".55"/>
  </svg>`;

  const VU_SVG = `<svg class="vm-vu-svg" viewBox="0 0 288 50" aria-hidden="true">
    <path d="M34 44 A126 126 0 0 1 200 18" fill="none" stroke="#2d2b26" stroke-width="2"/>
    <path d="M200 18 A126 126 0 0 1 254 44" fill="none" stroke="#c7211c" stroke-width="2.8"/>
    <g font-family="'Helvetica Neue',Helvetica,sans-serif" font-weight="700" font-size="9.5" text-anchor="middle">
      <text x="42" y="31" fill="#2d2b26">-20</text>
      <text x="82" y="21" fill="#2d2b26">-10</text>
      <text x="114" y="16" fill="#2d2b26">-7</text>
      <text x="142" y="14" fill="#2d2b26">-5</text>
      <text x="168" y="15" fill="#2d2b26">-3</text>
      <text x="196" y="18" fill="#2d2b26">0</text>
      <text x="224" y="24" fill="#c7211c">+1</text>
      <text x="248" y="34" fill="#c7211c">+3</text>
    </g>
    <text x="144" y="36" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#4f4a3f">VU</text>
  </svg>`;

  const LIST_ICON = '<svg viewBox="0 0 20 16" fill="currentColor"><circle cx="2" cy="3" r="1.5"/><rect x="6" y="2" width="13" height="2" rx="1"/><circle cx="2" cy="8" r="1.5"/><rect x="6" y="7" width="13" height="2" rx="1"/><circle cx="2" cy="13" r="1.5"/><rect x="6" y="12" width="13" height="2" rx="1"/></svg>';

  function loadMemos() {
    const raw = read('memos', null);
    if (!Array.isArray(raw)) {
      return [
        { id: 'vm1', label: 'Guitar Idea', ms: 14000, date: Date.now() - 7200000 },
        { id: 'vm2', label: 'Meeting Notes', ms: 32000, date: Date.now() - 86400000 }
      ];
    }
    return raw.map((item, i) => typeof item === 'number'
      ? { id: 'vm-' + i, label: 'Memo ' + (i + 1), ms: item, date: Date.now() - i * 3600000 }
      : { id: item.id || ('vm-' + i), label: item.label || 'Memo', ms: item.ms || 5000, date: item.date || Date.now() });
  }

  let memos = loadMemos();
  const persist = () => save('memos', memos);

  function open(container) {
    const root = document.createElement('div');
    root.className = 'vm-app';
    container.replaceChildren(root);

    let view = 'studio'; // 'studio' | 'list' | 'info' | 'trim'
    let viewAnim = '';
    let recStart = 0, recElapsed = 0, recPaused = false;
    let vuAngle = -42;
    let selectedId = memos[0]?.id || '';
    let playing = false, playPos = 0, speaker = true;
    let trimTarget = 100;

    const currentRecMs = () => recElapsed + (recStart ? performance.now() - recStart : 0);

    function renderStudio() {
      const recording = !!recStart;
      const active = recording || recPaused;
      return `<div class="vm-studio">
        <div class="vm-lcd">
          <div class="vm-lcd-time">${recording ? '<span class="vm-rec-dot"></span>' : ''}<span id="vm-rec-time">${fmtDur(currentRecMs())}</span></div>
          <small>${recording ? 'Recording' : recPaused ? 'Paused' : 'Voice Memos'}</small>
        </div>
        <div class="vm-mic-stage">
          <div class="vm-mic-glow" id="vm-glow"></div>
          ${MIC_SVG}
        </div>
      </div>
      <div class="vm-deck">
        <div class="vm-vu-bezel"><div class="vm-vu-face">
          ${VU_SVG}
          <div class="vm-vu-needle" id="vm-needle"></div>
          <div class="vm-vu-pivot"></div>
        </div></div>
        <div class="vm-controls">
          <button type="button" class="vm-deck-btn ${recording ? '' : 'rec-dot'}" data-vm="recToggle" aria-label="${recording ? 'Pause' : 'Record'}">
            ${recording ? 'Ⅱ' : '<i></i>'}
          </button>
          ${active
            ? '<button type="button" class="vm-deck-btn stop-sq" data-vm="recStop" aria-label="Stop"><i></i></button>'
            : ''}
          <button type="button" class="vm-deck-btn list-ic" data-vm="openList" aria-label="Voice Memos">${LIST_ICON}</button>
        </div>
      </div>`;
    }

    function renderList() {
      const sel = memos.find(m => m.id === selectedId) || memos[0] || null;
      if (sel) selectedId = sel.id;
      return `<div class="vm-light ${viewAnim}">
        <div class="vm-nav">
          <div><button type="button" class="vm-nbtn ${speaker ? 'blue' : ''}" data-vm="toggleSpeaker">Speaker</button></div>
          <strong>Voice Memos</strong>
          <div><button type="button" class="vm-nbtn blue" data-vm="toStudio">Done</button></div>
        </div>
        ${sel ? `<div class="vm-scrubber">
          <span id="vm-pcur">${fmtShortDur(playPos)}</span>
          <input type="range" id="vm-scrub" min="0" max="${sel.ms}" value="${Math.min(sel.ms, Math.round(playPos))}" aria-label="Playback position">
          <span id="vm-prem">-${fmtShortDur(Math.max(0, sel.ms - playPos))}</span>
        </div>` : ''}
        <div class="vm-scroll">${memos.map(m => {
          const isSel = m.id === selectedId;
          const dStr = new Date(m.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          return `<div class="vm-row ${isSel ? 'active' : ''}">
            <button type="button" class="vm-play-btn" data-vm="playRow" data-arg="${esc(m.id)}" aria-label="Play">${isSel && playing ? 'Ⅱ' : '▶'}</button>
            <button type="button" class="vm-row-info" data-vm="selectRow" data-arg="${esc(m.id)}">
              <b>${esc(m.label)}</b><small>${esc(dStr)}</small>
            </button>
            <span class="vm-row-dur">${fmtShortDur(m.ms)}</span>
            <button type="button" class="vm-detail-btn" data-vm="openInfo" data-arg="${esc(m.id)}" aria-label="Info"></button>
          </div>`;
        }).join('') || '<div style="padding:90px 24px;text-align:center;color:#888;font-weight:700;font-size:18px">No Voice Memos</div>'}</div>
        <div class="vm-foot">
          <button type="button" data-vm="shareMemo" ${sel ? '' : 'disabled'}>Share</button>
          <button type="button" class="red" data-vm="delSelected" ${sel ? '' : 'disabled'}>Delete</button>
        </div>
      </div>`;
    }

    function renderInfo() {
      const m = memos.find(x => x.id === selectedId);
      if (!m) { view = 'list'; return renderList(); }
      const full = new Date(m.date).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
      return `<div class="vm-light ${viewAnim}">
        <div class="vm-nav">
          <div><button type="button" class="vm-nbtn back" data-vm="openList">Voice Memos</button></div>
          <strong>Info</strong><div></div>
        </div>
        <div class="vm-stripes">
          <div class="vm-group">
            <div class="vm-grow">${esc(m.label)}<span>${fmtShortDur(m.ms)}</span></div>
            <div class="vm-grow" style="font-weight:400;color:#555;font-size:14px">${esc(full)}</div>
          </div>
          <div class="vm-group">
            ${LABELS.map(lbl => `<button type="button" class="vm-grow" data-vm="setLabel" data-arg="${lbl}">
              ${lbl}${m.label === lbl ? '<span style="color:#2b63b8;font-weight:700">✓</span>' : ''}
            </button>`).join('')}
          </div>
          <div class="vm-group">
            <button type="button" class="vm-grow" style="justify-content:center;color:#2b63b8" data-vm="openTrim">Trim Memo</button>
          </div>
        </div>
      </div>`;
    }

    function renderTrim() {
      const m = memos.find(x => x.id === selectedId);
      if (!m) { view = 'list'; return renderList(); }
      const nextMs = Math.max(1000, Math.round(m.ms * trimTarget / 100));
      return `<div class="vm-light ${viewAnim}">
        <div class="vm-nav">
          <div><button type="button" class="vm-nbtn" data-vm="openInfo" data-arg="${esc(m.id)}">Cancel</button></div>
          <strong>Trim Memo</strong><div></div>
        </div>
        <div class="vm-stripes">
          <div class="vm-group"><div class="vm-trim-bar">
            <div class="vm-trim-box">${fmtShortDur(nextMs)} / ${fmtShortDur(m.ms)}</div>
            <input type="range" id="vm-trim-range" min="20" max="100" value="${trimTarget}" style="width:100%;-webkit-appearance:auto;accent-color:#e8ad09">
          </div></div>
          <button type="button" class="vm-trim-btn" data-vm="applyTrim">Trim Voice Memo</button>
        </div>
      </div>`;
    }

    function render() {
      root.innerHTML = view === 'studio' ? renderStudio()
        : view === 'list' ? renderList()
        : view === 'info' ? renderInfo()
        : renderTrim();
      viewAnim = '';
      document.getElementById('device')?.classList.toggle('darkBar', view === 'studio');
    }

    function finishRecording() {
      const ms = Math.max(1000, currentRecMs());
      recStart = 0; recElapsed = 0; recPaused = false;
      playEffect('endRecord');
      const created = { id: 'vm-' + Date.now(), label: 'Memo', ms, date: Date.now() };
      memos.unshift(created);
      selectedId = created.id;
      persist();
    }

    const timer = setInterval(() => {
      if (view === 'studio') {
        const needle = root.querySelector('#vm-needle');
        const glow = root.querySelector('#vm-glow');
        if (recStart) {
          const ms = currentRecMs();
          const t = root.querySelector('#vm-rec-time');
          if (t) t.textContent = fmtDur(ms);
          const level = Math.abs(Math.sin(ms / 130) * 0.65 + Math.sin(ms / 47) * 0.35);
          const target = -42 + level * 82;
          vuAngle += (target - vuAngle) * (target > vuAngle ? 0.42 : 0.18);
          if (needle) needle.style.transform = `rotate(${vuAngle.toFixed(1)}deg)`;
          if (glow) glow.style.opacity = (level * 0.85).toFixed(2);
        } else if (vuAngle > -41.6) {
          vuAngle += (-42 - vuAngle) * 0.22;
          if (needle) needle.style.transform = `rotate(${vuAngle.toFixed(1)}deg)`;
          if (glow) glow.style.opacity = '0';
        }
      } else if (view === 'list' && playing) {
        const sel = memos.find(m => m.id === selectedId);
        if (!sel) { playing = false; return; }
        playPos += 80;
        if (playPos >= sel.ms) { playPos = 0; playing = false; render(); return; }
        const sc = root.querySelector('#vm-scrub');
        if (sc) sc.value = Math.round(playPos);
        const pc = root.querySelector('#vm-pcur');
        if (pc) pc.textContent = fmtShortDur(playPos);
        const pr = root.querySelector('#vm-prem');
        if (pr) pr.textContent = '-' + fmtShortDur(Math.max(0, sel.ms - playPos));
      }
    }, 80);

    root.addEventListener('input', e => {
      if (e.target.id === 'vm-scrub') {
        playPos = Number(e.target.value);
        const sel = memos.find(m => m.id === selectedId);
        const pc = root.querySelector('#vm-pcur');
        if (pc) pc.textContent = fmtShortDur(playPos);
        const pr = root.querySelector('#vm-prem');
        if (pr && sel) pr.textContent = '-' + fmtShortDur(Math.max(0, sel.ms - playPos));
      } else if (e.target.id === 'vm-trim-range') {
        trimTarget = Number(e.target.value);
        const m = memos.find(x => x.id === selectedId);
        const box = root.querySelector('.vm-trim-box');
        if (box && m) box.textContent = `${fmtShortDur(Math.max(1000, Math.round(m.ms * trimTarget / 100)))} / ${fmtShortDur(m.ms)}`;
      }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-vm]');
      if (!target) return;
      const act = target.dataset.vm;
      const arg = target.dataset.arg;

      switch (act) {
        case 'recToggle':
          if (recStart) {
            recElapsed += performance.now() - recStart;
            recStart = 0; recPaused = true;
          } else {
            if (!recPaused) playEffect('beginRecord');
            recStart = performance.now(); recPaused = false;
          }
          render(); break;
        case 'recStop':
          finishRecording(); render(); break;
        case 'openList':
          if (recStart || recPaused) finishRecording();
          viewAnim = view === 'studio' ? 'ios5-modal-up' : 'ios5-pop';
          playing = false; playPos = 0; view = 'list'; render(); break;
        case 'toStudio':
          playing = false; playPos = 0; view = 'studio'; render(); break;
        case 'toggleSpeaker':
          speaker = !speaker; render(); break;
        case 'selectRow':
          selectedId = arg; playing = false; playPos = 0; render(); break;
        case 'playRow':
          if (selectedId === arg) playing = !playing;
          else { selectedId = arg; playPos = 0; playing = true; }
          render(); break;
        case 'openInfo':
          viewAnim = view === 'trim' ? 'ios5-pop' : 'ios5-push';
          selectedId = arg; playing = false; view = 'info'; render(); break;
        case 'setLabel': {
          const m = memos.find(x => x.id === selectedId);
          if (m) { m.label = arg; persist(); }
          render(); break;
        }
        case 'openTrim':
          viewAnim = 'ios5-push';
          trimTarget = 75; view = 'trim'; render(); break;
        case 'applyTrim': {
          const m = memos.find(x => x.id === selectedId);
          if (m) { m.ms = Math.max(1000, Math.round(m.ms * trimTarget / 100)); persist(); }
          view = 'info'; render(); break;
        }
        case 'delSelected':
          memos = memos.filter(m => m.id !== selectedId);
          selectedId = memos[0]?.id || ''; playing = false; playPos = 0;
          persist(); render(); break;
        case 'shareMemo': {
          const m = memos.find(x => x.id === selectedId);
          if (m) window.ClassicMail?.compose?.({ subject: `Voice Memo: ${m.label}`, body: `Attached voice memo "${m.label}" (${fmtShortDur(m.ms)}).\n\nSent from my iPhone` });
          break;
        }
      }
    });

    render();
    return () => {
      clearInterval(timer);
      document.getElementById('device')?.classList.remove('darkBar');
      root.remove();
    };
  }

  window.ClassicVoiceMemos = { open };
})();
