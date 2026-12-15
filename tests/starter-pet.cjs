const fs=require('fs'),assert=require('assert/strict'),s=fs.readFileSync('starter.js','utf8');
const part=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const deps={dailyTaskStillAlive:()=>true,loadDailyAdvCfg:()=>({e2:{buyDiamondEgg:true,buyPackEgg:true}}),addLog:()=>{},setDailyStopReason:()=>{},sleep:async()=>{},getPetDisplayName:()=>'',getPetPackPlans:()=>({}),updateDailyRowBadge:()=>{}};
const api=Function(...Object.keys(deps),part('  function monsterPurchaseGoalReached','  function voucherPayOnce(')+part('  function isPetEnhanceUnlocked','  function getPetDisplayName')+part('  async function runPetAutoEnhance','  // 辅助：读取卡池奖励品质')+';return {runPetAutoEnhance,monsterPurchaseDenied}')( ...Object.values(deps));
const pets=[1,2,3,4].map(uid=>({id:70000+uid*100,uid,enhanceLv:25,lv:uid===1?500:499}));
const wc={11:{type:2},12:{type:1,quality:2},...Object.fromEntries(pets.map(p=>[p.id,{type:1,quality:9}]))};
const log=[],stock={301000001:1,301000002:1,301000003:1};
let seq=10;
const pm={petList:pets,petSlot:{uid:1},petAssistList:[2,3,4],checkEmptySlotCount:()=>10,checkCompOrUpgrade:(a,b)=>pets.find(p=>p.uid===b).id===11?7:6,
sendWarcraftCompRequest(a,b,comp){log.push(comp?'compose':a);if(!comp)pets.find(p=>p.uid===a).lv++;pets.splice(pets.findIndex(p=>p.uid===b),1)},
sendWarcraftSummonRequest(id){assert(stock[id]>0);stock[id]--;pets.push({uid:seq++,id:id===301000001?11:12,lv:1})}};
const g={PetModel:pm,OpenBoxModel:{getItemCountById:id=>stock[id]||0},Config:{KnightsWarcraftConfig:wc,KnightsWarcraftQualityConfig:{2:{canCompose:1}},KnightsWarcraftComposeConfig:{'12_12':{composeId:[13]}}}};
pets.push({uid:8,id:11},{uid:9,id:11});
(async()=>{
 assert(api.monsterPurchaseDenied(g,400044,'强化'));
 await api.runPetAutoEnhance(g,1);
 assert.deepEqual(log,[2,3,'compose',4]);assert.deepEqual(Object.values(stock),[0,0,0]);
 pets[1].enhanceLv=20;
 assert(api.monsterPurchaseDenied(g,608061,'蛋'));assert.equal(api.monsterPurchaseDenied(g,400044,'强化'),'');
 pets[1].id=12;assert.equal(api.monsterPurchaseDenied(g,608061,'蛋'),'');
 console.log('pet59 PASS');
})()
