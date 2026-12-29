// The camera, movie player and memo recorder are silent simulations.
// Media consists of small scene descriptions. No camera or microphone is requested.
(() => {
  'use strict';

  const stored = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem('ios5.'+key)) ?? fallback; }
    catch { return fallback; }
  };
  function save(key, value) {
    try { localStorage.setItem('ios5.'+key,JSON.stringify(value)); } catch {}
  }
  const duration = ms => [Math.floor(ms/60000),Math.floor(ms/1000)%60].map(n => String(n).padStart(2,'0')).join(':');
  const name = i => ['Silver Lake','Last Light','Moonrise'][i];
  const symbol = (path,w=22) => `<svg width="${w}" height="${w}" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${path}"/></svg>`;
  const camera = symbol('M1 10Q1 7 4 7H8L11 4H21L24 7H28Q31 7 31 10V25Q31 28 28 28H4Q1 28 1 25ZM16 9A7.5 7.5 0 1 0 16 24A7.5 7.5 0 1 0 16 9ZM16 12A4.5 4.5 0 1 0 16 21A4.5 4.5 0 1 0 16 12Z');
  const movie = symbol('M1 10Q1 7 4 7H18Q21 7 21 10V22Q21 25 18 25H4Q1 25 1 22ZM23 13L31 6V26L23 19Z');
  const lightning = '<svg width="14" height="19" viewBox="0 0 14 19" aria-hidden="true"><path fill="currentColor" d="M11.4 0L.1 10.6H6L2.8 19L14 7.8H8Z"/></svg>';
  const flipCamera = `<svg width="45" height="23" viewBox="0 0 45 23" aria-hidden="true">
    <path fill="currentColor" fill-rule="evenodd" d="M13 4Q13 2 15 2H18L20 0H25L27 2H30Q32 2 32 4V12Q32 14 30 14H15Q13 14 13 12ZM22.5 3A4.5 4.5 0 1 0 22.5 12A4.5 4.5 0 1 0 22.5 3ZM22.5 5A2.5 2.5 0 1 0 22.5 10A2.5 2.5 0 1 0 22.5 5Z"/>
    <path fill="currentColor" d="M11 8C-3 10-4 18 11 20V23L18 18 11 13V16C0 15 1 12 11 10ZM28 17C45 16 44 12 39 11V14L33 10 39 5V8C50 13 45 20 28 20Z"/>
  </svg>`;
  const play = symbol('M7 3v26l21-13z');
  const trash = symbol('M9 4h4V1h6v3h5v2h4v2H4V6h5zm-2 7h18l-2 19H9zm5 3v12h2V14zm6 0v12h2V14z');
  const button = (key,label,content,cls='') => `<button type="button" aria-label="${label}" class="${cls}" data-media="${key}">${content}</button>`;
  const bar = (title,left='',right='') => `<div class="me-bar"><div>${left}</div><strong>${title}</strong><div>${right}</div></div>`;

  // Draw an original miniature alpine lake at three times of day. Cache the
  // high resolution scenery separately from the moving water and flying birds.
  const backgrounds = [];
  function landscape(index) {
    if (backgrounds[index]) return backgrounds[index];
    const canvas = document.createElement('canvas');
    canvas.width=640; canvas.height=800;
    const c=canvas.getContext('2d');
    c.scale(2,2);
    let seed=412+index*17;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    const [sky, haze, sun, snow, stone, ridge, pine, lake] = [
      ['#0963b2','#d4f4f5','#fffbd4','#fffaf4','#507797','#245463','#0c393c','#006b7c'],
      ['#603e89','#ffc274','#fff988','#ffcfb7','#b15e61','#5b3955','#321f40','#843f66'],
      ['#030a2d','#4a88b5','#f6fbff','#b5d0eb','#31457b','#152c57','#061335','#0b2858']
    ][index];
    function gradient(y,h,a,b) {
      const g=c.createLinearGradient(0,y,0,y+h);
      g.addColorStop(0,a); g.addColorStop(1,b); c.fillStyle=g; c.fillRect(0,y,320,h);
    }
    const path=(color,...points) => {
      c.fillStyle=color;
      c.beginPath(); points.forEach(([x,y])=>c.lineTo(x,y)); c.closePath(); c.fill();
    };
    gradient(0,224,sky,haze);
    if(index===2) {
      for(let i=0;i<180;i++) {
        c.globalAlpha=random()*.85;
        c.fillStyle='white'; c.fillRect(random()*320,random()*165,1,1);
      }
      c.globalAlpha=1;
    }
    const sx=[245,92,213][index],sy=[82,121,81][index];
    c.fillStyle=sun; c.shadowColor=sun; c.shadowBlur=45;
    c.beginPath(); c.arc(sx,sy,index===1?25:17,0,Math.PI*2); c.fill(); c.shadowBlur=0;
    for(let i=0;i<8;i++) {
      const x=random()*320,y=55+random()*100;
      for(let j=0;j<12;j++) {
        c.globalAlpha=.03+random()*.08; c.fillStyle=snow; c.beginPath();
        c.ellipse(x+random()*65-30,y-random()*10,random()*44,random()*6,0,0,Math.PI*2); c.fill();
      }
    }
    c.globalAlpha=1;
    const horizon=248;
    for(const [x,y,w] of [[12,147,95],[287,134,127],[184,157,120],[114,102,132]]) {
      path(stone,[x-w,horizon],[x,y],[x+w,horizon]);
      path(ridge,[x,y],[x+w,horizon],[x+20,horizon],[x+24,y+53],[x+8,y+36]);
      path(snow,[x,y],[x+w*.42,y+(horizon-y)*.42],[x+23,y+28],[x+26,y+46],[x+4,y+18],[x-10,y+44],[x-12,y+33],[x-36,y+57],[x-28,y+36],[x-w*.5,y+(horizon-y)*.5]);
      for(let i=0;i<70;i++) {
        const t=random(), dx=(random()-.5)*w*t;
        c.globalAlpha=random()*.16;
        path(random()>.5?snow:ridge,[x+dx,y+t*(horizon-y)],[x+dx+random()*11,y+t*(horizon-y)+14],[x+dx+random()*22,y+t*(horizon-y)+22]);
      }
      c.globalAlpha=1;
    }
    gradient(174,74,haze+'00',haze);
    function tree(x,y,h,color) {
      c.fillStyle=color; c.fillRect(x-.014*h,y-h,.028*h,h);
      for(let i=1;i<9;i++) {
        const w=h*(.025+i*.019), base=y-h+i*h*.107;
        path(color,[x,base-.19*h],[x-w,base],[x,base-.02*h],[x+w,base]);
      }
    }
    for(let j=0;j<3;j++) {
      const line = x => 227+j*10-50*Math.pow(Math.abs(x-165)/165,2)+Math.sin(x/28+j)*8;
      c.fillStyle=j===2?pine:ridge;
      for(let x=0;x<320;x++) {
        const y=Math.min(247,line(x));
        c.fillRect(x,y,1.5,horizon-y);
        if(random()<.6) tree(x,y+4,4+random()*14,c.fillStyle);
      }
    }
    c.save(); c.translate(0,horizon*2); c.scale(1,-1); c.drawImage(canvas,0,0,320,400); c.restore();
    c.globalAlpha=.61;
    gradient(horizon,152,haze,lake);
    for(let i=0;i<2400;i++) {
      c.globalAlpha=random()*.33;
      const y=random()*152;
      c.fillStyle=random()>.55?snow:lake;
      c.fillRect(random()*320,horizon+y,random()*(3+y/9),.6);
    }
    c.globalAlpha=1;
    for(let i=0;i<18;i++) {
      const x=i%2?random()*51:278+random()*42;
      tree(x,410,50+random()*116,pine);
    }
    backgrounds[index]=canvas;
    return canvas;
  }

  function paint(canvas, scene, ms, hdr=false) {
    canvas.classList.toggle('me-enhanced',hdr);
    const c=canvas.getContext('2d');
    c.setTransform(canvas.width/320,0,0,canvas.height/400,0,0);
    c.drawImage(landscape(scene),0,0,320,400);
    for(let i=0;i<28;i++) {
      const x=[245,92,213][scene]+Math.sin(i*4.71+ms/1320)*i*.84;
      c.fillStyle='rgba(255,253,226,' + (.34+.23*Math.sin(i*3+ms/360)) + ')';
      c.fillRect(x,249+i*5,6+i/3,1);
    }
    c.strokeStyle='#15263a'; c.lineWidth=1.4;
    for(let i=0;i<3;i++) {
      const x=(ms/65+61+i*17)%360-20, y=76+Math.sin(ms/1200+i)*10+i*7;
      const wing=2+Math.sin(ms/150+i)*3;
      c.beginPath(); c.moveTo(x-6,y-wing); c.quadraticCurveTo(x-2,y-wing,x,y);
      c.quadraticCurveTo(x+2,y-wing,x+6,y-wing); c.stroke();
    }
  }

  const roll = stored('roll',[
    {scene:0,t:1000},{scene:1,t:2600},{scene:2,t:5000},{scene:0,t:700,ms:8000}
  ]);
  const preview = '<canvas width="640" height="800"></canvas>';
  let pending = null;

  function cameraApp(ctx) {
    let scene=0, video=false, start=0, recording=0;
    let grid=stored('grid',false), hdr=stored('hdr',false), flash=stored('flash','Off');
    const now=()=>performance.now();
    function render() {
      ctx.show(`<div class="me-view">${preview}<div class="me-focus"></div><div class="me-grid" hidden></div><div class="me-white"></div>
        <div class="me-options">${button('flash','Flash',lightning+'<span></span>')}${button('options','Options','Options')}${button('scene','Switch camera',flipCamera)}</div>
        <div class="me-flash-menu" hidden>${lightning}${['Auto','On','Off'].map(mode=>button(mode,mode,mode)).join('')}</div>
        <div class="me-camera-menu" hidden>${button('grid','Grid','Grid<i></i>')}${button('hdr','HDR','HDR<i></i>')}</div>
        <span class="me-hdr" hidden>HDR On</span>
        <span class="me-running" hidden></span></div>
        <div class="me-camera-controls">${button('latest','Photos','<canvas width="92" height="115"></canvas>')}
        ${button('shutter','Shutter',camera)}${button('mode','Switch camera mode',camera+movie+'<i></i>')}</div>`);
      setMenu(); refreshThumb(); update();
    }
    function setMenu(panel='') {
      const showOptions=panel==='options';
      ctx.$('.me-options').hidden=panel==='flash';
      ctx.$('.me-flash-menu').hidden=panel!=='flash';
      ctx.$('.me-camera-menu').hidden=!showOptions;
      ctx.$('[data-media=flash] span').textContent=flash;
      ctx.$('.me-options').classList.toggle('expanded',showOptions);
      for(const el of ctx.$root.querySelectorAll('.me-flash-menu button')) {
        el.setAttribute('aria-pressed',el.dataset.media===flash);
      }
      const options=ctx.$('[data-media=options]');
      options.hidden=video;
      options.textContent=showOptions?'Done':'Options';
      options.setAttribute('aria-expanded',showOptions);
      ctx.$('.me-grid').hidden=!grid;
      ctx.$('.me-hdr').hidden=video||!hdr;
      for(const [feature,enabled] of [['grid',grid],['hdr',hdr]]) {
        const control=ctx.$('[data-media='+feature+']');
        control.setAttribute('aria-pressed',enabled);
        control.querySelector('i').textContent=enabled?'ON':'OFF';
      }
    }
    function refreshThumb() {
      const item=roll.at(-1);
      if (item) paint(ctx.$('.me-camera-controls canvas'),item.scene,item.t,item.hdr);
    }
    function update() {
      paint(ctx.$('.me-view canvas'),scene,now()-start,hdr && !video);
      if (recording) ctx.$('.me-running').textContent=duration(now()-recording);
    }
    ctx.action = (key,target) => {
      if(recording && key!=='shutter') return;
      if (key==='options') return setMenu(ctx.$('.me-camera-menu').hidden?'options':'');
      if (key==='flash') return setMenu('flash');
      if (key==='grid' || key==='hdr') {
        if (key==='grid') { grid=!grid; save('grid',grid); }
        else {
          hdr=!hdr; save('hdr',hdr);
          if (hdr) { flash='Off'; save('flash',flash); }
        }
        return setMenu('options');
      }
      if (['Auto','On','Off'].includes(key)) {
        flash=key; save('flash',flash);
        if (flash!=='Off') { hdr=false; save('hdr',false); }
      }
      setMenu();
      if (key==='scene') { scene=(scene+1)%3; update(); }
      if (key==='latest') { pending=roll.at(-1); window.PhoneUI.launch('photos'); }
      if (key==='mode') {
        video=!video; target.classList.toggle('video',video);
        ctx.$('[data-media=shutter]').innerHTML=video?'<i></i>':camera;
        setMenu();
      }
      if (key==='shutter') {
        if(video && !recording) {
          recording=now(); ctx.$('.me-running').hidden=false; target.classList.add('recording'); update(); return;
        }
        const shot={scene,t:(recording || now())-start};
        if(video) {
          shot.ms=Math.max(1000,now()-recording);
          recording=0; ctx.$('.me-running').hidden=true; target.classList.remove('recording');
        } else {
          shot.hdr=hdr;
          const lit=flash==='On'||(flash==='Auto' && scene===2);
          ctx.$('.me-white').animate([{opacity:lit?1:.5,background:lit?'white':'black'},{opacity:0}],280);
        }
        roll.push(shot); save('roll',roll); refreshThumb();
      }
    };
    ctx.$root.addEventListener('click',e=>{
      if (!e.target.matches('.me-view canvas')) return;
      if (!ctx.$('.me-camera-menu').hidden || !ctx.$('.me-flash-menu').hidden) return setMenu();
      const box=e.target.getBoundingClientRect(), focus=ctx.$('.me-focus');
      focus.style.left=(e.clientX-box.left)/box.width*100+'%';
      focus.style.top=(e.clientY-box.top)/box.height*100+'%';
      focus.animate([{opacity:1,scale:1.5},{opacity:1,scale:1,offset:.3},{opacity:0}],1200);
    });
    start=now();
    render(); ctx.tick(update,1000/15);
  }

  function gallery(ctx) {
    const videos=ctx.id==='videos';
    const title=videos?'Videos':'Camera Roll';
    let selected=null, playing=false, started=0, position=0;
    const items=()=>videos?roll.filter(s=>s.ms):roll;
    function list() {
      selected=null; playing=false;
      const set=items();
      const capture=button('camera','Open Camera',camera);
      const rows=set.map((s,i) => button('open'+i,'View '+name(s.scene),'<canvas width="152" height="190"></canvas>'+
        (videos?'<b>'+name(s.scene)+'</b>':'')+(s.ms?'<span>▷ '+duration(s.ms)+'</span>':''))).join('');
      ctx.show(bar(title,'',capture)+'<div class="me-roll">'+rows+
        (set.length?'':'<p>No '+(videos?'Videos':'Photos')+'</p>')+'</div><div class="me-footer">'+set.length+' '+(set.length===1?'Item':'Items')+'</div>');
      ctx.$root.querySelectorAll('canvas').forEach((el,i)=>paint(el,set[i].scene,set[i].t,set[i].hdr));
    }
    function display(s) {
      selected=s; playing=false; position=0;
      const count=items().length;
      ctx.show(`<div class="me-viewer">${preview}
        ${bar((items().indexOf(s)+1)+' of '+count,button('back',title,title),button('trash','Delete',trash))}
        <div class="me-footer">${button('prev','Previous','◀')}${s.ms?button('play','Play',play):name(s.scene)}${button('next','Next','▶')}</div>
        ${s.ms?'<progress value="0" max="'+s.ms+'"></progress>':''}</div>`);
      paint(ctx.$('canvas'),s.scene,s.t,s.hdr);
    }
    function togglePlay() {
      playing=!playing;
      if (playing) started=performance.now()-position;
      ctx.$('[data-media=play]').innerHTML=playing?'Ⅱ':play;
    }
    ctx.action = key => {
      if (key==='camera') window.PhoneUI.launch('camera');
      if (key==='back') list();
      if (key.startsWith('open')) display(items()[Number(key.slice(4))]);
      if (key==='prev'||key==='next') {
        const set=items();
        display(set[(set.indexOf(selected)+(key==='prev'?-1:1)+set.length)%set.length]);
      }
      if (key==='play') togglePlay();
      if (key==='trash') {
        playing=false;
        ctx.$('.me-viewer').insertAdjacentHTML('beforeend','<div class="me-confirm">'+
          button('delete','Delete','Delete '+(selected.ms?'Video':'Photo'))+button('cancel','Cancel','Cancel')+'</div>');
      }
      if (key==='cancel') display(selected);
      if (key==='delete') { roll.splice(roll.indexOf(selected),1); save('roll',roll); list(); }
    };
    ctx.tick(()=>{
      if(!playing) return;
      position=performance.now()-started;
      if(position>=selected.ms) { position=0; togglePlay(); }
      paint(ctx.$('canvas'),selected.scene,selected.t+position);
      ctx.$('progress').value=position;
    },1000/24);
    if(pending && !videos) { display(pending); pending=null; }
    else list();
  }

  function music(ctx) {
    const labels=['Playlists','Artists','Songs','Albums','More'];
    const icons=['M2 5h28v4H2zm0 9h28v4H2zm0 9h28v4H2z','M16 2c-10 0-8 12-4 15v2Q1 22 2 29h28q0-7-10-10v-2c4-3 6-15-4-15',
      'M12 5l17-3v21c-2 7-12 6-10 0q1-4 7-4V9l-11 2v14c-1 7-13 8-11 1q1-4 8-4z',
      'M3 2h26v28H3zm13 5a9 9 0 1 0 .01 0m0 6a3 3 0 1 0 .01 0','M5 12a4 4 0 1 0 .01 0m11 0a4 4 0 1 0 .01 0m11 0a4 4 0 1 0 .01 0'];
    function render(title) {
      const more=title==='More';
      const back=labels.includes(title)?'':button('More','More','More');
      const body=more?['Audiobooks','Compilations','Composers','Genres','Podcasts'].map(label=>button(label,label,label+'<b>›</b>')).join(''):
        '<div class="me-empty">'+symbol(icons[2],84)+'<b>No '+title+'</b><p>Your music library is empty.</p></div>';
      ctx.show(bar(title,back)+'<div class="me-music-list">'+body+'</div><div class="me-tabs">'+
        labels.map((label,i)=>button(label,label,symbol(icons[i],26)+label,label===title?'active':'')).join('')+'</div>');
    }
    ctx.action=render;
    render('Songs');
  }

  function memos(ctx) {
    const entries=stored('memos',[]);
    let start=0, playing=-1, editing=false;
    function recorder() {
      start=0; playing=-1; editing=false;
      ctx.show(`<div class="me-studio"><div class="me-time">00:00</div><div class="me-mic"><div></div></div>
        <div class="me-stand"></div><div class="me-base"></div><small>Simulation · No audio is recorded</small></div>
        <div class="me-deck">${button('record','Start or stop simulated recording','<i></i>')}
        <div class="me-meter"><i></i><span>−20　 −10　 −5　 0　 +3</span><b>VU</b></div>
        ${button('list','Voice Memos','≡')}</div>`);
    }
    function list() {
      playing=-1; start=0;
      ctx.show(bar('Voice Memos',button('edit','Edit',editing?'Done':'Edit'),button('done','Done','Done'))+
        '<div class="me-list">'+(entries.map((ms,i)=>button('memo'+i,'Memo '+(i+1),'<span>'+(editing?'−':'▶')+'</span>Memo '+(i+1)+'<b>'+duration(ms)+'</b>')).join('')||'<p>No Voice Memos</p>')+'</div>');
    }
    function finish() {
      entries.push(Math.max(1000,performance.now()-start)); save('memos',entries); start=0;
    }
    ctx.action = (key,target)=>{
      if(key==='record') {
        if(start) { finish(); recorder(); }
        else { start=performance.now(); target.classList.add('recording'); }
      }
      if(key==='done') recorder();
      if(key==='list') { if(start) finish(); list(); }
      if(key==='edit') { editing=!editing; list(); }
      if(key.startsWith('memo')) {
        const i=Number(key.slice(4));
        if(editing) { entries.splice(i,1); save('memos',entries); list(); }
        else if(playing===i) list();
        else { list(); playing=i; start=performance.now(); ctx.$('[data-media=memo'+i+'] span').textContent='■'; }
      }
    };
    ctx.tick(()=>{
      if(!start) return;
      const elapsed=performance.now()-start;
      if(playing>=0) {
        if(elapsed>=entries[playing]) list();
        else ctx.$('[data-media=memo'+playing+'] b').textContent=duration(entries[playing]-elapsed);
      } else {
        ctx.$('.me-time').textContent=duration(elapsed);
        ctx.$('.me-meter i').style.transform='rotate('+Math.sin(elapsed/120)*38+'deg)';
      }
    },70);
    recorder();
  }

  function open(id,container,opts) {
    if (id === 'voicememos') return window.ClassicVoiceMemos.open(container);
    if (id === 'music') return window.ClassicMusic.open(container, opts);
    if (id === 'camera') return window.ClassicCamera.open(container);
    if (id === 'photos') return window.ClassicPhotos.open(container);
    if (id === 'videos') return window.ClassicVideos.open(container);
    const root=document.createElement('div');
    root.className='media-app me-'+id;
    container.replaceChildren(root);
    const timers=[];
    const ctx={
      id,$root:root,$:q=>root.querySelector(q),
      show:html=>{root.innerHTML=html;},
      tick:(fn,delay)=>timers.push(setInterval(fn,delay))
    };
    root.addEventListener('click',e=>{
      const target=e.target.closest('button[data-media]');
      if(target) ctx.action(target.dataset.media,target);
    });
    ({camera:cameraApp,photos:gallery,videos:gallery,music,voicememos:memos})[id](ctx);
    return ()=>{timers.forEach(clearInterval);root.remove();};
  }
  window.MediaApps={open};
})();
