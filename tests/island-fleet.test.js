const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../starter.js'),'utf8'),launcher=fs.readFileSync(path.join(__dirname,'../fleet-launcher/launcher.js'),'utf8');
function fn(src,name,indent=''){const re=new RegExp('^'+indent+'(?:async )?function '+name+'\\(','m'),m=re.exec(src);assert(m,name);let tail=src.slice(m.index),end=new RegExp('\\n'+indent+'(?:async )?function |\\n'+indent+'const |\\n'+indent+'let |\\n'+indent+'startServer\\(', 'm').exec(tail.slice(1));return end?tail.slice(0,end.index+1):tail;}
function starter(){let requests=[],payments=[];const b={id:65538,camp:2},m={stage:2,camp:1,troops:100,building:65537,trackBuilding:0,getServerName:()=>"甲阵营",isEntryOpen:()=>true,getEntryOpenText:()=>'',isCanMoveToBuilding:()=>true,setTrackBuilding(id){this.trackBuilding=id;},Rpc(tag,data,ok){requests.push([tag,data]);ok({result:0});}};
 const ob={getBuyItemCount:()=>0,isOpenGoods:()=>true,getItemCountById:()=>5000,info:{},Rpc:m.Rpc};const scene={_isEnterScene:true,buildings:{[b.id]:b},getBuildingInfo:id=>id===b.id?b:null,getBuildingConfigDataByUid:()=>({type:2}),getBuildingUniqueNameByUid:()=> '矿一'};
 const g={IslandModel:m,IslandSceneModel:scene,OpenBoxModel:ob,Config:{IslandBaseConfig:{islandBoxPack:[830000,830001]},IslandMapConfig:{1:{2:{x:1,y:2,buildingId:2}}},KnightsPackageConfig:{830000:{ShopGoodsId:830000,item:[1],count:[2]},830001:{ShopGoodsId:830001}},KnightsShopGoodsConfig:{830000:{id:830000,limit:4,costId:[10300000],costCount:[500]},830001:{id:830001,payId:830001,limit:1}},PayItemsConfig:{830001:{cash:30,nameCN:'海岛包1'}}}};
 const ctx={errorText:e=>e.message,islandOnlyMode:false,islandDetailLogs:[],islandLog:()=>{},sleep:async()=>{},starterGeneration:1,window:{GameGlobalYDXZ:g,__YD_STARTER_GENERATION__:1},setTimeout,clearTimeout,Date,console,Number,Object,Array,Promise,resolveGameBinding:()=>null,responseMessage:r=>r&&r.message||'失败',voucherPayOnce:async(...args)=>{payments.push(args);return {ok:true};},artifactDailyNative:async(...args)=>{payments.push(args);return {result:0};}};vm.createContext(ctx);['islandFleetSnapshot','islandFleetRpc','executeIslandFleetCommand'].forEach(n=>vm.runInContext(fn(source,n,'  '),ctx));return {ctx,m,ob,b,g,requests,payments};}
