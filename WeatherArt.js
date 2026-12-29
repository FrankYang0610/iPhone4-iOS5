// Standalone inline artwork for the Weather card, hourly strip and Notification Center.
(() => {
  let serial = 0;

  window.weatherArt = (code, isDay = true) => {
    const weather = Number(code);
    const has = (...codes) => codes.includes(weather);
    const fog = has(45, 48);
    const shower = has(80, 81, 82, 85, 86);
    const drizzle = has(51, 53, 55, 56, 57);
    const rain = drizzle || has(61, 63, 65, 66, 67, 80, 81, 82);
    const snow = has(71, 73, 75, 77, 85, 86);
    const ice = has(48, 56, 57, 66, 67, 77);
    const thunder = has(95, 96, 97, 99);
    const hail = has(96, 99);
    const heavy = has(55, 57, 65, 67, 75, 82, 86, 97, 99);
    const wet = rain || snow || thunder;
    const partlyClear = has(1, 2) || shower;

    // SVG fragment IDs are shared by every forecast on the page, even inside nested SVGs.
    const prefix = 'wx-' + (++serial) + '-';
    const id = key => prefix + key;
    const paint = key => 'url(#' + id(key) + ')';
    const defs = [];
    const art = [];

    function gradient(key, stops, radial = false, position = '') {
      const tag = radial ? 'radialGradient' : 'linearGradient';
      const direction = position || (radial ? '' : 'x1="0" y1="0" x2="0" y2="1"');
      const colors = stops.map(([offset, color, opacity = 1]) =>
        `<stop offset="${offset}%" stop-color="${color}" stop-opacity="${opacity}"/>`).join('');
      defs.push(`<${tag} id="${id(key)}" ${direction}>${colors}</${tag}>`);
      return paint(key);
    }

    function sun() {
      const halo = gradient('corona', [[0, '#fff8b0'], [49, '#ffeb60', .95],
        [62, '#ffc511', .83], [77, '#ffab0d', .28], [100, '#f89000', 0]], true);
      const disk = gradient('disk', [[0, '#fffef9'], [13, '#fff2c8'], [39, '#ffca53'],
        [60, '#ffdc47'], [88, '#fff770'], [100, '#fffde0']]);
      const shine = gradient('glint', [[0, '#fff'], [45, '#fffeeb', .37], [100, '#fff6ce', 0]], true);
      const ray = gradient('ray', [[0, '#ffcf14', 0], [84, '#fff2a2', .96], [100, '#fff']]);
      const rays = Array.from({length: 54}, (_, i) => {
        const height = [49, 41, 46, 43, 48, 40][i % 6];
        return `<path transform="rotate(${(i * 360 / 54).toFixed(1)})" d="M-1.1 -25L0 -${height}L1.1 -25Z"/>`;
      }).join('');
      return `<circle r="50" fill="${halo}"/>
        <g fill="${ray}" opacity=".83">${rays}</g>
        <circle r="30" fill="${disk}" stroke="#fffbb5" stroke-width="1.1"/>
        <ellipse cy="-16" rx="25" ry="13" fill="${shine}"/>
        <path d="M-26 -10Q-15 -36 8 -27Q-13 -30 -26 -10" fill="#fffef6"/>`;
    }

    function moon() {
      const halo = gradient('corona', [[0, '#b1ceff', .64], [63, '#bcd7ff', .29], [100, '#c0d3ff', 0]], true);
      const face = gradient('disk', [[0, '#feffff'], [66, '#f0f1eb'], [94, '#a9b4c1'],
        [100, '#fcfeff']], true, 'fx=".71" fy=".35"');
      const shadow = gradient('umbra', [[0, '#15172a', .89], [83, '#25314a', .77],
        [100, '#5d6e82', .23]], true, 'cx=".09" cy=".35" r=".76"');
      defs.push(`<clipPath id="${id('rim')}"><circle r="32"/></clipPath>
        <filter id="${id('surface')}" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".088" numOctaves="4" seed="5" result="stone"/>
          <feColorMatrix in="stone" type="saturate" values="0"/>
          <feComposite in2="SourceGraphic" operator="in"/>
        </filter>`);
      return `<circle r="47" fill="${halo}"/>
        <circle r="32" fill="${face}"/>
        <g clip-path="${paint('rim')}">
          <path d="M-8 -27Q2 -31 8 -21T18 -19Q28 -7 21 -6Q16 -8 11 -4L3 -10L-12 -13Z
            M16 14Q24 8 26 14L19 20Z" fill="#616e81" opacity=".29"/>
          <circle r="32" filter="${paint('surface')}" opacity=".57"/>
          <circle cx="12" cy="-10" r="4" fill="#556374" opacity=".16"/>
          <circle cx="6" cy="25" r="3" fill="#67778a" opacity=".21"/>
          <circle cx="-13" cy="-6" r="33" fill="${shadow}"/>
        </g>
        <path d="M4 -32A32 32 0 0 1 8 31" fill="none" stroke="#fff" stroke-width="1.1"/>`;
    }

    if (weather === 0 || partlyClear || fog) {
      const sky = isDay ? sun() : moon();
      const offset = shower ? '42 33' : weather === 2 ? '51 43' : '60 49';
      const scale = shower ? .7 : fog ? .8 : weather === 2 ? .89 : 1;
      art.push(`<g transform="translate(${offset}) scale(${scale})">${sky}</g>`);
    }

    function clouds() {
      const dark = thunder || (rain && !drizzle);
      const top = dark ? '#d7dfec' : '#ffffff';
      const mid = dark ? '#8799b4' : '#e7eef6';
      const base = dark ? '#394a68' : wet ? '#8c9cb0' : '#acbfd7';
      const body = gradient('body', [[0, top], [40, mid], [76, base], [100, base, .31]]);
      const volume = gradient('volume', [[0, '#fff'], [28, top], [65, mid], [90, base, .78],
        [100, base, .05]], true, 'fx=".32" fy=".16"');
      const veil = gradient('veil', [[0, top, 0], [21, top, .81], [76, mid, .8], [100, top, 0]],
        false, 'x1="0" y1="0" x2="1" y2="0"');

      // Displace the edges of the entire cloud bank together so the lobes merge into wisps.
      defs.push(`<filter id="${id('vapor')}" x="-15%" y="-25%" width="130%" height="150%"
        color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".085 .16" numOctaves="3" seed="14" result="air"/>
        <feDisplacementMap in="SourceGraphic" in2="air" scale="10" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`);

      const lobes = [[27, 42, 17, 10], [43, 35, 19, 14], [63, 29, 20, 20],
        [81, 36, 15, 13], [94, 44, 14, 10], [53, 44, 17, 11], [74, 46, 15, 9]];
      const billows = lobes.map(([cx, cy, rx, ry]) =>
        `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`).join('');
      const transform = weather === 1 ? 'translate(43 51) scale(.63 .49)'
        : weather === 2 ? 'translate(8 31) scale(.91 .89)' : fog ? 'translate(0 27) scale(1 .5)'
        : wet ? 'translate(1 1)' : 'translate(0 15)';
      return `<g transform="${transform}" filter="${paint('vapor')}">
        <path d="M3 45Q18 25 35 34C40 20 45 19 51 21Q66 2 79 25Q89 24 95 34
          C104 33 108 43 117 46Q107 50 93 49Q78 62 62 52Q46 60 29 51Z" fill="${body}"/>
        <g fill="${volume}">${billows}</g>
        <path d="M2 42Q30 48 41 46T78 45Q92 49 119 46Q99 56 80 52T48 54Q24 58 2 42Z"
          fill="${veil}" opacity=".73"/>
        <path d="M6 53Q28 61 65 54T115 56Q83 55 62 58T6 53Z" fill="${veil}"/>
      </g>`;
    }

    if (weather !== 0) art.push(clouds());

    if (fog || has(1, 2)) {
      const haze = gradient('mist', [[0, '#fff', 0], [22, '#fff', .7],
        [73, '#e8f1fc', .87], [100, '#dee6ff', 0]], false, 'x1="0" y1="0" x2="1" y2="0"');
      const mist = fog
        ? 'M6 57Q26 66 82 58T108 64Q74 70 3 65ZM15 74Q60 69 97 70T113 75Q50 80 15 74ZM8 79L91 79Q73 91 8 84Z'
        : 'M4 53Q24 44 40 49T75 54Q57 60 38 57T4 53ZM14 62Q34 60 51 61T80 67Q23 67 14 62Z';
      art.push(`<path d="${mist}" fill="${haze}" opacity=".8" filter="${paint('vapor')}"/>`);
    }

    if (rain || thunder) {
      const drops = gradient('rain', [[0, '#9addff', .4], [45, '#5fc7ff'], [100, '#d8faff']]);
      const columns = heavy ? 7 : drizzle ? 4 : 5;
      const length = drizzle ? 8 : heavy ? 23 : 17;
      const streaks = [];
      for (let i = 0; i < columns; i++) {
        const x = 28 + i * 70 / (columns - 1);
        if (thunder && x > 42 && x < 80) continue;
        const y = 55 + (i % 3) * 5;
        streaks.push(`<path transform="translate(${x} ${y}) rotate(22)"
          d="M0 0Q-4 ${length} 0 ${length}Q4 ${length} 0 0Z"/>`);
        if (heavy || drizzle) streaks.push(`<ellipse cx="${x - 10}" cy="${y + length + 5}" rx="1.8" ry="2.5"/>`);
      }
      art.push(`<g fill="${drops}" stroke="#78bff0" stroke-width=".65">${streaks.join('')}</g>`);
    }

    if (snow || ice || hail) {
      const flakes = hail || ice ? [[23, 82], [44, 72], [76, 87], [92, 74]]
        : [[24, 68], [46, 81], [68, 66], [90, 79]];
      if (heavy) flakes.push([38, 59], [61, 88], [88, 59]);
      const crystal = gradient('crystal', [[0, '#ffffff'], [65, '#ecfaff'], [100, '#a0c7ef']]);
      const shapes = flakes.map(([x, y]) => (hail || weather === 77)
        ? `<circle cx="${x}" cy="${y}" r="4.1"/>`
        : `<path transform="translate(${x} ${y})" d="M0 -8V8M-7 -4L7 4M-7 4L7 -4M-3 -6L0 -4L3 -6M-3 6L0 4L3 6"
            stroke="${crystal}" stroke-width="2.3" stroke-linecap="round" fill="none"/>`);
      art.push(`<g fill="${crystal}">${shapes.join('')}</g>`);
    }

    if (thunder) {
      const bolt = gradient('bolt', [[0, '#fff'], [36, '#fff991'], [74, '#ffd427'], [100, '#ffac09']]);
      art.push(`<path d="M57 47L78 44L62 63L75 61L43 95L54 70L42 72Z"
        fill="${bolt}" stroke="#fffad7" stroke-width="1.7" stroke-linejoin="round"/>`);
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" class="wx-symbol"
      aria-hidden="true" focusable="false"><defs>${defs.join('')}</defs>${art.join('')}</svg>`;
  };
})();
