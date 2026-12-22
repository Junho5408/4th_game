import Phaser from 'phaser';
import { enemyTexture, artScale } from '../sprites.js';
import { SIDE } from '../view.js';
import {
  MONSTERS, SPELLS, ITEMS, STATS, DAY_LIMIT, ELEMENTS, BEATS, SPIRITS, TRAITS,
} from '../data.js';
import {
  elementMult, makeEnemy, advanceGauge, lampDamage, spellDamage, bombDamage, poisonDamage,
  spiritCharge, spiritHit, spiritSpecial, enemyPlan, enemyRage, dodgeChance, enemyDamage,
} from '../combat.js';
import { music, sfx } from '../sound.js';
import {
  mount, h, icon, itemArt, keyNav, popText,
} from '../dom.js';
import { loadLive2D, createRio, createMonster } from '../live2d.js';

const rand = (a, b) => a + Math.random() * (b - a);
const ELEM_ICON = { flame: 'e-flame', moss: 'e-moss', mist: 'e-mist' };
const SPELL_ICON = { flame: 'i-flame', moss: 'leaf', mist: 'e-mist' };
const SPELL_SFX = { flame: 'flame', foxfire: 'flame', mossbind: 'moss', mist: 'mist', drain: 'mist', star: 'star' };
const PAGE = 4;
// 전투 배속. 한 번 고르면 다음 전투에도 이어진다
const SPEEDS = [1, 2];
const SPEED_KEY = 'moss-lantern-witch-battle-speed';
const savedSpeed = () => {
  try { const v = Number(localStorage.getItem(SPEED_KEY)); return SPEEDS.includes(v) ? v : 1; } catch (e) { return 1; }
};
const LOG_MAX = 150;
// 상성 표시: 이 속성에 약한 쪽 (BEATS[공격] === 방어)
const weakTo = (el) => Object.keys(BEATS).find((a) => BEATS[a] === el);
// 구역별 전투 배경 그림 (public/assets/scenes)
const BACKDROP = {
  yard: 'bt_meadow', hill: 'bt_meadow', lake: 'bt_lake', moss: 'bt_moss', ruins: 'bt_ruins', cave: 'bt_cave',
  swamp: 'bt_swamp', shrine: 'bt_shrine', heart: 'bt_heart', hollow: 'bt_hollow',
};
// 하늘이 트인 곳은 계절 빛을 입힌다 (봄, 여름은 그대로)
const SEASON_TINT = { yard: [null, null, 0xffc890, 0xc4d8ff], hill: [null, null, 0xffc890, 0xc4d8ff], lake: [null, null, 0xffd8b0, 0xd0e0ff] };
const HEIGHTS = {
  slime: 150, wisp: 200, shroom: 210, turtle: 250, toad: 190, moth: 210, fox: 270, rootling: 220, shade: 240,
  hedgehog: 165, crab: 170, tome: 195, bat: 165, sentinel: 235, beetle: 215, oldtree: 300, heartkeeper: 300,
};

// 턴제 전투. 민첩(속도)만큼 게이지가 차고 100이 되면 행동한다.
// 위쪽 '행동 순서' 줄에서 다음 차례를 미리 보고, 이끼 묶기(감속)나 방어(게이지 당김)로 순서를 비튼다.
// 동료 정령은 리오가 행동할 때마다 따라 공격하고, 게이지가 차면 필살기를 쓴다.
export class BattleScene extends Phaser.Scene {
  constructor() { super('Battle'); }

  get state() { return this.registry.get('state'); }

  init(data) {
    this.monsterType = data.type;
    this.spawnKey = data.key;
    this.first = !!data.first; // 필드에서 먼저 덤볐으면 첫 차례는 리오
  }

  // 전투에서는 고화질 리그 그림을 쓴다 (처음 한 번만 내려받음)
  preload() {
    loadLive2D(this, this.monsterType);
    const bg = BACKDROP[this.state.zone];
    if (!this.textures.exists(bg)) this.load.image(bg, `assets/scenes/${bg}.webp`);
  }

  create() {
    const s = this.state;
    const def = MONSTERS[this.monsterType];
    this.enemy = makeEnemy(def, s.season);
    this.player = { gauge: this.first ? 100 : 20, defending: false, guard: 0 };
    this.spiritId = s.partnerOut;
    this.spiritCharge = 0;
    this.over = false;
    this.acting = null; // 지금 행동하는 쪽: 'p' 리오, 'e' 적

    music(def.boss ? 'boss' : 'battle');
    this.drawBackground(s.zone);
    this.rioShadow = this.add.ellipse(230, 424, 170, 34, 0x0b0907, 0.55);
    this.foeShadow = this.add.ellipse(700, 404, def.boss ? 280 : 190, 40, 0x0b0907, 0.55);
    // 체력 막대에 보이는 값. 실제 값은 바로 계산하고, 보이는 값은 맞는 순간에 바뀐다
    this.shown = { foe: this.enemy.hp, rio: s.hp };
    this.rio = createRio(this, 230, 426, 330);
    this.playerSprite = this.rio ? this.rio.view : this.add.image(250, 340, 'witch').setScale(2.4 * artScale('witch'));
    this.foe = createMonster(this, this.monsterType, 700, 406, HEIGHTS[this.monsterType] || 200);
    if (this.foe) {
      this.enemySprite = this.foe.view; // 트윈용 (x, y, alpha)
    } else {
      const tex = this.monsterType === 'turtle' ? 'turtle' : enemyTexture(this, this.monsterType);
      const big = tex === 'blob' ? (def.boss ? 5 : 3.6) : (def.boss ? 2.2 : 2.6);
      this.enemySprite = this.add.image(700, 300, tex).setScale(big * artScale(tex)).setOrigin(0.5, 0.75);
      if (tex === 'blob') this.enemySprite.setTint(def.tint);
      this.tweens.add({ targets: this.enemySprite, scaleY: this.enemySprite.scaleY * 1.04, duration: 900, yoyo: true, repeat: -1 });
    }
    if (this.spiritId) this.buildSpirit();
    // 뛰어오르면 그림자가 발밑을 따라가며 작아진다
    const follow = () => [[this.rio, this.rioShadow], [this.foe, this.foeShadow]].forEach(([a, sh]) => {
      if (!a || !a.at) return;
      const up = Math.max(0, a.view.y - a.at.y);
      sh.setX(a.at.x).setScale(Math.max(0.55, 1 - up / 240)).setAlpha(a.view.alpha * Math.max(0.4, 1 - up / 200));
    });
    this.events.on('update', follow);
    this.events.once('shutdown', () => this.events.off('update', follow));

    this.buildUi(def);
    this.lines = [];
    this.log(this.first ? `${def.name}에게 먼저 덤볐다! 리오가 먼저 움직인다.` : `${def.name}이(가) 나타났다!`);
    if (this.spiritId) this.log(`${SPIRITS[this.spiritId].name}이(가) 리오 곁에서 빛난다.`);
    this.refresh();
    this.time.delayedCall(500, () => this.nextTurn());
  }