(async()=>{
 let h=starter(),snap=h.ctx.islandFleetSnapshot();assert.equal(snap.maps[0].tiles.length,1);assert.equal(snap.buildings.length,1);assert.equal(snap.packs[0].costs[0].count,500);assert.equal(snap.packs[1].price,30);
 await h.ctx.executeIslandFleetCommand('island_occupy',{buildingId:h.b.id});assert.equal(h.m.trackBuilding,h.b.id);assert.equal(h.requests[0][0],13123);
 h=starter();await assert.rejects(h.ctx.executeIslandFleetCommand('island_defend',{buildingId:h.b.id}),/不属于/);assert.equal(h.requests.length,0);
 h.m.stage=0;await assert.rejects(h.ctx.executeIslandFleetCommand('island_purchase',{packId:830001,count:1}),/未在战斗期/);assert.equal(h.payments.length,0);
 h=starter();await assert.rejects(h.ctx.executeIslandFleetCommand('island_purchase',{packId:830001,count:2}),/剩余限购/);await h.ctx.executeIslandFleetCommand('island_purchase',{packId:830001,count:1});assert.equal(h.payments[0][0],830001);
 h=starter();await h.ctx.executeIslandFleetCommand('island_purchase',{packId:830000,count:1});assert.equal(h.payments[0][1],'sendBuyItem');h.ob.getItemCountById=()=>0;await assert.rejects(h.ctx.executeIslandFleetCommand('island_purchase',{packId:830000,count:1}),/不足/);
 h=starter();h.ob.Rpc=(tag,data,ok)=>ok({result:1});await assert.rejects(h.ctx.executeIslandFleetCommand('role_rename',{name:'新昵称'}));assert.equal(h.ob.info.name,undefined);
 h=starter();await h.ctx.executeIslandFleetCommand('role_rename',{name:'新昵称'});assert.equal(h.ob.info.name,'新昵称');
 console.log('PASS island bridge: ownership, stage, native routing, currency/limits, acknowledged nickname');
 h=starter();await h.ctx.executeIslandFleetCommand('island_purchase',{packId:830000,actualRemaining:true});assert.equal(h.payments[0][2][1],4);
 h.ob.getBuyItemCount=()=>4;const skipped=await h.ctx.executeIslandFleetCommand('island_purchase',{packId:830000,actualRemaining:true});assert.match(skipped.message,/已购满/);assert.equal(h.payments.length,1);
 h=starter();h.m.maxTroops=1000;h.m.checkInCampBuild=()=>true;h.m.updateBarracks=()=>true;h.m.setTroops=n=>h.m.troops=n;h.m.applyReplenishReply=r=>{h.m.troops=r.troops;return true;};
 h.m.Rpc=(tag,data,ok)=>{h.requests.push([tag,data]);ok(tag===13122?{poolValue:2000,resumeStartTime:1,troops:100}:{troops:1000,resumeStartTime:1,poolValue:1100});};
 assert.match((await h.ctx.executeIslandFleetCommand('island_refill',{})).message,/已补满/);assert.equal(h.requests[1][1].count,900);
 h.m.checkInCampBuild=()=>false;await assert.rejects(h.ctx.executeIslandFleetCommand('island_refill',{}),/先回营/);
 h=starter();h.g.Config.IslandBaseConfig.speedUpCost={id:10300000,count:20};h.m.moveInfo={departureTime:1,toBuilding:2,arriveTime:100000,useTimes:[]};h.m.isCanSpeedUp=()=>h.m.moveInfo.useTimes.length<3;h.m.updateMove=x=>h.m.moveInfo=x;
 h.m.Rpc=(tag,data,ok)=>{h.requests.push([tag,data]);ok({moveInfo:{...h.m.moveInfo,arriveTime:h.m.moveInfo.arriveTime/2,useTimes:[...h.m.moveInfo.useTimes,1]}});};
 const speed=await h.ctx.executeIslandFleetCommand('island_speed_max',{});assert.match(speed.message,/3次，消耗60钻石/);assert.equal(h.requests.length,3);assert.equal(h.requests[2][1].uses,2);assert.equal(h.m._pendingSpeedUp,null);
 h=starter();h.m.moveInfo={departureTime:1,toBuilding:2,arriveTime:100000,useTimes:[]};h.m.isCanSpeedUp=()=>true;h.g.Config.IslandBaseConfig.speedUpCost={id:10300000,count:20};h.m.Rpc=(t,d,ok)=>{h.requests.push(t);ok({moveInfo:h.m.moveInfo});};await assert.rejects(h.ctx.executeIslandFleetCommand('island_speed_max',{}),/状态未确认/);assert.equal(h.requests.length,1);
 console.log('PASS actual remaining purchases, full refill, invalid location, sequential speed acknowledgements and no repeat on unchanged state');
 const modeCtx={setStatus(){},window:{localStorage:{setItem(){}}},running:true,runToken:1,dailyBatchState:{running:true,token:1},specialistState:{running:true,token:1},islandOnlyMode:false,discountShop:{enabled:true},redeemRunToken:0,islandLog:()=>{},stopParallelChestLoop(){},stopMythicParallelLoop(){},stopParallelWarlordLoop(){},stopDiscountShop(){}};vm.createContext(modeCtx);vm.runInContext(fn(source,'setIslandOnlyMode','  '),modeCtx);modeCtx.setIslandOnlyMode(true);assert.equal(modeCtx.running,false);assert.equal(modeCtx.dailyBatchState.running,false);assert.equal(modeCtx.specialistState.cancelled,true);assert.equal(modeCtx.islandOnlyMode,true);modeCtx.setIslandOnlyMode(false);assert.equal(modeCtx.running,false);
 console.log('PASS pure island mode stops automation and never resumes it on exit');

 let clock=0,calls=[],pendingResolve;const ctx={Map,Set,Number,Array,Date:{now:()=>clock},config:{accounts:[{id:'a'},{id:'b'}]},sendAccountCommand:async(id,action)=>{calls.push([id,action]);if(action==='island_snapshot')return {ok:true};return {ok:false,reason:'请求结果待确认'};},sleep:async ms=>{clock+=ms;},console};vm.createContext(ctx);vm.runInContext('const islandCache=new Map();let islandJob={running:false};'+fn(launcher,'islandAccountIds')+'\n'+fn(launcher,'islandEnqueue'),ctx);
 assert.throws(()=>ctx.islandEnqueue(['bad'],'island_occupy',{},5000),/无效账号/);ctx.islandEnqueue(['a','b'],'island_occupy',{buildingId:1},5000);await new Promise(r=>setImmediate(r));const job=vm.runInContext('islandJob',ctx);assert.equal(calls.length,1);assert.equal(job.rows[0].status,'待核对');assert.equal(job.rows[1].status,'已取消');assert.equal(job.running,false);
 console.log('PASS island queue: invalid IDs rejected; uncertain mutation cancels remaining accounts');
 let releaseFirst,steps=[],now=1;
 const batchCtx={Map,Set,Number,Array,Date:{now:()=>now},config:{accounts:[{id:'a'},{id:'b'}]},sendAccountCommand:async(id,action,payload)=>{if(action==='island_snapshot')return {ok:true};steps.push([id,payload.buildingId]);if(id==='a')await new Promise(r=>releaseFirst=r);return {ok:true,message:'confirmed'};},sleep:async ms=>{now+=ms;},console};
 vm.createContext(batchCtx);vm.runInContext('const islandCache=new Map();let islandJob={running:false};'+fn(launcher,'islandAccountIds')+'\n'+fn(launcher,'islandEnqueue'),batchCtx);
 batchCtx.islandEnqueue(['a'],'island_occupy',{buildingId:1},5000);
 assert.throws(()=>batchCtx.islandEnqueue(['a'],'island_occupy',{buildingId:1},5000),/相同指令/);
 assert.equal(batchCtx.islandEnqueue(['b'],'island_defend',{buildingId:2},5000).appended,true);
 releaseFirst();await new Promise(r=>setImmediate(r));
 assert.deepEqual(steps,[['a',1],['b',2]]);assert(now>=5001);assert.equal(vm.runInContext('islandJob.running',batchCtx),false);
 console.log('PASS grouped commands append in order, duplicate guard and request spacing');

 const htmlCtx={};vm.createContext(htmlCtx);vm.runInContext(fn(launcher,'islandDashboardClient')+'\n'+fn(launcher,'getIslandDashboardHtml'),htmlCtx);const html=htmlCtx.getIslandDashboardHtml();const script=/<script>([\s\S]*?)<\/script>/.exec(html)[1];new vm.Script(script);assert(html.includes('/island'));assert(html.includes('5秒'));console.log('PASS dashboard generated script syntax');
 const mainCtx={};vm.createContext(mainCtx);vm.runInContext(launcher.slice(launcher.indexOf('function getDashboardHtml()'),launcher.indexOf('\nfunction readJsonBody(')),mainCtx);new vm.Script(/<script>([\s\S]*?)<\/script>/.exec(mainCtx.getDashboardHtml())[1]);console.log('PASS main dashboard script syntax');
})().catch(e=>{console.error(e);process.exitCode=1;});

