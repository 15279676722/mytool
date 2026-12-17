const assert=require('node:assert/strict'),fs=require('fs');
const s=fs.readFileSync('starter.js','utf8'),store=new Map(),runs=[];
const env={window:{sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}},
  dailyRoleKey:()=>env.role,dailyDate:()=>env.day,role:'a',day:'today',alreadyInGame:()=>true,
  islandOnlyMode:false,specialistState:{},dailyBatchState:{running:false},running:false,runSettling:false,
  roleLedger:()=>({entries:{done:{state:'已完成'}}}),addLog(){},panel:true,startButton:{click(){env.running=true}},
  runSelectedDailyTasks:ids=>{runs.push(ids);env.dailyBatchState.running=true}};
function boot(){return Function('env','with(env){'+s.slice(s.indexOf('  var reconnectKey='),s.indexOf('  async function runSelectedDailyTasks('))+';return {saveResume,reconnectTasks,rememberQueue}}')(env)}
const api=boot();
env.dailyBatchState.running=true;
env.dailyBatchState.executionRecords=[{id:'finished',ended:1},{id:'done'},{id:'claim_mails',started:1},{id:'paid',started:1},{id:'queued'}];
api.saveResume({main:true});api.rememberQueue();
assert(api.reconnectTasks().skipped);
env.dailyBatchState.running=false;
for(const [key,v] of Object.entries({role:'b',day:'tomorrow',islandOnlyMode:true,running:true})){
 const prev=env[key];env[key]=v;assert(boot().reconnectTasks().skipped);env[key]=prev;
}
assert.match(boot().reconnectTasks().message,/paid/);
assert.equal(env.running,true);
assert.deepEqual(runs,[['queued','claim_mails']]);
assert(boot().reconnectTasks().skipped);
api.saveResume({main:false,daily:false});
env.running=false;env.dailyBatchState.running=false;
assert(boot().reconnectTasks().skipped);
api.saveResume({daily:true,pending:['only']});
boot().reconnectTasks();assert.equal(env.running,false);assert.deepEqual(runs[1],['only']);
console.log('PASS reconnect, identity, day, stops, payment review, daily only');
