const header = document.querySelector('.site-header');
const progress = header.querySelector('.reading-progress span');
const links = Array.from(header.querySelectorAll('.site-links a'), (link) => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
}));
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const themeToggle = header.querySelector('.theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const root = document.documentElement;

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

function updateReadingPosition() {
  frameId = 0;

  const page = document.scrollingElement;
  const top = Math.max(0, page.scrollTop);
  const remaining = page.scrollHeight - page.clientHeight;
  const fraction = remaining > 0 ? Math.min(1, top / remaining) : 0;
  const floating = top > 32;

  header.classList.toggle('is-floating', floating);
  progress.style.setProperty('--reading-progress', fraction);

  let activeLink = null;
  if (floating) {
    const readingLine = header.getBoundingClientRect().bottom + 24;
    for (const { link, section } of links) {
      if (section.getBoundingClientRect().top <= readingLine) activeLink = link;
    }

    if (fraction >= 0.998) activeLink = links[links.length - 1].link;
  }

  for (const { link } of links) {
    if (link === activeLink) {
      if (!link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function scheduleReadingPosition() {
  if (!frameId) frameId = window.requestAnimationFrame(updateReadingPosition);
}

window.addEventListener('scroll', scheduleReadingPosition, { passive: true });
window.addEventListener('resize', scheduleReadingPosition, { passive: true });
document.addEventListener('toggle', scheduleReadingPosition, true);
window.addEventListener('pageshow', scheduleReadingPosition);

if ('ResizeObserver' in window) {
  new ResizeObserver(scheduleReadingPosition).observe(document.querySelector('main'));
}

updateReadingPosition();

if ('IntersectionObserver' in window) {
  const items = document.querySelectorAll('.site-section > h2, .site-section > .entry');

  const reveals = new IntersectionObserver((changes, observer) => {
    const entering = changes
      .filter((change) => change.isIntersecting)
      .sort((first, next) => first.boundingClientRect.top - next.boundingClientRect.top);

    entering.forEach(({ target }, index) => {
      if (!motionPreference.matches) {
        target.style.setProperty('--entry-delay', Math.min(index, 3) * 60 + 'ms');
        target.classList.add('section-arrival');
      }
      observer.unobserve(target);
    });
  }, { rootMargin: '0px 0px -10% 0px' });

  items.forEach((item) => reveals.observe(item));
}
