import Phaser from 'phaser';
import { RECIPES, ITEMS, ALCHEMY_AP, HEATS } from '../data.js';
import { GameState } from '../state.js';
import {
  mount, h, icon, itemArt, keyNav, btn, apCost, sceneArt,
} from '../dom.js';
import { itemTile, markPicked } from '../tiles.js';
import { sfx } from '../sound.js';

const MAX_UNITS = 4;

// 가마솥 연금.
//  레시피: 아는 레시피를 골라 불 세기를 정해 만든다. 맞는 불이면 품질이 좋아진다. 모르는 레시피는 그림자로 보인다.
//  실험: 재료를 직접 넣어 본다. 맞는 조합이면 새 레시피를 발견하고, 틀리면 재료 하나가 타 버린다.
export class AlchemyScene extends Phaser.Scene {
  constructor() { super('Alchemy'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.mode = 'recipes';
    this.pick = null;
    this.pot = {};
    this.message = '';
    this.bad = false;
    this.root = mount(this, 'alchemy-root');
    // 방향키로 레시피를 고르면 바로 오른쪽에 나온다. 불 세기에서 ← 는 고른 레시피로 돌아간다
    this.nav = keyNav(this, this.root, {
      back: () => this.back(),
      jump: (el, k) => (this.mode === 'recipes' && this.pick && el.dataset.key === 'heat-0' && k === 'ArrowLeft' ? `r-${this.pick.out}` : null),
      onArrow: (el) => { if ((el.dataset.key || '').startsWith('r-')) this.choose(el.dataset.key.slice(2)); },
    });
    // 처음에는 지금 만들 수 있는 레시피를 골라 둔다
    const known = RECIPES.filter((r) => this.state.knows(r.out));
    this.pick = known.find((r) => this.state.canCraft(r)) || known[0] || null;
    if (this.pick) this.nav.lastKey = `r-${this.pick.out}`;
    this.render();
  }

  // 레시피 고르기: 목록의 표시와 오른쪽 상세 정보만 함께 바꾼다
  choose(out) {
    this.pick = RECIPES.find((r) => r.out === out);
    markPicked(this.root, `r-${out}`);
    this.root.querySelector('.detail').replaceChildren(...[this.recipeDetail()].flat().filter(Boolean));
  }

  render() {
    const s = this.state;
    if (!s.heatKnown) s.heatKnown = {};
    const seg = (k, label, iconName) => h('button', {
      class: `seg nav ${this.mode === k ? 'on' : ''}`, type: 'button', 'data-key': `mode-${k}`,
      onclick: () => { this.mode = k; this.message = ''; this.render(); },
    }, icon(iconName), label);
    this.root.replaceChildren(
      sceneArt('hut', { zoom: 2.1, at: '18% 45%' }), h('div', { class: 'full deep pot-light' }),
      h('header', { class: 'page-head' },
        h('h2', {}, '연금'),
        h('div', { class: 'segs' },
          seg('recipes', `레시피 ${s.knownRecipes.length}/${RECIPES.length}`, 'scroll'),
          seg('experiment', '실험하기', 'spark')),
        h('div', { class: 'spacer' }),
        h('span', { class: 'chipc' }, `지능 ${s.stats.int}`),
        h('span', { class: 'chipc' }, apCost(s.ap), ' 행동력 남음')),
      this.mode === 'recipes' ? this.renderRecipes() : this.renderExperiment(),
      h('footer', { class: 'page-foot' },
        h('div', { class: 'keys' },
          h('span', {}, h('kbd', {}, '방향키'), '고르기'),
          h('span', {}, h('kbd', {}, 'Space'), this.mode === 'recipes' ? '불 고르기, 끓이기' : '넣기, 끓이기'),
          h('span', {}, h('kbd', {}, 'Esc'), '돌아가기')),
        h('div', { class: `msg ${this.bad ? 'bad' : ''}` }, this.message || ''),
        btn('돌아가기', () => this.back(), { iconName: 'back', key: 'back' })));
    this.nav.refresh();
  }

  // 재료 줄: 그림, 이름, 가진 수 / 필요한 수
  needRows(need) {
    const s = this.state;
    return Object.entries(need).map(([id, n]) => {
      const real = s.itemOf(id);
      const have = s.count(real);
      return h('div', { class: `need ${have >= n ? 'ok' : 'lack'}` }, itemArt(real), h('span', {}, ITEMS[real].name), h('b', {}, `${have}/${n}`));
    });
  }

  heatButtons(onPick, ok, knownHeat) {
    return h('div', { class: 'heats' }, HEATS.map((name, i) => h('button', {
      class: `heat nav h${i} ${ok ? '' : 'disabled'} ${knownHeat === i ? 'known' : ''}`, type: 'button', 'data-key': `heat-${i}`, onclick: ok ? () => onPick(i) : null,
    }, h('span', { class: 'fire' }, Array.from({ length: i + 1 }, () => icon('i-flame'))), h('b', {}, name))));
  }

  renderRecipes() {
    const s = this.state;
    const tiles = RECIPES.map((r) => {
      if (!s.knows(r.out)) {
        return h('div', { class: 'tile unknown', 'data-tip': r.hint ? `스승님의 쪽지: ${r.hint}` : '아직 모르는 레시피예요.' }, itemArt(r.out), h('span', { class: 'nm' }, '???'));
      }
      const spent = !s.dosesLeft(r.out);
      const ok = s.canCraft(r);
      return itemTile({
        id: r.out, key: `r-${r.out}`, name: ITEMS[r.out].name, picked: this.pick === r, faded: !ok, cls: ok ? 'ready' : '',
        note: spent ? '한계' : null,
        // 이미 고른 레시피를 한 번 더 누르면 불 세기로 넘어간다
        onClick: () => { if (this.pick === r) this.nav.focus(`heat-${s.heatKnown[r.out] ? r.heat : 0}`); else this.choose(r.out); },
      });
    });
    return h('div', { class: 'split' }, h('div', { class: 'tiles c6' }, tiles), h('div', { class: 'detail' }, this.recipeDetail()));
  }

  // 오른쪽: 고른 레시피의 재료와 불 세기
  recipeDetail() {
    const s = this.state;
    const r = this.pick;
    if (!r) return h('div', { class: 'muted' }, '레시피를 골라 주세요.');
    const out = ITEMS[r.out];
    const enough = s.canCraft(r);
    const ok = enough && s.ap >= ALCHEMY_AP;
    const heatKnown = s.heatKnown[r.out] ? r.heat : null;
    const why = !s.dosesLeft(r.out) ? '지금은 더 들지 않아요. 수문장을 이기면 늘어날 수 있어요.'
      : !enough ? '재료가 모자라요.' : s.ap < ALCHEMY_AP ? '행동력이 모자라요.' : '';
    return [
      h('div', { class: 'show' }, itemArt(r.out)),
      h('h3', {}, out.name),
      h('p', { class: 'muted' }, out.desc || '', out.max ? ` (효과를 본 횟수 ${s.doses[r.out] || 0}/${s.doseMax(r.out)})` : ''),
      h('div', { class: 'needs' }, this.needRows(r.need)),
      h('p', { class: why ? 'note' : 'muted' }, why || (heatKnown != null ? `맞는 불은 ${HEATS[r.heat]}이에요.` : '맞는 불을 찾으면 품질이 좋아져요.')),
      this.heatButtons((i) => this.brew(r, i), ok, heatKnown),
    ];
  }

  renderExperiment() {
    const s = this.state;
    const units = Object.values(this.pot).reduce((a, b) => a + b, 0);
    const mats = Object.keys(s.inv).filter((id) => ITEMS[id].kind === 'mat' || id === 'potion' || id === 'cookie');
    const tiles = mats.map((id) => {
      const left = s.count(id) - (this.pot[id] || 0);
      const off = left <= 0 || units >= MAX_UNITS;
      return itemTile({
        id, key: `m-${id}`, name: ITEMS[id].name, count: left, cls: off ? 'disabled' : '',
        onClick: off ? null : () => { this.pot[id] = (this.pot[id] || 0) + 1; this.message = ''; sfx('pick', { vol: 0.5 }); this.render(); },
      });
    });
    const slots = [];
    Object.entries(this.pot).forEach(([id, n]) => {
      for (let i = 0; i < n; i += 1) slots.push(h('div', { class: 'slot full-slot' }, itemArt(id)));
    });
    while (slots.length < MAX_UNITS) slots.push(h('div', { class: 'slot' }));
    const hints = RECIPES.filter((r) => !s.knows(r.out) && r.hint).slice(0, 5);
    const ok = units >= 2 && s.ap >= ALCHEMY_AP;
    return h('div', { class: 'split' },
      mats.length ? h('div', { class: 'tiles c6' }, tiles) : h('div', { class: 'tiles-empty' }, '넣을 재료가 없어요. 숲에서 채집해 오세요.'),
      h('div', { class: 'detail' },
        h('div', { class: 'slots' }, slots),
        h('div', { class: 'pot-row' }, h('span', { class: 'muted' }, units < 2 ? '재료를 2~4개 넣으세요.' : '불을 고르면 끓여요.'),
          btn('비우기', () => { this.pot = {}; this.render(); }, { cls: 'small ghost', disabled: !units, key: 'empty' })),
        this.heatButtons((i) => this.experiment(i), ok, null),
        hints.length ? h('div', { class: 'memo' }, h('b', {}, '스승님의 쪽지'), hints.map((r) => h('div', {}, r.hint))) : null));
  }

  brew(recipe, heat) {
    const s = this.state;
    if (!s.canCraft(recipe) || !s.spendAp(ALCHEMY_AP)) return;
    const res = s.craft(recipe, heat);
    if (res.heatOk) s.heatKnown[recipe.out] = true;
    sfx('brew');
    this.message = `${res.item.name} 완성! 품질 ${res.grade} (${res.effect})${res.heatOk ? ' 불 세기가 딱 맞았다!' : ''}`;
    this.bad = false;
    this.done();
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
    this.done();
  }

  done() {
    this.game.events.emit('state-changed');
    this.render();
    const el = this.root.querySelector('.detail');
    if (el) el.classList.add(this.bad ? 'puff' : 'shine');
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
