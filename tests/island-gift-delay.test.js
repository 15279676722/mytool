const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync('starter.js','utf8'),launcher=fs.readFileSync('fleet-launcher/launcher.js','utf8');
function fn(s,n){const m=new RegExp('^ *(?:async )?function '+n+'\\(','m').exec(s),tail=s.slice(m.index);const end=/\n *(?:async )?function |\n(?:const|let) /.exec(tail.slice(1));return end?tail.slice(0,end.index+1):tail;}
(async()=>{
 const saved=new Map(),logs=[];let count=0,fail='';const ctx={Date,islandCharacterOnline:()=>true,errorText:e=>e.message,islandLog:s=>logs.push(s),window:{localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}},islandFleetRpc:async(m,tag,data)=>{count++;assert.equal(tag,10080);assert.equal(data.redeemcode,'HDBUJBC');if(fail)throw Error(fail);}};
 vm.createContext(ctx);vm.runInContext(fn(source,'redeemIslandGift'),ctx);const g={actorModel:{actorID:'one'},FuliModel:{Rpc(){}}};
 await ctx.redeemIslandGift(g);await ctx.redeemIslandGift(g);assert.equal(count,1);
 g.actorModel.actorID='two';fail='材料不足';await assert.rejects(ctx.redeemIslandGift(g),/材料不足/);assert.equal(saved.size,1);
 fail='已经领取';await ctx.redeemIslandGift(g);assert.equal(saved.size,2);await ctx.redeemIslandGift(g);assert.equal(count,3);
 console.log('PASS island gifts: per-role dedup, confirmed already-claimed, failures retryable, redemption records stay isolated by role');
})().catch(e=>{console.error(e);process.exitCode=1;});
