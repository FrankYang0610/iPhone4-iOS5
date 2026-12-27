// iOS 5.1 Notes: 1:1 recreation matching Apple's iPhone User Guide (Ch. 17)
(() => {
  'use strict';

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('ios5.' + key)) ?? fallback; }
    catch { return fallback; }
  };
  function save(key, value) {
    try { localStorage.setItem('ios5.' + key, JSON.stringify(value)); }
    catch { /* Nonpersistent web view still works for this session. */ }
  }
  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const is24h = () => !!window.PhoneUI?.settings?.clock24;

  const FONTS = {
    'Marker Felt': "'Marker Felt','Noteworthy',cursive",
    'Noteworthy': "'Noteworthy','Marker Felt',cursive",
    'Helvetica': "'Helvetica Neue',Helvetica,Arial,sans-serif"
  };

  function getFontName() {
    const saved = read('notesFont', 'Marker Felt');
    return FONTS[saved] ? saved : 'Marker Felt';
  }
  function setFontName(name) {
    if (FONTS[name]) save('notesFont', name);
  }

  function defaultNotes() {
    const now = Date.now();
    return [
      {
        id: 'n1',
        account: 'On My iPhone',
        text: 'Weekend packing list\n\nFilm camera\nTwo rolls of 35 mm film\nSunglasses\nPicnic blanket\nFerry tickets',
        date: now
      },
      {
        id: 'n2',
        account: 'On My iPhone',
        text: 'Lemonade\n\n4 lemons\n4 cups cold water\n½ cup sugar\nFresh mint and ice',
        date: now - 86400000
      }
    ];
  }

  function loadNotes() {
    const raw = read('notes', null);
    if (!Array.isArray(raw)) return defaultNotes();
    return raw.map((n, i) => ({
      id: n.id || ('n-' + i + '-' + (n.date || i)),
      account: n.account || 'On My iPhone',
      text: typeof n.text === 'string' ? n.text : '',
      date: Number.isFinite(n.date) ? n.date : Date.now()
    }));
  }

  let notes = loadNotes();
  let pendingNoteId = '';
  const persist = () => save('notes', notes);

  const noteTitle = n => {
    const line = (n?.text || '').split('\n').map(s => s.trim()).find(Boolean);
    return line || 'New Note';
  };

  function dayDiff(ts) {
    const d = new Date(ts), now = new Date();
    const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((b - a) / 86400000);
  }
  function relativeDay(ts) {
    const diff = dayDiff(ts);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    const d = new Date(ts);
    if (diff > 1 && diff < 7) return d.toLocaleDateString('en-US', { weekday: 'long' });
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function listDate(ts) {
    const diff = dayDiff(ts);
    const d = new Date(ts);
    if (diff === 0) {
      return d.toLocaleTimeString('en-US', {
        hour: is24h() ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: is24h() ? 'h23' : 'h12'
      });
    }
    if (diff === 1) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' });
  }
  function detailStamp(ts) {
    const d = new Date(ts);
    const md = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const tm = d.toLocaleTimeString('en-US', {
      hour: is24h() ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: is24h() ? 'h23' : 'h12'
    });
    return `${md}  ${tm}`;
  }

  // Exact page-105 terracotta-brown bottom icons: circle-left, share-box-arrow, ribbed trash, circle-right
  const ICON = {
    prev: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="14" cy="14" r="10.5"/>
      <path d="M18.5 14H9.8M13.5 10.2L9.6 14l3.9 3.8"/>
    </svg>`,
    next: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="14" cy="14" r="10.5"/>
      <path d="M9.5 14h8.7M14.5 10.2L18.4 14l-3.9 3.8"/>
    </svg>`,
    share: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M13 8H6.5a2 2 0 0 0-2 2v11.5a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V16"/>
      <path d="M11.5 16.5C13 11.5 16.5 9 22.5 9"/>
      <path d="M18.8 5.4L23 9l-4.2 3.8"/>
    </svg>`,
    trash: `<svg viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">
      <path d="M11 4.2h6V6h4.5a1 1 0 0 1 0 2h-15a1 1 0 0 1 0-2H11V4.2Zm1.4 1.8h3.2v-.4h-3.2V6Z"/>
      <path fill-rule="evenodd" d="M7.6 9.5h12.8l-1.2 13.8a1.6 1.6 0 0 1-1.6 1.5h-7.2a1.6 1.6 0 0 1-1.6-1.5L7.6 9.5Zm3.1 2.2v10.2h1.6V11.7h-1.6Zm3.5 0v10.2h1.6V11.7h-1.6Z"/>
    </svg>`,
    search: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="6.8" cy="6.8" r="4.6"/><path d="M10.4 10.4L14 14" stroke-linecap="round"/>
    </svg>`
  };

  function searchForSpotlight(term) {
    const q = term.toLowerCase();
    return notes.filter(n => n.text.toLowerCase().includes(q)).slice(0, 4).map(n => ({
      id: n.id,
      title: noteTitle(n),
      subtitle: n.text.split('\n').slice(1).find(s => s.trim()) || relativeDay(n.date)
    }));
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'nt-app';
    root.style.setProperty('--nt-font', FONTS[getFontName()]);
    container.replaceChildren(root);

    let view = 'list'; // 'accounts' | 'list' | 'detail'
    let account = 'All Notes';
    let current = null;
    let isNewDraft = false;
    let editingText = false;
    let searchQuery = '';
    let searchFocused = false;
    let swipedId = '';
    let sheet = ''; // '' | 'share' | 'delete' | 'print'
    let slideDir = '';
    let navAnim = '';

    const visibleNotes = () => {
      const q = searchQuery.trim().toLowerCase();
      return notes
        .filter(n => account === 'All Notes' || n.account === account)
        .filter(n => !q || n.text.toLowerCase().includes(q))
        .sort((a, b) => b.date - a.date);
    };

    function renderAccounts() {
      const counts = {
        'All Notes': notes.length,
        'On My iPhone': notes.filter(n => n.account === 'On My iPhone').length,
        'iCloud': notes.filter(n => n.account === 'iCloud').length
      };
      return `<div class="nt-nav"><div></div><strong>Accounts</strong><div></div></div>
        <div class="nt-torn"></div>
        <div class="nt-pad"><div class="nt-scroll">
          ${Object.entries(counts).map(([name, count]) =>
            `<button type="button" class="nt-acct-row" data-nt="account" data-arg="${esc(name)}">
              <b>${esc(name)}</b><span>${count}</span><i class="nt-row-chev"></i>
            </button>`
          ).join('')}
        </div></div>`;
    }

    function renderList() {
      const list = visibleNotes();
      const heading = account === 'All Notes' ? `Notes (${list.length})` : `${account} (${list.length})`;
      return `<div class="nt-nav">
          <div><button type="button" class="nt-btn back" data-nt="accounts">Accounts</button></div>
          <strong>${esc(heading)}</strong>
          <div><button type="button" class="nt-btn plus" data-nt="new" aria-label="New Note">+</button></div>
        </div>
        <div class="nt-torn"></div>
        <div class="nt-pad">
          <div class="nt-scroll">
            <div class="nt-search-wrap">
              <div class="nt-search-box">
                ${ICON.search}
                <input type="search" id="nt-search" placeholder="Search" aria-label="Search notes" value="${esc(searchQuery)}" autocomplete="off" spellcheck="false">
                ${searchQuery ? '<button type="button" class="nt-search-clear" data-nt="clearSearch" aria-label="Clear search">×</button>' : ''}
              </div>
              ${searchFocused || searchQuery ? '<button type="button" class="nt-search-cancel" data-nt="cancelSearch">Cancel</button>' : ''}
            </div>
            ${list.map(n => `<div class="nt-row-wrap ${swipedId === n.id ? 'swiped' : ''}" data-note-id="${esc(n.id)}">
              <button type="button" class="nt-row" data-nt="open" data-arg="${esc(n.id)}">
                <span class="nt-row-title">${esc(noteTitle(n))}</span>
                <span class="nt-row-date">${esc(listDate(n.date))}</span>
                <i class="nt-row-chev"></i>
              </button>
              ${swipedId === n.id ? `<button type="button" class="nt-row-del ios5-del-in" data-nt="swipeDelete" data-arg="${esc(n.id)}">Delete</button>` : ''}
            </div>`).join('') || `<div class="nt-empty">${searchQuery ? 'No Matching Notes' : 'No Notes'}</div>`}
          </div>
        </div>`;
    }

    function renderDetail() {
      const list = visibleNotes();
      const idx = list.findIndex(n => n.id === current.id);
      const hasPrev = idx > 0;
      const hasNext = idx >= 0 && idx < list.length - 1;
      const rightBtn = editingText
        ? '<button type="button" class="nt-btn" data-nt="doneEdit">Done</button>'
        : '<button type="button" class="nt-btn plus" data-nt="new" aria-label="New Note">+</button>';
      const animCls = slideDir ? ` nt-slide-${slideDir}` : navAnim ? ` ${navAnim}` : '';
      slideDir = '';
      navAnim = '';
      return `<div class="nt-nav">
          <div><button type="button" class="nt-btn back" data-nt="list">Notes</button></div>
          <strong>${esc(noteTitle(current))}</strong>
          <div>${rightBtn}</div>
        </div>
        <div class="nt-torn"></div>
        <div class="nt-pad">
          <div class="nt-editor-pad${animCls}">
            <div class="nt-meta">
              <span>${esc(relativeDay(current.date))}</span>
              <time>${esc(detailStamp(current.date))}</time>
            </div>
            <textarea id="nt-text" class="nt-textarea" aria-label="Note text" placeholder="Tap to type a note…">${esc(current.text)}</textarea>
          </div>
          <div class="nt-tools">
            <button type="button" data-nt="prev" aria-label="Previous note" ${hasPrev ? '' : 'disabled'}>${ICON.prev}</button>
            <button type="button" data-nt="share" aria-label="Email or print note" ${current.text.trim() ? '' : 'disabled'}>${ICON.share}</button>
            <button type="button" data-nt="askDelete" aria-label="Delete note">${ICON.trash}</button>
            <button type="button" data-nt="next" aria-label="Next note" ${hasNext ? '' : 'disabled'}>${ICON.next}</button>
          </div>
        </div>`;
    }

    function renderSheet() {
      if (!sheet) return '';
      if (sheet === 'delete') {
        return `<div class="nt-sheet-backdrop" data-nt="closeSheet">
          <div class="nt-sheet">
            <button type="button" class="danger" data-nt="confirmDelete">Delete Note</button>
            <button type="button" class="cancel" data-nt="closeSheet">Cancel</button>
          </div>
        </div>`;
      }
      if (sheet === 'share') {
        return `<div class="nt-sheet-backdrop" data-nt="closeSheet">
          <div class="nt-sheet">
            <button type="button" data-nt="emailNote">Email</button>
            <button type="button" data-nt="printNote">Print</button>
            <button type="button" class="cancel" data-nt="closeSheet">Cancel</button>
          </div>
        </div>`;
      }
      if (sheet === 'print') {
        return `<div class="nt-sheet-backdrop" data-nt="closeSheet">
          <div class="nt-sheet">
            <p>No AirPrint Printers Found</p>
            <button type="button" class="cancel" data-nt="closeSheet">OK</button>
          </div>
        </div>`;
      }
      return '';
    }

    function render(keepFocus = false) {
      root.style.setProperty('--nt-font', FONTS[getFontName()]);
      const html = view === 'accounts' ? renderAccounts()
        : view === 'detail' ? renderDetail()
        : renderList();
      root.innerHTML = html + renderSheet();
      if (keepFocus && view === 'detail') {
        const ta = root.querySelector('#nt-text');
        if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
      }
      if (keepFocus && view === 'list') {
        const inp = root.querySelector('#nt-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    function commitCurrent() {
      if (!current) return;
      const idx = notes.findIndex(n => n.id === current.id);
      if (current.text.trim()) {
        if (idx < 0) notes.unshift(current);
      } else if (idx >= 0) {
        notes.splice(idx, 1);
      }
      persist();
    }

    function openNote(note, focusEditor = false, dir = '') {
      current = note;
      isNewDraft = !notes.some(n => n.id === note.id);
      editingText = focusEditor;
      swipedId = '';
      sheet = '';
      slideDir = dir;
      view = 'detail';
      render(focusEditor);
    }

    function newNote() {
      const acct = account === 'All Notes' ? 'On My iPhone' : account;
      openNote({ id: 'n-' + Date.now(), account: acct, text: '', date: Date.now() }, true);
    }

    // Horizontal swipe-to-delete on list rows (left or right, matching iOS 5 guide p. 106)
    let swipe = null;
    root.addEventListener('pointerdown', e => {
      if (view !== 'list' || e.button !== 0) return;
      const rowWrap = e.target.closest('.nt-row-wrap');
      if (!rowWrap || e.target.closest('.nt-row-del')) return;
      swipe = { id: rowWrap.dataset.noteId, x: e.clientX, y: e.clientY, triggered: false };
    });
    root.addEventListener('pointermove', e => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        swipe.triggered = true;
        swipedId = swipedId === swipe.id ? '' : swipe.id;
        swipe = null;
        render();
      }
    });
    root.addEventListener('pointerup', () => { swipe = null; });
    root.addEventListener('pointercancel', () => { swipe = null; });

    root.addEventListener('focusin', e => {
      if (e.target.id === 'nt-text' && !editingText) {
        editingText = true;
        const rightWrap = root.querySelector('.nt-nav > div:last-child');
        if (rightWrap) rightWrap.innerHTML = '<button type="button" class="nt-btn" data-nt="doneEdit">Done</button>';
      } else if (e.target.id === 'nt-search' && !searchFocused) {
        searchFocused = true;
        const wrap = root.querySelector('.nt-search-wrap');
        if (wrap && !wrap.querySelector('.nt-search-cancel')) {
          wrap.insertAdjacentHTML('beforeend', '<button type="button" class="nt-search-cancel" data-nt="cancelSearch">Cancel</button>');
        }
      }
    });

    root.addEventListener('input', e => {
      if (e.target.id === 'nt-text' && current) {
        current.text = e.target.value;
        current.date = Date.now();
        commitCurrent();
        const titleEl = root.querySelector('.nt-nav strong');
        if (titleEl) titleEl.textContent = noteTitle(current);
        const shareBtn = root.querySelector('[data-nt=share]');
        if (shareBtn) shareBtn.disabled = !current.text.trim();
        const metaTime = root.querySelector('.nt-meta time');
        if (metaTime) metaTime.textContent = detailStamp(current.date);
        const metaDay = root.querySelector('.nt-meta span');
        if (metaDay) metaDay.textContent = relativeDay(current.date);
      } else if (e.target.id === 'nt-search') {
        searchQuery = e.target.value;
        swipedId = '';
        render(true);
      }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-nt]');
      if (!target) {
        if (swipedId) { swipedId = ''; render(); }
        return;
      }
      // Prevent backdrop clicks inside the sheet body from closing it
      if (target.classList.contains('nt-sheet-backdrop') && e.target !== target) return;
      const act = target.dataset.nt;
      const arg = target.dataset.arg;

      switch (act) {
        case 'accounts':
          swipedId = '';
          searchQuery = '';
          searchFocused = false;
          navAnim = 'ios5-pop';
          view = 'accounts';
          render();
          break;
        case 'account':
          account = arg;
          navAnim = 'ios5-push';
          view = 'list';
          render();
          break;
        case 'list':
          commitCurrent();
          editingText = false;
          current = null;
          navAnim = 'ios5-pop';
          view = 'list';
          render();
          break;
        case 'open': {
          if (swipedId) { swipedId = ''; render(); break; }
          const found = notes.find(n => n.id === arg);
          if (found) { navAnim = 'ios5-push'; openNote(found, false); }
          break;
        }
        case 'new':
          commitCurrent();
          newNote();
          break;
        case 'doneEdit':
          commitCurrent();
          editingText = false;
          root.querySelector('#nt-text')?.blur();
          if (!current.text.trim() && isNewDraft) {
            current = null;
            view = 'list';
          }
          render();
          break;
        case 'prev':
        case 'next': {
          commitCurrent();
          const list = visibleNotes();
          const idx = list.findIndex(n => n.id === current.id);
          const nextNote = list[idx + (act === 'prev' ? -1 : 1)];
          if (nextNote) openNote(nextNote, false, act);
          break;
        }
        case 'share':
          root.querySelector('#nt-text')?.blur();
          editingText = false;
          sheet = 'share';
          render();
          break;
        case 'askDelete':
          root.querySelector('#nt-text')?.blur();
          editingText = false;
          sheet = 'delete';
          render();
          break;
        case 'closeSheet':
          sheet = '';
          render();
          break;
        case 'confirmDelete': {
          const list = visibleNotes();
          const idx = list.findIndex(n => n.id === current.id);
          const nIdx = notes.findIndex(n => n.id === current.id);
          if (nIdx >= 0) notes.splice(nIdx, 1);
          persist();
          sheet = '';
          const fallback = list[idx + 1] || list[idx - 1] || null;
          if (fallback) openNote(fallback, false, 'next');
          else { current = null; view = 'list'; render(); }
          break;
        }
        case 'swipeDelete': {
          const nIdx = notes.findIndex(n => n.id === arg);
          if (nIdx >= 0) notes.splice(nIdx, 1);
          swipedId = '';
          persist();
          render();
          break;
        }
        case 'emailNote': {
          const subject = noteTitle(current);
          const body = current.text;
          sheet = '';
          window.CoreApps?.composeMail?.({ subject, body });
          break;
        }
        case 'printNote':
          sheet = 'print';
          render();
          break;
        case 'clearSearch':
          searchQuery = '';
          render(true);
          break;
        case 'cancelSearch':
          searchQuery = '';
          searchFocused = false;
          render();
          break;
      }
    });

    if (pendingNoteId) {
      const target = notes.find(n => n.id === pendingNoteId);
      pendingNoteId = '';
      if (target) openNote(target, false);
      else render();
    } else {
      render();
    }
    return () => { commitCurrent(); root.remove(); };
  }

  window.ClassicNotes = {
    open,
    getFontName,
    setFontName,
    fonts: Object.keys(FONTS),
    search: searchForSpotlight,
    openNoteById(id) {
      pendingNoteId = id;
      window.PhoneUI?.launch('notes');
    }
  };
})();
