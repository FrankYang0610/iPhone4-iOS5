// iOS 5.1 Game Center: 1:1 recreation matching Apple's iPhone User Guide (Ch. 20, pp. 112-114)
(() => {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const stored = (k, fb) => { try { return JSON.parse(localStorage.getItem('ios5.gc.' + k)) ?? fb; } catch { return fb; } };
  const save = (k, v) => { try { localStorage.setItem('ios5.gc.' + k, JSON.stringify(v)); } catch {} };

  // Classic iOS 5 vector game icons
  const GAME_ICONS = {
    rope: `<svg viewBox="0 0 64 64"><defs><linearGradient id="gcr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dfaa"/><stop offset="1" stop-color="#b98a4a"/></linearGradient></defs><rect width="64" height="64" rx="12" fill="url(#gcr)"/><path d="M12 10Q32 24 44 10" fill="none" stroke="#855221" stroke-width="3" stroke-dasharray="4 3"/><circle cx="32" cy="40" r="15" fill="#68b72f" stroke="#2f6b11" stroke-width="2"/><circle cx="26" cy="36" r="4" fill="#fff"/><circle cx="38" cy="36" r="4" fill="#fff"/><circle cx="27" cy="36" r="2" fill="#111"/><circle cx="37" cy="36" r="2" fill="#111"/><path d="M25 45q7 5 14 0" fill="none" stroke="#224a0a" stroke-width="2.5" stroke-linecap="round"/><circle cx="44" cy="20" r="7" fill="#e53935" stroke="#fff" stroke-width="2"/></svg>`,
    fruit: `<svg viewBox="0 0 64 64"><defs><linearGradient id="gcf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b3e1e"/><stop offset="1" stop-color="#2e1608"/></linearGradient></defs><rect width="64" height="64" rx="12" fill="url(#gcf)"/><circle cx="32" cy="34" r="18" fill="#2e8b3c"/><circle cx="32" cy="34" r="14" fill="#e83f48"/><circle cx="28" cy="30" r="2" fill="#222"/><circle cx="37" cy="33" r="2" fill="#222"/><circle cx="31" cy="40" r="2" fill="#222"/><path d="M8 50L56 14" stroke="#e3f4ff" stroke-width="4" stroke-linecap="round"/></svg>`,
    wings: `<svg viewBox="0 0 64 64"><defs><linearGradient id="gcw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#58b9f7"/><stop offset="1" stop-color="#d4f2ff"/></linearGradient></defs><rect width="64" height="64" rx="12" fill="url(#gcw)"/><path d="M0 44Q16 28 32 42T64 38V64H0Z" fill="#63b548"/><path d="M0 52Q22 42 42 52T64 48V64H0Z" fill="#3a8a34"/><ellipse cx="30" cy="28" rx="11" ry="8" fill="#f5b82e" stroke="#b36d08" stroke-width="2"/><circle cx="35" cy="26" r="2.2" fill="#111"/><path d="M40 28l7 2-7 2z" fill="#e55220"/></svg>`,
    chess: `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#2b2d34"/><rect x="0" y="0" width="32" height="32" fill="#ece4d4"/><rect x="32" y="32" width="32" height="32" fill="#ece4d4"/><path d="M22 48h20v-4l-4-4 2-12c2-4 0-10-6-12l-6 2 2 5-6 6 2 4 6-2-2 9-4 4z" fill="#b86b28" stroke="#fff" stroke-width="2"/></svg>`
  };

  const AVATARS = [
    `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#3d7dd6"/><circle cx="32" cy="24" r="12" fill="#f6d5b8"/><path d="M12 58c2-13 10-19 20-19s18 6 20 19z" fill="#1b3c70"/></svg>`,
    `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#c94b3b"/><circle cx="32" cy="26" r="13" fill="#ffe1c4"/><path d="M18 22q14-16 28 0z" fill="#3a2314"/><path d="M12 58c3-13 11-18 20-18s17 5 20 18z" fill="#2d4c2b"/></svg>`,
    `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#2d8768"/><circle cx="32" cy="28" r="16" fill="#f7c948"/><circle cx="26" cy="25" r="2.5" fill="#1a1a1a"/><circle cx="38" cy="25" r="2.5" fill="#1a1a1a"/><path d="M25 34q7 6 14 0" fill="none" stroke="#1a1a1a" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#6b3fa0"/><polygon points="32,10 38,24 54,26 42,36 45,52 32,44 19,52 22,36 10,26 26,24" fill="#fce172"/></svg>`,
    `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#d67f28"/><rect x="14" y="16" width="36" height="32" rx="6" fill="#222"/><circle cx="25" cy="30" r="4" fill="#59d4ff"/><circle cx="39" cy="30" r="4" fill="#59d4ff"/><rect x="24" y="40" width="16" height="3" rx="1.5" fill="#fff"/></svg>`,
    `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#37536e"/><circle cx="32" cy="32" r="20" fill="#e8523f"/><circle cx="32" cy="32" r="13" fill="#fff"/><circle cx="32" cy="32" r="6" fill="#e8523f"/></svg>`
  ];

  const TAB_ICONS = {
    Me: '<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="14" cy="9.5" r="5"/><path d="M4.5 24c0-5.2 4.3-8.5 9.5-8.5s9.5 3.3 9.5 8.5z"/></svg>',
    Friends: '<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="10.5" cy="10" r="4.2"/><path d="M3 23.5c0-4.2 3.3-7 7.5-7s7.5 2.8 7.5 7z"/><circle cx="19" cy="11" r="3.4" opacity=".82"/><path d="M16.5 16.5c3.5.3 6.5 2.6 6.5 7h-4.5c0-2.6-.8-5.1-2-7z" opacity=".82"/></svg>',
    Games: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="4" y="5" width="19" height="19" rx="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="9.5" cy="10.5" r="1.8"/><circle cx="17.5" cy="10.5" r="1.8"/><circle cx="13.5" cy="14.5" r="1.8"/><circle cx="9.5" cy="18.5" r="1.8"/><circle cx="17.5" cy="18.5" r="1.8"/></svg>',
    Requests: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="4" y="6.5" width="20" height="3" rx="1.4"/><rect x="4" y="13" width="20" height="3" rx="1.4"/><rect x="4" y="19.5" width="20" height="3" rx="1.4"/></svg>'
  };
  const LB_SVG = '<svg viewBox="0 0 22 22" fill="currentColor"><circle cx="4" cy="5.5" r="1.7"/><rect x="7.5" y="4.3" width="11" height="2.4" rx="1"/><circle cx="4" cy="11" r="1.7"/><rect x="7.5" y="9.8" width="11" height="2.4" rx="1"/><circle cx="4" cy="16.5" r="1.7"/><rect x="7.5" y="15.3" width="11" height="2.4" rx="1"/></svg>';
  const TROPHY_SVG = '<svg viewBox="0 0 22 22" fill="currentColor"><path d="M6 3h10v5a5 5 0 0 1-10 0V3zm-3 1h2v4a3 3 0 0 1-2-3V4zm14 0h2v1a3 3 0 0 1-2 3V4zM10 13h2v4h3v2H7v-2h3v-4z"/></svg>';

  const DEFAULT_STATE = () => ({
    profile: {
      nickname: 'Player One',
      appleId: 'player1@me.com',
      status: 'Chasing 3 stars in Cardboard Box!',
      avatar: 0,
      gameInvites: true,
      findByEmail: true,
      signedIn: true
    },
    friends: [
      { id: 'f1', name: 'Alex Chen', handle: 'alexc', avatar: 1, status: 'Just beat my high score!', games: 4, points: 340, mutual: ['rope', 'fruit', 'wings'] },
      { id: 'f2', name: 'Maya Lin', handle: 'mayalin', avatar: 2, status: 'Anyone up for Pocket Chess?', games: 3, points: 290, mutual: ['rope', 'chess'] },
      { id: 'f3', name: 'Sam Rivera', handle: 'samr', avatar: 3, status: 'Soaring through Island 7', games: 4, points: 410, mutual: ['rope', 'fruit', 'wings', 'chess'] }
    ],
    requests: [
      { id: 'r1', name: 'Jordan Kim', handle: 'jkim99', avatar: 4, message: 'Let’s compare Cut the Rope scores!', games: 3, points: 215 }
    ],
    games: [
      {
        id: 'rope', title: 'Cut the Rope', lastPlayed: 'TODAY', icon: 'rope', totalPlayers: '5,529,403',
        leaderboards: [
          { id: 'lb1', name: 'Cardboard Box Leaderboard', myScore: 4820, scores: [['Sam Rivera', 5410], ['Alex Chen', 5120], ['Maya Lin', 4490]] },
          { id: 'lb2', name: 'Fabric Box Leaderboard', myScore: 4310, scores: [['Alex Chen', 4750], ['Sam Rivera', 4180], ['Maya Lin', 3920]] },
          { id: 'lb3', name: 'Foil Box Leaderboard', myScore: 3690, scores: [['Sam Rivera', 4200], ['Alex Chen', 3510]] }
        ],
        achievements: [
          { id: 'a1', title: 'First Slice', desc: 'Complete your first puzzle level', pts: 20, pct: 100 },
          { id: 'a2', title: 'Star Collector', desc: 'Collect 50 stars across boxes', pts: 40, pct: 100 },
          { id: 'a3', title: 'Sweet Tooth', desc: 'Score over 5,000 in Cardboard Box', pts: 50, pct: 80 }
        ]
      },
      {
        id: 'fruit', title: 'Fruit Slash', lastPlayed: 'YESTERDAY', icon: 'fruit', totalPlayers: '3,812,900',
        leaderboards: [
          { id: 'lb4', name: 'Classic Arcade', myScore: 620, scores: [['Sam Rivera', 780], ['Alex Chen', 690]] },
          { id: 'lb5', name: 'Zen Mode 90s', myScore: 410, scores: [['Alex Chen', 455], ['Sam Rivera', 390]] }
        ],
        achievements: [
          { id: 'a4', title: 'Combo Master', desc: 'Slice 4 targets in a single swipe', pts: 30, pct: 100 },
          { id: 'a5', title: 'Blade Legend', desc: 'Reach 700 points in Classic Arcade', pts: 50, pct: 60 }
        ]
      },
      {
        id: 'wings', title: 'Tiny Wingspan', lastPlayed: '2 DAYS AGO', icon: 'wings', totalPlayers: '2,904,110',
        leaderboards: [
          { id: 'lb6', name: 'Best Flight Score', myScore: 98400, scores: [['Sam Rivera', 124500], ['Alex Chen', 89200]] }
        ],
        achievements: [
          { id: 'a6', title: 'Cloud Toucher', desc: 'Enter fever mode 5 times', pts: 30, pct: 100 },
          { id: 'a7', title: 'Island Hopper', desc: 'Reach Island 6 in a single run', pts: 40, pct: 50 }
        ]
      },
      {
        id: 'chess', title: 'Pocket Chess', lastPlayed: 'LAST WEEK', icon: 'chess', totalPlayers: '1,180,450',
        leaderboards: [
          { id: 'lb7', name: 'ELO Rating', myScore: 1420, scores: [['Maya Lin', 1560], ['Sam Rivera', 1380]] }
        ],
        achievements: [
          { id: 'a8', title: 'Checkmate', desc: 'Win a match against a friend', pts: 25, pct: 100 }
        ]
      }
    ]
  });

  function open(container) {
    const root = document.createElement('div');
    root.className = 'gc-app';
    container.replaceChildren(root);

    let data = stored('state', null) || DEFAULT_STATE();
    const persist = () => save('state', data);

    let tab = 'Games'; // 'Me' | 'Friends' | 'Games' | 'Requests'
    let stack = []; // { kind: 'game'|'leaderboard'|'friend'|'request', id, subTab?, scope? }
    let search = '';
    let modal = null; // null | 'status' | 'avatar' | 'addFriend' | 'account'
    let banner = { title: 'Welcome back, ' + data.profile.nickname, sub: 'Game Center', icon: 'Icons/gamecenter.svg' };
    let bannerTimer = null;
    let miniGame = null; // { gameId, score, timeLeft, targetX, targetY, done, timer }
    let navAnim = '';

    const totalPoints = () => data.games.reduce((s, g) =>
      s + g.achievements.reduce((a, ch) => a + (ch.pct >= 100 ? ch.pts : 0), 0), 0);

    function showBanner(title, sub, icon = 'Icons/gamecenter.svg') {
      banner = { title, sub, icon };
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { banner = null; render(); }, 2400);
      render();
    }
    bannerTimer = setTimeout(() => { banner = null; if (root.isConnected) render(); }, 1800);

    function rankOf(lb) {
      const all = [
        { name: data.profile.nickname, score: lb.myScore, me: true },
        ...lb.scores.map(([name, score]) => ({ name, score, me: false }))
      ].sort((a, b) => b.score - a.score);
      const pos = all.findIndex(r => r.me) + 1;
      return { pos, total: all.length, rows: all };
    }

    function renderGameDetail(view) {
      const game = data.games.find(g => g.id === view.id);
      if (!game) return '';
      const sub = view.subTab || 'Leaderboards';
      let content = '';
      if (sub === 'Leaderboards') {
        content = `<div class="gc-sec-hdr"><i>»</i> ${game.leaderboards.length} ${game.leaderboards.length === 1 ? 'Leaderboard' : 'Leaderboards'} <i>«</i></div>
          <div class="gc-list">${game.leaderboards.map(lb => {
            const rk = rankOf(lb);
            return `<button type="button" class="gc-pill" data-gc="openLb" data-arg="${lb.id}">
              <span class="gc-lb-badge">${LB_SVG}</span>
              <div class="gc-pill-info">
                <div class="gc-pill-kicker">#${rk.pos} of ${rk.total} friends</div>
                <div class="gc-pill-title">${esc(lb.name)}</div>
                <div class="gc-pill-sub">Score ${lb.myScore.toLocaleString()} · of ${game.totalPlayers} players</div>
              </div>
              <span class="gc-gold-chev">›</span>
            </button>`;
          }).join('')}</div>`;
      } else if (sub === 'Achievements') {
        const earned = game.achievements.filter(a => a.pct >= 100).length;
        content = `<div class="gc-sec-hdr"><i>»</i> ${earned} of ${game.achievements.length} Achievements <i>«</i></div>
          <div class="gc-list">${game.achievements.map(a => `<div class="gc-pill">
            <span class="gc-lb-badge ${a.pct >= 100 ? 'gold' : 'locked'}">${TROPHY_SVG}</span>
            <div class="gc-pill-info">
              <div class="gc-pill-title">${esc(a.title)}</div>
              <div class="gc-pill-sub">${esc(a.desc)} (${a.pct}%)</div>
            </div>
            <span class="gc-pts-tag">${a.pts} pts</span>
          </div>`).join('')}</div>`;
      } else {
        const players = data.friends.filter(f => (f.mutual || []).includes(game.id));
        content = `<div class="gc-sec-hdr"><i>»</i> ${players.length} Friends Playing <i>«</i></div>
          <div class="gc-list">
            ${players.map(f => `<button type="button" class="gc-pill" data-gc="openFriend" data-arg="${f.id}">
              <span class="gc-avatar" style="width:40px;height:40px;border-width:1.5px">${AVATARS[f.avatar % AVATARS.length]}</span>
              <div class="gc-pill-info">
                <div class="gc-pill-title">${esc(f.name)}</div>
                <div class="gc-pill-sub">${esc(f.status)}</div>
              </div>
              <span class="gc-gold-chev">›</span>
            </button>`).join('')}
            <div class="gc-btn-row" style="margin-top:4px">
              <button type="button" class="gc-btn gold" data-gc="playGame" data-arg="${game.id}">Auto-Match</button>
              <button type="button" class="gc-btn" data-gc="inviteAll" data-arg="${game.id}">Invite Friend</button>
            </div>
          </div>`;
      }
      return `<div class="gc-scroll flush ${navAnim}">
        <div class="gc-hero">
          <div class="gc-hero-top">
            <div class="gc-hero-titles">
              <h2>${esc(game.title)}</h2>
              <span>Last Played ${esc(game.lastPlayed)}</span>
            </div>
            <div class="gc-hero-icon">${GAME_ICONS[game.icon]}</div>
          </div>
          <div class="gc-seg">
            ${['Leaderboards', 'Achievements', 'Players'].map(s =>
              `<button type="button" class="${sub === s ? 'selected' : ''}" data-gc="gameSub" data-arg="${s}">${s}</button>`
            ).join('')}
          </div>
        </div>
        ${content}
      </div>`;
    }

    function renderLeaderboard(view) {
      const game = data.games.find(g => g.id === view.gameId);
      const lb = game?.leaderboards.find(x => x.id === view.id);
      if (!lb) return '';
      const scope = view.scope || 'All Time';
      const mult = scope === 'Today' ? 0.72 : scope === 'This Week' ? 0.9 : 1;
      const rk = rankOf({
        ...lb,
        myScore: Math.round(lb.myScore * mult),
        scores: lb.scores.map(([n, sc]) => [n, Math.round(sc * mult)])
      });
      return `<div class="gc-scroll flush ${navAnim}">
        <div class="gc-seg" style="margin:0;padding:8px 10px">
          ${['Today', 'This Week', 'All Time'].map(s =>
            `<button type="button" class="${scope === s ? 'selected' : ''}" data-gc="lbScope" data-arg="${s}">${s}</button>`
          ).join('')}
        </div>
        <div class="gc-sec-hdr"><i>»</i> ${esc(lb.name)} <i>«</i></div>
        <div class="gc-list">
          ${rk.rows.map((r, i) => `<div class="gc-rank-row ${r.me ? 'me' : ''}">
            <span class="gc-rank-num">#${i + 1}</span>
            <span class="gc-rank-name">${esc(r.name)}${r.me ? ' (Me)' : ''}</span>
            <span class="gc-rank-score">${r.score.toLocaleString()}</span>
          </div>`).join('')}
        </div>
      </div>`;
    }

    function renderBody() {
      const view = stack[stack.length - 1];
      if (view) {
        if (view.kind === 'game') return renderGameDetail(view);
        if (view.kind === 'leaderboard') return renderLeaderboard(view);
        if (view.kind === 'friend') {
          const f = data.friends.find(x => x.id === view.id);
          if (!f) return '';
          const friendGames = data.games.filter(g => (f.mutual || []).includes(g.id));
          return `<div class="gc-scroll ${navAnim}">
            <div class="gc-me-card">
              <div class="gc-avatar">${AVATARS[f.avatar % AVATARS.length]}</div>
              <div class="gc-me-info">
                <div class="gc-me-name">${esc(f.name)}</div>
                <div class="gc-me-sub">@${esc(f.handle)} · ${f.points} pts</div>
                <div class="gc-status-btn" style="cursor:default"><span>“${esc(f.status)}”</span></div>
              </div>
            </div>
            <div class="gc-sec-hdr"><i>»</i> ${friendGames.length} Games in Common <i>«</i></div>
            <div class="gc-list" style="padding:0">
              ${friendGames.map(g => `<button type="button" class="gc-pill" data-gc="openGame" data-arg="${g.id}">
                <div class="gc-hero-icon" style="width:42px;height:42px;border-radius:9px;border-width:1.5px">${GAME_ICONS[g.icon]}</div>
                <div class="gc-pill-info"><div class="gc-pill-title">${esc(g.title)}</div><div class="gc-pill-sub">Tap to compare scores</div></div>
                <span class="gc-gold-chev">›</span>
              </button>`).join('')}
            </div>
            <div class="gc-btn-row">
              <button type="button" class="gc-btn gold" data-gc="inviteFriend" data-arg="${f.id}">Invite to Play</button>
              <button type="button" class="gc-btn red" data-gc="unfriend" data-arg="${f.id}">Unfriend</button>
            </div>
          </div>`;
        }
        if (view.kind === 'request') {
          const r = data.requests.find(x => x.id === view.id);
          if (!r) return '';
          return `<div class="gc-scroll ${navAnim}">
            <div class="gc-me-card">
              <div class="gc-avatar">${AVATARS[r.avatar % AVATARS.length]}</div>
              <div class="gc-me-info">
                <div class="gc-me-name">${esc(r.name)}</div>
                <div class="gc-me-sub">@${esc(r.handle)} · ${r.games} Games · ${r.points} pts</div>
              </div>
            </div>
            <div class="gc-acct-ribbon" style="flex-direction:column;align-items:flex-start;gap:4px">
              <b>Friend Request Message</b>
              <span>“${esc(r.message)}”</span>
            </div>
            <div class="gc-btn-row">
              <button type="button" class="gc-btn gold" data-gc="acceptReq" data-arg="${r.id}">Accept</button>
              <button type="button" class="gc-btn gray" data-gc="ignoreReq" data-arg="${r.id}">Ignore</button>
            </div>
          </div>`;
        }
      }

      if (tab === 'Me') {
        const p = data.profile;
        return `<div class="gc-scroll ${navAnim}">
          <div class="gc-me-card">
            <button type="button" class="gc-avatar" data-gc="openAvatar" aria-label="Change photo">
              ${AVATARS[p.avatar % AVATARS.length]}
              <span class="gc-avatar-edit">Edit</span>
            </button>
            <div class="gc-me-info">
              <div class="gc-me-name">${esc(p.nickname)}</div>
              <div class="gc-me-sub">${p.signedIn ? 'Signed In · Game Center' : 'Signed Out'}</div>
              <button type="button" class="gc-status-btn" data-gc="openStatus">
                <span>“${esc(p.status || 'Tap to declare your status…')}”</span>
              </button>
            </div>
          </div>
          <div class="gc-ribbons">
            <button type="button" class="gc-ribbon" data-gc="tab" data-arg="Friends">
              <span class="gc-ribbon-num">${data.friends.length}</span>
              <span class="gc-ribbon-lbl">Friends<small>Compare scores &amp; invite to play</small></span>
              <span class="gc-gold-chev">›</span>
            </button>
            <button type="button" class="gc-ribbon" data-gc="tab" data-arg="Games">
              <span class="gc-ribbon-num">${data.games.length}</span>
              <span class="gc-ribbon-lbl">Games<small>Leaderboards &amp; achievements</small></span>
              <span class="gc-gold-chev">›</span>
            </button>
            <button type="button" class="gc-ribbon" data-gc="tab" data-arg="Games">
              <span class="gc-ribbon-num">${totalPoints()}</span>
              <span class="gc-ribbon-lbl">Points<small>Achievement points earned</small></span>
              <span class="gc-gold-chev">›</span>
            </button>
          </div>
          <button type="button" class="gc-acct-ribbon" data-gc="openAccount">
            <b>Account:</b><span>${esc(p.appleId)} ›</span>
          </button>
        </div>`;
      }

      if (tab === 'Friends') {
        const q = search.trim().toLowerCase();
        const list = data.friends.filter(f => !q || f.name.toLowerCase().includes(q) || f.handle.toLowerCase().includes(q));
        return `<div class="gc-search-wrap"><input type="search" id="gc-search" class="gc-search" placeholder="Search Friends" value="${esc(search)}"></div>
          <div class="gc-scroll ${navAnim}">
            <div class="gc-sec-hdr"><i>»</i> ${list.length} ${list.length === 1 ? 'Friend' : 'Friends'} <i>«</i></div>
            <div class="gc-list" style="padding:0">
              ${list.map(f => `<button type="button" class="gc-pill" data-gc="openFriend" data-arg="${f.id}">
                <span class="gc-avatar" style="width:42px;height:42px;border-width:1.5px">${AVATARS[f.avatar % AVATARS.length]}</span>
                <div class="gc-pill-info">
                  <div class="gc-pill-title">${esc(f.name)}</div>
                  <div class="gc-pill-sub">${f.games} Games · ${f.points} pts · ${esc(f.status)}</div>
                </div>
                <span class="gc-gold-chev">›</span>
              </button>`).join('')}
            </div>
          </div>`;
      }

      if (tab === 'Games') {
        return `<div class="gc-scroll ${navAnim}">
          <div class="gc-sec-hdr"><i>»</i> ${data.games.length} Games <i>«</i></div>
          <div class="gc-list" style="padding:0">
            ${data.games.map(g => {
              const earned = g.achievements.filter(a => a.pct >= 100).length;
              const pts = g.achievements.reduce((s, a) => s + (a.pct >= 100 ? a.pts : 0), 0);
              return `<button type="button" class="gc-pill" data-gc="openGame" data-arg="${g.id}">
                <div class="gc-hero-icon" style="width:46px;height:46px;border-radius:10px;border-width:1.5px">${GAME_ICONS[g.icon]}</div>
                <div class="gc-pill-info">
                  <div class="gc-pill-kicker">Last played ${esc(g.lastPlayed)}</div>
                  <div class="gc-pill-title">${esc(g.title)}</div>
                  <div class="gc-pill-sub">${earned} of ${g.achievements.length} Achievements · ${pts} pts</div>
                </div>
                <span class="gc-gold-chev">›</span>
              </button>`;
            }).join('')}
          </div>
          <div class="gc-btn-row" style="margin-top:12px">
            <button type="button" class="gc-btn" data-gc="openAppStore">Find Game Center Games</button>
          </div>
        </div>`;
      }

      // Requests tab
      return `<div class="gc-scroll ${navAnim}">
        <div class="gc-sec-hdr"><i>»</i> ${data.requests.length} Friend ${data.requests.length === 1 ? 'Request' : 'Requests'} <i>«</i></div>
        <div class="gc-list" style="padding:0">
          ${data.requests.length ? data.requests.map(r => `<button type="button" class="gc-pill" data-gc="openReq" data-arg="${r.id}">
            <span class="gc-avatar" style="width:42px;height:42px;border-width:1.5px">${AVATARS[r.avatar % AVATARS.length]}</span>
            <div class="gc-pill-info">
              <div class="gc-pill-title">${esc(r.name)}</div>
              <div class="gc-pill-sub">${esc(r.message)}</div>
            </div>
            <span class="gc-gold-chev">›</span>
          </button>`).join('')
          : `<div class="gc-acct-ribbon" style="justify-content:center;padding:24px"><span>No Pending Friend Requests</span></div>`}
        </div>
      </div>`;
    }

    function renderMiniGame() {
      if (!miniGame) return '';
      const g = data.games.find(x => x.id === miniGame.gameId);
      return `<div class="gc-mini">
        <div class="gc-nav">
          <div><button type="button" class="gc-wbtn" data-gc="exitMini">Done</button></div>
          <strong>${esc(g?.title || 'Challenge')}</strong>
          <div></div>
        </div>
        <div class="gc-mini-hud">
          <span>Score: ${miniGame.score.toLocaleString()}</span>
          <span>Time: ${miniGame.timeLeft}s</span>
        </div>
        <div class="gc-mini-arena">
          ${miniGame.done
            ? `<div class="gc-mini-over">
                <b style="font-size:20px;color:#fce78c">Round Complete!</b>
                <span>Final Score: ${miniGame.score.toLocaleString()}</span>
                <div class="gc-btn-row" style="width:200px">
                  <button type="button" class="gc-btn gold" data-gc="playGame" data-arg="${miniGame.gameId}">Play Again</button>
                  <button type="button" class="gc-btn gray" data-gc="exitMini">Scores</button>
                </div>
              </div>`
            : `<button type="button" class="gc-target" data-gc="hitTarget" style="left:${miniGame.targetX}px;top:${miniGame.targetY}px">★</button>`}
        </div>
      </div>`;
    }

    function renderModal() {
      if (!modal) return '';
      if (modal === 'status') {
        return `<div class="gc-modal-bg"><div class="gc-modal">
          <b>Declare Your Status</b>
          <p>Share what you’re playing with friends.</p>
          <input type="text" id="gc-status-in" value="${esc(data.profile.status)}" placeholder="Status message">
          <div class="gc-btn-row">
            <button type="button" class="gc-btn gray" data-gc="closeModal">Cancel</button>
            <button type="button" class="gc-btn gold" data-gc="saveStatus">Save</button>
          </div>
        </div></div>`;
      }
      if (modal === 'avatar') {
        return `<div class="gc-modal-bg"><div class="gc-modal">
          <b>Choose Photo</b>
          <div class="gc-avatar-grid">${AVATARS.map((svg, i) =>
            `<button type="button" class="gc-avatar-opt ${data.profile.avatar === i ? 'picked' : ''}" data-gc="setAvatar" data-arg="${i}">${svg}</button>`
          ).join('')}</div>
          <button type="button" class="gc-btn gray" style="width:100%" data-gc="closeModal">Done</button>
        </div></div>`;
      }
      if (modal === 'addFriend') {
        return `<div class="gc-modal-bg"><div class="gc-modal">
          <b>Friend Request</b>
          <p>Enter a Game Center nickname or email address.</p>
          <input type="text" id="gc-friend-in" placeholder="Nickname or email">
          <div class="gc-btn-row">
            <button type="button" class="gc-btn gray" data-gc="closeModal">Cancel</button>
            <button type="button" class="gc-btn gold" data-gc="sendFriend">Send</button>
          </div>
        </div></div>`;
      }
      if (modal === 'account') {
        const p = data.profile;
        return `<div class="gc-modal-bg"><div class="gc-modal">
          <b>Game Center Account</b>
          <p>${esc(p.appleId)}</p>
          <div class="gc-btn-row" style="flex-direction:column;gap:7px">
            <button type="button" class="gc-btn" data-gc="toggleInvites">Game Invites: ${p.gameInvites ? 'ON' : 'OFF'}</button>
            <button type="button" class="gc-btn" data-gc="toggleFindEmail">Find Me By Email: ${p.findByEmail ? 'ON' : 'OFF'}</button>
            <button type="button" class="gc-btn red" data-gc="toggleSignIn">${p.signedIn ? 'Sign Out' : 'Sign In'}</button>
            <button type="button" class="gc-btn gray" data-gc="closeModal">Done</button>
          </div>
        </div></div>`;
      }
      return '';
    }

    function render(focusSearch = false) {
      const view = stack[stack.length - 1];
      let title = tab, left = '', right = '';
      if (view) {
        const backLbl = stack.length > 1 ? 'Info' : tab;
        left = `<button type="button" class="gc-wbtn back" data-gc="back">${esc(backLbl)}</button>`;
        if (view.kind === 'game') {
          title = 'Info';
          right = `<button type="button" class="gc-wbtn" data-gc="playGame" data-arg="${view.id}">Play</button>`;
        } else if (view.kind === 'leaderboard') {
          title = 'Scores';
        } else if (view.kind === 'friend') {
          title = 'Friend';
        } else if (view.kind === 'request') {
          title = 'Request';
        }
      } else if (tab === 'Friends' || tab === 'Requests') {
        right = '<button type="button" class="gc-wbtn plus" data-gc="openAddFriend" aria-label="Add Friend">+</button>';
      }

      root.innerHTML = `<div class="gc-nav"><div>${left}</div><strong>${esc(title)}</strong><div>${right}</div></div>
        <div class="gc-body">
          ${renderBody()}
          ${banner ? `<div class="gc-banner">
            <div class="gc-banner-ico"><img src="${banner.icon}" alt=""></div>
            <div><b>${esc(banner.title)}</b><span>${esc(banner.sub)}</span></div>
          </div>` : ''}
        </div>
        <nav class="gc-tabs">
          ${['Me', 'Friends', 'Games', 'Requests'].map(t => `<button type="button" class="${tab === t ? 'selected' : ''}" data-gc="tab" data-arg="${t}">
            ${TAB_ICONS[t]}<span>${t}</span>
            ${t === 'Requests' && data.requests.length ? `<b class="gc-badge">${data.requests.length}</b>` : ''}
          </button>`).join('')}
        </nav>
        ${renderMiniGame()}
        ${renderModal()}`;
      navAnim = '';
      if (focusSearch) {
        const inp = root.querySelector('#gc-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }

    function startMiniGame(gameId) {
      if (miniGame?.timer) clearInterval(miniGame.timer);
      miniGame = {
        gameId, score: 0, timeLeft: 10,
        targetX: 110, targetY: 120, done: false, timer: null
      };
      miniGame.timer = setInterval(() => {
        if (!miniGame || miniGame.done) return;
        miniGame.timeLeft--;
        if (miniGame.timeLeft <= 0) {
          miniGame.done = true;
          clearInterval(miniGame.timer);
          const game = data.games.find(g => g.id === gameId);
          if (game) {
            game.lastPlayed = 'TODAY';
            const lb = game.leaderboards[0];
            if (lb && miniGame.score > lb.myScore) lb.myScore = miniGame.score;
            const locked = game.achievements.find(a => a.pct < 100);
            if (locked && miniGame.score >= 1500) {
              locked.pct = 100;
              showBanner('Achievement Unlocked!', `${locked.title} (+${locked.pts} pts)`);
            }
            persist();
          }
        }
        render();
      }, 1000);
      render();
    }

    root.addEventListener('input', e => {
      if (e.target.id === 'gc-search') { search = e.target.value; render(true); }
    });

    root.addEventListener('click', e => {
      const btn = e.target.closest('[data-gc]');
      if (!btn) return;
      const act = btn.dataset.gc;
      const arg = btn.dataset.arg;

      switch (act) {
        case 'tab':
          banner = null; tab = arg; stack = []; search = ''; render(); break;
        case 'back':
          banner = null; navAnim = 'ios5-pop'; stack.pop(); render(); break;
        case 'openGame':
          banner = null; navAnim = 'ios5-push'; stack.push({ kind: 'game', id: arg, subTab: 'Leaderboards' }); render(); break;
        case 'gameSub': {
          const v = stack[stack.length - 1];
          if (v?.kind === 'game') { v.subTab = arg; render(); }
          break;
        }
        case 'openLb': {
          const v = stack[stack.length - 1];
          if (v?.kind === 'game') { navAnim = 'ios5-push'; stack.push({ kind: 'leaderboard', id: arg, gameId: v.id, scope: 'All Time' }); render(); }
          break;
        }
        case 'lbScope': {
          const v = stack[stack.length - 1];
          if (v?.kind === 'leaderboard') { v.scope = arg; render(); }
          break;
        }
        case 'openFriend':
          navAnim = 'ios5-push'; stack.push({ kind: 'friend', id: arg }); render(); break;
        case 'openReq':
          navAnim = 'ios5-push'; stack.push({ kind: 'request', id: arg }); render(); break;
        case 'acceptReq': {
          const idx = data.requests.findIndex(r => r.id === arg);
          if (idx >= 0) {
            const [req] = data.requests.splice(idx, 1);
            data.friends.unshift({
              id: 'f-' + Date.now(), name: req.name, handle: req.handle, avatar: req.avatar,
              status: 'Online on Game Center', games: req.games, points: req.points, mutual: ['rope']
            });
            persist(); stack.pop();
            showBanner('Friend Added', `${req.name} is now your friend.`);
          }
          break;
        }
        case 'ignoreReq':
          data.requests = data.requests.filter(r => r.id !== arg);
          persist(); stack.pop(); render(); break;
        case 'unfriend':
          data.friends = data.friends.filter(f => f.id !== arg);
          persist(); stack.pop(); render(); break;
        case 'inviteFriend':
        case 'inviteAll':
          showBanner('Invitation Sent', 'Waiting for friend to accept…'); break;
        case 'openStatus': modal = 'status'; render(); break;
        case 'saveStatus': {
          const val = (root.querySelector('#gc-status-in')?.value || '').trim();
          data.profile.status = val || 'Playing on iPhone 4';
          persist(); modal = null; render(); break;
        }
        case 'openAvatar': modal = 'avatar'; render(); break;
        case 'setAvatar':
          data.profile.avatar = Number(arg); persist(); render(); break;
        case 'openAddFriend': modal = 'addFriend'; render(); break;
        case 'sendFriend': {
          const val = (root.querySelector('#gc-friend-in')?.value || '').trim();
          if (val) {
            data.friends.unshift({
              id: 'f-' + Date.now(), name: val, handle: val.toLowerCase().replace(/[^a-z0-9]/g, '') || 'player',
              avatar: data.friends.length % AVATARS.length, status: 'Friend request accepted', games: 2, points: 140, mutual: ['rope']
            });
            persist();
            modal = null;
            showBanner('Friend Request Sent', `Invited ${val} to Game Center.`);
          } else { modal = null; render(); }
          break;
        }
        case 'openAccount': modal = 'account'; render(); break;
        case 'toggleInvites': data.profile.gameInvites = !data.profile.gameInvites; persist(); render(); break;
        case 'toggleFindEmail': data.profile.findByEmail = !data.profile.findByEmail; persist(); render(); break;
        case 'toggleSignIn': data.profile.signedIn = !data.profile.signedIn; persist(); render(); break;
        case 'closeModal': modal = null; render(); break;
        case 'playGame': startMiniGame(arg); break;
        case 'hitTarget':
          if (miniGame && !miniGame.done) {
            miniGame.score += 550;
            miniGame.targetX = 16 + Math.floor(Math.random() * 210);
            miniGame.targetY = 16 + Math.floor(Math.random() * 250);
            render();
          }
          break;
        case 'exitMini':
          if (miniGame?.timer) clearInterval(miniGame.timer);
          miniGame = null; render(); break;
        case 'openAppStore':
          window.PhoneUI?.launch('appstore'); break;
      }
    });

    render();
    return () => {
      clearTimeout(bannerTimer);
      if (miniGame?.timer) clearInterval(miniGame.timer);
      root.remove();
    };
  }

  window.ClassicGameCenter = { open };
})();
