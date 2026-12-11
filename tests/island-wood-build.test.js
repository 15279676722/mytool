const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),src=fs.readFileSync('starter.js','utf8');
const a=src.indexOf('  async function buildIslandWithWood('),b=src.indexOf('\n  async function executeIslandFleetCommand',a);
function setup({full=false,record=false,unchanged=false,badReply=false}={}){
 const inventory={17100001:3,17100002:5},calls=[],logs=[];const m={camp:1,stage:2,_campInfo:null,get campInfo(){return this._campInfo},sendUseWood(){calls.push(['chat']);}},camp={camp:1,lv:full?99:0,exp:0,record:record?[{id:1}]:[]};
 const ctx={Date,Number,Object,Math,starterGeneration:1,window:{__YD_STARTER_GENERATION__:1},sleep:async()=>{},errorText:e=>e.message,islandLog:s=>logs.push(s),islandFleetRpc:async(m,tag,data)=>{
 calls.push([tag,data]);if(tag===13108)return {info:JSON.parse(JSON.stringify(camp))};if(tag===13109){if(!unchanged)inventory[data.item.id]-=data.item.count;camp.record.push(data.item);return badReply?{}:{info:JSON.parse(JSON.stringify(camp))};}if(tag===13112){camp.lv=1;camp.exp=65;camp.record=[];return {lv:1,exp:65};}throw Error(tag);}};
 const g={IslandModel:m,OpenBoxModel:{getItemCountById:id=>inventory[id]||0},Config:{IslandBaseConfig:{woodAddExp:{17100001:5,17100002:10}},IslandSupplyShipConfig:{0:{exp:3000},1:{exp:6000}}}};
 vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);return {ctx,g,inventory,calls,logs};
}
(async()=>{let h=setup();const result=await h.ctx.buildIslandWithWood(h.g);assert.match(result.message,/8个/);assert.equal(h.calls.filter(c=>c[0]===13109).length,2);assert.equal(h.calls.filter(c=>c[0]===13112).length,1);assert.equal(h.calls.filter(c=>c[0]==='chat').length,2);assert.equal(h.g.IslandModel.campInfo.lv,1);
 h=setup({full:true});await h.ctx.buildIslandWithWood(h.g);assert.equal(h.calls.length,1);
 h=setup({record:true});h.inventory[17100001]=h.inventory[17100002]=0;await h.ctx.buildIslandWithWood(h.g);assert.equal(h.calls.filter(c=>c[0]===13112).length,1);
 h=setup({unchanged:true});await assert.rejects(h.ctx.buildIslandWithWood(h.g),/消耗未确认/);assert.equal(h.calls.filter(c=>c[0]===13109).length,1);assert.equal(h.calls.filter(c=>c[0]===13112).length,0);
 h=setup({badReply:true});await assert.rejects(h.ctx.buildIslandWithWood(h.g),/结果待确认/);assert.equal(h.calls.filter(c=>c[0]===13109).length,1);
 console.log('PASS island construction: all wood types, native camp notification, one confirmed construction; max level skip, existing records, ambiguous replies and unchanged inventory stop without repeat');
})().catch(e=>{console.error(e);process.exitCode=1;});
