import Phaser from 'phaser';
import {
  STATS, DAY_LIMIT, SPIRITS, MONSTERS, SEASON_TRIALS, BOND_MAX, TRAIN_AP, ALCHEMY_AP,
} from '../data.js';
import {
  mount, h, icon, panelEl, actRow, apCost, keyNav,
} from '../dom.js';
import { tellStory } from './Story.js';

const GUARDS = ['turtle', 'fox', 'oldtree', 'heartkeeper'];
// 스탯 막대가 가득 차는 값 (대략 끝판 수준)
const STAT_FULL = 80;

// 오두막 안: 왼쪽은 할 일 목록, 오른쪽은 리오 상태
export class HutMenuScene extends Phaser.Scene {
  constructor() { super('HutMenu'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.root = mount(this, 'hut-root');
    this.nav = keyNav(this, this.root, { back: () => this.close() });
    this.render();
    // 화면을 다시 보이게 하는 mount 의 resume 리스너는 남겨 두고, 내 것만 붙였다 뗀다
    const onResume = () => this.render();
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));
  }

  render(note = '') {
    const s = this.state;
    const ids = Object.keys(SPIRITS).filter((id) => s.recruited[id]);
    const rows = [];
    const row = (o) => rows.push(actRow(o));
    row({ iconName: 'wand', title: '수련하기', desc: '스탯을 올려요', cost: apCost(TRAIN_AP), disabled: s.ap < TRAIN_AP, onClick: () => this.open('Training') });
    row({ iconName: 'pot', title: '연금하기', desc: '재료를 끓여 약과 도구를 만들어요', cost: apCost(ALCHEMY_AP), disabled: s.ap < ALCHEMY_AP, onClick: () => this.open('Alchemy') });
    row({ iconName: 'bag', title: '가방', desc: '먹기, 마시기, 마법서 읽기', onClick: () => this.open('Bag', { from: 'HutMenu' }) });
    if (ids.length > 1) {
      row({
        iconName: 'swap', title: '함께할 정령 바꾸기', desc: `지금은 ${SPIRITS[s.partner].name}`,
        onClick: () => {
          const i = ids.indexOf(s.partner);
          s.partner = ids[(i + 1) % ids.length];
          s.errand = false;
          this.render(`${SPIRITS[s.partner].name}와(과) 함께 다닙니다.`);
        },
      });
    }
    if (ids.length) {
      row({
        iconName: 'leaf',
        title: s.errand ? '심부름 취소하기' : '정령 심부름',
        desc: s.errand ? '오늘은 전투에 함께하지 않아요' : `${SPIRITS[s.partner].name}이(가) 저녁에 재료를 가져와요`,
        onClick: () => {
          s.errand = !s.errand;
          this.render(s.errand ? `${SPIRITS[s.partner].name}이(가) 재료를 구하러 떠났다. 오늘 전투에는 함께하지 않아요.` : '심부름을 취소했다.');
        },
      });
    }
    row({ iconName: 'mark', title: '저장하기', desc: '지금까지의 진행을 저장해요', onClick: () => { s.save(); this.render('저장했어요.'); } });
    const last = s.day >= DAY_LIMIT;
    row({
      iconName: 'moon', title: last ? '잠자기 (등불 심사)' : '잠자기', cls: 'primary',
      desc: last ? '마지막 밤, 등불 심사를 받아요' : '등불 일지를 쓰고 하루를 마쳐요',
      cost: h('span', { class: 'muted' }, last ? '마지막 밤' : `${s.day + 1}일째로`),
      onClick: () => this.sleep(),
    });

    const left = panelEl({ x: 40, y: 110, w: 430, hgt: 510, title: '오두막', iconName: 'door' },
      h('div', { class: 'list' }, rows),
      note ? h('div', { class: 'msg', style: { marginTop: '10px' } }, note) : null,
      h('div', { class: 'keys', style: { position: 'absolute', left: '22px', bottom: '14px' } },
        h('span', {}, h('kbd', {}, '↑↓'), '고르기'), h('span', {}, h('kbd', {}, 'Space'), '하기'), h('span', {}, h('kbd', {}, 'Esc'), '나가기')),
      h('button', { class: 'btn ghost small nav', 'data-key': 'exit', type: 'button', style: { position: 'absolute', right: '18px', bottom: '10px' }, onclick: () => this.close() },
        icon('back'), h('span', {}, '밖으로 나가기')));
    const right = panelEl({ x: 494, y: 110, w: 426, hgt: 510, title: '리오', iconName: 'spark' }, this.sheet(ids));
    this.root.replaceChildren(h('div', { class: 'veil' }), left, right);
    this.nav.refresh();
    this.game.events.emit('state-changed');
  }

  // 오른쪽 상태 시트: 초상화, 스탯 막대, 다음 목표, 수문장 표식, 동료 정령
  sheet(ids) {
    const s = this.state;
    const stats = Object.entries(STATS).map(([k, v]) => h('div', { class: 'stat', title: v.desc },
      h('div', { class: 'row' }, h('span', {}, v.name), h('b', {}, `${s.stats[k]}`)),
      h('div', { class: 'meter' }, h('i', { style: { width: `${Math.min(100, (100 * s.stats[k]) / STAT_FULL)}%` } }))));

    const nextTrial = Object.keys(SEASON_TRIALS).map(Number).find((d) => d >= s.day);
    let goal;
    if (nextTrial) {
      const need = SEASON_TRIALS[nextTrial].need;
      const done = s.statTotal >= need;
      goal = h('div', { class: `goal ${done ? 'done' : ''}` },
        h('div', { class: 't' }, h('span', {}, '다음 계절 시험'), h('em', {}, `${nextTrial}일째 밤`)),
        h('div', { class: 'gtrack' }, h('i', { style: { width: `${Math.min(100, (100 * s.statTotal) / need)}%` } })),
        h('div', { class: 'gnote' }, `스탯 합계 ${s.statTotal} / ${need}${done ? ' · 통과할 수 있어요!' : ''} · 수련 한계 ${s.trainCap}`));
    } else {
      goal = h('div', { class: 'goal' },
        h('div', { class: 't' }, h('span', {}, '등불 심사'), h('em', {}, `${DAY_LIMIT}일째 밤`)),
        h('div', { class: 'gnote' }, `스탯 합계 ${s.statTotal} · 빛 ${s.light} · 그늘 ${s.shadow}`));
    }

    const guards = h('div', { class: 'guards' }, GUARDS.map((g) => h('div', { class: `guard ${s.guardians[g] ? 'won' : ''}` },
      h('div', { class: 'seal' }, icon('seal')), MONSTERS[g].name.replace('수문장 ', ''))));

    const spirits = ids.length
      ? h('div', { class: 'spirits' }, ids.map((id) => {
        const sp = SPIRITS[id];
        const bond = s.bonds[id] || 0;
        return h('div', { class: 'spirit' },
          h('span', { class: 'dot', style: { color: `#${sp.color.toString(16).padStart(6, '0')}` } }),
          h('span', { style: { width: '86px' } }, `${sp.name}${s.partner === id ? ' ★' : ''}`),
          h('span', { class: 'bond' }, h('i', { style: { width: `${(100 * bond) / BOND_MAX}%` } })),
          h('span', { class: 'count' }, `${bond}/${BOND_MAX}`));
      }))
      : h('div', { class: 'muted', style: { fontSize: '13.5px' } }, '아직 동료 정령이 없어요. 숲에서 빛나는 정령을 찾아보세요.');

    return [
      h('div', { class: 'sheet-head' },
        h('div', { class: 'portrait' }, h('img', { src: 'assets/ui/rio_portrait.webp', alt: '' })),
        h('div', {},
          h('div', { class: 'name' }, '리오'),
          h('div', { class: 'title-line' }, `견습 마녀 · ${s.day}일째 · ${s.season.name}`),
          h('div', { class: 'chips' },
            h('span', { class: 'chipc' }, icon('coin', 'tiny'), `${s.coin}냥`),
            h('span', { class: 'chipc' }, icon('lantern', 'tiny'), `등불 ${s.lampAtk}`),
            h('span', { class: 'chipc' }, `빛 ${s.light} · 그늘 ${s.shadow}`),
            h('span', { class: 'chipc' }, `의뢰 ${s.questsDone}`)))),
      h('div', { class: 'rule' }),
      h('div', { class: 'stats' }, stats),
      h('div', { class: 'rule' }),
      goal,
      h('div', { style: { marginTop: '12px' } }, guards),
      h('div', { class: 'rule' }),
      spirits,
    ];
  }

  open(key, data) {
    this.scene.pause();
    this.scene.launch(key, data);
  }

  sleep() {
    const s = this.state;
    if (s.day >= DAY_LIMIT) {
      tellStory(this, 'eve', () => {
        this.scene.stop('World');
        this.scene.stop('Hud');
        this.scene.stop();
        this.scene.start('Ending');
      });
      return;
    }
    this.scene.pause();
    this.scene.launch('Journal');
  }

  close() {
    this.scene.stop();
    this.scene.resume('World');
  }
}
