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
  const bridge = () => window.webkit?.messageHandlers?.music;
  const post = (action, body = {}) => bridge()?.postMessage({ action, ...body }) ?? Promise.resolve(null);

  const NOTE_SVG = '<svg viewBox="0 0 32 32" fill="currentColor"><path d="M12 5l16-3v20c0 3.2-2.6 5.4-5.8 5.4-2.5 0-4.4-1.5-4.4-3.6 0-2.2 2-3.7 4.7-3.7 1 0 2 .2 2.7.6V9.2l-10.4 2v13.2c0 3.2-2.6 5.4-5.8 5.4-2.5 0-4.4-1.5-4.4-3.6 0-2.2 2-3.7 4.7-3.7 1 0 2 .2 2.7.6V5z"/></svg>';
  const SHUFFLE_SVG = '<svg viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h4l9 10h6M18 11l3 3-3 3M2 14h4l3.2-3.6M13.5 6.4L15 4h6M18 1l3 3-3 3"/></svg>';
  const REPEAT_SVG = '<svg viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l3 3-3 3M4 8V6a2 2 0 0 1 2-2h14M7 17l-3-3 3-3M20 10v2a2 2 0 0 1-2 2H4"/></svg>';
  const GENIUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><ellipse cx="12" cy="12" rx="9" ry="3.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>';
  const SPEAKER_SVG = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2 7h4l5-4v14l-5-4H2zm11 0a5 5 0 0 1 0 6" stroke="currentColor" stroke-width="1.8" fill="currentColor"/></svg>';
  const AIRPLAY_SVG = '<svg viewBox="0 0 24 18" fill="currentColor"><path d="M3 2h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-4v-2h3V4H4v8h3v2H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm9 9l5.5 6h-11z"/></svg>';
  const TRANS_SVG = {
    prev: '<svg viewBox="0 0 30 24" fill="currentColor"><rect x="2" y="4" width="3" height="16"/><path d="M16 4v16L5 12zm12 0v16L17 12z"/></svg>',
    next: '<svg viewBox="0 0 30 24" fill="currentColor"><rect x="25" y="4" width="3" height="16"/><path d="M2 4v16l11-8zm12 0v16l11-8z"/></svg>',
    play: '<svg viewBox="0 0 28 28" fill="currentColor"><path d="M6 3v22l19-11z"/></svg>',
    pause: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="5" y="4" width="6.5" height="20" rx="1"/><rect x="16.5" y="4" width="6.5" height="20" rx="1"/></svg>',
    back: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M12 3L4 10l8 7v-4.5h6v-5h-6z"/></svg>',
    list: '<svg viewBox="0 0 20 16" fill="currentColor"><circle cx="2" cy="3" r="1.4"/><rect x="5.5" y="2" width="13" height="2" rx="1"/><circle cx="2" cy="8" r="1.4"/><rect x="5.5" y="7" width="13" height="2" rx="1"/><circle cx="2" cy="13" r="1.4"/><rect x="5.5" y="12" width="13" height="2" rx="1"/></svg>'
  };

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
      More: `<circle cx="7" cy="14" r="2.6" fill="${c}"/><circle cx="15" cy="14" r="2.6" fill="${c}"/><circle cx="23" cy="14" r="2.6" fill="${c}"/>`
    };
    return `<svg viewBox="0 0 30 28" aria-hidden="true"><defs>${grad}</defs>${art[name]}</svg>`;
  }

  // Persistent session state across app opens so playback keeps running in background
  let tracks = [];
  let playlists = [];
  let loaded = false;
  let loadError = '';
  let artworkMap = new Map();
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

  function syncPlayStatusBar() {
    const icon = document.getElementById('playIcon');
    if (icon) icon.toggleAttribute('hidden', !playing);
  }

  function currentTrack() {
    return queue[queueIdx] || null;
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

  async function loadLibrary(force = false) {
    if (loaded && !force) return;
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
    // Sync if Apple Music.app is already playing a track
    try {
      const st = await post('state');
      if (st?.trackId) {
        const hit = tracks.find(t => t.id === st.trackId);
        if (hit && !currentTrack()) {
          queue = [hit];
          queueIdx = 0;
          playing = !!st.playing;
          position = Number(st.position) || 0;
          duration = Number(st.duration) || hit.duration || 0;
          syncPlayStatusBar();
        }
      }
    } catch {}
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
    syncPlayStatusBar();
    activeUpdater?.();
    const res = await post('play', { id: t.id, volume });
    if (res && res.ok === false) {
      playing = false;
      playbackError = res.error || 'Could not play track.';
    } else if (res) {
      playing = !!res.playing;
      position = Number(res.position) || 0;
      duration = Number(res.duration) || t.duration || 0;
    }
    syncPlayStatusBar();
    activeUpdater?.();
  }

  async function stepTrack(delta) {
    if (!queue.length) return;
    if (delta < 0 && position > 3) {
      await post('seek', { position: 0 });
      position = 0;
      activeUpdater?.();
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
        else { playing = false; syncPlayStatusBar(); activeUpdater?.(); return; }
      }
      if (nextIdx < 0) nextIdx = repeat === 'all' ? queue.length - 1 : 0;
    }
    await playFromQueue(queue, nextIdx);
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
      playing = !!st.playing;
      position = Number(st.position) || 0;
      if (Number(st.duration) > 0) duration = Number(st.duration);
      syncPlayStatusBar();
      activeUpdater?.(true);
    }
  }, 500);

  function open(container) {
    const root = document.createElement('div');
    root.className = 'mu-app';
    container.replaceChildren(root);

    let tab = 'Songs'; // 'Playlists' | 'Artists' | 'Songs' | 'Albums' | 'More'
    let drill = null; // null | { kind:'artist'|'album'|'playlist'|'genre', title, tracks }
    let nowPlaying = false;
    let showHud = true;
    let flipped = false;
    let searchQuery = '';
    let navAnim = '';
    let disposed = false;

    const sortedSongs = () => {
      const q = searchQuery.trim().toLowerCase();
      return tracks
        .filter(t => !q || t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.album.toLowerCase().includes(q))
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title));
    };

    function uniqueAlbums(sourceTracks) {
      const map = new Map();
      for (const t of sourceTracks) {
        if (!map.has(t.albumKey)) map.set(t.albumKey, { key: t.albumKey, album: t.album, artist: t.artist, hasArtwork: t.hasArtwork, tracks: [] });
        map.get(t.albumKey).tracks.push(t);
      }
      return [...map.values()].sort((a, b) => a.album.localeCompare(b.album));
    }

    function uniqueArtists() {
      const map = new Map();
      const q = searchQuery.trim().toLowerCase();
      for (const t of tracks) {
        if (q && !t.artist.toLowerCase().includes(q)) continue;
        if (!map.has(t.artist)) map.set(t.artist, []);
        map.get(t.artist).push(t);
      }
      return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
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

      if (drill) {
        const list = drill.tracks;
        return `<div class="mu-scroll ${navAnim}">
          <button type="button" class="mu-shuffle-row" data-mu="shuffleDrill">Shuffle<span>${SHUFFLE_SVG}</span></button>
          ${list.map((t, i) => `<button type="button" class="mu-row no-az" data-mu="playDrill" data-arg="${i}">
            <div class="mu-row-info">
              <div class="mu-row-title">${esc(t.title)}</div>
              <div class="mu-row-sub">${esc(t.artist)} · ${fmtSec(t.duration)}</div>
            </div>
            ${cur?.id === t.id ? `<span class="mu-playing-ic">${SPEAKER_SVG}</span>` : ''}
          </button>`).join('')}
        </div>`;
      }

      if (tab === 'Songs') {
        const list = sortedSongs();
        const groups = new Map();
        for (const t of list) {
          const ch = (t.title[0] || '#').toUpperCase().replace(/[^A-Z]/, '#');
          if (!groups.has(ch)) groups.set(ch, []);
          groups.get(ch).push(t);
        }
        let html = `<button type="button" class="mu-shuffle-row" data-mu="shuffleAll">Shuffle<span>${SHUFFLE_SVG}</span></button>`;
        for (const [letter, items] of groups) {
          html += `<div class="mu-sec" data-msec="${letter}">${letter}</div>`;
          html += items.map(t => `<button type="button" class="mu-row" data-mu="playSong" data-arg="${esc(t.id)}">
            <div class="mu-row-info">
              <div class="mu-row-title">${esc(t.title)}</div>
              <div class="mu-row-sub">${esc(t.artist)} — ${esc(t.album)}</div>
            </div>
            ${cur?.id === t.id ? `<span class="mu-playing-ic">${SPEAKER_SVG}</span>` : ''}
          </button>`).join('');
        }
        const az = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
        return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Search Songs" value="${esc(searchQuery)}" autocomplete="off"></div>
          <div class="mu-az-wrap">
            <div class="mu-scroll ${navAnim}">${html}</div>
            <div class="mu-az">${az.map(l => `<button type="button" data-mu="jumpSec" data-arg="${l}">${l}</button>`).join('')}</div>
          </div>`;
      }

      if (tab === 'Albums') {
        const q = searchQuery.trim().toLowerCase();
        const albums = uniqueAlbums(tracks).filter(a => !q || a.album.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q));
        return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Search Albums" value="${esc(searchQuery)}" autocomplete="off"></div>
          <div class="mu-scroll ${navAnim}">${albums.map((a, idx) => `<button type="button" class="mu-row no-az" data-mu="openAlbum" data-arg="${esc(a.key)}">
            <div class="mu-thumb" data-art-key="${esc(a.key)}" data-art-size="96">${NOTE_SVG}</div>
            <div class="mu-row-info">
              <div class="mu-row-title">${esc(a.album)}</div>
              <div class="mu-row-sub">${esc(a.artist)} · ${a.tracks.length} ${a.tracks.length === 1 ? 'Song' : 'Songs'}</div>
            </div>
            <i class="mu-chev"></i>
          </button>`).join('')}</div>`;
      }

      if (tab === 'Artists') {
        const artists = uniqueArtists();
        return `<div class="mu-search"><input type="search" id="mu-search" placeholder="Search Artists" value="${esc(searchQuery)}" autocomplete="off"></div>
          <div class="mu-scroll ${navAnim}">${artists.map(([name, list]) => `<button type="button" class="mu-row no-az" data-mu="openArtist" data-arg="${esc(name)}">
            <div class="mu-row-info">
              <div class="mu-row-title">${esc(name)}</div>
              <div class="mu-row-sub">${list.length} ${list.length === 1 ? 'Song' : 'Songs'}</div>
            </div>
            <i class="mu-chev"></i>
          </button>`).join('')}</div>`;
      }

      if (tab === 'Playlists') {
        return `<div class="mu-scroll ${navAnim}">
          <button type="button" class="mu-row no-az" data-mu="openAllPlaylist">
            <div class="mu-row-info"><div class="mu-row-title">All Library Songs</div><div class="mu-row-sub">${tracks.length} Songs</div></div>
            <i class="mu-chev"></i>
          </button>
          ${playlists.map(p => `<button type="button" class="mu-row no-az" data-mu="openPlaylist" data-arg="${esc(p.id)}">
            <div class="mu-row-info"><div class="mu-row-title">${esc(p.name)}</div><div class="mu-row-sub">${p.trackIds.length} ${p.trackIds.length === 1 ? 'Song' : 'Songs'}</div></div>
            <i class="mu-chev"></i>
          </button>`).join('')}
        </div>`;
      }

      // More tab
      const genres = [...new Set(tracks.map(t => t.genre))].sort();
      return `<div class="mu-scroll ${navAnim}">
        ${genres.map(g => `<button type="button" class="mu-row no-az" data-mu="openGenre" data-arg="${esc(g)}">
          <div class="mu-row-info"><div class="mu-row-title">${esc(g)}</div><div class="mu-row-sub">Genre</div></div>
          <i class="mu-chev"></i>
        </button>`).join('')}
        <button type="button" class="mu-row no-az" data-mu="reload">
          <div class="mu-row-info"><div class="mu-row-title" style="color:#2268d1">Refresh Apple Music Library</div><div class="mu-row-sub">${tracks.length} songs synced from this Mac</div></div>
        </button>
      </div>`;
    }

    function renderNowPlaying() {
      const t = currentTrack();
      if (!t) { nowPlaying = false; return ''; }
      const albumTracks = tracks
        .filter(x => x.albumKey === t.albumKey)
        .sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));
      const ratingStars = Math.round((t.rating || 0) / 20);
      const artUrl = artworkMap.get(`${t.albumKey}|320`) || '';
      const dur = duration || t.duration || 1;
      const pos = Math.min(dur, Math.max(0, position));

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
              <div class="mu-hud ${showHud ? '' : 'hidden'}">
                <div class="mu-hud-idx">${queueIdx + 1} of ${queue.length}</div>
                <div class="mu-scrub-row">
                  <span id="mu-pos">${fmtSec(pos)}</span>
                  <input type="range" id="mu-scrub" min="0" max="${Math.ceil(dur)}" value="${Math.floor(pos)}" style="--pct:${(pos / dur * 100).toFixed(1)}%" aria-label="Track position">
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
            <span class="mu-airplay">${AIRPLAY_SVG}</span>
          </div>
        </div>
      </div>`;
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
      const full = root.querySelector('.mu-art-full[data-art-key]');
      if (full) loadEl(full);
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
      if (sc && document.activeElement !== sc) {
        sc.max = Math.ceil(dur);
        sc.value = Math.floor(pos);
      }
      if (sc) sc.style.setProperty('--pct', (pos / dur * 100).toFixed(1) + '%');
      const playBtn = root.querySelector('.mu-transport .play');
      if (playBtn) playBtn.innerHTML = playing ? TRANS_SVG.pause : TRANS_SVG.play;
    }

    function render(progressOnly = false, focusSearch = false) {
      if (disposed) return;
      if (progressOnly && nowPlaying) { updateProgressOnly(); return; }
      const cur = currentTrack();
      const left = drill
        ? `<button type="button" class="mu-sbtn back" data-mu="back">${esc(tab)}</button>`
        : '<button type="button" class="mu-sbtn" data-mu="store">Store</button>';
      const right = cur
        ? '<button type="button" class="mu-sbtn now" data-mu="openNP">Now<br>Playing</button>'
        : '';
      const heading = drill ? drill.title : tab;
      const tabBar = `<nav class="mu-tabs">
        ${['Playlists', 'Artists', 'Songs', 'Albums', 'More'].map(name =>
          `<button type="button" class="${tab === name ? 'selected' : ''}" data-mu="tab" data-arg="${name}">${tabIcon(name, tab === name)}<span>${name}</span></button>`
        ).join('')}
      </nav>`;

      root.innerHTML = `<div class="mu-nav"><div>${left}</div><strong>${esc(heading)}</strong><div>${right}</div></div>
        <div class="mu-body">${renderBrowseBody()}</div>${tabBar}${nowPlaying ? renderNowPlaying() : ''}`;
      navAnim = '';
      document.getElementById('device')?.classList.toggle('darkBar', nowPlaying);
      hydrateArtwork();
      if (focusSearch) {
        const inp = root.querySelector('#mu-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    root.addEventListener('input', e => {
      if (e.target.id === 'mu-search') {
        searchQuery = e.target.value;
        render(false, true);
      } else if (e.target.id === 'mu-vol') {
        volume = Number(e.target.value) / 100;
        e.target.style.setProperty('--pct', Math.round(volume * 100) + '%');
        post('volume', { volume });
      } else if (e.target.id === 'mu-scrub') {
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

    root.addEventListener('click', async e => {
      const target = e.target.closest('[data-mu]');
      if (!target) return;
      const act = target.dataset.mu;
      const arg = target.dataset.arg;

      switch (act) {
        case 'tab':
          tab = arg; drill = null; searchQuery = ''; render(); break;
        case 'back':
          navAnim = 'ios5-pop'; drill = null; render(); break;
        case 'store':
          window.PhoneUI?.launch('itunes'); break;
        case 'reload':
          loaded = false; render();
          await loadLibrary(true); render(); break;
        case 'jumpSec':
          root.querySelector(`.mu-sec[data-msec="${arg}"]`)?.scrollIntoView({ block: 'start' }); break;
        case 'openAlbum': {
          const list = tracks.filter(t => t.albumKey === arg).sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));
          if (list.length) { navAnim = 'ios5-push'; drill = { kind: 'album', title: list[0].album, tracks: list }; render(); }
          break;
        }
        case 'openArtist': {
          const list = tracks.filter(t => t.artist === arg).sort((a, b) => a.album.localeCompare(b.album) || (a.trackNumber || 0) - (b.trackNumber || 0));
          navAnim = 'ios5-push'; drill = { kind: 'artist', title: arg, tracks: list }; render(); break;
        }
        case 'openPlaylist': {
          const pl = playlists.find(p => p.id === arg);
          if (!pl) break;
          const byId = new Map(tracks.map(t => [t.id, t]));
          const list = pl.trackIds.map(id => byId.get(id)).filter(Boolean);
          navAnim = 'ios5-push'; drill = { kind: 'playlist', title: pl.name, tracks: list }; render(); break;
        }
        case 'openAllPlaylist':
          navAnim = 'ios5-push'; drill = { kind: 'playlist', title: 'All Songs', tracks: sortedSongs() }; render(); break;
        case 'openGenre': {
          const list = tracks.filter(t => t.genre === arg);
          navAnim = 'ios5-push'; drill = { kind: 'genre', title: arg, tracks: list }; render(); break;
        }
        case 'playSong': {
          const list = sortedSongs();
          const idx = list.findIndex(t => t.id === arg);
          if (idx >= 0) { nowPlaying = true; flipped = false; navAnim = 'ios5-push'; await playFromQueue(list, idx); }
          break;
        }
        case 'playDrill':
          if (drill) { nowPlaying = true; flipped = false; navAnim = 'ios5-push'; await playFromQueue(drill.tracks, Number(arg)); }
          break;
        case 'shuffleAll': {
          const list = sortedSongs();
          if (list.length) { shuffle = true; nowPlaying = true; flipped = false; navAnim = 'ios5-push'; await playFromQueue(list, Math.floor(Math.random() * list.length)); }
          break;
        }
        case 'shuffleDrill':
          if (drill?.tracks.length) { shuffle = true; nowPlaying = true; flipped = false; navAnim = 'ios5-push'; await playFromQueue(drill.tracks, Math.floor(Math.random() * drill.tracks.length)); }
          break;
        case 'openNP':
          navAnim = 'ios5-push'; nowPlaying = true; flipped = false; render(); break;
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
          } else {
            render();
          }
          break;
        }
        case 'toggleHud':
          showHud = !showHud;
          root.querySelector('.mu-hud')?.classList.toggle('hidden', !showHud);
          break;
        case 'togglePlay': {
          const st = await post('toggle');
          if (st) { playing = !!st.playing; position = Number(st.position) || position; syncPlayStatusBar(); }
          render(true); break;
        }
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
          const related = tracks.filter(t => t.genre === cur.genre || t.artist === cur.artist);
          if (related.length > 1) {
            queue = [cur, ...related.filter(t => t.id !== cur.id)];
            queueIdx = 0;
            render();
          }
          break;
        }
        case 'rate': {
          const cur = currentTrack();
          if (cur) { cur.rating = Number(arg) * 20; render(); }
          break;
        }
        case 'playAlbumTrack': {
          const cur = currentTrack();
          if (!cur) break;
          const albumList = tracks.filter(x => x.albumKey === cur.albumKey).sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));
          const idx = albumList.findIndex(x => x.id === arg);
          if (idx >= 0) await playFromQueue(albumList, idx);
          break;
        }
      }
    });

    activeUpdater = (progressOnly = false) => render(progressOnly);
    render();
    loadLibrary(false).then(() => { if (!disposed) render(); });

    return () => {
      disposed = true;
      artObserver?.disconnect();
      artObserver = null;
      if (activeUpdater) activeUpdater = null;
      document.getElementById('device')?.classList.remove('darkBar');
      root.remove();
    };
  }

  window.ClassicMusic = { open };
})();
