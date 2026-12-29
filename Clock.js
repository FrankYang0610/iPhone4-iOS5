// iOS 5 Clock: World Clock, Alarm, Stopwatch and Timer with Web Audio tones.
(() => {
  'use strict';

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('ios5.' + key)) ?? fallback; }
    catch { return fallback; }
  };
  function save(key, value) {
    try { localStorage.setItem('ios5.' + key, JSON.stringify(value)); }
    catch { /* Nonpersistent web view still works for this session. */ }
  }
  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pad = n => String(Math.floor(Math.max(0, n))).padStart(2, '0');
  const is24h = () => !!window.PhoneUI?.settings?.clock24;

  // Curated iOS 5 World Clock city directory.
  const DIRECTORY = [
    ['Amsterdam', 'Netherlands', 'Europe/Amsterdam'],
    ['Anchorage', 'U.S.A.', 'America/Anchorage'],
    ['Athens', 'Greece', 'Europe/Athens'],
    ['Atlanta', 'U.S.A.', 'America/New_York'],
    ['Auckland', 'New Zealand', 'Pacific/Auckland'],
    ['Bangkok', 'Thailand', 'Asia/Bangkok'],
    ['Barcelona', 'Spain', 'Europe/Madrid'],
    ['Beijing', 'China', 'Asia/Shanghai'],
    ['Berlin', 'Germany', 'Europe/Berlin'],
    ['Boston', 'U.S.A.', 'America/New_York'],
    ['Brisbane', 'Australia', 'Australia/Brisbane'],
    ['Brussels', 'Belgium', 'Europe/Brussels'],
    ['Buenos Aires', 'Argentina', 'America/Argentina/Buenos_Aires'],
    ['Cairo', 'Egypt', 'Africa/Cairo'],
    ['Cape Town', 'South Africa', 'Africa/Johannesburg'],
    ['Chicago', 'U.S.A.', 'America/Chicago'],
    ['Cupertino', 'U.S.A.', 'America/Los_Angeles'],
    ['Dallas', 'U.S.A.', 'America/Chicago'],
    ['Denver', 'U.S.A.', 'America/Denver'],
    ['Dubai', 'United Arab Emirates', 'Asia/Dubai'],
    ['Dublin', 'Ireland', 'Europe/Dublin'],
    ['Frankfurt', 'Germany', 'Europe/Berlin'],
    ['Geneva', 'Switzerland', 'Europe/Zurich'],
    ['Helsinki', 'Finland', 'Europe/Helsinki'],
    ['Hong Kong', 'China', 'Asia/Hong_Kong'],
    ['Honolulu', 'U.S.A.', 'Pacific/Honolulu'],
    ['Houston', 'U.S.A.', 'America/Chicago'],
    ['Istanbul', 'Turkey', 'Europe/Istanbul'],
    ['Jakarta', 'Indonesia', 'Asia/Jakarta'],
    ['Jerusalem', 'Israel', 'Asia/Jerusalem'],
    ['Johannesburg', 'South Africa', 'Africa/Johannesburg'],
    ['Kuala Lumpur', 'Malaysia', 'Asia/Kuala_Lumpur'],
    ['Las Vegas', 'U.S.A.', 'America/Los_Angeles'],
    ['Lima', 'Peru', 'America/Lima'],
    ['Lisbon', 'Portugal', 'Europe/Lisbon'],
    ['London', 'United Kingdom', 'Europe/London'],
    ['Los Angeles', 'U.S.A.', 'America/Los_Angeles'],
    ['Madrid', 'Spain', 'Europe/Madrid'],
    ['Manila', 'Philippines', 'Asia/Manila'],
    ['Melbourne', 'Australia', 'Australia/Melbourne'],
    ['Mexico City', 'Mexico', 'America/Mexico_City'],
    ['Miami', 'U.S.A.', 'America/New_York'],
    ['Milan', 'Italy', 'Europe/Rome'],
    ['Montreal', 'Canada', 'America/Toronto'],
    ['Moscow', 'Russia', 'Europe/Moscow'],
    ['Mumbai', 'India', 'Asia/Kolkata'],
    ['Munich', 'Germany', 'Europe/Berlin'],
    ['New Delhi', 'India', 'Asia/Kolkata'],
    ['New York', 'U.S.A.', 'America/New_York'],
    ['Osaka', 'Japan', 'Asia/Tokyo'],
    ['Oslo', 'Norway', 'Europe/Oslo'],
    ['Paris', 'France', 'Europe/Paris'],
    ['Perth', 'Australia', 'Australia/Perth'],
    ['Phoenix', 'U.S.A.', 'America/Phoenix'],
    ['Prague', 'Czech Republic', 'Europe/Prague'],
    ['Reykjavik', 'Iceland', 'Atlantic/Reykjavik'],
    ['Rio de Janeiro', 'Brazil', 'America/Sao_Paulo'],
    ['Rome', 'Italy', 'Europe/Rome'],
    ['San Francisco', 'U.S.A.', 'America/Los_Angeles'],
    ['Santiago', 'Chile', 'America/Santiago'],
    ['São Paulo', 'Brazil', 'America/Sao_Paulo'],
    ['Seattle', 'U.S.A.', 'America/Los_Angeles'],
    ['Seoul', 'South Korea', 'Asia/Seoul'],
    ['Shanghai', 'China', 'Asia/Shanghai'],
    ['Singapore', 'Singapore', 'Asia/Singapore'],
    ['Stockholm', 'Sweden', 'Europe/Stockholm'],
    ['Sydney', 'Australia', 'Australia/Sydney'],
    ['Taipei', 'Taiwan', 'Asia/Taipei'],
    ['Tokyo', 'Japan', 'Asia/Tokyo'],
    ['Toronto', 'Canada', 'America/Toronto'],
    ['Vancouver', 'Canada', 'America/Vancouver'],
    ['Vienna', 'Austria', 'Europe/Vienna'],
    ['Warsaw', 'Poland', 'Europe/Warsaw'],
    ['Washington, D.C.', 'U.S.A.', 'America/New_York'],
    ['Zurich', 'Switzerland', 'Europe/Zurich']
  ].map(([name, country, zone]) => ({ name, country, zone }));

  const TONES = [
    'Marimba', 'Alarm', 'Ascending', 'Bark', 'Bell Tower', 'Blues', 'Boing',
    'Crickets', 'Digital', 'Doorbell', 'Duck', 'Harp', 'Motorcycle',
    'Old Car Horn', 'Old Phone', 'Piano Riff', 'Pinball', 'Robot',
    'Sci-Fi', 'Sonar', 'Strum', 'Timba', 'Time Passing', 'Trill', 'Xylophone'
  ];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // 1:1 iOS 5.1 Clock tab bar icons (wireframe globe, outlined clock, stopwatch, dial timer)
  function iconSvg(name, selected) {
    const gid = `ck-g-${name}-${selected ? 'on' : 'off'}`;
    const grad = selected
      ? `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stop-color="#c4ecff"/>
           <stop offset="48%" stop-color="#3fa8f8"/>
           <stop offset="100%" stop-color="#176be0"/>
         </linearGradient>`
      : `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stop-color="#b8bcc2"/>
           <stop offset="100%" stop-color="#767a80"/>
         </linearGradient>`;
    const stroke = `url(#${gid})`;
    let art = '';
    if (name === 'world') {
      art = `<circle cx="15" cy="14" r="10.8" fill="none" stroke="${stroke}" stroke-width="1.6"/>
        <ellipse cx="15" cy="14" rx="5.2" ry="10.8" fill="none" stroke="${stroke}" stroke-width="1.25"/>
        <line x1="15" y1="3.2" x2="15" y2="24.8" stroke="${stroke}" stroke-width="1.2"/>
        <line x1="4.2" y1="14" x2="25.8" y2="14" stroke="${stroke}" stroke-width="1.2"/>
        <path d="M6.1 8.8Q15 11.4 23.9 8.8M6.1 19.2Q15 16.6 23.9 19.2" fill="none" stroke="${stroke}" stroke-width="1.2"/>`;
    } else if (name === 'alarm') {
      art = `<circle cx="15" cy="14" r="10.8" fill="none" stroke="${stroke}" stroke-width="1.75"/>
        <path d="M15 5.4v1.4M15 21.2v1.4M6.4 14h1.4M22.2 14h1.4" stroke="${stroke}" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M15 7.8v6.2h-5.2" fill="none" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="15" cy="14" r="1.4" fill="${stroke}"/>`;
    } else if (name === 'stopwatch') {
      art = `<circle cx="15" cy="15.2" r="9.6" fill="none" stroke="${stroke}" stroke-width="1.75"/>
        <path d="M12.2 2.4h5.6M15 2.4v3.1M21.8 6.8l2 2" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="15" y1="15.2" x2="15" y2="8.8" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="15" cy="15.2" r="1.4" fill="${stroke}"/>`;
    } else {
      art = `<circle cx="15" cy="14.2" r="10.5" fill="none" stroke="${stroke}" stroke-width="1.7"/>
        <path d="M15 5.5v1.6M23.7 14.2h-1.6M15 22.9v-1.6M6.3 14.2h1.6M21.1 8.1l-1.1 1.1M21.1 20.3l-1.1-1.1M8.9 20.3l1.1-1.1" stroke="${stroke}" stroke-width="1.25" stroke-linecap="round"/>
        <path d="M15 14.2L8.9 8.1" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>
        <circle cx="15" cy="14.2" r="1.6" fill="${stroke}"/>`;
    }
    return `<svg viewBox="0 0 30 28" aria-hidden="true"><defs>${grad}</defs>${art}</svg>`;
  }

  // Native macOS classic iOS ringtone playback with Web Audio fallback.
  let audioCtx = null, toneTimer = null, activeNodes = [], playNonce = 0;
  function systemVolume() {
    const s = window.PhoneUI?.settings;
    if (s && (s.muted || !s.volume)) return 0;
    return (s?.volume ?? 10) / 16;
  }
  function stopTone() {
    playNonce++;
    clearInterval(toneTimer);
    toneTimer = null;
    activeNodes.forEach(n => { try { n.stop?.(); n.disconnect?.(); } catch {} });
    activeNodes = [];
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'stop' }).catch?.(() => {});
  }
  function playTone(name, loop = false) {
    stopTone();
    if (!name || name === 'None' || name === 'Stop Playing') return;
    const normVol = systemVolume();
    if (!normVol) return;
    const nonce = playNonce;
    const bridge = window.webkit?.messageHandlers?.sound;
    if (bridge) {
      bridge.postMessage({ action: 'play', kind: 'ringtone', name, loop, volume: normVol })
        .then(played => { if (!played && nonce === playNonce) playSynthTone(name, loop, normVol * 0.28); })
        .catch(() => { if (nonce === playNonce) playSynthTone(name, loop, normVol * 0.28); });
      return;
    }
    playSynthTone(name, loop, normVol * 0.28);
  }
  function playSynthTone(name, loop, vol) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

    const patterns = {
      Marimba: [[523, 0, .14], [659, .14, .14], [784, .28, .14], [659, .42, .14], [1046, .56, .22], [784, .78, .18], [659, .96, .2]],
      Alarm: [[880, 0, .12], [880, .18, .12], [880, .36, .12], [880, .72, .12], [880, .9, .12]],
      Ascending: [[440, 0, .18], [494, .18, .18], [554, .36, .18], [659, .54, .18], [740, .72, .2], [880, .92, .3]],
      'Bell Tower': [[330, 0, .55], [440, .48, .55], [392, .96, .55], [294, 1.44, .7]],
      Blues: [[392, 0, .16], [466, .18, .16], [523, .36, .14], [554, .5, .14], [523, .64, .16], [392, .84, .26]],
      Boing: [[240, 0, .35, 580], [280, .42, .38, 660]],
      Crickets: [[4100, 0, .05], [4200, .07, .05], [4100, .14, .05], [4200, .42, .05], [4100, .49, .05], [4200, .56, .05]],
      Digital: [[2093, 0, .07], [2093, .1, .07], [2093, .2, .07], [2093, .3, .07]],
      Doorbell: [[659, 0, .42], [523, .42, .65]],
      Harp: [[523, 0, .28], [587, .09, .28], [659, .18, .28], [784, .27, .28], [880, .36, .28], [1046, .45, .45]],
      'Old Phone': [[1320, 0, .06], [1568, .06, .06], [1320, .12, .06], [1568, .18, .06], [1320, .24, .06], [1568, .3, .06], [1320, .36, .06]],
      'Piano Riff': [[523, 0, .15], [659, .15, .15], [784, .3, .15], [988, .45, .2], [784, .65, .28]],
      Pinball: [[587, 0, .08], [740, .08, .08], [880, .16, .08], [1175, .24, .12], [880, .36, .08], [1175, .44, .18]],
      'Sci-Fi': [[620, 0, .22, 940], [940, .22, .22, 520], [520, .44, .28, 1080]],
      Sonar: [[1480, 0, .42], [1480, .58, .36]],
      Strum: [[330, 0, .45], [415, .04, .45], [494, .08, .45], [659, .12, .5]],
      'Time Passing': [[600, 0, .06], [480, .25, .06], [600, .5, .06], [480, .75, .06], [880, 1.0, .25]],
      Trill: [[1046, 0, .08], [1175, .08, .08], [1046, .16, .08], [1175, .24, .08], [1046, .32, .08], [1175, .4, .14]],
      Xylophone: [[784, 0, .1], [1046, .12, .1], [1318, .24, .1], [1568, .36, .16]]
    };
    const waveMap = {
      Alarm: 'square', Digital: 'square', 'Old Phone': 'sawtooth',
      'Sci-Fi': 'sawtooth', Blues: 'triangle', Marimba: 'triangle',
      Xylophone: 'triangle', 'Piano Riff': 'triangle'
    };
    const seq = patterns[name] || patterns.Marimba;
    const type = waveMap[name] || 'sine';

    function trigger() {
      const now = audioCtx.currentTime + 0.02;
      seq.forEach(([freq, offset, dur, endFreq]) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + offset);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + dur);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.linearRampToValueAtTime(vol, now + offset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.03);
        activeNodes.push(osc, gain);
      });
    }
    trigger();
    if (loop) toneTimer = setInterval(trigger, 2400);
  }

  // Persistent state normalized for backwards compatibility.
  function loadCities() {
    const raw = read('cities', ['Cupertino', 'New York', 'London', 'Tokyo']);
    if (!Array.isArray(raw)) return [];
    return raw.map(item => {
      if (typeof item === 'string') {
        return DIRECTORY.find(c => c.name === item) || { name: item, country: '', zone: 'UTC' };
      }
      return item?.name && item?.zone ? item : null;
    }).filter(Boolean);
  }
  function loadAlarms() {
    const raw = read('alarms', [{ id: 'a1', hour: 7, minute: 0, on: false, repeat: [], sound: 'Marimba', snooze: true, label: 'Alarm' }]);
    if (!Array.isArray(raw)) return [];
    return raw.map((a, idx) => {
      let hour = Number.isInteger(a.hour) ? a.hour : 7;
      let minute = Number.isInteger(a.minute) ? a.minute : 0;
      if (typeof a.time === 'string' && a.time.includes(':')) {
        const [h, m] = a.time.split(':').map(Number);
        if (Number.isFinite(h)) hour = h;
        if (Number.isFinite(m)) minute = m;
      }
      return {
        id: a.id || 'alarm-' + idx + '-' + hour + minute,
        hour: ((hour % 24) + 24) % 24,
        minute: ((minute % 60) + 60) % 60,
        on: !!a.on,
        repeat: Array.isArray(a.repeat) ? a.repeat.filter(d => d >= 0 && d <= 6) : [],
        sound: a.sound || 'Marimba',
        snooze: a.snooze !== false,
        label: typeof a.label === 'string' && a.label.trim() ? a.label.trim() : 'Alarm'
      };
    });
  }
  function loadTimer() {
    const raw = read('timer', null);
    if (typeof raw === 'number') {
      return { end: raw > Date.now() ? raw : 0, paused: 0, duration: 5 * 60000, sound: 'Marimba' };
    }
    return Object.assign({ end: 0, paused: 0, duration: 5 * 60000, sound: 'Marimba' }, raw || {});
  }
  function loadWatch() {
    const raw = read('stopwatch', {});
    return Object.assign({ started: 0, elapsed: 0, lapStart: 0, lapElapsed: 0, laps: [] }, raw || {});
  }

  let cities = loadCities();
  let alarms = loadAlarms();
  let timerState = loadTimer();
  let watch = loadWatch();
  let snoozes = [];
  let firedMinuteKey = '';
  let activeAlertEl = null;
  let uiRefresh = null;

  function syncStatusBar() {
    const icon = document.getElementById('alarmIcon');
    if (icon) icon.toggleAttribute('hidden', !alarms.some(a => a.on) && !snoozes.length);
  }
  function persistCities() { save('cities', cities); }
  function persistAlarms() { save('alarms', alarms); syncStatusBar(); }
  function persistTimer() { save('timer', timerState); }
  function persistWatch() { save('stopwatch', watch); }

  function formatTimeParts(h, m) {
    if (is24h()) return { main: pad(h) + ':' + pad(m), suffix: '' };
    return { main: (h % 12 || 12) + ':' + pad(m), suffix: h < 12 ? 'AM' : 'PM' };
  }
  function formatRepeat(days) {
    const uniq = [...new Set(days)].sort((a, b) => a - b);
    if (!uniq.length) return 'Never';
    if (uniq.length === 7) return 'Every day';
    if (uniq.length === 5 && uniq.join(',') === '1,2,3,4,5') return 'Weekdays';
    if (uniq.length === 2 && uniq.join(',') === '0,6') return 'Weekends';
    if (uniq.length === 1) return 'Every ' + DAYS[uniq[0]];
    return uniq.map(d => SHORT_DAYS[d]).join(' ');
  }

  // Global iOS 5 UIAlertView for fired alarms and timers (works on any screen).
  function showAlert({ title, message, sound, snoozeAlarm }) {
    dismissAlert();
    playTone(sound, true);
    const device = document.getElementById('device');
    if (!device) return;
    const wrap = document.createElement('div');
    wrap.className = 'ios5-alert-backdrop';
    wrap.innerHTML = `<div class="ios5-alert" role="alertdialog" aria-modal="true">
      <h3>${esc(title)}</h3><p>${esc(message)}</p>
      <div class="ios5-alert-actions">
        ${snoozeAlarm ? '<button type="button" data-alert="snooze">Snooze</button>' : ''}
        <button type="button" class="primary" data-alert="ok">OK</button>
      </div>
    </div>`;
    wrap.onclick = e => {
      const act = e.target.closest('[data-alert]')?.dataset.alert;
      if (!act) return;
      if (act === 'snooze' && snoozeAlarm) {
        snoozes.push({
          due: Date.now() + 9 * 60 * 1000,
          label: snoozeAlarm.label,
          sound: snoozeAlarm.sound
        });
        syncStatusBar();
      }
      dismissAlert();
    };
    device.appendChild(wrap);
    activeAlertEl = wrap;
  }
  function dismissAlert() {
    stopTone();
    activeAlertEl?.remove();
    activeAlertEl = null;
    uiRefresh?.();
  }

  // Global 1-second background scheduler for alarms and countdown timer.
  function checkSchedules() {
    const now = new Date();
    const nowMs = now.getTime();
    if (timerState.end && nowMs >= timerState.end) {
      const sound = timerState.sound;
      timerState.end = 0;
      timerState.paused = 0;
      persistTimer();
      showAlert({ title: 'Timer Done', message: 'Clock', sound });
      uiRefresh?.();
    }
    // Check snoozed alarms
    const dueSnoozeIdx = snoozes.findIndex(s => nowMs >= s.due);
    if (dueSnoozeIdx >= 0) {
      const item = snoozes.splice(dueSnoozeIdx, 1)[0];
      syncStatusBar();
      const t = formatTimeParts(now.getHours(), now.getMinutes());
      showAlert({
        title: item.label || 'Alarm',
        message: t.main + (t.suffix ? ' ' + t.suffix : ''),
        sound: item.sound,
        snoozeAlarm: item
      });
    }
    // Check regular alarms once per minute
    const mKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}:${now.getMinutes()}`;
    if (mKey !== firedMinuteKey) {
      const h = now.getHours(), m = now.getMinutes(), dow = now.getDay();
      const due = alarms.find(a => a.on && a.hour === h && a.minute === m &&
        (!a.repeat.length || a.repeat.includes(dow)));
      if (due) {
        firedMinuteKey = mKey;
        if (!due.repeat.length) {
          due.on = false;
          persistAlarms();
        }
        const t = formatTimeParts(h, m);
        showAlert({
          title: due.label || 'Alarm',
          message: t.main + (t.suffix ? ' ' + t.suffix : ''),
          sound: due.sound,
          snoozeAlarm: due.snooze ? due : null
        });
        uiRefresh?.();
      }
    }
  }
  setInterval(checkSchedules, 1000);
  syncStatusBar();

  // Compute time components & relative day/hour offset for a timezone.
  function zoneTime(zone, now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'
    }).formatToParts(now);
    const get = t => Number(parts.find(p => p.type === t)?.value || 0);
    const y = get('year'), mo = get('month'), d = get('day');
    const h = get('hour') % 24, m = get('minute'), s = get('second');
    const localDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const targetDay = Date.UTC(y, mo - 1, d);
    const dayDiff = Math.round((targetDay - localDay) / 86400000);
    const dayLabel = dayDiff === 0 ? 'Today' : dayDiff > 0 ? 'Tomorrow' : 'Yesterday';
    const localMins = now.getHours() * 60 + now.getMinutes();
    const targetMins = h * 60 + m + dayDiff * 1440;
    const diffHours = Math.round((targetMins - localMins) / 30) / 2;
    let offset = '';
    if (diffHours === 0) offset = 'Same time';
    else {
      const sign = diffHours > 0 ? '+' : '−';
      const abs = Math.abs(diffHours);
      offset = `${sign}${abs}${abs === 1 ? 'HR' : 'HRS'}`;
    }
    return { h, m, s, dayLabel, offset, night: h < 6 || h >= 18 };
  }

  // 1:1 iOS 5.1 World Clock analog dial (clean white/black face, numerals 1-12, red second hand with center ring)
  function clockFaceSvg(night, hDeg, mDeg, sDeg) {
    const face = night ? '#0a0b0d' : '#f7f8fa';
    const ink = night ? '#f4f6f8' : '#111214';
    const rim = night ? '#000000' : '#d5d8de';
    let nums = '';
    for (let n = 1; n <= 12; n++) {
      const ang = (n * 30 - 90) * Math.PI / 180;
      const x = (Math.cos(ang) * 35.5).toFixed(1);
      const y = (Math.sin(ang) * 35.5 + 4.8).toFixed(1);
      nums += `<text x="${x}" y="${y}" text-anchor="middle" fill="${ink}" font-family="'Helvetica Neue',Helvetica,sans-serif" font-weight="700" font-size="14">${n}</text>`;
    }
    return `<svg class="ck-clock-svg" viewBox="-52 -52 104 104" aria-hidden="true">
      <circle r="48.5" fill="${face}" stroke="${rim}" stroke-width="1"/>
      ${night ? '' : '<circle r="48" fill="none" stroke="#ffffff" stroke-width="1" opacity=".8"/>'}
      ${nums}
      <g class="ck-h" transform="rotate(${hDeg})">
        <line x1="0" y1="4" x2="0" y2="-23" stroke="${ink}" stroke-width="3.8" stroke-linecap="round"/>
      </g>
      <g class="ck-m" transform="rotate(${mDeg})">
        <line x1="0" y1="5" x2="0" y2="-34" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
      </g>
      <g class="ck-s" transform="rotate(${sDeg})">
        <line x1="0" y1="10" x2="0" y2="-40" stroke="#dc241c" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <circle r="3.6" fill="${face}" stroke="#dc241c" stroke-width="1.6"/>
    </svg>`;
  }

  // Reusable iOS 5 metallic drum scroll-wheel picker.
  function mountPicker(container, columns, onChange) {
    const ROW = 36;
    const CENTER = 72; // (180 - 36) / 2 inside 180px inner frame
    container.innerHTML = `<div class="ck-picker-frame">
      ${columns.map((col, idx) => `<div class="ck-wheel ${col.unit ? 'align-right' : ''} ${col.unit === 'mins' ? 'unit-short' : ''}" data-col="${idx}" tabindex="0" role="spinbutton" aria-label="${esc(col.label)}">
        <div class="ck-wheel-track">${col.items.map((txt, i) => `<div class="ck-wheel-item" data-idx="${i}">${esc(txt)}</div>`).join('')}</div>
        ${col.unit ? `<span class="ck-wheel-unit">${esc(col.unit)}</span>` : ''}
      </div>`).join('')}
      <div class="ck-picker-shade"></div>
      <div class="ck-picker-glass"></div>
    </div>`;

    const values = columns.map(c => c.index || 0);
    const wheels = [...container.querySelectorAll('.ck-wheel')];

    function setCol(ci, nextIdx, animate = true, notify = true) {
      const col = columns[ci];
      const clamped = Math.max(0, Math.min(col.items.length - 1, Math.round(nextIdx)));
      values[ci] = clamped;
      const track = wheels[ci].querySelector('.ck-wheel-track');
      track.style.transition = animate ? 'transform .18s cubic-bezier(.22,.8,.32,1)' : 'none';
      track.style.transform = `translateY(${CENTER - clamped * ROW}px)`;
      wheels[ci].setAttribute('aria-valuenow', col.items[clamped]);
      if (notify) onChange(values.slice());
    }

    wheels.forEach((wheel, ci) => {
      const col = columns[ci];
      const track = wheel.querySelector('.ck-wheel-track');
      let drag = null, wheelAccum = 0;

      wheel.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        wheel.setPointerCapture(e.pointerId);
        drag = { y: e.clientY, lastY: e.clientY, lastT: performance.now(), vy: 0, startIdx: values[ci], moved: false };
        track.style.transition = 'none';
      });
      wheel.addEventListener('pointermove', e => {
        if (!drag) return;
        const now = performance.now(), dt = Math.max(8, now - drag.lastT);
        drag.vy = (e.clientY - drag.lastY) / dt;
        drag.lastY = e.clientY; drag.lastT = now;
        const dy = e.clientY - drag.y;
        if (Math.abs(dy) > 4) drag.moved = true;
        const raw = drag.startIdx - dy / ROW;
        const clamped = Math.max(-0.4, Math.min(col.items.length - 0.6, raw));
        track.style.transform = `translateY(${CENTER - clamped * ROW}px)`;
      });
      const finishDrag = e => {
        if (!drag) return;
        const dy = e.clientY - drag.y;
        const wasMoved = drag.moved;
        const startIdx = drag.startIdx;
        const momentum = Math.max(-6, Math.min(6, drag.vy * 140 / ROW));
        drag = null;
        if (wasMoved) {
          setCol(ci, startIdx - dy / ROW - momentum, true, true);
        } else {
          const item = e.target.closest('.ck-wheel-item');
          if (item) setCol(ci, Number(item.dataset.idx), true, true);
          else {
            const box = wheel.getBoundingClientRect();
            const relY = e.clientY - box.top - box.height / 2;
            setCol(ci, startIdx + Math.round(relY / ROW), true, true);
          }
        }
      };
      wheel.addEventListener('pointerup', finishDrag);
      wheel.addEventListener('pointercancel', finishDrag);
      wheel.addEventListener('wheel', e => {
        e.preventDefault();
        wheelAccum += e.deltaY;
        if (Math.abs(wheelAccum) >= 24) {
          const step = Math.sign(wheelAccum);
          wheelAccum = 0;
          setCol(ci, values[ci] + step, true, true);
        }
      }, { passive: false });
      wheel.addEventListener('keydown', e => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          setCol(ci, values[ci] + (e.key === 'ArrowDown' ? 1 : -1), true, true);
        }
      });
      setCol(ci, values[ci], false, false);
    });

    return { setCol, getValues: () => values.slice() };
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'ck-app';
    container.replaceChildren(root);

    let tab = read('clockTab', 'world');
    if (!['world', 'alarm', 'stopwatch', 'timer'].includes(tab)) tab = 'world';
    let editing = false;
    let armedIdx = -1;
    let modal = null; // { type: 'addCity' | 'editAlarm' | 'timerSound', ... }
    let disposed = false;

    const swTotal = () => watch.elapsed + (watch.started ? Date.now() - watch.started : 0);
    const swLap = () => watch.lapElapsed + (watch.lapStart ? Date.now() - watch.lapStart : 0);
    const fmtSw = ms => pad(Math.floor(ms / 60000)) + ':' + pad(Math.floor(ms / 1000) % 60) + '.' + Math.floor(ms / 100) % 10;
    const fmtCountdown = ms => {
      const sec = Math.max(0, Math.ceil(ms / 1000));
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    };

    function renderWorld() {
      const now = new Date();
      const left = cities.length ? `<button type="button" class="ck-btn ${editing ? 'blue' : ''}" data-ck="edit">${editing ? 'Done' : 'Edit'}</button>` : '';
      const right = editing ? '' : '<button type="button" class="ck-btn plus" data-ck="addCity" aria-label="Add City">+</button>';
      const rows = cities.map((c, i) => {
        const z = zoneTime(c.zone, now);
        const hDeg = (z.h % 12) * 30 + z.m * 0.5;
        const mDeg = z.m * 6 + z.s * 0.1;
        const sDeg = z.s * 6;
        const t = formatTimeParts(z.h, z.m);
        const armed = editing && armedIdx === i;
        return `<div class="ck-city ${editing ? 'editing' : ''}" data-city-idx="${i}">
          ${editing ? `<button type="button" class="ck-minus ${armed ? 'armed' : ''}" data-ck="arm" data-arg="${i}" aria-label="Remove ${esc(c.name)}"></button>` : ''}
          <div class="ck-city-name">${esc(c.name)}</div>
          <div class="ck-clock-wrap" data-night="${z.night ? '1' : '0'}">${clockFaceSvg(z.night, hDeg, mDeg, sDeg)}</div>
          <div class="ck-city-right">
            <div class="ck-city-time">${esc(t.main)}${t.suffix ? `<small>${t.suffix}</small>` : ''}</div>
            <div class="ck-city-day">${esc(z.dayLabel)}</div>
          </div>
          ${armed ? `<button type="button" class="ck-delete ios5-del-in" data-ck="delCity" data-arg="${i}">Delete</button>` :
            editing ? `<div class="ck-grip" data-grip="${i}" aria-label="Reorder ${esc(c.name)}"><i></i><i></i><i></i></div>` : ''}
        </div>`;
      }).join('');
      return `<div class="ck-nav"><div>${left}</div><strong>World Clock</strong><div>${right}</div></div>
        <div class="ck-body"><div class="ck-scroll ck-world-list">${rows || '<div class="ck-empty">No World Clocks</div>'}</div></div>`;
    }

    function renderAlarms() {
      const left = alarms.length ? `<button type="button" class="ck-btn ${editing ? 'blue' : ''}" data-ck="edit">${editing ? 'Done' : 'Edit'}</button>` : '';
      const right = editing ? '' : '<button type="button" class="ck-btn plus" data-ck="addAlarm" aria-label="Add Alarm">+</button>';
      const rows = alarms.map((a, i) => {
        const t = formatTimeParts(a.hour, a.minute);
        const rep = a.repeat.length ? formatRepeat(a.repeat) : '';
        const armed = editing && armedIdx === i;
        return `<div class="ck-alarm-row ${a.on ? '' : 'off'} ${editing ? 'editing' : ''}">
          ${editing ? `<button type="button" class="ck-minus ${armed ? 'armed' : ''}" data-ck="arm" data-arg="${i}" aria-label="Remove alarm"></button>` : ''}
          <div class="ck-alarm-main" ${editing ? `data-ck="editAlarm" data-arg="${i}"` : ''}>
            <div class="ck-alarm-time">${esc(t.main)}${t.suffix ? `<small>${t.suffix}</small>` : ''}</div>
            <div class="ck-alarm-meta"><b>${esc(a.label)}</b>${esc(rep)}</div>
          </div>
          ${armed ? `<button type="button" class="ck-delete ios5-del-in" data-ck="delAlarm" data-arg="${i}">Delete</button>` :
            editing ? `<button type="button" class="ck-detail-btn" data-ck="editAlarm" data-arg="${i}" aria-label="Edit ${esc(a.label)}"></button>` :
            `<button type="button" class="ck-switch" role="switch" aria-checked="${a.on}" aria-label="Toggle ${esc(a.label)}" data-ck="toggleAlarm" data-arg="${i}">
              <span class="on-lbl">ON</span><span class="off-lbl">OFF</span><i></i>
            </button>`}
        </div>`;
      }).join('');
      return `<div class="ck-nav"><div>${left}</div><strong>Alarm</strong><div>${right}</div></div>
        <div class="ck-body"><div class="ck-scroll ck-alarms">${rows || '<div class="ck-empty">No Alarms</div>'}</div></div>`;
    }

    function renderStopwatch() {
      const running = !!watch.started;
      const total = swTotal();
      const lapNow = swLap();
      const leftBtn = running
        ? '<button type="button" class="ck-big-btn red" data-ck="swStop">Stop</button>'
        : '<button type="button" class="ck-big-btn green" data-ck="swStart">Start</button>';
      const rightBtn = running
        ? '<button type="button" class="ck-big-btn silver" data-ck="swLap">Lap</button>'
        : total > 0
          ? '<button type="button" class="ck-big-btn silver" data-ck="swReset">Reset</button>'
          : '<button type="button" class="ck-big-btn silver" disabled>Lap</button>';
      const lapRows = watch.laps.map((dur, i) =>
        `<div class="ck-lap-row"><span>Lap ${i + 1}</span><strong>${fmtSw(dur)}</strong></div>`
      ).reverse().join('');
      return `<div class="ck-nav"><div></div><strong>Stopwatch</strong><div></div></div>
        <div class="ck-body">
          <div class="ck-sw-display">
            <div class="ck-sw-lap-live">${fmtSw(lapNow)}</div>
            <div class="ck-sw-total">${fmtSw(total)}</div>
          </div>
          <div class="ck-sw-controls">${leftBtn}${rightBtn}</div>
          <div class="ck-sw-laps">${lapRows}</div>
        </div>`;
    }

    function renderTimer() {
      const running = !!timerState.end;
      const paused = !running && timerState.paused > 0;
      const active = running || paused;
      const remain = running ? Math.max(0, timerState.end - Date.now()) : timerState.paused;
      return `<div class="ck-nav"><div></div><strong>Timer</strong><div></div></div>
        <div class="ck-body">
          ${active
            ? `<div class="ck-timer-stage">
                 <div class="ck-timer-readout">${fmtCountdown(remain)}</div>
                 <div class="ck-timer-sub">${paused ? 'Paused' : 'Counting Down'}</div>
               </div>`
            : '<div class="ck-picker" id="ck-timer-picker"></div>'}
          <div class="ck-stripes">
            <div class="ck-group">
              <button type="button" class="ck-group-row" data-ck="timerSound">
                When Timer Ends<span class="ck-val">${esc(timerState.sound)}</span><i class="ck-chevron"></i>
              </button>
            </div>
            <div class="ck-timer-actions">
              ${active
                ? `<button type="button" class="ck-big-btn red" data-ck="timerCancel">Cancel</button>
                   <button type="button" class="ck-big-btn ${paused ? 'green' : 'silver'}" data-ck="${paused ? 'timerResume' : 'timerPause'}">${paused ? 'Resume' : 'Pause'}</button>`
                : '<button type="button" class="ck-big-btn green" data-ck="timerStart">Start</button>'}
            </div>
          </div>
        </div>`;
    }

    function renderModal() {
      if (!modal) return '';
      if (modal.type === 'addCity') {
        const q = (modal.query || '').trim().toLowerCase();
        const matches = DIRECTORY.filter(c =>
          !q || c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
        );
        return `<div class="ck-modal">
          <div class="ck-search-bar">
            <input type="search" id="ck-city-search" placeholder="Type a city name" aria-label="Search cities" value="${esc(modal.query || '')}" autocomplete="off" spellcheck="false">
            <button type="button" class="ck-btn" data-ck="closeModal">Cancel</button>
          </div>
          <div class="ck-scroll">
            ${matches.map(c => `<button type="button" class="ck-city-result" data-ck="pickCity" data-arg="${esc(c.name)}">
              <b>${esc(c.name)}</b><small>${esc(c.country)}</small>
            </button>`).join('') || '<div class="ck-empty">No Results</div>'}
          </div>
        </div>`;
      }
      if (modal.type === 'timerSound') {
        return `<div class="ck-modal">
          <div class="ck-nav">
            <div><button type="button" class="ck-btn" data-ck="closeModal">Cancel</button></div>
            <strong>When Timer Ends</strong>
            <div><button type="button" class="ck-btn blue" data-ck="saveTimerSound">Set</button></div>
          </div>
          <div class="ck-stripes">
            <div class="ck-group">
              ${TONES.map(t => `<button type="button" class="ck-group-row" data-ck="chooseTimerSound" data-arg="${esc(t)}">
                ${esc(t)}${modal.sound === t ? '<i class="ck-check"></i>' : ''}
              </button>`).join('')}
            </div>
            <div class="ck-group">
              <button type="button" class="ck-group-row" data-ck="chooseTimerSound" data-arg="Stop Playing">
                Stop Playing${modal.sound === 'Stop Playing' ? '<i class="ck-check"></i>' : ''}
              </button>
            </div>
          </div>
        </div>`;
      }
      if (modal.type === 'editAlarm') {
        const d = modal.draft;
        if (modal.sub === 'repeat') {
          return `<div class="ck-modal">
            <div class="ck-nav">
              <div><button type="button" class="ck-btn back" data-ck="alarmSubBack">Back</button></div>
              <strong>Repeat</strong><div></div>
            </div>
            <div class="ck-stripes"><div class="ck-group">
              ${DAYS.map((day, idx) => `<button type="button" class="ck-group-row" data-ck="toggleDay" data-arg="${idx}">
                Every ${day}${d.repeat.includes(idx) ? '<i class="ck-check"></i>' : ''}
              </button>`).join('')}
            </div></div>
          </div>`;
        }
        if (modal.sub === 'sound') {
          return `<div class="ck-modal">
            <div class="ck-nav">
              <div><button type="button" class="ck-btn back" data-ck="alarmSubBack">Back</button></div>
              <strong>Sound</strong><div></div>
            </div>
            <div class="ck-stripes">
              <div class="ck-group">
                ${TONES.map(t => `<button type="button" class="ck-group-row" data-ck="chooseAlarmSound" data-arg="${esc(t)}">
                  ${esc(t)}${d.sound === t ? '<i class="ck-check"></i>' : ''}
                </button>`).join('')}
              </div>
              <div class="ck-group">
                <button type="button" class="ck-group-row" data-ck="chooseAlarmSound" data-arg="None">
                  None${d.sound === 'None' ? '<i class="ck-check"></i>' : ''}
                </button>
              </div>
            </div>
          </div>`;
        }
        if (modal.sub === 'label') {
          return `<div class="ck-modal">
            <div class="ck-nav">
              <div><button type="button" class="ck-btn back" data-ck="alarmSubBack">Back</button></div>
              <strong>Label</strong><div></div>
            </div>
            <div class="ck-stripes"><div class="ck-group"><div class="ck-group-row">
              <input type="text" id="ck-label-input" value="${esc(d.label)}" placeholder="Alarm" aria-label="Alarm label" maxlength="40" autocomplete="off">
              <button type="button" class="ck-clear-x" data-ck="clearLabel" aria-label="Clear">×</button>
            </div></div></div>
          </div>`;
        }
        const title = modal.index < 0 ? 'Add Alarm' : 'Edit Alarm';
        return `<div class="ck-modal">
          <div class="ck-nav">
            <div><button type="button" class="ck-btn" data-ck="closeModal">Cancel</button></div>
            <strong>${title}</strong>
            <div><button type="button" class="ck-btn blue" data-ck="saveAlarm">Save</button></div>
          </div>
          <div class="ck-stripes">
            <div class="ck-group">
              <button type="button" class="ck-group-row" data-ck="alarmSub" data-arg="repeat">
                Repeat<span class="ck-val">${esc(formatRepeat(d.repeat))}</span><i class="ck-chevron"></i>
              </button>
              <button type="button" class="ck-group-row" data-ck="alarmSub" data-arg="sound">
                Sound<span class="ck-val">${esc(d.sound)}</span><i class="ck-chevron"></i>
              </button>
              <div class="ck-group-row">
                Snooze
                <button type="button" class="ck-switch" style="margin-left:auto" role="switch" aria-checked="${d.snooze}" aria-label="Snooze" data-ck="toggleSnooze">
                  <span class="on-lbl">ON</span><span class="off-lbl">OFF</span><i></i>
                </button>
              </div>
              <button type="button" class="ck-group-row" data-ck="alarmSub" data-arg="label">
                Label<span class="ck-val">${esc(d.label || 'Alarm')}</span><i class="ck-chevron"></i>
              </button>
            </div>
          </div>
          <div class="ck-picker" id="ck-alarm-picker"></div>
        </div>`;
      }
      return '';
    }

    function render() {
      if (disposed) return;
      const body = tab === 'world' ? renderWorld()
        : tab === 'alarm' ? renderAlarms()
        : tab === 'stopwatch' ? renderStopwatch()
        : renderTimer();
      const tabBar = `<nav class="ck-tabs" aria-label="Clock sections">
        ${[
          ['world', 'World Clock'],
          ['alarm', 'Alarm'],
          ['stopwatch', 'Stopwatch'],
          ['timer', 'Timer']
        ].map(([key, label]) =>
          `<button type="button" class="${tab === key ? 'selected' : ''}" data-ck="tab" data-arg="${key}">${iconSvg(key, tab === key)}<span>${label}</span></button>`
        ).join('')}
      </nav>`;
      root.innerHTML = body + tabBar + renderModal();

      // Mount drum pickers after DOM paint
      const timerPicker = root.querySelector('#ck-timer-picker');
      if (timerPicker) {
        const totalMin = Math.max(1, Math.round(timerState.duration / 60000));
        const initH = Math.min(23, Math.floor(totalMin / 60));
        const initM = totalMin % 60;
        const p = mountPicker(timerPicker, [
          { label: 'Hours', items: Array.from({ length: 24 }, (_, i) => String(i)), index: initH, unit: 'hours' },
          { label: 'Minutes', items: Array.from({ length: 60 }, (_, i) => String(i)), index: initM, unit: 'mins' }
        ], ([h, m]) => {
          if (h === 0 && m === 0) {
            p.setCol(1, 1, true, false);
            timerState.duration = 60000;
          } else {
            timerState.duration = (h * 60 + m) * 60000;
          }
          persistTimer();
        });
      }

      const alarmPicker = root.querySelector('#ck-alarm-picker');
      if (alarmPicker && modal?.draft) {
        const d = modal.draft;
        const mins = Array.from({ length: 60 }, (_, i) => pad(i));
        if (is24h()) {
          mountPicker(alarmPicker, [
            { label: 'Hour', items: Array.from({ length: 24 }, (_, i) => pad(i)), index: d.hour },
            { label: 'Minute', items: mins, index: d.minute }
          ], ([h, m]) => { d.hour = h; d.minute = m; });
        } else {
          const isPm = d.hour >= 12;
          const h12 = (d.hour % 12 || 12) - 1;
          mountPicker(alarmPicker, [
            { label: 'Hour', items: Array.from({ length: 12 }, (_, i) => String(i + 1)), index: h12 },
            { label: 'Minute', items: mins, index: d.minute },
            { label: 'AM or PM', items: ['AM', 'PM'], index: isPm ? 1 : 0 }
          ], ([hIdx, m, ampm]) => {
            const hBase = (hIdx + 1) % 12;
            d.hour = ampm === 1 ? hBase + 12 : hBase;
            d.minute = m;
          });
        }
      }

      if (modal?.type === 'addCity') {
        const input = root.querySelector('#ck-city-search');
        if (input) {
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }
      }
      if (modal?.type === 'editAlarm' && modal.sub === 'label') {
        const input = root.querySelector('#ck-label-input');
        if (input) { input.focus(); input.select(); }
      }
    }

    // Lightweight live tick that updates hands/digits without tearing down DOM or interrupting drag.
    let lastSec = -1;
    function tick() {
      if (disposed) return;
      if (tab === 'stopwatch' && watch.started && !modal) {
        const totalEl = root.querySelector('.ck-sw-total');
        const lapEl = root.querySelector('.ck-sw-lap-live');
        if (totalEl) totalEl.textContent = fmtSw(swTotal());
        if (lapEl) lapEl.textContent = fmtSw(swLap());
      }
      if (tab === 'timer' && timerState.end && !modal) {
        const out = root.querySelector('.ck-timer-readout');
        if (out) out.textContent = fmtCountdown(timerState.end - Date.now());
      }
      const now = new Date();
      if (now.getSeconds() === lastSec) return;
      lastSec = now.getSeconds();
      if (tab === 'world' && !modal) {
        root.querySelectorAll('.ck-city').forEach((rowEl, i) => {
          const c = cities[i];
          if (!c) return;
          const z = zoneTime(c.zone, now);
          const wrap = rowEl.querySelector('.ck-clock-wrap');
          const hDeg = (z.h % 12) * 30 + z.m * 0.5;
          const mDeg = z.m * 6 + z.s * 0.1;
          const sDeg = z.s * 6;
          if (wrap && wrap.dataset.night !== (z.night ? '1' : '0')) {
            wrap.dataset.night = z.night ? '1' : '0';
            wrap.innerHTML = clockFaceSvg(z.night, hDeg, mDeg, sDeg);
          } else if (wrap) {
            wrap.querySelector('.ck-h')?.setAttribute('transform', `rotate(${hDeg})`);
            wrap.querySelector('.ck-m')?.setAttribute('transform', `rotate(${mDeg})`);
            wrap.querySelector('.ck-s')?.setAttribute('transform', `rotate(${sDeg})`);
          }
          const dayEl = rowEl.querySelector('.ck-city-day');
          if (dayEl) dayEl.textContent = z.dayLabel;
          const timeEl = rowEl.querySelector('.ck-city-time');
          if (timeEl) {
            const t = formatTimeParts(z.h, z.m);
            timeEl.innerHTML = `${esc(t.main)}${t.suffix ? `<small>${t.suffix}</small>` : ''}`;
          }
        });
      }
    }

    // Drag-to-reorder world clock cities in Edit mode.
    let reorder = null;
    root.addEventListener('pointerdown', e => {
      const grip = e.target.closest('.ck-grip');
      if (!grip || tab !== 'world' || !editing) return;
      const idx = Number(grip.dataset.grip);
      const row = grip.closest('.ck-city');
      if (!row) return;
      e.preventDefault();
      armedIdx = -1;
      grip.setPointerCapture(e.pointerId);
      row.classList.add('dragging');
      reorder = { idx, row, startY: e.clientY, height: row.getBoundingClientRect().height || 84 };
    });
    root.addEventListener('pointermove', e => {
      if (!reorder) return;
      const dy = e.clientY - reorder.startY;
      reorder.row.style.transform = `translateY(${dy}px)`;
      const shift = Math.round(dy / reorder.height);
      const target = Math.max(0, Math.min(cities.length - 1, reorder.idx + shift));
      if (target !== reorder.idx) {
        const [moved] = cities.splice(reorder.idx, 1);
        cities.splice(target, 0, moved);
        persistCities();
        reorder.idx = target;
        reorder.startY += shift * reorder.height;
        const rows = [...root.querySelectorAll('.ck-city')];
        const list = root.querySelector('.ck-world-list');
        if (list) {
          const ref = rows[target + (shift > 0 ? 1 : 0)] || null;
          list.insertBefore(reorder.row, ref);
          [...list.children].forEach((el, k) => {
            el.dataset.cityIdx = k;
            const g = el.querySelector('.ck-grip');
            if (g) g.dataset.grip = k;
          });
        }
        reorder.row.style.transform = `translateY(${e.clientY - reorder.startY}px)`;
      }
    });
    const endReorder = () => {
      if (!reorder) return;
      reorder.row.classList.remove('dragging');
      reorder.row.style.transform = '';
      reorder = null;
      render();
    };
    root.addEventListener('pointerup', endReorder);
    root.addEventListener('pointercancel', endReorder);

    root.addEventListener('input', e => {
      if (e.target.id === 'ck-city-search' && modal?.type === 'addCity') {
        modal.query = e.target.value;
        const list = root.querySelector('.ck-modal .ck-scroll');
        if (list) {
          const q = modal.query.trim().toLowerCase();
          const matches = DIRECTORY.filter(c =>
            !q || c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
          );
          list.innerHTML = matches.map(c => `<button type="button" class="ck-city-result" data-ck="pickCity" data-arg="${esc(c.name)}">
            <b>${esc(c.name)}</b><small>${esc(c.country)}</small>
          </button>`).join('') || '<div class="ck-empty">No Results</div>';
        }
      } else if (e.target.id === 'ck-label-input' && modal?.draft) {
        modal.draft.label = e.target.value;
      }
    });

    root.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.id === 'ck-label-input' && modal?.type === 'editAlarm') {
        e.preventDefault();
        modal.draft.label = e.target.value.trim() || 'Alarm';
        modal.sub = '';
        render();
      }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-ck]');
      if (!target) {
        if (armedIdx >= 0) { armedIdx = -1; render(); }
        return;
      }
      const act = target.dataset.ck;
      const arg = target.dataset.arg;

      switch (act) {
        case 'tab':
          stopTone();
          tab = arg;
          editing = false;
          armedIdx = -1;
          modal = null;
          save('clockTab', tab);
          render();
          break;
        case 'edit':
          editing = !editing;
          armedIdx = -1;
          render();
          break;
        case 'arm': {
          const i = Number(arg);
          armedIdx = armedIdx === i ? -1 : i;
          render();
          break;
        }
        case 'addCity':
          editing = false; armedIdx = -1;
          modal = { type: 'addCity', query: '' };
          render();
          break;
        case 'pickCity': {
          const city = DIRECTORY.find(c => c.name === arg);
          if (city && !cities.some(c => c.name === city.name)) {
            cities.push({ ...city });
            persistCities();
          }
          modal = null;
          render();
          break;
        }
        case 'delCity':
          cities.splice(Number(arg), 1);
          armedIdx = -1;
          if (!cities.length) editing = false;
          persistCities();
          render();
          break;
        case 'addAlarm': {
          const now = new Date();
          editing = false; armedIdx = -1;
          modal = {
            type: 'editAlarm', index: -1, sub: '',
            draft: {
              id: 'alarm-' + Date.now(),
              hour: now.getHours(), minute: now.getMinutes(),
              on: true, repeat: [], sound: 'Marimba', snooze: true, label: 'Alarm'
            }
          };
          render();
          break;
        }
        case 'editAlarm': {
          const idx = Number(arg);
          const a = alarms[idx];
          if (!a) break;
          armedIdx = -1;
          modal = {
            type: 'editAlarm', index: idx, sub: '',
            draft: { ...a, repeat: a.repeat.slice() }
          };
          render();
          break;
        }
        case 'delAlarm':
          alarms.splice(Number(arg), 1);
          armedIdx = -1;
          if (!alarms.length) editing = false;
          persistAlarms();
          render();
          break;
        case 'toggleAlarm': {
          const a = alarms[Number(arg)];
          if (!a) break;
          a.on = !a.on;
          persistAlarms();
          render();
          break;
        }
        case 'alarmSub':
          modal.sub = arg;
          render();
          break;
        case 'alarmSubBack':
          stopTone();
          if (modal.sub === 'label') modal.draft.label = (modal.draft.label || '').trim() || 'Alarm';
          modal.sub = '';
          render();
          break;
        case 'toggleDay': {
          const d = Number(arg);
          const list = modal.draft.repeat;
          const pos = list.indexOf(d);
          if (pos >= 0) list.splice(pos, 1);
          else list.push(d);
          list.sort((a, b) => a - b);
          render();
          break;
        }
        case 'chooseAlarmSound':
          modal.draft.sound = arg;
          playTone(arg, false);
          render();
          break;
        case 'toggleSnooze':
          modal.draft.snooze = !modal.draft.snooze;
          render();
          break;
        case 'clearLabel':
          modal.draft.label = '';
          render();
          break;
        case 'saveAlarm': {
          stopTone();
          const d = modal.draft;
          d.label = (d.label || '').trim() || 'Alarm';
          d.on = true;
          if (modal.index < 0) alarms.push(d);
          else alarms[modal.index] = d;
          persistAlarms();
          modal = null;
          editing = false;
          render();
          break;
        }
        case 'closeModal':
          stopTone();
          modal = null;
          render();
          break;
        case 'swStart': {
          const now = Date.now();
          watch.started = now;
          watch.lapStart = now;
          persistWatch();
          render();
          break;
        }
        case 'swStop':
          watch.elapsed = swTotal();
          watch.lapElapsed = swLap();
          watch.started = 0;
          watch.lapStart = 0;
          persistWatch();
          render();
          break;
        case 'swLap':
          watch.laps.push(swLap());
          watch.lapElapsed = 0;
          watch.lapStart = Date.now();
          persistWatch();
          render();
          break;
        case 'swReset':
          watch = { started: 0, elapsed: 0, lapStart: 0, lapElapsed: 0, laps: [] };
          persistWatch();
          render();
          break;
        case 'timerSound':
          modal = { type: 'timerSound', sound: timerState.sound };
          render();
          break;
        case 'chooseTimerSound':
          modal.sound = arg;
          playTone(arg, false);
          render();
          break;
        case 'saveTimerSound':
          stopTone();
          timerState.sound = modal.sound;
          persistTimer();
          modal = null;
          render();
          break;
        case 'timerStart':
          timerState.duration = Math.max(60000, timerState.duration || 60000);
          timerState.end = Date.now() + timerState.duration;
          timerState.paused = 0;
          persistTimer();
          render();
          break;
        case 'timerPause':
          timerState.paused = Math.max(1000, timerState.end - Date.now());
          timerState.end = 0;
          persistTimer();
          render();
          break;
        case 'timerResume':
          timerState.end = Date.now() + timerState.paused;
          timerState.paused = 0;
          persistTimer();
          render();
          break;
        case 'timerCancel':
          timerState.end = 0;
          timerState.paused = 0;
          persistTimer();
          render();
          break;
      }
    });

    uiRefresh = render;
    const interval = setInterval(tick, 40);
    render();
    return () => {
      disposed = true;
      stopTone();
      clearInterval(interval);
      if (uiRefresh === render) uiRefresh = null;
      root.remove();
    };
  }

  window.ClassicClock = { open, syncStatusBar };
})();
