(function(w){
  // Only use projected points to break ties after confirmed capture opportunities.
  function sweepOrder(a,b){
    return Number(a.risk)-Number(b.risk)||b.hits-a.hits||Number(b.skill===8)-Number(a.skill===8)
      ||b.value-a.value||b.future-a.future||b.approach-a.approach||b.rank-a.rank;
  }
  function maxOrder(a,b){
    if(a.lastRound&&b.lastRound)return b.value-a.value||b.hits-a.hits||Number(a.risk)-Number(b.risk)||b.rank-a.rank;
    return Number(a.risk)-Number(b.risk)||b.maxScore-a.maxScore||b.value-a.value||b.hits-a.hits||b.future-a.future||b.approach-a.approach||b.rank-a.rank;
  }
  function plan(f,L,points,skills,mode=false){
    const sweep=mode===true||mode==='sweep',maxMode=mode==='max';
    const me=f.SelfChessPiece, enemies=f.EnemyChessPieces, plans=[];
    const ix=p=>L.getIndexByPos(p);
    function project(from,board,pos,hits){
      const copy=Object.create(f);
      copy._selfChessPiece={type:from.type,side:from.side,index:ix(pos),pos};
      copy._enemyChessPieces={...board};
      hits.forEach(n=>delete copy._enemyChessPieces[n]);
      return copy;
    }
    function score(list){return list.reduce((s,i)=>s+(points[enemies[i]?.type]||0),0)}
    function threatened(sim,index){
      return Object.values(sim._enemyChessPieces).some(e=>e&&sim.getAimPosByType(e).some(p=>ix(p)===index));
    }
    function cross(board,pos){
      return Object.values(board).filter(e=>e&&(e.pos.x===pos.x||e.pos.y===pos.y)).map(e=>e.index);
    }
    const king=f.MoveType===2||f.MoveType===32;
    const maxRound=Number(w.GameGlobalYDXZ?.Config?.ChessBaseConfig?.round||1000);
    const lastRound=Number(f.Round)>=maxRound-1;
    const endgame=Number(f.Round)>=maxRound-20;
    const holdKingWindow=maxMode&&Number(f.Round)>=maxRound-60&&Number(f.Round)<=maxRound-3;
    const eatKingRound=maxMode&&Number(f.Round)===maxRound-2;
    const hasOtherThanKing=Object.values(enemies).some(e=>e&&e.type!==7);
    const seen=new Set();
    function consider(pos,skill,hits,via,secondHits=0){
      const index=ix(pos),key=skill+'/'+via+'/'+index+'/'+hits.join(',');
      if(seen.has(key))return;
      seen.add(key);
      const sim=project(me,enemies,pos,hits),risk=threatened(sim,index);
      const value=score(hits),ateKing=hits.some(i=>enemies[i]?.type===7);
      const boost=ateKing&&!(skill===8&&enemies[via]?.type===7);
      let future=0,exits=0;
      // Future board is an estimate. Recompute after the actual enemy turn.
      if(!risk&&!lastRound){
        for(const dest of sim.getAimPosByType(sim._selfChessPiece)){
          const target=ix(dest),board=sim._enemyChessPieces;
          const take=boost?cross(board,dest):board[target]?[target]:[];
          const after=project(sim._selfChessPiece,board,dest,take);
          if(threatened(after,target))continue;
          exits++;
          future=Math.max(future,score(take));

        }
      }
      if((skill===4||maxMode)&&!risk&&!lastRound&&typeof sim.getRamPageRoadIndexs==='function'&&typeof sim.getRampageSkillAimPos==='function'){
        for(const dest of sim.getRampageSkillAimPos(index)){
          const line=sim.getRamPageRoadIndexs(index,ix(dest)).enemyIndexs;
          const minLine=maxMode&&(endgame||skill===4)?1:2;
          if(line.length<minLine||score(line)<=future)continue;
          const after=project(sim._selfChessPiece,sim._enemyChessPieces,dest,line);
          if(!threatened(after,ix(dest)))future=score(line);
        }
      }
      const rank=(skill===16&&hits.length>=2?3:0)+(risk?-100000:0)+value+future*0.58+(lastRound?0:exits?Math.min(8,exits)*0.2:-24);
      let edgeBonus=0,clearBonus=0;
      if(maxMode&&endgame&&!lastRound){
        for(const hi of hits){const ep=enemies[hi]?.pos;if(ep&&(ep.x<=0||ep.x>=7||ep.y<=0||ep.y>=7))edgeBonus+=12;}
        if(hits.length&&Object.keys(sim._enemyChessPieces).length===0)clearBonus=200;
      }
      const zeroPenalty=(!lastRound&&!hits.length)?-45:0;
      const kingAdj=holdKingWindow&&ateKing?-5000:(eatKingRound&&boost?600:(boost&&!holdKingWindow?140:0));
      const maxScore=(risk&&!lastRound?-100000:0)+zeroPenalty+(endgame&&!lastRound?(value*2.5+hits.length*45+edgeBonus+clearBonus+future*0.3):(value+(lastRound?0:future*0.65)+(hits.length>=2?hits.length*28:0)))+kingAdj+(lastRound?0:exits?Math.min(8,exits)*1.5:-60);
      let approach=0;
      if((sweep||maxMode)&&!risk&&!hits.length&&!future&&(skill===8||skill===4||f.MoveType===8)){
        const remain=Object.values(sim._enemyChessPieces).filter(e=>e?.pos);
        if(remain.length){
          if(maxMode){
            approach=Math.max(...remain.map(e=>(points[e.type]||10)/(Math.abs(e.pos.x-pos.x)+Math.abs(e.pos.y-pos.y)+1)));
          }else{
            approach=-Math.min(...remain.map(e=>Math.abs(e.pos.x-pos.x)+Math.abs(e.pos.y-pos.y)));
          }
        }
      }
      plans.push({approach,rank,maxScore,risk,lastRound,value,future,skill,index,via,secondHits,hits:hits.length});
    }
    for(const {pos} of f.getShowTipPointData()){
      const i=ix(pos),hits=king?cross(enemies,pos):enemies[i]?[i]:[];
      consider(pos,1,hits);
      if(skills&&!king){
        const sim=project(me,enemies,pos,hits);
        for(const dest of sim.getAimPosByType(sim._selfChessPiece)){
          const n=ix(dest);
          const take=enemies[i]?.type===7?cross(sim._enemyChessPieces,dest):sim._enemyChessPieces[n]?[n]:[];
          if(take.length||hits.length||((sweep||maxMode)&&Object.values(enemies).some(Boolean)))consider(dest,8,hits.concat(take),i,take.length);
        }
      }
    }
    if(skills&&!king){
      for(const {pos} of f.getRampageAimPos()){
        const hits=f.getRamPageRoadIndexs(me.index,ix(pos)).enemyIndexs;
        if(hits.length)consider(pos,16,hits);
      }
      if(!lastRound&&typeof f.getAnyWhereAimPos==='function')
        for(const {pos} of f.getAnyWhereAimPos())consider(pos,4,[]);
    }
    const safeSecond=new Set(plans.filter(p=>p.skill===8&&!p.risk&&p.secondHits).map(p=>p.via));
    const safeNormal=plans.some(p=>!p.risk&&p.skill===1);
    const filtered=plans.filter(p=>(p.skill!==4||p.future>0||!safeNormal||(maxMode&&endgame&&p.approach>0))&&(p.skill!==8||p.secondHits||!safeSecond.has(p.via)));
    return filtered.sort(maxMode?maxOrder:sweep?sweepOrder:(a,b)=>b.rank-a.rank||b.value-a.value||Number(a.skill!==1)-Number(b.skill!==1)||b.hits-a.hits);
  }
  function secondStep(f,L,points,main,mode=false){
    const sweep=mode===true||mode==='sweep',maxMode=mode==='max';
    const maxRound=Number(w.GameGlobalYDXZ?.Config?.ChessBaseConfig?.round||1000);
    const lastRound=Number(f.Round)>=maxRound;
    const legal=plan(f,L,points,false,mode).filter(p=>(!p.risk||lastRound)&&main.checkCanMove(p.index));
    const captures=legal.filter(p=>p.hits);
    const sorter=maxMode?maxOrder:sweep?sweepOrder:(a,b)=>b.value-a.value||b.rank-a.rank;
    const pick=captures.sort(sorter)[0]||legal.sort(sorter)[0];
    if(!pick)throw Error('连步第二手未找到安全落点，请手动接管');
    return {...pick,skill:8,second:true};
  }
  function mount(el,host){
    const wrap=document.createElement('div');
    wrap.style.cssText='line-height:2;padding:8px 2px;color:#d4e6d9';
    wrap.innerHTML='<div style="color:#ffe39d">两回合预判 · 自动结算</div>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap">'+
      '<label style="flex:1;min-width:120px;background:#4c2d16;border:1px solid #d4964c;border-radius:6px;padding:6px;cursor:pointer"><input type="radio" name="yd_chess_mode" id="yd_max" checked> 极限冲分 · 道具不限</label>'+
      '<label style="flex:1;min-width:110px;background:#253b43;border-radius:6px;padding:6px;cursor:pointer"><input type="radio" name="yd_chess_mode" id="yd_save"> 省券 · 按需用道具</label></div>'+
      '<div id="yd_strategy_note" style="font-size:13px;color:#ffda91"></div>';
    el.appendChild(wrap);
    const $=id=>wrap.querySelector('#yd_'+id),log=(t,level='info')=>{$('chess_log').textContent=t;host.log(t,level)};
    const getMode=()=>$('max').checked?'max':'save';
    const explain=()=>{
      const m=getMode();
      $('strategy_note').textContent=m==='max'
        ?'极限冲分：中军帅十字连招 + 横冲直撞穿线 + 随心移位卡位；980~1000回合进入残局收官清盘（优先扫光角落18分小兵），第1000回合放开吃最高分。'
        :'省券模式：按本手得分和后续机会选路，同分优先普通走法。';
    };
    try{const savedM=localStorage.getItem('yd_chess_strategy');if(savedM==='save')$('save').checked=true;else $('max').checked=true;}catch{}
    $('max').onchange=$('save').onchange=()=>{explain();try{localStorage.setItem('yd_chess_strategy',getMode())}catch{}};
    explain();
    function retry(){
      const button=document.createElement('button');
      button.textContent='请先打开千里独行活动，点此重新读取';
      button.onclick=()=>{wrap.remove();mount(el,host)};
      wrap.appendChild(button);
    }
    const g=w.GameGlobalYDXZ,C=g?.Config,B=C?.ChessBaseConfig,L=w.ChessPuzzleLogic;
    let act;
    try{act=w.ChessPuzzleActiviyData?.Data?.()}catch{return retry()}
    const server=g?.ChessPuzzleServerModel;
    if(!act?.getGiftPackIds||!server||!L||!B?.gameCost)return retry();
    const items={4:B.anyWhere,8:B.twoStep,16:B.rampage},names={1:'普通',4:'随心移位',8:'连步奇袭',16:'横冲直撞'};
    const packs=act.getGiftPackIds().map(id=>{
      const p=C.KnightsPackageConfig?.[id],pay=C.PayItemsConfig?.[C.KnightsShopGoodsConfig?.[p?.ShopGoodsId]?.payId];
      if(!p||!pay)return null;
      return {id,p,pay,cost:Number(pay.cash)};
    }).filter(x=>x&&/^千里独行礼包/.test(x.pay.nameCN)&&x.cost>0);
    const left=x=>Math.max(0,Number(act.getGiftPackLimit(x.id))-Number(act.getGiftPackBuyCount(x.id)));
    wrap.insertAdjacentHTML('beforeend',
      '<label>本次局数 <input id="yd_rounds" type="number" value="1" min="1" style="width:60px"> </label> '+
      '<label>控分上限 <input id="yd_score_cap" type="number" value="0" min="0" step="100" style="width:78px">（0不限，达到即结算）</label><br>'+
      '<label><input type="checkbox" id="yd_diamond"> 免费用完后允许每局 '+B.gameCost.count+' 钻</label><br>'+
      '<label><input type="checkbox" id="yd_revive"> 遇死局自动复活（优先复活道具/月卡免广，其次 '+((B.riseCost&&B.riseCost.count)||200)+' 钻）</label><br>'+
      '<label><input type="checkbox" checked id="yd_skills"> 使用背包技能道具</label><br>'+
      '<label><input type="checkbox" id="yd_buy"> 缺道具按需补购 · 代金券不限额，可能用尽余额</label>'+
      '<div id="yd_packs" hidden>只补勾选档位，每次一份。先用低档，648 优先于 328<br></div>'+
      '<button id="yd_play" style="width:100%;padding:9px;background:#166048;color:white;border:1px solid #72bc98;border-radius:7px">开始跑分</button>'+
      '<div id="yd_usage" style="color:#f3d78d;font-size:12px"></div>'+
      '<div id="yd_chess_log" style="color:#a7dbef;line-height:1.6;margin-top:8px">活动首页自动续局，无进度则开新局。棋局中可直接接管。返回控制台菜单仍继续跑分。默认不购买、不复活。</div>');
    for(const x of packs){
      const label=document.createElement('label');label.style.display='block';
      const input=document.createElement('input');input.type='checkbox';x.input=input;
      label.append(input,x.pay.nameCN+' · '+x.cost+'券 · 剩'+left(x));
      label.title=x.p.item.map((id,i)=>w.OpenBoxUtil.ConvertLanguageToText(C.KnightsItemConfig[id].name)+' ×'+x.p.count[i]).join(' / ');
      $('packs').appendChild(label);
    }
    $('buy').onchange=()=>{$('packs').hidden=!$('buy').checked};
    try{if(localStorage.getItem('yd_chess_revive')==='1')$('revive').checked=true;}catch{}
    $('revive').onchange=()=>{try{localStorage.setItem('yd_chess_revive',$('revive').checked?'1':'0')}catch{}};
    try{const sc=localStorage.getItem('yd_chess_score_cap');if(sc!=null&&/^\d+$/.test(sc))$('score_cap').value=sc;}catch{}
    $('score_cap').onchange=()=>{try{localStorage.setItem('yd_chess_score_cap',String(Math.max(0,Math.floor(Number($('score_cap').value)||0))))}catch{}};
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const view=name=>{const vm=w.ViewManager.ins(),t=w['ChessPuzzle'+name+'Panel'];return vm.isShow(t)&&vm.getView(t)};
    const count=id=>Number(g.OpenBoxModel.getItemCountById(id));
    let busy=false,cancel=false;
    $('play').onclick=async()=>{
      if(busy){cancel=true;return}
      if(!host.ready())return log("上一轮正在结束，请稍后再试");
      const mode=getMode(),sweep=mode==='sweep',maxMode=mode==='max';
      const rounds=Number($('rounds').value),scoreCap=Math.max(0,Math.floor(Number($('score_cap').value)||0)),buy=$('buy').checked,skills=$('skills').checked,diamond=$('diamond').checked,autoRevive=$('revive').checked;
      const allowed=packs.filter(x=>x.input.checked).sort((a,b)=>a.cost-b.cost);
      const small=allowed.findIndex(x=>x.cost===328),large=allowed.findIndex(x=>x.cost===648);
      if(small>=0&&large>=0)allowed.splice(small,0,allowed.splice(large,1)[0]);
      if(!Number.isSafeInteger(rounds)||rounds<1)return log('请输入正整数局数');
      if(buy&&(!skills||!allowed.length))return log('请开启技能并勾选允许购买的礼包');

      const actor=String(g.actorModel?.actorID||''),sid=w.UserInfo?.ServerID;
      if(!actor.trim()||actor==='0'||!Number(sid))return log('角色或区服未加载，请先进入游戏','error');
      const same=()=>w.GameGlobalYDXZ===g&&String(g.actorModel?.actorID)===actor&&w.UserInfo?.ServerID===sid;
      const alive=()=>!cancel&&host.alive()&&same();
      const receipt='yd_chess_receipt_'+sid+'_'+actor;
      let spent=0,done=0,lastOrder=0,missingReported=false;
      const usage={4:0,8:0,16:0},costs={4:0,8:0,16:0};
      let pendingUse=null;
      function stats(){
        $('usage').textContent=Object.keys(usage).map(k=>names[k]+' '+usage[k]+'次 / '+costs[k]+'券').join(' · ')+'（按触发补购的道具记账）';
      }
      function checkUse(){
        if(!pendingUse||!same())return;
        const {skill,before}=pendingUse;
        if(L.getChessItemCountById(items[skill])<before){
          usage[skill]++;pendingUse=null;stats();
        }
      }
      stats();
      async function supply(skill){
        const id=items[skill];
        if(L.getChessItemCountById(id)>0)return true;
        if(!buy)return false;
        const x=allowed.find(x=>left(x)>0&&x.p.item.some((n,i)=>[id,B[({4:'anyWhereLimited',8:'twoStepLimited',16:'rampageLimited'})[skill]]].includes(n)&&x.p.count[i]>0));
        if(!x)return false;
        const recharge=w.YDPetGrowth?.rechargeModel(g),missing=[];
        if(!w.VOUCHER_API||typeof w.fetch!=='function')missing.push('代金券支付地址或请求接口');
        if(!w.UserInfo?.openId)missing.push('登录账号');
        if(!recharge)missing.push('支付回执处理函数');
        if(missing.length){
          if(!missingReported)log('缺少'+missing.join('、')+'，跳过补购，改用现有资源','error');
          missingReported=true;
          return false;
        }
        missingReported=false;
        const delay=1350-(Date.now()-lastOrder);
        if(delay>0)await wait(delay);
        if(!alive())return false;
        if(L.getChessItemCountById(id)>0)return true;
        if(localStorage.getItem(receipt))throw Error('上笔礼包待核对，请检查到账情况');
        if(!alive()||!f.CanTouch||!view('GameMain')||!server.isStageOn()||server.getStageSurplusTime()<0)return false;
        const payId=x.pay.id;
        localStorage.setItem(receipt,JSON.stringify({payId,at:Date.now()}));
        lastOrder=Date.now();
        log(names[skill]+'不足，补购 '+x.pay.nameCN+' ×1 · '+x.cost+' 券');
        const r=await fetch(w.VOUCHER_API,{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(30000),
          body:JSON.stringify({action:'pay',key:w.VOUCHER_KEY||'',username:w.UserInfo.openId,playerId:actor,payId,count:1,serverId:Number(sid)})});
        const reply=await r.json(),d=reply.data;
        if(reply.ok===false&&/余额不足/.test(reply.msg)){localStorage.removeItem(receipt);throw Error('代金券不足')}
        if(!r.ok||!reply.ok||!same()||Number(d?.payId)!==payId||Number(d.count)!==1||Number(d.cost)!==x.cost||String(d.playerId)!==actor)throw Error('购买结果待核对');
        spent+=x.cost;costs[skill]+=x.cost;stats();
        recharge.applyVoucherPayResult(d,payId,1);
        for(let i=0;i<40&&same();i++){
          if(L.getChessItemCountById(id)>0){localStorage.removeItem(receipt);log(x.pay.nameCN+' 到账 · '+names[skill]+' 剩 '+L.getChessItemCountById(id)+' · 累计 '+spent+' 券');return true}
          await wait(250);
        }
        throw Error('道具未确认到账，暂停购买');
      }
      const points={};
      const factor=B.rookSkin&&count(B.rookSkin)>0?1+Number(B.rookPoint)/10000:1;
      for(const x of Object.values(C.ChessPiecesConfig))points[x.piecesId]=Math.floor((count(x.skinId)>0?x.skinPoint:x.basePoint)*factor);
      const f=w.ChessPuzzleFightSystem.ins();
      if(buy&&localStorage.getItem(receipt)){
        if(!confirm('有一笔未确认的千里独行礼包。请先核对代金券与道具。确认已核对后清除记录，本次不启动。'))return;
        localStorage.removeItem(receipt);return;
      }
      busy=true;cancel=false;host.start();
      log((!skills?'普通走法':maxMode?'极限冲分 · 道具不限':sweep?'高分 · 双步清场':'省券 · 按需用道具')+' · 计划 '+rounds+' 局'+(scoreCap>0?' · 控分上限 '+scoreCap:'')+' · '+(diamond?'允许钻石开局':'仅免费开局')+(autoRevive?' · 允许自动复活':'')+' · '+(buy?'不限额补购 '+allowed.map(x=>x.pay.nameCN).join('、'):'不补购'));
      $('play').textContent='停止跑分';wrap.querySelectorAll('input,select').forEach(x=>x.disabled=true);
      let last='',at=Date.now(),second=null,entered=false;
      try{
        while(alive()&&done<rounds){
          await wait(320);
          if(!alive())break;
          checkUse();
          if(Date.now()-at>30000)throw Error('30秒未进入下一步，请核对游戏界面');
          const end=view('GameEnd'),rev=view('Revive'),main=view('GameMain'),home=view('Entrance');
          if(end){
            if(last==='end')continue;
            if(!entered&&last!=='start')throw Error('请先关闭上局结算页');
            if(entered)done++;
            entered=false;second=null;last='end';at=Date.now();
            log('已结算 '+done+'/'+rounds+' 局，当前积分 '+(f.ServerGameScore||f.GameScore||0)+'，已用 '+spent+' 券');
            end.CloseSelf();continue;
          }
          if(rev){
            if(!entered&&last!=='start'&&last!=='rev')throw Error('请先处理当前复活选择');
            if(last==='rev')continue;
            last='rev';at=Date.now();
            if(rev.buttonGroup.visible&&autoRevive){
              const canItem=rev._type===1&&count(B.riseId)>0;
              const canDiamond=rev._type!==1&&B.riseCost&&count(B.riseCost.id)>=B.riseCost.count;
              const canSuperAd=!!(rev.adBtn&&rev.adBtn.visible&&typeof g.OpenBoxModel?.getMonthCardSuperDay==='function'&&g.OpenBoxModel.getMonthCardSuperDay()>0);
              if(rev.reviveBtn&&rev.reviveBtn.visible&&(canItem||canDiamond)){
                log('触发复活兜底（'+(canItem?'复活道具':'钻石 '+B.riseCost.count)+'），继续本局冲分');
                rev._onClick({currentTarget:rev.reviveBtn});continue;
              }
              if(canSuperAd){
                log('触发复活兜底（月卡免广复活），继续本局冲分');
                rev._onClick({currentTarget:rev.adBtn});continue;
              }
            }
            rev._onClick({currentTarget:rev.buttonGroup.visible?rev.quitBtn:rev.closeBtn});continue;
          }
          if(!main){
            if(!home){if(!last)last='waiting',log('等待进入千里独行首页或正式棋局');continue}
            if(last==='start')continue;

            if(!server.ChessInfo){
              if(last!=='sync'){last='sync';log('等待服务器同步棋局进度')}
              continue;
            }
            if(server.getStageSurplusTime()<0)throw Error('活动当前不可开局');
            const resume=server.checkHasChessInfo();
            if(entered&&!resume){
              if(last!=='pending'){last='pending';log('等待原棋局同步，未结算前不会另开新局')}
              continue;
            }
            if(entered)second=null;
            if(!resume){
              const used=count(-38);home.updateUI();
              if(!Number.isFinite(used))throw Error('免费次数未读取');
              if((used>=B.dailyFreeTimes||home._costType===1)&&(!diamond||B.gameCost.id!==10300000||count(B.gameCost.id)<B.gameCost.count))throw Error('免费次数用完，未允许钻石开局或钻石不足');
            }
            last='start';at=Date.now();log(resume?'继续已有棋局 · 第 '+server.ChessInfo.round+' 回合':'开始第 '+(done+1)+' 局');
            home._onClick({currentTarget:home.startBtn});continue;
          }
          if(!f.CanTouch||!f.SelfChessPiece||!main._selfPiece)continue;
          if(!f.IsServerGame||f.IsTestServerGame)throw Error('请使用正式棋局');
          if(!entered&&last!=='start')log('接管当前棋局 · 第 '+f.Round+' 回合');
          entered=true;
          const curScore=Number(f.ServerGameScore||f.GameScore||0);
          if(scoreCap>0&&curScore>=scoreCap){
            log('已达控分上限（'+curScore+' ≥ '+scoreCap+' 分），自动结算第 '+(done+1)+'/'+rounds+' 局！','success');
            try{f.ExitGame();}catch{}
            try{if(typeof server.sendChessSettleRequest==='function')server.sendChessSettleRequest();}catch{}
            try{if(main&&typeof main.CloseSelf==='function')main.CloseSelf();}catch{}
            done++;entered=false;second=null;last='end';at=Date.now();
            await wait(800);
            continue;
          }
          const key=[f.Round,f.SelfChessPiece.index,f.TwoStepMoveDatas?.length||0].join('/');
          if(key===last)continue;
          const canSkill=skills&&f.MoveType===1&&(!f.IsProtectOn||f.IsProtectDone);
          let move;
          if(second!==null){
            if(![8,32].includes(f.MoveType)||f.TwoStepMoveDatas?.length!==1)throw Error('连步状态未确认');
            move=secondStep(f,L,points,main,mode);
            second=null;
          }else{
            if(![1,2].includes(f.MoveType))throw Error('请取消当前手动技能后再开始');
            const plans=plan(f,L,points,canSkill,mode),checked=new Set();
            const isLastRound=Number(f.Round)>=Number(B.round||1000);
            // Prefer owned items for equally valuable routes.
            if(mode==='save')plans.sort((a,b)=>b.rank-a.rank || b.value-a.value || Number(a.skill!==1)-Number(b.skill!==1) || Number(a.skill!==1&&!L.getChessItemCountById(items[a.skill]))-Number(b.skill!==1&&!L.getChessItemCountById(items[b.skill])));
            for(const p of plans){
              if(p.risk&&!(maxMode&&isLastRound))continue;
              if(p.skill===1){move=p;break}
              if(checked.has(p.skill))continue;
              checked.add(p.skill);
              if(await supply(p.skill)){move=p;break}
            }
            if(!move)throw Error('当前没有可用的安全落点，请手动接管');
            if(!alive())break;
            if(!f.CanTouch||main!==view('GameMain')||key!==[f.Round,f.SelfChessPiece.index,f.TwoStepMoveDatas?.length||0].join('/'))throw Error('棋盘发生变化，请重新开始');
            if(move.skill!==1){
              const list=main.skillList;
              list.selectedIndex=({4:0,8:1,16:2})[move.skill];
              list.validateNow?.();
              if(list.selectedItem?.id!==items[move.skill])throw Error('技能栏未同步');
              main._OnSkillItemClick();
              if(f.MoveType!==move.skill)throw Error('技能未选中');
              if(move.skill===8)second=move.index;
            }
          }
          const index=move.via??move.index,pos=L.getPosByIndex(index);
          if(!(move.skill===16?main.checkRampageCanMove(index):main.checkCanMove(index)))throw Error('落点已变化');
          if(move.skill!==1&&move.via==null){
            checkUse();
            pendingUse={skill:move.skill,before:L.getChessItemCountById(items[move.skill])};
          }
          last=key;at=Date.now();
          const step='第 '+(done+1)+' 局 · 第 '+f.Round+' 回合 · '+(f.ServerGameScore||f.GameScore||0)+' 分 · '+(f.MoveType===2?'中军帅清场':names[move.skill])+(move.second?(move.hits?' 第二步吃子':' 第二步避险'):move.via!=null?' 第一步':'')+' → ('+pos.x+','+pos.y+')'+(move.value!=null?(move.via!=null?' · 预计两步 +':' · 预计本手 +')+move.value:'')+' · 已用 '+spent+' 券';
          main.onTouch({$type:w.egret.TouchEvent.TOUCH_TAP,localX:(pos.x+.5)*L.CHESS_ENTITY_PIXEL,localY:(pos.y+.5)*L.CHESS_ENTITY_PIXEL});
          log(step);
        }
        if(done<rounds)log('已停止，结算 '+done+' 局，消耗 '+spent+' 券');
      }catch(e){log('停止 · '+e.message+' · 已用 '+spent+' 券','error')}
      finally{busy=false;host.stop();$('play').textContent='开始跑分';wrap.querySelectorAll('input,select').forEach(x=>x.disabled=false)}
    };
  }
  w.YDChessRunner={mount,plan,secondStep};
})(window);
