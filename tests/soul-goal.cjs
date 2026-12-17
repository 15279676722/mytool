const fs=require('fs'),assert=require('node:assert/strict');
const s=fs.readFileSync('starter.js','utf8');
const caps={einherjarMode:'all_color_atk'};
const hero={uid:1,quality:8,refineMaxLevel:2,attrLocal:[7,8].map(starLv=>({starLv,mainAttrList:[{type:103}]}))};
const g={OpenBoxModel:{},OpenBoxActivityModel:{},EinherjarModel:{einherjarInfo:{heroList:{1:hero}}},Config:{EinherjarConfig:{},KnightsAttributeConfig:{3:{name:'攻击',type:1},103:{name:'攻击',type:2}}}};
let attempts=0,skip=false;
const {run,ready}=Function('recruitPowerCaps','window','loadDailyAdvCfg','setDailyStopReason','refineEinherjarKeepRedOrColor',
 s.slice(s.indexOf('  function getTranscendentEinherjars'),s.indexOf('  async function refineEinherjarKeep'))+
 s.slice(s.indexOf('  async function runPagoda48AndEinherjar'),s.indexOf('    var pPlans',s.indexOf('  async function runPagoda48AndEinherjar')))+
 '}return {run:runPagoda48AndEinherjar,ready:soulReady}')(caps,{OpenBoxUtil:{ConvertLanguageToText:x=>x}},()=>({d5:{skipIfDone:skip}}),()=>{},()=>attempts++);
(async()=>{
 await run(g);assert.equal(attempts,1);
 skip=true;await run(g);assert.equal(attempts,1);
 skip=false;hero.attrLocal[0].starLv=8;hero.attrLocal[0].mainAttrList[0].type=3;
 hero.attrLocal[0].subAttrList=[{type:103},{type:103},{type:103}];
 assert.equal(ready(g,hero,'all_color_atk'),false);
 const ten={refineMaxLevel:10,attrLocal:Array.from({length:10},(_,i)=>hero.attrLocal[i<3?0:1])};
 assert.equal(ready(g,ten,'all_color_atk'),false);
 assert(ready(g,hero,'all_color'));await run(g);assert.equal(attempts,2);
 hero.attrLocal[0].mainAttrList[0].type=103;await run(g);assert.equal(attempts,2);
 assert(ready(g,ten,'all_color_atk'));
 console.log('PASS D5 goals, skip, flat vs percent attack');
})();

const plan=Function('GOLD_ITEM_ID','DIAMOND_ITEM_ID',s.slice(s.indexOf('  class SoulRollbackStop'),s.indexOf('  async function refineEinherjarKeep'))+';return soulRollbackPlan')(10100000,10300000);
const price=n=>({8:{rollBackCost:[{id:10100000,count:n*1000}],rollBackDiamondCost:[{id:10300000,count:n}]}});
const back=(gold,dia)=>plan({7:price(36),6:price(32)},8,[7,7,6].map((starLv,i)=>({starLv,serverAttrIndex:i*2})),gold,dia);
assert.deepEqual(back(68000,36),{map:{0:0,2:1,4:0},goldUsed:68000,diamondUsed:36});
assert.equal(back(10597,104).diamondUsed,104);
assert.equal(back(104000,0).diamondUsed,0);
assert.throws(()=>back(68000,35),/需 36 钻/);
console.log('PASS D5 gold first, mixed payment, diamond fallback and insufficient funds');
