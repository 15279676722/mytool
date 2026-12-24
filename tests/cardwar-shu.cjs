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
  10810101: { id: 10810101, type: 1, camp: 1, quality: 8, cost: 4, atk: 4, hp: 4, layStrategy: 5, danger: 1, baseValue: 460 },
  10610101: { id: 10610101, type: 1, camp: 1, quality: 6, cost: 5, atk: 1, hp: 1, layStrategy: 10, danger: 1, baseValue: 550 },
  40710401: { id: 40710401, type: 1, camp: 4, quality: 7, cost: 7, atk: 5, hp: 7, layStrategy: 1, danger: 6, baseValue: 780 },
  40710301: { id: 40710301, type: 1, camp: 4, quality: 7, cost: 10, atk: 9, hp: 8, layStrategy: 10, danger: 4, baseValue: 1080 },
  20710101: { id: 20710101, type: 1, camp: 2, quality: 7, cost: 5, atk: 6, hp: 2, layStrategy: 4, danger: 6, baseValue: 580 }
};

const store = new Map([['yd_arena_pvp_v2',JSON.stringify({cwWeiV2:false})]]);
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

// 6. 刘备最先下且藏后排 col=2
const bm5 = {
  selfCost: 7, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(20, 10710901), mkCard(21, 10810101)],
  selfSetCardDataMap: {},
  otherSetCardDataMap: {},
  getSpellPower: () => 0
};
const r5 = planSelfCardWarRecords(bm5, { checkCardNeedOrderRole: () => false });
assert.equal(r5[0].uid, 21);
assert.equal(r5[0].col, 2);

// 7. 提振士气优先贴给有护甲友军（白嫖霸体）
const bm6 = {
  selfCost: 2, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(22, 10320201)],
  selfSetCardDataMap: {
    0: { 0: [mkCard(30, 10710901, { armor: 0, atk: 5, hp: 4, row: 0, col: 0 })] },
    1: { 0: [mkCard(31, 10330201, { armor: 1, atk: 1, hp: 2, row: 1, col: 0 })] }
  },
  otherSetCardDataMap: {},
  getSpellPower: () => 0,
  checkCardTargetUseType: () => 1
};
const r6 = planSelfCardWarRecords(bm6, { checkCardNeedOrderRole: () => true });
assert.equal(r6.length, 1);
assert.equal(r6[0].row, 1);

// 8. 吕布专吃敌方高血高费首位大怪所在行 (row=2)
const bm7 = {
  selfCost: 7, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(23, 40710401)],
  selfSetCardDataMap: {},
  otherSetCardDataMap: {
    0: { 0: [mkCard(40, 10330201, { cost: 2, hp: 2, danger: 1, row: 0, col: 0 })] },
    2: { 0: [mkCard(41, 20710101, { cost: 8, hp: 10, armor: 2, danger: 6, row: 2, col: 0 })] }
  },
  getSpellPower: () => 0
};
const r7 = planSelfCardWarRecords(bm7, { checkCardNeedOrderRole: () => false });
assert.equal(r7[0].row, 2);

// 9. 楚留香严防炸死己方主力：选敌方重排 row=2 而非我方有大怪的 row=0
const bm8 = {
  selfCost: 10, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(24, 40710301)],
  selfSetCardDataMap: { 0: { 0: [mkCard(50, 10710501, { cost: 6, danger: 6, row: 0, col: 0 })] } },
  otherSetCardDataMap: {
    0: { 0: [mkCard(51, 20710101, { cost: 5, danger: 4, row: 0, col: 0 })] },
    2: { 0: [mkCard(52, 20710101, { cost: 7, danger: 6, row: 2, col: 0 })] }
  },
  getSpellPower: () => 0
};
const r8 = planSelfCardWarRecords(bm8, { checkCardNeedOrderRole: () => false });
assert.equal(r8[0].row, 2);

// 10. 庞统空场不下；法正对面仅1个2费小兵不下
const bm9 = {
  selfCost: 5, selfPlayerHp: 20, otherPlayerHp: 20,
  selfHandCardDataList: [mkCard(25, 10710801), mkCard(26, 10610101)],
  selfSetCardDataMap: {},
  otherSetCardDataMap: { 0: { 0: [mkCard(60, 10330201, { cost: 2, danger: 1, row: 0, col: 0 })] } },
  getSpellPower: () => 0
};
assert.equal(planSelfCardWarRecords(bm9, { checkCardNeedOrderRole: () => false }).length, 0);

