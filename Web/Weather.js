// Forecast dates and times are local to the city, independent of the Mac's time zone.
(() => {
  'use strict';
  const defaults = [
    {id:'cupertino',name:'Cupertino',admin1:'California',country:'United States',latitude:37.323,longitude:-122.032},
    {id:'new-york',name:'New York',admin1:'New York',country:'United States',latitude:40.713,longitude:-74.006},
    {id:'hong-kong',name:'Hong Kong',admin1:'',country:'Hong Kong',latitude:22.32,longitude:114.17}
  ];
  const local = {id:'local',name:'Local Weather'};
  const ageLimit = 15 * 60 * 1000;
  const active = new Map(), reports = new Map(), errors = new Map(), graphics = new Map();
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('ios5.' + key)) ?? fallback; }
    catch { return fallback; }
  };
  function write(key, value) {
    try { localStorage.setItem('ios5.' + key,JSON.stringify(value)); }
    catch { /* The current session still works when storage is full. */ }
  }
  function validCity(c) {
    return typeof c?.name === 'string' && typeof c.id === 'string' && c.id !== 'local' &&
      Number.isFinite(c.latitude) && Number.isFinite(c.longitude) &&
      Math.abs(c.latitude) <= 90 && Math.abs(c.longitude) <= 180;
  }
  const preferences = read('weather', {});
  const legacy = defaults[read('weatherCity',0)] || defaults[0];
  let enabled = preferences.local === true;
  let cities = Array.isArray(preferences.cities) ? preferences.cities.filter(validCity).slice(0,10) : defaults;
  if (!enabled && !cities.length) cities = defaults;
  let metric = preferences.metric ?? read('metric',false);
  let selected = preferences.selected || legacy.id;
  const places = () => enabled ? [local,...cities] : cities;
  const current = () => places().find(c => c.id === selected) || places()[0];
  selected = current().id;
  const save = () => write('weather',{cities,metric,selected,local:enabled});
  // Keep the last successful forecast for named cities. Never persist the local fix or its forecast.
  const storeForecasts = () => write('forecasts',cities.map(c => reports.get(c.id)).filter(Boolean));
  const saved = read('forecasts',[]);
  if (Array.isArray(saved)) for (const report of saved) {
    if (cities.some(c => c.id === report?.id) && report?.data?.daily?.time?.length === 6 &&
        report.data.hourly?.time?.length === 144 && report.data.current &&
        Date.now() - report.updated < 48 * 60 * 60 * 1000) reports.set(report.id,report);
  }

  let draw, widget, expanded = false, locating = false, locationVersion = 0;
  const send = (action, body = {}) => window.webkit.messageHandlers.weather.postMessage({action,...body});
  const mapMessage = action => window.webkit.messageHandlers.maps.postMessage({action});
  const temp = value => Number.isFinite(value) ? Math.round(metric ? value : value * 1.8 + 32) : '–';
  const weekday = (date,short=false) => new Date(date+'T12:00:00Z').toLocaleDateString('en-US',
    {weekday:short?'short':'long',timeZone:'UTC'});
  function clock(time, minutes=false) {
    if (!time) return '–';
    const hour = Number(time.slice(11,13));
    if (PhoneUI.settings.clock24) return time.slice(11,minutes?16:13) + (minutes?'':':00');
    return (hour%12 || 12) + (minutes?time.slice(13,16):'') + (hour<12?' AM':' PM');
  }
  function condition(code, day = true) {
    if (!Number.isFinite(code)) return 'Unavailable';
    if (code === 0) return day ? 'Sunny' : 'Clear';
    if (code === 1) return day ? 'Mostly Sunny' : 'Mostly Clear';
    if (code === 2) return 'Partly Cloudy';
    if (code === 3) return 'Cloudy';
    if (code <= 48) return 'Fog';
    if (code <= 55) return 'Drizzle';
    if (code <= 57 || code === 66 || code === 67) return 'Freezing Rain';
    if (code <= 65) return code === 65 ? 'Heavy Rain' : 'Rain';
    if (code <= 77) return 'Snow';
    if (code <= 82) return 'Showers';
    if (code <= 86) return 'Snow Showers';
    return 'Thunderstorms';
  }
  function symbol(code, day=true) {
    if (!Number.isFinite(code)) return '<span class="wx-symbol"></span>';
    const key = code + '-' + day;
    if (!graphics.has(key)) {
      graphics.set(key, 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(weatherArt(code,day)));
    }
    return '<img class="wx-symbol" alt="'+condition(code,day)+'" draggable="false" src="'+graphics.get(key)+'">';
  }
  function updated(date) {
    const d = new Date(date);
    return d.toLocaleDateString('en-US',{year:'2-digit',month:'numeric',day:'numeric'}) + ' ' +
      d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hourCycle:PhoneUI.settings.clock24?'h23':'h12'});
  }

  async function search(query) {
    const results = await send('search',{query});
    return results.map(c => ({
      id:'geo-'+c.id, name:c.name, admin1:c.admin1 || '', country:c.country || '',
      latitude:c.latitude,longitude:c.longitude
    })).filter(validCity);
  }
  async function locate() {
    const version = ++locationVersion;
    locating = true;
    try {
      const fix = await mapMessage('locate');
      if (version !== locationVersion) throw Error('Location request cancelled.');
      if (fix.error) throw Error({
        denied:'Allow iPhone 4 in System Settings → Privacy & Security → Location Services.',
        restricted:'Location Services are restricted on this Mac.',
        cancelled:'Location request cancelled.',
        timedOut:'Location timed out. Check Wi-Fi and try again.'
      }[fix.error] || 'Location unavailable. Check Wi-Fi and Location Services.');
      local.latitude = Math.round(fix.latitude * 100) / 100;
      local.longitude = Math.round(fix.longitude * 100) / 100;
      local.time = Date.now();
      local.label = '';
      // Resolve the place name separately so a failed lookup never blocks the forecast.
      send('locality',{latitude:local.latitude,longitude:local.longitude}).then(name => {
        if (version !== locationVersion || !name) return;
        local.label = name;
        const label = document.querySelector('.wx-title small');
        if (selected === 'local' && label) label.textContent = name;
      }).catch(() => {});
    } finally { if (version === locationVersion) locating = false; }
  }
  function suspend() {
    if (!locating) return;
    locating = false;
    locationVersion++;
    mapMessage('close').catch(() => {});
  }
  function invalidate() {
    paintWidget();
    draw?.();
  }
  async function refresh(city, force=false, direction=0) {
    const {id} = city;
    const previous = reports.get(id);
    if (active.has(id) || (!force && previous && Date.now()-previous.updated < ageLimit)) return;
    const token = {};
    active.set(id,token);
    errors.delete(id);
    if (selected === id) { paintWidget(); draw?.(direction); }
    try {
      if (id === 'local' && (force || !local.time || Date.now()-local.time >= ageLimit)) {
        try { await locate(); }
        catch (error) {
          if (active.get(id) === token) errors.set(id,error.message);
          return;
        }
      }
      if (active.get(id) !== token) return;
      const data = await send('forecast',{latitude:city.latitude,longitude:city.longitude});
      if (active.get(id) !== token) return;
      reports.set(id,{id,updated:Date.now(),data});
      if (id !== 'local') storeForecasts();
    } catch {
      if (active.get(id) === token) errors.set(id,'Weather Unavailable');
    } finally {
      if (active.get(id) === token) {
        active.delete(id);
        if (selected === id) invalidate();
      }
    }
  }

  function paintWidget() {
    if (!widget) return;
    const {id,name} = current();
    const data = reports.get(id)?.data;
    const now = data?.current, days = data?.daily;
    widget.setAttribute('aria-label', name + ' weather');
    widget.classList.toggle('wx-week', expanded && !!data);
    if (expanded && data) {
      widget.innerHTML = days.time.map((date,i) =>
        '<span><strong>'+weekday(date,true)+'</strong><small>'+temp(days.temperature_2m_max[i])+'/'+
        temp(days.temperature_2m_min[i])+'</small>'+symbol(days.weather_code[i])+'</span>').join('');
    } else {
      widget.innerHTML = symbol(now?.weather_code,!!now?.is_day) +
        '<span class="wx-summary"><strong></strong><small></small></span>' +
        (days ? '<span class="wx-hilo">H:<b>'+temp(days.temperature_2m_max[0])+'°</b><br>L:<b>'+
          temp(days.temperature_2m_min[0])+'°</b></span>' : '') +
        '<span class="wx-degrees">'+temp(now?.temperature_2m)+'°</span><small class="wx-credit">Open-Meteo</small>';
      widget.querySelector('strong').textContent = id === 'local' && local.label ? local.label : name;
      widget.querySelector('small').textContent = now ? condition(now.weather_code,!!now.is_day) :
        errors.has(id) ? 'Weather Unavailable' : active.has(id) ? 'Updating…' : 'Open Weather';
    }
  }
  function attachWidget(element, launch) {
    widget = element;
    let start, blockClick = false, wheelUntil = 0;
    const toggle = () => {
      expanded = !expanded;
      paintWidget();
      widget.animate([{opacity:.3,transform:'translateX('+(expanded?32:-32)+'px)'},{opacity:1,transform:'none'}],180);
    };
    widget.onpointerdown = e => {
      start = {x:e.clientX,y:e.clientY};
      blockClick = false;
      if (e.isTrusted) widget.setPointerCapture(e.pointerId);
    };
    widget.onpointerup = e => {
      if (!start) return;
      const dx = e.clientX-start.x, dy = e.clientY-start.y;
      blockClick = Math.hypot(dx,dy)>8;
      if (Math.abs(dx)>25 && Math.abs(dx)>Math.abs(dy)) toggle();
      else if (dy < -35) PhoneUI.home();
      start = null;
    };
    widget.onpointercancel = () => { start = null; };
    widget.onwheel = e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (performance.now()>wheelUntil) toggle();
      wheelUntil = performance.now()+200;
    };
    widget.onclick = e => { if (!blockClick || !e.detail) launch(); };
    paintWidget();
  }

  function dailyRow(days, i) {
    const hi = temp(days.temperature_2m_max[i]), lo = temp(days.temperature_2m_min[i]);
    const digits = Math.max(String(hi).length,String(lo).length);
    return '<button class="wx-day" data-day="'+i+'" data-digits="'+digits+'"><strong>'+
      weekday(days.time[i]).toUpperCase()+'</strong>'+symbol(days.weather_code[i])+
      '<b>'+hi+'°</b><b>'+lo+'°</b></button>';
  }
  function hourlyRows(data, index) {
    const h = data.hourly;
    const first = index ? h.time.indexOf(data.daily.time[index]+'T00:00') :
      h.time.findIndex(t => t > data.current.time);
    return h.time.slice(first,first+24).map((time,i) => {
      const n = first+i;
      const probability = h.precipitation_probability[n];
      const chance = Number.isFinite(probability) && probability > 0 ? probability+'%' : '';
      return '<div class="wx-hour"><strong>'+clock(time)+'</strong>'+symbol(h.weather_code[n],!!h.is_day[n])+
        '<small>'+chance+'</small><b>'+temp(h.temperature_2m[n])+'°</b></div>';
    }).join('');
  }

  function details(data) {
    const {current:c,daily:d} = data;
    const speed = Math.round(c.wind_speed_10m * (metric?1:0.62137));
    const direction = ['N','NE','E','SE','S','SW','W','NW'][Math.round(c.wind_direction_10m/45)%8];
    return '<button class="wx-details" aria-label="Close weather details"><strong>'+condition(c.weather_code,!!c.is_day)+
      '</strong><span>Feels Like <b>'+temp(c.apparent_temperature)+'°</b></span><span>Humidity <b>'+c.relative_humidity_2m+
      '%</b></span><span>Wind <b>'+direction+' '+speed+(metric?' km/h':' mph')+'</b></span><span>Pressure <b>'+
      Math.round(c.surface_pressure)+' hPa</b></span><span>Sunrise <b>'+clock(d.sunrise[0],true)+
      '</b></span><span>Sunset <b>'+clock(d.sunset[0],true)+'</b></span></button>';
  }

  function open(root) {
    root.innerHTML = '<div class="wx-flipper"><div class="wx-front"></div><div class="wx-reverse" inert></div></div>';
    const front = root.querySelector('.wx-front'), back = root.querySelector('.wx-reverse');
    let hourly = -1, detail = false, editor, drag, blockClick = false, wheelUntil = 0;
    const $ = query => front.querySelector(query);
    function render(direction=0) {
      const city = current(), id = city.id;
      const record = reports.get(id), data = record?.data, now = data?.current;
      const pending = active.has(id), error = errors.get(id);
      const before = direction ? $('.wx-board') : null;
      const index = places().findIndex(c => c.id === id);
      const value = String(temp(now?.temperature_2m));
      const day = now ? !!now.is_day : true;
      front.dataset.status = pending ? 'loading' : error ? 'error' : data ? 'ready' : 'idle';
      const cloudy = now?.weather_code >= 3;
      const style = day ? (cloudy ? 'overcast' : 'day') : 'night';
      const status = pending ? 'Updating…' : error ? (data ? 'Offline · '+updated(record.updated)+' · Retry' : 'Tap to Retry') :
        data ? '<b>Updated</b> '+updated(record.updated) : '';
      let table = '';
      if (data) {
        if (detail) table = details(data);
        else if (hourly < 0) table = data.daily.time.map((_,i) => dailyRow(data.daily,i)).join('');
        else table = dailyRow(data.daily,hourly)+'<div class="wx-hours">'+hourlyRows(data,hourly)+'</div>';
      } else {
        table = '<button class="wx-empty"'+(pending?' disabled':'')+'><strong></strong><span></span></button>';
      }
      front.innerHTML =
        '<section class="wx-board '+style+'"><div class="wx-glass"></div>'+
          '<button class="wx-hero" aria-label="Current conditions">'+symbol(now?.weather_code,day)+'</button>'+
          '<div class="wx-title"><strong class="wx-name"></strong>'+
            (id === 'local'?'<small>Current Location</small>':'')+
            '<button class="wx-hourly" aria-expanded="'+(hourly>=0)+'"'+(data?'':' disabled')+'>Hourly</button></div>'+
          '<button class="wx-current" aria-label="Current temperature and details" data-digits="'+value.length+'">'+value+'<sup>°</sup></button>'+
          '<div class="wx-table">'+table+'</div>'+
          '<div class="wx-footer"><button class="wx-yahoo" aria-label="Yahoo Weather"><b>Y</b>!</button>'+
            '<button class="wx-update" aria-label="Update Weather"'+(pending?' disabled':'')+'>'+status+'</button>'+
            '<button class="wx-info" aria-label="Weather settings">i</button></div>'+
        '</section><div class="wx-pages"></div><button class="wx-provider">Open-Meteo</button>';
      $('.wx-name').textContent = city.name;
      if (id === 'local' && local.label) $('.wx-title small').textContent = local.label;
      const space = $('.wx-current').offsetWidth;
      $('.wx-title').style.width = Math.max(90,260-space)+'px';
      const name = $('.wx-name');
      for (let n = 20; n>12 && name.scrollWidth>name.clientWidth; n--) name.style.fontSize = (n-1)+'px';
      if (!data) {
        $('.wx-empty strong').textContent = error || 'Updating…';
        $('.wx-empty span').textContent = error ? 'Tap to Retry' : '';
      }
      if (hourly>=0 && data) $('.wx-hours').animate([{height:'0'},{height:'190px'}],230);
      places().forEach((place,i) => {
        const b = document.createElement('button');
        b.dataset.cityIndex = i;
        b.setAttribute('aria-label',place.name);
        b.setAttribute('aria-pressed',i === index);
        if (place.id === 'local') b.className = 'wx-local-dot';
        $('.wx-pages').append(b);
      });
      if (before) {
        before.inert = true;
        before.classList.add('wx-exiting');
        front.append(before);
        const x = direction*320;
        const tween = {duration:275,easing:'cubic-bezier(.2,.75,.35,1)'};
        $('.wx-board').animate([{transform:'translateX('+x+'px)'},{transform:'none'}],tween);
        before.animate([{transform:before.style.transform || 'none'},{transform:'translateX('+(-x)+'px)'}],tween)
          .finished.then(() => before.remove(),()=>before.remove());
      }
    }
    draw = render;
    function choose(i) {
      const list = places(), old = list.findIndex(c => c.id === selected);
      if (i<0 || i>=list.length || i===old) return;
      if (selected === 'local') suspend();
      selected = list[i].id;
      hourly = -1;
      detail = false;
      save();
      const direction = Math.sign(i-old);
      if (active.has(selected) || Date.now()-reports.get(selected)?.updated < ageLimit) {
        paintWidget();
        render(direction);
      } else refresh(current(),false,direction);
    }
    function showHours(i) {
      if (!reports.has(selected)) return;
      detail = false;
      hourly = hourly===i ? -1 : i;
      render();
    }
    function flip() {
      front.inert = true;
      back.inert = false;
      editor = window.openWeatherCities(back,{cities,metric,local:enabled,locate,search,done(result) {
        const dispose = editor;
        setTimeout(dispose, 250);
        editor = null;
        cities = result.cities;
        metric = result.metric;
        enabled = result.local;
        selected = result.selected || selected;
        selected = current().id;
        for (const id of [...reports.keys(),...active.keys()]) {
          if (!places().some(c => c.id === id)) { reports.delete(id); errors.delete(id); active.delete(id); }
        }
        if (!enabled) clearLocal();
        save();
        storeForecasts();
        detail = false;
        hourly = -1;
        front.inert = false;
        back.inert = true;
        root.classList.remove('wx-flipped');
        invalidate();
        refresh(current());
      }});
      root.classList.add('wx-flipped');
    }
    front.onclick = event => {
      if (blockClick && event.detail) return;
      const b = event.target.closest('button');
      if (!b) return;
      if (b.dataset.cityIndex !== undefined) choose(Number(b.dataset.cityIndex));
      else if (b.dataset.day !== undefined) showHours(Number(b.dataset.day));
      else if (b.matches('.wx-hourly')) showHours(hourly < 0 ? 0 : hourly);
      else if (b.matches('.wx-current,.wx-hero,.wx-details') && reports.has(selected)) {
        detail = !detail; hourly = -1; render();
      } else if (b.matches('.wx-info')) flip();
      else if (b.matches('.wx-update,.wx-empty')) refresh(current(),true);
      else if (b.matches('.wx-provider')) ExtraApps.browse('https://open-meteo.com/');
      else if (b.matches('.wx-yahoo')) ExtraApps.browse(selected === 'local' ? 'https://www.yahoo.com/weather/' :
        'https://search.yahoo.com/search?p='+encodeURIComponent(current().name+' '+current().country+' weather'));
    };

    // Keep the card attached to the pointer until the swipe crosses its threshold.
    front.onpointerdown = e => {
      blockClick = false;
      if (e.button !== 0) return;
      drag = {x:e.clientX,y:e.clientY,id:e.pointerId,start:performance.now(),
        target:e.target.closest('.wx-hours'), fromRow:e.target.closest('.wx-day')?.dataset.day};
      drag.top = drag.target?.scrollTop || 0;
    };
    front.onpointermove = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
      if (!drag.axis && Math.hypot(dx,dy)<6) return;
      if (!drag.axis) {
        drag.axis = Math.abs(dx)>Math.abs(dy)?'x':'y';
        if (e.isTrusted) front.setPointerCapture(e.pointerId);
      }
      blockClick = true;
      if (drag.axis==='x') {
        const i = places().findIndex(c => c.id === selected);
        const end = (i===0 && dx>0) || (i===places().length-1 && dx<0);
        $('.wx-board').style.transform = 'translateX('+ (end?dx/3:dx) +'px)';
      } else if (drag.target) drag.target.scrollTop = drag.top-dy;
    };
    front.onpointerup = front.onpointercancel = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
      const released = e.type === 'pointerup';
      if (drag.axis==='x') {
        const i = places().findIndex(c => c.id===selected);
        if (released && Math.abs(dx)>(performance.now()-drag.start<260 ? 20 : 70)) choose(i-Math.sign(dx));
        const board = $('.wx-board');
        if (board.style.transform) {
          board.style.transition = 'transform .24s ease-out';
          board.style.transform = '';
        }
      } else if (released && !drag.target && Math.abs(dy)>28) {
        if (dy>0 && hourly<0) showHours(Number(drag.fromRow || 0));
        else if (dy<0 && hourly>=0) showHours(hourly);
      }
      drag = null;
    };
    front.onwheel = e => {
      if (Math.abs(e.deltaX)<=Math.abs(e.deltaY) || !e.deltaX) return;
      e.preventDefault();
      if (performance.now()>wheelUntil) choose(places().findIndex(c => c.id===selected)+Math.sign(e.deltaX));
      wheelUntil = performance.now()+210;
    };
    const key = e => {
      if (editor || !root.closest('#app') || !document.querySelector('#lock').hidden ||
          document.querySelector('#device.notifications,#device.lifted')) return;
      if (e.key==='ArrowRight' || e.key==='ArrowLeft') {
        e.preventDefault();
        choose(places().findIndex(c => c.id===selected)+(e.key==='ArrowRight'?1:-1));
      }
    };
    document.addEventListener('keydown',key);
    const timer = setInterval(() => {
      if (!editor && !document.hidden && (selected !== 'local' || !errors.has(selected)) &&
          document.querySelector('#lock').hidden &&
          !document.querySelector('#device.notifications,#device.lifted')) refresh(current());
    },60000);
    render();
    refresh(current());
    return () => {
      clearInterval(timer);
      document.removeEventListener('keydown',key);
      draw = null;
      editor?.();
      suspend();
      if (!enabled) clearLocal();
      active.clear();
      send('close').catch(()=>{});
      root.remove();
    };
  }

  function clearLocal() {
    locationVersion++;
    delete local.time;
    delete local.latitude;
    delete local.longitude;
    delete local.label;
  }

  window.ClassicWeather = {open,attachWidget,suspend,refreshWidget() {
    expanded = false;
    paintWidget();
    if (selected !== 'local') refresh(current());
  }};
})();
