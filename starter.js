(function (window) {
  "use strict";

  if (window.__YD_STARTER_LOADED__) return;
  if(window.YDStarter){
    try{
      if(typeof window.YDStarter.dispose==="function")window.YDStarter.dispose();
      else if(typeof window.YDStarter.executeFleetCommand==="function"){
        window.YDStarter.executeFleetCommand("stop_starter");
        window.YDStarter.executeFleetCommand("stop_daily");
        window.YDStarter.executeFleetCommand("specialist_stop");
        var oldClose=window.document&&window.document.querySelector("#ys_close");if(oldClose)oldClose.click();
      }
    }catch(e){window.console.warn("旧起号实例停止失败",e);}
  }
  var starterGeneration=(Number(window.__YD_STARTER_GENERATION__)||0)+1;
  window.__YD_STARTER_GENERATION__=starterGeneration;
  window.__YD_STARTER_LOADED__ = true;

  var running = false;
  var runToken = 0;
  var runSettling = false;
  var runStartedAt = 0;
  var stopReason = "";
  var lastTextTapAt = 0;
  var panel = null;
  var statusEl = null;
  var startButton = null;
  var fleetLite = window.__YD_FLEET_LITE__===true;
  var lastLiteError="";
  var fleetPulse={at:0,timeouts:0};
  function recordFleetEvent(text,level){
    if(/超时|timed? ?out/i.test(String(text)))fleetPulse.timeouts++;
    else if(level==="success")fleetPulse.at=Date.now();
  }
  var logEl = null;
  var progressEl = null;
  var secretPassword = "";
  var redeemStopped = false;
  var redeemPopup = null;
  var redeemPopupStatus = null;
  var redeemPopupLog = null;
  var redeemRunToken = 0;
  var redeemIndependentRunning = false;
  var parallelLogPanel = null;
  var parallelLogEls = {};
  var parallelStatsEls = {};
  var parallelLogs = { chest: [], warlord: [], rune: [], redeem: [] };
  var parallelStats = {
    chest: { operations: 0, items: 0, refines: 0, rateLimits: 0 },
    warlord: { activates: 0, upgrades: 0 },
    rune: { operations: 0, draws: 0 },
    redeem: { operations: 0, success: 0, failed: 0 }
  };
  var lastClickedButton = "";
  var lastClickedAt = 0;
  var clickStrikes = {};
  var logLines = [];
  // 热重载时停止旧实例，避免两个后台循环重复刷新购买。
  if (window.__YD_DISCOUNT_SHOP_STATE__) {
    window.__YD_DISCOUNT_SHOP_STATE__.enabled = false;
    clearTimeout(window.__YD_DISCOUNT_SHOP_STATE__.timer);
  }
  var discountShop = window.__YD_DISCOUNT_SHOP_STATE__ = {
    enabled: false, busy: false, timer: null, gem: true, rune: true,
    refreshes: 0, gemCount: 0, runeCount: 0, buys: 0, buyCost: 0, refreshCost: 0, errors: 0
  };
  var OPEN_BOX_ITEM_ID = 10400000;
  var chestRequestRunning = false;
  var sellRequestRunning = false;
  var stageRequestRunning = false;
  var arenaRequestRunning = false;
  var wildBossRequestRunning = false;
  var lairRequestRunning = false;
  var boxGrowthRunning = false;
  var chestLevelMaxed = false;
  var chestTierMaxed = false;
  var chestLevelMaxNoticeLogged = false;
  var chestTierMaxNoticeLogged = false;
  var lastChestFailure = "";
  var GOLD_ITEM_ID = 10100000;
  var SPEED_TICKET_ITEM_ID = 10700000;
  var EQUIP_REFINE_STONE_ID = 14600000;
  var EQUIP_SUPREME_QUALITY = 10;
  var EQUIP_REFINE_BASE_GAP_MS = 120;
  var ARENA_TICKET_ITEM_ID = 10500000;
  var GOLD_MARKET_ITEM_ID = 10100001;
  var DIAMOND_ITEM_ID = 10300000;
  var GOLD_PURCHASE_DIAMOND_BUDGET = 100000;
  var SPEED_PURCHASE_DIAMOND_BUDGET = 150000;
  var keptEquipmentUids = {};
  var keepEquipRunning = false;
  var lockedEquipParts = {};
  var lastChestPendingLogAt = 0;
  var lastChestGrowthLogAt = 0;
  var lastChestLairLogAt = 0;
  var chestNeedsAutoSell = false;
  var lastChestOpenLogAt = 0;
  var parallelChest = {
    token: 0,
    timer: null,
    opened: 0,
    lastReportAt: 0,
    waitingSince: 0,
    retryWear: false,
    independent: false,
    runToken: 0
  };
  var equipRefineState = {
    running: false,
    gapMs: EQUIP_REFINE_BASE_GAP_MS,
    lastNoMaterialLogAt: 0,
    total: 0
  };

  var REDEEM_CODES = [
    { code: "JQYD111", label: "幻凯" },
    { code: "JQYD222", label: "幻凯" },
    { code: "JQYD333", label: "经验+钻石" },
    { code: "JQYD444", label: "宝箱+加速劵+符文碎片" },
    { code: "JQYD555", label: "钻石+战役挑战卡+驯兽鞭+4级宝石选择+史诗级魔兽蛋" },
    { code: "JQYD666", label: "幻凯" },
    { code: "JQYD777", label: "完美群雄随机包+传说炼魂果+高级寻宝令+完美魂卡随机包" },
    { code: "JQYD888", label: "魔能矿+极品魔能矿+回溯石+保级花" },
    { code: "JQYD999", label: "金币" },
    { code: "JQYD123", label: "称号+幻凯+头像框" },
    { code: "JQYD124", label: "经验+宝箱+魂核+传说炼魂果+完美卡牌选择箱+高级寻宝令" },
    { code: "JQYD125", label: "传说炼魂果+高级寻宝令+保级花" },
    { code: "JQYD126", label: "经验+宝箱+魂核+传说炼魂果+高级寻宝令" },
    { code: "JQYD127", label: "钻石" },
    { code: "JQYDBCMM", label: "代金劵300万" },
    { code: "JQYDBCM1", label: "至尊神石" },
    { code: "JXLBM121", label: "代金卷" },
    { code: "JQYD129", label: "跃动主宰永久动态称号" },
    { code: "JQYD131", label: "多倍挑战" }
  ];

  function errorText(error) {
    if (typeof error === "string") return error;
    try {
      return error && (
        error.message || error.error || error.reason || JSON.stringify(error)
      ) || String(error);
    } catch (e) {
      return String(error);
    }
  }

  // 静默屏蔽游戏引擎的「找不到语言包id」刷屏警告（避免控制台数十万条警告拖慢页面）
  (function muteMissingLangWarnings() {
    if (window.__YD_LANG_WARN_MUTED__) return;
    window.__YD_LANG_WARN_MUTED__ = true;
    ["warn", "error", "log"].forEach(function (m) {
      var orig = window.console && window.console[m];
      if (typeof orig !== "function") return;
      window.console[m] = function () {
        if (arguments.length && typeof arguments[0] === "string" && arguments[0].indexOf("找不到语言包id") >= 0) {
          return;
        }
        return orig.apply(this, arguments);
      };
    });
  })();

  // ===== 后台标签页保活防节流（Web Worker 驱动 sleep + 后台 Egret 补帧） =====
  var bgKeepAlive = {
    enabled: true,
    worker: null,
    nextId: 1,
    callbacks: {},
    pumpTimer: null,
    workerOk: false
  };

  function initBgKeepAliveWorker() {
    if (bgKeepAlive.worker || typeof window.Worker !== "function" || typeof window.Blob !== "function") return;
    try {
      var code =
        "var timers={};" +
        "self.onmessage=function(e){" +
          "var d=e.data||{};" +
          "if(d.cmd==='set'){" +
            "timers[d.id]=setTimeout(function(){delete timers[d.id];self.postMessage({id:d.id});},Math.max(0,Number(d.ms)||0));" +
          "}else if(d.cmd==='clear'){" +
            "if(timers[d.id]){clearTimeout(timers[d.id]);delete timers[d.id];}" +
          "}" +
        "};";
      var blob = new Blob([code], { type: "application/javascript" });
      var url = URL.createObjectURL(blob);
      var w = new Worker(url);
      w.onmessage = function (e) {
        var id = e.data && e.data.id;
        var cb = bgKeepAlive.callbacks[id];
        if (cb) {
          delete bgKeepAlive.callbacks[id];
          try { cb(); } catch (err) {}
        }
      };
      w.onerror = function () {
        bgKeepAlive.workerOk = false;
        bgKeepAlive.worker = null;
      };
      bgKeepAlive.worker = w;
      bgKeepAlive.workerOk = true;
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
    } catch (e) {
      bgKeepAlive.workerOk = false;
    }
  }

  function workerSetTimeout(fn, ms) {
    if (bgKeepAlive.enabled && bgKeepAlive.worker && bgKeepAlive.workerOk) {
      var id = bgKeepAlive.nextId++;
      bgKeepAlive.callbacks[id] = fn;
      try {
        bgKeepAlive.worker.postMessage({ cmd: "set", id: id, ms: Math.max(0, Number(ms) || 0) });
        return { isWorker: true, id: id };
      } catch (e) {
        delete bgKeepAlive.callbacks[id];
      }
    }
    return { isWorker: false, id: setTimeout(fn, ms) };
  }

  function workerClearTimeout(handle) {
    if (!handle) return;
    if (handle.isWorker) {
      delete bgKeepAlive.callbacks[handle.id];
      try { if (bgKeepAlive.worker) bgKeepAlive.worker.postMessage({ cmd: "clear", id: handle.id }); } catch (e) {}
    } else {
      clearTimeout(handle.id);
    }
  }

  function startBgEgretPump() {
    if (bgKeepAlive.pumpTimer) return;
    function tick() {
      bgKeepAlive.pumpTimer = workerSetTimeout(function () {
        if (bgKeepAlive.enabled && document.hidden) {
          try {
            if (window.egret && window.egret.ticker && typeof window.egret.ticker.update === "function") {
              window.egret.ticker.update();
            }
          } catch (e) {}
        }
        tick();
      }, 160);
    }
    tick();
  }

  initBgKeepAliveWorker();
  startBgEgretPump();

  function sleep(ms) {
    return new Promise(function (resolve) { workerSetTimeout(resolve, ms); });
  }

  var pendingStatus=null;
  function setStatus(text, level) {
    pendingStatus=[String(text),level];
    if(!drawable(panel))return;
    if (!statusEl) return;
    statusEl.textContent = String(text);
    statusEl.style.color = level === "error" ? "#ff9c8d" :
      (level === "success" ? "#a8df9b" :
        (level === "warn" ? "#ffd27a" : "#9fd8ff"));
  }

  function starterVersionText() {
    var build = window.__YD_RUNTIME_BUILD__ ||
      window.__YD_STARTER_BUILD__ || "未知";
    var loaderVersion = window.__YD_STARTER_LOADER_VERSION__ || "未知";
    return "起号包：" + build + " · 加载器：" + loaderVersion;
  }

  function starterOption(id) {
    if (!panel) return false;
    var input = panel.querySelector("#" + id);
    return !!(input && input.checked);
  }

  function fastOpenEnabled() {
    if (!panel) return false;
    return starterOption("ys_fast_open");
  }

  function parallelChestEnabled() {
    if (!panel) return false;
    return starterOption("ys_parallel_open");
  }

  function stopParallelChestLoop() {
    parallelChest.token += 1;
    parallelChest.independent = false;
    if (parallelChest.timer) {
      clearTimeout(parallelChest.timer);
      parallelChest.timer = null;
    }
  }

  function startParallelChestLoop(token, independent) {
    if(islandOnlyMode)return;
    stopParallelChestLoop();
    parallelChest.opened = 0;
    parallelChest.lastReportAt = 0;
    parallelChest.waitingSince = 0;
    parallelChest.retryWear = false;
    parallelChest.independent = !!independent;
    parallelChest.runToken = token;
    var loopToken = parallelChest.token;
    var alive = function () {
      if (loopToken !== parallelChest.token || !parallelChestEnabled()) {
        return false;
      }
      return independent || (running && token === runToken);
    };
    var tick = async function () {
      parallelChest.timer = null;
      if (!alive()) return;
      var delay = 600;
      try {
        delay = await parallelChestStep(token);
      } catch (error) {
        delay = 2000;
      }
      if (!alive()) return;
      if (!(delay >= 25)) delay = 25;
      parallelChest.timer = setTimeout(tick, delay);
    };
    parallelChest.timer = setTimeout(tick, 800);
    addParallelLog("chest",
      "开箱并行循环已启动（面板开关可随时关闭）", "success");
  }

  async function parallelChestStep(token) {
    if(window.__ydChestExchange)return 300;
    if (!parallelChestEnabled()) return 1500;
    if (battleLayerActive()) return 400;
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.Rpc !== "function") return 3000;
    if (allEquippedSupreme(g)) {
      var pendingList = [];
      try {
        if (typeof model.getOpenList === "function") {
          pendingList = model.getOpenList() || [];
        }
      } catch (e) {}
      if (!pendingList.length && await refineLowestStarBatch(token)) {
        return 80;
      }
    }
    var task = null;
    try { task = currentMainTask(); } catch (e) {}
    var config = null;
    if (task) {
      try {
        config = g.Config.KnightsMainTaskConfig[task.id] || null;
      } catch (e) {}
    }
    if (isEquipTask(task, config) || isSellEquipTask(task, config)) {
      return 600;
    }
    var stock = 0;
    try {
      stock = Number(model.getItemCountById(OPEN_BOX_ITEM_ID)) || 0;
    } catch (e) {}
    var openList = [];
    try {
      if (typeof model.getOpenList === "function") {
        openList = model.getOpenList() || [];
      }
    } catch (e) {}
    var fastMode = fastOpenEnabled();
    if (openList.length > 0) {
      if (chestRequestRunning || sellRequestRunning || keepEquipRunning) {
        return fastMode ? 35 : 200;
      }
      parallelChest.waitingSince = parallelChest.waitingSince || Date.now();
      if (fastMode) {
        if (!parallelChest.retryWear && equippedCountAtQuality(model, 1) < 12) {
          parallelChest.retryWear = true;
          lockedEquipParts = {};
          await keepHighPowerEquipment(token);
          return 40;
        }
        if (findMissingSupremeInOpenList(g, model).length > 0) {
          await equipMissingSupremeInOpenList(token);
        }
        var quickSold = await autoSellOpenList(token, true, true);
        if (quickSold) {
          parallelChest.waitingSince = 0;
          parallelChest.retryWear = false;
          return starterChestGapMs();
        }
        // 开箱位残留装备卖不掉（如被标为 keptEquipmentUids / protectedEquip 且战力更高未穿戴）→ 先强制尝试穿戴，仍残留则强制出售清位
        if (Date.now() - parallelChest.waitingSince > 2500) {
          var stuckList = [];
          try { stuckList = (model.getOpenList() || []).filter(function (eq) { return eq && Number(eq.uid) > 0; }); } catch (e) {}
          if (stuckList.length) {
            stuckList.forEach(function (eq) { delete keptEquipmentUids[eq.uid]; });
            lockedEquipParts = {};
            try { await keepHighPowerEquipment(token); } catch (e) {}
            var stillStuck = [];
            try { stillStuck = (model.getOpenList() || []).filter(function (eq) { return eq && Number(eq.uid) > 0; }); } catch (e) {}
            if (stillStuck.length && !sellRequestRunning && typeof model.sendSellEquip === "function") {
              addParallelLog("chest", "并行开箱：检测到 " + stillStuck.length + " 件残留阻塞装备，强制清理以恢复开箱", "warn");
              sellRequestRunning = true;
              try {
                await recycleOpenEquipmentConfirmed(model,stillStuck,0,token);
                await sleep(220);
              } catch (e) {} finally {
                sellRequestRunning = false;
              }
            }
          }
          parallelChest.waitingSince = Date.now();
        }
        return 400;
      }
      await autoSellOpenList(token,false,false);
      return 600;
    }
    parallelChest.waitingSince = 0;
    parallelChest.retryWear = false;
    if (stock <= 0) {
      if (Date.now() - parallelChest.lastReportAt > 60000) {
        parallelChest.lastReportAt = Date.now();
        addParallelLog("chest",
          "并行开箱：宝箱库存为 0，等待游戏同步", "warn");
      }
      return 3000;
    }
    if (chestRequestRunning) return fastMode ? 30 : 120;
    if (openTaskChest(null, null, true, true)) {
      parallelChest.opened += 1;
      if (fastMode) recordFastRound(Date.now());
      if (Date.now() - parallelChest.lastReportAt > 30000) {
        parallelChest.lastReportAt = Date.now();
        addParallelLog("chest",
          "并行开箱进行中：库存约 " + stock + "，已开 " +
          parallelChest.opened + " 次", "info"
        );
      }
      return fastMode ? starterChestGapMs() : 500;
    }
    return 500;
  }

  var CHEST_SPEEDS = [1, 2, 3, 5, 8, 10, 15];
  var CHEST_PROFILES = {
    1: { factor: 1, sellBatch: 20, batchGapMs: 50 },
    2: { factor: 1.2, sellBatch: 20, batchGapMs: 42 },
    3: { factor: 1.4, sellBatch: 25, batchGapMs: 36 },
    5: { factor: 1.5, sellBatch: 50, batchGapMs: 33 },
    8: { factor: 2.5, sellBatch: 80, batchGapMs: 20 },
    10: { factor: 3.5, sellBatch: 100, batchGapMs: 14 },
    15: { factor: 5.0, sellBatch: 150, batchGapMs: 8 }
  };
  var CHEST_SPEED_KEY = "yd_starter_chest_speed";
  var starterChestSpeed = 5;
  try {
    var savedSpeed = Number(window.localStorage.getItem(CHEST_SPEED_KEY));
    if (CHEST_SPEEDS.indexOf(savedSpeed) >= 0) starterChestSpeed = savedSpeed;
  } catch (e) {}
  var CHEST_FALLBACK_COUNTS = [50, 20, 15, 10, 5, 1];
  var chestBatchCap = 50;
  var lastKnownBoxTier = 0;

  function starterChestProfile() {
    return CHEST_PROFILES[starterChestSpeed] || CHEST_PROFILES[5];
  }

  function starterChestGapMs() {
    return Math.max(8, starterChestProfile().batchGapMs + (fastChestThrottle.extraMs || 0));
  }

  function stepDownChestBatchCap(failedCount, capacity) {
    var floor = Math.max(1, Number(capacity) || 1);
    for (var i = 0; i < CHEST_FALLBACK_COUNTS.length; i++) {
      var c = CHEST_FALLBACK_COUNTS[i];
      if (c < failedCount) {
        chestBatchCap = Math.max(floor, c);
        return chestBatchCap;
      }
    }
    chestBatchCap = floor;
    return chestBatchCap;
  }

  var fastRoundStats = { rounds: 0, totalMs: 0, lastAt: 0 };
  var fastChestThrottle = { extraMs: 0, okStreak: 0, count: 0 };

  function recordFastRound(stamp) {
    var now = Number(stamp) || Date.now();
    if (fastRoundStats.lastAt) {
      fastRoundStats.rounds += 1;
      fastRoundStats.totalMs += now - fastRoundStats.lastAt;
      if (fastRoundStats.rounds >= 20) {
        addLog(
          "极速开箱：近 " + fastRoundStats.rounds + " 轮平均 " +
          Math.round(fastRoundStats.totalMs / fastRoundStats.rounds) +
          " ms/轮",
          "success"
        );
        fastRoundStats.rounds = 0;
        fastRoundStats.totalMs = 0;
      }
    }
    fastRoundStats.lastAt = now;
  }

  function equippedEquipmentConfig(g, equip) {
    if (!equip) return null;
    try { return g.Config.KnightsItemConfig[equip.id] || null; } catch (e) {}
    return null;
  }

  function allEquippedSupreme(g) {
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.getEquipByPart !== "function") return false;
    for (var part = 1; part <= 12; part++) {
      var equip = null;
      try { equip = model.getEquipByPart(part); } catch (e) {}
      if (!equip) return false;
      var itemCfg = equippedEquipmentConfig(g, equip);
      if (!itemCfg ||
        Number(itemCfg.quality) < EQUIP_SUPREME_QUALITY) return false;
    }
    return true;
  }

  function equipmentRefinePlan(g) {
    var model = g && g.OpenBoxModel;
    var equipModel = g && g.EquipModel;
    var cfg = g && g.Config;
    if (!model || !equipModel || !cfg ||
      !cfg.KnightsRefineConfig) return [];
    var rows = [];
    for (var part = 1; part <= 12; part++) {
      var equip = null;
      try { equip = model.getEquipByPart(part); } catch (e) {}
      if (!equip) continue;
      var itemCfg = equippedEquipmentConfig(g, equip);
      if (!itemCfg ||
        Number(itemCfg.quality) < EQUIP_SUPREME_QUALITY) continue;
      var eligible = false;
      try {
        eligible = !!equipModel.checkRefineOpenById(equip.id);
      } catch (e) {}
      if (!eligible) continue;
      var star = 0;
      try { star = Number(equipModel.getLvBySlot(part)) || 0; } catch (e) {}
      var tier = cfg.KnightsRefineConfig[star];
      var costs = (tier && tier.cost || []).filter(function (cost) {
        return cost && Number(cost.id) > 0 && Number(cost.count) > 0;
      });
      if (!costs.length) continue;
      var affordable = costs.every(function (cost) {
        return (Number(model.getItemCountById(cost.id)) || 0) >=
          Number(cost.count);
      });
      rows.push({
        part: part,
        star: star,
        costs: costs,
        affordable: affordable
      });
    }
    return rows.sort(function (a, b) {
      return a.star - b.star || a.part - b.part;
    });
  }

  async function requestEquipRefine(equipModel, part) {
    for (var attempt = 1; attempt <= 5; attempt++) {
      var reply = null;
      try {
        reply = await gameRpc(equipModel, 10009, {
          type: Number(part)
        }, 12000);
      } catch (error) {
        if (attempt >= 5) throw error;
        await sleep(500 * attempt);
        continue;
      }
      var message = String(
        reply && (reply.error || reply.message || reply.strMsgTxt) || ""
      );
      if (/action_rate_limited/i.test(message)) {
        equipRefineState.gapMs = Math.min(
          1500,
          equipRefineState.gapMs + 120
        );
        var retryAfter = Number(
          reply && (reply.retryAfterMs ||
            (reply.data && reply.data.retryAfterMs))
        ) || (EQUIP_REFINE_BASE_GAP_MS * Math.pow(2, attempt - 1));
        await sleep(Math.min(60000, Math.max(
          equipRefineState.gapMs,
          retryAfter
        )));
        continue;
      }
      return reply;
    }
    throw new Error("装备精炼连续限频");
  }

  async function refineLowestStarBatch(token) {
    if (equipRefineState.running) return false;
    var g = window.GameGlobalYDXZ;
    if (!g || !g.EquipModel || !allEquippedSupreme(g)) return false;
    var plan = equipmentRefinePlan(g);
    var affordable = plan.filter(function (row) {
      return row.affordable;
    });
    if (!affordable.length) {
      if (Date.now() - equipRefineState.lastNoMaterialLogAt > 30000) {
        equipRefineState.lastNoMaterialLogAt = Date.now();
        addParallelLog("chest",
          "一键精炼暂停：没有可支付精炼材料的至尊装备", "warn");
      }
      return false;
    }
    var target = affordable[0];
    equipRefineState.running = true;
    var completed = 0;
    addParallelLog("chest",
      "一键精炼：选择当前最低星级部位 " + target.part +
      "（" + target.star + " 星），本轮执行 10 次", "info");
    try {
      for (var step = 0; step < 10; step++) {
        ensureRunning(token);
        var current = equipmentRefinePlan(g).filter(function (row) {
          return row.part === target.part && row.affordable;
        })[0];
        if (!current) break;
        var before = current.star;
        var reply = await requestEquipRefine(g.EquipModel, target.part);
        if (!reply ||
          (reply.result !== undefined && Number(reply.result) !== 0) ||
          !reply.slot) {
          addParallelLog("chest",
            "装备精炼结果未确认，本轮停止，避免重复扣除", "warn");
          break;
        }
        try {
          g.OpenBoxModel.updateEquipByPart(target.part, reply.slot);
        } catch (e) {}
        try { g.MessageCenter.ins().dispatch(25); } catch (e) {}
        completed += 1;
        equipRefineState.total += 1;
        addParallelStat("chest", "refines", 1);
        var after = 0;
        try { after = Number(g.EquipModel.getLvBySlot(target.part)) || 0; } catch (e) {}
        addParallelLog("chest",
          "部位 " + target.part + " 精炼成功：" +
          before + " → " + (after || before), "success");
        await sleep(equipRefineState.gapMs);
      }
    } catch (error) {
      if (!(error && error.code === "STARTER_STOPPED")) {
        addParallelLog("chest",
          "一键精炼异常：" + errorText(error), "warn");
      }
    } finally {
      equipRefineState.running = false;
    }
    if (completed > 0) {
      addParallelLog("chest",
        "一键精炼本轮结束：完成 " + completed +
        " 次，将重新选择最低星级部位", "success");
    }
    return completed > 0;
  }

  var mainLogRenderTimer = null;
  var parallelLogRenderTimers = {};
  var parallelStatsTimer = null;

  function formatClock() {
    var d = new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    var s = d.getSeconds();
    return (h < 10 ? "0" : "") + h + ":" +
      (m < 10 ? "0" : "") + m + ":" +
      (s < 10 ? "0" : "") + s;
  }

  var visibleOnly=true;
  function drawable(box){
    return !!box && (!visibleOnly || (!document.hidden && box.isConnected && box.style.display!=="none" && !box.classList.contains("yd-compact-panel")));
  }
  function syncLines(el,items,daily){
    var last=el.lastElementChild;
    var from=last?items.lastIndexOf(last._ydItem):-1;
    if(from<0)el.textContent="";
    if(from===items.length-1&&from>=0)return;
    var fragment=document.createDocumentFragment();
    for(var i=from+1;i<items.length;i++){
      var item=items[i],row=document.createElement("div");
      row._ydItem=item;
      row.style.cssText=daily?"margin-bottom:2px;word-break:break-all":"white-space:pre-wrap";
      row.style.color=item.level==="error"?"#ff8b7d":item.level==="warn"?"#ffd27a":item.level==="success"?"#a8df9b":daily?"#c7d4cb":"#a9c6d9";
      row.textContent=(item.task?"["+item.task+"] ":"")+item.text;
      fragment.appendChild(row);
    }
    el.appendChild(fragment);
    while(el.childElementCount>items.length)el.firstElementChild.remove();
    el.scrollTop=el.scrollHeight;
  }
  function repaintPanels(only){
    if(document.hidden && visibleOnly)return;
    if((!only||only===panel)&&drawable(panel)){
      if(pendingStatus)setStatus(pendingStatus[0],pendingStatus[1]);
      if(!fleetLite&&!mainLogRenderTimer)flushMainLog();
    }
    if((!only||only===dailyBatchState.panel)&&drawable(dailyBatchState.panel))refreshDailyRunButton();
    if(fleetLite)return;
    if((!only||only===parallelLogPanel)&&drawable(parallelLogPanel)){
      Object.keys(parallelLogs).forEach(function(k){if(!parallelLogRenderTimers[k])renderParallelLog(k);});
      if(!parallelStatsTimer)updateParallelStatsNow();
    }
    var box=dailyBatchState.panel;
    if((!only||only===box)&&drawable(box)){
      if(!dailyBatchState.liveTimer)renderDailyLiveBox();
      renderDailyErrorBox();
      renderDailyExecutionGraph();
      Object.keys(dailyBatchState.statusMap||{}).forEach(function(id){
        var v=dailyBatchState.statusMap[id];paintBadge(id,v.text,v.color);
      });
    }
  }
  function onPanelVisibility(){if(!document.hidden)repaintPanels();}
  document.addEventListener("visibilitychange",onPanelVisibility);
  function flushMainLog() {
    mainLogRenderTimer = null;
    if (!logEl) return;
    if(!fleetLite&&drawable(panel))syncLines(logEl,logLines.slice(-60),false);
  }

  function addLog(text, level) {
    recordFleetEvent(text,level);
    if(fleetLite){
      if(level==="error"){
        lastLiteError=String(text||"").slice(0,300);
        setStatus(lastLiteError,"error");
      }
      return;
    }
    var line = "[" + formatClock() + "] " + String(text || "");
    logLines.push({ text: line, level: level || "info" });
    if(specialistState&&specialistState.running){specialistState.logs=specialistState.logs||[];specialistState.logs.push(line);if(specialistState.logs.length>100)specialistState.logs.shift();}
    if (logLines.length > 80) logLines.shift();
    if (level === "error" || level === "warn") {
      window.console.log("[YDStarter] " + text);
      try {
        if (typeof dailyBatchState !== "undefined" && dailyBatchState && dailyBatchState.running) {
          appendDailyErrorLog(line, level);
        }
      } catch (e) {}
    }
    try {
      if (typeof dailyBatchState !== "undefined" && dailyBatchState && dailyBatchState.running) {
        appendDailyLiveLog(line, level || "info");
      }
    } catch (e) {}
    if (!logEl || mainLogRenderTimer || !drawable(panel)) return;
    mainLogRenderTimer = setTimeout(flushMainLog, 220);
  }

  function parallelLogTitle(kind) {
    if (kind === "chest") return "开箱";
    if (kind === "warlord") return "群雄";
    if (kind === "rune") return "符文";
    return "兑换码";
  }

  function attachPanelMinimize(panelEl, btnEl, opts) {
    if (!panelEl || !btnEl) return;
    var style=document.getElementById("ys_compact_panel_style");
    if(!style){
      style=document.createElement("style");
      style.id="ys_compact_panel_style";
      document.head.appendChild(style);
    }
    style.textContent =
      ".yd-compact-panel{width:max-content!important;max-width:calc(100vw - 32px)!important;max-height:none!important;overflow:visible!important;padding:5px 8px!important;box-sizing:border-box!important}" +
      ".yd-compact-panel>:not(:first-child),.yd-compact-panel>:first-child>:first-child>div,.yd-compact-panel>:first-child>:first-child>b{display:none!important}" +
      ".yd-compact-panel>:first-child{margin:0!important;gap:8px}" +
      ".yd-compact-panel>:first-child>:first-child{font-size:0!important}" +
      ".yd-compact-panel>:first-child>:first-child::before{content:attr(data-yd-short);font:bold 13px sans-serif;white-space:nowrap}" +
      ".yd-compact-panel button{white-space:nowrap;padding:4px 7px!important}";
    var label=panelEl.firstElementChild.firstElementChild;
    label.setAttribute("data-yd-short", {ys_min:"自动起号",ys_daily_min:"日常任务",ys_parallel_logs_min:"并行日志"}[btnEl.id]);
    function collapse(on){
      panelEl.classList.toggle("yd-compact-panel",on);
      btnEl.textContent=on?"展开":"最小化";
      btnEl.setAttribute("aria-expanded",String(!on));
      if(opts && typeof opts.onToggle==="function")opts.onToggle(on);
    }
    btnEl.onclick=function(){collapse(!panelEl.classList.contains("yd-compact-panel"));if(!panelEl.classList.contains("yd-compact-panel"))repaintPanels(panelEl);};
    collapse(window.__YD_COLLAPSE_PANELS__===true && !(fleetLite && btnEl.id==="ys_daily_min"));
  }

  function ensureParallelLogPanel() {
    if(fleetLite)return;
    if (parallelLogPanel) {
      parallelLogPanel.style.display = "block";
      return;
    }
    parallelLogPanel = document.createElement("div");
    parallelLogPanel.id = "yd_parallel_log_panel";
    parallelLogPanel.style.cssText =
      "position:fixed;left:14px;bottom:10px;z-index:2147483550;" +
      "width:min(1040px,calc(100vw - 28px));max-height:36vh;overflow:auto;" +
      "padding:11px;border:2px solid #63c6d8;border-radius:10px;" +
      "background:rgba(12,20,15,.99);color:#e8f4ec;" +
      "box-shadow:0 12px 38px #000c;font:12px/1.45 sans-serif";
    parallelLogPanel.innerHTML =
      "<div style='display:flex;justify-content:space-between;" +
      "align-items:center;margin-bottom:8px'>" +
        "<b style='color:#bdefff;font-size:16px'>并行任务日志与统计</b>" +
        "<div style='display:flex;gap:6px;align-items:center'>" +
          "<button id='ys_parallel_logs_min' type='button' style='padding:4px 8px'>最小化</button>" +
          "<button id='ys_parallel_logs_close' type='button' style='padding:4px 8px'>关闭</button>" +
        "</div>" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:repeat(4,minmax(0,1fr));" +
      "gap:8px;margin-bottom:8px'>" +
        "<div id='ys_stats_chest' style='padding:7px;border:1px solid #3f5f51;" +
        "border-radius:6px;background:#14231a;color:#b9d8c6'>开箱统计</div>" +
        "<div id='ys_stats_warlord' style='padding:7px;border:1px solid #3f5f51;" +
        "border-radius:6px;background:#14231a;color:#b9d8c6'>群雄统计</div>" +
        "<div id='ys_stats_rune' style='padding:7px;border:1px solid #3f5f51;" +
        "border-radius:6px;background:#14231a;color:#b9d8c6'>符文统计</div>" +
        "<div id='ys_stats_redeem' style='padding:7px;border:1px solid #3f5f51;" +
        "border-radius:6px;background:#14231a;color:#b9d8c6'>兑换码统计</div>" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:repeat(4,minmax(0,1fr));" +
      "gap:8px'>" +
        "<div><b style='color:#ffe6a8'>开箱日志</b>" +
        "<div id='ys_log_chest' style='height:220px;overflow:auto;" +
        "margin-top:5px;padding:7px;border:1px solid #354231;" +
        "border-radius:6px;background:#0d140f;color:#a9c6d9;" +
        "font:11px/1.4 monospace'></div></div>" +
        "<div><b style='color:#ffe6a8'>群雄日志</b>" +
        "<div id='ys_log_warlord' style='height:220px;overflow:auto;" +
        "margin-top:5px;padding:7px;border:1px solid #354231;" +
        "border-radius:6px;background:#0d140f;color:#a9c6d9;" +
        "font:11px/1.4 monospace'></div></div>" +
        "<div><b style='color:#ffe6a8'>符文日志</b>" +
        "<div id='ys_log_rune' style='height:220px;overflow:auto;" +
        "margin-top:5px;padding:7px;border:1px solid #354231;" +
        "border-radius:6px;background:#0d140f;color:#a9c6d9;" +
        "font:11px/1.4 monospace'></div></div>" +
        "<div><b style='color:#ffe6a8'>兑换码日志</b>" +
        "<div id='ys_log_redeem' style='height:220px;overflow:auto;" +
        "margin-top:5px;padding:7px;border:1px solid #354231;" +
        "border-radius:6px;background:#0d140f;color:#a9c6d9;" +
        "font:11px/1.4 monospace'></div></div>" +
      "</div>";
    document.body.appendChild(parallelLogPanel);
    parallelLogEls.chest = parallelLogPanel.querySelector("#ys_log_chest");
    parallelLogEls.warlord = parallelLogPanel.querySelector("#ys_log_warlord");
    parallelLogEls.rune = parallelLogPanel.querySelector("#ys_log_rune");
    parallelLogEls.redeem = parallelLogPanel.querySelector("#ys_log_redeem");
    parallelStatsEls.chest = parallelLogPanel.querySelector("#ys_stats_chest");
    parallelStatsEls.warlord = parallelLogPanel.querySelector("#ys_stats_warlord");
    parallelStatsEls.rune = parallelLogPanel.querySelector("#ys_stats_rune");
    parallelStatsEls.redeem = parallelLogPanel.querySelector("#ys_stats_redeem");
    parallelLogPanel.querySelector("#ys_parallel_logs_close").onclick =
      function () {
        parallelLogPanel.style.display = "none";
      };
    attachPanelMinimize(parallelLogPanel, parallelLogPanel.querySelector("#ys_parallel_logs_min"), {
      minWidth: "260px",
      headerMarginBottom: "8px"
    });
    Object.keys(parallelLogs).forEach(function (kind) {
      renderParallelLog(kind);
    });
    updateParallelStats();
  }

  function renderParallelLog(kind) {
    parallelLogRenderTimers[kind] = null;
    var el = parallelLogEls[kind];
    if (!el) return;
    var lines = (parallelLogs[kind] || []).slice(-60);
    if(!fleetLite&&drawable(parallelLogPanel))syncLines(el,lines,false);
  }

  function addParallelLog(kind, text, level) {
    if(!fleetLite||level!=="error")recordFleetEvent(text,level);
    if(fleetLite){if(level==="error")addLog(text,level);return;}
    if (!parallelLogs[kind]) kind = "chest";
    if(!parallelLogPanel)ensureParallelLogPanel();
    var line = "[" + formatClock() + "] " + String(text || "");
    parallelLogs[kind].push({ text: line, level: level || "info" });
    if (parallelLogs[kind].length > 80) parallelLogs[kind].shift();
    if (level === "error") {
      window.console.log(
        "[YDStarter][" + parallelLogTitle(kind) + "] " + text
      );
    }
    if (drawable(parallelLogPanel)&&!parallelLogRenderTimers[kind]) {
      parallelLogRenderTimers[kind] = setTimeout(function () {
        renderParallelLog(kind);
      }, 250);
    }
  }

  function updateParallelStatsNow() {
    parallelStatsTimer = null;
    if(fleetLite||!drawable(parallelLogPanel))return;
    if (parallelStatsEls.chest) {
      parallelStatsEls.chest.textContent =
        "开箱：操作 " + parallelStats.chest.operations +
        " 次，处理装备 " + parallelStats.chest.items +
        " 件，精炼 " + parallelStats.chest.refines + " 次" +
        (parallelStats.chest.rateLimits > 0
          ? "，限频 " + parallelStats.chest.rateLimits + " 次"
          : "");
    }
    if (parallelStatsEls.warlord) {
      parallelStatsEls.warlord.textContent =
        "群雄：激活 " + parallelStats.warlord.activates +
        " 张，升级 " + parallelStats.warlord.upgrades + " 次";
    }
    if (parallelStatsEls.rune) {
      parallelStatsEls.rune.textContent =
        "符文：抽取 " + parallelStats.rune.operations +
        " 次，共 " + parallelStats.rune.draws + " 抽";
    }
    if (parallelStatsEls.redeem) {
      parallelStatsEls.redeem.textContent =
        "兑换码：处理 " + parallelStats.redeem.operations +
        " 个，成功 " + parallelStats.redeem.success +
        "，失败 " + parallelStats.redeem.failed;
    }
  }

  function updateParallelStats() {
    if(fleetLite)return;
    if (!drawable(parallelLogPanel) || parallelStatsTimer) return;
    parallelStatsTimer = setTimeout(updateParallelStatsNow, 300);
  }

  function addParallelStat(kind, field, count) {
    if (!parallelStats[kind] || !(field in parallelStats[kind])) return;
    parallelStats[kind][field] += Number(count) || 0;
    updateParallelStats();
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function maskAccount(value) {
    var text = String(value || "");
    return text.length <= 5
      ? "***"
      : text.slice(0, 3) + "****" + text.slice(-2);
  }

  function resolveGameBinding(name) {
    try {
      if (window[name]) return window[name];
    } catch (e) {}
    try {
      return (0, window.eval)(name);
    } catch (e) {
      return null;
    }
  }

  function findGameDisplay(name, node) {
    var egret = window.egret;
    var target = node;
    if (!target && egret && egret.MainContext && egret.MainContext.instance) {
      target = egret.MainContext.instance.stage;
    }
    if (!target) return null;
    if (String(target.name || "") === String(name)) return target;
    var children = target.$children || target.children || [];
    for (var i = 0; i < children.length; i++) {
      var found = findGameDisplay(name, children[i]);
      if (found) return found;
    }
    return null;
  }

  function walkGameDisplays(callback, node) {
    var egret = window.egret;
    var target = node;
    if (!target && egret && egret.MainContext && egret.MainContext.instance) {
      target = egret.MainContext.instance.stage;
    }
    if (!target) return null;
    try {
      var matched = callback(target);
      if (matched) return matched;
    } catch (e) {}
    var children = target.$children || target.children || [];
    for (var i = 0; i < children.length; i++) {
      var found = walkGameDisplays(callback, children[i]);
      if (found) return found;
    }
    return null;
  }

  function registrationFieldKeys(display) {
    var result = [];
    if (!display) return result;
    try {
      Object.keys(display).forEach(function (key) {
        if (!/(account|password|pwd|invite|agent|recommend)/i.test(key)) return;
        var value;
        try { value = display[key]; } catch (e) { return; }
        if (!value || typeof value !== "object") return;
        if (
          "text" in value ||
          (value.input && "text" in value.input)
        ) {
          result.push(key);
        }
      });
    } catch (e) {}
    return result;
  }

  function isTextInputDisplay(display) {
    if (!display || typeof display !== "object") return false;
    try {
      return "text" in display ||
        !!(display.input && "text" in display.input);
    } catch (e) {
      return false;
    }
  }

  function findRegistrationDisplay() {
    return walkGameDisplays(function (display) {
      var name = String(display.name || "");
      var keys = registrationFieldKeys(display);
      var hasAccount = keys.some(function (key) {
        return /(account|user|loginname)/i.test(key) &&
          !/(password|pwd|invite)/i.test(key);
      });
      var passwords = keys.filter(function (key) {
        return /(password|pwd)/i.test(key);
      });
      var hasInvite = keys.some(function (key) {
        return /(invite|agent|recommend)/i.test(key);
      });
      if (/regist|register|注册/i.test(name) && keys.length >= 2) return display;
      if (hasAccount && passwords.length >= 1 && hasInvite) return display;
      if (hasAccount && passwords.length >= 2) return display;
      return null;
    });
  }

  function setInputDisplay(display, value) {
    if (!display || value == null) return false;
    try {
      if ("text" in display) {
        display.text = String(value);
        return true;
      }
      if (display.input && "text" in display.input) {
        display.input.text = String(value);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function fillRegistrationDisplay(display, account, password, inviteCode) {
    var directKeys = Object.keys(display);
    var inputKeys = directKeys.filter(function (key) {
      try { return isTextInputDisplay(display[key]); }
      catch (e) { return false; }
    });
    function matching(regex, rejectRegex) {
      return inputKeys.filter(function (key) {
        if (!regex.test(key)) return false;
        return !rejectRegex || !rejectRegex.test(key);
      });
    }
    var inviteKeys = matching(/(invite|agent|recommend|invitation)/i);
    var passwordKeys = matching(/(password|pwd)/i);
    var confirmKeys = passwordKeys.filter(function (key) {
      return /(confirm|repeat|again|password2|pwd2)/i.test(key);
    });
    var normalPasswordKeys = passwordKeys.filter(function (key) {
      return confirmKeys.indexOf(key) === -1;
    });
    var accountKeys = matching(
      /(account|user|loginname)/i,
      /(password|pwd|invite|agent|recommend)/i
    );
    var filled = [];
    function fillKeys(keys, value) {
      keys.forEach(function (key) {
        if (setInputDisplay(display[key], value)) filled.push(key);
      });
    }
    fillKeys(accountKeys, account);
    fillKeys(normalPasswordKeys, password);
    fillKeys(confirmKeys, password);
    fillKeys(inviteKeys, inviteCode || "");
    var buttonKey = directKeys.find(function (key) {
      return /(btn|button)/i.test(key) &&
        /(confirm|regist|register|submit|sure)/i.test(key) &&
        display[key] && typeof display[key] === "object";
    }) || directKeys.find(function (key) {
      return /(confirm|regist|register|submit|sure)/i.test(key) &&
        display[key] && typeof display[key] === "object";
    });
    return {
      filled: filled,
      button: buttonKey
    };
  }

  function waitFor(test, timeoutMs, onPoll) {
    var end = Date.now() + timeoutMs;
    return new Promise(function (resolve) {
      function check() {
        var value = null;
        try { value = test(); } catch (e) {}
        if (value || Date.now() >= end) {
          resolve(value || null);
          return;
        }
        if (onPoll) {
          try { onPoll(); } catch (e) {}
        }
        setTimeout(check, 350);
      }
      check();
    });
  }

  var zoneDeniedText="当前区服未授权，请检查账号选区。";
  var legacyZones=[],legacyExpiry=0,legacyVersion=0,legacyTimer=0,zoneReady=null,zoneDisposed=false;
  async function refreshStarterZones(){
    if(window.__YD_STARTER_GENERATION__!==starterGeneration||window.__YD_FLEET_ZONE_POLICY__)return;
    var abort=new AbortController(),timer=setTimeout(function(){abort.abort()},8000);
    try{
      var res=await fetch("https://raw.githubusercontent.com/15279676722/mytool-dist/master/feature_control.js?t="+Date.now(),{cache:"no-store",signal:abort.signal});
      if(!res.ok)throw Error("network");
      var text=await res.text(),v=Number((text.match(/^\s*controlVersion:\s*(\d+),/m)||[])[1]);
      var enabled=(text.match(/^\s*enabled:\s*(true|false),/m)||[])[1];
      var list=(text.match(/^\s*allowedServerIds:\s*(\[[\d,\s]*\]),/m)||[])[1];
      if(!v||v<legacyVersion||!enabled||!list)throw Error("policy");
      var ids=JSON.parse(list.replace(/,\s*\]/,"]"));
      if(!ids.every(function(id){return Number.isSafeInteger(id)&&id>0}))throw Error("ids");
      legacyZones=enabled==="true"?ids:[];legacyVersion=v;legacyExpiry=Date.now()+300000;
    }catch(e){}finally{clearTimeout(timer)}
    if(!zoneDisposed&&window.__YD_STARTER_GENERATION__===starterGeneration)legacyTimer=setTimeout(refreshStarterZones,legacyExpiry>Date.now()?60000:15000);
  }
  function authorizedZones(){
    var p=window.__YD_FLEET_ZONE_POLICY__;
    if(p)return p.zone&&p.expires>Date.now()?[p.zone]:[];
    return legacyExpiry>Date.now()?legacyZones:[];
  }
  function checkFleetZone(requested){
    var ids=authorizedZones(),active=window.GameGlobalYDXZ?.actorModel?.actorID;
    var actual=active?Number(window.UserInfo?.ServerID)/1000:0;
    var explicit=String(requested==null?"":requested).trim();
    var raw=explicit.match(/^(\d+)(?:\s*[区服].*)?$/);
    var zone=explicit?(raw?Number(raw[1]):0):(active?actual:ids[0]);
    if(raw&&zone>=1000&&!/[区服]/.test(explicit))zone/=1000;
    if(!zone||!ids.includes(zone)||(active&&actual!==zone))throw Error(zoneDeniedText);
    return zone;
  }

  function ensureRunning(token) {
    checkFleetZone();
    if(typeof token==="string"&&token.indexOf("island-login:")===0){if(islandLoginState.running&&token==="island-login:"+islandLoginState.token&&window.__YD_STARTER_GENERATION__===starterGeneration)return;var cancelled=new Error("海岛上线已取消");cancelled.code="STARTER_STOPPED";throw cancelled;}
    if (!running && parallelChest.independent &&
      token === parallelChest.runToken && parallelChestEnabled()) {
      return;
    }
    if (!running || token !== runToken) {
      var error = new Error("起号任务已停止");
      error.code = "STARTER_STOPPED";
      throw error;
    }
  }

  function ensureRedeemRunning(token, independent) {
    if (independent) {
      if (!redeemIndependentRunning || token !== redeemRunToken) {
        var redeemError = new Error("兑换码领取已停止");
        redeemError.code = "STARTER_STOPPED";
        throw redeemError;
      }
      return;
    }
    ensureRunning(token);
  }

  function responseMessage(reply, fallback) {
    return String(
      reply && (reply.strMsgTxt || reply.message || reply.msg || reply.desc || reply.error) ||
      fallback
    );
  }

  function isAccountExistsMessage(text) {
    return /已存在|已经存在|重复|exist|registered/i.test(String(text || ""));
  }

  function dispatchGameTap(display) {
    if (!display || !window.egret) return false;
    try {
      display.dispatchEvent(new window.egret.TouchEvent(
        window.egret.TouchEvent.TOUCH_TAP
      ));
      return true;
    } catch (e) {
      return false;
    }
  }

  function applyInviteBinding(inviteCode) {
    if (!inviteCode || !window.UserInfo) return;
    var numeric = Number(inviteCode);
    try {
      window.UserInfo.InviteUserID =
        Number.isFinite(numeric) ? numeric : inviteCode;
    } catch (e) {}
  }

  function registerDialog() {
    var loginView = findGameDisplay("LoginToken");
    return loginView && loginView._accountRegisterDialog || null;
  }

  function fillWebRegisterDialog(dialog, account, password, inviteCode) {
    if (!dialog || !dialog.fields) return false;
    var fields = dialog.fields;
    var values = {
      account: account,
      password: password,
      confirmPassword: password,
      inviteCode: String(inviteCode || "").trim().toUpperCase()
    };
    var filled = 0;
    Object.keys(values).forEach(function (key) {
      if (!fields[key]) return;
      try {
        fields[key].text = String(values[key]);
        filled++;
      } catch (e) {}
    });
    return filled >= 4;
  }

  async function submitWebRegisterDialog(
    dialog, account, password, inviteCode
  ) {
    if (!fillWebRegisterDialog(dialog, account, password, inviteCode)) {
      throw new Error("注册页已打开，但注册输入框不完整");
    }
    if (typeof dialog.submit !== "function") {
      throw new Error("注册页缺少提交方法");
    }
    applyInviteBinding(inviteCode);
    setStatus("注册页已自动填写，正在提交注册...", "success");
    addLog("注册页已自动填写四项资料，正在提交注册", "success");
    await Promise.resolve(dialog.submit());
    await sleep(600);
    var remaining = registerDialog();
    if (remaining) {
      var detail = "";
      try {
        detail = remaining.status && remaining.status.text || "";
      } catch (e) {}
      throw new Error(detail || "注册未完成，请检查账号、密码和邀请码");
    }
  }

  function gameLoginController() {
    var AitClass = resolveGameBinding("Ait");
    if (AitClass && AitClass.Instance) return AitClass.Instance;
    var MainClass = resolveGameBinding("Main");
    if (MainClass && MainClass.Instance) return MainClass.Instance;
    return null;
  }

  function authClient() {
    var ZitClass = resolveGameBinding("Zit");
    if (ZitClass && typeof ZitClass.getInst === "function") {
      var zit = ZitClass.getInst();
      if (zit && typeof zit.RegisterAccount === "function") return zit;
    }
    var HttpClass = resolveGameBinding("HttpLogic");
    if (HttpClass && typeof HttpClass.getInst === "function") {
      var http = HttpClass.getInst();
      if (http && typeof http.RegisterAccount === "function") return http;
    }
    return null;
  }

  async function callWithRegistrationConfirm(owner, action) {
    if (!owner || typeof owner.showMsgBox !== "function") {
      return action();
    }
    var original = owner.showMsgBox;
    owner.showMsgBox = function () {
      return Promise.resolve(true);
    };
    try {
      return await action();
    } finally {
      owner.showMsgBox = original;
    }
  }

  async function registerViaGameUi(
    account, password, inviteCode, allowExisting, token
  ) {
    var registerUI = findRegistrationDisplay();
    var webDialog = registerDialog();
    if (webDialog || registerUI) {
      // The browser game opens a standalone registration overlay on LoginToken.
      if (webDialog) {
        await submitWebRegisterDialog(
          webDialog, account, password, inviteCode
        );
        return;
      }
    }
    if (!registerUI) {
      var loginToken = findGameDisplay("LoginToken");
      if (!loginToken || typeof loginToken.onRegClick !== "function") {
        if (allowExisting) {
          var loginForm = findGameDisplay("LoginToken");
          if (loginForm) {
            loginForm.textAccount.text = account;
            loginForm.textPassword.text = password;
            applyInviteBinding(inviteCode);
            setStatus("账号接口不可用，正在通过登录页直接登录...", "warn");
            if (typeof loginForm.onLoginClick === "function") {
              await Promise.resolve(loginForm.onLoginClick());
              return;
            }
          }
        }
        throw new Error(
          "未找到游戏登录/注册页面，请停留在账号登录页后重试"
        );
      }
      setStatus(
        "正在打开游戏注册页；如出现‘确认新建账号’，请手动点确认",
        "warn"
      );
      await callWithRegistrationConfirm(
        gameLoginController(),
        function () {
          return loginToken.onRegClick();
        }
      );
      registerUI = await waitFor(function () {
        var dialog = registerDialog();
        if (dialog && dialog.fields) {
          if (!fillWebRegisterDialog(
            dialog, account, password, inviteCode
          )) return null;
          Promise.resolve(submitWebRegisterDialog(
            dialog, account, password, inviteCode
          )).catch(function (error) {
            setStatus("注册提交失败：" + errorText(error), "error");
          });
          return dialog;
        }
        return findRegistrationDisplay();
      }, 30000, function () {
        ensureRunning(token);
      });
      if (registerUI && registerUI.fields) return;
    }
    ensureRunning(token);
    if (!registerUI) {
      throw new Error("游戏注册页未打开，可能仍在等待确认新账号");
    }
    var filled = fillRegistrationDisplay(
      registerUI, account, password, inviteCode
    );
    applyInviteBinding(inviteCode);
    setStatus("游戏注册页已填写，正在提交注册...", "success");
    if (typeof registerUI.onRegistClick === "function") {
      await Promise.resolve(registerUI.onRegistClick());
    } else {
      dispatchGameTap(filled.button && registerUI[filled.button]);
    }
    await sleep(1200);
    ensureRunning(token);
    if (allowExisting && findRegistrationDisplay()) {
      try { registerUI.CloseSelf(); } catch (e) {}
      var accountLogin = await waitFor(function () {
        return findGameDisplay("LoginToken");
      }, 5000, function () {
        ensureRunning(token);
      });
      if (accountLogin) {
        accountLogin.textAccount.text = account;
        accountLogin.textPassword.text = password;
        applyInviteBinding(inviteCode);
        setStatus("注册页未完成，正在尝试直接登录已有账号...", "warn");
        if (typeof accountLogin.onLoginClick === "function") {
          await Promise.resolve(accountLogin.onLoginClick());
        }
      }
    }
  }

  async function registerAndLogin(account, password, inviteCode, allowExisting, token) {
    setStatus("正在等待游戏登录引擎就绪...");
    var auth = await waitFor(function () {
      try {
        if (resolveGameBinding("Zit") || resolveGameBinding("HttpLogic")) {
          return authClient();
        }
      } catch (e) {}
      return null;
    }, 20000);
    if (!auth) {
      setStatus("内部注册接口不可用，切换游戏注册页...", "warn");
      await registerViaGameUi(
        account,
        password,
        inviteCode,
        allowExisting,
        token
      );
      return;
    }
    ensureRunning(token);
    setStatus("正在注册账号 " + maskAccount(account) + "...");
    var registered = await auth.RegisterAccount(
      account, password, inviteCode || "", ""
    );
    ensureRunning(token);
    if (!registered) throw new Error("注册请求没有返回结果");
    var isNewlyRegistered = false;
    if (Number(registered.iResult) !== 0) {
      var registerMessage = responseMessage(registered, "注册失败");
      if (!allowExisting || !isAccountExistsMessage(registerMessage)) {
        throw new Error(registerMessage);
      }
      setStatus("账号已存在，切换为直接登录...", "warn");
    } else {
      isNewlyRegistered = true;
      setStatus("注册成功，正在登录...", "success");
    }
    lastAuthWasNewRegister = isNewlyRegistered;
    var login = await auth.AccountUserLogin(account, password);
    ensureRunning(token);
    if (!login) throw new Error("登录请求没有返回结果");
    if (Number(login.iResult) !== 0) {
      throw new Error(responseMessage(login, "登录失败"));
    }
    var loginController = gameLoginController();
    if (!loginController) throw new Error("未找到登录流程控制器");
    try {
      loginController.insertOrUpdateAccountInfo(account, password);
    } catch (e) {}
    setStatus("登录成功，正在进入游戏...", "success");
    await Promise.resolve(loginController.onLoginOK());
  }

  var DEFAULT_MAX_SERVER_ZONE = 17;
  var DEFAULT_SERVER_ZONE = 9;

  function parseServerZone(server) {
    if(typeof server==='string'||typeof server==='number'){var n=Number((String(server).trim().match(/^([0-9]+)/)||[])[1])||0;return n>=1000?n/1000:n;}
    if (!server) return 0;
    var sid = Number(server.serverId != null ? server.serverId : server.id);
    if (Number.isFinite(sid) && sid > 0) {
      return sid >= 1000 ? Math.floor(sid / 1000) : sid;
    }
    var name = String(server.serverName || server.name || "");
    var m = name.match(/(?:^|[^0-9])0*([1-9][0-9]*)\s*区/);
    return m ? Number(m[1]) : 0;
  }

  function matchServerZone(server, zone) {
    if (!server || !zone) return false;
    var z = Number(zone);
    if (!Number.isFinite(z) || z <= 0) return false;
    var sid = Number(server.serverId != null ? server.serverId : server.id);
    if (Number.isFinite(sid) && sid > 0) {
      if (sid === z || sid === z * 1000 || Math.floor(sid / 1000) === z) return true;
    }
    var name = String(server.serverName || server.name || "");
    if (name && new RegExp("(^|[^0-9])0*" + z + "\\s*区").test(name)) return true;
    return false;
  }

  function populateServerSelect(servers, preferredZone) {
    if (!panel) return;
    var select = panel.querySelector("#ys_server");
    if (!select) return;
    var keepZone = Number(preferredZone || select.value) || DEFAULT_SERVER_ZONE;
    var rows = [];
    var seen = {};
    if (Array.isArray(servers) && servers.length) {
      for (var i = 0; i < servers.length; i++) {
        var s = servers[i];
        var z = parseServerZone(s);
        if (z <= 0 || seen[z]) continue;
        seen[z] = true;
        var label = String(s.serverName || s.name || (z + "区"));
        if (label.indexOf(z + "区") < 0) label = z + "区 - " + label;
        rows.push({ zone: z, label: label });
      }
      rows.sort(function (a, b) { return a.zone - b.zone; });
    }
    if (!rows.length) {
      for (var k = 1; k <= DEFAULT_MAX_SERVER_ZONE; k++) {
        rows.push({ zone: k, label: k + "区" });
      }
    }
    var html = "<option value='0'>跟随游戏默认区服</option>";
    {
      var allowed=authorizedZones();
      if(!allowed.includes(keepZone))keepZone=allowed[0]||0;
      rows=rows.filter(function(row){return allowed.includes(row.zone)});
      if(!rows.length&&keepZone)rows.push({zone:keepZone,label:keepZone+"区"});
      html="";
    }
    var hasKeep = false;
    for (var j = 0; j < rows.length; j++) {
      if (rows[j].zone === keepZone) hasKeep = true;
      html += "<option value='" + rows[j].zone + "'>" + rows[j].label + "</option>";
    }
    select.innerHTML = html;
    select.value = String(hasKeep ? keepZone : (rows[rows.length - 1] ? rows[rows.length - 1].zone : 0));
    var countEl = panel.querySelector("#ys_server_count");
    if (countEl) {
      countEl.textContent = "共 " + rows.length + " 区";
    }
  }

  async function fetchGameServerList() {
    var HttpLogic = null;
    try {
      HttpLogic = window.egret && typeof window.egret.getDefinitionByName === "function"
        ? window.egret.getDefinitionByName("HttpLogic")
        : null;
    } catch (e) {}
    var inst = HttpLogic && typeof HttpLogic.getInst === "function" ? HttpLogic.getInst() : null;
    if (!inst || typeof inst.GetServerPages !== "function" ||
      typeof inst.GetServerDetailInfo !== "function") {
      return [];
    }
    try {
      var pageResp = await Promise.resolve(inst.GetServerPages());
      if (!pageResp || Number(pageResp.ret) !== 0 || !Array.isArray(pageResp.pages)) {
        return [];
      }
      var all = [];
      for (var i = 0; i < pageResp.pages.length; i++) {
        var page = pageResp.pages[i];
        if (!page) continue;
        try {
          var detail = await Promise.resolve(inst.GetServerDetailInfo(page.pageId));
          if (detail && Number(detail.ret) === 0 && Array.isArray(detail.servers)) {
            for (var j = 0; j < detail.servers.length; j++) {
              all.push(detail.servers[j]);
            }
          }
        } catch (e) {}
      }
      return all;
    } catch (e) {
      return [];
    }
  }

  function refreshServerSelectOptions(silent) {
    return fetchGameServerList().then(function (list) {
      if (list && list.length) {
        populateServerSelect(list);
        if (!silent) {
          var countEl = panel && panel.querySelector("#ys_server_count");
          addLog("已拉取最新区服列表（" + (countEl ? countEl.textContent : (list.length + "个")) + "）", "success");
        }
      } else if (!silent) {
        addLog("暂未拉取到在线区服列表，当前使用默认 1~" + DEFAULT_MAX_SERVER_ZONE + " 区", "warn");
      }
      return list;
    });
  }

  async function selectServerInUI(serverUI, zone, token) {
    if (!serverUI || !zone) return null;
    try {
      if (serverUI.reqPromise) await serverUI.reqPromise;
    } catch (e) {}
    ensureRunning(token);
    var pages = Array.isArray(serverUI.serverPages) ? serverUI.serverPages : [];
    for (var i = 0; i < pages.length; i++) {
      ensureRunning(token);
      var page = pages[i];
      if (!page) continue;
      var list = null;
      try {
        var req = (serverUI.serverList && serverUI.serverList[page.pageId]) ||
          (typeof serverUI.requestPageDetailInfo === "function"
            ? serverUI.requestPageDetailInfo(page.pageId)
            : null);
        list = await Promise.resolve(req);
      } catch (e) { list = null; }
      if (!Array.isArray(list)) continue;
      for (var j = 0; j < list.length; j++) {
        if (matchServerZone(list[j], zone)) return list[j];
      }
    }
    return null;
  }

  async function waitMainScene(token, targetServerZone) {
    var zone = checkFleetZone(targetServerZone||null);
    var lastLoginClick = 0;
    var serverSelecting = false;
    var serverSelected = false;
    var serverNotFound = false;
    var openedServerUIAt = 0;
    var game = await waitFor(function () {
      var g = window.GameGlobalYDXZ;
      if (g && g.actorModel && g.actorModel.actorID) {if(window.__YD_TAB_ACCOUNT__&&String(window.UserInfo?.openId||"")!==String(window.__YD_TAB_ACCOUNT__))throw Error("标签页账号不符，暂停执行，请切回独立窗口");return g;}
      if (findGameDisplay("RealNameView")) {
        throw new Error("请先在游戏中手动完成实名认证");
      }
      if (findGameDisplay("AgeTipsUI")) {
        throw new Error("请先在游戏中手动完成年龄确认");
      }
      var loginUI = findGameDisplay("LoginUI");
      if (loginUI) {
        try {
          if (loginUI.userCheckBox && !loginUI.userCheckBox.selected) {
            loginUI.userCheckBox.selected = true;
            if (typeof loginUI._OnClickBox === "function") {
              loginUI._OnClickBox();
            }
          }
        } catch (e) {}

        // 需要指定区服且尚未选区
        if(serverNotFound)throw Error('当前区服未授权，请检查账号选区。');
        if (zone > 0 && !serverSelected && !serverNotFound) {
          var curLabel = "";
          try { curLabel = String((loginUI.m_Label && loginUI.m_Label.text) || ""); } catch (e) {}
          if (curLabel && matchServerZone({ serverName: curLabel }, zone)) {
            serverSelected = true;
            addLog("当前默认区服已匹配 " + zone + " 区（" + curLabel + "），直接进入游戏", "success");
          } else {
            var serverUI = findGameDisplay("ServerUI");
            if (!serverUI) {
              if (typeof loginUI._OnClickServer === "function" && Date.now() - openedServerUIAt > 2000) {
                openedServerUIAt = Date.now();
                addLog("正在打开选区列表，准备选择 " + zone + " 区...");
                try { loginUI._OnClickServer(); } catch (e) {}
              }
              return null;
            }
            if (!serverSelecting) {
              serverSelecting = true;
              selectServerInUI(serverUI, zone, token).then(function (matched) {
                serverSelecting = false;
                ensureRunning(token);
                if (matched) {
                  serverSelected = true;
                  addLog("已选择区服：" + (matched.serverName || (zone + "区")) + "，正在进入游戏", "success");
                  lastLoginClick = Date.now();
                  try {
                    if (typeof serverUI._RightClick === "function") {
                      serverUI._RightClick({ item: matched });
                    }
                  } catch (e) {}
                } else {
                  serverNotFound = true;
                }
              }).catch(function () {
                serverSelecting = false;
              });
            }
            return null;
          }
        }

        if (typeof loginUI._OnClickLogin === "function" &&
          Date.now() - lastLoginClick > 1800) {
          lastLoginClick = Date.now();
          try { loginUI._OnClickLogin(); } catch (e) {}
        }
      }
      return null;
    }, 120000, function () {
      ensureRunning(token);
    });
    ensureRunning(token);
    if (!game) {
      throw new Error(
        "登录已完成，但主城未自动进入；请手动完成用户协议或区服选择"
      );
    }
    return game;
  }

  async function redeemCodes(token, independent) {
    var g = window.GameGlobalYDXZ;
    if (!g || !g.FuliModel || typeof g.FuliModel.Rpc !== "function") {
      setStatus("兑换码接口尚未加载，已跳过", "warn");
      return { success: 0, failed: 0, skipped: true };
    }
    var success = 0;
    var failed = 0;
    redeemStopped = false;
    for (var i = 0; i < REDEEM_CODES.length && !redeemStopped; i++) {
      ensureRedeemRunning(token, independent);
      var row = REDEEM_CODES[i];
      var progressText = "领取兑换码 " + (i + 1) + "/" +
        REDEEM_CODES.length + "：" + row.code;
      if (independent) {
        updateRedeemPopup(progressText);
      } else {
        setStatus(progressText);
        addParallelLog("redeem", progressText);
      }
      addParallelStat("redeem", "operations", 1);
      try {
        var reply = null;
        for (var redeemAttempt = 1; redeemAttempt <= 5; redeemAttempt++) {
          reply = await Promise.race([
            new Promise(function (resolve, reject) {
              g.FuliModel.Rpc(
                10080,
                { redeemcode: row.code },
                resolve,
                reject
              );
            }),
            new Promise(function (_, reject) {
              setTimeout(function () {
                reject(new Error("兑换码请求超时"));
              }, 12000);
            })
          ]);
          var redeemMessage = String(
            reply && (reply.error || reply.message || reply.strMsgTxt) || ""
          );
          if (!/action_rate_limited/i.test(redeemMessage)) break;
          await sleep(Math.min(3000, 250 * redeemAttempt));
        }
        if (reply && Number(reply.result) === 0) {
          success++;
          addParallelLog("redeem",
            "兑换码 " + row.code + " 领取成功", "success");
          addParallelStat("redeem", "success", 1);
        } else {
          failed++;
          addParallelLog("redeem",
            "兑换码 " + row.code + " 领取失败/已领取：" +
            responseMessage(reply, "未知原因"), "warn");
          addParallelStat("redeem", "failed", 1);
        }
      } catch (e) {
        failed++;
        addParallelLog("redeem",
          "兑换码 " + row.code + " 请求异常：" +
          errorText(e), "error");
        addParallelStat("redeem", "failed", 1);
      }
      await sleep(100);
    }
    return { success: success, failed: failed, skipped: false };
  }

  function ensureRedeemPopup() {
    if(fleetLite)return;
    ensureParallelLogPanel();
    redeemPopup = parallelLogPanel;
    redeemPopupStatus = null;
    redeemPopupLog = parallelLogEls.redeem;
  }

  function updateRedeemPopup(text, level) {
    addParallelLog("redeem", text, level);
  }

  function appendRedeemPopupLog(text, level) {
    addParallelLog("redeem", text, level);
  }

  function updateRedeemButton(text) {
    updateRedeemActionButton();
  }

  async function runRedeemIndependent() {
    if (redeemIndependentRunning) {
      ensureRedeemPopup();
      updateRedeemPopup("兑换码正在领取中，请稍候", "warn");
      return;
    }
    ensureRedeemPopup();
    redeemRunToken += 1;
    var token = redeemRunToken;
    redeemIndependentRunning = true;
    redeemStopped = false;
    var current = window.GameGlobalYDXZ;
    if (!current || !current.FuliModel ||
      typeof current.FuliModel.Rpc !== "function") {
      updateRedeemPopup("兑换码接口尚未加载", "error");
      redeemIndependentRunning = false;
      updateRedeemActionButton();
      return;
    }
    updateRedeemButton("兑换码领取中...");
    addParallelLog("redeem",
      "开始领取兑换码，共 " + REDEEM_CODES.length + " 个");
    try {
      var result = await redeemCodes(token, true);
      if (!redeemIndependentRunning || token !== redeemRunToken) return;
      var summary = "兑换码领取完成：成功 " + result.success +
        "，失败/已领取 " + result.failed;
      updateRedeemPopup(summary, result.success > 0 ? "success" : "warn");
    } catch (error) {
      if (error && error.code === "STARTER_STOPPED") return;
      updateRedeemPopup("兑换码领取异常：" + errorText(error), "error");
    } finally {
      if (token === redeemRunToken) redeemIndependentRunning = false;
      updateRedeemActionButton();
    }
  }

  function closeStartupPopups() {
    var g = window.GameGlobalYDXZ;
    if (!g) return;
    var itemInfo = findGameDisplay("OpenBoxItemInfoPanel");
    if (itemInfo) {
      if (itemInfo.colorCanvas && dispatchGameTap(itemInfo.colorCanvas)) {
        // The information panel closes through its full-screen color canvas.
      } else {
        try { itemInfo.CloseSelf(); } catch (e) {}
      }
    }
    var useTips = findGameDisplay("OpenBoxItemUseTipsWin");
    if (useTips) {
      try { useTips.CloseSelf(); } catch (e) {}
    }
    [
      "OpenBoxCommonGetRewardWin",
      "OpenBoxGetEquipLayer",
      "OpenBoxRewardLayer",
      "CommonRewardLayer",
      "PleasanceGuessPanel",
      "PleasanceGuessResultPanel",
      "ArtifactMakeRewardTip",
      "OpenBoxItemUseTipsWin",
      "OpenBoxItemInfoPanel",
      "OpenBoxItemInfo2Panel",
      "OpenBoxItemInfo3Panel",
      "OpenBoxItemInfo4Panel",
      "OpenBoxItemInfo5Panel",
      "OpenBoxItemDetailPopup",
      "LevelUpTipsPanel",
      "UnlockNewSystemTipsPanel",
      "UnlockSystemTipsPanel"
    ].forEach(function (name) {
      try { g.ViewManager.closeEasy(name); } catch (e) {}
    });
  }

  var BATTLE_LAYER_NAMES = [
    "CkServerFightingLayer",
    "CkServerPvPFightingEndWin",
    "CkServerFightingEndWin",
    "CkLairBossFightingEndWin"
  ];
  var SKIP_BATTLE_AFTER_MS = 15000;
  var battleLayerState = { fightingSince: 0, lastActionAt: 0 };

  function gameViewManager() {
    var g = window.GameGlobalYDXZ;
    return (g && g.ViewManager) || null;
  }

  function gameViewShown(name) {
    var vm = gameViewManager();
    if (!vm) return false;
    try {
      if (typeof vm._IsShow === "function") return !!vm._IsShow(name);
    } catch (e) {}
    return false;
  }

  function gameView(name) {
    var vm = gameViewManager();
    if (!vm) return null;
    var views = null;
    try { views = vm._views; } catch (e) {}
    if (!views) return null;
    try { return views[name] || null; } catch (e) { return null; }
  }

  function battleLayerActive() {
    for (var i = 0; i < BATTLE_LAYER_NAMES.length; i++) {
      if (gameViewShown(BATTLE_LAYER_NAMES[i])) return true;
    }
    return false;
  }

  function dispatchGameMessage(type) {
    var g = window.GameGlobalYDXZ;
    var center = g && g.MessageCenter;
    if (center && typeof center.dispatch === "function") {
      try { center.dispatch(type); return true; } catch (e) {}
    }
    return false;
  }

  // 战斗结束后游戏会停在战斗层/结算层等待玩家点击，这里自动关掉继续推进主线。
  function handleBattleLayers() {
    var now = Date.now();
    var endNames = ["CkServerPvPFightingEndWin", "CkServerFightingEndWin", "CkLairBossFightingEndWin"];
    for (var i = 0; i < endNames.length; i++) {
      var name = endNames[i];
      if (!gameViewShown(name)) continue;
      var view = gameView(name);
      var closeBtn = view && (view.closeBtn || view.nextBtn);
      if (closeBtn && dispatchGameTap(closeBtn)) {
        addLog("自动关闭战斗结算界面：" + name, "success");
        battleLayerState.fightingSince = 0;
        return true;
      }
      try {
        var vm = gameViewManager();
        if (vm && typeof vm.closeEasy === "function") vm.closeEasy(name);
      } catch (e) {}
      dispatchGameMessage(33);
      addLog("战斗结算界面未找到关闭按钮，已强制关闭：" + name, "warn");
      battleLayerState.fightingSince = 0;
      return true;
    }
    if (!gameViewShown("CkServerFightingLayer")) {
      battleLayerState.fightingSince = 0;
      return false;
    }
    if (!battleLayerState.fightingSince) battleLayerState.fightingSince = now;
    if (now - battleLayerState.fightingSince < SKIP_BATTLE_AFTER_MS) return true;
    if (now - battleLayerState.lastActionAt < 3000) return true;
    battleLayerState.lastActionAt = now;
    var fightView = gameView("CkServerFightingLayer");
    var skipBtn = fightView && fightView.closeBtn;
    if (skipBtn && skipBtn.visible !== false && dispatchGameTap(skipBtn)) {
      addLog("战斗时间过长，自动跳过战斗动画", "warn");
      return true;
    }
    try {
      if (fightView && typeof fightView.skipBattleToResult === "function") {
        fightView.skipBattleToResult();
        addLog("战斗时间过长，已直接跳到结算界面", "warn");
      }
    } catch (e) {}
    return true;
  }

  function mainTaskText() {
    var g = window.GameGlobalYDXZ;
    try {
      var task = g.OpenBoxModel && g.OpenBoxModel.getMainTask();
      if (!task) return "未读取到当前主线任务";
      var config = g.Config.KnightsMainTaskConfig[task.id] || {};
      var desc = config.desc;
      try {
        if (desc && window.OpenBoxUtil) {
          desc = window.OpenBoxUtil.ConvertLanguageToText(desc);
        }
      } catch (e) {}
      return "当前主线任务 #" + task.id + "：" +
        (desc || "无描述") + "，进度 " +
        Number(task.progress || 0) + "/" +
        Number(config.targetValue1 || 0);
    } catch (e) {
      return "主线任务暂未读取";
    }
  }

  function translatedText(value, fallback) {
    if (value == null || value === "") return fallback || "";
    try {
      if (window.GameGlobalYDXZ && window.GameGlobalYDXZ.Config) {
        var lang = window.GameGlobalYDXZ.Config.KnightsLangConfig;
        if (lang) {
          if (lang[value]) return String(lang[value]);
          return fallback || String(value);
        }
      }
    } catch (e) {}
    try {
      if (window.OpenBoxUtil &&
        typeof window.OpenBoxUtil.ConvertLanguageToText === "function") {
        return String(window.OpenBoxUtil.ConvertLanguageToText(value));
      }
    } catch (e) {}
    try {
      var langApi = resolveGameBinding("CC");
      if (langApi && typeof langApi.ConvertLanguageToText === "function") {
        var text = String(langApi.ConvertLanguageToText(value));
        if (text && text !== "undefined" && text !== String(value)) {
          return text;
        }
      }
    } catch (e) {}
    return String(value);
  }

  function currentMainTask() {
    try {
      var g = window.GameGlobalYDXZ;
      return g && g.OpenBoxModel &&
        typeof g.OpenBoxModel.getMainTask === "function"
        ? g.OpenBoxModel.getMainTask()
        : null;
    } catch (e) {
      return null;
    }
  }

  function alreadyInGame() {
    var g = window.GameGlobalYDXZ;
    var actorId = "";
    try { actorId = String(g.actorModel.actorID || ""); } catch (e) {}
    return !!(
      actorId &&
      g.OpenBoxModel &&
      g.OpenBoxModel.info &&
      g.OpenBoxModel.info.taskinfo
    );
  }

  function mainTaskSummary(task) {
    if (!task) return "等待主线任务数据";
    var config = {};
    try {
      config = window.GameGlobalYDXZ.Config.KnightsMainTaskConfig[task.id] || {};
    } catch (e) {}
    var target = Number(config.targetValue1) || 0;
    var progress = Number(task.progress) || 0;
    return "#" + task.id + " " +
      translatedText(config.desc, "主线任务") +
      (target > 0 ? "（" + Math.min(progress, target) + "/" + target + "）" : "");
  }

  function updateStarterProgress(task) {
    if (!progressEl) return;
    var g = window.GameGlobalYDXZ;
    var level = 0;
    var power = 0;
    try { level = Number(g.OpenBoxModel.getPlayerLv()) || 0; } catch (e) {}
    try { power = Number(g.OpenBoxModel.getServerPower()) || 0; } catch (e) {}
    progressEl.innerHTML =
      "<span>等级 <b style='color:#ffe6a8'>" + (level || "-") + "</b></span>" +
      "<span>战力 <b style='color:#ffe6a8'>" +
        (power ? power.toLocaleString() : "-") + "</b></span>" +
      "<span style='flex:1 1 100%;color:#c9d8cc'>" +
        escapeHtml(mainTaskSummary(task)) + "</span>";
  }

  function guideSnapshot() {
    try {
      var rfObj = resolveGameBinding("rf");
      var guide = rfObj && rfObj.GuideUtil;
      if (!guide) return null;
      return {
        util: guide,
        id: Number(guide.GuideId) || 0,
        step: Number(guide.RunningStep) || 0,
        active: Number(guide.ShowState) > 0
      };
    } catch (e) {
      return null;
    }
  }

  var guideAttempts = {};
  function driveCurrentGuide(token) {
    ensureRunning(token);
    var state = guideSnapshot();
    if (!state || !state.active || state.id <= 0 || state.step <= 0) {
      return false;
    }
    var key = state.id + ":" + state.step;
    var now = Date.now();
    guideAttempts[key] = guideAttempts[key] || { at: 0, count: 0 };
    if (now - guideAttempts[key].at < 850) return true;
    guideAttempts[key].at = now;
    guideAttempts[key].count += 1;
    var stepConfig = null;
    try {
      stepConfig =
        window.GameGlobalYDXZ.Config.GuideStepConfig[state.id][state.step];
    } catch (e) {}
    if (stepConfig && Number(stepConfig.guideType) === 3) {
      try {
        state.util.OnTargetTap(state.id, state.step);
        addLog("推进剧情对话：" + state.id + "-" + state.step);
        return true;
      } catch (e) {}
    }
    var target = null;
    try {
      target = state.util.mGuideHand && state.util.mGuideHand.m_Target;
    } catch (e) {}
    if (target && target.visible !== false && dispatchGameTap(target)) {
      addLog("自动点击引导：" + state.id + "-" + state.step);
      return true;
    }
    if (guideAttempts[key].count >= 3) {
      try {
        state.util.DoGuide(state.step);
      } catch (e) {}
    }
    return false;
  }

  function clickLikelyTaskButton() {
    var now = Date.now();
    if (now - lastClickedAt < 900) return false;
    var preferred = /(challenge|fight|battle|start|continue|confirm|goBtn|goButton)/i;
    var blocked = /(buy|pay|purchase|recharge|advert|adBtn|delete|sell|giveup|reset|skip|lock|award|receive|recieve|mail|bag)/i;
    var best = null;
    var bestScore = -1;
    walkGameDisplays(function (display) {
      var keys = [];
      try { keys = Object.keys(display); } catch (e) { return null; }
      keys.forEach(function (key) {
        if (!preferred.test(key) || blocked.test(key)) return;
        if ((clickStrikes[key] || 0) >= 3) return;
        var button;
        try { button = display[key]; } catch (e) { return; }
        if (!button || typeof button !== "object" ||
          typeof button.dispatchEvent !== "function") return;
        try {
          if (button.visible === false || button.touchEnabled === false) return;
        } catch (e) {}
        var score = /challenge|fight|battle/i.test(key) ? 4 :
          /start|continue/i.test(key) ? 3 :
          /confirm/i.test(key) ? 2 : 1;
        if (score > bestScore) {
          bestScore = score;
          best = { button: button, key: key };
        }
      });
      return null;
    });
    if (!best) return false;
    var signature = bestScore + ":" + best.key;
    if (signature === lastClickedButton && now - lastClickedAt < 1600) {
      return false;
    }
    if (dispatchGameTap(best.button)) {
      lastClickedButton = signature;
      lastClickedAt = now;
      clickStrikes[best.key] = (clickStrikes[best.key] || 0) + 1;
      addLog("自动操作游戏按钮：" + best.key);
      return true;
    }
    return false;
  }

  function buttonLabelText(display) {
    try {
      if (display && typeof display.text === "string") return display.text;
      if (display && display.textField &&
        typeof display.textField.text === "string") {
        return display.textField.text;
      }
      if (display && display.label &&
        typeof display.label.text === "string") {
        return display.label.text;
      }
    } catch (e) {}
    return "";
  }

  function clickTextButton(pattern) {
    var now = Date.now();
    if (now - lastTextTapAt < 1200) return false;
    var hit = walkGameDisplays(function (display) {
      if (!display || typeof display !== "object") return null;
      if (typeof display.dispatchEvent !== "function") return null;
      try {
        if (display.visible === false || display.touchEnabled === false) {
          return null;
        }
      } catch (e) {
        return null;
      }
      var label = buttonLabelText(display).trim();
      if (!label || label.length > 8) return null;
      return pattern.test(label) ? display : null;
    });
    if (!hit) return false;
    if (!dispatchGameTap(hit)) return false;
    lastTextTapAt = now;
    addLog("自动点击界面按钮：" + buttonLabelText(hit).trim());
    return true;
  }

  var claimingTasks = {};
  function claimMainTask(task) {
    if (!task || claimingTasks[task.id]) return;
    var g = window.GameGlobalYDXZ;
    if (!g || !g.OpenBoxModel ||
      typeof g.OpenBoxModel.Rpc !== "function") return;
    claimingTasks[task.id] = true;
    addLog("领取主线任务奖励：" + mainTaskSummary(task), "success");
    try {
      g.OpenBoxModel.Rpc(10070, { id: task.id, type: 1 }, function (reply) {
        if (reply && reply.result !== undefined &&
          Number(reply.result) !== 0) {
          addLog("任务奖励领取失败：" +
            responseMessage(reply, "未知原因"), "error");
        } else {
          addLog("主线任务奖励已领取", "success");
        }
        setTimeout(closeStartupPopups, 500);
      });
    } catch (error) {
      addLog("任务奖励请求异常：" + errorText(error), "error");
    }
    setTimeout(function () { delete claimingTasks[task.id]; }, 5000);
  }

  function mainTaskChainComplete(task, allTasks) {
    if (!task || Number(task.status) !== 20) return false;
    var mainTasks = (allTasks || []).filter(function (item) {
      return Number(item.type) === 1;
    });
    return mainTasks.length > 0 && mainTasks.every(function (item) {
      return Number(item.status) === 20;
    });
  }

  function currentChestOpenStrategy() {
    var g = window.GameGlobalYDXZ;
    var task = null;
    try { task = currentMainTask(); } catch (e) {}
    var config = null;
    if (task && g && g.Config && g.Config.KnightsMainTaskConfig) {
      try { config = g.Config.KnightsMainTaskConfig[task.id] || null; } catch (e) {}
    }
    if (isEquipTask(task, config)) return "equip";
    if (isSellEquipTask(task, config)) return "sell";
    return fastOpenEnabled() ? "fast" : "normal";
  }

  function isEquipTask(task, config) {
    if (!task) return false;
    if (Number(task.id) === 1003) return true;
    if (config && Number(config.type) === 17) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /(穿戴|穿着|佩戴).*装备|装备.*(穿戴|穿着|佩戴)/.test(description);
  }

  function isStageTask(task, config) {
    if (!task) return false;
    if (Number(task.id) === 2508 || Number(config && config.type) === 114 ||
      /元素试炼/.test(translatedText(config && config.desc, ""))) return false;
    if (config && Number(config.type) === 6) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /试炼|章节|关卡/.test(description);
  }

  function isArenaTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 8) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /角斗/.test(description);
  }

  function isManorCollectTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 26) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /领地.*采集|采集.*领地|在自己的领地/.test(description);
  }

  var manorCollectState = {
    nextPullAt: 0,
    nextRefreshAt: 0,
    nextGuideAt: 0,
    pullingKey: "",
    pullingAt: 0
  };

  function manorBoxLevel(box) {
    try {
      var homeConfig =
        window.GameGlobalYDXZ.Config.KnightsHomeResourceConfig[box.id];
      return Number(homeConfig && homeConfig.level) || 0;
    } catch (e) {}
    return 0;
  }

  function manorFreePetNum(model) {
    try {
      return Number(model.manorData.freePetNum) || 0;
    } catch (e) {}
    return 0;
  }

  function pickManorBox(boxInfo) {
    var best = null;
    var bestLevel = -1;
    (boxInfo || []).forEach(function (box) {
      if (!box) return;
      if ((Number(box.id) || 0) <= 0) return;
      if (Number(box.count) > 0) return;
      if (box.robber) return;
      var level = manorBoxLevel(box);
      if (level > bestLevel) {
        bestLevel = level;
        best = box;
      }
    });
    return best;
  }

  function manorUsableCount(boxInfo) {
    var usable = 0;
    (boxInfo || []).forEach(function (box) {
      if (!box) return;
      if ((Number(box.id) || 0) <= 0) return;
      if (Number(box.count) > 0) return;
      if (box.robber) return;
      usable += 1;
    });
    return usable;
  }

  function manorBusyCount(boxInfo) {
    var busy = 0;
    (boxInfo || []).forEach(function (box) {
      if (box && Number(box.count) > 0) busy += 1;
    });
    return busy;
  }

  function startManorCollectTask(task, config, token) {
    var now = Date.now();
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxManorModel;
    if (!model ||
      (typeof model.requestPullSelfBox !== "function" &&
        typeof model.Rpc !== "function")) {
      addLog("未找到领地采集接口 OpenBoxManorModel", "error");
      return false;
    }
    if (!model.manorData) {
      if (now >= manorCollectState.nextRefreshAt) {
        manorCollectState.nextRefreshAt = now + 3000;
        try { model.requestRefresh(); } catch (e) {}
        addLog("正在读取领地数据，准备采集资源");
        setStatus("正在读取领地数据，准备采集资源...");
      }
      if (!manorCollectState.nextGuideAt) {
        manorCollectState.nextGuideAt = now + 10000;
      } else if (now >= manorCollectState.nextGuideAt) {
        manorCollectState.nextGuideAt = now + 12000;
        try { g.OpenBoxModel.guideTask(task.id); } catch (e) {}
        addLog("尝试打开领地界面", "warn");
      }
      return false;
    }
    var boxInfo = [];
    try { boxInfo = model.manorData.boxInfo || []; } catch (e) {}
    if (!manorCollectState.reported) {
      manorCollectState.reported = true;
      addLog("领地数据已就绪：资源点 " + (boxInfo || []).length +
        " 个，可采集 " + manorUsableCount(boxInfo) + " 个", "success");
    }
    var target = pickManorBox(boxInfo);
    if (!target) {
      if (now >= manorCollectState.nextRefreshAt) {
        manorCollectState.nextRefreshAt = now + 3000;
        try { model.requestRefresh(); } catch (e) {}
      }
      if (manorBusyCount(boxInfo) > 0) {
        setStatus("领地采集进行中，等待资源产出...");
      } else {
        setStatus("领地暂无可采集资源点，正在刷新...", "warn");
        if (now >= (manorCollectState.nextEmptyLogAt || 0)) {
          manorCollectState.nextEmptyLogAt = now + 20000;
          addLog("领地内没有可采集的资源点，继续等待刷新", "warn");
        }
      }
      return false;
    }
    if (manorFreePetNum(model) <= 0) {
      setStatus("领地没有空闲宠物，等待本次采集结束...", "warn");
      return false;
    }
    if (manorCollectState.pullingKey &&
      now - manorCollectState.pullingAt < 8000) {
      return true;
    }
    if (now < manorCollectState.nextPullAt) return true;
    manorCollectState.pullingKey = target.index + ":" + target.id;
    manorCollectState.pullingAt = now;
    manorCollectState.nextPullAt = now + 2500;
    addLog("开始领地采集：第 " + target.index + " 号资源点（等级 " +
      manorBoxLevel(target) + "）", "success");
    setStatus("正在执行主线：" + mainTaskSummary(task));
    var onPullDone = function () {
      manorCollectState.pullingKey = "";
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
    };
    try {
      if (typeof model.requestPullSelfBox === "function") {
        model.requestPullSelfBox(
          Number(target.index),
          1,
          onPullDone,
          Number(target.id),
          false,
          false
        );
      } else {
        model.Rpc(10702, {
          index: Number(target.index),
          count: 1,
          boxId: Number(target.id),
          isPatent: false,
          robSelf: true
        }, onPullDone, model);
      }
    } catch (error) {
      manorCollectState.pullingKey = "";
      addLog("领地采集请求异常：" + errorText(error), "error");
    }
    return true;
  }

  function isNeighborRefreshTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 28) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /刷新(邻近|附近|相邻)领地|(邻近|附近|相邻)领地刷新/.test(description);
  }

  function isManorUpgradeTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 29) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /领地.*(升级|提升)|升级领地|提升领地等级/.test(description);
  }

  var neighborRefreshState = {
    nextAt: 0,
    runningAt: 0,
    attempts: 0,
    nextLogAt: 0
  };

  function startNeighborRefreshTask(task, config, token) {
    var now = Date.now();
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxManorModel;
    if (!model || typeof model.Rpc !== "function") {
      addLog("未找到领地刷新接口 OpenBoxManorModel", "error");
      return false;
    }
    if (!model.manorData) {
      if (now >= neighborRefreshState.nextAt) {
        neighborRefreshState.nextAt = now + 3000;
        try { model.requestRefresh(); } catch (e) {}
        addLog("正在读取领地数据，准备刷新邻近领地");
        setStatus("正在读取领地数据，准备刷新邻近领地...");
      }
      return false;
    }
    if (neighborRefreshState.runningAt &&
      now - neighborRefreshState.runningAt < 6000) {
      return true;
    }
    if (now < neighborRefreshState.nextAt) return true;
    neighborRefreshState.nextAt = now + 4000;
    neighborRefreshState.runningAt = now;
    if (!neighborRefreshState.attempts &&
      now >= (neighborRefreshState.nextLogAt || 0)) {
      neighborRefreshState.nextLogAt = now + 60000;
      addLog("开始刷新邻近领地", "success");
    }
    neighborRefreshState.attempts += 1;
    setStatus("正在执行主线：" + mainTaskSummary(task));
    var onDone = function (res) {
      neighborRefreshState.runningAt = 0;
      try {
        if (res && Array.isArray(res.neighbors)) {
          model.manorData.neighbors = res;
        }
      } catch (e) {}
      try {
        g.OpenBoxModel.refreshTask();
      } catch (e) {}
    };
    try {
      model.Rpc(10706, {}, onDone, model);
    } catch (error) {
      neighborRefreshState.runningAt = 0;
      addLog("刷新邻近领地请求异常：" + errorText(error), "error");
    }
    if (neighborRefreshState.attempts >= 5 &&
      !neighborRefreshState.warned &&
      now >= (neighborRefreshState.nextLogAt || 0)) {
      neighborRefreshState.warned = true;
      neighborRefreshState.nextLogAt = now + 60000;
      addLog("邻近领地刷新尝试多次仍未推进，继续重试", "warn");
    }
    return true;
  }

  var manorUpgradeState = {
    nextAt: 0,
    runningAt: 0,
    nextLogAt: 0,
    needLogged: ""
  };

  function startManorUpgradeTask(task, config, token) {
    var now = Date.now();
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxManorModel;
    if (!model || typeof model.Rpc !== "function" ||
      typeof model.getLevel !== "function") {
      addLog("未找到领地升级接口 OpenBoxManorModel", "error");
      return false;
    }
    var level = 1;
    try { level = Number(model.getLevel()) || 1; } catch (e) {}
    var maxLevel = 0;
    try {
      maxLevel = Number(g.Config.KnightsSettingConfig.HomeMaxLevel) || 0;
    } catch (e) {}
    if (maxLevel > 0 && level >= maxLevel) {
      setStatus("领地等级已满级，等待任务数据刷新...", "warn");
      return false;
    }
    var needId = 0;
    var needCount = 0;
    try {
      var levelConfig = g.Config.KnightsHomeLevelConfig[level];
      if (levelConfig && levelConfig.typeLevelUp &&
        levelConfig.typeLevelUp.length) {
        needId = Number(levelConfig.typeLevelUp[0]) || 0;
        needCount = Number(levelConfig.CountLevelUp &&
          levelConfig.CountLevelUp[0]) || 0;
      }
    } catch (e) {}
    var have = 0;
    if (needId > 0) {
      try {
        have = Number(g.OpenBoxModel.getItemCountById(needId)) || 0;
      } catch (e) {}
    }
    if (needCount > 0 && have < needCount) {
      setStatus("领地升级材料不足：" + have + "/" + needCount +
        "，继续采集资源...", "warn");
      var needKey = level + ":" + needId + ":" + have;
      if (needKey !== manorUpgradeState.needLogged &&
        now >= (manorUpgradeState.nextLogAt || 0)) {
        manorUpgradeState.needLogged = needKey;
        manorUpgradeState.nextLogAt = now + 20000;
        addLog("领地升级材料不足：需要 " + needCount + " 个（当前 " +
          have + "），先继续采集资源", "warn");
      }
      try { startManorCollectTask(task, config, token); } catch (e) {}
      return false;
    }
    if (manorUpgradeState.runningAt &&
      now - manorUpgradeState.runningAt < 12000) {
      return true;
    }
    if (now < manorUpgradeState.nextAt) return true;
    manorUpgradeState.nextAt = now + 6000;
    manorUpgradeState.runningAt = now;
    addLog("开始升级领地：等级 " + level + " → " + (level + 1), "success");
    setStatus("正在执行主线：" + mainTaskSummary(task));
    var onUpgradeDone = function () {
      manorUpgradeState.runningAt = 0;
      try {
        g.OpenBoxModel.refreshTask();
      } catch (e) {}
    };
    try {
      model.Rpc(10701, { level: level + 1 }, onUpgradeDone, model);
    } catch (error) {
      manorUpgradeState.runningAt = 0;
      addLog("升级领地请求异常：" + errorText(error), "error");
    }
    return true;
  }

  function isHorseExploreTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 69) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /坐骑.*探索|探索.*坐骑/.test(description);
  }

  function isHorseUpgradeTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 70) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /坐骑.*升级|坐骑.*提升|升级.*坐骑/.test(description);
  }

  var horseTaskState = { nextAt: 0, nextLogAt: 0, nextNeedLogAt: 0 };

  function horseExploringUids(model) {
    var list = [];
    try {
      list = (model.horseSearchInfo && model.horseSearchInfo.list) || [];
    } catch (e) {}
    return Array.isArray(list) ? list : [];
  }

  function pickIdleHorse(model, exploring) {
    var horses = [];
    try { horses = model.horseInfos || []; } catch (e) {}
    for (var index = 0; index < horses.length; index++) {
      var horse = horses[index];
      if (!horse) continue;
      var uid = Number(horse.uid) || 0;
      if (uid <= 0) continue;
      if (horse.isLock) continue;
      if (exploring.indexOf(uid) >= 0) continue;
      return horse;
    }
    return null;
  }

  function startHorseExploreTask(task, config, token) {
    var now = Date.now();
    var g = window.GameGlobalYDXZ;
    var model = g && g.HorseModel;
    if (!model || typeof model.sendKnightHorseSearchSwitchByUid !== "function") {
      addLog("未找到坐骑探索接口 HorseModel", "error");
      return false;
    }
    var exploring = horseExploringUids(model);
    var cap = 3;
    try {
      if (Number(g.OpenBoxModel.getMonthCardDay()) > 0) cap = 4;
    } catch (e) {}
    if (exploring.length >= cap) {
      setStatus("坐骑探索队伍已满，等待探索结束...", "warn");
      return false;
    }
    var horse = pickIdleHorse(model, exploring);
    if (!horse) {
      setStatus("没有可派遣探索的坐骑，等待坐骑刷新...", "warn");
      if (now >= horseTaskState.nextNeedLogAt) {
        horseTaskState.nextNeedLogAt = now + 20000;
        addLog("没有空闲坐骑可派遣探索", "warn");
      }
      return false;
    }
    if (now < horseTaskState.nextAt) return true;
    horseTaskState.nextAt = now + 3000;
    addLog("派遣坐骑探索：UID " + horse.uid, "success");
    setStatus("正在执行主线：" + mainTaskSummary(task));
    try {
      model.sendKnightHorseSearchSwitchByUid(Number(horse.uid));
    } catch (error) {
      addLog("派遣坐骑探索异常：" + errorText(error), "error");
      return false;
    }
    setTimeout(function () {
      if (!running) return;
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
    }, 1500);
    return true;
  }

  function pickUpgradeHorse(model) {
    var horse = null;
    try { horse = model.drawHorseInfo; } catch (e) {}
    if (horse && Number(horse.uid) > 0) return horse;
    var horses = [];
    try { horses = model.horseInfos || []; } catch (e) {}
    for (var index = 0; index < horses.length; index++) {
      if (horses[index] && Number(horses[index].uid) > 0) return horses[index];
    }
    return null;
  }

  function startHorseUpgradeTask(task, config, token) {
    var now = Date.now();
    var g = window.GameGlobalYDXZ;
    var model = g && g.HorseModel;
    if (!model || typeof model.sendKnightUpgradeHorse !== "function") {
      addLog("未找到坐骑升级接口 HorseModel", "error");
      return false;
    }
    var horse = pickUpgradeHorse(model);
    if (!horse) {
      setStatus("没有可升级的坐骑，等待坐骑刷新...", "warn");
      return false;
    }
    var costType = 0;
    var costValue = 0;
    try {
      var mountConfig = g.Config.KnightsMountsConfig[horse.id] || {};
      var rank = 1;
      if (typeof model.getHorseRankByLv === "function") {
        rank = Number(model.getHorseRankByLv(horse.id, horse.lv)) || 1;
      }
      costType = Number(mountConfig.levelUpCostType) || 0;
      var values = mountConfig.levelUpCostValue || [];
      costValue = Number(values[rank - 1]) || 0;
    } catch (e) {}
    var have = 0;
    if (costType !== 0) {
      try {
        have = Number(g.OpenBoxModel.getItemCountById(costType)) || 0;
      } catch (e) {}
    }
    if (costValue > 0 && have < costValue) {
      setStatus("坐骑升级材料不足：" + have + "/" + costValue +
        "，等待资源补充...", "warn");
      if (now >= horseTaskState.nextLogAt) {
        horseTaskState.nextLogAt = now + 20000;
        addLog("坐骑升级材料不足：需要 " + costValue + "（当前 " +
          have + "），稍后重试", "warn");
      }
      return false;
    }
    if (now < horseTaskState.nextAt) return true;
    horseTaskState.nextAt = now + 3000;
    addLog("升级坐骑：UID " + horse.uid + "（等级 " + horse.lv +
      " → " + (Number(horse.lv) + 1) + "）", "success");
    setStatus("正在执行主线：" + mainTaskSummary(task));
    try {
      model.sendKnightUpgradeHorse(Number(horse.uid));
    } catch (error) {
      addLog("升级坐骑异常：" + errorText(error), "error");
      return false;
    }
    setTimeout(function () {
      if (!running) return;
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
    }, 1500);
    return true;
  }

  function isWildBossTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 5) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    if (/传奇角斗士/.test(description)) return true;
    return /参与.*挑战|挑战.*Boss|野外.*Boss/i.test(description);
  }

  // 宝箱升阶任务“在挑战中击败传奇角斗士”= 野外 BOSS 面板里的“传奇角斗士N”，
  // 不是秘境副本。官方入口 OpenBoxFieldBossCell.startFight 的做法：
  //   vE.createMonsterData(monsterId) -> sendFight(102, monsterId, model)
  // 胜利后服务端把 raidinfo.wildbossinfo.id 加 1（sendFight 内 case 102）。
  var wildBossTaskState = {
    nextWarnAt: 0,
    lastTaskId: 0,
    failCount: 0
  };

  function wildBossInfo(g) {
    var info = g && g.OpenBoxModel && g.OpenBoxModel.info;
    var raid = info && info.raidinfo;
    return (raid && raid.wildbossinfo) || null;
  }

  function wildBossConfigOf(g, bossId) {
    var config = null;
    try { config = g.Config.KnightsWildBossConfig[bossId]; } catch (e) {}
    return config || null;
  }

  function wildBossMaxId(g) {
    var max = 0;
    try {
      var table = g.Config.KnightsWildBossConfig || {};
      for (var key in table) {
        var id = Number(key) || 0;
        if (id > max) max = id;
      }
    } catch (e) {}
    return max;
  }

  function createWildBossEnemyModel(g, monsterId) {
    var enemyModel = null;
    try {
      var engine = resolveGameBinding("vE") || window.CkFightLogic || window.egret?.getDefinitionByName?.("CkFightLogic");
      if (engine && typeof engine.createMonsterData === "function") {
        var data = engine.createMonsterData(monsterId);
        enemyModel = data && data.model ? data.model : (data || null);
      }
    } catch (e) {}
    return enemyModel;
  }

  function warnWildBoss(message, cooldownMs) {
    var now = Date.now();
    if (now < wildBossTaskState.nextWarnAt) return;
    wildBossTaskState.nextWarnAt = now + (cooldownMs || 60000);
    addLog(message, "warn");
  }

  function startLegendGladiatorTask(task, config) {
    if (wildBossRequestRunning) return true;
    if (battleLayerActive()) return true;
    if (wildBossTaskState.cooldownUntil && Date.now() < wildBossTaskState.cooldownUntil) {
      return false;
    }
    var g = window.GameGlobalYDXZ;
    var fightModel = g && g.CkFightingModel;
    if (!fightModel || typeof fightModel.sendFight !== "function") {
      addLog("未找到战斗接口 CkFightingModel", "error");
      return true;
    }
    if (wildBossTaskState.lastTaskId !== Number(task && task.id)) {
      wildBossTaskState.lastTaskId = Number(task && task.id) || 0;
      wildBossTaskState.failCount = 0;
      wildBossTaskState.cooldownUntil = 0;
    }
    var info = wildBossInfo(g);
    if (!info) {
      warnWildBoss("野外BOSS数据尚未加载，等待服务端推送", 30000);
      try {
        if (g.OpenBoxModel &&
          typeof g.OpenBoxModel.refreshTask === "function") {
          g.OpenBoxModel.refreshTask();
        }
      } catch (e) {}
      return true;
    }
    var bossId = Number(info.id) || 0;
    if (wildBossTaskState.lastBossId !== bossId) {
      wildBossTaskState.lastBossId = bossId;
      wildBossTaskState.failCount = 0;
      wildBossTaskState.cooldownUntil = 0;
    }
    var maxBossId = wildBossMaxId(g);
    if (bossId <= 0) {
      warnWildBoss("野外BOSS进度异常（id=" + bossId + "），稍后重试", 30000);
      return true;
    }
    if (maxBossId > 0 && bossId > maxBossId) {
      warnWildBoss(
        "今日野外BOSS传奇角斗士已全部通关（进度 " + bossId + "/" +
        (maxBossId + 1) + "），等待重置后继续", 120000
      );
      return true;
    }
    var bossConfig = wildBossConfigOf(g, bossId);
    if (!bossConfig) {
      warnWildBoss("未找到野外BOSS配置：传奇角斗士" + bossId, 120000);
      return true;
    }
    var monsterId = Number(bossConfig.monsterId) || 0;
    if (monsterId <= 0) {
      warnWildBoss("野外BOSS怪物配置缺失：传奇角斗士" + bossId, 120000);
      return true;
    }
    var playerLv = 0;
    try { playerLv = Number(g.OpenBoxModel.getPlayerLv()) || 0; } catch (e) {}
    var unlockLv = Number(bossConfig.unlockLevel) || 0;
    if (unlockLv > 0 && playerLv > 0 && playerLv < unlockLv) {
      warnWildBoss(
        "野外BOSS传奇角斗士" + bossId + " 需要 " + unlockLv +
        " 级解锁，当前 " + playerLv + " 级", 120000
      );
      return true;
    }
    var enemyModel = createWildBossEnemyModel(g, monsterId);
    wildBossRequestRunning = true;
    addLog(
      "自动参与野外挑战：传奇角斗士" + bossId + "（怪物 " + monsterId + "）"
    );
    var timeout = setTimeout(function () {
      if (!wildBossRequestRunning) return;
      wildBossRequestRunning = false;
      addLog("野外BOSS挑战等待超时，稍后重试", "warn");
    }, 60000);
    try {
      // sendFight(type, enemyId, enemyModel, index, gm, success, failure)
      // 102 = 野外BOSS；胜利后服务端将 wildbossinfo.id 推进 1。
      fightModel.sendFight(
        102,
        String(monsterId),
        enemyModel,
        0,
        false,
        function (reply) {
          clearTimeout(timeout);
          wildBossRequestRunning = false;
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            addLog(
              "野外BOSS挑战失败：" + responseMessage(reply, "未知原因"),
              "warn"
            );
            return;
          }
          if (reply && reply.win) {
            wildBossTaskState.failCount = 0;
            wildBossTaskState.cooldownUntil = 0;
            addLog("野外BOSS传奇角斗士" + bossId + " 已击败", "success");
          } else {
            wildBossTaskState.failCount += 1;
            if (wildBossTaskState.failCount >= 2) {
              wildBossTaskState.failCount = 0;
              wildBossTaskState.cooldownUntil = Date.now() + 180000;
              addLog(
                "野外BOSS传奇角斗士" + bossId + " 连续 2 次未通过，3 分钟后再检测", "warn"
              );
            } else {
              addLog(
                "野外BOSS传奇角斗士" + bossId + " 未通过（第 " +
                wildBossTaskState.failCount + " 次），稍后重试", "warn"
              );
            }
          }
          try {
            if (g.OpenBoxModel &&
              typeof g.OpenBoxModel.refreshTask === "function") {
              g.OpenBoxModel.refreshTask();
            }
          } catch (e) {}
        },
        function (error) {
          clearTimeout(timeout);
          wildBossRequestRunning = false;
          addLog(
            "野外BOSS请求异常：" + responseMessage(error, errorText(error)),
            "error"
          );
        }
      );
      return true;
    } catch (error) {
      clearTimeout(timeout);
      wildBossRequestRunning = false;
      addLog("启动野外BOSS挑战失败：" + errorText(error), "error");
      return true;
    }
  }

  // 兼容旧调用名：主线“参与挑战”与宝箱升阶“击败传奇角斗士”走同一入口。
  function startWildBossTask(task, config) {
    return startLegendGladiatorTask(task, config);
  }

  function startArenaTask(task, config) {
    if (arenaRequestRunning) return true;
    if (battleLayerActive()) return true;
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxSportsModel;
    var fightModel = g && g.CkFightingModel;
    if (!model || typeof model.GetArenaInfo !== "function" ||
      !fightModel || typeof fightModel.sendFight !== "function") {
      addLog("未找到角斗场接口 OpenBoxSportsModel", "error");
      return true;
    }
    var info = null;
    try { info = model.GetArenaInfo(); } catch (e) {}
    if (!info) {
      addLog("角斗场数据尚未加载，正在请求刷新", "warn");
      try {
        if (typeof model.UpdateSeverArenaInfo === "function") {
          model.UpdateSeverArenaInfo();
        }
      } catch (e) {}
      return true;
    }
    var tickets = 0;
    try {
      tickets = typeof model.GetArenaTicket === "function"
        ? Number(model.GetArenaTicket()) || 0
        : Number(g.OpenBoxModel.getItemCountById(ARENA_TICKET_ITEM_ID)) || 0;
    } catch (e) {}
    if (tickets <= 0) {
      addLog("角斗任务暂停：挑战券不足", "warn");
      return true;
    }
    var serverNow = Date.now();
    try {
      var server = resolveGameBinding("Tet");
      serverNow = Number(server && server.serverTimeMilli) || serverNow;
    } catch (e) {}
    var candidates = info.challengelist || [];
    var candidate = candidates.find(function (item) {
      var playerId = item && (item.dbid || item.playerId);
      if (!playerId) return false;
      var protectedUntil = 0;
      try {
        protectedUntil = Number(
          model.GetArenaChallengeTime(playerId)
        ) || Number(item.nextChallengeTime) || 0;
      } catch (e) {
        protectedUntil = Number(item.nextChallengeTime) || 0;
      }
      return protectedUntil <= serverNow;
    });
    if (!candidate) {
      addLog("角斗场暂无可挑战目标，等待刷新", "warn");
      return true;
    }
    var playerId = String(candidate.dbid || candidate.playerId);
    arenaRequestRunning = true;
    addLog(
      "自动开始角斗任务，挑战目标 " + playerId +
      "（等级 " + (Number(candidate.level) || "-") + "）"
    );
    var timeout = setTimeout(function () {
      if (!arenaRequestRunning) return;
      arenaRequestRunning = false;
      var current = currentMainTask();
      if (current && Number(current.id) === Number(task.id)) {
        addLog("角斗战斗等待超时，将重新尝试", "warn");
      }
    }, 30000);
    try {
      // sendFight(type, enemyId, index, extra, gm, success, failure)
      // 第 6 个参数是成功回调（战斗层打开时触发），第 7 个才是失败回调。
      fightModel.sendFight(
        103,
        playerId,
        null,
        0,
        false,
        function (reply) {
          clearTimeout(timeout);
          arenaRequestRunning = false;
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            addLog(
              "角斗挑战失败：" +
              responseMessage(reply, "未知原因"),
              "error"
            );
          } else {
            addLog("角斗战斗已开始，等待结算", "success");
          }
        },
        function (error) {
          clearTimeout(timeout);
          arenaRequestRunning = false;
          addLog(
            "角斗挑战请求异常：" + responseMessage(error, errorText(error)),
            "error"
          );
        }
      );
      return true;
    } catch (error) {
      clearTimeout(timeout);
      arenaRequestRunning = false;
      addLog("启动角斗挑战失败：" + errorText(error), "error");
      return true;
    }
  }

  function startStageTask(task, config) {
    if (stageRequestRunning) return false;
    if (battleLayerActive()) return false;
    var g = window.GameGlobalYDXZ;
    var fightModel = g && g.CkFightingModel;
    if (!fightModel || typeof fightModel.sendFight !== "function") {
      addLog("未找到试炼战斗接口 CkFightingModel", "error");
      return false;
    }
    var chapter = Math.max(1, Number(config && config.targetValue1) || 1);
    var level = Math.max(1, Number(config && config.targetValue2) || 1);
    var chapterConfig = null;
    try {
      chapterConfig = g.Config.KnightsChapterConfig[chapter];
    } catch (e) {}
    var enemyId =
      chapterConfig && chapterConfig.contain &&
      chapterConfig.contain[level - 1];
    if (!enemyId) {
      addLog(
        "未找到试炼关卡配置：" + chapter + "-" + level,
        "error"
      );
      return false;
    }
    stageRequestRunning = true;
    addLog(
      "自动开始试炼 " + chapter + "-" + level +
      "，怪物ID " + enemyId
    );
    var timeout = setTimeout(function () {
      if (!stageRequestRunning) return;
      stageRequestRunning = false;
      addLog("试炼战斗请求超时，将重新尝试", "warn");
    }, 20000);
    try {
      // sendFight(type, enemyId, index, extra, gm, success, failure)
      fightModel.sendFight(
        101,
        String(enemyId),
        null,
        0,
        false,
        function (reply) {
          clearTimeout(timeout);
          stageRequestRunning = false;
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            addLog(
              "试炼战斗失败：" +
              responseMessage(reply, "未知原因"),
              "error"
            );
          } else {
            addLog("试炼战斗已开始，等待任务进度更新", "success");
          }
        },
        function (error) {
          clearTimeout(timeout);
          stageRequestRunning = false;
          addLog(
            "试炼战斗请求异常：" + responseMessage(error, errorText(error)),
            "error"
          );
        }
      );
      return true;
    } catch (error) {
      clearTimeout(timeout);
      stageRequestRunning = false;
      addLog("启动试炼失败：" + errorText(error), "error");
      return false;
    }
  }

  function equippedCountAtQuality(model, minimumQuality) {
    var count = 0;
    for (var part = 1; part <= 12; part++) {
      var equip = null;
      try { equip = model.getEquipByPart(part); } catch (e) {}
      if (!equip) continue;
      var config = null;
      try {
        config = window.GameGlobalYDXZ.Config.KnightsItemConfig[equip.id];
      } catch (e) {}
      if (config && Number(config.quality) >= minimumQuality) count++;
    }
    return count;
  }

  async function equipTaskItems(task, config, token) {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.Rpc !== "function" ||
      typeof model.getOpenList !== "function") return false;
    var targetCount = Math.max(1, Number(config && config.targetValue1) || 5);
    var minimumQuality = Math.max(1, Number(config && config.targetValue2) || 1);
    var currentCount = equippedCountAtQuality(model, minimumQuality);
    if (currentCount >= targetCount) {
      try { model.refreshTask(); } catch (e) {}
      return true;
    }
    var candidates = (model.getOpenList() || []).filter(function (equip) {
      var itemConfig = null;
      try {
        itemConfig =
          window.GameGlobalYDXZ.Config.KnightsItemConfig[equip.id];
      } catch (e) {}
      return !!(
        equip &&
        Number(equip.uid) > 0 &&
        itemConfig &&
        Number(itemConfig.quality) >= minimumQuality &&
        Number(itemConfig.subtype) >= 1 &&
        Number(itemConfig.subtype) <= 12
      );
    });
    if (!candidates.length) {
      if ((model.getOpenList() || []).length > 0 && !sellRequestRunning) {
        await autoSellOpenList(token, true);
      }
      if (lastChestFailure !== "equip-empty") {
        lastChestFailure = "equip-empty";
        addLog(
          "没有可穿戴装备，当前 " + currentCount + "/" + targetCount +
          "，继续开箱获取装备",
          "warn"
        );
      }
      if (!chestRequestRunning) {
        addLog("可穿装备不足，自动开启1个宝箱补充装备", "warn");
        openTaskChest(task, { type: 1 });
      }
      return false;
    }
    var equipped = 0;
    var usedParts = {};
    for (var i = 0; i < candidates.length &&
      equippedCountAtQuality(model, minimumQuality) < targetCount; i++) {
      ensureRunning(token);
      var equip = candidates[i];
      var itemConfig =
        window.GameGlobalYDXZ.Config.KnightsItemConfig[equip.id];
      var part = Number(itemConfig.subtype);
      var existing = null;
      try { existing = model.getEquipByPart(part); } catch (e) {}
      var existingConfig = existing &&
        window.GameGlobalYDXZ.Config.KnightsItemConfig[existing.id];
      if (usedParts[part] ||
        (existingConfig &&
          Number(existingConfig.quality) >= minimumQuality)) continue;
      usedParts[part] = true;
      var previousProto = null;
      try {
        previousProto = existing && existing.getProtoData
          ? existing.getProtoData()
          : existing;
      } catch (e) {}
      addLog(
        "自动穿戴装备：部位 " + part + "，品质 " +
        Number(itemConfig.quality) + "，UID " + equip.uid
      );
      try {
        model.Rpc(10001, { uid: Number(equip.uid) });
        model.updateEquipByPart(part, equip);
        var openList = model.getOpenList();
        for (var index = 0; index < openList.length; index++) {
          if (Number(openList[index].uid) === Number(equip.uid)) {
            if (previousProto) openList[index] = previousProto;
            else openList.splice(index, 1);
            break;
          }
        }
        try { model.refreshTask(); } catch (e) {}
        equipped++;
        await sleep(40);
      } catch (error) {
        if (error && error.code === "STARTER_STOPPED") throw error;
        addLog("穿戴装备失败：" + errorText(error), "error");
      }
    }
    if (equipped === 0 && (model.getOpenList() || []).length > 0 && !sellRequestRunning) {
      await autoSellOpenList(token, true);
      if (!chestRequestRunning) openTaskChest(task, { type: 1 });
    }
    if (equipped > 0) {
      lastChestFailure = "";
      addLog(
        "本次自动穿戴 " + equipped + " 件，当前进度 " +
        equippedCountAtQuality(model, minimumQuality) + "/" + targetCount,
        "success"
      );
      if (equippedCountAtQuality(model, minimumQuality) < targetCount) {
        addLog("装备数量仍不足，自动开启1个宝箱继续获取", "warn");
        openTaskChest(task, { type: 1 });
      }
    }
    return equipped > 0;
  }

  function isSellEquipTask(task, config) {
    if (!task) return false;
    if (Number(task.id) === 1004) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /出售.*装备|装备.*出售/.test(description);
  }

  var equipmentRecycleQueue=Promise.resolve(),equipmentRecycleHoldUntil=0;
  function recycleOpenEquipmentConfirmed(model,items,type,token) {
    var wanted=(items||[]).map(function(e){return Number(e.uid);}).filter(function(uid){return uid>0;});
    var job=equipmentRecycleQueue.then(async function(){
      if(Date.now()<equipmentRecycleHoldUntil)return 0;
      var deadline=Date.now()+15000;
      while(model._sellEquipPending){
        if(Date.now()>deadline)throw new Error("原生装备出售仍在等待确认，请刷新游戏核对");
        if(token!==undefined&&!equipmentTokenAlive(token))return 0;
        await sleep(100);
      }
      var marker={info:model.info,starter:true};model._sellEquipPending=marker;
      var total=0;
      try{
        try{var auto=model.getAutoModel();if(auto)auto.isOpen=false;}catch(e){}
        for(var round=0;round<4;round++){
          if(token!==undefined&&!equipmentTokenAlive(token))return total;
          var worn={};for(var part=1;part<=12;part++){var eq=model.getEquipByPart&&model.getEquipByPart(part);if(eq)worn[Number(eq.uid)]=true;}
          refreshComparePower(model);
          var list=(model.getOpenList()||[]).filter(function(e){
            if(!e||wanted.indexOf(Number(e.uid))<0||worn[Number(e.uid)]||Number(e.comparePower)>0)return false;
            try{if(window.EquipmentCraft&&window.EquipmentCraft.protectedEquip(e))return false;}catch(err){}
            return true;
          });
          if(!list.length)return total;
          var batch=list.slice(0,50);
          if(Number(type)===1&&typeof model.getSurplusElfResolutionCount==="function"){
            var quota=Math.max(0,Number(model.getSurplusElfResolutionCount())||0);
            if(!quota){addParallelLog("chest","今日分解次数不足，保留未处理装备","warn");return total;}
            batch=batch.slice(0,quota);
          }
          var uids=batch.map(function(e){return Number(e.uid);});
          if(model.info!==marker.info)throw new Error("账号装备数据已切换，停止出售");
          var r=await gameRpc(model,10002,{uids:uids,type:type||0,decomposes:[]},15000);
          if(!r||!Array.isArray(r.uids)||[0,1].indexOf(Number(r.result))<0||r.uids.some(function(uid){return uids.indexOf(Number(uid))<0;}))throw new Error("装备出售响应异常："+responseMessage(r,"未确认"));
          if(model.info!==marker.info)throw new Error("出售回包时账号装备数据已变化，请刷新核对");
          var confirmed=Array.from(new Set(r.uids.map(Number))),open=model.getOpenList();
          for(var i=open.length-1;i>=0;i--)if(confirmed.indexOf(Number(open[i].uid))>=0)open.splice(i,1);
          total+=confirmed.length;
          try{var g=window.GameGlobalYDXZ;g.MessageCenter.ins().dispatch(23,type||0,r.items||[]);g.MessageCenter.ins().dispatch(16);g.MessageCenter.ins().dispatch(18);}catch(e){}
          var remaining=uids.filter(function(uid){return confirmed.indexOf(uid)<0;});
          if(remaining.length)addParallelLog("chest","出售部分确认：成功"+confirmed.length+"件，剩余"+remaining.length+"件，等待后只重试残留UID","warn");
          if(confirmed.length===uids.length&&list.length<=50)return total;
          await sleep(500*(round+1));
        }
        equipmentRecycleHoldUntil=Date.now()+10000;
        addParallelLog("chest","出售残留已重试4轮，暂停10秒再核对；未确认装备保留，不继续发送重复请求","warn");
        return total;
      }catch(e){equipmentRecycleHoldUntil=Date.now()+10000;throw e;}
      finally{if(model._sellEquipPending===marker)model._sellEquipPending=null;}
    });
    equipmentRecycleQueue=job.catch(function(){});return job;
  }

  async function sellTaskEquipment(task, config, token) {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.sendSellEquip !== "function" ||
      typeof model.getOpenList !== "function") return false;
    try {
      var kept = await keepHighPowerEquipment(token);
      if (kept > 0) await sleep(80);
    } catch (e) {}
    refreshComparePower(model);
    var candidates = (model.getOpenList() || []).filter(function (equip) {
      if (!equip || Number(equip.uid) <= 0) return false;
      if (keptEquipmentUids[equip.uid]) return false;
      try {
        if (window.EquipmentCraft &&
          window.EquipmentCraft.protectedEquip(equip)) return false;
      } catch (e) {}
      return true;
    });
    if (!candidates.length) {
      var stuckOpen = (model.getOpenList() || []).filter(function (equip) {
        return equip && Number(equip.uid) > 0;
      });
      if (stuckOpen.length) {
        // 开箱位已被保留/保护装备占满（无法继续开箱），先解除保留重试穿戴；若仍占着开箱位则直接出售破除死锁
        stuckOpen.forEach(function (equip) {
          delete keptEquipmentUids[equip.uid];
          try {
            var ic = g.Config && g.Config.KnightsItemConfig && g.Config.KnightsItemConfig[equip.id];
            var pt = Number(ic && ic.subtype) || 0;
            if (pt >= 1 && pt <= 12 && previousOf(model, pt)) delete lockedEquipParts[pt];
          } catch (e) {}
        });
        try {
          var retryKept = await keepHighPowerEquipment(token);
          if (retryKept > 0) await sleep(120);
        } catch (e) {}
        candidates = (model.getOpenList() || []).filter(function (equip) {
          return equip && Number(equip.uid) > 0;
        });
        if (candidates.length) {
          addLog("开箱位残留 " + candidates.length + " 件阻塞装备，强制出售以推进主线任务", "warn");
        }
      }
    }
    if (!candidates.length) {
      if (!chestRequestRunning) {
        addLog("没有可出售装备，继续开箱补充装备", "warn");
        openTaskChest(task, { type: 1 }, true);
      }
      return false;
    }
    candidates.sort(function (left, right) {
      var leftConfig = g.Config.KnightsItemConfig[left.id] || {};
      var rightConfig = g.Config.KnightsItemConfig[right.id] || {};
      return (Number(leftConfig.quality) || 0) -
        (Number(rightConfig.quality) || 0) ||
        (Number(left.lv) || 0) - (Number(right.lv) || 0);
    });
    ensureRunning(token);
    addLog(
      "自动批量出售任务装备 " + candidates.length + " 件"
    );
    sellRequestRunning = true;
    try {
      var started = await recycleOpenEquipmentConfirmed(model,candidates,0,token);
      if (!started) {
        sellRequestRunning = false;
        addLog("装备出售正在处理中，稍后重试", "warn");
        return false;
      }
      await sleep(150);
      try { model.refreshTask(); } catch (e) {}
      sellRequestRunning = false;
      return true;
    } catch (error) {
      sellRequestRunning = false;
      if (error && error.code === "STARTER_STOPPED") throw error;
      addLog("出售任务装备失败：" + errorText(error), "error");
      return false;
    }
  }

  async function autoSellOpenList(token, includeKept, fast) {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.sendSellEquip !== "function" ||
      typeof model.getOpenList !== "function") return false;
    if (sellRequestRunning || keepEquipRunning || model._sellEquipPending) return false;
    await keepHighPowerEquipment(token);
    var list = model.getOpenList() || [];
    if (!list.length) return false;
    var decomposeMode = false;
    try {
      var activeTask = currentMainTask();
      var activeConfig = activeTask &&
        g.Config.KnightsMainTaskConfig[activeTask.id];
      decomposeMode = Number(activeConfig && activeConfig.type) === 22;
    } catch (e) {}
    if (!(includeKept && fast)) {
      refreshComparePower(model);
      list = model.getOpenList() || [];
      if (!list.length) return false;
    }
    var bestByPart = {};
    list.forEach(function (equip) {
      if (!equip || Number(equip.uid) <= 0) return;
      var comparePower = Number(equip.comparePower);
      if (!Number.isFinite(comparePower) || comparePower <= 0) return;
      var itemConfig = null;
      try { itemConfig = g.Config.KnightsItemConfig[equip.id]; } catch (e) {}
      if (!itemConfig) return;
      var part = Number(itemConfig.subtype) || 0;
      var score = (Number(itemConfig.quality) || 0) * 1000000 +
        (Number(equip.lv) || 0) * 1000 + Math.min(999, comparePower);
      if (!bestByPart[part] || score > bestByPart[part].score) {
        bestByPart[part] = { uid: Number(equip.uid), score: score };
      }
    });
    var candidates = list.filter(function (equip) {
      if (!equip || Number(equip.uid) <= 0) return false;
      if (keptEquipmentUids[equip.uid]) return false;
      try {
        if (window.EquipmentCraft &&
          window.EquipmentCraft.protectedEquip(equip)) return false;
      } catch (e) {}
      var comparePower = Number(equip.comparePower);
      if (!Number.isFinite(comparePower)) return false;
      if (!fastOpenEnabled() && comparePower>0) return false;
      if (comparePower > 0) {
        var itemConfig = null;
        try { itemConfig = g.Config.KnightsItemConfig[equip.id]; } catch (e) {}
        var part = Number(itemConfig && itemConfig.subtype) || 0;
        if (!includeKept && bestByPart[part] &&
          Number(bestByPart[part].uid) === Number(equip.uid)) return false;
      }
      return true;
    });
    if (!candidates.length) return false;
    var sellLimit = Math.min(50, Math.max(20, starterChestProfile().sellBatch));
    if (candidates.length > sellLimit) candidates = candidates.slice(0, sellLimit);
    ensureRunning(token);
    sellRequestRunning = true;
    try {
      var started = await recycleOpenEquipmentConfirmed(model,candidates,decomposeMode ? 1 : 0,token);
      if (!started) {
        sellRequestRunning = false;
        return false;
      }
      if (includeKept && fast) {
        addParallelLog("chest",
          "极速开箱：立即" + (decomposeMode ? "分解" : "出售") +
          " " + candidates.length + " 件装备",
          "success"
        );
        candidates.forEach(function (equip) {
          delete keptEquipmentUids[equip.uid];
        });
      } else if (includeKept) {
        addParallelLog("chest",
          "清理宝箱装备：" + (decomposeMode ? "分解 " : "出售 ") +
          candidates.length +
          " 件保留装备以继续开箱",
          "warn"
        );
        candidates.forEach(function (equip) {
          delete keptEquipmentUids[equip.uid];
        });
      } else {
        addParallelLog("chest",
          "自动" + (decomposeMode ? "分解" : "出售") + "多余装备 " +
          candidates.length + " 件（保留各部位最优）",
          "success"
        );
      }
      addParallelStat("chest", "items", started);
      await sleep(fast ? 25 : 180);
      try { model.refreshTask(); } catch (e) {}
      sellRequestRunning = false;
      return true;
    } catch (error) {
      sellRequestRunning = false;
      if (error && error.code === "STARTER_STOPPED") throw error;
      addParallelLog("chest",
        "自动出售多余装备失败：" + errorText(error), "warn");
      return false;
    }
  }

  function chestTaskTypeLabel(type) {
    if (type === 3) return "宝箱等级";
    if (type === 19) return "角色等级";
    if (type === 7) return "传奇角斗士";
    return "类型" + type;
  }

  function isLevelUpTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 19) return true;
    var desc = "";
    try { desc = translatedText(config && config.desc, ""); } catch (e) {}
    return /提升.*等级|提升至\d+级/.test(desc);
  }

  function ensureFastChestForLevelTask(task, config, token) {
    if (!panel) return;
    var parallelInput = panel.querySelector("#ys_parallel_open");
    var changed = false;
    if (parallelInput && !parallelInput.checked) {
      parallelInput.checked = true;
      changed = true;
    }
    if (changed) updateFeatureButtons();
    if (!parallelChest.timer) {
      startParallelChestLoop(token, false);
      changed = true;
    }
    if (changed) {
      addLog("检测到等级任务 " + mainTaskSummary(task) + "，已启动并行开箱", "success");
    }
  }

  function isOpenBoxTask(task, config) {
    if (!task) return false;
    if (Number(task.id) === 1001) return true;
    if (config && Number(config.type) === 1) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /宝箱/.test(description);
  }

  function gameRpc(model, tag, payload, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timeout = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error("请求 " + tag + " 超时"));
      }, timeoutMs || 12000);
      try {
        model.Rpc(
          tag,
          payload || {},
          function (reply) {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            resolve(reply);
          },
          function (error) {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            reject(error || new Error("请求 " + tag + " 失败"));
          }
        );
      } catch (error) {
        settled = true;
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  function rpcSucceeded(reply) {
    return !!reply &&
      (reply.result === undefined || Number(reply.result) === 0);
  }

  function discountShopSummary() {
    return "刷新 " + discountShop.refreshes + " 次，购买 " + discountShop.buys + " 笔，宝石券×" + discountShop.gemCount +
      "，符文石×" + discountShop.runeCount + "，共耗钻 " + (discountShop.buyCost + discountShop.refreshCost) +
      "（购买 " + discountShop.buyCost + " / 刷新 " + discountShop.refreshCost + "）";
  }

  function updateDiscountShopButton() {
    if (!panel) return;
    var button = panel.querySelector("#ys_discount_toggle");
    if (button) {
      button.textContent = "折扣商店：" + (discountShop.enabled ? "后台运行中（点击停止）" : "关闭");
      button.style.background = discountShop.enabled ? "#245d67" : "#303a32";
    }
    var stats = panel.querySelector("#ys_discount_stats");
    if (stats) stats.textContent = discountShopSummary();
  }

  function stopDiscountShop(reason) {
    discountShop.enabled = false;
    clearTimeout(discountShop.timer);
    updateDiscountShopButton();
    addLog("折扣商店已停止：" + reason + "；" + discountShopSummary(), "info");
  }

  function getHpRuneLevel(g) {
    try {
      var mm = g && g.MythicModel;
      var mapCfg = (g && g.Config && g.Config.KnightsMythicsMapConfig) || {};
      var ic = (g && g.Config && g.Config.KnightsItemConfig) || {};
      var infos = (mm && Array.isArray(mm.mythicJackpotInfos)) ? mm.mythicJackpotInfos : [];
      var cands = infos.filter(function (it) {
        var mc = it && mapCfg[it.mapId];
        var iid = mc && Number(mc.itemID);
        if (!iid || Number(it.level || 0) <= 0) return false;
        var meta = ic[iid] || {};
        var txt = translatedText(meta.name, "");
        return /生命|血量|HP/i.test(txt);
      });
      if (!cands.length) return 0;
      cands.sort(function (a, b) {
        var ia = Number(mapCfg[a.mapId].itemID), ib = Number(mapCfg[b.mapId].itemID);
        var qa = Number((ic[ia] && ic[ia].quality) || 0), qb = Number((ic[ib] && ic[ib].quality) || 0);
        return (qb - qa) || (Number(b.level || 0) - Number(a.level || 0));
      });
      return Number(cands[0].level || 0);
    } catch (e) { return 0; }
  }

  async function runDiscountShopDaily(g, token) {
    var ob = g && g.OpenBoxModel;
    if (!ob) {
      setDailyStopReason("discount_shop_buy", "停：模块未就绪", "#ffd27a");
      return;
    }
    var hpLv0 = getHpRuneLevel(g);
    if (hpLv0 >= 50) {
      addLog("折扣商店（C4）：血量符文已达 " + hpLv0 + " 级（≥50级），不再购买宝石券与符文石", "success");
      setDailyStopReason("discount_shop_buy", "停：血量符文已" + hpLv0 + "级(≥50停购)", "#a8df9b");
      return;
    }
    var activity = typeof ob.getActivityInfo === "function" && ob.getActivityInfo();
    var market = activity && activity.activity_market;
    var rows = g && g.Config && g.Config.KnightsActivityBlackMarketConfig;
    if (!market || !Array.isArray(market.ids) || !market.ids.length || !Array.isArray(market.records) || !rows) {
      addLog("折扣商店（C4）：折扣商店数据未就绪（请先打开福利页），跳过", "warn");
      setDailyStopReason("discount_shop_buy", "停：折扣商店未就绪", "#ffd27a");
      return;
    }
    var wantGem = discountShop.gem !== false;
    var wantRune = discountShop.rune !== false;
    if (!wantGem && !wantRune) {
      setDailyStopReason("discount_shop_buy", "停：未勾选宝石券/符文石", "#ffd27a");
      return;
    }
    var buys = 0, refreshes = 0, gemCnt = 0, runeCnt = 0, diaUsed = 0, rlErr = 0;
    var stopMsg = "";
    for (var step = 0; step < 3000 && dailyTaskStillAlive(token); step++) {
      var curHpLv = getHpRuneLevel(g);
      if (curHpLv >= 50) {
        stopMsg = "血量符文已达" + curHpLv + "级(停购)";
        break;
      }
      var records = market.records.map(Number);
      var purchase = null;
      for (var i = 0; i < market.ids.length; i++) {
        var row = rows[market.ids[i]];
        if (!row) continue;
        if (records.indexOf(i + 1) >= 0) continue;
        if ((wantGem && Number(row.itemId) === 10800000) || (wantRune && Number(row.itemId) === 10900000)) {
          purchase = { index: i + 1, row: row };
          break;
        }
      }
      var cost = purchase ? Number(purchase.row.cost) : Number(g.Config.KnightsSettingConfig.BlackMarketRefreshCost);
      if (!Number.isFinite(cost) || cost < 0) { stopMsg = "费用配置异常"; break; }
      if (Number(ob.getItemCountById(DIAMOND_ITEM_ID)) < cost) { stopMsg = "钻石不足"; break; }
      try {
        if (purchase) {
          var rBuy = await gameRpc(ob, 10502, { index: purchase.index }, 12000);
          if (!rpcSucceeded(rBuy) || Number(rBuy.index) !== purchase.index) { stopMsg = "购买未确认"; break; }
          if (market.records.map(Number).indexOf(purchase.index) < 0) market.records.push(purchase.index);
          buys++; diaUsed += cost; rlErr = 0;
          if (Number(purchase.row.itemId) === 10800000) gemCnt += Number(purchase.row.itemCount) || 0;
          else runeCnt += Number(purchase.row.itemCount) || 0;
        } else {
          var rRef = await gameRpc(ob, 10503, {}, 12000);
          if (!rpcSucceeded(rRef) || !Array.isArray(rRef.ids) || !rRef.ids.length) { stopMsg = "刷新未确认"; break; }
          market.ids = rRef.ids;
          market.records = [];
          refreshes++; diaUsed += cost; rlErr = 0;
        }
        if ((buys + refreshes) % 10 === 0) {
          updateDailyRowBadge("discount_shop_buy", "刷" + refreshes + " 券×" + gemCnt + " 石×" + runeCnt, "#ffd27a");
        }
        await sleep(340);
      } catch (e) {
        var emsg = errorText(e);
        if (/action_rate_limited/i.test(emsg) && rlErr < 6) {
          rlErr++;
          await sleep(Math.min(6000, rlErr * 1000));
          continue;
        }
        stopMsg = emsg.slice(0, 20);
        break;
      }
    }
    addLog("折扣商店（C4）完成：刷新 " + refreshes + " 次，购 " + buys + " 笔（宝石券×" + gemCnt + "，符文石×" + runeCnt + "），耗钻 " + diaUsed + "；" + (stopMsg || "结束"), "success");
    setDailyStopReason("discount_shop_buy", "停：" + (stopMsg || "完成") + "(券×" + gemCnt + " 石×" + runeCnt + ")", "#a8df9b");
  }

  async function discountShopTick() {
    if (!discountShop.enabled || discountShop.busy) return;
    discountShop.busy = true;
    var delay = 350;
    try {
      var g = window.GameGlobalYDXZ;
      var hpLv = getHpRuneLevel(g);
      if (hpLv >= 50) { stopDiscountShop("血量符文已达 " + hpLv + " 级（≥50级），不再购买宝石券与符文石"); return; }
      var ob = g && g.OpenBoxModel;
      var activity = ob && typeof ob.getActivityInfo === "function" && ob.getActivityInfo();
      var market = activity && activity.activity_market;
      var rows = g && g.Config && g.Config.KnightsActivityBlackMarketConfig;
      if (!market || !Array.isArray(market.ids) || !market.ids.length || !Array.isArray(market.records) || !rows) {
        stopDiscountShop("折扣商店数据未就绪，请先进入游戏福利页"); return;
      }
      if (!discountShop.gem && !discountShop.rune) { stopDiscountShop("未选择宝石券或符文石"); return; }
      var records = market.records.map(Number);
      var purchase = null;
      for (var i = 0; i < market.ids.length; i++) {
        var row = rows[market.ids[i]];
        if (!row) throw new Error("折扣商品配置缺失：" + market.ids[i]);
        if (records.indexOf(i + 1) >= 0) continue;
        if ((discountShop.gem && Number(row.itemId) === 10800000) ||
            (discountShop.rune && Number(row.itemId) === 10900000)) {
          purchase = { index: i + 1, row: row }; break;
        }
      }
      var cost = purchase ? Number(purchase.row.cost) : Number(g.Config.KnightsSettingConfig.BlackMarketRefreshCost);
      if (!Number.isFinite(cost) || cost < 0) throw new Error("折扣商店费用配置异常");
      if (Number(ob.getItemCountById(DIAMOND_ITEM_ID)) < cost) { stopDiscountShop("钻石不足"); return; }
      var reply;
      if (purchase) {
        reply = await gameRpc(ob, 10502, { index: purchase.index }, 12000);
        if (!rpcSucceeded(reply) || Number(reply.index) !== purchase.index) throw new Error("购买未确认：" + JSON.stringify(reply));
        if (market.records.map(Number).indexOf(purchase.index) < 0) market.records.push(purchase.index);
        discountShop.buys++;
        discountShop.buyCost += cost;
        if (Number(purchase.row.itemId) === 10800000) discountShop.gemCount += Number(purchase.row.itemCount) || 0;
        else discountShop.runeCount += Number(purchase.row.itemCount) || 0;
      } else {
        reply = await gameRpc(ob, 10503, {}, 12000);
        if (!rpcSucceeded(reply) || !Array.isArray(reply.ids) || !reply.ids.length ||
            !reply.ids.every(function (id) { return !!rows[id]; })) throw new Error("刷新未确认：" + JSON.stringify(reply));
        market.ids = reply.ids;
        market.records = [];
        discountShop.refreshes++;
        discountShop.refreshCost += cost;
        if (discountShop.refreshes % 10 === 0) addLog("折扣商店累计：" + discountShopSummary(), "success");
      }
      discountShop.errors = 0;
      try {
        var shopView = gameView("NewServerCeleShopPanel");
        if (shopView && typeof shopView.refreshUI === "function") shopView.refreshUI();
      } catch (e) {}
    } catch (e) {
      var message = errorText(e);
      if (/action_rate_limited/i.test(message) && discountShop.errors < 6) {
        discountShop.errors++;
        delay = Math.min(6000, discountShop.errors * 1000);
      } else stopDiscountShop(message);
    } finally {
      discountShop.busy = false;
      updateDiscountShopButton();
      if (discountShop.enabled) discountShop.timer = setTimeout(discountShopTick, delay);
    }
  }

  function toggleDiscountShop() {
    if(islandOnlyMode)return;
    if (discountShop.enabled) { stopDiscountShop("用户点击停止"); return; }
    if (discountShop.busy) return;
    discountShop.enabled = true;
    discountShop.errors = 0;
    updateDiscountShopButton();
    addLog("折扣商店后台已开启：购买已勾选的宝石券/符文石，买完刷新，每10次刷新统计累计；独立于主线与日常", "success");
    discountShopTick();
  }

  function itemAliases(itemId) {
    return Number(itemId) === GOLD_ITEM_ID
      ? [GOLD_ITEM_ID, GOLD_MARKET_ITEM_ID]
      : [Number(itemId)];
  }

  function lootRewardsItem(lootId, aliases, seen) {
    var g = window.GameGlobalYDXZ;
    var lootConfig = g && g.Config && g.Config.KnightsLootConfig;
    var loot = lootConfig && lootConfig[lootId];
    if (!loot || !seen) return false;
    seen[lootId] = true;
    var itemIds = (loot.weightItemId || []).concat(
      loot.randomItemId || []
    );
    if (itemIds.some(function (id) {
      return aliases.indexOf(Number(id)) >= 0;
    })) return true;
    var nested = (loot.weightLootId || []).concat(
      loot.randomLootId || []
    );
    return nested.some(function (id) {
      return !seen[id] && lootRewardsItem(id, aliases, seen);
    });
  }

  function goodsRewardsItem(goods, itemId) {
    var aliases = itemAliases(itemId);
    var lootIds = goods && goods.lootId || [];
    if (lootIds.length) {
      return lootIds.some(function (lootId) {
        return lootRewardsItem(lootId, aliases, {});
      });
    }
    return aliases.indexOf(Number(goods && goods.showAwardType)) >= 0;
  }

  function diamondShopGoods(itemId) {
    var g = window.GameGlobalYDXZ;
    var goodsConfig = g && g.Config && g.Config.KnightsShopGoodsConfig;
    if (!goodsConfig) return [];
    return Object.keys(goodsConfig).map(function (id) {
      return goodsConfig[id];
    }).filter(function (goods) {
      if (!goods || Number(goods.switch) === 0 ||
        !goodsRewardsItem(goods, itemId)) return false;
      var index = (goods.costId || []).indexOf(DIAMOND_ITEM_ID);
      return index >= 0 && Number(goods.costCount[index]) > 0;
    }).map(function (goods) {
      var index = goods.costId.indexOf(DIAMOND_ITEM_ID);
      return {
        id: Number(goods.id),
        cost: Number(goods.costCount[index]),
        limit: Number(goods.limit)
      };
    }).sort(function (left, right) {
      return right.cost - left.cost;
    });
  }

  async function buyResourceWithDiamondBudget(
    itemId, budget, label, token
  ) {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.Rpc !== "function") return false;
    var goods = diamondShopGoods(itemId);
    if (!goods.length) {
      addLog("商店中未找到" + label + "商品", "error");
      return false;
    }
    var diamonds = Number(model.getItemCountById(DIAMOND_ITEM_ID)) || 0;
    var spent = 0;
    var bought = 0;
    for (var i = 0; i < 30 && spent < budget; i++) {
      ensureRunning(token);
      var remaining = budget - spent;
      var candidate = goods.find(function (goodsItem) {
        if (goodsItem.cost > remaining || goodsItem.cost > diamonds) {
          return false;
        }
        var buyCount = 0;
        try {
          buyCount = Number(model.getBuyItemCount(goodsItem.id)) || 0;
        } catch (e) {}
        return goodsItem.limit < 0 ||
          buyCount < goodsItem.limit;
      });
      if (!candidate) break;
      var purchaseCount = Math.max(1, Math.min(
        999,
        Math.floor(remaining / candidate.cost),
        Math.floor(diamonds / candidate.cost)
      ));
      if (candidate.limit >= 0) {
        var alreadyBought = 0;
        try {
          alreadyBought =
            Number(model.getBuyItemCount(candidate.id)) || 0;
        } catch (e) {}
        purchaseCount = Math.min(
          purchaseCount,
          Math.max(0, candidate.limit - alreadyBought)
        );
      }
      if (purchaseCount <= 0) break;
      var buyReply = await gameRpc(
        model,
        10020,
        { index: candidate.id, count: purchaseCount },
        15000
      );
      if (!rpcSucceeded(buyReply)) {
        addLog(
          label + "购买失败：" +
          responseMessage(buyReply, "未知原因"),
          "warn"
        );
        break;
      }
      spent += candidate.cost * purchaseCount;
      diamonds -= candidate.cost * purchaseCount;
      bought += purchaseCount;
      addLog(
        "正在购买" + label + "：本批 " + purchaseCount +
        " 份，累计 " + bought + " 份，已花费 " +
        spent.toLocaleString() + " 钻石"
      );
      await sleep(80);
    }
    addLog(
      label + "自动购买完成：购买 " + bought +
      " 份，花费 " + spent.toLocaleString() +
      " 钻石，剩余约 " + Math.max(0, diamonds).toLocaleString(),
      bought > 0 ? "success" : "warn"
    );
    return bought > 0;
  }

  function triggerChestGrowthAsync(token, reason) {
    if (boxGrowthRunning || !running || token !== runToken) return;
    upgradeChestForStarter(token, reason).catch(function (error) {
      if (error && error.code === "STARTER_STOPPED") return;
      addLog("后台宝箱成长异常：" + errorText(error), "warn");
    });
  }

  async function upgradeChestForStarter(token, reason) {
    if (boxGrowthRunning) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.getBoxInfo !== "function" ||
      typeof model.Rpc !== "function") return false;
    var hasChestRank = !!(model.info && model.info.raidinfo);
    if (chestLevelMaxed && (!hasChestRank || chestTierMaxed)) return false;
    boxGrowthRunning = true;
    var changed = false;
    var boughtGoldOnce = false;
    var boughtSpeedOnce = false;
    var nextTierLairAt = 0;
    try {
      var growthQuiet = Date.now() - lastChestGrowthLogAt < 25000;
      if (!growthQuiet) {
        lastChestGrowthLogAt = Date.now();
        addLog("检查宝箱等级：" + (reason || "自动成长"));
      }
      for (var step = 0; step < 400; step++) {
        ensureRunning(token);
        var info = model.getBoxInfo();
        var level = Number(info.level) || 1;
        var exp = Number(info.exp) || 0;
        var upgradeTime = Number(info.upgradetime) || 0;
        var levelConfig = null;
        try { levelConfig = g.Config.KnightsChestConfig[level]; } catch (e) {}
        var nextLevelConfig = null;
        try { nextLevelConfig = g.Config.KnightsChestConfig[level + 1]; } catch (e) {}
        if (!levelConfig || !nextLevelConfig) {
          chestLevelMaxed = true;
          syncChestMaxOptionVisibility();
          if (!chestLevelMaxNoticeLogged) {
            chestLevelMaxNoticeLogged = true;
            addLog("宝箱等级已达到配置上限，后续不再重复检查", "success");
          }
          break;
        }
        var nowSeconds = Date.now() / 1000;
        if (upgradeTime > nowSeconds) {
          var needTickets = Math.max(
            1,
            Math.ceil((upgradeTime - nowSeconds) / 300)
          );
          var tickets = Number(
            model.getItemCountById(SPEED_TICKET_ITEM_ID)
          ) || 0;
          if (tickets < needTickets) {
            addLog(
              "宝箱升级暂停：加速券不足，需要 " + needTickets +
              "，现有 " + tickets,
              "warn"
            );
            if (starterOption("ys_buy_speed") && !boughtSpeedOnce) {
              boughtSpeedOnce = true;
              var speedBought = await buyResourceWithDiamondBudget(
                SPEED_TICKET_ITEM_ID,
                SPEED_PURCHASE_DIAMOND_BUDGET,
                "加速券",
                token
              );
              if (speedBought) continue;
            }
            break;
          }
          var speedReply = await gameRpc(
            model, 10005, {
              count: needTickets,
              useDiamond: false
            }
          );
          if (!rpcSucceeded(speedReply)) {
            addLog("宝箱加速失败，暂停升级", "warn");
            break;
          }
          info.upgradetime = Number(speedReply.upgradetime) || 0;
          changed = true;
          await sleep(50);
          var checkReply = await gameRpc(model, 10006, {});
          if (rpcSucceeded(checkReply)) {
            info.level = Number(checkReply.level) || info.level;
            info.exp = Number(checkReply.exp) || 0;
            info.upgradetime = Number(checkReply.upgradetime) || 0;
          }
          try { model.refreshTask(); } catch (e) {}
          continue;
        }
        var goldCosts = levelConfig.orderGoldCost || [];
        if (exp < goldCosts.length) {
          var goldCost = Number(goldCosts[exp]) || 0;
          var gold = Number(model.getItemCountById(GOLD_ITEM_ID)) || 0;
          if (goldCost <= 0 || gold < goldCost) {
            addLog(
              "宝箱升级暂停：金币不足，需要 " + goldCost +
              "，现有 " + gold,
              "warn"
            );
            if (starterOption("ys_buy_gold") && !boughtGoldOnce) {
              boughtGoldOnce = true;
              var goldBought = await buyResourceWithDiamondBudget(
                GOLD_ITEM_ID,
                GOLD_PURCHASE_DIAMOND_BUDGET,
                "金币",
                token
              );
              if (goldBought) continue;
            }
            break;
          }
          var buyReply = await gameRpc(model, 10003, {});
          if (!rpcSucceeded(buyReply)) {
            addLog("宝箱经验购买失败，暂停升级", "warn");
            break;
          }
          info.exp = Number(buyReply.exp);
          if (!Number.isFinite(info.exp)) info.exp = exp + 1;
          changed = true;
          await sleep(30);
          continue;
        }
        if (!upgradeTime) {
          var upgradeReply = await gameRpc(model, 10004, {});
          if (!rpcSucceeded(upgradeReply)) {
            addLog("宝箱升级启动失败，暂停升级", "warn");
            break;
          }
          info.upgradetime = Number(upgradeReply.upgradetime) || 0;
          changed = true;
          await sleep(30);
          continue;
        }
      }

      if (hasChestRank && !chestTierMaxed) {
        if (!growthQuiet) addLog("检查宝箱升阶");
        for (var tierStep = 0; tierStep < 30; tierStep++) {
          ensureRunning(token);
          var boxInfo = model.getBoxInfo();
          var tier = Number(boxInfo.tier) || 1;
          var tierExp = Number(boxInfo.tierExp) || 0;
          var tierUpTime = Number(boxInfo.tierUpTime) || 0;
          var rankConfig = null;
          var nextRankConfig = null;
          try { rankConfig = g.Config.KnightsChestRankConfig[tier]; } catch (e) {}
          try { nextRankConfig = g.Config.KnightsChestRankConfig[tier + 1]; } catch (e) {}
          if (!rankConfig || !nextRankConfig) {
            chestTierMaxed = true;
            if (!chestTierMaxNoticeLogged) {
              chestTierMaxNoticeLogged = true;
              addLog("宝箱升阶已达到配置上限，后续不再重复检查", "success");
            }
            break;
          }
          var pendingTasks = [];
          var pendingLairTask = null;
          var chestTaskIds = rankConfig.task || [];
          for (var taskIndex = 0;
            taskIndex < chestTaskIds.length; taskIndex++) {
            var chestTaskId = chestTaskIds[taskIndex];
            var chestTaskInfo = null;
            try {
              chestTaskInfo = model.getTask &&
                model.getTask(5, chestTaskId);
            } catch (e) {}
            if (chestTaskInfo &&
              Number(chestTaskInfo.status) === 1) {
              var chestTaskConfig = null;
              try {
                chestTaskConfig =
                  g.Config.KnightsChestTaskConfig[chestTaskId];
              } catch (e) {}
              var chestTaskType =
                Number(chestTaskConfig && chestTaskConfig.type) || 0;
              pendingTasks.push(
                chestTaskTypeLabel(chestTaskType) + " " + chestTaskId +
                "（" + (Number(chestTaskInfo.progress) || 0) + "/" +
                (Number(chestTaskConfig &&
                  chestTaskConfig.targetValue1) || 0) + "）"
              );
              var isLegendChestTask = chestTaskType === 7 ||
                /传奇角斗士/.test(translatedText(
                  chestTaskConfig && chestTaskConfig.desc, ""));
              if (isLegendChestTask && !pendingLairTask) {
                pendingLairTask = {
                  id: chestTaskId,
                  progress: Number(chestTaskInfo.progress) || 0,
                  target: Number(
                    chestTaskConfig && chestTaskConfig.targetValue1
                  ) || 0
                };
              }
            }
          }
          if (pendingTasks.length > 0) {
            if (Date.now() - lastChestPendingLogAt > 15000) {
              lastChestPendingLogAt = Date.now();
              addLog(
                "宝箱升阶暂停：升阶任务未完成[" +
                pendingTasks.join("，") + "]，继续开箱推进",
                "warn"
              );
            }
            if (pendingLairTask && !battleLayerActive() &&
              !wildBossRequestRunning && Date.now() >= nextTierLairAt &&
              !(wildBossTaskState.cooldownUntil && Date.now() < wildBossTaskState.cooldownUntil)) {
              nextTierLairAt = Date.now() + 4000;
              if (Date.now() - lastChestLairLogAt > 20000) {
                lastChestLairLogAt = Date.now();
                addLog(
                  "宝箱升阶需要击败传奇角斗士（" + pendingLairTask.progress +
                  "/" + pendingLairTask.target + "），自动挑战野外BOSS",
                  "warn"
                );
              }
              startLegendGladiatorTask({ id: pendingLairTask.id }, null);
            }
            break;
          }
          var tierNow = Date.now() / 1000;
          if (tierUpTime > tierNow) {
            var tierNeed = Math.max(
              1,
              Math.ceil((tierUpTime - tierNow) / 300)
            );
            var tierTickets = Number(
              model.getItemCountById(SPEED_TICKET_ITEM_ID)
            ) || 0;
            if (tierTickets < tierNeed) {
              addLog(
                "宝箱升阶暂停：加速券不足，需要 " + tierNeed +
                "，现有 " + tierTickets,
                "warn"
              );
              if (starterOption("ys_buy_speed") && !boughtSpeedOnce) {
                boughtSpeedOnce = true;
                var tierSpeedBought = await buyResourceWithDiamondBudget(
                  SPEED_TICKET_ITEM_ID,
                  SPEED_PURCHASE_DIAMOND_BUDGET,
                  "加速券",
                  token
                );
                if (tierSpeedBought) continue;
              }
              break;
            }
            var tierSpeedReply = await gameRpc(
              model, 10152, {
                count: tierNeed,
                useDiamond: false
              }
            );
            if (!rpcSucceeded(tierSpeedReply)) break;
            boxInfo.tierUpTime = Number(tierSpeedReply.tierUpTime) || 0;
            changed = true;
            await sleep(250);
            var tierCheck = await gameRpc(model, 10153, {});
            if (rpcSucceeded(tierCheck)) {
              boxInfo.tier = Number(tierCheck.tier) || boxInfo.tier;
              boxInfo.tierExp = Number(tierCheck.tierExp) || 0;
              boxInfo.tierUpTime = Number(tierCheck.tierUpTime) || 0;
            }
            continue;
          }
          var tierCosts = rankConfig.orderCost || [];
          if (tierExp < tierCosts.length) {
            var tierCost = Number(tierCosts[tierExp]) || 0;
            var tierCurrency = Number(
              model.getItemCountById(rankConfig.orderCostItem)
            ) || 0;
            if (tierCost <= 0 || tierCurrency < tierCost) {
              addLog(
                "宝箱升阶暂停：升阶材料不足，需要 " + tierCost +
                "，现有 " + tierCurrency,
                "warn"
              );
              if (Number(rankConfig.orderCostItem) === GOLD_ITEM_ID &&
                starterOption("ys_buy_gold") && !boughtGoldOnce) {
                boughtGoldOnce = true;
                var tierGoldBought = await buyResourceWithDiamondBudget(
                  GOLD_ITEM_ID,
                  GOLD_PURCHASE_DIAMOND_BUDGET,
                  "金币",
                  token
                );
                if (tierGoldBought) continue;
              }
              break;
            }
            var tierBuyReply = await gameRpc(model, 10150, {});
            if (!rpcSucceeded(tierBuyReply)) break;
            boxInfo.tierExp = Number(tierBuyReply.tierExp);
            if (!Number.isFinite(boxInfo.tierExp)) boxInfo.tierExp = tierExp + 1;
            changed = true;
            await sleep(150);
            continue;
          }
          if (!tierUpTime) {
            var tierStartReply = await gameRpc(model, 10151, {});
            if (!rpcSucceeded(tierStartReply)) break;
            boxInfo.tierUpTime = Number(tierStartReply.tierUpTime) || 0;
            changed = true;
            await sleep(150);
          }
        }
      }
      if (changed) {
        addLog("本次宝箱成长处理完成", "success");
      }
      return changed;
    } catch (error) {
      if (error && error.code === "STARTER_STOPPED") throw error;
      addLog("宝箱成长异常：" + errorText(error), "warn");
      return changed;
    } finally {
      boxGrowthRunning = false;
    }
  }

  function refreshComparePower(model) {
    try {
      if (typeof model.addBoxlistComparePower === "function") {
        model.addBoxlistComparePower();
      }
    } catch (e) {}
  }

  function equipmentTokenAlive(token) {
    if(token===undefined)return true;
    if(typeof token==="string")return dailyTaskStillAlive(token);
    try{ensureRunning(token);return true;}catch(e){return false;}
  }
  var equipmentWearTickets={};
  function equipKeptItem(model,equip,part,previous) {
    return new Promise(function(resolve){
      var settled=false,info=model.info,key=String(equip.uid),ticket=equipmentWearTickets[key];
      if(!ticket||ticket.info!==info){
        var payload={uid:Number(equip.uid),assistantAck:1,requestId:"starter-wear-"+Date.now()+"-"+Math.random().toString(36).slice(2)};
        var slot=model.__equipmentCraftInheritanceSlots&&model.__equipmentCraftInheritanceSlots[part];
        if(!(model.__equipmentCraftInheritanceDirty&&model.__equipmentCraftInheritanceDirty[part])&&slot&&Number.isFinite(Number(slot.slotVersion)))payload.craftSlotVersion=Number(slot.slotVersion);
        ticket=equipmentWearTickets[key]={info:info,payload:payload};
      }
      var timer=setTimeout(function(){finish(false);},12000);
      function finish(ok){if(settled)return;settled=true;clearTimeout(timer);resolve(ok);}
      try{model.Rpc(10001,ticket.payload,function(reply){
        if(settled||model.info!==info)return;
        if(!reply||(reply.result!=null&&Number(reply.result)!==0)){finish(false);return;}
        try{
        var raw=reply.equip,authoritative=!!raw;
        if(!raw){if(window.EquipmentCraft){addParallelLog("chest","换装未返回完整装备信息，保留待处理装备，不出售","warn");finish(false);return;}raw=equip;}
        if(Number(raw.uid)!==Number(equip.uid)||!Array.isArray(raw.attrs)||(raw.type!=null&&Number(raw.type)!==Number(part))){finish(false);return;}
        var old=authoritative?(reply.previous||null):previous,inheritance=reply.craftInheritance;
        if(inheritance&&Number(inheritance.slot)!==Number(part)){finish(false);return;}
        var slots=model.__equipmentCraftInheritanceSlots||(model.__equipmentCraftInheritanceSlots={}),last=slots[part];
        if(inheritance&&last&&(Number(inheritance.slotVersion)<Number(last.slotVersion)||(Number(inheritance.slotVersion)===Number(last.slotVersion)&&last._equippedUid!=null&&Number(last._equippedUid)!==Number(raw.uid)))){finish(false);return;}
        raw=JSON.parse(JSON.stringify(raw));delete raw.comparePower;
        if(authoritative){raw.craftProtected=!!raw.craftProtected;raw.__equipmentCraftProtected=!!raw.craftProtected;}
        model.updateEquipByPart(part,raw);
        var worn=model.getEquipByPart&&model.getEquipByPart(part),proto=worn&&(worn.getProtoData?worn.getProtoData():worn._protoData||worn);
        if(authoritative&&worn){worn.__equipmentCraftProtected=!!raw.craftProtected;if(proto){proto.craftProtected=!!raw.craftProtected;proto.__equipmentCraftProtected=!!raw.craftProtected;}}
        if(authoritative&&info&&info.equipinfo&&Array.isArray(info.equipinfo.equiplist)){
          var equipped=info.equipinfo.equiplist,found=false;for(var i=0;i<equipped.length;i++)if(Number(equipped[i].type)===Number(part)){equipped[i]=raw;found=true;break;}if(!found)equipped.push(raw);
        }
        var open=model.getOpenList()||[];
        for(var j=open.length-1;j>=0;j--)if(Number(open[j].uid)===Number(equip.uid)||(old&&Number(open[j].uid)===Number(old.uid)))open.splice(j,1);
        if(old){var oldRaw=JSON.parse(JSON.stringify(old.getProtoData?old.getProtoData():old));if(authoritative){oldRaw.craftProtected=!!oldRaw.craftProtected;oldRaw.__equipmentCraftProtected=!!oldRaw.craftProtected;}delete oldRaw.comparePower;open.push(oldRaw);}
        if(inheritance){slots[part]=Object.assign({},inheritance,{_equippedUid:Number(raw.uid)});if(model.__equipmentCraftInheritanceDirty)delete model.__equipmentCraftInheritanceDirty[part];}
        delete equipmentWearTickets[key];delete keptEquipmentUids[equip.uid];model.attrCachePower=0;
        try{model.refreshTask();var g=window.GameGlobalYDXZ;g.MessageCenter.ins().dispatch(16);g.MessageCenter.ins().dispatch(18);g.MessageCenter.ins().dispatch(25);}catch(e){}
        finish(true);
        }catch(error){addParallelLog("chest","换装数据同步失败："+errorText(error),"warn");finish(false);}
      },function(){finish(false);});}catch(e){finish(false);}
    });
  }

  async function keepHighPowerEquipment(token) {
    if (keepEquipRunning) return 0;
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.getOpenList !== "function") return 0;
    keepEquipRunning = true;
    var equippedCount = 0;
    try {
      refreshComparePower(model);
      var list = model.getOpenList() || [];
      if (!list.length) return 0;
      var bestByPart = {};
      list.forEach(function (equip) {
        if (!equip || Number(equip.uid) <= 0) return;
        var comparePower = Number(equip.comparePower);
        if (!Number.isFinite(comparePower) || comparePower <= 0) return;
        var itemConfig = null;
        try {
          itemConfig = g.Config.KnightsItemConfig[equip.id];
        } catch (e) {}
        if (!itemConfig) return;
        var part = Number(itemConfig.subtype) || 0;
        if (part < 1 || part > 12) return;
        var quality = Number(itemConfig.quality) || 0;
        var currentEquip = previousOf(model, part);
        var currentCfg = currentEquip && g.Config.KnightsItemConfig[currentEquip.id];
        var currentQuality = Number(currentCfg && currentCfg.quality) || 0;

        var lv = Number(equip.lv) || 0;
        var score = comparePower;
        var current = bestByPart[part];
        if (!current || score > current.score) {
          bestByPart[part] = {
            equip: equip, part: part, quality: quality, lv: lv,
            score: score, comparePower: comparePower
          };
        }
      });
      var parts = Object.keys(bestByPart);
      for (var index = 0; index < parts.length; index++) {
        if(!equipmentTokenAlive(token))return equippedCount;
        var best = bestByPart[parts[index]];
        var equip = best.equip;
        var stillOpen = false;
        var openNow = model.getOpenList() || [];
        for (var oi = 0; oi < openNow.length; oi++) {
          if (Number(openNow[oi].uid) === Number(equip.uid)) {
            stillOpen = true;
            break;
          }
        }
        if (!stillOpen) continue;
        var label = "UID " + equip.uid + "（品质 " + best.quality +
          "，等级 " + best.lv + "，战力 +" + best.comparePower + "）";
        var curPrev = previousOf(model, best.part);
        if (curPrev && lockedEquipParts[best.part]) {
          delete lockedEquipParts[best.part];
        }
        if (lockedEquipParts[best.part]) {
          keptEquipmentUids[equip.uid] = true;
          addParallelLog("chest",
            "保留高战力装备 部位 " + best.part + " " + label +
            "，该部位未解锁，留在背包", "success");
          continue;
        }
        var worn = await equipKeptItem(model, equip, best.part, curPrev);
        if (worn) {
          equippedCount++;
          addParallelLog("chest",
            "已穿戴高战力装备 部位 " + best.part + " " + label,
            "success");
        } else if (!curPrev) {
          lockedEquipParts[best.part] = true;
          keptEquipmentUids[equip.uid] = true;
          addParallelLog("chest",
            "保留高战力装备 部位 " + best.part + " " + label +
            "，该部位暂不可穿戴", "success");
        } else {
          addParallelLog("chest",
            "穿戴高战力装备 部位 " + best.part + " 暂未生效，稍后重试（不锁定该部位）",
            "warn");
        }
        await sleep(50);
      }
      if (equippedCount > 0) refreshComparePower(model);
    } catch (error) {
      if (error && error.code === "STARTER_STOPPED") throw error;
      addParallelLog("chest",
        "保留高战力装备异常：" + errorText(error), "warn");
    } finally {
      keepEquipRunning = false;
    }
    return equippedCount;
  }

  function findMissingSupremeInOpenList(g, model) {
    if (!g || !model || allEquippedSupreme(g)) return [];
    var list = [];
    try { list = model.getOpenList() || []; } catch (e) {}
    if (!list.length) return [];
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var bestByPart = {};
    for (var i = 0; i < list.length; i++) {
      var equip = list[i];
      if (!equip || Number(equip.uid) <= 0) continue;
      var cfg = itemTable[equip.id];
      if (!cfg) continue;
      var quality = Number(cfg.quality) || 0;
      if (quality < EQUIP_SUPREME_QUALITY) continue;
      var part = Number(cfg.subtype) || 0;
      if (part < 1 || part > 12 || lockedEquipParts[part]) continue;
      var cur = previousOf(model, part);
      var curCfg = cur && itemTable[cur.id];
      if (curCfg && Number(curCfg.quality) >= EQUIP_SUPREME_QUALITY) continue;
      var lv = Number(equip.lv) || 0;
      var prev = bestByPart[part];
      if (!prev || quality > prev.quality ||
        (quality === prev.quality && lv > prev.lv)) {
        bestByPart[part] = { equip: equip, part: part, quality: quality, lv: lv };
      }
    }
    return Object.keys(bestByPart).map(function (p) { return bestByPart[p]; });
  }

  async function equipMissingSupremeInOpenList(token) {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    var targets = findMissingSupremeInOpenList(g, model);
    if (!targets.length || keepEquipRunning) return 0;
    keepEquipRunning = true;
    var wornCount = 0;
    try {
      for (var i = 0; i < targets.length; i++) {
        if (token !== undefined) ensureRunning(token);
        var item = targets[i];
        var ok = await equipKeptItem(model, item.equip, item.part, previousOf(model, item.part));
        if (ok) {
          wornCount++;
          addParallelLog("chest",
            "极速开箱凑齐至尊：自动穿戴部位 " + item.part + "（品质 " +
            item.quality + "，等级 " + item.lv + "，UID " + item.equip.uid + "）",
            "success");
        } else {
          lockedEquipParts[item.part] = true;
        }
        await sleep(30);
      }
      if (wornCount > 0 && allEquippedSupreme(g)) {
        addLog("12 件至尊装备已全部凑齐！后续极速开箱直接全卖", "success");
      }
    } finally {
      keepEquipRunning = false;
    }
    return wornCount;
  }

  function previousOf(model, part) {
    var previous = null;
    try { previous = model.getEquipByPart(part); } catch (e) {}
    return previous;
  }

  var nextSlowChestAt=0;
  function openTaskChest(task, config, force, independent) {
    if(!fastOpenEnabled()&&(Date.now()<nextSlowChestAt||sellRequestRunning||keepEquipRunning))return false;
    if(window.__ydChestExchange)return false;
    if (chestRequestRunning) return false;
    if (!force && !isOpenBoxTask(task, config)) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.Rpc !== "function") {
      if (lastChestFailure !== "missing") {
        lastChestFailure = "missing";
        addParallelLog("chest",
          "未找到网页版开箱接口 OpenBoxModel.Rpc，已停止重复无效点击",
          "error"
        );
      }
      return false;
    }
    var stock = 0;
    try {
      stock = Number(model.getItemCountById(OPEN_BOX_ITEM_ID)) || 0;
    } catch (e) {}
    if (stock <= 0) {
      if (lastChestFailure !== "empty") {
        lastChestFailure = "empty";
        addParallelLog("chest", "宝箱库存为 0，等待游戏同步", "warn");
      }
      return false;
    }
    var openList = [];
    try {
      if (typeof model.getOpenList === "function") {
        openList = model.getOpenList() || [];
      }
    } catch (e) {}
    if (openList.length > 0) {
      if (lastChestFailure !== "openlist") {
        lastChestFailure = "openlist";
        addParallelLog("chest",
          "宝箱里还有 " + openList.length +
          " 件装备未处理，先保留/出售再继续开箱",
          "warn"
        );
      }
      return false;
    }
    var capacity = 1;
    var boxTier = 1;
    try {
      boxTier = Number(model.getBoxTier()) || 1;
      capacity = Number(model.getChestCount(boxTier)) || 1;
    } catch (e) {}
    if (capacity < 1) capacity = 1;
    if (boxTier > lastKnownBoxTier) {
      lastKnownBoxTier = boxTier;
      chestBatchCap = 50;
    }
    var openCount = 1;
    if (force) {
      var targetBatch = currentChestOpenStrategy() === "equip"
        ? capacity
        : Math.max(capacity, chestBatchCap);
      openCount = Math.max(1, Math.min(stock, targetBatch));
    } else {
      var remaining = 1;
      var target = Number(config && config.targetValue1) || 0;
      if (target > 0) {
        remaining = Math.max(
          1,
          target - (Number(task && task.progress) || 0)
        );
      }
      openCount = Math.max(1, Math.min(stock, remaining, capacity));
    }
    lastChestFailure = "";
    if(!fastOpenEnabled()){openCount=Math.min(openCount,capacity);nextSlowChestAt=Date.now()+2000;}
    chestRequestRunning = true;
    var requestRunToken = independent ? parallelChest.runToken : runToken;
    var requestStillActive = function () {
      return independent ? parallelChestEnabled() :
        (running && requestRunToken === runToken);
    };
    var openLogNow = Date.now();
    var verboseChestLog = openLogNow - lastChestOpenLogAt > 2500;
    if (verboseChestLog) {
      lastChestOpenLogAt = openLogNow;
      addParallelLog("chest",
        "自动开启 " + openCount + " 个宝箱（库存 " +
        stock + "，单次上限 " + capacity + "）"
      );
    }
    closeStartupPopups();
    setTimeout(function () {
      if (!requestStillActive()) {
        chestRequestRunning = false;
        return;
      }
      var settled = false;
      var timeout = setTimeout(function () {
        if (settled) return;
        settled = true;
        chestRequestRunning = false;
        addParallelLog("chest", "开启宝箱请求超时，将重新尝试", "warn");
      }, 8000);
      try {
        model.Rpc(10000, { count: openCount }, function (reply) {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          chestRequestRunning = false;
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            var openFailMsg = responseMessage(reply, "result=" + reply.result);
            var stockAfterFail = stock;
            try { stockAfterFail = Number(model.getItemCountById(OPEN_BOX_ITEM_ID)) || stock; } catch (e) {}
            if (Number(reply.result) === 1 && stockAfterFail >= stock && openCount > capacity) {
              var nextCap = stepDownChestBatchCap(openCount, capacity);
              addParallelLog("chest",
                "服务端拒绝单次开启 " + openCount + " 箱（result=1），自动降级为 " + nextCap + " 箱", "warn");
            } else {
              fastChestThrottle.okStreak = 0;
              fastChestThrottle.count += 1;
              var retryAfter = Number(reply.retryAfterMs || reply.retryAfter || 0) || 0;
              fastChestThrottle.extraMs = Math.min(
                500,
                Math.max((fastChestThrottle.extraMs || 0) + 50, retryAfter)
              );
              addParallelStat("chest", "rateLimits", 1);
              var rlText = "开箱触发限频/拒绝（第 " + fastChestThrottle.count +
                " 次，原因：" + openFailMsg +
                (retryAfter > 0 ? "，服务端建议等待 " + retryAfter + "ms" : "") +
                "），单轮间隔调整为 " + starterChestGapMs() + "ms（额外 +" +
                fastChestThrottle.extraMs + "ms）";
              addParallelLog("chest", rlText, "warn");
              addLog(rlText, "warn");
            }
          } else {
            if (fastChestThrottle.extraMs > 0) {
              fastChestThrottle.okStreak += 1;
              if (fastChestThrottle.okStreak >= 5) {
                fastChestThrottle.okStreak = 0;
                fastChestThrottle.extraMs = Math.max(0, fastChestThrottle.extraMs - 5);
                if (fastChestThrottle.extraMs === 0) {
                  addParallelLog("chest",
                    "开箱限频退避已完全恢复满速（当前间隔 " + starterChestGapMs() + "ms）",
                    "success");
                }
              }
            }
            addParallelStat("chest", "operations", 1);
            addParallelStat("chest", "items", openCount);
            if (verboseChestLog) {
              addParallelLog("chest",
                "宝箱已开启 " + openCount + " 个，等待主线进度更新",
                "success"
              );
            }
          }
          var fastPost = fastOpenEnabled();
          setTimeout(function () {
            if (!requestStillActive()) return;
            if (!fastPost) closeStartupPopups();
            var strategy = currentChestOpenStrategy();
            // 穿戴装备主线（如 #1003）：绝不自动出售刚开出的装备，交给 equipTaskItems 优先穿戴
            if (strategy === "equip") {
              chestNeedsAutoSell = false;
              return;
            }
            chestNeedsAutoSell = true;
            if (strategy === "fast") {
              // 新号身上装备未满 12 件时先穿戴高战力装备，避免极速开箱把装备全卖光导致裸奔
              if (equippedCountAtQuality(model, 1) < 12) {
                keepHighPowerEquipment(requestRunToken).then(function () {
                  if (!sellRequestRunning && currentChestOpenStrategy() === "fast") {
                    autoSellOpenList(requestRunToken, true, true).catch(function () {});
                  }
                }).catch(function () {});
                return;
              }
              // 尚未凑齐 12 件至尊时，纯内存扫描是否开出了缺口部位的至尊；凑齐后直接全卖不替换
              if (findMissingSupremeInOpenList(g, model).length > 0) {
                equipMissingSupremeInOpenList(requestRunToken).then(function () {
                  if (!sellRequestRunning && currentChestOpenStrategy() === "fast") {
                    autoSellOpenList(requestRunToken, true, true).catch(function () {});
                  }
                }).catch(function () {});
                return;
              }
              if (!sellRequestRunning) {
                autoSellOpenList(requestRunToken, true, true).catch(
                  function () {}
                );
              }
              return;
            }
            keepHighPowerEquipment(runToken);
          }, fastPost ? 0 : 200);
        });
      } catch (error) {
        settled = true;
        clearTimeout(timeout);
        chestRequestRunning = false;
        addParallelLog("chest",
          "开启宝箱请求异常：" + errorText(error), "error");
      }
    }, fastOpenEnabled() ? 0 : 150);
    return true;
  }

  function isJewelTask(task, config) {
    if (!task) return false;
    var type = config ? Number(config.type) || 0 : 0;
    if (type === 12 || type === 13 || type === 15) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /宝石/.test(description);
  }

  function isLairBossTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 111) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /洞穴探宝/.test(description);
  }

  function isTowerTask(task, config) {
    if (!task) return false;
    if (Number(config && config.type) === 114) return false;
    if (config && Number(config.type) === 51) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /魔塔|试炼塔/.test(description);
  }

  function isMythicTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 25) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /抽取.*符文|符文.*抽取/.test(description);
  }

  var mythicTaskState = {
    nextAt: 0,
    nextLogAt: 0,
    running: false,
    attempts: 0,
    drain: false
  };
  var mythicParallel = {
    enabled: false,
    timer: null,
    draws: 0,
    lastLogAt: 0
  };
  var mythicRuneUpgradeState = {
    active: false,
    running: false,
    done: false,
    nextAt: 0
  };
  var MYTHIC_FRAGMENT_ITEM_ID = 10900000;
  var MYTHIC_UNIVERSAL_ITEM_ID = 11800000;
  var HEALTH_RUNE_MAP_ID = 12;
  var HEALTH_RUNE_ITEM_ID = 21408012;
  var MYTHIC_DRAW_COST = 10;
  var MYTHIC_TEN_DRAW_COUNT = 10;

  function startMythicTask(task, config, token, parallelMode) {
    var now = Date.now();
    if (mythicTaskState.running || now < mythicTaskState.nextAt) return false;
    mythicTaskState.drain = !parallelMode && !mythicParallel.enabled;
    var g = window.GameGlobalYDXZ;
    var model = g && g.MythicModel;
    if (!model || typeof model.Rpc !== "function") {
      if (now >= mythicTaskState.nextLogAt) {
        mythicTaskState.nextLogAt = now + 15000;
        addParallelLog("rune",
          "暂未找到符文抽取接口，等待游戏界面加载完成", "warn");
      }
      mythicTaskState.nextAt = now + 4000;
      return false;
    }
    var have = 0;
    try {
      have = Number(g.OpenBoxModel.getItemCountById(
        MYTHIC_FRAGMENT_ITEM_ID
      )) || 0;
    } catch (e) {}
    if (have < MYTHIC_DRAW_COST) {
      mythicTaskState.drain = false;
      if (now >= mythicTaskState.nextLogAt) {
        mythicTaskState.nextLogAt = now + 20000;
        addParallelLog("rune",
          "符文抽取暂停：符文碎片需要 " + MYTHIC_DRAW_COST +
          "，现有 " + have + "，先继续开箱攒碎片", "warn");
      }
      mythicTaskState.nextAt = now + 4000;
      return false;
    }
    var drawCount = have >= MYTHIC_DRAW_COST * MYTHIC_TEN_DRAW_COUNT ?
      MYTHIC_TEN_DRAW_COUNT : 1;
    var totalCost = MYTHIC_DRAW_COST * drawCount;
    mythicTaskState.running = true;
    mythicTaskState.attempts += 1;
    addParallelLog("rune",
      "抽取符文：" + (drawCount === MYTHIC_TEN_DRAW_COUNT ?
        "优先 10 连" : "单抽") + "，消耗 " + totalCost +
        " 个符文碎片（现有 " + have + "）");
    if (!parallelMode) {
      setStatus("正在执行主线：" + mainTaskSummary(task));
    }
    gameRpc(model, 10801, {
      ad: false,
      count: drawCount
    }, 15000).then(function (reply) {
      mythicTaskState.running = false;
      if (!rpcSucceeded(reply)) {
        addParallelLog("rune",
          "符文抽取失败：" +
          responseMessage(reply, "未知原因"), "warn");
        mythicTaskState.nextAt = Date.now() + 5000;
        return;
      }
      try {
        var mapConfig = g.Config.KnightsMythicsMapConfig || {};
        var draws = reply && reply.draws;
        if (Array.isArray(draws) && Array.isArray(model.mythicJackpotInfos)) {
          for (var drawIndex = 0; drawIndex < draws.length; drawIndex++) {
            var drawMapId = draws[drawIndex];
            var drawConfig = mapConfig[drawMapId];
            if (!drawConfig || !(Number(drawConfig.itemID) > 0)) continue;
            for (var bonusIndex = 0;
              bonusIndex < model.mythicJackpotInfos.length; bonusIndex++) {
              var bonusItem = model.mythicJackpotInfos[bonusIndex];
              if (bonusItem.mapId === drawMapId) {
                bonusItem.fragments =
                  (Number(bonusItem.fragments) || 0) + 1;
                break;
              }
            }
          }
          if (typeof model.updateMytnicRecord === "function") {
            model.updateMytnicRecord(draws);
          }
        }
      } catch (e) {}
      addParallelStat("rune", "operations", 1);
      addParallelStat("rune", "draws", drawCount);
      addParallelLog("rune", "符文抽取完成", "success");
      if (parallelMode) mythicParallel.draws += 1;
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      mythicTaskState.nextAt = Date.now() + (parallelMode ? 120 : 2500);
    }).catch(function (error) {
      mythicTaskState.running = false;
      mythicTaskState.nextAt = Date.now() + (parallelMode ? 2500 : 6000);
      addParallelLog("rune",
        "符文抽取请求异常：" + errorText(error), "error");
    });
    return true;
  }

  function mythicParallelTick() {
    if (!mythicParallel.enabled) return;
    var delay = 700;
    var g = window.GameGlobalYDXZ;
    var model = g && g.MythicModel;
    if (!model || typeof model.Rpc !== "function") {
      delay = 3000;
    } else {
      var have = 0;
      try {
        have = Number(g.OpenBoxModel.getItemCountById(
          MYTHIC_FRAGMENT_ITEM_ID
        )) || 0;
      } catch (e) {}
      if (have >= MYTHIC_DRAW_COST) {
        startMythicTask(null, null, runToken, true);
        delay = 150;
      } else {
        if (!mythicTaskState.running) {
          if (!mythicRuneUpgradeState.active &&
            !mythicRuneUpgradeState.done) {
            mythicRuneUpgradeState.active = true;
            addParallelLog("rune",
              "符文抽取结束，开始激活并升级生命符文", "success");
          }
          if (mythicRuneUpgradeState.active &&
            !mythicRuneUpgradeState.done &&
            Date.now() >= mythicRuneUpgradeState.nextAt) {
            mythicHealthRuneStep();
            delay = 350;
          }
        }
        if (mythicRuneUpgradeState.done) delay = 3000;
      }
    }
    if (mythicParallel.enabled) {
      mythicParallel.timer = setTimeout(mythicParallelTick, delay);
    }
  }

  function updateMythicParallelButton() {
    if (!panel) return;
    var button = panel.querySelector("#ys_mythic_toggle");
    if (!button) return;
    button.textContent = mythicParallel.enabled ?
      "符文连抽：开启（后台并行）" : "符文连抽：关闭";
    button.style.background = mythicParallel.enabled ? "#245d67" : "#303a32";
    button.style.borderColor = mythicParallel.enabled ? "#63c6d8" : "#718277";
  }

  function startMythicParallelLoop() {
    if(islandOnlyMode)return;
    if (mythicParallel.enabled) return;
    mythicParallel.enabled = true;
    mythicTaskState.nextAt = 0;
    mythicRuneUpgradeState.active = false;
    mythicRuneUpgradeState.running = false;
    mythicRuneUpgradeState.done = false;
    mythicRuneUpgradeState.nextAt = 0;
    updateMythicParallelButton();
    addParallelLog("rune",
      "符文后台连抽已开启：优先 10 连，独立于主线", "success");
    clearTimeout(mythicParallel.timer);
    mythicParallel.timer = setTimeout(mythicParallelTick, 200);
  }

  function stopMythicParallelLoop() {
    if (!mythicParallel.enabled) return;
    mythicParallel.enabled = false;
    clearTimeout(mythicParallel.timer);
    mythicParallel.timer = null;
    mythicTaskState.drain = false;
    updateMythicParallelButton();
    addParallelLog("rune",
      "符文后台连抽已关闭，本次共完成 " +
      mythicParallel.draws + " 次抽取", "warn");
  }

  function mythicFragmentsAvailable() {
    var g = window.GameGlobalYDXZ;
    if (!g || !g.OpenBoxModel) return 0;
    try {
      return Number(g.OpenBoxModel.getItemCountById(
        MYTHIC_FRAGMENT_ITEM_ID
      )) || 0;
    } catch (e) {
      return 0;
    }
  }

  function autoStartMythicParallelIfPossible(reason) {
    if (mythicParallel.enabled) return true;
    var g = window.GameGlobalYDXZ;
    if (!g || !g.MythicModel || typeof g.MythicModel.Rpc !== "function") {
      return false;
    }
    var have = mythicFragmentsAvailable();
    if (have < MYTHIC_DRAW_COST) return false;
    mythicTaskState.nextAt = 0;
    startMythicParallelLoop();
    addParallelLog("rune",
      "符文启动探测成功：现有碎片 " + have +
      "，已自动开启后台连抽" + (reason ? "（" + reason + "）" : ""),
      "success");
    return true;
  }

  function healthRuneEntry(model) {
    var list = model && model.mythicJackpotInfos;
    if (!Array.isArray(list)) return null;
    for (var i = 0; i < list.length; i++) {
      if (Number(list[i].mapId) === HEALTH_RUNE_MAP_ID) return list[i];
    }
    return null;
  }

  function mythicUniversalFragments() {
    var g = window.GameGlobalYDXZ;
    try {
      return Number(g.OpenBoxModel.getItemCountById(
        MYTHIC_UNIVERSAL_ITEM_ID
      )) || 0;
    } catch (e) {
      return 0;
    }
  }

  function finishHealthRuneUpgrade(message, level) {
    mythicRuneUpgradeState.running = false;
    mythicRuneUpgradeState.active = false;
    mythicRuneUpgradeState.done = true;
    if (message) {
      addParallelLog("rune", message, level || "warn");
    }
    addParallelLog("rune", "符文抽取与生命符文升级流程结束", "success");
    stopMythicParallelLoop();
  }

  function mythicHealthRuneStep() {
    if (mythicRuneUpgradeState.running ||
      mythicRuneUpgradeState.done) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.MythicModel;
    if (!model || typeof model.Rpc !== "function") {
      mythicRuneUpgradeState.nextAt = Date.now() + 3000;
      return false;
    }
    var entry = healthRuneEntry(model);
    if (!entry) {
      finishHealthRuneUpgrade("未找到生命符文数据，停止升级", "error");
      return false;
    }
    var itemId = Number(
      g.Config.KnightsMythicsMapConfig[HEALTH_RUNE_MAP_ID] &&
      g.Config.KnightsMythicsMapConfig[HEALTH_RUNE_MAP_ID].itemID
    ) || HEALTH_RUNE_ITEM_ID;
    var level = Number(entry.level) || 0;
    var specific = Number(entry.fragments) || 0;
    var universal = mythicUniversalFragments();
    var nextAttr = null;
    try { nextAttr = model.getAttrs(entry, true); } catch (e) {}
    var cost = 0;
    try { cost = Number(model.getLvUpCost(entry)) || 0; } catch (e) {}
    if (!nextAttr || cost <= 0) {
      const token=runToken;
      if(loadDailySelection().camp_war)prepareCampRune(g,()=>dailyTaskStillAlive(token),false).catch(e=>addLog(errorText(e),"warn"));
      finishHealthRuneUpgrade(
        "生命符文已满级，结束生命升级",
        "success"
      );
      return false;
    }
    var canActivate = level > 0 || specific >= cost;
    if (level === 0 && !canActivate) {
      finishHealthRuneUpgrade(
        "生命符文专属碎片不足，无法激活（现有 " + specific +
        "/" + cost + "），万能碎片不用于首次激活",
        "warn"
      );
      return false;
    }
    if (level > 0 && specific + universal < cost) {
      finishHealthRuneUpgrade(
        "生命符文升级结束：Lv." + level + "，升级需要 " + cost +
        "，专属碎片 " + specific + "，万能碎片 " + universal,
        "warn"
      );
      return false;
    }
    mythicRuneUpgradeState.running = true;
    mythicRuneUpgradeState.nextAt = Date.now() + 350;
    if (level === 0) {
      addParallelLog("rune", "激活生命符文：Lv.0 → Lv.1", "success");
    } else {
      addParallelLog("rune",
        "升级生命符文：Lv." + level + " → Lv." + (level + 1) +
        "，专属碎片 " + specific + "，万能碎片 " + universal, "info");
    }
    gameRpc(model, 10802, { id: itemId }, 15000).then(function (reply) {
      mythicRuneUpgradeState.running = false;
      if (!rpcSucceeded(reply)) {
        finishHealthRuneUpgrade(
          "生命符文升级失败：" +
          responseMessage(reply, "未知原因"),
          "error"
        );
        return;
      }
      if (Number.isFinite(Number(reply && reply.level))) {
        entry.level = Number(reply.level);
      } else {
        entry.level = level + 1;
      }
      if (Number.isFinite(Number(reply && reply.fragments))) {
        entry.fragments = Number(reply.fragments);
      } else {
        entry.fragments = Math.max(0, specific - Math.min(specific, cost));
      }
      mythicRuneUpgradeState.nextAt = Date.now() + 350;
      if (entry.level > 0 && Number(model.mythicInfo && model.mythicInfo.equipId) !== itemId) {
        gameRpc(model, 10803, { id: itemId }, 15000).then(function (switchReply) {
          if (rpcSucceeded(switchReply)) {
            if (model.mythicInfo) model.mythicInfo.equipId = itemId;
            model.drawMythicInfo = entry;
            addParallelLog("rune", "生命符文已装备", "success");
          } else {
            addParallelLog("rune",
              "生命符文装备失败：" +
              responseMessage(switchReply, "未知原因"), "warn");
          }
          mythicRuneUpgradeState.nextAt = Date.now() + 350;
        }).catch(function (error) {
          addParallelLog("rune",
            "生命符文装备请求异常：" + errorText(error), "error");
          mythicRuneUpgradeState.nextAt = Date.now() + 1000;
        });
      }
    }).catch(function (error) {
      finishHealthRuneUpgrade(
        "生命符文升级请求异常：" + errorText(error),
        "error"
      );
    });
    return true;
  }

  function featureButtonText(button, label, enabled) {
    if (!button) return;
    button.textContent = label + "：" + (enabled ? "开启" : "关闭");
    button.style.background = enabled ? "#245d67" : "#303a32";
    button.style.borderColor = enabled ? "#63c6d8" : "#718277";
  }

  function updateRedeemActionButton() {
    if (!panel) return;
    var button = panel.querySelector("#ys_redeem_action");
    if (!button) return;
    var active = !!redeemIndependentRunning;
    button.textContent = active ?
      "并行领取兑换码：领取中" : "并行领取兑换码：关闭";
    button.style.background = active ? "#245d67" : "#303a32";
    button.style.borderColor = active ? "#63c6d8" : "#718277";
  }

  function isChestMaxLevelNow() {
    if (chestLevelMaxed) return true;
    try {
      var g = window.GameGlobalYDXZ;
      var model = g && g.OpenBoxModel;
      if (!model || typeof model.getBoxInfo !== "function") return false;
      var info = model.getBoxInfo();
      var lv = Number(info && info.level) || 0;
      if (lv <= 0) return false;
      var cfg = g.Config && g.Config.KnightsChestConfig;
      if (cfg && cfg[lv] && !cfg[lv + 1]) {
        chestLevelMaxed = true;
        return true;
      }
    } catch (e) {}
    return false;
  }

  var lastAuthWasNewRegister = false;

  function syncChestMaxOptionVisibility() {
    if (!panel || !isChestMaxLevelNow()) return;
    ["#ys_buy_gold", "#ys_buy_speed"].forEach(function (sel) {
      var input = panel.querySelector(sel);
      if (!input) return;
      input.checked = false;
      if (input.parentElement) input.parentElement.style.display = "none";
    });
    var cfgCard = panel.querySelector("#ys_starter_cfg_card");
    if (cfgCard) cfgCard.style.display = "none";
  }

  function updateFeatureButtons() {
    if (!panel) return;
    var fast = starterOption("ys_fast_open");
    var parallel = starterOption("ys_parallel_open");
    updateRedeemActionButton();
    featureButtonText(
      panel.querySelector("#ys_fast_toggle"),
      "极速开箱",
      fast
    );
    featureButtonText(
      panel.querySelector("#ys_parallel_toggle"),
      "自动开箱",
      parallel
    );
    var speedBtn = panel.querySelector("#ys_speed_toggle");
    if (speedBtn) {
      speedBtn.style.display=fast?"":"none";
      speedBtn.textContent = "开箱倍速：" + starterChestSpeed + "x";
    }
    updateMythicParallelButton();
  }

  function cycleChestSpeedButton() {
    var idx = CHEST_SPEEDS.indexOf(starterChestSpeed);
    starterChestSpeed = CHEST_SPEEDS[(idx + 1) % CHEST_SPEEDS.length];
    try { window.localStorage.setItem(CHEST_SPEED_KEY, String(starterChestSpeed)); } catch (e) {}
    updateFeatureButtons();
    syncChestMaxOptionVisibility();
    addParallelLog("chest",
      "开箱倍速已切换为 " + starterChestSpeed + "x（出售批量 " +
      starterChestProfile().sellBatch + "，间隔约 " + starterChestGapMs() + "ms）",
      "success");
  }

  function toggleFastOpenButton() {
    if (!panel) return;
    var input = panel.querySelector("#ys_fast_open");
    if (!input) return;
    input.checked = !input.checked;
    updateFeatureButtons();
    syncChestMaxOptionVisibility();
    addParallelLog("chest",
      "极速开箱已" + (input.checked ? "开启" : "关闭"),
      input.checked ? "success" : "warn");
  }

  function toggleParallelOpenButton() {
    if (!panel) return;
    var input = panel.querySelector("#ys_parallel_open");
    if (!input) return;
    if (input.checked && !parallelChest.timer && !running) {
      startParallelChestLoop(runToken, true);
      addParallelLog("chest", "自动开箱并行任务已单独开启", "success");
      return;
    }
    input.checked = !input.checked;
    updateFeatureButtons();
    syncChestMaxOptionVisibility();
    if (input.checked) {
      startParallelChestLoop(runToken, true);
      addParallelLog("chest", "自动开箱并行任务已单独开启", "success");
    } else {
      stopParallelChestLoop();
      addParallelLog("chest", "自动开箱并行任务已关闭", "warn");
    }
  }

  function isHuntTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 36) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /捕猎/.test(description);
  }

  function isArtifactTurntableTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 10) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /神器转盘|秘晶辉石/.test(description);
  }

  function isArtifactMineTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 56) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /升级.*矿山|矿山.*升级/.test(description);
  }

  function isArtifactForgeTask(task, config) {
    if (!task) return false;
    var type = config ? Number(config.type) || 0 : 0;
    if (type === 55 || type === 57) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /打造.*神器|穿戴.*神器/.test(description);
  }

  function isSoulCardSummonTask(task, config) {
    if (!task) return false;
    if (config && Number(config.type) === 58) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /魂卡召唤/.test(description);
  }

  var artifactForgeState = {
    nextAt: 0,
    nextLogAt: 0,
    running: false,
    attempts: 0,
    mineNextAt: 0,
    quickMineNextAt: 0,
    packNextAt: 0,
    packAttempts: 0,
    packConfirmUntil: 0
  };

  var ARTIFACT_PURPLE_QUALITY = 4;
  var ARTIFACT_THIRTY_PACK_ID = 800001;

  function artifactQuality(g, artifact) {
    if (!artifact) return 0;
    try {
      return Number(g.Config.KnightsArtifactConfig[artifact.id].quality) || 0;
    } catch (e) {}
    return 0;
  }

  function equippedPurpleArtifact(g, model) {
    var equipped = null;
    try { equipped = model.getEquipArtifact(); } catch (e) {}
    return equipped &&
      artifactQuality(g, equipped) >= ARTIFACT_PURPLE_QUALITY ?
      equipped : null;
  }

  function bestPurpleArtifact(g, model) {
    var list = [];
    try { list = model.getAllArtifact() || []; } catch (e) {}
    var candidates = list.filter(function (artifact) {
      return artifact && Number(artifact.uid) > 0 &&
        !artifact.lock &&
        artifactQuality(g, artifact) >= ARTIFACT_PURPLE_QUALITY;
    });
    candidates.sort(function (a, b) {
      return artifactQuality(g, b) - artifactQuality(g, a) ||
        Number(b.uid) - Number(a.uid);
    });
    return candidates[0] || null;
  }

  function isArtifactEquipOnlyTask(task, config) {
    if (!task) return false;
    var type = config ? Number(config.type) || 0 : 0;
    if (type === 57) return true;
    if (type === 55) return false;
    var desc = "";
    try { desc = translatedText(config && config.desc, ""); } catch (e) {}
    return /穿戴.*神器/.test(desc) && !/打造/.test(desc);
  }

  function tryEquipPurpleArtifact(g, model, task) {
    var equipped = null;
    try { equipped = model.getEquipArtifact(); } catch (e) {}
    var candidate = bestPurpleArtifact(g, model);
    if (!candidate) return false;
    if (equipped && Number(equipped.uid) === Number(candidate.uid)) {
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      return false;
    }
    addLog("穿戴神器：品质 " + artifactQuality(g, candidate) +
      "，UID " + candidate.uid, "success");
    // 10904 是单向通知包，服务端不回包；直接调用游戏自身 sendArtifactEquip 或发包后立即同步本地状态
    try {
      if (typeof model.sendArtifactEquip === "function") {
        model.sendArtifactEquip(candidate.uid);
      } else {
        model.Rpc(10904, { uid: candidate.uid });
        try { model._info.artifactData.equipUid = candidate.uid; } catch (e) {}
        try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      }
      addLog("紫色以上神器已穿戴", "success");
      artifactForgeState.nextAt = Date.now() + 300;
      return true;
    } catch (error) {
      artifactForgeState.nextAt = Date.now() + 2000;
      addLog("神器穿戴请求异常：" + errorText(error), "error");
      return false;
    }
  }

  function displayVisibleText(display) {
    var values = [];
    if (!display || typeof display !== "object") return "";
    try {
      ["text", "label", "prompt", "title"].forEach(function (key) {
        var value = display[key];
        if (typeof value === "string") values.push(value);
      });
      if (display.textField && typeof display.textField.text === "string") {
        values.push(display.textField.text);
      }
      ["textId", "labelId"].forEach(function (key) {
        var id = Number(display[key]);
        if (id > 0) values.push(translatedText(id, ""));
      });
    } catch (e) {}
    return values.join(" ");
  }

  function artifactPackConfirmVisible() {
    var found = false;
    walkGameDisplays(function (display) {
      if (found || !display) return null;
      try {
        if (display.visible === false) return null;
      } catch (e) {}
      var text = displayVisibleText(display);
      if (/30\s*代金券/.test(text) &&
        /神器限时礼包/.test(text) &&
        /确认|购买/.test(text)) {
        found = true;
      }
      return null;
    });
    return found;
  }

  function artifactPackConfirmButton() {
    var globalButton = walkGameDisplays(function (display) {
      if (!display || typeof display !== "object") return null;
      var keys = [];
      try { keys = Object.keys(display); } catch (e) {}
      for (var i = 0; i < keys.length; i++) {
        if (!/(yes|sure|ok|confirm)/i.test(keys[i])) continue;
        var button = null;
        try { button = display[keys[i]]; } catch (e) {}
        if (!button || typeof button !== "object" ||
          typeof button.dispatchEvent !== "function") continue;
        try {
          if (button.visible === false ||
            button.touchEnabled === false) continue;
        } catch (e) {}
        return button;
      }
      return null;
    });
    if (globalButton) return globalButton;
    var promptNode = null;
    walkGameDisplays(function (display) {
      if (promptNode || !display) return null;
      try {
        if (display.visible === false) return null;
      } catch (e) {}
      var text = displayVisibleText(display);
      if (/30\s*代金券/.test(text) &&
        /神器限时礼包/.test(text)) {
        promptNode = display;
      }
      return null;
    });
    if (!promptNode) return null;
    var node = promptNode;
    for (var depth = 0; depth < 9 && node; depth++) {
      var keys = [];
      try { keys = Object.keys(node); } catch (e) {}
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (!/(yes|sure|ok|confirm)/i.test(key)) continue;
        var candidate = null;
        try { candidate = node[key]; } catch (e) {}
        if (!candidate || typeof candidate !== "object" ||
          typeof candidate.dispatchEvent !== "function") continue;
        try {
          if (candidate.visible === false ||
            candidate.touchEnabled === false) continue;
        } catch (e) {}
        return candidate;
      }
      try { node = node.parent || null; } catch (e) { node = null; }
    }
    return null;
  }

  function scheduleArtifactPackConfirmation() {
    var now = Date.now();
    artifactForgeState.packConfirmUntil = now + 18000;
    var tick = function () {
      if (Date.now() > artifactForgeState.packConfirmUntil) return;
      var confirmButton = artifactPackConfirmButton();
      if (artifactPackConfirmVisible() && confirmButton &&
        dispatchGameTap(confirmButton)) {
        addLog("已自动确认30元神器限时礼包购买", "success");
        artifactForgeState.packConfirmUntil = Date.now() + 2500;
      }
      setTimeout(tick, 280);
    };
    setTimeout(tick, 250);
  }

  function artifactMineFallback(g, model, task) {
    var now = Date.now();
    var canMine = false;
    try { canMine = !!model.isCanUpgradeMineHoles(); } catch (e) {}
    if (canMine && now >= artifactForgeState.mineNextAt) {
      artifactForgeState.running = true;
      addLog("打造材料不足：先进行矿脉开发", "warn");
      gameRpc(model, 10907, {}, 15000).then(function (reply) {
        artifactForgeState.running = false;
        if (!rpcSucceeded(reply)) {
          addLog("矿脉开发失败：" +
            responseMessage(reply, "未知原因"), "warn");
        } else {
          addLog("矿脉开发完成，矿区产量已提升", "success");
        }
        artifactForgeState.mineNextAt = Date.now() + 5000;
        artifactForgeState.quickMineNextAt = Date.now() + 500;
        artifactForgeState.nextAt = Date.now() + 2500;
      }).catch(function (error) {
        artifactForgeState.running = false;
        artifactForgeState.mineNextAt = Date.now() + 8000;
        artifactForgeState.nextAt = Date.now() + 6000;
        addLog("矿脉开发请求异常：" + errorText(error), "error");
      });
      return true;
    }
    if (now >= artifactForgeState.quickMineNextAt) {
      artifactForgeState.running = true;
      addLog("打造材料不足：执行快速挖矿领取", "warn");
      gameRpc(model, 10911, {}, 15000).then(function (reply) {
        artifactForgeState.running = false;
        if (!rpcSucceeded(reply)) {
          addLog("快速挖矿领取失败：" +
            responseMessage(reply, "未知原因"), "warn");
        } else {
          addLog("快速挖矿领取完成", "success");
        }
        artifactForgeState.quickMineNextAt = Date.now() + 15000;
        artifactForgeState.nextAt = Date.now() + 2500;
      }).catch(function (error) {
        artifactForgeState.running = false;
        artifactForgeState.quickMineNextAt = Date.now() + 20000;
        artifactForgeState.nextAt = Date.now() + 6000;
        addLog("快速挖矿请求异常：" + errorText(error), "error");
      });
      return true;
    }
    if (now >= artifactForgeState.packNextAt) {
      var activity = null;
      try { activity = g.OpenBoxModel.getActivityInfo(); } catch (e) {}
      var activePack = false;
      try {
        activePack = (activity.activity_limitpackage || []).some(function (pkg) {
          return Number(pkg.id) === ARTIFACT_THIRTY_PACK_ID;
        });
      } catch (e) {}
      if (activePack && typeof g.OpenBoxModel.sendBuyGoods === "function") {
        artifactForgeState.packAttempts += 1;
        artifactForgeState.packNextAt = Date.now() + 30000;
        artifactForgeState.nextAt = Date.now() + 10000;
        addLog("打造材料仍不足：发起购买30元神器限时礼包（第 " +
          artifactForgeState.packAttempts + " 次）", "warn");
        try {
          var started = g.OpenBoxModel.sendBuyGoods(
            ARTIFACT_THIRTY_PACK_ID,
            1
          );
          if (started === false) {
            addLog("30元神器限时礼包购买未发起", "error");
          } else {
            scheduleArtifactPackConfirmation();
          }
        } catch (error) {
          addLog("30元神器限时礼包购买异常：" +
            errorText(error), "error");
        }
        return true;
      }
      if (Date.now() >= artifactForgeState.nextLogAt) {
        artifactForgeState.nextLogAt = Date.now() + 30000;
        addLog("打造材料不足：矿脉处理后仍不足，当前没有可购买的30元神器限时礼包",
          "warn");
      }
      artifactForgeState.nextAt = Date.now() + 10000;
      return false;
    }
    artifactForgeState.nextAt = Date.now() + 5000;
    return false;
  }

  function startArtifactForgeTask(task, config, token) {
    var now = Date.now();
    if (artifactForgeState.running || now < artifactForgeState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.ArtifactModel;
    if (!model || typeof model.Rpc !== "function") {
      if (now >= artifactForgeState.nextLogAt) {
        artifactForgeState.nextLogAt = now + 15000;
        addLog("暂未找到神器打造接口 ArtifactModel，等待游戏界面加载", "warn");
      }
      artifactForgeState.nextAt = now + 4000;
      return false;
    }
    var canForge = false;
    var isFull = false;
    try { canForge = !!model.checkMaterialEnough(); } catch (e) {}
    try { isFull = !!model.checkArtifactIsFull(); } catch (e) {}
    var isEquipOnly = isArtifactEquipOnlyTask(task, config);
    if (isEquipOnly) {
      if (equippedPurpleArtifact(g, model)) {
        try { g.OpenBoxModel.refreshTask(); } catch (e) {}
        artifactForgeState.nextAt = now + 800;
        return false;
      }
      if (tryEquipPurpleArtifact(g, model, task)) return true;
    }
    if (isFull) {
      if (now >= artifactForgeState.nextLogAt) {
        artifactForgeState.nextLogAt = now + 30000;
        addLog("神器背包已满：不会自动分解或出售神器，请手动清理后继续",
          "warn");
      }
      artifactForgeState.nextAt = now + 8000;
      return false;
    }
    if (!canForge) {
      return artifactMineFallback(g, model, task);
    }
    artifactForgeState.running = true;
    artifactForgeState.attempts += 1;
    addLog("打造神器：第 " + artifactForgeState.attempts + " 次");
    setStatus("正在执行主线：" + mainTaskSummary(task));
    gameRpc(model, 10903, { upgrade: false }, 15000).then(function (reply) {
      artifactForgeState.running = false;
      if (!rpcSucceeded(reply) || !reply || !reply.artifact) {
        var forgeFailure = responseMessage(reply, "服务器未返回神器");
        addLog("神器打造失败：" + forgeFailure, "warn");
        if (/材料不足|材料.*不够|not enough|item.*short/i.test(
          forgeFailure
        )) {
          artifactForgeState.nextAt = Date.now() + 500;
          artifactMineFallback(g, model, task);
          return;
        }
        artifactForgeState.nextAt = Date.now() + 5000;
        return;
      }
      try {
        var artifacts = model._info.artifactData.artifacts;
        if (!artifacts.some(function (artifact) {
          return Number(artifact.uid) === Number(reply.artifact.uid);
        })) {
          artifacts.push(reply.artifact);
        }
        if (Number(reply.level) >= 0) {
          model._info.artifactData.level = Number(reply.level);
        }
        if (Number(reply.exp) >= 0) {
          model._info.artifactData.exp = Number(reply.exp);
        }
      } catch (e) {}
      addLog("神器打造完成", "success");
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      if (isEquipOnly && artifactQuality(g, reply.artifact) >= ARTIFACT_PURPLE_QUALITY) {
        artifactForgeState.nextAt = Date.now() + 200;
        tryEquipPurpleArtifact(g, model, task);
      } else {
        artifactForgeState.nextAt = Date.now() + 180;
      }
    }).catch(function (error) {
      artifactForgeState.running = false;
      var forgeError = errorText(error);
      addLog("神器打造请求异常：" + forgeError, "error");
      if (/材料不足|材料.*不够|not enough|item.*short/i.test(forgeError)) {
        artifactForgeState.nextAt = Date.now() + 500;
        artifactMineFallback(g, model, task);
      } else {
        artifactForgeState.nextAt = Date.now() + 6000;
      }
    });
    return true;
  }

  var artifactMineState = {
    nextAt: 0,
    nextLogAt: 0,
    running: false,
    attempts: 0
  };

  function startArtifactMineTask(task, config, token) {
    var now = Date.now();
    if (artifactMineState.running || now < artifactMineState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.ArtifactModel;
    if (!model || typeof model.Rpc !== "function") {
      if (now >= artifactMineState.nextLogAt) {
        artifactMineState.nextLogAt = now + 15000;
        addLog("暂未找到神器矿山接口 ArtifactModel，等待游戏界面加载", "warn");
      }
      artifactMineState.nextAt = now + 4000;
      return false;
    }
    if (!model._info || !model.mineHoleList) {
      if (now >= artifactMineState.nextLogAt) {
        artifactMineState.nextLogAt = now + 15000;
        addLog("神器矿山数据尚未同步，等待重新读取", "warn");
      }
      artifactMineState.nextAt = now + 4000;
      return false;
    }
    var canUpgrade = false;
    try { canUpgrade = !!model.isCanUpgradeMineHoles(); } catch (e) {}
    if (!canUpgrade) {
      if (now >= artifactMineState.nextLogAt) {
        artifactMineState.nextLogAt = now + 30000;
        addLog("神器矿山暂停：当前没有可升级矿山，材料不足", "warn");
      }
      artifactMineState.nextAt = now + 8000;
      return false;
    }
    artifactMineState.running = true;
    artifactMineState.attempts += 1;
    addLog("升级神器矿山：第 " + artifactMineState.attempts + " 次");
    setStatus("正在执行主线：" + mainTaskSummary(task));
    gameRpc(model, 10907, {}, 15000).then(function (reply) {
      artifactMineState.running = false;
      if (!rpcSucceeded(reply)) {
        addLog("神器矿山升级失败：" +
          responseMessage(reply, "未知原因"), "warn");
        artifactMineState.nextAt = Date.now() + 5000;
        return;
      }
      addLog("神器矿山升级完成", "success");
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      artifactMineState.nextAt = Date.now() + 1500;
    }).catch(function (error) {
      artifactMineState.running = false;
      artifactMineState.nextAt = Date.now() + 6000;
      addLog("神器矿山升级请求异常：" + errorText(error), "error");
    });
    return true;
  }

  var artifactTurntableState = {
    nextAt: 0,
    nextLogAt: 0,
    running: false,
    attempts: 0,
    draws: 0
  };

  function bestArtifactMultiplier(g, model) {
    var table = g.Config.KnightsFortuneWheelMagnificateConfig || {};
    var level = Number(model.turntableLv) || 1;
    var bestId = 1;
    var bestMag = 1;
    Object.keys(table).forEach(function (key) {
      var row = table[key] || {};
      var need = Number(row.needWheelLv) || 1;
      var mag = Number(row.Magnification) || 1;
      if (level >= need && mag > bestMag) {
        bestId = Number(key) || 1;
        bestMag = mag;
      }
    });
    return { id: bestId, magnification: bestMag };
  }

  function startArtifactTurntableTask(task, config, token) {
    var now = Date.now();
    if (artifactTurntableState.running ||
      now < artifactTurntableState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.ArtifactModel;
    if (!model || typeof model.Rpc !== "function") {
      if (now >= artifactTurntableState.nextLogAt) {
        artifactTurntableState.nextLogAt = now + 15000;
        addLog("暂未找到神器转盘接口 ArtifactModel，等待游戏界面加载", "warn");
      }
      artifactTurntableState.nextAt = now + 4000;
      return false;
    }
    var multiplier = bestArtifactMultiplier(g, model);
    var cost = 0;
    try {
      cost = Number(model.getTurntableResumeEnergy()) || multiplier.magnification;
    } catch (e) {
      cost = multiplier.magnification;
    }
    var energy = Number(model.turntableEnergy) || 0;
    if (energy < cost) {
      if (now >= artifactTurntableState.nextLogAt) {
        artifactTurntableState.nextLogAt = now + 30000;
        addLog("神器转盘暂停：能量不足，需要 " + cost +
          "，现有 " + energy + "，等待自然恢复", "warn");
      }
      artifactTurntableState.nextAt = now + 8000;
      return false;
    }
    artifactTurntableState.running = true;
    artifactTurntableState.attempts += 1;
    artifactTurntableState.draws += multiplier.magnification;
    addLog("神器转盘：第 " + artifactTurntableState.attempts +
      " 次，使用 " + multiplier.magnification + " 倍，消耗能量 " + cost);
    setStatus("正在执行主线：" + mainTaskSummary(task));
    gameRpc(model, 10901, { multiId: multiplier.id }, 15000)
      .then(function (reply) {
        artifactTurntableState.running = false;
        if (!rpcSucceeded(reply)) {
          addLog("神器转盘抽取失败：" +
            responseMessage(reply, "未知原因"), "warn");
          artifactTurntableState.nextAt = Date.now() + 5000;
          return;
        }
        try {
          model.turntableEnergy = Math.max(0, energy - cost);
        } catch (e) {}
        addLog("神器转盘抽取完成，等待秘晶辉石进度刷新", "success");
        try { g.OpenBoxModel.refreshTask(); } catch (e) {}
        artifactTurntableState.nextAt = Date.now() + 120;
      }).catch(function (error) {
        artifactTurntableState.running = false;
        artifactTurntableState.nextAt = Date.now() + 6000;
        addLog("神器转盘请求异常：" + errorText(error), "error");
      });
    return true;
  }

  var soulCardSummonState = {
    nextAt: 0,
    nextLogAt: 0,
    running: false,
    attempts: 0,
    draws: 0,
    taskId: 0,
    localProgress: 0
  };

  function soulCardItemCount(g, itemId) {
    try {
      return Number(g.OpenBoxModel.getItemCountById(itemId)) || 0;
    } catch (e) {}
    return 0;
  }

  function soulCardGachaPools(g) {
    var table = {};
    try { table = g.Config.SoulCardGachaConfig || {}; } catch (e) {}
    return Object.keys(table).map(function (key) {
      var row = table[key] || {};
      return {
        id: Number(row.id) || Number(key) || 0,
        cost: row.cost || {},
        diamondCost: row.diamondCost || {}
      };
    }).filter(function (pool) {
      return pool.id > 0;
    }).sort(function (a, b) {
      return a.id - b.id;
    });
  }

  function soulCardDrawPlan(g) {
    var pools = soulCardGachaPools(g);
    for (var index = 0; index < pools.length; index++) {
      var pool = pools[index];
      var costId = Number(pool.cost.id) || 0;
      var costCount = Number(pool.cost.count) || 1;
      if (costId > 0 && soulCardItemCount(g, costId) >= costCount) {
        return {
          poolId: pool.id,
          costId: costId,
          costCount: costCount,
          useDiamond: false
        };
      }
    }
    var diamondPlans = pools.filter(function (pool) {
      var diamondId = Number(pool.diamondCost.id) || 0;
      var diamondCount = Number(pool.diamondCost.count) || 0;
      return diamondId > 0 && diamondCount > 0 &&
        soulCardItemCount(g, diamondId) >= diamondCount;
    }).sort(function (a, b) {
      return Number(a.diamondCost.count) - Number(b.diamondCost.count) ||
        a.id - b.id;
    });
    if (!diamondPlans.length) return null;
    var fallback = diamondPlans[0];
    return {
      poolId: fallback.id,
      costId: Number(fallback.diamondCost.id) || 0,
      costCount: Number(fallback.diamondCost.count) || 0,
      useDiamond: true
    };
  }

  function soulCardRemaining(task, config) {
    var target = Math.max(1, Number(config && config.targetValue1) || 1);
    var progress = Math.max(
      Number(task && task.progress) || 0,
      soulCardSummonState.localProgress
    );
    return Math.max(0, target - progress);
  }

  function startSoulCardSummonTask(task, config, token) {
    if(soulCardAutomationState&&soulCardAutomationState.running)return false;
    var now = Date.now();
    if (soulCardSummonState.running ||
      now < soulCardSummonState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.SoulCardModel;
    if (!model || typeof model.Rpc !== "function") {
      if (now >= soulCardSummonState.nextLogAt) {
        soulCardSummonState.nextLogAt = now + 15000;
        addLog("暂未找到魂卡召唤接口 SoulCardModel，等待游戏界面加载", "warn");
      }
      soulCardSummonState.nextAt = now + 4000;
      return false;
    }
    var taskId = Number(task && task.id) || 0;
    if (soulCardSummonState.taskId !== taskId) {
      soulCardSummonState.taskId = taskId;
      soulCardSummonState.localProgress = 0;
      soulCardSummonState.attempts = 0;
      soulCardSummonState.draws = 0;
    }
    soulCardSummonState.localProgress = Math.max(
      soulCardSummonState.localProgress,
      Number(task && task.progress) || 0
    );
    if (soulCardRemaining(task, config) <= 0) return false;
    var canDraw = true;
    try {
      if (typeof model.checkSoulCardNumber === "function") {
        canDraw = !!model.checkSoulCardNumber(1);
      }
    } catch (e) {
      canDraw = true;
    }
    if (!canDraw) {
      if (now >= soulCardSummonState.nextLogAt) {
        soulCardSummonState.nextLogAt = now + 30000;
        addLog("魂卡召唤暂停：魂卡背包已满，请先清理魂卡", "warn");
      }
      soulCardSummonState.nextAt = now + 10000;
      return false;
    }
    var plan = soulCardDrawPlan(g);
    if (!plan) {
      if (now >= soulCardSummonState.nextLogAt) {
        soulCardSummonState.nextLogAt = now + 30000;
        addLog("魂卡召唤暂停：召唤券和钻石都不足", "warn");
      }
      soulCardSummonState.nextAt = now + 10000;
      return false;
    }
    soulCardSummonState.running = true;
    soulCardSummonState.attempts += 1;
    soulCardSummonState.draws += 1;
    addLog(
      "魂卡召唤：第 " + soulCardSummonState.attempts + " 次，使用" +
      (plan.useDiamond ? "钻石" : "召唤券") + "（池 " +
      plan.poolId + "，消耗 " + plan.costCount + "）"
    );
    setStatus("正在执行主线：" + mainTaskSummary(task));
    gameRpc(model, 11105, {
      type: plan.poolId,
      times: 1
    }, 15000).then(function (reply) {
      soulCardSummonState.running = false;
      if (!rpcSucceeded(reply)) {
        addLog("魂卡召唤失败：" +
          responseMessage(reply, "未知原因"), "warn");
        soulCardSummonState.nextAt = Date.now() + 5000;
        return;
      }
      soulCardSummonState.localProgress += 1;
      addLog("魂卡召唤完成，等待任务进度刷新", "success");
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      soulCardSummonState.nextAt = Date.now() + 1200;
    }).catch(function (error) {
      soulCardSummonState.running = false;
      soulCardSummonState.nextAt = Date.now() + 6000;
      addLog("魂卡召唤请求异常：" + errorText(error), "error");
    });
    return true;
  }

  // ---------- 镶嵌魂卡（如 #2502 镶嵌1张魂卡） ----------
  function isSoulCardInlayTask(task, config) {
    if (!task) return false;
    if (Number(task.id) === 2502) return true;
    var description = "";
    try {
      description = translatedText(config && config.desc, "");
    } catch (e) {}
    return /(镶嵌|装备|穿戴).*魂卡/.test(description);
  }

  var soulCardInlayState = {
    completedTaskKey: "",
    nextAt: 0,
    nextLogAt: 0,
    running: false
  };

  function soulCardInlayLog(now, text) {
    if (now >= soulCardInlayState.nextLogAt) {
      soulCardInlayState.nextLogAt = now + 15000;
      addLog(text, "warn");
    }
  }

  // 找一个已解锁、为空、且背包里有同类型魂卡可放的槽位
  function findSoulCardInlayPlan(g, model, growth) {
    var table = (g.Config && g.Config.SoulCardEquipConfig) || {};
    var cardTable = (g.Config && g.Config.SoulCardConfig) || {};
    var slots = Object.keys(table).map(Number).filter(function (slot) {
      var row = table[slot];
      if (!row) return false;
      try {
        if (model.getSlotLocked(slot)) return false;
        if (row.unlockType > 1 && !model.checkUnLockSoulSolt(row.unlockType)) return false;
        if (model.getEquipSoulCardBySlotId(slot)) return false;
      } catch (e) { return false; }
      return true;
    }).sort(function (a, b) {
      return (table[a].openLevel || 0) - (table[b].openLevel || 0) || a - b;
    });
    var hasFreeSlot = slots.length > 0;
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      var cards = [];
      try {
        cards = typeof model.getBagSoulCardsByType === "function" ?
          model.getBagSoulCardsByType(table[slot].slotType) :
          model.getBagSoulCards();
      } catch (e) { cards = []; }
      cards = (cards || []).filter(function (card) {
        var cardConfig = card && cardTable[card.id];
        if(growth&&(!cardConfig||Number(cardConfig.quality)<7||card.temp))return false;
        if (!card || !card.uid || !cardConfig ||
          Number(cardConfig.cardType) !== Number(table[slot].slotType)) return false;
        try { return model.checkInlaySameCard(card.id); } catch (e) { return false; }
      }).sort(function (a, b) {
        return (Number(cardTable[b.id].quality) || 0) -
          (Number(cardTable[a.id].quality) || 0)||Number(b.starLv||0)-Number(a.starLv||0)||Number(b.lv||0)-Number(a.lv||0);
      });
      if (cards.length) return { slot: slot, card: cards[0] };
    }
    return { slot: 0, card: null, hasFreeSlot: hasFreeSlot };
  }

  function startSoulCardInlayTask(task, config, token) {
    if(soulCardAutomationState&&soulCardAutomationState.running)return false;
    var now = Date.now();
    if (soulCardInlayState.running || now < soulCardInlayState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.SoulCardModel;
    if (!model || typeof model.Rpc !== "function" ||
      typeof model.getBaseInfo !== "function" || !model.getBaseInfo()) {
      soulCardInlayLog(now, "暂未取到魂卡数据 SoulCardModel，等待游戏加载");
      soulCardInlayState.nextAt = now + 3000;
      return false;
    }
    var taskKey = token + ":" + task.id + ":" + (Number(task.progress) || 0);
    if (soulCardInlayState.completedTaskKey === taskKey) {
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      soulCardInlayState.nextAt = now + 5000;
      return false;
    }
    var plan = findSoulCardInlayPlan(g, model);
    if (!plan.card) {
      if (plan.hasFreeSlot) {
        // 背包里没有可镶嵌的魂卡：先召唤一张
        soulCardInlayLog(now, "背包没有可镶嵌的魂卡，先召唤一张");
        soulCardInlayState.nextAt = now + 2000;
        return startSoulCardSummonTask(task, config, token);
      }
      soulCardInlayLog(now, "没有可用的魂卡槽位（全部未解锁或已占用）");
      soulCardInlayState.nextAt = now + 8000;
      return false;
    }
    var pageId = model.getPage();
    soulCardInlayState.running = true;
    addLog("镶嵌魂卡：槽位 " + plan.slot + "，魂卡 " + plan.card.id);
    setStatus("正在执行主线：" + mainTaskSummary(task));
    gameRpc(model, 11100, { uid: plan.card.uid, slot: plan.slot }, 15000)
      .then(function (reply) {
        soulCardInlayState.running = false;
        if (!rpcSucceeded(reply)) {
          addLog("镶嵌魂卡失败：" + responseMessage(reply, "未知原因"), "warn");
          soulCardInlayState.nextAt = Date.now() + 5000;
          return;
        }
        soulCardInlayState.completedTaskKey = taskKey;
        try {
          var info = model.getBaseInfo();
          var page = info.pages[pageId];
          page.equips[plan.slot] = plan.card.uid;
          if (reply && reply.skillMap) page.skillMap = reply.skillMap;
        } catch (e) {}
        addLog("魂卡镶嵌完成，等待任务进度刷新", "success");
        try { g.OpenBoxModel.refreshTask(); } catch (e) {}
        soulCardInlayState.nextAt = Date.now() + 1500;
      }).catch(function (error) {
        soulCardInlayState.running = false;
        soulCardInlayState.nextAt = Date.now() + 6000;
        addLog("镶嵌魂卡请求异常：" + errorText(error), "error");
      });
    return true;
  }

  function soulCardGrowthAction(task, config) {
    var id = Number(task && task.id);
    var type = Number(config && config.type);
    if (id === 2503 || type === 60) return "强化";
    if (id === 2504 || type === 61) return "突破";
    return "";
  }

  function planSoulCardGrowth(g, model, info, action) {
    var config = g.Config;
    var cards = info.realSoulCards;
    var current = new Set(model.getNowPageEquipsUID().map(String));
    var equipped = new Set();
    Object.keys(info.pages || {}).forEach(function (page) {
      var slots = info.pages[page].equips || {};
      Object.keys(slots).forEach(function (slot) { equipped.add(String(slots[slot])); });
    });
    var definitions = config.SoulCardConfig || {};
    var targets = cards.filter(function (card) {
      return card && card.uid && definitions[card.id] && !card.temp;
    }).sort(function (a, b) {
      return Number(current.has(String(b.uid))) - Number(current.has(String(a.uid))) ||
        definitions[a.id].quality - definitions[b.id].quality || a.lv - b.lv;
    });
    var materials = cards.filter(function (card) {
      return card && card.uid && !equipped.has(String(card.uid)) &&
        !card.lock && !card.isLock && !card.temp &&
        Number(card.lv) === 0 && Number(card.starLv) === 0 &&
        !(card.baseQuenchAttr || []).length && !(card.awakeQuenchAttr || []).length &&
        !(card.divineQuenchAttr || []).length && !(card.evolveAttrList || []).length;
    });
    for (var i = 0; i < targets.length; i++) {
      var card = targets[i];
      var row = definitions[card.id];
      var level = Number(card.lv) || 0;
      var star = Number(card.starLv) || 0;
      if (action === "强化") {
        var limits = config.SoulCardEnhanceLimitConfig || {};
        var limit = (limits[row.quality] || {})[star];
        if (!limit || level >= limit.levelLimit) continue;
        var cost = model.getStrengthenMaterial(card.id, level);
        if (cost && Object.keys(cost).length) {
          return { card: card, field: "lv", before: level, tag: 11101,
            payload: { uid: card.uid, costMap: cost, equipped: false }, materials: [] };
        }
        continue;
      }
      if (star >= Number(row.maxStar)) continue;
      var top = Number(row.quality) >= 8;
      var duplicateId = top ? model.getBeforeCardId(card.id) : card.id;
      var requirements = (config.SoulCardStarUpCostConfig || {})[star];
      if (top && (!requirements || g.OpenBoxModel.getPlayerLv() < requirements.openLevel ||
        (requirements.starUpItemCost || []).some(function (item) {
          return g.OpenBoxModel.getItemCountById(item.id) < item.count;
        }))) continue;
      var counts = top ? requirements.starUpCardCost : [1, 0];
      var same = materials.filter(function (item) {
        return String(item.uid) !== String(card.uid) && Number(item.id) === Number(duplicateId);
      }).slice(0, counts[0]).map(function (item) { return item.uid; });
      if (same.length < counts[0]) continue;
      var other = materials.filter(function (item) {
        return String(item.uid) !== String(card.uid) && same.indexOf(item.uid) < 0 &&
          definitions[item.id] && definitions[duplicateId] &&
          definitions[item.id].quality === definitions[duplicateId].quality;
      }).slice(0, counts[1]).map(function (item) { return item.uid; });
      if (other.length < counts[1]) continue;
      return { card: card, field: "starLv", before: star, tag: 11102,
        payload: { uid: card.uid, costUIds: same, other: other, equipped: false },
        materials: same.concat(other) };
    }
    return null;
  }

  var soulCardGrowthState = { running: false, nextAt: 0, completedKey: "" };

  function startSoulCardGrowthTask(task, action, token) {
    if(soulCardAutomationState&&soulCardAutomationState.running)return false;
    var state = soulCardGrowthState;
    var now = Date.now();
    if (state.running || now < state.nextAt) return;
    var g = window.GameGlobalYDXZ;
    var model = g && g.SoulCardModel;
    var info = model && model.getBaseInfo();
    var key = token + ":" + task.id + ":" + (Number(task.progress) || 0);
    state.nextAt = now + 5000;
    if (state.completedKey === key) {
      g.OpenBoxModel.refreshTask();
      return;
    }
    if (!info || !Array.isArray(info.realSoulCards)) {
      soulCardInlayLog(now, "等待魂卡数据加载");
      return;
    }
    var plan = planSoulCardGrowth(g, model, info, action);
    if (!plan) {
      if (action === "突破") {
        var canDrawCard = true;
        try {
          if (typeof model.checkSoulCardNumber === "function") {
            canDrawCard = !!model.checkSoulCardNumber(1);
          }
        } catch (e) { canDrawCard = true; }
        var drawPlan = canDrawCard ? soulCardDrawPlan(g) : null;
        if (drawPlan) {
          var canTen = soulCardItemCount(g, drawPlan.costId) >= drawPlan.costCount * 10 &&
            (typeof model.checkSoulCardNumber !== "function" || !!model.checkSoulCardNumber(10));
          var drawTimes = canTen ? 10 : 1;
          state.running = true;
          addLog("魂卡突破缺同名卡：自动召唤 " + drawTimes + " 次（使用" +
            (drawPlan.useDiamond ? "钻石" : "召唤券") + "，池 " + drawPlan.poolId + "）凑突破材料");
          gameRpc(model, 11105, { type: drawPlan.poolId, times: drawTimes }, 15000).then(function (reply) {
            if (!rpcSucceeded(reply)) {
              addLog("魂卡突破补抽失败：" + responseMessage(reply, "未知原因"), "warn");
              return;
            }
            addLog("魂卡突破补抽 " + drawTimes + " 次完成，重新检测可突破魂卡", "success");
          }).catch(function (error) {
            addLog("魂卡突破补抽异常：" + errorText(error), "warn");
          }).finally(function () {
            state.running = false;
            state.nextAt = Date.now() + 1000;
          });
          return;
        }
      }
      soulCardInlayLog(now, action === "强化" ?
        "魂卡强化等待：魂尘不足或魂卡已达到当前强化上限" :
        "魂卡突破等待：缺少符合条件的闲置同名魂卡或突破材料（且召唤券/钻石不足或背包已满）");
      return;
    }
    state.running = true;
    addLog("魂卡" + action + "：魂卡 " + plan.card.id);
    gameRpc(model, plan.tag, plan.payload, 15000).then(function (reply) {
      if (!rpcSucceeded(reply)) {
        addLog("魂卡" + action + "失败：" + responseMessage(reply, "未知原因"), "warn");
        return;
      }
      state.completedKey = key;
      var data = model.getBaseInfo();
      var cards = data && data.realSoulCards;
      if (Array.isArray(cards)) {
        var index = cards.findIndex(function (card) { return card.uid === plan.card.uid; });
        if (index >= 0) {
          if (reply.card && reply.card.uid === plan.card.uid) cards[index] = reply.card;
          else cards[index][plan.field] = Math.max(Number(cards[index][plan.field]) || 0, plan.before + 1);
        }
        plan.materials.forEach(function (uid) {
          var index = cards.findIndex(function (card) { return card.uid === uid; });
          if (index >= 0) cards.splice(index, 1);
        });
      }
      addLog("魂卡" + action + "完成，等待任务进度刷新", "success");
      g.OpenBoxModel.refreshTask();
    }).catch(function (error) {
      addLog("魂卡" + action + "请求异常：" + errorText(error), "warn");
    }).finally(function () {
      state.running = false;
      state.nextAt = Date.now() + 3000;
    });
  }


  function isTwinTowerTask(task, config) {
    var id = Number(task && task.id);
    return id === 2506 || id === 2507 || Number(config && config.type) === 63;
  }

  function twinTowerPanel(name) {
    var cached = gameViewShown(name) && gameView(name);
    return cached || walkGameDisplays(function (display) {
      if (display.visible === false) return null;
      return (display.__class__ === name || display.name === name ||
        (display.constructor && display.constructor.name === name)) ? display : null;
    });
  }

  function startTwinTowerTask(task, now, retryAt) {
    if (now < retryAt) return retryAt;
    var g = window.GameGlobalYDXZ;
    var result = twinTowerPanel("DefenceTowerBattleEndPanel");
    if (result) {
      if (result.certainBtn && result.certainBtn.visible !== false &&
        dispatchGameTap(result.certainBtn)) {
        addLog("双塔奇兵匹配已结算，等待主线进度刷新");
        g.OpenBoxModel.refreshTask();
        return now + 1200;
      }
      return now + 500;
    }
    var battle = twinTowerPanel("DefenceTowerBattleLayer");
    if (battle) {
      // 如果之前弹窗已打开，先关闭残留确认框，直接调用对局退出结算回调，不再依赖点“确认”按钮
      try {
        var warn = twinTowerPanel("WarnWin");
        if (warn && typeof warn.CloseSelf === "function") warn.CloseSelf();
      } catch (e) {}
      if (typeof battle.endGame === "function") {
        try {
          battle._battleResult = 2;
          battle.endGame(true, 0);
          if (typeof battle.CloseSelf === "function") battle.CloseSelf();
          addLog("双塔奇兵：已直接结算并退出对局", "success");
          try { g.OpenBoxModel.refreshTask(); } catch (e) {}
          return now + 800;
        } catch (e) {}
      }
      if (battle.closeBtn && battle.closeBtn.visible !== false) {
        dispatchGameTap(battle.closeBtn);
        addLog("双塔奇兵：返回并确认退出对局");
      }
      return now + 800;
    }
    if (twinTowerPanel("DefenceTowerBattleMatchingPanel") ||
      twinTowerPanel("DefenceTowerBattleMatchedPanel") ||
      twinTowerPanel("DefenceTowerBattleLayer")) return now + 500;
    var setup = twinTowerPanel("DefenceTowerStartBattlePanel");
    if (setup && setup.battleBtn && setup.battleBtn.enabled !== false &&
      dispatchGameTap(setup.battleBtn)) {
      addLog("双塔奇兵：开始普通匹配");
      return now + 1200;
    }
    var lobby = twinTowerPanel("DefenceTowerMainPanel");
    if (lobby && lobby.mateBtn && lobby.mateBtn.enabled !== false &&
      dispatchGameTap(lobby.mateBtn)) return now + 600;
    var egret = window.egret;
    var manager = gameViewManager();
    var Lobby = egret && typeof egret.getDefinitionByName === "function" &&
      egret.getDefinitionByName("DefenceTowerMainPanel");
    if (manager && typeof manager.open === "function" && typeof Lobby === "function") {
      addLog("双塔奇兵：打开匹配大厅");
      manager.open(Lobby);
    } else {
      addLog("双塔奇兵：等待大厅接口加载", "warn");
    }
    return now + 1000;
  }


  var elementTrialNextAt = 0;
  function startElementTrial(task) {
    var now = Date.now();
    if (now < elementTrialNextAt) return;
    elementTrialNextAt = now + 10000;
    var g = window.GameGlobalYDXZ;
    var model = g.ElementBossModel;
    if (!model || typeof model.sendFight !== "function") return;
    var table = g.Config.SoulCardTowerConfig || {};
    var types = Object.keys(table).map(Number).filter(function (type) {
      return !model.isMaxTier(type) && table[type][model.getNextTier(type)];
    }).sort(function (a, b) { return model.getNextTier(a) - model.getNextTier(b) || a - b; });
    if (!types.length) return;
    addLog("挑战元素试炼：类型 " + types[0] + "，第 " + model.getNextTier(types[0]) + " 关");
    model.sendFight(types[0]);
  }

  var minionTutorialAt = 0;
  function advanceMinionTutorial(token, now) {
    if (driveCurrentGuide(token) || now < minionTutorialAt) return;
    minionTutorialAt = now + 1500;
    var g = window.GameGlobalYDXZ;
    if (gameViewShown("MinionBattlePanel")) return;
    var info = gameViewShown("MinionPveLevelInfoPanel") && gameView("MinionPveLevelInfoPanel");
    if (info && info.challengeBtn) {
      dispatchGameTap(info.challengeBtn);
      addLog("战宠塔防：开始教学关卡");
      minionTutorialAt = now + 6000;
      return;
    }
    var stages = Object.values(g.Config.MinionStageConfig || {});
    var first = stages.find(function (stage) { return !stage.lastId; }) || stages[0];
    var Class = window.egret.getDefinitionByName("MinionPveLevelInfoPanel");
    if (Class && first) gameViewManager().open(Class, first.id);
  }

  function closeCardWarSettlementIfShown() {
    var names = ["CardWarPveSettlementPanel", "CardWarSettlementPanel"];
    for (var i = 0; i < names.length; i++) {
      var view = gameViewShown(names[i]) && gameView(names[i]);
      if (view) {
        try {
          if (typeof view.CloseSelf === "function") view.CloseSelf();
          else if (gameViewManager() && typeof gameViewManager().close === "function") {
            gameViewManager().close(view);
          }
          addLog("群雄对局结算：已自动关闭结算界面", "success");
        } catch (e) {}
        return true;
      }
    }
    return false;
  }

  var conquestActionAt = 0;
  var matchWatch=null;
  function handleConquestMatch(now){
    if(!gameViewShown("CardWarMatchedPanel")){matchWatch=null;return false;}
    var view=gameView("CardWarMatchedPanel");
    if(!view)return true;
    if(!matchWatch||matchWatch.view!==view||matchWatch.frame!==view._frame){
      matchWatch={view:view,frame:view._frame,since:now,tried:false};
      setStatus("群雄争霸：等待匹配动画进入战斗");
    }
    if(now-matchWatch.since<15000||matchWatch.tried)return true;
    matchWatch.tried=true;
    try{
      var Main=window.egret.getDefinitionByName("CardWarBattleMainPanel");
      if(!Main||view._frame!==0||view.vsSpine?.visible!==false||!view.stage)throw Error("动画状态未确认");
      gameViewManager().open(Main);
      if(!gameViewShown("CardWarBattleMainPanel"))throw Error("战斗界面未打开");
      if(gameViewShown("CardWarMatchedPanel"))view.CloseSelf();
      setStatus("群雄争霸：匹配动画卡住，已进入战斗");
    }catch(e){setStatus("群雄争霸：匹配等待超时，未重复挑战，请切窗查看","error");}
    return true;
  }
  function advanceConquestBattle(now) {
    if (now < conquestActionAt) return;
    conquestActionAt = now + 500;
    if (closeCardWarSettlementIfShown()) return;
    var Type = window.egret.getDefinitionByName("CardWarBattleManager");
    var manager = Type && Type.ins();
    if (!manager) return;
    var hand = gameViewShown("CardWarBattleChangeHandCardPanel") &&
      gameView("CardWarBattleChangeHandCardPanel");
    if (hand) {
      hand._changeIdxList = manager.getFirsthHandCardDataList(true).reduce(function (indices, card, index) {
        if (Number(card.cost) > 3) indices.push(index);
        return indices;
      }, []);
      dispatchGameTap(hand.confirmBtn);
      addLog("群雄争霸：舍弃费用大于3的初始卡牌");
      return;
    }
    var panel = gameViewShown("CardWarBattleMainPanel") && gameView("CardWarBattleMainPanel");
    if (!panel) {
      if (handleConquestMatch(now)) return;
      var g = window.GameGlobalYDXZ;
      var task = currentMainTask();
      var config = g.Config.KnightsMainTaskConfig[task.id];
      var story = Number(config.targetValue1) || 1;
      var target = Number(config.targetValue2) || 4;
      var cleared = Number(g.CardWarModel.getLevelByStory(story)) || 0;
      if (cleared >= target) {
        g.OpenBoxModel.refreshTask();
        return;
      }
      var next = cleared + 1;
      var info = gameViewShown("CardWarPveLevelInfoPanel") && gameView("CardWarPveLevelInfoPanel");
      if (info && info._config && Number(info._config.story) === story &&
        Number(info._config.stage) === next && info.challengeBtn.enabled !== false) {
        dispatchGameTap(info.challengeBtn);
        addLog("群雄争霸：挑战未通关关卡 " + story + "-" + next);
        conquestActionAt = now + 5000;
        return;
      }
      var Info = window.egret.getDefinitionByName("CardWarPveLevelInfoPanel");
      if (Info) gameViewManager().open(Info, story, next);
      return;
    }
    if (!panel.readyBtn || panel.readyBtn.visible === false) return;
    var cards = manager.selfHandCardDataList || [];
    var prepared = manager._selfReadyRecordDataList || [];
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (Number(card.cost) > Number(manager.selfCost) ||
        prepared.some(function (entry) { return entry.uid === card.uid; })) continue;
      var target = manager.checkCardTargetUseType(card.id);
      var sides = target === 2 || target === 102 ? [false] :
        target === 3 || target === 103 ? [false, true] : [true];
      for (var sideIndex = 0; sideIndex < sides.length; sideIndex++) {
        var own = sides[sideIndex];
        var ground = (own ? panel.selfShip : panel.otherShip).ground;
        var rows = Object.keys(ground._blockMap || {}).map(Number).sort(function (a,b) { return a-b; });
        for (var r = 0; r < rows.length; r++) {
          var row = rows[r];
          var columns = Object.keys(ground._blockMap[row]).map(Number).sort(function (a,b) { return a-b; });
          for (var c = 0; c < columns.length; c++) {
            var col = columns[c];
            if (!manager.checkReadyCardWithBlockPos(card.id, row, col, own, [])) continue;
            manager.setReadyCardEffect({ row: row, col: col, uid: card.uid,
              posIsSelf: own, isSelf: true }, true);
            return;
          }
        }
      }
    }
    dispatchGameTap(panel.readyBtn);
    addLog("群雄争霸：本轮布阵完成，开始战斗");
  }

  var warlordPrep = { pending: false, nextAt: 0, optimized: false };
  var parallelWarlord = { token: 0, timer: null };

  function warlordCardLabel(card) {
    if (!card) return "";
    var cfg = card.Config;
    if (!cfg) {
      try {
        var g = window.GameGlobalYDXZ;
        var table = g && g.Config &&
          (g.Config.WarlordConfig || g.Config.WarlordCardConfig || g.Config.KnightsWarlordConfig);
        cfg = table && table[card.id];
      } catch (e) {}
    }
    var name = "";
    try { name = cfg && cfg.name ? translatedText(cfg.name, "") : ""; } catch (e) {}
    var lvText = Number(card.level) > 0 ? (" Lv." + card.level) : "";
    if (name && name !== String(cfg && cfg.name)) {
      return name + "（" + card.id + lvText + "）";
    }
    return card.id + lvText;
  }

  function stepWarlordCardGrowth(now, tag, packsOnly) {
    var state = warlordPrep;
    if (state.pending || now < state.nextAt) return "wait";
    var g = window.GameGlobalYDXZ;
    if (!g || !g.OpenBoxModel || !g.WarlordModel ||
      typeof g.WarlordModel.getWarlordList !== "function") {
      return "unavailable";
    }
    var items = (g.Config && g.Config.KnightsItemConfig) || {};
    var ids = Object.keys(items);
    for (var i = 0; i < ids.length; i++) {
      var item = items[ids[i]];
      var name = translatedText(item.name, "");
      var count = Number(g.OpenBoxModel.getItemCountById(item.id)) || 0;
      if (!count || !/群雄/.test(name) || !/包|箱/.test(name) ||
        [1, 5].indexOf(Number(item.useType)) < 0) continue;
      state.pending = true;
      state.nextAt = now + 400;
      addParallelLog("warlord", tag + "：打开 " + name + " ×" + count +
        (Number(item.useType) === 5 ? "（自选包默认选择第一项）" : ""));
      gameRpc(g.OpenBoxModel, 10025, {
        index: item.id, count: count,
        selects: Number(item.useType) === 5 ? [0] : null
      }, 15000).then(function (reply) {
        if (!rpcSucceeded(reply)) {
          addParallelLog("warlord", "群雄道具开启失败：" + responseMessage(reply, "未知原因"), "warn");
          state.nextAt = Date.now() + 15000;
        }
      }).catch(function (error) {
        addParallelLog("warlord", "群雄道具开启异常：" + errorText(error), "warn");
        state.nextAt = Date.now() + 15000;
      }).finally(function () { state.pending = false; });
      return "acted";
    }
    if (packsOnly) return "idle";
    var model = g.WarlordModel;
    var cards = [];
    try { cards = model.getWarlordList() || []; } catch (e) {}
    if (!cards.length) return "idle";
    function enough(costs) {
      return Array.isArray(costs) && costs.length > 0 && costs.every(function (cost) {
        return g.OpenBoxModel.getItemCountById(cost.id) >= cost.count;
      });
    }
    var activate = cards.find(function (card) {
      var config = card.Config;
      return card.uid <= 0 && config && Number(config.activateType) === 1 &&
        enough(config.activateCost || []);
    });
    if (activate) {
      state.nextAt = now + 80;
      addParallelLog("warlord", tag + "：激活卡牌 " + warlordCardLabel(activate), "success");
      addParallelStat("warlord", "activates", 1);
      model.sendWarlordActive(activate.id);
      return "acted";
    }
    var upgrade = cards.find(function (card) {
      return card.uid > 0 && !card.IsLimitMaxLevel() && enough(card.getLevelUpCost());
    });
    if (upgrade) {
      state.pending = true;
      state.nextAt = now + 20;
      addParallelLog("warlord", tag + "：升级卡牌 " + warlordCardLabel(upgrade));
      addParallelStat("warlord", "upgrades", 1);
      var done = false;
      var finish = function () {
        if (done) return;
        done = true;
        state.pending = false;
        state.nextAt = Date.now() + 20;
      };
      setTimeout(finish, 4000);
      model.sendWarlordUpgrade(upgrade.uid, finish);
      return "acted";
    }
    return "idle";
  }

  function stopParallelWarlordLoop() {
    parallelWarlord.token += 1;
    if (parallelWarlord.timer) {
      clearTimeout(parallelWarlord.timer);
      parallelWarlord.timer = null;
    }
  }

  function startParallelWarlordLoop(token) {
    if(islandOnlyMode)return;
    stopParallelWarlordLoop();
    var loopToken = parallelWarlord.token;
    var tick = function () {
      parallelWarlord.timer = null;
      if (loopToken !== parallelWarlord.token || !running || token !== runToken) return;
      var delay = 1500;
      try {
        var res = stepWarlordCardGrowth(Date.now(), "群雄并行", false);
        delay = res === "acted" ? 40 : (res === "wait" ? 40 : 2000);
      } catch (e) {
        delay = 3000;
      }
      if (loopToken !== parallelWarlord.token || !running || token !== runToken) return;
      parallelWarlord.timer = setTimeout(tick, delay);
    };
    parallelWarlord.timer = setTimeout(tick, 400);
    addParallelLog("warlord", "群雄卡牌并行升级循环已启动", "success");
  }

  function prepareWarlordConquest(now) {
    var state = warlordPrep;
    if (state.optimized) return;
    var tip=gameViewShown("OpenBoxComfimTipWin")&&gameView("OpenBoxComfimTipWin");
    if(tip&&/^是否确认一键优化当前卡组[？?]?$/.test(String(tip.desLabel?.text||"").trim())){
      if(!state.confirmAt&&dispatchGameTap(tip.comfinBtn))state.confirmAt=now;
      if(!state.confirmAt||now-state.confirmAt>6000)setStatus("群雄争霸：等待确认一键优化卡组","warn");
      return;
    }
    if(state.confirmAt||gameViewShown("CardWarMatchedPanel")||gameViewShown("CardWarBattleMainPanel")){
      state.optimized=true;return;
    }
    if(state.askedAt){
      if(now-state.askedAt>=3000&&!tip)state.optimized=true;
      return;
    }
    if(tip)return;
    // 只等待打开背包里的群雄礼盒；卡牌激活/升级由后台并行循环同步完成，不再阻塞主线 #2802
    var res = stepWarlordCardGrowth(now, "群雄并行", true);
    if (res === "acted" || res === "wait" || res === "unavailable") return;
    state.nextAt = now + 800;
    var lineup = gameViewShown("CardWarLineupPanel") && gameView("CardWarLineupPanel");
    if (lineup && lineup.optimizeBtn) {
      if(dispatchGameTap(lineup.optimizeBtn))state.askedAt=now;
      setStatus("群雄争霸：等待卡组优化确认");
      return;
    }
    var Class = window.egret.getDefinitionByName("CardWarLineupPanel");
    if (Class) gameViewManager().open(Class);
  }

  var warlordUpgradeAt = 0;
  function advanceWarlordUpgrade(now) {
    if (now < warlordUpgradeAt) return;
    warlordUpgradeAt = now + 200;
    var g = window.GameGlobalYDXZ;
    var model = g.WarlordModel;
    if (!model || typeof model.getWarlordList !== "function") return;
    var cards = model.getWarlordList();
    var ready = cards.filter(function (card) {
      return card.uid > 0 && !card.IsLimitMaxLevel() &&
        card.getLevelUpCost().every(function (cost) {
          return g.OpenBoxModel.getItemCountById(cost.id) >= cost.count;
        });
    }).sort(function (a, b) { return a.level - b.level || a.id - b.id; });
    if (ready.length) {
      addLog("群雄升级：升级卡牌 " + warlordCardLabel(ready[0]));
      model.sendWarlordUpgrade(ready[0].uid, function () {
        g.OpenBoxModel.refreshTask();
      });
      return;
    }
    addLog("群雄升级等待：当前已激活卡牌的升级碎片不足", "warn");
    warlordUpgradeAt = now + 20000;
  }

  var warlordRecruitAt = 0;
  var warlordRecruitBuying = false;
  var warlordRecruitPackExhausted = false;
  var warlordRecruitPackUsed = {};
  var warlordRecruitPackFailed = {};
  function closeStaleCardWarOverlayIfShown() {
    var staleNames = ["CardWarBattleChangeHandCardPanel", "CardWarResultWin", "CardWarBattleEndWin"];
    var closed = false;
    try {
      var vm = gameViewManager();
      for (var i = 0; i < staleNames.length; i++) {
        var v = gameViewShown(staleNames[i]) && gameView(staleNames[i]);
        if (v) {
          if (typeof v.CloseSelf === "function") v.CloseSelf();
          else if (vm && typeof vm.close === "function") vm.close(v);
          closed = true;
        }
      }
    } catch (e) {}
    return closed;
  }

  function advanceWarlordRecruit(now) {
    if (now < warlordRecruitAt || warlordRecruitBuying) return;
    warlordRecruitAt = now + 1400;
    var g = window.GameGlobalYDXZ;
    var wm = g && g.WarlordModel;
    var ob = g && g.OpenBoxModel;
    if (closeStaleCardWarOverlayIfShown()) {
      addLog("群雄招募：已关闭残留的群雄逐鹿手牌/结算浮层", "info");
      return;
    }
    var confirm = gameViewShown("ConfirmInputCheckWin") && gameView("ConfirmInputCheckWin");
    if (confirm && confirm.textInput && confirm.numLabel && confirm.comfinBtn) {
      var digits = String(confirm.numLabel.text || "").trim();
      if (/^\d{3}$/.test(digits)) {
        confirm.textInput.text = digits;
        dispatchGameTap(confirm.comfinBtn);
        addLog("群雄招募：已填写游戏内数字确认并提交");
      }
      return;
    }
    if (clickTextButton(/^确认$|^确定$/)) {
      addLog("群雄招募：关闭/确认招募弹窗");
      return;
    }
    // 优先直接走 WarlordModel RPC 招募/刷新；池内出红卡且缺高级招募令时自动买群雄礼包拿下红卡
    if (wm && ob && wm.warlordPoolData && Array.isArray(wm.warlordPoolData.pool) && wm.warlordPoolData.pool.length &&
      typeof wm.sendPoolDrawRequest === "function") {
      var pool = wm.warlordPoolData;
      var base = (g.Config && g.Config.WarlordBaseConfig) || {};
      var available = pool.pool.filter(function (p) { return Number(p.status) !== 1; });
      var drawnCount = pool.pool.length - available.length;
      if (!available.length) {
        if (typeof wm.sendPoolRefreshRequest === "function") {
          wm.sendPoolRefreshRequest(1, 0, 0);
          addLog("群雄招募：当前卡池已抽完，自动免费刷新卡池");
          warlordRecruitAt = now + 1500;
        }
        return;
      }
      var drawCosts = Array.isArray(base.drawCost) ? base.drawCost : [];
      var diaCosts = Array.isArray(base.drawDiamondCost) ? base.drawDiamondCost : [];
      var cost = drawCosts[Math.min(drawnCount, drawCosts.length - 1)];
      var diaCost = diaCosts[Math.min(drawnCount, diaCosts.length - 1)];
      var hasTok = cost && Number(ob.getItemCountById(cost.id)) >= Number(cost.count || 0);
      var hasDia = cost && Number(cost.id) !== 15500001 && diaCost && Number(ob.getItemCountById(diaCost.id)) >= Number(diaCost.count || 0);
      var hasRedInPool = available.some(function (p) {
        try { return getPoolRewardQuality(p, g, true) >= 7; } catch (e) { return false; }
      });
      if (hasTok) {
        wm.sendPoolDrawRequest(1);
        addLog("群雄招募：直发招募请求（使用招募令" + (hasRedInPool ? "，池内有红卡" : "") + "）", "success");
        try { ob.refreshTask(); } catch (e) {}
        warlordRecruitAt = now + 1500;
        return;
      }
      // 池内出现红卡且缺高级招募令（15500001），或首抽就需要高级令：按 E3 群雄礼包配置自动购包
      if ((hasRedInPool || drawnCount === 0) && cost && Number(cost.id) === 15500001 && !warlordRecruitPackExhausted) {
        var e3Cfg = Object.assign({ buyLimitPack: true, packPlans: null }, loadDailyAdvCfg().e3 || {});
        if (e3Cfg.buyLimitPack !== false) {
          warlordRecruitBuying = true;
          warlordRecruitAt = now + 3500;
          var wDefs = getWarlordPackDefs(g);
          var wPlans = buildPackPlans(wDefs, e3Cfg.packPlans);
          buyNextConfiguredPack(g, wDefs, wPlans, warlordRecruitPackUsed, warlordRecruitPackFailed,
            "主线群雄招募", hasRedInPool ? "池内出现红卡且缺高级招募令" : "主线招募缺高级招募令").then(function (res) {
            if (res && res.ok) {
              addLog("群雄招募：已购礼包补充高级招募令，继续招募", "success");
            } else {
              warlordRecruitPackExhausted = true;
              addLog("群雄招募：缺高级招募令但未买到可用礼包：" + ((res && res.reason) || "无可用档位"), "warn");
            }
          }).catch(function () {
            warlordRecruitPackExhausted = true;
          }).finally(function () {
            warlordRecruitBuying = false;
            warlordRecruitAt = Date.now() + 1200;
          });
          return;
        }
      }
      if (hasDia) {
        wm.sendPoolDrawRequest(1);
        addLog("群雄招募：直发招募请求（使用钻石）", "success");
        try { ob.refreshTask(); } catch (e) {}
        warlordRecruitAt = now + 1500;
        return;
      }
      if (!hasRedInPool && drawnCount >= Math.max(1, Number(base.drawAbandonCount) || 1) && typeof wm.sendPoolRefreshRequest === "function") {
        wm.sendPoolRefreshRequest(1, 0, 0);
        addLog("群雄招募：当前抽次材料不足且无红卡，自动免费放弃并刷新卡池");
        warlordRecruitAt = now + 1500;
        return;
      }
    }
    var summon = walkGameDisplays(function (display) {
      if (display.visible === false) return null;
      return display.skinName === "WarlordSummonPanelSkin" ||
        (display.summonBtn && typeof display.onClickSummonBtn === "function") ? display : null;
    });
    if (summon && summon.summonBtn) {
      dispatchGameTap(summon.summonBtn);
      addLog("群雄招募：点击招募，等待结果及游戏内确认");
      warlordRecruitAt = now + 1500;
      return;
    }
    var Class = window.egret.getDefinitionByName("WarlordMainWin");
    var manager = gameViewManager();
    if (Class && manager) manager.open(Class, 2);
  }

  var cardWarQuestAt = 0;
  function advanceCardWarLadder(task, now) {
    if (now < cardWarQuestAt) return;
    cardWarQuestAt = now + 1200;
    if (closeCardWarSettlementIfShown()) return;
    var hand = gameViewShown("CardWarBattleChangeHandCardPanel") &&
      gameView("CardWarBattleChangeHandCardPanel");
    if (hand && hand.confirmBtn) {
      dispatchGameTap(hand.confirmBtn);
      addLog("群雄逐鹿天梯：确认初始手牌");
      return;
    }
    var battle = gameViewShown("CardWarBattleMainPanel") && gameView("CardWarBattleMainPanel");
    if (battle) {
      try {
        var warn = twinTowerPanel("WarnWin");
        if (warn && typeof warn.CloseSelf === "function") warn.CloseSelf();
      } catch (e) {}
      try {
        var BattleMgr = window.egret && typeof window.egret.getDefinitionByName === "function" &&
          window.egret.getDefinitionByName("CardWarBattleManager");
        var mgr = BattleMgr && typeof BattleMgr.ins === "function" && BattleMgr.ins();
        if (mgr && typeof mgr.giveUp === "function") {
          mgr.giveUp();
          addLog("群雄逐鹿天梯：已直接投降结算", "success");
          cardWarQuestAt = now + 1500;
          return;
        }
      } catch (e) {}
      if (battle.giveUpGr && battle.giveUpGr.visible !== false) {
        dispatchGameTap(battle.giveUpGr);
        addLog("群雄逐鹿天梯：进入对局后投降");
      }
      return;
    }
    if (gameViewShown("CardWarMatchingPanel") || gameViewShown("CardWarMatchedPanel")) return;
    var setup = gameViewShown("CardWarStartPanel") && gameView("CardWarStartPanel");
    if (setup && setup.challengeBtn) {
      dispatchGameTap(setup.challengeBtn);
      return;
    }
    var Class = window.egret.getDefinitionByName("CardWarStartPanel");
    var manager = gameViewManager();
    if (Class && manager) manager.open(Class);
  }

  var loopGenreNextAt = 0;
  var loopSecretExitAt = 0;
  function exitLoopSecretIfLeftover(task, config, now) {
    if (isLoopSecretTask(task, config)) return false;
    var g = window.GameGlobalYDXZ;
    var Manager = null;
    try {
      Manager = window.egret && typeof window.egret.getDefinitionByName === "function"
        ? window.egret.getDefinitionByName("LoopDuelGameMgr")
        : null;
    } catch (e) {}
    var mgr = Manager && typeof Manager.ins === "function" ? Manager.ins() : null;
    var fsmRunning = false;
    try {
      fsmRunning = !!(mgr && mgr._procedureFsm &&
        typeof mgr._procedureFsm.IsRunning === "function" &&
        mgr._procedureFsm.IsRunning());
    } catch (e) {}
    var leftoverPanels = [
      "LoopDuelResultWin",
      "LoopDuelGenreWin",
      "LoopDuelGameWin",
      "LoopDuelMainWin",
      "LoopDuelWin"
    ];
    var shownPanel = null;
    for (var i = 0; i < leftoverPanels.length; i++) {
      if (gameViewShown(leftoverPanels[i])) {
        shownPanel = leftoverPanels[i];
        break;
      }
    }
    if (!fsmRunning && !shownPanel) return false;
    if (now < loopSecretExitAt) return true;
    loopSecretExitAt = now + 1200;
    addLog("循环秘境任务已完成，先退出循环秘境再继续后续主线", "warn");
    try {
      if (g && g.LoopDuelModel && typeof g.LoopDuelModel.sendLoopDuelEnd === "function") {
        g.LoopDuelModel.sendLoopDuelEnd(function () {});
      }
      if (g && g.LoopDuelModel && typeof g.LoopDuelModel.ClearRennector === "function") {
        g.LoopDuelModel.ClearRennector();
      }
    } catch (e) {}
    try {
      if (fsmRunning && typeof mgr.ExitGame === "function") {
        mgr.ExitGame();
      }
    } catch (e) {}
    try {
      var vm = gameViewManager();
      for (var j = 0; j < leftoverPanels.length; j++) {
        var view = gameViewShown(leftoverPanels[j]) && gameView(leftoverPanels[j]);
        if (view) {
          if (typeof view.CloseSelf === "function") view.CloseSelf();
          else if (vm && typeof vm.close === "function") vm.close(view);
        }
      }
    } catch (e) {}
    return true;
  }

  var loopResumeNextAt = 0;
  function advanceLoopSecretTutorial(token) {
    var now = Date.now();
    var panel = gameViewShown("LoopDuelGenreWin") && gameView("LoopDuelGenreWin");
    if (panel && now >= loopGenreNextAt) {
      var guide = guideSnapshot();
      if (guide && guide.active && driveCurrentGuide(token)) return;
      var list = panel.list;
      var provider = list && list.dataProvider;
      var item = provider && provider.length > 0 && provider.getItemAt(0);
      var EventType = window.eui && window.eui.ItemTapEvent;
      if (item && EventType && list.touchChildren !== false) {
        loopGenreNextAt = now + 3000;
        var event = new EventType(EventType.ITEM_TAP);
        event.item = item;
        event.itemIndex = 0;
        list.dispatchEvent(event);
        addLog("循环秘境：自动选择第一个可用祝福");
        return;
      }
    }
    // 选完祝福或进入循环秘境后，若卡在暂停状态或 StartLoop 新手引导导致角色静止不走，自动解除暂停并启动寻路移动
    if (now < loopResumeNextAt) return;
    try {
      var Manager = window.egret && typeof window.egret.getDefinitionByName === "function"
        ? window.egret.getDefinitionByName("LoopDuelGameMgr") : null;
      var mgr = Manager && typeof Manager.ins === "function" ? Manager.ins() : null;
      var fsm = mgr && mgr._procedureFsm;
      if (!mgr || !fsm || typeof fsm.IsRunning !== "function" || !fsm.IsRunning()) return;
      var didResume = false;
      if (mgr.pauseProtagonistMove && typeof mgr.SetPauseProtagonistMove === "function") {
        mgr.SetPauseProtagonistMove(false);
        didResume = true;
      }
      var curState = fsm._currentState || fsm.currentState || (typeof fsm.GetCurrentState === "function" ? fsm.GetCurrentState() : null);
      if (curState && typeof curState.StartFindNextTile === "function" && curState._nextTile == null) {
        var g2 = guideSnapshot();
        if (g2 && g2.active) {
          try { driveCurrentGuide(token); } catch (e) {}
        }
        curState.StartFindNextTile();
        didResume = true;
      }
      if (didResume) {
        loopResumeNextAt = now + 2000;
        addLog("循环秘境：已自动解除暂停并启动角色行进", "success");
      }
    } catch (e) {}
  }

  var loopSecretState = { nextAt: 0, pending: false, startedKey: "" };
  function isLoopSecretTask(task, config) {
    return Number(task && task.id) === 2602 || Number(config && config.type) === 112;
  }
  function startLoopSecretTask(task, token) {
    var state = loopSecretState;
    var now = Date.now();
    if (state.pending || now < state.nextAt) return;
    state.nextAt = now + 10000;
    var g = window.GameGlobalYDXZ;
    var model = g.LoopDuelModel;
    if (!model || typeof model.sendLoopDuelStart !== "function") {
      addLog("循环秘境：等待玩法接口加载", "warn");
      return;
    }
    var key = token + ":" + task.id;
    if (state.startedKey === key || model.reconnectData) {
      g.OpenBoxModel.refreshTask();
      return;
    }
    var level = Number(model.level);
    if (!Number.isInteger(level) || level < 1) {
      addLog("循环秘境：等待章节数据同步", "warn");
      return;
    }
    var heroes = model.getEinherjarList();
    if (!heroes || !heroes.length) {
      addLog("循环秘境：当前没有可出战的战魂", "warn");
      return;
    }
    var hero = heroes[0];
    if (hero.uid === undefined || hero.uid === null || String(hero.uid) === "0") {
      addLog("循环秘境：战魂数据尚未同步", "warn");
      return;
    }
    var Manager = window.egret.getDefinitionByName("LoopDuelGameMgr");
    var StartProcedure = window.egret.getDefinitionByName("LoopDuelProcedureStartGame");
    var manager = Manager && Manager.ins();
    if (!manager || !manager._procedureFsm || !StartProcedure) {
      addLog("循环秘境：等待对局界面加载", "warn");
      return;
    }
    if (manager._procedureFsm.IsRunning()) return;
    state.pending = true;
    addLog("循环秘境：使用战魂 " + hero.id + " 开始第 " + level + " 章挑战");
    gameRpc(model, 11600, { id: level, uid: hero.uid, type: 0 }, 15000)
      .then(function (reply) {
        if (!rpcSucceeded(reply)) {
          addLog("循环秘境启动失败：" + responseMessage(reply, "服务器拒绝挑战"), "warn");
          return;
        }
        if (!(Number(reply.challengeId) > 0) || !reply.map || !reply.attrs) {
          addLog("循环秘境未进入：服务器没有返回有效挑战数据：" +
            responseMessage(reply, "缺少 challengeId、map 或 attrs"), "warn");
          return;
        }
        var data = model.convertStartGameData(reply);
        manager._procedureFsm.Start(StartProcedure, false, data);
        if (!manager._procedureFsm.IsRunning()) {
          addLog("循环秘境未进入：对局流程未启动", "warn");
          return;
        }
        state.startedKey = key;
        addLog("循环秘境对局流程已启动，等待主线进度刷新", "success");
        g.OpenBoxModel.refreshTask();
      }).catch(function (error) {
        addLog("循环秘境启动异常：" + errorText(error), "warn");
      }).finally(function () {
        state.pending = false;
        state.nextAt = Date.now() + 5000;
      });
  }

  var huntTaskState = {
    nextAt: 0,
    nextLogAt: 0,
    running: false,
    attempts: 0
  };

  function startHuntTask(task, config, token) {
    var now = Date.now();
    if (huntTaskState.running || now < huntTaskState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.FishingModel;
    if (!model || typeof model.Rpc !== "function") {
      if (now >= huntTaskState.nextLogAt) {
        huntTaskState.nextLogAt = now + 15000;
        addLog("暂未找到捕猎接口 FishingModel，等待游戏界面加载完成", "warn");
      }
      huntTaskState.nextAt = now + 4000;
      return false;
    }
    if (model._fishSyncPending) {
      huntTaskState.nextAt = now + 3000;
      return false;
    }
    if (!model.info || model._fishNeedsSync) {
      try { model.recoverFishState(); } catch (e) {}
      if (now >= huntTaskState.nextLogAt) {
        huntTaskState.nextLogAt = now + 10000;
        addLog("正在同步捕猎数据，稍后自动开始捕猎", "warn");
      }
      huntTaskState.nextAt = now + 3000;
      return false;
    }
    var pending = [];
    try { pending = model.currentFishInfoList || []; } catch (e) {}
    if (pending.length > 0) {
      if (now >= huntTaskState.nextLogAt) {
        huntTaskState.nextLogAt = now + 20000;
        addLog("捕猎暂有未处理猎物，先等待捕猎动画结算", "warn");
      }
      huntTaskState.nextAt = now + 4000;
      return false;
    }
    var energyCost = 1;
    try {
      energyCost = Number(g.Config.KnightsSettingConfig.FishCostEnergy) || 1;
    } catch (e) {}
    var energy = 0;
    try {
      energy = Number(g.OpenBoxModel.getItemCountById(12300000)) || 0;
    } catch (e) {}
    if (model.IsFishingUseBread && model.IsFishingUseBread() &&
      energy < energyCost) {
      if (now >= huntTaskState.nextLogAt) {
        huntTaskState.nextLogAt = now + 30000;
        addLog("捕猎暂停：体力不足，需要 " + energyCost +
          "，现有 " + energy, "warn");
      }
      huntTaskState.nextAt = now + 8000;
      return false;
    }
    huntTaskState.running = true;
    huntTaskState.attempts += 1;
    addLog("进行捕猎：第 " + huntTaskState.attempts + " 次");
    setStatus("正在执行主线：" + mainTaskSummary(task));
    gameRpc(model, 10811, { count: 1 }, 15000).then(function (reply) {
      huntTaskState.running = false;
      if (!rpcSucceeded(reply)) {
        addLog("捕猎失败：" +
          responseMessage(reply, "未知原因"), "warn");
        huntTaskState.nextAt = Date.now() + 5000;
        return;
      }
      if (reply.slots) model.info.slots = reply.slots;
      if (reply.data) model.info.fish = reply.data;
      try {
        if (typeof model.consumeNowBait === "function") {
          model.consumeNowBait();
        }
      } catch (e) {}
      addLog("捕猎投放完成，等待任务进度刷新", "success");
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      huntTaskState.nextAt = Date.now() + 3500;
    }).catch(function (error) {
      huntTaskState.running = false;
      huntTaskState.nextAt = Date.now() + 6000;
      addLog("捕猎请求异常：" + errorText(error), "error");
    });
    return true;
  }

  var towerTaskState = {
    nextAt: 0,
    nextLogAt: 0,
    attempts: 0,
    running: false,
    skillPickedFor: ""
  };

  function startTowerTask(task, config, token) {
    var now = Date.now();
    if (towerTaskState.running || now < towerTaskState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var tower = g && g.TowerModel;
    var fightModel = g && g.CkFightingModel;
    if (!tower || !fightModel || typeof fightModel.Rpc !== "function") {
      if (now >= towerTaskState.nextLogAt) {
        towerTaskState.nextLogAt = now + 15000;
        addLog("暂未找到魔塔接口，等待游戏界面加载完成", "warn");
      }
      towerTaskState.nextAt = now + 4000;
      return false;
    }
    var info = null;
    try { info = tower.getInfoData(); } catch (e) {}
    if (!info) {
      if (now >= towerTaskState.nextLogAt) {
        towerTaskState.nextLogAt = now + 15000;
        addLog("魔塔数据尚未同步，等待下一次刷新", "warn");
      }
      towerTaskState.nextAt = now + 4000;
      return false;
    }
    var hasPendingSkill = false;
    try { hasPendingSkill = !!tower.checkHavePendingSkill(); } catch (e) {}
    if (hasPendingSkill) {
      var skillKey = String(Number(task && task.id) || 0) + ":" +
        String(Number(info.layer) || 0);
      if (towerTaskState.skillPickedFor !== skillKey) {
        towerTaskState.skillPickedFor = skillKey;
        try {
          tower.sendSelectSkill(0, 0);
          addLog("魔塔：自动选择第一个可获得技能");
        } catch (e) {
          addLog("魔塔技能选择失败：" + errorText(e), "warn");
        }
        towerTaskState.nextAt = now + 2000;
        return true;
      }
      if (now >= towerTaskState.nextLogAt) {
        towerTaskState.nextLogAt = now + 15000;
        addLog("魔塔仍有待选技能，等待技能选择确认", "warn");
      }
      towerTaskState.nextAt = now + 3000;
      return false;
    }
    var enemyId = 0;
    var level = 1;
    try { enemyId = Number(tower.getEnemyId()) || 0; } catch (e) {}
    try { level = Number(tower.getTowerLevel()) || 1; } catch (e) {}
    if (enemyId <= 0) {
      if (now >= towerTaskState.nextLogAt) {
        towerTaskState.nextLogAt = now + 20000;
        addLog("魔塔没有可挑战的敌人，等待刷新", "warn");
      }
      towerTaskState.nextAt = now + 5000;
      return false;
    }
    towerTaskState.running = true;
    towerTaskState.attempts += 1;
    addLog("挑战魔塔：第 " + towerTaskState.attempts + " 次，第 " +
      level + " 层");
    gameRpc(fightModel, 10600, {
      type: 104,
      enemyid: String(enemyId),
      index: level,
      gm: false,
      rewardType: 0
    }, 15000).then(function (reply) {
      towerTaskState.running = false;
      if (!rpcSucceeded(reply)) {
        addLog("魔塔挑战失败：" +
          responseMessage(reply, "未知原因"), "warn");
        towerTaskState.nextAt = Date.now() + 5000;
        return;
      }
      addLog("魔塔挑战完成" +
        (reply && reply.win === 1 ? "，战斗胜利" : "，等待任务进度刷新"),
        reply && reply.win === 1 ? "success" : "info");
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      towerTaskState.nextAt = Date.now() + 2500;
    }).catch(function (error) {
      towerTaskState.running = false;
      towerTaskState.nextAt = Date.now() + 6000;
      addLog("魔塔挑战请求异常：" + errorText(error), "error");
    });
    return true;
  }

  var lairBossTaskState = {
    nextAt: 0,
    nextLogAt: 0,
    attempts: 0,
    lastTaskId: 0,
    running: false
  };

  function startLairBossTask(task, config, token) {
    var now = Date.now();
    if (lairBossTaskState.running || now < lairBossTaskState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var bossModel = g && g.LairBossModel;
    var fightModel = g && g.CkFightingModel;
    if (!bossModel || !fightModel || typeof fightModel.Rpc !== "function") {
      if (now >= lairBossTaskState.nextLogAt) {
        lairBossTaskState.nextLogAt = now + 15000;
        addLog("暂未找到洞穴探宝接口，等待游戏界面加载完成", "warn");
      }
      lairBossTaskState.nextAt = now + 4000;
      return false;
    }
    var info = bossModel.bossData || {};
    var bossId = Number(info.id) || 0;
    var counts = Number(info.counts) || 0;
    if (bossId <= 0) {
      if (now >= lairBossTaskState.nextLogAt) {
        lairBossTaskState.nextLogAt = now + 20000;
        addLog("洞穴探宝暂未开启：没有可挑战的洞穴首领", "warn");
      }
      lairBossTaskState.nextAt = now + 5000;
      return false;
    }
    if (counts <= 0) {
      if (now >= lairBossTaskState.nextLogAt) {
        lairBossTaskState.nextLogAt = now + 30000;
        addLog("洞穴探宝次数已用完，等待次数刷新", "warn");
      }
      lairBossTaskState.nextAt = now + 8000;
      return false;
    }
    lairBossTaskState.running = true;
    lairBossTaskState.attempts += 1;
    if (lairBossTaskState.lastTaskId !== Number(task && task.id)) {
      lairBossTaskState.lastTaskId = Number(task && task.id) || 0;
      lairBossTaskState.attempts = 1;
    }
    addLog("挑战洞穴探宝：第 " + lairBossTaskState.attempts + " 次，首领 " + bossId);
    setStatus("正在执行主线：" + mainTaskSummary(task));
    gameRpc(fightModel, 10600, {
      type: 113,
      enemyid: String(bossId),
      index: 0,
      gm: false,
      rewardType: 0
    }, 15000).then(function (reply) {
      lairBossTaskState.running = false;
      if (!rpcSucceeded(reply)) {
        addLog("洞穴探宝挑战失败：" +
          responseMessage(reply, "未知原因"), "warn");
        lairBossTaskState.nextAt = Date.now() + 5000;
        return;
      }
      addLog("洞穴探宝挑战完成" +
        (reply && reply.win === 1 ? "，战斗胜利" : "，等待任务进度刷新"),
        reply && reply.win === 1 ? "success" : "info");
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      lairBossTaskState.nextAt = Date.now() + 2500;
    }).catch(function (error) {
      lairBossTaskState.running = false;
      lairBossTaskState.nextAt = Date.now() + 6000;
      addLog("洞穴探宝请求异常：" + errorText(error), "error");
    });
    return true;
  }

// ===== 魔兽（战宠）主线：孵化 / 合成 / 出战 =====
  function warcraftModel() {
    var holders = [];
    try { if (window.GameGlobalYDXZ) holders.push(window.GameGlobalYDXZ); } catch (e) {}
    try { if (window.rf) holders.push(window.rf); } catch (e) {}
    try { var resolved = resolveGameBinding("rf"); if (resolved) holders.push(resolved); } catch (e) {}
    for (var i = 0; i < holders.length; i++) {
      var holder = holders[i];
      if (!holder) continue;
      var model = holder.PetModel;
      if (!model) continue;
      if (typeof model.Rpc === "function" &&
        typeof model.sendWarcraftSummonRequest === "function") return model;
    }
    return null;
  }

  function warcraftConfigRoot() {
    var holders = [];
    try { if (window.GameGlobalYDXZ) holders.push(window.GameGlobalYDXZ); } catch (e) {}
    try { if (window.rf) holders.push(window.rf); } catch (e) {}
    try { var resolved = resolveGameBinding("rf"); if (resolved) holders.push(resolved); } catch (e) {}
    for (var i = 0; i < holders.length; i++) {
      var holder = holders[i];
      if (!holder || !holder.Config) continue;
      var cfg = holder.Config;
      if (cfg.KnightsWarcraftConfig ||
        cfg.KnightsWarcraftEggConfig ||
        cfg.KnightsWarcraftBaseConfig) return cfg;
    }
    try { return window.GameGlobalYDXZ.Config; } catch (e) { return null; }
  }

  function warcraftConfigTable() {
    var cfg = warcraftConfigRoot();
    return (cfg && cfg.KnightsWarcraftConfig) || {};
  }

  function warcraftPetName(pet) {
    var table = warcraftConfigTable();
    var cfg = pet && table[pet.id];
    var text = "";
    try { text = translatedText(cfg && cfg.name, ""); } catch (e) {}
    if (text && text !== String(cfg && cfg.name)) return text;
    return "魔兽" + ((pet && pet.id) || "");
  }

  function warcraftTaskKind(config) {
    var type = config ? Number(config.type) || 0 : 0;
    if (type === 101) return "hatch";
    if (type === 102) return "compose";
    if (type === 103) return "deploy";
    var desc = "";
    try { desc = translatedText(config && config.desc, ""); } catch (e) {}
    if (/孵化|召唤/.test(desc)) return "hatch";
    if (/合成|进阶/.test(desc)) return "compose";
    if (/出战|上阵|助战/.test(desc)) return "deploy";
    return "";
  }

  function isWarcraftTask(task, config) {
    if (!task) return false;
    var type = config ? Number(config.type) || 0 : 0;
    var id = Number(task.id) || 0;
    if (type === 113 || type === 141 || type === 142 ||
      id === 2701 || id === 2702 || id === 2703) return false;
    if (type === 101 || type === 102 || type === 103) return true;
    var desc = "";
    try { desc = translatedText(config && config.desc, ""); } catch (e) {}
    return /魔兽/.test(desc);
  }

  // ===== 战宠（PartnerModel）主线：#2702 培养 / #2703 上阵 =====
  function isPartnerTrainTask(task, config) {
    if (!task) return false;
    var type = config ? Number(config.type) || 0 : 0;
    if (type === 141 || Number(task.id) === 2702) return true;
    var desc = "";
    try { desc = translatedText(config && config.desc, ""); } catch (e) {}
    return /培养.*战宠|战宠.*培养/.test(desc);
  }

  function isPartnerOutboundTask(task, config) {
    if (!task) return false;
    var type = config ? Number(config.type) || 0 : 0;
    if (type === 142 || Number(task.id) === 2703) return true;
    var desc = "";
    try { desc = translatedText(config && config.desc, ""); } catch (e) {}
    return /(上阵|出战|助战).*战宠|战宠.*(上阵|出战|助战)/.test(desc);
  }

  var partnerTaskState = {
    nextAt: 0,
    nextLogAt: 0
  };

  function partnerTaskWarn(now, text) {
    if (now >= partnerTaskState.nextLogAt) {
      partnerTaskState.nextLogAt = now + 15000;
      addLog(text, "warn");
    }
  }

  function partnerListFromModel(model) {
    var list = [];
    try {
      if (typeof model.getSortPartners === "function") {
        list = model.getSortPartners() || [];
      }
    } catch (e) {}
    if ((!list || !list.length) && model._partners) {
      try { list = Object.values(model._partners); } catch (e) {}
    }
    return (list || []).filter(function (p) { return p && p.uid; });
  }

  function partnerFeedCompatible(g, feed, partner) {
    if (!feed) return false;
    var mTypes = feed.mutationType || [];
    if (!mTypes.length) return true;
    var mutCfg = (g.Config && g.Config.PartnerMutationConfig) || {};
    var pType = 0;
    try { pType = typeof partner.getType === "function" ? partner.getType() : 0; } catch (e) {}
    var mQuals = feed.mutationQuality || [];
    for (var i = 0; i < mTypes.length; i++) {
      var byType = mutCfg[mTypes[i]];
      if (!byType) continue;
      for (var j = 0; j < mQuals.length; j++) {
        var row = byType[mQuals[j]];
        if (row && (Number(row.specific) === 0 || Number(row.specific) === Number(pType))) {
          return true;
        }
      }
    }
    return false;
  }

  function pickPartnerFeedItem(g, partner) {
    var table = (g.Config && g.Config.PartnerFeedConfig) || {};
    var ob = g.OpenBoxModel;
    if (!ob || typeof ob.getItemCountById !== "function") return 0;
    var candidates = Object.keys(table).map(Number).filter(function (id) {
      var row = table[id];
      if (!row || Number(ob.getItemCountById(id)) < 1) return false;
      return partnerFeedCompatible(g, row, partner);
    });
    if (!candidates.length) return 0;
    // 优先消耗普通培养果（showType === 1），再按经验从小到大，避免浪费高级果
    candidates.sort(function (a, b) {
      var ra = table[a] || {};
      var rb = table[b] || {};
      var sa = Number(ra.showType) === 1 ? 0 : 1;
      var sb = Number(rb.showType) === 1 ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return (Number(ra.exp) || 0) - (Number(rb.exp) || 0) || a - b;
    });
    return candidates[0];
  }

  function startPartnerTrainTask(task, config, token) {
    var now = Date.now();
    if (now < partnerTaskState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.PartnerModel;
    if (!model || typeof model.requestTrainParnter !== "function") {
      partnerTaskWarn(now, "战宠培养：等待 PartnerModel 加载");
      partnerTaskState.nextAt = now + 3000;
      return false;
    }
    var partners = partnerListFromModel(model).filter(function (p) {
      try {
        if (typeof p.isMaxLevel === "function" && p.isMaxLevel()) return false;
      } catch (e) {}
      return true;
    });
    if (!partners.length) {
      partnerTaskWarn(now, "战宠培养：暂无可培养的未满级战宠");
      partnerTaskState.nextAt = now + 5000;
      return false;
    }
    // 优先选没有待确认新技能（temp）的战宠，并优先选已上阵战宠
    partners.sort(function (a, b) {
      var ta = a.temp ? 1 : 0;
      var tb = b.temp ? 1 : 0;
      if (ta !== tb) return ta - tb;
      var oa = (typeof model.isInOutbound === "function" && model.isInOutbound(a.uid)) ? 0 : 1;
      var ob = (typeof model.isInOutbound === "function" && model.isInOutbound(b.uid)) ? 0 : 1;
      if (oa !== ob) return oa - ob;
      return (Number(a.lv) || 0) - (Number(b.lv) || 0);
    });
    var chosen = null;
    var itemId = 0;
    for (var i = 0; i < partners.length; i++) {
      var feedId = pickPartnerFeedItem(g, partners[i]);
      if (feedId > 0) {
        chosen = partners[i];
        itemId = feedId;
        break;
      }
    }
    if (!chosen || !itemId) {
      partnerTaskWarn(now, "战宠培养：背包内暂无可用的战宠培养材料");
      partnerTaskState.nextAt = now + 8000;
      return false;
    }
    partnerTaskState.nextAt = now + 1800;
    setStatus("正在执行主线：" + mainTaskSummary(task));
    try {
      model.requestTrainParnter(chosen.uid, itemId);
      addLog("战宠培养：培养战宠 #" + chosen.id + "（材料 " + itemId + "）", "success");
      setTimeout(function () {
        if (!running || token !== runToken) return;
        try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      }, 900);
      return true;
    } catch (e) {
      addLog("战宠培养请求异常：" + errorText(e), "error");
      partnerTaskState.nextAt = now + 5000;
      return false;
    }
  }

  function startPartnerOutboundTask(task, config, token) {
    var now = Date.now();
    if (now < partnerTaskState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.PartnerModel;
    if (!model || typeof model.requestOutboundParnter !== "function") {
      partnerTaskWarn(now, "战宠上阵：等待 PartnerModel 加载");
      partnerTaskState.nextAt = now + 3000;
      return false;
    }
    var emptyPos = null;
    try { emptyPos = model.getEmptyPos(); } catch (e) {}
    var candidates = partnerListFromModel(model).filter(function (p) {
      try {
        return typeof model.getOutboundPos === "function"
          ? model.getOutboundPos(p.uid) == null
          : !(typeof model.isInOutbound === "function" && model.isInOutbound(p.uid));
      } catch (e) { return true; }
    });
    if (emptyPos == null) {
      partnerTaskWarn(now, "战宠上阵：当前没有空闲上阵位，刷新任务进度");
      try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      partnerTaskState.nextAt = now + 4000;
      return false;
    }
    if (!candidates.length) {
      partnerTaskWarn(now, "战宠上阵：暂无未上阵的战宠");
      partnerTaskState.nextAt = now + 5000;
      return false;
    }
    var target = candidates[0];
    partnerTaskState.nextAt = now + 1800;
    setStatus("正在执行主线：" + mainTaskSummary(task));
    try {
      model.requestOutboundParnter(target.uid, emptyPos);
      addLog("战宠上阵：将战宠 #" + target.id + " 上阵到位置 " + emptyPos, "success");
      setTimeout(function () {
        if (!running || token !== runToken) return;
        try { g.OpenBoxModel.refreshTask(); } catch (e) {}
      }, 900);
      return true;
    } catch (e) {
      addLog("战宠上阵请求异常：" + errorText(e), "error");
      partnerTaskState.nextAt = now + 5000;
      return false;
    }
  }

  // ===== 异界争锋练习（AutoChess，#2402 后解锁秘宝前置） =====
  var autoChessPracticeState = {
    running: false,
    nextAt: 0,
    nextLogAt: 0
  };

  function needsAutoChessPractice(g) {
    var ob = g && g.OpenBoxModel;
    if (!ob || typeof ob.isTaskIdComplete !== "function") return false;
    try {
      if (!ob.isTaskIdComplete(2402)) return false;
      return ob.autoChessPracticeCompleted === false ||
        !!ob.autoChessPracticeCompletionNotice;
    } catch (e) {
      return false;
    }
  }

  function autoChessRpcHost(g) {
    if (g && g.AutoChessModel && typeof g.AutoChessModel.Rpc === "function") {
      return g.AutoChessModel;
    }
    try {
      var Cls = window.egret && typeof window.egret.getDefinitionByName === "function" &&
        window.egret.getDefinitionByName("AutoChessModel");
      var ins = Cls && typeof Cls.ins === "function" && Cls.ins();
      if (ins && typeof ins.Rpc === "function") return ins;
    } catch (e) {}
    return g && g.OpenBoxModel && typeof g.OpenBoxModel.Rpc === "function"
      ? g.OpenBoxModel : null;
  }

  function startAutoChessPracticeTask(token) {
    var now = Date.now();
    if (autoChessPracticeState.running || now < autoChessPracticeState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var ob = g && g.OpenBoxModel;
    if (!ob) return false;

    // 练习已完成，等待/触发解锁秘宝提示
    if (ob.autoChessPracticeCompletionNotice) {
      autoChessPracticeState.nextAt = now + 1500;
      setStatus("正在执行主线：完成异界争锋练习并解锁秘宝");
      try {
        var main = gameView("OpenBoxMainWin") || gameView("MainScene");
        if (main && typeof main.playAutoChessPracticeUnlocks === "function") {
          main.playAutoChessPracticeUnlocks();
        }
      } catch (e) {}
      try {
        if (ob.autoChessPracticeCompletionNotice &&
          typeof ob.dismissAutoChessPracticeCompletionNotice === "function") {
          ob.dismissAutoChessPracticeCompletionNotice();
        }
        ob.refreshTask();
      } catch (e) {}
      addLog("异界争锋练习已完成，正在解锁秘宝板块", "success");
      return true;
    }

    var rpcHost = autoChessRpcHost(g);
    if (!rpcHost) {
      if (now >= autoChessPracticeState.nextLogAt) {
        autoChessPracticeState.nextLogAt = now + 15000;
        addLog("异界争锋练习：等待游戏网络接口就绪", "warn");
      }
      autoChessPracticeState.nextAt = now + 3000;
      return false;
    }

    autoChessPracticeState.running = true;
    setStatus("正在执行主线：完成一场异界争锋练习（0/1）");
    addLog("检测到异界争锋练习引导，开始自动完成练习");
    gameRpc(rpcHost, 15105, {}, 15000).then(function (startReply) {
      if (!startReply || Number(startReply.result) !== 0 || !startReply.practiceToken) {
        throw new Error("申请练习令牌失败：" + responseMessage(startReply, "无 practiceToken"));
      }
      return gameRpc(rpcHost, 15105, { practiceToken: startReply.practiceToken }, 15000);
    }).then(function (endReply) {
      if (!endReply || (endReply.result !== undefined && Number(endReply.result) !== 0)) {
        throw new Error("提交练习结算失败：" + responseMessage(endReply, "未知原因"));
      }
      addLog("异界争锋练习结算完成，同步状态解锁秘宝", "success");
      return gameRpc(rpcHost, 15100, {}, 15000).catch(function () { return null; });
    }).then(function (infoReply) {
      autoChessPracticeState.running = false;
      autoChessPracticeState.nextAt = Date.now() + 1200;
      try {
        if (infoReply && typeof rpcHost.onAutoChessInfoRequest === "function") {
          rpcHost.onAutoChessInfoRequest(infoReply);
        }
        if (infoReply && infoReply.practiceCompleted === true && ob.autoChessPracticeCompleted !== true) {
          ob.autoChessPracticeCompleted = true;
        }
        ob.refreshTask();
      } catch (e) {}
    }).catch(function (error) {
      autoChessPracticeState.running = false;
      autoChessPracticeState.nextAt = Date.now() + 5000;
      addLog("异界争锋练习失败：" + errorText(error), "warn");
    });
    return true;
  }

  // ===== 160级自动任务：秘境寻宝 + 活动礼包 + 定制礼包 + 幸运转盘 =====
  var lv160State = {
    running: false,
    doneActor: "",
    boughtSecret648: false
  };

  var lastVoucherPayAt = 0;
  var voucherPayQueue = Promise.resolve();

  function monsterAssistsGoalReached(g, targetLv) {
    var pm = g && g.PetModel, configs = g && g.Config && g.Config.KnightsWarcraftConfig || {};
    var needLv = Math.max(1, Number(targetLv) || 300);
    if (!pm || !Array.isArray(pm.petList)) return false;
    var byUid = {};
    pm.petList.forEach(function (p) { if (p && Number(p.uid) > 0) byUid[Number(p.uid)] = p; });
    var assists = (pm.petAssistList || []).map(function (uid) { return byUid[Number(uid)]; }).filter(function (p) {
      return p && !p.inBag && configs[p.id] && Number(configs[p.id].type) === 1;
    });
    if (assists.length < 3) return false;
    return assists.slice(0, 3).every(function (p) { return Number(p.lv || 0) >= needLv; });
  }
  function monsterPurchaseGoalReached(g, eggOnly) {
    var pm = g && g.PetModel, configs = g && g.Config && g.Config.KnightsWarcraftConfig || {}, families = {};
    (pm && pm.petList || []).forEach(function (p) {
      var c = p && configs[p.id];
      if (!c || Number(c.type) !== 1 || Number(c.quality) < 9 || p.inBag || (!eggOnly && Number(p.enhanceLv || 0) < 25)) return;
      var key = Number(p.id) >= 70000 ? "sp_" + Math.floor((Number(p.id) % 10000) / 100) : String(c.name || Math.floor(Number(p.id) / 100));
      families[key] = true;
    });
    if (Object.keys(families).length < 4) return false;
    // 3只助战魔兽未全部达到300级前，不视为买蛋/买包目标达成（继续买蛋开经验精灵喂养助战）
    return monsterAssistsGoalReached(g, Number(recruitPowerCaps.petAssistLv) || 300);
  }
  function monsterPurchaseDenied(g, payId, label) {
    var config = g && g.Config || {}, id = Number(payId), pay = (config.PayItemsConfig || {})[id] || {};
    var packs = config.KnightsPackageConfig || {}, goods = config.KnightsShopGoodsConfig || {};
    const hasEgg = pkg => Array.isArray(pkg?.item) && pkg.item.some(n => +n >= 301000001 && +n <= 301000003);
    const hasOre = pkg => Array.isArray(pkg?.item) && pkg.item.some(n => +n >= 304000000 && +n <= 304999999);
    const isEggPack = (id >= 608061 && id <= 608066) || /魔兽蛋|魔兽成长|魔兽限时礼包/.test(String(label || "") + String(pay.nameCN || "")) || hasEgg(packs[id]) ||
      Object.values(goods).some(row => +row?.payId === id && hasEgg(packs[row.id]));
    const isOrePack = [400043, 400044, 643005, 643006].indexOf(id) >= 0 || /魔能矿|魔兽强化礼包/.test(String(label || "") + String(pay.nameCN || "")) ||
      (!isEggPack && (hasOre(packs[id]) || Object.values(goods).some(row => +row?.payId === id && hasOre(packs[row.id]))));
    // 四种璀璨全部+25后即停买魔能矿强化包（但若3助战未满300级，仍允许买蛋包供经验精灵）
    if (isOrePack) {
      var pm = g && g.PetModel, wc = config.KnightsWarcraftConfig || {}, fam25 = {};
      (pm && pm.petList || []).forEach(function (p) {
        var c = p && wc[p.id];
        if (!c || Number(c.type) !== 1 || Number(c.quality) < 9 || p.inBag || Number(p.enhanceLv || 0) < 25) return;
        fam25[Number(p.id) >= 70000 ? "sp_" + Math.floor((Number(p.id) % 10000) / 100) : String(c.name || Math.floor(Number(p.id) / 100))] = true;
      });
      if (Object.keys(fam25).length >= 4) return "四种璀璨魔兽已全部强化+25，不再购买魔能矿礼包";
    }
    if (!monsterPurchaseGoalReached(g, true)) return "";
    if (isEggPack) return "已集齐四种璀璨且3只助战均达300级，不再购买魔兽蛋";
    if (!monsterPurchaseGoalReached(g, false)) return "";
    var petItem = function (item) { return (Number(item) >= 301000001 && Number(item) <= 304999999); };
    var petPack = /魔兽/.test(String(label || "") + String(pay.nameCN || ""));
    [400043, 400044, 643005, 643006, 608061, 608062, 608063, 608064, 608065, 608066].forEach(function (pid) { if (pid === id) petPack = true; });
    Object.keys(goods).forEach(function (k) {
      var row = goods[k]; if (Number(row.payId) !== id) return;
      var pkg = packs[id] || packs[row.id] || {};
      if ((pkg.item || []).some(petItem)) petPack = true;
    });
    var direct = packs[id] || {}; if ((direct.item || []).some(petItem)) petPack = true;
    return petPack ? "四种璀璨+25且3只助战均达300级，禁止购买魔兽礼包" : "";
  }

  function voucherPayOnce(payId, count, label, guard) {
    // 并发安全：通过串行队列确保多活动并发时不会撞上“购买过于频繁”
    var job = voucherPayQueue.then(function () {
      if(window.__YD_STARTER_GENERATION__!==starterGeneration)return {ok:false,reason:"旧脚本已停止，不再下单"};
      if(islandOnlyMode&&!/海岛/.test(label||""))return {ok:false,reason:"纯海岛模式已阻止其他礼包购买"};
      var denied=monsterPurchaseDenied(window.GameGlobalYDXZ,payId,label)||specialistPurchase(payId,count);
      if(denied)return {ok:false,reason:denied};
      return voucherPayOnceInternal(payId, count, label, guard);
    });
    voucherPayQueue = job.catch(function () {});
    return job;
  }

  async function voucherPayOnceInternal(payId, count, label, guard) {
    var g = window.GameGlobalYDXZ;
    var api = window.VOUCHER_API;
    var userInfo = window.UserInfo;
    if (!api || !userInfo || !userInfo.openId) {
      return { ok: false, reason: "未检测到代金券接口 VOUCHER_API" };
    }
    var playerId = String((g && g.actorModel && g.actorModel.actorID) || "");
    var serverId = Number(userInfo.ServerID) || 0;
    if (!playerId || !serverId) {
      return { ok: false, reason: "缺少角色ID或区服ID" };
    }
    var qty = Math.max(1, Math.floor(Number(count) || 1));
    for (var attempt = 0; attempt < 4; attempt++) {
      // 强制两次代金券下单至少间隔 1350ms，避免触发“购买过于频繁”
      var waitMs = Math.max(0, 1350 - (Date.now() - lastVoucherPayAt));
      if (waitMs > 0) await sleep(waitMs);
      var goalDenied=monsterPurchaseDenied(g,payId,label);
      if(goalDenied){addLog(goalDenied,"success");return {ok:false,reason:goalDenied};}
      if(guard&&!guard())return {ok:false,reason:"角色、阶段或限购已变化"};
      lastVoucherPayAt = Date.now();
      var controller = window.AbortController ? new window.AbortController() : null;
      var timeoutId = null;
      try {
        var reply = await Promise.race([
          window.fetch(api, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "pay",
              key: window.VOUCHER_KEY || "",
              username: userInfo.openId,
              playerId: playerId,
              payId: Number(payId),
              count: qty,
              serverId: serverId
            }),
            signal: controller ? controller.signal : undefined
          }).then(function (r) { return r.json(); }),
          new Promise(function (_, reject) {
            timeoutId = setTimeout(function () {
              if (controller) controller.abort();
              reject(new Error((label || ("礼包 " + payId)) + " 代金券购买超时"));
            }, 30000);
          })
        ]);
        if (timeoutId) clearTimeout(timeoutId);
        if (reply && reply.ok) {
          var paid = reply.data || {};
          updateFleetVoucherBalanceFromPay(paid);
          try {
            if (g && g.RechargeModel && typeof g.RechargeModel.applyVoucherPayResult === "function") {
              g.RechargeModel.applyVoucherPayResult(paid);
            }
          } catch (e) {}
          try {
            dailyBatchState.packPurchaseHistory = dailyBatchState.packPurchaseHistory || {};
            var ph = dailyBatchState.packPurchaseHistory[payId] || { count: 0, times: 0, label: label || "" };
            ph.count += qty;
            ph.times += 1;
            ph.lastAt = Date.now();
            dailyBatchState.packPurchaseHistory[payId] = ph;
          } catch (e) {}
          return { ok: true, data: paid };
        }
        var reason = String((reply && reply.msg) || "代金券接口未返回成功");
        if (/频繁|稍后再试|rate/i.test(reason) && attempt < 3) {
          await sleep(2500);
          continue;
        }
        return { ok: false, reason: reason };
      } catch (err) {
        if (timeoutId) clearTimeout(timeoutId);
        return { ok: false, reason: errorText(err) };
      }
    }
    return { ok: false, reason: "购买过于频繁，重试后仍失败" };
  }

  function sendActivityRewardAsync(activityModel, actId, mod, idx, param) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error("活动请求超时"));
      }, 15000);
      try {
        activityModel.sendActivityReward(
          actId, mod, idx, param == null ? 0 : param,
          function (reply) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(reply);
          },
          function (err) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(err);
          }
        );
      } catch (e) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(e);
      }
    });
  }

  function sendAct36Rpc(activityModel, actId, mod, idx) {
    return sendActivityRewardAsync(activityModel, actId, mod, idx, 0);
  }

  async function claimSecret36Rewards(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var act = actModel && actModel.GetActivityDataByType(36);
    if (!act) return;
    // 1. 领取免费骰子
    for (var f = 0; f < 10 && dailyTaskStillAlive(token); f++) {
      act = actModel.GetActivityDataByType(36) || act;
      var poolCount = 0;
      try { poolCount = Number(act.getPoolSaveDiceCount()) || 0; } catch (e) {}
      if (poolCount <= 0) break;
      try {
        await sendAct36Rpc(actModel, act.id, 5, 0);
        await sleep(180);
      } catch (e) { break; }
    }
    // 2. 领取所有可领的进度宝箱
    for (var c = 0; c < 60 && dailyTaskStillAlive(token); c++) {
      act = actModel.GetActivityDataByType(36) || act;
      var nextStep = 0;
      var curStep = 0;
      try {
        nextStep = Number(act.getFirstUnclaimedBoxStep()) || 0;
        curStep = Number(act.getStep()) || 0;
      } catch (e) {}
      if (!nextStep || nextStep > curStep) break;
      try {
        var r = await sendAct36Rpc(actModel, act.id, 2, nextStep);
        if (r && r.result !== undefined && Number(r.result) !== 0 &&
          String(r.message || "") !== "pleasance_milestone_already_claimed") {
          break;
        }
        await sleep(160);
      } catch (e) {
        var msg = errorText(e);
        if (/action_rate_limited/i.test(msg)) { await sleep(2000); continue; }
        break;
      }
    }
  }

  function closeSecret36Popups(g) {
    try {
      var vm = g && g.ViewManager;
      if (!vm || typeof vm.closeEasy !== "function") return;
      vm.closeEasy("OpenBoxCommonGetRewardWin");
      vm.closeEasy("PleasanceGuessPanel");
      vm.closeEasy("PleasanceGuessResultPanel");
      vm.closeEasy("PleasanceGuessRewardPanel");
    } catch (e) {}
  }

  // 参考网页版 runGoldDice：固定 6 点，自适应间隔与限频重试，直到黄金骰子全部用完
  async function rollSecret36GoldDice(g, token, shouldClaim) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var act = actModel && actModel.GetActivityDataByType(36);
    if (!act || !ob) return 0;
    var base = null;
    try { base = act.getBaseConfig(); } catch (e) {}
    var goldItem = base && (base.optionalItem || base.goldCost);
    var goldId = Number(goldItem && goldItem.id) || 14800001;
    var consumePerUse = Number(goldItem && goldItem.count) || 1;
    var initCount = Number(ob.getItemCountById(goldId)) || 0;
    if (initCount < consumePerUse) return 0;

    addLog("秘境黄金骰子：检测到 " + initCount + " 颗黄金骰子，开始固定 6 点全部用完", "success");
    closeSecret36Popups(g);
    var gapMs = 100;
    var maxGapMs = 500;
    var consecOk = 0;
    var totalGold = 0;

    while (dailyTaskStillAlive(token)) {
      act = actModel.GetActivityDataByType(36) || act;
      var goldHave = Number(ob.getItemCountById(goldId)) || 0;
      if (goldHave < consumePerUse) break;

      var ok = false;
      for (var attempt = 1; attempt <= 6 && dailyTaskStillAlive(token); attempt++) {
        var beforeGold = Number(ob.getItemCountById(goldId)) || 0;
        try {
          var reply = await sendAct36Rpc(actModel, act.id, 1, 6);
          if (reply && reply.result !== undefined && Number(reply.result) !== 0) {
            var em = responseMessage(reply, "");
            if (/rate_limited|频繁|太快/i.test(em)) {
              gapMs = Math.min(maxGapMs, gapMs + Math.max(25, Math.round(gapMs * 0.25)));
              consecOk = 0;
              var waitMs = Math.min(60000, Math.max(1000, Number(reply.retryAfterMs) || (2000 * Math.pow(2, attempt - 1))));
              await sleep(waitMs + Math.floor(Math.random() * 300));
              if ((Number(ob.getItemCountById(goldId)) || 0) < beforeGold) { ok = true; break; }
              continue;
            }
            addLog("秘境黄金骰子请求失败：" + em, "warn");
            break;
          }
          ok = true;
          break;
        } catch (e) {
          if (/rate_limited|频繁|太快/i.test(errorText(e))) {
            gapMs = Math.min(maxGapMs, gapMs + Math.max(25, Math.round(gapMs * 0.25)));
            consecOk = 0;
            await sleep(Math.min(60000, 2000 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 300));
            if ((Number(ob.getItemCountById(goldId)) || 0) < beforeGold) { ok = true; break; }
            continue;
          }
          if ((Number(ob.getItemCountById(goldId)) || 0) < beforeGold) { ok = true; break; }
          addLog("秘境黄金骰子异常：" + errorText(e), "warn");
          break;
        }
      }
      if (!ok) break;
      totalGold += 1;
      consecOk += 1;
      if (consecOk >= 50) { consecOk = 0; gapMs = Math.max(100, gapMs - 10); }
      if (totalGold % 5 === 0) {
        updateDailyRowBadge("secret_roll", "黄金6点×" + totalGold + " (剩" + Math.max(0, goldHave - consumePerUse) + ")", "#ffd27a");
      }
      if (totalGold % 20 === 0) {
        closeSecret36Popups(g);
        if (shouldClaim !== false) await claimSecret36Rewards(g, token);
      }
      if (totalGold % 50 === 0 && loadDailyAdvCfg().d1.autoClearShop) {
        await exchangeSecret36Shop(g, token);
      }
      await sleep(gapMs);
    }
    closeSecret36Popups(g);
    if (shouldClaim !== false) await claimSecret36Rewards(g, token);
    if (totalGold > 0) {
      addLog("秘境黄金骰子：已全部用完（共掷 6 点 " + totalGold + " 次）", "success");
    }
    return totalGold;
  }

  async function rollSecret36Dice(g, token, shouldClaim) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var act = actModel && actModel.GetActivityDataByType(36);
    if (!act) return 0;
    var base = null;
    try { base = act.getBaseConfig(); } catch (e) {}
    var normalId = Number(base && base.cost && base.cost.id) || 14800000;
    var totalRolls = 0;

    // 1. 普通骰子（十连为主，不花钻石补骰）
    for (var round = 0; round < 2000 && dailyTaskStillAlive(token); round++) {
      act = actModel.GetActivityDataByType(36) || act;
      if (shouldClaim !== false && round % 10 === 0) await claimSecret36Rewards(g, token);
      var have = normalId > 0 ? (Number(ob.getItemCountById(normalId)) || 0) : 0;
      if (have <= 0) break;
      var draw = have >= 10 ? 10 : 1;
      try {
        var reply = await sendAct36Rpc(actModel, act.id, 0, draw);
        if (reply && reply.result !== undefined && Number(reply.result) !== 0) {
          var em = responseMessage(reply, "");
          if (/rate_limited|频繁|太快/i.test(em)) {
            await sleep(Number(reply.retryAfterMs) || 2000);
            continue;
          }
          throw new Error("秘境普通骰子请求失败：" + (em || ("result=" + reply.result)));
        }
        totalRolls += draw;
        if (round % 3 === 0) {
          updateDailyRowBadge("secret_roll", "普通骰×" + totalRolls + " (剩" + Math.max(0, have - draw) + ")", "#ffd27a");
        }
        if (round > 0 && round % 30 === 0 && loadDailyAdvCfg().d1.autoClearShop) {
          await exchangeSecret36Shop(g, token);
        }
        await sleep(140);
      } catch (e) {
        if (/rate_limited|频繁|太快/i.test(errorText(e))) {
          await sleep(2000);
          continue;
        }
        addLog("秘境普通骰子掷骰中断，停止补购：" + errorText(e), "warn");
        throw e;
      }
    }
    // 2. 黄金骰子（参考网页版 runGoldDice，全部固定 6 点用完）
    totalRolls += await rollSecret36GoldDice(g, token, shouldClaim);
    if (shouldClaim !== false) await claimSecret36Rewards(g, token);
    return totalRolls;
  }

  async function buySecret36Gift8Once(g, token) {
    if (lv160State.boughtSecret648) return false;
    var act = g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(36);
    if (!act) return false;
    var shopMap = (g.Config && g.Config.KnightsActivityType36ShopConfig &&
      g.Config.KnightsActivityType36ShopConfig[act.id]) || {};
    var payTable = (g.Config && g.Config.PayItemsConfig) || {};
    var sgTable = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var candidates = Object.keys(shopMap).map(function (k) { return shopMap[k]; }).filter(function (row) {
      if (!row || !row.shopId) return false;
      var sg = sgTable[row.shopId] || {};
      var pid = Number(sg.payId || row.shopId);
      var pay = payTable[pid];
      return pay && Number(pay.cash) === 648;
    });
    if (!candidates.length) {
      addLog("160级秘境：未找到 648 档秘境寻宝礼包", "warn");
      return false;
    }
    // 优先选礼包8（shopId 最大的 648 档，如 460007）
    candidates.sort(function (a, b) { return Number(b.shopId) - Number(a.shopId); });
    var target = candidates[0];
    var sgRow = sgTable[target.shopId] || {};
    var payId = Number(sgRow.payId || target.shopId);
    var alreadyBought = 0;
    try { alreadyBought = Number(act.getBuyCount(target.shopId)) || 0; } catch (e) {}
    if (alreadyBought >= 99) {
      lv160State.boughtSecret648 = true;
      addLog("160级秘境：检测到已购买秘境寻宝礼包8（已购 " + alreadyBought + " 份），跳过重复购买", "info");
      return false;
    }
    lv160State.boughtSecret648 = true;
    addLog("160级秘境：骰子不足，购买秘境寻宝礼包8（648档 payId=" + payId + "）× 99 份（仅买一次）", "success");
    var res = await voucherPayOnce(payId, 99, "秘境寻宝礼包8");
    if (!res.ok) {
      addLog("160级秘境：购买秘境寻宝礼包8失败（" + res.reason + "）", "warn");
      return false;
    }
    addLog("160级秘境：秘境寻宝礼包8 × 99 购买成功，等待道具到账后继续跑秘境", "success");
    await sleep(1200);
    return true;
  }

  // ===== 高级配置持久化（C1/C2/C3/D6/D7/D9 优先级与勾选、D1/D3 跑前策略） =====
  var DAILY_ADV_CFG_KEY = "yd_starter_daily_adv_cfg_v2";

  var USER_DAILY_DEFAULT_PRESET = {"selection":{"mall_cards":true,"mall_suit48":true,"mall_huankai49":false,"mall_daily_free":true,"mall_daily_chest":true,"mall_pet_ore":true,"mall_warlord43":true,"mall_relic47":true,"mall_einherjar42":false,"mall_soulcard44":false,"mall_partner45":false,"login_priv33":true,"mall_daily_special":true,"mall_growth":true,"mall_privileges":true,"guild_auto_join":true,"claim_mails":true,"addup_recharge":true,"fortune_59":true,"lucky_wheel":true,"daily_turntable":true,"mysterious_gift50":true,"back_new2001":true,"back_old2101":true,"claim_all_acts":true,"honor_road":true,"guild_inspire":true,"camp_war":true,"custom_gifts":true,"weekfund_huankai":true,"limited_huankai":true,"huankai_upgrade":true,"bounty_shop":true,"secret_shop":true,"limit_exchange40":true,"discount_shop_buy":true,"secret_roll":true,"classic_treasury8011":true,"smashing_eggs39":true,"pagoda_einherjar48":true,"gashapon52":true,"knife54":true,"magic55":true,"moonbox57":true,"grange_auto_growth":false,"soulcard_auto_growth":true,"artifact_daily_once":true,"daily_chest_exchange":true,"onekey_sweep_auto":true,"gem_auto_upgrade":true,"pet_auto_enhance":true,"warlord_auto_recruit":true,"warlord_auto_train":true,"rarity_auto_recruit":true,"rarity_auto_train":true,"equip_auto_refine":true,"backpack_auto_open":true,"trial_tower_climb":true,"four_slots_auto":true,"rune_auto_draw":true,"partner_pig_auto":true,"chest_auto_open":true},"advCfg":{"c1":{"order":[12,10,11,3,4,5,7,8,1,2,6,9,13,14,15,16,17,18,19,20,21,22,23],"enabled":{"1":true,"2":true,"3":true,"4":true,"5":true,"6":true,"7":true,"8":true,"9":true,"10":true,"11":true,"12":true,"13":true,"14":true,"15":true,"16":true,"17":true,"18":true,"19":true,"20":true,"21":true,"22":true,"23":true}},"c2":{"order":[3600024,3600025,3600026,3600002,3600001,3600005,3600003,3600004,3600006,3600007,3600008,3600009,3600010,3600011,3600012,3600013,3600014,3600015,3600016,3600017,3600018,3600019,3600020,3600021,3600022,3600023,3600027,3600028,3600029,3600030],"enabled":{"3600001":true,"3600002":true,"3600003":true,"3600004":true,"3600005":true,"3600006":true,"3600007":true,"3600008":true,"3600009":true,"3600010":true,"3600011":true,"3600012":true,"3600013":true,"3600014":true,"3600015":true,"3600016":true,"3600017":true,"3600018":true,"3600019":true,"3600020":true,"3600021":true,"3600022":true,"3600023":true,"3600024":true,"3600025":true,"3600026":true,"3600027":true,"3600028":true,"3600029":true,"3600030":true}},"c3":{"16640":{"order":[6,10,3,5,4,7,1,2,8,9],"enabled":{"1":false,"2":false,"3":true,"4":false,"5":false,"6":true,"7":false,"8":false,"9":false,"10":true}},"34040":{"order":[1,2,3,4,15,16,21,14,10,8,9,5,6,7,11,12,13,17,18,19,20],"enabled":{"1":true,"2":true,"3":true,"4":true,"5":true,"6":true,"7":true,"8":true,"9":true,"10":true,"11":true,"12":true,"13":true,"14":true,"15":true,"16":true,"17":false,"18":false,"19":false,"20":false,"21":true}}},"d6":{"order":["11","1","2","3","4","5","6","7","12","13","14","15","16","17","18","19","20","21","22","23","24","25","26","27"],"enabled":{"1":false,"2":true,"3":true,"4":true,"5":true,"6":true,"7":true,"11":true,"12":false,"13":false,"14":false,"15":false,"16":false,"17":true,"18":false,"19":false,"20":false,"21":false,"22":false,"23":false,"24":false,"25":false,"26":false,"27":false}},"d7":{"order":[],"enabled":{}},"d9":{"order":["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18","19","20","21","22","23","24","25","26","27","28","29","30","31","33","34","35","36","37","38","39","40","41","42","43","44","45","46","47","48","49","50","51","52","53","54","55","56","57","58","59","60"],"enabled":{"1":true,"2":true,"3":true,"4":true,"5":true,"6":true,"7":true,"8":true,"9":true,"10":true,"11":true,"12":true,"13":true,"14":true,"15":true,"16":false,"17":false,"18":false,"19":false,"20":false,"21":false,"22":true,"23":false,"24":false,"25":false,"26":false,"27":false,"28":false,"29":false,"30":true,"31":true,"33":true,"34":true,"35":true,"36":true,"37":true,"38":true,"39":true,"40":true,"41":true,"42":true,"43":true,"44":true,"45":true,"46":true,"47":true,"48":true,"49":true,"50":true,"51":true,"52":true,"53":true,"54":true,"55":true,"56":true,"57":true,"58":true,"59":true,"60":false}},"d1":{"mode":"both","maxDiamond":500000,"max648":100,"claimRewards":true,"autoClearShop":true,"stopOnShopCleared":true},"d3":{"useDiamond":true,"maxDiamond":500000,"autoClearShop":true,"stopOnShopCleared":true},"b1":{"order":[10400000,15500002,301000003,301000002,10700000,10800000,10900000,11700000,11000000,11000001,11900000,12300000,14200000,14500000,14600000,14900000,15500001,30100002,30100001,40102004,30100003,30100004,30100005,30300002,40102005,99000003,99000004,99000011,99000012,99000013,99000021,99000022,99000023,99000042],"enabled":{"10400000":true,"10700000":true,"10800000":true,"10900000":true,"11000000":true,"11000001":true,"11700000":true,"11900000":true,"12300000":true,"14200000":true,"14500000":true,"14600000":true,"14900000":true,"15500001":true,"15500002":true,"30100001":true,"30100002":true,"30100003":true,"30100004":true,"30100005":true,"30300002":true,"40102004":true,"40102005":true,"99000003":true,"99000004":true,"99000011":true,"99000012":true,"99000013":true,"99000021":true,"99000022":true,"99000023":true,"99000042":true,"301000002":true,"301000003":true}},"e2":{"targetUid":0,"feedUid":0,"useSuperOre":true,"autoBacktrack":true,"maxLv":25,"hatchRedEgg":true,"hatchAllEggs":true,"buyDiamondEgg":true,"maxDiamondEgg":300000,"buyPackEgg":true,"packEggBatch":10,"maxPackEggBatches":10,"mergeExpSpirits":true,"autoComposeAndShard":true,"autoAwake":true,"autoSkillRefine":true,"stopFourBrilliant25":true,"buyEnhanceOrePack":true,"orePackPlans":{"400043":{"enabled":true,"batch":1,"maxTimes":30},"400044":{"enabled":true,"batch":1,"maxTimes":30}},"packPlans":{"608061":{"enabled":true,"batch":99,"maxTimes":30},"608062":{"enabled":true,"batch":99,"maxTimes":30},"608063":{"enabled":true,"batch":10,"maxTimes":1},"608064":{"enabled":true,"batch":10,"maxTimes":1},"608065":{"enabled":true,"batch":10,"maxTimes":1},"608066":{"enabled":true,"batch":10,"maxTimes":10}}},"e3":{"minQuality":7,"allowDiamond":true,"maxDiamond":500000,"buyLimitPack":true,"packBatch":10,"maxPackBatches":10,"useCampSelectBox":true,"priorityHeroes":["吕布","司马懿","周瑜","诸葛亮"],"packPlans":{"400034":{"enabled":true,"batch":5,"maxTimes":1},"400035":{"enabled":true,"batch":5,"maxTimes":1},"400036":{"enabled":true,"batch":5,"maxTimes":1},"423005":{"enabled":false,"batch":10,"maxTimes":1},"611061":{"enabled":true,"batch":99,"maxTimes":1},"611062":{"enabled":true,"batch":99,"maxTimes":1},"611063":{"enabled":true,"batch":10,"maxTimes":1},"611064":{"enabled":true,"batch":10,"maxTimes":1},"611065":{"enabled":true,"batch":10,"maxTimes":1},"611066":{"enabled":true,"batch":10,"maxTimes":10}}},"e4":{"autoGashaponYufu":true,"gashapon648Batch":10,"gashapon648MaxBatches":5},"e5":{"poolId":101,"minQuality":7,"allowDiamond":true,"maxDiamond":500000,"buyLimitPack":true,"packBatch":5,"maxPackBatches":5,"packPlans":{"546021":{"enabled":true,"batch":5,"maxTimes":2},"546022":{"enabled":true,"batch":5,"maxTimes":5},"546023":{"enabled":true,"batch":5,"maxTimes":5}}},"e8":{"openRandomBags":true,"craftShards":true,"openPetRandomBags":true,"openSoulRandomBags":true,"openCosmeticSelect":true,"cosmeticFallback":"egg","openArtifactSelect":true,"openSoulSelect":false,"dualChoicePref":"warlord","petSelectPref":"pet"},"e10":{"horse":true,"elfin":true,"wing":true,"mythic":true},"d5":{"buyPack":true,"minStarLv":7,"skipIfDone":false,"packPlans":null},"e12":{"buyFruitPack":true,"trainAssistsTo31":true,"packPlans":null},"e13":{"speed":15,"minQuality":8,"requireHigherPower":true,"attrFilterEnabled":false,"attrIds":[],"attrMatchMode":"any","matchAction":"wear","recycleMode":0,"maxOpenCount":0,"stopPlayerLv":0}}};
  function getDefaultDailyAdvCfg() {
    var def = {
      c1: {
        order: [12, 10, 11, 3, 4, 5, 7, 8, 1, 2, 6, 9, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23],
        enabled: {
          "1": true, "2": true, "3": true, "4": true, "5": true, "6": true, "7": true, "8": true,
          "9": true, "10": true, "11": true, "12": true, "13": true, "14": true, "15": true, "16": true,
          "17": true, "18": true, "19": true, "20": true, "21": true, "22": true, "23": true
        }
      },
      c2: {
        order: [
          3600024, 3600025, 3600026, 3600002, 3600001, 3600005, 3600003, 3600004, 3600006, 3600007,
          3600008, 3600009, 3600010, 3600011, 3600012, 3600013, 3600014, 3600015, 3600016, 3600017,
          3600018, 3600019, 3600020, 3600021, 3600022, 3600023, 3600027, 3600028, 3600029, 3600030
        ],
        enabled: {
          "3600001": true, "3600002": true, "3600003": true, "3600004": true, "3600005": true,
          "3600006": true, "3600007": true, "3600008": true, "3600009": true, "3600010": true,
          "3600011": true, "3600012": true, "3600013": true, "3600014": true, "3600015": true,
          "3600016": true, "3600017": true, "3600018": true, "3600019": true, "3600020": true,
          "3600021": true, "3600022": true, "3600023": true, "3600024": true, "3600025": true,
          "3600026": true, "3600027": true, "3600028": true, "3600029": true, "3600030": true
        }
      },
      c3: {
        "16640": {
          order: [6, 10, 3, 5, 4, 7, 1, 2, 8, 9],
          enabled: { "1": false, "2": false, "3": true, "4": false, "5": false, "6": true, "7": false, "8": false, "9": false, "10": true }
        },
        "34040": {
          order: [1, 2, 3, 4, 15, 16, 21, 14, 10, 8, 9, 5, 6, 7, 11, 12, 13, 17, 18, 19, 20],
          enabled: {
            "1": true, "2": true, "3": true, "4": true, "5": true, "6": true, "7": true, "8": true,
            "9": true, "10": true, "11": true, "12": true, "13": true, "14": true, "15": true, "16": true,
            "17": false, "18": false, "19": false, "20": false, "21": true
          }
        }
      },
      d6: {
        order: ["11", "1", "2", "3", "4", "5", "6", "7", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27"],
        enabled: {
          "1": false, "2": true, "3": true, "4": true, "5": true, "6": true, "7": true, "11": true,
          "12": false, "13": false, "14": false, "15": false, "16": false, "17": true, "18": false, "19": false,
          "20": false, "21": false, "22": false, "23": false, "24": false, "25": false, "26": false, "27": false
        }
      },
      d7: { order: [], enabled: {} },
      d9: {
        order: [
          "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20",
          "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "33", "34", "35", "36", "37", "38", "39", "40",
          "41", "42", "43", "44", "45", "46", "47", "48", "49", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "60"
        ],
        enabled: {
          "1": true, "2": true, "3": true, "4": true, "5": true, "6": true, "7": true, "8": true, "9": true, "10": true,
          "11": true, "12": true, "13": true, "14": true, "15": true, "16": false, "17": false, "18": false, "19": false, "20": false,
          "21": false, "22": true, "23": false, "24": false, "25": false, "26": false, "27": false, "28": false, "29": false, "30": true,
          "31": true, "33": true, "34": true, "35": true, "36": true, "37": true, "38": true, "39": true, "40": true,
          "41": true, "42": true, "43": true, "44": true, "45": true, "46": true, "47": true, "48": true, "49": true, "50": true,
          "51": true, "52": true, "53": true, "54": true, "55": true, "56": true, "57": true, "58": true, "59": true, "60": false
        }
      },
      d1: {
        mode: "both",
        maxDiamond: 500000,
        max648: 100,
        claimRewards: true,
        autoClearShop: true,
        stopOnShopCleared: true
      },
      d3: {
        useDiamond: true,
        maxDiamond: 500000,
        autoClearShop: true,
        stopOnShopCleared: true
      },
      b1: {
        order: [
          10400000, 15500002, 301000003, 301000002, 10700000, 10800000, 10900000, 11700000,
          11000000, 11000001, 11900000, 12300000, 14200000, 14500000, 14600000, 14900000,
          15500001, 30100002, 30100001, 40102004, 30100003, 30100004, 30100005, 30300002,
          40102005, 99000003, 99000004, 99000011, 99000012, 99000013, 99000021, 99000022,
          99000023, 99000042
        ],
        enabled: {
          "10400000": true, "10700000": true, "10800000": true, "10900000": true,
          "11000000": true, "11000001": true, "11700000": true, "11900000": true,
          "12300000": true, "14200000": true, "14500000": true, "14600000": true,
          "14900000": true, "15500001": true, "15500002": true, "30100001": true,
          "30100002": true, "30100003": true, "30100004": true, "30100005": true,
          "30300002": true, "40102004": true, "40102005": true, "99000003": true,
          "99000004": true, "99000011": true, "99000012": true, "99000013": true,
          "99000021": true, "99000022": true, "99000023": true, "99000042": true,
          "301000002": true, "301000003": true
        }
      },
      e2: {
        targetUid: 0,
        feedUid: 0,
        useSuperOre: true,
        autoBacktrack: true,
        maxLv: 25,
        hatchRedEgg: true,
        hatchAllEggs: true,
        buyDiamondEgg: true,
        maxDiamondEgg: 300000,
        buyPackEgg: true,
        packEggBatch: 10,
        maxPackEggBatches: 10,
        mergeExpSpirits: true,
        autoComposeAndShard: true,
        autoAwake: true,
        autoSkillRefine: true,
        stopFourBrilliant25: true,
        buyEnhanceOrePack: true,
        orePackPlans: {
          "400043": { enabled: true, batch: 1, maxTimes: 30 },
          "400044": { enabled: true, batch: 1, maxTimes: 30 }
        },
        packPlans: {
          "608061": { enabled: true, batch: 99, maxTimes: 30 },
          "608062": { enabled: true, batch: 99, maxTimes: 30 },
          "608063": { enabled: true, batch: 10, maxTimes: 1 },
          "608064": { enabled: true, batch: 10, maxTimes: 1 },
          "608065": { enabled: true, batch: 10, maxTimes: 1 },
          "608066": { enabled: true, batch: 10, maxTimes: 10 }
        }
      },
      e3: {
        minQuality: 7,
        allowDiamond: true,
        maxDiamond: 500000,
        buyLimitPack: true,
        packBatch: 10,
        maxPackBatches: 10,
        useCampSelectBox: true,
        priorityHeroes: ["吕布", "司马懿", "周瑜", "诸葛亮"],
        packPlans: {
          "400034": { enabled: true, batch: 5, maxTimes: 1 },
          "400035": { enabled: true, batch: 5, maxTimes: 1 },
          "400036": { enabled: true, batch: 5, maxTimes: 1 },
          "423005": { enabled: false, batch: 10, maxTimes: 1 },
          "611061": { enabled: true, batch: 99, maxTimes: 1 },
          "611062": { enabled: true, batch: 99, maxTimes: 1 },
          "611063": { enabled: true, batch: 10, maxTimes: 1 },
          "611064": { enabled: true, batch: 10, maxTimes: 1 },
          "611065": { enabled: true, batch: 10, maxTimes: 1 },
          "611066": { enabled: true, batch: 10, maxTimes: 10 }
        }
      },
      e4: {
        autoGashaponYufu: true,
        gashapon648Batch: 10,
        gashapon648MaxBatches: 5
      },
      e5: {
        poolId: 101,
        minQuality: 7,
        allowDiamond: true,
        maxDiamond: 500000,
        buyLimitPack: true,
        packBatch: 5,
        maxPackBatches: 5,
        packPlans: {
          "546021": { enabled: true, batch: 5, maxTimes: 2 },
          "546022": { enabled: true, batch: 5, maxTimes: 5 },
          "546023": { enabled: true, batch: 5, maxTimes: 5 }
        }
      },
      e8: {
        openRandomBags: true,
        craftShards: true,
        openPetRandomBags: true,
        openSoulRandomBags: true,
        openCosmeticSelect: true,
        cosmeticFallback: "egg",
        openArtifactSelect: true,
        openSoulSelect: false,
        dualChoicePref: "warlord",
        petSelectPref: "pet"
      },
      e10: {
        horse: true,
        elfin: true,
        wing: true,
        mythic: true
      },
      d5: {
        buyPack: true,
        minStarLv: 7,
        skipIfDone: false,
        packPlans: null
      },
      e12: {
        buyFruitPack: true,
        trainAssistsTo31: true,
        packPlans: null
      },
      e13: {
        speed: 15,
        minQuality: 8,
        requireHigherPower: true,
        attrFilterEnabled: false,
        attrIds: [],
        attrMatchMode: "any",
        matchAction: "wear",
        recycleMode: 0,
        maxOpenCount: 0,
        stopPlayerLv: 0
      }
    };
    Object.keys(USER_DAILY_DEFAULT_PRESET.advCfg).forEach(function(key){
      def[key]=Object.assign({},def[key]||{},JSON.parse(JSON.stringify(USER_DAILY_DEFAULT_PRESET.advCfg[key])));
    });
    return def;
  }

  function loadDailyAdvCfg() {
    var def = getDefaultDailyAdvCfg();
    try {
      var raw = window.localStorage.getItem(DAILY_ADV_CFG_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (parsed.c1) def.c1 = Object.assign(def.c1, parsed.c1);
          if (parsed.c2) def.c2 = Object.assign(def.c2, parsed.c2);
          if (parsed.c3) def.c3 = Object.assign(def.c3, parsed.c3);
          if (parsed.d5) def.d5 = Object.assign(def.d5, parsed.d5);
          if (parsed.d6) def.d6 = Object.assign(def.d6, parsed.d6);
          if (parsed.d7) def.d7 = Object.assign(def.d7, parsed.d7);
          if (parsed.d9) def.d9 = Object.assign(def.d9, parsed.d9);
          if (parsed.d1) def.d1 = Object.assign(def.d1, parsed.d1);
          if (parsed.d3) def.d3 = Object.assign(def.d3, parsed.d3);
          if (parsed.b1) def.b1 = Object.assign(def.b1, parsed.b1);
          if (parsed.e2) def.e2 = Object.assign(def.e2, parsed.e2);
          if (parsed.e3) def.e3 = Object.assign(def.e3, parsed.e3);
          if (parsed.e4) def.e4 = Object.assign(def.e4, parsed.e4);
          if (parsed.e5) def.e5 = Object.assign(def.e5, parsed.e5);
          if (parsed.e8) def.e8 = Object.assign(def.e8, parsed.e8);
          if (parsed.e10) def.e10 = Object.assign(def.e10, parsed.e10);
          if (parsed.e12) def.e12 = Object.assign(def.e12, parsed.e12);
          if (parsed.e13) def.e13 = Object.assign(def.e13, parsed.e13);
        }
      }
    } catch (e) {}
    if(specialistState&&specialistState.running&&specialistState.cfg)return specialistState.cfg;
    return def;
  }

  function saveDailyAdvCfg(cfg) {
    try { window.localStorage.setItem(DAILY_ADV_CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
  }

  function getSecret36ShopItems(g) {
    var shopType = g.Config && g.Config.KnightsShopTypeConfig && g.Config.KnightsShopTypeConfig[8];
    var shopCfg = (g.Config && g.Config.KnightsShopConfig) || {};
    var sgTable = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var shopIds = (shopType && shopType.shopList) || [];
    var adv = loadDailyAdvCfg();
    var c2 = adv.c2 || { order: [], enabled: {} };
    var entries = [];
    for (var i = 0; i < shopIds.length; i++) {
      var shop = shopCfg[shopIds[i]];
      var goodsList = (shop && shop.goods) || [];
      for (var j = 0; j < goodsList.length; j++) {
        var gid = Number(goodsList[j]);
        var sg = sgTable[gid];
        if (!sg || !Array.isArray(sg.costId) || !sg.costId.length) continue;
        var awardId = Number(sg.showAwardType) || 0;
        var item = itemTable[awardId] || {};
        var name = translatedText(item.name, String(awardId));
        var defPrio = 99;
        if (awardId === 14600000 || /至尊神石/.test(name)) defPrio = 1;
        else if (/完美.*魔兽蛋/.test(name)) defPrio = 2;
        else if (/超凡.*魔兽.*碎片/.test(name)) defPrio = 3;
        var costId = Number(sg.costId[0]) || 0;
        var costCount = Number(sg.costCount && sg.costCount[0]) || 0;
        var costItem = itemTable[costId] || {};
        var costName = translatedText(costItem.name, String(costId));
        var enabled = (c2.enabled && typeof c2.enabled[gid] === "boolean") ? c2.enabled[gid] : (defPrio <= 3);
        var orderIdx = Array.isArray(c2.order) ? c2.order.indexOf(gid) : -1;
        entries.push({
          gid: gid,
          sg: sg,
          name: name,
          costId: costId,
          costCount: costCount,
          costName: costName,
          defPrio: defPrio,
          orderIdx: orderIdx,
          enabled: enabled
        });
      }
    }
    entries.sort(function (a, b) {
      if (a.orderIdx >= 0 && b.orderIdx >= 0) return a.orderIdx - b.orderIdx;
      if (a.orderIdx >= 0) return -1;
      if (b.orderIdx >= 0) return 1;
      return a.defPrio - b.defPrio || a.gid - b.gid;
    });
    return entries;
  }

  function getGoodsBoughtCount(ob, gid) {
    var c1 = 0, c2 = 0;
    try { if (typeof ob.getBuyItemCount === "function") c1 = Number(ob.getBuyItemCount(gid)) || 0; } catch (e) {}
    try {
      var rec = typeof ob.getRechargeRecordInfo === "function" ? ob.getRechargeRecordInfo(gid) : null;
      c2 = rec ? (Number(rec.count) || 0) : 0;
    } catch (e) {}
    return Math.max(c1, c2);
  }

  function isSecret36ShopCleared(g) {
    var ob = g && g.OpenBoxModel;
    if (!ob) return false;
    // 只要求有限购（limit > 0）的已勾选商品全部买光，不限购商品（如金币）不阻塞结束
    var entries = getSecret36ShopItems(g).filter(function (e) { return e.enabled && Number(e.sg.limit) > 0; });
    if (!entries.length) return true;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var limit = Number(e.sg.limit) || 0;
      var bought = getGoodsBoughtCount(ob, e.gid);
      if (bought < limit) return false;
    }
    return true;
  }

  async function exchangeSecret36Shop(g, token) {
    var act = g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(36);
    var ob = g.OpenBoxModel;
    if (!act || !ob || typeof ob.sendBuyGoods !== "function") return 0;
    var curStep = 0;
    try { curStep = Number(act.getStep()) || 0; } catch (e) {}
    var entries = getSecret36ShopItems(g).filter(function (e) { return e.enabled; });
    var totalBought = 0;
    // 严格优先级保护：高优先级有限购商品未买光前，禁止把同一种货币拿去买低优先级商品（如金币）
    var blockedCostIds = {};
    var blockReason = "";
    for (var k = 0; k < entries.length && dailyTaskStillAlive(token); k++) {
      var e = entries[k];
      if (!e.costId || e.costCount <= 0) continue;
      if (blockedCostIds[e.costId]) continue;
      var limit = Number(e.sg.limit) || 0;
      var bought = getGoodsBoughtCount(ob, e.gid);
      var remain = limit > 0 ? Math.max(0, limit - bought) : 999999;
      if (remain <= 0) continue;
      // 若高优先级商品受步数限制尚未解锁，保留货币不乱花
      if (Number(e.sg.needStep) > 0 && curStep < Number(e.sg.needStep)) {
        if (limit > 0) {
          blockedCostIds[e.costId] = true;
          blockReason = e.name + " 需步数 " + e.sg.needStep + "（当前 " + curStep + "）";
        }
        continue;
      }
      var have = Number(ob.getItemCountById(e.costId)) || 0;
      var affordable = Math.floor(have / e.costCount);
      var buyNum = Math.min(affordable, remain);
      if (buyNum > 0) {
        addLog("秘境商店兑换：" + e.name + " × " + buyNum + "（已购 " + bought + "/" + (limit || "不限") + "）", "success");
        try { ob.sendBuyGoods(e.gid, buyNum); totalBought += buyNum; } catch (err) {}
        await sleep(450);
      }
      // 如果这个有限购的高优先级商品还没买光，锁住该货币，不继续往后买低优先级商品
      if (limit > 0 && (bought + buyNum) < limit) {
        blockedCostIds[e.costId] = true;
        if (!blockReason) blockReason = "攒币等待 " + e.name + "（单价 " + e.costCount + "，剩余限购 " + (limit - bought - buyNum) + "）";
      }
    }
    if (totalBought === 0 && blockReason) {
      var leftCoins = Number(ob.getItemCountById(14800002)) || 0;
      if (leftCoins >= 500) {
        addLog("秘境商店暂未兑换（当前秘境币 " + leftCoins + "）：" + blockReason, "info");
      }
    }
    return totalBought;
  }

  async function runSecret36Configured(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var act = actModel && actModel.GetActivityDataByType(36);
    if (!act || !ob) {
      addLog("秘境寻宝：当前未开启");
      return;
    }
    var cfg = loadDailyAdvCfg().d1;
    var shopMap = (g.Config && g.Config.KnightsActivityType36ShopConfig &&
      g.Config.KnightsActivityType36ShopConfig[act.id]) || {};
    var sgTable = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var payTable = (g.Config && g.Config.PayItemsConfig) || {};
    var diamondSpent = 0;
    var bought648Count = 0;

    function findDiamondDiceGoods() {
      // 优先检查官方基础配置 base.shop（单颗钻石骰子）
      var baseCfg = g.Config && g.Config.KnightsActivityType36BaseConfig && g.Config.KnightsActivityType36BaseConfig[act.id];
      if (baseCfg && baseCfg.shop) {
        var bsg = sgTable[baseCfg.shop];
        if (bsg && Array.isArray(bsg.costId) && Number(bsg.costId[0]) === 10300000) {
          var blim = Number(bsg.limit || 0);
          var bbought = 0;
          try {
            var brec = ob.getRechargeRecordInfo(baseCfg.shop);
            bbought = brec ? (Number(brec.count) || 0) : 0;
          } catch (e) {}
          if (blim <= 0 || bbought < blim) {
            return { shopId: Number(baseCfg.shop), price: Number(bsg.costCount && bsg.costCount[0]) || 0, remain: blim > 0 ? (blim - bbought) : 999 };
          }
        }
      }
      var keys = Object.keys(shopMap);
      for (var i = 0; i < keys.length; i++) {
        var row = shopMap[keys[i]];
        if (!row || !row.shopId) continue;
        var sg = sgTable[row.shopId];
        if (!sg || !Array.isArray(sg.costId) || Number(sg.costId[0]) !== 10300000) continue;
        var lim = Number(row.limit || sg.limit || 0);
        var bought = 0;
        try { bought = Number(act.getBuyCount(row.shopId)) || 0; } catch (e) {}
        if (lim > 0 && bought >= lim) continue;
        return { shopId: Number(row.shopId), price: Number(sg.costCount && sg.costCount[0]) || 0, remain: lim > 0 ? (lim - bought) : 999 };
      }
      return null;
    }

    function find648DiceGift() {
      var list = Object.keys(shopMap).map(function (k) { return shopMap[k]; }).filter(function (row) {
        if (!row || !row.shopId) return false;
        var sg = sgTable[row.shopId] || {};
        var pid = Number(sg.payId || row.shopId);
        var p = payTable[pid];
        return p && Number(p.cash) === 648;
      });
      if (!list.length) return null;
      list.sort(function (a, b) { return Number(b.shopId) - Number(a.shopId); });
      var target = list[0];
      var sgRow = sgTable[target.shopId] || {};
      return { shopId: Number(target.shopId), payId: Number(sgRow.payId || target.shopId) };
    }

    for (var cycle = 0; cycle < 40 && dailyTaskStillAlive(token); cycle++) {
      if (cfg.autoClearShop) {
        await exchangeSecret36Shop(g, token);
      }
      if (cfg.stopOnShopCleared && isSecret36ShopCleared(g)) {
        addLog("秘境寻宝：勾选的商店商品已全部清空，自动停止跑秘境", "success");
        break;
      }
      if (cfg.claimRewards) await claimSecret36Rewards(g, token);
      var rolled = await rollSecret36Dice(g, token, cfg.claimRewards);
      if (cfg.autoClearShop) await exchangeSecret36Shop(g, token);
      if (cfg.stopOnShopCleared && isSecret36ShopCleared(g)) {
        // 即使商店已清空，先把礼包送出的剩余黄金骰子全部用完（固定 6 点）
        await rollSecret36GoldDice(g, token, cfg.claimRewards);
        if (cfg.autoClearShop) await exchangeSecret36Shop(g, token);
        addLog("秘境寻宝：勾选的商店商品已全部清空且黄金骰子已用完，自动停止跑秘境", "success");
        break;
      }
      var replenished = false;
      // 严防背包仍有普通/黄金骰子时重复买礼包
      var base36 = null;
      try { base36 = act.getBaseConfig(); } catch (e) {}
      var normId36 = Number(base36 && base36.cost && base36.cost.id) || 14800000;
      var goldId36 = Number(base36 && ((base36.optionalItem && base36.optionalItem.id) || (base36.goldCost && base36.goldCost.id))) || 14800001;
      var leftNorm36 = Number(ob.getItemCountById(normId36)) || 0;
      var leftGold36 = Number(ob.getItemCountById(goldId36)) || 0;
      if (leftNorm36 > 0 || leftGold36 > 0) {
        if (rolled > 0) {
          // 刚刚掷骰/领进度奖又新拿到了骰子，继续下一轮用完，不中断也不买包
          await sleep(300);
          continue;
        }
        addLog("秘境寻宝：背包仍有普通骰子 " + leftNorm36 + " 颗 / 黄金骰子 " + leftGold36 + " 颗，不重复买礼包（若掷骰中断请查看上方报错）", "warn");
        break;
      }
      // 1. 优先用 648 代金券礼包批量补骰（每次最多 ×99）
      if ((cfg.mode === "voucher" || cfg.mode === "both") && bought648Count < Number(cfg.max648 || 0)) {
        var g648 = find648DiceGift();
        if (g648) {
          var batch648 = Math.min(99, Math.max(0, Number(cfg.max648 || 0) - bought648Count));
          if (batch648 > 0) {
            addLog("秘境寻宝：优先用代金券批量购买 648 秘境礼包 ×" + batch648 + "（累计 " + (bought648Count + batch648) + "/" + cfg.max648 + "）", "success");
            var pr = await voucherPayOnce(g648.payId, batch648, "秘境648礼包");
            if (pr.ok) {
              bought648Count += batch648;
              replenished = true;
              await sleep(1000);
            } else {
              addLog("秘境寻宝：648 礼包购买失败：" + pr.reason, "warn");
            }
          }
        }
      }
      // 2. 达到代金券上限（或选了仅钻石）后，再用钻石一次最多买 9999 颗
      if (!replenished && (cfg.mode === "diamond" || cfg.mode === "both") && diamondSpent < Number(cfg.maxDiamond || 0)) {
        var dg = findDiamondDiceGoods();
        if (dg && dg.price > 0) {
          var canSpend = Math.max(0, Number(cfg.maxDiamond || 0) - diamondSpent);
          var haveDia = Number(ob.getItemCountById(10300000)) || 0;
          var buyQty = Math.min(dg.remain, Math.floor(Math.min(canSpend, haveDia) / dg.price), 9999);
          if (buyQty > 0) {
            addLog("秘境寻宝：花钻石批量购买骰子礼包 ×" + buyQty + "（约 " + (buyQty * dg.price) + " 钻）", "success");
            try { ob.sendBuyGoods(dg.shopId, buyQty); } catch (e) {}
            diamondSpent += buyQty * dg.price;
            replenished = true;
            await sleep(600);
          }
        }
      }
      if (!replenished && rolled <= 0) break;
    }
  }

  async function buyLimitedHuankaiGifts(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!ob) return;
    var dressTable = (g.Config && g.Config.KnightsDressConfig) || {};
    var superSkinModel = g.SuperSkinModel;
    var payTable = (g.Config && g.Config.PayItemsConfig) || {};
    var t53Table = (g.Config && g.Config.KnightsActivityType53BaseConfig) || {};
    var candidates = [];
    var seenPayId = {};

    function addCandidate(payId, group, sourceLabel) {
      var pid = Number(payId) || 0;
      if (!pid || seenPayId[pid]) return;
      if (payTable && Object.keys(payTable).length && !payTable[pid]) return;
      seenPayId[pid] = true;
      var dress = (group && dressTable[group]) || {};
      var dressName = translatedText(dress.name, "") || ("幻铠#" + pid);
      candidates.push({ payId: pid, group: Number(group) || 0, name: dressName, source: sourceLabel });
    }

    // 1. 直接扫描配置表 KnightsActivityType53BaseConfig（覆盖所有限定幻铠：江湖侠客/月宫素娥/大话西游/诛仙/风云/功夫/卡卡等）
    var actKeys = Object.keys(t53Table);
    for (var ai = 0; ai < actKeys.length; ai++) {
      var groupMap = t53Table[actKeys[ai]] || {};
      var rowKeys = Object.keys(groupMap);
      for (var ri = 0; ri < rowKeys.length; ri++) {
        var row = groupMap[rowKeys[ri]];
        if (row && row.payId) {
          addCandidate(row.payId, row.itemGroup, "cfg53:" + actKeys[ai]);
        }
      }
    }

    // 2. 扫描当前活动字典 OpenBoxActivityModel.activityData 中所有带 getSkinStateDatas 的活动
    if (actModel) {
      var pools = [actModel.activityData, actModel._activityData, actModel._activityList];
      for (var p = 0; p < pools.length; p++) {
        var pool = pools[p];
        if (!pool) continue;
        var values = Array.isArray(pool) ? pool : Object.values(pool);
        for (var v = 0; v < values.length; v++) {
          var act = values[v];
          if (!act || typeof act.getSkinStateDatas !== "function") continue;
          var skins = [];
          try { skins = act.getSkinStateDatas() || []; } catch (e) {}
          for (var si = 0; si < skins.length; si++) {
            var s = skins[si];
            if (s && s.config && s.config.payId) {
              addCandidate(s.config.payId, s.config.itemGroup, "act:" + act.id);
            }
          }
        }
      }
    }

    // 3. 兜底：扫描 PayItemsConfig 中 350000~359999 幻铠直购档位
    var payKeys = Object.keys(payTable);
    for (var pk = 0; pk < payKeys.length; pk++) {
      var idNum = Number(payKeys[pk]);
      if (idNum >= 350000 && idNum < 360000) {
        addCandidate(idNum, 0, "pay35w");
      }
    }

    candidates.sort(function (a, b) { return a.payId - b.payId; });
    addLog("160级幻铠扫描：共发现 " + candidates.length + " 个可直购幻铠档位");

    for (var i = 0; i < candidates.length && dailyTaskStillAlive(token); i++) {
      var item = candidates[i];
      var hasSkin = false;
      try {
        if (item.group > 0 && superSkinModel &&
          typeof superSkinModel.getHasSkinByGroup === "function") {
          hasSkin = !!superSkinModel.getHasSkinByGroup(item.group);
        }
      } catch (e) {}
      if (hasSkin) continue;
      var rec = null;
      try { rec = ob.getRechargeRecordInfo(item.payId); } catch (e) {}
      if (rec && Number(rec.count) > 0) continue;
      addLog("160级活动礼包：购买 " + item.name + "（payId=" + item.payId + "，" + item.source + "）", "success");
      var res = await voucherPayOnce(item.payId, 1, item.name);
      if (!res.ok) {
        addLog("160级活动礼包：" + item.name + " 购买未完成（" + res.reason + "）", "warn");
      }
      await sleep(350);
    }
  }

  // 1. 购买幻铠特惠（Type 42 / 1042 WeekFund）并开启自选幻铠宝箱
  async function openAllHuankaiSelectionChests(g, token, logPrefix) {
    var ob = g && g.OpenBoxModel;
    if (!ob) return;
    var items = (g.Config && g.Config.KnightsItemConfig) || {};
    var selectCfg = (g.Config && g.Config.KnightsUseItemSelectConfig) || {};
    var skinModel = g.SkinModel || g.OpenBoxSkinModel || null;
    var ids = Object.keys(items);
    for (var k = 0; k < ids.length && dailyTaskStillAlive(token); k++) {
      var item = items[ids[k]];
      if (!item || Number(item.useType) !== 5) continue;
      var count = Number(ob.getItemCountById(item.id)) || 0;
      if (count <= 0) continue;
      var name = translatedText(item.name, "");
      if (!/幻铠|幻凯/.test(name)) continue;
      // 尽量挑未拥有的幻铠索引，防止重复开同一件
      var pickIdx = 0;
      try {
        var selRow = selectCfg[item.useArg];
        var rewards = (selRow && Array.isArray(selRow.rewards)) ? selRow.rewards : [];
        if (rewards.length && skinModel) {
          for (var r = 0; r < rewards.length; r++) {
            var sid = Number(rewards[r] && rewards[r].id) || 0;
            var owned = false;
            if (typeof skinModel.isHaveSkin === "function") owned = !!skinModel.isHaveSkin(sid);
            else if (typeof skinModel.checkHasSkin === "function") owned = !!skinModel.checkHasSkin(sid);
            if (!owned) { pickIdx = r; break; }
          }
        }
      } catch (e) {}
      addLog((logPrefix || "幻铠自选箱") + "：打开 " + name + " ×" + count + "（选第 " + (pickIdx + 1) + " 项）", "success");
      try {
        for (var c = 0; c < count && dailyTaskStillAlive(token); c++) {
          await gameRpc(ob, 10025, { index: item.id, count: 1, selects: [pickIdx] }, 15000);
          await sleep(250);
          // 若还有多箱，下一箱重新找未拥有幻铠
          if (c + 1 < count && selectCfg[item.useArg] && skinModel) {
            var rlist = selectCfg[item.useArg].rewards || [];
            for (var r2 = 0; r2 < rlist.length; r2++) {
              var sid2 = Number(rlist[r2] && rlist[r2].id) || 0;
              var own2 = (typeof skinModel.isHaveSkin === "function" && skinModel.isHaveSkin(sid2)) ||
                (typeof skinModel.checkHasSkin === "function" && skinModel.checkHasSkin(sid2));
              if (!own2) { pickIdx = r2; break; }
            }
          }
        }
      } catch (e) {}
      await sleep(250);
    }
  }

  function isSkinOwnedById(g, skinId) {
    var sid = Number(skinId) || 0;
    if (!sid) return false;
    var skinModel = g && (g.SkinModel || g.OpenBoxSkinModel || g.OpenBoxModel);
    try {
      if (skinModel && typeof skinModel.isHaveSkin === "function") return !!skinModel.isHaveSkin(sid);
      if (skinModel && typeof skinModel.checkHasSkin === "function") return !!skinModel.checkHasSkin(sid);
      if (g && g.OpenBoxModel && typeof g.OpenBoxModel.hasSkin === "function") return !!g.OpenBoxModel.hasSkin(sid);
    } catch (e) {}
    return false;
  }

  function isWeekFundHuankaiAlreadyOwned(g, act) {
    if (!g || !act) return false;
    var cfgTable = (g.Config && g.Config.KnightsActivityType42Config && g.Config.KnightsActivityType42Config[act.id]) ||
      (typeof act.GetConfig === "function" ? act.GetConfig() : null) || {};
    var itemsCfg = (g.Config && g.Config.KnightsItemConfig) || {};
    var selectCfg = (g.Config && g.Config.KnightsUseItemSelectConfig) || {};
    var skinIds = [];
    Object.keys(cfgTable).forEach(function (k) {
      var row = cfgTable[k];
      var list = (row && Array.isArray(row.item)) ? row.item : [];
      list.forEach(function (it) {
        var id = Number(it && it.id) || 0;
        if (!id) return;
        if (id >= 30000000 && id < 31000000) {
          skinIds.push(id);
        } else {
          var meta = itemsCfg[id];
          if (meta && Number(meta.useType) === 5 && /幻铠|幻凯/.test(translatedText(meta.name, ""))) {
            var sel = selectCfg[meta.useArg];
            if (sel && Array.isArray(sel.rewards)) {
              sel.rewards.forEach(function (r) {
                if (r && r.id) skinIds.push(Number(r.id));
              });
            }
          }
        }
      });
    });
    if (!skinIds.length) return false;
    // 如果当期周基金里列出的幻铠全部都已拥有，则跳过购买避免浪费
    return skinIds.every(function (sid) { return isSkinOwnedById(g, sid); });
  }

  async function buyWeekFundAndOpenHuankaiChest(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return;
    var types = [42, 1042];
    for (var i = 0; i < types.length && dailyTaskStillAlive(token); i++) {
      var act = null;
      try { act = actModel.GetActivityDataByType(types[i]); } catch (e) {}
      if (!act) continue;
      var bought = false;
      try { bought = typeof act.isBuyWeekFund === "function" && !!act.isBuyWeekFund(); } catch (e) {}
      if (!bought && isWeekFundHuankaiAlreadyOwned(g, act)) {
        addLog("幻铠特惠（活动 " + act.id + "）：当期幻铠均已拥有，跳过购买避免浪费", "info");
        continue;
      }
      if (!bought && typeof act.getWeekFundGoodsId === "function") {
        var payId = Number(act.getWeekFundGoodsId()) || 0;
        if (payId > 0) {
          addLog("160级幻铠特惠：购买活动 " + act.id + "（type=" + types[i] + "，payId=" + payId + "）", "success");
          var res = await voucherPayOnce(payId, 1, "幻铠特惠" + act.id);
          if (!res.ok) {
            addLog("160级幻铠特惠购买失败：" + res.reason, "warn");
          } else {
            addLog("160级幻铠特惠购买成功，等待奖励发放", "success");
            await sleep(800);
          }
        }
      }
    }
    await openAllHuankaiSelectionChests(g, token, "160级幻铠特惠");
  }

  // 2. 定制礼包 1-9（Type 41 OptionalGiftPack + HonourSales 兜底）
  async function buyOptionalGiftPack41(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var act = actModel && actModel.GetActivityDataByType(41);
    if (!act || !ob) {
      addLog("160级定制礼包：当前未检测到 Type 41 定制礼包活动", "warn");
      return;
    }
    var cfgMap = (g.Config && g.Config.KnightsActivityType41Config &&
      g.Config.KnightsActivityType41Config[act.id]) || (act.GetConfig && act.GetConfig()) || {};
    var poolRoot = (g.Config && g.Config.KnightsActivityType41PoolConfig) || {};
    var poolCfg = poolRoot[act.id] || poolRoot;
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var sgTable = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var payTable = (g.Config && g.Config.PayItemsConfig) || {};

    var b1Cfg = (loadDailyAdvCfg().b1) || { order: [], enabled: {} };
    var b1Order = Array.isArray(b1Cfg.order) ? b1Cfg.order.map(function (x) { return Number(x); }) : [];
    var b1Enabled = b1Cfg.enabled || {};

    function pickPoolId(poolIds, slotIdx) {
      if (!Array.isArray(poolIds) || !poolIds.length) return 0;
      var list = poolIds.map(function (pid) {
        var row = poolCfg[pid] || {};
        var itemObj = row.reward || row.item || {};
        var itemId = Number(itemObj.id || row.itemId) || 0;
        var it = itemTable[itemId] || {};
        return { pid: Number(pid), itemId: itemId, name: translatedText(it.name, String(itemId)) };
      });
      if (b1Order.length) {
        var best = null;
        var bestRank = 999999;
        for (var p = 0; p < list.length; p++) {
          var keyStr = String(list[p].itemId);
          if (b1Enabled[keyStr] === false) continue;
          var rIdx = b1Order.indexOf(list[p].itemId);
          if (rIdx >= 0 && rIdx < bestRank) {
            bestRank = rIdx;
            best = list[p];
          }
        }
        if (best) return best.pid;
      }
      if (slotIdx === 0) {
        for (var a = 0; a < list.length; a++) {
          if (list[a].itemId === 10400000 || /宝箱/.test(list[a].name)) return list[a].pid;
        }
      } else if (slotIdx === 1) {
        for (var b = 0; b < list.length; b++) {
          if (list[b].itemId === 301000002 || list[b].itemId === 301000003 ||
            /魔兽蛋/.test(list[b].name)) return list[b].pid;
        }
        for (var c = 0; c < list.length; c++) {
          if (list[c].itemId === 10900000 || /符文/.test(list[c].name)) return list[c].pid;
        }
      }
      return list[0].pid;
    }

    var rows = Object.keys(cfgMap).map(function (k) { return cfgMap[k]; })
      .filter(function (r) { return r && r.shopId; })
      .sort(function (a, b) { return Number(a.shopId) - Number(b.shopId); });

    addLog("160级定制礼包：扫描到 " + rows.length + " 档定制礼包（活动 " + act.id + "）");
    for (var i = 0; i < rows.length && dailyTaskStillAlive(token); i++) {
      act = actModel.GetActivityDataByType(41) || act;
      var row = rows[i];
      var shopId = Number(row.shopId);
      var limit = Number(row.limit) || 1;
      var bought = Number((act.buyRecords && act.buyRecords[shopId]) || 0);
      var remain = Math.max(0, limit - bought);
      if (remain <= 0) continue;

      // 逐个槽位发送选奖并等待服务端回包确认，确保不会出现“请先选择完奖励”
      var slots = Array.isArray(row.chooseItem) ? row.chooseItem : [];
      for (var slotIdx = 0; slotIdx < slots.length && dailyTaskStillAlive(token); slotIdx++) {
        act = actModel.GetActivityDataByType(41) || act;
        var chosen = act.chooseMap && act.chooseMap[shopId] && act.chooseMap[shopId][slotIdx];
        var wantPid = pickPoolId(slots[slotIdx], slotIdx);
        var choiceIdx = Array.isArray(slots[slotIdx]) ? slots[slotIdx].indexOf(wantPid) : 0;
        if (choiceIdx < 0) choiceIdx = 0;
        if (wantPid > 0 && Number(chosen) !== wantPid) {
          var key = 10 * shopId + slotIdx;
          try {
            // OptionalGiftPackSelectWin 第4参数必须传数组下标 choiceIdx（0,1,2...），不是 poolId
            await sendActivityRewardAsync(actModel, act.id, 0, key, choiceIdx);
          } catch (e) {}
          // 等待本地 chooseMap 同步（最多 1.5s）
          var syncEnd = Date.now() + 1500;
          while (Date.now() < syncEnd && dailyTaskStillAlive(token)) {
            act = actModel.GetActivityDataByType(41) || act;
            if (act.chooseMap && act.chooseMap[shopId] &&
              Number(act.chooseMap[shopId][slotIdx]) === wantPid) break;
            await sleep(100);
          }
        }
      }
      // 购买前最后确认是否全部槽位都已选完
      act = actModel.GetActivityDataByType(41) || act;
      if (typeof act.isExsitNoSelect === "function" && act.isExsitNoSelect(shopId)) {
        addLog("160级定制礼包：档位 " + (i + 1) + "（" + shopId + "）仍有未保存的自选槽，已跳过避免退款", "warn");
        continue;
      }

      var sg = sgTable[shopId] || {};
      var payId = Number(sg.payId || shopId);
      var isPaid = !!payTable[payId] && Number(payTable[payId].cash) > 0;
      if (isPaid) {
        addLog("160级定制礼包：批量购买档位 " + (i + 1) + "（payId=" + payId + "）×" + remain, "success");
        var res = await voucherPayOnce(payId, remain, "定制礼包" + (i + 1));
        if (!res.ok) {
          if (remain > 1 && /批量|数量|上限|超限|count/i.test(res.reason || "")) {
            for (var t = 0; t < remain && dailyTaskStillAlive(token); t++) {
              addLog("160级定制礼包：逐份购买档位 " + (i + 1) + "（payId=" + payId + "，" + (t + 1) + "/" + remain + "）", "success");
              var rOne = await voucherPayOnce(payId, 1, "定制礼包" + (i + 1));
              if (!rOne.ok) { addLog("160级定制礼包 " + (i + 1) + " 购买失败：" + rOne.reason, "warn"); break; }
              await sleep(300);
            }
          } else {
            addLog("160级定制礼包 " + (i + 1) + " 购买失败：" + res.reason, "warn");
          }
        }
        await sleep(320);
      } else {
        for (var f = 0; f < remain && dailyTaskStillAlive(token); f++) {
          addLog("160级定制礼包：领取免费档位 " + (i + 1) + "（" + shopId + "）", "success");
          try { ob.sendBuyGoods(shopId); } catch (e) {}
          await sleep(250);
        }
      }
    }
  }

  // 4.1 累充回馈（Type 7）一键领取全部可领档位
  async function claimAddupRechargeRewards(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var act = actModel && actModel.GetActivityDataByType(7);
    if (!act) return 0;
    var cfg = (typeof act.GetConfig === "function" && act.GetConfig()) || {};
    var score = Number(act.score) || 0;
    var claimed = 0;
    var keys = Object.keys(cfg).sort(function (a, b) { return Number(a) - Number(b); });
    for (var i = 0; i < keys.length && dailyTaskStillAlive(token); i++) {
      var row = cfg[keys[i]];
      if (!row) continue;
      var idx = Number(row.index != null ? row.index : keys[i]);
      var need = Number(row.value) || 0;
      if (need > 0 && score < need) continue;
      var done = (Array.isArray(act.recordList) && act.recordList.indexOf(idx) >= 0) ||
        (act.records && Number(act.records[idx]) > 0);
      if (done) continue;
      try {
        actModel.sendActivityReward(act.id, 0, idx, 0);
        claimed++;
        await sleep(180);
      } catch (e) {}
    }
    if (claimed > 0) addLog("累充回馈：已自动领取 " + claimed + " 档奖励", "success");
    return claimed;
  }

  // 4.2 赏金任务（Type 35）：优先换购宝箱，再按顺序换购其余项
  function getBounty35Items(g, act) {
    var cfg = (g.Config && g.Config.KnightsActivityType35Config &&
      g.Config.KnightsActivityType35Config[act.id]) || {};
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var adv = loadDailyAdvCfg();
    var c1 = adv.c1 || { order: [], enabled: {} };
    var rows = Object.keys(cfg).map(function (k) { return cfg[k]; }).filter(Boolean);
    var list = rows.map(function (row) {
      var idx = Number(row.index);
      var rid = Number(row.rewarditem && row.rewarditem.id) || 0;
      var rcnt = Number(row.rewarditem && row.rewarditem.count) || 1;
      var rname = translatedText((itemTable[rid] || {}).name, String(rid));
      var isBox = (rid === 10400000 || /宝箱/.test(rname));
      var enabled = (c1.enabled && typeof c1.enabled[idx] === "boolean") ? c1.enabled[idx] : true;
      var orderIdx = Array.isArray(c1.order) ? c1.order.indexOf(idx) : -1;
      return {
        idx: idx,
        row: row,
        name: rname + "×" + rcnt,
        costLabel: "积分×" + (Number(row.value) || 0),
        isBox: isBox,
        enabled: enabled,
        orderIdx: orderIdx
      };
    });
    list.sort(function (a, b) {
      if (a.orderIdx >= 0 && b.orderIdx >= 0) return a.orderIdx - b.orderIdx;
      if (a.orderIdx >= 0) return -1;
      if (b.orderIdx >= 0) return 1;
      if (a.isBox !== b.isBox) return a.isBox ? -1 : 1;
      return a.idx - b.idx;
    });
    return list;
  }

  async function exchangeBountyWelfare(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var act = actModel && actModel.GetActivityDataByType(35);
    if (!act) return;
    var entries = getBounty35Items(g, act).filter(function (e) { return e.enabled; });
    for (var i = 0; i < entries.length && dailyTaskStillAlive(token); i++) {
      act = actModel.GetActivityDataByType(35) || act;
      var entry = entries[i];
      var row = entry.row;
      var unitCost = Number(row.value) || 0;
      if (unitCost <= 0) continue;
      var score = Number(act.score) || 0;
      var affordable = Math.floor(score / unitCost);
      if (affordable <= 0) continue;
      var bought = 0;
      try {
        bought = typeof act.getBuyCountByIndex === "function"
          ? (Number(act.getBuyCountByIndex(row.index)) || 0)
          : (Number(act.records && act.records[row.index]) || 0);
      } catch (e) {}
      var limit = Number(row.count);
      var remain = limit > 0 ? Math.max(0, limit - bought) : affordable;
      var qty = Math.min(affordable, remain);
      if (qty <= 0) continue;
      addLog("赏金任务换购：" + entry.name + " × " + qty, "success");
      try { actModel.sendActivityReward(act.id, 0, row.index, qty); } catch (e) {}
      await sleep(320);
    }
  }

  // 4.3 魔兽蛋不足时购买 999 个，并执行自动开蛋与魔兽合成
  async function buyEggsAndComposeWarcraft(g, token) {
    var model = warcraftModel();
    var ob = g.OpenBoxModel;
    if (!model || !ob) return;
    // 确保格子尽量解锁
    for (var u = 0; u < 30 && dailyTaskStillAlive(token) && !warcraftUnlockState.done; u++) {
      if (!warcraftUnlockAllSlots(model, token)) break;
      await sleep(180);
    }
    // 检查当前背包是否还有魔兽蛋
    var eggId = warcraftEggInBag(model);
    if (!eggId) {
      if(monsterPurchaseGoalReached(g,true))return;
      var buyId = WAR_DIAMOND_EGG_ID;
      var buyCount = 999;
      addLog("160级魔兽：背包暂无魔兽蛋，购买 " + buyCount + " 个魔兽蛋（" + buyId + "）", "success");
      try {
        await gameRpc(model, 11407, { itemId: buyId, count: buyCount }, 15000);
        await sleep(500);
      } catch (e) {
        addLog("160级魔兽：批量买蛋异常（" + errorText(e) + "）", "warn");
      }
      eggId = warcraftEggInBag(model) || buyId;
    }
    var api = window.PetAutoCompose;
    var inventory = function (id) { return Number(ob.getItemCountById(id)) || 0; };
    addLog("160级魔兽：开始自动开蛋与合成（目标最高品质）", "success");
    for (var step = 0; step < 600 && dailyTaskStillAlive(token); step++) {
      if (api && typeof api.nextAction === "function") {
        var action = null;
        try {
          action = api.nextAction(model, g.Config, inventory, {
            targetQuality: 8, feedUid: 0, refineUid: 0, eggId: warcraftEggInBag(model) || eggId
          });
        } catch (e) { break; }
        if (!action || action.stop || action.wait) break;
        if (action.kind === "hatch") {
          try { await gameRpc(model, 11400, { itemId: action.eggId }, 10000); } catch (e) { break; }
        } else if (action.kind === "compose") {
          try {
            await gameRpc(model, 11401, { uid: action.uid, materialUid: action.materialUid }, 10000);
          } catch (e) { break; }
        } else {
          break;
        }
        await sleep(90);
      } else {
        // 无 PetAutoCompose 时用内置合成/孵化兜底
        var did = warcraftComposeOnce(model, token) || warcraftHatchOnce(model, token);
        if (!did) break;
        await sleep(220);
      }
    }
    addLog("160级魔兽：开蛋与合成本轮处理完成", "success");
  }

  // 4.4 扫描所有已开启活动，自动领取可领奖励
  async function claimAllClaimableActivities(g, token) {
    var actModel = g.OpenBoxActivityModel;
    if (!actModel || !actModel.activityData) return;
    var totalClaimed = 0;
    totalClaimed += await claimAddupRechargeRewards(g, token);
    var acts = Object.values(actModel.activityData || {});
    for (var i = 0; i < acts.length && dailyTaskStillAlive(token); i++) {
      var act = acts[i];
      if (!act || !act.id) continue;
      if (typeof act.isOpenActivity === "function" && !act.isOpenActivity()) continue;
      var t = Number(act.type);
      // 跳过需要花资源/自选/抽奖类的活动（已在专用流程里处理）
      if ([7, 11, 33, 35, 36, 39, 40, 41, 45, 48, 50, 52, 53, 54, 55, 57, 59, 1040, 2001, 2002, 2003, 2101, 2103, 2104].indexOf(t) >= 0) continue;
      var hasRed = false;
      try {
        if (typeof act.isShowRedPoint === "function") hasRed = !!act.isShowRedPoint();
        else if (typeof act.showRedPoint === "function") hasRed = !!act.showRedPoint();
      } catch (e) {}
      if (!hasRed) continue;
      var cfg = null;
      try { cfg = typeof act.GetConfig === "function" ? act.GetConfig() : null; } catch (e) {}
      if (!cfg || typeof cfg !== "object") continue;
      var keys = Object.keys(cfg);
      for (var k = 0; k < keys.length && dailyTaskStillAlive(token); k++) {
        var row = cfg[keys[k]];
        if (!row) continue;
        var idx = Number(row.index != null ? row.index : (row.id != null ? row.id : keys[k]));
        if (!Number.isFinite(idx)) continue;
        var already = (Array.isArray(act.recordList) && act.recordList.indexOf(idx) >= 0) ||
          (act.records && Number(act.records[idx]) > 0);
        if (already) continue;
        var need = Number(row.value || row.score || row.day || 0);
        var curScore = Number(act.score || act.record || 0);
        if (need > 0 && curScore < need) continue;
        // 避免误触发带消耗的活动项
        if (row.cost || row.payitems || row.payId) continue;
        try {
          actModel.sendActivityReward(act.id, 0, idx, 0);
          totalClaimed++;
          await sleep(160);
        } catch (e) {}
      }
    }
    if (totalClaimed > 0) {
      addLog("全局活动领奖：共自动领取 " + totalClaimed + " 项可领活动奖励", "success");
    }
  }

  async function buyHonourCustomGifts(g, token) {
    var ob = g.OpenBoxModel;
    var hs = ob && ob.honourSalesData;
    if (!hs || typeof hs.getGiftConfig !== "function") return;
    var gifts = hs.getGiftConfig() || {};
    var chooseCfg = (g.Config && g.Config.KnightsActivityHonourSalesChooseConfig) || {};
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var sgTable = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var payTable = (g.Config && g.Config.PayItemsConfig) || {};

    function pickChoiceIndex(optionIds, slotIdx) {
      if (!Array.isArray(optionIds) || !optionIds.length) return 0;
      var names = optionIds.map(function (cid) {
        var row = chooseCfg[cid];
        var itemId = Number(row && row.item && row.item.id) || 0;
        var it = itemTable[itemId] || {};
        return { itemId: itemId, name: translatedText(it.name, String(itemId)) };
      });
      if (slotIdx === 0) {
        for (var a = 0; a < names.length; a++) {
          if (names[a].itemId === 10400000 || /宝箱/.test(names[a].name)) return a;
        }
      } else if (slotIdx === 1) {
        for (var b = 0; b < names.length; b++) {
          if (/魔兽蛋/.test(names[b].name)) return b;
        }
        for (var c = 0; c < names.length; c++) {
          if (names[c].itemId === 10900000 || /符文/.test(names[c].name)) return c;
        }
      }
      return 0;
    }

    var giftIds = Object.keys(gifts).map(Number).sort(function (a, b) { return a - b; });
    for (var i = 0; i < giftIds.length && dailyTaskStillAlive(token); i++) {
      var gid = giftIds[i];
      var gift = gifts[gid];
      if (!gift) continue;
      var sg = sgTable[gid] || {};
      var limit = Number(sg.limit) || 1;
      var bought = 0;
      try {
        var rec = ob.getRechargeRecordInfo(gid);
        bought = rec ? (Number(rec.count) || 0) : 0;
      } catch (e) {}
      var remain = Math.max(0, limit - bought);
      if (remain <= 0) continue;

      // 1. 先按规则选好定制槽位：第1个选宝箱，第2个选魔兽蛋或符文
      var slots = Array.isArray(gift.chooseItem) ? gift.chooseItem : [];
      for (var slotIdx = 0; slotIdx < slots.length; slotIdx++) {
        var pickIdx = pickChoiceIndex(slots[slotIdx], slotIdx);
        var curIdx = undefined;
        try { curIdx = hs.getChooseIndex(gid, slotIdx); } catch (e) {}
        if (curIdx !== pickIdx && typeof ob.requestChooseHonourGift === "function") {
          ob.requestChooseHonourGift(gid, slotIdx, pickIdx);
          await sleep(280);
        }
      }

      // 2. 买光该档定制礼包限购
      var payId = Number(sg.payId || 0);
      var isPaid = payId > 0 && !!payTable[payId] && Number(payTable[payId].cash) > 0;
      if (isPaid) {
        addLog("160级定制礼包：批量购买礼包 " + gid + " ×" + remain, "success");
        var res = await voucherPayOnce(payId, remain, "定制礼包" + gid);
        if (!res.ok) {
          addLog("160级定制礼包 " + gid + " 购买失败（" + res.reason + "）", "warn");
        }
        await sleep(350);
      } else {
        for (var t = 0; t < remain && dailyTaskStillAlive(token); t++) {
          addLog("160级定制礼包：领取免费礼包 " + gid, "success");
          try { ob.sendBuyGoods(gid); } catch (e) {}
          await sleep(250);
        }
      }
    }
  }

  async function runLuckyTurntableAll(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var act = actModel && actModel.GetActivityDataByType(45);
    if (!act) return;
    var spun = 0;
    for (var i = 0; i < 30 && dailyTaskStillAlive(token); i++) {
      act = actModel.GetActivityDataByType(45) || act;
      var left = 0;
      try { left = Number(act.getLastTimes()) || 0; } catch (e) {}
      if (left <= 0) break;
      var cfg = null;
      try { cfg = act.GetConfig()[act.getNowTurn()]; } catch (e) {}
      if (!cfg || !cfg.cost || !ob.checkItemEnough(cfg.cost.id, cfg.cost.count)) {
        addLog("160级幸运转盘：钻石不足，停止抽奖（剩余次数 " + left + "）", "warn");
        break;
      }
      addLog("160级幸运转盘：第 " + (spun + 1) + " 次抽奖（剩余 " + left + " 次）", "success");
      try { actModel.sendActivityReward(act.id, 0, 1, 0); } catch (e) { break; }
      spun++;
      await sleep(450);
    }
    const remaining=act.getLastTimes?.();
    if(Number.isInteger(remaining)&&remaining>=0)return {done:remaining===0,note:"剩余 "+remaining+" 次"};
  }

  // A0: 自动一键领取全部邮件
  const submittedMailObjects=new WeakSet();
  async function claimAllMails(g, token) {
    const sent = new Set();
    let pending, ready = false;
    for (let i=0; i<11 && dailyTaskStillAlive(token); i++) {
      if (i) await sleep(500);
      if (!dailyTaskStillAlive(token)) return;
      const mail=g?.OpenBoxMailModel;
      if (!mail?.getMailByReceive || !mail.sendGetItem) continue;
      const list=mail.getMailByReceive();
      if (!Array.isArray(list)) continue;
      ready=true;
      pending=new Map(list.filter(m=>m?.handle).map(m=>[String(m.handle),m]));
      const handles=[];
      pending.forEach((m,key)=>{if(!sent.has(key)&&!submittedMailObjects.has(m)){sent.add(key);handles.push(m.handle);}});
      if(handles.length){
        mail.sendGetItem(handles);
        handles.forEach(h=>submittedMailObjects.add(pending.get(String(h))));
        addLog("自动领邮件：已提交 "+handles.length+" 封");
      }
    }
    if(!ready) return addLog("自动领邮件：邮箱未同步","warn");
    const left=[...sent].filter(k=>pending.has(k)).length;
    addLog(sent.size?"自动领邮件：已确认 "+(sent.size-left)+" 封，待确认 "+left+" 封":"自动领邮件：暂无可领附件",left?"warn":"info");
    return {done:pending.size===0,note:pending.size?"待领取 "+pending.size+" 封":"当前无待领取附件"};
  }

  function campShopRows(g) {
    const c=g?.Config, base=c?.KnightsCampWarBaseConfig;
    if(!base?.rewardItem) return [];
    return (c.KnightsShopConfig?.[8001]?.goods||[]).flatMap(id=>{
      const v=c.KnightsShopGoodsConfig?.[id];
      if(!v?.switch || v.payId || v.costId?.length!==1 || +v.costId[0]!==+base.rewardItem || !(v.costCount?.[0]>0) || !(v.limit>0))return [];
      return [{id:+id,name:translatedText(c.KnightsItemConfig?.[v.showAwardType]?.name,"商品#"+id),price:+v.costCount[0],limit:+v.limit}];
    });
  }

  async function exchangeCampMerit(g,alive) {
    const ob=g.OpenBoxModel, currency=g.Config.KnightsCampWarBaseConfig.rewardItem;
    if(!g.CampWarModel.checkShopOpen()||!ob.info?.rechargeinfo?.records)return;
    const rows=campShopRows(g);
    for(const id of campSettings(g).meritIds||[]){
      if(!alive())return;
      const row=rows.find(v=>v.id===id);
      if(!row)return addLog("功勋：商品 #"+id+" 不可用，保留余额","warn");
      const bought=Number(ob.getBuyItemCount(id)||0), left=row.limit-bought;
      if(left<=0)continue;
      const balance=Number(ob.getItemCountById(currency)||0);
      const count=Math.min(left,Math.floor(balance/row.price));
      if(!(count>0))return addLog("功勋："+balance+" 不足以兑换 "+row.name+"，保留至下次");
      const result=await gameRpc(ob,10020,{index:id,count},15000);
      if(!rpcSucceeded(result))throw Error("兑换 "+row.name+" 未确认，停止后续兑换");
      if(Number(ob.getBuyItemCount(id)||0)===bought)ob.recordGoodsId(id,count);
      addLog("功勋兑换："+row.name+" ×"+count);
      for(let i=0;i<20 && alive() && ob.getItemCountById(currency)>balance-count*row.price;i++)await sleep(150);
      if(count<left || ob.getItemCountById(currency)>balance-count*row.price)return addLog("功勋：保留余额，下次继续核对 "+row.name);
    }
  }

  let campRuneBusy=false;
  async function prepareCampRune(g,alive,equip) {
    if(campRuneBusy)return;
    campRuneBusy=true;
    try{await updateCampRune(g,alive,equip);}finally{campRuneBusy=false;}
  }

  async function updateCampRune(g,alive,equip) {
    const model=g.MythicModel, hp=healthRuneEntry(model), c=g.Config;
    const matches=(model?.mythicJackpotInfos||[]).filter(e=>{
      const map=c.KnightsMythicsMapConfig?.[e.mapId], item=c.KnightsItemConfig?.[map?.itemID];
      if(!map?.itemID || e===hp)return false;
      const text=[map.name,map.desc,item?.name,item?.desc].map(x=>{try{return window.OpenBoxUtil?.ConvertLanguageToText(x)||translatedText(x,"");}catch(_){return translatedText(x,"");}}).join(" ");
      return /满血|满生命|生命值?为?满|生命值?为?100%/.test(text)&&/增伤|伤害提升|提高伤害|伤害增加|造成.{0,12}伤害/.test(text)&&!/减伤|受到的伤害降低/.test(text);
    });
    if(matches.length!==1)return addLog("三军：未唯一识别满血增伤符文，保留当前符文","warn");
    const e=matches[0], id=+c.KnightsMythicsMapConfig[e.mapId].itemID;
    const full=hp?.level>0 && !model.getAttrs(hp,true) && Number(model.getLvUpCost(hp))===0;
    for(let i=0;i<60 && alive() && (full||!e.level);i++){
      const cost=Number(model.getLvUpCost(e)), have=Number(e.fragments||0);
      if(!model.getAttrs(e,true)||!(cost>0)||have+(full&&e.level?mythicUniversalFragments():0)<cost)break;
      const old=+e.level||0, r=await gameRpc(model,10802,{id},15000);
      if(!rpcSucceeded(r)||!(r.level>old))break;
      e.level=+r.level;
      e.fragments=Number(r.fragments??Math.max(0,have-cost));
      addLog("满血增伤符文升级至 "+e.level+" 级");
      await sleep(350);
    }
    if(!equip||!alive())return;
    if(!e.level)return addLog("三军：满血增伤未激活，沿用现有符文","warn");
    if(+model.mythicInfo.equipId!==id){
      const r=await gameRpc(model,10803,{id},15000);
      if(!rpcSucceeded(r))throw Error("满血增伤切换未确认");
      model.mythicInfo.equipId=id;
      model.drawMythicInfo=e;
    }
    addLog("三军：已装备满血增伤");
  }

  let campBusy=false, campManual=null;
  function campKey(g){
    const id=g?.actorModel?.actorID;
    return id && String(id)!=="0"?"yd_camp_role_"+id:"";
  }
  function campSettings(g){
    try{
      const key=campKey(g),local=key&&JSON.parse(window.localStorage.getItem(key));
      if(local)return local;
    }catch(_){}
    return {campEnabled:recruitPowerCaps.campEnabled===true,meritIds:recruitPowerCaps.meritIds||[]};
  }
  function bindCampPanel(root){
    const box=root.querySelector("#ys_camp"),body=box.querySelector("div");
    box.ontoggle=()=>{
      if(!box.open)return;
      const g=window.GameGlobalYDXZ,key=campKey(g);
      body.replaceChildren();
      if(!key){body.textContent="进入主城后重新展开，读取当前角色配置";return;}
      const cfg=campSettings(g),order=cfg.meritIds.slice(),rows=campShopRows(g);
      const line=()=>body.appendChild(document.createElement("div"));
      line().textContent="只打可达城池。功勋按顺序兑完，余额不足留到下次。";
      const select=document.createElement("select"),bar=line();
      bar.append(select);
      function button(host,text,fn){
        const b=document.createElement("button");b.type="button";b.textContent=text;
        b.style.cssText="margin:4px;padding:6px;color:white;background:#265341;border:1px solid #80bc94;border-radius:5px";
        b.onclick=fn;host.append(b);return b;
      }
      button(bar,"加入",()=>{if(select.value){order.push(+select.value);draw();}});
      const list=line(),status=line();
      function draw(){
        list.replaceChildren();select.replaceChildren();
        for(const v of rows)if(!order.includes(v.id))select.add(new Option(v.name+" · "+v.price+" 功勋 · 限"+v.limit,v.id));
        order.forEach((id,i)=>{
          const row=document.createElement("div"),v=rows.find(x=>x.id===id);
          row.textContent=(i+1)+". "+(v?v.name+" · "+v.price+" 功勋":"#"+id);
          for(const [text,d] of [["↑",-1],["↓",1],["删除",0]])button(row,text,()=>{
            if(!d)order.splice(i,1);
            else if(order[i+d])[order[i],order[i+d]]=[order[i+d],order[i]];
            draw();
          });
          list.append(row);
        });
      }
      draw();
      status.textContent=(window.localStorage.getItem(key)?"当前角色独立配置":"默认兑换顺序")+" · 余票 "+g.OpenBoxModel.getItemCountById(g.Config.KnightsCampWarBaseConfig.actionItem);
      button(body,"保存当前角色",()=>{
        if(campKey(g)!==key)return;
        window.localStorage.setItem(key,JSON.stringify({campEnabled:!!root.querySelector("[data-daily-id=camp_war]").checked,meritIds:order}));
        status.textContent="兑换顺序已保存，下次执行日常时生效";
      });
      button(body,"恢复默认兑换顺序",()=>{window.localStorage.removeItem(key);box.ontoggle();});
      const manual=button(body,"只打剩余票（不买礼包）",async()=>{
        if(campManual){campManual.stop=true;status.textContent="正在停止";return;}
        if(campBusy||islandOnlyMode||campKey(g)!==key){status.textContent="三军正在执行、角色已变更或处于纯海岛模式";return;}
        const flag=campManual={stop:false};
        manual.textContent="停止攻城";status.textContent="正在读取战场";
        try{await runCampStartup(g,null,flag);status.textContent="余票 "+g.OpenBoxModel.getItemCountById(g.Config.KnightsCampWarBaseConfig.actionItem)+"，详见起号日志";}
        catch(e){status.textContent=errorText(e);addLog("三军："+errorText(e),"warn");}
        finally{campManual=null;manual.textContent="只打剩余票（不买礼包）";}
      });
    };
  }

  function siegeTargets(g) {
    const m=g.CampWarModel;
    return Object.values(g.Config.KnightsCampWarMapConfig).filter(v=>v?.id>3 && v.monsterId>0 &&
      +v.id!==+m.GetSelfCityId() && !m.GetCityIsProhibit(v.id) && (m.IsCanSiegeCity(v.id)||m.GetCityCamp(v.id)===m.GetSelfCamp()))
      .sort((a,b)=>Number(m.IsCanSiegeCity(b.id))-Number(m.IsCanSiegeCity(a.id))||b.score-a.score||a.id-b.id);
  }

  async function runCampStartup(g,token,manual,selected) {
    const m=g.CampWarModel, ob=g.OpenBoxModel,c=g.Config,base=c.KnightsCampWarBaseConfig;
    const role=campKey(g),generation=starterGeneration;
    const alive=()=>campKey(g)===role && (manual?(!manual.stop&&!islandOnlyMode&&window.__YD_STARTER_GENERATION__===generation&&checkFleetZone()!==false):dailyTaskStillAlive(token)&&(selected||campSettings(g).campEnabled));
    if(campBusy)return addLog("三军：已有攻城任务");
    if(!alive()||!m||!base)return;
    campBusy=true;
    const tickets=()=>Number(ob.getItemCountById(base.actionItem)||0);
    async function refresh(){
      const info=await gameRpc(m,11800,{},12000);
      if(!rpcSucceeded(info))throw Error("战场信息未确认");
      m.onCampWarInfo(info);
    }
    try{
      await refresh();
      if(!alive()||!m.checkSeasonOpen()||!m.isFighting())return addLog("三军：未入阵营或非战斗期");
      if(!siegeTargets(g).length)return addLog("三军：暂无可攻城池，不购买礼包");
      try{await prepareCampRune(g,alive,true);}catch(e){addLog("三军：符文处理异常，沿用当前符文 "+errorText(e),"warn");}
      if(!manual&&!ob.info?.rechargeinfo?.records)addLog("三军：购买记录未同步，仅使用现有票","warn");
      if(!manual&&ob.info?.rechargeinfo?.records)
      for(const pid of new Set(base.campDailyPack||[])){
        if(!alive()||!m.isFighting())return;
        const pkg=c.KnightsPackageConfig[pid],gid=pkg?.ShopGoodsId,v=c.KnightsShopGoodsConfig[gid];
        if(!v?.switch || !(v.limit>0) || !v.payId || !pkg.item?.includes(base.actionItem) || typeof ob.getBuyItemCount!=="function")continue;
        const left=v.limit-getGoodsBoughtCount(ob,gid);
        if(!(left>0))continue;
        const before=tickets(),res=await voucherPayOnce(v.payId,left,"三军礼包#"+pid).catch(e=>({ok:false,reason:errorText(e)}));
        addLog("三军礼包 #"+pid+(res.ok?" 已购 ×"+left:" 未确认："+res.reason));
        for(let i=0;i<25 && alive() && tickets()<=before;i++)await sleep(200);
      }
      const rejected=new Set();
      let waits=0;
      while(alive() && m.isFighting()){
        const remaining=tickets();
        if(!remaining){
          if(++waits>2)break;
          await sleep(900);
          continue;
        }
        const city=siegeTargets(g).find(v=>!rejected.has(v.id));
        if(!city){
          if(++waits>2){addLog("三军：无其他可达城池或候选均未通过，保留 "+remaining+" 票","warn");break;}
          await sleep(1500);
          if(alive())await refresh();
          rejected.clear();
          continue;
        }
        rejected.add(city.id);
        const detail=await gameRpc(m,11800,{cityId:city.id,requirePlayers:false},12000);
        if(!alive())return;
        if(!rpcSucceeded(detail)||!siegeTargets(g).some(v=>v.id===city.id)||!tickets()){
          addLog("三军：城池 #"+city.id+" 状态改变或详情未确认，重新选城","warn");
          continue;
        }
        addLog("三军：攻城 "+translatedText(city.name,"#"+city.id)+"，剩余 "+remaining+" 票");
        let reply;
        try{reply=await gameRpc(g.CkFightingModel,10600,{type:115,enemyid:null,index:city.id,gm:false,rewardType:0},20000);}
        catch(e){addLog("三军："+errorText(e)+"，核对票数","warn");}
        if(!alive())return;
        if(reply&&!rpcSucceeded(reply)){
          addLog("三军：城池 #"+city.id+" 被拒绝 "+responseMessage(reply,"结果 "+reply.result)+"，切换城池","warn");
          await sleep(1200);
          if(alive())await refresh();
          continue;
        }
        if(reply)m.idolumBattleUpdate(reply,city.id);
        for(let i=0;i<50 && alive() && tickets()>=remaining;i++)await sleep(250);
        if(!alive())return;
        await refresh();
        if(tickets()>=remaining)throw Error("攻城后未确认扣票，余票 "+tickets()+"，请核对后点只打剩余票");
        addLog("三军：已扣票，剩余 "+tickets()+" 票");
        waits=0;rejected.clear();
        await sleep(700);
      }
      addLog("三军：本轮结束，余票 "+tickets());
      return {done:tickets()===0,note:"剩余 "+tickets()+" 票"};
    }finally{
      try{if(!manual && alive() && campSettings(g).meritIds?.length)await exchangeCampMerit(g,alive);}finally{campBusy=false;}
    }
  }

  // A9: 荣耀之路一直领取任务并晋升
  async function runHonorRoadAutoPromote(g, token) {
    var bm = g && g.BoxBookModel;
    if (!bm || !bm.baseData || typeof bm.getTaskData !== "function") {
      addLog("荣耀之路：数据尚未加载");
      return;
    }
    var claimedTasks = 0;
    var promoted = 0;
    for (var step = 0; step < 60 && dailyTaskStillAlive(token); step++) {
      var tasks = [];
      try { tasks = bm.getTaskData() || []; } catch (e) {}
      if (!tasks.length) break;
      var did = false;
      var finishedCount = 0;
      for (var i = 0; i < tasks.length && dailyTaskStillAlive(token); i++) {
        var t = tasks[i];
        var info = null;
        try { info = bm.getTaskDataInfo(t.id); } catch (e) {}
        var st = info ? Number(info.status) : 0;
        if (st === 10) {
          try { bm.sendTaskFinish(t.id); } catch (e) {}
          claimedTasks++;
          did = true;
          await sleep(260);
        } else if (st === 20) {
          finishedCount++;
        }
      }
      if (did) { await sleep(200); continue; }
      var gloryCfg = (g.Config && g.Config.KnightsGloryConfig) || {};
      var nextLv = (Number(bm.baseData.level) || 0) + 1;
      if (finishedCount >= tasks.length && gloryCfg[nextLv]) {
        try { bm.sendBookUpgrade(); } catch (e) { break; }
        promoted++;
        addLog("荣耀之路：自动晋升至第 " + nextLv + " 阶", "success");
        await sleep(450);
        try { if (g.ViewManager && typeof g.ViewManager.closeEasy === "function") g.ViewManager.closeEasy("OpenBoxCommonGetRewardWin"); } catch (e) {}
        continue;
      }
      break;
    }
    addLog("荣耀之路：本轮共领取任务 " + claimedTasks + " 项，晋升 " + promoted + " 阶", (claimedTasks + promoted) > 0 ? "success" : "info");
  }

  // B4: 幻铠自动升阶（扫描全部永久拥有且材料足够的幻铠，自动调用 sendKnightDressUp）
  async function runHuankaiAutoUpgrade(g, token) {
    var ssm = g && g.SuperSkinModel;
    var esm = g && g.OpenBoxEquipmentSkinModel;
    var ob = g && g.OpenBoxModel;
    var changeCfg = (g && g.Config && g.Config.KnightsDressChangeConfig) || {};
    var dressCfg = (g && g.Config && g.Config.KnightsDressConfig) || {};
    if (!ssm || !esm || !ob || typeof esm.sendKnightDressUp !== "function") {
      addLog("幻铠升阶：幻铠模块未就绪");
      return;
    }
    var upgraded = 0;
    for (var pass = 0; pass < 40 && dailyTaskStillAlive(token); pass++) {
      var did = false;
      var keys = Object.keys(changeCfg);
      for (var i = 0; i < keys.length && dailyTaskStillAlive(token); i++) {
        var sid = Number(keys[i]);
        var cfg = changeCfg[sid];
        if (!cfg || !cfg.costId || !cfg.costCount) continue;
        var owned = false;
        var isPermanent = false;
        var alreadyEnd = false;
        try {
          owned = typeof ssm.getHasSkin === "function" && !!ssm.getHasSkin(sid);
          isPermanent = Number(ob.getItemTimeOut(sid)) === 0;
          alreadyEnd = cfg.endId ? (typeof ssm.getHasSkin === "function" && !!ssm.getHasSkin(cfg.endId)) : false;
        } catch (e) {}
        if (!owned || !isPermanent || alreadyEnd) continue;
        var haveMain = Number(ob.getItemCountById(cfg.costId)) || 0;
        var haveAdd = cfg.addId ? (Number(ob.getItemCountById(cfg.addId)) || 0) : 0;
        if (haveMain + haveAdd < Number(cfg.costCount)) continue;
        var dRow = dressCfg[sid] || {};
        var nm = translatedText(dRow.name, String(sid));
        addLog("幻铠升阶：自动升阶「" + nm + "」（" + sid + " → " + (cfg.endId || "") + "）", "success");
        try { esm.sendKnightDressUp(sid); } catch (e) { continue; }
        upgraded++;
        did = true;
        await sleep(450);
      }
      if (!did) break;
    }
    addLog("幻铠升阶：本轮共升阶 " + upgraded + " 次", upgraded > 0 ? "success" : "info");
  }

  // E1: 宝石全自动（开随机包 + 开选择包选蓝 + 宝石券每批99买光 + 一键合6级 + 20孔平均升阶7/8/9/10级）
  async function runGemAutoPipeline(g, token) {
    var ob = g && g.OpenBoxModel;
    var jm = g && g.JewelModel;
    var itemsCfg = (g && g.Config && g.Config.KnightsItemConfig) || {};
    var selectCfg = (g && g.Config && g.Config.KnightsUseItemSelectConfig) || {};
    var gemCfg = (g && g.Config && g.Config.KnightsGemConfig) || {};
    if (!ob || !jm) {
      addLog("宝石自动化：宝石模块未就绪");
      return;
    }

    // 1. 打开背包里所有宝石随机包
    var randOpened = 0;
    var allItemIds = Object.keys(itemsCfg);
    for (var i = 0; i < allItemIds.length && dailyTaskStillAlive(token); i++) {
      var it = itemsCfg[allItemIds[i]];
      if (!it || Number(it.useType) === 5 || Number(it.useType) === 0) continue;
      var nm = translatedText(it.name, "");
      if (!/宝石/.test(nm) || !/包|箱|袋/.test(nm)) continue;
      for (var tries = 0; tries < 20 && dailyTaskStillAlive(token); tries++) {
        var cnt = Number(ob.getItemCountById(it.id)) || 0;
        if (cnt <= 0) break;
        var batch = Math.min(cnt, 999);
        try {
          await gameRpc(ob, 10025, { index: it.id, count: batch, selects: null }, 15000);
          randOpened += batch;
          await sleep(220);
        } catch (e) { break; }
      }
    }
    if (randOpened > 0) addLog("宝石自动化：已打开宝石随机包 ×" + randOpened, "success");

    // 2. 打开背包里所有宝石选择包（全部选蓝色宝石）
    var selOpened = 0;
    for (var j = 0; j < allItemIds.length && dailyTaskStillAlive(token); j++) {
      var sit = itemsCfg[allItemIds[j]];
      if (!sit || Number(sit.useType) !== 5) continue;
      var snm = translatedText(sit.name, "");
      if (!/宝石/.test(snm)) continue;
      var sRow = selectCfg[sit.useArg];
      var rewards = (sRow && Array.isArray(sRow.rewards)) ? sRow.rewards : [];
      if (!rewards.length) continue;
      var blueIdx = rewards.findIndex(function (r) {
        var gc = gemCfg[r.id];
        if (gc && Number(gc.colour) === 3) return true;
        var rit = itemsCfg[r.id] || {};
        return /lanbaoshi/i.test(String(rit.icon || "")) || /蓝/.test(translatedText(rit.name, ""));
      });
      if (blueIdx < 0) blueIdx = 0;
      for (var st = 0; st < 20 && dailyTaskStillAlive(token); st++) {
        var scnt = Number(ob.getItemCountById(sit.id)) || 0;
        if (scnt <= 0) break;
        var sbatch = Math.min(scnt, 999);
        try {
          await gameRpc(ob, 10025, { index: sit.id, count: sbatch, selects: [blueIdx] }, 15000);
          selOpened += sbatch;
          await sleep(220);
        } catch (e) { break; }
      }
    }
    if (selOpened > 0) addLog("宝石自动化：已打开宝石选择包（选蓝）×" + selOpened, "success");

    // 3. 把宝石券（10800000）全部买完宝石包（goodsId=1003，每批 999）
    var initTk = Number(ob.getItemCountById(10800000)) || 0;
    var ticketBought = 0;
    if (initTk > 0) {
      addLog("宝石自动化：检测到 " + initTk + " 张宝石券，开始按每批 999 购买宝石包", "success");
    } else {
      addLog("宝石自动化：当前背包无宝石券（10800000），跳过买券");
    }
    for (var tb = 0; tb < 500 && dailyTaskStillAlive(token); tb++) {
      var haveTk = Number(ob.getItemCountById(10800000)) || 0;
      if (haveTk <= 0) break;
      var buyN = Math.min(haveTk, 999);
      try {
        ob.sendBuyGoods(1003, buyN);
        ticketBought += buyN;
        var leftTk = Math.max(0, haveTk - buyN);
        updateDailyRowBadge("gem_auto_upgrade", "买券×" + ticketBought + " (剩" + leftTk + ")", "#ffd27a");
        if (tb === 0 || (tb + 1) % 10 === 0 || leftTk === 0) {
          addLog("宝石自动化：宝石券已购宝石包 ×" + ticketBought + "（剩余宝石券 " + leftTk + "）", "info");
        }
      } catch (e) {
        addLog("宝石自动化：宝石券购买异常：" + errorText(e), "warn");
        break;
      }
      await sleep(320);
    }
    if (ticketBought > 0) addLog("宝石自动化：宝石券购买完毕，共购宝石包 ×" + ticketBought, "success");

    // 4. 一键合成全部低级宝石到 6 级（Rpc 10014）
    for (var ac = 0; ac < 2 && dailyTaskStillAlive(token); ac++) {
      try {
        await gameRpc(jm, 10014, { level: 6 }, 15000);
      } catch (e) {}
      await sleep(450);
    }
    addLog("宝石自动化：已完成一键合成至 6 级，开始 25 孔平均升阶（优先消耗蓝色宝石）", "success");

    // 辅助：读取各宝石的背包空闲数（总库存 - 已镶嵌数）
    function getEquippedCountMap() {
      var map = {};
      var setList = (typeof jm.getSetJewels === "function" ? jm.getSetJewels() : jm._setJewelList) || [];
      for (var s = 0; s < setList.length; s++) {
        var id = Number(setList[s] && setList[s].id) || 0;
        if (id > 0) map[id] = (map[id] || 0) + 1;
      }
      return map;
    }

    function getBagCount(gemId, eqMap) {
      var total = Number(ob.getItemCountById(gemId)) || 0;
      var eq = (eqMap && eqMap[gemId]) || 0;
      return Math.max(0, total - eq);
    }

    // 辅助：用背包里更高级宝石替换 1..25 孔中最低级孔位（同级 6 级时优先穿非蓝色，把蓝色留在背包装配 7 级）
    var SLOT_COUNT = 25;
    async function equipBestToSlots() {
      var changed = 0;
      for (var k = 0; k < 50 && dailyTaskStillAlive(token); k++) {
        var eqMap = getEquippedCountMap();
        // 找 1..25 孔里等级最低的槽位
        var lowestPos = -1;
        var lowestLv = 999;
        for (var pos = 1; pos <= SLOT_COUNT; pos++) {
          var cur = typeof jm.getSetJewelByPos === "function" ? jm.getSetJewelByPos(pos) : null;
          var curLv = cur && gemCfg[cur.id] ? Number(gemCfg[cur.id].quality || 0) : 0;
          if (curLv < lowestLv) { lowestLv = curLv; lowestPos = pos; }
        }
        // 找背包空闲宝石里等级最高的（同为 6 级时优先选非蓝色，把蓝色 40100002 留给 7 级合成）
        var bestId = 0;
        var bestLv = lowestLv;
        var bestIsBlue6 = true;
        var gIds = Object.keys(gemCfg);
        for (var gi = 0; gi < gIds.length; gi++) {
          var gid = Number(gIds[gi]);
          var gRow = gemCfg[gid];
          var ql = Number(gRow && gRow.quality) || 0;
          if (ql <= lowestLv || getBagCount(gid, eqMap) <= 0) continue;
          var isBlue6 = (ql === 6 && Number(gRow.colour) === 3);
          if (ql > bestLv || (ql === bestLv && bestIsBlue6 && !isBlue6)) {
            bestLv = ql;
            bestId = gid;
            bestIsBlue6 = isBlue6;
          }
        }
        if (!bestId || lowestPos <= 0) break;
        var unid = 0;
        var allList = (typeof jm.getAllJewel === "function" ? jm.getAllJewel() : jm._jewelList) || [];
        for (var ui = 0; ui < allList.length; ui++) {
          if (Number(allList[ui].id) === bestId && Number(allList[ui].status) === 0) {
            unid = Number(allList[ui].unid) || 0;
            break;
          }
        }
        try { jm.sendSetJewel(unid, lowestPos, bestId); } catch (e) { break; }
        changed++;
        await sleep(260);
      }
      return changed;
    }

    // 5. 水位线平均升阶循环（25 孔先全 6 → 全 7 → 全 8 → 全 9 → 全 10，优先消耗蓝色宝石）
    var crafted = 0;
    for (var step = 0; step < 350 && dailyTaskStillAlive(token); step++) {
      await equipBestToSlots();
      var eqMap = getEquippedCountMap();
      var minLv = 999;
      for (var pos = 1; pos <= SLOT_COUNT; pos++) {
        var cur = typeof jm.getSetJewelByPos === "function" ? jm.getSetJewelByPos(pos) : null;
        var lv = cur && gemCfg[cur.id] ? Number(gemCfg[cur.id].quality || 0) : 0;
        if (lv < minLv) minLv = lv;
      }
      if (minLv < 6) {
        addLog("宝石自动化：25 孔尚未全达 6 级（当前最低 " + minLv + " 级），已铺满最高级宝石并停止", "info");
        break;
      }
      var targetLv = minLv + 1;
      if (targetLv > 10) {
        addLog("宝石自动化：25 孔已全部满阶（" + minLv + " 级）！", "success");
        break;
      }
      // 优先合成目标等级，缺材料时从低级配方逐级补齐，只使用背包空闲宝石
      var candidates = Object.keys(gemCfg).map(function (id) { return gemCfg[id]; }).filter(function (row) {
        if (!row || Number(row.quality) > targetLv || Number(row.quality) < 2) return false;
        var costs = Array.isArray(row.composeCost) ? row.composeCost : [];
        if (!costs.length) return false;
        return costs.every(function (c) { return getBagCount(c.id, eqMap) >= Number(c.count || 1); });
      });
      if (!candidates.length) {
        addLog("宝石自动化：背包已无可继续逐级合成的配方，目标把 25 孔平均升至 " + targetLv + " 级（当前最低 " + minLv + " 级，本轮进阶合成 " + crafted + " 颗）", "success");
        break;
      }
      // 优先选：1) 消耗蓝色 6 级宝石（40100003 / colour===3）的配方；2) 总数 % 3 !== 0；3) 材料最充裕
      function usesBlueGem(row) {
        return (row.composeCost || []).some(function (c) {
          var cg = gemCfg[c.id];
          return Number(c.id) === 40100003 || (cg && Number(cg.colour) === 3);
        });
      }
      candidates.sort(function (a, b) {
        var levelOrder = Number(b.quality) - Number(a.quality);
        if (levelOrder) return levelOrder;
        var ab = usesBlueGem(a) ? 0 : 1;
        var bb = usesBlueGem(b) ? 0 : 1;
        if (ab !== bb) return ab - bb;
        var aMod = (Number(ob.getItemCountById(a.id)) || 0) % 3 !== 0 ? 0 : 1;
        var bMod = (Number(ob.getItemCountById(b.id)) || 0) % 3 !== 0 ? 0 : 1;
        if (aMod !== bMod) return aMod - bMod;
        var aMin = Math.min.apply(null, a.composeCost.map(function (c) { return Math.floor(getBagCount(c.id, eqMap) / Number(c.count || 1)); }));
        var bMin = Math.min.apply(null, b.composeCost.map(function (c) { return Math.floor(getBagCount(c.id, eqMap) / Number(c.count || 1)); }));
        return bMin - aMin;
      });
      var pick = candidates[0];
      try {
        var reply = await gameRpc(jm, 10015, { id: Number(pick.id) }, 12000);
        if (reply && reply.result !== undefined && Number(reply.result) !== 0) {
          addLog("宝石进阶合成失败（id=" + pick.id + "）：" + responseMessage(reply, "result=" + reply.result), "warn");
          break;
        }
        crafted++;
        updateDailyRowBadge("gem_auto_upgrade", "均阶Lv" + minLv + "→" + targetLv + " (已合×" + crafted + ")", "#ffd27a");
      } catch (e) {
        addLog("宝石进阶合成异常：" + errorText(e), "warn");
        break;
      }
      await sleep(200);
    }

    // 6. 激活所有可点亮的宝石共鸣行
    var awoke = 0;
    for (var row = 1; row <= 5 && dailyTaskStillAlive(token); row++) {
      try {
        if (typeof jm.getAwakeStatusByRow === "function" && Number(jm.getAwakeStatusByRow(row)) === 2) {
          jm.sendJewelActiveFetterRequest(row);
          awoke++;
          await sleep(280);
        }
      } catch (e) {}
    }
    if (awoke > 0) addLog("宝石自动化：已自动激活 " + awoke + " 行宝石共鸣", "success");
    setDailyStopReason("gem_auto_upgrade", "停：材料/宝石券用完(合×" + crafted + " 共鸣+" + awoke + ")", "#a8df9b");
  }

  // ===== 通用：钻石不足时用代金券优先买带魔兽蛋的礼包（成长礼包每次最多99，648每次10）→ 飞刀648 → 极品魔能矿648 =====
  // 严禁买保级花/保护石（400041/400042）与回溯石（400045/400046）礼包！
  async function topUpDiamondsWithVoucher(g, reason, wantBatch) {
    var ob = g && g.OpenBoxModel;
    var actModel = g && g.OpenBoxActivityModel;
    var sgTbl = (g && g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var payTbl = (g && g.Config && g.Config.PayItemsConfig) || {};
    var pkgTbl = (g && g.Config && g.Config.KnightsPackageConfig) || {};
    var batch648 = Math.max(1, Number(wantBatch) || 10);
    if (!ob) return false;

    // 1. 优先扫描所有带魔兽蛋的成长礼包 / 常驻礼包（排除保级花304000003、回溯石304000001、未触发限时弹窗礼包）
    var eggPacks = [];
    Object.keys(sgTbl).forEach(function (k) {
      var sg = sgTbl[k];
      if (!sg || !sg.payId) return;
      var pid = Number(sg.payId);
      if (pid >= 600000 && pid < 700000) return; // 6xxxxx 属于限时弹窗礼包，后面单独查已触发列表
      if (pid === 400041 || pid === 400042 || pid === 400045 || pid === 400046) return;
      var pay = payTbl[pid];
      if (!pay || Number(pay.cash || 0) <= 0) return;
      var pname = String(pay.nameCN || "");
      if (/保护|保级|回溯/.test(pname)) return;
      var pk = pkgTbl[pid] || pkgTbl[sg.id];
      var items = (pk && Array.isArray(pk.item)) ? pk.item : [];
      var hasEgg = items.indexOf(301000003) >= 0 || items.indexOf(301000002) >= 0 || /魔兽成长|魔兽蛋/.test(pname);
      if (!hasEgg) return;
      if (items.indexOf(304000003) >= 0 || items.indexOf(304000001) >= 0) return;
      var lim = Number(sg.limit || 0);
      var bought = 0;
      try { bought = Number(ob.getBuyItemCount(sg.id)) || 0; } catch (e) {}
      var remain = lim > 0 ? Math.max(0, lim - bought) : 99;
      if (remain > 0) {
        eggPacks.push({ gid: Number(sg.id), payId: pid, name: pname || ("魔兽蛋礼包" + pid), cash: Number(pay.cash), remain: remain });
      }
    });
    eggPacks.sort(function (a, b) { return b.cash - a.cash || a.payId - b.payId; });
    for (var e = 0; e < eggPacks.length; e++) {
      var ep = eggPacks[e];
      var buyN = Math.min(ep.remain, ep.cash >= 648 ? batch648 : 99);
      addLog(reason + "：钻石不足，花代金购买【" + ep.name + "】(payId=" + ep.payId + ") ×" + buyN + " 补钻+拿魔兽蛋", "success");
      var eRes = await voucherPayOnce(ep.payId, buyN, ep.name);
      if (eRes.ok) { await sleep(450); return true; }
      addLog(reason + "：购买【" + ep.name + "】失败：" + eRes.reason, "warn");
    }

    // 2. 检查已触发且未过期的魔兽限时礼包（优先 1~6 链式礼包，非648 每次买 99 个，648 每次买 10 个）
    var livePetEggPack = findLimitPackPayIdForItem(g, 301000003, [608061, 608062, 608063, 608064, 608065, 608066]);
    if (livePetEggPack) {
      var lpCash = Number((payTbl[livePetEggPack] && payTbl[livePetEggPack].cash) || 648);
      var buyLp = lpCash >= 128 ? batch648 : 99;
      addLog(reason + "：钻石不足，花代金购买已触发魔兽限时礼包(payId=" + livePetEggPack + ") ×" + buyLp + " 补钻+拿魔兽蛋", "success");
      var lpRes = await voucherPayOnce(livePetEggPack, buyLp, "魔兽限时礼包补钻");
      if (lpRes.ok) { await sleep(450); return true; }
    }

    // 3. 飞刀夺宝（Type 54）648 礼包（每次买 10 个）
    try {
      var act54 = actModel && actModel.GetActivityDataByType(54);
      var pack54 = act54 ? getActivity648Pack(g, act54) : null;
      if (act54 && pack54) {
        var rem54 = getActivityPackRemain(act54, pack54);
        if (rem54 > 0) {
          var buy54 = Math.min(rem54, batch648);
          addLog(reason + "：钻石不足，花代金购买飞刀夺宝 648 礼包(payId=" + pack54.payId + ") ×" + buy54 + " 补钻", "success");
          var res54 = await voucherPayOnce(pack54.payId, buy54, "飞刀夺宝648补钻");
          if (res54.ok) { await sleep(450); return true; }
          addLog(reason + "：购买飞刀夺宝648礼包失败：" + res54.reason, "warn");
        }
      }
    } catch (e) {}

    // 4. 兜底：商城 Shop 46 极品魔能矿 648（400044），严禁买保级花与回溯石
    var sg44 = sgTbl[400044];
    var lim44 = Number(sg44 && sg44.limit) || 30;
    var bought44 = 0;
    try { bought44 = Number(ob.getBuyItemCount(400044)) || 0; } catch (e) {}
    var rem44 = lim44 > 0 ? Math.max(0, lim44 - bought44) : 99;
    if (rem44 > 0) {
      var buy44 = Math.min(rem44, batch648);
      addLog(reason + "：钻石不足，花代金购买【高级强化礼包2(极品魔能矿)】(payId=400044) ×" + buy44 + " 补钻", "success");
      var r44 = await voucherPayOnce(400044, buy44, "高级强化礼包2");
      if (r44.ok) { await sleep(450); return true; }
      addLog(reason + "：购买高级强化礼包2失败：" + r44.reason, "warn");
    }
    return false;
  }

  var PET_ENHANCE_ORE_PACK_DEFS = [
    { id: 400043, name: "高级强化礼包1(极品矿1)", cash: 328, desc: "1极品矿+20魔能矿+3280钻(限30)", defBatch: 1, defTimes: 30, defEn: true, isLimit: false, hasSuper: true },
    { id: 400044, name: "高级强化礼包2(极品矿2)", cash: 648, desc: "2极品矿+40魔能矿+6480钻(限30)", defBatch: 1, defTimes: 30, defEn: true, isLimit: false, hasSuper: true },
    { id: 643005, name: "魔兽强化礼包5(魔能矿)",  cash: 328, desc: "350魔能矿+3280钻(限触发)",      defBatch: 1, defTimes: 20, defEn: true, isLimit: true,  hasSuper: false },
    { id: 643006, name: "魔兽强化礼包6(魔能矿)",  cash: 648, desc: "700魔能矿+6480钻(限触发)",      defBatch: 1, defTimes: 20, defEn: true, isLimit: true,  hasSuper: false }
  ];

  var PET_LIMIT_PACK_DEFS = [
    { id: 608061, name: "魔兽限时礼包1", cash: 30,  desc: "4蓝蛋+300钻+20宝箱", defBatch: 99, defTimes: 1, defEn: true },
    { id: 608062, name: "魔兽限时礼包2", cash: 68,  desc: "9蓝蛋+680钻+40宝箱", defBatch: 99, defTimes: 1, defEn: true },
    { id: 608063, name: "魔兽限时礼包3", cash: 128, desc: "2橙+2蓝+1280钻",     defBatch: 10, defTimes: 1, defEn: true },
    { id: 608064, name: "魔兽限时礼包4", cash: 198, desc: "3橙+4蓝+1980钻",     defBatch: 10, defTimes: 1, defEn: true },
    { id: 608065, name: "魔兽限时礼包5", cash: 328, desc: "5橙+6蓝+3280钻",     defBatch: 10, defTimes: 1, defEn: true },
    { id: 608066, name: "魔兽限时礼包6", cash: 648, desc: "10橙+10蓝+6480钻",   defBatch: 10, defTimes: 5, defEn: true }
  ];

  function getPetPackPlans(cfg) {
    var saved = (cfg && cfg.packPlans && typeof cfg.packPlans === "object") ? cfg.packPlans : null;
    var plans = {};
    PET_LIMIT_PACK_DEFS.forEach(function (d) {
      var s = saved && (saved[d.id] || saved[String(d.id)]);
      if (s && typeof s === "object") {
        plans[d.id] = {
          enabled: !!s.enabled,
          batch: Math.max(1, Math.min(99, Number(s.batch) || d.defBatch)),
          maxTimes: Math.max(0, Number(s.maxTimes) || 0)
        };
      } else if (d.id === 608066 && cfg && (cfg.packEggBatch != null || cfg.maxPackEggBatches != null)) {
        plans[d.id] = {
          enabled: true,
          batch: Math.max(1, Math.min(99, Number(cfg.packEggBatch) || d.defBatch)),
          maxTimes: Math.max(0, Number(cfg.maxPackEggBatches != null ? cfg.maxPackEggBatches : d.defTimes))
        };
      } else {
        plans[d.id] = { enabled: d.defEn, batch: d.defBatch, maxTimes: d.defTimes };
      }
    });
    return plans;
  }

  var WARLORD_PACK_DEFS = [
    { id: 611061, name: "群雄限时礼包1", cash: 30,  desc: "4高级令+300钻",       defBatch: 99, defTimes: 1, defEn: true,  isLimit: true },
    { id: 611062, name: "群雄限时礼包2", cash: 68,  desc: "9高级令+680钻",       defBatch: 99, defTimes: 1, defEn: true,  isLimit: true },
    { id: 611063, name: "群雄限时礼包3", cash: 128, desc: "16高级令+1280钻",     defBatch: 10, defTimes: 1, defEn: true,  isLimit: true },
    { id: 611064, name: "群雄限时礼包4", cash: 198, desc: "25高级令+1980钻",     defBatch: 10, defTimes: 1, defEn: true,  isLimit: true },
    { id: 611065, name: "群雄限时礼包5", cash: 328, desc: "40高级令+3280钻",     defBatch: 10, defTimes: 1, defEn: true,  isLimit: true },
    { id: 611066, name: "群雄限时礼包6", cash: 648, desc: "80高级令+6480钻",     defBatch: 10, defTimes: 10, defEn: true, isLimit: true },
    { id: 400034, name: "群雄升星礼包1", cash: 68,  desc: "2高级令+6材料+680钻", defBatch: 5,  defTimes: 1, defEn: true,  isLimit: false },
    { id: 400035, name: "群雄升星礼包2", cash: 198, desc: "5高级令+18材料+1980钻", defBatch: 5, defTimes: 1, defEn: true, isLimit: false },
    { id: 400036, name: "群雄升星礼包3", cash: 648, desc: "12高级令+60材料+6480钻", defBatch: 5, defTimes: 1, defEn: true, isLimit: false }
  ];

  var RARITY_PACK_DEFS = [
    { id: 546021, name: "秘宝培养礼包1", cash: 68,  desc: "4高级寻宝令+10石+680钻",  defBatch: 5, defTimes: 1, defEn: true, isLimit: false },
    { id: 546022, name: "秘宝培养礼包2", cash: 198, desc: "12高级寻宝令+25石+1980钻", defBatch: 5, defTimes: 1, defEn: true, isLimit: false },
    { id: 546023, name: "秘宝培养礼包3", cash: 648, desc: "40高级寻宝令+80石+6480钻", defBatch: 5, defTimes: 1, defEn: true, isLimit: false }
  ];

  var PARTNER_FRUIT_PACK_DEFS = [
    { id: 610061, name: "战宠限时礼包1", cash: 30,  desc: "3绿果+3蓝果+300钻",       defBatch: 99, defTimes: 1,  defEn: true, isLimit: true },
    { id: 610062, name: "战宠限时礼包2", cash: 68,  desc: "3金果(+100)+680钻",       defBatch: 99, defTimes: 1,  defEn: true, isLimit: true },
    { id: 610063, name: "战宠限时礼包3", cash: 128, desc: "5金果+1280钻",            defBatch: 10, defTimes: 1,  defEn: true, isLimit: true },
    { id: 610064, name: "战宠限时礼包4", cash: 198, desc: "8金果+1980钻",            defBatch: 10, defTimes: 1,  defEn: true, isLimit: true },
    { id: 610065, name: "战宠限时礼包5", cash: 328, desc: "12金果+3280钻",           defBatch: 10, defTimes: 1,  defEn: true, isLimit: true },
    { id: 610066, name: "战宠限时礼包6", cash: 648, desc: "24金果+6480钻",           defBatch: 10, defTimes: 15, defEn: true, isLimit: true },
    { id: 400038, name: "战宠晋升礼包1", cash: 128, desc: "2金果+1晋升石+1280钻(限10)", defBatch: 10, defTimes: 1, defEn: true, isLimit: false },
    { id: 400039, name: "战宠晋升礼包2", cash: 648, desc: "10金果+5晋升石+6480钻(限10)", defBatch: 10, defTimes: 1, defEn: true, isLimit: false },
    { id: 400040, name: "元素亲和礼包",  cash: 328, desc: "5金果+1元素亲和+3280钻(限10)", defBatch: 10, defTimes: 1, defEn: true, isLimit: false },
    { id: 400026, name: "战宠每日礼包1", cash: 198, desc: "3金果+战宠蛋+1980钻(限4)",  defBatch: 4,  defTimes: 1, defEn: true, isLimit: false },
    { id: 400027, name: "战宠每日礼包2", cash: 648, desc: "8金果+战宠蛋+6480钻(限4)",  defBatch: 4,  defTimes: 1, defEn: true, isLimit: false }
  ];

  var PAGODA48_PACK_DEFS = [
    { id: 450001, name: "珍宝礼包1", cash: 6,   desc: "2珍宝令+60钻(限5)",     defBatch: 5,  defTimes: 1, defEn: true, isLimit: false },
    { id: 450002, name: "珍宝礼包2", cash: 30,  desc: "8珍宝令+300钻(限5)",    defBatch: 5,  defTimes: 1, defEn: true, isLimit: false },
    { id: 450003, name: "珍宝礼包3", cash: 98,  desc: "20珍宝令+980钻(限5)",   defBatch: 5,  defTimes: 1, defEn: true, isLimit: false },
    { id: 450004, name: "珍宝礼包4", cash: 198, desc: "40珍宝令+1980钻(限10)", defBatch: 10, defTimes: 1, defEn: true, isLimit: false },
    { id: 450005, name: "珍宝礼包5", cash: 328, desc: "60珍宝令+3280钻",       defBatch: 10, defTimes: 1, defEn: true, isLimit: false },
    { id: 450006, name: "珍宝礼包6", cash: 648, desc: "120珍宝令+6480钻",      defBatch: 10, defTimes: 5, defEn: true, isLimit: false }
  ];

  function getActiveLimitPackMap(g) {
    var ob = g && g.OpenBoxModel;
    var actInfo = ob && typeof ob.getActivityInfo === "function" ? ob.getActivityInfo() : null;
    var actList = (actInfo && Array.isArray(actInfo.activity_limitpackage)) ? actInfo.activity_limitpackage : [];
    var nowSec = (window.GameServer && Number(window.GameServer.serverTime)) || Math.floor(Date.now() / 1000);
    var map = {};
    actList.forEach(function (pkg) {
      if (pkg && Number(pkg.id) > 0 && Number(pkg.expiretime || 0) > nowSec) map[Number(pkg.id)] = true;
    });
    return map;
  }

  function getDynamicPackDefsForItem(g, targetItemId, fallbackDefs, disableBelowCash) {
    var pkgCfg = (g && g.Config && g.Config.KnightsPackageConfig) || {};
    var payTbl = (g && g.Config && g.Config.PayItemsConfig) || {};
    var sgTbl = (g && g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var itemTbl = (g && g.Config && g.Config.KnightsItemConfig) || {};
    var activeMap = getActiveLimitPackMap(g);
    var seen = {};
    var out = [];

    function fmtRewards(items, counts) {
      var parts = [];
      for (var i = 0; i < items.length; i++) {
        var iid = Number(items[i]) || 0;
        var cnt = Number(counts[i]) || 0;
        if (!iid || cnt <= 0) continue;
        var nm = iid === 10300000 ? "钻"
          : (iid === 15500001 ? "高级招募令"
          : (iid === 15500000 ? "普通招募令"
          : (iid === 16100004 ? "高级寻宝令"
          : (iid === 16100003 ? "普通寻宝令"
          : (iid === 16100001 ? "秘宝石"
          : translatedText((itemTbl[iid] && itemTbl[iid].name) || "", String(iid)))))));
        parts.push(cnt + nm);
      }
      return parts.join("+");
    }

    Object.keys(pkgCfg).forEach(function (k) {
      var pid = Number(k);
      var pk = pkgCfg[k];
      if (!pk || !Array.isArray(pk.item) || pk.item.indexOf(Number(targetItemId)) < 0) return;
      var pay = payTbl[pid];
      var cash = Number(pay && pay.cash || 0);
      if (!(cash > 0)) return;
      seen[pid] = true;
      var sg = sgTbl[pid] || {};
      var lim = Number(sg.limit || 0);
      var isLimit = Number(pk.type) === 2 || lim <= 0;
      var tag = isLimit ? (activeMap[pid] ? " [已触发]" : " [未触发]") : (lim > 0 ? (" [限" + lim + "]") : "");
      var rawName = (pay && pay.nameCN) ? String(pay.nameCN) : ("礼包" + pid);
      var defBatch = !isLimit && lim > 0 ? Math.min(lim, 10) : (cash >= 128 ? 10 : 99);
      var defTimes = isLimit ? (cash >= 648 ? 10 : 1) : 1;
      var defEn = isLimit && disableBelowCash > 0 ? (cash >= disableBelowCash) : true;
      out.push({
        id: pid,
        name: rawName + tag,
        cash: cash,
        desc: fmtRewards(pk.item, pk.count || []),
        defBatch: defBatch,
        defTimes: defTimes,
        defEn: defEn,
        isLimit: isLimit
      });
    });

    if (!out.length && Array.isArray(fallbackDefs)) return fallbackDefs;
    out.sort(function (a, b) {
      if (a.isLimit !== b.isLimit) return a.isLimit ? -1 : 1;
      return (a.cash - b.cash) || (a.id - b.id);
    });
    return out;
  }

  function getWarlordPackDefs(g) {
    // 群雄限时礼包 1~3 默认不勾（用户反馈仅 4/5/6 可买，面板仍列出并实时标出[已触发]/[未触发]）
    return getDynamicPackDefsForItem(g, 15500001, WARLORD_PACK_DEFS, 198);
  }

  function getRarityPackDefs(g) {
    // 实时读取游戏服务端全部秘宝限时礼包（含 ¥648=6480钻+120高级寻宝令+200培养石）+ 秘宝培养礼包
    return getDynamicPackDefsForItem(g, 16100004, RARITY_PACK_DEFS, 0);
  }

  function buildPackPlans(defs, savedMap) {
    var saved = (savedMap && typeof savedMap === "object") ? savedMap : null;
    var plans = {};
    defs.forEach(function (d) {
      var s = saved && (saved[d.id] || saved[String(d.id)]);
      if (s && typeof s === "object") {
        plans[d.id] = {
          enabled: !!s.enabled,
          batch: Math.max(1, Math.min(99, Number(s.batch) || d.defBatch)),
          maxTimes: Math.max(0, Number(s.maxTimes) || 0)
        };
      } else {
        plans[d.id] = { enabled: d.defEn !== false, batch: d.defBatch, maxTimes: d.defTimes };
      }
    });
    return plans;
  }

  function getPackPurchasedStatusHtml(d) {
    var g = window.GameGlobalYDXZ;
    var ob = g && g.OpenBoxModel;
    var sgTbl = (g && g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var actMap = getActiveLimitPackMap(g);
    var hist = (dailyBatchState.packPurchaseHistory && dailyBatchState.packPurchaseHistory[d.id]) || null;
    var sessionTxt = (hist && hist.count > 0) ? ("(本轮+" + hist.count + ")") : "";
    var sg = sgTbl[d.id] || {};
    var lim = Number(sg.limit || 0);
    // Type 48 珍宝塔活动内限购优先读 act.buyRecords
    var bought = 0;
    try {
      if (d.id >= 450000 && d.id <= 450010 && g && g.OpenBoxActivityModel) {
        var act48 = g.OpenBoxActivityModel.GetActivityDataByType(48);
        var shop48 = act48 && g.Config && g.Config.KnightsActivityType48ShopConfig && g.Config.KnightsActivityType48ShopConfig[act48.id];
        if (shop48 && shop48[d.id]) lim = Number(shop48[d.id].limit || lim);
        bought = Number(act48 && act48.buyRecords && act48.buyRecords[d.id]) || 0;
      } else if (ob && typeof ob.getBuyItemCount === "function") {
        bought = Number(ob.getBuyItemCount(d.id)) || 0;
      }
    } catch (e) {}
    if (!d.isLimit && lim > 0 && lim < 9000) {
      if (bought >= lim) return "<span style='color:#8ef2a8;white-space:nowrap'>已买满 " + bought + "/" + lim + sessionTxt + "</span>";
      if (bought > 0) return "<span style='color:#ffd27a;white-space:nowrap'>已购 " + bought + "/" + lim + sessionTxt + "</span>";
      return "<span style='color:#93a89b;white-space:nowrap'>未购 0/" + lim + sessionTxt + "</span>";
    }
    if (d.isLimit) {
      if (hist && hist.count > 0) {
        return "<span style='color:#8ef2a8;white-space:nowrap'>已购 ×" + hist.count + (actMap[d.id] ? "·可续" : "") + "</span>";
      }
      if (actMap[d.id]) return "<span style='color:#7ce6ff;white-space:nowrap'>已触发(未购)</span>";
      return "<span style='color:#7d8f84;white-space:nowrap'>未触发</span>";
    }
    if (bought > 0 || (hist && hist.count > 0)) {
      return "<span style='color:#8ef2a8;white-space:nowrap'>已购 ×" + Math.max(bought, (hist && hist.count) || 0) + "</span>";
    }
    return "<span style='color:#93a89b;white-space:nowrap'>未购</span>";
  }

  function renderPackPlanTable(defs, plans, clsPrefix, colTitle) {
    var rows = defs.map(function (d) {
      var p = plans[d.id];
      return "<tr>" +
        "<td style='padding:3px 4px;white-space:nowrap'><label><input class='" + clsPrefix + "_en' data-id='" + d.id + "' type='checkbox' " + (p.enabled ? "checked" : "") + "> " + escapeHtml(d.name) + "</label></td>" +
        "<td style='padding:3px 4px;color:#ffd27a;white-space:nowrap'>¥" + d.cash + "</td>" +
        "<td style='padding:3px 4px;color:#b8d4c2;font-size:11px'>" + escapeHtml(d.desc) + "</td>" +
        "<td style='padding:3px 4px;font-size:11px'>" + getPackPurchasedStatusHtml(d) + "</td>" +
        "<td style='padding:3px 4px'><input class='" + clsPrefix + "_batch' data-id='" + d.id + "' type='number' min='1' max='99' value='" + p.batch + "' style='width:44px;padding:2px;background:#16241b;color:#fff;border:1px solid #587064'></td>" +
        "<td style='padding:3px 4px'><input class='" + clsPrefix + "_times' data-id='" + d.id + "' type='number' min='0' max='100' value='" + p.maxTimes + "' style='width:44px;padding:2px;background:#16241b;color:#fff;border:1px solid #587064'></td>" +
      "</tr>";
    }).join("");
    return "<table style='width:100%;border-collapse:collapse;font-size:12px;background:#111d16;border:1px solid #354c3e;border-radius:4px'>" +
      "<thead><tr style='color:#9ed0ab;border-bottom:1px solid #354c3e'>" +
        "<th style='text-align:left;padding:3px 4px'>" + escapeHtml(colTitle || "礼包名称") + "</th>" +
        "<th style='text-align:left;padding:3px 4px'>单价</th>" +
        "<th style='text-align:left;padding:3px 4px'>每份内容</th>" +
        "<th style='text-align:left;padding:3px 4px'>已购状态</th>" +
        "<th style='text-align:left;padding:3px 4px'>单次份数</th>" +
        "<th style='text-align:left;padding:3px 4px'>购买次数</th>" +
      "</tr></thead><tbody>" + rows + "</tbody></table>";
  }

  function readPackPlanTable(modal, defs, clsPrefix) {
    var next = {};
    defs.forEach(function (d) {
      var enEl = modal.querySelector("." + clsPrefix + "_en[data-id='" + d.id + "']");
      var bEl = modal.querySelector("." + clsPrefix + "_batch[data-id='" + d.id + "']");
      var tEl = modal.querySelector("." + clsPrefix + "_times[data-id='" + d.id + "']");
      next[d.id] = {
        enabled: !!(enEl && enEl.checked),
        batch: Math.max(1, Math.min(99, Number(bEl && bEl.value) || d.defBatch)),
        maxTimes: Math.max(0, Number(tEl && tEl.value) || 0)
      };
    });
    return next;
  }

  async function buyNextConfiguredPack(g, defs, plans, usedMap, failedMap, logPrefix, reason) {
    var ob = g && g.OpenBoxModel;
    var sgTbl = (g && g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var actInfo = ob && typeof ob.getActivityInfo === "function" ? ob.getActivityInfo() : null;
    var actList = (actInfo && Array.isArray(actInfo.activity_limitpackage)) ? actInfo.activity_limitpackage : [];
    var nowSec = (window.GameServer && Number(window.GameServer.serverTime)) || Math.floor(Date.now() / 1000);
    var activeIds = {};
    actList.forEach(function (pkg) {
      if (pkg && Number(pkg.id) > 0 && Number(pkg.expiretime || 0) > nowSec) activeIds[Number(pkg.id)] = true;
    });
    for (var i = 0; i < defs.length; i++) {
      var d = defs[i];
      var p = plans[d.id];
      if (!p || !p.enabled || p.maxTimes <= 0) continue;
      if (failedMap[d.id]) continue;
      var used = usedMap[d.id] || 0;
      if (used >= p.maxTimes) continue;
      if (d.isLimit && !activeIds[d.id]) continue;
      var buyQty = p.batch;
      if (!d.isLimit) {
        var sg = sgTbl[d.id];
        var lim = Number(sg && sg.limit);
        if (lim > 0) {
          var bought = 0;
          try { bought = Number(ob.getBuyItemCount(d.id)) || 0; } catch (e) {}
          var rem = Math.max(0, lim - bought);
          if (rem <= 0) { failedMap[d.id] = true; continue; }
          buyQty = Math.min(buyQty, rem);
        }
      }
      addLog(logPrefix + "：" + reason + "，购买【" + d.name + "】(" + d.id + ") ×" + buyQty +
        "（¥" + (d.cash * buyQty) + "，第 " + (used + 1) + "/" + p.maxTimes + " 次）", "success");
      var res = await voucherPayOnce(d.id, buyQty, d.name);
      if (res.ok) {
        usedMap[d.id] = used + 1;
        await sleep(450);
        return { ok: true, def: d, qty: buyQty };
      } else {
        failedMap[d.id] = true;
        addLog(logPrefix + "：购买【" + d.name + "】(" + d.id + ")失败（跳过该档）：" + res.reason, "error");
      }
    }
    return { ok: false };
  }

  // E13: 宝箱自动开启（参考助手配置：倍速 / 最低品质 / 双属性筛选 / 穿戴或停止 / 回收方式 / 数量与等级上限）
  var CHEST_ASSIST_ATTR_DEFS = [
    { id: 7, name: "连击" }, { id: 10, name: "击晕" }, { id: 9, name: "暴击" },
    { id: 6, name: "反击" }, { id: 8, name: "闪避" }, { id: 5, name: "吸血" },
    { id: 311, name: "抗连击" }, { id: 303, name: "抗击晕" }, { id: 302, name: "抗暴击" },
    { id: 304, name: "抗反击" }, { id: 301, name: "抗闪避" }, { id: 312, name: "抗吸血" }
  ];

  async function runDailyChestAutoOpen(g, token) {
    if(dailyConversion)await dailyConversion;
    if(window.__ydChestExchange)return;
    var ob = g && g.OpenBoxModel;
    var ic = (g && g.Config && g.Config.KnightsItemConfig) || {};
    if (!ob) {
      setDailyStopReason("chest_auto_open", "停：OpenBoxModel未就绪", "#ffd27a");
      return;
    }
    var cfg = Object.assign({
      speed: 15, minQuality: 8, requireHigherPower: true,
      attrFilterEnabled: false, attrIds: [], attrMatchMode: "any",
      matchAction: "wear", recycleMode: 0, maxOpenCount: 0, stopPlayerLv: 0
    }, loadDailyAdvCfg().e13 || {});
    var speedDelayMap = { 1: 280, 2: 180, 3: 120, 5: 70, 8: 40, 10: 26, 15: 16 };
    const chestDelay=()=>fastOpenEnabled()?(speedDelayMap[Number(cfg.speed)] || 40):2000;
    var wantAttrs = Array.isArray(cfg.attrIds) ? cfg.attrIds.map(Number).filter(Boolean) : [];
    var opened = 0, worn = 0, sold = 0, rlHits = 0;
    var stopMsg = "";

    function extractEquipAttrTypes(eq) {
      var set = {};
      var arr = (eq && (eq.attr || eq.attrs || eq.attrList || eq.extraAttr)) || [];
      if (Array.isArray(arr)) {
        arr.forEach(function (a) {
          var t = Number(a && (a.type || a.id || a.attrType));
          if (t > 0) set[t] = true;
        });
      }
      return set;
    }

    function matchesTarget(eq) {
      if (!eq || Number(eq.uid) <= 0) return false;
      if (cfg.matchAction === "sell") return false;
      var meta = ic[eq.id] || {};
      var q = Number(meta.quality || eq.quality || 0);
      if (Number(cfg.minQuality || 0) > 0 && q < Number(cfg.minQuality)) return false;
      if (cfg.requireHigherPower && !(Number(eq.comparePower || 0) > 0)) return false;
      if (cfg.attrFilterEnabled && wantAttrs.length) {
        var haveMap = extractEquipAttrTypes(eq);
        if (cfg.attrMatchMode === "all") {
          if (!wantAttrs.every(function (id) { return !!haveMap[id]; })) return false;
        } else {
          if (!wantAttrs.some(function (id) { return !!haveMap[id]; })) return false;
        }
      }
      return true;
    }

    addLog("宝箱自动开启（E13）开始：倍速 " + cfg.speed + "x，最低品质 Q" + cfg.minQuality +
      "，策略=" + cfg.matchAction + (cfg.maxOpenCount > 0 ? ("，上限=" + cfg.maxOpenCount) : ""), "info");

    for (var round = 0; round < 20000 && dailyTaskStillAlive(token); round++) {
      if(parallelChestEnabled()&&(parallelChest.independent||running&&parallelChest.runToken===runToken)){
        setDailyStopReason("chest_auto_open","并行开箱已接管","#a8df9b");return;
      }
      var curLv = typeof ob.getPlayerLv === "function" ? Number(ob.getPlayerLv() || 0) : 0;
      if (Number(cfg.stopPlayerLv || 0) > 0 && curLv >= Number(cfg.stopPlayerLv)) {
        stopMsg = "已达目标等级Lv." + curLv;
        break;
      }
      if (Number(cfg.maxOpenCount || 0) > 0 && opened >= Number(cfg.maxOpenCount)) {
        stopMsg = "已达开启上限×" + opened;
        break;
      }

      // 1. 先处理待处理列表里的装备
      var list = typeof ob.getOpenList === "function" ? (ob.getOpenList() || []) : [];
      if (list.length) {
        try { refreshComparePower(ob); } catch (e) {}
        list = typeof ob.getOpenList === "function" ? (ob.getOpenList() || []) : [];
        var hitEquip = null;
        var toWearByPart = {};
        var toSell = [];
        for (var i = 0; i < list.length; i++) {
          var eq = list[i];
          if (!eq || Number(eq.uid) <= 0) continue;
          if (matchesTarget(eq)) {
            if (cfg.matchAction === "stop") {
              hitEquip = eq;
              break;
            }
            if (cfg.matchAction === "wear") {
              var part = Number((ic[eq.id] && ic[eq.id].subtype) || 0);
              var sc = Number(eq.comparePower || 0);
              if (!toWearByPart[part] || sc > toWearByPart[part].score) {
                if (toWearByPart[part]) toSell.push(toWearByPart[part].eq);
                toWearByPart[part] = { eq: eq, score: sc };
              } else {
                toSell.push(eq);
              }
              continue;
            }
          }
          toSell.push(eq);
        }
        if (hitEquip) {
          var hName = translatedText((ic[hitEquip.id] && ic[hitEquip.id].name) || "", String(hitEquip.id));
          stopMsg = "开出目标装备【" + hName + "】已停止";
          addLog("宝箱自动开启（E13）：" + stopMsg, "success");
          break;
        }
        var wearKeys = Object.keys(toWearByPart);
        for (var wi = 0; wi < wearKeys.length && dailyTaskStillAlive(token); wi++) {
          var weq = toWearByPart[wearKeys[wi]].eq;
          try {
            var wearPart=Number(wearKeys[wi]);
            if(await equipKeptItem(ob,weq,wearPart,ob.getEquipByPart(wearPart)))worn++;
            await sleep(80);
          } catch (e) {}
        }
        if (toSell.length && typeof ob.sendSellEquip === "function") {
          var chunk = toSell.slice(0, 80);
          try {
            sold += await recycleOpenEquipmentConfirmed(ob,chunk,Number(cfg.recycleMode) === 1 ? 1 : 0,token);
            await sleep(chestDelay() + 40);
          } catch (e) {}
          continue;
        }
      }

      // 2. 开启下一批宝箱
      var stock = Number(ob.getItemCountById(OPEN_BOX_ITEM_ID)) || 0;
      if (stock <= 0) {
        stopMsg = "宝箱已开光";
        break;
      }
      var cap = 1;
      try {
        var tier = Number(ob.getBoxTier()) || 1;
        cap = Math.max(1, Number(ob.getChestCount(tier)) || 1);
      } catch (e) {}
      var batch = Math.min(stock, fastOpenEnabled()?Math.max(cap,50):cap);
      if (Number(cfg.maxOpenCount || 0) > 0) batch = Math.min(batch, Number(cfg.maxOpenCount) - opened);
      if (batch <= 0) { stopMsg = "已达开启上限"; break; }
      try {
        await gameRpc(ob, 10000, { count: batch }, 12000);
        opened += batch;
        rlHits = 0;
        if (opened === batch || opened % 200 === 0) {
          updateDailyRowBadge("chest_auto_open", "已开×" + opened + " 穿×" + worn + " 剩" + Math.max(0, stock - batch), "#ffd27a");
        }
        await sleep(chestDelay());
      } catch (e) {
        var emsg = errorText(e);
        if (/action_rate_limited/i.test(emsg) && rlHits < 6) {
          rlHits++;
          await sleep(Math.min(5000, rlHits * 1000));
          continue;
        }
        stopMsg = emsg.slice(0, 20);
        break;
      }
    }
    var remBox = Number(ob.getItemCountById(OPEN_BOX_ITEM_ID)) || 0;
    addLog("宝箱自动开启（E13）完成：共开 ×" + opened + "，穿戴 ×" + worn + "，出售/分解 ×" + sold + "，剩余宝箱 " + remBox + "；" + (stopMsg || "结束"), "success");
    setDailyStopReason("chest_auto_open", "停：" + (stopMsg || "完成") + "(开×" + opened + " 穿×" + worn + ")", "#a8df9b");
  }

  // ===== 通用：仅从当前已触发且未过期的 activity_limitpackage 中查找含目标道具的限时礼包 =====
  function findLimitPackPayIdForItem(g, targetItemId, preferPayIds) {
    var ob = g && g.OpenBoxModel;
    var actInfo = ob && typeof ob.getActivityInfo === "function" ? ob.getActivityInfo() : null;
    var activeList = (actInfo && Array.isArray(actInfo.activity_limitpackage)) ? actInfo.activity_limitpackage : [];
    var nowSec = (window.GameServer && Number(window.GameServer.serverTime)) || Math.floor(Date.now() / 1000);
    var pkgCfg = (g && g.Config && g.Config.KnightsPackageConfig) || {};
    var payTbl = (g && g.Config && g.Config.PayItemsConfig) || {};
    var activeIds = {};
    activeList.forEach(function (pkg) {
      if (pkg && Number(pkg.id) > 0 && Number(pkg.expiretime || 0) > nowSec) {
        activeIds[Number(pkg.id)] = true;
      }
    });
    if (Array.isArray(preferPayIds)) {
      for (var i = 0; i < preferPayIds.length; i++) {
        var pid = Number(preferPayIds[i]);
        if (activeIds[pid] && (pkgCfg[pid] || payTbl[pid])) return pid;
      }
    }
    var bestId = 0;
    var bestCnt = -1;
    var bestCash = -1;
    Object.keys(activeIds).forEach(function (k) {
      var pid = Number(k);
      var row = pkgCfg[pid];
      if (!row || !Array.isArray(row.item)) return;
      var idx = row.item.indexOf(Number(targetItemId));
      if (idx < 0) return;
      var pay = payTbl[pid];
      if (!pay || Number(pay.cash || 0) <= 0) return;
      var cnt = Array.isArray(row.count) ? Number(row.count[idx] || 0) : 0;
      var cash = Number(pay.cash || 0);
      if (cnt > bestCnt || (cnt === bestCnt && cash > bestCash)) {
        bestCnt = cnt;
        bestCash = cash;
        bestId = pid;
      }
    });
    return bestId;
  }

  // 辅助：判断魔兽是否已开启强化（超凡1星及以上，或璀璨）
  function isPetEnhanceUnlocked(g, pet) {
    if (!pet) return false;
    var wcMap = (g && g.Config && g.Config.KnightsWarcraftConfig) || {};
    var wc = wcMap[pet.id];
    if (!wc || Number(wc.type) === 2) return false;
    return Number(wc.quality) >= 9 || (Number(wc.quality) === 8 && Number(wc.star) >= 1);
  }

  function getPetLevelLimit(g, pet) {
    var wc = pet && g.Config.KnightsWarcraftConfig[pet.id];
    var quality = wc && g.Config.KnightsWarcraftQualityConfig[wc.quality];
    return Number(quality && quality.gradeLimit) || (wc && Number(wc.quality) >= 9 ? 500 : 300);
  }

  function getPetDisplayName(g, pet) {
    if (!pet) return "";
    var wcMap = (g && g.Config && g.Config.KnightsWarcraftConfig) || {};
    var itemsCfg = (g && g.Config && g.Config.KnightsItemConfig) || {};
    var wc = wcMap[pet.id] || {};
    var nm = translatedText(wc.name || (itemsCfg[pet.id] && itemsCfg[pet.id].name) || "", "魔兽#" + pet.id);
    if (Number(wc.quality) >= 9) return nm + "(璀璨)";
    if (Number(wc.quality) === 8) return nm + "(超凡" + Number(wc.star || 0) + "星)";
    return nm;
  }

  // E2: 魔兽全自动（经验精灵合并 + 5碎片/合成超凡 + 保留4底子觉醒 + 超凡1星起极品魔能矿强化）
  var GROWTH_PET_REFINE_TARGETS = {30103:"高级攻击百分比",20103:"中级攻击百分比",30102:"高级血量百分比",20102:"中级血量百分比"};
  function growthPetRefineHits(skills) {
    return new Set((skills || []).filter(function(s) { return !!GROWTH_PET_REFINE_TARGETS[Number(s.id)]; }).map(function(s) { return Number(s.id); })).size;
  }
  async function runGrowthPetSkillRefine(g, alive, log) {
    var pm = g.PetModel, uid = Number(pm && pm.petSlot && pm.petSlot.uid);
    if (!uid) throw new Error("没有出战魔兽");
    var pet = pm.getPetByUid(uid);
    if (!pet || !Array.isArray(pet.passiveSkillList)) throw new Error("出战魔兽技能数据未就绪");
    var page = Number(pet.passiveIndex || 0), attempts = 0;
    var signature = function(list) { return JSON.stringify(list || []); };
    var current = signature(pet.passiveSkillList);
    function checkedPet() {
      var p = pm.getPetByUid(uid);
      if (Number(pm.petSlot && pm.petSlot.uid) !== uid || !p || Number(p.passiveIndex || 0) !== page || signature(p.passiveSkillList) !== current) throw new Error("出战魔兽或技能方案已变化，已停止");
      return p;
    }
    async function rpc(tag, payload) {
      return new Promise(function(resolve, reject) {
        var done = false;
        var timer = setTimeout(function() { finish(new Error("魔兽洗练请求超时，不自动重发")); },15000);
        function finish(err,r) { if(done)return;done=true;clearTimeout(timer);if(err)reject(err);else resolve(r); }
        try { pm.Rpc(tag,payload,function(r) {
          if(!r || r.error || (r.result != null && Number(r.result)!==0)) { finish(new Error("魔兽洗练失败："+JSON.stringify(r)));return; }
          var w=r.warcraft;
          if(!w || Number(w.uid)!==uid || Number(w.passiveIndex||0)!==page || !Array.isArray(w.passiveSkillList)) { finish(new Error("魔兽洗练响应不完整，请刷新游戏核对"));return; }
          pm.replacePet(uid,w);
          try { g.MessageCenter.dispatch(tag===11409?237:238,false); if(tag===11410)g.OpenBoxModel.allAttrUpdate(); } catch(e) {}
          finish(null,w);
        },function(e){finish(e || new Error("魔兽洗练连接异常"));}); }catch(e){finish(e);}
      });
    }
    if(growthPetRefineHits(pet.passiveSkillList)===4) { log("当前技能已命中4/4，无需洗练");return; }
    log("开始洗练出战魔兽；金币模式，命中任意3种替换并继续，4种齐全即停");
    while(alive()) {
      pet=checkedPet();
      var preview=pet.refiningSkillList||[];
      if(growthPetRefineHits(preview)>=3) {
        var expected=preview.map(function(s){return Number(s.id);});
        var applied=await rpc(11410,{uid:uid,giveup:false});
        if(!Array.isArray(applied.passiveSkillList) || growthPetRefineHits(applied.passiveSkillList)<3 || expected.join(',')!==applied.passiveSkillList.map(function(s){return Number(s.id);}).join(',')) throw new Error("替换结果与预期不符，请核对");
        current=signature(applied.passiveSkillList);
        var hits=growthPetRefineHits(applied.passiveSkillList);
        log("已替换 "+hits+"/4 · "+(hits===4?"目标齐全，停止洗练":"继续洗练")+" · 本次 "+attempts+" 次");
        if(hits===4||!alive())return;
        pet=checkedPet();
      }
      var row=g.Config.KnightsWarcraftConfig[pet.id],quality=row&&g.Config.KnightsWarcraftQualityConfig[row.quality];
      if(row && Number(row.quality)<6 && pet.passiveSkillList.length<4){log("当前品质不足四个技能位，停止金币洗练");return;}
      var costs=quality&&quality.trainingCost;
      if(!Array.isArray(costs)||!costs.length)throw new Error("未找到魔兽金币洗练消耗配置");
      if(!costs.every(function(c){return Number(g.OpenBoxModel.getItemCountById(c.id))>=Number(c.count);})) { log("金币洗练材料不足，已停止；本次"+attempts+"次");return; }
      var before=Number(pet.refineCount)||0;
      var w=await rpc(11409,{uid:uid,useDiamond:false,refineCount:before});
      if(Number(w.refineCount)!==before+1 || !Array.isArray(w.refiningSkillList)||!w.refiningSkillList.length)throw new Error("洗练进度未确认，已停止");
      attempts++;
      log("洗练第"+attempts+"次 · 目标命中"+growthPetRefineHits(w.refiningSkillList)+"/4");
      await sleep(350);
    }
    log("已停止；未替换未达标的技能");
  }
  async function runPetAutoEnhance(g, token) {
    var pm = g && g.PetModel;
    var ob = g && g.OpenBoxModel;
    var wcMap = (g && g.Config && g.Config.KnightsWarcraftConfig) || {};
    var qMap = (g && g.Config && g.Config.KnightsWarcraftQualityConfig) || {};
    var compMap = (g && g.Config && g.Config.KnightsWarcraftComposeConfig) || {};
    var awakeMap = (g && g.Config && g.Config.KnightsWarcraftAwakeConfig) || {};
    var exchMap = (g && g.Config && g.Config.KnightsUseItemExchangeConfig) || {};
    var itemsCfg = (g && g.Config && g.Config.KnightsItemConfig) || {};
    if (!pm || !ob) {
      addLog("魔兽自动化：魔兽模块未就绪", "warn");
      return;
    }
    var cfg = Object.assign({
      targetUid: 0, feedUid: 0, useSuperOre: true, autoBacktrack: true, maxLv: 25,
      hatchRedEgg: true, hatchAllEggs: true,
      buyDiamondEgg: false, maxDiamondEgg: 300000,
      buyPackEgg: false, packEggBatch: 10, maxPackEggBatches: 10,
      mergeExpSpirits: true, autoComposeAndShard: true, autoAwake: true, autoSkillRefine: true, stopFourBrilliant25: true
    }, loadDailyAdvCfg().e2 || {});

    function fourBrilliantGoal() {
      var byType={};
      (pm.petList||[]).forEach(function(p){
        var wc=p&&wcMap[p.id];if(!wc||Number(wc.type)!==1||Number(wc.quality)<9||p.inBag)return;
        var key=getBaseTypeKey(p),old=byType[key];
        if(!old||Number(p.enhanceLv||0)>Number(old.enhanceLv||0))byType[key]=p;
      });
      var list=Object.keys(byType).map(function(k){return byType[k];});
      var has4=list.length>=4, enhanceDone=list.filter(function(p){return Number(p.enhanceLv||0)>=25;}).length>=4;
      var targetMainLv=Number(recruitPowerCaps.petMainLv)||500;
      var targetAssistLv=Number(recruitPowerCaps.petAssistLv)||300;
      var mainPet=pm.petSlot&&Number(pm.petSlot.uid)>0?pm.petSlot:null;
      var mainWc=mainPet&&wcMap[mainPet.id];
      var mainDone=!!(mainPet&&mainWc&&Number(mainWc.quality)>=9&&Number(mainPet.enhanceLv||0)>=25&&Number(mainPet.lv||0)>=targetMainLv);
      var assistsDone=monsterAssistsGoalReached(g,targetAssistLv);
      // ready：四种璀璨齐 + 主魔兽达目标级 + 3只助战均达目标级才停买蛋；done：且全部+25才彻底停止魔兽养成
      return {ready:has4&&mainDone&&assistsDone, has4:has4, enhanceDone:enhanceDone, mainDone:mainDone, assistsDone:assistsDone, done:enhanceDone&&mainDone&&assistsDone, count:list.length, targetMainLv:targetMainLv, targetAssistLv:targetAssistLv};
    }
    function stopForFourBrilliant() {
      var fg=fourBrilliantGoal();
      if(cfg.stopFourBrilliant25===false||!fg.done)return false;
      var text="四种璀璨已+25、主魔兽达"+fg.targetMainLv+"级且3只助战均达"+fg.targetAssistLv+"级，停止强化和购买；本轮开蛋 "+hatchedTotal+"，合成 "+composed+"，喂养 "+totalFed+" 次";
      addLog("魔兽："+text,"success");setDailyStopReason("pet_auto_enhance",text,"#a8df9b");return true;
    }

    if(cfg.stopFourBrilliant25!==false&&fourBrilliantGoal().has4)cfg.maxLv=25;

    function isTrained(p) {
      if (!p) return false;
      if (Number(p.lv) > 1 || Number(p.exp) > 0 || Number(p.refineCount) > 0 || Number(p.tier) > 1 ||
        Number(p.swallowLv) > 1 || Number(p.enhanceLv) > 0 || Number(p.failEnhanceLv) > 0 ||
        (Array.isArray(p.refiningSkillList) && p.refiningSkillList.length) ||
        (p.swallowMap && Object.keys(p.swallowMap).length)) return true;
      return false;
    }

    function getPetByUid(uid) {
      var list = Array.isArray(pm.petList) ? pm.petList : [];
      for (var i = 0; i < list.length; i++) {
        if (Number(list[i].uid) === Number(uid)) return list[i];
      }
      return null;
    }

    // 自动上阵：找到当前星级最高、强化/等级最高的战斗魔兽自动上阵，默认做满这只魔兽
    async function ensureBestPetEquipped(reasonTag) {
      if (typeof pm.sendWarcraftChangeSlotRequest !== "function") return;
      var battlePets = (pm.petList || []).filter(function (p) {
        var wc = p && wcMap[p.id];
        if (!wc || Number(wc.type) !== 1 || p.inBag || Number(p.uid) <= 0) return false;
        if (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(p.uid)) return false;
        return true;
      });
      if (!battlePets.length) return;
      function petRankTuple(p) {
        var wc = wcMap[p.id] || {};
        return [Number(wc.quality || 0), Number(wc.star || 0), Number(p.enhanceLv || 0), Number(p.lv || 0)];
      }
      function cmpPetDesc(a, b) {
        var ra = petRankTuple(a), rb = petRankTuple(b);
        for (var i = 0; i < ra.length; i++) if (rb[i] !== ra[i]) return rb[i] - ra[i];
        return Number(a.uid) - Number(b.uid);
      }
      battlePets.sort(cmpPetDesc);
      var best = battlePets[0];
      var curUid = Number(pm.petSlot && pm.petSlot.uid) || 0;
      var curPet = curUid > 0 ? getPetByUid(curUid) : null;
      if (curPet && Number(curPet.uid) === Number(best.uid)) return;
      if (curPet && cmpPetDesc(curPet, best) <= 0) return;
      try {
        pm.sendWarcraftChangeSlotRequest(best.uid, -1);
        addLog("魔兽自动上阵[" + reasonTag + "]：【" + getPetDisplayName(g, best) + "】(强化Lv." + Number(best.enhanceLv || 0) +
          ", 等级Lv." + Number(best.lv || 1) + ", uid=" + best.uid + ")", "success");
        await sleep(280);
      } catch (e) {
        addLog("魔兽自动上阵异常：" + errorText(e), "warn");
      }
    }

    if(!fourBrilliantGoal().done)await ensureBestPetEquipped("启动检查");

    // 确定经验精灵喂食目标魔兽（优先未满级的配置目标 → 未满级的出战超凡/璀璨 → 其余未满级品阶最高助战/底子）
    function getFeedTargetPet() {
      var notMax = function (p) {
        if (!p || p.inBag) return false;
        var lim = getPetLevelLimit(g, p);
        return Number(p.lv || 0) < lim;
      };
      if (Number(cfg.feedUid) > 0) {
        var fp = getPetByUid(cfg.feedUid);
        if (notMax(fp)) return fp;
      }
      var eqUid = Number(pm.petSlot && pm.petSlot.uid) || 0;
      var eqPet = eqUid ? getPetByUid(eqUid) : null;
      if (eqPet && notMax(eqPet) && wcMap[eqPet.id] && Number(wcMap[eqPet.id].quality) >= 8) return eqPet;
      // 3只助战魔兽按等级从低到高平均喂养，先全部拉到 300 级！
      var assistPets = (pm.petAssistList || []).map(function (uid) { return getPetByUid(uid); }).filter(function (p) {
        return p && !p.inBag && wcMap[p.id] && Number(wcMap[p.id].type) === 1;
      });
      var under300 = assistPets.filter(function (p) {
        return Number(p.lv || 0) < Math.min(300, getPetLevelLimit(g, p));
      }).sort(function (a, b) {
        return (Number(a.lv || 0) - Number(b.lv || 0)) || (Number(a.uid) - Number(b.uid));
      });
      if (under300.length) return under300[0];
      if (fourBrilliantGoal().ready) return null;
      var otherAssists = assistPets.filter(notMax).sort(function (a, b) {
        return (Number(a.lv || 0) - Number(b.lv || 0)) || (Number(a.uid) - Number(b.uid));
      });
      if (otherAssists.length) return otherAssists[0];
      var mythics = (pm.petList || []).filter(function (p) {
        return p && !p.inBag && wcMap[p.id] && Number(wcMap[p.id].type) === 1 && Number(wcMap[p.id].quality) >= 8;
      });
      var unmaxed = mythics.filter(notMax);
      var pool = unmaxed.length ? unmaxed : mythics;
      pool.sort(function (a, b) {
        var wa = wcMap[a.id] || {}, wb = wcMap[b.id] || {};
        var aa = (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(a.uid)) ? 1 : 0;
        var ba = (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(b.uid)) ? 1 : 0;
        return (Number(wb.quality || 0) - Number(wa.quality || 0)) ||
          (ba - aa) ||
          (Number(wb.star || 0) - Number(wa.star || 0)) ||
          (Number(b.enhanceLv || 0) - Number(a.enhanceLv || 0)) ||
          (Number(b.lv || 0) - Number(a.lv || 0));
      });
      return pool[0] || null;
    }

    // 启动总览日志（便于核对初始资源与格子）
    var initEmpty = typeof pm.checkEmptySlotCount === "function" ? Number(pm.checkEmptySlotCount() || 0) : 0;
    var initExpCnt = (pm.petList || []).filter(function (p) { return p && wcMap[p.id] && Number(wcMap[p.id].type) === 2 && !p.inBag; }).length;
    var initFeedPet = getFeedTargetPet();
    addLog("魔兽自动化启动：宠物=" + (pm.petList || []).length + "，空格=" + initEmpty +
      "，橙蛋=" + Number(ob.getItemCountById(301000003) || 0) +
      "，蓝蛋=" + Number(ob.getItemCountById(301000002) || 0) +
      "，绿蛋=" + Number(ob.getItemCountById(301000001) || 0) +
      "，经验精灵=" + initExpCnt +
      "，超凡碎片=" + Number(ob.getItemCountById(303000001) || 0) +
      "，魔能矿=" + Number(ob.getItemCountById(304000000) || 0) +
      "，极品矿=" + Number(ob.getItemCountById(304000002) || 0) +
      (initFeedPet ? ("，喂食目标=" + getPetDisplayName(g, initFeedPet)) : ""), "info");

    // 经验精灵处理：未达等级上限时喂给指定超凡魔兽；到达等级上限后不再喂养，单独把所有经验精灵合并到一起
    // 同时支持从魔兽仓库（_inBagPetList）取出经验精灵继续喂养/合并
    var totalFed = 0;
    var totalExpMerged = 0;
    var totalPulledFromBag = 0;
    var feedTargetMaxLogged = false, lastFeedUid = null;

    function findFirstEmptyPetSlot() {
      var slots = Array.isArray(pm.slotInfoList) ? pm.slotInfoList : [];
      for (var i = 0; i < slots.length; i++) {
        if (slots[i] && Number(slots[i].uid) <= 0 && !slots[i].isSlotClose) return i;
      }
      return -1;
    }

    async function pullFromPetWarehouse(onlyExp) {
      if (typeof pm.sendWarcraftPutBagRequest !== "function") return 0;
      var bagList = Array.isArray(pm._inBagPetList) ? pm._inBagPetList.slice() : [];
      if (!bagList.length) return 0;
      var pulled = 0;
      for (var i = 0; i < bagList.length && dailyTaskStillAlive(token); i++) {
        var bp = bagList[i];
        var wc = bp && wcMap[bp.id];
        if (!wc || bp.lock || Number(bp.uid) <= 0) continue;
        var isExp = Number(wc.type) === 2;
        var isUsableBattle = Number(wc.type) === 1 && !isTrained(bp) &&
          (Number(wc.quality) < 8 || (Number(wc.quality) === 8 && Number(wc.star) === 0));
        if (onlyExp ? !isExp : (!isExp && !isUsableBattle)) continue;
        var emptyIdx = findFirstEmptyPetSlot();
        if (emptyIdx < 0) break;
        try {
          pm.sendWarcraftPutBagRequest(bp.uid, false, emptyIdx);
          pulled++;
          totalPulledFromBag++;
          await sleep(140);
        } catch (e) { break; }
      }
      return pulled;
    }

    async function waitPetChange(changed,label){
      for(let i=0;i<40 && dailyTaskStillAlive(token);i++){
        await sleep(125);
        if(changed())return;
      }
      if(dailyTaskStillAlive(token))throw Error("魔兽"+label+"未确认，停止重复操作");
    }

    async function handleExpSpirits(verbose) {
      if (typeof pm.sendWarcraftCompRequest !== "function") return 0;
      var acted = 0;
      for (var guard = 0; guard < 60 && dailyTaskStillAlive(token); guard++) {
        var exps = (pm.petList || []).filter(function (p) {
          var wc = p && wcMap[p.id];
          return wc && Number(wc.type) === 2 && !p.inBag && !p.lock && Number(p.uid) > 0;
        });
        if (!exps.length) {
          var pulledExp = await pullFromPetWarehouse(true);
          if (pulledExp > 0) continue;
          break;
        }
        // 检查喂食目标是否已达等级上限（超凡300级 / 璀璨500级）
        var feedTarget = getFeedTargetPet();
        var ftCfg = feedTarget && wcMap[feedTarget.id];
        var gradeLimit = getPetLevelLimit(g, feedTarget);
        var targetReachedMax = !!(feedTarget && ftCfg && Number(feedTarget.lv || 0) >= gradeLimit);
        if (targetReachedMax && !feedTargetMaxLogged) {
          feedTargetMaxLogged = true;
          addLog("魔兽经验精灵：喂食目标【" + getPetDisplayName(g, feedTarget) + "】已达等级上限 Lv." + gradeLimit +
            "，不再喂养，改为单独把所有经验精灵合并到 1 只释放格子", "info");
        }
        var canFeedTarget = !!(feedTarget && ftCfg && !targetReachedMax);
        if (canFeedTarget) {
          var fedOne = false;
          for (var i = 0; i < exps.length; i++) {
            if (typeof pm.checkCompOrUpgrade !== "function" || pm.checkCompOrUpgrade(feedTarget.uid, exps[i].uid) === 7) {
              try {
                if(lastFeedUid!==feedTarget.uid){
                  lastFeedUid=feedTarget.uid;
                  addLog("魔兽经验精灵：喂养"+((pm.petAssistList||[]).some(uid=>+uid===+lastFeedUid)?"助战":"目标")+"【"+getPetDisplayName(g,feedTarget)+"】Lv."+feedTarget.lv+"/"+gradeLimit);
                }
                const material=exps[i].uid;
                pm.sendWarcraftCompRequest(feedTarget.uid, material, false);
                fedOne = true;
              } catch (e) {continue;}
              const used=exps[i].uid;
              await waitPetChange(()=>!getPetByUid(used),"喂养");
              totalFed++;acted++;
              break;
            }
          }
          if (fedOne) continue;
        }
        // 目标已满级或无超凡喂食目标时，单独把所有经验精灵合并成 1 只释放格子
        if ((!cfg.mergeExpSpirits && !targetReachedMax) || exps.length < 2) break;
        exps.sort(function (a, b) {
          var wa = wcMap[a.id] || {}, wb = wcMap[b.id] || {};
          return (Number(wb.quality) || 0) - (Number(wa.quality) || 0) ||
            (Number(b.lv) || 0) - (Number(a.lv) || 0) ||
            (Number(b.exp) || 0) - (Number(a.exp) || 0) ||
            (Number(a.slot) || 0) - (Number(b.slot) || 0);
        });
        var subExp = null;
        for (var k = 1; k < exps.length; k++) {
          if (typeof pm.checkCompOrUpgrade !== "function" || pm.checkCompOrUpgrade(exps[0].uid, exps[k].uid) === 7) {
            subExp = exps[k];
            break;
          }
        }
        if (!subExp) break;
        try {
          pm.sendWarcraftCompRequest(exps[0].uid, subExp.uid, false);
          totalExpMerged++;
          acted++;
          await sleep(120);
        } catch (e) { break; }
      }
      if (verbose) {
        addLog("魔兽步骤1[经验精灵处理]：喂养 ×" + totalFed + "，合并经验精灵 ×" + totalExpMerged +
          "，当前空格=" + (typeof pm.checkEmptySlotCount === "function" ? Number(pm.checkEmptySlotCount() || 0) : 0),
          acted > 0 ? "success" : "info");
      }
      return acted;
    }

    await handleExpSpirits(true);

    // 3. 保留 4 底子（雷神/德古拉/史矛格/月之祭司）+ 觉醒辅助（提前定义以便合成腾格时直接调用）
    function getBaseTypeKey(p) {
      var wc = p && wcMap[p.id];
      if (!wc) return String(p && p.id || 0);
      if (Number(wc.quality) >= 8 && Number(p.id) >= 70000) {
        return "sp_" + Math.floor((Number(p.id) % 10000) / 100);
      }
      return String(wc.name || Math.floor(Number(p.id) / 100));
    }

    function splitBasesAndFodders() {
      var list = (pm.petList || []).filter(function (p) {
        var wc = p && wcMap[p.id];
        return wc && Number(wc.type) === 1 && Number(wc.quality) >= 8 && Number(p.uid) > 0;
      });
      var byType = {};
      list.forEach(function (p) {
        var tk = getBaseTypeKey(p);
        byType[tk] = byType[tk] || [];
        byType[tk].push(p);
      });
      var eqUid = Number(pm.petSlot && pm.petSlot.uid) || 0;
      var wantUid = Number(cfg.targetUid || 0);
      var protectedUids = {};
      var bases = [];
      Object.keys(byType).forEach(function (tk) {
        var arr = byType[tk];
        arr.sort(function (a, b) {
          var aw = (Number(a.uid) === wantUid) ? 0 : (Number(a.uid) === eqUid ? 1 : 2);
          var bw = (Number(b.uid) === wantUid) ? 0 : (Number(b.uid) === eqUid ? 1 : 2);
          if (aw !== bw) return aw - bw;
          var wa = wcMap[a.id] || {}, wb = wcMap[b.id] || {};
          return (Number(wb.quality) - Number(wa.quality)) ||
            (Number(wb.star) - Number(wa.star)) ||
            (Number(b.enhanceLv || 0) - Number(a.enhanceLv || 0)) ||
            ((b.lock ? 1 : 0) - (a.lock ? 1 : 0)) ||
            (Number(a.uid) - Number(b.uid));
        });
        protectedUids[arr[0].uid] = true;
        bases.push(arr[0]);
      });
      var fodders = list.filter(function (p) {
        if (protectedUids[p.uid]) return false;
        var wc = wcMap[p.id] || {};
        if (Number(wc.quality) !== 8 || Number(wc.star) !== 0) return false;
        if (p.lock || Number(p.uid) === eqUid) return false;
        if (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(p.uid)) return false;
        if (isTrained(p)) return false;
        return true;
      });
      return { bases: bases, fodders: fodders };
    }

    var totalAwakened = 0;
    async function tryAwakeBases(priorityUid, verbose) {
      if (!cfg.autoAwake || typeof pm.sendAwakening !== "function") {
        if (verbose) addLog("魔兽步骤3[底子保留与觉醒]：已关闭或觉醒接口未就绪，跳过", "info");
        return 0;
      }
      var initSt = splitBasesAndFodders();
      if (verbose) {
        var baseDesc = initSt.bases.map(function (b) {
          return getPetDisplayName(g, b) + "[Lv." + Number(b.enhanceLv || 0) + ",uid=" + b.uid + "]";
        }).join(" / ");
        var fodderDesc = initSt.fodders.map(function (f) {
          return getPetDisplayName(g, f) + "(uid=" + f.uid + ")";
        }).join(" / ");
        addLog("魔兽步骤3[底子保护]：保留 " + initSt.bases.length + " 只底子 → " + (baseDesc || "无"), "info");
        addLog("魔兽步骤3[觉醒狗粮]：多余可用0星超凡 " + initSt.fodders.length + " 只 → " + (fodderDesc || "无"), "info");
      }
      var didCount = 0;
      for (var guard = 0; guard < 20 && dailyTaskStillAlive(token); guard++) {
        var st = splitBasesAndFodders();
        if (!st.fodders.length) break;
        var bases = st.bases.slice();
        var eqUid = Number(pm.petSlot && pm.petSlot.uid) || 0;
        var focusUid = Number(cfg.targetUid) || eqUid;
        var focusPet = getPetByUid(focusUid), focusCfg = focusPet && wcMap[focusPet.id];
        if(focusCfg && Number(focusCfg.quality)===8){
          // 出战未升璀璨前不分散消耗狗粮，即使本次为助战触发检查也先保留给出战。
          priorityUid=focusUid;
          bases=bases.filter(function(b){return Number(b.uid)===focusUid;});
          if(!bases.length && focusPet)bases=[focusPet];
        }
        bases.sort(function (a, b) {
          var ap = (priorityUid && Number(a.uid) === Number(priorityUid)) ? 0 : (Number(a.uid) === eqUid ? 1 : 2);
          var bp = (priorityUid && Number(b.uid) === Number(priorityUid)) ? 0 : (Number(b.uid) === eqUid ? 1 : 2);
          if (ap !== bp) return ap - bp;
          var wa = wcMap[a.id] || {}, wb = wcMap[b.id] || {};
          var a0 = (Number(wa.quality) === 8 && Number(wa.star) === 0) ? 0 : 1;
          var b0 = (Number(wb.quality) === 8 && Number(wb.star) === 0) ? 0 : 1;
          if (a0 !== b0) return a0 - b0;
          return (Number(wb.star) || 0) - (Number(wa.star) || 0);
        });
        var did = false;
        for (var i = 0; i < bases.length; i++) {
          var b = bases[i];
          var wc = wcMap[b.id];
          if (!wc || Number(wc.quality) >= 9) continue;
          var aCfg = awakeMap[wc.quality] && awakeMap[wc.quality][wc.star];
          var costNeed = (aCfg && Array.isArray(aCfg.awakeCost)) ? aCfg.awakeCost.length : 0;
          var reqEnh = Number(aCfg && aCfg.enhanceLevel || 0);
          if (costNeed <= 0 || st.fodders.length < costNeed) continue;
          if (Number(b.enhanceLv || 0) < reqEnh) continue;
          var useFodders = st.fodders.slice(0, costNeed);
          var useUids = useFodders.map(function (f) { return f.uid; });
          var fodderNames = useFodders.map(function (f) { return getPetDisplayName(g, f) + "(uid=" + f.uid + ")"; }).join("+");
          var bName = getPetDisplayName(g, b);
          var wasAssist = typeof pm.checkIsAssist === "function" && pm.checkIsAssist(b.uid);
          try {
            if (wasAssist && typeof pm.sendAssist === "function") {
              pm.sendAssist(b.uid);
              await sleep(240);
            }
            await artifactDailyNative(pm,"sendAwakening",[b.uid,useUids],11419);
            var afterB = getPetByUid(b.uid), afterCfg = afterB && wcMap[afterB.id];
            if(!afterCfg || (Number(afterCfg.quality)<=Number(wc.quality) && Number(afterCfg.star)<=Number(wc.star)))throw new Error("觉醒回包后品阶未提升，停止重复消耗");
            didCount++;
            totalAwakened++;
            did = true;
            await sleep(120);
            var afterName = afterB ? getPetDisplayName(g, afterB) : bName;
            addLog("魔兽步骤3[觉醒]：【" + bName + " Lv." + Number(b.enhanceLv || 0) + "】消耗 " + costNeed +
              " 只狗粮（" + fodderNames + "）→ 变为【" + afterName + "】", "success");
            if (wasAssist && typeof pm.sendAssist === "function" && Number(b.uid) !== eqUid &&
              (!pm.checkIsAssist || !pm.checkIsAssist(b.uid))) {
              try {
                pm.sendAssist(b.uid);
                await sleep(240);
                addLog("魔兽步骤3[助战恢复]：已将进阶后的【" + afterName + "】重新放回助战位", "success");
              } catch (e) {}
            }
            break;
          } catch (e) {
            addLog("魔兽步骤3[觉醒] 异常：" + errorText(e), "warn");
          }
        }
        if (!did) break;
      }
      if (verbose && didCount === 0 && initSt.fodders.length > 0) {
        addLog("魔兽步骤3[觉醒]：当前底子均未达觉醒条件（需0星或1~3星强化满20级且狗粮足够），暂不觉醒", "info");
      }
      return didCount;
    }

    // 2. 参考助手逻辑：开红蛋/蓝蛋/绿蛋 + 5超凡碎片 + 超凡箱 + 全自动合成到超凡 + 喂经验精灵 + 可选买蛋
      var shardCrafted = 0;
      var hatchedTotal = 0;
      var hatchedRed = 0;
      var composed = 0;
      var diaSpentEgg = 0;
      var maxDiaEgg = Math.max(0, Number(cfg.maxDiamondEgg) || 0);
      var packPlans = getPetPackPlans(cfg);
      var packUsedMap = {};
      var packFailedMap = {};
      var packBoughtSummary = [];
      var petPackDisabled = false;

    let inventoryPass=false;
    async function runPetEggPipeline(forceRun, fodderForUid) {
      if(fourBrilliantGoal().ready){
        addLog("魔兽：已拥有四种璀璨，仅消耗库存蛋，继续合成和喂养，不再买蛋","info");
      }
      if (!cfg.autoComposeAndShard) return;
      function pickEggToHatch() {
        if (cfg.hatchRedEgg !== false && Number(ob.getItemCountById(301000003)) > 0) return 301000003;
        if (cfg.hatchAllEggs !== false) {
          if (Number(ob.getItemCountById(301000002)) > 0) return 301000002;
          if (Number(ob.getItemCountById(301000001)) > 0) return 301000001;
        }
        return 0;
      }

      for (var round = 0; round < 20000 && dailyTaskStillAlive(token); round++) {
        const inventoryOnly=fourBrilliantGoal().ready;
        if(inventoryOnly&&!fodderForUid)inventoryPass=true;
        // 若是为了给指定满20魔兽凑觉醒狗粮：一旦狗粮数量已足够该魔兽觉醒，立刻停止开蛋回去觉醒+强化
        if (fodderForUid > 0) {
          var fpTarget = getPetByUid(fodderForUid);
          var fpWc = fpTarget && wcMap[fpTarget.id];
          if (!fpTarget || !fpWc || Number(fpWc.quality) >= 9) break;
          var fpAwCfg = awakeMap[fpWc.quality] && awakeMap[fpWc.quality][fpWc.star];
          var fpNeed = (fpAwCfg && Array.isArray(fpAwCfg.awakeCost)) ? fpAwCfg.awakeCost.length : 0;
          if (fpNeed <= 0 || splitBasesAndFodders().fodders.length >= fpNeed) {
            addLog("魔兽补狗粮：已凑齐 " + fpNeed + " 只超凡狗粮，立即返回觉醒升阶！", "success");
            break;
          }
        }
        var priorityUid = Number(cfg.targetUid || (pm.petSlot && pm.petSlot.uid)) || 0;
        var priorityPet = priorityUid && getPetByUid(priorityUid);
        var anyBaseNeedEnhance = (priorityPet && isPetEnhanceUnlocked(g, priorityPet) &&
          Number(priorityPet.enhanceLv || 0) < Number(cfg.maxLv || 25)) ||
          splitBasesAndFodders().bases.some(function (b) {
            return b && isPetEnhanceUnlocked(g, b) && Number(b.enhanceLv || 0) < Number(cfg.maxLv || 25);
          });
        if (!inventoryOnly && !forceRun && anyBaseNeedEnhance) {
          addLog("魔兽步骤2：存在未满级可强化底子（出战/助战），优先进入强化与买矿", "info");
          break;
        }
        // 2a. 先合并/喂食经验精灵，时刻腾出格子
        var fedOrMerged = await handleExpSpirits(false);
        if (fedOrMerged > 0) continue;

        // 2b. 助手逻辑优先合成所有可合成的超凡以下魔兽（quality < 8，低品质优先）
        var didCompose = false;
        if (typeof pm.sendWarcraftCompRequest === "function") {
          var cands = (pm.petList || []).filter(function (p) {
            var wc = p && wcMap[p.id];
            if (!wc || Number(wc.type) !== 1 || Number(wc.quality) >= 8 || Number(wc.star) > 0) return false;
            if (p.inBag || p.lock || Number(p.slot) < 0 || Number(p.uid) <= 0) return false;
            if (pm.petSlot && Number(pm.petSlot.uid) === Number(p.uid)) return false;
            if (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(p.uid)) return false;
            if (isTrained(p)) return false;
            var qc = qMap[wc.quality];
            return qc && Number(qc.canCompose) === 1;
          });
          cands.sort(function (a, b) {
            return (Number(wcMap[a.id].quality) || 0) - (Number(wcMap[b.id].quality) || 0) || (Number(a.slot) - Number(b.slot));
          });
          var paired = null;
          for (var i = 0; i < cands.length && !paired; i++) {
            for (var j = i + 1; j < cands.length; j++) {
              if (Number(wcMap[cands[i].id].quality) !== Number(wcMap[cands[j].id].quality)) continue;
              var key = Math.min(cands[i].id, cands[j].id) + "_" + Math.max(cands[i].id, cands[j].id);
              var recipe = compMap[key];
              if (!recipe || !Array.isArray(recipe.composeId) || !recipe.composeId.length) continue;
              if (typeof pm.checkCompOrUpgrade === "function" && pm.checkCompOrUpgrade(cands[i].uid, cands[j].uid) !== 6) continue;
              paired = [cands[i], cands[j]];
              break;
            }
          }
          if (paired) {
            try {
              pm.sendWarcraftCompRequest(paired[0].uid, paired[1].uid, true);
              composed++;
              didCompose = true;
              if (composed % 25 === 0) {
                updateDailyRowBadge("pet_auto_enhance", "开蛋" + hatchedTotal + " 合成" + composed + " 喂食" + totalFed, "#ffd27a");
              }
              await sleep(120);
            } catch (e) {}
          }
        }
        if (didCompose) {const used=paired[1].uid;await waitPetChange(()=>!getPetByUid(used),"合成");continue;}

        // 2c. 如果有多余 0 星超凡可立刻把底子觉醒到 1 星，顺手觉醒腾格子
        if (!inventoryOnly && cfg.autoAwake) {
          var awMid = await tryAwakeBases(Number(cfg.targetUid || 0), false);
          if (awMid > 0) continue;
        }

        // 2d. 检查空格：先从魔兽仓库取出可用魔兽/经验精灵，再开超凡碎片 / 超凡箱 / 开橙蛋蓝蛋绿蛋
        var emptySlots = typeof pm.checkEmptySlotCount === "function" ? Number(pm.checkEmptySlotCount() || 0) : 0;
        if (emptySlots <= 0) {
          addLog("魔兽步骤2[格子已满]：当前已无空格且无可合成组合，结束开蛋合成（已开蛋×" + hatchedTotal + "，合成×" + composed + "）", "info");
          break;
        }
        var pulledAny = await pullFromPetWarehouse(false);
        if (pulledAny > 0) {
          if (totalPulledFromBag === pulledAny) {
            addLog("魔兽步骤2[仓库取出]：已从魔兽仓库取出魔兽/经验精灵继续喂养合成", "success");
          }
          continue;
        }

        // 5 个超凡碎片（303000001）
        var shardItem = itemsCfg[303000001];
        var shardNeed = (shardItem && exchMap[shardItem.useArg] && Number(exchMap[shardItem.useArg].need)) || 5;
        var haveShard = Number(ob.getItemCountById(303000001)) || 0;
        if (!inventoryOnly && haveShard >= shardNeed) {
          var craftN = Math.min(Math.floor(haveShard / shardNeed), emptySlots);
          if (craftN > 0) {
            try {
              await gameRpc(ob, 10025, { index: 303000001, count: craftN * shardNeed, selects: null }, 15000);
              shardCrafted += craftN;
              addLog("魔兽步骤2[超凡碎片合成]：消耗 " + (craftN * shardNeed) + " 碎片 → 超凡魔兽 ×" + craftN, "success");
              await sleep(300);
              continue;
            } catch (e) {
              addLog("魔兽步骤2[超凡碎片合成] 异常：" + errorText(e), "warn");
            }
          }
        }

        // 超凡随机箱（302000008）
        var haveBox = Number(ob.getItemCountById(302000008)) || 0;
        if (!inventoryOnly && haveBox > 0) {
          var openN = Math.min(haveBox, emptySlots);
          try {
            await gameRpc(ob, 10025, { index: 302000008, count: openN, selects: null }, 15000);
            shardCrafted += openN;
            addLog("魔兽步骤2[超凡随机箱]：开启 ×" + openN, "success");
            await sleep(300);
            continue;
          } catch (e) {
            addLog("魔兽步骤2[超凡随机箱] 异常：" + errorText(e), "warn");
          }
        }

        // 开背包里的红蛋 / 蓝蛋 / 绿蛋
        var eggId = pickEggToHatch();
        if (eggId && typeof pm.sendWarcraftSummonRequest === "function") {
          try {
            const beforeEgg=Number(ob.getItemCountById(eggId));
            pm.sendWarcraftSummonRequest(eggId);
            await waitPetChange(()=>Number(ob.getItemCountById(eggId))<beforeEgg,"开蛋");
            hatchedTotal++;
            if (eggId === 301000003) hatchedRed++;
            if (hatchedTotal === 1 || hatchedTotal % 20 === 0) {
              updateDailyRowBadge("pet_auto_enhance", "开蛋" + hatchedTotal + " 合成" + composed + " 喂食" + totalFed, "#ffd27a");
            }
            await sleep(120);
            continue;
          } catch (e) {
            addLog("魔兽步骤2[开蛋] 异常：" + errorText(e), "warn");
            break;
          }
        }

        // 2e. 背包蛋开完了：检查是否开启「礼包买蛋」或「钻石买蛋」
        if (fourBrilliantGoal().ready) break;
        // 若钻石 > 100万且魔兽尚未达标：先跑循环秘境消耗钻石至 < 100万，再继续买蛋
        var curDiaBeforeEgg = Number(ob.getItemCountById(10300000)) || 0;
        if (curDiaBeforeEgg > 1000000 && !(dailyBatchState.runningFlags && dailyBatchState.runningFlags["secret_roll"])) {
          var act36 = g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType ? g.OpenBoxActivityModel.GetActivityDataByType(36) : null;
          if (act36 && typeof act36.getBaseConfig === "function") {
            addLog("魔兽养成：当前钻石 " + curDiaBeforeEgg + " > 100万，先跑循环秘境把钻石消耗到 100万以下再继续买蛋", "info");
            updateDailyRowBadge("pet_auto_enhance", "钻石>100万，先跑秘境耗钻", "#9fd8ff");
            var b36 = act36.getBaseConfig(), cost36 = b36 && b36.cost, shop36 = b36 && b36.shop;
            var goods36 = g.Config && g.Config.KnightsShopGoodsConfig && g.Config.KnightsShopGoodsConfig[shop36];
            var unit36 = Number(goods36 && goods36.costCount && goods36.costCount[0]) || 0;
            for (var dr = 0; dr < 1500 && dailyTaskStillAlive(token); dr++) {
              var nowDia = Number(ob.getItemCountById(10300000)) || 0;
              if (nowDia <= 1000000) { addLog("魔兽联动秘境：钻石已降至 " + nowDia + "（≤100万），返回继续买魔兽蛋", "success"); break; }
              var haveDice = cost36 ? (Number(ob.getItemCountById(cost36.id)) || 0) : 0;
              if (haveDice < 10) {
                if (!(unit36 > 0 && shop36 > 0)) break;
                var buyN = Math.min(200, Math.floor((nowDia - 950000) / unit36));
                if (buyN < 10) buyN = Math.min(50, Math.floor(nowDia / unit36));
                if (buyN <= 0) break;
                try { await gameRpc(ob, 10020, { index: shop36, count: buyN }, 12000); await sleep(150); } catch (e) { break; }
                haveDice = Number(ob.getItemCountById(cost36.id)) || 0;
                if (haveDice < 10) break;
              }
              try {
                await sendActivityRewardAsync(g.OpenBoxActivityModel, act36.id, 0, 10, 0);
                try { g.ViewManager && g.ViewManager.closeEasy && g.ViewManager.closeEasy("OpenBoxCommonGetRewardWin"); } catch (e) {}
                await sleep(60);
              } catch (e) {
                if (/action_rate_limited/i.test(errorText(e))) { await sleep(1200); continue; }
                break;
              }
            }
          }
        }
        if (cfg.buyPackEgg && !petPackDisabled) {
          var actInfoPet = ob && typeof ob.getActivityInfo === "function" ? ob.getActivityInfo() : null;
          var actListPet = (actInfoPet && Array.isArray(actInfoPet.activity_limitpackage)) ? actInfoPet.activity_limitpackage : [];
          var nowSecPet = (window.GameServer && Number(window.GameServer.serverTime)) || Math.floor(Date.now() / 1000);
          var activePetIds = {};
          actListPet.forEach(function (pkg) {
            if (pkg && Number(pkg.id) > 0 && Number(pkg.expiretime || 0) > nowSecPet) activePetIds[Number(pkg.id)] = true;
          });
          var pickedDef = null;
          var pickedPlan = null;
          var anyPetPackActive = false;
          for (var pi = 0; pi < PET_LIMIT_PACK_DEFS.length; pi++) {
            var pd = PET_LIMIT_PACK_DEFS[pi];
            if (!activePetIds[pd.id]) continue;
            anyPetPackActive = true;
            var pp = packPlans[pd.id];
            if (!pp || !pp.enabled || pp.maxTimes <= 0) continue;
            if (packFailedMap[pd.id]) continue;
            if ((packUsedMap[pd.id] || 0) >= pp.maxTimes) continue;
            pickedDef = pd;
            pickedPlan = pp;
            break;
          }
          if (!pickedDef) {
            petPackDisabled = true;
            if (!anyPetPackActive) {
              addLog("魔兽步骤2[礼包买蛋]：当前无已触发的魔兽限时礼包（未触发或已过期），跳过购包", "info");
            } else {
              addLog("魔兽步骤2[礼包买蛋]：当前已触发的魔兽限时礼包均已达设定购买次数或未勾选，停止购包", "info");
            }
          } else {
            var curTime = (packUsedMap[pickedDef.id] || 0) + 1;
            addLog("魔兽步骤2[礼包买蛋]：背包无蛋，购买【" + pickedDef.name + "】(" + pickedDef.id + ") ×" + pickedPlan.batch +
              "（¥" + (pickedDef.cash * pickedPlan.batch) + "，第 " + curTime + "/" + pickedPlan.maxTimes + " 次）", "success");
            var pRes = await voucherPayOnce(pickedDef.id, pickedPlan.batch, pickedDef.name);
            if (pRes.ok) {
              packUsedMap[pickedDef.id] = curTime;
              packBoughtSummary.push(pickedDef.name + "×" + pickedPlan.batch);
              await sleep(450);
              continue;
            } else {
              packFailedMap[pickedDef.id] = true;
              addLog("魔兽步骤2[礼包买蛋] 购买【" + pickedDef.name + "】失败（本轮跳过该档）：" + pRes.reason, "warn");
              continue;
            }
          }
        }
        var needPetGoal = !fourBrilliantGoal().ready;
        var effMaxDiaEgg = needPetGoal ? 999999999 : maxDiaEgg;
        if (cfg.buyDiamondEgg && diaSpentEgg < effMaxDiaEgg) {
          var eggPrice = 150;
          var haveDia = Number(ob.getItemCountById(10300000)) || 0;
          var canAfford = Math.floor(Math.min(haveDia, effMaxDiaEgg - diaSpentEgg) / eggPrice);
          var buyCnt = Math.min(canAfford, 200);
          if (buyCnt > 0) {
            addLog("魔兽步骤2[钻石买蛋]：购买蓝蛋(301000002) ×" + buyCnt + "（耗钻 " + (buyCnt * eggPrice) + "）", "success");
            try {
              await gameRpc(pm, 11407, { itemId: 301000002, count: buyCnt }, 15000);
              diaSpentEgg += buyCnt * eggPrice;
              if(specialistState&&specialistState.running)specialistState.diamondSpent=diaSpentEgg;
              await sleep(420);
              continue;
            } catch (e) {
              addLog("魔兽步骤2[钻石买蛋] 异常：" + errorText(e), "warn");
            }
          }
        }
        break;
      }
      addLog("魔兽步骤2汇总：开蛋 ×" + hatchedTotal + "（含橙蛋×" + hatchedRed + "），碎片/箱获超凡 ×" + shardCrafted +
        "，合成 ×" + composed + "，喂食经验精灵 ×" + totalFed + "，合并经验精灵 ×" + totalExpMerged +
        (packBoughtSummary.length ? ("，礼包买蛋[" + packBoughtSummary.join(" / ") + "]") : "") +
        (diaSpentEgg ? ("，钻石买蛋耗钻 " + diaSpentEgg) : ""), "success");
    }

    async function runPetSkillAndSwallow(battleUid, tag) {
      if (!(battleUid > 0)) return;
      if(cfg.autoSkillRefine!==false&&dailyTaskStillAlive(token)){
        updateDailyRowBadge("pet_auto_enhance","出战技能洗练（"+tag+"）","#ffd27a");
        await runGrowthPetSkillRefine(g,function(){return dailyTaskStillAlive(token);},function(text){addLog("魔兽技能洗练["+tag+"]："+text,"info");});
      }
      if(!dailyTaskStillAlive(token))return;
      // 5. 魔晶对出战魔兽技能进阶（Rpc 11413）
      if (typeof pm.sendWarcraftTierUpgrade === "function") {
        var tierUpCnt = 0;
        for (var ti = 0; ti < 30 && dailyTaskStillAlive(token); ti++) {
          var canTier = typeof pm.checkCanTierUpgrade === "function" ? !!pm.checkCanTierUpgrade(battleUid) : false;
          if (!canTier) break;
          try {
            pm.sendWarcraftTierUpgrade(battleUid);
            tierUpCnt++;
            await sleep(280);
          } catch (e) { break; }
        }
        if (tierUpCnt > 0) addLog("魔兽步骤5[魔晶技能进阶-" + tag + "]：出战魔兽技能进阶 ×" + tierUpCnt, "success");
      }
      // 5b. 魔晶升级出战魔兽被动技能（Rpc 11408）
      if (typeof pm.sendWarcraftPassiveSkillUpgradeRequest === "function") {
        var passiveUpCnt = 0;
        for (var pi = 0; pi < 200 && dailyTaskStillAlive(token); pi++) {
          var bp = getPetByUid(battleUid);
          if (!bp) break;
          if (Array.isArray(bp.refiningSkillList) && bp.refiningSkillList.length > 0) {
            addLog("魔兽步骤5b[魔晶被动升级]：检测到存在待确认洗练技能，暂跳过被动升级", "info");
            break;
          }
          var curPLv = typeof pm.getPassiveTotalLv === "function" ? Number(pm.getPassiveTotalLv(battleUid) || 0) : 0;
          var maxPLv = typeof pm.getTotalMaxLvByUid === "function" ? Number(pm.getTotalMaxLvByUid(battleUid) || 0) : 0;
          if (maxPLv <= 0 || curPLv >= maxPLv) break;
          var pCosts = typeof pm.getCostByUid === "function" ? (pm.getCostByUid(battleUid) || []) : [];
          if (!pCosts.length) break;
          var pEnough = pCosts.every(function (c) {
            return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0);
          });
          if (!pEnough) break;
          try {
            pm.sendWarcraftPassiveSkillUpgradeRequest(battleUid);
            passiveUpCnt++;
            await sleep(240);
          } catch (e) { break; }
        }
        if (passiveUpCnt > 0) {
          var endPLv = typeof pm.getPassiveTotalLv === "function" ? Number(pm.getPassiveTotalLv(battleUid) || 0) : 0;
          var endMaxPLv = typeof pm.getTotalMaxLvByUid === "function" ? Number(pm.getTotalMaxLvByUid(battleUid) || 0) : 0;
          addLog("魔兽步骤5b[魔晶被动升级-" + tag + "]：出战魔兽被动技能升级 ×" + passiveUpCnt + "（总等级 " + endPLv + "/" + endMaxPLv + "）", "success");
        }
      }
      // 6. 魔兽吞噬（仅放入魔兽精华 14500000，不吃魔兽蛋）
      if (typeof pm.sendWarcraftSwallow === "function") {
        var swallowCfg = (g.Config && g.Config.KnightsWarcraftSwallowLevelConfig) || {};
        var swUsed = 0;
        for (var si = 0; si < 30 && dailyTaskStillAlive(token); si++) {
          var sp = getPetByUid(battleUid);
          var swc = sp && wcMap[sp.id];
          if (!sp || !swc) break;
          var qTbl = swallowCfg[swc.quality];
          if (qTbl) {
            var maxSwLv = Math.max.apply(null, Object.keys(qTbl).map(Number));
            if (Number(sp.swallowLv || 0) >= maxSwLv &&
              Number((sp.swallowMap && sp.swallowMap["14500000"]) || 0) >= Number((qTbl[maxSwLv] && qTbl[maxSwLv].growthValue) || 0)) {
              break;
            }
          }
          var haveEss = Number(ob.getItemCountById(14500000)) || 0;
          if (haveEss <= 0) break;
          var feedN = Math.min(haveEss, 999);
          try {
            var matMap = {};
            matMap[14500000] = feedN;
            pm.sendWarcraftSwallow(battleUid, matMap);
            swUsed += feedN;
            await sleep(300);
          } catch (e) { break; }
        }
        if (swUsed > 0) addLog("魔兽步骤6[魔兽吞噬-" + tag + "]：出战魔兽已吞噬魔兽精华(14500000) ×" + swUsed, "success");
      }
    }

    await runPetEggPipeline(false);
    if(stopForFourBrilliant())return;
    await tryAwakeBases(Number(cfg.targetUid || 0), true);
    await ensureBestPetEquipped("觉醒后检查");
    await handleExpSpirits(false);
    // 先立即执行一次魔晶技能进阶 + 魔晶被动升级 + 魔兽吞噬，避免被后续流程阻塞
    await runPetSkillAndSwallow(Number(pm.petSlot && pm.petSlot.uid) || 0, "强化前");

    // 4. 筛选目标魔兽（必须是超凡1星及以上 / 璀璨）并执行极品魔能矿强化 + 满20自动觉醒
    var wantUid = Number(cfg.targetUid || 0);
    var targetPet = null;
    var pickReason = "";
    if (wantUid > 0) {
      var cand = getPetByUid(wantUid);
      if (cand && isPetEnhanceUnlocked(g, cand)) { targetPet = cand; pickReason = "用户指定目标"; }
      else addLog("魔兽步骤4[选目标]：配置的目标 uid=" + wantUid + " 不存在或未达超凡1星，自动回退", "warn");
    }
    if (!targetPet) {
      var eqUid = Number(pm.petSlot && pm.petSlot.uid) || 0;
      var eqPet = eqUid ? getPetByUid(eqUid) : null;
      if (eqPet && isPetEnhanceUnlocked(g, eqPet)) { targetPet = eqPet; pickReason = "当前上阵魔兽"; }
    }
    if (!targetPet) {
      var unlockedList = (pm.petList || []).filter(function (p) { return isPetEnhanceUnlocked(g, p); });
      unlockedList.sort(function (a, b) {
        var wa = wcMap[a.id] || {}, wb = wcMap[b.id] || {};
        return (Number(wb.quality) - Number(wa.quality)) || (Number(wb.star) - Number(wa.star)) || (Number(b.enhanceLv || 0) - Number(a.enhanceLv || 0));
      });
      if (unlockedList[0]) { targetPet = unlockedList[0]; pickReason = "最高星已开启强化魔兽"; }
    }
    if (!targetPet) {
      addLog("魔兽步骤4[强化]：当前无超凡1星及以上的魔兽（超凡1星才开启强化），已跳过强化", "info");
      return;
    }

    var petUid = Number(targetPet.uid);
    var petName = getPetDisplayName(g, targetPet);
    var startLv = Number(targetPet.enhanceLv || 0);
    var maxLv = Number(cfg.maxLv || 25);
    addLog("魔兽步骤4[强化开始]：选中【" + petName + "】(uid=" + petUid + "，" + pickReason + ")，当前 Lv." + startLv + "，上限 Lv." + maxLv, "info");

    var orePlans = buildPackPlans(PET_ENHANCE_ORE_PACK_DEFS, cfg.orePackPlans);
    var oreUsed = {};
    var oreFailed = {};
    var orePackExhausted = false;
    var orePacksBought = 0;

    var attempts = 0;
    var enhanceStop = "";

    async function enhanceSinglePetToMax(curUid, roleTag) {
      var p0 = getPetByUid(curUid);
      if (!p0 || !isPetEnhanceUnlocked(g, p0)) return "not_unlocked";
      var curName = getPetDisplayName(g, p0);
      var localStart = Number(p0.enhanceLv || 0);
      addLog("魔兽强化[" + roleTag + "]：开始强化【" + curName + "】(uid=" + curUid + ")，当前 Lv." + localStart + " → 目标 Lv." + maxLv, "info");
      orePackExhausted = false;
      oreFailed = {};
      for (var step = 0; step < 5000 && dailyTaskStillAlive(token); step++) {
        if(cfg.stopFourBrilliant25!==false&&fourBrilliantGoal().has4)maxLv=25;
        if(cfg.stopFourBrilliant25!==false&&fourBrilliantGoal().enhanceDone)return "maxed";
        var pet = getPetByUid(curUid);
        if (!pet || !isPetEnhanceUnlocked(g, pet)) return "missing";
        var curLv = Number(pet.enhanceLv || 0);
        if (Number(pet.failEnhanceLv || 0) > 0 && cfg.autoBacktrack) {
          try {
            addLog("魔兽步骤4[回溯]：【" + curName + "】检测到 failEnhanceLv=" + pet.failEnhanceLv + "，自动放弃回溯继续强化", "info");
            pm.sendBacktrack(curUid, true);
            await sleep(280);
            pet = getPetByUid(curUid);
            if (!pet) return "missing";
            curLv = Number(pet.enhanceLv || 0);
          } catch (e) {}
        }
        // 强化到 20 级时，若有多余超凡自动觉醒（1星→2星→3星→璀璨）；若场上狗粮不够但背包有余蛋/碎片，先补开蛋凑狗粮再觉醒
        if (curLv >= 20 && cfg.autoAwake && Number((wcMap[pet.id] || {}).quality) < 9) {
          var aw = await tryAwakeBases(curUid, false);
          if (aw <= 0) {
            var remEggOrShard = (Number(ob.getItemCountById(301000003)) || 0) +
              (Number(ob.getItemCountById(301000002)) || 0) +
              (Number(ob.getItemCountById(301000001)) || 0) +
              (Number(ob.getItemCountById(302000008)) || 0) +
              Math.floor((Number(ob.getItemCountById(303000001)) || 0) / 5);
            if (remEggOrShard > 0 || cfg.buyPackEgg || cfg.buyDiamondEgg) {
              addLog("魔兽步骤4[满20补狗粮-" + roleTag + "]：【" + curName + "】已+20但狗粮不足，自动开蛋/合成凑觉醒狗粮（余蛋/箱=" + remEggOrShard + "）", "info");
              await runPetEggPipeline(true, curUid);
              aw = await tryAwakeBases(curUid, false);
            }
          }
          if (aw > 0) {
            pet = getPetByUid(curUid);
            if (!pet) return "missing";
            curName = getPetDisplayName(g, pet);
            curLv = Number(pet.enhanceLv || 0);
            addLog("魔兽步骤4[满20联动觉醒-" + roleTag + "]：已升阶为【" + curName + "】(Lv." + curLv + ")，继续强化", "success");
            await handleExpSpirits(false);
            orePackExhausted = false;
            continue;
          }
        }
        if (curLv >= maxLv) {
          enhanceStop = roleTag + "强化已达目标 +" + curLv;
          addLog("魔兽强化[" + roleTag + "]：【" + curName + "】已达目标等级 Lv." + curLv + "！", "success");
          return "maxed";
        }
        var enhCfg = typeof pm.getKnightsWarcraftEnhanceConfig === "function"
          ? pm.getKnightsWarcraftEnhanceConfig(pet, curLv) : null;
        var costs = (enhCfg && Array.isArray(enhCfg.cost)) ? enhCfg.cost : [];
        if (!enhCfg || !costs.length) {
          enhanceStop = roleTag + "已达品阶上限 +" + curLv;
          addLog("魔兽强化[" + roleTag + "]：【" + curName + "】已达当前品阶最高强化（Lv." + curLv + "）", "success");
          return "cap";
        }
        var enoughMain = costs.every(function (c) {
          return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0);
        });
        var addItemId = 0;
        var mat = enhCfg.material;
        var needSuper = (mat && !Array.isArray(mat)) ? Number(mat["304000002"] || 0) : 0;
        var haveSuper = Number(ob.getItemCountById(304000002)) || 0;
        var needSuperShort = needSuper > 0 && cfg.useSuperOre && haveSuper < needSuper;
        var needBuyOre = !enoughMain || needSuperShort;
        if (needBuyOre && cfg.buyEnhanceOrePack !== false && !orePackExhausted) {
          var buyOrderDefs = needSuperShort
            ? PET_ENHANCE_ORE_PACK_DEFS.filter(function (d) { return d.hasSuper; })
            : PET_ENHANCE_ORE_PACK_DEFS.filter(function (d) { return !d.hasSuper; }).concat(PET_ENHANCE_ORE_PACK_DEFS.filter(function (d) { return d.hasSuper; }));
          var oRes = await buyNextConfiguredPack(g, buyOrderDefs, orePlans, oreUsed, oreFailed, "魔兽强化买矿",
            needSuperShort ? ("极品魔能矿不足(需" + needSuper + "/有" + haveSuper + ")") : "普通魔能矿不足");
          if (oRes.ok) {
            orePacksBought += oRes.qty;
            continue;
          } else {
            orePackExhausted = true;
          }
        }
        if (!enoughMain) {
          enhanceStop = "魔能矿不足(" + roleTag + " +" + curLv + "/" + maxLv + ")";
          addLog("魔兽强化[" + roleTag + "]：魔能矿不足，停止强化（当前【" + curName + "】Lv." + curLv + "，共强化 " + attempts + " 次" + (orePacksBought ? ("，购矿包 " + orePacksBought + " 份") : "") + "）", "info");
          return "no_ore";
        }
        if (needSuper > 0 && cfg.useSuperOre) {
          haveSuper = Number(ob.getItemCountById(304000002)) || 0;
          if (haveSuper < needSuper) {
            enhanceStop = "极品魔能矿不足(" + roleTag + " +" + curLv + "/" + maxLv + ")";
            addLog("魔兽强化[" + roleTag + "]：极品魔能矿不足（需 " + needSuper + "，现有 " + haveSuper + "），停止强化避免裸强掉级（当前 Lv." + curLv + "）", "warn");
            return "no_super";
          }
          addItemId = 304000002;
        }
        try {
          pm.sendUpgrade(curUid, addItemId);
          attempts++;
          updateDailyRowBadge("pet_auto_enhance", roleTag + " " + curName + " Lv." + curLv + " (×" + attempts + ")", "#ffd27a");
        } catch (e) {
          enhanceStop = "强化异常：" + errorText(e);
          addLog("魔兽强化异常：" + errorText(e), "warn");
          return "error";
        }
        await sleep(320);
        var postPet = getPetByUid(curUid);
        var newLv = postPet ? Number(postPet.enhanceLv || 0) : curLv;
        var mainCostCnt = costs[0] ? Number(costs[0].count || 0) : 0;
        var statusStr = newLv > curLv ? ("成功 Lv." + curLv + "→Lv." + newLv)
          : (newLv < curLv ? ("掉级 Lv." + curLv + "→Lv." + newLv) : ("未升 Lv." + curLv));
        addLog("魔兽步骤4[" + roleTag + "强化第" + attempts + "次]：【" + curName + "】" + statusStr +
          "（魔能矿×" + mainCostCnt + (addItemId === 304000002 ? (" + 极品矿×" + needSuper) : "") + "）",
          newLv > curLv ? "success" : "info");
      }
      return "stopped";
    }

    // 4a. 先强化满出战魔兽
    var mainRes = await enhanceSinglePetToMax(petUid, "出战");
    if(!inventoryPass&&fourBrilliantGoal().ready)await runPetEggPipeline(false);
    if(stopForFourBrilliant())return;

    // 4b. 无论出战魔兽是强满/封顶还是暂时缺高阶矿(如缺极品矿)，都继续尝试对其他 璀璨/助战底子 执行觉醒升阶与强化（优先璀璨，且单只缺矿不中断其余低级璀璨强化）
    if (mainRes !== "stopped" && dailyTaskStillAlive(token)) {
      await tryAwakeBases(petUid, false);
      var stAssist = splitBasesAndFodders();
      var assistMap = {};
      var assistBases = [];
      var pushAssistCand = function (b) {
        if (!b || Number(b.uid) <= 0 || Number(b.uid) === petUid || b.inBag) return;
        if (assistMap[b.uid]) return;
        assistMap[b.uid] = true;
        assistBases.push(b);
      };
      // 先收录当前助战位魔兽（petAssistList 存的是 uid 数字）+ 全部已解锁璀璨魔兽 + 其余底子
      if (Array.isArray(pm.petAssistList)) {
        pm.petAssistList.forEach(function (ap) {
          var aUid = (ap && typeof ap === "object") ? Number(ap.uid || 0) : Number(ap || 0);
          if (aUid > 0) pushAssistCand(getPetByUid(aUid));
        });
      }
      (pm.petList || []).forEach(function (p) {
        var wc = p && wcMap[p.id];
        if (wc && Number(wc.type) === 1 && Number(wc.quality) >= 9) pushAssistCand(p);
      });
      stAssist.bases.forEach(pushAssistCand);
      assistBases.sort(function (a, b) {
        var wa = wcMap[a.id] || {}, wb = wcMap[b.id] || {};
        var aa = (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(a.uid)) ? 1 : 0;
        var ba = (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(b.uid)) ? 1 : 0;
        return (Number(wb.quality || 0) - Number(wa.quality || 0)) ||
          (ba - aa) ||
          (Number(wb.star || 0) - Number(wa.star || 0)) ||
          (Number(b.enhanceLv || 0) - Number(a.enhanceLv || 0));
      });
      if (assistBases.length) {
        addLog("魔兽步骤4b[助战/璀璨强化升阶]：出战结果=" + mainRes + "，开始按璀璨优先依次检查 " + assistBases.length + " 只魔兽觉醒与强化", "success");
        for (var abi = 0; abi < assistBases.length && dailyTaskStillAlive(token); abi++) {
          var abPet = getPetByUid(assistBases[abi].uid);
          if (!abPet) continue;
          if (!isPetEnhanceUnlocked(g, abPet) && cfg.autoAwake) {
            await tryAwakeBases(Number(abPet.uid), false);
            abPet = getPetByUid(assistBases[abi].uid);
          }
          if (!abPet || !isPetEnhanceUnlocked(g, abPet)) continue;
          if (Number(abPet.enhanceLv || 0) >= maxLv) continue;
          var aRes = await enhanceSinglePetToMax(Number(abPet.uid), "助战#" + (abi + 1));
          if(!inventoryPass&&fourBrilliantGoal().ready)await runPetEggPipeline(false);
          if(stopForFourBrilliant())return;
          if (aRes === "stopped") break;
        }
      }
    }

    var endPet = getPetByUid(petUid);
    if (endPet) {
      addLog("魔兽强化汇总：【" + getPetDisplayName(g, endPet) + "】强化 Lv." + startLv + " → Lv." + Number(endPet.enhanceLv || 0) +
        "（总强化 " + attempts + " 次，觉醒 " + totalAwakened + " 次）", "success");
    }

    // 5~6. 强化完成后再次收尾：魔晶技能进阶 + 魔晶被动升级 + 魔兽吞噬
    var eqBattleUid = Number(pm.petSlot && pm.petSlot.uid) || petUid || 0;
    await runPetSkillAndSwallow(eqBattleUid, "强化后");

    // 7. 除出战魔兽外，自动将最强的 3 只底子挂上助战位（若助战位占着更低阶魔兽则先替换掉，确保 3/3）
    if (typeof pm.sendAssist === "function") {
      var assistLimit = Number((g.Config && g.Config.KnightsWarcraftBaseConfig && g.Config.KnightsWarcraftBaseConfig.assistCount) || 3);
      var stFinal = splitBasesAndFodders();
      var assistCandidates = stFinal.bases.filter(function (b) {
        return b && Number(b.uid) > 0 && Number(b.uid) !== eqBattleUid && !b.inBag;
      });
      assistCandidates.sort(function (a, b) {
        var wa = wcMap[a.id] || {}, wb = wcMap[b.id] || {};
        return (Number(wb.quality || 0) - Number(wa.quality || 0)) ||
          (Number(wb.star || 0) - Number(wa.star || 0)) ||
          (Number(b.enhanceLv || 0) - Number(a.enhanceLv || 0)) ||
          (Number(b.lv || 0) - Number(a.lv || 0));
      });
      var wantTop = assistCandidates.slice(0, assistLimit);
      var wantSet = {};
      wantTop.forEach(function (b) { wantSet[Number(b.uid)] = true; });
      // 先卸下不在 top3 里的旧助战，腾出位置给新进阶的高阶魔兽
      var existingAssists = Array.isArray(pm.petAssistList) ? pm.petAssistList.slice() : [];
      for (var ei = 0; ei < existingAssists.length && dailyTaskStillAlive(token); ei++) {
        var oldUid = Number(existingAssists[ei] && (existingAssists[ei].uid || existingAssists[ei]));
        if (oldUid > 0 && !wantSet[oldUid]) {
          try { pm.sendAssist(oldUid); await sleep(260); } catch (e) {}
        }
      }
      var assistAdded = 0;
      for (var ai = 0; ai < wantTop.length && dailyTaskStillAlive(token); ai++) {
        var curAssists = Array.isArray(pm.petAssistList) ? pm.petAssistList.length : 0;
        if (curAssists >= assistLimit) break;
        var ab = wantTop[ai];
        if (typeof pm.checkIsAssist === "function" && pm.checkIsAssist(ab.uid)) continue;
        try {
          pm.sendAssist(ab.uid);
          assistAdded++;
          addLog("魔兽步骤7[自动助战]：已将底子【" + getPetDisplayName(g, ab) + "】放入助战位", "success");
          await sleep(260);
        } catch (e) {}
      }
    }
    var leftEggNow = (Number(ob.getItemCountById(301000003)) || 0) + (Number(ob.getItemCountById(301000002)) || 0) + (Number(ob.getItemCountById(301000001)) || 0);
    var leftOreNow = Number(ob.getItemCountById(304000002)) || 0;
    var finalPet = getPetByUid(petUid);
    var finalLimit = getPetLevelLimit(g, finalPet);
    var finalEnhance = Number(finalPet && finalPet.enhanceLv || 0);
    var finalLevel = Number(finalPet && finalPet.lv || 0);
    var petGoalDone = finalEnhance >= maxLv && finalLevel >= finalLimit;
    setDailyStopReason("pet_auto_enhance", "停：等级 " + finalLevel + "/" + finalLimit + "，强化 +" + finalEnhance + "/" + maxLv +
      (petGoalDone ? "（已达目标）" : "；" + (enhanceStop || "本轮结束，目标未完成")) + "；余蛋" + leftEggNow + "/极品矿" + leftOreNow,
      petGoalDone ? "#a8df9b" : "#ffd27a");
  }

  // 辅助：读取卡池奖励品质（完全对齐原生助手 poolRewardQuality：7=红, 6=橙/黄）
  function getPoolRewardQuality(p, g, isWarlord) {
    if (!p || !g || !g.Config) return 0;
    var ic = g.Config.KnightsItemConfig && g.Config.KnightsItemConfig[p.id];
    if (ic && Number(ic.quality) > 0) return Number(ic.quality);
    if (!isWarlord) {
      var rc = g.Config.RarityConfig && g.Config.RarityConfig[p.id];
      return rc ? (Number(rc.quality) || 0) : 0;
    }
    var lib = g.Config.WarlordDrawLibraryConfig || {};
    var qs = Object.keys(lib);
    for (var i = 0; i < qs.length; i++) {
      if (lib[qs[i]] && lib[qs[i]][p.id]) return Number(qs[i]) || 0;
    }
    return 0;
  }

  var recruitPowerCaps = {warlordWan:0,rarityWan:0,petMainLv:500,petAssistLv:300,einherjarMode:"red_or_color"};
  try{var savedCaps=JSON.parse(window.localStorage.getItem("yd_starter_recruit_power_caps")||"{}");recruitPowerCaps.fastChest=savedCaps.fastChest===true;recruitPowerCaps.warlordWan=Math.max(0,Number(savedCaps.warlordWan)||0);recruitPowerCaps.rarityWan=Math.max(0,Number(savedCaps.rarityWan)||0);if(Number(savedCaps.petMainLv)>0)recruitPowerCaps.petMainLv=Math.min(1000,Math.max(1,Number(savedCaps.petMainLv)));if(Number(savedCaps.petAssistLv)>0)recruitPowerCaps.petAssistLv=Math.min(1000,Math.max(1,Number(savedCaps.petAssistLv)));if(["red_or_color","all_color","all_color_atk"].indexOf(savedCaps.einherjarMode)>=0)recruitPowerCaps.einherjarMode=savedCaps.einherjarMode;}catch(e){}
  function recruitCapReached(g,type,stage) {
    var wan=Number(recruitPowerCaps[type+"Wan"])||0;
    if(wan<=0)return false;
    var metrics=collectAccountDetailedMetrics(g),power=Number(metrics[type==="warlord"?"warlordPower":"rarityPower"])||0;
    if(power<wan*10000)return false;
    var name=type==="warlord"?"群雄":"秘宝",id=type==="warlord"?"warlord_auto_recruit":"rarity_auto_recruit";
    var message=name+"战力已达上限："+(power/10000).toFixed(1)+"万 / "+wan+"万，停止招募、培养与补给";
    setDailyStopReason(id,message,"#a8df9b");setDailyStopReason(type==="warlord"?"warlord_auto_train":"rarity_auto_train",message,"#a8df9b");
    var noticeKey=type+":"+wan+":"+(stage||"recruit");
    if(recruitCapReached.lastNotice!==noticeKey){addLog(message,"success");recruitCapReached.lastNotice=noticeKey;}return true;
  }

  // E3: 群雄招募（参考助手品质筛选：无目标时首抽普通令后免费放弃 + 阵营1.5:1.5:1.5:1 + 指定将优先 + 耗钻 + 限时礼包×10）
  async function runWarlordAutoRecruit(g, token) {
    var wm = g && g.WarlordModel;
    var ob = g && g.OpenBoxModel;
    var base = g && g.Config && g.Config.WarlordBaseConfig;
    var tokCfgMap = (g && g.Config && g.Config.WarlordTokenRefreshConfig) || {};
    var itemsCfg = (g && g.Config && g.Config.KnightsItemConfig) || {};
    var selectCfg = (g && g.Config && g.Config.KnightsUseItemSelectConfig) || {};
    if (!wm || !ob || !base) {
      addLog("群雄招募：群雄模块未就绪", "warn");
      return;
    }
    if (typeof ob.isSystemOpen === "function" && !ob.isSystemOpen(71, false)) {
      addLog("群雄招募：群雄系统尚未解锁", "warn");
      return;
    }
    if(recruitCapReached(g,"warlord"))return;
    var cfg = Object.assign({
      minQuality: 7, allowDiamond: true, maxDiamond: 500000, buyLimitPack: true, packBatch: 10, maxPackBatches: 20,
      useCampSelectBox: true, priorityHeroes: ["吕布", "司马懿", "周瑜", "诸葛亮"]
    }, loadDailyAdvCfg().e3 || {});
    var minQuality = Number(cfg.minQuality) || 0;
    var warlordCfgMap = (g && g.Config && g.Config.WarlordConfig) || {};
    var priorityHeroes = Array.isArray(cfg.priorityHeroes) && cfg.priorityHeroes.length
      ? cfg.priorityHeroes : ["吕布", "司马懿", "周瑜", "诸葛亮"];

    function getWarlordNameByPoolOrId(wid) {
      var idNum = Number(wid) || 0;
      var c = warlordCfgMap[idNum] || warlordCfgMap[idNum % 1000000];
      return c ? translatedText(c.name, String(idNum)) : String(idNum);
    }

    function getHeroPriorityRank(wid) {
      var nm = getWarlordNameByPoolOrId(wid);
      for (var i = 0; i < priorityHeroes.length; i++) {
        var kw = String(priorityHeroes[i] || "").trim();
        if (kw && nm.indexOf(kw) >= 0) return i;
      }
      return 9999;
    }

    function pickBestHeroFromIds(idList) {
      if (!Array.isArray(idList) || !idList.length) return 0;
      var bestId = Number(idList[0]) || 0;
      var bestRank = getHeroPriorityRank(bestId);
      for (var i = 1; i < idList.length; i++) {
        var r = getHeroPriorityRank(idList[i]);
        if (r < bestRank) {
          bestRank = r;
          bestId = Number(idList[i]) || 0;
        }
      }
      return bestId;
    }

    // 扫描背包中的指定武将刷新令自选箱（useType === 5 且奖励包含 type===4 指定刷新令）
    function findHeroTokenSelectBox() {
      var keys = Object.keys(itemsCfg);
      for (var i = 0; i < keys.length; i++) {
        var it = itemsCfg[keys[i]];
        if (!it || Number(it.useType) !== 5) continue;
        var cnt = Number(ob.getItemCountById(it.id)) || 0;
        if (cnt <= 0) continue;
        var sRow = selectCfg[it.useArg];
        var rewards = (sRow && Array.isArray(sRow.rewards)) ? sRow.rewards : [];
        if (!rewards.length) continue;
        var bestIdx = -1;
        var bestRank = 99999;
        var isHeroTokBox = false;
        for (var r = 0; r < rewards.length; r++) {
          var tc = tokCfgMap[Number(rewards[r].id)];
          if (tc && Number(tc.type) === 4 && Array.isArray(tc.warlordId) && tc.warlordId.length) {
            isHeroTokBox = true;
            var bestH = pickBestHeroFromIds(tc.warlordId);
            var rk = getHeroPriorityRank(bestH);
            if (rk < bestRank) {
              bestRank = rk;
              bestIdx = r;
            }
          }
        }
        if (isHeroTokBox && bestIdx >= 0) {
          return { itemId: Number(it.id), name: translatedText(it.name, String(it.id)), selIdx: bestIdx };
        }
      }
      return null;
    }
    var CAMP_NAMES = { 1: "魏", 2: "蜀", 3: "吴", 4: "群" };
    var CAMP_WEIGHTS = { 1: 1.5, 2: 1.5, 3: 1.5, 4: 1.0 };

    function getLowestRatioCamp() {
      var bestCamp = 1;
      var bestRatio = Infinity;
      var parts = [];
      for (var c = 1; c <= 4; c++) {
        var sc = typeof wm.getWarlordlistFilterScore === "function" ? Number(wm.getWarlordlistFilterScore(c) || 0) : 0;
        var ratio = sc / CAMP_WEIGHTS[c];
        parts.push(CAMP_NAMES[c] + ":" + sc + "(" + ratio.toFixed(1) + ")");
        if (ratio < bestRatio) {
          bestRatio = ratio;
          bestCamp = c;
        }
      }
      return { camp: bestCamp, summary: parts.join(" / ") };
    }

    // 扫描背包中的阵营自选刷新令箱子（useType === 5 且奖励包含 4 阵营刷新令）
    function findCampSelectBox() {
      var keys = Object.keys(itemsCfg);
      for (var i = 0; i < keys.length; i++) {
        var it = itemsCfg[keys[i]];
        if (!it || Number(it.useType) !== 5) continue;
        var cnt = Number(ob.getItemCountById(it.id)) || 0;
        if (cnt <= 0) continue;
        var sRow = selectCfg[it.useArg];
        var rewards = (sRow && Array.isArray(sRow.rewards)) ? sRow.rewards : [];
        if (rewards.length < 4) continue;
        var campMap = {};
        for (var r = 0; r < rewards.length; r++) {
          var rid = Number(rewards[r].id);
          var tc = tokCfgMap[rid];
          if (tc && Array.isArray(tc.camp) && tc.camp.length === 1 && tc.camp[0] >= 1 && tc.camp[0] <= 4) {
            campMap[tc.camp[0]] = r;
          }
        }
        if (campMap[1] !== undefined && campMap[2] !== undefined && campMap[3] !== undefined && campMap[4] !== undefined) {
          return { itemId: Number(it.id), name: translatedText(it.name, String(it.id)), campMap: campMap, count: cnt };
        }
      }
      return null;
    }

    // 查找背包里可用的群雄刷新令（支持 type===4 指定武将刷新令优先选配置武将，以及 type===3 阵营刷新令）
    function findBagRefreshToken(preferCamp) {
      var cands = [];
      Object.keys(tokCfgMap).forEach(function (k) {
        var tc = tokCfgMap[k];
        if (!tc) return;
        var id = Number(tc.id || k);
        var cnt = Number(ob.getItemCountById(id)) || 0;
        if (cnt <= 0) return;
        var tType = Number(tc.type);
        if (tType !== 3 && tType !== 4) return;
        var camp = (Array.isArray(tc.camp) && tc.camp.length) ? Number(tc.camp[0]) : 0;
        var q = (Array.isArray(tc.quality) && tc.quality.length) ? Number(tc.quality[0]) : 0;
        var selectId = 0;
        var heroRank = 9999;
        if (tType === 4) {
          selectId = pickBestHeroFromIds(tc.warlordId || []);
          if (!selectId) return;
          heroRank = getHeroPriorityRank(selectId);
        }
        cands.push({ id: id, type: tType, camp: camp, quality: q, selectId: selectId, heroRank: heroRank });
      });
      if (!cands.length) return null;
      cands.sort(function (a, b) {
        var aSpec = (a.type === 4 && a.heroRank < 9999) ? 0 : 1;
        var bSpec = (b.type === 4 && b.heroRank < 9999) ? 0 : 1;
        if (aSpec !== bSpec) return aSpec - bSpec;
        if (a.type === 4 && b.type === 4 && a.heroRank !== b.heroRank) return a.heroRank - b.heroRank;
        var ap = a.camp === preferCamp ? 0 : 1;
        var bp = b.camp === preferCamp ? 0 : 1;
        if (ap !== bp) return ap - bp;
        return b.quality - a.quality;
      });
      return cands[0];
    }

    var packBatch = Math.max(1, Number(cfg.packBatch) || 10);
    var maxBatches = Math.max(0, Number(cfg.maxPackBatches) || 20);
    var batchesBought = 0;
    var packDisabled = false;
    var diaSpent = 0;
    var maxDia = Math.max(0, Number(cfg.maxDiamond) || 0);
    var drawTotal = 0;
    var boxOpened = 0;

    var warlordDefs = getWarlordPackDefs(g);
    var warlordPlans = buildPackPlans(warlordDefs, cfg.packPlans);
    var warlordUsed = {};
    var warlordFailed = {};

    async function tryBuyWarlordPack(reason) {
      if(recruitCapReached(g,"warlord"))return false;
      if (!cfg.buyLimitPack || packDisabled) return false;
      var r = await buyNextConfiguredPack(g, warlordDefs, warlordPlans, warlordUsed, warlordFailed, "群雄招募", reason);
      if (r.ok) {
        batchesBought++;
        return true;
      }
      packDisabled = true;
      addLog("群雄招募：已勾选的群雄礼包均未触发或已达限购/设定次数，本轮不再购包，改用已有道具/钻石继续", "info");
      return false;
    }

    for (var step = 0; step < 600 && dailyTaskStillAlive(token); step++) {
      if(step>0&&step%10===0&&specialistState&&specialistState.running&&Number(recruitPowerCaps.warlordWan)>0)await runWarlordAutoTrain(g,token);
      if(recruitCapReached(g,"warlord"))return;
      var pool = wm.warlordPoolData;
      if (!pool || !Array.isArray(pool.pool) || !pool.pool.length) {
        addLog("群雄招募：卡池数据尚未同步，请先打开一次群雄界面", "warn");
        break;
      }
      var available = pool.pool.filter(function (p) { return Number(p.status) !== 1; });
      var drawnCount = pool.pool.length - available.length;
      var nowMs = (window.GameServer && Number(window.GameServer.serverTimeMilli)) || Date.now();
      var canAbandon = drawnCount >= Math.max(1, Number(base.drawAbandonCount) || 1);
      var canTimedFree = Number(pool.lastRefreshTime) > 0 && Number(base.refreshTime) > 0 &&
        nowMs >= Number(pool.lastRefreshTime) + Number(base.refreshTime);

      // 参考助手品质过滤：若配置了只抽红(7)/只抽红橙(6)，且池内剩余项均未达标：
      // 已抽≥1次或免费刷新就绪 → 立刻免费放弃/刷新；未抽过(drawnCount===0) → 用普通招募令首抽1次后下轮免费放弃
      var needRefresh = !available.length;
      if (!needRefresh && minQuality > 0) {
        var hasTarget = available.some(function (p) { return getPoolRewardQuality(p, g, true) >= minQuality; });
        if (!hasTarget && (canAbandon || canTimedFree)) {
          needRefresh = true;
        }
      }

      if (needRefresh) {
        // 本轮已抽完或无目标放弃，刷新卡池
        var low = getLowestRatioCamp();
        if (cfg.useCampSelectBox) {
          var box = findCampSelectBox();
          if (box) {
            var selIdx = box.campMap[low.camp];
            try {
              await gameRpc(ob, 10025, { index: box.itemId, count: 1, selects: [selIdx] }, 12000);
              boxOpened++;
              addLog("群雄招募：打开【" + box.name + "】→ 选【" + CAMP_NAMES[low.camp] + "】阵营（当前积分 " + low.summary + "）", "success");
              await sleep(260);
            } catch (e) {}
          }
        }
        var hBox = findHeroTokenSelectBox();
        if (hBox) {
          try {
            await gameRpc(ob, 10025, { index: hBox.itemId, count: 1, selects: [hBox.selIdx] }, 12000);
            boxOpened++;
            addLog("群雄招募：打开指定刷新令箱【" + hBox.name + "】→ 优先命中配置武将", "success");
            await sleep(260);
          } catch (e) {}
        }
        var tok = findBagRefreshToken(low.camp);
        if (tok) {
          if (tok.type === 4 && tok.selectId) {
            addLog("群雄招募：使用指定刷新令（" + tok.id + "）→ 指定【" + getWarlordNameByPoolOrId(tok.selectId) + "】", "success");
          }
          wm.sendPoolRefreshRequest(tok.type, tok.id, tok.selectId || 0);
          await sleep(360);
          continue;
        }
        if (canAbandon || canTimedFree) {
          wm.sendPoolRefreshRequest(1, 0, 0);
          await sleep(360);
          continue;
        }
        var refCosts = Array.isArray(base.refreshCost) ? base.refreshCost : [];
        var canRef = refCosts.every(function (c) { return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0); });
        if (!canRef && refCosts.some(function (c) { return Number(c.id) === 15500001; })) {
          if (await tryBuyWarlordPack("刷新卡池缺少高级招募令")) {
            canRef = refCosts.every(function (c) { return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0); });
          }
        }
        if (!canRef) {
          addLog("群雄招募：刷新材料不足，停止招募（本轮共抽 " + drawTotal + " 次）", "info");
          setDailyStopReason("warlord_auto_recruit", "停：刷新令/高级令不足(抽×" + drawTotal + ")", "#ffd27a");
          break;
        }
        wm.sendPoolRefreshRequest(2, 0, 0);
        await sleep(360);
        continue;
      }

      // 抽取当前池子
      var drawCosts = Array.isArray(base.drawCost) ? base.drawCost : [];
      var cost = drawCosts[Math.min(drawnCount, drawCosts.length - 1)];
      var diaCosts = Array.isArray(base.drawDiamondCost) ? base.drawDiamondCost : [];
      var diaCost = diaCosts[Math.min(drawnCount, diaCosts.length - 1)];
      if (!cost) break;

      var haveCost = Number(ob.getItemCountById(cost.id)) || 0;
      if (haveCost < Number(cost.count || 0) && Number(cost.id) === 15500000) {
        // 普通招募令不足时先尝试分解满星群雄+群雄商店换普通招募令
        var exBought = await disbandAndExchangeWarlordShop(g, token);
        if (exBought > 0) haveCost = Number(ob.getItemCountById(cost.id)) || 0;
      }
      if (haveCost < Number(cost.count || 0)) {
        if (Number(cost.id) === 15500001 && await tryBuyWarlordPack("高级招募令不足（需 " + cost.count + "，现有 " + haveCost + "）")) {
          haveCost = Number(ob.getItemCountById(cost.id)) || 0;
        }
      }
      var useDia = false;
      if (haveCost < Number(cost.count || 0)) {
        if (cfg.allowDiamond && diaCost && diaSpent + Number(diaCost.count || 0) <= maxDia) {
          if (Number(ob.getItemCountById(diaCost.id)) < Number(diaCost.count || 0)) {
            await topUpDiamondsWithVoucher(g, "群雄招募", 10);
          }
          if (Number(ob.getItemCountById(diaCost.id)) >= Number(diaCost.count || 0)) {
            useDia = true;
          }
        }
        if (!useDia) {
          addLog("群雄招募：招募令与钻石预算均不足，停止（共抽 " + drawTotal + " 次，购礼包 " + batchesBought + " 批，开阵营箱 " + boxOpened + " 个）", "success");
          break;
        }
      }
      if(recruitCapReached(g,"warlord"))return;
      wm.sendPoolDrawRequest(1);
      drawTotal++;
      if (useDia && diaCost) { diaSpent += Number(diaCost.count || 0); if(specialistState&&specialistState.running)specialistState.diamondSpent=diaSpent; }
      if (drawTotal === 1 || drawTotal % 20 === 0) {
        updateDailyRowBadge("warlord_auto_recruit", "已抽×" + drawTotal + (batchesBought ? (" 礼包" + batchesBought + "批") : ""), "#ffd27a");
      }
      await sleep(320);
    }
    addLog("群雄招募完成：共招募 " + drawTotal + " 次，阵营自选箱 " + boxOpened + " 个，购限时礼包 " + (batchesBought * packBatch) + " 份，耗钻 " + diaSpent, "success");
    if (!dailyBatchState.stopReasons || !dailyBatchState.stopReasons["warlord_auto_recruit"]) {
      setDailyStopReason("warlord_auto_recruit", "停：招募令/钻上限耗尽(抽×" + drawTotal + ")", "#a8df9b");
    }
  }

  // E4: 群雄培养（激活全部武将 + 优先升级/升星吕布、司马懿、周瑜、诸葛亮，再培养其余武将）
  async function runWarlordAutoTrain(g, token) {
    var wm = g && g.WarlordModel;
    var ob = g && g.OpenBoxModel;
    if (!wm || !ob || typeof wm.getWarlordList !== "function") {
      addLog("群雄培养：群雄模块未就绪", "warn");
      return;
    }
    if (typeof ob.isSystemOpen === "function" && !ob.isSystemOpen(71, false)) {
      addLog("群雄培养：群雄系统尚未解锁", "warn");
      return;
    }
    function hasEnough(costs) {
      if (!Array.isArray(costs) || !costs.length) return false;
      return costs.every(function (c) { return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0); });
    }
    function isCoreHero(w) {
      var c = w && (w.Config || w.config);
      var nm = c ? translatedText(c.name, "") : "";
      return /吕布|司马懿|周瑜|诸葛亮/.test(nm);
    }

    if(recruitCapReached(g,"warlord","train"))return;
    var activated = 0;
    var starred = 0;
    var upgraded = 0;
    var YUFU_ID = 15500002; // 传奇玉符
    var e4Cfg = Object.assign({ autoGashaponYufu: true, gashapon648Batch: 10, gashapon648MaxBatches: 5 }, loadDailyAdvCfg().e4 || {});
    var yufuState = { boughtRounds: 0, boughtPacks: 0, draws: 0, exhausted: false };

    function findMissingYufuNeed(wList) {
      var curYufu = Number(ob.getItemCountById(YUFU_ID)) || 0;
      for (var k = 0; k < wList.length; k++) {
        var wk = wList[k];
        var ck = wk && (wk.Config || wk.config);
        if (!ck) continue;
        if (typeof wk.IsMaxStar === "function" && wk.IsMaxStar()) continue;
        if (typeof wk.IsCanStarUp !== "function" || !wk.IsCanStarUp()) continue;
        if (Array.isArray(ck.starUpTask) && ck.starUpTask.length) continue;
        var costs = typeof wk.getStarUpCost === "function" ? wk.getStarUpCost() : null;
        if (!Array.isArray(costs) || !costs.length) continue;
        var yufuReq = 0;
        var otherOk = true;
        for (var ci = 0; ci < costs.length; ci++) {
          var it = costs[ci];
          if (!it) continue;
          if (Number(it.id) === YUFU_ID) {
            yufuReq += Number(it.count || 0);
          } else if (Number(ob.getItemCountById(it.id)) < Number(it.count || 0)) {
            otherOk = false;
            break;
          }
        }
        if (otherOk && yufuReq > 0 && curYufu < yufuReq) {
          return { warlord: wk, need: yufuReq, have: curYufu };
        }
      }
      return null;
    }

    async function replenishYufuViaGashapon52(needCount) {
      if(recruitCapReached(g,"warlord","supply"))return false;
      if (e4Cfg.autoGashaponYufu === false || yufuState.exhausted) return false;
      var actModel = g.OpenBoxActivityModel;
      if (!actModel) { yufuState.exhausted = true; return false; }
      var act = null;
      try { act = actModel.GetActivityDataByType(52); } catch (e) {}
      if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
        addLog("群雄培养：升阶缺传奇玉符（需 " + needCount + "），但幸运扭蛋（Type 52）当前未开启，跳过补给", "warn");
        yufuState.exhausted = true;
        return false;
      }
      var base = (g.Config && g.Config.KnightsActivityType52BaseConfig && g.Config.KnightsActivityType52BaseConfig[act.id]) || {};
      var costId = Number(base.cost && base.cost.id) || 15400001;
      var costCnt = Number(base.cost && base.cost.count) || 1;
      var freeId = Number(base.freeCost && base.freeCost.id) || 0;
      var beforeYufu = Number(ob.getItemCountById(YUFU_ID)) || 0;

      // 1. 先开背包里已有的扭蛋宝箱
      await openGashapon52Chests(g, token, base);
      var afterPreOpen = Number(ob.getItemCountById(YUFU_ID)) || 0;
      if (afterPreOpen >= needCount) {
        addLog("群雄培养：开启已有扭蛋宝箱后传奇玉符已足够（" + afterPreOpen + "/" + needCount + "），继续升阶", "success");
        return true;
      }

      // 2. 若没有现成扭蛋券，则按配置买 648×N 幸运扭蛋礼包（受上限控制）
      var tickets = Math.floor((Number(ob.getItemCountById(costId)) || 0) / costCnt) + (freeId ? (Number(ob.getItemCountById(freeId)) || 0) : 0);
      if (tickets <= 0) {
        var maxRounds = Math.max(0, Number(e4Cfg.gashapon648MaxBatches) || 0);
        var batch = Math.max(1, Number(e4Cfg.gashapon648Batch) || 10);
        if (maxRounds <= 0 || yufuState.boughtRounds >= maxRounds) {
          addLog("群雄培养：幸运扭蛋 648 补玉符已达配置上限（" + yufuState.boughtRounds + "/" + maxRounds + " 轮），停止购买", "warn");
          yufuState.exhausted = true;
          return false;
        }
        var pack = findActivity648Pack(g, act, "KnightsActivityType52ShopConfig", costId) || { payId: 520007, limit: 9999 };
        var remain = getActivityPackRemain(act, pack);
        if (remain <= 0) {
          addLog("群雄培养：幸运扭蛋 648 礼包已达活动限购上限，停止购买", "warn");
          yufuState.exhausted = true;
          return false;
        }
        var buyQty = Math.min(batch, remain);
        addLog("群雄培养：升阶缺传奇玉符（" + afterPreOpen + "/" + needCount + "），参与幸运扭蛋买 648×" + buyQty + "（第 " + (yufuState.boughtRounds + 1) + "/" + maxRounds + " 轮）", "success");
        updateDailyRowBadge("warlord_auto_train", "扭蛋补玉符: 买648×" + buyQty, "#ffd27a");
        if(recruitCapReached(g,"warlord","supply"))return false;
        var pr = await voucherPayOnce(pack.payId, buyQty, "幸运扭蛋648礼包(补玉符)");
        if (!pr.ok) {
          addLog("群雄培养：购买幸运扭蛋 648 礼包失败：" + (pr.reason || "未知错误"), "error");
          yufuState.exhausted = true;
          return false;
        }
        yufuState.boughtRounds++;
        yufuState.boughtPacks += buyQty;
        await sleep(800);
      }

      // 3. 把当前所有扭蛋券全部扭完
      var drawThisRound = 0;
      for (var dStep = 0; dStep < 600 && dailyTaskStillAlive(token); dStep++) {
        if(recruitCapReached(g,"warlord","supply"))return false;
        act = actModel.GetActivityDataByType(52) || act;
        tickets = Math.floor((Number(ob.getItemCountById(costId)) || 0) / costCnt) + (freeId ? (Number(ob.getItemCountById(freeId)) || 0) : 0);
        if (tickets <= 0) break;
        var pity = Number(act.record || 0) >= Math.max(1, Number(base.basePoint) || 350);
        var mult = pity ? 1 : Math.min(3, tickets);
        await sendActivityRewardAsync(actModel, act.id, act.MODULE_DRAW != null ? act.MODULE_DRAW : 0, mult, 0);
        drawThisRound += mult;
        yufuState.draws += mult;
        if(specialistState.running&&specialistState.type==="warlord"){
          await openGashapon52Chests(g,token,base);
          if(Number(ob.getItemCountById(YUFU_ID))>=needCount)break;
        }
        if (drawThisRound % 15 === 0) {
          updateDailyRowBadge("warlord_auto_train", "扭蛋补玉符(扭" + yufuState.draws + "/购" + yufuState.boughtPacks + "份)", "#ffd27a");
        }
        await sleep(180);
      }

      // 4. 开启全部扭蛋宝箱拿玉符
      var opened = await openGashapon52Chests(g, token, base);
      var afterYufu = Number(ob.getItemCountById(YUFU_ID)) || 0;
      addLog("群雄培养：幸运扭蛋补玉符完成（扭蛋×" + drawThisRound + "，开箱×" + opened + "，传奇玉符 " + beforeYufu + "→" + afterYufu + "，已购 " + yufuState.boughtRounds + "/" + Math.max(0, Number(e4Cfg.gashapon648MaxBatches) || 0) + " 轮）", "success");
      return afterYufu > beforeYufu || afterYufu >= needCount;
    }

    // 1~2. 循环培养：激活 + 升星 + 升级；若群雄招募(E3)仍在并行运行，则等待新碎片继续培养+分解换令，直到 E3 结束且无剩余可培养项
    var waitNoticeLogged = false;
    for (var round = 0; round < 1200 && dailyTaskStillAlive(token); round++) {
      if(recruitCapReached(g,"warlord","train"))return;
      var did = false;
      // 激活可激活武将
      var list0 = wm.getWarlordList() || [];
      for (var i = 0; i < list0.length && dailyTaskStillAlive(token); i++) {
        var w0 = list0[i];
        var c0 = w0 && (w0.Config || w0.config);
        if (!c0 || Number(w0.uid) > 0) continue;
        var canAct = false;
        if (Number(c0.activateType) === 1) canAct = hasEnough(c0.activateCost);
        else if (Number(c0.activateType) === 2) {
          var tk = ob.getTask && ob.getTask(8, c0.activateTask);
          canAct = !!tk && Number(tk.status) === 10;
        }
        if (canAct) {
          if(recruitCapReached(g,"warlord","train"))return;
          await artifactDailyNative(wm,"sendWarlordActive",[w0.id],13400);
          activated++;
          did = true;
          await sleep(240);
        }
      }
      if (!window.__ydWarlordSkipUids || window.__ydWarlordSkipTok !== token) { window.__ydWarlordSkipUids = {}; window.__ydWarlordSkipTok = token; }
      var skipUids = window.__ydWarlordSkipUids;
      async function safeWarlordStep(method, uid, tag, snapFn) {
        var beforeSnap = snapFn();
        for (var att = 1; att <= 2 && dailyTaskStillAlive(token); att++) {
          try {
            await artifactDailyNative(wm, method, [uid], tag, { timeoutMs: 12000 });
            return true;
          } catch (err) {
            await sleep(600);
            if (snapFn() !== beforeSnap) return true;
            var msg = errorText(err);
            if (/action_rate_limited/i.test(msg)) { await sleep(1800); continue; }
            if (att === 1 && /等待.*未确认|超时|timeout/i.test(msg)) {
              addLog("群雄培养：" + method + "(#" + uid + ") 超时，等待状态核对后重试（1/2）", "warn");
              await sleep(1000);
              if (snapFn() !== beforeSnap) return true;
              continue;
            }
            addLog("群雄培养：跳过异常武将 #" + uid + "（" + method + "：" + msg + "），继续培养其他武将", "warn");
            skipUids[uid] = true;
            return false;
          }
        }
        skipUids[uid] = true;
        return false;
      }
      var list = (wm.getWarlordList() || []).filter(function (w) { return w && Number(w.uid) > 0 && !skipUids[w.uid]; });
      list.sort(function (a, b) {
        return (Number(b.quality) || 0) - (Number(a.quality) || 0) || (Number(a.id) - Number(b.id));
      });
      for (var j = 0; j < list.length && dailyTaskStillAlive(token); j++) {
        var w = list[j];
        var c = w.Config || w.config;
        if (!c) continue;
        // 优先升星
        if (typeof w.IsMaxStar === "function" && !w.IsMaxStar() && typeof w.IsCanStarUp === "function" && w.IsCanStarUp()) {
          var canStar = false;
          if (Array.isArray(c.starUpTask) && c.starUpTask.length) {
            var stk = ob.getTask && ob.getTask(8, c.starUpTask[w.star]);
            canStar = !!stk && Number(stk.status) === 10;
          } else if (typeof w.getStarUpCost === "function") {
            canStar = hasEnough(w.getStarUpCost());
          }
          if (canStar) {
            if(recruitCapReached(g,"warlord","train"))return;
            var okS = await safeWarlordStep("sendWarlordStarUp", w.uid, 13402, function(){ return Number(w.star||0)+":"+Number(w.lv||w.level||0); });
            if (okS) { starred++; did = true; await sleep(150); }
            break;
          }
        }
        // 其次升级
        if (typeof w.IsLimitMaxLevel === "function" && !w.IsLimitMaxLevel() && typeof w.getLevelUpCost === "function") {
          if (hasEnough(w.getLevelUpCost())) {
            if(recruitCapReached(g,"warlord","train"))return;
            var okU = await safeWarlordStep("sendWarlordUpgrade", w.uid, 13401, function(){ return Number(w.star||0)+":"+Number(w.lv||w.level||0); });
            if (okU) { upgraded++; did = true; await sleep(120); }
            break;
          }
        }
      }
      if (did) {
        waitNoticeLogged = false;
        if ((activated + starred + upgraded) % 10 === 0) {
          updateDailyRowBadge("warlord_auto_train", "激活" + activated + " 升星" + starred + " 升级" + upgraded, "#ffd27a");
        }
        continue;
      }
      // 当前无直接可培养项：先检查是否仅缺「传奇玉符(15500002)」卡住升阶，若是则走幸运扭蛋买648×N扭蛋开箱补玉符
      var yufuNeed = findMissingYufuNeed(list);
      if (yufuNeed && e4Cfg.autoGashaponYufu !== false && !yufuState.exhausted) {
        var gotYufu = await replenishYufuViaGashapon52(yufuNeed.need);
        if (gotYufu) {
          waitNoticeLogged = false;
          continue;
        }
      }
      // 当前无碎片可培养：顺手分解溢满碎片换普通令反哺招募
      await disbandAndExchangeWarlordShop(g, token);
      if (dailyBatchState.runningFlags && dailyBatchState.runningFlags["warlord_auto_recruit"]) {
        if (!waitNoticeLogged) {
          waitNoticeLogged = true;
          updateDailyRowBadge("warlord_auto_train", "跟抽待新碎片(升星" + starred + ")", "#9fd8ff");
        }
        await sleep(1500);
        continue;
      }
      break;
    }
    addLog("群雄培养完成：激活 " + activated + " 名，升星 " + starred + " 次，升级 " + upgraded + " 次" + (yufuState.boughtPacks > 0 ? ("，扭蛋补玉符购648×" + yufuState.boughtPacks) : ""), "success");
    await disbandAndExchangeWarlordShop(g, token);
    setDailyStopReason("warlord_auto_train", "停：无可用碎片/玉符(活" + activated + " 星" + starred + " 级" + upgraded + (yufuState.boughtPacks > 0 ? (" 补包" + yufuState.boughtPacks) : "") + ")", "#a8df9b");
  }

  // 辅助：群雄满星多余碎片自动分解 + 群雄商店优先换普通招募令（10001 半价限100 → 10000 无限）
  async function disbandAndExchangeWarlordShop(g, token) {
    if(recruitCapReached(g,"warlord","supply"))return 0;
    var wm = g && g.WarlordModel;
    var ob = g && g.OpenBoxModel;
    var sgTbl = (g && g.Config && g.Config.KnightsShopGoodsConfig) || {};
    if (!wm || !ob) return 0;
    // 1. 分解全部满星多余群雄碎片（Rpc 13407）
    try {
      if (typeof wm.getExWarlordCostItem === "function" && typeof wm.sendDisbandRequest === "function") {
        var exList = wm.getExWarlordCostItem() || [];
        var costList = exList.filter(function (e) { return e && Number(e.id) > 0 && Number(e.count) > 0; })
          .map(function (e) { return { id: Number(e.id), count: Number(e.count) }; });
        if (costList.length) {
          wm.sendDisbandRequest(costList);
          addLog("群雄分解：自动分解 " + costList.length + " 种满星多余群雄碎片", "success");
          await sleep(420);
        }
      }
    } catch (e) {}
    // 2. 群雄商店（货币 15500003）：优先换普通招募令（10001:5币限100 → 10000:10币无限）
    var totalBought = 0;
    var targets = [
      { gid: 10001, unitCost: 5, label: "普通招募令(半价)" },
      { gid: 10000, unitCost: 10, label: "普通招募令(无限)" }
    ];
    for (var i = 0; i < targets.length && dailyTaskStillAlive(token); i++) {
      var t = targets[i];
      var sg = sgTbl[t.gid];
      if (!sg) continue;
      var costId = (Array.isArray(sg.costId) && sg.costId[0]) || 15500003;
      var unitCost = (Array.isArray(sg.costCount) && Number(sg.costCount[0])) || t.unitCost;
      var lim = Number(sg.limit);
      for (var loop = 0; loop < 30 && dailyTaskStillAlive(token); loop++) {
        var have = Number(ob.getItemCountById(costId)) || 0;
        var canBuy = Math.floor(have / unitCost);
        if (canBuy <= 0) break;
        var remain = lim > 0 ? Math.max(0, lim - (Number(ob.getBuyItemCount(t.gid)) || 0)) : 9999;
        var qty = Math.min(canBuy, remain, 999);
        if (qty <= 0) break;
        try {
          ob.sendBuyGoods(t.gid, qty);
          totalBought += qty;
          addLog("群雄商店兑换：" + t.label + " ×" + qty + "（消耗 " + (qty * unitCost) + " 币）", "success");
          await sleep(320);
        } catch (e) { break; }
      }
    }
    return totalBought;
  }

  // E5: 秘宝招募（允许耗钻 + 缺高级寻宝令买限时礼包×10）
  async function runRarityAutoRecruit(g, token) {
    var rm = g && g.RarityModel;
    var ob = g && g.OpenBoxModel;
    var base = g && g.Config && g.Config.RarityBaseConfig;
    if (!rm || !ob || !base) {
      addLog("秘宝招募：秘宝模块未就绪", "warn");
      return;
    }
    if (typeof ob.isSystemOpen === "function" && !ob.isSystemOpen(98, false)) {
      addLog("秘宝招募：秘宝系统尚未解锁", "warn");
      return;
    }
    if(recruitCapReached(g,"rarity"))return;
    var cfg = Object.assign({
      poolId: 101, minQuality: 7, allowDiamond: true, maxDiamond: 500000, buyLimitPack: true, packBatch: 10, maxPackBatches: 20
    }, loadDailyAdvCfg().e5 || {});
    var minQuality = Number(cfg.minQuality) || 0;
    var selectedPool = Number(cfg.poolId) === 102 ? 102 : 101;
    var drawCosts = Array.isArray(base.drawCost) ? base.drawCost : [];
    var advTokenId = (drawCosts[1] && Number(drawCosts[1].id)) || (drawCosts[0] && Number(drawCosts[0].id)) || 0;
    var packBatch = Math.max(1, Number(cfg.packBatch) || 10);
    var maxBatches = Math.max(0, Number(cfg.maxPackBatches) || 20);
    var batchesBought = 0;
    var packDisabled = false;
    var diaSpent = 0;
    var maxDia = Math.max(0, Number(cfg.maxDiamond) || 0);
    var drawTotal = 0;

    var rarityDefs = getRarityPackDefs(g);
    var rarityPlans = buildPackPlans(rarityDefs, cfg.packPlans);
    var rarityUsed = {};
    var rarityFailed = {};

    async function tryBuyRarityPack(reason) {
      if(recruitCapReached(g,"rarity"))return false;
      if (!cfg.buyLimitPack || packDisabled) return false;
      var r = await buyNextConfiguredPack(g, rarityDefs, rarityPlans, rarityUsed, rarityFailed, "秘宝招募", reason);
      if (r.ok) {
        batchesBought++;
        return true;
      }
      // 兜底：若存在动态触发的秘宝限时弹窗礼包也顺便买
      var livePackId = advTokenId ? findLimitPackPayIdForItem(g, advTokenId, []) : 0;
      if (livePackId && batchesBought < maxBatches) {
        addLog("秘宝招募：" + reason + "，购买已触发秘宝限时礼包（payId=" + livePackId + "）×" + packBatch, "success");
        var res = await voucherPayOnce(livePackId, packBatch, "秘宝限时礼包");
        if (res.ok) {
          batchesBought++;
          await sleep(450);
          return true;
        }
      }
      packDisabled = true;
      addLog("秘宝招募：已勾选的秘宝礼包均已买完或无已触发限时礼包，本轮不再购包，改用已有道具/钻石继续", "info");
      return false;
    }

    for (var step = 0; step < 600 && dailyTaskStillAlive(token); step++) {
      if(step>0&&step%10===0&&specialistState&&specialistState.running&&Number(recruitPowerCaps.rarityWan)>0)await runRarityAutoTrain(g,token);
      if(recruitCapReached(g,"rarity"))return;
      var rawPool = typeof rm.getPoolData === "function" ? rm.getPoolData(selectedPool) : null;
      var pool = rawPool && (rawPool.poolData || rawPool);
      if (!pool || !Array.isArray(pool.pool) || !pool.pool.length) {
        addLog("秘宝招募：秘宝卡池(" + selectedPool + ")数据未同步，请先打开一次秘宝界面", "warn");
        break;
      }
      var available = pool.pool.filter(function (p) { return Number(p.status) !== 1; });
      var drawnCount = Number(pool.drawCount) || (pool.pool.length - available.length);
      var nowMs = (window.GameServer && Number(window.GameServer.serverTimeMilli)) || Date.now();
      var canAbandon = drawnCount >= Math.max(1, Number(base.drawAbandonCount) || 1);
      var canTimedFree = Number(pool.lastRefreshTime) > 0 && Number(base.refreshTime) > 0 &&
        nowMs >= Number(pool.lastRefreshTime) + Number(base.refreshTime);

      // 参考助手品质过滤：无目标且已抽≥1次或免费刷新就绪 → 免费放弃刷新；未抽过则用普通令首抽1次后下轮免费放弃
      var needRefresh = !available.length;
      if (!needRefresh && minQuality > 0) {
        var hasTarget = available.some(function (p) { return getPoolRewardQuality(p, g, false) >= minQuality; });
        if (!hasTarget && (canAbandon || canTimedFree)) {
          needRefresh = true;
        }
      }

      if (needRefresh) {
        var refFn = rm.sendPoolRefreshRequest || rm.sendRefresh;
        if (!refFn) break;
        if (canAbandon || canTimedFree) {
          refFn.call(rm, 1, 0, 0, pool.poolId);
          await sleep(360);
          continue;
        }
        var refCosts = Array.isArray(base.refreshCost) ? base.refreshCost : [];
        var canRef = refCosts.every(function (c) { return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0); });
        if (!canRef && advTokenId && refCosts.some(function (c) { return Number(c.id) === advTokenId; })) {
          if (await tryBuyRarityPack("刷新卡池缺少高级寻宝令")) {
            canRef = refCosts.every(function (c) { return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0); });
          }
        }
        if (!canRef) {
          addLog("秘宝招募：刷新材料不足，停止（共招募 " + drawTotal + " 次）", "info");
          setDailyStopReason("rarity_auto_recruit", "停：刷新令/高级令不足(抽×" + drawTotal + ")", "#ffd27a");
          break;
        }
        refFn.call(rm, 2, 0, 0, pool.poolId);
        await sleep(360);
        continue;
      }

      var cost = drawCosts[Math.min(drawnCount, drawCosts.length - 1)];
      var diaCosts = Array.isArray(base.drawDiamondCost) ? base.drawDiamondCost : [];
      var diaCost = diaCosts[drawnCount] || diaCosts[Math.min(drawnCount, diaCosts.length - 1)];
      if (!cost) break;

      var haveCost = Number(ob.getItemCountById(cost.id)) || 0;
      if (haveCost < Number(cost.count || 0) && Number(cost.id) === 16100003) {
        // 普通寻宝令不足时先尝试分解满星秘宝+秘宝商店换普通寻宝令
        var exRBought = await disbandAndExchangeRarityShop(g, token);
        if (exRBought > 0) haveCost = Number(ob.getItemCountById(cost.id)) || 0;
      }
      if (haveCost < Number(cost.count || 0) && advTokenId && Number(cost.id) === advTokenId) {
        if (await tryBuyRarityPack("高级寻宝令不足（需 " + cost.count + "，现有 " + haveCost + "）")) {
          haveCost = Number(ob.getItemCountById(cost.id)) || 0;
        }
      }
      var useDia = false;
      if (haveCost < Number(cost.count || 0)) {
        if (cfg.allowDiamond && diaCost && diaSpent + Number(diaCost.count || 0) <= maxDia) {
          if (Number(ob.getItemCountById(diaCost.id)) < Number(diaCost.count || 0)) {
            await topUpDiamondsWithVoucher(g, "秘宝招募", 10);
          }
          if (Number(ob.getItemCountById(diaCost.id)) >= Number(diaCost.count || 0)) {
            useDia = true;
          }
        }
        if (!useDia) {
          addLog("秘宝招募：寻宝令与钻石预算均不足，停止（共抽 " + drawTotal + " 次，购礼包 " + batchesBought + " 批）", "success");
          break;
        }
      }
      if(recruitCapReached(g,"rarity"))return;
      var drawFn = rm.sendPoolDrawRequest || rm.sendDraw;
      if (!drawFn) break;
      drawFn.call(rm, pool.poolId, 1);
      drawTotal++;
      if (useDia && diaCost) { diaSpent += Number(diaCost.count || 0); if(specialistState&&specialistState.running)specialistState.diamondSpent=diaSpent; }
      if (drawTotal === 1 || drawTotal % 20 === 0) {
        updateDailyRowBadge("rarity_auto_recruit", "已抽×" + drawTotal + (batchesBought ? (" 礼包" + batchesBought + "批") : ""), "#ffd27a");
      }
      await sleep(320);
    }
    addLog("秘宝招募完成（卡池 " + selectedPool + "）：共招募 " + drawTotal + " 次，购限时礼包 " + (batchesBought * packBatch) + " 份，耗钻 " + diaSpent, "success");
    if (!dailyBatchState.stopReasons || !dailyBatchState.stopReasons["rarity_auto_recruit"]) {
      setDailyStopReason("rarity_auto_recruit", "停：寻宝令/钻上限耗尽(抽×" + drawTotal + ")", "#a8df9b");
    }
  }

  // E6: 秘宝培养（激活 + 升星 + 升级，高品质优先）
  async function runRarityAutoTrain(g, token) {
    var rm = g && g.RarityModel;
    var ob = g && g.OpenBoxModel;
    if (!rm || !ob || !rm.rarityDataMap) {
      addLog("秘宝培养：秘宝模块未就绪", "warn");
      return;
    }
    if (typeof ob.isSystemOpen === "function" && !ob.isSystemOpen(98, false)) {
      addLog("秘宝培养：秘宝系统尚未解锁", "warn");
      return;
    }
    function enoughCostList(list) {
      if (!Array.isArray(list) || !list.length) return false;
      return list.every(function (c) { return Number(ob.getItemCountById(c.costId || c.id)) >= Number(c.costCount || c.count || 0); });
    }
    if(recruitCapReached(g,"rarity","train"))return;
    var activated = 0;
    var starred = 0;
    var upgraded = 0;
    var fnAct = rm.sendActiveRequest || rm.sendActive;
    var fnStar = rm.sendStarUpRequest || rm.sendStarUp;
    var fnUp = rm.sendUpgradeRequest || rm.sendUpgrade;

    var waitNoticeLoggedR = false;
    for (var round = 0; round < 1200 && dailyTaskStillAlive(token); round++) {
      if(recruitCapReached(g,"rarity","train"))return;
      var rows = Object.keys(rm.rarityDataMap || {}).map(function (k) { return rm.rarityDataMap[k]; })
        .filter(Boolean)
        .sort(function (a, b) { return (Number(b.quality) || 0) - (Number(a.quality) || 0) || (Number(a.id) - Number(b.id)); });
      var did = false;
      for (var i = 0; i < rows.length && dailyTaskStillAlive(token); i++) {
        var p = rows[i];
        if (!p.isActive && fnAct && typeof p.getActiveCostDataList === "function" && enoughCostList(p.getActiveCostDataList())) {
          if(recruitCapReached(g,"rarity","train"))return;
          await artifactDailyNative(rm,rm.sendActiveRequest===fnAct?"sendActiveRequest":"sendActive",[p.id],null);
          activated++;
          did = true;
          await sleep(220);
          break;
        }
      }
      if (did) { waitNoticeLoggedR = false; continue; }
      for (var j = 0; j < rows.length && dailyTaskStillAlive(token); j++) {
        var p2 = rows[j];
        if (p2.isActive && fnStar && typeof p2.isMaxStar === "function" && !p2.isMaxStar() &&
          typeof p2.getStarUpCostDataList === "function" && enoughCostList(p2.getStarUpCostDataList())) {
          if(recruitCapReached(g,"rarity","train"))return;
          await artifactDailyNative(rm,rm.sendStarUpRequest===fnStar?"sendStarUpRequest":"sendStarUp",[p2.id],null);
          starred++;
          did = true;
          await sleep(220);
          break;
        }
        if (p2.isActive && fnUp && typeof p2.isMaxLevel === "function" && !p2.isMaxLevel() &&
          typeof p2.getLevelUpCostDataList === "function" && enoughCostList(p2.getLevelUpCostDataList())) {
          if(recruitCapReached(g,"rarity","train"))return;
          await artifactDailyNative(rm,rm.sendUpgradeRequest===fnUp?"sendUpgradeRequest":"sendUpgrade",[p2.id],null);
          upgraded++;
          did = true;
          await sleep(200);
          break;
        }
      }
      if (did) {
        waitNoticeLoggedR = false;
        if ((activated + starred + upgraded) % 10 === 0) {
          updateDailyRowBadge("rarity_auto_train", "激活" + activated + " 升星" + starred + " 升级" + upgraded, "#ffd27a");
        }
        continue;
      }
      await disbandAndExchangeRarityShop(g, token);
      if (dailyBatchState.runningFlags && dailyBatchState.runningFlags["rarity_auto_recruit"]) {
        if (!waitNoticeLoggedR) {
          waitNoticeLoggedR = true;
          updateDailyRowBadge("rarity_auto_train", "跟抽待新碎片(升星" + starred + ")", "#9fd8ff");
        }
        await sleep(1500);
        continue;
      }
      break;
    }
    addLog("秘宝培养完成：激活 " + activated + " 件，升星 " + starred + " 次，升级 " + upgraded + " 次", "success");
    await disbandAndExchangeRarityShop(g, token);
    setDailyStopReason("rarity_auto_train", "停：无可用碎片/材料(活" + activated + " 星" + starred + " 级" + upgraded + ")", "#a8df9b");
  }

  // 辅助：秘宝满星多余碎片自动分解 + 秘宝商店优先换普通寻宝令（11002 半价限100 → 11001 无限）
  async function disbandAndExchangeRarityShop(g, token) {
    if(recruitCapReached(g,"rarity","supply"))return 0;
    var rm = g && g.RarityModel;
    var ob = g && g.OpenBoxModel;
    var sgTbl = (g && g.Config && g.Config.KnightsShopGoodsConfig) || {};
    if (!rm || !ob) return 0;
    // 1. 若存在可分解的满星多余秘宝碎片，自动分解
    try {
      var getEx = rm.getExRarityCostItem || rm.getDisbandCostItem || rm.getOverflowCostItem;
      var sendDis = rm.sendDisbandRequest || rm.sendDecomposeRequest || rm.sendDecompose;
      if (typeof getEx === "function" && typeof sendDis === "function") {
        var exList = getEx.call(rm) || [];
        var costList = exList.filter(function (e) { return e && Number(e.id) > 0 && Number(e.count) > 0; })
          .map(function (e) { return { id: Number(e.id), count: Number(e.count) }; });
        if (costList.length) {
          sendDis.call(rm, costList);
          addLog("秘宝分解：自动分解 " + costList.length + " 种满星多余秘宝碎片", "success");
          await sleep(420);
        }
      }
    } catch (e) {}
    // 检查是否已有任意满星秘宝（秘宝商店开启条件）
    var hasMaxStar = Object.keys(rm.rarityDataMap || {}).some(function (k) {
      var p = rm.rarityDataMap[k];
      return p && p.isActive && typeof p.isMaxStar === "function" && p.isMaxStar();
    });
    if (!hasMaxStar) return 0;
    // 2. 秘宝商店（货币 16100002）：优先换普通寻宝令（11002:8币限100 → 11001:16币无限）
    var totalBought = 0;
    var targets = [
      { gid: 11002, unitCost: 8, label: "普通寻宝令(半价)" },
      { gid: 11001, unitCost: 16, label: "普通寻宝令(无限)" }
    ];
    for (var i = 0; i < targets.length && dailyTaskStillAlive(token); i++) {
      var t = targets[i];
      var sg = sgTbl[t.gid];
      if (!sg) continue;
      var costId = (Array.isArray(sg.costId) && sg.costId[0]) || 16100002;
      var unitCost = (Array.isArray(sg.costCount) && Number(sg.costCount[0])) || t.unitCost;
      var lim = Number(sg.limit);
      for (var loop = 0; loop < 30 && dailyTaskStillAlive(token); loop++) {
        var have = Number(ob.getItemCountById(costId)) || 0;
        var canBuy = Math.floor(have / unitCost);
        if (canBuy <= 0) break;
        var remain = lim > 0 ? Math.max(0, lim - (Number(ob.getBuyItemCount(t.gid)) || 0)) : 9999;
        var qty = Math.min(canBuy, remain, 999);
        if (qty <= 0) break;
        try {
          ob.sendBuyGoods(t.gid, qty);
          totalBought += qty;
          addLog("秘宝商店兑换：" + t.label + " ×" + qty + "（消耗 " + (qty * unitCost) + " 币）", "success");
          await sleep(320);
        } catch (e) { break; }
      }
    }
    return totalBought;
  }

  // E7: 精炼自动化（一键平均精炼 12 部位，消耗至尊神石 14600000，优先冲精炼共鸣阶数）
  async function convertDailyChests(g, alive, report, refine) {
    const ob=g.OpenBoxModel, actor=g.actorModel?.actorID;
    if (!actor || !ob?.Rpc || !ob.getItemCountById) throw Error("角色或宝箱数据未就绪");
    const valid=()=>alive() && window.GameGlobalYDXZ===g && g.actorModel?.actorID===actor && g.OpenBoxModel===ob;
    const idle=()=>!ob.getAutoModel?.()?.isOpen;
    const count=id=>Number(ob.getItemCountById(id));
    if(!valid())return;
    if(!idle())return report("游戏自动开箱正在运行，关闭后再试","warn");
    report("查询今日可转换箱数");
    const q=await gameRpc(ob,10154,{count:0},8000);
    if(!valid())return;
    if(q?.result!==0)throw Error(q?.message||"查询失败，请检查助手功能是否开放");
    if(![q.day,q.used,q.limit,q.available].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error("未读到有效额度");
    report.quota?.(q.used,q.limit);
    const remaining=Math.max(0,Math.min(1000000,q.limit)-q.used);
    if(!remaining)return report("今日额度已用完，已转 "+q.used+" 箱");
    const stock=count(10400000), before=count(14600000);
    if(![stock,before].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error("背包数据未同步");
    const n=Math.min(remaining,stock,q.available);
    if(!n)return report("当前无可转换宝箱，今日剩余额度 "+remaining);
    if(!idle())return report("游戏自动开箱已启动，跳过转换","warn");
    report("今日已转 "+q.used+" 箱，本次转换 "+n+" 箱");
    let receipt;
    try{
      receipt=await gameRpc(ob,10154,{count:n,day:q.day,used:q.used},8000);
    }catch(e){
      throw Error("转换未确认，不重复发送，下次先查额度");
    }
    if(!valid())return;
    if(receipt?.result!==0)throw Error(receipt?.message||"转换未确认");
    if(receipt.day!==q.day || !Number.isSafeInteger(receipt.converted) || receipt.converted<=0 || receipt.converted>n)
      throw Error("转换回执异常，请核对今日额度");
    report.quota?.(q.used+receipt.converted,q.limit);
    const stones=receipt.supremeStones;
    const summary="转换 "+receipt.converted+" 箱"+(Number.isSafeInteger(receipt.experience)?"，经验 +"+receipt.experience:"");
    if(stones===0)return report(summary+"，本次无至尊神石");
    const expected=Number.isSafeInteger(stones)&&stones>0?stones:1;
    for(let i=0;i<=40&&valid();i++){
      const delta=count(14600000)-before;
      if(delta>=expected){
        report(summary+"，至尊神石到账 +"+delta+"，开始平均精炼");
        await refine(valid);
        if(valid())report(summary+"，神石 +"+delta+"，剩余 "+count(14600000));
        return;
      }
      await sleep(200);
    }
    if(valid())throw Error(summary+"，神石到账待确认，跳过本次精炼");
  }
  let dailyConversion=null;
  async function runDailyChestConversion(g,token){
    if(dailyConversion)return dailyConversion;
    const alive=()=>dailyTaskStillAlive(token);
    const report=(msg,level)=>{
      addLog("一键开箱："+msg,level||"info");
      if(typeof token==="string")setDailyStopReason("daily_chest_exchange",msg,level?"#ffd27a":"#a8df9b");
      else setStatus("一键开箱："+msg);
    };
    let quota;
    report.quota=(used,limit)=>{if(limit>0)quota={done:used>=limit,note:used+"/"+limit+" 箱"}};
    if(window.__ydChestExchange)return report("已有一键开箱正在执行","warn");
    const lock=window.__ydChestExchange={};
    dailyConversion=Promise.resolve().then(async()=>{
      const busy=()=>chestRequestRunning||equipRefineState.running||dailyBatchState.runningFlags?.chest_auto_open||dailyBatchState.runningFlags?.equip_auto_refine;
      for(let i=0;i<50&&alive()&&busy();i++)await sleep(100);
      if(!alive())return;
      if(busy())return report("开箱或精炼尚未结束，本轮跳过","warn");
      await convertDailyChests(g,alive,report,valid=>runEquipAutoRefine(g,token,valid));
      return quota;
    });
    try{return await dailyConversion}finally{dailyConversion=null;if(window.__ydChestExchange===lock)delete window.__ydChestExchange}
  }

  async function runEquipAutoRefine(g, token, valid) {
    if (!valid && dailyConversion) await dailyConversion;
    if (!valid && window.__ydChestExchange)return;
    var em = g && g.EquipModel;
    var ob = g && g.OpenBoxModel;
    var refCfgMap = (g && g.Config && g.Config.KnightsRefineConfig) || {};
    if (!em || !ob) {
      addLog("精炼自动化：装备精炼模块未就绪", "warn");
      return;
    }
    var initStone = Number(ob.getItemCountById(14600000)) || 0;
    var startTier = typeof em.getRefineTier === "function" ? Number(em.getRefineTier() || 0) : 0;
    addLog("精炼自动化：当前精炼共鸣 " + startTier + " 阶，至尊神石 " + initStone + " 个，开始平均一键精炼", "info");

    var refined = 0;
    for (var step = 0; step < 3000 && dailyTaskStillAlive(token) && (!valid || valid()); step++) {
      var bestPart = 0;
      var bestLv = 9999;
      var bestSum = Infinity;
      var bestCost = null;

      for (var part = 1; part <= 12; part++) {
        var eq = typeof ob.getEquipByPart === "function" ? ob.getEquipByPart(part) : null;
        if (!eq) continue;
        if (typeof em.checkRefineOpenById === "function" && !em.checkRefineOpenById(eq.id)) continue;
        var lv = typeof em.getLvBySlot === "function" ? Number(em.getLvBySlot(part) || 0) : 0;
        var rCfg = refCfgMap[lv];
        if (!rCfg || !Array.isArray(rCfg.cost) || !rCfg.cost.length) continue;
        var proto = typeof eq.getProtoData === "function" ? eq.getProtoData() : eq;
        var rMap = (proto && proto.refineMap) || {};
        var sum = 0;
        Object.keys(rMap).forEach(function (k) { sum += Number(rMap[k] || 0); });
        if (lv < bestLv || (lv === bestLv && sum < bestSum)) {
          bestLv = lv;
          bestSum = sum;
          bestPart = part;
          bestCost = rCfg.cost;
        }
      }

      if (!bestPart || !bestCost) {
        addLog("精炼自动化：全部已开启精炼部位均已满级！", "success");
        break;
      }
      var enough = bestCost.every(function (c) {
        return Number(ob.getItemCountById(c.id)) >= Number(c.count || 0);
      });
      if (!enough) {
        addLog("精炼自动化：至尊神石不足，停止精炼（剩余 " + Number(ob.getItemCountById(14600000) || 0) + " 个）", "info");
        break;
      }
      try {
        em.sendEquipRefine(bestPart);
        refined++;
        if (refined === 1 || refined % 25 === 0) {
          var curTier = typeof em.getRefineTier === "function" ? Number(em.getRefineTier() || 0) : startTier;
          updateDailyRowBadge("equip_auto_refine", "已精炼×" + refined + " (" + curTier + "阶)", "#ffd27a");
        }
      } catch (e) {
        addLog("精炼自动化异常：" + errorText(e), "warn");
        break;
      }
      await sleep(160);
    }
    var endTier = typeof em.getRefineTier === "function" ? Number(em.getRefineTier() || 0) : startTier;
    var leftStone = Number(ob.getItemCountById(14600000) || 0);
    addLog("精炼自动化完成：共精炼 " + refined + " 次，共鸣 " + startTier + " 阶 → " + endTier + " 阶，剩余至尊神石 " + leftStone, "success");
    setDailyStopReason("equip_auto_refine", "停：至尊神石不足(剩" + leftStone + "，精炼×" + refined + ")", "#a8df9b");
  }

  // E8: 背包全自动开箱（动态识别新ID：资源随机包 + 碎片合成 + 魔兽/魂卡随机包 + 外观/神器/二选一自选箱）
  async function runBackpackAutoOpen(g, token) {
    var ob = g && g.OpenBoxModel;
    var pm = g && g.PetModel;
    var sm = g && g.SoulCardModel;
    var ic = (g && g.Config && g.Config.KnightsItemConfig) || {};
    var sc = (g && g.Config && g.Config.KnightsUseItemSelectConfig) || {};
    var ex = (g && g.Config && g.Config.KnightsUseItemExchangeConfig) || {};
    var lootCfg = (g && g.Config && g.Config.KnightsUseItemLootConfig) || {};
    var gemCfg = (g && g.Config && g.Config.KnightsGemConfig) || {};
    var tokCfg = (g && g.Config && g.Config.WarlordTokenRefreshConfig) || {};
    if (!ob) {
      addLog("背包开箱：OpenBoxModel 未就绪", "warn");
      return;
    }
    var cfg = Object.assign({
      openRandomBags: true, craftShards: true, openPetRandomBags: true, openSoulRandomBags: true,
      openCosmeticSelect: true, cosmeticFallback: "egg", openArtifactSelect: true,
      openSoulSelect: false, dualChoicePref: "warlord", petSelectPref: "pet"
    }, loadDailyAdvCfg().e8 || {});
    var playerLv = typeof ob.getPlayerLv === "function" ? Number(ob.getPlayerLv() || 0) : 999;

    function isGemBox(it, rewards) {
      var nm = translatedText(it && it.name, "");
      if (/宝石/.test(nm)) return true;
      if (Array.isArray(rewards) && rewards.length && rewards.every(function (r) { return !!gemCfg[r.id]; })) return true;
      return false;
    }

    function isWarlordTokenBox(rewards) {
      if (!Array.isArray(rewards) || !rewards.length) return false;
      return rewards.some(function (r) { return !!tokCfg[r.id]; });
    }

    function isPetRelatedItem(it) {
      if (!it) return false;
      var id = Number(it.id);
      if (id >= 302000000 && id <= 303999999) return true;
      return false;
    }

    function isSoulCardBag(it) {
      if (!it) return false;
      var id = Number(it.id);
      if (id >= 102000000 && id <= 103999999) return true;
      return /ui_hk_/i.test(String(it.icon || ""));
    }

    function getSoulCardFreeSlots() {
      try {
        var info = sm && typeof sm.getBaseInfo === "function" ? sm.getBaseInfo() : null;
        var limit = Number(g.Config && g.Config.SoulCardBaseConfig && g.Config.SoulCardBaseConfig.cardCountLimit) || 300;
        var cur = (info && Array.isArray(info.realSoulCards)) ? info.realSoulCards.length : 0;
        return Math.max(0, limit - cur);
      } catch (e) { return 50; }
    }

    function isOwnedCosmeticOrArtifact(itemId) {
      var id = Number(itemId);
      if (Number(ob.getItemCountById(id)) > 0) return true;
      try {
        var skinM = g.OpenBoxEquipmentSkinModel;
        if (skinM && typeof skinM.isHasSkin === "function" && skinM.isHasSkin(id)) return true;
      } catch (e) {}
      try {
        var hm = g.HorseModel;
        if (hm && Array.isArray(hm.horseList) && hm.horseList.some(function (h) { return Number(h.id) === id; })) return true;
      } catch (e) {}
      return false;
    }

    var stat = { rand: 0, shard: 0, petRand: 0, soulRand: 0, sel: 0, skipped: 0 };

    // 多轮扫描（因为开出来的箱子可能套娃出新箱子，如 15310002 -> 103000007）
    for (var pass = 0; pass < 1000 && dailyTaskStillAlive(token); pass++) {
      var passActed = 0;
      var allIds = Object.keys(ic);

      // 1. useType === 1 随机包（资源随机包 / 魔兽随机箱 / 魂卡随机包）
      for (var i = 0; i < allIds.length && dailyTaskStillAlive(token); i++) {
        var it = ic[allIds[i]];
        if (!it || Number(it.useType) !== 1) continue;
        var cnt = Number(ob.getItemCountById(it.id)) || 0;
        if (cnt <= 0) continue;
        if (isGemBox(it, null)) continue;
        var lRow = lootCfg[it.useArg];
        if (lRow && Number(lRow.openLevel || 0) > playerLv) continue;

        var nm = translatedText(it.name, String(it.id));
        if (isPetRelatedItem(it)) {
          if (!cfg.openPetRandomBags || !pm) continue;
          var emptyPet = typeof pm.checkEmptySlotCount === "function" ? Number(pm.checkEmptySlotCount() || 0) : 0;
          if (emptyPet <= 0) continue;
          var openP = Math.min(cnt, emptyPet);
          try {
            await gameRpc(ob, 10025, { index: it.id, count: openP, selects: null }, 15000);
            stat.petRand += openP;
            passActed++;
            addLog("背包开箱[魔兽随机箱]：【" + nm + "】(" + it.id + ") ×" + openP, "success");
            await sleep(260);
          } catch (e) {}
          continue;
        }
        if (isSoulCardBag(it)) {
          if (!cfg.openSoulRandomBags) continue;
          var freeSoul = getSoulCardFreeSlots();
          if (freeSoul <= 0) {
            if (pass === 0) addLog("背包开箱[魂卡随机包]：魂卡背包已满，跳过【" + nm + "】", "warn");
            continue;
          }
          var openS = Math.min(cnt, freeSoul, 50);
          try {
            await gameRpc(ob, 10025, { index: it.id, count: openS, selects: null }, 15000);
            stat.soulRand += openS;
            passActed++;
            addLog("背包开箱[魂卡随机包]：【" + nm + "】(" + it.id + ") ×" + openS, "success");
            await sleep(260);
          } catch (e) {}
          continue;
        }
        if (!cfg.openRandomBags) continue;
        for (var rTry = 0; rTry < 20 && dailyTaskStillAlive(token); rTry++) {
          var curCnt = Number(ob.getItemCountById(it.id)) || 0;
          if (curCnt <= 0) break;
          var batch = Math.min(curCnt, 999);
          try {
            await gameRpc(ob, 10025, { index: it.id, count: batch, selects: null }, 15000);
            stat.rand += batch;
            passActed++;
            if (rTry === 0) addLog("背包开箱[随机包]：【" + nm + "】(" + it.id + ") ×" + curCnt, "success");
            await sleep(220);
          } catch (e) { break; }
        }
      }

      // 2. useType === 10 碎片合成（动态读取 KnightsUseItemExchangeConfig.need）
      if (cfg.craftShards) {
        for (var j = 0; j < allIds.length && dailyTaskStillAlive(token); j++) {
          var sit = ic[allIds[j]];
          if (!sit || Number(sit.useType) !== 10) continue;
          var scnt = Number(ob.getItemCountById(sit.id)) || 0;
          var eRow = ex[sit.useArg];
          var need = Number(eRow && eRow.need) || 0;
          if (need <= 0 || scnt < need) continue;
          var times = Math.floor(scnt / need);
          if (isPetRelatedItem(sit)) {
            if (!pm) continue;
            var ePet = typeof pm.checkEmptySlotCount === "function" ? Number(pm.checkEmptySlotCount() || 0) : 0;
            times = Math.min(times, ePet);
            if (times <= 0) continue;
          }
          var snm = translatedText(sit.name, String(sit.id));
          try {
            await gameRpc(ob, 10025, { index: sit.id, count: times * need, selects: null }, 15000);
            stat.shard += times;
            passActed++;
            addLog("背包开箱[碎片合成]：【" + snm + "】(" + sit.id + ") 消耗 " + (times * need) + " → 合成 ×" + times, "success");
            await sleep(260);
          } catch (e) {}
        }
      }

      // 3. useType === 5 自选箱（按选项特征动态分类，兼容未来新ID）
      for (var k = 0; k < allIds.length && dailyTaskStillAlive(token); k++) {
        var bit = ic[allIds[k]];
        if (!bit || Number(bit.useType) !== 5) continue;
        var bcnt = Number(ob.getItemCountById(bit.id)) || 0;
        if (bcnt <= 0) continue;
        var sRow = sc[bit.useArg];
        var rewards = (sRow && Array.isArray(sRow.rewards)) ? sRow.rewards : [];
        if (!rewards.length) continue;
        // 宝石选择包交给 E1，群雄刷新令箱交给 E3
        if (isGemBox(bit, rewards) || isWarlordTokenBox(rewards)) continue;

        var bnm = translatedText(bit.name, String(bit.id));
        var pickIdx = -1;
        var category = "";

        // 稀有/史诗/传说战魂逐个补图鉴；完美选择包仍交给 D5 合成/魂核策略。
        if (rewards.every(function (reward) {
          var hero = g.Config.EinherjarConfig && g.Config.EinherjarConfig[reward.id];
          return hero && Number(hero.quality) >= 4 && Number(hero.quality) <= 6;
        })) {
          category = "战魂自选包";
          var einherjarInfo = g.EinherjarModel && g.EinherjarModel.einherjarInfo;
          if (!einherjarInfo || !Array.isArray(einherjarInfo.activatedCardIds)) continue;
          var unlockedSouls = einherjarInfo.activatedCardIds.map(Number);
          pickIdx = rewards.findIndex(function (reward) {
            return unlockedSouls.indexOf(Number(reward.id)) < 0;
          });
          if (pickIdx < 0) pickIdx = 0;
        }
        // 3a. 战宠自选包
        else if (rewards.every(function (reward) {
          return !!(g.Config.PartnerConfig && g.Config.PartnerConfig[reward.id]);
        })) {
          category = "战宠自选包";
          var partnerModel = g.PartnerModel;
          if (!partnerModel || !Array.isArray(partnerModel.atlas)) continue;
          var atlas = partnerModel.atlas.map(Number);
          var owned = Object.values(partnerModel._partners || {});
          var bestOwned = Infinity;
          for (var partnerIndex = 0; partnerIndex < rewards.length; partnerIndex++) {
            var partnerId = Number(rewards[partnerIndex].id);
            if (atlas.indexOf(partnerId) < 0) {
              pickIdx = partnerIndex;
              break;
            }
            var ownedCount = owned.filter(function (partner) {
              return Number(partner.id) === partnerId;
            }).length + Number(ob.getItemCountById(partnerId) || 0);
            if (ownedCount < bestOwned) {
              bestOwned = ownedCount;
              pickIdx = partnerIndex;
            }
          }
        } else if (/亲和石/.test(bnm) && rewards.every(function (reward) {
          return /亲和石/.test(translatedText((ic[reward.id] || {}).name, ""));
        })) {
          category = "亲和石自选箱";
          var leastStock = Infinity;
          rewards.forEach(function (reward, index) {
            var stock = Number(ob.getItemCountById(reward.id)) || 0;
            if (stock < leastStock) {
              leastStock = stock;
              pickIdx = index;
            }
          });
        } else if (isPetRelatedItem(bit)) {
          category = "魔兽自选箱";
          if (cfg.petSelectPref === "soulcore") {
            pickIdx = rewards.findIndex(function (r) { return Number(r.id) === 14200000; });
          } else {
            pickIdx = rewards.findIndex(function (r) { return Number(r.id) >= 302000000 && Number(r.id) <= 302999999; });
          }
          if (pickIdx < 0) pickIdx = 0;
        }
        // 3b. 魂卡/群雄二选一箱（如 15310002：103000007 魂卡自选 vs 3000019 群雄红将箱）
        else if (rewards.length === 2 &&
          rewards.some(function (r) { return Number(r.id) === 103000007 || (ic[r.id] && /ui_hk_/i.test(String(ic[r.id].icon || ""))); }) &&
          rewards.some(function (r) { return Number(r.id) >= 3000000 && Number(r.id) <= 3009999; })) {
          category = "魂卡/群雄二选一";
          if (cfg.dualChoicePref === "skip") continue;
          pickIdx = rewards.findIndex(function (r) {
            return cfg.dualChoicePref === "soul"
              ? (Number(r.id) === 103000007 || (ic[r.id] && /ui_hk_/i.test(String(ic[r.id].icon || ""))))
              : (Number(r.id) >= 3000000 && Number(r.id) <= 3009999);
          });
        }
        // 3c. 魂卡自选箱（选项为魂卡 10100xxxx）
        else if (isSoulCardBag(bit)) {
          category = "魂卡自选箱";
          if (!cfg.openSoulSelect) continue;
          if (getSoulCardFreeSlots() <= 0) continue;
          pickIdx = 0;
        }
        // 3d. 神器自选箱（选项含 90000001~90000099）
        else if (rewards.some(function (r) { return Number(r.id) >= 90000001 && Number(r.id) <= 90000099; })) {
          category = "神器自选箱";
          if (!cfg.openArtifactSelect) continue;
          for (var a = 0; a < rewards.length; a++) {
            var aid = Number(rewards[a].id);
            if (aid >= 90000001 && aid <= 90000099 && !isOwnedCosmeticOrArtifact(aid)) {
              pickIdx = a;
              break;
            }
          }
          if (pickIdx < 0) {
            var scIdx = rewards.findIndex(function (r) { return Number(r.id) === 14200000; });
            pickIdx = scIdx >= 0 ? scIdx : 0;
          }
        }
        // 3e. 外观/坐骑/套装自选箱（末尾含 301000003 橙蛋 / 99000023 神谕剑石 / 14200000 魂核）
        else if (rewards.some(function (r) { return Number(r.id) === 301000003 || Number(r.id) === 99000023 || Number(r.id) === 14200000; })) {
          category = "外观/坐骑自选箱";
          if (!cfg.openCosmeticSelect) continue;
          var matIds = { 301000003: true, 99000023: true, 14200000: true };
          for (var c = 0; c < rewards.length; c++) {
            var cid = Number(rewards[c].id);
            if (!matIds[cid] && !isOwnedCosmeticOrArtifact(cid)) {
              pickIdx = c;
              break;
            }
          }
          if (pickIdx < 0) {
            var prefOrder = cfg.cosmeticFallback === "sword"
              ? [99000023, 301000003, 14200000]
              : (cfg.cosmeticFallback === "soulcore" ? [14200000, 301000003, 99000023] : [301000003, 99000023, 14200000]);
            for (var po = 0; po < prefOrder.length && pickIdx < 0; po++) {
              pickIdx = rewards.findIndex(function (r) { return Number(r.id) === prefOrder[po]; });
            }
            if (pickIdx < 0) pickIdx = rewards.length - 1;
          }
        }
        // 3f. 群雄四阵营随机包自选箱（如 3000019：魏/蜀/吴/群，按 1.5:1.5:1.5:1 择低）
        else if (rewards.length === 4 &&
          rewards.every(function (r) {
            var rnm = translatedText((ic[r.id] && ic[r.id].name) || "", "");
            return /魏|蜀|吴|群/.test(rnm);
          })) {
          category = "群雄阵营随机包自选";
          var wm = g.WarlordModel;
          var weights = { 1: 1.5, 2: 1.5, 3: 1.5, 4: 1.0 };
          var bestCamp = 1;
          var bestRatio = Infinity;
          for (var cp = 1; cp <= 4; cp++) {
            var scVal = (wm && typeof wm.getWarlordlistFilterScore === "function") ? Number(wm.getWarlordlistFilterScore(cp) || 0) : 0;
            var rVal = scVal / weights[cp];
            if (rVal < bestRatio) { bestRatio = rVal; bestCamp = cp; }
          }
          var campKey = { 1: "魏", 2: "蜀", 3: "吴", 4: "群" }[bestCamp];
          pickIdx = rewards.findIndex(function (r) {
            return translatedText((ic[r.id] && ic[r.id].name) || "", "").indexOf(campKey) >= 0;
          });
          if (pickIdx < 0) pickIdx = 0;
        }
        // 3g. 活动称号 / 头像框自选箱（末尾含红包 15300044：优先补未拥有称号/头像框，全拥有选红包）
        else if (rewards.some(function (r) { return Number(r.id) === 15300044; })) {
          category = "称号/头像框自选箱";
          if (!cfg.openCosmeticSelect) continue;
          for (var h = 0; h < rewards.length; h++) {
            var hid = Number(rewards[h].id);
            if (hid !== 15300044 && !isOwnedCosmeticOrArtifact(hid)) {
              pickIdx = h;
              break;
            }
          }
          if (pickIdx < 0) {
            pickIdx = rewards.findIndex(function (r) { return Number(r.id) === 15300044; });
          }
        } else {
          // 未知新自选箱：安全跳过并打 error 日志（直接进入报错框，方便一键复制反馈）
          if (pass === 0) {
            stat.skipped++;
            var optPreview = rewards.slice(0, 6).map(function (r, idx) {
              var rit = ic[r.id] || {};
              return idx + ":" + translatedText(rit.name, String(r.id)) + "(" + r.id + ")×" + (r.count || 1);
            }).join(", ");
            addLog("背包开箱[未识别自选箱-已跳过]：【" + bnm + "】(id=" + bit.id + ", useArg=" + bit.useArg + ") ×" + bcnt +
              " | 选项(" + rewards.length + "): " + optPreview, "warn");
          }
          continue;
        }

        if (pickIdx < 0 || !rewards[pickIdx]) continue;
        var chosenR = rewards[pickIdx];
        var chosenName = translatedText((ic[chosenR.id] && ic[chosenR.id].name) || "", String(chosenR.id));
        try {
          // 外观/神器/称号/群雄阵营自选箱逐个开（开完一个后更新拥有状态或阵营积分）
          var singleOpen = category === "战魂自选包" || category === "战宠自选包" || category === "亲和石自选箱" ||
            category === "外观/坐骑自选箱" || category === "神器自选箱" ||
            category === "群雄阵营随机包自选" || (category === "称号/头像框自选箱" && Number(chosenR.id) !== 15300044);
          var openCnt = singleOpen ? 1 : Math.min(bcnt, 999);
          await gameRpc(ob, 10025, { index: bit.id, count: openCnt, selects: [pickIdx] }, 15000);
          stat.sel += openCnt;
          passActed++;
          addLog("背包开箱[" + category + "]：【" + bnm + "】(" + bit.id + ") ×" + openCnt +
            " → 选【" + chosenName + "】×" + (chosenR.count || 1), "success");
          await sleep(260);
        } catch (e) {
          addLog("背包开箱[" + category + "] 异常：" + errorText(e), "warn");
        }
      }
      if (!passActed) break;
    }

    addLog("背包全自动开箱完成：随机包×" + stat.rand + "，碎片合成×" + stat.shard +
      "，魔兽随机箱×" + stat.petRand + "，魂卡随机包×" + stat.soulRand +
      "，自选箱×" + stat.sel + (stat.skipped ? ("，未识别跳过×" + stat.skipped) : ""), "success");
    setDailyStopReason("backpack_auto_open", "停：可开箱已清空" + (stat.skipped ? ("(未识别×" + stat.skipped + ")") : ""), "#a8df9b");
  }

  // 辅助：判断战鹰是否已满级满阶（用于 M4a 决定是否继续购买辉晶宝珠每日礼包）
  function isElfinMaxed(g) {
    try {
      var em = g && g.ElfinModel;
      var rankCfg = g && g.Config && g.Config.KnightsElfRankConfig;
      if (!em || !em.elfinInfo || !rankCfg) return false;
      var curRank = Number(em.elfinInfo.rank || 0);
      var hasNextRank = !!rankCfg[curRank + 1];
      var state = typeof em.getSelfUpgradeState === "function" ? Number(em.getSelfUpgradeState()) : 1;
      return !hasNextRank && state !== 1 && state !== 2;
    } catch (e) { return false; }
  }

  // E9: 试炼主线自动爬塔（底部中间「试炼」按钮 = case 101 chapterinfo，爬塔前换装李寻欢/关重特效，自动领章节通关奖励）
  async function runTrialTowerAutoClimb(g, token) {
    var fm = g && g.CkFightingModel;
    var ob = g && g.OpenBoxModel;
    var advM = g && g.AdventureModel;
    var skinM = g && g.OpenBoxEquipmentSkinModel;
    var chCfgMap = (g && g.Config && g.Config.KnightsChapterConfig) || {};
    if (!fm || typeof fm.sendFight !== "function" || !ob || !advM) {
      addLog("挑战试炼：战斗或试炼模块未就绪", "warn");
      return;
    }
    var ch0 = ob.info && ob.info.raidinfo && ob.info.raidinfo.chapterinfo;
    if (!ch0) {
      addLog("挑战试炼：试炼进度数据未就绪，请先进入主城", "warn");
      return;
    }

    // 爬塔前把重特效幻铠换成「李寻欢」（若未拥有李寻欢则切回默认普通外观，大幅缩短战斗动画）
    if (skinM) {
      try {
        var dressCfg = (g.Config && g.Config.KnightsDressConfig) || {};
        var ic = (g.Config && g.Config.KnightsItemConfig) || {};
        var liCfg = null;
        Object.keys(dressCfg).forEach(function (k) {
          if (liCfg) return;
          var row = dressCfg[k];
          if (!row || !Array.isArray(row.show) || !row.show.length) return;
          var nm = translatedText(row.name || (ic[row.id] && ic[row.id].name) || "", "");
          if (/李寻欢/.test(nm)) {
            var unlocked = Number(ob.getItemCountById(row.id)) > 0 ||
              row.show.every(function (sid) { return !!(ob.unLockSkinMap && ob.unLockSkinMap[sid]); });
            if (unlocked) liCfg = row;
          }
        });
        if (liCfg && typeof skinM.sendWearSkin === "function") {
          for (var si = 0; si < liCfg.show.length; si++) {
            var sid = Number(liCfg.show[si]);
            skinM.sendWearSkin(Math.floor(sid / 10000), sid);
          }
          if (typeof skinM.sendKnightSelectEquipSkin === "function") skinM.sendKnightSelectEquipSkin(1);
          addLog("挑战试炼：已自动换装【李寻欢】减少战斗特效耗时", "success");
          await sleep(300);
        } else if (typeof skinM.sendKnightSelectEquipSkin === "function") {
          skinM.sendKnightSelectEquipSkin(0);
          addLog("挑战试炼：已关闭幻铠特效（切回普通外观）减少战斗耗时", "info");
          await sleep(260);
        }
      } catch (e) {}
    }

    function curKey() {
      var c = ob.info && ob.info.raidinfo && ob.info.raidinfo.chapterinfo;
      return c ? (Number(c.chapter) * 1000 + Number(c.level)) : 0;
    }
    var startStr = ch0.chapter + "-" + ch0.level;
    var climbed = 0;
    var fails = 0;
    var rateLimitHits = 0;
    var lastFightAt = 0;
    addLog("挑战试炼自动爬塔开始：当前 " + startStr, "info");

    for (var step = 0; step < 50000 && dailyTaskStillAlive(token); step++) {
      // 1. 有可领章节通关奖励时先领取
      try {
        var rew = typeof advM.getChapterRewardsData === "function" ? advM.getChapterRewardsData() : null;
        if (rew && rew.show && typeof advM.SendChapterGetReward === "function") {
          advM.SendChapterGetReward(rew.chapter);
          addLog("挑战试炼：领取第 " + rew.chapter + " 章通关奖励", "success");
          await sleep(650);
        }
      } catch (e) {}

      var ch = ob.info && ob.info.raidinfo && ob.info.raidinfo.chapterinfo;
      if (!ch || !chCfgMap[ch.chapter]) {
        addLog("挑战试炼：已通关当前全部试炼章节（" + (ch ? (ch.chapter + "-" + ch.level) : "满") + "）！", "success");
        break;
      }
      var advData = typeof advM.getNowAdventureData === "function" ? advM.getNowAdventureData(ch.chapter, ch.level) : null;
      var stageId = chCfgMap[ch.chapter].contain && chCfgMap[ch.chapter].contain[Number(ch.level) - 1];
      var monsterId = (advData && (advData.monsterId || advData.enemyId || advData.monster)) || stageId || 0;
      if (!monsterId) {
        addLog("挑战试炼：未读取到 " + ch.chapter + "-" + ch.level + " 怪物配置，停止爬塔", "warn");
        break;
      }
      // 控制连续出战最小间隔，避免服务端触发 action_rate_limited
      var sinceLast = Date.now() - lastFightAt;
      if (lastFightAt > 0 && sinceLast < 1800) {
        await sleep(1800 - sinceLast);
      }
      if (!dailyTaskStillAlive(token)) break;

      var enemyModel = createWildBossEnemyModel(g, monsterId);
      var beforeKey = curKey();
      lastFightAt = Date.now();
      var fightResult = await new Promise(function (resolve) {
        var settled = false;
        function finish(val) {
          if (settled) return;
          settled = true;
          clearInterval(poll);
          clearTimeout(timer);
          resolve(val);
        }
        function isRateLimitedPayload(obj) {
          if (!obj) return false;
          var txt = typeof obj === "string" ? obj : (String(obj.result || "") + " " + String(obj.msg || obj.message || obj.error || ""));
          return /action_rate_limited|rate_limit|频繁|太快/i.test(txt);
        }
        var timer = setTimeout(function () { finish("timeout"); }, 35000);
        var poll = setInterval(function () {
          if (!dailyTaskStillAlive(token)) { finish("stop"); return; }
          if (curKey() > beforeKey) finish("win");
        }, 400);
        try {
          fm.sendFight(101, String(monsterId), enemyModel, 0, false,
            function (reply) {
              if (isRateLimitedPayload(reply)) { finish("rate_limited"); return; }
              setTimeout(function () {
                if (curKey() > beforeKey || (reply && reply.win)) finish("win");
                else if (isRateLimitedPayload(reply)) finish("rate_limited");
                else finish(reply && reply.result ? ("err:" + reply.result) : "defeat");
              }, 700);
            },
            function (err) {
              if (isRateLimitedPayload(err)) finish("rate_limited");
              else finish("fail");
            });
        } catch (e) {
          finish(isRateLimitedPayload(e && e.message) ? "rate_limited" : "error");
        }
      });
      await sleep(1100);
      var afterKey = curKey();
      if (afterKey > beforeKey) {
        climbed++;
        fails = 0;
        rateLimitHits = 0;
        var nc = ob.info.raidinfo.chapterinfo;
        updateDailyRowBadge("trial_tower_climb", nc.chapter + "-" + nc.level + " (+" + climbed + ")", "#ffd27a");
        if (climbed === 1 || climbed % 5 === 0) {
          addLog("挑战试炼：已推进至 " + nc.chapter + "-" + nc.level + "（本轮 +" + climbed + " 关）", "success");
        }
      } else if (fightResult === "rate_limited") {
        rateLimitHits++;
        var waitMs = Math.min(8000, 3200 + rateLimitHits * 1500);
        addLog("挑战试炼：触发频率限制(action_rate_limited)，退避等待 " + (waitMs / 1000).toFixed(1) + " 秒后重试 " + ch.chapter + "-" + ch.level, "warn");
        await sleep(waitMs);
        lastFightAt = Date.now();
        continue;
      } else {
        fails++;
        rateLimitHits = 0;
        if (fails >= 2 || fightResult === "stop") {
          addLog("挑战试炼：" + ch.chapter + "-" + ch.level + " 未通过（" + fightResult + "，连败 " + fails + " 次），停止爬塔（共推进 " + climbed + " 关）", "info");
          setDailyStopReason("trial_tower_climb", "停：卡关" + ch.chapter + "-" + ch.level + "(" + fightResult + "，+" + climbed + "关)", "#ffd27a");
          break;
        }
        await sleep(1200);
      }
    }
    var endCh = ob.info && ob.info.raidinfo && ob.info.raidinfo.chapterinfo;
    addLog("挑战试炼自动爬塔完成：" + startStr + " → " + (endCh ? (endCh.chapter + "-" + endCh.level) : startStr) + "（共推进 " + climbed + " 关）", "success");
    if (!dailyBatchState.stopReasons || !dailyBatchState.stopReasons["trial_tower_climb"]) {
      setDailyStopReason("trial_tower_climb", "停：已至" + (endCh ? (endCh.chapter + "-" + endCh.level) : startStr) + "(+" + climbed + "关)", "#a8df9b");
    }
  }

  // E12: 每类只选最高品阶的一只，猪 3-9，兔/狗/猫 3-3。
  async function runPartnerPigAuto(g, token) {
    var pm = g && g.PartnerModel;
    var ob = g && g.OpenBoxModel;
    var pCfg = (g && g.Config && g.Config.PartnerConfig) || {};
    var feedCfg = (g && g.Config && g.Config.PartnerFeedConfig) || {};
    var baseCfg = (g && g.Config && g.Config.PartnerBaseConfig) || {};
    var lvCfg = (g && g.Config && g.Config.PartnerLevelConfig) || {};
    if (!pm || !ob || !pm.partners) {
      addLog("战宠培养：PartnerModel 未就绪", "warn");
      setDailyStopReason("partner_pig_auto", "停：战宠模块未就绪", "#ffd27a");
      return;
    }
    var e12Cfg = Object.assign({
      buyFruitPack: true,
      trainAssistsTo31: true,
      packPlans: null
    }, loadDailyAdvCfg().e12 || {});
    var fruitPlans = buildPackPlans(PARTNER_FRUIT_PACK_DEFS, e12Cfg.packPlans);
    var fruitUsed = {};
    var fruitFailed = {};
    var fruitPacksBought = 0;
    var TYPE_NAMES_P = { 1: "猪", 2: "兔", 3: "狗", 4: "猫" };

    function reachedStage(p, targetLayer) {
      var c = p && pCfg[p.id];
      if (!c) return false;
      var quality = Number(c.quality || 0), star = Number(c.star || 0);
      return quality > 8 || (quality === 8 && (star > 3 || (star === 3 && Number(p.elementLayer || 0) >= targetLayer)));
    }
    function isElemEvolve(p) {
      var c = p && pCfg[p.id];
      if (!c) return false;
      var th = Array.isArray(baseCfg.elementEvolve) && baseCfg.elementEvolve.length >= 2 ? baseCfg.elementEvolve : [7, 2];
      return Number(c.quality || 0) > th[0] || (Number(c.quality || 0) === th[0] && Number(c.star || 0) >= th[1]);
    }
    function stageLabel(p) {
      var c = (p && pCfg[p.id]) || {};
      var sp = TYPE_NAMES_P[Number(c.type)] || ("类" + (c.type || 0));
      var qNames = { 3: "蓝", 4: "紫", 5: "黄", 6: "橙", 7: "红", 8: "神赐" };
      var qTxt = qNames[Number(c.quality || 0)] || ("Q" + (c.quality || 0));
      var starTxt = Number(c.star || 0) + "星";
      var layerTxt = Number(p && p.elementLayer || 0) > 0 ? ("-" + p.elementLayer + "层") : "";
      return sp + "·" + qTxt + starTxt + layerTxt + " Lv." + Number(p && p.lv || 1);
    }

    function pickBestOfType(typeNum) {
      var arr = Object.keys(pm.partners).map(function (k) { return pm.partners[k]; }).filter(function (p) {
        var c = p && pCfg[p.id];
        return p && c && Number(c.type) === typeNum;
      });
      if (!arr.length) return null;
      arr.sort(function (a, b) {
        var ca = pCfg[a.id] || {}, cb = pCfg[b.id] || {};
        return (Number(cb.quality || 0) - Number(ca.quality || 0)) ||
          (Number(cb.star || 0) - Number(ca.star || 0)) ||
          (Number(b.elementLayer || 0) - Number(a.elementLayer || 0)) ||
          (Number(b.lv || 0) - Number(a.lv || 0)) ||
          (Number(b.growth || 0) - Number(a.growth || 0)) || (Number(a.uid) - Number(b.uid));
      });
      return arr[0];
    }

    // 1. 自动布阵：猪(type=1)放主战位 0，其余 3 品种(兔2/狗3/猫4)放助战位 1/2/3
    var mainPig = pickBestOfType(1);
    var assistTargets = [];
    [2, 3, 4].forEach(function (tp) {
      var best = pickBestOfType(tp);
      if (best) assistTargets.push(best);
    });
    if (!mainPig && !assistTargets.length) {
      addLog("战宠培养：当前未拥有任何战宠，跳过", "info");
      setDailyStopReason("partner_pig_auto", "停：未拥有战宠", "#ffd27a");
      return;
    }
    if (typeof pm.requestOutboundParnter === "function") {
      try {
        if (mainPig && Number(pm.outbounds && pm.outbounds[0]) !== Number(mainPig.uid)) {
          pm.requestOutboundParnter(mainPig.uid, 0);
          addLog("战宠布阵：已将【" + stageLabel(mainPig) + "】设为主战宠（槽位 0）", "success");
          await sleep(260);
        }
        if (e12Cfg.trainAssistsTo31 !== false) {
          for (var ai = 0; ai < assistTargets.length && ai < 3; ai++) {
            var ap = assistTargets[ai];
            var slotPos = ai + 1;
            if (Number(pm.outbounds && pm.outbounds[slotPos]) !== Number(ap.uid)) {
              pm.requestOutboundParnter(ap.uid, slotPos);
              addLog("战宠布阵：已将【" + stageLabel(ap) + "】设为助战位 " + slotPos, "success");
              await sleep(260);
            }
          }
        }
      } catch (e) {}
    }

    var allFruitIds = Object.keys(feedCfg).map(Number).filter(function (id) {
      return id > 0 && Number(feedCfg[id] && feedCfg[id].growth || 0) > 0;
    }).sort(function (a, b) {
      return (Number(feedCfg[b].growth || 0) - Number(feedCfg[a].growth || 0)) || (a - b);
    });

    var fedTotal = 0;
    var evolveTotal = 0;
    var fruitPackExhausted = false;

    function updatePartnerFromResp(uid, respPartner) {
      if (!respPartner || !pm._partners) return;
      try {
        var oldP = pm._partners[uid];
        if (oldP && typeof oldP.constructor === "function" && oldP.constructor !== Object) {
          pm._partners[uid] = new oldP.constructor(respPartner);
        } else {
          pm._partners[uid] = Object.assign(oldP || {}, respPartner);
        }
      } catch (e) {}
    }

    async function trainOnePartnerTo(targetUid, targetLayer, goalLabel) {
      var rlHits = 0;
      var p0 = pm.getPartner ? pm.getPartner(targetUid) : pm.partners[targetUid];
      if (!p0) return "missing";
      if (reachedStage(p0, targetLayer)) {
        addLog("战宠培养：【" + stageLabel(p0) + "】已达目标 " + goalLabel + "，跳过", "success");
        return "reached";
      }
      addLog("战宠培养开始：【" + stageLabel(p0) + "】(uid=" + targetUid + ") → 目标 " + goalLabel, "info");

      for (var step = 0; step < 25000 && dailyTaskStillAlive(token); step++) {
        var p = pm.getPartner ? pm.getPartner(targetUid) : pm.partners[targetUid];
        var c = p && pCfg[p.id];
        if (!p || !c) return "missing";
        if (reachedStage(p, targetLayer)) {
          addLog("战宠培养：【" + stageLabel(p) + "】已达成目标 " + goalLabel + "！", "success");
          return "reached";
        }
        // 1. 待确认变异技能 p.temp
        if (p.temp && Number(p.temp.type) > 0) {
          var unlockArr = Array.isArray(baseCfg.mutationUnlock) ? baseCfg.mutationUnlock : [3, 4, 5, 6, 7, 7, 8, 8];
          var maxSlots = unlockArr.filter(function (q) { return Number(c.quality || 0) >= Number(q); }).length;
          var mList = Array.isArray(p.mutationList) ? p.mutationList : [];
          var hasDup = mList.some(function (m) { return m && Number(m.type) === Number(p.temp.type); });
          var chooseIdx = (!hasDup && mList.length < maxSlots) ? mList.length : -1;
          try {
            var mRes = await gameRpc(pm, 13203, { uid: targetUid, index: chooseIdx, candidateType: Number(p.temp.type) }, 10000);
            if (mRes && mRes.partner) updatePartnerFromResp(targetUid, mRes.partner);
            await sleep(160);
            continue;
          } catch (e) {
            if (/action_rate_limited/i.test(errorText(e))) { await sleep(2500); continue; }
            return "error";
          }
        }
        // 2. 查果子
        var pickedFruit = 0;
        for (var fi = 0; fi < allFruitIds.length; fi++) {
          if (Number(ob.getItemCountById(allFruitIds[fi])) > 0) {
            pickedFruit = allFruitIds[fi];
            break;
          }
        }
        // 3. 若成长值满则进阶（无果子且已达最低门槛也进阶）
        var fullGrowth = Number(c.growthValue || 0) > 0 && Number(p.growth || 0) >= Number(c.growthValue);
        var minGrowth = Number(c.growthLimit || 0) > 0 && Number(p.growth || 0) >= Number(c.growthLimit);
        if (fullGrowth || (!pickedFruit && minGrowth)) {
          var useElem = isElemEvolve(p);
          try {
            var eRes = await gameRpc(pm, useElem ? 13206 : 13201, useElem ? { uid: targetUid, items: [] } : { uid: targetUid }, 12000);
            if (eRes && !eRes.result && eRes.partner) {
              updatePartnerFromResp(targetUid, eRes.partner);
              evolveTotal++;
              rlHits = 0;
              var np = pm.getPartner ? pm.getPartner(targetUid) : pm.partners[targetUid];
              addLog("战宠进阶成功 → " + stageLabel(np) + "（目标 " + goalLabel + "）", "success");
              updateDailyRowBadge("partner_pig_auto", stageLabel(np), "#ffd27a");
              await sleep(300);
              continue;
            } else {
              var eTxt = eRes ? String(eRes.result || eRes.msg || "fail") : "empty";
              if (/action_rate_limited/i.test(eTxt)) { rlHits++; await sleep(Math.min(6000, 2200 + rlHits * 1000)); continue; }
              addLog("战宠培养：进阶异常（" + eTxt + "）", "warn");
              return "evolve_fail";
            }
          } catch (e) {
            if (/action_rate_limited/i.test(errorText(e))) { rlHits++; await sleep(Math.min(6000, 2200 + rlHits * 1000)); continue; }
            return "evolve_fail";
          }
        }
        // 4. 没果子了：若开启买果子且还有可买战宠果子礼包，自动购买继续喂
        if (!pickedFruit) {
          if (e12Cfg.buyFruitPack !== false && !fruitPackExhausted) {
            var bRes = await buyNextConfiguredPack(g, PARTNER_FRUIT_PACK_DEFS, fruitPlans, fruitUsed, fruitFailed, "战宠买果子", stageLabel(p) + " 未达" + goalLabel);
            if (bRes.ok) {
              fruitPacksBought += bRes.qty;
              continue;
            } else {
              fruitPackExhausted = true;
            }
          }
          addLog("战宠培养：果子与可购礼包已耗尽（" + stageLabel(p) + " 未达 " + goalLabel + "）", "info");
          return "no_fruit";
        }
        if (Object.keys(lvCfg).length > 0 && !lvCfg[p.lv]) {
          addLog("战宠培养：" + stageLabel(p) + " 已达等级上限，停止喂果", "info");
          return "max_lv";
        }
        try {
          var fRes = await gameRpc(pm, 13200, { uid: targetUid, itemId: pickedFruit }, 10000);
          if (fRes && fRes.partner) {
            updatePartnerFromResp(targetUid, fRes.partner);
            fedTotal++;
            rlHits = 0;
            if (fedTotal === 1 || fedTotal % 30 === 0) {
              var fp = pm.getPartner ? pm.getPartner(targetUid) : pm.partners[targetUid];
              updateDailyRowBadge("partner_pig_auto", "喂果×" + fedTotal + " " + stageLabel(fp), "#ffd27a");
            }
            await sleep(160);
            continue;
          } else {
            var fTxt = fRes ? String(fRes.result || fRes.msg || "fail") : "empty";
            if (/action_rate_limited/i.test(fTxt)) { rlHits++; await sleep(Math.min(6000, 2200 + rlHits * 1000)); continue; }
            return "feed_fail";
          }
        } catch (e) {
          if (/action_rate_limited/i.test(errorText(e))) { rlHits++; await sleep(Math.min(6000, 2200 + rlHits * 1000)); continue; }
          return "feed_fail";
        }
      }
      return "stopped";
    }

    // 2. 先喂主战猪到 3-9
    var pigResult = mainPig ? await trainOnePartnerTo(Number(mainPig.uid), 9, "3-9") : "missing";
    // 3. 只培养选定的兔、狗、猫，不轮换培养同类其他战宠。
    var assistDone = 0;
    if (e12Cfg.trainAssistsTo31 !== false && dailyTaskStillAlive(token)) {
      for (var k = 0; k < assistTargets.length && dailyTaskStillAlive(token); k++) {
        var ar = await trainOnePartnerTo(Number(assistTargets[k].uid), 3, "3-3");
        if (ar === "reached") assistDone++;
        else if (ar === "no_fruit") break;
      }
    }
    var endPig = mainPig ? (pm.getPartner ? pm.getPartner(mainPig.uid) : pm.partners[mainPig.uid]) : null;
    var allGoalDone = !!mainPig && reachedStage(endPig, 9) && (e12Cfg.trainAssistsTo31 === false || (assistTargets.length === 3 && assistDone === 3));
    addLog("战宠培养完成：喂果 ×" + fedTotal + "，进阶 ×" + evolveTotal +
      (fruitPacksBought ? ("，购果子包 " + fruitPacksBought + " 份") : "") +
      "，猪=" + (endPig ? stageLabel(endPig) : "无") +
      "，兔/狗/猫达3-3=" + assistDone + "/3", "success");
    setDailyStopReason("partner_pig_auto",
      allGoalDone ? ("停：猪3-9且兔/狗/猫达3-3") : ("停：目标未完成(猪" + (endPig ? (Number(endPig.elementLayer || 0) + "层") : "缺少") + " 兔/狗/猫" + assistDone + "/3)"),
      allGoalDone ? "#a8df9b" : "#ffd27a");
  }

  function artifactDailyPower(g, artifact) {
    if (!artifact) return 0;
    var row = g.Config.KnightsArtifactConfig[artifact.id];
    if (!row || !Array.isArray(row.type) || !Array.isArray(artifact.attrs)) throw new Error("神器战力数据不完整，停止回收");
    var attrs = artifact.attrs.slice();
    row.type.forEach(function(type,i) { attrs.push({type:type,value:row.value[i]}); });
    var total = 0;
    attrs.forEach(function(a) {
      var cfg = g.Config.KnightsAttributeConfig[a.type];
      if (!cfg || !Number.isFinite(Number(a.value))) throw new Error("神器属性战力配置缺失，停止回收");
      total += Number(cfg.power || 0) * Number(a.value);
    });
    return Math.floor(total);
  }

  // 等待原生回调完成，保留原生库存、体力、矿脉等状态更新。
  function artifactDailyNative(model, method, args, tag, options) {
    options=options||{};
    var prefix=Number(tag)>=14400&&Number(tag)<14500?"家园":Number(tag)>=13400&&Number(tag)<13500?"群雄":Number(tag)>=11100&&Number(tag)<11200?"魂卡":"养成";
    return new Promise(function(resolve,reject) {
      var original=model.Rpc,captured=false,done=false,applied=false;
      var timeoutMs=Math.max(1000,Number(options.timeoutMs)||45000);
      var timer=setTimeout(function(){finish(new Error(prefix+"请求等待"+(timeoutMs/1000)+"秒仍未确认："+method+"；本轮暂停，避免重复消耗"));},timeoutMs);
      function finish(err,reply){if(done)return;done=true;clearTimeout(timer);if(err)reject(err);else resolve(reply);}
      model.Rpc=function(cmd,payload,ok,fail){
        if(tag!=null&&Number(cmd)!==tag)return original.apply(this,arguments);
        captured=true;
        return original.call(this,cmd,payload,function(reply){
          var accepted=rpcSucceeded(reply)||(reply&&options.allowFailureResult===Number(reply.result)&&!reply.retryAfterMs);
          if(!accepted){finish(new Error(prefix+"请求失败："+method+"；"+responseMessage(reply,"返回码 "+(reply&&reply.result))));return;}
          // A delayed successful reply must still update the native model after our timeout.
          try{if(!applied){applied=true;if(ok)ok(reply);}finish(null,reply);}catch(e){if(done)addLog(prefix+"延迟回包处理异常："+errorText(e),"warn");else finish(e);}
        },function(err){if(fail){try{fail(err);}catch(e){}}finish(new Error(prefix+"请求异常："+method+"；"+(typeof err==="string"?err:responseMessage(err,"网络连接未就绪"))));});
      };
      try{model[method].apply(model,args||[]);if(!captured)finish(new Error(prefix+"原生操作未发起："+method));}catch(e){finish(e);}finally{model.Rpc=original;}
    });
  }

  async function runArtifactDailyOnce(g, token) {
    var model=g.ArtifactModel, ob=g.OpenBoxModel, base=g.Config.KnightsArtifactBaseConfig;
    if(!model||!model.checkData()||!base)throw new Error("神器模块尚未解锁或数据未就绪");
    var stats={draws:0,energyBuys:0,mines:0,claims:0,quick:0,forged:0,equipped:0,recycled:0,diamonds:0};
    function alive(){return dailyTaskStillAlive(token);}
    function progress(text){updateDailyRowBadge("artifact_daily_once",text,"#ffd27a");}
    async function native(method,args,tag){if(!alive())throw new Error("用户停止神器任务");var r=await artifactDailyNative(model,method,args,tag);await sleep(320);return r;}
    async function mines(){
      if(model.isCanRecieveMineProduceReward()){
        await native("getAllMineProduceReward",[],10910);stats.claims++;addLog("神器矿脉：已领取当前产出","success");
      }
      while(alive()&&model.isCanUpgradeMineHoles()){
        var before=JSON.stringify(model.mineHoleList);
        await native("allMineHoleUpgrade",[],10907);
        if(JSON.stringify(model.mineHoleList)===before)throw new Error("矿脉开发状态未变化，停止重复请求");
        stats.mines++;
      }
    }
    async function clean(){
      var list=model.getAllArtifact().slice(), best=model.getEquipArtifact(),bestPower=artifactDailyPower(g,best);
      list.forEach(function(a){if(a.lock)return;var power=artifactDailyPower(g,a);if(!best||power>bestPower){best=a;bestPower=power;}});
      var worn=model.getEquipArtifact();
      if(best&&(!worn||Number(worn.uid)!==Number(best.uid))){
        if(!alive())return;
        model.sendArtifactEquip(best.uid);await sleep(320);
        if(!model.getEquipArtifact()||Number(model.getEquipArtifact().uid)!==Number(best.uid))throw new Error("神器穿戴未确认，停止回收");
        stats.equipped++;addLog("神器：自动替换更高战力，属性战力 "+bestPower,"success");
      }
      if(!alive()||!best)return;
      var trash=model.getAllArtifact().filter(function(a){return !a.lock&&Number(a.uid)!==Number(best.uid)&&artifactDailyPower(g,a)<=bestPower;});
      for(var i=0;i<trash.length&&alive();i+=20){
        var uids=trash.slice(i,i+20).map(function(a){return Number(a.uid);});
        // 原生分解会提前移除列表；这里等服务端确认后才移除，避免失败时丢失本地记录。
        var r=await gameRpc(model,10905,{uids:uids},15000);
        if(!rpcSucceeded(r))throw new Error("神器分解失败："+responseMessage(r,"未知错误"));
        var all=model.getAllArtifact();for(var j=all.length-1;j>=0;j--)if(uids.indexOf(Number(all[j].uid))>=0)all.splice(j,1);
        stats.recycled+=uids.length;await sleep(320);
      }
    }
    progress("矿脉领奖/开发");await mines();
    while(alive()){
      var idx=Number(model.getForceSyncTime())||0,price=(base.mineCollectCost||[])[idx];
      if(price==null)break;
      if(Number(ob.getItemCountById(10300000))<Number(price)){addLog("神器快速挖矿：钻石不足，停止补购","warn");break;}
      await native("sendSeedUpMine",[],10911);
      if(Number(model.getForceSyncTime())<=idx)throw new Error("快速挖矿次数未更新，停止重复购买");
      stats.quick++;stats.diamonds+=Number(price);progress("快速挖矿×"+stats.quick);
    }
    while(alive()){
      var energy=Number(model.turntableEnergy)||0, cost=Number(base.FortuneWheelEnergyCost)||1;
      var table=g.Config.KnightsFortuneWheelMagnificateConfig||{},options=Object.keys(table).map(function(k){return {id:Number(k),row:table[k]};}).filter(function(x){return Number(x.row.needWheelLv||1)<=Number(model.turntableLv)&&Number(x.row.Magnification)*cost<=energy;}).sort(function(a,b){return Number(b.row.Magnification)-Number(a.row.Magnification);});
      if(options.length){
        model.turntableMultipleId=options[0].id;
        await native("turntanleDraw",[],10901);stats.draws+=Number(options[0].row.Magnification);progress("转盘×"+stats.draws+" / 购体力"+stats.energyBuys);continue;
      }
      var beforeBuy=Number(model.buyTurntableEnergyTimes)||0,energyPrice=model.getBuyEnergyPrice();
      if(energyPrice==null)break;
      if(Number(ob.getItemCountById(base.energyBuyItem))<Number(energyPrice)){addLog("神器体力：钻石不足，停止购买","warn");break;}
      await native("buyTurntableEnergy",[],10902);
      if(Number(model.buyTurntableEnergyTimes)<=beforeBuy)throw new Error("体力购买次数未更新，停止重复购买");
      stats.energyBuys++;stats.diamonds+=Number(energyPrice);
    }
    await clean();
    while(alive()&&model.checkMaterialEnough()){
      if(model.checkArtifactIsFull()){await clean();if(model.checkArtifactIsFull())throw new Error("神器背包已满，剩余均为保留/锁定神器");}
      var level=Number(model.getMakeLv()),costRow=g.Config.KnightsArtifactForgeCostConfig[level];
      var beforeMaterials=costRow&&costRow.itemCost.map(function(id){return Number(ob.getItemCountById(id))||0;});
      var reply=await native("sendArtifactForge",[false],10903);
      if(!reply||!reply.artifact)throw new Error("锻造未返回神器，停止");
      if(!beforeMaterials||!costRow.itemCost.some(function(id,i){return Number(ob.getItemCountById(id))<beforeMaterials[i];}))throw new Error("锻造材料未减少，停止重复请求");
      stats.forged++;await clean();
      if(Number(model.getMakeLv())!==level)await mines();
      try{g.ViewManager.closeEasy("ArtifactMakeRewardTip");}catch(e){}
      progress("锻造×"+stats.forged+" / 换装"+stats.equipped+" / 分解"+stats.recycled);
    }
    var reason=alive()?"材料不足，本轮结束":"用户停止";
    var summary=reason+"；转盘"+stats.draws+"、体力购买"+stats.energyBuys+"、挖矿"+stats.quick+"、开发"+stats.mines+"、锻造"+stats.forged+"、换装"+stats.equipped+"、分解"+stats.recycled+"、耗钻"+stats.diamonds;
    addLog("神器："+summary,"success");setDailyStopReason("artifact_daily_once",summary,"#a8df9b");
  }

  // E10: 四部位全自动（坐骑 / 战鹰 / 战旗 / 神器）
  async function runFourSlotsAuto(g, token) {
    var ob = g && g.OpenBoxModel;
    var ic = (g && g.Config && g.Config.KnightsItemConfig) || {};
    if (!ob) return;
    var cfg = Object.assign({ horse: true, elfin: true, wing: true, mythic: true }, loadDailyAdvCfg().e10 || {});

    // 1. 坐骑（HorseModel.horseInfos：领寻宝 + 自动骑乘最高品 + 消耗材料升级，绝不刷/买坐骑商店）
    if (cfg.horse && g.HorseModel && dailyTaskStillAlive(token)) {
      updateDailyRowBadge("four_slots_auto","处理坐骑：解锁、寻宝、升级","#ffd27a");
      var hm = g.HorseModel;
      var slotCost = Number(g.Config.KnightsSettingConfig.mountSlotUnlockCost);
      for (var unlockAttempt = 0; unlockAttempt < 100 && dailyTaskStillAlive(token); unlockAttempt++) {
        var slotList = hm.horseInfos || [];
        var currentSlots = Number(hm.slotUnlockCount) || 0;
        if (!Array.isArray(slotList) || !slotList.some(function (slot) { return slot && slot.isLock; })) break;
        if (!(slotCost >= 0) || (Number(ob.getItemCountById(10300000)) || 0) < slotCost) {
          addLog("四部位[坐骑]：钻石不足以继续解锁格子，每格需要 " + slotCost, "warn");
          break;
        }
        var slotReply = await gameRpc(hm, 10067, { count: currentSlots + 1 }, 15000);
        if (!rpcSucceeded(slotReply) || Number(slotReply.count) !== currentSlots + 1) {
          addLog("四部位[坐骑]：格子解锁未成功，停止继续扣费", "warn");
          break;
        }
        hm.slotUnlockCount = Number(slotReply.count);
        if (hm.horseInfos[hm.slotUnlockCount - 1]) hm.horseInfos[hm.slotUnlockCount - 1].isLock = false;
        addLog("四部位[坐骑]：钻石解锁格子，当前 " + hm.slotUnlockCount + " 格", "success");
        await sleep(200);
      }
      try {
        if (typeof hm.sendKnightHorseSearchReward === "function") {
          hm.sendKnightHorseSearchReward();
          await sleep(260);
        }
      } catch (e) {}
      var rawHorses = Array.isArray(hm.horseInfos) ? hm.horseInfos : (Array.isArray(hm.horseList) ? hm.horseList : []);
      var horses = rawHorses.filter(function (h) { return h && Number(h.uid) > 0 && Number(h.id) > 0 && !h.isLock; });
      if (horses.length) {
        var mountCfgMap = (g.Config && g.Config.KnightsMountsConfig) || {};
        horses.sort(function (a, b) {
          var qa = Number((ic[a.id] && ic[a.id].quality) || (mountCfgMap[a.id] && mountCfgMap[a.id].quality) || a.quality || 0);
          var qb = Number((ic[b.id] && ic[b.id].quality) || (mountCfgMap[b.id] && mountCfgMap[b.id].quality) || b.quality || 0);
          return (qb - qa) || (Number(b.lv || 0) - Number(a.lv || 0)) || (Number(a.uid) - Number(b.uid));
        });
        var bestH = horses[0];
        var eqHUid = Number((hm.drawHorseInfo && hm.drawHorseInfo.uid) || 0);
        if (bestH && Number(bestH.uid) > 0 && Number(bestH.uid) !== eqHUid && typeof hm.sendKnightSwitchHorse === "function") {
          try {
            if (g.OpenBoxEquipmentSkinModel && typeof g.OpenBoxEquipmentSkinModel.checkNeedEquipSkin === "function") {
              g.OpenBoxEquipmentSkinModel.checkNeedEquipSkin(17, bestH.id);
            }
            hm.sendKnightSwitchHorse(bestH.uid);
            addLog("四部位[坐骑]：已自动骑乘最高品坐骑（id=" + bestH.id + ", Lv." + Number(bestH.lv || 1) + "）", "success");
            await sleep(300);
          } catch (e) {}
        }
        var hUp = 0;
        for (var hi = 0; hi < 300 && dailyTaskStillAlive(token); hi++) {
          var curH = (typeof hm.getHorseByUid === "function" ? hm.getHorseByUid(bestH.uid) : null) || bestH;
          var mCfg = mountCfgMap[curH.id];
          if (!mCfg || !Array.isArray(mCfg.levelUpCostValue) || !mCfg.levelUpCostType) break;
          var rank = typeof hm.getHorseRankByLv === "function" ? Number(hm.getHorseRankByLv(curH.id, curH.lv) || 1) : 1;
          var costCnt = Number(mCfg.levelUpCostValue[rank - 1] || 0);
          if (costCnt <= 0 || Number(ob.getItemCountById(mCfg.levelUpCostType)) < costCnt) break;
          try {
            hm.sendKnightUpgradeHorse(curH.uid);
            hUp++;updateDailyRowBadge("four_slots_auto","坐骑升级 ×"+hUp,"#ffd27a");
          } catch (e) { break; }
          await sleep(180);
        }
        var finalH = (typeof hm.getHorseByUid === "function" ? hm.getHorseByUid(bestH.uid) : bestH) || bestH;
        addLog("四部位[坐骑]：升级 ×" + hUp + "（当前 Lv." + Number(finalH.lv || 1) + "）", hUp > 0 ? "success" : "info");
      } else {
        addLog("四部位[坐骑]：未读取到已拥有坐骑", "info");
      }
    }

    // 2. 战鹰（上阵最高品 + 消耗宝珠/辉晶宝珠一键升级 + 自动升阶）
    if (cfg.elfin && g.ElfinModel && dailyTaskStillAlive(token)) {
      updateDailyRowBadge("four_slots_auto","处理战鹰：升级与升阶","#ffd27a");
      var em = g.ElfinModel;
      var unlockedElfs = (em.elfinSelectInfos || []).filter(function (e) { return e && !e.isLock; });
      if (unlockedElfs.length) {
        unlockedElfs.sort(function (a, b) {
          var qa = Number((ic[a.id] && ic[a.id].quality) || 0);
          var qb = Number((ic[b.id] && ic[b.id].quality) || 0);
          return (qb - qa) || (Number(b.id) - Number(a.id));
        });
        var bestE = unlockedElfs[0];
        if (bestE && em.elfinInfo && Number(em.elfinInfo.id) !== Number(bestE.id) && typeof em.sendKnightSwitchElf === "function") {
          try { em.sendKnightSwitchElf(bestE.id); await sleep(260); } catch (e) {}
        }
      }
      var eUp = 0;
      var eRank = 0;
      var elfItemsMap = (g.Config && g.Config.KnightsElfBaseConfig && g.Config.KnightsElfBaseConfig.ElfUpgradeItem) || {};
      var elfItemIds = Object.keys(elfItemsMap).map(Number).filter(Boolean);
      if (!elfItemIds.length) elfItemIds = [30100001, 30100002, 30100003, 30100004, 30100005];
      var elfRankCfg = (g.Config && g.Config.KnightsElfRankConfig) || {};
      for (var ei = 0; ei < 120 && dailyTaskStillAlive(token); ei++) {
        if (isElfinMaxed(g)) break;
        var st = typeof em.getSelfUpgradeState === "function" ? Number(em.getSelfUpgradeState()) : 0;
        if (st === 2) {
          var rRow = elfRankCfg[Number(em.elfinInfo && em.elfinInfo.rank || 0)];
          var uId = rRow && Array.isArray(rRow.upgradeItem) ? Number(rRow.upgradeItem[0]) : 0;
          var uCnt = rRow && Array.isArray(rRow.upgradeCount) ? Number(rRow.upgradeCount[0]) : 0;
          if (!uId || !uCnt || Number(ob.getItemCountById(uId)) < uCnt) break;
          try { em.sendKnightUpgradeElf(uId, false); eRank++; } catch (e) { break; }
          await sleep(260);
          continue;
        }
        if (st === 1) {
          var pickedId = 0;
          for (var k = 0; k < elfItemIds.length; k++) {
            if (Number(ob.getItemCountById(elfItemIds[k])) > 0) { pickedId = elfItemIds[k]; break; }
          }
          if (!pickedId) break;
          try { em.sendKnightUpgradeElf(pickedId, true); eUp++; } catch (e) { break; }
          await sleep(260);
          continue;
        }
        break;
      }
      addLog("四部位[战鹰]：一键升级 ×" + eUp + "，升阶 ×" + eRank + (isElfinMaxed(g) ? "（战鹰已满！）" : ""), (eUp + eRank) > 0 ? "success" : "info");
    }

    // 保留原生回调更新经验、属性和界面，每次回包后才发送下一次。
    function upgradeWingOnce(model) {
      return new Promise(function (resolve, reject) {
        var original = model.Rpc;
        var called = false;
        var settled = false;
        var timer = setTimeout(function () { finish(new Error("战旗升级请求超时")); }, 12000);
        function finish(error, reply) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (error) reject(error); else resolve(reply);
        }
        var wrapper = function (tag, data, callback) {
          if (tag !== 10030) return original.apply(this, arguments);
          called = true;
          return original.call(this, tag, data, function (reply) {
            try { if (callback) callback(reply); } catch (error) { finish(error); return; }
            finish(null, reply);
          }, function (error) { finish(error || new Error("战旗升级请求失败")); });
        };
        model.Rpc = wrapper;
        try {
          model.sendKnightUpgradeWing();
          if (!called) finish(new Error("战旗升级未发送请求"));
        } catch (error) { finish(error); }
        finally { if (model.Rpc === wrapper) model.Rpc = original; }
      });
    }
    var wingStop = "";
    // 3. 战旗（消耗全部可用材料，取消固定 300 次截断）
    if (cfg.wing && g.WingModel && dailyTaskStillAlive(token)) {
      updateDailyRowBadge("four_slots_auto","处理战旗：升级与赋能","#ffd27a");
      var wm = g.WingModel;
      var ranks = (g.Config && g.Config.KnightsWingsRankConfig) || {};
      var levels = (g.Config && g.Config.KnightsWingsLevelUpConfig) || {};
      var wUp = 0;
      var unchangedWing = 0;
      var wingRateRetries = 0;
      while (dailyTaskStillAlive(token)) {
        var p = wm.drawWingInfo;
        if (!p || Number(p.id) <= 0) { wingStop = "战旗数据未就绪"; break; }
        if (typeof wm.isMaxLv === "function" && wm.isMaxLv()) { wingStop = "战旗已满级"; break; }
        var adv = typeof wm.isUpgrade === "function" && wm.isUpgrade();
        var row = adv ? ranks[p.rank] : levels[p.lv];
        var ids = row && (adv ? row.upgradeItem : row.costType);
        var cnts = row && (adv ? row.upgradeCount : row.costCount);
        if (!row || !Array.isArray(ids) || !ids.length || !Array.isArray(cnts)) { wingStop = "战旗配置未就绪"; break; }
        if (adv && !ranks[p.rank + 1]) { wingStop = "战旗已满阶"; break; }
        var enoughW = ids.every(function (id, idx) {
          var need = Number(cnts[idx] || 0);
          return need <= 0 || Number(ob.getItemCountById(id)) >= need;
        });
        if (!enoughW) { wingStop = adv ? "战旗进阶材料不足" : "战旗升级材料不足"; break; }
        var beforeWing = [p.rank, p.lv, p.exp].concat(ids.map(function (id) { return Number(ob.getItemCountById(id)); })).join("/");
        var sentAt = Date.now();
        try {
          var wingReply = await upgradeWingOnce(wm);
          if (!wingReply || !Number.isFinite(wingReply.level) || !Number.isFinite(wingReply.rank) || !Number.isFinite(wingReply.exp)) {
            wingStop = "战旗升级回包异常"; break;
          }
          wUp++;
        } catch (e) {
          var wingError = errorText(e);
          if (/action_rate_limited/i.test(wingError) && wingRateRetries < 6) {
            wingRateRetries++;
            addLog("四部位[战旗]：请求限流，等待后继续（" + wingRateRetries + "/6）", "info");
            await sleep(Math.min(5000, 1000 * wingRateRetries));
            continue;
          }
          wingStop = wingError; break;
        }
        wingRateRetries = 0;
        var afterWing = [p.rank, p.lv, p.exp].concat(ids.map(function (id) { return Number(ob.getItemCountById(id)); })).join("/");
        unchangedWing = beforeWing === afterWing ? unchangedWing + 1 : 0;
        if (unchangedWing >= 3) { wingStop = "战旗连续3次无变化，已停止重试"; break; }
        updateDailyRowBadge("four_slots_auto","战旗提升 ×"+wUp+" · "+p.rank+"阶"+p.lv+"级","#ffd27a");
        if (wUp % 100 === 0) addLog("四部位[战旗]：已提升 ×" + wUp + "，当前 " + p.rank + "阶" + p.lv + "级，经验 " + p.exp + "/100", "info");
        await sleep(Math.max(0, 30 - (Date.now() - sentAt)));
      }
      // 3b. 战旗一键赋能（直接调用 10033 sendKnightUpgradeTopAllWing，一次赋能全部6槽位，80ms高速循环耗尽众神之血 11000001）
      var topCfg = (g.Config && g.Config.KnightsWingsTopLevelUpConfig) || {};
      var topUp = 0;
      var beforeBlood = Number(ob.getItemCountById(11000001)) || 0;
      var initTopArr = (Array.isArray(wm.topLevels) && wm.topLevels.length) ? wm.topLevels : (wm.drawWingInfo && Array.isArray(wm.drawWingInfo.topLevels) ? wm.drawWingInfo.topLevels : []);
      if (beforeBlood > 0 && typeof wm.Rpc === "function") {
        var unchangedTop = 0;
        for (var ti = 0; ti < 5000 && dailyTaskStillAlive(token); ti++) {
          var curBlood = Number(ob.getItemCountById(11000001)) || 0;
          if (curBlood <= 0) break;
          var topArr = (Array.isArray(wm.topLevels) && wm.topLevels.length) ? wm.topLevels : (wm.drawWingInfo && Array.isArray(wm.drawWingInfo.topLevels) ? wm.drawWingInfo.topLevels : initTopArr);
          if (topArr.length) {
            var anyCanTop = false;
            for (var si = 0; si < topArr.length; si++) {
              var nextRow = topCfg[Number(topArr[si] || 0) + 1];
              if (!nextRow || !Array.isArray(nextRow.upgradeItem) || !Array.isArray(nextRow.upgradeCount)) continue;
              var okOne = nextRow.upgradeItem.every(function (id, k) {
                return Number(ob.getItemCountById(id)) >= Number(nextRow.upgradeCount[k] || 0);
              });
              if (okOne) { anyCanTop = true; break; }
            }
            if (!anyCanTop) break;
          }
          var prevSnap = curBlood + ":" + topArr.join(",");
          var empAt = Date.now();
          try {
            var topReply = await gameRpc(wm, 10033, {}, 12000);
            if (topReply && Array.isArray(topReply.toplevels)) {
              wm.topLevels = topReply.toplevels;
              if (wm.drawWingInfo) wm.drawWingInfo.topLevels = topReply.toplevels;
            }
            topUp++;
            updateDailyRowBadge("four_slots_auto", "战旗一键赋能 ×" + topUp + " · 剩血 " + (Number(ob.getItemCountById(11000001)) || 0), "#ffd27a");
          } catch (e) {
            if (/action_rate_limited/i.test(errorText(e))) {
              await sleep(1200);
              continue;
            }
            break;
          }
          await sleep(Math.max(0, 30 - (Date.now() - empAt)));
          var afterSnap = (Number(ob.getItemCountById(11000001)) || 0) + ":" + (Array.isArray(wm.topLevels) ? wm.topLevels.join(",") : "");
          unchangedTop = prevSnap === afterSnap ? unchangedTop + 1 : 0;
          if (unchangedTop >= 3) break;
        }
        var leftBlood = Number(ob.getItemCountById(11000001)) || 0;
        addLog("四部位[战旗赋能]：众神之血 " + beforeBlood + " → " + leftBlood + "，一键赋能 ×" + topUp +
          "（当前各槽位：" + (Array.isArray(wm.topLevels) ? wm.topLevels.join("/") : "-") + "）",
          topUp > 0 ? "success" : "info");
      }
      addLog("四部位[战旗]：自动升级/进阶 ×" + wUp + (topUp > 0 ? ("，众神之血赋能 ×" + topUp) : "") + "；" + (wingStop || "用户停止"), (wUp > 0 || topUp > 0) ? "success" : "info");
    }

    // 4. 神器/符文（MythicModel：先用各自碎片全升级 → 万能符文 11800000 全部升级血量符文 → 装备血量符文）
    if (cfg.mythic && g.MythicModel && dailyTaskStillAlive(token)) {
      updateDailyRowBadge("four_slots_auto","处理神器：升级与合成","#ffd27a");
      var mm = g.MythicModel;
      var mapCfg = (g.Config && g.Config.KnightsMythicsMapConfig) || {};
      var mUp = 0;
      var hpUp = 0;
      // 4a. 先用各自碎片把全部符文升级
      for (var mu = 0; mu < 300 && dailyTaskStillAlive(token); mu++) {
        var infos = Array.isArray(mm.mythicJackpotInfos) ? mm.mythicJackpotInfos : [];
        var upgradedOne = false;
        for (var j = 0; j < infos.length; j++) {
          var item = infos[j];
          var mc = item && mapCfg[item.mapId];
          var itemId = mc && Number(mc.itemID);
          if (!itemId) continue;
          var cost = typeof mm.getLvUpCost === "function" ? Number(mm.getLvUpCost(item) || 0) : 0;
          if (cost > 0 && Number(item.fragments || 0) >= cost) {
            try { mm.sendKnightMythicUpgrade(itemId); mUp++; upgradedOne = true; } catch (e) {}
            await sleep(200);
            break;
          }
        }
        if (!upgradedOne) break;
      }
      // 4b. 定位血量符文（按名称/描述匹配生命/血量），把全部万能符文（11800000）全用来升级血量符文并装备
      function findHpMythicEntry() {
        var infos = Array.isArray(mm.mythicJackpotInfos) ? mm.mythicJackpotInfos : [];
        var cands = infos.filter(function (it) {
          var mc = it && mapCfg[it.mapId];
          var iid = mc && Number(mc.itemID);
          if (!iid || Number(it.level || 0) <= 0) return false;
          var meta = ic[iid] || {};
          var txt = translatedText(meta.name, "") + " " + translatedText(meta.desc, "");
          return /生命|血量|HP/i.test(txt);
        });
        if (!cands.length) return null;
        cands.sort(function (a, b) {
          var ia = Number(mapCfg[a.mapId].itemID), ib = Number(mapCfg[b.mapId].itemID);
          var qa = Number((ic[ia] && ic[ia].quality) || 0), qb = Number((ic[ib] && ic[ib].quality) || 0);
          return (qb - qa) || (Number(b.level || 0) - Number(a.level || 0));
        });
        return cands[0];
      }
      var hpEntry = findHpMythicEntry();
      var hpItemId = hpEntry ? Number(mapCfg[hpEntry.mapId].itemID) : 0;
      if (hpEntry && hpItemId > 0) {
        for (var hu = 0; hu < 150 && dailyTaskStillAlive(token); hu++) {
          var curHp = (mm.mythicJackpotInfos || []).find(function (x) { return x && x.mapId === hpEntry.mapId; });
          if (!curHp || Number(curHp.level || 0) <= 0) break;
          var hCost = typeof mm.getLvUpCost === "function" ? Number(mm.getLvUpCost(curHp) || 0) : 0;
          var haveUni = Number(ob.getItemCountById(11800000)) || 0;
          if (hCost <= 0 || (Number(curHp.fragments || 0) + haveUni) < hCost) break;
          try { mm.sendKnightMythicUpgrade(hpItemId); hpUp++; } catch (e) { break; }
          await sleep(220);
        }
        if (mm.mythicInfo && Number(mm.mythicInfo.equipId) !== hpItemId && typeof mm.sendKnightMythicSwitch === "function") {
          try { mm.sendKnightMythicSwitch(hpItemId); await sleep(240); } catch (e) {}
        }
      }
      var hpName = hpItemId ? translatedText((ic[hpItemId] && ic[hpItemId].name) || "", String(hpItemId)) : "未找到";
      addLog("四部位[神器/符文]：常规升星 ×" + mUp + "，万能符文升血量符文【" + hpName + "】×" + hpUp + " 并已装备", (mUp + hpUp) > 0 ? "success" : "info");
    }
    setDailyStopReason("four_slots_auto", "停：四部位执行结束" + (wingStop ? "；" + wingStop : ""), "#a8df9b");
  }

  // E11: 符文连抽（消耗全部符文石 10900000 自动十连 + 免费抽，抽完顺手升级神器）
  async function runRuneAutoDraw(g, token) {
    var mm = g && g.MythicModel;
    var ob = g && g.OpenBoxModel;
    if (!mm || !ob || typeof mm.sendKnightMythicDraw !== "function") {
      addLog("符文连抽：神器/符文模块未就绪", "warn");
      return;
    }
    var initRune = Number(ob.getItemCountById(10900000)) || 0;
    var drawn = 0;
    var freeDrawn = 0;
    addLog("符文连抽开始：当前符文石(10900000) = " + initRune + "（每抽消耗10，十连消耗100）", "info");
    for (var step = 0; step < 50000 && dailyTaskStillAlive(token); step++) {
      var freeLeft = typeof mm.surFreeDrawCount === "function" ? Number(mm.surFreeDrawCount() || 0) : 0;
      if (freeLeft > 0) {
        try { mm.sendKnightMythicDraw(true, 1); freeDrawn++; drawn++; } catch (e) { break; }
        await sleep(220);
        continue;
      }
      var have = Number(ob.getItemCountById(10900000)) || 0;
      if (have < 10) break;
      var cnt = have >= 100 ? 10 : 1;
      try {
        mm.sendKnightMythicDraw(false, cnt);
        drawn += cnt;
        if (drawn === cnt || drawn % 100 === 0) {
          updateDailyRowBadge("rune_auto_draw", "已抽×" + drawn + " (剩" + Math.max(0, have - cnt * 10) + ")", "#ffd27a");
        }
      } catch (e) {
        addLog("符文连抽异常：" + errorText(e), "warn");
        break;
      }
      await sleep(200);
    }
    if(loadDailySelection().camp_war)await prepareCampRune(g,()=>dailyTaskStillAlive(token),false);
    var leftRune = Number(ob.getItemCountById(10900000) || 0);
    addLog("符文连抽完成：共抽 " + drawn + " 次（含免费 " + freeDrawn + " 次），剩余符文石 " + leftRune, "success");
    setDailyStopReason("rune_auto_draw", "停：符文石不足(剩" + leftRune + "，抽×" + drawn + ")", "#a8df9b");
  }

  // ===== 第1批新增：商城月卡/日常礼包 + 零成本领奖 + 兑换 + 经典宝库 =====

  // M1: 月卡 (300050) + 终身卡 (300051)
  async function buyMonthAndLifeCards(g, token) {
    var ob = g.OpenBoxModel;
    if (!ob) return;
    var monthDays = 0;
    try { monthDays = typeof ob.getMonthCardDay === "function" ? Number(ob.getMonthCardDay()) || 0 : 0; } catch (e) {}
    if (monthDays <= 0) {
      addLog("月卡：当前未开通或已到期，自动购买月卡（300050）", "success");
      var r1 = await voucherPayOnce(300050, 1, "月卡");
      if (!r1.ok) addLog("月卡购买失败：" + r1.reason, "warn");
      await sleep(400);
    } else {
      addLog("月卡：当前已生效（剩余 " + monthDays + " 天），跳过");
    }
    if (!dailyTaskStillAlive(token)) return;
    var hasLife = false;
    try { hasLife = typeof ob.checkIsBuyItem === "function" && !!ob.checkIsBuyItem(300051); } catch (e) {}
    if (!hasLife) {
      addLog("终身卡：当前未购买，自动购买终身卡（300051）", "success");
      var r2 = await voucherPayOnce(300051, 1, "终身卡");
      if (!r2.ok) addLog("终身卡购买失败：" + r2.reason, "warn");
      await sleep(400);
    } else {
      addLog("终身卡：已购买，跳过");
    }
  }

  // M8: 商城特权卡（高级月卡/捕猎特权令/领地特权）
  async function buyMallPrivilegeCards(g, token) {
    var ob = g.OpenBoxModel;
    if (!ob) return;
    var cards = [
      { id: 300053, name: "高级月卡", check: function () { return typeof ob.getMonthCardSuperDay === "function" && Number(ob.getMonthCardSuperDay()) > 0; } },
      { id: 300052, name: "捕猎特权令", check: function () { return typeof ob.checkIsBuyItem === "function" && !!ob.checkIsBuyItem(300052); } },
      { id: 300055, name: "领地特权30天", check: function () { return typeof ob.checkIsBuyItem === "function" && !!ob.checkIsBuyItem(300055); } }
    ];
    var boughtCount = 0;
    for (var i = 0; i < cards.length && dailyTaskStillAlive(token); i++) {
      var c = cards[i];
      var active = false;
      try { active = !!c.check(); } catch (e) {}
      if (active) continue;
      addLog("商城特权：尝试开通 " + c.name + "（" + c.id + "）", "success");
      var res = await voucherPayOnce(c.id, 1, c.name);
      if (res.ok) boughtCount++;
      else addLog("商城特权 " + c.name + " 跳过/失败：" + res.reason, "warn");
      await sleep(350);
    }
    addLog("商城特权：本轮共开通 " + boughtCount + " 项", boughtCount > 0 ? "success" : "info");
  }

  function goodsContainsMatcher(g, gid, testFn) {
    var cfg = g.Config || {};
    var pkg = (cfg.KnightsPackageConfig && cfg.KnightsPackageConfig[gid]) || null;
    var loot = (cfg.KnightsLootConfig && cfg.KnightsLootConfig[gid]) || null;
    var itemTable = cfg.KnightsItemConfig || {};
    var ids = [];
    if (pkg && Array.isArray(pkg.item)) ids = ids.concat(pkg.item);
    if (loot && Array.isArray(loot.randomItemId)) ids = ids.concat(loot.randomItemId);
    for (var i = 0; i < ids.length; i++) {
      var iid = Number(ids[i]) || 0;
      var it = itemTable[iid] || {};
      var nm = translatedText(it.name, String(iid));
      if (testFn(iid, nm)) return true;
    }
    return false;
  }

  // M2 / M3 / M4 / M6 / M7: 商城日常礼包（按 shopId 列表与可选过滤器买光限购）
  async function buyMallShopByIds(g, token, shopIds, labelPrefix, openHuankaiAfter, filterFn) {
    var ob = g.OpenBoxModel;
    var cfg = g.Config || {};
    var shops = cfg.KnightsShopConfig || {};
    var goodsTable = cfg.KnightsShopGoodsConfig || {};
    var payTable = cfg.PayItemsConfig || {};
    if (!ob) return;
    var totalBought = 0;
    for (var i = 0; i < shopIds.length && dailyTaskStillAlive(token); i++) {
      var shopId = shopIds[i];
      var shop = shops[shopId];
      if (!shop || !Array.isArray(shop.goods)) continue;
      for (var j = 0; j < shop.goods.length && dailyTaskStillAlive(token); j++) {
        var gid = Number(shop.goods[j]);
        var gRow = goodsTable[gid];
        if (!gRow) continue;
        if (typeof filterFn === "function" && !filterFn(shopId, gid, gRow)) continue;
        try {
          if (typeof ob.isOpenGoods === "function" && !ob.isOpenGoods(gid)) continue;
        } catch (e) {}
        var limit = Number(gRow.limit || 1);
        var bought = 0;
        try { bought = Number(ob.getBuyItemCount(gid)) || 0; } catch (e) {}
        var remain = Math.max(0, limit - bought);
        if (remain <= 0) continue;
        var payId = Number(gRow.payId || 0);
        var pRow = payId > 0 ? payTable[payId] : null;
        var itemName = (pRow && pRow.nameCN) ? pRow.nameCN : ("礼包" + gid);
        if (payId > 0 && pRow && Number(pRow.cash) > 0) {
          addLog(labelPrefix + "：批量购买 " + itemName + " ×" + remain, "success");
          var batchRes = await voucherPayOnce(payId, remain, itemName);
          if (batchRes.ok) {
            totalBought += remain;
            await sleep(350);
          } else if (remain > 1 && /批量|数量|上限|超限|count/i.test(batchRes.reason || "")) {
            // 服务端不支持批量时自动降级逐份购买
            for (var c = 0; c < remain && dailyTaskStillAlive(token); c++) {
              addLog(labelPrefix + "：逐份购买 " + itemName + "（" + (c + 1) + "/" + remain + "）", "success");
              var res = await voucherPayOnce(payId, 1, itemName);
              if (!res.ok) {
                addLog(labelPrefix + " " + itemName + " 购买失败：" + res.reason, "warn");
                break;
              }
              totalBought++;
              await sleep(300);
            }
          } else {
            addLog(labelPrefix + " " + itemName + " 购买失败：" + batchRes.reason, "warn");
          }
        } else if (Number(shopId) !== 41 && (!gRow.costId || !gRow.costId.length) && Number(gRow.timesForFree || 0) >= 0) {
          try {
            ob.sendBuyGoods(gid, 1);
            totalBought++;
            addLog(labelPrefix + "：领取免费 " + itemName, "success");
            await sleep(250);
          } catch (e) {}
        }
      }
    }
    if (totalBought > 0) {
      addLog(labelPrefix + "：本轮共购买/领取 " + totalBought + " 份", "success");
    } else {
      addLog(labelPrefix + "：当前无可购限购礼包");
    }
    if (openHuankaiAfter && dailyTaskStillAlive(token)) {
      await sleep(600);
      await openAllHuankaiSelectionChests(g, token, labelPrefix);
    }
  }

  // M5: 登录特权 (Type 33)
  async function runLoginPrivileges33(g, token) {
    var actModel = g.OpenBoxActivityModel;
    if (!actModel) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(33); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("登录特权：当前未开启");
      return;
    }
    var bought = false;
    try { bought = typeof act.checkIsBuyPrivileges === "function" && !!act.checkIsBuyPrivileges(); } catch (e) {}
    if (!bought) {
      var payId = 0;
      try { payId = Number(act.getPayId()) || 330001; } catch (e) { payId = 330001; }
      if (payId > 0) {
        addLog("登录特权：自动购买特权（payId=" + payId + "）", "success");
        var res = await voucherPayOnce(payId, 1, "登录特权");
        if (!res.ok) addLog("登录特权购买失败：" + res.reason, "warn");
        await sleep(600);
      }
    }
    var cfg = (g.Config && g.Config.KnightsActivityType33Config && g.Config.KnightsActivityType33Config[act.id]) || {};
    var days = Object.keys(cfg).map(function (k) { return Number(cfg[k].day || k); }).filter(Boolean).sort(function (a, b) { return a - b; });
    var claimed = 0;
    for (var i = 0; i < days.length && dailyTaskStillAlive(token); i++) {
      var d = days[i];
      var canOpen = true;
      try { canOpen = typeof act.checkDayOpen === "function" ? !!act.checkDayOpen(d) : true; } catch (e) {}
      if (!canOpen) continue;
      for (var tries = 0; tries < 2 && dailyTaskStillAlive(token); tries++) {
        var hasRew = false;
        try { hasRew = typeof act.isHaveReward === "function" && !!act.isHaveReward(d); } catch (e) {}
        if (!hasRew) break;
        await sendActivityRewardAsync(actModel, act.id, 0, d, 0);
        claimed++;
        await sleep(220);
      }
    }
    addLog("登录特权：共领取 " + claimed + " 项每日奖励", claimed > 0 ? "success" : "info");
  }

  // A2: 招财进宝 (Type 59)
  async function runFortune59(g, token) {
    var actModel = g.OpenBoxActivityModel;
    if (!actModel) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(59); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("招财进宝：当前未开启");
      return;
    }
    try {
      if (typeof act.checkTaskRedPoint === "function" && act.checkTaskRedPoint()) {
        await sendActivityRewardAsync(actModel, act.id, act.MODULE_TASK != null ? act.MODULE_TASK : 1, 0, 0);
        await sleep(300);
      }
    } catch (e) {}
    var drawn = 0, boughtPacks = 0;
    var ob = g.OpenBoxModel;
    var pkgCfg = (g.Config && g.Config.KnightsPackageConfig) || {};
    var goodsCfg = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    async function tryBuyFortunePack() {
      var shopMap = typeof act.getPackageConfig === "function" ? act.getPackageConfig() : (g.Config && g.Config.KnightsActivityType59ShopConfig && g.Config.KnightsActivityType59ShopConfig[act.id]);
      if (!shopMap) return false;
      var cands = Object.keys(shopMap).map(function (k) {
        var row = shopMap[k]; if (!row) return null;
        var sid = Number(row.shopId || k) || 0;
        var limit = Number(row.limit) || 0;
        var bought = typeof act.getPackageBuyCount === "function" ? Number(act.getPackageBuyCount(sid)) || 0 : 0;
        var rem = limit > 0 ? Math.max(0, limit - bought) : 0;
        if (limit > 0 && rem <= 0) return null;
        var pkg = pkgCfg[sid], goods = goodsCfg[(pkg && pkg.ShopGoodsId) || sid] || goodsCfg[sid];
        var payId = Number(goods && goods.payId) || 0;
        var cash = Number((g.Config.PayItemsConfig && g.Config.PayItemsConfig[payId] && g.Config.PayItemsConfig[payId].cash) || 0);
        return { shopId: sid, goodsId: Number(goods && goods.id) || sid, payId: payId, cash: cash, rem: rem || 1 };
      }).filter(Boolean).sort(function (a, b) { return (a.payId > 0 ? 1 : 0) - (b.payId > 0 ? 1 : 0) || a.cash - b.cash; });
      for (var ci = 0; ci < cands.length; ci++) {
        var c = cands[ci];
        if (c.payId > 0) {
          var res = await voucherPayOnce(c.payId, 1, "招财进宝礼包#" + c.shopId);
          if (res && res.ok) { boughtPacks++; await sleep(450); return true; }
        } else if (ob && typeof ob.sendBuyGoods === "function") {
          ob.sendBuyGoods(c.goodsId, 1);
          boughtPacks++;
          await sleep(450);
          return true;
        }
      }
      return false;
    }
    for (var i = 0; i < 40 && dailyTaskStillAlive(token); i++) {
      var curTurn = typeof act.getCurTurn === "function" ? Number(act.getCurTurn()) : 0;
      var maxTurn = typeof act.getMaxTurn === "function" ? Number(act.getMaxTurn()) : 0;
      if (maxTurn > 0 && curTurn > maxTurn) break;
      var canDraw = false;
      try { canDraw = typeof act.checkCanDrawRedPoint === "function" && !!act.checkCanDrawRedPoint(); } catch (e) {}
      if (!canDraw) {
        var bought = await tryBuyFortunePack();
        if (!bought) break;
        try { canDraw = typeof act.checkCanDrawRedPoint === "function" && !!act.checkCanDrawRedPoint(); } catch (e) {}
        if (!canDraw) break;
      }
      await sendActivityRewardAsync(actModel, act.id, act.MODULE_DRAW != null ? act.MODULE_DRAW : 0, 0, 0);
      drawn++;
      await sleep(350);
    }
    addLog("招财进宝：本轮共摇奖 " + drawn + " 次" + (boughtPacks > 0 ? ("，补购礼包 ×" + boughtPacks) : ""), drawn > 0 ? "success" : "info");
  }

  // A4: 每日转盘 (Rolling)
  async function runDailyTurntable(g, token) {
    const ob=g.OpenBoxModel, data=()=>ob?.dailyTurntableData||ob?._dailyTurntableData;
    const ready=()=>{const d=data();return d&&d.IsInit?.()!==false&&Array.isArray(d._recordList||d.recordList)};
    const count=()=>{const d=data();return (d?._recordList||d?.recordList)?.length};
    const alive=()=>dailyTaskStillAlive(token);
    async function until(check){
      for(let i=0;i<60&&alive();i++){if(check())return true;await sleep(150)}
      return alive()&&check();
    }
    function result(reason,done=false){
      const note=(ready()?count()+"/9 次 · ":"")+reason;
      addLog("每日转盘："+note,done?"success":"warn");
      return {done,note};
    }
    if(!ob?.sendStartRotateDailyTurntable||!await until(ready))return result("转盘数据未就绪",null);
    for(let i=0;i<=9&&alive();i++){
      if(data().resultReward){
        if(!ob.sendGetDailyTurntableReward)return result("领奖接口未就绪");
        ob.sendGetDailyTurntableReward(Number(ob.getMonthCardSuperDay?.())>0?1:0);
        if(!await until(()=>ready()&&!data().resultReward))return result("领奖未确认，暂停以免重复请求");
      }
      const n=count();
      if(n>=9)return result("奖励已结清",true);
      if(!alive()||i===9)break;
      const cost=Number(data().GetRotateCost?.());
      if(n>0){
        if(!Number.isFinite(cost)||cost<0)return result("第 "+(n+1)+" 抽费用未读取");
        const diamonds=Number(ob.getItemCountById?.(10300000));
        if(!Number.isFinite(diamonds))return result("钻石余额未读取");
        if(diamonds<cost)return result("钻石不足，需要 "+cost+"，余额 "+diamonds);
      }
      // 高级月卡影响首抽和领奖，后续抽取仍走游戏的钻石选项。
      ob.sendStartRotateDailyTurntable(n>0);
      if(!await until(()=>ready()&&count()>n))return result("第 "+(n+1)+" 抽未确认，未重复发送");
    }
    return result("本轮已停止");
  }

  // A5: 神秘馈赠 (Type 50 免费 + 付费全链买光)
  async function runMysteriousGift50(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var sgTable = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    if (!actModel || !ob) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(50); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("神秘馈赠：当前未开启");
      return;
    }
    var claimed = 0;
    var paidCount = 0;
    var isSuper = false;
    try { isSuper = typeof ob.getMonthCardSuperDay === "function" && Number(ob.getMonthCardSuperDay()) > 0; } catch (e) {}
    for (var i = 0; i < 40 && dailyTaskStillAlive(token); i++) {
      act = actModel.GetActivityDataByType(50) || act;
      var curId = 0;
      var cfgRow = null;
      try {
        curId = Number(act.getCurId()) || 0;
        cfgRow = act.GetConfig() && act.GetConfig()[curId];
      } catch (e) {}
      if (!cfgRow) break;
      var rowType = Number(cfgRow.type);
      if (rowType === 3) {
        await sendActivityRewardAsync(actModel, act.id, 0, 0, 0);
        claimed++;
        await sleep(250);
      } else if (rowType === 1) {
        var sg = sgTable[cfgRow.shopId] || {};
        var payId = Number(sg.payId || cfgRow.shopId || 0);
        if (payId <= 0) break;
        addLog("神秘馈赠：购买第 " + curId + " 档付费礼包（payId=" + payId + "）", "success");
        var pr = await voucherPayOnce(payId, 1, "神秘馈赠#" + curId);
        if (!pr.ok) {
          addLog("神秘馈赠第 " + curId + " 档购买失败：" + pr.reason, "warn");
          break;
        }
        paidCount++;
        await sleep(500);
      } else if (rowType === 2 && isSuper) {
        await sendActivityRewardAsync(actModel, act.id, 0, 0, 0);
        claimed++;
        await sleep(250);
      } else {
        break;
      }
    }
    addLog("神秘馈赠：共领取 " + claimed + " 档免费/免广奖励，购买 " + paidCount + " 档付费礼包", (claimed + paidCount) > 0 ? "success" : "info");
  }

  // A6: 全新征程 (Type 2001~2003)
  async function runBackNew2001(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return;
    var claimed = 0;
    var act2002 = null;
    try { act2002 = actModel.GetActivityDataByType(2002); } catch (e) {}
    if (act2002 && (!act2002.isOpenActivity || act2002.isOpenActivity())) {
      var selfPower = 0;
      try { selfPower = Number(ob.getSelfPower ? ob.getSelfPower() : (ob.info && ob.info.power) || 0) || 0; } catch (e) {}
      var cfg2002 = (act2002.GetConfig && act2002.GetConfig()) || {};
      var keys = Object.keys(cfg2002);
      for (var i = 0; i < keys.length && dailyTaskStillAlive(token); i++) {
        var row = cfg2002[keys[i]];
        if (!row) continue;
        var finished = false;
        try { finished = typeof act2002.isFinish === "function" && !!act2002.isFinish(row.id); } catch (e) {}
        if (finished) continue;
        if (selfPower > 0 && Number(row.power || 0) > selfPower) continue;
        await sendActivityRewardAsync(actModel, act2002.id, 0, Number(row.id), 0);
        claimed++;
        await sleep(200);
      }
    }
    var acts = Object.values(actModel.activityData || {});
    for (var j = 0; j < acts.length && dailyTaskStillAlive(token); j++) {
      var act = acts[j];
      if (!act || [2001, 2003].indexOf(Number(act.type)) < 0) continue;
      if (typeof act.isOpenActivity === "function" && !act.isOpenActivity()) continue;
      var tasks = [];
      try { tasks = ob.getActivityTaskDatas(act.id) || []; } catch (e) {}
      for (var k = 0; k < tasks.length && dailyTaskStillAlive(token); k++) {
        if (Number(tasks[k].status) === 10) {
          await sendActivityRewardAsync(actModel, act.id, 0, Number(tasks[k].id), 0);
          claimed++;
          await sleep(200);
        }
      }
    }
    addLog("全新征程：共领取 " + claimed + " 项达标奖励", claimed > 0 ? "success" : "info");
  }

  // A7: 回归活动 (Type 2101~2106)
  async function runBackOld2101(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return;
    var claimed = 0;
    var acts = Object.values(actModel.activityData || {});
    for (var i = 0; i < acts.length && dailyTaskStillAlive(token); i++) {
      var act = acts[i];
      if (!act) continue;
      var t = Number(act.type);
      if (t < 2101 || t > 2106) continue;
      if (typeof act.isOpenActivity === "function" && !act.isOpenActivity()) continue;
      var tasks = [];
      try { tasks = ob.getActivityTaskDatas(act.id) || []; } catch (e) {}
      for (var k = 0; k < tasks.length && dailyTaskStillAlive(token); k++) {
        if (Number(tasks[k].status) === 10) {
          await sendActivityRewardAsync(actModel, act.id, 0, Number(tasks[k].id), 0);
          claimed++;
          await sleep(200);
        }
      }
      if (t === 2101 && act.GetConfig) {
        var signCfg = act.GetConfig() || {};
        var sKeys = Object.keys(signCfg);
        for (var s = 0; s < sKeys.length && dailyTaskStillAlive(token); s++) {
          var sRow = signCfg[sKeys[s]];
          var idx = Number((sRow && (sRow.day || sRow.id)) || sKeys[s]);
          var rec = (Array.isArray(act.recordList) && act.recordList.indexOf(idx) >= 0) || (act.records && act.records[idx]);
          if (!rec && Number(act.score || 0) >= idx) {
            await sendActivityRewardAsync(actModel, act.id, 0, idx, 0);
            claimed++;
            await sleep(200);
          }
        }
      }
    }
    addLog("回归活动：共领取 " + claimed + " 项签到/任务奖励", claimed > 0 ? "success" : "info");
  }

  // C3: 限时兑换 + 宝库兑换 — 只返回界面真实可见的 3 个活动（限时兑换1 Type40、限时兑换2 Type1040、宝库兑换 34040）
  function getLimitTimeExchangeActs(g) {
    var actModel = g && g.OpenBoxActivityModel;
    if (!actModel) return [];
    var out = [];
    var seen = {};
    function pushAct(act, displayName) {
      if (!act || !act.id || seen[act.id]) return;
      if (typeof act.isOpenActivity === "function" && !act.isOpenActivity()) return;
      seen[act.id] = true;
      act._displayTabName = displayName;
      out.push(act);
    }
    try { pushAct(actModel.GetActivityDataByType(40), "限时兑换1"); } catch (e) {}
    try { pushAct(actModel.GetActivityDataByType(1040), "限时兑换2"); } catch (e) {}
    try { pushAct(actModel.GetActivityDataById(34040), "宝库兑换"); } catch (e) {}
    return out;
  }

  function getLimitTimeExchangeItems(g, act) {
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var cfg = (act && typeof act.GetConfig === "function" ? act.GetConfig() : null) || {};
    var adv = loadDailyAdvCfg();
    var actCfg = (adv.c3 && adv.c3[act.id]) || { order: [], enabled: {} };

    function defPriority(row) {
      var rewards = row && row.rewarditems ? row.rewarditems : [];
      var best = 99;
      for (var r = 0; r < rewards.length; r++) {
        var id = Number(rewards[r] && rewards[r].id) || 0;
        var it = itemTable[id] || {};
        var nm = translatedText(it.name, String(id));
        if ((id >= 30000000 && id < 31000000) || /幻铠|幻凯/.test(nm)) best = Math.min(best, 1);
        else if (/完美.*魂卡|传说.*魂卡/.test(nm)) best = Math.min(best, 2);
        else if (id === 301000003 || /完美.*魔兽蛋/.test(nm)) best = Math.min(best, 3);
        else if (/神谕剑石|至尊神石/.test(nm)) best = Math.min(best, 4);
        else if (id === 10400000 || /宝箱/.test(nm)) best = Math.min(best, 5);
        else if (/莱茵之血|荣耀之血|符文碎片|洗练石|百变符文/.test(nm)) best = Math.min(best, 6);
        else best = Math.min(best, 10);
      }
      return best;
    }

    var rows = Object.keys(cfg).map(function (k) { return cfg[k]; }).filter(Boolean);
    var entries = rows.map(function (row) {
      var idx = Number(row.index);
      var rNames = (row.rewarditems || []).map(function (r) {
        var it = itemTable[r.id] || {};
        return translatedText(it.name, String(r.id)) + "×" + (r.count || 1);
      }).join(" + ");
      var pNames = (row.payitems || []).map(function (p) {
        var it = itemTable[p.id] || {};
        return translatedText(it.name, String(p.id)) + "×" + (p.count || 1);
      }).join(" + ");
      var isDiamond = (row.payitems || []).some(function (p) { return Number(p.id) === 10300000; });
      var defP = defPriority(row);
      var enabled = (actCfg.enabled && typeof actCfg.enabled[idx] === "boolean") ? actCfg.enabled[idx] : true;
      var orderIdx = Array.isArray(actCfg.order) ? actCfg.order.indexOf(idx) : -1;
      return {
        idx: idx,
        row: row,
        name: rNames || ("兑换项#" + idx),
        costText: pNames || "道具",
        isDiamond: isDiamond,
        defPrio: defP,
        orderIdx: orderIdx,
        enabled: enabled
      };
    });
    entries.sort(function (a, b) {
      if (a.orderIdx >= 0 && b.orderIdx >= 0) return a.orderIdx - b.orderIdx;
      if (a.orderIdx >= 0) return -1;
      if (b.orderIdx >= 0) return 1;
      return a.defPrio - b.defPrio || a.idx - b.idx;
    });
    return entries;
  }

  function isLimitExchangeCleared(g, actId) {
    var actModel = g && g.OpenBoxActivityModel;
    var act = actModel && actModel.GetActivityDataById(actId);
    if (!act) return true;
    var entries = getLimitTimeExchangeItems(g, act).filter(function (e) { return e.enabled; });
    if (!entries.length) return true;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var maxCount = Number(e.row.count || 0);
      if (maxCount <= 0) return false;
      var bought = 0;
      try { bought = typeof act.getBuyTimes === "function" ? Number(act.getBuyTimes(e.idx)) || 0 : 0; } catch (err) {}
      if (bought < maxCount) return false;
    }
    return true;
  }

  async function runLimitTimeExchanges(g, token, onlyActId) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return 0;
    var acts = getLimitTimeExchangeActs(g);
    if (onlyActId) {
      acts = acts.filter(function (a) { return Number(a.id) === Number(onlyActId); });
    }
    var totalExchanged = 0;
    for (var i = 0; i < acts.length && dailyTaskStillAlive(token); i++) {
      var act = acts[i];
      var entries = getLimitTimeExchangeItems(g, act).filter(function (e) { return e.enabled; });
      var blockedCostIds = {};
      for (var j = 0; j < entries.length && dailyTaskStillAlive(token); j++) {
        var entry = entries[j];
        var row = entry.row;
        var idx = entry.idx;
        if (!Number.isFinite(idx)) continue;
        var pays = Array.isArray(row.payitems) ? row.payitems : [];
        if (pays.some(function (p) { return p && blockedCostIds[p.id]; })) continue;
        var maxCount = Number(row.count || 0);
        var bought = 0;
        try { bought = typeof act.getBuyTimes === "function" ? Number(act.getBuyTimes(idx)) || 0 : 0; } catch (e) {}
        var remain = maxCount > 0 ? Math.max(0, maxCount - bought) : 999999;
        if (remain <= 0) continue;
        var canOne = false;
        try {
          canOne = typeof act.isCanExchangeByIndex === "function" && !!act.isCanExchangeByIndex(idx, 1);
          if (canOne && typeof act.checkPetSlot === "function" && !act.checkPetSlot(idx, 1, false)) canOne = false;
        } catch (e) {}
        if (!canOne) {
          if (maxCount > 0) pays.forEach(function (p) { if (p && p.id) blockedCostIds[p.id] = true; });
          continue;
        }
        // 循环按每批最多 999 换光该商品限购（如至尊神石限购 10000）
        for (var bLoop = 0; bLoop < 60 && dailyTaskStillAlive(token); bLoop++) {
          bought = 0;
          try { bought = typeof act.getBuyTimes === "function" ? Number(act.getBuyTimes(idx)) || 0 : 0; } catch (e) {}
          remain = maxCount > 0 ? Math.max(0, maxCount - bought) : 999999;
          if (remain <= 0) break;
          var qty = remain;
          for (var p = 0; p < pays.length; p++) {
            var need = Number(pays[p].count || 1);
            var have = Number(ob.getItemCountById(pays[p].id)) || 0;
            if (need > 0) qty = Math.min(qty, Math.floor(have / need));
          }
          if (qty <= 0) break;
          qty = Math.min(qty, 99);
          try {
            if (typeof act.checkPetSlot === "function" && !act.checkPetSlot(idx, qty, false)) qty = 1;
          } catch (e) {}
          var rep = null;
          try {
            rep = await sendActivityRewardAsync(actModel, act.id, 0, idx, qty);
          } catch (err) {
            addLog("兑换[" + act.id + "] 异常（" + entry.name + "）：" + errorText(err), "warn");
            break;
          }
          if (rep && rep.result !== undefined && Number(rep.result) !== 0) {
            addLog("兑换[" + act.id + "] 失败（" + entry.name + "）：" + responseMessage(rep, "result=" + rep.result), "warn");
            break;
          }
          addLog("兑换[" + act.id + "]：" + entry.name + " ×" + qty, "success");
          totalExchanged += qty;
          await sleep(220);
        }
        bought = 0;
        try { bought = typeof act.getBuyTimes === "function" ? Number(act.getBuyTimes(idx)) || 0 : 0; } catch (e) {}
        if (maxCount > 0 && bought < maxCount) {
          pays.forEach(function (p) { if (p && p.id) blockedCostIds[p.id] = true; });
        }
      }
    }
    if (!onlyActId) {
      addLog("限时/宝库兑换：共完成 " + totalExchanged + " 次兑换", totalExchanged > 0 ? "success" : "info");
    }
    return totalExchanged;
  }

  // D3: 经典宝库 (Activity 8011, Type 11) — 支持配置钻石上限与宝库兑换清空自动停止
  async function runClassicTreasury8011(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return;
    var act = null;
    try { act = actModel.GetActivityDataById(8011); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("经典宝库（8011）：当前未开启");
      return;
    }
    var d3Cfg = loadDailyAdvCfg().d3;
    var cfg = (typeof act.GetConfig === "function" ? act.GetConfig() : null) || {};
    var cost = cfg.cost;
    var diaCost = cfg.diamondCost;
    var totalDraws = 0;
    var diaSpent = 0;
    for (var i = 0; i < 120 && dailyTaskStillAlive(token); i++) {
      if (d3Cfg.autoClearShop) {
        await runLimitTimeExchanges(g, token, 34040);
      }
      if (d3Cfg.stopOnShopCleared && isLimitExchangeCleared(g, 34040)) {
        addLog("经典宝库（8011）：宝库兑换（34040）勾选商品已全部清空，自动停止抽取", "success");
        break;
      }
      var haveKey = cost && cost.id ? (Number(ob.getItemCountById(cost.id)) || 0) : 0;
      if (cost && cost.count && haveKey >= Number(cost.count)) {
        var times = haveKey >= Number(cost.count) * 10 ? 10 : 1;
        await sendActivityRewardAsync(actModel, 8011, 0, times, 0);
        totalDraws += times;
        updateDailyRowBadge("classic_treasury8011", "钥匙抽×" + totalDraws, "#ffd27a");
        await sleep(260);
        continue;
      }
      if (d3Cfg.useDiamond && diaCost && diaCost.id && diaCost.count) {
        var unitDia = Number(diaCost.count) || 0;
        var remBudget = Math.max(0, Number(d3Cfg.maxDiamond || 0) - diaSpent);
        var haveDia = Number(ob.getItemCountById(diaCost.id)) || 0;
        var availDia = Math.min(remBudget, haveDia);
        if (unitDia > 0 && availDia >= unitDia) {
          var dTimes = availDia >= unitDia * 10 ? 10 : 1;
          await sendActivityRewardAsync(actModel, 8011, 0, dTimes, 1);
          diaSpent += dTimes * unitDia;
          totalDraws += dTimes;
          updateDailyRowBadge("classic_treasury8011", "抽×" + totalDraws + " / " + Math.round(diaSpent / 1000) + "k钻", "#ffd27a");
          await sleep(260);
          continue;
        }
      }
      break;
    }
    if (d3Cfg.autoClearShop && dailyTaskStillAlive(token)) {
      await runLimitTimeExchanges(g, token, 34040);
    }
    addLog("经典宝库（8011）：本轮共抽取 " + totalDraws + " 次（消耗钻石约 " + diaSpent + "）", totalDraws > 0 ? "success" : "info");
  }

  // ===== 第2批大活动：D4 一锤定音 / D5 珍宝塔+超凡战魂洗练 / D6 幸运扭蛋 / D7 飞刀夺宝 / D8 魔术狂欢 / D9 时光宝盒 =====

  function findActivity648Pack(g, act, tableName, itemId) {
    var table = g.Config && g.Config[tableName];
    var rows = table && table[act.id];
    var sgTable = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    var payTable = (g.Config && g.Config.PayItemsConfig) || {};
    var lootTable = (g.Config && g.Config.KnightsLootConfig) || {};
    if (!rows) return null;
    var found = [];
    Object.keys(rows).forEach(function (k) {
      var row = rows[k];
      var goods = row && sgTable[row.shopId];
      var pay = goods && payTable[goods.payId];
      if (!goods || !goods.switch || (goods.costId && goods.costId.length) || !pay || Number(pay.cash) !== 648) return;
      var amount = 0;
      (goods.lootId || []).forEach(function (lid) {
        var loot = lootTable[lid];
        if (!loot || !Array.isArray(loot.randomItemId)) return;
        loot.randomItemId.forEach(function (iid, idx) {
          if (Number(iid) === Number(itemId)) amount += Number(loot.randomItemNum && loot.randomItemNum[idx]) || 0;
        });
      });
      if (amount > 0) found.push({ payId: Number(goods.payId), shopId: Number(row.shopId), amount: amount, limit: Number(row.limit != null ? row.limit : -1) });
    });
    if (!found.length) return null;
    found.sort(function (a, b) { return b.amount - a.amount || b.shopId - a.shopId; });
    return found[0];
  }

  function getActivityPackRemain(act, pack) {
    if (!pack) return 0;
    if (pack.limit < 0) return 99;
    var map = (Number(act.type) === 54 ? ((act._extra || act.extra || {}).packMap || {}) : (act.buyRecords || {}));
    var bought = Number(map[pack.shopId] || 0);
    return Math.max(0, pack.limit - bought);
  }

  // D4: 一锤定音 (Type 39) — 完美魔兽蛋 > 符文碎片 > 战宠炼魂果 > 传说剑石 > 荣耀之血
  async function runSmashingEggs39(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    if (!actModel || !ob) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(39); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("一锤定音（Type 39）：当前未开启");
      return;
    }

    function pickGrandPrize(d) {
      var rows = (g.Config && g.Config.KnightsActivityType39ChooseConfig && g.Config.KnightsActivityType39ChooseConfig[d.id]) || {};
      var round = Number(d.extra && d.extra.round) || 1;
      var rewardMap = (d.extra && d.extra.rewardMap) || {};
      var list = Object.keys(rows).map(function (k) { return rows[k]; }).filter(function (c) {
        if (!c || Number(c.openTurn) > round) return false;
        if (Number(c.limit) >= 0 && Number(rewardMap[c.rewardId] || 0) >= Number(c.limit)) return false;
        return true;
      });
      if (!list.length) return null;
      function prio(c) {
        var r = (Array.isArray(c.reward) ? c.reward[0] : c.reward) || {};
        var id = Number(r.id || c.itemId || 0);
        var it = itemTable[id] || {};
        var nm = translatedText(it.name, String(id));
        if (id === 301000003 || /完美.*魔兽蛋/.test(nm)) return 1;
        if (id === 10900000 || /符文碎片/.test(nm)) return 2;
        if (/战宠炼魂果|炼魂果/.test(nm)) return 3;
        if (/传说剑石/.test(nm)) return 4;
        if (id === 11000000 || /荣耀之血/.test(nm)) return 5;
        return 20;
      }
      list.sort(function (a, b) { return prio(a) - prio(b) || Number(b.openTurn) - Number(a.openTurn); });
      return list[0];
    }

    var smashed = 0;
    for (var step = 0; step < 200 && dailyTaskStillAlive(token); step++) {
      act = actModel.GetActivityDataByType(39) || act;
      // 1. 领每日签到免费锤子
      var signCfg = (g.Config && g.Config.KnightsActivityType39SignInConfig && g.Config.KnightsActivityType39SignInConfig[act.id]) || {};
      var signDays = Object.keys(signCfg).map(Number).sort(function (a, b) { return a - b; });
      for (var sd = 0; sd < signDays.length && dailyTaskStillAlive(token); sd++) {
        var day = signDays[sd];
        if (day <= Number(act.score || 0) && (act.recordList || []).indexOf(day) < 0) {
          await sendActivityRewardAsync(actModel, act.id, 0, day, 0);
          await sleep(220);
        }
      }
      var round = Number(act.extra && act.extra.round) || 1;
      var conf = (g.Config && g.Config.KnightsActivityType39Config && g.Config.KnightsActivityType39Config[act.id] && g.Config.KnightsActivityType39Config[act.id][round]) || null;
      if (!conf) break;
      var records = act.records || {};
      var selected = Number(act.extra && act.extra.selectId) || 0;
      var complete = Object.keys(records).some(function (k) { return selected > 0 && Number(records[k]) === selected; }) || Object.keys(records).length >= 16;
      if (complete) {
        await sendActivityRewardAsync(actModel, act.id, 3, 0, 0);
        await sleep(280);
        continue;
      }
      if (!selected) {
        var wanted = pickGrandPrize(act);
        if (!wanted) break;
        await sendActivityRewardAsync(actModel, act.id, 2, Number(wanted.rewardId), 0);
        await sleep(260);
        continue;
      }
      var hasFree = conf.itemCosts && Number(ob.getItemCountById(conf.itemCosts.id)) >= Number(conf.itemCosts.count || 1);
      var hasPaid = conf.costs && Number(ob.getItemCountById(conf.costs.id)) >= Number(conf.costs.count || 1);
      if (!hasFree && !hasPaid) break;
      var targetEgg = -1;
      for (var ei = 0; ei < 16; ei++) {
        if (!Object.prototype.hasOwnProperty.call(records, ei)) { targetEgg = ei; break; }
      }
      if (targetEgg < 0) break;
      await sendActivityRewardAsync(actModel, act.id, 1, targetEgg, 0);
      smashed++;
      if (smashed % 3 === 0) updateDailyRowBadge("smashing_eggs39", "第" + round + "轮 / 砸×" + smashed, "#ffd27a");
      await sleep(220);
    }
    addLog("一锤定音（Type 39）：本轮共砸蛋 " + smashed + " 次", smashed > 0 ? "success" : "info");
  }

  // D5 辅助：判断超凡战魂与红星/彩星洗练状态
  function getTranscendentEinherjars(g) {
    var em = g && g.EinherjarModel;
    var heroMap = em && em.einherjarInfo && em.einherjarInfo.heroList;
    if (!heroMap) return [];
    var qCfg = (g.Config && g.Config.EinherjarQualityConfig) || {};
    var maxQ = 7;
    Object.keys(qCfg).forEach(function (k) { var n = Number(k); if (n > maxQ) maxQ = n; });
    return Object.values(heroMap).filter(function (h) {
      var definition = h && g.Config.EinherjarConfig[h.id];
      return h && Number(h.quality || (definition && definition.quality)) >= 8;
    });
  }

  function soulAttackTypes(g) {
    const table=g.Config.KnightsAttributeConfig||{};
    return new Set(Object.keys(table).filter(key=>{
      const cfg=table[key];
      const name=String(window.OpenBoxUtil?.ConvertLanguageToText?.(cfg.name)||translatedText(cfg.name,"")).trim();
      return /^攻击力?(加成|百分比|[%％])$/.test(name)||(Number(cfg.type)===2&&/^攻击力?$/.test(name));
    }));
  }
  function soulHasAttack(slot,types){
    return (slot.mainAttrList||[]).some(x=>types.has(String(x.type)));
  }
  function soulReady(g,hero,mode) {
    const attrs=hero?.attrLocal||[];
    if(attrs.length<(Number(hero?.refineMaxLevel)||10))return false;
    if(!attrs.every(x=>Number(x.starLv)>=(mode==="red_or_color"?7:8)))return false;
    if(mode!=="all_color_atk")return true;
    const types=soulAttackTypes(g);
    return attrs.every(x=>soulHasAttack(x,types));
  }
  function soulMode(localStar){
    const mode=recruitPowerCaps.einherjarMode;
    return mode==="all_color_atk"?mode:mode==="all_color"||Number(localStar)===8?"all_color":"red_or_color";
  }
  function soulLabel(mode){
    return mode==="all_color_atk"?"全彩星＋主属性攻击百分比":mode==="all_color"?"全彩星":"全红/彩星";
  }

  class SoulRollbackStop extends Error {}
  function soulRollbackPlan(table,quality,attrs,gold,diamonds){
    const map={};
    let goldUsed=0,diamondUsed=0;
    for(const a of attrs){
      const row=table?.[a.starLv]?.[quality],normal=row?.rollBackCost?.[0],alt=row?.rollBackDiamondCost?.[0];
      const index=a.serverAttrIndex;
      if(!Number.isSafeInteger(index)||index<0||index in map||Number(normal?.id)!==GOLD_ITEM_ID||!(normal.count>0))
        throw new SoulRollbackStop("回退配置或槽位异常");
      if(gold>=goldUsed+Number(normal.count)){
        goldUsed+=Number(normal.count);map[index]=0;
      }else{
        if(Number(alt?.id)!==DIAMOND_ITEM_ID||!(alt.count>0))throw new SoulRollbackStop("未读取到钻石回退价格");
        diamondUsed+=Number(alt.count);map[index]=1;
      }
    }
    if(!(diamonds>=diamondUsed)&&diamondUsed>0)
      throw new SoulRollbackStop("回退金币不足，需 "+diamondUsed+" 钻，当前 "+diamonds+" 钻");
    return {map,goldUsed,diamondUsed};
  }

  async function refineEinherjarKeepRedOrColor(g, token, heroUid, minStarLv) {
    var em = g && g.EinherjarModel;
    var ob = g && g.OpenBoxModel;
    if (!em || !ob || typeof em.getHero !== "function") return;
    var eMode = recruitPowerCaps.einherjarMode || "red_or_color";
    var targetStar = (eMode === "all_color" || eMode === "all_color_atk" || Number(minStarLv) === 8) ? 8 : 7;
    function isAllowed(attr) { return Number(attr && attr.starLv) >= targetStar; } // 红星7 / 彩星8
    function hasCost(cost) {
      return !!cost && Number(cost.id) > 0 && Number(cost.count) > 0 && (Number(ob.getItemCountById(cost.id)) || 0) >= Number(cost.count);
    }
    function getRefCost(hero) {
      try { return g.Config.EinherjarRefineConfig[(hero.attrLocal || []).length][hero.quality].refineCost[0]; } catch (e) { return null; }
    }
    function planBack(hero,attrs){
      return soulRollbackPlan(g.Config.EinherjarRefineStarConfig,hero.quality,attrs,
        Number(ob.getItemCountById(GOLD_ITEM_ID)),Number(ob.getItemCountById(DIAMOND_ITEM_ID)));
    }
    async function waitCond(fn, ms) {
      var end = Date.now() + (ms || 4000);
      while (Date.now() < end && dailyTaskStillAlive(token)) {
        try { if (fn()) return true; } catch (e) {}
        await sleep(100);
      }
      return false;
    }

    var rounds = 0;
    for (var step = 0; step < 400 && dailyTaskStillAlive(token); step++) {
      var hero = em.getHero(heroUid);
      if (!hero) break;
      var attrs = hero.attrLocal || [];
      var maxLv = Number(hero.refineMaxLevel) || 10;
      if (attrs.length >= maxLv) {
        var low = attrs.filter(function (a) { return !isAllowed(a); });
        if (!low.length) {
          addLog("超凡战魂星级检查：全部 " + attrs.length + " 条星级达标（" + (targetStar >= 8 ? "全彩星" : "红星/彩星") + "）！", "success");
          if (eMode === "all_color_atk" && typeof em.requestRefiningReset === "function" && typeof em.getRefineResetState === "function") {
            const types=soulAttackTypes(g);
            if(!types.size){addLog("未识别攻击力加成，暂停洗练","warn");return;}
            const slotHasAtk=a=>a&&soulHasAttack(a,types);
            for (var si = 0; si < attrs.length && dailyTaskStillAlive(token); si++) {
              var sa = attrs[si];
              if (!sa || Number(sa.starLv) !== 8 || slotHasAtk(sa)) continue;
              for (var rr = 0; rr < 200 && dailyTaskStillAlive(token); rr++) {
                var stReset = em.getRefineResetState(heroUid, sa.serverAttrIndex);
                if (!stReset || !hasCost(stReset.cost)) break;
                if (slotHasAtk(stReset.attr)) break;
                var fp = typeof em.refineResetFingerprint === "function" ? em.refineResetFingerprint(stReset.attr) : "";
                var rRes = await Promise.race([
                  new Promise(function (resolve) { em.requestRefiningReset(heroUid, sa.serverAttrIndex, fp, resolve); }),
                  new Promise(function (resolve) { setTimeout(function () { resolve({ result: 1 }); }, 12000); })
                ]);
                if (rRes && rRes.result !== undefined && Number(rRes.result) !== 0) break;
                await sleep(140);
                var afterSt = em.getRefineResetState(heroUid, sa.serverAttrIndex);
                if (afterSt && afterSt.attr && slotHasAtk(afterSt.attr)) {
                  addLog("彩星洗练：槽位 #" + (sa.serverAttrIndex + 1) + " 已洗出主属性攻击百分比！", "success");
                  break;
                }
              }
            }
          }
          break;
        }
        planBack(hero,low); // 解锁前先核对整批费用，解锁后按最新余额重新计算。
        var lockedLow = low.filter(function (a) { return a.isLock; });
        for (var li = 0; li < lockedLow.length && dailyTaskStillAlive(token); li++) {
          em.clickChangeRefiningLock(heroUid, lockedLow[li].serverAttrIndex);
          await waitCond(function () {
            var r = (em.getHero(heroUid).attrLocal || []).find(function (x) { return Number(x.serverAttrIndex) === Number(lockedLow[li].serverAttrIndex); });
            return r && !r.isLock;
          }, 2500);
        }
        hero = em.getHero(heroUid);
        low = (hero.attrLocal || []).filter(function (a) { return !isAllowed(a) && !a.isLock; });
        if (!low.length) break;
        var beforeBack = hero.attrLocal.length;
        if(!dailyTaskStillAlive(token))return;
        const plan=planBack(hero,low);
        addLog("战魂回退 "+low.length+" 条，预计 "+plan.goldUsed+" 金币、"+plan.diamondUsed+" 钻","info");
        em.requestBackRefining(heroUid,plan.map);
        var backed = await waitCond(function () {
          var next = em.getHero(heroUid);
          return next && next.attrLocal.length < beforeBack;
        }, 6000);
        if (!backed) throw new SoulRollbackStop("战魂回退未确认，请核对余额与槽位");
        continue;
      }
      var cost = getRefCost(hero);
      if (!hasCost(cost)) {
        addLog("超凡战魂洗练：魂核/洗练材料不足，已停止（本轮洗练 " + rounds + " 次）", "info");
        break;
      }
      var beforeLen = hero.attrLocal.length;
      em.requestRefining(heroUid);
      var added = await waitCond(function () {
        var next = em.getHero(heroUid);
        return next && next.attrLocal.length > beforeLen;
      }, 6000);
      if (!added) break;
      var addedAttr = em.getHero(heroUid).attrLocal[beforeLen];
      rounds++;
      if (rounds % 3 === 0) {
        var keepCnt = (em.getHero(heroUid).attrLocal || []).filter(isAllowed).length;
        updateDailyRowBadge("pagoda_einherjar48", "洗练×" + rounds + " (红彩" + keepCnt + "/" + maxLv + ")", "#ffd27a");
      }
      if (addedAttr && isAllowed(addedAttr) && !addedAttr.isLock) {
        em.clickChangeRefiningLock(heroUid, addedAttr.serverAttrIndex);
        await waitCond(function () {
          var r = (em.getHero(heroUid).attrLocal || []).find(function (x) { return Number(x.serverAttrIndex) === Number(addedAttr.serverAttrIndex); });
          return r && r.isLock;
        }, 2500);
      }
      await sleep(160);
    }
  }

  // D5: 珍宝塔 (Type 48) -> 领免费令/买珍宝礼包爬塔 -> 开完美战魂选择包 -> 合成超凡战魂或拿60000魂核洗练
  async function runPagoda48AndEinherjar(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var em = g.EinherjarModel;
    if (!actModel || !ob) {
      setDailyStopReason("pagoda_einherjar48", "停：模块未就绪", "#ffd27a");
      return;
    }
    var d5Cfg = Object.assign({
      buyPack: true,
      minStarLv: 7,
      skipIfDone: false,
      packPlans: null
    }, loadDailyAdvCfg().d5 || {});
    const mode=soulMode(d5Cfg.minStarLv), label=soulLabel(mode);
    const firstSoul=()=>getTranscendentEinherjars(g)[0];
    const reached=()=>soulReady(g,firstSoul(),mode);
    const hadRed=soulReady(g,firstSoul(),"red_or_color");
    if(reached()||(hadRed&&d5Cfg.skipIfDone)){
      setDailyStopReason("pagoda_einherjar48",reached()?"已达标："+label:"按设置跳过：已全红/彩星","#a8df9b");
      return;
    }
    if(hadRed){
      await refineEinherjarKeepRedOrColor(g,token,Number(firstSoul().uid),8);
      const done=reached();
      setDailyStopReason("pagoda_einherjar48",(done?"已达标：":"未达标，检查材料和洗练日志：")+label,done?"#a8df9b":"#ffd27a");
      return;
    }
    var pPlans = buildPackPlans(PAGODA48_PACK_DEFS, d5Cfg.packPlans);
    var pUsed = {};
    var pFailed = {};
    var packsBought = 0;
    var draws = 0;

    async function checkPagodaSouls() {
      async function refineOwned() {
        var owned = getTranscendentEinherjars(g);
        if (!owned.length) return false;
        var hero = owned[0];
        if (String(em.einherjarInfo.wearUid) !== String(hero.uid)) {
          var worn = await gameRpc(em, 11505, { uid: hero.uid }, 15000);
          if (!rpcSucceeded(worn)) throw new Error("超凡战魂出战失败");
          em.einherjarInfo.wearUid = hero.uid;
          addLog("珍宝塔（D5）：超凡战魂已出战", "success");
        }
        if (reached()) return true;
        await refineEinherjarKeepRedOrColor(g, token, Number(hero.uid), d5Cfg.minStarLv);
        return reached();
      }
      if (await refineOwned()) return true;
      var items = g.Config.KnightsItemConfig || {};
      var selections = g.Config.KnightsUseItemSelectConfig || {};
      var definitions = g.Config.EinherjarConfig || {};
      var boxes = Object.values(items).filter(function (item) {
        return Number(item.useType) === 5 &&
          /完美战魂.*选择/.test(translatedText(item.name, ""));
      });
      function perfectHeroes() {
        return Object.values(em.einherjarInfo.heroList || {}).filter(function (hero) {
          return hero && Number(hero.quality) === 7;
        });
      }
      async function composeIfReady() {
        if (getTranscendentEinherjars(g).length) return;
        var heroes = perfectHeroes();
        if (heroes.length < 6) return;
        addLog("珍宝塔（D5）：已有6个完美战魂，尝试合成超凡战魂", "info");
        var materialIds = heroes.slice(1, 6).map(function (hero) { return Number(hero.uid); });
        var reply = await gameRpc(em, 11504, {
          mainId: Number(heroes[0].uid), subIds: materialIds
        }, 15000);
        if (!rpcSucceeded(reply)) throw new Error("超凡战魂合成请求失败");
        materialIds.forEach(function (uid) { delete em.einherjarInfo.heroList[uid]; });
        if (reply.isSuccess && reply.hero) {
          delete em.einherjarInfo.heroList[heroes[0].uid];
          em.einherjarInfo.heroList[reply.hero.uid] = reply.hero;
          em.parseHeroData(reply.hero);
          em.checkIsNewEinherjar(reply.hero.id);
          addLog("珍宝塔（D5）：服务器确认超凡战魂合成成功", "success");
          await refineOwned();
        } else {
          addLog("珍宝塔（D5）：服务器返回合成未成功，重新检查剩余材料", "warn");
        }
      }
      await composeIfReady();
      for (var i = 0; i < boxes.length && dailyTaskStillAlive(token); i++) {
        var box = boxes[i];
        var rewards = ((selections[box.useArg] || {}).rewards || []);
        var count = Number(ob.getItemCountById(box.id)) || 0;
        for (var n = 0; n < count && dailyTaskStillAlive(token); n++) {
          if (reached()) return true;
          var trans = getTranscendentEinherjars(g).length > 0;
          var index = -1;
          if (trans) {
            index = rewards.findIndex(function (reward) {
              return Number(reward.id) === 14200000 ||
                /魂核/.test(translatedText((items[reward.id] || {}).name, ""));
            });
          } else {
            var unlocked = (em.einherjarInfo.activatedCardIds || []).map(Number);
            var candidates = rewards.map(function (reward, index) {
              var name = translatedText((items[reward.id] || {}).name, "");
              var heroId = Object.keys(definitions).find(function (id) {
                var hero = definitions[id];
                var heroName = translatedText(hero.name, "");
                return Number(hero.quality) === 7 && heroName &&
                  (name === heroName || name === heroName + "战魂");
              });
              return { index: index, heroId: Number(heroId) || 0 };
            }).filter(function (entry) { return entry.heroId > 0; });
            var candidate = candidates.find(function (entry) {
              return unlocked.indexOf(entry.heroId) < 0;
            }) || candidates[0];
            if (candidate) index = candidate.index;
          }
          if (index < 0) break;
          addLog("珍宝塔（D5）：开启1个完美战魂选择包，选择" +
            (trans ? "魂核" : translatedText((items[rewards[index].id] || {}).name, "完美战魂")), "info");
          var reply = await gameRpc(ob, 10025, { index: box.id, count: 1, selects: [index] }, 15000);
          if (!rpcSucceeded(reply)) throw new Error("完美战魂选择包开启失败");
          await sleep(600);
          await composeIfReady();
          if (await refineOwned()) return true;
        }
      }
      var list = getTranscendentEinherjars(g);
      if (list.length && !reached()) {
        await refineEinherjarKeepRedOrColor(g, token, Number(list[0].uid), d5Cfg.minStarLv);
      }
      return reached();
    }
    if (await checkPagodaSouls()) {
      setDailyStopReason("pagoda_einherjar48", "完成："+label, "#a8df9b");
      return;
    }

    var existingSoul = getTranscendentEinherjars(g)[0];
    if (existingSoul) {
      var refineTable = g.Config.EinherjarRefineConfig || {};
      var refineRow = (refineTable[(existingSoul.attrLocal || []).length] || {})[existingSoul.quality];
      var refineCost = refineRow && refineRow.refineCost && refineRow.refineCost[0];
      var coreStock = Number(ob.getItemCountById(14200000)) || 0;
      if (coreStock > 0 && (!refineCost ||
        (Number(ob.getItemCountById(refineCost.id)) || 0) >= Number(refineCost.count))) {
        addLog("珍宝塔（D5）：已有超凡战魂且魂核充足，但精炼未完成；暂停爬塔，请检查精炼日志", "warn");
        setDailyStopReason("pagoda_einherjar48", "停：已有魂核，精炼未成功，暂停爬塔", "#ffd27a");
        return;
      }
      addLog("珍宝塔（D5）：现有魂核不足以继续精炼，开始补充材料", "info");
    }

    // 1. 跑珍宝塔领免费礼 + 买珍宝礼包 + 抽奖与领积分奖
    var act = null;
    try { act = actModel.GetActivityDataByType(48); } catch (e) {}
    if (act && (typeof act.isOpenActivity !== "function" || act.isOpenActivity())) {
      var shop48 = (g.Config && g.Config.KnightsActivityType48ShopConfig && g.Config.KnightsActivityType48ShopConfig[act.id]) || {};
      // 1a. 先领免费每日珍宝令 (450000)
      try {
        var boughtFree = (act.buyRecords && Number(act.buyRecords[450000])) || 0;
        var limFree = (shop48[450000] && Number(shop48[450000].limit)) || 1;
        if (boughtFree < limFree && typeof ob.sendBuyGoods === "function") {
          ob.sendBuyGoods(450000, limFree - boughtFree);
          addLog("珍宝塔（D5）：已领取免费珍宝令(450000)", "success");
          await sleep(360);
        }
      } catch (e) {}

      var base = (g.Config && g.Config.KnightsActivityType48BaseConfig && g.Config.KnightsActivityType48BaseConfig[act.id]) || {};
      var paidCost = base.cost;
      var freeCost = base.freeCost || base.itemCost;
      var packExhausted = false;

      for (var step = 0; step < 500 && dailyTaskStillAlive(token); step++) {
        act = actModel.GetActivityDataByType(48) || act;
        // 领积分奖
        var credits = (g.Config && g.Config.KnightsActivityType48CreditConfig && g.Config.KnightsActivityType48CreditConfig[act.id]) || {};
        var eligible = Object.keys(credits).map(Number).sort(function (a, b) { return a - b; }).filter(function (n) {
          return n <= Number(act.score || 0) && (act.recordList || []).indexOf(n) < 0;
        });
        if (eligible.length) {
          await sendActivityRewardAsync(actModel, act.id, 0, eligible[0], 0);
          await sleep(220);
          continue;
        }
        var avail = (paidCost ? Math.floor((Number(ob.getItemCountById(paidCost.id)) || 0) / Number(paidCost.count || 1)) : 0) +
          (freeCost ? Math.floor((Number(ob.getItemCountById(freeCost.id)) || 0) / Number(freeCost.count || 1)) : 0);
        if (avail <= 0) {
          if (d5Cfg.buyPack && !packExhausted) {
            // 同步活动内单档限购到 pFailed
            PAGODA48_PACK_DEFS.forEach(function (d) {
              var sRow = shop48[d.id];
              var sLim = sRow ? Number(sRow.limit || 0) : 0;
              var sBought = (act.buyRecords && Number(act.buyRecords[d.id])) || 0;
              if (sLim > 0 && sLim < 9000 && sBought >= sLim) pFailed[d.id] = true;
            });
            var bRes = await buyNextConfiguredPack(g, PAGODA48_PACK_DEFS, pPlans, pUsed, pFailed, "珍宝塔(D5)", "珍宝令不足");
            if (bRes.ok) {
              packsBought += bRes.qty;
              continue;
            } else {
              packExhausted = true;
            }
          }
          break;
        }
        var batch = avail >= 10 ? 10 : 1;
        await sendActivityRewardAsync(actModel, act.id, 1, batch, 0);
        var previousDraws = draws;
        draws += batch;
        if (Math.floor(draws / 10) > Math.floor(previousDraws / 10) && await checkPagodaSouls()) break;
        updateDailyRowBadge("pagoda_einherjar48", "爬塔×" + draws + (packsBought ? (" 购包" + packsBought) : ""), "#ffd27a");
        await sleep(260);
      }
      addLog("珍宝塔（Type 48）：本轮爬塔抽奖 " + draws + " 次，购珍宝礼包 " + packsBought + " 份，并领取全部积分奖", (draws + packsBought) > 0 ? "success" : "info");
    } else {
      addLog("珍宝塔（D5）：当前未开启 Type 48 珍宝塔活动，跳过爬塔直接检查战魂箱/洗练", "info");
    }

    await checkPagodaSouls();
    var transList = getTranscendentEinherjars(g);
    setDailyStopReason("pagoda_einherjar48",
      "停：爬塔×" + draws + (packsBought ? (" 购包" + packsBought) : "") + (transList.length ? " 已洗超凡" : " 无超凡战魂"),
      "#a8df9b");
  }

  // 通用活动商店检测与兑换（D6 幸运扭蛋 / D7 飞刀夺宝[2层storey嵌套] / D9 时光宝盒）
  function getActivityShopEntries(g, act, shopCfg, getCountFn, prioKey) {
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var adv = loadDailyAdvCfg();
    var pCfg = (prioKey && adv[prioKey]) || { order: [], enabled: {} };
    var entries = [];

    function pushRow(row, fallbackIdx, storeyNum) {
      if (!row || typeof row !== "object") return;
      if (typeof act.isShowShopItem === "function" && !act.isShowShopItem(row)) return;
      var idx = Number(row.index != null ? row.index : fallbackIdx);
      var st = Number(row.storey != null ? row.storey : (storeyNum || 0));
      var key = st > 0 ? (st + ":" + idx) : String(idx);
      var rewards = row.rewards || row.rewardItems || row.rewarditems || (row.reward ? [row.reward] : []);
      var pays = row.payItems || row.payitems || row.cost || [];
      var rName = rewards.map(function (r) {
        var it = itemTable[r.id] || {};
        return translatedText(it.name, String(r.id)) + "×" + (r.count || 1);
      }).join("+") || ("商品#" + idx);
      if (st > 0) rName = "[第" + st + "层] " + rName;
      var pName = (Array.isArray(pays) ? pays : [pays]).filter(Boolean).map(function (p) {
        var it = itemTable[p.id] || {};
        return translatedText(it.name, String(p.id)) + "×" + (p.count || 1);
      }).join("+");
      var limit = Number(row.count != null ? row.count : (row.limit != null ? row.limit : 0));
      var bought = 0;
      try { bought = Number(getCountFn(idx, st)) || 0; } catch (e) {}
      var enabled = (pCfg.enabled && typeof pCfg.enabled[key] === "boolean")
        ? pCfg.enabled[key]
        : ((pCfg.enabled && typeof pCfg.enabled[idx] === "boolean") ? pCfg.enabled[idx] : true);
      var orderIdx = Array.isArray(pCfg.order) ? pCfg.order.indexOf(key) : -1;
      if (orderIdx < 0 && Array.isArray(pCfg.order)) orderIdx = pCfg.order.indexOf(idx);
      entries.push({
        key: key,
        idx: idx,
        storey: st,
        row: row,
        name: rName,
        costLabel: pName || "活动币",
        pays: Array.isArray(pays) ? pays : (pays ? [pays] : []),
        limit: limit,
        bought: bought,
        remain: limit > 0 ? Math.max(0, limit - bought) : 999,
        enabled: enabled,
        orderIdx: orderIdx
      });
    }

    Object.keys(shopCfg || {}).forEach(function (k) {
      var val = shopCfg[k];
      if (!val || typeof val !== "object") return;
      // 判断是否为 2 层嵌套结构（如飞刀夺宝 KnightsActivityType54ShopConfig[actId][storey][index]）
      var isDirectRow = !!(val.rewards || val.rewardItems || val.rewarditems || val.reward || val.payItems || val.payitems || val.cost);
      if (isDirectRow) {
        pushRow(val, k, 0);
      } else {
        Object.keys(val).forEach(function (subK) {
          var subRow = val[subK];
          if (subRow && typeof subRow === "object") pushRow(subRow, subK, Number(k) || 0);
        });
      }
    });

    entries.sort(function (a, b) {
      if (a.orderIdx >= 0 && b.orderIdx >= 0) return a.orderIdx - b.orderIdx;
      if (a.orderIdx >= 0) return -1;
      if (b.orderIdx >= 0) return 1;
      if (a.storey !== b.storey) return a.storey - b.storey;
      return a.idx - b.idx;
    });
    return entries;
  }

  function isActShopCleared(g, act, shopCfg, getCountFn, prioKey, failedKeys) {
    var fk = failedKeys || {};
    var list = getActivityShopEntries(g, act, shopCfg, getCountFn, prioKey).filter(function (e) {
      return e.enabled && e.limit > 0 && !fk[e.key];
    });
    if (!list.length) return true;
    return list.every(function (e) { return e.remain <= 0; });
  }

  function canAffordAnyEnabledShopItem(g, act, shopCfg, getCountFn, prioKey, failedKeys) {
    var ob = g && g.OpenBoxModel;
    if (!ob) return false;
    var fk = failedKeys || {};
    var list = getActivityShopEntries(g, act, shopCfg, getCountFn, prioKey).filter(function (e) {
      if (!e.enabled || e.remain <= 0 || fk[e.key]) return false;
      if (e.storey > 0 && typeof act.getShopStory === "function" && e.storey > Number(act.getShopStory())) return false;
      return true;
    });
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e.pays.length) continue;
      var ok = e.pays.every(function (p) {
        return (Number(ob.getItemCountById(p.id)) || 0) >= Number(p.count || 1);
      });
      if (ok) return true;
    }
    return false;
  }

  function skipUnexchangeableAffordableItems(g, act, shopCfg, getCountFn, prioKey, failedKeys, label) {
    var ob = g && g.OpenBoxModel;
    if (!ob || !failedKeys) return 0;
    var list = getActivityShopEntries(g, act, shopCfg, getCountFn, prioKey).filter(function (e) {
      if (!e.enabled || e.remain <= 0 || failedKeys[e.key]) return false;
      if (e.storey > 0 && typeof act.getShopStory === "function" && e.storey > Number(act.getShopStory())) return false;
      return true;
    });
    var skipped = 0;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e.pays.length) continue;
      var ok = e.pays.every(function (p) {
        return (Number(ob.getItemCountById(p.id)) || 0) >= Number(p.count || 1);
      });
      if (ok) {
        failedKeys[e.key] = true;
        skipped++;
        addLog(label + "：当前项【" + e.name + "】币够但暂无法兑换，已跳过并降级继续兑换其余商品", "warn");
      }
    }
    return skipped;
  }

  async function exchangeActShop(g, token, act, moduleId, shopCfg, getCountFn, prioKey, label, failedKeys) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    var fk = failedKeys || {};
    var list = getActivityShopEntries(g, act, shopCfg, getCountFn, prioKey).filter(function (e) {
      return e.enabled && e.remain > 0 && !fk[e.key];
    });
    var count = 0;
    for (var i = 0; i < list.length && dailyTaskStillAlive(token); i++) {
      var e = list[i];
      if (e.storey > 0 && typeof act.getShopStory === "function" && e.storey > Number(act.getShopStory())) continue;
      var qty = e.remain;
      for (var p = 0; p < e.pays.length; p++) {
        var need = Number(e.pays[p].count || 1);
        var have = Number(ob.getItemCountById(e.pays[p].id)) || 0;
        if (need > 0) qty = Math.min(qty, Math.floor(have / need));
      }
      if (qty <= 0) {
        continue;
      }
      qty = Math.min(qty, 99);
      var beforeCnt = 0;
      try { beforeCnt = Number(getCountFn(e.idx, e.storey)) || 0; } catch (err) {}
      var reqIdx = (e.storey > 0 && typeof act.getShopKey === "function") ? act.getShopKey(e.storey, e.idx) : e.idx;
      var reply = null;
      try {
        reply = await sendActivityRewardAsync(actModel, act.id, moduleId, reqIdx, qty);
      } catch (err) {
        if (/socket|disconnected|network|timeout|超时|断线|未登录|请先登录/i.test(errorText(err))) {
          addLog(label + "商店连接异常，停止本次兑换及补购，请恢复登录后重试：" + errorText(err), "warn");
          throw err;
        }
        fk[e.key] = true;
        addLog(label + "商店兑换异常（" + e.name + "，已跳过本项避免死循环）：" + errorText(err), "warn");
        continue;
      }
      if (reply && reply.result !== undefined && Number(reply.result) !== 0) {
        fk[e.key] = true;
        addLog(label + "商店兑换失败（" + e.name + "，已跳过本项）：" + responseMessage(reply, "result=" + reply.result), "warn");
        continue;
      }
      await sleep(280);
      var afterCnt = beforeCnt;
      try { afterCnt = Number(getCountFn(e.idx, e.storey)) || 0; } catch (err) {}
      if (e.limit > 0 && afterCnt <= beforeCnt) {
        fk[e.key] = true;
        addLog(label + "商店兑换未生效（" + e.name + "，已购次数未增加，已跳过避免重复买礼包）", "warn");
        continue;
      }
      addLog(label + "商店兑换：" + e.name + " ×" + qty, "success");
      count += qty;
    }
    return count;
  }

  async function openGashapon52Chests(g, token, base) {
    var ob = g && g.OpenBoxModel;
    if (!ob) return 0;
    var boxIds = (base && Array.isArray(base.reward) && base.reward.length)
      ? base.reward
      : [15400013, 15400012, 15400004, 15400003];
    var totalOpened = 0;
    for (var i = 0; i < boxIds.length && dailyTaskStillAlive(token); i++) {
      var bid = Number(boxIds[i]) || 0;
      if (!bid) continue;
      for (var tries = 0; tries < 20 && dailyTaskStillAlive(token); tries++) {
        var cnt = Number(ob.getItemCountById(bid)) || 0;
        if (cnt <= 0) break;
        var batch = Math.min(cnt, 999);
        try {
          await gameRpc(ob, 10025, { index: bid, count: batch, selects: null }, 15000);
          totalOpened += batch;
          await sleep(220);
        } catch (e) { break; }
      }
    }
    if (totalOpened > 0) {
      addLog("幸运扭蛋：已自动开启扭蛋宝箱 × " + totalOpened + "，准备用开出的扭蛋币兑换商店", "success");
    }
    return totalOpened;
  }

  // D6: 幸运扭蛋 (Type 52) — 先开扭蛋宝箱拿扭蛋币，一直买礼包直到勾选商店清空
  async function runGashapon52UntilCleared(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(52); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("幸运扭蛋（Type 52）：当前未开启");
      return;
    }
    var base = (g.Config && g.Config.KnightsActivityType52BaseConfig && g.Config.KnightsActivityType52BaseConfig[act.id]) || {};
    var costId = Number(base.cost && base.cost.id) || 15400001;
    var costCnt = Number(base.cost && base.cost.count) || 1;
    var freeId = Number(base.freeCost && base.freeCost.id) || 0;
    var pack = findActivity648Pack(g, act, "KnightsActivityType52ShopConfig", costId);
    var boughtPacks = 0;
    var draws = 0;
    var failedKeys = {};
    while (dailyTaskStillAlive(token)) {
      act = actModel.GetActivityDataByType(52) || act;
      // 先把底部 4 种扭蛋宝箱全部打开，开出扭蛋币再去商店兑换
      await openGashapon52Chests(g, token, base);
      var shopCfg = (typeof act.getExchangeShopConfig === "function" ? act.getExchangeShopConfig() : null) || {};
      var getCnt = function (idx) { return typeof act.getExchangeCount === "function" ? act.getExchangeCount(idx) : 0; };
      await exchangeActShop(g, token, act, act.MODULE_EXCHANGE != null ? act.MODULE_EXCHANGE : 1, shopCfg, getCnt, "d6", "幸运扭蛋", failedKeys);
      if (isActShopCleared(g, act, shopCfg, getCnt, "d6", failedKeys)) {
        addLog("幸运扭蛋（Type 52）：勾选商品已全部清空，自动停止（购包 " + boughtPacks + " 次，扭蛋 " + draws + " 次）", "success");
        break;
      }
      if (canAffordAnyEnabledShopItem(g, act, shopCfg, getCnt, "d6", failedKeys)) {
        addLog("幸运扭蛋：当前活动币已足够兑换但未能继续兑换，停止补购礼包避免浪费", "warn");
        break;
      }
      var tickets = Math.floor((Number(ob.getItemCountById(costId)) || 0) / costCnt) + (freeId ? (Number(ob.getItemCountById(freeId)) || 0) : 0);
      if (tickets <= 0) {
        if (!pack) { addLog("幸运扭蛋：未找到 648 扭蛋礼包配置，停止", "warn"); break; }
        if (getActivityPackRemain(act, pack) <= 0) { addLog("幸运扭蛋：648 扭蛋礼包已达限购上限，停止", "info"); break; }
        if (boughtPacks >= 200) { addLog("幸运扭蛋：已达单轮 200 包安全上限，停止", "warn"); break; }
        addLog("幸运扭蛋：道具不足，买 648 扭蛋礼包（第 " + (boughtPacks + 1) + " 次）", "success");
        var pr = await voucherPayOnce(pack.payId, 1, "幸运扭蛋648礼包");
        if (!pr.ok) { addLog("幸运扭蛋买礼包失败：" + pr.reason, "warn"); break; }
        boughtPacks++;
        await sleep(800);
        continue;
      }
      // 一次最多连续扭 10 次后再开箱+兑换，减少无效循环
      for (var dStep = 0; dStep < 10 && dailyTaskStillAlive(token); dStep++) {
        act = actModel.GetActivityDataByType(52) || act;
        tickets = Math.floor((Number(ob.getItemCountById(costId)) || 0) / costCnt) + (freeId ? (Number(ob.getItemCountById(freeId)) || 0) : 0);
        if (tickets <= 0) break;
        var pity = Number(act.record || 0) >= Math.max(1, Number(base.basePoint) || 350);
        var mult = pity ? 1 : Math.min(3, tickets);
        await sendActivityRewardAsync(actModel, act.id, act.MODULE_DRAW != null ? act.MODULE_DRAW : 0, mult, 0);
        draws += mult;
        updateDailyRowBadge("gashapon52", "扭蛋×" + draws + " / 购包" + boughtPacks, "#ffd27a");
        await sleep(200);
      }
    }
  }

  // D7: 飞刀夺宝 (Type 54) — 一直买礼包爬到 100 层，然后按优先级兑换商店
  async function runKnife54To100AndShop(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(54); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("飞刀夺宝（Type 54）：当前未开启");
      return;
    }
    var base = (g.Config && g.Config.KnightsActivityType54BaseConfig && g.Config.KnightsActivityType54BaseConfig[act.id]) || {};
    var costId = Number(base.cost && base.cost.id) || 15454003;
    var costCnt = Number(base.cost && base.cost.count) || 1;
    var freeId = Number(base.freeCost && base.freeCost.id) || 0;
    var pack = findActivity648Pack(g, act, "KnightsActivityType54PackageConfig", costId);
    var boughtPacks = 0;
    var throws = 0;
    while (dailyTaskStillAlive(token)) {
      act = actModel.GetActivityDataByType(54) || act;
      // 领任务奖与次数奖
      try {
        var tasks = typeof act.getTaskDatas === "function" ? (act.getTaskDatas() || []) : [];
        if (tasks.some(function (t) { return Number(t.status) === 10; })) {
          await sendActivityRewardAsync(actModel, act.id, 3, 0, 0);
          await sleep(200);
        }
        var timesCfg = (g.Config && g.Config.KnightsActivityType54TimesConfig && g.Config.KnightsActivityType54TimesConfig[act.id] && g.Config.KnightsActivityType54TimesConfig[act.id][1]) || {};
        var extra = act._extra || act.extra || {};
        if (Object.keys(timesCfg).some(function (k) { return Number(k) > Number(extra.timesGot || 0) && Number(k) <= Number(act.score || 0); })) {
          await sendActivityRewardAsync(actModel, act.id, 4, 0, 0);
          await sleep(200);
        }
      } catch (e) {}
      var curLv = 0;
      try { curLv = Number(typeof act.getLevel === "function" ? act.getLevel(true) : ((act._extra || act.extra || {}).round || 0)) || 0; } catch (e) {}
      if (curLv >= 100) {
        addLog("飞刀夺宝（Type 54）：已爬到第 " + curLv + " 层，停止飞刀进入商店兑换", "success");
        break;
      }
      var have = (Number(ob.getItemCountById(costId)) || 0) + (freeId ? (Number(ob.getItemCountById(freeId)) || 0) : 0);
      if (have < costCnt) {
        if (!pack) { addLog("飞刀夺宝：未找到 648 礼包配置，停止", "warn"); break; }
        if (getActivityPackRemain(act, pack) <= 0) { addLog("飞刀夺宝：648 礼包已达限购上限，进入商店兑换", "info"); break; }
        if (boughtPacks >= 200) { addLog("飞刀夺宝：已达单轮 200 包安全上限，进入商店兑换", "warn"); break; }
        addLog("飞刀夺宝：飞刀不足（当前第 " + curLv + " 层），买 648 礼包（第 " + (boughtPacks + 1) + " 次）", "success");
        var pr = await voucherPayOnce(pack.payId, 1, "飞刀夺宝648礼包");
        if (!pr.ok) { addLog("飞刀夺宝买礼包失败：" + pr.reason, "warn"); break; }
        boughtPacks++;
        await sleep(800);
        continue;
      }
      var hit = ((act._extra || act.extra || {}).hitIndexes) || [];
      var targetIdx = -1;
      for (var hi = 0; hi < 7; hi++) {
        if (hit.indexOf(hi) < 0) { targetIdx = hi; break; }
      }
      if (targetIdx < 0) { await sleep(300); continue; }
      await sendActivityRewardAsync(actModel, act.id, 1, targetIdx, 0);
      throws++;
      if (throws % 5 === 0) updateDailyRowBadge("knife54", "第" + curLv + "/100层 / 刀×" + throws, "#ffd27a");
      await sleep(160);
    }
    // 爬完后按 D7 优先级兑换商店
    act = actModel.GetActivityDataByType(54) || act;
    var shopCfg = (typeof act.getShopConfig === "function" ? act.getShopConfig() : null) || {};
    var getCnt = function (idx, st) {
      return typeof act.getShopItemBuyCount === "function" ? act.getShopItemBuyCount(st, idx) : 0;
    };
    await exchangeActShop(g, token, act, 2, shopCfg, getCnt, "d7", "飞刀夺宝");
    addLog("飞刀夺宝（Type 54）：本轮共飞刀 " + throws + " 次，购包 " + boughtPacks + " 次，已完成商店兑换", "success");
  }

  // D8: 魔术狂欢 (Type 55) — 有东西领取就全点领完
  async function runMagicCarnival55(g, token) {
    var actModel = g.OpenBoxActivityModel;
    if (!actModel) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(55); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("魔术狂欢（Type 55）：当前未开启");
      return;
    }
    var claimed = 0;
    for (var step = 0; step < 60 && dailyTaskStillAlive(token); step++) {
      act = actModel.GetActivityDataByType(55) || act;
      var did = false;
      // 1. 领各层可开帽子
      var base = (typeof act.getBaseConfig === "function" ? act.getBaseConfig() : null) || {};
      var layers = Object.keys(base.type || {}).map(Number);
      for (var i = 0; i < layers.length && dailyTaskStillAlive(token); i++) {
        if (typeof act.getStateByLayer === "function" && Number(act.getStateByLayer(layers[i])) === 1) {
          await sendActivityRewardAsync(actModel, act.id, 0, layers[i], 0);
          claimed++; did = true;
          await sleep(220);
        }
      }
      // 2. 领次数进度箱
      var nextT = typeof act.getNextRewardTimes === "function" ? Number(act.getNextRewardTimes()) || 0 : 0;
      var openC = typeof act.getOpenHatCount === "function" ? Number(act.getOpenHatCount()) || 0 : 0;
      if (nextT > 0 && openC >= nextT) {
        await sendActivityRewardAsync(actModel, act.id, 1, nextT, 0);
        claimed++; did = true;
        await sleep(220);
      }
      // 3. 领最后一天额外帽子
      if (typeof act.isLastDay === "function" && act.isLastDay() && typeof act.isReceivedAll === "function" && act.isReceivedAll() &&
        typeof act.getHaveExHatCount === "function" && Number(act.getHaveExHatCount()) > 0) {
        await sendActivityRewardAsync(actModel, act.id, 2, 0, 0);
        claimed++; did = true;
        await sleep(220);
      }
      if (!did) break;
    }
    addLog("魔术狂欢（Type 55）：本轮共领取 " + claimed + " 项奖励", claimed > 0 ? "success" : "info");
  }

  // D9: 时光宝盒 (Type 57) — 一直买礼包直到清空商店
  async function runMoonBox57UntilCleared(g, token) {
    var actModel = g.OpenBoxActivityModel;
    var ob = g.OpenBoxModel;
    if (!actModel || !ob) return;
    var act = null;
    try { act = actModel.GetActivityDataByType(57); } catch (e) {}
    if (!act || (typeof act.isOpenActivity === "function" && !act.isOpenActivity())) {
      addLog("时光宝盒（Type 57）：当前未开启");
      return;
    }
    var base = (g.Config && g.Config.KnightsActivityType57BaseConfig && g.Config.KnightsActivityType57BaseConfig[act.id]) || {};
    var costId = Number(base.cost && base.cost.id) || 15457002;
    var costCnt = Number(base.cost && base.cost.count) || 1;
    var freeId = Number(base.freeCost && base.freeCost.id) || 0;
    var pack = findActivity648Pack(g, act, "KnightsActivityType57ShopConfig", costId);
    var boughtPacks = 0;
    var opened = 0;
    var failedKeys = {};
    while (dailyTaskStillAlive(token)) {
      act = actModel.GetActivityDataByType(57) || act;
      // 若有待选大奖，默认领第 1 项
      if (Array.isArray(act.recordList) && act.recordList.length > 0) {
        await sendActivityRewardAsync(actModel, act.id, act.MODULE_SELECT != null ? act.MODULE_SELECT : 1, 0, 0);
        await sleep(240);
        continue;
      }
      var shopCfg = (typeof act.getShopConfig === "function" ? act.getShopConfig() : null) || {};
      var getCnt = function (idx) { return typeof act.getShopBuyItemCount === "function" ? act.getShopBuyItemCount(idx) : 0; };
      await exchangeActShop(g, token, act, act.MODULE_BUY != null ? act.MODULE_BUY : 2, shopCfg, getCnt, "d9", "时光宝盒", failedKeys);
      if (isActShopCleared(g, act, shopCfg, getCnt, "d9", failedKeys)) {
        addLog("时光宝盒（Type 57）：勾选商品已全部清空，自动停止（购包 " + boughtPacks + " 次，开盒 " + opened + " 次）", "success");
        break;
      }
      if (canAffordAnyEnabledShopItem(g, act, shopCfg, getCnt, "d9", failedKeys)) {
        var skippedD9 = skipUnexchangeableAffordableItems(g, act, shopCfg, getCnt, "d9", failedKeys, "时光宝盒");
        if (skippedD9 > 0) {
          continue;
        }
        addLog("时光宝盒：当前宝盒币已足够兑换但未能继续兑换，停止补购礼包避免浪费", "warn");
        break;
      }
      var avail = Math.floor((Number(ob.getItemCountById(costId)) || 0) / costCnt) + (freeId ? (Number(ob.getItemCountById(freeId)) || 0) : 0);
      if (avail <= 0) {
        // 防呆护栏：检查主币（宝盒币 15457001）是否已经足够买光所有剩余勾选的宝盒币商品（避免因外观/稀有币商品未清而无限买648堆积几十万宝盒币）
        var mainCoinId57 = 15457001;
        var haveMainCoin57 = Number(ob.getItemCountById(mainCoinId57)) || 0;
        var needMainCoin57 = 0;
        var d9Entries = getActivityShopEntries(g, act, shopCfg, getCnt, "d9");
        d9Entries.forEach(function (e) {
          if (!e.enabled || e.remain <= 0 || failedKeys[e.key]) return;
          if (e.pays.length === 1 && Number(e.pays[0].id) === mainCoinId57) {
            needMainCoin57 += Number(e.pays[0].count || 0) * Number(e.remain || 0);
          }
        });
        if (haveMainCoin57 >= 30000 && (needMainCoin57 <= 0 || haveMainCoin57 >= needMainCoin57)) {
          addLog("时光宝盒：当前宝盒币（" + haveMainCoin57 + "）已足够/超出剩余宝盒币商品所需（" + needMainCoin57 + "），停止继续买 648 礼包避免浪费", "warn");
          break;
        }
        if (!pack) { addLog("时光宝盒：未找到 648 宝盒礼包配置，停止", "warn"); break; }
        if (getActivityPackRemain(act, pack) <= 0) { addLog("时光宝盒：648 宝盒礼包已达限购上限，停止", "info"); break; }
        if (boughtPacks >= 200) { addLog("时光宝盒：已达单轮 200 包安全上限，停止", "warn"); break; }
        addLog("时光宝盒：钥匙不足，买 648 宝盒礼包（第 " + (boughtPacks + 1) + " 次）", "success");
        var pr = await voucherPayOnce(pack.payId, 1, "时光宝盒648礼包");
        if (!pr.ok) { addLog("时光宝盒买礼包失败：" + pr.reason, "warn"); break; }
        boughtPacks++;
        await sleep(800);
        continue;
      }
      // 一次最多连续开 12 轮十连再统一检查商店，减少重复遍历
      for (var oStep = 0; oStep < 12 && dailyTaskStillAlive(token); oStep++) {
        act = actModel.GetActivityDataByType(57) || act;
        if (Array.isArray(act.recordList) && act.recordList.length > 0) {
          await sendActivityRewardAsync(actModel, act.id, act.MODULE_SELECT != null ? act.MODULE_SELECT : 1, 0, 0);
          await sleep(220);
          continue;
        }
        avail = Math.floor((Number(ob.getItemCountById(costId)) || 0) / costCnt) + (freeId ? (Number(ob.getItemCountById(freeId)) || 0) : 0);
        if (avail <= 0) break;
        var batch = avail >= 10 ? 10 : 1;
        await sendActivityRewardAsync(actModel, act.id, act.MODULE_DRAW != null ? act.MODULE_DRAW : 0, batch, 0);
        opened += batch;
        updateDailyRowBadge("moonbox57", "开盒×" + opened + " / 购包" + boughtPacks, "#ffd27a");
        await sleep(220);
      }
    }
  }

  // ===== 日常/160级批量任务清单与 5 分组可视化单选配置页 =====
  var DAILY_SELECTION_KEY = "yd_starter_daily_tasks_v5";
  var dailyBatchState = { running: false, token: 0, panel: null, statusMap: {}, errorLogs: [], liveLogs: [], liveTimer: null, currentTask: "" };

  function renderDailyLiveBox() {
    dailyBatchState.liveTimer=null;
    if(fleetLite||!drawable(dailyBatchState.panel))return;
    if (!dailyBatchState.panel) return;
    var listEl = dailyBatchState.panel.querySelector("#ys_daily_live_list");
    if (!listEl) return;
    var logs = dailyBatchState.liveLogs || [];
    if (!logs.length) {
      listEl.innerHTML = "<div style='color:#7d9184'>等待任务启动...</div>";
      return;
    }
    syncLines(listEl,logs,true);
  }

  function appendDailyLiveLog(line, level) {
    if(fleetLite)return;
    dailyBatchState.liveLogs.push({ text: String(line || ""), level: level || "info" });
    if (dailyBatchState.liveLogs.length > 60) dailyBatchState.liveLogs.shift();
    if (!dailyBatchState.liveTimer && drawable(dailyBatchState.panel)) {
      dailyBatchState.liveTimer = setTimeout(renderDailyLiveBox, 250);
    }
  }

  function renderDailyErrorBox() {
    if(fleetLite||!drawable(dailyBatchState.panel))return;
    if (!dailyBatchState.panel) return;
    var wrap = dailyBatchState.panel.querySelector("#ys_daily_err_wrap");
    var titleEl = dailyBatchState.panel.querySelector("#ys_daily_err_title");
    var listEl = dailyBatchState.panel.querySelector("#ys_daily_err_list");
    if (!wrap || !titleEl || !listEl) return;
    var errs = dailyBatchState.errorLogs || [];
    titleEl.textContent = "日常任务异常 / 报错日志（" + errs.length + " 条）";
    wrap.style.borderColor = errs.length ? "#c85b4e" : "#40584a";
    if (!errs.length) {
      listEl.innerHTML = "<div style='color:#7d9184'>暂无异常报错</div>";
      return;
    }
    syncLines(listEl,errs,true);
  }

  function appendDailyErrorLog(line, level) {
    if(fleetLite)return;
    var msg = String(line || "");
    var hasOwnPrefix = /^\[[\d:]+\]\s*(魔兽|群雄|秘宝|宝石|精炼|背包|秘境|宝库|扭蛋|飞刀|时光|定制)/.test(msg);
    dailyBatchState.errorLogs.push({
      text: msg,
      level: level || "warn",
      task: hasOwnPrefix ? "" : ((dailyBatchState.executionRecords||[]).filter(function(r){return r.started&&!r.ended;}).length>1 ? "并发日常" : (dailyBatchState.currentTask || ""))
    });
    if (dailyBatchState.errorLogs.length > 200) dailyBatchState.errorLogs.shift();
    renderDailyErrorBox();
  }

  function dailyTaskStillAlive(token) {
    try{checkFleetZone()}catch(e){return false}
    if(islandOnlyMode)return false;
    if(window.__YD_STARTER_GENERATION__!==starterGeneration)return false;
    if(typeof token==="string"&&token.indexOf("special:")===0)return specialistState.running&&token==="special:"+specialistState.token;
    if (typeof token === "string" && token.indexOf("daily:") === 0) {
      return dailyBatchState.running && token === ("daily:" + dailyBatchState.token);
    }
    return running && token === runToken;
  }

  var DAILY_TASK_GROUPS = [
    { id: "mall", title: "一、特权月卡 & 商城礼包" },
    { id: "free", title: "二、零成本领奖 & 白嫖钻石组" },
    { id: "voucher", title: "三、代金券活动直购 & 幻铠收集组" },
    { id: "exchange", title: "四、积分 / 钻石定向兑换商店组（支持优先级配置）" },
    { id: "events", title: "五、核心大活动抽奖组（并发执行）" },
    { id: "growth", title: "六、养成自动化组（宝石 / 魔兽 / 群雄 / 秘宝 / 精炼）" }
  ];

  // A single owner prevents the main quest and daily pipeline consuming the same soul cards.
  var soulCardAutomationState = {running:false};

  function soulCardAutomationInventory(g, model) {
    var info=model.getBaseInfo(), defs=g.Config.SoulCardConfig||{}, worn=new Set(), current=new Set();
    if(!info||!Array.isArray(info.realSoulCards))throw new Error("魂卡背包数据尚未就绪");
    Object.keys(info.pages||{}).forEach(function(k){var slots=info.pages[k].equips||{};Object.keys(slots).forEach(function(s){if(slots[s])worn.add(String(slots[s]));});});
    if(typeof model.getNowPageEquipsUID==="function")model.getNowPageEquipsUID().forEach(function(uid){current.add(String(uid));});
    var cards=info.realSoulCards.filter(function(c){return c&&c.uid&&defs[c.id]&&!c.temp;});
    function pristine(c){return !c.lock&&!c.isLock&&!c.temp&&!worn.has(String(c.uid))&&Number(c.lv||0)===0&&Number(c.starLv||0)===0&&
      !(c.baseQuenchAttr||[]).length&&!(c.awakeQuenchAttr||[]).length&&!(c.divineQuenchAttr||[]).length&&!(c.evolveAttrList||[]).length;}
    var reserved=new Set(), groups={};
    cards.slice().sort(function(a,b){return Number(current.has(String(b.uid)))-Number(current.has(String(a.uid)))||
      Number(worn.has(String(b.uid)))-Number(worn.has(String(a.uid)))||Number(defs[b.id].quality)-Number(defs[a.id].quality)||
      Number(b.starLv||0)-Number(a.starLv||0)||Number(b.lv||0)-Number(a.lv||0)||Number(a.uid)-Number(b.uid);
    }).forEach(function(c){
      var row=defs[c.id],key=String(row.group||c.id);
      if(Number(row.quality)<7)return;
      if(worn.has(String(c.uid))||!groups[key]){reserved.add(String(c.uid));groups[key]=true;}
    });
    return {info:info,defs:defs,cards:cards,worn:worn,current:current,reserved:reserved,pristine:pristine};
  }

  function planSoulCardAutomation(g, model) {
    var inv=soulCardAutomationInventory(g,model),base=g.Config.SoulCardBaseConfig||{},ob=g.OpenBoxModel;
    var targets=inv.cards.filter(function(c){return inv.reserved.has(String(c.uid))&&Number(inv.defs[c.id].quality)===7&&!c.lock&&!c.isLock;});
    targets.sort(function(a,b){return Number(inv.current.has(String(b.uid)))-Number(inv.current.has(String(a.uid)))||
      Number(b.starLv||0)-Number(a.starLv||0)||Number(b.lv||0)-Number(a.lv||0);});
    var materials=inv.cards.filter(function(c){return Number(inv.defs[c.id].quality)===7&&inv.pristine(c)&&!inv.reserved.has(String(c.uid));});
    function enough(cost){return Array.isArray(cost)&&cost.every(function(it){return Number(ob.getItemCountById(it.id))>=Number(it.count);});}
    for(var i=0;i<targets.length;i++){
      var c=targets[i],row=inv.defs[c.id],star=Number(c.starLv||0),lv=Number(c.lv||0);
      var same=materials.filter(function(m){return Number(m.id)===Number(c.id);});
      if(star>=Number(row.maxStar)&&row.promoteCard&&Number((inv.defs[row.promoteCard]||{}).quality)===8&&
        typeof model.isCardMaxLv==="function"&&model.isCardMaxLv(c.id,lv)&&
        (!ob.isSystemOpen||ob.isSystemOpen(67,false))&&enough(base.promoteItemCost)){
        var counts=base.promoteCardCost||[],needSame=Number(counts[0]),needOther=Number(counts[1]);
        if(!Number.isFinite(needSame)||!Number.isFinite(needOther)||needSame<0||needOther<0)continue;
        var costs=same.slice(0,needSame).map(function(m){return m.uid;});
        var others=materials.filter(function(m){return costs.indexOf(m.uid)<0;}).sort(function(a,b){return Number(a.id===c.id)-Number(b.id===c.id);})
          .slice(0,needOther).map(function(m){return m.uid;});
        if(costs.length===needSame&&others.length===needOther)return {card:c,kind:"觉醒",method:"sendSoulCardPromote",args:[c.uid,costs,others],tag:11110,materials:costs.concat(others)};
      }
      if(star<Number(row.maxStar)&&same.length)return {card:c,kind:"突破",method:"onSoulCardStarUpGrade",args:[c.uid,[same[0].uid],[],false],tag:11102,materials:[same[0].uid]};
      var limit=((g.Config.SoulCardEnhanceLimitConfig||{})[row.quality]||{})[star];
      if(limit&&lv<Number(limit.levelLimit)){
        var cost=model.getStrengthenMaterial(c.id,lv);
        if(cost&&Object.keys(cost).length&&Object.keys(cost).every(function(id){return Number(id)!==10300000&&Number(cost[id])>0&&Number(ob.getItemCountById(id))>=Number(cost[id]);}))
          return {card:c,kind:"升级",method:"onSoulCardLevelUpGrade",args:[c.uid,cost],tag:11101,materials:[]};
      }
    }
    return null;
  }

  function soulCardMiraclePack(g,gid) {
    return goodsContainsMatcher(g,gid,function(iid,nm){return iid===99000041||/奇迹魂石/.test(nm);});
  }

  async function runSoulCardAutomation(g,token) {
    var model=g&&g.SoulCardModel,ob=g&&g.OpenBoxModel,id="soulcard_auto_growth";
    if(!model||!ob||!model.getBaseInfo())throw new Error("魂卡系统尚未解锁或数据未就绪");
    while(dailyTaskStillAlive(token)&&(soulCardAutomationState.running||soulCardGrowthState.running||soulCardSummonState.running||soulCardInlayState.running))await sleep(250);
    if(!dailyTaskStillAlive(token))return;
    soulCardAutomationState.running=true;
    var stats={draws:0,decomposed:0,levels:0,stars:0,promoted:0,levelFailures:0},capacityBlocked=false;
    function alive(){return dailyTaskStillAlive(token);}
    function badge(text){updateDailyRowBadge(id,text,"#ffd27a");}
    async function waitFor(check,message){for(var i=0;i<12;i++){if(check())return;await sleep(150);}throw new Error(message+"，停止重复发送");}
    async function cleanup(){
      var inv=soulCardAutomationInventory(g,model),uids=inv.cards.filter(function(c){return Number(inv.defs[c.id].quality)<7&&!c.lock&&!c.isLock&&!c.temp&&!inv.worn.has(String(c.uid));}).map(function(c){return c.uid;});
      for(var start=0;start<uids.length&&alive();start+=50){
        var batch=uids.slice(start,start+50);badge("分解红色以下魂卡 ×"+batch.length);
        var r=await gameRpc(model,11106,{smeltList:batch},15000);
        if(!rpcSucceeded(r)||!Array.isArray(r.uids)||!r.uids.length||r.uids.some(function(uid){return !batch.some(function(x){return String(x)===String(uid);});}))throw new Error("魂卡分解未获服务器确认");
        r.uids.forEach(function(uid){model.onSoulCardBagDelete({uid:uid});});stats.decomposed+=r.uids.length;
        await sleep(150);
      }
    }
    async function grow(){
      var count=0;
      for(var step=0;step<3000&&alive();step++){
        var plan=planSoulCardAutomation(g,model);if(!plan)return count;
        var uid=String(plan.card.uid),before=JSON.stringify([plan.card.id,plan.card.lv,plan.card.starLv]);
        badge(plan.kind+"魂卡 "+plan.card.id+"（仅至超凡）");
        var costBefore={};
        if(plan.kind==="升级")Object.keys(plan.args[1]).forEach(function(id){costBefore[id]=Number(ob.getItemCountById(id));});
        var growthReply=await artifactDailyNative(model,plan.method,plan.args,plan.tag,plan.kind==="升级"?{allowFailureResult:1}:{});
        if(plan.kind==="升级"&&Number(growthReply.result)===1){
          await waitFor(function(){return Object.keys(costBefore).some(function(id){return Number(ob.getItemCountById(id))<costBefore[id];});},"魂卡升级失败后的材料扣减未同步");
          stats.levelFailures++;badge("魂卡升级未成功，继续尝试（失败"+stats.levelFailures+"次）");
          addLog("魂卡：概率升级本次未成功，已消耗材料，继续尝试（累计失败"+stats.levelFailures+"次）","info");
          await sleep(350);continue;
        }
        await waitFor(function(){var card=model.getBaseInfo().realSoulCards.find(function(c){return String(c.uid)===uid;});return card&&JSON.stringify([card.id,card.lv,card.starLv])!==before;},"魂卡"+plan.kind+"状态未变化");
        // Material deletions are server pushes; wait before planning another consumption.
        if(plan.materials.length)await waitFor(function(){return plan.materials.every(function(m){return !model.getBaseInfo().realSoulCards.some(function(c){return String(c.uid)===String(m);});});},"魂卡消耗材料未同步");
        count++;
        if(plan.kind==="觉醒"){stats.promoted++;addLog("魂卡："+plan.card.id+"已觉醒为超凡，后续不再突破或升级该卡","success");}
        else if(plan.kind==="突破")stats.stars++;else stats.levels++;
        if(count%10===0)addLog("魂卡培养：升级"+stats.levels+" / 突破"+stats.stars+" / 超凡"+stats.promoted,"info");
        await sleep(150);
      }
      if(alive())throw new Error("魂卡培养达到单轮安全次数，请检查状态后再启动");
      return count;
    }
    try{
      await buyMallShopByIds(g,token,[44],"魂卡奇迹魂石礼包",false,function(sid,gid){return soulCardMiraclePack(g,gid);});
      await cleanup();
      var pools=Object.values(g.Config.SoulCardGachaConfig||{}).filter(function(p){return p&&p.cost&&Number(p.cost.id)>0&&Number(p.cost.id)!==10300000&&Number(p.cost.count)>0;}).sort(function(a,b){return Number(b.id)-Number(a.id);});
      for(var p=0;p<pools.length&&alive();p++){
        var pool=pools[p],costId=Number(pool.cost.id),unit=Number(pool.cost.count),remaining=Math.floor(Number(ob.getItemCountById(costId))/unit);
        while(remaining>0&&alive()){
          var available=Math.min(remaining,Math.floor(Number(ob.getItemCountById(costId))/unit));if(available<=0)break;
          var info=model.getBaseInfo(),limit=Number(g.Config.SoulCardBaseConfig.cardCountLimit)||300,space=limit-info.realSoulCards.length-1;
          if(space<1){await grow();await cleanup();space=limit-model.getBaseInfo().realSoulCards.length-1;}
          if(space<1){capacityBlocked=true;addLog("魂卡背包已满且无可安全分解项，保留剩余召唤材料","warn");break;}
          var times=available>=10&&space>=10?10:1;
          if(typeof model.checkSoulCardNumber==="function"&&!model.checkSoulCardNumber(times)){capacityBlocked=true;break;}
          var before=Number(ob.getItemCountById(costId));badge("材料召唤 ×"+times+"（累计"+stats.draws+"）");
          var reply=await gameRpc(model,11105,{type:Number(pool.id),times:times},15000);
          if(!rpcSucceeded(reply))throw new Error("魂卡召唤失败："+responseMessage(reply,"服务器拒绝"));
          await waitFor(function(){return Number(ob.getItemCountById(costId))<=before-unit*times;},"魂卡召唤材料未扣减");
          remaining-=times;stats.draws+=times;await sleep(200);await cleanup();
          addLog("魂卡材料召唤：本次"+times+"，累计"+stats.draws+"；剩余材料 "+ob.getItemCountById(costId),"success");
        }
        if(capacityBlocked)break;
      }
      await grow();await cleanup();
      var inlaid=0,page=model.getPage();
      while(alive()&&model.getPage()===page&&inlaid<Object.keys(g.Config.SoulCardEquipConfig||{}).length){
        var next=findSoulCardInlayPlan(g,model,true);
        if(!next.card||model.getEquipSoulCardBySlotId(next.slot))break;
        badge("镶嵌魂卡 "+next.card.id+" → "+next.slot);
        await artifactDailyNative(model,"sendSoulCardEquip",[next.card,next.slot],11100);
        await waitFor(function(){return model.getPage()===page&&String(model.getEquipSoulCardBySlotId(next.slot)?.uid)===String(next.card.uid);},"魂卡镶嵌未同步");
        inlaid++;addLog("魂卡：已将 "+next.card.id+" 镶嵌至空槽 "+next.slot,"success");
      }
      var inv=soulCardAutomationInventory(g,model),protectedLow=inv.cards.filter(function(c){return Number(inv.defs[c.id].quality)<7;}).length;
      var text=(alive()?"本轮完成":"用户停止")+"：召唤"+stats.draws+"、分解"+stats.decomposed+"、升级"+stats.levels+"、突破"+stats.stars+"、镶嵌"+inlaid+"、觉醒超凡"+stats.promoted+"、升级失败"+stats.levelFailures+
        (capacityBlocked?"；背包满，保留剩余抽卡材料":"；材料不足或已达超凡停止")+(protectedLow?"；保留已装备/锁定的低品质卡"+protectedLow+"张":"");
      addLog("魂卡："+text,"success");setDailyStopReason(id,text,"#a8df9b");
    }finally{soulCardAutomationState.running=false;}
  }

  let guildBossBusy=false;
  async function dailyGuildBoss(g,tok){
    const b=g.WorldBossModel,ob=g.OpenBoxModel,c=g.Config,base=c.WorldBossBaseConfig;
    const role=g.actorModel?.actorID,guild=()=>g.OpenBoxGuildModel?.guildinfo?.summary?.id,id=guild(),end=b?.endTime;
    function finish(text){setDailyStopReason("guild_inspire",text,"#a8df9b");addLog("联盟BOSS："+text);}
    if(!role||!id||!g.OpenBoxGuildModel.isJoinGuild())return finish("未加入联盟");
    if(!b||!base||!Number.isInteger(b.stage)||end==null||!Number.isFinite(Number(end)))return finish("备战数据未同步");
    if(b.stage===1&&!Number.isFinite(grangeAutomationNow()))return finish("备战时间未同步");
    if(b.stage!==1||!(end>grangeAutomationNow())){
      const note="当前不在备战期，本次无需助力";
      finish(note);return {done:true,note};
    }
    if(!b.isCanJoin())return finish("本期已绑定其他联盟");
    if(guildBossBusy)return finish("已有鼓舞任务在执行");
    const active=()=>dailyTaskStillAlive(tok)&&role===g.actorModel.actorID&&guild()===id&&b.isCanJoin()&&b.stage===1&&b.endTime===end&&end>grangeAutomationNow();
    const counts=[0,0],issues=[];
    const inventory=i=>Number(ob.getItemCountById(i));
    const limits=base.inspireCount;
    if(![0,1].every(i=>Number.isInteger(limits?.[i])&&limits[i]>=0&&limits[i]<=10))throw Error("鼓舞上限变化，请核对");
    async function inspire(type){
      const costs=type?base.exInspireCost:base.inspireCost;
      while(active()&&counts[type]<limits[type]){
        const cost=costs?.[counts[type]]||costs?.[costs.length-1];
        if(!cost||!(cost.count>0)||(type?cost.id!==19000001||cost.count!==1:!((cost.id===10100000&&cost.count<=100000)||(cost.id===10300000&&cost.count<=120))))throw Error("鼓舞消耗配置变化");
        if(!(inventory(cost.id)>=cost.count)){issues.push(({10100000:"金币",10300000:"钻石",19000001:"精英令旗"})[cost.id]+"不足");break;}
        const r=await gameRpc(b,14100,{type,guildId:id},12000);
        if(!rpcSucceeded(r)){issues.push(responseMessage(r,"鼓舞未成功"));break;}
        if(!active())return;
        if(b.getMyInspireCount(type)===counts[type])b.addMyInspireCount(type);
        b.updateBindGuildKey();
        counts[type]++;
        if(Number(b.getMyInspireCount(type))!==counts[type])throw Error("鼓舞次数变化，暂停核对");
        await sleep(250);
      }
    }
    guildBossBusy=true;
    try{
      if(!active())return;
      const info=await gameRpc(b,14104,{guildId:id},12000);
      if(!active())return;
      if(!rpcSucceeded(info)||(!info.guildInspire&&!info.guildExInspire))throw Error("鼓舞记录未确认，不购买");
      b._guildInspire=info.guildInspire||{};b._guildExInspire=info.guildExInspire||{};
      for(const type of [0,1]){
        const n=Number(b.getMyInspireCount(type));
        if(!Number.isInteger(n)||n<0||n>limits[type])throw Error("个人鼓舞次数异常");
        counts[type]=n;
      }
      await inspire(0);
      for(const pid of [860001,860002]){
        if(!active())return;
        if(counts[1]>=limits[1])break;
        if(!Array.isArray(ob.info?.rechargeinfo?.records)){issues.push("购买记录未同步");break;}
        const pkg=c.KnightsPackageConfig[pid],sg=c.KnightsShopGoodsConfig[pkg?.ShopGoodsId],pay=c.PayItemsConfig[pid];
        const [price,max,flags]=pid===860001?[30,1,2]:[68,2,4];
        if(!base.inspirePackage?.includes(pid)||!sg?.switch||sg.payId!==pid||sg.id!==pid||sg.limit!==max||pay?.cash!==price||pkg.count[pkg.item.indexOf(19000001)]!==flags){issues.push("礼包配置变化 #"+pid);continue;}
        const before=Number(ob.getBuyItemCount(pid)),stock=inventory(19000001);
        if(!Number.isInteger(before)||before<0||!Number.isFinite(stock))throw Error("礼包记录异常");
        const qty=max-before;
        if(qty<=0)continue;
        const result=await voucherPayOnce(pid,qty,"联盟BOSS鼓舞礼包 #"+pid,()=>active()&&Number(ob.getBuyItemCount(pid))===before);
        if(!result.ok){issues.push("礼包 #"+pid+" "+result.reason);break;}
        for(let i=0;i<25&&active()&&inventory(19000001)<stock+qty*flags;i++)await sleep(200);
        if(inventory(19000001)<stock+qty*flags){issues.push("令旗到账未确认，不重复购买");break;}
      }
      await inspire(1);
      if(!active())return;
      const summary="普通 "+counts[0]+"/"+limits[0]+"，高级 "+counts[1]+"/"+limits[1];
      if(issues.length)throw Error(summary+" · "+issues.join("，"));
      finish(summary);
      return {done:counts[0]>=limits[0]&&counts[1]>=limits[1],note:summary};
    }finally{guildBossBusy=false;}
  }

  async function runAutoJoinFirstGuild(g,token) {
    var model=g&&g.OpenBoxGuildModel,ob=g&&g.OpenBoxModel,id="guild_auto_join";
    if(!model||!ob||typeof model.isJoinGuild!=="function")throw new Error("联盟模块尚未就绪");
    function finish(text){addLog("自动联盟："+text,"success");setDailyStopReason(id,text,"#a8df9b");}
    if(model.isJoinGuild()){finish("已有联盟，跳过加入");return;}
    if(ob.isSystemOpen&&!ob.isSystemOpen(11,false)){finish("联盟尚未解锁，下次启动再检查");return;}
    if(!dailyTaskStillAlive(token))return;
    var reply=await gameRpc(model,10400,{},15000);
    if(!rpcSucceeded(reply)||!Array.isArray(reply.guilds))throw new Error("读取联盟列表失败");
    var list=reply.guilds.slice().sort(function(a,b){return Number(b.level||0)-Number(a.level||0);}),first=list[0];
    if(!first){finish("当前无联盟，下次启动再检查");return;}
    if(!dailyTaskStillAlive(token))return;
    if(model.isJoinGuild()){finish("已加入联盟，跳过重复申请");return;}
    var lv=Number(ob.getPlayerLv());
    if(lv<Number(first.needLevel||0)){finish("第一家联盟等级要求未满足，保留现状");return;}
    if(typeof model.getMemmberNumByLv==="function"&&Number(first.playercount)>=Number(model.getMemmberNumByLv(first.level))){finish("第一家联盟已满，下次启动再检查");return;}
    if(!first.id)throw new Error("第一家联盟ID无效");
    addLog("自动联盟：加入列表第一家「"+String(first.name||first.id)+"」","info");
    var joined=await gameRpc(model,10402,{id:first.id},15000);
    if(!rpcSucceeded(joined))throw new Error("联盟加入失败："+responseMessage(joined,"服务器拒绝"));
    for(var i=0;i<12&&!model.isJoinGuild()&&dailyTaskStillAlive(token);i++)await sleep(250);
    if(model.isJoinGuild())finish("已加入「"+String(first.name||first.id)+"」");
    else if(first.needApproval)finish("已向「"+String(first.name||first.id)+"」申请，等待审核");
    else throw new Error("加入请求成功但联盟状态未同步，下次启动重新检查");
  }

  var grangeAutomationState={running:false};
  function grangeHarvestKey(f){return [f.id,f.plantId,f.endTime].join(":");}
  function grangeAutomationNow() {
    var server=window.GameServer||resolveGameBinding("Tet");
    var now=Number(server&&server.serverTimeMilli);
    return Number.isFinite(now)&&now>0?now:NaN;
  }

  function planGrangeAutomation(g,model,claimed,deferredHarvest) {
    var ob=g.OpenBoxModel,cfg=g.Config,now=grangeAutomationNow(),fields=(model.fieldList||[]).filter(function(f){return Number(f.status)===1;});
    function enough(cost){return Array.isArray(cost)&&cost.every(function(c){return Number(c.id)!==10300000&&Number(ob.getItemCountById(c.id))>=Number(c.count);});}
    var tasks=model.getUpgradeTasks().concat(model.getDailyTasks());
    var claim=tasks.find(function(t){return Number(t.status)===10&&!claimed[String(t.type)+":"+t.id];});
    if(claim)return {kind:"领取任务",method:"sendGardeTaskReq",args:[claim.type,claim.id],tag:14407,claimKey:String(claim.type)+":"+claim.id};
    var upgrades=model.getUpgradeTasks();
    if(!model.isMaxGrangeLv()&&upgrades.length&&upgrades.every(function(t){return Number(t.status)===20;}))
      return {kind:"升级家园",method:"sendGrangeUpgradeReq",args:[],tag:14406};
    var manure=cfg.GrangeBaseConfig.manure||{},growing=fields.filter(function(f){return Number(f.plantId)>0&&Number(f.endTime)>now;});
    for(var n=0;n<growing.length;n++){
      var field=growing[n],items=Object.keys(manure).filter(function(id){return Number(manure[id])>0&&Number(id)!==10300000&&Number(ob.getItemCountById(id))>0;})
        .sort(function(a,b){return Number(manure[b])-Number(manure[a]);});
      if(items.length){var item=Number(items[0]),count=Math.min(Number(ob.getItemCountById(item)),Math.ceil((Number(field.endTime)-now)/(Number(manure[item])*1000)));
        if(count>0)return {kind:"施肥",method:"sendGrangeFieldFertilizerReq",args:[field.id,item,count],tag:14402};}
    }
    var mature=fields.find(function(f){return Number(f.plantId)>0&&Number(f.endTime)>0&&Number(f.endTime)<=now&&!(deferredHarvest||{})[grangeHarvestKey(f)];});
    if(mature)return {kind:"收获",method:"sendGrangeFieldOneKeyHarvestReq",args:[[mature.id]],tag:14415,harvestId:mature.id,harvestKey:grangeHarvestKey(mature)};
    if(model.getCanUnlockFieldCount()>0){
      var locked=(model.calCanUnlockId()||[]).map(function(id){return model.getField(id);}).filter(function(f){return f&&Number(f.status)===0;});
      locked.sort(function(a,b){return model.getUnlockFieldCount(a.type)-model.getUnlockFieldCount(b.type)||Number(a.id)-Number(b.id);});
      if(locked.length)return {kind:"解锁土地",method:"sendGrangeUnlockFieldReq",args:[locked[0].id],tag:14400};
    }
    for(var type=1;type<=3;type++){
      var level=model.getPlantLevel(type),plantLevel=(cfg.GrangePlantLevelConfig[type]||{})[level];
      if(model.isPlantCanUpgrade(type)&&plantLevel&&enough([plantLevel.cost]))return {kind:"升级种植",method:"sendGrangePlantUpgradeReq",args:[type],tag:14405};
    }
    var fieldUp=fields.find(function(f){var c=(cfg.GrangeFieldConfig[f.type]||{})[f.level];return c&&enough(c.cost)&&model.isCanUpgradeField(f);});
    if(fieldUp)return {kind:"升级土地",method:"sendGrangeFieldUpgradeReq",args:[fieldUp.id],tag:14404};
    // Sow every empty field before spending fertilizer, using owned seeds first.
    var empty=fields.filter(function(f){return !Number(f.plantId);});
    if(model.isEnoughStrength(false))for(var i=0;i<empty.length;i++){
      var f=empty[i],seeds=Object.values(cfg.GrangePlantConfig||{}).filter(function(p){return Number(p.type)===Number(f.type)&&Number(ob.getItemCountById(p.id))>0;})
        .sort(function(a,b){return Number(b.level)-Number(a.level);});
      if(seeds.length)return {kind:"补种",method:"sendGrangeFieldSowReq",args:[f.id,seeds[0].id],tag:14401};
      // Only buy basic seeds paid entirely in home coins; never buy diamond seeds.
      var seedGood=Object.values(cfg.KnightsShopGoodsConfig||{}).find(function(row){
        var plant=cfg.GrangePlantConfig[row.showAwardType];
        return plant&&Number(plant.type)===Number(f.type)&&Number(row.payId||0)===0&&Number(row.switch)!==0&&
          Number(row.grangeLevel||0)<=Number(model.grangeLevel)&&Array.isArray(row.costId)&&row.costId.length>0&&
          row.costId.every(function(id,j){return Number(id)===4000000&&Number(row.costCount[j])>0&&Number(ob.getItemCountById(id))>=Number(row.costCount[j]);})&&
          (Number(row.limit)<=0||Number(ob.getBuyItemCount(row.id))<Number(row.limit))&&(!ob.isOpenGoods||ob.isOpenGoods(row.id));
      });
      if(seedGood)return {kind:"家园币补种子",method:"sendBuyItem",args:[seedGood.id,1],tag:10020,model:ob,seedId:seedGood.showAwardType};
    }
    var talents=model.talentList||[];
    for(var k=0;k<talents.length;k++){
      var talent=talents[k],end=Number(talent.endTime)||0;
      if(end>0&&end<=now)return {kind:"完成科技",method:"sendGrangeTalentCheck",args:[talent.id],tag:14412};
      var row=model.getBlockConfig(talent);
      if(!end&&row&&enough(row.cost)&&model.checkBlockCanUpgrade(row))return {kind:"升级科技",method:"sendGrangeTalentUpgrade",args:[talent.id],tag:14410};
    }
    return null;
  }

  async function runGrangeAutomation(g,token) {
    var model=g&&g.GrangeModel,ob=g&&g.OpenBoxModel,id="grange_auto_growth";
    if(!model||!ob||!g.Config.GrangeBaseConfig)throw new Error("家园模块尚未就绪");
    if(!model.isOpen(false)){setDailyStopReason(id,"家园未解锁或尚未加入联盟，下次启动再检查","#ffd27a");return;}
    if(!Array.isArray(model.fieldList)||!model.fieldList.length)throw new Error("家园数据尚未加载，请稍后重试");
    if(!Number.isFinite(grangeAutomationNow()))throw new Error("家园服务器时间未同步，请稍后重试");
    if(grangeAutomationState.running)throw new Error("家园任务已在运行");
    grangeAutomationState.running=true;
    try{
    var claimed={},stats={},actions=0,deferredHarvest={};
    addLog("家园：每日肥料礼包 → 收获/补种/施肥 → 任务领奖/家园升级 → 土地、种植和科技升级","info");
    await buyMallShopByIds(g,token,[41],"家园每日肥料礼包",false,function(sid,gid){return goodsContainsMatcher(g,gid,function(iid,nm){return iid===4000011||/肥料/.test(nm);});});
    function fingerprint(plan){
      if(plan.seedId)return String(ob.getItemCountById(plan.seedId));
      return JSON.stringify([model.grangeLevel,model.fieldList,[1,2,3].map(function(t){return model.getPlantLevel(t);}),model.talentList]);
    }
    for(var step=0;step<5000&&dailyTaskStillAlive(token);step++){
      var plan=planGrangeAutomation(g,model,claimed,deferredHarvest);if(!plan)break;
      var before=fingerprint(plan);updateDailyRowBadge(id,plan.kind+"（已执行"+actions+"步）","#ffd27a");
      try{await artifactDailyNative(plan.model||model,plan.method,plan.args,plan.tag,plan.harvestId?{timeoutMs:12000}:{});}
      catch(e){if(!plan.harvestId)throw e;deferredHarvest[plan.harvestKey]=true;addLog("家园：地块"+plan.harvestId+"收获待核对，继续其他地块；"+errorText(e),"warn");continue;}
      if(plan.harvestId){
        var harvested=(model.fieldList||[]).find(function(f){return Number(f.id)===Number(plan.harvestId);});
        if(!harvested||Number(harvested.plantId)!==0){deferredHarvest[plan.harvestKey]=true;addLog("家园：地块"+plan.harvestId+"收获回包未确认空地，本轮跳过，继续施肥和其他步骤","warn");continue;}
      }
      if(plan.claimKey)claimed[plan.claimKey]=true;
      else{
        for(var wait=0;wait<12&&fingerprint(plan)===before;wait++)await sleep(150);
        if(fingerprint(plan)===before)throw new Error("家园"+plan.kind+"未同步状态，停止重复请求");
      }
      stats[plan.kind]=(stats[plan.kind]||0)+1;actions++;await sleep(150);
      if(actions%10===0)addLog("家园进度："+Object.keys(stats).map(function(k){return k+"×"+stats[k];}).join(" / "),"info");
      if(step===4999)throw new Error("家园达到单轮操作保护上限，请检查后再启动");
    }
    var growing=(model.fieldList||[]).filter(function(f){return f.plantId&&Number(f.endTime)>grangeAutomationNow();}).length;
    var text="本轮结束："+(Object.keys(stats).map(function(k){return k+"×"+stats[k];}).join(" / ")||"无可执行项")+
      "；生长中"+growing+"块，肥料剩"+ob.getItemCountById(4000011)+"，体力剩"+ob.getItemCountById(g.Config.GrangeBaseConfig.strengthCost.id)+"；等待生长或资源恢复，下次启动继续";
    var pending=Object.keys(deferredHarvest).length;
    if(pending)text+="；待核对收获"+pending+"块，本轮未计为成功";
    addLog("家园："+text,pending?"warn":"success");setDailyStopReason(id,text,pending?"#ffd27a":"#a8df9b");
    }finally{grangeAutomationState.running=false;}
  }

  async function pushGladiators(g,tok){
    const actor=g.actorModel?.actorID, fm=g.CkFightingModel;
    const alive=()=>dailyTaskStillAlive(tok)&&actor&&g.actorModel?.actorID===actor&&window.GameGlobalYDXZ===g;
    const stage=()=>Number(wildBossInfo(g)?.id);
    const end=(reason,ready=false)=>({ready,note:"传奇角斗士 · "+reason});
    if(!fm?.sendFight||!stage()||!wildBossMaxId(g))return end("挑战数据未就绪，保留扫荡次数");
    let losses=0,last=0;
    while(alive()){
      for(let i=0;i<160&&alive()&&(wildBossRequestRunning||battleLayerActive());i++){
        if(!wildBossRequestRunning)handleBattleLayers();
        await sleep(250);
      }
      if(!alive())break;
      if(wildBossRequestRunning||battleLayerActive())return end("等待战斗结束超时，保留次数");
      const id=stage(),row=wildBossConfigOf(g,id);
      if(id>wildBossMaxId(g))return end("已全部通关",true);
      if(!row?.monsterId||!(id>0))return end("关卡数据异常，保留次数");
      if(Number(row.unlockLevel)>Number(g.OpenBoxModel.getPlayerLv()))return end("第 "+id+" 关需要 "+row.unlockLevel+" 级",true);
      if(last!==id){losses=0;last=id}
      if(losses>=2)return end("第 "+id+" 关连续两次未通过，已通过 "+(id-1)+" 关",true);
      const enemy=createWildBossEnemyModel(g,row.monsterId);
      if(!enemy)return end("第 "+id+" 关怪物数据未就绪，保留次数");
      updateDailyRowBadge("onekey_sweep_auto","挑战传奇角斗士 "+id,"#ffd27a");
      wildBossRequestRunning=true;
      let reply;
      try{
        reply=await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error("等待战斗结果超时")),45000);
          function fail(e){clearTimeout(timer);reject(Error(responseMessage(e,"战斗请求未确认")))}
          try{fm.sendFight(102,String(row.monsterId),enemy,0,false,r=>{clearTimeout(timer);resolve(r)},fail)}catch(e){clearTimeout(timer);reject(e)}
        });
      }finally{wildBossRequestRunning=false}
      if(!alive())break;
      if(!rpcSucceeded(reply))return end("第 "+id+" 关请求未确认，保留次数");
      for(let i=0;i<12&&alive()&&reply.win&&stage()===id;i++)await sleep(200);
      if(stage()>id){addLog("传奇角斗士 "+id+" 已通过","success");losses=0}
      else if(reply.win===false||reply.win===0)losses++;
      else return end("第 "+id+" 关进度待确认，保留次数");
      await sleep(1800);
    }
    return end("已停止");
  }

  var DAILY_TASK_CATALOG = [
    {id:"grange_auto_growth",group:"growth",costTag:"肥料礼包/家园材料",defaultChecked:true,
      title:"E16. 家园一轮全自动（肥料礼包/种植/施肥/升级）",
      desc:"买完每日肥料礼包；成熟收获、空地补种、施肥循环，缺种子只花家园币。领取任务，条件满足时升级家园、种植、土地和科技；无即时操作后结束，不等待生长。",
      run:async function(g,tok){await runGrangeAutomation(g,tok);}},
    {id:"soulcard_auto_growth",group:"growth",costTag:"材料/奇迹魂石礼包",defaultChecked:true,
      title:"E15. 魂卡召唤与成长（红卡觉醒至超凡即停）",
      desc:"买完含奇迹魂石的魂卡礼包；用完现有召唤材料，不耗钻抽卡。分解未装备、未锁定的红色以下卡；优先当前装备红卡，突破、升级、觉醒至超凡，超凡卡不再培养。",
      run:async function(g,tok){await runSoulCardAutomation(g,tok);}},
    {id:"guild_inspire",group:"voucher",costTag:"钻石+代金券",defaultChecked:true,
      title:"联盟 BOSS 助力（普通鼓舞＋高级鼓舞）",
      desc:"仅备战期执行，参与后绑定当前联盟。普通最多10万金币和970钻，鼓舞礼包30券×1、68券×2，按剩余限购补齐并使用令旗，不买挑战券。",
      run:dailyGuildBoss},
    {id:"guild_auto_join",group:"free",costTag:"免费",defaultChecked:true,
      title:"B15. 自动加入第一个联盟",
      desc:"已有联盟即跳过；按页面等级排序加入第一家联盟，需要审核则提交申请并结束。满员或未达等级要求时保留现状，下次启动再检查。",
      run:async function(g,tok){await runAutoJoinFirstGuild(g,tok);}},
    {id:"artifact_daily_once",group:"growth",costTag:"钻石/神器",defaultChecked:false,
      title:"E14. 神器一轮全自动（转盘/矿脉/锻造/战力换装）",
      desc:"领取矿脉产出、开发可升级矿脉；买完每日快速挖矿和体力并转完；矿石锻造至不足，高战力换装，低/同战力未锁定神器分解。单轮结束，不等待产出。",
      run:async function(g,tok){await runArtifactDailyOnce(g,tok);}},

    // 一、特权月卡 & 商城礼包
    {
      id: "mall_cards",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M1. 月卡 + 终身卡自动开通",
      desc: "检测月卡（300050，¥30）与终身卡（300051，¥198），未买或到期自动代金券购买，每日奖励由邮件自动发放。",
      run: async function (g, tok) { await buyMonthAndLifeCards(g, tok); }
    },
    {
      id: "mall_suit48",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M2. 日常礼包 · 套装礼包（Shop 48）",
      desc: "买光 4 档 648 套装礼包：完美坐骑、完美战旗、完美战鹰、完美神器礼包（547001~547004）。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [48], "套装礼包", false); }
    },
    {
      id: "mall_huankai49",
      group: "mall",
      costTag: "代金券",
      defaultChecked: false,
      title: "M3. 日常礼包 · 幻铠礼包（Shop 49，默认不勾）",
      desc: "兑换码已包含大量幻铠，避免溢出默认不勾选；勾选后会买光豪华/至臻幻铠自选礼包并开箱选未拥有幻铠。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [49], "幻铠礼包", true); }
    },
    {
      id: "mall_daily_free",
      group: "mall",
      costTag: "免费",
      defaultChecked: true,
      title: "每日礼包免费全领",
      desc: "领取每日礼包中已开放且还有次数的免费档，不花钻石或代金券。",
      run: async function (g, tok) {
        var ob = g.OpenBoxModel, cfg = g.Config || {};
        var shop = (cfg.KnightsShopConfig || {})[41];
        if (!ob || !shop || !Array.isArray(shop.goods)) throw new Error("每日礼包数据未就绪");
        const pending=[],blocked=[],rows=cfg.KnightsShopGoodsConfig||{};
        let checked=0,claimed=0;
        const finish=(done,note)=>{addLog("每日免费礼包："+note,done?"success":"warn");return {done,note}};
        if(!ob.info?.rechargeinfo?.records)return finish(null,"商城领取记录未同步");
        for(const gid of new Set(shop.goods.map(Number))){
          const row=rows[gid];
          if(!gid||!row){blocked.push("商品配置缺失 #"+gid);continue}
          // timesForFree=-1 仅表示没有累计赠送。只走零成本、无支付档位的原生领取接口。
          if(Number(row.payId??0)!==0||[row.costId,row.costCount].flat().some(v=>v!=null&&Number(v)!==0))continue;
          if(gid!==400011&&ob.isOpenGoods&&!ob.isOpenGoods(gid))continue;
          const limit=Number(row.limit??1),before=Number(ob.getBuyItemCount(gid));
          if(!Number.isSafeInteger(before)||before<0||!Number.isSafeInteger(limit)||limit<1){blocked.push("限购数据异常 #"+gid);continue}
          checked++;
          if(before>=limit)continue;
          if(gid===400011&&!(Number(ob.getBoxOpenCount?.())>=100)){blocked.push("需累计开箱 100 次");continue}
          if(!(Number(ob.getMonthCardSuperDay?.())>0)){blocked.push("需高级月卡或手动观看广告");continue}
          pending.push({gid,before,limit});
        }
        if(!checked)return finish(null,blocked[0]||"每日礼包未找到零成本免费档");
        if(pending.length){
          if(!dailyTaskStillAlive(tok))return finish(false,"已停止");
          if(!ob.sendBuyItemsRequest)return finish(null,"一键领取接口未就绪");
          ob.sendBuyItemsRequest(pending.map(x=>x.gid),pending.map(()=>1));
          for(let i=0;i<60&&dailyTaskStillAlive(tok)&&pending.some(x=>!(ob.getBuyItemCount(x.gid)>x.before));i++)await sleep(150);
          for(const x of pending){
            const now=Number(ob.getBuyItemCount(x.gid));
            if(!(now>x.before))return finish(null,"免费档 #"+x.gid+" 领取未确认，未重发");
            claimed++;
            if(now<x.limit)blocked.push("免费档 #"+x.gid+" 剩 "+(x.limit-now)+" 份");
          }
        }
        if(blocked.length)return finish(false,blocked.join("；"));
        return finish(true,claimed?"本次已领取 "+claimed+" 档":"今日已领取全部免费档");
      }
    },
    {
      id: "mall_daily_chest",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M4a. 日常礼包 · 每日礼包（宝箱 + 符文 + 战鹰未满时辉晶宝珠）",
      desc: "买光每日礼包（Shop 41）中的宝箱礼包与符文（10900000）礼包；同时检测战鹰是否已满，未满时一并买光辉晶宝珠（30100005）礼包。",
      run: async function (g, tok) {
        var elfMax = isElfinMaxed(g);
        if (elfMax) addLog("每日礼包：检测到战鹰已满阶，跳过辉晶宝珠礼包", "info");
        await buyMallShopByIds(g, tok, [41], "每日宝箱/符文/辉晶宝珠礼包", false, function (sid, gid) {
          return goodsContainsMatcher(g, gid, function (iid, nm) {
            if (iid === 10400000 || /宝箱/.test(nm)) return true;
            if (iid === 10900000 || /符文/.test(nm)) return true;
            if (!elfMax && (iid === 30100005 || /辉晶宝珠/.test(nm))) return true;
            return false;
          });
        });
      }
    },
    {
      id: "mall_pet_ore",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M4b. 日常礼包 · 魔兽礼包（仅带极品魔能矿）",
      desc: "自动筛选魔兽礼包（Shop 46）中包含极品魔能矿的礼包并买光限购；若已有 4 只璀璨+25 魔兽则自动跳过。",
      run: async function (g, tok) {
        var pm = g && g.PetModel, wCfg = (g && g.Config && g.Config.KnightsWarcraftConfig) || {};
        if (pm) {
          var seen = {}, list = [pm.petSlot].concat(pm.petList || [], typeof pm.getAssistPetList === "function" ? pm.getAssistPetList() : []);
          var b25 = 0;
          for (var i = 0; i < list.length; i++) {
            var p = list[i]; if (!p || !p.uid || seen[p.uid]) continue; seen[p.uid] = true;
            var c = wCfg[p.id];
            if (c && Number(c.type) === 1 && Number(c.quality) === 9 && Number(p.enhanceLv || 0) >= 25) b25++;
          }
          if (b25 >= 4) {
            addLog("日常魔兽礼包：已有 " + b25 + " 只璀璨+25 魔兽，跳过购买极品魔能矿礼包", "info");
            setDailyStopReason("mall_pet_ore", "停：已有" + b25 + "只璀璨+25，跳过买矿", "#a8df9b");
            return;
          }
        }
        await buyMallShopByIds(g, tok, [46], "魔兽极品魔能矿礼包", false, function (sid, gid) {
          return goodsContainsMatcher(g, gid, function (iid, nm) { return /极品魔能矿/.test(nm); });
        });
      }
    },
    {
      id: "mall_warlord43",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M4c. 日常礼包 · 群雄礼包（Shop 43，默认全部买）",
      desc: "买光日常礼包「群雄礼包」页签中的所有限购礼包。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [43], "群雄礼包", false); }
    },
    {
      id: "mall_relic47",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M4d. 日常礼包 · 秘宝礼包（Shop 47，默认全部买）",
      desc: "买光日常礼包「秘宝礼包」页签中的所有限购礼包。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [47], "秘宝礼包", false); }
    },
    {
      id: "mall_einherjar42",
      group: "mall",
      costTag: "代金券",
      defaultChecked: false,
      title: "M4e. 日常礼包 · 战魂礼包（Shop 42，默认不勾）",
      desc: "买光日常礼包「战魂礼包」页签中的所有限购礼包。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [42], "战魂礼包", false); }
    },
    {
      id: "mall_soulcard44",
      group: "mall",
      costTag: "代金券",
      defaultChecked: false,
      title: "M4f. 日常礼包 · 魂卡奇迹魂石礼包（Shop 44）",
      desc: "只买含奇迹魂石（99000041）的魂卡礼包，并买光限购；E15 魂卡流程也会检查该项限购。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [44], "魂卡奇迹魂石礼包", false, function(sid,gid){return soulCardMiraclePack(g,gid);}); }
    },
    {
      id: "mall_partner45",
      group: "mall",
      costTag: "代金券",
      defaultChecked: false,
      title: "M4g. 日常礼包 · 战宠礼包（Shop 45，默认不勾）",
      desc: "买光日常礼包「战宠礼包」页签中的所有限购礼包。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [45], "战宠礼包", false); }
    },
    {
      id: "login_priv33",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M5. 登录特权（Type 33）购买并领奖",
      desc: "未买时自动购买登录特权（330001），并自动领取所有已解锁天数的免费与特权奖励。",
      run: async function (g, tok) { await runLoginPrivileges33(g, tok); }
    },
    {
      id: "mall_daily_special",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M6. 商城 · 每日特价（Shop 29）",
      desc: "自动领取免费档并买光商城「每日特价」页签中的全部限购礼包。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [29], "每日特价", false); }
    },
    {
      id: "mall_growth",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M7. 商城 · 成长礼包（Shop 21 / 12 / 13）",
      desc: "自动购买商城「成长礼包」及人物等级/宝箱等级成长基金礼包。",
      run: async function (g, tok) { await buyMallShopByIds(g, tok, [21, 12, 13], "成长礼包", false); }
    },
    {
      id: "mall_privileges",
      group: "mall",
      costTag: "代金券",
      defaultChecked: true,
      title: "M8. 商城 · 全部特权卡（高级月卡/领地/捕猎特权）",
      desc: "自动检测并开通未生效的：高级月卡、捕猎特权令、领地特权30天。",
      run: async function (g, tok) { await buyMallPrivilegeCards(g, tok); }
    },

    // 二、零成本领奖 & 白嫖钻石组
    {
      id: "daily_chest_exchange",
      group: "growth",
      costTag: "消耗宝箱",
      defaultChecked: true,
      title: "E17. 一键开箱（每日最多100万箱）",
      desc: "勾选后起号进入主城和日常开始时优先检查。直接将宝箱转换为经验和至尊神石，不产出装备。神石到账后自动平均精炼，使用背包已有神石。取消勾选可保留宝箱。",
      run: runDailyChestConversion
    },
    {
      id: "claim_mails",
      group: "free",
      costTag: "免费",
      defaultChecked: true,
      title: "A0. 自动一键领取全部邮件",
      desc: "自动领取邮箱中所有带附件的未领邮件（月卡/周基金/兑换码等奖励）。",
      run: async function (g, tok) { return claimAllMails(g, tok); }
    },
    {
      id:"camp_war",group:"voucher",costTag:"代金券",configBtn:"camp",
      title:"三军攻城与功勋商店",
      desc:"有可达城池时购买三军日礼包（30＋68券），只攻城，用完可用票后按顺序兑换。取消勾选不执行。",
      smartDefault:function(){return campSettings(window.GameGlobalYDXZ).campEnabled;},
      run:async function(g,tok){return runCampStartup(g,tok,null,true);}
    },
    {
      id: "addup_recharge",
      group: "free",
      costTag: "免费",
      defaultChecked: true,
      title: "A1. 累充回馈一键领取（Type 7）",
      desc: "领取累充回馈中所有已达标且尚未领取的档位奖励（钻石、宝箱、挑战券、金币）。",
      run: async function (g, tok) { await claimAddupRechargeRewards(g, tok); }
    },
    {
      id: "fortune_59",
      group: "free",
      costTag: "钻石白嫖",
      defaultChecked: true,
      title: "A2. 招财进宝（Type 59）稳赚钻石",
      desc: "先领招财任务奖励，再在钻石足够时摇光所有招财档位，稳赚翻倍钻石。",
      run: async function (g, tok) { await runFortune59(g, tok); }
    },
    {
      id: "lucky_wheel",
      group: "free",
      costTag: "钻石白嫖",
      defaultChecked: true,
      title: "A3. 幸运转盘全部转完（Type 45）",
      desc: "检测幸运转盘剩余累充次数，在钻石足够时自动把剩余次数全部抽完。",
      run: async function (g, tok) { return runLuckyTurntableAll(g, tok); }
    },
    {
      id: "daily_turntable",
      group: "free",
      costTag: "少量钻石",
      defaultChecked: true,
      title: "A4. 每日转盘（1~9抽）",
      desc: "首抽走免费选项，第 2～9 抽消耗钻石，按游戏价格逐次核对余额。高级月卡自动双倍领奖。",
      run: async function (g, tok) { return runDailyTurntable(g, tok); }
    },
    {
      id: "mysterious_gift50",
      group: "free",
      costTag: "代金券",
      defaultChecked: true,
      title: "A5. 神秘馈赠（Type 50，免费+付费全链买光）",
      desc: "自动沿神秘馈赠链条一路领免费档、代金券买光所有付费档直到领完。",
      run: async function (g, tok) { await runMysteriousGift50(g, tok); }
    },
    {
      id: "back_new2001",
      group: "free",
      costTag: "免费",
      defaultChecked: true,
      title: "A6. 全新征程领奖（Type 2001~2003）",
      desc: "自动领取新服战力达标奖励与已完成的全新征程活动任务奖励。",
      run: async function (g, tok) { await runBackNew2001(g, tok); }
    },
    {
      id: "back_old2101",
      group: "free",
      costTag: "免费",
      defaultChecked: true,
      title: "A7. 回归活动领奖（Type 2101~2106）",
      desc: "自动领取回归签到奖励与已完成的回归任务/战令奖励。",
      run: async function (g, tok) { await runBackOld2101(g, tok); }
    },
    {
      id: "claim_all_acts",
      group: "free",
      costTag: "免费",
      defaultChecked: true,
      title: "A8. 全局活动红点一键领奖（兜底补漏）",
      desc: "放在整轮最后，扫描所有已开启且带红点的无消耗活动，自动批量领取其余可领奖励。",
      run: async function (g, tok) { await claimAllClaimableActivities(g, tok); }
    },
    {
      id: "honor_road",
      group: "free",
      costTag: "免费",
      defaultChecked: true,
      title: "A9. 荣耀之路自动领取任务并晋升",
      desc: "自动循环领取荣耀之路全部已完成任务并一键晋升，直到当前最高可晋升阶数。",
      run: async function (g, tok) { await runHonorRoadAutoPromote(g, tok); }
    },

    // 三、代金券活动直购 & 幻铠收集组
    {
      id: "custom_gifts",
      group: "voucher",
      costTag: "代金券",
      defaultChecked: true,
      configBtn: "b1",
      title: "B1. 定制礼包 1-9 自选并买光限购（Type 41）",
      desc: "点击右侧「⚙ 配置」可自定义各槽位选奖优先级；自动保存每档自选奖励并买光 1-9 档限购。",
      run: async function (g, tok) {
        await buyOptionalGiftPack41(g, tok);
        await buyHonourCustomGifts(g, tok);
      }
    },
    {
      id: "weekfund_huankai",
      group: "voucher",
      costTag: "代金券",
      defaultChecked: true,
      title: "B2. 幻铠特惠 / 周基金（Type 42 / 1042，已有幻铠自动跳过）",
      desc: "购买前先检测当期幻铠是否全部已拥有，已拥有则跳过避免浪费；未拥有则买下并自动开箱选未拥有幻铠。",
      run: async function (g, tok) { await buyWeekFundAndOpenHuankaiChest(g, tok); }
    },
    {
      id: "limited_huankai",
      group: "voucher",
      costTag: "代金券",
      defaultChecked: true,
      title: "B3. 限定幻铠全量直购（Type 53 / 35xxxx）",
      desc: "全量扫描限定幻铠（江湖侠客、月宫素娥、大话西游、诛仙、风云、功夫、卡卡等），未拥有款全部直购。",
      run: async function (g, tok) { await buyLimitedHuankaiGifts(g, tok); }
    },
    {
      id: "huankai_upgrade",
      group: "voucher",
      costTag: "自动升阶",
      defaultChecked: true,
      title: "B4. 幻铠自动升阶（秘境/宝盒清完后执行）",
      desc: "在秘境与时光宝盒拿完升阶材料后，自动扫描所有永久拥有的幻铠并把材料足够的全部升阶。",
      run: async function (g, tok) { await runHuankaiAutoUpgrade(g, tok); }
    },

    // 四、积分 / 钻石定向兑换商店组
    {
      id: "bounty_shop",
      group: "exchange",
      costTag: "积分",
      defaultChecked: true,
      configBtn: "c1",
      title: "C1. 赏金福利换购（Type 35，可配置材料与优先级）",
      desc: "点击右侧「⚙ 配置」可勾选并排序赏金福利全部可兑换材料（默认优先换宝箱）。",
      run: async function (g, tok) { await exchangeBountyWelfare(g, tok); }
    },
    {
      id: "secret_shop",
      group: "exchange",
      costTag: "秘境币",
      defaultChecked: true,
      configBtn: "c2",
      title: "C2. 秘境寻宝商店兑换（可配置全商品优先级）",
      desc: "点击右侧「⚙ 配置」可拉出全部秘境商品，自定义勾选与优先级顺序（默认：至尊神石 > 完美魔兽蛋 > 超凡魔兽碎片）。",
      run: async function (g, tok) { await exchangeSecret36Shop(g, tok); }
    },
    {
      id: "limit_exchange40",
      group: "exchange",
      costTag: "道具/钻石",
      defaultChecked: true,
      configBtn: "c3",
      title: "C3. 限时兑换（1&2）+ 宝库兑换（34040，可配置优先级与勾选）",
      desc: "点击右侧「⚙ 配置」可分别查看两个限时兑换（含花钻石项）与宝库兑换的全部商品，逐项勾选并排优先级。",
      run: async function (g, tok) { await runLimitTimeExchanges(g, tok); }
    },
    {
      id: "discount_shop_buy",
      group: "exchange",
      costTag: "折扣商店",
      defaultChecked: true,
      title: "C4. 折扣商店购买（宝石券 + 符文石，血量符文50级自动停购）",
      desc: "自动刷新并购买折扣商店中的宝石券（10800000）与符文石（10900000）；当血量符文达到 50 级时两个都不再购买。",
      run: async function (g, tok) { await runDiscountShopDaily(g, tok); }
    },

    // 五、核心大活动抽奖 & 养成组
    {
      id: "secret_roll",
      group: "events",
      costTag: "可配策略",
      defaultChecked: true,
      configBtn: "d1",
      title: "D1. 秘境寻宝（可配钻石/648上限、领奖与清空商店自动停）",
      desc: "点击右侧「⚙ 配置」设置：花钻石还是648代金、上限多少、是否领奖、积分够时按 C2 优先级清商店且清完自动停。",
      run: async function (g, tok) { await runSecret36Configured(g, tok); }
    },
    {
      id: "classic_treasury8011",
      group: "events",
      costTag: "可配钻石",
      defaultChecked: true,
      configBtn: "d3",
      title: "D3. 经典宝库（Activity 8011，可配钻石上限与清完自动停）",
      desc: "点击右侧「⚙ 配置」设置是否消耗钻石与上限，并按宝库兑换（34040）优先级清空后自动停止跑经典宝库。",
      run: async function (g, tok) { await runClassicTreasury8011(g, tok); }
    },
    {
      id: "smashing_eggs39",
      group: "events",
      costTag: "已有锤子",
      defaultChecked: true,
      title: "D4. 一锤定音（Type 39，自动选大奖+砸蛋）",
      desc: "自动领免费锤子，按「完美魔兽蛋 > 符文碎片 > 战宠炼魂果 > 传说剑石 > 荣耀之血」选大奖并砸蛋换轮。",
      run: async function (g, tok) { await runSmashingEggs39(g, tok); }
    },
    {
      id: "pagoda_einherjar48",
      group: "events",
      costTag: "战魂养成",
      defaultChecked: true,
      configBtn: "d5",
      title: "D5. 珍宝塔（Type 48，领免费令+买珍宝礼包+合超凡+洗星）",
      desc: "点击右侧「⚙ 配置」可配珍宝礼包1~6（450001~450006）单次份数与次数、以及洗练目标（红/彩星或全彩星）；自动爬塔领积分奖→优先补战魂图鉴→剩余包准备6死神合超凡→洗星。",
      run: async function (g, tok) {
        try { await runPagoda48AndEinherjar(g, tok); }
        catch(e){
          if(!(e instanceof SoulRollbackStop))throw e;
          addLog("珍宝塔（D5）："+e.message,"warn");
          setDailyStopReason("pagoda_einherjar48","停："+e.message,"#ffd27a");
        }
      }
    },
    {
      id: "gashapon52",
      group: "events",
      costTag: "代金清店",
      defaultChecked: true,
      configBtn: "d6",
      title: "D6. 幸运扭蛋（Type 52，按配置优先级清店即停）",
      desc: "点击右侧「⚙ 配置」选择要兑换的商品与优先级；自动买 648 礼包扭蛋，勾选商品全部换完即停止。",
      run: async function (g, tok) { await runGashapon52UntilCleared(g, tok); }
    },
    {
      id: "knife54",
      group: "events",
      costTag: "代金+可配",
      defaultChecked: true,
      configBtn: "d7",
      title: "D7. 飞刀夺宝（Type 54，买礼包爬到100层+优先级换店）",
      desc: "自动买 648 礼包飞刀直到 100 层并领任务/次数奖，随后按右侧「⚙ 配置」优先级兑换飞刀商店。",
      run: async function (g, tok) { await runKnife54To100AndShop(g, tok); }
    },
    {
      id: "magic55",
      group: "events",
      costTag: "免费领奖",
      defaultChecked: true,
      title: "D8. 魔术狂欢（Type 55，可领奖励全点）",
      desc: "自动领取魔术狂欢中所有已解锁帽子、次数宝箱及最后一天额外帽子奖励。",
      run: async function (g, tok) { await runMagicCarnival55(g, tok); }
    },
    {
      id: "moonbox57",
      group: "events",
      costTag: "代金清店",
      defaultChecked: true,
      configBtn: "d9",
      title: "D9. 时光宝盒（Type 57，按配置优先级清店即停）",
      desc: "点击右侧「⚙ 配置」选择要兑换的商品与优先级；自动买 648 礼包开盒，勾选商品全部换完即停止。",
      run: async function (g, tok) { await runMoonBox57UntilCleared(g, tok); }
    },
    // 六、养成自动化组（宝石 / 魔兽 / 群雄 / 秘宝 / 精炼）
    {
      id: "gem_auto_upgrade",
      group: "growth",
      costTag: "宝石养成",
      defaultChecked: true,
      title: "E1. 宝石全自动（开包+买券999+合6级+25孔平均升阶）",
      desc: "开宝石随机包 → 宝石选择包全选蓝 → 宝石券每批999买光 → 一键合6级 → 优先耗蓝宝石、25孔平均推7/8/9/10级并激活共鸣。",
      run: async function (g, tok) { await runGemAutoPipeline(g, tok); }
    },
    {
      id: "pet_auto_enhance",
      group: "growth",
      costTag: "魔兽全自动",
      defaultChecked: true,
      configBtn: "e2",
      title: "E2. 魔兽全自动（合经验精灵 + 4底子觉醒 + 超凡1星极品矿强化）",
      desc: "经验精灵合并释放格子 → 5超凡碎片/低阶合成 → 保留雷神/德古拉/史矛格/月之祭司4底子，多余超凡自动觉醒(1/2/3星满20升星) → 极品魔能矿强化超凡1星+目标。",
      run: async function (g, tok) { await runPetAutoEnhance(g, tok); }
    },
    {
      id: "warlord_auto_recruit",
      group: "growth",
      costTag: "群雄招募",
      defaultChecked: true,
      configBtn: "e3",
      title: "E3. 群雄招募（阵营1.5:1.5:1.5:1 + 指定将优先 + 耗钻 + 限时礼包×10）",
      desc: "点击右侧「⚙ 配置」可配指定武将优先级（默认吕布/司马懿/周瑜/诸葛亮）；阵营自选令按1.5:1.5:1.5:1择低，允许耗钻，缺令买限时礼包×10。",
      run: async function (g, tok) { await runWarlordAutoRecruit(g, tok); }
    },
    {
      id: "warlord_auto_train",
      group: "growth",
      costTag: "群雄培养",
      defaultChecked: true,
      configBtn: "e4",
      title: "E4. 群雄培养（全自动激活 + 升星 + 升级 + 缺玉符扭蛋补给）",
      desc: "自动激活、升星、升级群雄；升阶缺传奇玉符时可自动参与幸运扭蛋买 648×10 扭蛋开箱补玉符（点击右侧「⚙ 配置」设上限）。",
      run: async function (g, tok) { await runWarlordAutoTrain(g, tok); }
    },
    {
      id: "rarity_auto_recruit",
      group: "growth",
      costTag: "秘宝招募",
      defaultChecked: true,
      configBtn: "e5",
      title: "E5. 秘宝招募（允许耗钻 + 缺令买限时礼包×10）",
      desc: "点击右侧「⚙ 配置」可选常驻/限时卡池与预算；允许耗钻补抽，缺高级寻宝令自动买限时礼包（每批10个）。",
      run: async function (g, tok) { await runRarityAutoRecruit(g, tok); }
    },
    {
      id: "rarity_auto_train",
      group: "growth",
      costTag: "秘宝培养",
      defaultChecked: true,
      title: "E6. 秘宝培养（激活 + 升星 + 升级）",
      desc: "按高品质优先顺序，自动激活全部秘宝并批量升星、升级。",
      run: async function (g, tok) { await runRarityAutoTrain(g, tok); }
    },
    {
      id: "equip_auto_refine",
      group: "growth",
      costTag: "装备精炼",
      defaultChecked: true,
      title: "E7. 精炼自动化（一键精炼至尊神石）",
      desc: "消耗至尊神石（14600000），自动在 12 部位间平均精炼（优先最低阶部位），最大化精炼共鸣加成。",
      run: async function (g, tok) { await runEquipAutoRefine(g, tok); }
    },
    {
      id: "backpack_auto_open",
      group: "growth",
      costTag: "背包开箱",
      defaultChecked: true,
      configBtn: "e8",
      title: "E8. 背包全自动开箱（动态识别新ID：随机包/碎片/自选箱）",
      desc: "点击右侧「⚙ 配置」可设各类箱子策略；动态读取游戏配置表，未来新增 ID 自动识别：秒开资源随机包与碎片、补未拥有外观/神器图鉴、全拥有自动换橙蛋/剑石/魂核。",
      run: async function (g, tok) { await runBackpackAutoOpen(g, tok); }
    },
    {
      id: "trial_tower_climb",
      group: "growth",
      costTag: "自动爬塔",
      defaultChecked: true,
      title: "E9. 挑战试炼自动爬塔（无三选一，一直爬到打不过即停）",
      desc: "自动逐关挑战试炼关卡并正常领取通关奖励，通关或连续失败 2 次自动停止。",
      run: async function (g, tok) { await runTrialTowerAutoClimb(g, tok); }
    },
    {
      id: "four_slots_auto",
      group: "growth",
      costTag: "四部位养成",
      defaultChecked: true,
      configBtn: "e10",
      title: "E10. 坐骑 / 战鹰 / 战旗 / 神器 四部位全自动",
      desc: "点击右侧「⚙ 配置」可分别开关 4 个部位：坐骑领寻宝+升级（不买商店）、战鹰一键升级升阶、战旗耗材全进阶、神器升星+装最高战力。",
      run: async function (g, tok) { await runFourSlotsAuto(g, tok); }
    },
    {
      id: "rune_auto_draw",
      group: "growth",
      costTag: "符文连抽",
      defaultChecked: true,
      title: "E11. 符文连抽（消耗全部符文石 10900000 自动十连 + 免费抽）",
      desc: "自动抽完免费次数并消耗背包全部符文石（10900000，每十连 100 个）进行连抽。",
      run: async function (g, tok) { await runRuneAutoDraw(g, tok); }
    },
    {
      id: "partner_pig_auto",
      group: "growth",
      costTag: "战宠养成",
      defaultChecked: true,
      configBtn: "e12",
      title: "E12. 战宠培养（猪3-9，兔/狗/猫3-3，每类仅最高品阶1只）",
      desc: "每类只选最高品阶1只：猪为主战至3-9，兔/狗/猫为助战各至3-3，达到目标即停；果子不够可按「⚙ 配置」自动买战宠果子礼包。",
      run: async function (g, tok) { await runPartnerPigAuto(g, tok); }
    },
    {
      id: "chest_auto_open",
      group: "growth",
      costTag: "宝箱开启",
      defaultChecked: true,
      configBtn: "e13",
      title: "E13. 宝箱自动开启（参考助手配置：倍速/品质/双属性筛选）",
      desc: "点击右侧「⚙ 配置」可设 1~15x 倍速、最低保留品质、指定属性筛选、自动穿戴/遇目标停止/纯出售及数量/等级上限。",
      run: async function (g, tok) { await runDailyChestAutoOpen(g, tok); }
    },
    {
      id: "onekey_sweep_auto",
      group: "growth",
      costTag: "一键扫荡",
      defaultChecked: true,
      title: "E14. 一键扫荡（挑战/洞穴探宝/魂卡塔/特殊玩法/轮回对决）",
      desc: "先挑战传奇角斗士至通关、等级不足或连续两次落败，再按最高已过关卡扫荡。无扫荡次数也会推关。同步扫荡、洞穴探宝、魂卡塔、特殊玩法与轮回对决。",
      run: async function (g, tok) {
        var sm = g && g.OneKeySweepModel, ob = g && g.OpenBoxModel, cfg = (g && g.Config) || {};
        if (!sm || typeof sm.Rpc !== "function") {
          setDailyStopReason("onekey_sweep_auto", "停：一键扫荡模块未就绪", "#ffd27a");
          return;
        }
        const sweepActor=g.actorModel?.actorID;
        let push;
        try{push=await pushGladiators(g,tok)}catch(e){push={ready:false,note:"传奇角斗士："+errorText(e)+"，保留扫荡次数"}}
        if(!dailyTaskStillAlive(tok)||!sweepActor||window.GameGlobalYDXZ!==g||g.actorModel.actorID!==sweepActor)return;
        addLog(push.note,push.ready?"info":"warn");
        var totalSweeps = 0,challengeSent=false;
        for (var round = 0; round < 15 && dailyTaskStillAlive(tok); round++) {
          var params = {};
          // 1. 挑战 / 野外首领 (fieldBoss)
          try {
            var fbModel = g.OpenBoxFieldBossModel, wbCfg = cfg.KnightsWildBossConfig || {};
            if (push.ready && !challengeSent && fbModel && typeof fbModel.getFieldBossStatu === "function") {
              var curBoss = null;
              for (var bk in wbCfg) { if (Number(fbModel.getFieldBossStatu(wbCfg[bk])) === 3) { curBoss = wbCfg[bk]; break; } }
              if (curBoss && Array.isArray(curBoss.sweepCost)) {
                var used1 = Number(ob.getItemCountById(-11));
                if(!Number.isSafeInteger(used1)||used1<0)throw Error("挑战次数未同步");
                var rem1 = curBoss.sweepCost.length - used1;
                if (rem1 > 0) {
                  var have1 = Number(ob.getItemCountById(curBoss.sweepCostType)) || 0;
                  var canA = 0, costSum = 0;
                  for (var ci = used1; ci < used1 + rem1; ci++) {
                    var c1 = Number(curBoss.sweepCost[ci]) || 0;
                    if (costSum + c1 <= have1) { costSum += c1; canA++; } else break;
                  }
                  if (canA > 0) params[1] = [canA];
                }
              }
            }
          } catch (e) {}
          // 2. 洞穴探宝 (lairBoss)
          try {
            if (ob.isSystemOpen && ob.isSystemOpen(46) && g.LairBossModel && g.LairBossModel.bossData && Number(g.LairBossModel.bossData.counts) > 0) {
              params[2] = [];
            }
          } catch (e) {}
          // 3. 魂卡塔 (elementBoss)
          try {
            if (g.ElementBossModel && typeof g.ElementBossModel.getMaxTier === "function" && g.ElementBossModel.getMaxTier() > 0) {
              var max3 = Number(cfg.SoulCardTowerBaseConfig && cfg.SoulCardTowerBaseConfig.sweepCount) || 0;
              var used3 = Number(ob.getItemCountById(-29)) || 0;
              if (max3 - used3 > 0) params[3] = [];
            }
          } catch (e) {}
          // 4. 特殊玩法 (specialPlay)
          try {
            var spm = g.SpecialPlayModel;
            if (spm && typeof spm.GetRewardCount === "function") {
              var max4 = Number(cfg.SynthTowerBaseConfig && cfg.SynthTowerBaseConfig.dailyRewardTimes) || 0;
              var used4 = Number(spm.GetRewardCount()) || 0;
              if (max4 - used4 > 0) {
                var subType = 0, chap = 0;
                var stChap = typeof spm.GetSynthTowerMaxChapter === "function" ? spm.GetSynthTowerMaxChapter(3) : 0;
                if (cfg.SynthTowerSectionConfig && cfg.SynthTowerSectionConfig[stChap]) { subType = 3; chap = stChap; }
                else if (g.SurviveModel && typeof g.SurviveModel.getMopUpLevel === "function" && g.SurviveModel.getMopUpLevel() > 0) { subType = 2; chap = g.SurviveModel.getMopUpLevel(); }
                else if (g.BagFightModel && typeof g.BagFightModel.getPassMaxLevel === "function") {
                  var bfLv = g.BagFightModel.getPassMaxLevel(4);
                  if (cfg.BagFightChapterConfig && cfg.BagFightChapterConfig[bfLv]) { subType = 4; chap = bfLv; }
                }
                if (subType > 0) params[4] = [subType, chap];
              }
            }
          } catch (e) {}
          // 5. 轮回对决 (loopDuel)
          try {
            if (g.LoopDuelModel && Number(g.LoopDuelModel.level) > 1) {
              var max5 = Number(cfg.LoopDuelSettingConfig && cfg.LoopDuelSettingConfig.dailyRewardsLimit) || 0;
              var used5 = Number(ob.getItemCountById(-20)) || 0;
              if (max5 - used5 > 0) params[5] = [max5 - used5];
            }
          } catch (e) {}
          var keys = Object.keys(params);
          if (!keys.length) break;
          updateDailyRowBadge("onekey_sweep_auto", "一键扫荡第" + (round + 1) + "次（项:" + keys.join(",") + "）", "#ffd27a");
          try {
            var rep = await gameRpc(sm, 10202, { params: params }, 15000);
            if(!rpcSucceeded(rep))throw Error(responseMessage(rep,"扫荡未确认"));
            if(params[1]){challengeSent=true;try{g.MessageCenter?.dispatch(36)}catch{}push.note+=" · 已提交挑战扫荡 "+params[1][0]+" 次"}
            if (params[2] && g.LairBossModel && g.LairBossModel.bossData) g.LairBossModel.bossData.counts = Math.max(0, Number(g.LairBossModel.bossData.counts || 0) - 1);
            if (params[4] && g.SpecialPlayModel && typeof g.SpecialPlayModel.updateRewardCount === "function") g.SpecialPlayModel.updateRewardCount(Number(g.SpecialPlayModel.GetRewardCount() || 0) + 1);
            try { g.ViewManager && g.ViewManager.closeEasy && g.ViewManager.closeEasy("OpenBoxCommonGetRewardWin"); } catch (e) {}
            totalSweeps++;
            addLog("一键扫荡：第 " + totalSweeps + " 次完成（类型 " + keys.join("/") + "）", "success");
          } catch (e) {
            push.note+=" · 扫荡异常："+errorText(e);push.ready=false;addLog("一键扫荡异常：" + errorText(e), "warn");
            break;
          }
          await sleep(400);
        }
        setDailyStopReason("onekey_sweep_auto",push.note+" · 共扫荡 "+totalSweeps+" 轮",push.ready?"#a8df9b":"#ffd27a");
      }
    }
  ];

  function getDefaultDailySelection() {
    var defaultFalseIds = {
      mall_huankai49: true,
      mall_einherjar42: true,
      mall_soulcard44: true,
      mall_partner45: true
    };
    var map = {};
    DAILY_TASK_CATALOG.forEach(function (t) {
      if (defaultFalseIds[t.id]) { map[t.id] = false; return; }
      if (typeof t.smartDefault === "function") {
        try { map[t.id] = !!t.smartDefault(); return; } catch (e) {}
      }
      map[t.id] = t.defaultChecked !== false;
    });
    DAILY_TASK_CATALOG.forEach(function(t){
      if(typeof USER_DAILY_DEFAULT_PRESET.selection[t.id]==="boolean")map[t.id]=USER_DAILY_DEFAULT_PRESET.selection[t.id];
    });
    return map;
  }

  function loadDailySelection() {
    var map = getDefaultDailySelection();
    try {
      var raw = window.localStorage.getItem(DAILY_SELECTION_KEY) || window.localStorage.getItem("yd_starter_daily_tasks_v1");
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          DAILY_TASK_CATALOG.forEach(function (t) {
            if (typeof parsed[t.id] === "boolean") map[t.id] = parsed[t.id];
          });
        }
      }
    } catch (e) {}
    return map;
  }

  function saveDailySelection(map) {
    try { window.localStorage.setItem(DAILY_SELECTION_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function setDailyStopReason(id, reason, color) {
    dailyBatchState.stopReasons = dailyBatchState.stopReasons || {};
    dailyBatchState.stopReasons[id] = { text: reason, color: color || "#a8df9b" };
    updateDailyRowBadge(id, reason, color || "#a8df9b");
  }

  function updateDailyRowBadge(id, text, color) {
    if(specialistState&&specialistState.running&&specialistState.cfg)specialistState.message=text;
    if(dailyBatchState.statusMap[id]?.text!==text&&!/等待|超时|重试|失败/.test(text))fleetPulse.at=Date.now();
    dailyBatchState.statusMap[id] = { text: text, color: color, updatedAt: Date.now() };
    if (!dailyBatchState.panel) return;
    paintBadge(id,text,color);
  }
  function paintBadge(id,text,color){
    if(fleetLite||!drawable(dailyBatchState.panel))return;
    var el = dailyBatchState.panel.querySelector("[data-daily-status='" + id + "']");
    if (el) {
      el.textContent = text;
      el.title = text;
      el.style.color = color || "#9fb3a7";
    }
  }

  function renderDailyExecutionGraph() {
    if(fleetLite)return;
    var panel = dailyBatchState.panel;
    if(!drawable(panel))return;
    var host = panel && panel.querySelector("#ys_daily_execution_graph");
    if (!host) return;
    var records = dailyBatchState.executionRecords || [];
    function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function(c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
    function duration(ms) { var sec = Math.max(0, Math.floor(ms / 1000)); return Math.floor(sec / 60) + "分" + (sec % 60) + "秒"; }
    function clock(ms) { return ms ? new Date(ms).toLocaleTimeString() : "—"; }
    var history = dailyBatchState.durationHistory || {};
    var active = records.filter(function(r) { return r.started && !r.ended; });
    var done = records.filter(function(r) { return !!r.ended; }).length;
    var html = "<b style='color:#ffe6a8'>任务执行图 · 已结束 " + done + "/" + records.length + " · 正在执行 " + active.length + " 项</b>" +
      "<div style='margin:6px 0;color:#9fd8ff'>前置顺序 → 大活动并行 → 兑换/开箱顺序 → 养成多路并行 → 收尾</div>" +
      "<div style='color:#9fb3a7'>每阶段等待前一阶段全部结束；养成各路同时运行，符文完成后才运行四部位。耗时参考上次正常结束记录，并非承诺。</div>";
    var failed=records.filter(function(r){return r.ended&&(r.errorText||/停：异常|请求.*失败|未确认|超时/.test(r.outcome||""));});
    var queued=records.filter(function(r){return !r.started&&!r.ended;});
    html+="<div data-current-tasks style='margin-top:10px;padding:10px;background:#213326;border:1px solid #658663;border-radius:8px'><b style='color:#ffe6a8'>当前正在执行</b>";
    if(!active.length)html+="<div style='margin-top:5px'>"+(dailyBatchState.executionFinished?"本轮已结束，没有运行中的任务":"当前没有运行中的任务")+"</div>";
    active.forEach(function(r){
      var st=dailyBatchState.statusMap[r.id]||{},elapsedMs=Date.now()-r.started,estimate=Number(history[r.id])||0;
      var eta=estimate>elapsedMs?"参考剩余 "+duration(estimate-elapsedMs):"剩余时间暂无法可靠估算";
      html+="<div style='padding:8px 0;border-top:1px solid #40584a;margin-top:7px;color:#ffd27a'><b>▶ "+esc(r.title)+"</b>"+
        "<div style='color:#fff1c0;margin-top:3px'>当前动作："+esc(st.text||"正在启动")+"</div>"+
        "<div style='color:#becbc2'>已运行 "+duration(elapsedMs)+" · "+esc(eta)+(st.updatedAt?" · 动作更新于 "+clock(st.updatedAt):"")+"</div>"+
        "<div style='color:#9fb3a7'>结束条件："+esc(r.condition)+"</div></div>";
    });
    html+="</div>";
    if(failed.length)html+="<div style='margin-top:8px;color:#ff9c8d'><b>本轮异常 "+failed.length+" 项：</b>"+failed.map(function(r){return esc(r.title)+"（"+esc(r.errorText||r.outcome)+"）";}).join("；")+"</div>";
    if(queued.length)html+="<div style='margin-top:7px;color:#9fd8ff'>排队 "+queued.length+" 项："+queued.map(function(r){return esc(r.title);}).join("、")+"；等待前序任务结束后启动。</div>";
    if (!records.length) html += "<p>启动批量任务后显示实际队列。</p>";
    var head=host.firstElementChild,scroll=host.lastElementChild;
    if(!scroll||!scroll.hasAttribute("data-daily-graph-scroll")||head===scroll){
      host.innerHTML="<div></div><div data-daily-graph-scroll style='max-height:300px;overflow:auto;margin-top:6px;overflow-anchor:none'></div>";
      head=host.firstElementChild;scroll=host.lastElementChild;
    }
    if(head._ydHtml!==html){head.innerHTML=html;head._ydHtml=html;}
    var index=0;
    records.forEach(function(r) {
      var blockers = records.filter(function(b) { return !b.ended && (b.stage < r.stage || (b.stage === r.stage && b.lane === r.lane && b.index < r.index)); });
      var waiting = blockers.map(function(b) { return b.title; }).join("、");
      var status = r.ended ? r.outcome : r.started ? "执行中："+((dailyBatchState.statusMap[r.id]||{}).text||"正在启动") : dailyBatchState.executionFinished ? "未执行：批次已停止" : "等待：" + (waiting || "即将启动");
      var elapsed = r.started ? duration((r.ended || Date.now()) - r.started) : "—";
      var estimate = Number(history[r.id]) || 0;
      var eta = r.ended ? "已结束" : estimate ? (r.started ? "约剩 " + duration(Math.max(0, estimate - (Date.now() - r.started))) + (Date.now() - r.started >= estimate ? "（已超上次耗时，继续等待结束条件）" : "") : "上次耗时 " + duration(estimate)) : "无法可靠估算（等待目标达成、材料/预算耗尽或停止）";
      var rowHtml = "<div style='padding:7px 0;border-top:1px solid #40584a;color:" + (r.ended ? "#a8df9b" : r.started ? "#ffd27a" : "#9fd8ff") + "'><b>" + esc(r.title) + "</b> · " + esc(r.phase) + "<br>" + esc(status) +
        "<br><span style='color:#becbc2'>开始 " + clock(r.started) + " / 结束 " + clock(r.ended) + " · 耗时 " + elapsed + " · " + esc(eta) + "<br>结束条件/任务说明：" + esc(r.condition) + "</span></div>";
      var row=scroll.children[index++];
      if(!row){row=document.createElement("div");scroll.appendChild(row);}
      if(row._ydHtml!==rowHtml){row.innerHTML=rowHtml;row._ydHtml=rowHtml;}
    });
    while(scroll.childElementCount>index)scroll.lastElementChild.remove();
  }

  function refreshDailyRunButton() {
    if (!drawable(dailyBatchState.panel)) return;
    var btn = dailyBatchState.panel.querySelector("#ys_daily_run");
    if (!btn) return;
    if (dailyBatchState.running) {
      btn.textContent = "停止当前批量任务";
      btn.style.background = "#752f29";
      btn.style.borderColor = "#e07368";
    } else {
      btn.textContent = "按顺序执行已勾选任务";
      btn.style.background = "#28653e";
      btn.style.borderColor = "#8ecf9b";
    }
  }

  // Session-only journal. Never persist credentials or replay an uncertain purchase.
  var reconnectKey="yd_fleet_resume_v1",resumeMain=false,resumedToken=-1;
  function readResume(){
    try{
      const rec=JSON.parse(window.sessionStorage.getItem(reconnectKey)||"null");
      const role=dailyRoleKey(window.GameGlobalYDXZ);
      if(role&&rec?.role===role&&rec.day===dailyDate()&&Array.isArray(rec.pending)&&Array.isArray(rec.inflight))return rec;
    }catch{}
    return null;
  }
  function saveResume(update){
    try{
      const role=dailyRoleKey(window.GameGlobalYDXZ);
      if(!role||!reconnectKey)return;
      const rec=readResume()||{role,day:dailyDate(),main:false,daily:false,handled:false,pending:[],inflight:[]};
      Object.assign(rec,update);
      if(!rec.main&&!rec.daily)window.sessionStorage.removeItem(reconnectKey);
      else window.sessionStorage.setItem(reconnectKey,JSON.stringify(rec));
    }catch{}
  }
  function rememberQueue(){
    if(!dailyBatchState.running||specialistState?.running)return;
    const left=dailyBatchState.executionRecords.filter(r=>!r.ended);
    saveResume({daily:true,handled:true,pending:left.filter(r=>!r.started).map(r=>r.id),inflight:left.filter(r=>r.started).map(r=>r.id)});
  }
  function reconnectTasks(){
    const rec=readResume(),g=window.GameGlobalYDXZ;
    if(!rec||!alreadyInGame()||islandOnlyMode||specialistState?.running||runSettling||running||dailyBatchState.running)
      return {ok:true,skipped:true};
    const entries=roleLedger(g)?.entries||{};
    const safe=new Set(["claim_mails","mall_daily_free","daily_chest_exchange","onekey_sweep_auto","login_priv33","mysterious_gift50"]);
    const review=rec.inflight.filter(id=>!safe.has(id)&&entries[id]?.state!=="已完成");
    const ids=[...new Set([...rec.pending,...rec.inflight.filter(id=>safe.has(id))])]
      .filter(id=>!review.includes(id)&&entries[id]?.state!=="已完成");
    if(rec.main){
      if(!panel)openPanel();
      if(!startButton)return {ok:false,reason:"起号面板未就绪"};
      resumeMain=true;
      try{startButton.click()}finally{resumeMain=false}
      if(!running)return {ok:false,reason:"起号未启动"};
    }
    if(rec.daily&&ids.length)runSelectedDailyTasks(ids);
    else saveResume({daily:false,pending:[],inflight:[]});
    const message="重连续跑："+(rec.main?"继续主线，":"")+"日常 "+(rec.daily?ids.length:0)+" 项"+(review.length?"，中断待核对："+review.join("、"):"");
    addLog(message,review.length?"warn":"info");
    return {ok:true,message};
  }

  async function runSelectedDailyTasks(selectedIds, externalToken) {
    try{checkFleetZone()}catch(e){addLog(zoneDeniedText,"warn");return}
    if(islandOnlyMode)return;
    if(specialistState&&specialistState.running){addLog("该账号专项强化正在运行，日常暂不启动","warn");return;}
    var g = window.GameGlobalYDXZ;
    if (!g || !g.OpenBoxModel) {
      addLog("游戏数据尚未就绪，请先进入主城", "warn");
      return;
    }
    var useOwnToken = externalToken === undefined;
    var tok = externalToken;
    if (useOwnToken) {
      if (dailyBatchState.running) return;
      dailyBatchState.running = true;
      dailyBatchState.token += 1;
      dailyBatchState.errorLogs = [];
      dailyBatchState.liveLogs = [];
      dailyBatchState.currentTask = "";
      tok = "daily:" + dailyBatchState.token;
      renderDailyErrorBox();
      renderDailyLiveBox();
      refreshDailyRunButton();
    }
    var batchOwner={};dailyBatchState.owner=batchOwner;
    var sel = selectedIds || loadDailySelection();
    if(Array.isArray(sel)){var selectedMap={};sel.forEach(function(id){selectedMap[id]=true;});sel=selectedMap;}
    var parallelEventIds = [
      "secret_roll", "classic_treasury8011", "smashing_eggs39",
      "pagoda_einherjar48", "gashapon52", "knife54", "moonbox57"
    ];
    var preOrder = [
      "daily_chest_exchange", "onekey_sweep_auto", "claim_mails", "mall_daily_free", "camp_war", "guild_auto_join", "guild_inspire", "honor_road",
      "addup_recharge", "fortune_59", "lucky_wheel", "daily_turntable", "mysterious_gift50", "back_new2001", "back_old2101", "magic55",
      "mall_cards", "mall_privileges", "mall_suit48", "mall_huankai49",
      "mall_daily_chest", "mall_pet_ore", "mall_warlord43", "mall_relic47", "mall_einherjar42", "mall_soulcard44", "mall_partner45",
      "login_priv33", "mall_daily_special", "mall_growth",
      "custom_gifts", "weekfund_huankai", "limited_huankai"
    ];
    var midOrder = [
      "bounty_shop", "secret_shop", "limit_exchange40", "huankai_upgrade", "backpack_auto_open"
    ];
    // 第六组养成并行管线：宝石 / 魔兽 / 群雄招募 / 群雄培养 / 秘宝招募 / 秘宝培养 / 精炼 / 挑战试炼 / 符文连抽→四部位 / 战宠 / 宝箱 / 折扣商店 全并行
    var parallelGrowthPipelines = [
      ["gem_auto_upgrade"],
      ["pet_auto_enhance"],
      ["warlord_auto_recruit"],
      ["warlord_auto_train"],
      ["rarity_auto_recruit"],
      ["rarity_auto_train"],
      ["equip_auto_refine"],
      ["trial_tower_climb"],
      ["rune_auto_draw", "four_slots_auto"],
      ["partner_pig_auto"],
      ["chest_auto_open"],
      ["discount_shop_buy"],
      ["artifact_daily_once"],
      ["soulcard_auto_growth"],
      ["grange_auto_growth"]
    ];
    var finalOrder = ["claim_mails", "claim_all_acts"];
    var byId = {};
    DAILY_TASK_CATALOG.forEach(function (t) { byId[t.id] = t; });
    var preQueue = preOrder.map(function (id) { return byId[id]; }).filter(function (t) { return t && sel[t.id]; });
    var parQueue = parallelEventIds.map(function (id) { return byId[id]; }).filter(function (t) { return t && sel[t.id]; });
    var midQueue = midOrder.map(function (id) { return byId[id]; }).filter(function (t) { return t && sel[t.id]; });
    var growthQueues = parallelGrowthPipelines.map(function (ids) {
      return ids.map(function (id) { return byId[id]; }).filter(function (t) { return t && sel[t.id]; });
    }).filter(function (q) { return q.length > 0; });
    var growthCount = growthQueues.reduce(function (s, q) { return s + q.length; }, 0);
    var finalQueue = finalOrder.map(function (id) { return byId[id]; }).filter(function (t) { return t && sel[t.id]; });
    var totalCount = preQueue.length + parQueue.length + midQueue.length + growthCount + finalQueue.length;
    DAILY_TASK_CATALOG.forEach(function (t) {
      updateDailyRowBadge(t.id, sel[t.id] ? "排队中" : "未勾选", sel[t.id] ? "#9fd8ff" : "#6c786e");
    });
    dailyBatchState.executionRecords = [];
    dailyBatchState.executionFinished = false;
    try { dailyBatchState.durationHistory = JSON.parse(window.localStorage.getItem("yd_daily_duration_v1") || "{}"); } catch (e) { dailyBatchState.durationHistory = {}; }
    function trackQueue(queue, stage, lane, phase) {
      queue.forEach(function(t, index) { dailyBatchState.executionRecords.push({ id: t.id, title: t.title.split("（")[0], condition: t.desc, stage: stage, lane: lane, index: index, phase: phase, started: 0, ended: 0 }); });
    }
    trackQueue(preQueue, 0, 0, "前置顺序");
    parQueue.forEach(function(t, i) { trackQueue([t], 1, i, "大活动并行"); });
    trackQueue(midQueue, 2, 0, "兑换/开箱顺序");
    growthQueues.forEach(function(q, i) { trackQueue(q, 3, i, "养成并行#" + (i + 1)); });
    trackQueue(finalQueue, 4, 0, "收尾");
    rememberQueue();
    renderDailyExecutionGraph();
    addLog("批量日常任务开始：共勾选 " + totalCount + " 项（前置 " + preQueue.length + " → 并发大活动 " + parQueue.length +
      " → 兑换/开箱 " + midQueue.length + " → 并发养成 " + growthCount + "（" + growthQueues.length + "路并行）→ 收尾 " + finalQueue.length + "）", "success");

    async function execOne(taskItem, labelTag) {
      var record = dailyBatchState.executionRecords.find(function(r) { return r.id === taskItem.id && !r.started; });
      if (record) record.started = Date.now();
      rememberQueue();
      renderDailyExecutionGraph();
      dailyBatchState.currentTask = taskItem.title.split("（")[0];
      dailyBatchState.stopReasons = dailyBatchState.stopReasons || {};
      dailyBatchState.runningFlags = dailyBatchState.runningFlags || {};
      delete dailyBatchState.stopReasons[taskItem.id];
      dailyBatchState.runningFlags[taskItem.id] = true;
      updateDailyRowBadge(taskItem.id, "执行中...", "#ffd27a");
      addLog("【" + labelTag + "】" + taskItem.title);
      try {
        await trackedDaily(taskItem.id,g,tok,(game,t)=>taskItem.run(game,t));
        if(dailyBatchState.owner!==batchOwner)return;
        var sr = dailyBatchState.stopReasons[taskItem.id];
        if (!dailyTaskStillAlive(tok)) {
          updateDailyRowBadge(taskItem.id, "停：用户手动停止", "#ff9c8d");
        } else if (sr && sr.text) {
          updateDailyRowBadge(taskItem.id, sr.text, sr.color || "#a8df9b");
        } else {
          updateDailyRowBadge(taskItem.id, "已完成", "#a8df9b");
        }
      } catch (err) {
        if(dailyBatchState.owner!==batchOwner)return;
        if(record)record.errorText=errorText(err);
        updateDailyRowBadge(taskItem.id, "停：异常(" + errorText(err).slice(0, 18) + ")", "#ff9c8d");
        addLog("批量任务异常（" + taskItem.title + "）：" + errorText(err), "error");
      } finally {
        if(dailyBatchState.owner!==batchOwner)return;
        dailyBatchState.runningFlags[taskItem.id] = false;
        if (record) {
          record.ended = Date.now();
          rememberQueue();
          record.outcome = (dailyBatchState.statusMap[taskItem.id] || {}).text || "已结束";
          if (dailyTaskStillAlive(tok) && !/异常/.test(record.outcome)) {
            dailyBatchState.durationHistory[record.id] = record.ended - record.started;
            try { window.localStorage.setItem("yd_daily_duration_v1", JSON.stringify(dailyBatchState.durationHistory)); } catch (e) {}
          }
          addLog("任务结束：" + record.title + "；" + record.outcome + "；耗时 " + Math.round((record.ended - record.started) / 1000) + " 秒");
        }
        renderDailyExecutionGraph();
      }
    }

    try {
      for (var i = 0; i < preQueue.length && dailyTaskStillAlive(tok); i++) {
        await execOne(preQueue[i], "顺序 " + (i + 1) + "/" + preQueue.length);
        await sleep(200);
      }
      if (parQueue.length && dailyTaskStillAlive(tok)) {
        addLog("开始并发执行 " + parQueue.length + " 个耗时大活动（代金券下单已自动串行排队防限频）", "success");
        await Promise.all(parQueue.map(function (taskItem, idx) {
          return execOne(taskItem, "并发活动 " + (idx + 1) + "/" + parQueue.length);
        }));
      }
      for (var m = 0; m < midQueue.length && dailyTaskStillAlive(tok); m++) {
        await execOne(midQueue[m], "兑换开箱 " + (m + 1) + "/" + midQueue.length);
        await sleep(200);
      }
      if (growthQueues.length && dailyTaskStillAlive(tok)) {
        addLog("开始 " + growthQueues.length + " 路并发养成（魔兽 / 宝石 / 群雄招募培养 / 秘宝招募培养 / 精炼 同时执行）", "success");
        await Promise.all(growthQueues.map(function (pipe, pIdx) {
          return (async function () {
            for (var k = 0; k < pipe.length && dailyTaskStillAlive(tok); k++) {
              await execOne(pipe[k], "并发养成#" + (pIdx + 1));
              await sleep(160);
            }
          })();
        }));
      }
      for (var j = 0; j < finalQueue.length && dailyTaskStillAlive(tok); j++) {
        await execOne(finalQueue[j], "收尾 " + (j + 1) + "/" + finalQueue.length);
        await sleep(200);
      }
      if(dailyBatchState.owner!==batchOwner)return;
      dailyBatchState.currentTask = "";
      if (dailyTaskStillAlive(tok)) {
        addLog("已勾选的批量日常任务全部执行完毕！", "success");
      } else {
        addLog("批量日常任务已停止", "warn");
      }
    } finally {
      if(dailyBatchState.owner!==batchOwner)return;
      dailyBatchState.executionFinished = true;
      renderDailyExecutionGraph();
      if (useOwnToken) {
        saveResume({daily:false,handled:true,pending:[],inflight:[]});
        dailyBatchState.running = false;
        refreshDailyRunButton();
      }
    }
  }

  // ===== 高级配置弹窗（C2 / C3 / D1 / D3） =====
  function openDailySubModal(title, bodyHtml, onBind) {
    var old = document.getElementById("yd_daily_sub_modal");
    if (old) old.remove();
    var m = document.createElement("div");
    m.id = "yd_daily_sub_modal";
    m.style.cssText =
      "position:fixed;top:42px;left:50%;transform:translateX(-50%);z-index:2147483620;" +
      "width:min(620px,calc(100vw - 24px));max-height:86vh;overflow:auto;" +
      "box-sizing:border-box;padding:14px;border:2px solid #8ecf9b;" +
      "border-radius:12px;background:rgba(12,21,16,.995);color:#e8e1d0;" +
      "font:13px/1.45 sans-serif;box-shadow:0 14px 48px #000e";
    m.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:10px'>" +
        "<b style='font-size:16px;color:#ffe6a8'>" + escapeHtml(title) + "</b>" +
        "<button id='ys_sub_close' type='button' style='padding:4px 10px'>关闭</button>" +
      "</div>" +
      "<div id='ys_sub_body'>" + bodyHtml + "</div>";
    document.body.appendChild(m);
    m.querySelector("#ys_sub_close").onclick = function () { m.remove(); };
    if (typeof onBind === "function") onBind(m);
  }

  function renderPriorityListEditor(container, items, onSave) {
    var list = items.slice();
    function draw() {
      container.innerHTML =
        "<div style='display:flex;gap:6px;margin-bottom:8px'>" +
          "<button type='button' data-prio-all='1' style='flex:1;padding:5px;border:1px solid #587064;border-radius:6px;background:#203428;color:#dff7ef'>全选</button>" +
          "<button type='button' data-prio-none='1' style='flex:1;padding:5px;border:1px solid #587064;border-radius:6px;background:#203428;color:#dff7ef'>全不选</button>" +
        "</div>" +
        list.map(function (it, idx) {
          return "<div style='display:flex;align-items:center;gap:8px;padding:6px 8px;margin-bottom:5px;border:1px solid #354c3f;border-radius:7px;background:#16241b'>" +
            "<input type='checkbox' data-prio-chk='" + idx + "' " + (it.enabled ? "checked" : "") + ">" +
            "<span style='color:#9fd8ff;font-size:11px;min-width:22px'>#" + (idx + 1) + "</span>" +
            "<div style='flex:1;min-width:0'>" +
              "<div style='color:#ffe6a8;font-weight:bold'>" + escapeHtml(it.name) + "</div>" +
              "<div style='font-size:11px;color:#9fb3a7'>消耗：" + escapeHtml(it.costLabel) + (it.isDiamond ? "（花钻石）" : "") + "</div>" +
            "</div>" +
            "<button type='button' data-prio-up='" + idx + "' style='padding:2px 7px'>↑</button>" +
            "<button type='button' data-prio-down='" + idx + "' style='padding:2px 7px'>↓</button>" +
          "</div>";
        }).join("");

      function commit() {
        var order = list.map(function (x) { return x.key; });
        var enabled = {};
        list.forEach(function (x) { enabled[x.key] = !!x.enabled; });
        onSave(order, enabled);
      }
      container.querySelector("[data-prio-all]").onclick = function () {
        list.forEach(function (x) { x.enabled = true; });
        commit(); draw();
      };
      container.querySelector("[data-prio-none]").onclick = function () {
        list.forEach(function (x) { x.enabled = false; });
        commit(); draw();
      };
      container.querySelectorAll("input[data-prio-chk]").forEach(function (inp) {
        inp.onchange = function () {
          var i = Number(inp.getAttribute("data-prio-chk"));
          list[i].enabled = !!inp.checked;
          commit();
        };
      });
      container.querySelectorAll("button[data-prio-up]").forEach(function (btn) {
        btn.onclick = function () {
          var i = Number(btn.getAttribute("data-prio-up"));
          if (i <= 0) return;
          var tmp = list[i - 1]; list[i - 1] = list[i]; list[i] = tmp;
          commit(); draw();
        };
      });
      container.querySelectorAll("button[data-prio-down]").forEach(function (btn) {
        btn.onclick = function () {
          var i = Number(btn.getAttribute("data-prio-down"));
          if (i >= list.length - 1) return;
          var tmp = list[i + 1]; list[i + 1] = list[i]; list[i] = tmp;
          commit(); draw();
        };
      });
    }
    draw();
  }

  function openB1ConfigModal() {
    var g = window.GameGlobalYDXZ;
    var act = g && g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(41);
    if (!act) { addLog("当前未检测到开启中的定制礼包（Type 41）活动", "warn"); return; }
    var cfgMap = (g.Config && g.Config.KnightsActivityType41Config &&
      g.Config.KnightsActivityType41Config[act.id]) || (act.GetConfig && act.GetConfig()) || {};
    var poolRoot = (g.Config && g.Config.KnightsActivityType41PoolConfig) || {};
    var poolCfg = poolRoot[act.id] || poolRoot;
    var itemTable = (g.Config && g.Config.KnightsItemConfig) || {};
    var seen = {};
    var rawList = [];
    Object.keys(cfgMap).forEach(function (k) {
      var row = cfgMap[k];
      var slots = (row && Array.isArray(row.chooseItem)) ? row.chooseItem : [];
      slots.forEach(function (poolIds) {
        if (!Array.isArray(poolIds)) return;
        poolIds.forEach(function (pid) {
          var pRow = poolCfg[pid] || {};
          var itemObj = pRow.reward || pRow.item || {};
          var itemId = Number(itemObj.id || pRow.itemId) || 0;
          if (!itemId || seen[itemId]) return;
          seen[itemId] = true;
          var it = itemTable[itemId] || {};
          rawList.push({ key: itemId, name: translatedText(it.name, String(itemId)), costLabel: "ID:" + itemId });
        });
      });
    });
    if (!rawList.length) { addLog("定制礼包当前无可选奖励配置", "warn"); return; }
    var b1 = (loadDailyAdvCfg().b1) || { order: [], enabled: {} };
    var order = Array.isArray(b1.order) ? b1.order.map(Number) : [];
    var enabledMap = b1.enabled || {};
    rawList.sort(function (a, b) {
      var ia = order.indexOf(a.key);
      var ib = order.indexOf(b.key);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.key - b.key;
    });
    var items = rawList.map(function (it) {
      return { key: it.key, name: it.name, costLabel: it.costLabel, enabled: enabledMap[String(it.key)] !== false };
    });
    openDailySubModal("B1 定制礼包 1-9：自选奖励优先级配置（靠前优先选中）", "<div id='ys_b1_list'></div>", function (m) {
      renderPriorityListEditor(m.querySelector("#ys_b1_list"), items, function (ord, en) {
        var adv = loadDailyAdvCfg();
        adv.b1 = { order: ord, enabled: en };
        saveDailyAdvCfg(adv);
      });
    });
  }

  function openE2ConfigModal() {
    var g = window.GameGlobalYDXZ;
    var pm = g && g.PetModel;
    var wcMap = (g && g.Config && g.Config.KnightsWarcraftConfig) || {};
    var cfg = Object.assign({
      targetUid: 0, feedUid: 0, useSuperOre: true, autoBacktrack: true, maxLv: 25,
      hatchRedEgg: true, hatchAllEggs: true,
      buyDiamondEgg: false, maxDiamondEgg: 300000,
      buyPackEgg: false, packEggBatch: 10, maxPackEggBatches: 10,
      mergeExpSpirits: true, autoComposeAndShard: true, autoAwake: true, autoSkillRefine: true, stopFourBrilliant25: true
    }, loadDailyAdvCfg().e2 || {});
    var petList = (pm && Array.isArray(pm.petList)) ? pm.petList : [];
    var unlockedPets = petList.filter(function (p) { return isPetEnhanceUnlocked(g, p); });
    var mythicPets = petList.filter(function (p) {
      return p && !p.inBag && wcMap[p.id] && Number(wcMap[p.id].type) === 1 && Number(wcMap[p.id].quality) >= 8;
    });
    var eqUid = Number(pm && pm.petSlot && pm.petSlot.uid) || 0;
    var opts = "<option value='0'" + (!Number(cfg.targetUid) ? " selected" : "") + ">默认：上阵魔兽（需超凡1星+）</option>";
    if (!unlockedPets.length) {
      opts += "<option value='0' disabled>当前暂无超凡1星及以上魔兽（请先开蛋合成觉醒1星）</option>";
    } else {
      unlockedPets.forEach(function (p) {
        var nm = getPetDisplayName(g, p);
        var tag = Number(p.uid) === eqUid ? " [上阵]" : "";
        opts += "<option value='" + p.uid + "'" + (Number(cfg.targetUid) === Number(p.uid) ? " selected" : "") + ">" +
          escapeHtml(nm + tag + " · 强化Lv." + Number(p.enhanceLv || 0) + " (uid=" + p.uid + ")") + "</option>";
      });
    }
    var feedOpts = "<option value='0'" + (!Number(cfg.feedUid) ? " selected" : "") + ">默认：上阵超凡 / 首只超凡</option>";
    mythicPets.forEach(function (p) {
      var nm = getPetDisplayName(g, p);
      var tag = Number(p.uid) === eqUid ? " [上阵]" : "";
      feedOpts += "<option value='" + p.uid + "'" + (Number(cfg.feedUid) === Number(p.uid) ? " selected" : "") + ">" +
        escapeHtml(nm + tag + " · 等级Lv." + Number(p.lv || 1) + " (uid=" + p.uid + ")") + "</option>";
    });
    var packPlans = getPetPackPlans(cfg);
    var orePlansE2 = buildPackPlans(PET_ENHANCE_ORE_PACK_DEFS, cfg.orePackPlans);
    var packRowsHtml = PET_LIMIT_PACK_DEFS.map(function (d) {
      var p = packPlans[d.id];
      return "<tr>" +
        "<td style='padding:3px 4px;white-space:nowrap'><label><input class='ys_e2_pk_en' data-id='" + d.id + "' type='checkbox' " + (p.enabled ? "checked" : "") + "> " + escapeHtml(d.name) + "</label></td>" +
        "<td style='padding:3px 4px;color:#ffd27a;white-space:nowrap'>¥" + d.cash + "</td>" +
        "<td style='padding:3px 4px;color:#b8d4c2;font-size:11px'>" + escapeHtml(d.desc) + "</td>" +
        "<td style='padding:3px 4px;font-size:11px'>" + getPackPurchasedStatusHtml(Object.assign({ isLimit: true }, d)) + "</td>" +
        "<td style='padding:3px 4px'><input class='ys_e2_pk_batch' data-id='" + d.id + "' type='number' min='1' max='99' value='" + p.batch + "' style='width:44px;padding:2px;background:#16241b;color:#fff;border:1px solid #587064'></td>" +
        "<td style='padding:3px 4px'><input class='ys_e2_pk_times' data-id='" + d.id + "' type='number' min='0' max='100' value='" + p.maxTimes + "' style='width:44px;padding:2px;background:#16241b;color:#fff;border:1px solid #587064'></td>" +
      "</tr>";
    }).join("");
    var html =
      "<div style='display:flex;flex-direction:column;gap:8px'>" +
        "<label>经验精灵喂食目标（超凡魔兽）：<select id='ys_e2_feed' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064;max-width:290px'>" + feedOpts + "</select></label>" +
        "<label>强化目标魔兽（仅超凡1星+）：<select id='ys_e2_pet' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064;max-width:290px'>" + opts + "</select></label>" +
        "<label>强化目标上限等级：<input id='ys_e2_lv' type='number' min='1' max='30' value='" + (Number(cfg.maxLv) || 25) + "' style='width:80px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label><input id='ys_e2_red' type='checkbox' " + (cfg.hatchRedEgg !== false ? "checked" : "") + "> 自动打开背包全部橙蛋（301000003）</label>" +
        "<label><input id='ys_e2_all_egg' type='checkbox' " + (cfg.hatchAllEggs !== false ? "checked" : "") + "> 同时自动打开蓝蛋/绿蛋（301000002/301000001）</label>" +
        "<label><input id='ys_e2_comp' type='checkbox' " + (cfg.autoComposeAndShard !== false ? "checked" : "") + "> 参考助手逻辑：超凡以下全部自动合成 + 5碎片/超凡箱合成</label>" +
        "<label><input id='ys_e2_exp' type='checkbox' " + (cfg.mergeExpSpirits !== false ? "checked" : "") + "> 喂食目标满级时，经验精灵合并到一起释放格子</label>" +
        "<label><input id='ys_e2_awake' type='checkbox' " + (cfg.autoAwake !== false ? "checked" : "") + "> 保留雷神/德古拉/史矛格/月之祭司4底子，多余超凡自动觉醒</label>" +
        "<label><input id='ys_e2_four25' type='checkbox' " + (cfg.stopFourBrilliant25 !== false ? "checked" : "") + "> 四种璀璨+25且3只助战均达300级后停止（助战未满300级前继续买蛋/开蛋并平均喂养助战至300级）</label>" +
        "<label><input id='ys_e2_skill_refine' type='checkbox' " + (cfg.autoSkillRefine !== false ? "checked" : "") + "> 出战技能金币洗练：高级/中级攻击百分比、血量百分比，任意3种替换并继续，4种齐全即停</label>" +
        "<label><input id='ys_e2_super' type='checkbox' " + (cfg.useSuperOre !== false ? "checked" : "") + "> 使用极品魔能矿（304000002）保底强化（不足停手防掉级）</label>" +
        "<label><input id='ys_e2_bt' type='checkbox' " + (cfg.autoBacktrack !== false ? "checked" : "") + "> 失败触发回溯弹窗时自动放弃回溯继续强化</label>" +
        "<div style='border-top:1px solid #354c3e;padding-top:6px;display:flex;flex-direction:column;gap:6px'>" +
          "<label><input id='ys_e2_ore_en' type='checkbox' " + (cfg.buyEnhanceOrePack !== false ? "checked" : "") + "> 强化材料（魔能矿/极品矿）不足时，自动买魔兽强化礼包1~2（默认每次买1个）</label>" +
          renderPackPlanTable(PET_ENHANCE_ORE_PACK_DEFS, orePlansE2, "ys_e2_ore", "魔兽强化礼包（严禁买保级花/回溯石）") +
        "</div>" +
        "<div style='border-top:1px solid #354c3e;padding-top:6px;display:flex;flex-direction:column;gap:6px'>" +
          "<label><input id='ys_e2_dia_en' type='checkbox' " + (cfg.buyDiamondEgg ? "checked" : "") + "> 背包无蛋时允许「钻石买蛋」（蓝蛋 150钻/个）</label>" +
          "<label>钻石买蛋上限：<input id='ys_e2_dia_max' type='number' min='0' step='15000' value='" + (Number(cfg.maxDiamondEgg) || 300000) + "' style='width:120px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
          "<label><input id='ys_e2_pack_en' type='checkbox' " + (cfg.buyPackEgg ? "checked" : "") + "> 背包无蛋时允许「礼包买蛋」（按已触发档位依次购买）</label>" +
          "<table style='width:100%;border-collapse:collapse;font-size:12px;background:#111d16;border:1px solid #354c3e;border-radius:4px'>" +
            "<thead><tr style='color:#9ed0ab;border-bottom:1px solid #354c3e'>" +
              "<th style='text-align:left;padding:3px 4px'>魔兽限时礼包</th>" +
              "<th style='text-align:left;padding:3px 4px'>单价</th>" +
              "<th style='text-align:left;padding:3px 4px'>每份内容</th>" +
              "<th style='text-align:left;padding:3px 4px'>已购状态</th>" +
              "<th style='text-align:left;padding:3px 4px'>单次份数</th>" +
              "<th style='text-align:left;padding:3px 4px'>购买次数</th>" +
            "</tr></thead>" +
            "<tbody>" + packRowsHtml + "</tbody>" +
          "</table>" +
        "</div>" +
        "<button id='ys_e2_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存魔兽全自动配置</button>" +
      "</div>";
    openDailySubModal("E2 魔兽全自动配置", html, function (m) {
      m.querySelector("#ys_e2_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        var nextPlans = {};
        PET_LIMIT_PACK_DEFS.forEach(function (d) {
          var enEl = m.querySelector(".ys_e2_pk_en[data-id='" + d.id + "']");
          var bEl = m.querySelector(".ys_e2_pk_batch[data-id='" + d.id + "']");
          var tEl = m.querySelector(".ys_e2_pk_times[data-id='" + d.id + "']");
          nextPlans[d.id] = {
            enabled: !!(enEl && enEl.checked),
            batch: Math.max(1, Math.min(99, Number(bEl && bEl.value) || d.defBatch)),
            maxTimes: Math.max(0, Number(tEl && tEl.value) || 0)
          };
        });
        adv.e2 = {
          targetUid: Number(m.querySelector("#ys_e2_pet").value) || 0,
          feedUid: Number(m.querySelector("#ys_e2_feed").value) || 0,
          maxLv: Math.max(1, Number(m.querySelector("#ys_e2_lv").value) || 25),
          hatchRedEgg: !!m.querySelector("#ys_e2_red").checked,
          hatchAllEggs: !!m.querySelector("#ys_e2_all_egg").checked,
          autoComposeAndShard: !!m.querySelector("#ys_e2_comp").checked,
          mergeExpSpirits: !!m.querySelector("#ys_e2_exp").checked,
          autoAwake: !!m.querySelector("#ys_e2_awake").checked,
          autoSkillRefine: !!m.querySelector("#ys_e2_skill_refine").checked,
          stopFourBrilliant25: !!m.querySelector("#ys_e2_four25").checked,
          useSuperOre: !!m.querySelector("#ys_e2_super").checked,
          autoBacktrack: !!m.querySelector("#ys_e2_bt").checked,
          buyDiamondEgg: !!m.querySelector("#ys_e2_dia_en").checked,
          maxDiamondEgg: Math.max(0, Number(m.querySelector("#ys_e2_dia_max").value) || 0),
          buyPackEgg: !!m.querySelector("#ys_e2_pack_en").checked,
          buyEnhanceOrePack: !!m.querySelector("#ys_e2_ore_en").checked,
          orePackPlans: readPackPlanTable(m, PET_ENHANCE_ORE_PACK_DEFS, "ys_e2_ore"),
          packPlans: nextPlans,
          packEggBatch: nextPlans[608066].batch,
          maxPackEggBatches: nextPlans[608066].maxTimes
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E2 魔兽全自动配置", "success");
        m.remove();
      };
    });
  }

  function openE3ConfigModal() {
    var cfg = Object.assign({
      minQuality: 7, allowDiamond: true, maxDiamond: 500000, buyLimitPack: true, packBatch: 10, maxPackBatches: 20,
      useCampSelectBox: true, priorityHeroes: ["吕布", "司马懿", "周瑜", "诸葛亮"], packPlans: null
    }, loadDailyAdvCfg().e3 || {});
    var heroesText = (Array.isArray(cfg.priorityHeroes) ? cfg.priorityHeroes : ["吕布", "司马懿", "周瑜", "诸葛亮"]).join(",");
    var wDefs = getWarlordPackDefs(window.GameGlobalYDXZ);
    var wPlans = buildPackPlans(wDefs, cfg.packPlans);
    var html =
      "<div style='display:flex;flex-direction:column;gap:8px'>" +
        "<label>目标品质筛选（参考助手逻辑）：<select id='ys_e3_q' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='7'" + (Number(cfg.minQuality) === 7 ? " selected" : "") + ">只抽红色及以上（无红则普通令首抽1次后免费放弃）</option>" +
          "<option value='6'" + (Number(cfg.minQuality) === 6 ? " selected" : "") + ">只抽红+橙/黄（无红橙则普通令首抽1次后免费放弃）</option>" +
          "<option value='0'" + (Number(cfg.minQuality) === 0 ? " selected" : "") + ">不限品质（整轮全部抽完）</option>" +
        "</select></label>" +
        "<label>指定武将自选优先级（逗号分隔，靠前优先）：<input id='ys_e3_heroes' type='text' value='" + escapeHtml(heroesText) + "' style='width:100%;margin-top:4px;padding:6px;box-sizing:border-box;background:#16241b;color:#ffe6a8;border:1px solid #587064;border-radius:5px'></label>" +
        "<label><input id='ys_e3_box' type='checkbox' " + (cfg.useCampSelectBox !== false ? "checked" : "") + "> 阵营自选刷新令按 魏:蜀:吴:群 = 1.5:1.5:1.5:1 自动选最低阵营</label>" +
        "<label><input id='ys_e3_dia_en' type='checkbox' " + (cfg.allowDiamond !== false ? "checked" : "") + "> 允许消耗钻石招募</label>" +
        "<label>钻石消耗上限：<input id='ys_e3_dia' type='number' min='0' step='10000' value='" + (Number(cfg.maxDiamond) || 0) + "' style='width:140px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label><input id='ys_e3_pack_en' type='checkbox' " + (cfg.buyLimitPack !== false ? "checked" : "") + "> 高级招募令不足时花代金自动购买下方勾选的群雄礼包</label>" +
        renderPackPlanTable(wDefs, wPlans, "ys_e3_pk", "群雄礼包（实时读取触发状态）") +
        "<button id='ys_e3_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存群雄招募配置</button>" +
      "</div>";
    openDailySubModal("E3 群雄招募配置", html, function (m) {
      m.querySelector("#ys_e3_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        var rawH = String(m.querySelector("#ys_e3_heroes").value || "");
        var hList = rawH.split(/[,，、\s]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        var nextPlans = readPackPlanTable(m, wDefs, "ys_e3_pk");
        adv.e3 = {
          minQuality: Number(m.querySelector("#ys_e3_q").value) || 0,
          priorityHeroes: hList.length ? hList : ["吕布", "司马懿", "周瑜", "诸葛亮"],
          useCampSelectBox: !!m.querySelector("#ys_e3_box").checked,
          allowDiamond: !!m.querySelector("#ys_e3_dia_en").checked,
          maxDiamond: Math.max(0, Number(m.querySelector("#ys_e3_dia").value) || 0),
          buyLimitPack: !!m.querySelector("#ys_e3_pack_en").checked,
          packPlans: nextPlans,
          packBatch: (nextPlans[611066] && nextPlans[611066].batch) || 10,
          maxPackBatches: (nextPlans[611066] && nextPlans[611066].maxTimes) || 10
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E3 群雄招募配置", "success");
        m.remove();
      };
    });
  }

  function openE4ConfigModal() {
    var cfg = Object.assign({
      autoGashaponYufu: true,
      gashapon648Batch: 10,
      gashapon648MaxBatches: 5
    }, loadDailyAdvCfg().e4 || {});
    var g = window.GameGlobalYDXZ;
    var ob = g && g.OpenBoxModel;
    var curYufu = ob ? (Number(ob.getItemCountById(15500002)) || 0) : 0;
    var act52 = null;
    try { act52 = g && g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(52); } catch (e) {}
    var actOpen = !!(act52 && (typeof act52.isOpenActivity !== "function" || act52.isOpenActivity()));
    var hist520007 = (dailyBatchState.packPurchaseHistory && dailyBatchState.packPurchaseHistory[520007]) || null;
    var boughtSession = hist520007 ? Number(hist520007.count || 0) : 0;
    var statusHtml =
      "<div style='padding:8px 10px;border:1px solid #355240;border-radius:6px;background:#101d15;font-size:12px;color:#cde8d4;line-height:1.6'>" +
        "<div>当前传奇玉符（15500002）：<b style='color:#ffd27a'>" + curYufu + "</b></div>" +
        "<div>幸运扭蛋（Type 52）状态：" + (actOpen ? "<b style='color:#7ee08f'>已开启</b>" : "<b style='color:#ff9b9b'>未开启</b>") +
        " ｜ 本轮已购 648 礼包（520007）：<b style='color:#9fd8ff'>" + boughtSession + " 份</b></div>" +
      "</div>";
    var html =
      "<div style='display:flex;flex-direction:column;gap:10px'>" +
        statusHtml +
        "<label><input id='ys_e4_auto' type='checkbox' " + (cfg.autoGashaponYufu !== false ? "checked" : "") + "> 群雄升阶传奇玉符不足时，自动参与幸运扭蛋买 648 礼包 → 扭蛋 → 开箱补玉符</label>" +
        "<label>单次购买 648 礼包份数（默认 10 即 648×10）：<input id='ys_e4_batch' type='number' min='1' max='99' value='" + (Number(cfg.gashapon648Batch) || 10) + "' style='width:90px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label>最多购买轮次上限（0=不买，仅开现有扭蛋券/箱）：<input id='ys_e4_max' type='number' min='0' max='200' value='" + (Number(cfg.gashapon648MaxBatches) != null ? Number(cfg.gashapon648MaxBatches) : 5) + "' style='width:90px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<div style='font-size:11px;color:#9fc0a8'>说明：总购买份数上限 = 单次份数 × 最多轮次（默认 10 × 5 = 50 份）；每次会先开已有扭蛋宝箱与已有扭蛋券，仍不够才买 648 礼包。</div>" +
        "<button id='ys_e4_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存群雄培养配置</button>" +
      "</div>";
    openDailySubModal("E4 群雄培养配置（缺玉符自动幸运扭蛋补给）", html, function (m) {
      m.querySelector("#ys_e4_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        adv.e4 = {
          autoGashaponYufu: !!m.querySelector("#ys_e4_auto").checked,
          gashapon648Batch: Math.max(1, Math.min(99, Number(m.querySelector("#ys_e4_batch").value) || 10)),
          gashapon648MaxBatches: Math.max(0, Math.min(200, Number(m.querySelector("#ys_e4_max").value) || 0))
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E4 群雄培养配置（648×" + adv.e4.gashapon648Batch + "，上限 " + adv.e4.gashapon648MaxBatches + " 轮）", "success");
        m.remove();
      };
    });
  }

  function openE5ConfigModal() {
    var cfg = Object.assign({
      poolId: 101, minQuality: 7, allowDiamond: true, maxDiamond: 500000, buyLimitPack: true, packBatch: 10, maxPackBatches: 20, packPlans: null
    }, loadDailyAdvCfg().e5 || {});
    var rDefs = getRarityPackDefs(window.GameGlobalYDXZ);
    var rPlans = buildPackPlans(rDefs, cfg.packPlans);
    var html =
      "<div style='display:flex;flex-direction:column;gap:8px'>" +
        "<label>秘宝卡池：<select id='ys_e5_pool' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='101'" + (Number(cfg.poolId) !== 102 ? " selected" : "") + ">常驻秘宝池（101）</option>" +
          "<option value='102'" + (Number(cfg.poolId) === 102 ? " selected" : "") + ">限时秘宝池（102）</option>" +
        "</select></label>" +
        "<label>目标品质筛选（参考助手逻辑）：<select id='ys_e5_q' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='7'" + (Number(cfg.minQuality) === 7 ? " selected" : "") + ">只抽红色及以上（无红则普通令首抽1次后免费放弃）</option>" +
          "<option value='6'" + (Number(cfg.minQuality) === 6 ? " selected" : "") + ">只抽红+橙/黄（无红橙则普通令首抽1次后免费放弃）</option>" +
          "<option value='0'" + (Number(cfg.minQuality) === 0 ? " selected" : "") + ">不限品质（整轮全部抽完）</option>" +
        "</select></label>" +
        "<label><input id='ys_e5_dia_en' type='checkbox' " + (cfg.allowDiamond !== false ? "checked" : "") + "> 允许消耗钻石招募</label>" +
        "<label>钻石消耗上限：<input id='ys_e5_dia' type='number' min='0' step='10000' value='" + (Number(cfg.maxDiamond) || 0) + "' style='width:140px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label><input id='ys_e5_pack_en' type='checkbox' " + (cfg.buyLimitPack !== false ? "checked" : "") + "> 高级寻宝令不足时花代金自动购买下方勾选的秘宝礼包</label>" +
        renderPackPlanTable(rDefs, rPlans, "ys_e5_pk", "秘宝礼包（实时读取服务端全部档位）") +
        "<button id='ys_e5_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存秘宝招募配置</button>" +
      "</div>";
    openDailySubModal("E5 秘宝招募配置", html, function (m) {
      m.querySelector("#ys_e5_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        var nextPlans = readPackPlanTable(m, rDefs, "ys_e5_pk");
        adv.e5 = {
          poolId: Number(m.querySelector("#ys_e5_pool").value) === 102 ? 102 : 101,
          minQuality: Number(m.querySelector("#ys_e5_q").value) || 0,
          allowDiamond: !!m.querySelector("#ys_e5_dia_en").checked,
          maxDiamond: Math.max(0, Number(m.querySelector("#ys_e5_dia").value) || 0),
          buyLimitPack: !!m.querySelector("#ys_e5_pack_en").checked,
          packPlans: nextPlans,
          packBatch: (nextPlans[546023] && nextPlans[546023].batch) || 10,
          maxPackBatches: (nextPlans[546023] && nextPlans[546023].maxTimes) || 10
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E5 秘宝招募配置", "success");
        m.remove();
      };
    });
  }

  function openD5ConfigModal() {
    var cfg = Object.assign({
      buyPack: true, minStarLv: 7, skipIfDone: false, packPlans: null
    }, loadDailyAdvCfg().d5 || {});
    var pPlans = buildPackPlans(PAGODA48_PACK_DEFS, cfg.packPlans);
    var html =
      "<div style='display:flex;flex-direction:column;gap:8px'>" +
        "<b>当前目标："+soulLabel(soulMode(cfg.minStarLv))+"（总控与本地取更高要求）</b>"+
        "<label>本地最低星级：<select id='ys_d5_star' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='7'" + (Number(cfg.minStarLv) !== 8 ? " selected" : "") + ">红星及以上（红星7 / 彩星8 保留）</option>" +
          "<option value='8'" + (Number(cfg.minStarLv) === 8 ? " selected" : "") + ">全彩星（仅彩星8 保留）</option>" +
        "</select></label>" +
        "<label><input id='ys_d5_skip' type='checkbox' " + (cfg.skipIfDone ? "checked" : "") + "> 已有超凡战魂全红/彩星时跳过整项（含珍宝塔）</label>" +
        "<label><input id='ys_d5_buy' type='checkbox' " + (cfg.buyPack !== false ? "checked" : "") + "> 珍宝令不足时花代金自动购买下方勾选的珍宝礼包（450000免费令始终自动领）</label>" +
        renderPackPlanTable(PAGODA48_PACK_DEFS, pPlans, "ys_d5_pk", "珍宝塔礼包（450001~450006）") +
        "<button id='ys_d5_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存珍宝塔配置</button>" +
      "</div>";
    openDailySubModal("D5 珍宝塔（Type 48）配置", html, function (m) {
      m.querySelector("#ys_d5_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        adv.d5 = {
          minStarLv: Number(m.querySelector("#ys_d5_star").value) === 8 ? 8 : 7,
          skipIfDone: !!m.querySelector("#ys_d5_skip").checked,
          buyPack: !!m.querySelector("#ys_d5_buy").checked,
          packPlans: readPackPlanTable(m, PAGODA48_PACK_DEFS, "ys_d5_pk")
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 D5 珍宝塔配置", "success");
        m.remove();
      };
    });
  }

  function openE13ConfigModal() {
    var cfg = Object.assign({
      speed: 15, minQuality: 8, requireHigherPower: true,
      attrFilterEnabled: false, attrIds: [], attrMatchMode: "any",
      matchAction: "wear", recycleMode: 0, maxOpenCount: 0, stopPlayerLv: 0
    }, loadDailyAdvCfg().e13 || {});
    var selAttrs = Array.isArray(cfg.attrIds) ? cfg.attrIds.map(Number) : [];
    var attrChecks = CHEST_ASSIST_ATTR_DEFS.map(function (a) {
      return "<label style='display:inline-flex;align-items:center;gap:3px;min-width:72px'>" +
        "<input class='ys_e13_attr' type='checkbox' value='" + a.id + "' " + (selAttrs.indexOf(a.id) >= 0 ? "checked" : "") + "> " + a.name +
      "</label>";
    }).join("");
    var speedOpts = CHEST_SPEEDS.map(function (sp) {
      return "<option value='" + sp + "'" + (Number(cfg.speed) === sp ? " selected" : "") + ">" + sp + "x</option>";
    }).join("");
    var html =
      "<div style='display:flex;flex-direction:column;gap:8px'>" +
        "<label>开箱倍速：<select id='ys_e13_spd' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" + speedOpts + "</select></label>" +
        "<label>最低保留品质：<select id='ys_e13_q' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='0'" + (Number(cfg.minQuality) === 0 ? " selected" : "") + ">不限品质</option>" +
          "<option value='4'" + (Number(cfg.minQuality) === 4 ? " selected" : "") + ">史诗/紫(4)+</option>" +
          "<option value='5'" + (Number(cfg.minQuality) === 5 ? " selected" : "") + ">传说/黄(5)+</option>" +
          "<option value='6'" + (Number(cfg.minQuality) === 6 ? " selected" : "") + ">完美/橙(6)+</option>" +
          "<option value='7'" + (Number(cfg.minQuality) === 7 ? " selected" : "") + ">神话/红(7)+</option>" +
          "<option value='8'" + (Number(cfg.minQuality) === 8 ? " selected" : "") + ">神赐(8)+</option>" +
          "<option value='9'" + (Number(cfg.minQuality) === 9 ? " selected" : "") + ">璀璨(9)+</option>" +
        "</select></label>" +
        "<label><input id='ys_e13_pow' type='checkbox' " + (cfg.requireHigherPower !== false ? "checked" : "") + "> 仅保留战力更高的装备（comparePower &gt; 0）</label>" +
        "<label><input id='ys_e13_af' type='checkbox' " + (cfg.attrFilterEnabled ? "checked" : "") + "> 开启指定属性筛选（参考助手属性过滤）</label>" +
        "<div style='padding:6px 8px;background:#111d16;border:1px solid #354c3e;border-radius:6px;display:flex;flex-direction:column;gap:6px'>" +
          "<label>属性匹配方式：<select id='ys_e13_am' style='margin-left:6px;padding:3px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
            "<option value='any'" + (cfg.attrMatchMode !== "all" ? " selected" : "") + ">包含任意 1 条勾选属性</option>" +
            "<option value='all'" + (cfg.attrMatchMode === "all" ? " selected" : "") + ">同时包含全部勾选属性</option>" +
          "</select></label>" +
          "<div style='display:flex;flex-wrap:wrap;gap:6px;font-size:12px'>" + attrChecks + "</div>" +
        "</div>" +
        "<label>达标装备处理：<select id='ys_e13_act' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='wear'" + (cfg.matchAction === "wear" ? " selected" : "") + ">自动穿戴更优并出售其余</option>" +
          "<option value='stop'" + (cfg.matchAction === "stop" ? " selected" : "") + ">保留在待处理列表并停止</option>" +
          "<option value='sell'" + (cfg.matchAction === "sell" ? " selected" : "") + ">全部直接出售（纯刷等级/金币）</option>" +
        "</select></label>" +
        "<label>回收方式：<select id='ys_e13_rec' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='0'" + (Number(cfg.recycleMode) !== 1 ? " selected" : "") + ">出售换金币</option>" +
          "<option value='1'" + (Number(cfg.recycleMode) === 1 ? " selected" : "") + ">分解</option>" +
        "</select></label>" +
        "<label>最多开启宝箱数（0=开光）：<input id='ys_e13_max' type='number' min='0' step='100' value='" + (Number(cfg.maxOpenCount) || 0) + "' style='width:90px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label>达到玩家等级停止（0=不限）：<input id='ys_e13_lv' type='number' min='0' max='999' value='" + (Number(cfg.stopPlayerLv) || 0) + "' style='width:90px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<button id='ys_e13_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存宝箱自动开启配置</button>" +
      "</div>";
    openDailySubModal("E13 宝箱自动开启配置（参考助手）", html, function (m) {
      m.querySelector("#ys_e13_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        var ids = Array.prototype.slice.call(m.querySelectorAll(".ys_e13_attr:checked")).map(function (el) { return Number(el.value); });
        adv.e13 = {
          speed: Number(m.querySelector("#ys_e13_spd").value) || 15,
          minQuality: Number(m.querySelector("#ys_e13_q").value) || 0,
          requireHigherPower: !!m.querySelector("#ys_e13_pow").checked,
          attrFilterEnabled: !!m.querySelector("#ys_e13_af").checked,
          attrIds: ids,
          attrMatchMode: m.querySelector("#ys_e13_am").value === "all" ? "all" : "any",
          matchAction: m.querySelector("#ys_e13_act").value || "wear",
          recycleMode: Number(m.querySelector("#ys_e13_rec").value) === 1 ? 1 : 0,
          maxOpenCount: Math.max(0, Number(m.querySelector("#ys_e13_max").value) || 0),
          stopPlayerLv: Math.max(0, Number(m.querySelector("#ys_e13_lv").value) || 0)
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E13 宝箱自动开启配置", "success");
        m.remove();
      };
    });
  }

  function openE12ConfigModal() {
    var cfg = Object.assign({
      buyFruitPack: true, trainAssistsTo31: true, packPlans: null
    }, loadDailyAdvCfg().e12 || {});
    var fPlans = buildPackPlans(PARTNER_FRUIT_PACK_DEFS, cfg.packPlans);
    var html =
      "<div style='display:flex;flex-direction:column;gap:8px'>" +
        "<label><input id='ys_e12_assist' type='checkbox' " + (cfg.trainAssistsTo31 !== false ? "checked" : "") + "> 每类只养最高品阶1只：猪主战3-9，兔/狗/猫助战各3-3，达标即停</label>" +
        "<label><input id='ys_e12_buy' type='checkbox' " + (cfg.buyFruitPack !== false ? "checked" : "") + "> 果子用完仍未达目标时，花代金自动买下方勾选的战宠果子礼包</label>" +
        renderPackPlanTable(PARTNER_FRUIT_PACK_DEFS, fPlans, "ys_e12_pk", "战宠果子礼包（限时1~6 + 商城45）") +
        "<button id='ys_e12_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存战宠培养配置</button>" +
      "</div>";
    openDailySubModal("E12 战宠培养配置", html, function (m) {
      m.querySelector("#ys_e12_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        adv.e12 = {
          trainAssistsTo31: !!m.querySelector("#ys_e12_assist").checked,
          buyFruitPack: !!m.querySelector("#ys_e12_buy").checked,
          packPlans: readPackPlanTable(m, PARTNER_FRUIT_PACK_DEFS, "ys_e12_pk")
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E12 战宠培养配置", "success");
        m.remove();
      };
    });
  }

  function openE8ConfigModal() {
    var cfg = Object.assign({
      openRandomBags: true, craftShards: true, openPetRandomBags: true, openSoulRandomBags: true,
      openCosmeticSelect: true, cosmeticFallback: "egg", openArtifactSelect: true,
      openSoulSelect: false, dualChoicePref: "warlord", petSelectPref: "pet"
    }, loadDailyAdvCfg().e8 || {});
    var html =
      "<div style='display:flex;flex-direction:column;gap:9px'>" +
        "<label><input id='ys_e8_rand' type='checkbox' " + (cfg.openRandomBags !== false ? "checked" : "") + "> 秒开全部普通资源随机包（useType=1，自动识别新ID）</label>" +
        "<label><input id='ys_e8_shard' type='checkbox' " + (cfg.craftShards !== false ? "checked" : "") + "> 自动合成全部达标碎片（useType=10，如神谕剑石碎片等）</label>" +
        "<label><input id='ys_e8_petrand' type='checkbox' " + (cfg.openPetRandomBags !== false ? "checked" : "") + "> 自动打开魔兽随机箱（检查魔兽空格）</label>" +
        "<label><input id='ys_e8_soulrand' type='checkbox' " + (cfg.openSoulRandomBags !== false ? "checked" : "") + "> 自动打开魂卡随机包（检查魂卡背包空位）</label>" +
        "<label><input id='ys_e8_cos' type='checkbox' " + (cfg.openCosmeticSelect !== false ? "checked" : "") + "> 外观/坐骑/套装自选箱：优先补未拥有图鉴</label>" +
        "<label style='margin-left:18px'>全拥有后保底材料：<select id='ys_e8_cos_fb' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='egg'" + (cfg.cosmeticFallback === "egg" ? " selected" : "") + ">橙魔兽蛋×4（301000003）</option>" +
          "<option value='sword'" + (cfg.cosmeticFallback === "sword" ? " selected" : "") + ">神谕剑石×4（99000023）</option>" +
          "<option value='soulcore'" + (cfg.cosmeticFallback === "soulcore" ? " selected" : "") + ">魂核×400（14200000）</option>" +
        "</select></label>" +
        "<label><input id='ys_e8_art' type='checkbox' " + (cfg.openArtifactSelect !== false ? "checked" : "") + "> 神器自选箱：优先未拥有，全拥有选魂核/首项</label>" +
        "<label>魂卡/群雄二选一箱（15310002）：<select id='ys_e8_dual' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='warlord'" + (cfg.dualChoicePref === "warlord" ? " selected" : "") + ">优先选群雄红将箱</option>" +
          "<option value='soul'" + (cfg.dualChoicePref === "soul" ? " selected" : "") + ">优先选红魂卡自选箱</option>" +
          "<option value='skip'" + (cfg.dualChoicePref === "skip" ? " selected" : "") + ">暂不自动开（保留手动）</option>" +
        "</select></label>" +
        "<label>魔兽自选箱（302010007）：<select id='ys_e8_petsel' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='pet'" + (cfg.petSelectPref !== "soulcore" ? " selected" : "") + ">选 7 级魔兽随机箱</option>" +
          "<option value='soulcore'" + (cfg.petSelectPref === "soulcore" ? " selected" : "") + ">选魂核×1500</option>" +
        "</select></label>" +
        "<label><input id='ys_e8_soulsel' type='checkbox' " + (cfg.openSoulSelect ? "checked" : "") + "> 自动开紫/橙/红魂卡自选箱（默认关闭留着自选）</label>" +
        "<button id='ys_e8_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存背包开箱配置</button>" +
      "</div>";
    openDailySubModal("E8 背包全自动开箱配置", html, function (m) {
      m.querySelector("#ys_e8_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        adv.e8 = {
          openRandomBags: !!m.querySelector("#ys_e8_rand").checked,
          craftShards: !!m.querySelector("#ys_e8_shard").checked,
          openPetRandomBags: !!m.querySelector("#ys_e8_petrand").checked,
          openSoulRandomBags: !!m.querySelector("#ys_e8_soulrand").checked,
          openCosmeticSelect: !!m.querySelector("#ys_e8_cos").checked,
          cosmeticFallback: m.querySelector("#ys_e8_cos_fb").value,
          openArtifactSelect: !!m.querySelector("#ys_e8_art").checked,
          dualChoicePref: m.querySelector("#ys_e8_dual").value,
          petSelectPref: m.querySelector("#ys_e8_petsel").value,
          openSoulSelect: !!m.querySelector("#ys_e8_soulsel").checked
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E8 背包开箱配置", "success");
        m.remove();
      };
    });
  }

  function openE10ConfigModal() {
    var cfg = Object.assign({ horse: true, elfin: true, wing: true, mythic: true }, loadDailyAdvCfg().e10 || {});
    var html =
      "<div style='display:flex;flex-direction:column;gap:10px'>" +
        "<label><input id='ys_e10_horse' type='checkbox' " + (cfg.horse !== false ? "checked" : "") + "> 坐骑：领寻宝奖励 + 上阵最高品 + 耗材升级（不刷/买坐骑商店）</label>" +
        "<label><input id='ys_e10_elfin' type='checkbox' " + (cfg.elfin !== false ? "checked" : "") + "> 战鹰：上阵最高品 + 一键升级/升阶（满阶后 M4a 自动停买辉晶宝珠）</label>" +
        "<label><input id='ys_e10_wing' type='checkbox' " + (cfg.wing !== false ? "checked" : "") + "> 战旗：直接消耗材料全部升级 + 进阶 + 满阶精研</label>" +
        "<label><input id='ys_e10_mythic' type='checkbox' " + (cfg.mythic !== false ? "checked" : "") + "> 神器：免费/抽奖券抽取 + 全部升星升级 + 装备最高战力神器</label>" +
        "<button id='ys_e10_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存四部位养成配置</button>" +
      "</div>";
    openDailySubModal("E10 坐骑 / 战鹰 / 战旗 / 神器 配置", html, function (m) {
      m.querySelector("#ys_e10_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        adv.e10 = {
          horse: !!m.querySelector("#ys_e10_horse").checked,
          elfin: !!m.querySelector("#ys_e10_elfin").checked,
          wing: !!m.querySelector("#ys_e10_wing").checked,
          mythic: !!m.querySelector("#ys_e10_mythic").checked
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 E10 四部位养成配置", "success");
        m.remove();
      };
    });
  }

  function openC1ConfigModal() {
    var g = window.GameGlobalYDXZ;
    var act = g && g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(35);
    if (!act) { addLog("当前未检测到开启中的赏金福利（Type 35）活动", "warn"); return; }
    var raw = getBounty35Items(g, act);
    if (!raw.length) { addLog("赏金福利当前无兑换配置", "warn"); return; }
    var items = raw.map(function (e) {
      return { key: e.idx, name: e.name + "（限购 " + (e.row.count || "不限") + "）", costLabel: e.costLabel, enabled: e.enabled };
    });
    openDailySubModal("C1 赏金福利：可兑换材料勾选与优先级配置", "<div id='ys_c1_list'></div>", function (m) {
      renderPriorityListEditor(m.querySelector("#ys_c1_list"), items, function (order, enabled) {
        var adv = loadDailyAdvCfg();
        adv.c1 = { order: order, enabled: enabled };
        saveDailyAdvCfg(adv);
      });
    });
  }

  function openC2ConfigModal() {
    var g = window.GameGlobalYDXZ;
    if (!g || !g.Config) { addLog("游戏配置尚未加载，请先进入主城", "warn"); return; }
    var raw = getSecret36ShopItems(g);
    if (!raw.length) { addLog("当前未读取到秘境商店（ShopType 8）商品", "warn"); return; }
    var items = raw.map(function (e) {
      return { key: e.gid, name: e.name + "（限购 " + (e.sg.limit || "不限") + "）", costLabel: e.costName + "×" + e.costCount, enabled: e.enabled };
    });
    openDailySubModal("C2 秘境寻宝商店：全商品勾选与优先级配置", "<div id='ys_c2_list'></div>", function (m) {
      renderPriorityListEditor(m.querySelector("#ys_c2_list"), items, function (order, enabled) {
        var adv = loadDailyAdvCfg();
        adv.c2 = { order: order, enabled: enabled };
        saveDailyAdvCfg(adv);
      });
    });
  }

  function openC3ConfigModal() {
    var g = window.GameGlobalYDXZ;
    if (!g || !g.OpenBoxActivityModel) { addLog("游戏数据尚未就绪，请先进入主城", "warn"); return; }
    var acts = getLimitTimeExchangeActs(g);
    if (!acts.length) { addLog("当前没有开启中的限时兑换或宝库兑换活动", "warn"); return; }
    var tabsHtml = acts.map(function (a, idx) {
      var label = (a._displayTabName || (Number(a.id) === 34040 ? "宝库兑换" : ("限时兑换" + (idx + 1)))) + " (" + a.id + ")";
      return "<button type='button' data-c3-tab='" + a.id + "' style='flex:1;padding:6px;border:1px solid #587064;border-radius:6px;background:#203428;color:#dff7ef'>" + escapeHtml(label) + "</button>";
    }).join("");
    openDailySubModal(
      "C3 限时兑换 & 宝库兑换：分活动勾选与优先级配置",
      "<div style='display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap'>" + tabsHtml + "</div><div id='ys_c3_list'></div>",
      function (m) {
        function showAct(actId) {
          var act = acts.find(function (a) { return Number(a.id) === Number(actId); }) || acts[0];
          m.querySelectorAll("button[data-c3-tab]").forEach(function (b) {
            var active = Number(b.getAttribute("data-c3-tab")) === Number(act.id);
            b.style.background = active ? "#28653e" : "#203428";
            b.style.borderColor = active ? "#8ecf9b" : "#587064";
          });
          var raw = getLimitTimeExchangeItems(g, act);
          var items = raw.map(function (e) {
            return { key: e.idx, name: e.name + "（限购 " + (e.row.count || "不限") + "）", costLabel: e.costText, isDiamond: e.isDiamond, enabled: e.enabled };
          });
          renderPriorityListEditor(m.querySelector("#ys_c3_list"), items, function (order, enabled) {
            var adv = loadDailyAdvCfg();
            adv.c3 = adv.c3 || {};
            adv.c3[act.id] = { order: order, enabled: enabled };
            saveDailyAdvCfg(adv);
          });
        }
        m.querySelectorAll("button[data-c3-tab]").forEach(function (b) {
          b.onclick = function () { showAct(b.getAttribute("data-c3-tab")); };
        });
        showAct(acts[0].id);
      }
    );
  }

  function openD1ConfigModal() {
    var cfg = loadDailyAdvCfg().d1;
    var html =
      "<div style='display:flex;flex-direction:column;gap:10px'>" +
        "<label>补骰消耗方式：<select id='ys_d1_mode' style='margin-left:6px;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #587064'>" +
          "<option value='free'" + (cfg.mode === "free" ? " selected" : "") + ">仅消耗已有骰子（不花钻不花代金）</option>" +
          "<option value='diamond'" + (cfg.mode === "diamond" ? " selected" : "") + ">花钻石补骰（受钻石上限限制）</option>" +
          "<option value='voucher'" + (cfg.mode === "voucher" ? " selected" : "") + ">花代金券买 648 礼包（受份数上限限制）</option>" +
          "<option value='both'" + (cfg.mode === "both" ? " selected" : "") + ">优先 648 代金（每次×99），达上限再用钻石（每次×9999）</option>" +
        "</select></label>" +
        "<label>钻石消耗上限：<input id='ys_d1_dia' type='number' min='0' step='10000' value='" + (Number(cfg.maxDiamond) || 0) + "' style='width:140px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label>648 代金礼包份数上限：<input id='ys_d1_648' type='number' min='0' step='1' value='" + (Number(cfg.max648) || 0) + "' style='width:100px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label><input id='ys_d1_claim' type='checkbox' " + (cfg.claimRewards ? "checked" : "") + "> 自动领取免费骰子与步数进度奖励</label>" +
        "<label><input id='ys_d1_shop' type='checkbox' " + (cfg.autoClearShop ? "checked" : "") + "> 积分足够时按 C2 优先级自动清空秘境商店</label>" +
        "<label><input id='ys_d1_stop' type='checkbox' " + (cfg.stopOnShopCleared ? "checked" : "") + "> 勾选的商店商品清空后自动停止跑秘境</label>" +
        "<button id='ys_d1_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存秘境配置</button>" +
      "</div>";
    openDailySubModal("D1 秘境寻宝：跑前策略配置", html, function (m) {
      m.querySelector("#ys_d1_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        adv.d1 = {
          mode: m.querySelector("#ys_d1_mode").value,
          maxDiamond: Math.max(0, Number(m.querySelector("#ys_d1_dia").value) || 0),
          max648: Math.max(0, Number(m.querySelector("#ys_d1_648").value) || 0),
          claimRewards: !!m.querySelector("#ys_d1_claim").checked,
          autoClearShop: !!m.querySelector("#ys_d1_shop").checked,
          stopOnShopCleared: !!m.querySelector("#ys_d1_stop").checked
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 D1 秘境寻宝配置", "success");
        m.remove();
      };
    });
  }

  function openD3ConfigModal() {
    var cfg = loadDailyAdvCfg().d3;
    var html =
      "<div style='display:flex;flex-direction:column;gap:10px'>" +
        "<label><input id='ys_d3_use_dia' type='checkbox' " + (cfg.useDiamond ? "checked" : "") + "> 钥匙用完后允许消耗钻石抽取经典宝库</label>" +
        "<label>钻石消耗上限：<input id='ys_d3_dia' type='number' min='0' step='10000' value='" + (Number(cfg.maxDiamond) || 0) + "' style='width:140px;margin-left:6px;padding:4px;background:#16241b;color:#fff;border:1px solid #587064'></label>" +
        "<label><input id='ys_d3_shop' type='checkbox' " + (cfg.autoClearShop ? "checked" : "") + "> 抽取过程中自动按 C3 宝库兑换（34040）优先级兑换</label>" +
        "<label><input id='ys_d3_stop' type='checkbox' " + (cfg.stopOnShopCleared ? "checked" : "") + "> 宝库兑换（34040）勾选商品清空后自动停止跑经典宝库</label>" +
        "<button id='ys_d3_save' type='button' style='padding:8px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>保存经典宝库配置</button>" +
      "</div>";
    openDailySubModal("D3 经典宝库（8011）：跑前策略配置", html, function (m) {
      m.querySelector("#ys_d3_save").onclick = function () {
        var adv = loadDailyAdvCfg();
        adv.d3 = {
          useDiamond: !!m.querySelector("#ys_d3_use_dia").checked,
          maxDiamond: Math.max(0, Number(m.querySelector("#ys_d3_dia").value) || 0),
          autoClearShop: !!m.querySelector("#ys_d3_shop").checked,
          stopOnShopCleared: !!m.querySelector("#ys_d3_stop").checked
        };
        saveDailyAdvCfg(adv);
        addLog("已保存 D3 经典宝库配置", "success");
        m.remove();
      };
    });
  }

  function openD6ConfigModal() {
    var g = window.GameGlobalYDXZ;
    var act = g && g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(52);
    if (!act) { addLog("当前未检测到开启中的幸运扭蛋（Type 52）活动", "warn"); return; }
    var shopCfg = (typeof act.getExchangeShopConfig === "function" ? act.getExchangeShopConfig() : null) || {};
    var getCnt = function (idx) { return typeof act.getExchangeCount === "function" ? act.getExchangeCount(idx) : 0; };
    var raw = getActivityShopEntries(g, act, shopCfg, getCnt, "d6");
    if (!raw.length) { addLog("幸运扭蛋商店当前无商品配置", "warn"); return; }
    var items = raw.map(function (e) {
      return { key: e.key, name: e.name + "（限购 " + (e.limit || "不限") + "）", costLabel: e.costLabel, enabled: e.enabled };
    });
    openDailySubModal("D6 幸运扭蛋商店：勾选与优先级配置（勾选清完即停）", "<div id='ys_d6_list'></div>", function (m) {
      renderPriorityListEditor(m.querySelector("#ys_d6_list"), items, function (order, enabled) {
        var adv = loadDailyAdvCfg();
        adv.d6 = { order: order, enabled: enabled };
        saveDailyAdvCfg(adv);
      });
    });
  }

  function openD7ConfigModal() {
    var g = window.GameGlobalYDXZ;
    var act = g && g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(54);
    if (!act) { addLog("当前未检测到开启中的飞刀夺宝（Type 54）活动", "warn"); return; }
    var shopCfg = (typeof act.getShopConfig === "function" ? act.getShopConfig() : null) || {};
    var getCnt = function (idx, st) {
      return typeof act.getShopItemBuyCount === "function" ? act.getShopItemBuyCount(st, idx) : 0;
    };
    var raw = getActivityShopEntries(g, act, shopCfg, getCnt, "d7");
    if (!raw.length) { addLog("飞刀夺宝商店当前无商品配置", "warn"); return; }
    var items = raw.map(function (e) {
      return { key: e.key, name: e.name + "（限购 " + (e.limit || "不限") + "）", costLabel: e.costLabel, enabled: e.enabled };
    });
    openDailySubModal("D7 飞刀夺宝商店：勾选与优先级配置", "<div id='ys_d7_list'></div>", function (m) {
      renderPriorityListEditor(m.querySelector("#ys_d7_list"), items, function (order, enabled) {
        var adv = loadDailyAdvCfg();
        adv.d7 = { order: order, enabled: enabled };
        saveDailyAdvCfg(adv);
      });
    });
  }

  function openD9ConfigModal() {
    var g = window.GameGlobalYDXZ;
    var act = g && g.OpenBoxActivityModel && g.OpenBoxActivityModel.GetActivityDataByType(57);
    if (!act) { addLog("当前未检测到开启中的时光宝盒（Type 57）活动", "warn"); return; }
    var shopCfg = (typeof act.getShopConfig === "function" ? act.getShopConfig() : null) || {};
    var getCnt = function (idx) { return typeof act.getShopBuyItemCount === "function" ? act.getShopBuyItemCount(idx) : 0; };
    var raw = getActivityShopEntries(g, act, shopCfg, getCnt, "d9");
    if (!raw.length) { addLog("时光宝盒商店当前无商品配置", "warn"); return; }
    var items = raw.map(function (e) {
      return { key: e.key, name: e.name + "（限购 " + (e.limit || "不限") + "）", costLabel: e.costLabel, enabled: e.enabled };
    });
    openDailySubModal("D9 时光宝盒商店：勾选与优先级配置（勾选清完即停）", "<div id='ys_d9_list'></div>", function (m) {
      renderPriorityListEditor(m.querySelector("#ys_d9_list"), items, function (order, enabled) {
        var adv = loadDailyAdvCfg();
        adv.d9 = { order: order, enabled: enabled };
        saveDailyAdvCfg(adv);
      });
    });
  }

  function syncDailyPanelMaxHeight() {
    if (!dailyBatchState.panel) return;
    var plOpen = !!(parallelLogPanel && parallelLogPanel.style.display !== "none");
    dailyBatchState.panel.style.top = plOpen ? "10px" : "24px";
    dailyBatchState.panel.style.maxHeight = plOpen ? "58vh" : "90vh";
  }

  function openDailyTasksPanel() {
    if(islandOnlyMode)return;
    if (dailyBatchState.panel) {
      dailyBatchState.panel.style.display = "block";
      repaintPanels(dailyBatchState.panel);
      syncDailyPanelMaxHeight();
      refreshDailyRunButton();
      return;
    }
    var staleDaily = document.getElementById("yd_daily_tasks_panel");
    if (staleDaily) staleDaily.remove();
    var sel = loadDailySelection();
    var box = document.createElement("div");
    box.id = "yd_daily_tasks_panel";
    var plOpenNow = !!(parallelLogPanel && parallelLogPanel.style.display !== "none");
    box.style.cssText =
      "position:fixed;top:" + (plOpenNow ? "10px" : "24px") + ";left:16px;z-index:2147483610;" +
      "width:min(720px,calc(100vw - 32px));max-height:" + (plOpenNow ? "58vh" : "90vh") + ";overflow:auto;" +
      "box-sizing:border-box;padding:14px;border:2px solid #d7b46a;" +
      "border-radius:12px;background:#0f1812;color:#e8e1d0;" +
      "font:13px/1.45 sans-serif;box-shadow:0 12px 42px #000d";

    var tagColors = {
      "免费": "#2b5b3c",
      "钻石白嫖": "#23546b",
      "少量钻石": "#3c4f6b",
      "代金券": "#704224",
      "积分": "#4b4b2a",
      "秘境币": "#4b4b2a",
      "道具/钻石": "#4b4b2a",
      "可配策略": "#3b4c5e",
      "可配钻石": "#3b4c5e"
    };

    var groupsHtml = DAILY_TASK_GROUPS.map(function (grp) {
      var items = DAILY_TASK_CATALOG.filter(function (t) { return t.group === grp.id; });
      if (!items.length) return "";
      var rowsHtml = items.map(function (t) {
        var st = dailyBatchState.statusMap[t.id] || { text: "待执行", color: "#9fb3a7" };
        var tagBg = tagColors[t.costTag] || "#384840";
        var cfgBtnHtml = t.configBtn
          ? "<button type='button' data-daily-cfg='" + t.configBtn + "' style='padding:2px 8px;font-size:11px;border:1px solid #d7b46a;border-radius:5px;background:#3a2f18;color:#ffe6a8;white-space:nowrap'>⚙ 配置</button>"
          : "";
        return "<div style='display:flex;"+(t.id==="camp_war"?"flex-wrap:wrap;":"")+"align-items:flex-start;gap:9px;padding:8px 10px;" +
          "margin-bottom:6px;border:1px solid #354c3f;border-radius:8px;background:#16241b'>" +
          "<input type='checkbox' data-daily-id='" + t.id + "' data-daily-group='" + grp.id + "' " +
          (sel[t.id] ? "checked" : "") + " style='margin-top:3px;transform:scale(1.15);cursor:pointer'>" +
          "<div style='flex:1;min-width:0'>" +
            "<div style='display:flex;align-items:center;gap:6px;flex-wrap:wrap'>" +
              "<span style='font-weight:bold;color:#ffe6a8'>" + escapeHtml(t.title) + "</span>" +
              "<span style='font-size:10px;padding:1px 6px;border-radius:4px;background:" + tagBg +
              ";color:#f3f7f4'>" + escapeHtml(t.costTag || "") + "</span>" +
            "</div>" +
            "<div style='font-size:11px;color:#b8c7bc;margin-top:3px'>" + escapeHtml(t.desc) + "</div>" +
          "</div>" +
          "<div style='display:flex;flex-direction:column;align-items:flex-end;gap:4px'>" +
            "<span data-daily-status='" + t.id + "' style='font-size:11px;white-space:nowrap;color:" +
            st.color + "'>" + st.text + "</span>" +
            cfgBtnHtml +
          "</div>" +
          (t.id==="camp_war"?"<div id='ys_camp' style='display:none;width:100%;color:#ffe6a8'><div></div></div>":"") +
        "</div>";
      }).join("");
      return "<div style='margin-bottom:12px;padding:8px 10px;border:1px solid #486352;border-radius:10px;background:rgba(24,38,29,.6)'>" +
        "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:7px'>" +
          "<b style='font-size:14px;color:#9fd8ff'>" + escapeHtml(grp.title) + "（" + items.length + " 项）</b>" +
          "<div style='display:flex;gap:6px'>" +
            "<button type='button' data-group-all='" + grp.id + "' style='padding:2px 8px;font-size:11px;border:1px solid #587064;border-radius:5px;background:#203428;color:#dff7ef'>本组全选</button>" +
            "<button type='button' data-group-none='" + grp.id + "' style='padding:2px 8px;font-size:11px;border:1px solid #587064;border-radius:5px;background:#203428;color:#dff7ef'>本组清空</button>" +
          "</div>" +
        "</div>" +
        rowsHtml +
      "</div>";
    }).join("");

    box.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'>" +
        "<div><b style='font-size:18px;color:#ffe6a8'>日常 / 160级任务清单与批量执行（5 分组）</b>" +
        "<div style='font-size:11px;color:#9fb3a7;margin-top:2px'>支持单选、按组全选、恢复推荐默认，以及 C2/C3 优先级配置与 D1/D3 跑前上限配置。</div></div>" +
        "<div style='display:flex;gap:6px;align-items:center'>" +
          "<button id='ys_daily_min' type='button' style='padding:5px 10px'>最小化</button>" +
          "<button id='ys_daily_close' type='button' style='padding:5px 10px'>关闭</button>" +
        "</div>" +
      "</div>" +
      "<div style='display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap'>" +
        "<button id='ys_daily_all' type='button' style='flex:1;padding:6px;border:1px solid #587064;border-radius:6px;background:#203428;color:#dff7ef'>全部勾选</button>" +
        "<button id='ys_daily_rec' type='button' style='flex:1;padding:6px;border:1px solid #7aa68b;border-radius:6px;background:#244432;color:#eaffed'>恢复推荐默认</button>" +
        "<button id='ys_daily_none' type='button' style='flex:1;padding:6px;border:1px solid #587064;border-radius:6px;background:#203428;color:#dff7ef'>全部清空</button>" +
        "<button id='ys_daily_export' type='button' style='flex:1;padding:6px;border:1px solid #d7b46a;border-radius:6px;background:#3a2f18;color:#ffe6a8'>导出配置</button>" +
        "<button id='ys_daily_import' type='button' style='flex:1;padding:6px;border:1px solid #6b9dc4;border-radius:6px;background:#1e3346;color:#d6eeff'>导入配置</button>" +
      "</div>" +
      "<div id='ys_daily_execution_graph' style='padding:10px;margin-bottom:10px;border:1px solid #587064;border-radius:8px;background:#101913'></div>" +
      "<div id='ys_daily_list'>" + groupsHtml + "</div>" +
      "<div style='margin-top:10px;padding:8px 10px;border:1px solid #40584a;border-radius:8px;background:#101913'>" +
        "<div style='font-size:12px;font-weight:bold;color:#9fd8ff;margin-bottom:5px'>实时执行日志（含并发大活动进度）</div>" +
        "<div id='ys_daily_live_list' style='max-height:130px;overflow:auto;font:11px/1.45 monospace;color:#c7d4cb'>" +
          "<div style='color:#7d9184'>等待任务启动...</div>" +
        "</div>" +
      "</div>" +
      "<div id='ys_daily_err_wrap' style='margin-top:8px;padding:8px 10px;border:1px solid #40584a;border-radius:8px;background:#121b15'>" +
        "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:6px'>" +
          "<b id='ys_daily_err_title' style='font-size:12px;color:#ff9c8d'>日常任务异常 / 报错日志（0 条）</b>" +
          "<div style='display:flex;gap:6px'>" +
            "<button id='ys_daily_err_copy' type='button' style='padding:2px 8px;font-size:11px;border:1px solid #587064;border-radius:5px;background:#203428;color:#dff7ef'>复制报错</button>" +
            "<button id='ys_daily_err_clear' type='button' style='padding:2px 8px;font-size:11px;border:1px solid #587064;border-radius:5px;background:#203428;color:#dff7ef'>清空</button>" +
          "</div>" +
        "</div>" +
        "<div id='ys_daily_err_list' style='max-height:140px;overflow:auto;font:11px/1.45 monospace;color:#ffd27a'>" +
          "<div style='color:#7d9184'>暂无异常报错</div>" +
        "</div>" +
      "</div>" +
      "<button id='ys_daily_run' type='button' style='display:block;width:100%;margin-top:10px;padding:11px;" +
      "border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font:bold 15px sans-serif'>" +
      "按顺序执行已勾选任务</button>";
    document.body.appendChild(box);
    dailyBatchState.panel = box;
    bindCampPanel(box);
    if(fleetLite){
      box.querySelector("#ys_daily_execution_graph").hidden=true;
      box.querySelector("#ys_daily_live_list").parentElement.hidden=true;
      box.querySelector("#ys_daily_err_wrap").hidden=true;
    }
    renderDailyExecutionGraph();
    if (dailyBatchState.executionTimer) clearInterval(dailyBatchState.executionTimer);
    if(!fleetLite)dailyBatchState.executionTimer = setInterval(function() {
      if (!box.isConnected) { clearInterval(dailyBatchState.executionTimer); dailyBatchState.executionTimer = null; return; }
      renderDailyExecutionGraph();
    }, 1000);

    function collectAndSave() {
      var next = {};
      box.querySelectorAll("input[data-daily-id]").forEach(function (inp) {
        next[inp.getAttribute("data-daily-id")] = !!inp.checked;
      });
      saveDailySelection(next);
      return next;
    }
    box.querySelectorAll("input[data-daily-id]").forEach(function (inp) {
      inp.onchange = collectAndSave;
    });
    box.querySelectorAll("button[data-daily-cfg]").forEach(function (btn) {
      btn.onclick = function () {
        var k = btn.getAttribute("data-daily-cfg");
        if(k==="camp"){
          var settings=box.querySelector("#ys_camp");
          settings.open=!settings.open;settings.style.display=settings.open?"block":"none";
          if(settings.open)settings.ontoggle();
        }
        else if (k === "b1") openB1ConfigModal();
        else if (k === "c1") openC1ConfigModal();
        else if (k === "c2") openC2ConfigModal();
        else if (k === "c3") openC3ConfigModal();
        else if (k === "d1") openD1ConfigModal();
        else if (k === "d3") openD3ConfigModal();
        else if (k === "d6") openD6ConfigModal();
        else if (k === "d7") openD7ConfigModal();
        else if (k === "d9") openD9ConfigModal();
        else if (k === "e2") openE2ConfigModal();
        else if (k === "e3") openE3ConfigModal();
        else if (k === "e4") openE4ConfigModal();
        else if (k === "e5") openE5ConfigModal();
        else if (k === "e8") openE8ConfigModal();
        else if (k === "e10") openE10ConfigModal();
        else if (k === "e12") openE12ConfigModal();
        else if (k === "e13") openE13ConfigModal();
        else if (k === "d5") openD5ConfigModal();
      };
    });
    box.querySelectorAll("button[data-group-all]").forEach(function (btn) {
      btn.onclick = function () {
        var gid = btn.getAttribute("data-group-all");
        box.querySelectorAll("input[data-daily-group='" + gid + "']").forEach(function (inp) { inp.checked = true; });
        collectAndSave();
      };
    });
    box.querySelectorAll("button[data-group-none]").forEach(function (btn) {
      btn.onclick = function () {
        var gid = btn.getAttribute("data-group-none");
        box.querySelectorAll("input[data-daily-group='" + gid + "']").forEach(function (inp) { inp.checked = false; });
        collectAndSave();
      };
    });
    box.querySelector("#ys_daily_all").onclick = function () {
      box.querySelectorAll("input[data-daily-id]").forEach(function (inp) { inp.checked = true; });
      collectAndSave();
    };
    box.querySelector("#ys_daily_rec").onclick = function () {
      var def = getDefaultDailySelection();
      box.querySelectorAll("input[data-daily-id]").forEach(function (inp) {
        inp.checked = !!def[inp.getAttribute("data-daily-id")];
      });
      saveDailyAdvCfg(getDefaultDailyAdvCfg());
      collectAndSave();
      addLog("已恢复全部勾选与商店/活动默认配置", "success");
    };
    box.querySelector("#ys_daily_none").onclick = function () {
      box.querySelectorAll("input[data-daily-id]").forEach(function (inp) { inp.checked = false; });
      collectAndSave();
    };
    box.querySelector("#ys_daily_export").onclick = function () {
      var payload = {
        version: 4,
        exportedAt: new Date().toISOString(),
        selection: collectAndSave(),
        advCfg: loadDailyAdvCfg()
      };
      var jsonStr = JSON.stringify(payload, null, 2);
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(jsonStr); } catch (e) {}
      openDailySubModal(
        "导出全部日常任务配置（已尝试自动复制到剪贴板）",
        "<div style='font-size:12px;color:#9fb3a7;margin-bottom:6px'>包含所有主勾选项、C1/C2/C3/D6/D7/D9 商店优先级与勾选、D1/D3 上限策略。直接复制或下载发给助手即可设为默认配置。</div>" +
        "<textarea id='ys_exp_ta' readonly style='width:100%;height:260px;box-sizing:border-box;padding:8px;background:#0d1611;color:#dff7ef;border:1px solid #4c6858;border-radius:6px;font:12px/1.4 monospace'></textarea>" +
        "<div style='display:flex;gap:8px;margin-top:8px'>" +
          "<button id='ys_exp_copy' type='button' style='flex:1;padding:8px;border:1px solid #8ecf9b;border-radius:6px;background:#28653e;color:#eaffed;font-weight:bold'>一键复制 JSON</button>" +
          "<button id='ys_exp_dl' type='button' style='flex:1;padding:8px;border:1px solid #d7b46a;border-radius:6px;background:#3a2f18;color:#ffe6a8;font-weight:bold'>下载 .json 文件</button>" +
        "</div>",
        function (m) {
          var ta = m.querySelector("#ys_exp_ta");
          ta.value = jsonStr;
          m.querySelector("#ys_exp_copy").onclick = function () {
            ta.select();
            try { document.execCommand("copy"); } catch (e) {}
            try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(jsonStr); } catch (e) {}
            addLog("已复制日常任务配置 JSON 到剪贴板", "success");
          };
          m.querySelector("#ys_exp_dl").onclick = function () {
            try {
              var blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
              var url = URL.createObjectURL(blob);
              var a = document.createElement("a");
              a.href = url;
              a.download = "yd_daily_config_" + Date.now() + ".json";
              a.click();
              setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
            } catch (e) {}
          };
        }
      );
    };
    box.querySelector("#ys_daily_import").onclick = function () {
      openDailySubModal(
        "导入日常任务配置 JSON",
        "<textarea id='ys_imp_ta' placeholder='把导出的 JSON 粘贴到这里...' style='width:100%;height:240px;box-sizing:border-box;padding:8px;background:#0d1611;color:#dff7ef;border:1px solid #4c6858;border-radius:6px;font:12px/1.4 monospace'></textarea>" +
        "<button id='ys_imp_apply' type='button' style='width:100%;margin-top:8px;padding:8px;border:1px solid #8ecf9b;border-radius:6px;background:#28653e;color:#eaffed;font-weight:bold'>应用并保存配置</button>",
        function (m) {
          m.querySelector("#ys_imp_apply").onclick = function () {
            try {
              var obj = JSON.parse(m.querySelector("#ys_imp_ta").value || "");
              if (obj && obj.selection && typeof obj.selection === "object") {
                saveDailySelection(obj.selection);
                box.querySelectorAll("input[data-daily-id]").forEach(function (inp) {
                  var id = inp.getAttribute("data-daily-id");
                  if (typeof obj.selection[id] === "boolean") inp.checked = obj.selection[id];
                });
              }
              if (obj && obj.advCfg && typeof obj.advCfg === "object") {
                saveDailyAdvCfg(obj.advCfg);
              }
              addLog("已成功导入并保存日常任务配置", "success");
              m.remove();
            } catch (err) {
              addLog("导入失败：JSON 格式不正确（" + errorText(err) + "）", "warn");
            }
          };
        }
      );
    };
    box.querySelector("#ys_daily_close").onclick = function () {
      box.style.display = "none";
    };
    attachPanelMinimize(box, box.querySelector("#ys_daily_min"), {
      minWidth: "280px",
      headerMarginBottom: "8px"
    });
    box.querySelector("#ys_daily_err_clear").onclick = function () {
      dailyBatchState.errorLogs = [];
      renderDailyErrorBox();
    };
    box.querySelector("#ys_daily_err_copy").onclick = function () {
      var text = (dailyBatchState.errorLogs || []).map(function (it) {
        return (it.task ? ("[" + it.task + "] ") : "") + it.text;
      }).join("\n");
      if (!text) return;
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text); } catch (e) {}
      addLog("已复制 " + dailyBatchState.errorLogs.length + " 条日常异常日志到剪贴板", "success");
    };
    renderDailyErrorBox();
    renderDailyLiveBox();
    box.querySelector("#ys_daily_run").onclick = function () {
      if (dailyBatchState.running) {
        saveResume({daily:false,handled:true,pending:[],inflight:[]});
        dailyBatchState.running = false;
        dailyBatchState.token += 1;
        refreshDailyRunButton();
        addLog("已请求停止批量日常任务", "warn");
        return;
      }
      var picked = collectAndSave();
      runSelectedDailyTasks(picked);
    };
    refreshDailyRunButton();
  }

  function triggerLv160MilestoneFlow(token, forceRun, task, config) {
    if (token===resumedToken || lv160State.running || dailyBatchState.running) return;
    var g = window.GameGlobalYDXZ;
    var ob = g && g.OpenBoxModel;
    if (!ob || typeof ob.getPlayerLv !== "function") return;
    var lv = Number(ob.getPlayerLv()) || 0;
    var taskTargetLv = 0;
    try {
      if (config) taskTargetLv = Math.max(taskTargetLv, Number(config.targetValue1 || config.param || 0) || 0);
      var tDesc = task ? mainTaskSummary(task) : "";
      var m = tDesc && tDesc.match(/提升等级至\s*(\d+)/);
      if (m) taskTargetLv = Math.max(taskTargetLv, Number(m[1]) || 0);
    } catch (e) {}
    if (!forceRun && lv < 160 && taskTargetLv < 160) return;
    var actor = String((g.actorModel && g.actorModel.actorID) || "default");
    if (!forceRun && lv160State.doneActor === actor) return;

    lv160State.running = true;
    lv160State.doneActor = actor;
    addLog("起号里程碑达成（当前 Lv." + lv + (taskTargetLv >= 160 ? ("，任务目标 " + taskTargetLv + " 级") : "") + "），自动打开日常任务清单并开始批量执行！", "success");
    if(!fleetLite)try { openDailyTasksPanel(); } catch (e) {}
    (async function () {
      try {
        await runSelectedDailyTasks(loadDailySelection());
      } finally {
        lv160State.running = false;
      }
    })();
  }

  // ===== 农庄（GrangeModel）主线：#2705 农庄播种 =====
  function isGrangeSowTask(task, config) {
    if (!task) return false;
    var type = config ? Number(config.type) || 0 : 0;
    return type === 170 || Number(task.id) === 2705;
  }

  var grangeTaskState = {
    nextAt: 0,
    nextLogAt: 0
  };

  function startGrangeSowTask(task, config, token) {
    if(grangeAutomationState.running)return false;
    var now = Date.now();
    if (now < grangeTaskState.nextAt) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.GrangeModel;
    var ob = g && g.OpenBoxModel;
    if (!model || !ob) {
      grangeTaskState.nextAt = now + 3000;
      return false;
    }
    var fields = [];
    try { fields = model._fieldList || []; } catch (e) {}
    var plantCfg = (g.Config && g.Config.GrangePlantConfig) || {};
    // 1. 有可播种的空地且有对应种子和体力 -> 直接播种
    var enoughStrength = true;
    try {
      if (typeof model.isEnoughStrength === "function") {
        enoughStrength = !!model.isEnoughStrength(false);
      }
    } catch (e) {}
    if (enoughStrength) {
      for (var i = 0; i < fields.length; i++) {
        var f = fields[i];
        if (!f || Number(f.status) !== 1 || Number(f.plantId) > 0) continue;
        var seedId = 0;
        var keys = Object.keys(plantCfg);
        for (var j = 0; j < keys.length; j++) {
          var p = plantCfg[keys[j]];
          if (p && Number(p.type) === Number(f.type) &&
            Number(ob.getItemCountById(p.id)) > 0) {
            seedId = Number(p.id);
            break;
          }
        }
        if (seedId > 0 && typeof model.sendGrangeFieldSowReq === "function") {
          grangeTaskState.nextAt = now + 2000;
          setStatus("正在执行主线：" + mainTaskSummary(task));
          model.sendGrangeFieldSowReq(f.id, seedId);
          addLog("农庄播种：地块 " + f.id + " 种植 " + seedId, "success");
          setTimeout(function () {
            if (!running || token !== runToken) return;
            try { g.OpenBoxModel.refreshTask(); } catch (e) {}
          }, 1000);
          return true;
        }
      }
    }
    // 2. 有成熟作物 -> 先收获腾出空地
    var serverNow = grangeAutomationNow();
    for (var k = 0; k < fields.length; k++) {
      var hf = fields[k];
      if (hf && Number(hf.status) === 1 && Number(hf.plantId) > 0 &&
        Number(hf.endTime) > 0 && Number(hf.endTime) <= serverNow &&
        typeof model.sendGrangeFieldHarvestReq === "function") {
        grangeTaskState.nextAt = now + 2000;
        model.sendGrangeFieldHarvestReq(hf.id);
        addLog("农庄收获：收获地块 " + hf.id);
        return true;
      }
    }
    // 3. 有可解锁地块 -> 解锁
    try {
      var unlockIds = typeof model.calCanUnlockId === "function" ? model.calCanUnlockId() : [];
      if (unlockIds && unlockIds.length && typeof model.sendGrangeUnlockFieldReq === "function") {
        grangeTaskState.nextAt = now + 2000;
        model.sendGrangeUnlockFieldReq(unlockIds[0]);
        addLog("农庄开垦：解锁地块 " + unlockIds[0]);
        return true;
      }
    } catch (e) {}
    // 4. 兜底：若农庄未初始化或引导发种子，交给引导点击
    if (driveCurrentGuide(token)) {
      grangeTaskState.nextAt = now + 1200;
      return true;
    }
    if (now >= grangeTaskState.nextLogAt) {
      grangeTaskState.nextLogAt = now + 15000;
      addLog("农庄播种：等待种子/空地或引导初始化", "warn");
    }
    grangeTaskState.nextAt = now + 3000;
    return false;
  }

  var warcraftTaskState = {
    nextAt: 0,
    nextLogAt: 0,
    progressKey: "",
    progressSince: 0,
    stallKind: "",
    eggBuys: 0,
    deployFailAt: 0,
    debugged: false,
    pendingTag: 0,
    pendingUntil: 0,
    detailLogAt: 0
  };
  var WAR_ACTION_INTERVAL = 1600;
  var WAR_EGG_BUY_LIMIT = 5;
  var WAR_DIAMOND_EGG_ID = 301000002;
  var WAR_COMPOSE_MAX_QUALITY = 5;
  var warcraftUnlockState = {
    done: false,
    nextAt: 0,
    nextLogAt: 0
  };

  function warcraftSlots(model) {
    var list = [];
    try { list = model.slotInfoList || []; } catch (e) {}
    return Array.isArray(list) ? list : [];
  }

  function warcraftEmptySlot(model) {
    var slots = warcraftSlots(model);
    for (var i = 0; i < slots.length; i++) {
      if (Number(slots[i].uid) < 0 && !slots[i].isSlotClose) return Number(slots[i].slot);
    }
    return -1;
  }

  function warcraftHasFreeSlot(model) {
    var slots = warcraftSlots(model);
    return !slots.length || warcraftEmptySlot(model) >= 0;
  }

  function warcraftMainUid(model) {
    try { return Number(model.petSlot && model.petSlot.uid) || 0; } catch (e) { return 0; }
  }

  function warcraftTrained(p) {
    if (!p) return true;
    if (Number(p.lv) > 1 || Number(p.exp) > 0 ||
      Number(p.refineCount) > 0 || Number(p.tier) > 1 ||
      Number(p.swallowLv) > 1 || Number(p.enhanceLv) > 0 ||
      Number(p.failEnhanceLv) > 0) return true;
    if ((p.refiningSkillList || []).length ||
      Object.keys(p.swallowMap || {}).length) return true;
    return false;
  }

  function warcraftDisplayPets(model) {
    var list = [];
    try { list = model.petList || []; } catch (e) {}
    if (!Array.isArray(list)) return [];
    var table = warcraftConfigTable();
    return list.filter(function (p) {
      if (!p || Number(p.uid) <= 0 || p.lock || p.inBag) return false;
      var slot = Number(p.slot);
      if (!(slot >= 0 && slot < 16)) return false;
      var cfg = table[p.id];
      return !!cfg && Number(cfg.type) === 1;
    });
  }

  function warcraftEggInBag(model) {
    var g = window.GameGlobalYDXZ;
    var gameConfig = warcraftConfigRoot();
    var cfg = null;
    try { cfg = gameConfig.KnightsWarcraftEggConfig; } catch (e) {}
    if (!cfg) return 0;
    var keys = Object.keys(cfg);
    for (var i = 0; i < keys.length; i++) {
      var id = Number(keys[i]);
      if (!(id > 0)) continue;
      var count = 0;
      try { count = Number(g.OpenBoxModel.getItemCountById(id)) || 0; } catch (e) {}
      if (count > 0) return id;
    }
    return 0;
  }

  function warcraftRefreshSoon(token, delay) {
    scheduleJewelRefresh(token, delay || 1400);
  }

  function warcraftInvokeWithCapture(model, expectedTag, invoke, onReply, token) {
    if (warcraftTaskState.pendingTag &&
      Date.now() < warcraftTaskState.pendingUntil) return false;
    var original = model.Rpc;
    var called = false;
    var settled = false;
    var timeout = null;
    warcraftTaskState.pendingTag = expectedTag;
    warcraftTaskState.pendingUntil = Date.now() + 8000;
    var restore = function () {
      if (model.Rpc === wrapper) model.Rpc = original;
    };
    var finish = function (reply) {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      restore();
      warcraftTaskState.pendingTag = 0;
      warcraftTaskState.pendingUntil = 0;
      try { onReply && onReply(reply); } catch (e) {}
      warcraftRefreshSoon(token, 1400);
    };
    var wrapper = function (tag, data, callback) {
      if (tag !== expectedTag) return original.apply(this, arguments);
      called = true;
      return original.call(this, tag, data, function (reply) {
        try { callback && callback(reply); } catch (e) {}
        finish(reply);
      });
    };
    model.Rpc = wrapper;
    try {
      invoke();
    } catch (e) {
      restore();
      warcraftTaskState.pendingTag = 0;
      warcraftTaskState.pendingUntil = 0;
      addLog("魔兽请求异常：" + errorText(e), "error");
      return false;
    }
    if (!called) {
      finish(null);
      return false;
    }
    timeout = setTimeout(function () {
      if (settled) return;
      addLog("魔兽操作等待服务器确认超时，稍后自动重试", "warn");
      finish(null);
    }, 8000);
    return true;
  }

  function warcraftUnlockCost(current) {
    var base = null;
    try { base = warcraftConfigRoot().KnightsWarcraftBaseConfig; } catch (e) {}
    if (!base) return null;
    var initial = Number(base.InitialField) || 8;
    var limit = Number(base.FieldLimit) || 8;
    if (!(current >= initial)) current = initial;
    if (current >= initial + limit) return { cost: 0, max: initial + limit };
    var index = current - initial;
    return {
      cost: (Number(base.FieldInitialCost) || 100) +
        index * (Number(base.FieldAddCost) || 50),
      max: initial + limit
    };
  }

  function warcraftUnlockAllSlots(model, token) {
    if (warcraftUnlockState.done) return false;
    var now = Date.now();
    if (now < warcraftUnlockState.nextAt) return false;
    var base = null;
    try { base = warcraftConfigRoot().KnightsWarcraftBaseConfig; } catch (e) {}
    if (!base) return false;
    var initial = Number(base.InitialField) || 8;
    var raw = 0;
    try { raw = Number(window.GameGlobalYDXZ.OpenBoxModel.getItemCountById(-15)); } catch (e) {}
    var current = raw > 0 ? raw : Number(model.unlockSlotCount) || initial;
    var next = warcraftUnlockCost(current);
    if (!next) return false;
    if (current >= next.max || next.cost <= 0) {
      warcraftUnlockState.done = true;
      addLog("魔兽格子已全部解锁（" + next.max + " 格）", "success");
      return false;
    }
    var diamonds = 0;
    try {
      diamonds = Number(window.GameGlobalYDXZ.OpenBoxModel.getItemCountById(10300000)) || 0;
    } catch (e) {}
    if (diamonds < next.cost) {
      if (now >= warcraftUnlockState.nextLogAt) {
        warcraftUnlockState.nextLogAt = now + 20000;
        addLog("魔兽格子解锁暂停：需要 " + next.cost +
          " 钻石，现有 " + diamonds + "，先继续攒钻石", "warn");
      }
      warcraftUnlockState.nextAt = now + 3000;
      return false;
    }
    var started = warcraftInvokeWithCapture(model, 11405, function () {
      if (typeof model.sendWarcraftSlotUnlockRequest === "function") {
        model.sendWarcraftSlotUnlockRequest();
      } else {
        model.Rpc(11405, {});
      }
      addLog("解锁魔兽格子：" + (current + 1) + "/" + next.max +
        "，花费 " + next.cost + " 钻石");
    }, function (reply) {
      if (reply && reply.result !== undefined && Number(reply.result) !== 0) {
        addLog("魔兽格子解锁失败：" +
          responseMessage(reply, "结果码 " + reply.result), "warn");
      } else {
        addLog("魔兽格子已解锁到 " + (current + 1) + " 格", "success");
      }
    }, token);
    warcraftUnlockState.nextAt = now + (started ? 150 : 500);
    return started;
  }

  function warcraftHatchOnce(model, token) {
    var eggId = warcraftEggInBag(model);
    if (!eggId) return false;
    var slots = warcraftSlots(model);
    if (slots.length && warcraftEmptySlot(model) < 0) {
      if (Date.now() >= warcraftTaskState.nextLogAt) {
        warcraftTaskState.nextLogAt = Date.now() + 20000;
        addLog("魔兽格子已满：先尝试合成腾出位置，暂不孵化", "warn");
      }
      return false;
    }
    return warcraftInvokeWithCapture(model, 11400, function () {
      if (typeof model.sendWarcraftSummonRequest === "function") {
        model.sendWarcraftSummonRequest(eggId);
      } else {
        model.Rpc(11400, { itemId: eggId });
      }
      addLog("孵化魔兽：使用背包里的魔兽蛋 " + eggId);
    }, function (reply) {
      if (!reply || !reply.warcraft) {
        addLog("孵化魔兽失败" +
          (reply && reply.result !== undefined ?
            "（结果码 " + reply.result + "）" : "：服务器未返回魔兽"), "warn");
      } else {
        addLog("已孵化魔兽：" + warcraftPetName(reply.warcraft), "success");
      }
    }, token);
  }

  function warcraftBuyEgg(model, token) {
    var g = window.GameGlobalYDXZ;
    var gameConfig = warcraftConfigRoot();
    if(monsterPurchaseGoalReached(g,true))return false;
    var eggId = WAR_DIAMOND_EGG_ID;
    var cost = null;
    try { cost = gameConfig.KnightsWarcraftEggConfig[eggId].diamondCost; } catch (e) {}
    if (!cost) return false;
    var need = Number(cost.count) || 0;
    var have = 0;
    try { have = Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0; } catch (e) {}
    if (need <= 0 || have < need) return false;
    if (have < need * 4) return false;
    return warcraftInvokeWithCapture(model, 11407, function () {
      if (typeof model.sendWarcraftBuyEggRequest === "function") {
        model.sendWarcraftBuyEggRequest(eggId);
      } else {
        model.Rpc(11407, { itemId: eggId, count: 1 });
      }
      addLog("钻石购买魔兽蛋 1 个");
    }, function (reply) {
      if (reply && reply.result !== undefined && Number(reply.result) !== 0) {
        addLog("购买魔兽蛋失败：" + responseMessage(reply, "未知原因"), "warn");
      } else {
        addLog("已用钻石购买魔兽蛋 1 个", "success");
      }
    }, token);
  }

  function warcraftCanComposePet(pet, model, table, quality) {
    if (!pet || Number(pet.uid) <= 0 || pet.lock) return false;
    if (pet.inBag) return false;
    var slot = Number(pet.slot);
    if (!(slot >= 0 && slot < 16)) return false;
    var cfg = table[pet.id];
    if (!cfg || Number(cfg.type) !== 1) return false;
    if (Number(cfg.star) > 0) return false;
    if (Number(cfg.quality) > WAR_COMPOSE_MAX_QUALITY) return false;
    if (warcraftTrained(pet)) return false;
    if (warcraftMainUid(model) === Number(pet.uid)) return false;
    var q = quality[cfg.quality];
    if (!q || Number(q.canCompose) !== 1) return false;
    try { if (typeof model.checkIsAssist === "function" && model.checkIsAssist(pet.uid)) return false; } catch (e) {}
    return true;
  }

  function warcraftComposeRecipe(idA, idB, cfg) {
    var key = Math.min(idA, idB) + "_" + Math.max(idA, idB);
    var recipe = cfg.KnightsWarcraftComposeConfig[key];
    if (!recipe || !recipe.composeId || !recipe.composeId.length) return null;
    var table = cfg.KnightsWarcraftConfig;
    for (var i = 0; i < recipe.composeId.length; i++) {
      var rc = table[recipe.composeId[i]];
      if (!rc) return null;
    }
    return recipe;
  }

  function warcraftPickCompose(model) {
    var cfg = null;
    try { cfg = warcraftConfigRoot(); } catch (e) {}
    if (!cfg || !cfg.KnightsWarcraftConfig ||
      !cfg.KnightsWarcraftQualityConfig ||
      !cfg.KnightsWarcraftComposeConfig) return null;
    var table = cfg.KnightsWarcraftConfig;
    var quality = cfg.KnightsWarcraftQualityConfig;
    var pets = [];
    try { pets = (model.petList || []).slice(); } catch (e) {}
    pets = pets.filter(function (p) {
      return warcraftCanComposePet(p, model, table, quality);
    });
    pets.sort(function (a, b) {
      var qa = (table[a.id] && Number(table[a.id].quality)) || 0;
      var qb = (table[b.id] && Number(table[b.id].quality)) || 0;
      return qa - qb;
    });
    for (var i = 0; i < pets.length; i++) {
      var a = pets[i];
      var ac = table[a.id];
      if (!ac) continue;
      for (var j = i + 1; j < pets.length; j++) {
        var b = pets[j];
        var bc = table[b.id];
        if (!bc || Number(bc.quality) !== Number(ac.quality)) continue;
        if (!warcraftComposeRecipe(Number(a.id), Number(b.id), cfg)) continue;
        var res = 0;
        try { res = model.checkCompOrUpgrade(a.uid, b.uid); } catch (e) { res = 0; }
        if (Number(res) === 6) return { uid: a.uid, materialUid: b.uid };
      }
    }
    return null;
  }

  function warcraftComposeSummary(model) {
    var cfg = null;
    try { cfg = warcraftConfigRoot(); } catch (e) {}
    var total = 0;
    try { total = (model.petList || []).length; } catch (e) {}
    var display = warcraftDisplayPets(model);
    var safe = [];
    if (cfg && cfg.KnightsWarcraftConfig &&
      cfg.KnightsWarcraftQualityConfig) {
      safe = display.filter(function (pet) {
        return warcraftCanComposePet(
          pet,
          model,
          cfg.KnightsWarcraftConfig,
          cfg.KnightsWarcraftQualityConfig
        );
      });
    }
    var qualityCounts = {};
    safe.forEach(function (pet) {
      var pc = cfg && cfg.KnightsWarcraftConfig[pet.id];
      var quality = Number(pc && pc.quality) || 0;
      qualityCounts[quality] = (qualityCounts[quality] || 0) + 1;
    });
    var qualities = Object.keys(qualityCounts).sort().map(function (quality) {
      return "品质" + quality + "×" + qualityCounts[quality];
    }).join("，");
    return "魔兽 " + total + " 只，栏位内 " + display.length +
      " 只，可参与合成 " + safe.length + " 只" +
      (qualities ? "（" + qualities + "）" : "");
  }

  function warcraftComposeOnce(model, token) {
    var pair = warcraftPickCompose(model);
    if (!pair) return false;
    return warcraftInvokeWithCapture(model, 11401, function () {
      if (typeof model.sendWarcraftCompRequest === "function") {
        model.sendWarcraftCompRequest(pair.uid, pair.materialUid, true);
      } else {
        model.Rpc(11401, { uid: pair.uid, materialUid: pair.materialUid });
      }
      addLog("合成魔兽：尝试合成两只同品质魔兽");
    }, function (reply) {
      if (reply && reply.warcraft) {
        addLog("合成魔兽成功：" + warcraftPetName(reply.warcraft), "success");
      } else if (reply && reply.result !== undefined && Number(reply.result) !== 0) {
        addLog("合成魔兽失败：" + responseMessage(reply, "结果码 " + reply.result), "warn");
      } else {
        addLog("合成魔兽未成功，稍后重试", "warn");
      }
    }, token);
  }

  function warcraftDeployOnce(model, token) {
    var mainUid = warcraftMainUid(model);
    var slot = -1;
    if (mainUid > 0) {
      slot = warcraftEmptySlot(model);
      if (slot < 0) {
        if (Date.now() >= warcraftTaskState.deployFailAt) {
          warcraftTaskState.deployFailAt = Date.now() + 20000;
          addLog("魔兽出战位已满，暂时无法出战新魔兽", "warn");
        }
        return false;
      }
    }
    var table = warcraftConfigTable();
    var candidates = warcraftDisplayPets(model);
    candidates.sort(function (a, b) {
      var la = Number(a.lv) || 0, lb = Number(b.lv) || 0;
      if (lb !== la) return lb - la;
      var qa = (table[a.id] && Number(table[a.id].quality)) || 0;
      var qb = (table[b.id] && Number(table[b.id].quality)) || 0;
      return qb - qa;
    });
    var pet = candidates[0];
    if (!pet) {
      if (Date.now() >= warcraftTaskState.deployFailAt) {
        warcraftTaskState.deployFailAt = Date.now() + 20000;
        addLog("魔兽栏里没有可出战的魔兽，先孵化一个再来出战", "warn");
      }
      return false;
    }
    try {
      if (typeof model.sendWarcraftChangeSlotRequest === "function") {
        model.sendWarcraftChangeSlotRequest(pet.uid, slot);
      } else {
        model.Rpc(11402, { uid: pet.uid, slot: slot });
      }
      addLog("魔兽出战：把 " + warcraftPetName(pet) + " 放到" +
        (slot === -1 ? "主战位" : ("第 " + (slot + 1) + " 格")), "success");
      warcraftRefreshSoon(token, 1400);
      return true;
    } catch (e) {
      addLog("魔兽出战请求异常：" + errorText(e), "error");
      return false;
    }
  }

  function startWarcraftTask(task, config, token) {
    var now = Date.now();
    if (now < warcraftTaskState.nextAt) return false;
    if (warcraftTaskState.pendingTag &&
      now < warcraftTaskState.pendingUntil) return false;
    var model = warcraftModel();
    if (!model) {
      if (!warcraftTaskState.debugged) {
        warcraftTaskState.debugged = true;
        var keys = [];
        try {
          var g = window.GameGlobalYDXZ;
          keys = g ? Object.keys(g).filter(function (k) {
            return /pet|warcraft|beast/i.test(k);
          }) : [];
        } catch (e) {}
        addLog("魔兽调试：未找到 PetModel，含相关键 " +
          (keys.length ? keys.join(",") : "无"), "warn");
      }
      if (now >= warcraftTaskState.nextLogAt) {
        warcraftTaskState.nextLogAt = now + 15000;
        addLog("暂未找到魔兽系统 PetModel，等待游戏界面加载完成", "warn");
      }
      warcraftTaskState.nextAt = now + 4000;
      return false;
    }
    if (!warcraftUnlockState.done && warcraftUnlockAllSlots(model, token)) {
      warcraftTaskState.nextAt = now + 150;
      return true;
    }
    var kind = warcraftTaskKind(config);
    var progressKey = (Number(task && task.id) || 0) + ":" +
      (Number(task && task.progress) || 0);
    if (progressKey !== warcraftTaskState.progressKey) {
      warcraftTaskState.progressKey = progressKey;
      warcraftTaskState.progressSince = now;
      warcraftTaskState.eggBuys = 0;
      warcraftTaskState.stallKind = "";
    } else if (now - warcraftTaskState.progressSince > 30000 &&
      !warcraftTaskState.stallKind) {
      warcraftTaskState.progressSince = now;
      warcraftTaskState.stallKind = kind;
      addLog("魔兽任务 30 秒没进度（类型 " + kind + "），继续尝试", "warn");
    }

    if (kind === "hatch") {
      if (warcraftHatchOnce(model, token)) {
        warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
        return true;
      }
      if (warcraftHasFreeSlot(model) &&
        warcraftTaskState.eggBuys < WAR_EGG_BUY_LIMIT &&
        warcraftBuyEgg(model, token)) {
        warcraftTaskState.eggBuys += 1;
        warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
        return true;
      }
      if (now >= warcraftTaskState.nextLogAt) {
        warcraftTaskState.nextLogAt = now + 20000;
        addLog(warcraftHasFreeSlot(model) ?
          "孵化魔兽缺少魔兽蛋：背包没有蛋且钻石不足或已达购买上限，先继续开箱攒蛋" :
          "孵化魔兽暂停：格子已满，不再购买魔兽蛋", "warn");
      }
      warcraftTaskState.nextAt = now + 3000;
      return false;
    }

    if (kind === "compose") {
      if (warcraftComposeOnce(model, token)) {
        warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
        return true;
      }
      if (warcraftHatchOnce(model, token)) {
        warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
        return true;
      }
      if (warcraftHasFreeSlot(model) &&
        warcraftTaskState.eggBuys < WAR_EGG_BUY_LIMIT &&
        warcraftBuyEgg(model, token)) {
        warcraftTaskState.eggBuys += 1;
        warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
        return true;
      }
      if (now >= warcraftTaskState.nextLogAt) {
        warcraftTaskState.nextLogAt = now + 20000;
        addLog("合成魔兽暂无可成对组合：" + warcraftComposeSummary(model) +
          (warcraftHasFreeSlot(model) ?
            "；先孵化补充魔兽" : "；格子已满，不再购买魔兽蛋"),
          "warn");
      } else if (!warcraftHasFreeSlot(model) &&
        now >= warcraftTaskState.detailLogAt) {
        warcraftTaskState.detailLogAt = now + 20000;
        addLog("合成诊断：" + warcraftComposeSummary(model) +
          "，格子已满且没有合法配方对", "warn");
      }
      warcraftTaskState.nextAt = now + 3000;
      return false;
    }

    if (kind === "deploy") {
      if (warcraftDeployOnce(model, token)) {
        warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
        return true;
      }
      if (warcraftHatchOnce(model, token)) {
        warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
        return true;
      }
      if (now >= warcraftTaskState.nextLogAt) {
        warcraftTaskState.nextLogAt = now + 20000;
        addLog("出战魔兽暂无可操作目标：等待魔兽刷新", "warn");
      }
      warcraftTaskState.nextAt = now + 3000;
      return false;
    }

    if (now >= warcraftTaskState.nextLogAt) {
      warcraftTaskState.nextLogAt = now + 20000;
      addLog("魔兽任务类型 " + (config && config.type) + " 暂未识别，尝试出战兜底", "warn");
    }
    if (warcraftDeployOnce(model, token)) {
      warcraftTaskState.nextAt = now + WAR_ACTION_INTERVAL;
      return true;
    }
    warcraftTaskState.nextAt = now + 3000;
    return false;
  }

  function taskNeedsNonChestAction(task, config) {
    return isJewelTask(task, config) || isEquipTask(task, config) ||
      isSellEquipTask(task, config) || isStageTask(task, config) ||
      isArenaTask(task, config) || isWildBossTask(task, config) ||
      isManorCollectTask(task, config) || isManorUpgradeTask(task, config) ||
      isNeighborRefreshTask(task, config) || isHorseExploreTask(task, config) ||
      isHorseUpgradeTask(task, config) || isTowerTask(task, config) ||
      isMythicTask(task, config) || isHuntTask(task, config) ||
      isArtifactTurntableTask(task, config) ||
      isArtifactMineTask(task, config) ||
      isArtifactForgeTask(task, config) ||
      isSoulCardSummonTask(task, config) || isSoulCardInlayTask(task, config) ||
      !!soulCardGrowthAction(task, config) || isTwinTowerTask(task, config) ||
      Number(config && config.type) === 114 || isLoopSecretTask(task, config) ||
      isLairBossTask(task, config) ||
      isWarcraftTask(task, config);
  }

  var jewelTaskState = {
    nextAt: 0,
    nextLogAt: 0,
    nextComposeAt: 0,
    nextBuyAt: 0,
    nextBuyLogAt: 0,
    debugged: false,
    diamondBuys: 0,
    skipBoxUntil: {},
    composeFailAt: 0,
    progressKey: "",
    progressSince: 0,
    stallKind: ""
  };
  var JEWEL_DIAMOND_BUY_LIMIT = 60;
  var JEWEL_SHOP_DIAMOND_GOODS = 1001;
  var JEWEL_SHOP_VOUCHER_GOODS = 1003;
  var JEWEL_VOUCHER_ITEM_ID = 10800000;
  var JEWEL_DIAMOND_ITEM_ID = 10300000;
  var jewelPendingSlots = {};
  var jewelPendingUnids = {};
  var jewelPanelCache = null;

  function jewelMarkPending(bucket, key, now) {
    bucket[key] = now;
  }

  function jewelPending(bucket, key, now) {
    var at = Number(bucket[key]) || 0;
    if (!at) return false;
    if (now - at > 12000) {
      delete bucket[key];
      return false;
    }
    return true;
  }

  function jewelModel() {
    var holders = [];
    try {
      if (window.GameGlobalYDXZ) holders.push(window.GameGlobalYDXZ);
    } catch (e) {}
    try {
      if (window.rf) holders.push(window.rf);
    } catch (e) {}
    try {
      var resolved = resolveGameBinding("rf");
      if (resolved) holders.push(resolved);
    } catch (e) {}
    for (var index = 0; index < holders.length; index++) {
      var holder = holders[index];
      if (!holder) continue;
      var model = holder.JewelModel;
      if (!model) continue;
      if (typeof model.sendSetJewel === "function" ||
        typeof model.getSetJewels === "function" ||
        typeof model.getAllJewel === "function") return model;
    }
    return null;
  }

  function jewelQuality(jewelId) {
    try {
      var config = window.GameGlobalYDXZ.Config.KnightsGemConfig[jewelId];
      return Number(config && config.quality) || 0;
    } catch (e) {}
    return 0;
  }

  function jewelName(jewelId) {
    try {
      var config = window.GameGlobalYDXZ.Config.KnightsGemConfig[jewelId];
      if (config && config.hint) return String(config.hint);
    } catch (e) {}
    return "ID " + jewelId;
  }

  function idleJewels(model, now) {
    var list = [];
    try { list = model.getAllJewel() || []; } catch (e) {}
    if (!Array.isArray(list)) list = [];
    if (!list.length) {
      try {
        var totals = model._jewelTotalCounts || {};
        Object.keys(totals).forEach(function (id) {
          if (Number(totals[id]) > 0 &&
            typeof model.initJewelCount === "function") {
            model.initJewelCount({
              id: Number(id),
              count: Number(totals[id])
            });
          }
        });
      } catch (e) {}
      try { list = model.getAllJewel() || []; } catch (e) {}
      if (!Array.isArray(list)) list = [];
    }
    return list.filter(function (item) {
      if (!item || Number(item.id) <= 0) return false;
      if (Number(item.status) === 1) return false;
      return !jewelPending(jewelPendingUnids, Number(item.unid), now);
    });
  }

  function unlockedJewelSlots() {
    var level = 0;
    try {
      level =
        Number(window.GameGlobalYDXZ.OpenBoxModel.getPlayerLv()) || 0;
    } catch (e) {}
    var unlockLevels = [30, 40, 50, 60, 70];
    var columns = 5;
    try {
      var setting = window.GameGlobalYDXZ.Config.KnightsSettingConfig || {};
      if (Array.isArray(setting.gemSlotUnlock) &&
        setting.gemSlotUnlock.length) {
        unlockLevels = setting.gemSlotUnlock;
      }
      if (Number(setting.JewelPanelColCount) > 0) {
        columns = Number(setting.JewelPanelColCount);
      }
    } catch (e) {}
    var rows = 0;
    for (var index = 0; index < unlockLevels.length; index++) {
      if (level >= (Number(unlockLevels[index]) || 0)) rows += 1;
    }
    return rows * columns;
  }

  function firstFreeJewelSlot(model, now) {
    var occupied = {};
    var setList = [];
    try { setList = model.getSetJewels() || []; } catch (e) {}
    if (Array.isArray(setList)) {
      setList.forEach(function (slot) {
        var position = Number(slot && slot.position);
        if (position > 0) occupied[position] = true;
      });
    }
    var total = unlockedJewelSlots();
    for (var slot = 1; slot <= total; slot++) {
      if (occupied[slot]) continue;
      if (jewelPending(jewelPendingSlots, slot, now)) continue;
      return slot;
    }
    return 0;
  }

  function jewelPanelComponent() {
    if (jewelPanelCache && jewelPanelCache.jewelItems) {
      return jewelPanelCache;
    }
    var found = null;
    try {
      var scene = null;
      if (typeof cc !== "undefined" && cc && cc.director &&
        typeof cc.director.getScene === "function") {
        scene = cc.director.getScene();
      }
      var walk = function (node) {
        if (found || !node) return;
        var comps = node._components || node.components || [];
        for (var index = 0; index < comps.length; index++) {
          var comp = comps[index];
          if (comp && typeof comp.getFirstEmptySlot === "function") {
            found = comp;
            return;
          }
        }
        var children = node.children || [];
        for (var child = 0; child < children.length; child++) {
          walk(children[child]);
          if (found) return;
        }
      };
      if (scene) walk(scene);
    } catch (e) {}
    if (found) jewelPanelCache = found;
    return found;
  }

  function weakestEquippedSlot(panel, model, now) {
    var weakest = { slot: 0, id: 0, quality: Infinity };
    var items = [];
    try { items = (panel && panel.jewelItems) || []; } catch (e) { items = []; }
    if (Array.isArray(items) && items.length) {
      for (var index = 0; index < items.length; index++) {
        var data = items[index] && items[index].data;
        if (!data) break;
        if (data.locked) continue;
        if (!Number(data.color)) continue;
        var position = index + 1;
        if (jewelPending(jewelPendingSlots, position, now)) continue;
        var quality = Number(data.jewelLevel) || 0;
        if (quality < weakest.quality) {
          weakest = {
            slot: position,
            id: Number(data.unid) || 0,
            quality: quality
          };
        }
      }
      return weakest;
    }
    var setList = [];
    try { setList = model.getSetJewels() || []; } catch (e) { setList = []; }
    if (!Array.isArray(setList)) setList = [];
    for (var i = 0; i < setList.length; i++) {
      var entry = setList[i];
      var pos = Number(entry && entry.position);
      var gemId = Number(entry && entry.id);
      if (pos <= 0 || gemId <= 0) continue;
      if (jewelPending(jewelPendingSlots, pos, now)) continue;
      var gemQuality = jewelQuality(gemId);
      if (gemQuality < weakest.quality) {
        weakest = { slot: pos, id: gemId, quality: gemQuality };
      }
    }
    return weakest;
  }

  function jewelCommerceModel() {
    var g = window.GameGlobalYDXZ;
    if (g && g.OpenBoxModel && typeof g.OpenBoxModel.Rpc === "function") {
      return g.OpenBoxModel;
    }
    return null;
  }

  function jewelBuyPlan(model, want) {
    var shop = jewelCommerceModel() || model;
    var voucher = 0;
    var diamond = 0;
    try {
      voucher = Number(shop.getItemCountById(JEWEL_VOUCHER_ITEM_ID)) || 0;
    } catch (e) {}
    try {
      diamond = Number(shop.getItemCountById(JEWEL_DIAMOND_ITEM_ID)) || 0;
    } catch (e) {}
    var need = Math.max(1, Number(want) || 1);
    if (voucher > 0) {
      return {
        index: JEWEL_SHOP_VOUCHER_GOODS,
        count: Math.min(voucher, need),
        label: "用宝石券换 " + Math.min(voucher, need) +
          " 个 1 级宝石（剩余券 " + voucher + "）"
      };
    }
    if (diamond >= 30 &&
      jewelTaskState.diamondBuys < JEWEL_DIAMOND_BUY_LIMIT) {
      var byDiamond = Math.min(need, Math.floor(diamond / 30));
      byDiamond = Math.max(1, byDiamond);
      return {
        index: JEWEL_SHOP_DIAMOND_GOODS,
        count: byDiamond,
        label: "花 " + (byDiamond * 30) + " 钻石买 " +
          byDiamond + " 个 1 级宝石（剩余钻石 " + diamond + "）"
      };
    }
    return null;
  }

  function buyJewelForTask(model, want, token) {
    var shop = jewelCommerceModel() || model;
    if (!shop || typeof shop.Rpc !== "function") return false;
    var plan = jewelBuyPlan(model, want);
    if (!plan) return false;
    addLog("宝石任务缺宝石，商店购买：" + plan.label, "success");
    try {
      shop.Rpc(10020, { index: plan.index, count: plan.count },
        function (reply) {
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            addLog(
              "购买宝石失败：" + responseMessage(reply, "未知原因"),
              "warn"
            );
            jewelTaskState.nextBuyAt = Date.now() + 8000;
            return;
          }
          if (plan.index === JEWEL_SHOP_DIAMOND_GOODS) {
            jewelTaskState.diamondBuys += 1;
          }
          addLog("宝石已购买，等待到账后自动镶嵌", "success");
          scheduleJewelRefresh(token, 1200);
        });
    } catch (error) {
      addLog("购买宝石异常：" + errorText(error), "warn");
      jewelTaskState.nextBuyAt = Date.now() + 8000;
      return false;
    }
    return true;
  }

  function gemConfigById(gemId) {
    try {
      return window.GameGlobalYDXZ.Config.KnightsGemConfig[gemId] || null;
    } catch (e) {}
    return null;
  }

  // 3 = 纯蓝；6/8/10 = 含蓝双色宝石（红蓝/橙蓝/蓝绿）
  function gemColourScore(colour) {
    var value = Number(colour) || 0;
    if (value === 3) return 300;
    if (value === 6 || value === 8 || value === 10) return 200;
    return 100;
  }

  function gemSelectBlueIndex(useArg) {
    var list = [];
    try {
      var cfg = window.GameGlobalYDXZ.Config.KnightsUseItemSelectConfig[useArg];
      list = (cfg && cfg.rewards) || [];
    } catch (e) {
      return -1;
    }
    if (!Array.isArray(list) || !list.length) return -1;
    var best = -1;
    var bestScore = -1;
    for (var index = 0; index < list.length; index++) {
      var gem = gemConfigById(Number(list[index] && list[index].id));
      if (!gem) continue;
      var score = gemColourScore(gem.colour) + (Number(gem.quality) || 0);
      if (score > bestScore) {
        bestScore = score;
        best = index;
      }
    }
    return best;
  }

  // 宝石箱：type16/subtype5，useType5=选择箱（可选颜色），useType1=随机箱（直接开）
  function gemBoxInfo(itemId) {
    var cfg = null;
    try {
      cfg = window.GameGlobalYDXZ.Config.KnightsItemConfig[itemId] || null;
    } catch (e) {}
    if (!cfg) return null;
    if (Number(cfg.type) !== 16 || Number(cfg.subtype) !== 5) return null;
    var useType = Number(cfg.useType) || 0;
    if (useType !== 5 && useType !== 1) return null;
    var list = [];
    try {
      var selectCfg =
        window.GameGlobalYDXZ.Config.KnightsUseItemSelectConfig[cfg.useArg];
      list = (selectCfg && selectCfg.rewards) || [];
    } catch (e) {}
    var hasGem = false;
    for (var index = 0; index < list.length; index++) {
      if (gemConfigById(Number(list[index] && list[index].id))) {
        hasGem = true;
        break;
      }
    }
    if (!hasGem) return null;
    return {
      id: Number(itemId),
      select: useType === 5,
      index: useType === 5 ? gemSelectBlueIndex(cfg.useArg) : -1,
      quality: Number(cfg.quality) || 0,
      name: translatedText(cfg.name, "宝石箱 " + itemId)
    };
  }

  function gemBoxesInBackpack(model) {
    var result = [];
    var all = {};
    try {
      all = model.getAllItem() || {};
    } catch (e) {
      all = {};
    }
    Object.keys(all).forEach(function (key) {
      var count = Number(all[key]) || 0;
      if (count <= 0) return;
      var info = gemBoxInfo(Number(key));
      if (!info) return;
      info.count = count;
      result.push(info);
    });
    result.sort(function (left, right) {
      return (left.select === right.select ? 0 : (left.select ? -1 : 1)) ||
        left.quality - right.quality || left.id - right.id;
    });
    return result;
  }

  function openGemBoxBatch(model, box, token) {
    var count = Math.max(1, Math.min(Number(box.count) || 1, 10));
    var selects = box.select && box.index >= 0 ? [box.index] : null;
    addLog(
      "打开宝石箱：" + box.name + " ×" + count +
      (selects ? "（全部选蓝色）" : "（随机开出）"),
      "info"
    );
    try {
      model.Rpc(10025, {
        index: box.id,
        count: count,
        selects: selects
      }, function (reply) {
        if (reply && reply.result !== undefined &&
          Number(reply.result) !== 0) {
          addLog(
            "打开宝石箱失败：" + responseMessage(reply, "未知原因") +
            "（" + box.name + "）", "warn"
          );
          jewelTaskState.skipBoxUntil[box.id] = Date.now() + 30000;
          return;
        }
        delete jewelTaskState.skipBoxUntil[box.id];
        addLog("宝石箱已开启，等待宝石到账", "success");
        scheduleJewelRefresh(token, 800);
      });
    } catch (error) {
      addLog("打开宝石箱异常：" + errorText(error), "warn");
      jewelTaskState.skipBoxUntil[box.id] = Date.now() + 30000;
      return false;
    }
    return true;
  }

  function jewelComposeTarget(model) {
    if (typeof model.GetOrientationCostList !== "function") return 0;
    var list = [];
    try {
      list = model.GetOrientationCostList() || [];
    } catch (e) {}
    if (!Array.isArray(list)) return 0;
    var best = 0;
    var bestScore = -1;
    for (var index = 0; index < list.length; index++) {
      var item = list[index];
      if (!item || !item.isEnough) continue;
      var score = gemColourScore(item.colour) + (Number(item.quality) || 0);
      if (score > bestScore) {
        bestScore = score;
        best = Number(item.id) || 0;
      }
    }
    return best;
  }

  // 只挑同款（同色同等级）3 颗、优先蓝色，命中即可合成
  function jewelSynthesisPlan(model, now) {
    var list = idleJewels(model, now);
    var groups = {};
    for (var index = 0; index < list.length; index++) {
      var gemId = Number(list[index] && list[index].id);
      if (gemId <= 0) continue;
      var gem = gemConfigById(gemId);
      if (!gem) continue;
      if (Number(gem.synthesisQuality) <= 0) continue;
      if (!groups[gemId]) groups[gemId] = [];
      groups[gemId].push(list[index]);
    }
    var best = null;
    Object.keys(groups).forEach(function (key) {
      var items = groups[key];
      if (items.length < 3) return;
      var gem = gemConfigById(Number(key));
      var score = gemColourScore(gem && gem.colour) +
        (Number(gem && gem.quality) || 0);
      if (!best || score > best.score) {
        best = {
          id: Number(key),
          score: score,
          items: items.slice(0, 3)
        };
      }
    });
    return best;
  }

  function composeJewelOnce(model, token) {
    var advancedId = jewelComposeTarget(model);
    if (advancedId > 0) {
      addLog("定向合成宝石：" + jewelName(advancedId), "success");
      try {
        model.Rpc(10015, { id: advancedId }, function (reply) {
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            addLog("定向合成失败：" +
              responseMessage(reply, "未知原因"), "warn");
            return;
          }
          addLog("定向合成成功，等待任务进度", "success");
          scheduleJewelRefresh(token, 1500);
        });
      } catch (error) {
        addLog("定向合成异常：" + errorText(error), "warn");
        return false;
      }
      return true;
    }
    var plan = jewelSynthesisPlan(model, Date.now());
    if (!plan) return false;
    addLog("合成宝石：3 颗 " + jewelName(plan.id), "success");
    try {
      model.Rpc(10012, {
        jewelids: [plan.id, plan.id, plan.id]
      }, function (reply) {
        if (reply && reply.result !== undefined &&
          Number(reply.result) !== 0) {
          addLog("合成宝石失败：" + responseMessage(reply, "未知原因"),
            "warn");
          jewelTaskState.composeFailAt = Date.now();
          return;
        }
        addLog("合成宝石成功，等待任务进度", "success");
        jewelTaskState.composeFailAt = 0;
        scheduleJewelRefresh(token, 1200);
      });
    } catch (error) {
      addLog("合成宝石异常：" + errorText(error), "warn");
      return false;
    }
    return true;
  }

  function scheduleJewelRefresh(token, delay) {
    setTimeout(function () {
      if (!running || token !== runToken) return;
      try { window.GameGlobalYDXZ.OpenBoxModel.refreshTask(); } catch (e) {}
    }, delay || 1500);
  }

  // 12=获取宝石(商城) 13=镶嵌宝石 15=合成宝石，文案可读时以文案为准
  function jewelTaskKind(config) {
    var type = config ? Number(config.type) || 0 : 0;
    var desc = "";
    try {
      desc = translatedText(config && config.desc, "");
    } catch (e) {}
    if (/合成/.test(desc)) return "compose";
    if (/镶嵌|装备|穿戴/.test(desc)) return "inlay";
    if (/获得|获取|购买|收集/.test(desc)) return "obtain";
    if (type === 15) return "compose";
    if (type === 13) return "inlay";
    return "obtain";
  }

  function jewelKindText(kind) {
    if (kind === "compose") return "合成宝石";
    if (kind === "inlay") return "镶嵌宝石";
    return "获取宝石";
  }

  function inlayJewelOnce(model, idle, panel, token) {
    var now = Date.now();
    if (!idle.length) return false;
    var freeSlot = 0;
    if (panel && typeof panel.getFirstEmptySlot === "function") {
      try { freeSlot = Number(panel.getFirstEmptySlot()) || 0; } catch (e) {}
    }
    if (freeSlot <= 0) freeSlot = firstFreeJewelSlot(model, now);
    var replaceSlot = 0;
    if (freeSlot <= 0) {
      var weakest = weakestEquippedSlot(panel, model, now);
      var bestQuality = 0;
      for (var index = 0; index < idle.length; index++) {
        var quality = jewelQuality(Number(idle[index] && idle[index].id));
        if (quality > bestQuality) bestQuality = quality;
      }
      if (weakest.slot > 0 && bestQuality > weakest.quality) {
        replaceSlot = weakest.slot;
      }
    }
    var targetSlot = freeSlot > 0 ? freeSlot : replaceSlot;
    if (targetSlot <= 0) return false;
    var sorted = idle.slice(0);
    sorted.sort(function (left, right) {
      var diff = jewelQuality(left.id) - jewelQuality(right.id) ||
        Number(left.id) - Number(right.id);
      return replaceSlot > 0 ? -diff : diff;
    });
    var pick = sorted[0];
    var pickId = Number(pick.id);
    var pickUnid = Number(pick.unid);
    jewelMarkPending(jewelPendingSlots, targetSlot, now);
    jewelMarkPending(jewelPendingUnids, pickUnid, now);
    addLog(
      (replaceSlot > 0 ? "替换宝石：" : "镶嵌宝石：") + jewelName(pickId) +
      "（槽位 " + targetSlot + "）", "success"
    );
    try {
      model.sendSetJewel(pickUnid, targetSlot, pickId);
    } catch (error) {
      delete jewelPendingSlots[targetSlot];
      delete jewelPendingUnids[pickUnid];
      addLog("镶嵌宝石失败：" + errorText(error), "warn");
      return false;
    }
    return true;
  }

  function startJewelTask(task, config, token) {
    var now = Date.now();
    if (now < jewelTaskState.nextAt) return false;
    var model = jewelModel();
    if (!model) {
      if (!jewelTaskState.debugged) {
        jewelTaskState.debugged = true;
        try {
          var g = window.GameGlobalYDXZ;
          var keys = g ? Object.keys(g).filter(function (k) {
            return /jewel|gem/i.test(k);
          }) : [];
          addLog("宝石调试：GameGlobalYDXZ=" + (!!g) + "，含宝石键 " +
            (keys.length ? keys.join(",") : "无") , "warn");
        } catch (e) {}
      }
      if (now >= jewelTaskState.nextLogAt) {
        jewelTaskState.nextLogAt = now + 15000;
        addLog("暂未找到宝石系统，等待游戏界面加载完成", "warn");
      }
      jewelTaskState.nextAt = now + 4000;
      return false;
    }
    var type = config ? Number(config.type) || 0 : 0;
    var kind = jewelTaskKind(config);
    var idle = idleJewels(model, now);
    var progressKey = (Number(task && task.id) || 0) + ":" +
      (Number(task && task.progress) || 0);
    if (progressKey !== jewelTaskState.progressKey) {
      jewelTaskState.progressKey = progressKey;
      jewelTaskState.progressSince = now;
      jewelTaskState.stallKind = "";
    } else if (now - jewelTaskState.progressSince > 25000 &&
      !jewelTaskState.stallKind) {
      jewelTaskState.progressSince = now;
      jewelTaskState.stallKind = kind === "compose" ? "inlay" : "compose";
      addLog(
        "宝石任务 25 秒没进度，临时改试" +
        jewelKindText(jewelTaskState.stallKind) + "兜底", "warn"
      );
    }

    // 1) 背包里的宝石箱先开：选择箱全部选蓝色，随机箱直接开
    var boxes = gemBoxesInBackpack(model);
    for (var boxIndex = 0; boxIndex < boxes.length; boxIndex++) {
      var box = boxes[boxIndex];
      if (Number(jewelTaskState.skipBoxUntil[box.id] || 0) > now) continue;
      if (openGemBoxBatch(model, box, token)) {
        jewelTaskState.nextAt = now + 900;
        return true;
      }
    }

    // 2) 镶嵌类任务
    if (kind === "inlay" &&
      inlayJewelOnce(model, idle, jewelPanelComponent(), token)) {
      jewelTaskState.nextAt = now + 2600;
      scheduleJewelRefresh(token, 1500);
      return true;
    }

    // 3) 合成类任务
    if (kind === "compose" && composeJewelOnce(model, token)) {
      jewelTaskState.nextAt = now + 2600;
      scheduleJewelRefresh(token, 1500);
      return true;
    }

    // 4) 兜底：换另一种动作试一次
    if (jewelTaskState.stallKind === "compose" &&
      composeJewelOnce(model, token)) {
      jewelTaskState.nextAt = now + 2600;
      scheduleJewelRefresh(token, 1500);
      return true;
    }
    if (jewelTaskState.stallKind === "inlay" &&
      inlayJewelOnce(model, idle, jewelPanelComponent(), token)) {
      jewelTaskState.nextAt = now + 2600;
      scheduleJewelRefresh(token, 1500);
      return true;
    }

    // 5) 背包里没有可开的宝石箱：去商城买（宝石券优先，钻石兜底）
    if (now >= jewelTaskState.nextBuyAt) {
      var want = Math.max(1, Number(config && config.targetValue1) || 1);
      if (kind === "compose") want = 3;
      if (kind === "inlay") want = 1;
      if (buyJewelForTask(model, want, token)) {
        jewelTaskState.nextAt = now + 2200;
        jewelTaskState.nextBuyAt = now + 2000;
        return true;
      }
      if (now >= jewelTaskState.nextBuyLogAt) {
        jewelTaskState.nextBuyLogAt = now + 30000;
        addLog(
          "宝石任务缺材料（" + jewelKindText(kind) +
          "）：宝石箱已空、宝石券和钻石都不够买" +
          (parallelChestEnabled() ? "，先继续开箱攒资源" : "，且自动开箱已关闭"),
          "warn"
        );
      }
      jewelTaskState.nextBuyAt = now + 12000;
    }
    if (now >= jewelTaskState.nextLogAt) {
      jewelTaskState.nextLogAt = now + 20000;
      addLog(
        "宝石任务等待材料：类型 " + type + "（" + jewelKindText(kind) +
        "），可用宝石 " + idle.length + "，宝石箱 " + boxes.length,
        "warn"
      );
    }
    jewelTaskState.nextAt = now + 3000;
    return false;
  }

  async function runMainTaskAutomation(token) {
    warlordPrep.optimized=false;warlordPrep.confirmAt=0;warlordPrep.askedAt=0;matchWatch=null;
    var lastTaskId = 0;
    var lastStatus = 0;
    var lastProgress = -1;
    var progressChangedAt = Date.now();
    var nextPopupCloseAt = 0;
    var nextGuideStartAt = 0;
    var nextFallbackClickAt = 0;
    var nextChestAt = 0;
    var nextChestWarnAt = 0;
    var nextEquipAt = 0;
    var nextSellAt = 0;
    var nextAutoSellAt = 0;
    var nextStageAt = 0;
    var nextArenaAt = 0;
    var nextWildBossAt = 0;
    var nextTowerAt = 0;
    var nextMythicAt = 0;
    var nextHuntAt = 0;
    var nextArtifactAt = 0;
    var nextArtifactMineAt = 0;
    var nextArtifactForgeAt = 0;
    var nextSoulCardAt = 0;
    var nextTwinTowerAt = 0;
    var nextLairBossAt = 0;
    var nextWarcraftAt = 0;
    var nextChestGrowthAt = Date.now() + 3000;
    var openListBlockedSince = 0;
    var openListRetryWear = false;
    var stallWarns = 0;
    addLog("开始自动推进主线任务", "success");
    while (running) {
      ensureRunning(token);
      var g = window.GameGlobalYDXZ;
      if (!g || !g.OpenBoxModel || !g.OpenBoxModel.info ||
        !g.OpenBoxModel.info.taskinfo) {
        await sleep(600);
        continue;
      }
      var now = Date.now();
      if (now >= nextPopupCloseAt) {
        closeStartupPopups();
        closeCardWarSettlementIfShown();
        nextPopupCloseAt = now + 2500;
      }
      triggerLv160MilestoneFlow(token, false);
      if (needsAutoChessPractice(g)) {
        startAutoChessPracticeTask(token);
        await sleep(400);
        continue;
      }
      var manualTask = currentMainTask();
      var manualCfg = null;
      try {
        manualCfg = manualTask && g.Config && g.Config.KnightsMainTaskConfig
          ? g.Config.KnightsMainTaskConfig[manualTask.id] : null;
      } catch (e) {}
      if (exitLoopSecretIfLeftover(manualTask, manualCfg, now)) {
        await sleep(300);
        continue;
      }
      if (Number(manualTask && manualTask.id) === 2701 && Number(manualTask.status) !== 10) {
        updateStarterProgress(manualTask);
        advanceMinionTutorial(token, now);
        await sleep(400);
        continue;
      }
      if ([2802, 2807].indexOf(Number(manualTask && manualTask.id)) >= 0 && Number(manualTask.status) !== 10) {
        updateStarterProgress(manualTask);
        if (Number(manualTask.id) === 2802 && !warlordPrep.optimized) {
          prepareWarlordConquest(now);
          await sleep(400);
          continue;
        }
        advanceConquestBattle(now);
        await sleep(400);
        continue;
      }
      if (Number(manualTask && manualTask.id) === 2803 && Number(manualTask.status) !== 10) {
        updateStarterProgress(manualTask);
        setStatus("正在执行主线：#2803 参与群雄逐鹿天梯并投降");
        advanceCardWarLadder(manualTask, now);
        await sleep(400);
        continue;
      }
      if (handleBattleLayers()) {
        await sleep(350);
        continue;
      }
      advanceLoopSecretTutorial(token);
      var task = currentMainTask();
      var guide = isTwinTowerTask(task, null) && guideSnapshot();
      var guideDriven = (!guide || Number(guide.id) !== 1057) && driveCurrentGuide(token);
      updateStarterProgress(task);
      if (!task) {
        if (now >= nextGuideStartAt) {
          try { g.OpenBoxModel.refreshTask(); } catch (e) {}
          nextGuideStartAt = now + 2000;
        }
        await sleep(500);
        continue;
      }
      var taskId = Number(task.id) || 0;
      var status = Number(task.status) || 0;
      var progress = Number(task.progress) || 0;
      if (taskId !== lastTaskId) {
        var hadPreviousTask = lastTaskId > 0;
        lastTaskId = taskId;
        lastStatus = status;
        lastProgress = progress;
        progressChangedAt = now;
        guideAttempts = {};
        addLog("当前主线：" + mainTaskSummary(task));
        setStatus("正在执行主线：" + mainTaskSummary(task));
        clickStrikes = {};
        if (hadPreviousTask) {
          triggerChestGrowthAsync(token, "任务完成");
          nextChestGrowthAt = Date.now() + 3000;
          // 切换主线任务时稍作缓冲并清理上一个玩法的残留浮层，防止页面未关完就跳转导致界面多重折叠
          if (Number(task.id) !== 2807 && Number(task.id) !== 2808) {
            closeStaleCardWarOverlayIfShown();
          }
          await sleep(750);
          ensureRunning(token);
        }
      }
      if (progress !== lastProgress || status !== lastStatus) {
        lastProgress = progress;
        lastStatus = status;
        progressChangedAt = now;
        stallWarns = 0;
        clickStrikes = {};
        setStatus("正在执行主线：" + mainTaskSummary(task));
      }
      if (status === 10) {
        if (isTwinTowerTask(task, null)) {
          var towerResult = twinTowerPanel("DefenceTowerBattleEndPanel");
          if (towerResult && towerResult.certainBtn && towerResult.certainBtn.visible !== false) {
            dispatchGameTap(towerResult.certainBtn);
          }
        }
        claimMainTask(task);
        await sleep(200);
        continue;
      }
      if (mainTaskChainComplete(task, g.OpenBoxModel.info.taskinfo.tasks)) {
        addLog("当前主线任务链已全部完成，自动唤起日常任务清单执行", "success");
        setStatus("起号完成：主线任务链已全部完成，正在执行日常任务", "success");
        updateStarterProgress(task);
        triggerLv160MilestoneFlow(token, true, task, null);
        return { complete: true };
      }
      var config = null;
      try {
        config = g.Config.KnightsMainTaskConfig[task.id] || null;
      } catch (e) {}
      if (mythicTaskState.drain) {
        if (now >= nextMythicAt) {
          startMythicTask(task, config, token);
          nextMythicAt = now + 3000;
        }
        if (mythicTaskState.drain) {
          await sleep(400);
          continue;
        }
      }
      if (now >= nextChestGrowthAt && !boxGrowthRunning) {
        triggerChestGrowthAsync(token, "定时检查");
        nextChestGrowthAt = Date.now() + 3000;
      }
      var battleTask = isStageTask(task, config) ||
        isArenaTask(task, config) || isWildBossTask(task, config);
      var fastMode = fastOpenEnabled();
      var parallelOpen = parallelChestEnabled();
      var openListNow = [];
      try {
        if (typeof g.OpenBoxModel.getOpenList === "function") {
          openListNow = g.OpenBoxModel.getOpenList() || [];
        }
      } catch (e) {}
      if (fastMode && openListNow.length > 0 && !battleTask &&
        !isEquipTask(task, config) &&
        !sellRequestRunning && !chestRequestRunning) {
        var quickSold = await autoSellOpenList(token, true, true);
        if (quickSold) {
          nextChestAt = 0;
          continue;
        }
      }
      if (openListNow.length > 0 && !battleTask && !isEquipTask(task, config)) {
        if (!openListBlockedSince) openListBlockedSince = now;
        if (now - openListBlockedSince > 6000 && !sellRequestRunning &&
          !keepEquipRunning && !chestRequestRunning) {
          openListBlockedSince = now;
          if (!openListRetryWear && !fastMode) {
            openListRetryWear = true;
            lockedEquipParts = {};
            try {
              await keepHighPowerEquipment(token);
            } catch (e) {}
            try {
              openListNow = g.OpenBoxModel.getOpenList() || [];
            } catch (e) {}
          }
          if (openListNow.length > 0) {
            var forcedSold = await autoSellOpenList(token, true);
            if (forcedSold) {
              nextChestAt = 0;
              await sleep(250);
              continue;
            }
          } else {
            openListRetryWear = false;
          }
        }
      } else {
        openListBlockedSince = 0;
        openListRetryWear = false;
      }
      if (chestNeedsAutoSell && !sellRequestRunning) {
        chestNeedsAutoSell = false;
        nextAutoSellAt = 0;
      }
      if (isLevelUpTask(task, config)) {
        triggerLv160MilestoneFlow(token, false, task, config);
        ensureFastChestForLevelTask(task, config, token);
        await sleep(500);
        continue;
      }
      if (isOpenBoxTask(task, config)) {
        if (now >= nextChestAt && !sellRequestRunning && !keepEquipRunning) {
          var obOpen = [];
          try { obOpen = (g.OpenBoxModel && typeof g.OpenBoxModel.getOpenList === "function" && g.OpenBoxModel.getOpenList()) || []; } catch (e) {}
          if (obOpen.length > 0) {
            try { await keepHighPowerEquipment(token); } catch (e) {}
            try { await autoSellOpenList(token, true); } catch (e) {}
          }
          if (!parallelOpen || (now - progressChangedAt > 5000)) {
            var mainChestStarted = openTaskChest(task, config, true, false);
            nextChestAt = now + (mainChestStarted ? 600 : 1500);
          } else {
            nextChestAt = now + 800;
          }
        }
        await sleep(300);
        continue;
      }
      if (isEquipTask(task, config) && now >= nextEquipAt) {
        var equippedSomething = await equipTaskItems(
          task, config, token
        );
        nextEquipAt = now + (equippedSomething ? 150 : 300);
        if (equippedSomething) {
          await sleep(80);
          continue;
        }
      }
      if (isSellEquipTask(task, config) &&
        !sellRequestRunning &&
        now >= nextSellAt) {
        var soldSomething = await sellTaskEquipment(
          task, config, token
        );
        nextSellAt = now + (soldSomething ? 200 : 350);
        if (soldSomething) {
          await sleep(80);
          continue;
        }
      }
      if (!isSellEquipTask(task, config) &&
        !isEquipTask(task, config) &&
        !fastMode &&
        now >= nextAutoSellAt) {
        var autoSold = await autoSellOpenList(token);
        nextAutoSellAt = now + (autoSold ? 250 : 600);
      }
      if (Number(config && config.type) === 114 || Number(task.id) === 2508) {
        startElementTrial(task);
        await sleep(400);
        continue;
      }
      if (Number(task.id) === 2805 || Number(config && config.type) === 161) {
        advanceWarlordUpgrade(now);
        await sleep(400);
        continue;
      }
      if (Number(task.id) === 2804 || Number(config && config.type) === 160) {
        advanceWarlordRecruit(now);
        await sleep(400);
        continue;
      }
      if (isLoopSecretTask(task, config)) {
        startLoopSecretTask(task, token);
        await sleep(400);
        continue;
      }
      if (isStageTask(task, config)) {
        if (!stageRequestRunning && now >= nextStageAt) {
          var stageStarted = startStageTask(task, config);
          nextStageAt = now + (stageStarted ? 4000 : 2500);
        }
        await sleep(350);
        continue;
      }
      if (isArenaTask(task, config)) {
        if (now >= nextArenaAt) {
          startArenaTask(task, config);
          nextArenaAt = now + 5000;
        }
        await sleep(350);
        continue;
      }
      if (isWildBossTask(task, config)) {
        if (now >= nextWildBossAt) {
          startWildBossTask(task, config);
          nextWildBossAt = now + 6000;
        }
        await sleep(400);
        continue;
      }
      if (isTowerTask(task, config)) {
        if (now >= nextTowerAt) {
          startTowerTask(task, config, token);
          nextTowerAt = now + 3000;
        }
        await sleep(400);
        continue;
      }
      if (isMythicTask(task, config)) {
        if (!mythicParallel.enabled) {
          autoStartMythicParallelIfPossible("符文任务");
        }
        if (!mythicParallel.enabled && now >= nextMythicAt) {
          startMythicTask(task, config, token);
          nextMythicAt = now + 3000;
        }
        await sleep(400);
        continue;
      }
      if (isHuntTask(task, config)) {
        if (now >= nextHuntAt) {
          startHuntTask(task, config, token);
          nextHuntAt = now + 3000;
        }
        await sleep(400);
        continue;
      }
      if (isArtifactTurntableTask(task, config)) {
        if (now >= nextArtifactAt) {
          startArtifactTurntableTask(task, config, token);
          nextArtifactAt = now + 150;
        }
        await sleep(100);
        continue;
      }
      if (isArtifactMineTask(task, config)) {
        if (now >= nextArtifactMineAt) {
          startArtifactMineTask(task, config, token);
          nextArtifactMineAt = now + 1000;
        }
        await sleep(250);
        continue;
      }
      if (isArtifactForgeTask(task, config)) {
        if (now >= nextArtifactForgeAt) {
          startArtifactForgeTask(task, config, token);
          nextArtifactForgeAt = now + 250;
        }
        await sleep(150);
        continue;
      }
      if (isTwinTowerTask(task, config)) {
        try {
          nextTwinTowerAt = startTwinTowerTask(task, now, nextTwinTowerAt);
        } catch (error) {
          addLog("双塔奇兵匹配处理异常：" + errorText(error), "warn");
          nextTwinTowerAt = now + 5000;
        }
        await sleep(400);
        continue;
      }
      var soulGrowthAction = soulCardGrowthAction(task, config);
      if (soulGrowthAction) {
        startSoulCardGrowthTask(task, soulGrowthAction, token);
        await sleep(400);
        continue;
      }
      if (isSoulCardInlayTask(task, config)) {
        if (now >= nextSoulCardAt) {
          startSoulCardInlayTask(task, config, token);
          nextSoulCardAt = now + 1500;
        }
        await sleep(400);
        continue;
      }
      if (isSoulCardSummonTask(task, config)) {
        if (now >= nextSoulCardAt) {
          startSoulCardSummonTask(task, config, token);
          nextSoulCardAt = now + 1500;
        }
        await sleep(400);
        continue;
      }
      if (isLairBossTask(task, config)) {
        if (now >= nextLairBossAt) {
          startLairBossTask(task, config, token);
          nextLairBossAt = now + 3000;
        }
        await sleep(400);
        continue;
      }
      if (isPartnerTrainTask(task, config)) {
        startPartnerTrainTask(task, config, token);
        await sleep(400);
        continue;
      }
      if (isPartnerOutboundTask(task, config)) {
        startPartnerOutboundTask(task, config, token);
        await sleep(400);
        continue;
      }
      if (isGrangeSowTask(task, config)) {
        startGrangeSowTask(task, config, token);
        await sleep(400);
        continue;
      }
      if (isWarcraftTask(task, config)) {
        if (now >= nextWarcraftAt) {
          var warcraftActed = startWarcraftTask(task, config, token);
          nextWarcraftAt = now + (warcraftActed ? 200 : 800);
        }
        await sleep(120);
        continue;
      }
      if (isManorCollectTask(task, config)) {
        startManorCollectTask(task, config, token);
        await sleep(600);
        continue;
      }
      if (isNeighborRefreshTask(task, config)) {
        startNeighborRefreshTask(task, config, token);
        await sleep(600);
        continue;
      }
      if (isManorUpgradeTask(task, config)) {
        startManorUpgradeTask(task, config, token);
        await sleep(600);
        continue;
      }
      if (isHorseExploreTask(task, config)) {
        startHorseExploreTask(task, config, token);
        await sleep(600);
        continue;
      }
      if (isHorseUpgradeTask(task, config)) {
        startHorseUpgradeTask(task, config, token);
        await sleep(600);
        continue;
      }
      if (isJewelTask(task, config)) {
        var jewelActed = startJewelTask(task, config, token);
        await sleep(jewelActed ? 900 : 600);
        continue;
      }
      if (!guideDriven && now >= nextGuideStartAt) {
        if (config && Number(config.guideIndex) > 0) {
          try {
            g.OpenBoxModel.guideTask(task.id);
            addLog("启动任务引导 " + config.guideIndex);
          } catch (e) {}
          nextGuideStartAt = now + 2200;
        } else if (now >= nextFallbackClickAt) {
          clickLikelyTaskButton();
          nextFallbackClickAt = now + 1200;
        }
      } else if (!guideDriven && now >= nextFallbackClickAt) {
        clickLikelyTaskButton();
        nextFallbackClickAt = now + 1600;
      }
      if (now - progressChangedAt > 30000) {
        stallWarns += 1;
        addLog("任务暂时没有进度变化，继续自动等待/重试：" +
          mainTaskSummary(task), "warn");
        progressChangedAt = now;
        if (stallWarns >= 2) {
          setStatus("主线长时间没有进度：" + mainTaskSummary(task) +
            "。脚本会持续重试，必要时请手动点一下游戏界面。", "warn");
        }
        try {
          clickTextButton(/^(采集|采集资源|前往|前往采集|立即前往|立即采集)$/);
        } catch (e) {}
      }
      await sleep(150);
    }
    return { complete: false };
  }

  async function runStarterWithThemeRetry(token) {
    for (var attempt = 1; attempt <= 21; attempt++) {
      ensureRunning(token);
      try { return await runStarter(token); }
      catch (error) {
        if ((error && error.code === "STARTER_STOPPED") || !/loginTheme/i.test(errorText(error))) throw error;
        if (attempt >= 21) {
          addLog("登录主题首次尝试及20次重试均未就绪，停止自动重试，请检查游戏加载状态", "error");
          throw error;
        }
        addLog("登录主题尚未就绪：" + errorText(error) + "；10秒后自动重试（" + attempt + "/20）", "warn");
        for (var remaining = 10; remaining > 0; remaining--) {
          ensureRunning(token);
          setStatus("登录界面加载中，" + remaining + "秒后重试（" + attempt + "/20，可点击停止）", "warn");
          await sleep(1000);
        }
        ensureRunning(token);
      }
    }
  }

  async function runStarter(token) {
    var accountInput = panel.querySelector("#ys_account");
    var passwordInput = panel.querySelector("#ys_password");
    var inviteInput = panel.querySelector("#ys_invite");
    var serverInput = panel.querySelector("#ys_server");
    var account = accountInput.value.trim();
    secretPassword = passwordInput.value;
    var inviteCode = inviteInput.value.trim();
    var targetServerZone = checkFleetZone(alreadyInGame()?null:serverInput&&serverInput.value);
    if (alreadyInGame()) {if(window.__YD_TAB_ACCOUNT__&&String(window.UserInfo?.openId||"")!==String(window.__YD_TAB_ACCOUNT__))throw Error("标签页账号不符，暂停执行，请切回独立窗口");
      setStatus("检测到当前账号已经登录，跳过注册和登录流程", "success");
      addLog("检测到当前账号已经登录，直接使用当前角色", "success");
      closeStartupPopups();
      await waitMainScene(token, targetServerZone);
    } else {
      if (account.length < 6) throw new Error("账号至少需要 6 位");
      if (secretPassword.length < 6) throw new Error("密码至少需要 6 位");
      setStatus("开始起号：" + maskAccount(account) +
        (targetServerZone > 0 ? "（" + targetServerZone + "区）" : "") +
        (inviteCode ? "，已填写邀请码" : ""));
      addLog("开始注册/登录账号 " + maskAccount(account) +
        (targetServerZone > 0 ? "，目标区服：" + targetServerZone + "区" : ""));
      var loginErr = null;
      for (var loginTry = 1; loginTry <= 8; loginTry++) {
        ensureRunning(token);
        try {
          await registerAndLogin(
            account,
            secretPassword,
            inviteCode,
            true,
            token
          );
          loginErr = null;
          break;
        } catch (err) {
          if (err && err.code === "STARTER_STOPPED") throw err;
          loginErr = err;
          var em = errorText(err);
          // loginTheme 由起号入口统一等待10秒重试，覆盖登录流程外抛出的同类异常。
          if (/loginTheme/i.test(em)) throw err;
          if (/Cannot read properties of undefined|not defined|未就绪/i.test(em) && loginTry < 8) {
            addLog("游戏登录界面尚未初始化完成（" + em + "），2 秒后自动重试（" + loginTry + "/8）", "warn");
            setStatus("等待游戏登录界面加载（重试 " + loginTry + "/8）...", "warn");
            await sleep(2000);
            continue;
          }
          throw err;
        }
      }
      if (loginErr) throw loginErr;
      addLog("登录成功，等待选区并进入游戏主城", "success");
      await waitMainScene(token, targetServerZone);
    }
    closeStartupPopups();
    addLog("已进入游戏主城", "success");
    if(loadDailySelection().daily_chest_exchange){
      try{await trackedDaily("daily_chest_exchange",window.GameGlobalYDXZ,token,runDailyChestConversion)}
      catch(e){addLog("一键开箱："+errorText(e),"warn")}
      ensureRunning(token);
    }
    var redeemActorId = "";
    try {
      redeemActorId = String(
        (window.GameGlobalYDXZ && window.GameGlobalYDXZ.actorModel &&
          window.GameGlobalYDXZ.actorModel.actorID) || ""
      );
    } catch (e) {}
    var redeemSig = REDEEM_CODES.map(function (x) { return x.code; }).join(",");
    var redeemKey = redeemActorId ? "yd_starter_redeemed_v1_" + redeemActorId : "";
    var alreadyRedeemed = false;
    if (redeemKey && !lastAuthWasNewRegister) {
      try {
        alreadyRedeemed = window.localStorage.getItem(redeemKey) === redeemSig;
      } catch (e) {}
    }
    var redeemResult = alreadyRedeemed
      ? { skipped: true, reason: "already", success: 0, failed: 0 }
      : await redeemCodes(token);
    lastAuthWasNewRegister = false;
    if (redeemResult.skipped) {
      addParallelLog(
        "redeem",
        redeemResult.reason === "already"
          ? "本角色已领取过当前全部兑换码，已跳过"
          : "兑换码接口尚未加载，本次已跳过",
        "info"
      );
    } else {
      if (redeemKey && !redeemStopped) {
        try { window.localStorage.setItem(redeemKey, redeemSig); } catch (e) {}
      }
      addParallelLog(
        "redeem",
        "兑换码处理完成：成功 " + redeemResult.success +
          "，失败/已领取 " + redeemResult.failed,
        redeemResult.success > 0 ? "success" : "warn"
      );
    }
    for(const [label,task] of [["邮件",claimAllMails]]){
      ensureRunning(token);
      try{await trackedDaily("claim_mails",window.GameGlobalYDXZ,token,task);}catch(e){addLog(label+"："+errorText(e),"warn");}
    }
    ensureRunning(token);
    saveResume({main:true,handled:dailyBatchState.running});
    triggerChestGrowthAsync(token, "兑换码领取后");
    autoStartMythicParallelIfPossible("启动探测");
    startParallelChestLoop(token);
    startParallelWarlordLoop(token);
    setStatus("账号已进入游戏，正在自动推进主线任务...");
    var taskResult = await runMainTaskAutomation(token);
    if (taskResult.complete && parallelChestEnabled() && running &&
      token === runToken) {
      addLog("主线任务链已完成，开箱并行继续运行（点“停止起号”结束）",
        "success");
      setStatus("起号完成：主线已完成，并行开箱继续中...", "success");
      while (running && token === runToken && parallelChestEnabled()) {
        await sleep(1000);
      }
      if (running && token === runToken) {
        addLog("开箱并行开关已关闭，本轮自动结束", "warn");
      }
    }
    var taskText = mainTaskText();
    if (taskResult.complete) {
      setStatus("起号完成：主线任务链已全部完成。", "success");
      addLog("起号结束：" + taskText, "success");
    } else {
      setStatus("已停止" + (stopReason ? "：" + stopReason : "") +
        "。" + taskText, "warn");
      addLog("起号已停止" + (stopReason ? "（" + stopReason + "）" : "") +
        "：" + taskText, "warn");
    }
  }

  function resetStartButton() {
    if (!startButton) return;
    startButton.textContent = "开始起号";
    startButton.style.background = "#28653e";
    startButton.style.borderColor = "#8ecf9b";
  }

  function openPanel() {
    try{checkFleetZone()}catch(e){window.alert(zoneDeniedText);return}
    if(islandOnlyMode)return;
    if (panel) {
      panel.style.display = "block";
      repaintPanels(panel);
      return;
    }
    panel = document.createElement("div");
    panel.id = "yd_starter_panel";
    panel.style.cssText =
      "position:fixed;top:62px;right:14px;z-index:2147483600;" +
      "width:min(620px,calc(100vw - 18px));max-height:90vh;overflow:auto;" +
      "box-sizing:border-box;padding:13px;border:2px solid #d7b46a;" +
      "border-radius:12px;background:rgba(17,26,21,.995);color:#e8e1d0;" +
      "font:13px/1.45 sans-serif;box-shadow:0 10px 36px #000c";
    panel.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center'>" +
        "<div><b style='font-size:18px;color:#ffe6a8'>自动起号控制台</b>" +
          "<div id='ys_version' style='font-size:10px;color:#9b9f91;" +
          "margin-top:2px'>版本读取中...</div></div>" +
        "<div style='display:flex;gap:6px;align-items:center'>" +
          "<button id='ys_min' type='button' style='padding:5px 9px'>最小化</button>" +
          "<button id='ys_close' type='button' style='padding:5px 9px'>关闭</button>" +
        "</div>" +
      "</div>" +
      "<div style='font-size:11px;color:#aeb9aa;margin:7px 0 10px'>" +
        "填写账号、密码和邀请码后只点一次“开始起号”。之后自动完成注册/登录、" +
        "兑换码、主线引导、任务奖励、阶段战斗和弹窗处理。" +
        "账号信息只保存在当前页面内存；密码不入日志、不写 localStorage。" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:74px 1fr;gap:8px;" +
      "padding:9px;border:1px solid #40584a;border-radius:8px;background:#18261c'>" +
        "<span>账号</span><input id='ys_account' autocomplete='off' value='2043037861' " +
        "style='padding:7px;background:#101710;color:#fff;border:1px solid #587064;border-radius:6px'>" +
        "<span>密码</span><input id='ys_password' type='password' value='123456' " +
        "autocomplete='new-password' style='padding:7px;background:#101710;color:#fff;" +
        "border:1px solid #587064;border-radius:6px'>" +
        "<span>邀请码</span><input id='ys_invite' autocomplete='off' value='w888' " +
        "style='padding:7px;background:#101710;color:#fff;border:1px solid #587064;border-radius:6px'>" +
        "<span>选区</span><div style='display:flex;gap:6px;align-items:center'>" +
        "<select id='ys_server' style='flex:1;padding:7px;background:#101710;color:#fff;" +
        "border:1px solid #587064;border-radius:6px'></select>" +
        "<span id='ys_server_count' style='font-size:11px;color:#9fb3a7;white-space:nowrap'>共 17 区</span>" +
        "<button id='ys_server_refresh' type='button' style='padding:6px 8px;border:1px solid #587064;" +
        "border-radius:6px;background:#24382c;color:#dff7ef;font-size:11px;cursor:pointer'>刷新</button>" +
        "</div>" +
      "</div>" +
      "<input id='ys_fast_open' type='checkbox' " + (recruitPowerCaps.fastChest ? "checked" : "") + " style='display:none'>" +
      "<input id='ys_parallel_open' type='checkbox' checked style='display:none'>" +
      "<div id='ys_starter_cfg_card' style='margin:9px 0;padding:9px;border:1px solid #40584a;" +
      "border-radius:8px;background:#18261c'>" +
        "<div style='margin-bottom:8px;color:#ffe6a8;font-weight:bold'>" +
        "起号配置</div>" +
        "<div style='display:flex;flex-wrap:wrap;gap:14px;color:#cfd8ca;" +
        "font-size:11px'>" +
          "<label><input id='ys_buy_gold' type='checkbox' checked> 金币不足自动购买（每轮10万钻石）</label>" +
          "<label><input id='ys_buy_speed' type='checkbox' checked> 加速券不足自动购买（每轮15万钻石）</label>" +
        "</div>" +
      "</div>" +
      "<div style='margin:9px 0;padding:9px;border:1px solid #40584a;" +
      "border-radius:8px;background:#18261c'>" +
        "<div style='margin-bottom:8px;color:#ffe6a8;font-weight:bold'>" +
        "并行功能</div>" +
        "<div style='display:flex;flex-wrap:wrap;gap:9px'>" +
          "<button id='ys_redeem_action' type='button' style='padding:7px 11px;" +
          "border:1px solid #718277;border-radius:6px;background:#303a32;" +
          "color:#dff7ef;font:bold 12px sans-serif'>自动领取兑换码</button>" +
          "<button id='ys_fast_toggle' type='button' style='padding:7px 11px;" +
          "border:1px solid #63c6d8;border-radius:6px;background:#245d67;" +
          "color:#dff7ef;font:bold 12px sans-serif'>极速开箱：关闭</button>" +
          "<button id='ys_parallel_toggle' type='button' style='padding:7px 11px;" +
          "border:1px solid #63c6d8;border-radius:6px;background:#245d67;" +
          "color:#dff7ef;font:bold 12px sans-serif'>自动开箱：开启</button>" +
          "<button id='ys_speed_toggle' type='button' style='padding:7px 11px;" +
          "border:1px solid #d7b46a;border-radius:6px;background:#493d20;" +
          "color:#ffe6a8;font:bold 12px sans-serif'>开箱倍速：5x</button>" +
          "<button id='ys_discount_toggle' type='button' style='padding:7px 11px;border:1px solid #718277;border-radius:6px;background:#303a32;color:#dff7ef;font:bold 12px sans-serif'>折扣商店：关闭</button>" +
          "<button id='ys_lv160_run' type='button' style='padding:7px 11px;" +
          "border:1px solid #d7b46a;border-radius:6px;background:#59391e;" +
          "color:#ffe6a8;font:bold 12px sans-serif'>日常任务清单与批量执行</button>" +
          "<button id='ys_bg_keepalive_toggle' type='button' style='padding:7px 11px;" +
          "border:1px solid #6bd89b;border-radius:6px;background:#1f5234;" +
          "color:#dff7ea;font:bold 12px sans-serif'>后台保活：开启</button>" +
          "<button id='ys_fleet_console_btn' type='button' style='padding:7px 11px;" +
          "border:1px solid #7ab6ff;border-radius:6px;background:#1d3b66;" +
          "color:#e3f0ff;font:bold 12px sans-serif'>多号总控台 (1在线)</button>" +
        "</div>" +
        "<div style='margin-top:8px;color:#cfd8ca;font-size:11px'>折扣商店购买：<label><input id='ys_discount_gem' type='checkbox' checked> 宝石券</label> <label><input id='ys_discount_rune' type='checkbox' checked> 符文石</label>（刷新耗钻，钻石不足自动停）</div>" +
        "<div id='ys_discount_stats' style='margin-top:6px;color:#9fd8ff;font-size:11px'></div>" +
        "<div style='margin-top:8px;color:#8f9b8d;font-size:11px'>" +
        "这里的按钮可单独启动或关闭并行任务；" +
        "兑换码点击后会打开独立领取窗口并输出明细日志。" +
        "</div>" +
      "</div>" +
      "<div id='ys_progress' style='display:flex;flex-wrap:wrap;gap:8px 18px;" +
      "margin:9px 0;padding:8px 10px;border:1px solid #40584a;border-radius:8px;" +
      "background:#152219;color:#9fb3a7;font-size:12px'>等待开始</div>" +
      "<div id='ys_log' style='height:190px;overflow:auto;margin:9px 0;padding:8px;" +
      "box-sizing:border-box;border:1px solid #354231;border-radius:7px;" +
      "background:#0d140f;color:#a9c6d9;font:11px/1.45 monospace'>" +
        "起号日志将在这里显示</div>" +
      "<div id='ys_status' style='margin:9px 0;padding:8px;border:1px solid #354231;" +
      "border-radius:7px;background:#1b281d;color:#9fd8ff;min-height:54px'>" +
      "等待填写账号信息</div>" +
      "<button id='ys_start' type='button' style='display:block;width:100%;padding:11px;" +
      "border:1px solid #8ecf9b;border-radius:8px;background:#28653e;" +
      "color:#eaffed;font:bold 15px sans-serif'>开始起号</button>" +
      "<div style='margin-top:8px;color:#8f9b8d;font-size:11px'>" +
      "起号过程中再次点击按钮即可停止；日常功能与起号控制台互不影响。</div>";
    document.body.appendChild(panel);
    statusEl = panel.querySelector("#ys_status");
    startButton = panel.querySelector("#ys_start");
    logEl = panel.querySelector("#ys_log");
    progressEl = panel.querySelector("#ys_progress");
    var versionEl = panel.querySelector("#ys_version");
    versionEl.textContent = starterVersionText();
    logLines = [];
    logEl.innerHTML = "";
    if(fleetLite){logEl.style.display="none";lastLiteError="";}
    addLog("加载成功｜" + starterVersionText(), "success");
    updateFeatureButtons();
    syncChestMaxOptionVisibility();
    var passwordInput = panel.querySelector("#ys_password");
    var inviteInput = panel.querySelector("#ys_invite");
    populateServerSelect([], DEFAULT_SERVER_ZONE);
    refreshServerSelectOptions(true);
    var serverRefreshBtn = panel.querySelector("#ys_server_refresh");
    if (serverRefreshBtn) {
      serverRefreshBtn.onclick = function () {
        refreshServerSelectOptions(false);
      };
    }
    panel.querySelector("#ys_redeem_action").onclick =
      runRedeemIndependent;
    panel.querySelector("#ys_fast_toggle").onclick =
      toggleFastOpenButton;
    panel.querySelector("#ys_parallel_toggle").onclick =
      toggleParallelOpenButton;
    panel.querySelector("#ys_speed_toggle").onclick =
      cycleChestSpeedButton;
    panel.querySelector("#ys_discount_toggle").onclick = toggleDiscountShop;
    panel.querySelector("#ys_discount_gem").checked = discountShop.gem;
    panel.querySelector("#ys_discount_rune").checked = discountShop.rune;
    panel.querySelector("#ys_discount_gem").onchange = function () { discountShop.gem = this.checked; };
    panel.querySelector("#ys_discount_rune").onchange = function () { discountShop.rune = this.checked; };
    updateDiscountShopButton();
    var lv160Btn = panel.querySelector("#ys_lv160_run");
    if (lv160Btn) {
      lv160Btn.onclick = function(){
        openDailyTasksPanel();
        var daily=dailyBatchState.panel;
        if(!daily||islandOnlyMode)return;
        if(daily.classList.contains("yd-compact-panel"))daily.querySelector("#ys_daily_min").click();
        daily.scrollTop=0;
      };
    }
    attachPanelMinimize(panel, panel.querySelector("#ys_min"), {
      minWidth: "260px",
      headerMarginBottom: "0px"
    });
    var bgKeepBtn = panel.querySelector("#ys_bg_keepalive_toggle");
    function refreshBgKeepBtn() {
      if (!bgKeepBtn) return;
      if (bgKeepAlive.enabled) {
        bgKeepBtn.textContent = bgKeepAlive.workerOk ? "后台保活：开启(Worker)" : "后台保活：开启";
        bgKeepBtn.style.background = "#1f5234";
        bgKeepBtn.style.borderColor = "#6bd89b";
      } else {
        bgKeepBtn.textContent = "后台保活：关闭";
        bgKeepBtn.style.background = "#303a32";
        bgKeepBtn.style.borderColor = "#718277";
      }
    }
    if (bgKeepBtn) {
      refreshBgKeepBtn();
      bgKeepBtn.onclick = function () {
        bgKeepAlive.enabled = !bgKeepAlive.enabled;
        if (bgKeepAlive.enabled) {
          initBgKeepAliveWorker();
          startBgEgretPump();
        }
        refreshBgKeepBtn();
        addLog("后台标签页保活防节流已" + (bgKeepAlive.enabled ? "开启" : "关闭"), bgKeepAlive.enabled ? "success" : "warn");
      };
    }
    var fleetBtn = panel.querySelector("#ys_fleet_console_btn");
    if (fleetBtn) {
      fleetBtn.onclick = openFleetConsole;
      updateFleetOnlineBadge();
    }
    startButton.onclick = async function () {
      if(islandOnlyMode){setStatus("纯海岛模式中，请先在总控台关闭纯海岛模式","warn");return;}
      if(specialistState&&specialistState.running){addLog("请先停止专项强化，再启动主线","warn");return;}
      if (running) {
        if (Date.now() - runStartedAt < 1500) {
          addLog("刚点击开始，本次点击已忽略（防止误触停止）", "warn");
          return;
        }
        stopReason = "用户点击停止";
        saveResume({main:false});
        runToken++;
        running = false;
        setStatus("正在停止，请稍候...", "warn");
        startButton.textContent = "正在停止...";
        startButton.style.background = "#4a3a2a";
        startButton.style.borderColor = "#c9b08a";
        addLog("用户停止起号", "warn");
        return;
      }
      if (runSettling) {
        addLog("上一轮还在收尾，请稍后再点", "warn");
        return;
      }
      var accountInput = panel.querySelector("#ys_account");
      if (!alreadyInGame() &&
        (!accountInput.value.trim() || !passwordInput.value)) {
        setStatus("请先填写账号和密码", "error");
        return;
      }
      running = true;
      runSettling = true;
      runStartedAt = Date.now();
      stopReason = "";
      var token = ++runToken;
      startButton.textContent = "停止起号";
      startButton.style.background = "#752f29";
      startButton.style.borderColor = "#e07368";
      var hadError = false;
      try {
        if(resumeMain){
          const prior=readResume();
          resumedToken=prior?.handled||prior?.daily?token:-1;
          startParallelChestLoop(token);
          startParallelWarlordLoop(token);
          const result=await runMainTaskAutomation(token);
          if(result.complete)setStatus("主线已完成，重连后继续并行任务","success");
          while(result.complete&&running&&token===runToken&&parallelChestEnabled())await sleep(1000);
        }else await runStarterWithThemeRetry(token);
      } catch (error) {
        hadError = true;
        if (error && error.code === "STARTER_STOPPED") {
          setStatus("已停止" + (stopReason ? "：" + stopReason : ""), "warn");
          addLog("起号任务已停止" +
            (stopReason ? "（" + stopReason + "）" : ""), "warn");
        } else {
          setStatus("起号停止：" + errorText(error), "error");
          addLog("起号出错：" + errorText(error), "error");
          if(!fleetLite)window.console.error("[YDStarter]", error);
        }
      } finally {
        if(token===runToken)saveResume({main:false});
        if (token === runToken) runToken++;
        running = false;
        runSettling = false;
        secretPassword = "";
        if (!hadError) {
          passwordInput.value = "";
          inviteInput.value = "";
        }
        resetStartButton();
      }
    };

    panel.querySelector("#ys_close").onclick = function () {
      stopReason = "面板已关闭";
        saveResume({main:false});
      runToken++;
      running = false;
      stopParallelChestLoop();
      stopMythicParallelLoop();
      if (discountShop.enabled) stopDiscountShop("面板已关闭");
      redeemRunToken += 1;
      redeemIndependentRunning = false;
      redeemStopped = true;
      secretPassword = "";
      passwordInput.value = "";
      inviteInput.value = "";
      panel.remove();
      panel = null;
      statusEl = null;
      startButton = null;
      logEl = null;
      progressEl = null;
    };
  }

  // ===== 多标签页「起号总控台」（BroadcastChannel 同源实时互联 + 远程控制 + 日志查看） =====
  var FLEET_CHANNEL_NAME = "yd_starter_fleet_v1";
  var FLEET_TAB_ID = "tab_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  var fleetState = {
    channel: null,
    peers: {},
    selectedLogTabId: FLEET_TAB_ID,
    hbTimer: null,
    uiTimer: null
  };

  function calcAttrMapPower(g, attrMap) {
    if (!attrMap || typeof attrMap !== "object") return 0;
    try {
      if (window.AttrPowerUtil && typeof window.AttrPowerUtil.calPowerByAttrMap === "function") {
        var p0 = Number(window.AttrPowerUtil.calPowerByAttrMap(attrMap));
        if (Number.isFinite(p0) && p0 > 0) return Math.floor(p0);
      }
      var jt = resolveGameBinding("Jt");
      if (jt && typeof jt.calPowerByAttrMap === "function") {
        var p = Number(jt.calPowerByAttrMap(attrMap));
        if (Number.isFinite(p) && p > 0) return Math.floor(p);
      }
    } catch (e) {}
    var attrCfg = (g && g.Config && g.Config.KnightsAttributeConfig) || {};
    var sum = 0;
    Object.keys(attrMap).forEach(function (k) {
      var v = Number(attrMap[k] || 0);
      if (!v) return;
      var row = attrCfg[k];
      var w = Number(row && (row.power || row.fightPower || row.weight) || 0);
      if (w > 0) sum += v * w;
    });
    return Math.floor(sum);
  }

  function calcAttrListPower(g, arr) {
    if (!Array.isArray(arr) || !arr.length) return 0;
    var map = {};
    arr.forEach(function (a) {
      if (!a) return;
      var t = Number(a.type || a.id || a.attrType || 0);
      var v = Number(a.value || a.val || a.num || 0);
      if (t > 0 && v) map[t] = (map[t] || 0) + v;
    });
    return calcAttrMapPower(g, map);
  }

  function collectAccountDetailedMetrics(g) {
    var out = {
      power: 0,
      warlordPower: 0,
      warlordCount: "",
      rarityPower: 0,
      rarityCount: "",
      petMain: "",
      petAssists: "",
      partnerMain: "",
      partnerAssists: "",
      einherjarText: "",
      diamonds: 0,
      voucher: 0,
      chests: 0,
      yufu: 0,
      superOre: 0,
      hpRuneLv: 0,
      supremeCnt: 0,
      minRefineStar: 0,
      trialStage: "",
      dailyErrorCount: 0,
      lastErrorText: ""
    };
    if (!g) return out;
    var ob = g.OpenBoxModel;
    // 1. 总战力
    try {
      if (ob) {
        out.power = Number(ob._serverPower) || Number(ob.SelfPowerCache) || Number(ob.attrCachePower) ||
          Number(ob.info && ob.info.power) || 0;
      }
      if (!out.power) {
        var jt = resolveGameBinding("Jt");
        if (jt && typeof jt.getSelfPower === "function") out.power = Number(jt.getSelfPower()) || 0;
      }
    } catch (e) {}

    // 2. 群雄战力
    try {
      var wm = g.WarlordModel;
      if (wm) {
        if (typeof wm.getAllWarlordAttrMap === "function") {
          out.warlordPower = calcAttrMapPower(g, wm.getAllWarlordAttrMap());
        } else if (typeof wm.getAllWarlordAttrsArray === "function") {
          out.warlordPower = calcAttrListPower(g, wm.getAllWarlordAttrsArray());
        }
        if (typeof wm.getWarlordList === "function") {
          var wList = wm.getWarlordList() || [];
          var wAct = wList.filter(function (w) { return w && Number(w.uid) > 0; }).length;
          out.warlordCount = wAct + "/" + wList.length;
        }
      }
    } catch (e) {}

    // 3. 秘宝战力（优先用 window.RarityUtil.getMyRarityTotalAttrMap / getMyTotalAttrs + window.AttrPowerUtil）
    try {
      var ru = window.RarityUtil || resolveGameBinding("RarityUtil");
      if (ru) {
        if (typeof ru.getMyRarityTotalAttrMap === "function") {
          var rMap0 = ru.getMyRarityTotalAttrMap();
          if (rMap0 && typeof rMap0 === "object") out.rarityPower = calcAttrMapPower(g, rMap0);
        }
        if (!out.rarityPower && typeof ru.getMyTotalAttrs === "function") {
          var rArr0 = ru.getMyTotalAttrs();
          if (Array.isArray(rArr0) && rArr0.length) {
            if (window.AttrPowerUtil && typeof window.AttrPowerUtil.calPowerByAttr === "function") {
              out.rarityPower = Math.floor(Number(window.AttrPowerUtil.calPowerByAttr(rArr0)) || 0);
            } else {
              out.rarityPower = calcAttrListPower(g, rArr0);
            }
          }
        }
      }
      var rm = g.RarityModel;
      if (rm && rm.rarityDataMap) {
        var rVals = Object.keys(rm.rarityDataMap).map(function (k) { return rm.rarityDataMap[k]; }).filter(Boolean);
        var rActList = rVals.filter(function (r) { return r && (r.isActive || Number(r.lv || r.level || 0) > 0 || Number(r.uid || 0) > 0); });
        out.rarityCount = rActList.length + "/" + rVals.length;
      }
    } catch (e) {}

    // 4. 魔兽（出战 + 助战 属性/强化/等级；注意 petAssistList 存的是 uid 数字数组）
    try {
      var petM = g.PetModel;
      if (petM) {
        var petAll = Array.isArray(petM.petList) ? petM.petList : [];
        var findPetByUid = function (u) {
          var nu = Number(u || 0);
          if (!nu) return null;
          for (var pi = 0; pi < petAll.length; pi++) {
            if (petAll[pi] && Number(petAll[pi].uid) === nu) return petAll[pi];
          }
          return null;
        };
        var fmtPet = function (p) {
          if (!p) return "";
          var nm = getPetDisplayName(g, p);
          var enh = Number(p.enhanceLv || 0);
          var lv = Number(p.lv || p.level || 1);
          var pwr = 0;
          try {
            if (typeof petM.getPetAttr === "function") pwr = calcAttrMapPower(g, petM.getPetAttr(p));
          } catch (e) {}
          return nm + "+" + enh + " Lv." + lv + (pwr > 0 ? ("(" + (pwr >= 10000 ? (pwr / 10000).toFixed(1) + "万" : pwr) + ")") : "");
        };
        var mainPet = petM.petSlot && Number(petM.petSlot.uid) > 0 ? (findPetByUid(petM.petSlot.uid) || petM.petSlot) : null;
        out.petMain = mainPet ? fmtPet(mainPet) : "无";
        var assArr = [];
        if (Array.isArray(petM.petAssistList)) {
          petM.petAssistList.forEach(function (x) {
            var pObj = (x && typeof x === "object" && Number(x.uid) > 0) ? (findPetByUid(x.uid) || x) : findPetByUid(x);
            if (pObj) assArr.push(pObj);
          });
        }
        out.petAssists = assArr.length ? assArr.map(fmtPet).join(" / ") : "无";
      }
    } catch (e) {}

    // 5. 战宠（出战 + 助战 品阶 + 等级）
    try {
      var partM = g.PartnerModel;
      var pCfg = (g.Config && g.Config.PartnerConfig) || {};
      if (partM && typeof partM.getOutboundDatas === "function") {
        var obMap = partM.getOutboundDatas() || {};
        var typeNames = { 1: "猪", 2: "兔", 3: "狗", 4: "猫" };
        var qNames = { 3: "蓝", 4: "紫", 5: "黄", 6: "橙", 7: "红", 8: "神赐", 9: "璀璨" };
        var fmtPartner = function (p) {
          if (!p) return "";
          var c = pCfg[p.id] || {};
          var sp = typeNames[Number(c.type)] || ("宠" + (c.type || 0));
          var qt = qNames[Number(c.quality || 0)] || ("Q" + (c.quality || 0));
          var st = Number(c.star || 0) + "星";
          var ly = Number(p.elementLayer || 0) > 0 ? ("-" + p.elementLayer + "层") : "";
          return sp + "·" + qt + st + ly + " Lv." + Number(p.lv || 1);
        };
        out.partnerMain = obMap[0] ? fmtPartner(obMap[0]) : "无";
        var pAss = [];
        for (var pos = 1; pos <= 3; pos++) {
          if (obMap[pos]) pAss.push(fmtPartner(obMap[pos]));
        }
        out.partnerAssists = pAss.length ? pAss.join(" / ") : "无";
      }
    } catch (e) {}

    // 6. 战魂（品阶 + 红星/彩星个数）
    try {
      var em = g.EinherjarModel;
      var heroMap = em && em.einherjarInfo && em.einherjarInfo.heroList;
      if (heroMap) {
        var heroes = Object.values(heroMap).filter(Boolean);
        var eQNames = { 3: "蓝", 4: "紫", 5: "黄", 6: "橙", 7: "红", 8: "超凡", 9: "璀璨" };
        if (heroes.length) {
          heroes.sort(function (a, b) {
            var ea = (a.isEquip || a.isBattle || Number(a.uid) === Number(em.einherjarInfo.equipUid)) ? 1 : 0;
            var eb = (b.isEquip || b.isBattle || Number(b.uid) === Number(em.einherjarInfo.equipUid)) ? 1 : 0;
            if (ea !== eb) return eb - ea;
            var qa = Number(a.quality || (g.Config.EinherjarConfig && g.Config.EinherjarConfig[a.id] && g.Config.EinherjarConfig[a.id].quality) || 0);
            var qb = Number(b.quality || (g.Config.EinherjarConfig && g.Config.EinherjarConfig[b.id] && g.Config.EinherjarConfig[b.id].quality) || 0);
            return qb - qa;
          });
          var topH = heroes[0];
          var hq = Number(topH.quality || (g.Config.EinherjarConfig && g.Config.EinherjarConfig[topH.id] && g.Config.EinherjarConfig[topH.id].quality) || 0);
          var attrs = Array.isArray(topH.attrLocal) ? topH.attrLocal : [];
          var redCnt = 0, colorCnt = 0;
          attrs.forEach(function (a) {
            var sl = Number(a && a.starLv || 0);
            if (sl >= 8) colorCnt++;
            else if (sl === 7) redCnt++;
          });
          out.einherjarText = (eQNames[hq] || ("Q" + hq)) + " · 彩" + colorCnt + " 红" + redCnt + " (" + attrs.length + "条)";
        } else {
          out.einherjarText = "未解锁";
        }
      }
    } catch (e) {}

    // 7. 扩展详细信息：核心资源（钻/代金/宝箱/玉符/极品矿/血符）、装备毕业度（至尊件数/精炼最低星）、试炼关卡、日常异常数
    try {
      if (ob) {
        out.diamonds = Number(ob.getItemCountById(10300000)) || 0;
        out.chests = Number(ob.getItemCountById(10400000)) || 0;
        out.yufu = Number(ob.getItemCountById(15500002)) || 0;
        out.superOre = Number(ob.getItemCountById(304000002)) || 0;
        // 代金券优先读 UserInfo / OpenBoxModel 常见字段或道具 10300001
        out.voucher = Number(ob.getItemCountById(10300001)) ||
          Number(window.UserInfo && (window.UserInfo.voucher || window.UserInfo.Voucher || window.UserInfo.coupon)) || 0;
        var supN = 0;
        var minRef = 9999;
        var hasRef = false;
        var icMap = (g.Config && g.Config.KnightsItemConfig) || {};
        for (var pt = 1; pt <= 12; pt++) {
          var eq = typeof ob.getEquipByPart === "function" ? ob.getEquipByPart(pt) : null;
          if (!eq) continue;
          var q = Number((icMap[eq.id] && icMap[eq.id].quality) || eq.quality || 0);
          if (q >= 10) supN++;
          const stars=g.EquipModel?.getLvBySlot?.(pt);
          if(Number.isSafeInteger(stars)&&stars>=0){hasRef=true;minRef=Math.min(minRef,stars)}
        }
        out.supremeCnt = supN;
        out.minRefineStar = hasRef ? minRef : 0;
      }
    } catch (e) {}
    try {
      if (typeof getHpRuneLevel === "function") out.hpRuneLv = Number(getHpRuneLevel(g)) || 0;
    } catch (e) {}
    try {
      var tm = g.TowerModel || g.TrialTowerModel || (g.OpenBoxModel && g.OpenBoxModel.info && g.OpenBoxModel.info.tower);
      if (tm) {
        var stage = Number(tm.curStage || tm.stage || tm.maxStage || tm.towerLv || 0);
        if (stage > 0) {
          var ch = Math.floor((stage - 1) / 15) + 1;
          var st = ((stage - 1) % 15) + 1;
          out.trialStage = ch + "-" + st;
        }
      }
    } catch (e) {}
    try {
      var errs = (dailyBatchState && Array.isArray(dailyBatchState.errorLogs)) ? dailyBatchState.errorLogs : [];
      out.dailyErrorCount = errs.length;
      if (errs.length) {
        var lastE = errs[errs.length - 1];
        out.lastErrorText = (lastE && lastE.text) ? String(lastE.text) : "";
      }
    } catch (e) {}

    return out;
  }

  var fleetVoucherCache = {owner:"",balance:null,updatedAt:0,nextAt:0,pending:false,version:0};
  function fleetVoucherOwner() {
    var u=window.UserInfo;
    return u&&(typeof u.openId==="string"||typeof u.openId==="number")&&(typeof u.ServerID==="string"||typeof u.ServerID==="number")&&u.openId&&u.ServerID?JSON.stringify([String(u.openId),String(u.ServerID)]):"";
  }
  function refreshFleetVoucherBalance() {
    var owner=fleetVoucherOwner(),now=Date.now();
    if(fleetVoucherCache.owner!==owner)fleetVoucherCache={owner:owner,balance:null,updatedAt:0,nextAt:0,pending:false,version:0};
    var state=fleetVoucherCache;
    if(!owner||!window.VOUCHER_API||state.pending||now<state.nextAt)return;
    state.pending=true;state.nextAt=now+15000;
    var version=state.version,controller=window.AbortController?new window.AbortController():null,request={};state.request=request;
    var timeout=setTimeout(function(){if(controller)controller.abort();if(state.request===request){state.version++;state.pending=false;state.request=null;}},10000);
    var u=window.UserInfo;
    window.fetch(window.VOUCHER_API,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"query",key:window.VOUCHER_KEY||"",username:u.openId,serverId:u.ServerID}),signal:controller?controller.signal:undefined})
      .then(function(r){if(!r.ok)throw new Error("balance query failed");return r.json();})
      .then(function(r){
        if(fleetVoucherCache!==state||fleetVoucherOwner()!==owner||state.version!==version||!r||!r.ok||!r.data)return;
        var raw=r.data.balance,value=Number(raw);
        if((typeof raw!=="number"&&typeof raw!=="string")||String(raw).trim()===""||!Number.isFinite(value)||value<0)return;
        state.balance=value;state.updatedAt=Date.now();
      }).catch(function(){}).finally(function(){clearTimeout(timeout);if(state.request===request){state.pending=false;state.request=null;}});
  }
  function updateFleetVoucherBalanceFromPay(paid) {
    var owner=fleetVoucherOwner(),value=Number(paid&&paid.balance);
    if(!owner||!paid||paid.balance==null||String(paid.balance).trim()===""||!Number.isFinite(value)||value<0)return;
    if(fleetVoucherCache.owner!==owner)fleetVoucherCache={owner:owner,balance:null,updatedAt:0,nextAt:0,pending:false,version:0};
    fleetVoucherCache.version++;fleetVoucherCache.balance=value;fleetVoucherCache.updatedAt=Date.now();fleetVoucherCache.nextAt=Date.now()+15000;
  }

  // 仅记录可验证的每日结果，不改变日常任务是否执行。
  const dailyChecks={
    daily_chest_exchange:"一键开箱",claim_mails:"邮件附件",mall_daily_free:"每日免费礼包",
    daily_turntable:"每日转盘",lucky_wheel:"幸运转盘",camp_war:"三军攻城票",guild_inspire:"联盟 BOSS 助力",
    login_priv33:"登录特权", fortune_59:"招财进宝", mysterious_gift50:"神秘馈赠免费档", mall_daily_special:"每日特价", smashing_eggs39:"一锤定音签到", addup_recharge:"累充回馈", back_old2101:"回归签到", grange_auto_growth:"家园每日任务", guild_auto_join:"自动加入联盟"
  };
  function dailyRoleKey(g){
    return g?.actorModel?.actorID ? [window.UserInfo?.ServerID,g.actorModel.actorID].join("_") : "";
  }
  function dailyDate(){
    return new Date(Date.now()+28800000).toISOString().slice(0,10);
  }
  let dailyLedger={};
  function roleLedger(g){
    const role=dailyRoleKey(g),day=dailyDate();
    if(!role)return null;
    if(dailyLedger.role!==role||dailyLedger.day!==day){
      dailyLedger={role,day,entries:{}};
      try{
        const old=JSON.parse(window.localStorage.getItem("yd_daily_results_"+role));
        if(old?.day===day&&old.role===role&&old.entries){
          for(const id of Object.keys(dailyChecks)){
            const r=old.entries[id];
            if(r)dailyLedger.entries[id]=r.state==="执行中"?{...r,state:"待确认",note:"上次执行中断"}:r;
          }
        }
      }catch{}
    }
    return dailyLedger;
  }
  function buildGrowthProgress(g){
    try{
      var m=collectAccountDetailedMetrics(g), pm=g&&g.PetModel, wcMap=(g&&g.Config&&g.Config.KnightsWarcraftConfig)||{};
      var tMain=Number(recruitPowerCaps.petMainLv)||500, tAssist=Number(recruitPowerCaps.petAssistLv)||300;
      var mainP=pm&&pm.petSlot&&Number(pm.petSlot.uid)>0?pm.petSlot:null;
      var mainLv=mainP?Number(mainP.lv||0):0, mainEnh=mainP?Number(mainP.enhanceLv||0):0, mainQ=mainP&&wcMap[mainP.id]?Number(wcMap[mainP.id].quality||0):0;
      // getAssistPetList includes bag candidates. Count only equipped assist slots.
      const active=pm?.getAssistOnPetList?.()||pm?.petAssistList||[];
      const slots=new Map();
      for(const item of active){
        const uid=Number(item?.uid??item);
        if(!(uid>0)||uid===Number(mainP?.uid)||slots.has(uid))continue;
        const pet=typeof item==="object"?item:pm.getPetByUid?.(uid)||pm.petList?.find(p=>Number(p?.uid)===uid);
        if(pet)slots.set(uid,Number(pet.lv||pet.level||0));
      }
      const aLvs=[...slots.values()].slice(0,3);
      const achieved=aLvs.filter(lv=>lv>=tAssist).length;
      const petDone=mainQ>=9&&mainEnh>=25&&mainLv>=tMain&&achieved===3;
      var wlWan=Number(recruitPowerCaps.warlordWan)||0, wlNow=Math.round((Number(m.warlordPower)||0)/10000);
      var rlWan=Number(recruitPowerCaps.rarityWan)||0, rlNow=Math.round((Number(m.rarityPower)||0)/10000);
      var eMode=recruitPowerCaps.einherjarMode||"red_or_color";
      var eModeLabel=eMode==="all_color_atk"?"全彩+主属性攻击百分比":eMode==="all_color"?"全彩保留":"全红/彩保留";
      var eDone=false,attackNote="";
      try{
        var em=g&&g.EinherjarModel, hs=getTranscendentEinherjars(g), h0=hs&&hs[0];
        if(h0&&Array.isArray(h0.attrLocal)&&eMode==="all_color_atk"){
          const types=soulAttackTypes(g);
          attackNote=types.size?" · 命中 "+h0.attrLocal.filter(a=>Number(a.starLv)===8&&soulHasAttack(a,types)).length+"/"+(Number(h0.refineMaxLevel)||10):" · 属性未识别";
        }
        if(h0&&Array.isArray(h0.attrLocal)&&h0.attrLocal.length>=(Number(h0.refineMaxLevel)||10)){
          eDone=soulReady(g,h0,eMode);
        }
      }catch(e){}
      return [
        {id:"pet_goal",name:"魔兽进度",state:petDone?"已达标":"养成中",note:"出战 "+(mainQ>=9?"璀璨":"非璀璨")+"+"+mainEnh+" Lv."+mainLv+"/"+tMain+" · 助战 "+(aLvs.length?aLvs.map(lv=>lv?"Lv."+lv:"未读取").join("、"):"未上阵或未读取")+" · 达到 Lv."+tAssist+"："+achieved+"/3"},
        {id:"warlord_goal",name:"群雄进度",state:(wlWan>0&&wlNow>=wlWan)?"已达标":"养成中",note:"战力 "+wlNow+"万 / "+(wlWan>0?(wlWan+"万"):"不限")+"（"+(m.warlordCount||0)+"将）"},
        {id:"rarity_goal",name:"秘宝进度",state:(rlWan>0&&rlNow>=rlWan)?"已达标":"养成中",note:"战力 "+rlNow+"万 / "+(rlWan>0?(rlWan+"万"):"不限")+"（"+(m.rarityCount||0)+"件）"},
        {id:"einherjar_goal",name:"战魂进度",state:eDone?"已达标":"养成中",note:(m.einherjarText||"未读取")+" · 目标："+eModeLabel+attackNote}
      ];
    }catch(e){return [];}
  }
  function dailyReport(g){
    try{
      const book=roleLedger(g);
      if(!book)return null;
      const sel=loadDailySelection();
      return {day:book.day,growth:buildGrowthProgress(g),items:Object.keys(dailyChecks).filter(id=>sel[id]||book.entries[id]).map(id=>
        ({id,name:dailyChecks[id],state:"未执行",...book.entries[id]}))};
    }catch{return null}
  }
  // 只校验已有任务的结果；这里不购买、不领奖、不发请求。
  function auditDaily(id,g){
    const pending=note=>({done:null,note});
    const remaining=(n,label)=>({done:n===0,note:label+"剩余 "+n+" 项"});
    const skip=note=>({done:true,note});
    const ob=g.OpenBoxModel,c=g.Config||{};
    if(id==="guild_auto_join"){
      const joined=g.OpenBoxGuildModel?.isJoinGuild?.();
      if(joined==null)return pending("联盟数据未同步");
      return joined?skip("已加入联盟"):{done:false,note:dailyBatchState.stopReasons?.[id]?.text||"尚未加入联盟"};
    }
    if(id==="grange_auto_growth"){
      const list=g.GrangeModel?.getDailyTasks?.();
      if(!Array.isArray(list)||!list.length)return pending("家园每日任务未读取");
      const done=list.filter(t=>Number(t.status)===20).length,ready=list.filter(t=>Number(t.status)===10).length;
      return {done:done===list.length,note:"已领 "+done+"/"+list.length+"，待领取 "+ready+"，未达成 "+(list.length-done-ready)};
    }
    if(id==="mall_daily_special"){
      const goods=c.KnightsShopConfig?.[29]?.goods;
      if(!goods?.length||!ob?.info?.rechargeinfo?.records)return pending("特价商品或购买记录未同步");
      let left=0,open=0;
      for(const gid of new Set(goods)){
        const row=c.KnightsShopGoodsConfig?.[gid];
        if(!row)return pending("缺少特价商品配置 #"+gid);
        if(ob.isOpenGoods&&!ob.isOpenGoods(gid))continue;
        const limit=Number(row.limit||1),count=Number(ob.getBuyItemCount(gid));
        if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(limit)||limit<1)return pending("限购记录异常 #"+gid);
        open++;left+=Math.max(0,limit-count);
      }
      return open?{done:left===0,note:"已开放 "+open+" 档，剩余 "+left+" 份"}:skip("今日没有开放的特价档");
    }
    const type=({login_priv33:33,fortune_59:59,mysterious_gift50:50,smashing_eggs39:39,addup_recharge:7,back_old2101:2101})[id];
    if(!type)return;
    const model=g.OpenBoxActivityModel;
    if(!model?.activityData||!Object.keys(model.activityData).length)return pending("活动列表未同步");
    const a=model.GetActivityDataByType(type);
    if(!a||a.isOpenActivity?.()===false)return skip("活动未开放，本次无需执行");
    if(type===33){
      const cfg=c.KnightsActivityType33Config?.[a.id];
      if(!cfg||!Object.keys(cfg).length||typeof a.isHaveReward!=="function")return pending("登录奖励未同步");
      if(!a.checkIsBuyPrivileges())return {done:false,note:"登录特权尚未开通"};
      return remaining(Object.keys(cfg).map(k=>Number(cfg[k].day||k)).filter(d=>a.checkDayOpen(d)&&a.isHaveReward(d)).length,"可领登录奖励");
    }
    if(type===59){
      const turn=Number(a.getCurTurn()),limit=Number(a.getMaxTurn());
      if(!(turn>=1&&limit>=1))return pending("招财轮次未同步");
      const left=Math.max(0,limit-turn+1),reward=a.checkTaskRedPoint();
      return {done:!left&&!reward,note:"剩余 "+left+" 抽"+(left&&!a.checkCanDrawRedPoint()?"，抽取消耗不足":"")+(reward?"，任务奖励待领":"")};
    }
    const cfg=type===39?c.KnightsActivityType39SignInConfig?.[a.id]:a.GetConfig?.();
    if(!cfg||!Object.keys(cfg).length||a.score==null||!Number.isFinite(Number(a.score)))return pending("活动进度未同步");
    if(type===50){
      const cur=Number(a.getCurId()),row=cfg[cur];
      if(!row&&cur>Math.max(...Object.keys(cfg).map(Number)))return skip("免费奖励已领完");
      if(!row||![1,2,3].includes(Number(row.type)))return pending("馈赠档位未读取");
      if(Number(row.type)===1)return skip("当前为付费档，无可直接领取的免费奖励");
      return {done:false,note:"第 "+cur+" 档"+(Number(row.type)===2?"免广奖励待领":"免费奖励待领")};
    }
    if(!Array.isArray(a.recordList)&&!a.records)return pending("领奖记录未同步");
    let left=0;
    for(const [k,row] of Object.entries(cfg)){
      const idx=Number(type===39?k:type===7?row.index??k:row.day||row.id||k);
      const need=type===7?Number(row.value):idx;
      if(!Number.isFinite(idx)||!Number.isFinite(need))return pending("奖励条件未读取");
      if(Number(a.score)>=need&&!a.recordList?.some(n=>Number(n)===idx)&&!(Number(a.records?.[idx])>0))left++;
    }
    return remaining(left,type===7?"已达标奖励":type===39?"签到锤子":"回归签到");
  }
  async function trackedDaily(id,g,tok,run){
    if(!dailyChecks[id])return run(g,tok);
    const book=roleLedger(g);
    if(!book)return run(g,tok);
    const prev=book.entries[id];
    function stamp(state,note){
      if(book!==dailyLedger||book.day!==dailyDate()||book.role!==dailyRoleKey(g))return;
      book.entries[id]={state,note:String(note||"").slice(0,100),at:Date.now()};
      try{window.localStorage.setItem("yd_daily_results_"+book.role,JSON.stringify(book))}catch{}
    }
    stamp("执行中","");
    try{
      const result=await run(g,tok);
      if(!dailyTaskStillAlive(tok)){stamp("未完成","已停止");return}
      let audit;
      try{audit=auditDaily(id,g)}catch(e){audit={done:null,note:"核对失败："+errorText(e)}}
      if(audit)stamp(audit.done==null?"待确认":audit.done?"已完成":"未完成",audit.note);
      else if(result?.done!=null)stamp(result.done?"已完成":"未完成",result.note);
      else if(prev?.state==="已完成")stamp("已完成",prev.note);
      else stamp("待确认",result?.note||dailyBatchState.stopReasons?.[id]?.text||"未取得有效结果");
      return result;
    }catch(e){
      stamp("异常",errorText(e));throw e;
    }
  }

  const avatarImages=new Map();
  let avatarChanging=false;
  function avatarPreview(g,id){
    const res=window.RES,key=g?.Config?.HeadIconConfig?.[id]?.icon;
    if(!key||!res)return "";
    const cached=avatarImages.get(key);
    if(cached)return cached;
    const load=(async()=>{
      let tex=res.getRes?.(key);
      if(!tex&&res.getResAsync){
        tex=await new Promise(resolve=>{
          const timer=setTimeout(()=>resolve(null),3200);
          function finish(x){clearTimeout(timer);resolve(x)}
          try{res.getResAsync(key,finish,null)?.then?.(finish,()=>finish(null))}catch{finish(null)}
        });
      }
      if(!tex)return "";
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=72;
      const ctx=canvas.getContext("2d"),bitmap=tex.bitmapData||tex.$bitmapData;
      let src=bitmap?.source||bitmap?.$source;
      if(!src&&bitmap?.$resourceInfo?.url&&!tex.$rotated){
        const info=bitmap.$resourceInfo;
        const url=new URL(info.url,new URL(info.root||"./",document.baseURI));
        if(/^https?:$/.test(url.protocol)){
          const img=new Image();
          img.crossOrigin="anonymous";
          img.src=res.getVirtualUrl?.(url.href)||url.href;
          try{await Promise.race([img.decode(),new Promise(r=>setTimeout(r,3000))]);if(img.naturalWidth)src=img}catch{}
        }
      }
      if(src&&tex.$bitmapWidth>0&&!tex.$rotated){
        ctx.drawImage(src,tex.$bitmapX||0,tex.$bitmapY||0,tex.$bitmapWidth,tex.$bitmapHeight,0,0,72,72);
      }else{
        const url=tex.toDataURL?.("image/png");
        if(!url)return "";
        const img=new Image();img.src=url;await img.decode();
        ctx.drawImage(img,0,0,72,72);
      }
      return canvas.toDataURL("image/png");
    })().catch(()=>"");
    avatarImages.set(key,load);
    load.then(image=>{
      if(image)avatarImages.set(key,image);
      else setTimeout(()=>avatarImages.delete(key),30000);
    });
    return load;
  }
  function avatarSnapshot(g){
    const ob=g?.OpenBoxModel;
    if(!ob?.info||!g.actorModel?.actorID)return {};
    const avatarId=Number(ob.getHeadId?.()??ob.info.headid)||0;
    const custom=Boolean(ob.info.headurl&&!ob.info.headSwitched);
    const image=custom?"":avatarPreview(g,avatarId);
    return {avatarId,avatarCustom:custom?1:0,avatarImage:typeof image==="string"?image:""};
  }
  function availableAvatars(g){
    const settings=g.SettingModel;
    if(!settings?.getNormalHeadIds)throw Error("头像数据尚未加载");
    const ids=new Set(settings.getNormalHeadIds().map(Number));
    for(const row of settings.getSpecHeadDataList?.()||[]){
      for(const id of row.headIdList||[])ids.add(Number(id));
    }
    return [...ids].filter(id=>Number.isSafeInteger(id)&&id>0&&g.Config.HeadIconConfig[id]);
  }
  async function avatarCommand(action,payload){
    const g=window.GameGlobalYDXZ,ob=g?.OpenBoxModel;
    if(!ob?.info||!g.actorModel?.actorID||String(g.actorModel.actorID)==="0"||!islandCharacterOnline())throw Error("请先登录角色");
    const actor=String(g.actorModel.actorID),server=String(window.UserInfo?.ServerID||"");
    const current=avatarSnapshot(g);
    const ids=availableAvatars(g);
    if(action==="avatar_list"&&payload.idsOnly)return {ok:true,actor,server,current,ids};
    if(action==="avatar_list"){
      const page=Math.min(Math.max(0,Math.trunc(Number(payload.page)||0)),Math.max(0,Math.ceil(ids.length/16)-1));
      if(!current.avatarCustom)await avatarPreview(g,current.avatarId);
      const choices=await Promise.all(ids.slice(page*16,page*16+16).map(async id=>({id,image:await avatarPreview(g,id)})));
      return {ok:true,actor,server,current:avatarSnapshot(g),choices,page,total:ids.length};
    }
    const id=Number(payload.id);
    if(avatarChanging)throw Error("正在更换头像，请勿重复提交");
    if(payload.actor!==actor||payload.server!==server||current.avatarId!==payload.previous||current.avatarCustom!==payload.custom)throw Error("角色或头像已变化，请重新打开");
    if(!ids.includes(id))throw Error("该头像未解锁");
    if(!current.avatarCustom&&id===current.avatarId)return {ok:true,current};
    avatarChanging=true;
    try{
      const info=ob.info;
      // 原生换头像同步更新角色并单向提交，不等待 10211 回调。
      if(typeof ob.sendSwitchHeadId!=="function")throw Error("游戏换头像功能尚未就绪");
      ob.sendSwitchHeadId(id);
      await avatarPreview(g,id);
      if(window.GameGlobalYDXZ!==g||info!==ob.info||actor!==String(g.actorModel.actorID)||server!==String(window.UserInfo?.ServerID||""))throw Error("角色已切换，请重新核对");
      const updated=avatarSnapshot(g);
      if(updated.avatarId!==id||updated.avatarCustom)throw Error("已提交，当前头像未更新，请重新登录核对");
      return {ok:true,submitted:true,current:updated};
    }finally{avatarChanging=false}
  }
  function fleetLiveTasks(state,chest,metrics){
    const rows=[];
    for(const r of state.executionRecords||[]){
      if(!r.started||r.ended||!state.runningFlags?.[r.id])continue;
      let detail=String(state.statusMap?.[r.id]?.text||"").trim();
      if(/^执行中[.…]*$/.test(detail))detail="";
      if(r.id==="pagoda_einherjar48"&&metrics.einherjarText)detail=[metrics.einherjarText,detail].filter(Boolean).join(" · ");
      rows.push({title:r.title,detail:detail.slice(0,100)});
    }
    if(chest)rows.push({title:"自动开箱",detail:"本轮 "+chest.opened+" 次"});
    return rows;
  }

  function getFleetSnapshot() {
    refreshFleetVoucherBalance();
    var g = window.GameGlobalYDXZ;
    var ob = g && g.OpenBoxModel;
    var accVal = "";
    var srvText = "";
    try {
      var aEl = panel && panel.querySelector("#ys_account");
      if (aEl && aEl.value) accVal = String(aEl.value).trim();
    } catch (e) {}
    try {
      var sEl = panel && panel.querySelector("#ys_server");
      if (sEl && sEl.selectedOptions && sEl.selectedOptions[0]) {
        srvText = String(sEl.selectedOptions[0].textContent || "").trim();
      }
    } catch (e) {}
    var roleName = "";
    var lv = 0;
    try {
      if (ob) {
        if (typeof ob.getPlayerLv === "function") lv = Number(ob.getPlayerLv()) || 0;
        var pi = ob.playerInfo || ob.roleInfo || ob._playerInfo || ob.info || null;
        if (pi) {
          roleName = String(pi.name || pi.nickName || pi.roleName || "");
        }
      }
    } catch (e) {}
    var metrics = collectAccountDetailedMetrics(g);
    var power = metrics.power;
    var mainTaskTxt = "", chainDone = false;
    try {
      var mt = currentMainTask();
      chainDone = mainTaskChainComplete(mt, ob?.info?.taskinfo?.tasks);
      if (mt && !chainDone) mainTaskTxt = mainTaskSummary(mt);
    } catch (e) {}
    var activeDailyNames = [];
    try {
      if (dailyBatchState && dailyBatchState.runningFlags) {
        Object.keys(dailyBatchState.runningFlags).forEach(function (k) {
          if (dailyBatchState.runningFlags[k]) activeDailyNames.push(k);
        });
      }
    } catch (e) {}
    var statusTxt = pendingStatus ? pendingStatus[0] : (statusEl && statusEl.textContent) ? String(statusEl.textContent).trim() : (running ? "起号运行中" : "待命");
    var recent = [];
    try {
      if (fleetLite){recent=lastLiteError?[lastLiteError]:[];} else if (Array.isArray(logLines)) {
        recent = logLines.slice(-18).map(function (item) {
          return typeof item === "string" ? item : (item && item.text ? item.text : String(item || ""));
        });
      }
    } catch (e) {}
    return {
      loggedIn:islandCharacterOnline(),islandLogin:{running:islandLoginState.running,phase:islandLoginState.phase,error:islandLoginState.error},
      islandOnly:islandOnlyMode,
      tabId: FLEET_TAB_ID,
      ...avatarSnapshot(g),
      dailyReport: dailyReport(g),
      voucherBalance: fleetVoucherCache.balance,
      voucherBalanceUpdatedAt: fleetVoucherCache.updatedAt,
      meritGoods: campShopRows(g),
      recruitPowerCaps: recruitPowerCaps,
      specialist: specialistSnapshot(),
      account: accVal || roleName || ("页签-" + FLEET_TAB_ID.slice(-4)),
      roleName: roleName,
      serverName: srvText,
      lv: lv,
      power: power,
      warlordPower: metrics.warlordPower,
      warlordCount: metrics.warlordCount,
      rarityPower: metrics.rarityPower,
      rarityCount: metrics.rarityCount,
      petMain: metrics.petMain,
      petAssists: metrics.petAssists,
      partnerMain: metrics.partnerMain,
      partnerAssists: metrics.partnerAssists,
      einherjarText: metrics.einherjarText,
      diamonds: metrics.diamonds,
      voucher: metrics.voucher,
      chests: metrics.chests,
      yufu: metrics.yufu,
      superOre: metrics.superOre,
      hpRuneLv: metrics.hpRuneLv,
      supremeCnt: metrics.supremeCnt,
      minRefineStar: metrics.minRefineStar,
      trialStage: metrics.trialStage,
      dailyErrorCount: metrics.dailyErrorCount,
      lastErrorText: metrics.lastErrorText,
      running: !!running,
      dailyRunning: !!(dailyBatchState && dailyBatchState.running),
      dailyActiveCount: activeDailyNames.length,
      liveTasks:fleetLiveTasks(dailyBatchState,parallelChestEnabled()&&(parallelChest.independent||running&&parallelChest.runToken===runToken)?parallelChest:null,metrics),
      hidden: !!document.hidden,
      keepAlive: !!bgKeepAlive.enabled,
      workerOk: !!bgKeepAlive.workerOk,
      statusText: statusTxt,
      taskText: chainDone ? ("主线已完成" + (activeDailyNames.length ? " · 日常执行中（"+activeDailyNames.length+"项）" : running && parallelChestEnabled() ? " · 并行开箱中" : "")) : mainTaskTxt || (activeDailyNames.length ? ("日常并行中(" + activeDailyNames.length + "项)") : ""),
      fleetPulse:{...fleetPulse},
      recentLogs: recent,
      ts: Date.now()
    };
  }

  function updateFleetOnlineBadge() {
    var now = Date.now();
    var alive = 0;
    Object.keys(fleetState.peers).forEach(function (id) {
      if (now - (fleetState.peers[id].ts || 0) < 12000) alive++;
    });
    if (alive < 1) alive = 1;
    var btn = panel && panel.querySelector("#ys_fleet_console_btn");
    if (btn) btn.textContent = "多号总控台 (" + alive + "在线)";
  }

  function sendFleetMessage(msg) {
    if (!fleetState.channel) return;
    try { fleetState.channel.postMessage(msg); } catch (e) {}
  }

  var specialistState = {running:false,token:0,type:"",phase:"",message:"",voucherSpent:0,startedAt:0,cfg:null,packs:{}};
  function specialistDefinitions(type) {
    if(type==="warlord"){
      var g=window.GameGlobalYDXZ,act=g&&g.OpenBoxActivityModel&&g.OpenBoxActivityModel.GetActivityDataByType(52),base=act&&g.Config.KnightsActivityType52BaseConfig&&g.Config.KnightsActivityType52BaseConfig[act.id],pack=act&&findActivity648Pack(g,act,"KnightsActivityType52ShopConfig",Number(base&&base.cost&&base.cost.id)||15400001);
      return WARLORD_PACK_DEFS.concat([{id:Number(pack&&pack.payId)||520007,name:"幸运扭蛋648礼包（补玉符）",cash:648,desc:"扭蛋券→奖励箱→传奇玉符",defEn:false}]);
    }
    if(type==="rarity")return RARITY_PACK_DEFS;
    if(type==="pet")return PET_LIMIT_PACK_DEFS.concat(PET_ENHANCE_ORE_PACK_DEFS);
    throw new Error("未知专项类型");
  }
  function specialistInfo(type) {
    var g=window.GameGlobalYDXZ,ob=g&&g.OpenBoxModel;
    if(!ob)throw new Error("游戏数据未就绪，请先启动并登录账号");
    var activity=ob.getActivityInfo?ob.getActivityInfo():{},active=(activity.activity_limitpackage||[]).map(function(p){return Number(p.id);});
    return {ok:true,type:type,state:specialistSnapshot(),packs:specialistDefinitions(type).map(function(d){
      var sg=(g.Config.KnightsShopGoodsConfig||{})[d.id],bought=0;try{bought=Number(ob.getBuyItemCount(d.id))||0;}catch(e){}
      return {id:d.id,name:d.name,cash:d.cash,desc:d.desc,limit:sg&&Number(sg.limit)>0?Math.max(0,Number(sg.limit)-bought):null,triggered:active.indexOf(d.id)>=0};
    })};
  }
  function specialistSnapshot(){return {running:specialistState.running,type:specialistState.type,phase:specialistState.phase,message:specialistState.message,voucherSpent:specialistState.voucherSpent,diamondSpent:specialistState.diamondSpent||0,voucherBudget:specialistState.voucherBudget,diamondBudget:specialistState.diamondBudget,startedAt:specialistState.startedAt,endedAt:specialistState.endedAt||0,logs:(specialistState.logs||[]).slice(-80)};}
  function specialistPurchase(payId,count) {
    if(!specialistState.running||!specialistState.cfg)return null;
    if(specialistState.cancelled)return "专项已停止，不再购买礼包";
    var plan=specialistState.packs[payId],qty=Number(count)||1;
    if(!plan||qty<=0||qty>plan.remaining)return "专项未允许此礼包或已达到购买数量上限";
    var cost=plan.cash*qty;
    if(specialistState.voucherSpent+cost>specialistState.voucherBudget)return "专项代金券预算不足，停止此礼包购买";
    plan.remaining-=qty;specialistState.voucherSpent+=cost;
    specialistState.phase="补充资源";specialistState.message="购买"+plan.name+"×"+qty+"，累计代金券"+specialistState.voucherSpent+"/"+specialistState.voucherBudget;
    return null;
  }
  async function runSpecialist(type,payload) {
    var state=specialistState,token="special:"+state.token;
    function phase(text){state.phase=text;state.message=text;addLog("专项强化："+text,"info");}
    try{
      phase("等待该账号旧任务退出");
      // 主线与日常均先停，防止同一账号同时使用资源。等待原请求与支付队列完成。
      saveResume({main:false,daily:false});
      if(running){running=false;runToken++;}
      dailyBatchState.running=false;dailyBatchState.token++;
      var until=Date.now()+120000;
      while(runSettling||Object.keys(dailyBatchState.runningFlags||{}).some(function(k){return dailyBatchState.runningFlags[k];})){
        if(!dailyTaskStillAlive(token))return;
        if(Date.now()>until)throw new Error("旧日常任务尚未退出，请稍后重试；未启动专项购买");
        await sleep(250);
      }
      await voucherPayQueue;await sleep(1500);
      if(!dailyTaskStillAlive(token))return;
      var cfg=loadDailyAdvCfg(),defs=specialistDefinitions(type),plans={};
      defs.forEach(function(d){var qty=Math.max(0,Math.min(9999,Math.floor(Number((payload.packs||{})[d.id])||0)));plans[d.id]={enabled:qty>0,batch:1,maxTimes:qty};state.packs[d.id]={remaining:qty,cash:Number(d.cash),name:d.name};});
      var dia=state.diamondBudget;
      if(type==="warlord"){
        cfg.e3=Object.assign({},cfg.e3,{allowDiamond:dia>0,maxDiamond:dia,buyLimitPack:true,packPlans:plans});
        cfg.e4=Object.assign({},cfg.e4,{autoGashaponYufu:true,gashapon648Batch:1,gashapon648MaxBatches:plans[defs[defs.length-1].id].maxTimes});
      }else if(type==="rarity")cfg.e5=Object.assign({},cfg.e5,{allowDiamond:dia>0,maxDiamond:dia,buyLimitPack:true,packPlans:plans});
      else cfg.e2=Object.assign({},cfg.e2,{maxLv:Math.max(1,Math.min(25,Number(payload.enhanceTarget)||25)),buyDiamondEgg:dia>0,maxDiamondEgg:dia,buyPackEgg:true,packPlans:plans,buyEnhanceOrePack:true,orePackPlans:plans,autoComposeAndShard:true,autoAwake:true,hatchRedEgg:true,hatchAllEggs:true,mergeExpSpirits:true});
      state.cfg=cfg;
      var g=window.GameGlobalYDXZ;
      if(type==="warlord"){
        phase("群雄招募");await runWarlordAutoRecruit(g,token);
        if(dailyTaskStillAlive(token)){phase("群雄培养（缺玉符自动扭蛋开箱补给）");await runWarlordAutoTrain(g,token);}
      }else if(type==="rarity"){
        phase("秘宝招募");await runRarityAutoRecruit(g,token);
        if(dailyTaskStillAlive(token)){phase("秘宝培养");await runRarityAutoTrain(g,token);}
      }else{phase("魔兽升阶、升级、强化与材料补给");await runPetAutoEnhance(g,token);}
      state.message=dailyTaskStillAlive(token)?"本轮已结束：目标达成或现有材料/配置购买额度已用完；详见该账号日志":"用户停止专项";
    }catch(e){state.message="专项停止："+errorText(e);addLog(state.message,"error");}
    finally{state.endedAt=Date.now();state.phase="已结束";addLog(state.message,"info");state.running=false;state.cfg=null;}
  }


  var islandOnlyMode=false,islandDetailLogs=[];
  var islandSceneLoadState={scene:null,promise:null};
  var islandLoginState={running:false,token:0,phase:"未开始",error:"",startedAt:0};
  try{islandOnlyMode=window.localStorage.getItem("yd_island_only")==="1";}catch(e){}
  function islandLog(text){islandDetailLogs.push("["+new Date().toLocaleTimeString()+"] "+text);if(islandDetailLogs.length>300)islandDetailLogs.shift();}
  function syncIslandOnlyPanels(){
    if(typeof document==="undefined")return;
    var ids=["yd_starter_panel","yd_daily_tasks_panel","yd_daily_sub_modal","yd_parallel_log_panel","yd_fleet_console_panel","yd_starter_toggle"];
    var style=document.getElementById("yd_island_only_style");
    if(!style){style=document.createElement("style");style.id="yd_island_only_style";style.textContent=ids.map(function(id){return 'html[data-yd-island-only="1"] #'+id;}).join(",")+"{display:none!important}";(document.head||document.documentElement).appendChild(style);}
    if(islandOnlyMode){document.documentElement.setAttribute("data-yd-island-only","1");ids.forEach(function(id){var el=document.getElementById(id);if(el)el.style.display="none";});}
    else{document.documentElement.removeAttribute("data-yd-island-only");var toggle=document.getElementById("yd_starter_toggle");if(toggle)toggle.style.display="";}
  }
  function setIslandOnlyMode(enabled){
    if(enabled)saveResume({main:false,daily:false});
    islandOnlyMode=!!enabled;try{window.localStorage.setItem("yd_island_only",enabled?"1":"0");}catch(e){}
    if(enabled){running=false;runToken++;dailyBatchState.running=false;dailyBatchState.token++;specialistState.cancelled=true;specialistState.running=false;specialistState.token++;
      stopParallelChestLoop();stopMythicParallelLoop();stopParallelWarlordLoop();if(discountShop.enabled)stopDiscountShop("纯海岛模式");
      redeemRunToken++;redeemIndependentRunning=false;redeemStopped=true;
      lv160State.running=false;
      Object.keys(dailyBatchState.runningFlags||{}).forEach(function(id){dailyBatchState.runningFlags[id]=false;});
      (dailyBatchState.executionRecords||[]).forEach(function(r){if(!r.ended){r.ended=Date.now();r.outcome="已停止：纯海岛模式";}});
      dailyBatchState.executionFinished=true;dailyBatchState.currentTask="";
      if(dailyBatchState.executionTimer){clearInterval(dailyBatchState.executionTimer);dailyBatchState.executionTimer=null;}
      resetStartButton();
    }
    syncIslandOnlyPanels();
    if(!enabled){resetStartButton();setStatus("已恢复普通模式，可手动启动起号或日常","info");}
    if(enabled)setStatus("纯海岛模式：仅海岛操作，其他任务已请求停止","info");
    islandLog(enabled?"纯海岛模式已开启：起号、日常、专项及并行任务已请求停止":"纯海岛模式已关闭：不会自动恢复其他任务");
    return {ok:true,message:enabled?"已开启纯海岛模式":"已关闭纯海岛模式",only:islandOnlyMode};
  }

  function islandCharacterOnline(){
    if(!alreadyInGame())return false;
    try{var Socket=window.GameSocket||(window.egret&&window.egret.getDefinitionByName("GameSocket"));if(Socket&&Socket.ins)return Socket.ins().connected!==false;}catch(e){}
    return true;
  }
  async function loginIslandAccount(payload){
    if(islandLoginState.running)throw new Error("该账号正在上线，请等待或点击下线取消");
    var token="island-login:"+(++islandLoginState.token);
    islandLoginState.running=true;islandLoginState.phase="准备登录";islandLoginState.error="";islandLoginState.startedAt=Date.now();
    try{
      for(var attempt=0;attempt<=20;attempt++){
      ensureRunning(token);
      try{
      if(islandCharacterOnline()){if(window.__YD_TAB_ACCOUNT__&&String(window.UserInfo?.openId||"")!==String(window.__YD_TAB_ACCOUNT__))throw Error("标签页账号不符，暂停执行，请切回独立窗口");islandLoginState.phase="角色已登录";return {ok:true,message:"角色已登录，未启动起号或日常任务"};}
      var account=String(payload.account||"").trim(),password=String(payload.password||""),zone=checkFleetZone(payload.server);
      if(!account||!password)throw new Error("账号或密码为空，请先在总控台填写");
      islandLoginState.phase="等待登录引擎";islandLog("海岛上线：等待登录引擎，仅登录，不注册、不启动起号");
      var auth=await waitFor(function(){try{return authClient();}catch(e){return null;}},20000,function(){ensureRunning(token);});
      ensureRunning(token);if(!auth||typeof auth.AccountUserLogin!=="function")throw new Error("登录引擎未就绪，请稍后重试");
      islandLoginState.phase="账号登录中";
      var login=await auth.AccountUserLogin(account,password);ensureRunning(token);
      if(!login||Number(login.iResult)!==0)throw new Error(responseMessage(login,"账号登录失败"));
      var controller=gameLoginController();if(!controller)throw new Error("登录控制器未就绪");
      try{controller.insertOrUpdateAccountInfo(account,password);}catch(e){}
      await Promise.resolve(controller.onLoginOK());ensureRunning(token);
      islandLoginState.phase="选服并进入角色";islandLog("海岛上线：登录成功，正在选服进入游戏");
      await waitMainScene(token,zone);ensureRunning(token);
      var roleReady=await waitFor(function(){return islandCharacterOnline();},10000,function(){ensureRunning(token);});
      if(!roleReady)throw new Error("游戏角色数据尚未确认，请稍后刷新");
      islandLoginState.phase="角色已登录";islandLog("海岛上线完成：角色已进入游戏；未启动主线、日常、开箱或礼包购买");
      return {ok:true,message:"角色上线成功，仅登录，未启动起号或日常任务"};
      }catch(retryError){
        if((retryError&&retryError.code==="STARTER_STOPPED")||!/loginTheme/i.test(errorText(retryError))||attempt>=20)throw retryError;
        islandLog("海岛上线：登录主题尚未就绪，10秒后重试（"+(attempt+1)+"/20）");
        for(var remaining=10;remaining>0;remaining--){ensureRunning(token);islandLoginState.phase="等待登录主题（重试"+(attempt+1)+"/20，"+remaining+"秒）";await sleep(1000);}
      }
      }
    }catch(e){if(token!=="island-login:"+islandLoginState.token)throw e;islandLoginState.phase="上线失败";islandLoginState.error=errorText(e);islandLog("海岛上线停止："+errorText(e));throw e;}
    finally{if(token==="island-login:"+islandLoginState.token)islandLoginState.running=false;}
  }

  function ensureIslandSceneLoaded(g){
    var model=g&&g.IslandModel,scene=g&&g.IslandSceneModel;
    if(!model||!scene)return Promise.reject(new Error("海岛模块尚未就绪"));
    if(scene._isEnterScene&&Object.keys(scene.buildings||{}).length)return Promise.resolve();
    if(!islandCharacterOnline())return Promise.reject(new Error("角色尚未登录，请先上线"));
    if(!model.isEntryOpen())return Promise.reject(new Error("海岛入口未开放："+model.getEntryOpenText()));
    if(islandSceneLoadState.scene===scene&&islandSceneLoadState.promise)return islandSceneLoadState.promise;
    var pending=new Promise(function(resolve,reject){var done=false,timer,poll;
      function finish(error){if(done)return;done=true;clearTimeout(timer);clearInterval(poll);if(error)reject(error);else resolve();}
      function check(){if(scene._isEnterScene&&Object.keys(scene.buildings||{}).length)finish();}
      timer=setTimeout(function(){finish(new Error("实时战场读取超时，请重试；未发送进攻指令"));},12000);
      poll=setInterval(check,150);
      var previous=scene._enterSceneRequest&&scene._enterSceneRequest.ready;
      try{scene.requestEnterScene(function(){if(previous){try{previous();}catch(e){}}check();});check();}catch(e){finish(e);}
    });
    islandSceneLoadState={scene:scene,promise:pending};
    pending.then(function(){if(islandSceneLoadState.promise===pending)islandSceneLoadState={scene:null,promise:null};},function(){if(islandSceneLoadState.promise===pending)islandSceneLoadState={scene:null,promise:null};});
    return pending;
  }

  // 海岛指挥台：读取模型，所有变更等待服务端确认；不自动报名、不自动购买。
  function islandFleetSnapshot() {
    var g=window.GameGlobalYDXZ,m=g&&g.IslandModel,scene=g&&g.IslandSceneModel,cfg=g&&g.Config;
    if(!m||!scene||!cfg)throw new Error("海岛模块尚未就绪，请先登录游戏");
    function text(id){try{var cc=resolveGameBinding("CC");return cc&&cc.ConvertLanguageToText?cc.ConvertLanguageToText(id):String(id||"");}catch(e){return String(id||"");}}
    var maps=Object.keys(cfg).filter(function(k){return /^Island.*MapConfig$/.test(k);}).map(function(key){
      var tiles=[];Object.values(cfg[key]||{}).forEach(function(col){Object.values(col||{}).forEach(function(t){if(t&&Number.isFinite(Number(t.x))&&Number.isFinite(Number(t.y))){var row=(cfg.IslandBuildingConfig||{})[t.buildingId]||{},uid=(Number(t.x)<<16)|Number(t.y),name="";try{name=scene.getBuildingUniqueNameByUid(uid);}catch(e){}tiles.push({x:Number(t.x),y:Number(t.y),type:t.tileResType,buildingId:t.buildingId||0,buildingType:row.type||0,name:name||text(t.name),buildingName:text(row.name),camp:scene._mapTile&&scene._mapTile[t.x]&&scene._mapTile[t.x][t.y]&&scene._mapTile[t.x][t.y].camp});}});});
      return {key:key,name:key==="IslandMapConfig"?"当前海岛地图":key,tiles:tiles};
    });
    var buildings=Object.values(scene.buildings||{}).map(function(b){var row=scene.getBuildingConfigDataByUid(b.id)||{};
      var reachable=null,maxHp=Number(b.maxHp)||null;
      if(scene._isEnterScene&&m.stage===2){
        try{reachable=Number(m.building)===Number(b.id)||!!m.isCanMoveToBuilding(b.id,false,[]);}catch(e){}
        try{var bonus=scene.getAltarEffectValueByCamp(2,b.camp)||0;maxHp=maxHp||Math.floor(row.monsterHp*(100+Number(bonus))/100*row.monsterCount)||null;}catch(e){}
      }
      return {reachable:reachable,maxHp:maxHp,id:b.id,x:b.id>>>16,y:b.id&65535,type:row.type||0,name:scene.getBuildingUniqueNameByUid(b.id)||text(row.name)||("建筑"+b.id),camp:b.camp,shipLv:b.shipLv,monsterHp:b.monsterHp,atkTime:b.atkTime};
    });
    var packs=(cfg.IslandBaseConfig.islandBoxPack||[]).map(function(id){var pkg=(cfg.KnightsPackageConfig||{})[id]||{},good=(cfg.KnightsShopGoodsConfig||{})[pkg.ShopGoodsId]||{},pay=(cfg.PayItemsConfig||{})[good.payId||id]||{};
      var limit=Number(good.limit)||0,bought=Number(g.OpenBoxModel.getBuyItemCount(good.id||pkg.ShopGoodsId))||0;
      return {id:Number(id),goodsId:Number(good.id||pkg.ShopGoodsId)||0,payId:Number(good.payId||id),name:pay.nameCN||(Number(id)===830000?"钻石补给礼包":("海岛礼包"+id)),price:Number(pay.cash)||0,costs:(good.costId||[]).map(function(id,i){return {id:Number(id),count:Number((good.costCount||[])[i])||0};}),limit:limit,bought:bought,remaining:limit>0?Math.max(0,limit-bought):null,available:!!good.id&&(!g.OpenBoxModel.isOpenGoods||g.OpenBoxModel.isOpenGoods(good.id)),rewards:(pkg.item||[]).map(function(id,i){return {id:id,count:(pkg.count||[])[i]||0};})};
    });
    return {ok:true,autoSupply:islandMissionState?{target:islandMissionState.target,phase:islandMissionState.phase,paused:islandMissionState.paused}:null,returnRefill:islandReturnState?{target:islandReturnState.target,phase:islandReturnState.phase,busy:islandReturnState.busy}:null,autoSpeedEnabled:!!(islandAutoSpeed&&islandAutoSpeed.timer),autoSpeedBusy:!!(islandAutoSpeed&&islandAutoSpeed.busy),loggedIn:islandCharacterOnline(),seaPower:Number(m.startPower)||0,barracksTroops:Number(m.barracksTroops)||0,barracksMaxTroops:Number(m.barracksMaxTroops)||0,restore:!!m.restore,inBattle:!!(m.isInBattle&&m.isInBattle()),serverTime:Number(window.GameServer&&window.GameServer.serverTimeMilli)||Date.now(),campNames:Object.keys(m._campServerNames||{}).map(function(id){return {id:Number(id),name:m.getServerName(Number(id)),colorIndex:m.getColorCamp(Number(id))};}),islandOnly:islandOnlyMode,logs:islandDetailLogs.slice(-100),updatedAt:Date.now(),stage:m.stage,camp:m.camp,campName:m.getServerName(m.camp),campInfo:m.campInfo,round:m.round,floor:m.floor,bigIsland:m.bigIsland,troops:m.troops,maxTroops:m.maxTroops,building:m.building,moveInfo:m.moveInfo,state:m.state,trackBuilding:m.trackBuilding,entryOpen:m.isEntryOpen(),entryText:m.getEntryOpenText(),sceneReady:!!scene._isEnterScene&&Object.keys(scene.buildings||{}).length>0,buildings:buildings,maps:maps,packs:packs};
  }
  function islandFleetRpc(model,tag,data) {
    checkFleetZone();
    var readOnly=[13105,13108,13122].indexOf(Number(tag))>=0,timeout=Number(tag)===13123&&Number(data?.id)>0?12000:readOnly?45000:60000;
    var actionName={13103:"行军",13108:"读取阵营建设",13109:"发木材",13112:"建设",13124:"领取船升级奖励",13116:"开启后备补给箱",10080:"领取兑换码",13122:"读取预备兵",13115:"补充兵力",13104:"行军加速",13123:"设置矿点追踪",10210:"修改游戏昵称"}[tag]||"海岛操作";
    return new Promise(function(resolve,reject){var done=false,timer=setTimeout(function(){finish(new Error(actionName+"等待"+(timeout/1000)+"秒未确认（"+tag+"）；"+(readOnly?"本次只读未消耗资源，下次检查继续读取":"不重复发送消耗请求，请核对最新状态")));},timeout);
      function finish(e,r){if(done)return;done=true;clearTimeout(timer);e?reject(e):resolve(r);}
      try{islandLog(actionName+" 请求："+JSON.stringify(data));model.Rpc(tag,data,function(r){islandLog((done?"迟到回包 ":"回包 ")+tag+"："+(r&&r.result||0)+(r&&r.errInfo?" / "+r.errInfo:"")+(done?"；原流程已暂停，按最新状态核对":""));if(!r||Number(r.result||0)!==0||r.pending)finish(new Error((r&&r.errInfo)||responseMessage(r,"海岛请求未成功")));else finish(null,r);},function(e){finish(new Error(responseMessage(e,"网络连接异常")));});}catch(e){finish(e);}
    });
  }
  async function redeemIslandGift(g){
    var code="HDBUJBC",role=g.actorModel&&g.actorModel.actorID;
    if(!islandCharacterOnline()||!role)throw new Error("角色尚未登录，不能领取海岛兑换码");
    if(!g.FuliModel||typeof g.FuliModel.Rpc!=="function")throw new Error("兑换码接口尚未就绪");
    var key="yd_island_redeemed_"+String(role)+"_"+code,cached;
    try{cached=window.localStorage.getItem(key);}catch(e){}
    if(cached){islandLog("海岛兑换码 "+code+" 本账号已领取，跳过");return {ok:true,message:"兑换码 "+code+" 已领取，跳过"};}
    try{await islandFleetRpc(g.FuliModel,10080,{redeemcode:code});}
    catch(e){if(!/已领取|已经领取|已兑换|已经兑换|already.*(?:redeem|claim|used)/i.test(errorText(e)))throw e;}
    try{window.localStorage.setItem(key,String(Date.now()));}catch(e){}
    islandLog("海岛兑换码 "+code+" 已确认领取（奖励按游戏规则到账）");
    return {ok:true,message:"兑换码 "+code+" 已确认领取"};
  }
  async function buildIslandWithWood(g,constructionOnly){
    var m=g.IslandModel,ob=g.OpenBoxModel,deadline=Date.now()+180000,used=0,batches=0,camp=m.camp;
    function current(){if(window.__YD_STARTER_GENERATION__!==starterGeneration||m.stage!==2||m.camp!==camp)throw new Error("海岛状态已变化，结果待确认，停止追加木材和建设");}
    current();
    var initial=await islandFleetRpc(m,13108,{});current();
    if(!initial.info||Number(initial.info.camp)!==Number(m.camp))throw new Error("本阵营建设信息未确认");
    m._campInfo=initial.info;
    if(!g.Config.IslandSupplyShipConfig[m.campInfo.lv])return {ok:true,message:"船舰已满级，无需发木材或建设"};
    var types=constructionOnly?[]:Object.keys(g.Config.IslandBaseConfig.woodAddExp||{}).map(Number);
    woodTypes:for(var id of types){
      while(Number(ob.getItemCountById(id))>0){
        if(!g.Config.IslandSupplyShipConfig[m.campInfo.lv])break woodTypes;
        if(window.__YD_STARTER_GENERATION__!==starterGeneration)throw new Error("脚本已更新，木材建设已停止");
        if(Date.now()>=deadline||batches>=40)throw new Error("木材建设达到本轮保护上限，已停止；请核对剩余木材");
        var before=Number(ob.getItemCountById(id)),count=Math.min(9999,Math.floor(before));
        if(count<1)break;
        current();var reply=await islandFleetRpc(m,13109,{item:{id:id,count:count}});current();
        if(reply.info)m._campInfo=reply.info;
        else if(reply.record&&m.campInfo){if(!Array.isArray(m.campInfo.record))m.campInfo.record=[];m.campInfo.record.push(reply.record);}
        else throw new Error("发木材回包缺少建设记录，结果待确认，不重复发送");
        used+=count;batches++;
        islandLog("发木材已确认：道具"+id+" ×"+count+"，累计"+used);
        try{m.sendUseWood();}catch(e){islandLog("木材已发放，阵营通知失败："+errorText(e));}
        for(var wait=0;wait<20&&Number(ob.getItemCountById(id))>=before;wait++)await sleep(100);
        if(Number(ob.getItemCountById(id))>=before)throw new Error("木材消耗未确认，不重复发送；请刷新核对");
      }
    }
    current();var info=used>0?await islandFleetRpc(m,13108,{}):{info:m.campInfo};current();
    if(!info.info||Number(info.info.camp)!==Number(m.camp))throw new Error("发木材后阵营记录未确认");
    m._campInfo=info.info;
    if(!g.Config.IslandSupplyShipConfig[m.campInfo.lv])return {ok:true,message:"船舰已满级，停止追加；本轮已发木材"+used+"个"};
    if(!(m.campInfo.record||[]).length)return {ok:true,message:"木材已处理"+used+"个，无待建设记录"};
    current();var built=await islandFleetRpc(m,13112,{});current();
    if(built.info)m._campInfo=built.info;
    else if(Number.isFinite(built.lv)&&Number.isFinite(built.exp)){
      var oldLv=m.campInfo.lv;m._campInfo=Object.assign({},m.campInfo,{lv:built.lv,exp:built.exp,record:[]});
      if(built.lv>oldLv)m._campInfo.rewardCount=built.lv-oldLv;
    }else throw new Error("建设回包未确认，不重复建设；请刷新核对");
    var message=(constructionOnly?"定时建设已确认：船舰 Lv.":"发木材"+used+"个，建设已确认：船舰 Lv.")+m.campInfo.lv+"，经验 "+m.campInfo.exp;
    islandLog(message);return {ok:true,message:message};
  }
  var islandConstructionPending=null;
  var islandAutoSpeed={timer:0,busy:false,lastTrip:"",retryTrip:"",retryCount:0,retryAt:0};
  async function runIslandConstruction(g,only){
    if(islandShipClaimPending)await islandShipClaimPending;
    while(islandConstructionPending){try{await islandConstructionPending;}catch(e){throw new Error("前次建设结果待核对，本次不重复发送："+errorText(e));}}
    var task=buildIslandWithWood(g,only);islandConstructionPending=task;
    try{return await task;}finally{if(islandConstructionPending===task)islandConstructionPending=null;}
  }
  async function tickIslandAutoSpeed(){
    try{checkFleetZone()}catch(e){return}
    if(window.__YD_STARTER_GENERATION__!==starterGeneration){clearInterval(islandAutoSpeed.timer);islandAutoSpeed.timer=0;return;}
    var g=window.GameGlobalYDXZ,m=g&&g.IslandModel,move=m&&m.moveInfo;
    if(islandAutoSpeed.busy||!m||m.stage!==2||!move||!islandCharacterOnline()||m._pendingSpeedUp)return;
    var key=String(g.actorModel&&g.actorModel.actorID)+"/"+move.departureTime+"/"+move.toBuilding;
    if(key===islandAutoSpeed.lastTrip)return;
    if(key===islandAutoSpeed.retryTrip&&Date.now()<islandAutoSpeed.retryAt)return;
    if(m.isCanSpeedUp&&!m.isCanSpeedUp(false)){
      if(islandAutoSpeed.retryTrip!==key){islandAutoSpeed.retryTrip=key;islandAutoSpeed.retryCount=0;}
      islandAutoSpeed.retryCount++;
      if(islandAutoSpeed.retryCount>=6){islandAutoSpeed.lastTrip=key;}
      else{islandAutoSpeed.retryAt=Date.now()+500;}
      return;
    }
    islandAutoSpeed.busy=true;
    try{
      islandLog("检测到新行军，自动加速拉满：目标"+move.toBuilding);
      var res=await executeIslandFleetCommand("island_speed_max",{});
      if(res&&res.times>0){
        islandAutoSpeed.lastTrip=key;islandAutoSpeed.retryTrip="";islandAutoSpeed.retryCount=0;
      }else{
        if(islandAutoSpeed.retryTrip!==key){islandAutoSpeed.retryTrip=key;islandAutoSpeed.retryCount=0;}
        islandAutoSpeed.retryCount++;
        if(islandAutoSpeed.retryCount>=6)islandAutoSpeed.lastTrip=key;
        else islandAutoSpeed.retryAt=Date.now()+500;
      }
    }catch(e){
      var msg=errorText(e);
      var zeroSent=/^已确认加速0次/.test(msg);
      var uncertain=/超时|待核对|未确认|变化|缺少|配置不符合|刷新核对|处理中/.test(msg);
      if(!zeroSent||uncertain){
        islandAutoSpeed.lastTrip=key;
      }else{
        if(islandAutoSpeed.retryTrip!==key){islandAutoSpeed.retryTrip=key;islandAutoSpeed.retryCount=0;}
        islandAutoSpeed.retryCount++;
        if(islandAutoSpeed.retryCount>=3)islandAutoSpeed.lastTrip=key;
        else islandAutoSpeed.retryAt=Date.now()+800;
      }
      islandLog("本次行军自动加速停止："+msg+"；不会自动重复扣钻");
    }finally{islandAutoSpeed.busy=false;}
  }
  function startIslandAutoSpeed(){if(!islandAutoSpeed.timer)islandAutoSpeed.timer=setInterval(function(){tickIslandAutoSpeed();tickIslandReturn();tickIslandMission();},250);}
  var islandReturnState={target:0,camp:0,busy:false,deadline:0,phase:""};
  var islandIntentToken=0;
  var islandMissionState={target:0,camp:0,busy:false,paused:false,allowAdopt:true,pauseReason:"",phase:""};
  async function requestIslandReturn(g,payload){
    var m=g.IslandModel,scene=g.IslandSceneModel,target=Number(payload.buildingId)||0,path=[];
    function ownShip(id){var b=scene.getBuildingInfo(id),c=scene.getBuildingConfigDataByUid(id);return b&&c&&Number(c.type)===1&&Number(b.camp)===Number(m.camp);}
    if(payload.onlyIfAtHome&&(!m.checkInCampBuild()||m.moveInfo||target&&target!==Number(m.building)))throw new Error("当前位置已变化，请重新发起回营行动");
    if(!target){
      if(ownShip(m.building))target=Number(m.building);
      else {var choices=Object.values(scene.buildings||{}).filter(function(b){return ownShip(b.id);});
        choices.sort(function(a,b){var ax=(a.id>>>16)-(m.building>>>16),ay=(a.id&65535)-(m.building&65535),bx=(b.id>>>16)-(m.building>>>16),by=(b.id&65535)-(m.building&65535);return ax*ax+ay*ay-bx*bx-by*by;});
        for(var ship of choices){var candidate=[];if(m.moveInfo&&Number(m.moveInfo.toBuilding)===Number(ship.id)||m.isCanMoveToBuilding(ship.id,false,candidate)){target=Number(ship.id);path=candidate;break;}}
      }
    }
    if(!target||!ownShip(target))throw new Error("请选择本账号阵营的船舰营地");
    var atHome=Number(m.building)===target&&!m.moveInfo,alreadyMoving=m.moveInfo&&Number(m.moveInfo.toBuilding)===target;
    if(!atHome&&!alreadyMoving&&!path.length&&!m.isCanMoveToBuilding(target,false,path))throw new Error("当前无法回营：正在行军、战斗或没有可达路径");
    if(m.trackBuilding){await islandFleetRpc(m,13123,{id:0});m.setTrackBuilding(0);}
    if(atHome&&m.checkInCampBuild()&&!m._pendingReplenish&&!m._autoReplenishing){islandReturnState.target=0;islandReturnState.resumeTarget=0;var filled=await executeIslandFleetCommand("island_refill",{});islandLog("已在营地："+filled.message);return filled;}
    if(!atHome&&!alreadyMoving){if(path.length<2)throw new Error("回营路径未确认，未发起移动");var reply=await islandFleetRpc(m,13103,{path:path.slice(1)});if(reply.moveInfo){if(Number(reply.moveInfo.toBuilding)!==target)throw new Error("回营目标未确认，请刷新核对");m.updateMove(reply.moveInfo);setTimeout(function(){tickIslandAutoSpeed();},50);}}
    islandReturnState={target:target,camp:m.camp,busy:false,deadline:Date.now()+15*60*1000,phase:"回营途中，抵达后自动补满兵"};
    islandLog("回营已确认：目标"+target+"；到营后自动补满兵");
    return {ok:true,message:"回营已确认，到营后自动补满兵",buildingId:target};
  }
  async function tickIslandReturn(){
    try{checkFleetZone()}catch(e){return}
    var state=islandReturnState;if(!state.target||state.busy)return;
    var g=window.GameGlobalYDXZ,m=g&&g.IslandModel;
    if(window.__YD_STARTER_GENERATION__!==starterGeneration||!m||m.stage!==2||m.camp!==state.camp||Date.now()>state.deadline){state.target=0;state.phase="回营补兵计划已停止";return;}
    if(m.moveInfo){if(Number(m.moveInfo.toBuilding)!==state.target){state.target=0;state.phase="行军目标已变化，取消回营补兵";islandLog(state.phase);}return;}
    if(Number(m.building)!==state.target||!m.checkInCampBuild()||m._pendingReplenish||m._autoReplenishing)return;
    state.busy=true;state.target=0;state.phase="到营，正在补兵";
    try{var result=await executeIslandFleetCommand("island_refill",{});state.phase=result.message;islandLog("回营自动补兵："+result.message);
      if(state.resumeTarget&&islandReturnState===state&&state.resumeToken===islandIntentToken){var next=state.resumeTarget;state.resumeTarget=0;if(m.troops>=m.maxTroops&&Date.now()<=state.deadline){islandLog("补满后继续原进驻目标"+next);var resumed=await executeIslandFleetCommand("island_action",{buildingId:next,afterAutoRefill:true});state.phase=resumed.message;}else islandLog("兵力未补满，停止自动继续进驻");}}
    catch(e){state.phase="回营补兵结果待核对："+errorText(e);islandLog(state.phase+"；不自动重复发送");}
    finally{state.busy=false;}
  }
  var islandRefillPending=null;
  async function refillIslandToFull(g){
    var m=g.IslandModel,ob=g.OpenBoxModel,building=m.building,camp=m.camp,deadline=Date.now()+240000,opened=0;
    function current(){if(window.__YD_STARTER_GENERATION__!==starterGeneration||m.stage!==2||m.camp!==camp||m.building!==building||m.moveInfo||!m.checkInCampBuild())throw new Error("营地或账号状态已变化，停止补兵和开后备箱");}
    if(!m.checkInCampBuild()||m.moveInfo)throw new Error("当前不在己方营地，请先回营再补兵");
    current();
    if(m._pendingReplenish||m._autoReplenishing)throw new Error("游戏正在补兵，请等待本次结果");
    for(var step=0;step<1000;step++){
      current();if(Date.now()>deadline)throw new Error("补兵达到本轮等待上限，已停止，请核对兵力");
      var reserve=await islandFleetRpc(m,13122,{});current();
      if(!m.updateBarracks(reserve.resumeStartTime,reserve.poolValue))throw new Error("预备兵数据未确认");
      if(Number.isFinite(reserve.troops))m.setTroops(reserve.troops);
      var need=Math.max(0,m.maxTroops-m.troops);
      if(!need)return {ok:true,full:true,message:"兵力已补满："+m.troops+"/"+m.maxTroops+"，本轮开后备箱"+opened+"个"};
      var amount=Math.floor(Math.min(need,Math.max(0,Number(reserve.poolValue)||0)));
      if(amount>0){
        current();if(m._pendingReplenish)throw new Error("已有补兵请求处理中，不重复发送");
        var beforeTroops=m.troops,lock={};m._pendingReplenish=lock;
        try{var filled=await islandFleetRpc(m,13115,{count:amount,building:building,targetTroops:Math.min(m.maxTroops,m.troops+amount)});current();if(!m.applyReplenishReply(filled)||m.troops<=beforeTroops)throw new Error("补兵进度未确认，不重复发送");}
        finally{if(m._pendingReplenish===lock)m._pendingReplenish=null;}
        islandLog("补兵已确认："+m.troops+"/"+m.maxTroops);
        if(m.troops>=m.maxTroops)return {ok:true,full:true,message:"兵力已补满："+m.troops+"/"+m.maxTroops+"，本轮开后备箱"+opened+"个"};
        continue;
      }
      var boxIds=[17000000,Number(g.Config.IslandBaseConfig.packBoxItem)||17000002],boxId=0,stock=0;
      for(var id of boxIds){var n=Math.floor(Number(ob.getItemCountById(id))||0);if(n>0){boxId=id;stock=n;break;}}
      if(!boxId){var exhausted="后备箱已耗尽，当前兵力"+m.troops+"/"+m.maxTroops+"，未补满，停止进驻";islandLog(exhausted);return {ok:true,full:false,message:exhausted};}
      var count=Math.min(1000,stock);current();
      var supply=await islandFleetRpc(m,13116,{count:count,boxId:boxId});current();
      if(!Number.isFinite(supply.poolValue)||supply.poolValue<=0||!m.updateBarracks(supply.resumeStartTime,supply.poolValue))throw new Error("后备箱回包未确认兵池增加，不重复开箱");
      opened+=count;islandLog("后备箱已确认开启：道具"+boxId+" ×"+count+"，累计"+opened+"，继续补满兵");
      for(var wait=0;wait<20&&Number(ob.getItemCountById(boxId))>=stock;wait++)await sleep(100);
      if(Number(ob.getItemCountById(boxId))>=stock)throw new Error("后备箱库存消耗未确认，不重复开箱");
    }
    throw new Error("补兵达到本轮操作上限，已停止，请核对兵力和后备箱");
  }
  async function runIslandRefill(g){
    if(islandRefillPending)return islandRefillPending;
    var task=refillIslandToFull(g);islandRefillPending=task;
    try{return await task;}finally{if(islandRefillPending===task)islandRefillPending=null;}
  }
  async function recoverIslandTroops(g,target){
    var m=g.IslandModel,intent=islandIntentToken;
    function valid(){if(intent!==islandIntentToken||m.trackBuilding&&Number(m.trackBuilding)!==Number(target))throw new Error("进驻目标已变化，不恢复旧目标");}
    if(m.checkInCampBuild()&&!m.moveInfo){
      if(m.trackBuilding){await islandFleetRpc(m,13123,{id:0});m.setTrackBuilding(0);}
      var fill=await runIslandRefill(g);valid();if(!fill.full)throw new Error(fill.message);
      islandLog("自动补兵完成，继续原进驻目标"+target);
      return executeIslandFleetCommand("island_action",{buildingId:target,afterAutoRefill:true});
    }
    var home=await requestIslandReturn(g,{});valid();
    if(!islandReturnState.target){if(m.troops<m.maxTroops)throw new Error(home.message+"；兵力未补满，停止进驻");return executeIslandFleetCommand("island_action",{buildingId:target,afterAutoRefill:true});}
    islandReturnState.resumeTarget=target;islandReturnState.resumeToken=intent;islandLog("兵力不足，先回营补满，再继续原目标"+target);
    return {ok:true,message:"兵力不足，已安排回营补满后继续原目标",buildingId:target,deferred:true};
  }
  async function tickIslandMission(){
    try{checkFleetZone()}catch(e){return}
    var g=window.GameGlobalYDXZ,m=g&&g.IslandModel,state=islandMissionState;
    if(window.__YD_STARTER_GENERATION__!==starterGeneration||!m||m.stage!==2||!islandCharacterOnline())return;
    if(state.camp&&state.camp!==m.camp){state.target=0;state.paused=false;}state.camp=m.camp;
    if(state.allowAdopt){state.allowAdopt=false;if(!state.target&&m.trackBuilding)state.target=Number(m.trackBuilding);}
    if(state.target&&m.trackBuilding&&Number(m.trackBuilding)!==state.target){state.target=0;return;}
    if(state.busy||islandRefillPending||islandReturnState.target||islandReturnState.busy||m.moveInfo||!m.checkInCampBuild()||m._pendingReplenish||m._autoReplenishing)return;
    if(state.paused){
      var box=Number(g.Config.IslandBaseConfig.packBoxItem)||17000002;
      if(state.pauseReason!=="empty"||!(m.barracksTroops>0||g.OpenBoxModel.getItemCountById(17000000)>0||g.OpenBoxModel.getItemCountById(box)>0))return;
      state.paused=false;
    }
    if(m.troops>=m.maxTroops&&(!state.target||m.trackBuilding))return;
    if(Number(m.building)===state.target&&m.troops>=m.maxTroops)return;
    state.busy=true;state.phase="检测到营地缺兵，自动补满";
    try{
      islandLog(state.phase+(state.target?"后继续目标"+state.target:""));
      if(state.target){var resumed=await recoverIslandTroops(g,state.target);state.phase=resumed.message;}
      else {var fill=await runIslandRefill(g);state.phase=fill.message;islandLog("营地自动补兵："+fill.message);if(!fill.full){state.paused=true;state.pauseReason="empty";}}
    }catch(e){state.paused=true;state.pauseReason=/耗尽/.test(errorText(e))?"empty":"uncertain";state.phase="营地自动补兵暂停："+errorText(e);islandLog(state.phase);}
    finally{state.busy=false;}
  }
  var islandShipClaimPending=null;
  async function claimIslandShipRewards(g,afterBuild){
    var m=g.IslandModel,camp=m.camp;
    function current(){if(window.__YD_STARTER_GENERATION__!==starterGeneration||m.stage!==2||m.camp!==camp)throw new Error("海岛状态已变化，停止领取船升级奖励");}
    current();
    if(!afterBuild||!m.campInfo){var read=await islandFleetRpc(m,13108,{});current();if(!read.info||Number(read.info.camp)!==Number(camp))throw new Error("船升级奖励信息未确认");m._campInfo=read.info;}
    if(!(Number(m.campInfo.rewardCount)>0))return {ok:true,message:"暂无可领取的船升级奖励"};
    var reward=await islandFleetRpc(m,13124,{});current();
    if(!Array.isArray(reward.rewards))throw new Error("船升级奖励回包未确认，不重复领取");
    m._campInfo.rewardCount=0;
    var text=reward.rewards.length?"船升级奖励已领取："+reward.rewards.length+"项":"暂无可领取的船升级奖励";
    islandLog(text);return {ok:true,message:text,rewards:reward.rewards};
  }
  async function runIslandShipClaim(g,afterBuild){
    if(islandShipClaimPending)return islandShipClaimPending;
    var task=(async function(){if(islandConstructionPending)await islandConstructionPending;return claimIslandShipRewards(g,afterBuild);})();islandShipClaimPending=task;
    try{return await task;}finally{if(islandShipClaimPending===task)islandShipClaimPending=null;}
  }
  async function executeIslandFleetCommand(action,payload) {
    var g=window.GameGlobalYDXZ,m=g&&g.IslandModel,scene=g&&g.IslandSceneModel;
    if(action==="island_login")return loginIslandAccount(payload);
    if(action==="island_login_cancel"){islandLoginState.token++;islandLoginState.running=false;islandLoginState.phase="已取消上线";return {ok:true};}
    if(!m||!scene)throw new Error("请先登录游戏并重注最新脚本");
    if(action==="island_snapshot")return islandFleetSnapshot();
    if(action==="island_automation"){startIslandAutoSpeed();tickIslandAutoSpeed();return {ok:true,message:"每次行军自动加速已开启"};}
    if(action==="island_auto_speed_tick"){startIslandAutoSpeed();tickIslandAutoSpeed();return {ok:true};}
    if(action==="island_redeem")return redeemIslandGift(g);
    if(action==="island_mode")return setIslandOnlyMode(payload.enabled);
    if(action==="role_rename"){
      var name=String(payload.name||"").trim();if(!name||name.length>24)throw new Error("昵称须为1至24个字符，实际限制以游戏返回为准");
      var reply=await islandFleetRpc(g.OpenBoxModel,10210,{name:name,userChange:true});
      g.OpenBoxModel.info.name=name;g.OpenBoxModel.info.nameChanged=true;
      return {ok:true,message:"游戏昵称已确认修改",name:name};
    }
    if(action==="island_detail"){
      var uid=Number(payload.buildingId);
      if(!g.IslandSceneModel._isEnterScene||!g.IslandSceneModel.getBuildingInfo(uid))throw new Error("战场目标未加载");
      var response=await islandFleetRpc(m,13105,{id:uid}),detail=response.detailInfo;
      if(!detail||Number(detail.id)!==uid)throw new Error("未取得目标队列");
      var players=Object.values(detail.players||{}),def=players.filter(function(p){return p.camp==detail.camp;}).length;
      var now=Number(window.GameServer&&window.GameServer.serverTimeMilli)||Date.now();
      return {ok:true,attackers:players.filter(p=>Number(p.camp)!==Number(detail.camp)).map(p=>({name:String(p.name||'匿名'),server:String(p.serverName||''),troops:p.troops??null,maxTroops:p.maxTroops??null,power:p.power??null})),attack:players.length-def,defense:def+Object.keys(detail.monsters||{}).length,battle:(detail.battleInfos||[]).filter(function(pair){return Number(pair.endTime)>now+1000;}).length*2};
    }
    if(action==="island_refresh"){
      if(!m.isEntryOpen())return islandFleetSnapshot();
      await ensureIslandSceneLoaded(g); if(payload.openView)g.IslandSceneModel.openIslandMapView();
      return islandFleetSnapshot();
    }
    if(action==="island_purchase"){
      var snap=islandFleetSnapshot(),pack=snap.packs.find(function(p){return p.id===Number(payload.packId);}),count=payload.actualRemaining===true?pack&&pack.remaining:Number(payload.count);
      if(!pack||!pack.available)throw new Error("该海岛礼包当前不可购买");
      if(m.stage!==2)throw new Error("海岛未在战斗期，暂不购买");
      if(payload.actualRemaining===true&&count===0)return {ok:true,message:pack.name+" 已购满，跳过"};
      if(!Number.isSafeInteger(count)||count<1||count>999)throw new Error("未读取到有效剩余份数，请刷新礼包数据");
      if(pack.remaining!==null&&count>pack.remaining)throw new Error("购买数量超过该账号剩余限购");
      if(pack.price>0){var paid=await voucherPayOnce(pack.payId,count,pack.name);if(!paid||!paid.ok)throw new Error(paid&&paid.reason||"购买未确认");}
      else {
        if(pack.costs.some(function(c){return Number(g.OpenBoxModel.getItemCountById(c.id))<c.count*count;}))throw new Error("礼包所需钻石或材料不足");
        await artifactDailyNative(g.OpenBoxModel,"sendBuyItem",[pack.goodsId,count],10020);
      }
      islandLog("购买成功："+pack.name+" ×"+count+"；"+(pack.price?"代金券 "+pack.price*count:pack.costs.map(function(c){return "道具"+c.id+" ×"+c.count*count;}).join(" / ")));
      return {ok:true,message:pack.name+" ×"+count+" 已购买"};
    }
    if(m.stage!==2||!m.isEntryOpen())throw new Error("海岛当前未开放战斗："+m.getEntryOpenText());
    await ensureIslandSceneLoaded(g);
    if(["island_action","island_occupy","island_defend","island_return_refill","island_stop"].indexOf(action)>=0&&!payload.afterAutoRefill){islandIntentToken++;islandMissionState.target=0;islandMissionState.paused=false;islandMissionState.allowAdopt=false;}
    if(action==="island_claim_ship")return runIslandShipClaim(g,payload.afterBuild===true);
    if(action==="island_return_refill")return requestIslandReturn(g,payload);
    if(action==="island_build"||action==="island_construct")return runIslandConstruction(g,action==="island_construct");
    if(action==="island_refill"){var refill=await runIslandRefill(g);if(refill.full)islandMissionState.paused=false;return refill;}
    if(action==="island_speed_max"){
      var times=0,spent=0,cost=g.Config.IslandBaseConfig.speedUpCost,trip=m.moveInfo;
      if(!trip)return {ok:true,message:"当前没有行军，无需加速"};
      var departure=trip.departureTime,destination=trip.toBuilding,speedDeadline=Date.now()+60000;
      try{for(var speedStep=0;speedStep<32;speedStep++){
        if(window.__YD_STARTER_GENERATION__!==starterGeneration)throw new Error("脚本已更新，加速已停止");
        if(Date.now()>=speedDeadline)break;
        var move=m.moveInfo;if(!move||move.departureTime!==departure||move.toBuilding!==destination)break;
        if(!m.isCanSpeedUp(false))break;
        if(m._pendingSpeedUp)throw new Error("已有加速请求处理中，请刷新核对");
        if(!cost||Number(cost.id)!==10300000||Number(cost.count)<=0)throw new Error("加速费用配置不符合钻石加速，已停止");
        var uses=(move.useTimes||[]).length,beforeArrival=Number(move.arriveTime),speedLock={};m._pendingSpeedUp=speedLock;
        try{var accelerated=null;
          for(var retry=0;retry<6;retry++){
            try{accelerated=await islandFleetRpc(m,13104,{departure:String(departure),destination:destination,uses:uses});break;}
            catch(rpcErr){
              var rpcMsg=errorText(rpcErr);
              if(!/cross_battle_retry|action_rate_limited/i.test(rpcMsg)||retry>=5)throw rpcErr;
              var waitMs=350+retry*250;
              islandLog("行军加速遇到服务端繁忙（"+rpcMsg+"），"+waitMs+"ms后重试（"+(retry+1)+"/5）");
              await sleep(waitMs);
              var latestMove=m.moveInfo;
              if(!latestMove||latestMove.departureTime!==departure||latestMove.toBuilding!==destination)break;
              uses=(latestMove.useTimes||[]).length;
              beforeArrival=Number(latestMove.arriveTime);
            }
          }
          if(!accelerated)break;
          if(!Object.prototype.hasOwnProperty.call(accelerated,"moveInfo"))throw new Error("加速回包缺少行军数据，请刷新核对");
          var nextMove=accelerated.moveInfo;
          if(nextMove&&(nextMove.departureTime!==departure||nextMove.toBuilding!==destination))throw new Error("行军目标已变化，请刷新核对");
          if(nextMove&&((nextMove.useTimes||[]).length<=uses||Number(nextMove.arriveTime)>=beforeArrival))throw new Error("加速状态未确认变化，请刷新核对");
          var currentMove=m.moveInfo;if(currentMove&&currentMove.departureTime===departure&&currentMove.toBuilding===destination){
            var self=scene.movePlayers&&g.actorModel&&scene.movePlayers[g.actorModel.actorID];
            if(self&&scene.onMovePlayerInfoRequest)scene.onMovePlayerInfoRequest({movePlayer:Object.assign({},self,{moveInfo:nextMove})});else m.updateMove(nextMove);
          }
          times++;spent+=Number(cost.count);islandLog("行军加速第"+times+"次确认，消耗"+cost.count+"钻石，累计"+spent+"钻石；到达时间 "+(nextMove?new Date(nextMove.arriveTime).toLocaleTimeString():"已到达"));
        }finally{if(m._pendingSpeedUp===speedLock)m._pendingSpeedUp=null;}
        await sleep(200);
      }
      }catch(e){throw new Error("已确认加速"+times+"次，消耗"+spent+"钻石；"+errorText(e));}
      var speedText="加速结束："+times+"次，消耗"+spent+"钻石；"+(speedStep>=32||Date.now()>=speedDeadline?"本轮保护上限已到，已停止追加加速":m.moveInfo?"已达当前可加速上限或钻石不足":"已结束行军");islandLog(speedText);return {ok:true,message:speedText,times:times,spent:spent};
    }
    if(action==="island_stop"){islandReturnState.target=0;islandReturnState.resumeTarget=0;await islandFleetRpc(m,13123,{id:0});m.setTrackBuilding(0);return {ok:true,message:"已停止自动支援；在途行军仍按游戏规则继续"};}
    var target=Number(payload.buildingId),b=scene.getBuildingInfo(target),row=b&&scene.getBuildingConfigDataByUid(target);
    if(action==="island_action"&&!payload.afterAutoRefill)islandReturnState.resumeTarget=0;
    if(action==="island_action"&&b&&row&&Number(row.type)===1&&Number(b.camp)===Number(m.camp))return requestIslandReturn(g,{buildingId:target});
    if(action==="island_action")action=b&&Number(b.camp)===Number(m.camp)?"island_defend":"island_occupy";
    if(!b||!row||[1,2,3].indexOf(Number(row.type))<0)throw new Error("请选择当前地图中有效的矿点、祭坛或舰船");
    if(action!=="island_occupy"&&action!=="island_defend")throw new Error("不支持的海岛指令");
    if(action==="island_defend"&&Number(b.camp)!==Number(m.camp))throw new Error("防守目标不属于本账号阵营，已跳过");
    if(action==="island_occupy"&&Number(b.camp)===Number(m.camp))throw new Error("矿点已属于本账号阵营，请使用防守");
    if(!payload.afterAutoRefill&&((Number(m.troops)<=0)||(m.checkInCampBuild()&&!m.moveInfo&&m.troops<m.maxTroops)))return recoverIslandTroops(g,target);
    if(Number(m.troops)<=0)throw new Error("自动补兵后兵力仍不足，停止进驻");
    if(Number(m.building)!==target&&!m.isCanMoveToBuilding(target,false,[]))throw new Error("当前无法前往：行军中、战斗中、保护期或无可达路径");
    // 使用原生追踪逻辑完成行军、到达排队和攻击；同阵营驻守由游戏自动防守。
    await islandFleetRpc(m,13123,{id:target});
    if(window.__YD_STARTER_GENERATION__!==starterGeneration)throw new Error("脚本已更新，请刷新核对追踪状态");
    islandReturnState.target=0;islandMissionState={target:target,camp:m.camp,busy:false,paused:false,allowAdopt:false,pauseReason:"",phase:"目标追踪中"};m.setTrackBuilding(target);
    setTimeout(function(){tickIslandAutoSpeed();},300);setTimeout(function(){tickIslandAutoSpeed();},1000);
    return {ok:true,message:(action==="island_occupy"?"占领":"防守")+"指令已确认，后续由游戏原生行军执行",buildingId:target};
  }

  function executeFleetCommand(action, payload) {
    if(zoneReady&&["fill_and_start","start_starter","island_login"].includes(action))return zoneReady.then(function(){if(zoneDisposed||starterGeneration!==window.__YD_STARTER_GENERATION__)return {ok:false,reason:zoneDeniedText};return executeFleetCommand(action,payload)});
    if(!['stop_starter','stop_daily','specialist_stop','island_mode','island_stop','island_login_cancel'].includes(action)&&action!=="set_recruit_caps")try{checkFleetZone(payload&&payload.server)}catch(e){return {ok:false,reason:e.message}}
    payload = payload || {};
    if(action==="resume_connected")return reconnectTasks();
    if(action==="avatar_list"||action==="avatar_set")return avatarCommand(action,payload).catch(e=>({ok:false,reason:errorText(e)}));
    if(/^island_|^role_rename$/.test(action))return executeIslandFleetCommand(action,payload).catch(function(e){islandLog(action+" 失败："+errorText(e));return {ok:false,reason:errorText(e)};});
    if(islandOnlyMode&&["fill_and_start","start_starter","start_daily","specialist_start"].indexOf(action)>=0)return {ok:false,reason:"纯海岛模式已开启，请先切回普通模式"};
    if(action==="set_recruit_caps"){
      if(panel&&typeof payload.fastChest==="boolean"){
        const fast=panel.querySelector("#ys_fast_open");
        if(fast){fast.checked=payload.fastChest;updateFeatureButtons();syncChestMaxOptionVisibility();}
      }
      var prevCaps = Object.assign({}, recruitPowerCaps);
      recruitPowerCaps={campEnabled:payload.campEnabled===true,meritIds:Array.isArray(payload.meritIds)?[...new Set(payload.meritIds.map(Number))]:[],warlordWan:Math.max(0,Math.min(100000000,Number(payload.warlordWan)||0)),rarityWan:Math.max(0,Math.min(100000000,Number(payload.rarityWan)||0)),petMainLv:Math.max(1,Math.min(1000,Number(payload.petMainLv)||500)),petAssistLv:Math.max(1,Math.min(1000,Number(payload.petAssistLv)||300)),fastChest:payload.fastChest===true,einherjarMode:["red_or_color","all_color","all_color_atk"].indexOf(payload.einherjarMode)>=0?payload.einherjarMode:"red_or_color"};
      try{window.localStorage.setItem("yd_starter_recruit_power_caps",JSON.stringify(recruitPowerCaps));}catch(e){}
      addLog("总控台已下发目标：群雄 "+(recruitPowerCaps.warlordWan||"不限")+"万 / 秘宝 "+(recruitPowerCaps.rarityWan||"不限")+"万 / 魔兽主"+recruitPowerCaps.petMainLv+"助"+recruitPowerCaps.petAssistLv+"级 / 战魂 "+recruitPowerCaps.einherjarMode,"info");
      // 动态调整目标后，若对应模块未达新目标且已结束，自动拉起续跑
      try {
        var gCap = window.GameGlobalYDXZ;
        if (gCap && gCap.OpenBoxModel && !islandOnlyMode && !(specialistState && specialistState.running)) {
          var selCap = loadDailySelection();
          var toResume = [];
          function isTaskRunning(id) { return !!(dailyBatchState && dailyBatchState.runningFlags && dailyBatchState.runningFlags[id]); }
          // 1. 魔兽目标
          var pmCap = gCap.PetModel;
          if (pmCap && selCap["pet_auto_enhance"] !== false && !isTaskRunning("pet_auto_enhance")) {
            var mainP = pmCap.petSlot && Number(pmCap.petSlot.uid) > 0 ? pmCap.petSlot : null;
            var mainOk = !!(mainP && Number(mainP.lv || 0) >= Number(recruitPowerCaps.petMainLv || 500));
            var assistOk = monsterAssistsGoalReached(gCap, Number(recruitPowerCaps.petAssistLv || 300));
            if (!mainOk || !assistOk) toResume.push({ id: "pet_auto_enhance", name: "魔兽养成", fn: runPetAutoEnhance });
          }
          // 2. 群雄目标调高或改为不限
          var wlRaised = (recruitPowerCaps.warlordWan === 0 && prevCaps.warlordWan > 0) || (recruitPowerCaps.warlordWan > (prevCaps.warlordWan || 0));
          if (wlRaised && !recruitCapReached(gCap, "warlord")) {
            if (selCap["warlord_auto_recruit"] !== false && !isTaskRunning("warlord_auto_recruit")) toResume.push({ id: "warlord_auto_recruit", name: "群雄招募", fn: runWarlordAutoRecruit });
            if (selCap["warlord_auto_train"] !== false && !isTaskRunning("warlord_auto_train")) toResume.push({ id: "warlord_auto_train", name: "群雄培养", fn: runWarlordAutoTrain });
          }
          // 3. 秘宝目标调高或改为不限
          var rlRaised = (recruitPowerCaps.rarityWan === 0 && prevCaps.rarityWan > 0) || (recruitPowerCaps.rarityWan > (prevCaps.rarityWan || 0));
          if (rlRaised && !recruitCapReached(gCap, "rarity")) {
            if (selCap["rarity_auto_recruit"] !== false && !isTaskRunning("rarity_auto_recruit")) toResume.push({ id: "rarity_auto_recruit", name: "秘宝招募", fn: runRarityAutoRecruit });
            if (selCap["rarity_auto_train"] !== false && !isTaskRunning("rarity_auto_train")) toResume.push({ id: "rarity_auto_train", name: "秘宝培养", fn: runRarityAutoTrain });
          }
          // 4. 战魂洗练模式切换（如切到全彩或全彩+攻击加成）
          if (recruitPowerCaps.einherjarMode !== prevCaps.einherjarMode && selCap["pagoda_einherjar48"] !== false && !isTaskRunning("pagoda_einherjar48")) {
            toResume.push({ id: "pagoda_einherjar48", name: "战魂洗练", fn: runPagoda48AndEinherjar });
          }
          if (toResume.length) {
            if (dailyBatchState && dailyBatchState.running) {
              var curTok = "daily:" + dailyBatchState.token;
              toResume.forEach(function (t) {
                dailyBatchState.runningFlags[t.id] = true;
                addLog("总控台更新目标，自动拉起[" + t.name + "]续跑", "info");
                t.fn(gCap, curTok).catch(function (e) { addLog(t.name + "续跑异常：" + errorText(e), "warn"); }).finally(function () {
                  if (dailyBatchState && dailyBatchState.runningFlags) delete dailyBatchState.runningFlags[t.id];
                });
              });
            } else {
              addLog("总控台更新目标，自动启动：" + toResume.map(function (t) { return t.name; }).join("、"), "info");
              runSelectedDailyTasks(toResume.map(function (t) { return t.id; }));
            }
          }
        }
      } catch (e) {}
      return {ok:true};
    }
    if(action==="specialist_info") {try{return specialistInfo(payload.type);}catch(e){return {ok:false,reason:errorText(e)};}}
    if(action==="specialist_stop"){specialistState.cancelled=true;specialistState.token++;specialistState.message="已请求停止，等待当前操作结束";return {ok:true};}
    if(action==="specialist_start"){
      if(specialistState.running)return {ok:false,reason:"该账号已有专项正在执行，请先停止"};
      try{specialistInfo(payload.type);}catch(e){return {ok:false,reason:errorText(e)};}
      specialistState={running:true,logs:[],token:specialistState.token+1,type:payload.type,phase:"准备中",message:"准备中",voucherSpent:0,voucherBudget:Math.max(0,Math.min(1000000000,Number(payload.voucherBudget)||0)),diamondBudget:Math.max(0,Math.min(1000000000,Number(payload.diamondBudget)||0)),startedAt:Date.now(),cfg:null,packs:{}};
      runSpecialist(payload.type,payload);return {ok:true};
    }
    if(specialistState.running&&["start_daily","fill_and_start","start_starter","sync_cfg"].indexOf(action)>=0)return {ok:false,reason:"专项强化运行中，请先停止专项"};
    if (action === "ping") {
      var snap = getFleetSnapshot();
      fleetState.peers[FLEET_TAB_ID] = snap;
      sendFleetMessage({ type: "hb", data: snap });
      return { ok: true };
    }
    if (action === "fill_and_start") {
      if (!panel) openPanel();
      try {
        var accIn = panel && panel.querySelector("#ys_account");
        var pwdIn = panel && panel.querySelector("#ys_password");
        var invIn = panel && panel.querySelector("#ys_invite");
        var srvIn = panel && panel.querySelector("#ys_server");
        if (accIn && payload.account != null) accIn.value = String(payload.account);
        if (pwdIn && payload.password != null) pwdIn.value = String(payload.password);
        if (invIn && payload.invite != null) invIn.value = String(payload.invite);
        if (srvIn && payload.server) {
          var wantSrv = String(payload.server).trim();
          for (var si = 0; si < srvIn.options.length; si++) {
            var opt = srvIn.options[si];
            if (String(opt.value) === wantSrv || String(opt.textContent || "").indexOf(wantSrv) >= 0) {
              srvIn.selectedIndex = si;
              break;
            }
          }
        }
      } catch (e) {}
      if (!running && startButton) {
        addLog("总控台远程指令：自动填号并启动起号", "success");
        startButton.click();
      }
      return { ok: true };
    }
    if (action === "start_starter") {
      if (!panel) openPanel();
      if (!running && startButton) {
        addLog("总控台远程指令：开始起号", "success");
        startButton.click();
      }
      return { ok: true };
    }
    if (action === "stop_starter") {
      if (running) {
        stopReason = "总控台远程停止";
        saveResume({main:false});
        runToken++;
        running = false;
        setStatus("总控台已停止起号", "warn");
        addLog("总控台远程指令：停止起号", "warn");
      }
      return { ok: true };
    }
    if (action === "start_daily") {
      if (!panel) openPanel();
      if (!dailyBatchState.running) {
        addLog("总控台远程指令：启动日常任务清单批量执行", "success");
        var sel = loadDailySelection();
        var ids = Object.keys(sel).filter(function (k) { return sel[k]; });
        if (ids.length) runSelectedDailyTasks(ids);
      }
      return { ok: true };
    }
    if (action === "stop_daily") {
      if (dailyBatchState.running) {
        saveResume({daily:false,handled:true,pending:[],inflight:[]});
        dailyBatchState.running = false;
        dailyBatchState.token += 1;
        addLog("总控台远程指令：停止日常任务批量执行", "warn");
      }
      return { ok: true };
    }
    if (action === "sync_cfg") {
      try {
        if (payload.selection) saveDailySelection(payload.selection);
        if (payload.advCfg) saveDailyAdvCfg(payload.advCfg);
        addLog("总控台远程指令：已同步最新日常任务与高级配置", "success");
      } catch (e) {}
      return { ok: true };
    }
    return { ok: false, reason: "unknown_action" };
  }

  function initFleetChannel() {
    if (fleetState.channel) return;
    if (typeof window.BroadcastChannel === "function") {
      try {
        var ch = new BroadcastChannel(FLEET_CHANNEL_NAME);
        ch.onmessage = function (ev) {
          var msg = ev && ev.data;
          if (!msg || typeof msg !== "object") return;
          if (msg.type === "hb" && msg.data && msg.data.tabId) {
            fleetState.peers[msg.data.tabId] = msg.data;
            updateFleetOnlineBadge();
          } else if (msg.type === "bye" && msg.tabId) {
            delete fleetState.peers[msg.tabId];
            updateFleetOnlineBadge();
          } else if (msg.type === "cmd") {
            if (msg.target === "all" || msg.target === FLEET_TAB_ID) {
              executeFleetCommand(msg.action, msg.payload);
            }
          }
        };
        fleetState.channel = ch;
      } catch (e) {}
    }
    function hbLoop() {
      if(window.__YD_STARTER_GENERATION__!==starterGeneration)return;
      var snap = getFleetSnapshot();
      fleetState.peers[FLEET_TAB_ID] = snap;
      sendFleetMessage({ type: "hb", data: snap });
      updateFleetOnlineBadge();
      fleetState.hbTimer = workerSetTimeout(hbLoop, fleetLite?6000:2000);
    }
    hbLoop();
    sendFleetMessage({ type: "cmd", target: "all", action: "ping" });
    window.addEventListener("beforeunload", function () {
      sendFleetMessage({ type: "bye", tabId: FLEET_TAB_ID });
    });
  }

  function openFleetConsole() {
    var old = document.getElementById("yd_fleet_console_panel");
    if (old) {
      old.remove();
      if (fleetState.uiTimer) { workerClearTimeout(fleetState.uiTimer); fleetState.uiTimer = null; }
      return;
    }
    sendFleetMessage({ type: "cmd", target: "all", action: "ping" });
    var box = document.createElement("div");
    box.id = "yd_fleet_console_panel";
    box.style.cssText =
      "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483645;" +
      "width:min(94vw,980px);max-height:86vh;display:flex;flex-direction:column;" +
      "border:1px solid #7ab6ff;border-radius:12px;background:#0c141d;color:#e3f0ff;" +
      "box-shadow:0 16px 48px rgba(0,0,0,.78);font:12px/1.45 sans-serif;overflow:hidden";
    box.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#132338;border-bottom:1px solid #2b4568;gap:8px;flex-wrap:wrap'>" +
        "<div>" +
          "<strong style='font-size:15px;color:#b8d8ff'>多号起号总控台（同浏览器多标签页互联）</strong>" +
          "<span id='yf_summary' style='margin-left:10px;color:#9fd8ff;font-size:12px'></span>" +
        "</div>" +
        "<div style='display:flex;gap:6px;flex-wrap:wrap'>" +
          "<button id='yf_all_start' type='button' style='padding:5px 10px;border:1px solid #78d88a;border-radius:6px;background:#1f5732;color:#eaffed;font-weight:bold;cursor:pointer'>全部开始起号</button>" +
          "<button id='yf_all_stop' type='button' style='padding:5px 10px;border:1px solid #e07a70;border-radius:6px;background:#682924;color:#ffecea;font-weight:bold;cursor:pointer'>全部停止起号</button>" +
          "<button id='yf_all_daily' type='button' style='padding:5px 10px;border:1px solid #e6c26b;border-radius:6px;background:#59401a;color:#fff0c7;font-weight:bold;cursor:pointer'>全部跑日常</button>" +
          "<button id='yf_all_daily_stop' type='button' style='padding:5px 10px;border:1px solid #a0a8b0;border-radius:6px;background:#353d47;color:#eef3f7;cursor:pointer'>全部停日常</button>" +
          "<button id='yf_sync_cfg' type='button' style='padding:5px 10px;border:1px solid #7ab6ff;border-radius:6px;background:#1d3b66;color:#e3f0ff;cursor:pointer'>同步本页配置到全部</button>" +
          "<button id='yf_close' type='button' style='padding:5px 10px;border:1px solid #6b7b8c;border-radius:6px;background:#222c36;color:#d6e2ed;cursor:pointer'>关闭</button>" +
        "</div>" +
      "</div>" +
      "<div style='padding:10px 14px;overflow:auto;flex:1'>" +
        "<div style='font-size:11px;color:#8fb0d4;margin-bottom:8px'>提示：每个游戏标签页粘贴加载同一套脚本后会自动上线；已启用 Web Worker 后台防节流保活。若要多号完全隔离不串号且彻底禁用浏览器后台降频，可使用配套便携多开 .exe 启动器。</div>" +
        "<table style='width:100%;border-collapse:collapse;font-size:12px'>" +
          "<thead><tr style='background:#152538;color:#9fc7f0;text-align:left'>" +
            "<th style='padding:6px 8px;border-bottom:1px solid #29415e'>账号 / 角色</th>" +
            "<th style='padding:6px 8px;border-bottom:1px solid #29415e'>区服</th>" +
            "<th style='padding:6px 8px;border-bottom:1px solid #29415e'>等级 / 战力</th>" +
            "<th style='padding:6px 8px;border-bottom:1px solid #29415e'>运行状态</th>" +
            "<th style='padding:6px 8px;border-bottom:1px solid #29415e'>当前进度</th>" +
            "<th style='padding:6px 8px;border-bottom:1px solid #29415e'>单号操作</th>" +
          "</tr></thead>" +
          "<tbody id='yf_tbody'></tbody>" +
        "</table>" +
        "<div style='margin-top:10px;border:1px solid #28405c;border-radius:8px;background:#081018;padding:8px 10px'>" +
          "<div id='yf_log_title' style='color:#9fc7f0;font-weight:bold;margin-bottom:6px'>实时日志</div>" +
          "<div id='yf_log_body' style='max-height:160px;overflow:auto;font:11px/1.45 monospace;color:#b8d4e8;white-space:pre-wrap'></div>" +
        "</div>" +
      "</div>";
    document.body.appendChild(box);

    function dispatchCmd(target, action, payload) {
      if (target === "all" || target === FLEET_TAB_ID) {
        executeFleetCommand(action, payload);
      }
      sendFleetMessage({ type: "cmd", target: target, action: action, payload: payload });
    }

    box.querySelector("#yf_close").onclick = function () {
      if (fleetState.uiTimer) { workerClearTimeout(fleetState.uiTimer); fleetState.uiTimer = null; }
      box.remove();
    };
    box.querySelector("#yf_all_start").onclick = function () { dispatchCmd("all", "start_starter"); };
    box.querySelector("#yf_all_stop").onclick = function () { dispatchCmd("all", "stop_starter"); };
    box.querySelector("#yf_all_daily").onclick = function () { dispatchCmd("all", "start_daily"); };
    box.querySelector("#yf_all_daily_stop").onclick = function () { dispatchCmd("all", "stop_daily"); };
    box.querySelector("#yf_sync_cfg").onclick = function () {
      dispatchCmd("all", "sync_cfg", { selection: loadDailySelection(), advCfg: loadDailyAdvCfg() });
      addLog("多号总控台：已将本页日常勾选与高级配置广播同步到全部在线标签页", "success");
    };

    function renderFleet() {
      if (!document.getElementById("yd_fleet_console_panel")) return;
      var now = Date.now();
      fleetState.peers[FLEET_TAB_ID] = getFleetSnapshot();
      var list = Object.keys(fleetState.peers).map(function (id) { return fleetState.peers[id]; })
        .filter(function (p) { return p && now - (p.ts || 0) < 35000; })
        .sort(function (a, b) {
          if (a.tabId === FLEET_TAB_ID) return -1;
          if (b.tabId === FLEET_TAB_ID) return 1;
          return String(a.account || "").localeCompare(String(b.account || ""));
        });
      var onlineCnt = 0, runCnt = 0, dailyCnt = 0;
      list.forEach(function (p) {
        if (now - (p.ts || 0) < 12000) onlineCnt++;
        if (p.running) runCnt++;
        if (p.dailyRunning) dailyCnt++;
      });
      var sumEl = box.querySelector("#yf_summary");
      if (sumEl) sumEl.textContent = "在线 " + onlineCnt + " 页签 · 起号中 " + runCnt + " · 日常中 " + dailyCnt;
      var tbody = box.querySelector("#yf_tbody");
      if (tbody) {
        tbody.innerHTML = list.map(function (p) {
          var isSelf = p.tabId === FLEET_TAB_ID;
          var stale = (now - (p.ts || 0)) >= 12000;
          var stBadges = [];
          if (stale) stBadges.push("<span style='color:#ff9b9b'>离线/休眠</span>");
          else {
            stBadges.push(p.running ? "<span style='color:#7ee08f'>起号中</span>" : "<span style='color:#9fb3c4'>起号待命</span>");
            if (p.dailyRunning) stBadges.push("<span style='color:#ffd27a'>日常(" + (p.dailyActiveCount || 0) + ")</span>");
            stBadges.push(p.hidden ? "<span style='color:#9fd8ff'>后台</span>" : "<span style='color:#a8df9b'>前台</span>");
          }
          var pwrStr = p.power > 0 ? (p.power >= 10000 ? (p.power / 10000).toFixed(1) + "万" : String(p.power)) : "-";
          return "<tr style='border-bottom:1px solid #1c2f45;background:" + (p.tabId === fleetState.selectedLogTabId ? "#152a42" : "transparent") + "'>" +
            "<td style='padding:6px 8px'>" + (isSelf ? "<b style='color:#7ee08f'>[本页]</b> " : "") + escapeHtml(p.account || "-") +
              (p.roleName && p.roleName !== p.account ? (" <span style='color:#8fb0d4'>(" + escapeHtml(p.roleName) + ")</span>") : "") + "</td>" +
            "<td style='padding:6px 8px;color:#b8d4e8'>" + escapeHtml(p.serverName || "-") + "</td>" +
            "<td style='padding:6px 8px'>Lv." + (p.lv || 0) + " / " + pwrStr + "</td>" +
            "<td style='padding:6px 8px'>" + stBadges.join(" · ") + "</td>" +
            "<td style='padding:6px 8px;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffe6a8' title='" + escapeHtml((p.taskText || "") + " " + (p.statusText || "")) + "'>" + escapeHtml(p.taskText || p.statusText || "-") + "</td>" +
            "<td style='padding:6px 8px;white-space:nowrap'>" +
              "<button data-yf-cmd='" + (p.running ? "stop_starter" : "start_starter") + "' data-yf-id='" + p.tabId + "' type='button' style='padding:3px 7px;margin-right:4px;border:1px solid " + (p.running ? "#e07a70" : "#78d88a") + ";border-radius:4px;background:" + (p.running ? "#5a2420" : "#1c4d2d") + ";color:#fff;cursor:pointer;font-size:11px'>" + (p.running ? "停起号" : "起号") + "</button>" +
              "<button data-yf-cmd='" + (p.dailyRunning ? "stop_daily" : "start_daily") + "' data-yf-id='" + p.tabId + "' type='button' style='padding:3px 7px;margin-right:4px;border:1px solid #d7b46a;border-radius:4px;background:#4b3518;color:#ffe6a8;cursor:pointer;font-size:11px'>" + (p.dailyRunning ? "停日常" : "日常") + "</button>" +
              "<button data-yf-log='" + p.tabId + "' type='button' style='padding:3px 7px;border:1px solid #7ab6ff;border-radius:4px;background:#1c3658;color:#e3f0ff;cursor:pointer;font-size:11px'>日志</button>" +
            "</td>" +
          "</tr>";
        }).join("");
        tbody.querySelectorAll("button[data-yf-cmd]").forEach(function (b) {
          b.onclick = function () {
            dispatchCmd(b.getAttribute("data-yf-id"), b.getAttribute("data-yf-cmd"));
          };
        });
        tbody.querySelectorAll("button[data-yf-log]").forEach(function (b) {
          b.onclick = function () {
            fleetState.selectedLogTabId = b.getAttribute("data-yf-log");
            renderFleet();
          };
        });
      }
      var selPeer = fleetState.peers[fleetState.selectedLogTabId] || fleetState.peers[FLEET_TAB_ID];
      var logTitle = box.querySelector("#yf_log_title");
      var logBody = box.querySelector("#yf_log_body");
      if (selPeer && logTitle && logBody) {
        logTitle.textContent = "实时日志 — " + (selPeer.account || selPeer.tabId) + "（最近 " + (selPeer.recentLogs ? selPeer.recentLogs.length : 0) + " 条）";
        logBody.textContent = (selPeer.recentLogs && selPeer.recentLogs.length) ? selPeer.recentLogs.join("\n") : "暂无日志";
      }
      fleetState.uiTimer = workerSetTimeout(renderFleet, 1500);
    }
    renderFleet();
  }

  initFleetChannel();

  function createLauncher() {
    if (document.getElementById("yd_starter_toggle")) return;
    var button = document.createElement("button");
    button.id = "yd_starter_toggle";
    button.type = "button";
    button.textContent = "起号";
    button.style.cssText =
      "position:fixed;right:8px;top:calc(38% + 74px);z-index:2147483599;" +
      "width:60px;height:60px;border:2px solid #e9c06d;border-radius:50%;" +
      "background:rgba(86,57,21,.96);color:#fff1c2;" +
      "font:bold 15px sans-serif;cursor:pointer";
    button.onclick = openPanel;
    document.body.appendChild(button);
  }

  if(!window.__YD_FLEET_ZONE_POLICY__&&typeof fetch==="function"&&typeof AbortController==="function")zoneReady=refreshStarterZones().finally(function(){zoneReady=null});
  if (document.body) createLauncher();
  else document.addEventListener("DOMContentLoaded", createLauncher);

  window.YDStarter = {
    checkFleetZone:checkFleetZone,
    dispose:function(){
      zoneDisposed=true;clearTimeout(legacyTimer);
      islandLoginState.token++;islandLoginState.running=false;
      if(islandAutoSpeed.timer)clearInterval(islandAutoSpeed.timer);islandAutoSpeed.timer=0;
      running=false;runToken++;dailyBatchState.running=false;dailyBatchState.token++;
      specialistState.cancelled=true;specialistState.running=false;specialistState.token++;
      stopParallelChestLoop();stopMythicParallelLoop();stopParallelWarlordLoop();
      if(discountShop.enabled)stopDiscountShop("脚本更新");
      redeemRunToken++;redeemIndependentRunning=false;redeemStopped=true;
      if(dailyBatchState.executionTimer)clearInterval(dailyBatchState.executionTimer);
      document.removeEventListener("visibilitychange",onPanelVisibility);
      if(fleetState.hbTimer)workerClearTimeout(fleetState.hbTimer);
      if(fleetState.uiTimer)workerClearTimeout(fleetState.uiTimer);
      if(fleetState.channel)fleetState.channel.close();
    },
    openPanel: openPanel,
    openFleetConsole: openFleetConsole,
    setFleetLite: function(enabled){
      if(fleetLite===enabled)return;
      window.__YD_FLEET_LITE__=fleetLite=enabled;
      lastLiteError="";
      if(enabled && window.__YD_COLLAPSE_PANELS__){
        [panel,dailyBatchState.panel,parallelLogPanel].forEach(function(box){
          if(!box||box.classList.contains("yd-compact-panel"))return;
          var button=box.querySelector("#ys_min,#ys_daily_min,#ys_parallel_logs_min");
          if(button)button.click();
        });
      }
      if(logEl)logEl.style.display=enabled?"none":"";
      if(parallelLogPanel)parallelLogPanel.style.display=enabled?"none":"block";
      if(!enabled)repaintPanels();
      var box=dailyBatchState.panel;
      if(!box||!box.isConnected)return;
      box.querySelector("#ys_daily_execution_graph").hidden=enabled;
      box.querySelector("#ys_daily_live_list").parentElement.hidden=enabled;
      box.querySelector("#ys_daily_err_wrap").hidden=enabled;
      clearInterval(dailyBatchState.executionTimer);
      dailyBatchState.executionTimer=enabled?null:setInterval(renderDailyExecutionGraph,1000);
    },
    getFleetSnapshot: getFleetSnapshot,
    executeFleetCommand: executeFleetCommand,
    setBackgroundKeepAlive: function (en) {
      bgKeepAlive.enabled = !!en;
      if (bgKeepAlive.enabled) { initBgKeepAliveWorker(); startBgEgretPump(); }
      return bgKeepAlive.enabled;
    },
    redeemCodes: redeemCodes,
    redrawLauncher: createLauncher,
    islandModeVersion:17,
    version: starterVersionText
  };
  startIslandAutoSpeed();
  if(islandOnlyMode)setIslandOnlyMode(true);
})(window);
