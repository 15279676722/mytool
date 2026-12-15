const fs=require('fs'),assert=require('node:assert/strict'),s=fs.readFileSync('console.js','utf8');
const code=s.slice(s.indexOf('  function collectSecret648GiftRows'),s.indexOf('  function openSecret648GiftPanel'));
function mock(units,limit=9999,mode=''){
 const data=new Map(),calls=[],STOP={},ACTIVE={norm:true,gold:true};
 let bought=0;
 const a={id:9036,getBaseConfig:()=>({cost:{id:14800000}}),getBuyCount:()=>bought};
 const g={actorModel:{actorID:'abc'},OpenBoxActivityModel:{GetActivityDataByType:()=>a},OpenBoxModel:{getItemCountById:id=>bought*(id===14800000?64:20),getBuyItemCount:()=>bought},Config:{
 KnightsShopGoodsConfig:{460007:{switch:1,payId:460007,costId:[]}},KnightsPackageConfig:{460007:{item:[14800000,14800001],count:[64,20]}},PayItemsConfig:{460007:{cash:648}},KnightsActivityType36ShopConfig:{9036:{1:{shopId:460007,limit}}}}};
 const w={GameGlobalYDXZ:g,UserInfo:{ServerID:9000,openId:'a'},localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},VOUCHER_API:'mock',YDPetGrowth:{rechargeModel:()=>({applyVoucherPayResult:(d,id,n)=>{if(mode!=='missing')bought+=n;if(mode==='stop')STOP.norm=true}})},
 fetch:async(url,init)=>{const d=JSON.parse(init.body);assert.equal(d.payId,460007);assert(d.count<=99);calls.push(d.count);if(mode==='switch')g.actorModel.actorID='other';return {ok:true,json:async()=>mode==='balance'?{ok:false,msg:'余额不足'}:{ok:true,data:{...d,cost:d.count*648}}}}};
 const api=Function('window','STOP','ACTIVE','featureAllowed','__consoleAllowed','uiLog','setTimeout',code+';return {secretIdentity,refillSecret648}')(w,STOP,ACTIVE,()=>true,()=>true,()=>{},fn=>fn());
 const id=api.secretIdentity();data.set(id.settings,String(units));return {calls,run:(k='norm')=>api.refillSecret648(k,a,k==='gold'?14800001:14800000,10),pending:()=>data.has(id.receipt)};
}
(async()=>{
 for(const [qty,limit,expected] of [[0,99,[]],[1,99,[1]],[99,99,[99]],[120,999,[99,21]],[250,999,[99,99,52]],[120,100,[99,1]]]){
 const x=mock(qty,limit);await x.run();assert.deepEqual(x.calls,expected);assert(!x.pending())}
 const g=mock(2);await g.run('gold');assert.deepEqual(g.calls,[2]);
 for(const mode of ['stop','switch','missing','balance']){
 const x=mock(120,999,mode);await assert.rejects(x.run());assert.deepEqual(x.calls,[99]);if(mode==='missing'){assert(x.pending());await assert.rejects(x.run());assert.deepEqual(x.calls,[99])}}
 const x=mock(1);await Promise.all([x.run(),assert.rejects(x.run('gold'))]);assert.deepEqual(x.calls,[1]);
 console.log('PASS 0,1,99,120,250, limit, gold, stop, changed actor, receipt, insufficient, concurrent')
})().catch(e=>{console.error(e);process.exitCode=1});