// 11. 自动搭配最优「蜀国+群雄百搭」24张卡组并保存 13602
const { buildAutoShuDeck, ensureAutoShuDeckApplied } = win.YDArenaPvP._testCardWar;
const fullTbl = Object.assign({}, cardCfg, {
  10320101: { id: 10320101, type: 2, camp: 1, quality: 3, cost: 3, level: 1, warlordId: 103201 },
  10420201: { id: 10420201, type: 2, camp: 1, quality: 4, cost: 3, level: 5, warlordId: 104202 },
  10420301: { id: 10420301, type: 2, camp: 1, quality: 4, cost: 4, level: 1, warlordId: 104203 },
  10430201: { id: 10430201, type: 3, camp: 1, quality: 4, cost: 2, level: 6, warlordId: 104302 },
  10430401: { id: 10430401, type: 3, camp: 1, quality: 4, cost: 4, level: 6, warlordId: 104304 },
  10430601: { id: 10430601, type: 3, camp: 1, quality: 4, cost: 4, level: 6, warlordId: 104306 },
  10610401: { id: 10610401, type: 1, camp: 1, quality: 6, cost: 3, level: 5, warlordId: 106104 },
  10610601: { id: 10610601, type: 1, camp: 1, quality: 6, cost: 3, level: 6, warlordId: 106106 },
  10610701: { id: 10610701, type: 1, camp: 1, quality: 6, cost: 3, level: 5, warlordId: 106107 },
  10710201: { id: 10710201, type: 1, camp: 1, quality: 7, cost: 7, level: 6, warlordId: 107102 },
  10710301: { id: 10710301, type: 1, camp: 1, quality: 7, cost: 5, level: 6, warlordId: 107103 },
  10710401: { id: 10710401, type: 1, camp: 1, quality: 7, cost: 3, level: 6, warlordId: 107104 },
  10710601: { id: 10710601, type: 1, camp: 1, quality: 7, cost: 8, level: 5, warlordId: 107106 },
  10710701: { id: 10710701, type: 1, camp: 1, quality: 7, cost: 8, level: 6, warlordId: 107107 },
  40430201: { id: 40430201, type: 3, camp: 4, quality: 4, cost: 2, level: 6, warlordId: 404302 },
  40640401: { id: 40640401, type: 1, camp: 4, quality: 6, cost: 9, level: 4, warlordId: 406404 },
  40740201: { id: 40740201, type: 1, camp: 4, quality: 7, cost: 7, level: 6, warlordId: 407402 },
  40710501: { id: 40710501, type: 1, camp: 4, quality: 7, cost: 6, level: 6, warlordId: 407105 }
});
const warlordList = Object.keys(fullTbl).filter((k) => Number(k) !== 20710101).map((k, idx) => ({ uid: idx + 1, id: Math.floor(Number(k) / 100), star: 12, skinId: 0 }));
let savedDeck = null;
const mockG = {
  WarlordModel: { getWarlordList: () => warlordList },
  Config: { CardWarBattleCardConfig: fullTbl, CardWarSettingConfig: { typeTakeCount: { 1: 1, 2: 2, 3: 2 } }, KnightsLangConfig: {} }
};
const mockModel = {
  getLocalIndex: () => 0,
  getLineupCount: () => 24,
  getMinMainCardCount: () => 12,
  compCardwarHeroId: (wid) => wid * 100 + 1,
  getCardIdLineup: () => [],
  sendChangeLineup: (idx, ids) => { savedDeck = { idx, ids }; }
};
const built = buildAutoShuDeck(mockG, mockModel, 11, 1);
assert.ok(built);
assert.equal(built.cardIds.length, 24);
assert.equal(built.neuCnt, 4);
assert.equal(built.shuCnt, 20);
assert.ok(built.cardIds.includes(10810101)); // 刘备
assert.ok(built.cardIds.includes(40710401)); // 吕布
assert.ok(built.cardIds.includes(40740201)); // 荆轲
assert.ok(built.cardIds.includes(40640401)); // 狄青
assert.ok(built.cardIds.includes(40710501)); // 貂蝉
assert.ok(!built.cardIds.includes(40430201)); // 白名单外群雄不上
assert.ok(!built.cardIds.includes(10320101)); // Lv.1 法术不上
assert.ok(!built.cardIds.includes(10420301)); // Lv.1 法术不上
assert.ok(built.cardIds.includes(10420201));  // Lv.5 法术允许上
const applied = ensureAutoShuDeckApplied(mockG, mockModel, 11, true);
assert.equal(applied, true);
assert.equal(savedDeck.idx, 11);
assert.equal(savedDeck.ids.length, 24);

console.log('PASS cardwar-shu P0+P1+synergy+autodeck');

const weiIds = [307106,308101,307104,306104,304304,306103,307101,307102,307109,407105,407102,307108,307107,
  303201,304201,303202,304202,304204,304203,303203,407104,406104,304301];
