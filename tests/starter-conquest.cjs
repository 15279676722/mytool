const fs=require('fs'),assert=require('assert/strict'),s=fs.readFileSync('starter.js','utf8');
function fn(n){let i=s.indexOf('  function '+n+'(');return s.slice(i,s.indexOf('\n  }',i)+4)}
let taps=0,entered=0,closed=0,views={},state={};
const deps={warlordPrep:state,gameViewShown:k=>!!views[k],gameView:k=>views[k],gameViewManager:()=>({open:()=>{entered++;views.CardWarBattleMainPanel={}}}),window:{egret:{getDefinitionByName:()=>true}},setStatus:()=>{},dispatchGameTap:b=>{taps++;return true},stepWarlordCardGrowth:()=>'idle'};
const [prep,watch]=Function(...Object.keys(deps),'let matchWatch=null;'+fn('prepareWarlordConquest')+fn('handleConquestMatch')+';return [prepareWarlordConquest,handleConquestMatch]')(...Object.values(deps));
views.OpenBoxComfimTipWin={desLabel:{text:'确认购买？'}};prep(1);assert.equal(taps,0);delete views.OpenBoxComfimTipWin;views.CardWarLineupPanel={optimizeBtn:{}};prep(2);assert(!state.optimized);views.OpenBoxComfimTipWin={desLabel:{text:'是否确认一键优化当前卡组？'},comfinBtn:{}};prep(3);prep(4);assert.equal(taps,2);delete views.OpenBoxComfimTipWin;prep(5);assert(state.optimized);
views.CardWarMatchedPanel={stage:{},_frame:0,vsSpine:{visible:false},CloseSelf(){closed++}};watch(10);watch(15000);assert.equal(entered,0);watch(15011);watch(40000);assert.deepEqual([entered,closed],[1,1]);
assert(s.includes('"claim_mails", "mall_daily_free", "camp_war"')&&!s.includes('["三军",runCampStartup]'));console.log("campaign daily, confirmation and match timeout PASS")
