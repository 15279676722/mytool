'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'starter.js'), 'utf8');
function extract(name) {
  const start = new RegExp('^  (?:async )?function ' + name + '\\(', 'm').exec(source);
  assert(start, name);
  const tail = source.slice(start.index);
  const end = /\n  (?:async )?function |\n  var DAILY_TASK_CATALOG/.exec(tail.slice(1));
  return end ? tail.slice(0, end.index + 1) : tail;
}
function harness() {
  const logs = [], stops = {}, purchases = [];
  const ctx = {
    console, setTimeout, clearTimeout, Date, Set, Promise,
    window: { GameServer: { serverTimeMilli: 1000000 } },
    alive: true,
    grangeAutomationState:{running:false},
    dailyTaskStillAlive: () => ctx.alive,
    sleep: async () => {},
    resolveGameBinding: () => null,
    addLog: text => logs.push(text),
    updateDailyRowBadge: () => {},
    setDailyStopReason: (id, text) => { stops[id] = text; },
    responseMessage: r => r.desc || 'rejected',
    soulCardAutomationState: { running: false },
    soulCardGrowthState: { running: false },
    soulCardSummonState: { running: false },
    soulCardInlayState: { running: false },
    goodsContainsMatcher: (g, gid, match) => (g.Config.KnightsPackageConfig[gid]?.item || []).some(id => match(id, '')),
    buyMallShopByIds: async (g, token, shops, label, open, filter) => {
      for (const sid of shops) for (const gid of g.Config.KnightsShopConfig[sid]?.goods || []) {
        if (filter(sid, gid)) purchases.push(gid);
      }
    }
  };
  vm.createContext(ctx);
  ['gameRpc', 'rpcSucceeded', 'artifactDailyNative', 'soulCardAutomationInventory',
    'planSoulCardAutomation', 'soulCardMiraclePack', 'runSoulCardAutomation',
    'runAutoJoinFirstGuild', 'grangeHarvestKey', 'grangeAutomationNow', 'planGrangeAutomation', 'runGrangeAutomation']
    .forEach(name => vm.runInContext(extract(name), ctx));
  return { ctx, logs, stops, purchases };
}
function soulFixture() {
  const counts = { 99000021: 5, 99000041: 4, 10300000: 1000000 };
  const defs = {
    1701: { quality: 7, group: 1, maxStar: 5, promoteCard: 1801 },
    2701: { quality: 7, group: 2, maxStar: 5, promoteCard: 2801 },
    1801: { quality: 8, group: 1, maxStar: 10 },
    2801: { quality: 8, group: 2, maxStar: 10 },
    1001: { quality: 3, group: 9, maxStar: 5 }
  };
  const card = (uid, id, extra = {}) => ({ uid, id, lv: 0, starLv: 0, ...extra });
  const info = { pages: { 0: { equips: { 1: 1 } } }, realSoulCards: [
    card(1, 1701, { lv: 20, starLv: 5 }), card(2, 1701), card(3, 2701), card(4, 2701), card(5, 2701),
    card(6, 1001), card(7, 1001, { lock: true }), card(8, 1001, { lv: 3 })
  ] };
  const ob = { getItemCountById: id => counts[id] || 0, isSystemOpen: () => true };
  const requests = [];
  const m = {
    getBaseInfo: () => info, getNowPageEquipsUID: () => [1], isCardMaxLv: (id, lv) => lv >= 20,
    getStrengthenMaterial: () => null, checkSoulCardNumber: n => info.realSoulCards.length + n < 300,
    onSoulCardBagDelete: ({ uid }) => { info.realSoulCards = info.realSoulCards.filter(c => String(c.uid) !== String(uid)); },
    Rpc(tag, payload, ok) {
      requests.push({ tag, payload });
      if (tag === 11105) {
        counts[99000021] -= payload.times;
        for (let i = 0; i < payload.times; i++) info.realSoulCards.push(card(100 + requests.length * 10 + i, 1001));
        ok({ result: 0 });
      } else if (tag === 11106) ok({ result: 0, uids: payload.smeltList });
      else if (tag === 11110) {
        counts[99000041] -= 4;
        [...payload.costs, ...payload.other].forEach(uid => m.onSoulCardBagDelete({ uid }));
        ok({ result: 0, card: { ...info.realSoulCards.find(c => c.uid === payload.uid), id: 1801, starLv: 0 } });
      } else throw Error('Unexpected soul RPC ' + tag);
    },
    sendSoulCardPromote(uid, costs, other) {
      this.Rpc(11110, { uid, costs, other }, r => { info.realSoulCards[info.realSoulCards.findIndex(c => c.uid === uid)] = r.card; });
    }
  };
  const Config = {
    SoulCardConfig: defs, SoulCardBaseConfig: { cardCountLimit: 300, promoteItemCost: [{ id: 99000041, count: 4 }], promoteCardCost: [1, 2] },
    SoulCardEnhanceLimitConfig: { 7: { 0: { levelLimit: 10 }, 5: { levelLimit: 20 } } },
    SoulCardGachaConfig: { 1: { id: 1, cost: { id: 99000021, count: 1 }, diamondCost: { id: 10300000, count: 100 } } },
    KnightsShopConfig: { 44: { goods: [400028, 400030] } },
    KnightsPackageConfig: { 400028: { item: [99000041] }, 400030: { item: [99000042] } }
  };
  return { g: { Config, SoulCardModel: m, OpenBoxModel: ob }, m, info, counts, requests };
}
async function testSoul() {
  const { ctx, stops, purchases } = harness(), f = soulFixture();
  const plan = ctx.planSoulCardAutomation(f.g, f.m);
  assert.equal(plan.kind, '觉醒');
  assert.deepEqual(Array.from(plan.materials), [2, 4, 5]); // reserve the other group's main card
  assert(!plan.materials.includes(3));
  f.info.realSoulCards[0].starLv = 0;
  assert.equal(ctx.planSoulCardAutomation(f.g, f.m).kind, '突破');
  f.info.realSoulCards[0].starLv = 5;
  await ctx.runSoulCardAutomation(f.g, 'daily:1');
  assert.equal(f.counts[99000021], 0);
  assert.equal(f.counts[10300000], 1000000);
  assert.equal(f.info.realSoulCards.find(c => c.uid === 1).id, 1801);
  assert(f.info.realSoulCards.some(c => c.uid === 7)); // locked low-quality card
  assert(!f.info.realSoulCards.some(c => c.uid === 8)); // unused lower-quality cards also decompose
  assert(!f.info.realSoulCards.some(c => c.uid === 6));
  assert.deepEqual(purchases, [400028]);
  assert(stops.soulcard_auto_growth.includes('觉醒超凡1'));
  assert.equal(ctx.soulCardAutomationState.running, false);
  assert.equal(f.requests.filter(r => r.tag === 11110).length, 1);
  assert.equal(ctx.planSoulCardAutomation(f.g, f.m), null); // transcendent never grows
  const f2 = soulFixture(), h2 = harness();
  f2.info.realSoulCards[0].id = 1801;
  f2.info.realSoulCards[0].starLv = 0;
  assert.notEqual(h2.ctx.planSoulCardAutomation(f2.g, f2.m)?.card.id, 1801);
  f2.m.Rpc = (tag, payload, ok) => ok({ result: 0 }); // missing decomposition confirmation
  await assert.rejects(h2.ctx.runSoulCardAutomation(f2.g, 'daily:1'), /分解/);
  assert.equal(h2.ctx.soulCardAutomationState.running, false);
  const h3 = harness(), f3 = soulFixture();
  f3.info.realSoulCards[0].lv = 19;
  f3.counts[99000001] = 3;
  f3.m.getStrengthenMaterial = (id, lv) => id === 1701 && lv < 20 && f3.counts[99000001] > 0 ? { 99000001: 1 } : null;
  f3.g.Config.SoulCardEnhanceLimitConfig[7][5].levelLimit = 20;
  let attempts = 0;
  const rpc = f3.m.Rpc;
  f3.m.Rpc = function(tag, payload, ok) {
    if (tag !== 11101) return rpc.call(this, tag, payload, ok);
    f3.counts[99000001]--;
    ok({ result: ++attempts === 1 ? 1 : 0 });
  };
  f3.m.onSoulCardLevelUpGrade = function(uid, costMap) {
    this.Rpc(11101, { uid, costMap }, r => {
      if (r.result === 0) this.getBaseInfo().realSoulCards.find(c => c.uid === uid).lv++;
    });
  };
  await h3.ctx.runSoulCardAutomation(f3.g, 'daily:1');
  assert.equal(attempts, 2);
  assert(h3.stops.soulcard_auto_growth.includes('升级失败1'));
  assert.equal(f3.info.realSoulCards.find(c => c.uid === 1).id, 1801);
}

