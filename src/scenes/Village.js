import Phaser from 'phaser';
import { ITEMS, QUESTS, SHOP, BOARD_DAYS } from '../data.js';
import {
  mount, h, icon, itemArt, keyNav, btn, sceneArt, hotspot,
} from '../dom.js';
import { itemTile, markPicked } from '../tiles.js';
import { music, sfx } from '../sound.js';
import { currentGoal, trialWarning } from '../goals.js';
import { tellStory } from './Story.js';

const FACES = { 하나: 'face_hana', 촌장: 'face_elder' };

// 숲 아래 마을. 광장에서 게시판이나 장터를 고른다. 오가는 데 행동력은 들지 않는다.
export class VillageScene extends Phaser.Scene {
  constructor() { super('Village'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.place = 'square';
    this.trade = 'sell';
    this.pick = null;
    this.root = mount(this, 'village-root');
    this.nav = keyNav(this, this.root, {
      back: () => (this.place === 'square' ? this.leave() : this.go('square')),
      onArrow: (el) => { if (el.dataset.id) this.choose(el.dataset.id); },
    });
    music('village');
    this.state.refreshBoard();
    this.game.events.emit('state-changed');
    this.render();
    tellStory(this, 'village');
  }

  go(place) {
    this.nav.lastKey = place === 'square' ? this.place : null;
    this.place = place;
    this.pick = null;
    this.render();
  }

  render(msg = '') {
    const s = this.state;
    const purse = h('span', { class: 'chipc' }, h('img', { src: 'assets/hd/coin.webp', alt: '' }), `${s.coin}냥`);
    const done = h('span', { class: 'chipc' }, icon('scroll', 'tiny'), `끝낸 의뢰 ${s.questsDone}`);
    if (this.place === 'square') this.root.replaceChildren(...this.square(purse, done));
    else {
      const board = this.place === 'board';
      const seg = (k, label, iconName) => h('button', {
        class: `seg nav ${this.trade === k ? 'on' : ''}`, type: 'button', 'data-key': `tab-${k}`,
        onclick: () => { this.trade = k; this.pick = null; this.render(); },
      }, icon(iconName), label);
      this.root.replaceChildren(
        sceneArt('village', { zoom: 2, at: board ? '0% 30%' : '100% 42%' }), h('div', { class: 'full deep' }),
        h('header', { class: 'page-head' },
          h('h2', {}, board ? '의뢰 게시판' : '장터'),
          board ? null : h('div', { class: 'segs' }, seg('sell', '팔기', 'coin'), seg('buy', '사기', 'bag')),
          h('div', { class: 'spacer' }), purse, done),
        board ? this.renderBoard() : this.renderShop(),
        h('footer', { class: 'page-foot' },
          h('div', { class: 'keys' }, h('span', {}, h('kbd', {}, 'Space'), board ? '납품하기' : this.trade === 'sell' ? '하나 팔기' : '하나 사기'), h('span', {}, h('kbd', {}, 'Esc'), '광장으로')),
          h('div', { class: 'msg' }, msg),
          btn('광장으로', () => this.go('square'), { iconName: 'back', key: 'back' })));
    }
    this.nav.refresh();
  }

  // 광장: 그림 속 게시판, 장터, 숲길을 고른다. 아래에는 마을 사람의 말
  square(purse, done) {
    const s = this.state;
    const ready = s.board.filter((q) => s.hasAll(QUESTS.find((x) => x.id === q).need)).length;
    const [who, line] = this.gossip(ready);
    return [
      sceneArt('village'), h('div', { class: 'full village-shade passthru' }),
      h('header', { class: 'page-head bare' }, h('h2', {}, '등불 마을'), h('div', { class: 'spacer' }), purse, done),
      hotspot({
        x: 82, y: 118, glow: [82, 250, 320, 260], iconName: 'scroll', title: '의뢰 게시판', key: 'board', hot: '1',
        cost: ready ? h('em', { class: 'badge' }, `${ready}`) : null,
        desc: ready ? `지금 납품할 수 있는 의뢰 ${ready}개` : s.board.length ? '필요한 물건을 확인해요' : `${s.boardDay + BOARD_DAYS}일째에 새 의뢰가 붙어요`, onClick: () => this.go('board'),
      }),
      hotspot({ x: 480, y: 356, glow: [480, 440, 260, 200], iconName: 'back', title: '숲으로 돌아가기', key: 'leave', hot: '3', desc: '오두막 앞뜰로 가요', onClick: () => this.leave() }),
      hotspot({ x: 884, y: 150, glow: [890, 300, 300, 320], iconName: 'coin', title: '장터', key: 'shop', hot: '2', desc: '물건을 사고팔아요', onClick: () => this.go('shop') }),
      h('div', { class: 'chat' }, h('div', { class: 'face' }, h('img', { src: `assets/ui/${FACES[who]}.webp`, alt: '' })), h('div', {}, h('b', {}, who), h('p', {}, line))),
    ];
  }

  // 마을 사람의 한마디: 지금 도움이 되는 말
  gossip(ready) {
    const s = this.state;
    if (ready) return ['하나', `언니, 게시판에 지금 바로 들어줄 수 있는 부탁이 ${ready}개나 있어!`];
    const warn = trialWarning(s);
    if (warn) return ['촌장', `곧 계절 시험이구나. ${warn}`];
    if (s.questsDone < 2) return ['촌장', '약이든 약초든, 작은 부탁부터 들어주면 마을도 너를 알아볼 게다.'];
    const g = currentGoal(s);
    return ['하나', `요즘은 '${g.title}'에 애쓰고 있지? ${g.hint}`];
  }

  // 게시판: 핀으로 꽂은 쪽지
  renderBoard() {
    const s = this.state;
    if (!s.board.length) return h('div', { class: 'tiles-empty' }, `의뢰를 다 끝냈어요. ${s.boardDay + BOARD_DAYS}일째에 새 의뢰가 붙어요.`);
    return h('div', { class: 'papers' }, s.board.map((qid) => {
      const q = QUESTS.find((x) => x.id === qid);
      const ok = s.hasAll(q.need);
      const [who, what] = q.text.split(': ');
      return h('div', { class: `paper ${ok ? 'ok' : ''}` },
        h('i', { class: 'pin' }),
        h('span', { class: 'who' }, who),
        h('h3', {}, what || q.text),
        h('div', { class: 'needs' }, Object.entries(q.need).map(([id, n]) => {
          const real = s.itemOf(id);
          const have = s.count(real);
          return h('div', { class: `need ${have >= n ? 'ok' : 'lack'}` }, itemArt(real), h('span', {}, ITEMS[real].name), h('b', {}, `${have}/${n}`));
        })),
        h('div', { class: 'pay' }, h('img', { src: 'assets/hd/coin.webp', alt: '' }), h('b', {}, `${q.coin}냥`), h('span', {}, '빛 +3')),
        btn(ok ? '납품하기' : '아직 모자라요', () => this.deliver(qid), { cls: ok ? 'gold' : '', disabled: !ok, key: `q-${qid}` }));
    }));
  }

  deliver(qid) {
    const s = this.state;
    const r = s.completeQuest(qid);
    if (!r) return;
    let m = `"고마워요, 마녀님!" ${r.q.coin}냥을 받았다.`;
    if (r.recipe) m += ` 답례로 레시피를 배웠다: ${ITEMS[r.recipe].name}.`;
    s.checkAlignSpells().forEach((sp) => { m += ` 새 마법을 깨달았다: ${sp.name}.`; });
    if (r.cap) m += ' 수련 한계 +1!';
    this.game.events.emit('state-changed');
    sfx(r.recipe ? 'learn' : 'coin');
    this.render(m);
    if (s.questsDone >= 8) tellStory(this, 'trust8');
    else if (s.questsDone >= 4) tellStory(this, 'trust4');
  }

  // 장터: 왼쪽은 물건, 오른쪽은 고른 물건과 값
  renderShop() {
    const s = this.state;
    const sell = this.trade === 'sell';
    const ids = sell ? Object.keys(s.inv).filter((id) => ITEMS[id].price > 0) : SHOP.map(([id]) => id);
    if (!ids.length) return h('div', { class: 'tiles-empty' }, '팔 물건이 없어요.');
    if (!ids.includes(this.pick)) this.pick = ids[0];
    if (!this.nav.lastKey || !this.nav.lastKey.startsWith('t')) this.nav.lastKey = `t-${this.pick}`;
    const tiles = ids.map((id) => itemTile({
      id, key: `t-${id}`, name: ITEMS[id].name, count: sell ? s.count(id) : null, picked: this.pick === id,
      note: `${this.priceOf(id)}냥`, faded: !sell && !!this.whyNot(id),
      onClick: () => { if (this.pick !== id) this.choose(id); else if (sell) this.sell(1); else if (!this.whyNot(id)) this.buy(1); },
    }));
    return h('div', { class: 'split' }, h('div', { class: 'tiles c6 priced' }, tiles), h('div', { class: 'detail' }, this.shopDetail()));
  }

  priceOf(id) { return this.trade === 'sell' ? ITEMS[id].price : SHOP.find(([k]) => k === id)[1]; }

  // 살 수 없는 까닭 (살 수 있으면 빈 글자)
  whyNot(id, n = 1) {
    const s = this.state;
    const it = ITEMS[id];
    if (it.kind === 'rbook' && (s.count(id) > 0 || it.recipes.every((r) => s.knows(r)))) return '이미 있어요.';
    return s.coin < this.priceOf(id) * n ? '돈이 모자라요.' : '';
  }

  choose(id) {
    this.pick = id;
    markPicked(this.root, `t-${id}`);
    this.root.querySelector('.detail').replaceChildren(...this.shopDetail());
  }

  shopDetail() {
    const s = this.state;
    const id = this.pick;
    const it = ITEMS[id];
    const price = this.priceOf(id);
    const have = s.count(id);
    const asked = QUESTS.some((q) => s.board.includes(q.id) && q.need[id]);
    const buttons = this.trade === 'sell'
      ? [btn('하나 팔기', () => this.sell(1), { cls: 'gold', key: 'one' }), btn(`모두 팔기 (${price * have}냥)`, () => this.sell(have), { key: 'all', disabled: have < 2 })]
      : [btn('하나 사기', () => this.buy(1), { cls: 'gold', key: 'one', disabled: !!this.whyNot(id) }),
        it.kind === 'rbook' ? null : btn(`다섯 개 사기 (${price * 5}냥)`, () => this.buy(5), { key: 'five', disabled: !!this.whyNot(id, 5) })];
    return [
      h('div', { class: 'show' }, itemArt(id)),
      h('h3', {}, it.name),
      h('p', { class: 'muted' }, it.desc || '가마솥에 넣거나 의뢰에 써요.'),
      h('p', { class: 'muted' }, `가진 수 ${have}개`),
      asked ? h('p', { class: 'note' }, '지금 붙은 의뢰에 필요한 물건이에요.') : null,
      h('div', { class: 'spacer' }),
      h('div', { class: 'pay' }, h('img', { src: 'assets/hd/coin.webp', alt: '' }), h('b', {}, `${price}냥`), this.trade === 'buy' && this.whyNot(id) ? h('span', { class: 'note' }, this.whyNot(id)) : null),
      ...buttons,
    ].filter(Boolean);
  }

  sell(n) {
    const s = this.state;
    const it = ITEMS[this.pick];
    if (!s.removeItem(this.pick, n)) return;
    s.coin += it.price * n;
    this.traded(`${it.name} ${n}개를 ${it.price * n}냥에 팔았다.`);
  }

  buy(n) {
    const s = this.state;
    const id = this.pick;
    if (this.whyNot(id, n)) return;
    s.coin -= this.priceOf(id) * n;
    s.addItem(id, n);
    this.traded(`${ITEMS[id].name}을(를) ${n > 1 ? `${n}개 ` : ''}샀다.${ITEMS[id].kind === 'rbook' ? ' 가방에서 읽을 수 있어요.' : ''}`);
  }

  traded(msg) {
    sfx('coin');
    this.game.events.emit('state-changed');
    this.render(msg);
  }

  leave() {
    this.scene.stop();
    this.scene.resume('World');
  }
}
