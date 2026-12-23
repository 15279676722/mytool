const fs=require('fs'),cp=require('child_process'),path=require('path'),os=require('os');
const s=fs.readFileSync('starter.js','utf8');
function fn(name){let i=s.indexOf('  function '+name+'(');if(i<0)throw Error(name);return s.slice(i,s.indexOf('\n  }',i)+4)}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yd63-')),file=path.join(dir,'test.html');
const code=['paintHuntSummary','refreshDailyRunButton','drawable','syncLines','attachPanelMinimize','renderDailyExecutionGraph','flushMainLog','repaintPanels','renderDailyLiveBox','renderDailyErrorBox','renderParallelLog','updateParallelStatsNow'].map(fn).join('\n');
fs.writeFileSync(file,`<!doctype html><meta charset=utf-8><body><script>
${code}
try{
var visibleOnly=true,fleetLite=false,pendingStatus=null,mainLogRenderTimer=null,logLines=[],parallelStatsTimer=null,parallelStatsEls={},parallelLogRenderTimers={},parallelLogs={chest:[]},parallelLogEls={};
window.__YD_COLLAPSE_PANELS__=true;
function make(id){var box=document.createElement('div');box.innerHTML='<div><div>Title</div><button id="'+id+'"></button></div><div class="log"></div>';document.body.appendChild(box);attachPanelMinimize(box,box.querySelector("button"));return box}
var panel=make('ys_min'),logEl=panel.lastElementChild,parallelLogPanel=make('ys_parallel_logs_min'),daily=make('ys_daily_min');
parallelLogEls.chest=parallelLogPanel.lastElementChild;
daily.insertAdjacentHTML('beforeend','<div id="ys_daily_execution_graph"></div><div id="ys_daily_live_list"></div>');
var dailyBatchState={panel:daily,liveLogs:[],executionRecords:[{id:'a',title:'A',started:1,ended:2,outcome:'done'},{id:'b',title:'B',started:Date.now()}],statusMap:{}};
function check(ok,k){if(!ok)throw Error(k)}
Object.defineProperty(document,'hidden',{value:false,configurable:true});
function add(i){for(let list of [logLines,parallelLogs.chest,dailyBatchState.liveLogs]){list.push({text:'msg'+i});if(list.length>60)list.shift()}}
for(let i=0;i<10000;i++){add(i);repaintPanels()}
for(let el of [logEl,parallelLogEls.chest,ys_daily_live_list,ys_daily_execution_graph])check(!el.childElementCount&&getComputedStyle(el).display==='none','hidden');
for(let box of [panel,parallelLogPanel,daily])box.querySelector('button').click();
let prev=logEl.children[1],row=ys_daily_execution_graph.lastElementChild.firstElementChild.firstElementChild;
add(10000);dailyBatchState.statusMap.b={text:'new'};flushMainLog();renderDailyExecutionGraph();
check(logEl.firstElementChild===prev&&row===ys_daily_execution_graph.lastElementChild.firstElementChild.firstElementChild&&ys_daily_execution_graph.textContent.includes('new'),'reuse');
Object.defineProperty(document,'hidden',{value:true,configurable:true});add(10001);flushMainLog();check(logEl.lastElementChild.textContent==='msg10000','background');
Object.defineProperty(document,'hidden',{value:false});dailyBatchState.statusMap={};repaintPanels();
for(let el of [logEl,parallelLogEls.chest,ys_daily_live_list])check(el.childElementCount===60&&el.lastElementChild.textContent==='msg10001','catchup');
document.body.textContent='PASS63';
}catch(e){document.body.textContent='FAIL '+e.stack}
</script>`);
const html=cp.execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+path.join(dir,'profile'),'--dump-dom',require('url').pathToFileURL(file).href],{windowsHide:true,encoding:'utf8',timeout:18000,stdio:['ignore','pipe','ignore']});
console.log(html.slice(-410));if(!html.includes('<body>PASS63'))process.exitCode=1;
