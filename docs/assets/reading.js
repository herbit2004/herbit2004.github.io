(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const all = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const zh = isChinese,
    t = (en, cn) => (zh ? cn : en);
  const reduce = () => motionPreference.matches;
  const node = (tag, cls = '', text = '') => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const icons = {
    tiles:
      '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    rows: '<path d="M4 5h.3m4 0H21M4 12h.3m4 0H21M4 19h.3m4 0H21" />',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
    next: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    expand: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
    shrink: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/>',
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ui-icon');
    svg.innerHTML = icons[name];
    return svg;
  }
  function button(label, cls, handler, glyph, show = true) {
    const b = node('button', cls);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    if (glyph) b.append(icon(glyph));
    if (show) b.append(node('span', '', label));
    else b.title = label;
    b.addEventListener('click', handler);
    return b;
  }
  const chapters = all('main .site-section');
  const rows = all('main .site-section > :is(h2,.entry,.sketches)');
  const entries = all('main .site-section > .entry');
  const allItems = all('.sketch-list > li');
  const originals = allItems.filter((li, i) => Number(li.dataset.sketchPosition) === i);
  const strip = $('.sketch-list');
  const controlGallery = (name, detail) =>
    sketches.dispatchEvent(new CustomEvent('sketch-' + name, { detail }));
  const text = (s, el) => $(s, el)?.textContent.trim() || '';
  function thumb(item) {
    const print = $('.sketch-print', item);
    if (!print) return node('span', 'ui-no-print');
    const svg = print.cloneNode(true);
    svg.setAttribute('class', 'ui-thumb');
    svg.removeAttribute('style');
    return svg;
  }
  function onScreen(el) {
    const r = el.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      r.bottom > 0 &&
      r.top < innerHeight &&
      r.left < innerWidth &&
      r.right > 0
    );
  }
  function firstSketch() {
    const reader = $('.sketch-one-up .sketch-reader');
    if (reader && !reader.hidden) return Number(reader.dataset.current) || 0;
    const rect = sketches.getBoundingClientRect();
    let best = Infinity,
      position = 0;
    for (const li of allItems) {
      const r = li.getBoundingClientRect();
      if (!r.width) continue;
      const dist = Math.abs(r.left - rect.left);
      if (dist < best) {
        best = dist;
        position = Number(li.dataset.sketchPosition);
      }
    }
    return position;
  }

  // Use shared element transitions only for things the reader can actually see.
  // The same navigation works with no animation support or reduced motion.
  let running = null,
    clearLast = () => {};
  function shift(before, apply, after) {
    if (running) {
      running.skipTransition();
      clearLast();
    }
    if (!document.startViewTransition || reduce()) {
      apply();
      return;
    }
    const tagged = new Set();
    function mark(items) {
      const taken = new Set();
      for (const [el, key] of items) {
        if (!el || taken.has(key) || !onScreen(el)) continue;
        taken.add(key);
        el.style.viewTransitionName = 'ui-' + key;
        tagged.add(el);
      }
    }
    function clear() {
      for (const el of tagged) el.style.removeProperty('view-transition-name');
      tagged.clear();
    }
    mark(before());
    root.classList.add('ui-shifting');
    const vt = document.startViewTransition(() => {
      clear();
      apply();
      mark(after());
    });
    running = vt;
    clearLast = clear;
    vt.finished.finally(() => {
      if (running === vt) {
        clear();
        root.classList.remove('ui-shifting');
        running = null;
      }
    });
  }
  function snap(target, delta = 0) {
    if (!target) return;
    if (target === document.body) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    finishArrival(target);
    const y = target.getBoundingClientRect().top + scrollY - header.offsetHeight - 22 - delta;
    window.scrollTo({ top: y, behavior: 'instant' });
    setReadingPosition();
    updateReadingPosition({ direct: true });
  }
  function focusTo(el) {
    if (!el.hasAttribute('tabindex') && !el.matches('button,a,summary')) {
      el.tabIndex = -1;
      el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
    }
    el.focus({ preventScroll: true });
  }
  function galleryView() {
    const box = strip.getBoundingClientRect();
    if (!box.width || box.bottom < 0 || box.top > innerHeight) return [];
    return allItems.flatMap((li) => {
      const image = $('.sketch-print', li);
      if (!image) return [];
      const r = image.getBoundingClientRect();
      const visible = Math.min(r.right, box.right) - Math.max(r.left, box.left);
      return visible >= r.width * 0.5 ? [[image, 'print-' + li.dataset.sketchPosition]] : [];
    });
  }
  const screenView = () => [
    ...chapters.map((c) => [$('h2', c), c.id]),
    ...entries.map((e, i) => [$('h3', e), 'entry-' + i]),
    ...(listMode ? compactView() : galleryView()),
  ];
  let listMode = false,
    selectedSketch = 0;
  const compact = node('div', 'ui-compact');
  compact.id = 'ui-list';
  compact.hidden = true;
  const compactView = () =>
    all('.ui-small-link', compact).map((row, i) => [$('.ui-thumb', row), 'print-' + i]);
  const mode = button(t('List view', '列表视图'), 'ui-view', () => setView(!listMode), 'rows', false);
  mode.setAttribute('aria-controls', 'ui-list sketch-list');
  $('.sketch-heading').append(mode);
  sketches.append(compact);
  for (const [i, li] of originals.entries()) {
    const row = node('div', 'ui-small-row');
    const title = text('h4', li);
    const b = button(
      t('Show in gallery', '在画廊中查看') + ' · ' + title,
      'ui-small-link',
      () => setView(false, i),
      null,
      false
    );
    b.append(
      thumb(li),
      node('span', 'ui-small-title', title),
      node('span', 'ui-date', text('.sketch-meta > span:first-child', li))
    );
    const link = node('a', 'ui-out', '↗');
    link.href = $('a', li).href;
    link.setAttribute('aria-label', title + ' · ' + text('.sketch-action', li));
    row.append(b, link);
    compact.append(row);
  }
  function syncStrip() {
    controlGallery('pause', listMode || !!$('dialog.ui-modal[open]'));
  }
  function displayView(value, i) {
    listMode = value;
    const label = listMode ? t('Gallery view', '画廊视图') : t('List view', '列表视图');
    document.dispatchEvent(new Event('cover-reset'));
    if (listMode) selectedSketch = i ?? firstSketch();
    sketches.classList.toggle('ui-list-mode', listMode);
    strip.hidden = listMode;
    compact.hidden = !listMode;
    mode.setAttribute('aria-label', label);
    mode.title = label;
    mode.replaceChildren(icon(listMode ? 'tiles' : 'rows'));
    syncStrip();
    if (!listMode) controlGallery('position', i ?? selectedSketch);
    scheduleReadingPosition();
  }
  function setView(value, i) {
    if (listMode === value) return;
    const hadFocus = compact.contains(document.activeElement);
    shift(
      listMode ? compactView : galleryView,
      () => {
        displayView(value, i);
        if (!value && (i !== undefined || sketches.getBoundingClientRect().top < header.offsetHeight - 15))
          snap(sketches);
        if (hadFocus) mode.focus({ preventScroll: true });
      },
      value ? compactView : galleryView
    );
  }

  // Structure is read from the actual localised headings and articles.
  const directory = node('dialog', 'ui-modal ui-index');
  directory.id = 'ui-index';
  const indexLabel = t('Index', '目录');
  const openIndex = button(indexLabel, 'ui-index-btn', () => index(true), 'tiles', false);
  openIndex.setAttribute('aria-controls', directory.id);
  openIndex.setAttribute('aria-haspopup', 'dialog');
  openIndex.setAttribute('aria-keyshortcuts', 'I');
  languageLink.after(openIndex);
  directory.setAttribute('aria-label', t('Page index', '全站目录'));
  const indexTop = node('div', 'ui-top');
  const indexTitle = button(
    t('He Wang, back to top', '王赫，返回顶部'),
    'ui-index-label',
    () => index(false, document.body),
    null,
    false
  );
  indexTitle.append($('.home-link .wordmark').cloneNode(true));
  const back = button(t('Back to page', '返回阅读'), 'ui-back', () => index(false), 'back');
  back.autofocus = true;
  indexTop.append(indexTitle, back);
  const grid = node('div', 'ui-grid');
  const inner = node('div', 'ui-inner');
  inner.append(indexTop, grid);
  directory.append(inner);
  document.body.append(directory);
  const indexPairs = [];
  for (const chapter of chapters) {
    const group = node('section', 'ui-group ui-' + chapter.id);
    const heading = button(text('h2 > span', chapter), 'ui-chapter', () => index(false, $('h2', chapter)));
    heading.append($('.section-mark', chapter).cloneNode(true));
    indexPairs.push([heading, chapter.id]);
    group.append(heading);
    for (const entry of all(':scope > .entry', chapter)) {
      const label = text('h3', entry);
      const meta = text('.entry-meta > span:first-child', entry) || text('.entry-meta', entry);
      const row = button(label, 'ui-row', () => index(false, entry), null, false);
      const title = node('span', 'ui-row-title', label);
      row.append(title, node('span', 'ui-date', meta), icon('next'));
      indexPairs.push([title, 'entry-' + entries.indexOf(entry)]);
      group.append(row);
    }
    if (chapter.contains(sketches)) {
      const sub = button(text('#sketches-title'), 'ui-sub', () => index(false, sketches));
      sub.append(icon('next'));
      group.append(sub);
      const mosaic = node('div', 'ui-mosaic');
      originals.forEach((li, i) => {
        const tile = button(text('h4', li), 'ui-tile', () => index(false, sketches, i));
        const art = thumb(li);
        tile.prepend(art);
        indexPairs.push([art, 'print-' + i]);
        mosaic.append(tile);
      });
      group.append(mosaic);
    }
    grid.append(group);
  }
  function showModal(modal) {
    document.dispatchEvent(new Event('cover-reset'));
    if (modal === directory) directory.append(lens);
    else hideLens();
    modal.showModal();
    if (modal === directory) refreshPointer();
    root.classList.add('ui-in-dialog');
    modal.scrollTop = 0;
    syncStrip();
  }
  function closeModal(modal) {
    document.dispatchEvent(new Event('cover-reset'));
    if (modal === directory) document.body.append(lens);
    modal.close();
    refreshPointer();
    root.classList.remove('ui-in-dialog');
    syncStrip();
  }
  function visit(target, idx) {
    if (typeof idx === 'number') {
      if (listMode) displayView(false, idx);
      else controlGallery('position', idx);
    }
    const d = target.matches('.entry') ? $('details', target) : null;
    if (d) {
      root.classList.add('ui-positioning');
      d.open = true;
    }
    snap(target);
    root.classList.remove('ui-positioning');
    focusTo(target);
  }
  directory.addEventListener('scroll', refreshPointer, { passive: true });
  const directoryView = () => indexPairs;
  function index(show, target, idx) {
    if (show === directory.open) return;
    shift(
      show ? screenView : directoryView,
      () => {
        if (show) showModal(directory);
        else {
          closeModal(directory);
          if (target) visit(target, idx);
        }
      },
      show ? directoryView : screenView
    );
  }
  directory.addEventListener('cancel', (e) => {
    e.preventDefault();
    index(false);
  });

  // One full-resolution reader for every publication, including future figures.
  const viewer = node('dialog', 'ui-modal ui-viewer');
  const toolbar = node('div', 'ui-figure-tools');
  const figureTitle = node('span', 'ui-figure-title');
  const zoom = button(t('Zoom in', '放大图片'), 'ui-circle', () => toggleZoom(), 'expand', false);
  const exit = button(t('Close figure', '关闭图片'), 'ui-circle', () => closeFigure(), 'close', false);
  const plane = node('div', 'ui-plane');
  const picture = node('img', 'ui-image');
  const mat = node('div', 'ui-mat');
  mat.append(picture);
  plane.append(mat);
  toolbar.append(figureTitle, zoom, exit);
  viewer.append(toolbar, plane);
  document.body.append(viewer);
  let source = null;
  function toggleZoom(force, x = 0.5, y = 0.5) {
    const large = force ?? !viewer.classList.contains('ui-zoom');
    viewer.classList.toggle('ui-zoom', large);
    zoom.title = large ? t('Fit to screen', '适应窗口') : t('Zoom in', '放大图片');
    zoom.setAttribute('aria-label', zoom.title);
    zoom.replaceChildren(icon(large ? 'shrink' : 'expand'));
    if (large) {
      plane.scrollLeft = plane.scrollWidth * x - plane.clientWidth / 2;
      plane.scrollTop = plane.scrollHeight * y - plane.clientHeight / 2;
    } else plane.scrollTo(0, 0);
  }
  const figureView = () => [[source, 'figure']];
  const fullView = () => [[picture, 'figure']];
  function openFigure(link) {
    source = link;
    picture.src = $('img', link).src;
    picture.alt = $('img', link).alt;
    figureTitle.textContent = text('h3', link.closest('.entry'));
    viewer.setAttribute('aria-label', figureTitle.textContent);
    toggleZoom(false);
    shift(figureView, () => showModal(viewer), fullView);
  }
  function closeFigure() {
    if (viewer.open) shift(fullView, () => closeModal(viewer), figureView);
  }
  viewer.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeFigure();
  });
  picture.addEventListener('click', (e) => {
    const r = picture.getBoundingClientRect();
    toggleZoom(undefined, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  plane.addEventListener('click', (e) => {
    if (e.target !== picture) closeFigure();
  });
  for (const a of all('.publication-thumbnail'))
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey || e.button) return;
      e.preventDefault();
      openFigure(a);
    });

  // Keep the original chapter navigation intact.
  let stillTimer;
  let readY = scrollY,
    commitRead;
  function setReadingPosition() {
    clearTimeout(commitRead);
    readY = scrollY;
  }
  function rest() {
    clearTimeout(stillTimer);
    root.classList.remove('reading-still');
    if (!reduce())
      stillTimer = setTimeout(() => {
        if (scrollY > welcomeTravel && !reduce()) root.classList.add('reading-still');
      }, 560);
  }
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(commitRead);
      commitRead = setTimeout(setReadingPosition, 85);
      rest();
    },
    { passive: true }
  );
  motionPreference.addEventListener('change', rest);

  // Preserve the visible text anchor and both disclosure groups across languages.
  const details = all('main .entry-details');
  const loc = new URL(location.href);
  function saveLocation(e) {
    if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.button) return;
    e.preventDefault();
    // Focus changes on a sticky language control can scroll the page before
    // the click arrives. Sample the last settled reading position.
    const shift = scrollY - readY;
    const aim = Math.min(innerHeight * 0.32, header.offsetHeight + 130) - shift;
    let current = null,
      min = Infinity;
    for (const row of rows) {
      const { top, bottom } = row.getBoundingClientRect();
      if (top + shift > innerHeight || bottom + shift < 0) continue;
      const dist = Math.max(0, top - aim, aim - bottom);
      if (dist < min) {
        current = row;
        min = dist;
      }
    }
    const url = new URL(languageLink.href);
    url.searchParams.set('anchor', current ? rows.indexOf(current) : 'intro');
    if (current) {
      const r = current.getBoundingClientRect();
      url.searchParams.set('offset', Math.round(r.top + shift));
      if (r.top + shift < -80) url.searchParams.set('ratio', ((aim - r.top) / r.height).toFixed(5));
    } else {
      url.searchParams.set('ratio', (readY / Math.max(1, chapters[0].offsetTop)).toFixed(5));
    }
    url.searchParams.set('opened', details.flatMap((d, i) => (d.open ? [i] : [])).join(','));
    url.searchParams.set('art', listMode ? selectedSketch : firstSketch());
    if (listMode) url.searchParams.set('list', '1');
    url.hash = readY > 4 ? 'reading' : 'top';
    location.href = url.href;
  }
  languageLink.addEventListener('click', saveLocation);
  const q = loc.searchParams;
  function restoreLocation() {
    if (!q.has('anchor')) return;
    root.classList.add('ui-positioning');
    const opened = q.get('opened');
    if (opened) for (const id of opened.split(',')) if (details[+id]) details[+id].open = true;
    const index = Number(q.get('art'));
    const selected = Number.isInteger(index) && originals[index] ? index : 0;
    if (q.get('list') === '1') displayView(true, selected);
    else controlGallery('position', selected);
    const row = rows[Number(q.get('anchor'))];
    function move() {
      measureWelcome();
      let pos;
      if (row) {
        finishArrival(row);
        const r = row.getBoundingClientRect();
        const aim = Math.min(innerHeight * 0.32, header.offsetHeight + 130);
        const at = q.has('ratio') ? aim - Number(q.get('ratio')) * r.height : Number(q.get('offset'));
        pos = r.top + scrollY - at;
      } else pos = chapters[0].offsetTop * Number(q.get('ratio') || 0);
      window.scrollTo({ top: pos, behavior: 'instant' });
      updateReadingPosition({ direct: true });
      setReadingPosition();
    }
    move();
    Promise.all([
      document.fonts.ready,
      new Promise((ok) => window.addEventListener('pageshow', ok, { once: true })),
    ]).then(() => {
      if (!q.has('anchor')) return;
      move();
      const clean = new URL(location.href);
      for (const param of ['anchor', 'offset', 'ratio', 'opened', 'art', 'list'])
        clean.searchParams.delete(param);
      clean.hash = '';
      root.classList.remove('ui-positioning');
      try {
        history.replaceState(history.state, '', clean.href);
        history.scrollRestoration = 'auto';
      } catch {}
    });
  }

  document.addEventListener('keydown', (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.repeat ||
      viewer.open ||
      e.target.closest('input,textarea,select,[contenteditable]')
    )
      return;
    if (e.key.toLowerCase() === 'i') {
      e.preventDefault();
      index(!directory.open);
    }
  });
  rest();
  restoreLocation();
})();
