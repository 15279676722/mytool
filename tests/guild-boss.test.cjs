const fs=require('fs'),assert=require('assert/strict'),src=fs.readFileSync('starter.js','utf8');
let guild=1,n=[0,0],stock=0,pay=[],record={},spent=0,phase=1,fail=false;
const c={WorldBossBaseConfig:{inspireCount:[10,10],inspirePackage:[860001,860002],inspireCost:[100000,50,80,120].map((count,i)=>({id:i?10300000:10100000,count})),exInspireCost:[{id:19000001,count:1}]},KnightsPackageConfig:{},KnightsShopGoodsConfig:{},PayItemsConfig:{}};
for(let [id,limit,cash,count] of [[860001,1,30,2],[860002,2,68,4]]){
c.KnightsPackageConfig[id]={ShopGoodsId:id,item:[19000001],count:[count]};c.KnightsShopGoodsConfig[id]={id,payId:id,limit,switch:1};c.PayItemsConfig[id]={cash}}
const g={Config:c,actorModel:{actorID:2},OpenBoxGuildModel:{guildinfo:{summary:{id:1}},isJoinGuild:()=>guild},OpenBoxModel:{info:{rechargeinfo:{records:[]}},getBuyItemCount:i=>record[i]||0,getItemCountById:i=>i===19000001?stock:999999},WorldBossModel:{isCanJoin:()=>true,get stage(){return phase},endTime:99,getMyInspireCount:i=>n[i],addMyInspireCount:i=>n[i]++,updateBindGuildKey(){}}};
const d={setDailyStopReason(){},addLog(){},dailyTaskStillAlive:()=>true,grangeAutomationNow:()=>1,sleep:async()=>{},rpcSucceeded:r=>!r.result,gameRpc:async(b,t,{type})=>{if(t===14104)return {guildInspire:{},guildExInspire:{}};assert.equal(t,14100);if(type)stock--;else spent+=[0,50,80][n[0]]??120;return {result:0}},voucherPayOnce:async(id,q,l,guard)=>{assert(guard());pay.push([id,q]);if(fail)return {ok:false,reason:'未确认'};record[id]=(record[id]||0)+q;stock+=c.KnightsPackageConfig[id].count[0]*q;return {ok:true}}};
const run=Function(...Object.keys(d),src.slice(src.indexOf('  let guildBossBusy'),src.indexOf('  async function runAutoJoinFirstGuild'))+';return dailyGuildBoss')(...Object.values(d));
(async()=>{guild=0;await run(g);guild=1;phase=2;assert.equal((await run(g)).done,true);assert.equal(pay.length,0);phase=1;await run(g);await run(g);assert.deepEqual(n,[10,10]);assert.equal(spent,970);assert.deepEqual(pay,[[860001,1],[860002,2]]);pay=[];n=[9,6];record[860002]=1;await run(g);assert.deepEqual(pay,[[860002,1]]);assert.deepEqual(n,[10,10]);fail=true;n=[10,0];pay=[];record={};await assert.rejects(run(g),/未确认/);assert.equal(pay.length,1);console.log("guild boss PASS")})()

assert.match(src,/id:"guild_inspire",group:"voucher",[^\n]*defaultChecked:true/);
assert(src.includes('"guild_auto_join", "guild_inspire"'));
