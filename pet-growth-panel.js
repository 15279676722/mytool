(function(w){
  'use strict';
  w.YDPetGrowthPanel=function(parent,host){
    var panel=document.createElement('div');panel.id='yd_pet_growth';
    panel.style.cssText='padding:12px;margin-top:10px;border:1px solid #625479;border-radius:10px;background:linear-gradient(145deg,#292339,#17251f);color:#e3e8dc;font:12px/1.7 sans-serif';
    panel.innerHTML='<style>#yd_pet_growth button,#yd_pet_growth select,#yd_pet_growth input[type=number]{padding:7px;border:1px solid #716987;border-radius:6px;background:#18241e;color:#e7eedf;box-sizing:border-box}#yd_pet_growth button{cursor:pointer}#yd_pet_growth label{display:block}#yd_pet_growth .yp-list{max-height:190px;overflow:auto;background:#111d18;padding:7px;border-radius:7px;margin:6px 0 10px}#yd_pet_growth .yp-list label{padding:5px 0;border-bottom:1px solid #293b31}#yd_pet_growth input[type=checkbox]{accent-color:#a38ee5}#yd_pet_growth small{color:#a8b8a6}</style>'+
      '<b style="color:#d7b2ff;font-size:14px">指定魔兽 · 进阶强化</b><p style="color:#b5c5b3;margin:5px 0 12px">所选目标逐只觉醒 → 强化至品阶上限（璀璨 +25）→ 吞噬到10阶。保留已有的更高强化和吞噬等级。</p>'+
      '<label>终止品阶 <select data-terminal><option value="90">璀璨 · 强化 +25</option><option value="83">超凡3星 · 强化至游戏上限</option><option value="82">超凡2星 · 强化至游戏上限</option><option value="81">超凡1星 · 强化至游戏上限</option><option value="80">超凡0星 · 强化至游戏上限</option></select></label>'+
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px"><b>① 选择培养目标</b><button data-refresh>刷新魔兽</button></div><div data-targets class="yp-list"></div>'+
      '<b>② 允许作为觉醒材料吞掉的魔兽</b><div><small>仅消耗勾选材料。培养目标、出战、助战、锁定魔兽自动保护。材料会永久消失，含其已有培养投入。</small></div><div data-materials class="yp-list"></div>'+
      '<label><input type="checkbox" data-buy> 材料不足时购买下方勾选礼包（每次1份）</label><label>本次代金券总上限 <input data-budget type="number" min="0" step="1" value="0" style="width:110px"></label><div data-packs class="yp-list"></div>'+
      '<small>强化使用极品魔能矿保底；不足即补购或暂停。失败触发回溯时放弃回溯继续。吞噬仅用魔兽精华，每次最多100个，不吃蛋。</small>'+
      '<p><button data-start style="background:#3e5e42">保存并开始</button> <button data-stop style="background:#653f35">停止</button></p>'+
      '<div data-status role="status" style="color:#ffe1a1;overflow-wrap:anywhere">请选择魔兽</div><pre data-log style="white-space:pre-wrap;max-height:190px;overflow:auto;font:11px/1.6 monospace;color:#bfd2ba"></pre>'+
      '<details><summary>待确认请求</summary><div data-pending></div><button data-clear>已在游戏核对，解除本功能暂停</button><small>仅在核对材料和支付结果后解除；不会自动重发上一请求。</small></details>';
    parent.appendChild(panel);
    var g=w.GameGlobalYDXZ,actor=String(g&&g.actorModel&&g.actorModel.actorID||''),server=String(w.UserInfo&&w.UserInfo.ServerID||''),key='yd_pet_growth_v1_'+server+'_'+actor,saved={},receipt=null;
    try{saved=JSON.parse(localStorage.getItem(key)||'{}');receipt=JSON.parse(localStorage.getItem(key+'_pending')||'null');}catch(e){}
    function log(t){panel.querySelector('[data-status]').textContent=t;var el=panel.querySelector('[data-log]');el.textContent=(el.textContent+t+'\n').split('\n').slice(-160).join('\n');el.scrollTop=el.scrollHeight;host.log(t);}
    function pending(v){localStorage.setItem(key+'_pending',JSON.stringify(v));receipt=v;panel.querySelector('[data-pending]').textContent=v?JSON.stringify(v):'无待确认请求';}
    function alive(){return host.alive()&&w.GameGlobalYDXZ===g&&String(g.actorModel.actorID)===actor&&String(w.UserInfo&&w.UserInfo.ServerID||'')===server;}
    var lastBuyAt=0;
    async function buy(d){
      if(!alive())throw new Error('已停止');
      var recharge=w.YDPetGrowth.rechargeModel(g),missing=[];
      if(!w.VOUCHER_API||typeof w.fetch!=='function')missing.push('支付地址');
      if(!w.UserInfo||!w.UserInfo.openId)missing.push('登录账号');
      if(!Number(server)||!Number(actor))missing.push('角色/区服');
      if(!recharge)missing.push('购买回执处理函数');
      if(missing.length)return {ok:false,unavailable:true,reason:'购买条件缺失：'+missing.join('、')+'，请进入游戏后重新打开控制台'};
      var wait=Math.max(0,1350-(Date.now()-lastBuyAt));
      if(wait)await new Promise(function(resolve){setTimeout(resolve,wait);});
      if(!alive())throw new Error('已停止');
      lastBuyAt=Date.now();
      var ore=Number(g.OpenBoxModel.getItemCountById(304000000)),superOre=Number(g.OpenBoxModel.getItemCountById(304000002));
      pending({kind:'pay',payId:d.id,count:1,cost:d.cash,at:Date.now()});
      var abort=new AbortController(),timer=setTimeout(function(){abort.abort();},30000);
      try{
        var r=await w.fetch(w.VOUCHER_API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'pay',key:w.VOUCHER_KEY||'',username:w.UserInfo.openId,playerId:actor,payId:d.id,count:1,serverId:Number(server)}),signal:abort.signal});
        var reply=await r.json();
        if(!reply||!reply.ok){pending(null);return {ok:false,reason:String(reply&&reply.msg||'购买未成功')};}
        var paid=reply.data||{};
        if(Number(paid.payId)!==d.id||Number(paid.count)!==1||Number(paid.cost)!==d.cash||String(paid.playerId)!==actor)throw new Error('支付回执不匹配，结果待核对');
        if(w.GameGlobalYDXZ!==g||String(g.actorModel.actorID)!==actor)throw new Error('支付后角色切换，结果待核对');
        recharge.applyVoucherPayResult(paid,d.id,1);
        for(var i=0;i<20;i++){
          if(Number(g.OpenBoxModel.getItemCountById(304000000))>ore||Number(g.OpenBoxModel.getItemCountById(304000002))>superOre){pending(null);return {ok:true};}
          await new Promise(function(resolve){setTimeout(resolve,250);});
        }
        throw new Error('支付已确认但材料尚未到账，停止核对，不重复购买');
      }catch(e){throw new Error((e.message||e)+'；保留支付核对记录');}finally{clearTimeout(timer);}
    }
    function makeEngine(){return w.YDPetGrowth&&g&&g.PetModel?w.YDPetGrowth.create({game:g,alive:alive,log:log,pending:pending,buy:buy}):null;}
    var engine=makeEngine();
    function selection(attr){return Array.from(panel.querySelectorAll('['+attr+']:checked')).map(function(x){return Number(x.value);});}
    function plan(){var packs={};panel.querySelectorAll('[data-pack-id]').forEach(function(row){packs[row.dataset.packId]=row.querySelector('input[type=checkbox]').checked?Math.max(0,Math.floor(Number(row.querySelector('input[type=number]').value)||0)):0;});return {terminal:Number(panel.querySelector('[data-terminal]').value),targets:selection('data-target'),materials:selection('data-material'),buy:panel.querySelector('[data-buy]').checked,budget:Math.max(0,Math.floor(Number(panel.querySelector('[data-budget]').value)||0)),packs:packs};}
    function renderLists(config){
      if(!engine){log('魔兽数据未就绪，请进入游戏后重新打开控制台');return;}
      var pets=engine.list().filter(function(p){return [8,9].includes(Math.floor(engine.rank(p)/10));}),targets=panel.querySelector('[data-targets]'),materials=panel.querySelector('[data-materials]');targets.textContent='';materials.textContent='';
      pets.forEach(function(p){
        var l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=p.uid;c.setAttribute('data-target','');c.checked=(config.targets||[]).map(Number).includes(Number(p.uid));l.appendChild(c);l.appendChild(document.createTextNode(' '+engine.label(p)));targets.appendChild(l);
        var m=document.createElement('label'),mc=document.createElement('input');mc.type='checkbox';mc.value=p.uid;mc.setAttribute('data-material','');mc.disabled=engine.protectedPet(p)||c.checked;mc.checked=!mc.disabled&&(config.materials||[]).map(Number).includes(Number(p.uid));m.appendChild(mc);m.appendChild(document.createTextNode(' '+engine.label(p)+(engine.protectedPet(p)?'（保护）':'')));materials.appendChild(m);
        c.onchange=function(){mc.disabled=c.checked||engine.protectedPet(p);if(mc.disabled)mc.checked=false;};
      });
      if(!pets.length)targets.textContent='当前没有超凡或璀璨魔兽；本功能从超凡开始觉醒。';
    }
    (w.YDPetGrowth?w.YDPetGrowth.packs:[]).forEach(function(d){var row=document.createElement('label');row.dataset.packId=d.id;row.innerHTML='<input type="checkbox"> '+d.name+' · '+d.cash+'代金券 <input type="number" min="0" max="999" value="1" style="width:55px">份<br><small>'+d.desc+'</small>';var n=Number(saved.packs&&saved.packs[d.id]||0);row.querySelector('input[type=checkbox]').checked=n>0;row.querySelector('input[type=number]').value=n||1;panel.querySelector('[data-packs]').appendChild(row);});
    panel.querySelector('[data-terminal]').value=String(saved.terminal||90);panel.querySelector('[data-budget]').value=Number(saved.budget||0);panel.querySelector('[data-buy]').checked=!!saved.buy;
    renderLists(saved);panel.querySelector('[data-pending]').textContent=receipt?JSON.stringify(receipt):'无待确认请求';
    panel.querySelector('[data-refresh]').onclick=function(){if(host.running())return log('运行中请先停止再刷新');renderLists(plan());};
    panel.querySelector('[data-clear]').onclick=function(){if(host.running())return;pending(null);log('已解除待核对暂停；下次启动重新读取魔兽状态');};
    panel.querySelector('[data-stop]').onclick=function(){host.stop();log('已请求停止，等待当前请求返回');};
    panel.querySelector('[data-start]').onclick=async function(){
      if(!engine||!host.start())return;
      if(receipt&&receipt.kind==='pay'){host.finish();return log('有待核对支付请求，请先在游戏核对并解除暂停');}
      if(receipt&&receipt.kind!=='pay')pending(null);
      this.disabled=true;
      try{var config=plan();localStorage.setItem(key,JSON.stringify(config));engine=makeEngine();await engine.run(config);}catch(e){log('已停止：'+e.message);}finally{host.finish();this.disabled=false;}
    };
    return panel;
  };
})(window);
