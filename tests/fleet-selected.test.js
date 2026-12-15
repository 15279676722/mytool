const assert=require('node:assert/strict'),s=require('fs').readFileSync('fleet-launcher/launcher.js','utf8');
const calls=[],ids=['a','ab','abc'],run=Function('config','instances','startFleetOperation','sendAccountCommand',s.slice(s.indexOf('async function runCheckedFleetAction'),s.indexOf('function startFleetOperation('))+';return runCheckedFleetAction')({accounts:ids.map(id=>({id}))},new Map(ids.slice(0,2).map(id=>[id,{cdp:{connected:true}}])),(a,l)=>{calls.push([a,l]);return {count:l.length}},async(id,a)=>{calls.push([a,id]);return {ok:true}});
require('node:test')('Only selected IDs, deduplication, offline and invalid selections', async()=>{
 for(const action of ['launch','restart','close','start_starter','stop_starter']){
   for(const bad of [undefined,[],['ab','missing']])await assert.rejects(run({action,ids:bad}));
   await run({action,ids:['ab','ab','abc']});
   assert.deepEqual(calls.splice(0),[[action,action.endsWith('starter')?'ab':['ab','abc']]]);
 }
});
