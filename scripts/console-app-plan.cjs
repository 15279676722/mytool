// Read-only source scan. Never execute a game script or read profile/config secrets.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const acorn=require('../build/node_modules/acorn');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/console-app');
const read=f=>fs.readFileSync(path.resolve(root,f),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const write=(f,v)=>fs.writeFileSync(path.join(out,f),v);
const android=process.env.YD_OVERLAY||'../../安卓/automation-overlay';
const web=read('console.js'),mobile=read(android+'/jq_automation.js');
function line(src,at){assert(at>=0);return src.slice(0,at).split('\n').length}
function lit(node){
  if(node.type==='Literal')return node.value;
  if(node.type==='ArrayExpression')return node.elements.map(lit);
  if(node.type==='ObjectExpression')return Object.fromEntries(node.properties.map(p=>[p.key.name??p.key.value,lit(p.value)]));
  if(node.type==='BinaryExpression'&&node.operator==='+')return lit(node.left)+lit(node.right);
  return undefined;
}
function ast(src,name){
  const m=new RegExp('\\b(?:var|const|let)\\s+'+name+'\\s*=\\s*').exec(src);
  assert(m,name);return acorn.parseExpressionAt(src,m.index+m[0].length,{ecmaVersion:'latest'});
}
const features=lit(ast(web,'FEATURES')),legacy=lit(ast(mobile,'FEATURES'));
const controls=lit(ast(web,'FEATURE_KEYS'));

const plan=read('docs/console-app/迁移方案.md');
const batches={
 'A · 首测':['spellCheck','redeemCodes','chestExchange','equipRefine','equipRefineLimit'],
 'B · 养成':['spellUpgrade','spellUpgradeAvg','homeAuto','petGrowth','petSkill','gemPanel','soulOneClick','soul',
   'einherjarRefine','einherjarColorRefine','chest','chestSpeed','chestReplaceThreshold','chestPriorityConfig',
   'chestSupremeAttr','equipRefineRecycle','artifact','artifactRetainConfig','artifactCompose','partnerTrain'],
 'C · 商店与活动':['norm','gold','secretDiceSpeed','secretClaim','secretPurchase','secret648Gift','meritShop','giftPanel','starWish','eggDraw','moonDraw'],
 'D · 实时玩法':['chess','dragonTD','bulwark','arenaCrossSports','arenaCardWar','arenaAutoChess','arenaDefenceTower','arenaMinionTower']
};
const headers=['分类','迁移批次','功能 ID','功能','Web 行为与配置','安卓现状','安卓旧菜单','主要风险','验收条件','源码入口','网页开关键'];
const rows=[],seen=new Set();
const lines=str=>str.trim().split('\n').map(v=>v.split('|'));
const webRules=new Map(lines(read('docs/web-app/web-mapping.txt')).map(([key,...rest])=>[key,rest]));
const files={dragonTD:'dragontd.js',bulwark:'bulwark.js',chess:'chess-runner.js',eggDraw:'activity-draw.js',moonDraw:'activity-draw.js',homeAuto:'home-runner.js',petGrowth:'pet-growth.js + pet-growth-panel.js'};

// The earlier inventory supplies the descriptions for unchanged actions, not the batch assignment.
webRules.set('spellCheck',['法术 · 检测缺口','新接入','','只读','模拟两种法术各缺 1 张，只有一个单选包时不得报足够。全程零写入。']);
webRules.set('spellUpgrade',['法术 · 一键满级','新接入','','不可逆','随机包使用后重算。不能精确满足每种目标时保留自选包，列出各目标缺口。']);
webRules.set('spellUpgradeAvg',['法术 · 平均升级','新接入','','不可逆','确认后从低星低级开始，未确认不开包，无法分配的余量保留并显示原因。']);
webRules.get('einherjarColorRefine')[4]='按本页主属性下限与可选主副属性数量筛选，保留命中结果。';
webRules.get('meritShop')[4]='核对功勋余额、限购和实际到账。未确认上一笔时不重复扣款。';
webRules.get('chestExchange')[4]='兑换量取服务器可用量、库存和当日剩余额度最小值。神石未到账不精炼，零额度不提交。';
webRules.get('equipRefine')[5]='按最低精炼星级优先，达到次数上限或神石用完时停止。';
webRules.get('spellUpgradeAvg')[5]='确认后开随机包和自选包，按星级与等级从低到高升级，单个法术不超上限。';
webRules.get('spellUpgrade')[5]='先开随机包，重算缺口。够全部升满才使用自选包，不够则保留。';
const active=new Set(legacy.filter(g=>!g.disabled&&g.actions.length).map(g=>g.name));
function entry(group,key,name,note){
  assert(webRules.has(key),'Missing or duplicated action '+key);
  const [title,status,,risk,accept,extra]=webRules.get(key);webRules.delete(key);
  const phases=Object.keys(batches).filter(b=>batches[b].includes(key));
  assert.equal(phases.length,1,key);
  const oldMenu=key==='meritShop'||group==='开箱'?'宝箱':key==='giftPanel'?'礼包':group;
  const old=status==='新接入'?'—':oldMenu;
  assert(old==='—'||active.has(old),key+' requires a review of the Android menu');
  const file=files[key]||(key.startsWith('arena')?'arena_pvp.js':'');
  const base=web.indexOf('var FEATURES =');
  const offset=key==='giftPanel'?web.indexOf('function giftAccess('):key==='eggDraw'?web.indexOf('draw:52',base):key==='moonDraw'?web.indexOf('draw:57',base):web.indexOf('"'+key+'"',base);
  const source='console.js:'+line(web,offset)+(file?' → '+file:'');

  const row=[group,phases[0],key,title||name,extra||note||name,status,old,risk,accept,source,key==='chestExchange'?controls[key]+' + '+controls.equipRefine:controls[key]||key];
  assert(row.length===headers.length&&row.every(v=>typeof v==='string'&&v.length>0),JSON.stringify(row));
  assert(!seen.has(key));seen.add(key);rows.push(row.map(v=>v.replaceAll('；','。')));
}
for(const group of features){
  for(const a of group.activities||[group]){
    if(a.draw)entry(group.name,({52:'eggDraw',57:'moonDraw'})[a.draw],a.name,a.note);
    for(const b of a.buttons)entry(group.name,b.key,b.text,b.note||a.note);
  }
}
entry('受限礼包中心','giftPanel','礼包中心','分类、检索、价格和状态筛选、数量、限购与购买回执。保留仅指定电脑可用的限制。');
assert.equal(webRules.size,0,'stale mapping');
assert.deepEqual([features.length,rows.length,legacy.length,active.size],[12,44,11,9]);
const counts=Object.keys(batches).map(b=>[b,rows.filter(r=>r[1]===b).length]);
assert.deepEqual(counts.map(pair=>pair[1]),[5,20,11,8]);
for(const [k,n] of [...counts,...[...new Set(rows.map(r=>r[0]))].map(g=>[g,rows.filter(r=>r[0]===g).length])]){
  assert(plan.includes('|'+k+'|'+n+'|'),'Review plan for '+k);
}
rows.sort((a,b)=>a[1].charCodeAt(0)-b[1].charCodeAt(0));
const csvCell=v=>'"'+(/^[=+\-@]/.test(v)?"'":"")+v.replaceAll('"','""')+'"';
const csv=[[...headers,'验收状态','测试版本','证据或问题'],...rows.map(r=>[...r,'未验收','',''])].map(r=>r.map(csvCell).join(',')).join('\r\n');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const inline=s=>escape(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const chapters=plan.trim().split(/^## /m).slice(1).map(s=>s.trim().split('\n'));
function chapter([name,...body],i){
  let html='<section class="chapter" id="s'+i+'"><h2>'+escape(name)+'</h2>',table=false;
  for(const l of [...body,'']){
    if(l.startsWith('|')){
      if(l.startsWith('|---'))continue;
      const tag=table?'td':'th';
      if(!table){html+='<div class="scroll"><table>';table=true}
      html+='<tr>'+l.slice(1,-1).split('|').map(t=>'<'+tag+'>'+inline(t)+'</'+tag+'>').join('')+'</tr>';
    }else{
      if(table){html+='</table></div>';table=false}
      if(l.trim())html+='<p>'+inline(l)+'</p>';
    }
  }
  return html+'</section>';
}
const options=i=>[...new Set(rows.map(r=>r[i]))].sort().map(v=>'<option>'+escape(v)+'</option>').join('');
const cards=counts.map(([name,n])=>'<button data-phase="'+escape(name)+'"><strong>'+n+' 项</strong>'+escape(name)+'</button>').join('');
const table=rows.map((r,i)=>{
 const [group,phase,id,title,desc,status,old,risk,check,src,setting]=r.map(escape);
 return '<tr data-i="'+i+'"><td><span class="badge">'+phase+'</span><small>'+group+'</small></td>'+
 '<td><b>'+title+'</b><code>'+id+'</code><p>'+desc+'</p><small>开关 · '+setting+'</small></td>'+
 '<td>'+status+(old==='—'?'':'<small>原菜单 · '+old+'</small>')+'<p class="risk">'+risk+'</p></td><td>'+check+'<small>'+src+'</small></td></tr>';
}).join('\n');
let html=read('docs/console-app/template.html');
for(const [key,value] of Object.entries({
  nav:chapters.map(([title],i)=>'<a href="#s'+i+'">'+escape(title)+'</a>').join(''),
  plan:chapters.map(chapter).join('\n'),cards,table,areas:options(0),phases:options(1),headers:JSON.stringify(headers),risks:options(7),
  data:JSON.stringify(rows).replaceAll('<','\\u003c')
})){
  assert(html.includes('@@'+key+'@@'));html=html.replace('@@'+key+'@@',()=>value);
}
assert(!html.includes('@@'));
write('功能清单.csv','\ufeff'+csv+'\r\n');
write('跃动控制台迁移.html',html);
console.log('Console migration plan',counts,rows.length+' actions');
