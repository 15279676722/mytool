const fs=require('fs'),assert=require('assert/strict'),s=fs.readFileSync('starter.js','utf8');
const part=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const purchases=[],eggConfig={buyDiamondEgg:true,buyPackEgg:true};
const deps={buildPackPlans:()=>({}),PET_ENHANCE_ORE_PACK_DEFS:[],specialistState:null,gameRpc:async(m,op,p)=>{
 assert.equal(op,11407);purchases.push(p.count);stock[p.itemId]+=p.count;
},recruitPowerCaps:{petAssistLv:299},errorText:e=>{throw e},artifactDailyNative:async(m,k,a)=>m[k](...a),runGrowthPetSkillRefine:async()=>{},dailyTaskStillAlive:()=>true,loadDailyAdvCfg:()=>({e2:eggConfig}),addLog:()=>{},setDailyStopReason:()=>{},sleep:async()=>{},getPetDisplayName:()=>'',getPetPackPlans:()=>({}),updateDailyRowBadge:()=>{}};
const api=Function(...Object.keys(deps),part('  function monsterAssistsGoalReached','  function voucherPayOnce(')+part('  function isPetEnhanceUnlocked','  function getPetDisplayName')+part('  async function runPetAutoEnhance','  // 辅助：读取卡池奖励品质')+';return {runPetAutoEnhance,monsterPurchaseDenied}')( ...Object.values(deps));
const pets=[1,2,3,4].map(uid=>({id:70000+uid*100,uid,enhanceLv:25,lv:uid===1?500:299}));
const wc={11:{type:2},12:{type:1,quality:2},...Object.fromEntries(pets.map(p=>[p.id,{type:1,quality:9}]))};
const log=[],stock={301000001:1,301000002:1,301000003:1};
let seq=10;
const pm={petList:pets,petSlot:pets[0],petAssistList:[2,3,4],checkEmptySlotCount:()=>10,checkCompOrUpgrade:(a,b)=>pets.find(p=>p.uid===b).id===11?7:6,
sendWarcraftCompRequest(a,b,comp){log.push(comp?'compose':a);if(!comp)pets.find(p=>p.uid===a).lv++;pets.splice(pets.findIndex(p=>p.uid===b),1)},
sendWarcraftSummonRequest(id){assert(stock[id]>0);stock[id]--;pets.push({uid:seq++,id:id===301000001?11:12,lv:1})}};
const g={PetModel:pm,OpenBoxModel:{getItemCountById:id=>stock[id]||0},Config:{KnightsWarcraftConfig:wc,KnightsWarcraftQualityConfig:{2:{canCompose:1}},KnightsWarcraftComposeConfig:{'12_12':{composeId:[13]}}}};
pets.push({uid:8,id:11},{uid:9,id:11});
(async()=>{
 assert(api.monsterPurchaseDenied(g,400044,'强化'));
 deps.recruitPowerCaps.petAssistLv=300;
 await api.runPetAutoEnhance(g,1);
 assert.deepEqual(log,[2,3,'compose',4]);assert.deepEqual(Object.values(stock),[0,0,0]);
 // A fourth brilliant pet must not stop purchases before the configured assist goal.
 stock[10300000]=9000;
 Object.assign(eggConfig,{buyPackEgg:false,maxDiamondEgg:150});
 deps.recruitPowerCaps.petAssistLv=301;
 await api.runPetAutoEnhance(g,1);
 assert.deepEqual(purchases,[1]);
 deps.recruitPowerCaps.petAssistLv=300;
 await api.runPetAutoEnhance(g,1);
 assert.deepEqual(purchases,[1]);
 delete stock[10300000];
 pets.splice(4);
 const spare={uid:41,id:12,slot:0,lv:1}, spirit={uid:42,id:11,inBag:true,slot:-2};
 pets.push(spare,spirit);
 pets[1].lv=299;
 pm.slotInfoList=[{uid:41}];pm._inBagPetList=[spirit];
 pm.checkEmptySlotCount=()=>Number(pm.slotInfoList[0].uid<0);
 const moves=[];
 pm.sendWarcraftPutBagRequest=(uid,inBag,slot)=>{
   moves.push(uid);
   const p=pets.find(p=>p.uid===uid);
   Object.assign(p,{inBag,slot});
   if(inBag)pm._inBagPetList.push(p);
   else pm._inBagPetList=pm._inBagPetList.filter(v=>v.uid!==uid);
   pm.slotInfoList[0].uid=inBag?-1:uid;
 };
 await api.runPetAutoEnhance(g,2);
 assert.deepEqual(moves,[41,42]);assert.equal(pets[1].lv,300);
 // 16 occupied positions plus main, warehouse 1983. The client still reports one free slot.
 pets.splice(4);moves.length=0;
 const field=Array.from({length:16},(_,slot)=>({uid:100+slot,slot,lv:1,id:slot===1?12:13,lock:slot>1}));
 wc[13]={type:1,quality:8,star:1};
 const bag=Array.from({length:1983},(_,i)=>({uid:200+i,slot:-2,lv:1,id:i===0?11:i===1?12:13,inBag:true,lock:i>1}));
 for(let i=1;i<=3;i++){pets[i].slot=i+12;field[i+12]=pets[i]}
 pets.push(...field.slice(0,13),...bag);
 pm.slotInfoList=field.map(p=>({uid:p.uid}));pm._inBagPetList=bag;
 pm.checkEmptySlotCount=()=>1;
 const oldComp=pm.sendWarcraftCompRequest;
 pm.sendWarcraftCompRequest=(a,b,comp)=>{
   const material=pets.find(p=>p.uid===b);
   pm.slotInfoList[material.slot].uid=-1;
   oldComp(a,b,comp);
 };
 deps.recruitPowerCaps.petAssistLv=299;
 pets[1].lv=298;
 stock[301000001]=1;
 let attempts=0;
 pm.sendWarcraftSummonRequest=id=>{
   assert(pets.length<2000);assert(pm.slotInfoList.some(p=>p.uid<0));
   attempts++;stock[id]--;
 };
 await api.runPetAutoEnhance(g,3);
 assert.deepEqual(moves,[100,200,201]);assert.equal(pets[1].lv,299);
 assert.equal(pets.length,1998);assert.equal(attempts,1);
 for(const uid of [8881,8882]){
   const lock={uid,inBag:true,lock:true,slot:-2,lv:1,id:13};
   pets.push(lock);pm._inBagPetList.push(lock);
 }
 stock[301000001]=1;
 await api.runPetAutoEnhance(g,4);
 assert.equal(attempts,1);assert.equal(stock[301000001],1);
 assert.equal(pets.length,2000);
 console.log('PASS full field, incorrect free count, warehouse feeding, merge, capacity and locks');
 // 主动寄存，不要求场上已满。仓库满后延迟重试，重试前重新核对锁定状态。
 pets.splice(4);stock[301000001]=0;
 const extra={uid:9901,id:13,slot:0,lv:1};
 pets.push(extra);pm._inBagPetList=[];pm.slotInfoList=[{uid:9901},{uid:-1}];
 const store=pm.sendWarcraftPutBagRequest;
 let tries=0;
 pm.sendWarcraftPutBagRequest=(...args)=>{
   if(++tries===1)throw Error('warcraft_bag_full');
   store(...args);
 };
 await api.runPetAutoEnhance(g,5);
 assert.equal(tries,2);assert(extra.inBag);
 extra.inBag=false;extra.slot=0;pm.slotInfoList[0].uid=9901;pm._inBagPetList=[];
 tries=0;pm.sendWarcraftPutBagRequest=()=>{tries++;throw Error('warcraft_capacity_full')};
 await api.runPetAutoEnhance(g,6);assert.equal(tries,3);assert(!extra.inBag);
 tries=0;pm.sendWarcraftPutBagRequest=()=>{tries++;extra.lock=true;throw Error('仓库已满')};
 await api.runPetAutoEnhance(g,7);assert.equal(tries,1);assert(!extra.inBag);
 console.log('PASS proactive parking, retry, retry limit, lock recheck');
 const block=Function('translatedText',part('  let crystalTable','  async function runRarityAutoRecruit')+';return rarityCrystalBlock')(x=>x);
 g.Config.KnightsItemConfig={123:{name:'星淬晶'}};
 stock[123]=10;assert.equal(block(g),'');
 stock[123]=9;assert.match(block(g),/不足10/);
 stock[123]=0;assert.match(block(g),/不足10/);
 g.Config.KnightsItemConfig={};assert.match(block(g),/未识别/);
 pets[1].enhanceLv=20;
 assert(api.monsterPurchaseDenied(g,608061,'蛋'));assert.equal(api.monsterPurchaseDenied(g,400044,'强化'),'');
 pets[1].id=12;assert.equal(api.monsterPurchaseDenied(g,608061,'蛋'),'');
 console.log('pet59 PASS');
})()
