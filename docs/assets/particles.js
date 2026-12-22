(() => {
  const canvas = document.querySelector('.ambient-particles');
  const context = canvas.getContext('2d');
  if (!context) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const welcomeStage = document.querySelector('.welcome-stage');
  const pointer = { x: -1000, y: -1000 };
  const edge = 24;
  const turn = Math.PI * 2;
  const ribbonWidth = .29;
  let palette;
  let width = 0;
  let height = 0;
  let particles = [];
  let linkParticles = [];
  let frame = 0;
  let lastFrame = 0;
  let elapsed = 0;
  let dispersed = scrollProgress(particleScroll());

  function particleScroll() {
    return Math.max(0, window.scrollY - Number(welcomeStage.dataset.welcomeThreshold || 0));
  }

  function scrollProgress(offset) {
    const progress = Math.min(1, offset / 490);
    return progress * progress * (3 - 2 * progress);
  }

  function refreshPalette() {
    const style = getComputedStyle(canvas);
    palette = [style.color, style.borderTopColor, style.outlineColor];
  }

  function ribbonAnchors() {
    const count = width < 620 ? 315 : 760;

    // Two turns cover both sides of the half-twisted cross-section.
    return Array.from({ length: count }, () => ({
      angle: Math.random() * 2 * turn,
      cross: Math.random() * ribbonWidth,
      speed: .075 + Math.random() * .23,
    }));
  }

  function projectRibbon(angle, cross, view) {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const height = 1.2;
    const separation = .57;
    const cosSquared = cos * cos;
    const curve = 1 + cosSquared;
    const centerX = sin / curve;
    const centerY = height * sin * cos / curve;

    // The two passes through the center share a screen position but sit at
    // different depths. Rotating the cross-section by half a turn joins the strip.
    const dx = cos * (3 - cosSquared) / (curve * curve);
    const dy = height * (3 * cosSquared - 1) / (curve * curve);
    const dz = -separation * sin;
    const planarLength = Math.hypot(dx, dy);
    const tangentLength = Math.hypot(planarLength, dz);
    const normalX = -dy / planarLength;
    const normalY = dx / planarLength;
    const halfTwist = angle / 2 + view.twist;
    const across = cross * Math.cos(halfTwist);
    const binormal = cross * Math.sin(halfTwist);
    const tangentZ = dz / tangentLength;
    const x = centerX + across * normalX - binormal * tangentZ * normalY;
    const y = centerY + across * normalY + binormal * tangentZ * normalX;
    const depth = separation * cos + binormal * planarLength / tangentLength;
    const perspective = view.size / (1 - depth * .14);
    const underpass = cos < 0 ? Math.max(0, 1 - Math.abs(centerX) / .22) : 0;

    return {
      x: view.x + perspective * (x * view.cosRoll - y * view.sinRoll),
      y: view.y + perspective * .78 * (x * view.sinRoll + y * view.cosRoll),
      depth,
      underpass,
    };
  }

  function createParticle(anchor) {
    return {
      anchor,
      x: 0,
      y: 0,
      track: Math.random() * height,
      offset: Math.random(),
      phase: Math.random() * Math.PI * 2,
      deflectionX: 0,
      deflectionY: 0,
      speed: 4.5 + Math.random() * 11.5,
      radius: .65 + Math.random() * .76,
      alpha: .13 + Math.random() * .19,
      color: Math.floor(Math.random() * palette.length),
    };
  }

  function resize() {
    if (reducedMotion.matches) return;

    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    refreshPalette();

    const count = Math.min(205, Math.max(58, Math.round(width * height / 7000)));
    particles = ribbonAnchors().map(createParticle).concat(
      Array.from({ length: count }, () => createParticle()),
    );
    const linkStride = width < 620 ? 12 : 13;
    linkParticles = particles.filter((_, index) => index % linkStride === 0);
    schedule();
  }

  function draw(now) {
    frame = 0;
    if (lastFrame && now - lastFrame < 29) {
      schedule();
      return;
    }

    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .07) : 0;
    lastFrame = now;
    const offset = particleScroll();
    dispersed += (scrollProgress(offset) - dispersed) * (1 - Math.exp(-9 * delta));
    elapsed += delta * (.6 + .4 * dispersed);
    const roll = -.075 + Math.sin(elapsed * .1) * .06;
    const compact = width < 620;
    const topScale = 1 + (compact ? .14 : .26) * (1 - dispersed) ** 2;
    const welcomeCover = 1 - Number(welcomeStage.style.getPropertyValue('--welcome-progress') || 1);
    const view = {
      x: width * (.5 - .015 * welcomeCover),
      y: Math.min(height * .37, compact ? 246 : 290) * (1 - welcomeCover)
        + height * .715 * welcomeCover
        - (offset * welcomeCover + Math.max(0, window.scrollY) * (1 - welcomeCover)) * .37,
      size: Math.min(Math.min(width * .34, height * .27, 245) * topScale, width * .385),
      twist: .25 + Math.sin(elapsed * .12) * .19,
      sinRoll: Math.sin(roll),
      cosRoll: Math.cos(roll),
      repelEase: 1 - Math.exp(-delta * 15),
      settleEase: 1 - Math.exp(-delta * 6),
    };
    context.clearRect(0, 0, width, height);
    for (const particle of particles) drawParticle(particle, view);
    drawLinks();
    schedule();
  }

  function drawParticle(particle, view) {
    const trackWidth = width + edge * 2;
    const drift = (particle.offset * trackWidth + elapsed * particle.speed) % trackWidth;
    const phase = elapsed * .35 + particle.phase;
    const flowX = drift - edge;
    const flowY = particle.track + Math.sin(phase) * 20;
    const { anchor } = particle;
    let x = flowX;
    let y = flowY;
    let radius = particle.radius;
    let opacity = particle.alpha;
    if (anchor && dispersed < .995) {
      const angle = anchor.angle + elapsed * anchor.speed + Math.sin(phase) * .14;
      const room = Math.min(anchor.cross, ribbonWidth - anchor.cross);
      const across = anchor.cross + Math.cos(phase * .7) * room * .14;
      const ribbon = projectRibbon(angle, across, view);
      x = ribbon.x + (flowX - ribbon.x) * dispersed;
      y = ribbon.y + (flowY - ribbon.y) * dispersed;
      radius *= 1 + Math.max(0, ribbon.depth) * .35 * (1 - dispersed);
      opacity += (.36 + ribbon.depth * .25) * (1 - dispersed);
      opacity *= 1 - .91 * Math.sqrt(ribbon.underpass) * (1 - dispersed);
    }

    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const distance = Math.hypot(dx, dy);
    const radiusOfInfluence = 142;
    const falloff = Math.max(0, 1 - distance / radiusOfInfluence);
    const push = 66 * falloff ** 1.45;
    const ease = falloff > 0 ? view.repelEase : view.settleEase;
    const directionX = distance > 0 ? dx / distance : Math.cos(particle.phase);
    const directionY = distance > 0 ? dy / distance : Math.sin(particle.phase);
    particle.deflectionX += (directionX * push - particle.deflectionX) * ease;
    particle.deflectionY += (directionY * push - particle.deflectionY) * ease;
    x += particle.deflectionX;
    y += particle.deflectionY;
    particle.x = x;
    particle.y = y;

    context.fillStyle = palette[particle.color];
    context.globalAlpha = opacity;
    context.beginPath();
    context.arc(x, y, radius, 0, turn);
    context.fill();
  }

  function drawLinks() {
    const compact = width < 620;
    const linkDistance = compact ? 42 + 44 * dispersed : 46 + 66 * dispersed;
    const minDistanceSquared = (linkDistance * .18) ** 2;
    const maxDistanceSquared = linkDistance ** 2;
    const preferredDistanceSquared = (linkDistance * .64) ** 2;
    const maxLinks = 3;
    const points = linkParticles.filter(({ x, y }) =>
      x >= -edge && x <= width + edge && y >= -edge && y <= height + edge);
    const links = points.map(() => []);

    for (let index = 0; index < points.length; index++) {
      const slots = maxLinks - links[index].length;
      if (!slots) continue;

      const point = points[index];
      const nearby = [];
      for (let neighbor = index + 1; neighbor < points.length; neighbor++) {
        if (links[neighbor].length >= maxLinks) continue;
        const next = points[neighbor];
        const distanceSquared = (point.x - next.x) ** 2 + (point.y - next.y) ** 2;
        if (distanceSquared > minDistanceSquared && distanceSquared < maxDistanceSquared) {
          const score = Math.abs(distanceSquared - preferredDistanceSquared);
          nearby.push({ neighbor, distanceSquared, score });
        }
      }

      nearby.sort((first, second) => first.score - second.score);
      for (const { neighbor, distanceSquared } of nearby.slice(0, slots)) {
        const distance = Math.sqrt(distanceSquared);
        links[index].push({ neighbor, distance });
        links[neighbor].push({ neighbor: index, distance });
      }
    }

    context.strokeStyle = palette[1];
    context.lineWidth = .78;
    const visited = new Set();
    for (let index = 0; index < points.length; index++) {
      if (visited.has(index) || !links[index].length) continue;

      const group = [index];
      visited.add(index);
      for (const member of group) {
        for (const { neighbor } of links[member]) {
          if (visited.has(neighbor)) continue;
          group.push(neighbor);
          visited.add(neighbor);
        }
      }
      if (group.length < 4) continue;

      const xs = group.map((member) => points[member].x);
      const ys = group.map((member) => points[member].y);
      const span = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      const spread = Math.min(1, Math.max(0, (span / linkDistance - .85) / .65));
      const presence = spread * Math.min(1, (group.length - 3) / 3);
      if (!presence) continue;

      for (const member of group) {
        for (const { neighbor, distance } of links[member]) {
          if (neighbor > member) {
            drawLink(points[member], points[neighbor], distance / linkDistance, presence);
          }
        }
      }
    }
  }

  function drawLink(point, next, relativeDistance, presence) {
    const midpointX = (point.x + next.x) / 2;
    const midpointY = (point.y + next.y) / 2;
    const pointerDistance = Math.hypot(midpointX - pointer.x, midpointY - pointer.y);
    const proximity = Math.max(0, 1 - pointerDistance / 150);
    const baseOpacity = .11 + .20 * dispersed;
    const falloff = (1 - relativeDistance) ** .72;
    context.globalAlpha = (baseOpacity + .15 * proximity) * falloff * presence;
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineTo(next.x, next.y);
    context.stroke();
  }

  function schedule() {
    if (!frame && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(draw);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
  }

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }, { passive: true });
  root.addEventListener('pointerleave', () => {
    pointer.x = -1000;
    pointer.y = -1000;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) stop();
    else resize();
  });
  new MutationObserver(refreshPalette).observe(root, { attributeFilter: ['data-theme'] });
  resize();
})();
