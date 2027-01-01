const header = document.querySelector('.site-header');
const progress = header.querySelector('.reading-progress span');
const headerBar = header.querySelector('.header-bar');
const indexScroller = header.querySelector('.site-links');
const links = Array.from(indexScroller.querySelectorAll('a'), (link) => {
  const section = document.getElementById(link.hash.slice(1));
  return { link, section };
});
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const themeToggle = header.querySelector('.theme-toggle');
const languageLink = header.querySelector('a.locale-switch, .locale-switch a');
const languagePage = new URL(languageLink.href);
const themeColor = document.querySelector('meta[name="theme-color"]');
const root = document.documentElement;
const welcomeStage = document.querySelector('.welcome-stage');
const hero = welcomeStage.querySelector('.hero');
const welcomeName = hero.querySelector('h1');
const welcomeProfile = hero.querySelector('.hero-profile');
const introduction = hero.querySelector('.introduction');
const sketches = document.getElementById('sketches');
const phoneNav = matchMedia('(max-width: 780px)');
const compactLayout = () => phoneNav.matches;
const stableViewport = document.createElement('span');
stableViewport.className = 'stable-viewport';
stableViewport.setAttribute('aria-hidden', 'true');
document.body.append(stableViewport);
const educationMarks = Array.from(hero.querySelectorAll('.education-timeline .timeline-identity'));

function syncThemeControls() {
  const dark = root.dataset.theme === 'dark';
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeColor.content = getComputedStyle(document.body).backgroundColor;
}

function applyTheme(theme) {
  root.dataset.theme = theme;
  try {
    localStorage.setItem('homepage-theme', theme);
  } catch {}
  syncThemeControls();
}

themeToggle.addEventListener('click', () => {
  const theme = themeToggle.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
  if (motionPreference.matches || !document.startViewTransition) {
    applyTheme(theme);
    return;
  }
  const { x, y, width, height } = themeToggle.getBoundingClientRect();
  root.style.setProperty('--theme-x', x + width / 2 + 'px');
  root.style.setProperty('--theme-y', y + height / 2 + 'px');
  root.classList.add('is-switching');
  document.startViewTransition(() => applyTheme(theme)).finished.finally(() => {
    root.classList.remove('is-switching');
  });
});

syncThemeControls();
themeToggle.hidden = false;

let frameId = 0;
let floating = false;
let headerFold = 0;
let readingFraction = 0;
let currentLink = null;
let chapterPosition = -1;
let welcomeTravel = 1;
let welcomeThreshold = 0;
let welcomeProgress = -1;
let welcomeReleaseAt = 0;
let welcomeDriftOffset = 0;
let openingAnimations = [];

const primaryName = welcomeName.querySelector('.hero-name');
const alternateName = welcomeName.querySelector('.hero-name-alternate');
const portrait = welcomeProfile.querySelector('.hero-portrait');
const contacts = welcomeProfile.querySelector('.profile-links');
const greeting = hero.querySelector('.welcome-greeting');
const artStage = hero.querySelector('.art-stage');
const isChinese = root.lang.startsWith('zh');

// All offsets refer to untransformed layout. Measuring a partially animated
// rectangle here would cause the portrait to jump on resize or font load.
function positionWelcomeItem(item, x, y, scale = 1) {
  item.style.setProperty('--welcome-x', x - item.offsetLeft + 'px');
  item.style.setProperty('--welcome-y', y - item.offsetTop + 'px');
  item.style.setProperty('--welcome-scale', scale - 1);
}

