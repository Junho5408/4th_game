import Phaser from 'phaser';
import { ITEMS, QUESTS, SHOP, VILLAGE_AP } from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

const PAGE = 12;

// 숲 아래 마을: 의뢰 게시판, 물건 팔기, 사기. 들어올 때 행동력을 쓴다.
export class VillageScene extends Phaser.Scene {
  constructor() { super('Village'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.objs = [];
    this.tab = 'board';
    this.page = 0;
    const s = this.state;
    if (!s.spendAp(VILLAGE_AP)) {
      this.game.events.emit('toast', '행동력이 부족해서 마을까지 다녀올 수 없어요.');
      this.leave();
      return;
    }
    s.refreshBoard();
    this.game.events.emit('state-changed');
    this.render('마을 사람들이 반갑게 맞아 준다.');
  }

  render(msg = '') {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const s = this.state;
    const add = (o) => { this.objs.push(o); return o; };
    add(dim(this, 0.8));
    add(panel(this, 60, 40, 840, 560));
    add(this.add.text(90, 60, `등불 마을   돈 ${s.coin}냥   의뢰 완료 ${s.questsDone}`, textStyle(24, '#f3c75f')));
    [['board', '의뢰 게시판'], ['sell', '팔기'], ['buy', '사기']].forEach(([k, label], i) => {
      add(button(this, 90 + i * 180, 100, `${this.tab === k ? '▶ ' : ''}${label}`, () => { this.tab = k; this.page = 0; this.render(); },
        { width: 170, size: 17, height: 34 }));
    });
    if (this.tab === 'board') this.renderBoard(add);
    if (this.tab === 'sell') this.renderSell(add);
    if (this.tab === 'buy') this.renderBuy(add);
    if (msg) add(this.add.text(90, 512, msg, textStyle(16, '#9fe3a0', { wordWrap: { width: 590 } })));
    add(button(this, 700, 548, '숲으로 돌아가기', () => this.leave(), { width: 180, size: 17, height: 34 }));
  }

  needText(need) {
    const s = this.state;
    return Object.entries(need).map(([id, n]) => `${ITEMS[s.itemOf(id)].name} ${s.count(s.itemOf(id))}/${n}`).join(', ');
  }

  renderBoard(add) {
    const s = this.state;
    let y = 160;
    if (!s.board.length) add(this.add.text(90, y, '오늘 의뢰는 다 끝냈어요. 내일 새 의뢰가 붙어요.', textStyle(17)));
    s.board.forEach((qid) => {
      const q = QUESTS.find((x) => x.id === qid);
      const ok = s.hasAll(q.need);
      add(this.add.text(90, y, q.text, textStyle(17, '#f4ead5')));
      add(this.add.text(110, y + 28, `필요: ${this.needText(q.need)}   보상: ${q.coin}냥, 빛 +3`, textStyle(14, ok ? '#d8ccb4' : '#9a8f80')));
      add(button(this, 700, y + 4, '납품하기', () => {
        const r = s.completeQuest(qid);
        let m = `"고마워요, 마녀님!" ${r.q.coin}냥을 받았다.`;
        if (r.recipe) m += ` 답례로 레시피를 배웠다: ${ITEMS[r.recipe].name}`;
        s.checkAlignSpells().forEach((sp) => { m += ` 새 마법을 깨달았다: ${sp.name}`; });
        this.game.events.emit('state-changed');
        this.render(m);
      }, { width: 170, size: 17, height: 34, disabled: !ok }));
      y += 100;
    });
  }

  renderSell(add) {
    const s = this.state;
    const ids = Object.keys(s.inv).filter((id) => ITEMS[id].price > 0);
    const pages = Math.max(1, Math.ceil(ids.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    ids.slice(this.page * PAGE, this.page * PAGE + PAGE).forEach((id, i) => {
      const it = ITEMS[id];
      const x = 90 + (i % 2) * 400;
      const y = 154 + Math.floor(i / 2) * 50;
      add(button(this, x, y, `${it.name} x${s.count(id)} → ${it.price}냥`, () => {
        s.removeItem(id);
        s.coin += it.price;
        this.game.events.emit('state-changed');
        this.render(`${it.name}을(를) ${it.price}냥에 팔았다.`);
      }, { width: 380, size: 17, height: 34 }));
    });
    if (!ids.length) add(this.add.text(90, 160, '팔 물건이 없어요.', textStyle(17)));
    if (pages > 1) {
      add(button(this, 620, 100, '◀', () => { this.page = (this.page + pages - 1) % pages; this.render(); }, { width: 50, size: 17, height: 34 }));
      add(button(this, 680, 100, '▶', () => { this.page = (this.page + 1) % pages; this.render(); }, { width: 50, size: 17, height: 34 }));
    }
  }

  renderBuy(add) {
    const s = this.state;
    SHOP.forEach(([id, cost], i) => {
      const it = ITEMS[id];
      const x = 90 + (i % 2) * 400;
      const y = 154 + Math.floor(i / 2) * 60;
      const owned = it.kind === 'rbook' && (s.count(id) > 0 || it.recipes.every((r) => s.knows(r)));
      add(button(this, x, y, `${it.name} - ${cost}냥${owned ? ' (이미 있음)' : ''}`, () => {
        s.coin -= cost;
        s.addItem(id);
        this.game.events.emit('state-changed');
        this.render(`${it.name}을(를) 샀다.${it.kind === 'rbook' ? ' 오두막 가방에서 읽을 수 있어요.' : ''}`);
      }, { width: 380, size: 17, height: 34, disabled: s.coin < cost || owned }));
      if (it.desc) add(this.add.text(x + 8, y + 36, it.desc, textStyle(12, '#a89a82')));
    });
  }

  leave() {
    this.scene.stop();
    this.scene.resume('World');
  }
}
