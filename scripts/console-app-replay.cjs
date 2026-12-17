// Local migration experiments. Only modeled inventories, no network or account session.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const text=fs.readFileSync(path.resolve(__dirname,'../console.js'),'utf8');
function slice(a,b){
 const i=text.indexOf(a),j=text.indexOf(b,i);
 assert(i>=0&&j>i,'Source boundary changed: '+a);
 return text.slice(i,j);
}
const chest=slice('async function convertDailyChests(','if(window.__ydChestExchange)');
const analyze=slice('function analyzeSpellNeeds(','function spellSummaryText(');
async function run(mode,opt){
 const calls=[];let stones=5,refines=0,waits=0;
 const actorModel={actorID:19};
 const query={day:28,limit:1000000,used:opt.used??980000,available:opt.available??20000,result:0};
 const handle=(tag,payload)=>{
   assert.equal(tag,10154);calls.push(payload.count);
   if(!payload.count){if(opt.switched)actorModel.actorID=20;return query}
   if(opt.timeout)throw Error('timeout');
   assert.equal(payload.used,query.used);assert.equal(payload.day,query.day);
   return {result:0,day:28,converted:payload.count,supremeStones:4};
 };
 const ob={getItemCountById:id=>id===10400000?(opt.stock??50000):stones,getAutoModel:()=>({isOpen:!!opt.auto}),
   Rpc(tag,p,ok,err){try{ok(handle(tag,p))}catch(e){err(e)}}};
 const g={actorModel,OpenBoxModel:ob};
 const gameRpc=mode==='promise'?async (m,t,p)=>handle(t,p):(m,t,p)=>new Promise((ok,err)=>m.Rpc(t,p,ok,err));
 const convert=vm.runInNewContext(chest+';convertDailyChests',{window:{GameGlobalYDXZ:g},gameRpc,
   sleep:async()=>{if(++waits===2&&!opt.missing)stones+=4}},{timeout:1000});
 let error='';
 try{await convert(g,()=>true,()=>{},async valid=>{assert(valid());assert.equal(stones,9);refines++})}
 catch(e){error=e.message}
 return {calls,refines,error};
}
(async()=>{
 const cases=[
   [{},[0,20000],1],[{stock:80},[0,80],1],[{available:70},[0,70],1],
   [{used:1000000},[0],0],[{switched:true},[0],0],[{auto:true},[],0],
   [{timeout:true},[0,20000],0,'不重复发送'],[{missing:true},[0,20000],0,'到账待确认']
 ];
 for(const [opt,calls,refines,error] of cases){
   const a=await run('promise',opt),b=await run('callback',opt);
   assert.deepEqual(a,b);assert.deepEqual(a.calls,calls);assert.equal(a.refines,refines);
   if(error)assert(a.error.includes(error));else assert(!a.error,a.error);
 }
 console.log('PASS '+cases.length+' cases, Web conversion against Promise and callback fixtures (no Android runtime).');
 const ids=[501,502];
 const g={Config:{KnightsItemConfig:{7:{id:7,name:'法术卡牌选择包',useType:5,useArg:42}},
   KnightsUseItemSelectConfig:{42:{rewards:ids.map(id=>({id,count:3}))}}},
   OpenBoxModel:{getItemCountById:id=>id===7?1:0},
   WarlordModel:{getWarlordList:()=>ids.map(id=>({id,Config:{type:3,activateCost:[{id,count:1}]}}))}};
 const y=vm.runInNewContext(analyze+';analyzeSpellNeeds()',{window:{GameGlobalYDXZ:g}},{timeout:1000});
 assert.deepEqual(Array.from(y.spells,x=>x.need),[1,1]);
 console.log(y.enough?'GAP: two different fragments need one each, one single-choice pack is not enough.':'OK: pack not sufficient.',{have:y.havePurple,required:y.reqPurple,enough:y.enough});
})().catch(e=>{console.error(e);process.exitCode=1});
