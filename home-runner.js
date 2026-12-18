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
 function plan(x,opt,now){
   const {h,c,n,desc,text}=x;
   const job=(label,method,args,done)=>({label,method,args,done});
   const main=h.getUpgradeTasks()||[],tasks=main.concat(h.getDailyTasks()||[]);
   const claim=tasks.find(t=>+t.status===10);
   if(claim)return job("领取 "+desc(claim),"sendGardeTaskReq",[claim.type,claim.id],()=>![...h.getUpgradeTasks(),...h.getDailyTasks()].some(t=>t.id===claim.id&&t.type===claim.type&&+t.status===10));
   if(main.length&&main.every(t=>+t.status===20)&&!h.isMaxGrangeLv()){
     const lv=h.grangeLevel;return job("升级家园","sendGrangeUpgradeReq",[],()=>h.grangeLevel!==lv);
   }
   const fields=h.fieldList.filter(f=>+f.status===1),talents=h.talentList||[];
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
   if(opt.train){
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
 }
 function mount(root,host){
   root.innerHTML=`<div style="color:#dfebdc;line-height:1.7;font-size:13px">
   <div style="color:#ffe3a0;font-weight:bold" data-money></div>
   <div data-main style="background:#101b14;padding:7px;border-radius:7px;max-height:16vh;overflow:auto"></div>
   <label><input type="checkbox" checked data-key="autoTask"> 全自动分析主线任务（自动选地/选种/领奖升级）</label><br>
   <label><input type="checkbox" checked data-key="farm"> 自动开垦、播种、收获及主线地块升级</label><br>
   <label><input type="checkbox" checked data-key="upgradeFields"> 自动升级全部地块（含金土地，资源够即升满）</label><br>
   <label><input type="checkbox" checked data-key="fertilize"> 使用现有肥料</label>
   <div data-seeds></div>
   <label><input type="checkbox" checked data-key="train"> 训练场均衡升级</label>
   <label><input type="checkbox" checked data-key="speed"> 使用加速券</label>
   <div style="color:#abc4ac">自动领取主线和每日任务。仅用库存种子，不买种子。训练使用家园币及所需材料，余额不足时停止升级。</div>
   <div style="display:flex;gap:6px;margin:8px 0"><button data-refresh>刷新</button><button data-run style="background:#256747;color:white;padding:7px 14px">开始家园循环</button><button data-stop disabled>停止</button></div>
   <div data-log style="white-space:pre-wrap;max-height:15vh;overflow:auto;color:#99d4f6"></div></div>`;
   const q=k=>root.querySelector("[data-"+k+"]"),go=q("run"),stop=q("stop");
   const log=t=>{host.log(t);q("log").textContent=(t+"\n"+q("log").textContent).slice(0,2500)};
   function status({h,n,desc}){
     q("money").textContent="家园币 "+n(4000000)+" · 行动力 "+n(4000004)+" · 肥料 "+n(4000011)+" · 加速券 "+n(10700000);
     q("main").textContent="家园主线 · Lv."+h.grangeLevel;
     for(const t of h.getUpgradeTasks()){
       const line=document.createElement("div");line.textContent=desc(t)+(t.status==20?" ✓":t.status==10?" 可领取":"");q("main").append(line);
     }
   }
   let x,key;
   function opts(){return Object.fromEntries([...root.querySelectorAll("[data-key]")].map(i=>[i.dataset.key,i.tagName==="SELECT"?Number(i.value):i.checked]))}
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
         if(i.tagName==="SELECT")i.value=val;else i.checked=val;
       }
       go.disabled=false;
     }catch(e){log(e.message)}
   }
   root.onchange=()=>localStorage.setItem(key,JSON.stringify(opts()));
   q("refresh").onclick=refresh;
   stop.onclick=host.stop;
   go.onclick=async()=>{
     if(!host.start())return;
     const opt=opts();
     const active=()=>host.alive()&&w.GameGlobalYDXZ?.actorModel?.actorID===x.actor&&w.GameGlobalYDXZ.GrangeModel===x.h;
     try{
       root.querySelectorAll("input,select,button").forEach(i=>i.disabled=true);stop.disabled=false;
       while(active()){
         status(x);
         const now=Number(w.GameServer?.serverTimeMilli);if(!(now>0))throw Error("服务器时间未就绪");
         const step=plan(x,opt,now);
         if(!step){
           const waiting=opt.farm&&x.h.isEnoughStrength(false)&&x.h.fieldList.some(f=>f.plantId&&f.endTime>now)||opt.train&&x.h.talentList.some(t=>t.endTime>now);
           if(!waiting){log("本轮结束 · "+(opt.farm&&!x.h.isEnoughStrength(false)?"行动力不足 · ":"")+(opt.train?"当前无可升级天赋，家园币剩 "+x.n(4000000):"暂无可执行任务"));break}
           if(!q("log").textContent.startsWith("等待"))log("等待作物成熟或训练完成");
           for(let i=0;i<30&&active();i++)await sleep(500);
           continue;
         }
         if(typeof x.h[step.method]!=="function")throw Error(step.label+" 功能未就绪，请重新打开家园");
         log(step.label);x.h[step.method](...step.args);
         for(let i=0;i<60&&active()&&!step.done();i++)await sleep(250);
         if(active()&&!step.done())throw Error(step.label+" 未全部确认，请检查家园管家权限、库存和地块状态，已暂停避免重复消耗");
         await sleep(280);
       }
     }catch(e){log("暂停 · "+e.message)}
     finally{host.end();root.querySelectorAll("input,select,button").forEach(i=>i.disabled=false);stop.disabled=true;refresh()}
   };
   refresh();
 }
 w.YDHome={mount,read,plan};
})(window);
