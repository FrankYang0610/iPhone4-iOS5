// iOS 5.1 Mail: 1:1 recreation matching Apple's iPhone User Guide (Ch. 6)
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

  function playSwoosh() {
    const s = window.PhoneUI?.settings;
    if (s && (s.muted || !s.volume)) return;
    const vol = (s?.volume ?? 10) / 16;
    window.webkit?.messageHandlers?.sound?.postMessage({ action: 'play', kind: 'alert', name: 'Swoosh', volume: vol })?.catch?.(() => {});
  }

  const ICONS = {
    refresh: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.5 5.5A9 9 0 1 0 21 13h-2.6A6.5 6.5 0 1 1 16.6 7.3L13.5 10.4H21V2.9z"/></svg>',
    compose: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 4h11l-2 2H5v13h13v-7l2-2v11H3zM10.5 15.5l1.6-4.7 8.4-8.4 3.1 3.1-8.4 8.4z"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 3h8v2h5v2H3V5h5zm-2 6h12l-1.2 12H7.2z"/></svg>',
    reply: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 12l9-8v5c8 0 11 4 11 11-2.5-4.5-6-5.5-11-5.5V20z"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16l2 10v6H2v-6l2-10zm2 2l-1.5 7H8l1.5 2.5h5L16 13h3.5L18 6H6z"/></svg>',
    sent: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l20-9L2 3v7l13 2-13 2z"/></svg>',
    flag: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M3 2h9l-2 3.5L12 9H4.5v5H3z"/></svg>'
  };

  function defaultMail() {
    const now = Date.now();
    return [
      {
        id: 'e1', folder: 'Inbox', who: 'Jamie Parker', address: 'jamie@example.com',
        title: 'Photos from the weekend',
        body: 'Hi there,\n\nI left a set of prints for you at the studio. The ones we took just before sunset came out beautifully.\n\nJamie',
        date: now - 1800000, unread: true, flagged: true
      },
      {
        id: 'e2', folder: 'Inbox', who: 'Morgan Lee', address: 'morgan@example.com',
        title: 'Lunch tomorrow?',
        body: 'How about the diner at noon? I have a table by the window.\n\nMorgan',
        date: now - 86400000, unread: false, flagged: false
      },
      {
        id: 'e3', folder: 'Inbox', who: 'Alex Chen', address: 'alex@example.com',
        title: 'Ferry schedule for Saturday',
        body: 'The 10:15 AM crossing boards at Gate B. Bring a jacket — it gets breezy out on the bay.\n\nAlex',
        date: now - 172800000, unread: false, flagged: false
      }
    ];
  }

  function loadMail() {
    const raw = read('mail', null);
    if (!Array.isArray(raw)) return defaultMail();
    return raw.map((m, i) => ({
      id: m.id || ('e-' + i + '-' + (m.date || i)),
      folder: m.folder || 'Inbox',
      who: m.who || m.address || 'Unknown',
      address: m.address || m.who || '',
      title: m.title || '(No Subject)',
      body: m.body || '',
      date: Number.isFinite(m.date) ? m.date : Date.now(),
      unread: !!m.unread,
      flagged: !!m.flagged,
      sent: !!m.sent
    }));
  }

  let letters = loadMail();
  let pendingDraft = null;
  const persist = () => save('mail', letters);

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
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + ' at ' +
      d.toLocaleTimeString('en-US', {
        hour: is24h() ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: is24h() ? 'h23' : 'h12'
      });
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'ml-app';
    container.replaceChildren(root);

    let view = 'list'; // 'boxes' | 'list' | 'read' | 'compose'
    let navAnim = '';
    let refreshing = false;
    let folder = 'Inbox';
    let current = null;
    let showDetails = false;
    let listEditing = false;
    let selectedIds = new Set();
    let swipedId = '';
    let searchQuery = '';
    let statusMsg = 'Updated Just Now';
    let sheet = ''; // '' | 'reply' | 'move'
    let draft = null;

    const inFolder = name => {
      const base = name === 'Flagged'
        ? letters.filter(l => l.flagged && l.folder !== 'Trash')
        : letters.filter(l => (l.folder || 'Inbox') === name);
      const q = searchQuery.trim().toLowerCase();
      return q ? base.filter(l =>
        l.who.toLowerCase().includes(q) || l.title.toLowerCase().includes(q) || l.body.toLowerCase().includes(q)
      ) : base;
    };

    function renderBoxes() {
      const unreadInbox = letters.filter(l => l.folder === 'Inbox' && l.unread).length;
      const countOf = name => name === 'Flagged'
        ? letters.filter(l => l.flagged && l.folder !== 'Trash').length
        : letters.filter(l => l.folder === name).length;
      return `<div class="ml-nav"><div></div><strong>Mailboxes</strong><div></div></div>
        <div class="ml-stripes">
          <h4>Inboxes</h4>
          <div class="ml-group">
            <button type="button" class="ml-box-row" data-ml="folder" data-arg="Inbox">
              <span class="ml-box-icon">${ICONS.inbox}</span>All Inboxes
              ${unreadInbox ? `<span class="ml-badge">${unreadInbox}</span>` : ''}
              <i class="ml-chev"></i>
            </button>
          </div>
          <h4>On My iPhone</h4>
          <div class="ml-group">
            ${[
              ['Inbox', ICONS.inbox],
              ['Sent', ICONS.sent],
              ['Flagged', ICONS.flag],
              ['Trash', ICONS.trash]
            ].map(([name, ic]) => {
              const cnt = countOf(name);
              return `<button type="button" class="ml-box-row" data-ml="folder" data-arg="${name}">
                <span class="ml-box-icon">${ic}</span>${name}
                ${cnt ? `<span class="ml-badge">${cnt}</span>` : ''}
                <i class="ml-chev"></i>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="ml-tools">
          <button type="button" class="ml-tool-btn" data-ml="refresh" aria-label="Check Mail">${ICONS.refresh}</button>
          <div class="ml-tool-status">${esc(statusMsg)}</div>
          <button type="button" class="ml-tool-btn" data-ml="compose" aria-label="Compose">${ICONS.compose}</button>
        </div>`;
    }

    function renderList() {
      const rows = inFolder(folder);
      const unread = rows.filter(l => l.unread).length;
      const title = unread && folder === 'Inbox' ? `${folder} (${unread})` : folder;
      return `<div class="ml-nav">
          <div><button type="button" class="ml-btn back" data-ml="boxes">Mailboxes</button></div>
          <strong>${esc(title)}</strong>
          <div>${rows.length ? `<button type="button" class="ml-btn ${listEditing ? 'blue' : ''}" data-ml="listEdit">${listEditing ? 'Done' : 'Edit'}</button>` : ''}</div>
        </div>
        <div class="ml-search"><input type="search" id="ml-search" placeholder="Search ${esc(folder)}" value="${esc(searchQuery)}" autocomplete="off"></div>
        <div class="ml-scroll">${rows.map(l => {
          const sel = selectedIds.has(l.id);
          return `<div class="ml-row-wrap ${listEditing ? 'editing' : ''}" data-mid="${esc(l.id)}">
            ${listEditing
              ? `<button type="button" class="ml-sel ${sel ? 'on' : ''}" data-ml="sel" data-arg="${esc(l.id)}">${sel ? '✓' : ''}</button>`
              : `${l.unread ? '<span class="ml-unread"></span>' : ''}${l.flagged ? `<span class="ml-flag-mark">${ICONS.flag}</span>` : ''}`}
            <button type="button" class="ml-row" data-ml="open" data-arg="${esc(l.id)}">
              <div class="ml-row-body">
                <div class="ml-row-top"><b>${esc(l.who)}</b><small>${esc(fmtShort(l.date))}</small></div>
                <div class="ml-row-subj">${esc(l.title)}</div>
                <div class="ml-row-snip">${esc(l.body)}</div>
              </div>
              <i class="ml-chev"></i>
            </button>
            ${swipedId === l.id ? `<button type="button" class="ml-del ios5-del-in" data-ml="delOne" data-arg="${esc(l.id)}">Delete</button>` : ''}
          </div>`;
        }).join('') || '<div class="ml-empty">No Mail</div>'}</div>
        ${listEditing
          ? `<div class="ml-tools" style="gap:8px">
              <button type="button" class="ml-btn" style="flex:1;background:linear-gradient(#f08383,#c92222);border-color:#690d0b" data-ml="delSel" ${selectedIds.size ? '' : 'disabled'}>Delete (${selectedIds.size})</button>
              <button type="button" class="ml-btn" style="flex:1" data-ml="markSel" ${selectedIds.size ? '' : 'disabled'}>Mark Unread</button>
            </div>`
          : `<div class="ml-tools">
              <button type="button" class="ml-tool-btn ${refreshing ? 'ios5-spin' : ''}" data-ml="refresh" aria-label="Check Mail">${ICONS.refresh}</button>
              <div class="ml-tool-status">${esc(statusMsg)}<small>${unread ? unread + ' Unread' : rows.length + ' Messages'}</small></div>
              <button type="button" class="ml-tool-btn" data-ml="compose" aria-label="Compose">${ICONS.compose}</button>
            </div>`}`;
    }

    function renderRead() {
      const list = inFolder(folder);
      const idx = list.findIndex(l => l.id === current.id);
      return `<div class="ml-nav">
          <div><button type="button" class="ml-btn back" data-ml="backList">${esc(folder)}</button></div>
          <strong>${idx >= 0 ? `${idx + 1} of ${list.length}` : 'Message'}</strong>
          <div><div class="ml-step">
            <button type="button" data-ml="prevMsg" ${idx > 0 ? '' : 'disabled'} aria-label="Previous">▲</button>
            <button type="button" data-ml="nextMsg" ${idx >= 0 && idx < list.length - 1 ? '' : 'disabled'} aria-label="Next">▼</button>
          </div></div>
        </div>
        <div class="ml-reader">
          <div class="ml-from-line">
            <span>${current.sent ? 'To:' : 'From:'}</span>
            <span class="ml-pill">${esc(current.who)}</span>
            <button type="button" class="ml-det-btn" data-ml="toggleDetails">${showDetails ? 'Hide' : 'Details'}</button>
          </div>
          ${showDetails ? `<div class="ml-details-box">
            <div>Address: ${esc(current.address)}</div>
            <div>Date: ${esc(fmtFull(current.date))}</div>
            <div class="ml-details-actions">
              <button type="button" data-ml="markUnread">Mark as Unread</button>
              <button type="button" data-ml="toggleFlag">${current.flagged ? 'Unflag' : 'Flag'}</button>
            </div>
          </div>` : ''}
          <div class="ml-subj-block">
            <h3>${esc(current.title)}</h3>
            <small>${esc(fmtFull(current.date))}</small>
          </div>
          <div class="ml-body-text">${esc(current.body)}</div>
        </div>
        <div class="ml-tools">
          <button type="button" class="ml-tool-btn" data-ml="askMove" aria-label="Move">${ICONS.folder}</button>
          <button type="button" class="ml-tool-btn" data-ml="trashCurrent" aria-label="Delete">${ICONS.trash}</button>
          <button type="button" class="ml-tool-btn" data-ml="askReply" aria-label="Reply or Forward">${ICONS.reply}</button>
          <button type="button" class="ml-tool-btn" data-ml="compose" aria-label="Compose">${ICONS.compose}</button>
        </div>`;
    }

    function renderCompose() {
      return `<div class="ml-nav">
          <div><button type="button" class="ml-btn" data-ml="cancelCompose">Cancel</button></div>
          <strong>${esc(draft.title || 'New Message')}</strong>
          <div><button type="button" class="ml-btn blue" data-ml="sendMail">Send</button></div>
        </div>
        <div class="ml-field">To:<input type="email" name="to" id="ml-to" value="${esc(draft.to)}" autocomplete="off"></div>
        <div class="ml-field">Subject:<input type="text" name="subject" id="ml-subj" value="${esc(draft.subject)}" autocomplete="off"></div>
        <textarea name="body" id="ml-body" class="ml-compose-body" placeholder="Sent messages stay on this iPhone.">${esc(draft.body)}</textarea>`;
    }

    function renderSheet() {
      if (!sheet) return '';
      if (sheet === 'reply') {
        return `<div class="ml-sheet-bg ios5-backdrop-in" data-ml="closeSheet"><div class="ml-sheet ios5-modal-up">
          <button type="button" data-ml="doReply">Reply</button>
          <button type="button" data-ml="doForward">Forward</button>
          <button type="button" class="cancel" data-ml="closeSheet">Cancel</button>
        </div></div>`;
      }
      if (sheet === 'move') {
        return `<div class="ml-sheet-bg ios5-backdrop-in" data-ml="closeSheet"><div class="ml-sheet ios5-modal-up">
          <button type="button" data-ml="moveTo" data-arg="Inbox">Move to Inbox</button>
          <button type="button" data-ml="moveTo" data-arg="Trash">Move to Trash</button>
          <button type="button" class="cancel" data-ml="closeSheet">Cancel</button>
        </div></div>`;
      }
      return '';
    }

    function render(focusSel = '') {
      const main = view === 'boxes' ? renderBoxes()
        : view === 'read' ? renderRead()
        : view === 'compose' ? renderCompose()
        : renderList();
      root.innerHTML = `<div class="${navAnim}" style="display:flex;flex-direction:column;height:100%;width:100%">${main}</div>` + renderSheet();
      navAnim = '';
      if (focusSel) {
        const el = root.querySelector(focusSel);
        if (el) { el.focus(); el.setSelectionRange?.(el.value.length, el.value.length); }
      }
    }

    function startCompose({ to = '', subject = '', body = '\n\nSent from my iPhone', title = 'New Message' } = {}) {
      draft = { to, subject, body, title };
      sheet = '';
      navAnim = 'ios5-modal-up';
      view = 'compose';
      render(to ? '#ml-body' : '#ml-to');
    }

    // Swipe-to-delete on inbox rows
    let swipe = null;
    root.addEventListener('pointerdown', e => {
      if (view !== 'list' || listEditing || e.button !== 0) return;
      const wrap = e.target.closest('.ml-row-wrap');
      if (wrap && !e.target.closest('.ml-del')) swipe = { id: wrap.dataset.mid, x: e.clientX, y: e.clientY };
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
      if (e.target.id === 'ml-search') { searchQuery = e.target.value; render('#ml-search'); }
      else if (draft) {
        if (e.target.id === 'ml-to') draft.to = e.target.value;
        if (e.target.id === 'ml-subj') draft.subject = e.target.value;
        if (e.target.id === 'ml-body') draft.body = e.target.value;
      }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-ml]');
      if (!target) { if (swipedId) { swipedId = ''; render(); } return; }
      if (target.classList.contains('ml-sheet-bg') && e.target !== target) return;
      const act = target.dataset.ml;
      const arg = target.dataset.arg;

      switch (act) {
        case 'boxes': navAnim = 'ios5-pop'; view = 'boxes'; listEditing = false; swipedId = ''; searchQuery = ''; render(); break;
        case 'folder': navAnim = 'ios5-push'; folder = arg; view = 'list'; listEditing = false; swipedId = ''; render(); break;
        case 'backList': navAnim = 'ios5-pop'; view = 'list'; showDetails = false; render(); break;
        case 'listEdit': listEditing = !listEditing; selectedIds.clear(); swipedId = ''; render(); break;
        case 'sel':
          if (selectedIds.has(arg)) selectedIds.delete(arg); else selectedIds.add(arg);
          render(); break;
        case 'delSel':
          letters = letters.map(l => selectedIds.has(l.id) ? (folder === 'Trash' ? null : { ...l, folder: 'Trash' }) : l).filter(Boolean);
          selectedIds.clear(); listEditing = false; persist(); render(); break;
        case 'markSel':
          letters.forEach(l => { if (selectedIds.has(l.id)) l.unread = true; });
          selectedIds.clear(); listEditing = false; persist(); render(); break;
        case 'delOne':
          letters = letters.map(l => l.id === arg ? (folder === 'Trash' ? null : { ...l, folder: 'Trash' }) : l).filter(Boolean);
          swipedId = ''; persist(); render(); break;
        case 'open': {
          if (swipedId) { swipedId = ''; render(); break; }
          if (listEditing) {
            if (selectedIds.has(arg)) selectedIds.delete(arg); else selectedIds.add(arg);
            render(); break;
          }
          const found = letters.find(l => l.id === arg);
          if (!found) break;
          found.unread = false; persist();
          navAnim = 'ios5-push';
          current = found; showDetails = false; view = 'read'; render(); break;
        }
        case 'prevMsg':
        case 'nextMsg': {
          const list = inFolder(folder);
          const idx = list.findIndex(l => l.id === current.id);
          const next = list[idx + (act === 'prevMsg' ? -1 : 1)];
          if (next) {
            next.unread = false; persist();
            navAnim = act === 'nextMsg' ? 'ios5-step-next' : 'ios5-step-prev';
            current = next; showDetails = false; render();
          }
          break;
        }
        case 'toggleDetails': showDetails = !showDetails; render(); break;
        case 'markUnread': current.unread = true; persist(); view = 'list'; render(); break;
        case 'toggleFlag': current.flagged = !current.flagged; persist(); render(); break;
        case 'trashCurrent':
          if (folder === 'Trash') letters = letters.filter(l => l.id !== current.id);
          else current.folder = 'Trash';
          persist(); current = null; view = 'list'; render(); break;
        case 'askReply': sheet = 'reply'; render(); break;
        case 'askMove': sheet = 'move'; render(); break;
        case 'closeSheet': sheet = ''; render(); break;
        case 'moveTo':
          current.folder = arg; persist(); sheet = ''; view = 'list'; render(); break;
        case 'doReply':
          startCompose({ to: current.address, subject: 'Re: ' + current.title, body: '\n\nSent from my iPhone', title: 'Re: ' + current.title }); break;
        case 'doForward':
          startCompose({ to: '', subject: 'Fwd: ' + current.title, body: '\n\nBegin forwarded message:\n\n' + current.body, title: 'Fwd: ' + current.title }); break;
        case 'compose': startCompose(); break;
        case 'cancelCompose': draft = null; view = current ? 'read' : 'list'; render(); break;
        case 'sendMail': {
          if (!draft.to.trim()) { root.querySelector('#ml-to')?.focus(); return; }
          letters.unshift({
            id: 'e-' + Date.now(), folder: 'Sent', who: draft.to.trim(), address: draft.to.trim(),
            title: draft.subject.trim() || '(No Subject)', body: draft.body,
            sent: true, unread: false, flagged: false, date: Date.now()
          });
          persist();
          playSwoosh();
          draft = null;
          folder = 'Sent';
          view = 'list';
          render(); break;
        }
        case 'refresh':
          refreshing = true; statusMsg = 'Checking for Mail…'; render();
          setTimeout(() => { refreshing = false; statusMsg = 'Updated Just Now'; render(); }, 650);
          break;
      }
    });

    if (pendingDraft) {
      const d = pendingDraft; pendingDraft = null;
      startCompose({ to: d.to || '', subject: d.subject || '', body: d.body || '', title: d.subject || 'New Message' });
    } else render();

    return () => root.remove();
  }

  window.ClassicMail = {
    open,
    compose(draft) {
      pendingDraft = draft || {};
      window.PhoneUI?.launch('mail');
    }
  };
})();
