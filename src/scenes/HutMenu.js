import Phaser from 'phaser';
import {
  STATS, DAY_LIMIT, SPIRITS, MONSTERS, SEASON_TRIALS, BOND_MAX, TRAIN_AP, ALCHEMY_AP, ALIGN_SPELL_AT,
} from '../data.js';
import {
  mount, h, icon, panelEl, apCost, keyNav, hotspot, btn,
} from '../dom.js';
import { loadLive2D, createRio } from '../live2d.js';
import { SIDE } from '../view.js';
import { sfx } from '../sound.js';
import { tellStory } from './Story.js';

const GUARDS = ['turtle', 'fox', 'oldtree', 'heartkeeper'];
// 스탯 막대가 가득 차는 값 (대략 끝판 수준)
const STAT_FULL = 80;
// 방 그림 속 리오가 서는 자리
const RIO = { x: 612, y: 484, h: 268 };

// 오두막 안: 방 그림 속 물건(책상, 가마솥, 탁자, 침대, 문)을 골라 할 일을 정한다. 아래 띠는 리오의 상태.
export class HutMenuScene extends Phaser.Scene {
  constructor() { super('HutMenu'); }

  get state() { return this.registry.get('state'); }

  preload() {
    loadLive2D(this, null);
    if (!this.textures.exists('scene_hut')) this.load.image('scene_hut', 'assets/scenes/hut.webp');
  }

  create() {
    // 방이 화면을 다 덮으므로 뒤의 필드는 그리지 않는다
    this.scene.setVisible(false, 'World');
    this.events.once('shutdown', () => this.scene.setVisible(true, 'World'));
    if (this.textures.exists('scene_hut')) this.add.image(-SIDE, 0, 'scene_hut').setOrigin(0, 0).setScale(0.5);
    this.add.ellipse(RIO.x, RIO.y - 2, 130, 24, 0x0b0907, 0.45);
    createRio(this, RIO.x, RIO.y, RIO.h);
    // 가마솥과 등불이 천천히 숨 쉬듯 빛난다
    if (this.textures.exists('fx_light')) {
      [[247, 372, 0x9a5cff, 2.1], [482, 345, 0xffb84d, 1.9], [24, 345, 0xffb84d, 1.1]].forEach(([x, y, color, size], i) => {
        const g = this.add.image(x, y, 'fx_light').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(size).setAlpha(0.25);
        this.tweens.add({ targets: g, alpha: 0.5, scale: size * 1.08, duration: 1500 + i * 370, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      });
    }

    this.root = mount(this, 'hut-root');
    this.nav = keyNav(this, this.root, { back: () => (this.asking ? this.closeAsk() : this.close()) });
    this.nav.lastKey = 'train';
    this.render();
    // 화면을 다시 보이게 하는 mount 의 resume 리스너는 남겨 두고, 내 것만 붙였다 뗀다
    const onResume = () => this.render();
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));
  }

  render() {
    const s = this.state;
    const last = s.day >= DAY_LIMIT;
    const spots = [
      hotspot({
        x: 34, y: 246, glow: [30, 330, 190, 330], iconName: 'wand', title: '수련하기', key: 'train', hot: '1', cost: apCost(TRAIN_AP),
        desc: s.ap < TRAIN_AP ? '행동력이 모자라요' : '스탯을 올려요', disabled: s.ap < TRAIN_AP, onClick: () => this.open('Training'),
      }),
      hotspot({
        x: 247, y: 246, glow: [247, 330, 210, 270], iconName: 'pot', title: '연금하기', key: 'alchemy', hot: '2', cost: apCost(ALCHEMY_AP),
        desc: s.ap < ALCHEMY_AP ? '행동력이 모자라요' : '약과 도구를 끓여요', disabled: s.ap < ALCHEMY_AP, onClick: () => this.open('Alchemy'),
      }),
      hotspot({
        x: 468, y: 280, glow: [480, 372, 150, 200], iconName: 'bag', title: '가방', key: 'bag', hot: '3',
        desc: '먹기, 마시기, 마법서 읽기', onClick: () => this.open('Bag', { from: 'HutMenu' }),
      }),
      hotspot({
        x: 766, y: 254, glow: [752, 380, 230, 250], iconName: 'moon', title: last ? '등불 심사 받기' : '잠자기', key: 'sleep', hot: '4', cls: 'night',
        desc: last ? '마지막 밤이에요' : `일지를 쓰고 ${s.day + 1}일째로`, onClick: () => this.sleep(),
      }),
      hotspot({
        x: 962, y: 160, glow: [968, 330, 160, 330], iconName: 'door', title: '나가기', key: 'exit', hot: '5', desc: '숲으로 나가요', onClick: () => this.close(),
      }),
    ];
    this.root.replaceChildren(h('div', { class: 'full hut-shade passthru' }), ...spots, this.ledge());
    this.nav.refresh();
    this.game.events.emit('state-changed');
  }

