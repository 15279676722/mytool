const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
for(const [file,prefix,name] of [['starter.js','GROWTH_','runGrowthPetSkillRefine'],['console.js','','runBattlePetRefine']]){
 const src=fs.readFileSync(file,'utf8'),a=src.indexOf('  var '+prefix+'PET_REFINE_TARGETS ='),b=src.indexOf('\n  }',src.indexOf('async function '+name,a));
 const run=Function('updateDailyRowBadge','sleep','ydWorkerSetTimeout',src.slice(a,b+4)+';return '+name)(()=>{},async()=>{},f=>f());
 const ids=[30103,20103,30102,20102],skills=v=>v.map(id=>({id}));
 async function test(current,preview,rolls,expected,quality=9){
 let pet={id:1,uid:1,refineCount:0,passiveSkillList:skills(current),refiningSkillList:skills(preview)},calls=[];
 const g={PetModel:{petSlot:{uid:1},getPetByUid:()=>pet,replacePet:(_,p)=>pet=p,Rpc(tag,p,cb){
 calls.push(tag);
 if(tag===11409){assert.equal(p.useDiamond,false);assert(rolls.length);cb({warcraft:{...pet,refineCount:pet.refineCount+1,refiningSkillList:skills(rolls.shift())}})}
 else cb({warcraft:{...pet,passiveSkillList:p.giveup?pet.passiveSkillList:pet.refiningSkillList,refiningSkillList:[]}})
 }},Config:{KnightsWarcraftConfig:{1:{quality}},KnightsWarcraftQualityConfig:{9:{trainingCost:[{id:1,count:1}]}}},OpenBoxModel:{getItemCountById:()=>rolls.length}};
 await run(g,()=>true,()=>{});assert.deepEqual(calls,expected);return pet.passiveSkillList.map(v=>v.id);
 }
 assert.deepEqual(await test(ids,ids.slice(1),[],prefix?[11410]:[]),ids);
 for(let i=0;i<4;i++){
 const three=ids.filter((_,j)=>i!==j);
 assert.deepEqual(await test(ids.slice(0,2),[],[[30103,30103,20103],three,ids],[11409,11409,11410,11409,11410]),ids);
 assert.deepEqual(await test([],three,[],[11410]),three);
 }
 await test(ids.slice(1),[],[ids],[],5);
 console.log(file,'refine PASS');
}
})()
