// Egret view for the signed app. Game operations live in the web controllers.
function createModePanel(win, layer, menu, back, btn, start, stop, running, log, close) {
  const modes=win.YDNativeModes, draw=win.YDActivityDraw;
  const groups=[
    [['sea','海底寻宝','领奖、领取免费礼包、使用罗盘'],['dragon','密卷伏龙','自动走位、选词条、推关'],['chess','千里独行','自动续局、双步清场、道具策略'],['ancient','上古战场','自动布阵、选技、推关'],['egg','幸运扭蛋','抽奖、开箱、兑换'],['moon','月光宝盒','优先十连、选择奖励、兑换']],
    [['crossSports','巅峰角斗场','战力筛选、冲榜、守榜'],['cardWar','群雄天梯','选择阵营、自动换牌出牌'],['autoChess','异界争锋','自动组阵、选卡、上阵'],['defenceTower','双塔奇兵','自动选卡、合星、升塔'],['minionTower','战宠塔防','自动召唤、同阶合成、开盾']]
  ];
  const policy=win.YDAppPolicy, game=()=>win.GameGlobalYDXZ;
  const identity=()=>Number(win.UserInfo?.ServerID)+':'+String(game()?.actorModel?.actorID||0);
  const enabled=id=>policy.enabled&&policy.allowedServerIds.includes(Number(win.UserInfo?.ServerID)/1000)&&
    policy.features[({egg:'eggDraw',moon:'moonDraw',chess:'chess'})[id]||'bulwarkAutomation']===true;
  let active=null, status=null, toggle=null, viewed='', owner='', options={};
  const defaults={maxGames:1,keepTickets:0,csTargetRank:10,csMaxPowerRatio:95,csAllowDiamondRefresh:false,
    csGuardEnabled:false,csGuardMinutes:10,cwCampId:1,cwWeiV2:true,cwProbe:true,cwPredictEnemy:true,cwSmartRow:true,cwAutoDeck:true,cwBuyTickets:false,acPivotRound:6,dtAutoClaimReward:true,
    dtTargetTowerLv:3,dtBuyTickets:false,mnShieldTriggerPct:90,mnOpenerSummons:4,mnBuyTickets:false,mode:'all',maxRetries:2,useRefreshItem:true,
    speed:3,stopRound:149,autoSkill:true,autoLayout:true,autoFire:true,autoRevive:false,allowPacks:false,
    rounds:1,score_cap:0,skills:true,diamond:false,revive:false,buy:false,prices:[],max:0,chosen:[]};
  function button(x,y,w,h,label,fn,kind){
    const colors=kind===1?[0x205c47,0x77c89d,0xf0fff6]:kind===2?[0x72342b,0xe18b70,0xffebe0]:[0x27342d,0x647862,0xf2e6c1];
    const t=btn(layer,label,x,y,w,h,()=>{try{fn()}catch(e){report(e.message)}},...colors).label;
    t.size=17;return t;
  }
  function text(y,h,msg,size=17,color=0xbcd0bc){
    const t=new win.egret.TextField();Object.assign(t,{x:22,y,width:554,height:h,size,textColor:color,wordWrap:true,lineSpacing:5,text:msg,touchEnabled:false});
    layer.addChild(t);return t;
  }
  function report(msg){if(status)status.text=String(msg);log(String(msg))}
  let updateStats=null;
  function mnSummary(ms){
    const known=ms.wins+ms.losses;
    const rate=known?(100*ms.wins/known).toFixed(1)+'%':'—';
    return '共 '+ms.finished+' 局   '+ms.wins+' 胜 / '+ms.losses+' 负   胜率 '+rate;
  }
  function mnRow(r){
    if(!r)return '暂无逐局记录';
    const time=new Date(r.at),two=n=>String(n).padStart(2,'0');
    const result=r.win===true?'胜':r.win===false?'负':'未知';
    const change=r.delta==null?'分差未知':(r.delta>0?'+':'')+r.delta+'分';
    const range=r.before!=null&&r.delta!=null?'   '+r.before+' → '+Math.max(0,r.before+r.delta):'';
    const line1='#'+r.no+'   '+(time.getMonth()+1)+'/'+time.getDate()+' '+two(time.getHours())+':'+two(time.getMinutes())+'   '+result+'   '+change+range;
    const e=r.enemy;
    if(!e)return line1;
    const parts=[];
    parts.push('对手：'+(e.name||'未知')+(e.isAi?'[AI]':''));
    if(e.point!=null)parts.push(e.point+'分');
    if(e.ePower!=null)parts.push('战力'+e.ePower+(e.sPower!=null?'/我'+e.sPower:''));
    return line1+'\n   '+parts.join(' · ');
  }
  const percent=(hits,total)=>total?(100*hits/total).toFixed(1)+'%':'—';
  const deltaText=d=>Number.isFinite(d)?(d>0?'+':'')+d+'分':'分差待确认';
  function cwSummary(report){
    const m=report.summary;
    return mnSummary(report.total)+'\n近 '+m.games+' 局采样 · 已结算 '+m.settled+' 局 · 胜率 '+percent(m.wins,m.settled)+
      ' · '+(m.scored?deltaText(m.points)+'（'+m.scored+'局）':'暂无积分');
  }
  async function copyReport(data,label) {
    const raw=JSON.stringify(data);
    try {
      if(win.RuntimeUtil?.copyToClipboard && await win.RuntimeUtil.copyToClipboard(raw)){
        label.text='已复制 JSON';return;
      }
    } catch (_) {}
    try {
      await win.navigator.clipboard.writeText(raw);
      label.text='已复制 JSON';
    } catch (_) {label.text='复制失败，请在回合明细查看';}
  }
  function cwDetail(backToMode,g,index){
    head('群雄 · 回合记录',backToMode);
    const t=g.rounds[index];
    if(!t)return text(90,60,'等待采集');
    const names=a=>a?.map(x=>x.name||x.id).join('、')||'无';
    const moves=a=>a?.map(x=>(x.name||x.id)+' '+(x.posIsSelf?'我':'敌')+(x.row+1)+'行'+(x.col+1)+'列').join('、')||'—';
    text(74,55,(g.mode||'群雄')+' · 第 '+t.turn+' 回合 · 剩余费用 '+(t.remaining??'—')+'\n'+(t.plan||t.reason||''),16);
    text(140,70,'我方手牌  '+names(t.selfHand),16);
    text(214,70,'对方手牌  '+names(t.hand),16);
    text(290,94,'我方出牌  '+moves(t.selfActual),16,0x94e5a8);
    text(390,94,'对方预测  '+moves(t.predicted),16);
    text(490,94,'对方实际  '+moves(t.actual),16,0xffd97d);
    const stats=g.metrics;
    text(585,52,'本回合敌方离场 '+(t.enemyOut??'—')+' · 余敌 '+(t.enemyLeft??'—')+
      (stats?'\n全局用费 '+percent(stats.used,stats.budget)+' · 空过 '+stats.passes+' · 离场合计 '+stats.out+' · 平均余敌 '+(stats.averageLeft?.toFixed(1)??'—'):''),15,0xffd97d);
    text(641,58,'动作采样  '+((t.events||[]).map(x=>x.type).join('、')||'—'),15);
    button(18,705,274,55,'上一回合',()=>cwDetail(backToMode,g,Math.max(0,index-1)));
    button(307,705,274,55,'下一回合',()=>cwDetail(backToMode,g,Math.min(g.rounds.length-1,index+1)));
    button(18,778,560,56,'复制本局 JSON',()=>{
      const label=text(840,34,'复制中…',15);
      copyReport(g,label);
    });
  }
  function cwHistory(backToMode,page=0,confirm=false){
    head('群雄 · 战绩与落牌',backToMode);
    const report=modes.arena.cardWarReport(),m=report.summary;
    text(66,59,cwSummary(report),17,0xffd97d);
    text(129,76,'策略 '+report.arenaRevision+' · 有效 '+m.turns+' 回合 · 漏采 '+m.missed+' · 全中 '+percent(m.exact,m.turns)+
      '\n出牌 '+percent(m.hits,m.cards)+' · 武将 '+percent(m.unitHits,m.units)+' · 法术 '+percent(m.spellHits,m.spells)+report.warning,16);
    const rows=report.samples.slice().reverse(),pages=Math.max(1,Math.ceil(rows.length/6));
    const groups=Object.entries(report.groups);
    const lines=groups.map(([k,a])=>k+'  '+a.wins+'/'+a.games+'胜  '+percent(a.wins,a.games)+'  场均 '+a.averageTurns.toFixed(1)+' 回合  '+(a.scored?a.averagePoints.toFixed(1)+'分':'—'));
    text(205,134,lines.slice(0,6).join('\n')||'等待对局结算',16);
    rows.slice(page*6,page*6+6).forEach((g,i)=>{
      const result=g.win==null?'未结算':g.win?'胜':'负';
      const title='#'+(rows.length-page*6-i)+'  '+(g.mode||'群雄')+' 对 '+(['未知','蜀','吴','魏'][g.otherCamp]||'未知')+'  '+result+'  '+deltaText(g.delta)+'  '+g.rounds.length+'回合  ›';
      button(18,350+54*i,560,49,title,()=>cwDetail(()=>cwHistory(backToMode,page),g,g.rounds.length-1),g.win==null?0:g.win?1:2);
    });
    button(18,692,164,54,'上一页',()=>cwHistory(backToMode,Math.max(0,page-1)));
    button(195,692,204,54,(page+1)+' / '+pages+' · 最新',()=>cwHistory(backToMode));
    button(412,692,166,54,'下一页',()=>cwHistory(backToMode,Math.min(pages-1,page+1)));
    const copy=button(18,770,272,56,'复制最近5局 JSON',()=>copyReport({samples:rows.slice(0,5).reverse()},copy));
    if(!active)button(302,770,276,56,confirm?'确认清空战绩及采样':'清空战绩及采样',()=>{
      if(!confirm)return cwHistory(backToMode,page,true);
      if(modes.arena.clearCardWar())cwHistory(backToMode);
    },2);
    updateStats=()=>cwHistory(backToMode,page);
  }
  function mnHistory(backToMode,page=0,confirmReset=false){
    head('战宠塔防 · 逐局战绩',backToMode);
    const ms=modes.arena.minionStats(),rows=ms.records||[];
    const perPage=8;
    const pages=Math.max(1,Math.ceil(rows.length/perPage));
    text(72,38,mnSummary(ms),20,0xffd97d);
    const avg=ms.finished?Math.round(ms.totalDurMs/ms.finished/1000):0;
    text(116,58,'开局 '+ms.started+' · 平均 '+avg+' 秒 · 胜率只计算已知胜负\n旧版累计保留，逐局明细含对手与战力对比。',16);
    const end=Math.max(0,rows.length-page*perPage);
    rows.slice(Math.max(0,end-perPage),end).reverse().forEach((r,i)=>{
      text(182+i*62,56,mnRow(r),16,r.win===true?0x94e5a8:r.win===false?0xffad91:0xcbd5da);
    });
    if(!rows.length)text(210,60,'暂无逐局记录');
    button(18,688,164,54,'上一页',()=>mnHistory(backToMode,Math.max(0,page-1)));
    button(195,688,204,54,(page+1)+' / '+pages+' · 最新',()=>mnHistory(backToMode));
    button(412,688,166,54,'下一页',()=>mnHistory(backToMode,Math.min(pages-1,page+1)));
    if(!active)button(18,770,560,56,confirmReset?'确认清零全部战绩及明细':'清零战绩',()=>{
      if(!confirmReset)return mnHistory(backToMode,page,true);
      if(modes.arena.resetMnStats())mnHistory(backToMode);
    },2);
    updateStats=()=>mnHistory(backToMode,page);
  }
  function head(name,prev){
    updateStats=null;
    menu.visible=false;layer.visible=true;layer.removeChildren();status=toggle=null;viewed='';
    button(18,0,98,50,'‹ 返回',prev);
    const t=text(9,42,name,23,0xffe3a2);t.x=123;t.width=354;t.textAlign='center';
    button(483,0,96,50,'收起',close);
  }
  function list(group){
    head(group?'角斗场':'活动',back);
    groups[group].forEach((row,i)=>{
      const y=76+116*i;
      button(19,y,560,95,row[1]+'    ›\n'+row[2],()=>detail(group,row),active?.id===row[0]?1:0);
    });
    text(785,72,'先进入游戏主城。返回或收起面板后任务继续运行。\n同一时间只运行一项活动或角斗场任务。');
  }
  function detail(group,row){
    const [id,name,hint]=row;
    head(name,()=>list(group));viewed=id;
    if(owner!==identity()){owner=identity();options={}}
    const o=options[id]||(options[id]={...defaults,prices:[],chosen:[],mode:id==='chess'?'save':id==='dragon'?'all':id});
    const repaint=()=>detail(group,row);
    let n=0;
    function field(title,k,values,labels){
      const pos=n++, i=values.indexOf(o[k]);
      button(18+285*(pos%2),113+Math.floor(pos/2)*73,274,62,title+' · '+(labels?labels[i]:o[k]||'不限'),()=>{
        o[k]=values[(i+1)%values.length];repaint();
      },o[k]===true?1:0);
    }
    const flag=(title,k)=>field(title,k,[false,true],['关','开']);
    text(68,40,hint+'  ·  点击选项切换');
    let shop=null;
    if(group){
      field('场次','maxGames',[1,3,5,10,20,50,0]);field('保留门票','keepTickets',[0,1,3,5,10],['0','1','3','5','10']);
      if(id==='crossSports'){
        field('战力上限','csMaxPowerRatio',[80,90,95,100,110],['80%','90%','95%','100%','110%']);
        field('目标排名','csTargetRank',[10,5,3,1,0]);flag('钻石刷新','csAllowDiamondRefresh');flag('守榜','csGuardEnabled');field('守榜间隔（分）','csGuardMinutes',[5,10,15,30]);
      }
      if(id==='cardWar'){field('阵营','cwCampId',[1,2,3],['蜀','吴','魏']);flag('智能站位','cwSmartRow');flag('自动配卡','cwAutoDeck');flag('自动买10票','cwBuyTickets');
        flag('魏国法术流 V2','cwWeiV2');flag('预判解阵','cwPredictEnemy');flag('落牌统计','cwProbe');
        button(303,405,274,62,'逐局战绩与回合 ›',()=>cwHistory(repaint));
        const summary=text(480,62,'',17,0xffd97d), details=text(548,130,'',16);
        updateStats=()=>{
          const r=modes.arena.cardWarReport(),m=r.summary;
          summary.text=cwSummary(r);
          details.text='出牌 '+percent(m.hits,m.cards)+' · 武将位置 '+percent(m.unitHits,m.units)+' · 法术 '+percent(m.spellHits,m.spells)+'\n'+
            Object.entries(r.groups).filter(([k])=>k.startsWith('魏V2')).map(([k,a])=>k+'  '+a.wins+'/'+a.games+'胜 · '+percent(a.wins,a.games)).join('   ')+
            '\n'+(o.cwProbe&&o.cwPredictEnemy?'本机最近30局 · 点击逐局战绩看回合':'开启预判和落牌统计可记录回合')+r.warning;
        };
        updateStats();
      }
      if(id==='autoChess')field('转阵回合','acPivotRound',[4,5,6,7,8]);
      if(id==='defenceTower'){
        const preset=modes.arena.towerDefaults, key='yd_app_tower_'+owner;
        if(!o.dtCoreHeroes){
          let saved;
          try{saved=JSON.parse(win.localStorage?.getItem(key)||'null')}catch{}
          o.dtCoreHeroes=Array.isArray(saved)&&saved.length?saved.join(','):preset.join(',');
        }
        const chosen=o.dtCoreHeroes.split(',');
        const names=[...new Set([...preset,...modes.arena.towerChoices().map(h=>h.name),...chosen])];
        function setHeroes(arr){
          if(identity()!==owner)return repaint();
          if(!arr.length)return report('至少保留一张核心卡');
          o.dtCoreHeroes=arr.join(',');
          try{win.localStorage?.setItem(key,JSON.stringify(arr))}catch{}
          repaint();
        }
        field('目标人口','dtTargetTowerLv',[1,2,3,4,5,6]);flag('领取首达奖励','dtAutoClaimReward');flag('自动买10票','dtBuyTickets');
        const pages=Math.ceil(names.length/15), page=(o.heroPage||0)%pages;
        text(261,66,'核心卡 · '+chosen.join(' / '),16);
        names.slice(page*15,page*15+15).forEach((name,i)=>{
          const on=chosen.includes(name);
          button(18+i%3*190,330+Math.floor(i/3)*58,180,51,(on?'✓ ':'')+name,
            ()=>setHeroes(on?chosen.filter(x=>x!==name):chosen.concat(name)),on?1:0);
        });
        button(18,630,167,52,'上一页 '+(page+1)+'/'+pages,()=>{o.heroPage=(page+pages-1)%pages;repaint()});
        button(195,630,205,52,'恢复默认三核',()=>{o.heroPage=0;o.dtTargetTowerLv=3;setHeroes(preset)});
        button(410,630,167,52,'下一页',()=>{o.heroPage=(page+1)%pages;repaint()});
      }
      if(id==='minionTower'){
        if(o.mnMinRabbitKeep==null)o.mnMinRabbitKeep=2;
        if(o.mnCatMergeEnemyLv==null)o.mnCatMergeEnemyLv=3;
        const defaults={1:{career:'102',skillIndex:'0'},2:{career:'203',skillIndex:'1'},3:{career:'301',skillIndex:'1'},4:{career:'402',skillIndex:'0'}};
        if(!o.mnPetLoadout)o.mnPetLoadout=JSON.parse(JSON.stringify(defaults));
        field('起手召唤','mnOpenerSummons',[2,3,4,5,6]);
        field('开盾进度 %','mnShieldTriggerPct',[50,60,70,80,90]);
        field('硬保留兔','mnMinRabbitKeep',[0,1,2,3,4]);
        field('猫等敌星','mnCatMergeEnemyLv',[1,2,3,4,5]);
        flag('自动买10票','mnBuyTickets');
        const gNow=game()||{},mnM=gNow.MinionModel||null,cfg=gNow.Config||{};
        const lang=cfg.KnightsLangConfig||{},t=k=>String(lang[k]||k||'');
        const skTbl=cfg.MinionUniqueSkillConfig||{},carTbl=cfg.MinionCareerConfig||{};
        const carMap={1:'控制',2:'输出',3:'干扰',4:'辅助',5:'增益',101:'控制',102:'输出',103:'干扰',201:'输出',202:'辅助',203:'增益',301:'输出',302:'控制',303:'干扰',401:'辅助',402:'增益',403:'干扰'};
        const spNames={1:'猪',2:'兔',3:'狗',4:'猫'};
        const carLabel=(ck)=>{const cc=carTbl[ck]||carTbl[Number(ck)];if(cc&&cc.name!=null)return t(cc.name)+'('+ck+')';return (carMap[Number(ck)]||carMap[Number(ck)%100]||'职业')+'('+ck+')';};
        [1,2,3,4].forEach((sp,idx)=>{
          const lo=o.mnPetLoadout[sp]||(o.mnPetLoadout[sp]=Object.assign({},defaults[sp]));
          let cars=[];
          try{
            const raw=(mnM&&typeof mnM.getCareerListById==='function'?mnM.getCareerListById(sp):null)||[];
            raw.forEach(item=>{const ck=String((item&&typeof item==='object')?(item.career!=null?item.career:item.id):item);if(ck&&ck!=='undefined'&&!cars.includes(ck))cars.push(ck);});
          }catch(_){}
          if(!cars.length)cars=[String(sp*100+1),String(sp*100+2),String(sp*100+3)];
          if(!cars.includes(String(lo.career)))cars.push(String(lo.career));
          const skByIdx={};
          Object.keys(skTbl).forEach(skId=>{
            const n=Number(skId);if(!(n>=1000)||Math.floor(n/1000)!==sp)return;
            let sIdx=Math.floor((n%1000)/100);
            if(sp===3&&(sIdx===0||sIdx===1))sIdx=sIdx===0?1:0;
            const r=skTbl[skId];
            if(!skByIdx[sIdx]||Number(r&&r.lv||0)<Number(skByIdx[sIdx].lv||999))skByIdx[sIdx]={idx:String(sIdx),name:r&&r.name!=null?t(r.name):('#'+sIdx),lv:Number(r&&r.lv||0)};
          });
          let sks=Object.values(skByIdx).sort((a,b)=>Number(a.idx)-Number(b.idx));
          if(!sks.length)sks=[{idx:'0',name:'#0'},{idx:'1',name:'#1'}];
          const curSk=sks.find(x=>x.idx===String(lo.skillIndex))||sks[0];
          const y=400+idx*58;
          button(18,y,272,52,spNames[sp]+'职业 · '+carLabel(lo.career),()=>{
            const i=cars.indexOf(String(lo.career));lo.career=cars[(i+1)%cars.length];repaint();
          });
          button(306,y,272,52,spNames[sp]+'主动 · #'+curSk.idx+' '+curSk.name,()=>{
            const i=sks.findIndex(x=>x.idx===curSk.idx);lo.skillIndex=sks[(i+1)%sks.length].idx;repaint();
          });
        });
        button(306,332,272,60,'逐局战绩 ›',()=>mnHistory(repaint),1);
        const summary=text(636,30,'',18,0xffd97d),last=text(666,30,'',16);
        updateStats=()=>{
          const ms=modes.arena.minionStats();
          summary.text=mnSummary(ms);
          last.text=mnRow(ms.records?.[ms.records.length-1]);
        };
        updateStats();
      }
    } else if(id==='dragon'){
      field('难度','mode',['all','1','2','3'],['全部','普通','困难','地狱']);field('倍速','speed',[1,2,3]);field('重试','maxRetries',[1,2,3,5]);flag('使用刷新券','useRefreshItem');
    } else if(id==='ancient'){
      field('目标关卡','stopRound',[10,30,50,100,149]);field('倍速','speed',[1,2,3]);flag('自动布阵','autoLayout');flag('自动选技','autoSkill');flag('全程用气','autoFire');flag('自动复活','autoRevive');flag('代金券补购','allowPacks');
      text(435,82,'请先打开上古战场主页或战斗页。开启补购后按网页版策略购买道具，每批最多 99 份。');
    } else if(id==='sea'){
      flag('买光每日付费礼包','allowPacks');text(210,76,'关闭付费礼包时，只领免费礼包和奖励，然后使用已有罗盘。');
    } else if(id==='chess'){
      field('策略','mode',['save','sweep','max'],['省券','双步清场','极限冲分']);field('局数','rounds',[1,2,3,5,10,20]);
      flag('使用道具','skills');flag('钻石开局','diamond');flag('自动复活','revive');flag('代金券补购','buy');
      field('控分','score_cap',[0,5000,10000,20000,50000,100000]);
      if(o.buy){
        text(422,40,'允许补购的档位（按需多次购买，不设总额）');
        [6,30,68,128,328,648].forEach((v,i)=>button(19+i%3*189,470+Math.floor(i/3)*66,178,55,v+' 券',()=>{o.prices=o.prices.includes(v)?o.prices.filter(x=>x!==v):o.prices.concat(v);repaint()},o.prices.includes(v)?1:0));
      }
    } else {
      field('648 券礼包上限','max',[0,1,2,3,5,10,20,22,50,99],['关闭','1','2','3','5','10','20','22','50','99']);
      button(303,113,274,62,'刷新商店',repaint);
      try{
        const c=draw.context(id==='egg'?52:57);
        shop=c;
        if(o.act!==c.a.id){o.act=c.a.id;o.chosen=[];o.page=0}
        const pages=Math.max(1,Math.ceil(c.shop.length/6));o.page=Math.min(o.page,pages-1);
        text(191,35,'可抽 '+c.tickets()+' 次  ·  已选 '+o.chosen.length+' 项  ·  抽取后兑换，兑完即停');
        c.shop.slice(o.page*6,o.page*6+6).forEach((r,i)=>{
          const on=o.chosen.includes(r.key);
          button(19,230+64*i,560,57,(on?'✓ ':'')+r.title+'   '+r.price+'   剩 '+r.left(),()=>{
            o.chosen=on?o.chosen.filter(k=>k!==r.key):r.left()?o.chosen.concat(r.key):o.chosen;repaint();
          },on?1:0);
        });
        button(19,622,158,52,'上一页',()=>{o.page=(o.page+pages-1)%pages;repaint()});
        button(184,622,230,52,(o.page+1)+' / '+pages+' · 清空选择',()=>{o.chosen=[];repaint()});
        button(421,622,158,52,'下一页',()=>{o.page=(o.page+1)%pages;repaint()});
      }catch(e){text(210,100,e.message)}
    }
    status=text(698,93,active?active.name+' · '+active.message:'设置在开始时生效，收起后仍可运行。',18,0x9fd8ff);
    toggle=button(19,804,560,68,active?.id===id?'停止任务':'开始 · '+name,()=>{
      if(active){if(active.id===id){stop(name);active.cancelled=true;active.controller?.stop('手动停止');report('正在停止')}else report('请先停止'+active.name);return}
      if(owner!==identity()||!game()?.actorModel?.actorID)return report('请进入主城后重新打开面板');
      if(!enabled(id))return report('当前区服或功能未授权');
      if((id==='egg'||id==='moon')&&!shop?.valid())return report('请先刷新活动商店');
      const opts=JSON.parse(JSON.stringify(o)), task={id,name,message:'启动中',who:owner};
      active=task;toggle.text='停止任务';
      start(name,async token=>{
        const alive=()=>running(token)&&!task.cancelled&&task.who===identity()&&enabled(id);
        const note=msg=>{task.message=String(msg);if(viewed===id&&status)status.text=task.message;log(name+' · '+msg)};
        try{
          if(!alive())return;
          if(shop){
            const selected=shop.shop.filter(r=>opts.chosen.includes(r.key));
            if(selected.length!==opts.chosen.length)throw Error('商品已变动，请重新选择');
            await draw.execute(shop,selected,opts.max,alive,note);
          }else if(id==='sea')await modes.sea(opts,alive,note);
          else if(id==='chess')await modes.chess(opts,{alive,start(){},stop(){}},note);
          else{
            const controller=task.controller=group?modes.arena:modes[id];
            const key=group?'__YD_ARENA_PVP_HOST__':id==='dragon'?'__YD_DRAGONT_CONSOLE_HOST__':'__YD_BULWARK_CONSOLE_HOST__';
            win[key]={canRun:alive,onMinionStats:()=>updateStats?.(),onCardWarStats:()=>updateStats?.(),onStatus:s=>{if(s.action&&task.message!==s.action)note(s.action)}};
            try{
              controller.start(opts);
              while(controller.status().running&&alive())await new Promise(r=>setTimeout(r,350));
            }finally{if(controller.status().running)controller.stop('任务停止');delete win[key]}
          }
        }catch(e){note(e.message||String(e))}
        finally{active=null;if(viewed===id&&toggle)toggle.text='开始 · '+name}
      });
    },active?.id===id?2:1);
  }
  return list;
}