function measureWelcome() {
  welcomeStage.setAttribute('data-welcome-ready', '');
  const headerHeight = header.offsetHeight;
  const screen = compactLayout() ? stableViewport.offsetHeight || root.clientHeight : root.clientHeight;
  const viewportHeight = Math.max(1, screen - headerHeight);
  const width = hero.clientWidth;
  const compact = window.innerWidth <= 680;
  const stacked = compact && viewportHeight > 440;
  const footerY = viewportHeight - Math.min(72, Math.max(36, viewportHeight * .09));
  const available = Math.max(90, footerY - 24);
  welcomeThreshold = Math.round(Math.min(40, Math.max(22, viewportHeight * .045)));
  welcomeTravel = Math.round(Math.min(720, Math.max(275, viewportHeight * .76)));
  welcomeStage.style.setProperty('--welcome-header', headerHeight + 'px');
  welcomeStage.style.setProperty('--welcome-height', viewportHeight + 'px');
  welcomeStage.style.setProperty('--welcome-travel', welcomeTravel + 'px');
  welcomeStage.style.setProperty('--welcome-footer-top', footerY - 24 + 'px');
  welcomeReleaseAt = parseFloat(getComputedStyle(welcomeStage, '::after').blockSize) || welcomeTravel;
  welcomeStage.style.setProperty('--release-at', welcomeReleaseAt);

  const titleWidth = width * (stacked ? .97 : .48) * (isChinese ? .64 : 1);
  const titleScale = Math.min(titleWidth / primaryName.offsetWidth,
    available * (stacked ? .175 : .32) / primaryName.offsetHeight);
  const nameHeight = primaryName.offsetHeight * titleScale;
  const portraitSize = Math.max(38, Math.min(stacked ? 54 : 72, width * .085 + 20, available * .145));
  const rowHeight = Math.max(portraitSize, contacts.offsetHeight);
  const rowGap = Math.min(40, nameHeight * .27);
  const gutter = Math.max(10, Math.min(width * .022, 32));
  const greetingGap = Math.min(18, nameHeight * .095);
  const blockHeight = greeting.offsetHeight + greetingGap + nameHeight + rowGap + rowHeight;
  const artSize = Math.max(0, stacked
    ? Math.min(width * .98, available - blockHeight - 32)
    : Math.min(width * .49, available * .96));
  const blockY = stacked ? Math.max(6,(available - blockHeight - artSize) * .36) :
    Math.max(0,(available - blockHeight) * .49);
  const titleY = blockY + greeting.offsetHeight + greetingGap;
  const rowY = titleY + nameHeight + rowGap + rowHeight / 2;
  const left = stacked ? Math.max(0,(width - primaryName.offsetWidth * titleScale) / 2) : 0;
  const rowRoom = width * (stacked ? 1 : .515) - portraitSize - gutter * 2.25 - contacts.offsetWidth;
  const altScale = Math.min(isChinese ? 1.02 : 1.1,
    Math.max(.6, rowRoom / alternateName.offsetWidth),
    (rowHeight * (isChinese ? .53 : .48)) / alternateName.offsetHeight);
  const rowWidth = portraitSize + gutter * 2.25 + alternateName.offsetWidth * altScale + contacts.offsetWidth;
  const rowX = stacked ? (width - rowWidth) / 2 : 0;
  const artX = stacked ? (width - artSize) / 2 : width * .756 - artSize / 2;
  const artY = stacked ? (blockY + blockHeight + available - artSize) / 2 : (available - artSize) / 2;
  Object.assign(artStage.style, {
    left: artX + 'px', top: artY + 'px', width: artSize + 'px', height: artSize + 'px',
  });
  greeting.style.setProperty('--welcome-greeting-top', blockY + 'px');
  greeting.style.setProperty('--greeting-exit', Math.max(28, titleY - primaryName.offsetTop) + 'px');
  greeting.style.left = stacked ? (width - greeting.offsetWidth) / 2 + 'px' : '';
  positionWelcomeItem(primaryName, left - nameHeight * .035, titleY, titleScale);
  positionWelcomeItem(portrait, rowX, rowY - portraitSize / 2, portraitSize / portrait.offsetWidth);
  positionWelcomeItem(alternateName, rowX + portraitSize + gutter,
    rowY - alternateName.offsetHeight * altScale / 2, altScale);
  positionWelcomeItem(contacts, rowX + rowWidth - contacts.offsetWidth, rowY - contacts.offsetHeight / 2);
  welcomeStage.style.setProperty('--welcome-copy-y', Math.max(50, blockY + blockHeight - introduction.offsetTop) + 'px');

  let x = 0;
  for (const mark of educationMarks) {
    const row = mark.closest('.timeline-row');
    const logo = mark.querySelector('svg');
    const markX = row.offsetLeft + mark.offsetLeft;
    const markY = row.offsetTop + mark.offsetTop;
    const offsetX = compact ? (mark.offsetWidth - logo.clientWidth) / 2 : 0;
    const offsetY = compact ? logo.clientHeight / 2 : mark.offsetHeight / 2;
    mark.style.setProperty('--welcome-logo-x', x - markX - offsetX + 'px');
    mark.style.setProperty('--welcome-logo-y', footerY - markY - offsetY + 'px');
    x += compact ? logo.clientWidth + 13 : mark.offsetWidth + 27;
  }
  welcomeStage.dispatchEvent(new Event('artlayout'));
  scheduleReadingPosition();
}

function smoothStep(start, end, value) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

// Integral of a smooth 0 → 1 speed ramp centred at distance zero.
function easedTravel(distance, range) {
  if (distance <= -range) return 0;
  if (distance >= range) return distance;
  const t = (distance + range) / (2 * range);
  return range * t ** 3 * (2 - t);
}

function welcomeScrollOffset(top) {
  if (motionPreference.matches) return 0;
  const distance = top - welcomeReleaseAt;
  const hold = welcomeReleaseAt - welcomeTravel;
  const approach = (welcomeTravel - welcomeThreshold) * .14;
  const speed = .15;
  const exit = hold * .68;
  // Give the centred bio its own slow stretch, then match the position
  // and velocity of native scrolling at the end of the second ramp.
  const release = (hold + approach) * speed / (1 - speed);
  if (distance >= release + exit) return 0;
  const reading = speed * easedTravel(top - welcomeTravel + approach, approach);
  const leaving = (1 - speed) * easedTravel(distance - release, exit);
  return Math.max(0, distance) - reading - leaving;
}

