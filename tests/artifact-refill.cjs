const fs=require('fs'),assert=require('node:assert/strict');
const s=fs.readFileSync('console.js','utf8'),refill=Function(s.slice(s.indexOf('  async function refillComposeMaterials'),s.indexOf('  function openArtifactComposePanel'))+';return refillComposeMaterials')();
const needs=[['混沌火焰',{id:14300000,count:1},14300000,1022,500],['百炼石',{id:14400000,count:4},14400000,1023,300]];
function setup({diamonds=2000,stone=1,fire=0,mode=''}={}){
 const bag={10300000:diamonds,14300000:fire,14400000:stone},calls=[],goods={};let active=true;
 for(const [,,item,shop,price] of needs)goods[shop]={switch:1,showAwardType:item,payId:0,count:1,costId:[10300000],costCount:[price]};
 const g={Config:{KnightsShopGoodsConfig:goods},OpenBoxModel:{getItemCountById:i=>bag[i],Rpc(tag,{index,count},ok){
 assert.equal(tag,10020);calls.push([index,count]);if(mode==='reject')return ok({result:7});
 if(mode!=='late')bag[goods[index].showAwardType]+=count;
 if(mode==='stop')active=false;ok({result:0})}}};
 return {calls,goods,run:(enabled=true,items=needs)=>refill(g,items,enabled,()=>active,()=>{},async()=>{})}
}
(async()=>{
 let t=setup();await t.run();await t.run();assert.deepEqual(t.calls,[[1022,1],[1023,3]]);
 t=setup();await t.run(true,needs.slice(1));assert.deepEqual(t.calls,[[1023,3]]);
 t=setup({diamonds:1399});await assert.rejects(t.run(),/1400/);assert.equal(t.calls.length,0);
 t=setup();await assert.rejects(t.run(false),/关闭/);assert.equal(t.calls.length,0);
 t=setup();t.goods[1023].costCount=[600];await assert.rejects(t.run(),/价格/);assert.equal(t.calls.length,0);
 for(const mode of ['reject','late','stop']){t=setup({mode});await assert.rejects(t.run());assert.equal(t.calls.length,1)}
 console.log('PASS exact shortage, single material, balance, disabled, changed price, rejected, delayed, cancelled');
})().catch(e=>{console.error(e);process.exitCode=1})
