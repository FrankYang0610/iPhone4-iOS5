// Local iPhone applications. Calls, messages, and mail never leave this device.
(() => {
  'use strict';

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('ios5.' + key)) ?? fallback; }
    catch { return fallback; }
  };
  function save(key, value) {
    try { localStorage.setItem('ios5.' + key, JSON.stringify(value)); }
    catch { /* The current app still works in a nonpersistent web view. */ }
  }

  const esc = text => String(text).replace(/[&<>"']/g, c =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  const pad = n => String(n).padStart(2, '0');
  const clock24 = () => !!window.PhoneUI?.settings?.clock24;
  const time = date => date.toLocaleTimeString('en-US', {
    hour:clock24()?'2-digit':'numeric', minute:'2-digit', hourCycle:clock24()?'h23':'h12'
  });
  const day = date => date.toLocaleDateString('en-US', {month:'short', day:'numeric'});
  const fullDay = date => date.toLocaleDateString('en-US', {month:'long', day:'numeric', year:'numeric'});

  // Small monochrome glyphs for the glass tab bars and navigation buttons.
  const paths = {
    favorites:'M16 1l4.6 9.6L31 12l-7.5 7.4L25.4 30 16 25l-9.4 5 1.9-10.6L1 12l10.4-1.4z',
    recents:'M16 2a14 14 0 1 1-.01 0M15 5v12l9 5 1-2-8-4V5z',
    contacts:'M5 2h22a2 2 0 0 1 2 2v24a2 2 0 0 1-2 2H5V2M17 7c-6 0-5 7-3 9v2c-6 2-6 3-6 6h18c0-3 0-4-6-6v-2c2-2 3-9-3-9M1 6h6v3H1zm0 8h6v3H1zm0 8h6v3H1z',
    keypad:Array.from({length:12}, (_, i) => 'M' + (8+i%3*8) + ' ' + (2+Math.floor(i/3)*7) + 'a2.8 2.8 0 1 0 .01 0').join(''),
    voicemail:'M8 9a8 8 0 1 0 0 16h16a8 8 0 1 0-6.8-4h-2.4A8 8 0 0 0 8 9m0 4a4 4 0 1 1-.01 0m16 0a4 4 0 1 1-.01 0',
    world:'M16 1a15 15 0 1 0 .01 0M12 4l-6 4 2 6 5 2 1 5 4 6 3-6 2-3-2-3h-6l-3-3 5-5-2-2zM23 6l3 6-3 2-4-5z',
    alarm:'M16 6a12 12 0 1 0 .01 0M14 9v10h9v-2h-6V9zM1 12Q0 0 12 2zm30 0Q32 0 20 2zM6 25l-2 6 6-3zm20 0l2 6-6-3z',
    stopwatch:'M16 6a12 12 0 1 0 .01 0M15 9v10h2V9zM12 1h8v3h-3v2h-2V4h-3zm12 5l3-3 3 3-3 3z',
    timer:'M16 1a15 15 0 1 0 .01 0M16 4v12l10-6A12 12 0 0 0 16 4',
    call:'M3 2l5-1 5 8-4 4q3 7 10 10l4-4 8 5-1 5Q25 35 12 23T3 2',
    compose:'M3 5h16l-3 3H6v18h18v-9l3-3v15H3zM11 21l2-6L26 2l4 4-13 13zm16-20 1-1 4 4-1 1z',
    trash:'M9 3h5V1h4v2h5v2h5v3H4V5h5zM6 10h20l-2 20H8zm5 2v15h2V12zm8 0v15h2V12z',
    reply:'M2 15L16 3v7Q29 10 30 27Q24 18 16 19v8z',
    add:'M14 3h4v11h11v4H18v11h-4V18H3v-4h11z',
    person:'M12 3c-6 0-6 8-3 11v2c-6 2-7 4-7 9h16v-4h4v-3l-7-2v-2c3-3 3-11-3-11zm10 14h3v5h5v3h-5v5h-3v-5h-5v-3h5z',
    backspace:'M1 16L10 6h20v20H10zm11-4 4 4-4 4 2 2 4-4 4 4 2-2-4-4 4-4-2-2-4 4-4-4z',
    prev:'M4 16L27 3v26z', next:'M28 16L5 3v26z'
  };
  function icon(name, size = 22) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  }
  const btn = (action, text, cls='', arg='') => `<button type="button" class="${cls}" data-act="${action}" data-arg="${esc(arg)}">${text}</button>`;
  const nav = (title, left='', right='') => `<div class="ca-nav"><div>${left}</div><strong>${esc(title)}</strong><div>${right}</div></div>`;
  const back = (text, action='back') => btn(action, esc(text), 'ca-back');
  const done = (text='Done', action='done') => btn(action, text, 'ca-blue');
  const plus = () => btn('add', icon('add', 18));
  const tabs = (labels, active) => '<div class="ca-tabs">' + Object.entries(labels).map(([key, title]) =>
    btn('tab', icon(key, 30) + esc(title), key === active ? 'selected' : '', key)).join('') + '</div>';
  const empty = label => `<div class="ca-empty">${esc(label)}</div>`;
  const row = (action, label, i, cls='') => btn(action, label, 'ca-row ' + cls, i);
  const field = (name, placeholder, value='', type='text') =>
    `<input name="${name}" type="${type}" placeholder="${esc(placeholder)}" value="${esc(value)}" aria-label="${esc(placeholder)}" autocomplete="off">`;
  const contacts = () => read('contacts', [
    {name:'Alex Chen', number:'(415) 555-0124', favorite:true},
    {name:'Jamie Parker', number:'(650) 555-0149'},
    {name:'Morgan Lee', number:'(212) 555-0112'},
    {name:'Taylor Brooks', number:'(415) 555-0175'}
  ]);
  const digits = s => s.replace(/[^0-9*#]/g, '');
  const lookup = number => contacts().find(c => digits(c.number) === digits(number) && digits(number))?.name || number;
  let nextConversation = '';
  let nextCall = '';

  function phone(ctx) {
    const standalone = ctx.id === 'contacts';
    const labels = { favorites:'Favorites', recents:'Recents', contacts:'Contacts', keypad:'Keypad', voicemail:'Voicemail' };
    const book = contacts();
    const history = read('calls', []);
    let tab = standalone ? 'contacts' : 'keypad', screen, selection, number = '', started = 0;
    const keys = ['1','2 ABC','3 DEF','4 GHI','5 JKL','6 MNO','7 PQRS','8 TUV','9 WXYZ','✱','0 +','#'];

    function render() {
      screen = tab;
      let content = '';
      if (tab === 'keypad') {
        content = `<div class="ca-digits">${esc(number)}</div><div class="ca-keys">${keys.map(key => {
          const [n, abc=''] = key.split(' ');
          return btn('digit', `<b>${n}</b><small>${abc}</small>`, '', n === '✱' ? '*' : n);
        }).join('')}</div><div class="ca-callbar">${btn('add', icon('person', 28))}${btn('call', icon('call', 24)+'Call', 'green')}${btn('erase', icon('backspace', 28))}</div>`;
      } else if (tab === 'voicemail') {
        content = nav('Voicemail') + empty('No Voicemail');
      } else if (tab === 'recents') {
        content = nav('Recents', '', history.length ? btn('clear','Clear') : '') +
          '<div class="ca-scroll">' + (history.map((item, i) => row('again',
            esc(lookup(item.number)) + `<small>${time(new Date(item.date))}</small>`, i)).join('') || empty('No Recent Calls')) + '</div>';
      } else {
        content = nav(tab === 'contacts' ? 'All Contacts' : 'Favorites', '', plus()) +
          (tab === 'contacts' ? '<div class="ca-search">' + field('search', 'Search', '', 'search') + '</div>' : '') +
          '<div class="ca-scroll">' + (book.map((c, i) => tab === 'contacts' || c.favorite ?
            row('contact', esc(c.name), i, 'ca-more') : '').join('') || empty('No Favorites')) + '</div>';
      }
      ctx.paint(content + (standalone ? '' : tabs(labels, tab)));
      if (tab === 'keypad' && number.length > 15) ctx.$('.ca-digits').style.fontSize = '26px';
    }
    function detail(index) {
      screen = 'detail';
      selection = index;
      const c = book[index];
      ctx.paint(nav('Info', back(labels[tab]), btn('edit','Edit')) +
        `<div class="ca-stripes"><h2>${esc(c.name)}</h2><div class="ca-group">${row('dial','<em>mobile</em>'+esc(c.number))}</div>
        <div class="ca-group">${row('message','Send Message')}${row('favorite', c.favorite ? 'Remove from Favorites' : 'Add to Favorites')}</div></div>`);
    }
    function edit(index) {
      selection = index;
      screen = 'form';
      ctx.paint(nav(index < 0 ? 'New Contact' : 'Edit Contact', btn('back','Cancel'), done()) +
        `<div class="ca-stripes"><div class="ca-group">${field('name','Name',book[index]?.name)}${field('number','Phone',book[index]?.number ?? number,'tel')}</div>
        ${index < 0 ? '' : btn('delete', 'Delete Contact', 'ca-red ca-wide')}</div>`);
      ctx.focus('name');
    }
    function call(n) {
      if (!n) {
        if (history[0]) { number = history[0].number; render(); }
        return;
      }
      screen = 'call';
      started = Date.now();
      history.unshift({number:n, date:started});
      history.splice(50);
      save('calls', history);
      ctx.paint(`<div class="ca-calling"><h2>${esc(lookup(n))}</h2><div>Simulated call · <span>00:00</span></div>
        <div>${['mute','keypad','speaker','add call','hold','contacts'].map((label, i) =>
          btn('toggle', `<b>${['◖','⠿','◕','＋','Ⅱ','♟'][i]}</b>${label}`, '', i)).join('')}</div>
        ${btn('end', icon('call')+'End Call', 'ca-red ca-wide')}</div>`);
    }
    ctx.tick(() => {
      if (screen !== 'call') return;
      const sec = Math.floor((Date.now()-started)/1000);
      ctx.$('.ca-calling span').textContent = pad(Math.floor(sec/60)) + ':' + pad(sec%60);
    }, 500);
    ctx.action = (key, arg, target) => {
      switch (key) {
        case 'digit': number = (number+arg).slice(0, 18); render(); break;
        case 'erase': number = number.slice(0,-1); render(); break;
        case 'tab': tab = arg; render(); break;
        case 'back': render(); break;
        case 'end': number = ''; if (standalone) tab = 'contacts'; render(); break;
        case 'call': call(number); break;
        case 'again': call(history[arg].number); break;
        case 'dial':
          if (standalone) {
            nextCall = book[selection].number;
            window.PhoneUI.launch('phone');
          } else call(book[selection].number);
          break;
        case 'toggle':
          if (arg === '1') { tab = 'keypad'; number = ''; render(); }
          else if (arg === '3' || arg === '5') { tab = 'contacts'; render(); }
          else target.classList.toggle('selected');
          break;
        case 'clear': history.length = 0; save('calls', history); render(); break;
        case 'add': edit(-1); break;
        case 'contact': detail(Number(arg)); break;
        case 'edit': edit(selection); break;
        case 'favorite':
          book[selection].favorite = !book[selection].favorite;
          save('contacts',book); detail(selection); break;
        case 'message':
          nextConversation = book[selection].number;
          window.PhoneUI.launch('messages'); break;
        case 'delete': book.splice(selection,1); save('contacts',book); render(); break;
        case 'done': {
          const name = ctx.value('name'), tel = ctx.value('number');
          if (!name || !tel) return ctx.focus(!name ? 'name' : 'number');
          const entry = {name, number:tel, favorite:tab==='favorites' || !!book[selection]?.favorite};
          if (selection < 0) book.push(entry);
          else book[selection] = entry;
          book.sort((a,b) => a.name.localeCompare(b.name));
          save('contacts',book); detail(book.indexOf(entry)); break;
        }
      }
    };
    ctx.input = target => {
      if (target.name === 'search') ctx.all('.ca-more').forEach(el => {
        el.style.display = el.textContent.toLowerCase().includes(target.value.toLowerCase()) ? '' : 'none';
      });
    };
    ctx.key = e => {
      if (screen !== 'keypad') return;
      if (/^[0-9*#]$/.test(e.key)) ctx.action('digit',e.key);
      if (e.key === 'Backspace') ctx.action('erase');
      if (e.key === 'Enter') ctx.action('call');
    };
    if (nextCall) { const n = nextCall; nextCall = ''; call(n); }
    else render();
  }

  function messages(ctx) {
    const threads = read('messages', [
      {to:'(415) 555-0124', items:[{text:'Still up for the ferry on Saturday?'}, {text:'Yes! See you at the pier.', mine:true}, {text:'Great, meet me by the clock at 10.'}], date:Date.now()},
      {to:'(650) 555-0149', items:[{text:'The prints are ready! Come by the studio when you get a chance.'}], date:Date.now()-86400000}
    ]);
    let current, editing = false;
    function list() {
      current = null;
      ctx.paint(nav('Messages', btn('edit',editing ? 'Done' : 'Edit'),btn('new',icon('compose'))) +
        '<div class="ca-scroll">' + (threads.map((t, i) => row(editing ? 'delete' : 'open',
          `<small>${day(new Date(t.date))}</small><b>${esc(lookup(t.to))}</b><p>${esc(t.items.at(-1).text)}</p>`, i, 'ca-letter ca-more' + (editing?' ca-remove':''))).join('') || empty('No Messages')) + '</div>');
    }
    function conversation(thread) {
      editing = false;
      current = thread;
      ctx.paint(nav(thread ? lookup(thread.to) : 'New Message', back('Messages'), thread ? btn('call','Call') : '') +
        (thread ? '' : '<div class="ca-to">To:' + field('to','Name or number') + '</div>') +
        `<div class="ca-scroll ca-bubbles">${thread ? '<small>' + fullDay(new Date(thread.date)) + '  ' + time(new Date(thread.date)) + '</small>' +
          thread.items.map(item => `<p class="${item.mine?'mine':''}">${esc(item.text)}</p>`).join('') : ''}</div>
        <div class="ca-send">${field('text','Text Message')}${done('Send','send')}</div>`);
      ctx.$('.ca-bubbles').scrollTop = ctx.$('.ca-bubbles').scrollHeight;
      if (!thread) ctx.focus('to');
    }
    ctx.action = (key,arg) => {
      if (key === 'edit') { editing = !editing; list(); }
      if (key === 'delete') { threads.splice(+arg,1); save('messages', threads); list(); }
      if (key === 'open') conversation(threads[arg]);
      if (key === 'new') conversation();
      if (key === 'back') list();
      if (key === 'call') { nextCall=current.to; window.PhoneUI.launch('phone'); }
      if (key === 'send') {
        const to = current?.to || ctx.value('to'), text = ctx.value('text');
        if (!to || !text) return ctx.focus(!to ? 'to' : 'text');
        const thread = current || threads.find(t=>t.to===to) || {to, items:[]};
        if (threads.includes(thread)) threads.splice(threads.indexOf(thread),1);
        thread.items.push({text,mine:true});
        thread.date = Date.now();
        threads.unshift(thread);
        save('messages', threads);
        conversation(thread);
        ctx.focus('text');
      }
    };
    ctx.key = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.target.name === 'to') ctx.focus('text');
        else if (e.target.name === 'text') ctx.action('send');
      }
    };
    if (nextConversation) {
      const to = nextConversation;
      nextConversation = '';
      conversation(threads.find(t=>t.to===to) || {to, items:[], date:Date.now()});
    } else list();
  }

  function mail(ctx) {
    const letters = read('mail', [
      {who:'Jamie Parker', address:'jamie@example.com', title:'Photos from the weekend', body:'Hi there,\n\nI left a set of prints for you at the studio. The ones we took just before sunset came out beautifully.\n\nJamie', date:Date.now(), unread:true},
      {who:'Morgan Lee', address:'morgan@example.com', title:'Lunch tomorrow?', body:'How about the diner at noon? I have a table by the window.\n\nMorgan', date:Date.now()-86400000}
    ]);
    let folder = 'Inbox', current;
    const tabs = ['Inbox','Sent','Trash'];
    const compose = btn('compose', icon('compose', 25));
    const box = l => l.folder || 'Inbox';
    function list() {
      current = null;
      ctx.paint(nav(folder, back('Mailboxes','folders')) +
        '<div class="ca-scroll">' + (letters.map((l,i) => box(l) !== folder ? '' : row('open',
          `<small>${day(new Date(l.date))}</small><b>${esc(l.who)}</b><div>${esc(l.title)}</div><p>${esc(l.body)}</p>`, i,
          'ca-letter ca-more' + (l.unread ? ' unread' : ''))).join('') || empty('No Mail')) +
        '</div><div class="ca-tools"><span></span>On My iPhone' + compose + '</div>');
    }
    function show(item) {
      current = item;
      item.unread = false;
      save('mail', letters);
      ctx.paint(nav('Message',back(folder)) +
        `<div class="ca-scroll ca-mail"><div>${item.sent?'To':'From'}: <strong>${esc(item.who)}</strong></div>
        <h3>${esc(item.title)}</h3><small>${fullDay(new Date(item.date))} at ${time(new Date(item.date))}</small>
        <p>${esc(item.body)}</p></div><div class="ca-tools">${btn('trash',icon('trash'))}${btn('reply',icon('reply'))}${compose}</div>`);
    }
    ctx.action = (key,arg) => {
      switch (key) {
        case 'folders':
          ctx.paint(nav('Mailboxes') + tabs.map(t => row('folder',esc(t)+ '<small>'+letters.filter(l=>box(l)===t).length+'</small>',t,'ca-more')).join('')); break;
        case 'folder': folder = arg; list(); break;
        case 'open': show(letters[arg]); break;
        case 'trash':
          if (folder === 'Trash') letters.splice(letters.indexOf(current),1);
          else current.folder = 'Trash';
          save('mail',letters); list(); break;
        case 'back': list(); break;
        case 'cancel': current ? show(current) : list(); break;
        case 'compose':
        case 'reply': {
          const reply = key === 'reply';
          ctx.paint(nav('New Message',btn('cancel','Cancel'),done('Send')) +
            '<div class="ca-to">To:' + field('to','Email address',reply ? current.address : '') +
            '</div><div class="ca-to">Subject:' + field('subject','',reply ? 'Re: '+current.title : '') +
            '</div><textarea name="body" placeholder="Sent messages stay on this iPhone."></textarea>');
          ctx.focus(reply ? 'body' : 'to');
          break;
        }
        case 'done': {
          const to = ctx.value('to');
          if (!to) return ctx.focus('to');
          letters.unshift({who:to,address:to,title:ctx.value('subject') || '(No Subject)',body:ctx.value('body'),sent:true,folder:'Sent',date:Date.now()});
          save('mail',letters); folder = 'Sent'; list(); break;
        }
      }
    };
    list();
  }

  function notes(ctx) {
    const notes = read('notes', [
      {text:'Weekend packing list\n\nFilm camera\nTwo rolls of 35 mm film\nSunglasses\nPicnic blanket\nFerry tickets', date:Date.now()},
      {text:'Lemonade\n\n4 lemons\n4 cups cold water\n½ cup sugar\nFresh mint and ice', date:Date.now()-86400000}
    ]);
    let current;
    const title = n => n.text.trim().split('\n')[0] || 'New Note';
    function list() {
      current = null;
      ctx.paint(nav('Notes ('+notes.length+')','',plus()) + '<div class="ca-scroll ca-paper">' +
        notes.map((n,i)=>row('open',`<small>${day(new Date(n.date))}</small>${esc(title(n))}`,i,'ca-more')).join('') + '</div>');
    }
    function edit(n) {
      current = n;
      ctx.paint(nav(title(n), back('Notes'), done()) +
        `<div class="ca-note-date">${fullDay(new Date(n.date))}  ${time(new Date(n.date))}</div>
        <textarea name="note" class="ca-paper" aria-label="Note">${esc(n.text)}</textarea>
        <div class="ca-tools">${btn('prev',icon('prev',18))}${btn('remove',icon('trash'))}${btn('add',icon('compose'))}${btn('next',icon('next',18))}</div>`);
      ctx.focus('note');
    }
    ctx.input = target => {
      current.text = target.value;
      current.date = Date.now();
      ctx.$('.ca-nav strong').textContent = title(current);
      const i = notes.indexOf(current);
      if (current.text.trim() && i < 0) notes.unshift(current);
      if (!current.text.trim() && i >= 0) notes.splice(i,1);
      save('notes',notes);
    };
    ctx.action = (key,arg) => {
      if (key==='open') edit(notes[arg]);
      if (key==='add') edit({text:'',date:Date.now()});
      if (key==='remove') {
        if (notes.includes(current)) notes.splice(notes.indexOf(current),1);
        save('notes',notes); list();
      }
      if (key==='prev'||key==='next') {
        const i = notes.indexOf(current);
        if (notes.length) edit(notes[(i+(key==='prev'?-1:1)+notes.length)%notes.length]);
      }
      if (key==='back' || key==='done') list();
    };
    list();
  }

  function reminders(ctx) {
    const items = read('reminders', [
      {text:'Pick up film'}, {text:'Buy lemons and mint'}, {text:'Book ferry tickets', checked:true}
    ]);
    let current, complete = false;
    function list() {
      const rows = items.map((item,i) => !!item.checked !== complete ? '' :
        `<div>${btn('check',complete?'✓':'','ca-check',i)}${btn('open',esc(item.text),'ca-task',i)}</div>`).join('');
      ctx.paint(nav(complete?'Completed':'Reminders', btn('view',complete?'Reminders':'Completed'),plus()) +
        '<div class="ca-scroll ca-tasks">' + rows + btn('add','','ca-blank') + '</div>');
    }
    function edit(item) {
      current = item;
      ctx.paint(nav(item?'Reminder':'New Reminder',btn('back','Cancel'),done()) +
        `<div class="ca-stripes"><div class="ca-group">${field('title','Title',item?.text)}</div>
        ${item?btn('remove','Delete Reminder','ca-wide ca-red'):''}</div>`);
      ctx.focus('title');
    }
    ctx.action = (key,arg) => {
      if (key==='view') { complete = !complete; list(); }
      if (key==='back') list();
      if (key==='add') edit(null);
      if (key==='open') edit(items[arg]);
      if (key==='check') { items[arg].checked = !items[arg].checked; save('reminders',items); list(); }
      if (key==='remove') { items.splice(items.indexOf(current),1); save('reminders',items); list(); }
      if (key==='done') {
        const text = ctx.value('title');
        if (!text) return ctx.focus('title');
        if (current) current.text = text;
        else { items.push({text}); complete = false; }
        save('reminders',items); list();
      }
    };
    ctx.key = e => {
      if (e.key==='Enter' && e.target.name==='title') { e.preventDefault(); ctx.action('done'); }
    };
    list();
  }

  function calculator(ctx) {
    const keys = ['mc','m+','m−','mr','C','±','÷','×','7','8','9','−','4','5','6','+','1','2','3','=','0','.'];
    const ops = {'+':(a,b)=>a+b, '−':(a,b)=>a-b, '×':(a,b)=>a*b, '÷':(a,b)=>a/b};
    let value='0', memory=0, total=0, op='', fresh=true, lastOp='', operand=0;
    ctx.paint('<div class="ca-display"><small></small><output>0</output></div><div class="ca-pad">' +
      keys.map((k,i) => btn('key', k, i<4?'mem':i<8||k in ops?'op':k==='='?'equals':k==='0'?'zero':'',k)).join('') + '</div>');
    const format = n => {
      if (!Number.isFinite(n)) return 'Error';
      const text = String(+n.toPrecision(10));
      return text.length > 11 ? n.toExponential(5) : text;
    };
    function press(k) {
      if (k==='C' || value==='Error') {
        fresh=true; total=0; op=lastOp=''; value='0';
      }
      if (/^[0-9.]$/.test(k)) {
        if (fresh) { value='0'; fresh=false; }
        if (k==='.' && !value.includes('.')) value+='.';
        if (k!=='.' && value.replace(/\D/g,'').length < 10) value = value==='0' ? k : value+k;
        lastOp='';
      } else if (k==='back' && !fresh) {
        value = value.slice(0,-1);
        if (!value || value==='-') value='0';
      } else if (k==='±') value = format(-Number(value));
      else if (k==='mc') memory = 0;
      else if (k==='m+' || k==='m−') { memory += Number(value) * (k==='m+'?1:-1); fresh=true; }
      else if (k==='mr') { value = format(memory); fresh=false; }
      else if (k in ops) {
        if (op && !fresh) value = format(ops[op](total,Number(value)));
        total=Number(value); op=k; fresh=true;
      } else if (k==='=' && (op || lastOp)) {
        if (op) { operand=Number(value); lastOp=op; op=''; }
        else total=Number(value);
        value=format(ops[lastOp](total,operand)); fresh=true;
      }
      const display = ctx.$('output');
      display.textContent=value;
      display.style.fontSize=Math.min(65, 470/value.length)+'px';
      ctx.$('.ca-display small').textContent=memory?'M':'';
      ctx.all('.op').forEach(b=>b.classList.toggle('active',fresh && b.dataset.arg===op));
    }
    ctx.action = (_,arg)=>press(arg);
    ctx.key = event => {
      const key = ({'/':'÷','*':'×','-':'−','Enter':'=','Backspace':'back','Delete':'C','c':'C'})[event.key] || event.key;
      if (keys.includes(key) || key==='back') {
        event.preventDefault(); press(key);
      }
    };
  }

  function calendar(ctx) {
    const events = read('events', []);
    let selected = new Date(), mode='Month', current;
    const dateKey = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
    function monthGrid() {
      const year = selected.getFullYear(), month = selected.getMonth();
      const offset = new Date(year,month,1).getDay();
      const count = Math.ceil((offset + new Date(year,month+1,0).getDate())/7)*7;
      return '<div class="ca-week">' + ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>'<b>'+d+'</b>').join('') + '</div><div class="ca-grid">' +
        Array.from({length:count},(_,i) => {
          const date = new Date(year,month,i-offset+1), key = dateKey(date);
          const cls = [date.getMonth()!==month?'ghost':'', key===dateKey(new Date())?'today':'', key===dateKey(selected)?'selected':''].join(' ');
          return btn('date',date.getDate() + (events.some(e=>e.date===key)?'<i></i>':''),cls,key);
        }).join('') + '</div>';
    }
    function render() {
      const label = selected.toLocaleDateString('en-US', {month:'long',year:'numeric',day:mode==='Day'?'numeric':undefined});
      const buttons = ['List','Day','Month'].map(m=>btn('mode',m,'ca-pill ' + (mode===m?'selected':''),m)).join('');
      const rows = events.map((event,i)=>mode!=='List' && event.date!==dateKey(selected)?'':
        row('event',`<em>${mode==='List'?day(new Date(event.date+'T12:00')):esc(event.time || 'all-day')}</em>${esc(event.text)}`,i,'ca-more')).join('');
      ctx.paint(nav('Calendar','',plus()) +
        `<div class="ca-month">${btn('prev',icon('prev',14))}${mode==='List'?'All Events':label}${btn('next',icon('next',14))}</div>
        ${mode==='Month'?monthGrid():''}<div class="ca-scroll">${rows || empty('No Events')}</div>
        <div class="ca-tools">${btn('today','Today','ca-pill')}<div>${buttons}</div></div>`);
    }
    function edit(item) {
      current=item;
      ctx.paint(nav(item?'Edit Event':'New Event',btn('back','Cancel'),done()) +
        `<div class="ca-stripes"><div class="ca-group">${field('title','Title',item?.text)}</div>
        <div class="ca-group">${field('date','Date',item?.date || dateKey(selected),'date')}${field('time','Time',item?.time,'time')}</div>
        ${item?btn('delete','Delete Event','ca-red ca-wide'):''}</div>`);
      ctx.focus('title');
    }
    ctx.action = (key,arg) => {
      if (key==='add') return edit(null);
      if (key==='event') return edit(events[arg]);
      if (key==='delete') { events.splice(events.indexOf(current),1); save('events',events); }
      if (key==='done') {
        const text=ctx.value('title'), date=ctx.value('date'), time=ctx.value('time');
        if (!text || !date) return ctx.focus(!text?'title':'date');
        if (current) Object.assign(current,{text,date,time});
        else events.push({text,date,time});
        events.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
        save('events',events);
        selected = new Date(date+'T12:00');
      }
      if (key==='date') selected = new Date(arg+'T12:00');
      if (key==='mode') mode=arg;
      if (key==='today') { selected=new Date(); if (mode==='List') mode='Day'; }
      if (key==='prev'||key==='next') {
        const d=key==='prev'?-1:1;
        if (mode==='Month') selected = new Date(selected.getFullYear(),selected.getMonth()+d,1);
        else { mode='Day'; selected.setDate(selected.getDate()+d); }
      }
      render();
    };
    render();
  }

  function clock(ctx) {
    const labels = {world:'World Clock',alarm:'Alarm',stopwatch:'Stopwatch',timer:'Timer'};
    const zones = {
      'Cupertino':'America/Los_Angeles', 'New York':'America/New_York', 'London':'Europe/London',
      'Paris':'Europe/Paris', 'Berlin':'Europe/Berlin', 'Taipei':'Asia/Taipei', 'Hong Kong':'Asia/Hong_Kong',
      'Singapore':'Asia/Singapore', 'Tokyo':'Asia/Tokyo', 'Sydney':'Australia/Sydney', 'Toronto':'America/Toronto',
      'Chicago':'America/Chicago', 'Dubai':'Asia/Dubai', 'Seoul':'Asia/Seoul', 'Rome':'Europe/Rome'
    };
    const cities = read('cities', ['Cupertino','New York','London','Tokyo']);
    const alarms = read('alarms', [{time:'07:00',on:false}]);
    const watch = read('stopwatch', {started:0, elapsed:0, laps:[]});
    let tab='world', editing=false, timerEnd=read('timer',0), lastSecond=-1;
    const elapsed = () => watch.elapsed + (watch.started ? Date.now()-watch.started : 0);
    const format = ms => pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+'.'+Math.floor(ms/100)%10;
    function cityRow(name,i) {
      const now = new Date();
      const local = now.toLocaleTimeString('en-GB',{timeZone:zones[name],hourCycle:'h23'});
      const [h,m,s] = local.split(':').map(Number);
      const displayTime = clock24() ? pad(h)+':'+pad(m) : (h%12||12)+':'+pad(m)+' <small>'+(h<12?'AM':'PM')+'</small>';
      const dark = h < 6 || h >= 18 ? 'dark' : '';
      const hour = (h%12)*30+m/2;
      return `<div class="ca-city">${editing?btn('remove','−','ca-minus',i):''}
        <b>${esc(name)}</b><div class="ca-face ${dark}"><i style="transform:rotate(${hour}deg)"></i>
        <i style="transform:rotate(${m*6}deg)"></i><i style="transform:rotate(${s*6}deg)"></i></div>
        <strong>${displayTime}</strong></div>`;
    }
    function render() {
      const edit = btn('edit',editing?'Done':'Edit');
      let html;
      if (tab==='world') {
        html=nav('World Clock',edit,plus()) + '<div class="ca-scroll ca-cities">'+cities.map(cityRow).join('')+'</div>';
      } else if (tab==='alarm') {
        html=nav('Alarm',edit,plus()) + '<div class="ca-scroll">' + alarms.map((a,i)=>
          row(editing?'remove':'alarm',`<span class="${a.on?'on':''}">${editing?'Delete':a.on?'ON':'OFF'}</span>${esc(a.time)}`,i,'ca-alarm')).join('') + '</div>';
      } else if (tab==='stopwatch') {
        const start = watch.started ? btn('stop','Stop','ca-red') : btn('start','Start','ca-green');
        const lap = watch.started ? btn('lap','Lap') : btn('reset','Reset');
        html=`<div class="ca-elapsed">${format(elapsed())}</div><div class="ca-controls">${start}${lap}</div>
          <div class="ca-scroll">${watch.laps.map((t,i)=>'<div class="ca-row"><small>Lap '+(i+1)+'</small>'+format(t-(watch.laps[i-1]||0))+'</div>').reverse().join('')}</div>`;
      } else {
        html=nav('Timer')+'<div class="ca-stripes">' + (timerEnd ?
          '<div class="ca-elapsed"></div>' + btn('cancel','Cancel Timer','ca-wide ca-red') :
          '<div class="ca-duration">'+field('min','Minutes','5','number')+' min '+field('sec','Seconds','0','number')+' sec</div>'+btn('count','Start','ca-wide ca-green'))+'</div>';
      }
      ctx.paint(html+tabs(labels,tab));
      refresh();
    }
    function refresh() {
      if (tab==='stopwatch') ctx.$('.ca-elapsed').textContent=format(elapsed());
      const now = new Date();
      if (now.getSeconds()===lastSecond && tab!=='timer') return;
      lastSecond=now.getSeconds();
      if (tab==='world' && !editing) ctx.$('.ca-cities').innerHTML=cities.map(cityRow).join('');
      const due=alarms.find(a=>a.on && a.time===pad(now.getHours())+':'+pad(now.getMinutes()));
      if (due || timerEnd && Date.now()>=timerEnd) {
        if (due) { due.on=false; save('alarms',alarms); }
        else { timerEnd=0; save('timer',0); }
        tab='alert';
        ctx.paint('<div class="ca-stripes"><h2>'+(due?'Alarm':'Timer Done')+'</h2>'+btn('dismiss','OK','ca-wide ca-red')+'</div>');
      }
      if (tab==='timer' && timerEnd) {
        const left=Math.ceil((timerEnd-Date.now())/1000);
        ctx.$('.ca-elapsed').textContent=pad(Math.floor(left/60))+':'+pad(left%60);
      }
    }
    ctx.action = (key,arg) => {
      if (key==='tab') { tab=arg; editing=false; }
      if (key==='edit') editing=!editing;
      if (key==='add') {
        const isWorld=tab==='world';
        tab=isWorld?'addCity':'addAlarm'; editing=false;
        ctx.paint(nav(isWorld?'Choose a City':'Add Alarm',btn('back','Cancel'),isWorld?'':done())+
          (isWorld?'<div class="ca-scroll">'+(Object.keys(zones).filter(n=>!cities.includes(n)).sort().map(n=>row('city',esc(n),n)).join('') || empty('All Cities Added'))+'</div>':
            '<div class="ca-stripes"><div class="ca-group">'+field('alarm','Time','07:00','time')+'</div></div>'));
        return;
      }
      if (key==='back') tab=tab==='addCity'?'world':'alarm';
      if (key==='dismiss') tab='world';
      if (key==='city') { cities.push(arg); save('cities',cities); tab='world'; }
      if (key==='done') {
        const time=ctx.value('alarm').slice(0,5);
        if (!time) return;
        alarms.push({time,on:true}); save('alarms',alarms); tab='alarm';
      }
      if (key==='remove') {
        if (tab==='world') { cities.splice(+arg,1); save('cities',cities); }
        else { alarms.splice(+arg,1); save('alarms',alarms); }
      }
      if (key==='alarm') { alarms[arg].on=!alarms[arg].on; save('alarms',alarms); }
      if (key==='start') watch.started=Date.now();
      if (key==='stop') { watch.elapsed=elapsed(); watch.started=0; }
      if (key==='lap') watch.laps.push(elapsed());
      if (key==='reset') { watch.elapsed=0; watch.laps=[]; }
      if (key==='count') {
        const seconds=Math.floor(Number(ctx.value('min'))*60+Number(ctx.value('sec')));
        if (!(seconds>0 && seconds<86400)) return ctx.focus('min');
        timerEnd=Date.now()+seconds*1000; save('timer',timerEnd);
      }
      if (key==='cancel') { timerEnd=0; save('timer',0); }
      if (tab==='stopwatch') save('stopwatch',watch);
      render();
    };
    ctx.tick(refresh,100);
    render();
  }

  function open(id, container) {
    const mount = {phone, messages, contacts:phone, mail, notes, reminders, calculator, calendar, clock}[id];
    if (!mount) return;
    const node = document.createElement('div');
    node.className = 'classic-app ca-' + id;
    container.replaceChildren(node);
    const intervals = [];
    const ctx = {
      id, $:selector => node.querySelector(selector),
      all:selector => node.querySelectorAll(selector),
      paint:html => { node.innerHTML = html; },
      value:name => ctx.$('[name="'+name+'"]').value.trim(),
      focus:name => ctx.$('[name="'+name+'"]')?.focus(),
      tick:(fn, delay) => intervals.push(setInterval(fn, delay))
    };
    node.addEventListener('click', e => {
      const target = e.target.closest('[data-act]');
      if (target) ctx.action?.(target.dataset.act, target.dataset.arg, target);
    });
    node.addEventListener('input', e => ctx.input?.(e.target));
    const key = e => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing || !node.isConnected) return;
      if (node.closest('.locked, .lifted') || document.getElementById('shade')?.getBoundingClientRect().bottom > 20) return;
      ctx.key?.(e);
    };
    document.addEventListener('keydown', key);
    mount(ctx);
    return () => {
      intervals.forEach(clearInterval);
      document.removeEventListener('keydown', key);
      node.remove();
    };
  }

  window.CoreApps = {open};
})();
