import Phaser from 'phaser';
import { RECIPES, ITEMS, ALCHEMY_AP, HEATS } from '../data.js';
import { GameState } from '../state.js';
import { button, dim, panel, textStyle } from '../ui.js';

const PAGE = 6;
const MAX_UNITS = 4;

// 가마솥 연금.
//  레시피: 아는 레시피를 골라 불 세기를 정해 만든다. 맞는 불이면 품질이 좋아진다.
//  실험: 재료를 직접 넣어 본다. 맞는 조합이면 새 레시피를 발견하고, 틀리면 재료 하나가 타 버린다.
export class AlchemyScene extends Phaser.Scene {
  constructor() { super('Alchemy'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.objs = [];
    this.mode = 'recipes';
    this.page = 0;
    this.pick = null;
    this.pot = {};
    this.message = '';
    this.render();
  }

  keep(o) { this.objs.push(o); return o; }

  render() {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const s = this.state;
    if (!s.heatKnown) s.heatKnown = {};
    this.keep(dim(this));
    this.keep(panel(this, 60, 40, 840, 560));
    this.keep(this.add.text(90, 60, `연금 가마솥 (한 번에 행동력 ${ALCHEMY_AP})   지능 ${s.stats.int}   행동력 ${s.ap}`, textStyle(22, '#f3c75f')));
    this.keep(button(this, 90, 100, `레시피 (${s.knownRecipes.length}/${RECIPES.length})`, () => { this.mode = 'recipes'; this.render(); },
      { width: 220, size: 17, height: 34 }));
    this.keep(button(this, 320, 100, '실험하기', () => { this.mode = 'experiment'; this.render(); }, { width: 160, size: 17, height: 34 }));
    if (this.mode === 'recipes') this.renderRecipes();
    else this.renderExperiment();
    if (this.message) this.keep(this.add.text(90, 512, this.message, textStyle(17, '#9fe3a0', { wordWrap: { width: 780 } })));
    this.keep(button(this, 700, 548, '돌아가기', () => this.back(), { width: 170, size: 17, height: 34 }));
  }

  needText(need) {
    const s = this.state;
    return Object.entries(need).map(([id, n]) => `${ITEMS[s.itemOf(id)].name} ${s.count(s.itemOf(id))}/${n}`).join(', ');
  }

  renderRecipes() {
    const s = this.state;
    const known = RECIPES.filter((r) => s.knows(r.out));
    const pages = Math.max(1, Math.ceil(known.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    let y = 148;
    known.slice(this.page * PAGE, this.page * PAGE + PAGE).forEach((r) => {
      const out = ITEMS[r.out];
      const ok = s.canCraft(r);
      const sel = this.pick === r;
      this.keep(button(this, 90, y, `${sel ? '▶ ' : ''}${out.name}`, () => { this.pick = r; this.message = ''; this.render(); },
        { width: 200, size: 17, height: 34, disabled: !ok }));
      const heat = s.heatKnown[r.out] != null ? `  (맞는 불: ${HEATS[r.heat]})` : '';
      this.keep(this.add.text(302, y - 2, `${out.desc}${heat}\n재료: ${this.needText(r.need)}`,
        textStyle(14, ok ? '#f4ead5' : '#9a8f80', { lineSpacing: 2 })));
      y += 56;
    });
    if (pages > 1) {
      this.keep(button(this, 600, 100, '◀', () => { this.page = (this.page + pages - 1) % pages; this.render(); }, { width: 50, size: 17, height: 34 }));
      this.keep(this.add.text(670, 108, `${this.page + 1}/${pages}`, textStyle(17)));
      this.keep(button(this, 720, 100, '▶', () => { this.page = (this.page + 1) % pages; this.render(); }, { width: 50, size: 17, height: 34 }));
    }
    if (this.pick) {
      const ok = s.canCraft(this.pick) && s.ap >= ALCHEMY_AP;
      this.keep(this.add.text(90, 556, `${ITEMS[this.pick.out].name}:`, textStyle(17, '#f3c75f')));
      HEATS.forEach((h, i) => {
        this.keep(button(this, 250 + i * 145, 548, h, () => this.brew(this.pick, i), { width: 135, size: 17, height: 34, disabled: !ok }));
      });
    }
  }

  renderExperiment() {
    const s = this.state;
    const units = Object.values(this.pot).reduce((a, b) => a + b, 0);
    this.keep(this.add.text(90, 146, `재료를 눌러 가마솥에 넣으세요 (최대 ${MAX_UNITS}개)`, textStyle(16, '#d8ccb4')));
    const mats = Object.keys(s.inv).filter((id) => ITEMS[id].kind === 'mat' || id === 'potion' || id === 'cookie');
    let i = 0;
    mats.forEach((id) => {
      const left = s.count(id) - (this.pot[id] || 0);
      const x = 90 + (i % 4) * 195;
      const y = 176 + Math.floor(i / 4) * 40;
      this.keep(button(this, x, y, `${ITEMS[id].name} ${left}`, () => {
        this.pot[id] = (this.pot[id] || 0) + 1;
        this.render();
      }, { width: 185, size: 17, height: 34, disabled: left <= 0 || units >= MAX_UNITS }));
      i += 1;
    });
    const rows = Math.ceil(mats.length / 4);
    const potY = 186 + rows * 40;
    const inPot = Object.entries(this.pot).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(' + ') || '비어 있음';
    this.keep(this.add.text(90, potY, `가마솥: ${inPot}`, textStyle(17, '#ffe9a8')));
    this.keep(button(this, 620, potY - 6, '비우기', () => { this.pot = {}; this.render(); }, { width: 120, size: 17, height: 32 }));
    // 모르는 레시피 귀띔 몇 개
    const hints = RECIPES.filter((r) => !s.knows(r.out) && r.hint).slice(0, 4).map((r) => `· ${r.hint}`);
    if (hints.length) {
      this.keep(this.add.text(90, potY + 36, `할머니 마녀의 쪽지:\n${hints.join('\n')}`, textStyle(14, '#a89a82', { lineSpacing: 3 })));
    }
    const ok = units >= 2 && s.ap >= ALCHEMY_AP;
    HEATS.forEach((h, k) => {
      this.keep(button(this, 90 + k * 145, 548, h, () => this.experiment(k), { width: 135, size: 17, height: 34, disabled: !ok }));
    });
  }

  brew(recipe, heat) {
    const s = this.state;
    if (!s.canCraft(recipe) || !s.spendAp(ALCHEMY_AP)) return;
    const res = s.craft(recipe, heat);
    if (res.heatOk) s.heatKnown[recipe.out] = true;
    this.message = `${res.item.name} 완성! 품질 ${res.grade} (${res.effect})${res.heatOk ? '  불 세기가 딱 맞았다!' : ''}`;
    this.game.events.emit('state-changed');
    if (!s.canCraft(recipe)) this.pick = null;
    this.render();
  }

  experiment(heat) {
    const s = this.state;
    if (!s.spendAp(ALCHEMY_AP)) return;
    const need = { ...this.pot };
    this.pot = {};
    const recipe = GameState.findRecipe(need);
    if (recipe) {
      const res = s.craft(recipe, heat);
      if (res.heatOk) s.heatKnown[recipe.out] = true;
      this.message = `${res.learned ? '새 레시피 발견! ' : ''}${res.item.name} 완성! 품질 ${res.grade} (${res.effect})`;
    } else {
      const burnt = s.failExperiment(need);
      this.message = `펑! 아무것도 되지 않았다. ${ITEMS[burnt].name} 하나가 타 버렸다.`;
    }
    this.game.events.emit('state-changed');
    this.render();
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