function updateWelcome(top) {
  const driftOffset = welcomeScrollOffset(top);
  if (driftOffset !== welcomeDriftOffset) {
    welcomeDriftOffset = driftOffset;
    hero.style.setProperty('--welcome-drift-offset', driftOffset + 'px');
  }

  const raw = Math.min(1, Math.max(0, top - welcomeThreshold) / (welcomeTravel - welcomeThreshold));
  const next = motionPreference.matches ? Number(raw >= .5) : smoothStep(0, 1, raw);
  if (next === welcomeProgress) return;
  // Move the portrait and its links together, clearing the reading column
  // before the introduction starts. The labels follow the school marks.
  const ramp = (start, end) => smoothStep(start, end, next);
  if (next > 0 && openingAnimations.length) {
    for (const animation of openingAnimations) {
      if (welcomeStage.dataset.opening === 'pending') animation.finish();
      else animation.updatePlaybackRate(4);
    }
    openingAnimations = [];
  }
  welcomeProgress = next;
  const profile = ramp(.095, .645);
  const style = welcomeStage.style;
  style.setProperty('--welcome-progress', next);
  style.setProperty('--name-remain', (1 - next) ** 2);
  style.setProperty('--alternate-opacity', 1 - ramp(.01, .105) + ramp(.64, .87));
  style.setProperty('--profile-remain', 1 - profile);
  style.setProperty('--contact-arc', (4 * profile * (1 - profile)) + 'em');
  style.setProperty('--logo-remain-x', 1 - ramp(.11, .8));
  style.setProperty('--logo-remain-y', 1 - ramp(window.innerWidth <= 680 ? .11 : .39, .96));
  welcomeStage.toggleAttribute('data-welcome-cover', next <= .25);
  welcomeStage.toggleAttribute('data-welcome-intro-hidden', next <= .52);
  welcomeStage.toggleAttribute('data-welcome-education-hidden', next <= .73);
}

// Fade only the edge that has more index labels beyond it.
function updateIndexEdges() {
  const { clientWidth, scrollWidth, scrollLeft } = indexScroller;
  indexScroller.toggleAttribute('data-before', scrollLeft > 1);
  indexScroller.toggleAttribute('data-after', scrollWidth - clientWidth - scrollLeft > 1);
}
indexScroller.addEventListener('scroll', updateIndexEdges, { passive: true });

function revealIndexLink(link) {
  const { clientWidth, scrollWidth, scrollLeft } = indexScroller;
  if (scrollWidth <= clientWidth) return;

  const start = link.offsetLeft;
  const end = start + link.offsetWidth;
  const limit = scrollWidth - clientWidth;
  // Prefer a complete neighbouring label over centering two clipped fragments.
  // Leave a manually scrolled rail alone if the active label is already clear.
  const margin = Math.max(0, Math.min(6, (clientWidth - link.offsetWidth) / 2));
  if (start >= scrollLeft + margin && end <= scrollLeft + clientWidth - margin) return;
  const atStart = end <= clientWidth - 3;
  const atEnd = start >= limit + 3;
  const target = atStart && (!atEnd || scrollLeft < limit / 2) ? 0 :
    atEnd ? limit : Math.max(0, Math.min(limit, (start + end - clientWidth) / 2));
  if (target !== scrollLeft) {
    indexScroller.scrollTo({ left: target, behavior: motionPreference.matches ? 'instant' : 'smooth' });
  }
}

// One continuous coordinate for the web and the index.
// The integers are the settled reading states, starting with the profile.
const chapters = ['home', ...links.map(({ section }) => section.id)];
const accents = { home: 'leaf', research: 'iris', projects: 'leaf', experience: 'sun' };
function updateChapters(top, height, remaining, headerBottom) {
  const tops = links.map(({ section }) => top + section.getBoundingClientRect().top);
  let position = 0;
  let previousEnd = welcomeTravel;
  for (const [i, sectionTop] of tops.entries()) {
    // Finish even if a short final section cannot reach the top of the screen.
    const end = Math.min(remaining, sectionTop - Math.max(headerBottom + 16, height * .21));
    const start = Math.max(previousEnd, end - height * .6);
    const t = end <= start ? Number(top >= end) : Math.min(1, Math.max(0, (top - start) / (end - start)));
    position += t * t * (3 - 2 * t);
    previousEnd = end;
  }
  position = +position.toFixed(4);
  if (position === chapterPosition) return;
  chapterPosition = position;
  const left = Math.floor(position), right = Math.ceil(position);
  const amount = ((position - left) * 100).toFixed(2) + '%';
  const blend = (a, b) => a === b ? a : 'color-mix(in srgb, ' + a + ', ' + b + ' ' + amount + ')';
  const from = accents[chapters[left]], to = accents[chapters[right]];
  const accent = leaf => {
    const ink = name => 'var(--' + (name === 'leaf' ? leaf : name) + ')';
    return blend(ink(from), ink(to));
  };
  root.style.setProperty('--accent', accent('leaf'));
  root.style.setProperty('--brand-dot', accent('brand-green'));
  links.forEach(({ link }, i) => {
    const emphasis = Math.max(0, 1 - Math.abs(position - i - 1));
    link.style.setProperty('--emphasis', (emphasis * 100).toFixed(2) + '%');
  });
}

// Prepare each offscreen item before it can be painted. Starting a keyframe
// only after an intersection callback can expose one fully rendered frame.
const arrivals = Array.from(document.querySelectorAll('.site-section > :is(h2, .entry, .sketches)'),
  target => ({ target, lastVisible: null }));
