(() => {
    'use strict';
    const $ = selector => document.querySelector(selector);
    const all = selector => [...document.querySelectorAll(selector)];
    const device = $('#device'), wallpaper = $('#wallpaper'), pages = $('#pages');
    const app = $('#app'), lock = $('#lock'), sleep = $('#sleep'), shade = $('#shade');
    const folder = $('#folder'), query = $('#query'), hud = $('#hud'), slider = $('#slider');
    const names = {
        messages:'Messages', calendar:'Calendar', photos:'Photos', camera:'Camera',
        videos:'Videos', youtube:'YouTube', maps:'Maps', weather:'Weather',
        notes:'Notes', reminders:'Reminders', clock:'Clock', gamecenter:'Game Center',
        newsstand:'Newsstand', itunes:'iTunes', appstore:'App Store', settings:'Settings',
        utilities:'Utilities', contacts:'Contacts', stocks:'Stocks',
        phone:'Phone', mail:'Mail', safari:'Safari', music:'Music',
        calculator:'Calculator', compass:'Compass', voicememos:'Voice Memos'
    };
    const initial = Object.keys(names);
    const utilities = initial.slice(23);
    const storage = {
        get(key, fallback) {
            try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
        },
        set(key, value) {
            try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private browsing. */ }
        }
    };
    const defaults = initial.slice(0,23);
    let order = storage.get('layout', defaults.slice());
    if (!Array.isArray(order) || order.length !== defaults.length ||
        !defaults.every(id => order.includes(id))) order = defaults.slice();
    const settings = Object.assign({ wifi:true, airplane:false, percent:false, clock24:false, wallpaper:0,
        lockWallpaper:null, muted:false, volume:10, brightness:1 }, storage.get('settings', {}));
    const original = makeWallpaper();
    window.Wallpapers.setPrimary('url(' + original + ')');
    const backgrounds = Array.from({length: window.Wallpapers.count}, (_, i) => i === 0 ? 'url(' + original + ')' : '');
    let page = 1, active = null, cleanup, launchOrigin, recent = [];
    let gesture, holdTimer, drag, suppressTap = false, shadeOpen = false, volumeTimer, wheelTimer;
    let lastDay = null;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function animate(element, frames, duration = 260) {
        return element.animate(frames, {duration:reduced.matches ? 1 : duration, easing:'cubic-bezier(.2,.8,.35,1)'});
    }
    let customArt = {};
    function setArtwork(images) {
        customArt = images;
        const primary = 'url(' + (images.wallpaper || original) + ')';
        backgrounds[0] = primary;
        window.Wallpapers.setPrimary(primary);
        device.style.setProperty('--wallpaper', window.Wallpapers.get(settings.wallpaper));
        device.style.setProperty('--lockWallpaper', window.Wallpapers.get(settings.lockWallpaper ?? settings.wallpaper));
        render();
        if (device.classList.contains('lifted')) toggleSwitcher(true);
        if (page === 0) search();
    }
    function artwork(id) {
        if (customArt[id]) return '<span class="art" style="background-image:url(' + customArt[id] + ')"></span>';
        if (id === 'calendar') return '<span class="art calendarArt"><span class="weekday"></span><span class="date"></span></span>';
        if (id === 'utilities') return '<span class="art folderArt">' + utilities.map(artwork).join('') + '</span>';
        return '<span class="art" style="background-image:url(Icons/' + id + '.svg)"></span>';
    }
    function icon(id) {
        return '<button class="appIcon" data-id="' + id + '">' + artwork(id) +
            '<span class="caption">' + names[id] + '</span></button>';
    }
    function render() {
        $('#first').innerHTML = order.slice(0,16).map(icon).join('');
        $('#second').innerHTML = order.slice(16,19).map(icon).join('');
        $('#dock').innerHTML = order.slice(19).map(icon).join('');
        all('#dock .appIcon').forEach(button => {
            const mirror = document.createElement('span');
            mirror.className = 'reflection';
            mirror.setAttribute('aria-hidden','true');
            mirror.append(button.firstElementChild.cloneNode(true));
            button.append(mirror);
        });
        $('#folder .grid').innerHTML = utilities.map(icon).join('');
        tick(true);
    }
    function tick(force = false) {
        const now = new Date();
        const time = now.toLocaleTimeString('en-US', {
            hour:settings.clock24 ? '2-digit' : 'numeric', minute:'2-digit',
            hourCycle:settings.clock24 ? 'h23' : 'h12'
        }).replace(/[\u00a0\u202f]/g, ' ');
        $('#status time').textContent = time;
        $('.lockTime time').textContent = time.split(' ')[0];
        if (!force && lastDay === now.toDateString()) return;
        lastDay = now.toDateString();
        const weekday = now.toLocaleDateString('en-US',{weekday:'long'});
        $('.lockTime span').textContent = now.toLocaleDateString('en-US',{weekday:'long', month:'long', day:'numeric'});
        all('.weekday').forEach(e => e.textContent = weekday);
        all('.calendarArt .date').forEach(e => e.textContent = now.getDate());
    }
    function configure(changes) {
        if (changes) { Object.assign(settings,changes); storage.set('settings',settings); }
        device.style.setProperty('--wallpaper', window.Wallpapers.get(settings.wallpaper));
        device.style.setProperty('--lockWallpaper', window.Wallpapers.get(settings.lockWallpaper ?? settings.wallpaper));
        document.body.style.filter = settings.brightness < 1 ? 'brightness(' + settings.brightness + ')' : '';
        $('#wifi').style.display = settings.wifi ? '' : 'none';
        $('#carrier').textContent = settings.airplane ? '✈︎' : 'AT&T';
        $('#bars').style.display = settings.airplane ? 'none' : '';
        $('#percent').hidden = !settings.percent;
        tick(true);
    }
    function resetLayout() {
        order = defaults.slice();
        storage.set('layout',order);
        render();
    }
    function go(next, focus = true) {
        page = Math.min(2,Math.max(0,next));
        pages.style.transition = '';
        pages.style.transform = 'translateX(' + (-320*page) + 'px)';
        wallpaper.classList.toggle('searching', page === 0);
        all('#dots button').forEach((b,i) => b.classList.toggle('selected',i === page));
        if (page === 0 && focus) query.focus({preventScroll:true});
        else { query.blur(); query.value = ''; search(); }
    }
    function search() {
        const term = query.value.trim().toLowerCase();
        const results = $('#results');
        if (!term) { results.innerHTML = ''; $('#dots').style.visibility = ''; return; }
        const appHits = initial.filter(id => names[id].toLowerCase().includes(term))
            .map(id => '<button data-id="' + id + '">' + artwork(id) + names[id] + '</button>');
        const noteHits = (window.ClassicNotes?.search?.(term) || [])
            .map(n => '<button data-note="' + n.id.replace(/"/g, '&quot;') + '">' + artwork('notes') +
                n.title.replace(/[<>&]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;'}[c])) + '</button>');
        const songHits = (window.ClassicMusic?.search?.(term) || [])
            .map(s => '<button data-song="' + s.id.replace(/"/g, '&quot;') + '">' + artwork('music') +
                s.title.replace(/[<>&]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;'}[c])) + '</button>');
        results.innerHTML = appHits.concat(songHits, noteHits).join('') || '<p>No Results</p>';
        $('#dots').style.visibility = 'hidden';
        tick(true);
    }
    query.addEventListener('input',search);
    all('#dots button').forEach((b,i) => b.onclick = () => { if (!suppressTap) go(i); });

    function openFolder(sender) {
        if (!sender || sender.closest('#results,#switcher')) {
            go(order.indexOf('utilities') < 16 ? 1 : 2);
            sender = $('#wallpaper .grid [data-id="utilities"]');
        }
        const {offsetLeft:x,offsetTop:y} = sender;
        const panel = $('#folder>div');
        panel.style.setProperty('--tip', x+29 + 'px');
        panel.style.top = (sender.closest('#dock') ? 250 : Math.min(y+97,330)) + 'px';
        folder.hidden = false;
        animate(panel,[{transform:'scaleY(0)',opacity:0,transformOrigin:'top'},{transform:'scaleY(1)',opacity:1,transformOrigin:'top'}]);
    }
    // The remote WebKit view is a sibling of the simulated display.
    // Keep it below system surfaces, including while a drag is in progress.
    function suspendBrowser(hidden) {
        if (active !== 'safari') return;
        const value = hidden || !lock.hidden || !sleep.hidden || !hud.hidden ||
            shadeOpen || device.classList.contains('lifted');
        window.webkit?.messageHandlers.browser.postMessage({action:'suspend', value:!!value});
    }
    function suspendLocation() {
        if (active === 'maps') document.dispatchEvent(new Event('mapsuspend'));
        if (active === 'weather') ClassicWeather.suspend();
    }
    function closeFolder() {
        if (folder.hidden) return;
        folder.dataset.closing = '1';
        const panel = $('#folder>div');
        const anim = animate(panel, [{transform:'scaleY(1)',opacity:1,transformOrigin:'top'},{transform:'scaleY(0)',opacity:0,transformOrigin:'top'}], 190);
        anim.finished.then(() => { delete folder.dataset.closing; folder.hidden = true; }, () => { delete folder.dataset.closing; folder.hidden = true; });
    }
    function openShade(open) {
        const wasOpen = shadeOpen;
        if (open) suspendLocation();
        if (open) document.activeElement.blur();
        if (open && !shadeOpen) ClassicWeather.refreshWidget();
        shadeOpen = open;
        suspendBrowser(false);
        device.classList.toggle('notifications',open);
        shade.classList.remove('bouncing');
        shade.style.transition = '';
        shade.style.transform = open ? 'translateY(0)' : '';
        if (open && !wasOpen) {
            setTimeout(() => { if (shadeOpen) shade.classList.add('bouncing'); }, 230);
        }
        device.classList.toggle('darkBar',open || ['camera','weather','stocks','reminders','calculator','compass','voicememos','gamecenter','newsstand'].includes(active) || (active === 'music' && !!document.querySelector('.mu-np,.mu-cf')) || (active === 'photos' && !!document.querySelector('.pt-viewer')) || (active === 'videos' && !!document.querySelector('.vd-player')));
    }
    let rotationLocked = false;
    let lockMusicVisible = false;
    const SW_SVG = {
        prev: '<svg viewBox="0 0 30 24"><rect x="2" y="4" width="3" height="16"/><path d="M16 4v16L5 12zm12 0v16L17 12z"/></svg>',
        next: '<svg viewBox="0 0 30 24"><rect x="25" y="4" width="3" height="16"/><path d="M2 4v16l11-8zm12 0v16l11-8z"/></svg>',
        play: '<svg viewBox="0 0 28 28"><path d="M6 3v22l19-11z"/></svg>',
        pause: '<svg viewBox="0 0 28 28"><rect x="5" y="4" width="6.5" height="20" rx="1"/><rect x="16.5" y="4" width="6.5" height="20" rx="1"/></svg>'
    };
    function renderSwitcher() {
        const ms = window.ClassicMusic?.getState?.() || { playing:false };
        const audioPane = '<div class="sw-audio">' +
            '<button type="button" class="sw-rot' + (rotationLocked ? ' locked' : '') + '" data-sw="rot" aria-label="Orientation Lock">' + (rotationLocked ? '🔒' : '↻') + '</button>' +
            '<div class="sw-trans">' +
                '<button type="button" data-sw="prev" aria-label="Previous">' + SW_SVG.prev + '</button>' +
                '<button type="button" data-sw="play" aria-label="Play or Pause">' + (ms.playing ? SW_SVG.pause : SW_SVG.play) + '</button>' +
                '<button type="button" data-sw="next" aria-label="Next">' + SW_SVG.next + '</button>' +
            '</div>' +
            '<button type="button" class="sw-music-shortcut" data-sw="openMusic" aria-label="Music">' + artwork('music') + '</button>' +
        '</div>';
        const appsPane = '<div class="sw-apps">' + (recent.map(icon).join('') || '<span>No Recent Apps</span>') + '</div>';
        $('#switcher').innerHTML = audioPane + appsPane;
        tick(true);
    }
    function syncLockMusic() {
        let lm = lock.querySelector('.lockMusic');
        let la = lock.querySelector('.lockArt');
        if (!lm) {
            lm = document.createElement('div');
            lm.className = 'lockMusic';
            $('.lockTime').appendChild(lm);
        }
        if (!la) {
            la = document.createElement('div');
            la.className = 'lockArt';
            lock.insertBefore(la, $('.unlock'));
        }
        const ms = window.ClassicMusic?.getState?.() || {};
        const show = lockMusicVisible || !!ms.playing;
        lock.classList.toggle('musicMode', show && !lock.hidden);
        if (!show) return;
        const label = ms.track ? (ms.track.title + ' — ' + ms.track.artist) : 'Music';
        const volPct = Math.round((ms.volume ?? 0.65) * 100);
        lm.innerHTML = '<div class="lockMusic-meta">' + label.replace(/[<>&]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;'}[c])) + '</div>' +
            '<div class="lockMusic-btns">' +
                '<button type="button" data-lm="prev" aria-label="Previous">' + SW_SVG.prev + '</button>' +
                '<button type="button" data-lm="play" aria-label="Play or Pause">' + (ms.playing ? SW_SVG.pause : SW_SVG.play) + '</button>' +
                '<button type="button" data-lm="next" aria-label="Next">' + SW_SVG.next + '</button>' +
            '</div>' +
            '<input type="range" class="lockMusic-vol" min="0" max="100" value="' + volPct + '" style="--pct:' + volPct + '%" aria-label="Volume">';
        if (ms.track?.albumKey) {
            window.ClassicMusic.getArtwork(ms.track.albumKey, 320, url => {
                if (la.isConnected) la.innerHTML = '<img src="' + url + '" alt="">';
            });
        } else {
            la.innerHTML = '';
        }
    }
    window.ClassicMusic?.onChange?.(() => {
        if (!lock.hidden) syncLockMusic();
        if (device.classList.contains('lifted')) {
            const sc = $('#switcher').scrollLeft;
            renderSwitcher();
            $('#switcher').scrollLeft = sc;
        }
    });
    function toggleSwitcher(show) {
        if (show) suspendLocation();
        $('#switcher').classList.toggle('open',show);
        $('#switcher').inert = !show;
        device.classList.toggle('lifted',show);
        suspendBrowser(false);
        if (!show) return;
        document.activeElement.blur();
        renderSwitcher();
        $('#switcher').scrollLeft = 312;
    }
    function editing(enabled) {
        wallpaper.classList.toggle('jiggle',enabled);
        if (!enabled && drag) { drag.ghost.remove(); drag = null; render(); }
    }
    function launch(id,sender,opts) {
        if (!names[id] || !sleep.hidden || !lock.hidden) return;
        toggleSwitcher(false);
        editing(false);
        openShade(false);
        if (id === 'utilities') { openFolder(sender); return; }
        const anchor = sender?.getBoundingClientRect();
        launchOrigin = anchor ? (anchor.left+anchor.width/2) + 'px ' + (anchor.top+10) + 'px' : 'center';
        recent = [id,...recent.filter(other => other !== id)].slice(0,12);
        if (page === 0) go(1);
        folder.hidden = true;
        app.getAnimations().forEach(a => a.cancel());
        cleanup?.();
        cleanup = null;
        app.replaceChildren();
        active = id;
        app.hidden = false;
        device.classList.add('inApp');
        device.classList.toggle('darkBar',['camera','weather','stocks','reminders','calculator','compass','voicememos','gamecenter','newsstand'].includes(id));
        const core = ['phone','messages','contacts','mail','notes','reminders','calculator','calendar','clock'];
        const extras = ['stocks','weather','maps','safari','compass'];
        const media = ['camera','photos','music','videos','voicememos'];
        const module = core.includes(id) ? window.CoreApps : extras.includes(id) ? window.ExtraApps :
            media.includes(id) ? window.MediaApps : window.Library;
        cleanup = module.open(id,app,opts);
        suspendBrowser(false);
        app.style.transformOrigin = launchOrigin;
        animate(app,[{transform:'scale(.15)',opacity:0},{transform:'scale(1)',opacity:1}],285);
    }
    function leaveApp() {
        suspendLocation();
        suspendBrowser(true);
        active = null;
        device.classList.remove('inApp','darkBar');
        app.getAnimations().forEach(a => a.cancel());
        const closing = animate(app,[{transform:'scale(1)',opacity:1},{transform:'scale(.12)',opacity:0}],208);
        closing.finished.then(() => {
            if (active) return;
            app.hidden = true;
            cleanup?.();
            cleanup = null;
            app.replaceChildren();
        }, () => {}); // A rapid relaunch cancels the close.
    }
    function home() {
        if (!sleep.hidden) {
            sleep.hidden = true;
            animate(sleep, [{opacity:1},{opacity:0}], 180);
            syncLockMusic();
            return;
        }
        if (!lock.hidden) return;
        if (shadeOpen) return openShade(false);
        if (device.classList.contains('lifted')) return toggleSwitcher(false);
        if (wallpaper.classList.contains('jiggle')) return editing(false);
        if (!folder.hidden && !folder.dataset.closing) { closeFolder(); return; }
        if (folder.dataset.closing) { $('#folder>div').getAnimations().forEach(a => a.cancel()); delete folder.dataset.closing; folder.hidden = true; }
        if (active) return leaveApp();
        go(page === 1 ? 0 : 1);
    }
    function power() {
        suspendLocation();
        if (!sleep.hidden) { sleep.hidden = true; return; }
        document.activeElement.blur();
        toggleSwitcher(false);
        editing(false);
        openShade(false);
        lock.hidden = false;
        lockMusicVisible = false;
        suspendBrowser(true);
        sleep.hidden = false;
        device.classList.add('locked');
        syncLockMusic();
        tick();
    }
    function unlock(camera = false) {
        slider.style.transform = '';
        lock.style.transform = '';
        lock.classList.remove('dragging');
        $('#track span').style.opacity = '';
        lock.hidden = true;
        suspendBrowser(false);
        device.classList.remove('locked');
        tick();
        if (camera) launch('camera');
        else if (!active) {
            all('#first .appIcon, #second .appIcon').forEach((el, i) => {
                const col = i % 4, row = Math.floor((i % 16) / 4);
                const dx = (col - 1.5) * 44, dy = (row - 1.5) * 46;
                el.style.setProperty('--fx', dx + 'px');
                el.style.setProperty('--fy', dy + 'px');
            });
            wallpaper.classList.remove('unlocking');
            wallpaper.getBoundingClientRect();
            wallpaper.classList.add('unlocking');
            setTimeout(() => wallpaper.classList.remove('unlocking'), 460);
        }
    }
    function volume(event) {
        if (event === 'mute') configure({muted:!settings.muted});
        else configure({muted:false, volume:Math.max(0,Math.min(16,settings.volume+(event === 'up'?1:-1)))});
        const silent = settings.muted || !settings.volume;
        $('#hud strong').textContent = silent ? 'Silent' : 'Ringer';
        $('#hud .silent').style.display = silent ? '' : 'none';
        $('#hud .waves').style.display = silent ? 'none' : '';
        $('#meter').style.setProperty('--volume',(silent ? 0 : settings.volume * 8) + 'px');
        hud.hidden = false;
        suspendBrowser(true);
        clearTimeout(volumeTimer);
        volumeTimer = setTimeout(() => { hud.hidden = true; suspendBrowser(false); },1250);
    }
    function hardware(event) {
        if (event === 'home') home();
        else if (event === 'power') power();
        else if (event === 'switcher') {
            if (!sleep.hidden) return;
            if (!lock.hidden) {
                lockMusicVisible = !lockMusicVisible;
                syncLockMusic();
                return;
            }
            if (!page) go(1);
            openShade(false);
            toggleSwitcher(!device.classList.contains('lifted'));
        } else if (event === 'up' && active === 'camera' && lock.hidden && sleep.hidden &&
                   !shadeOpen && !device.classList.contains('lifted')) {
            $('#app [data-media=shutter]')?.click();
        } else volume(event);
    }
    ClassicWeather.attachWidget($('#forecast'), () => launch('weather'));
    $('#ticker').onclick = () => launch('stocks');
    $('#quickCamera').onclick = () => unlock(true);
    document.addEventListener('input', e => {
        if (e.target.classList.contains('lockMusic-vol')) {
            const v = Number(e.target.value);
            e.target.style.setProperty('--pct', v + '%');
            window.ClassicMusic?.setVolume?.(v / 100);
        }
    });
    document.addEventListener('click',e => {
        if (suppressTap && e.detail !== 0) return;
        const swBtn = e.target.closest('[data-sw]');
        if (swBtn) {
            const a = swBtn.dataset.sw;
            if (a === 'rot') { rotationLocked = !rotationLocked; renderSwitcher(); }
            else if (a === 'prev') window.ClassicMusic?.step?.(-1);
            else if (a === 'play') window.ClassicMusic?.togglePlay?.();
            else if (a === 'next') window.ClassicMusic?.step?.(1);
            else if (a === 'openMusic') launch('music', null, { nowPlaying: !!window.ClassicMusic?.getState?.().track });
            return;
        }
        const lmBtn = e.target.closest('[data-lm]');
        if (lmBtn) {
            const a = lmBtn.dataset.lm;
            if (a === 'prev') window.ClassicMusic?.step?.(-1);
            else if (a === 'play') window.ClassicMusic?.togglePlay?.();
            else if (a === 'next') window.ClassicMusic?.step?.(1);
            return;
        }
        const songBtn = e.target.closest('[data-song]');
        if (songBtn && !active) {
            window.ClassicMusic?.playById?.(songBtn.dataset.song);
            launch('music', null, { nowPlaying: true });
            return;
        }
        const noteBtn = e.target.closest('[data-note]');
        if (noteBtn && !active) { window.ClassicNotes?.openNoteById?.(noteBtn.dataset.note); return; }
        const sender = e.target.closest('[data-id]');
        if (sender && !active && !wallpaper.classList.contains('jiggle')) launch(sender.dataset.id,sender);
        else if (sender?.closest('#switcher')) launch(sender.dataset.id,sender);
        else if (e.target === folder) closeFolder();
        else if (device.classList.contains('lifted') && !e.target.closest('#switcher')) toggleSwitcher(false);
    });

    function beginDrag(g,e) {
        editing(true);
        const ghost = g.button.cloneNode(true);
        ghost.classList.add('dragGhost');
        document.body.appendChild(ghost);
        g.button.style.opacity = '.25';
        drag = {ghost, id:g.button.dataset.id};
        moveDrag(e);
    }
    function moveDrag(e) {
        drag.ghost.style.left = e.clientX-39 + 'px';
        drag.ghost.style.top = e.clientY-38 + 'px';
    }
    function endDrag(x,y) {
        const dest = document.elementFromPoint(x,y)?.closest('.grid .appIcon');
        const from = order.indexOf(drag.id), to = order.indexOf(dest?.dataset.id);
        if (from >= 0 && to >= 0) {
            [order[from],order[to]] = [order[to],order[from]];
            storage.set('layout',order);
        }
        drag.ghost.remove();
        drag = null;
        render();
    }
    document.addEventListener('pointerdown',e => {
        suppressTap = false;
        if (e.button !== 0 || !sleep.hidden || device.classList.contains('lifted')) return;
        let type = '';
        if (shadeOpen && e.target.closest('#forecast')) return;
        if (e.target.closest('#slider')) type = 'unlock';
        else if (!lock.hidden && e.target.closest('#quickCamera')) type = 'camCurtain';
        else if (!lock.hidden) return;
        else if (shadeOpen || e.target.closest('#status')) type = 'shade';
        else if (!active && folder.hidden && !e.target.closest('input')) type = 'page';
        if (!type) return;
        if (e.target.setPointerCapture && e.isTrusted && (type !== 'page' || e.target.closest('.grid'))) {
            e.target.setPointerCapture(e.pointerId);
        }
        gesture = {type,x:e.clientX,y:e.clientY,time:performance.now(),button:e.target.closest('.grid .appIcon')};
        if (gesture.button && type === 'page') {
            if (wallpaper.classList.contains('jiggle')) beginDrag(gesture,e);
            else holdTimer = setTimeout(() => { if (gesture) beginDrag(gesture,e); },620);
        }
    });
    document.addEventListener('pointermove',e => {
        if (!gesture) return;
        const dx = e.clientX-gesture.x, dy = e.clientY-gesture.y;
        if (drag) { moveDrag(e); return; }
        if (Math.hypot(dx,dy)<6 && !gesture.moved) return;
        clearTimeout(holdTimer);
        gesture.moved = true;
        if (gesture.type === 'page') {
            if (!gesture.axis) gesture.axis = Math.abs(dx)>Math.abs(dy) ? 'x' : 'y';
            if (gesture.axis === 'y') return;
            pages.style.transition = 'none';
            const distance = (!page && dx>0) || (page===2 && dx<0) ? dx/3 : dx;
            pages.style.transform = 'translateX(' + (-320*page+distance) + 'px)';
        } else if (gesture.type === 'shade') {
            suspendBrowser(true);
            shade.style.transition = 'none';
            shade.style.transform = 'translateY(' + Math.min(0,(shadeOpen ? 0 : -460)+dy) + 'px)';
        } else if (gesture.type === 'camCurtain') {
            lock.classList.add('dragging');
            lock.style.transform = 'translateY(' + Math.min(0, dy) + 'px)';
        } else {
            slider.style.transform = 'translateX(' + Math.max(0,Math.min(175,dx)) + 'px)';
            $('#track span').style.opacity = Math.max(0,1-dx/54);
        }
    });
    function finish(e) {
        clearTimeout(holdTimer);
        if (!gesture) return;
        const dx = e.clientX-gesture.x, dy = e.clientY-gesture.y;
        const quick = performance.now()-gesture.time<260;
        suppressTap = gesture.moved || !!drag;
        const cancelled = e.type === 'pointercancel';
        if (drag) endDrag(cancelled ? -1 : e.clientX,e.clientY);
        else if (gesture.type === 'page' && gesture.axis === 'x') {
            go(page+(!cancelled && Math.abs(dx)>(quick?20:66) ? -Math.sign(dx) : 0));
        } else if (gesture.type === 'shade') {
            openShade(cancelled ? shadeOpen : shadeOpen ? dy > -40 : dy > (quick?28:100));
        } else if (gesture.type === 'camCurtain') {
            lock.classList.remove('dragging');
            if (!cancelled && dy < -95) unlock(true);
            else lock.style.transform = '';
        } else if (gesture.type === 'unlock') {
            if (!cancelled && dx>145) unlock();
            slider.style.transform = '';
            $('#track span').style.opacity = '';
        }
        gesture = null;
    }
    document.addEventListener('pointerup',finish);
    document.addEventListener('pointercancel',finish);
    document.addEventListener('wheel',e => {
        if (active || shadeOpen || !lock.hidden || !folder.hidden || device.classList.contains('lifted')) return;
        if (Math.abs(e.deltaX)>Math.abs(e.deltaY) && Math.abs(e.deltaX)>2) {
            if (!wheelTimer) go(page+Math.sign(e.deltaX));
            clearTimeout(wheelTimer);
            wheelTimer = setTimeout(() => wheelTimer = null,200);
        }
    },{passive:true});
    document.addEventListener('keydown',e => {
        if (e.key === 'Escape') { home(); return; }
        if (active || shadeOpen || !lock.hidden || !folder.hidden || device.classList.contains('lifted')) return;
        if (e.key === 'Enter' && page === 0) $('#results button')?.click();
        if (e.target === query && query.value) return;
        if (e.key === 'ArrowLeft') go(page-1);
        if (e.key === 'ArrowRight') go(page+1);
    });
    window.PhoneUI = {launch,home,hardware,configure,settings,backgrounds,resetLayout,names,artwork,setArtwork};
    render();
    configure();
    go(1);
    setInterval(tick,1000);
})();
