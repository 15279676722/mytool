const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const code=require('../scripts/build-android-modes.cjs')();
const w={};vm.runInNewContext(code.slice(0,code.indexOf('if (win.__JQ_AUTOMATION_LOADED__')>0?code.lastIndexOf('(function(win)',code.indexOf('if (win.__JQ_AUTOMATION_LOADED__')):code.length),{window:w,clearTimeout:()=>{},setInterval:()=>0,setTimeout:()=>0,console});
assert(w.YDNativeModes.arena&&w.YDNativeModes.chess&&w.YDNativeModes.ancient&&w.YDNativeModes.sea&&w.YDNativeModes.dragon&&w.YDActivityDraw.execute);
let buttons=[],starts=[],children=[];
const layer={removeChildren(){buttons=[];children=[]},addChild(t){children.push(t)}};
w.egret={TextField:class{}};w.UserInfo={ServerID:9000};w.GameGlobalYDXZ={actorModel:{actorID:5}};
const list=w.createModePanel(w,layer,{},()=>{},(p,text,x,y,b,h,click)=>{const label={text};buttons.push({label,click});assert(y+h<=910);return{label}},name=>starts.push(name),()=>{},()=>true,()=>{},()=>{});
for(const group of [0,1]){
 list(group);const entries=buttons.slice(2);
 assert.equal(entries.length,group?5:6);
 for(const e of entries){
   e.click();assert(buttons.some(b=>b.label.text.startsWith('开始 · ')),e.label.text);
   assert.equal(starts.length,0);buttons[0].click();
 }
}
assert.equal(w.YDNativeModes.arena.towerDefaults.join(','),'斯巴达,敖丙,尼德霍格');
w.GameGlobalYDXZ.Config={TowerDefenseHeroConfig:{1:{name:'阿波罗',quality:7},2:{name:'阿波罗',quality:6}}};
list(1);buttons.find(b=>b.label.text.startsWith('双塔奇兵')).click();
assert(buttons.some(b=>b.label.text==='目标人口 · 3'));
assert.equal(buttons.filter(b=>b.label.text==='阿波罗').length,1);
buttons.find(b=>b.label.text==='阿波罗').click();
assert(buttons.some(b=>b.label.text==='✓ 阿波罗'));
buttons.find(b=>b.label.text==='恢复默认三核').click();
assert.equal(buttons.filter(b=>b.label.text.startsWith('✓ ')).length,3);
const base=fs.readFileSync('android/app-base.js','utf8');assert(base.includes('全分类礼包')&&base.includes('当前版本暂无自动化功能'));
for(const mode of ['crossSports','cardWar','autoChess','defenceTower','minionTower']){
 const context={window:{},clearTimeout:()=>{},setInterval:()=>0,setTimeout:()=>0,console};
 vm.runInNewContext(code.slice(0,code.lastIndexOf('(function(win)',code.indexOf('if (win.__JQ_AUTOMATION_LOADED__'))),context);
 const a=context.window.YDNativeModes.arena;
 a.start({mode,maxGames:1});a.stop('测试停止');assert(!a.status().running);
}
console.log('11 mode panels and navigation PASS');

list(1);buttons.find(b=>b.label.text.startsWith('群雄天梯')).click();
const cw=w.YDNativeModes.arena;
assert.ok(buttons.some(b=>b.label.text==='魏国法术流 V2 · 开'));
assert.ok(buttons.some(b=>b.label.text==='落牌统计 · 开'));
const report=cw.cardWarReport();
report.samples.push({mode:'魏V2',otherCamp:1,win:true,delta:2,rounds:[{turn:1,actual:[],predicted:[],plan:'防法正第1行'}]});
buttons.find(b=>b.label.text.includes('逐局战绩与回合')).click();
assert(children.some(c=>c.text.includes('魏V2 对 蜀')&&c.text.includes('100.0%')));
let exported;
w.RuntimeUtil={copyToClipboard(raw){exported=JSON.parse(raw);return true}};
buttons.find(b=>b.label.text.includes('复制最近5局')).click();
assert.equal(exported.samples[0].delta,2);
buttons.find(b=>b.label.text.includes('+2分')).click();
buttons.find(b=>b.label.text.includes('复制本局')).click();
assert.equal(exported.delta,2);
assert(children.some(c=>c.text.includes('防法正第1行')));
buttons[0].click();
buttons.find(b=>b.label.text==='清空战绩及采样').click();
assert.equal(cw.cardWarReport().samples.length,1);
buttons.find(b=>b.label.text.startsWith('确认清空')).click();
assert.equal(cw.cardWarReport().samples.length,0);
console.log('PASS Android Wei V2 summary, match detail and reset');