function finishArrival(target) {
  target.classList.remove('arrival-pending', 'section-arrival');
}
for (const { target } of arrivals) {
  target.addEventListener('focusin', () => finishArrival(target));
}
function updateArrivals(scroll, height, direct) {
  const margin = Math.max(160, height * .28);
  const bounds = arrivals.map(({ target }) => target.getBoundingClientRect());
  let order = 0;
  for (const [i, item] of arrivals.entries()) {
    const { target, lastVisible } = item;
    const { top, bottom } = bounds[i];
    const visible = bottom > 0 && top < height;
    if (visible) item.lastVisible = scroll;
    // Only skip entrances at an explicit destination. Even a quick flick
    // should leave arriving text free to play its full animation.
    if (motionPreference.matches || target.matches(':focus-within') || (direct && visible)) {
      finishArrival(target);
      continue;
    }
    const pending = target.classList.contains('arrival-pending');
    if (visible && pending) {
      target.style.setProperty('--arrival-delay', Math.min(order++, 3) * 55 + 'ms');
      target.classList.replace('arrival-pending', 'section-arrival');
    } else if (!visible && !pending) {
      // A disclosure can move its neighbours a long way without the reader
      // going anywhere. Re-arm only after both leaving and scrolling away.
      const far = bottom < -margin || top > height + margin;
      if (lastVisible === null || (far && Math.abs(scroll - lastVisible) > margin)) {
        target.classList.remove('section-arrival');
        target.classList.add('arrival-pending');
      }
    }
  }
}

let coverOnly = false;
function updateReadingPosition({ direct = false } = {}) {
  frameId = 0;

  const page = document.scrollingElement;
  const top = Math.max(0, page.scrollTop);
  const activeScroll = Math.max(0, top - welcomeThreshold);
  const remaining = page.scrollHeight - page.clientHeight;
  const fraction = remaining > 0 ? Math.min(1, top / remaining) : 0;
  const nextFloating = activeScroll > (floating ? 8 : 22);
  const nextFold = motionPreference.matches ? Number(nextFloating) : Math.min(1, activeScroll / 160);

  // The sticky cover occupies the viewport for its whole travel. Cache
  // the off-screen reading state until an entry can actually be visible.
  const onCover = top < welcomeTravel && welcomeStage.offsetHeight > top + page.clientHeight;
  const sketchBounds = onCover ? null : sketches?.getBoundingClientRect();
  if (!onCover || !coverOnly) {
    updateArrivals(top, page.clientHeight, direct);
    updateChapters(top, page.clientHeight, remaining, header.getBoundingClientRect().bottom);
  }
  coverOnly = onCover;
  const activeLink = links[Math.round(chapterPosition) - 1]?.link || null;
  const inSketches = sketchBounds && sketchBounds.top < page.clientHeight * .5 &&
    sketchBounds.bottom > page.clientHeight * .35;
  updateWelcome(top);
  const offset = Math.max(0, top - welcomeReleaseAt) - welcomeDriftOffset;
  welcomeStage.dispatchEvent(new CustomEvent('artprogress', { detail: { offset, chapterPosition } }));
  floating = nextFloating;
  if (nextFold !== headerFold) {
    headerFold = nextFold;
    headerBar.style.setProperty('--header-fold', headerFold);
  }
  if (fraction !== readingFraction) {
    readingFraction = fraction;
    progress.style.setProperty('--reading-progress', fraction);
  }

  if (activeLink !== currentLink) {
    currentLink?.removeAttribute('aria-current');
    currentLink = activeLink;
    activeLink?.setAttribute('aria-current', 'location');
    revealIndexLink(activeLink || links[0].link);
  }
  const hash = inSketches ? '#sketches' :
    activeLink?.hash || (top >= welcomeTravel * .65 ? '#profile' : '');
  if (languagePage.hash !== hash) {
    languagePage.hash = hash;
    languageLink.href = languagePage.href;
  }
}

function scheduleReadingPosition() {
  if (!frameId) frameId = window.requestAnimationFrame(() => updateReadingPosition());
}

function prepareTextArrival(block, segmenter, phraseLength) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  const phrases = [];
  for (const node of textNodes) {
    if (!node.data.trim()) continue;
    const chunks = [];
    let phrase = '';
    for (const { segment, isWordLike } of segmenter.segment(node.data)) {
      if (isWordLike && phrase.length >= phraseLength) {
        chunks.push(phrase);
        phrase = '';
      }
      phrase += segment;
    }
    chunks.push(phrase);

    const replacement = document.createDocumentFragment();
    for (const chunk of chunks) {
      const span = document.createElement('span');
      span.textContent = chunk;
      replacement.append(span);
      phrases.push(span);
    }
    node.replaceWith(replacement);
  }

  phrases.forEach((phrase, index) => {
    phrase.className = 'text-phrase';
    phrase.style.setProperty('--phrase-order', index / Math.max(1, phrases.length - 1));
  });
}

if ('Segmenter' in Intl) {
  const segmenter = new Intl.Segmenter(root.lang, { granularity: 'word' });
  const phraseLength = root.lang.startsWith('zh') ? 13 : 26;
  prepareTextArrival(introduction, segmenter, phraseLength);
}

window.addEventListener('scroll', scheduleReadingPosition, { passive: true });
let welcomeResize = 0;
let lastWidth = innerWidth, lastHeight = stableViewport.offsetHeight;
function onScreenResize() {
  // Collapsing browser chrome changes innerHeight repeatedly during a flick.
  const height = stableViewport.offsetHeight;
  if (compactLayout() && lastWidth === innerWidth && height && height === lastHeight) return;
  lastWidth = innerWidth;
  lastHeight = height;
  scheduleWelcomeLayout();
}
function scheduleWelcomeLayout() {
  if (!welcomeResize) welcomeResize = requestAnimationFrame(() => {
    welcomeResize = 0;
    measureWelcome();
  });
}
window.addEventListener('resize', onScreenResize, { passive: true });
document.addEventListener('toggle', scheduleReadingPosition, true);

