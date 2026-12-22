const fs=require('fs'),assert=require('assert/strict');
const src=fs.readFileSync('starter.js','utf8');
const code=src.slice(src.indexOf('  const submittedMailObjects'),src.indexOf('  // A9:',src.indexOf('  const submittedMailObjects')));
let calls=[],count=0,coins=4999,bought={},hp={level:30},rune={mapId:2,level:1,fragments:5};
let current=1,alive=true;
const ob={info:{rechargeinfo:{records:[]}},getBuyItemCount:id=>bought[id]||0,recordGoodsId:(id,n)=>bought[id]=(bought[id]||0)+n,getItemCountById:id=>id===16000000?count:coins};
const g={Config:{KnightsCampWarBaseConfig:{rewardItem:16000001,actionItem:16000000,campDailyPack:[820001,820002]},
 KnightsShopConfig:{8001:{goods:[8101,8102]}},KnightsShopGoodsConfig:{},KnightsPackageConfig:{},KnightsCampWarMapConfig:[1,4,5,6].map(id=>({id,monsterId:11,score:id})),KnightsMythicsMapConfig:{2:{name:'连击符文',itemID:55},3:{name:'转化连击符文',itemID:56}}},
 OpenBoxModel:ob,CampWarModel:{checkShopOpen:()=>true,checkSeasonOpen:()=>true,isFighting:()=>true,onCampWarInfo(){},GetSelfCityId:()=>current,GetCityIsProhibit:id=>id===6,IsCanSiegeCity:()=>true,idolumBattleUpdate:(r,id)=>current=id},
 MythicModel:{mythicJackpotInfos:[rune,{mapId:3}],getAttrs:e=>e!==hp&&e.level<2,getLvUpCost:e=>e===hp?0:5,mythicInfo:{}}};
for(const id of [820001,820002]){
 g.Config.KnightsPackageConfig[id]={ShopGoodsId:id,item:[16000000]};
 g.Config.KnightsShopGoodsConfig[id]={switch:1,limit:1,payId:id};
}
for(const id of [8101,8102])g.Config.KnightsShopGoodsConfig[id]={switch:1,limit:1,costId:[16000001],costCount:[id===8101?5000:10]};
let now=Date.UTC(2026,11,22,4),timer,scheduled=0,enabled=true;
const deps={Date:{now:()=>now},setTimeout:(fn,ms)=>{scheduled++;return timer={fn,ms}},clearTimeout:()=>{timer=null},
 alreadyInGame:()=>true,specialistState:{},loadDailySelection:()=>({camp_war:enabled}),starterGeneration:1,window:{__YD_STARTER_GENERATION__:1},islandOnlyMode:false,checkFleetZone:()=>true,dailyTaskStillAlive:()=>alive,sleep:async()=>{},translatedText:(v,f)=>v||f,addLog:()=>{},healthRuneEntry:()=>hp,mythicUniversalFragments:()=>0,rpcSucceeded:r=>r.result===0,recruitPowerCaps:{campEnabled:true,meritIds:[8101,8102]},getGoodsBoughtCount:(o,id)=>o.getBuyItemCount(id),voucherPayOnce:async(id,n)=>{calls.push(id);count+=n;bought[id]=n;return {ok:true}},
 gameRpc:async(m,tag,p)=>{
   if(tag===10600){assert.equal(p.enemyid,null);assert.equal(p.type,115);assert.ok(count>0);count--;calls.push(p.index)}
   if(tag===10020){coins-=p.index===8101?5000:10;calls.push(p.index)}
   if(tag===10802||tag===10803)calls.push(tag);
   return {result:0,level:2}
 }};
g.actorModel={actorID:123};deps.window.GameGlobalYDXZ=g;
const a=Function(...Object.keys(deps),code+';return {claimAllMails,runCampStartup,exchangeCampMerit,cancelCampSettlement,scheduleCampSettlement} ')(...Object.values(deps));
(async()=>{
 let n=0;const mail={handle:7};g.OpenBoxMailModel={getMailByReceive:()=>++n<4?[]:[mail],sendGetItem:h=>calls.push(h)};
 await a.claimAllMails(g,1);await a.claimAllMails(g,1);
 assert.deepEqual(calls,[[7]]);calls=[];
 await a.runCampStartup(g,1);
 assert.deepEqual(calls,[10802,10803,820001,820002,5,4]);assert.equal(count,0);assert.equal(coins,4999);
 coins=5010;calls=[];await a.runCampStartup(g,1);assert.deepEqual(calls,[8101,8102]);assert.equal(coins,0);
 assert.equal(scheduled,1);assert.equal(timer.ms,9*3600000+60000);
 now+=timer.ms;coins=5010;bought={};calls=[];await timer.fn();
 assert.deepEqual(calls,[8101,8102]);assert.equal(coins,0);
 now+=15*3600000;calls=[];coins=5010;bought={};a.scheduleCampSettlement(g);
 enabled=false;now+=timer.ms;await timer.fn();assert.deepEqual(calls,[]);
 now+=15*3600000;enabled=true;a.scheduleCampSettlement(g);const stale=timer;
 a.cancelCampSettlement();now+=stale.ms;await stale.fn();assert.deepEqual(calls,[]);
 alive=false;calls=[];await a.runCampStartup(g,1);assert.deepEqual(calls,[]);
 g.CampWarModel.IsCanSiegeCity=()=>false;g.CampWarModel.GetCityCamp=g.CampWarModel.GetSelfCamp=()=>1;
 count=3;ob.info=null;await a.runCampStartup(g,null,{stop:false});assert.deepEqual(calls,[5,4,5]);assert.equal(count,0);
 console.log('camp58 PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
