// iOS 5.1 Compass: 1:1 recreation matching Apple's iPhone User Guide (p. 131)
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
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  const LOC_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M1 12 22 2 12 23l-1-10z"/></svg>';

  function dialSvg() {
    return `<svg viewBox="-140 -140 280 280" aria-hidden="true">
      ${repeat(180, i => `<path transform="rotate(${i * 2})" d="M0 -134v${i % 15 === 0 ? 15 : i % 5 === 0 ? 10 : 5}" stroke="#4e3216" stroke-width="${i % 5 ? 0.9 : 1.7}"/>`)}
      ${repeat(12, i => `<text transform="rotate(${30 * i})" y="-104" text-anchor="middle" font-size="13" font-weight="700" font-family="Georgia,serif" fill="#52351b">${i * 30}</text>`)}
      <circle r="97" fill="none" stroke="#785830" stroke-width="1"/>
      ${repeat(8, i => `<g transform="rotate(${i * 45})">
        <text y="-73" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" fill="${i ? '#3d2007' : '#bc1710'}" font-size="${i % 2 ? 14 : 24}">${CARDINALS[i]}</text>
      </g>`)}
      ${repeat(8, i => {
        const len = i % 2 ? 48 : 70;
        return `<g transform="rotate(${45 * i})">
          <path d="M0 -${len}L11 -11 0 0z" fill="${i ? '#3f2912' : '#af2310'}"/>
          <path d="M0 -${len}L-11 -11 0 0z" fill="${i ? '#b89f6e' : '#ea7555'}"/>
        </g>`;
      })}
    </svg>`;
  }

  function open(container) {
    const root = document.createElement('div');
    root.className = 'cp-app';
    container.replaceChildren(root);

    let trueNorth = read('compassTrueNorth', true);
    let targetHeading = 315;
    let displayHeading = 315;
    let velocity = 0;
    let backOpen = false;
    let dragging = false;
    let rafId = 0;
    const coords = '37°19′55″ N   122°1′46″ W';
    const place = 'Cupertino, California';

    root.innerHTML = `<div class="ios5-flip-stage"><div class="ios5-flip-card">
      <div class="ios5-flip-face front"><div class="cp-front">
        <div class="cp-brass">
          <div class="cp-glass-wrap">
            <div class="cp-dial" role="slider" tabindex="0" aria-label="Compass heading" aria-valuemin="0" aria-valuemax="359">${dialSvg()}</div>
            <div class="cp-pin"></div>
          </div>
        </div>
        <div class="cp-heading"></div>
        <div class="cp-coords">${coords}</div>
        <div class="cp-place"></div>
        <button type="button" class="cp-loc" data-cp="maps" aria-label="Open in Maps">${LOC_SVG}</button>
        <button type="button" class="cp-info" data-cp="flip" aria-label="Compass settings">i</button>
      </div></div>
      <div class="ios5-flip-face back"></div>
    </div></div>`;

    const flipCard = root.querySelector('.ios5-flip-card');
    const backFace = root.querySelector('.ios5-flip-face.back');
    const dial = root.querySelector('.cp-dial');
    const headingEl = root.querySelector('.cp-heading');
    const placeEl = root.querySelector('.cp-place');

    function renderBack() {
      backFace.innerHTML = `<div class="cp-back">
        <div class="cp-nav">
          <div></div><strong>Compass</strong>
          <div><button type="button" class="cp-done" data-cp="flip">Done</button></div>
        </div>
        <div class="cp-back-body">
          <h4>North Reference</h4>
          <div class="cp-bgroup">
            <button type="button" class="cp-brow" data-cp="north" data-arg="true">True North${trueNorth ? '<i class="cp-check"></i>' : ''}</button>
            <button type="button" class="cp-brow" data-cp="north" data-arg="false">Magnetic North${!trueNorth ? '<i class="cp-check"></i>' : ''}</button>
          </div>
          <p class="cp-back-note">Drag the brass compass dial or use the arrow keys to rotate your heading.</p>
        </div>
      </div>`;
      placeEl.textContent = `${place} · ${trueNorth ? 'True North' : 'Magnetic North'}`;
    }

    function paintDial(deg) {
      const h = ((Math.round(deg) % 360) + 360) % 360;
      dial.style.transform = `rotate(${-deg.toFixed(2)}deg)`;
      dial.setAttribute('aria-valuenow', h);
      headingEl.textContent = `${h}° ${CARDINALS[Math.round(h / 45) % 8]}`;
    }

    function startSpring() {
      if (rafId) return;
      const step = () => {
        const goal = targetHeading + (trueNorth ? 0 : 14);
        const diff = goal - displayHeading;
        if (dragging) {
          displayHeading = goal;
          velocity = 0;
          paintDial(displayHeading);
          rafId = 0;
          return;
        }
        velocity = (velocity + diff * 0.14) * 0.78;
        displayHeading += velocity;
        paintDial(displayHeading);
        if (Math.abs(diff) < 0.06 && Math.abs(velocity) < 0.06) {
          displayHeading = goal;
          velocity = 0;
          paintDial(displayHeading);
          rafId = 0;
          return;
        }
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    }

    let dragOffset = null, lastAngle = 0, lastT = 0;
    const pointerAngle = e => {
      const box = dial.getBoundingClientRect();
      return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180 / Math.PI;
    };
    dial.onpointerdown = e => {
      dragging = true;
      lastAngle = pointerAngle(e);
      lastT = performance.now();
      dragOffset = targetHeading + lastAngle;
      dial.setPointerCapture(e.pointerId);
    };
    dial.onpointermove = e => {
      if (dragOffset === null) return;
      const ang = pointerAngle(e), now = performance.now();
      const dt = Math.max(8, now - lastT);
      let dAng = ang - lastAngle;
      if (dAng > 180) dAng -= 360;
      if (dAng < -180) dAng += 360;
      velocity = (-dAng / dt) * 12;
      lastAngle = ang; lastT = now;
      targetHeading = dragOffset - ang;
      displayHeading = targetHeading + (trueNorth ? 0 : 14);
      paintDial(displayHeading);
    };
    dial.onpointerup = dial.onpointercancel = () => {
      if (dragOffset === null) return;
      dragOffset = null; dragging = false;
      targetHeading += velocity * 4.5;
      startSpring();
    };
    dial.onwheel = e => { e.preventDefault(); targetHeading += e.deltaY / 2.8; startSpring(); };
    dial.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        targetHeading += e.key === 'ArrowLeft' ? -10 : 10;
        startSpring();
      }
    };

    root.addEventListener('click', e => {
      const target = e.target.closest('[data-cp]');
      if (!target) return;
      const act = target.dataset.cp;
      const arg = target.dataset.arg;
      if (act === 'flip') {
        backOpen = !backOpen;
        renderBack();
        flipCard.classList.toggle('flipped', backOpen);
      } else if (act === 'north') {
        trueNorth = arg === 'true';
        save('compassTrueNorth', trueNorth);
        renderBack();
        startSpring();
      } else if (act === 'maps') {
        window.PhoneUI?.launch('maps');
      }
    });

    document.getElementById('device')?.classList.add('darkBar');
    displayHeading = targetHeading + (trueNorth ? 0 : 14);
    paintDial(displayHeading);
    renderBack();

    return () => {
      cancelAnimationFrame(rafId);
      document.getElementById('device')?.classList.remove('darkBar');
      root.remove();
    };
  }

  window.ClassicCompass = { open };
})();