function setupSketches(section) {
  const strip = section.querySelector('.sketch-list');
  const controls = section.querySelector('.sketch-controls');
  const [prev, playback, next] = controls.querySelectorAll('button');
  const items = Array.from(strip.children);
  const count = items.length;
  items.forEach((item, i) => { item.dataset.sketchPosition = i; });
  if (count < 2) return;

  // Keep native scrolling and spare cards in both directions. Only one
  // copy of each link is interactive or exposed to assistive technology.
  const copy = () => items.map(item => {
    const clone = item.cloneNode(true);
    clone.inert = true;
    return clone;
  });
  strip.prepend(...copy());
  strip.append(...copy());
  const slides = Array.from(strip.children);
  const wrap = value => ((value % count) + count) % count;
  let stride = 0, position = count, written = 0, first = -1, pixelTolerance = 1;
  let frame, idle, pointer, moved, narrow, centerOffset, holdUntil = 0;
  // Keyboard readers need the focused link to stay put. A focused
  // playback control, on the other hand, never locks the moving strip.
  const readingCard = () => section.contains(document.activeElement) &&
    document.activeElement.matches('.sketch-card:focus-visible');
  let active = -1, candidate = -1, switchTimer = 0;
  // An independent, stationary text area on small screens. All captions
  // share one grid cell, so the tallest one reserves the reading height.
  const reader = document.createElement('div');
  reader.className = 'sketch-reader';
  reader.setAttribute('aria-live', 'off');
  reader.hidden = true;
  const pages = items.map(item => {
    const source = item.querySelector('.sketch-card');
    const page = source.cloneNode(false);
    page.classList.add('sketch-page');
    page.append(source.querySelector('.sketch-caption').cloneNode(true));
    page.inert = true;
    page.tabIndex = -1;
    reader.append(page);
    return page;
  });
  strip.after(reader);
  function resetCandidate() {
    clearTimeout(switchTimer);
    candidate = -1;
    switchTimer = 0;
  }
  function choosePage(i) {
    resetCandidate();
    if (i === active) return;
    if (active >= 0) pages[active].inert = true;
    active = i;
    pages[i].inert = false;
    reader.dataset.current = i;
  }
  function readClosest(force = false) {
    if (!narrow) return;
    const center = position + centerOffset;
    const i = wrap(Math.round(center));
    if (force || active < 0) { choosePage(i); return; }
    const distance = Math.abs(wrap(center - active + count/2) - count/2);
    // A small dead zone prevents bouncing across the 50% boundary.
    if (i === active || distance < .56) {
      if (candidate >= 0) resetCandidate();
      return;
    }
    if (candidate === i) return;
    resetCandidate();
    candidate = i;
    switchTimer = setTimeout(() => {
      if (narrow && candidate === i && wrap(Math.round(position + centerOffset)) === i) choosePage(i);
      else resetCandidate();
    }, pointer || !frame ? 96 : 56);
  }
  function setSingleColumn(value) {
    if (value === narrow) return;
    resetCandidate();
    narrow = value;
    section.classList.toggle('sketch-one-up', value);
    reader.hidden = !value;
    slides.forEach(li => {
      const a = li.querySelector('.sketch-card');
      if (value) a.setAttribute('aria-label', a.querySelector('h4').textContent);
      else a.removeAttribute('aria-label');
    });
  }
  let paused = motionPreference.matches;

  // A stationary alpha tile keeps the flat illustrations free of vertical
  // colour bands. It is measured with the strip, never on animation frames.
  let lastMask;
  function updateMask(contentWidth) {
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.round(strip.clientWidth * scale);
    const edge = Math.round((strip.clientWidth - contentWidth) * (narrow ? .5 : 1) * scale);
    const key = [width, edge, scale].join('/');
    if (key === lastMask || edge < 2) return;
    const tile = document.createElement('canvas');
    tile.width = width;
    tile.height = 64;
    const ctx = tile.getContext('2d');
    if (!ctx) return;
    const pixels = ctx.createImageData(width, tile.height);
    pixels.data.fill(255);
    let seed = 17;
    for (let x = 0; x < edge; x++) {
      const t = x / (edge - 1);
      const alpha = 255 * t * t * (3 - 2 * t);
      const strength = Math.min(alpha, 255 - alpha, 1.5);
      for (let y = 0; y < tile.height; y++) {
        // Zero-mean dither with a fixed seed, so resizing can't make it crawl.
        seed = Math.imul(seed, 1664525) + 1013904223;
        const noise = ((seed >>> 24) - ((seed >>> 8) & 255)) / 255;
        const i = y * width;
        pixels.data[(i + x) * 4 + 3] = pixels.data[(i + width - x - 1) * 4 + 3] = alpha + noise * strength;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    strip.style.maskSize = '100% ' + tile.height / scale + 'px';
    strip.style.maskImage = 'url(' + tile.toDataURL() + ')';
    lastMask = key;
  }

  function syncCards() {
    const start = Math.min(slides.length - count, Math.max(0, Math.floor(position + .001)));
    if (first !== start && !readingCard()) {
      first = start;
      slides.forEach((item, i) => {
        const inert = i < first || i >= first + count;
        if (item.inert !== inert) item.inert = inert;
      });
    }
    readClosest();
  }

  function paint(value) {
    // Keep the actual focused copy in view until focus leaves the strip.
    position = readingCard() ? value : count + wrap(value);
    written = position * stride;
    strip.scrollLeft = written;
    syncCards();
  }
  let stepGoal = null;
  function stop() {
    stepGoal = null;
    cancelAnimationFrame(frame);
    clearTimeout(idle);
    frame = idle = 0;
  }
  function play() {
    stop();
    if (section.hasAttribute('data-suspended') || paused || strip.hidden || document.hidden || controls.hidden || pointer ||
        readingCard()) return;
    // A restored tab or a quick view switch can queue several intersection
    // changes together. Check the current bounds on restart, never per frame.
    if ('IntersectionObserver' in window) {
      const bounds = strip.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > innerHeight || !bounds.height) return;
    }
    // Integrate time, not rounded scrollLeft readings. The clock starts
    // here again after any interruption, with no off-screen catch-up.
    let last = performance.now();
    if (holdUntil > last) {
      idle = setTimeout(play, Math.ceil(holdUntil - last));
      return;
    }
    function advance(now) {
      const elapsed = Math.max(0, Math.min(now - last, 60));
      last = now;
      paint(position + elapsed / 9200);
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  }
  function settle() {
    stop();
    if (pointer || strip.hidden || readingCard()) return;
    paint(position);
    readClosest(true);
    play();
  }
  function afterInput() {
    stop();
    holdUntil = 0;
    if (!pointer) idle = setTimeout(settle, 850);
  }
  function measure() {
    stop();
    if (strip.hidden) return;
    // Hover and entrance transforms must never change the measured pitch.
    // Measure the track itself, not one of the animated prints.
    const itemWidth = parseFloat(getComputedStyle(items[0]).width);
    stride = itemWidth + parseFloat(getComputedStyle(strip).columnGap);
    if (!stride) return;
    pixelTolerance = Math.max(.51, 1 / (devicePixelRatio || 1));
    const width = section.clientWidth;
    controls.hidden = (count - 1) * stride + items[0].offsetWidth <= width + 1;
    centerOffset = (width - itemWidth) / (2 * stride);
    setSingleColumn(width < 1.5 * stride);
    strip.classList.toggle('is-looping', !controls.hidden);
    updateMask(width);
    paint(position);
    readClosest(true);
    play();
  }
  function step(direction) {
    // A second tap follows the requested item even before its caption settles.
    // Translate the destination to the copy nearest the current scroll offset.
    const start = position;
    const target = stepGoal ?? (narrow ? active : null);
    const current = target === null ? null : target + count * Math.round((start - target) / count);
    stop();
    resetCandidate();
    const end = current !== null ? current + direction :
      direction > 0 ? Math.floor(start + .08) + 1 : Math.ceil(start - .08) - 1;
    stepGoal = end;
    function finish() {
      paint(end);
      readClosest(true);
      afterInput();
    }
    if (motionPreference.matches) { finish(); return; }
    const began = performance.now();
    function advance(now) {
      const t = Math.max(0, now - began) / 520;
      if (t >= 1) { finish(); return; }
      paint(start + (end - start) * (.5 - .5 * Math.cos(Math.PI * t)));
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  }
  function setPaused(value) {
    paused = value;
    holdUntil = 0;
    playback.classList.toggle('paused', paused);
    playback.setAttribute('aria-label', paused ? playback.dataset.play : playback.dataset.pause);
    play();
  }
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  playback.addEventListener('click', () => setPaused(!paused));
  motionPreference.addEventListener('change', () => setPaused(motionPreference.matches));
  section.addEventListener('focusin', event => {
    if (!event.target.matches('.sketch-card:focus-visible')) return;
    stop();
    const item = event.target.closest('.sketch-list li');
    if (!item || !stride) return;
    // Native focus scrolling considers a sliver at the mask edge visible.
    // Keep a whole card inside the unfaded part of the strip.
    const index = slides.indexOf(item);
    const room = narrow ? 0 : (section.clientWidth - item.offsetWidth) / stride;
    paint(Math.max(index - room, Math.min(index, strip.scrollLeft / stride)));
  });
  section.addEventListener('focusout', event => {
    if (!frame && event.target.matches('.sketch-card')) afterInput();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(play).observe(strip);
  }
  strip.addEventListener('scroll', () => {
    const left = strip.scrollLeft;
    // scrollLeft is rounded to device pixels. Don't synchronously read it
    // back after writing, or treat a fractional difference as user input.
    if (!stride || strip.hidden || Math.abs(left - written) <= pixelTolerance) return;
    // Only genuine swipes, trackpad events and keyboard scrolling take
    // over. An autoplay frame must never cancel the following frame.
    written = left;
    position = left / stride;
    syncCards();
    afterInput();
  }, { passive: true });
  strip.addEventListener('wheel', event => {
    if (event.deltaX || event.shiftKey) afterInput();
  }, { passive: true });
  strip.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const cards = Array.from(strip.querySelectorAll('li:not([inert]) a'));
    const i = cards.indexOf(event.target);
    if (i < 0) return;
    event.preventDefault();
    cards[wrap(i + (event.key === 'ArrowLeft' ? -1 : 1))].focus();
  });

  // Hover alone never stops the strip. Hold still for a click or tap,
  // and capture only deliberate horizontal mouse drags.
  strip.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    stop();
    moved = false;
    if (stride && (position < 1 || position > 3 * count - 2)) paint(position);
    pointer = { id: event.pointerId, x: event.clientX, left: strip.scrollLeft };
  });
  strip.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || pointer?.id !== event.pointerId ||
        pointer.x === undefined || !(event.buttons & 1)) return;
    const dx = event.clientX - pointer.x;
    if (!moved && Math.abs(dx) < 6) return;
    if (!moved) {
      strip.setPointerCapture(event.pointerId);
      strip.classList.add('is-dragging');
      moved = true;
    }
    strip.scrollLeft = pointer.left - dx;
  });
  function endDrag(event) {
    if (!pointer || (event && pointer.id !== event.pointerId)) return;
    pointer = null;
    strip.classList.remove('is-dragging');
    afterInput();
  }
  // Release can happen over browser chrome, another window, or while the
  // document is frozen in the back/forward cache. Clear only the gesture.
  function resume() {
    endDrag();
    play();
  }
  window.addEventListener('blur', () => endDrag());
  window.addEventListener('pageshow', event => { if (event.persisted) resume(); });
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pointermove', event => {
    if (pointer && event.pointerType === 'mouse' && !(event.buttons & 1)) endDrag(event);
  }, { passive: true });
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  strip.addEventListener('lostpointercapture', endDrag);
  strip.addEventListener('click', event => {
    if (moved && event.detail) event.preventDefault();
  });
  // A caption switch is not a reason to re-centre or restart a moving rail.
  if ('ResizeObserver' in window) {
    let previousWidth;
    new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (width === previousWidth || strip.hidden) return;
      previousWidth = width;
      measure();
    }).observe(strip);
  }
  else window.addEventListener('resize', measure);
  reader.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    stop();
    resetCandidate();
    pointer = { id: event.pointerId };
  }, { passive:true });
  section.addEventListener('sketch-position', e => {
    stop();
    if (!stride) measure();
    if (!stride || strip.hidden) return;
    paint(count + wrap(e.detail));
    readClosest(true);
    // An intersection/resize event must not instantly move a selected print.
    holdUntil = performance.now() + 4000;
    play();
  });
  section.addEventListener('sketch-pause', e => {
    endDrag();
    section.toggleAttribute('data-suspended', e.detail);
    if (e.detail) stop();
    else measure();
  });
  measure();
  setPaused(paused);
}
if (sketches) setupSketches(sketches);

