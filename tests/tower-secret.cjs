const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const arena=read('arena_pvp.js');
function config(saved){
 const window={localStorage:{getItem:()=>JSON.stringify(saved)}};
 vm.runInNewContext(arena.slice(0,arena.indexOf('  function saveCfg'))+'window.cfg=cfg;})(window);',{window});
 return window.cfg;
}
for(const old of [{},{dtCoreHeroes:'爱丽丝,伊斯塔尔,阿波罗,希尔芙',dtTargetTowerLv:4}]){
 const c=config(old);assert.equal(c.dtCoreHeroes,'斯巴达,敖丙,尼德霍格');assert.equal(c.dtTargetTowerLv,3);
}
assert.equal(config({dtCoreHeroes:'后羿'}).dtCoreHeroes,'后羿');
async function run(native){
 const data=new Map(),calls=[],a={id:123,getBaseConfig:()=>({cost:{id:11}})};
 let stock=0;const bought={};
 const c={KnightsShopGoodsConfig:{},KnightsPackageConfig:{},PayItemsConfig:{},KnightsActivityType36ShopConfig:{123:{}}};
 for(const price of [328,648]){
   const id=price+1;
   c.KnightsShopGoodsConfig[id]={payId:id,switch:1};c.KnightsPackageConfig[id]={item:[11],count:[10]};
   c.PayItemsConfig[id]={cash:price};c.KnightsActivityType36ShopConfig[123][id]={shopId:id,limit:price===648?1:500};
 }
 const g={Config:c,actorModel:{actorID:2},OpenBoxActivityModel:{GetActivityDataByType:()=>a},OpenBoxModel:{getBuyItemCount:id=>bought[id]||0,getItemCountById:()=>stock},
 RechargeModel:{applyVoucherPayResult(d,id,n){bought[id]=(bought[id]||0)+n;stock+=10*n}}};
 const window={GameGlobalYDXZ:g,UserInfo:{ServerID:9000,openId:'test'},VOUCHER_API:'mock',localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
 fetch:async(_,o)=>{const r=JSON.parse(o.body);calls.push([r.payId,r.count]);return {ok:true,json:async()=>({ok:true,data:{...r,cost:(r.payId-1)*r.count}})}}};
 const ctx={window,AbortSignal,setTimeout:f=>f(),uiLog(){},featureAllowed:()=>true,__consoleAllowed:()=>true,STOP:{},ACTIVE:{norm:true}};
 if(native){vm.runInNewContext(require('../scripts/android-modes.cjs')(read),ctx)}
 else{
   window.YDPetGrowth={rechargeModel:()=>g.RechargeModel};
   const s=read('console.js');vm.runInNewContext(s.slice(s.indexOf('  function collectSecret648GiftRows'),s.indexOf('  function openSecret648GiftPanel'))+';window.secret={identity:secretIdentity,refill:refillSecret648}',ctx);
 }
 const api=native?window.YDNativeModes.secret:window.secret;
 const x=api.identity(),refill=()=>api.refill(native?{alive:()=>true,log(){}}:'norm',a,11,10);
 data.set(x.settings,'3');await refill();assert.deepEqual(calls,[[649,1]]);
 stock=0;await assert.rejects(refill());assert.equal(calls.length,1);
 data.set(x.settings+':328','101');await refill();assert.deepEqual(calls,[[649,1],[329,99],[329,2]]);
 assert.equal(data.get(x.settings+':328'),'0');assert.equal(data.get(x.settings),'2');
}
Promise.all([run(true),run(false)]).then(()=>console.log('PASS roster, migration, 648 priority, disabled 328, sold out, 99 split and caps on both clients'));