const weiCards = {};
const weiOwned = weiIds.map((id,i)=>({id,uid:i+1}));
const weiModel = {...mockModel, compCardwarHeroId:id=>(id===407102?407402:id)*100+3};
for (const id of weiIds) weiCards[weiModel.compCardwarHeroId(id)] = {
  camp:Math.floor(id/100000),cost:3,type:Math.floor(id/100)%10,level:3,warlordId:id
};
const weiG = {WarlordModel:{getWarlordList:()=>weiOwned},Config:{CardWarBattleCardConfig:weiCards}};
const wei = buildAutoShuDeck(weiG,weiModel,31,3);
assert.equal(wei.mainCnt,22);
assert.equal(wei.neuCnt,2);
assert.equal(wei.cardIds.length,24);
for (const [i,id] of weiIds.entries()) {
  assert.equal(wei.cardIds.filter(x=>x===weiModel.compCardwarHeroId(id)).length,i>=19?0:i>=13&&i<18?2:1);
}
assert.equal(ensureAutoShuDeckApplied(weiG,weiModel,31,true,3),true);
assert.equal(savedDeck.idx,31);
assert.equal(ensureAutoShuDeckApplied(weiG,{...weiModel,getCardIdLineup:()=>wei.cardIds.slice().reverse()},31,true,3),false);
weiOwned.splice(4,1);
savedDeck=null;
assert.equal(ensureAutoShuDeckApplied(weiG,weiModel,31,true,3),false);
assert.equal(savedDeck,null);
console.log('PASS Wei 24 spell deck, skin, missing cards and unchanged deck');

store.set('yd_arena_pvp_v2',JSON.stringify({cwWeiV2:true}));
delete win.YDArenaPvP;
vm.runInNewContext(code,win);
const v2=win.YDArenaPvP._testCardWar;
weiOwned.push({id:307105,uid:99});
weiCards[30710503]={camp:3,cost:6,type:1,level:3,warlordId:307105};
const deck2=v2.buildAutoShuDeck(weiG,weiModel,31,3);
assert.ok(deck2.cardIds.includes(30710503)&&!deck2.cardIds.includes(30430403));
let seq=50;
const unit=(base,cost,extra={})=>{
  const id=base*100+6;
  cardCfg[id]={type:1,cost,hp:15,atk:4,level:6,...extra};
  return mkCard(++seq,id,{row:0,col:0,...extra});
};
const spell=(base,cost)=>unit(base,cost,{type:2,hp:0,atk:0});
const silence=spell(303201,1), kill=spell(304202,4), split=spell(303202,2);
function run(cards, enemies=[], predicted=[],budget=10){
  const map={};
  for (const x of enemies) (map[x.row]??={})[x.col]=[x];
  const bm={...bm1,_selfCamp:3,selfCost:budget,otherHandCardDataList:predicted,
    selfHandCardDataList:cards,otherSetCardDataMap:map};
  let calls=0;
  const result=v2.planSelfCardWarRecords(bm,{calcAiReadyRecordData(){calls++;return predicted.map(({uid,row,col})=>({uid,row,col,posIsSelf:false}));}});
  assert.equal(calls,1);
  if(result.length)assert.match(result._planSummary,/V2/);
  assert.ok(result.reduce((n,r)=>n+cards.find(c=>c.uid===r.uid).cost,0)<=budget);
  return result;
}
for (const key of ['protect','avoid']) {
  assert.equal(run([silence,kill,split],[unit(107105,6,{[key]:1})]).length,0);
}
const tough=unit(107103,5,{invincibleBody:1,hp:40});
assert.equal(run([kill],[tough]).length,0);
assert.deepEqual(Array.from(run([kill,silence],[tough]),r=>r.uid),[silence.uid,kill.uid]);
assert.equal(tough.invincibleBody,1);
const zhuge=unit(107107,8,{row:2,col:1,hp:8});
assert.equal(run([kill],[],[zhuge]).length,0);
assert.equal(run([silence],[],[zhuge])[0].row,2);
const grunt=unit(103301,1);
assert.equal(run([split],[grunt],[zhuge])[0].row,0);
assert.equal(run([split],[grunt,zhuge])[0].row,0);
const xu=unit(306103,4);
assert.equal(run([xu,silence],[grunt],[],5).find(r=>r.uid===xu.uid).row,0);
assert.equal(run([unit(307107,10)]).length,0);
assert.equal(run([unit(307108,9)],[grunt]).length,1);
assert.equal(run([unit(307107,10)],[grunt,zhuge]).length,1);
// 10费满手低费牌时，排在手牌末尾的司马懿不应被 400 组合上限截断，面对敌方多单位（非斩杀回合）应优先上场
const simaTail=unit(307107,10,{atk:10,hp:18});
const crowdedHand=[
  spell(303201,1),spell(303202,2),spell(304201,1),unit(307106,2),unit(306104,3),
  unit(307101,3),unit(307104,4),spell(304202,4),unit(307102,5),simaTail
];
const enemyBoard=[
  unit(107105,6,{row:0,col:0,atk:8,hp:20}),
  unit(107107,8,{row:1,col:0,atk:6,hp:18}),
  unit(108101,6,{row:2,col:0,atk:7,hp:22})
];
const simaMap={};
for(const x of enemyBoard)(simaMap[x.row]??={})[x.col]=[x];
const simaPlan=v2.planSelfCardWarRecords({...bm1,_selfCamp:3,selfCost:10,selfPlayerHp:50,otherPlayerHp:50,
  selfHandCardDataList:crowdedHand,otherHandCardDataList:[],otherSetCardDataMap:simaMap},
  {calcAiReadyRecordData:()=>[]});
