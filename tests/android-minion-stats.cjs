const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const moduleText=process.argv[2]?require('node:zlib').gunzipSync(fs.readFileSync(process.argv[2]).subarray(16,-384)).toString():require('../scripts/build-android-modes.cjs')();
const store=new Map();
function fixture(){
  const stage={$children:[]},timers=[];
  const w={__JQ_AUTOMATION_LOADED__:true,UserInfo:{ServerID:9000},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    MinionBattleDataMgr:{ins:()=>({enemyInfo:{name:'测试对手',dbid:88,point:1420},getCampPower:c=>c===2?1850:1620})},
    egret:{TextField:class{},MainContext:{instance:{stage}},getQualifiedClassName:n=>n.name},
    GameGlobalYDXZ:{actorModel:{actorID:5},MinionModel:{sendMinionTowerStart(){stage.$children=[{name:'MinionBattleMatchingPanel'}]}}}};
  vm.runInNewContext(moduleText,{window:w,console,clearTimeout(){},setInterval(){},setTimeout(fn,ms){timers.push({fn,ms})}});
  const a=w.YDNativeModes.arena;
  let buttons=[],labels=[],finished;
  const layer={removeChildren(){buttons=[];labels=[]},addChild(t){labels.push(t)}};
  const list=w.createModePanel(w,layer,{},()=>{},(p,text,x,y,b,h,click)=>{
    const label={text};buttons.push({label,click});return {label};
  },(name,fn)=>{finished=fn(1)},()=>{},()=>true,()=>{},()=>{});
  const click=t=>{const b=buttons.find(b=>b.label.text.startsWith(t));assert(b,t);b.click()};
  const next=async ms=>{
    const i=timers.findIndex(t=>t.ms===ms);assert(i>=0,ms+' '+a.status().action);
    timers.splice(i,1)[0].fn();await new Promise(r=>setImmediate(r));
  };
  list(1);click('战宠塔防');
  async function play(win,delta){
    stage.$children=[{name:'MinionEntrancePanel'}];click('开始 · ');
    await next(1800);await next(180);assert(a.status().running);
    stage.$children=[{name:'MinionBattlePanel'}];await next(180);
    stage.$children=[];await next(180);assert(a.status().running);
    stage.$children=[{name:'MinionBattleEndPanel',_isWin:win,playerScore:{data:{cvalue:100,fvalue:delta}},onCloseClick(){}}];
    const n=a.minionStats().finished;await next(180);await next(700);await next(180);
    assert.equal(a.minionStats().finished,n+1);
    stage.$children=[];await next(180);await next(350);await finished;
    assert(!a.status().running);
  }
  return {a,play,click,text:()=>labels.map(t=>t.text).join(' ')};
}
(async()=>{
  const f=fixture();
  await f.play(true,12);assert.match(f.text(),/100\.0%/);assert.match(f.text(),/\+12分/);
  await f.play(false,-5);assert.match(f.text(),/50\.0%/);assert.match(f.text(),/-5分/);
  await f.play(false,0);assert.match(f.text(),/33\.3%/);
  const again=fixture();again.click('逐局战绩');
  assert.match(again.text(),/共 3 局/);assert.match(again.text(),/100 → 112/);
  assert.match(again.text(),/100 → 95/);assert.match(again.text(),/负   0分/);assert.match(again.text(),/对手：测试对手 · 1420分 · 战力1850\/我1620/);
  again.click('清零战绩');again.click('确认清零');
  assert.equal(again.a.minionStats().finished,0);assert.equal(fixture().a.minionStats().records.length,0);
  console.log('PASS Android final match, duplicate result, live rate, +/-/zero, history and reset');
})()
