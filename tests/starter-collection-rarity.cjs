const fs=require('fs'),assert=require('node:assert/strict'),s=fs.readFileSync('starter.js','utf8');
const part=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const packs=Function('getDynamicPackDefsForItem',part('  function getRarityPackDefs','  function getPackPurchasedStatusHtml')+';return saved=>buildPackPlans(getRarityPackDefs({}),saved)')(
  (_,id)=>{assert.equal(id,16100000);return [645002,645003,645004,645005,645006].map((id,i)=>({id,cash:[68,128,198,328,648][i],defBatch:99,defTimes:1}));});
assert.deepEqual(Object.values(packs()).map(p=>p.batch),[1,1,1,1,10]);
assert.deepEqual(Object.values(packs()).map(p=>p.maxTimes),[10,10,10,10,10]);
assert.equal(Object.values(packs({546021:{enabled:true}})).filter(p=>p.enabled).length,5);
assert.deepEqual(packs({645006:{enabled:false,batch:2,maxTimes:3}})[645006],{enabled:false,batch:2,maxTimes:3});
const pick=Function(part('  function bestCollectionReward','  async function runBackpackAutoOpen')+';return bestCollectionReward')();
const g={Config:{KnightsTitleConfig:{1:{TitleAttributeValue:[5]},2:{TitleAttributeValue:[10]}},KnightsAvatarFrameConfig:{3:{TitleAttributeValue:[15]}}},OpenBoxTitleModel:{getHasTitle:()=>false},HeadFrameModel:{isHasFrame:()=>true}};
const items=[1,2,3].map(id=>({id}));
assert.equal(pick(g,items),1);
g.OpenBoxTitleModel.getHasTitle=()=>true;
assert.equal(pick(g,items),2);
assert.equal(pick(g,[{id:4}]),-1);
async function scenario(mode){
 let sent=0,done=0,reason='';
 const deps={window:{},dailyTaskStillAlive:()=>!done,recruitCapReached:()=>false,rarityCrystalBlock:()=>'',recruitPowerCaps:{},loadDailyAdvCfg:()=>({e5:{minQuality:0,buyLimitPack:false}}),getRarityPackDefs:()=>[],buildPackPlans:()=>({}),sleep:async()=>{},addLog:()=>{},dailyBatchState:{stopReasons:{}},setDailyStopReason:(_,v)=>{reason=v},errorText:e=>e.message,updateDailyRowBadge:()=>done++,rpcSucceeded:r=>r.result===0,responseMessage:()=> '拒绝'};
 const run=Function(...Object.keys(deps),part('  function artifactDailyNative','  async function runArtifactDailyOnce')+part('  async function runRarityAutoRecruit','  // E6: 秘宝培养')+';return runRarityAutoRecruit')(...Object.values(deps));
 const pool={poolId:101,drawCount:mode==='short'?1:0,pool:[{status:0}]};
 await run({OpenBoxModel:{getItemCountById:id=>id===16100000?3:1000},Config:{RarityBaseConfig:{drawCost:[{id:16100003,count:10},{id:16100000,count:6}],drawDiamondCost:[{id:1,count:400}]}},RarityModel:{getPoolData:()=>pool,sendPoolDrawRequest(){if(mode!=='busy')this.Rpc(15006,{},()=>{})},Rpc(tag,args,cb){sent++;cb({result:mode==='fail'?1:0,pool:{...pool,poolId:mode==='wrong'?102:101}})}}},1);
 assert.equal(done,mode==='ok'?1:0);
 assert.equal(sent,['busy','short'].includes(mode)?0:1);
 if(mode==='short')assert.match(reason,/3\/6/);
}
(async()=>{for(const m of ['ok','fail','busy','wrong','short'])await scenario(m);console.log('collection and rarity PASS')})()
