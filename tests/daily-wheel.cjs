const assert=require('node:assert/strict'),src=require('fs').readFileSync('starter.js','utf8');
let tick=0,pending,diamonds=1000,slow=false;
const run=Function('dailyTaskStillAlive','addLog','sleep',src.slice(src.indexOf('  async function runDailyTurntable'),src.indexOf('  async function runMysteriousGift50'))+';return runDailyTurntable')(()=>true,()=>{},async()=>{if(++tick%7===0&&pending){pending();pending=null}});
const calls=[],claims=[];
const ob={dailyTurntableData:{_recordList:[],GetRotateCost:()=>10},getItemCountById:()=>diamonds,getMonthCardSuperDay:()=>1,
sendStartRotateDailyTurntable(paid){
 assert(!pending&&!this.dailyTurntableData.resultReward);
 calls.push(paid);
 if(!slow)pending=()=>{this.dailyTurntableData={...this.dailyTurntableData,_recordList:[...this.dailyTurntableData._recordList,1],resultReward:{}}};
},sendGetDailyTurntableReward(double){claims.push(double);pending=()=>{this.dailyTurntableData.resultReward=null}}};
const play=()=>run({OpenBoxModel:ob},1);
(async()=>{
 assert.equal((await play()).done,true);
 assert.deepEqual(calls,[false,...Array(8).fill(true)]);
 assert.deepEqual(claims,Array(9).fill(1));
 assert.equal((await play()).done,true);assert.equal(calls.length,9);
 ob.dailyTurntableData._recordList.length=2;diamonds=0;
 assert.match((await play()).note,/钻石不足/);assert.equal(calls.length,9);
 diamonds=100;slow=true;assert.match((await play()).note,/未确认/);assert.equal(calls.length,10);
 console.log('daily wheel PASS');
})();
