(() => {
    'use strict';
    let renderer;
    function loadRenderer() {
        if (!renderer) renderer = new Promise((resolve,reject) => {
            const script = document.createElement('script');
            script.src = 'Vendor/maplibre-gl.js';
            script.onload = () => resolve(window.maplibregl);
            script.onerror = reject;
            document.head.appendChild(script);
        });
        return renderer;
    }

    const bookmarks = [
        ['Infinite Loop','Cupertino, California',-122.03118,37.33182,14.3],
        ['Victoria Harbour','Hong Kong',114.1692,22.2893,12.8],
        ['Tokyo Station','Tokyo, Japan',139.7671,35.6812,14],
        ['Tower Bridge','London, United Kingdom',-.0754,51.5055,14],
        ['Sydney Opera House','Sydney, Australia',151.2153,-33.8568,14.3],
        ['Central Park','New York, United States',-73.968,40.783,12.4],
        ['Sugarloaf Mountain','Rio de Janeiro, Brazil',-43.1565,-22.9493,13.4],
        ['Cape Town','South Africa',18.4241,-33.9258,12]
    ].map(([name,detail,lng,lat,zoom]) => ({name,detail,lng,lat,zoom}));

    function place(feature) {
        const p = feature.properties || {}, [lng,lat] = feature.geometry?.coordinates ?? [];
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) return null;
        const address = [p.housenumber,p.street].filter(Boolean).join(' ');
        const name = p.name || address || p.city || p.country;
        if (!name) return null;
        const detail = [...new Set([address,p.district,p.city,p.state,p.country])].filter(v => v && v !== name).join(', ');
        const zoom = {country:4,state:7,county:9,city:11.6,district:13,locality:14,street:15}[p.type] ?? 15.5;
        return {name,detail,lng,lat,zoom};
    }
    const coordinate = (lat,lng) => lat.toFixed(5)+', '+lng.toFixed(5);
    const send = (action,query) => window.webkit.messageHandlers.maps.postMessage(query ? {action,query} : {action});
    const failure = {
        denied:'Allow location for iPhone 4 in System Settings → Privacy & Security → Location Services.',
        restricted:'Location Services are restricted on this Mac.',
        timedOut:'Location timed out. Check Wi-Fi and try again.',
        unavailable:'Location unavailable. Check Wi-Fi and Location Services on your Mac.'
    };
    const credit = '<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>';

    window.openClassicMaps = root => {
        root.innerHTML = `
            <div class="ex-bar ex-search map-search">
                <input type="search" aria-label="Search map" placeholder="Search or Address" maxlength="240" autocomplete="off" spellcheck="false">
                <button class="map-book" aria-label="Bookmarks"><svg viewBox="0 0 26 22"><path d="M2 3Q7 1 12 4V20Q7 17 2 19ZM24 3Q19 1 14 4V20Q19 17 24 19Z"/></svg></button>
                <button class="ex-blue map-go">Search</button>
            </div>
            <div class="map-window">
                <div class="map-bed"></div>
                <div class="map-overlay" hidden>
                    <div class="map-list-title"><span></span><button>Done</button></div>
                    <div class="map-rows"></div>
                </div>
                <div class="map-credits">${credit}</div>
                <button class="map-feedback" aria-live="polite" hidden></button>
                <div class="map-message" role="status" hidden></div>
            </div>
            <div class="ex-bar map-toolbar">
                <button class="ex-blue map-locate" aria-label="Show my location"><svg viewBox="0 0 24 24"><path d="M1 12L22 2 12 23 10.6 13.4Z"/></svg></button>
                <div class="map-zoom"><button class="ex-blue" aria-label="Zoom out">−</button><button class="ex-blue" aria-label="Zoom in">+</button></div>
                <button class="map-fold" aria-label="Map options"></button>
            </div>
            <div class="map-shade" hidden>
                <div class="map-sheet linen">
                    <button data-action="pin">Drop Pin</button>
                    <button data-action="world">World View</button>
                    <button data-action="list">Search Results</button>
                    <button data-action="cancel">Cancel</button>
                </div>
            </div>`;
        const $ = selector => root.querySelector(selector);
        const search = $('input'), overlay = $('.map-overlay'), locate = $('.map-locate');
        const feedback = $('.map-feedback'), message = $('.map-message'), sheet = $('.map-shade');
        let api, map, marker, blue, accuracy, results = [], phase = 0, disposed = false;
        let timer, watchdog, loaded = false, rebuilding = false;
        let destination = bookmarks[0], view = {center:[destination.lng,destination.lat], zoom:destination.zoom};

        function notify(text, duration = 3600) {
            clearTimeout(timer);
            message.textContent = text;
            message.hidden = !text;
            if (duration) timer = setTimeout(() => message.hidden = true, duration);
        }
        function stopRequest() {
            phase++;
            locate.classList.remove('finding');
            send('close').catch(() => {});
        }
        function dismiss() {
            overlay.hidden = true;
            sheet.hidden = true;
            search.blur();
            notify('');
        }
        function failMap() {
            if (disposed) return;
            feedback.hidden = false;
            feedback.textContent = 'Map unavailable. Tap to retry.';
            root.dataset.map = 'error';
        }
        function pinAt(item, open = true) {
            destination = item;
            marker?.remove();
            if (!map || !item) return;
            const pin = document.createElement('button');
            pin.className = 'map-tack';
            pin.setAttribute('aria-label',item.name);
            const bubble = document.createElement('span');
            bubble.className = 'map-bubble';
            bubble.textContent = item.name;
            bubble.hidden = !open;
            pin.appendChild(bubble);
            pin.onclick = e => { e.stopPropagation(); bubble.hidden = !bubble.hidden; };
            marker = new api.Marker({element:pin,anchor:'bottom'})
                .setLngLat([item.lng,item.lat]).addTo(map);
        }
        function goto(item, showPin = true) {
            stopRequest();
            dismiss();
            view = {center:[item.lng,item.lat], zoom:item.zoom};
            root.dataset.map = 'loading';
            map?.jumpTo(view);
            pinAt(showPin ? item : null);
            search.value = showPin ? item.name : '';
        }
        function showList(items, title, empty = 'No Results Found') {
            overlay.hidden = false;
            $('.map-list-title span').textContent = title;
            const rows = $('.map-rows');
            rows.replaceChildren();
            rows.scrollTop = 0;
            if (!items.length) {
                const text = document.createElement('p');
                text.textContent = empty;
                rows.appendChild(text);
            }
            items.forEach(item => {
                const row = document.createElement('button');
                const label = document.createElement('strong');
                const detail = document.createElement('small');
                label.textContent = item.name;
                detail.textContent = item.detail || coordinate(item.lat,item.lng);
                row.append(label,detail);
                row.onclick = () => goto(item);
                rows.appendChild(row);
            });
        }
        async function submit() {
            const query = search.value.trim();
            stopRequest();
            dismiss();
            if (!query) return showList(bookmarks,'Bookmarks');
            const coords = /^([+-]?\d+(?:\.\d+)?)\s*[,，]\s*([+-]?\d+(?:\.\d+)?)$/.exec(query);
            if (coords) {
                const lat=Number(coords[1]), lng=Number(coords[2]);
                if (Math.abs(lat)>85.05113 || Math.abs(lng)>180) return notify('Coordinates out of range.');
                return goto({name:coordinate(lat,lng),lat,lng,zoom:15});
            }
            const key = phase;
            notify('Searching…',0);
            try {
                const features = await send('search',query);
                if (key !== phase || disposed) return;
                notify('');
                results = features.map(place).filter(Boolean);
                if (results.length === 1) goto(results[0]);
                else showList(results,'Search Results');
            } catch {
                if (key === phase) notify('Search unavailable. Check your connection and try again.');
            }
        }
        function highlight(fix) {
            const {longitude:lng,latitude:lat,accuracy:meters} = fix;
            const scale = Math.cos(lat*Math.PI/180) * 40075017 / 512;
            const zoom = Math.min(15.5,Math.max(3,Math.log2(scale*100/Math.max(meters,1))));
            goto({lng,lat,zoom},false);
            const dot = document.createElement('div');
            dot.className = 'map-blue-dot';
            dot.setAttribute('aria-label','Current Location');
            dot.title = 'Current Location · ±' + Math.ceil(meters) + ' m';
            const ring = document.createElement('span');
            dot.appendChild(ring);
            blue?.remove();
            if (accuracy) map.off('zoom',accuracy);
            blue = new api.Marker({element:dot}).setLngLat([lng,lat]).addTo(map);
            accuracy = () => {
                const pixels = Math.min(2000,Math.max(20,2*meters*2**map.getZoom()/scale));
                ring.style.width = ring.style.height = pixels+'px';
            };
            map.on('zoom',accuracy);
            accuracy();
            notify(dot.title,2400);
        }
        async function findMe() {
            stopRequest();
            dismiss();
            const key = phase;
            locate.classList.add('finding');
            notify('Finding Location…',0);
            try {
                const fix = await send('locate');
                if (disposed || key !== phase) return;
                if (fix.error) return notify(failure[fix.error] || 'Location request cancelled.',7000);
                if (!map || Math.abs(fix.latitude)>85.05113) return notify('Location outside the available map.');
                highlight(fix);
            } catch {
                if (key === phase) notify(failure.unavailable);
            } finally {
                if (key === phase) locate.classList.remove('finding');
            }
        }
        async function start() {
            if (rebuilding) return;
            rebuilding = true;
            root.dataset.map = 'loading';
            locate.disabled = true;
            loaded = false;
            feedback.hidden = true;
            clearTimeout(watchdog);
            watchdog = setTimeout(failMap,16000);
            try {
                api = await loadRenderer();
                if (disposed) return;
                if (map) {
                    view = {center:map.getCenter(),zoom:map.getZoom()};
                    blue?.remove();
                    blue = null;
                    accuracy = null;
                    map.remove();
                }
                map = new api.Map({
                    container:$('.map-bed'), style:window.classicMapStyle(), ...view,
                    minZoom:-0.45, maxZoom:19, attributionControl:false, dragRotate:false,
                    touchPitch:false, pitchWithRotate:false, keyboard:true, fadeDuration:150,
                    canvasContextAttributes:{preserveDrawingBuffer:true}
                });
                map.touchZoomRotate.disableRotation();
                locate.disabled = false;
                map.on('error',e => {
                    root.dataset.issue = String(e.error?.message || 'Tile error').slice(0,200);
                    if (!loaded && !e.tile && !e.sourceId) failMap();
                    else if (loaded && e.tile && !map.areTilesLoaded()) failMap();
                });
                map.on('idle',() => {
                    if (disposed || !map.isSourceLoaded('planet') || !map.areTilesLoaded()) return;
                    if (!map.querySourceFeatures('planet',{sourceLayer:'water'}).length &&
                        !map.querySourceFeatures('planet',{sourceLayer:'transportation'}).length &&
                        !map.querySourceFeatures('planet',{sourceLayer:'landcover'}).length &&
                        !map.querySourceFeatures('planet',{sourceLayer:'place'}).length) return;
                    loaded = true;
                    clearTimeout(watchdog);
                    feedback.hidden = true;
                    root.dataset.map = 'ready';
                });
                map.on('click',() => {
                    search.blur();
                    const label = $('.map-bubble');
                    if (label) label.hidden = true;
                });
                map.on('moveend',() => {
                    root.dataset.zoom = map.getZoom().toFixed(2);
                });
                pinAt(destination,false);
            } catch (error) {
                root.dataset.issue = error.message;
                failMap();
            } finally { rebuilding = false; }
        }
        $('.map-go').onclick = submit;
        $('.map-book').onclick = () => { stopRequest(); dismiss(); showList(bookmarks,'Bookmarks'); };
        $('.map-list-title button').onclick = dismiss;
        search.oninput = () => { stopRequest(); notify(''); overlay.hidden = true; };
        search.onkeydown = e => {
            if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); }
            if (e.key === 'Escape') { e.stopPropagation(); dismiss(); }
        };
        locate.onclick = e => { if (e.isTrusted) findMe(); };
        feedback.onclick = start;
        $('.map-zoom button:first-child').onclick = () => { dismiss(); map?.zoomOut(); };
        $('.map-zoom button:last-child').onclick = () => { dismiss(); map?.zoomIn(); };
        $('.map-fold').onclick = () => {
            dismiss();
            sheet.hidden = false;
            $('[data-action=list]').disabled = results.length === 0;
        };
        sheet.onclick = e => {
            const key = e.target.closest('[data-action]')?.dataset.action;
            if (!key && e.target !== sheet) return;
            dismiss();
            if (key === 'world') goto({lng:10,lat:0,zoom:-0.45},false);
            if (key === 'list') showList(results,'Search Results');
            if (key === 'pin' && map) {
                const {lat,lng} = map.getCenter().wrap();
                pinAt({lng,lat,name:'Dropped Pin'});
                search.value = coordinate(lat,lng);
            }
        };
        function suspend() { stopRequest(); notify(''); }
        document.addEventListener('mapsuspend',suspend);
        start();
        return () => {
            disposed = true;
            document.removeEventListener('mapsuspend',suspend);
            stopRequest();
            clearTimeout(timer);
            clearTimeout(watchdog);
            map?.remove();
            root.remove();
        };
    };
})();
