const assert=require('node:assert/strict');
const src=require('fs').readFileSync('starter.js','utf8');
const rows={1:{limit:1},2:{payId:2},3:{costId:[1]},4:{limit:1},5:{},6:{payId:6},7:{payId:7},8:{limit:3},9:{costCount:[5]}};
const sent=[];
const task=Function('dailyTaskStillAlive','sleep','addLog','return ({'+src.slice(src.indexOf('id: "mall_daily_free"'),src.indexOf('id: "mall_daily_chest"')).split('\n    },')[0]+'})')(()=>true,async()=>{},()=>{});
assert.equal(task.defaultChecked,true);
rows[400011]={payId:0,timesForFree:-1,limit:1};
let vip=1,boxes=100,confirmed=true;
const records={4:1,8:1};
const g={Config:{KnightsShopConfig:{41:{goods:[...Object.keys(rows),1]}},KnightsShopGoodsConfig:rows,PayItemsConfig:{2:{cash:198},7:{cash:0}}},OpenBoxModel:{
 isOpenGoods:id=>id!==5,info:{rechargeinfo:{records:[]}},getBoxOpenCount:()=>boxes,getMonthCardSuperDay:()=>vip,
 getBuyItemCount:id=>records[id]||0,sendBuyItemsRequest(ids,counts){
 assert(counts.every(n=>n===1));sent.push(ids);if(confirmed)ids.forEach(id=>records[id]=(records[id]||0)+1)
 }}};
(async()=>{
 assert.equal((await task.run(g,1)).done,false);
 assert.deepEqual(sent,[[1,8,400011]]);
 assert.equal((await task.run(g,1)).done,true);
 assert.deepEqual(sent[1],[8]);
 assert.match((await task.run(g,1)).note,/已领取/);
 records[400011]=0;vip=0;
 assert.match((await task.run(g,1)).note,/月卡/);
 vip=1;boxes=80;assert.match((await task.run(g,1)).note,/100/);
 assert.equal(sent.length,2);
 boxes=100;confirmed=false;assert.match((await task.run(g,1)).note,/未确认/);
 assert.equal(sent.length,3);
 console.log('daily free PASS');
})();
