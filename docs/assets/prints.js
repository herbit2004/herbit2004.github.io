// Build the flat vector prints once, then let CSS move individual layers.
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

  const ink = '#242143', paper = '#fff5d8', gold = '#ffcc54', coral = '#ff7159';
  const shape = (parent, fill, d, motion) => layer(parent, fill, motion, 'path', { d });
  const circle = (parent, fill, cx, cy, r) => layer(parent, fill, null, 'circle', { cx, cy, r });
  const ground = (print, color) => shape(print, color, 'M0 0H360V200H0Z');
  const sparkle = 'M0 -18Q2 -2 17 0Q2 2 0 18Q-2 2 -17 0Q-2 -2 0 -18Z';

  function sf2(print) {
    print.innerHTML = `
      <rect width="360" height="200" fill="#ffcc54"/>
      <g transform="rotate(-7 180 100)">
        <rect x="52" y="31" width="256" height="141" rx="14" fill="#242143"/>
        <rect x="56" y="35" width="248" height="126" rx="10" fill="#ab9aff"/>
        <rect x="65" y="44" width="140" height="47" rx="5" fill="#242143"/>
        <path fill="#514b83" d="M100 46h1v43h-1zM135 46h1v43h-1zM170 46h1v43h-1z"/>
        <g class="hb-notes"></g>
        <path class="hb-head" transform="translate(3.69 0)" fill="#fff5d8" d="M102 45h12l-5 7v37h-2V52Z"/>
        <g transform="translate(229 67)"><circle r="16.2" stroke="#242143" stroke-width="3.7" fill="#fff5d8"/><path class="hb-knob" fill="#242143" d="M-2 -14h4v13h-4z"/></g>
        <g transform="translate(272 67)"><circle r="16.2" stroke="#242143" stroke-width="3.7" fill="#fff5d8"/><path class="hb-knob" fill="#242143" d="M-2 -14h4v13h-4z"/></g>
        <rect x="63" y="99" width="234" height="60" rx="5" fill="#242143"/>
        <g class="hb-keys"></g>
      </g>
      <path fill="#fff5d8" d="M37 18q2 18 19 20-17 2-19 20-2-18-19-20 17-2 19-20"/>
      <path fill="#242143" d="M332 135q1 14 14 15-13 1-14 15-1-14-14-15 13-1 14-15"/>`;

    const notes=print.querySelector('.hb-notes');
    const keys=print.querySelector('.hb-keys');
    const mint='#76e4bd';
    for(const [x,y,width,fill] of [[72,74,26,mint],[99,63,18,mint],[119,53,35,coral],
      [136,74,30,gold],[156,63,20,mint],[178,53,18,coral]]) {
      layer(notes,fill,null,'rect',{x,y,width,height:7,rx:2});
    }
    for(let i=0;i<10;i++) layer(keys,i===2?mint:i===7?coral:paper,null,'rect',
      {x:66+i*23,y:101,width:21,height:52,rx:3});
    for(const i of [1,2,4,5,6,8,9]) layer(keys,ink,null,'rect',{x:59+i*23,y:99,width:12,height:34,rx:2});
  }

  function keys(print) {
    ground(print, '#ff8068');
    const keyboard = layer(print, ink, null, 'g', { transform: 'translate(172 115) rotate(-19)' });
    shape(keyboard, ink, 'M-240 -71H240V78H-240Z');
    for (let i = -5; i <= 5; i++) {
      const accent = i === -2 || i === 1;
      layer(keyboard, accent ? (i < 0 ? '#6fe3b6' : gold) : paper,
        'translateY(' + (accent ? 11 : i === 3 ? 7 : -3) + 'px)', 'rect',
        { x: i * 44 - 21, y: -65, width: 42, height: 132, rx: 5 });
    }
    for (let i = -5; i < 5; i++) {
      if ([2, 6].includes((i + 9) % 7)) continue;
      layer(keyboard, ink, 'translateY(' + (i === 0 ? 9 : -2) + 'px)', 'rect',
        { x: i * 44 + 9, y: -69, width: 26, height: 84, rx: 4 });
    }
    layer(print, ink, null, 'path', { d: sparkle, transform: 'translate(42 42)' });
    layer(print, paper, null, 'path', { d: sparkle, transform: 'translate(323 165) scale(.8)' });
  }

  function pet(print) {
    print.innerHTML = `
      <rect width="360" height="200" fill="#a6acff"/>
      <g transform="translate(61 20) scale(8)" shape-rendering="crispEdges">
        <path fill="#716ed4" d="M2 18H28V19H26V20H4V19H2Z"/>
        <g class="hb-tail">
          <path fill="#242143" d="M18 14h5v-4h1V9h4v1h1v6h-1v1h-1v1h-9Z"/>
          <path fill="#ffcc54" d="M19 15h5v-4h4v5h-1v1h-8Z"/>
          <path fill="#fff5d8" d="M24 10h4v2h-4Z"/>
        </g>
        <g class="hb-cat">
          <path fill="#242143" d="M4 1H7V2H8V3H9V4H15V3H16V2H17V1H20V6H21V12H20V13H19V14H20V17H21V18H4V17H3V16H4V14H5V13H4V12H3V6H4Z"/>
          <path fill="#ffcc54" d="M5 2H7V3H8V4H9V5H15V4H16V3H17V2H19V7H20V12H18V13H6V12H4V7H5ZM6 14H18V15H20V17H5V16H6Z"/>
          <path fill="#ff7159" d="M6 4H7V5H8V6H6ZM18 4H17V5H16V6H18ZM10 5H11V7H10ZM13 5H14V7H13Z"/>
          <path fill="#fff5d8" d="M7 11H9V10H15V11H17V13H7ZM9 14H15V18H9ZM5 16H8V18H4V17H5ZM16 16H19V18H16Z"/>
          <g class="hb-face">
            <path class="hb-eyes" fill="#242143" d="M7 8H9V10H7ZM15 8H17V10H15Z"/>
            <path fill="#242143" d="M11 10H13V11H11ZM10 11H11V12H10ZM13 11H14V12H13Z"/>
            <path fill="#ff7159" d="M5 10H7V11H5ZM17 10H19V11H17Z"/>
          </g>
        </g>
        <path class="hb-heart" fill="#ff514d" d="M23 2H25V3H26V2H28V3H29V5H28V6H27V7H26V8H25V7H24V6H23V5H22V3H23Z"/>
        <path fill="#fff5d8" d="M-3 8H-2V9H-1V10H-2V11H-3V10H-4V9H-3ZM31 14H32V15H33V16H32V17H31V16H30V15H31Z"/>
      </g>`;
  }

  function campus(print) {
    print.innerHTML = `
      <rect width="360" height="200" fill="#8dc6ff"/>
      <g class="hb-land">
        <g class="hb-coast"></g>
        <path class="hb-trail" opacity="0" d="M-10 96C42 111 84 56 114 70S110 128 151 125S200 91 242 106S311 170 345 120S360 86 390 66" pathLength="100" stroke="#242143" fill="none" stroke-dasharray="1 2.3" stroke-linecap="round" stroke-width="3.5"/>
      </g>
      <ellipse cx="180" cy="135" rx="18" ry="4.2" fill="#242143"/>
      <g class="hb-pin">
        <path d="M180 135C161 112 137 94 137 67a43 43 0 1 1 86 0c0 27-24 45-43 68Z" fill="#ff7159" stroke="#242143" stroke-width="2"/>
        <circle cx="180" cy="67" r="17" fill="#fff5d8"/><circle cx="180" cy="67" r="11" fill="#242143"/>
      </g>`;

    const coast = print.querySelector('.hb-coast');
    const d='M-100 75C30 230 69 73 160 112S282 177 294 92S369 57 466 -24V-241H-100Z';
    for (let i=0;i<15;i++) {
      const fill=i<5?'#8dc6ff':i===5?paper:i<10?'#83e2b8':'#b7ee8d';
      layer(coast,fill,null,'path',{d,transform:'translate('+(23-i*4)+' '+(93-i*17)+')',
        stroke:i<5?'#3f77ba':'#1a765c','stroke-width':1.7});
    }
  }

  function story(print) {
    // The lighthouse keeper in the story generator's sample prompt.
    ground(print, '#4840a1');
    for (const [x, y, k] of [[52, 32, .52], [150, 51, .32], [307, 83, .79], [113, 161, .41]]) {
      layer(print, paper, null, 'path', { d: sparkle, transform: 'translate(' + x + ' ' + y + ') scale(' + k + ')' });
    }
    const beam = shape(print, gold, 'M242 50L-60 28V197Z', 'rotate(14deg)');
    beam.style.transformOrigin = '242px 50px';
    shape(print, '#9187f1', 'M0 159Q40 145 87 162T181 162T280 160T380 155V200H0Z');
    shape(print, ink, 'M211 174L224 60H256L269 174ZM214 58H266V65H214ZM217 37L240 16L263 37Z');
    shape(print, paper, 'M214 174L226 65H254L266 174ZM224 37H256V58H224Z');
    shape(print, coral, 'M224 81L255 70L257 92L221 105ZM218 128L259 112L262 137L215 154Z');
    shape(print, gold, 'M228 42H252V54H228Z');
    shape(print, ink, 'M0 178Q36 151 89 176T181 178Q234 139 288 161T370 158V210H0Z', 'translateY(-6px)');
    shape(print, '#8e94ff', 'M0 197Q35 171 96 191T220 192T360 186V208H0Z', 'translateY(-3px)');
  }

  function knowledge(print) {
    ground(print, '#78dbbf');
    shape(print, ink, 'M47 169H313L282 182H78ZM71 87Q124 76 180 103Q236 76 289 87L311 170H49Z');
    shape(print, coral, 'M73 90Q134 79 180 109Q226 79 287 90L306 166H54Z');
    shape(print, ink, 'M81 75Q130 66 180 95Q230 66 279 75L298 161Q236 151 180 173Q124 151 62 161Z');
    shape(print, gold, 'M85 79Q135 72 180 99Q225 72 275 79L293 156Q238 147 180 169Q122 147 67 156Z');
    const pages = layer(print, 'none', 'translateY(-3px)', 'g');
    shape(pages, ink, 'M92 62Q139 66 180 95Q221 66 268 62L285 150Q234 146 180 171Q126 146 75 150Z');
    shape(pages, paper, 'M95 66Q145 74 178 99V165Q129 142 80 146ZM265 66Q215 74 182 99V165Q231 142 280 146Z');
    layer(pages, 'none', null, 'path', { d: 'M98 118q35 3 64 18m-66-6q37 3 66 17m100-29q-35 3-64 18m66-6q-37 3-66 17', stroke: '#b9a5f2', 'stroke-width': 3 });
    const graph = layer(print, 'none', 'translateY(-9px)', 'g', { stroke: ink, 'stroke-width': 3.5 });
    shape(graph, 'none', 'M72 41L134 95L180 49L229 94L288 38M134 95L130 24L180 49L234 23L229 94');
    const iris = '#9e95ff';
    for (const [x, y, r, color] of [[72,41,10,gold], [130,24,8,paper], [134,95,13,iris],
      [180,49,20,coral], [229,94,13,gold], [234,23,8,paper], [288,38,10,iris], [180,49,4,ink]]) {
      circle(graph, color, x, y, r);
    }
    shape(print, paper, 'M32 67q2 15 16 17-14 2-16 17-2-15-16-17 14-2 16-17m289 34q2 15 16 17-14 2-16 17-2-15-16-17 14-2 16-17', 'translateY(5px)');
    shape(print, ink, 'M45 119q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9m266-60q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9');
  }

  const sketchArt = { sf2, keys, pet, campus, story, knowledge };
  // Reuse the finished SVG for the loop's other copies.
  const cache = new Map();
  for (const print of document.querySelectorAll('.sketch-print')) {
    const key = print.dataset.sketch;
    if (!Object.hasOwn(sketchArt, key)) continue;
    if (cache.has(key)) {
      print.append(...Array.from(cache.get(key).children, el => el.cloneNode(true)));
      continue;
    }
    sketchArt[key](print);
    cache.set(key, print);
  }
})();
