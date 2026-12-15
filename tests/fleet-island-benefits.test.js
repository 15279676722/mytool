const assert=require('node:assert/strict');
const s=require('fs').readFileSync(require.resolve('../fleet-launcher/launcher.js'),'utf8');
const factory=Function('window','setTimeout','clearTimeout',s.slice(s.indexOf('async function islandBenefits('),s.indexOf('function installIslandReadCompat()'))+';return islandBenefits');
const goods={}, bought={}, calls=[];
let gold=0, stones=0, mail=[],levels=[2,1];
for(const [id,item,price,limit] of [[3700003,14600000,10000,5],[3700001,17000000,300,200]])
  goods[id]={showAwardType:item,costCount:[price],costId:[17000001],limit};
const g={
 actorModel:{actorID:1},
 Config:{KnightsShopGoodsConfig:goods,KnightsRefineConfig:{1:{cost:[{id:14600000,count:8}]}}},
 IslandModel:{canCollectMine:()=>!gold,getCanReceiveCreditList:()=>[4],Rpc(tag,data,done){
   if(tag===13110){gold=80100;return done({rewards:[{id:17000001,count:gold}]})}
   if(data.shipReward==='status')return done({shipReward:{season:9,history:[{round:1,claimed:true},{round:2,claimed:false}]}});
   calls.push(data.round||data.creditList);mail=[{handle:1}];done({rewards:[{}]})
 }},
 OpenBoxModel:{getItemCountById:id=>id===17000001?gold:stones,getEquipByPart:p=>p<=2?{}:null,
 getBuyItemCount:id=>bought[id]||0,recordGoodsId:(id,n)=>bought[id]=n,
 Rpc(tag,{index,count},done){calls.push([index,count]);gold-=count*goods[index].costCount[0];done({})}},
 OpenBoxMailModel:{getMailByReceive:()=>mail,sendGetItem(){mail=[];stones+=9}},
 EquipModel:{getLvBySlot:p=>levels[p-1],sendEquipRefine(p){calls.push(p);stones-=8;levels[p-1]++}}
};
const run=factory({GameGlobalYDXZ:g},(cb,ms)=>ms===45000?0:setTimeout(cb,0),clearTimeout);
require('node:test')('island shop limits, insufficient gold, unclaimed rounds, mailbox and lowest slot',async()=>{
 for(const action of ['island_gold_store','island_gold_store','island_rewards']){
   const r=await run(action);assert.ok(r.ok,r.reason)
 }
 assert.deepEqual(calls,[[3700003,5],[3700001,100],[4],2,2]);
 assert.equal(gold,100);assert.equal(stones,1);
});
require('node:test')('mail stays listed while stones arrive, no duplicate claims',async()=>{
 let sends=0;
 stones=0;levels=[1,2];
 g.OpenBoxMailModel.sendGetItem=()=>{sends++;setTimeout(()=>stones+=10,4)};
 const r=await run('island_rewards');
 assert.ok(r.ok,r.reason);assert.equal(sends,1);assert.equal(stones,2);
 assert.match(r.message,/神石到账 \+10/);
});
require('node:test')('unchanged mailbox and balance do not block existing stones',async()=>{
 let sends=0;stones=8;levels=[1,2];
 g.OpenBoxMailModel.sendGetItem=()=>{sends++};
 const r=await run('island_rewards');
 assert.ok(r.ok,r.reason);assert.equal(sends,1);assert.equal(stones,0);
 assert.match(r.message,/未检测到新增神石/);
});
