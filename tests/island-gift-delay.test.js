const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync('starter.js','utf8'),launcher=fs.readFileSync('fleet-launcher/launcher.js','utf8');
function fn(s,n){const m=new RegExp('^ *(?:async )?function '+n+'\\(','m').exec(s),tail=s.slice(m.index);const end=/\n *(?:async )?function |\n(?:const|let) /.exec(tail.slice(1));return end?tail.slice(0,end.index+1):tail;}
(async()=>{
 const saved=new Map(),logs=[];let count=0,fail='';const ctx={Date,islandCharacterOnline:()=>true,errorText:e=>e.message,islandLog:s=>logs.push(s),window:{localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}},islandFleetRpc:async(m,tag,data)=>{count++;assert.equal(tag,10080);assert.equal(data.redeemcode,'HDBUJBC');if(fail)throw Error(fail);}};
 vm.createContext(ctx);vm.runInContext(fn(source,'redeemIslandGift'),ctx);const g={actorModel:{actorID:'one'},FuliModel:{Rpc(){}}};
 await ctx.redeemIslandGift(g);await ctx.redeemIslandGift(g);assert.equal(count,1);
 g.actorModel.actorID='two';fail='材料不足';await assert.rejects(ctx.redeemIslandGift(g),/材料不足/);assert.equal(saved.size,1);
 fail='已经领取';await ctx.redeemIslandGift(g);assert.equal(saved.size,2);await ctx.redeemIslandGift(g);assert.equal(count,3);
 let now=0,calls=[];const q={Date:{now:()=>now},Math:Object.assign(Object.create(Math),{random:()=>0.4}),Map,Set,config:{accounts:[{id:'a'},{id:'b'}]},sendAccountCommand:async(id,action,payload)=>{calls.push([id,action,payload]);return {ok:true,message:'ok',sceneReady:true};},sleep:async ms=>{now+=ms;}};
 q.enqueueIslandBuild=ids=>calls.push([ids[0],'island_build',{}]);vm.createContext(q);vm.runInContext('const islandCache=new Map();let islandJob={running:false};'+fn(launcher,'islandAccountIds')+'\n'+fn(launcher,'islandEnqueue'),q);
 q.islandEnqueue(['a','b'],'island_purchase',{}, {min:5000,max:10000},[{id:830001,actualRemaining:true},{id:830002,actualRemaining:true}]);
 for(let i=0;i<1500&&vm.runInContext('islandJob.running',q);i++)await new Promise(r=>setImmediate(r));
 const job=vm.runInContext('islandJob',q);assert.equal(job.running,false);assert.equal(job.rows.length,6);assert.equal(job.waitMs,7000);assert.equal(now,35000);
 assert.deepEqual(calls.filter(c=>!['island_snapshot','island_refresh'].includes(c[1])).map(c=>[c[0],c[1]]),[['a','island_redeem'],['a','island_purchase'],['a','island_purchase'],['a','island_build'],['b','island_redeem'],['b','island_purchase'],['b','island_purchase'],['b','island_build']]);
 console.log('PASS island gifts: per-role dedup, confirmed already-claimed, failures retryable, redeem once before packs; bounded random waits and serial queue');
})().catch(e=>{console.error(e);process.exitCode=1;});
