import Phaser from 'phaser';
import { RECIPES, ITEMS, ALCHEMY_AP, HEATS } from '../data.js';
import { GameState } from '../state.js';
import {
  mount, h, icon, panelEl, actRow, itemArt, keyNav, btn, apCost,
} from '../dom.js';
import { sfx } from '../sound.js';

const PAGE = 7;
const MAX_UNITS = 4;

// 가마솥 연금.
//  레시피: 아는 레시피를 골라 불 세기를 정해 만든다. 맞는 불이면 품질이 좋아진다.
//  실험: 재료를 직접 넣어 본다. 맞는 조합이면 새 레시피를 발견하고, 틀리면 재료 하나가 타 버린다.
export class AlchemyScene extends Phaser.Scene {
  constructor() { super('Alchemy'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.mode = 'recipes';
    this.page = 0;
    this.pick = null;
    this.pot = {};
    this.message = '';
    this.bad = false;
    this.root = mount(this, 'alchemy-root');
    this.nav = keyNav(this, this.root, { back: () => this.back() });
    this.render();
  }

  render() {
    const s = this.state;
    if (!s.heatKnown) s.heatKnown = {};
    const seg = (k, label, iconName) => h('button', {
      class: `seg nav ${this.mode === k ? 'on' : ''}`, type: 'button', 'data-key': `mode-${k}`,
      onclick: () => { this.mode = k; this.message = ''; this.render(); },
    }, icon(iconName), label);
    const body = this.mode === 'recipes' ? this.renderRecipes() : this.renderExperiment();
    const p = panelEl({ x: 60, y: 44, w: 840, hgt: 560, title: '연금 가마솥', iconName: 'pot' },
      h('div', { class: 'btn-row', style: { marginTop: '-4px', marginBottom: '14px' } },
        h('div', { class: 'segs' },
          seg('recipes', `레시피 ${s.knownRecipes.length}/${RECIPES.length}`, 'scroll'),
          seg('experiment', '실험하기', 'spark')),
        h('div', { class: 'spacer' }),
        h('span', { class: 'chipc' }, `지능 ${s.stats.int}`),
        h('span', { class: 'chipc' }, icon('i-flame', 'tiny'), `행동력 ${s.ap}`),
        h('span', { class: 'chipc' }, `한 번에 행동력 ${ALCHEMY_AP}`)),
      body,
      h('div', { class: 'btn-row', style: { position: 'absolute', left: '24px', right: '24px', bottom: '18px' } },
        h('div', { class: `msg ${this.bad ? 'bad' : ''}`, style: { flex: 1 } }, this.message || ''),
        h('div', { class: 'spacer' }),
        btn('돌아가기', () => this.back(), { iconName: 'back', key: 'back' })));
    this.root.replaceChildren(h('div', { class: 'veil' }), p);
    this.nav.refresh();
  }

  // 재료 칩: 가진 수 / 필요한 수
  needChips(need) {
    const s = this.state;
    return Object.entries(need).map(([id, n]) => {
      const real = s.itemOf(id);
      const have = s.count(real);
      return h('span', { class: `chipc ${have >= n ? 'ok' : 'lack'}` }, itemArt(real), `${ITEMS[real].name} ${have}/${n}`);
    });
  }

  heatButtons(onPick, ok, knownHeat) {
    return h('div', { class: 'btn-row' }, HEATS.map((name, i) => btn(name, () => onPick(i), {
      cls: knownHeat === i ? 'gold' : '', disabled: !ok, key: `heat-${i}`, iconName: 'i-flame',
    })));
  }

  renderRecipes() {
    const s = this.state;
    const known = RECIPES.filter((r) => s.knows(r.out));
    const pages = Math.max(1, Math.ceil(known.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    if (!this.pick && known.length) this.pick = known.find((r) => s.canCraft(r)) || known[0];
    const list = known.slice(this.page * PAGE, this.page * PAGE + PAGE).map((r) => {
      const out = ITEMS[r.out];
      const ok = s.canCraft(r);
      return actRow({
        art: itemArt(r.out), title: out.name, desc: out.desc || '', key: `r-${r.out}`,
        cls: `compact ${this.pick === r ? 'picked' : ''} ${ok ? '' : 'faded'}`,
        cost: !s.dosesLeft(r.out) ? h('span', { class: 'dimtext', style: { fontSize: '12px' } }, '지금은 한계') : ok ? h('span', { class: 'chipc ok' }, '만들 수 있음') : h('span', { class: 'dimtext', style: { fontSize: '12px' } }, '재료 부족'),
        onClick: () => { this.pick = r; this.message = ''; this.render(); },
      });
    });
    const pager = pages > 1 ? h('div', { class: 'pager', style: { marginTop: '8px' } },
      btn('', () => { this.page = (this.page + pages - 1) % pages; this.render(); }, { cls: 'small icon-only ghost', iconName: 'prev', key: 'prev' }),
      `${this.page + 1} / ${pages}`,
      btn('', () => { this.page = (this.page + 1) % pages; this.render(); }, { cls: 'small icon-only ghost', iconName: 'next', key: 'next' })) : null;

    let detail = h('div', { class: 'muted' }, '레시피를 골라 주세요.');
    if (this.pick) {
      const r = this.pick;
      const out = ITEMS[r.out];
      const ok = s.canCraft(r) && s.ap >= ALCHEMY_AP;
      const heatKnown = s.heatKnown[r.out] != null ? r.heat : null;
      detail = [
        h('div', { class: 'brew-head' }, itemArt(r.out, 'big'), h('div', {}, h('div', { class: 'name' }, out.name), h('div', { class: 'muted' }, out.desc || ''))),
        out.max ? h('div', { class: 'note', style: { marginTop: '8px' } },
          `효과를 본 횟수 ${s.doses[r.out] || 0}/${s.doseMax(r.out)}${s.dosesLeft(r.out) ? '' : ' · 수문장을 이기면 늘어날 수 있어요'}`) : null,
        h('div', { class: 'rule' }),
        h('div', { class: 'head' }, '재료'),
        h('div', { class: 'chips' }, this.needChips(r.need)),
        h('div', { class: 'head', style: { marginTop: '16px' } }, '불 세기'),
        h('div', { class: 'muted', style: { fontSize: '13px', marginBottom: '8px' } },
          heatKnown != null ? `맞는 불은 ${HEATS[r.heat]}이에요. 품질이 좋아져요.` : '맞는 불을 찾으면 품질이 좋아져요.'),
        this.heatButtons((i) => this.brew(r, i), ok, heatKnown),
      ];
    }
    return h('div', { class: 'alch' },
      h('div', { class: 'alch-left' }, h('div', { class: 'list' }, list), pager),
      h('div', { class: 'alch-right' }, detail));
  }

  renderExperiment() {
    const s = this.state;
    const units = Object.values(this.pot).reduce((a, b) => a + b, 0);
    const mats = Object.keys(s.inv).filter((id) => ITEMS[id].kind === 'mat' || id === 'potion' || id === 'cookie');
    const tiles = mats.map((id) => {
      const left = s.count(id) - (this.pot[id] || 0);
      const off = left <= 0 || units >= MAX_UNITS;
      return h('button', {
        class: `mat nav ${off ? 'disabled' : ''}`, type: 'button', 'data-key': `m-${id}`,
        onclick: off ? null : () => { this.pot[id] = (this.pot[id] || 0) + 1; this.message = ''; this.render(); },
      }, itemArt(id), h('span', { class: 'mname' }, ITEMS[id].name), h('span', { class: 'count' }, `${left}`));
    });
    const inPot = Object.entries(this.pot);
    const slots = [];
    inPot.forEach(([id, n]) => { for (let i = 0; i < n; i += 1) slots.push(h('div', { class: 'slot full', title: ITEMS[id].name }, itemArt(id))); });
    while (slots.length < MAX_UNITS) slots.push(h('div', { class: 'slot' }));
    const hints = RECIPES.filter((r) => !s.knows(r.out) && r.hint).slice(0, 4);
    const ok = units >= 2 && s.ap >= ALCHEMY_AP;
    return h('div', { class: 'alch' },
      h('div', { class: 'alch-left' },
        h('div', { class: 'muted', style: { fontSize: '13.5px', marginBottom: '8px' } }, `재료를 눌러 가마솥에 넣으세요 (최대 ${MAX_UNITS}개)`),
        mats.length ? h('div', { class: 'mats' }, tiles) : h('div', { class: 'muted' }, '넣을 재료가 없어요.')),
      h('div', { class: 'alch-right' },
        h('div', { class: 'cauldron' }, slots),
        h('div', { class: 'btn-row', style: { justifyContent: 'center', margin: '8px 0 4px' } },
          btn('비우기', () => { this.pot = {}; this.render(); }, { cls: 'small ghost', disabled: !units, key: 'empty' })),
        h('div', { class: 'head', style: { marginTop: '6px' } }, '불 세기'),
        this.heatButtons((i) => this.experiment(i), ok, null),
        hints.length ? h('div', { class: 'hints' }, h('div', { class: 'head' }, '스승님의 쪽지'),
          hints.map((r) => h('div', {}, `· ${r.hint}`))) : null));
  }

  brew(recipe, heat) {
    const s = this.state;
    if (!s.canCraft(recipe) || !s.spendAp(ALCHEMY_AP)) return;
    const res = s.craft(recipe, heat);
    if (res.heatOk) s.heatKnown[recipe.out] = true;
    sfx('brew');
    this.message = `${res.item.name} 완성! 품질 ${res.grade} (${res.effect})${res.heatOk ? '  불 세기가 딱 맞았다!' : ''}`;
    this.bad = false;
    this.game.events.emit('state-changed');
    this.render();
  }

  experiment(heat) {
    const s = this.state;
    const need = { ...this.pot };
    const recipe = GameState.findRecipe(need);
    if (recipe && !s.dosesLeft(recipe.out)) {
      this.message = `${ITEMS[recipe.out].name}은(는) 지금은 더 들지 않아요. 수문장을 이기면 늘어날 수 있어요.`;
      this.bad = true;
      this.render();
      return;
    }
    if (!s.spendAp(ALCHEMY_AP)) return;
    this.pot = {};
    if (recipe) {
      const res = s.craft(recipe, heat);
      if (res.heatOk) s.heatKnown[recipe.out] = true;
      sfx(res.learned ? 'learn' : 'brew');
      this.message = `${res.learned ? '새 레시피 발견! ' : ''}${res.item.name} 완성! 품질 ${res.grade} (${res.effect})`;
      this.bad = false;
    } else {
      const burnt = s.failExperiment(need);
      sfx('burst');
      this.message = `펑! 아무것도 되지 않았다. ${ITEMS[burnt].name} 하나가 타 버렸다.`;
      this.bad = true;
    }
    this.game.events.emit('state-changed');
    this.render();
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
