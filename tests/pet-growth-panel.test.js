const fs=require('fs'),http=require('http'),os=require('os'),path=require('path'),cp=require('child_process'),assert=require('assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'..'),profile=fs.mkdtempSync(path.join(os.tmpdir(),'yd-pet-ui-'));
 const html='<!doctype html><meta charset="utf-8"><body style="background:#0d1712;margin:24px"><div id="content" style="width:420px"></div><script>window.GameGlobalYDXZ={actorModel:{actorID:123},Config:{KnightsWarcraftConfig:{800:{quality:8,star:0,type:1,name:"雷神"},900:{quality:9,star:0,type:1,name:"九霄雷神"}},KnightsLangConfig:{}},OpenBoxModel:{getItemCountById:function(){return 0}},PetModel:{petList:[{uid:1,id:800,enhanceLv:20,swallowLv:1},{uid:2,id:800,enhanceLv:0,swallowLv:1},{uid:3,id:900,enhanceLv:25,swallowLv:10,lock:true}],getPetByUid:function(uid){return this.petList.find(p=>p.uid===uid)},getKnightsWarcraftEnhanceConfig:function(){return null},checkIsAssist:function(){return false}}};window.UserInfo={ServerID:9};window.running=false;window.errors=[];window.onerror=function(e){errors.push(e)};</script><script src="/engine"></script><script src="/panel"></script><script>window.p=YDPetGrowthPanel(document.getElementById("content"),{alive:()=>running,running:()=>running,start:()=>{running=true;return true},stop:()=>{running=false},finish:()=>{running=false},log:()=>{}});</script>';
 const srv=http.createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/'?'text/html;charset=utf-8':'text/javascript;charset=utf-8');res.end(req.url==='/engine'?fs.readFileSync(path.join(root,'pet-growth.js')):req.url==='/panel'?fs.readFileSync(path.join(root,'pet-growth-panel.js')):html);}).listen(0,'127.0.0.1');await new Promise(r=>srv.once('listening',r));
 const chrome=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=19336','--user-data-dir='+profile,'--window-size=640,1600','http://127.0.0.1:'+srv.address().port],{stdio:'ignore',windowsHide:true});
 let ws;try{
  let pages;for(let i=0;i<40;i++){try{pages=await(await fetch('http://127.0.0.1:19336/json/list')).json();if(pages.find(p=>p.type==='page'))break;}catch{}await new Promise(r=>setTimeout(r,100));}
  ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0,pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};const call=(method,params={})=>new Promise(r=>{const n=++id;pending.set(n,r);ws.send(JSON.stringify({id:n,method,params}));});const run=async(expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value;};
  await new Promise(r=>setTimeout(r,300));
  let s=await run('({errors,targets:p.querySelectorAll("[data-target]").length,packs:p.querySelectorAll("[data-pack-id]").length,buy:p.querySelector("[data-buy]").checked,budget:p.querySelector("[data-budget]").value,locked:p.querySelector("[data-material][value=\\"3\\"]").disabled})');
  assert.deepEqual(s.errors,[]);assert.equal(s.targets,3);assert.equal(s.packs,4);assert.equal(s.buy,false);assert.equal(s.budget,'0');assert(s.locked);
  assert(await run('(function(){var c=p.querySelector("[data-target][value=\\"1\\"]");c.click();return p.querySelector("[data-material][value=\\"1\\"]").disabled})()'));
  await run('p.querySelector("[data-target][value=\\"1\\"]").click();p.querySelector("[data-target][value=\\"3\\"]").click();p.querySelector("[data-start]").click()');
  await new Promise(r=>setTimeout(r,100));assert((await run('p.querySelector("[data-status]").textContent')).includes('本轮结束：完成 1/1'));
  await run('p.querySelector("[data-material][value=\\"2\\"]").click();p.querySelector("[data-refresh]").click()');assert(await run('p.querySelector("[data-material][value=\\"2\\"]").checked'));
  await run(`(()=>{
    const g=GameGlobalYDXZ;window.payCalls=[];window.applied=0;window.ore=0;
    class Recharge {static applyVoucherPayResult(paid,id,count){if(this!==Recharge)throw Error('wrong static receiver');window.applied++;window.ore+=100;}}
    g.RechargeModel=new Recharge();UserInfo.openId='mock-user';window.VOUCHER_API='/mock-only';
    window.fetch=async(url,options)=>{const b=JSON.parse(options.body);payCalls.push(b);return {json:async()=>({ok:true,data:{payId:b.payId,count:1,cost:328,playerId:'123'}})};};
    g.OpenBoxModel.getItemCountById=id=>id===304000000?window.ore:0;
    g.PetModel.getKnightsWarcraftEnhanceConfig=(pet,lv)=>lv<25?{cost:[{id:304000000,count:1}],material:{}}:null;
    g.PetModel.Rpc=(tag,data,done)=>done({result:0,warcraft:{...g.PetModel.getPetByUid(data.uid),enhanceLv:25}});
    g.PetModel.sendUpgrade=function(uid,cost){this.Rpc(11420,{uid,cost},reply=>{Object.assign(this.getPetByUid(uid),reply.warcraft);window.ore--;});};
    g.PetModel.petList[2].enhanceLv=24;
    p.querySelector('[data-buy]').checked=true;p.querySelector('[data-budget]').value=328;
    p.querySelector('[data-pack-id="400043"] input[type=checkbox]').checked=true;
    p.querySelector('[data-start]').click();
  })()`);
  await new Promise(r=>setTimeout(r,850));
  s=await run('({count:payCalls.length,applied,level:GameGlobalYDXZ.PetModel.petList[2].enhanceLv,status:p.querySelector("[data-status]").textContent,pending:JSON.parse(localStorage.getItem("yd_pet_growth_v1_9_123_pending"))})');
  assert.equal(s.count,1);assert.equal(s.applied,1);assert.equal(s.level,25);assert.equal(s.pending,null);assert(s.status.endsWith('礼包已确认购买支出 328'));
  const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.mkdirSync(path.join(root,'build'),{recursive:true});fs.writeFileSync(path.join(root,'build/pet-growth-preview.png'),Buffer.from(shot.result.data,'base64'));
  await call('Browser.close');console.log('PASS pet panel: defaults, inventory, protections, no-op, selection refresh; native static recharge handler buys once, applies receipt, upgrades and reports confirmed spend');
 }finally{if(ws)ws.close();srv.close();if(chrome.exitCode===null)chrome.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
