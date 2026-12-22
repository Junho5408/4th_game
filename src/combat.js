// 전투 계산. 그림이나 화면과 상관없는 순수한 셈만 모아 둔다.
// 전투 화면(scenes/Battle.js)과 밸런스 확인 도구(tools/sim_balance.mjs)가 같은 식을 쓴다.
import { BEATS, SPIRITS } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 상성 배율: 이기면 1.5, 지면 0.7
export function elementMult(atk, def) {
  if (!atk || !def) return 1;
  if (BEATS[atk] === def) return 1.5;
  if (BEATS[def] === atk) return 0.7;
  return 1;
}

// 전투에 나온 적. 계절이 지날수록 일반 몬스터가 조금씩 강해진다 (수문장은 그대로).
export function makeEnemy(def, season) {
  const k = def.boss ? 1 : season.enemy;
  return {
    ...def, hp: Math.round(def.hp * k), maxHp: Math.round(def.hp * k), atk: Math.round(def.atk * k),
    gauge: 0, slow: 0, blind: 0, poison: 0, acts: 0, charged: false, shell: 0, raged: false,
  };
}

// 껍데기 속에 숨은 동안은 받는 피해가 절반
const guard = (e, dmg) => Math.max(1, Math.round(e.shell > 0 ? dmg * 0.5 : dmg));

// 다음에 누가 움직이는지. g { p, e, slow } 를 그 순간까지 앞으로 돌리고 'p' 또는 'e' 를 돌려준다.
export function advanceGauge(g, agi, spd) {
  const es = g.slow > 0 ? spd / 2 : spd;
  const tp = (100 - g.p) / agi;
  const te = (100 - g.e) / es;
  if (tp <= te) {
    g.e += tp * es;
    g.p = 0;
    return 'p';
  }
  g.p += te * agi;
  g.e = 0;
  if (g.slow > 0) g.slow -= 1;
  return 'e';
}

// 등불 치기: 등불 공격력이 중심
export function lampDamage(s, e, roll) {
  return guard(e, (s.lampAtk * 1.5 + s.stats.vit / 4) * roll - e.def);
}

// 마법: 지능과 등불 공격력을 함께 쓴다. 등불을 키우지 않으면 지능만 높아도 세지지 않는다.
export function spellPower(s) { return (s.stats.int * 0.6 + s.lampAtk) * (1 + s.spellBonus); }
export function spellDamage(s, e, sp, roll) {
  return guard(e, spellPower(s) * sp.power * elementMult(sp.element, e.element) * roll - e.def);
}

// 던지는 병: 지능이 높을수록 잘 만든 병이라 더 세다
export function bombDamage(s, e, id) {
  return id === 'bomb'
    ? guard(e, (40 + s.stats.int * 0.8) * elementMult('mist', e.element))
    : guard(e, 30 + s.stats.int * 0.5);
}

// 중독: 적 차례마다. 수문장은 독이 덜 듣는다
export function poisonDamage(e) { return Math.max(3, Math.round(e.maxHp * (e.boss ? 0.03 : 0.07))); }

// 동료 정령: 교감과 호감도가 높을수록 세다
export function spiritPower(s, id) { return s.stats.emp * 0.7 + (s.bonds[id] || 0) * 0.2; }
export function spiritCharge(s, id) { return 20 + s.stats.emp / 4 + (s.bonds[id] || 0) / 10; }
export function spiritHit(s, e, id, roll) {
  return guard(e, spiritPower(s, id) * roll - e.def / 3);
}
export function spiritSpecial(s, e, id, roll) {
  const sk = SPIRITS[id].special;
  return guard(e, spiritPower(s, id) * sk.power * elementMult(sk.element, e.element) * roll);
}

// 적의 이번 행동: 'charge' 힘 모으기, 'shell' 껍데기에 숨기, 'attack' 공격
export function enemyPlan(e) {
  e.acts += 1;
  if (e.shell > 0) e.shell -= 1;
  if ((e.boss || e.trait === 'charge') && !e.charged && e.acts % 3 === 0) { e.charged = true; return 'charge'; }
  if (e.trait === 'shell' && e.acts % 3 === 2) { e.shell = 1; return 'shell'; }
  return 'attack';
}

// 체력이 줄면 거세지는 적 (수문장은 절반, 불씨 딱정벌레는 40%). 처음 바뀔 때 한 번만 true.
export function enemyRage(e) {
  const at = e.boss ? 0.5 : e.trait === 'rage' ? 0.4 : 0;
  if (!at || e.raged || e.hp <= 0 || e.hp > e.maxHp * at) return false;
  e.raged = true;
  e.atk = Math.round(e.atk * (e.boss ? 1.25 : 1.4));
  return true;
}

export function dodgeChance(s, e) {
  return clamp((s.stats.agi - e.spd) * 0.015, 0, 0.25) + (e.blind > 0 ? 0.45 : 0);
}

export function enemyDamage(s, e, { defending, guarded, strong }, roll) {
  let dmg = Math.max(1, Math.round(e.atk * roll - s.stats.vit / 4));
  if (strong) dmg *= 2;
  if (defending) dmg = Math.ceil(dmg * 0.4);
  if (guarded) dmg = Math.ceil(dmg / 2);
  return dmg;
}
