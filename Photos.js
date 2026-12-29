// iOS 5.1 Photos: 1:1 recreation matching Apple's iPhone User Guide (Ch. 12, pp. 89-94)
(() => {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const SVG = {
    albums: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="7" width="16" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2"/><circle cx="9.5" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M5 19l4.5-4.5 3.5 3 2.5-2.5L19 19"/></svg>',
    stream: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 20h12a4.5 4.5 0 0 0 .8-8.9A6 6 0 0 0 9.4 9.5 4.2 4.2 0 0 0 8 20z"/></svg>',
    places: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 24s7-6.8 7-12.2A7 7 0 1 0 7 11.8C7 17.2 14 24 14 24z"/><circle cx="14" cy="11.5" r="2.5"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 10h4v2H6v8h12v-8h-2v-2h4v12H4zm7-6l4.5 4.5-1.4 1.4L12 7.8V16h-2V7.8L7.9 9.9 6.5 8.5z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4v16l14-8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 5l-8 7 8 7z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 5l8 7-8 7z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4h3V2h4v2h3v2h2v2H5V6h2zm-1 6h12l-1.2 12H7.2zm4 2v8h1.8v-8zm3.6 0v8h1.8v-8z"/></svg>',
    rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7M4 4v5h5"/></svg>',
    wand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20L15 9M14 5l1-3 1 3 3 1-3 1-1 3-1-3-3-1zM19 13l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></svg>',
    redeye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>',
    crop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2v14a2 2 0 0 0 2 2h14M18 22V8a2 2 0 0 0-2-2H2"/></svg>',
    film: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M2 6h14v12H2zm16 3l5-3v12l-5-3z"/></svg>'
  };

  function open(container) {
    const store = window.ClassicMediaStore;
    const root = document.createElement('div');
    root.className = 'pt-app me-photos';
    container.replaceChildren(root);

    let tab = 'Albums'; // 'Albums' | 'Photo Stream' | 'Places'
    let activeAlbum = null; // null | { id, name, filterFn }
    let viewer = null; // null | { list, idx, clean, zoomed, editing, editDraft, cropRatio, playing, playPos, playStart, slideshow, slideTimer }
    let editAlbums = false;
    let selecting = false;
    let pickedIds = new Set();
    let sheet = null; // null | 'share' | 'delete' | 'wallpaper' | 'slideshow' | 'addTo'
    let newAlbumModal = false;
    let toast = '';
    let toastTimer = null;
    let navAnim = '';
    let disposed = false;

    const showToast = msg => {
      toast = msg;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toast = ''; render(); }, 1800);
      render();
    };

    const albumList = () => [
      { id: 'roll', name: 'Camera Roll', builtIn: true, items: () => store.roll },
      { id: 'library', name: 'Photo Library', builtIn: true, items: () => store.roll.filter(x => !x.ms) },
      ...store.albums.map(a => ({
        id: a.id, name: a.name, builtIn: a.id === 'favorites',
        items: () => store.roll.filter(x => a.ids.includes(x.id))
      }))
    ];

    function syncStatusBar() {
      document.getElementById('device')?.classList.toggle('darkBar', !!viewer);
    }

    function openViewer(list, idx) {
      if (!list.length) return;
      stopPlayback();
      viewer = {
        list: list.slice(),
        idx: Math.max(0, Math.min(idx, list.length - 1)),
        clean: false, zoomed: false, editing: false, editDraft: null, cropRatio: 'Original',
        playing: false, playPos: 0, playStart: 0, slideshow: false, slideTimer: null
      };
      render();
    }

    function stopPlayback() {
      if (!viewer) return;
      viewer.playing = false;
      if (viewer.slideTimer) { clearInterval(viewer.slideTimer); viewer.slideTimer = null; }
      viewer.slideshow = false;
    }

    function renderGrid(items) {
      const photosCount = items.filter(x => !x.ms).length;
      const videosCount = items.filter(x => x.ms).length;
      const summary = [
        photosCount ? `${photosCount} ${photosCount === 1 ? 'Photo' : 'Photos'}` : '',
        videosCount ? `${videosCount} ${videosCount === 1 ? 'Video' : 'Videos'}` : ''
      ].filter(Boolean).join(', ') || 'No Photos';
      return `<div class="pt-scroll ${navAnim}">
        <div class="pt-grid">${items.map((it, i) => `<button type="button" class="pt-cell ${pickedIds.has(it.id) ? 'picked' : ''}" data-pt="cell" data-arg="${i}">
          <canvas width="150" height="150" data-item-id="${esc(it.id)}"></canvas>
          ${it.ms ? `<span class="pt-cell-vid">${SVG.film}<span>${store.duration(it.ms)}</span></span>` : ''}
          ${selecting && pickedIds.has(it.id) ? '<span class="pt-cell-sel">✓</span>' : ''}
        </button>`).join('')}</div>
        <div class="pt-grid-foot">${summary}</div>
      </div>`;
    }

    function renderBody() {
      if (activeAlbum) {
        const items = activeAlbum.items();
        return renderGrid(items);
      }
      if (tab === 'Albums') {
        const list = albumList();
        return `<div class="pt-scroll ${navAnim}">
          ${list.map(a => {
            const its = a.items();
            const cover = its.at(-1);
            return `<div class="pt-album-row">
              <button type="button" style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;text-align:left" data-pt="openAlbum" data-arg="${esc(a.id)}">
                <div class="pt-stack">${cover ? `<canvas width="112" height="112" data-item-id="${esc(cover.id)}"></canvas>` : ''}</div>
                <div class="pt-album-meta">
                  <b>${esc(a.name)}</b>
                  <span>${its.length} ${its.length === 1 ? 'Item' : 'Items'}</span>
                </div>
              </button>
              ${editAlbums && !a.builtIn
                ? `<button type="button" class="pt-del-pill" data-pt="delAlbum" data-arg="${esc(a.id)}">Delete</button>`
                : '<i class="pt-chev"></i>'}
            </div>`;
          }).join('')}
          <div class="pt-album-row">
            <button type="button" style="display:flex;align-items:center;gap:12px;flex:1;color:#2268d1;font-weight:700" data-pt="importPhoto">
              <span>+ Import Photo from Computer…</span>
            </button>
          </div>
        </div>`;
      }
      if (tab === 'Photo Stream') {
        return renderGrid(store.roll.filter(x => !x.ms).slice().reverse());
      }
      // Places tab
      const pins = [
        { scene: 0, x: 58, y: 42 },
        { scene: 1, x: 72, y: 60 },
        { scene: 2, x: 64, y: 24 },
        { scene: 3, x: 32, y: 74 }
      ];
      return `<div class="pt-places ${navAnim}">
        <svg class="pt-places-road" viewBox="0 0 320 368" fill="none">
          <path d="M78 0C84 95 62 180 112 275c18 35 30 62 46 93" stroke="#f6c453" stroke-width="5"/>
          <path d="M180 0c15 80 42 150 96 225" stroke="#ffffffaa" stroke-width="3.5"/>
          <path d="M40 160c70 12 160-18 280 28" stroke="#ffffffaa" stroke-width="3"/>
        </svg>
        ${pins.map(p => {
          const count = store.roll.filter(x => (x.scene || 0) === p.scene).length;
          if (!count) return '';
          return `<button type="button" class="pt-pin" style="left:${p.x}%;top:${p.y}%" data-pt="openPlace" data-arg="${p.scene}">
            <div class="pt-pin-call">${esc(store.SCENES[p.scene].place)}<span>${count}</span></div>
            <div class="pt-pin-head"></div>
            <div class="pt-pin-stem"></div>
          </button>`;
        }).join('')}
      </div>`;
    }

    function renderViewer() {
      if (!viewer) return '';
      const cur = viewer.list[viewer.idx];
      if (!cur) { viewer = null; return ''; }
      const backLabel = activeAlbum?.name || 'Camera Roll';
      const isEdit = viewer.editing;
      const draft = viewer.editDraft || cur;
      const pct = cur.ms ? Math.min(100, (viewer.playPos / cur.ms) * 100) : 0;

      return `<div class="pt-viewer ${viewer.clean ? 'clean' : ''}">
        <div class="pt-v-nav">
          <div>${isEdit
            ? '<button type="button" class="pt-vbtn" data-pt="cancelEdit">Cancel</button>'
            : `<button type="button" class="pt-vbtn" data-pt="closeViewer">${esc(backLabel)}</button>`}</div>
          <strong>${isEdit ? 'Edit Photo' : `${viewer.idx + 1} of ${viewer.list.length}`}</strong>
          <div>${isEdit
            ? '<button type="button" class="pt-vbtn blue" data-pt="saveEdit">Save</button>'
            : (!cur.ms ? '<button type="button" class="pt-vbtn" data-pt="startEdit">Edit</button>' : '')}</div>
        </div>
        ${cur.ms && !viewer.clean ? `<div class="pt-trim-bar">
          <div class="pt-trim-strip"><i style="width:${pct.toFixed(1)}%"></i></div>
          <button type="button" class="pt-vbtn" data-pt="trimVideo">Trim</button>
        </div>` : ''}
        <div class="pt-v-stage" data-pt="tapStage">
          <canvas class="pt-v-canvas ${viewer.zoomed ? 'zoomed' : ''}" id="pt-v-canvas" width="640" height="800"></canvas>
          ${cur.ms && !viewer.playing ? `<button type="button" class="pt-vid-play" data-pt="toggleVid" aria-label="Play Video">${SVG.play}</button>` : ''}
          ${isEdit && viewer.cropMode ? `<div class="pt-crop-box"></div>
            <div class="pt-crop-ratios">${['Original', 'Square', '4:3', '16:9'].map(r =>
              `<button type="button" class="${viewer.cropRatio === r ? 'on' : ''}" data-pt="setCrop" data-arg="${r}">${r}</button>`
            ).join('')}</div>` : ''}
        </div>
        ${isEdit ? `<div class="pt-edit-bar">
          <button type="button" data-pt="edRotate">${SVG.rotate}<span>Rotate</span></button>
          <button type="button" class="${draft.enhanced ? 'on' : ''}" data-pt="edEnhance">${SVG.wand}<span>Enhance</span></button>
          <button type="button" data-pt="edRedEye">${SVG.redeye}<span>Red-Eye</span></button>
          <button type="button" class="${viewer.cropMode ? 'on' : ''}" data-pt="edCrop">${SVG.crop}<span>Crop</span></button>
        </div>` : `<div class="pt-v-foot">
          <button type="button" data-pt="openShare" aria-label="Share">${SVG.share}</button>
          <button type="button" data-pt="prevPhoto" aria-label="Previous">${SVG.prev}</button>
          <button type="button" data-pt="${cur.ms ? 'toggleVid' : 'openSlideshow'}" aria-label="${cur.ms ? 'Play Video' : 'Slideshow'}">${(cur.ms ? viewer.playing : viewer.slideshow) ? SVG.pause : SVG.play}</button>
          <button type="button" data-pt="nextPhoto" aria-label="Next">${SVG.next}</button>
          <button type="button" data-pt="askDelete" aria-label="Delete">${SVG.trash}</button>
        </div>`}
      </div>`;
    }

    function renderSheets() {
      let html = '';
      if (sheet === 'share') {
        html += `<div class="pt-sheet-bg" data-pt="closeSheet"><div class="pt-sheet" onclick="event.stopPropagation()">
          <button type="button" data-pt="shareEmail">Email Photo</button>
          <button type="button" data-pt="shareMsg">Message</button>
          <button type="button" data-pt="openWallpaper">Use as Wallpaper</button>
          <button type="button" data-pt="shareCopy">Copy</button>
          <button type="button" class="cancel" data-pt="closeSheet">Cancel</button>
        </div></div>`;
      } else if (sheet === 'wallpaper') {
        html += `<div class="pt-sheet-bg" data-pt="closeSheet"><div class="pt-sheet" onclick="event.stopPropagation()">
          <div class="pt-sheet-title">Set Photo as Wallpaper</div>
          <button type="button" data-pt="setWall" data-arg="lock">Set Lock Screen</button>
          <button type="button" data-pt="setWall" data-arg="home">Set Home Screen</button>
          <button type="button" data-pt="setWall" data-arg="both">Set Both</button>
          <button type="button" class="cancel" data-pt="closeSheet">Cancel</button>
        </div></div>`;
      } else if (sheet === 'delete') {
        const isVid = viewer?.list[viewer.idx]?.ms;
        html += `<div class="pt-sheet-bg" data-pt="closeSheet"><div class="pt-sheet" onclick="event.stopPropagation()">
          <button type="button" class="danger" data-pt="confirmDelete">Delete ${isVid ? 'Video' : 'Photo'}</button>
          <button type="button" class="cancel" data-pt="closeSheet">Cancel</button>
        </div></div>`;
      } else if (sheet === 'slideshow') {
        html += `<div class="pt-sheet-bg" data-pt="closeSheet"><div class="pt-sheet" onclick="event.stopPropagation()">
          <div class="pt-sheet-title">Slideshow Options</div>
          <button type="button" data-pt="startSlideshow">Start Slideshow (Dissolve)</button>
          <button type="button" class="cancel" data-pt="closeSheet">Cancel</button>
        </div></div>`;
      } else if (sheet === 'addTo') {
        html += `<div class="pt-sheet-bg" data-pt="closeSheet"><div class="pt-sheet" onclick="event.stopPropagation()">
          <div class="pt-sheet-title">Add to Album</div>
          ${store.albums.map(a => `<button type="button" data-pt="commitAddTo" data-arg="${esc(a.id)}">${esc(a.name)}</button>`).join('')}
          <button type="button" class="cancel" data-pt="closeSheet">Cancel</button>
        </div></div>`;
      }
      if (newAlbumModal) {
        html += `<div class="pt-alert-bg"><div class="pt-alert">
          <b>New Album</b>
          <input type="text" id="pt-album-name" placeholder="Title" autocomplete="off">
          <div class="pt-alert-btns">
            <button type="button" data-pt="cancelAlbum">Cancel</button>
            <button type="button" data-pt="createAlbum">Save</button>
          </div>
        </div></div>`;
      }
      if (toast) html += `<div class="pt-toast">${esc(toast)}</div>`;
      return html;
    }

    function paintVisibleCanvases() {
      const byId = new Map(store.roll.map(x => [x.id, x]));
      root.querySelectorAll('canvas[data-item-id]').forEach(cv => {
        const it = byId.get(cv.dataset.itemId);
        if (it) store.paintItem(cv, it);
      });
      if (viewer) {
        const vc = root.querySelector('#pt-v-canvas');
        const target = viewer.editing && viewer.editDraft ? viewer.editDraft : viewer.list[viewer.idx];
        if (vc && target) store.paintItem(vc, target, target.ms ? (target.t + viewer.playPos) : null);
      }
    }

    function render() {
      if (disposed) return;
      let left = '', right = '', title = tab;
      if (activeAlbum) {
        title = selecting ? (pickedIds.size ? `${pickedIds.size} Selected` : 'Select Photos') : activeAlbum.name;
        left = selecting ? '' : '<button type="button" class="pt-btn back" data-pt="backAlbums">Albums</button>';
        right = selecting
          ? '<button type="button" class="pt-btn blue" data-pt="cancelSelect">Cancel</button>'
          : `<button type="button" class="pt-btn" data-pt="startSelect" aria-label="Select">${SVG.share}</button>`;
      } else if (tab === 'Albums') {
        left = `<button type="button" class="pt-btn ${editAlbums ? 'blue' : ''}" data-pt="toggleEditAlbums">${editAlbums ? 'Done' : 'Edit'}</button>`;
        right = '<button type="button" class="pt-btn" data-pt="newAlbum" aria-label="New Album" style="font-size:18px;line-height:26px">+</button>';
      }

      const bottomBar = selecting
        ? `<div class="pt-sel-bar">
            <button type="button" data-pt="openAddTo" ${pickedIds.size ? '' : 'disabled'}>Add To</button>
            <button type="button" data-pt="batchCopy" ${pickedIds.size ? '' : 'disabled'}>Copy</button>
            <button type="button" class="danger" data-pt="batchDelete" ${pickedIds.size ? '' : 'disabled'}>Delete</button>
          </div>`
        : (!activeAlbum ? `<nav class="pt-tabs">
            ${[['Albums', SVG.albums], ['Photo Stream', SVG.stream], ['Places', SVG.places]].map(([name, ic]) =>
              `<button type="button" class="${tab === name ? 'selected' : ''}" data-pt="tab" data-arg="${name}">${ic}<span>${name}</span></button>`
            ).join('')}
          </nav>` : '');

      root.innerHTML = `<div class="pt-nav"><div>${left}</div><strong>${esc(title)}</strong><div>${right}</div></div>
        <div class="pt-body">${renderBody()}</div>
        ${bottomBar}
        ${renderViewer()}
        ${renderSheets()}
        <input type="file" id="pt-file-in" accept="image/*" hidden>`;
      navAnim = '';
      syncStatusBar();
      paintVisibleCanvases();
      if (newAlbumModal) root.querySelector('#pt-album-name')?.focus();
    }

    root.addEventListener('change', e => {
      if (e.target.id === 'pt-file-in' && e.target.files?.[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          store.pushItem({ dataUrl: String(reader.result), scene: 0, t: 0 });
          showToast('Imported to Camera Roll');
        };
        reader.readAsDataURL(e.target.files[0]);
      }
    });

    let lastTap = 0;
    root.addEventListener('click', e => {
      const target = e.target.closest('[data-pt]');
      if (!target) return;
      const act = target.dataset.pt;
      const arg = target.dataset.arg;

      switch (act) {
        case 'tab': tab = arg; activeAlbum = null; selecting = false; pickedIds.clear(); render(); break;
        case 'openAlbum': {
          const found = albumList().find(a => a.id === arg);
          if (found) { navAnim = 'ios5-push'; activeAlbum = found; selecting = false; pickedIds.clear(); render(); }
          break;
        }
        case 'openPlace': {
          const sc = Number(arg);
          navAnim = 'ios5-push';
          activeAlbum = { id: 'place-' + sc, name: store.SCENES[sc].place, items: () => store.roll.filter(x => (x.scene || 0) === sc) };
          render(); break;
        }
        case 'backAlbums': navAnim = 'ios5-pop'; activeAlbum = null; selecting = false; pickedIds.clear(); render(); break;
        case 'toggleEditAlbums': editAlbums = !editAlbums; render(); break;
        case 'delAlbum': {
          const idx = store.albums.findIndex(a => a.id === arg);
          if (idx >= 0) { store.albums.splice(idx, 1); store.saveAlbums(); render(); }
          break;
        }
        case 'newAlbum': newAlbumModal = true; render(); break;
        case 'cancelAlbum': newAlbumModal = false; render(); break;
        case 'createAlbum': {
          const nm = (root.querySelector('#pt-album-name')?.value || '').trim();
          if (nm) { store.albums.push({ id: 'alb-' + Date.now(), name: nm, ids: [] }); store.saveAlbums(); }
          newAlbumModal = false; render(); break;
        }
        case 'importPhoto': root.querySelector('#pt-file-in')?.click(); break;
        case 'startSelect': selecting = true; pickedIds.clear(); render(); break;
        case 'cancelSelect': selecting = false; pickedIds.clear(); render(); break;
        case 'openAddTo': sheet = 'addTo'; render(); break;
        case 'commitAddTo': {
          const alb = store.albums.find(a => a.id === arg);
          if (alb) {
            pickedIds.forEach(id => { if (!alb.ids.includes(id)) alb.ids.push(id); });
            store.saveAlbums();
            showToast(`Added to ${alb.name}`);
          }
          sheet = null; selecting = false; pickedIds.clear(); render(); break;
        }
        case 'batchCopy': selecting = false; pickedIds.clear(); showToast('Copied to Clipboard'); break;
        case 'batchDelete':
          for (const id of pickedIds) {
            const idx = store.roll.findIndex(x => x.id === id);
            if (idx >= 0) store.roll.splice(idx, 1);
          }
          store.saveRoll(); selecting = false; pickedIds.clear(); render(); break;
        case 'cell': {
          const items = activeAlbum ? activeAlbum.items() : store.roll.filter(x => !x.ms).slice().reverse();
          const idx = Number(arg);
          const item = items[idx];
          if (!item) break;
          if (selecting) {
            if (pickedIds.has(item.id)) pickedIds.delete(item.id);
            else pickedIds.add(item.id);
            render();
          } else {
            openViewer(items, idx);
          }
          break;
        }
        case 'closeViewer': stopPlayback(); viewer = null; render(); break;
        case 'tapStage': {
          if (!viewer || viewer.editing) break;
          const now = performance.now();
          if (now - lastTap < 300) {
            viewer.zoomed = !viewer.zoomed;
            lastTap = 0;
          } else {
            viewer.clean = !viewer.clean;
            lastTap = now;
          }
          render(); break;
        }
        case 'prevPhoto':
          if (viewer) { stopPlayback(); viewer.idx = (viewer.idx - 1 + viewer.list.length) % viewer.list.length; viewer.zoomed = false; render(); } break;
        case 'nextPhoto':
          if (viewer) { stopPlayback(); viewer.idx = (viewer.idx + 1) % viewer.list.length; viewer.zoomed = false; render(); } break;
        case 'toggleVid':
          if (viewer) {
            viewer.playing = !viewer.playing;
            if (viewer.playing) viewer.playStart = performance.now() - viewer.playPos;
            render();
          }
          break;
        case 'trimVideo':
          if (viewer) {
            const cur = viewer.list[viewer.idx];
            if (cur?.ms) { cur.ms = Math.max(2000, Math.round(cur.ms * 0.75)); store.saveRoll(); showToast('Video Trimmed'); }
          }
          break;
        case 'startEdit':
          if (viewer) {
            const cur = viewer.list[viewer.idx];
            viewer.editing = true; viewer.zoomed = false; viewer.clean = false; viewer.cropMode = false;
            viewer.editDraft = { ...cur };
            render();
          }
          break;
        case 'cancelEdit':
          if (viewer) { viewer.editing = false; viewer.editDraft = null; viewer.cropMode = false; render(); } break;
        case 'saveEdit':
          if (viewer?.editDraft) {
            Object.assign(viewer.list[viewer.idx], viewer.editDraft);
            store.saveRoll();
            viewer.editing = false; viewer.editDraft = null; viewer.cropMode = false;
            showToast('Photo Saved');
          }
          break;
        case 'edRotate':
          if (viewer?.editDraft) { viewer.editDraft.rot = ((viewer.editDraft.rot || 0) + 90) % 360; render(); } break;
        case 'edEnhance':
          if (viewer?.editDraft) { viewer.editDraft.enhanced = !viewer.editDraft.enhanced; showToast(viewer.editDraft.enhanced ? 'Auto-Enhance On' : 'Auto-Enhance Off'); } break;
        case 'edRedEye': showToast('No Red-Eye Detected'); break;
        case 'edCrop':
          if (viewer) { viewer.cropMode = !viewer.cropMode; render(); } break;
        case 'setCrop':
          if (viewer?.editDraft) {
            viewer.cropRatio = arg;
            viewer.editDraft.crop = arg === 'Square' ? { x: 0, y: 0.1, w: 1, h: 0.8 }
              : arg === '4:3' ? { x: 0.05, y: 0.15, w: 0.9, h: 0.7 }
              : arg === '16:9' ? { x: 0, y: 0.25, w: 1, h: 0.5 }
              : undefined;
            render();
          }
          break;
        case 'openShare': sheet = 'share'; render(); break;
        case 'openWallpaper': sheet = 'wallpaper'; render(); break;
        case 'setWall': {
          const cur = viewer?.list[viewer.idx];
          if (cur) {
            const url = `url(${store.itemToDataUrl(cur)})`;
            const dev = document.getElementById('device');
            if (arg === 'lock' || arg === 'both') dev?.style.setProperty('--lockWallpaper', url);
            if (arg === 'home' || arg === 'both') dev?.style.setProperty('--wallpaper', url);
            sheet = null;
            showToast('Wallpaper Set');
          }
          break;
        }
        case 'shareEmail': sheet = null; window.PhoneUI?.launch('mail'); break;
        case 'shareMsg': sheet = null; window.PhoneUI?.launch('messages'); break;
        case 'shareCopy': sheet = null; showToast('Photo Copied'); break;
        case 'openSlideshow':
          if (viewer?.slideshow) { stopPlayback(); render(); }
          else { sheet = 'slideshow'; render(); }
          break;
        case 'startSlideshow':
          sheet = null;
          if (viewer) {
            viewer.slideshow = true; viewer.clean = true;
            viewer.slideTimer = setInterval(() => {
              if (!viewer || disposed) return;
              viewer.idx = (viewer.idx + 1) % viewer.list.length;
              paintVisibleCanvases();
            }, 2400);
            render();
          }
          break;
        case 'askDelete': sheet = 'delete'; render(); break;
        case 'confirmDelete':
          if (viewer) {
            const cur = viewer.list[viewer.idx];
            const gi = store.roll.indexOf(cur);
            if (gi >= 0) store.roll.splice(gi, 1);
            store.saveRoll();
            viewer.list.splice(viewer.idx, 1);
            sheet = null;
            if (!viewer.list.length) viewer = null;
            else viewer.idx = Math.min(viewer.idx, viewer.list.length - 1);
            render();
          }
          break;
        case 'closeSheet': sheet = null; render(); break;
      }
    });

    const vidTimer = setInterval(() => {
      if (!viewer?.playing || disposed) return;
      const cur = viewer.list[viewer.idx];
      if (!cur?.ms) return;
      viewer.playPos = performance.now() - viewer.playStart;
      if (viewer.playPos >= cur.ms) {
        viewer.playPos = 0; viewer.playing = false;
        render(); return;
      }
      const vc = root.querySelector('#pt-v-canvas');
      if (vc) store.paintItem(vc, cur, cur.t + viewer.playPos);
      const fill = root.querySelector('.pt-trim-strip i');
      if (fill) fill.style.width = ((viewer.playPos / cur.ms) * 100).toFixed(1) + '%';
    }, 1000 / 24);

    const pending = store.takePending();
    if (pending) {
      activeAlbum = albumList()[0];
      const idx = store.roll.indexOf(pending);
      openViewer(store.roll, idx >= 0 ? idx : store.roll.length - 1);
    } else {
      render();
    }

    return () => {
      disposed = true;
      clearInterval(vidTimer);
      clearTimeout(toastTimer);
      stopPlayback();
      document.getElementById('device')?.classList.remove('darkBar');
      root.remove();
    };
  }

  window.ClassicPhotos = { open };
})();
