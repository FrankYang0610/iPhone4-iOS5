// iOS 5.1 Videos: 1:1 recreation matching Apple's iPhone User Guide (Ch. 25, pp. 126-127)
(() => {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pad = n => String(Math.floor(Math.max(0, n))).padStart(2, '0');
  const fmtSec = s => {
    const t = Math.max(0, Math.floor(Number(s) || 0));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
  };

  const SVG = {
    movies: '<svg viewBox="0 0 26 24" fill="currentColor"><path d="M3 4h20v16H3zm2 2v3h3V6zm5 0v3h6V6zm8 0v3h3V6zM5 15v3h3v-3zm5 0v3h6v-3zm8 0v3h3v-3z"/></svg>',
    tv: '<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="20" height="14" rx="2"/><path d="M9 2l4 4 4-4"/></svg>',
    musicVid: '<svg viewBox="0 0 26 24" fill="currentColor"><path d="M10 4l12-2v14.5c0 2-1.7 3.5-3.8 3.5-1.7 0-3-1-3-2.4s1.3-2.5 3-2.5c.7 0 1.4.2 1.8.4V7.2l-8 1.5v9.8c0 2-1.7 3.5-3.8 3.5-1.7 0-3-1-3-2.4s1.3-2.5 3-2.5c.7 0 1.4.2 1.8.4V4z"/></svg>',
    podcasts: '<svg viewBox="0 0 26 24" fill="currentColor"><circle cx="13" cy="10" r="2.6"/><path fill="none" stroke="currentColor" stroke-width="1.8" d="M8.5 14.5a6.5 6.5 0 1 1 9 0M5.5 17.5a10.5 10.5 0 1 1 15 0"/><rect x="11.6" y="13.5" width="2.8" height="7.5" rx="1.4"/></svg>',
    prev: '<svg viewBox="0 0 30 24" fill="currentColor"><rect x="2" y="4" width="3" height="16"/><path d="M16 4v16L5 12zm12 0v16L17 12z"/></svg>',
    next: '<svg viewBox="0 0 30 24" fill="currentColor"><rect x="25" y="4" width="3" height="16"/><path d="M2 4v16l11-8zm12 0v16l11-8z"/></svg>',
    play: '<svg viewBox="0 0 28 28" fill="currentColor"><path d="M6 3v22l19-11z"/></svg>',
    pause: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="5" y="4" width="6.5" height="20" rx="1"/><rect x="16.5" y="4" width="6.5" height="20" rx="1"/></svg>',
    chapters: '<svg viewBox="0 0 22 18" fill="currentColor"><circle cx="2.5" cy="3.5" r="1.5"/><rect x="6" y="2.5" width="14" height="2" rx="1"/><circle cx="2.5" cy="9" r="1.5"/><rect x="6" y="8" width="14" height="2" rx="1"/><circle cx="2.5" cy="14.5" r="1.5"/><rect x="6" y="13.5" width="14" height="2" rx="1"/></svg>',
    cc: '<svg viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="3"/><path d="M10.5 8.2a2.5 2.5 0 1 0 0 3.6M17 8.2a2.5 2.5 0 1 0 0 3.6"/></svg>',
    airplay: '<svg viewBox="0 0 24 18" fill="currentColor"><path d="M3 2h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-4v-2h3V4H4v8h3v2H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm9 9l5.5 6h-11z"/></svg>'
  };

  const CATALOG = [
    {
      id: 'alpine-doc', tab: 'Movies', title: 'High Sierra Dawn', year: 2011, rating: 'G', hd: true,
      duration: 120, scene: 0, seen: false,
      synopsis: 'A serene high-definition journey across glacial lakes and alpine ridges captured at first light.',
      chapters: [
        { name: '1. First Light', t: 0 },
        { name: '2. Mirror Basin', t: 38 },
        { name: '3. Timberline Ridge', t: 76 }
      ],
      captions: ['[Soft wind across Silver Lake]', 'Dawn breaks over the granite peaks.', 'Morning ripples reflect the alpine sky.']
    },
    {
      id: 'alpenglow', tab: 'Movies', title: 'Last Light: Sunset Study', year: 2011, rating: 'PG', hd: true,
      duration: 95, scene: 1, seen: true,
      synopsis: 'Amber clouds drift across the western sierra as twilight settles into deep violet valleys.',
      chapters: [
        { name: '1. Golden Hour', t: 0 },
        { name: '2. Dusk Reflection', t: 45 }
      ],
      captions: ['The western horizon glows in deep amber.', 'Birds cross the quiet valley before nightfall.']
    },
    {
      id: 'night-sky', tab: 'TV Shows', title: 'Cosmos · Ep 1: Moonrise', year: 2012, rating: 'TV-G', hd: true,
      duration: 150, scene: 2, seen: false,
      synopsis: 'An evening exploration of constellations, star trails, and moonlight over alpine water.',
      chapters: [
        { name: '1. Starfield', t: 0 },
        { name: '2. Polaris', t: 55 },
        { name: '3. Midnight Lake', t: 105 }
      ],
      captions: ['Over one hundred stars shimmer above the ridge.', 'Moonlight traces silver arcs across the water.']
    },
    {
      id: 'coastal-vid', tab: 'Music Videos', title: 'Bay Ensemble — Pacific Coast', year: 2011, rating: 'NR', hd: true,
      duration: 110, scene: 3, seen: false,
      synopsis: 'Official music video filmed along dramatic coastal cliffs at sunset.',
      chapters: [{ name: '1. Intro', t: 0 }, { name: '2. Chorus', t: 42 }],
      captions: ['♪ Golden light across the bay ♪', '♪ Quiet ripples fade away ♪']
    }
  ];

  const localVideos = [];

  function open(container) {
    const store = window.ClassicMediaStore;
    const root = document.createElement('div');
    root.className = 'vd-app me-videos';
    container.replaceChildren(root);

    let tab = 'Movies'; // 'Movies' | 'TV Shows' | 'Music Videos' | 'Podcasts'
    let query = '';
    let detail = null; // video object
    let detailSeg = 'Details'; // 'Details' | 'Chapters'
    let player = null; // { video, playing, pos, vol, fill, clean, subtitles, pop, lastTick }
    let navAnim = '';
    let disposed = false;

    function allVideos() {
      const camClips = store.roll.filter(x => x.ms).map((c, i) => ({
        id: 'cam-' + c.id, tab: 'Movies', title: c.title || (`Camera Clip ${i + 1}`),
        year: 2012, rating: 'Home', hd: true, duration: Math.max(2, Math.round(c.ms / 1000)),
        scene: c.scene || 0, seen: false, isCam: true, rollItem: c,
        synopsis: `Recorded with iPhone 4 Camera (${store.SCENES[c.scene || 0].name}).`,
        chapters: [{ name: '1. Start', t: 0 }],
        captions: ['[Recorded on iPhone 4]']
      }));
      return [...localVideos, ...CATALOG, ...camClips];
    }

    function syncStatusBar() {
      document.getElementById('device')?.classList.toggle('darkBar', !!player);
    }

    function startPlayer(video, startAt = 0) {
      video.seen = true;
      player = {
        video, playing: true, pos: startAt, vol: 0.75,
        fill: false, clean: false, subtitles: false, pop: null, lastTick: performance.now()
      };
      render();
      if (video.objectUrl) {
        const el = root.querySelector('#vd-native-video');
        if (el) { el.currentTime = startAt; el.volume = player.vol; el.play().catch(() => {}); }
      }
    }

    function renderList() {
      const q = query.trim().toLowerCase();
      const items = allVideos().filter(v =>
        (q ? v.title.toLowerCase().includes(q) : v.tab === tab)
      );
      if (!items.length) {
        return `<div class="vd-empty"><b>No ${esc(tab)}</b>
          <p>Tap + in the top right to open a local video file from your computer.</p></div>`;
      }
      return `<div class="vd-scroll ${navAnim}">
        ${items.map(v => `<button type="button" class="vd-row" data-vd="openDetail" data-arg="${esc(v.id)}">
          <span class="vd-dot ${v.seen ? 'seen' : ''}"></span>
          <div class="vd-poster ${v.isCam ? 'wide' : ''}"><canvas width="112" height="136" data-vscene="${v.scene}"></canvas></div>
          <div class="vd-meta">
            <div class="vd-title">${esc(v.title)}</div>
            <div class="vd-sub">${v.hd ? '<span class="vd-hd">HD</span>' : ''}<span>${fmtSec(v.duration)}</span><span>${v.year}</span></div>
          </div>
          <i class="vd-chev"></i>
        </button>`).join('')}
      </div>`;
    }

    function renderDetail() {
      const v = detail;
      return `<div class="vd-scroll ${navAnim}">
        <div class="vd-detail-hdr">
          <div class="vd-detail-poster"><canvas width="156" height="204" data-vscene="${v.scene}"></canvas></div>
          <div class="vd-detail-info">
            <div>
              <b>${esc(v.title)}</b>
              <span style="display:block;margin-top:3px">${v.year} · ${esc(v.rating)} · ${fmtSec(v.duration)}</span>
            </div>
            <button type="button" class="vd-play-pill" data-vd="playNow">▶ Play</button>
          </div>
        </div>
        <div class="vd-seg">
          <button type="button" class="${detailSeg === 'Details' ? 'selected' : ''}" data-vd="seg" data-arg="Details">Details</button>
          <button type="button" class="${detailSeg === 'Chapters' ? 'selected' : ''}" data-vd="seg" data-arg="Chapters">Chapters</button>
        </div>
        ${detailSeg === 'Details'
          ? `<div class="vd-synopsis">${esc(v.synopsis)}</div>`
          : `<div>${v.chapters.map(ch => `<button type="button" class="vd-ch-row" data-vd="playChapter" data-arg="${ch.t}">
              <b>${esc(ch.name)}</b><span>${fmtSec(ch.t)}</span><i class="vd-chev"></i>
            </button>`).join('')}</div>`}
      </div>`;
    }

    function renderPlayer() {
      if (!player) return '';
      const v = player.video;
      const dur = Math.max(1, v.duration || 1);
      const pos = Math.min(dur, Math.max(0, player.pos));
      const pct = (pos / dur * 100).toFixed(1);
      const capIdx = Math.floor(pos / Math.max(4, dur / Math.max(1, v.captions.length))) % v.captions.length;

      return `<div class="vd-player ${player.clean ? 'clean' : ''}">
        <div class="vd-p-top">
          <button type="button" class="vd-p-done" data-vd="closePlayer">Done</button>
          <span class="vd-p-time" id="vd-pos">${fmtSec(pos)}</span>
          <input type="range" id="vd-scrub" class="vd-p-scrub" min="0" max="${Math.ceil(dur)}" value="${Math.floor(pos)}" style="--pct:${pct}%" aria-label="Video position">
          <span class="vd-p-time" id="vd-rem">-${fmtSec(Math.max(0, dur - pos))}</span>
          <button type="button" class="vd-p-fit" data-vd="toggleFill" aria-label="Scale video">${player.fill ? '⤡' : '⤢'}</button>
        </div>
        <div class="vd-stage ${player.fill ? 'fill' : ''}" data-vd="tapStage">
          ${v.objectUrl
            ? `<video id="vd-native-video" src="${esc(v.objectUrl)}" playsinline></video>`
            : '<canvas id="vd-p-canvas" width="640" height="800"></canvas>'}
          ${player.subtitles ? `<div class="vd-subtitles"><span>${esc(v.captions[capIdx] || '')}</span></div>` : ''}
        </div>
        <div class="vd-capsule">
          <div class="vd-cap-row">
            <button type="button" data-vd="openPop" data-arg="chapters" aria-label="Chapters">${SVG.chapters}</button>
            <button type="button" class="${player.subtitles ? 'on' : ''}" data-vd="openPop" data-arg="subtitles" aria-label="Subtitles">${SVG.cc}</button>
            <button type="button" data-vd="stepBack" aria-label="Previous">${SVG.prev}</button>
            <button type="button" class="play" data-vd="togglePlay" aria-label="${player.playing ? 'Pause' : 'Play'}">${player.playing ? SVG.pause : SVG.play}</button>
            <button type="button" data-vd="stepFwd" aria-label="Next">${SVG.next}</button>
            <button type="button" data-vd="openPop" data-arg="airplay" aria-label="AirPlay">${SVG.airplay}</button>
          </div>
          <input type="range" id="vd-vol" class="vd-cap-vol" min="0" max="100" value="${Math.round(player.vol * 100)}" style="--pct:${Math.round(player.vol * 100)}%" aria-label="Volume">
        </div>
        ${player.pop ? `<div class="vd-pop-bg" data-vd="closePop"><div class="vd-pop" onclick="event.stopPropagation()">
          <div class="vd-pop-hdr"><b>${player.pop === 'chapters' ? 'Chapters' : player.pop === 'subtitles' ? 'Audio & Subtitles' : 'AirPlay'}</b>
            <button type="button" class="vd-p-done" data-vd="closePop">Done</button></div>
          ${player.pop === 'chapters'
            ? v.chapters.map(ch => `<button type="button" class="vd-pop-item" data-vd="jumpCh" data-arg="${ch.t}"><span>${esc(ch.name)}</span><span>${fmtSec(ch.t)}</span></button>`).join('')
            : player.pop === 'subtitles'
            ? `<button type="button" class="vd-pop-item" data-vd="setSubs" data-arg="0"><span>Off</span><span>${!player.subtitles ? '✓' : ''}</span></button>
               <button type="button" class="vd-pop-item" data-vd="setSubs" data-arg="1"><span>English (CC)</span><span>${player.subtitles ? '✓' : ''}</span></button>`
            : `<button type="button" class="vd-pop-item" data-vd="closePop"><span>iPhone</span><span>✓</span></button>
               <button type="button" class="vd-pop-item" data-vd="closePop"><span>Apple TV</span><span></span></button>`}
        </div></div>` : ''}
      </div>`;
    }

    function paintPosters() {
      root.querySelectorAll('canvas[data-vscene]').forEach(cv => {
        store.paintItem(cv, { scene: Number(cv.dataset.vscene) || 0, t: 2200 });
      });
      if (player && !player.video.objectUrl) {
        const pc = root.querySelector('#vd-p-canvas');
        if (pc) store.paintItem(pc, { scene: player.video.scene || 0, t: player.pos * 1000 });
      }
    }

    function render(focusSearch = false) {
      if (disposed) return;
      const left = detail ? `<button type="button" class="vd-btn back" data-vd="back">${esc(tab)}</button>` : '';
      const right = detail ? '' : '<button type="button" class="vd-btn" data-vd="importVid" aria-label="Open local video" style="font-size:18px;line-height:26px">+</button>';
      const heading = detail ? detail.title : tab;

      root.innerHTML = `<div class="vd-nav"><div>${left}</div><strong>${esc(heading)}</strong><div>${right}</div></div>
        ${!detail ? `<div class="vd-search"><input type="search" id="vd-search" placeholder="Search Videos" value="${esc(query)}"></div>` : ''}
        <div class="vd-body">${detail ? renderDetail() : renderList()}</div>
        ${!detail ? `<nav class="vd-tabs">
          ${[['Movies', SVG.movies], ['TV Shows', SVG.tv], ['Music Videos', SVG.musicVid], ['Podcasts', SVG.podcasts]].map(([name, ic]) =>
            `<button type="button" class="${tab === name ? 'selected' : ''}" data-vd="tab" data-arg="${name}">${ic}<span>${name}</span></button>`
          ).join('')}
        </nav>` : ''}
        ${renderPlayer()}
        <input type="file" id="vd-file-in" accept="video/*" hidden>`;
      navAnim = '';
      syncStatusBar();
      paintPosters();
      if (focusSearch) {
        const inp = root.querySelector('#vd-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    root.addEventListener('change', e => {
      if (e.target.id === 'vd-file-in' && e.target.files?.[0]) {
        const f = e.target.files[0];
        const url = URL.createObjectURL(f);
        const entry = {
          id: 'loc-' + Date.now(), tab, title: f.name.replace(/\.[^.]+$/, ''),
          year: new Date().getFullYear(), rating: 'Local', hd: true, duration: 60, scene: 0,
          seen: false, objectUrl: url, synopsis: 'Imported local video file.',
          chapters: [{ name: '1. Beginning', t: 0 }], captions: ['[Local Video]']
        };
        localVideos.unshift(entry);
        startPlayer(entry, 0);
      }
    });

    root.addEventListener('input', e => {
      if (e.target.id === 'vd-search') { query = e.target.value; render(true); }
      else if (e.target.id === 'vd-scrub' && player) {
        player.pos = Number(e.target.value);
        const dur = Math.max(1, player.video.duration || 1);
        e.target.style.setProperty('--pct', (player.pos / dur * 100).toFixed(1) + '%');
        const el = root.querySelector('#vd-native-video');
        if (el) el.currentTime = player.pos;
        const pEl = root.querySelector('#vd-pos'), rEl = root.querySelector('#vd-rem');
        if (pEl) pEl.textContent = fmtSec(player.pos);
        if (rEl) rEl.textContent = '-' + fmtSec(Math.max(0, dur - player.pos));
      } else if (e.target.id === 'vd-vol' && player) {
        player.vol = Number(e.target.value) / 100;
        e.target.style.setProperty('--pct', Math.round(player.vol * 100) + '%');
        const el = root.querySelector('#vd-native-video');
        if (el) el.volume = player.vol;
      }
    });

    let lastStageTap = 0;
    root.addEventListener('click', e => {
      const btn = e.target.closest('[data-vd]');
      if (!btn) return;
      const act = btn.dataset.vd;
      const arg = btn.dataset.arg;

      switch (act) {
        case 'tab': tab = arg; detail = null; query = ''; render(); break;
        case 'back': navAnim = 'ios5-pop'; detail = null; render(); break;
        case 'importVid': root.querySelector('#vd-file-in')?.click(); break;
        case 'openDetail': {
          const found = allVideos().find(v => v.id === arg);
          if (found) { navAnim = 'ios5-push'; detail = found; detailSeg = 'Details'; render(); }
          break;
        }
        case 'seg': detailSeg = arg; render(); break;
        case 'playNow': if (detail) startPlayer(detail, 0); break;
        case 'playChapter': if (detail) startPlayer(detail, Number(arg) || 0); break;
        case 'closePlayer': player = null; render(); break;
        case 'toggleFill': if (player) { player.fill = !player.fill; render(); } break;
        case 'tapStage':
          if (player) {
            const now = performance.now();
            if (now - lastStageTap < 300) { player.fill = !player.fill; lastStageTap = 0; }
            else { player.clean = !player.clean; lastStageTap = now; }
            render();
          }
          break;
        case 'togglePlay':
          if (player) {
            player.playing = !player.playing;
            player.lastTick = performance.now();
            const el = root.querySelector('#vd-native-video');
            if (el) { if (player.playing) el.play().catch(() => {}); else el.pause(); }
            render();
          }
          break;
        case 'stepBack':
          if (player) {
            player.pos = Math.max(0, player.pos - 15);
            const el = root.querySelector('#vd-native-video');
            if (el) el.currentTime = player.pos;
            render();
          }
          break;
        case 'stepFwd':
          if (player) {
            player.pos = Math.min(player.video.duration, player.pos + 15);
            const el = root.querySelector('#vd-native-video');
            if (el) el.currentTime = player.pos;
            render();
          }
          break;
        case 'openPop': if (player) { player.pop = arg; render(); } break;
        case 'closePop': if (player) { player.pop = null; render(); } break;
        case 'jumpCh':
          if (player) {
            player.pos = Number(arg) || 0; player.pop = null;
            const el = root.querySelector('#vd-native-video');
            if (el) el.currentTime = player.pos;
            render();
          }
          break;
        case 'setSubs': if (player) { player.subtitles = arg === '1'; player.pop = null; render(); } break;
      }
    });

    const tick = setInterval(() => {
      if (!player?.playing || disposed) return;
      const now = performance.now();
      const dt = (now - player.lastTick) / 1000;
      player.lastTick = now;
      const nv = root.querySelector('#vd-native-video');
      if (nv && Number.isFinite(nv.duration) && nv.duration > 0) {
        player.video.duration = nv.duration;
        player.pos = nv.currentTime;
      } else {
        player.pos += dt;
        if (player.pos >= player.video.duration) {
          player.pos = 0; player.playing = false;
          render(); return;
        }
        const pc = root.querySelector('#vd-p-canvas');
        if (pc) store.paintItem(pc, { scene: player.video.scene || 0, t: player.pos * 1000 });
      }
      const dur = Math.max(1, player.video.duration || 1);
      const sc = root.querySelector('#vd-scrub');
      const pEl = root.querySelector('#vd-pos'), rEl = root.querySelector('#vd-rem');
      if (sc && document.activeElement !== sc) {
        sc.max = Math.ceil(dur); sc.value = Math.floor(player.pos);
        sc.style.setProperty('--pct', (player.pos / dur * 100).toFixed(1) + '%');
      }
      if (pEl) pEl.textContent = fmtSec(player.pos);
      if (rEl) rEl.textContent = '-' + fmtSec(Math.max(0, dur - player.pos));
    }, 1000 / 20);

    render();
    return () => {
      disposed = true;
      clearInterval(tick);
      document.getElementById('device')?.classList.remove('darkBar');
      root.remove();
    };
  }

  window.ClassicVideos = { open };
})();