// Native details groups collapse their previous member when another opens.
// Follow the selected row only if that collapse would put it behind the nav.
let pendingReveal;
document.addEventListener('click', event => {
  const summary = event.target.closest('.entry-details > summary');
  pendingReveal?.abort();
  if (!summary || summary.parentElement.open) return;
  const panel = summary.parentElement;
  const section = panel.closest('.site-section');
  const prior = section.querySelector('details[open]');
  if (!prior || !(prior.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING)) return;

  const controller = new AbortController();
  pendingReveal = controller;
  const cancel = () => controller.abort();
  for (const type of ['wheel', 'touchstart', 'keydown']) {
    window.addEventListener(type, cancel, { once: true, passive: true, signal: controller.signal });
  }
  const settle = () => {
    if (controller.signal.aborted || !panel.open) return;
    const entry = panel.closest('.entry');
    const top = entry.getBoundingClientRect().top;
    const bar = header.getBoundingClientRect().bottom + 4;
    const action = summary.getBoundingClientRect();
    const fits = entry.classList.contains('project-entry') && action.bottom - top + 48 < window.innerHeight - bar;
    if (action.top < bar || (fits && top < bar)) {
      entry.scrollIntoView({ block: 'start' });
    }
    controller.abort();
  };
  requestAnimationFrame(() => {
    if (controller.signal.aborted) return;
    const animations = section.getAnimations({ subtree: true })
      .filter(animation => animation.transitionProperty === 'block-size' ||
        animation.transitionProperty === 'height');
    if (animations.length) Promise.allSettled(animations.map(animation => animation.finished)).then(settle);
    else settle();
  });
});
// A language change or a direct section link should open at its destination.
// Enable smooth movement only for subsequent navigation within the page.
window.addEventListener('pageshow', () => {
  scheduleReadingPosition();
  requestAnimationFrame(() => root.setAttribute('data-ready', ''));
});
motionPreference.addEventListener('change', scheduleReadingPosition);

