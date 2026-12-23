const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(require.resolve('../starter.js'),'utf8');
const block=src.slice(src.indexOf('  const huntTaskState ='),src.indexOf('  var towerTaskState ='));
let calls=[],paid=0,beforePay=()=>{},balances={},status=1;
const {step,deal,farm,summary,daily,row}=new Function('translatedText','gameRpc','rpcSucceeded','addLog','voucherPayOnce',
  block+src.slice(src.indexOf('  function huntGrowthRow('),src.indexOf('  function buildGrowthProgress('))+';return {row:huntGrowthRow,step:huntStep,deal:huntDeal,farm:huntFarm,summary:huntSummary,daily:runHuntDaily}')(
  x=>x||'',async(m,id,p)=>{calls.push([id,p]);if(id===10814)return {result:0,upgradetime:0};if(id===10815)return {result:0,level:info.level+1,exp:0,upgradetime:0};return {result:0,attrs:[{type:7}],data:{fishList:[]},exp:1}},
  x=>x.result===0,()=>{},async(id,n,label,guard)=>{beforePay();if(!guard())return {ok:false};paid+=n;return {ok:true}});
const act={id:6047,isOpenActivity:()=>true};
const info={unlockedScene:1,scene:1,level:1,exp:0,food:30400001,tools:[1,2,3,4].map(id=>({id,attrs:[{type:7}],quality:1}))};
const m={info,getTaskData:()=>({status}),consumeNowBait(){},isCanPutFishIntoFishBox:()=>false,
 getFishAttribute:f=>[{type:f.attack?9:8,value:f.attack||1}],getFishTypeInfo:()=>[old]};
let old;
const c={KnightsFishSceneConfig:{1:{},2:{unlockTaskGroup:42},3:{unlockTaskGroup:43}},KnightsFishTaskGroupConfig:{42:{tasks:[11]},43:{tasks:[12]}},KnightsFishTaskConfig:{12:{type:39,targetValue2:2}},
 KnightsFishBoxConfig:{1:{orderSilverCost:[1]},9:{orderSilverCost:[1]}},KnightsActivityType47BaseConfig:{6047:{shopId:[1]}},
 KnightsPackageConfig:{1:{ShopGoodsId:2}},KnightsShopGoodsConfig:{2:{switch:1,limit:5,payId:3}},
 KnightsFishEquipConfig:{1:{recoinCostCoeA:1,recoinCostCoeB:0,recoinCostQy:[1],recoinDiamondCostCoeA:5,recoinDiamondCostCoeB:0,recoinDiamondCostQy:[1]}},
 KnightsAttributeConfig:{7:{name:'活力'},8:{name:'饲养员'},9:{name:'攻击力'}},KnightsItemConfig:{2:{quality:6}},KnightsFishConfig:{},
 KnightsFishBaitConfig:{},KnightsSettingConfig:{FishCostEnergy:1}};
const g={Config:c,FishingModel:m,OpenBoxActivityModel:{GetActivityDataById:id=>id===6047?act:null},
 OpenBoxModel:{info:{rechargeinfo:{records:[]}},isSystemOpen:()=>true,getPlayerLv:()=>50,getBuyItemCount:()=>0,
 getItemCountById:id=>balances[id]||0}};
