const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('fleet-launcher/launcher.js','utf8');
const now=Date.now();
const p={loggedIn:true,running:true,liveTasks:[{title:'自动开箱',detail:'本轮 8 次'}],chests:45,taskText:'主线已完成',fleetPulse:{at:1,timeouts:0}};
const inst={id:'a',targetId:'tab',port:9999,sharedMode:true,state:'online',snapshot:p,acc:{account:'a'},cdp:{connected:true,evalJson:async()=>null}};
let pages=[],options;
const page={id:'tab',url:'http://game.test/#_yd_acc=a',type:'page',webSocketDebuggerUrl:'ws://test'};
const ctx={URL,config:{gameUrl:'http://game.test/',recoverStalled:true,autoStartOnLaunch:true},instances:new Map([['a',inst]]),scriptUpdate:{},restartAllInProgress:false,restartCheckPending:false,
recoveries:new Map(),accountTrainingActive:()=>true,httpGetJson:async()=>pages,addInstLog:()=>{},checkZone:async()=>{},CdpClient:class{async connect(){this.connected=true}},
startFleetOperation:(action,ids,reason,opt)=>{assert.equal(action,'restart');options=opt}};
vm.runInNewContext(s.slice(s.indexOf('function targetAccount('),s.indexOf('function claimTarget('))+s.slice(s.indexOf('function observeProgress('),s.indexOf('sampleHost();',s.indexOf('function checkRecovery('))),ctx);
(async()=>{
 ctx.observeProgress(inst,p,now-65000);ctx.checkRecovery();
 assert(options);assert(!await options.guard());
 pages=[{...page,url:'http://game.test/#_yd_acc=b'}];assert(!await options.guard());
 pages=[page];assert(await options.guard());
 inst.manualClose=true;assert(!await options.guard());inst.manualClose=false;
 inst.cdp.evalJson=async()=>p;assert(!await options.guard());
 inst.cdp=null;await ctx.restoreSocket(inst);assert(inst.cdp.connected);
 inst.cdp=null;pages=[];await ctx.restoreSocket(inst);assert(!inst.cdp);assert.equal(inst.state,'stopped');
 console.log('PASS stale restart, recovery before restart, socket reconnect, closed or mismatched tab');
})();
