import Phaser from 'phaser';
import { ITEMS, QUESTS, SHOP, BOARD_DAYS } from '../data.js';
import {
  mount, h, icon, panelEl, actRow, itemArt, keyNav, btn,
} from '../dom.js';
import { music, sfx } from '../sound.js';
import { tellStory } from './Story.js';

const PAGE = 12;

// 숲 아래 마을: 의뢰 게시판, 물건 팔기, 사기. 오가는 데 행동력은 들지 않는다.
export class VillageScene extends Phaser.Scene {
  constructor() { super('Village'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.tab = 'board';
    this.page = 0;
    const s = this.state;
    this.root = mount(this, 'village-root');
    this.nav = keyNav(this, this.root, { back: () => this.leave(), columns: 1 });
    music('village');
    s.refreshBoard();
    this.game.events.emit('state-changed');
    this.render('마을 사람들이 반갑게 맞아 준다.');
    tellStory(this, 'village');
  }

  render(msg = '', bad = false) {
    const s = this.state;
    const seg = (k, label, iconName) => h('button', {
      class: `seg nav ${this.tab === k ? 'on' : ''}`, type: 'button', 'data-key': `tab-${k}`,
      onclick: () => { this.tab = k; this.page = 0; this.render(); },
    }, icon(iconName), label);
    let body;
    if (this.tab === 'board') body = this.renderBoard();
    else if (this.tab === 'sell') body = this.renderSell();
    else body = this.renderBuy();
    const p = panelEl({ x: 60, y: 44, w: 840, hgt: 560, title: '등불 마을', iconName: 'village' },
      h('div', { class: 'btn-row', style: { marginTop: '-4px', marginBottom: '14px' } },
        h('div', { class: 'segs' },
          seg('board', '의뢰 게시판', 'scroll'), seg('sell', '팔기', 'coin'), seg('buy', '사기', 'bag')),
        h('div', { class: 'spacer' }),
        h('span', { class: 'chipc' }, icon('coin', 'tiny'), `${s.coin}냥`),
        h('span', { class: 'chipc' }, `의뢰 완료 ${s.questsDone}`)),
      body,
      h('div', { class: 'btn-row', style: { position: 'absolute', left: '24px', right: '24px', bottom: '18px' } },
        h('div', { class: `msg ${bad ? 'bad' : ''}`, style: { flex: 1 } }, msg || ''),
        h('div', { class: 'spacer' }),
        btn('숲으로 돌아가기', () => this.leave(), { iconName: 'back', key: 'leave' })));
    this.root.replaceChildren(h('div', { class: 'veil dark' }), p);
    this.nav.refresh();
  }

  needChips(need) {
    const s = this.state;
    return Object.entries(need).map(([id, n]) => {
      const real = s.itemOf(id);
      const have = s.count(real);
      return h('span', { class: `chipc ${have >= n ? 'ok' : 'lack'}` }, itemArt(real), `${ITEMS[real].name} ${have}/${n}`);
    });
  }

  renderBoard() {
    const s = this.state;
    if (!s.board.length) return h('div', { class: 'muted', style: { padding: '40px 0', textAlign: 'center' } }, '의뢰를 다 끝냈어요. ' + `${s.boardDay + BOARD_DAYS}일째에 새 의뢰가 붙어요.`);
    return h('div', { class: 'list' }, s.board.map((qid) => {
      const q = QUESTS.find((x) => x.id === qid);
      const ok = s.hasAll(q.need);
      const [who, what] = q.text.split(': ');
      return h('div', { class: 'quest' },
        h('div', { class: 'qicon' }, icon('scroll')),
        h('div', { class: 'qbody' },
          h('div', { class: 'qwho' }, who),
          h('b', {}, what || q.text),
          h('div', { class: 'chips' }, this.needChips(q.need)),
        ),
        h('div', { class: 'qside' },
          h('div', { class: 'reward' }, icon('coin', 'tiny'), `${q.coin}냥 · 빛 +3`),
          btn('납품하기', () => {
            const r = s.completeQuest(qid);
            let m = `"고마워요, 마녀님!" ${r.q.coin}냥을 받았다.`;
            if (r.recipe) m += ` 답례로 레시피를 배웠다: ${ITEMS[r.recipe].name}`;
            s.checkAlignSpells().forEach((sp) => { m += ` 새 마법을 깨달았다: ${sp.name}`; });
            this.game.events.emit('state-changed');
            sfx(r.recipe ? 'learn' : 'coin');
            if (r.cap) m += ' 수련 한계 +1!';
            this.render(m);
            if (s.questsDone >= 8) tellStory(this, 'trust8');
            else if (s.questsDone >= 4) tellStory(this, 'trust4');
          }, { cls: ok ? 'gold small' : 'small', disabled: !ok, key: `q-${qid}` })));
    }));
  }

  renderSell() {
    const s = this.state;
    const ids = Object.keys(s.inv).filter((id) => ITEMS[id].price > 0);
    if (!ids.length) return h('div', { class: 'muted', style: { padding: '40px 0', textAlign: 'center' } }, '팔 물건이 없어요.');
    const pages = Math.max(1, Math.ceil(ids.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    const rows = ids.slice(this.page * PAGE, this.page * PAGE + PAGE).map((id) => {
      const it = ITEMS[id];
      return actRow({
        art: itemArt(id), title: `${it.name} ×${s.count(id)}`, desc: it.desc || '', key: `s-${id}`, cls: 'compact',
        cost: h('span', { class: 'chipc' }, icon('coin', 'tiny'), `${it.price}냥에 팔기`),
        onClick: () => {
          s.removeItem(id);
          s.coin += it.price;
          sfx('coin');
          this.game.events.emit('state-changed');
          this.render(`${it.name}을(를) ${it.price}냥에 팔았다.`);
        },
      });
    });
    return [
      h('div', { class: 'grid', style: { gridTemplateColumns: '1fr 1fr', gap: '7px 18px' } }, rows),
      pages > 1 ? h('div', { class: 'pager', style: { marginTop: '10px' } },
        btn('', () => { this.page = (this.page + pages - 1) % pages; this.render(); }, { cls: 'small icon-only ghost', iconName: 'prev', key: 'prev' }),
        `${this.page + 1} / ${pages}`,
        btn('', () => { this.page = (this.page + 1) % pages; this.render(); }, { cls: 'small icon-only ghost', iconName: 'next', key: 'next' })) : null,
    ];
  }

  renderBuy() {
    const s = this.state;
    const rows = SHOP.map(([id, cost]) => {
      const it = ITEMS[id];
      const owned = it.kind === 'rbook' && (s.count(id) > 0 || it.recipes.every((r) => s.knows(r)));
      return actRow({
        art: itemArt(id), title: it.name, desc: owned ? '이미 있어요' : (it.desc || ''), key: `b-${id}`, cls: 'compact',
        disabled: s.coin < cost || owned,
        cost: h('span', { class: `chipc ${s.coin < cost ? 'lack' : ''}` }, icon('coin', 'tiny'), `${cost}냥`),
        onClick: () => {
          s.coin -= cost;
          sfx('coin');
          s.addItem(id);
          this.game.events.emit('state-changed');
          this.render(`${it.name}을(를) 샀다.${it.kind === 'rbook' ? ' 오두막 가방에서 읽을 수 있어요.' : ''}`);
        },
      });
    });
    return h('div', { class: 'grid', style: { gridTemplateColumns: '1fr 1fr', gap: '7px 18px' } }, rows);
  }

  leave() {
    this.scene.stop();
    this.scene.resume('World');
  }
}
