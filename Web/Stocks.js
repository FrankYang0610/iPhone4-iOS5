// iOS 5.1 Stocks: 1:1 recreation matching Apple's iPhone User Guide (p. 98)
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

  const CATALOG = [
    { sym: 'AAPL', name: 'Apple Inc.', price: 404.98, change: 3.25, cap: '375.6B', pe: '14.6', yield: '—', vol: '14.8M', avgVol: '17.2M', high52: 426.70, low52: 310.50 },
    { sym: 'GOOG', name: 'Google Inc.', price: 591.68, change: -2.84, cap: '191.4B', pe: '19.8', yield: '—', vol: '2.9M', avgVol: '3.4M', high52: 642.96, low52: 473.02 },
    { sym: 'YHOO', name: 'Yahoo! Inc.', price: 16.17, change: 0.21, cap: '20.1B', pe: '18.2', yield: '—', vol: '16.1M', avgVol: '19.5M', high52: 18.84, low52: 11.09 },
    { sym: 'MSFT', name: 'Microsoft Corporation', price: 26.82, change: 0.17, cap: '225.4B', pe: '9.9', yield: '2.98%', vol: '42.3M', avgVol: '51.0M', high52: 29.46, low52: 23.65 },
    { sym: 'INTC', name: 'Intel Corporation', price: 23.45, change: -0.31, cap: '120.8B', pe: '10.1', yield: '3.58%', vol: '38.7M', avgVol: '44.2M', high52: 25.50, low52: 19.16 },
    { sym: 'ORCL', name: 'Oracle Corporation', price: 31.08, change: 0.42, cap: '156.9B', pe: '17.9', yield: '0.77%', vol: '21.4M', avgVol: '26.8M', high52: 36.50, low52: 24.72 },
    { sym: '^DJI', name: 'Dow Jones Industrial Avg', price: 12217.56, change: 45.33, cap: '—', pe: '—', yield: '—', vol: '128M', avgVol: '154M', high52: 12876.00, low52: 10404.49 },
    { sym: '^IXIC', name: 'NASDAQ Composite', price: 2605.15, change: 12.14, cap: '—', pe: '—', yield: '—', vol: '1.4B', avgVol: '1.8B', high52: 2887.75, low52: 2298.89 },
    { sym: '^GSPC', name: 'S&P 500 Index', price: 1257.60, change: 4.18, cap: '—', pe: '—', yield: '—', vol: '2.6B', avgVol: '3.2B', high52: 1370.58, low52: 1074.77 },
    { sym: 'AMZN', name: 'Amazon.com, Inc.', price: 173.10, change: -1.45, cap: '78.9B', pe: '91.4', yield: '—', vol: '4.6M', avgVol: '5.8M', high52: 246.71, low52: 160.59 },
    { sym: 'IBM', name: 'International Business Machines', price: 183.88, change: 1.12, cap: '216.2B', pe: '14.1', yield: '1.63%', vol: '3.8M', avgVol: '4.5M', high52: 194.90, low52: 146.64 },
    { sym: 'DIS', name: 'The Walt Disney Company', price: 37.50, change: 0.34, cap: '67.4B', pe: '14.8', yield: '1.60%', vol: '8.9M', avgVol: '11.2M', high52: 44.34, low52: 28.19 },
    { sym: 'SBUX', name: 'Starbucks Corporation', price: 46.01, change: 0.62, cap: '34.5B', pe: '28.3', yield: '1.48%', vol: '5.1M', avgVol: '6.3M', high52: 46.99, low52: 31.15 },
    { sym: 'NKE', name: 'NIKE, Inc.', price: 96.37, change: -0.48, cap: '44.5B', pe: '20.4', yield: '1.49%', vol: '2.1M', avgVol: '2.7M', high52: 98.25, low52: 69.43 },
    { sym: 'NFLX', name: 'Netflix, Inc.', price: 69.29, change: 1.85, cap: '3.8B', pe: '16.5', yield: '—', vol: '6.4M', avgVol: '7.9M', high52: 304.79, low52: 62.37 },
    { sym: 'NVDA', name: 'NVIDIA Corporation', price: 13.86, change: 0.19, cap: '8.4B', pe: '14.9', yield: '—', vol: '12.2M', avgVol: '15.8M', high52: 26.17, low52: 11.47 },
    { sym: 'TSLA', name: 'Tesla Motors, Inc.', price: 28.56, change: 0.44, cap: '3.0B', pe: '—', yield: '—', vol: '1.1M', avgVol: '1.4M', high52: 35.00, low52: 21.11 },
    { sym: 'SONY', name: 'Sony Corporation', price: 18.03, change: -0.22, cap: '18.1B', pe: '—', yield: '1.77%', vol: '1.5M', avgVol: '1.9M', high52: 36.25, low52: 16.55 }
  ];

  const PERIODS = ['1d', '1w', '1m', '3m', '6m', '1y', '2y'];
  const bySym = sym => CATALOG.find(x => x.sym === sym);

  let savedSyms = read('stocks', ['AAPL', 'GOOG', 'YHOO', 'MSFT', 'INTC', 'ORCL']);
  if (!Array.isArray(savedSyms) || !savedSyms.length) savedSyms = ['AAPL', 'GOOG', 'YHOO', 'MSFT', 'INTC', 'ORCL'];
  savedSyms = savedSyms.filter(bySym);
  let metric = read('stocksMetric', 'price'); // 'price' | 'percent' | 'cap'

  function persist() {
    save('stocks', savedSyms);
    save('stocksMetric', metric);
    syncTicker();
  }

  function syncTicker() {
    const el = document.getElementById('ticker');
    if (!el) return;
    const top3 = savedSyms.slice(0, 3).map(bySym).filter(Boolean);
    el.innerHTML = top3.map(q => {
      const tag = q.change >= 0 ? 'em' : 'i';
      const val = (q.change >= 0 ? '+' : '') + q.change.toFixed(2);
      return `${esc(q.sym)} <${tag}>${val}</${tag}>`;
    }).join(' &nbsp; ');
  }
  setTimeout(syncTicker, 0);

  function buildSeries(q, periodIdx) {
    const seed = q.sym.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const volScale = q.price * (periodIdx + 1) * 0.0085;
    const pts = Array.from({ length: 72 }, (_, i) => {
      const wave = Math.sin(i * 0.14 + seed) + 0.62 * Math.cos(i * 0.37 + periodIdx) +
        0.28 * Math.sin(i * 1.45 + seed * 0.3) + (i / 71) * 0.9 * Math.sign(q.change || 1);
      return wave;
    });
    const last = pts[pts.length - 1];
    return pts.map(v => Math.max(0.01, q.price + (v - last) * volScale));
  }

  function chartSvg(q, periodIdx, scrubIdx = -1) {
    const vals = buildSeries(q, periodIdx);
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = Math.max(0.01, max - min);
    const W = 248, H = 96;
    const xy = vals.map((v, i) => [
      (i / (vals.length - 1)) * W,
      8 + (1 - (v - min) / span) * (H - 22)
    ]);
    const poly = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const bars = vals.map((v, i) => {
      const h = 4 + ((Math.sin(i * 2.3 + periodIdx) + 1) * 5.5);
      return `<rect x="${(i / vals.length * W).toFixed(1)}" y="${(H - h).toFixed(1)}" width="2.2" height="${h.toFixed(1)}" fill="#4d79b3" opacity=".35"/>`;
    }).join('');
    const labels = Array.from({ length: 4 }, (_, i) => {
      const y = 10 + i * 26;
      const num = max - (span * i / 3);
      return `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#355580" stroke-width=".7"/>
        <text x="292" y="${y + 3}" text-anchor="end" fill="#c7d8ee" font-size="9.5" font-weight="700">${num >= 1000 ? num.toFixed(0) : num.toFixed(2)}</text>`;
    }).join('');
    const vGrid = Array.from({ length: 4 }, (_, i) =>
      `<line x1="${(i + 1) * (W / 5)}" y1="0" x2="${(i + 1) * (W / 5)}" y2="${H}" stroke="#355580" stroke-width=".6" stroke-dasharray="2 2"/>`
    ).join('');
    let scrubMarkup = '';
    if (scrubIdx >= 0 && scrubIdx < xy.length) {
      const [sx, sy] = xy[scrubIdx];
      scrubMarkup = `<line x1="${sx.toFixed(1)}" y1="0" x2="${sx.toFixed(1)}" y2="${H}" stroke="#ffd74d" stroke-width="1.4"/>
        <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.5" fill="#fff" stroke="#ffd74d" stroke-width="1.6"/>`;
    }
    return {
      vals,
      svg: `<svg viewBox="0 0 296 ${H}" preserveAspectRatio="none">
        <defs><linearGradient id="sk-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5db4ff" stop-opacity=".48"/>
          <stop offset="100%" stop-color="#143361" stop-opacity=".05"/>
        </linearGradient></defs>
        ${labels}${vGrid}${bars}
        <polygon fill="url(#sk-fill)" points="0,${H} ${poly} ${W},${H}"/>
        <polyline fill="none" stroke="#c8ecff" stroke-width="1.6" points="${poly}"/>
        ${scrubMarkup}
      </svg>`
    };
  }

  function newsFor(q) {
    return [
      { title: `${q.name} (${q.sym}) Quarterly Earnings Outlook`, src: 'Yahoo! Finance', ago: '2h ago' },
      { title: `Analysts Weigh In on ${q.sym} Trading Volume and Momentum`, src: 'Reuters', ago: '5h ago' },
      { title: `Tech Sector Wrap: ${q.sym} ${q.change >= 0 ? 'Advances' : 'Pulls Back'} in Active Session`, src: 'MarketWatch', ago: '1d ago' }
    ];
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'sk-app';
    container.replaceChildren(root);

    let selectedSym = savedSyms[0] || 'AAPL';
    let cardPage = 1; // 0 = Summary, 1 = Chart, 2 = News
    let cardAnim = '';
    let period = 0;
    let scrubIdx = -1;
    let backOpen = false;
    let adding = false;
    let addQuery = '';
    let armedSym = '';

    root.innerHTML = `<div class="ios5-flip-stage"><div class="ios5-flip-card">
      <div class="ios5-flip-face front"></div>
      <div class="ios5-flip-face back"></div>
    </div></div>`;
    const flipCard = root.querySelector('.ios5-flip-card');
    const frontFace = root.querySelector('.ios5-flip-face.front');
    const backFace = root.querySelector('.ios5-flip-face.back');

    function pillLabel(q) {
      if (metric === 'cap') return q.cap;
      if (metric === 'percent') {
        const pct = (q.change * 100) / Math.max(0.01, q.price - q.change);
        return (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%';
      }
      return (q.change >= 0 ? '+' : '') + q.change.toFixed(2);
    }

    function renderFront() {
      const list = savedSyms.map(bySym).filter(Boolean);
      const q = bySym(selectedSym) || list[0] || CATALOG[0];
      selectedSym = q.sym;

      let cardBody = '';
      if (cardPage === 0) {
        const prev = q.price - q.change;
        const stats = [
          ['Open', (prev + q.change * 0.2).toFixed(2)], ['Mkt Cap', q.cap],
          ['High', (q.price * 1.018).toFixed(2)], ['52w High', q.high52.toFixed(2)],
          ['Low', (q.price * 0.982).toFixed(2)], ['52w Low', q.low52.toFixed(2)],
          ['Vol', q.vol], ['Avg Vol', q.avgVol],
          ['P/E', q.pe], ['Yield', q.yield]
        ];
        cardBody = `<div class="sk-summary">${stats.map(([k, v]) =>
          `<div class="sk-stat"><span>${k}</span><b>${esc(v)}</b></div>`
        ).join('')}</div>`;
      } else if (cardPage === 1) {
        const { vals, svg } = chartSvg(q, period, scrubIdx);
        const scrubHtml = scrubIdx >= 0 ? `<div class="sk-scrub-tag">
            <span class="sk-scrub-pill">${esc(q.sym)} · ${PERIODS[period]}</span>
            <span class="sk-scrub-pill">${vals[scrubIdx].toFixed(2)}</span>
          </div>` : '';
        cardBody = `<div class="sk-periods">${PERIODS.map((p, i) =>
            `<button type="button" class="${i === period ? 'on' : ''}" data-sk="period" data-arg="${i}">${p}</button>`
          ).join('')}</div>
          <div class="sk-chart-box" id="sk-chart">${scrubHtml}${svg}</div>`;
      } else {
        cardBody = `<div class="sk-news">${newsFor(q).map(n =>
          `<button type="button" class="sk-news-item" data-sk="yahoo">
            <b>${esc(n.title)}</b><small>${esc(n.src)} · ${esc(n.ago)}</small>
          </button>`
        ).join('')}</div>`;
      }

      return `<div class="sk-front">
        <div class="sk-list">${list.map(item => {
          const pillCls = metric === 'cap' ? 'cap' : item.change >= 0 ? 'gain' : 'loss';
          return `<div class="sk-row ${item.sym === q.sym ? 'on' : ''}">
            <button type="button" class="sk-row-main" data-sk="select" data-arg="${esc(item.sym)}">
              <b>${esc(item.sym)}</b><span>${item.price.toFixed(2)}</span>
            </button>
            <button type="button" class="sk-pill ${pillCls}" data-sk="cycleMetric" aria-label="Switch metric">${esc(pillLabel(item))}</button>
          </div>`;
        }).join('')}</div>
        <div class="sk-panel-wrap">
          <div class="sk-panel" id="sk-panel">
            <div class="sk-panel-head">${esc(q.name)}</div>
            <div class="${cardAnim}" style="flex:1;min-height:0;display:flex;flex-direction:column">${cardBody}</div>
          </div>
          <div class="sk-foot">
            <button type="button" class="sk-yahoo" data-sk="yahoo" aria-label="Yahoo Finance">Y!</button>
            <div class="sk-dots">
              ${[0, 1, 2].map(i => `<button type="button" class="${cardPage === i ? 'on' : ''}" data-sk="page" data-arg="${i}" aria-label="Page ${i + 1}"></button>`).join('')}
            </div>
            <button type="button" class="sk-info" data-sk="flip" aria-label="Manage stocks">i</button>
          </div>
        </div>
      </div>`;
    }

    function renderBack() {
      if (adding) {
        const q = addQuery.trim().toLowerCase();
        const matches = CATALOG.filter(c =>
          !savedSyms.includes(c.sym) &&
          (!q || c.sym.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
        );
        return `<div class="sk-back">
          <div class="sk-search-bar">
            <input type="search" id="sk-add-q" placeholder="Type a company name or symbol" value="${esc(addQuery)}" autocomplete="off">
            <button type="button" class="sk-nbtn" data-sk="cancelAdd">Cancel</button>
          </div>
          <div style="flex:1;min-height:0;overflow-y:auto;background:#fff">
            ${matches.map(c => `<button type="button" class="sk-search-res" data-sk="pickSym" data-arg="${esc(c.sym)}">
              <b>${esc(c.sym)}</b><small>${esc(c.name)}</small>
            </button>`).join('') || '<div style="padding:32px;text-align:center;color:#777">No Matching Symbols</div>'}
          </div>
        </div>`;
      }
      return `<div class="sk-back">
        <div class="sk-nav">
          <div><button type="button" class="sk-nbtn plus" data-sk="openAdd" aria-label="Add Stock">+</button></div>
          <strong>Stocks</strong>
          <div><button type="button" class="sk-nbtn blue" data-sk="flip">Done</button></div>
        </div>
        <div class="sk-back-list">
          <div class="sk-bgroup">
            ${savedSyms.map((sym, i) => {
              const item = bySym(sym);
              if (!item) return '';
              return `<div class="sk-brow">
                ${savedSyms.length > 1 ? `<button type="button" class="sk-minus" data-sk="armDel" data-arg="${esc(sym)}" aria-label="Remove ${esc(sym)}"></button>` : ''}
                <div class="sk-brow-info"><b>${esc(item.sym)}</b><small>${esc(item.name)}</small></div>
                ${armedSym === sym
                  ? `<button type="button" class="sk-del ios5-del-in" data-sk="delSym" data-arg="${esc(sym)}">Delete</button>`
                  : `<div class="sk-grip" data-sk-grip="${i}"><i></i><i></i><i></i></div>`}
              </div>`;
            }).join('')}
          </div>
          <div class="sk-seg">
            ${[['percent', '%'], ['price', 'Price'], ['cap', 'Mkt Cap']].map(([k, lbl]) =>
              `<button type="button" class="${metric === k ? 'on' : ''}" data-sk="setMetric" data-arg="${k}">${lbl}</button>`
            ).join('')}
          </div>
        </div>
      </div>`;
    }

    function render(focusAdd = false) {
      if (backOpen) backFace.innerHTML = renderBack();
      else frontFace.innerHTML = renderFront();
      cardAnim = '';
      flipCard.classList.toggle('flipped', backOpen);
      if (focusAdd) {
        const inp = root.querySelector('#sk-add-q');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    // Interactive chart crosshair scrub (exact p. 98) & horizontal card swipe
    let scrubbing = false, panelSwipe = null;
    function updateScrub(e) {
      const box = root.querySelector('#sk-chart');
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width * 0.84)));
      scrubIdx = Math.round(ratio * 71);
      render();
    }
    root.addEventListener('pointerdown', e => {
      if (e.button !== 0 || backOpen) return;
      if (e.target.closest('#sk-chart')) {
        scrubbing = true;
        updateScrub(e);
      } else if (e.target.closest('#sk-panel')) {
        panelSwipe = { x: e.clientX, y: e.clientY };
      }
    });
    root.addEventListener('pointermove', e => {
      if (scrubbing) { updateScrub(e); return; }
      if (panelSwipe) {
        const dx = e.clientX - panelSwipe.x, dy = e.clientY - panelSwipe.y;
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          const next = Math.max(0, Math.min(2, cardPage + (dx < 0 ? 1 : -1)));
          if (next !== cardPage) {
            cardAnim = next > cardPage ? 'ios5-step-next' : 'ios5-step-prev';
            cardPage = next;
            scrubIdx = -1;
            render();
          }
          panelSwipe = null;
        }
      }
    });
    const endPointer = () => {
      if (scrubbing) { scrubbing = false; scrubIdx = -1; render(); }
      panelSwipe = null;
    };
    root.addEventListener('pointerup', endPointer);
    root.addEventListener('pointercancel', endPointer);

    root.addEventListener('input', e => {
      if (e.target.id === 'sk-add-q') { addQuery = e.target.value; render(true); }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-sk]');
      if (!target) { if (armedSym) { armedSym = ''; render(); } return; }
      const act = target.dataset.sk;
      const arg = target.dataset.arg;

      switch (act) {
        case 'select': selectedSym = arg; scrubIdx = -1; render(); break;
        case 'cycleMetric':
          metric = metric === 'price' ? 'percent' : metric === 'percent' ? 'cap' : 'price';
          persist(); render(); break;
        case 'setMetric':
          metric = arg; persist(); render(); break;
        case 'period': period = Number(arg); scrubIdx = -1; render(); break;
        case 'page': {
          const next = Number(arg);
          if (next !== cardPage) cardAnim = next > cardPage ? 'ios5-step-next' : 'ios5-step-prev';
          cardPage = next; scrubIdx = -1; render(); break;
        }
        case 'flip':
          backOpen = !backOpen; adding = false; armedSym = '';
          if (backOpen) backFace.innerHTML = renderBack();
          else frontFace.innerHTML = renderFront();
          flipCard.classList.toggle('flipped', backOpen);
          break;
        case 'openAdd': adding = true; addQuery = ''; armedSym = ''; render(true); break;
        case 'cancelAdd': adding = false; render(); break;
        case 'pickSym':
          if (!savedSyms.includes(arg)) { savedSyms.push(arg); selectedSym = arg; persist(); }
          adding = false; render(); break;
        case 'armDel': armedSym = armedSym === arg ? '' : arg; render(); break;
        case 'delSym':
          savedSyms = savedSyms.filter(s => s !== arg);
          armedSym = ''; persist(); render(); break;
        case 'yahoo':
          window.ExtraApps?.browse?.('https://finance.yahoo.com/quote/' + encodeURIComponent(selectedSym));
          break;
      }
    });

    render();
    return () => root.remove();
  }

  window.ClassicStocks = { open, syncTicker };
})();
