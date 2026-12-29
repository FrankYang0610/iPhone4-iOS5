// iOS 5.1 Music: 1:1 recreation connected to the local Mac's Apple Music library.
(() => {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pad = n => String(Math.floor(Math.max(0, n))).padStart(2, '0');
  const fmtSec = s => {
    const t = Math.max(0, Math.floor(Number(s) || 0));
    return `${Math.floor(t / 60)}:${pad(t % 60)}`;
  };
  const stored = (k, fb) => { try { return JSON.parse(localStorage.getItem('ios5.music.' + k)) ?? fb; } catch { return fb; } };
  const save = (k, v) => { try { localStorage.setItem('ios5.music.' + k, JSON.stringify(v)); } catch {} };

  const bridge = () => window.webkit?.messageHandlers?.music;
  const post = (action, body = {}) => bridge()?.postMessage({ action, ...body }) ?? Promise.resolve(null);

  const NOTE_SVG = '<svg viewBox="0 0 32 32" fill="currentColor"><path d="M12 5l16-3v20c0 3.2-2.6 5.4-5.8 5.4-2.5 0-4.4-1.5-4.4-3.6 0-2.2 2-3.7 4.7-3.7 1 0 2 .2 2.7.6V9.2l-10.4 2v13.2c0 3.2-2.6 5.4-5.8 5.4-2.5 0-4.4-1.5-4.4-3.6 0-2.2 2-3.7 4.7-3.7 1 0 2 .2 2.7.6V5z"/></svg>';
  const SHUFFLE_SVG = '<svg viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h4l9 10h6M18 11l3 3-3 3M2 14h4l3.2-3.6M13.5 6.4L15 4h6M18 1l3 3-3 3"/></svg>';
  const REPEAT_SVG = '<svg viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l3 3-3 3M4 8V6a2 2 0 0 1 2-2h14M7 17l-3-3 3-3M20 10v2a2 2 0 0 1-2 2H4"/></svg>';
  const GENIUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><ellipse cx="12" cy="12" rx="9" ry="3.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>';
  const SPEAKER_SVG = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2 7h4l5-4v14l-5-4H2zm11 0a5 5 0 0 1 0 6" stroke="currentColor" stroke-width="1.8" fill="currentColor"/></svg>';
  const AIRPLAY_SVG = '<svg viewBox="0 0 24 18" fill="currentColor"><path d="M3 2h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-4v-2h3V4H4v8h3v2H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm9 9l5.5 6h-11z"/></svg>';
  const COVERFLOW_SVG = '<svg viewBox="0 0 24 18" fill="currentColor"><path d="M1 3l4 2v8l-4 2zm6-1h10v14H7zm16 1l-4 2v8l4 2z"/></svg>';
  const PLUS_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 4v12M4 10h12"/></svg>';
  const TRANS_SVG = {
    prev: '<svg viewBox="0 0 30 24" fill="currentColor"><rect x="2" y="4" width="3" height="16"/><path d="M16 4v16L5 12zm12 0v16L17 12z"/></svg>',
    next: '<svg viewBox="0 0 30 24" fill="currentColor"><rect x="25" y="4" width="3" height="16"/><path d="M2 4v16l11-8zm12 0v16l11-8z"/></svg>',
    play: '<svg viewBox="0 0 28 28" fill="currentColor"><path d="M6 3v22l19-11z"/></svg>',
    pause: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="5" y="4" width="6.5" height="20" rx="1"/><rect x="16.5" y="4" width="6.5" height="20" rx="1"/></svg>',
    back: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M12 3L4 10l8 7v-4.5h6v-5h-6z"/></svg>',
    list: '<svg viewBox="0 0 20 16" fill="currentColor"><circle cx="2" cy="3" r="1.4"/><rect x="5.5" y="2" width="13" height="2" rx="1"/><circle cx="2" cy="8" r="1.4"/><rect x="5.5" y="7" width="13" height="2" rx="1"/><circle cx="2" cy="13" r="1.4"/><rect x="5.5" y="12" width="13" height="2" rx="1"/></svg>'
  };

  const ALL_CATEGORIES = ['Playlists', 'Artists', 'Songs', 'Albums', 'Genres', 'Composers', 'Compilations', 'Podcasts', 'Audiobooks'];
  let pinnedTabs = stored('tabs', ['Playlists', 'Artists', 'Songs', 'Albums']);
  if (!Array.isArray(pinnedTabs) || pinnedTabs.length !== 4 || !pinnedTabs.every(t => ALL_CATEGORIES.includes(t))) {
    pinnedTabs = ['Playlists', 'Artists', 'Songs', 'Albums'];
  }
  let musicSettings = Object.assign({
    shakeToShuffle: true, soundCheck: false, eq: 'Off',
    volumeLimit: 100, lyricsInfo: true, itunesMatch: false
  }, stored('settings', {}));
  let customPlaylists = stored('customPlaylists', []);

  function tabIcon(name, selected) {
    const id = `mu-g-${name}-${selected ? '1' : '0'}`;
    const grad = selected
      ? `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c4ecff"/><stop offset="50%" stop-color="#3fa8f8"/><stop offset="100%" stop-color="#176be0"/></linearGradient>`
      : `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b8bcc2"/><stop offset="100%" stop-color="#767a80"/></linearGradient>`;
    const c = `url(#${id})`;
    const art = {
      Playlists: `<rect x="4" y="5" width="22" height="3" rx="1.2" fill="${c}"/><rect x="4" y="12.5" width="22" height="3" rx="1.2" fill="${c}"/><rect x="4" y="20" width="22" height="3" rx="1.2" fill="${c}"/>`,
      Artists: `<circle cx="15" cy="9" r="4.8" fill="${c}"/><path fill="${c}" d="M6 24c0-5 4-8 9-8s9 3 9 8z"/>`,
      Songs: `<path fill="${c}" d="M12 5l13-2.5v16.5c0 2.5-2 4.3-4.6 4.3-2 0-3.5-1.2-3.5-2.9s1.6-3 3.7-3c.8 0 1.6.2 2.2.5V8.6l-8.6 1.7v10.5c0 2.5-2 4.3-4.6 4.3-2 0-3.5-1.2-3.5-2.9s1.6-3 3.7-3c.8 0 1.6.2 2.2.5V5z"/>`,
      Albums: `<rect x="4" y="3" width="22" height="22" rx="2" fill="none" stroke="${c}" stroke-width="2"/><circle cx="15" cy="14" r="6.5" fill="none" stroke="${c}" stroke-width="2"/><circle cx="15" cy="14" r="2" fill="${c}"/>`,
      Genres: `<path fill="${c}" d="M7 22l4-14h12l-4 14zM13 6l2-3h7l-2 3z"/>`,
      Composers: `<path fill="${c}" d="M15 4c-4.5 0-8 3.2-8 7.5 0 2.8 1.5 5.2 3.8 6.5L9 24h12l-1.8-6c2.3-1.3 3.8-3.7 3.8-6.5C23 7.2 19.5 4 15 4z"/>`,
      Compilations: `<rect x="4" y="4" width="10" height="10" rx="1.5" fill="${c}"/><rect x="16" y="4" width="10" height="10" rx="1.5" fill="${c}"/><rect x="4" y="16" width="10" height="10" rx="1.5" fill="${c}"/><rect x="16" y="16" width="10" height="10" rx="1.5" fill="${c}"/>`,
      Podcasts: `<circle cx="15" cy="11" r="3" fill="${c}"/><path fill="none" stroke="${c}" stroke-width="2" d="M9.5 16.5a7.5 7.5 0 1 1 11 0M6 20a12 12 0 1 1 18 0"/><rect x="13.5" y="15" width="3" height="9" rx="1.5" fill="${c}"/>`,
      Audiobooks: `<path fill="${c}" d="M4 6c4-2 8-1 11 1 3-2 7-3 11-1v16c-4-2-8-1-11 1-3-2-7-3-11-1z"/>`,
      More: `<circle cx="7" cy="14" r="2.6" fill="${c}"/><circle cx="15" cy="14" r="2.6" fill="${c}"/><circle cx="23" cy="14" r="2.6" fill="${c}"/>`
    };
    return `<svg viewBox="0 0 30 28" aria-hidden="true"><defs>${grad}</defs>${art[name] || art.More}</svg>`;
  }

  // Persistent session state across app opens so playback keeps running in background
  let tracks = [];
  let playlists = [];
  let loaded = false;
  let loadingPromise = null;
  let loadError = '';
  let artworkMap = new Map();
  let lyricsMap = new Map();
  let queue = [];
  let queueIdx = -1;
  let playing = false;
  let position = 0;
  let duration = 0;
  let shuffle = false;
  let repeat = 'off'; // 'off' | 'all' | 'one'
  let playbackError = '';
  let volume = 0.65;
  let activeUpdater = null;
  const listeners = new Set();

  function notifySystem() {
    syncPlayStatusBar();
    for (const fn of listeners) { try { fn(); } catch {} }
  }

  function syncPlayStatusBar() {
    const icon = document.getElementById('playIcon');
    if (icon) icon.toggleAttribute('hidden', !playing);
  }

  function currentTrack() {
    return queue[queueIdx] || null;
  }

  function songsOnly() {
    return tracks.filter(t => !t.kind || t.kind === 'song');
  }

  function requestArtwork(albumKey, size, onReady) {
    if (!albumKey) return;
    const ck = `${albumKey}|${size}`;
    if (artworkMap.has(ck)) {
      const val = artworkMap.get(ck);
      if (val) onReady(val);
      return;
    }
    artworkMap.set(ck, '');
    post('artwork', { key: albumKey, size }).then(url => {
      if (typeof url === 'string' && url.startsWith('data:image/')) {
        artworkMap.set(ck, url);
        onReady(url);
      }
    }).catch(() => {});
  }

  function requestLyrics(trackId, onReady) {
    if (!trackId) return;
    if (lyricsMap.has(trackId)) { onReady(lyricsMap.get(trackId)); return; }
    post('lyrics', { id: trackId }).then(txt => {
      const clean = typeof txt === 'string' ? txt.trim() : '';
      lyricsMap.set(trackId, clean);
      onReady(clean);
    }).catch(() => {});
  }

  async function loadLibrary(force = false) {
    if (loaded && !force) return;
    if (loadingPromise && !force) return loadingPromise;
    loadingPromise = (async () => {
      loadError = '';
      try {
        const res = await post('library', { reload: force });
        if (res && Array.isArray(res.tracks)) {
          tracks = res.tracks;
          playlists = Array.isArray(res.playlists) ? res.playlists : [];
          loadError = res.error || '';
          loaded = true;
        } else {
          loadError = 'Apple Music library is unavailable.';
        }
      } catch {
        loadError = 'Unable to read Apple Music library.';
      }
      // Sync if Apple Music.app is already playing/paused on a track — populate its full album queue
      try {
        const st = await post('state');
        if (st?.trackId) {
          const hit = tracks.find(t => t.id === st.trackId);
          if (hit && !currentTrack()) {
            const albumQ = tracks
              .filter(t => t.albumKey === hit.albumKey)
              .sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || (a.trackNumber || 0) - (b.trackNumber || 0));
            queue = albumQ.length ? albumQ : [hit];
            queueIdx = Math.max(0, queue.findIndex(t => t.id === hit.id));
            playing = !!st.playing;
            position = Number(st.position) || 0;
            duration = Number(st.duration) || hit.duration || 0;
            notifySystem();
          }
        }
      } catch {}
    })();
    try { await loadingPromise; } finally { loadingPromise = null; }
  }

  async function playFromQueue(list, index) {
    if (!list.length) return;
    queue = list.slice();
    queueIdx = Math.max(0, Math.min(index, queue.length - 1));
    const t = queue[queueIdx];
    playbackError = '';
    position = 0;
    duration = t.duration || 0;
    playing = true;
    notifySystem();
    activeUpdater?.();
    const maxVol = (musicSettings.volumeLimit || 100) / 100;
    const res = await post('play', { id: t.id, volume: Math.min(volume, maxVol) });
    if (res && res.ok === false) {
      playing = false;
      playbackError = res.error || 'Could not play track.';
    } else if (res) {
      playing = !!res.playing;
      position = Number(res.position) || 0;
      duration = Number(res.duration) || t.duration || 0;
    }
    notifySystem();
    activeUpdater?.();
  }

  async function togglePlayGlobal() {
    const cur = currentTrack();
    if (!cur) {
      if (!loaded) await loadLibrary(false);
      const all = songsOnly();
      if (all.length) await playFromQueue(all, 0);
      return;
    }
    if (playing) {
      playing = false;
      notifySystem();
      activeUpdater?.(true);
      const st = await post('pause');
      if (st) {
        playing = !!st.playing;
        if (typeof st.position === 'number') position = st.position;
      }
      notifySystem();
      activeUpdater?.(true);
      return;
    }
    const st = await post('toggle', { id: cur.id });
    if (st) {
      playing = !!st.playing;
      if (typeof st.position === 'number') position = st.position;
      if (Number(st.duration) > 0) duration = Number(st.duration);
    }
    notifySystem();
    activeUpdater?.(true);
  }

  async function stepTrack(delta) {
    if (!queue.length) {
      if (!loaded) await loadLibrary(false);
      const all = songsOnly();
      if (all.length) return playFromQueue(all, 0);
      return;
    }
    if (delta < 0 && position > 3) {
      await post('seek', { position: 0 });
      position = 0;
      notifySystem();
      activeUpdater?.(true);
      return;
    }
    let nextIdx;
    if (shuffle && queue.length > 1) {
      nextIdx = Math.floor(Math.random() * queue.length);
      if (nextIdx === queueIdx) nextIdx = (queueIdx + 1) % queue.length;
    } else {
      nextIdx = queueIdx + delta;
      if (nextIdx >= queue.length) {
        if (repeat === 'all') nextIdx = 0;
        else { playing = false; notifySystem(); activeUpdater?.(); return; }
      }
      if (nextIdx < 0) nextIdx = repeat === 'all' ? queue.length - 1 : 0;
    }
    await playFromQueue(queue, nextIdx);
  }

  function setVolumeGlobal(v) {
    volume = Math.max(0, Math.min(1, Number(v) || 0));
    const maxVol = (musicSettings.volumeLimit || 100) / 100;
    post('volume', { volume: Math.min(volume, maxVol) });
    notifySystem();
  }

  // Global lightweight playback heartbeat
  setInterval(async () => {
    if (!playing && !currentTrack()) return;
    const st = await post('state').catch(() => null);
    if (!st) return;
    if (st.finished) {
      if (repeat === 'one' && currentTrack()) await playFromQueue(queue, queueIdx);
      else await stepTrack(1);
      return;
    }
    if (st.trackId && st.backend !== 'none') {
      const changed = playing !== !!st.playing;
      playing = !!st.playing;
      position = Number(st.position) || 0;
      if (Number(st.duration) > 0) duration = Number(st.duration);
      if (changed) notifySystem();
      else syncPlayStatusBar();
      activeUpdater?.(true);
    }
  }, 550);

  function uniqueAlbums(sourceTracks) {
    const map = new Map();
    for (const t of sourceTracks) {
      if (!map.has(t.albumKey)) {
        map.set(t.albumKey, {
          key: t.albumKey, album: t.album, artist: t.albumArtist || t.artist,
          year: t.year || 0, hasArtwork: t.hasArtwork, tracks: []
        });
      }
      map.get(t.albumKey).tracks.push(t);
    }
    for (const a of map.values()) {
      a.tracks.sort((x, y) => (x.discNumber || 1) - (y.discNumber || 1) || (x.trackNumber || 0) - (y.trackNumber || 0));
    }
    return [...map.values()].sort((a, b) => a.album.localeCompare(b.album));
  }

  function open(container, opts = {}) {
    const root = document.createElement('div');
    root.className = 'mu-app';
    container.replaceChildren(root);

    let tab = pinnedTabs.includes('Songs') ? 'Songs' : pinnedTabs[0];
    let stack = []; // drilldown stack: { kind, title, meta?, tracks?, albums?, playlistId?, seedTrack? }
    let nowPlaying = !!opts.nowPlaying;
    let showHud = true;
    let flipped = false;
    let coverFlow = false;
    let cfIdx = 0;
    let cfFlipped = false;
    let configuring = false;
    let pickedCat = null;
    let searchQuery = '';
    let navAnim = '';
    let alertState = null; // { mode: 'newPlaylist' }
    let pickPlaylist = null; // { id, name, selected: Set }
    let editPlaylists = false;
    let airplayDevices = null; // null | [{ name, selected }]
    let scrubSpeedLabel = '';
    let activeLyrics = '';
    let disposed = false;

    const currentView = () => stack[stack.length - 1] || null;

    const filteredSongs = (source = songsOnly()) => {
      const q = searchQuery.trim().toLowerCase();
      return source
        .filter(t => !q || t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) || (t.composer || '').toLowerCase().includes(q))
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title));
    };

    function renderAzSongs(list, playAct, argMode = 'id', shuffleAct = 'shuffleAll') {
      const cur = currentTrack();
      const groups = new Map();
      for (const t of list) {
        const ch = (t.title[0] || '#').toUpperCase().replace(/[^A-Z]/, '#');
        if (!groups.has(ch)) groups.set(ch, []);
        groups.get(ch).push(t);
      }
      let html = `<button type="button" class="mu-shuffle-row" data-mu="${shuffleAct}">Shuffle<span>${SHUFFLE_SVG}</span></button>`;
      for (const [letter, items] of groups) {
        html += `<div class="mu-sec" data-msec="${letter}">${letter}</div>`;
        html += items.map((t, idx) => `<button type="button" class="mu-row" data-mu="${playAct}" data-arg="${argMode === 'id' ? esc(t.id) : idx}">
          <div class="mu-row-info">
            <div class="mu-row-title">${esc(t.title)}</div>
            <div class="mu-row-sub">${esc(t.artist)} — ${esc(t.album)}</div>
          </div>
          ${cur?.id === t.id ? `<span class="mu-playing-ic">${SPEAKER_SVG}</span>` : ''}
        </button>`).join('');
      }
      html += `<div class="mu-count-foot">${list.length.toLocaleString()} ${list.length === 1 ? 'Song' : 'Songs'}</div>`;
      const az = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
      return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Search Songs, Artists, Composers" value="${esc(searchQuery)}" autocomplete="off"></div>
        <div class="mu-az-wrap">
          <div class="mu-scroll ${navAnim}">${html}</div>
          <div class="mu-az">${az.map(l => `<button type="button" data-mu="jumpSec" data-arg="${l}">${l}</button>`).join('')}</div>
        </div>`;
    }

    function renderAlbumDetail(view) {
      const cur = currentTrack();
      const list = view.tracks;
      const totalMins = Math.max(1, Math.round(list.reduce((s, t) => s + (t.duration || 0), 0) / 60));
      const first = list[0];
      const yr = view.meta?.year || first?.year || '';
      return `<div class="mu-scroll ${navAnim}">
        <div class="mu-album-hdr">
          <div class="mu-album-art" data-art-key="${esc(first?.albumKey || '')}" data-art-size="164">${NOTE_SVG}</div>
          <div class="mu-album-meta">
            <div class="mu-album-artist">${esc(view.meta?.artist || first?.albumArtist || first?.artist || '')}</div>
            <div class="mu-album-title">${esc(view.title)}</div>
            <div class="mu-album-stats">${yr ? `Released ${yr} · ` : ''}${list.length} ${list.length === 1 ? 'Song' : 'Songs'}, ${totalMins} Mins.</div>
          </div>
        </div>
        <button type="button" class="mu-shuffle-row no-az" data-mu="shuffleDrill">Shuffle<span>${SHUFFLE_SVG}</span></button>
        ${list.map((t, i) => `<button type="button" class="mu-row no-az" data-mu="playDrill" data-arg="${i}">
          <span class="mu-row-num">${t.trackNumber || i + 1}</span>
          <div class="mu-row-info"><div class="mu-row-title">${esc(t.title)}</div></div>
          ${cur?.id === t.id ? `<span class="mu-playing-ic">${SPEAKER_SVG}</span>` : ''}
          <span class="mu-row-dur">${fmtSec(t.duration)}</span>
        </button>`).join('')}
      </div>`;
    }

    function renderBrowseBody() {
      if (!loaded) {
        return `<div class="mu-empty">${NOTE_SVG}<b>Loading Library…</b><p>Reading your Mac’s Apple Music library.</p></div>`;
      }
      if (!tracks.length) {
        return `<div class="mu-empty">${NOTE_SVG}<b>No Music Found</b>
          <p>${esc(loadError || 'Add songs in Apple Music on your Mac, then tap Refresh.')}</p>
          <button type="button" class="mu-retry" data-mu="reload">Refresh Library</button></div>`;
      }
      const cur = currentTrack();

      // Custom playlist song picker mode
      if (pickPlaylist) {
        const list = filteredSongs();
        return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Search Songs to Add" value="${esc(searchQuery)}" autocomplete="off"></div>
          <div class="mu-scroll">
            ${list.map(t => `<button type="button" class="mu-row no-az" data-mu="togglePick" data-arg="${esc(t.id)}">
              <div class="mu-row-info">
                <div class="mu-row-title">${esc(t.title)}</div>
                <div class="mu-row-sub">${esc(t.artist)} — ${esc(t.album)}</div>
              </div>
              <span class="mu-check">${pickPlaylist.selected.has(t.id) ? '✓' : '+'}</span>
            </button>`).join('')}
          </div>`;
      }

      const view = currentView();
      if (view) {
        if (view.kind === 'album') return renderAlbumDetail(view);
        if (view.kind === 'artistAlbums') {
          return `<div class="mu-scroll ${navAnim}">
            <button type="button" class="mu-row no-az" data-mu="openArtistAllSongs">
              <div class="mu-thumb">${NOTE_SVG}</div>
              <div class="mu-row-info"><div class="mu-row-title">All Songs</div><div class="mu-row-sub">${view.tracks.length} Songs</div></div>
              <i class="mu-chev"></i>
            </button>
            ${view.albums.map(a => `<button type="button" class="mu-row no-az" data-mu="openAlbum" data-arg="${esc(a.key)}">
              <div class="mu-thumb" data-art-key="${esc(a.key)}" data-art-size="96">${NOTE_SVG}</div>
              <div class="mu-row-info">
                <div class="mu-row-title">${esc(a.album)}</div>
                <div class="mu-row-sub">${a.year ? a.year + ' · ' : ''}${a.tracks.length} ${a.tracks.length === 1 ? 'Song' : 'Songs'}</div>
              </div>
              <i class="mu-chev"></i>
            </button>`).join('')}
          </div>`;
        }
        if (view.kind === 'geniusPick') {
          const list = filteredSongs();
          return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Choose a Song for Genius" value="${esc(searchQuery)}" autocomplete="off"></div>
            <div class="mu-scroll ${navAnim}">
              ${list.map(t => `<button type="button" class="mu-row no-az" data-mu="makeGeniusFrom" data-arg="${esc(t.id)}">
                <div class="mu-row-info"><div class="mu-row-title">${esc(t.title)}</div><div class="mu-row-sub">${esc(t.artist)} — ${esc(t.album)}</div></div>
                <span class="mu-row-ic blue">${GENIUS_SVG}</span>
              </button>`).join('')}
            </div>`;
        }
        const subBar = view.kind === 'genius'
          ? `<div class="mu-sub-bar">
              <button type="button" data-mu="geniusNew">New</button>
              <button type="button" data-mu="geniusRefresh">Refresh</button>
              <button type="button" data-mu="geniusSave">Save</button>
            </div>`
          : view.kind === 'customPlaylist'
          ? `<div class="mu-sub-bar">
              <button type="button" data-mu="editCustomPl" data-arg="${esc(view.playlistId)}">Add Songs</button>
              <button type="button" data-mu="deleteCustomPl" data-arg="${esc(view.playlistId)}">Delete</button>
            </div>`
          : '';
        return `${subBar}<div class="mu-scroll ${navAnim}">
          <button type="button" class="mu-shuffle-row no-az" data-mu="shuffleDrill">Shuffle<span>${SHUFFLE_SVG}</span></button>
          ${view.tracks.map((t, i) => `<button type="button" class="mu-row no-az" data-mu="playDrill" data-arg="${i}">
            <div class="mu-row-info">
              <div class="mu-row-title">${esc(t.title)}</div>
              <div class="mu-row-sub">${esc(t.artist)} · ${fmtSec(t.duration)}</div>
            </div>
            ${cur?.id === t.id ? `<span class="mu-playing-ic">${SPEAKER_SVG}</span>` : ''}
          </button>`).join('')}
          <div class="mu-count-foot">${view.tracks.length} ${view.tracks.length === 1 ? 'Song' : 'Songs'}</div>
        </div>`;
      }

      if (tab === 'Songs') {
        return renderAzSongs(filteredSongs(), 'playSong', 'id', 'shuffleAll');
      }

      if (tab === 'Albums') {
        const q = searchQuery.trim().toLowerCase();
        const albums = uniqueAlbums(songsOnly()).filter(a => !q || a.album.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q));
        const groups = new Map();
        for (const a of albums) {
          const ch = (a.album[0] || '#').toUpperCase().replace(/[^A-Z]/, '#');
          if (!groups.has(ch)) groups.set(ch, []);
          groups.get(ch).push(a);
        }
        let html = '';
        for (const [letter, items] of groups) {
          html += `<div class="mu-sec" data-msec="${letter}">${letter}</div>`;
          html += items.map(a => `<button type="button" class="mu-row" data-mu="openAlbum" data-arg="${esc(a.key)}">
            <div class="mu-thumb" data-art-key="${esc(a.key)}" data-art-size="96">${NOTE_SVG}</div>
            <div class="mu-row-info">
              <div class="mu-row-title">${esc(a.album)}</div>
              <div class="mu-row-sub">${esc(a.artist)} · ${a.tracks.length} ${a.tracks.length === 1 ? 'Song' : 'Songs'}</div>
            </div>
          </button>`).join('');
        }
        html += `<div class="mu-count-foot">${albums.length.toLocaleString()} ${albums.length === 1 ? 'Album' : 'Albums'}</div>`;
        const az = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
        return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Search Albums" value="${esc(searchQuery)}" autocomplete="off"></div>
          <div class="mu-az-wrap">
            <div class="mu-scroll ${navAnim}">${html}</div>
            <div class="mu-az">${az.map(l => `<button type="button" data-mu="jumpSec" data-arg="${l}">${l}</button>`).join('')}</div>
          </div>`;
      }

      if (tab === 'Artists') {
        const q = searchQuery.trim().toLowerCase();
        const map = new Map();
        for (const t of songsOnly()) {
          const ar = t.albumArtist || t.artist;
          if (q && !ar.toLowerCase().includes(q)) continue;
          if (!map.has(ar)) map.set(ar, []);
          map.get(ar).push(t);
        }
        const artists = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        const groups = new Map();
        for (const entry of artists) {
          const ch = (entry[0][0] || '#').toUpperCase().replace(/[^A-Z]/, '#');
          if (!groups.has(ch)) groups.set(ch, []);
          groups.get(ch).push(entry);
        }
        let html = '';
        for (const [letter, items] of groups) {
          html += `<div class="mu-sec" data-msec="${letter}">${letter}</div>`;
          html += items.map(([name, list]) => {
            const albumCount = new Set(list.map(x => x.albumKey)).size;
            return `<button type="button" class="mu-row" data-mu="openArtist" data-arg="${esc(name)}">
              <div class="mu-row-info">
                <div class="mu-row-title">${esc(name)}</div>
                <div class="mu-row-sub">${albumCount} ${albumCount === 1 ? 'Album' : 'Albums'} · ${list.length} ${list.length === 1 ? 'Song' : 'Songs'}</div>
              </div>
            </button>`;
          }).join('');
        }
        html += `<div class="mu-count-foot">${artists.length.toLocaleString()} ${artists.length === 1 ? 'Artist' : 'Artists'}</div>`;
        const az = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
        return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Search Artists" value="${esc(searchQuery)}" autocomplete="off"></div>
          <div class="mu-az-wrap">
            <div class="mu-scroll ${navAnim}">${html}</div>
            <div class="mu-az">${az.map(l => `<button type="button" data-mu="jumpSec" data-arg="${l}">${l}</button>`).join('')}</div>
          </div>`;
      }

      if (tab === 'Playlists') {
        return `<div class="mu-scroll ${navAnim}">
          <button type="button" class="mu-row no-az" data-mu="newPlaylist">
            <span class="mu-row-ic blue">${PLUS_SVG}</span>
            <div class="mu-row-info"><div class="mu-row-title">Add Playlist…</div></div>
          </button>
          <button type="button" class="mu-row no-az" data-mu="startGenius">
            <span class="mu-row-ic blue">${GENIUS_SVG}</span>
            <div class="mu-row-info"><div class="mu-row-title">Genius Playlist</div></div>
            <i class="mu-chev"></i>
          </button>
          ${customPlaylists.map(p => `<div class="mu-row no-az">
            <button type="button" class="mu-row-info" data-mu="openCustomPlaylist" data-arg="${esc(p.id)}" style="text-align:left">
              <div class="mu-row-title">${esc(p.name)}</div>
              <div class="mu-row-sub">${p.trackIds.length} ${p.trackIds.length === 1 ? 'Song' : 'Songs'} · On iPhone</div>
            </button>
            ${editPlaylists
              ? `<button type="button" class="mu-del-pill" data-mu="deleteCustomPl" data-arg="${esc(p.id)}">Delete</button>`
              : '<i class="mu-chev"></i>'}
          </div>`).join('')}
          ${playlists.map(p => `<button type="button" class="mu-row no-az" data-mu="openPlaylist" data-arg="${esc(p.id)}">
            <div class="mu-row-info"><div class="mu-row-title">${esc(p.name)}</div><div class="mu-row-sub">${p.trackIds.length} ${p.trackIds.length === 1 ? 'Song' : 'Songs'}</div></div>
            <i class="mu-chev"></i>
          </button>`).join('')}
          <button type="button" class="mu-row no-az" data-mu="openAllPlaylist">
            <div class="mu-row-info"><div class="mu-row-title">All Library Songs</div><div class="mu-row-sub">${songsOnly().length.toLocaleString()} Songs</div></div>
            <i class="mu-chev"></i>
          </button>
        </div>`;
      }

      if (tab === 'Genres') {
        const map = new Map();
        for (const t of songsOnly()) {
          if (!map.has(t.genre)) map.set(t.genre, []);
          map.get(t.genre).push(t);
        }
        const genres = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        return `<div class="mu-scroll ${navAnim}">
          ${genres.map(([g, list]) => `<button type="button" class="mu-row no-az" data-mu="openGenre" data-arg="${esc(g)}">
            <div class="mu-row-info"><div class="mu-row-title">${esc(g)}</div><div class="mu-row-sub">${list.length} ${list.length === 1 ? 'Song' : 'Songs'}</div></div>
            <i class="mu-chev"></i>
          </button>`).join('')}
        </div>`;
      }

      if (tab === 'Composers') {
        const map = new Map();
        for (const t of songsOnly()) {
          const c = (t.composer || '').trim();
          if (!c) continue;
          if (!map.has(c)) map.set(c, []);
          map.get(c).push(t);
        }
        const list = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        if (!list.length) return `<div class="mu-empty">${NOTE_SVG}<b>No Composers</b><p>Songs with Composer tags in Apple Music appear here.</p></div>`;
        return `<div class="mu-scroll ${navAnim}">
          ${list.map(([c, items]) => `<button type="button" class="mu-row no-az" data-mu="openComposer" data-arg="${esc(c)}">
            <div class="mu-row-info"><div class="mu-row-title">${esc(c)}</div><div class="mu-row-sub">${items.length} Songs</div></div>
            <i class="mu-chev"></i>
          </button>`).join('')}
        </div>`;
      }

      if (tab === 'Compilations') {
        const compAlbums = uniqueAlbums(songsOnly().filter(t => t.compilation));
        if (!compAlbums.length) return `<div class="mu-empty">${NOTE_SVG}<b>No Compilations</b><p>Compilation albums from Apple Music appear here.</p></div>`;
        return `<div class="mu-scroll ${navAnim}">
          ${compAlbums.map(a => `<button type="button" class="mu-row no-az" data-mu="openAlbum" data-arg="${esc(a.key)}">
            <div class="mu-thumb" data-art-key="${esc(a.key)}" data-art-size="96">${NOTE_SVG}</div>
            <div class="mu-row-info"><div class="mu-row-title">${esc(a.album)}</div><div class="mu-row-sub">Various Artists · ${a.tracks.length} Songs</div></div>
            <i class="mu-chev"></i>
          </button>`).join('')}
        </div>`;
      }

      if (tab === 'Podcasts' || tab === 'Audiobooks') {
        const want = tab === 'Podcasts' ? 'podcast' : 'audiobook';
        const items = tracks.filter(t => t.kind === want);
        if (!items.length) return `<div class="mu-empty">${NOTE_SVG}<b>No ${tab}</b><p>No ${tab.toLowerCase()} found in your Apple Music library.</p></div>`;
        return `<div class="mu-scroll ${navAnim}">
          ${items.map(t => `<button type="button" class="mu-row no-az" data-mu="playSong" data-arg="${esc(t.id)}">
            <div class="mu-row-info"><div class="mu-row-title">${esc(t.title)}</div><div class="mu-row-sub">${esc(t.artist)} · ${fmtSec(t.duration)}</div></div>
          </button>`).join('')}
        </div>`;
      }

      // More tab: all unpinned categories + Cover Flow + Genius Mixes + Library Refresh
      const unpinned = ALL_CATEGORIES.filter(c => !pinnedTabs.includes(c));
      return `<div class="mu-scroll ${navAnim}">
        ${unpinned.map(cat => `<button type="button" class="mu-row no-az" data-mu="openMoreCat" data-arg="${cat}">
          <span class="mu-row-ic">${tabIcon(cat, false)}</span>
          <div class="mu-row-info"><div class="mu-row-title">${cat}</div></div>
          <i class="mu-chev"></i>
        </button>`).join('')}
        <button type="button" class="mu-row no-az" data-mu="openCoverFlow">
          <span class="mu-row-ic blue">${COVERFLOW_SVG}</span>
          <div class="mu-row-info"><div class="mu-row-title">Cover Flow</div><div class="mu-row-sub">Browse albums in 3D</div></div>
          <i class="mu-chev"></i>
        </button>
        <button type="button" class="mu-row no-az" data-mu="startGenius">
          <span class="mu-row-ic blue">${GENIUS_SVG}</span>
          <div class="mu-row-info"><div class="mu-row-title">Genius Mixes</div><div class="mu-row-sub">Build a mix from your library</div></div>
          <i class="mu-chev"></i>
        </button>
        <button type="button" class="mu-row no-az" data-mu="reload">
          <div class="mu-row-info"><div class="mu-row-title" style="color:#2268d1">Refresh Apple Music Library</div><div class="mu-row-sub">${tracks.length.toLocaleString()} items synced from this Mac</div></div>
        </button>
      </div>`;
    }

    function renderConfigure() {
      return `<div class="mu-config">
        <div class="mu-nav"><div></div><strong>Configure</strong><div><button type="button" class="mu-sbtn blue" data-mu="doneConfig">Done</button></div></div>
        <div class="mu-config-tip">${pickedCat ? `Tap a bottom tab slot to replace it with “${pickedCat}”.` : 'Tap an icon below, then tap a bottom tab to customize.'}</div>
        <div class="mu-config-grid">
          ${ALL_CATEGORIES.map(cat => `<button type="button" class="mu-cfg-item ${pickedCat === cat ? 'picked' : ''}" data-mu="pickCfgCat" data-arg="${cat}">
            ${tabIcon(cat, true)}<span>${cat}</span>
          </button>`).join('')}
        </div>
        <div class="mu-cfg-slots">
          ${pinnedTabs.map((name, idx) => `<button type="button" class="${pickedCat ? 'target' : ''}" data-mu="setCfgSlot" data-arg="${idx}">
            ${tabIcon(name, false)}<span>${name}</span>
          </button>`).join('')}
          <button type="button" class="fixed" disabled>${tabIcon('More', false)}<span>More</span></button>
        </div>
      </div>`;
    }

    function renderCoverFlow() {
      const albums = uniqueAlbums(songsOnly());
      if (!albums.length) { coverFlow = false; return ''; }
      cfIdx = Math.max(0, Math.min(cfIdx, albums.length - 1));
      const center = albums[cfIdx];
      const cur = currentTrack();
      const visible = [];
      for (let d = -3; d <= 3; d++) {
        const i = cfIdx + d;
        if (i >= 0 && i < albums.length) visible.push({ idx: i, d, album: albums[i] });
      }
      return `<div class="mu-cf">
        <div class="mu-cf-top">
          <button type="button" class="mu-cf-exit" data-mu="closeCoverFlow">Done</button>
          <span style="font:700 12px Helvetica;color:#9ea5b0">${cfIdx + 1} / ${albums.length}</span>
          <button type="button" class="mu-cf-exit" data-mu="openNP" ${cur ? '' : 'style="visibility:hidden"'}>Now Playing</button>
        </div>
        <div class="mu-cf-stage" id="mu-cf-stage">
          ${visible.map(({ idx, d, album }) => {
            const tx = d === 0 ? 0 : Math.sign(d) * (104 + (Math.abs(d) - 1) * 44);
            const tz = d === 0 ? 50 : -75 - Math.abs(d) * 18;
            const ry = d === 0 ? 0 : -Math.sign(d) * 58;
            const z = 10 - Math.abs(d);
            const artUrl = artworkMap.get(`${album.key}|240`) || artworkMap.get(`${album.key}|320`) || '';
            const showBack = d === 0 && cfFlipped;
            return `<div class="mu-cf-item" data-mu="${d === 0 ? 'cfFlip' : 'cfSelect'}" data-arg="${idx}"
              style="transform:translate3d(${tx}px,0,${tz}px) rotateY(${ry}deg);z-index:${z};opacity:${Math.abs(d) > 2 ? .42 : 1}">
              ${showBack
                ? `<div class="mu-cf-back">
                    <div class="mu-cf-back-hdr"><b>${esc(album.album)}</b><span>${esc(album.artist)}</span></div>
                    <div class="mu-cf-back-list">${album.tracks.map((tr, ti) =>
                      `<button type="button" class="${cur?.id === tr.id ? 'active' : ''}" data-mu="cfPlayTrack" data-arg="${esc(tr.id)}">
                        <span>${tr.trackNumber || ti + 1}.</span><span>${esc(tr.title)}</span><span>${fmtSec(tr.duration)}</span>
                      </button>`).join('')}
                    </div>
                  </div>`
                : `<div class="mu-cf-cover" data-art-key="${esc(album.key)}" data-art-size="240">
                    ${artUrl ? `<img src="${artUrl}" alt="${esc(album.album)}">` : NOTE_SVG}
                  </div>`}
            </div>`;
          }).join('')}
        </div>
        <div class="mu-cf-foot">
          <button type="button" class="mu-cf-round" data-mu="cfPlayCenter" aria-label="Play or Pause">${playing ? TRANS_SVG.pause : TRANS_SVG.play}</button>
          <div class="mu-cf-cap">
            <b>${esc(center.album)}</b>
            <span>${esc(center.artist)}</span>
          </div>
          <button type="button" class="mu-cf-round" data-mu="cfFlip" aria-label="Album tracks">i</button>
        </div>
      </div>`;
    }

    function renderNowPlaying() {
      const t = currentTrack();
      if (!t) { nowPlaying = false; return ''; }
      const albumTracks = tracks
        .filter(x => x.albumKey === t.albumKey)
        .sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || (a.trackNumber || 0) - (b.trackNumber || 0));
      const ratingStars = Math.round((t.rating || 0) / 20);
      const artUrl = artworkMap.get(`${t.albumKey}|320`) || '';
      const dur = duration || t.duration || 1;
      const pos = Math.min(dur, Math.max(0, position));
      const pct = (pos / dur * 100).toFixed(1);
      const lyricsText = musicSettings.lyricsInfo ? (lyricsMap.get(t.id) || activeLyrics) : '';

      return `<div class="mu-np ${navAnim}">
        <div class="mu-np-nav">
          <button type="button" class="mu-np-btn" data-mu="closeNP" aria-label="Back">${TRANS_SVG.back}</button>
          <div class="mu-np-titles">
            <span>${esc(t.artist)}</span>
            <b>${esc(t.title)}</b>
            <span>${esc(t.album)}</span>
          </div>
          <button type="button" class="mu-np-btn" data-mu="flipNP" aria-label="Track list">
            ${flipped
              ? (artUrl ? `<img src="${artUrl}" alt="">` : NOTE_SVG)
              : TRANS_SVG.list}
          </button>
        </div>
        <div class="mu-np-stage">
          <div class="ios5-flip-stage"><div class="ios5-flip-card ${flipped ? 'flipped' : ''}">
            <div class="ios5-flip-face front">
              <div class="mu-art-full" data-mu="toggleHud" data-art-key="${esc(t.albumKey)}" data-art-size="320">
                ${artUrl ? `<img src="${artUrl}" alt="${esc(t.album)}">` : `<div class="mu-art-placeholder">${NOTE_SVG}</div>`}
              </div>
              ${lyricsText ? `<div class="mu-lyrics ${showHud ? '' : 'hidden'}" data-mu="toggleHud">${esc(lyricsText)}</div>` : ''}
              <div class="mu-hud ${showHud ? '' : 'hidden'}">
                <div class="mu-hud-idx">${queueIdx + 1} of ${queue.length}</div>
                ${scrubSpeedLabel ? `<div class="mu-scrub-speed">${esc(scrubSpeedLabel)}</div>` : ''}
                <div class="mu-scrub-row">
                  <span id="mu-pos">${fmtSec(pos)}</span>
                  <input type="range" id="mu-scrub" min="0" max="${Math.ceil(dur)}" value="${Math.floor(pos)}" style="--pct:${pct}%" aria-label="Track position">
                  <span id="mu-rem">-${fmtSec(Math.max(0, dur - pos))}</span>
                </div>
                <div class="mu-hud-btns">
                  <button type="button" class="${repeat !== 'off' ? 'on' : ''}" data-mu="repeat" aria-label="Repeat">
                    ${REPEAT_SVG}${repeat === 'one' ? '<span>1</span>' : ''}
                  </button>
                  <button type="button" data-mu="genius" aria-label="Genius">${GENIUS_SVG}</button>
                  <button type="button" class="${shuffle ? 'on' : ''}" data-mu="shuffle" aria-label="Shuffle">${SHUFFLE_SVG}</button>
                </div>
              </div>
              ${playbackError ? `<div class="mu-np-err">${esc(playbackError)}</div>` : ''}
            </div>
            <div class="ios5-flip-face back">
              <div class="mu-tracklist">
                <div class="mu-stars">${[1, 2, 3, 4, 5].map(n =>
                  `<button type="button" class="${n <= ratingStars ? 'lit' : ''}" data-mu="rate" data-arg="${n}" aria-label="${n} stars">★</button>`
                ).join('')}</div>
                <div class="mu-tl-scroll">${albumTracks.map((tr, i) =>
                  `<button type="button" class="mu-tl-row ${tr.id === t.id ? 'active' : ''}" data-mu="playAlbumTrack" data-arg="${esc(tr.id)}">
                    <span class="mu-tl-num">${tr.trackNumber || i + 1}.</span>
                    <span class="mu-tl-play">${tr.id === t.id ? '▶' : ''}</span>
                    <span class="mu-tl-title">${esc(tr.title)}</span>
                    <span class="mu-tl-dur">${fmtSec(tr.duration)}</span>
                  </button>`
                ).join('')}</div>
              </div>
            </div>
          </div></div>
        </div>
        <div class="mu-np-deck">
          <div class="mu-transport">
            <button type="button" data-mu="prev" aria-label="Previous">${TRANS_SVG.prev}</button>
            <button type="button" class="play" data-mu="togglePlay" aria-label="${playing ? 'Pause' : 'Play'}">${playing ? TRANS_SVG.pause : TRANS_SVG.play}</button>
            <button type="button" data-mu="next" aria-label="Next">${TRANS_SVG.next}</button>
          </div>
          <div class="mu-vol-row">
            <input type="range" id="mu-vol" min="0" max="100" value="${Math.round(volume * 100)}" style="--pct:${Math.round(volume * 100)}%" aria-label="Volume">
            <button type="button" class="mu-airplay" data-mu="openAirplay" aria-label="AirPlay">${AIRPLAY_SVG}</button>
          </div>
        </div>
      </div>`;
    }

    function renderOverlays() {
      let html = '';
      if (alertState?.mode === 'newPlaylist') {
        html += `<div class="mu-alert-bg"><div class="mu-alert">
          <b>New Playlist</b>
          <p>Enter a name for this playlist.</p>
          <input type="text" id="mu-pl-name" placeholder="Playlist Name" autocomplete="off">
          <div class="mu-alert-btns">
            <button type="button" data-mu="cancelAlert">Cancel</button>
            <button type="button" class="ok" data-mu="confirmNewPl">Save</button>
          </div>
        </div></div>`;
      }
      if (airplayDevices) {
        html += `<div class="mu-sheet-bg" data-mu="closeAirplay"><div class="mu-sheet" onclick="event.stopPropagation()">
          <div class="mu-sheet-title">AirPlay Output</div>
          ${airplayDevices.map(d => `<button type="button" class="mu-sheet-btn" data-mu="pickAirplay" data-arg="${esc(d.name)}">
            <span>${esc(d.name)}</span><span>${d.selected ? '✓' : ''}</span>
          </button>`).join('')}
          <button type="button" class="mu-sheet-btn cancel" data-mu="closeAirplay">Cancel</button>
        </div></div>`;
      }
      return html;
    }

    let artObserver = null;
    function hydrateArtwork() {
      artObserver?.disconnect();
      artObserver = null;
      const loadEl = el => {
        const key = el.dataset.artKey;
        const size = Number(el.dataset.artSize) || 96;
        requestArtwork(key, size, url => {
          if (!el.isConnected) return;
          el.innerHTML = `<img src="${url}" alt="">`;
        });
      };
      root.querySelectorAll('.mu-art-full[data-art-key], .mu-album-art[data-art-key], .mu-cf-cover[data-art-key]').forEach(loadEl);
      const scroll = root.querySelector('.mu-scroll');
      const thumbs = [...root.querySelectorAll('.mu-thumb[data-art-key]')];
      if (!thumbs.length) return;
      if (scroll && typeof IntersectionObserver !== 'undefined') {
        artObserver = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            artObserver.unobserve(entry.target);
            loadEl(entry.target);
          }
        }, { root: scroll, rootMargin: '180px 0px' });
        thumbs.forEach(el => artObserver.observe(el));
      } else {
        thumbs.slice(0, 24).forEach(loadEl);
      }
    }

    function updateProgressOnly() {
      if (!nowPlaying || disposed) return;
      const dur = duration || currentTrack()?.duration || 1;
      const pos = Math.min(dur, Math.max(0, position));
      const pEl = root.querySelector('#mu-pos');
      const rEl = root.querySelector('#mu-rem');
      const sc = root.querySelector('#mu-scrub');
      if (pEl) pEl.textContent = fmtSec(pos);
      if (rEl) rEl.textContent = '-' + fmtSec(Math.max(0, dur - pos));
      if (sc && document.activeElement !== sc) { sc.max = Math.ceil(dur); sc.value = Math.floor(pos); }
      if (sc) sc.style.setProperty('--pct', (pos / dur * 100).toFixed(1) + '%');
      const playBtn = root.querySelector('.mu-transport .play');
      if (playBtn) playBtn.innerHTML = playing ? TRANS_SVG.pause : TRANS_SVG.play;
    }

    function render(progressOnly = false, focusSearch = false) {
      if (disposed) return;
      if (progressOnly && nowPlaying && !coverFlow) { updateProgressOnly(); return; }
      const cur = currentTrack();
      const view = currentView();
      let left = '<button type="button" class="mu-sbtn" data-mu="store">Store</button>';
      let right = cur ? '<button type="button" class="mu-sbtn now" data-mu="openNP">Now<br>Playing</button>' : '';
      let heading = tab;

      if (pickPlaylist) {
        heading = pickPlaylist.name;
        left = '<button type="button" class="mu-sbtn" data-mu="cancelPick">Cancel</button>';
        right = '<button type="button" class="mu-sbtn blue" data-mu="savePick">Done</button>';
      } else if (view) {
        const prevLabel = stack.length > 1 ? stack[stack.length - 2].title : tab;
        left = `<button type="button" class="mu-sbtn back" data-mu="back">${esc(prevLabel)}</button>`;
        heading = view.title;
      } else if (tab === 'More') {
        left = '<button type="button" class="mu-sbtn" data-mu="openConfig">Edit</button>';
      } else if (tab === 'Playlists' && customPlaylists.length) {
        left = `<button type="button" class="mu-sbtn ${editPlaylists ? 'blue' : ''}" data-mu="toggleEditPl">${editPlaylists ? 'Done' : 'Edit'}</button>`;
      } else if (tab === 'Albums' && !cur) {
        right = `<button type="button" class="mu-sbtn cf-ic" data-mu="openCoverFlow" aria-label="Cover Flow">${COVERFLOW_SVG}</button>`;
      }

      const activeTab = pinnedTabs.includes(tab) ? tab : 'More';
      const tabBar = `<nav class="mu-tabs">
        ${[...pinnedTabs, 'More'].map(name =>
          `<button type="button" class="${activeTab === name ? 'selected' : ''}" data-mu="tab" data-arg="${name}">${tabIcon(name, activeTab === name)}<span>${name}</span></button>`
        ).join('')}
      </nav>`;

      root.innerHTML = `<div class="mu-nav"><div>${left}</div><strong>${esc(heading)}</strong><div>${right}</div></div>
        <div class="mu-body">${renderBrowseBody()}</div>${tabBar}
        ${configuring ? renderConfigure() : ''}
        ${coverFlow ? renderCoverFlow() : ''}
        ${nowPlaying ? renderNowPlaying() : ''}
        ${renderOverlays()}`;
      navAnim = '';
      document.getElementById('device')?.classList.toggle('darkBar', nowPlaying || coverFlow);
      hydrateArtwork();

      if (nowPlaying && cur && musicSettings.lyricsInfo && !lyricsMap.has(cur.id)) {
        requestLyrics(cur.id, txt => {
          activeLyrics = txt;
          if (txt && nowPlaying && !disposed) render();
        });
      }
      if (focusSearch) {
        const inp = root.querySelector('#mu-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
      if (alertState?.mode === 'newPlaylist') {
        root.querySelector('#mu-pl-name')?.focus();
      }
    }

    // Variable-speed vertical precision scrubbing (Guide p. 77)
    let scrubDrag = null;
    root.addEventListener('pointerdown', e => {
      if (e.target.id === 'mu-scrub') {
        scrubDrag = { startY: e.clientY, startX: e.clientX, startVal: Number(e.target.value), dur: Number(e.target.max) || 1 };
      }
      // Long-press fast-rewind / fast-forward on Prev/Next
      const trans = e.target.closest('[data-mu="prev"],[data-mu="next"]');
      if (trans) {
        const dir = trans.dataset.mu === 'next' ? 1 : -1;
        let holdTimer = setTimeout(() => {
          trans.dataset.held = '1';
          const iv = setInterval(() => {
            const dur = duration || currentTrack()?.duration || 1;
            position = Math.max(0, Math.min(dur, position + dir * 5));
            post('seek', { position });
            updateProgressOnly();
          }, 220);
          const end = () => { clearInterval(iv); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
          window.addEventListener('pointerup', end);
          window.addEventListener('pointercancel', end);
        }, 420);
        const cancelHold = () => { clearTimeout(holdTimer); window.removeEventListener('pointerup', cancelHold); window.removeEventListener('pointercancel', cancelHold); };
        window.addEventListener('pointerup', cancelHold);
        window.addEventListener('pointercancel', cancelHold);
      }
      // Cover Flow horizontal swipe gesture
      const stage = e.target.closest('#mu-cf-stage');
      if (stage) {
        const startX = e.clientX;
        const onUp = ev => {
          window.removeEventListener('pointerup', onUp);
          const dx = ev.clientX - startX;
          if (Math.abs(dx) > 36) {
            cfFlipped = false;
            cfIdx += dx < 0 ? 1 : -1;
            render();
          }
        };
        window.addEventListener('pointerup', onUp);
      }
    });
    root.addEventListener('pointermove', e => {
      if (!scrubDrag) return;
      const dy = Math.max(0, e.clientY - scrubDrag.startY);
      let mult = 1, label = 'Hi-Speed Scrubbing';
      if (dy > 130) { mult = 0.08; label = 'Fine Scrubbing'; }
      else if (dy > 80) { mult = 0.25; label = 'Quarter-Speed Scrubbing'; }
      else if (dy > 38) { mult = 0.5; label = 'Half-Speed Scrubbing'; }
      if (dy > 16 || scrubSpeedLabel) {
        scrubSpeedLabel = label;
        const sc = root.querySelector('#mu-scrub');
        if (sc) {
          const rect = sc.getBoundingClientRect();
          const dxFrac = (e.clientX - scrubDrag.startX) / Math.max(1, rect.width);
          position = Math.max(0, Math.min(scrubDrag.dur, scrubDrag.startVal + dxFrac * scrubDrag.dur * mult));
          sc.value = Math.floor(position);
          updateProgressOnly();
        }
        let sp = root.querySelector('.mu-scrub-speed');
        if (!sp) {
          sp = document.createElement('div');
          sp.className = 'mu-scrub-speed';
          root.querySelector('.mu-hud-idx')?.after(sp);
        }
        sp.textContent = label;
      }
    });
    const endScrub = () => {
      if (!scrubDrag) return;
      scrubDrag = null;
      if (scrubSpeedLabel) {
        scrubSpeedLabel = '';
        root.querySelector('.mu-scrub-speed')?.remove();
        post('seek', { position });
      }
    };
    window.addEventListener('pointerup', endScrub);
    window.addEventListener('pointercancel', endScrub);

    root.addEventListener('wheel', e => {
      if (!coverFlow) return;
      e.preventDefault();
      if (Math.abs(e.deltaX) + Math.abs(e.deltaY) > 12) {
        cfFlipped = false;
        cfIdx += (e.deltaX + e.deltaY) > 0 ? 1 : -1;
        render();
      }
    }, { passive: false });

    root.addEventListener('input', e => {
      if (e.target.id === 'mu-search') {
        searchQuery = e.target.value;
        render(false, true);
      } else if (e.target.id === 'mu-vol') {
        setVolumeGlobal(Number(e.target.value) / 100);
        e.target.style.setProperty('--pct', Math.round(volume * 100) + '%');
      } else if (e.target.id === 'mu-scrub' && !scrubSpeedLabel) {
        position = Number(e.target.value);
        updateProgressOnly();
      }
    });
    root.addEventListener('change', e => {
      if (e.target.id === 'mu-scrub') {
        position = Number(e.target.value);
        post('seek', { position });
      }
    });

    function buildGeniusList(seed) {
      const pool = songsOnly().filter(t => t.id !== seed.id);
      const scored = pool.map(t => ({
        t,
        score: (t.artist === seed.artist ? 4 : 0) + (t.genre === seed.genre ? 3 : 0) + (t.album === seed.album ? 1 : 0) + Math.random() * 1.5
      })).sort((a, b) => b.score - a.score);
      return [seed, ...scored.slice(0, 24).map(x => x.t)];
    }

    root.addEventListener('click', async e => {
      const target = e.target.closest('[data-mu]');
      if (!target) return;
      if (target.dataset.held) { delete target.dataset.held; return; }
      const act = target.dataset.mu;
      const arg = target.dataset.arg;

      switch (act) {
        case 'tab':
          tab = arg; stack = []; searchQuery = ''; pickPlaylist = null; editPlaylists = false; render(); break;
        case 'back':
          navAnim = 'ios5-pop'; stack.pop(); render(); break;
        case 'store':
          window.PhoneUI?.launch('itunes'); break;
        case 'reload':
          loaded = false; render();
          await loadLibrary(true); render(); break;
        case 'jumpSec':
          root.querySelector(`.mu-sec[data-msec="${arg}"]`)?.scrollIntoView({ block: 'start' }); break;
        case 'openMoreCat':
          tab = arg; stack = []; searchQuery = ''; navAnim = 'ios5-push'; render(); break;
        case 'openConfig':
          configuring = true; pickedCat = null; render(); break;
        case 'doneConfig':
          configuring = false; pickedCat = null; save('tabs', pinnedTabs); render(); break;
        case 'pickCfgCat':
          pickedCat = pickedCat === arg ? null : arg; render(); break;
        case 'setCfgSlot': {
          const idx = Number(arg);
          if (!pickedCat || idx < 0 || idx > 3) break;
          const existing = pinnedTabs.indexOf(pickedCat);
          if (existing >= 0) pinnedTabs[existing] = pinnedTabs[idx];
          pinnedTabs[idx] = pickedCat;
          pickedCat = null;
          render();
          break;
        }
        case 'openAlbum': {
          const list = tracks.filter(t => t.albumKey === arg)
            .sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || (a.trackNumber || 0) - (b.trackNumber || 0));
          if (list.length) {
            navAnim = 'ios5-push';
            stack.push({ kind: 'album', title: list[0].album, tracks: list, meta: { artist: list[0].albumArtist || list[0].artist, year: list[0].year } });
            render();
          }
          break;
        }
        case 'openArtist': {
          const list = songsOnly().filter(t => (t.albumArtist || t.artist) === arg);
          const albums = uniqueAlbums(list);
          navAnim = 'ios5-push';
          if (albums.length > 1) {
            stack.push({ kind: 'artistAlbums', title: arg, tracks: list, albums });
          } else if (albums.length === 1) {
            stack.push({ kind: 'album', title: albums[0].album, tracks: albums[0].tracks, meta: { artist: arg, year: albums[0].year } });
          } else {
            stack.push({ kind: 'artist', title: arg, tracks: list });
          }
          render(); break;
        }
        case 'openArtistAllSongs': {
          const v = currentView();
          if (v?.tracks) { navAnim = 'ios5-push'; stack.push({ kind: 'artist', title: v.title, tracks: v.tracks }); render(); }
          break;
        }
        case 'openPlaylist': {
          const pl = playlists.find(p => p.id === arg);
          if (!pl) break;
          const byId = new Map(tracks.map(t => [t.id, t]));
          const list = pl.trackIds.map(id => byId.get(id)).filter(Boolean);
          navAnim = 'ios5-push'; stack.push({ kind: 'playlist', title: pl.name, tracks: list }); render(); break;
        }
        case 'openCustomPlaylist': {
          const pl = customPlaylists.find(p => p.id === arg);
          if (!pl) break;
          const byId = new Map(tracks.map(t => [t.id, t]));
          const list = pl.trackIds.map(id => byId.get(id)).filter(Boolean);
          navAnim = 'ios5-push'; stack.push({ kind: 'customPlaylist', title: pl.name, tracks: list, playlistId: pl.id }); render(); break;
        }
        case 'openAllPlaylist':
          navAnim = 'ios5-push'; stack.push({ kind: 'playlist', title: 'All Songs', tracks: filteredSongs() }); render(); break;
        case 'openGenre': {
          const list = songsOnly().filter(t => t.genre === arg);
          navAnim = 'ios5-push'; stack.push({ kind: 'genre', title: arg, tracks: list }); render(); break;
        }
        case 'openComposer': {
          const list = songsOnly().filter(t => t.composer === arg);
          navAnim = 'ios5-push'; stack.push({ kind: 'composer', title: arg, tracks: list }); render(); break;
        }
        case 'newPlaylist':
          alertState = { mode: 'newPlaylist' }; render(); break;
        case 'cancelAlert':
          alertState = null; render(); break;
        case 'confirmNewPl': {
          const nm = (root.querySelector('#mu-pl-name')?.value || '').trim() || `Playlist ${customPlaylists.length + 1}`;
          alertState = null;
          pickPlaylist = { id: 'cp-' + Date.now(), name: nm, selected: new Set() };
          searchQuery = '';
          render(); break;
        }
        case 'editCustomPl': {
          const pl = customPlaylists.find(p => p.id === arg);
          if (!pl) break;
          pickPlaylist = { id: pl.id, name: pl.name, selected: new Set(pl.trackIds), existing: true };
          searchQuery = '';
          render(); break;
        }
        case 'togglePick':
          if (!pickPlaylist) break;
          if (pickPlaylist.selected.has(arg)) pickPlaylist.selected.delete(arg);
          else pickPlaylist.selected.add(arg);
          render(); break;
        case 'cancelPick':
          pickPlaylist = null; searchQuery = ''; render(); break;
        case 'savePick': {
          if (!pickPlaylist) break;
          const ids = [...pickPlaylist.selected];
          const existing = customPlaylists.find(p => p.id === pickPlaylist.id);
          if (existing) existing.trackIds = ids;
          else customPlaylists.unshift({ id: pickPlaylist.id, name: pickPlaylist.name, trackIds: ids });
          save('customPlaylists', customPlaylists);
          pickPlaylist = null; searchQuery = ''; stack = []; render(); break;
        }
        case 'toggleEditPl':
          editPlaylists = !editPlaylists; render(); break;
        case 'deleteCustomPl':
          customPlaylists = customPlaylists.filter(p => p.id !== arg);
          save('customPlaylists', customPlaylists);
          if (currentView()?.playlistId === arg) stack.pop();
          render(); break;
        case 'startGenius':
          navAnim = 'ios5-push'; stack.push({ kind: 'geniusPick', title: 'Genius Playlist' }); render(); break;
        case 'makeGeniusFrom': {
          const seed = tracks.find(t => t.id === arg);
          if (!seed) break;
          const list = buildGeniusList(seed);
          stack.pop();
          navAnim = 'ios5-push';
          stack.push({ kind: 'genius', title: seed.title, tracks: list, seedTrack: seed });
          render(); break;
        }
        case 'geniusNew':
          stack.pop(); stack.push({ kind: 'geniusPick', title: 'Genius Playlist' }); render(); break;
        case 'geniusRefresh': {
          const v = currentView();
          if (v?.seedTrack) { v.tracks = buildGeniusList(v.seedTrack); render(); }
          break;
        }
        case 'geniusSave': {
          const v = currentView();
          if (v?.tracks?.length) {
            customPlaylists.unshift({ id: 'cp-' + Date.now(), name: `Genius: ${v.title}`, trackIds: v.tracks.map(t => t.id) });
            save('customPlaylists', customPlaylists);
            stack = []; tab = 'Playlists'; render();
          }
          break;
        }
        case 'openCoverFlow': {
          const cur = currentTrack();
          const albums = uniqueAlbums(songsOnly());
          if (cur) {
            const i = albums.findIndex(a => a.key === cur.albumKey);
            if (i >= 0) cfIdx = i;
          }
          cfFlipped = false; coverFlow = true; render(); break;
        }
        case 'closeCoverFlow':
          coverFlow = false; cfFlipped = false; render(); break;
        case 'cfSelect':
          cfIdx = Number(arg); cfFlipped = false; render(); break;
        case 'cfFlip':
          cfFlipped = !cfFlipped; render(); break;
        case 'cfPlayCenter': {
          const albums = uniqueAlbums(songsOnly());
          const a = albums[cfIdx];
          if (!a) break;
          if (currentTrack()?.albumKey === a.key) await togglePlayGlobal();
          else await playFromQueue(a.tracks, 0);
          render(); break;
        }
        case 'cfPlayTrack': {
          const albums = uniqueAlbums(songsOnly());
          const a = albums[cfIdx];
          if (!a) break;
          const i = a.tracks.findIndex(t => t.id === arg);
          if (i >= 0) await playFromQueue(a.tracks, i);
          render(); break;
        }
        case 'playSong': {
          const list = filteredSongs();
          const idx = list.findIndex(t => t.id === arg);
          if (idx >= 0) { nowPlaying = true; flipped = false; activeLyrics = ''; navAnim = 'ios5-push'; await playFromQueue(list, idx); }
          break;
        }
        case 'playDrill': {
          const v = currentView();
          if (v?.tracks) { nowPlaying = true; flipped = false; activeLyrics = ''; navAnim = 'ios5-push'; await playFromQueue(v.tracks, Number(arg)); }
          break;
        }
        case 'shuffleAll': {
          const list = filteredSongs();
          if (list.length) { shuffle = true; nowPlaying = true; flipped = false; navAnim = 'ios5-push'; await playFromQueue(list, Math.floor(Math.random() * list.length)); }
          break;
        }
        case 'shuffleDrill': {
          const v = currentView();
          if (v?.tracks?.length) { shuffle = true; nowPlaying = true; flipped = false; navAnim = 'ios5-push'; await playFromQueue(v.tracks, Math.floor(Math.random() * v.tracks.length)); }
          break;
        }
        case 'openNP':
          coverFlow = false; navAnim = 'ios5-push'; nowPlaying = true; flipped = false; render(); break;
        case 'closeNP':
          navAnim = 'ios5-pop'; nowPlaying = false; flipped = false; render(); break;
        case 'flipNP': {
          flipped = !flipped;
          const card = root.querySelector('.ios5-flip-card');
          if (card) {
            card.classList.toggle('flipped', flipped);
            const cur = currentTrack();
            const artUrl = cur ? (artworkMap.get(`${cur.albumKey}|320`) || '') : '';
            target.innerHTML = flipped ? (artUrl ? `<img src="${artUrl}" alt="">` : NOTE_SVG) : TRANS_SVG.list;
          } else render();
          break;
        }
        case 'toggleHud':
          showHud = !showHud;
          root.querySelector('.mu-hud')?.classList.toggle('hidden', !showHud);
          root.querySelector('.mu-lyrics')?.classList.toggle('hidden', !showHud);
          break;
        case 'togglePlay':
          await togglePlayGlobal(); break;
        case 'prev': await stepTrack(-1); break;
        case 'next': await stepTrack(1); break;
        case 'repeat':
          repeat = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
          render(); break;
        case 'shuffle':
          shuffle = !shuffle; render(); break;
        case 'genius': {
          const cur = currentTrack();
          if (!cur) break;
          queue = buildGeniusList(cur);
          queueIdx = 0;
          render(); break;
        }
        case 'rate': {
          const cur = currentTrack();
          if (cur) {
            cur.rating = Number(arg) * 20;
            post('rate', { id: cur.id, rating: cur.rating });
            render();
          }
          break;
        }
        case 'playAlbumTrack': {
          const cur = currentTrack();
          if (!cur) break;
          const albumList = tracks.filter(x => x.albumKey === cur.albumKey)
            .sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || (a.trackNumber || 0) - (b.trackNumber || 0));
          const idx = albumList.findIndex(x => x.id === arg);
          if (idx >= 0) await playFromQueue(albumList, idx);
          break;
        }
        case 'openAirplay': {
          const list = await post('airplay');
          airplayDevices = Array.isArray(list) && list.length ? list : [{ name: 'iPhone', selected: true }];
          render(); break;
        }
        case 'pickAirplay':
          await post('selectAirplay', { name: arg });
          airplayDevices = null; render(); break;
        case 'closeAirplay':
          airplayDevices = null; render(); break;
      }
    });

    activeUpdater = (progressOnly = false) => render(progressOnly);
    render();
    loadLibrary(false).then(() => { if (!disposed) render(); });

    return () => {
      disposed = true;
      window.removeEventListener('pointerup', endScrub);
      window.removeEventListener('pointercancel', endScrub);
      artObserver?.disconnect();
      artObserver = null;
      if (activeUpdater) activeUpdater = null;
      document.getElementById('device')?.classList.remove('darkBar');
      root.remove();
    };
  }

  function search(term) {
    if (!loaded || !term) return [];
    const q = term.toLowerCase();
    return songsOnly()
      .filter(t => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.album.toLowerCase().includes(q))
      .slice(0, 6)
      .map(t => ({ id: t.id, title: t.title, sub: `${t.artist} — ${t.album}` }));
  }

  async function playById(id) {
    if (!loaded) await loadLibrary(false);
    const hit = tracks.find(t => t.id === id);
    if (!hit) return;
    const albumQ = tracks.filter(t => t.albumKey === hit.albumKey)
      .sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || (a.trackNumber || 0) - (b.trackNumber || 0));
    const list = albumQ.length ? albumQ : [hit];
    await playFromQueue(list, Math.max(0, list.findIndex(t => t.id === hit.id)));
  }

  window.ClassicMusic = {
    open,
    ensureLoaded: () => loadLibrary(false),
    getState: () => ({ track: currentTrack(), playing, position, duration, volume }),
    togglePlay: togglePlayGlobal,
    step: stepTrack,
    setVolume: setVolumeGlobal,
    getArtwork: requestArtwork,
    search,
    playById,
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    getSettings: () => ({ ...musicSettings }),
    setSettings: patch => { Object.assign(musicSettings, patch); save('settings', musicSettings); }
  };
})();
