(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 900px)');

  /* Menu : toujours ouvert sur grand écran, repliable sur mobile */
  const menu = $('.menu');
  const syncMenu = () => { menu.open = wide.matches; };
  wide.addEventListener('change', syncMenu);
  syncMenu();
  const closeMenu = () => { if (!wide.matches) menu.open = false; };
  menu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('click', e => { if (!menu.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open && !wide.matches) { closeMenu(); $('summary', menu).focus(); }
  });

  /* Circuit en cours de lecture, souligné dans le menu */
  const seen = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    const link = $(`nav a[href="#${target.id}"]`);
    if (isIntersecting) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }), { rootMargin: '-50% 0px -50% 0px' });
  $$('.circuit').forEach(s => seen.observe(s));

  /* Carte générale : le souhait survolé isole son tracé */
  const island = $('.island');
  const pick = id => {
    island.classList.toggle('pick', !!id);
    $$('.route', island).forEach(r => r.classList.toggle('sel', r.dataset.route === id));
  };
  $$('.wishes a').forEach(a => {
    ['pointerenter', 'focus'].forEach(ev => a.addEventListener(ev, () => pick(a.dataset.for)));
    ['pointerleave', 'blur'].forEach(ev => a.addEventListener(ev, () => pick()));
  });

  /*
   * La route : un tracé qui passe derrière chaque borne et se colore au défilement.
   * data-v sur <ol class="road"> donne le véhicule qui mène à chaque étape :
   * c = voiture, b = bateau, p = avion, w = à pied.
   */
  const STEP = 6;
  const roads = $$('.road').map(ol => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path class="road-case"/><path class="road-todo"/><path class="road-done"/>';
    const veh = $('#vehicles .veh').cloneNode(true);
    svg.append(veh);
    ol.prepend(svg);

    const stops = $$('.stop', ol);
    const paths = $$('path[class^=road]', svg);
    const done = $('.road-done', svg);
    const kinds = $$('[data-v]', veh);
    let ys = [], marks = [], total = 0;

    const draw = () => {
      if (!total) return;
      if (calm.matches) {
        ol.classList.remove('live');
        veh.setAttribute('hidden', '');
        done.style.strokeDashoffset = 0;
        return;
      }
      ol.classList.add('live');
      veh.removeAttribute('hidden');
      const goal = innerHeight * .58 - ol.getBoundingClientRect().top;
      let lo = 0, hi = ys.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (ys[mid] < goal) lo = mid + 1; else hi = mid; }
      const len = Math.min(lo * STEP, total);
      const a = done.getPointAtLength(Math.max(0, len - 3));
      const b = done.getPointAtLength(Math.min(total, len + 3));
      const deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90;
      const scale = wide.matches ? 1.25 : 1;
      veh.setAttribute('transform', `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${deg}) scale(${scale})`);
      done.style.strokeDashoffset = total - len;
      let next = 0;
      stops.forEach((s, i) => {
        const on = len >= marks[i] - STEP;
        s.classList.toggle('on', on);
        if (on) next = i + 1;
      });
      const kind = ol.dataset.v[Math.min(next, stops.length - 1)];
      kinds.forEach(k => { k.style.display = k.dataset.v === kind ? '' : 'none'; });
    };

    const layout = () => {
      const box = ol.getBoundingClientRect();
      const pts = stops.map(s => {
        const r = $('.borne', s).getBoundingClientRect();
        return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
      });
      const lane = parseFloat(getComputedStyle(stops[0]).getPropertyValue('--lane')) || 0;
      let [x, y] = [wide.matches ? box.width / 2 : pts[0][0], 0];
      let d = `M${x} ${y}`;
      const swing = wide.matches ? 0 : Math.min(12, lane || 12);
      pts.forEach(([px, py], i) => {
        const k = (py - y) * .42, s = i % 2 ? swing : -swing;
        d += `C${x + s} ${y + k} ${px + s} ${py - k} ${px} ${py}`;
        [x, y] = [px, py];
      });
      paths.forEach(p => p.setAttribute('d', d));
      total = done.getTotalLength();
      done.style.strokeDasharray = total;
      ys = [];
      for (let l = 0; l <= total + STEP; l += STEP) ys.push(done.getPointAtLength(Math.min(l, total)).y);
      marks = pts.map(p => Math.max(0, ys.findIndex(v => v >= p[1] - 1)) * STEP);
      draw();
    };
    return { ol, draw, layout };
  });

  const active = new Set();
  const near = new IntersectionObserver(entries => entries.forEach(e => {
    const road = roads.find(r => r.ol === e.target);
    active[e.isIntersecting ? 'add' : 'delete'](road);
    road.draw();
  }), { rootMargin: '200px 0px' });
  const resized = new ResizeObserver(entries => entries.forEach(e => roads.find(r => r.ol === e.target).layout()));
  roads.forEach(r => { resized.observe(r.ol); near.observe(r.ol); });
  let ticking = 0;
  addEventListener('scroll', () => {
    ticking ||= requestAnimationFrame(() => { ticking = 0; active.forEach(r => r.draw()); });
  }, { passive: true });
  calm.addEventListener('change', () => roads.forEach(r => r.draw()));

  /* Demande de voyage : prépare un email, rien n'est envoyé depuis le site */
  const form = $('#trip');
  $$('[data-circuit]').forEach(a => a.addEventListener('click', () => { form.elements.Circuit.value = a.dataset.circuit; }));
  const arrival = form.elements.Arrival;
  arrival.min = new Date().toISOString().slice(0, 10);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = n => form.elements[n].value.trim();
    const circuit = form.elements.Circuit;
    const lines = [
      'Hello Go Travel,', '',
      `Circuit: ${circuit.options[circuit.selectedIndex].text}`,
      `Arrival date: ${v('Arrival') || 'Not decided yet'}`,
      `Travellers: ${v('Travellers')}`,
      ...(v('Message') ? ['', v('Message')] : []),
      '', v('Name'),
    ];
    const subject = circuit.selectedIndex ? `Trip request: ${circuit.value} circuit` : 'Trip request';
    location.href = `mailto:go.travel@blueline.mg?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\r\n'))}`;
    $('.form-note', form).textContent = 'Your email app should open with the message ready to send. If nothing opens, write to go.travel@blueline.mg or call +261 20 22 456 55.';
  });
})();
