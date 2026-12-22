// HTML 로 그리는 UI 층.
// 게임 캔버스 위에 960x640 크기의 투명한 판을 겹쳐 두고, 캔버스가 화면에서 커지거나 작아지면 같이 맞춘다.
// 글자를 브라우저가 실제 화면 해상도로 그려서 창 크기와 상관없이 또렷하다.
// 좌표는 게임 좌표(960x640)와 같다. 꾸밈은 src/ui-theme.css.
import './ui-theme.css';
import { VIEW_W, VIEW_H } from './view.js';
import { ITEMS } from './data.js';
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

// 재료/물건 그림. 고화질 그림이 있으면 쓰고, 없으면 종류별 아이콘에 색을 입힌다.
const ITEM_ART = new Set(['acorn', 'bane', 'berry', 'book_mist', 'book_moss', 'book_star', 'crystal', 'dust', 'frost',
  'gloom', 'herb', 'moss', 'mushroom', 'petal', 'rbook_1', 'rbook_2', 'sap', 'seed', 'twig', 'water', 'wing']);
const KIND_ICON = { use: 'flask', perm: 'flask', part: 'lantern', sell: 'coin', gift: 'heart-line', food: 'bowl', mat: 'leaf', book: 'book', rbook: 'book' };
const ITEM_COLOR = {
  potion: '#e3604e', hipotion: '#ff8a6a', ether: '#9a7be0', bomb: '#9fb7c9', icebottle: '#9fdcff', venom: '#9be07a',
  guardcharm: '#f3d68e', speedcharm: '#8fe3d0', vitalis: '#e3604e', manalis: '#f4a23c', sagelis: '#9a7be0',
  windlis: '#8fe3d0', senselis: '#b9e07a', wick: '#f4a23c', lampshade: '#f3d68e', lampcore: '#ffcf6a',
  sachet: '#e7a6c8', dye: '#7fbf5a', cookie: '#f3c98e', tea: '#f3b8c8', pie: '#e3604e', stew: '#c79a5a', soup: '#bfe4ff',
};
export function itemArt(id, cls = '') {
  if (ITEM_ART.has(id)) return h('img', { class: `item-art ${cls}`, src: `assets/hd/${id}.webp`, alt: '' });
  const it = ITEMS[id] || {};
  const col = ITEM_COLOR[id] || (it.color != null ? `#${it.color.toString(16).padStart(6, '0')}` : '#f3d68e');
  const el = h('span', { class: `item-art glyph ${cls}`, style: { color: col } }, icon(KIND_ICON[it.kind] || 'leaf'));
  return el;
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

// 키보드로 메뉴 고르기: 방향키로 옮기고 Space/Enter 로 누르고 Esc 로 뒤로.
// root 안에서 class 'nav' 인 요소(눌리지 않는 것은 빼고)를 차례로 돈다.
// 마우스를 움직여 올려도 같은 칸이 골라진다 (가만히 있는 마우스는 처음 고른 칸을 빼앗지 않는다).
// jump(el, key): 방향키로 갈 칸의 data-key 를 돌려주면 차례 대신 그 칸으로 간다.
// onArrow(el): 방향키로 새 칸을 골랐을 때.
export function keyNav(scene, root, { back, columns = 1, jump, onArrow } = {}) {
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
    let step = 0;
    if (k === 'ArrowDown') step = columns;
    else if (k === 'ArrowUp') step = -columns;
    else if (k === 'ArrowRight') step = 1;
    else if (k === 'ArrowLeft') step = -1;
    if (step && list.length) {
      e.preventDefault();
      const to = jump && list[idx] ? jump(list[idx], k) : null;
      const at = to ? list.findIndex((el) => el.dataset.key === to) : -1;
      mark(list, at >= 0 ? at : (idx + step + list.length) % list.length);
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
