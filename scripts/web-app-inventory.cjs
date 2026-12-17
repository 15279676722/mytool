// Read-only source scan. Never execute a game script or read profile/config secrets.
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const acorn=require('../build/node_modules/acorn');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/web-app');
const read=f=>fs.readFileSync(path.resolve(root,f),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const write=(f,v)=>fs.writeFileSync(path.join(out,f),v);
const android=process.env.YD_OVERLAY||'../../安卓/automation-overlay';
const dist='../mytool-dist/';
const web=read('console.js'),starter=read('starter.js'),fleet=read('fleet-launcher/launcher.js'),mobile=read(android+'/jq_automation.js');
const appShell=read(android+'/hotfix/Overlay.java');
const loader=read(dist+'loader.js'),sl=read(dist+'starter_loader.js'),fc=read(dist+'feature_control.js');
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
const tasks=ast(starter,'DAILY_TASK_CATALOG').elements;
const daily=lit(ast(starter,'dailyChecks'));
const phases=[['preOrder','前置'],['parallelEventIds','活动并行'],['midOrder','兑换开箱'],['parallelGrowthPipelines','养成'],['finalOrder','收尾']];
const order=new Map();
for(const [name,label] of phases){
  const src=starter.slice(starter.indexOf('function runSelectedDailyTasks('));
  lit(ast(src,name)).forEach((record,i)=>[record].flat().forEach((id,j)=>{
    if(!order.has(id))order.set(id,[]);
    order.get(id).push(label+(i+1)+(Array.isArray(record)&&record.length>1?'·第'+(j+1)+'步':''));
  }));
}
const labels={free:'免费与联盟',growth:'养成与扫荡',events:'核心活动',voucher:'代金与幻铠',exchange:'兑换与折扣',mall:'商城与特权'};
const rows=[],seen=new Set();
const headers=['范围','模块','功能 ID','功能','Web 行为与配置','安卓版现状','迁移阶段','主要风险','验收条件','源码入口','开关或日常设置','每日统计'];
function add(...values){
  assert(values.length===headers.length&&values.every(v=>typeof v==='string'&&v.length>0),JSON.stringify(values));
  assert(!seen.has(values[2]),values[2]);seen.add(values[2]);rows.push(values);
}
const lines=str=>str.trim().split('\n').map(v=>v.split('|'));
const webRules=new Map(lines(read('docs/web-app/web-mapping.txt')).map(([key,...rest])=>[key,rest]));
const files={dragonTD:'dragontd.js',bulwark:'bulwark.js',chess:'chess-runner.js',eggDraw:'activity-draw.js',moonDraw:'activity-draw.js',homeAuto:'home-runner.js',petGrowth:'pet-growth.js + pet-growth-panel.js'};
function entry(group,key,name,note){
  assert(webRules.has(key),'Missing '+key);
  const [title,status,phase,risk,accept,extra]=webRules.get(key);webRules.delete(key);
  const file=files[key]||(key.startsWith('arena')?'arena_pvp.js':'');
  const base=web.indexOf('var FEATURES =');
  const offset=key==='giftPanel'?web.indexOf('function giftAccess('):key==='eggDraw'?web.indexOf('draw:52',base):key==='moonDraw'?web.indexOf('draw:57',base):web.indexOf('"'+key+'"',base);
  const source='console.js:'+line(web,offset)+(file?' → '+file:'');
  add('跃动控制台',group,key,title||name,extra||note||name,status,phase,risk,accept,source,controls[key]||key,'—');
}
for(const g of features){
  if(g.activities)for(const a of g.activities)entry(g.name,a.draw?({52:'eggDraw',57:'moonDraw'})[a.draw]:a.buttons[0].key,a.name,a.note);
  else for(const b of g.buttons)entry(g.name,b.key,b.text,b.note||g.note);
}
entry('授权入口','giftPanel','礼包中心','分类、名称、物品、价格与状态筛选，选择数量，批量购买。');
assert.equal(webRules.size,0,'stale mapping');
const webCount=rows.length;
const taskRules=new Map(lines(read('docs/web-app/daily-checks.txt')).map(([key,...rest])=>[key,rest]));
for(const n of tasks){
  const t=lit(n),key=t.id,tracked=daily[key]||'—';
  assert(order.has(key)&&taskRules.has(key),key);
  const [risk,accept,details]=taskRules.get(key);taskRules.delete(key);
  const opt=[order.get(key).join('、'),t.configBtn?'配置 '+t.configBtn:'',t.costTag].filter(Boolean).join(' · ');
  add('起号日常',labels[t.group],key,t.title,details||t.desc,'待接入日常调度','P4',risk,accept,'starter.js:'+line(starter,n.start),opt,tracked);
}
assert.equal(taskRules.size,0);
assert.equal(order.size,tasks.length);
assert(Object.keys(daily).every(k=>order.has(k)));
for(const [area,group,id,name,desc,status,phase,risk,accept,source] of lines(read('docs/web-app/platform.txt'))){
  const [f,anchor]=source.split('#'),text=read(f);
  assert(text.includes(anchor),source);
  add(area,group,id,name,desc,status,phase,risk,accept,f+':'+line(text,text.indexOf(anchor))+' · '+anchor,'—','—');
}
const plan=read('docs/web-app/迁移方案.md');
const kinds=[...new Set(rows.map(r=>r[0]))];
const counts=kinds.map(k=>[k,rows.filter(r=>r[0]===k).length]);
const fileSet=['console','bulwark','dragontd','arena_pvp','starter'];
// Measure pinned bytes, not a possibly newer unpinned build in the working directory.
const pinFor=f=>f==='console'?loader.match(/const base = '.*\/([0-9a-f]{40})'/)[1]:
  f==='starter'?sl.match(/const commit = "([a-f0-9]{40})"/)[1]:
  web.match(new RegExp('([a-f0-9]{40})/'+f+'[.]protected[.]js'))[1];
const combo=Buffer.concat(fileSet.map(f=>require('node:child_process').execFileSync('git',
  ['show',pinFor(f)+':'+f+'.protected.js'],{cwd:path.resolve(root,dist),maxBuffer:4194304})));
const appData=fs.readFileSync(path.resolve(root,dist+'android/assistant.jqa'));
const info={
  webBuild:web.match(/__YD_RUNTIME_BUILD__="(.+?)"/)[1],
  runtime:pinFor('console').slice(0,7),
  policy:fc.match(/controlVersion: (\d+)/)[1],
  zones:JSON.parse(fc.match(/allowedServerIds:\s*(\[[\d, ]+\])/)[1]),
  fleet:fleet.match(/便携版 (v\d+)/)[1],
  starter:sl.match(/const loaderVersion = "(\d+)"/)[1],
  pin:sl.match(/const commit = "(.+?)"/)[1].slice(0,7),
  android:appData.toString('ascii',4,16),
  size:combo.length,gzip:zlib.gzipSync(combo).length
};
for(const [k,v] of Object.entries(info)){
  const expected=Array.isArray(v)?JSON.stringify(v):v.toLocaleString('en-US');
  assert(plan.includes(expected),'Please review baseline '+k+' '+expected);
}
assert.equal(appData.toString('ascii',0,4),'JQA1');
assert(appShell.includes('bytes.length>1048576')&&appShell.includes('4194304'));
assert.deepEqual([features.length,webCount,tasks.length,Object.keys(daily).length,legacy.length,legacy.filter(x=>!x.disabled).length,rows.length],[12,41,62,15,11,9,152]);
assert.deepEqual(Array.from({length:7},(_,i)=>rows.filter(r=>r[6]==='P'+i).length),[5,5,28,11,75,12,16]);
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
const cards=counts.map(([name,n])=>'<button data-area="'+name+'"><strong>'+n+'</strong>'+name+'</button>').join('');
const table=rows.map((r,i)=>{
 const [area,g,id,title,desc,status,phase,risk,check,src,setting,report]=r.map(escape);
 return '<tr data-i="'+i+'"><td><span class="badge">'+phase+'</span> '+area+'<small>'+g+'</small></td>'+
 '<td><b>'+title+'</b><code>'+id+'</code><p>'+desc+'</p><small>'+setting+(report==='—'?'':' · 日报计入「'+report+'」')+'</small></td>'+
 '<td>'+status+'<p class="risk">'+risk+'</p></td><td>'+check+'<small>'+src+'</small></td></tr>';
}).join('\n');
let html=read('docs/web-app/template.html');
for(const [key,value] of Object.entries({
  nav:chapters.map(([title],i)=>'<a href="#s'+i+'">'+escape(title)+'</a>').join(''),
  plan:chapters.map(chapter).join('\n'),cards,table,areas:options(0),phases:options(6),risks:options(7),
  data:JSON.stringify(rows).replaceAll('<','\\u003c')
})){
  assert(html.includes('@@'+key+'@@'));html=html.replace('@@'+key+'@@',()=>value);
}
assert(!html.includes('@@'));
write('功能清单.csv','\ufeff'+csv+'\r\n');
write('全功能迁移.html',html);
console.log(info,counts,'Daily audits',Object.keys(daily).length);
