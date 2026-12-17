// Both RPC styles run the same shared logic, with no live account or network traffic.
'use strict';
const assert=require('node:assert/strict');
const core=require('../shared/console-core.js');
const {makeFixture}=require('../tests/console-app-fixture.js');
function setup(opt={},promise=false) {
  const {win,calls,stars}=makeFixture(opt),logs=[];
  const host={allowed:k=>k!==opt.deny,log:text=>{logs.push(text);},sleep:async()=>{if(opt.onWait)opt.onWait();}};
  if(promise)host.send=(model,tag,payload)=>new Promise((ok,err)=>model.Rpc(tag,payload,ok,err));
  const runner=core.forGame(win,host);
  return {runner,win,calls,stars,logs};
}
async function run(opt,promise) {
  const {runner,calls,stars,logs}=setup(opt,promise);
  let error="",result;
  try { result=await runner.run("chestExchange",{limit:50}); } catch(e) { error=e.message; }
  assert(!runner.busy('chest'));
  return {calls,stars,logs,error,result};
}
(async()=>{
  const cases=[
    [{},[0,20000],9],[{stock:80},[0,80],9],[{available:70},[0,70],9],
    [{used:1000000},[0],0],[{switched:true},[0],0,'角色'],[{auto:true},[],0,'自动开箱'],
    [{timeout:true},[0,20000],0,'不重复发送'],[{missing:true},[0,20000],0,'到账待确认'],
    [{deny:'equipRefine'},[],0,'未授权'],[{deny:'chestOpen'},[],0,'未授权'],
    [{receipt:{day:10}},[0,20000],0,'回执'],[{receipt:{supremeStones:0}},[0,20000],0],
    [{unknown:true},[0,20000],1,'未确认'],[{frozen:true},[0,20000],1,'不自动重发']
  ];
  for(const [opt,counts,n,error] of cases){
    const a=await run(opt,true),b=await run(opt,false);
    assert.deepEqual(a,b);
    assert.deepEqual(a.calls.filter(([tag])=>tag===10154).map(x=>x[1]),counts);
    assert.equal(a.calls.filter(([tag])=>tag===10009).length,n);
    if(error)assert(a.error.includes(error),a.error+' missing '+error);
    else assert(!a.error,a.error);
    if(n===9){assert.equal(a.result.refined,9);assert.equal(a.result.stonesLeft,0);assert.deepEqual(a.stars,[0,8,8]);}
  }
  const q=setup();
  assert.equal((await q.runner.run("quota")).count,20000);
  assert.deepEqual(q.calls,[[10154,0]]);
  const s=await q.runner.run("spellCheck");
  assert.equal(s.enough,false);assert.equal(s.shortages.length,2);assert.deepEqual(s.plan,[]);
  assert.deepEqual(q.calls,[[10154,0]]);
  const targets=[{fid:1,need:4,isBlue:true},{fid:2,need:3,isBlue:true}];
  const packs=[{id:7,count:2,opts:[{id:1,count:3},{id:2,count:3}]}];
  const blue=[{id:8,count:1,opts:[{id:1,count:1},{id:2,count:1}]}];
  const allocation=core.allocate(targets,packs,blue);
  assert(allocation.enough);
  for(const t of targets)assert.equal(allocation.plan.filter(p=>p.fid===t.fid).reduce((n,p)=>n+p.count*p.give,0),t.need);
  assert(!core.allocate(targets,packs,[]).enough);
  const z=setup();
  const task=z.runner.run("chestExchange",{limit:50});
  await assert.rejects(z.runner.run("equipRefine",{limit:50}),/仍在处理/);
  await task;
  const p=setup({onRefine:a=>a.actorID++});
  await assert.rejects(p.runner.run("equipRefine",{limit:50}),/角色/);
  assert.deepEqual(p.stars,[0,4,3]);
  const f=setup();
  const codes=await f.runner.run("redeemCodes");
  assert.deepEqual(codes,{success:4,failed:15,used:5,expired:5});
  const stopped=setup({onWait(){alive=false}});
  let alive=true;
  await assert.rejects(stopped.runner.run("redeemCodes",{active:()=>alive}),/停止/);
  assert.equal(stopped.calls.length,1);
  const limited=setup({rate:1,onWait(){alive=false}});
  alive=true;
  await assert.rejects(limited.runner.run("equipRefine",{active:()=>alive,limit:50}),/停止/);
  assert.equal(limited.calls.length,1);
  const fixed=setup();
  const ob=fixed.win.GameGlobalYDXZ.OpenBoxModel;
  ob.getItemCountById=()=>10000;
  await assert.rejects(fixed.runner.run("equipRefine",{limit:-1}),/次数/);
  assert.equal((await fixed.runner.run("equipRefine",{limit:50})).refined,50);
  console.log('PASS',cases.length,'dual-adapter conversion cases, quota, spell allocation, locks, limits, codes, cancellation and role change');
})().catch(e=>{console.error(e);process.exitCode=1;});
