const fs = require('fs');
const vm = require('vm');
const assert = require('node:assert/strict');

const code = fs.readFileSync('arena_pvp.js', 'utf8');
const cardCfg = {
  10330201: { id: 10330201, type: 3, camp: 1, quality: 3, cost: 2, atk: 1, hp: 2, armor: 1, layStrategy: 5, danger: 1, baseValue: 220 },
  10320201: { id: 10320201, type: 2, camp: 1, quality: 3, cost: 2, atk: 0, hp: 0, layStrategy: 8, danger: 0, baseValue: 230 },
  10420101: { id: 10420101, type: 2, camp: 1, quality: 4, cost: 4, atk: 0, hp: 0, layStrategy: 7, danger: 0, baseValue: 430 },
  10710101: { id: 10710101, type: 1, camp: 1, quality: 7, cost: 5, atk: 4, hp: 4, armor: 2, layStrategy: 10, danger: 5, baseValue: 580 },
  10710501: { id: 10710501, type: 1, camp: 1, quality: 7, cost: 6, atk: 7, hp: 6, combo: 2, protect: 1, overDamage: 1, layStrategy: 3, danger: 4, baseValue: 680 },
  10710801: { id: 10710801, type: 1, camp: 1, quality: 7, cost: 4, atk: 4, hp: 2, layStrategy: 1, danger: 2, baseValue: 480 },
  10710901: { id: 10710901, type: 1, camp: 1, quality: 7, cost: 3, atk: 3, hp: 2, combo: 1, firstAtk: 1, layStrategy: 4, danger: 4, baseValue: 380 },
  20710101: { id: 20710101, type: 1, camp: 2, quality: 7, cost: 5, atk: 6, hp: 2, layStrategy: 4, danger: 6, baseValue: 580 }
};

const store = new Map();
const noopEl = () => {
  const el = { style: {}, dataset: {}, innerHTML: '', textContent: '', appendChild() {}, remove() {}, querySelectorAll() { return []; }, addEventListener() {} };
  el.querySelector = () => noopEl();
  return el;
};
const win = {
  GameGlobalYDXZ: { Config: { CardWarBattleCardConfig: cardCfg, KnightsLangConfig: {} } },
  CardWarBattleManager: { Ground_Block_Row_Count: 3, Ground_Block_Col_Count: 3 },
  localStorage: { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  document: { getElementById: () => null, createElement: noopEl, body: { appendChild() {} }, head: { appendChild() {} } },
  addEventListener() {}, removeEventListener() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  console: { log() {}, warn() {}, error() {} }
};
win.window = win;
vm.runInNewContext(code, win, { filename: 'arena_pvp.js' });

const { chooseCardWarMulliganIndices, planSelfCardWarRecords } = win.YDArenaPvP._testCardWar;
const mkCard = (uid, id, extra = {}) => {
  const m = cardCfg[id];
  return Object.assign({
    uid, id, cost: m.cost, atk: m.atk, hp: m.hp, armor: m.armor || 0, combo: m.combo || 0,
    overDamage: m.overDamage || 0, protect: m.protect || 0, avoid: 0, slow: 0, atkCnt: 1,
    checkIsMagic: () => m.type === 2,
    getUseScore: () => m.baseValue,
    getDanger: () => m.danger
  }, extra);
};

// 1. 起手换牌：留2费、3费武将、1张4费核心武将；换掉4费法术、5费+
const mull = chooseCardWarMulliganIndices([
  mkCard(1, 10330201), // 2费留
  mkCard(2, 10710801), // 4费强武将，有2费时留1张
  mkCard(3, 10420101), // 4费AOE法术，换
  mkCard(4, 10710501)  // 6费，换
]);
assert.deepEqual(Array.from(mull), [2, 3]);

// 2. lay10 行首打击：精准对准敌方第2行（row=2）的高危目标
const bm1 = {
  selfCost: 5, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(10, 10710101)],
  selfSetCardDataMap: {},
  otherSetCardDataMap: { 2: { 0: [mkCard(99, 20710101, { row: 2, col: 0 })] } },
  getSpellPower: () => 0,
  checkCardTargetUseType: () => 2,
  getBuffEffectParam: () => []
};
const r1 = planSelfCardWarRecords(bm1, { checkCardNeedOrderRole: () => false });
assert.equal(r1.length, 1);
assert.equal(r1[0].row, 2);
assert.equal(r1[0].posIsSelf, true);

// 3. lay3 连击位：优先选 getComboCntByPos(r,c,true) 最高的格子 (1,1)
const bm2 = {
  selfCost: 6, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(11, 10710501)],
  selfSetCardDataMap: {},
  otherSetCardDataMap: {},
  getComboCntByPos: (r, c, isSelf) => (isSelf && r === 1 && c === 1 ? 3 : 0),
  getSpellPower: () => 0
};
const r2 = planSelfCardWarRecords(bm2, { checkCardNeedOrderRole: () => false });
assert.equal(r2.length, 1);
assert.equal(r2[0].row, 1);
assert.equal(r2[0].col, 1);

// 4. lay7 AOE 法术：敌方全场空时不空放；敌方 row=1 有可斩杀高危怪时精准打 row=1
const bm3Empty = {
  selfCost: 4, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(12, 10420101)],
  selfSetCardDataMap: {},
  otherSetCardDataMap: {},
  getSpellPower: () => 0,
  checkCardTargetUseType: () => 2,
  getBuffEffectParam: () => [2]
};
assert.equal(planSelfCardWarRecords(bm3Empty, { checkCardNeedOrderRole: () => false }).length, 0);

const bm3Kill = {
  ...bm3Empty,
  otherSetCardDataMap: { 1: { 0: [mkCard(98, 20710101, { hp: 2, row: 1, col: 0 })] } }
};
const r3 = planSelfCardWarRecords(bm3Kill, { checkCardNeedOrderRole: () => false });
assert.equal(r3.length, 1);
assert.equal(r3[0].row, 1);
assert.equal(r3[0].posIsSelf, false);

// 5. lay8 单体 Buff：空场时不空放；有新上阵武将时给新上阵武将加 Buff
const bm4 = {
  selfCost: 5, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(13, 10320201), mkCard(14, 10710901)],
  selfSetCardDataMap: {},
  otherSetCardDataMap: {},
  getSpellPower: () => 0,
  checkCardTargetUseType: () => 1
};
const r4 = planSelfCardWarRecords(bm4, { checkCardNeedOrderRole: () => true });
assert.equal(r4.length, 2);
assert.equal(r4[0].uid, 14);
assert.equal(r4[1].uid, 13);
assert.equal(r4[1].row, r4[0].row);
assert.equal(r4[1].col, r4[0].col);

console.log('PASS cardwar-shu P0+P1');
