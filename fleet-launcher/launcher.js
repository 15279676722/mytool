'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn, exec } = require('child_process');

// Portable base directory: next to the .exe (when packaged with SEA) or next to launcher.js
const IS_SEA = (() => {
  try { return require('node:sea').isSea(); } catch (e) { return false; }
})();
const BASE_DIR = IS_SEA ? path.dirname(process.execPath) : __dirname;
const CONFIG_PATH = path.join(BASE_DIR, 'fleet_config.json');
const PROFILES_DIR = path.join(BASE_DIR, 'profiles');
const SHARED_PROFILES_DIR = path.join(BASE_DIR, 'profiles_shared');

const PERF_MODES = {
  standard: {
    id: 'standard',
    label: '标准模式（独立进程 · 原画质 · 约1.3~1.5GB/号）',
    sharedBrowser: false,
    windowSize: '1180,820',
    scaleFactor: '',
    targetFps: 0
  },
  balanced: {
    id: 'balanced',
    label: '均衡省内存（共享内核隔离窗口 · 12帧 · 约650~850MB/号）',
    sharedBrowser: true,
    windowSize: '820,600',
    scaleFactor: '',
    targetFps: 12
  },
  extreme: {
    id: 'extreme',
    label: '极致多开（共享内核小窗 · 5帧低缩放 · 约500~650MB/号）',
    sharedBrowser: true,
    windowSize: '560,420',
    scaleFactor: '0.75',
    targetFps: 5
  }
};

function getActivePerfMode() {
  return PERF_MODES[config && config.perfMode] || PERF_MODES.standard;
}

const DEFAULT_LOADER_URLS = [
  'https://raw.githubusercontent.com/15279676722/mytool-dist/master/starter_loader.js',
  'https://ghfast.top/https://raw.githubusercontent.com/15279676722/mytool-dist/master/starter_loader.js',
  'https://cdn.jsdelivr.net/gh/15279676722/mytool-dist@master/starter_loader.js'
];

function loadConfig() {
  const def = {
    gameUrl: 'http://yx.21-d.com:81/index.html',
    loaderUrl: DEFAULT_LOADER_URLS[0],
    browserPath: detectBrowserPath(),
    autoStartOnLaunch: true,
    islandOnly: false,
    launchIntervalMs: 2500,
    autoRestartEnabled: true,
    autoRestartMinutes: 60,
    autoRestartScope: "active",
    autoRestartBatchIds: [],
    restartBatches: [],
    islandLoginConcurrency: 3,
    perfMode: 'standard',
    sharedCdpPort: 0,
    recruitCaps: {warlordWan:0,rarityWan:0},
    accounts: []
  };
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        Object.assign(def, parsed);
        if (!def.browserPath || !fs.existsSync(def.browserPath)) {
          def.browserPath = detectBrowserPath();
        }
        if (!Array.isArray(def.accounts)) def.accounts = [];
      }
    }
  } catch (e) {}
  try{def.restartBatches=normalizeRestartBatches(def.restartBatches,def.accounts);}catch(e){def.restartBatches=[];}
  def.autoRestartScope=['active','running','batches'].includes(def.autoRestartScope)?def.autoRestartScope:'active';
  def.autoRestartBatchIds=(Array.isArray(def.autoRestartBatchIds)?def.autoRestartBatchIds:[]).filter(id=>def.restartBatches.some(b=>b.id===id));
  def.islandLoginConcurrency=Math.max(1,Math.min(5,Math.floor(Number(def.islandLoginConcurrency)||3)));
  return def;
}

function saveConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
  } catch (e) {
    console.error('[Config] 保存失败:', e.message);
  }
}

const PORTABLE_STORAGE_KEYS = ['yd_starter_chest_speed', 'yd_starter_daily_adv_cfg_v2', 'yd_starter_daily_tasks_v5', 'yd_daily_duration_v1'];
function portableStorage(value) {
  const result = {};
  for (const key of PORTABLE_STORAGE_KEYS) if (value && typeof value[key] === 'string' && value[key].length < 1000000) result[key] = value[key];
  return result;
}
function normalizeRestartBatches(value,accounts,idMap=null){
  if(value==null)return [];
  if(!Array.isArray(value)||value.length>200)throw new Error('批次配置无效，最多200个批次');
  const valid=new Set(accounts.map(a=>a.id)),seen=new Set();
  return value.map((b,i)=>{const id=String(b&&b.id||'batch_import_'+i),name=String(b&&b.name||'').trim().slice(0,40);
    if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||seen.has(id)||!name)throw new Error('批次名称或标识无效');seen.add(id);
    return {id,name,accountIds:[...new Set((Array.isArray(b.accountIds)?b.accountIds:[]).map(x=>idMap?idMap.get(x):x).filter(x=>valid.has(x)))]};});
}
function normalizePortableConfig(data) {
  const raw = data && data.format === 'yd-fleet-config' ? data.config : data;
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.accounts)) throw new Error('不是有效的总控台配置文件');
  if (data.format === 'yd-fleet-config' && data.version !== 1) throw new Error('配置文件版本不支持');
  if (raw.accounts.length > 1000) throw new Error('账号数量超过1000');
  function url(value, fallback) { const v = String(value || fallback); if (!/^https?:\/\//i.test(v)) throw new Error('游戏或脚本网址格式错误'); return v; }
  const accounts = raw.accounts.map((a, i) => {
    if (!a || typeof a.account !== 'string' || !a.account.trim()) throw new Error('第' + (i + 1) + '个账号无效');
    return {id:'acc_import_' + Date.now().toString(36) + '_' + i,account:a.account.trim(),password:String(a.password || ''),server:String(a.server || ''),invite:String(a.invite || ''),label:String(a.label||'').slice(0,40),islandGroup:String(a.islandGroup||'').slice(0,40),starterStorage:portableStorage(a.starterStorage),specialistPlans:a.specialistPlans&&typeof a.specialistPlans==='object'?a.specialistPlans:{},restoreStarterStorage:true};
  });
  const restartBatches=normalizeRestartBatches(raw.restartBatches,accounts,new Map(raw.accounts.map((a,i)=>[a.id,accounts[i].id])));
  return {restartBatches,autoRestartScope:['active','running','batches'].includes(raw.autoRestartScope)?raw.autoRestartScope:'active',autoRestartBatchIds:(Array.isArray(raw.autoRestartBatchIds)?raw.autoRestartBatchIds:[]).filter(id=>restartBatches.some(b=>b.id===id)),islandLoginConcurrency:Math.max(1,Math.min(5,Math.floor(Number(raw.islandLoginConcurrency)||3))),islandOnly:raw.islandOnly===true,gameUrl:url(raw.gameUrl,'http://yx.21-d.com:81/index.html'),loaderUrl:url(raw.loaderUrl,DEFAULT_LOADER_URLS[0]),browserPath:detectBrowserPath(),autoStartOnLaunch:raw.autoStartOnLaunch!==false,launchIntervalMs:Math.max(1000,Math.min(60000,Number(raw.launchIntervalMs)||2500)),autoRestartEnabled:raw.autoRestartEnabled!==false,autoRestartMinutes:Math.max(5,Math.min(1440,Number(raw.autoRestartMinutes)||60)),perfMode:PERF_MODES[raw.perfMode]?raw.perfMode:'standard',sharedCdpPort:0,recruitCaps:normalizeRecruitCaps(raw.recruitCaps),accounts};
}
async function exportPortableConfig() {
  const missing = [];
  for (const account of config.accounts) {
    const inst = instances.get(account.id);
    if (inst && inst.cdp && inst.cdp.connected) {
      try {
        account.starterStorage = portableStorage(await inst.cdp.evalJson('(function(keys){var out={};keys.forEach(function(k){var v=localStorage.getItem(k);if(v!==null)out[k]=v;});return out;})(' + JSON.stringify(PORTABLE_STORAGE_KEYS) + ')'));
      } catch (e) { missing.push(account.account); }
    } else missing.push(account.account);
  }
  saveConfig(config);
  const copy = JSON.parse(JSON.stringify(config));
  copy.sharedCdpPort = 0;
  copy.accounts.forEach(a => { delete a.restoreStarterStorage; });
  return {format:'yd-fleet-config',version:1,exportedAt:new Date().toISOString(),config:copy,settingsNotRead:missing};
}

function detectBrowserPath() {
  const candidates = [
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe')
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return '';
}

function findFreePort(startPort = 19222) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', () => resolve(findFreePort(startPort + 1)));
    srv.listen(startPort, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function httpGetText(url, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function httpGetJson(url, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function fetchText(url, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { timeout: timeoutMs, headers: { 'User-Agent': 'YD-Fleet-Launcher/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchText(res.headers.location, timeoutMs));
      }
      if (res.statusCode !== 200) {
        return reject(new Error('HTTP ' + res.statusCode));
      }
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

const MIN_STARTER_BUNDLE={"runtimeToken":"yd-starter-20261204-b63f2d1e9a7c4f68-03a5e17c","loaderVersion":"202612111615","commit":"1125783c1a44dcddc2bc60a1d4353cadade650df"};
let cachedBundle = null; // { loaderVersion, commit, runtimeToken, protectedCode, fetchedAt }

async function getBundle(primaryUrl, forceRefresh = false) {
  if (!forceRefresh && cachedBundle && Date.now() - cachedBundle.fetchedAt < 300000) {
    return cachedBundle;
  }
  // 优先用 raw.githubusercontent.com / ghfast.top 拉取最新 starter_loader.js（避免 jsDelivr @master 缓存旧版本）
  const isJsDelivrMaster = primaryUrl && /cdn\.jsdelivr\.net\/gh\/.*@master\//i.test(primaryUrl);
  const urls = (isJsDelivrMaster
    ? [...DEFAULT_LOADER_URLS, primaryUrl]
    : [primaryUrl, ...DEFAULT_LOADER_URLS]
  ).filter((u, i, a) => u && a.indexOf(u) === i);
  let loaderTxt = '';
  let lastErr = null;
  const movingProject=/mytool-dist(?:@master|\/master\/)/i.test(primaryUrl||DEFAULT_LOADER_URLS[0]);
  const requests=urls.map(async u=>{const sep=u.includes('?')?'&':'?';return fetchText(u+sep+'_t='+Date.now(),10000);});
  if(movingProject)requests.push(fetchText('https://api.github.com/repos/15279676722/mytool-dist/contents/starter_loader.js?ref=master&_t='+Date.now(),8000).then(txt=>{const api=JSON.parse(txt);if(!api.content)throw new Error('GitHub未返回加载器内容');return Buffer.from(api.content,'base64').toString('utf8');}));
  const candidates=await Promise.allSettled(requests);
  const failed=candidates.find(r=>r.status==='rejected');if(failed)lastErr=failed.reason;
  const valid=candidates.filter(r=>r.status==='fulfilled'&&r.value&&r.value.length>100).map(r=>r.value);
  if(movingProject)valid.sort((a,b)=>Number((b.match(/loaderVersion\s*=\s*["']([^"']+)/)||[])[1]||0)-Number((a.match(/loaderVersion\s*=\s*["']([^"']+)/)||[])[1]||0));
  loaderTxt=valid[0]||'';
  if(movingProject&&Number((loaderTxt.match(/loaderVersion\s*=\s*"([^"]+)"/)||[])[1]||0)<Number(MIN_STARTER_BUNDLE.loaderVersion)){
    loaderTxt='const runtimeToken = "'+MIN_STARTER_BUNDLE.runtimeToken+'"; const loaderVersion = "'+MIN_STARTER_BUNDLE.loaderVersion+'"; const commit = "'+MIN_STARTER_BUNDLE.commit+'";';
  }
  if (!loaderTxt) throw lastErr || new Error('无法拉取 starter_loader.js');

  const tokM = loaderTxt.match(/runtimeToken\s*=\s*"([^"]+)"/);
  const verM = loaderTxt.match(/loaderVersion\s*=\s*"([^"]+)"/);
  const shaM = loaderTxt.match(/commit\s*=\s*"([^"]+)"/);
  if (!tokM || !shaM) {
    // Fallback: execute loader directly if custom URL format
    cachedBundle = { fallbackLoader: loaderTxt, fetchedAt: Date.now() };
    return cachedBundle;
  }
  const runtimeToken = tokM[1];
  const loaderVersion = verM ? verM[1] : 'fleet';
  const commit = shaM[1];
  const pkgUrls = [
    'https://cdn.jsdelivr.net/gh/15279676722/mytool-dist@' + commit + '/starter.protected.js',
    'https://raw.githubusercontent.com/15279676722/mytool-dist/' + commit + '/starter.protected.js',
    'https://ghfast.top/https://raw.githubusercontent.com/15279676722/mytool-dist/' + commit + '/starter.protected.js',
    'https://gh-proxy.com/https://raw.githubusercontent.com/15279676722/mytool-dist/' + commit + '/starter.protected.js'
  ];
  let protectedCode = '';
  for (const pu of pkgUrls) {
    try {
      const txt = await fetchText(pu, 12000);
      if (txt && txt.length > 50000) { protectedCode = txt; break; }
    } catch (e) { lastErr = e; }
  }
  if (!protectedCode) throw lastErr || new Error('无法拉取 starter.protected.js');
  cachedBundle = { loaderVersion, commit, runtimeToken, protectedCode, fetchedAt: Date.now() };
  return cachedBundle;
}

// Lightweight CDP client over Node 24 built-in WebSocket
class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.connected = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      const timer = setTimeout(() => {
        try { ws.close(); } catch (e) {}
        reject(new Error('CDP连接超时'));
      }, 8000);

      ws.addEventListener('open', () => {
        clearTimeout(timer);
        this.connected = true;
        resolve();
      });
      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(String(ev.data || ''));
          if (msg.id && this.pending.has(msg.id)) {
            const p = this.pending.get(msg.id);
            this.pending.delete(msg.id);
            clearTimeout(p.timer);
            if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
            else p.resolve(msg.result);
          }
        } catch (e) {}
      });
      ws.addEventListener('close', () => {
        this.connected = false;
        for (const [, p] of this.pending) {
          clearTimeout(p.timer);
          p.reject(new Error('CDP已断开'));
        }
        this.pending.clear();
      });
      ws.addEventListener('error', (err) => {
        clearTimeout(timer);
        this.connected = false;
        reject(new Error(err && err.message ? err.message : 'CDP WebSocket 错误'));
      });
    });
  }

  send(method, params = {}, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      if (!this.connected || !this.ws) return reject(new Error('CDP未连接'));
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('CDP调用超时: ' + method));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (e) {
        this.pending.delete(id);
        clearTimeout(timer);
        reject(e);
      }
    });
  }

  async evalJson(expression, awaitPromise = false, timeoutMs = 15000) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise
    }, timeoutMs);
    if (res && res.exceptionDetails) {
      const desc = (res.exceptionDetails.exception && (res.exceptionDetails.exception.description || res.exceptionDetails.exception.value)) || res.exceptionDetails.text || 'JS执行异常';
      throw new Error(String(desc));
    }
    return res && res.result ? res.result.value : undefined;
  }

  close() {
    this.connected = false;
    try { if (this.ws) this.ws.close(); } catch (e) {}
    this.ws = null;
  }
}

let config = loadConfig();
const instances = new Map(); // id -> { id, acc, port, proc, cdp, state, lastMsg, snapshot, logs }
let nextAutoRestartAt = !config.islandOnly && config.autoRestartEnabled ? Date.now() + Math.max(5, Number(config.autoRestartMinutes) || 60) * 60000 : 0;
let restartAllInProgress = false;
let lastAutoRestartAt = 0;

function rescheduleAutoRestart() {
  if (!config.islandOnly && config.autoRestartEnabled) {
    const mins = Math.max(5, Math.min(1440, Number(config.autoRestartMinutes) || 60));
    config.autoRestartMinutes = mins;
    nextAutoRestartAt = Date.now() + mins * 60000;
  } else {
    nextAutoRestartAt = 0;
  }
}

async function closeAllWindows() {
  if (config.sharedCdpPort && (await isCdpPortAlive(config.sharedCdpPort))) {
    await closeBrowserByCdpPort(config.sharedCdpPort);
    for (let i = 0; i < 12; i++) {
      if (!(await isCdpPortAlive(config.sharedCdpPort))) break;
      await sleep(250);
    }
  }
  await Promise.all(config.accounts.map((a) => stopAccountWindow(a.id).catch(() => {})));
}

let fleetOperation={running:false,rows:[],action:'',reason:''};
let restartCheckPending=false,restartCheckToken=0;
function accountWindowRunning(id){const i=instances.get(id);return !!(i&&((i.cdp&&i.cdp.connected)||(i.proc&&!i.proc.killed&&i.proc.exitCode===null&&i.proc.signalCode===null)));}
function accountTrainingActive(id){const i=instances.get(id),p=i&&i.snapshot;return accountWindowRunning(id)&&!!(p&&(p.running||p.dailyRunning||(p.specialist&&p.specialist.running)));}
function accountsInBatches(batchIds){
  if(!Array.isArray(batchIds)||!batchIds.length)throw new Error('请先选择批次');
  const batches=config.restartBatches||[];if(batchIds.some(id=>!batches.some(b=>b.id===id)))throw new Error('包含不存在的批次');
  const ids=new Set(batches.filter(b=>batchIds.includes(b.id)).flatMap(b=>b.accountIds));return config.accounts.filter(a=>ids.has(a.id)).map(a=>a.id);
}
function restartTargets(selection={}){
  const kind=selection.kind||config.autoRestartScope||'active';let ids;
  if(kind==='batches'){const chosen=selection.batchIds||config.autoRestartBatchIds||[];if(!chosen.length)return [];ids=accountsInBatches(chosen);}
  else if(kind==='accounts'){ids=selection.ids;if(!Array.isArray(ids)||ids.some(id=>!config.accounts.some(a=>a.id===id)))throw new Error('账号选择无效');}
  else if(kind==='running'||kind==='active')ids=config.accounts.map(a=>a.id);else throw new Error('重启范围无效');
  return [...new Set(ids)].filter(id=>kind==='active'?accountTrainingActive(id):accountWindowRunning(id));
}
function startFleetOperation(action,ids,reason,options={}){
  if(!['restart','launch','close'].includes(action))throw new Error('批次操作无效');
  if(config.islandOnly&&action!=='close')throw new Error('纯海岛模式中请使用海岛上线；练号重启请先恢复普通模式');
  if(restartAllInProgress)throw new Error('已有批次操作在执行，请等待或取消');
  if(!Array.isArray(ids)||ids.some(id=>!config.accounts.some(a=>a.id===id)))throw new Error('账号范围无效');
  ids=[...new Set(ids)].filter(id=>action==='launch'?!accountWindowRunning(id):accountWindowRunning(id));
  if(!ids.length){fleetOperation={running:false,rows:[],action,reason,message:'所选范围没有需要操作的账号；未启动其他账号'};return {ok:true,count:0,message:fleetOperation.message};}
  const job=fleetOperation={running:true,cancelled:false,rows:ids.map(id=>({id,status:'排队',message:''})),action,reason,startedAt:Date.now()};restartAllInProgress=true;
  (async()=>{try{
    if(action!=='close')try{await getBundle(config.loaderUrl,true);}catch(e){job.warning='更新检查失败，将按现有加载器尝试启动';}
    for(const row of job.rows){
      if(options.activeOnly&&!accountTrainingActive(row.id)){row.status='已跳过';row.message='任务已结束或停止';row.endedAt=Date.now();continue;}
      if(job.cancelled||row.cancelled||(config.islandOnly&&action!=='close')){row.status='已取消';continue;}
      try{
        row.startedAt=Date.now();
        if(action!=='launch'){row.status='关闭中';await stopAccountWindow(row.id);if(action==='restart')await sleep(1500);}
        if(action!=='close'){
          if(job.cancelled||row.cancelled||config.islandOnly){row.status='已取消';continue;}
          row.status='启动中';if(!accountWindowRunning(row.id))await launchAccount(row.id);
          row.status='已提交启动';row.message='按全局自动起号设置执行';
        }else{row.status='已关闭';}
      }catch(e){row.status='失败';row.message=e.message;}
      finally{row.endedAt=Date.now();}
      if(!job.cancelled&&row!==job.rows[job.rows.length-1])await sleep(Math.max(1000,Number(config.launchIntervalMs)||2500));
    }
    if(action==='restart')lastAutoRestartAt=Date.now();
  }finally{job.running=false;job.endedAt=Date.now();restartAllInProgress=false;rescheduleAutoRestart();}})();
  return {ok:true,count:ids.length};
}
async function restartAllAccounts(reason,selection){
  if(config.islandOnly||restartAllInProgress||restartCheckPending)return;
  restartCheckPending=true;const token=++restartCheckToken;
  try{
    await pollAllSnapshotsNow(true);
    if(token!==restartCheckToken||config.islandOnly||restartAllInProgress)return;
    const ids=restartTargets(selection||{});
    const result=startFleetOperation('restart',ids,reason||'定时重启',{activeOnly:((selection&&selection.kind)||config.autoRestartScope||'active')==='active'});
    if(!ids.length)rescheduleAutoRestart();return result;
  }finally{restartCheckPending=false;}
}

