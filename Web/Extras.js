// Weather, Stocks and Compass use local sample data. Safari uses a native web view.
(() => {
  'use strict';
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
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

  // The native browser owns page content and navigation history. The local
  // shell keeps its toolbar, tab chooser and bookmarks outside that web view.
  function safari(root) {
    const icons = {
      back:glyph('M18 3v18L4 12z'), forward:glyph('M6 3v18l14-9z'),
      share:glyph('M1 7h7L6 9H3v11h16v-7l2-2v11H1zM5 16q1-10 10-11V1l8 6-8 6V9Q9 9 5 16'),
      book:glyph('M1 4q6-2 11 1 5-3 11-1v16q-6-2-11 1-5-3-11-1zm2 2v11q4-1 8 1V7Q7 5 3 6zm18 0q-4-1-8 1v11q4-2 8-1z'),
      reload:glyph('M18.5 4.5A10 10 0 1 0 22 13H19A7 7 0 1 1 16.3 6.7L13 10H22V1Z'),
      stop:glyph('M3 6L6 3 12 9 18 3 21 6 15 12 21 18 18 21 12 15 6 21 3 18 9 12Z'),
      globe:glyph('M12 1a11 11 0 1 0 .01 0M9 3.5 6 5 4 8l3 4 3 1 1 4 3 3 2-5 3-3-3-2-3 1-3-3 3-3Z')
    };
    root.innerHTML = `<div class="ex-browser-top">
      <div class="ex-page-title"></div>
      <div class="ex-location">
        <input type="text" aria-label="Address" placeholder="Go to this address" autocomplete="off" spellcheck="false">
        ${button('reload',icons.reload+icons.stop,'Reload')}
      </div>
      <input type="search" aria-label="Search" placeholder="Google" autocomplete="off" spellcheck="false">
      ${button('cancel','Cancel','Cancel','ex-cancel')}
    </div>
    <div class="ex-page"></div>
    <div class="ex-bar ex-browser-bar">
      ${button('back',icons.back,'Back')}${button('forward',icons.forward,'Forward')}
      ${button('share',icons.share,'Page actions')}${button('book',icons.book,'Bookmarks')}
      ${button('pages','<b>1</b>','Pages')}
    </div>
    <div class="ex-sheet" hidden></div>`;

    const $ = selector => root.querySelector(selector);
    const top = $('.ex-browser-top'), page = $('.ex-page'), sheet = $('.ex-sheet');
    const address = $('input[type=text]'), query = $('input[type=search]');
    const bridge = window.webkit?.messageHandlers?.browser;
    const remote = url => /^https?:\/\//i.test(url);
    const library = (key,fallback) => {
      const data = settings.get(key,fallback);
      return Array.isArray(data) ? data.filter(item => typeof item?.title==='string' && remote(item.url)) : fallback;
    };
    const bookmarks = library('bookmarks',[
      {title:'Apple',url:'https://www.apple.com/'},
      {title:'Wikipedia',url:'https://en.wikipedia.org/'},
      {title:'Google',url:'https://www.google.com/'},
      {title:'Yahoo!',url:'https://www.yahoo.com/'}
    ]);
    const reading = library('readingList',[]);
    let state = {index:0,tabs:[{title:'',url:''}],title:'',url:'',error:'',progress:0};
    let disposed=false, pendingCover=false, panel='', editing=false, draft=null;
    let carousel=null;
    const blank = () => !state.url || state.url==='about:blank';
    const title = item => !item.url || item.url==='about:blank' ? 'Untitled' : item.title || item.url;
    const displayURL = () => blank() ? '' : state.url.replace(/^https?:\/\//i,'');
    function node(tag,cls,text) {
      const el = document.createElement(tag);
      if (cls) el.className=cls;
      if (text!==undefined) el.textContent=text;
      return el;
    }
    function control(key,label,cls) {
      const el=node('button',cls,label);
      el.type='button';
      el.dataset.key=key;
      return el;
    }
    async function send(action,fields={}) {
      if (disposed && action!=='home') return false;
      try {
        return await bridge.postMessage({action,...fields});
      } catch {
        if (!disposed) $('.ex-page-title').textContent='Safari is unavailable';
        return false;
      }
    }
    function refresh() {
      const loading=!!state.loading;
      $('.ex-page-title').textContent=state.error ? 'Cannot Open Page' : loading && !state.title ? 'Loading…' : title(state);
      if (document.activeElement!==address) {
        address.value=displayURL();
        address.scrollLeft=0;
      }
      top.classList.toggle('loading',loading);
      const progress=loading ? Math.max(.04,Math.min(Number(state.progress)||0,1)) : 0;
      top.style.setProperty('--loaded',progress*100+'%');
      $('[data-key=back]').disabled=!state.canBack;
      $('[data-key=forward]').disabled=!state.canForward;
      $('[data-key=share]').disabled=!remote(state.url) || !!state.error;
      $('[data-key=reload]').disabled=!loading && blank();
      $('[data-key=reload]').setAttribute('aria-label',loading?'Stop Loading':'Reload');
      const count=$('[data-key=pages] b');
      count.textContent=state.tabs.length===1?'':String(state.tabs.length);
      count.parentElement.setAttribute('aria-label','Pages, '+state.tabs.length);
      page.replaceChildren();
      if (state.error) {
        page.append(node('strong',null,'Cannot Open Page'),node('p',null,state.error));
        if (!blank()) page.append(control('reload','Try Again','ex-retry'));
      } else if (blank() && !loading) {
        page.append(node('div','ex-start-title','Bookmarks'));
        if (bookmarks.length) page.append(rows(bookmarks,'visit'));
        else page.append(node('p',null,'Enter a web address or search above.'));
      }
    }

    function rows(list,action,allowEdit=false) {
      const box=node('div','ex-links');
      list.forEach((item,index)=>{
        const row=node('div','ex-web-row');
        const link=control(action+'-'+index,'','ex-site');
        const logo=node('span','ex-web-icon');
        logo.innerHTML=icons.globe;
        const labels=node('span','ex-web-label');
        labels.append(node('strong',null,title(item)));
        if (remote(item.url)) labels.append(node('small',null,item.url));
        link.append(logo,labels);
        row.append(link);
        if (editing && allowEdit) {
          const remove=control('remove-'+index,'','ex-web-remove');
          remove.setAttribute('aria-label','Remove');
          row.append(remove);
        }
        box.append(row);
      });
      return box;
    }

    function pages() {
      const deck=node('div','ex-deck');
      const strip=node('div','ex-strip');
      const dots=node('div','ex-tab-dots');
      const bar=node('div','ex-bar');
      const add=control('new','New Page','ex-blue');
      bar.append(add,control('done','Done','ex-blue'));
      deck.append(strip,dots);
      sheet.append(deck,bar);
      deck.tabIndex=-1;
      deck.focus({preventScroll:true});
      const clamp=i=>Math.max(0,Math.min(i,state.tabs.length-1));
      const stride=250;
      let selected=state.index, drag=null, wheelUntil=0;
      const thumbnails=state.tabs.map((_,index)=>send('preview',{index}));

      function position(offset=0) {
        strip.style.transform='translateX('+(offset-selected*stride)+'px)';
        [...strip.children].forEach((card,i)=>card.classList.toggle('current',i===selected));
        [...dots.children].forEach((dot,i)=>dot.setAttribute('aria-pressed',i===selected));
      }
      function pointTo(index) {
        selected=clamp(index);
        position();
        if (selected!==state.index) send('select',{index:selected});
      }
      function populate() {
        // Position the first frame synchronously. Only user gestures should
        // animate a move between tabs, even when opening on the last page.
        strip.classList.add('dragging');
        strip.replaceChildren();
        dots.replaceChildren();
        add.disabled=state.tabs.length>=8;
        state.tabs.forEach((item,index)=>{
          const card=node('div','ex-tab');
          const link=control('tab-'+index,'','ex-tab-view');
          const close=control('close-'+index,'','ex-tab-close');
          const dot=control('dot-'+index,'');
          link.setAttribute('aria-label',title(item));
          close.setAttribute('aria-label','Close page '+(index+1));
          dot.setAttribute('aria-label','Page '+(index+1));
          card.append(node('strong',null,title(item)),node('small',null,remote(item.url)?item.url:''),link,close);
          strip.append(card);
          dots.append(dot);
          if (!remote(item.url)) {
            const local=node('span','ex-mini-bookmarks');
            local.append(node('span','ex-start-title','Bookmarks'));
            for (const entry of bookmarks.slice(0,7)) {
              const row=node('span','ex-web-row');
              const logo=node('span','ex-web-icon');
              logo.innerHTML=icons.globe;
              const label=node('span','ex-web-label');
              label.append(node('strong',null,entry.title),node('small',null,entry.url));
              row.append(logo,label);
              local.append(row);
            }
            link.append(local);
          } else {
            const fallback=node('span','ex-tab-fallback',title(item));
            link.append(fallback);
            thumbnails[index]?.then(url=>{
              if (!link.isConnected || typeof url!=='string' || !url.startsWith('data:image/jpeg;base64,')) return;
              const image=new Image();
              image.alt='';
              image.onload=()=>link.replaceChildren(image);
              image.src=url;
            });
          }
        });
        selected=clamp(selected);
        position();
        strip.getBoundingClientRect();
        strip.classList.remove('dragging');
      }
      deck.onpointerdown=e=>{
        if (e.button!==0 || e.target.closest('.ex-tab-close,.ex-tab-dots')) return;
        drag={x:e.clientX,time:performance.now(),id:e.pointerId,moved:false};
      };
      deck.onpointermove=e=>{
        if (!drag || drag.id!==e.pointerId) return;
        let dx=e.clientX-drag.x;
        if (!drag.moved && Math.abs(dx)<5) return;
        if (!drag.moved) {
          drag.moved=true;
          if (e.isTrusted) deck.setPointerCapture(e.pointerId);
          strip.classList.add('dragging');
        }
        if ((selected===0 && dx>0) || (selected===state.tabs.length-1 && dx<0)) dx*=.35;
        position(dx);
      };
      deck.onpointerup=deck.onpointercancel=e=>{
        if (!drag || drag.id!==e.pointerId) return;
        const dx=e.clientX-drag.x;
        const threshold=performance.now()-drag.time<230 ? 17 : 55;
        strip.classList.remove('dragging');
        if (drag.moved) pointTo(selected-(e.type==='pointerup' && Math.abs(dx)>threshold ? Math.sign(dx) : 0));
        drag=null;
      };
      deck.onwheel=e=>{
        if (Math.abs(e.deltaX)<Math.abs(e.deltaY) || !e.deltaX) return;
        e.preventDefault();
        if (performance.now()>wheelUntil) pointTo(selected+Math.sign(e.deltaX));
        wheelUntil=performance.now()+180;
      };
      populate();
      return {
        pointTo,
        step:direction=>pointTo(selected+direction),
        close(index) {
          thumbnails.splice(index,1);
          if (selected>index) selected--;
          send('close',{index});
        },
        update() {
          selected=state.index;
          if (state.tabs.length!==strip.children.length || !thumbnails.length) return populate();
          state.tabs.forEach((item,index)=>{
            const card=strip.children[index];
            card.querySelector('strong').textContent=title(item);
            card.querySelector('small').textContent=remote(item.url)?item.url:'';
          });
          if (!drag) position();
        }
      };
    }

    function renderPanel() {
      sheet.replaceChildren();
      sheet.className='ex-sheet ex-'+panel;
      if (panel==='pages') { carousel=pages(); return; }
      if (panel==='actions') {
        const choices=node('div','ex-choices');
        choices.append(control('add','Add Bookmark'),control('read','Add to Reading List'));
        if (state.tabs.length<8) choices.append(control('duplicate','Open in New Page'));
        choices.append(control('done','Cancel'));
        sheet.append(choices);
        return;
      }
      const header=node('div','ex-bar');
      const list=node('div','ex-web-list');
      const labels={bookmarks:'Bookmarks',reading:'Reading List',add:'Add Bookmark'};
      const left=panel==='add'?control('done','Cancel','ex-blue')
        :panel==='reading'?control('book','Bookmarks','ex-blue')
        :control('edit',editing?'Done':'Edit','ex-blue');
      const right=panel==='add'?control('save','Save','ex-blue'):control('done','Done','ex-blue');
      header.append(left,node('b',null,labels[panel]),right);
      sheet.append(header,list);
      if (panel==='add') {
        const name=node('input');
        name.setAttribute('aria-label','Bookmark name');
        name.value=title(draft);
        name.maxLength=300;
        list.append(name,node('div','ex-bookmark-url',draft.url));
        name.focus(); name.select();
      } else {
        if (panel==='bookmarks') list.append(control('reading','Reading List','ex-reading-link'));
        const items=panel==='reading'?reading:bookmarks;
        if (panel==='reading' && items.length) list.append(control('edit',editing?'Done':'Edit','ex-edit-list'));
        list.append(items.length?rows(items,'visit',true):node('p',null,'No '+labels[panel]+' Items'));
      }
    }
    async function show(next) {
      if (pendingCover) return;
      if (!panel) {
        pendingCover=true;
        const covered=await send('cover',{value:true});
        pendingCover=false;
        if (disposed || !covered) return;
      }
      editing=false;
      panel=next;
      sheet.hidden=false;
      renderPanel();
    }
    function dismiss() {
      if (!panel) return;
      sheet.hidden=true;
      sheet.replaceChildren();
      panel='';
      carousel=null;
      draft=null;
      editing=false;
      send('cover',{value:false});
    }
    function storeItem(key,collection,item) {
      const i=collection.findIndex(entry=>entry.url===item.url);
      if (i>=0) collection[i]=item;
      else collection.push(item);
      settings.put(key,collection);
      refresh();
      dismiss();
    }
    function stopEditing() {
      top.classList.remove('addressing','searching');
      address.value=displayURL(); address.scrollLeft=0;
    }
    for (const field of [address,query]) {
      field.onfocus=()=>{
        top.classList.add(field===address?'addressing':'searching');
        if (field===address) field.value=blank()?'':state.url;
        field.select();
      };
      field.onblur=stopEditing;
      field.onkeydown=event=>{
        if (event.key!=='Enter' || event.isComposing) return;
        event.preventDefault();
        const text=field.value.trim();
        if (!text) return;
        field.blur();
        if (field===address) { query.value=''; address.value=text; }
        send(field===address?'go':'search',{text});
      };
    }
    // A pointer click on Cancel would otherwise blur the field and hide
    // the button before its click can be dispatched.
    $('.ex-cancel').onmousedown=e=>e.preventDefault();
    root.onkeydown=e=>{
      if (e.isComposing) return;
      if (e.key==='Escape' && (panel || top.contains(e.target))) {
        e.stopPropagation(); e.preventDefault();
        if (panel) dismiss();
        else e.target.blur();
      } else if (carousel && (e.key==='ArrowLeft' || e.key==='ArrowRight')) {
        e.preventDefault();
        carousel.step(e.key==='ArrowLeft'?-1:1);
      } else if (e.key==='Enter' && panel==='add' && e.target.matches('input')) {
        e.preventDefault();
        $('[data-key=save]').click();
      }
    };
    clicks(root,async key=>{
      const [action,arg]=key.split('-');
      const index=Number(arg);
      switch(action) {
        case 'cancel': document.activeElement.blur(); stopEditing(); break;
        case 'back': case 'forward': send(action); break;
        case 'reload': send(state.loading?'stop':'reload'); break;
        case 'book': show('bookmarks'); break;
        case 'reading': show('reading'); break;
        case 'pages': show('pages'); break;
        case 'share':
          draft={url:state.url,title:title(state)};
          show('actions'); break;
        case 'done': dismiss(); break;
        case 'edit': editing=!editing; renderPanel(); break;
        case 'add': show('add'); break;
        case 'save':
          draft.title=sheet.querySelector('input').value.trim() || draft.title;
          storeItem('bookmarks',bookmarks,draft); break;
        case 'read': storeItem('readingList',reading,draft); break;
        case 'remove': {
          const read=panel==='reading', items=read?reading:bookmarks;
          items.splice(index,1); settings.put(read?'readingList':'bookmarks',items);
          renderPanel(); refresh(); break;
        }
        case 'visit': {
          const item=(panel==='reading'?reading:bookmarks)[index];
          if (item) { query.value=''; send('go',{text:item.url}); dismiss(); }
          break;
        }
        case 'duplicate': {
          const url=draft.url;
          if (await send('new')) { send('go',{text:url}); dismiss(); }
          break;
        }
        case 'new': if (await send('new')) dismiss(); break;
        case 'tab': if (await send('select',{index})) dismiss(); break;
        case 'dot': carousel.pointTo(index); break;
        case 'close': carousel.close(index); break;
      }
    });
    window.browserState = next => {
      if (disposed) return;
      if (state.index!==next.index) query.value='';
      const changed=panel==='pages' && (state.index!==next.index ||
        JSON.stringify(state.tabs)!==JSON.stringify(next.tabs));
      state=next;
      refresh();
      if (changed) carousel?.update();
    };
    refresh();
    send('open');
    return () => {
      disposed=true;
      delete window.browserState;
      send('home');
      root.remove();
    };
  }

  const apps = { weather, stocks, compass };
  window.ExtraApps = {
    open(id, container) {
      const root = document.createElement('div');
      root.className = 'extras ' + id;
      container.replaceChildren(root);
      if (id === 'maps') return window.openClassicMaps(root);
      if (id === 'safari') return safari(root);
      apps[id](root);
      return () => root.remove();
    }
  };
})();
