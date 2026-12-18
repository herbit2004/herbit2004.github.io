const header = document.querySelector('.site-header');
const headerBar = header.querySelector('.header-bar');
const progress = header.querySelector('.reading-progress span');
const indexScroller = header.querySelector('.site-links');
const links = Array.from(indexScroller.querySelectorAll('a'), (link) => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
}));
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const themeToggle = header.querySelector('.theme-toggle');
const languageLink = header.querySelector('a.locale-switch, .locale-switch a');
const languagePage = new URL(languageLink.href);
const themeColor = document.querySelector('meta[name="theme-color"]');
const root = document.documentElement;
const ambience = document.querySelector('.site-ambience');

function syncThemeControls() {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : systemTheme.matches;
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

systemTheme.addEventListener('change', syncThemeControls);
syncThemeControls();
themeToggle.hidden = false;

let frameId = 0;
let floating = false;
let headerFold = 0;
let readingFraction = 0;
let currentLink = null;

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
  const remaining = page.scrollHeight - page.clientHeight;
  const fraction = remaining > 0 ? Math.min(1, top / remaining) : 0;
  const nextFloating = top > (floating ? 20 : 36);
  const nextFold = motionPreference.matches ? Number(nextFloating) : Math.min(1, top / 160);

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
    ambience.style.setProperty('--ambient-scroll', fraction);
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

window.addEventListener('scroll', scheduleReadingPosition, { passive: true });
window.addEventListener('resize', scheduleReadingPosition, { passive: true });
document.addEventListener('toggle', scheduleReadingPosition, true);
window.addEventListener('pageshow', scheduleReadingPosition);
motionPreference.addEventListener('change', scheduleReadingPosition);

if ('ResizeObserver' in window) {
  new ResizeObserver(scheduleReadingPosition).observe(document.querySelector('main'));
}

updateReadingPosition();

if ('IntersectionObserver' in window && !CSS.supports('animation-timeline: view()')) {
  const items = document.querySelectorAll('.site-section > h2, .site-section > .entry');

  const reveals = new IntersectionObserver((changes) => {
    for (const { target, isIntersecting } of changes) {
      if (!isIntersecting) target.classList.remove('section-arrival');
    }

    const entering = changes
      .filter((change) => change.isIntersecting)
      .sort((first, next) => first.boundingClientRect.top - next.boundingClientRect.top);

    entering.forEach(({ target }, index) => {
      if (!motionPreference.matches) {
        target.style.setProperty('--entry-delay', Math.min(index, 3) * 60 + 'ms');
        target.classList.add('section-arrival');
      }
    });
  }, { rootMargin: '0px 0px -10% 0px' });

  items.forEach((item) => reveals.observe(item));
}
