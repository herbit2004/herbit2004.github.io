const header = document.querySelector('.site-header');
const headerBar = header.querySelector('.header-bar');
const progress = header.querySelector('.reading-progress span');
const indexScroller = header.querySelector('.site-links');
const links = Array.from(indexScroller.querySelectorAll('a'), (link) => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
}));
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const themeToggle = header.querySelector('.theme-toggle');
const languageLink = header.querySelector('a.locale-switch, .locale-switch a');
const languagePage = new URL(languageLink.href);
const themeColor = document.querySelector('meta[name="theme-color"]');
const root = document.documentElement;
const ambience = document.querySelector('.site-ambience');
const welcomeStage = document.querySelector('.welcome-stage');
const hero = welcomeStage.querySelector('.hero');
const welcomeName = hero.querySelector('h1');
const welcomeProfile = hero.querySelector('.hero-profile');
const introduction = hero.querySelector('.introduction');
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
  document.startViewTransition(() => applyTheme(theme));
});

syncThemeControls();
themeToggle.hidden = false;

let frameId = 0;
let floating = false;
let headerFold = 0;
let readingFraction = 0;
let currentLink = null;
let welcomeTravel = 1;
let welcomeThreshold = 0;
let welcomeProgress = -1;
let welcomeReleaseAt = 0;
let welcomeReleaseRange = 0;
let welcomeDriftOffset = 0;

function positionWelcomeItem(item, centerX, top, scale) {
  const shiftX = centerX - item.offsetWidth / 2 - item.offsetLeft;
  const shiftY = top - item.offsetTop;
  item.style.setProperty('--welcome-x', shiftX + 'px');
  item.style.setProperty('--welcome-y', shiftY + 'px');
  item.style.setProperty('--welcome-scale', scale - 1);
  return { shiftX, shiftY };
}

function measureWelcome() {
  welcomeStage.setAttribute('data-welcome-ready', '');
  const headerHeight = header.offsetHeight;
  const viewportHeight = Math.max(1, document.documentElement.clientHeight - headerHeight);
  const width = hero.clientWidth;
  const compact = width < 620;
  welcomeThreshold = Math.round(Math.min(52, Math.max(32, viewportHeight * .065)));
  welcomeTravel = Math.min(440, Math.max(180, viewportHeight * .55));
  const nameScale = Math.min(1.16, width * .9 / welcomeName.offsetWidth);
  const portraitWidth = Math.min(compact ? 100 : 124, Math.max(45, viewportHeight * .155));
  const portraitScale = portraitWidth / welcomeProfile.offsetWidth;
  const nameHeight = welcomeName.offsetHeight * nameScale;
  const profileHeight = welcomeProfile.offsetHeight * portraitScale;
  const nameCenter = Math.max(width * (compact ? .44 : .38), welcomeName.offsetWidth * nameScale / 2 + 2);
  const portraitCenter = width * (compact ? .64 : .69);
  const titleTop = Math.max(35, Math.min(viewportHeight * (compact ? .18 : .22), viewportHeight - nameHeight - profileHeight - 104));
  const portraitTop = titleTop + (compact ? nameHeight + 23 : Math.max(nameHeight * .67, viewportHeight * .098));

  welcomeStage.dataset.welcomeThreshold = String(welcomeThreshold);
  welcomeStage.style.setProperty('--welcome-header', headerHeight + 'px');
  welcomeStage.style.setProperty('--welcome-height', viewportHeight + 'px');
  welcomeStage.style.setProperty('--welcome-travel', welcomeTravel + 'px');
  welcomeReleaseAt = parseFloat(getComputedStyle(welcomeStage, '::after').blockSize) || welcomeTravel;
  welcomeReleaseRange = Math.min(90, Math.max(0, welcomeReleaseAt - welcomeTravel) * .68);
  welcomeStage.style.setProperty('--welcome-title-top', titleTop + 'px');
  welcomeStage.style.setProperty('--welcome-greeting-x', nameCenter - welcomeName.offsetWidth * nameScale / 2 + 'px');
  const nameShift = positionWelcomeItem(welcomeName, nameCenter, titleTop, nameScale);
  positionWelcomeItem(welcomeProfile, portraitCenter, portraitTop, portraitScale);
  const introRoom = Math.max(0, width - introduction.offsetLeft - introduction.offsetWidth);
  const followingName = nameShift.shiftY + nameHeight - welcomeName.offsetHeight;
  const belowProfile = portraitTop + profileHeight + 14 - introduction.offsetTop;
  const introShiftY = compact ? Math.max(followingName, belowProfile) : followingName;
  welcomeStage.style.setProperty('--welcome-copy-x', Math.min(nameShift.shiftX * .78, introRoom) + 'px');
  welcomeStage.style.setProperty('--welcome-copy-y', introShiftY + 'px');

  educationMarks.forEach((mark, index) => {
    const row = mark.closest('.timeline-row');
    const frame = mark.getBoundingClientRect();
    const logo = mark.querySelector('svg').getBoundingClientRect();
    const logoCenterX = row.offsetLeft + mark.offsetLeft + logo.left - frame.left + logo.width / 2;
    const logoCenterY = row.offsetTop + mark.offsetTop + logo.top - frame.top + logo.height / 2;
    const startX = width / 2 + (index - (educationMarks.length - 1) / 2) * 43;
    const startY = viewportHeight - 39;
    mark.style.setProperty('--welcome-logo-x', startX - logoCenterX + 'px');
    mark.style.setProperty('--welcome-logo-y', startY - logoCenterY + 'px');
  });
  scheduleReadingPosition();
}

