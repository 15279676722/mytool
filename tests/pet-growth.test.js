const assert=require('assert/strict');
const Growth=require('../pet-growth');
function setup(options={}){
  const calls=[],logs=[],receipts=[],items={304000000:options.ore??10000,304000002:options.superOre??10000,14500000:options.essence??10000};
  let active=true;
  const pets=[{uid:1,id:800,enhanceLv:0,swallowLv:1,swallowMap:{}},...Array.from({length:8},(_,i)=>({uid:i+2,id:800,enhanceLv:0,swallowLv:1,swallowMap:{}}))];
  const configs={};for(let i=0;i<4;i++)configs[800+i]={quality:8,star:i,type:1,name:'神兽'};configs[900]={quality:9,star:0,type:1,name:'璀璨神兽'};
  const g={actorModel:{actorID:10},Config:{KnightsWarcraftConfig:configs,KnightsWarcraftAwakeConfig:{8:{0:{enhanceLevel:0,awakeCost:[[8,0]]},1:{enhanceLevel:20,awakeCost:[[8,0]]},2:{enhanceLevel:20,awakeCost:[[8,0]]},3:{enhanceLevel:20,awakeCost:[[8,0],[8,0]]}}}},OpenBoxModel:{getItemCountById:id=>items[id]||0}};
  const pm=g.PetModel={petList:pets,petSlot:null,getPetByUid:uid=>pets.find(p=>p.uid===uid),getAssistPetList:()=>pets,checkIsAssist:uid=>uid===9,
    getKnightsWarcraftEnhanceConfig:(p,n)=>n<(p.id===900?25:20)?{cost:[{id:304000000,count:1}],material:{304000002:1}}:null,
    Rpc(tag,data,done){calls.push({tag,data});if(options.timeout)return;
      const p=this.getPetByUid(data.uid);if(options.malformed)return done({result:0});
      if(tag===11420){items[304000000]--;items[304000002]--;p.enhanceLv++;}
      if(tag===11419){data.costs.forEach(uid=>pets.splice(pets.findIndex(x=>x.uid===uid),1));p.id=p.id===803?900:p.id+1;p.enhanceLv=0;}
      if(tag===11411){items[14500000]-=data.costs[14500000];p.swallowLv++;}
      if(tag===11421)p.failEnhanceLv=0;
      done({result:0,warcraft:{...p}});
    },
    sendAwakening(uid,costs){this.Rpc(11419,{uid,costs},()=>{});},sendUpgrade(uid,cost){this.Rpc(11420,{uid,cost},()=>{});},
    sendWarcraftSwallow(uid,costs){this.Rpc(11411,{uid,costs},()=>{});},sendBacktrack(uid,isGiveUp){this.Rpc(11421,{uid,isGiveUp},()=>{});}
  };
  const engine=Growth.create({game:g,alive:()=>active,log:t=>logs.push(t),pending:v=>receipts.push(v),timeout:15,wait:async()=>{},buy:options.buy});
  return {g,pm,pets,calls,logs,receipts,items,engine,stop:()=>active=false};
}
const plan=(extra={})=>({targets:[1],materials:[2,3,4,5,6,7,8,9],terminal:90,buy:false,budget:0,packs:{},...extra});
(async()=>{
  class Recharge {static applyVoucherPayResult(){return this;}}
  assert.equal(Growth.rechargeModel({RechargeModel:new Recharge()}),Recharge);
  const legacy={applyVoucherPayResult(){}};assert.equal(Growth.rechargeModel({RechargeModel:legacy}),legacy);
  assert.equal(Growth.rechargeModel({}),null);
  let h=setup();let result=await h.engine.run(plan());assert(result[0].ok);assert.equal(h.pets[0].id,900);assert.equal(h.pets[0].enhanceLv,25);assert.equal(h.pets[0].swallowLv,10);assert.equal(h.calls.filter(x=>x.tag===11419).length,4);assert(!h.calls.some(x=>x.data.costs&&Array.isArray(x.data.costs)&&x.data.costs.includes(9)));assert(h.calls.filter(x=>x.tag===11411).every(x=>Object.keys(x.data.costs).join()==='14500000'));
  const n=h.calls.length;await h.engine.run(plan());assert.equal(h.calls.length,n,'completed target must not spend');
  h=setup();result=await h.engine.run(plan({terminal:82}));assert(result[0].ok);assert.equal(h.pets[0].id,802);assert.equal(h.pets[0].enhanceLv,20);assert.equal(h.pets[0].swallowLv,10);assert.equal(h.calls.filter(x=>x.tag===11419).length,2);
  h=setup();result=await h.engine.run(plan({materials:[1,9]}));assert(!result[0].ok);assert.equal(h.calls.length,0,'no material fallback or ore spending');
  h=setup();h.pets[1].lock=true;result=await h.engine.run(plan({materials:[2]}));assert(!result[0].ok);assert.equal(h.calls.length,0);
  h=setup();result=await h.engine.run(plan({targets:[1,2],materials:[2]}));assert(!result[0].ok);assert.equal(h.calls.length,0,'all targets protected');
  h=setup({essence:0});h.pets[0].id=900;h.pets[0].enhanceLv=25;result=await h.engine.run(plan());assert(!result[0].ok);assert.equal(h.calls.length,0);
  h=setup();h.pets[0].id=900;await assert.rejects(h.engine.run(plan({terminal:83})),/更高品阶/);assert.equal(h.calls.length,0);
  let buys=0;h=setup({ore:0,superOre:0,buy:async()=>{buys++;h.items[304000000]+=100;h.items[304000002]+=100;return {ok:true};}});h.pets[0].id=900;result=await h.engine.run(plan({buy:true,packs:{400043:1},budget:327}));assert(!result[0].ok);assert.equal(buys,0);
  result=await h.engine.run(plan({buy:true,packs:{400043:1},budget:328}));assert(result[0].ok);assert.equal(buys,1);
  let attempted=[];h=setup({ore:0,superOre:0,buy:async d=>{attempted.push(d.id);if(d.id===400043)return {ok:false,reason:'未触发'};h.items[304000000]+=100;h.items[304000002]+=100;return {ok:true};}});h.pets[0].id=900;
  result=await h.engine.run(plan({buy:true,packs:{400043:1,400044:1},budget:648}));assert(result[0].ok);assert.deepEqual(attempted,[400043,400044]);assert(h.logs.at(-1).endsWith('礼包已确认购买支出 648'));
  h=setup({ore:0,buy:async()=>({ok:false,reason:'购买条件缺失',unavailable:true})});h.pets[0].id=900;result=await h.engine.run(plan({buy:true,packs:{400043:1,400044:1},budget:99999}));assert(!result[0].ok);assert(h.logs.at(-1).endsWith('礼包已确认购买支出 0'));assert.equal(h.logs.filter(x=>x.includes('尝试购买')).length,1);
  h=setup({ore:0,buy:async()=>{buys++;return {ok:true};}});h.pets[0].id=900;result=await h.engine.run(plan({buy:true,packs:{400043:1},budget:10000}));assert(!result[0].ok);assert.equal(buys,2,'one purchase even if delivery fails to replenish');
  h=setup({ore:0,buy:async()=>{throw Error('支付待核对');}});h.pets[0].id=900;await assert.rejects(h.engine.run(plan({targets:[1,2],buy:true,packs:{400043:10},budget:10000})),/支付待核对/);
  for(const scenario of ['cooldown','reject','normal','limit','backtrack']){
    h=setup();Object.assign(h.pets[0],{id:802,enhanceLv:4,swallowLv:7});
    let tries=0;const original=h.pm.Rpc;
    h.pm.Rpc=function(tag,data,done,bad){
      if(tag===11420){
        tries++;
        if(scenario==='limit'||(scenario==='cooldown'&&tries===1))return done({result:1,error:'action_rate_limited',retryAfterMs:1400});
        if(scenario==='reject')return done({result:72,error:'denied'});
        if(scenario==='normal'&&tries===1)return done({result:0,warcraft:{...h.pets[0]}});
      }
      if(tag===11421&&scenario==='backtrack')return bad({result:21,msg:'回溯不可用'});
      return original.call(this,tag,data,done,bad);
    };
    if(scenario==='backtrack')h.pets[0].failEnhanceLv=5;
    result=await h.engine.run(plan({terminal:82}));
    if(scenario==='reject'){assert.equal(tries,1);assert.match(result[0].reason,/强化.*11420.*denied.*72/)}
    else if(scenario==='limit'){assert.equal(tries,6);assert(!result[0].ok)}
    else if(scenario==='backtrack'){assert.equal(tries,0);assert.match(result[0].reason,/11421.*回溯不可用/)}
    else {assert(result[0].ok);assert.equal(tries,17);assert(h.logs.some(l=>l.includes(scenario==='normal'?'本次强化未提升':'1.65 秒')))}
  }
  h=setup({timeout:true});await assert.rejects(h.engine.run(plan()),/结果待确认/);assert.equal(h.calls.length,1);assert(h.receipts.at(-1));
  h=setup({malformed:true});await assert.rejects(h.engine.run(plan()),/待核对/);assert.equal(h.calls.length,1);
  h=setup();h.stop();await assert.rejects(h.engine.run(plan()),/已停止/);assert.equal(h.calls.length,0);
  h=setup();h.g.actorModel.actorID=11;await assert.rejects(h.engine.run(plan()),/角色已切换/);
  console.log('PASS pet growth: exact fodder/target protections, grade stops, +25, swallow10, completed no-op, budget/quantity limits, missing supplies, uncertain no-repeat, stop and account switch');
})().catch(e=>{console.error(e);process.exitCode=1;});
