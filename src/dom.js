// HTML 로 그리는 UI 층.
// 게임 캔버스 위에 1136x640 크기의 투명한 판을 겹쳐 두고, 캔버스가 화면에서 커지거나 작아지면 같이 맞춘다.
// 글자를 브라우저가 실제 화면 해상도로 그려서 창 크기와 상관없이 또렷하다.
// 메뉴 좌표는 가운데 960x640 기준이고(.ui-root), 화면 끝까지 채우는 것은 .full 을 붙인다. 꾸밈은 src/ui-theme.css.
import './ui-theme.css';
import './ui-scenes.css';
import { VIEW_W } from './view.js';
import { ICON_SPRITE } from './icons.js';
import { josa } from './josa.js';
import { sfx } from './sound.js';

let layer = null;
// 마지막으로 본 마우스 자리. 화면이 새로 열려 커서 밑에 메뉴가 나타난 것과, 사람이 마우스를 움직인 것을 구분한다
let mouse = '';

// UI 판을 만들고 캔버스 위치에 맞춘다 (처음 한 번)
export function uiLayer(game) {
  if (layer) return layer;
  document.body.insertAdjacentHTML('afterbegin', ICON_SPRITE);
  layer = document.createElement('div');
  layer.id = 'ui-layer';
  document.body.appendChild(layer);
  window.addEventListener('pointermove', (e) => { mouse = `${e.clientX},${e.clientY}`; });
  const sync = () => {
    const c = game.canvas;
    if (!c) return;
    const r = c.getBoundingClientRect();
    if (!r.width) return;
    const k = r.width / VIEW_W;
    layer.style.left = `${r.left}px`;
    layer.style.top = `${r.top}px`;
    layer.style.transform = `scale(${k})`;
    layer.style.setProperty('--k', k);
  };
  game.scale.on('resize', sync);
  window.addEventListener('resize', sync);
  // 처음 몇 번은 캔버스 크기가 늦게 잡히므로 한동안 매 프레임 맞춘다
  game.events.on('postrender', sync);
  sync();
  return layer;
}

