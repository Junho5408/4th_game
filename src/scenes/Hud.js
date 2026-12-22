import Phaser from 'phaser';
import { DAY_LIMIT, SEASON_TRIALS } from '../data.js';
import { paintMap } from '../minimap.js';
import { mount, h, icon, flames, itemArt } from '../dom.js';
import { soundButton, sfx } from '../sound.js';
import { currentGoal, trialWarning } from '../goals.js';

// 이 장면들이 켜져 있으면 알림까지 모두 숨긴다. 상태 표시는 필드와 오두막에서만 보인다 (다른 화면은 제 머리줄을 쓴다)
const FULLSCREEN = ['Battle', 'Minigame', 'Ending', 'Title', 'Story'];
const RING = 2 * Math.PI * 35;

// 화면 위쪽 상태 표시(날짜 다이얼, 행동력 불꽃, HP/MP), 아래쪽 상호작용 안내, 오른쪽 아래 알림
export class HudScene extends Phaser.Scene {
  constructor() { super('Hud'); }

  create() {
    const root = mount(this, 'hud-root', { hideWhenPaused: false });
    this.root = root;

    this.ringFill = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ring.setAttribute('class', 'ring');
    ring.setAttribute('viewBox', '0 0 78 78');
    ring.innerHTML = '<circle cx="39" cy="39" r="35" fill="none" stroke="rgba(214,165,76,.18)" stroke-width="4"/>';
    Object.entries({ cx: 39, cy: 39, r: 35, fill: 'none', stroke: '#f3d68e', 'stroke-width': 4, 'stroke-linecap': 'round' })
      .forEach(([k, v]) => this.ringFill.setAttribute(k, v));
    ring.appendChild(this.ringFill);

    this.dayNum = h('div', { class: 'num' });
    this.season = h('b');
    this.seasonNote = h('em');
    this.apRow = h('div', { class: 'aprow' });
    this.hpFill = h('div', { class: 'fill' });
    this.mpFill = h('div', { class: 'fill' });
    this.hpVal = h('span', { class: 'val' });
    this.mpVal = h('span', { class: 'val' });

    const bagBtn = h('button', { class: 'qbtn', 'data-field': true, type: 'button', title: '가방', onclick: () => this.openBag() },
      icon('bag'), h('kbd', {}, 'I'));
    const mapBtn = h('button', { class: 'qbtn', 'data-field': true, type: 'button', title: '지도', onclick: () => this.openMap() },
      icon('map'), h('kbd', {}, 'M'));
    this.hud = h('div', { class: 'hud' },
      h('div', { class: 'dial' }, ring, h('div', {}, this.dayNum, h('div', { class: 'sub' }, `${DAY_LIMIT}일 중`))),
      h('div', { class: 'strip' }, h('div', { class: 'season' }, this.season, this.seasonNote), this.apRow,
        h('div', { class: 'vitals' },
        h('div', { class: 'bar hp' }, icon('i-heart'), h('div', { class: 'track' }, this.hpFill), this.hpVal),
        h('div', { class: 'bar mp' }, icon('i-mana'), h('div', { class: 'track' }, this.mpFill), this.mpVal))),
      h('div', { class: 'quick' }, mapBtn, bagBtn, soundButton()));
    this.goal = h('div', { class: 'goalcard' });
    this.prompt = h('div', { class: 'prompt', style: { display: 'none' } });
    this.toasts = h('div', { class: 'toasts' });
    // 왼쪽 아래 작은 지도: 지금 구역의 땅 모양과 리오 자리
    this.miniCanvas = h('canvas');
    this.miniDot = h('i', { class: 'me' });
    this.miniGoal = h('i', { class: 'goal-dot' });
    this.mini = h('div', { class: 'minimap', onclick: () => this.openMap() }, this.miniCanvas, this.miniGoal, this.miniDot);
    this.guide = h('div', { class: 'guide' }, h('i'));
    root.append(this.guide, this.hud, this.goal, this.prompt, this.toasts, this.mini);

    const ev = this.game.events;
    const onState = () => this.refresh();
    const onPrompt = (t) => this.setPrompt(t);
    const onToast = (t) => this.toast(t);
    const onZone = (z) => this.zone(z);
    ev.on('state-changed', onState);
    ev.on('prompt', onPrompt);
    ev.on('toast', onToast);
    ev.on('zone', onZone);
    const onAt = (x, y) => this.moveDot(x, y);
    ev.on('player-at', onAt);
    const onGoal = (to) => { this.goalAt = to; this.miniZone = null; };
    ev.on('goal-at', onGoal);
    const onGuide = (g) => {
      this.guide.style.visibility = g ? '' : 'hidden';
      if (!g) return;
      this.guide.style.transform = `translate(${g.x}px, ${g.y}px) rotate(${g.turn}rad)`;
      this.guide.classList.toggle('far', !g.inside);
    };
    ev.on('guide', onGuide);
    const onKey = (e) => {
      if (e.repeat) return;
      if (e.code === 'KeyI') this.openBag();
      if (e.code === 'KeyM') this.openMap();
    };
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => {
      ev.off('state-changed', onState);
      ev.off('prompt', onPrompt);
      ev.off('toast', onToast);
      ev.off('zone', onZone);
      ev.off('player-at', onAt);
      ev.off('goal-at', onGoal);
      ev.off('guide', onGuide);
      window.removeEventListener('keydown', onKey);
    });
    this.refresh();
  }

  // 필드에서만 가방을 연다 (메뉴나 전투 중에는 무시)
  openBag() {
    const world = this.scene.get('World');
    if (!world || !this.scene.isActive('World') || this.scene.isActive('Battle')) return;
    world.openOverlay('Bag', { from: 'World' });
  }

  openMap() {
    const world = this.scene.get('World');
    if (!world || !this.scene.isActive('World') || this.scene.isActive('Battle') || world.warping) return;
    world.openOverlay('WorldMap', { travel: false });
  }

  moveDot(x, y) {
    const s = this.registry.get('state');
    if (s.zone !== this.miniZone) {
      this.miniZone = s.zone;
      this.miniK = paintMap(this.miniCanvas, s.zone, s, 150, 112);
      const g = this.goalAt;
      this.miniGoal.style.display = g ? '' : 'none';
      if (g) this.miniGoal.style.transform = `translate(${g.x * this.miniK}px, ${g.y * this.miniK}px) rotate(45deg)`;
    }
    this.miniDot.style.transform = `translate(${x * this.miniK}px, ${y * this.miniK}px)`;
  }

  update() {
    const full = FULLSCREEN.some((k) => this.scene.isActive(k));
    this.root.style.display = full ? 'none' : '';
    const world = this.scene.isActive('World');
    const indoors = this.scene.isActive('HutMenu');
    this.hud.style.display = world || indoors ? '' : 'none';
    this.hud.classList.toggle('indoors', indoors);
    this.mini.style.display = world ? '' : 'none';
    this.guide.style.display = world ? '' : 'none';
    this.goal.style.display = world ? '' : 'none';
    // 메뉴에서는 알림을 위쪽에 띄운다 (아래쪽 단추와 상태 띠를 가리지 않게)
    this.toasts.classList.toggle('up', !world);
  }

  setPrompt(t) {
    // 필드가 매 프레임 보내므로 바뀔 때만 다시 그린다
    if (t === this.lastPrompt) return;
    this.lastPrompt = t;
    this.prompt.replaceChildren();
    if (!t) { this.prompt.style.display = 'none'; return; }
    this.prompt.append(h('kbd', {}, 'Space'), h('span', {}, t));
    this.prompt.style.display = '';
  }

  refresh() {
    const s = this.registry.get('state');
    if (!s) return;
    this.showGoal(s);
    this.miniZone = null; // 등불, 수문장 표시가 바뀌었을 수 있으니 다시 그린다
    this.dayNum.replaceChildren(`${s.day}`, h('small', {}, '일'));
    const k = Math.min(1, s.day / DAY_LIMIT);
    this.ringFill.setAttribute('stroke-dasharray', `${Math.max(2, RING * k)} ${RING}`);
    this.season.textContent = s.season.name;
    const nextTrial = Object.keys(SEASON_TRIALS).map(Number).find((d) => d >= s.day);
    this.seasonNote.textContent = nextTrial
      ? (nextTrial === s.day ? '오늘 밤 계절 시험' : `계절 시험까지 ${nextTrial - s.day}일`)
      : `등불 심사까지 ${DAY_LIMIT - s.day}일`;
    const maxShown = Math.max(s.maxAp, s.ap);
    this.apRow.replaceChildren(flames(s.ap, maxShown), `행동력 ${s.ap}/${s.maxAp}`);
    this.hpFill.style.width = `${(100 * Math.max(0, s.hp)) / Math.max(1, s.maxHp)}%`;
    this.mpFill.style.width = `${(100 * Math.max(0, s.mp)) / Math.max(1, s.maxMp)}%`;
    this.hpVal.textContent = `${s.hp}/${s.maxHp}`;
    this.mpVal.textContent = `${s.mp}/${s.maxMp}`;
  }

  // 지금 할 일. 목표를 이루면 알림과 함께 다음 목표로 바뀐다.
  showGoal(s) {
    const g = currentGoal(s);
    const warn = trialWarning(s);
    const count = g.count ? g.count(s) : null;
    const key = `${g.id}/${count ? count[0] : ''}/${warn}`;
    if (key === this.goalKey) return;
    if (this.goalId && this.goalId !== g.id && this.goalDone && this.goalDone(s)) {
      this.toast(`목표 달성: ${this.goalTitle}`);
      sfx('learn', { vol: 0.6 });
    }
    this.goalKey = key;
    this.goalId = g.id;
    this.goalDone = g.done;
    this.goalTitle = g.title;
    this.goal.replaceChildren(
      h('div', { class: 'gt' }, h('i', { class: 'goal-dot' }), h('b', {}, g.title), count ? h('em', {}, `${count[2]} ${count[0]}/${count[1]}`) : null),
      h('p', {}, g.hint), warn ? h('p', { class: 'warn' }, warn) : '');
  }

  // 구역에 들어오면 가운데에 구역 이름을 잠깐 띄운다
  zone({ name, sub }) {
    if (this.zoneEl) this.zoneEl.remove();
    this.zoneEl = h('div', { class: 'zone' }, h('h2', {}, name), h('div', { class: 'orn' }), sub ? h('p', {}, sub) : null);
    this.zoneEl.addEventListener('animationend', () => this.zoneEl && this.zoneEl.remove());
    this.root.appendChild(this.zoneEl);
  }

  // 알림: 오른쪽 아래에 쌓였다가 하나씩 사라진다. t 는 글자 또는 { text, item }
  toast(t) {
    if (t == null || t === '') return;
    const { text, item } = typeof t === 'string' ? { text: t } : t;
    const el = h('div', { class: 'toast' }, item ? itemArt(item) : icon('i-spark'), h('span', {}, text));
    this.toasts.appendChild(el);
    while (this.toasts.children.length > 4) this.toasts.firstChild.remove();
    const life = 2600 + Math.min(2000, text.length * 40);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 450);
    }, life);
  }
}
