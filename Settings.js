// iOS 5.1 Settings: 1:1 recreation matching Apple's iPhone User Guide (Ch. 32)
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

  const RINGTONES = ['Marimba', 'Alarm', 'Ascending', 'Bell Tower', 'Blues', 'Boing', 'Digital', 'Doorbell', 'Harp', 'Old Phone', 'Piano Riff', 'Sonar', 'Strum', 'Xylophone'];
  const TEXT_TONES = ['Tri-Tone', 'Chime', 'Glass', 'Horn', 'Bell', 'Electronic', 'Anticipate', 'Bloom', 'Calypso', 'Ding', 'Fanfare', 'Swoosh'];
  const CARRIERS = ['AT&T', 'Verizon', 'T-Mobile', 'Vodafone'];
  const AUTOLOCKS = ['1 Minute', '2 Minutes', '3 Minutes', '4 Minutes', '5 Minutes', 'Never'];

  const SVG = {
    wifi: '<svg viewBox="0 0 20 14" fill="currentColor"><path d="M0 4Q10-3 20 4L18 6.5Q10 1 2 6.5ZM3.2 8Q10 3 16.8 8L14.7 10.4Q10 7 5.3 10.4ZM6.7 12Q10 9.1 13.3 12L10 15Z"/></svg>',
    bell: '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="10" r="3"/></svg>',
    loc: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2 10L18 3l-7 15-1.5-6.5z"/></svg>',
    carrier: '<svg viewBox="0 0 20 16" fill="currentColor"><rect x="1" y="11" width="3" height="4" rx=".5"/><rect x="5.5" y="8" width="3" height="7" rx=".5"/><rect x="10" y="5" width="3" height="10" rx=".5"/><rect x="14.5" y="2" width="3" height="13" rx=".5"/></svg>',
    sound: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M3 7h4l5-4v14l-5-4H3zm11 0a5 5 0 0 1 0 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    sun: '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="4"/><path d="M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M15.7 4.3l-1.8 1.8M6.1 13.9l-1.8 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
  };

  function playSample(kind, name) {
    const s = window.PhoneUI?.settings;
    if (s && (s.muted || !s.volume)) return;
    const vol = (s?.volume ?? 10) / 16;
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'play', kind, name, volume: vol })?.catch?.(() => {});
  }
  function stopSample() {
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'stop' })?.catch?.(() => {});
  }

  // Persistent extra preferences (carrier, tones, widgets, auto-lock, keyboard, etc.)
  const prefs = Object.assign({
    carrier: 'AT&T',
    autoCarrier: true,
    weatherWidget: true,
    stockWidget: true,
    locationEnabled: true,
    autoBrightness: true,
    bluetooth: false,
    autoLock: '1 Minute',
    ringtone: 'Marimba',
    textTone: 'Tri-Tone',
    sentMailSound: 'Swoosh',
    autoCap: true,
    autoCorrect: true,
    checkSpelling: true,
    searchEngine: 'Google',
    privateBrowsing: false,
    imessage: true,
    readReceipts: true
  }, read('settingsExtra', {}));

  function applyExtra() {
    save('settingsExtra', prefs);
    const ui = window.PhoneUI;
    if (ui && !ui.settings.airplane) {
      const c = document.getElementById('carrier');
      if (c) c.textContent = prefs.carrier;
    }
    const forecast = document.getElementById('forecast');
    if (forecast) forecast.hidden = !prefs.weatherWidget;
    const ticker = document.getElementById('ticker');
    if (ticker) ticker.hidden = !prefs.stockWidget;
  }
  setTimeout(applyExtra, 0);

  function open(container) {
    const ui = window.PhoneUI;
    const s = ui.settings;
    const root = document.createElement('div');
    root.className = 'st-app';
    container.replaceChildren(root);

    let stack = ['root']; // navigation stack of page ids
    let navAnim = '';
    let previewWall = -1;
    let wallSheet = false;

    const ico = (cls, inner = '') => `<span class="st-ico ${cls}">${inner}</span>`;
    const imgIco = id => `<span class="st-ico img" style="background-image:url(Icons/${id}.svg)"></span>`;
    const sw = (checked, action) => `<button type="button" class="st-switch" role="switch" aria-checked="${!!checked}" data-action="${action}"><span class="on">ON</span><span class="off">OFF</span><i></i></button>`;
    const navRow = (label, page, val = '', iconHtml = '') =>
      `<button type="button" class="st-row" data-action="push:${page}">${iconHtml}${esc(label)}${val !== '' ? `<span class="st-val">${esc(val)}</span>` : ''}<i class="st-chev"></i></button>`;
    const toggleRow = (label, checked, action, iconHtml = '') =>
      `<div class="st-row">${iconHtml}${esc(label)}${sw(checked, action)}</div>`;
    const kvRow = (label, val) =>
      `<div class="st-row">${esc(label)}<span class="st-val">${esc(val)}</span></div>`;
    const checkRow = (label, checked, action) =>
      `<button type="button" class="st-row" data-action="${action}">${esc(label)}${checked ? '<i class="st-check"></i>' : ''}</button>`;
    const group = rows => `<div class="st-group">${rows.join('')}</div>`;

    const TITLES = {
      root: 'Settings', wifi: 'Wi-Fi', notifications: 'Notifications', location: 'Location Services',
      carrier: 'Carrier', sounds: 'Sounds', ringtone: 'Ringtone', textTone: 'Text Tone',
      brightness: 'Brightness', wallpaper: 'Wallpaper', general: 'General', about: 'About',
      update: 'Software Update', usage: 'Usage', datetime: 'Date & Time', autolock: 'Auto-Lock',
      keyboard: 'Keyboard', reset: 'Reset', notes: 'Notes', safari: 'Safari', messages: 'Messages',
      music: 'Music', musicEq: 'EQ'
    };
    const MUSIC_EQS = ['Off', 'Acoustic', 'Bass Booster', 'Classical', 'Electronic', 'Jazz', 'Pop', 'Rock', 'Treble Booster'];

    function pageBody(page) {
      switch (page) {
        case 'root':
          return group([
            toggleRow('Airplane Mode', s.airplane, 'toggle:airplane', ico('orange', '✈︎')),
            navRow('Wi-Fi', 'wifi', s.wifi ? 'Simulator' : 'Off', ico('blue', SVG.wifi)),
            navRow('Notifications', 'notifications', '', ico('red', SVG.bell)),
            navRow('Location Services', 'location', prefs.locationEnabled ? 'On' : 'Off', ico('purple', SVG.loc)),
            navRow('Carrier', 'carrier', s.airplane ? 'Off' : prefs.carrier, ico('blue', SVG.carrier))
          ]) + group([
            navRow('Sounds', 'sounds', '', ico('red', SVG.sound)),
            navRow('Brightness', 'brightness', '', ico('steel', SVG.sun)),
            navRow('Wallpaper', 'wallpaper', '', ico('wall'))
          ]) + group([
            navRow('General', 'general', '', imgIco('settings'))
          ]) + group([
            navRow('Safari', 'safari', '', imgIco('safari')),
            navRow('Messages', 'messages', '', imgIco('messages')),
            navRow('Music', 'music', '', imgIco('music')),
            navRow('Notes', 'notes', '', imgIco('notes'))
          ]);

        case 'wifi':
          return group([toggleRow('Wi-Fi', s.wifi, 'toggle:wifi')]) +
            (s.wifi ? `<h4 class="st-h4">Choose a Network…</h4>` + group([
              `<div class="st-row"><span style="color:#2f5b9e;margin-right:8px">✓</span>Simulator<span class="st-val">Connected</span></div>`
            ]) : '') +
            '<p class="st-foot">Network settings apply only to this simulated iPhone.</p>';

        case 'notifications':
          return '<h4 class="st-h4">In Notification Center</h4>' + group([
            toggleRow('Weather Widget', prefs.weatherWidget, 'pref:weatherWidget', imgIco('weather')),
            toggleRow('Stock Widget', prefs.stockWidget, 'pref:stockWidget', imgIco('stocks'))
          ]) + '<p class="st-foot">Swipe down from the top of the screen to view Notification Center.</p>';

        case 'location':
          return group([toggleRow('Location Services', prefs.locationEnabled, 'pref:locationEnabled')]) +
            '<h4 class="st-h4">Apps</h4>' + group([
              kvRow('Camera', prefs.locationEnabled ? 'On' : 'Off'),
              kvRow('Compass', prefs.locationEnabled ? 'On' : 'Off'),
              kvRow('Maps', prefs.locationEnabled ? 'On' : 'Off'),
              kvRow('Weather', prefs.locationEnabled ? 'On' : 'Off')
            ]);

        case 'carrier':
          return group([toggleRow('Automatic', prefs.autoCarrier, 'pref:autoCarrier')]) +
            '<h4 class="st-h4">Carrier</h4>' + group(CARRIERS.map(c =>
              checkRow(c, prefs.carrier === c, 'setCarrier:' + c)
            ));

        case 'sounds':
          return group([toggleRow('Silent Mode', s.muted, 'toggle:muted')]) +
            '<h4 class="st-h4">Ringer and Alerts</h4>' + group([
              `<div class="st-row st-slider-row"><span class="st-sun-sm">🔈</span><input type="range" id="st-vol" min="0" max="16" value="${s.volume}" aria-label="Volume"><span class="st-sun-lg">🔊</span></div>`
            ]) +
            '<h4 class="st-h4">Sounds</h4>' + group([
              navRow('Ringtone', 'ringtone', prefs.ringtone),
              navRow('Text Tone', 'textTone', prefs.textTone),
              kvRow('Sent Mail', prefs.sentMailSound)
            ]);

        case 'ringtone':
          return '<h4 class="st-h4">Classic</h4>' + group(RINGTONES.map(t =>
            checkRow(t, prefs.ringtone === t, 'setRingtone:' + t)
          ));

        case 'textTone':
          return '<h4 class="st-h4">Alert Tones</h4>' + group(TEXT_TONES.map(t =>
            checkRow(t, prefs.textTone === t, 'setTextTone:' + t)
          ));

        case 'brightness':
          return group([
            `<div class="st-row st-slider-row"><span class="st-sun-sm">☀︎</span><input type="range" id="st-bright" min="35" max="100" value="${Math.round(s.brightness * 100)}" aria-label="Brightness"><span class="st-sun-lg">☀︎</span></div>`,
            toggleRow('Auto-Brightness', prefs.autoBrightness, 'pref:autoBrightness')
          ]);

        case 'wallpaper': {
          const wp = window.Wallpapers;
          const lockBg = wp.thumb(s.lockWallpaper ?? s.wallpaper);
          const homeBg = wp.thumb(s.wallpaper);
          return `<div class="st-group"><div class="st-wall-preview">
              <div class="st-mini-phone" style="background-image:${lockBg}"><span>Lock Screen</span></div>
              <div class="st-mini-phone" style="background-image:${homeBg}"><span>Home Screen</span></div>
            </div></div>
            <h4 class="st-h4">Wallpaper (${wp.count})</h4>
            <div class="st-group"><div class="st-wall-grid">${wp.names.map((name, i) =>
              `<button type="button" class="st-wall-tile ${i === s.wallpaper ? 'selected' : ''}" data-action="previewWall:${i}" aria-label="${esc(name)}" title="${esc(name)}" style="background-image:${wp.thumb(i)}"></button>`
            ).join('')}</div></div>`;
        }

        case 'general':
          return group([
            navRow('About', 'about'),
            navRow('Software Update', 'update'),
            navRow('Usage', 'usage')
          ]) + group([
            toggleRow('Bluetooth', prefs.bluetooth, 'pref:bluetooth'),
            navRow('Auto-Lock', 'autolock', prefs.autoLock),
            navRow('Date & Time', 'datetime'),
            navRow('Keyboard', 'keyboard')
          ]) + group([
            navRow('Reset', 'reset')
          ]);

        case 'about':
          return group([
            kvRow('Name', 'iPhone 4'),
            kvRow('Network', s.airplane ? 'Unavailable' : prefs.carrier),
            kvRow('Applications', '25'),
            kvRow('Capacity', '16 GB'),
            kvRow('Available', '13.4 GB'),
            kvRow('Version', '5.1.1 (9B206)'),
            kvRow('Carrier', prefs.carrier + ' 12.0'),
            kvRow('Model', 'MC603LL'),
            kvRow('Modem Firmware', '04.12.01')
          ]) + '<p class="st-foot">Simulated iPhone 4 (iPhone3,1) device details.</p>';

        case 'update':
          return '<div class="st-update-card"><b>iOS 5.1.1</b>Your software is up to date.</div>';

        case 'usage':
          return '<h4 class="st-h4">Storage</h4>' + group([
            kvRow('Available', '13.4 GB'),
            kvRow('Used', '2.6 GB')
          ]) + '<h4 class="st-h4">Battery Usage</h4>' + group([
            toggleRow('Battery Percentage', s.percent, 'toggle:percent')
          ]);

        case 'datetime':
          return group([
            toggleRow('24-Hour Time', s.clock24, 'toggle:clock24'),
            kvRow('Set Automatically', 'On'),
            kvRow('Time Zone', Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local')
          ]);

        case 'autolock':
          return group(AUTOLOCKS.map(v => checkRow(v, prefs.autoLock === v, 'setAutoLock:' + v)));

        case 'keyboard':
          return group([
            toggleRow('Auto-Capitalization', prefs.autoCap, 'pref:autoCap'),
            toggleRow('Auto-Correction', prefs.autoCorrect, 'pref:autoCorrect'),
            toggleRow('Check Spelling', prefs.checkSpelling, 'pref:checkSpelling')
          ]);

        case 'reset':
          return group([
            '<button type="button" class="st-row st-danger" data-action="resetLayout">Reset Home Screen Layout</button>'
          ]) + '<p class="st-foot">Restores the built-in Home Screen icon order.</p>';

        case 'notes': {
          const chosen = window.ClassicNotes?.getFontName?.() || 'Marker Felt';
          return '<h4 class="st-h4">Font</h4>' + group((window.ClassicNotes?.fonts || ['Marker Felt', 'Noteworthy', 'Helvetica']).map(f =>
            checkRow(f, f === chosen, 'font:' + f)
          ));
        }

        case 'safari':
          return group([
            kvRow('Search Engine', prefs.searchEngine),
            toggleRow('Private Browsing', prefs.privateBrowsing, 'pref:privateBrowsing')
          ]);

        case 'messages':
          return group([
            toggleRow('iMessage', prefs.imessage, 'pref:imessage'),
            toggleRow('Send Read Receipts', prefs.readReceipts, 'pref:readReceipts')
          ]);

        case 'music': {
          const ms = window.ClassicMusic?.getSettings?.() || {};
          return group([
            toggleRow('Shake to Shuffle', ms.shakeToShuffle, 'musicToggle:shakeToShuffle'),
            toggleRow('Sound Check', ms.soundCheck, 'musicToggle:soundCheck'),
            navRow('EQ', 'musicEq', ms.eq || 'Off'),
            `<div class="st-row st-slider-row"><span style="font-size:13px;margin-right:8px">Volume Limit</span><input type="range" id="st-mvol" min="20" max="100" value="${ms.volumeLimit || 100}" aria-label="Volume Limit"></div>`,
            toggleRow('Lyrics & Podcast Info', ms.lyricsInfo, 'musicToggle:lyricsInfo')
          ]) + group([
            toggleRow('iTunes Match', ms.itunesMatch, 'musicToggle:itunesMatch')
          ]) + '<p class="st-foot">Controls playback, lyrics overlay, and volume ceiling in the Music app.</p>';
        }

        case 'musicEq': {
          const curEq = window.ClassicMusic?.getSettings?.().eq || 'Off';
          return group(MUSIC_EQS.map(eq => checkRow(eq, eq === curEq, 'musicEq:' + eq)));
        }
      }
      return '';
    }

    function render() {
      const page = stack[stack.length - 1];
      const prev = stack.length > 1 ? stack[stack.length - 2] : '';
      const fullPreview = previewWall >= 0 ? `<div class="st-wall-full ios5-modal-up" style="background-image:${window.Wallpapers.get(previewWall)}">
          <div class="st-wall-bar">${esc(window.Wallpapers.names[previewWall])}</div>
          <div class="st-wall-foot">
            <button type="button" data-action="closePreview">Cancel</button>
            <button type="button" class="set" data-action="askSetWall">Set</button>
          </div>
          ${wallSheet ? `<div class="st-sheet-bg ios5-backdrop-in" data-action="closeWallSheet"><div class="st-sheet ios5-modal-up">
            <button type="button" data-action="setWall:lock">Set Lock Screen</button>
            <button type="button" data-action="setWall:home">Set Home Screen</button>
            <button type="button" data-action="setWall:both">Set Both</button>
            <button type="button" class="cancel" data-action="closeWallSheet">Cancel</button>
          </div></div>` : ''}
        </div>` : '';
      root.innerHTML = `<div class="st-nav">
          <div>${prev ? `<button type="button" class="st-back" data-action="back">${esc(TITLES[prev])}</button>` : ''}</div>
          <strong>${esc(TITLES[page] || 'Settings')}</strong>
          <div></div>
        </div>
        <div class="st-scroll ${navAnim}">${pageBody(page)}</div>${fullPreview}`;
      navAnim = '';
    }

    root.addEventListener('input', e => {
      if (e.target.id === 'st-bright') ui.configure({ brightness: Number(e.target.value) / 100 });
      else if (e.target.id === 'st-vol') ui.configure({ volume: Number(e.target.value), muted: false });
      else if (e.target.id === 'st-mvol') window.ClassicMusic?.setSettings?.({ volumeLimit: Number(e.target.value) });
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-action]');
      if (!target) return;
      const act = target.dataset.action;

      if (act === 'back') {
        stopSample();
        if (stack.length > 1) { stack.pop(); navAnim = 'ios5-pop'; }
      } else if (act.startsWith('push:')) {
        stack.push(act.slice(5));
        navAnim = 'ios5-push';
      } else if (act.startsWith('toggle:')) {
        const field = act.slice(7);
        const update = { [field]: !s[field] };
        if (field === 'airplane') update.wifi = s.airplane;
        ui.configure(update);
        if (field === 'airplane' && !update.airplane) applyExtra();
      } else if (act.startsWith('pref:')) {
        const key = act.slice(5);
        prefs[key] = !prefs[key];
        applyExtra();
      } else if (act.startsWith('setCarrier:')) {
        prefs.carrier = act.slice(11);
        prefs.autoCarrier = false;
        applyExtra();
      } else if (act.startsWith('setRingtone:')) {
        prefs.ringtone = act.slice(12);
        save('settingsExtra', prefs);
        playSample('ringtone', prefs.ringtone);
      } else if (act.startsWith('setTextTone:')) {
        prefs.textTone = act.slice(12);
        save('settingsExtra', prefs);
        playSample('alert', prefs.textTone);
      } else if (act.startsWith('setAutoLock:')) {
        prefs.autoLock = act.slice(12);
        save('settingsExtra', prefs);
      } else if (act.startsWith('previewWall:')) {
        previewWall = Number(act.slice(12));
        wallSheet = false;
      } else if (act === 'closePreview') {
        previewWall = -1; wallSheet = false;
      } else if (act === 'askSetWall') {
        wallSheet = true;
      } else if (act === 'closeWallSheet') {
        wallSheet = false;
      } else if (act.startsWith('setWall:')) {
        const targetMode = act.slice(8);
        if (targetMode === 'lock') ui.configure({ lockWallpaper: previewWall });
        else if (targetMode === 'home') ui.configure({ wallpaper: previewWall });
        else ui.configure({ wallpaper: previewWall, lockWallpaper: previewWall });
        previewWall = -1; wallSheet = false;
      } else if (act.startsWith('wall:')) {
        ui.configure({ wallpaper: Number(act.slice(5)) });
      } else if (act.startsWith('font:')) {
        window.ClassicNotes?.setFontName?.(act.slice(5));
      } else if (act.startsWith('musicToggle:')) {
        const key = act.slice(12);
        const ms = window.ClassicMusic?.getSettings?.() || {};
        window.ClassicMusic?.setSettings?.({ [key]: !ms[key] });
      } else if (act.startsWith('musicEq:')) {
        window.ClassicMusic?.setSettings?.({ eq: act.slice(8) });
      } else if (act === 'resetLayout') {
        ui.resetLayout();
        stack = ['root'];
      }
      render();
    });

    render();
    return () => { stopSample(); root.remove(); };
  }

  window.ClassicSettings = { open, applyExtra };
})();
