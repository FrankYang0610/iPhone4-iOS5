// The flip animation and forecast are owned by Weather. Edits are kept here
// until the user chooses a city or taps Done.
(() => {
  'use strict';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(action, label, text) {
    const node = element('button', 'wx-' + action, text);
    node.type = 'button';
    node.dataset.wx = action;
    node.setAttribute('aria-label', label);
    return node;
  }

  const samePlace = (a, b) => a.id === b.id ||
    (Math.abs(a.latitude - b.latitude) < .001 && Math.abs(a.longitude - b.longitude) < .001) ||
    (a.name.toLowerCase() === b.name.toLowerCase() &&
      Math.abs(a.latitude - b.latitude) < .1 && Math.abs(a.longitude - b.longitude) < .1);
  const region = city => [...new Set([city.admin1, city.country].filter(v => v && v !== city.name))].join(', ');

  window.openWeatherCities = (root, model) => {
    const cities = model.cities.map(city => ({...city}));
    let local = !!model.local, metric = !!model.metric, selected = null;
    let locating = false, disposed = false, searchVersion = 0, timer;
    let drag = null, scrollTimer, deleting = -1;

    const view = element('div', 'wx-settings');
    view.innerHTML = `
      <div class="wx-toolbar">
        <button type="button" data-wx="add" aria-label="Add City"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M8 2H12V8H18V12H12V18H8V12H2V8H8Z"/></svg></button>
        <strong>Weather</strong>
        <button type="button" data-wx="done">Done</button>
      </div>
      <div class="wx-local-row">
        <strong>Local Weather</strong>
        <button type="button" data-wx="local" role="switch" aria-label="Local Weather" aria-describedby="wx-disclosure"><span></span></button>
      </div>
      <div class="wx-disclosure" id="wx-disclosure">Local Weather shares an approximate location with Apple for place names and Open-Meteo for forecasts.</div>
      <div class="wx-city-list"></div>
      <div class="wx-units" role="group" aria-label="Temperature">
        <button type="button" data-wx="fahrenheit" aria-label="Fahrenheit">°F</button>
        <button type="button" data-wx="celsius" aria-label="Celsius">°C</button>
      </div>
      <div class="wx-notice" role="status" hidden></div>
      <div class="wx-lookup" hidden>
        <div class="wx-toolbar">
          <label for="wx-query">Enter city, state, or ZIP code</label>
          <div class="wx-input">
            <button type="button" data-wx="submit" aria-label="Search"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="6.3" cy="6.3" r="4.8" stroke="currentColor" stroke-width="2" fill="none"/>
              <path d="M10 10L14 14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>
            <input id="wx-query" type="search" data-wx="search" spellcheck="false" autocomplete="off" maxlength="100" enterkeyhint="search">
            <button type="button" data-wx="clear" aria-label="Clear" hidden></button>
          </div>
          <button type="button" data-wx="cancel">Cancel</button>
        </div>
        <div class="wx-results" aria-live="polite"></div>
        <div class="wx-search-credit">City data from GeoNames via Open-Meteo</div>
      </div>`;
    root.replaceChildren(view);
    const $ = selector => view.querySelector(selector);
    const action = key => $('[data-wx="' + key + '"]');
    const list = $('.wx-city-list'), lookup = $('.wx-lookup'), query = action('search');
    const results = $('.wx-results'), notice = $('.wx-notice'), localSwitch = action('local');
    const canDelete = () => local || cities.length > 1;

    function message(text = '') {
      notice.textContent = text;
      notice.hidden = !text;
    }
    function update() {
      action('fahrenheit').setAttribute('aria-pressed', !metric);
      action('celsius').setAttribute('aria-pressed', metric);
      localSwitch.setAttribute('aria-checked', local);
      localSwitch.setAttribute('aria-busy', locating);
      localSwitch.firstElementChild.textContent = locating ? '…' : local ? 'ON' : 'OFF';
      localSwitch.disabled = locating;
      action('add').disabled = cities.length >= 10 || locating;
      action('done').disabled = locating;
      list.querySelectorAll('.wx-minus').forEach(btn => { btn.disabled = !canDelete() || locating; });
    }
    function done() {
      if (disposed || locating) return;
      model.done({cities, metric, local, selected});
    }
    function confirmDelete(index) {
      list.querySelector('.wx-delete')?.remove();
      list.querySelector('.wx-confirm')?.classList.remove('wx-confirm');
      deleting = index;
      if (index < 0) return;
      const row = list.children[index];
      row.classList.add('wx-confirm');
      row.append(button('delete','Delete ' + cities[index].name, 'Delete'));
    }
    function render() {
      deleting = -1;
      const scroll = list.scrollTop;
      list.replaceChildren();
      for (const [index, city] of cities.entries()) {
        const row = element('div', 'wx-row');
        row.dataset.index = index;
        const remove = button('minus', 'Remove ' + city.name);
        const detail = cities.some(other => other !== city && other.name === city.name);
        const label = button('city', city.name, city.name);
        label.title = [city.name, region(city)].filter(Boolean).join(', ');
        if (detail) label.append(element('small', null, region(city)));
        const handle = button('handle', 'Reorder ' + city.name);
        handle.title = 'Drag or use the up and down arrow keys';
        handle.disabled = cities.length < 2;
        row.append(remove, label, handle);
        list.append(row);
      }
      list.scrollTop = scroll;
      update();
    }

    async function toggleLocal(event) {
      if (!event.isTrusted || locating) return;
      if (local) {
        if (!cities.length) return message('Add a city before turning off Local Weather.');
        local = false;
        if (selected === 'local') selected = null;
      } else {
        locating = true;
        update();
        message('Finding your location…');
        try {
          await model.locate();
          if (disposed) return;
          local = true;
          selected = 'local';
        } catch (error) {
          if (!disposed) message(error.message || 'Your location could not be determined.');
          return;
        } finally {
          locating = false;
          if (!disposed) update();
        }
      }
      message();
      update();
    }

    function hideSearch() {
      clearTimeout(timer);
      searchVersion++;
      query.blur();
      lookup.hidden = true;
      results.replaceChildren();
    }
    function choose(city) {
      let saved = cities.find(item => samePlace(item, city));
      if (!saved) {
        if (cities.length >= 10) return;
        saved = {...city};
        cities.push(saved);
      }
      selected = saved.id;
      hideSearch();
      render();
      const row = list.children[cities.indexOf(saved)];
      row.scrollIntoView({block:'nearest'});
      row.animate([{backgroundColor:'#155db9'},{backgroundColor:'transparent'}], 600);
    }
    function search(immediate) {
      clearTimeout(timer);
      const version = ++searchVersion;
      const value = query.value.trim();
      action('clear').hidden = !query.value;
      results.replaceChildren();
      if (!value || lookup.hidden) return;
      timer = setTimeout(async () => {
        results.append(element('p', 'wx-wait', 'Searching…'));
        try {
          const matches = await model.search(value);
          if (disposed || version !== searchVersion) return;
          results.replaceChildren();
          const offered = [];
          for (const city of matches) {
            if (!city.name || offered.some(item => samePlace(item, city))) continue;
            offered.push(city);
            const label = [city.name, region(city)].filter(Boolean).join(', ');
            const row = button('result', label, city.name);
            row.append(element('small', null, region(city)));
            if (cities.some(item => samePlace(item, city))) row.classList.add('wx-saved');
            row.onclick = () => choose(city);
            results.append(row);
          }
          if (!offered.length) results.append(element('p', null, 'No Results Found'));
        } catch (error) {
          if (disposed || version !== searchVersion) return;
          results.replaceChildren(element('p', null, error.message || 'Search is unavailable. Please try again.'));
        }
      }, immediate ? 0 : 370);
    }

    // The dragged row retains pointer capture. Its siblings slide around the
    // gap until release, so a cancelled gesture never changes the city order.
    function move(from, to) {
      if (from === to) return;
      cities.splice(to, 0, cities.splice(from, 1)[0]);
      render();
    }
    function position() {
      const {from, y, grab, height, row} = drag;
      const rect = list.getBoundingClientRect();
      const scale = rect.height / list.offsetHeight;
      const offset = (y - rect.top) / scale - list.clientTop;
      const top = Math.max(0, Math.min(offset + list.scrollTop - grab, (cities.length - 1) * height));
      drag.to = Math.round(top / height);
      row.style.transform = 'translateY(' + (top - from * height) + 'px)';
      [...list.children].forEach((other, i) => {
        if (other === row) return;
        const shift = i > from && i <= drag.to ? -height : i < from && i >= drag.to ? height : 0;
        other.style.transform = 'translateY(' + shift + 'px)';
      });
      return offset < 28 ? -1 : offset > list.clientHeight - 28 ? 1 : 0;
    }
    function scrollDrag() {
      if (!drag) return;
      const now = performance.now();
      const step = position() * Math.min(500, now - drag.time) * .38;
      drag.time = now;
      if (step) {
        list.scrollTop += step;
        position();
      }
    }
    list.onpointerdown = event => {
      const handle = event.target.closest('.wx-handle');
      if (event.button !== 0 || !handle || handle.disabled || drag || locating) return;
      event.preventDefault();
      confirmDelete(-1);
      const row = handle.parentElement;
      const rect = row.getBoundingClientRect(), height = row.offsetHeight;
      drag = {row, from:+row.dataset.index, to:+row.dataset.index, y:event.clientY, time:performance.now(),
        grab:(event.clientY - rect.top) * height / rect.height, height, id:event.pointerId};
      if (event.isTrusted) handle.setPointerCapture(event.pointerId);
      row.classList.add('wx-drag');
      scrollTimer = setInterval(scrollDrag, 16);
    };
    list.onpointermove = event => {
      if (drag?.id !== event.pointerId) return;
      drag.y = event.clientY;
      position();
    };
    list.onpointercancel = list.onpointerup = event => {
      if (drag?.id !== event.pointerId) return;
      clearInterval(scrollTimer);
      position();
      const {from, to} = drag;
      drag = null;
      if (event.type === 'pointerup' && from !== to) move(from, to);
      else render();
    };
    view.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === 'Escape' && (!lookup.hidden || deleting >= 0)) {
        event.stopPropagation();
        event.preventDefault();
        if (!lookup.hidden) hideSearch();
        else confirmDelete(-1);
      }
      if (event.target === query && event.key === 'Enter') {
        event.preventDefault();
        search(true);
      }
      if (event.target.matches('.wx-handle') && ['ArrowUp','ArrowDown'].includes(event.key)) {
        event.preventDefault();
        const i = +event.target.parentElement.dataset.index;
        const next = i + (event.key === 'ArrowUp' ? -1 : 1);
        if (cities[next]) {
          move(i, next);
          list.children[next].querySelector('.wx-handle').focus();
        }
      }
    };
    query.oninput = event => { if (!event.isComposing) search(false); };
    query.oncompositionend = () => search(false);
    view.onclick = event => {
      if (disposed || drag) return;
      const key = event.target.closest('[data-wx]')?.dataset.wx;
      const index = Number(event.target.closest('.wx-row')?.dataset.index);
      if (key !== 'minus' && key !== 'delete') confirmDelete(-1);
      if (key !== 'local') message();
      switch (key) {
        case 'done': done(); break;
        case 'city': selected = cities[index].id; done(); break;
        case 'local': toggleLocal(event); break;
        case 'fahrenheit': case 'celsius': metric = key === 'celsius'; update(); break;
        case 'minus': if (canDelete()) confirmDelete(deleting === index ? -1 : index); break;
        case 'delete':
          if (index !== deleting || !canDelete()) return;
          if (selected === cities[index].id) selected = cities.length === 1 ? 'local' : null;
          cities.splice(index, 1);
          render();
          break;
        case 'add':
          lookup.hidden = false;
          query.value = '';
          action('clear').hidden = true;
          query.focus();
          break;
        case 'submit': search(true); break;
        case 'clear': query.value = ''; search(false); query.focus(); break;
        case 'cancel': hideSearch(); break;
      }
    };
    render();
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(scrollTimer);
      view.remove();
    };
  };
})();
