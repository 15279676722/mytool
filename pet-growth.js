/* Shared by the web console and its model tests. No starter task is launched. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YDPetGrowth = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var PACKS = [
    {id:400043,name:'高级强化礼包1',cash:328,desc:'1极品矿 + 20魔能矿 + 3280钻'},
    {id:400044,name:'高级强化礼包2',cash:648,desc:'2极品矿 + 40魔能矿 + 6480钻'},
    {id:643005,name:'魔兽强化礼包5',cash:328,desc:'350魔能矿 + 3280钻（需游戏内触发）'},
    {id:643006,name:'魔兽强化礼包6',cash:648,desc:'700魔能矿 + 6480钻（需游戏内触发）'}
  ];
  function create(host) {
    var g=host.game, pm=g.PetModel, cfg=g.Config, ob=g.OpenBoxModel;
    var log=host.log||function(){}, actor=String(g.actorModel.actorID), uncertain=false;
    function check(){if(!host.alive()||String(g.actorModel.actorID)!==actor)throw new Error('已停止或角色已切换');}
    function info(p){return p&&cfg.KnightsWarcraftConfig[p.id];}
    function rank(p){var c=info(p);return c?Number(c.quality)*10+Number(c.star||0):0;}
    function count(id){return Number(ob.getItemCountById(Number(id)))||0;}
    function list(){var seen={};return [pm.petSlot].concat(pm.petList||[],typeof pm.getAssistPetList==='function'?pm.getAssistPetList():[]).filter(function(p){if(!p||!p.uid||seen[p.uid]||!info(p)||Number(info(p).type)!==1)return false;seen[p.uid]=true;return true;});}
    function name(p){var c=info(p)||{}, l=cfg.KnightsLangConfig||{}, v=l[c.name];return String(v&&(v.text||v.content||v.name)||v||c.name||p.id);}
    function label(p){var c=info(p)||{};return name(p)+' · '+(Number(c.quality)===9?'璀璨':'超凡'+Number(c.star||0)+'星')+' +'+Number(p.enhanceLv||0)+' · 吞噬'+Number(p.swallowLv||1)+'阶 · #'+p.uid;}
    function protectedPet(p){return !!(p.lock||p.isLock||p.locked||(pm.petSlot&&Number(pm.petSlot.uid)===Number(p.uid))||(typeof pm.checkIsAssist==='function'&&pm.checkIsAssist(p.uid)));}
    function pet(uid){return pm.getPetByUid(Number(uid));}
    function pending(v){if(host.pending)host.pending(v);}
    // The native method supplies the protocol and applies the reply to the native model.
    // Only its synchronous Rpc call is wrapped; the original method is restored immediately.
    async function invoke(method,args,tag){
      check(); if(uncertain)throw new Error('上一请求待核对，已停止');
      var action=({11419:'觉醒',11420:'强化',11421:'放弃回溯',11411:'吞噬'})[tag]||method;
      function responseError(reply){
        var details=reply&&typeof reply==='object'?reply:{error:reply};
        var reason=details.error||details.data?.error||details.message||details.msg||details.reason||details.data?.message;
        var code=details.result??details.code??details.data?.result;
        var rate=reason==='action_rate_limited'||details.data?.error==='action_rate_limited';
        var e=new Error(action+'（'+tag+'）'+(rate?'操作限频':String(reason||'游戏拒绝请求').slice(0,160))+(code!=null?' · 返回码 '+code:''));
        if(rate&&!details.warcraft)e.cooldown=Math.max(1000,Number(details.retryAfterMs||details.data?.retryAfterMs)||0)+250;
        return e;
      }
      var isUpgradeRpc=(tag===11420||tag===11421);
      pending({kind:'rpc',method:method,uid:args[0],at:Date.now()});
      return new Promise(function(resolve,reject){
        var original=pm.Rpc, captured=false, settled=false;
        var timer=setTimeout(function(){if(settled)return;settled=true;if(isUpgradeRpc){pending(null);var te=new Error(action+'等待回包超时，将重新核对并重试');te.retryable=true;reject(te);return;}uncertain=true;reject(new Error(method+'结果待确认，停止并保留核对记录'));},host.timeout||45000);
        function fail(e,known){if(settled)return;settled=true;clearTimeout(timer);if(known||isUpgradeRpc)pending(null);else uncertain=true;var err=e instanceof Error?e:new Error(String(e&&e.message||e||'游戏请求失败'));if(isUpgradeRpc&&!err.cooldown&&!known)err.retryable=true;reject(err);}
        pm.Rpc=function(t,data,done,bad){
          if(Number(t)!==tag)return original.apply(this,arguments);
          captured=true;
          return original.call(this,t,data,function(reply){
            if(settled)return;
            if(String(g.actorModel.actorID)!==actor)return fail('回包时角色已切换，结果待核对',false);
            if(!reply)return fail(action+' 无有效回包，结果待核对',false);
            var hasValidPet=!!(reply.warcraft&&Number(reply.warcraft.id)&&(reply.warcraft.uid==null||Number(reply.warcraft.uid)===Number(args[0])));
            function applyReply(){
              var origGetSlot=typeof pm.getPetSlotByUid==='function'?pm.getPetSlotByUid:null;
              if(origGetSlot)pm.getPetSlotByUid=function(u){return origGetSlot.call(this,u)||{slot:-1};};
              try{done.call(pm,reply);}finally{if(origGetSlot)pm.getPetSlotByUid=origGetSlot;}
              if(tag===11419&&Array.isArray(args[1])&&Array.isArray(pm._inBagPetList)){
                args[1].forEach(function(muid){
                  var idx=pm._inBagPetList.findIndex(function(x){return x&&Number(x.uid)===Number(muid);});
                  if(idx>=0)pm._inBagPetList.splice(idx,1);
                });
              }
            }
            if(isUpgradeRpc&&hasValidPet&&!reply.error&&!(reply.data&&reply.data.error)){
              try{applyReply();settled=true;clearTimeout(timer);pending(null);resolve(reply);}catch(e){fail(e,false);}
              return;
            }
            if(Number(reply.result||0)!==0||reply.error||reply.data?.error){
              const error=responseError(reply);
              return fail(error,!reply.warcraft);
            }
            if(!hasValidPet)return fail('回包缺少对应魔兽，结果待核对',false);
            try{applyReply();settled=true;clearTimeout(timer);pending(null);resolve(reply);}catch(e){fail(e,false);}
          },function(e){fail(responseError(e),true);});
        };
        try{if(typeof pm[method]!=='function')throw new Error('当前游戏不支持 '+method);pm[method].apply(pm,args);if(!captured)fail('未捕获游戏请求，停止核对',false);}catch(e){fail(e,false);}finally{pm.Rpc=original;}
      });
    }
    function maxEnhance(p){var n=Number(p.enhanceLv||0), c;while(n<100&&(c=pm.getKnightsWarcraftEnhanceConfig(p,n))&&Array.isArray(c.cost)&&c.cost.length)n++;return n;}
    function materialList(p,plan){var needed=((cfg.KnightsWarcraftAwakeConfig[info(p).quality]||{})[info(p).star]||{}).awakeCost||[];
      var picked=[], available=list().filter(function(x){return plan.materials.indexOf(Number(x.uid))>=0&&plan.targets.indexOf(Number(x.uid))<0&&!protectedPet(x);});
      needed.forEach(function(pair){var x=available.find(function(v){var c=info(v);return Number(c.quality)===Number(pair[0])&&Number(c.star||0)===Number(pair[1]);});if(!x)throw new Error('觉醒材料不足：需要品阶'+pair[0]+' / '+pair[1]+'星；仅使用勾选材料');picked.push(Number(x.uid));available=available.filter(function(v){return v.uid!==x.uid;});});return picked;
    }
    async function run(plan){
      check();plan=JSON.parse(JSON.stringify(plan));
      plan.targets=Array.from(new Set((plan.targets||[]).map(Number)));plan.materials=(plan.materials||[]).map(Number);
      if(![80,81,82,83,90].includes(Number(plan.terminal)))throw new Error('终止品阶无效');
      if(!plan.targets.length)throw new Error('请先选择目标魔兽');
      plan.targets.forEach(function(uid){var p=pet(uid);if(!p||![8,9].includes(Number(info(p)&&info(p).quality)))throw new Error('目标魔兽不存在或尚未达到超凡');if(rank(p)>Number(plan.terminal))throw new Error('目标已有更高品阶，请提高终止品阶');});
      var used={},spent=0,failedPacks={};
      async function buy(superShort){
        check();if(!plan.buy||!host.buy)return false;
        var order=PACKS.slice().sort(function(a,b){return superShort?Number(b.id<500000)-Number(a.id<500000):Number(a.id<500000)-Number(b.id<500000);});
        for(var d of order){
          var limit=Math.max(0,Math.floor(Number((plan.packs||{})[d.id])||0));
          if((used[d.id]||0)>=limit||failedPacks[d.id]||spent+d.cash>Number(plan.budget||0)||(superShort&&d.id>500000))continue;
          check();spent+=d.cash;used[d.id]=(used[d.id]||0)+1;
          log('缺材料，尝试购买 '+d.name+' ×1；暂预留 '+d.cash+'（本次上限 '+Number(plan.budget||0)+'）');
          var result;
          try{result=await host.buy(d);}catch(e){uncertain=true;throw e;}check();
          if(!result||!result.ok){spent-=d.cash;used[d.id]--;failedPacks[d.id]=true;log(d.name+' 未购买：'+(result&&result.reason||'失败')+'；不计入支出/已购份数');if(result&&result.unavailable)throw new Error(result.reason);continue;}
          log(d.name+' 购买成功；本次已确认购买支出 '+spent+'/'+Number(plan.budget||0));
          await (host.wait||function(ms){return new Promise(function(r){setTimeout(r,ms);});})(500);
          return true;
        }return false;
      }
      async function enhance(uid,goal){
        var retries=0;
        async function send(method,args,tag){
          try{await invoke(method,args,tag);retries=0;return true;}
          catch(e){
            var waitMs=e.cooldown||(e.retryable?1500:0);
            if(!waitMs||waitMs>60000||++retries>5)throw e;
            log(e.message+' · 等待 '+(waitMs/1000)+' 秒后重新检查（'+retries+'/5）');
            await (host.wait||function(ms){return new Promise(function(r){setTimeout(r,ms);});})(waitMs);
            check();return false;
          }
        }
        for(var attempt=0;attempt<5000;attempt++){
          check();var p=pet(uid);if(Number(p.enhanceLv||0)>=goal)return;
          if(p.failEnhanceLv>0){
            log('强化 +'+p.enhanceLv+' · 上次失败待处理，放弃回溯后继续');
            if(await send('sendBacktrack',[uid,true],11421)&&pet(uid).failEnhanceLv>0)throw Error('回溯状态未清除，暂停核对');
            continue;
          }
          var c=pm.getKnightsWarcraftEnhanceConfig(p,Number(p.enhanceLv||0));
          if(!c||!Array.isArray(c.cost)||!c.cost.length)throw new Error('当前品阶强化上限为 +'+p.enhanceLv);
          var ns=Number(c.material&&c.material['304000002']||0),short=c.cost.some(function(x){return count(x.id)<Number(x.count);}),ss=ns>0&&count(304000002)<ns;
          if(short||ss){
            log('强化材料不足 · '+c.cost.concat(ns?[{id:304000002,count:ns}]:[]).filter(x=>count(x.id)<x.count).map(x=>'材料 '+x.id+' 现有 '+count(x.id)+' / 需要 '+x.count).join('，'));
            if(await buy(ss))continue;throw new Error(ss?'极品魔能矿不足，礼包未启用、预算或份数已用完':'强化材料不足，礼包未启用、预算或份数已用完');}
          var before=Number(p.enhanceLv||0);
          log('尝试强化 +'+before+' → +'+(before+1)+' · '+(ns?'极品魔能矿 ×'+ns:'普通强化'));
          if(!await send('sendUpgrade',[uid,ns>0?304000002:0],11420))continue;
          check();
          if(Number(pet(uid).enhanceLv||0)<=before)log('本次强化未提升，重新检查材料后继续');
          else
          log(name(pet(uid))+' 强化 +'+before+' → +'+pet(uid).enhanceLv+'（目标 +'+goal+'）');
          await (host.wait||function(ms){return new Promise(function(r){setTimeout(r,ms);});})(180);
        }throw new Error('强化尝试达到5000次，停止核对');
      }
      var results=[];
      for(var uid of plan.targets){
        check();try{
          log('开始 '+label(pet(uid)));
          while(rank(pet(uid))<Number(plan.terminal)){
            check();var p=pet(uid),c=info(p),a=(cfg.KnightsWarcraftAwakeConfig[c.quality]||{})[c.star];
            if(!a||!a.awakeCost||!a.awakeCost.length)throw new Error('没有后续觉醒配置');
            // Resolve fodder before spending ore. Resolve again just before consumption.
            materialList(p,plan);
            await enhance(uid,Number(a.enhanceLevel||0));check();
            p=pet(uid);var oldRank=rank(p), mats=materialList(p,plan);
            log('觉醒 '+name(p)+'，消耗已选材料 #'+mats.join('、#'));
            await invoke('sendAwakening',[uid,mats],11419);
            if(rank(pet(uid))<=oldRank||rank(pet(uid))>Number(plan.terminal))throw new Error('觉醒品阶不符合预期，停止核对');
            log('觉醒完成：'+label(pet(uid)));
          }
          var cap=maxEnhance(pet(uid)),goal=Math.min(25,cap);
          await enhance(uid,goal);
          if(goal<25)log('当前终止品阶游戏上限 +'+goal+'；+25需璀璨');
          // Swallow uses essence only, never selected living pets or eggs.
          for(var turn=0;Number(pet(uid).swallowLv||1)<10&&turn<10000;turn++){
            check();var have=count(14500000);if(have<=0)throw new Error('魔兽精华不足，吞噬暂止 '+pet(uid).swallowLv+'阶');
            var amount=Math.min(have,100),prev=JSON.stringify([pet(uid).swallowLv,pet(uid).swallowMap]);
            await invoke('sendWarcraftSwallow',[uid,{'14500000':amount}],11411);
            if(prev===JSON.stringify([pet(uid).swallowLv,pet(uid).swallowMap]))throw new Error('吞噬成长未变化，停止消耗并核对');
            log(name(pet(uid))+' 吞噬精华 ×'+amount+' → '+pet(uid).swallowLv+'/10阶');
          }
          if(Number(pet(uid).swallowLv||1)<10)throw new Error('吞噬次数达到本轮上限');
          log('目标完成：'+label(pet(uid)));results.push({uid:uid,ok:true});
        }catch(e){log('#'+uid+' 暂停：'+e.message);results.push({uid:uid,ok:false,reason:e.message});if(uncertain||!host.alive()||String(g.actorModel.actorID)!==actor)throw e;}
      }
      log('本轮结束：完成 '+results.filter(function(r){return r.ok;}).length+'/'+results.length+'；礼包已确认购买支出 '+spent);
      return results;
    }
    return {run:run,list:list,label:label,protectedPet:protectedPet,rank:rank,maxEnhance:maxEnhance};
  }
  function rechargeModel(game){
    var model=game&&game.RechargeModel;
    if(model&&typeof model.applyVoucherPayResult==='function')return model;
    var type=model&&model.constructor;
    return type&&typeof type.applyVoucherPayResult==='function'?type:null;
  }
  return {create:create,packs:PACKS,rechargeModel:rechargeModel};
});