  drawBackground(zone) {
    const key = BACKDROP[zone];
    if (this.textures.exists(key)) {
      const bg = this.add.image(-SIDE, 0, key).setOrigin(0, 0).setScale(0.5);
      const tint = SEASON_TINT[zone] && SEASON_TINT[zone][this.state.seasonIndex];
      if (tint) bg.setTint(tint);
    }
    // 인물이 배경에서 떠 보이게 아주 조금만 어둡게
    this.add.rectangle(-SIDE, 0, 960 + SIDE * 2, 640, 0x0b0907, 0.14).setOrigin(0, 0);
  }

  buildSpirit() {
    const sp = SPIRITS[this.spiritId];
    const c = this.add.container(370, 250);
    if (this.textures.exists('fx_light')) {
      const s = artScale('fx_light');
      const halo = this.add.image(0, 0, 'fx_light').setTint(sp.color).setBlendMode(Phaser.BlendModes.ADD).setScale(s * 2.2).setAlpha(0.7);
      const core = this.add.image(0, 0, 'fx_light').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setScale(s * 0.6);
      c.add([halo, core]);
      this.tweens.add({ targets: halo, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 });
    } else {
      c.add(this.add.circle(0, 0, 14, sp.color));
    }
    this.tweens.add({ targets: c, y: 230, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.spiritView = c;
  }

  log(t) {
    this.lines.push(t);
    this.lines = this.lines.slice(-3);
    const n = this.lines.length;
    this.logEl.replaceChildren(...this.lines.map((line, i) => h('p', { class: i === n - 1 ? '' : (i === n - 2 ? 'old' : 'older') }, line)));
    // 긴 글이 겹치면 오래된 줄부터 뺀다 (판이 전투 화면을 가리지 않게)
    while (this.logEl.children.length > 1 && this.logEl.offsetHeight > LOG_MAX) this.logEl.firstChild.remove();
  }

  // 게이지를 앞으로 돌려 다음에 행동할 쪽을 정한다. g 는 복사본이라 미리보기에도 쓴다.
  advance(g) { return advanceGauge(g, this.state.stats.agi, this.enemy.spd); }

  previewOrder(n = 5) {
    const g = { p: this.player.gauge, e: this.enemy.gauge, slow: this.enemy.slow };
    const out = [];
    for (let i = 0; i < n; i += 1) out.push(this.advance(g));
    return out;
  }

  refresh() {
    const s = this.state;
    const e = this.enemy;
    const st = [];
    if (e.slow > 0) st.push(['묶임', '']);
    if (e.blind > 0) st.push(['안개', '']);
    if (e.poison > 0) st.push(['중독', '']);
    if (e.shell > 0) st.push(['껍데기 속 (피해 절반)', '']);
    if (e.raged) st.push(['거세짐', 'warn']);
    if (e.charged) st.push(['힘을 모음! 방어하세요', 'warn']);
    const pct = (v, max) => `${(100 * Math.max(0, v)) / Math.max(1, max)}%`;
    this.ui.efill.style.width = pct(this.shown.foe, e.maxHp);
    this.ui.echip.style.width = pct(this.shown.foe, e.maxHp);
    this.ui.ehp.textContent = `HP ${Math.max(0, this.shown.foe)} / ${e.maxHp}`;
    this.ui.estatus.replaceChildren(...st.map(([t, c]) => h('span', { class: c }, t)));
    this.ui.pfill.style.width = pct(this.shown.rio, s.maxHp);
    this.ui.pchip.style.width = pct(this.shown.rio, s.maxHp);
    this.ui.mfill.style.width = pct(s.mp, s.maxMp);
    this.ui.php.textContent = `HP ${this.shown.rio}/${s.maxHp}`;
    this.ui.pmp.textContent = `MP ${s.mp}/${s.maxMp}`;
    this.ui.pstatus.replaceChildren(...(this.player.guard > 0 ? [h('span', {}, `방어 부적 ${this.player.guard}`)] : []),
      ...(this.player.defending ? [h('span', {}, '방어 중')] : []));
    if (this.ui.sfill) this.ui.sfill.style.width = `${Math.min(100, Math.round(this.spiritCharge))}%`;
    // 차례 표시: 지금 행동하는 쪽만 크게 강조하고, 그 뒤에 올 차례는 작게 따로 보여 준다
    const tok = (w, now) => {
      const foe = w !== 'p';
      return h('div', { class: `tok ${foe ? 'foe' : ''} ${now ? 'now' : ''}`, title: foe ? e.name : '리오' },
        h('img', { src: foe ? `assets/ui/token_${this.monsterType}.webp` : 'assets/ui/rio_portrait.webp', alt: '' }));
    };
    this.ui.order.style.display = this.over ? 'none' : '';
    this.ui.order.replaceChildren(
      ...(this.acting ? [h('span', { class: 'lbl now' }, '지금'), tok(this.acting, true), h('i', { class: 'cut' })] : []),
      h('span', { class: 'lbl' }, '다음'),
      ...this.previewOrder(4).flatMap((w, i) => (i ? [h('i', { class: 'sep' }), tok(w)] : [tok(w)])));
    this.game.events.emit('state-changed');
  }

  nextTurn() {
    if (this.over) return;
    const g = { p: this.player.gauge, e: this.enemy.gauge, slow: this.enemy.slow };
    const who = this.advance(g);
    this.player.gauge = g.p;
    this.enemy.gauge = g.e;
    this.enemy.slow = g.slow;
    this.acting = who === 'p' ? 'p' : 'e';
    this.refresh();
    if (who === 'p') {
      this.player.defending = false;
      this.rest();
      this.showMenu();
    } else {
      this.clearMenu();
      this.time.delayedCall(180, () => this.enemyAct());
    }
  }

  // 명령 칸을 비운다 (적의 차례 등)
  clearMenu(label) {
    this.cmdTab.replaceChildren(icon(label ? 'i-flame' : 'lantern'), label || `${this.enemy.name}의 차례`);
    this.cmdBody.replaceChildren(h('div', { class: 'wait' }, h('span', { class: 'dots' }, '· · ·')));
    this.menu = null;
  }

  // 명령 타일 하나
  cmd({ iconName, art, title, desc, onClick, disabled, hot, cls = '' }) {
    return h('div', {
      class: `cmd nav ${disabled ? 'disabled' : ''} ${cls}`, 'data-key': title, 'data-hot': hot,
      onclick: disabled ? null : () => { if (!this.over || this.menu === 'end') onClick(); },
    },
    h('div', { class: 'icon' }, art || icon(iconName)),
    h('div', { class: 'txt' }, h('b', {}, title), desc ? h('span', {}, desc) : null),
    hot ? h('kbd', {}, hot) : null);
  }

  showMenu(sub = null, page = 0) {
    const s = this.state;
    this.menu = sub || 'main';
    this.cmdTab.replaceChildren(icon('lantern'), sub === 'spell' ? '마법' : sub === 'item' ? '아이템' : '리오의 차례');
    const tiles = [];
    let foot = [];
    const link = (label, fn, opts = {}) => h('span', {
      class: `linkbtn nav ${opts.disabled ? 'disabled' : ''}`, 'data-key': label, onclick: opts.disabled ? null : fn,
    }, opts.iconName ? icon(opts.iconName) : null, opts.kbd ? h('kbd', {}, opts.kbd) : null, label);
    const pager = (list, key) => {
      const pages = Math.ceil(list.length / PAGE);
      if (pages <= 1) return null;
      return link(`다음 장 ${page + 1}/${pages}`, () => this.showMenu(key, (page + 1) % pages), { iconName: 'next' });
    };
    if (sub === 'spell') {
      const list = SPELLS.filter((sp) => s.spells.includes(sp.id));
      list.slice(page * PAGE, page * PAGE + PAGE).forEach((sp, i) => {
        const m = elementMult(sp.element, this.enemy.element);
        const tag = m > 1 ? ', 약점!' : m < 1 ? ', 반감' : '';
        tiles.push(this.cmd({
          iconName: sp.heal ? 'heart-line' : (SPELL_ICON[sp.element] || 'spark'), title: sp.name, hot: `${i + 1}`,
          desc: `MP ${sp.mp}${sp.element ? `, ${ELEMENTS[sp.element]}` : ''}${tag}`,
          cls: m > 1 ? 'good' : m < 1 ? 'poor' : '', disabled: s.mp < sp.mp, onClick: () => this.castSpell(sp),
        }));
      });
      foot = [link('뒤로', () => this.showMenu(), { kbd: 'Esc' }), pager(list, 'spell')];
    } else if (sub === 'item') {
      const list = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'use' && s.count(id) > 0);
      if (!list.length) tiles.push(h('div', { class: 'muted', style: { gridColumn: 'span 2', padding: '18px 4px' } }, '쓸 수 있는 아이템이 없어요.'));
      list.slice(page * PAGE, page * PAGE + PAGE).forEach((id, i) => tiles.push(this.cmd({
        art: itemArt(id), title: `${ITEMS[id].name} ×${s.count(id)}`, desc: ITEMS[id].desc, hot: `${i + 1}`, onClick: () => this.useItem(id),
      })));
      foot = [link('뒤로', () => this.showMenu(), { kbd: 'Esc' }), pager(list, 'item')];
    } else {
      const known = SPELLS.filter((sp) => s.spells.includes(sp.id)).length;
      const items = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'use' && s.count(id) > 0).reduce((a, id) => a + s.count(id), 0);
      tiles.push(this.cmd({ iconName: 'lantern', title: '등불 치기', desc: '기본 공격', hot: '1', onClick: () => this.attack() }));
      tiles.push(this.cmd({ iconName: 'spark', title: '마법', desc: `${known}개, MP ${s.mp}`, hot: '2', onClick: () => this.showMenu('spell') }));
      tiles.push(this.cmd({ iconName: 'flask', title: '아이템', desc: items ? `${items}개 있음` : '없음', hot: '3', onClick: () => this.showMenu('item') }));
      tiles.push(this.cmd({ iconName: 'shield', title: '방어', desc: '피해 절반', hot: '4', onClick: () => this.defend() }));
      foot = [h('span', {}, this.spiritId ? `${SPIRITS[this.spiritId].name}이(가) 함께 싸워요` : ''),
        link(this.enemy.boss ? '수문장에게서는 못 도망쳐요' : '도망치기', () => this.flee(), { disabled: !!this.enemy.boss, iconName: 'run' })];
    }
    this.cmdBody.replaceChildren(h('div', { class: 'cmds' }, tiles), h('div', { class: 'cmds-foot' }, foot));
    this.nav.refresh(false);
  }

