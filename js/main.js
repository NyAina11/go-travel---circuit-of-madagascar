(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const root = document.documentElement;
  const wide = matchMedia('(min-width: 900px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const anim = () => root.classList.contains('anim');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  const part = (v, a, b) => clamp((v - a) / (b - a));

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

  /* ---------- Cartes : le tracé se dessine, un véhicule en tête ---------- */
  const makeVehicle = () => $('#vehicles .veh').cloneNode(true);
  const setVehicle = (veh, kind) => {
    if (veh.dataset.now === kind) return;
    veh.dataset.now = kind;
    $$('[data-v]', veh).forEach(g => { g.style.display = g.dataset.v === kind ? '' : 'none'; });
  };
  const headed = (path, l, total) => {
    const a = path.getPointAtLength(Math.max(0, l - 1)), b = path.getPointAtLength(Math.min(total, l + 1));
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90];
  };

  const drawRoute = (svg, group, ms, withVehicle) => {
    const lines = $$('path', group).filter(p => /^m-/.test(p.getAttribute('class')));
    const legs = lines.map(p => {
      const kind = p.getAttribute('class')[2];
      const under = p.previousElementSibling?.classList.contains('case') ? p.previousElementSibling : null;
      return { p, kind, len: p.getTotalLength(), all: under ? [under, p] : [p] };
    });
    const sum = legs.reduce((a, l) => a + l.len, 0);
    const px = svg.getScreenCTM().a;
    legs.forEach(l => l.all.forEach(e => { e.style.opacity = 0; }));
    let veh;
    if (withVehicle) { veh = makeVehicle(); veh.removeAttribute('hidden'); group.append(veh); }
    const start = performance.now();
    const tick = now => {
      let left = ease(clamp((now - start) / ms)) * sum;
      const end = now - start >= ms;
      for (const l of legs) {
        const l0 = clamp(left, 0, l.len);
        const dashed = l.kind === 'b' || l.kind === 'w';
        if (left > 0) l.all.forEach(e => {
          e.style.opacity = dashed && !end ? clamp(l0 / l.len) : '';
          if (!dashed) e.style.strokeDasharray = end ? '' : `${l0 * px} ${l.len * px + 9}`;
        });
        if (veh && left > 0) {
          const [x, y, deg] = headed(l.p, l0, l.len);
          setVehicle(veh, l.kind);
          veh.setAttribute('transform', `translate(${x} ${y}) rotate(${deg}) scale(${.95 / px})`);
        }
        left -= l.len;
      }
      if (end) legs.forEach(l => l.all.forEach(e => e.removeAttribute('style')));
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  if (anim()) {
    const maps = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      maps.unobserve(target);
      if (target.classList.contains('endemic')) return target.classList.add('seen');
      const svg = $('svg', target);
      if (target.classList.contains('map')) drawRoute(svg, svg, 4200, true);
      else $$('.route', svg).forEach((g, i) => setTimeout(() => drawRoute(svg, g, 1900), i * 280));
    }), { threshold: .35 });
    $$('.map, .island, .endemic').forEach(e => maps.observe(e));
  }

  /* ---------- Scènes liées au défilement ---------- */
  const scenes = [];
  const scene = (el, draw) => scenes.push({ el, draw, near: false });

  /* Ouverture : on avance sur la route, vers le point de fuite de la photo */
  scene($('.hero'), (el, r, vh) => {
    const p = clamp(-r.top / (vh * 1.5)), img = $('img', el), sign = $('.milestone', el);
    const W = img.offsetWidth, H = img.offsetHeight;
    const ratio = img.naturalWidth ? img.naturalWidth / img.naturalHeight : 16 / 9;
    const w = Math.max(W, H * ratio), h = w / ratio;
    const fx = parseFloat(getComputedStyle(img).objectPosition) / 100;
    const portrait = ratio < 1;
    const x = (W - w) * fx + w * (portrait ? .5 : .565), y = H - h * .45;
    img.style.transformOrigin = `${x}px ${y}px`;
    img.style.transform = `scale(${1 + 1.9 * p * p + .5 * p})`;
    $('h1', el).style.transform = `translateY(${-p * 46}vh) scale(${1 - p * .15})`;
    sign.style.transform = wide.matches
      ? `translate(${p * p * 90}vw, ${p * 42}vh) scale(${1 + p * 1.2})`
      : `translateY(${p * 130}%)`;
  });

  /* Entrée d'un circuit : la borne s'agrandit jusqu'au plein écran */
  $$('.chapter').forEach(ch => {
    const win = $('.window', ch), img = $('img', win), sign = $('.sign', ch), ghost = $('.ghost', ch);
    scene(ch, (el, r, vh, vw) => {
      const p = -r.top / (r.height - vh);
      const e = ease(part(p, -.35, .62)), k = 1 - e;
      const w0 = Math.min(vw * .62, 380), side = (vw - w0) / 2 * k, top = vh * .42 * k, rad = w0 / 2 * k;
      win.style.clipPath = e >= 1 ? 'none' : `inset(${top}px ${side}px 0 round ${rad}px ${rad}px 0 0 / ${rad * .72}px ${rad * .72}px 0 0)`;
      img.style.transform = `scale(${1 + k * .35})`;
      ghost.style.transform = `translateY(${-k * 4 + e * 12}vh)`;
      sign.style.transform = `translateY(${(1 - ease(part(p, .55, .9))) * 102}%)`;
    });
  });

  /* Une étape : la photo se découvre comme un rideau et avance doucement */
  $$('.stop').forEach(st => {
    const imgs = $$('.scene img', st), bands = $$('.band', st);
    scene(st, (el, r, vh, vw) => {
      const q = -r.top / vh;
      if (bands.length) {
        const k = 1 - ease(part(q, -.85, -.05));
        bands.forEach((b, i) => { b.style.transform = `translateX(${(i % 2 ? -1 : 1) * k * 60}%)`; });
        imgs.forEach(m => { m.style.transform = `scale(${1.04 + (q + 1) * .04})`; });
        return;
      }
      const y = q < 0 ? q * 26 : -q * 5;
      imgs.forEach(m => { m.style.transform = `translateY(${y}%) scale(${1.02 + (q + 1) * .05})`; });
      if (imgs[1]) el.style.setProperty('--mix', ease(part(q, .4, .75)));
    });
  });

  $$('[data-drift]').forEach(f => {
    const img = $('img', f);
    scene(f, (el, r, vh) => { img.style.transform = `translateY(${clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1) * -5}%)`; });
  });

  /*
   * La route : elle passe derrière chaque borne et se colore au défilement.
   * data-v sur <ol class="road"> donne le véhicule qui mène à chaque étape :
   * c = voiture, b = bateau, p = avion, w = à pied.
   */
  const STEP = 8;
  const roads = $$('.road').map(ol => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    const kinds = [...ol.dataset.v];
    svg.innerHTML = kinds.map(k => `<g class="is-${k}"><path class="r-case"/><path class="r-todo"/><path class="r-done"/></g>`).join('');
    const veh = makeVehicle();
    svg.append(veh);
    ol.prepend(svg);

    const stops = $$('.stop', ol), legs = $$('g[class^=is-]', svg);
    const trip = ol.parentElement, now = $('.now', trip), links = $$('.bar li a', trip);
    const days = Math.max(...stops.at(-1).dataset.day.match(/\d+/g).map(Number));
    let info = [];

    const draw = (el, r, vh) => {
      if (!info.length) return;
      if (!anim()) return;
      ol.classList.add('live');
      const goal = vh * .6 - r.top;
      let cur = 0;
      info.forEach((leg, i) => {
        let len = 0;
        if (goal >= leg.y1) len = leg.total;
        else if (goal > leg.y0) {
          let lo = 0, hi = leg.ys.length - 1;
          while (lo < hi) { const mid = (lo + hi) >> 1; if (leg.ys[mid] < goal) lo = mid + 1; else hi = mid; }
          len = Math.min(lo * STEP, leg.total);
        }
        if (len !== leg.at) {
          leg.at = len;
          leg.done.style.strokeDashoffset = leg.total - len;
          leg.done.style.visibility = len ? '' : 'hidden';
        }
        const on = goal >= leg.y1 - 2;
        stops[i].classList.toggle('on', on);
        /* le panneau s'ouvre un peu avant l'arrivée du véhicule */
        stops[i].classList.toggle('open', goal >= leg.y1 - vh * .22);
        if (goal >= leg.y0) cur = i;
        const fill = Math.round(clamp((vh * .5 - r.top - leg.top) / (leg.height - vh || vh)) * 100);
        if (fill !== leg.fill) links[i].style.setProperty('--f', `${leg.fill = fill}%`);
      });
      const leg = info[cur], [x, y, deg] = headed(leg.done, leg.at || 0, leg.total);
      veh.toggleAttribute('hidden', goal < 0);
      setVehicle(veh, kinds[cur]);
      veh.setAttribute('transform', `translate(${x} ${y}) rotate(${deg}) scale(${wide.matches ? 1.7 : 1.15})`);
      const shown = stops[Math.max(0, info.findLastIndex(l => r.top + l.top < vh * .5))];
      const label = wide.matches ? `${shown.dataset.day} of ${days}` : shown.dataset.day;
      if (now.textContent !== label) {
        now.textContent = label;
        links.forEach((a, i) => { if (stops[i] === shown) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
      }
    };

    const layout = () => {
      const box = ol.getBoundingClientRect();
      let [x, y] = [wide.matches ? box.width / 2 : 44, 0];
      info = stops.map((s, i) => {
        const b = $('.borne', s);
        const px = b.offsetLeft + b.offsetWidth / 2, py = s.offsetTop + b.offsetTop + b.offsetHeight / 2;
        const k = (py - y) * .5;
        /* deux bornes du même côté : la route fait un détour vers le centre */
        const sw = !wide.matches ? (i % 2 ? 10 : -10) : Math.abs(px - x) < 40 ? (box.width / 2 - px) * .8 : 0;
        const d = `M${x} ${y}C${x + sw} ${y + k} ${px + sw} ${py - k} ${px} ${py}`;
        const paths = $$('path', legs[i]);
        paths.forEach(p => p.setAttribute('d', d));
        const done = paths[2], total = done.getTotalLength();
        done.style.strokeDasharray = total;
        const ys = [];
        for (let l = 0; l <= total + STEP; l += STEP) ys.push(done.getPointAtLength(Math.min(l, total)).y);
        const leg = { done, total, ys, y0: y, y1: py, top: s.offsetTop, height: s.offsetHeight };
        [x, y] = [px, py];
        return leg;
      });
      draw(ol, box, innerHeight);
    };
    scene(ol, draw);
    return { ol, layout };
  });

  const paint = () => {
    const vh = innerHeight, vw = root.clientWidth;
    /* lecture puis écriture, pour ne pas forcer de recalcul entre deux scènes */
    const now = scenes.filter(s => s.near).map(s => [s, s.el.getBoundingClientRect()]);
    now.forEach(([s, r]) => s.draw(s.el, r, vh, vw));
  };
  if (anim()) {
    const near = new IntersectionObserver(entries => {
      entries.forEach(e => scenes.forEach(s => { if (s.el === e.target) s.near = e.isIntersecting; }));
      entries.forEach(e => e.target.classList.toggle('near', e.isIntersecting));
      paint();
    }, { rootMargin: '30% 0px' });
    scenes.forEach(s => near.observe(s.el));
  }
  const resized = new ResizeObserver(entries => entries.forEach(e => roads.find(r => r.ol === e.target).layout()));
  roads.forEach(r => resized.observe(r.ol));

  let ticking = 0, last = scrollY;
  addEventListener('scroll', () => {
    ticking ||= requestAnimationFrame(() => {
      ticking = 0;
      const y = scrollY;
      if (Math.abs(y - last) > 6) {
        root.classList.toggle('down', y > last && y > innerHeight * .4 && (wide.matches || !menu.open));
        last = y;
      }
      if (anim()) paint();
    });
  }, { passive: true });
  addEventListener('resize', () => { if (anim()) paint(); });
  calm.addEventListener('change', () => location.reload());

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
