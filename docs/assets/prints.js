// Three small vector prints. Build the layers once, then let CSS move them.
(() => {
  function layer(parent, fill, motion, tag = 'path', attributes = {}) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    element.setAttribute('fill', fill);
    if (motion) {
      element.setAttribute('class', 'print-layer');
      element.style.setProperty('--shift', motion);
      element.style.setProperty('--order', parent.childElementCount);
    }
    parent.append(element);
    return element;
  }

  function markets(print) {
    // A family of changing slopes, without axes or implied price data.
    for (let i = 0; i < 19; i++) {
      const t = i / 18;
      const y = 188 + t * 157;
      const crest = 10 + t * 250;
      const valley = 246 + t * 82;
      const end = -5 + t * 196;
      const fill = i < 6 ? '#fff2bd' : i < 12 ? '#ff7956' : '#28234c';
      const d = 'M-80 ' + y + ' C 64 ' + (y+94) + ' 80 ' + crest + ' 184 ' + (crest + 82) +
        ' S 332 ' + valley + ' 400 ' + (valley - 122) +
        ' S 524 ' + end + ' 626 ' + (end + 16) + ' V430 H-80Z';
      layer(print, fill, 'translate(' + (34 * Math.sin(t * 5 - .6)) + 'px, ' +
        (-4 - t * 40) + 'px)', 'path', {d, stroke: i < 12 ? '#28234c' : '#ffd16b'});
    }
  }

  function documents(print) {
    const sheet = 'M-90 0V-240H46L90-196V0Z';
    for (let i = 0; i < 15; i++) {
      const angle = -67 + 8.2 * i;
      const fill = i < 5 ? '#5154ce' : i < 10 ? '#919afe' : i < 14 ? '#f7f2dd' : '#ff8a66';
      const group = layer(print, fill, 'rotate(' + (i * -2 + 8) + 'deg)', 'g');
      const page = layer(group, fill, null, 'g', {transform: 'translate(278 312) rotate(' + angle + ')'});
      layer(page, fill, null, 'path', {d: sheet});
      layer(page, '#272555', null, 'path', {d: 'M46-240V-196H90Z'});
      if (i === 14) {
        layer(page, 'none', null, 'path', {
          d: 'M-61-162H61M-61-140H61M-61-118H22', 'stroke-width': '6',
        });
      }
    }
  }

  function energy(print) {
    // Mirrored fans share a stem like a pair of folded leaves.
    for (let side = 0; side < 2; side++) {
      const branch = layer(print, 'none', null, 'g', {
        transform: side ? 'translate(267 336) rotate(9)' : 'translate(267 336) scale(-1 1) rotate(-8)',
      });
      for (let i = 0; i < 13; i++) {
        const angle = 5.3 * i - 5;
        const fill = side ? (i < 6 ? '#e0f785' : '#65d6a5') : (i < 8 ? '#106557' : '#f5f3ce');
        const leaf = layer(branch, fill, 'rotate(' + (-13 + i * 1.7) + 'deg)', 'g');
        const h = (side ? 345 : 260) + 43 * Math.sin(i * .3);
        const d = 'M0 0Q-111 ' + (-h * .51) + ' 0 ' + (-h) + 'Q107 ' + (-h * .43) + ' 0 0Z';
        layer(leaf, fill, null, 'path', {
          d, transform: 'rotate(' + angle + ')', stroke: !side && i < 8 ? '#80e5b2' : '#133931',
        });
      }
    }
  }

  const draw = { 'king-armour': markets, 'tender-ai': documents, 'auto-esg': energy };
  for (const entry of document.querySelectorAll('.project-entry')) {
    const print = entry.querySelector('.project-print');
    if (print) draw[entry.dataset.brand]?.(print);
  }
})();