  // 전투 UI (HTML 층): 차례 줄, 적/리오 이름표, 전투 기록, 명령 판
  buildUi(def) {
    const root = mount(this, 'battle-root', { hideWhenPaused: false });
    this.root = root;
    const ui = {};
    ui.order = h('div', { class: 'order' });
    ui.efill = h('div', { class: 'fill' });
    ui.echip = h('div', { class: 'chip' });
    ui.ehp = h('span');
    ui.estatus = h('div', { class: 'status' });
    const weak = def.element ? weakTo(def.element) : null;
    const enemyPlate = h('div', { class: 'plate', style: { left: '762px', top: '14px', width: '272px' } },
      h('div', { class: 'nm' }, def.name,
        def.element ? h('span', { class: `elem ${def.element}` }, icon(ELEM_ICON[def.element]), ELEMENTS[def.element]) : null,
        def.boss ? h('span', { class: 'elem boss' }, '수문장') : null),
      h('div', { class: 'track hp' }, ui.echip, ui.efill),
      h('div', { class: 'nums' }, ui.ehp, weak ? h('span', { class: 'weak' }, `${ELEMENTS[weak]}에 약함`) : null),
      def.trait ? h('div', { class: 'trait', title: TRAITS[def.trait].desc }, h('b', {}, TRAITS[def.trait].name), TRAITS[def.trait].desc) : null,
      ui.estatus);
    ui.pfill = h('div', { class: 'fill' });
    ui.pchip = h('div', { class: 'chip' });
    ui.mfill = h('div', { class: 'fill' });
    ui.php = h('span');
    ui.pmp = h('span');
    ui.pstatus = h('div', { class: 'status' });
    let spiritRow = null;
    if (this.spiritId) {
      ui.sfill = h('div', { class: 'fill' });
      spiritRow = h('div', { class: 'spirit-gauge' }, `${SPIRITS[this.spiritId].name} 필살기`, h('div', { class: 'track' }, ui.sfill));
    }
    const playerPlate = h('div', { class: 'plate', style: { left: '-74px', bottom: '14px', width: '312px' } },
      h('div', { class: 'me' },
        h('div', { class: 'portrait' }, h('img', { src: 'assets/ui/rio_portrait.webp', alt: '' })),
        h('div', {},
          h('div', { class: 'nm' }, '리오', h('span', { class: 'elem flame' }, icon('e-flame'), `등불 ${this.state.lampAtk}`)),
          h('div', { class: 'track hp', style: { height: '11px', marginTop: '6px' } }, ui.pchip, ui.pfill),
          h('div', { class: 'track mp' }, ui.mfill),
          h('div', { class: 'nums' }, ui.php, ui.pmp))),
      spiritRow, ui.pstatus);
    this.logEl = h('div', { class: 'log', style: { left: '252px', bottom: '14px', width: '330px' } });
    this.cmdTab = h('div', { class: 'tab' });
    this.cmdBody = h('div');
    const cmdPanel = h('div', { class: 'panel cmd-panel', style: { left: '640px', bottom: '14px', width: '394px', padding: '24px 14px 12px' } },
      this.cmdTab, this.cmdBody);
    // 화면 위아래를 살짝 어둡게 해서 글자가 잘 보이게
    ui.speed = h('button', { class: 'speedbtn', type: 'button', title: '전투 속도 바꾸기', onclick: () => { this.setSpeed(SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length]); ui.speed.blur(); } });
    root.append(h('div', { class: 'full battle-shade passthru' }), ui.speed, ui.order, enemyPlate, playerPlate, this.logEl, cmdPanel);
    this.ui = ui;
    this.setSpeed(savedSpeed());
    const onKey = (ev) => { if (ev.code === 'KeyF' && !ev.repeat) ui.speed.click(); };
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
    this.nav = keyNav(this, root, {
      back: () => { if (this.menu === 'spell' || this.menu === 'item') this.showMenu(); },
    });
    this.clearMenu('전투 시작');
  }

  // 배속: 기다리는 시간, 트윈, 리그와 효과(live2d.js 가 speed 를 읽는다)가 함께 빨라진다
  setSpeed(k) {
    this.speed = k;
    this.time.timeScale = k;
    this.tweens.timeScale = k;
    try { localStorage.setItem(SPEED_KEY, k); } catch (e) { /* 저장을 못 해도 이번 전투에는 적용된다 */ }
    this.ui.speed.classList.toggle('on', k > 1);
    this.ui.speed.replaceChildren(h('kbd', {}, 'F'), h('span', {}, `속도 ×${k}`));
  }

  // 동작에 맞춰 조금 뒤에 나는 소리 (배속이면 그만큼 당긴다)
  cue(name, delay, opts = {}) { sfx(name, { ...opts, delay: Math.max(0, delay) / this.speed }); }

  // delay: 맞는 순간(ms). onHit: 그 순간에 함께 할 일 (효과, 기록)
  hitEnemy(dmg, delay = 0, note = '', onHit = null) {
    this.enemy.hp -= dmg;
    const left = this.enemy.hp;
    this.time.delayedCall(delay, () => {
      this.shown.foe = Math.min(this.shown.foe, left);
      if (this.foe) this.foe.play('hurt');
      else this.tweens.add({ targets: this.enemySprite, alpha: 0.3, yoyo: true, duration: 90, repeat: 1 });
      this.popNumber(dmg, 700, 230, note ? 'big' : '', note);
      sfx('hit', { vol: note === '약점!' ? 1 : 0.75, rate: note === '약점!' ? 0.85 : 1 });
      if (onHit) onHit();
      this.refresh();
    });
  }

  // 리오의 HP 막대를 지금 값으로 (맞거나 회복한 순간에 부른다)
  showRioHp() {
    this.shown.rio = this.state.hp;
    this.refresh();
  }

  // 피해/회복 숫자. cls: '' 적이 받은 피해, 'hurt' 리오가 받은 피해, 'heal' 회복, 'miss'
  popNumber(n, x, y, cls = '', note = '') {
    const el = popText(this.root, `${n}`, x + Phaser.Math.Between(-24, 24), y, cls);
    if (note) el.appendChild(h('small', {}, note));
  }

  // 동작을 시작하고 { hit, end } (ms) 를 돌려준다. 리그를 못 쓰면 짧은 시간으로 대신한다.
  rioPlays(name, opts) { return this.rio ? this.rio.play(name, opts) : { hit: 170, end: 450 }; }

  foePlays(name, opts) { return this.foe ? this.foe.play(name, opts) : { hit: 170, end: 400 }; }

  // 효과 층. 리그가 없으면 null
  get fx() {
    const a = this.rio || this.foe;
    return a ? a.overlay.fx : null;
  }

  // 효과를 놓을 자리들
  get foeAt() {
    const tall = this.foe ? this.foe.height : 180;
    const x = this.enemySprite.x;
    return { x, y: 406 - tall * 0.46, h: tall, w: this.foe ? this.foe.width : 160 };
  }

  // 쉬는 자세: 방어 중, 지침(HP 30% 아래), 평소
  rest() {
    if (!this.rio) return;
    const s = this.state;
    this.rio.stance = this.player.defending ? 'guard' : s.hp < s.maxHp * 0.3 ? 'tired' : 'idle';
  }

  // wait: 리오의 동작이 끝날 때까지 기다리는 시간(ms)
  endPlayerTurn(wait = 0) {
    this.clearMenu();
    this.refresh();
    if (wait) { this.time.delayedCall(wait, () => this.endPlayerTurn()); return; }
    this.rest();
    if (this.enemy.hp <= 0) { this.win(); return; }
    if (this.spiritId) {
      this.time.delayedCall(120, () => {
        this.spiritAct();
        this.refresh();
        this.time.delayedCall(620, () => {
          if (this.enemy.hp <= 0) this.win();
          else this.nextTurn();
        });
      });
      return;
    }
    this.time.delayedCall(120, () => this.nextTurn());
  }

  // 동료 정령: 교감과 호감도가 높을수록 세다
  spiritAct() {
    const s = this.state;
    sfx('spirit', { vol: 0.7 });
    const sp = SPIRITS[this.spiritId];
    this.spiritCharge += spiritCharge(s, this.spiritId);
    const special = this.spiritCharge >= 100;
    if (this.spiritView && !(special && sp.special.kind === 'heal')) this.spiritDash();
    const spark = (power2) => () => this.fx && this.fx.strike(this.foeAt.x - 30, this.foeAt.y, power2);
    if (special) {
      this.spiritCharge = 0;
      const sk = sp.special;
      if (sk.kind === 'heal') {
        const before = s.hp;
        s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * sk.power));
        this.log(`${sp.name}의 ${sk.name}! HP +${s.hp - before}`);
        this.popNumber(`+${s.hp - before}`, 230, 220, 'heal');
        if (this.fx) this.fx.heal(230, 424, 300);
        this.showRioHp();
        return;
      }
      const dmg = spiritSpecial(s, this.enemy, this.spiritId, rand(0.9, 1.1));
      this.hitEnemy(dmg, 300, '', spark(1.3));
      let msg = `${sp.name}의 ${sk.name}! ${dmg} 피해.`;
      if (sk.kind === 'bind') { this.enemy.slow = 2; msg += ' 적이 갇혀 느려졌다.'; }
      this.log(msg);
      return;
    }
    const dmg = spiritHit(s, this.enemy, this.spiritId, rand(0.8, 1.2));
    this.hitEnemy(dmg, 300, '', spark(0.6));
    this.log(`${sp.name}이(가) 몸을 부딪쳤다. ${dmg} 피해.`);
  }

  // 정령: 살짝 물러났다가 휘어 날아가 부딪치고 돌아온다
  spiritDash() {
    const v = this.spiritView;
    const home = { x: 370, y: v.y };
    const { x, y } = this.foeAt;
    const p = { u: 0 };
    this.tweens.killTweensOf(v);
    const fly = (from, to, lift, duration, ease, done) => {
      p.u = 0;
      this.tweens.add({
        targets: p, u: 1, duration, ease, onComplete: done,
        onUpdate: () => v.setPosition(from.x + (to.x - from.x) * p.u, from.y + (to.y - from.y) * p.u - Math.sin(Math.PI * p.u) * lift),
      });
    };
    const back = { x: home.x - 26, y: home.y + 8 };
    const hit = { x: x - 36, y };
    fly(home, back, 0, 120, 'Sine.easeOut', () => fly(back, hit, 60, 180, 'Quad.easeIn', () => {
      fly(hit, { x: 370, y: 250 }, 90, 380, 'Sine.easeInOut', () => {
        this.tweens.add({ targets: v, y: 230, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      });
    }));
  }

  attack() {
    const s = this.state;
    const dmg = lampDamage(s, this.enemy, rand(0.85, 1.15));
    // 적의 앞까지 뛰어가 친다 (큰 적일수록 덜 다가간다)
    const f = this.foeAt;
    const edge = f.x - f.w * 0.36;
    const { hit, end } = this.rioPlays('attack', { dist: edge - 88 - 230 });
    this.cue('swing', hit / 1000 - 0.16);
    if (this.fx) {
      this.fx.at(0.2, () => this.fx.dust(230, 424));
      this.fx.at(0.47, () => this.fx.dust(edge - 88, 424, 9));
      this.fx.at(1.15, () => this.fx.dust(230, 424));
    }
    this.hitEnemy(dmg, hit, '', () => {
      if (this.fx) this.fx.strike(edge + 26, Math.max(f.y, 330));
      if (this.rio) this.cameras.main.shake(90, 0.004);
      this.log(`리오의 등불 공격! ${dmg} 피해.`);
      this.prick(dmg);
    });
    this.endPlayerTurn(end);
  }

  // 가시: 등불로 치면 준 피해의 40%를 돌려받는다 (이것으로 쓰러지지는 않는다)
  prick(dmg) {
    const s = this.state;
    if (this.enemy.trait !== 'thorns') return;
    const back = Math.min(s.hp - 1, Math.max(3, Math.round(dmg * 0.4)));
    if (back <= 0) return;
    s.hp -= back;
    this.popNumber(back, 230, 220, 'hurt');
    this.log(`가시에 찔렸다! ${back} 피해. (마법이나 병이 좋아요)`);
    this.showRioHp();
  }

  // 마법 동작과 효과를 시작하고 { hit, end } (ms) 를 돌려준다
  castMotion(id, name = 'cast') {
    const m = this.rioPlays(name);
    if (!this.fx || !this.rio) return { hit: 300, end: 450 };
    const f = this.foeAt;
    const hit = this.fx.spell(id, {
      from: () => this.rio.lampAt, to: { x: f.x, y: f.y }, base: { x: f.x, y: 404 },
      me: { x: 230, y: 300 }, feet: { x: 230, y: 424 }, release: m.hit / 1000,
    });
    this.cue(SPELL_SFX[id] || 'star', hit / 1000 - 0.3);
    return { hit, end: Math.max(m.end, hit + 520) };
  }

  // 회복, 물약, 부적: 등불을 들어 빛을 받는다. 빛이 닿는 순간 fn 을 부른다
  blessMotion(pal, fn) {
    const m = this.rioPlays('bless');
    this.cue('heal', m.hit / 1000);
    if (this.fx && this.rio) this.fx.at(m.hit / 1000, () => this.fx.heal(230, 424, 300, pal));
    this.time.delayedCall(m.hit, fn);
    return m;
  }

  castSpell(sp) {
    const s = this.state;
    s.mp -= sp.mp;
    if (sp.heal) {
      const before = s.hp;
      s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * sp.heal));
      const up = s.hp - before;
      const { end } = this.blessMotion('heal', () => {
        this.log(`${sp.name}! HP +${up}.`);
        this.popNumber(`+${up}`, 230, 220, 'heal');
        this.showRioHp();
      });
      this.endPlayerTurn(end);
      return;
    }
    const mult = elementMult(sp.element, this.enemy.element);
    const dmg = spellDamage(s, this.enemy, sp, rand(0.9, 1.1));
    const { hit, end } = this.castMotion(sp.id);
    let msg = `${sp.name}! ${dmg} 피해.`;
    if (mult > 1) msg += ' 효과가 굉장하다!';
    if (mult < 1) msg += ' 별로 듣지 않는다...';
    if (sp.slow) msg += ' 적이 묶여 느려졌다.';
    if (sp.blind) msg += ' 안개가 적의 눈을 가렸다.';
    if (sp.drain) {
      const heal = Math.round(dmg * sp.drain);
      s.hp = Math.min(s.maxHp, s.hp + heal);
      msg += ` HP +${heal}.`;
      this.time.delayedCall(hit + 520, () => {
        if (this.fx) this.fx.heal(230, 424, 260, 'shadow');
        this.popNumber(`+${heal}`, 230, 220, 'heal');
        this.showRioHp();
      });
    }
    this.hitEnemy(dmg, hit, mult > 1 ? '약점!' : mult < 1 ? '반감' : '', () => {
      if (sp.slow) this.enemy.slow = sp.slow;
      if (sp.blind) this.enemy.blind = sp.blind;
      if (this.rio && (mult > 1 || sp.power >= 2)) this.cameras.main.shake(140, 0.005);
      this.log(msg);
    });
    this.endPlayerTurn(sp.drain ? Math.max(end, hit + 1000) : end);
  }

  useItem(id) {
    const s = this.state;
    s.removeItem(id);
    const e = this.enemy;
    let end = 0;
    if (id === 'potion' || id === 'hipotion' || id === 'ether') {
      const mp = id === 'ether';
      const [key, max, amount] = mp ? ['mp', s.maxMp, 30] : ['hp', s.maxHp, id === 'potion' ? 60 : 150];
      const up = Math.min(max - s[key], amount);
      s[key] += up;
      ({ end } = this.blessMotion(mp ? 'ice' : 'heal', () => {
        this.log(`${ITEMS[id].name}을 마셨다. ${mp ? 'MP' : 'HP'} +${up}.`);
        this.popNumber(`+${up}`, 230, 220, 'heal');
        this.showRioHp();
      }));
    } else if (id === 'bomb' || id === 'icebottle' || id === 'venom') {
      // 병 던지기
      const m = this.rioPlays('toss');
      const f = this.foeAt;
      const hit = this.fx && this.rio
        ? this.fx.bottle(id, { from: { x: 178, y: 318 }, to: { x: f.x, y: f.y }, release: m.hit / 1000 }) : 300;
      end = Math.max(m.end, hit + 450);
      this.cue('swing', m.hit / 1000 - 0.1);
      this.cue('glass', hit / 1000);
      if (id === 'bomb') {
        const dmg = bombDamage(s, e, id);
        this.hitEnemy(dmg, hit, '', () => this.log(`안개폭탄! ${dmg} 피해.`));
      } else if (id === 'icebottle') {
        const dmg = bombDamage(s, e, id);
        this.hitEnemy(dmg, hit, '', () => { e.slow = 3; this.log(`얼음병! ${dmg} 피해, 적이 얼어붙어 느려졌다.`); });
      } else {
        this.time.delayedCall(hit, () => {
          e.poison = 4;
          if (this.foe) this.foe.play('hurt');
          this.log('독병을 던졌다! 적이 중독되었다.');
          this.refresh();
        });
      }
    } else if (id === 'guardcharm') {
      this.player.guard = 3;
      ({ end } = this.blessMotion('star', () => {
        if (this.fx) this.fx.shield(250, 300);
        this.log('방어 부적이 빛난다. 3턴 동안 받는 피해 절반.');
      }));
    } else if (id === 'speedcharm') {
      ({ end } = this.blessMotion('mist', () => this.log('속도 부적! 몸이 가벼워졌다. 바로 한 번 더!')));
      this.player.gauge = 100;
    }
    this.endPlayerTurn(end);
  }

  defend() {
    this.player.defending = true;
    this.player.gauge = 30;
    this.log('리오는 등불을 앞세워 몸을 지켰다.');
    this.cue('shield', 0.14);
    this.rest();
    if (this.fx) this.fx.at(0.16, () => this.fx.shield(278, 296));
    this.endPlayerTurn(this.rio ? 450 : 250);
  }

  flee() {
    const s = this.state;
    const chance = Phaser.Math.Clamp(0.4 + (s.stats.agi - this.enemy.spd) * 0.04, 0.1, 0.9);
    if (Math.random() < chance) {
      this.log('무사히 도망쳤다.');
      this.over = true;
      this.clearMenu('도망치는 중');
      if (this.rio) { // 뒤로 물러나며 숲으로 사라진다
        this.rio.play('dodge');
        if (this.fx) this.fx.dust(230, 424, 10, 1.3);
        this.tweens.add({ targets: this.rio.view, x: 40, alpha: 0, duration: 480, delay: 80, ease: 'Quad.easeIn' });
      }
      this.time.delayedCall(600, () => this.leave());
    } else {
      this.log('도망치지 못했다!');
      this.endPlayerTurn();
    }
  }

  enemyAct() {
    if (this.over) return;
    const s = this.state;
    const e = this.enemy;
    // 중독: 적 차례마다 (수문장은 덜 듣는다)
    if (e.poison > 0) {
      e.poison -= 1;
      const pd = poisonDamage(e);
      if (this.fx) this.fx.puffs(this.foeAt.x, this.foeAt.y, 'venom', 8);
      this.hitEnemy(pd);
      this.log(`독이 퍼진다. ${e.name}에게 ${pd} 피해.`);
      if (e.hp <= 0) { this.refresh(); this.time.delayedCall(350, () => this.win()); return; }
      this.time.delayedCall(520, () => this.enemyStrike());
      return;
    }
    this.enemyStrike();
  }

  enemyStrike() {
    const s = this.state;
    const e = this.enemy;
    if (enemyRage(e)) {
      this.log(`${e.name}이(가) 거세졌다! 공격이 더 아파진다.`);
      this.cameras.main.shake(200, 0.006);
      sfx('charge');
    }
    const plan = enemyPlan(e);
    if (plan === 'shell') {
      this.log(`${e.name}이(가) 껍데기 속으로 숨었다. 다음 차례까지 받는 피해가 절반이다.`);
      sfx('shield');
      const m = this.foePlays('cast');
      this.refresh();
      this.time.delayedCall(m.end, () => this.nextTurn());
      return;
    }
    // 힘을 모았다가 다음에 두 배로 친다 (방어로 대비)
    if (plan === 'charge') {
      this.log(`${e.name}이(가) 힘을 모으고 있다! (다음 공격 2배, 방어하세요)`);
      sfx('charge');
      const m = this.foePlays('cast');
      if (this.foe) {
        this.foe.isCharged = true;
        const f = this.foeAt;
        this.fx.gather(() => ({ x: f.x, y: f.y }), { x: f.x, y: 404 }, 'flame', 0.7);
      }
      this.refresh();
      this.time.delayedCall(m.end, () => this.nextTurn());
      return;
    }
    // 리오 앞까지 다가와 친다
    const f = this.foeAt;
    const { hit, end } = this.foePlays('attack', { dist: f.x - f.w * 0.36 - 268 });
    const heavy = this.foe && this.foe.action.def.quake;
    const dodge = dodgeChance(s, e);
    if (e.blind > 0) e.blind -= 1;
    const strong = e.charged;
    e.charged = false;
    if (Math.random() < dodge) {
      this.time.delayedCall(Math.max(0, hit - 130), () => this.rioPlays('dodge'));
      this.time.delayedCall(hit, () => {
        this.log(`${e.name}의 공격을 피했다!`);
        this.popNumber('피함', 230, 220, 'miss');
        sfx('miss');
        if (heavy && this.fx) this.fx.quake(290, 424);
      });
    } else {
      const dmg = enemyDamage(s, e, { defending: this.player.defending, guarded: this.player.guard > 0, strong }, rand(0.85, 1.15));
      s.hp = Math.max(0, s.hp - dmg);
      const blocked = this.player.defending;
      // 버릇: 마력 태우기, 흡혈
      const burn = e.trait === 'manaburn' ? Math.min(s.mp, blocked ? 3 : 7) : 0;
      s.mp -= burn;
      const sip = e.trait === 'leech' ? Math.min(e.maxHp - e.hp, Math.round(dmg * 0.6)) : 0;
      e.hp += sip;
      this.time.delayedCall(hit, () => {
        this.rioPlays(blocked ? 'block' : 'hurt');
        sfx(blocked ? 'block' : 'hurt', { rate: strong ? 0.8 : 1 });
        if (this.fx) {
          if (blocked) this.fx.shield(278, 296, true);
          else this.fx.thump(256, 300, strong);
          if (heavy) this.fx.quake(290, 424);
        }
        this.showRioHp();
        this.log(`${e.name}의 ${strong ? '강한 ' : ''}공격! ${dmg} 피해.${burn ? ` MP -${burn}.` : ''}${sip ? ` HP를 ${sip} 빨아들였다.` : ''}`);
        if (sip) { this.shown.foe = e.hp; this.popNumber(`+${sip}`, 700, 230, 'heal'); }
        this.refresh();
        this.cameras.main.shake(strong ? 260 : 120, strong ? 0.012 : 0.006);
        this.popNumber(dmg, 230, 220, strong ? 'hurt big' : 'hurt');
      });
    }
    this.time.delayedCall(hit + 60, () => { if (this.foe) this.foe.isCharged = false; });
    if (this.player.guard > 0) this.player.guard -= 1;
    this.refresh();
    // 맞은 뒤 제자리로 돌아가는 동작이 끝나기 전에 다음 차례를 연다
    this.time.delayedCall(Math.min(end, hit + 420), () => {
      this.rest();
      if (s.hp <= 0) this.lose();
      else this.nextTurn();
    });
  }

  win() {
    if (this.over) return;
    this.over = true;
    this.clearMenu();
    this.cue('win', 0.5);
    // 쓰러진 적은 가라앉으며 사라짐
    if (this.foe) {
      const f = this.foeAt;
      this.foe.play('die');
      this.foe.isCharged = false;
      this.fx.vanish(f.x + 20, 404, f.w, f.h);
      this.tweens.add({ targets: this.enemySprite, alpha: 0, delay: 420, duration: 620 });
    } else {
      this.tweens.add({ targets: this.enemySprite, alpha: 0, y: this.enemySprite.y + 20, delay: 350, duration: 600 });
    }
    if (this.rio) this.time.delayedCall(500, () => { this.rio.stance = 'win'; });
    const s = this.state;
    const e = this.enemy;
    const n = Phaser.Math.Between(1, 2) + (e.boss ? 2 : 0);
    s.addItem(e.drop, n);
    s.todayGathered[e.drop] = (s.todayGathered[e.drop] || 0) + n;
    const msgs = [`${e.name}을(를) 물리쳤다! ${ITEMS[e.drop].name} ${n}개.`];
    // 경험치는 적 종류별 첫 승리 때만: 무작위 스탯 두 개가 오른다
    if (!s.firstKills[this.monsterType]) {
      s.firstKills[this.monsterType] = true;
      const keys = Phaser.Utils.Array.Shuffle(['vit', 'mag', 'int', 'agi', 'sen', 'emp']).slice(0, 2);
      keys.forEach((k) => { s.stats[k] += e.exp; });
      msgs.push(`처음 이긴 상대라 깨달음을 얻었다. ${keys.map((k) => `${STATS[k].name} +${e.exp}`).join(', ')}`);
    }
    s.marks.win = true;
    const up = s.fightExp(e.exp);
    if (up.gain) msgs.push(`싸우며 배운 것이 쌓였다. ${STATS[up.stat].name} +${up.gain}`);
    if (this.spiritId) s.addBond(this.spiritId, e.boss ? 5 : 1);
    if (e.boss) {
      s.guardians[this.monsterType] = true;
      if (e.final) msgs.push('숲의 심장지기가 등불을 인정했다. 숲 가장 깊은 곳의 빛이 리오의 등불에 옮겨붙었다.');
      else msgs.push('수문장이 길을 비켜 주었다. 수련 한계도 10 올랐다.');
      if (e.final) s.lampAtk += 5;
    }
    if (this.spawnKey) s.defeatedToday[this.spawnKey] = true;
    msgs.forEach((m) => this.log(m));
    this.refresh();
    if (this.monsterType === 'fox' && !s.contract && !s.foxAsked) {
      s.foxAsked = true;
      this.time.delayedCall(900, () => this.foxChoice());
      return;
    }
    this.endMenu('승리', [{ iconName: 'next', title: '계속', desc: '숲으로 돌아가요', cls: 'gold', onClick: () => this.leave(e.boss) }], '승리!');
  }

  // 늪안개 여우: 쓰러진 뒤 계약을 제안한다 (그늘 성향, 여우불, '안개의 주인' 엔딩 조건)
  foxChoice() {
    const s = this.state;
    this.log('여우: "나와 계약하겠니? 안개가 네 편이 되어 줄게. 대신 네 그림자를 조금 나눠 줘."');
    const after = (msg) => {
      this.log(msg);
      this.endMenu('승리', [{ iconName: 'next', title: '계속', desc: '숲으로 돌아가요', cls: 'gold', onClick: () => this.leave(true) }]);
    };
    this.endMenu('여우의 제안', [
      {
        iconName: 'e-mist', title: '계약한다', desc: '그늘 +15, 새 마법 여우불',
        onClick: () => {
          s.contract = true;
          s.addAlign(0, 15);
          s.checkAlignSpells();
          after('계약의 안개가 리오의 그림자에 스며들었다. 새 마법: 여우불');
        },
      },
      {
        iconName: 'sun', title: '거절하고 놓아준다', desc: '빛 +5',
        onClick: () => {
          s.addAlign(5, 0);
          s.checkAlignSpells();
          after('여우는 아쉬운 듯 꼬리를 흔들며 안개 속으로 사라졌다.');
        },
      },
    ]);
  }

  // 전투가 끝난 뒤 명령 판: 가운데 큰 글자(banner)와 넓은 선택지
  endMenu(label, choices, banner, lose = false) {
    this.menu = 'end';
    this.cmdTab.replaceChildren(icon('seal'), label);
    this.cmdBody.replaceChildren(h('div', { class: 'cmds' },
      choices.map((c, i) => this.cmd({ ...c, hot: `${i + 1}`, cls: `wide ${c.cls || ''}` }))));
    this.nav.refresh(false);
    if (banner) this.root.appendChild(h('div', { class: `banner ${lose ? 'lose' : ''}` }, h('h2', {}, banner)));
  }

  lose() {
    this.over = true;
    sfx('lose');
    this.clearMenu();
    if (this.rio) this.rio.stance = 'down';
    const s = this.state;
    if (s.day >= DAY_LIMIT) {
      this.log('리오는 쓰러졌다... 그대로 심사의 밤이 찾아왔다.');
      this.endMenu('패배', [{
        iconName: 'moon', title: '계속', desc: '심사의 밤으로', cls: 'gold',
        onClick: () => {
          this.scene.stop('World');
          this.scene.stop('Hud');
          this.scene.start('Ending');
        },
      }], '쓰러졌다…', true);
      return;
    }
    const { lost } = s.faint();
    s.save();
    const lostText = Object.entries(lost).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(', ');
    this.log(`리오는 쓰러졌다... 오두막에서 다음 날 깨어났다.${lostText ? ` 잃은 재료: ${lostText}` : ''}`);
    this.endMenu('패배', [{
      iconName: 'moon', title: '계속', desc: '오두막에서 깨어나요', cls: 'gold',
      onClick: () => {
        this.scene.stop('World');
        this.scene.start('World');
      },
    }], '쓰러졌다…', true);
  }

  // rebuild=true면 필드를 다시 만든다 (수문장이 사라져야 할 때)
  leave(rebuild = false) {
    if (rebuild) {
      this.registry.set('spawnAt', this.registry.get('returnAt'));
      this.scene.stop('World');
      this.scene.start('World');
      return;
    }
    this.scene.stop();
    this.scene.resume('World');
  }
}