async function testDelayedReplyAndGraph() {
  const h = harness(); let timeout, callback, applied = 0;
  h.ctx.setTimeout = fn => { timeout = fn; return 1; };
  h.ctx.clearTimeout = () => {};
  const model = { Rpc(tag, payload, ok) { callback = ok; }, upgrade() { this.Rpc(13401, {}, () => applied++); } };
  const pending = h.ctx.artifactDailyNative(model, 'upgrade', [], 13401);
  const rejection = assert.rejects(pending, /群雄请求等待45秒/);
  timeout(); await rejection;
  callback({ result: 0 }); callback({ result: 0 });
  assert.equal(applied, 1, 'late reply updates native state exactly once');
  const scroll = { scrollTop: 123, scrollLeft: 4 };
  const host = { innerHTML: '', querySelector: () => scroll };
  const panel = { scrollTop: 99, querySelector: () => host };
  h.ctx.dailyBatchState = {
    panel, executionRecords: [
      { id: 'home', title: '家园任务', condition: '肥料不足结束', started: Date.now() - 3000, ended: 0 },
      { id: 'soul', title: '魂卡任务', condition: '超凡停止', started: Date.now() - 2000, ended: 0 },
      { id: 'failed', title: '群雄任务', started: 1, ended: 2, errorText: '网络请求未确认', outcome: '停：异常' }
    ],
    statusMap: { home: { text: '正在施肥', updatedAt: Date.now() }, soul: { text: '正在升级' } }, durationHistory: {}
  };
  vm.runInContext(extract('renderDailyExecutionGraph'), h.ctx);
  h.ctx.renderDailyExecutionGraph();
  const summary = host.innerHTML.split('data-daily-graph-scroll')[0];
  for (const text of ['家园任务', '魂卡任务', '正在施肥', '正在升级', '肥料不足结束', '网络请求未确认']) assert(summary.includes(text), text);
  assert.equal(scroll.scrollTop, 123);
  assert.equal(panel.scrollTop, 99);
}
async function testGuild() {
  for (const approval of [false, true]) {
    const { ctx, stops } = harness(); let joined = false; const requests = [];
    const m = { isJoinGuild: () => joined, getMemmberNumByLv: () => 30,
      Rpc(tag, payload, ok) { requests.push({ tag, payload });
        if (tag === 10400) ok({ guilds: [{ id: 'low', level: 1 }, { id: 'first', level: 9, needApproval: approval }] });
        else { joined = !approval; ok({ result: 0 }); }
      }
    };
    const g = { OpenBoxGuildModel: m, OpenBoxModel: { isSystemOpen: () => true, getPlayerLv: () => 200 } };
    await ctx.runAutoJoinFirstGuild(g, 'daily:1');
    assert.equal(requests[1].payload.id, 'first'); // same descending level sort as native UI
    assert(stops.guild_auto_join.includes(approval ? '等待审核' : '已加入'));
    if (!approval) { await ctx.runAutoJoinFirstGuild(g, 'daily:1'); assert.equal(requests.length, 2); }
  }
  const { ctx, stops } = harness(); let sent = 0;
  const model = { isJoinGuild: () => false, getMemmberNumByLv: () => 30,
    Rpc(tag, payload, ok) { sent++; ok({ guilds: [{ id: 'full', level: 1, playercount: 30 }] }); }
  };
  await ctx.runAutoJoinFirstGuild({ OpenBoxGuildModel: model, OpenBoxModel: { isSystemOpen: () => true, getPlayerLv: () => 200 } }, 'daily:1');
  assert.equal(sent, 1); assert(stops.guild_auto_join.includes('已满'));
}
function homeFixture() {
  const items = { 4001001: 1, 4000011: 2, 4000000: 100, 4000004: 1 };
  const tasks = [{ type: 9, id: 1001, status: 10 }];
  const f = { id: 36, type: 1, status: 1, level: 1, plantId: 4001001, endTime: 900000 };
  const m = {
    grangeLevel: 1, fieldList: [f], talentList: [], isOpen: () => true,
    getUpgradeTasks: () => tasks, getDailyTasks: () => [], isMaxGrangeLv: () => true,
    getCanUnlockFieldCount: () => 0, isPlantCanUpgrade: () => false, getPlantLevel: () => 0,
    isCanUpgradeField: () => false, isEnoughStrength: () => items[4000004] > 0,
    Rpc(tag, payload, ok) {
      if (tag === 14407) { tasks[0].status = 20; ok({ result: 0 }); }
      else if (tag === 14415) { Object.assign(f, { plantId: 0, endTime: 0 }); ok({ result: 0 }); }
      else if (tag === 14401) { items[4001001]--; items[4000004]--; Object.assign(f, { plantId: payload.plantId, endTime: 8200000 }); ok({ result: 0 }); }
      else if (tag === 14402) { items[4000011] -= payload.itemCount; f.endTime -= payload.itemCount * 3600000; ok({ result: 0 }); }
      else throw Error('Unexpected home RPC ' + tag);
    },
    sendGardeTaskReq(type, id) { this.Rpc(14407, { type, id }, () => {}); },
    sendGrangeFieldOneKeyHarvestReq(fieldIdList) { this.Rpc(14415, { fieldIdList }, () => {}); },
    sendGrangeFieldSowReq(id, plantId) { this.Rpc(14401, { id, plantId }, () => {}); },
    sendGrangeFieldFertilizerReq(id, itemId, itemCount) { this.Rpc(14402, { id, itemId, itemCount }, () => {}); }
  };
  const ob = { getItemCountById: id => items[id] || 0, getBuyItemCount: () => 0, isOpenGoods: () => true };
  const Config = {
    GrangeBaseConfig: { manure: { 4000011: 3600 }, strengthCost: { id: 4000004 } },
    GrangePlantConfig: { 4001001: { id: 4001001, type: 1, level: 1 } },
    GrangePlantLevelConfig: {}, GrangeFieldConfig: {}, KnightsShopGoodsConfig: {},
    KnightsShopConfig: { 41: { goods: [400037, 400011] } },
    KnightsPackageConfig: { 400037: { item: [4000011] }, 400011: { item: [10400000] } }
  };
  return { g: { GrangeModel: m, OpenBoxModel: ob, Config }, m, items, f };
}
async function testHome() {
  const { ctx, stops, purchases } = harness(), f = homeFixture();
  assert.equal(ctx.planGrangeAutomation(f.g, f.m, {}).kind, '领取任务');
  await ctx.runGrangeAutomation(f.g, 'daily:1');
  assert.deepEqual(purchases, [400037]);
  assert.equal(f.items[4000011], 0);
  assert.equal(f.items[4001001], 0);
  assert.equal(f.f.plantId, 0);
  assert(stops.grange_auto_growth.includes('收获×2'));
  assert(stops.grange_auto_growth.includes('施肥×1'));
  assert.equal(ctx.planGrangeAutomation(f.g, f.m, { '9:1001': true }), null);
  f.items[4000004] = 1;
  f.g.Config.KnightsShopGoodsConfig = {
    20001: { id: 20001, showAwardType: 4001001, payId: 0, switch: 1, costId: [4000000], costCount: [20], limit: -1 },
    20002: { id: 20002, showAwardType: 4001001, payId: 0, switch: 1, costId: [10300000], costCount: [1], limit: -1 }
  };
  assert.equal(ctx.planGrangeAutomation(f.g, f.m, {}).args[0], 20001);
  delete f.g.Config.KnightsShopGoodsConfig[20001];
  assert.equal(ctx.planGrangeAutomation(f.g, f.m, {}), null); // no diamond seed fallback
  // A stale mature crop must not block a growing crop, and an empty harvest reply is not success.
  const mixed=homeFixture(), mh=harness();
  mixed.m.getUpgradeTasks=()=>[];mixed.items[4000004]=0;mixed.items[4001001]=0;
  const growing={...mixed.f,id:40,endTime:8200000};mixed.m.fieldList.push(growing);
  assert.equal(mh.ctx.planGrangeAutomation(mixed.g,mixed.m,{}).kind,'施肥');
  let harvestCalls=0;
  mixed.m.Rpc=function(tag,payload,ok){
    if(tag===14402){mixed.items[4000011]-=payload.itemCount;growing.endTime-=payload.itemCount*3600000;ok({result:0,endTime:growing.endTime});}
    else if(tag===14415){harvestCalls++;ok({field:[],rewards:{}});}
    else throw Error('Unexpected mixed crop RPC '+tag);
  };
  await mh.ctx.runGrangeAutomation(mixed.g,'daily:1');
  assert.equal(mixed.items[4000011],0);assert.equal(harvestCalls,2);
  assert(mh.stops.grange_auto_growth.includes('施肥×1'));
  assert(mh.stops.grange_auto_growth.includes('待核对收获2块'));
  assert(!mh.stops.grange_auto_growth.includes('收获×'));
  mh.ctx.window.GameServer=null;assert(Number.isNaN(mh.ctx.grangeAutomationNow()));
  assert.equal(mh.ctx.grangeAutomationState.running,false);
  const h = harness(); f.m.isOpen = () => false;
  await h.ctx.runGrangeAutomation(f.g, 'daily:1');
  assert.equal(h.purchases.length, 0);
}
(async () => {
  await testSoul(); console.log('PASS soul: ticket exhaustion, safe decomposition, protected cards, promotion and transcendent stop');
  await testGuild(); console.log('PASS guild: first visible order, existing guild, approval and full guild');
  await testHome(); console.log('PASS home: rewards, harvest/sow/fertilize, resource exhaustion, coin-only seeds and locked system');
  await testDelayedReplyAndGraph(); console.log('PASS probability failure continues; delayed reply stays consistent; active tasks visible above scroll and scroll preserved');
  for (const id of ['soulcard_auto_growth', 'grange_auto_growth']) assert(source.includes('["' + id + '"]'), 'task scheduled: ' + id);
  assert(source.includes('"claim_mails", "guild_auto_join", "honor_road"'));
  console.log('PASS scheduling: all three tasks connected to execution queues');
})().catch(error => { console.error(error); process.exitCode = 1; });
