(() => {
    'use strict';
    const back = '<button class="lb-back" data-action="back">Settings</button>';
    const header = (title,left = '') => '<div class="lb-bar">' + left + title + '</div>';
    const group = rows => '<div class="lb-group">' + rows.join('') + '</div>';
    const row = (title,detail,action,symbol='') => '<button class="lb-row" data-action="'+action+'">'+symbol+
        title+'<span>'+detail+'</span>'+(action.startsWith('toggle:') ? '' : '<i>›</i>')+'</button>';
    const kv = (label,value) => '<div class="lb-row">'+label+'<span>'+value+'</span></div>';
    function settings(root,ui) {
        const s = ui.settings;
        const toggle = (title,key,symbol='') => row(title,'<b class="lb-toggle '+(s[key]?'enabled':'')+'"><em>ON</em><em>OFF</em></b>','toggle:'+key,symbol);
        const logo = (cls,mark) => '<b class="lb-logo '+cls+'">'+mark+'</b>';
        let page = '';
        function paint() {
            let content = '';
            switch (page) {
            case 'Wi-Fi':
                content = group([toggle('Wi-Fi','wifi')]) + (s.wifi ? '<h4>Choose a Network…</h4>' +
                    group([kv('✓  Simulator','Connected')]) : '') + '<p>Network settings apply only to this simulated iPhone.</p>';
                break;
            case 'General':
                content = group([row('About','','About'),toggle('24-Hour Time','clock24'),toggle('Battery Percentage','percent')]) +
                    group([row('Reset Home Screen Layout','','Reset')]);
                break;
            case 'About':
                content = group([kv('Name','iPhone 4'),kv('Network',s.airplane?'Unavailable':'AT&T'),kv('Version','5.1.1 (9B206)'),kv('Model','iPhone3,1'),kv('Capacity','16 GB')])+
                    '<p>Simulated device information</p>';
                break;
            case 'Reset':
                content = '<p>Restore the original arrangement of icons on the Home Screen?</p>' +
                    group(['<button class="lb-row lb-danger" data-action="reset">Reset Home Screen Layout</button>']);
                break;
            case 'Wallpaper':
                content = '<div class="lb-walls">'+ui.backgrounds.map((_,i) =>
                    '<button aria-label="Wallpaper '+(i+1)+'" class="'+(i===s.wallpaper?'selected':'')+'" data-action="wall:'+i+'"></button>').join('')+'</div>';
                break;
            case 'Brightness':
                content = group(['<label class="lb-row">☀︎<input aria-label="Brightness" type="range" min="35" max="100" value="'+s.brightness*100+'"><strong>☀︎</strong></label>']);
                break;
            case 'Sounds':
                content = group([toggle('Silent Mode','muted')]) +
                    '<h4>Ringer and Alerts</h4>'+group(['<label class="lb-row">−<input aria-label="Volume" type="range" min="0" max="16" value="'+s.volume+'">+</label>']);
                break;
            case 'Notes': {
                const chosen = window.ClassicNotes?.getFontName?.() || 'Marker Felt';
                content = '<h4>Font</h4>' + group((window.ClassicNotes?.fonts || ['Marker Felt','Noteworthy','Helvetica']).map(f =>
                    '<button class="lb-row" data-action="font:'+f+'">'+f+(f === chosen ? '<span>✓</span>' : '')+'</button>'));
                break;
            }
            default:
                content = group([toggle('Airplane Mode','airplane',logo('orange','✈︎')),row('Wi-Fi',s.wifi?'Simulator':'Off','Wi-Fi',logo('blue','<svg viewBox="0 0 20 14"><path fill="white" d="M0 4Q10-3 20 4L18 6.5Q10 1 2 6.5ZM3.2 8Q10 3 16.8 8L14.7 10.4Q10 7 5.3 10.4ZM6.7 12Q10 9.1 13.3 12L10 15Z"/></svg>'))]) +
                    group([row('Sounds','','Sounds',logo('red','♫')),row('Brightness','','Brightness',logo('gray','☀︎')),
                        row('Wallpaper','','Wallpaper',logo('wall',''))]) +
                    group([row('General','','General',logo('general','')),row('Notes','','Notes',logo('notes',''))]);
            }
            root.innerHTML = header(page || 'Settings', page ? back : '')+'<div class="lb-content">'+content+'</div>';
            root.querySelectorAll('.lb-walls button').forEach((b,i) => b.style.backgroundImage = ui.backgrounds[i]);
        }
        root.oninput = e => {
            if (page === 'Brightness') ui.configure({brightness:Number(e.target.value)/100});
            else ui.configure({volume:Number(e.target.value)});
        };
        root.onclick = e => {
            const key = e.target.closest('[data-action]')?.dataset.action;
            if (!key) return;
            if (key.startsWith('toggle:')) {
                const field = key.slice(7);
                const update = {[field]:!s[field]};
                if (field === 'airplane') update.wifi = s.airplane;
                ui.configure(update);
            } else if (key.startsWith('wall:')) ui.configure({wallpaper:Number(key.slice(5))});
            else if (key.startsWith('font:')) window.ClassicNotes?.setFontName?.(key.slice(5));
            else if (key === 'back') page = ['Reset','About'].includes(page)?'General':'';
            else if (key === 'reset') { ui.resetLayout(); page = ''; }
            else page = key;
            paint();
        };
        paint();
    }
    function newsstand(root) {
        const stories = [
            ['Daily Post','The new waterfront','The first ferry eased into the restored pier just before sunrise. By seven, a crowd had gathered around the railings to see the new boats come in.','The port will run six crossings a day through the summer. A public path along the seawall opens next week.'],
            ['Field','A quiet night sky','To find the North Star, start with the two stars on the outer edge of the Big Dipper’s bowl. Continue their line about five times the distance between them.','Give your eyes a few minutes to adjust to the dark. You may start to see the faint edges of the Milky Way.'],
            ['Focus','After the rain','Look for a window with drops of water on the glass. Focus on a single bead, then open the aperture to soften the city in the distance.','Move a little to the side. Reflections that were lost against the bright sky come into focus against a dark wall.']
        ];
        function shelf() {
            root.innerHTML = header('Newsstand') + '<div class="lb-books">'+stories.map(([name,title],i) =>
                '<button data-book="'+i+'"><b>'+name+'</b><span>'+title+'</span></button>').join('')+'</div>';
        }
        root.onclick = e => {
            const b = e.target.closest('button');
            if (!b) return;
            if (!b.dataset.book) { shelf(); return; }
            const [title,headline,...text] = stories[b.dataset.book];
            root.innerHTML = header(title,'<button class="lb-back">Library</button>') + '<article><h2>'+headline+'</h2>'+text.map(p=>'<p>'+p+'</p>').join('')+'</article>';
        };
        shelf();
    }
    function store(root,ui) {
        const sets = {Featured:['weather','notes','calendar','camera','clock','maps','reminders','photos'],
            Utilities:['calculator','compass','voicememos','stocks','contacts'],
            Media:['music','videos','youtube','newsstand']};
        function show(tab) {
            root.innerHTML = header('App Store')+'<nav>'+Object.keys(sets).map(k =>
                '<button data-tab="'+k+'" class="'+(k===tab?'chosen':'')+'">'+k+'</button>').join('')+
                '</nav><div class="lb-catalog">'+sets[tab].map(id => '<button data-open="'+id+'">'+
                    ui.artwork(id)+'<span>'+ui.names[id]+'<small>Built-in</small></span><strong>OPEN</strong></button>').join('')+'</div>';
            const now = new Date();
            root.querySelectorAll('.weekday').forEach(el => el.textContent = now.toLocaleDateString('en-US',{weekday:'long'}));
            root.querySelectorAll('.date').forEach(el => el.textContent = now.getDate());
        }
        root.onclick = e => {
            const data = e.target.closest('button')?.dataset;
            if (data?.tab) show(data.tab);
            if (data?.open) ui.launch(data.open);
        };
        show('Featured');
    }
    function gamecenter(root) {
        root.innerHTML = '<div class="lb-leather">Game Center</div><div class="lb-felt">'+
            '<div class="lb-profile"><img src="Icons/gamecenter.svg" alt=""><b>Player 1</b><small>Offline</small></div>'+
            '<div class="lb-score"><span>0<small>Friends</small></span><span>0<small>Games</small></span><span>0<small>Points</small></span></div>'+
            '<p>No Games</p></div>';
    }
    function open(id,container) {
        if (id === 'settings') return window.ClassicSettings.open(container);
        if (id === 'gamecenter') return window.ClassicGameCenter.open(container);
        if (id === 'newsstand') return window.ClassicNewsstand.open(container);
        const ui = window.PhoneUI;
        const root = document.createElement('div');
        root.className = 'library lb-'+id;
        container.replaceChildren(root);
        const run = {newsstand,appstore:store,gamecenter}[id];
        if (run) run(root,ui);
        else {
            const video = id === 'youtube';
            root.innerHTML = header(ui.names[id]) + '<div class="lb-offline">'+ui.artwork(id)+
                '<b>Cannot connect to '+(video?'YouTube':'iTunes Store')+'</b>'+
                '<p>This simulator is offline.</p><button>Open '+(video?'Videos':'Music')+'</button></div>';
            root.querySelector('button').onclick = () => ui.launch(video?'videos':'music');
        }
        return () => root.remove();
    }
    window.Library = {open};
})();