// The integral of a smoothstep speed ramp, followed by motion at full speed.
function easedDistance(distance, ramp) {
  const t = Math.max(0, Math.min(1, distance / ramp));
  return ramp * t ** 3 * (1 - t / 2) + Math.max(0, distance - ramp);
}

function welcomeScrollOffset(top) {
  if (motionPreference.matches || !welcomeReleaseRange) return 0;

  const readingSpeed = .19;
  const approach = Math.min(120, (welcomeTravel - welcomeThreshold) * .42);
  const approachStart = welcomeTravel - approach;
  const approachMidpoint = welcomeTravel - approach / 2;
  // Offset the release ramp so it rejoins the natural sticky path at full speed.
  const releaseCenter = welcomeReleaseAt +
    (welcomeReleaseAt - approachMidpoint) * readingSpeed / (1 - readingSpeed);
  if (top <= approachStart || top >= releaseCenter + welcomeReleaseRange) return 0;

  const drift = readingSpeed * easedDistance(top - approachStart, approach);
  const release = (1 - readingSpeed) * easedDistance(
    top - (releaseCenter - welcomeReleaseRange), 2 * welcomeReleaseRange,
  );
  return Math.max(0, top - welcomeReleaseAt) - drift - release;
}

function updateWelcome(top) {
  const driftOffset = welcomeScrollOffset(top);
  if (driftOffset !== welcomeDriftOffset) {
    welcomeDriftOffset = driftOffset;
    hero.style.setProperty('--welcome-drift-offset', driftOffset + 'px');
  }

  const raw = Math.min(1, Math.max(0, top - welcomeThreshold) / (welcomeTravel - welcomeThreshold));
  const next = motionPreference.matches ? Number(raw >= .5) : raw ** 3 * (10 - 15 * raw + 6 * raw ** 2);
  if (next === welcomeProgress) return;
  welcomeProgress = next;
  welcomeStage.style.setProperty('--welcome-progress', next);
  ambience.style.setProperty('--welcome-progress', next);
  welcomeStage.toggleAttribute('data-welcome-cover', next <= .25);
  welcomeStage.toggleAttribute('data-welcome-education-hidden', next <= .47);
  welcomeStage.toggleAttribute('data-welcome-finished', next >= .92);
}

