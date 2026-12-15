const fs=require('fs'),assert=require('node:assert/strict')
const s=fs.readFileSync('console.js','utf8'),start=s.indexOf('var targetLv = 20, enhanceFails'),end=s.indexOf('if (!running) { slog("已手动停止")',start)
assert(start>0&&end>start)
const run=new (Object.getPrototypeOf(async()=>{}).constructor)('model','g','slp','slog','var uid=1,running=true,card;'+s.slice(start,end))
async function test(replies,stock,error,count){
 const card={lv:19,id:5,starLv:5},logs=[]
 let calls=0
 const model={getSoulCardByUid:()=>card,getStrengthenMaterial:()=>stock?{7:1}:null,Rpc(tag,p,ok){const code=replies[calls++];if(code===1||code===0)stock--;ok({result:code})},onSoulCardLevelUpGrade(){this.Rpc(11101,{},r=>{if(!r.result)card.lv++})}}
 const orig=model.Rpc
 const p=run(model,{OpenBoxModel:{getItemCountById:()=>stock}},async()=>{},m=>logs.push(m))
 if(error)await assert.rejects(p,error);else {await p;assert.equal(card.lv,20)}
 assert.equal(calls,count);assert.equal(model.Rpc,orig)
}
;(async()=>{await test([1,1,0],3,null,3);await test([1],1,/材料不足/,1);await test([],0,/材料不足/,0);await test([8],2,/结果码 8/,1);console.log('soul upgrade tests passed')})()
