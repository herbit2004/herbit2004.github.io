(() => {
  const canvas = document.querySelector('.ambient-particles');
  const context = canvas.getContext('2d');
  if (!context) return;

  const root = document.documentElement;
  const welcome = document.querySelector('.welcome-stage');
  const artwork = welcome.querySelector('.art-stage');
  const controls = welcome.querySelector('.art-controls');
  const choices = Array.from(controls.querySelectorAll('[data-shape]'));
  const pause = controls.querySelector('.motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: -1000, y: -1000 };
  const turn = Math.PI * 2;
  const weights = [1, 0, 0];
  const palettes = {
    dark: ['#86a4ff', '#ff806b', '#ffcd56', '#65d8ac'],
    light: ['#4262ec', '#ff624d', '#ffb618', '#00a774'],
  };
  const chapterBand = { research: 0, projects: 3, experience: 1 };
  const sections = ['home', ...Array.from(document.querySelectorAll('.site-section'), section => section.id)];
  const bands = sections.map(section => chapterBand[section]);
  const style = { home: 1, research: 0, projects: 0, experience: 0 };
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = value => {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
  };

  // Interleave the four colours. Spare slices continue into the gaps
  // between the final nodes as they contract.
  const slices = Array.from({ length: 144 }, (_, i) => {
    const rank = i * 53 % 144;
    return {
      i, rank, band: Math.floor(i / 36),
      u: (.5 + .754877666 * rank + .026 * Math.sin(39 * rank)) % 1,
      v: (.5 + .569840291 * rank + .028 * Math.cos(17 * rank)) % 1,
    };
  });
  const orderedSlices = slices.slice();
  let width, height, centerX, centerY, size, radius;
  let field = [], edges = [], boxes = [];
  let reach, headerHeight;
  let chapter = 0, web, webTheme, webPosition;
  let offset = Math.max(0, scrollY - Number(welcome.style.getPropertyValue('--release-at')));
  let frame = 0, lastFrame = 0, elapsed = 0, selected = 0;
  let opening = welcome.hasAttribute('data-opening') ? 0 : 1;
  let artProgress = Number(welcome.style.getPropertyValue('--welcome-progress'));
  const motion = { target: -1, goal: 0, time: timeAt(artProgress), speed: 0 };
  let copyPresence = smooth((artProgress - .42) / .34);
  let paused = false, hoverX = 0, hoverY = 0;
  artwork.hidden = controls.hidden = false;

  // A shared parameter keeps the surfaces continuous even when a new choice
  // interrupts a morph. Depth orders overlapping slices, never their shading.
  function shapePath() {
    const [a, b, c] = weights;
    const rotation = -.26 + .115 * Math.sin(elapsed * .34) + hoverX * .32 +
      b * .44 * Math.sin(elapsed * .19);
    const tilt = .18 * Math.sin(elapsed * .5) + hoverY * .55;
    const cr = Math.cos(rotation), sr = Math.sin(rotation);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const unit = size / 7.65;
    const phase = elapsed * .036;
    for (const p of slices) {
      const t = (p.i / slices.length - phase) * turn;
      const s = Math.sin(t), k = Math.cos(t);
      const radius = 2.36 + .59 * Math.cos(5 * t);
      const x = a * (s + 2 * Math.sin(2 * t)) + b * radius * s + c * 3.12 * s;
      const y = a * (k - 2 * Math.cos(2 * t) + .4) - b * radius * k + c * 1.66 * Math.sin(2 * t);
      const z = -a * Math.sin(3 * t) + b * Math.sin(5 * t) * .36 + c * k;
      const v = y * ct + z * st;
      p.x = centerX + unit * (x * cr - v * sr);
      p.y = centerY + unit * (v * cr + x * sr);
      p.z = z * ct - y * st;
      p.radius = unit * (.68 + .1 * Math.cos(3 * t + elapsed * .56) + .082 * z - .07 * b);
      p.ratio = .53 + .245 * Math.cos(t * 3 - elapsed * .29) + .05 * hoverX;
    }
    for (const p of slices) {
      const next = slices[(p.i + 1) % slices.length];
      const prev = slices[(p.i + slices.length - 1) % slices.length];
      p.angle = Math.atan2(next.y - prev.y, next.x - prev.x) + Math.PI / 2;
    }
  }

  // Use the same discs at both ends of the scroll. Choose a few widely
  // spaced destinations once per viewport, never on content reflow.
  function makeField() {
    const count = Math.max(13, Math.min(48, Math.round(width * height / 38700)));
    const spacing = Math.sqrt(width * height / count);
    reach = Math.min(340, Math.max(200, spacing * 1.55));
    radius = width <= 680 ? 2.2 : 2.65;
    let seed = 314159;
    const random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    field = [];
    for (const p of slices) {
      p.destination = null;
      if (p.rank >= count) continue;
      let u, v;
      for (let attempt = 0; attempt < 28; attempt++) {
        u = random() * .966 + .017;
        v = random() * .95 + .025;
        if (field.every(q => Math.hypot((u-q.u)*width, (v-q.v)*height) > spacing * .51)) break;
      }
      const mark = {
        u, v, band: p.band, phase: random() * turn, hub: false, rank: p.rank,
        hover: 0, energy: 0, space: 1, edges: [], ring: 0,
        pushX: 0, pushY: 0, thread: 0,
      };
      field.push(mark);
      p.destination = mark;
    }

    // Keep neighbours stable as the network breathes. A few connected
    // branches are printed by default, the rest respond to the pointer.
    const candidates = [];
    for (const [i, a] of field.entries()) {
      for (const b of field.slice(i + 1)) {
        const d = Math.hypot((a.u-b.u)*width, (a.v-b.v)*height);
        if (d < spacing * 1.42) candidates.push({ a, b, d, printed: false });
      }
    }
    edges = [];
    for (const edge of candidates.sort((a,b) => a.d - b.d)) {
      const { a, b } = edge;
      if (a.edges.length >= 3 || b.edges.length >= 3) continue;
      a.edges.push(b);
      b.edges.push(a);
      edges.push(edge);
    }
    const visited = new Set();
    const groups = count < 20 ? 1 : count < 38 ? 2 : 3;
    for (let i = 0; i < groups; i++) {
      const x = [.68, .19, .84][i], y = [.3, .67, .86][i];
      const distance = p => Math.hypot((p.u - x) * width, (p.v - y) * height);
      const start = field.filter(p => !visited.has(p) && p.edges.length > 1)
        .sort((a,b) => distance(a) - distance(b))[0];
      if (!start) break;
      const group = new Set([start]);
      for (const p of group) {
        for (const neighbor of p.edges) {
          if (!visited.has(neighbor) && group.size < 6) group.add(neighbor);
        }
      }
      if (group.size < 4) continue;
      // A single hollow junction distinguishes each web without adding dots.
      let hub = start, most = 0;
      for (const p of group) {
        visited.add(p);
        const degree = p.edges.filter(q => group.has(q)).length;
        if (degree > most) { hub = p; most = degree; }
      }
      hub.hub = true;
      for (const edge of edges) {
        if (group.has(edge.a) && group.has(edge.b)) edge.printed = true;
      }
    }
  }

  // Keep the printed contrast low near type. Only the softly varying ink
  // changes here, so opening an abstract cannot move a single node.
  function measureCopy() {
    const main = welcome.parentElement;
    const hero = welcome.querySelector('.hero');
    headerHeight = parseFloat(welcome.style.getPropertyValue('--welcome-header'));
    const release = Number(welcome.style.getPropertyValue('--release-at'));
    boxes = [];
    for (const element of main.querySelectorAll(
      'h1,h2,.hero-profile,.introduction,.education-timeline,.publication-entry,' +
      '.project-copy > *,.work-heading > *,.work-copy > *,details[open] .project-modules,summary,.entry-identities'
    )) {
      if (!element.offsetWidth || !element.offsetHeight) continue;
      const parent = hero.contains(element) ? hero : main;
      let x = main.offsetLeft, y = headerHeight - (parent === hero ? 0 : release);
      for (let el = element; el && el !== parent; el = el.offsetParent) {
        x += el.offsetLeft;
        y += el.offsetTop;
      }
      const box = { left: x, top: y, right: x + element.offsetWidth, bottom: y + element.offsetHeight };
      boxes.push(box);
    }
  }

  // Match the heading colour without moving the network. The cover
  // uses all four inks. Reuse the palette between scroll or theme changes.
  function webInks(ink) {
    if (webPosition === chapter && webTheme === ink) return web;
    webPosition = chapter;
    webTheme = ink;
    const left = Math.floor(chapter);
    const t = chapter - left;
    const from = ink[bands[left]], to = ink[bands[left + 1]];
    web = ink.map(color => t
      ? `color-mix(in srgb, ${from || color}, ${to} ${t * 100}%)`
      : from || color);
    return web;
  }

  function spaceAt(x, y, padding = 0) {
    let gap = 24;
    for (const b of boxes) {
      const distance = Math.max(b.left - x, x - b.right, b.top - y, y - b.bottom) - padding;
      if (distance <= 0) return 0;
      gap = Math.min(gap, distance);
    }
    return smooth(gap / 24);
  }

  function moveField(delta, still) {
    const drift = elapsed * .19;
    const quiet = still || pointer.y <= headerHeight;
    const ease = still ? 1 : 1 - Math.exp(-delta * (quiet ? 24 : 10));
    const response = quiet ? 0 : smooth((pointer.y - headerHeight) / 28);
    let first, second;
    for (const p of field) {
      const phase = drift + p.phase;
      const motion = 1 - .58 * style.projects;
      const x = p.u * width + Math.sin(phase) * Math.min(width * .045, 30) * motion;
      const y = p.v * height + Math.cos(phase * .76 + p.u * turn) * 25 * motion;
      p.ring = p.hub ? 1 : style.projects * Number(p.rank % 3 !== 1) +
        style.experience * Number(p.rank % 3 === 0);

      // Response is measured from the unperturbed position. Otherwise a
      // pushed node would repeatedly leave and re-enter its own hover area.
      const dx = x - pointer.x, dy = y - pointer.y;
      const distance = Math.hypot(dx, dy);
      const direct = response * smooth(1 - distance / reach);
      const force = direct * 50 / (distance + 20);
      const follow = quiet ? ease : 1 - Math.exp(-delta * (direct > p.hover ? 16 : 6));
      p.pushX = mix(p.pushX, dx * force, follow);
      p.pushY = mix(p.pushY, dy * force, follow);
      p.x = x + p.pushX;
      p.y = y + p.pushY;
      p.hover = mix(p.hover, direct, ease);
      p.space = spaceAt(p.x, p.y + offset);
      p.target = direct;
      p.score = direct * p.space;
      if (p.score <= .015) continue;
      if (!first || p.score > first.score) {
        second = first;
        first = p;
      } else if (!second || p.score > second.score) second = p;
    }

    for (const edge of edges) {
      const { a, b } = edge;
      // Only a few local links wake up, irrespective of the current chapter.
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      edge.local = smooth(1.9 - distance / (reach * .71));
      const follow = quiet ? 0 : .6 * edge.local;
      a.target = Math.max(a.target, b.hover * follow);
      b.target = Math.max(b.target, a.hover * follow);
    }
    for (const p of field) {
      const speed = p.target > p.energy ? 12 : 4;
      p.energy = mix(p.energy, p.target, quiet ? ease : 1 - Math.exp(-delta * speed));
      const selected = (p === first || p === second) ? Math.sqrt(p.score) : 0;
      p.thread = quiet ? 0 : mix(p.thread, selected, ease);
    }
  }

  // The same stroke can be a branch, a rounded elbow, or a flowing route.
  // Collapse the two elbows into the endpoints for an ordinary cubic curve.
  function traceEdge(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const elbow = dx * .5 * style.projects;
    const r = Math.min(11, Math.abs(dx) * .23, Math.abs(dy) * .45) * style.projects;
    const rx = Math.sign(dx) * r, ry = Math.sign(dy) * r;
    const x1 = a.x + elbow, x2 = b.x - elbow;
    const y1 = a.y + ry, y2 = b.y - ry;
    const bend = .085 * style.research;
    const tx = (x2 - x1) * (1/3 + .16 * style.experience);
    const ty = (y2 - y1) / 3 * (1 - style.experience);
    context.beginPath();
    context.moveTo(a.x, a.y);
    if (style.projects) {
      context.lineTo(x1 - rx, a.y);
      context.quadraticCurveTo(x1, a.y, x1, y1);
    }
    context.bezierCurveTo(x1 + tx - dy * bend, y1 + ty + dx * bend,
      x2 - tx - dy * bend, y2 - ty + dx * bend, x2, y2);
    if (style.projects) {
      context.quadraticCurveTo(x2, b.y, x2 + rx, b.y);
      context.lineTo(b.x, b.y);
    }
    context.stroke();
  }

  function drawConnections(reveal, web) {
    context.lineWidth = 1.1 + style.projects * .18 + style.experience * .28;
    for (const { a, b, printed, local } of edges) {
      const energy = Math.max(a.hover, b.hover) * local;
      if (!printed && energy < .015) continue;
      const space = Math.min(a.space, b.space, spaceAt((a.x + b.x) / 2, (a.y + b.y) / 2 + offset));
      if (!space) continue;
      context.globalAlpha = reveal * space * ((printed ? .055 : 0) + energy * .48);
      context.strokeStyle = web[a.band];
      traceEdge(a, b);
    }
    const room = spaceAt(pointer.x, pointer.y + offset);
    if (!room || pointer.y <= headerHeight) return;
    for (const p of field) {
      if (p.thread < .01) continue;
      const length = Math.hypot(pointer.x - p.x, pointer.y - p.y);
      const middle = spaceAt((pointer.x + p.x) / 2, (pointer.y + p.y) / 2 + offset);
      context.globalAlpha = reveal * p.thread * Math.min(room, middle, p.space) * .62 *
        smooth(1.5 - length / reach);
      context.strokeStyle = web[p.band];
      traceEdge(pointer, p);
    }
  }

  // Keep the loose circles between 18% and 60% of the animation's time.
  // Both cubic shoulders meet the slow stretch at the same speed and zero
  // acceleration. At rest, map back to the exact pose requested by scroll.
  function poseAt(time) {
    const start = Math.max(0, 1 - time / .18);
    const end = Math.max(0, (time - .60) / .40);
    return .12 * (1 - start ** 3) + .38 * time + .50 * end ** 3;
  }

  function timeAt(pose) {
    if (pose === 0 || pose === 1) return pose;
    let low = 0, high = 1;
    for (let i = 0; i < 18; i++) {
      const mid = (low + high) / 2;
      if (poseAt(mid) < pose) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }

  function followArtwork(target, delta, still) {
    if (target !== motion.target) {
      motion.target = target;
      motion.goal = timeAt(target);
    }
    if (still || !root.hasAttribute('data-ready') ||
        (Math.abs(motion.goal - motion.time) < .00002 && Math.abs(motion.speed) < .0003)) {
      motion.time = motion.goal;
      motion.speed = 0;
      return target;
    }

    // A bounded velocity request and a damped response ease through zero
    // on reversal. Substeps keep the response consistent across refresh rates.
    const steps = Math.max(1, Math.ceil(delta * 120));
    const dt = delta / steps;
    const response = 1 - Math.exp(-dt / .024);
    for (let i = 0; i < steps; i++) {
      const desired = Math.tanh((motion.goal - motion.time) / .105);
      const previous = motion.speed;
      motion.speed += (desired - previous) * response;
      motion.time += dt * (previous + motion.speed) / 2;
    }
    return poseAt(motion.time);
  }

  function drawArtwork(progress, target, delta, still) {
    const ink = palettes[root.dataset.theme];
    const onCover = progress < .84;
    // Dim promptly as text enters, then recover more gently on the way back.
    const copyTarget = smooth((target - .42) / .34);
    const fade = copyTarget > copyPresence ? 45 : 13;
    copyPresence = still ? copyTarget : mix(copyPresence, copyTarget, 1 - Math.exp(-delta * fade));
    const reading = copyPresence * (1 - smooth((progress - .46) / .32));
    const textInk = .05 + .115 * smooth((progress - .15) / .16);
    if (onCover) shapePath();
    if (progress > 0) moveField(delta, still);
    const round = smooth((progress - .065) / .215);
    const network = smooth((progress - .8) / .18);
    const web = network ? webInks(ink) : ink;
    if (network) {
      drawConnections(network, web);
      // A routed elbow can cross text even when both ends are clear.
      for (const b of boxes) {
        if (b.bottom < offset || b.top > offset + height) continue;
        context.clearRect(b.left - 3, b.top - offset - 3, b.right - b.left + 6, b.bottom - b.top + 6);
      }
    }
    const outline = 1 - smooth((progress - .08) / .26);
    if (outline) {
      context.lineWidth = Math.max(.9, size / 345) * outline;
      context.strokeStyle = root.dataset.theme === 'dark' ? '#111210' : '#faf9f4';
    }
    const expand = smooth((progress - .06) / .51);
    const sx = width * .96 / Math.max(1, size);
    const sy = height / Math.max(1, size);
    const layers = onCover ? orderedSlices.sort((a, b) => a.z - b.z) : slices;
    for (const p of layers) {
      const dest = p.destination;
      if (!onCover && !dest) continue;
      let x = dest?.x ?? p.u * width;
      let y = dest?.y ?? p.v * height;
      let r = radius;
      const rest = dest ? dest.space * (.065 + .84 * dest.energy) : 0;
      let alpha = .18;
      if (onCover) {
        const delay = .04 * (1 + Math.sin(3 * turn * p.i / slices.length));
        const separate = smooth((progress - delay * .72) / .36);
        const release = smooth((progress - .16 - delay) / .59);
        x = mix(p.x + expand * (width / 2 - centerX + (p.x - centerX) * (sx - 1)), x, release);
        y = mix(p.y + expand * (height / 2 - centerY + (p.y - centerY) * (sy - 1)), y, release);
        r = mix(p.radius, r, separate) * (dest ? 1 : 1 - release);
        alpha = mix(1, .18, smooth((progress - .12) / .4));
      }
      if (dest) alpha = mix(alpha, rest, smooth((progress - .58) / .23));
      // Trace each band from a round seed into its full ribbon. Keep the
      // very same slices, order and path when the visitor starts scrolling.
      let rounding = round;
      if (opening < 1) {
        const index = p.i % 36;
        const age = opening - .54 * index / 35 - .018 * p.band;
        if (index && age <= 0) continue;
        const grown = smooth(age / .4);
        r *= .27 + .73 * grown;
        if (index) alpha *= smooth(age / .075);
        rounding = mix(1, round, grown);
      }
      // On a fast flick the text can arrive first. Keep the moving colours
      // visible in open space without printing a heavy ribbon over the copy.
      if (reading > .001) alpha *= mix(1, mix(textInk, .66, spaceAt(x, y + offset, r)), reading);
      if (r < .22) continue;
      const junction = dest ? dest.ring * network : 0;
      if (network && dest) {
        r *= 1 + (.68 + .8 * style.research + .36 * style.experience) * junction +
          .4 * dest.energy;
        if (alpha < .008) continue;
        // Knock the wire out of the centre of each port or milestone.
        context.globalAlpha = network;
        context.globalCompositeOperation = 'destination-out';
        context.beginPath();
        context.arc(x, y, r, 0, turn);
        context.fill();
        context.globalCompositeOperation = 'source-over';
      }
      context.globalAlpha = Math.min(1, alpha);
      context.beginPath();
      if (rounding < 1) {
        context.ellipse(x, y, r, r * mix(p.ratio, 1, rounding), p.angle, 0, turn);
      } else {
        const port = junction ? style.projects : 0;
        if (port) context.roundRect(x - r, y - r, 2 * r, 2 * r, r * (1 - .73 * port));
        else context.arc(x, y, r, 0, turn);
        if (junction) {
          const inner = junction * (r - 1.45);
          context.moveTo(x + inner, y);
          context.arc(x, y, inner, 0, turn, true);
        }
      }
      context.fillStyle = web[p.band];
      context.fill('evenodd');
      if (junction && style.research) {
        context.beginPath();
        context.arc(x, y, r * .35 * style.research, 0, turn);
        context.fill();
      }
      if (outline) context.stroke();
    }
    context.globalAlpha = 1;
  }

  function measureArt() {
    const rect = artwork.getBoundingClientRect();
    centerX = rect.left + rect.width / 2;
    centerY = parseFloat(welcome.style.getPropertyValue('--welcome-header')) + artwork.offsetTop + rect.height / 2;
    size = rect.width;
    measureCopy();
    schedule();
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    makeField();
    measureArt();
  }

  function draw(now) {
    frame = 0;
    const target = Number(welcome.style.getPropertyValue('--welcome-progress') || 0);
    const still = paused || reduced.matches;
    if (!still && !target && !artProgress && opening === 1 && lastFrame && now - lastFrame < 14) {
      schedule();
      return;
    }
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .065) : 1 / 60;
    lastFrame = now;
    if (!still) elapsed += delta;
    artProgress = followArtwork(target, delta, still);
    if (opening < 1) {
      const intro = Math.min(1, elapsed / 1.06);
      opening = still ? 1 : Math.max(opening, mix(intro, 1, smooth(artProgress / .18)));
    }
    const follow = still ? 1 : 1 - Math.exp(-delta * 6);
    const x = (pointer.x - centerX) / (size * .5 || 1);
    const y = (pointer.y - centerY) / (size * .5 || 1);
    const proximity = still ? 0 : 1 - smooth(Math.hypot(x, y) - .65);
    hoverX += (x * proximity - hoverX) * follow;
    hoverY += (y * proximity - hoverY) * follow;
    for (let i = 0; i < weights.length; i++) {
      weights[i] += (Number(i === selected) - weights[i]) * follow;
    }
    context.clearRect(0, 0, width, height);
    drawArtwork(artProgress, target, delta, still);
    if (!still) schedule();
  }

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = lastFrame = 0;
  }
  function selectShape(index) {
    selected = index;
    choices.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    schedule();
  }
  function motionChanged() {
    pause.hidden = reduced.matches;
    root.toggleAttribute('data-paused', paused || reduced.matches);
    pause.title = paused ? pause.dataset.resume : pause.getAttribute('aria-label');
    schedule();
  }
  choices.forEach((button, i) => button.addEventListener('click', () => selectShape(i)));
  artwork.addEventListener('click', () => selectShape((selected + 1) % choices.length));
  pause.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-pressed', String(paused));
    motionChanged();
  });
  window.addEventListener('resize', resize, { passive: true });
  welcome.addEventListener('artlayout', measureArt);
  welcome.addEventListener('artprogress', event => {
    offset = event.detail.offset;
    chapter = event.detail.chapterPosition;
    sections.forEach((name, index) => {
      style[name] = Math.max(0, 1 - Math.abs(chapter - index));
    });
    schedule();
  });
  if ('ResizeObserver' in window) new ResizeObserver(measureCopy).observe(welcome.parentElement);
  welcome.addEventListener('artpointer', ({ detail }) => {
    pointer.x = detail?.x ?? -1000;
    pointer.y = detail?.y ?? -1000;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  reduced.addEventListener('change', motionChanged);
  new MutationObserver(schedule).observe(root, { attributeFilter: ['data-theme'] });
  motionChanged();
  resize();
})();
