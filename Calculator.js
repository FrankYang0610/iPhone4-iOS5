// iOS 5.1 Calculator: 1:1 recreation matching Apple's iPhone User Guide (p. 130)
(() => {
  'use strict';

  function open(container) {
    const root = document.createElement('div');
    root.className = 'cc-app';
    container.replaceChildren(root);

    const ops = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
    let value = '0', memory = 0, total = 0, op = '', fresh = true, lastOp = '', operand = 0;
    let menuOpen = false, clipboard = '';

    const keys = [
      ['mc', 'mc', 'mem'], ['m+', 'm+', 'mem'], ['m−', 'm−', 'mem'], ['mr', 'mr', 'mem'],
      ['C', 'AC', 'op clear'], ['±', '+⁄−', 'op sign'], ['÷', '÷', 'op'], ['×', '×', 'op'],
      ['7', '7', 'num'], ['8', '8', 'num'], ['9', '9', 'num'], ['−', '−', 'op'],
      ['4', '4', 'num'], ['5', '5', 'num'], ['6', '6', 'num'], ['+', '+', 'op'],
      ['1', '1', 'num'], ['2', '2', 'num'], ['3', '3', 'num'], ['=', '=', 'eq'],
      ['0', '0', 'num zero'], ['.', '.', 'num']
    ];

    root.innerHTML = `<div class="cc-lcd" role="region" aria-label="Calculator display">
        <output>0</output>
        <div class="cc-menu" hidden>
          <button type="button" data-cc-menu="copy">Copy</button>
          <button type="button" data-cc-menu="paste" hidden>Paste</button>
        </div>
      </div>
      <div class="cc-pad">${keys.map(([arg, label, cls]) =>
        `<button type="button" class="cc-key ${cls}" data-arg="${arg}">${label}</button>`
      ).join('')}</div>`;

    const lcd = root.querySelector('.cc-lcd');
    const out = root.querySelector('output');
    const menu = root.querySelector('.cc-menu');
    const pasteBtn = root.querySelector('[data-cc-menu=paste]');
    const clearBtn = root.querySelector('[data-arg="C"]');
    const mrBtn = root.querySelector('[data-arg="mr"]');

    function formatResult(n) {
      if (!Number.isFinite(n)) return 'Error';
      if (Object.is(n, -0)) n = 0;
      const abs = Math.abs(n);
      if (abs !== 0 && (abs >= 1e9 || abs < 1e-8)) {
        return n.toExponential(5).replace(/\.?0+e/, 'e').replace('e+', 'e');
      }
      return String(Number(n.toPrecision(9)));
    }

    function displayString(raw) {
      if (raw === 'Error' || raw.includes('e')) return raw;
      const neg = raw.startsWith('-');
      const body = neg ? raw.slice(1) : raw;
      const [intPart, decPart] = body.split('.');
      const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return (neg ? '−' : '') + grouped + (decPart !== undefined ? '.' + decPart : '');
    }

    function updateDisplay() {
      const shown = displayString(value);
      out.textContent = shown;
      const len = shown.length;
      const size = len <= 7 ? 62 : Math.max(26, Math.floor(430 / len));
      out.style.fontSize = size + 'px';
      clearBtn.textContent = (value !== '0' || !fresh) ? 'C' : 'AC';
      mrBtn.classList.toggle('ring', memory !== 0);
      root.querySelectorAll('.cc-key.op').forEach(b => {
        b.classList.toggle('ring', fresh && b.dataset.arg === op);
      });
    }

    function blinkLcd() {
      out.classList.remove('ios5-lcd-blink');
      void out.offsetWidth;
      out.classList.add('ios5-lcd-blink');
    }
    function press(k) {
      menuOpen = false;
      menu.hidden = true;
      if (k === 'C') {
        blinkLcd();
        if (value !== '0' || !fresh) {
          value = '0';
          fresh = true;
        } else {
          total = 0; op = ''; lastOp = ''; operand = 0; value = '0'; fresh = true;
        }
        return updateDisplay();
      }
      if (value === 'Error') {
        value = '0'; total = 0; op = ''; lastOp = ''; fresh = true;
      }
      if (/^[0-9.]$/.test(k)) {
        if (fresh) { value = '0'; fresh = false; }
        if (k === '.') {
          if (!value.includes('.')) value += '.';
        } else if (value.replace(/\D/g, '').length < 9) {
          value = value === '0' ? k : value === '-0' ? '-' + k : value + k;
        }
        lastOp = '';
      } else if (k === 'back' && !fresh) {
        value = value.slice(0, -1);
        if (!value || value === '-' || value === '-0') value = '0';
      } else if (k === '±') {
        if (value === '0') value = '-0';
        else if (value === '-0') value = '0';
        else value = value.startsWith('-') ? value.slice(1) : '-' + value;
      } else if (k === 'mc') {
        memory = 0;
      } else if (k === 'm+' || k === 'm−') {
        memory += Number(value) * (k === 'm+' ? 1 : -1);
        fresh = true;
      } else if (k === 'mr') {
        value = formatResult(memory);
        fresh = false;
      } else if (k in ops) {
        blinkLcd();
        if (op && !fresh) value = formatResult(ops[op](total, Number(value)));
        total = Number(value);
        op = k;
        fresh = true;
      } else if (k === '=' && (op || lastOp)) {
        blinkLcd();
        if (op) { operand = Number(value); lastOp = op; op = ''; }
        else total = Number(value);
        value = formatResult(ops[lastOp](total, operand));
        fresh = true;
      }
      updateDisplay();
    }

    // Swipe across LCD to delete last digit; double-click/tap LCD for Copy/Paste menu.
    let swipe = null;
    lcd.addEventListener('pointerdown', e => {
      if (e.target.closest('.cc-menu')) return;
      swipe = { x: e.clientX, moved: false };
    });
    lcd.addEventListener('pointermove', e => {
      if (!swipe || swipe.moved) return;
      if (Math.abs(e.clientX - swipe.x) > 26) {
        swipe.moved = true;
        press('back');
      }
    });
    lcd.addEventListener('pointerup', () => { swipe = null; });
    lcd.addEventListener('dblclick', e => {
      if (e.target.closest('.cc-menu')) return;
      menuOpen = !menuOpen;
      pasteBtn.hidden = !clipboard;
      menu.hidden = !menuOpen;
    });

    root.addEventListener('click', e => {
      const m = e.target.closest('[data-cc-menu]');
      if (m) {
        if (m.dataset.ccMenu === 'copy') {
          clipboard = value;
          navigator.clipboard?.writeText?.(value).catch?.(() => {});
        } else if (m.dataset.ccMenu === 'paste' && clipboard) {
          const parsed = Number(clipboard);
          if (Number.isFinite(parsed)) { value = formatResult(parsed); fresh = false; updateDisplay(); }
        }
        menuOpen = false;
        menu.hidden = true;
        return;
      }
      const btn = e.target.closest('[data-arg]');
      if (btn) press(btn.dataset.arg);
    });

    const onKey = e => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing || !root.isConnected) return;
      if (root.closest('.locked, .lifted') || document.getElementById('shade')?.getBoundingClientRect().bottom > 20) return;
      const map = { '/': '÷', '*': '×', '-': '−', Enter: '=', Backspace: 'back', Delete: 'C', c: 'C', C: 'C' };
      const k = map[e.key] || e.key;
      if (k === 'back' || keys.some(([arg]) => arg === k)) {
        e.preventDefault();
        press(k);
      }
    };
    document.addEventListener('keydown', onKey);
    updateDisplay();

    return () => {
      document.removeEventListener('keydown', onKey);
      root.remove();
    };
  }

  window.ClassicCalculator = { open };
})();