  // 아래 띠: 초상화, 스탯, 다음 시험과 수문장, 동료 정령
  ledge() {
    const s = this.state;
    const ids = Object.keys(SPIRITS).filter((id) => s.recruited[id]);
    const stats = Object.entries(STATS).map(([k, v]) => h('div', { class: 'stat', 'data-tip': v.desc },
      h('div', { class: 'row' }, h('span', {}, v.name), h('b', {}, `${s.stats[k]}`)),
      h('div', { class: 'meter' }, h('i', { style: { width: `${Math.min(100, (100 * s.stats[k]) / STAT_FULL)}%` } }))));

    const nextTrial = Object.keys(SEASON_TRIALS).map(Number).find((d) => d >= s.day);
    let goal;
    if (nextTrial) {
      const { need } = SEASON_TRIALS[nextTrial];
      const done = s.statTotal >= need;
      goal = h('div', { class: `goal ${done ? 'done' : ''}`, 'data-tip': `수련만으로는 스탯이 ${s.trainCap}까지만 올라요. 수문장을 이기거나 의뢰를 끝내면 한계가 올라요.` },
        h('div', { class: 't' }, h('span', {}, `${nextTrial}일째 계절 시험`), h('em', {}, `스탯 합 ${s.statTotal}/${need}`)),
        h('div', { class: 'gtrack' }, h('i', { style: { width: `${Math.min(100, (100 * s.statTotal) / need)}%` } })));
    } else {
      goal = h('div', { class: 'goal' },
        h('div', { class: 't' }, h('span', {}, `${DAY_LIMIT}일째 밤 등불 심사`), h('em', {}, `스탯 합 ${s.statTotal}`)));
    }
    const guards = h('div', { class: 'guards' }, GUARDS.map((g) => h('div', {
      class: `guard ${s.guardians[g] ? 'won' : ''}`, 'data-tip': s.guardians[g] ? '이긴 수문장이에요.' : '아직 이기지 못한 수문장이에요. 이기면 더 깊은 길이 열리고 수련 한계가 올라요.',
    },
    h('div', { class: 'seal' }, h('img', { src: `assets/ui/token_${g}.webp`, alt: '' })),
    MONSTERS[g].name.replace('수문장 ', ''))));

    const spirits = ids.length
      ? ids.map((id) => h('button', {
          class: `spirit nav ${s.partner === id ? 'on' : ''}`, type: 'button', 'data-key': `sp-${id}`, title: '함께 다닐 정령으로 고르기',
          onclick: () => {
            if (s.partner !== id) { s.partner = id; s.errand = false; }
            this.toast(`${SPIRITS[id].name}와(과) 함께 다녀요.`);
            this.render();
          },
        },
        h('i', { class: 'dot', style: { color: `#${SPIRITS[id].color.toString(16).padStart(6, '0')}` } }), h('b', {}, SPIRITS[id].name),
        h('span', { class: 'bond' }, h('i', { style: { width: `${(100 * (s.bonds[id] || 0)) / BOND_MAX}%` } })),
        h('span', { class: 'count' }, `${s.bonds[id] || 0}`)))
      : h('p', { class: 'muted none' }, '아직 동료 정령이 없어요. 앞뜰에서 노랗게 빛나는 정령을 찾아보세요.');

    return h('div', { class: 'ledge' },
      h('div', { class: 'who' },
        h('div', { class: 'portrait' }, h('img', { src: 'assets/ui/rio_portrait.webp', alt: '' })),
        h('div', {},
          h('div', { class: 'name' }, '리오'),
          h('div', { class: 'facts' },
            h('span', { 'data-tip': '마을에서 물건을 사고팔 때 쓰는 돈이에요.' }, h('img', { src: 'assets/hd/coin.webp', alt: '' }), `${s.coin}냥`),
            h('span', { 'data-tip': '등불의 힘이에요. 높을수록 등불 치기와 마법이 세져요. 등불 부품을 만들거나 계절 시험을 통과하면 올라요.' }, icon('lantern'), `등불 ${s.lampAtk}`),
            h('span', { 'data-tip': `리오의 성향이에요. 일지, 의뢰, 공물, 여우의 제안에 따라 쌓여요. 한쪽이 ${ALIGN_SPELL_AT}이 되면 새 마법을 깨닫고, 엔딩에도 영향을 줘요.` }, icon('sun'), `빛 ${s.light}, 그늘 ${s.shadow}`),
            h('span', { 'data-tip': '지금까지 끝낸 마을 의뢰 수예요. 의뢰를 끝내면 수련 한계도 조금씩 올라요.' }, icon('scroll'), `의뢰 ${s.questsDone}`)))),
      h('div', { class: 'stats' }, stats),
      h('div', { class: 'aims' }, goal, guards),
      h('div', { class: 'spirits' }, spirits),
      h('div', { class: 'ledge-side' },
        ids.length ? btn(s.errand ? '심부름 취소' : '심부름 보내기', () => {
          s.errand = !s.errand;
          this.toast(s.errand ? `${SPIRITS[s.partner].name}이(가) 재료를 구하러 떠났어요. 오늘 전투에는 함께하지 않아요.` : '심부름을 취소했어요.');
          this.render();
        }, { cls: 'small ghost', iconName: 'leaf', key: 'errand' }) : null,
        s.readyForTrial ? btn('심사 앞당기기', () => this.askEarly(), { cls: 'small gold', iconName: 'lantern', key: 'early' }) : null,
        btn('저장', () => { s.save(); sfx('pick'); this.toast('저장했어요.'); }, { cls: 'small', iconName: 'mark', key: 'save' })));
  }

