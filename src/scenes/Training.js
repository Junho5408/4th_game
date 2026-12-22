import Phaser from 'phaser';
import { TRAININGS, STATS, TRAIN_AP, TRAIN_MULT, SPIRITS } from '../data.js';
import {
  mount, h, icon, keyNav, btn, apCost, sceneArt,
} from '../dom.js';
import { sfx } from '../sound.js';

// 수련 고르기: 그림 카드 여섯 장. 누르면 바로 TRAIN_MULT 배로 오르고, 행동력이 남아 있으면 이어서 고를 수 있다.
// (미니게임은 잠시 빼 두었다. src/scenes/Minigame.js)
export class TrainingScene extends Phaser.Scene {
  constructor() { super('Training'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.root = mount(this, 'train-root');
    this.nav = keyNav(this, this.root, { back: () => this.back() });
    this.render();
  }

  // won: 방금 한 수련 { id, text, up }
  render(won = null) {
    const s = this.state;
    const cap = s.trainCap;
    const notes = [];
    if (s.ap < TRAIN_AP) notes.push('행동력을 다 썼어요. 침대에서 자면 다시 차요.');
    else if (s.hp < s.maxHp * 0.3) notes.push('지쳐 있어서 수련 효율이 절반이에요.');
    if (s.buffs.train) notes.push('산딸기 파이 덕분에 오늘 수련 효과 +50%!');
    if (TRAININGS.some((t) => s.stats[t.stat] >= cap)) notes.push('한계에 닿은 스탯은 수문장을 이기거나 의뢰를 끝내면 더 올라요.');
    const cards = TRAININGS.map((t, i) => {
      const full = s.stats[t.stat] >= cap;
      const off = s.ap < TRAIN_AP || full;
      const part = full ? 100 : Math.round(100 * (s.practice[t.stat] || 0));
      const me = won && won.id === t.id;
      return h('div', {
        class: `tcard nav ${off ? 'disabled' : ''} ${me ? 'won' : ''}`, 'data-key': t.id, 'data-hot': `${i + 1}`, onclick: off ? null : () => this.pick(t),
      },
      h('div', { class: 'pic', style: { backgroundImage: `url(assets/train/${t.id}.webp)` } },
        h('kbd', {}, `${i + 1}`),
        me ? h('div', { class: `gain ${won.up ? 'up' : ''}` }, won.text) : null),
      h('div', { class: 'row' }, h('b', {}, t.name), h('span', { class: 'to' }, full ? '한계' : `+${s.trainAmount(t.stat, TRAIN_MULT).toFixed(1)}`)),
      h('div', { class: 'row sub' }, h('span', {}, STATS[t.stat].desc), h('span', {}, STATS[t.stat].name, h('b', {}, ` ${s.stats[t.stat]}`))),
      h('div', { class: 'practice' }, h('i', { style: { width: `${part}%` } })));
    });
    this.root.replaceChildren(
      sceneArt('hut', { zoom: 2.3, at: '0% 42%' }), h('div', { class: 'full deep' }),
      h('header', { class: 'page-head' },
        h('h2', {}, '수련'),
        h('span', { class: 'chipc' }, apCost(s.ap), ' 행동력 남음'),
        h('span', { class: 'chipc' }, `한 번에 행동력 ${TRAIN_AP}, HP ${s.trainCost()}`),
        h('span', { class: 'chipc' }, icon('i-heart', 'tiny'), `${s.hp}/${s.maxHp}`),
        h('span', { class: 'chipc' }, `수련 한계 ${cap}`)),
      h('div', { class: 'tcards' }, cards),
      h('footer', { class: 'page-foot' },
        h('div', { class: 'keys' }, h('span', {}, h('kbd', {}, '1~6'), '바로 고르기'), h('span', {}, h('kbd', {}, 'Esc'), '돌아가기')),
        h('div', { class: 'note' }, notes[0] || ''),
        btn('돌아가기', () => this.back(), { iconName: 'back', key: 'back' })));
    this.nav.refresh();
  }

  pick(t) {
    const s = this.state;
    if (s.stats[t.stat] >= s.trainCap || !s.spendAp(TRAIN_AP)) return;
    const { gain, part } = s.train(t.stat, TRAIN_MULT);
    sfx(gain ? 'up' : 'pick');
    if (t.light) {
      s.addAlign(t.light, 0);
      // 정령에게 공물을 바치면 동료 정령도 기뻐한다
      if (s.partner) {
        const b = Math.round(3 * TRAIN_MULT);
        s.addBond(s.partner, b);
        this.game.events.emit('toast', `${SPIRITS[s.partner].name} 호감도 +${b}`);
      }
    }
    s.checkAlignSpells().forEach((sp) => this.game.events.emit('toast', `새 마법을 깨달았다: ${sp.name}`));
    this.game.events.emit('state-changed');
    this.render({ id: t.id, up: gain > 0, text: gain ? `${STATS[t.stat].name} +${gain}` : `${Math.round(part * 100)}% 쌓임` });
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
