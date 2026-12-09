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
    launchIntervalMs: 2500,
    autoRestartEnabled: true,
    autoRestartMinutes: 60,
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
function normalizePortableConfig(data) {
  const raw = data && data.format === 'yd-fleet-config' ? data.config : data;
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.accounts)) throw new Error('不是有效的总控台配置文件');
  if (data.format === 'yd-fleet-config' && data.version !== 1) throw new Error('配置文件版本不支持');
  if (raw.accounts.length > 1000) throw new Error('账号数量超过1000');
  function url(value, fallback) { const v = String(value || fallback); if (!/^https?:\/\//i.test(v)) throw new Error('游戏或脚本网址格式错误'); return v; }
  const accounts = raw.accounts.map((a, i) => {
    if (!a || typeof a.account !== 'string' || !a.account.trim()) throw new Error('第' + (i + 1) + '个账号无效');
    return {id:'acc_import_' + Date.now().toString(36) + '_' + i,account:a.account.trim(),password:String(a.password || ''),server:String(a.server || ''),invite:String(a.invite || ''),starterStorage:portableStorage(a.starterStorage),specialistPlans:a.specialistPlans&&typeof a.specialistPlans==='object'?a.specialistPlans:{},restoreStarterStorage:true};
  });
  return {gameUrl:url(raw.gameUrl,'http://yx.21-d.com:81/index.html'),loaderUrl:url(raw.loaderUrl,DEFAULT_LOADER_URLS[0]),browserPath:detectBrowserPath(),autoStartOnLaunch:raw.autoStartOnLaunch!==false,launchIntervalMs:Math.max(1000,Math.min(60000,Number(raw.launchIntervalMs)||2500)),autoRestartEnabled:raw.autoRestartEnabled!==false,autoRestartMinutes:Math.max(5,Math.min(1440,Number(raw.autoRestartMinutes)||60)),perfMode:PERF_MODES[raw.perfMode]?raw.perfMode:'standard',sharedCdpPort:0,recruitCaps:normalizeRecruitCaps(raw.recruitCaps),accounts};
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
  for (const u of urls) {
    try {
      const sep = u.includes('?') ? '&' : '?';
      const txt = await fetchText(u + sep + '_t=' + Date.now(), 10000);
      if (txt && txt.length > 100) { loaderTxt = txt; break; }
    } catch (e) { lastErr = e; }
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

  async evalJson(expression, awaitPromise = false) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise
    });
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
let nextAutoRestartAt = config.autoRestartEnabled ? Date.now() + Math.max(5, Number(config.autoRestartMinutes) || 60) * 60000 : 0;
let restartAllInProgress = false;
let lastAutoRestartAt = 0;

function rescheduleAutoRestart() {
  if (config.autoRestartEnabled) {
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

async function restartAllAccounts(reason) {
  if (restartAllInProgress) return;
  restartAllInProgress = true;
  try {
    console.log('[Fleet] 开始重启全部账号：' + (reason || '手动触发'));
    await closeAllWindows();
    // 等待 Chrome 进程完全释放独立缓存目录锁
    await sleep(1500);
    // 重启前强制刷新一次脚本缓存，顺便自动升级到最新脚本
    try { await getBundle(config.loaderUrl, true); } catch (e) {}
    for (const a of config.accounts) {
      try {
        await launchAccount(a.id);
      } catch (e) {
        console.error('[Fleet] 重启账号失败:', a.account, e && e.message);
      }
      await sleep(Math.max(1000, Number(config.launchIntervalMs) || 2500));
    }
    lastAutoRestartAt = Date.now();
  } finally {
    restartAllInProgress = false;
    rescheduleAutoRestart();
  }
}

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

  if (autoStart) {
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
  const inst = instances.get(accId);
  if (!inst || !inst.cdp || !inst.cdp.connected) {
    throw new Error('该账号未连接或尚未注入脚本');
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
    'window.YDStarter && window.YDStarter.executeFleetCommand(' + JSON.stringify(realAction) + ', ' + JSON.stringify(realPayload) + ')'
  );
  if(realAction==='specialist_start' && res && res.ok && inst.acc){
    inst.acc.specialistPlans=inst.acc.specialistPlans||{};inst.acc.specialistPlans[payload.type]=payload;saveConfig(config);
  }
  addInstLog(inst, '执行指令：' + realAction);
  return res || { ok: true };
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
          if (inst.state !== 'online') inst.state = 'online';
        }
      } catch (e) {}
    })());
  }
  await Promise.all(jobs);
}

