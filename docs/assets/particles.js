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
  let compact = false, obscured = false;
  let lastInkRect = null, pendingResize = 0;
  let lastWebOffset = -1, lastWebTheme, dirtyWeb = true;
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
      baseSin: Math.sin(turn*i/144), baseCos: Math.cos(turn*i/144),
      phaseDelay: .04*(1 + Math.sin(3*turn*i/144)),
      u: (.5 + .754877666 * rank + .026 * Math.sin(39 * rank)) % 1,
      v: (.5 + .569840291 * rank + .028 * Math.cos(17 * rank)) % 1,
    };
  });
  const orderedSlices = slices.slice();
  let width, height, centerX, centerY, size, radius;
  let field = [], edges = [];
  let reach, headerHeight;
  let chapter = 0, web, webTheme, webPosition;
  let offset = Math.max(0, scrollY - Number(welcome.style.getPropertyValue('--release-at')));
  let frame = 0, lastFrame = 0, elapsed = 0, selected = 0;
  const startsOnCover = welcome.hasAttribute('data-opening');
  let opening = startsOnCover ? 0 : 1;
  let artProgress = Number(welcome.style.getPropertyValue('--welcome-progress'));
  let artVelocity = 0;
  let copyPresence = smooth((artProgress - .42) / .34);
  let paused = false, hoverX = 0, hoverY = 0;
  artwork.hidden = controls.hidden = false;

  // A shared parameter keeps the surfaces continuous even when a new choice
  // interrupts a morph. Depth orders overlapping slices, never their shading.
  function shapePath(needTangent) {
    const [a, b, c] = weights;
    const rotation = -.26 + .115 * Math.sin(elapsed * .34) + hoverX * .32 +
      b * .44 * Math.sin(elapsed * .19);
    const tilt = .18 * Math.sin(elapsed * .5) + hoverY * .55;
    const cr = Math.cos(rotation), sr = Math.sin(rotation);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const unit = size / 7.65;
    // Rotate the precomputed unit circle once per frame. Double-angle
    // identities give the same 2nd, 3rd and 5th harmonics for all three shapes.
    const phase = elapsed * .036 * turn;
    const cosPhase = Math.cos(phase), sinPhase = Math.sin(phase);
    const rCos = Math.cos(elapsed * .56), rSin = Math.sin(elapsed * .56);
    const aCos = Math.cos(elapsed * .29), aSin = Math.sin(elapsed * .29);
    for (const p of slices) {
      const s = p.baseSin * cosPhase - p.baseCos * sinPhase;
      const k = p.baseCos * cosPhase + p.baseSin * sinPhase;
      const s2 = 2*s*k, k2 = 2*k*k-1;
      const s3 = s2*k + k2*s, k3 = k2*k - s2*s;
      const k5 = k3*k2-s3*s2, s5 = s3*k2+k3*s2;
      const radius = 2.36 + .59 * k5;
      const x = a * (s + 2*s2) + b * radius * s + c * 3.12 * s;
      const y = a * (k - 2*k2 + .4) - b * radius * k + c * 1.66 * s2;
      const z = -a * s3 + b * s5 * .36 + c * k;
      const v = y * ct + z * st;
      p.x = centerX + unit * (x * cr - v * sr);
      p.y = centerY + unit * (v * cr + x * sr);
      p.z = z * ct - y * st;
      p.radius = unit * (.68 + .1 * (k3*rCos-s3*rSin) + .082 * z - .07 * b);
      p.ratio = .53 + .245 * (k3*aCos+s3*aSin) + .05 * hoverX;
    }
    if (!needTangent) return;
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
        hover: 0, energy: 0, edges: [], ring: 0,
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

  // Cache one low-resolution opacity mask in page coordinates. Each cell
  // uses the strongest coverage, so neighbouring blocks never stack.
  const main = welcome.parentElement;
  const hero = welcome.querySelector('.hero');
  const mask = document.createElement('canvas');
  const brush = mask.getContext('2d');
  let cell = 5;
  const maskStrength = .75;
  let maskLeft = 0, maskDirty = true;

  let maskTimeout = 0, maskJob = 0, maskReady = false;
  function invalidateMask() {
    maskDirty = true;
    if (maskJob) { window.cancelIdleCallback?.(maskJob); maskJob = 0; }
    clearTimeout(maskTimeout);
    if (!compact) { schedule(); return; }
    // Do not rasterise the whole page mask while an accordion is changing
    // its layout. Keep the previous one while the new geometry settles.
    const prepare = () => {
      maskJob = 0;
      if (!maskDirty || !compact || !width || document.hidden) return;
      measureCopy();
      dirtyWeb = true;
      schedule();
    };
    maskTimeout = setTimeout(() => {
      if ('requestIdleCallback' in window) maskJob = requestIdleCallback(prepare,{timeout:260});
      else prepare();
    }, maskReady ? 105 : 18);
  }

  function measureCopy() {
    cell = compact ? 7 : 5;
    // Keep a long, soft falloff around text even in a narrow viewport.
    const feather = Math.round(Math.max(60, Math.min(88, width * .065)));
    const release = Number(welcome.style.getPropertyValue('--release-at'));
    maskLeft = main.offsetLeft - feather;
    const columns = Math.ceil((main.offsetWidth + 2 * feather) / cell);
    const rows = Math.ceil((main.offsetHeight - release + headerHeight + feather) / cell);
    if (mask.width !== columns) mask.width = columns;
    if (mask.height !== rows) mask.height = rows;
    const image = brush.createImageData(mask.width, mask.height);
    for (const element of main.querySelectorAll(
      'h1,h2,h3,.profile-links,.introduction,.timeline-meta,.education-copy,.timeline-identity,' +
      '.entry > p,.entry-link,.project-copy > p,.work-heading > p,.work-copy > *,.entry-identity,' +
      '.sketch-list,.sketch-reader,.ui-compact,.sketch-controls,summary,details[open] .publication-abstract,details[open] .project-modules > div'
    )) {
      if (!element.offsetWidth || !element.offsetHeight) continue;
      // Use the resting layout, independent of entrance transforms.
      const parent = hero.contains(element) ? hero : main;
      let left = feather, top = headerHeight - (parent === hero ? 0 : release);
      for (let el = element; el && el !== parent; el = el.offsetParent) {
        left += el.offsetLeft;
        top += el.offsetTop;
      }
      const right = left + element.offsetWidth, bottom = top + element.offsetHeight;
      const x0 = Math.max(0, Math.floor((left - feather) / cell));
      const x1 = Math.min(mask.width, (right + feather) / cell);
      const y0 = Math.max(0, Math.floor((top - feather) / cell));
      const y1 = Math.min(mask.height, (bottom + feather) / cell);
      for (let row = y0; row < y1; row++) {
        const y = (row + .5) * cell;
        const dy = Math.max(0, top - y, y - bottom);
        for (let col = x0; col < x1; col++) {
          const x = (col + .5) * cell;
          const dx = Math.max(0, left - x, x - right);
          const i = (row * mask.width + col) * 4 + 3;
          const coverage = 1 - smooth(Math.sqrt(dx * dx + dy * dy) / feather);
          image.data[i] = Math.max(image.data[i], 255 * coverage);
        }
      }
    }
    brush.putImageData(image, 0, 0);
    maskDirty = false;
    maskReady = true;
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
      p.target = direct;
      if (direct <= .015) continue;
      if (!first || direct > first.target) {
        second = first;
        first = p;
      } else if (!second || direct > second.target) second = p;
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
      const selected = (p === first || p === second) ? Math.sqrt(p.target) : 0;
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
      context.globalAlpha = reveal * ((printed ? .055 : 0) + energy * .48);
      context.strokeStyle = web[a.band];
      traceEdge(a, b);
    }
    if (pointer.y <= headerHeight) return;
    for (const p of field) {
      if (p.thread < .01) continue;
      const length = Math.hypot(pointer.x - p.x, pointer.y - p.y);
      context.globalAlpha = reveal * p.thread * .62 * smooth(1.5 - length / reach);
      context.strokeStyle = web[p.band];
      traceEdge(pointer, p);
    }
  }

  // Follow the scroll target in the same coordinates used for drawing.
  // A single soft speed limit gives the opening loops room to unfold.
  function followArtwork(target, delta, still) {
    if (still || (!startsOnCover && !root.hasAttribute('data-ready')) ||
        (Math.abs(target - artProgress) < .00002 && Math.abs(artVelocity) < .0003)) {
      artVelocity = 0;
      return target;
    }

    let position = artProgress;
    const steps = Math.max(1, Math.ceil(delta * 120));
    const dt = delta / steps;
    const response = 1 - Math.exp(-dt / .022);
    for (let i = 0; i < steps; i++) {
      const offset = (position - .31) / .24;
      const limit = 1 / (.5 + 1.4 * Math.exp(-offset * offset));
      // Small gestures track the finger. Keep the current velocity even
      // when the gesture reverses so the circles turn around smoothly.
      const desired = limit * Math.tanh((target - position) / (.1 * limit));
      const previous = artVelocity;
      artVelocity += (desired - previous) * response;
      position += dt * (previous + artVelocity) / 2;
    }
    return position;
  }

  function drawArtwork(progress, target, delta, still) {
    const ink = palettes[root.dataset.theme];
    const onCover = progress < .84;
    // On a fast flick, fade the whole ribbon evenly as the intro arrives.
    const copyTarget = smooth((target - .42) / .34);
    const fade = copyTarget > copyPresence ? 45 : 13;
    copyPresence = still ? copyTarget : mix(copyPresence, copyTarget, 1 - Math.exp(-delta * fade));
    const reading = copyPresence * (1 - smooth((progress - .46) / .32));
    const ribbonOpacity = mix(1, .15 + .51 * smooth((progress - .1) / .3), reading);
    if (onCover) shapePath(progress < .28);
    if (progress > 0) moveField(delta, still);
    const round = smooth((progress - .065) / .215);
    const network = smooth((progress - .8) / .18);
    const web = network ? webInks(ink) : ink;
    if (network) drawConnections(network, web);
    const outline = 1 - smooth((progress - .08) / .26);
    if (outline) {
      context.lineWidth = Math.max(.9, size / 345) * outline;
      context.strokeStyle = root.dataset.theme === 'dark' ? '#111210' : '#faf9f4';
    }
    const expand = smooth((progress - .06) / .51);
    const spread = smooth((opening - .045) / .67);
    const sx = width * .96 / Math.max(1, size);
    const sy = height / Math.max(1, size);
    // With the outline gone, every slice is a small separated circle.
    // Avoid sorting the same 144 depths at the dispersed end.
    if (onCover && (!compact || progress < .44)) orderedSlices.sort((a, b) => a.z - b.z);
    const layers = onCover ? orderedSlices : slices;
    const singleAlpha = mix(1,.18,smooth((progress-.12)/.4));
    const settle = smooth((progress-.58)/.23);
    if (network && compact) {
      // Clear all junctions in one composite operation.
      context.globalCompositeOperation = 'destination-out';
      context.globalAlpha = network;
      context.beginPath();
      for (const point of field) {
        const r = radius * (1 + (.68 + .8 * style.research + .36 * style.experience) *
          point.ring * network + .4 * point.energy);
        context.moveTo(point.x + r, point.y);
        context.arc(point.x,point.y,r,0,turn);
      }
      context.fill();
      context.globalCompositeOperation = 'source-over';
    }
    for (const p of layers) {
      const dest = p.destination;
      if (!onCover && !dest) continue;
      let x = dest?.x ?? p.u * width;
      let y = dest?.y ?? p.v * height;
      let r = radius;
      let alpha = .18;
      if (onCover) {
        const delay = p.phaseDelay;
        const separate = smooth((progress - delay * .72) / .36);
        const release = smooth((progress - .16 - delay) / .59);
        x = mix(p.x + expand * (width / 2 - centerX + (p.x - centerX) * (sx - 1)), x, release);
        y = mix(p.y + expand * (height / 2 - centerY + (p.y - centerY) * (sy - 1)), y, release);
        r = mix(p.radius, r, separate) * (dest ? 1 : 1 - release);
        alpha = singleAlpha;
      }
      if (dest) alpha = mix(alpha, .065 + .84 * dest.energy, settle);
      // Open four seeds into their respective ribbons. The same points
      // continue along the scroll path if the visitor moves immediately.
      let rounding = round;
      if (opening < 1) {
        const index = p.i % 36;
        const age = opening - .16 - .48 * index / 35 - .015 * p.band;
        if (index && age <= 0) continue;
        const angle = (p.band % 2 ? 1 : -1) * (p.band < 2 ? 1 : 3) * turn / 8 - .8 * (1 - spread);
        x = mix(centerX + size * .047 * Math.cos(angle), x, spread);
        y = mix(centerY + size * .047 * Math.sin(angle), y, spread);
        const grown = smooth(age / .31);
        r = mix(size * .026, r, grown);
        if (index) alpha *= smooth(age / .08);
        rounding = mix(1, round, grown);
      }
      alpha *= ribbonOpacity;
      if (r < .22) continue;
      const junction = dest ? dest.ring * network : 0;
      if (network && dest) {
        r *= 1 + (.68 + .8 * style.research + .36 * style.experience) * junction +
          .4 * dest.energy;
        // Knock the wire out of the centre of each port or milestone.
        if (!compact) {
          context.globalAlpha = network;
          context.globalCompositeOperation = 'destination-out';
          context.beginPath();
          context.arc(x, y, r, 0, turn);
          context.fill();
          context.globalCompositeOperation = 'source-over';
        }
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
    // Fade the finished drawing once so even a line crossing several
    // paragraphs stays sharp and continuous.
    if (copyPresence > .001 && (!compact || maskReady)) {
      if (maskDirty && !compact) measureCopy();
      context.globalCompositeOperation = 'destination-out';
      context.globalAlpha = maskStrength * copyPresence;
      context.drawImage(mask, 0, offset / cell, mask.width, height / cell,
        maskLeft, 0, mask.width * cell, height);
      context.globalCompositeOperation = 'source-over';
    }
    context.globalAlpha = 1;
  }

  function measureArt() {
    const rect = artwork.getBoundingClientRect();
    headerHeight = parseFloat(welcome.style.getPropertyValue('--welcome-header'));
    centerX = rect.left + rect.width / 2;
    centerY = headerHeight + artwork.offsetTop + rect.height / 2;
    size = rect.width;
    invalidateMask();
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const phone = bounds.width <= 780;
    const scale = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
    const nextW = Math.round(bounds.width * scale), nextH = Math.round(bounds.height * scale);
    if (width === bounds.width && height === bounds.height && compact === phone &&
        canvas.width === nextW && canvas.height === nextH) return;
    width = bounds.width; height = bounds.height; compact = phone;
    dirtyWeb = true; lastInkRect = null; maskReady = false;
    if (canvas.width !== nextW) canvas.width = nextW;
    if (canvas.height !== nextH) canvas.height = nextH;
    context.setTransform(nextW/width, 0, 0, nextH/height, 0, 0);
    makeField();
    measureArt();
    schedule();
  }
  function scheduleResize() {
    if (!pendingResize) pendingResize = requestAnimationFrame(() => {
      pendingResize = 0; resize();
    });
  }

  function draw(now) {
    frame = 0;
    const target = Number(welcome.style.getPropertyValue('--welcome-progress') || 0);
    const still = paused || reduced.matches;
    // Only idle, fully dispersed dots may refresh at a lower cadence.
    // A gesture, theme change or a moving cover always gets the next frame.
    const ink = root.dataset.theme;
    if (!dirtyWeb && !still && artProgress === 1 && target === 1 &&
        lastWebOffset === offset && lastWebTheme === ink &&
        lastFrame && now-lastFrame < 31) { schedule();return; }
    dirtyWeb = false; lastWebTheme = ink; lastWebOffset = offset;
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .065) : 1 / 60;
    lastFrame = now;
    const running = !still && welcome.dataset.opening !== 'pending';
    if (running) elapsed += delta;
    artProgress = followArtwork(target, delta, still);
    if (opening < 1) {
      // If scrolling starts during the entrance, advance the clock without
      // jumping to a new pose or freezing when the gesture reverses.
      const rate = 1 + 3 * smooth(artProgress / .18);
      if (still) opening = 1;
      else if (running) opening = Math.min(1, opening + delta * rate / 1.12);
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
    if (lastInkRect) context.clearRect(lastInkRect.x,lastInkRect.y,lastInkRect.side,lastInkRect.side);
    else context.clearRect(0,0,width,height);
    if (compact && artProgress === 0 && copyPresence <= .001) {
      const margin = Math.ceil(.61*size+3);
      if (!lastInkRect) lastInkRect = {};
      lastInkRect.x = Math.floor(centerX)-margin;
      lastInkRect.y = Math.floor(centerY)-margin;
      lastInkRect.side = 2*margin+2;
    } else lastInkRect = null;
    drawArtwork(artProgress, target, delta, still);
    if (!still) schedule();
  }

  function schedule() {
    if (!frame && !document.hidden && !obscured) frame = requestAnimationFrame(draw);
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
  window.addEventListener('resize', scheduleResize, { passive: true });
  welcome.addEventListener('artlayout', measureArt);
  welcome.addEventListener('artprogress', event => {
    offset = event.detail.offset;
    chapter = event.detail.chapterPosition;
    sections.forEach((name, index) => {
      style[name] = Math.max(0, 1 - Math.abs(chapter - index));
    });
    schedule();
  });
  if ('ResizeObserver' in window) new ResizeObserver(invalidateMask).observe(main);
  document.addEventListener('toggle', event => {
    if (event.target.matches('details')) invalidateMask();
    if (event.target.matches('dialog')) {
      obscured = Boolean(document.querySelector('dialog[open]'));
      if (obscured) stop();
      else { if (maskDirty) invalidateMask(); schedule(); }
    }
  }, true);
  welcome.addEventListener('artpointer', ({ detail }) => {
    // Track live gestures at display speed. At rest the network drifts
    // only a fraction of a pixel between two 30 Hz frames.
    if (detail || pointer.y > headerHeight) dirtyWeb = true;
    pointer.x = detail?.x ?? -1000;
    pointer.y = detail?.y ?? -1000;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else { if (maskDirty) invalidateMask(); schedule(); }
  });
  reduced.addEventListener('change', motionChanged);
  new MutationObserver(schedule).observe(root, { attributeFilter: ['data-theme'] });
  motionChanged();
  resize();
})();
