import Phaser from 'phaser';
import { STORY, CAST, SEASON_STORY } from '../story.js';
import { mount, h, icon } from '../dom.js';
import { sfx } from '../sound.js';

const TYPE_MS = 26; // 한 글자가 나오는 시간

// 이야기 장면: 아래쪽 대사 판. Space/클릭으로 넘기고, Esc 로 건너뛴다.
// 직접 띄우지 말고 tellStory(scene, id) 로 부른다. 부른 장면은 그동안 멈춘다.
export class StoryScene extends Phaser.Scene {
  constructor() { super('Story'); }

  init(data) {
    this.id = data.id;
    this.done = data.done;
  }

  create() {
    const { lines, art } = STORY[this.id];
    this.lines = lines;
    this.at = -1;
    this.closed = false;
    this.root = mount(this, 'story-root', { hideWhenPaused: false });
    this.face = h('div', { class: 'story-face' });
    this.who = h('div', { class: 'story-who' });
    this.text = h('p');
    this.more = h('span', { class: 'story-more' }, icon('next'));
    this.root.append(
      art ? h('div', { class: 'full story-art', style: { backgroundImage: `url(${art})` } }) : h('div', { class: 'full story-shade' }),
      h('div', { class: 'story-box panel', onclick: () => this.next() },
        this.face, h('div', { class: 'story-body' }, this.who, this.text), this.more),
      h('button', { class: 'story-skip', type: 'button', onclick: () => this.finish() }, h('kbd', {}, 'Esc'), '건너뛰기'));
    const onKey = (e) => {
      if (['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); if (!e.repeat) this.next(); }
      if (e.code === 'Escape') this.finish();
    };
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => { window.removeEventListener('keydown', onKey); clearInterval(this.timer); });
    this.next();
  }

  next() {
    if (this.closed) return;
    if (this.timer) { this.showAll(); return; } // 글자가 나오는 중이면 끝까지 보여 준다
    this.at += 1;
    if (this.at >= this.lines.length) { this.finish(); return; }
    const [who, text] = this.lines[this.at];
    const c = who && CAST[who];
    this.root.classList.toggle('narration', !c);
    this.who.textContent = c ? c.name : '';
    this.face.replaceChildren();
    if (c && c.img) this.face.append(h('img', { src: c.img, alt: '' }));
    if (c && c.orb) this.face.append(h('i', { class: 'story-orb', style: { color: c.orb } }));
    this.more.style.visibility = 'hidden';
    if (this.at) sfx('page', { vol: 0.35 });
    // 줄바꿈 자리가 글자마다 흔들리지 않게, 안 나온 글자도 투명하게 미리 놓는다
    const seen = h('span');
    const rest = h('span', { class: 'story-rest' }, text);
    this.text.replaceChildren(seen, rest);
    this.showAll = () => {
      clearInterval(this.timer);
      this.timer = null;
      seen.textContent = text;
      rest.textContent = '';
      this.more.style.visibility = '';
    };
    const t0 = performance.now();
    this.timer = setInterval(() => {
      const n = Math.floor((performance.now() - t0) / TYPE_MS);
      if (n >= text.length) { this.showAll(); return; }
      seen.textContent = text.slice(0, n);
      rest.textContent = text.slice(n);
    }, 30);
  }

  finish() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.timer);
    this.timer = null;
    this.done();
  }
}

// 아직 안 본 이야기면 보여 준 뒤 then 을 부른다. 이미 봤으면 바로 부른다.
export function tellStory(scene, id, then = () => {}) {
  const s = scene.registry.get('state');
  if (!STORY[id] || s.story[id]) { then(); return false; }
  s.story[id] = true;
  scene.scene.pause();
  scene.scene.launch('Story', {
    id,
    done: () => {
      scene.scene.stop('Story');
      scene.scene.resume();
      then();
    },
  });
  scene.scene.bringToTop('Story');
  return true;
}

// 필드에서 이야기할 것이 있으면 그 이름. 앞에 있을수록 먼저.
export function pendingStory(s) {
  const letter = Object.keys(SEASON_STORY).map(Number).filter((d) => s.day >= d).pop();
  return [
    'opening',
    ...['turtle', 'fox', 'oldtree', 'heartkeeper'].filter((g) => s.guardians[g]).map((g) => `${g}_win`),
    ...(letter ? [SEASON_STORY[letter]] : []),
    s.zone,
  ].find((id) => STORY[id] && !s.story[id]);
}
