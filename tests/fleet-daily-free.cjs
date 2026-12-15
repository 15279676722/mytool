const assert=require('node:assert/strict');
const src=require('fs').readFileSync('starter.js','utf8');
const rows={1:{limit:1},2:{payId:2},3:{costId:[1]},4:{limit:1},5:{},6:{payId:6},7:{payId:7},8:{limit:3},9:{costCount:[5]}};
const sent=[];
const task=Function('dailyTaskStillAlive','sleep','addLog','return ({'+src.slice(src.indexOf('id: "mall_daily_free"'),src.indexOf('id: "mall_daily_chest"')).split('\n    },')[0]+'})')(()=>true,async()=>{},()=>{});
assert.equal(task.defaultChecked,true);
const g={Config:{KnightsShopConfig:{41:{goods:[...Object.keys(rows),1]}},KnightsShopGoodsConfig:rows,PayItemsConfig:{2:{cash:198},7:{cash:0}}},OpenBoxModel:{isOpenGoods:id=>id!==5,getBuyItemCount:id=>[4,8].includes(id)?1:0,sendBuyGoods:(id,count)=>sent.push([id,count])}};
(async()=>{
 await task.run(g,1);
 assert.deepEqual(sent,[[1,1],[7,1],[8,1],[8,1]]);
 console.log('daily free PASS');
})();
