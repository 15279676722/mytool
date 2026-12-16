const fs=require('node:fs'),assert=require('node:assert/strict');
const s=fs.readFileSync('starter.js','utf8');
const code=s.slice(s.indexOf('  const dailyChecks='),s.indexOf('  function getFleetSnapshot()'));
const memory=new Map(),w={UserInfo:{ServerID:9000},localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}};
let now=Date.parse('2026-12-16T15:59:59Z');
class Clock extends Date{static now(){return now}}
const boot=()=>Function('window','loadDailySelection','dailyTaskStillAlive','dailyBatchState','errorText','Date',code+';return {dailyReport,trackedDaily}')(w,()=>({camp_war:true,claim_mails:true,equip_auto_refine:true}),()=>true,{},String,Clock);
(async()=>{
 const g={actorModel:{actorID:42}};
 let api=boot();
 const read=()=>api.dailyReport(g).items;
 assert.equal(read().length,2);
 await api.trackedDaily('camp_war',g,1,async()=>({done:false,note:'剩余3票'}));
 assert.equal(read()[1].state,'未完成');
 await api.trackedDaily('camp_war',g,1,async()=>({done:true,note:'剩余0票'}));
 await api.trackedDaily('claim_mails',g,1,async()=>{});
 api=boot();assert.equal(read()[1].state,'已完成');assert.equal(read()[0].state,'待确认');
 await assert.rejects(api.trackedDaily('claim_mails',g,1,async()=>{throw Error('timeout')}));
 assert.equal(read()[0].state,'异常');
 g.actorModel.actorID=43;assert(read().every(r=>r.state==='未执行'));
 g.actorModel.actorID=42;assert.equal(read()[1].state,'已完成');
 now+=2000;assert(read().every(r=>r.state==='未执行'));
 console.log('PASS role isolation, pending, failure, retry, reload, CST rollover');
})();
