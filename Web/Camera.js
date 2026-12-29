// iOS 5.1 Camera + Shared Media Store (Roll, Albums, Scenic Canvas Renderer)
(() => {
  'use strict';

  const stored = (key, fb) => { try { return JSON.parse(localStorage.getItem('ios5.' + key)) ?? fb; } catch { return fb; } };
  const save = (key, val) => { try { localStorage.setItem('ios5.' + key, JSON.stringify(val)); } catch {} };
  const duration = ms => [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60].map(n => String(n).padStart(2, '0')).join(':');
  const SCENES = [
    { name: 'Silver Lake', place: 'Silver Lake, CA', lat: 37.84, lng: -119.12 },
    { name: 'Last Light', place: 'Sierra Ridge, CA', lat: 37.74, lng: -119.59 },
    { name: 'Moonrise', place: 'Lake Tahoe, CA', lat: 39.09, lng: -120.03 },
    { name: 'Pacific Coast', place: 'Big Sur, CA', lat: 36.27, lng: -121.81 }
  ];

  // Procedural 640x800 Retina alpine & coastal scenery (preserving the classic alpine lake look + 4th coastal scene)
  const bgCache = [];
  function landscape(index) {
    const idx = ((index % SCENES.length) + SCENES.length) % SCENES.length;
    if (bgCache[idx]) return bgCache[idx];
    const canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 800;
    const c = canvas.getContext('2d');
    c.scale(2, 2);
    let seed = 412 + idx * 29;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const palettes = [
      ['#0963b2', '#d4f4f5', '#fffbd4', '#fffaf4', '#507797', '#245463', '#0c393c', '#006b7c'],
      ['#603e89', '#ffc274', '#fff988', '#ffcfb7', '#b15e61', '#5b3955', '#321f40', '#843f66'],
      ['#030a2d', '#4a88b5', '#f6fbff', '#b5d0eb', '#31457b', '#152c57', '#061335', '#0b2858'],
      ['#155b8a', '#f7d6a8', '#fff4cc', '#fae7cf', '#7c6556', '#4a3d38', '#22362a', '#1b5f73']
    ];
    const [sky, haze, sun, snow, stone, ridge, pine, lake] = palettes[idx];
    const gradient = (y, h, a, b) => {
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, y, 320, h);
    };
    const path = (color, ...pts) => {
      c.fillStyle = color; c.beginPath();
      pts.forEach(([x, y]) => c.lineTo(x, y));
      c.closePath(); c.fill();
    };
    gradient(0, 224, sky, haze);
    if (idx === 2) {
      for (let i = 0; i < 180; i++) {
        c.globalAlpha = random() * .85;
        c.fillStyle = 'white'; c.fillRect(random() * 320, random() * 165, 1, 1);
      }
      c.globalAlpha = 1;
    }
    const sx = [245, 92, 213, 155][idx], sy = [82, 121, 81, 134][idx];
    c.fillStyle = sun; c.shadowColor = sun; c.shadowBlur = 45;
    c.beginPath(); c.arc(sx, sy, idx === 1 || idx === 3 ? 25 : 17, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
    for (let i = 0; i < 8; i++) {
      const x = random() * 320, y = 55 + random() * 100;
      for (let j = 0; j < 12; j++) {
        c.globalAlpha = .03 + random() * .08; c.fillStyle = snow; c.beginPath();
        c.ellipse(x + random() * 65 - 30, y - random() * 10, random() * 44, random() * 6, 0, 0, Math.PI * 2); c.fill();
      }
    }
    c.globalAlpha = 1;
    const horizon = 248;
    const peaks = idx === 3
      ? [[30, 154, 115], [275, 138, 130], [185, 178, 95]]
      : [[12, 147, 95], [287, 134, 127], [184, 157, 120], [114, 102, 132]];
    for (const [x, y, w] of peaks) {
      path(stone, [x - w, horizon], [x, y], [x + w, horizon]);
      path(ridge, [x, y], [x + w, horizon], [x + 20, horizon], [x + 24, y + 53], [x + 8, y + 36]);
      path(snow, [x, y], [x + w * .42, y + (horizon - y) * .42], [x + 23, y + 28], [x + 26, y + 46],
        [x + 4, y + 18], [x - 10, y + 44], [x - 12, y + 33], [x - 36, y + 57], [x - 28, y + 36],
        [x - w * .5, y + (horizon - y) * .5]);
      for (let i = 0; i < 65; i++) {
        const t = random(), dx = (random() - .5) * w * t;
        c.globalAlpha = random() * .16;
        path(random() > .5 ? snow : ridge, [x + dx, y + t * (horizon - y)],
          [x + dx + random() * 11, y + t * (horizon - y) + 14], [x + dx + random() * 22, y + t * (horizon - y) + 22]);
      }
      c.globalAlpha = 1;
    }
    gradient(174, 74, haze + '00', haze);
    const tree = (x, y, h, color) => {
      c.fillStyle = color; c.fillRect(x - .014 * h, y - h, .028 * h, h);
      for (let i = 1; i < 9; i++) {
        const w = h * (.025 + i * .019), base = y - h + i * h * .107;
        path(color, [x, base - .19 * h], [x - w, base], [x, base - .02 * h], [x + w, base]);
      }
    };
    for (let j = 0; j < 3; j++) {
      const line = x => 227 + j * 10 - 50 * Math.pow(Math.abs(x - 165) / 165, 2) + Math.sin(x / 28 + j) * 8;
      c.fillStyle = j === 2 ? pine : ridge;
      for (let x = 0; x < 320; x++) {
        const y = Math.min(247, line(x));
        c.fillRect(x, y, 1.5, horizon - y);
        if (random() < .6) tree(x, y + 4, 4 + random() * 14, c.fillStyle);
      }
    }
    c.save(); c.translate(0, horizon * 2); c.scale(1, -1); c.drawImage(canvas, 0, 0, 320, 400); c.restore();
    c.globalAlpha = .61;
    gradient(horizon, 152, haze, lake);
    for (let i = 0; i < 2400; i++) {
      c.globalAlpha = random() * .33;
      const y = random() * 152;
      c.fillStyle = random() > .55 ? snow : lake;
      c.fillRect(random() * 320, horizon + y, random() * (3 + y / 9), .6);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 18; i++) {
      const x = i % 2 ? random() * 51 : 278 + random() * 42;
      tree(x, 410, 50 + random() * 116, pine);
    }
    bgCache[idx] = canvas;
    return canvas;
  }

  function paintItem(canvas, item, msOverride = null) {
    if (!canvas || !item) return;
    const c = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);

    // Apply rotation & crop edits if any
    const rot = ((item.rot || 0) % 360 + 360) % 360;
    if (rot) {
      c.translate(w / 2, h / 2);
      c.rotate(rot * Math.PI / 180);
      c.translate(-w / 2, -h / 2);
    }
    if (item.enhanced || item.hdr) {
      c.filter = 'brightness(1.12) contrast(0.95) saturate(1.16)';
    }

    if (item.dataUrl) {
      const img = paintItem._imgs.get(item.dataUrl);
      if (img && img.complete && img.naturalWidth) {
        const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
        c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        const ni = new Image();
        ni.onload = () => paintItem(canvas, item, msOverride);
        ni.src = item.dataUrl;
        paintItem._imgs.set(item.dataUrl, ni);
      }
      c.restore();
      return;
    }

    const scene = ((item.scene || 0) % SCENES.length + SCENES.length) % SCENES.length;
    const ms = msOverride != null ? msOverride : (item.t || 0);
    const crop = item.crop || { x: 0, y: 0, w: 1, h: 1 };
    const sx = crop.x * 640, sy = crop.y * 800, sw = crop.w * 640, sh = crop.h * 800;
    c.drawImage(landscape(scene), sx, sy, sw, sh, 0, 0, w, h);

    // Animated water shimmer & soaring birds
    const sxScale = w / (320 * crop.w), syScale = h / (400 * crop.h);
    c.save();
    c.scale(sxScale, syScale);
    c.translate(-crop.x * 320, -crop.y * 400);
    const sunX = [245, 92, 213, 155][scene];
    for (let i = 0; i < 28; i++) {
      const x = sunX + Math.sin(i * 4.71 + ms / 1320) * i * .84;
      c.fillStyle = 'rgba(255,253,226,' + (.34 + .23 * Math.sin(i * 3 + ms / 360)) + ')';
      c.fillRect(x, 249 + i * 5, 6 + i / 3, 1);
    }
    c.strokeStyle = '#15263a'; c.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const x = (ms / 65 + 61 + i * 17) % 360 - 20, y = 76 + Math.sin(ms / 1200 + i) * 10 + i * 7;
      const wing = 2 + Math.sin(ms / 150 + i) * 3;
      c.beginPath(); c.moveTo(x - 6, y - wing); c.quadraticCurveTo(x - 2, y - wing, x, y);
      c.quadraticCurveTo(x + 2, y - wing, x + 6, y - wing); c.stroke();
    }
    c.restore();
    c.restore();
  }
  paintItem._imgs = new Map();

  function itemToDataUrl(item) {
    const cv = document.createElement('canvas');
    cv.width = 640; cv.height = 800;
    paintItem(cv, item);
    return cv.toDataURL('image/jpeg', 0.88);
  }

  const defaultRoll = [
    { id: 'p1', scene: 0, t: 1000, date: 'Oct 14, 2011' },
    { id: 'p2', scene: 1, t: 2600, date: 'Oct 15, 2011', hdr: true },
    { id: 'p3', scene: 2, t: 5000, date: 'Oct 16, 2011' },
    { id: 'p4', scene: 3, t: 1800, date: 'Oct 18, 2011' },
    { id: 'v1', scene: 0, t: 700, ms: 8000, date: 'Oct 19, 2011', title: 'Silver Lake Morning' }
  ];
  const roll = stored('roll', defaultRoll).map((it, i) => ({
    id: it.id || ('m' + i + '-' + (it.t || 0)),
    date: it.date || 'Today',
    ...it
  }));
  const albums = stored('photoAlbums', [
    { id: 'favorites', name: 'Favorites', ids: ['p1', 'p2'] }
  ]);
  let pendingPhoto = null;

  const store = {
    SCENES,
    roll,
    albums,
    duration,
    paintItem,
    itemToDataUrl,
    saveRoll: () => save('roll', roll),
    saveAlbums: () => save('photoAlbums', albums),
    pushItem(item) {
      const entry = { id: 'm-' + Date.now() + '-' + Math.floor(Math.random() * 999), date: 'Today', ...item };
      roll.push(entry);
      save('roll', roll);
      return entry;
    },
    setPending: item => { pendingPhoto = item; },
    takePending: () => { const p = pendingPhoto; pendingPhoto = null; return p; }
  };
  window.ClassicMediaStore = store;

  // SVG icons
  const CAM_SVG = '<svg viewBox="0 0 32 32" fill="currentColor"><path fill-rule="evenodd" d="M1 10Q1 7 4 7H8L11 4H21L24 7H28Q31 7 31 10V25Q31 28 28 28H4Q1 28 1 25ZM16 9A7.5 7.5 0 1 0 16 24A7.5 7.5 0 1 0 16 9ZM16 12A4.5 4.5 0 1 0 16 21A4.5 4.5 0 1 0 16 12Z"/></svg>';
  const VID_SVG = '<svg viewBox="0 0 32 32" fill="currentColor"><path d="M1 10Q1 7 4 7H18Q21 7 21 10V22Q21 25 18 25H4Q1 25 1 22ZM23 13L31 6V26L23 19Z"/></svg>';
  const BOLT_SVG = '<svg width="13" height="17" viewBox="0 0 14 19" fill="currentColor"><path d="M11.4 0L.1 10.6H6L2.8 19L14 7.8H8Z"/></svg>';
  const FLIP_SVG = '<svg width="42" height="21" viewBox="0 0 45 23" fill="currentColor"><path fill-rule="evenodd" d="M13 4Q13 2 15 2H18L20 0H25L27 2H30Q32 2 32 4V12Q32 14 30 14H15Q13 14 13 12ZM22.5 3A4.5 4.5 0 1 0 22.5 12A4.5 4.5 0 1 0 22.5 3ZM22.5 5A2.5 2.5 0 1 0 22.5 10A2.5 2.5 0 1 0 22.5 5Z"/><path d="M11 8C-3 10-4 18 11 20V23L18 18 11 13V16C0 15 1 12 11 10ZM28 17C45 16 44 12 39 11V14L33 10 39 5V8C50 13 45 20 28 20Z"/></svg>';

  const playFx = name => window.webkit?.messageHandlers?.sound?.postMessage({ action: 'play', kind: 'fx', name, volume: 0.7 }).catch?.(() => {});

  function open(container) {
    const root = document.createElement('div');
    root.className = 'cm-app me-camera';
    container.replaceChildren(root);

    let scene = 0, video = false, start = performance.now(), recording = 0;
    let grid = stored('grid', false), hdr = stored('hdr', false), flash = stored('flash', 'Off');
    let menu = ''; // '' | 'flash' | 'options'
    let zoom = 1, zoomTimer = null, aeLocked = false, holdTimer = null, swipeX = null;

    root.innerHTML = `<div class="cm-view">
        <canvas class="cm-canvas" width="640" height="800"></canvas>
        <div class="cm-iris"></div>
        <div class="cm-flash-veil"></div>
        <div class="cm-grid" hidden></div>
        <div class="cm-focus"></div>
        <div class="cm-top">
          <button type="button" data-cm="flash" aria-label="Flash">${BOLT_SVG}<span></span></button>
          <button type="button" data-cm="options" aria-label="Options">Options</button>
          <button type="button" data-cm="flip" aria-label="Switch camera">${FLIP_SVG}</button>
        </div>
        <div class="cm-flash-bar" hidden>${BOLT_SVG}${['Auto', 'On', 'Off'].map(m =>
          `<button type="button" data-cm="setFlash" data-arg="${m}">${m}</button>`
        ).join('')}</div>
        <div class="cm-opt-pop" hidden>
          <button type="button" class="cm-opt-row" data-cm="toggleGrid"><span>Grid</span><span class="cm-opt-sw" id="cm-sw-grid">OFF</span></button>
          <button type="button" class="cm-opt-row" data-cm="toggleHdr"><span>HDR</span><span class="cm-opt-sw" id="cm-sw-hdr">OFF</span></button>
        </div>
        <div class="cm-rec-pill" hidden><i></i><span>00:00</span></div>
        <div class="cm-badge-pill" hidden>AE/AF Lock</div>
        <span class="cm-scene-tag"></span>
        <span class="cm-hdr-tag" hidden>HDR On</span>
        <div class="cm-zoom hidden">
          <span>−</span>
          <input type="range" id="cm-zoom-in" min="100" max="500" value="100" aria-label="Zoom">
          <span>+</span>
        </div>
      </div>
      <div class="cm-bar">
        <button type="button" class="cm-thumb" data-media="latest" data-cm="latest" aria-label="Photos"><canvas width="92" height="115"></canvas></button>
        <button type="button" class="cm-shutter" data-media="shutter" data-cm="shutter" aria-label="Shutter">${CAM_SVG}</button>
        <button type="button" class="cm-mode" data-cm="mode" aria-label="Switch Photo or Video">${CAM_SVG}${VID_SVG}<i></i></button>
      </div>`;

    const $ = q => root.querySelector(q);
    const viewCanvas = $('.cm-canvas');
    const thumbCanvas = $('.cm-thumb canvas');

    function syncUI() {
      $('.cm-top').hidden = menu === 'flash';
      $('.cm-top').classList.toggle('expanded', menu === 'options');
      $('.cm-flash-bar').hidden = menu !== 'flash';
      $('.cm-opt-pop').hidden = menu !== 'options';
      $('[data-cm=flash] span').textContent = flash;
      root.querySelectorAll('[data-cm=setFlash]').forEach(b => b.classList.toggle('on', b.dataset.arg === flash));
      const optBtn = $('[data-cm=options]');
      optBtn.hidden = video;
      optBtn.textContent = menu === 'options' ? 'Done' : 'Options';
      $('.cm-grid').hidden = !grid;
      $('.cm-hdr-tag').hidden = video || !hdr;
      viewCanvas.classList.toggle('hdr', hdr && !video);
      $('#cm-sw-grid').classList.toggle('on', grid);
      $('#cm-sw-grid').textContent = grid ? 'ON' : 'OFF';
      $('#cm-sw-hdr').classList.toggle('on', hdr);
      $('#cm-sw-hdr').textContent = hdr ? 'ON' : 'OFF';
      $('.cm-badge-pill').hidden = !aeLocked;
      $('.cm-scene-tag').textContent = SCENES[scene].name + (zoom > 1.04 ? ` · ${zoom.toFixed(1)}×` : '');
      viewCanvas.style.transform = zoom > 1 ? `scale(${zoom.toFixed(2)})` : '';
    }

    function refreshThumb() {
      const latest = roll.at(-1);
      if (latest) paintItem(thumbCanvas, latest);
    }

    function updateFrame() {
      paintItem(viewCanvas, { scene, t: performance.now() - start, hdr: hdr && !video });
      if (recording) $('.cm-rec-pill span').textContent = duration(performance.now() - recording);
    }

    function triggerIris() {
      const iris = $('.cm-iris');
      iris.classList.remove('snap');
      iris.offsetWidth;
      iris.classList.add('snap');
    }

    function showZoomBar() {
      const z = $('.cm-zoom');
      z.classList.remove('hidden');
      clearTimeout(zoomTimer);
      zoomTimer = setTimeout(() => z.classList.add('hidden'), 2600);
    }

    function pulseFocus(clientX, clientY, lock = false) {
      const box = viewCanvas.getBoundingClientRect();
      const focus = $('.cm-focus');
      focus.style.left = Math.max(10, Math.min(90, (clientX - box.left) / box.width * 100)) + '%';
      focus.style.top = Math.max(12, Math.min(88, (clientY - box.top) / box.height * 100)) + '%';
      aeLocked = lock;
      syncUI();
      focus.animate(
        lock
          ? [{ opacity: 1, scale: 1.45 }, { opacity: 1, scale: 1, offset: .2 }, { opacity: .4, scale: 1, offset: .4 }, { opacity: 1, scale: 1, offset: .6 }, { opacity: 0, scale: 1 }]
          : [{ opacity: 1, scale: 1.45 }, { opacity: 1, scale: 1, offset: .3 }, { opacity: 0, scale: 1 }],
        1250
      );
    }

    root.addEventListener('input', e => {
      if (e.target.id === 'cm-zoom-in') {
        zoom = Number(e.target.value) / 100;
        e.target.style.setProperty('--pct', ((zoom - 1) / 4 * 100).toFixed(1) + '%');
        syncUI();
        showZoomBar();
      }
    });

    root.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) < 2) return;
      e.preventDefault();
      zoom = Math.max(1, Math.min(5, zoom - e.deltaY * 0.005));
      const inp = $('#cm-zoom-in');
      inp.value = Math.round(zoom * 100);
      inp.style.setProperty('--pct', ((zoom - 1) / 4 * 100).toFixed(1) + '%');
      syncUI();
      showZoomBar();
    }, { passive: false });

    root.addEventListener('pointerdown', e => {
      if (e.target !== viewCanvas) return;
      swipeX = e.clientX;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        swipeX = null;
        pulseFocus(e.clientX, e.clientY, true);
      }, 650);
    });
    root.addEventListener('pointerup', e => {
      clearTimeout(holdTimer);
      if (swipeX != null && e.clientX - swipeX > 85) {
        // Classic iOS 5.1 swipe right to Camera Roll!
        swipeX = null;
        store.setPending(roll.at(-1));
        window.PhoneUI?.launch('photos');
        return;
      }
      swipeX = null;
    });
    root.addEventListener('pointercancel', () => { clearTimeout(holdTimer); swipeX = null; });

    root.addEventListener('click', e => {
      if (e.target === viewCanvas) {
        if (menu) { menu = ''; syncUI(); return; }
        pulseFocus(e.clientX, e.clientY, false);
        showZoomBar();
        return;
      }
      const btn = e.target.closest('[data-cm]');
      if (!btn) return;
      const act = btn.dataset.cm;
      const arg = btn.dataset.arg;
      if (recording && act !== 'shutter') return;

      switch (act) {
        case 'flash': menu = 'flash'; syncUI(); break;
        case 'setFlash':
          flash = arg; save('flash', flash);
          if (flash !== 'Off') { hdr = false; save('hdr', false); }
          menu = ''; syncUI(); break;
        case 'options': menu = menu === 'options' ? '' : 'options'; syncUI(); break;
        case 'toggleGrid': grid = !grid; save('grid', grid); syncUI(); break;
        case 'toggleHdr':
          hdr = !hdr; save('hdr', hdr);
          if (hdr) { flash = 'Off'; save('flash', flash); }
          syncUI(); break;
        case 'flip':
          menu = ''; aeLocked = false;
          viewCanvas.classList.add('flipping');
          setTimeout(() => {
            scene = (scene + 1) % SCENES.length;
            updateFrame();
            syncUI();
            viewCanvas.classList.remove('flipping');
          }, 150);
          break;
        case 'latest':
          store.setPending(roll.at(-1));
          window.PhoneUI?.launch('photos');
          break;
        case 'mode':
          video = !video;
          menu = '';
          btn.classList.toggle('video', video);
          $('.cm-shutter').innerHTML = video ? '<i></i>' : CAM_SVG;
          syncUI();
          break;
        case 'shutter':
          if (video && !recording) {
            recording = performance.now();
            $('.cm-rec-pill').hidden = false;
            $('.cm-shutter').classList.add('recording');
            playFx('beginRecord');
            updateFrame();
            return;
          }
          if (video) {
            const ms = Math.max(1000, performance.now() - recording);
            store.pushItem({ scene, t: recording - start, ms, title: SCENES[scene].name + ' Clip' });
            recording = 0;
            $('.cm-rec-pill').hidden = true;
            $('.cm-shutter').classList.remove('recording');
            playFx('endRecord');
            refreshThumb();
          } else {
            triggerIris();
            playFx('shutter');
            const lit = flash === 'On' || (flash === 'Auto' && scene === 2);
            if (lit) $('.cm-flash-veil').animate([{ opacity: .92 }, { opacity: 0 }], 260);
            const crop = zoom > 1.02
              ? { x: (1 - 1 / zoom) / 2, y: (1 - 1 / zoom) / 2, w: 1 / zoom, h: 1 / zoom }
              : undefined;
            store.pushItem({ scene, t: performance.now() - start, hdr, crop });
            refreshThumb();
          }
          break;
      }
    });

    syncUI();
    refreshThumb();
    updateFrame();
    triggerIris();
    const timer = setInterval(updateFrame, 1000 / 18);

    return () => {
      clearInterval(timer);
      clearTimeout(zoomTimer);
      clearTimeout(holdTimer);
      root.remove();
    };
  }

  window.ClassicCamera = { open };
})();