// Background poller: refresh live snapshots from all connected instances every 2.5s + check periodic auto-restart
setInterval(async () => {
  if (config.autoRestartEnabled && nextAutoRestartAt > 0 && Date.now() >= nextAutoRestartAt && !restartAllInProgress && config.accounts.length > 0) {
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
    <h1>跃动多开起号总控台（便携版 v17）</h1>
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
      <span style="color:#88a6c4;font-size:11px">切换模式后点「保存全局设置」并「立即重启全部」生效</span>
    </div>
    <div class="row">
      <label><input id="autoRestartEnabled" type="checkbox" /> 开启定时重启全部账号</label>
      <label>间隔（分钟）：<input id="autoRestartMinutes" type="number" min="5" max="1440" style="width:80px" /></label>
      <span id="restartCountdown" style="color:#ffd97d;font-size:12px"></span>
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
        <button class="btn-gold" onclick="batchAction('restart_all')">立即重启全部</button>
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
  await api('/api/config', {
    gameUrl: document.getElementById('gameUrl').value.trim(),
    loaderUrl: document.getElementById('loaderUrl').value.trim(),
    browserPath: document.getElementById('browserPath').value.trim(),
    autoStartOnLaunch: document.getElementById('autoStartOnLaunch').checked,
    autoRestartEnabled: document.getElementById('autoRestartEnabled').checked,
    autoRestartMinutes: Math.max(5, Math.min(1440, Number(document.getElementById('autoRestartMinutes').value) || 60)),
    recruitCaps:{warlordWan:Number(document.getElementById('warlordCapWan').value)||0,rarityWan:Number(document.getElementById('rarityCapWan').value)||0},
    perfMode: document.getElementById('perfMode').value || 'standard'
  });
  refresh();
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

async function refresh() {
  const data = await api('/api/state');
  lastData = data;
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
      cdEl.textContent = '正在执行全部重启...';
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
  const items = data.items || [];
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
    actBtns=actBtns.replace('</td>','<button class="btn-gold" data-special-id="'+esc(it.id)+'">专项强化</button></td>');
    const accCell = '<td><b style="cursor:pointer;color:#9fd8ff;text-decoration:underline" title="点击自动切换到该账号浏览器窗口" onclick="act(\\'' + it.id + '\\',\\'' + (isAlive ? 'focus' : 'launch') + '\\')">' + esc(it.account) + '</b>' +
      (s.roleName && s.roleName !== it.account ? ' <span style="color:#8fb0d4">(' + esc(s.roleName) + ')</span>' : '') +
      '<div style="color:#7e9db8;font-size:11px;margin-top:2px">' + esc(s.serverName || it.server || '-') + '</div></td>';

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

async function startServer() {
  const port = await findFreePort(17880);
  const server = http.createServer(async (req, res) => {
    const sendJson = (obj, code = 200) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(obj));
    };
    try {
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
            server: a.server,
            invite: a.invite,
            state: inst ? inst.state : 'stopped',
            lastMsg: inst ? inst.lastMsg : '',
            snapshot: inst ? inst.snapshot : null,
            logs: inst ? inst.logs.slice(-20) : []
          };
        });
        return sendJson({ config, items, nextAutoRestartAt, restartAllInProgress, lastAutoRestartAt });
      }
      if (req.method === 'POST' && req.url === '/api/config') {
        const b = await readJsonBody(req);
        if (b.gameUrl != null) config.gameUrl = String(b.gameUrl).trim();
        if (b.loaderUrl != null) config.loaderUrl = String(b.loaderUrl).trim() || DEFAULT_LOADER_URLS[0];
        if (b.browserPath != null) config.browserPath = String(b.browserPath).trim();
        if (b.autoStartOnLaunch != null) config.autoStartOnLaunch = !!b.autoStartOnLaunch;
        if (b.autoRestartEnabled != null) config.autoRestartEnabled = !!b.autoRestartEnabled;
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
        await stopAccountWindow(b.id);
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
        return sendJson(await stopAccountWindow(b.id));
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
          restartAllAccounts('手动点击立即重启全部').catch(() => {});
          return sendJson({ ok: true });
        }
        if (b.action === 'close_all') {
          await closeAllWindows();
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
