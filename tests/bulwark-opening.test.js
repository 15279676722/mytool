const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../bulwark.js'),'utf8').replace(/\r\n/g,'\n').replace('  openPanel();\n})(window);','  w.__test={state,setConfig(value){cfg=normalize(value,catalog(game()).map(x=>x.id));},tick};\n})(window);');
function setup(options={}){
 const calls=[],chosen=[],holds=[],views=[],info={round:1,isDie:false,exp:0,fightStartTime:1,heroInfos:[{uid:1,id:1001,level:1,shapeId:1,pos:0},{uid:2,id:1002,level:1,shapeId:1,pos:1}],posList:[0,1,65536,65537],abilityMap:{}};
 const g={actorModel:{actorID:123},Config:{BulwarkAbilityConfig:{11:{id:11,name:'后羿秒杀',limit:1},10:{id:10,name:'后羿增伤',limit:1},4:{id:4,name:'经验加成',limit:-1}},BulwarkBaseConfig:{maxRow:2,maxCol:2,coinItem:1,refreshCoin:15,gameCost:{id:10300000,count:150}},BulwarkHeroConfig:{1001:{1:{shapeId:1}},1002:{1:{shapeId:1}}},BulwarkShapeConfig:{1:{shape:[[0,0]]}},KnightsLangConfig:{}},OpenBoxModel:{getItemCountById:()=>10000}};
 const m=g.BulwarkModel={info,isInFighting:()=>info.fightStartTime>0,canFreePlay:()=>!options.paid,getunlockGrids:()=>info.posList,getBagHeroInfoList:()=>info.heroInfos.filter(h=>h.pos>=0),getRefreshHeroInfoList:()=>info.heroInfos.filter(h=>h.pos<0),getStagingHeroInfoList:()=>[],
  Rpc(tag,payload,done){calls.push({tag,payload});if(options.rejectEmpty&&tag===14701&&!this.getBagHeroInfoList().length)return done({result:4,error:'no_hero'});if(options.rejectStart&&tag===14700)return done({result:5,error:'closed'});done({result:0});},
  sendHeroChangePosRequest(uids,positions){this.Rpc(14704,{uid:uids[0],newPos:positions[0]},()=>{info.heroInfos.find(h=>h.uid===uids[0]).pos=positions[0];});},
  sendSettleRequest(){this.Rpc(14703,{},()=>{info.round=0;info.isDie=false;info.heroInfos=[];info.posList=[];info.exp=0;info.fightStartTime=0;info.abilityMap={};});},
  sendStartRequest(){this.Rpc(14700,{},()=>{Object.assign(info,{round:1,isDie:false,fightStartTime:0,heroInfos:[{uid:9,id:1001,level:1,shapeId:1,pos:-1}],posList:[0,1,65536,65537],abilityMap:{}});});},
  sendFightStartRequest(){this.Rpc(14701,{},()=>{info.fightStartTime=100;});}
 };
 function makeView(){const v={cls:'BulwarkBattlePanel',clickMaskGr:{visible:false},readyOperate:{updateUnlockTileData(){}},compBagLayer:{heroItemList:[],removeRefreshItem(uid){this.heroItemList=this.heroItemList.filter(n=>n.data.uid!==uid);},initRefreshList(){this.heroItemList=m.getBagHeroInfoList().map(h=>({data:{...h},hero:{heroSpine:{},modelGr:{}}}));}},fallLayer:{refreshList:[],updateRefreshList(){this.refreshList=m.getRefreshHeroInfoList().map(h=>({data:{...h}}));}},game:{result:0,chooseAbilitiyMap:{},pause(){this._isPause=true;},fire:{hold(v){holds.push(v);}},setSpeed(){},entityMgr:{getAliveHeroList:()=>m.getBagHeroInfoList()}},async startFight(){this.game.result=0;},endGame(){this.game=null;},CloseSelf(){this._close=true;}};v.compBagLayer.initRefreshList();views.push(v);return v;}
 let view=makeView();const main={cls:'BulwarkMainPanel',enterBulwarkBattle(){view=makeView();}};views.push(main);
 const w={GameGlobalYDXZ:g,document:{createElement:()=>({style:{},remove(){}}),body:{appendChild(){}}},localStorage:{getItem:()=>null},egret:{MainContext:{instance:{stage:{children:views}}},getQualifiedClassName:n=>n.cls||''}};
 vm.runInNewContext(source,{window:w,console,setTimeout,clearTimeout,Set,Map,Promise,Date});
 const state=w.__test.state;Object.assign(state,{running:true,token:1,mode:'opening',owner:g,actor:'123',opening:{attempt:1,spent:0,missed:false,weakFallback:false,awaitViewUntil:0}});
 w.__test.setConfig({openingTargets:[11,10],openingDiamondLimit:options.budget||0,refreshPerRound:0});
 function selection(ids,level=1){const s={cls:'BulwarkAbilitySelectPanel',_level:level,_game:view.game,abilityList:{dataProvider:{source:ids.map(id=>({id}))}},CloseSelf(){this._close=true;}};s._game.chooseAbility=(level,id)=>{chosen.push({level,id});s._game.chooseAbilitiyMap[level]=id;};views.push(s);return s;}
 return {w,g,m,info,state,calls,chosen,holds,views,selection,get view(){return view;},step:()=>w.YDBulwark.core.tickOpening(g,m,view,1)};
}
(async()=>{
 let h=setup(),select=h.selection([4,11,10]);await h.step();assert.equal(h.state.running,false);assert.equal(h.chosen.length,0);assert(!select._close);assert(select._game._isPause);assert.equal(h.calls.length,0);assert(h.state.action.includes('命中开局目标'));assert.equal(h.holds.at(-1),false);
 h=setup();select=h.selection([4]);await h.step();assert(h.state.running);assert(h.state.opening.missed);assert.equal(h.chosen[0].id,4);assert(select._close);assert.equal(h.calls.length,0);
 await h.step();assert.equal(h.calls.length,0,'never settle an active first battle');
 h.info.round=2;h.info.fightStartTime=0;h.view.game.result=1;
 await h.step();assert.equal(h.m.getBagHeroInfoList().length,1);assert.equal(h.view.compBagLayer.heroItemList.length,1);assert.deepEqual(h.calls.map(c=>c.tag),[14704]);
 await h.step();assert.equal(h.calls.at(-1).tag,14701);assert.equal(h.info.fightStartTime,100);
 h.info.isDie=true;h.info.fightStartTime=0;h.view.clickMaskGr.visible=true;await h.step();assert.equal(h.calls.at(-1).tag,14701,'wait for native end reply/mask');
 h.view.clickMaskGr.visible=false;await h.step();assert.equal(h.calls.at(-1).tag,14703);assert.equal(h.info.round,0);
 await h.step();assert.equal(h.calls.at(-1).tag,14700);assert.equal(h.state.opening.attempt,2);assert.equal(h.state.opening.missed,false);assert.equal(h.state.opening.spent,0);assert(!h.calls.some(c=>[14702,14706].includes(c.tag)),'no fabricated defeat or revive');
 h=setup();h.info.isDie=true;h.info.fightStartTime=0;await h.step();await h.step();assert.deepEqual(h.calls.map(c=>c.tag),[14703,14700],'first-round loss also restarts');
 h=setup({paid:true});h.info.round=0;await assert.rejects(h.step(),/钻石上限不足/);assert.equal(h.calls.length,0);
 h=setup({paid:true,budget:300});h.info.round=0;await h.step();assert.equal(h.state.opening.spent,150);h.info.round=0;await h.step();assert.equal(h.state.opening.spent,300);h.info.round=0;await assert.rejects(h.step(),/钻石上限不足/);assert.equal(h.calls.length,2);
 h=setup({paid:true,budget:150,rejectStart:true});h.info.round=0;await assert.rejects(h.step(),/closed/);assert.equal(h.state.opening.spent,0);
 h=setup({rejectEmpty:true});h.state.opening.missed=true;h.info.round=2;h.info.fightStartTime=0;h.info.heroInfos.forEach(x=>x.pos=-1);h.view.compBagLayer.initRefreshList();
 await h.step();assert.equal(h.m.getBagHeroInfoList().length,1);await h.step();await h.step();assert.equal(h.holds.at(-1),false,'no fire in losing round');assert(!h.calls.some(c=>c.tag===14701&&c.payload.empty),'keep the required single hero');
 h=setup();h.info.round=2;assert.throws(()=>h.w.YDBulwark.core.openingStartCheck(h.m,h.view),/只接管第1关/);h.info.round=1;h.view.game.chooseAbilitiyMap[1]=11;assert.throws(()=>h.w.YDBulwark.core.openingStartCheck(h.m,h.view),/已选择过技能/);
 h=setup();h.g.actorModel.actorID=456;await h.w.__test.tick(1);assert.equal(h.state.running,false);assert.equal(h.calls.length,0);assert(h.state.action.includes('角色已切换'));
 h=setup();h.state.running=false;await h.w.__test.tick(1);assert.equal(h.calls.length,0);
  h=setup();let callback,applied=0;const uncertain={info:{round:0,heroInfos:[],posList:[],fightStartTime:0},Rpc(tag,payload,ok){callback=ok;ok({result:0});},start(){this.Rpc(14700,{},()=>{applied++;});}};
  await assert.rejects(h.w.YDBulwark.core.native(uncertain,{kind:'重开',method:'start',args:[],tag:14700}),/未更新状态/);assert(h.state.unconfirmed);callback({result:0});assert.equal(applied,1,'late/duplicate replies cannot apply twice');
 const c=h.w.YDBulwark.core.normalize({openingTargets:[11,11,999,10],openingDiamondLimit:-1},[11,10,4]);assert.deepEqual(Array.from(c.openingTargets),[11,10]);assert.equal(c.openingDiamondLimit,0);
 console.log('PASS opening reroll: any candidate hit preserves paused selection; miss/first loss/second-round removal; confirmed defeat-settle-restart; minimum-footprint single-hero defeat; free/paid budget; existing-run/stop/account protection; no fake defeat or revive');
})().catch(e=>{console.error(e);process.exitCode=1;});
