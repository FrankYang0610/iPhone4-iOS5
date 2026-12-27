// iOS 5.1 Calendar: 1:1 recreation matching Apple's iPhone User Guide (Ch. 10)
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

  const CALENDARS = [
    { id: 'home', name: 'Home', color: '#2b7de9', bg: '#dcebff', border: '#5c9ff0', ink: '#144482' },
    { id: 'work', name: 'Work', color: '#39a82b', bg: '#dff5db', border: '#61c254', ink: '#1d5c16' },
    { id: 'personal', name: 'Personal', color: '#9c41d1', bg: '#f0dff9', border: '#b66ce0', ink: '#551d78' },
    { id: 'birthdays', name: 'Birthdays', color: '#e67e22', bg: '#fdebd8', border: '#eba057', ink: '#7d3e08' }
  ];
  const calById = id => CALENDARS.find(c => c.id === id) || CALENDARS[0];

  const PREV_SVG = '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M10 1L2 7l8 6z"/></svg>';
  const NEXT_SVG = '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M4 1l8 6-8 6z"/></svg>';
  const TRAY_SVG = `<svg viewBox="0 0 20 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 3h14l2 8v4H1v-4l2-8Z"/><path d="M1 11h5.5l1.5 2h4l1.5-2H19"/>
  </svg>`;

  function defaultEvents() {
    const today = new Date();
    const tom = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const nextWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
    return [
      {
        id: 'ev1', text: 'Morning Coffee', location: 'Ferry Building',
        date: dateKey(today), time: '09:30', endTime: '10:30', allDay: false,
        calendar: 'home', repeat: 'Never', alert: '15 minutes before', notes: ''
      },
      {
        id: 'ev2', text: 'Design Review', location: 'Infinite Loop',
        date: dateKey(today), time: '14:00', endTime: '15:30', allDay: false,
        calendar: 'work', repeat: 'Never', alert: '30 minutes before', notes: 'Bring prototype sketches'
      },
      {
        id: 'ev3', text: 'Ferry to Sausalito', location: 'Pier 1',
        date: dateKey(tom), time: '10:00', endTime: '12:00', allDay: false,
        calendar: 'personal', repeat: 'Never', alert: '1 hour before', notes: ''
      },
      {
        id: 'ev4', text: 'Film Pickup', location: 'Photo Studio',
        date: dateKey(nextWeek), time: '', endTime: '', allDay: true,
        calendar: 'home', repeat: 'Never', alert: 'None', notes: ''
      }
    ];
  }

  function loadEvents() {
    const raw = read('events', null);
    if (!Array.isArray(raw)) return defaultEvents();
    return raw.map((ev, i) => ({
      id: ev.id || ('ev-' + i + '-' + (ev.date || '')),
      text: typeof ev.text === 'string' ? ev.text : 'Event',
      location: ev.location || '',
      date: ev.date || dateKey(new Date()),
      time: ev.time || '',
      endTime: ev.endTime || '',
      allDay: ev.allDay !== undefined ? !!ev.allDay : !ev.time,
      calendar: ev.calendar || 'home',
      repeat: ev.repeat || 'Never',
      alert: ev.alert || 'None',
      notes: ev.notes || ''
    }));
  }

  let events = loadEvents();
  let visibleCals = new Set(read('visibleCalendars', CALENDARS.map(c => c.id)));
  const persist = () => {
    events.sort((a, b) => (a.date + (a.allDay ? '00:00' : a.time)).localeCompare(b.date + (b.allDay ? '00:00' : b.time)));
    save('events', events);
    save('visibleCalendars', [...visibleCals]);
  };

  function fmtTimeStr(hhmm) {
    if (!hhmm) return '';
    const [h, m] = hhmm.split(':').map(Number);
    if (!Number.isFinite(h)) return '';
    if (is24h()) return `${pad(h)}:${pad(m || 0)}`;
    return `${h % 12 || 12}:${pad(m || 0)} ${h < 12 ? 'AM' : 'PM'}`;
  }
  function hourLabel(h) {
    if (is24h()) return `${pad(h)}:00`;
    if (h === 0) return '12 AM';
    if (h === 12) return 'Noon';
    return h < 12 ? `${h} AM` : `${h - 12} PM`;
  }
  function minsOf(hhmm, fallback) {
    if (!hhmm || !hhmm.includes(':')) return fallback;
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + (m || 0);
  }
  function plusHour(hhmm) {
    const mins = Math.min(23 * 60 + 45, minsOf(hhmm, 9 * 60) + 60);
    return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'cl-app';
    container.replaceChildren(root);

    let mode = 'Month'; // 'List' | 'Day' | 'Month'
    let stepAnim = '';
    let selected = new Date();
    let modal = null; // null | { type:'calendars' } | { type:'inbox' } | { type:'detail', id } | { type:'edit', draft, isNew }

    const activeEvents = () => events.filter(e => visibleCals.has(e.calendar));

    function renderEventRow(ev) {
      const cal = calById(ev.calendar);
      return `<button type="button" class="cl-ev-row" data-cl="detail" data-arg="${esc(ev.id)}">
        <span class="cl-ev-time">${ev.allDay ? 'all-day' : esc(fmtTimeStr(ev.time))}</span>
        <span class="cl-dot" style="background:${cal.color}"></span>
        <span class="cl-ev-info">
          <div class="cl-ev-title">${esc(ev.text)}</div>
          ${ev.location ? `<div class="cl-ev-loc">${esc(ev.location)}</div>` : ''}
        </span>
        <i class="cl-ev-chev"></i>
      </button>`;
    }

    function renderMonth() {
      const year = selected.getFullYear(), month = selected.getMonth();
      const firstDow = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const count = Math.ceil((firstDow + daysInMonth) / 7) * 7;
      const todayStr = dateKey(new Date()), selStr = dateKey(selected);
      const vis = activeEvents();
      const label = selected.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const cells = Array.from({ length: count }, (_, i) => {
        const d = new Date(year, month, i - firstDow + 1);
        const key = dateKey(d);
        const cls = [
          d.getMonth() !== month ? 'ghost' : '',
          key === todayStr ? 'today' : '',
          key === selStr ? 'selected' : ''
        ].filter(Boolean).join(' ');
        const has = vis.some(e => e.date === key);
        return `<button type="button" class="cl-day ${cls}" data-cl="date" data-arg="${key}">${d.getDate()}${has ? '<i></i>' : ''}</button>`;
      }).join('');
      const dayEvents = vis.filter(e => e.date === selStr);
      return `<div class="cl-mhead">
          <button type="button" data-cl="prev" aria-label="Previous month">${PREV_SVG}</button>
          <span>${esc(label)}</span>
          <button type="button" data-cl="next" aria-label="Next month">${NEXT_SVG}</button>
        </div>
        <div class="cl-week">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<span>${d}</span>`).join('')}</div>
        <div class="cl-grid">${cells}</div>
        <div class="cl-scroll">${dayEvents.map(renderEventRow).join('') || '<div class="cl-empty">No Events</div>'}</div>`;
    }

    function renderDay() {
      const selStr = dateKey(selected);
      const isToday = selStr === dateKey(new Date());
      const label = selected.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
      const dayEvs = activeEvents().filter(e => e.date === selStr);
      const allDayEvs = dayEvs.filter(e => e.allDay);
      const timedEvs = dayEvs.filter(e => !e.allDay);
      const now = new Date();
      const nowTop = (now.getHours() * 60 + now.getMinutes()) * (44 / 60);

      const slots = Array.from({ length: 24 }, (_, h) =>
        `<button type="button" class="cl-hour-slot" data-cl="addAtHour" data-arg="${pad(h)}:00">
          <span class="cl-hour-lbl">${hourLabel(h)}</span><span class="cl-hour-line"></span>
        </button>`
      ).join('');
      const blocks = timedEvs.map(ev => {
        const cal = calById(ev.calendar);
        const startM = minsOf(ev.time, 9 * 60);
        const endM = Math.max(startM + 35, minsOf(ev.endTime, startM + 60));
        const top = (startM * 44 / 60).toFixed(1);
        const height = Math.max(24, ((endM - startM) * 44 / 60)).toFixed(1);
        return `<button type="button" class="cl-event-block" data-cl="detail" data-arg="${esc(ev.id)}"
          style="top:${top}px;height:${height}px;background:${cal.bg};border:1px solid ${cal.border};color:${cal.ink}">
          <b>${esc(ev.text)}</b>${ev.location ? `<small>${esc(ev.location)}</small>` : ''}
        </button>`;
      }).join('');

      return `<div class="cl-dhead">
          <button type="button" data-cl="prev" aria-label="Previous day">${PREV_SVG}</button>
          <span>${esc(label)}</span>
          <button type="button" data-cl="next" aria-label="Next day">${NEXT_SVG}</button>
        </div>
        ${allDayEvs.length ? `<div class="cl-allday-bar"><span>all-day</span>${allDayEvs.map(ev =>
          `<button type="button" class="cl-allday-pill" style="background:${calById(ev.calendar).color}" data-cl="detail" data-arg="${esc(ev.id)}">${esc(ev.text)}</button>`
        ).join('')}</div>` : ''}
        <div class="cl-scroll" id="cl-day-scroll">
          <div class="cl-timeline">${slots}${blocks}${isToday ? `<div class="cl-now-line" style="top:${nowTop.toFixed(1)}px"></div>` : ''}</div>
        </div>`;
    }

    function renderList() {
      const vis = activeEvents();
      if (!vis.length) return '<div class="cl-scroll"><div class="cl-empty">No Events</div></div>';
      const todayStr = dateKey(new Date());
      const groups = new Map();
      for (const ev of vis) {
        if (!groups.has(ev.date)) groups.set(ev.date, []);
        groups.get(ev.date).push(ev);
      }
      let html = '';
      for (const [key, list] of groups) {
        const d = new Date(key + 'T12:00:00');
        const dow = d.toLocaleDateString('en-US', { weekday: 'long' });
        const full = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        html += `<div class="cl-sec-head ${key === todayStr ? 'today' : ''}"><span>${esc(dow)}</span><span>${esc(full)}</span></div>`;
        html += list.map(renderEventRow).join('');
      }
      return `<div class="cl-scroll">${html}</div>`;
    }

    function renderModal() {
      if (!modal) return '';
      if (modal.type === 'calendars') {
        const allOn = CALENDARS.every(c => visibleCals.has(c.id));
        return `<div class="cl-modal">
          <div class="cl-bnav">
            <div></div><strong>Calendars</strong>
            <div><button type="button" class="cl-bbtn done" data-cl="closeModal">Done</button></div>
          </div>
          <div class="cl-stripes">
            <div class="cl-group">
              <button type="button" class="cl-grow" data-cl="toggleAllCals">
                All Calendars${allOn ? '<i class="cl-check"></i>' : ''}
              </button>
            </div>
            <div class="cl-group">
              ${CALENDARS.map(c => `<button type="button" class="cl-grow" data-cl="toggleCal" data-arg="${c.id}">
                <span class="cl-dot" style="background:${c.color};margin-right:10px"></span>${esc(c.name)}
                ${visibleCals.has(c.id) ? '<i class="cl-check"></i>' : ''}
              </button>`).join('')}
            </div>
          </div>
        </div>`;
      }
      if (modal.type === 'inbox') {
        return `<div class="cl-modal">
          <div class="cl-bnav">
            <div></div><strong>Invitations</strong>
            <div><button type="button" class="cl-bbtn done" data-cl="closeModal">Done</button></div>
          </div>
          <div class="cl-body"><div class="cl-empty">No Invitations</div></div>
        </div>`;
      }
      if (modal.type === 'detail') {
        const ev = events.find(e => e.id === modal.id);
        if (!ev) return '';
        const cal = calById(ev.calendar);
        const d = new Date(ev.date + 'T12:00:00');
        const dateLine = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        const timeLine = ev.allDay ? 'All-day' : `from ${fmtTimeStr(ev.time)}${ev.endTime ? ' to ' + fmtTimeStr(ev.endTime) : ''}`;
        return `<div class="cl-modal">
          <div class="cl-bnav">
            <div><button type="button" class="cl-bbtn back" data-cl="closeModal">Calendar</button></div>
            <strong>Event Details</strong>
            <div><button type="button" class="cl-bbtn" data-cl="editEvent" data-arg="${esc(ev.id)}">Edit</button></div>
          </div>
          <div class="cl-stripes">
            <div class="cl-group"><div class="cl-detail-head">
              <h3>${esc(ev.text)}</h3>
              ${ev.location ? `<p>${esc(ev.location)}</p>` : ''}
              <p>${esc(dateLine)}</p>
              <p>${esc(timeLine)}</p>
            </div></div>
            <div class="cl-group">
              <div class="cl-grow">Calendar<span class="cl-val"><span class="cl-dot" style="display:inline-block;background:${cal.color};margin-right:6px"></span>${esc(cal.name)}</span></div>
              <div class="cl-grow">Repeat<span class="cl-val">${esc(ev.repeat)}</span></div>
              <div class="cl-grow">Alert<span class="cl-val">${esc(ev.alert)}</span></div>
            </div>
            ${ev.notes ? `<div class="cl-group"><div class="cl-detail-head"><p style="color:#222;white-space:pre-wrap">${esc(ev.notes)}</p></div></div>` : ''}
            <button type="button" class="cl-red-wide" data-cl="deleteEvent" data-arg="${esc(ev.id)}">Delete Event</button>
          </div>
        </div>`;
      }
      if (modal.type === 'edit') {
        const d = modal.draft;
        return `<div class="cl-modal">
          <div class="cl-bnav">
            <div><button type="button" class="cl-bbtn" data-cl="closeModal">Cancel</button></div>
            <strong>${modal.isNew ? 'Add Event' : 'Edit Event'}</strong>
            <div><button type="button" class="cl-bbtn done" data-cl="saveEvent">Done</button></div>
          </div>
          <div class="cl-stripes">
            <div class="cl-group">
              <div class="cl-grow"><input type="text" id="cl-f-title" value="${esc(d.text)}" placeholder="Title" aria-label="Title"></div>
              <div class="cl-grow"><input type="text" id="cl-f-loc" value="${esc(d.location)}" placeholder="Location" aria-label="Location"></div>
            </div>
            <div class="cl-group">
              <div class="cl-grow">All-day
                <button type="button" class="cl-switch" role="switch" aria-checked="${d.allDay}" data-cl="toggleAllDay">
                  <span class="on">ON</span><span class="off">OFF</span><i></i>
                </button>
              </div>
              <div class="cl-grow">Date<input type="date" id="cl-f-date" value="${esc(d.date)}"></div>
              ${d.allDay ? '' : `
                <div class="cl-grow">Starts<input type="time" id="cl-f-start" value="${esc(d.time || '09:00')}"></div>
                <div class="cl-grow">Ends<input type="time" id="cl-f-end" value="${esc(d.endTime || plusHour(d.time || '09:00'))}"></div>`}
            </div>
            <div class="cl-group">
              <div class="cl-grow">Repeat
                <select id="cl-f-repeat">${['Never', 'Every Day', 'Every Week', 'Every 2 Weeks', 'Every Month', 'Every Year'].map(r =>
                  `<option value="${r}" ${d.repeat === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
              </div>
              <div class="cl-grow">Alert
                <select id="cl-f-alert">${['None', 'At time of event', '5 minutes before', '15 minutes before', '30 minutes before', '1 hour before', '1 day before'].map(a =>
                  `<option value="${a}" ${d.alert === a ? 'selected' : ''}>${a}</option>`).join('')}</select>
              </div>
              <div class="cl-grow">Calendar
                <select id="cl-f-cal">${CALENDARS.map(c =>
                  `<option value="${c.id}" ${d.calendar === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select>
              </div>
            </div>
            <div class="cl-group">
              <div class="cl-grow"><textarea id="cl-f-notes" placeholder="Notes" aria-label="Notes">${esc(d.notes)}</textarea></div>
            </div>
            ${modal.isNew ? '' : `<button type="button" class="cl-red-wide" data-cl="deleteEvent" data-arg="${esc(d.id)}">Delete Event</button>`}
          </div>
        </div>`;
      }
      return '';
    }

    function render(scrollDay = false) {
      const body = mode === 'Month' ? renderMonth() : mode === 'Day' ? renderDay() : renderList();
      root.innerHTML = `<div class="cl-nav">
          <div><button type="button" class="cl-sbtn" data-cl="calendars">Calendars</button></div>
          <strong>Calendar</strong>
          <div><button type="button" class="cl-sbtn plus" data-cl="add" aria-label="Add Event">+</button></div>
        </div>
        <div class="cl-body ${stepAnim}">${body}</div>
        <div class="cl-toolbar">
          <button type="button" class="cl-sbtn" data-cl="today">Today</button>
          <div class="cl-seg" role="tablist">
            ${['List', 'Day', 'Month'].map(m =>
              `<button type="button" class="${mode === m ? 'active' : ''}" data-cl="mode" data-arg="${m}">${m}</button>`
            ).join('')}
          </div>
          <button type="button" class="cl-sbtn tray" data-cl="inbox" aria-label="Invitations">${TRAY_SVG}</button>
        </div>${renderModal()}`;

      stepAnim = '';
      if (scrollDay && mode === 'Day') {
        const sc = root.querySelector('#cl-day-scroll');
        if (sc) sc.scrollTop = 8 * 44; // 8:00 AM classic iOS default scroll
      }
      if (modal?.type === 'edit' && modal.isNew) root.querySelector('#cl-f-title')?.focus();
    }

    function openAdd(startTime = '09:00') {
      modal = {
        type: 'edit', isNew: true,
        draft: {
          id: 'ev-' + Date.now(), text: '', location: '', date: dateKey(selected),
          time: startTime, endTime: plusHour(startTime), allDay: false,
          calendar: 'home', repeat: 'Never', alert: '15 minutes before', notes: ''
        }
      };
      render();
    }

    root.addEventListener('input', e => {
      if (modal?.type !== 'edit') return;
      const d = modal.draft;
      if (e.target.id === 'cl-f-title') d.text = e.target.value;
      if (e.target.id === 'cl-f-loc') d.location = e.target.value;
      if (e.target.id === 'cl-f-date') d.date = e.target.value;
      if (e.target.id === 'cl-f-start') d.time = e.target.value;
      if (e.target.id === 'cl-f-end') d.endTime = e.target.value;
      if (e.target.id === 'cl-f-notes') d.notes = e.target.value;
    });
    root.addEventListener('change', e => {
      if (modal?.type !== 'edit') return;
      const d = modal.draft;
      if (e.target.id === 'cl-f-repeat') d.repeat = e.target.value;
      if (e.target.id === 'cl-f-alert') d.alert = e.target.value;
      if (e.target.id === 'cl-f-cal') d.calendar = e.target.value;
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-cl]');
      if (!target) return;
      const act = target.dataset.cl;
      const arg = target.dataset.arg;

      switch (act) {
        case 'mode':
          mode = arg; render(mode === 'Day'); break;
        case 'today':
          selected = new Date();
          if (mode === 'List') mode = 'Day';
          render(mode === 'Day'); break;
        case 'date':
          selected = new Date(arg + 'T12:00:00'); render(); break;
        case 'prev':
        case 'next': {
          const step = act === 'prev' ? -1 : 1;
          stepAnim = step > 0 ? 'ios5-step-next' : 'ios5-step-prev';
          if (mode === 'Month') selected = new Date(selected.getFullYear(), selected.getMonth() + step, 1);
          else selected = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() + step);
          render(mode === 'Day'); break;
        }
        case 'calendars':
          modal = { type: 'calendars' }; render(); break;
        case 'toggleCal':
          if (visibleCals.has(arg)) visibleCals.delete(arg);
          else visibleCals.add(arg);
          persist(); render(); break;
        case 'toggleAllCals':
          if (CALENDARS.every(c => visibleCals.has(c.id))) visibleCals.clear();
          else CALENDARS.forEach(c => visibleCals.add(c.id));
          persist(); render(); break;
        case 'inbox':
          modal = { type: 'inbox' }; render(); break;
        case 'add':
          openAdd('09:00'); break;
        case 'addAtHour':
          openAdd(arg); break;
        case 'detail':
          modal = { type: 'detail', id: arg }; render(); break;
        case 'editEvent': {
          const ev = events.find(x => x.id === arg);
          if (!ev) break;
          modal = { type: 'edit', isNew: false, draft: { ...ev } }; render(); break;
        }
        case 'toggleAllDay':
          modal.draft.allDay = !modal.draft.allDay; render(); break;
        case 'saveEvent': {
          const d = modal.draft;
          if (!d.text.trim()) { root.querySelector('#cl-f-title')?.focus(); return; }
          const entry = {
            ...d,
            text: d.text.trim(),
            location: (d.location || '').trim(),
            date: d.date || dateKey(selected),
            time: d.allDay ? '' : (d.time || '09:00'),
            endTime: d.allDay ? '' : (d.endTime || plusHour(d.time || '09:00'))
          };
          if (modal.isNew) events.push(entry);
          else {
            const idx = events.findIndex(x => x.id === entry.id);
            if (idx >= 0) events[idx] = entry;
          }
          selected = new Date(entry.date + 'T12:00:00');
          persist();
          modal = null;
          render(mode === 'Day'); break;
        }
        case 'deleteEvent':
          events = events.filter(x => x.id !== arg);
          persist(); modal = null; render(mode === 'Day'); break;
        case 'closeModal':
          modal = null; render(); break;
      }
    });

    render();
    return () => root.remove();
  }

  window.ClassicCalendar = { open };
})();
