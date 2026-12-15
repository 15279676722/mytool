const fs=require('fs'),assert=require('assert/strict');
global.window=global;global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
require('../activity-draw.js');require('../home-runner.js');
async function draw(egg){
 let count=0,tickets=egg?5:12,coin=0,boxes=0,calls=[];
 const a={id:1,recordList:[]},row={bought:()=>count,left:()=>1-count,pays:[{id:2,count:1}],title:'兑换项',idx:11};
 const c={egg,tickets:()=>tickets,base:{reward:[3]},a,valid:()=>true,count:id=>id===3?boxes:coin,
 ob:{Rpc(tag,b,ok){coin++;boxes=0;ok({result:0})}},
 m:{sendActivityReward(id,mod,idx,n,ok){calls.push([mod,idx,n]);if(!mod){tickets-=idx;if(egg)boxes++;else a.recordList=[1]}else if(!egg&&mod===1){coin++;a.recordList=[]}else{count+=n;coin-=n}ok({result:0})}}};
 await YDActivityDraw.execute(c,[row],0,()=>true,()=>{});
 assert.equal(count,1);assert.equal(tickets,2);assert.deepEqual(calls.at(-1),[egg?1:2,11,1]);
}
function home(){
 const x={h:{getUpgradeTasks:()=>[],getDailyTasks:()=>[],fieldList:[],talentList:[{id:1,level:3},{id:2,level:1}],getBlockConfig:()=>({name:1,cost:[{id:4000000,count:10}]}),checkBlockCanUpgrade:()=>true},c:{},text:String,n:()=>10};
 assert.deepEqual(YDHome.plan(x,{train:true},1).args,[2]);
 x.h.talentList[1].endTime=300002;assert.deepEqual(YDHome.plan(x,{train:true,speed:true},1).args,[2,2]);
 x.h.getUpgradeTasks=()=>[{status:10,type:9,id:5}];x.desc=String;assert.equal(YDHome.plan(x,{},1).method,'sendGardeTaskReq');
 x.h.getUpgradeTasks=()=>[];x.h.fieldList=[{id:4,status:1,type:1,plantId:0}];x.h.getCanUnlockFieldCount=()=>0;x.h.getPlantLevel=()=>1;x.h.isEnoughStrength=()=>true;x.h.getStrengthCount=()=>3;x.h.isCanSow=()=>true;x.h.getField=id=>x.h.fieldList.find(f=>f.id===id);x.c={GrangePlantLevelConfig:{},GrangePlantConfig:[{type:1,id:20},{type:1,id:21}],KnightsItemConfig:{21:{name:21}}};
 assert.deepEqual(YDHome.plan(x,{farm:true,1:21},1).args,[{4:21}]);
 x.h.fieldList[0].plantId=21;x.h.fieldList[0].endTime=4000000;x.c.GrangeBaseConfig={manure:{4000011:3600}};
 assert.deepEqual(YDHome.plan(x,{farm:true,fertilize:true},1).args,[{4:{id:4000011,count:2}}]);
 x.h.fieldList=[1,2,3,4].map(id=>({id,type:1,status:1,plantId:0,level:id}));x.n=id=>id===21?2:3;
 const sow=YDHome.plan(x,{farm:true,1:21},1);assert.equal(sow.method,'sendGrangeFieldOneKeySowReq');assert.deepEqual(sow.args,[{4:21,3:21}]);
 x.h.getField(4).plantId=21;assert(!sow.done());x.h.getField(3).plantId=21;assert(sow.done());
 x.h.fieldList.forEach(f=>{f.plantId=21;f.endTime=4000000});
 const fer=YDHome.plan(x,{farm:true,fertilize:true},1);assert.equal(fer.method,'sendGrangeFieldOneKeyFertilizerReq');assert.deepEqual(fer.args,[{1:{id:4000011,count:2},2:{id:4000011,count:1}}]);
 x.h.getField(1).endTime=1;assert(!fer.done());x.h.getField(2).endTime=2;assert(fer.done());
 const harvest=YDHome.plan(x,{farm:true},4000001);assert.deepEqual(harvest.args,[[1,2,3]]);assert(!harvest.done());
 x.h.fieldList.forEach(f=>f.plantId=0);assert(harvest.done());assert(!YDHome.plan(x,{farm:true,1:-1},1));
}
function soul(){
 let s=fs.readFileSync('starter.js','utf8'),f=Function(s.slice(s.indexOf('function findSoulCardInlayPlan'),s.indexOf('function startSoulCardInlayTask'))+';return findSoulCardInlayPlan')();
 const g={Config:{SoulCardEquipConfig:{1:{slotType:2},2:{slotType:2}},SoulCardConfig:{1:{quality:7,cardType:2},2:{quality:8,cardType:2}}}};
 const m={getSlotLocked:()=>false,getEquipSoulCardBySlotId:id=>id===1,getBagSoulCardsByType:()=>[{uid:10,id:1},{uid:12,id:2}],checkInlaySameCard:()=>true};
 const plan=f(g,m,true);assert.equal(plan.slot,2);assert.equal(plan.card.uid,12);
}
(async()=>{home();soul();await draw(true);await draw(false);console.log("PASS")})()