assert.ok(simaPlan.some(r=>r.uid===simaTail.uid),'10费手牌末尾的司马懿应当上场');
assert.deepEqual(Array.from(v2.chooseCardWarMulliganIndices([silence,split,xu,unit(307108,9)],{_selfCamp:3})),[1,2,3]);
console.log('PASS Wei V2');

const axe=spell(304201,1), fa=unit(106101,5,{hp:5,row:2,col:2});
const home={0:{0:[unit(307106,2)],1:[unit(307102,5,{col:1})]},1:{0:[unit(306104,3,{row:1})]}};
const vsFa=(cards,map={})=>v2.planSelfCardWarRecords({...bm1,_selfCamp:3,selfHandCardDataList:cards,
  otherHandCardDataList:[fa],selfSetCardDataMap:home,otherSetCardDataMap:map},
  {calcAiReadyRecordData:()=>[{uid:fa.uid,row:2,col:2,posIsSelf:false}]});
assert.equal(vsFa([axe])[0].row,0);
const cover=vsFa([silence,spell(303201,1)]);
assert.equal(cover.length,2);
assert.ok(cover.every(x=>x.row===0));
assert.notEqual(cover[0].col,cover[1].col);
assert.notEqual(vsFa([axe],{0:{0:[unit(107105,6,{protect:1})]}})[0].row,0);
assert.equal(fa.row,2);
console.log('PASS Fa Zheng priorities, blocked row and split coverage');

for(const key of ['avoid','protect']){
  const shield=unit(107105,6,{[key]:1});
  const incoming=unit(106101,5,{row:1,col:1,hp:5});
  assert.equal(run([split],[shield],[incoming])[0].uid,split.uid);
  assert.equal(run([kill,spell(304203,7)],[shield],[incoming]).length,0);
  const old=bm1.selfSetCardDataMap;
  bm1.selfSetCardDataMap=home;
  assert.equal(run([silence],[shield])[0].uid,silence.uid);
  assert.equal(run([axe],[shield])[0].uid,axe.uid);
  assert.equal(run([silence],[])[0].uid,silence.uid);
  bm1.selfSetCardDataMap=old;
}
console.log('PASS protected board combos');

const dian=unit(307105,6,{atk:14,hp:12});
for(const key of ['avoid','protect']){
  for(const row of [0,1,2]){
    const threat=unit(307104,3,{row,firstAtk:1,atk:15,hp:8,[key]:1});
    assert.notEqual(run([dian],[threat])[0].row,row);
    assert.notEqual(run([dian],[],[threat])[0].row,row);
  }
}
const ambush=unit(307104,3,{firstAtk:1,atk:2,avoid:1,hp:8});
assert.notEqual(run([dian],[ambush])[0].row,0);
const lanes=[0,1,2].map(row=>unit(307104,3,{row,firstAtk:1,atk:[17,5,14][row],avoid:1}));
assert.equal(run([dian],lanes)[0].row,1);
console.log('PASS Dian Wei cross-row targeting and first strike avoidance');

const savedEnemyHp=bm1.otherPlayerHp;
bm1.otherPlayerHp=200;
const fullBudget=run(Array.from({length:10},()=>spell(304201,1)),[],[],10);
bm1.otherPlayerHp=savedEnemyHp;
assert.equal(fullBudget.length,10);
assert.equal(fullBudget._estimate.remaining,0);
const clearBoard=run([kill,split,axe],[unit(307106,2,{hp:20}),unit(106103,3,{row:1,hp:7})],[],7);
assert.equal(clearBoard._estimate.expectedOut,2);
assert.ok(clearBoard._estimate.spent<=7);
const noWaste=run([kill,spell(304203,7)],[],[],10);
assert.equal(noWaste.length,0);
console.log('PASS full budget and clearance');
