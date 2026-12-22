const assert=require('node:assert/strict'),fs=require('node:fs');
const starter=fs.readFileSync('starter.js','utf8'),consoleSrc=fs.readFileSync('console.js','utf8');
function section(s,a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i);
  assert(i>=0&&j>i);
  return s.slice(i,j);
}
const common=section(starter,'async function convertDailyChests','let dailyConversion');
// The independent starter keeps its original conversion. Exercise both hosts against the same quote.
assert.match(consoleSrc,/singleConsole\.run\("chestExchange"/);
assert.match(starter,/id: "daily_chest_exchange",\s+group: "growth",\s+costTag: "消耗宝箱",\s+defaultChecked: true/);
assert.match(starter,/var preOrder = \[\s*"daily_chest_exchange",\s*(?:"onekey_sweep_auto",\s*)?"claim_mails"/);
assert.match(consoleSrc,/chestExchange: "chestOpen"/);
const source=section(starter,'async function convertDailyChests','async function runEquipAutoRefine');
function setup(opt={}){
 let stock=opt.stock??3000000,stones=10,alive=true,waits=0,refined=0;
 const calls=[],logs=[];
 const ob={getEquipByPart:i=>({id:i}),Rpc(){},getItemCountById:id=>id===10400000?stock:stones,getAutoModel:()=>({isOpen:opt.auto})};
 const g={Config:{KnightsItemConfig:Object.fromEntries(Array.from({length:12},(_,i)=>[i+1,{quality:i<(opt.gear??12)?10:9}]))},actorModel:{actorID:100},OpenBoxModel:ob,EquipModel:{}},window={GameGlobalYDXZ:g};
 async function rpc(m,tag,data){
   assert.equal(m,ob);assert.equal(tag,10154);calls.push(data);
   if(!data.count){
     if(opt.loseGear)g.Config.KnightsItemConfig[2].quality=9;
     if(opt.switched)g.actorModel.actorID++;
     if(opt.stop)alive=false;
     return {day:25,used:120000,limit:1000000,available:880000,result:0,...opt.quote};
   }
   if(opt.fail)throw Error('timeout');
   if(!opt.delayed&&!opt.missing)stones+=5;
   return {result:0,converted:data.count,day:25,experience:32,supremeStones:5,...opt.receipt};
 }
 const sleep=async()=>{if(++waits===3&&opt.delayed)stones+=5};
 const refine=async()=>{assert.equal(stones,15);refined++};
 const parallel=section(starter,'  async function parallelChestStep','    var task = null;')+'return 0;}';
 const start=Function('window','gameRpc','sleep','dailyTaskStillAlive','addLog','setStatus','runEquipAutoRefine',
   'const EQUIP_SUPREME_QUALITY=10,chestRequestRunning=false,equipRefineState={},dailyBatchState={};'+section(starter,'function equippedEquipmentConfig','function equipmentRefinePlan')+source+
   'const parallelChest={},sellRequestRunning=false,keepEquipRunning=false,parallelChestEnabled=()=>true,battleLayerActive=()=>false,loadDailySelection=()=>({daily_chest_exchange:true}),trackedDaily=(id,g,t,fn)=>fn(g,t),refineLowestStarBatch=()=>false;'+
   parallel+';return {runDailyChestConversion,parallelChestStep}')
   (window,rpc,sleep,()=>alive,msg=>logs.push(msg),()=>{},refine);
 return {run:()=>start.runDailyChestConversion(g,1),tick:()=>start.parallelChestStep(1),calls,logs,window,g,ob,rpc,refine,refined:()=>refined};
}
(async()=>{
 for(const [opt,n] of [[{},880000],[{stock:10},10],[{quote:{limit:2000000,available:1500000}},880000],[{quote:{available:4}},4],[{delayed:true},880000]]){
   const a=setup(opt);const [result]=await Promise.all([a.run(),a.run()]);assert.equal(result.note,(120000+n)+'/'+(opt.quote?.limit||1000000)+' 箱');
   assert.deepEqual(a.calls,[{count:0},{count:n,day:25,used:120000}]);
   assert.equal(a.refined(),1);assert(!a.window.__ydChestExchange);
 }
 for(const opt of [{stock:0},{stop:true},{switched:true},{auto:true},{quote:{used:1000000}},{quote:{available:0}}]){
   const a=setup(opt);await a.run();assert(a.calls.length<=1);assert.equal(a.refined(),0);
 }
 for(const opt of [{fail:true},{quote:{used:-1}},{receipt:{result:1}},{missing:true}]){
   const a=setup(opt);await assert.rejects(a.run());assert(a.calls.length<=2);assert.equal(a.refined(),0);assert(!a.window.__ydChestExchange);
 }
 for(const gear of [0,1,11]){
   const a=setup({gear});const status=await a.run();assert.equal(status.done,false);assert(status.note.includes(gear+'/12'));
   assert.equal(a.calls.length,0);assert.equal(a.refined(),0);assert(!a.window.__ydChestExchange);
 }
 const resume=setup({gear:11});await resume.run();
 resume.g.Config.KnightsItemConfig[12].quality=10;
 await resume.tick();await resume.tick();
 assert.equal(resume.calls.length,2);assert.equal(resume.refined(),1);
 const loss=setup({loseGear:true});await loss.run();assert.equal(loss.calls.length,1);assert.equal(loss.refined(),0);
 const b=setup({receipt:{supremeStones:0}});await b.run();assert.equal(b.refined(),0);
 const c=setup();
 c.ob.Rpc=(tag,d,ok)=>c.rpc(c.ob,tag,d).then(ok);
 const panel=section(consoleSrc,'const consoleCore = window.YDConsoleCore;', 'async function runEquipRefine(');
 c.window.YDConsoleCore=require('../shared/console-core.js');
 c.window.UserInfo={ServerID:9000};
 c.g.EquipModel={Rpc(){throw Error("no eligible slots")},getLvBySlot:()=>0,checkRefineOpenById:()=>false};
 c.g.Config={KnightsRefineConfig:{}};
 c.ob.getEquipByPart=()=>null;
 const logs=[];
 await Function('window','STOP','box','featureAllowed','featureControl','serverAllowed','__consoleAllowed','equipRefineMaxSteps','st','uiLog',
   panel+';return runChestExchange()')(c.window,{}, {isConnected:true},()=>true,()=>({enabled:true,features:{chestOpen:true,equipRefine:true}}),()=>true,()=>true,0,{},x=>logs.push(x));
 assert.deepEqual(c.calls,[{count:0},{count:880000,day:25,used:120000}]);
 assert(logs.some(t=>t.includes('神石到账')));
 assert(logs.some(t=>t.includes('没有可继续精炼')));
 assert(!c.window.__ydChestExchange);
 console.log('PASS daily chest conversion and console controls');
})();
