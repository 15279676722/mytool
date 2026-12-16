const fs=require('fs'),assert=require('node:assert/strict');
const root='../mytool-dist/';
const loader=fs.readFileSync(root+'loader.js','utf8');
const runner=fs.readFileSync('chess-runner.js','utf8');
const tests=async()=>{
  const check=(cond,name)=>{if(!cond)throw Error(name)};
  window.confirm=()=>{throw Error('unexpected update confirmation')};
  window.alert=message=>{throw Error(message)};
  const el=document.createElement('div');document.body.append(el);
  let version=release,updates=0;
  window.fetch=async(url,{signal})=>{
    if(url.includes('api.github.com'))return {ok:false,status:403};
    const v=url.includes('refs/heads/')?version:release;
    return {ok:true,text:async()=>"const release = "+v+"; const releaseNotes = [\"装备换装测试\"]; const base = 'https://raw.githubusercontent.com/15279676722/mytool-dist/"+'a'.repeat(40)+"'; /* watchUpdates(box) */ window.changes();"};
  };
  window.changes=()=>{updates++;el.remove()};
  el.innerHTML='<button id="yd_console_min"></button><button id="yd_stop"></button>';
  watchUpdates(el);
  await new Promise(r=>setTimeout(r,5));
  check(yd_update.hidden,'same release');
  version++;
  const btn=yd_update;
  await tick();
  check(!btn.hidden,'update notification');
  const pause=()=>new Promise(r=>setTimeout(r,30));
  localStorage.removeItem('yd_skip_update_confirm');
  let action=btn.onclick();await pause();
  check(yd_update_dialog.innerText.includes('装备换装测试'),'release notes');
  yd_update_dialog.querySelector('button').click();await action;
  check(updates===0,'cancel');
  action=btn.onclick();await pause();
  yd_update_dialog.querySelector('input').click();
  yd_update_dialog.querySelectorAll('button')[1].click();await action;
  check(updates===1,'applied once');
  document.body.append(el);await btn.onclick();check(updates===2,'skip confirmed');
  document.title='updates passed';window.confirm=()=>{throw Error('unexpected game confirmation')};const logs=[];const main={},home={},end={},rev={};
  Object.assign(window,{ChessPuzzleGameMainPanel:main,ChessPuzzleEntrancePanel:home,ChessPuzzleGameEndPanel:end,ChessPuzzleRevivePanel:rev,
    UserInfo:{ServerID:9000,openId:'mock'},egret:{TouchEvent:{TOUCH_TAP:'tap'}},OpenBoxUtil:{ConvertLanguageToText:()=>''}});
  let scene=home,pay=0,taps=0,bag=0,done=false;
  window.ViewManager={ins:()=>({isShow:t=>t===scene,getView:t=>t})};
  const f={CanTouch:true,SelfChessPiece:{index:0,pos:{x:0,y:0},type:6},IsServerGame:true,MoveType:1,Round:1,EnemyChessPieces:{1:{type:1},2:{type:7}},
    getShowTipPointData:()=>[{pos:{x:1,y:0}}], getAimPosByType:()=>[],getRampageAimPos:()=>[{pos:{x:2,y:0}}],getRamPageRoadIndexs:()=>({enemyIndexs:[1,2]})};
  window.ChessPuzzleFightSystem={ins:()=>f};
  window.ChessPuzzleLogic={getIndexByPos:p=>p.x,getPosByIndex:x=>({x,y:0}),getChessItemCountById:()=>bag,CHESS_ENTITY_PIXEL:88};
  window.ChessPuzzleActiviyData={Data:()=>({getGiftPackIds:()=>[5,6],getGiftPackLimit:()=>99,getGiftPackBuyCount:()=>0})};
  window.GameGlobalYDXZ={actorModel:{actorID:"9ab12"},OpenBoxModel:{getItemCountById:()=>0},ChessPuzzleServerModel:{ChessInfo:{round:0},checkHasChessInfo(){return this.ChessInfo.round>0},isStageOn:()=>true,getStageSurplusTime:()=>1000},Config:{
    ChessBaseConfig:{gameCost:{id:10300000,count:100},dailyFreeTimes:2,twoStep:34,rampage:33},ChessPiecesConfig:{1:{piecesId:1,basePoint:8},7:{piecesId:7,basePoint:100}},KnightsPackageConfig:{6:{ShopGoodsId:6,item:[33],count:[6]},5:{ShopGoodsId:5,item:[33],count:[1]}},KnightsItemConfig:{33:{name:1}},KnightsShopGoodsConfig:{6:{payId:6},5:{payId:5}},PayItemsConfig:{6:{id:6,cash:648,nameCN:'千里独行礼包6'},5:{id:5,cash:328,nameCN:'千里独行礼包1'}}}};
  window.VOUCHER_API='mock';window.YDPetGrowth={rechargeModel:()=>({applyVoucherPayResult:()=>bag++})};
  window.fetch=async(url,init)=>{check(JSON.parse(init.body).playerId==="9ab12","playerId");check(JSON.parse(init.body).payId===6,"prefer 648");pay++;return {ok:true,json:async()=>({ok:true,data:{playerId:'9ab12',payId:6,count:1,cost:648}})}};
  home.updateUI=()=>{};home._onClick=()=>scene=main;end.CloseSelf=()=>done=true;
  Object.assign(main,{_selfPiece:{},skillList:{selectedItem:{id:33}},_OnSkillItemClick(){f.MoveType=16},checkRampageCanMove:()=>true,checkCanMove:()=>true,onTouch(e){taps++;check(e.localX===220,'rampage target');scene=end}});
  YDChessRunner.mount(document.body,{start(){},stop(){},alive:()=>true,ready:()=>true,log:(t,l)=>logs.push([t,l])});
  check(yd_strategy.value==='sweep','default high score');
  yd_strategy.value='save';yd_strategy.onchange();
  check(localStorage.getItem('yd_chess_strategy')==='save','remember mode');
  yd_strategy.value='sweep';yd_strategy.onchange();
  yd_buy.click();yd_packs.querySelectorAll('input').forEach(x=>x.click());
  await yd_play.onclick();
  check(done&&pay===1&&taps===1,'game '+yd_chess_log.innerText);
  check(logs.some(([t])=>t.includes('回合'))&&logs.some(([t])=>t.includes('到账')),'step logs');
  window.VOUCHER_API='';bag=0;scene=home;done=false;f.MoveType=1;
  main.onTouch=()=>{taps++;scene=end};
  await yd_play.onclick();
  check(done&&pay===1&&taps===2&&logs.some(([t,l])=>l==='error'&&t.includes('跳过补购')),'fallback');
  check(logs.some(([t])=>t.includes('开始第 1 局')),'new game');
  const srv=GameGlobalYDXZ.ChessPuzzleServerModel;
  scene=home;done=false;srv.ChessInfo=null;home.updateUI=()=>{throw Error('unexpected new game')};
  setTimeout(()=>srv.ChessInfo={round:145},500);
  await yd_play.onclick();
  check(done&&logs.some(([t])=>t.includes('继续已有棋局 · 第 145')),'resume');
  scene=main;done=false;f.Round=146;const held=yd_play, panel=held.parentElement;panel.remove();
  await held.onclick();document.body.append(panel);
  check(done&&logs.some(([t])=>t.includes('接管当前棋局 · 第 146')),'take over');
  scene=main;done=false;bag=2;
  Object.assign(f,{MoveType:1,Round:999,TwoStepMoveDatas:[],
    EnemyChessPieces:{1:{index:1,type:1},2:{index:2,type:1}},
    getRampageAimPos:()=>[],getAimPosByType:p=>p.index===1?[{x:2,y:0}]:[]});
  main.skillList.selectedItem={id:34};
  main._OnSkillItemClick=()=>{f.MoveType=8};
  const moves=[];
  main.onTouch=e=>{
    moves.push(Math.floor(e.localX/88));
    if(moves.length===2){scene=end;return}
    f.SelfChessPiece={index:1,pos:{x:1,y:0},type:6};
    f.EnemyChessPieces={3:{index:3,type:1}};
    f.TwoStepMoveDatas=[1];
    f.getShowTipPointData=()=>[2,3].map(x=>({pos:{x,y:0}}));
  };
  await held.onclick();
  check(done&&moves.join()==='1,3'&&pay===1,'replan second step '+moves+logs.at(-1));
  document.title='PASS';
};
const fn=loader.slice(loader.indexOf('function watchUpdates'),loader.indexOf('    return Promise.all([loadControl()')).replace('const timer=setInterval(()=>check(),180000);','window.tick=check;const timer=0;');
fs.writeFileSync('build/chess-test.html','<!doctype html><meta charset=utf-8><title>test</title><body><script>window.onerror=m=>document.title=m;const release=123;'+fn+runner+';('+tests+')().catch(e=>document.title=e.stack)</script>');
const out=require('child_process').execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-gpu','--user-data-dir='+fs.mkdtempSync(require('os').tmpdir()+'/yd-chess-'),'--virtual-time-budget=65000','--dump-dom',require('url').pathToFileURL(require('path').resolve('build/chess-test.html')).href],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
assert.equal(out.match(/<title>(.*?)<\/title>/s)?.[1]?.slice(0,350),'PASS');
console.log('PASS');
