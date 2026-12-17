const assert=require('node:assert/strict'),s=require('fs').readFileSync('starter.js','utf8');
const show=Function('currentMainTask','ob','mainTaskSummary','activeDailyNames','running','parallelChestEnabled',
 s.slice(s.indexOf('  function mainTaskChainComplete('),s.indexOf('  function currentChestOpenStrategy('))+
 s.slice(s.indexOf('    var mainTaskTxt ='),s.indexOf('    var activeDailyNames =',s.indexOf('    var mainTaskTxt ='))) +
 'return '+s.match(/taskText: (chainDone .*),/)[1]);
function label(status,other,n=0,run=false){
 const t={type:1,status,id:7006};
 return show(()=>t,{info:{taskinfo:{tasks:[t,{type:1,status:other}]}}},()=>'#7006',Array(n),run,()=>true);
}
assert.equal(label(20,20,6),'主线已完成 · 日常执行中（6项）');
assert.equal(label(20,20,0,true),'主线已完成 · 并行开箱中');
assert.equal(label(20,20),'主线已完成');
assert.equal(label(10,20),'#7006');
assert.equal(label(20,10),'#7006');
console.log('PASS main progress');

const live=Function(s.slice(s.indexOf('  function fleetLiveTasks('),s.indexOf('  function getFleetSnapshot()'))+';return fleetLiveTasks')();
const state={executionRecords:['done','wait','current','stop'].map(id=>({id,title:id,started:id!=='wait',ended:id==='done'})),runningFlags:{done:true,wait:true,current:true},statusMap:{current:{text:'已抽3次'}}};
assert.deepEqual(live(state,{opened:12},{}),[{title:'current',detail:'已抽3次'},{title:'自动开箱',detail:'本轮 12 次'}]);
state.runningFlags.current=false;
assert.deepEqual(live(state,null,{}),[]);
