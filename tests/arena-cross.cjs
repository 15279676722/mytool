const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync('arena_pvp.js','utf8');
function fixture(){
  const stage={$children:[]},logs=[],calls=[];
  const w={GameServer:{serverTime:100},egret:{MainContext:{instance:{stage}},getQualifiedClassName:v=>v.name,TouchEvent:{TOUCH_TAP:'tap'}}};
  const cfg={csMaxPowerRatio:95,csMaxRefresh:1,csAllowDiamondRefresh:true,maxGames:1,keepTickets:0};
  const state={stats:{games:0,wins:0,fails:0,refreshes:0}};
  const data={ranklist:[{dbid:2},{dbid:1}],challengelist:[{dbid:2,power:95}]};
  const model={data,getArenaTopData(){return this.data},GetArenaScore:()=>1,
    requestArenaTopInfo:open=>calls.push(open?'open':'sync'),sendRefreshArenaTopChanllengeList:()=>calls.push('refresh')};
  const ob={info:{},tickets:2,getServerPower:()=>100,getItemCountById(){return this.tickets},
    getHeadId:()=>1,getHeadUrl:()=>'',checkItemEnough:()=>true,StartSeverPVPFight:()=>calls.push('fight')};
  const g={OpenBoxModel:ob,CkFightingModel:{},OpenBoxCrossSportsModel:model,actorModel:{actorID:1}};
  const tick=Function('w','cfg','state','log','stop','renderStatus',
    src.slice(src.indexOf('  function findView('),src.indexOf('  // ==================== 2.'))+';return tickCrossSports')(
      w,cfg,state,msg=>logs.push(msg),msg=>state.stop=msg,()=>{});
  return {stage,logs,calls,cfg,state,data,model,ob,g,w,step:()=>tick(g,1)};
}
(async()=>{
  for(const win of [0,1]){
    const {stage,logs,calls,state,data,model,ob,g,step}=fixture();
    await step();await step();assert.deepEqual(calls,['fight']);
    const battleData={type:109,win};
    const layer={name:'CkServerFightingLayer',battleData};
    stage.$children=[layer];ob.tickets--;g.CkFightingModel.isInFight=true;
    await step();assert(!state.stop);
    stage.$children.push({name:'CkServerPvPFightingEndWin',battleData,closeBtn:{visible:true,
      dispatchEventWith(){calls.push('close');stage.$children=[];g.CkFightingModel.isInFight=false}}});
    await step();await step();await step();
    assert.deepEqual(calls,['fight','close','open']);assert(!state.stop);
    model.data={...data,ranklist:[{dbid:1}]};await step();
    assert(logs.at(-1).includes(win?'胜利':'失败'));assert.match(logs.at(-1),/2 → 1，剩余券 1/);
    await step();assert.match(state.stop,/上限/);
  }
  const {calls,state,data,w,step,cfg}=fixture();
  cfg.csMaxRefresh=3;
  data.challengelist[0].power=110;data.refreshtime=160;
  await step();await step();assert.deepEqual(calls,['refresh']);
  w.GameServer.serverTime=101;await step();await step();
  w.GameServer.serverTime=102;await step();
  assert.deepEqual(calls,['refresh','refresh','refresh']);assert.equal(state.stats.refreshes,3);
  w.GameServer.serverTime=103;await step();assert.match(state.stop,/用完/);
  const fallback=fixture();
  fallback.cfg.csFightLowest=true;fallback.cfg.csMaxRefresh=3;
  fallback.data.challengelist=[130,110,96,0,119].map((power,i)=>({power,dbid:i+2}));
  fallback.model.GetArenaChallengeTime=id=>id===4?200000:0;
  fallback.ob.StartSeverPVPFight=(mode,id)=>fallback.calls.push([mode,id]);
  for(let i=0;i<=3;i++){fallback.w.GameServer.serverTime=100+i;await fallback.step()}
  assert.deepEqual(fallback.calls,['refresh','refresh','refresh',[109,3]]);
  assert.equal(fallback.state.stats.refreshes,0);
  const normal=fixture();normal.cfg.csFightLowest=true;normal.state.stats.refreshes=1;
  normal.data.challengelist=[{dbid:2,power:90,rankNum:30},{dbid:3,power:80,rankNum:10}];
  normal.ob.StartSeverPVPFight=(mode,id)=>normal.calls.push(id);
  await normal.step();assert.deepEqual(normal.calls,[2]);
  const fast=fixture();fast.data.challengelist[0].power=110;await fast.step();
  fast.data.challengelist=[{dbid:4,power:90}];fast.w.GameServer.serverTime=101;
  await fast.step();assert.deepEqual(fast.calls,['refresh','fight']);
  const zero=fixture();zero.cfg.csMaxRefresh=0;zero.data.challengelist[0].power=101;
  await zero.step();assert.deepEqual(zero.calls,[]);
  const slow=fixture();await slow.step();slow.state.csPending.deadline=1;await slow.step();
  assert.match(slow.state.stop,/超时/);assert.deepEqual(slow.calls,['fight']);
  function shop(){
    const f=fixture();
    f.cfg.csBuyTickets=true;f.cfg.keepTickets=2;
    f.g.Config={KnightItemShopGoodsConfig:{10500002:{goodsId:19}},KnightsShopGoodsConfig:{
      19:{switch:1,showAwardType:10500002,count:1,costId:[10300000],costCount:[10],limit:0}}};
    f.ob.getItemCountById=id=>id===10300000?1000:f.ob.tickets;
    f.ob.sendBuyItem=(id,count)=>f.calls.push([id,count]);
    return f;
  }
  const buy=shop();await buy.step();await buy.step();buy.ob.tickets=101;await buy.step();
  assert.deepEqual(buy.calls,[[19,100]]);
  buy.ob.tickets=102;await buy.step();await buy.step();assert.deepEqual(buy.calls,[[19,100],'fight']);
  for(const change of [{costId:[1]},{costCount:[11]},{limit:99},{payId:100},{showAwardType:1}]){
    const f=shop();Object.assign(f.g.Config.KnightsShopGoodsConfig[19],change);await f.step();
    assert(f.state.stop);assert.deepEqual(f.calls,[]);
  }
  const done=shop();done.cfg.csTargetRank=2;await done.step();assert.deepEqual(done.calls,[]);
  const quick=fixture();quick.cfg.csFast=true;quick.cfg.maxGames=2;
  await quick.step();quick.stage.$children=[{name:'CkServerFightingLayer',battleData:{type:109}}];
  quick.g.CkFightingModel.isInFight=true;quick.state.csPending.next=0;await quick.step();
  assert.deepEqual(quick.calls,['fight']);quick.ob.tickets--;await quick.step();
  assert.deepEqual(quick.calls,['fight','fight']);
  console.log('PASS fast mode and 100-ticket purchase guards');
  console.log('PASS arena settlement, final fight, data sync, refresh cooldown, power cap and timeout');
})()
