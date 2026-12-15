const fs=require('fs'),assert=require('node:assert/strict'),test=require('node:test');
const s=fs.readFileSync('console.js','utf8');
function setup(reject,requirePower=true){
 const item=(uid,power,attrs=[7,10])=>({uid,id:1,type:1,lv:200,comparePower:1,power,attrs:attrs.map(type=>({type,value:1}))});
 let worn=item(1,0),open=[item(2,-10),item(3,0),item(4,999,[7]),item(5,8),item(6,30)];
 const model={getOpenList:()=>open,getEquipByPart:()=>worn,updateEquipByPart:(part,v)=>worn=v};
 const G={Config:{KnightsItemConfig:{1:{subtype:1,quality:10}}}};
 const window={GameGlobalYDXZ:G,OpenBoxConst:{EquipInfo:class{constructor(v){this.power=v.power}}},AttrPowerUtil:{getNewEquipAttrDiffPower:v=>v.power}};
 const calls=[];
 async function sendRpc(tag,b){calls.push(b);return tag===10001?{result:reject?1:0,equip:open.find(e=>e.uid===b.uid),previous:worn}:{result:0,uids:b.uids}}
 const source=s.slice(s.indexOf('function matchesChestSupremeAttr'),s.indexOf('return want.every')+s.slice(s.indexOf('return want.every')).indexOf('\n  }')+4)+s.slice(s.indexOf('function syncChestEquipmentSwap'),s.indexOf('  function buildCandidateCounts('));
 const run=Function('model','G','window','sendRpc','getValidOpenList',`const chestSupremeAttrCfg={enabled:true,attrIds:[7,10],mode:'all',requirePower:${requirePower}},chestSellBatchSize=()=>30,CONFIG={},addUiMetric=()=>{},closeRewardPopups=()=>{},sleep=()=>{},chestDelay=()=>0;let soldEquipment=0;`+source+';return {equipBetterEquipment,sellAllCurrentEquipment}')(model,G,window,sendRpc,()=>open.slice());
 return {run,calls,open,model,window};
}
test('only positive real power and matching, best per slot, sell old',async()=>{
 const {run,calls,open,model}=setup();
 assert.equal(await run.equipBetterEquipment(open),1);assert.equal(model.getEquipByPart().uid,6);
 await run.sellAllCurrentEquipment();assert.deepEqual(calls[1].uids,[2,3,4,5,1]);assert.equal(open.length,0);
});
test('no improvement or mismatch even if quick flag positive',async()=>{
 const {run,calls,open}=setup();assert.equal(await run.equipBetterEquipment(open.slice(0,3)),0);assert.equal(calls.length,0);
});
test('unconfirmed swap prevents cleanup sale',async()=>{
 const {run,calls,open}=setup(true);await assert.rejects(run.equipBetterEquipment(open));await assert.rejects(run.sellAllCurrentEquipment());assert.equal(calls.length,1);
});

test('attribute only allows loss or tie and rejects mismatches',async()=>{
 for(const index of [0,1,2]){
  const {run,open,model}=setup(false,false);
  assert.equal(await run.equipBetterEquipment([open[index]]),index===2?0:1);
  assert.equal(model.getEquipByPart().uid,[2,3,1][index]);
 }
});
test('attribute only works without power calculator, sells old after wear',async()=>{
 const {run,open,window,calls}=setup(false,false);delete window.AttrPowerUtil;
 assert.equal(await run.equipBetterEquipment([open[0]]),1);
 await run.sellAllCurrentEquipment();assert.deepEqual(calls[1].uids,[3,4,5,6,1]);
});
test('old config keeps power check and explicit false survives reload',()=>{
 const read=Function('window',s.slice(s.indexOf('var CHEST_SUPREME_ATTR_KEY'),s.indexOf('  function saveChestSupremeAttrCfg'))+';return loadChestSupremeAttrCfg()');
 for(const value of [undefined,true,false])assert.equal(read({localStorage:{getItem:()=>JSON.stringify({enabled:true,requirePower:value})}}).requirePower,value!==false);
});