const ctx={alive:()=>true,info,owner:'mock'};
async function check(id) {calls=[];await step(g,ctx);assert.deepEqual(calls.map(x=>x[0]),id?[id]:[])}
(async()=>{
 status=2;await check(10820);assert.equal(info.unlockedScene,2);
 status=1;await check(10823);assert.equal(info.scene,2);
 c.KnightsFishSceneConfig[1].fishes=[101];c.KnightsFishConfig[101]={type:2,needBaits:[30400002]};
 c.KnightsFishBaitConfig[30400002]={id:30400002};balances[30400002]=1;
 await check(10823);assert.equal(info.scene,1);
 assert.equal(farm(g).requiredBait,30400002);
 status=2;await check(10820);await check(10823);assert.equal(info.scene,3);
 info.tools[0].attrs=[];balances[10300000]=10;await check(10818);assert.equal(calls[0][1].useDiamond,true);
 await check(10819);assert.equal(info.tools[0].attrs[0].type,7);
 info.level=9;balances[12000000]=1;await check(10812);
 info.exp=0;balances[12000000]=0;
 beforePay=()=>info.level=10;await assert.rejects(check(),/未确认/);assert.equal(paid,0);
 await check(10818);assert.equal(calls[0][1].id,1);assert.equal(paid,0);
 info.tools[0].replaceAttrs=[{type:8}];await check(10819);
 for(const t of info.tools)t.attrs=[{type:8}];
 balances[12300000]=10;balances[30400002]=1;c.KnightsFishBaitConfig[30400002]={id:30400002};
 await check(10822);await check(10811);assert.equal(paid,0);
 c.KnightsFishBaseConfig={multiLevel:10};
 balances[12300000]=60;
 for(const [bait,expected] of [[30,15],[14,5],[4,1]]){
   balances[30400002]=bait;await check(10811);assert.equal(calls[0][1].count,expected);
   assert.ok(row(g).note.includes('上次 '+expected+'倍'));assert.match(summary(g),new RegExp('上次 '+expected+'倍'));
 }
 assert.match(summary(g),/饲养员 4\/4/);assert.match(summary(g),/体力 60/);assert.match(row(g).note.slice(0,140),/Lv.10.*体力 60.*饲养员 4\/4.*上次 1倍/);
 c.KnightsFishBaseConfig.multiLevel=11;balances[30400002]=30;
 await check(10811);assert.equal(calls[0][1].count,1);
 info.level=9;beforePay=()=>{};ctx.owner='mock2';balances[10300000]=0;
 await check();await check();assert.equal(paid,5);
 for(const [i,name] of ['雪鹿王','恐鸭','疣猪','灵魂鹿','限定'].entries()) {
   c.KnightsFishConfig[1]={type:i===4?6:i+1,name};c.KnightsFishConfig[2]={type:i===4?6:i+1,name:'其他'};
   old={uid:3,id:1,len:1,attack:10};
   assert.equal(deal(g,{uid:4,id:2,len:500})[0],0);
   assert.equal(deal(g,{uid:4,id:1,len:2,attack:12})[0],2);
 }
 c.KnightsFishConfig[3]={type:6,name:'限定攻击'};
 old={uid:1,id:3,len:1,attack:5};
 assert.equal(deal(g,{uid:2,id:2,len:99})[0],0);
 old={uid:2,id:2,len:99};
 assert.equal(deal(g,{uid:1,id:3,len:1,attack:5})[0],2);
 c.KnightsFishConfig[4]={type:5,effectType:[]};
 assert.deepEqual(deal(g,{uid:5,id:4}),[0,[5]]);
 // 模拟15倍捕猎中，上阵遭到服务端拒绝，同步后发现同类栏位已满。
 let syncs=0,actions=[],reply;
 const caught={id:3,uid:26,len:4,attack:9};
 m.currentFishInfoList=[caught];m.isCanPutFishIntoFishBox=()=>true;
 m.handleFishDeal=(...args)=>{actions.push(args[0]);reply=args[5];};
 m.recoverFishState=()=>{syncs++;m.info={...m.info};};
 await step(g,ctx);await step(g,ctx);
 assert.deepEqual(actions,[1]);
 reply({result:7});await step(g,ctx);assert.equal(syncs,1);
 m.isCanPutFishIntoFishBox=()=>false;
 old={uid:2,id:2,len:99};
 await step(g,ctx);assert.deepEqual(actions,[1,2]);
 reply({result:7});await step(g,ctx);assert.equal(syncs,2);
 for(let i=0;i<10;i++)await step(g,ctx);
 assert.deepEqual(actions,[1,2]);assert.equal(ctx.pause,'等待处理猎物');
 assert.match(summary(g),/返回码 7/);
 m.currentFishInfoList=[{uid:27,id:4}];
 await step(g,ctx);assert.deepEqual(actions,[1,2,0]);
 reply({result:0});m.currentFishInfoList=[{uid:28,id:4}];
 await step(g,ctx);assert.deepEqual(actions,[1,2,0,0]);
 // 模拟农场升级倒计时直接使用加速券（10814 + 10815）完成升级
 m.info=info;ctx.info=info;m.currentFishInfoList=[];info.level=1;info.exp=1;info.upgradetime=Math.floor(Date.now()/1000)+650;
 balances[10700000]=100;calls=[];
 await step(g,ctx);
 assert.deepEqual(calls.map(x=>x[0]),[10814,10815]);
 assert.equal(calls[0][1].count,3);assert.equal(calls[0][1].useDiamond,false);
 assert.equal(info.level,2);assert.equal(info.upgradetime,0);
 // 模拟10级前即使未开第3农场且体力充足也优先买光捕猎礼包（整档一次买光剩余限购）
 c.KnightsFishBoxConfig[2]={orderSilverCost:[1]};
 info.unlockedScene=1;info.scene=1;info.level=2;info.exp=0;info.upgradetime=0;
 status=1;balances[12300000]=50;for(const t of info.tools)t.attrs=[{type:7}];
 ctx.owner='mock3';paid=0;calls=[];
 await step(g,ctx);
 assert.equal(paid,5);assert.equal(ctx.progressed,true);assert.deepEqual(calls,[]);
 // 模拟9级满进度升10级前优先买完礼包，不提前发10813
 info.level=9;info.exp=1;ctx.owner='mock4';paid=0;calls=[];
 await step(g,ctx);
 assert.equal(paid,5);assert.deepEqual(calls,[]);
 // 模拟捕猎委托自动配置为：史诗及以上+且满足+攻击/任意+自动提交订单+15倍加速（仅变更时保存）
 let savedDelegate=0;
 m._atuoFishingModel={qualitySelectIndex:0,conditionOperator:0,isOpenCondition1:false,filter11SelectIndex:0,filter12SelectIndex:0,isOpenCondition2:true,filter21SelectIndex:1,filter22SelectIndex:1,isOpenNewRecordStop:true,isOpenAttrBetterStop:true,isOpenAutoSubmitOrder:false,isOpenMulti:true,isOpenMulti15:false,saveRecord(){savedDelegate++;}};
 info.level=10;info.exp=0;
 await step(g,ctx);
 assert.equal(savedDelegate,1);
 assert.equal(m._atuoFishingModel.qualitySelectIndex,2);
 assert.equal(m._atuoFishingModel.conditionOperator,1);
 assert.equal(m._atuoFishingModel.isOpenCondition1,true);
 assert.equal(m._atuoFishingModel.filter11SelectIndex,3);
 assert.equal(m._atuoFishingModel.isOpenAutoSubmitOrder,true);
 assert.equal(m._atuoFishingModel.isOpenMulti,false);
 assert.equal(m._atuoFishingModel.isOpenMulti15,true);
 // 模拟未到 info.fish.time 上钩完成时间时不抢跑发 handleFishDeal（含本机与服务端时钟偏差）
 global.window={GameServer:{serverTimeMilli:Date.now()-110000,serverTime:Math.floor((Date.now()-110000)/1000)}};
 info.fish={time:global.window.GameServer.serverTimeMilli+2000,fishList:[{uid:30,id:4}]};
 m.currentFishInfoList=info.fish.fishList;actions=[];
 m.handleFishDeal=(...args)=>{actions.push(args[0]);};
 const waitDelay=await step(g,ctx);
 assert.deepEqual(actions,[]);assert.ok(waitDelay>=1000);assert.equal(savedDelegate,1);
 delete global.window;
 info.fish=null;
 // 模拟替换失败时立即回调同步，避免因本地uid互换导致错误出售旧猎物
 info.level=10;info.exp=0;
 const caught2={id:3,uid:31,len:5,attack:12};
 old={uid:2,id:2,len:99};
 m.currentFishInfoList=[caught2];m.isCanPutFishIntoFishBox=()=>false;
 syncs=0;actions=[];
 m.handleFishDeal=(...args)=>{
   actions.push(args[0]);
   if(args[0]===2){caught2.uid=2;caught2.id=2;}
   reply=args[5];
 };
 m.recoverFishState=()=>{syncs++;caught2.uid=31;caught2.id=3;m.info={...m.info};};
 await step(g,ctx);assert.deepEqual(actions,[2]);
 reply({result:7});assert.equal(syncs,1);
 await step(g,ctx);assert.deepEqual(actions,[2]);
 await step(g,ctx);assert.deepEqual(actions,[2]);assert.equal(ctx.pause,'等待处理猎物');
 // 模拟15倍捕猎中批量出售所有非保留猎物（1次10810卖光，跳过需要替换的猎物）
 m.currentFishInfoList=[{uid:41,id:4},{uid:42,id:3,len:5,attack:12},{uid:43,id:4},{uid:44,id:4}];
 old={uid:2,id:2,len:99};m.isCanPutFishIntoFishBox=()=>false;
 let batchCalls=[];
 m.handleFishDeal=(...args)=>{batchCalls.push(args.slice(0,5));};
 await step(g,ctx);
 assert.deepEqual(batchCalls,[[0,[41,43,44],undefined,undefined,undefined]]);
 console.log('捕猎分阶段模拟通过');
})().catch(e=>{console.error(e);process.exitCode=1});
