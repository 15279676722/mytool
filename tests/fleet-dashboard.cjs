const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const src=fs.readFileSync('fleet-launcher/launcher.js','utf8');
const {getDashboardHtml,readEquipmentPreview}=Function('config',src.slice(src.indexOf('function readEquipmentPreview()'),src.indexOf('</html>\x60;')+12)+';return {getDashboardHtml,readEquipmentPreview}')({});
global.window={GameGlobalYDXZ:{actorModel:{actorID:1},OpenBoxModel:{getEquipByPart:n=>n===2?null:{id:12,lv:463,attrs:[{type:3,value:99}],refineMap:{a:2,b:3}}},Config:{KnightsItemConfig:{12:{quality:10,name:'金盔'}},KnightsAttributeConfig:{3:{name:'速度'}}}}};
const gear=readEquipmentPreview();
assert.equal(gear.slots.length,12);assert.equal(gear.slots[0].refine,5);assert.equal(gear.slots[1],null);
const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'fleet70-'));
const html=getDashboardHtml('k');
new Function(html.split('<script>')[1].split('</script>')[0]);
const data={config:{restartBatches:[],fleetLite:true},scriptUpdate:{results:{}},items:Array.from({length:23},(_,i)=>({id:'id'+i,account:'a'+i,state:'online',snapshot:{lv:2,taskText:'主线测试',diamonds:0,voucherBalance:500,power:i+1}}))};
const page=html.replace('<script>',`<script>
window.onerror=(e,u,l)=>document.title=e+' '+l;
window.onunhandledrejection=e=>document.title=e.reason.stack;
window.fetch=async url=>({json:async()=>url==='/api/equipment'?${JSON.stringify(gear)}:${JSON.stringify(data)}});
`).replace('</body>',`<script>
setTimeout(async()=>{
const ok=(v,n)=>{if(!v)throw Error(n)};
ok(byId('tbody').rows.length===10,'page');
byId('fleetAll').click();byId('nextPage').click();byId('tbody').querySelector('input').click();
ok(checkedFleetIds().length===11,'selected '+checkedFleetIds().length);
byId('powerOrder').value='-1';setPage(1);
ok(byId('tbody').querySelector('input').dataset.fleetAccount==='id22','power');
ok(byId('tbody').textContent.includes('钻石 0'),'balance');
byId('openPrefs').click();byId('deskTab').click();
ok(byId('prefs').open&&!byId('deskPrefs').hidden,'settings');
byId('skin').value='forest';applySkin(true);
ok(byId('wall').value==='#071b19','skin');byId('prefs').close();
byId('tbody').querySelector('[data-gear]').click();
await new Promise(r=>setTimeout(r,150));
ok(byId('gearGrid').children.length===12&&byId('gearAttrs').textContent.includes('速度'),'gear '+byId('gearState').textContent);
byId('gearView').close();document.title='TEST-PASS';
},150);
</script></body>`);
const file=path.join(tmp,'test.html');fs.writeFileSync(file,page);
const dump=cp.execFileSync(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-gpu','--user-data-dir='+path.join(tmp,'profile'),'--virtual-time-budget=1200','--dump-dom',require('url').pathToFileURL(file).href],{windowsHide:true,encoding:'utf8',timeout:25000,stdio:['ignore','pipe','ignore'],maxBuffer:4000000});
assert.equal(dump.match(/<title>([^<]+)/)?.[1].slice(0,240),'TEST-PASS');
console.log('PASS dashboard, 23 accounts, paging, selection, sorting, settings, balances and gear');
