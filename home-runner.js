(function(w){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 function read(){
   const g=w.GameGlobalYDXZ,h=g?.GrangeModel,c=g?.Config,o=g?.OpenBoxModel;
   if(!h?.fieldList||!c?.GrangeBaseConfig||!o||!g.actorModel?.actorID)throw Error("请先登录并打开家园，点击刷新");
   const n=id=>Number(o.getItemCountById(id))||0;
   const text=id=>w.OpenBoxUtil.ConvertLanguageToText(id)||String(id);
   const desc=t=>{const x=c.GrangeTaskConfig[t.id];return x?text(x.desc).replace("{0}",x.targetValue1)+" · "+(t.progress||0)+"/"+x.targetValue1:"任务 "+t.id};
   return {h,c,o,n,text,desc,actor:g.actorModel.actorID};
 }
 function planFarm(x,opt,now){
   const {h,c,n,desc,text}=x;
   const job=(label,method,args,done)=>({label,method,args,done});
   const main=h.getUpgradeTasks()||[],tasks=main.concat(h.getDailyTasks()||[]);
   const claim=tasks.find(t=>+t.status===10);
   if(claim)return job("领取 "+desc(claim),"sendGardeTaskReq",[claim.type,claim.id],()=>![...h.getUpgradeTasks(),...h.getDailyTasks()].some(t=>t.id===claim.id&&t.type===claim.type&&+t.status===10));
   if(main.length&&main.every(t=>+t.status===20)&&!h.isMaxGrangeLv()){
     const lv=h.grangeLevel;return job("升级家园","sendGrangeUpgradeReq",[],()=>h.grangeLevel!==lv);
   }
   const fields=h.fieldList.filter(f=>+f.status===1);
   const can=cost=>cost?.length&&cost.every(p=>p.id!=10300000&&p.count>0&&n(p.id)>=p.count);
   if(opt.farm){
     if(h.getCanUnlockFieldCount()>0){
       const id=h.calCanUnlockId()?.find(i=>h.getField(i)?.status===0);
       if(id!=null)return job("开垦地块 "+id,"sendGrangeUnlockFieldReq",[id],()=>h.getField(id)?.status===1);
     }
     for(let k=1;k<=3;k++){
       const lv=h.getPlantLevel(k),r=c.GrangePlantLevelConfig[k]?.[lv];
       if(r?.cost&&can([r.cost])&&h.isPlantCanUpgrade(k))return job("提升种植等级","sendGrangePlantUpgradeReq",[k],()=>h.getPlantLevel(k)>lv);
     }
     const need=main.filter(t=>+t.status===1).map(t=>desc(t).match(/地块提升至(\d+)级/)).find(Boolean);
     if(need){
       const f=fields.filter(f=>f.level<+need[1]&&can(c.GrangeFieldConfig[f.type]?.[f.level]?.cost)&&h.isCanUpgradeField(f)).sort((a,b)=>b.level-a.level)[0];
       if(f){const lv=f.level;return job("主线升级地块 "+f.id+" (Lv."+lv+"→"+(lv+1)+")","sendGrangeFieldUpgradeReq",[f.id],()=>h.getField(f.id).level>lv)}
     }
     if(opt.upgradeFields){
       const f=fields.filter(f=>can(c.GrangeFieldConfig[f.type]?.[f.level]?.cost)&&h.isCanUpgradeField(f)).sort((a,b)=>a.level-b.level||a.id-b.id)[0];
       if(f){const lv=f.level;return job("升级地块/金土地 "+f.id+" (Lv."+lv+"→"+(lv+1)+")","sendGrangeFieldUpgradeReq",[f.id],()=>h.getField(f.id).level>lv)}
     }
     let autoTypes=null;
     if(opt.autoTask){
       const unfinishedMain=main.filter(t=>+t.status===1).map(desc);
       const needTypes=new Set();
       for(const d of unfinishedMain){
         if(/沙生/.test(d))needTypes.add(1);
         if(/水生/.test(d))needTypes.add(2);
         if(/土生/.test(d))needTypes.add(3);
       }
       if(needTypes.size>0)autoTypes=needTypes;
     }
     if(h.isEnoughStrength(false)){
       const limit=Math.max(0,Math.floor(h.getStrengthCount()));
       const mature=fields.filter(f=>f.plantId>0&&f.endTime>0&&f.endTime<=now).slice(0,limit).map(f=>f.id);
       if(mature.length)return job("一键收获 · "+mature.length+" 块","sendGrangeFieldOneKeyHarvestReq",[mature],()=>mature.every(id=>h.getField(id)&&!h.getField(id).plantId));
       const empty=fields.filter(f=>!f.plantId&&h.isCanSow(f.id)).sort((a,b)=>b.level-a.level);
       for(const type of new Set(empty.map(f=>+f.type))){
         if(autoTypes&&!autoTypes.has(type))continue;
         const seedPick=opt.autoTask?0:opt[type];
         const seeds=Object.values(c.GrangePlantConfig).filter(p=>+p.type===type&&n(p.id)>0&&(seedPick===0||seedPick===+p.id)).sort((a,b)=>b.level-a.level);
         const sow={},names=[];
         let slots=empty.filter(f=>+f.type===type).slice(0,limit);
         for(const seed of seeds){
           if(!slots.length)break;
           const batch=slots.splice(0,Math.floor(n(seed.id)));
           if(batch.length)names.push(text(c.KnightsItemConfig[seed.id].name)+" ×"+batch.length);
           for(const f of batch)sow[f.id]=+seed.id;
         }
         const ids=Object.keys(sow);
         if(ids.length)return job("一键播种 · "+names.join("、")+" · 地块 "+ids.join(","),"sendGrangeFieldOneKeySowReq",[sow],()=>ids.every(id=>h.getField(+id)?.plantId==sow[id]));
       }
       if(opt.fertilize)for(const [id,sec] of Object.entries(c.GrangeBaseConfig.manure||{})){
         let left=Math.floor(n(+id));
         if(+id===10300000||left<=0||!(sec>0))continue;
         const fertilizer={},before={},ids=[];
         for(const f of fields){
           if(!left||ids.length>=limit)break;
           if(!f.plantId||!(f.endTime>now))continue;
           const count=Math.min(left,Math.ceil((f.endTime-now)/(sec*1000)));
           before[f.id]=Number(f.endTime);ids.push(f.id);
           fertilizer[f.id]={id:+id,count};left-=count;
         }
         if(ids.length)return job("一键施肥 · "+ids.length+" 块 · 肥料 ×"+(n(+id)-left),"sendGrangeFieldOneKeyFertilizerReq",[fertilizer],()=>ids.every(i=>h.getField(i)?.endTime<before[i]));
       }
     }
   }
 }
 function planTrain(x,opt,now){
   if(!opt.train)return;
   const {h,n,desc,text}=x;
   const job=(label,method,args,done)=>({label,method,args,done});
   const main=h.getUpgradeTasks()||[],talents=h.talentList||[];
   const can=cost=>cost?.length&&cost.every(p=>p.id!=10300000&&p.count>0&&n(p.id)>=p.count);
   for(const t of talents){
     const end=Number(t.endTime),cur=()=>h.talentList.find(v=>v.id===t.id);
     if(!(end>0))continue;
     if(end<=now)return job("完成训练 "+t.id,"sendGrangeTalentCheck",[t.id],()=>!cur()?.endTime);
     if(opt.speed&&n(10700000)){
       const qty=Math.min(n(10700000),Math.ceil((end-now)/300000));
       return job("训练加速 ×"+qty,"sendGrangeTalentSpeedUp",[t.id,qty],()=>cur()?.endTime<end);
     }
   }
   if(n(4000000)>0){
     const tierNeed=main.filter(t=>+t.status===1).map(t=>desc(t).match(/(\d+)阶及以上天赋/)).find(Boolean);
     const targetTier=tierNeed?+tierNeed[1]:0;
     const cands=talents.filter(t=>{
       const r=h.getBlockConfig(t);
       return !t.endTime&&r&&can(r.cost)&&r.cost.some(p=>p.id==4000000)&&h.checkBlockCanUpgrade(r);
     });
     const t=cands.sort((a,b)=>{
       const aNeed=targetTier>0&&a.level<targetTier?0:1, bNeed=targetTier>0&&b.level<targetTier?0:1;
       return aNeed-bNeed||a.level-b.level||a.id-b.id;
     })[0];
     if(t){
       const lv=t.level;
       return job("训练 "+text(h.getBlockConfig(t).name)+" Lv."+lv,"sendGrangeTalentUpgrade",[t.id],()=>h.talentList.some(i=>i.id===t.id&&(i.endTime>0||i.level>lv)));
     }
   }
 }
 function plan(x,opt,now){return planFarm(x,opt,now)||planTrain(x,opt,now)}
 const GRANGE_POPUP_GROUPS=[30,31,32,33,34,35];
 function fmtPackRewards(x,pk){
   const items=pk?.item||[],counts=pk?.count||[],parts=[];
   for(let i=0;i<items.length;i++){
     const id=+items[i],cnt=+counts[i];
     if(!id||!(cnt>0))continue;
     const nm=id===4000011?"肥料":(x.c.KnightsItemConfig?.[id]?.name?x.text(x.c.KnightsItemConfig[id].name):String(id));
     parts.push(nm+"×"+cnt);
   }
   return parts.join("、");
 }
 function getGrangeLimitPacks(x){
   const act=x.o?.getActivityInfo?.(),list=act?.activity_limitpackage||[];
   const nowSec=Number(w.GameServer?.serverTime)||Math.floor(Date.now()/1000);
   const popTbl=x.c.KnightsPopupPackagesConfig||{},pkgTbl=x.c.KnightsPackageConfig||{},sgTbl=x.c.KnightsShopGoodsConfig||{},payTbl=x.c.PayItemsConfig||{};
   const grangePkgIds=new Set();
   for(const gid of GRANGE_POPUP_GROUPS){
     for(const pid of (popTbl[gid]?.packages||[]))grangePkgIds.add(+pid);
   }
   const out=[];
   for(const e of list){
     if(!e)continue;
     const pid=+e.id,type=+e.type||0,exp=+e.expiretime||0;
     if(!(pid>0)||!(exp>nowSec))continue;
     if(!((type>=30&&type<=35)||grangePkgIds.has(pid)))continue;
     const pk=pkgTbl[pid]||{},sg=sgTbl[pid]||{},payId=+(sg.payId||pid),pay=payTbl[payId]||payTbl[pid]||{};
     const cash=Number(pay.cash||pay.priceR||pay.price||0);
     const limit=Number(sg.limit||0),bought=Number(x.o.getBuyItemCount?.(pid)||0);
     const remain=limit>0?Math.max(0,limit-bought):99;
     out.push({
       id:pid,type,expiretime:exp,sig:`${pid}:${type}:${exp}`,payId,cash,
       name:pay.nameCN?String(pay.nameCN):("礼包"+pid),
       limit,bought,remain,leftMin:Math.max(1,Math.ceil((exp-nowSec)/60)),
       rewards:fmtPackRewards(x,pk)
     });
   }
   return out;
 }
 function packQtyFor(pack,mainCount){
   const n=Math.max(1,Math.min(99,Math.floor(Number(mainCount)||99)));
   return (pack.cash===30||pack.cash===60||pack.cash===68)?n:1;
 }
 async function buyGrangeSeedPack(x,pack,count,log){
   const reqQty=Math.max(1,Math.min(99,Math.floor(Number(count)||1)));
   const qty=pack.limit>0?Math.min(reqQty,pack.remain):reqQty;
   if(!(qty>0))return {ok:false,reason:`${pack.cash}元档(${pack.name})已达限购上限`};
   const api=w.VOUCHER_API,ui=w.UserInfo;
   if(!api||!ui?.openId||!ui?.ServerID)return {ok:false,reason:"未检测到代金券接口 VOUCHER_API"};
   log(`正在购买${pack.cash}元种子礼包：${pack.name} ×${qty}（消耗 ${pack.cash*qty} 代金券）...`);
   const ctrl=w.AbortController?new w.AbortController():null;
   let timer=null;
   try{
     const reply=await Promise.race([
       w.fetch(api,{
         method:"POST",
         headers:{"Content-Type":"application/json"},
         body:JSON.stringify({
           action:"pay",
           key:w.VOUCHER_KEY||"",
           username:ui.openId,
           playerId:String(x.actor),
           payId:Number(pack.payId),
           count:qty,
           serverId:Number(ui.ServerID)
         }),
         signal:ctrl?ctrl.signal:undefined
       }).then(r=>r.json()),
       new Promise((_,rej)=>{timer=setTimeout(()=>{ctrl?.abort();rej(Error("代金券购买超时"))},30000)})
     ]);
     if(timer)clearTimeout(timer);
     if(reply?.ok){
       try{w.GameGlobalYDXZ?.RechargeModel?.applyVoucherPayResult?.(reply.data,pack.payId)}catch(_){}
       const bal=reply.data?.balance!=null?` · 代金券余 ${reply.data.balance}`:"";
       log(`购买${pack.cash}元种子礼包成功 · ${pack.name} ×${qty}${pack.rewards?"（"+pack.rewards+"）":""}${bal}`);
       return {ok:true,qty,balance:reply.data?.balance};
     }
     const reason=reply?.msg||reply?.error||"购买失败";
     log(`购买${pack.cash}元种子礼包失败 · ${reason}`);
     return {ok:false,reason};
   }catch(e){
     if(timer)clearTimeout(timer);
     const reason=e?.message||String(e);
     log(`购买${pack.cash}元种子礼包异常 · ${reason}`);
     return {ok:false,reason};
   }
 }
 async function buyGrangePackRound(x,mainCount,boughtSigs,lastPayRef,isAlive,log,onUpdate){
   let boughtSteps=0;
   const roundIds=new Set();
   for(let step=0;step<12&&isAlive();step++){
     const pack=getGrangeLimitPacks(x).find(p=>p.remain>0&&!boughtSigs.has(p.sig)&&!roundIds.has(p.id));
     if(!pack)break;
     const waitMs=Math.max(0,1400-(Date.now()-lastPayRef.t));
     if(waitMs>0)await sleep(waitMs);
     if(!isAlive())break;
     const qty=packQtyFor(pack,mainCount);
     lastPayRef.t=Date.now();
     boughtSigs.add(pack.sig);
     roundIds.add(pack.id);
     const res=await buyGrangeSeedPack(x,pack,qty,log);
     if(!res.ok){
       return {boughtSteps,stoppedReason:res.reason||"购买失败",noVoucher:/不足|余额/.test(res.reason||"")};
     }
     boughtSteps++;
     if(onUpdate)onUpdate();
     // 等待服务端推送下一个弹出档位（最长等 2.5 秒；若回到本轮已买过的档位id则说明一整轮已完成）
     for(let wIdx=0;wIdx<10&&isAlive();wIdx++){
       await sleep(250);
       const nextPack=getGrangeLimitPacks(x).find(p=>p.remain>0&&!boughtSigs.has(p.sig));
       if(nextPack)break;
     }
     if(onUpdate)onUpdate();
   }
   return {boughtSteps,stoppedReason:"",noVoucher:false};
 }
 function needSeedOrFert(x,opt){
   if(opt.fertilize&&x.n(4000011)<50000)return true;
   if(!opt.farm)return false;
   const fields=x.h.fieldList.filter(f=>+f.status===1);
   const emptyTypes=new Set(fields.filter(f=>!f.plantId&&x.h.isCanSow(f.id)).map(f=>+f.type));
   for(const type of emptyTypes){
     const seedPick=opt.autoTask?0:opt[type];
     if(seedPick===-1)continue;
     const hasSeed=Object.values(x.c.GrangePlantConfig).some(p=>+p.type===type&&x.n(p.id)>0&&(seedPick===0||seedPick===+p.id));
     if(!hasSeed)return true;
   }
   return false;
 }
 function mount(root,host){
   root.innerHTML=`<div style="color:#dfebdc;line-height:1.7;font-size:13px">
   <div style="color:#ffe3a0;font-weight:bold" data-money></div>
   <div data-packinfo style="color:#a7e3c0;font-size:12px;margin:2px 0"></div>
   <div data-main style="background:#101b14;padding:7px;border-radius:7px;max-height:16vh;overflow:auto"></div>
   <label><input type="checkbox" checked data-key="autoTask"> 全自动分析主线任务（自动选地/选种/领奖升级）</label><br>
   <label><input type="checkbox" checked data-key="farm"> 自动开垦、播种、收获及主线地块升级</label><br>
   <label><input type="checkbox" checked data-key="upgradeFields"> 自动升级全部地块（含金土地，资源够即升满）</label><br>
   <label><input type="checkbox" checked data-key="fertilize"> 使用现有肥料</label><br>
   <label><input type="checkbox" data-key="buySeedPack30"> 边种地边自动买种子礼包（后台并行，30/60档买设定份数，其他档买1）</label><br>
   <div style="display:flex;align-items:center;gap:6px;margin:2px 0 4px 18px;flex-wrap:wrap">
     <span>30/60档份数(1-99):</span>
     <input type="number" min="1" max="99" value="99" data-key="buySeedPackCount" style="width:58px;background:#192d23;color:#ffe6b0;border:1px solid #355d48;border-radius:4px;padding:2px 6px">
     <select data-key="buySeedPackMode" style="background:#192d23;color:#ffe6b0;border:1px solid #355d48;border-radius:4px;padding:2px 4px">
       <option value="0">缺种或肥料&lt;5万时买一轮</option>
       <option value="1">边种边持续循环买</option>
     </select>
     <button data-buy30 style="padding:2px 8px;background:#3a5f2d;color:#fff;border:none;border-radius:4px;cursor:pointer">快速买完本轮礼包</button>
   </div>
   <div data-seeds></div>
   <label><input type="checkbox" checked data-key="train"> 训练场均衡升级</label>
   <label><input type="checkbox" checked data-key="speed"> 使用加速券</label>
   <div style="color:#abc4ac">买礼包与种地/施肥/收获完全并行不互相卡顿。30/60(68)元档买设定份数(默认99)，其他档买1快速过轮。</div>
   <div style="display:flex;gap:6px;margin:8px 0"><button data-refresh>刷新</button><button data-run style="background:#256747;color:white;padding:7px 14px">开始家园循环</button><button data-stop disabled>停止</button></div>
   <div data-log style="white-space:pre-wrap;max-height:15vh;overflow:auto;color:#99d4f6"></div></div>`;
   const q=k=>root.querySelector("[data-"+k+"]"),go=q("run"),stop=q("stop"),buy30Btn=q("buy30");
   const log=t=>{host.log(t);q("log").textContent=(t+"\n"+q("log").textContent).slice(0,2500)};
   function status(cur){
     const {h,n,desc}=cur;
     q("money").textContent="家园币 "+n(4000000)+" · 行动力 "+n(4000004)+" · 肥料 "+n(4000011)+" · 加速券 "+n(10700000);
     const packs=getGrangeLimitPacks(cur);
     const curCount=Number(root.querySelector('[data-key="buySeedPackCount"]')?.value)||99;
     if(packs.length){
       q("packinfo").textContent="限时种子礼包："+packs.map(p=>`${p.cash}元档(${p.name},余${p.leftMin}分,计划×${packQtyFor(p,curCount)}${p.rewards?" · "+p.rewards:""})`).join(" / ");
     }else{
       q("packinfo").textContent="限时种子礼包：当前未弹出（播种/缺种时触发）";
     }
     q("main").textContent="家园主线 · Lv."+h.grangeLevel;
     for(const t of h.getUpgradeTasks()){
       const line=document.createElement("div");line.textContent=desc(t)+(t.status==20?" ✓":t.status==10?" 可领取":"");q("main").append(line);
     }
   }
   let x,key;
   function opts(){
     return Object.fromEntries([...root.querySelectorAll("[data-key]")].map(i=>{
       if(i.tagName==="SELECT")return [i.dataset.key,Number(i.value)];
       if(i.type==="number")return [i.dataset.key,Math.max(1,Math.min(99,Math.floor(Number(i.value)||99)))];
       return [i.dataset.key,i.checked];
     }));
   }
   function refresh(){
     go.disabled=true;
     try{
       x=read();status(x);key="yd-home-"+w.UserInfo.ServerID+"-"+x.actor;
       const saved=JSON.parse(localStorage.getItem(key)||"{}");
       q("seeds").replaceChildren();
       for(let k=1;k<=3;k++){
         const el=document.createElement("select");el.dataset.key=k;el.style.cssText="background:#192d23;color:#ffe6b0;padding:5px;margin:3px;width:78%";
         el.add(new Option("自动选库存最高等级","0"));el.add(new Option("不播种","-1"));
         for(const p of Object.values(x.c.GrangePlantConfig).filter(p=>p.type==k))el.add(new Option(x.text(x.c.KnightsItemConfig[p.id].name)+" · "+x.n(p.id),p.id));
         q("seeds").append(["","沙地","水地","土地"][k],el,document.createElement("br"));
       }
       for(const i of root.querySelectorAll("[data-key]")){
         const val=saved[i.dataset.key];if(val==null)continue;
         if(i.tagName==="SELECT"||i.type==="number")i.value=val;else i.checked=val;
       }
       status(x);
       go.disabled=false;
     }catch(e){log(e.message)}
   }
   root.onchange=()=>{if(key)localStorage.setItem(key,JSON.stringify(opts()));if(x)status(x)};
   q("refresh").onclick=refresh;
   stop.onclick=host.stop;
   buy30Btn.onclick=async()=>{
     try{
       x=read();status(x);
       const opt=opts();
       const activePacks=getGrangeLimitPacks(x).filter(p=>p.remain>0);
       if(!activePacks.length){
         log("当前没有已弹出的家园种子礼包（需先在家园触发弹窗）");
         return;
       }
       buy30Btn.disabled=true;
       const res=await buyGrangePackRound(x,opt.buySeedPackCount,new Set(),{t:0},()=>true,log,()=>status(x));
       log(`本轮种子礼包快速购买结束 · 共买 ${res.boughtSteps} 档`+(res.stoppedReason?"（"+res.stoppedReason+"）":""));
       status(x);
     }catch(e){log("买种子礼包出错 · "+e.message)}
     finally{buy30Btn.disabled=false}
   };
   go.onclick=async()=>{
     if(!host.start())return;
     const opt=opts();
     const boughtSigs=new Set();
     const lastPayRef={t:0};
     let loopErr=null,doneAll=false;
     const active=()=>!loopErr&&!doneAll&&host.alive()&&w.GameGlobalYDXZ?.actorModel?.actorID===x.actor&&w.GameGlobalYDXZ.GrangeModel===x.h;
     let farmIdle=!opt.farm,trainIdle=!opt.train,packIdle=!opt.buySeedPack30;
     async function runStep(step){
       if(typeof x.h[step.method]!=="function")throw Error(step.label+" 功能未就绪，请重新打开家园");
       log(step.label);x.h[step.method](...step.args);
       for(let i=0;i<60&&active()&&!step.done();i++)await sleep(250);
       if(active()&&!step.done())throw Error(step.label+" 未全部确认，请检查家园管家权限、库存和地块状态，已暂停避免重复消耗");
     }
     const packWorker=(async()=>{
       if(!opt.buySeedPack30){packIdle=true;return;}
       try{
         while(active()&&opt.buySeedPack30){
           const continuous=opt.buySeedPackMode===1;
           const shouldBuy=continuous||needSeedOrFert(x,opt);
           const hasNew=shouldBuy&&getGrangeLimitPacks(x).some(p=>p.remain>0&&!boughtSigs.has(p.sig));
           if(hasNew){
             packIdle=false;
             const res=await buyGrangePackRound(x,opt.buySeedPackCount,boughtSigs,lastPayRef,active,log,()=>status(x));
             if(res.noVoucher){
               opt.buySeedPack30=false;
               log("代金券不足，已自动停止后台买礼包，种地/训练继续执行");
               break;
             }
             if(res.boughtSteps>0)log(`后台本轮礼包已买完（共 ${res.boughtSteps} 档）`);
           }else{
             packIdle=true;
             await sleep(600);
           }
         }
       }finally{packIdle=true;}
     })();
     const trainWorker=(async()=>{
       if(!opt.train){trainIdle=true;return;}
       try{
         while(active()){
           const now=Number(w.GameServer?.serverTimeMilli);
           if(!(now>0)){await sleep(300);continue;}
           const step=planTrain(x,opt,now);
           if(step){
             trainIdle=false;
             await runStep(step);
             status(x);
             await sleep(220);
           }else{
             const waitingTrain=x.h.talentList.some(t=>Number(t.endTime)>now);
             trainIdle=!waitingTrain;
             await sleep(600);
           }
         }
       }catch(e){if(!loopErr)loopErr=e;}
       finally{trainIdle=true;}
     })();
     const farmWorker=(async()=>{
       let idleStreak=0;
       try{
         while(active()){
           status(x);
           const now=Number(w.GameServer?.serverTimeMilli);if(!(now>0))throw Error("服务器时间未就绪");
           const step=planFarm(x,opt,now);
           if(step){
             farmIdle=false;idleStreak=0;
             await runStep(step);
             status(x);
             await sleep(260);
             continue;
           }
           const waitingFarm=opt.farm&&x.h.isEnoughStrength(false)&&x.h.fieldList.some(f=>f.plantId&&f.endTime>now);
           farmIdle=!waitingFarm;
           if(farmIdle&&trainIdle&&packIdle){
             idleStreak++;
             if(idleStreak>=3){
               doneAll=true;
               log("本轮结束 · "+(opt.farm&&!x.h.isEnoughStrength(false)?"行动力不足 · ":"")+(opt.train?"当前无可升级天赋，家园币剩 "+x.n(4000000):"暂无可执行任务"));
               break;
             }
           }else{
             idleStreak=0;
             if((waitingFarm||!trainIdle)&&!q("log").textContent.startsWith("等待")&&farmIdle&&packIdle){
               log("等待作物成熟或训练完成");
             }
           }
           await sleep(600);
         }
       }catch(e){if(!loopErr)loopErr=e;}
       finally{farmIdle=true;}
     })();
     try{
       root.querySelectorAll("input,select,button").forEach(i=>i.disabled=true);stop.disabled=false;
       await Promise.all([packWorker,trainWorker,farmWorker]);
       if(loopErr)throw loopErr;
     }catch(e){log("暂停 · "+e.message)}
     finally{doneAll=true;host.end();root.querySelectorAll("input,select,button").forEach(i=>i.disabled=false);stop.disabled=true;refresh()}
   };
   refresh();
 }
 w.YDHome={mount,read,plan,getGrangeLimitPacks};
})(window);
