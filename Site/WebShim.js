// Browser bridge shim for GitHub Pages deployment (active only outside the macOS WKWebView host).
(() => {
  'use strict';
  if (window.webkit?.messageHandlers?.weather) return;

  // 1. Web Audio Synthesizer for classic iOS 5 sounds & ringtones
  let audioCtx = null;
  let activeNodes = [];
  let activeTimer = null;
  const ctx = () => audioCtx || (audioCtx = new (window.AudioContext || window.webkitAudioContext)());
  const stopAudio = () => {
    clearTimeout(activeTimer);
    activeNodes.forEach(n => { try { n.stop?.(); n.disconnect?.(); } catch {} });
    activeNodes = [];
  };
  function playTone(freq, dur, vol = 0.16, type = 'sine', delay = 0) {
    try {
      const c = ctx();
      if (c.state === 'suspended') c.resume();
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
      activeNodes.push(osc);
    } catch {}
  }
  const DTMF = {
    '1':[697,1209],'2':[697,1336],'3':[697,1477],'4':[770,1209],'5':[770,1336],'6':[770,1477],
    '7':[852,1209],'8':[852,1336],'9':[852,1477],'*':[941,1209],'0':[941,1336],'#':[941,1477]
  };
  const soundHandler = {
    async postMessage(body) {
      const { action, kind, name, volume = 0.6 } = body || {};
      if (action === 'stop') { stopAudio(); return true; }
      if (action !== 'play') return true;
      stopAudio();
      const v = Math.min(0.25, Math.max(0.04, volume * 0.25));
      if (kind === 'dtmf' && DTMF[name]) {
        DTMF[name].forEach(f => playTone(f, 0.13, v * 0.7, 'sine'));
        return true;
      }
      if (kind === 'fx') {
        if (name === 'sent' || name === 'mailSent') { playTone(520, 0.08, v, 'triangle', 0); playTone(880, 0.12, v, 'triangle', 0.07); }
        else if (name === 'beginRecord') { playTone(660, 0.08, v, 'sine', 0); playTone(880, 0.1, v, 'sine', 0.08); }
        else if (name === 'endRecord') { playTone(880, 0.08, v, 'sine', 0); playTone(580, 0.1, v, 'sine', 0.08); }
        else if (name === 'shutter') { playTone(1200, 0.03, v, 'square', 0); playTone(380, 0.05, v, 'sawtooth', 0.03); }
        else playTone(440, 0.18, v * 0.8, 'sine');
        return true;
      }
      // Classic Marimba-inspired melody preview
      const notes = kind === 'alert' ? [587, 784, 1046] : [523, 659, 784, 1046, 784, 659, 880, 784];
      notes.forEach((f, i) => playTone(f, 0.16, v, 'triangle', i * 0.14));
      return true;
    }
  };

  // 2. Live Weather via Open-Meteo (direct CORS)
  const WX_CURRENT = 'temperature_2m,weather_code,is_day,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,surface_pressure';
  const WX_HOURLY = 'temperature_2m,weather_code,is_day,precipitation_probability';
  const WX_DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset';
  const weatherHandler = {
    async postMessage(body) {
      const { action } = body || {};
      if (action === 'close') return true;
      if (action === 'search') {
        const q = (body.query || '').trim();
        if (q.length < 2) return [];
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`);
        const j = await r.json();
        return Array.isArray(j.results) ? j.results : [];
      }
      if (action === 'forecast') {
        const lat = Number(body.latitude).toFixed(2), lon = Number(body.longitude).toFixed(2);
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto&forecast_days=6&temperature_unit=celsius&current=${WX_CURRENT}&hourly=${WX_HOURLY}&daily=${WX_DAILY}`;
        const r = await fetch(url);
        return await r.json();
      }
      if (action === 'locality') {
        try {
          const r = await fetch(`https://photon.komoot.io/reverse?lat=${Number(body.latitude).toFixed(3)}&lon=${Number(body.longitude).toFixed(3)}`);
          const j = await r.json();
          const p = j.features?.[0]?.properties || {};
          return p.city || p.locality || p.county || p.state || '';
        } catch { return ''; }
      }
      return null;
    }
  };

  // 3. Live Maps geocoding & Geolocation
  const mapsHandler = {
    async postMessage(body) {
      const { action, query } = body || {};
      if (action === 'close') return true;
      if (action === 'search') {
        const q = (query || '').trim();
        if (!q) return [];
        const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8`);
        const j = await r.json();
        return Array.isArray(j.features) ? j.features : [];
      }
      if (action === 'locate') {
        if (!navigator.geolocation) return { error: 'unavailable' };
        return await new Promise(resolve => {
          navigator.geolocation.getCurrentPosition(
            p => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy || 60 }),
            e => resolve({ error: e.code === 1 ? 'denied' : e.code === 3 ? 'timedOut' : 'unavailable' }),
            { timeout: 10000 }
          );
        });
      }
      return null;
    }
  };

  // 4. Playable Web Music Demo Library (with procedural Retina album artwork & Web Audio playback)
  const DEMO_TRACKS = [
    { id:'0000000000000001', title:'Silver Lake', artist:'Bay Ensemble', album:'Pacific Morning', albumArtist:'Bay Ensemble', genre:'Instrumental', composer:'L. Chen', year:2011, trackNumber:1, discNumber:1, compilation:false, playCount:18, duration:184, rating:80, kind:'song', albumKey:'Pacific Morning||Bay Ensemble', hasArtwork:true, local:true, notes:[261.6,329.6,392,523.3,440,392,329.6,293.7] },
    { id:'0000000000000002', title:'Evening Ferry', artist:'Bay Ensemble', album:'Pacific Morning', albumArtist:'Bay Ensemble', genre:'Instrumental', composer:'L. Chen', year:2011, trackNumber:2, discNumber:1, compilation:false, playCount:12, duration:196, rating:80, kind:'song', albumKey:'Pacific Morning||Bay Ensemble', hasArtwork:true, local:true, notes:[293.7,349.2,440,587.3,523.3,440,349.2,329.6] },
    { id:'0000000000000003', title:'Golden Gate Mist', artist:'Bay Ensemble', album:'Pacific Morning', albumArtist:'Bay Ensemble', genre:'Instrumental', composer:'L. Chen', year:2011, trackNumber:3, discNumber:1, compilation:false, playCount:9, duration:210, rating:60, kind:'song', albumKey:'Pacific Morning||Bay Ensemble', hasArtwork:true, local:true, notes:[220,261.6,329.6,392,440,392,329.6,261.6] },
    { id:'0000000000000004', title:'Harbor Lights', artist:'Coastal Trio', album:'Pier Sessions', albumArtist:'Coastal Trio', genre:'Jazz', composer:'M. Reyes', year:2010, trackNumber:1, discNumber:1, compilation:false, playCount:15, duration:232, rating:100, kind:'song', albumKey:'Pier Sessions||Coastal Trio', hasArtwork:true, local:true, notes:[246.9,293.7,370,493.9,440,370,329.6,293.7] },
    { id:'0000000000000005', title:'Midnight Espresso', artist:'Coastal Trio', album:'Pier Sessions', albumArtist:'Coastal Trio', genre:'Jazz', composer:'M. Reyes', year:2010, trackNumber:2, discNumber:1, compilation:false, playCount:11, duration:205, rating:80, kind:'song', albumKey:'Pier Sessions||Coastal Trio', hasArtwork:true, local:true, notes:[220,277.2,329.6,415.3,440,370,329.6,277.2] },
    { id:'0000000000000006', title:'Morning Dew', artist:'Studio Quartet', album:'Glass Reflections', albumArtist:'Studio Quartet', genre:'Ambient', composer:'A. Sato', year:2012, trackNumber:1, discNumber:1, compilation:false, playCount:8, duration:195, rating:80, kind:'song', albumKey:'Glass Reflections||Studio Quartet', hasArtwork:true, local:true, notes:[329.6,392,493.9,659.3,587.3,493.9,392,329.6] },
    { id:'0000000000000007', title:'Rain on Cedar', artist:'Studio Quartet', album:'Glass Reflections', albumArtist:'Studio Quartet', genre:'Ambient', composer:'A. Sato', year:2012, trackNumber:2, discNumber:1, compilation:false, playCount:7, duration:224, rating:60, kind:'song', albumKey:'Glass Reflections||Studio Quartet', hasArtwork:true, local:true, notes:[261.6,293.7,392,440,523.3,440,392,293.7] },
    { id:'0000000000000008', title:'Cupertino Sunset', artist:'Analog Club', album:'Retina Dreams', albumArtist:'Analog Club', genre:'Electronic', composer:'K. Park', year:2011, trackNumber:1, discNumber:1, compilation:false, playCount:21, duration:188, rating:100, kind:'song', albumKey:'Retina Dreams||Analog Club', hasArtwork:true, local:true, notes:[349.2,440,523.3,698.5,659.3,523.3,440,392] }
  ];
  const ALBUM_STYLES = {
    'Pacific Morning||Bay Ensemble': ['#174b78', '#5eb3d6', '#f7d99c'],
    'Pier Sessions||Coastal Trio': ['#3b1b42', '#9e3b5c', '#f5b062'],
    'Glass Reflections||Studio Quartet': ['#193b37', '#459485', '#d5f2e6'],
    'Retina Dreams||Analog Club': ['#192140', '#5848b8', '#ff8c69']
  };
  const artCache = new Map();
  function makeArt(key, size) {
    const ck = `${key}|${size}`;
    if (artCache.has(ck)) return artCache.get(ck);
    const [a, b, c] = ALBUM_STYLES[key] || ['#333', '#666', '#ddd'];
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, size, size);
    gr.addColorStop(0, a); gr.addColorStop(0.6, b); gr.addColorStop(1, c);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath(); g.arc(size * 0.65, size * 0.35, size * 0.34, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.beginPath(); g.arc(size * 0.32, size * 0.72, size * 0.28, 0, Math.PI * 2); g.fill();
    const title = key.split('||')[0] || '';
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = `700 ${Math.round(size * 0.085)}px "Helvetica Neue",Helvetica,sans-serif`;
    g.fillText(title, size * 0.08, size * 0.88, size * 0.84);
    const url = cv.toDataURL('image/jpeg', 0.85);
    artCache.set(ck, url);
    return url;
  }

  let mTrack = null, mPlaying = false, mPos = 0, mVol = 0.65, mTick = null, mStep = 0;
  function stopMusicLoop() { clearInterval(mTick); mTick = null; }
  function startMusicLoop() {
    stopMusicLoop();
    mTick = setInterval(() => {
      if (!mPlaying || !mTrack) return;
      mPos = Math.min(mTrack.duration, mPos + 0.55);
      const seq = mTrack.notes || [261.6, 329.6, 392, 523.3];
      playTone(seq[mStep % seq.length], 0.45, mVol * 0.14, 'triangle');
      mStep++;
      if (mPos >= mTrack.duration) { mPlaying = false; stopMusicLoop(); }
    }, 550);
  }
  const musicHandler = {
    async postMessage(body) {
      const { action } = body || {};
      if (action === 'library') {
        return {
          tracks: DEMO_TRACKS,
          playlists: [
            { id:'1000000000000001', name:'iOS 5 Classics', trackIds:['0000000000000001','0000000000000004','0000000000000006','0000000000000008'] },
            { id:'1000000000000002', name:'Evening Chill', trackIds:['0000000000000002','0000000000000005','0000000000000007'] }
          ],
          count: DEMO_TRACKS.length
        };
      }
      if (action === 'artwork') return makeArt(body.key, Math.min(320, Math.max(64, Number(body.size) || 120)));
      if (action === 'play') {
        mTrack = DEMO_TRACKS.find(t => t.id === body.id) || DEMO_TRACKS[0];
        mPos = 0; mPlaying = true; mStep = 0;
        if (typeof body.volume === 'number') mVol = body.volume;
        startMusicLoop();
        return { ok: true, backend: 'web', playing: true, trackId: mTrack.id, position: 0, duration: mTrack.duration };
      }
      if (action === 'pause') {
        mPlaying = false; stopMusicLoop();
        return { backend: 'web', playing: false, trackId: mTrack?.id || '', position: mPos, duration: mTrack?.duration || 0 };
      }
      if (action === 'toggle') {
        if (!mTrack && body.id) mTrack = DEMO_TRACKS.find(t => t.id === body.id) || DEMO_TRACKS[0];
        mPlaying = !mPlaying;
        if (mPlaying) startMusicLoop(); else stopMusicLoop();
        return { backend: 'web', playing: mPlaying, trackId: mTrack?.id || '', position: mPos, duration: mTrack?.duration || 0 };
      }
      if (action === 'seek') {
        mPos = Math.max(0, Math.min(mTrack?.duration || 200, Number(body.position) || 0));
        return { backend: 'web', playing: mPlaying, trackId: mTrack?.id || '', position: mPos, duration: mTrack?.duration || 0 };
      }
      if (action === 'volume') { mVol = Math.max(0, Math.min(1, Number(body.volume) || 0)); return true; }
      if (action === 'lyrics') {
        return 'Golden light across the bay\nQuiet ripples fade away\nDrifting slowly toward the pier\nEvening shadows drawing near\n\n(Web Demo Audio — run the macOS app to sync your real Apple Music library)';
      }
      if (action === 'airplay') return [{ name: 'iPhone', selected: true }, { name: 'Browser Audio', selected: false }];
      if (action === 'rate' || action === 'selectAirplay') return true;
      if (action === 'state') {
        return {
          backend: mTrack ? 'web' : 'none', playing: mPlaying,
          finished: !!(mTrack && mPos >= mTrack.duration),
          trackId: mTrack?.id || '', position: mPos, duration: mTrack?.duration || 0
        };
      }
      return true;
    }
  };

  // 5. Embedded Web Safari handler (iframe inside Safari's viewport)
  let tabs = [{ title: '', url: '' }];
  let tabIdx = 0;
  let safariFrame = null;
  let safariSuspended = false;
  function normalizeUrl(input, search = false) {
    const raw = (input || '').trim();
    if (!raw) return '';
    if (search) return 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(raw);
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.includes('.') && !raw.includes(' ')) return 'https://' + raw;
    return 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(raw);
  }
  function pushBrowserState(extra = {}) {
    const cur = tabs[tabIdx] || { title: '', url: '' };
    const st = {
      index: tabIdx, tabs: tabs.map(t => ({ title: t.title, url: t.url })),
      title: cur.title, url: cur.url, loading: false, progress: 0,
      canBack: false, canForward: false, error: '', ...extra
    };
    window.browserState?.(st);
    const page = document.querySelector('.safari .ex-page');
    if (page && cur.url && !safariSuspended) {
      page.innerHTML = `<iframe src="${cur.url.replace(/"/g, '&quot;')}" style="width:100%;height:100%;border:0;background:#fff" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>`;
    }
  }
  const browserHandler = {
    async postMessage(body) {
      const { action } = body || {};
      if (action === 'open' || action === 'state') { safariSuspended = false; pushBrowserState(); return true; }
      if (action === 'close' || action === 'home') { safariSuspended = true; return true; }
      if (action === 'suspend') { safariSuspended = !!body.value; return true; }
      if (action === 'frame' || action === 'cover' || action === 'preview') return '';
      if (action === 'go') {
        const url = normalizeUrl(body.value, !!body.search);
        if (!url) return false;
        let title = url.replace(/^https?:\/\//i, '').split('/')[0];
        tabs[tabIdx] = { title, url };
        pushBrowserState();
        return true;
      }
      if (action === 'new') {
        if (tabs.length < 8) { tabs.push({ title: '', url: '' }); tabIdx = tabs.length - 1; }
        pushBrowserState(); return true;
      }
      if (action === 'select') { tabIdx = Math.max(0, Math.min(tabs.length - 1, Number(body.index) || 0)); pushBrowserState(); return true; }
      if (action === 'closeTab') {
        const idx = Number(body.index) || 0;
        tabs.splice(idx, 1);
        if (!tabs.length) tabs.push({ title: '', url: '' });
        tabIdx = Math.min(tabIdx, tabs.length - 1);
        pushBrowserState(); return true;
      }
      if (action === 'reload' || action === 'back' || action === 'forward') { pushBrowserState(); return true; }
      return true;
    }
  };

  window.webkit = {
    messageHandlers: {
      sound: soundHandler,
      weather: weatherHandler,
      maps: mapsHandler,
      music: musicHandler,
      browser: browserHandler
    }
  };
})();
