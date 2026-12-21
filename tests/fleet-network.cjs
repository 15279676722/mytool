const fs=require('fs'),assert=require('node:assert/strict'),vm=require('vm');
const s=fs.readFileSync('fleet-launcher/launcher.js','utf8');
const config={recoverStalled:true,gameUrl:'http://example.test/index.html'},instances=new Map();
let loads=0,resumes=0;
const ctx={config,instances,URL,scriptUpdate:{},restartAllInProgress:false,restartCheckPending:false,
 sleep:async()=>{},checkZone:async()=>{},injectConnectedAccount:async()=>{},addInstLog:()=>{},
 sendAccountCommand:async id=>({ok:instances.get(id).snapshot.loggedIn=true}),
 resumeConnected:async()=>resumes++};
vm.runInNewContext(s.slice(s.indexOf('const reconnecting=new Set'),s.indexOf('function checkRecovery()'))+';this.jobs=reconnecting',ctx);
const now=Date.now();
function create(id){
 const p={running:true,loggedIn:true},i={id,state:'online',acc:{account:id},snapshot:p,health:{seen:now}};
 const page={location:new URL(config.gameUrl),performance:{timeOrigin:1},document:{readyState:'complete'},window:{YDStarter:{getFleetSnapshot:()=>p},egret:{MainContext:{instance:{stage:{text:'网络异常'}}}}}};
 i.page=page;i.cdp={connected:true,evalJson:async code=>vm.runInNewContext(code,page),send:async(name,args)=>{
 assert.equal(name,'Page.reload');loads++;if(i.close)i.cdp.connected=false;
 if(i.fail&&!args.ignoreCache)throw Error('network');
 page.performance.timeOrigin++}};
 instances.set(id,i);ctx.observeDisconnect(i,p,now-40000);p.loggedIn=false;ctx.observeDisconnect(i,p,now-30000);return i;
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const a=create('a'),b=create('b'),c=create('c');a.fail=true;
 assert(!ctx.netEligible(a,now-1));ctx.checkDisconnects(now);assert.equal(ctx.jobs.size,2);
 await flush();assert.equal(loads,3);assert.equal(resumes,2);
 c.close=true;ctx.checkDisconnects(now);await flush();assert.equal(resumes,2);
 const d=create('d');d.page.window.egret.MainContext.instance.stage.text='登录';
 ctx.checkDisconnects(now);await flush();assert.equal(loads,4);
 const e=create('e');config.recoverStalled=false;assert(!ctx.netEligible(e,now));config.recoverStalled=true;
 e.snapshot.specialist={running:true};assert(!ctx.netEligible(e,now));
 const kicked=id=>{
   const inst=create(id);
   inst.page.window.egret.MainContext.instance.stage={text:'您的账号已在其他设备登录'};
   return inst;
 };
 await flush();
 const f=kicked('f');await flush();
 ctx.observeDisconnect(f,f.snapshot,now);await flush();
 assert.equal(f.netReason,'remote');
 ctx.batchRotation={running:true,currentBatchId:'b'};
 config.restartBatches=[{id:'b',accountIds:['f']}];
 f.health.seen=now+1770000;
 assert(!ctx.netEligible(f,now+1769999));assert(ctx.netEligible(f,now+1770000));
 f.health.seen=now;config.remoteLoginMinutes=-1;assert(!ctx.netEligible(f,now));
 config.remoteLoginMinutes=0;f.netCancelled=true;assert(!ctx.netEligible(f,now));
 f.netCancelled=false;ctx.batchRotation.switching=true;assert(!ctx.netEligible(f,now));
 ctx.batchRotation.switching=false;const before=loads;
 ctx.checkDisconnects(now);await flush();assert.equal(loads,before+1);
 assert(f.remoteCooldown>now);assert(f.snapshot.loggedIn);
 const other=kicked('g');await flush();ctx.observeDisconnect(other,other.snapshot,now);await flush();assert(!ctx.netEligible(other,now));
 config.restartBatches[0].accountIds.push('g');other.netStopped=true;assert(!ctx.netEligible(other,now));
 other.netStopped=false;config.remoteLoginMinutes=-1;other.netManual=true;
 ctx.checkDisconnects(now);await flush();assert.equal(loads,before+2);
 console.log('PASS disconnect debounce, batch, retry, resume, close, manual login and guards');
})()