// 작은 요소 만들기 도우미. h('div', { class: 'a', onclick }, '글자', 자식…)
// 글자는 textContent 로만 넣는다 (게임 데이터가 HTML 로 해석되지 않게).
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (v == null || v === false) return;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  });
  kids.flat(Infinity).forEach((c) => {
    if (c == null || c === false) return;
    el.appendChild(c instanceof Node ? c : document.createTextNode(josa(c)));
  });
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
// 선 아이콘 (src/icons.js 의 symbol id 에서 'i-' 를 뺀 이름)
export function icon(name, cls = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', `ico ${cls}`);
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${/^[ie]-/.test(name) ? name : `i-${name}`}`);
  svg.appendChild(use);
  return svg;
}

// 행동력 불꽃 n개 중 on 개를 켠다
export function flames(on, n) {
  return h('span', { class: 'flames' }, Array.from({ length: n }, (_, i) => icon('i-flame', i < on ? '' : 'off')));
}

// 재료/물건 그림 (public/assets/hd/<물건>.webp)
export function itemArt(id, cls = '') {
  return h('img', { class: `item-art ${cls}`, src: `assets/hd/${id}.webp`, alt: '' });
}

// 화면을 가득 채우는 장면 그림. zoom, at 으로 한 부분을 당겨 보여 준다 (오두막 그림 한 장으로 책상, 가마솥, 침대를 나눠 쓴다)
export function sceneArt(name, { zoom = 1, at = '50% 50%', cls = '' } = {}) {
  return h('div', { class: `full scene-art ${cls}`, style: { backgroundImage: `url(assets/scenes/${name}.webp)`, backgroundSize: `${zoom * 100}%`, backgroundPosition: at } });
}

// 장면 그림 속 물건에 붙는 이름표. x, y 는 이름표 가운데, glow 는 고르면 빛나는 자리 [x, y, 너비, 높이]
export function hotspot({ x, y, glow, title, desc, iconName, cost, onClick, disabled, hot, key, cls = '' }) {
  const [gx, gy, gw, gh] = glow;
  return h('button', {
    class: `spot nav ${disabled ? 'disabled' : ''} ${cls}`, type: 'button', 'data-key': key || title, 'data-hot': hot,
    style: { left: `${gx - gw / 2}px`, top: `${gy - gh / 2}px`, width: `${gw}px`, height: `${gh}px` },
    onclick: disabled ? null : onClick,
  },
  h('i', { class: 'halo' }),
  h('span', { class: 'plaque', style: { left: `${x - gx + gw / 2}px`, top: `${y - gy + gh / 2}px` } },
    icon(iconName), h('b', {}, title), cost != null ? h('span', { class: 'cost' }, cost) : null, hot ? h('kbd', {}, hot) : null,
    desc ? h('span', { class: 'say' }, desc) : null));
}

// 장면에 붙는 UI 뿌리. 장면이 끝나면 지우고, 멈춰 있는 동안(다른 메뉴가 위에 열림)은 숨긴다.
export function mount(scene, cls = '', { hideWhenPaused = true } = {}) {
  uiLayer(scene.game);
  const root = h('div', { class: `ui-root ${cls}` });
  layer.appendChild(root);
  const ev = scene.events;
  const show = () => { root.style.display = ''; };
  const hide = () => { root.style.display = 'none'; };
  const remove = () => {
    root.remove();
    ev.off('pause', hide); ev.off('resume', show); ev.off('sleep', hide); ev.off('wake', show);
  };
  if (hideWhenPaused) { ev.on('pause', hide); ev.on('resume', show); ev.on('sleep', hide); ev.on('wake', show); }
  ev.once('shutdown', remove);
  ev.once('destroy', remove);
  return root;
}

// 방향키가 향한 쪽에서 가장 가까운 칸의 번호. 그쪽에 아무것도 없으면 반대쪽 끝으로 돈다.
function towards(list, i, k) {
  const boxes = list.map((el) => el.getBoundingClientRect());
  const me = boxes[i];
  const side = k === 'ArrowLeft' || k === 'ArrowRight';
  const dir = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1;
  const span = (r) => (side ? [r.left, r.right, r.top, r.bottom] : [r.top, r.bottom, r.left, r.right]);
  const [a0, a1, c0, c1] = span(me);
  let best = -1;
  let bestD = Infinity;
  let wrap = -1;
  let wrapD = Infinity;
  boxes.forEach((r, n) => {
    if (n === i) return;
    const [b0, b1, d0, d1] = span(r);
    const ahead = dir * ((b0 + b1) / 2 - (a0 + a1) / 2);
    const off = Math.max(0, Math.max(c0, d0) - Math.min(c1, d1)); // 옆으로 벗어난 만큼
    const skew = Math.abs((c0 + c1) / 2 - (d0 + d1) / 2);
    if (ahead > Math.min(a1 - a0, b1 - b0) * 0.4) {
      const d = ahead + off * 3 + skew * 0.3;
      if (d < bestD) { bestD = d; best = n; }
    } else if (off === 0) {
      const d = ahead + skew * 0.3;
      if (d < wrapD) { wrapD = d; wrap = n; }
    }
  });
  if (best >= 0) return best;
  return wrap >= 0 ? wrap : i;
}

// 키보드로 메뉴 고르기: 방향키는 화면에서 그쪽에 보이는 칸으로 옮기고 Space/Enter 로 누르고 Esc 로 뒤로.
// root 안에서 class 'nav' 인 요소(눌리지 않는 것은 빼고)가 대상이다.
// 마우스를 움직여 올려도 같은 칸이 골라진다 (가만히 있는 마우스는 처음 고른 칸을 빼앗지 않는다).
// jump(el, key): 방향키로 갈 칸의 data-key 를 돌려주면 그 칸으로 간다.
// onArrow(el): 방향키로 새 칸을 골랐을 때.
export function keyNav(scene, root, { back, jump, onArrow } = {}) {
  let idx = 0;
  const items = () => [...root.querySelectorAll('.nav')].filter((el) => !el.classList.contains('disabled') && el.offsetParent);
  const mark = (list, i) => {
    list.forEach((el, k) => el.classList.toggle('sel', k === i));
    idx = i;
  };
  const nav = {
    refresh(keep = true) {
      const list = items();
      if (!list.length) return;
      const cur = keep ? list.findIndex((el) => el.dataset.key && el.dataset.key === nav.lastKey) : -1;
      mark(list, cur >= 0 ? cur : Math.min(keep ? idx : 0, list.length - 1));
    },
    // 그 칸을 골라 둔다
    focus(key) {
      const list = items();
      const i = list.findIndex((el) => el.dataset.key === key);
      if (i >= 0) mark(list, i);
    },
    lastKey: null,
  };
  root.addEventListener('pointermove', (e) => {
    if (`${e.clientX},${e.clientY}` === mouse) return;
    const el = e.target.closest('.nav');
    if (!el || el.classList.contains('disabled')) return;
    const list = items();
    const i = list.indexOf(el);
    if (i >= 0 && !(i === idx && el.classList.contains('sel'))) mark(list, i);
  });
  // 누른 칸을 기억해 두면 화면을 다시 그린 뒤에도 그 칸이 골라져 있다
  root.addEventListener('click', (e) => {
    const el = e.target.closest('.nav');
    if (el && !el.classList.contains('disabled')) nav.lastKey = el.dataset.key || null;
  }, true);
  const onKey = (e) => {
    if (!scene.sys.isActive() || e.repeat || root.style.display === 'none') return;
    const list = items();
    const k = e.key;
    if (/^Arrow/.test(k) && list.length) {
      e.preventDefault();
      if (idx >= list.length) idx = 0;
      const to = jump ? jump(list[idx], k) : null;
      const at = to ? list.findIndex((el) => el.dataset.key === to) : -1;
      mark(list, at >= 0 ? at : towards(list, idx, k));
      list[idx].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (onArrow) onArrow(list[idx]);
      sfx('move', { vol: 0.4 });
      return;
    }
    if ((k === ' ' || k === 'Enter') && list[idx]) {
      e.preventDefault();
      list[idx].click();
      return;
    }
    if (k === 'Escape' && back) { e.preventDefault(); back(); }
    if (/^[1-9]$/.test(k)) {
      const hot = root.querySelector(`.nav[data-hot="${k}"]:not(.disabled)`);
      if (hot) { e.preventDefault(); hot.click(); }
    }
  };
  window.addEventListener('keydown', onKey);
  scene.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
  scene.events.once('destroy', () => window.removeEventListener('keydown', onKey));
  return nav;
}

// 패널: 이름표(tab)와 아이콘이 달린 이끼색 판
export function panelEl({ x, y, w, hgt, title, iconName, cls = '' }, ...kids) {
  return h('div', { class: `panel ${cls}`, style: { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: hgt ? `${hgt}px` : null } },
    title ? h('div', { class: 'tab' }, iconName ? icon(iconName) : null, title) : null,
    ...kids);
}

// 목록 한 줄: 아이콘 + 제목 + 설명 + 오른쪽 꼬리표(행동력 등)
export function actRow({ iconName, art, title, desc, cost, onClick, disabled, cls = '', key, hot }) {
  return h('div', {
    class: `act nav ${disabled ? 'disabled' : ''} ${cls}`,
    'data-key': key || title,
    'data-hot': hot,
    onclick: disabled ? null : onClick,
  },
  h('div', { class: 'icon' }, art || (iconName ? icon(iconName) : null)),
  h('div', { class: 'txt' }, h('b', {}, title), desc ? h('span', {}, desc) : null),
  cost != null ? h('div', { class: 'cost' }, cost) : h('div'));
}

// 행동력 꼬리표 (불꽃 + 숫자)
export function apCost(n) {
  return [icon('i-flame', 'tiny'), `${n}`];
}

// 일반 버튼
export function btn(label, onClick, { cls = '', disabled = false, iconName, key, hot } = {}) {
  return h('button', {
    class: `btn nav ${disabled ? 'disabled' : ''} ${cls}`,
    'data-key': key || label,
    'data-hot': hot,
    onclick: disabled ? null : onClick,
    type: 'button',
  }, iconName ? icon(iconName) : null, h('span', {}, label));
}

// 짧게 떴다가 사라지는 글자 (피해 숫자 등). x, y 는 게임 좌표.
export function popText(root, text, x, y, cls = '') {
  const el = h('div', { class: `pop ${cls}`, style: { left: `${x}px`, top: `${y}px` } }, text);
  root.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
  return el;
}