if ('ResizeObserver' in window) {
  new ResizeObserver(scheduleReadingPosition).observe(document.querySelector('main'));
  new ResizeObserver(scheduleWelcomeLayout).observe(hero);
  const indexObserver = new ResizeObserver(() => {
    updateIndexEdges();
    if (currentLink) revealIndexLink(currentLink);
  });
  indexObserver.observe(indexScroller);
  for (const { link } of links) indexObserver.observe(link);
}

// Give the cover its first visible frame before starting the choreography.
// Keep the entrance transform separate from scroll-driven translate and scale.
function openCover() {
  if (motionPreference.matches || (location.hash && location.hash !== '#top') ||
      window.scrollY > welcomeThreshold) return;
  welcomeStage.dataset.opening = 'pending';
  const group = openingAnimations;
  const enter = (item, delay, duration, from, opacity = 0) => {
    const animation = item.animate([{ transform: from, opacity }, { transform: 'none' }], {
      duration, delay, easing: 'cubic-bezier(.22,.76,.17,1)', fill: 'backwards',
    });
    animation.pause();
    animation.currentTime = 0;
    group.push(animation);
  };
  enter(headerBar, 0, 500, 'translateY(-14px)', .3);
  enter(greeting, 50, 430, 'none');
  Array.from(primaryName.children).forEach((word, i) =>
    enter(word, 145 + i * 100, 645, 'translateY(.55em) rotate(4deg) scale(.93)'));
  enter(portrait, 365, 575, 'translateY(36%) scale(.48)');
  enter(alternateName, 450, 500, 'translateY(.95em)');
  Array.from(contacts.children).forEach((link, i) =>
    enter(link, 515 + 45 * i, 415, 'translateY(18px) scale(.72)'));
  educationMarks.forEach((mark, i) => enter(mark, 615 + 60 * i, 425, 'translateY(20px)'));
  enter(hero.querySelector('.welcome-footer'), 700, 420, 'translateY(18px)');

  function syncOpening() {
    if (!welcomeStage.hasAttribute('data-opening')) return;
    if (motionPreference.matches || welcomeProgress > 0) {
      for (const animation of group) animation.finish();
    } else if (document.hidden) {
      for (const animation of group) if (animation.playState === 'running') animation.pause();
    } else {
      welcomeStage.dataset.opening = 'playing';
      for (const animation of group) if (animation.playState === 'paused') animation.play();
    }
  }
  const start = () => requestAnimationFrame(() => {
    if (!welcomeStage.hasAttribute('data-opening')) return;
    document.addEventListener('visibilitychange', syncOpening);
    motionPreference.addEventListener('change', syncOpening);
    requestAnimationFrame(syncOpening);
  });
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
  Promise.all(group.map(animation => animation.finished)).then(() => {
    document.removeEventListener('visibilitychange', syncOpening);
    motionPreference.removeEventListener('change', syncOpening);
    openingAnimations = [];
    delete welcomeStage.dataset.opening;
  });
}

