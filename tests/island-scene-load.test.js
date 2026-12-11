const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync('starter.js','utf8');
const start=src.indexOf('  function ensureIslandSceneLoaded('),end=src.indexOf('\n  // 海岛指挥台',start);
(async()=>{
 let online=true,calls=0,ready,previous=0;
 const scene={_isEnterScene:false,buildings:{},_enterSceneRequest:{ready(){previous++;}},requestEnterScene(cb){calls++;ready=cb;}};
 const g={IslandModel:{isEntryOpen:()=>true},IslandSceneModel:scene};
 const ctx={islandSceneLoadState:{scene:null,promise:null},islandCharacterOnline:()=>online,setTimeout,clearTimeout,setInterval,clearInterval};
 vm.createContext(ctx);vm.runInContext(src.slice(start,end),ctx);
 const one=ctx.ensureIslandSceneLoaded(g),two=ctx.ensureIslandSceneLoaded(g);
 assert.equal(one,two);assert.equal(calls,1);
 scene._isEnterScene=true;scene.buildings={1:{id:1}};ready();await one;assert.equal(previous,1);
 await ctx.ensureIslandSceneLoaded(g);assert.equal(calls,1);
 scene._isEnterScene=false;scene.buildings={};online=false;
 await assert.rejects(ctx.ensureIslandSceneLoaded(g),/尚未登录/);assert.equal(calls,1);
 online=true;g.IslandModel.isEntryOpen=()=>false;g.IslandModel.getEntryOpenText=()=> 'closed';
 await assert.rejects(ctx.ensureIslandSceneLoaded(g),/入口未开放/);assert.equal(calls,1);
 console.log('PASS realtime island map: shared read, previous callback preserved, loaded reuse, login and entry guards');
})().catch(e=>{console.error(e);process.exitCode=1;});