function revealIndexLink(link) {
  const { clientWidth, scrollWidth, scrollLeft } = indexScroller;
  if (scrollWidth <= clientWidth) return;

  const start = link.offsetLeft;
  const end = start + link.offsetWidth;
  const target = Math.max(end - clientWidth, Math.min(start, scrollLeft));
  if (target !== scrollLeft) {
    indexScroller.scrollTo({ left: target, behavior: motionPreference.matches ? 'instant' : 'smooth' });
  }
}

function updateReadingPosition() {
  frameId = 0;

  const page = document.scrollingElement;
  const top = Math.max(0, page.scrollTop);
  updateWelcome(top);
  const activeScroll = Math.max(0, top - welcomeThreshold);
  const remaining = page.scrollHeight - page.clientHeight;
  const fraction = remaining > 0 ? Math.min(1, top / remaining) : 0;
  const nextFloating = activeScroll > (floating ? 8 : 22);
  const nextFold = motionPreference.matches ? Number(nextFloating) : Math.min(1, activeScroll / 160);

  let activeLink = null;
  if (nextFloating) {
    const readingLine = header.getBoundingClientRect().bottom + 24;
    for (const { link, section } of links) {
      if (section.getBoundingClientRect().top <= readingLine) activeLink = link;
    }

    if (fraction >= 0.998) activeLink = links[links.length - 1].link;
  }

  floating = nextFloating;
  if (nextFold !== headerFold) {
    headerFold = nextFold;
    headerBar.style.setProperty('--header-fold', headerFold);
  }
  if (fraction !== readingFraction) {
    readingFraction = fraction;
    progress.style.setProperty('--reading-progress', fraction);
    ambience.style.setProperty('--ambient-scroll', activeScroll / Math.max(1, remaining - welcomeThreshold));
  }

  if (activeLink !== currentLink) {
    currentLink?.removeAttribute('aria-current');
    currentLink = activeLink;
    if (activeLink) {
      activeLink.setAttribute('aria-current', 'location');
      revealIndexLink(activeLink);
    }
    languagePage.hash = activeLink?.hash ?? '';
    languageLink.href = languagePage.href;
  }
}

function scheduleReadingPosition() {
  if (!frameId) frameId = window.requestAnimationFrame(updateReadingPosition);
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
window.addEventListener('resize', measureWelcome, { passive: true });
document.addEventListener('toggle', scheduleReadingPosition, true);
window.addEventListener('pageshow', scheduleReadingPosition);
motionPreference.addEventListener('change', scheduleReadingPosition);

if ('ResizeObserver' in window) {
  new ResizeObserver(scheduleReadingPosition).observe(document.querySelector('main'));
  new ResizeObserver(measureWelcome).observe(hero);
}

measureWelcome();
updateReadingPosition();

if ('IntersectionObserver' in window) {
  const items = document.querySelectorAll('.site-section > :is(h2, .entry)');
  const seen = new WeakSet();

  const reveals = new IntersectionObserver((changes) => {
    const entering = changes
      .filter(({ target, isIntersecting }) => isIntersecting && !seen.has(target))
      .sort((first, next) => first.boundingClientRect.top - next.boundingClientRect.top);

    entering.forEach(({ target }, index) => {
      seen.add(target);
      if (motionPreference.matches || target.matches(':focus-within')) return;
      target.style.setProperty('--arrival-delay', Math.min(index, 3) * 55 + 'ms');
      target.classList.add('section-arrival');
    });
  });

  // Keep the current visit when an entry briefly crosses a viewport edge.
  const resets = new IntersectionObserver((changes) => {
    for (const { target, isIntersecting } of changes) {
      if (isIntersecting) continue;
      seen.delete(target);
      target.classList.remove('section-arrival');
    }
  }, { rootMargin: '150px 0px' });

  for (const item of items) {
    reveals.observe(item);
    resets.observe(item);
    item.addEventListener('focusin', () => item.classList.remove('section-arrival'));
  }

  motionPreference.addEventListener('change', () => {
    if (!motionPreference.matches) return;
    for (const item of items) item.classList.remove('section-arrival');
  });
}