  toast(t) { this.game.events.emit('toast', t); }

  // 할 일을 다 끝냈으면 남은 날을 기다리지 않고 심사를 받을 수 있다
  askEarly() {
    const s = this.state;
    this.asking = h('div', { class: 'full ask' }, panelEl({ x: 338, y: 190, w: 460, title: '심사를 앞당길까요?', iconName: 'lantern' },
      h('p', {}, `이끼등불의 이름을 물려받을 준비가 끝났어요. 지금 심사를 받으면 남은 ${DAY_LIMIT - s.day}일은 건너뛰고 엔딩을 봐요.`),
      h('div', { class: 'btn-row', style: { marginTop: '20px' } },
        btn('더 지낼래요', () => this.closeAsk(), { cls: 'gold', iconName: 'back', key: 'back' }),
        h('div', { class: 'spacer' }),
        btn('지금 심사 받기', () => this.finale(), { iconName: 'lantern', key: 'go' }))));
    this.root.replaceChildren(this.asking);
    this.nav.refresh(false);
  }

  closeAsk() {
    this.asking = null;
    this.render();
  }

  open(key, data) {
    this.scene.pause();
    this.scene.launch(key, data);
  }

  finale() {
    tellStory(this, 'eve', () => {
      this.scene.stop('World');
      this.scene.stop('Hud');
      this.scene.stop();
      this.scene.start('Ending');
    });
  }

  sleep() {
    if (this.state.day >= DAY_LIMIT) { this.finale(); return; }
    this.scene.pause();
    this.scene.launch('Journal');
  }

  close() {
    this.scene.stop();
    this.scene.resume('World');
  }
}
