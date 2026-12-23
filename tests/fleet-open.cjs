const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert/strict'),cp=require('child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'yd51-')),exe=!!process.argv[2],f=path.join(tmp,exe?'test.exe':'test.js');
fs.copyFileSync(process.argv[2]||'fleet-launcher/launcher.js',f);
const child=cp.spawn(exe?f:process.execPath,exe?['--no-open']:[f,'--no-open'],{windowsHide:true,cwd:tmp});
const timer=setTimeout(()=>{child.kill();process.exitCode=1},40000);
child.stderr.pipe(process.stderr);
let ready=false;
child.stdout.on('data',async d=>{
 const u=d.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];if(!u||ready)return;ready=true;
 try{
 const post=(p,b)=>fetch(u+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
 for(const path of ['/api/state','/api/config/export','/api/island/state'])assert.equal((await fetch(u+path)).status,401);
 for(const path of ['/api/equipment','/api/starter/update','/api/panel','/api/batch','/api/config','/api/refresh'])assert.equal((await post(path,{})).status,401);
 const body=await(await fetch(u+'/')).text();
 assert((exe?/便携版 \d{12}/:/便携版 开发版/).test(body)&&!body.includes('锁定总控台')&&!body.includes('输入访问密码'));
 const code=body.split('<script>')[1].split('</script>')[0];new Function(code);
 const stars=Function(code.slice(code.indexOf('function gearStars('),code.indexOf('function gearStars(')+code.slice(code.indexOf('function gearStars(')).indexOf('\n}')+2)+';return gearStars')();
 for(const [lv,top,bottom] of [[29,6,5],[30,6,6],[43,9,8],[44,9,8],[110,22,22]]){
   const ranks=Array.from(stars(lv).matchAll(/精炼第 (\d+) 档/g),m=>Number(m[1]));
   assert.equal(ranks.length,5);assert.equal(ranks[0],top);assert.equal(ranks[4],bottom);
   assert.equal(ranks.reduce((a,b)=>a+b),lv);
 }
 assert.equal(stars(null),'');assert.equal(stars(0),'');
 const mainKey=code.match(/const fleetKey="([a-f0-9]{64})"/)?.[1];assert(!!mainKey);
 const h={'X-Fleet-Key':mainKey};
 const remote=async()=> (await(await fetch(u+'/api/state',{headers:h})).json()).config.remoteLoginMinutes;
 assert.equal(await remote(),30);
 for(const minutes of [-1,0,60,37,30]){
   const response=await fetch(u+'/api/remote-login',{method:'POST',headers:h,body:JSON.stringify({minutes})});
   assert((await response.json()).ok);assert.equal(await remote(),minutes);
 }
 const recovery=async()=> (await(await fetch(u+'/api/state',{headers:h})).json()).config.recoverStalled;
 assert.equal(await recovery(),true);
 for(const enabled of [false,true]){
   const response=await fetch(u+'/api/recovery',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({enabled})});
   assert.equal(response.status,200);assert.equal(await recovery(),enabled);
 }
 console.log('PASS recovery default and live toggle');
 if(process.env.CHECK_FLEET_STARTUP){
   let state;
   do{
     await new Promise(resolve=>setTimeout(resolve,400));
     state=(await (await fetch(u+'/api/state',{headers:h})).json()).scriptUpdate;
   }while(state.checking);
   console.log(state.message);
   assert.match(state.message,/启动检查/);
 }
 assert.equal((await fetch(u+'/api/state',{headers:h})).status,200);
 assert(body.includes('id="fleetLite"') && body.includes('id="scriptUpdateBtn"'));
 assert(!body.includes('id="visibleOnly"')&&!body.includes('id="collapsePanels"'));const mode=async()=> (await(await fetch(u+'/api/state',{headers:h})).json()).config.fleetLite;
 assert.equal(await mode(),true);
 for(const enabled of [false,true]){
 assert.equal((await fetch(u+'/api/lite',{headers:h,method:'POST',body:JSON.stringify({enabled})})).status,200);
 assert.equal(await mode(),enabled);
 }
 console.log('mode PASS');
 const r=await fetch(u+'/api/accounts/add',{headers:h,method:'POST',body:JSON.stringify({accounts:[{account:'mock1',server:'9区'},{account:'mock2',server:'19区'}]})});
assert.equal((await r.json()).error,'当前区服未授权，请检查账号选区。');
assert.equal((await(await fetch(u+'/api/state',{headers:h})).json()).items.length,0);
console.log('mixed batch blocked PASS');
 const transfer=async data=>(await fetch(u+'/api/fleet-transfer',{headers:h,method:'POST',body:JSON.stringify(data)})).json();
 const sample={format:'yd-fleet-accounts',version:1,accounts:[{id:'x',account:'mockA',server:'9区',password:'example',label:'测试甲'},{id:'y',account:'mockB',server:'9区'}],restartBatches:[{name:'第一批',accountIds:['x']},{name:'第二批',accountIds:['x','y']}]};
 assert.equal((await transfer({...sample,preview:true})).added,2);
 const current=async()=> (await(await fetch(u+'/api/state',{headers:h})).json()).config;
 assert.equal((await current()).accounts.length,0);
 assert.equal((await transfer(sample)).created,2);
 const config=await current();assert.equal(config.restartBatches.length,2);
 assert.deepEqual(config.restartBatches[1].accountIds,config.accounts.map(a=>a.id));
 assert.equal(config.accounts[0].label,'测试甲');
 sample.accounts[0].password='changed';
 const again=await transfer(sample);assert.equal(again.added,0);assert.equal(again.links,0);
 sample.onlyBatches=true;sample.restartBatches[0].accountIds=['y'];
 assert.equal((await transfer(sample)).links,1);
 const after=await current();assert.equal(after.accounts[0].password,'example');assert.equal(after.restartBatches[0].accountIds.length,2);
 sample.restartBatches[0].accountIds=['missing'];assert((await transfer(sample)).error);
 assert.deepEqual((await current()).restartBatches,after.restartBatches);
 console.log('PASS transfer preview, new IDs, merge, skip duplicates and reject invalid references');
 const sea=await(await fetch(u+'/island')).text();
 assert(sea.includes('海岛指挥台')&&!sea.includes('锁定总控台')&&!sea.includes('输入访问密码'));
 const seaCode=sea.split('<script>')[1].split('</script>')[0];new Function(seaCode);
 const key=seaCode.match(/\)\("([a-f0-9]{64})"\)/)?.[1];assert.equal(key,mainKey);
 const headers={'X-Fleet-Key':key},state=()=>fetch(u+'/api/island/state',{headers});
 assert.equal((await state()).status,200);console.log('both pages open PASS',exe)
 }finally{clearTimeout(timer);child.kill()}
});
