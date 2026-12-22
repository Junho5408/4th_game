import Phaser from 'phaser';
import { ZONES, MONSTERS } from '../data.js';
import { MAPS, arrival } from '../maps.js';
import { paintMap } from '../minimap.js';
import { currentGoal, goalSpot } from '../goals.js';
import {
  mount, h, icon, keyNav, btn, sceneArt,
} from '../dom.js';

const X = (c) => 8 + c * 260;
const Y = (r) => 92 + r * 158;
const CARD_W = 164;
const CARD_H = 126;

// 숲 지도 (M 키): 구역들이 어떻게 이어졌는지 보여 준다.
// 등불 이정표에서 열면(travel) 불을 켜 둔 다른 구역으로 바로 갈 수 있다. 행동력은 들지 않는다.
export class WorldMapScene extends Phaser.Scene {
  constructor() { super('WorldMap'); }

  init(data) { this.travel = !!(data && data.travel); }

  create() {
    const s = this.registry.get('state');
    this.root = mount(this, 'map-root');
    this.nav = keyNav(this, this.root, { back: () => this.close() });
    const onKey = (e) => { if (e.code === 'KeyM' && !e.repeat) this.close(); };
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));

    const ids = Object.keys(ZONES).sort((a, b) => ZONES[a].at[1] - ZONES[b].at[1] || ZONES[a].at[0] - ZONES[b].at[0]);
    const goal = goalSpot(s);
    this.goalZone = goal && goal.zone;
    this.root.replaceChildren(
      sceneArt('map_paper'),
      h('header', { class: 'page-head bare' }, h('h2', {}, '숲 지도'), h('div', { class: 'spacer' }),
        h('span', { class: 'chipc' }, h('i', { class: 'goal-dot' }), currentGoal(s).title)),
      this.links(s),
      ...ids.map((id) => this.card(s, id)),
      h('footer', { class: 'page-foot' },
        h('div', { class: 'lead' }, this.travel
          ? '불을 켠 이정표가 있는 곳을 고르면 바로 이동해요. 행동력은 들지 않아요.'
          : '구역마다 있는 등불 이정표에 불을 켜면, 이정표끼리 바로 오갈 수 있어요.'),
        btn('닫기', () => this.close(), { iconName: 'back', key: 'close' })));
    this.nav.refresh();
  }

  // 구역을 잇는 길: 열린 길은 실선, 막힌 길은 점선
  links(s) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'maplinks');
    svg.setAttribute('viewBox', '0 0 960 640');
    const done = new Set();
    const mid = ([c, r]) => [X(c) + CARD_W / 2, Y(r) + CARD_H / 2];
    Object.entries(MAPS).forEach(([a, m]) => m.exits.forEach((e) => {
      const key = [a, e.to].sort().join();
      if (done.has(key)) return;
      done.add(key);
      const back = MAPS[e.to].exits.find((b) => b.to === a);
      const need = e.need || (back && back.need);
      const [x1, y1] = mid(ZONES[a].at);
      const [x2, y2] = mid(ZONES[e.to].at);
      const line = document.createElementNS(NS, 'line');
      Object.entries({ x1, y1, x2, y2, class: !need || s.guardians[need] ? 'open' : 'shut' }).forEach(([k, v]) => line.setAttribute(k, v));
      svg.appendChild(line);
    }));
    return svg;
  }

  card(s, id) {
    const z = ZONES[id];
    const seen = !!s.visited[id];
    const here = s.zone === id;
    const lit = !!s.lamps[id];
    const can = this.travel && lit && !here;
    const thumb = h('canvas');
    if (seen) paintMap(thumb, id, s, 146, 70);
    const note = here ? '지금 여기' : !s.canEnter(id) ? `${MONSTERS[z.open].name} 너머` : seen ? z.desc : '아직 가 보지 않은 곳';
    return h('button', {
      class: `mapcard ${here ? 'here' : ''} ${seen ? '' : 'unseen'} ${can ? 'nav' : ''} ${this.travel && !can && !here ? 'off' : ''}`,
      type: 'button', 'data-key': `zone-${id}`, disabled: !can,
      style: { left: `${X(z.at[0])}px`, top: `${Y(z.at[1])}px`, width: `${CARD_W}px`, height: `${CARD_H}px` },
      onclick: can ? () => this.go(id) : null,
    },
    h('div', { class: 'thumb' }, seen ? thumb : icon('map')),
    h('b', {}, lit ? icon('lantern', 'tiny') : null, z.name),
    h('span', {}, note),
    this.goalZone === id ? h('i', { class: 'goal-dot', title: '지금 목표가 있는 곳' }) : null);
  }

  go(id) {
    this.scene.stop();
    this.scene.resume('World');
    this.scene.get('World').travel(id, arrival(id));
  }

  close() {
    this.scene.stop();
    this.scene.resume('World');
  }
}
