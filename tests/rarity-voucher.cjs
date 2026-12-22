const fs=require('fs'),assert=require('assert/strict'),s=fs.readFileSync('starter.js','utf8');
const part=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const src=part('  function artifactDailyNative','  async function runArtifactDailyOnce')+part('  function getActiveLimitPackMap','  function getPackPurchasedStatusHtml')+
 part('  async function buyNextConfiguredPack','  // E13:')+
 part('  let crystalTable','  // E6: 秘宝培养');
async function test(mode,expected,match){
 const timeout=mode.startsWith('timeout');
 let elapsed=false;
 const probe=timeout||['closed','trigger','disconnect','success','stale','cancel','late'].includes(mode);
 let attempts=0,visible=!probe,waits=0;
 let stock=0,paid=0,draws=0,delay=0,reason='',live=true;
 const pool={poolId:101,drawCount:1,pool:[{status:0}]};
 const g={actorModel:{actorID:42},Config:{
 KnightsItemConfig:{8:{name:'星淬晶'}},KnightsPackageConfig:{645002:{type:2,item:[16100000],count:[2]}},
 PayItemsConfig:{645002:{cash:68}},RarityBaseConfig:{drawCost:[{id:16100003,count:1},{id:16100000,count:6}],drawDiamondCost:[{id:1,count:400}]}},
 OpenBoxModel:{getItemCountById:id=>id===8?2210:stock,getActivityInfo:()=>({activity_limitpackage:!visible?[]:[{id:mode==='timeoutOther'?645003:645002,expiretime:mode==='timeoutExpired'?1:9999999999}]})},
 RarityModel:{getPoolData:()=>pool,sendPoolDrawRequest(id,n){
   assert.equal(id,101);assert.equal(n,1);this.Rpc(15006,{},()=>{});
 },Rpc(tag,payload,ok,fail){
   if(stock===6){draws++;live=false;return ok({result:0,pool})}
   attempts++;assert.equal(attempts,1);
   if(timeout)return;
   if(mode==='disconnect')return fail('断线');
   if(mode==='success'||mode==='stale'){
     if(mode==='success')pool.drawCount++;
     return ok({result:0,pool});
   }
   ok({result:1});
 }}};
 if(mode==='timeoutOther'){
   g.Config.KnightsPackageConfig[645003]=g.Config.KnightsPackageConfig[645002];
   g.Config.PayItemsConfig[645003]={cash:128};
 }
 const deps={
 setTimeout:(fn,ms)=>{assert.equal(ms,15000);return setImmediate(()=>{elapsed=true;fn()})},clearTimeout:clearImmediate,
 window:{GameGlobalYDXZ:g},translatedText:x=>x,dailyTaskStillAlive:()=>live,recruitCapReached:()=>false,
 loadDailyAdvCfg:()=>({e5:{minQuality:0,buyLimitPack:mode!=='off',packPlans:{645003:{enabled:false},645002:{enabled:mode!=='unchecked',batch:1,maxTimes:mode==='cap'?2:5}}}}),
 recruitPowerCaps:{rarityWan:7000},addLog(){},setDailyStopReason:(_,v)=>reason=v,updateDailyRowBadge(){},
 sleep:async ms=>{
   if(mode==='success'&&attempts&&ms===400)live=false;
   if(mode==='late'&&ms===400)visible=true;
   if(attempts&&!visible&&ms===250){
     waits++;
     if(timeout&&mode!=='timeoutNone'&&(mode!=='timeoutLate'||elapsed)&&waits>=4){
       visible=true;
       if(mode==='timeoutChanged')pool.drawCount++;
       if(mode==='timeoutStock')stock=1;
     }
     if(mode==='trigger'&&waits===6)visible=true;
     if(mode==='cancel')live=false;
     return;
   }
   if(paid&&ms===250&&++delay===3&&mode!=='missing'){stock+=2;delay=0}},
 voucherPayOnce:async(id,n,name,guard)=>{if(timeout)assert(elapsed);
   if(mode==='timeoutGone'){visible=false;assert(!guard());return {ok:false,reason:'礼包已失效'}}
   assert.equal(id,645002);assert.equal(n,1);assert(guard());paid++;return mode==='fail'?{ok:false,reason:'余额不足'}:{ok:true}},
 rpcSucceeded:r=>r.result===0,responseMessage:()=>"令不足",errorText:e=>e.message};
 await Function(...Object.keys(deps),src+';return runRarityAutoRecruit')(...Object.values(deps))(g,1);
 assert.equal(paid,expected,mode);assert.equal(draws,['ok','trigger','late'].includes(mode)?1:0,mode);assert.equal(attempts,probe&&mode!=='late'?1:0,mode);
 if(mode==='success')assert.equal(reason,'');
 if(match)assert.match(reason,match);
}
(async()=>{
 await test('ok',3);await test('cap',2,/4\/6.*上限/);await test('missing',1,/到账未确认/);
 await test('fail',1,/余额不足/);await test('closed',0,/未收到.*令不足/);
 await test('trigger',3);await test('late',3);await test('disconnect',0,/断线/);
 await test('success',0);await test('stale',0,/卡池未更新/);await test('cancel',0);
 await test('timeoutOffer',3,/单抽未确认.*高级令6\/6.*不重复抽取/);
 await test('timeoutLate',3,/高级令6\/6/);
 await test('timeoutNone',0,/未收到已勾选/);
 await test('timeoutChanged',0,/卡池或库存已变化/);
 await test('timeoutStock',0,/卡池或库存已变化/);
 await test('timeoutOther',0,/未勾选.*645003/);
 await test('timeoutGone',0,/礼包已失效/);
 await test('timeoutExpired',0,/已过期/);
 await test('off',0,/未开启/);await test('unchecked',0,/无已勾选/);
 console.log('PASS rarity voucher replenishment');
})();
