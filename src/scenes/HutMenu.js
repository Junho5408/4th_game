import Phaser from 'phaser';
import {
  STATS, DAY_LIMIT, SPIRITS, MONSTERS, SEASON_TRIALS, BOND_MAX,
} from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

// 오두막 안: 수련, 연금, 가방, 동료 정령, 저장, 잠자기
export class HutMenuScene extends Phaser.Scene {
  constructor() { super('HutMenu'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.items = [];
    this.render();
    this.events.off('resume');
    this.events.on('resume', () => this.render());
  }

  clear() {
    this.items.forEach((o) => o.destroy());
    this.items = [];
  }

  render(note = '') {
    this.clear();
    const s = this.state;
    const add = (o) => { this.items.push(o); return o; };
    add(dim(this));
    add(panel(this, 40, 40, 880, 560));
    add(this.add.text(70, 62, `오두막   ${s.day}일째 · ${s.season.name}`, textStyle(26, '#f3c75f')));

    // 오른쪽: 상태
    const statLines = Object.entries(STATS).map(([k, v]) => `${v.name} ${s.stats[k]}`);
    add(this.add.text(470, 70, `스탯 (합계 ${s.statTotal})`, textStyle(18, '#f3c75f')));
    add(this.add.text(470, 100, statLines.join('\n'), textStyle(17, '#f4ead5', { lineSpacing: 6 })));
    const guards = ['turtle', 'fox', 'oldtree', 'heartkeeper']
      .map((g) => `${s.guardians[g] ? '●' : '○'} ${MONSTERS[g].name.replace('수문장 ', '')}`).join('\n');
    add(this.add.text(650, 100, `등불 공격력 ${s.lampAtk}\n돈 ${s.coin}냥\n빛 ${s.light} · 그늘 ${s.shadow}\n의뢰 완료 ${s.questsDone}`,
      textStyle(17, '#f4ead5', { lineSpacing: 6 })));
    add(this.add.text(470, 290, '수문장', textStyle(18, '#f3c75f')));
    add(this.add.text(470, 318, guards, textStyle(16, '#f4ead5', { lineSpacing: 4 })));
    const nextTrial = Object.keys(SEASON_TRIALS).map(Number).find((d) => d >= s.day);
    if (nextTrial) {
      add(this.add.text(650, 290, '계절 시험', textStyle(18, '#f3c75f')));
      add(this.add.text(650, 318, `${nextTrial}일째 밤\n스탯 합계 ${SEASON_TRIALS[nextTrial].need} 이상`,
        textStyle(16, '#f4ead5', { lineSpacing: 4 })));
    }
    // 동료 정령
    const ids = Object.keys(SPIRITS).filter((id) => s.recruited[id]);
    let spiritText = '아직 동료 정령이 없어요.\n숲에서 빛나는 정령을 찾아보세요.';
    if (ids.length) {
      spiritText = ids.map((id) => `${s.partner === id ? '★' : '  '} ${SPIRITS[id].name} 호감 ${s.bonds[id] || 0}/${BOND_MAX}`).join('\n');
      if (s.errand) spiritText += '\n(오늘은 심부름 중)';
    }
    add(this.add.text(470, 440, '동료 정령', textStyle(18, '#f3c75f')));
    add(this.add.text(470, 468, spiritText, textStyle(16, '#f4ead5', { lineSpacing: 4 })));

    let y = 110;
    const btn = (label, fn, opts) => { add(button(this, 70, y, label, fn, { width: 360, size: 17, height: 36, ...opts })); y += 44; };
    btn('수련하기', () => this.open('Training'), { disabled: s.ap < 2 });
    btn('연금하기', () => this.open('Alchemy'), { disabled: s.ap < 1 });
    btn('가방 (먹기, 마법서 읽기)', () => this.open('Bag'));
    if (ids.length > 1) {
      btn('함께할 정령 바꾸기', () => {
        const i = ids.indexOf(s.partner);
        s.partner = ids[(i + 1) % ids.length];
        s.errand = false;
        this.render(`${SPIRITS[s.partner].name}와(과) 함께 다닙니다.`);
      });
    }
    if (ids.length) {
      btn(s.errand ? '심부름 취소하기' : '정령 심부름 보내기 (저녁에 재료)', () => {
        s.errand = !s.errand;
        this.render(s.errand ? `${SPIRITS[s.partner].name}이(가) 재료를 구하러 떠났다. 오늘 전투에는 함께하지 않아요.` : '심부름을 취소했다.');
      });
    }
    btn('저장하기', () => { s.save(); this.render('저장했어요.'); });
    const last = s.day >= DAY_LIMIT;
    btn(last ? '잠자기 (마지막 밤: 등불 심사)' : '잠자기 (등불 일지 쓰고 하루 마치기)', () => this.sleep());
    btn('밖으로 나가기', () => this.close());
    if (note) add(this.add.text(70, y + 6, note, textStyle(16, '#9fe3a0', { wordWrap: { width: 370 } })));
    this.game.events.emit('state-changed');
  }

  open(key) {
    this.scene.pause();
    this.scene.launch(key);
  }

  sleep() {
    const s = this.state;
    if (s.day >= DAY_LIMIT) {
      this.scene.stop('World');
      this.scene.stop('Hud');
      this.scene.stop();
      this.scene.start('Ending');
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