// The pointer follows the hot spot immediately. Only the outline changes
// shape. Never remove the native cursor until a real mouse enters the page.
const precisePointer = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
const lens = document.createElement('div');
lens.className = 'pointer-lens';
lens.setAttribute('aria-hidden', 'true');
document.body.append(lens);
let pointerX = 0, pointerY = 0, pointerFrame = 0;

function hideLens() {
  if (root.classList.contains('has-lens')) welcomeStage.dispatchEvent(new Event('artpointer'));
  root.classList.remove('has-lens');
  lens.classList.remove('is-pressed');
}

function setLensShape(target) {
  if (!target) return hideLens();
  const link = target.closest('a[href],button,summary');
  // Give a control sole use of the pointer. Use the same hit test for
  // scrolling under a stationary mouse, including the whole project print.
  const point = (link && link !== artStage) || target.closest('.is-dragging') ? null : { x: pointerX, y: pointerY };
  welcomeStage.dispatchEvent(new CustomEvent('artpointer', { detail: point }));
  const kind = link === artStage ? 'rotate' :
    link?.matches('.publication-thumbnail,.sketch-card,.ui-tile,.ui-small-link') ? 'open' :
    target.closest('.project-poster') ? (link.parentElement.open ? 'collapse' : 'expand') :
    link ? 'link' :
    target.closest('h1,h2,h3,p,dt,dd,time,.experience-notes') ? 'text' : 'diamond';
  if (lens.dataset.kind === kind) return;
  lens.dataset.kind = kind;
  lens.textContent = ({ rotate: '↻', open: '↗', expand: '+', collapse: '−' })[kind] || '';
}

window.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || !precisePointer.matches) {
    hideLens();
    return;
  }
  pointerX = event.clientX;
  pointerY = event.clientY;
  lens.style.translate = pointerX + 'px ' + pointerY + 'px';
  setLensShape(event.target);
  root.classList.add('has-lens');
}, { passive: true });
function refreshPointer() {
  if (pointerFrame || !root.classList.contains('has-lens')) return;
  pointerFrame = requestAnimationFrame(() => {
    pointerFrame = 0;
    if (root.classList.contains('has-lens')) setLensShape(document.elementFromPoint(pointerX, pointerY));
  });
}
window.addEventListener('scroll', refreshPointer, { passive: true });
window.addEventListener('resize', refreshPointer, { passive: true });
document.addEventListener('pointerover', refreshPointer, { passive: true });
headerBar.addEventListener('transitionend', refreshPointer);
document.addEventListener('toggle', refreshPointer, true);
window.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse') lens.classList.add('is-pressed');
  else hideLens();
}, { passive: true });
window.addEventListener('pointerup', () => lens.classList.remove('is-pressed'));
root.addEventListener('pointerleave', hideLens);
window.addEventListener('blur', hideLens);
window.addEventListener('pointercancel', hideLens);
precisePointer.addEventListener('change', hideLens);

measureWelcome();
updateReadingPosition();
openCover();
document.fonts?.ready.then(measureWelcome);
