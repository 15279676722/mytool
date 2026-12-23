const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('fleet-launcher/launcher.js','utf8');
function section(a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)}
const url='https://raw.example/mytool-dist/master/starter_loader.js';
const fixture='window.YDStarter={getFleetSnapshot(){return {running:false}},executeFleetCommand(){return {ok:true}},checkFleetZone(){}};'+ ' '.repeat(51000);
const loader=(n,c)=>'const runtimeToken="fixture";const loaderVersion="'+n+'";const commit="'+c.repeat(40)+'";';
const instances=new Map(),pages={},local={commit:'local67',loaderVersion:'202612151946',protectedCode:fixture,runtimeToken:'fixture'};
const ctx={require,Buffer,localStarter:local,cachedBundle:null,DEFAULT_LOADER_URLS:[url],MIN_STARTER_BUNDLE:local,
  config:{loaderUrl:url,accounts:[],fleetLite:true},instances,accountWindowRunning:id=>instances.has(id),
  reconnecting:new Set(),restartAllInProgress:false,restartCheckPending:false,reconnectExistingWindows:async()=>{},checkZone:async a=>{if(a.id==='blocked')throw Error('区服未授权')},syncRecruitCaps:async()=>{}};
let mode='normal',downloads=0;
ctx.fetchText=async u=>{
 if(mode==='offline')throw Error('offline');
 if(u.includes('starter.protected.js')){downloads++;return mode==='bad'?'<html>'.repeat(10000):fixture;}
 if(mode==='limited'){
   if(u.includes('api.github'))throw Error('HTTP 403');
   if(u.includes('info/refs'))return 'd'.repeat(40)+' refs/heads/master\n';
   if(u.includes('d'.repeat(40)))return loader(202612152100,'b');
 }
 if(u.includes('api.github'))return JSON.stringify({content:Buffer.from(loader(mode==='old'?202612111111:202612152100,'b')).toString('base64')});
 return loader(202612131305,'a');
};
vm.createContext(ctx);
vm.runInContext('const bundleLoads=new Map();'+section('function checkStartupScript(','// Lightweight CDP client')+section('function pageScriptInfo()','async function attachAndInject(')+';this.job=()=>scriptUpdate;',ctx);
function add(id,version){
 const acc={id};ctx.config.accounts.push(acc);if(id==='closed')return;
 const api={getFleetSnapshot:()=>({specialist:{running:id==='busy'}})};
 const page=vm.createContext({window:{YDStarter:api,__YD_STARTER_LOADER_VERSION__:version},document:{getElementById:()=>null}});
 pages[id]=page;
 instances.set(id,{acc,cdp:{connected:true,evalJson:async expr=>vm.runInContext(expr,page)}});
}
(async()=>{
 assert(ctx.scriptTime('202612152100')>ctx.scriptTime('20261214235959'));
 assert.equal(ctx.scriptTime('202612152100-label'),ctx.scriptTime('20261215210000'));
 for(const test of ['offline','bad','old','limited','normal']){
   mode=test;downloads=0;ctx.cachedBundle=null;
   const pending=ctx.checkStartupScript();
   assert.equal(ctx.job().checking,true);
   const packs=await Promise.all([pending,...Array.from({length:9},()=>ctx.getBundle(url))]);
   assert.ok(packs.every(pack=>pack===packs[0]));
   assert.equal(packs[0].loaderVersion,['normal','limited'].includes(test)?'202612152100':local.loaderVersion);
   assert.equal(ctx.job().checking,false);
   if(test==='normal')assert.equal(downloads,3); // startup races three mirrors once
 }
 ctx.cachedBundle=null;
 add('one','202612111000');add('two',undefined);add('busy','202612111000');add('blocked','202612111000');add('same','202612152100');add('ahead','202612162100');add('closed');
 mode='offline';await ctx.beginScriptUpdate();assert.match(ctx.job().message,/未获得有效/);
 mode='bad';await ctx.beginScriptUpdate();assert.match(ctx.job().message,/未完成/);assert.equal(ctx.cachedBundle,null);
 mode='old';const pack=await ctx.loadBundle(url,true,true);assert.equal(pack.commit,'local67');
 mode='normal';downloads=0;
 const work=ctx.beginScriptUpdate();assert.equal(ctx.beginScriptUpdate(),undefined);await work;
 const r=ctx.job().results;
 assert.equal(downloads,4);assert.equal(r.one,'已重注');assert.equal(r.two,'已重注');assert.match(r.busy,/专项/);assert.match(r.blocked,/未授权/);assert.equal(r.same,'版本一致');assert.equal(r.ahead,'页签较新，保留');assert(!r.closed);
 assert.equal(instances.get('one').scriptInfo.version,'202612152100');
 assert.equal(pages.busy.window.__YD_STARTER_LOADER_VERSION__,'202612111000');
 assert.throws(()=>vm.runInContext(ctx.scriptInstaller({...local,protectedCode:'void 0;'}),pages.two),/未初始化/);
 mode='old';assert.equal((await ctx.loadBundle(url,true,true)).loaderVersion,'202612152100');
 console.log('PASS · versions, invalid bundle, offline, batch update, per-tab verification and exclusions');
})().catch(e=>{console.error(e);process.exitCode=1});
