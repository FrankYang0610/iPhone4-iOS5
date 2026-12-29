// iOS 5.1 Newsstand: 1:1 recreation matching Apple's iPhone User Guide (Ch. 22, p. 119)
(() => {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const stored = (k, fb) => { try { return JSON.parse(localStorage.getItem('ios5.ns.' + k)) ?? fb; } catch { return fb; } };
  const save = (k, v) => { try { localStorage.setItem('ios5.ns.' + k, JSON.stringify(v)); } catch {} };

  const CATALOG = [
    {
      id: 'chronicle', name: 'Bay Chronicle', sub: 'DAILY EDITION', kind: 'newspaper',
      bg: 'linear-gradient(#f7f1e3, #e6dcc6)', color: '#1b1815',
      art: '<svg viewBox="0 0 84 108"><rect x="6" y="30" width="72" height="2" fill="#222"/><rect x="6" y="36" width="42" height="32" fill="#5e7f88"/><circle cx="34" cy="46" r="6" fill="#f7e2a8"/><path d="M6 68l16-14 14 9 12-10v15z" fill="#27434d"/><rect x="52" y="36" width="26" height="4" fill="#333"/><rect x="52" y="43" width="26" height="3" fill="#777"/><rect x="52" y="49" width="22" height="3" fill="#777"/><rect x="52" y="55" width="26" height="3" fill="#777"/><rect x="6" y="74" width="72" height="3" fill="#444"/><rect x="6" y="80" width="60" height="3" fill="#777"/></svg>',
      kicker: 'FRONT PAGE · MORNING EDITION',
      pages: [
        { title: 'Restored Waterfront Opens to Early Commuters', by: 'By Clara Morales · City Desk', body: [
          'The first ferry eased into the restored timber pier just before sunrise, trailing ribbons of silver water across the quiet harbor. By seven o’clock, commuters and photographers had gathered along the iron railings to watch the morning crossings resume.',
          'City engineers spent fourteen months replacing weathered pilings with sustainably harvested cedar while preserving the original brass lanterns installed in 1928.'
        ]},
        { title: 'Seawall Promenade & Summer Ferry Schedule', by: 'Transit & Civic Notes', body: [
          'Beginning next Monday, the port authority will operate six round-trip crossings daily through autumn. Cyclists may roll bicycles directly onto the lower deck at no additional fare.',
          'A continuous pedestrian promenade linking the ferry terminal to the maritime museum opens Saturday morning with live brass quartets along the plaza.'
        ]}
      ]
    },
    {
      id: 'aperture', name: 'APERTURE', sub: 'ISSUE 42 · OPTICS', kind: 'magazine',
      bg: 'linear-gradient(155deg, #252b34, #0f1318)', color: '#ffffff',
      art: '<svg viewBox="0 0 82 106"><circle cx="41" cy="58" r="24" fill="#1b212a" stroke="#c8d0dc" stroke-width="2.5"/><circle cx="41" cy="58" r="16" fill="#0d1626" stroke="#6298d9" stroke-width="2"/><circle cx="35" cy="52" r="5" fill="#7ec2ff" opacity=".45"/><circle cx="46" cy="64" r="2.5" fill="#fff" opacity=".65"/></svg>',
      kicker: 'FIELD CRAFT · PHOTOGRAPHY',
      pages: [
        { title: 'Shooting After the Rain', by: 'By Henrik Lindholm', body: [
          'Look for a café window dotted with fresh rain beads just as streetlamps flicker on. Focus closely on a single droplet and open your lens wide to melt the distant avenue into warm amber discs.',
          'Wet cobblestones act like a dark mirror, doubling neon signs and umbrella silhouettes while raising contrast across the lower third of the frame.'
        ]},
        { title: 'Pocket Prime Lenses & Natural Light', by: 'Studio Essay', body: [
          'Stepping two paces closer often solves more compositional problems than zooming in. Fixed focal lengths train your eye to see frames before raising the viewfinder.',
          'When overcast skies flatten shadows at midday, move your subject beneath an archway or awning to sculpt directional falloff across the portrait.'
        ]}
      ]
    },
    {
      id: 'orbit', name: 'ORBIT', sub: 'NIGHT SKY SPECIAL', kind: 'magazine',
      bg: 'linear-gradient(170deg, #102a5c, #04091b)', color: '#e8f3ff',
      art: '<svg viewBox="0 0 82 106"><circle cx="44" cy="56" r="19" fill="#d48c46"/><ellipse cx="44" cy="56" rx="34" ry="8" fill="none" stroke="#f5d59c" stroke-width="3" transform="rotate(-18 44 56)"/><circle cx="16" cy="34" r="1.5" fill="#fff"/><circle cx="68" cy="28" r="1.8" fill="#fff"/><circle cx="22" cy="84" r="1.2" fill="#fff"/><circle cx="66" cy="80" r="1.4" fill="#fff"/></svg>',
      kicker: 'ASTRONOMY · OBSERVING GUIDE',
      pages: [
        { title: 'Finding True North Without a Compass', by: 'By Dr. Nadia Farouk', body: [
          'To locate Polaris on a clear evening, trace the two outer stars forming the front bowl of the Big Dipper. Extend that line roughly five times their separation until it lands on a steady second-magnitude star.',
          'Give your eyes fifteen full minutes away from bright screens; faint dust lanes along the Milky Way soon emerge from the dark overhead.'
        ]},
        { title: 'Saturn’s Rings at Opposition', by: 'Observatory Dispatch', body: [
          'Even modest binoculars reveal Saturn’s oblong silhouette this month, while a small refractor cleanly splits the Cassini Division along the outer ring plane.',
          'Look southeast two hours after dusk as the golden planet climbs steadily above the haze.'
        ]}
      ]
    },
    {
      id: 'veloce', name: 'VELOCE', sub: 'ROAD & FRAME', kind: 'magazine',
      bg: 'linear-gradient(145deg, #c62828, #7b1111)', color: '#ffffff',
      art: '<svg viewBox="0 0 82 106"><circle cx="22" cy="70" r="15" fill="none" stroke="#fff" stroke-width="2.5"/><circle cx="60" cy="70" r="15" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M22 70L38 48h16l6 22M38 48l6 22H22" fill="none" stroke="#ffd54f" stroke-width="2.5" stroke-linejoin="round"/></svg>',
      kicker: 'CYCLING · COASTAL ROUTES',
      pages: [
        { title: 'Dawn Climbs Above the Fog Line', by: 'By Marco Bellini', body: [
          'At 6:15 a.m., the marine layer still pools in the valley below while the switchbacks above seven hundred meters glow in crisp gold sunshine.',
          'Steel-framed road bikes remain unmatched for descending rough coastal tarmac, muting road buzz without dulling cornering feedback.'
        ]}
      ]
    },
    {
      id: 'tempo', name: 'TEMPO', sub: 'ANALOG SOUND', kind: 'magazine',
      bg: 'linear-gradient(160deg, #d88a28, #6b330c)', color: '#fff8ec',
      art: '<svg viewBox="0 0 82 106"><circle cx="41" cy="58" r="24" fill="#181818" stroke="#f2d29b" stroke-width="1.5"/><circle cx="41" cy="58" r="16" fill="none" stroke="#333" stroke-width="1.5"/><circle cx="41" cy="58" r="8" fill="#d94e2a"/><circle cx="41" cy="58" r="2.2" fill="#111"/></svg>',
      kicker: 'MUSIC · STUDIO ARCHIVE',
      pages: [
        { title: 'Why Warm Tape Compression Endures', by: 'By Devon Brooks', body: [
          'Engineers recording on two-inch magnetic tape often push drum overheads just past zero VU, rounding sharp cymbal transients into a cohesive musical glow.',
          'Whether pressing vinyl or streaming lossless masters, room microphones placed ten feet back still give acoustic ensembles their unmistakable sense of space.'
        ]}
      ]
    },
    {
      id: 'atelier', name: 'ATELIER', sub: 'CRAFT & WOOD', kind: 'magazine',
      bg: 'linear-gradient(160deg, #3c6958, #193229)', color: '#eef7f2',
      art: '<svg viewBox="0 0 82 106"><rect x="16" y="38" width="50" height="44" fill="none" stroke="#d9ece3" stroke-width="2"/><path d="M16 56h50M41 38v44" stroke="#9ac9b4" stroke-width="1.5"/><circle cx="29" cy="47" r="5" fill="#e6be7a"/></svg>',
      kicker: 'ARCHITECTURE · MATERIAL',
      pages: [
        { title: 'Joinery Without a Single Nail', by: 'By Kenji Takahashi', body: [
          'Traditional mortise-and-tenon timber framing breathes with seasonal humidity, tightening over decades rather than loosening around metal fasteners.',
          'Hand-planed cypress surfaces scatter afternoon light softly across interior walls without synthetic lacquer.'
        ]}
      ]
    },
    // Store-downloadable extra publications
    {
      id: 'culinary', name: 'CULINARY', sub: 'AUTUMN TABLE', kind: 'magazine', storeOnly: true,
      bg: 'linear-gradient(155deg, #8b3a2b, #3e140d)', color: '#fff3e6',
      art: '<svg viewBox="0 0 82 106"><circle cx="41" cy="60" r="22" fill="#f7efe3" stroke="#d1b894" stroke-width="2"/><circle cx="41" cy="60" r="14" fill="#d96b38"/></svg>',
      kicker: 'FOOD · SEASONAL RECIPES',
      pages: [
        { title: 'Sourdough Boules in Cast Iron', by: 'By Sofia Laurent', body: [
          'Preheating a heavy Dutch oven to 475°F traps steam during the first twenty minutes of baking, producing a blistered mahogany crust and open crumb.',
          'Allow the loaf to rest on a wire rack for at least an hour so the interior sets cleanly before slicing.'
        ]}
      ]
    },
    {
      id: 'summit', name: 'SUMMIT', sub: 'ALPINE TRAILS', kind: 'magazine', storeOnly: true,
      bg: 'linear-gradient(165deg, #2b658f, #112a40)', color: '#ffffff',
      art: '<svg viewBox="0 0 82 106"><path d="M8 86L34 42l14 22 10-14 16 36z" fill="#e4eff7"/><path d="M8 86L34 42l8 44z" fill="#89b4d4" opacity=".55"/></svg>',
      kicker: 'OUTDOORS · HIGH SIERRA',
      pages: [
        { title: 'Crossing Granite Passes in Early Fall', by: 'By Owen Grant', body: [
          'September brings crystal-clear skies and dry creek crossings across the high country, with golden aspens lining every canyon trailhead.',
          'Pack an ultralight shell layer—ridge winds drop twenty degrees the moment the sun dips behind the crest.'
        ]}
      ]
    }
  ];

  function open(container) {
    const root = document.createElement('div');
    root.className = 'ns-app';
    container.replaceChildren(root);

    let shelfIds = stored('shelf', ['chronicle', 'aperture', 'orbit', 'veloce', 'tempo', 'atelier']);
    let readIds = new Set(stored('read', ['tempo', 'atelier']));
    let jiggling = false;
    let pickedIdx = -1;
    let reader = null; // { id, pageIdx, fontSize, night }
    let showStore = false;
    let downloading = {}; // id -> progress (0..100)
    let holdTimer = null;
    let suppressClick = false;
    let disposed = false;

    const persist = () => {
      save('shelf', shelfIds);
      save('read', [...readIds]);
    };

    const byId = id => CATALOG.find(c => c.id === id);

    function renderShelf() {
      const items = shelfIds.map(byId).filter(Boolean);
      const rowCount = Math.max(3, Math.ceil(items.length / 3));
      let rowsHtml = '';
      for (let r = 0; r < rowCount; r++) {
        const slice = items.slice(r * 3, r * 3 + 3);
        rowsHtml += `<div class="ns-shelf-row">${slice.map((pub, c) => {
          const idx = r * 3 + c;
          const isNew = !readIds.has(pub.id) && downloading[pub.id] == null;
          const pct = downloading[pub.id];
          return `<button type="button" class="ns-issue ${pub.kind === 'newspaper' ? 'newspaper' : ''} ${pickedIdx === idx ? 'picked' : ''}"
            data-ns="issue" data-arg="${pub.id}" data-idx="${idx}" style="background:${pub.bg};color:${pub.color}">
            <div class="ns-cover-art">${pub.art}</div>
            ${isNew ? '<span class="ns-new-ribbon">NEW</span>' : ''}
            ${jiggling ? `<span class="ns-del-x" data-ns="remove" data-arg="${pub.id}">×</span>` : ''}
            <div>
              <div class="ns-masthead">${esc(pub.name)}</div>
              <div class="ns-subhead">${esc(pub.sub)}</div>
            </div>
            <div class="ns-cover-foot">${pub.pages.length} ${pub.pages.length === 1 ? 'Story' : 'Stories'}</div>
            ${pct != null ? `<div class="ns-dl-bar"><i style="width:${pct}%"></i></div>` : ''}
          </button>`;
        }).join('')}</div>`;
      }
      return `${jiggling ? '<div class="ns-hint">Tap two publications to swap, or tap × to remove.</div>' : ''}
        <div class="ns-shelves ${jiggling ? 'jiggling' : ''}">${rowsHtml}</div>`;
    }

    function renderReader() {
      if (!reader) return '';
      const pub = byId(reader.id);
      if (!pub) return '';
      const p = pub.pages[reader.pageIdx] || pub.pages[0];
      return `<div class="ns-reader ${reader.night ? 'night' : ''} ios5-push">
        <div class="ns-rnav">
          <button type="button" class="ns-rbtn" data-ns="closeReader">Library</button>
          <strong>${esc(pub.name)}</strong>
          <div style="display:flex;gap:4px">
            <button type="button" class="ns-rbtn" data-ns="fontStep" data-arg="-1" aria-label="Smaller text">A−</button>
            <button type="button" class="ns-rbtn" data-ns="fontStep" data-arg="1" aria-label="Larger text">A+</button>
            <button type="button" class="ns-rbtn" data-ns="toggleNight" aria-label="Night mode">${reader.night ? '☀' : '☾'}</button>
          </div>
        </div>
        <article class="ns-rpage">
          <div class="ns-r-kicker">${esc(pub.kicker)}</div>
          <h1 class="ns-r-h1">${esc(p.title)}</h1>
          <div class="ns-r-byline">${esc(p.by)}</div>
          <div class="ns-r-body" style="font-size:${reader.fontSize}px">
            ${p.body.map((para, i) => `<p class="${i === 0 ? 'ns-r-dropcap' : ''}">${esc(para)}</p>`).join('')}
          </div>
        </article>
        <div class="ns-rfoot">
          <button type="button" data-ns="pageStep" data-arg="-1" ${reader.pageIdx <= 0 ? 'disabled' : ''}>‹ Previous</button>
          <span>Page ${reader.pageIdx + 1} of ${pub.pages.length}</span>
          <button type="button" data-ns="pageStep" data-arg="1" ${reader.pageIdx >= pub.pages.length - 1 ? 'disabled' : ''}>Next ›</button>
        </div>
      </div>`;
    }

    function renderStore() {
      if (!showStore) return '';
      return `<div class="ns-store ios5-modal-up">
        <div class="ns-snav">
          <div style="width:52px"></div>
          <strong>Newsstand Store</strong>
          <button type="button" class="ns-rbtn" data-ns="closeStore">Done</button>
        </div>
        <div class="ns-slist">
          ${CATALOG.map(pub => {
            const onShelf = shelfIds.includes(pub.id);
            return `<div class="ns-srow">
              <div class="ns-sthumb" style="background:${pub.bg};color:${pub.color}">
                <div class="ns-cover-art">${pub.art}</div>
                <span style="position:relative;z-index:1;font:700 7.5px/8px Georgia">${esc(pub.name)}</span>
              </div>
              <div class="ns-sinfo">
                <b>${esc(pub.name)}</b>
                <span>${esc(pub.sub)} · ${pub.kind === 'newspaper' ? 'Newspaper' : 'Magazine'}</span>
              </div>
              <button type="button" class="ns-get-btn ${onShelf ? 'installed' : ''}" data-ns="${onShelf ? 'openFromStore' : 'subscribe'}" data-arg="${pub.id}">
                ${onShelf ? 'OPEN' : 'FREE'}
              </button>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }

    function render() {
      if (disposed) return;
      root.innerHTML = `<div class="ns-bar">
          <span class="ns-title">Newsstand</span>
          <div class="ns-bar-right">
            ${jiggling
              ? '<button type="button" class="ns-wood-btn done" data-ns="doneJiggle">Done</button>'
              : '<button type="button" class="ns-wood-btn" data-ns="openStore">Store</button>'}
          </div>
        </div>
        ${renderShelf()}
        ${renderReader()}
        ${renderStore()}`;
    }

    // Touch-and-hold rearrange gesture (exact Guide p. 119: "Touch and hold a publication to rearrange.")
    root.addEventListener('pointerdown', e => {
      const card = e.target.closest('.ns-issue');
      if (!card || jiggling || reader || showStore) return;
      suppressClick = false;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        suppressClick = true;
        jiggling = true;
        pickedIdx = Number(card.dataset.idx);
        render();
      }, 480);
    });
    const clearHold = () => clearTimeout(holdTimer);
    root.addEventListener('pointerup', clearHold);
    root.addEventListener('pointercancel', clearHold);

    function startDownload(id) {
      if (!shelfIds.includes(id)) shelfIds.push(id);
      readIds.delete(id);
      downloading[id] = 12;
      persist();
      showStore = false;
      render();
      const iv = setInterval(() => {
        if (disposed) { clearInterval(iv); return; }
        downloading[id] = Math.min(100, (downloading[id] || 0) + 28);
        if (downloading[id] >= 100) {
          delete downloading[id];
          clearInterval(iv);
        }
        render();
      }, 160);
    }

    root.addEventListener('click', e => {
      if (suppressClick) { suppressClick = false; return; }
      const target = e.target.closest('[data-ns]');
      if (!target) return;
      const act = target.dataset.ns;
      const arg = target.dataset.arg;

      switch (act) {
        case 'openStore': showStore = true; render(); break;
        case 'closeStore': showStore = false; render(); break;
        case 'subscribe': startDownload(arg); break;
        case 'openFromStore':
          showStore = false;
          readIds.add(arg); persist();
          reader = { id: arg, pageIdx: 0, fontSize: 16, night: false };
          render(); break;
        case 'remove':
          e.stopPropagation();
          shelfIds = shelfIds.filter(id => id !== arg);
          pickedIdx = -1;
          persist(); render(); break;
        case 'doneJiggle':
          jiggling = false; pickedIdx = -1; render(); break;
        case 'issue': {
          const idx = Number(target.dataset.idx);
          if (jiggling) {
            if (pickedIdx < 0) pickedIdx = idx;
            else if (pickedIdx === idx) pickedIdx = -1;
            else {
              [shelfIds[pickedIdx], shelfIds[idx]] = [shelfIds[idx], shelfIds[pickedIdx]];
              pickedIdx = -1;
              persist();
            }
            render();
          } else {
            readIds.add(arg); persist();
            reader = { id: arg, pageIdx: 0, fontSize: 16, night: false };
            render();
          }
          break;
        }
        case 'closeReader': reader = null; render(); break;
        case 'pageStep':
          if (reader) { reader.pageIdx += Number(arg); render(); } break;
        case 'fontStep':
          if (reader) { reader.fontSize = Math.max(13, Math.min(22, reader.fontSize + Number(arg))); render(); } break;
        case 'toggleNight':
          if (reader) { reader.night = !reader.night; render(); } break;
      }
    });

    render();
    return () => {
      disposed = true;
      clearTimeout(holdTimer);
      root.remove();
    };
  }

  window.ClassicNewsstand = { open };
})();
