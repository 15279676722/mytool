(function (w) {
  'use strict';
  if (w.YDBulwark) w.YDBulwark.dispose();
  const KEY = 'yd_bulwark_strategy_v1';
  const DEFAULT_ORDER = [11,10,23,22,4,1,2,12,25,13,24,3,19,27,31,34,35,15,14,20,21,9,18,30,26,32,33,7,6,29,28,5,17,16,8];
  const state = {busy:false,running:false,unconfirmed:false,mode:'normal',opening:null,owner:null,actor:'',token:0, timer:null, panel:null, logs:[], action:'未启动', refreshed:0, lastRound:0, rejected:new Set(), semiLastChargeAt:0, semiBuyCooldownUntil:0};
  const defaults = () => ({stopRound:149, order:DEFAULT_ORDER.slice(), disabled:[], speed:3, autoFire:true, refreshPerRound:5,openingTargets:[],openingDiamondLimit:0,openingHeroes:'1101,1003'});
  let cfg = defaults();
  try { Object.assign(cfg, JSON.parse(w.localStorage.getItem(KEY) || '{}')); } catch (_) {}
  function normalize(raw, ids) {
    const c=Object.assign(defaults(),raw),valid=new Set(ids.map(Number));
    c.order=[...new Set((Array.isArray(c.order)?c.order:DEFAULT_ORDER).map(Number).filter(id=>valid.has(id)))];
    ids.forEach(id=>{if(!c.order.includes(id))c.order.push(id);});
    c.disabled=[...new Set((Array.isArray(c.disabled)?c.disabled:[]).map(Number).filter(id=>valid.has(id)))];
    c.openingTargets=[...new Set((Array.isArray(c.openingTargets)?c.openingTargets:[]).map(Number).filter(id=>valid.has(id)))];
    const openingLimit=Number(c.openingDiamondLimit);c.openingDiamondLimit=Number.isFinite(openingLimit)?Math.max(0,Math.floor(openingLimit)):0;
    const validOH=['1101,1003','1003','1101','1001','1002','1005','1004','1006','0'];
    c.openingHeroes=validOH.includes(String(c.openingHeroes))?String(c.openingHeroes):'1101,1003';
    c.stopRound=Math.max(1,Math.min(9999,Math.floor(Number(c.stopRound)||149)));
    c.refreshPerRound=Math.max(0,Math.min(30,Math.floor(Number(c.refreshPerRound)||0)));
    c.speed=[1,2,3].includes(Number(c.speed))?Number(c.speed):3;
    c.autoFire=!!c.autoFire;return c;
  }
  function game() {const g=w.GameGlobalYDXZ;if(!g||!g.BulwarkModel)throw Error('请先进入降魔玩法');return g;}
  function text(g,key){return String((g.Config.KnightsLangConfig||{})[key]||key||'');}
  function catalog(g){return Object.values(g.Config.BulwarkAbilityConfig||{}).map(a=>({id:Number(a.id),name:text(g,a.name),desc:text(g,a.desc),limit:Number(a.limit),heroId:Number(a.param&&a.param.id)||0}));}
  function cleanCfg(g){cfg=normalize(cfg,catalog(g).map(a=>a.id));return cfg;}
  function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function log(t){state.action=t;state.logs.push('['+new Date().toLocaleTimeString()+'] '+t);if(state.logs.length>100)state.logs.shift();renderStatus();}
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function alive(token){return state.running&&token===state.token;}
  function uidPos(row,col){return (row<<16)|col;}
  function decode(pos){return {row:(pos>>16)&65535,col:pos&65535};}
  function footprint(g,hero,row,col){
    const hc=((g.Config.BulwarkHeroConfig||{})[hero.id]||{})[hero.level||1];
    const shape=(g.Config.BulwarkShapeConfig||{})[hero.shapeId||(hc&&hc.shapeId)];
    if(!shape||!Array.isArray(shape.shape))return [];
    return shape.shape.map(p=>({row:row+Number(p[0]),col:col+Number(p[1])}));
  }
  function hasReachedTarget(round,target){return Number(round)>Number(target);}
  function chooseAbility(offered,c,counts,definitions){
    const disabled=new Set(c.disabled),rank=new Map(c.order.map((id,i)=>[id,i]));
    return offered.map(x=>Number(x&&typeof x==='object'?x.id:x)).filter(id=>{
      const a=definitions[id];return a&&!disabled.has(id)&&(Number(a.limit)<0||Number(counts[id]||0)<Number(a.limit));
    }).sort((a,b)=>(rank.has(a)?rank.get(a):1e9)-(rank.has(b)?rank.get(b):1e9)||a-b)[0]||null;
  }
  function openingChoice(offered,targets){
    const ids=offered.map(x=>Number(x&&typeof x==='object'?x.id:x)).filter(id=>id>0);
    return {ids,matched:ids.filter(id=>targets.includes(id)),fallback:ids[0]||null};
  }
  function board(g,m){
    const base=g.Config.BulwarkBaseConfig,unlocked=new Set(m.getunlockGrids().map(Number)),heroes=(m.info.heroInfos||[]),deployed=heroes.filter(h=>Number(h.id)>0&&h.pos>=0),occupied=new Set();
    deployed.forEach(h=>{const p=decode(h.pos);footprint(g,h,p.row,p.col).forEach(p=>occupied.add(uidPos(p.row,p.col)));});
    return {base,unlocked,heroes,deployed,occupied};
  }
  function placements(g,h,b,expand){
    const options=[],base=b.base,centerR=(base.maxRow-1)/2,centerC=(base.maxCol-1)/2;
    for(let row=0;row<base.maxRow;row++)for(let col=0;col<base.maxCol;col++){
      const cells=footprint(g,h,row,col);if(!cells.length||cells.some(p=>p.row<0||p.col<0||p.row>=base.maxRow||p.col>=base.maxCol))continue;
      if(expand){
        if(cells.some(p=>b.unlocked.has(uidPos(p.row,p.col))))continue;
        if(!cells.some(p=>[[1,0],[-1,0],[0,1],[0,-1]].some(([r,c])=>b.unlocked.has(uidPos(p.row+r,p.col+c)))))continue;
      }else if(cells.some(p=>!b.unlocked.has(uidPos(p.row,p.col))||b.occupied.has(uidPos(p.row,p.col))))continue;
      const distance=cells.reduce((n,p)=>n+Math.abs(p.row-centerR)+Math.abs(p.col-centerC),0)/cells.length;
      options.push({row,col,pos:uidPos(row,col),distance});
    }
    return options.sort((a,b)=>a.distance-b.distance||a.row-b.row||a.col-b.col);
  }
  function planReady(g,m,c){
    const b=board(g,m),bench=b.heroes.filter(h=>h.pos<0),wanted=[1001,1002,1005];
    // Prefer combining matching bench duplicates into an already deployed hero.
    for(const h of bench.filter(h=>wanted.includes(Number(h.id)))){
      const target=b.deployed.find(t=>Number(t.id)===Number(h.id)&&Number(t.level)===Number(h.level)&&Number(t.level)<Math.max(...Object.keys(g.Config.BulwarkHeroConfig[t.id]).map(Number)));
      if(target)return {kind:'合成',method:'sendHeroCompRequest',args:[target.uid,h.uid],tag:14705,key:'merge:'+h.uid};
    }
    // Support heroes are limited to one of each; all other combat positions are Hou Yi.
    const available=bench.filter(h=>wanted.includes(Number(h.id))&&(Number(h.id)===1001||!b.deployed.some(d=>Number(d.id)===Number(h.id))));
    available.sort((a,b)=>Number(b.id!==1001)-Number(a.id!==1001)||Number(b.level)-Number(a.level));
    for(const h of available){const p=placements(g,h,b,false)[0];if(p)return {kind:'上阵',method:'sendHeroChangePosRequest',args:[[h.uid],[p.pos]],tag:14704,key:'place:'+h.uid+':'+p.pos,hero:h,target:p};}
    // Only dedicated tiles (id=0) are expansion material; never sacrifice a combat hero.
    for(const h of bench.filter(h=>Number(h.id)===0)){
      for(const p of placements(g,h,b,true)){const key='expand:'+h.uid+':'+p.pos;if(!state.rejected.has(key))return {kind:'扩格',method:'sendHeroUnlockGirdRequest',args:[h.uid,p.row,p.col],tag:14708,key,hero:h,target:p};}
    }
    for(const h of bench.filter(h=>wanted.includes(Number(h.id)))){
      const other=bench.find(t=>t.uid!==h.uid&&Number(t.id)===Number(h.id)&&Number(t.level)===Number(h.level));
      if(other&&Number(h.level)<Math.max(...Object.keys(g.Config.BulwarkHeroConfig[h.id]).map(Number)))
        return {kind:'合成',method:'sendHeroCompRequest',args:[h.uid,other.uid],tag:14705,key:'merge:'+other.uid};
    }
    // When extra supports have already been placed manually, merge equal copies only.
    for(const id of [1002,1005]){const list=b.deployed.filter(h=>Number(h.id)===id);if(list.length>1){
      for(const h of list){const other=list.find(t=>t.uid!==h.uid&&Number(t.level)===Number(h.level));
        if(other&&Number(h.level)<Math.max(...Object.keys(g.Config.BulwarkHeroConfig[id]).map(Number)))return {kind:'合成',method:'sendHeroCompRequest',args:[h.uid,other.uid],tag:14705,key:'merge:'+other.uid};}
    }}
    return null;
  }
  function parseOpeningCoreIds(c){
    return String(c&&c.openingHeroes||'').split(',').map(Number).filter(n=>n>0);
  }
  function getFreeStagingSlots(m,view){
    const used=(m.getStagingHeroInfoList?m.getStagingHeroInfoList():[]).length;
    const list=view&&view.stagingLayer&&view.stagingLayer.stagingItemList;
    const unlocked=Array.isArray(list)&&list.length?list.filter(n=>n&&n.data&&!n.data.isLock).length:0;
    return Math.max(0,unlocked-used);
  }
  function planOpeningReady(g,m,c,view){
    const b=board(g,m),bench=b.heroes.filter(h=>h.pos<0),refreshBench=b.heroes.filter(h=>h.pos===-1);
    const coreIds=parseOpeningCoreIds(c);
    const prio=[...coreIds,1101,1003,1001,1002,1005].filter((v,i,a)=>v>0&&a.indexOf(v)===i);
    const rank=h=>{const i=prio.indexOf(Number(h.id));return i<0?99:i;};
    const combatBench=bench.filter(h=>Number(h.id)>0).sort((a,b)=>rank(a)-rank(b)||Number(b.level)-Number(a.level));
    const freeStaging=getFreeStagingSlots(m,view);
    // 1. 优先把备战区/暂存区同名同级神灵合成到场上（巨灵神/哪吒最优先）
    for(const h of combatBench){
      const maxLv=Math.max(...Object.keys((g.Config.BulwarkHeroConfig||{})[h.id]||{1:1}).map(Number));
      const target=b.deployed.find(t=>Number(t.id)===Number(h.id)&&Number(t.level)===Number(h.level)&&Number(t.level)<maxLv);
      if(target)return {kind:'开局合成',method:'sendHeroCompRequest',args:[target.uid,h.uid],tag:14705,key:'om_merge:'+h.uid};
    }
    // 2. 优先把核心神灵（巨灵神/哪吒）直接上阵；若棋盘满了且暂存区有空位，先把非核心卡挪到暂存区腾位
    if(coreIds.length){
      const coreBench=combatBench.filter(h=>coreIds.includes(Number(h.id)));
      for(const h of coreBench){
        const p=placements(g,h,b,false)[0];
        if(p)return {kind:'核心开局上阵',method:'sendHeroChangePosRequest',args:[[h.uid],[p.pos]],tag:14704,key:'om_core:'+h.uid+':'+p.pos,hero:h,target:p};
      }
      if(coreBench.length&&freeStaging>0){
        const nonCore=b.deployed.filter(h=>!coreIds.includes(Number(h.id))&&!state.rejected.has('stage:'+h.uid)).sort((a,b)=>Number(a.level)-Number(b.level)).find(cand=>{
          const occ=new Set();
          b.deployed.filter(h=>h.uid!==cand.uid).forEach(h=>{const dp=decode(h.pos);footprint(g,h,dp.row,dp.col).forEach(pt=>occ.add(uidPos(pt.row,pt.col)));});
          const sim={base:b.base,unlocked:b.unlocked,occupied:occ};
          return coreBench.some(ch=>placements(g,ch,sim,false).length>0);
        });
        if(nonCore){
          return {kind:'挪入暂存区腾位',method:'sendHeroChangePosRequest',args:[[nonCore.uid],[-2]],tag:14704,key:'stage:'+nonCore.uid,hero:nonCore};
        }
      }
    }
    // 3. 刷新区其余卡有什么上什么，尽量填满棋盘（不把已放暂存区的卡反复拉回）
    for(const h of refreshBench.filter(h=>Number(h.id)>0).sort((a,b)=>rank(a)-rank(b)||Number(b.level)-Number(a.level))){
      const p=placements(g,h,b,false)[0];
      if(p)return {kind:'开局上阵',method:'sendHeroChangePosRequest',args:[[h.uid],[p.pos]],tag:14704,key:'om_place:'+h.uid+':'+p.pos,hero:h,target:p};
    }
    // 4. 若刷新区有扩格地块则顺手扩格（腾出更多格子）
    for(const h of refreshBench.filter(h=>Number(h.id)===0)){
      for(const p of placements(g,h,b,true)){const key='expand:'+h.uid+':'+p.pos;if(!state.rejected.has(key))return {kind:'扩格',method:'sendHeroUnlockGirdRequest',args:[h.uid,p.row,p.col],tag:14708,key,hero:h,target:p};}
    }
    // 5. 备战区有可合成神灵则顺手合成
    for(const h of combatBench){
      const maxLv=Math.max(...Object.keys((g.Config.BulwarkHeroConfig||{})[h.id]||{1:1}).map(Number));
      const other=combatBench.find(t=>t.uid!==h.uid&&Number(t.id)===Number(h.id)&&Number(t.level)===Number(h.level)&&Number(h.level)<maxLv);
      if(other)return {kind:'开局合成',method:'sendHeroCompRequest',args:[h.uid,other.uid],tag:14705,key:'om_bmerge:'+other.uid};
    }
    // 6. 刷新区放不下的卡，如果暂存区还有空位，顺手放进暂存区保留（避免后续刷新刷掉）
    if(freeStaging>0){
      const stagePick=refreshBench.filter(h=>Number(h.id)>0&&!state.rejected.has('stage:'+h.uid)).sort((a,b)=>rank(a)-rank(b)||Number(b.level)-Number(a.level))[0];
      if(stagePick)return {kind:'放入暂存区',method:'sendHeroChangePosRequest',args:[[stagePick.uid],[-2]],tag:14704,key:'stage:'+stagePick.uid,hero:stagePick};
    }
    return null;
  }
  function fightStartPlan(m,kind){
    if(typeof m.sendFightStartRequest==='function')return {kind,method:'sendFightStartRequest',args:[],tag:14701};
    if(typeof m.startRound==='function')return {kind,method:'startRound',args:[false],tag:14701};
    throw Error(kind+'缺少开战接口（sendFightStartRequest / startRound）');
  }
  function findView(name){
    const root=w.egret&&w.egret.MainContext&&w.egret.MainContext.instance.stage;if(!root)return null;
    const stack=[root];while(stack.length){const n=stack.pop();let cls='';try{cls=w.egret.getQualifiedClassName(n);}catch(_){}
      if(!n._close&&(cls===name||String(n.skinName||'')===name+'Skin'))return n;
      const children=n.$children||n.children;if(children)for(const c of children)stack.push(c);
    }return null;
  }
  function heroRecordsSignature(list){
    return (list||[]).map(h=>[Number(h.uid),Number(h.id),Number(h.level),Number(h.pos),Number(h.shapeId||0)].join(':')).sort().join('|');
  }
  function synchronizeReadyView(m,view){
    const layer=view.compBagLayer,operate=view.readyOperate;
    if(!layer||!operate)throw Error('备战棋盘尚未初始化');
    const deployed=m.getBagHeroInfoList(),nodes=layer.heroItemList||[];
    if(heroRecordsSignature(deployed)!==heroRecordsSignature(nodes.map(n=>n.data))){
      if(typeof layer.removeRefreshItem!=='function'||typeof layer.initRefreshList!=='function')throw Error('当前版本缺少棋盘同步接口，停止开战');
      if(typeof operate.updateUnlockTileData==='function')operate.updateUnlockTileData();
      nodes.slice().forEach(n=>layer.removeRefreshItem(n.data.uid));
      layer.initRefreshList();
      if(typeof layer.updateTileWithData==='function')layer.updateTileWithData();
      if(typeof layer.updateTileList==='function')layer.updateTileList(false);
      if(typeof layer.resetTipShow==='function')layer.resetTipShow();
    }
    const fall=view.fallLayer,refresh=m.getRefreshHeroInfoList();
    if(fall&&heroRecordsSignature(refresh)!==heroRecordsSignature((fall.refreshList||[]).map(n=>n.data))){
      fall.updateRefreshList();if(typeof fall.updateRefreshItemPos==='function')fall.updateRefreshItemPos();
    }
    const staging=view.stagingLayer,staged=m.getStagingHeroInfoList();
    if(staging){
      const current=(staging.stagingItemList||[]).map(n=>n.data&&n.data.heroInfo).filter(Boolean);
      if(heroRecordsSignature(staged)!==heroRecordsSignature(current)){
        (staging.stagingItemList||[]).forEach((n,i)=>n.updateData({heroInfo:staged[i]?staging.deepCopyHeroInfo(staged[i]):null,isLock:n.data.isLock}));
      }
    }
  }
  function verifyReadyView(m,view){
    const expected=m.getBagHeroInfoList(),actual=view.compBagLayer&&view.compBagLayer.heroItemList||[];
    if(!expected.length||expected.some(h=>Number(h.id)<=0))throw Error('没有已确认的出战神灵，停止开战');
    if(heroRecordsSignature(expected)!==heroRecordsSignature(actual.map(n=>n.data)))
      throw Error('上阵数据与画面不一致（数据'+expected.length+' / 画面'+actual.length+'），停止开战');
    if(actual.some(n=>!n.hero||!n.hero.heroSpine||!n.hero.modelGr))throw Error('上阵神灵画面尚未就绪，停止开战');
    return actual.length;
  }
  async function native(m,plan){
    return new Promise((resolve,reject)=>{
      const original=m.Rpc;let captured=false,settled=false,applied=false;
      const signature=()=>JSON.stringify(m.info&&[m.info.heroInfos,m.info.posList,m.info.fightStartTime,m.info.round,m.info.isDie,m.info.exp]);
      const before=signature();
      const timer=setTimeout(()=>finish(Error(plan.kind+'等待服务器确认超时，已停止，避免重复消耗')),30000);
      function finish(err,r){if(settled)return;settled=true;clearTimeout(timer);if(err&&captured&&!err.rejectedReply)state.unconfirmed=true;err?reject(err):resolve(r);}
      m.Rpc=function(tag,payload,ok,fail){if(Number(tag)!==plan.tag)return original.apply(this,arguments);captured=true;
        return original.call(this,tag,payload,r=>{
          if(settled)return;
          if(!r||r.result!=null&&Number(r.result)!==0){if(!applied){applied=true;if(ok)try{ok(r);}catch(_){}}finish(Object.assign(Error(plan.kind+'未成功：'+(r&&(r.error||r.message||r.desc||r.result)||'无回包')),{rejectedReply:r}));return;}
          try{if(!applied){applied=true;if(ok)ok(r);}
            Promise.resolve().then(()=>Promise.resolve()).then(()=>{
              if(settled)return;
              if(signature()===before){finish(Error(plan.kind+"回包未更新状态，已停止以避免重复操作"));return;}
              finish(null,r);
            });}catch(e){finish(e);}
        },e=>{if(fail)try{fail(e);}catch(_){}finish(Error(plan.kind+'网络异常：'+String(e)));});
      };
      try{if(typeof m[plan.method]!=='function'){finish(Error(plan.kind+'接口不存在：'+plan.method));return;}m[plan.method].apply(m,plan.args);if(!captured)finish(Error(plan.kind+'未发起请求'));}catch(e){finish(e);}finally{m.Rpc=original;}
    });
  }
  function openingStartCheck(m,view){
    if(!m||!m.info)throw Error('请先打开降魔主页或第1关');
    const round=Number(m.info&&m.info.round)||0;
    if(round>1)throw Error('开局刷技能只接管第1关或尚未开局的挑战，请先手动结束当前挑战');
    if(round===1&&!m.info.isDie){
      const chosen=view&&view.game&&view.game.chooseAbilitiyMap;
      if(chosen&&chosen[1]!=null||Object.keys(m.info.abilityMap||{}).length)throw Error('本局已选择过技能，停止接管，避免结束已有阵容');
    }
  }
  function battleViewsReady(view){return view&&!view._close&&!(view.clickMaskGr&&view.clickMaskGr.visible)&&!view._bulwarkUnlockPending;}
  async function startOpeningBattle(m,view,empty,token){
    synchronizeReadyView(m,view);
    if(empty){if(m.getBagHeroInfoList().length||view.compBagLayer.heroItemList.length)throw Error('撤阵数据与画面尚未清空');}
    else for(let i=0;i<15;i++){try{verifyReadyView(m,view);break;}catch(e){if(i===14)throw e;await sleep(100);if(!alive(token))return;}}
    if(!alive(token))return;
    view.clickMaskGr.visible=true;
    try{
      await native(m,fightStartPlan(m,empty?'空阵容开战':'开局开战'));
      if(view._close)throw Error('战斗页面已关闭');
      view.compBagLayer.touchChildren=false;view.compBagLayer.touchEnabled=false;
      await view.startFight();
      if(!view.game)throw Error('战斗尚未生成');
      if(!empty&&view.game.result===0&&(!view.game.entityMgr||!view.game.entityMgr.getAliveHeroList().length))throw Error('未生成出战神灵，停止核对');
    }finally{if(!view._close)view.clickMaskGr.visible=false;}
  }
  function openOpeningBattle(){
    const main=findView('BulwarkMainPanel');
    if(main&&typeof main.enterBulwarkBattle==='function'){main.enterBulwarkBattle(false);return;}
    const manager=w.ViewManager,panel=w.BulwarkBattlePanel;
    if(!manager||typeof manager.ins!=='function'||!panel)throw Error('未找到降魔战斗入口，请打开降魔主页');
    manager.ins().open(panel,false);
  }
  async function tickOpening(g,m,view,token){
    const o=state.opening,round=Number(m.info&&m.info.round)||0;
    if(!cfg.openingTargets.length)throw Error('请至少勾选一个开局目标技能');
    if(m.info&&m.info.isDie){
      if(m.isInFighting()||view&&view.clickMaskGr&&view.clickMaskGr.visible){state.action='等待失败结算确认';return;}
      log('第'+o.attempt+'局已失败，结算后重开（不复活）');
      await native(m,{kind:'失败结算',method:'sendSettleRequest',args:[],tag:14703});
      if(Number(m.info.round)!==0)throw Error('失败结算未清空本局，停止核对');
      if(view&&!view._close){if(view.game&&typeof view.endGame==='function')view.endGame();view.CloseSelf();}
      const revive=findView('BulwarkRevivePanel');if(revive)revive.CloseSelf();
      return;
    }
    if(!round){
      const main=findView('BulwarkMainPanel');
      if(main&&main._activityData&&main._activityData.isReachGameplayEndTime())throw Error('降魔活动已结束');
      if(typeof m.canFreePlay!=='function')throw Error('无法确认免费开局次数');
      const cost=m.canFreePlay()?{id:0,count:0}:g.Config.BulwarkBaseConfig.gameCost;
      if(!cost||!Number.isFinite(Number(cost.count))||Number(cost.count)<0)throw Error('开局费用配置无效');
      const diamonds=Number(cost.count)>0?Number(cost.count):0;
      if(diamonds&&Number(cost.id)!==10300000)throw Error('开局消耗不是钻石，停止核对');
      if(o.spent+diamonds>cfg.openingDiamondLimit)throw Error('免费次数已用完，本次开局钻石上限不足（需'+diamonds+'，已用'+o.spent+' / '+cfg.openingDiamondLimit+'）');
      if(diamonds&&Number(g.OpenBoxModel.getItemCountById(cost.id))<diamonds)throw Error('开局钻石不足');
      if(!alive(token))return;
      o.spent+=diamonds;
      try{await native(m,{kind:'重新开局',method:'sendStartRequest',args:[],tag:14700});}
      catch(e){if(e.rejectedReply)o.spent-=diamonds;throw e;}
      if(Number(m.info.round)!==1||m.info.isDie)throw Error('重开后状态异常，停止核对');
      o.attempt++;o.missed=false;o.weakFallback=false;state.refreshed=0;state.rejected.clear();
      log('第'+o.attempt+'局开始；本次开局耗钻 '+o.spent+'/'+cfg.openingDiamondLimit);
      if(alive(token)){o.awaitViewUntil=Date.now()+15000;openOpeningBattle();}
      return;
    }
    if(!view){if(o.awaitViewUntil&&Date.now()<o.awaitViewUntil){state.action='等待降魔战斗页面打开';return;}throw Error('请打开当前降魔战斗页面');}
    o.awaitViewUntil=0;
    const selection=findView('BulwarkAbilitySelectPanel');
    if(selection&&selection._game&&selection.abilityList){
      const provider=selection.abilityList.dataProvider,items=provider&&(provider.source||Array.from({length:provider.length||0},(_,i)=>provider.getItemAt(i)));
      if(!items||!items.length){state.action='等待开局候选技能';return;}
      const result=openingChoice(items,cfg.openingTargets),level=Number(selection._level),current=selection._game;
      if(round===1&&level===1&&!o.missed){
        if(current.chooseAbilitiyMap[1]!=null)throw Error('开局技能已经被选择，停止接管');
        log('第'+o.attempt+'局1级候选：'+result.ids.map(id=>text(g,g.Config.BulwarkAbilityConfig[id].name)).join(' / '));
        if(result.matched.length){
          if(typeof current.pause==='function')current.pause();
          stop('命中开局目标：'+result.matched.map(id=>text(g,g.Config.BulwarkAbilityConfig[id].name)).join('、')+'；保留候选弹窗，请手动选择');
          return;
        }
        o.missed=true;log('未命中，任选一个技能打完第1关；赢则下一关撤阵结束本局');
      }else if(!o.missed)throw Error('已经错过1级技能选择，停止接管');
      if(!result.fallback)throw Error('候选技能为空');
      if(current.chooseAbilitiyMap[level]==null){current.chooseAbility(level,result.fallback);selection.CloseSelf();}
      return;
    }
    if(m.isInFighting()){
      if(view.game&&view.game.result===0){view._battleSpeed=cfg.speed;view.game.setSpeed(cfg.speed);if(view.game.fire)view.game.fire.hold(round===1&&cfg.autoFire);}
      state.action='刷开局第'+o.attempt+'局 · 第'+round+'关 · '+(o.missed?'未命中，等待本局自然结束':'等待1级技能候选');return;
    }
    if(!battleViewsReady(view))return;
    synchronizeReadyView(m,view);
    if(round>=2){
      if(!o.missed)throw Error('第1关结束但未确认开局技能，停止以免误结束本局');
      const b2=board(g,m),heroes=m.getBagHeroInfoList();
      const cellCnt=h=>{const f=footprint(g,h,0,0);return f.length||99;};
      const allCombat=b2.heroes.filter(h=>Number(h.id)>0).sort((a,b)=>cellCnt(a)-cellCnt(b)||Number(a.level)-Number(b.level)||Number(a.id)-Number(b.id));
      const keep=allCombat[0]||null;
      const toRemove=heroes.find(h=>!keep||h.uid!==keep.uid);
      if(toRemove){
        log('第'+round+'关撤下多余神灵 #'+toRemove.uid+'（仅留占格最小单神灵速败重开）');
        await native(m,{kind:'撤下神灵',method:'sendHeroChangePosRequest',args:[[toRemove.uid],[-1]],tag:14704});
        synchronizeReadyView(m,view);return;
      }
      if(!heroes.length){
        const pick=allCombat.map(h=>({h,p:placements(g,h,b2,false)[0],cells:cellCnt(h)})).find(x=>x.p);
        if(!pick)throw Error('无法放置占格最小神灵');
        log('第'+round+'关上阵占格最小神灵（占'+pick.cells+'格 Lv.'+pick.h.level+'），关闭技能等待失败重开');
        await native(m,{kind:'占格最小单神灵上阵',method:'sendHeroChangePosRequest',args:[[pick.h.uid],[pick.p.pos]],tag:14704});
        synchronizeReadyView(m,view);return;
      }
      await startOpeningBattle(m,view,false,token);
      log('第'+round+'关已单神灵开战（关闭技能），等待失败结算后自动重开');return;
    }
    const b=board(g,m),plan=planOpeningReady(g,m,cfg,view);
    if(plan){
      try{await native(m,plan);synchronizeReadyView(m,view);}catch(e){if((plan.kind==='扩格'||plan.kind==='放入暂存区'||plan.kind==='挪入暂存区腾位')&&e.rejectedReply)state.rejected.add(plan.key);else throw e;}return;
    }
    const coreIds=parseOpeningCoreIds(cfg);
    const hasCore=!coreIds.length||b.deployed.some(h=>coreIds.includes(Number(h.id)));
    const boardHasRoom=b.occupied.size<b.unlocked.size;
    const tooWeak=b.deployed.length<2&&b.deployed.every(h=>Number(h.level)<=1);
    if(!b.deployed.length||!hasCore||boardHasRoom||tooWeak){
      const coins=Number(g.OpenBoxModel.getItemCountById(b.base.coinItem));
      if(state.refreshed<cfg.refreshPerRound&&coins>=Number(b.base.refreshCoin)){
        state.refreshed++;
        log('第1关刷新补强阵容（第'+state.refreshed+'次，剩余铜钱'+coins+'）');
        await native(m,{kind:'开局刷新',method:'sendBattleRefreshRequest',args:[],tag:14707});
        synchronizeReadyView(m,view);return;
      }
      if(!b.deployed.length)throw Error('没有可上阵神灵，无法进入第1关');
    }
    await startOpeningBattle(m,view,false,token);log('第'+o.attempt+'局第1关开战，等待1级技能');
  }
  async function buyFirePack(g,wantQty){
    const m=g&&g.BulwarkModel,act=m&&typeof m.getActivityData==='function'&&m.getActivityData();
    const giftCfg=act&&typeof act.getGiftCfg==='function'&&act.getGiftCfg();
    const pkgCfg=g&&g.Config&&g.Config.KnightsPackageConfig||{};
    const goodsCfg=g&&g.Config&&g.Config.KnightsShopGoodsConfig||{};
    if(!giftCfg)return {ok:false,msg:'未读取到降魔礼包配置'};
    const cands=[];
    for(const k in giftCfg){
      const row=giftCfg[k];if(!row)continue;
      const shopId=Number(row.shopId)||0,pkg=pkgCfg[shopId];
      if(!pkg||!Array.isArray(pkg.item))continue;
      const idx=pkg.item.indexOf(15460006);if(idx<0)continue;
      const goods=goodsCfg[pkg.ShopGoodsId];if(!goods)continue;
      const limit=Number(row.limit)||0;
      const bought=typeof act.getGiftBuyCount==='function'?Number(act.getGiftBuyCount(shopId))||0:0;
      const rem=limit>0?Math.max(0,limit-bought):9999;
      if(limit>0&&rem<=0)continue;
      const rewardNum=Array.isArray(pkg.count)?Number(pkg.count[idx])||1:1;
      cands.push({shopId,goodsId:Number(goods.id)||0,payId:Number(goods.payId)||0,rem,rewardNum});
    }
    if(!cands.length)return {ok:false,msg:'降魔补气礼包已售罄或未找到含15460006礼包'};
    cands.sort((a,b)=>(b.rewardNum-a.rewardNum)||(b.payId-a.payId));
    const pick=cands[0],qty=Math.max(1,Math.min(Number(wantQty)||99,pick.rem));
    const before=Number(g.OpenBoxModel&&g.OpenBoxModel.getItemCountById(15460006))||0;
    if(pick.payId>0&&g.RechargeModel&&typeof g.RechargeModel.sendRecharge==='function')g.RechargeModel.sendRecharge(pick.payId,qty);
    else if(g.OpenBoxModel&&typeof g.OpenBoxModel.sendBuyGoods==='function')g.OpenBoxModel.sendBuyGoods(pick.goodsId,qty);
    else return {ok:false,msg:'未找到可用的礼包购买接口'};
    let after=before;
    for(let i=0;i<25;i++){await sleep(150);after=Number(g.OpenBoxModel&&g.OpenBoxModel.getItemCountById(15460006))||0;if(after>before)break;}
    if(after>before)return {ok:true,qty,gained:after-before,now:after};
    return {ok:false,msg:'购买礼包×'+qty+'后库存未增加（可能代金券/货币不足）'};
  }
  async function tickSemi(g,m,view,token){
    // 1. 优先按配置的技能优先级自动选技能（不影响手动布阵）
    const selection=findView('BulwarkAbilitySelectPanel');
    if(selection&&selection._game&&selection.abilityList){
      const provider=selection.abilityList.dataProvider,items=provider&&(provider.source||Array.from({length:provider.length||0},(_,i)=>provider.getItemAt(i)));
      if(items&&items.length){
        const picked=chooseAbility(items,cfg,selection._game.getCurAbilityMap(),g.Config.BulwarkAbilityConfig);
        if(!picked){stop('半自动暂停：本次候选技能全部被禁用，请调整配置后继续');return;}
        const level=selection._level,currentGame=selection._game;
        if(currentGame.chooseAbilitiyMap[level]==null){
          log('半自动选技：'+items.map(x=>text(g,g.Config.BulwarkAbilityConfig[x.id].name)).join(' / ')+' → '+text(g,g.Config.BulwarkAbilityConfig[picked].name));
          currentGame.chooseAbility(level,picked);selection.CloseSelf();
        }
      }
      return;
    }
    const round=Number(m.info&&m.info.round)||0;
    // 2. 战斗中全程锁定 3 倍速 + 自动用气 + 不足 100% 自动补气 + 没道具自动买礼包 ×99
    if(view&&view.game&&view.game.result===0){
      try{
        if(view._battleSpeed!==3){view._battleSpeed=3;if(view.bulwarkSpeedBtn)view.bulwarkSpeedBtn.source='ui_battle_bm_beisu03';}
        view.game.setSpeed(3);
      }catch(_){}
      const fire=view.game.fire;
      if(fire&&!view.game._isPause){
        const now=Date.now(),cap=Number(fire.capacity)||0,ene=Number(fire.energy)||0;
        let itemCnt=Number(g.OpenBoxModel&&g.OpenBoxModel.getItemCountById(15460006))||0;
        if(cap>0&&ene<cap&&!fire.waiting&&now-state.semiLastChargeAt>=600){
          if(itemCnt<=0&&now>=state.semiBuyCooldownUntil){
            log('半自动：补气道具不足，自动购买礼包 ×99…');
            const res=await buyFirePack(g,99);
            if(res.ok){itemCnt=res.now;log('半自动：已买补气礼包 ×'+res.qty+'（+'+res.gained+'，库存 '+res.now+'）');}
            else{state.semiBuyCooldownUntil=Date.now()+10000;log('半自动：买补气礼包未成功（'+res.msg+'），10秒后重试');}
          }
          if(itemCnt>0&&alive(token)&&view.game&&view.game.result===0&&!fire.waiting){
            state.semiLastChargeAt=Date.now();
            try{await fire.charge();itemCnt=Number(g.OpenBoxModel&&g.OpenBoxModel.getItemCountById(15460006))||0;}catch(_){}
          }
        }
        const cost=fire.levelConfig?Number(fire.levelConfig.frameCost)||1:1;
        if(view.game&&view.game.result===0&&!view.game._isPause&&fire.energy>=cost&&!fire.active){
          try{fire.hold(true);if(typeof view.updateFireUI==='function')view.updateFireUI();}catch(_){}
        }
        state.action='半自动第'+round+'关 · 3倍速 · Lv.'+(fire.level||1)+' · 能量 '+Math.floor(fire.energy||0)+'/'+cap+' · 补气道具 '+itemCnt;
        renderStatus();
        return;
      }
    }
    state.action='半自动待命'+(round?'（第'+round+'关）':'')+'：请手动布阵/开战 · 战斗中自动选技+3倍速+全程用气';
    renderStatus();
  }
  function stop(reason){
    state.running=false;state.token++;clearTimeout(state.timer);state.timer=null;
    const view=findView('BulwarkBattlePanel');if(view&&view.game&&view.game.fire)view.game.fire.hold(false);
    log(reason||'已停止；当前已开始的战斗由游戏继续结算');
  }
  function renderStatus(){
    const host=w.__YD_BULWARK_CONSOLE_HOST__;if(host&&typeof host.onStatus==='function')host.onStatus({running:state.running,action:state.action});
    if(!state.panel)return;const status=state.panel.querySelector('[data-status]'),logs=state.panel.querySelector('[data-logs]');
    if(status)status.textContent=(state.running?'运行中 · ':'已停止 · ')+state.action;
    if(logs){const follow=logs.scrollHeight-logs.scrollTop-logs.clientHeight<25;logs.textContent=state.logs.slice(-35).join('\n');if(follow)logs.scrollTop=logs.scrollHeight;}
    for(const selector of ['[data-start]','[data-semi-start]','[data-opening-start]']){const btn=state.panel.querySelector(selector);if(btn)btn.disabled=state.running||state.busy;}
  }
  async function tick(token){
    if(!alive(token))return;
    state.busy=true;
    try{
      const host=w.__YD_BULWARK_CONSOLE_HOST__;if(host&&typeof host.canRun==='function'&&!host.canRun())throw Error('降魔功能已停止或当前区服不可用');
      const g=game(),m=g.BulwarkModel,view=findView('BulwarkBattlePanel');cleanCfg(g);
      if(state.owner&&(g!==state.owner||String(g.actorModel&&g.actorModel.actorID||'')!==state.actor))throw Error('角色已切换，停止降魔脚本');
      if(state.mode==='opening'){
        await tickOpening(g,m,view,token);
      }else if(state.mode==='semi'){
        await tickSemi(g,m,view,token);
      }else{
      if(!view||!m.info)throw Error('请打开降魔备战/战斗页面，再启动脚本');
      const round=Number(m.info.round)||0;
      if(hasReachedTarget(round,cfg.stopRound)){stop('已通关第'+cfg.stopRound+'关，不再进入下一关');return;}
      if(!round)throw Error('当前没有进行中的降魔挑战，请先手动进入一局');
      if(m.info.isDie){stop('本局已失败，停止；不自动复活、不重新开局');return;}
      if(round!==state.lastRound){state.lastRound=round;state.refreshed=0;state.rejected.clear();log('当前第 '+round+' 关，目标通关 '+cfg.stopRound+' 关');}
      const selection=findView('BulwarkAbilitySelectPanel');
      if(selection&&selection._game&&selection.abilityList){
        const provider=selection.abilityList.dataProvider,items=provider&&(provider.source||Array.from({length:provider.length||0},(_,i)=>provider.getItemAt(i)));
        if(items&&items.length){
          const picked=chooseAbility(items,cfg,selection._game.getCurAbilityMap(),g.Config.BulwarkAbilityConfig);
          if(!picked){stop('本次候选技能全部被禁用，请在配置中调整后继续');return;}
          const level=selection._level,currentGame=selection._game;
          if(currentGame.chooseAbilitiyMap[level]==null){
            log('候选：'+items.map(x=>text(g,g.Config.BulwarkAbilityConfig[x.id].name)).join(' / ')+' → 选择 '+text(g,g.Config.BulwarkAbilityConfig[picked].name));
            currentGame.chooseAbility(level,picked);selection.CloseSelf();
          }
        }
      }else if(m.isInFighting()){
        if(view.game&&view.game.result===0){view._battleSpeed=cfg.speed;view.game.setSpeed(cfg.speed);if(view.game.fire)view.game.fire.hold(cfg.autoFire);}
        state.action='第'+round+'关战斗中 · '+cfg.speed+'倍速 · 等待技能或结算';renderStatus();
      }else if(!(view.clickMaskGr&&view.clickMaskGr.visible)&&!view._bulwarkUnlockPending){
        synchronizeReadyView(m,view);
        const plan=planReady(g,m,cfg);
        if(plan){
          log('第'+round+'关 · '+plan.kind+(plan.hero?' '+(Number(plan.hero.id)===0?'地块':text(g,g.Config.BulwarkHeroConfig[plan.hero.id][1].name)):'')+(plan.target?' → '+String.fromCharCode(65+plan.target.col)+(plan.target.row+1):''));
          try{await native(m,plan);synchronizeReadyView(m,view);}catch(e){if(plan.kind==='扩格'&&e.rejectedReply){state.rejected.add(plan.key);log('该扩格位置未通过，改试其他四周位置');}else throw e;}
        }else{
          const base=g.Config.BulwarkBaseConfig,coins=Number(g.OpenBoxModel.getItemCountById(base.coinItem)),boardState=board(g,m);
          const needsGrowth=boardState.unlocked.size<Number(base.maxRow)*Number(base.maxCol)||boardState.occupied.size<boardState.unlocked.size||[1002,1005].some(id=>!boardState.deployed.some(h=>Number(h.id)===id))||boardState.deployed.some(h=>Number(h.level)<Math.max(...Object.keys(g.Config.BulwarkHeroConfig[h.id]||{}).map(Number)));
          if(needsGrowth&&state.refreshed<cfg.refreshPerRound&&coins>=Number(base.refreshCoin)){
            log('刷新神灵 '+(++state.refreshed)+'/'+cfg.refreshPerRound+'（本轮铜钱 '+coins+'）');
            await native(m,{kind:'刷新',method:'sendBattleRefreshRequest',args:[],tag:14707});
            synchronizeReadyView(m,view);
          }else{
            const wrong=boardState.deployed.filter(h=>![1001,1002,1005].includes(Number(h.id)));
            if(wrong.length)throw Error('场上有阵容外神灵，请先移回备选区；脚本不会擅自丢弃已有神灵');
            if(!boardState.deployed.some(h=>Number(h.id)===1001))throw Error('当前没有上阵后羿，且本轮刷新已结束；请调整刷新次数或手动补入后羿');
            if([1002,1005].some(id=>boardState.deployed.filter(h=>Number(h.id)===id).length>1))throw Error('同种辅助上阵超过1个且当前无法合成，请手动移走多余辅助');
            const supports=[1002,1005].filter(id=>!boardState.deployed.some(h=>Number(h.id)===id));
            synchronizeReadyView(m,view);
            for(let wait=0;wait<15;wait++){
              try{verifyReadyView(m,view);break;}catch(e){if(wait===14)throw e;await sleep(100);}
              if(!alive(token))return;
            }
            if(!alive(token))return;
            const confirmedCount=verifyReadyView(m,view);
            log('开战核对：数据与画面均为 '+confirmedCount+' 位神灵，上阵位置一致');
            log('第'+round+'关开战：后羿'+boardState.deployed.filter(h=>Number(h.id)===1001).length+'，孙悟空'+boardState.deployed.filter(h=>Number(h.id)===1002).length+'，雷震子'+boardState.deployed.filter(h=>Number(h.id)===1005).length+(supports.length?'（缺少辅助，后续关卡继续补齐）':''));
            view.clickMaskGr.visible=true;
            try{
              await native(m,fightStartPlan(m,'开战'));
              if(view._close)throw Error('开战页面已关闭，请重新进入本局');
              view.compBagLayer.touchChildren=false;view.compBagLayer.touchEnabled=false;
              await view.startFight();
              const entities=view.game&&view.game.entityMgr&&view.game.entityMgr.getAliveHeroList();
              if(!entities||entities.length===0)throw Error('战斗未生成出战神灵，已停止；请重新进入挑战核对');
              log('战斗已启动：实际出战 '+entities.length+' 位神灵');
            }finally{if(!view._close)view.clickMaskGr.visible=false;}

          }
        }
      }
      }
    }catch(e){stop(e.message||String(e));return;}finally{state.busy=false;renderStatus();}
    if(alive(token))state.timer=setTimeout(()=>tick(token),state.mode==='semi'?180:450);
  }
  function save(){cleanCfg(game());w.localStorage.setItem(KEY,JSON.stringify(cfg));log('策略已保存；运行中会在下一次操作时读取新配置');}
  function openPanel(){
    let g;try{g=game();cleanCfg(g);}catch(e){w.alert(e.message);return;}
    if(state.panel){state.panel.style.display='block';return;}
    const panel=w.document.createElement('section');state.panel=panel;panel.id='yd_bulwark_automation';
    panel.style.cssText='position:fixed;right:18px;top:35px;width:min(690px,94vw);max-height:90vh;overflow:auto;z-index:2147483000;background:#111e24;color:#d9e8eb;border:1px solid #8da79a;border-radius:16px;padding:18px;box-shadow:0 15px 60px #0008;font:14px/1.55 system-ui;box-sizing:border-box';
    panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:22px;color:#ffe0a1">降魔 · 阵容与技能策略</b><button data-hide>收起</button></div><p data-status style="padding:10px;background:#233637;border-radius:8px"></p>'+ 
      '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><label>通关后停止 <input data-stop type="number" min="1" max="9999" style="width:65px"></label><label>每关最多刷新 <input data-refresh type="number" min="0" max="30" style="width:50px"></label><label>倍速 <select data-speed><option>1</option><option>2</option><option>3</option></select></label><label><input data-fire type="checkbox">自动释放万法无疆</label></div>'+ 
      '<p style="color:#a5c4c4">半自动：你手动布阵/开战，脚本按下方优先级自动选技能 + 全程3倍速 + 全程自动用气/补气(没了买99礼包)。普通自动玩：其余全部后羿 + 1孙悟空 + 1雷震子。</p>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button data-semi-start style="background:#3e5c2c;border-color:#9bd67a;color:#f5ffdf">开始半自动（选技+3倍速+用气）</button><button data-start>开始自动玩</button><button data-stop-run>停止</button><button data-save>保存配置</button><button data-reset-order>恢复默认排序</button><button data-export>导出</button><button data-import>导入</button><input data-file type="file" accept="application/json" style="display:none"></div>'+ 
      '<section style="margin-top:15px;padding:12px;border:1px solid #7d8861;border-radius:10px;background:#20302b"><b style="color:#ffe0a1">开局刷技能 · 命中任意一个即停</b><div style="font-size:12px;color:#b9c7b1;margin:6px 0">只检查第1关的1级候选，不自动选择命中的技能。未命中则任选一个打完第1关；赢了在下一关撤阵，失败后结算重开。免费次数用完后，每局按游戏费用扣钻；上限0只用免费次数。不复活、不买礼包。</div><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><label>本次开局钻石上限 <input data-opening-budget type="number" min="0" step="150" style="width:100px"></label><label>开局优先神灵 <select data-opening-hero><option value="1101,1003">巨灵神 / 哪吒（默认）</option><option value="1003">仅哪吒</option><option value="1101">仅巨灵神</option><option value="1001">后羿</option><option value="1002">孙悟空</option><option value="1005">雷震子</option><option value="1004">杨戬</option><option value="1006">盘古</option><option value="0">任意神灵（不刷新）</option></select></label></div><div data-opening-summary style="margin:7px 0;color:#f6dc9e"></div><div data-opening-skills style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:180px;overflow:auto"></div><p style="margin-bottom:0"><button data-opening-start>开始刷开局</button><button data-opening-stop>停止刷开局</button></p></section>'+
      '<div style="margin-top:15px;display:flex;justify-content:space-between"><b>全部技能优先级 · 数字越小越优先</b><select data-filter><option value="all">全部技能</option><option value="1001">后羿</option><option value="1002">孙悟空</option><option value="1005">雷震子</option><option value="0">通用</option><option value="other">其他神灵</option></select></div>'+ 
      '<div style="color:#9cb3bc;font-size:12px">只有当次真实候选中的技能会被选择；禁用的不会选，全部禁用时暂停。两个同名的神谕启运按效果分别配置。</div><div data-skills style="margin-top:8px;max-height:360px;overflow:auto"></div><pre data-logs style="white-space:pre-wrap;max-height:140px;overflow:auto;background:#0a1419;padding:10px;border-radius:8px;font:12px/1.6 monospace"></pre>';
    const style=w.document.createElement('style');style.textContent='#yd_bulwark_automation input:not([type=checkbox]),#yd_bulwark_automation select{background:#0e1b21;color:#dfedeb;border:1px solid #426261;border-radius:6px;padding:5px;box-sizing:border-box}#yd_bulwark_automation input[type=checkbox]{accent-color:#80c8ac}#yd_bulwark_automation button{background:#294641;color:#e5f0ec;border:1px solid #668a7b;border-radius:7px;padding:6px 10px;cursor:pointer}#yd_bulwark_automation button:disabled{opacity:.5;cursor:default}';panel.appendChild(style);
    w.document.body.appendChild(panel);
    panel.querySelectorAll('button').forEach(b=>b.style.cssText='background:#294641;color:#e5f0ec;border:1px solid #668a7b;border-radius:7px;padding:7px 12px;cursor:pointer');
    const field=s=>panel.querySelector(s);
    field('[data-stop]').value=cfg.stopRound;field('[data-refresh]').value=cfg.refreshPerRound;field('[data-speed]').value=cfg.speed;field('[data-fire]').checked=cfg.autoFire;field('[data-opening-budget]').value=cfg.openingDiamondLimit;field('[data-opening-hero]').value=String(cfg.openingHeroes);
    function read(){cfg.stopRound=Number(field('[data-stop]').value);cfg.refreshPerRound=Number(field('[data-refresh]').value);cfg.speed=Number(field('[data-speed]').value);cfg.autoFire=field('[data-fire]').checked;cfg.openingDiamondLimit=Number(field('[data-opening-budget]').value);cfg.openingHeroes=String(field('[data-opening-hero]').value||'1101,1003');cleanCfg(g);}
    function openingRows(){
      const list=field('[data-opening-skills]'),scroll=list.scrollTop;
      list.innerHTML=catalog(g).map(a=>'<label title="'+esc(a.desc)+'" style="font-size:12px"><input type="checkbox" data-opening-skill="'+a.id+'" '+(cfg.openingTargets.includes(a.id)?'checked':'')+'> '+esc(a.name)+' <small style="color:#8ca29c">#'+a.id+'</small></label>').join('');list.scrollTop=scroll;
      field('[data-opening-summary]').textContent='已选 '+cfg.openingTargets.length+' 个目标：'+catalog(g).filter(a=>cfg.openingTargets.includes(a.id)).map(a=>a.name).join('、');
    }
    field('[data-opening-skills]').onchange=e=>{const id=Number(e.target.dataset.openingSkill);if(!id)return;cfg.openingTargets=e.target.checked?[...new Set(cfg.openingTargets.concat(id))]:cfg.openingTargets.filter(x=>x!==id);save();openingRows();};
    function rows(){
      const host=field('[data-skills]'),scroll=host.scrollTop,filter=field('[data-filter]').value,map=new Map(catalog(g).map(a=>[a.id,a]));
      host.innerHTML=cfg.order.map((id,i)=>{
        const a=map.get(id);if(!a)return '';if(filter!=='all'&&(filter==='other'?[0,1001,1002,1005].includes(a.heroId):a.heroId!==Number(filter)))return '';
        return '<div data-skill="'+id+'" style="display:grid;grid-template-columns:26px 52px 1fr 58px;gap:8px;padding:10px 4px;border-bottom:1px solid #304249;align-items:center"><input data-enable type="checkbox" '+(!cfg.disabled.includes(id)?'checked':'')+'><input data-rank type="number" min="1" max="'+cfg.order.length+'" value="'+(i+1)+'" style="width:46px"><div><b>'+esc(a.name)+'</b><div style="color:#aac0c8;font-size:12px">'+esc(a.desc)+'</div><small style="color:#7f999f">'+(a.limit<0?'可重复选择':'每局最多'+a.limit+'次')+' · #'+id+'</small></div><div><button data-up style="padding:3px 6px">↑</button><button data-down style="padding:3px 6px">↓</button></div></div>';
      }).join('');host.scrollTop=scroll;
    }
    field('[data-skills]').onchange=e=>{
      const row=e.target.closest('[data-skill]');if(!row)return;const id=Number(row.dataset.skill);
      if(e.target.matches('[data-enable]'))cfg.disabled=e.target.checked?cfg.disabled.filter(x=>x!==id):[...new Set(cfg.disabled.concat(id))];
      else if(e.target.matches('[data-rank]')){const n=Math.max(0,Math.min(cfg.order.length-1,Number(e.target.value)-1));cfg.order.splice(cfg.order.indexOf(id),1);cfg.order.splice(n,0,id);}
      save();rows();
    };
    field('[data-skills]').onclick=e=>{
      if(!e.target.matches('[data-up],[data-down]'))return;const id=Number(e.target.closest('[data-skill]').dataset.skill),i=cfg.order.indexOf(id),j=i+(e.target.matches('[data-up]')?-1:1);
      if(j>=0&&j<cfg.order.length){[cfg.order[i],cfg.order[j]]=[cfg.order[j],cfg.order[i]];save();rows();}
    };
    field('[data-filter]').onchange=rows;field('[data-save]').onclick=()=>{read();save();};
    field('[data-reset-order]').onclick=()=>{cfg.order=DEFAULT_ORDER.slice();cfg.disabled=[];save();rows();log('已恢复为默认35项技能优先级排序');};
    function startRun(mode){
      const host=w.__YD_BULWARK_CONSOLE_HOST__;if(host&&typeof host.canRun==='function'&&!host.canRun()){log('降魔功能当前不可用');return;}
      if(state.unconfirmed){log('上一请求结果待核对，请刷新游戏确认状态后重新加载控制台；不会自动重发');return;}
      if(state.busy||state.running){log('请先停止当前降魔脚本并等待操作确认');return;}
      read();save();
      if(mode==='opening'){
        if(!cfg.openingTargets.length){log('请先勾选至少一个开局目标技能');return;}
        if(!findView('BulwarkBattlePanel')&&!findView('BulwarkMainPanel')){log('请先打开降魔主页或第1关');return;}
        try{openingStartCheck(g.BulwarkModel,findView('BulwarkBattlePanel'));}catch(e){log(e.message);return;}
        state.opening={attempt:Number(g.BulwarkModel.info&&g.BulwarkModel.info.round)>0?1:0,spent:0,missed:false,weakFallback:false,awaitViewUntil:0};
      }else state.opening=null;
      state.mode=mode;state.owner=g;state.actor=String(g.actorModel&&g.actorModel.actorID||'');state.running=true;const token=++state.token;state.lastRound=0;state.refreshed=0;state.rejected.clear();
      log(mode==='opening'?'开始刷开局：1级候选命中任意目标即停；开局钻石上限 '+cfg.openingDiamondLimit:mode==='semi'?'开始半自动：你手动布阵开战，脚本自动按优先级选技能 + 全程3倍速 + 全程用气补气':'开始，真实战斗运行至通关'+cfg.stopRound+'关');tick(token);
    }
    field('[data-start]').onclick=()=>startRun('normal');field('[data-semi-start]').onclick=()=>startRun('semi');field('[data-opening-start]').onclick=()=>startRun('opening');field('[data-opening-stop]').onclick=()=>stop();
    field('[data-stop-run]').onclick=()=>stop();field('[data-hide]').onclick=()=>{panel.style.display='none';};
    field('[data-export]').onclick=()=>{read();const a=w.document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({version:1,config:cfg},null,2)],{type:'application/json'}));a.href=url;a.download='降魔策略.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    field('[data-import]').onclick=()=>field('[data-file]').click();field('[data-file]').onchange=async e=>{
      try{const f=e.target.files[0];if(!f)return;if(f.size>1000000)throw Error('配置文件过大');const data=JSON.parse(await f.text());cfg=normalize(data.config||data,catalog(g).map(a=>a.id));save();panel.remove();state.panel=null;openPanel();}catch(e){log('导入失败：'+e.message);}
    };
    rows();openingRows();renderStatus();
  }
  const button=w.document.createElement('button');button.id='yd_bulwark_launcher';button.textContent='降魔策略';button.style.cssText='position:fixed;right:18px;bottom:150px;z-index:2147482999;background:#173c39;color:#ffe0a1;border:1px solid #aaad7d;border-radius:10px;padding:10px 16px;font-weight:bold;cursor:pointer';button.onclick=openPanel;if(!w.__YD_BULWARK_CONSOLE_HOST__)w.document.body.appendChild(button);
  w.YDBulwark={version:"console-v11-default-order",openPanel,stop,dispose(){stop('脚本已更新');button.remove();if(state.panel)state.panel.remove();state.panel=null;},getConfig(){return JSON.parse(JSON.stringify(cfg));},getStatus(){return {running:state.running,mode:state.mode,action:state.action,opening:state.opening&&{attempt:state.opening.attempt,spent:state.opening.spent,missed:state.opening.missed},logs:state.logs.slice(-30)};},core:{native,normalize,hasReachedTarget,chooseAbility,openingChoice,openingStartCheck,tickOpening,tickSemi,buyFirePack,placements,footprint,planReady,planOpeningReady,fightStartPlan,uidPos,decode,defaults,synchronizeReadyView,verifyReadyView}};
  openPanel();
})(window);
