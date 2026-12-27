// These five apps use local sample data. No web requests or device sensors are needed.
(() => {
  'use strict';
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const button = (value, label, title = '', cls = '') =>
    `<button type="button" data-key="${value}" class="${cls}" ${title ? `aria-label="${title}"` : ''}>${label}</button>`;
  const glyph = path => `<svg width="25" height="25" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" fill-rule="evenodd" d="${path}"/></svg>`;
  const location = glyph('M1 12 22 2 12 23l-1-10z');
  const info = button('info', 'i', 'Information', 'ex-info');
  const settings = {
    get(name, fallback) {
      try { return JSON.parse(localStorage.getItem('ios5.' + name)) ?? fallback; }
      catch { return fallback; }
    },
    put(name, data) {
      try { localStorage.setItem('ios5.' + name, JSON.stringify(data)); }
      catch { /* A session without persistent storage still works. */ }
    }
  };
  function clicks(root, action) {
    root.onclick = event => {
      const item = event.target.closest('button[data-key]');
      if (item) action(item.dataset.key);
    };
  }

  // Weather
  const cities = [
    { name: 'Cupertino', now: 73, days: [
      ['sun', 76, 56], ['sun', 77, 55], ['partial', 74, 54], ['sun', 75, 57], ['sun', 78, 55], ['partial', 73, 53]
    ] },
    { name: 'New York', now: 62, days: [
      ['partial', 65, 53], ['rain', 61, 49], ['cloud', 64, 50], ['sun', 69, 54], ['partial', 67, 51], ['sun', 70, 56]
    ] },
    { name: 'Hong Kong', now: 79, days: [
      ['rain', 82, 72], ['rain', 81, 72], ['partial', 84, 75], ['partial', 83, 73], ['cloud', 81, 72], ['sun', 85, 77]
    ] }
  ];
  function weatherSymbol(type) {
    return `<span class="ex-sky ${type}">
      ${['sun','partial'].includes(type) ? '<i></i>' : ''}
      ${type !== 'sun' ? '<b></b>' : ''}
      ${type === 'rain' ? '<em></em>' : ''}
    </span>`;
  }
  function weather(root) {
    let city = settings.get('weatherCity', 0), metric = settings.get('metric', false);
    let selecting = false, hourly = false, start;
    const temp = f => Math.round(metric ? (f - 32) * 5 / 9 : f);
    const day = offset => {
      const date = new Date();
      date.setDate(date.getDate() + offset);
      return date.toLocaleDateString('en-US', { weekday:'short' }).toUpperCase();
    };
    function paint() {
      const { name, now, days } = cities[city];
      const [type, high, low] = days[0];
      root.innerHTML = `<div class="ex-weather-card ${type}">
        <button data-key="info" class="ex-current">
          <strong>${name}</strong><b>H:${temp(high)}° &nbsp; L:${temp(low)}°</b>
          <div>${weatherSymbol(type)}<span>${temp(now)}°</span></div>
        </button>
        ${button('hourly', `<b>${day(0)}</b> Today <span>Hourly ${hourly ? '▴' : '▾'}</span>`, '', 'ex-today')}
        <div class="ex-days">
        ${repeat(5, i => {
          const [symbol, hi, lo] = days[i+1];
          const h = (new Date().getHours()+1+i) % 24;
          return hourly
            ? `<div><b>${h%12 || 12} ${h<12 ? 'AM' : 'PM'}</b>${weatherSymbol(type)}<b>${temp(now-i)}°</b></div>`
            : `<div><b>${day(i+1)}</b>${weatherSymbol(symbol)}<b>${temp(hi)}°</b><b>${temp(lo)}°</b></div>`;
        })}
        </div>
      </div>
      <div class="ex-weather-foot">
        ${button('unit', metric ? '°C / °F' : '°F / °C', 'Change temperature unit')}
        <div>${repeat(3, i => button(i, '●', cities[i].name, i === city ? 'on' : ''))}</div>
        ${info}
      </div>
      ${selecting ? `<div class="ex-cities"><strong>Weather</strong>
        ${cities.map(({name, now}, i) => button(i, name + '<span>' + temp(now) + '°</span>')).join('')}
        <div>${button('unit', metric ? 'Use Fahrenheit' : 'Use Celsius')}${button('info', 'Done')}</div>
        <small>Sample forecast</small></div>` : ''}`;
    }
    function select(i) {
      city = (i + cities.length) % cities.length;
      selecting = false;
      settings.put('weatherCity', city);
      paint();
    }
    clicks(root, key => {
      if (key === 'info') selecting = !selecting;
      else if (key === 'unit') { metric = !metric; settings.put('metric', metric); }
      else if (key === 'hourly') hourly = !hourly;
      else { select(Number(key)); return; }
      paint();
    });
    root.onpointerdown = e => { start = e.clientX; };
    root.onpointerup = e => {
      if (!selecting && Math.abs(e.clientX-start) > 45) select(city + Math.sign(start-e.clientX));
    };
    paint();
  }

  // Stocks
  const quotes = [
    ['AAPL','Apple Inc.',404.98,3.25], ['GOOG','Google Inc.',591.68,-2.84],
    ['YHOO','Yahoo! Inc.',16.17,0.21], ['MSFT','Microsoft Corp.',26.82,0.17],
    ['INTC','Intel Corp.',23.45,-0.31], ['ORCL','Oracle Corp.',31.08,0.42]
  ];
  const periods = ['1d','5d','1m','3m','6m','1y','2y'];
  function chart(index, period) {
    const [, , price, change] = quotes[index];
    const variation = price * (period+1) * 0.009;
    const series = Array.from({length:84}, (_, i) =>
      Math.sin(i*0.13+index) + 0.64*Math.cos(i*0.39+period) + 0.3*Math.sin(i*1.7) +
      0.2*Math.sin(i*7.6+index) + i*0.025*Math.sign(change));
    const min = Math.min(...series), range = Math.max(...series)-min;
    const points = series.map((v,i) => (i*3) + ',' + (89 - (v-min)/range*82).toFixed(2)).join(' ');
    const highest = price + (Math.max(...series)-series.at(-1)) * variation;
    return `<svg viewBox="0 0 300 97">
      <defs><linearGradient id="ex-line" x2="0%" y2="100%"><stop stop-color="#4dabea"/><stop offset="1" stop-color="#184177" stop-opacity=".25"/></linearGradient></defs>
      <rect width="249" height="96" fill="#0c1c2e"/>
      ${repeat(5,i => `<path d="M0 ${i*24}h249 M${i*62.25} 0v96" stroke="#465968" stroke-width=".8"/>
        <text x="297" y="${9+i*21}" text-anchor="end" fill="white" font-size="10">${(highest-variation*range*i/4).toFixed(2)}</text>`)}
      <polygon fill="url(#ex-line)" points="0,96 ${points} 249,96"/>
      <polyline fill="none" stroke="#93d9ff" stroke-width="1.5" points="${points}"/>
    </svg>`;
  }
  function stocks(root) {
    let selected = 0, range = 0, percent = false, summary = false;
    function paint() {
      const [, name, price, change] = quotes[selected];
      root.innerHTML = quotes.map(([symbol,,value,delta], i) => {
        const amount = percent ? (delta*100/(value-delta)).toFixed(2)+'%' : delta.toFixed(2);
        return `<div class="ex-stock-row ${selected === i ? 'on' : ''}">
          ${button(i, `<b>${symbol}</b>${value.toFixed(2)}`)}
          ${button('change', (delta>0?'+':'')+amount, 'Toggle percentage', delta > 0 ? 'gain' : 'loss')}
        </div>`;
      }).join('') + `<div class="ex-stock-panel"><strong>${name}</strong>
        ${summary ? `<div class="ex-stock-summary">${['Prev Close','Open','High','Low'].map((label, i) =>
          `<div>${label}<b>${[price-change,price-change*.9,price*1.025,price*.974][i].toFixed(2)}</b></div>`).join('')}</div>`
          : `<div>${periods.map((period,i) => button(period,period,'',i === range ? 'on' : '')).join('')}</div>
          ${chart(selected,range)}`}
        </div>
        <div class="ex-stock-foot">Sample quotes ${button('panel', summary ? 'Chart' : 'Summary')}</div>`;
    }
    clicks(root, key => {
      if (key === 'change') percent = !percent;
      else if (key === 'panel') summary = !summary;
      else if (periods.includes(key)) range = periods.indexOf(key);
      else selected = Number(key);
      paint();
    });
    paint();
  }

  // Maps. The street plan is an original, illustrative neighborhood, not a navigation source.
  const landmarks = [
    ['Infinite Loop', 481, 487], ['Memorial Park', 290, 591],
    ['Cupertino', 407, 662], ['Creekside Park', 679, 610], ['Homestead Rd', 500, 304]
  ];
  function neighborhood() {
    const road = (path, width = 6, color = 'white') =>
      `<path d="${path}" fill="none" stroke="#c8bfa9" stroke-width="${width+1.6}"/>
       <path d="${path}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
    const sign = (name, x, y, rotate = 0, fill = '#66615c', size = 10) =>
      `<text transform="translate(${x} ${y}) rotate(${rotate})" fill="${fill}" stroke="#fff" stroke-width="2.3" paint-order="stroke" text-anchor="middle" font-size="${size}">${name}</text>`;
    return `<svg width="960" height="960" viewBox="0 0 960 960">
      <defs>
        <pattern id="ex-blocks" width="134" height="107" x="1" y="11" patternUnits="userSpaceOnUse">
          <rect width="134" height="107" fill="#eee9df"/>
          ${repeat(4,i => `<rect x="${i*33+3}" y="7" rx="2" width="27" height="92" fill="#e5e0d5"/>
            <path d="M${i*33} 0v107" stroke="white" stroke-width="5"/>`)}
          <path d="M0 3h134 M0 65h134" stroke="white" stroke-width="6"/>
        </pattern>
      </defs>
      <rect width="960" height="960" fill="url(#ex-blocks)"/>
      <path d="M424 397h126v147H424zM240 513h111v134H240zM598 369h100v89H598zM615 496h13v168h-13z" fill="#f6f2ea"/>
      <path d="M222 500h117v139H222zM643 534h87v96h-87zM540 210h90v78h-90zM594 384h64v68h-64z" fill="#bbdea0"/>
      <path d="M634 0Q651 171 675 250T620 445Q577 495 628 530T644 650T700 786T704 960" fill="none" stroke="#b6d990" stroke-width="14"/>
      <path d="M634 0Q651 171 675 250T620 445Q577 495 628 530T644 650T700 786T704 960" fill="none" stroke="#87c6ed" stroke-width="6"/>
      ${road('M200 0V960 M0 304h960 M0 657h960 M740 0V960', 12, '#fff1a1')}
      ${road('M0 545h553V370 M553 545v415 M0 495h422 M240 495v162 M553 469h407', 9)}
      ${road('M410 544h10Q430 544 430 529V451Q430 425 456 425H504Q531 425 531 451V519Q531 545 512 545', 8)}
      <rect x="459" y="455" width="43" height="59" rx="11" fill="#cee4b5"/>
      ${repeat(6, i => `<path d="M0 -9H13V5H7V10H0Z" transform="translate(${i<3?439:522} ${451+i%3*32}) rotate(${i<3?0:180})" fill="#d9d6cc"/>`)}
      ${road('M400 0V960', 14, '#fdefa5')}
      ${road('M400 418Q400 383 356 383H310 M400 334Q400 368 445 366L521 358 M395 335C393 377 456 360 420 333Q400 320 408 374', 5, '#ffe294')}
      ${road('M-5 392Q249 402 393 375T664 348Q750 340 965 250', 17, '#f6ca61')}
      <path d="M-5 392Q249 402 393 375T664 348Q750 340 965 250" fill="none" stroke="white" stroke-width="2"/>
      <g transform="translate(465 364)"><path d="M-14-12Q0-8 14-12V0Q14 10 0 15Q-14 10-14 0z" fill="#3f6caa" stroke="#fff" stroke-width="2"/>
        <path d="M-13-11Q0-7 13-11v6h-26z" fill="#dc4940"/><text y="5" fill="#fff" text-anchor="middle" font-size="11" font-weight="bold">280</text></g>
      ${sign('N De Anza Blvd',403,470,-90)}${sign('Homestead Rd',493,308)}
      ${sign('Mariani Ave',475,548)}${sign('N  Wolfe Rd',743,440,-90)}
      ${sign('Infinite Loop',484,430)}${sign('Bandley Dr',339,452,-90)}
      ${sign('Stevens Creek Blvd',477,661)}${sign('N  Tantau Ave',556,607,-90)}
      ${sign('Cupertino',416,632,0,'#443d3b',19)}
      ${landmarks.filter(([name]) => name.includes('Park')).map(([name,x,y]) => sign(name,x,y,0,'#477438',12)).join('')}
    </svg>`;
  }
  function maps(root) {
    root.innerHTML = `<div class="ex-bar ex-search">
        <input aria-label="Search map" type="search" placeholder="Search" autocomplete="off">
        ${button('list', 'Places', '', 'ex-blue')}
      </div>
      <div class="ex-map"><div class="ex-streets">${neighborhood()}</div>
        <div class="ex-pin">${button('pin','', 'Show place')}<span></span></div>
        <small>Illustrated map</small>
      </div>
      <div class="ex-bar ex-mapbar">
        ${button('locate',location,'Center map')}
        ${button('out','−','Zoom out','ex-blue')}${button('in','+','Zoom in','ex-blue')}
        ${button('reset','Reset','','ex-blue')}
      </div>
      <div class="ex-places" hidden></div>`;
    const area = root.querySelector('.ex-map');
    const streets = root.querySelector('.ex-streets'), pin = root.querySelector('.ex-pin');
    const list = root.querySelector('.ex-places'), search = root.querySelector('input');
    let x, y, zoom, place, drag;
    function paint() {
      x = clamp(x, 320 - 960*zoom, 0);
      y = clamp(y, 372 - 960*zoom, 0);
      streets.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
      const [name, px, py] = landmarks[place];
      pin.style.transform = `translate(${x+px*zoom}px,${y+py*zoom}px)`;
      pin.querySelector('span').textContent = name;
    }
    function focus(i) {
      place = i;
      const [,px,py] = landmarks[i];
      x = 160 - px*zoom;
      y = 195 - py*zoom;
      list.hidden = true;
      search.value = '';
      search.blur();
      pin.querySelector('span').hidden = i === 0;
      paint();
    }
    function magnify(factor, cx = 160, cy = 186) {
      const next = clamp(zoom*factor, .56, 2.5);
      x = cx - (cx-x)*next/zoom;
      y = cy - (cy-y)*next/zoom;
      zoom = next;
      paint();
    }
    function showPlaces() {
      list.hidden = false;
      list.innerHTML = landmarks.map(([name], i) => name.toLowerCase().includes(search.value.trim().toLowerCase())
        ? button(i,name) : '').join('') || '<p>No matching places</p>';
    }
    area.onpointerdown = e => {
      if (e.target.closest('.ex-pin')) return;
      area.setPointerCapture(e.pointerId);
      drag = {x: e.clientX-x, y: e.clientY-y};
    };
    area.onpointermove = e => {
      if (!drag) return;
      x = e.clientX-drag.x;
      y = e.clientY-drag.y;
      paint();
    };
    area.onpointerup = area.onpointercancel = () => { drag = null; };
    area.onwheel = e => {
      e.preventDefault();
      const rect = area.getBoundingClientRect();
      magnify(Math.exp(-e.deltaY/400), e.clientX-rect.left, e.clientY-rect.top);
    };
    area.ondblclick = () => magnify(1.35);
    search.onfocus = search.oninput = showPlaces;
    search.onkeydown = e => {
      if (e.key === 'Enter') list.querySelector('button')?.click();
      if (e.key === 'Escape') { list.hidden = true; search.blur(); }
    };
    clicks(root, key => {
      if (key === 'in') magnify(1.35);
      else if (key === 'out') magnify(1/1.35);
      else if (key === 'reset') { zoom = 1; focus(0); }
      else if (key === 'locate') focus(0);
      else if (key === 'list') { if (list.hidden) showPlaces(); else list.hidden = true; }
      else if (key === 'pin') {
        const label = pin.querySelector('span');
        label.hidden = !label.hidden;
      } else focus(Number(key));
    });
    zoom = 1;
    focus(0);
  }

  // Compass
  const cardinal = ['N','NE','E','SE','S','SW','W','NW'];
  function compass(root) {
    root.innerHTML = `<div class="ex-compass">
      <div class="ex-brass"><div class="ex-dial" role="slider" tabindex="0" aria-label="Compass heading" aria-valuemin="0" aria-valuemax="359">
        <svg viewBox="-140 -140 280 280">
          ${repeat(180, i => `<path transform="rotate(${i*2})" d="M0 -134v${i%5 ? 6 : 13}" stroke="#523619" stroke-width="${i%5?1:1.7}"/>`)}
          ${repeat(12,i => `<text transform="rotate(${30*i})" y="-106" text-anchor="middle" font-size="13" font-family="Georgia" fill="#573a20">${i*30}</text>`)}
          <circle r="100" fill="none" stroke="#73552f"/>
          ${repeat(8, i => `<g transform="rotate(${i*45})">
            <text y="-76" text-anchor="middle" font-family="Georgia" font-weight="bold" fill="${i ? '#432409' : '#b71711'}" font-size="${i%2 ? 15 : 25}">${cardinal[i]}</text>
          </g>`)}
          ${repeat(8, i => {
            const a = i%2 ? 52 : 74;
            return `<g transform="rotate(${45*i})"><path d="M0 -${a}L12-12 0 0z" fill="${i ? '#422d15' : '#ae2512'}"/><path d="M0 -${a}L-12-12 0 0z" fill="${i ? '#b49b6c' : '#e77456'}"/></g>`;
          })}
        </svg>
      </div></div><output></output>
      <div class="ex-coordinates">37°19′55″ N &nbsp; 122°1′46″ W</div>
      ${button('north',location,'Reset heading')}${info}
    </div>`;
    const dial = root.querySelector('.ex-dial'), output = root.querySelector('output');
    let heading = 315, drag = null, showingInfo = false;
    const angle = e => {
      const box = dial.getBoundingClientRect();
      return Math.atan2(e.clientY-box.top-box.height/2,e.clientX-box.left-box.width/2)*180/Math.PI;
    };
    function paint() {
      const h = ((Math.round(heading)%360)+360)%360;
      dial.style.transform = 'rotate(' + -heading + 'deg)';
      dial.setAttribute('aria-valuenow', h);
      output.value = h + '° ' + cardinal[Math.round(h/45)%8];
    }
    dial.onpointerdown = e => { drag = heading + angle(e); dial.setPointerCapture(e.pointerId); };
    dial.onpointermove = e => { if (drag !== null) { heading = drag-angle(e); paint(); } };
    dial.onpointerup = dial.onpointercancel = () => { drag = null; };
    dial.onwheel = e => { e.preventDefault(); heading += e.deltaY/3; paint(); };
    dial.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        heading += e.key === 'ArrowLeft' ? -5 : 5;
        paint();
      }
    };
    clicks(root, key => {
      if (key === 'north') { heading = 0; paint(); }
      if (key === 'info') {
        showingInfo = !showingInfo;
        root.querySelector('.ex-coordinates').textContent = showingInfo
          ? 'Drag the dial to set a heading' : '37°19′55″ N    122°1′46″ W';
      }
    });
    paint();
  }

  // Safari renders a closed set of local pages. Typed addresses are looked up
  // as strings only, and no user input is assigned to HTML or a navigation URL.
  function safari(root) {
    const sites = [
      ['Cupertino Gazette','gazette.test','Local news from the valley',
        'A park for everyone', 'A new trail opens at Memorial Park this Saturday. Bring a picnic and join the morning walk at the east gate at 10 a.m.'],
      ['Trail Guide','trails.test','Field notes from the coast',
        'Above the tree line', 'The ridge catches the first light. A short path leads through redwoods to a quiet lookout over the bay.'],
      ['Night Sky','night.test','The astronomy club',
        'An evening under the stars', 'Meet at the observatory on Friday for an evening of stargazing. The club will provide telescopes and star charts.']
    ];
    const blank = { title:'Untitled', address:'about:blank', content:'' };
    const links = (items = sites) => items.map(site =>
      button('site-'+sites.indexOf(site), site[0] + '<span>›</span>')).join('');
    const page = i => {
      const [title,address,subtitle,headline,article] = sites[i];
      return {title, address, content:`<article class="site-${i}">
        <header>${title}</header><small>${subtitle}</small><div class="ex-scene"></div>
        <h2>${headline}</h2><p>${article}</p>
        <div class="ex-links">${links(sites.filter(site => site[1] !== address))}</div>
      </article>`};
    };
    const newTab = content => ({ history:[content], at:0 });
    const tabs = [newTab(page(0))];
    let index = 0;
    let favorites = settings.get('safariFavorites',sites.map(site=>site[1]));
    const tab = () => tabs[index];
    const current = () => tab().history[tab().at];
    const saved = () => sites.filter(site => favorites.includes(site[1]));
    const icons = {
      back:glyph('M18 3v18L4 12z'), next:glyph('M6 3v18l14-9z'),
      share:glyph('M1 7h7L6 9H3v11h16v-7l2-2v11H1zM5 16q1-10 10-11V1l8 6-8 6V9Q9 9 5 16'),
      book:glyph('M1 4q6-2 11 1 5-3 11-1v16q-6-2-11 1-5-3-11-1zm2 2v11q4-1 8 1V7Q7 5 3 6zm18 0q-4-1-8 1v11q4-2 8-1z')
    };
    function go(to) {
      tab().history.splice(++tab().at, Infinity, to);
      paint();
    }
    function search(query, isAddress) {
      const q = query.toLowerCase().trim().replace(/^https?:[/][/](www[.])?/, '').replace(/[/]$/, '');
      if (q === 'about:blank' || !q) return go(blank);
      const site = sites.findIndex(([,address]) => q === address);
      if (site !== -1) return go(page(site));
      const matches = sites.filter(item => item.some(field => field.toLowerCase().includes(q)));
      go({title:matches.length ? 'Search Results' : 'Offline', address:isAddress ? query : 'about:search',
        content:`<div class="ex-results"><b>${matches.length ? 'Search Results' : 'Page Not Found'}</b>
        ${matches.length ? '' : '<p>This offline browser can open the following sites.</p>'}
        <div class="ex-links">${links(matches.length ? matches : sites)}</div></div>`});
    }
    function sheet(title, markup) {
      root.querySelector('.ex-sheet')?.remove();
      const overlay = document.createElement('div');
      overlay.className = 'ex-sheet';
      overlay.innerHTML = `<div class="ex-bar"><b>${title}</b>${button('done','Done','','ex-blue')}</div>
        <div class="ex-links">${markup}</div>`;
      root.append(overlay);
    }
    function showTabs() {
      sheet('Pages', `${tabs.map((item,i) =>
        `<div>${button('tab-'+i, (item === tab() ? '✓ ' : '') + item.history[item.at].title)}
        ${button('close-'+i,'×','Close page')}</div>`).join('')}${button('new','+ New Page')}`);
    }
    function paint() {
      const cur = current();
      root.innerHTML = `<div class="ex-browser-top ex-search"><div>${cur.title}</div>
        <input type="text" aria-label="Address" placeholder="Go to this address" autocomplete="off" spellcheck="false">
        ${button('reload','↻','Reload')}<input type="search" aria-label="Search" placeholder="Search" autocomplete="off">
      </div><div class="ex-page">${cur.content}</div>
      <div class="ex-bar ex-browser-bar">
        ${button('back',icons.back,'Back')}${button('next',icons.next,'Forward')}
        ${button('share',icons.share,'Page actions')}${button('book',icons.book,'Bookmarks')}
        ${button('pages','<b>'+tabs.length+'</b>','Pages')}</div>`;
      root.querySelector('[data-key="back"]').disabled = tab().at === 0;
      root.querySelector('[data-key="next"]').disabled = tab().at === tab().history.length-1;
      const [address, query] = root.querySelectorAll('input');
      address.value = cur.address;
      for (const field of [address,query]) {
        field.onfocus = () => field.select();
        field.onkeydown = e => {
          if (e.key === 'Enter') { e.preventDefault(); search(field.value,field===address); }
          if (e.key === 'Escape') { field.value = field===address ? cur.address : ''; field.blur(); }
        };
      }
    }
    clicks(root, key => {
      const [action, arg] = key.split('-');
      switch (action) {
        case 'back': tab().at--; break;
        case 'next': tab().at++; break;
        case 'reload': break;
        case 'site': return go(page(Number(arg)));
        case 'pages': return showTabs();
        case 'new': index = tabs.push(newTab(blank))-1; break;
        case 'tab': index = Number(arg); break;
        case 'close':
          tabs.splice(Number(arg),1);
          if (index > Number(arg) || index === tabs.length) index = Math.max(index-1,0);
          if (!tabs.length) tabs.push(newTab(blank));
          break;
        case 'book': return sheet('Bookmarks',links(saved()) + button('all','All Offline Sites') + button('history','History'));
        case 'history': return sheet('History',tab().history.map((p,i) => button('visit-'+i, p.title)).reverse().join(''));
        case 'visit': tab().at = Number(arg); break;
        case 'all': return sheet('Offline Sites', links());
        case 'share': {
          const save = sites.some(site => site[1] === current().address)
            ? button('favorite', favorites.includes(current().address) ? 'Remove Bookmark' : 'Add Bookmark') : '';
          return sheet('Page', save + button('duplicate','Open in New Page') + button('all','All Offline Sites'));
        }
        case 'favorite':
          favorites = favorites.includes(current().address)
            ? favorites.filter(url => url !== current().address) : [...favorites, current().address];
          settings.put('safariFavorites',favorites);
          break;
        case 'duplicate': index = tabs.push(newTab(current()))-1; break;
        case 'done': root.querySelector('.ex-sheet')?.remove(); return;
      }
      paint();
    });
    paint();
  }

  const apps = { weather, stocks, maps, compass, safari };
  window.ExtraApps = {
    open(id, container) {
      const root = document.createElement('div');
      root.className = 'extras ' + id;
      container.replaceChildren(root);
      apps[id](root);
      return () => root.remove();
    }
  };
})();
