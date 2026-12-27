// iOS 5.1 Reminders: 1:1 recreation matching Apple's iPhone User Guide (Ch. 19)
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
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const is24h = () => !!window.PhoneUI?.settings?.clock24;

  const LISTS_ICON = `<svg viewBox="0 0 18 16" fill="currentColor" aria-hidden="true">
    <circle cx="2" cy="3" r="1.4"/><rect x="5" y="2" width="12" height="2" rx="1"/>
    <circle cx="2" cy="8" r="1.4"/><rect x="5" y="7" width="12" height="2" rx="1"/>
    <circle cx="2" cy="13" r="1.4"/><rect x="5" y="12" width="12" height="2" rx="1"/>
  </svg>`;
  const CHECK_ICON = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 8.5l3.3 3.4L13 4.2"/>
  </svg>`;

  function loadLists() {
    const raw = read('reminderLists', ['Reminders', 'Groceries']);
    if (!Array.isArray(raw) || !raw.length) return ['Reminders'];
    return raw.filter(s => typeof s === 'string' && s.trim());
  }
  function loadItems() {
    const today = dateKey(new Date());
    const raw = read('reminders', [
      { id: 'r1', text: 'Pick up film', list: 'Reminders', checked: false, date: today, time: '15:00', priority: 0, notes: '' },
      { id: 'r2', text: 'Buy lemons and mint', list: 'Groceries', checked: false, date: '', time: '', priority: 1, notes: 'Fresh mint from market' },
      { id: 'r3', text: 'Book ferry tickets', list: 'Reminders', checked: true, date: today, time: '10:00', priority: 0, notes: '' }
    ]);
    if (!Array.isArray(raw)) return [];
    return raw.map((item, i) => ({
      id: item.id || ('rm-' + i + '-' + (item.text || '').slice(0, 6)),
      text: typeof item.text === 'string' ? item.text : '',
      list: item.list || 'Reminders',
      checked: !!item.checked,
      date: item.date || '',
      time: item.time || '',
      repeat: item.repeat || 'Never',
      priority: Number(item.priority) || 0,
      notes: item.notes || ''
    }));
  }

  let lists = loadLists();
  let items = loadItems();
  const persist = () => { save('reminderLists', lists); save('reminders', items); };

  function fmtDue(item) {
    if (!item.date) return { text: '', overdue: false };
    const today = dateKey(new Date());
    const tom = dateKey(new Date(Date.now() + 86400000));
    const yes = dateKey(new Date(Date.now() - 86400000));
    const d = new Date(item.date + 'T12:00:00');
    let dayStr = item.date === today ? 'Today' : item.date === tom ? 'Tomorrow' : item.date === yes ? 'Yesterday'
      : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
    let timeStr = '';
    if (item.time) {
      const [h, m] = item.time.split(':').map(Number);
      timeStr = is24h() ? ` ${pad(h)}:${pad(m)}` : ` ${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
    }
    let overdue = false;
    if (!item.checked) {
      const dueMs = new Date(item.date + 'T' + (item.time || '23:59') + ':00').getTime();
      overdue = Number.isFinite(dueMs) && dueMs < Date.now();
    }
    return { text: dayStr + timeStr + (item.repeat && item.repeat !== 'Never' ? ' · ' + item.repeat : ''), overdue };
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'rm-app';
    container.replaceChildren(root);

    // Pages in List mode: index 0 = 'Completed', index 1..N = lists[0..N-1]
    let mode = 'list'; // 'list' | 'date'
    let pageIdx = 1; // default to 'Reminders'
    let cardAnim = '';
    let selectedDate = new Date();
    let inlineAdding = false;
    let swipedId = '';
    let modal = null; // null | { type:'lists', editing:false, query:'' } | { type:'detail', draft }

    const pages = () => ['Completed', ...lists];
    const currentPageName = () => pages()[Math.max(0, Math.min(pageIdx, pages().length - 1))];

    function visibleItems() {
      if (mode === 'date') {
        const key = dateKey(selectedDate);
        return items.filter(it => it.date === key);
      }
      const name = currentPageName();
      if (name === 'Completed') return items.filter(it => it.checked);
      return items.filter(it => !it.checked && it.list === name);
    }

    function renderRow(it) {
      const due = fmtDue(it);
      const marks = it.priority > 0 ? `<span class="rm-prio ${it.priority >= 3 ? 'high' : ''}">${'!'.repeat(it.priority)}</span>` : '';
      return `<div class="rm-item-wrap" data-rm-id="${esc(it.id)}">
        <button type="button" class="rm-check" data-rm="toggle" data-arg="${esc(it.id)}" aria-label="${it.checked ? 'Mark incomplete' : 'Mark complete'}">
          <span class="rm-box ${it.checked ? 'checked' : ''}">${it.checked ? CHECK_ICON : ''}</span>
        </button>
        <button type="button" class="rm-item-body" data-rm="detail" data-arg="${esc(it.id)}">
          <div class="rm-item-title ${it.checked ? 'done' : ''}">${marks}${esc(it.text)}</div>
          ${due.text ? `<div class="rm-item-sub ${due.overdue ? 'overdue' : ''}">${esc(due.text)}</div>` : ''}
        </button>
        ${swipedId === it.id ? `<button type="button" class="rm-item-del ios5-del-in" data-rm="swipeDel" data-arg="${esc(it.id)}">Delete</button>` : ''}
      </div>`;
    }

    function renderDateCalendar() {
      const year = selectedDate.getFullYear(), month = selectedDate.getMonth();
      const firstDow = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const cellsCount = Math.ceil((firstDow + daysInMonth) / 7) * 7;
      const todayStr = dateKey(new Date()), selStr = dateKey(selectedDate);
      const label = selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const cells = Array.from({ length: cellsCount }, (_, i) => {
        const d = new Date(year, month, i - firstDow + 1);
        const key = dateKey(d);
        const has = items.some(it => it.date === key);
        const cls = [
          d.getMonth() !== month ? 'ghost' : '',
          key === todayStr ? 'today' : '',
          key === selStr ? 'selected' : ''
        ].filter(Boolean).join(' ');
        return `<button type="button" class="rm-date-cell ${cls}" data-rm="pickDate" data-arg="${key}">${d.getDate()}${has ? '<i></i>' : ''}</button>`;
      }).join('');
      return `<div class="rm-date-cal">
        <div class="rm-date-bar">
          <button type="button" data-rm="prevMonth" aria-label="Previous month">◀</button>
          <span>${esc(label)}</span>
          <button type="button" data-rm="nextMonth" aria-label="Next month">▶</button>
        </div>
        <div class="rm-date-dow">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(s => `<span>${s}</span>`).join('')}</div>
        <div class="rm-date-grid">${cells}</div>
      </div>`;
    }

    function renderModal() {
      if (!modal) return '';
      if (modal.type === 'lists') {
        const q = (modal.query || '').trim().toLowerCase();
        const searchHits = q ? items.filter(it => it.text.toLowerCase().includes(q) || it.notes.toLowerCase().includes(q)) : [];
        return `<div class="rm-modal rm-drawer">
          <div class="rm-nav">
            <div><button type="button" class="rm-btn ${modal.editing ? 'blue' : ''}" data-rm="listsEdit">${modal.editing ? 'Done' : 'Edit'}</button></div>
            <strong>Lists</strong>
            <div><button type="button" class="rm-btn blue" data-rm="closeModal">Done</button></div>
          </div>
          <div class="rm-drawer-search">
            <input type="search" id="rm-drawer-q" placeholder="Search" aria-label="Search reminders" value="${esc(modal.query || '')}" autocomplete="off">
          </div>
          <div class="rm-list" style="background:#f8f6ee">
            ${q
              ? (searchHits.map(renderRow).join('') || '<div style="padding:36px;text-align:center;color:#888;font-weight:700">No Matching Reminders</div>')
              : `${modal.editing ? `<div class="rm-drawer-add">
                  <input type="text" id="rm-new-list" placeholder="New List Name" aria-label="New list name" maxlength="32">
                  <button type="button" class="rm-btn blue" data-rm="createList">Add</button>
                </div>` : ''}
                <button type="button" class="rm-drawer-row" data-rm="jumpPage" data-arg="0">
                  Completed<span>${items.filter(it => it.checked).length}</span>
                </button>
                ${lists.map((name, i) => `<div style="display:flex;align-items:center;border-bottom:1px solid #d6d1c4;background:#f8f6ee">
                  <button type="button" class="rm-drawer-row" style="flex:1;border-bottom:0" data-rm="jumpPage" data-arg="${i + 1}">
                    ${esc(name)}<span>${items.filter(it => !it.checked && it.list === name).length}</span>
                  </button>
                  ${modal.editing && lists.length > 1 ? `<button type="button" class="rm-item-del" style="position:static;margin-right:10px" data-rm="delList" data-arg="${i}">Delete</button>` : ''}
                </div>`).join('')}`}
          </div>
        </div>`;
      }
      if (modal.type === 'detail') {
        const d = modal.draft;
        return `<div class="rm-modal">
          <div class="rm-blue-nav">
            <div><button type="button" class="rm-blue-btn" data-rm="closeModal">Cancel</button></div>
            <strong>Details</strong>
            <div><button type="button" class="rm-blue-btn done" data-rm="saveDetail">Done</button></div>
          </div>
          <div class="rm-stripes">
            <div class="rm-group">
              <div class="rm-grow"><input type="text" id="rm-d-text" value="${esc(d.text)}" placeholder="Reminder" aria-label="Title"></div>
            </div>
            <div class="rm-group">
              <div class="rm-grow">
                Remind Me
                <button type="button" class="rm-switch" role="switch" aria-checked="${!!d.hasDate}" data-rm="toggleRemind">
                  <span class="on">ON</span><span class="off">OFF</span><i></i>
                </button>
              </div>
              ${d.hasDate ? `
                <div class="rm-grow">Date<input type="date" id="rm-d-date" value="${esc(d.date || dateKey(new Date()))}"></div>
                <div class="rm-grow">Time<input type="time" id="rm-d-time" value="${esc(d.time || '09:00')}"></div>
                <div class="rm-grow">Repeat
                  <select id="rm-d-repeat" aria-label="Repeat">
                    ${['Never', 'Every Day', 'Every Week', 'Every Month', 'Every Year'].map(r =>
                      `<option value="${r}" ${d.repeat === r ? 'selected' : ''}>${r}</option>`).join('')}
                  </select>
                </div>` : ''}
            </div>
            <div class="rm-group">
              <div class="rm-grow">
                Priority
                <div class="rm-prio-seg">
                  ${[['None', 0], ['!', 1], ['!!', 2], ['!!!', 3]].map(([lbl, val]) =>
                    `<button type="button" class="${d.priority === val ? 'active' : ''}" data-rm="setPrio" data-arg="${val}">${lbl}</button>`
                  ).join('')}
                </div>
              </div>
              <div class="rm-grow">
                List
                <select id="rm-d-list" aria-label="List">
                  ${lists.map(l => `<option value="${esc(l)}" ${d.list === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="rm-group">
              <div class="rm-grow"><textarea id="rm-d-notes" placeholder="Notes" aria-label="Notes">${esc(d.notes)}</textarea></div>
            </div>
            <button type="button" class="rm-red-wide" data-rm="deleteDetail">Delete</button>
          </div>
        </div>`;
      }
      return '';
    }

    function render(focusInline = false) {
      const pageList = pages();
      pageIdx = Math.max(0, Math.min(pageIdx, pageList.length - 1));
      const rows = visibleItems();
      const heading = mode === 'date'
        ? selectedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
        : currentPageName();
      const isCompleted = mode === 'list' && currentPageName() === 'Completed';
      const rightBtn = inlineAdding
        ? '<button type="button" class="rm-btn blue" data-rm="commitInline">Done</button>'
        : '<button type="button" class="rm-btn plus" data-rm="startInline" aria-label="Add Reminder">+</button>';

      root.innerHTML = `<div class="rm-nav">
          <div><button type="button" class="rm-btn lists-btn" data-rm="openLists" aria-label="Lists">${LISTS_ICON}</button></div>
          <div class="rm-seg" role="tablist">
            <button type="button" class="${mode === 'list' ? 'active' : ''}" data-rm="mode" data-arg="list">List</button>
            <button type="button" class="${mode === 'date' ? 'active' : ''}" data-rm="mode" data-arg="date">Date</button>
          </div>
          <div>${rightBtn}</div>
        </div>
        <div class="rm-stage">
          <div class="rm-card ${cardAnim}">
            ${mode === 'date' ? renderDateCalendar() : ''}
            <div class="rm-card-head ${isCompleted ? 'completed' : ''}">
              <h2>${esc(heading)}</h2><span>${rows.length}</span>
            </div>
            <div class="rm-list">
              ${rows.map(renderRow).join('')}
              ${!isCompleted && inlineAdding ? `<div class="rm-inline-row">
                <div class="rm-check"><span class="rm-box"></span></div>
                <input type="text" id="rm-inline-input" placeholder="New Reminder…" aria-label="New reminder" autocomplete="off">
              </div>` : ''}
              ${!isCompleted && !inlineAdding ? '<button type="button" class="rm-blank-tap" data-rm="startInline" aria-label="Add reminder"></button>' : ''}
            </div>
          </div>
          <div class="rm-dots">
            ${mode === 'list' ? pageList.map((name, i) =>
              `<button type="button" class="${i === pageIdx ? 'active' : ''}" data-rm="jumpPage" data-arg="${i}" aria-label="${esc(name)}"></button>`
            ).join('') : ''}
          </div>
        </div>${renderModal()}`;

      if (focusInline) root.querySelector('#rm-inline-input')?.focus();
      cardAnim = '';
      if (modal?.type === 'lists' && modal.query) {
        const inp = root.querySelector('#rm-drawer-q');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    function commitInline() {
      const inp = root.querySelector('#rm-inline-input');
      const text = inp?.value.trim() || '';
      inlineAdding = false;
      if (text) {
        const targetList = mode === 'list' && currentPageName() !== 'Completed' ? currentPageName() : lists[0];
        items.push({
          id: 'rm-' + Date.now(),
          text,
          list: targetList,
          checked: false,
          date: mode === 'date' ? dateKey(selectedDate) : '',
          time: '',
          repeat: 'Never',
          priority: 0,
          notes: ''
        });
        persist();
      }
      render();
    }

    // Horizontal swipe on rows (delete) or on card header/empty space (switch list page)
    let swipe = null;
    root.addEventListener('pointerdown', e => {
      if (modal || e.button !== 0) return;
      const row = e.target.closest('.rm-item-wrap');
      swipe = { x: e.clientX, y: e.clientY, id: row?.dataset.rmId || '' };
    });
    root.addEventListener('pointermove', e => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.abs(dx) < 34 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      const s = swipe;
      swipe = null;
      if (s.id) {
        swipedId = swipedId === s.id ? '' : s.id;
        render();
      } else if (mode === 'list') {
        const next = Math.max(0, Math.min(pages().length - 1, pageIdx + (dx < 0 ? 1 : -1)));
        if (next !== pageIdx) {
          cardAnim = next > pageIdx ? 'ios5-step-next' : 'ios5-step-prev';
          pageIdx = next; inlineAdding = false; swipedId = ''; render();
        }
      }
    });
    root.addEventListener('pointerup', () => { swipe = null; });
    root.addEventListener('pointercancel', () => { swipe = null; });

    root.addEventListener('input', e => {
      if (e.target.id === 'rm-drawer-q' && modal?.type === 'lists') {
        modal.query = e.target.value;
        render();
      } else if (modal?.type === 'detail') {
        if (e.target.id === 'rm-d-text') modal.draft.text = e.target.value;
        if (e.target.id === 'rm-d-date') modal.draft.date = e.target.value;
        if (e.target.id === 'rm-d-time') modal.draft.time = e.target.value;
        if (e.target.id === 'rm-d-notes') modal.draft.notes = e.target.value;
      }
    });
    root.addEventListener('change', e => {
      if (modal?.type === 'detail') {
        if (e.target.id === 'rm-d-repeat') modal.draft.repeat = e.target.value;
        if (e.target.id === 'rm-d-list') modal.draft.list = e.target.value;
      }
    });
    root.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.id === 'rm-inline-input') {
        e.preventDefault();
        commitInline();
      } else if (e.key === 'Enter' && e.target.id === 'rm-new-list') {
        e.preventDefault();
        root.querySelector('[data-rm=createList]')?.click();
      }
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-rm]');
      if (!target) {
        if (swipedId) { swipedId = ''; render(); }
        return;
      }
      const act = target.dataset.rm;
      const arg = target.dataset.arg;

      switch (act) {
        case 'mode':
          mode = arg; inlineAdding = false; swipedId = ''; render(); break;
        case 'openLists':
          inlineAdding = false; swipedId = '';
          modal = { type: 'lists', editing: false, query: '' };
          render(); break;
        case 'listsEdit':
          modal.editing = !modal.editing; render(); break;
        case 'createList': {
          const name = root.querySelector('#rm-new-list')?.value.trim();
          if (name && !lists.includes(name)) {
            lists.push(name);
            persist();
          }
          render(); break;
        }
        case 'delList': {
          const i = Number(arg);
          const removed = lists.splice(i, 1)[0];
          items = items.filter(it => it.list !== removed);
          persist();
          render(); break;
        }
        case 'jumpPage': {
          const next = Number(arg);
          if (mode === 'list' && next !== pageIdx) cardAnim = next > pageIdx ? 'ios5-step-next' : 'ios5-step-prev';
          mode = 'list';
          pageIdx = next;
          modal = null; inlineAdding = false; swipedId = '';
          render(); break;
        }
        case 'startInline':
          if (mode === 'list' && currentPageName() === 'Completed') pageIdx = 1;
          inlineAdding = true; swipedId = '';
          render(true); break;
        case 'commitInline':
          commitInline(); break;
        case 'toggle': {
          const it = items.find(x => x.id === arg);
          if (it) { it.checked = !it.checked; persist(); render(); }
          break;
        }
        case 'swipeDel':
          items = items.filter(x => x.id !== arg);
          swipedId = ''; persist(); render(); break;
        case 'detail': {
          if (swipedId) { swipedId = ''; render(); break; }
          const it = items.find(x => x.id === arg);
          if (!it) break;
          modal = { type: 'detail', draft: { ...it, hasDate: !!it.date } };
          render(); break;
        }
        case 'toggleRemind':
          modal.draft.hasDate = !modal.draft.hasDate;
          if (modal.draft.hasDate && !modal.draft.date) modal.draft.date = dateKey(new Date());
          render(); break;
        case 'setPrio':
          modal.draft.priority = Number(arg); render(); break;
        case 'saveDetail': {
          const d = modal.draft;
          const orig = items.find(x => x.id === d.id);
          if (orig && d.text.trim()) {
            orig.text = d.text.trim();
            orig.date = d.hasDate ? (d.date || dateKey(new Date())) : '';
            orig.time = d.hasDate ? (d.time || '') : '';
            orig.repeat = d.hasDate ? (d.repeat || 'Never') : 'Never';
            orig.priority = d.priority;
            orig.list = d.list;
            orig.notes = d.notes || '';
            persist();
          }
          modal = null; render(); break;
        }
        case 'deleteDetail':
          items = items.filter(x => x.id !== modal.draft.id);
          persist(); modal = null; render(); break;
        case 'closeModal':
          modal = null; render(); break;
        case 'pickDate':
          selectedDate = new Date(arg + 'T12:00:00'); render(); break;
        case 'prevMonth':
          selectedDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1); render(); break;
        case 'nextMonth':
          selectedDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 1); render(); break;
      }
    });

    render();
    return () => root.remove();
  }

  window.ClassicReminders = { open };
})();
