// iOS 5.1 Messages: 1:1 recreation matching Apple's iPhone User Guide (Ch. 9)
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
  const is24h = () => !!window.PhoneUI?.settings?.clock24;
  const lookup = to => window.ClassicPhone?.lookupName?.(to) || to;

  function playSentSound() {
    const s = window.PhoneUI?.settings;
    if (s && (s.muted || !s.volume)) return;
    const vol = (s?.volume ?? 10) / 16;
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'play', kind: 'system', name: 'sentMessage', volume: vol })?.catch?.(() => {});
  }

  const COMPOSE_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3 4h11l-2 2H5v13h13v-7l2-2v11H3zM10.5 15.5l1.6-4.7 8.4-8.4 3.1 3.1-8.4 8.4z"/>
  </svg>`;
  const CAMERA_SVG = `<svg viewBox="0 0 26 22" fill="currentColor" aria-hidden="true">
    <path fill-rule="evenodd" d="M3 5h4l2-3h8l2 3h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm10 3.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6Zm0 2.1a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4Z"/>
  </svg>`;

  function makeMiniPhoto() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 180;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 110);
    sky.addColorStop(0, '#1a73c9'); sky.addColorStop(1, '#cdeef2');
    g.fillStyle = sky; g.fillRect(0, 0, 240, 110);
    g.fillStyle = '#fff9c4'; g.beginPath(); g.arc(185, 38, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3f6482';
    g.beginPath(); g.moveTo(0, 110); g.lineTo(75, 48); g.lineTo(145, 110); g.fill();
    g.beginPath(); g.moveTo(95, 110); g.lineTo(175, 58); g.lineTo(240, 110); g.fill();
    const lake = g.createLinearGradient(0, 110, 0, 180);
    lake.addColorStop(0, '#629db0'); lake.addColorStop(1, '#10495d');
    g.fillStyle = lake; g.fillRect(0, 110, 240, 70);
    return c.toDataURL('image/jpeg', 0.85);
  }

  function defaultThreads() {
    const now = Date.now();
    return [
      {
        id: 't1', to: '(415) 555-0124', mode: 'imsg', unread: false, date: now - 120000,
        items: [
          { id: 'm1', text: 'Still up for the ferry on Saturday?', mine: false, date: now - 600000 },
          { id: 'm2', text: 'Yes! See you at the pier.', mine: true, date: now - 300000 },
          { id: 'm3', text: 'Great, meet me by the clock at 10.', mine: false, date: now - 120000 }
        ]
      },
      {
        id: 't2', to: '(650) 555-0149', mode: 'sms', unread: true, date: now - 86400000,
        items: [
          { id: 'm4', text: 'The prints are ready! Come by the studio when you get a chance.', mine: false, date: now - 86400000 }
        ]
      }
    ];
  }

  function loadThreads() {
    const raw = read('messages', null);
    if (!Array.isArray(raw)) return defaultThreads();
    return raw.map((t, i) => ({
      id: t.id || ('t-' + i),
      to: t.to || '',
      mode: t.mode || (i === 0 ? 'imsg' : 'sms'),
      unread: !!t.unread,
      date: Number.isFinite(t.date) ? t.date : Date.now(),
      items: Array.isArray(t.items) ? t.items.map((m, j) => ({
        id: m.id || ('m-' + i + '-' + j),
        text: m.text || '',
        photo: m.photo || '',
        mine: !!m.mine,
        date: Number.isFinite(m.date) ? m.date : (t.date || Date.now())
      })) : []
    }));
  }

  let threads = loadThreads();
  let pendingTo = '';
  const persist = () => save('messages', threads);

  function fmtShort(ts) {
    const d = new Date(ts), now = new Date();
    const diff = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    if (diff === 0) {
      return d.toLocaleTimeString('en-US', {
        hour: is24h() ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: is24h() ? 'h23' : 'h12'
      });
    }
    if (diff === 1) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' });
  }
  function fmtFull(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '  ' +
      d.toLocaleTimeString('en-US', {
        hour: is24h() ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: is24h() ? 'h23' : 'h12'
      });
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'ms-app';
    container.replaceChildren(root);

    let view = 'list'; // 'list' | 'chat' | 'new'
    let navAnim = '';
    let justSentId = '';
    let current = null;
    let listEditing = false;
    let swipedId = '';
    let chatEditing = false;
    let selectedMsgs = new Set();
    let searchQuery = '';
    let draftTo = '';
    let draftText = '';

    function renderList() {
      const q = searchQuery.trim().toLowerCase();
      const visible = threads.filter(t => {
        if (!q) return true;
        return lookup(t.to).toLowerCase().includes(q) || t.items.some(m => m.text.toLowerCase().includes(q));
      });
      return `<div class="ms-nav">
          <div>${threads.length ? `<button type="button" class="ms-btn ${listEditing ? 'blue' : ''}" data-ms="listEdit">${listEditing ? 'Done' : 'Edit'}</button>` : ''}</div>
          <strong>Messages</strong>
          <div><button type="button" class="ms-btn compose" data-ms="new" aria-label="New Message">${COMPOSE_SVG}</button></div>
        </div>
        <div class="ms-search"><input type="search" id="ms-search" placeholder="Search" aria-label="Search messages" value="${esc(searchQuery)}" autocomplete="off"></div>
        <div class="ms-scroll">${visible.map(t => {
          const last = t.items.at(-1);
          const preview = last ? (last.photo ? 'Photo' : last.text) : '';
          return `<div class="ms-thread-wrap ${listEditing ? 'editing' : ''}" data-tid="${esc(t.id)}">
            ${t.unread && !listEditing ? '<span class="ms-unread-dot"></span>' : ''}
            ${listEditing ? `<button type="button" class="ms-minus" data-ms="armDel" data-arg="${esc(t.id)}" aria-label="Remove"></button>` : ''}
            <button type="button" class="ms-thread" data-ms="open" data-arg="${esc(t.id)}">
              <div class="ms-thread-body">
                <div class="ms-thread-top"><b>${esc(lookup(t.to))}</b><small>${esc(fmtShort(t.date))}</small></div>
                <div class="ms-thread-prev">${esc(preview)}</div>
              </div>
              <i class="ms-chev"></i>
            </button>
            ${swipedId === t.id ? `<button type="button" class="ms-del ios5-del-in" data-ms="delThread" data-arg="${esc(t.id)}">Delete</button>` : ''}
          </div>`;
        }).join('') || '<div class="ms-empty">No Messages</div>'}</div>`;
    }

    function renderChat() {
      const isNew = view === 'new';
      const mode = current?.mode || 'imsg';
      const title = isNew ? 'New Message' : lookup(current.to);
      const lastMineIdx = current ? current.items.map(m => m.mine).lastIndexOf(true) : -1;
      const contacts = window.ClassicPhone?.contacts?.() || [];
      const q = draftTo.trim().toLowerCase();
      const matches = isNew && q ? contacts.filter(c =>
        (c.first + ' ' + c.last).toLowerCase().includes(q) || c.number.includes(q)
      ) : [];

      return `<div class="ms-nav">
          <div>${isNew ? '' : '<button type="button" class="ms-btn back" data-ms="back">Messages</button>'}</div>
          <strong>${esc(title)}</strong>
          <div>${isNew
            ? '<button type="button" class="ms-btn" data-ms="back">Cancel</button>'
            : `<button type="button" class="ms-btn ${chatEditing ? 'blue' : ''}" data-ms="chatEdit">${chatEditing ? 'Done' : 'Edit'}</button>`}</div>
        </div>
        ${isNew ? `<div class="ms-to">To:<input type="text" id="ms-to" value="${esc(draftTo)}" placeholder="Name or phone number" autocomplete="off"></div>` : ''}
        ${matches.length ? `<div class="ms-suggest">${matches.map(c =>
          `<button type="button" data-ms="pickTo" data-arg="${esc(c.number)}"><b>${esc(c.first + ' ' + c.last)}</b><small>${esc(c.number)}</small></button>`
        ).join('')}</div>` : ''}
        <div class="ms-chat" id="ms-chat-scroll">
          ${!isNew ? `<div class="ms-chat-actions">
            <button type="button" data-ms="callTo">Call</button>
            <button type="button" data-ms="toggleMode">${mode === 'imsg' ? 'iMessage' : 'SMS'}</button>
            <button type="button" data-ms="openContact">Contact</button>
          </div>` : ''}
          ${current && current.items.length ? `<div class="ms-stamp">${esc(fmtFull(current.date))}</div>` +
            current.items.map((m, idx) => {
              const sel = selectedMsgs.has(m.id);
              const bubbleCls = `ms-bubble ${m.mine ? 'mine ' + mode : ''} ${m.photo ? 'photo' : ''} ${m.id === justSentId ? 'ios5-bubble-in' : ''}`;
              const content = m.photo ? `<img src="${m.photo}" alt="Photo">` : esc(m.text);
              return `<div class="ms-msg-row ${m.mine ? 'mine' : ''}">
                ${chatEditing ? `<button type="button" class="ms-sel-check ${sel ? 'on' : ''}" data-ms="selMsg" data-arg="${esc(m.id)}">${sel ? '✓' : ''}</button>` : ''}
                <div class="${bubbleCls}">${content}</div>
              </div>${m.mine && mode === 'imsg' && idx === lastMineIdx ? '<div class="ms-delivered">Delivered</div>' : ''}`;
            }).join('') : ''}
        </div>
        ${chatEditing
          ? `<div class="ms-editbar">
              <button type="button" class="red" data-ms="delSelected" ${selectedMsgs.size ? '' : 'disabled'}>Delete (${selectedMsgs.size})</button>
              <button type="button" data-ms="clearAll">Clear All</button>
            </div>`
          : `<div class="ms-composer">
              <button type="button" class="ms-cam" data-ms="sendPhoto" aria-label="Send Photo">${CAMERA_SVG}</button>
              <input type="text" id="ms-input" value="${esc(draftText)}" placeholder="${mode === 'imsg' ? 'iMessage' : 'Text Message'}" aria-label="Message" autocomplete="off">
              <button type="button" class="ms-send ${mode === 'sms' ? 'sms' : ''}" data-ms="send" ${draftText.trim() ? '' : 'disabled'}>Send</button>
            </div>`}`;
    }

    function render(focusTarget = '') {
      root.innerHTML = `<div class="${navAnim}" style="display:flex;flex-direction:column;height:100%;width:100%">${view === 'list' ? renderList() : renderChat()}</div>`;
      navAnim = '';
      justSentId = '';
      const sc = root.querySelector('#ms-chat-scroll');
      if (sc) sc.scrollTop = sc.scrollHeight;
      if (focusTarget) {
        const el = root.querySelector(focusTarget);
        if (el) { el.focus(); el.setSelectionRange?.(el.value.length, el.value.length); }
      }
    }

    function sendMessage({ text = '', photo = '' }) {
      const to = current?.to || draftTo.trim();
      if (!to || (!text && !photo)) return;
      let target = current || threads.find(t => t.to === to);
      if (!target) {
        target = { id: 't-' + Date.now(), to, mode: 'imsg', unread: false, date: Date.now(), items: [] };
        threads.unshift(target);
      } else {
        threads.splice(threads.indexOf(target), 1);
        threads.unshift(target);
      }
      const msgId = 'm-' + Date.now();
      target.items.push({ id: msgId, text, photo, mine: true, date: Date.now() });
      justSentId = msgId;
      target.date = Date.now();
      target.unread = false;
      persist();
      playSentSound();
      current = target;
      view = 'chat';
      draftTo = '';
      draftText = '';
      render('#ms-input');
    }

    // Swipe-to-delete on thread rows
    let swipe = null;
    root.addEventListener('pointerdown', e => {
      if (view !== 'list' || e.button !== 0) return;
      const wrap = e.target.closest('.ms-thread-wrap');
      if (wrap && !e.target.closest('.ms-del')) swipe = { id: wrap.dataset.tid, x: e.clientX, y: e.clientY };
    });
    root.addEventListener('pointermove', e => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        swipedId = swipedId === swipe.id ? '' : swipe.id;
        swipe = null;
        render();
      }
    });
    root.addEventListener('pointerup', () => { swipe = null; });

    root.addEventListener('input', e => {
      if (e.target.id === 'ms-search') { searchQuery = e.target.value; render('#ms-search'); }
      else if (e.target.id === 'ms-to') { draftTo = e.target.value; render('#ms-to'); }
      else if (e.target.id === 'ms-input') {
        draftText = e.target.value;
        const btn = root.querySelector('.ms-send');
        if (btn) btn.disabled = !draftText.trim();
      }
    });
    root.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        if (e.target.id === 'ms-to') { e.preventDefault(); root.querySelector('#ms-input')?.focus(); }
        else if (e.target.id === 'ms-input' && draftText.trim()) { e.preventDefault(); sendMessage({ text: draftText.trim() }); }
      }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-ms]');
      if (!target) { if (swipedId) { swipedId = ''; render(); } return; }
      const act = target.dataset.ms;
      const arg = target.dataset.arg;

      switch (act) {
        case 'listEdit': listEditing = !listEditing; swipedId = ''; render(); break;
        case 'armDel': swipedId = swipedId === arg ? '' : arg; render(); break;
        case 'delThread':
          threads = threads.filter(t => t.id !== arg);
          swipedId = ''; if (!threads.length) listEditing = false;
          persist(); render(); break;
        case 'open': {
          if (swipedId || listEditing) { swipedId = ''; render(); break; }
          const t = threads.find(x => x.id === arg);
          if (!t) break;
          t.unread = false; persist();
          navAnim = 'ios5-push';
          current = t; view = 'chat'; chatEditing = false; selectedMsgs.clear(); draftText = '';
          render(); break;
        }
        case 'new':
          navAnim = 'ios5-modal-up';
          current = null; view = 'new'; draftTo = ''; draftText = ''; listEditing = false; swipedId = '';
          render('#ms-to'); break;
        case 'pickTo':
          draftTo = arg; render('#ms-input'); break;
        case 'back':
          navAnim = 'ios5-pop';
          current = null; view = 'list'; chatEditing = false; selectedMsgs.clear(); draftText = '';
          render(); break;
        case 'chatEdit':
          chatEditing = !chatEditing; selectedMsgs.clear(); render(); break;
        case 'selMsg':
          if (selectedMsgs.has(arg)) selectedMsgs.delete(arg);
          else selectedMsgs.add(arg);
          render(); break;
        case 'delSelected':
          current.items = current.items.filter(m => !selectedMsgs.has(m.id));
          selectedMsgs.clear(); chatEditing = false; persist(); render(); break;
        case 'clearAll':
          current.items = []; selectedMsgs.clear(); chatEditing = false; persist(); render(); break;
        case 'toggleMode':
          current.mode = current.mode === 'imsg' ? 'sms' : 'imsg'; persist(); render(); break;
        case 'callTo':
          window.ClassicPhone?.dial?.(current.to); break;
        case 'openContact':
          window.PhoneUI?.launch('contacts'); break;
        case 'send':
          sendMessage({ text: draftText.trim() }); break;
        case 'sendPhoto':
          sendMessage({ photo: makeMiniPhoto() }); break;
      }
    });

    if (pendingTo) {
      const to = pendingTo; pendingTo = '';
      const found = threads.find(t => t.to === to);
      if (found) { current = found; found.unread = false; view = 'chat'; render('#ms-input'); }
      else { view = 'new'; draftTo = to; render('#ms-input'); }
    } else render();

    return () => root.remove();
  }

  window.ClassicMessages = {
    open,
    openThread(to) {
      pendingTo = to || '';
      window.PhoneUI?.launch('messages');
    }
  };
})();
