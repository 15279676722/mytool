(function(w){
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  let payLock=Promise.resolve(),lastPayAt=0;
  function context(type){
    const g=w.GameGlobalYDXZ,ob=g?.OpenBoxModel,m=g?.OpenBoxActivityModel;
    const a=m?.GetActivityDataByType(type),egg=type===52;
    if(!a||a.isOpenActivity?.()===false)throw Error("活动未开放，请在游戏中确认活动入口");
    const cfg=g.Config,prefix="KnightsActivityType"+type,base=cfg[prefix+"BaseConfig"]?.[a.id];
    if(!base?.cost?.id||!ob)throw Error("活动配置未加载，请稍后刷新");
    const count=id=>Number(ob.getItemCountById(id))||0;
    const tickets=()=>[base.cost,base.freeCost].reduce((n,x)=>n+(x?.id?Math.floor(count(x.id)/(Number(x.count)||1)):0),0);
    const name=x=>{const t=cfg.KnightsItemConfig[x.id]?.name;return (t&&w.OpenBoxUtil.ConvertLanguageToText(t)||x.id)+" ×"+x.count};
    const shop=Object.values((egg?a.getExchangeShopConfig():a.getShopConfig())||{}).filter(r=>r&&a.isShowShopItem?.(r)!==false).map(r=>{
      const idx=Number(r.index),cost=r.payItems||r.payitems||r.cost,items=r.rewardItems||r.rewards||r.rewarditems||[r.reward];
      const pays=[].concat(cost||[]),bought=()=>Number(egg?a.getExchangeCount(idx):a.getShopBuyItemCount(idx));
      return {idx,pays,bought,left:()=>Math.max(0,Number(r.count??r.limit)-bought()),title:items.filter(Boolean).map(name).join(" + "),price:pays.map(name).join(" + "),key:idx+"-"+JSON.stringify([items,pays])};
    }).filter(r=>Number.isInteger(r.idx)&&r.title&&r.pays.length&&r.pays.every(x=>x.id&&x.count>0)&&Number.isFinite(r.left()));
    const pack=Object.values(cfg[prefix+"ShopConfig"]?.[a.id]||{}).map(r=>{
      const goods=cfg.KnightsShopGoodsConfig[r.shopId],p=cfg.KnightsPackageConfig[r.shopId],pay=cfg.PayItemsConfig[goods?.payId];
      if(!goods?.switch||goods.costId?.length||Number(pay?.cash)!==648)return;
      const amt=Number(p?.count?.[p.item?.indexOf(base.cost.id)]);
      if(amt>0)return {amt,payId:Number(goods.payId),left:()=>Number(r.limit)<0?Infinity:Number(r.limit)-Number(egg?a.getShopItemBuyCount(r.shopId):a.getPackageBuyCount(r.shopId))};
    }).filter(Boolean).sort((x,y)=>y.amt-x.amt)[0];
    const actor=String(g.actorModel?.actorID||""),sid=Number(w.UserInfo?.ServerID),user=w.UserInfo?.openId;
    const valid=()=>!!actor&&w.GameGlobalYDXZ===g&&String(g.actorModel?.actorID)===actor&&sid===Number(w.UserInfo?.ServerID)&&user===w.UserInfo?.openId&&m.GetActivityDataByType(type)?.id===a.id&&a.isOpenActivity?.()!==false;
    return {type,g,m,ob,a,base,egg,count,tickets,shop,pack,actor,sid,user,valid};
  }
  async function request(send){
    let timer;
    try{
      const r=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error("请求超时，请核对结果")),15000);send(ok,no)});
      if(r?.pending||Number(r?.result??0)!==0)throw Error(r?.errInfo||"活动请求失败 "+r?.result);
    }finally{clearTimeout(timer)}
  }
  async function execute(c,selected,max,alive,log,batch=1){
    const {g,ob,m,a,egg,base,count,tickets,pack,actor,sid,user}=c;
    let bought=0,drawn=0,orders=0,last=0;
    const receipt="yd-draw-pending-"+sid+"-"+actor+"-"+a.id;
    function check(){if(!alive()||!c.valid())throw Error("已停止或角色、活动发生变化")}
    async function verify(fn){
      for(let i=0;i<24;i++){check();if(fn())return;await sleep(200)}
      throw Error("数据未更新，请核对后再操作，不自动重发");
    }
    const reward=(mod,index,n=0)=>request((ok,no)=>m.sendActivityReward(a.id,mod,index,n,ok,no));
    async function buy(){
      let release=()=>{};
      const prev=payLock;
      payLock=new Promise(r=>{release=r;});
      await prev;
      try{
        check();
        if(!pack||!(pack.left()>0))throw Error("648 档未开放或已限购");
        const recharge=w.YDPetGrowth?.rechargeModel(g);
        if(!user||!sid||!recharge||!w.VOUCHER_API)throw Error("代金券接口未就绪");
        await sleep(Math.max(0,1350-(Date.now()-Math.max(last,lastPayAt))));check();
        if(tickets()>0)return;
        if(localStorage.getItem(receipt))throw Error("上笔订单待核对，请核对到账后再解锁");
        const payId=pack.payId,before=count(base.cost.id);
        const qty=Math.max(1,Math.min(Number(batch)||1,max-bought,Number.isFinite(pack.left())?pack.left():(Number(batch)||1)));
        localStorage.setItem(receipt,String(payId));last=lastPayAt=Date.now();
        log("补购 648 券礼包 ×"+qty+" · 第 "+(bought+1)+"~"+(bought+qty)+"/"+max+" 份");
        const r=await fetch(w.VOUCHER_API,{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(30000),body:JSON.stringify({action:"pay",key:w.VOUCHER_KEY||"",username:user,playerId:actor,payId,count:qty,serverId:sid})});
        const reply=await r.json(),d=reply.data;
        if(reply.ok===false&&/余额不足/.test(reply.msg)){localStorage.removeItem(receipt);throw Error("代金券不足")}
        if(!r.ok||!reply.ok||!c.valid()||Number(d?.payId)!==payId||Number(d.count)!==qty||Number(d.cost)!==648*qty||String(d.playerId)!==actor)throw Error("购买未确认，请核对订单");
        recharge.applyVoucherPayResult(d,payId,qty);bought+=qty;
        await verify(()=>count(base.cost.id)>before);
        localStorage.removeItem(receipt);log("道具已到账 · 本次 "+qty+" 份 · 累计 "+bought*648+" 券");
      }finally{release();}
    }
    while(true){
      check();
      if(!egg&&a.recordList?.length){
        await reward(a.MODULE_SELECT??1,0);await verify(()=>!a.recordList?.length);log("已领取宝盒候选第 1 项");continue;
      }
      if(egg)for(const id of base.reward?.length?base.reward:[15400013,15400012,15400004,15400003]){
        while(count(id)>0){
          check();const before=count(id),n=Math.min(999,before);
          await request((ok,no)=>ob.Rpc(10025,{index:id,count:n,selects:null},ok,no));
          await verify(()=>count(id)<before);log("开启扭蛋宝箱 ×"+n);
        }
      }
      for(const row of selected){
        while(row.left()>0){
          const n=Math.min(99,row.left(),...row.pays.map(p=>Math.floor(count(p.id)/p.count)));
          if(!(n>0))break;
          check();const before=row.bought();
          await reward(egg?a.MODULE_EXCHANGE??1:a.MODULE_BUY??2,row.idx,n);
          await verify(()=>row.bought()>=before+n);orders+=n;log("兑换 "+row.title+" · "+n+" 份");
        }
      }
      if(selected.length&&selected.every(r=>r.left()===0)){log("所选兑换已完成");break}
      check();const available=tickets();
      if(!available){
        if(bought>=max){log("抽奖道具已用完，未开启补购或已达本轮上限");break}
        await buy();continue;
      }
      const n=egg?(Number(a.record||0)>=(Number(base.basePoint)||350)?1:Math.min(3,available)):(available>=10?10:1);
      await reward(a.MODULE_DRAW??0,n);drawn+=n;
      await verify(()=>tickets()<available||(!egg&&a.recordList?.length));
      log("累计抽取 "+drawn+" 次 · 兑换 "+orders+" 份 · 消耗 "+bought*648+" 券");
      await sleep(220);
    }
  }
  function mount(root,type,h){
    root.innerHTML=`<style>.ydlot{font:13px/1.55 sans-serif;color:#e0eadf}.ydlot input,.ydlot button{color:inherit;background:#1d3028;border:1px solid #537061;border-radius:6px;padding:6px;cursor:pointer}.ydlot label{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid #344036;cursor:pointer}.ydlot input[type=checkbox]{width:17px;height:17px;accent-color:#318763}.ydlot small{color:#a7cabc}.ydlot button:disabled{opacity:.5}</style>
    <div class="ydlot"><strong style="color:#ffda90"></strong> <button data-r>刷新</button>
    <div>每轮抽取后兑换，勾选项兑完即停。未勾选只抽取。</div>
    <small>${type===52?"自动开启扭蛋宝箱，最多三连，保底单抽":"月光宝盒（时光宝盒）· 优先十连，候选领取第 1 项"}</small>
    <label>648 券礼包最多 <input type="number" data-max value="0" min="0" max="200" style="width:52px"> 份 · 单次买 <input type="number" data-batch value="1" min="1" max="50" style="width:44px"> 份 <small data-cost></small></label>
    <div style="margin:6px 0"><button data-all>全选可兑</button> <button data-none>清空</button> <span></span></div>
    <section style="max-height:23vh;overflow:auto"></section>
    <div style="margin:8px 0;display:flex;gap:6px;flex-wrap:wrap"><button data-run style="background:#216142">开始抽取</button>${type===52?' <button data-pure style="background:#285578">纯扭蛋（买礼包连抽）</button>':''} <button data-stop>停止</button> <button data-reset hidden>已核对上笔订单</button></div>
    <div data-log style="white-space:pre-wrap;max-height:90px;overflow:auto;color:#9ed9ee"></div></div>`;
    const q=s=>root.querySelector(s),list=q('section'),limit=q('[data-max]'),batchInput=q('[data-batch]'),go=q('[data-run]'),pure=q('[data-pure]'),stop=q('[data-stop]'),reset=q('[data-reset]'),out=q('[data-log]');
    let c,key,receipt,running=false,chosen=new Set(),controls=[];
    function log(text){h.log(text);out.textContent=(new Date().toLocaleTimeString()+" "+text+"\n"+out.textContent).slice(0,4000)}
    function update(){
      q('span').textContent="已选 "+chosen.size+" 项";
      q('[data-cost]').textContent=+limit.value>0?"最多 "+Number(limit.value)*648+" 券":"0 不补购";
      if(!c)return;
      q('strong').textContent="可抽 "+c.tickets()+" 次 · 商店 "+controls.length+" 项";
      for(const [r,input,desc] of controls){
        input.checked=chosen.has(r.key);input.disabled=running||!r.left();
        desc.textContent=r.price+" · 剩 "+r.left()+" 份";
      }
      reset.hidden=running||!localStorage.getItem(receipt);
    }
    function save(){localStorage.setItem(key,JSON.stringify([...chosen]));update()}
    function load(){
      list.replaceChildren();controls=[];go.disabled=true;if(pure)pure.disabled=true;c=null;
      try{
        c=context(type);key="yd-shop-"+c.sid+"-"+c.actor+"-"+c.a.id+"-"+type;
        receipt="yd-draw-pending-"+c.sid+"-"+c.actor+"-"+c.a.id;
        if(!c.shop.length)throw Error("兑换配置尚未加载，请刷新");const saved=JSON.parse(localStorage.getItem(key)||"[]");
        chosen=new Set(c.shop.filter(r=>saved.includes(r.key)).map(r=>r.key));
        for(const r of c.shop){
          const el=document.createElement("label"),input=document.createElement("input"),txt=document.createElement("div"),desc=document.createElement("small");
          input.type="checkbox";input.onchange=()=>{if(input.checked)chosen.add(r.key);else chosen.delete(r.key);save()};
          txt.textContent=r.title;txt.append(document.createElement("br"),desc);el.append(input,txt);list.append(el);controls.push([r,input,desc]);
        }
        update();go.disabled=false;if(pure)pure.disabled=false;
      }catch(e){q('strong').textContent=e.message}
    }
    limit.oninput=update;stop.disabled=true;stop.onclick=()=>{h.stop();log("已请求停止，等待本次操作结束")};
    reset.onclick=()=>{if(!running&&confirm("请确认已核对代金券和道具。清除待核对记录？")){localStorage.removeItem(receipt);update()}};
    q('[data-r]').onclick=load;q('[data-all]').onclick=()=>{if(!c)return;chosen=new Set(c.shop.filter(r=>r.left()>0).map(r=>r.key));save()};
    q('[data-none]').onclick=()=>{if(c){chosen.clear();save()}};
    async function runDraw(pureMode){
      if(running||!c?.valid())return log("请刷新活动");
      const max=Number(limit.value),batch=Number(batchInput.value);
      if(!Number.isInteger(max)||max<0||max>200)return log("请输入 0～200 的整数份数");
      if(!Number.isInteger(batch)||batch<1||batch>50)return log("单次购买份数请输入 1～50 的整数");
      if(pureMode&&max<=0)return log("纯扭蛋模式请先输入大于 0 的 648 礼包份数");
      if(!pureMode&&!chosen.size&&max&&!confirm("没有勾选兑换商品，将只抽奖，最多消耗 "+max*648+" 券。继续？"))return;
      if(max&&!c.pack)return log("未找到可用的 648 档礼包");
      if(max&&localStorage.getItem(receipt))return log("请先核对上笔订单");
      if(!h.start())return log("该抽奖已在运行或功能未开启");
      running=true;
      const items=pureMode?[]:c.shop.filter(r=>chosen.has(r.key));
      try{
        root.querySelectorAll("button,input").forEach(x=>x.disabled=true);stop.disabled=false;
        log((pureMode?"开始纯扭蛋 · 不兑换":"开始 · 兑换 "+items.length+" 项")+" · 预算上限 "+max*648+" 券 · 单次买 "+batch+" 份");
        await execute(c,items,max,h.alive,t=>{log(t);update()},batch);
      }catch(e){log("停止 · "+(e.message||e.errInfo||String(e)))}
      finally{running=false;h.end();root.querySelectorAll("button,input").forEach(x=>x.disabled=false);stop.disabled=true;update()}
    }
    go.onclick=()=>runDraw(false);
    if(pure)pure.onclick=()=>runDraw(true);
    load();
  }
  w.YDActivityDraw={mount,context,execute};
})(window);
