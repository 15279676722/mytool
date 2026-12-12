const assert=require('assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
async function verify(file,label){
 const w={document:{createElement:()=>({style:{},remove(){}}),body:{appendChild(){}}},localStorage:{getItem:()=>null},alert(){}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{window:w,console,setTimeout,clearTimeout,Set,Map,Promise,Date});
 const core=w.YDBulwark.core,c=core.defaults();
 assert.equal(c.openingHeroes,'1101,1003');
 const g={Config:{BulwarkBaseConfig:{maxRow:2,maxCol:2},BulwarkHeroConfig:{1001:{1:{shapeId:1}},1003:{1:{shapeId:1}},1101:{1:{shapeId:2}}},BulwarkShapeConfig:{1:{shape:[[0,0]]},2:{shape:[[0,0],[0,1]]}}}};
 const info={heroInfos:[{uid:1,id:1001,level:1,pos:-1},{uid:2,id:1003,level:1,pos:-1},{uid:3,id:1101,level:1,pos:-1}]};
 const m={info,getunlockGrids:()=>[0,1,65536,65537],getStagingHeroInfoList:()=>[]};
 let p=core.planOpeningReady(g,m,c,{});assert.equal(p.hero.id,1101,'prefer giant over Houyi when both fit');
 p=core.planOpeningReady(g,m,{...c,openingHeroes:'1003'},{});assert.equal(p.hero.id,1003,'explicit Nezha priority');
 info.heroInfos=info.heroInfos.filter(x=>x.id!==1101);p=core.planOpeningReady(g,m,c,{});assert.equal(p.hero.id,1003,'Nezha before Houyi when giant absent');
 const calls=[],live={info:{heroInfos:[],posList:[],round:1,fightStartTime:0},Rpc(tag,data,done){calls.push({tag,data});done({result:0,time:123});},async startRound(restart){const reply=await new Promise(resolve=>this.Rpc(14701,{restart},resolve));this.info.fightStartTime=reply.time;}};
 const plan=core.fightStartPlan(live,'开局开战');assert.equal(plan.method,'startRound');await core.native(live,plan);assert.equal(live.info.fightStartTime,123);assert.equal(calls.length,1);assert.equal(calls[0].tag,14701);assert.equal(calls[0].data.restart,false);
 await assert.rejects(core.native(live,{kind:'上阵',method:'missing',args:[],tag:14704}),/接口不存在：missing/);assert.equal(calls.length,1);
 assert.throws(()=>core.fightStartPlan({},'开局开战'),/缺少开战接口/);
 console.log('PASS '+label+': giant/Nezha opening priority; actual async startRound adapter; missing methods produce named errors without RPC');
}
(async()=>{await verify(path.join(__dirname,'../bulwark.js'),'source');await verify(path.join(__dirname,'../../mytool-dist/bulwark.protected.js'),'published runtime');})().catch(e=>{console.error(e);process.exitCode=1;});
