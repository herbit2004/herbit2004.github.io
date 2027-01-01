(() => {
  const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const attr = (el, params) => {
    for (const [k, v] of Object.entries(params)) {
      if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v);
    }
    return el;
  };
  const svg = (node, tag, attrMap) => {
    const el = attr(document.createElementNS('http://www.w3.org/2000/svg', tag), attrMap);
    node.appendChild(el);
    return el;
  };
  const xy = (el, x, y) => el.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
  const cream = '#fff5d8',
    green = '#76e4bd',
    red = '#ff7159',
    yellow = '#ffcc54';
  function makeSynth(art) {
    const $ = (sel) => art.querySelector(sel),
      all = (sel) => Array.from(art.querySelectorAll(sel));
    if (!$('.hb-keys') || !$('.hb-notes') || !$('.hb-head') || all('.hb-knob').length < 2) return null;
    const notes = all('.hb-notes rect');
    const blocks = notes.map((el) => [
      +el.getAttribute('x'),
      +el.getAttribute('y'),
      +el.getAttribute('width'),
      el.getAttribute('fill'),
    ]);
    const keys = all('.hb-keys rect[width="21"]');
    const knobs = all('.hb-knob'),
      head = $('.hb-head');
    return function synth(x, y, f) {
      const a = clamp((x - 0.175) / 0.65),
        z = a * 9,
        hit = Math.round(z);
      const play = mix(0.315, a, f);
      keys.forEach((el, i) => {
        const w = clamp(1 - Math.abs(i - z) * 0.69) * f;
        const on = f > 0.1 && i === hit;
        const fill = on ? [red, green, yellow][hit % 3] : i === 2 ? green : i === 7 ? red : cream;
        attr(el, { fill, y: 101 + 6 * w, height: 52 - 2 * w });
      });
      xy(head, 126 * play - 36, 0);
      notes.forEach((el, i) => {
        const [bx, by, bw] = blocks[i];
        const lit = Math.abs(72 + play * 126 - bx - bw / 2) < bw / 2 + 2 && f > 0.1;
        attr(el, { fill: lit ? cream : blocks[i][3], height: lit ? 9 : 7, y: lit ? by - 1 : by });
      });
      knobs[0].setAttribute('transform', 'rotate(' + (a - 0.48) * 245 * f + ')');
      knobs[1].setAttribute('transform', 'rotate(' + (-93 + 195 * y) * f + ')');
    };
  }
  function makePet(art) {
    const $ = (sel) => art.querySelector(sel);
    const face = $('.hb-face'),
      eyes = $('.hb-eyes'),
      heart = $('.hb-heart'),
      tail = $('.hb-tail'),
      kitty = $('.hb-cat');
    if (!face || !eyes || !heart || !tail || !kitty) return null;
    return function pet(x, y, f, t) {
      const blink = Math.max(0, 1 - Math.abs(t - 162) / 81) * f;
      xy(face, Math.round((x - 0.5) * 2.6 * f), Math.round((y - 0.5) * 2 * f));
      eyes.setAttribute(
        'transform',
        'translate(0 9.6) scale(1 ' + (1 - blink * 0.89) + ') translate(0 -9.6)'
      );
      const pop = (0.5 + 0.5 * Math.cos((t - 235) / 118)) * f;
      xy(heart, 0, -1.25 * pop);
      xy(kitty, 0, -0.57 * pop);
      tail.setAttribute('transform', 'rotate(' + (-7 + 7 * Math.sin(t / 128)) * f + ' 21 16)');
    };
  }
  function makeMap(art) {
    const $ = (sel) => art.querySelector(sel);
    const sea = $('.hb-land'),
      pin = $('.hb-pin'),
      trail = $('.hb-trail'),
      coast = $('.hb-coast');
    if (!sea || !pin || !trail || !coast) return null;
    return function campus(x, y, f, t) {
      xy(sea, (0.5 - x) * 80 * f, (0.5 - y) * 40 * f);
      xy(pin, 0, -f * (8 + 5 * Math.cos(Math.min(1, t / 520) * Math.PI * 2) * Math.exp(-t / 300)));
      attr(trail, { opacity: f, 'stroke-dashoffset': -x * 15 });
    };
  }

  // Each renderer operates on the local SVG, including its list and index copies.
  function makePiano(art) {
    const keys = Array.from(art.querySelectorAll('rect')).map((el) => {
      const w = +el.getAttribute('width');
      return { el, cx: +el.getAttribute('x') + w / 2, black: w < 30, fill: el.getAttribute('fill') };
    });
    if (!keys.length) return;
    const rad = (19 * Math.PI) / 180,
      cos = Math.cos(rad),
      sin = Math.sin(rad);
    return (x, y, f) => {
      // Inverse of the drawing's rotation, so black and white keys both track the fingertip.
      const localX = (360 * x - 172) * cos - (200 * y - 115) * sin;
      const localY = (360 * x - 172) * sin + (200 * y - 115) * cos;
      const black =
        localY < 15 && localY > -69 && keys.find((k) => k.black && Math.abs(k.cx - localX) <= 13);
      for (const k of keys) {
        const r = Math.abs(k.cx - localX);
        const value = k.black ? (k === black ? 1 : 0) : Math.max(0, 1 - r / 47) * (black ? 0.29 : 1);
        const lit = value > 0.48 && f > 0.14;
        const fill = lit
          ? k.black
            ? '#6159ca'
            : k.fill === cream
              ? k.cx < 0
                ? green
                : yellow
              : '#ffac81'
          : k.fill;
        attr(k.el, { y: (k.black ? -69 : -65) + (k.black ? 8 : 11) * value * f, fill });
      }
    };
  }
  function makeBeacon(art) {
    const paths = Array.from(art.children).filter((el) => el.localName === 'path');
    if (paths.length < 13) return;
    const stars = paths.slice(1, 5).map((el) => ({ el, rest: el.getAttribute('transform') }));
    const beam = paths[5],
      waves = paths.slice(-2);
    return (x, y, f, time) => {
      // The beam already has its origin at the lamp in prints.js. A second
      // rotation centre in the SVG transform makes the light leave its source.
      const aim = 11.7 - (Math.atan2(y * 200 - 50, Math.max(85, 242 - x * 360)) * 180) / Math.PI;
      const angle = 23 * Math.tanh(aim / 23) + 2.6 * Math.sin(time / 740);
      beam.setAttribute('transform', 'rotate(' + angle * f + ')');
      waves.forEach((wave, i) => {
        const rise = Math.sin(time / 500 + i * 1.4) * 2.6;
        xy(wave, 0, (-3 + rise + (y - 0.5) * 4) * f);
      });
      stars.forEach(({ el, rest }, i) => {
        const pulse = 0.5 + 0.5 * Math.sin(time / 400 + i * 1.8);
        el.setAttribute(
          'transform',
          rest + ' scale(' + (1 + f * (0.55 * pulse - 0.2)) + ') rotate(' + f * (pulse - 0.5) * 22 + ')'
        );
      });
    };
  }
  function makeBook(art) {
    const graph = art.querySelector('g[stroke]'),
      pages = art.querySelector('g');
    if (!graph || !pages) return;
    const line = graph.querySelector('path');
    const dots = Array.from(graph.querySelectorAll('circle')).map((el) => ({
      el,
      x: +el.getAttribute('cx'),
      y: +el.getAttribute('cy'),
      r: +el.getAttribute('r'),
    }));
    if (dots.length < 8) return;
    const stroke = svg(graph, 'path', {
      fill: 'none',
      stroke: cream,
      'stroke-width': 2.1,
      'stroke-linecap': 'round',
    });
    graph.insertBefore(stroke, dots[0].el);
    const edges = [
      [0, 2],
      [2, 3],
      [3, 4],
      [4, 6],
      [2, 1],
      [1, 3],
      [3, 5],
      [5, 4],
    ];
    return (x, y, f) => {
      const tx = x * 360,
        ty = y * 200;
      let nearest = 3,
        distance = Infinity;
      const points = dots.slice(0, 7).map((p, i) => {
        const dx = tx - p.x,
          dy = ty - p.y,
          d = Math.hypot(dx, dy);
        if (d < distance) {
          distance = d;
          nearest = i;
        }
        const force = f * Math.exp(-d / 78);
        const nx = p.x + dx * 0.32 * force,
          ny = p.y + dy * 0.32 * force - 5 * f;
        attr(p.el, { cx: nx, cy: ny, r: p.r + 4.8 * force });
        return [nx, ny];
      });
      const d = edges.map(([a, b]) => 'M' + points[a].join(' ') + 'L' + points[b].join(' '));
      line.setAttribute('d', d.join(''));
      attr(stroke, { d: d.filter((_, i) => edges[i].includes(nearest)).join(''), opacity: f * 0.97 });
      attr(dots[7].el, { cx: points[3][0], cy: points[3][1] });
      xy(pages, 0, -2.3 * f);
    };
  }

  const renderers = {
    sf2: makeSynth,
    pet: makePet,
    campus: makeMap,
    story: makeBeacon,
    keys: makePiano,
    knowledge: makeBook,
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ready = () => !reduced.matches;
  const rail = document.querySelector('.sketch-list');
  let followRail;
  // A stationary pointer still moves relative to an autoplaying illustration.
  rail?.addEventListener('scroll', () => followRail?.(), { passive: true });
  const reset = () => document.dispatchEvent(new Event('cover-reset'));
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
  });
  function bind(
    surface,
    create,
    { loop = false, hit = surface, focus = surface.closest('a,button,summary') } = {}
  ) {
    const inRail = rail?.contains(surface);
    let draw, origin, width;
    let x = 0.5,
      y = 0.5,
      tx = 0.5,
      ty = 0.5,
      f = 0,
      frame = 0,
      start = 0,
      last = 0,
      active = false;
    function tick(time) {
      frame = 0;
      const dt = clamp(time - last, 1, 48);
      last = time;
      if (
        !ready() ||
        surface.closest('[inert],[hidden],dialog:not([open])') ||
        (!surface.closest('dialog') && document.querySelector('dialog[open]'))
      ) {
        active = false;
        if (followRail === follow) followRail = null;
      }
      if (!ready()) f = 0;
      const ease = 1 - Math.exp(-dt / 56);
      x = mix(x, tx, ease);
      y = mix(y, ty, ease);
      f = mix(f, active ? 1 : 0, 1 - Math.exp(-dt / (active ? 75 : 115)));
      if (!active && f < 0.004) {
        f = 0;
        draw(0.5, 0.5, 0, 0);
        return;
      }
      draw(x, y, f, time - start);
      if (!active || loop || time - start < 650 || Math.abs(x - tx) + Math.abs(y - ty) > 0.001)
        frame = requestAnimationFrame(tick);
    }
    function run() {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    function enter(px, py) {
      if (!ready()) return;
      draw ??= create();
      if (!draw) return;
      tx = clamp(px);
      ty = clamp(py);
      if (!active) {
        active = true;
        start = performance.now();
        if (f < 0.02) {
          x = tx;
          y = ty;
        }
      }
      run();
    }
    function aim(e) {
      if (e.pointerType === 'touch' || e.buttons || !ready()) return;
      const box = hit.getBoundingClientRect();
      if (!box.width || !box.height) return;
      enter((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
      if (inRail && active) {
        origin = rail.scrollLeft - (e.clientX - box.left);
        width = box.width;
        followRail = follow;
      }
    }
    function follow() {
      const localX = (rail.scrollLeft - origin) / width;
      if (localX < 0 || localX > 1) return leave();
      tx = localX;
      run();
    }
    function leave() {
      if (followRail === follow) followRail = null;
      if (active) {
        active = false;
        run();
      }
    }
    for (const ev of ['pointermove', 'pointerenter']) hit.addEventListener(ev, aim, { passive: true });
    for (const ev of ['pointerleave', 'pointerdown', 'pointercancel'])
      hit.addEventListener(ev, leave, { passive: true });
    focus?.addEventListener('focus', () => {
      if (focus.matches(':focus-visible')) enter(0.68, 0.3);
    });
    focus?.addEventListener('blur', leave);
    document.addEventListener('cover-reset', leave);
    reduced.addEventListener('change', leave);
    surface.setAttribute('data-reactive', '');
  }
  for (const print of document.querySelectorAll('.sketch-print, .ui-thumb')) {
    const key = print.dataset.sketch;
    if (!Object.hasOwn(renderers, key)) continue;
    bind(print, () => renderers[key](print), {
      loop: key === 'story' || key === 'pet',
      hit: print.closest('.ui-tile,.ui-small-link') || print,
    });
  }
  // Add subtle pointer tracking on top of the posters' own accordion motion.
  for (const poster of document.querySelectorAll('.project-poster')) {
    const layers = Array.from(poster.querySelectorAll('.project-print .print-layer'));
    const theme = poster.closest('.entry').dataset.brand;
    if (!layers.length) continue;
    bind(poster, () => (x, y, f) => {
      for (const [i, layer] of layers.entries()) {
        if (f === 0) {
          layer.style.removeProperty('translate');
          layer.style.removeProperty('rotate');
          continue;
        }
        const t = i / Math.max(1, layers.length - 1);
        if (theme === 'king-armour') {
          const peak = Math.exp(-Math.pow((t - y) * 3.8, 2));
          layer.style.translate =
            (x - 0.5) * 52 * (1 - t * 0.3) * f + 'px ' + ((y - 0.5) * 15 - 17 * peak) * f + 'px';
        } else if (theme === 'tender-ai') {
          layer.style.rotate =
            f * ((x - 0.5) * 16 + (y - 0.5) * 12 * (t - 0.5) + 5 * Math.sin((t - x) * Math.PI)) + 'deg';
        } else if (theme === 'auto-esg') {
          const sign = t < 0.5 ? -1 : 1,
            k = (i % 13) / 12;
          layer.style.rotate = f * ((x - 0.5) * sign * 14 + (y - 0.5) * 13 * (0.38 + k)) + 'deg';
        } else layer.style.translate = (x - 0.5) * f * 14 + 'px ' + (y - 0.5) * f * 11 + 'px';
      }
    });
  }
  for (const link of document.querySelectorAll('.publication-thumbnail')) {
    const disk = link.querySelector('.publication-crop');
    const element = disk || link.querySelector('img');
    if (!element) continue;
    bind(link, () => (x, y, f) => {
      if (!f) {
        element.style.removeProperty('translate');
        element.style.removeProperty('transform-origin');
        link.style.removeProperty('--ui-orbit');
        return;
      }
      if (disk) {
        element.style.translate = (x - 0.5) * 14 * f + '% ' + (y - 0.5) * 8 * f + '%';
        link.style.setProperty('--ui-orbit', (x - 0.5) * 11 * f + '%');
      } else element.style.transformOrigin = x * 100 + '% ' + y * 100 + '%';
    });
  }
})();
