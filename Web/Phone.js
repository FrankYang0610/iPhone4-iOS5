// iOS 5.1 Phone & Contacts: 1:1 recreation matching Apple's iPhone User Guide (Ch. 5 & 24)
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
  const pad = n => String(n).padStart(2, '0');
  const digits = s => String(s || '').replace(/[^0-9*#]/g, '');
  const is24h = () => !!window.PhoneUI?.settings?.clock24;

  function playEffect(name) {
    const s = window.PhoneUI?.settings;
    if (s && (s.muted || !s.volume)) return;
    const vol = (s?.volume ?? 10) / 16;
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'play', kind: 'system', name, volume: vol })?.catch?.(() => {});
  }
  function stopEffect() {
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'stop' })?.catch?.(() => {});
  }

  function formatUS(raw) {
    const d = raw.replace(/[^0-9*#]/g, '');
    if (/[*#]/.test(d) || d.length > 10) return raw;
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
    if (d.length === 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
    return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }

  function defaultContacts() {
    return [
      { id: 'c1', first: 'Alex', last: 'Chen', company: 'Harbor Ferry Co.', number: '(415) 555-0124', email: 'alex@example.com', favorite: true, notes: '' },
      { id: 'c2', first: 'Jamie', last: 'Parker', company: 'Sunset Photo Studio', number: '(650) 555-0149', email: 'jamie@example.com', favorite: true, notes: '' },
      { id: 'c3', first: 'Morgan', last: 'Lee', company: 'Bay Diner', number: '(212) 555-0112', email: 'morgan@example.com', favorite: false, notes: '' },
      { id: 'c4', first: 'Taylor', last: 'Brooks', company: '', number: '(415) 555-0175', email: 'taylor@example.com', favorite: false, notes: '' }
    ];
  }

  function loadContacts() {
    const raw = read('contacts', null);
    const list = !Array.isArray(raw) ? defaultContacts() : raw.map((c, i) => {
      let first = c.first || '', last = c.last || '';
      if (!first && !last && c.name) {
        const parts = c.name.trim().split(/\s+/);
        first = parts[0] || '';
        last = parts.slice(1).join(' ');
      }
      return {
        id: c.id || ('c-' + i + '-' + digits(c.number)),
        first, last,
        company: c.company || '',
        number: c.number || '',
        email: c.email || '',
        favorite: !!c.favorite,
        notes: c.notes || ''
      };
    });
    return list.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  }

  function fullName(c) {
    return [c.first, c.last].filter(Boolean).join(' ') || c.company || c.number || 'No Name';
  }
  function sortKey(c) {
    return (c.last || c.first || c.company || '#').toUpperCase();
  }

  let book = loadContacts();
  let calls = read('calls', [
    { number: '(415) 555-0124', date: Date.now() - 3600000, type: 'outgoing' },
    { number: '(650) 555-0149', date: Date.now() - 18000000, type: 'missed' }
  ]);
  let voicemails = read('voicemails', [
    { id: 'vm1', number: '(650) 555-0149', date: Date.now() - 17500000, duration: 18, heard: false }
  ]);
  let pendingCall = '';

  const persistBook = () => {
    book.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    save('contacts', book);
  };
  const persistCalls = () => save('calls', calls);
  const persistVm = () => save('voicemails', voicemails);

  function findContact(numberOrEmail) {
    const d = digits(numberOrEmail);
    if (d) {
      const hit = book.find(c => digits(c.number) === d);
      if (hit) return hit;
    }
    const low = String(numberOrEmail || '').toLowerCase();
    return book.find(c => c.email && c.email.toLowerCase() === low) || null;
  }
  function lookupName(number) {
    const c = findContact(number);
    return c ? fullName(c) : number;
  }

  function fmtDate(ts) {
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

  // Crisp metallic gradient tab bar icons
  function tabIcon(name, selected) {
    const id = `ph-g-${name}-${selected ? '1' : '0'}`;
    const grad = selected
      ? `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c4ecff"/><stop offset="50%" stop-color="#3fa8f8"/><stop offset="100%" stop-color="#176be0"/></linearGradient>`
      : `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b8bcc2"/><stop offset="100%" stop-color="#767a80"/></linearGradient>`;
    const fill = `url(#${id})`;
    const paths = {
      favorites: `<path fill="${fill}" d="M15 2l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3-7.4-3.9-7.4 3.9 1.4-8.3-6-5.9 8.3-1.2z"/>`,
      recents: `<circle cx="15" cy="14" r="10.5" fill="none" stroke="${fill}" stroke-width="2"/><path d="M15 7.5V14l4.8 2.8" fill="none" stroke="${fill}" stroke-width="2" stroke-linecap="round"/>`,
      contacts: `<rect x="5" y="2.5" width="20" height="23" rx="2" fill="none" stroke="${fill}" stroke-width="1.8"/><circle cx="15.5" cy="10.5" r="3.4" fill="${fill}"/><path fill="${fill}" d="M9.5 21.5c0-3.3 2.7-5.2 6-5.2s6 1.9 6 5.2z"/><path stroke="${fill}" stroke-width="2" d="M2.5 7.5h3M2.5 14h3M2.5 20.5h3"/>`,
      keypad: Array.from({ length: 9 }, (_, i) => `<circle cx="${8 + (i % 3) * 7}" cy="${6.5 + Math.floor(i / 3) * 6.5}" r="2.2" fill="${fill}"/>`).join('') + `<circle cx="15" cy="25" r="2.2" fill="${fill}"/>`,
      voicemail: `<circle cx="8" cy="14" r="5" fill="none" stroke="${fill}" stroke-width="2"/><circle cx="22" cy="14" r="5" fill="none" stroke="${fill}" stroke-width="2"/><line x1="8" y1="19" x2="22" y2="19" stroke="${fill}" stroke-width="2"/>`
    };
    return `<svg viewBox="0 0 30 28" aria-hidden="true"><defs>${grad}</defs>${paths[name]}</svg>`;
  }

  const ICONS = {
    handset: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5.2 2.4l3.6-.7 3.2 5.4-2.7 2.7c1.6 3.1 4.1 5.6 7.2 7.2l2.7-2.7 5.4 3.2-.7 3.6C18.3 23.4 9.6 18.8 5.2 14.4S.8 4.8 5.2 2.4Z"/></svg>',
    addPerson: '<svg viewBox="0 0 28 28" fill="currentColor" aria-hidden="true"><circle cx="11" cy="8.5" r="4.5"/><path d="M3 23c0-4.4 3.5-7 8-7s8 2.6 8 7z"/><path d="M21 11h2.4v3.8H27v2.4h-3.6V21H21v-3.8h-3.6v-2.4H21z"/></svg>',
    backspace: '<svg viewBox="0 0 28 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M2 12L9.5 4H26v16H9.5L2 12Zm10.5-3.2 3.2 3.2-3.2 3.2 1.6 1.6 3.2-3.2 3.2 3.2 1.6-1.6-3.2-3.2 3.2-3.2-1.6-1.6-3.2 3.2-3.2-3.2z"/></svg>',
    avatar: '<svg viewBox="0 0 44 44" fill="currentColor" aria-hidden="true"><circle cx="22" cy="15" r="8.5"/><path d="M6 40c0-8.2 7-13 16-13s16 4.8 16 13z"/></svg>',
    mute: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="12" y="4" width="8" height="14" rx="4"/><path d="M8 14a8 8 0 0 0 16 0M16 22v5M12 27h8M5 5l22 22"/></svg>',
    keypad: '<svg viewBox="0 0 32 32" fill="currentColor">' + Array.from({ length: 9 }, (_, i) => `<circle cx="${9 + (i % 3) * 7}" cy="${7 + Math.floor(i / 3) * 7}" r="2.2"/>`).join('') + '<circle cx="16" cy="27.5" r="2.2"/></svg>',
    speaker: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path fill="currentColor" stroke="none" d="M4 12h6l7-6v20l-7-6H4z"/><path d="M21 11.5a6.5 6.5 0 0 1 0 9M24.5 8a11.5 11.5 0 0 1 0 16"/></svg>',
    addCall: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M16 6v20M6 16h20"/></svg>',
    facetime: '<svg viewBox="0 0 32 32" fill="currentColor"><rect x="3" y="8" width="18" height="16" rx="3"/><path d="M22 13l7-4v14l-7-4z"/></svg>',
    contacts: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="20" height="24" rx="2"/><circle cx="16" cy="12" r="3.5" fill="currentColor"/><path fill="currentColor" d="M10 23c0-3 2.5-5 6-5s6 2 6 5z"/></svg>'
  };

  function open(id, container) {
    const standalone = id === 'contacts';
    const root = document.createElement('div');
    root.className = 'ph-app';
    container.replaceChildren(root);

    let tab = standalone ? 'contacts' : 'keypad';
    let recentsFilter = 'all'; // 'all' | 'missed'
    let editingFav = false;
    let searchQuery = '';
    let dialed = '';
    let detailId = '';
    let navAnim = '';
    let formDraft = null; // null | { isNew, contact }
    let activeCall = null; // null | { number, started, connected, mute, speaker, padOpen, dtmf }
    let activeVmId = '';
    let vmPlaying = false;
    let vmProg = 0;

    const KEYS = ['1', '2 ABC', '3 DEF', '4 GHI', '5 JKL', '6 MNO', '7 PQRS', '8 TUV', '9 WXYZ', '*', '0 +', '#'];
    const dtmfKey = k => k === '*' ? 'dtmf-star' : k === '#' ? 'dtmf-pound' : 'dtmf-' + k;

    function renderKeypad() {
      const display = formatUS(dialed);
      const size = display.length > 14 ? '23px' : display.length > 11 ? '27px' : '32px';
      return `<div class="ph-digits" style="font-size:${size}">${esc(display)}</div>
        <div class="ph-keys">${KEYS.map(k => {
          const [n, abc = ''] = k.split(' ');
          return `<button type="button" data-ph="digit" data-arg="${n}"><b>${n === '*' ? '✱' : n}</b><small>${abc}</small></button>`;
        }).join('')}</div>
        <div class="ph-callbar">
          <button type="button" class="side" data-ph="addFromDial" aria-label="Add Contact">${ICONS.addPerson}</button>
          <button type="button" class="call" data-ph="callDialed">${ICONS.handset}Call</button>
          <button type="button" class="side" data-ph="erase" aria-label="Delete">${ICONS.backspace}</button>
        </div>`;
    }

    function renderContacts() {
      const q = searchQuery.trim().toLowerCase();
      const filtered = book.filter(c => !q || fullName(c).toLowerCase().includes(q) || c.company.toLowerCase().includes(q) || c.number.includes(q));
      const groups = new Map();
      for (const c of filtered) {
        const ch = (sortKey(c)[0] || '#').replace(/[^A-Z]/, '#');
        if (!groups.has(ch)) groups.set(ch, []);
        groups.get(ch).push(c);
      }
      let listHtml = '';
      for (const [letter, list] of groups) {
        listHtml += `<div class="ph-sec" data-sec="${letter}">${letter}</div>`;
        listHtml += list.map(c => `<button type="button" class="ph-crow" data-ph="detail" data-arg="${esc(c.id)}">
          ${esc(c.first)}<b>${esc(c.last || (!c.first ? fullName(c) : ''))}</b>
        </button>`).join('');
      }
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
      return `<div class="ph-nav">
          <div></div><strong>All Contacts</strong>
          <div><button type="button" class="ph-btn plus" data-ph="newContact" aria-label="Add Contact">+</button></div>
        </div>
        <div class="ph-search"><input type="search" id="ph-csearch" placeholder="Search" aria-label="Search contacts" value="${esc(searchQuery)}" autocomplete="off"></div>
        <div class="ph-az-wrap">
          <div class="ph-scroll" id="ph-cscroll">${listHtml || '<div class="ph-empty">No Contacts</div>'}</div>
          <div class="ph-az">${alphabet.map(l => `<button type="button" data-ph="jumpSec" data-arg="${l}">${l}</button>`).join('')}</div>
        </div>`;
    }

    function renderFavorites() {
      const favs = book.filter(c => c.favorite);
      return `<div class="ph-nav">
          <div>${favs.length ? `<button type="button" class="ph-btn ${editingFav ? 'blue' : ''}" data-ph="editFav">${editingFav ? 'Done' : 'Edit'}</button>` : ''}</div>
          <strong>Favorites</strong>
          <div><button type="button" class="ph-btn plus" data-ph="newContact" aria-label="Add Favorite">+</button></div>
        </div>
        <div class="ph-scroll">${favs.map(c => `<div class="ph-row">
          ${editingFav ? `<button type="button" class="ph-minus" data-ph="unfav" data-arg="${esc(c.id)}" aria-label="Remove favorite"></button>` : ''}
          <button type="button" class="ph-row-main" data-ph="dial" data-arg="${esc(c.number)}">
            <b>${esc(fullName(c))}</b><small>mobile</small>
          </button>
          <button type="button" class="ph-detail-btn" data-ph="detail" data-arg="${esc(c.id)}" aria-label="Info"></button>
        </div>`).join('') || '<div class="ph-empty">No Favorites</div>'}</div>`;
    }

    function renderRecents() {
      const list = recentsFilter === 'missed' ? calls.filter(c => c.type === 'missed') : calls;
      return `<div class="ph-nav">
          <div></div>
          <div class="ph-seg">
            <button type="button" class="${recentsFilter === 'all' ? 'active' : ''}" data-ph="rfilter" data-arg="all">All</button>
            <button type="button" class="${recentsFilter === 'missed' ? 'active' : ''}" data-ph="rfilter" data-arg="missed">Missed</button>
          </div>
          <div>${calls.length ? '<button type="button" class="ph-btn" data-ph="clearCalls">Clear</button>' : ''}</div>
        </div>
        <div class="ph-scroll">${list.map((c, i) => {
          const hit = findContact(c.number);
          return `<div class="ph-row">
            <button type="button" class="ph-row-main" data-ph="dial" data-arg="${esc(c.number)}">
              <b class="${c.type === 'missed' ? 'missed' : ''}">${esc(hit ? fullName(hit) : formatUS(c.number))}</b>
              <small>${c.type === 'missed' ? 'missed call' : 'mobile'}</small>
            </button>
            <span class="ph-row-time">${esc(fmtDate(c.date))}</span>
            ${hit ? `<button type="button" class="ph-detail-btn" data-ph="detail" data-arg="${esc(hit.id)}" aria-label="Contact info"></button>` : ''}
          </div>`;
        }).join('') || '<div class="ph-empty">No Recent Calls</div>'}</div>`;
    }

    function renderVoicemail() {
      return `<div class="ph-nav"><div></div><strong>Voicemail</strong><div></div></div>
        <div class="ph-scroll">${voicemails.map(v => {
          const open = activeVmId === v.id;
          return `<div class="ph-row">
              <button type="button" class="ph-row-main" data-ph="toggleVm" data-arg="${esc(v.id)}">
                <b>${esc(lookupName(v.number))}</b><small>mobile · 0:${pad(v.duration)}</small>
              </button>
              <span class="ph-row-time">${esc(fmtDate(v.date))}</span>
            </div>
            ${open ? `<div class="ph-vm-player">
              <div class="ph-vm-bar">
                <button type="button" class="ph-vm-play" data-ph="playVm">${vmPlaying ? 'Ⅱ' : '▶'}</button>
                <div class="ph-vm-track"><i style="width:${Math.min(100, (vmProg / v.duration) * 100)}%"></i></div>
                <small style="color:#4f5a69;font-weight:700">0:${pad(Math.max(0, Math.ceil(v.duration - vmProg)))}</small>
              </div>
              <div class="ph-action-row" style="margin-bottom:0">
                <button type="button" class="ph-pill-btn" data-ph="dial" data-arg="${esc(v.number)}">Call Back</button>
                <button type="button" class="ph-pill-btn" style="color:#b81b16" data-ph="delVm" data-arg="${esc(v.id)}">Delete</button>
              </div>
            </div>` : ''}`;
        }).join('') || '<div class="ph-empty">No Voicemail</div>'}</div>`;
    }

    function renderDetail() {
      const c = book.find(x => x.id === detailId);
      if (!c) { detailId = ''; return ''; }
      return `<div class="ph-nav">
          <div><button type="button" class="ph-btn back" data-ph="closeDetail">${standalone ? 'Contacts' : 'Back'}</button></div>
          <strong>Info</strong>
          <div><button type="button" class="ph-btn" data-ph="editContact" data-arg="${esc(c.id)}">Edit</button></div>
        </div>
        <div class="ph-stripes">
          <div class="ph-card-top">
            <div class="ph-avatar">${ICONS.avatar}</div>
            <div><h2>${esc(fullName(c))}</h2>${c.company ? `<p>${esc(c.company)}</p>` : ''}</div>
          </div>
          <div class="ph-group">
            ${c.number ? `<button type="button" class="ph-grow" data-ph="dial" data-arg="${esc(c.number)}"><em>mobile</em><span>${esc(c.number)}</span></button>` : ''}
            ${c.email ? `<button type="button" class="ph-grow" data-ph="mailContact" data-arg="${esc(c.email)}"><em>home</em><span>${esc(c.email)}</span></button>` : ''}
          </div>
          <div class="ph-action-row">
            <button type="button" class="ph-pill-btn" data-ph="msgContact" data-arg="${esc(c.number)}">Text Message</button>
            <button type="button" class="ph-pill-btn" data-ph="toggleFav" data-arg="${esc(c.id)}">${c.favorite ? 'Remove Favorite' : 'Add to Favorites'}</button>
          </div>
          ${c.notes ? `<div class="ph-group"><div class="ph-grow"><em>notes</em><span>${esc(c.notes)}</span></div></div>` : ''}
        </div>`;
    }

    function renderForm() {
      const d = formDraft.contact;
      return `<div class="ph-nav">
          <div><button type="button" class="ph-btn" data-ph="cancelForm">Cancel</button></div>
          <strong>${formDraft.isNew ? 'New Contact' : 'Edit Contact'}</strong>
          <div><button type="button" class="ph-btn blue" data-ph="saveForm">Done</button></div>
        </div>
        <div class="ph-stripes">
          <div class="ph-group">
            <div class="ph-grow"><input type="text" id="ph-f-first" placeholder="First" value="${esc(d.first)}"></div>
            <div class="ph-grow"><input type="text" id="ph-f-last" placeholder="Last" value="${esc(d.last)}"></div>
            <div class="ph-grow"><input type="text" id="ph-f-comp" placeholder="Company" value="${esc(d.company)}"></div>
          </div>
          <div class="ph-group">
            <div class="ph-grow"><em>mobile</em><input type="tel" id="ph-f-num" placeholder="Phone" value="${esc(d.number)}"></div>
            <div class="ph-grow"><em>email</em><input type="email" id="ph-f-email" placeholder="Email" value="${esc(d.email)}"></div>
          </div>
          <div class="ph-group">
            <div class="ph-grow"><input type="text" id="ph-f-notes" placeholder="Notes" value="${esc(d.notes)}"></div>
          </div>
          ${formDraft.isNew ? '' : `<button type="button" class="ph-red-wide" data-ph="deleteContact" data-arg="${esc(d.id)}">Delete Contact</button>`}
        </div>`;
    }

    function renderInCall() {
      if (!activeCall) return '';
      const sec = activeCall.connected ? Math.floor((Date.now() - activeCall.connected) / 1000) : -1;
      const status = sec < 0 ? 'calling…' : `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
      return `<div class="ph-incall ios5-modal-up">
        <div class="ph-incall-top">
          <h2>${esc(activeCall.dtmf || lookupName(activeCall.number))}</h2>
          <p id="ph-call-status">${status}</p>
        </div>
        ${activeCall.padOpen
          ? `<div class="ph-incall-pad">
              <div class="ph-keys">${KEYS.map(k => {
                const [n, abc = ''] = k.split(' ');
                return `<button type="button" data-ph="inCallDigit" data-arg="${n}"><b>${n === '*' ? '✱' : n}</b><small>${abc}</small></button>`;
              }).join('')}</div>
              <div class="ph-incall-foot">
                <button type="button" class="ph-end-btn" data-ph="endCall">${ICONS.handset}End</button>
                <button type="button" class="ph-incall-hide" data-ph="hideInCallPad">Hide Keypad</button>
              </div>
            </div>`
          : `<div class="ph-incall-grid">
              <button type="button" class="${activeCall.mute ? 'on' : ''}" data-ph="callToggle" data-arg="mute">${ICONS.mute}mute</button>
              <button type="button" data-ph="callToggle" data-arg="keypad">${ICONS.keypad}keypad</button>
              <button type="button" class="${activeCall.speaker ? 'on' : ''}" data-ph="callToggle" data-arg="speaker">${ICONS.speaker}speaker</button>
              <button type="button" data-ph="callToggle" data-arg="add">${ICONS.addCall}add call</button>
              <button type="button" data-ph="callToggle" data-arg="facetime">${ICONS.facetime}FaceTime</button>
              <button type="button" data-ph="callToggle" data-arg="contacts">${ICONS.contacts}contacts</button>
            </div>
            <div class="ph-incall-foot">
              <button type="button" class="ph-end-btn" data-ph="endCall">${ICONS.handset}End</button>
            </div>`}
      </div>`;
    }

    function render(focusSearch = false) {
      let body = '';
      if (formDraft) body = renderForm();
      else if (detailId) body = renderDetail();
      else if (tab === 'keypad') body = renderKeypad();
      else if (tab === 'contacts') body = renderContacts();
      else if (tab === 'favorites') body = renderFavorites();
      else if (tab === 'recents') body = renderRecents();
      else body = renderVoicemail();

      const tabs = standalone || formDraft ? '' : `<nav class="ph-tabs">
        ${[
          ['favorites', 'Favorites'], ['recents', 'Recents'], ['contacts', 'Contacts'],
          ['keypad', 'Keypad'], ['voicemail', 'Voicemail']
        ].map(([k, lbl]) =>
          `<button type="button" class="${tab === k ? 'selected' : ''}" data-ph="tab" data-arg="${k}">${tabIcon(k, tab === k)}<span>${lbl}</span></button>`
        ).join('')}
      </nav>`;

      root.innerHTML = `<div class="ph-body ${navAnim}">${body}</div>${tabs}${renderInCall()}`;
      navAnim = '';
      document.getElementById('device')?.classList.toggle('darkBar', !!activeCall);
      if (focusSearch) {
        const inp = root.querySelector('#ph-csearch');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
      if (formDraft) root.querySelector('#ph-f-first')?.focus();
    }

    function startCall(number) {
      if (!number) {
        if (calls[0]) { dialed = calls[0].number; render(); }
        return;
      }
      if (standalone) {
        pendingCall = number;
        window.PhoneUI.launch('phone');
        return;
      }
      calls.unshift({ number, date: Date.now(), type: 'outgoing' });
      calls.splice(50);
      persistCalls();
      activeCall = { number, started: Date.now(), connected: 0, mute: false, speaker: false, padOpen: false, dtmf: '' };
      playEffect('ringback');
      render();
      setTimeout(() => {
        if (activeCall && !activeCall.connected) {
          stopEffect();
          activeCall.connected = Date.now();
          const st = root.querySelector('#ph-call-status');
          if (st) st.textContent = '00:00';
        }
      }, 1800);
    }

    const interval = setInterval(() => {
      if (activeCall?.connected) {
        const sec = Math.floor((Date.now() - activeCall.connected) / 1000);
        const st = root.querySelector('#ph-call-status');
        if (st) st.textContent = `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
      }
      if (vmPlaying && activeVmId) {
        const vm = voicemails.find(v => v.id === activeVmId);
        if (vm) {
          vmProg += 0.25;
          if (vmProg >= vm.duration) { vmPlaying = false; vmProg = 0; }
          render();
        }
      }
    }, 250);

    root.addEventListener('input', e => {
      if (e.target.id === 'ph-csearch') {
        searchQuery = e.target.value;
        render(true);
      } else if (formDraft) {
        const d = formDraft.contact;
        if (e.target.id === 'ph-f-first') d.first = e.target.value;
        if (e.target.id === 'ph-f-last') d.last = e.target.value;
        if (e.target.id === 'ph-f-comp') d.company = e.target.value;
        if (e.target.id === 'ph-f-num') d.number = e.target.value;
        if (e.target.id === 'ph-f-email') d.email = e.target.value;
        if (e.target.id === 'ph-f-notes') d.notes = e.target.value;
      }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-ph]');
      if (!target) return;
      const act = target.dataset.ph;
      const arg = target.dataset.arg;

      switch (act) {
        case 'tab':
          tab = arg; detailId = ''; editingFav = false; vmPlaying = false; render(); break;
        case 'digit':
          playEffect(dtmfKey(arg));
          dialed = (dialed + arg).slice(0, 18);
          render(); break;
        case 'erase':
          dialed = dialed.slice(0, -1); render(); break;
        case 'callDialed':
          startCall(dialed); break;
        case 'dial':
          startCall(arg); break;
        case 'endCall':
          stopEffect();
          playEffect('endCall');
          activeCall = null;
          dialed = '';
          render(); break;
        case 'callToggle':
          if (arg === 'mute') activeCall.mute = !activeCall.mute;
          else if (arg === 'speaker') activeCall.speaker = !activeCall.speaker;
          else if (arg === 'keypad') activeCall.padOpen = true;
          else if (arg === 'contacts' || arg === 'add') { activeCall = null; stopEffect(); tab = 'contacts'; }
          render(); break;
        case 'inCallDigit':
          playEffect(dtmfKey(arg));
          activeCall.dtmf = (activeCall.dtmf + arg).slice(0, 18);
          render(); break;
        case 'hideInCallPad':
          activeCall.padOpen = false; render(); break;
        case 'rfilter':
          recentsFilter = arg; render(); break;
        case 'clearCalls':
          calls = []; persistCalls(); render(); break;
        case 'editFav':
          editingFav = !editingFav; render(); break;
        case 'unfav': {
          const c = book.find(x => x.id === arg);
          if (c) { c.favorite = false; persistBook(); }
          render(); break;
        }
        case 'detail':
          navAnim = 'ios5-push';
          detailId = arg; render(); break;
        case 'closeDetail':
          navAnim = 'ios5-pop';
          detailId = ''; render(); break;
        case 'jumpSec': {
          const el = root.querySelector(`.ph-sec[data-sec="${arg}"]`);
          el?.scrollIntoView({ block: 'start' });
          break;
        }
        case 'addFromDial':
        case 'newContact':
          formDraft = {
            isNew: true,
            contact: { id: 'c-' + Date.now(), first: '', last: '', company: '', number: act === 'addFromDial' ? formatUS(dialed) : '', email: '', favorite: tab === 'favorites', notes: '' }
          };
          render(); break;
        case 'editContact': {
          const c = book.find(x => x.id === arg);
          if (!c) break;
          formDraft = { isNew: false, contact: { ...c } };
          render(); break;
        }
        case 'cancelForm':
          formDraft = null; render(); break;
        case 'saveForm': {
          const d = formDraft.contact;
          if (!d.first.trim() && !d.last.trim() && !d.number.trim()) return;
          const clean = { ...d, first: d.first.trim(), last: d.last.trim(), company: d.company.trim(), number: d.number.trim(), email: d.email.trim(), notes: d.notes.trim() };
          if (formDraft.isNew) book.push(clean);
          else {
            const idx = book.findIndex(x => x.id === clean.id);
            if (idx >= 0) book[idx] = clean;
          }
          persistBook();
          detailId = clean.id;
          formDraft = null;
          render(); break;
        }
        case 'deleteContact':
          book = book.filter(x => x.id !== arg);
          persistBook(); detailId = ''; formDraft = null; render(); break;
        case 'toggleFav': {
          const c = book.find(x => x.id === arg);
          if (c) { c.favorite = !c.favorite; persistBook(); }
          render(); break;
        }
        case 'msgContact':
          window.ClassicMessages?.openThread?.(arg); break;
        case 'mailContact':
          window.ClassicMail?.compose?.({ to: arg }); break;
        case 'toggleVm':
          activeVmId = activeVmId === arg ? '' : arg;
          vmPlaying = false; vmProg = 0; render(); break;
        case 'playVm':
          vmPlaying = !vmPlaying; render(); break;
        case 'delVm':
          voicemails = voicemails.filter(v => v.id !== arg);
          activeVmId = ''; vmPlaying = false; persistVm(); render(); break;
      }
    });

    const onKey = e => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing || !root.isConnected || tab !== 'keypad' || detailId || formDraft || activeCall) return;
      if (/^[0-9*#]$/.test(e.key)) { playEffect(dtmfKey(e.key)); dialed = (dialed + e.key).slice(0, 18); render(); }
      if (e.key === 'Backspace') { dialed = dialed.slice(0, -1); render(); }
      if (e.key === 'Enter') startCall(dialed);
    };
    document.addEventListener('keydown', onKey);

    if (pendingCall && !standalone) {
      const n = pendingCall; pendingCall = '';
      startCall(n);
    } else render();

    return () => {
      clearInterval(interval);
      stopEffect();
      document.getElementById('device')?.classList.remove('darkBar');
      document.removeEventListener('keydown', onKey);
      root.remove();
    };
  }

  window.ClassicPhone = {
    open,
    lookupName,
    contacts: () => book.slice(),
    dial(number) { pendingCall = number; window.PhoneUI?.launch('phone'); }
  };
})();