function cancelFleetAccount(id){if(fleetOperation.running)for(const row of fleetOperation.rows)if(row.id===id)row.cancelled=true;}

function safeProfileName(str) {
  return String(str || 'acc').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'acc';
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function addInstLog(inst, text) {
  const now = new Date();
  const ts = [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
  inst.logs.push('[' + ts + '] ' + text);
  if (inst.logs.length > 60) inst.logs.shift();
  inst.lastMsg = text;
}

const targetOwners = new Map();
function targetAccount(url) {
  try {
    const u = new URL(url);
    const query = u.searchParams.get('_yd_acc');
    const m = u.hash.match(/(?:^#|[&?])_yd_acc=([^&]*)/);
    return query !== null ? query : m ? decodeURIComponent(m[1]) : null;
  } catch (e) { return null; }
}
function claimTarget(account, port, target) {
  const marker = targetAccount(target.url || '');
  if (marker !== null && marker !== String(account.account || account.id)) return false;
  const key = String(port) + ':' + target.id;
  const owner = targetOwners.get(key);
  if (owner && owner !== account.id) return false;
  for (const [id, inst] of instances) {
    if (id !== account.id && inst.port === port && inst.targetId === target.id && inst.cdp && inst.cdp.connected) return false;
  }
  targetOwners.set(key, account.id);
  return true;
}

async function attachAndInject(inst, autoStart) {
  inst.state = 'connecting';
  addInstLog(inst, '等待浏览器页面就绪 (CDP端口 ' + inst.port + ')...');

  let target = null;
  for (let i = 0; i < 40; i++) {
    if (!inst.sharedMode && (!inst.proc || inst.proc.killed)) return;
    try {
      const list = await httpGetJson('http://127.0.0.1:' + inst.port + '/json/list', 2500);
      const pages = (list || []).filter((t) => t.type === 'page' && t.webSocketDebuggerUrl && !String(t.url || '').startsWith('devtools://'));
      if (inst.sharedMode) {
        target = pages.find(t => targetAccount(t.url || '') === String(inst.acc.account || inst.acc.id) && claimTarget(inst.acc, inst.port, t));
      } else {
        target = pages.find(t => claimTarget(inst.acc, inst.port, t)) || null;
      }
      if (target) break;
    } catch (e) {}
    await sleep(500);
  }
  if (!target) {
    inst.state = 'error';
    addInstLog(inst, '未能连接到浏览器页面，请检查游戏网址或浏览器路径');
    return;
  }

  if (inst.cdp) inst.cdp.close();
  inst.targetId = target.id || '';
  const cdp = new CdpClient(target.webSocketDebuggerUrl);
  await cdp.connect();
  inst.cdp = cdp;
  if (cdp.ws) {
    cdp.ws.addEventListener('close', () => {
      if (inst.cdp === cdp) {
        inst.cdp = null;
        if (inst.sharedMode) {
          inst.state = 'stopped';
          addInstLog(inst, '浏览器页签已关闭');
        }
      }
    });
  }
  addInstLog(inst, '已连接页面：' + target.url);

  // Wait for document ready + initial game boot (avoid injecting before a redirect/reload)
  for (let i = 0; i < 40; i++) {
    try {
      const ready = await cdp.evalJson(
        'document.readyState === "complete" && !!(document.body && (window.GameGlobalYDXZ || document.querySelector("canvas") || document.querySelector("input")))'
      );
      if (ready) break;
    } catch (e) {}
    await sleep(400);
  }
  await sleep(600);

  const restoreAccount = config.accounts.find(a => a.id === inst.id);
  if (restoreAccount && restoreAccount.restoreStarterStorage) {
    await cdp.evalJson('(function(values){Object.keys(values).forEach(function(k){localStorage.setItem(k,values[k]);});})(' + JSON.stringify(portableStorage(restoreAccount.starterStorage)) + ')');
    restoreAccount.restoreStarterStorage = false;
    saveConfig(config);
    addInstLog(inst, '已恢复导入的日常任务配置');
  }

  async function doInjectOnce() {
    const busy = await cdp.evalJson('window.YDStarter && window.YDStarter.getFleetSnapshot && window.YDStarter.getFleetSnapshot().specialist && window.YDStarter.getFleetSnapshot().specialist.running');
    if(busy)throw new Error('该账号专项正在执行，请停止专项后再重注');
    const bundle = await getBundle(config.loaderUrl, false);
    if (bundle.protectedCode) {
      addInstLog(inst, '运行包已就绪（' + bundle.commit.slice(0, 7) + '，' + Math.round(bundle.protectedCode.length / 1024) + 'KB），秒级直注页面...');
      const injectScript =
        '(function(){' +
          '["yd_starter_panel","yd_starter_toggle","yd_daily_tasks_panel","yd_daily_sub_modal","yd_fleet_console_panel"].forEach(function(id){var e=document.getElementById(id);if(e)e.remove();});' +
          'try{delete window.__YD_STARTER_LOADED__;}catch(e){window.__YD_STARTER_LOADED__=false;}' +
          'window.__YD_STARTER_LOADER_VERSION__=' + JSON.stringify(bundle.loaderVersion) + ';' +
          'window.__YD_PROTECTED_RUNTIME__={token:' + JSON.stringify(bundle.runtimeToken) + ',issuedAt:Date.now()};' +
          'try{' + bundle.protectedCode + '\n}finally{delete window.__YD_PROTECTED_RUNTIME__;}' +
          'return !!(window.YDStarter && typeof window.YDStarter.getFleetSnapshot === "function");' +
        '})()';
      await cdp.evalJson(injectScript, false);
    } else {
      await cdp.evalJson(bundle.fallbackLoader, true);
    }
  }

  inst.state = 'injecting';
  addInstLog(inst, '正在拉取最新运行包（优先 jsDelivr 并本地缓存）...');
  await doInjectOnce();

  // Wait for window.YDStarter to load
  let ok = false;
  for (let i = 0; i < 30; i++) {
    try {
      ok = await cdp.evalJson('!!(window.YDStarter && typeof window.YDStarter.getFleetSnapshot === "function")');
      if (ok) break;
    } catch (e) {}
    await sleep(400);
  }

  if (!ok) {
    inst.state = 'injected';
    addInstLog(inst, '已执行加载器，等待 YDStarter 初始化（如网络较慢可稍后点「重注脚本」）');
    return;
  }

  inst.recruitCapsSignature='';
  await syncRecruitCaps(inst);
  inst.state = 'online';
  addInstLog(inst, '脚本注入成功！后台保活已激活');

  // 若当前处于省内存降帧模式，应用 Egret 帧率上限（显著降 CPU/GPU/显存占用）
  if (inst.targetFps > 0) {
    const fpsScript =
      '(function(fps){' +
        'window.__YD_PERF_FPS__=fps;' +
        'function applyFps(){try{' +
          'if(window.egret&&egret.MainContext&&egret.MainContext.instance&&egret.MainContext.instance.stage){egret.MainContext.instance.stage.frameRate=fps;}' +
          'if(window.egret&&egret.ticker&&typeof egret.ticker.setFPS==="function"){egret.ticker.setFPS(fps);}' +
        '}catch(e){}}' +
        'applyFps();' +
        'if(!window.__YD_PERF_FPS_TIMER__){window.__YD_PERF_FPS_TIMER__=setInterval(applyFps,8000);}' +
      '})(' + Number(inst.targetFps) + ')';
    cdp.evalJson(fpsScript).catch(() => {});
    addInstLog(inst, '已启用性能模式降帧：' + inst.targetFps + ' FPS');
  }

  await cdp.evalJson('window.YDStarter && window.YDStarter.executeFleetCommand("island_mode",'+JSON.stringify({enabled:!!config.islandOnly})+')',true);
  if (autoStart && !config.islandOnly) {
    // 等待游戏登录页脚本或 Egret 画布初始化完成；若期间页面发生跳转导致 YDStarter 丢失则自动补注一次
    addInstLog(inst, '等待游戏登录界面初始化完成...');
    await sleep(2000);
    const stillThere = await cdp.evalJson('!!(window.YDStarter && typeof window.YDStarter.executeFleetCommand === "function")').catch(() => false);
    if (!stillThere) {
      addInstLog(inst, '检测到页面完成跳转，自动重新注入脚本...');
      await doInjectOnce();
      await sleep(800);
    }
    const payload = JSON.stringify({
      account: inst.acc.account || '',
      password: inst.acc.password || '',
      invite: inst.acc.invite || '',
      server: inst.acc.server || ''
    });
    await cdp.evalJson('window.YDStarter && window.YDStarter.executeFleetCommand("fill_and_start", ' + payload + ')');
    addInstLog(inst, '已自动填号并触发「开始起号」');
  }
}

async function launchAccount(accId, autoStartOverride) {
  const acc = config.accounts.find((a) => a.id === accId);
  if (!acc) throw new Error('账号不存在');
  if (!config.gameUrl) throw new Error('请先在顶部填写游戏网址并保存');
  if (!config.browserPath || !fs.existsSync(config.browserPath)) {
    throw new Error('未找到 Edge 或 Chrome 浏览器，请在顶部填写浏览器路径');
  }

  const existing = instances.get(accId);
  if (existing && ((!existing.sharedMode && existing.proc && !existing.proc.killed && existing.proc.exitCode === null) || (existing.cdp && existing.cdp.connected))) {
    throw new Error('该账号窗口已在运行中');
  }

  const mode = getActivePerfMode();
  const profileName = safeProfileName(acc.account || acc.id);
  let port = 0;
  let args = [];
  let accMarker = '';
  let launchUrl = config.gameUrl;

  const commonFlags = [
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling,SpareRendererForSitePerProcess,Translate,BackForwardCache',
    '--mute-audio',
    '--disable-extensions',
    '--disable-sync',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-default-apps',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-popup-blocking',
    '--window-size=' + mode.windowSize
  ];
  if (mode.scaleFactor) commonFlags.push('--force-device-scale-factor=' + mode.scaleFactor);

  if (mode.sharedBrowser) {
    if (!fs.existsSync(SHARED_PROFILES_DIR)) fs.mkdirSync(SHARED_PROFILES_DIR, { recursive: true });
    if (config.sharedCdpPort && (await isCdpPortAlive(config.sharedCdpPort))) {
      port = config.sharedCdpPort;
    } else {
      port = await findFreePort(config.sharedCdpPort && config.sharedCdpPort >= 19200 && config.sharedCdpPort < 29000 ? config.sharedCdpPort : 19200);
      config.sharedCdpPort = port;
    }
    acc.lastPort = port;
    saveConfig(config);
    accMarker = '_yd_acc=' + encodeURIComponent(acc.account || acc.id);
    launchUrl = config.gameUrl.includes('#') ? (config.gameUrl + '&' + accMarker) : (config.gameUrl + '#' + accMarker);
    args = [
      '--remote-debugging-port=' + port,
      '--user-data-dir=' + SHARED_PROFILES_DIR,
      '--profile-directory=' + profileName,
      '--new-window',
      ...commonFlags,
      launchUrl
    ];
  } else {
    if (!fs.existsSync(PROFILES_DIR)) fs.mkdirSync(PROFILES_DIR, { recursive: true });
    const profileDir = path.join(PROFILES_DIR, profileName);
    port = await findFreePort(acc.lastPort && acc.lastPort >= 19222 && acc.lastPort < 29000 ? acc.lastPort : (19222 + Math.floor(Math.random() * 500)));
    acc.lastPort = port;
    saveConfig(config);
    args = [
      '--remote-debugging-port=' + port,
      '--user-data-dir=' + profileDir,
      ...commonFlags,
      launchUrl
    ];
  }

  const inst = {
    id: accId,
    acc,
    port,
    sharedMode: !!mode.sharedBrowser,
    accMarker,
    targetId: '',
    targetFps: mode.targetFps || 0,
    proc: null,
    cdp: null,
    state: 'starting',
    lastMsg: mode.sharedBrowser ? '正在拉起共享内核隔离窗口...' : '正在拉起独立隔离窗口...',
    snapshot: null,
    logs: []
  };
  instances.set(accId, inst);
  addInstLog(inst, '启动模式：' + mode.id + '（隔离档案：' + profileName + '）');

  const proc = spawn(config.browserPath, args, { detached: true, stdio: 'ignore' });
  proc.unref();
  inst.proc = proc;
  if (!mode.sharedBrowser) {
    proc.on('exit', () => {
      inst.state = 'stopped';
      if (inst.cdp) inst.cdp.close();
      inst.cdp = null;
      addInstLog(inst, '浏览器窗口已关闭');
    });
  }

  const shouldAutoStart = autoStartOverride !== undefined ? !!autoStartOverride : !!config.autoStartOnLaunch;
  attachAndInject(inst, shouldAutoStart).catch((err) => {
    inst.state = 'error';
    addInstLog(inst, '注入失败：' + (err && err.message ? err.message : String(err)));
  });

  return { ok: true, port };
}

async function isCdpPortAlive(port) {
  if (!port) return false;
  try {
    await httpGetJson('http://127.0.0.1:' + port + '/json/version', 500);
    return true;
  } catch (e) {
    return false;
  }
}

async function closeBrowserByCdpPort(port) {
  if (!port) return false;
  let wsUrl = '';
  try {
    const ver = await httpGetJson('http://127.0.0.1:' + port + '/json/version', 1200);
    if (ver && ver.webSocketDebuggerUrl) wsUrl = ver.webSocketDebuggerUrl;
  } catch (e) {}
  if (!wsUrl) {
    try {
      const list = await httpGetJson('http://127.0.0.1:' + port + '/json/list', 1200);
      const t = (list || []).find((x) => x.webSocketDebuggerUrl);
      if (t) wsUrl = t.webSocketDebuggerUrl;
    } catch (e) {}
  }
  if (!wsUrl) return false;
  const tmp = new CdpClient(wsUrl);
  try {
    await tmp.connect();
    await tmp.send('Browser.close', {}, 2500);
    await sleep(250);
    return true;
  } catch (e) {
    return false;
  } finally {
    tmp.close();
  }
}

async function stopAccountWindow(accId) {
  const acc = config.accounts.find((a) => a.id === accId);
  const inst = instances.get(accId);
  const port = (inst && inst.port) || (acc && acc.lastPort) || 0;

  // 共享内核模式下，单独关窗只关闭该账号自己的页签/窗口，不影响同一内核下的其它账号
  if (inst && inst.sharedMode) {
    if (inst.targetId && port) {
      await httpGetText('http://127.0.0.1:' + port + '/json/close/' + inst.targetId, 2000).catch(() => {});
      await sleep(200);
    }
    if (inst.cdp) {
      inst.cdp.close();
      inst.cdp = null;
    }
    inst.proc = null;
    inst.state = 'stopped';
    addInstLog(inst, '已关闭该账号隔离窗口（共享内核保留）');
    return { ok: true };
  }

  // 独立进程模式下，优雅关闭整个浏览器窗口（所有页签一起关，绝不残留）
  let sentClose = false;
  if (inst && inst.cdp && inst.cdp.connected) {
    try {
      await inst.cdp.send('Browser.close', {}, 2500);
      sentClose = true;
      await sleep(250);
    } catch (e) {}
    inst.cdp.close();
    inst.cdp = null;
  } else if (inst && inst.cdp) {
    inst.cdp.close();
    inst.cdp = null;
  }
  if (!sentClose && port && (!config.sharedCdpPort || port !== config.sharedCdpPort)) {
    await closeBrowserByCdpPort(port);
  }

  // 2. 等待 CDP 端口彻底释放（确认旧窗口进程已完全退出）
  if (port && (!config.sharedCdpPort || port !== config.sharedCdpPort)) {
    for (let i = 0; i < 10; i++) {
      if (!(await isCdpPortAlive(port))) break;
      await sleep(250);
    }
  }

  // 3. 若进程仍未退出，兜底用 taskkill /T /F 结束整个进程树
  if (inst && inst.proc) {
    const pid = inst.proc.pid;
    if (pid && (!port || (await isCdpPortAlive(port)))) {
      await new Promise((resolve) => {
        exec('taskkill /PID ' + pid + ' /T /F', () => resolve());
      });
      await sleep(300);
    }
    try { if (!inst.proc.killed) inst.proc.kill(); } catch (e) {}
    inst.proc = null;
  }

  if (inst) {
    inst.state = 'stopped';
    addInstLog(inst, '已关闭原有浏览器窗口');
  }
  return { ok: true };
}

function focusWindowByTitleWin32(tag) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || !tag) return resolve(false);
    const safeTag = String(tag).replace(/'/g, "''");
    const ps = [
      "Add-Type -TypeDefinition @'",
      "using System;",
      "using System.Text;",
      "using System.Runtime.InteropServices;",
      "public class YdWinFocus {",
      "  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);",
      "  [DllImport(\"user32.dll\")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);",
      "  [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);",
      "  [DllImport(\"user32.dll\")] public static extern int GetWindowTextLength(IntPtr hWnd);",
      "  [DllImport(\"user32.dll\")] public static extern bool IsWindowVisible(IntPtr hWnd);",
      "  [DllImport(\"user32.dll\")] public static extern bool IsIconic(IntPtr hWnd);",
      "  [DllImport(\"user32.dll\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);",
      "  [DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(IntPtr hWnd);",
      "  [DllImport(\"user32.dll\")] public static extern void SwitchToThisWindow(IntPtr hWnd, bool fAltTab);",
      "  [DllImport(\"user32.dll\")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);",
      "  [DllImport(\"user32.dll\")] public static extern IntPtr GetForegroundWindow();",
      "  [DllImport(\"user32.dll\")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);",
      "  [DllImport(\"user32.dll\")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);",
      "  [DllImport(\"kernel32.dll\")] public static extern uint GetCurrentThreadId();",
      "  public static bool FocusBySubstring(string needle) {",
      "    IntPtr found = IntPtr.Zero;",
      "    EnumWindows((hWnd, lParam) => {",
      "      if (!IsWindowVisible(hWnd)) return true;",
      "      int len = GetWindowTextLength(hWnd);",
      "      if (len <= 0) return true;",
      "      var sb = new StringBuilder(len + 1);",
      "      GetWindowText(hWnd, sb, sb.Capacity);",
      "      if (sb.ToString().Contains(needle)) { found = hWnd; return false; }",
      "      return true;",
      "    }, IntPtr.Zero);",
      "    if (found == IntPtr.Zero) return false;",
      "    if (IsIconic(found)) ShowWindow(found, 9);",
      "    else ShowWindow(found, 5);",
      "    uint dummy = 0;",
      "    IntPtr fg = GetForegroundWindow();",
      "    uint fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out dummy) : 0;",
      "    uint targetThread = GetWindowThreadProcessId(found, out dummy);",
      "    uint curThread = GetCurrentThreadId();",
      "    if (fgThread != 0 && fgThread != curThread) AttachThreadInput(curThread, fgThread, true);",
      "    if (targetThread != 0 && targetThread != curThread) AttachThreadInput(curThread, targetThread, true);",
      "    SetWindowPos(found, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0040);",
      "    SetWindowPos(found, new IntPtr(-2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0040);",
      "    SwitchToThisWindow(found, true);",
      "    SetForegroundWindow(found);",
      "    if (targetThread != 0 && targetThread != curThread) AttachThreadInput(curThread, targetThread, false);",
      "    if (fgThread != 0 && fgThread != curThread) AttachThreadInput(curThread, fgThread, false);",
      "    return true;",
      "  }",
      "}",
      "'@",
      "if ([YdWinFocus]::FocusBySubstring('" + safeTag + "')) { Write-Output 'OK' } else { Write-Output 'MISS' }"
    ].join('\n');

    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    let out = '';
    child.stdout.on('data', (c) => (out += c.toString()));
    const timer = setTimeout(() => {
      try { child.kill(); } catch (e) {}
      resolve(false);
    }, 5000);
    child.on('exit', () => {
      clearTimeout(timer);
      resolve(out.indexOf('OK') >= 0);
    });
    child.on('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

async function focusAccountWindow(accId) {
  let inst = instances.get(accId);
  if (!inst || !inst.cdp || !inst.cdp.connected) {
    const acc = config.accounts.find((a) => a.id === accId);
    if (acc) await tryReconnectAccount(acc);
    inst = instances.get(accId);
  }
  if (!inst || !inst.cdp || !inst.cdp.connected) {
    throw new Error('该账号窗口未启动或未连接');
  }
  // 1. 先切到目标页签（确保该 Chrome 窗口标题栏同步为当前页签标题）
  if (inst.sharedMode && inst.targetId && inst.port) {
    await httpGetText('http://127.0.0.1:' + inst.port + '/json/activate/' + inst.targetId, 1500).catch(() => {});
  }
  await inst.cdp.send('Page.bringToFront', {}, 3000).catch(() => {});

  // 2. 临时给页面标题加唯一标记，再用 Win32 API 精准找到该窗口并强制恢复+置顶（绕过 Windows 后台切窗限制）
  const tag = '[YD_FOCUS_' + Math.random().toString(36).slice(2, 8) + ']';
  let origTitle = null;
  let winOk = false;
  try {
    origTitle = await inst.cdp.evalJson(
      '(function(){var t=document.title||"";document.title=' + JSON.stringify(tag) + '+" "+t;return t;})()'
    ).catch(() => null);
    await sleep(90);
    winOk = await focusWindowByTitleWin32(tag);
  } finally {
    if (origTitle !== null) {
      await inst.cdp.evalJson('document.title=' + JSON.stringify(origTitle)).catch(() => {});
    }
  }

  // 3. 兜底再发一次 Page.bringToFront
  if (!winOk) {
    await inst.cdp.send('Page.bringToFront', {}, 3000).catch(() => {});
  }
  addInstLog(inst, winOk ? '已切换置顶该账号浏览器窗口' : '已激活目标页签（若未置顶请检查系统权限）');
  return { ok: true, focused: winOk };
}

function normalizeRecruitCaps(value) {
  return {warlordWan:Math.max(0,Math.min(100000000,Number(value&&value.warlordWan)||0)),rarityWan:Math.max(0,Math.min(100000000,Number(value&&value.rarityWan)||0))};
}
async function syncRecruitCaps(inst) {
  if(!inst.cdp||!inst.cdp.connected)return;
  const caps=normalizeRecruitCaps(config.recruitCaps),signature=JSON.stringify(caps);
  if(inst.recruitCapsSignature===signature)return;
  const reply=await inst.cdp.evalJson('window.YDStarter && window.YDStarter.executeFleetCommand("set_recruit_caps",'+signature+')');
  if(reply&&reply.ok)inst.recruitCapsSignature=signature;
}

async function sendAccountCommand(accId, action, payload = {}) {
  if(config.islandOnly&&["start_starter","fill_and_start","start_daily","specialist_start"].includes(action))throw new Error("纯海岛模式中，不能启动其他任务");
  const inst = instances.get(accId);
  if (!inst || !inst.cdp || !inst.cdp.connected) {
    throw new Error('该账号未连接或尚未注入脚本');
  }
  if(action==='island_redeem'){
    const version=await inst.cdp.evalJson('window.YDStarter && window.YDStarter.islandModeVersion || 0');
    if(Number(version)<6){addInstLog(inst,'更新海岛兑换码流程');await attachAndInject(inst,false);}
    const ready=await inst.cdp.evalJson('window.YDStarter && window.YDStarter.islandModeVersion >= 6');
    if(!ready)throw new Error('海岛兑换码脚本更新未完成，请重注后重试');
  }
  // 手动点「起号」时也自动补填该账号的账号/密码/邀请码/区服，避免报错后密码被清空
  let realAction = action;
  let realPayload = payload;
  if (action === 'start_starter' && inst.acc) {
    realAction = 'fill_and_start';
    realPayload = {
      account: inst.acc.account || '',
      password: inst.acc.password || '',
      invite: inst.acc.invite || '',
      server: inst.acc.server || ''
    };
  }
  const res = await inst.cdp.evalJson(
    'window.YDStarter && window.YDStarter.executeFleetCommand(' + JSON.stringify(realAction) + ', ' + JSON.stringify(realPayload) + ')', /^island_|^role_rename$/.test(realAction), ['island_purchase','island_speed_max'].includes(realAction) ? 90000 : realAction==='island_login'?900000:realAction==='island_refill'?30000:15000
  );
  if(realAction==='specialist_start' && res && res.ok && inst.acc){
    inst.acc.specialistPlans=inst.acc.specialistPlans||{};inst.acc.specialistPlans[payload.type]=payload;saveConfig(config);
  }
  if(realAction!=='island_snapshot')addInstLog(inst, '执行指令：' + realAction);
  return res || { ok: false, reason: '脚本未返回结果，请重注最新脚本' };
}

// 启动或点刷新时，自动尝试重连之前打开、尚未关闭的隔离浏览器窗口（按账号记录的 lastPort）
async function tryReconnectAccount(acc) {
  if (!acc || !acc.lastPort) return false;
  const cur = instances.get(acc.id);
  if (cur && cur.cdp && cur.cdp.connected) return true;
  try {
    const list = await httpGetJson('http://127.0.0.1:' + acc.lastPort + '/json/list', 1500);
    const shared = Number(acc.lastPort) === Number(config.sharedCdpPort) && Number(config.sharedCdpPort) > 0;
    const target = (list || []).find(t => t.type === 'page' && t.webSocketDebuggerUrl && !String(t.url || '').startsWith('devtools://') &&
      (!shared || targetAccount(t.url || '') === String(acc.account || acc.id)) && claimTarget(acc, acc.lastPort, t));
    if (!target) return false;
    const cdp = new CdpClient(target.webSocketDebuggerUrl);
    await cdp.connect();
    const inst = cur || {
      id: acc.id,
      acc,
      port: acc.lastPort,
      proc: null,
      cdp: null,
      state: 'online',
      lastMsg: '',
      snapshot: null,
      logs: []
    };
    if (inst.cdp) inst.cdp.close();
    inst.cdp = cdp;
    inst.port = acc.lastPort;
    inst.targetId = target.id || '';
    inst.sharedMode = shared;
    inst.accMarker = shared ? '_yd_acc=' + encodeURIComponent(acc.account || acc.id) : '';
    inst.state = 'online';
    instances.set(acc.id, inst);
    if(config.islandOnly)await sendAccountCommand(acc.id,'island_mode',{enabled:true});
    addInstLog(inst, '已自动重连运行中的浏览器窗口（CDP端口 ' + acc.lastPort + '）');
    try {
      const snap = await cdp.evalJson('window.YDStarter && window.YDStarter.getFleetSnapshot ? window.YDStarter.getFleetSnapshot() : null');
      if (snap && typeof snap === 'object') inst.snapshot = snap;
    } catch (e) {}
    return true;
  } catch (e) {
    return false;
  }
}

let reconnectInFlight = null;
function reconnectExistingWindows() {
  if (reconnectInFlight) return reconnectInFlight;
  reconnectInFlight = reconnectExistingWindowsImpl().finally(() => { reconnectInFlight = null; });
  return reconnectInFlight;
}
async function reconnectExistingWindowsImpl() {
  let sharedPages = [];
  if (config.sharedCdpPort) {
    try {
      const list = await httpGetJson('http://127.0.0.1:' + config.sharedCdpPort + '/json/list', 1500);
      sharedPages = (list || []).filter((t) => t.type === 'page' && t.webSocketDebuggerUrl && !String(t.url || '').startsWith('devtools://'));
    } catch (e) {}
  }

  const jobs = config.accounts.map(async (a) => {
    try {
      const cur = instances.get(a.id);
      if (cur && cur.cdp && cur.cdp.connected) return true;
      // 优先匹配共享内核中的对应页签
      if (sharedPages.length) {
        const marker = '_yd_acc=' + encodeURIComponent(a.account || a.id);
        const t = sharedPages.find(p => targetAccount(p.url || '') === String(a.account || a.id) && claimTarget(a, config.sharedCdpPort, p));
        if (t) {
          const cdp = new CdpClient(t.webSocketDebuggerUrl);
          await cdp.connect();
          const inst = cur || {
            id: a.id,
            acc: a,
            port: config.sharedCdpPort,
            sharedMode: true,
            accMarker: marker,
            targetId: t.id || '',
            targetFps: getActivePerfMode().targetFps || 0,
            proc: null,
            cdp: null,
            state: 'online',
            lastMsg: '',
            snapshot: null,
            logs: []
          };
          if (inst.cdp) inst.cdp.close();
          inst.cdp = cdp;
          inst.sharedMode = true;
          inst.port = config.sharedCdpPort;
          inst.targetId = t.id || '';
          inst.state = 'online';
          instances.set(a.id, inst);
          addInstLog(inst, '已自动重连共享内核中的隔离窗口（端口 ' + config.sharedCdpPort + '）');
          try {
            const snap = await cdp.evalJson('window.YDStarter && window.YDStarter.getFleetSnapshot ? window.YDStarter.getFleetSnapshot() : null');
            if (snap && typeof snap === 'object') inst.snapshot = snap;
          } catch (e) {}
          return true;
        }
      }
      return await tryReconnectAccount(a);
    } catch (e) {
      return false;
    }
  });
  const res = await Promise.all(jobs);
  const okCnt = res.filter(Boolean).length;
  if (okCnt > 0) console.log('[Fleet] 已自动重连 ' + okCnt + ' 个运行中的浏览器窗口');
}

// Poll all connected instances once (used by both periodic timer and manual「刷新数据」button)
async function pollAllSnapshotsNow(tryReconnect = false) {
  if (tryReconnect) await reconnectExistingWindows();
  const jobs = [];
  for (const [, inst] of instances) {
    if (!inst.cdp || !inst.cdp.connected) continue;
    jobs.push((async () => {
      try {
        await syncRecruitCaps(inst);
        const snap = await inst.cdp.evalJson('window.YDStarter && window.YDStarter.getFleetSnapshot ? window.YDStarter.getFleetSnapshot() : null');
        if (snap && typeof snap === 'object') {
          inst.snapshot = snap;
          if(snap.islandOnly!==undefined&&!!snap.islandOnly!==!!config.islandOnly)await sendAccountCommand(inst.id,'island_mode',{enabled:!!config.islandOnly});
          if(islandCache.has(inst.id)||config.islandOnly){const sea=await sendAccountCommand(inst.id,'island_snapshot');if(sea&&sea.ok)islandCache.set(inst.id,sea);}
          if (inst.state !== 'online') inst.state = 'online';
        }
      } catch (e) {}
    })());
  }
  await Promise.all(jobs);
}

// Background poller: refresh live snapshots from all connected instances every 2.5s + check periodic auto-restart
setInterval(async () => {
  if (!config.islandOnly && config.autoRestartEnabled && nextAutoRestartAt > 0 && Date.now() >= nextAutoRestartAt && !restartAllInProgress && config.accounts.length > 0) {
    restartAllAccounts('定时自动重启（每 ' + config.autoRestartMinutes + ' 分钟）').catch(() => {});
  }
  await pollAllSnapshotsNow();
}, 2500);

function getDashboardHtml() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>跃动多开起号总控台</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Microsoft YaHei", sans-serif; background: #0b131c; color: #e4f0fb; font-size: 13px; }
  .wrap { max-width: 1600px; margin: 0 auto; padding: 14px; }
  .card { background: #111d2b; border: 1px solid #263d58; border-radius: 10px; padding: 14px; margin-bottom: 14px; }
  h1 { margin: 0 0 6px; font-size: 20px; color: #9fd0ff; }
  .sub { color: #88a6c4; font-size: 12px; margin-bottom: 10px; }
  .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 8px; }
  input, textarea, select { background: #0a1420; border: 1px solid #304b69; color: #e9f4ff; border-radius: 6px; padding: 7px 9px; font-size: 12px; }
  input:focus, textarea:focus, select:focus { outline: none; border-color: #6ab0ff; }
  button { cursor: pointer; border-radius: 6px; padding: 7px 12px; font-size: 12px; font-weight: bold; border: 1px solid #486b91; background: #1c3654; color: #eaf4ff; }
  button:hover { filter: brightness(1.12); }
  .btn-green { background: #1f5c35; border-color: #6fd892; }
  .btn-red { background: #6b2924; border-color: #e07b72; }
  .btn-gold { background: #5c4019; border-color: #e2be68; color: #fff1c7; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 8px; border-bottom: 1px solid #1d3147; text-align: left; font-size: 12px; }
  th { background: #162638; color: #9fc7f0; }
  .badge { display: inline-block; padding: 2px 7px; border-radius: 99px; font-size: 11px; }
  .b-on { background: #184a2a; color: #8af0a8; }
  .b-run { background: #4d3712; color: #ffd97d; }
  .b-off { background: #263240; color: #9ab0c4; }
  .b-err { background: #5a2220; color: #ffa49c; }
  .logs { background: #070d14; border: 1px solid #22374f; border-radius: 8px; padding: 10px; height: 220px; overflow: auto; font: 12px/1.5 Consolas, monospace; color: #b5d3ea; white-space: pre-wrap; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h1>跃动多开起号总控台（便携版 v25）</h1><p><a href="/island" style="color:#7ee0d3">🏝 切换海岛指挥台 →</a> <button onclick="restoreNormalMode()">恢复普通模式</button></p>
    <div class="sub">每个账号独立浏览器隔离目录（绝不串号） · 自动禁用 Chrome/Edge 后台节流（最小化/切后台永不暂停） · 自动拉取最新脚本</div>
    <div class="sub" style="color:#ffd97d">新增日常：魂卡成长至超凡 · 自动加入联盟 · 家园种植与升级。可在游戏内起号控制台的日常任务清单中开关。</div>
    <div class="row">
      <label style="flex:1;min-width:260px">游戏网址：<input id="gameUrl" style="width:100%;margin-top:4px" placeholder="粘贴你的游戏登录页网址（如 https://...）" /></label>
      <label style="flex:1;min-width:260px">脚本加载器 URL：<input id="loaderUrl" style="width:100%;margin-top:4px" /></label>
    </div>
    <div class="row">
      <label style="flex:1;min-width:280px">本机浏览器路径（自动识别 Edge/Chrome）：<input id="browserPath" style="width:100%;margin-top:4px" /></label>
      <label style="margin-top:16px"><input id="autoStartOnLaunch" type="checkbox" /> 启动窗口后自动填号并点「开始起号」</label>
    </div>
    <div class="row">
      <label>性能模式：
        <select id="perfMode" style="min-width:340px">
          <option value="standard">标准模式（独立进程 · 原画质 · 约1.3~1.5GB/号）</option>
          <option value="balanced">均衡省内存（共享内核隔离窗口 · 12帧 · 约650~850MB/号）</option>
          <option value="extreme">极致多开（共享内核小窗 · 5帧低缩放 · 约500~650MB/号）</option>
        </select>
      </label>
      <span style="color:#88a6c4;font-size:11px">切换模式后点「保存全局设置」并「重启当前运行窗口」生效</span>
    </div>
    <div class="row">
      <label><input id="autoRestartEnabled" type="checkbox" /> 开启定时重启</label>
      <label>间隔（分钟）：<input id="autoRestartMinutes" type="number" min="5" max="1440" style="width:80px" /></label>
      <label>重启范围：<select id="autoRestartScope" onchange="markRestartDraft()"><option value="active">当前正在练号的账号</option><option value="running">当前已打开的账号窗口</option><option value="batches">选定批次内已打开的窗口</option></select></label><span id="restartCountdown" style="color:#ffd97d;font-size:12px"></span>
      <label>群雄战力上限（万）<input id="warlordCapWan" type="number" min="0" step="100" style="width:100px" /></label>
      <label>秘宝战力上限（万）<input id="rarityCapWan" type="number" min="0" step="100" style="width:100px" /></label>
      <span style="color:#88a6c4;font-size:11px">0不限；达到上限停止该项招募、培养和补给；单次提升可能略超目标</span>
      <button class="btn-green" onclick="saveGlobal()">保存并下发全局设置</button>
    </div>
  </div>

  <div class="card">
    <div class="row" style="justify-content:space-between">
      <div>
        <strong style="color:#9fd0ff;font-size:14px">账号管理与一键批量操作</strong>
        <span id="fleetSummaryBar" style="margin-left:10px;color:#8fc6ff;font-size:12px"></span>
      </div>
      <div class="row" style="margin:0">
        <button id="btnRefreshNow" onclick="manualRefresh()">刷新数据</button>
        <button id="btnDetailMode" class="btn-gold" onclick="toggleDetailMode()">详细信息：关</button>
        <button onclick="exportCsv()">导出CSV</button>
        <button class="btn-gold" onclick="exportSettings()">导出配置</button>
        <button onclick="document.getElementById('configFile').click()">导入配置</button>
        <input id="configFile" type="file" accept=".json,application/json" style="display:none" onchange="importSettings(this)" />
        <button class="btn-green" onclick="batchAction('launch_all')">一键全部启动窗口</button>
        <button class="btn-gold" onclick="batchAction('restart_all')">重启当前运行窗口</button>
        <button class="btn-green" onclick="batchAction('start_starter')">全部开始起号</button>
        <button class="btn-red" onclick="batchAction('stop_starter')">全部停止起号</button>
        <button class="btn-gold" onclick="batchAction('start_daily')">全部跑日常</button>
        <button onclick="batchAction('stop_daily')">全部停日常</button>
        <button class="btn-red" onclick="batchAction('close_all')">全部关闭窗口</button>
      </div>
    </div>
    <div class="row">
      <input id="addAcc" placeholder="账号" style="width:150px" />
      <input id="addPwd" type="password" placeholder="密码" style="width:130px" />
      <input id="addSrv" placeholder="区服关键字（如 9区）" style="width:140px" />
      <input id="addInv" placeholder="邀请码（可选）" style="width:110px" />
      <button class="btn-green" onclick="addSingle()">+ 添加账号</button>
      <button onclick="toggleBatchBox()">批量粘贴导入</button>
    </div>
    <div id="batchBox" style="display:none;margin-bottom:10px">
      <textarea id="batchText" rows="4" style="width:100%" placeholder="每行一个账号，逗号或空格分隔：账号,密码,区服,邀请码&#10;例如：&#10;20430378611,123456,9区,w888"></textarea>
      <div class="row" style="margin-top:6px"><button class="btn-green" onclick="importBatch()">确认导入</button></div>
    </div>

    <div id="fleetBatchPanel" style="border:1px solid #35526e;border-radius:10px;padding:14px;margin:12px 0">
      <strong style="color:#9fd0ff">自定义练号批次</strong>
      <p class="sub">勾选账号后保存为批次。支持多选批次；重复账号只操作一次。重启只处理范围内已打开的窗口，不拉起已关闭的账号。启动批次可开启尚未运行的账号。</p>
      <div class="row"><button onclick="selectAllFleetAccounts(true)">勾选当前列表全部</button><button onclick="selectAllFleetAccounts(false)">清空账号选择</button><span id="fleetSelectedCount"></span><input id="fleetBatchName" placeholder="新批次名称，例如第二批10号"><button class="btn-green" onclick="saveFleetBatch()">将勾选账号保存为新批次</button><select id="fleetBatchFilter" onchange="refresh()"><option value="">显示全部账号</option></select></div>
      <div id="fleetBatchList"></div>
      <div class="row" style="margin-top:10px"><button onclick="runFleetSelection('restart')">重启勾选账号</button><button class="btn-gold" onclick="runFleetBatch('restart')">重启选中批次</button><button class="btn-green" onclick="runFleetBatch('launch')">启动选中批次</button><button class="btn-red" onclick="runFleetBatch('close')">关闭选中批次</button><button onclick="cancelFleetOperation()">取消后续操作</button></div>
      <div id="fleetOperationStatus" class="sub"></div>
      <div class="sub">默认定时范围为正在运行起号、日常或专项的账号；已完成但窗口保留的号不会按此范围重启。选定批次模式请勾选下面的「定时包含」，再保存全局设置。</div>
    </div>
    <table>
      <thead id="thead">
        <tr>
          <th>账号 / 区服</th>
          <th>等级 / 总战力</th>
          <th>群雄 / 秘宝战力</th>
          <th>魔兽（出战 / 助战）</th>
          <th>战宠（出战 / 助战）</th>
          <th>战魂（品阶 / 星数）</th>
          <th>状态 / 进度</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody id="tbody"></tbody>
    </table>
  </div>

  <div class="card">
    <div id="logTitle" style="color:#9fc7f0;font-weight:bold;margin-bottom:6px">实时日志（点击某账号的「日志」按钮切换）</div>
    <div id="logBody" class="logs">暂无日志</div>
  </div>
</div>

<script>
let selectedId = '';
let lastData = null;
let detailMode = false;

function toggleDetailMode() {
  detailMode = !detailMode;
  const b = document.getElementById('btnDetailMode');
  if (b) {
    b.textContent = detailMode ? '详细信息：开（点此切回简版）' : '详细信息：关';
    b.className = detailMode ? 'btn-green' : 'btn-gold';
  }
  if (lastData) renderTable(lastData);
}

async function manualRefresh() {
  const b = document.getElementById('btnRefreshNow');
  if (b) { b.disabled = true; b.textContent = '刷新中...'; }
  try {
    await api('/api/refresh', {});
    await refresh();
  } finally {
    if (b) { b.disabled = false; b.textContent = '刷新数据'; }
  }
}

async function exportSettings() {
  try {
    const r = await fetch('/api/config/export');
    if (!r.ok) throw new Error('配置导出失败');
    const data = await r.json();
    const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'});
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href=url;a.download='跃动总控配置_'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    alert('配置已导出，包含账号密码，请自行保管。' + (data.settingsNotRead.length ? ' 有'+data.settingsNotRead.length+'个账号未连接，只导出其上次已保存的日常配置；完整备份前请先启动这些账号。' : ' 已包含在线账号日常任务配置。'));
  } catch(e) { alert(e.message); }
}
async function importSettings(input) {
  const file=input.files[0];if(!file)return;
  try {
    if(file.size>10*1024*1024)throw new Error('文件不能超过10MB');
    const data=JSON.parse(await file.text());
    if(!confirm('导入会替换当前账号列表和全局配置。请先关闭全部游戏窗口；现有配置会自动备份。是否导入？'))return;
    const r=await api('/api/config/import',data);
    if(r.ok){selectedId='';await refresh();alert('配置已恢复。浏览器路径已按本机重新检测；启动账号时恢复日常配置。');}
  }catch(e){alert('导入失败：'+e.message);}finally{input.value='';}
}

let specialistModal = null;
async function openSpecialist(id) {
  if(specialistModal)specialistModal.remove();
  const modal=document.createElement('div');specialistModal=modal;modal.dataset.accountId=id;
  modal.style.cssText='position:fixed;inset:0;background:#0009;z-index:10000;display:flex;align-items:center;justify-content:center';
  const card=document.createElement('div');card.style.cssText='width:min(760px,94vw);max-height:90vh;overflow:auto;background:#122438;border:1px solid #6689ac;border-radius:12px;padding:20px;color:#dfedff';modal.appendChild(card);
  card.innerHTML='<div style="display:flex;justify-content:space-between"><b style="font-size:18px;color:#ffd97d">单账号专项强化</b><button data-close>关闭</button></div><p data-account></p><p style="color:#a7bfd6">启动后停止该账号起号与日常，等待旧任务退出后执行专项；其他账号继续。预算为0时不购买，只用现有资源。</p><div class="row"><label>强化方向 <select data-type><option value="warlord">群雄强化</option><option value="rarity">秘宝强化</option><option value="pet">魔兽强化</option></select></label><label>钻石上限 <input data-dia type="number" min="0" value="0" style="width:110px"></label><label>代金券上限 <input data-voucher type="number" min="0" value="0" style="width:110px"></label><label data-pet style="display:none">强化目标 <input data-target type="number" min="1" max="25" value="25" style="width:65px"></label></div><p data-route style="color:#9fd8ff"></p><div data-packs></div><p style="color:#9fb5c8;font-size:12px">每项数量为本次最多购买的礼包份数，每次买1份。限时礼包需游戏内已触发；下单即预留预算，失败也不自动追加。</p><div class="row"><button data-start class="btn-green">开始专项</button><button data-stop class="btn-red">停止专项</button><span data-status style="color:#ffd97d"></span></div><div style="display:flex;justify-content:space-between;margin-top:12px"><b>专项实时日志</b><button data-reload>重注并重新读取配置</button></div><pre data-special-logs style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto;background:#091725;border:1px solid #35516b;border-radius:7px;padding:10px;color:#bcd8ed;font:12px/1.6 monospace">等待读取专项配置...</pre>';
  document.body.appendChild(modal);
  const account=(lastData&&lastData.items||[]).find(x=>x.id===id);card.querySelector('[data-account]').textContent='账号：'+(account?account.account:id);
  const type=card.querySelector('[data-type]'),packs=card.querySelector('[data-packs]'),status=card.querySelector('[data-status]');let defs=[];
  modal.localLogs=[];
  function localLog(text){modal.localLogs.push('['+new Date().toLocaleTimeString()+'] '+text);if(modal.localLogs.length>30)modal.localLogs.shift();card.querySelector('[data-special-logs]').textContent=modal.localLogs.join(String.fromCharCode(10));}
  card.querySelector('[data-reload]').onclick=async function(){this.disabled=true;try{localLog('正在重注该账号最新脚本...');const r=await api('/api/instance/reinject',{id});if(r.error||r.ok===false){localLog('重注失败：'+(r.reason||r.error));return;}localLog('重注完成，重新读取专项配置');await load();}catch(e){localLog('重注异常：'+e.message);}finally{this.disabled=false;}};
  async function load(){
    status.textContent='读取游戏配置...';packs.textContent='';card.querySelector('[data-start]').disabled=true;
    const r=await api('/api/instance/cmd',{id,action:'specialist_info',payload:{type:type.value}});
    if(!r.ok){status.textContent=r.reason==='unknown_action'?'当前页签脚本过旧，请点下方“重注并重新读取配置”':r.reason||r.error||'请重注最新起号脚本后重试';localLog('读取失败：'+status.textContent);return;}
    localLog('配置读取成功，当前方向：'+type.options[type.selectedIndex].text);
    defs=r.packs;card.querySelector('[data-pet]').style.display=type.value==='pet'?'':'none';
    card.querySelector('[data-route]').textContent=type.value==='warlord'?'群雄招募 → 群雄培养 → 缺玉符时扭蛋、开箱补足 → 返回培养':type.value==='rarity'?'秘宝招募 → 秘宝激活、升星、升级':'魔兽开蛋、合成、升阶 → 补经验升级 → 强化；缺材料按勾选礼包补给';
    const savedAccount=(lastData.config.accounts||[]).find(a=>a.id===id),saved=savedAccount&&savedAccount.specialistPlans&&savedAccount.specialistPlans[type.value];
    card.querySelector('[data-dia]').value=saved?saved.diamondBudget:0;card.querySelector('[data-voucher]').value=saved?saved.voucherBudget:0;
    defs.forEach(d=>{const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:1fr 90px;gap:8px;padding:9px 0;border-top:1px solid #2e4964';const label=document.createElement('div');label.textContent=d.name+' · '+d.cash+'代金券/份 · '+d.desc+(d.limit===null?'':' · 剩余限购'+d.limit)+(d.triggered?' · 已触发':'');const input=document.createElement('input');input.type='number';input.min=0;input.max=9999;input.value=saved&&saved.packs?saved.packs[d.id]||0:0;input.dataset.packId=d.id;input.style.width='75px';row.appendChild(label);row.appendChild(input);packs.appendChild(row);});
    card.querySelector('[data-start]').disabled=false;status.textContent='配置购买额度后启动';
  }
  type.onchange=()=>load().catch(e=>status.textContent=e.message);
  card.querySelector('[data-close]').onclick=()=>{modal.remove();specialistModal=null;};
  card.querySelector('[data-start]').onclick=async function(){
    const quantities={};packs.querySelectorAll('[data-pack-id]').forEach(i=>quantities[i.dataset.packId]=Math.max(0,Math.floor(Number(i.value)||0)));
    this.disabled=true;try{const r=await api('/api/instance/cmd',{id,action:'specialist_start',payload:{type:type.value,diamondBudget:Number(card.querySelector('[data-dia]').value)||0,voucherBudget:Number(card.querySelector('[data-voucher]').value)||0,enhanceTarget:Number(card.querySelector('[data-target]').value)||25,packs:quantities}});status.textContent=r.ok?'专项已启动，等待账号旧任务退出':r.reason||r.error||'启动失败';localLog(status.textContent);await refresh();}finally{this.disabled=false;}
  };
  card.querySelector('[data-stop]').onclick=async()=>{const r=await api('/api/instance/cmd',{id,action:'specialist_stop'});status.textContent=r.ok?'已请求停止':r.reason||'停止失败';};
  await load();
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-special-id]');if(button)openSpecialist(button.dataset.specialId).catch(e=>alert(e.message));});
setInterval(()=>{
  if(!specialistModal||!lastData)return;const item=lastData.items.find(i=>i.id===specialistModal.dataset.accountId),state=item&&item.snapshot&&item.snapshot.specialist;
  if(!state||!state.startedAt)return;
  const logBox=specialistModal.querySelector('[data-special-logs]');
  const text=(specialistModal.localLogs||[]).concat(state.logs||[]).join(String.fromCharCode(10));
  if(logBox.textContent!==text){const top=logBox.scrollTop,follow=logBox.scrollHeight-logBox.clientHeight-top<30;logBox.textContent=text;logBox.scrollTop=follow?logBox.scrollHeight:top;}
  specialistModal.querySelector('[data-reload]').disabled=!!state.running;
  specialistModal.querySelector('[data-status]').textContent=(state.running?'运行中：':'已结束：')+state.phase+' · '+state.message+' · 钻石 '+(state.diamondSpent||0)+'/'+(state.diamondBudget||0)+' · 代金券预留 '+state.voucherSpent+'/'+state.voucherBudget;
},1000);

function exportCsv() {
  if (!lastData || !lastData.items) return;
  const header = ['账号','角色','区服','等级','总战力','群雄战力','秘宝战力','钻石','宝箱','传奇玉符','极品矿','血符Lv','至尊件数','精炼最低','魔兽出战','魔兽助战','战宠出战','战宠助战','战魂','状态进度'];
  const rows = [header.join(',')];
  lastData.items.forEach(it => {
    const s = it.snapshot || {};
    const cols = [
      it.account, s.roleName || '', s.serverName || it.server || '', s.lv || 0, s.power || 0,
      s.warlordPower || 0, s.rarityPower || 0, s.diamonds || 0, s.chests || 0, s.yufu || 0,
      s.superOre || 0, s.hpRuneLv || 0, s.supremeCnt || 0, s.minRefineStar || 0,
      s.petMain || '', s.petAssists || '', s.partnerMain || '', s.partnerAssists || '',
      s.einherjarText || '', s.taskText || s.statusText || ''
    ].map(v => '"' + String(v).replace(/"/g, '""') + '"');
    rows.push(cols.join(','));
  });
  const blob = new Blob(['\\uFEFF' + rows.join('\\r\\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '跃动多开账号报表_' + new Date().toISOString().slice(0,16).replace(/[:T]/g,'-') + '.csv';
  a.click();
}

async function api(url, body) {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  if (j.error) alert(j.error);
  return j;
}

function toggleBatchBox() {
  const el = document.getElementById('batchBox');
  el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

async function saveGlobal() {
  const saved=await api('/api/config', {
    gameUrl: document.getElementById('gameUrl').value.trim(),
    loaderUrl: document.getElementById('loaderUrl').value.trim(),
    browserPath: document.getElementById('browserPath').value.trim(),
    autoStartOnLaunch: document.getElementById('autoStartOnLaunch').checked,
    autoRestartEnabled: document.getElementById('autoRestartEnabled').checked,
    autoRestartMinutes: Math.max(5, Math.min(1440, Number(document.getElementById('autoRestartMinutes').value) || 60)),
    autoRestartScope:document.getElementById('autoRestartScope').value,autoRestartBatchIds:[...fleetDraftBatchIds],
    recruitCaps:{warlordWan:Number(document.getElementById('warlordCapWan').value)||0,rarityWan:Number(document.getElementById('rarityCapWan').value)||0},
    perfMode: document.getElementById('perfMode').value || 'standard'
  });
  if(!saved.error)fleetRestartDirty=false;refresh();
}

async function addSingle() {
  const account = document.getElementById('addAcc').value.trim();
  const password = document.getElementById('addPwd').value;
  const server = document.getElementById('addSrv').value.trim();
  const invite = document.getElementById('addInv').value.trim();
  if (!account) return alert('请填写账号');
  await api('/api/accounts/add', { accounts: [{ account, password, server, invite }] });
  document.getElementById('addAcc').value = '';
  document.getElementById('addPwd').value = '';
  refresh();
}

async function importBatch() {
  const lines = document.getElementById('batchText').value.split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);
  const accounts = lines.map(l => {
    const p = l.split(/[,，\\t\\s]+/);
    return { account: p[0] || '', password: p[1] || '', server: p[2] || '', invite: p[3] || '' };
  }).filter(a => a.account);
  if (!accounts.length) return alert('未解析到有效账号');
  await api('/api/accounts/add', { accounts });
  document.getElementById('batchText').value = '';
  document.getElementById('batchBox').style.display = 'none';
  refresh();
}

async function delAcc(id) {
  if (!confirm('确认删除该账号配置？')) return;
  await api('/api/accounts/delete', { id });
  refresh();
}

async function act(id, type) {
  if (type === 'launch') await api('/api/instance/launch', { id });
  else if (type === 'focus') await api('/api/instance/focus', { id });
  else if (type === 'reinject') await api('/api/instance/reinject', { id });
  else if (type === 'close') await api('/api/instance/close', { id });
  else await api('/api/instance/cmd', { id, action: type });
  refresh();
}

async function batchAction(type) {
  await api('/api/batch', { action: type });
  refresh();
}

function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

const fleetSelectedAccounts=new Set(),fleetSelectedBatches=new Set();let fleetRestartDirty=false,fleetDraftScope='active',fleetDraftBatchIds=new Set();
function markRestartDraft(){fleetRestartDirty=true;fleetDraftScope=document.getElementById('autoRestartScope').value;}
function renderFleetBatches(data){
  if(!fleetRestartDirty){fleetDraftScope=data.config.autoRestartScope||'active';fleetDraftBatchIds=new Set(data.config.autoRestartBatchIds||[]);}
  document.getElementById('autoRestartScope').value=fleetDraftScope;
  const batches=data.config.restartBatches||[];for(const id of fleetSelectedAccounts)if(!data.items.some(a=>a.id===id))fleetSelectedAccounts.delete(id);for(const id of fleetSelectedBatches)if(!batches.some(b=>b.id===id))fleetSelectedBatches.delete(id);for(const id of fleetDraftBatchIds)if(!batches.some(b=>b.id===id))fleetDraftBatchIds.delete(id);const filter=document.getElementById('fleetBatchFilter'),old=filter.value;
  filter.innerHTML='<option value="">显示全部账号</option><option value="unassigned">仅未分批账号</option>'+batches.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name)+' ('+b.accountIds.length+')</option>').join('');filter.value=old;
  document.getElementById('fleetBatchList').innerHTML=batches.map(b=>'<div class="row" style="padding:7px 0;border-bottom:1px solid #263d52"><label><input type="checkbox" data-select-batch="'+esc(b.id)+'" '+(fleetSelectedBatches.has(b.id)?'checked':'')+'> '+esc(b.name)+' · '+b.accountIds.length+'号</label><label style="color:#e9c77c"><input type="checkbox" data-timer-batch="'+esc(b.id)+'" '+(fleetDraftBatchIds.has(b.id)?'checked':'')+'> 定时包含</label><button data-view-batch="'+esc(b.id)+'">选中成员</button><button data-save-batch="'+esc(b.id)+'">用勾选账号更新成员</button><button data-rename-batch="'+esc(b.id)+'">改名</button><button data-delete-batch="'+esc(b.id)+'">删除批次</button></div>').join('')||'<p class="sub">尚未创建批次。先勾选下方账号，再输入名称创建。</p>';
  document.getElementById('fleetSelectedCount').textContent='已勾选 '+fleetSelectedAccounts.size+' 号 / '+fleetSelectedBatches.size+' 批次';
  const op=data.fleetOperation||{},labels={restart:'重启',launch:'启动',close:'关闭'};
  document.getElementById('fleetOperationStatus').textContent=(op.action?(labels[op.action]||op.action)+' · '+(op.running?'执行中':'已结束')+' · '+(op.rows||[]).filter(r=>r.endedAt||r.status==='已取消').length+'/'+(op.rows||[]).length+(op.message?' · '+op.message:'')+'：'+(op.rows||[]).map(r=>{const a=data.items.find(a=>a.id===r.id);return (a&&(a.label||a.account)||r.id)+' '+r.status+(r.message?'（'+r.message+'）':'');}).join(' / '):'批次操作尚未开始');
}
function visibleFleetAccounts(){const filter=document.getElementById('fleetBatchFilter').value,batches=lastData.config.restartBatches||[];if(!filter)return lastData.items;if(filter==='unassigned')return lastData.items.filter(a=>!batches.some(b=>b.accountIds.includes(a.id)));const ids=batches.find(b=>b.id===filter)?.accountIds||[];return lastData.items.filter(a=>ids.includes(a.id));}
function selectAllFleetAccounts(checked){if(!checked)fleetSelectedAccounts.clear();else visibleFleetAccounts().forEach(a=>fleetSelectedAccounts.add(a.id));refresh();}
async function saveFleetBatch(id){const name=id?undefined:document.getElementById('fleetBatchName').value.trim();if(!fleetSelectedAccounts.size)return alert('请先勾选账号');if(!id&&!name)return alert('请输入批次名称');const r=await api('/api/account-batches',{id,name,accountIds:[...fleetSelectedAccounts]});if(!r.error)document.getElementById('fleetBatchName').value='';refresh();}
async function runFleetSelection(action,id){const ids=id?[id]:[...fleetSelectedAccounts];if(!ids.length)return alert('请先勾选账号');const r=await api('/api/fleet-operation',{action,selection:{kind:'accounts',ids}});if(r.message)alert(r.message);refresh();}
async function runFleetBatch(action){const batchIds=[...fleetSelectedBatches];if(!batchIds.length)return alert('请先选择批次');const r=await api('/api/fleet-operation',{action,batchIds,selection:{kind:'batches',batchIds}});if(r.message)alert(r.message);refresh();}
async function cancelFleetOperation(){await api('/api/fleet-operation/cancel',{});refresh();}
document.addEventListener('change',function(e){const t=e.target;if(t.dataset.fleetAccount){t.checked?fleetSelectedAccounts.add(t.dataset.fleetAccount):fleetSelectedAccounts.delete(t.dataset.fleetAccount);}if(t.dataset.selectBatch){t.checked?fleetSelectedBatches.add(t.dataset.selectBatch):fleetSelectedBatches.delete(t.dataset.selectBatch);}if(t.dataset.timerBatch){fleetRestartDirty=true;t.checked?fleetDraftBatchIds.add(t.dataset.timerBatch):fleetDraftBatchIds.delete(t.dataset.timerBatch);}if(lastData)renderFleetBatches(lastData);});
document.addEventListener('click',async function(e){const b=e.target.closest('button');if(!b)return;try{if(b.dataset.restartId){await runFleetSelection('restart',b.dataset.restartId);return;}if(b.dataset.viewBatch){fleetSelectedAccounts.clear();(lastData.config.restartBatches.find(x=>x.id===b.dataset.viewBatch)?.accountIds||[]).forEach(id=>fleetSelectedAccounts.add(id));refresh();return;}if(b.dataset.saveBatch){await saveFleetBatch(b.dataset.saveBatch);return;}if(b.dataset.renameBatch){const name=prompt('输入批次新名称');if(name!==null){await api('/api/account-batches',{id:b.dataset.renameBatch,name});refresh();}return;}if(b.dataset.deleteBatch&&confirm('只删除批次分组，不删除账号，继续？')){await api('/api/account-batches',{action:'delete',id:b.dataset.deleteBatch});refresh();}}catch(e){alert(e.message);}});

document.addEventListener('click',async function(e){var b=e.target.closest('[data-rename-id]');if(!b)return;var name=prompt('输入账号显示名（本地备注，不修改登录账号）：');if(name===null)return;try{var r=await api('/api/accounts/rename',{id:b.dataset.renameId,name:name});if(r.error)alert(r.error);else await refresh();}catch(e){alert(e.message);}});
async function restoreNormalMode(){const r=await api('/api/island/mode',{enabled:false});if(r.failed)alert('已退出纯海岛，但有'+r.failed+'个账号未同步');await refresh();}
async function refresh() {
  const data = await api('/api/state');
  lastData = data;
  renderFleetBatches(data);
  if (!document.activeElement || !['gameUrl','loaderUrl','browserPath','autoRestartMinutes','perfMode','warlordCapWan','rarityCapWan'].includes(document.activeElement.id)) {
    document.getElementById('gameUrl').value = data.config.gameUrl || '';
    document.getElementById('loaderUrl').value = data.config.loaderUrl || '';
    document.getElementById('browserPath').value = data.config.browserPath || '';
    document.getElementById('autoStartOnLaunch').checked = !!data.config.autoStartOnLaunch;
    document.getElementById('autoRestartEnabled').checked = !!data.config.autoRestartEnabled;
    document.getElementById('autoRestartMinutes').value = data.config.autoRestartMinutes || 60;
    document.getElementById('warlordCapWan').value = (data.config.recruitCaps||{}).warlordWan||0;
    document.getElementById('rarityCapWan').value = (data.config.recruitCaps||{}).rarityWan||0;
    const pm = document.getElementById('perfMode');
    if (pm) pm.value = data.config.perfMode || 'standard';
  }
  const cdEl = document.getElementById('restartCountdown');
  if (cdEl) {
    if (data.restartAllInProgress) {
      cdEl.textContent = '正在执行所选账号/批次操作...';
    } else if (data.config.autoRestartEnabled && data.nextAutoRestartAt > 0) {
      const rem = Math.max(0, Math.floor((data.nextAutoRestartAt - Date.now()) / 1000));
      const mm = Math.floor(rem / 60);
      const ss = rem % 60;
      cdEl.textContent = '距下次自动重启：' + mm + '分' + String(ss).padStart(2, '0') + '秒';
    } else {
      cdEl.textContent = '定时重启已关闭';
    }
  }
  function fmtPower(n) {
    n = Number(n) || 0;
    if (n <= 0) return '-';
    if (n >= 100000000) return (n / 100000000).toFixed(2) + '亿';
    if (n >= 10000) return (n / 10000).toFixed(1) + '万';
    return String(Math.floor(n));
  }

  renderTable(data);
}

function renderTable(data) {
  function fmtPower(n) {
    n = Number(n) || 0;
    if (n <= 0) return '-';
    if (n >= 100000000) return (n / 100000000).toFixed(2) + '亿';
    if (n >= 10000) return (n / 10000).toFixed(1) + '万';
    return String(Math.floor(n));
  }
  const items = visibleFleetAccounts();
  let onlineN = 0, runN = 0, lv165N = 0, errN = 0;
  items.forEach(it => {
    const s = it.snapshot || {};
    if (it.state === 'online') onlineN++;
    if (s.running) runN++;
    if ((s.lv || 0) >= 165) lv165N++;
    if ((s.dailyErrorCount || 0) > 0) errN += s.dailyErrorCount;
  });
  const sumBar = document.getElementById('fleetSummaryBar');
  if (sumBar) {
    sumBar.textContent = '在线 ' + onlineN + '/' + items.length + ' · 起号中 ' + runN + ' · ≥165级 ' + lv165N + (errN > 0 ? ' · 异常 ' + errN : '');
  }

  const thead = document.getElementById('thead');
  if (thead) {
    thead.innerHTML = detailMode
      ? '<tr><th>账号 / 区服</th><th>等级 / 总战力 / 装备</th><th>核心资源（钻/箱/玉符/极品矿/血符）</th><th>群雄 / 秘宝 / 试炼</th><th>魔兽（出战 / 助战）</th><th>战宠（出战 / 助战）</th><th>战魂 & 状态异常</th><th>操作</th></tr>'
      : '<tr><th>账号 / 区服</th><th>等级 / 总战力</th><th>群雄 / 秘宝战力</th><th>魔兽（出战 / 助战）</th><th>战宠（出战 / 助战）</th><th>战魂（品阶 / 星数）</th><th>状态 / 进度</th><th>操作</th></tr>';
  }

  const tbody = document.getElementById('tbody');
  tbody.innerHTML = items.map(it => {
    const s = it.snapshot || {};
    const cap=lastData.config.recruitCaps||{},applied=s.recruitPowerCaps||{};
    const capSynced=Number(cap.warlordWan||0)===Number(applied.warlordWan||0)&&Number(cap.rarityWan||0)===Number(applied.rarityWan||0)&&!!s.recruitPowerCaps;
    const capText='<div style="font-size:11px;color:#9fb5c8">战力上限：'+(capSynced?'已下发':'待下发，请重注')+' · 群雄'+(cap.warlordWan||'不限')+' / 秘宝'+(cap.rarityWan||'不限')+'万</div>';
    const pwr = fmtPower(s.power);
    const wPwr = fmtPower(s.warlordPower);
    const rPwr = fmtPower(s.rarityPower);
    const stMap = { stopped: ['未启动','b-off'], starting: ['启动中','b-run'], connecting: ['连接中','b-run'], injecting: ['注入中','b-run'], injected: ['已注入','b-run'], online: ['在线','b-on'], error: ['异常','b-err'] };
    const [stTxt, stCls] = stMap[it.state] || ['未启动','b-off'];
    const runTxt = s.running ? '<span class="badge b-on">起号中</span>' : '';
    const dTxt = s.dailyRunning ? '<span class="badge b-run">日常(' + (s.dailyActiveCount || 0) + ')</span>' : '';
    if(s.specialist && s.specialist.running){s.taskText='专项 · '+s.specialist.phase+'：'+s.specialist.message;}
    const isAlive = it.state !== 'stopped';
    let actBtns = '<td style="white-space:nowrap">' +
      (!isAlive
        ? '<button class="btn-green" onclick="act(\\'' + it.id + '\\',\\'launch\\')">启动</button> '
        : '<button class="btn-green" onclick="act(\\'' + it.id + '\\',\\'focus\\')" title="切换置顶该浏览器窗口">切窗</button> ' +
          '<button onclick="act(\\'' + it.id + '\\',\\'reinject\\')">重注</button> ' +
          '<button class="' + (s.running ? 'btn-red' : 'btn-green') + '" onclick="act(\\'' + it.id + '\\',\\'' + (s.running ? 'stop_starter' : 'start_starter') + '\\')">' + (s.running ? '停起号' : '起号') + '</button> ' +
          '<button class="btn-gold" onclick="act(\\'' + it.id + '\\',\\'' + (s.dailyRunning ? 'stop_daily' : 'start_daily') + '\\')">' + (s.dailyRunning ? '停日常' : '日常') + '</button> ' +
          '<button class="btn-red" onclick="act(\\'' + it.id + '\\',\\'close\\')">关窗</button> ') +
      '<button onclick="selectLog(\\'' + it.id + '\\')">日志</button> ' +
      '<button onclick="delAcc(\\'' + it.id + '\\')">删</button>' +
    '</td>';
    if(isAlive)actBtns=actBtns.replace('</td>','<button data-restart-id="'+esc(it.id)+'">重启本号</button></td>');
    actBtns=actBtns.replace('</td>','<button data-rename-id="'+esc(it.id)+'">改名</button> ');
    actBtns=actBtns.replace('</td>','<button class="btn-gold" data-special-id="'+esc(it.id)+'">专项强化</button></td>');
    const batchNames=(data.config.restartBatches||[]).filter(b=>b.accountIds.includes(it.id)).map(b=>b.name).join(' / ');
    const accCell = '<td><input type="checkbox" data-fleet-account="'+esc(it.id)+'" '+(fleetSelectedAccounts.has(it.id)?'checked':'')+'> <b style="cursor:pointer;color:#9fd8ff;text-decoration:underline" title="点击自动切换到该账号浏览器窗口" onclick="act(\\'' + it.id + '\\',\\'' + (isAlive ? 'focus' : 'launch') + '\\')">' + esc(it.label || it.account) + '</b>' +
      (s.roleName && s.roleName !== it.account ? ' <span style="color:#8fb0d4">(' + esc(s.roleName) + ')</span>' : '') +
      '<div style="color:#7e9db8;font-size:11px;margin-top:2px">' + esc(s.serverName || it.server || '-') + '</div><div style="color:#bddab6;font-size:11px">'+esc(batchNames||'未分批')+'</div></td>';

    if (detailMode) {
      return '<tr style="background:' + (selectedId === it.id ? '#152940' : 'transparent') + ';vertical-align:top">' +
        accCell +
        '<td style="white-space:nowrap;font-size:11px;line-height:1.5">' +
          '<div>Lv.' + (s.lv || 0) + ' · <b style="color:#ffd97d">' + pwr + '</b></div>' +
          '<div style="color:#a8df9b">至尊 ' + (s.supremeCnt || 0) + '/12' + (s.minRefineStar > 0 ? ' · 精炼≥' + s.minRefineStar + '★' : '') + '</div>' +
        '</td>' +
        '<td style="white-space:nowrap;font-size:11px;line-height:1.5">' +
          '<div>钻: <b style="color:#8fc6ff">' + fmtPower(s.diamonds) + '</b> · 箱: <b style="color:#ffd97d">' + fmtPower(s.chests) + '</b></div>' +
          '<div title="'+esc(s.voucherBalanceUpdatedAt ? '更新于 '+new Date(s.voucherBalanceUpdatedAt).toLocaleTimeString() : '请重注最新脚本，等待读取余额')+'">代金券: <b style="color:#ffd97d">'+(s.voucherBalance != null && Number.isFinite(Number(s.voucherBalance)) ? Number(s.voucherBalance).toLocaleString() : '未读取')+'</b>'+ (s.voucherBalanceUpdatedAt && Date.now()-s.voucherBalanceUpdatedAt>60000?' <span style="color:#bda779">待更新</span>':'')+'</div>' +
          '<div>玉符: <b style="color:#c9a8ff">' + (s.yufu || 0) + '</b> · 极品矿: <b style="color:#7ee08f">' + (s.superOre || 0) + '</b> · 血符: <b>Lv.' + (s.hpRuneLv || 0) + '</b></div>' +
        '</td>' +
        '<td style="white-space:nowrap;font-size:11px;line-height:1.5">' +
          '<div>群雄: <b style="color:#9fd0ff">' + wPwr + '</b>' + (s.warlordCount ? ' <span style="color:#7e9db8">(' + esc(s.warlordCount) + ')</span>' : '') + '</div>' +
          '<div>秘宝: <b style="color:#c9a8ff">' + rPwr + '</b>' + (s.rarityCount ? ' <span style="color:#7e9db8">(' + esc(s.rarityCount) + ')</span>' : '') + '</div>' +
          (s.trialStage ? '<div style="color:#9fb8cf">试炼: ' + esc(s.trialStage) + '</div>' : '') +
        '</td>' +
        '<td style="max-width:210px;font-size:11px;line-height:1.45">' +
          '<div><span style="color:#7ee08f">出:</span> ' + esc(s.petMain || '-') + '</div>' +
          '<div style="color:#9eb7cc"><span style="color:#8fc6ff">助:</span> ' + esc(s.petAssists || '-') + '</div>' +
        '</td>' +
        '<td style="max-width:210px;font-size:11px;line-height:1.45">' +
          '<div><span style="color:#7ee08f">出:</span> ' + esc(s.partnerMain || '-') + '</div>' +
          '<div style="color:#9eb7cc"><span style="color:#8fc6ff">助:</span> ' + esc(s.partnerAssists || '-') + '</div>' +
        '</td>' +
        '<td style="max-width:210px;font-size:11px;line-height:1.45">' +
          '<div style="color:#ffb8d8">' + esc(s.einherjarText || '-') + '</div>' +
          '<div><span class="badge ' + stCls + '">' + stTxt + '</span> ' + runTxt + ' ' + dTxt + (s.dailyErrorCount > 0 ? ' <span class="badge b-err">异常' + s.dailyErrorCount + '</span>' : '') + '</div>' +
          '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffe6a8" title="' + esc(s.lastErrorText || s.taskText || s.statusText) + '">' + esc(s.taskText || s.statusText || it.lastMsg || '-') + '</div>' +
        '</td>' +
        actBtns +
      '</tr>';
    }

    return '<tr style="background:' + (selectedId === it.id ? '#152940' : 'transparent') + ';vertical-align:top">' +
      accCell +
      '<td style="white-space:nowrap"><div>Lv.' + (s.lv || 0) + '</div><div style="color:#ffd97d;font-weight:bold">' + pwr + '</div></td>' +
      '<td style="white-space:nowrap;font-size:11px;line-height:1.5">' +
        '<div>群雄: <b style="color:#9fd0ff">' + wPwr + '</b>' + (s.warlordCount ? ' <span style="color:#7e9db8">(' + esc(s.warlordCount) + ')</span>' : '') + '</div>' +
        '<div>秘宝: <b style="color:#c9a8ff">' + rPwr + '</b>' + (s.rarityCount ? ' <span style="color:#7e9db8">(' + esc(s.rarityCount) + ')</span>' : '') + '</div>' +
      '</td>' +
      '<td style="max-width:220px;font-size:11px;line-height:1.45">' +
        '<div><span style="color:#7ee08f">出:</span> ' + esc(s.petMain || '-') + '</div>' +
        '<div style="color:#9eb7cc"><span style="color:#8fc6ff">助:</span> ' + esc(s.petAssists || '-') + '</div>' +
      '</td>' +
      '<td style="max-width:220px;font-size:11px;line-height:1.45">' +
        '<div><span style="color:#7ee08f">出:</span> ' + esc(s.partnerMain || '-') + '</div>' +
        '<div style="color:#9eb7cc"><span style="color:#8fc6ff">助:</span> ' + esc(s.partnerAssists || '-') + '</div>' +
      '</td>' +
      '<td style="white-space:nowrap;font-size:11px;color:#ffb8d8">' + esc(s.einherjarText || '-') + '</td>' +
      '<td style="max-width:200px">' +
        '<div><span class="badge ' + stCls + '">' + stTxt + '</span> ' + runTxt + ' ' + dTxt + '</div>' + capText +
        '<div style="margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffe6a8;font-size:11px" title="' + esc(s.taskText || s.statusText || it.lastMsg) + '">' + esc(s.taskText || s.statusText || it.lastMsg || '-') + '</div>' +
      '</td>' +
      actBtns +
    '</tr>';
  }).join('');

  if (!selectedId && items.length) selectedId = items[0].id;
  const cur = items.find(x => x.id === selectedId);
  if (cur) {
    document.getElementById('logTitle').textContent = '实时日志 — ' + cur.account;
    const merged = [...(cur.logs || []), '--- 游戏内脚本日志 ---', ...((cur.snapshot && cur.snapshot.recentLogs) || [])];
    document.getElementById('logBody').textContent = merged.join('\\n');
  }
}

function __noopEnd() {
}

function selectLog(id) { selectedId = id; refresh(); }

refresh();
setInterval(refresh, 2500);
</script>
</body>
</html>`;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch (e) { resolve({}); }
    });
  });
}


// 海岛队列与账号分组共用原有账号、连接及配置文件。
const islandCache = new Map();
let islandJob = {running:false, cancelled:false, rows:[], startedAt:0};
let islandLoginJob={running:false,cancelled:false,rows:[],concurrency:3};
function islandAccountIds(ids) {
  if(!Array.isArray(ids)||!ids.length||ids.length>1000)throw new Error('请先选择账号');
  const unique=[...new Set(ids)];
  if(unique.some(id=>!config.accounts.some(a=>a.id===id)))throw new Error('包含无效账号');
  return unique;
}
function islandEnqueue(ids, action, payload, intervalMs, packs) {
  if(action==='island_online')return enqueueIslandLogins(ids);
  if(islandJob.running&&islandJob.cancelled)throw new Error('队列正在停止，请稍候');
  ids=islandAccountIds(ids);
  if(!['island_refresh','island_occupy','island_defend','island_stop','island_purchase','island_redeem','island_refill','island_speed_max','island_online','role_rename'].includes(action))throw new Error('无效操作');
  const range=intervalMs&&typeof intervalMs==='object'?intervalMs:{min:intervalMs,max:(Number(intervalMs)||5000)+5000};
  const delay=Math.max(5000,Math.min(60000,Number(range.min)||5000)),delayMax=Math.max(delay,Math.min(60000,Number(range.max)||delay+5000));
  if(action==='island_purchase'&&(!Array.isArray(packs)||!packs.length||packs.length>30))throw new Error('请选择海岛礼包');
  const rows=[];
  for(const id of ids)for(const pack of (action==='island_purchase'?[null,...packs]:[null])){
    if(pack&&(!Number.isSafeInteger(Number(pack.id))||(pack.actualRemaining!==true&&(!Number.isSafeInteger(Number(pack.count))||Number(pack.count)<1||Number(pack.count)>999))))throw new Error('礼包或数量无效');
    rows.push({id,action:action==='island_purchase'&&!pack?'island_redeem':action,payload:pack?{packId:Number(pack.id),count:Number(pack.count)||1,actualRemaining:pack.actualRemaining===true}:payload||{},status:'排队',message:'等待前序账号',startedAt:0,endedAt:0});
  }
  if(islandJob.running){
    const signature=r=>JSON.stringify([r.id,r.action,r.payload]);
    const pending=new Set(islandJob.rows.filter(r=>!r.endedAt&&r.status!=='已取消').map(signature));
    if(rows.some(r=>pending.has(signature(r))))throw new Error('相同账号的相同指令已在队列中');
    islandJob.rows.push(...rows);return {ok:true,count:rows.length,appended:true};
  }
  const job=islandJob={running:true,cancelled:false,startedAt:Date.now(),intervalMs:delay,intervalMaxMs:delayMax,rows};
  (async()=>{try{
    for(const row of rows){
      if(job.cancelled||row.cancelled){row.status='已取消';row.message='未发起请求';row.endedAt=Date.now();continue;}
      row.status='请求中';row.startedAt=Date.now();row.message='等待游戏回包';
      try{
        if(['island_occupy','island_defend','island_refill','island_speed_max'].includes(row.action)){
          row.message='正在读取本账号实时战场';const map=await sendAccountCommand(row.id,'island_refresh');
          if(!map||!map.ok)throw new Error(map&&(map.reason||map.error)||'实时战场读取失败');
          if(!map.sceneReady)throw new Error('实时战场未加载，未发送进攻或消耗指令，请检查海岛入口状态');
          islandCache.set(row.id,map);row.message='正在执行海岛指令';
        }
        const result=row.action==='island_online'?await islandOnlineAccount(row.id):await sendAccountCommand(row.id,row.action,row.payload);
        if(!result||result.ok!==true)throw new Error(result&&(result.reason||result.error)||'当前脚本不支持，请重注');
        if(row.action==='island_refresh')islandCache.set(row.id,result);
        row.status='已确认';row.message=result.message||(result.sceneReady?'地图已读取':'阵营已读取，战场尚未开放');
        if(row.action!=='island_refresh'&&row.action!=='role_rename'){
          const latest=await sendAccountCommand(row.id,'island_snapshot');if(latest&&latest.ok)islandCache.set(row.id,latest);
        }
      }catch(e){row.status=/超时|待确认|未确认/.test(e.message)?'待核对':'失败';row.message=e.message;}
      row.endedAt=Date.now();
      if(row.status==='待核对'){job.cancelled=true;row.message+='；已暂停后续队列，刷新后核对再操作';}
      if(!job.cancelled&&row!==rows[rows.length-1]){
        job.waitMs=delay+Math.floor(Math.random()*(delayMax-delay+1));
        job.nextAt=Date.now()+job.waitMs;
        while(!job.cancelled&&Date.now()<job.nextAt)await sleep(Math.min(250,job.nextAt-Date.now()));
      }
    }
  }finally{job.running=false;job.nextAt=0;job.endedAt=Date.now();}})();
  return {ok:true,count:rows.length};
}
function enqueueIslandLogins(ids){
  ids=islandAccountIds(ids);
  if(islandLoginJob.running){
    if(islandLoginJob.cancelled)throw new Error('上线队列正在停止，请稍候');
    const pending=new Set(islandLoginJob.rows.filter(r=>!r.endedAt).map(r=>r.id));
    const added=ids.filter(id=>!pending.has(id)).map(id=>({id,action:'island_online',status:'排队',message:'等待上线空位',startedAt:0,endedAt:0}));
    islandLoginJob.rows.push(...added);return {ok:true,count:added.length,appended:true};
  }
  const job=islandLoginJob={running:true,cancelled:false,rows:ids.map(id=>({id,action:'island_online',status:'排队',message:'等待上线空位',startedAt:0,endedAt:0})),concurrency:Math.max(1,Math.min(5,Math.floor(Number(config.islandLoginConcurrency)||3))),startedAt:Date.now()};
  (async()=>{let cursor=0,nextStart=0;
    try{
      // Warm the shared runtime cache once. Login flows overlap; battle/purchase operations stay serialized.
      if(job.rows.some(r=>!(instances.get(r.id)&&instances.get(r.id).snapshot&&instances.get(r.id).snapshot.loggedIn)))try{await getBundle(config.loaderUrl,false);}catch(e){job.warning='预载脚本失败，账号上线时继续检查';}
      async function worker(){
        while(cursor<job.rows.length){const row=job.rows[cursor++];
          if(job.cancelled||row.cancelled){row.status='已取消';row.message='未发起上线';row.endedAt=Date.now();continue;}
          const at=Math.max(Date.now(),nextStart);nextStart=at+1500;
          while(!job.cancelled&&!row.cancelled&&Date.now()<at)await sleep(Math.min(250,at-Date.now()));
          if(job.cancelled||row.cancelled){row.status='已取消';row.message='未发起上线';row.endedAt=Date.now();continue;}
          row.status='上线中';row.startedAt=Date.now();row.message='正在启动窗口 / 登录选服';
          try{const result=await islandOnlineAccount(row.id);if(!result||!result.ok)throw new Error(result&&(result.reason||result.error)||'上线失败');row.status='已确认';row.message=result.message||'角色已上线';
            const inst=instances.get(row.id);if(inst&&inst.cdp&&inst.cdp.connected){const d=await sendAccountCommand(row.id,'island_snapshot');if(d&&d.ok)islandCache.set(row.id,d);}
          }catch(e){row.status=row.cancelled||/已取消/.test(e.message)?'已取消':'失败';row.message=e.message;}
          finally{row.endedAt=Date.now();}
        }
      }
      await Promise.all(Array.from({length:job.concurrency},()=>worker()));
    }finally{job.running=false;job.endedAt=Date.now();}
  })();return {ok:true,count:ids.length,concurrency:job.concurrency};
}
const islandOnlineEpoch=new Map();
async function islandOnlineAccount(id){
  const acc=config.accounts.find(a=>a.id===id);if(!acc)throw new Error('账号不存在');
  const epoch=(islandOnlineEpoch.get(id)||0)+1;islandOnlineEpoch.set(id,epoch);
  function current(){if(islandOnlineEpoch.get(id)!==epoch)throw new Error('上线已取消');}
  let inst=instances.get(id);
  if(!inst||!inst.cdp||!inst.cdp.connected){await launchAccount(id,false);}
  for(let n=0;n<180;n++){
    current();inst=instances.get(id);
    if(inst&&inst.cdp&&inst.cdp.connected&&inst.state==='online')break;
    if(inst&&inst.state==='error')throw new Error(inst.lastMsg||'窗口启动失败');
    await sleep(500);
  }
  current();if(!inst||!inst.cdp||!inst.cdp.connected||inst.state!=='online')throw new Error('窗口或脚本初始化超时，请检查浏览器');
  const logged=await inst.cdp.evalJson('window.YDStarter && window.YDStarter.getFleetSnapshot && window.YDStarter.getFleetSnapshot().loggedIn');if(logged===true)return {ok:true,message:'角色已登录，跳过重复上线'};
  const version=await inst.cdp.evalJson('window.YDStarter && window.YDStarter.islandModeVersion || 0');
  if(Number(version)<4){await getBundle(config.loaderUrl,false);await inst.cdp.evalJson('window.YDStarter && window.YDStarter.dispose && window.YDStarter.dispose()');await attachAndInject(inst,false);}
  current();
  const r=await sendAccountCommand(id,'island_login',{account:acc.account,password:acc.password,server:acc.server});
  current();return r;
}
async function islandOfflineAccounts(ids){
  ids=islandAccountIds(ids);
  for(const id of ids){
    islandOnlineEpoch.set(id,(islandOnlineEpoch.get(id)||0)+1);
    for(const job of [islandJob,islandLoginJob])for(const row of job.rows||[])if(row.id===id&&!row.endedAt){row.cancelled=true;if(!row.startedAt){row.status='已取消';row.message='账号已下线，未发送';row.endedAt=Date.now();}}
    const inst=instances.get(id);if(inst&&inst.cdp&&inst.cdp.connected)await sendAccountCommand(id,'island_login_cancel').catch(()=>{});
    await stopAccountWindow(id);if(inst)inst.snapshot=null;islandCache.delete(id);
  }
  return {ok:true,message:'所选账号窗口已下线；不会撤回海岛已有驻防或行军'};
}
async function handleIslandRoute(req,res,sendJson) {
  if(req.method==='GET'&&req.url==='/island'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(getIslandDashboardHtml());return true;
  }
  if(req.method==='POST'&&req.url==='/api/accounts/rename'){
    const b=await readJsonBody(req),a=config.accounts.find(a=>a.id===b.id);
    if(!a){sendJson({error:'账号不存在'},400);return true;}
    a.label=String(b.name||'').trim().slice(0,40);saveConfig(config);sendJson({ok:true});return true;
  }
  if(req.method==='GET'&&req.url==='/api/island/state'){
    sendJson({islandOnly:!!config.islandOnly,accounts:config.accounts.map(a=>{const inst=instances.get(a.id);return {id:a.id,account:a.account,label:a.label||'',group:a.islandGroup||'',server:a.server,online:!!(inst&&inst.cdp&&inst.cdp.connected),loggedIn:!!(inst&&inst.cdp&&inst.cdp.connected&&inst.snapshot&&inst.snapshot.loggedIn),login:inst&&inst.snapshot&&inst.snapshot.islandLogin||null,rolePower:inst&&inst.snapshot&&inst.snapshot.power||0,lv:inst&&inst.snapshot&&inst.snapshot.lv||0,roleName:inst&&inst.snapshot&&inst.snapshot.roleName,data:islandCache.get(a.id)||null};}),job:islandJob,loginJob:islandLoginJob,loginConcurrency:config.islandLoginConcurrency||3});return true;
  }
  if(req.method==='POST'&&req.url==='/api/island/mode'){
    const b=await readJsonBody(req);config.islandOnly=b.enabled===true;saveConfig(config);rescheduleAutoRestart();
    const enabled=config.islandOnly;
    var upgradeBundle;
    const results=await Promise.allSettled(config.accounts.map(async a=>{
      const inst=instances.get(a.id);if(!inst||!inst.cdp||!inst.cdp.connected)return;
      const version=await inst.cdp.evalJson('window.YDStarter && window.YDStarter.islandModeVersion || 0');
      if(Number(version)<2&&enabled){
        if(!upgradeBundle)upgradeBundle=getBundle(config.loaderUrl,true);await upgradeBundle;
        await inst.cdp.evalJson('window.YDStarter && window.YDStarter.dispose && window.YDStarter.dispose()');
        await attachAndInject(inst,false);
      }
      const r=await sendAccountCommand(a.id,'island_mode',{enabled});if(!r||!r.ok)throw new Error(r&&r.reason||'模式同步失败');
      const snap=await sendAccountCommand(a.id,'island_snapshot');if(snap&&snap.ok)islandCache.set(a.id,snap);
    }));
    const failed=results.filter(r=>r.status==='rejected').length;
    sendJson({ok:true,enabled,failed});return true;
  }
  if(req.method==='POST'&&req.url==='/api/island/map/read'){
    const b=await readJsonBody(req);islandAccountIds([b.id]);const snap=await sendAccountCommand(b.id,'island_refresh');
    if(!snap||!snap.ok)throw new Error(snap&&(snap.reason||snap.error)||'实时战场读取失败');
    islandCache.set(b.id,snap);sendJson({ok:true,sceneReady:!!snap.sceneReady,count:(snap.buildings||[]).filter(x=>Number(x.type)===2).length,message:snap.sceneReady?'实时矿点已加载':'战场未开放，当前仅显示静态地图'});return true;
  }
  if(req.method==='POST'&&req.url==='/api/island/login-settings'){const b=await readJsonBody(req);config.islandLoginConcurrency=Math.max(1,Math.min(5,Math.floor(Number(b.concurrency)||3)));saveConfig(config);sendJson({ok:true});return true;}
  if(req.method==='POST'&&req.url==='/api/island/offline'){const b=await readJsonBody(req);sendJson(await islandOfflineAccounts(b.ids));return true;}
  if(req.method==='POST'&&req.url==='/api/island/groups'){
    const b=await readJsonBody(req),ids=islandAccountIds(b.ids);
    if(b.autoSize!=null){const size=Number(b.autoSize);if(size!==3&&size!==4)throw new Error('每组仅支持3或4个账号');ids.forEach((id,i)=>{config.accounts.find(a=>a.id===id).islandGroup='小组'+(1+Math.floor(i/size));});}
    else{const group=String(b.group||'').trim().slice(0,40);ids.forEach(id=>{config.accounts.find(a=>a.id===id).islandGroup=group;});}
    saveConfig(config);sendJson({ok:true});return true;
  }
  if(req.method==='POST'&&req.url==='/api/island/queue'){
    const b=await readJsonBody(req);sendJson(islandEnqueue(b.ids,b.action,b.payload,b.intervalMs,b.packs));return true;
  }
  if(req.method==='POST'&&req.url==='/api/island/cancel'){
    islandJob.cancelled=true;islandLoginJob.cancelled=true;sendJson({ok:true,message:'已取消未发起的操作；已确认行军请另发停止支援指令'});return true;
  }
  return false;
}
function getIslandDashboardHtml(){return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>海岛指挥台</title>
<style>*{box-sizing:border-box}body{margin:0;background:#09131f;color:#d9e8f4;font:14px/1.6 "Microsoft YaHei",sans-serif}main{max-width:1560px;margin:auto;padding:24px}h1{font-size:26px;margin:0;color:#a5eadd}h2{font-size:17px;color:#b5d8f5;margin:0 0 12px}.muted{color:#829bb2}a{color:#8de1d3}button,input,select{font:inherit;border:1px solid #35526e;border-radius:8px;padding:7px 12px;background:#132b40;color:#e1edf7}button{cursor:pointer}button:hover{background:#24465c}button:disabled{opacity:.5;cursor:wait}.primary{background:#176251}.danger{background:#682e34}.card{background:#101f2e;border:1px solid #294050;border-radius:14px;padding:18px;margin:16px 0}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.split{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(300px,1fr);gap:16px}.scroll{max-height:430px;overflow:auto}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:10px;border-bottom:1px solid #24394b;white-space:nowrap}th{color:#91b5d3;position:sticky;top:0;background:#132536}.pill{color:#9ae0c2}.map{width:100%;height:660px;background:#103445;border:1px solid #396372;border-radius:12px;touch-action:none;cursor:grab}.map:active{cursor:grabbing}.map-label{paint-order:stroke;stroke:#172d2a;stroke-width:3;stroke-linejoin:round;fill:#fff0c5;font-size:12px;font-weight:bold;text-anchor:middle;pointer-events:none}.map-legend{display:flex;gap:12px;flex-wrap:wrap;padding:10px 0;font-size:12px;color:#b9d6d9}.map-legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:4px}.map-card:fullscreen{background:#101f2e;padding:18px;overflow:auto}.map-card:fullscreen .map{height:calc(100vh - 230px)}.map-card [data-map-point]{cursor:pointer}.pack{display:flex;gap:10px;align-items:center;padding:12px;border-bottom:1px solid #294050}.pack small{color:#87a3bc}.pack input[type=number]{width:72px}.queue{max-height:240px;overflow:auto;font-size:13px}.error{color:#ffb3a8}#notice{color:#ffe0a0;min-height:24px}@media(max-width:1000px){.split{grid-template-columns:1fr}}input[type=checkbox]{accent-color:#57c6aa}svg text{fill:#cde3ee;font-size:9px}svg circle{cursor:pointer}</style>
<main><div class="row" style="justify-content:space-between"><div><h1>海岛指挥台</h1><div class="muted">同一批账号 · 阵营与矿点 · 分组协同 · 串行执行</div></div><a href="/">← 返回起号总控台</a></div>
<div id="notice" role="status"></div><div id="islandSummary" class="card muted"></div><section class="card row"><button id="enableOnlyMode" class="primary">开启纯海岛模式（停止全部起号任务）</button><button id="disableOnlyMode">恢复普通模式</button><span id="modeStatus" class="muted">开启后停止起号、日常、专项及自动重启；关闭后不自动恢复。</span></section>
<section class="card"><div class="row"><button id="all">全选窗口在线</button><button id="selectAll">全选账号</button><button id="onlineSelected" class="primary">上线所选</button><label>同时上线 <select id="loginConcurrency"><option value="1">1号</option><option value="2">2号</option><option value="3">3号</option><option value="4">4号</option><option value="5">5号</option></select></label><button id="offlineSelected" class="danger">下线所选</button><button id="none">清空选择</button><select id="groupFilter"><option value="">全部分组</option></select><button id="selectGroup">选中本组</button><span id="selectedCount"></span><button id="refresh" class="primary">读取所选账号地图 / 阵营</button></div><div class="muted" style="margin-top:10px">上线：只登录并选服，不执行起号或日常。下线：关闭本账号窗口，不撤销已有驻防、行军。窗口连接不代表角色已登录；海岛战力为入场战力，角色战力为当前总战力。</div><div class="scroll" style="margin-top:14px"><table><thead><tr><th></th><th>账号 / 昵称</th><th>分组</th><th>角色 / 海岛战力</th><th>阵营 / 轮次</th><th>剩余 / 总兵力</th><th>状态 / 位置</th><th>操作</th></tr></thead><tbody id="accounts"></tbody></table></div><div class="row" style="margin-top:14px"><input id="groupName" placeholder="分组名称"><button id="saveGroup">将所选账号加入分组</button><button id="auto3">所选每3号分组</button><button id="auto4">所选每4号分组</button></div></section>
<div class="split"><section class="card map-card"><div class="row"><h2>战场地图</h2><select id="viewAccount"></select><select id="mapKey"></select></div><div class="muted" id="mapInfo">读取账号后显示地图。灰点为配置建筑，彩点为当前战场归属。</div><div class="row" style="margin:10px 0"><button id="mapZoomIn" title="放大">＋</button><button id="mapZoomOut" title="缩小">－</button><button id="mapReset">还原视野</button><button id="mapFullscreen">全屏地图</button><button id="mapReadLive" class="primary">读取实时战场</button><label><input id="mapNames" type="checkbox" checked> 建筑名称</label><span class="muted">可拖动地图，点击建筑查看</span></div><svg id="map" class="map" viewBox="0 0 1000 850" aria-label="海岛六角战场地图"></svg><div id="mapLegend" class="map-legend"></div><div class="row"><select id="mine" style="flex:1;min-width:180px"><option value="">请选择矿点</option></select></div><div id="targetInfo" class="muted"></div><div id="mapTargetActions" class="row" style="margin-top:10px;display:none"><button id="mapAttack" class="primary">进攻此矿</button><button id="mapDefend">防守此矿</button><span id="mapActionHint" class="muted">对勾选账号执行，各账号会再次校验归属</span></div><div class="row" style="margin-top:12px"><label>最短间隔 <input id="delay" type="number" min="5" max="60" step="0.1" value="5" style="width:80px"> 秒</label><label>最长间隔 <input id="delayMax" type="number" min="5" max="60" step="0.1" value="10" style="width:80px"> 秒</label><button id="occupy" class="primary">进攻选中矿点</button><button id="defend">防守选中矿点</button><button id="refill">一键补满兵</button><button id="speedMax">一键加速拉满（20钻/次）</button><button id="stopTrack">停止所选自动支援</button></div><p class="muted">占领仅适用于敌方 / 中立矿，防守仅适用于同阵营矿。补兵须在己方兵营，预备兵不足时补至可用上限。加速每次20钻、移动时间减半，逐次确认后继续，不能继续或钻石不足即停。</p></section>
<section class="card"><h2>海岛礼包</h2><div class="muted">勾选礼包后，默认买完各账号实际剩余可购份数；执行时逐账号读取，已购满自动跳过。</div><div id="packs" class="scroll"></div><div id="purchaseTotal" class="muted"></div><button id="buy" class="primary" style="margin-top:12px">一键购买：所选账号 × 所选礼包</button></section></div>
<section class="card"><h2>海岛详细日志</h2><div id="islandLogs" class="queue"></div></section><section class="card"><div class="row"><h2>行动队列</h2><span id="jobInfo"></span><button id="cancel" class="danger">取消未执行项</button></div><div class="queue" id="queue"></div><div class="muted">取消队列不会撤回已确认的购买或行军。需停止已下达的原生追踪时，使用“停止所选自动支援”。结果待核对会暂停余下队列。</div></section></main><script>(${islandDashboardClient.toString()})();</script></html>`;}
function islandDashboardClient(){
  const $=id=>document.getElementById(id),selected=new Set(),packValues=new Map();let state={accounts:[],job:{}},current='',mapKey='',busy=false,selectedPoint=0,mapZoom=1,mapOffset={x:0,y:0},mapPointIndex=new Map(),mapDragged=false,mapReadPending=new Set(),mapReadAttempts=new Map();
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function api(path,data){const r=await fetch(path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok||j.error||j.ok===false)throw new Error(j.error||j.reason||'操作失败');return j;}
  function notice(t){$('notice').textContent=t;}
  async function run(fn){if(busy)return;busy=true;try{await fn();await refresh();}catch(e){notice(e.message);}finally{busy=false;}}
  function ids(){if(!selected.size)throw new Error('请先选择账号');return [...selected];}
  const account=id=>state.accounts.find(a=>a.id===id);
  function render(){
    if(document.activeElement!==$('loginConcurrency'))$('loginConcurrency').value=String(state.loginConcurrency||3);
    const connected=state.accounts.filter(a=>a.online),logged=connected.filter(a=>a.loggedIn),ready=logged.filter(a=>a.data&&a.data.maxTroops>0),sum=ready.reduce((x,a)=>({left:x.left+Number(a.data.troops||0),total:x.total+Number(a.data.maxTroops||0)}),{left:0,total:0});
    $('islandSummary').textContent='角色已登录 '+logged.length+' / '+state.accounts.length+' · 窗口已连接 '+connected.length+' · 已读取海岛兵力 '+sum.left.toLocaleString()+' / '+sum.total.toLocaleString()+' · 低于30%兵力 '+ready.filter(a=>a.data.troops/a.data.maxTroops<0.3).length+' 号';
    $('enableOnlyMode').disabled=!!state.islandOnly&&state.accounts.filter(a=>a.online).every(a=>a.data&&a.data.islandOnly);$('disableOnlyMode').disabled=!state.islandOnly&&!state.accounts.some(a=>a.data&&a.data.islandOnly);
    $('modeStatus').textContent=state.islandOnly?'纯海岛模式：自动重启已暂停；请确认各在线账号均已同步模式':'普通模式：关闭纯海岛不会自动恢复任务';
    const logs=state.accounts.flatMap(a=>((a.data&&a.data.logs)||[]).map(line=>({id:a.id,line})));$('islandLogs').innerHTML=logs.slice(-300).map(x=>'<div><b>'+esc((account(x.id)||{}).label||(account(x.id)||{}).account)+'</b> '+esc(x.line)+'</div>').join('')||'尚无海岛操作日志';
    const filter=$('groupFilter').value,groups=[...new Set(state.accounts.map(a=>a.group).filter(Boolean))];$('groupFilter').innerHTML='<option value="">全部分组</option>'+groups.map(g=>'<option value="'+esc(g)+'">'+esc(g)+'</option>').join('');$('groupFilter').value=filter;
    function power(n){n=Number(n)||0;return n<=0?'—':n>=1e8?(n/1e8).toFixed(2)+'亿':n>=1e4?(n/1e4).toFixed(1)+'万':n.toLocaleString();}
    $('accounts').innerHTML=state.accounts.filter(a=>!filter||a.group===filter).map(a=>{
      const d=a.data,logged=!!a.loggedIn,ready=logged&&d&&d.maxTroops>0,percent=ready?Math.max(0,Math.min(100,Math.round(d.troops/d.maxTroops*100))):0;
      const building=id=>((d&&d.buildings||[]).find(b=>Number(b.id)===Number(id))||{}).name||('矿点 / 建筑 '+id);
      const moving=logged&&d&&d.moveInfo;
      const location=moving?'行军至 '+building(moving.toBuilding):logged&&d&&d.building?'驻守 '+building(d.building):'未进入海岛';
      const seconds=moving?Math.max(0,Math.ceil((moving.arriveTime-(Number(d.serverTime)||Date.now())-(Date.now()-d.updatedAt))/1000)):0;
      const status=!a.online?'窗口离线':a.login&&a.login.running?'上线中：'+a.login.phase:!logged?'窗口已连接，角色未登录':d&&d.inBattle?'战斗中':moving?'行军中':d&&d.restore?'恢复兵力中':'角色在线';
      return '<tr><td><input type="checkbox" data-select="'+esc(a.id)+'" '+(selected.has(a.id)?'checked':'')+'></td><td><b>'+esc(a.label||a.account)+'</b><br><small>'+esc(a.roleName||a.account)+(logged?' · Lv.'+a.lv:'')+'</small></td><td>'+esc(a.group||'未分组')+'</td><td>角色 '+esc(logged?power(a.rolePower):'未登录')+'<br><small>海岛 '+esc(logged&&d?power(d.seaPower):'未读取')+'</small></td><td>'+esc(logged&&d?d.campName:'未读取')+'<br><small>'+esc(logged&&d?'第'+d.round+'轮 · '+d.floor+'层':'')+'</small></td><td>'+esc(ready?Number(d.troops).toLocaleString()+' / '+Number(d.maxTroops).toLocaleString():'—')+(ready?'<div style="height:5px;background:#24394b;border-radius:4px;margin:5px 0"><div style="width:'+percent+'%;height:5px;background:'+(percent<30?'#e99880':'#6dc8af')+'"></div></div><small>'+percent+'% · 预备兵 '+Number(d.barracksTroops||0).toLocaleString()+' / '+Number(d.barracksMaxTroops||0).toLocaleString()+'</small>':'')+'</td><td>'+esc(status)+'<br><small>'+esc(location)+(moving?' · '+seconds+'秒后到达':'')+'</small>'+(state.islandOnly?'<br>'+esc(d&&d.islandOnly?'纯海岛已同步':'模式待同步'):'')+'</td><td><button data-online="'+esc(a.id)+'">上线</button> <button data-offline="'+esc(a.id)+'">下线</button> <button data-focus="'+esc(a.id)+'">切窗</button> <button data-view="'+esc(a.id)+'">查看</button> <button data-label="'+esc(a.id)+'">改备注</button> <button data-role="'+esc(a.id)+'">游戏改名</button></td></tr>';
    }).join('');
    $('selectedCount').textContent='已选 '+selected.size+' 号';
    $('viewAccount').innerHTML=state.accounts.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.label||a.account)+'</option>').join('');if(!account(current))current=state.accounts[0]&&state.accounts[0].id||'';$('viewAccount').value=current;renderMap();renderJob();
  }
  async function readLiveMap(id,force=false){
    if(mapReadPending.has(id))return;
    const a=account(id);if(!a||!a.loggedIn){if(force)notice('请先上线该账号');return;}
    if(!a.data||!a.data.entryOpen){if(force)notice('海岛入口尚未开放，当前只能查看静态布局');return;}
    if(!force&&Date.now()-(mapReadAttempts.get(id)||0)<15000)return;
    mapReadAttempts.set(id,Date.now());mapReadPending.add(id);if(id===current)$('mapInfo').textContent='正在读取实时战场与矿点…';
    try{const r=await api('/api/island/map/read',{id});if(force||!r.sceneReady)notice(r.message);}
    catch(e){notice('实时地图未加载：'+e.message);}
    finally{mapReadPending.delete(id);await refresh().catch(e=>notice(e.message));}
  }
  function mapViewBox(){const w=1000/mapZoom,h=850/mapZoom;$('map').setAttribute('viewBox',[(1000-w)/2+mapOffset.x,(850-h)/2+mapOffset.y,w,h].join(' '));}
  function renderMap(){
    const a=account(current),d=a&&a.data,maps=d&&d.maps||[];if(!maps.some(m=>m.key===mapKey))mapKey=maps[0]&&maps[0].key||'';
    $('mapKey').innerHTML=maps.map(m=>'<option value="'+esc(m.key)+'">'+esc(m.name)+'</option>').join('');$('mapKey').value=mapKey;
    const map=maps.find(m=>m.key===mapKey),tiles=map&&map.tiles||[],live=d&&d.sceneReady&&mapKey==='IslandMapConfig'?d.buildings||[]:[],liveReady=!!(d&&d.sceneReady&&mapKey==='IslandMapConfig');
    $('mapInfo').textContent=d?(liveReady?'实时战场 · '+d.campName:'静态地图布局 · 尚无实时阵营归属')+' · '+(d.entryOpen?'入口开放':d.entryText):'选择账号后读取地图；地形来自游戏地图配置';
    const category=t=>Number(t.buildingType)||(!t.buildingId?0:t.buildingId===1?1:t.buildingId>=2&&t.buildingId<=5?2:t.buildingId>=6&&t.buildingId<=9?3:t.buildingId===14?5:4);
    const typeName={1:'船舰',2:'金矿',3:'祭坛',5:'深渊'},symbol={1:'ship',2:'mine',3:'altar',5:'abyss'};
    const terrainTheme=d&&d.bigIsland?Math.max(0,Math.min(2,Number(d.round||1)-1)):0;
    const land=[['#6b885a','#759261','#5b7950'],['#b9d8d8','#cce4dc','#9abcc7'],['#c8b17a','#d4be86','#ad995f']][terrainTheme];
    let minX=Math.min(0,...tiles.map(t=>t.x)),minY=Math.min(0,...tiles.map(t=>t.y)),maxX=Math.max(1,...tiles.map(t=>t.x)),maxY=Math.max(1,...tiles.map(t=>t.y));
    const r=Math.min(880/(1.5*(maxX-minX)+2),720/(Math.sqrt(3)*(maxY-minY+1.5))),dx=(1000-r*(1.5*(maxX-minX)+2))/2+r,dy=(850-r*Math.sqrt(3)*(maxY-minY+1.5))/2+r;
    const pos=t=>[dx+(t.x-minX)*1.5*r,dy+((t.y-minY)*2+(Number(t.x)&1))*Math.sqrt(3)*r/2];
    const points=(x,y)=>Array.from({length:6},(_,i)=>{const angle=i*Math.PI/3;return (x+r*Math.cos(angle)).toFixed(1)+','+(y+r*Math.sin(angle)).toFixed(1);}).join(' ');
    const campIds=[...new Set(live.map(b=>Number(b.camp)).filter(n=>n>0))].sort((a,b)=>a-b),colors=['#e47b69','#69b6ed','#caa0ec','#edcf74','#75cca7','#eca6cf','#e9a76d','#9fb8dc'];
    const campColor=id=>Number(id)===0?'#ceb98a':colors[Math.max(0,campIds.indexOf(Number(id)))%colors.length];
    const campName=id=>(d&&d.campNames||[]).find(c=>Number(c.id)===Number(id))?.name||('阵营'+id);
    const defs='<defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#1e566a"/><stop offset="1" stop-color="#092c42"/></linearGradient><radialGradient id="portal"><stop stop-color="#dcb9ff"/><stop offset=".4" stop-color="#8a5ed6"/><stop offset="1" stop-color="#2c2252"/></radialGradient><pattern id="waves" width="90" height="60" patternUnits="userSpaceOnUse"><path d="M5 22 Q17 17 29 22 T53 22 M45 49 Q57 44 69 49 T93 49" stroke="#80becc" stroke-opacity=".15" fill="none"/></pattern><filter id="buildingShadow" x="-80%" y="-60%" width="260%" height="240%"><feDropShadow dx="0" dy="3" stdDeviation="2" flood-opacity=".6"/></filter><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10" fill="#ffe087"/></marker>'+
      '<symbol id="map-art-ship" viewBox="-28 -34 56 68"><ellipse cy="22" rx="25" ry="6" fill="#163e4f" opacity=".5"/><path d="M-25 10L24 10L15 24H-16Z" fill="#805237" stroke="#e1b76a" stroke-width="2"/><path d="M-14 14H16M-10 19H13" stroke="#b88a52"/><path d="M0-30V12" stroke="#724c30" stroke-width="4"/><path d="M-2-26L-20 7H-2Z" fill="#f5e8be" stroke="#ae9b6f"/><path d="M4-22L19 4H4Z" fill="currentColor" stroke="#f3d492" stroke-width="1.5"/><path d="M1-30L18-26L1-21Z" fill="currentColor" stroke="#ffe4a0"/></symbol>'+
      '<symbol id="map-art-mine" viewBox="-28 -30 56 60"><path d="M-26 19L-17-6L-7-18L2-10L12-25L24 1L27 19Z" fill="#56646b" stroke="#263f49" stroke-width="2"/><path d="M-17-6L-7-18L-2-2L6-10L12-25L18-7" fill="none" stroke="#91a1a1" stroke-width="3"/><path d="M-8 17V5Q0-8 9 5V17" fill="#192e38" stroke="#8c7f60" stroke-width="3"/><path d="M-23 17L-17 8L-9 13L-10 22H-22Z M8 15L15 5L24 14L20 23H10Z" fill="#e7b33e" stroke="#fff0a0"/><path d="M13 9L14 19L21 15" fill="none" stroke="#fff0b8"/></symbol>'+
      '<symbol id="map-art-altar" viewBox="-28 -36 56 72"><ellipse cy="23" rx="24" ry="8" fill="#626d7d" stroke="#b0b5a4"/><path d="M-18 21V12H18V21Z" fill="#798682" stroke="#d0ccb1"/><path d="M-13 13V-16H-5V13 M5 13V-16H13V13" fill="#a8b3a0" stroke="#e0ddbc" stroke-width="2"/><path d="M-19-16L0-30L19-16Z" fill="currentColor" stroke="#eddda8" stroke-width="2"/><path d="M0-13L5-4L0 5L-5-4Z" fill="#dbf4c9" stroke="#fff"/><path d="M-20 17H20" stroke="#d7d2b4" stroke-width="3"/></symbol>'+
      '<symbol id="map-art-abyss" viewBox="-28 -34 56 68"><ellipse cy="19" rx="26" ry="9" fill="#302f4d"/><path d="M-23 19L-20-16L-11-27L-6-10L4-31L18-19L23 19Z" fill="#5f5779" stroke="#b6a3cc" stroke-width="2"/><ellipse cy="-2" rx="15" ry="21" fill="url(#portal)" stroke="#d7b3ff" stroke-width="2"/><path d="M1-17Q-14-7 1 0T0 15" fill="none" stroke="#e9ccff" stroke-width="2"/></symbol></defs>';
    const coast=tiles.map(t=>{const p=pos(t);return '<polygon points="'+points(...p)+'" fill="#d1c393" stroke="#d1c393" stroke-width="5"/>';}).join('');
    const terrain=tiles.map(t=>{const p=pos(t),blocked=category(t)===4,fill=land[(t.x+t.y)%3];let feature='';
      if(t.type===2)feature='<path d="M-10 7L-3-8L1-3L5-10L12 7Z" fill="#6f7b7e" stroke="#b3b8a1" stroke-width=".7"/><path d="M-3-8L-1-2L-5-1 M5-10L8-3L3-3" fill="#d1d3b8"/>';
      else if(Number(t.type)>0)feature='<path d="M-8 4L-2-9L4 4Z M-2 7L5-9L12 7Z" fill="'+(terrainTheme===1?'#7597a4':'#315842')+'" stroke="'+(terrainTheme===1?'#d8eeee':'#8ca06b')+'" stroke-width=".6"/><path d="M-2 4V9M5 7V11" stroke="#514c35" stroke-width="1.4"/>';
      return '<g data-terrain="'+t.type+'"><polygon points="'+points(...p)+'" fill="'+fill+'" stroke="#355c4b" stroke-opacity=".35" stroke-width=".65"/>'+(blocked||Number(t.type)>0?'<g transform="translate('+p.join(' ')+') scale('+(r/14)+')">'+feature+'</g>':'')+'</g>';
    }).join('');
    mapPointIndex=new Map();
    const pois=tiles.filter(t=>[1,2,3,5].includes(category(t))).sort((a,b)=>pos(a)[1]-pos(b)[1]);
    const buildings=pois.map(t=>{const id=(t.x<<16)|t.y,kind=category(t),b=live.find(b=>Number(b.id)===id),p=pos(t),color=b?campColor(b.camp):'#c5b68d',chosen=Number(selectedPoint)===id,mineLevel=kind===2?Math.max(1,t.buildingId-1):0;
      let name=(b&&b.name)||t.name;if(!name||/^\d+$/.test(name))name=t.buildingName;if(!name||/^\d+$/.test(name))name=typeName[kind]+(kind===2?' '+mineLevel+'级':'');
      const point={...t,id,kind,name,live:b||null};mapPointIndex.set(id,point);
      const size=kind===1?48:kind===5?46:kind===3?42:28+mineLevel*3;
      const label=$('mapNames').checked||chosen;
      return '<g data-map-point="'+id+'" tabindex="0" role="button" aria-label="'+esc(name)+'"><title>'+esc(name)+' ('+t.x+','+t.y+') · '+esc(b?Number(b.camp)===0?'中立':campName(b.camp):'配置位置，归属未读取')+'</title>'+
        (chosen?'<ellipse cx="'+p[0]+'" cy="'+(p[1]+11)+'" rx="'+(size*.58)+'" ry="12" fill="#ffe19b" fill-opacity=".22" stroke="#ffe18c" stroke-width="3"/>':'')+
        '<use href="#map-art-'+symbol[kind]+'" x="'+(p[0]-size/2)+'" y="'+(p[1]-size*.7)+'" width="'+size+'" height="'+size+'" style="color:'+color+'" filter="url(#buildingShadow)"/>'+
        (b?'<path d="M'+(p[0]+size*.35)+' '+(p[1]-size*.5)+'v18m0-18l13 4-13 5" fill="'+color+'" stroke="#fff3cf" stroke-width="1.2"/>':'')+
        (label?'<text class="map-label" x="'+p[0]+'" y="'+(p[1]+size*.43)+'">'+esc(name)+'</text>':'')+'</g>';
    }).join('');
    let movement='';if(liveReady&&d.moveInfo){const from=mapPointIndex.get(Number(d.moveInfo.fromBuilding||d.building)),to=mapPointIndex.get(Number(d.moveInfo.toBuilding));if(from&&to){const p=pos(from),q=pos(to);movement='<path d="M'+p.join(' ')+'L'+q.join(' ')+'" stroke="#ffe087" stroke-width="3" stroke-dasharray="8 6" fill="none" marker-end="url(#arrow)"/>';}}
    const own=liveReady&&mapPointIndex.get(Number(d.building)),ownMark=own?'<g transform="translate('+pos(own).join(' ')+')"><circle r="29" fill="none" stroke="#9feaf7" stroke-width="2" stroke-dasharray="4 3"/><circle cx="-20" cy="-21" r="11" fill="#275d83" stroke="#e8faff"/><text x="-20" y="-17" text-anchor="middle" style="fill:#fff;font-size:12px">我</text></g>':'';
    $('map').innerHTML=defs+'<rect x="-3000" y="-3000" width="7000" height="7000" fill="url(#sea)"/><rect x="-3000" y="-3000" width="7000" height="7000" fill="url(#waves)"/>'+coast+terrain+movement+buildings+ownMark+'<text x="45" y="42" style="font-size:18px;fill:#c6e4dc;font-weight:bold">'+(liveReady?'海岛战场':'海岛地形 · 静态布局')+'</text><text x="45" y="65" style="font-size:12px;fill:#99c4c8">'+(liveReady?'旗帜颜色代表实时阵营，虚线为行军方向示意':'未加载实时战场，建筑不表示已被占领')+'</text>';
    mapViewBox();
    $('mapLegend').innerHTML='<span>⛵ 船舰</span><span>⛰ 金矿</span><span>◇ 祭坛</span><span>◉ 深渊</span><span>🌲 林地 / 岩地为障碍</span>'+(liveReady?'<span><i style="background:#ceb98a"></i>中立</span>'+campIds.map(id=>'<span><i style="background:'+campColor(id)+'"></i>'+esc(campName(id))+(Number(id)===Number(d.camp)?'（本方）':'')+'</span>').join(''):'<span style="color:#e7cb8d">归属尚未读取</span>');
    const prior=$('mine').value;$('mine').disabled=!liveReady;$('mine').innerHTML='<option value="">'+(liveReady?'请选择当前战场矿点':d&&d.entryOpen?'实时地图未加载，请点读取实时战场':'入口未开放，暂不能选择进攻矿点')+'</option>'+live.filter(b=>Number(b.type)===2).map(b=>'<option value="'+b.id+'">'+esc(b.name)+' ('+b.x+','+b.y+') · '+esc(Number(b.camp)===0?'中立':campName(b.camp))+'</option>').join('');if([...$('mine').options].some(o=>o.value===prior))$('mine').value=prior;
    if(live.some(b=>Number(b.id)===Number(selectedPoint)&&Number(b.type)===2))$('mine').value=String(selectedPoint);
    renderPacks(d);targetInfo();
    if(a&&a.loggedIn&&d&&d.entryOpen&&!liveReady)readLiveMap(a.id);
  }
  function targetInfo(){const p=mapPointIndex.get(Number(selectedPoint)),a=account(current),d=a&&a.data,b=d&&(d.buildings||[]).find(b=>String(b.id)===$('mine').value),target=!!(p&&p.kind===2&&p.live&&d&&d.sceneReady&&b);
    $('mapTargetActions').style.display=p&&p.kind===2?'flex':'none';$('mapAttack').disabled=!target||!selected.size;$('mapDefend').disabled=!target||!selected.size;$('occupy').disabled=!target||!selected.size;$('defend').disabled=!target||!selected.size;
    $('mapAttack').textContent='进攻此矿（已选'+selected.size+'个账号）';$('mapDefend').textContent='防守此矿（已选'+selected.size+'个账号）';$('mapActionHint').textContent=!selected.size?'请先在上方勾选参与账号':target?'按所选账号分别校验归属并执行':'实时战场加载后才能下达指令';
    if(p){$('targetInfo').textContent=p.name+' · 坐标 ('+p.x+','+p.y+') · '+(p.live?'当前归属 '+(Number(p.live.camp)===0?'中立':((d.campNames||[]).find(c=>Number(c.id)===Number(p.live.camp))?.name||'阵营'+p.live.camp)+(Number(p.live.camp)===Number(d.camp)?'（本方）':'')):d&&d.entryOpen?'正在等待实时归属，加载后可进攻':'战场未开放，暂不能进攻');return;}
    $('targetInfo').textContent=b?'矿点 '+b.name+' · 归属阵营 '+b.camp:'点击地图上的金矿，再点击“进攻此矿”或“防守此矿”';
  }
  function renderPacks(d){$('packs').innerHTML=(d&&d.packs||[]).map(p=>{const v=packValues.get(p.id)||{checked:false};return '<label class="pack"><input type="checkbox" data-pack="'+p.id+'" '+(v.checked?'checked':'')+'><span style="flex:1">'+esc(p.name)+'<br><small>'+ (p.price?'代金券 '+p.price:(p.costs||[]).map(c=>(c.id===10300000?'钻石':'道具'+c.id)+' '+c.count).join(' + ')||'免费')+' / 份 · 本号剩余 '+(p.remaining===null?'未读取':p.remaining)+(p.available?'':' · 未开放')+'</small></span><span>按实际剩余份数</span></label>';}).join('');total();}
  function total(){let voucher=0,diamond=0,unknown=0,shares=0;for(const id of selected){const a=account(id);if(!a||!a.data){unknown++;continue;}for(const p of a.data.packs||[]){const v=packValues.get(p.id);if(!v||!v.checked)continue;if(p.remaining===null){unknown++;continue;}const n=p.available?p.remaining:0;shares+=n;voucher+=p.price*n;diamond+=(p.costs||[]).filter(c=>c.id===10300000).reduce((n,c)=>n+c.count,0)*n;}}$('purchaseTotal').textContent='所选账号共剩 '+shares+' 份 · 预计 '+voucher+' 代金券 / '+diamond+' 钻石'+(unknown?' · '+unknown+'项数据待读取':'')+'（下单前再次校验）';}
  function renderJob(){
    const jobs=[{job:state.loginJob||{},title:'上线队列',parallel:true},{job:state.job||{},title:'海岛行动',parallel:false}],labels={island_online:'上线',island_occupy:'占领',island_defend:'防守',island_purchase:'礼包购买',island_redeem:'领取 HDBUJBC',island_refill:'补兵',island_speed_max:'加速',island_refresh:'读取地图'};
    $('jobInfo').textContent=jobs.map(x=>x.title+' '+(x.job.running?'执行中':'空闲')+(x.parallel?'（'+(x.job.concurrency||3)+'并发）':'（串行）')+' '+(x.job.rows||[]).filter(r=>r.endedAt).length+'/'+(x.job.rows||[]).length).join(' · ')+(state.job&&state.job.nextAt>Date.now()?' · 随机等待 '+Math.ceil((state.job.nextAt-Date.now())/1000)+'秒（本次 '+(state.job.waitMs/1000).toFixed(1)+'秒）':'');
    $('queue').innerHTML=jobs.map(x=>'<h3>'+x.title+'</h3>'+(x.job.rows||[]).slice(-150).map(r=>{const a=account(r.id),message=r.status==='上线中'&&a&&a.login&&a.login.running?a.login.phase:r.message;return '<div><b>'+esc(a&&(a.label||a.account)||r.id)+'</b> · '+esc(labels[r.action]||r.action)+' · <span class="'+(/失败|待核对/.test(r.status)?'error':'pill')+'">'+esc(r.status)+'</span> · '+esc(message)+'</div>';}).join('')).join('');
  }
  async function refresh(){state=await api('/api/island/state');for(const id of selected)if(!account(id))selected.delete(id);render();}
  async function queue(action,payload,packs,onlyIds){const min=Number($('delay').value),max=Number($('delayMax').value);if(!Number.isFinite(min)||!Number.isFinite(max)||min<5||max>60||max<min)throw new Error('间隔范围须为5–60秒，最长间隔不能小于最短间隔');const r=await api('/api/island/queue',{ids:onlyIds||ids(),action,payload,packs,intervalMs:{min:min*1000,max:max*1000}});notice('已排队 '+r.count+' 项');}
  $('accounts').onchange=e=>{if(e.target.dataset.select){e.target.checked?selected.add(e.target.dataset.select):selected.delete(e.target.dataset.select);$('selectedCount').textContent='已选 '+selected.size+' 号';total();targetInfo();}};
  $('accounts').onclick=e=>run(async()=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.online){await queue('island_online',{},null,[b.dataset.online]);return;}if(b.dataset.offline){await api('/api/island/offline',{ids:[b.dataset.offline]});return;}if(b.dataset.focus){await api('/api/instance/focus',{id:b.dataset.focus});return;}if(b.dataset.view){current=b.dataset.view;renderMap();return;}const id=b.dataset.label||b.dataset.role,name=prompt(b.dataset.label?'输入本地显示备注（不会修改登录账号）':'输入游戏昵称（可能消耗改名次数或道具，以游戏规则为准）');if(name===null)return;if(b.dataset.label)await api('/api/accounts/rename',{id,name});else await queue('role_rename',{name},null,[id]);});
  $('all').onclick=()=>{state.accounts.filter(a=>a.online).forEach(a=>selected.add(a.id));render();};$('none').onclick=()=>{selected.clear();render();};$('groupFilter').onchange=render;$('selectGroup').onclick=()=>{selected.clear();state.accounts.filter(a=>a.group===$('groupFilter').value).forEach(a=>selected.add(a.id));render();};
  $('loginConcurrency').onchange=()=>run(async()=>{await api('/api/island/login-settings',{concurrency:Number($('loginConcurrency').value)});notice('上线并发已保存，下次上线队列生效；海岛行动间隔不变');});
  $('selectAll').onclick=()=>{state.accounts.forEach(a=>selected.add(a.id));render();};$('onlineSelected').onclick=()=>run(()=>queue('island_online'));$('offlineSelected').onclick=()=>run(async()=>{const r=await api('/api/island/offline',{ids:ids()});notice(r.message);});
  $('refresh').onclick=()=>run(()=>queue('island_refresh'));
  $('saveGroup').onclick=()=>run(()=>api('/api/island/groups',{ids:ids(),group:$('groupName').value}));[3,4].forEach(n=>$('auto'+n).onclick=()=>run(()=>api('/api/island/groups',{ids:ids(),autoSize:n})));
  $('viewAccount').onchange=()=>{current=$('viewAccount').value;renderMap();};$('mapKey').onchange=()=>{mapKey=$('mapKey').value;renderMap();};$('mine').onchange=()=>{selectedPoint=Number($('mine').value)||0;renderMap();};
  $('map').onclick=e=>{if(mapDragged)return;const item=e.target.closest('[data-map-point]');if(!item)return;selectedPoint=Number(item.dataset.mapPoint);$('mine').value=[...$('mine').options].some(o=>o.value&&Number(o.value)===selectedPoint)?String(selectedPoint):'';renderMap();};
  $('map').onkeydown=e=>{if(e.key!=='Enter'&&e.key!==' ')return;const item=e.target.closest('[data-map-point]');if(item){e.preventDefault();item.dispatchEvent(new MouseEvent('click',{bubbles:true}));}};
  $('mapReadLive').onclick=()=>readLiveMap(current,true);$('mapAttack').onclick=()=>$('occupy').click();$('mapDefend').onclick=()=>$('defend').click();
  $('mapZoomIn').onclick=()=>{mapZoom=Math.min(3.5,mapZoom*1.3);mapViewBox();};$('mapZoomOut').onclick=()=>{mapZoom=Math.max(1,mapZoom/1.3);if(mapZoom===1)mapOffset={x:0,y:0};mapViewBox();};$('mapReset').onclick=()=>{mapZoom=1;mapOffset={x:0,y:0};mapViewBox();};$('mapFullscreen').onclick=()=>$('map').closest('section').requestFullscreen?.().catch(e=>notice(e.message));$('mapNames').onchange=renderMap;
  let drag=null;$('map').onpointerdown=e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,ox:mapOffset.x,oy:mapOffset.y};mapDragged=false;};$('map').onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)mapDragged=true;if(mapDragged){const rect=$('map').getBoundingClientRect();mapOffset={x:drag.ox-dx*1000/mapZoom/rect.width,y:drag.oy-dy*850/mapZoom/rect.height};mapViewBox();}};$('map').onpointerup=()=>{drag=null;setTimeout(()=>mapDragged=false,0);};$('map').onpointerleave=()=>{drag=null;};
  ['occupy','defend'].forEach(action=>$(action).onclick=()=>run(()=>{if(!$('mine').value)throw new Error('请先选择当前战场矿点');return queue('island_'+action,{buildingId:Number($('mine').value)});}));
  async function applyMode(enabled){return run(async()=>{notice(enabled?'正在停止起号与日常，并同步所有在线账号…':'正在恢复普通模式…');const r=await api('/api/island/mode',{enabled});notice((r.enabled?'纯海岛模式已开启，起号相关面板已收起':'已恢复普通模式，可手动启动起号或日常')+(r.failed?'；'+r.failed+'个账号同步失败，详见日志':'，在线账号已同步'));});}
  $('enableOnlyMode').onclick=()=>applyMode(true);$('disableOnlyMode').onclick=()=>applyMode(false);
  $('refill').onclick=()=>run(()=>queue('island_refill'));$('speedMax').onclick=()=>run(()=>queue('island_speed_max'));
  $('stopTrack').onclick=()=>run(()=>queue('island_stop'));$('cancel').onclick=()=>run(()=>api('/api/island/cancel',{}));
  $('packs').onchange=e=>{const id=Number(e.target.dataset.pack||e.target.dataset.quantity);if(!id)return;const v=packValues.get(id)||{checked:false,count:1};if(e.target.dataset.pack)v.checked=e.target.checked;else v.count=Math.max(1,Math.min(999,Number(e.target.value)||1));packValues.set(id,v);total();};
  $('buy').onclick=()=>run(async()=>{const packs=[...packValues].filter(([id,v])=>v.checked).map(([id,v])=>({id,actualRemaining:true}));if(!packs.length)throw new Error('请勾选礼包');await queue('island_purchase',{},packs);});
  refresh().catch(e=>notice(e.message));setInterval(()=>{if(!busy&&!document.hidden&&!['INPUT','SELECT'].includes(document.activeElement.tagName))refresh().catch(e=>notice(e.message));},3000);
}

async function startServer() {
  const port = await findFreePort(17880);
  const server = http.createServer(async (req, res) => {
    const sendJson = (obj, code = 200) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(obj));
    };
    try {
      if (await handleIslandRoute(req,res,sendJson)) return;
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(getDashboardHtml());
        return;
      }
      if (req.method === 'GET' && req.url === '/api/config/export') {
        return sendJson(await exportPortableConfig());
      }
      if (req.method === 'POST' && req.url === '/api/config/import') {
        if ([...instances.values()].some(i => (i.cdp && i.cdp.connected) || (i.proc && !i.proc.killed && i.proc.exitCode === null && i.proc.signalCode === null))) return sendJson({error:'请先关闭全部游戏窗口，再导入配置'},409);
        const data = await readJsonBody(req);
        let next;
        try { next=normalizePortableConfig(data); } catch(e) { return sendJson({error:e.message},400); }
        if(fs.existsSync(CONFIG_PATH))fs.copyFileSync(CONFIG_PATH,CONFIG_PATH+'.backup-'+Date.now()+'.json');
        fs.writeFileSync(CONFIG_PATH,JSON.stringify(next,null,2),'utf8');
        config=next;instances.clear();targetOwners.clear();rescheduleAutoRestart();
        return sendJson({ok:true,accounts:config.accounts.length});
      }
      if (req.method === 'POST' && req.url === '/api/refresh') {
        await pollAllSnapshotsNow(true);
        return sendJson({ ok: true });
      }
      if (req.method === 'GET' && req.url === '/api/state') {
        const items = config.accounts.map((a) => {
          const inst = instances.get(a.id);
          return {
            id: a.id,
            account: a.account,
            label: a.label || '',
            islandGroup: a.islandGroup || '',
            server: a.server,
            invite: a.invite,
            state: inst ? inst.state : 'stopped',
            lastMsg: inst ? inst.lastMsg : '',
            snapshot: inst ? (config.islandOnly?Object.assign({},inst.snapshot,{recentLogs:(islandCache.get(a.id)||{}).logs||[],taskText:'纯海岛模式：其他任务已请求停止',statusText:'纯海岛模式'}):inst.snapshot) : null,
            logs: config.islandOnly?[]:inst ? inst.logs.slice(-20) : []
          };
        });
        return sendJson({ config, items, nextAutoRestartAt, restartAllInProgress, lastAutoRestartAt, fleetOperation });
      }
      if(req.method==='POST'&&req.url==='/api/account-batches'){
        const b=await readJsonBody(req);config.restartBatches=config.restartBatches||[];
        if(b.action==='delete'){config.restartBatches=config.restartBatches.filter(x=>x.id!==b.id);config.autoRestartBatchIds=(config.autoRestartBatchIds||[]).filter(id=>id!==b.id);}
        else{
          const old=config.restartBatches.find(x=>x.id===b.id),ids=b.accountIds==null?(old?old.accountIds:[]):b.accountIds;
          if(!Array.isArray(ids)||ids.some(id=>!config.accounts.some(a=>a.id===id)))throw new Error('批次包含无效账号');
          const id=old?old.id:'batch_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6),name=String(b.name==null&&old?old.name:b.name||'').trim();
          const candidate={id,name,accountIds:ids};config.restartBatches=normalizeRestartBatches(config.restartBatches.filter(x=>x.id!==id).concat(candidate),config.accounts);
        }
        saveConfig(config);return sendJson({ok:true});
      }
      if(req.method==='POST'&&req.url==='/api/fleet-operation'){
        const b=await readJsonBody(req),kind=b.action||'restart';
        const ids=kind==='restart'?restartTargets(b.selection||{kind:'running'}):accountsInBatches(b.batchIds);
        return sendJson(startFleetOperation(kind,ids,'用户选择账号/批次'));
      }
      if(req.method==='POST'&&req.url==='/api/fleet-operation/cancel'){restartCheckToken++;fleetOperation.cancelled=true;return sendJson({ok:true});}
      if (req.method === 'POST' && req.url === '/api/config') {
        const b = await readJsonBody(req);
        if (b.gameUrl != null) config.gameUrl = String(b.gameUrl).trim();
        if (b.loaderUrl != null) config.loaderUrl = String(b.loaderUrl).trim() || DEFAULT_LOADER_URLS[0];
        if (b.browserPath != null) config.browserPath = String(b.browserPath).trim();
        if (b.autoStartOnLaunch != null) config.autoStartOnLaunch = !!b.autoStartOnLaunch;
        if (b.autoRestartEnabled != null) config.autoRestartEnabled = !!b.autoRestartEnabled;
        if(b.autoRestartScope!=null){if(!['active','running','batches'].includes(b.autoRestartScope))throw new Error('定时重启范围无效');config.autoRestartScope=b.autoRestartScope;}
        if(b.autoRestartBatchIds!=null){if(!Array.isArray(b.autoRestartBatchIds)||b.autoRestartBatchIds.some(id=>!(config.restartBatches||[]).some(x=>x.id===id)))throw new Error('定时批次无效');config.autoRestartBatchIds=[...new Set(b.autoRestartBatchIds)];}
        if(b.islandLoginConcurrency!=null)config.islandLoginConcurrency=Math.max(1,Math.min(5,Math.floor(Number(b.islandLoginConcurrency)||3)));
        if (b.autoRestartMinutes != null) config.autoRestartMinutes = Math.max(5, Math.min(1440, Number(b.autoRestartMinutes) || 60));
        if (b.perfMode && PERF_MODES[b.perfMode]) config.perfMode = b.perfMode;
        if(b.recruitCaps)config.recruitCaps=normalizeRecruitCaps(b.recruitCaps);
        await Promise.allSettled([...instances.values()].map(i=>syncRecruitCaps(i)));
        rescheduleAutoRestart();
        saveConfig(config);
        return sendJson({ ok: true });
      }
      if (req.method === 'POST' && req.url === '/api/accounts/add') {
        const b = await readJsonBody(req);
        const list = Array.isArray(b.accounts) ? b.accounts : [];
        for (const a of list) {
          if (!a || !a.account) continue;
          config.accounts.push({
            id: 'acc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
            account: String(a.account).trim(),
            password: String(a.password || ''),
            server: String(a.server || '').trim(),
            invite: String(a.invite || '').trim()
          });
        }
        saveConfig(config);
        return sendJson({ ok: true });
      }
      if (req.method === 'POST' && req.url === '/api/accounts/delete') {
        const b = await readJsonBody(req);
        cancelFleetAccount(b.id);await stopAccountWindow(b.id);
        for(const batch of config.restartBatches||[])batch.accountIds=batch.accountIds.filter(id=>id!==b.id);
        instances.delete(b.id);
        config.accounts = config.accounts.filter((a) => a.id !== b.id);
        saveConfig(config);
        return sendJson({ ok: true });
      }
      if (req.method === 'POST' && req.url === '/api/instance/launch') {
        const b = await readJsonBody(req);
        return sendJson(await launchAccount(b.id));
      }
      if (req.method === 'POST' && req.url === '/api/instance/focus') {
        const b = await readJsonBody(req);
        return sendJson(await focusAccountWindow(b.id));
      }
      if (req.method === 'POST' && req.url === '/api/instance/reinject') {
        const b = await readJsonBody(req);
        const inst = instances.get(b.id);
        if (!inst) return sendJson({ error: '窗口未启动' }, 400);
        await getBundle(config.loaderUrl, true);
        attachAndInject(inst, false).catch(() => {});
        return sendJson({ ok: true });
      }
      if (req.method === 'POST' && req.url === '/api/instance/close') {
        const b = await readJsonBody(req);
        cancelFleetAccount(b.id);return sendJson(await stopAccountWindow(b.id));
      }
      if (req.method === 'POST' && req.url === '/api/instance/cmd') {
        const b = await readJsonBody(req);
        return sendJson(await sendAccountCommand(b.id, b.action, b.payload || {}));
      }
      if (req.method === 'POST' && req.url === '/api/batch') {
        const b = await readJsonBody(req);
        if (b.action === 'launch_all') {
          (async () => {
            for (const a of config.accounts) {
              try { await launchAccount(a.id); } catch (e) {}
              await sleep(Math.max(1000, Number(config.launchIntervalMs) || 2500));
            }
          })();
          return sendJson({ ok: true });
        }
        if (b.action === 'restart_all') {
          restartAllAccounts('手动重启当前运行窗口',{kind:'running'}).catch(() => {});
          return sendJson({ ok: true });
        }
        if (b.action === 'close_all') {
          restartCheckToken++;fleetOperation.cancelled=true;await closeAllWindows();
          return sendJson({ ok: true });
        }
        for (const [id, inst] of instances) {
          if (inst.cdp && inst.cdp.connected) {
            sendAccountCommand(id, b.action).catch(() => {});
          }
        }
        return sendJson({ ok: true });
      }
      res.writeHead(404);
      res.end('Not Found');
    } catch (err) {
      sendJson({ error: err && err.message ? err.message : String(err) }, 500);
    }
  });

  server.listen(port, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + port + '/';
    console.log('====================================================');
    console.log('  跃动多开起号总控台已启动！');
    console.log('  总控面板地址: ' + url);
    console.log('  配置保存目录: ' + BASE_DIR);
    console.log('  关闭本窗口将停止总控服务（按 Ctrl+C 退出）');
    console.log('====================================================');
    reconnectExistingWindows().catch(() => {});
    if (process.argv.indexOf('--no-open') < 0) {
      exec('start "" "' + url + '"');
    }
  });
}

startServer();
