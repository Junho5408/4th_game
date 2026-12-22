// 배경음악과 효과음 (public/assets/audio, tools/audio/make_audio.py 가 만듦).
// 브라우저는 사람이 누르기 전에는 소리를 막으므로, 첫 클릭이나 키를 누를 때 켠다.
// 음악은 이음새 없이 한 바퀴를 되풀이하고, 곡이 바뀔 때 서로 겹치며 넘어간다.
import { h, icon } from './dom.js';

const KEY = 'moss-lantern-witch-sound';
const BASE = 'assets/audio';
// 한 바퀴 길이(초). make_audio.py 가 마지막에 찍어 주는 값
const LOOPS = { title: 34.28571, yard: 41.73914, forest: 50.52633, cave: 48, village: 24.8276, battle: 27.82608, boss: 25.26315 };
const LOOP_FROM = 0.2; // 파일에는 0.5초를 더 붙여 두어서 조금 뒤에서 돌려도 이어진다
const MUSIC_GAIN = 0.55;
const SFX_GAIN = 0.7;
const FADE = 0.9;

let ctx = null;
let musicBus = null;
let sfxBus = null;
let want = null; // 지금 나와야 하는 곡
let now = null; // { name, src, gain }
const buffers = new Map();
const last = {};

const clamp01 = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
const setting = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)) || {};
    return { music: clamp01(v.music, 0.7), sfx: clamp01(v.sfx, 0.8) };
  } catch (e) { return { music: 0.7, sfx: 0.8 }; }
})();

function applyVolume() {
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(setting.music * MUSIC_GAIN, ctx.currentTime, 0.05);
  sfxBus.gain.setTargetAtTime(setting.sfx * SFX_GAIN, ctx.currentTime, 0.02);
}

export function setVolume(kind, v) {
  setting[kind] = clamp01(v, 0.7);
  try { localStorage.setItem(KEY, JSON.stringify(setting)); } catch (e) { /* 저장을 못 해도 이번에는 들린다 */ }
  applyVolume();
}

function load(name) {
  if (!buffers.has(name)) {
    const p = fetch(`${BASE}/${name}.mp3`)
      .then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b))
      .catch((e) => { console.warn('소리를 불러오지 못했어요', e.message); buffers.delete(name); return null; });
    buffers.set(name, p);
  }
  return buffers.get(name);
}

function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(ctx.destination);
    sfxBus.connect(ctx.destination);
    musicBus.gain.value = setting.music * MUSIC_GAIN;
    sfxBus.gain.value = setting.sfx * SFX_GAIN;
    ['move', 'ok', 'back', 'page', 'pick', 'step', 'swing', 'hit', 'hurt', 'flame'].forEach((n) => load(`sfx_${n}`));
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
  if (want) playMusic(want);
}

async function playMusic(name) {
  if (now && now.name === name) return;
  const buf = await load(`bgm_${name}`);
  if (!buf || want !== name || (now && now.name === name)) return; // 받는 사이에 다른 곡으로 바뀌었다
  const t = ctx.currentTime;
  if (now) {
    now.gain.gain.cancelScheduledValues(t);
    now.gain.gain.setValueAtTime(now.gain.gain.value, t);
    now.gain.gain.linearRampToValueAtTime(0, t + FADE);
    now.src.stop(t + FADE + 0.05);
  }
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = LOOP_FROM;
  src.loopEnd = LOOP_FROM + LOOPS[name];
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(1, t + FADE);
  src.connect(gain).connect(musicBus);
  src.start(t, 0);
  now = { name, src, gain };
}

// 곡 바꾸기. 같은 곡이면 그대로 이어진다.
export function music(name) {
  want = name;
  if (ctx) playMusic(name);
}

// 효과음. rate: 높낮이(1이 원래), 같은 소리가 한순간에 겹치면 한 번만 낸다
export async function sfx(name, { vol = 1, rate = 1, delay = 0 } = {}) {
  if (!ctx || ctx.state !== 'running' || !setting.sfx) return;
  const at = ctx.currentTime + delay;
  if (last[name] && Math.abs(at - last[name]) < 0.04) return;
  last[name] = at;
  const buf = await load(`sfx_${name}`);
  if (!buf || ctx.currentTime > at + 0.6) return; // 너무 늦게 받아졌으면 이번에는 넘어간다
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.value = rate;
  gain.gain.value = vol;
  src.connect(gain).connect(sfxBus);
  src.start(Math.max(at, ctx.currentTime));
}

// 지금 상태 (테스트용)
export const soundState = () => ({ state: ctx ? ctx.state : 'none', want, playing: now && now.name, ...setting });

// 처음 한 번: 소리 켜기, 메뉴 소리 붙이기, 창을 숨기면 멈추기
export function initSound() {
  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, unlock, true));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });
  // 메뉴에서 누르는 소리는 한곳에서: 'nav' 가 붙은 것은 모두 같은 소리
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('#ui-layer .nav, #ui-layer .qbtn');
    if (!el || el.classList.contains('disabled')) return;
    sfx(/^(back|leave|close|exit|뒤로|돌아가기)$/.test(el.dataset.key || '') ? 'back' : 'ok', { vol: 0.6 });
  }, true);
}

// 소리 크기 조절 판. 오른쪽 위 단추(soundButton)를 누르면 열리고 닫힌다.
export function soundButton(cls = '') {
  const row = (kind, label) => {
    const val = h('span', { class: 'count' }, `${Math.round(setting[kind] * 100)}`);
    const input = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(setting[kind] * 100), 'aria-label': label });
    input.addEventListener('input', () => {
      setVolume(kind, input.value / 100);
      val.textContent = input.value;
    });
    // 방향키와 스페이스가 뒤의 게임 메뉴까지 움직이지 않게
    input.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    input.addEventListener('change', () => { sfx('pick'); input.blur(); });
    return h('label', {}, label, input, val);
  };
  const panel = h('div', { class: 'sound-pop', style: { display: 'none' } }, row('music', '음악'), row('sfx', '효과음'));
  const button = h('button', {
    class: 'qbtn', type: 'button', title: '소리',
    onclick: () => { panel.style.display = panel.style.display === 'none' ? '' : 'none'; button.blur(); },
  }, icon('sound'));
  return h('div', { class: `sound-ctl ${cls}` }, button, panel);
}
