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
 assert(ready(g,hero,'all_color'));await run(g);assert.equal(attempts,2);
 hero.attrLocal[0].mainAttrList[0].type=103;await run(g);assert.equal(attempts,2);
 console.log('PASS D5 goals, skip, flat vs percent attack');
})();
