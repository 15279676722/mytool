(function(){
  window.__YD_RUNTIME_BUILD__="2026-12-16 18:25:00";
  if (document.getElementById('yd_console_box')) { alert('控制台已存在'); return; }
  if(window.YDBulwark)window.YDBulwark.dispose();if(window.YDDragonTD)window.YDDragonTD.dispose();if(window.YDArenaPvP)window.YDArenaPvP.dispose();delete window.__YD_DRAGONT_CONSOLE_HOST__;delete window.__YD_ARENA_PVP_HOST__;
  delete window.__YD_BULWARK_CONSOLE_HOST__;
  var legacyBulwarkEntry=document.getElementById('yd_bulwark_launcher');if(legacyBulwarkEntry)legacyBulwarkEntry.remove();
  var FEATURE_KEYS = {
    bulwark: "bulwarkAutomation",
    bulwarkFire: "bulwarkAutomation",
    dragonTD: "bulwarkAutomation",
    arenaPvp: "bulwarkAutomation",
    arenaCrossSports: "bulwarkAutomation",
    arenaCardWar: "bulwarkAutomation",
    arenaAutoChess: "bulwarkAutomation",
    arenaDefenceTower: "bulwarkAutomation",
    arenaMinionTower: "bulwarkAutomation",
    starWish: "bulwarkAutomation",
    spellUpgrade: "bulwarkAutomation",
    spellCheck: "bulwarkAutomation",
    spellUpgradeAvg: "bulwarkAutomation",
    petSkill: "petSkillRefine",
    petGrowth: "petSkillRefine",
    gemPanel: "gemAutomation",
    norm: "normalDice",
    gold: "goldDice",
    claim: "secretClaim",
    secretClaim: "secretClaim",
    secretPurchase: "secretPurchase",
    secret648Gift: "secret648Gift",
    secretDiceSpeed: "normalDice",
    soul: "soulRefine",
    soulOneClick: "soulRefine",
    soulEvolve: "soulEvolve",
    einherjarRefine: "einherjarRefine",
    einherjarColorRefine: "einherjarColorRefine",
    chest: "chestOpen",
    chestSpeed: "chestSpeed",
    chestReplaceThreshold: "chestReplaceThreshold",
    chestPriorityConfig: "chestPriorityConfig",
    chestSupremeAttr: "chestSupremeAttr",
    equipRefineRecycle: "equipRefineRecycle",
    chestExchange: "chestOpen",
    equipRefine: "equipRefine",
    equipRefineLimit: "equipRefineLimit",
    artifact: "artifactForge",
    artifactRetainConfig: "artifactForge",
    artifactCompose: "artifactCompose",
    giftPanel: "giftPanel",
    redeemCodes: "redeemCodes",
    meritShop: "meritShop"
  };

  // 1. 静默屏蔽「找不到语言包id」刷屏警告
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

  // 2. 后台标签页保活防节流（Web Worker 驱动 sleep + 后台 Egret 补帧）
  var ydBgWorker = null;
  var ydBgWorkerOk = false;
  var ydBgNextId = 1;
  var ydBgCbs = {};
  (function initConsoleBgWorker() {
    if (typeof window.Worker !== "function" || typeof window.Blob !== "function") return;
    try {
      var code =
        "var t={};self.onmessage=function(e){var d=e.data||{};" +
        "if(d.c==='s'){t[d.i]=setTimeout(function(){delete t[d.i];self.postMessage({i:d.i});},Math.max(0,Number(d.m)||0));}" +
        "else if(d.c==='x'&&t[d.i]){clearTimeout(t[d.i]);delete t[d.i];}};";
      var blob = new Blob([code], { type: "application/javascript" });
      var url = URL.createObjectURL(blob);
      ydBgWorker = new Worker(url);
      ydBgWorker.onmessage = function (e) {
        var id = e.data && e.data.i;
        var fn = ydBgCbs[id];
        if (fn) { delete ydBgCbs[id]; try { fn(); } catch (err) {} }
      };
      ydBgWorker.onerror = function () { ydBgWorkerOk = false; ydBgWorker = null; };
      ydBgWorkerOk = true;
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
    } catch (e) { ydBgWorkerOk = false; }
  })();

  function ydWorkerSetTimeout(fn, ms) {
    if (ydBgWorker && ydBgWorkerOk) {
      var id = ydBgNextId++;
      ydBgCbs[id] = fn;
      try {
        ydBgWorker.postMessage({ c: "s", i: id, m: Math.max(0, Number(ms) || 0) });
        return id;
      } catch (e) { delete ydBgCbs[id]; }
    }
    return setTimeout(fn, ms);
  }

  (function startConsoleBgEgretPump() {
    function pump() {
      ydWorkerSetTimeout(function () {
        if (document.hidden) {
          try {
            if (window.egret && window.egret.ticker && typeof window.egret.ticker.update === "function") {
              window.egret.ticker.update();
            }
          } catch (e) {}
        }
        pump();
      }, 160);
    }
    pump();
  })();

  // 3. 开箱至尊装备目标属性保留配置（严格按游戏 CkAttrType：连击=7 击晕=10 暴击=9 反击=6 闪避=8 吸血=5）
  var CHEST_SUPREME_ATTR_KEY = "yd_console_chest_supreme_attr_v2";
  var CHEST_SUPREME_ATTR_OPTIONS = [
    { id: 7, name: "连击" }, { id: 10, name: "击晕" }, { id: 9, name: "暴击" },
    { id: 6, name: "反击" }, { id: 8, name: "闪避" }, { id: 5, name: "吸血" },
    { id: 311, name: "抗连击" }, { id: 303, name: "抗击晕" }, { id: 302, name: "抗暴击" },
    { id: 304, name: "抗反击" }, { id: 301, name: "抗闪避" }, { id: 312, name: "抗吸血" }
  ];
  function loadChestSupremeAttrCfg() {
    var def = { enabled: false, attrIds: [7, 10], mode: "all", requirePower:true };
    try {
      var raw = window.localStorage.getItem(CHEST_SUPREME_ATTR_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === "object") {
          def.enabled = !!p.enabled; def.requirePower = p.requirePower !== false;
          if (Array.isArray(p.attrIds)) def.attrIds = p.attrIds.map(Number).filter(Boolean);
          if (p.mode === "any" || p.mode === "all") def.mode = p.mode;

        }
      }
    } catch (e) {}
    return def;
  }
  function saveChestSupremeAttrCfg(cfg) {
    try { window.localStorage.setItem(CHEST_SUPREME_ATTR_KEY, JSON.stringify(cfg)); } catch (e) {}
  }
  var chestSupremeAttrCfg = loadChestSupremeAttrCfg();

  function formatChestSupremeAttrNames(ids) {
    var map = {};
    CHEST_SUPREME_ATTR_OPTIONS.forEach(function (o) { map[o.id] = o.name; });
    return (ids || []).map(function (id) { return map[id] || String(id); }).join("+");
  }

  function chestSupremeAttrText() {
    if (!chestSupremeAttrCfg.enabled || !chestSupremeAttrCfg.attrIds.length) {
      return "至尊目标属性保留：关闭";
    }
    var names = formatChestSupremeAttrNames(chestSupremeAttrCfg.attrIds);
    var act = chestSupremeAttrCfg.requirePower ? "战力提升才换" : "只看属性";
    return "至尊保留：" + names + "(" + (chestSupremeAttrCfg.mode === "all" ? "全中" : "任一") + "/" + act + ")";
  }

  function matchesChestSupremeAttr(equip) {
    if (!chestSupremeAttrCfg || !chestSupremeAttrCfg.enabled || !equip) return false;
    var want = Array.isArray(chestSupremeAttrCfg.attrIds) ? chestSupremeAttrCfg.attrIds : [];
    if (!want.length) return false;
    var g = window.GameGlobalYDXZ;
    var ic = (g && g.Config && g.Config.KnightsItemConfig && g.Config.KnightsItemConfig[equip.id]) || null;
    var q = Number((ic && ic.quality) || equip.quality || 0);
    if (q !== 10) return false;
    var have = {};
    var arr = (equip.attrs || equip.attr || equip.attrList || equip.extraAttr || []);
    if (Array.isArray(arr)) {
      arr.forEach(function (a) {
        var t = Number(a && (a.type || a.id || a.attrType));
        var v = Number(a && (a.value !== undefined ? a.value : (a.val !== undefined ? a.val : 1)));
        if (t > 0 && v > 0) have[t] = true;
      });
    }
    if (chestSupremeAttrCfg.mode === "any") {
      return want.some(function (id) { return !!have[id]; });
    }
    return want.every(function (id) { return !!have[id]; });
  }

  function openChestSupremeAttrPanel(buttonEl, itemObj) {
    var old = document.getElementById("yd_chest_sup_attr_modal");
    if (old) { old.remove(); return; }
    var m = document.createElement("div");
    m.id = "yd_chest_sup_attr_modal";
    m.style.cssText =
      "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483645;" +
      "width:min(420px,92vw);padding:14px;border:2px solid #d7b46a;border-radius:10px;" +
      "background:#111b15;color:#eef4ec;box-shadow:0 14px 40px rgba(0,0,0,.8);font:12px/1.5 sans-serif";
    m.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:10px'>" +
        "<b style='font-size:15px;color:#ffe6a8'>开箱：至尊装备目标属性保留</b>" +
        "<button id='ycs_close' type='button' style='padding:3px 8px'>关闭</button>" +
      "</div>" +
      "<label style='display:block;margin-bottom:8px;color:#a8df9b;font-weight:bold'>" +
        "<input id='ycs_en' type='checkbox' " + (chestSupremeAttrCfg.enabled ? "checked" : "") + "> 开启至尊目标属性保留（仅针对品质=10 至尊装备）" +
      "</label>" +
      "<div style='display:flex;gap:10px;margin-bottom:8px;flex-wrap:wrap'>" +
        "<label>匹配方式：<select id='ycs_mode' style='padding:3px 6px;background:#0c140f;color:#ffe6a8;border:1px solid #587064;border-radius:4px'>" +
          "<option value='all'" + (chestSupremeAttrCfg.mode === "all" ? " selected" : "") + ">全部命中（如 连击+击晕 双属性）</option>" +
          "<option value='any'" + (chestSupremeAttrCfg.mode === "any" ? " selected" : "") + ">任一命中</option>" +
        "</select></label>" +
        "<label style='display:block;cursor:pointer;padding:6px 0'><input type='checkbox' id='ycs_power' "+(chestSupremeAttrCfg.requirePower?"checked":"")+"> 要求战力提升</label><div style='color:#ffcf87'>取消勾选后，只要属性命中就换装，即使战力下降也会出售旧装备并继续开箱。</div>" +
      "</div>" +
      "<div style='margin-bottom:6px;color:#9fc0a8'>勾选目标属性（如同时勾选 连击 + 击晕）：</div>" +
      "<div style='display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:8px;border:1px solid #354c3e;border-radius:6px;background:#0c150f;margin-bottom:10px'>" +
        CHEST_SUPREME_ATTR_OPTIONS.map(function (o) {
          var ck = chestSupremeAttrCfg.attrIds.indexOf(o.id) >= 0 ? " checked" : "";
          return "<label style='cursor:pointer'><input type='checkbox' data-ycs-id='" + o.id + "'" + ck + "> " + o.name + "</label>";
        }).join("") +
      "</div>" +
      "<button id='ycs_save' type='button' style='width:100%;padding:8px;border:1px solid #8ecf9b;border-radius:7px;background:#265e3a;color:#eaffed;font-weight:bold;cursor:pointer'>保存至尊保留配置</button>";
    document.body.appendChild(m);
    m.querySelector("#ycs_close").onclick = function () { m.remove(); };
    m.querySelector("#ycs_save").onclick = function () {
      var ids = [];
      m.querySelectorAll("input[data-ycs-id]:checked").forEach(function (el) {
        ids.push(Number(el.getAttribute("data-ycs-id")));
      });
      if(m.querySelector("#ycs_en").checked&&!ids.length){st.textContent="请至少选择一个目标属性";return;}
      chestSupremeAttrCfg = {
        enabled: !!m.querySelector("#ycs_en").checked,
        attrIds: ids, requirePower:m.querySelector("#ycs_power").checked,
        mode: m.querySelector("#ycs_mode").value === "any" ? "any" : "all"
      };
      saveChestSupremeAttrCfg(chestSupremeAttrCfg);
      if (itemObj) itemObj.text = chestSupremeAttrText();
      if (buttonEl) {
        var titleEl = buttonEl.querySelector("div");
        if (titleEl) titleEl.textContent = chestSupremeAttrText();
      }
      uiLog("已保存" + chestSupremeAttrText(), "success");
      st.textContent = chestSupremeAttrText();
      m.remove();
    };
  }
  function featureControl() {
    return window.YDFeatureControl || null;
  }
  function currentServerId() {
    var info = window.UserInfo;
    var value = info && info.ServerID;
    var number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : 0;
  }
  function currentServerCompareId() {
    var serverId = currentServerId();
    return serverId > 0 ? serverId / 1000 : 0;
  }
  function allowedServerIds() {
    var control = featureControl();
    if (!control || !Array.isArray(control.allowedServerIds)) return [];
    return control.allowedServerIds
      .map(Number)
      .filter(function(value) {
        return Number.isFinite(value) && value > 0;
      });
  }
  function serverAllowed() {
    var serverId = currentServerCompareId();
    var allowed = allowedServerIds();
    return serverId > 0 && allowed.indexOf(serverId) >= 0;
  }
  function denyServerAccess() {
    var control = featureControl();
    var compareServerId = currentServerCompareId();
    var allowed = allowedServerIds();
    var message = control && control.serverDeniedMessage ||
      "当前账号所在区服未获授权";
    var detail = "（当前区服：" +
      (compareServerId > 0 ? compareServerId + "区" : "未读取") +
      "；允许区服：" +
      (allowed.length
        ? allowed.join("、") + "区"
        : "未配置") + "）";
    if (st) st.textContent = message + detail;
    uiLog(message + detail, "error", "error");
    return false;
  }
  function featureState(actionKey) {
    var control = featureControl();
    var featureId = FEATURE_KEYS[actionKey] || actionKey;
    return {
      id: featureId,
      enabled: !!(
        control &&
        control.enabled === true &&
        control.features &&
        control.features[featureId] === true
      ),
      control: control
    };
  }
  function denyFeature(actionKey) {
    var state = featureState(actionKey);
    var control = state.control;
    var message = !control
      ? "功能控制文件未加载，已拒绝执行"
      : (state.enabled
        ? ""
        : (control.deniedMessage || "该功能已失效，请联系管理员"));
    if (st) st.textContent = message;
    uiLog(
      message + "（" + (NAME[actionKey] || state.id) + "）",
      "error",
      "error"
    );
    return false;
  }
  function featureAllowed(actionKey) {
    if (!serverAllowed()) return denyServerAccess();
    var state = featureState(actionKey);
    if (!state.enabled) return denyFeature(actionKey);
    return true;
  }
  function __consoleAllowed() {
    var control = featureControl();
    if (!control || control.enabled !== true) {
      denyFeature("global");
      return false;
    }
    if (!serverAllowed()) return denyServerAccess();
    return true;
  }
  var STOP = { chess:false, chestExchange:false, chest: false, artifact: false, artifactCompose: false, norm: false, gold: false, claim: false, gift: false, giftPanel:false, equipRefine: false, redeemCodes: false };
  var ACTIVE = { chess:false, chestExchange:false, chest: false, artifact: false, artifactCompose: false, norm: false, gold: false, claim: false, equipRefine: false, redeemCodes: false };
  var UI_LOG_LIMIT = 80;
  var UI_LOG_RECORD_LIMIT = 2500;
  var UI_RECORD_LIMIT = 20000;
  var UI_LOGS = [];
  var UI_LOG_RECORDS = [];
  var UI_CLICK_RECORDS = [];
  var UI_OPERATION_RECORDS = [];
  var UI_REFINE_DETAILS = [];
  var UI_OPERATION_EVENT_COUNT = 0;
  var UI_SESSION_STARTED_AT = Date.now();
  var UI_REPORT_MERGE_EVERY = {
    chestOpen: 100,
    chestSell: 100,
    soulRefine: 100,
    soulEvolve: 100
  };
  var UI_LOG_FILTER_KEY = "yd_ui_log_filters_v1";
  var UI_LOG_FILTERS = {
    normal: true,
    rateLimit: true,
    error: true
  };
  var uiLogRenderPending = false;
  var uiStatsRenderPending = false;
  try {
    var savedLogFilters = JSON.parse(
      window.localStorage.getItem(UI_LOG_FILTER_KEY) || "{}"
    );
    ["normal", "rateLimit", "error"].forEach(function (type) {
      if (typeof savedLogFilters[type] === "boolean") {
        UI_LOG_FILTERS[type] = savedLogFilters[type];
      }
    });
  } catch (e) {}
  var UI_METRICS = {
    chestOpen: { label: "开箱", unit: "个", color: "#8fc6ff" },
    chestSell: { label: "出售装备", unit: "件", color: "#82d6c3" },
    equipUpgrade: { label: "装备替换", unit: "件", color: "#c6e86b" },
    equipRefine: { label: "装备精炼", unit: "次", color: "#ffd27a" },
    einherjarRefine: { label: "战魂洗练", unit: "次", color: "#ff9fc8" },
    giftBuy: { label: "购买礼包", unit: "个", color: "#ff9fc8" },
    artifactForge: { label: "神器锻造", unit: "次", color: "#ffb879" },
    artifactDecompose: { label: "神器分解", unit: "件", color: "#ff8f70" },
    artifactCompose: { label: "神器合成", unit: "次", color: "#ff9fc8" },
    normalDraw: { label: "普通十连", unit: "次", color: "#ffd67d" },
    goldDraw: { label: "黄金骰子", unit: "次", color: "#f2ca52" },
    claimReward: { label: "领取奖励", unit: "次", color: "#8fe3b3" },
    redeemCode: { label: "兑换码", unit: "个", color: "#ffd27a" },
    diceBought: { label: "补购骰子", unit: "颗", color: "#a8d98f" },
    soulRefine: { label: "魂卡洗练", unit: "次", color: "#c6a8ff" },
    soulEvolve: { label: "魂卡淬炼", unit: "次", color: "#a890ff" },
    rateLimit: { label: "限频", unit: "次", color: "#ff9f5a" },
    error: { label: "异常", unit: "次", color: "#ff6b6b" }
  };
  var UI_STATS = {};
  Object.keys(UI_METRICS).forEach(function (key) { UI_STATS[key] = 0; });

  function uiNow() {
    var date = new Date();
    return [date.getHours(), date.getMinutes(), date.getSeconds()]
      .map(function (part) { return String(part).padStart(2, "0"); })
      .join(":");
  }

  function uiDurationText() {
    var seconds = Math.max(
      0,
      Math.floor((Date.now() - UI_SESSION_STARTED_AT) / 1000)
    );
    var minutes = Math.floor(seconds / 60);
    seconds %= 60;
    return minutes ? minutes + "分" + seconds + "秒" : seconds + "秒";
  }

  function pushBounded(list, item, limit) {
    list.push(item);
    if (list.length > (limit || UI_RECORD_LIMIT)) list.shift();
  }

  function scheduleUiLogRender() {
    if (uiLogRenderPending) return;
    uiLogRenderPending = true;
    setTimeout(function() {
      uiLogRenderPending = false;
      renderUiLog();
    }, 40);
  }

  function scheduleUiStatsRender() {
    if (uiStatsRenderPending) return;
    uiStatsRenderPending = true;
    setTimeout(function() {
      uiStatsRenderPending = false;
      renderUiStats();
    }, 120);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getErrorMessage(error) {
    if (typeof error === "string") return error;
    try {
      return String(
        error && (
          error.message ||
          error.error ||
          error.reason ||
          JSON.stringify(error)
        ) || error
      );
    } catch (e) {
      return String(error);
    }
  }

  function installPetDragGuard() {
    var petModel = window.GameGlobalYDXZ && window.GameGlobalYDXZ.PetModel;
    if (!petModel || typeof petModel.checkCompOrUpgrade !== "function" ||
      petModel.__ydPetDragGuard) {
      return false;
    }
    var original = petModel.checkCompOrUpgrade;
    petModel.checkCompOrUpgrade = function(mainUid, materialUid) {
      try {
        if (
          typeof this.getPetByUid === "function" &&
          (
            !this.getPetByUid(mainUid) ||
            !this.getPetByUid(materialUid)
          )
        ) {
          return 0;
        }
        var result = original.apply(this, arguments);
        return result === undefined ? 0 : result;
      } catch (error) {
        console.warn("[跃动助手] 已忽略失效魔兽拖拽条目", error);
        return 0;
      }
    };
    petModel.__ydPetDragGuard = true;
    return true;
  }

  function recordUiClick(button) {
    if (!button) return;
    var text = String(button.innerText || button.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
    pushBounded(UI_CLICK_RECORDS, {
      time: uiNow(),
      text: text || "(无文字按钮)",
      id: button.id || "",
      tag: button.tagName || "BUTTON"
    });
    renderUiStats();
  }

  function uiLogType(level, type) {
    if (type) return type;
    return level === "error" ? "error" : "normal";
  }

  function pushUiLogEntry(message, level, type, segments) {
    var entry = {
      time: uiNow(),
      message: String(message),
      level: level || "info",
      type: uiLogType(level, type)
    };
    if (segments && segments.length) {
      entry.segments = segments.map(function(part) {
        return {
          text: String(part && part.text || ""),
          color: part && part.color || "",
          primary: !!(part && part.primary)
        };
      }).filter(function(part) {
        return part.text.length > 0;
      });
    }
    UI_LOGS.push(entry);
    if (UI_LOGS.length > UI_LOG_LIMIT) UI_LOGS.shift();
    pushBounded(UI_LOG_RECORDS, {
      time: entry.time,
      message: entry.message,
      level: entry.level,
      type: entry.type
    }, UI_LOG_RECORD_LIMIT);
    scheduleUiLogRender();
    scheduleUiStatsRender();
  }

  function uiLog(message, level, type) {
    pushUiLogEntry(message, level, type, null);
  }

  function uiLogRich(segments, level, type) {
    var filtered = (segments || []).filter(function(part) {
      return part && String(part.text || "").length > 0;
    });
    var normalized = [];
    filtered.forEach(function(part) {
      var previous = normalized[normalized.length - 1];
      if (previous &&
        !!previous.primary === !!part.primary &&
        String(previous.color || "") === String(part.color || "")) {
        previous.text += String(part.text || "");
      } else {
        normalized.push({
          text: String(part.text || ""),
          color: part.color || "",
          primary: !!part.primary
        });
      }
    });
    var message = normalized.map(function(part) {
      return String(part.text || "");
    }).join("");
    pushUiLogEntry(message, level, type, normalized);
  }

  function renderUiLog() {
    var logBox = document.getElementById("yd_log");
    if (!logBox) return;
    var colors = {
      info: "#9fd8ff",
      success: "#a8d98f",
      warn: "#ffd67d",
      error: "#ff8f80"
    };
    var typeLabels = {
      normal: "正常",
      rateLimit: "限频",
      error: "报错"
    };
    logBox.innerHTML = "";
    var fragment = document.createDocumentFragment();
    UI_LOGS.filter(function (entry) {
      return UI_LOG_FILTERS[entry.type] !== false;
    }).forEach(function (entry) {
      var row = document.createElement("div");
      row.style.cssText =
        "display:flex;gap:5px;padding:3px 0;border-bottom:1px solid #263126;" +
        "color:" + (colors[entry.level] || colors.info) +
        ";font:11px/1.35 monospace;";
      var time = document.createElement("span");
      time.style.cssText = "color:#788575;flex:none";
      time.textContent = entry.time;
      var type = document.createElement("span");
      type.style.cssText =
        "flex:none;padding:0 3px;border-radius:3px;background:#263126;color:" +
        (entry.type === "error" ? "#ff8f80" :
          entry.type === "rateLimit" ? "#ffb86b" : "#9fd8ff");
      type.textContent = typeLabels[entry.type] || "正常";
      var message = document.createElement("span");
      message.style.cssText = "min-width:0;word-break:break-all";
      if (entry.segments && entry.segments.length) {
        entry.segments.forEach(function(part) {
          var segment = document.createElement("span");
          segment.textContent = part.text;
          if (part.primary) {
            segment.setAttribute("data-artifact-main-attr", "1");
            segment.style.color = "#ff6b6b";
            segment.style.fontWeight = "bold";
          } else if (part.color) {
            segment.style.color = part.color;
          }
          message.appendChild(segment);
        });
      } else {
        message.textContent = entry.message;
      }
      row.appendChild(time);
      row.appendChild(type);
      row.appendChild(message);
      fragment.appendChild(row);
    });
    logBox.appendChild(fragment);
    logBox.scrollTop = logBox.scrollHeight;
  }

  function renderUiStats() {
    var statsBox = document.getElementById("yd_stats");
    if (!statsBox) return;
    var entries = Object.keys(UI_METRICS)
      .map(function (key) {
        return {
          key: key,
          value: Number(UI_STATS[key]) || 0,
          meta: UI_METRICS[key]
        };
      })
      .filter(function (entry) { return entry.value > 0; })
      .sort(function (a, b) { return b.value - a.value; });

    var summary =
      "<div style='display:grid;grid-template-columns:1fr auto;gap:4px;" +
      "margin-bottom:5px;color:#9b9f91;font-size:10px'>" +
      "<span>本次打开辅助 · 用时 " + uiDurationText() + "</span>" +
      "<span>点击 " + UI_CLICK_RECORDS.length + " · 操作 " +
      UI_OPERATION_EVENT_COUNT + " · 限频 " +
      (Number(UI_STATS.rateLimit) || 0) + "</span></div>";
    if (!entries.length) {
      statsBox.innerHTML = summary +
        "<div style='color:#788575;font-size:10px'>等待操作数据...</div>";
      return;
    }

    var max = Math.max.apply(
      null,
      entries.map(function (entry) { return entry.value; })
    );
    statsBox.innerHTML = summary +
      entries.slice(0, 7).map(function (entry) {
        var width = Math.max(3, Math.round(entry.value / max * 100));
        return (
          "<div style='display:grid;grid-template-columns:64px 1fr 66px;" +
          "gap:5px;align-items:center;margin:3px 0;font-size:10px'>" +
          "<span style='color:#c8c5b8'>" + entry.meta.label + "</span>" +
          "<span style='height:7px;border-radius:4px;background:#222d23;" +
          "overflow:hidden'><span style='display:block;width:" + width +
          "%;height:100%;background:" + entry.meta.color + "'></span></span>" +
          "<span style='text-align:right;color:" + entry.meta.color + "'>" +
          entry.value + " " + entry.meta.unit + "</span></div>"
        );
      }).join("");
  }

  function addUiMetric(key, count, message, level) {
    var amount = Number(count) || 0;
    if (Object.prototype.hasOwnProperty.call(UI_STATS, key)) {
      UI_STATS[key] += amount;
    }
    UI_OPERATION_EVENT_COUNT++;
    pushBounded(UI_OPERATION_RECORDS, {
      time: uiNow(),
      key: key,
      label: UI_METRICS[key] ? UI_METRICS[key].label : key,
      count: amount,
      message: message || "",
      level: level || "info"
    });
    if (message) {
      uiLog(
        message,
        level,
        key === "rateLimit"
          ? "rateLimit"
          : key === "error"
          ? "error"
          : "normal"
      );
    }
    scheduleUiStatsRender();
  }

  function resetUiSession() {
    UI_LOGS = [];
    UI_LOG_RECORDS = [];
    UI_CLICK_RECORDS = [];
    UI_OPERATION_RECORDS = [];
    UI_REFINE_DETAILS = [];
    UI_OPERATION_EVENT_COUNT = 0;
    Object.keys(UI_STATS).forEach(function (key) { UI_STATS[key] = 0; });
    UI_SESSION_STARTED_AT = Date.now();
    var logBox = document.getElementById("yd_log");
    if (logBox) logBox.innerHTML = "";
    renderUiStats();
  }

  function renderStopSummary(prefix) {
    var parts = Object.keys(UI_METRICS)
      .map(function (key) {
        return { meta: UI_METRICS[key], value: Number(UI_STATS[key]) || 0 };
      })
      .filter(function (entry) { return entry.value > 0; })
      .map(function (entry) {
        return entry.meta.label + entry.value + entry.meta.unit;
      });
    var text = (prefix || "停止汇总") + " · 本次已打开" +
      uiDurationText() + " · 点击" + UI_CLICK_RECORDS.length +
      "次 · 操作" + UI_OPERATION_EVENT_COUNT + "条" +
      (parts.length ? " · " + parts.join(" · ") : " · 本次无已完成操作");
    uiLog(text, "warn");
    renderUiStats();
    return text;
  }

  function reportOperationRecords() {
    var output = [];
    var pending = {};

    function aggregate(key, bucket, remainder) {
      var meta = UI_METRICS[key] || { label: key, unit: "" };
      return {
        time: bucket.startTime === bucket.endTime
          ? bucket.startTime
          : bucket.startTime + " - " + bucket.endTime,
        label: meta.label + (remainder ? "（余量）" : "（合并）"),
        count: bucket.count,
        message:
          "合并" + bucket.events + "条记录，共" + bucket.count +
          meta.unit +
          (bucket.lastMessage ? "；最后：" + bucket.lastMessage : "")
      };
    }

    UI_OPERATION_RECORDS.forEach(function (record) {
      var threshold = UI_REPORT_MERGE_EVERY[record.key];
      if (!threshold) {
        output.push(record);
        return;
      }
      if (!pending[record.key]) {
        pending[record.key] = {
          count: 0,
          events: 0,
          startTime: record.time,
          endTime: record.time,
          lastMessage: ""
        };
      }
      var bucket = pending[record.key];
      bucket.count += record.count;
      bucket.events++;
      bucket.endTime = record.time;
      bucket.lastMessage = record.message || bucket.lastMessage;
      if (bucket.count >= threshold) {
        output.push(aggregate(record.key, bucket, false));
        delete pending[record.key];
      }
    });

    Object.keys(pending).forEach(function (key) {
      output.push(aggregate(key, pending[key], true));
    });
    return output;
  }

  function buildSessionReportHtml() {
    var metrics = Object.keys(UI_METRICS).map(function (key) {
      return {
        label: UI_METRICS[key].label,
        unit: UI_METRICS[key].unit,
        value: Number(UI_STATS[key]) || 0
      };
    });
    var metricRows = metrics.map(function (item) {
      return "<tr><td>" + escapeHtml(item.label) + "</td><td>" +
        item.value + " " + escapeHtml(item.unit) + "</td></tr>";
    }).join("");
    var clickRows = UI_CLICK_RECORDS.map(function (item, index) {
      return "<tr><td>" + (index + 1) + "</td><td>" +
        escapeHtml(item.time) + "</td><td>" + escapeHtml(item.text) +
        "</td><td>" + escapeHtml(item.id || "-") + "</td></tr>";
    }).join("") || "<tr><td colspan='4'>暂无点击记录</td></tr>";
    var operationRows = reportOperationRecords().map(function (item, index) {
      return "<tr><td>" + (index + 1) + "</td><td>" +
        escapeHtml(item.time) + "</td><td>" + escapeHtml(item.label) +
        "</td><td>" + item.count + "</td><td>" +
        escapeHtml(item.message || "-") + "</td></tr>";
    }).join("") || "<tr><td colspan='5'>暂无操作记录</td></tr>";
    var refineRows = UI_REFINE_DETAILS.map(function (item, index) {
      var current = "魂力：" + escapeHtml(item.baseCurrent) +
        "<br>觉醒：" + escapeHtml(item.awakeCurrent) +
        (item.divineCurrent !== "无"
          ? "<br>天赐：" + escapeHtml(item.divineCurrent)
          : "");
      var washed = "魂力：" + escapeHtml(item.baseWashed) +
        "<br>觉醒：" + escapeHtml(item.awakeWashed) +
        (item.divineWashed !== "无"
          ? "<br>天赐：" + escapeHtml(item.divineWashed)
          : "");
      return "<tr><td>" + (index + 1) + "</td><td>" +
        escapeHtml(item.time) + "</td><td>" + escapeHtml(item.mode) +
        "</td><td>" + escapeHtml(item.round) + "</td><td>" +
        escapeHtml(item.target) + "<br>" + escapeHtml(item.locks) +
        "</td><td>" + current + "</td><td>" + washed + "</td></tr>";
    }).join("") || "<tr><td colspan='7'>暂无洗练明细</td></tr>";
    var logSections = [
      { key: "normal", title: "正常日志" },
      { key: "rateLimit", title: "限频日志" },
      { key: "error", title: "报错日志" }
    ].filter(function (section) {
      return UI_LOG_FILTERS[section.key] !== false;
    }).map(function (section) {
      var rows = UI_LOG_RECORDS.filter(function (item) {
        if ((item.type || "normal") !== section.key) return false;
        if (section.key === "normal") {
          return item.level !== "info" ||
            /启动|结束|停止|汇总|就绪|材料不足|请求/.test(item.message);
        }
        return true;
      });
      var body = rows.map(function (item, index) {
        return "<tr class='" + escapeHtml(item.level) + "'><td>" +
          (index + 1) + "</td><td>" + escapeHtml(item.time) +
          "</td><td>" + escapeHtml(item.level) + "</td><td>" +
          escapeHtml(item.message) + "</td></tr>";
      }).join("") || "<tr><td colspan='4'>暂无记录</td></tr>";
      return "<h2>" + section.title + "（" + rows.length + "）</h2>" +
        "<table><thead><tr><th>#</th><th>时间</th><th>级别</th>" +
        "<th>内容</th></tr></thead><tbody>" + body + "</tbody></table>";
    }).join("");
    var generated = new Date().toLocaleString("zh-CN");
    return (
      "<!doctype html><html><head><meta charset='utf-8'>" +
      "<title>跃动辅助本次记录</title><style>" +
      "body{margin:20px;background:#111811;color:#e6e0cf;font:14px/1.5 sans-serif}" +
      "h1{color:#ffe6a8}h2{margin-top:28px;color:#9fd8ff}" +
      "table{border-collapse:collapse;width:100%;margin-top:8px}" +
      "th,td{border:1px solid #354231;padding:6px 8px;text-align:left;vertical-align:top}" +
      "th{background:#1e281d;color:#ffd67d}tr:nth-child(even){background:#172018}" +
      ".warn td{color:#ffd67d}.error td{color:#ff8f80}.success td{color:#a8d98f}" +
      ".cards{display:flex;gap:10px;flex-wrap:wrap}.card{padding:10px 14px;" +
      "border:1px solid #465141;border-radius:8px;background:#1c261b}" +
      "</style></head><body><h1>跃动辅助本次记录</h1>" +
      "<div class='cards'><div class='card'>打开时间：" +
      escapeHtml(new Date(UI_SESSION_STARTED_AT).toLocaleString("zh-CN")) +
      "</div><div class='card'>运行时长：" + escapeHtml(uiDurationText()) +
      "</div><div class='card'>点击总数：" + UI_CLICK_RECORDS.length +
      "</div><div class='card'>操作记录：" + UI_OPERATION_EVENT_COUNT +
      "</div><div class='card'>限频次数：" +
      (Number(UI_STATS.rateLimit) || 0) +
      "</div><div class='card'>洗练属性记录：" +
      UI_REFINE_DETAILS.length + "</div></div>" +
      "<h2>分类统计</h2><table><thead><tr><th>操作</th><th>数量</th></tr>" +
      "</thead><tbody>" + metricRows + "</tbody></table>" +
      "<h2>点击记录</h2><table><thead><tr><th>#</th><th>时间</th>" +
      "<th>按钮</th><th>ID</th></tr></thead><tbody>" + clickRows +
      "</tbody></table>" +
      "<h2>操作数据</h2><table><thead><tr><th>#</th><th>时间</th>" +
      "<th>类型</th><th>数量</th><th>说明</th></tr></thead><tbody>" +
      operationRows + "</tbody></table>" +
      "<p style='color:#9b9f91'>高频开箱、出售、洗练和淬炼按累计100个合并；" +
      "不足100的余量保留在最后。</p>" +
      "<h2>魂卡洗练明细</h2><table><thead><tr><th>#</th><th>时间</th>" +
      "<th>模式</th><th>次数</th><th>目标 / 锁定</th><th>洗练后属性</th>" +
      "<th>本次洗出</th></tr></thead><tbody>" + refineRows +
      "</tbody></table>" +
      logSections + "<p style='color:#788575'>生成时间：" +
      escapeHtml(generated) + "</p></body></html>"
    );
  }

  function openSessionReport() {
    var blob = new Blob(
      [buildSessionReportHtml()],
      { type: "text/html;charset=utf-8" }
    );
    var url = URL.createObjectURL(blob);
    var opened = window.open(url, "_blank");
    if (!opened) {
      var link = document.createElement("a");
      link.href = url;
      link.download = "跃动辅助记录_" +
        new Date().toISOString().replace(/[:.]/g, "-") + ".html";
      link.click();
    }
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function downloadSessionReport() {
    var blob = new Blob(
      [buildSessionReportHtml()],
      { type: "text/html;charset=utf-8" }
    );
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "跃动辅助记录_" +
      new Date().toISOString().replace(/[:.]/g, "-") + ".html";
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  var CHEST_SPEEDS = [1, 2, 3, 5, 8, 10, 15];
  var CHEST_PROFILES = {
    1: { factor: 1, sellBatch: 20 },
    2: { factor: 1.2, sellBatch: 20 },
    3: { factor: 1.4, sellBatch: 25 },
    5: { factor: 1.5, sellBatch: 50 },
    8: { factor: 2.5, sellBatch: 80 },
    10: { factor: 3.5, sellBatch: 100 },
    15: { factor: 5.0, sellBatch: 150 }
  };
  var CHEST_SPEED_KEY = "yd_chest_speed";
  var CHEST_UPGRADE_KEY = "yd_chest_upgrade_v1";
  var EQUIP_REFINE_KEY = "yd_equip_refine_v1";
  var EQUIP_REFINE_STONE_ID = 14600000;
  var EQUIP_REFINE_RECYCLE_MODES = ["auto", "sell", "decompose"];
  var EQUIP_REFINE_LIMITS = [50, 100, 500, 1000, 0];
  var EQUIP_REFINE_REQUEST_GAP_MS = 350;
  var CHEST_PRIORITY_ATTRS = [
    { type: 1, label: "速度" },
    { type: 2, label: "生命" },
    { type: 3, label: "攻击" },
    { type: 4, label: "防御" }
  ];
  var CHEST_BASE_PRIORITY = [1, 3, 2, 4];
  var chestSpeed = 1;
  var chestReplaceThreshold = 0;
  var chestLastResult = null;
  var equipRefineLastResult = null;
  var redeemLastResult = null;
  var equipRefineRecycleMode = "auto";
  var equipRefineMaxSteps = 0;
  var equipRefineAdaptiveGapMs = EQUIP_REFINE_REQUEST_GAP_MS;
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
    { code: "JQYD123", label: "称号+幻凯+头像框（限时福利码）不朽嘴圣" },
    { code: "JQYD124", label: "经验+宝箱+魂核+传说炼魂果+完美卡牌选择箱+高级寻宝令" },
    { code: "JQYD125", label: "传说炼魂果+高级寻宝令+保级花" },
    { code: "JQYD126", label: "经验+宝箱+魂核+传说炼魂果+高级寻宝令" },
    { code: "JQYD127", label: "钻石" },
    { code: "JQYDBCMM", label: "代金劵300万" },
    { code: "JQYDBCM1", label: "至尊神石" },
    { code: "JXLBM121", label: "代金卷" },
    { code: "JQYD129", label: "跃动主宰（永久动态称号）" },
    { code: "JQYD131", label: "多倍挑战" }
  ];
  try {
    var savedChestSpeed = Number(window.localStorage.getItem(CHEST_SPEED_KEY));
    if (CHEST_SPEEDS.indexOf(savedChestSpeed) >= 0) chestSpeed = savedChestSpeed;
  } catch (e) {}
  try {
    var savedEquipRefine = JSON.parse(
      window.localStorage.getItem(EQUIP_REFINE_KEY) || "{}"
    );
    if (
      EQUIP_REFINE_RECYCLE_MODES.indexOf(
        savedEquipRefine.recycleMode
      ) >= 0
    ) {
      equipRefineRecycleMode = savedEquipRefine.recycleMode;
    }
    var savedEquipLimit = Number(savedEquipRefine.maxSteps);
    if (EQUIP_REFINE_LIMITS.indexOf(savedEquipLimit) >= 0) {
      equipRefineMaxSteps = savedEquipLimit;
    }
  } catch (e) {}
  try {
    var savedUpgrade = JSON.parse(
      window.localStorage.getItem(CHEST_UPGRADE_KEY) || "{}"
    );
    var savedThreshold = Number(savedUpgrade.threshold);
    if (!Number.isFinite(savedThreshold) && typeof savedUpgrade.autoEquip === "boolean") {
      savedThreshold = savedUpgrade.autoEquip
        ? Number(savedUpgrade.matchCount) || 0
        : 0;
    }
    if (savedThreshold >= 0 && savedThreshold <= 4) {
      chestReplaceThreshold = Math.floor(savedThreshold);
    }
    if (Array.isArray(savedUpgrade.priority)) {
      var candidatePriority = savedUpgrade.priority.map(Number);
      var validPriority = candidatePriority.length === 4 &&
        [1, 2, 3, 4].every(function(type) {
          return candidatePriority.indexOf(type) >= 0;
        });
      if (validPriority) CHEST_BASE_PRIORITY = candidatePriority;
    }
  } catch (e) {}

  function chestProfile() {
    return CHEST_PROFILES[chestSpeed] || CHEST_PROFILES[1];
  }

  function setChestSpeed(value) {
    if (CHEST_SPEEDS.indexOf(value) < 0) return;
    chestSpeed = value;
    try { window.localStorage.setItem(CHEST_SPEED_KEY, String(value)); } catch (e) {}
  }

  function chestDelay(ms) {
    return Math.max(0, Math.round((Number(ms) || 0) / chestProfile().factor));
  }

  function chestSellBatchSize(baseSize) {
    return Math.min(150, Math.max(Number(baseSize) || 1, chestProfile().sellBatch));
  }

  function chestSpeedText() {
    return "开箱倍速：" + chestSpeed + "x（实际约" + chestProfile().factor + "x）";
  }

  var SECRET_DICE_SPEED_KEY = "yd_secret_dice_speed_v1";
  var SECRET_DICE_SPEEDS = [1, 2, 3, 5, 8];
  var SECRET_DICE_PROFILES = {
    1: { gapMs: 100, concurrency: 1, label: "稳定100ms·单发" },
    2: { gapMs: 50,  concurrency: 1, label: "稳快50ms·单发" },
    3: { gapMs: 25,  concurrency: 1, label: "高速25ms·单发" },
    5: { gapMs: 15,  concurrency: 2, label: "极速15ms·2并发" },
    8: { gapMs: 0,   concurrency: 3, label: "狂暴0ms·3并发" }
  };
  var secretDiceSpeed = 2;
  try {
    var savedDiceSpeed = Number(window.localStorage.getItem(SECRET_DICE_SPEED_KEY));
    if (SECRET_DICE_SPEEDS.indexOf(savedDiceSpeed) >= 0) secretDiceSpeed = savedDiceSpeed;
  } catch (e) {}
  function secretDiceProfile() {
    return SECRET_DICE_PROFILES[secretDiceSpeed] || SECRET_DICE_PROFILES[2];
  }
  function setSecretDiceSpeed(value) {
    if (SECRET_DICE_SPEEDS.indexOf(value) < 0) return;
    secretDiceSpeed = value;
    try { window.localStorage.setItem(SECRET_DICE_SPEED_KEY, String(value)); } catch (e) {}
  }
  function secretDiceSpeedText() {
    return "骰子倍速：" + secretDiceSpeed + "x（" + secretDiceProfile().label + "）";
  }

  function saveChestUpgradeSettings() {
    try {
      window.localStorage.setItem(
        CHEST_UPGRADE_KEY,
        JSON.stringify({
          threshold: chestReplaceThreshold,
          priority: CHEST_BASE_PRIORITY.slice()
        })
      );
    } catch (e) {}
  }

  function chestUpgradeText() {
    return chestReplaceThreshold
      ? "替换更优装备：" + chestReplaceThreshold + "条"
      : "替换更优装备：关";
  }

  function saveEquipRefineSettings() {
    try {
      window.localStorage.setItem(
        EQUIP_REFINE_KEY,
        JSON.stringify({
          recycleMode: equipRefineRecycleMode,
          maxSteps: equipRefineMaxSteps
        })
      );
    } catch (e) {}
  }

  function equipRefineRecycleText() {
    var labels = {
      auto: "优先分解",
      sell: "仅出售",
      decompose: "仅分解"
    };
    return "装备回收：" + (labels[equipRefineRecycleMode] || "优先分解");
  }

  function equipRefineLimitText() {
    return "本次强化上限：" +
      (equipRefineMaxSteps ? equipRefineMaxSteps + "次" : "全部");
  }

  function cycleEquipRefineRecycleMode() {
    var index = EQUIP_REFINE_RECYCLE_MODES.indexOf(equipRefineRecycleMode);
    equipRefineRecycleMode =
      EQUIP_REFINE_RECYCLE_MODES[
        (index + 1) % EQUIP_REFINE_RECYCLE_MODES.length
      ];
    saveEquipRefineSettings();
  }

  function cycleEquipRefineLimit() {
    var index = EQUIP_REFINE_LIMITS.indexOf(equipRefineMaxSteps);
    equipRefineMaxSteps =
      EQUIP_REFINE_LIMITS[
        (index + 1) % EQUIP_REFINE_LIMITS.length
      ];
    saveEquipRefineSettings();
  }

  var SECRET_SETTINGS_KEY = "yd_secret_settings_v1";
  var SECRET_DIAMOND_BUDGETS = [
    500000,
    1000000,
    5000000,
    10000000,
    50000000,
    500000000
  ];
  var secretClaimRewards = true;
  var secretAutoPurchase = true;
  var secretDiamondBudget = 5000000;
  try {
    var savedSecret = JSON.parse(
      window.localStorage.getItem(SECRET_SETTINGS_KEY) || "{}"
    );
    if (typeof savedSecret.autoPurchase === "boolean") {
      secretAutoPurchase = savedSecret.autoPurchase;
    }
    if (typeof savedSecret.claimRewards === "boolean") {
      secretClaimRewards = savedSecret.claimRewards;
    }
    var savedBudget = Number(savedSecret.diamondBudget);
    if (SECRET_DIAMOND_BUDGETS.indexOf(savedBudget) >= 0) {
      secretDiamondBudget = savedBudget;
    }
  } catch (e) {}

  function saveSecretSettings() {
    try {
      window.localStorage.setItem(
        SECRET_SETTINGS_KEY,
        JSON.stringify({
          claimRewards: secretClaimRewards,
          autoPurchase: secretAutoPurchase,
          diamondBudget: secretDiamondBudget
        })
      );
    } catch (e) {}
  }

  function secretCompactNumber(value) {
    var number = Number(value) || 0;
    if (number >= 100000000) return (number / 100000000) + "亿";
    if (number >= 10000) return (number / 10000) + "万";
    return String(number);
  }

  function secretBudgetText() {
    return "本次钻石消耗上限：" + secretCompactNumber(secretDiamondBudget);
  }

  function secretClaimText() {
    return "自动领取奖励：" + (secretClaimRewards ? "开" : "关");
  }

  function secretPurchaseText() {
    return "自动补购与钻石上限：" +
      (secretAutoPurchase ? "开" : "关") + " · " +
      secretCompactNumber(secretDiamondBudget) +
      "（约" + Math.max(1, Math.floor(secretDiamondBudget / 500)) + "轮）";
  }

  function cycleSecretBudget() {
    var index = SECRET_DIAMOND_BUDGETS.indexOf(secretDiamondBudget);
    secretDiamondBudget =
      SECRET_DIAMOND_BUDGETS[(index + 1) % SECRET_DIAMOND_BUDGETS.length];
    saveSecretSettings();
  }

  function openSecretPurchasePanel() {
    if (!featureAllowed("secretPurchase")) return;
    var old = document.getElementById("yd_secret_purchase_panel");
    if (old) old.remove();
    var box = document.createElement("div");
    box.id = "yd_secret_purchase_panel";
    box.style.cssText =
      "position:fixed;top:84px;right:20px;z-index:2147483600;width:330px;" +
      "padding:12px;border:2px solid #d7b46a;border-radius:12px;" +
      "background:rgba(20,30,22,.99);color:#eee6d2;font:13px/1.5 sans-serif;" +
      "box-shadow:0 10px 34px #000c";
    box.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'>" +
        "<b style='color:#ffe6a8;font-size:17px'>自动补购与钻石上限</b>" +
        "<button type='button' id='yd_sp_close' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<label style='display:flex;align-items:center;gap:8px;margin:8px 0;padding:8px;" +
      "border:1px solid #415347;border-radius:7px;background:#1a281d'>" +
        "<input id='yd_sp_auto' type='checkbox' style='width:16px;height:16px'>" +
        "<span>未启用礼包补购时，用钻石补普通骰子</span>" +
      "</label>" +
      "<div style='margin:9px 0 5px;color:#cfc7b2'>本次钻石消耗上限</div>" +
      "<select id='yd_sp_budget' style='width:100%;box-sizing:border-box;padding:8px;" +
      "border:1px solid #5d755f;border-radius:7px;background:#111a13;color:#f2ead4'>" +
        SECRET_DIAMOND_BUDGETS.map(function(value) {
          return "<option value='" + value + "'" +
            (value === secretDiamondBudget ? " selected" : "") + ">" +
            secretCompactNumber(value) + " 钻石（约 " +
            Math.max(1, Math.floor(value / 500)) + " 轮十连）</option>";
        }).join("") +
      "</select>" +
      "<div id='yd_sp_hint' style='margin:8px 0;color:#8fa99a;font-size:10px'>" +
        "自动补购开启时，普通十连的最大轮数按“上限 ÷ 500 钻石/轮”计算。</div>" +
      "<button id='yd_sp_save' type='button' style='width:100%;padding:9px;" +
      "border:1px solid #8ecf9b;border-radius:8px;background:#28653e;" +
      "color:#eaffed;font-weight:bold'>保存设置</button>";
    document.body.appendChild(box);
    var autoInput = box.querySelector("#yd_sp_auto");
    var budgetInput = box.querySelector("#yd_sp_budget");
    autoInput.checked = secretAutoPurchase;
    box.querySelector("#yd_sp_close").onclick = function() {
      box.remove();
    };
    box.querySelector("#yd_sp_save").onclick = function() {
      secretAutoPurchase = !!autoInput.checked;
      secretDiamondBudget = Number(budgetInput.value) || 5000000;
      saveSecretSettings();
      box.remove();
      FEATURES.some(function(feature) {
        return (feature.buttons||[]).some(function(item) {
          if (item.key !== "secretPurchase") return false;
          item.text = secretPurchaseText();
          return true;
        });
      });
      uiLog(secretPurchaseText(), "info");
      renderConsole();
    };
  }

  function chestPriorityAttr(type) {
    for (var i = 0; i < CHEST_PRIORITY_ATTRS.length; i++) {
      if (CHEST_PRIORITY_ATTRS[i].type === Number(type)) {
        return CHEST_PRIORITY_ATTRS[i];
      }
    }
    return { type: Number(type), label: "属性" + type };
  }

  function chestPriorityText(slot) {
    return "优先" + (slot + 1) + "：" +
      chestPriorityAttr(CHEST_BASE_PRIORITY[slot]).label;
  }

  function chestPrioritySummaryText() {
    return "属性优先级：" + CHEST_BASE_PRIORITY.map(function(type) {
      return chestPriorityAttr(type).label;
    }).join(" > ");
  }

  function moveChestPriority(slot, delta) {
    var target = slot + delta;
    if (target < 0 || target >= CHEST_BASE_PRIORITY.length) return false;
    var value = CHEST_BASE_PRIORITY[slot];
    CHEST_BASE_PRIORITY[slot] = CHEST_BASE_PRIORITY[target];
    CHEST_BASE_PRIORITY[target] = value;
    saveChestUpgradeSettings();
    return true;
  }

  async function runChest() {
  chestLastResult = null;
  const chestRunStartedAt = Date.now();

  // ============================================================
  //                     可调参数
  //        以下时间单位全部为毫秒，1000 = 1秒
  // ============================================================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 100,

    // 每批优先尝试开启的宝箱数量
    boxesPerBatch: 50,

    // 每次出售请求最多提交多少件装备（倍速会放大，最高50件）
    sellBatchSize: 20,

    // 每批“开箱并出售”全部完成后，再等待多久开始下一批
    batchGapMs: 50,

    // 每次出售请求完成后等待多久，再提交下一批出售
    waitAfterSellMs: 50,

    // 服务端拒绝当前开箱数量后，降低数量重试前等待多久
    serverRejectRetryDelayMs: 250,

    // 开箱后等待装备列表同步的最长时间
    openListSyncTimeoutMs: 6000,

    // 等待装备列表同步时的轮询间隔
    openListPollMs: 80,

    // 服务器拒绝开箱数量时，依次尝试的较小数量
    fallbackCounts: [20, 15, 10, 5, 1],

    // 如果连续成功，批次间隔每次恢复多少毫秒
    adaptiveGapRecoveryMs: 5,

    // 触发一次限频后，批次间隔增加多少毫秒
    adaptiveGapIncreaseMs: 50,

    // 限频后批次间隔最大可以增加到多少毫秒
    maxAdaptiveBatchGapMs: 500,

    // 单次请求超过多久视为超时
    requestTimeoutMs: 15000,

    // 同一次操作遇到限频时最多重试几次
    maxRateLimitRetries: 6,

    // 首次限频等待时间，后续按2倍递增
    rateLimitBaseCooldownMs: 2000,

    // 单次限频最长等待时间
    rateLimitMaxCooldownMs: 60000,

    // 限频等待附加的随机抖动上限，避免同时撞频率限制
    rateLimitJitterMs: 300,

    // 是否遵守游戏当前宝箱阶级的单次开箱上限
    respectChestCapacity: true,

    // 数量被拒绝时，是否自动尝试 fallbackCounts
    fallbackWhenRejected: true,

    // 是否直接出售脚本开始前已有的未处理装备
    sellExistingEquipment: true,

    // 是否自动关闭开箱奖励弹窗
    closeRewardPopups: true,

    // 出售类型：0=出售，1=分解
    sellType: 0
  };
  // ============================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const model = G.OpenBoxModel;
  const sleep = ms => new Promise(resolve => ydWorkerSetTimeout(resolve, ms));

  const BOX_ITEM_ID = 10400000;

  let adaptiveBatchGapMs = CONFIG.batchGapMs;
  let rateLimitCount = 0;
  let openedBoxes = 0;
  let equippedUpgrades = 0;
  let soldEquipment = 0;
  let completedBatches = 0;

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);
    const jitterMs = Math.floor(
      Math.random() * CONFIG.rateLimitJitterMs
    );

    // 游戏 RPC 已缓存服务端冷却时间；按剩余时间等待，避免固定多等1秒。
    if (serverWaitMs > 0) {
      return Math.min(
        CONFIG.rateLimitMaxCooldownMs,
        serverWaitMs + 100 + jitterMs
      );
    }

    const fallbackWaitMs =
      CONFIG.rateLimitBaseCooldownMs *
      Math.pow(2, attempt - 1);

    const limitedWaitMs = Math.min(
      CONFIG.rateLimitMaxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return limitedWaitMs + jitterMs;
  }

  function increaseBatchGapAfterLimit() {
    adaptiveBatchGapMs = Math.min(
      CONFIG.maxAdaptiveBatchGapMs,
      adaptiveBatchGapMs + CONFIG.adaptiveGapIncreaseMs
    );

    console.warn(
      `检测到限频，后续批次间隔调整为${adaptiveBatchGapMs}ms`
    );
  }

  function recoverBatchGapAfterSuccess() {
    adaptiveBatchGapMs = Math.max(
      CONFIG.batchGapMs,
      adaptiveBatchGapMs - CONFIG.adaptiveGapRecoveryMs
    );
  }

  function closeRewardPopups() {
    if (!CONFIG.closeRewardPopups) return;

    try {
      G.ViewManager.closeEasy("OpenBoxCommonGetRewardWin");
    } catch (error) {
      console.warn("关闭奖励弹窗失败:", error);
    }
  }

  function getBoxStock() {
    return Number(
      model.getItemCountById(BOX_ITEM_ID)
    ) || 0;
  }

  function getValidOpenList() {
    return (model.getOpenList() || []).filter(
      item => item && Number.isFinite(Number(item.uid))
    );
  }

  async function sendRpc(tag, payload, label) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            model.Rpc(tag, payload, resolve, reject);
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          addUiMetric(
            "rateLimit",
            1,
            `${label}触发限频，等待${waitMs}ms后重试`,
            "warn"
          );
          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          increaseBatchGapAfterLimit();
          await sleep(waitMs);
          continue;
        }

        return reply;
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(error, attempt);

          addUiMetric(
            "rateLimit",
            1,
            `${label}触发限频，等待${waitMs}ms后重试`,
            "warn"
          );
          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`,
            error
          );

          increaseBatchGapAfterLimit();
          await sleep(waitMs);
          continue;
        }

        // 开箱或出售超时后不自动重发，避免重复操作
        throw error;
      }
    }

    throw new Error(
      `${label}连续触发限频，达到最大重试次数`
    );
  }

  async function waitForOpenEquipment(stockBefore) {
    const startedAt = Date.now();

    while (
      Date.now() - startedAt <
      CONFIG.openListSyncTimeoutMs
    ) {
      const list = getValidOpenList();
      if (list.length > 0) return list;

      if (getBoxStock() < stockBefore) {
        await sleep(chestDelay(CONFIG.openListPollMs));
        continue;
      }

      await sleep(chestDelay(CONFIG.openListPollMs));
    }

    return getValidOpenList();
  }

  function equipmentAttrName(type) {
    var attr = G.Config.KnightsAttributeConfig &&
      G.Config.KnightsAttributeConfig[type];
    try {
      return window.OpenBoxUtil.ConvertLanguageToText(attr && attr.name) ||
        ("属性" + type);
    } catch (_) {
      return "属性" + type;
    }
  }

  function equipmentAttrValue(type, value) {
    var attr = G.Config.KnightsAttributeConfig &&
      G.Config.KnightsAttributeConfig[type];
    if (attr && Number(attr.type) === 2) {
      return (Number(value || 0) / 100).toFixed(2) + "%";
    }
    return String(Number(value || 0));
  }

  function equipmentAttrs(attrs) {
    var result = {};
    (attrs || []).forEach(function(attr) {
      var type = Number(attr && attr.type);
      if (type) result[type] = Number(attr.value) || 0;
    });
    return result;
  }

  function compareEquipmentToWorn(item) {
    var itemCfg = G.Config.KnightsItemConfig &&
      G.Config.KnightsItemConfig[item.id] || {};
    var part = Number(itemCfg.subtype) || Number(item.type) || 0;
    if (!part || !Array.isArray(item.attrs)) return null;
    var current = typeof model.getEquipByPart === "function"
      ? model.getEquipByPart(part)
      : null;
    var nextValues = equipmentAttrs(item.attrs);
    var currentValues = equipmentAttrs(current && current.attrs);
    var fixed = CHEST_BASE_PRIORITY.map(function(type) {
      var nextValue = Number(nextValues[type]) || 0;
      var currentValue = Number(currentValues[type]) || 0;
      return {
        type: type,
        current: currentValue,
        next: nextValue,
        better: nextValue > currentValue
      };
    });
    var fixedWins = fixed.filter(function(row) {
      return row.better;
    }).length;
    var requiredRows = fixed.slice(0, chestReplaceThreshold);
    var priorityWins = requiredRows.filter(function(row) {
      return row.better;
    }).length;
    var baseTypes = { 1: true, 2: true, 3: true, 4: true };
    var specialTypes = {};
    Object.keys(nextValues).concat(Object.keys(currentValues)).forEach(
      function(type) {
        var numberType = Number(type);
        if (numberType && !baseTypes[numberType]) {
          specialTypes[numberType] = true;
        }
      }
    );
    var special = Object.keys(specialTypes).map(function(type) {
      var numberType = Number(type);
      return {
        type: numberType,
        current: Number(currentValues[numberType]) || 0,
        next: Number(nextValues[numberType]) || 0
      };
    });
    var specialBetter = special.filter(function(row) {
      return row.next > row.current;
    }).length;
    var specialWorse = special.filter(function(row) {
      return row.next < row.current;
    }).length;
    var fixedText = fixed.map(function(row) {
      var arrow = row.next > row.current ? "↑" :
        row.next < row.current ? "↓" : "=";
      return equipmentAttrName(row.type) + " " +
        equipmentAttrValue(row.type, row.current) + "→" +
        equipmentAttrValue(row.type, row.next) + arrow;
    }).join(" ");
    var specialText = special
      .filter(function(row) {
        return row.next !== row.current;
      })
      .slice(0, 6)
      .map(function(row) {
        var arrow = row.next > row.current ? "↑" : "↓";
        return equipmentAttrName(row.type) + " " +
          equipmentAttrValue(row.type, row.current) + "→" +
          equipmentAttrValue(row.type, row.next) + arrow;
      }).join(" ");
    return {
      part: part,
      current: current,
      fixedWins: fixedWins,
      priorityWins: priorityWins,
      fixedText: fixedText,
      specialBetter: specialBetter,
      specialWorse: specialWorse,
      specialText: specialText,
      replace: !current || (
        chestReplaceThreshold > 0 &&
        priorityWins === chestReplaceThreshold
      )
    };
  }

  function syncChestEquipmentSwap(part, item, previous) {
    if (typeof model.updateEquipByPart === "function") model.updateEquipByPart(part, item);
    var list = model.getOpenList();
    for (var i = list.length - 1; i >= 0; i--) {
      if (Number(list[i].uid) === Number(item.uid)) list.splice(i, 1);
    }
    if (previous && Number(previous.uid) > 0 && Number(previous.uid) !== Number(item.uid) &&
        !list.some(function(e) { return Number(e.uid) === Number(previous.uid); })) {
      list.push(typeof previous.getProtoData === "function" ? previous.getProtoData() : previous);
    }
    try { G.MessageCenter.ins().dispatch(16); } catch (e) {}
  }

  let chestSwapPending=false;
  async function wearTargetUpgrades(candidates){
    chestSwapPending=true;
    const best=new Map(),info=model.info,requirePower=chestSupremeAttrCfg.requirePower!==false;
    if(!chestSupremeAttrCfg.attrIds.length)throw Error('请先选择至尊目标属性');
    function rank(item){try{return diff(item);}catch(e){if(requirePower)throw e;return null;}}
    function diff(item){
      if(!window.AttrPowerUtil?.getNewEquipAttrDiffPower||!window.OpenBoxConst?.EquipInfo)throw Error('战力计算未就绪，暂停出售');
      const change=window.AttrPowerUtil.getNewEquipAttrDiffPower(new window.OpenBoxConst.EquipInfo(item),true);
      if(!Number.isFinite(change))throw Error('战力差未确认，暂停出售');
      return change;
    }
    for(const item of candidates){
      if(!matchesChestSupremeAttr(item))continue;
      const part=Number(G.Config.KnightsItemConfig[item.id]?.subtype||item.type);
      const gain=rank(item);
      if(!part)throw Error('目标装备部位或战力差未读取，暂停出售');
      if((!requirePower||gain>0)&&(!best.has(part)||(gain??-Infinity)>(best.get(part).gain??-Infinity)))best.set(part,{item,gain});
    }
    let replaced=0;
    for(const [part,{item}] of best){
      const gain=rank(item);
      if(requirePower&&gain<=0)continue;
      const uid=Number(item.uid);
      if(model.info!==info||!uid||!getValidOpenList().some(e=>Number(e.uid)===uid))throw Error('目标装备已变化，暂停出售');
      const current=model.getEquipByPart(part);
      const previous=current?.getProtoData?.()||current;
      const payload={uid,assistantAck:1,requestId:'console-wear-'+Date.now()+'-'+uid};
      const slot=model.__equipmentCraftInheritanceSlots?.[part];
      if(!model.__equipmentCraftInheritanceDirty?.[part]&&slot&&Number.isFinite(Number(slot.slotVersion)))payload.craftSlotVersion=Number(slot.slotVersion);
      const reply=await sendRpc(10001,payload,'穿戴目标至尊装备P'+part);
      if(model.info!==info||!reply||Number(reply.result??0)!==0||(!reply.equip&&(window.EquipmentCraft||reply.result==null)))throw Error('P'+part+' 换装未确认，暂停出售');
      const worn=reply.equip||item,old=reply.previous||previous,inherit=reply.craftInheritance;
      if(Number(worn.uid)!==uid||(worn.type!=null&&Number(worn.type)!==part)||(old&&Number(old.uid)===uid)||
        (previous&&Number(old.uid)!==Number(previous.uid))||(inherit&&(Number(inherit.slot)!==part||Number(inherit.slotVersion)<Number(slot?.slotVersion))))throw Error('换装回执不匹配，暂停出售');
      syncChestEquipmentSwap(part,worn,old);
      if(Number(model.getEquipByPart(part)?.uid)!==uid)throw Error('穿戴状态未同步，暂停出售');
      if(inherit){
        (model.__equipmentCraftInheritanceSlots ||= {})[part]={...inherit,_equippedUid:uid};
        if(model.__equipmentCraftInheritanceDirty)delete model.__equipmentCraftInheritanceDirty[part];
      }
      replaced++;
      addUiMetric('equipUpgrade',1,'至尊属性命中 P'+part+(gain===null?'':' · 战力 '+(gain>0?'+':'')+gain)+' · 已穿戴','success');
    }
    chestSwapPending=false;
    return replaced;
  }

  async function equipBetterEquipment(candidates) {
    if(chestSupremeAttrCfg.enabled)return wearTargetUpgrades(candidates);
    if (chestReplaceThreshold <= 0) return 0;
    var replaced = 0;
    for (var i = 0; i < candidates.length; i++) {
      var item = candidates[i];
      if (!item || !Number(item.uid)) continue;
      var stillOpen = getValidOpenList().some(function(openItem) {
        return Number(openItem.uid) === Number(item.uid);
      });
      if (!stillOpen) continue;
      var comparison = compareEquipmentToWorn(item);
      if (!comparison) continue;
      var compareText =
        "P" + comparison.part + " 前" + chestReplaceThreshold + "项 " +
        comparison.priorityWins + "/" +
        chestReplaceThreshold + (comparison.current ? "" : "（原装备为空）") +
        " | " + comparison.fixedText +
        (comparison.specialText
          ? " | 特殊↑" + comparison.specialBetter +
            "↓" + comparison.specialWorse + " " + comparison.specialText
          : "");
      if (!comparison.replace) {
        uiLog("装备保留：" + compareText, "info");
        continue;
      }
      try {
        var reply = await sendRpc(
          10001,
          { uid: Number(item.uid) },
          "替换装备P" + comparison.part
        );
        if (
          reply &&
          reply.result !== undefined &&
          Number(reply.result) !== 0
        ) {
          throw new Error(JSON.stringify(reply));
        }
        syncChestEquipmentSwap(comparison.part, item, comparison.current);
        replaced++;
        addUiMetric(
          "equipUpgrade",
          1,
          "装备替换：" + compareText,
          "success"
        );
      } catch (error) {
        addUiMetric(
          "error",
          1,
          "装备替换失败 P" + comparison.part + "：" + getErrorMessage(error),
          "error"
        );
      }
    }
    return replaced;
  }

  async function sellAllCurrentEquipment() {
    while (true) {
      if(chestSwapPending)throw Error('穿戴结果未确认，未出售');
      const list = getValidOpenList();
      if(chestSupremeAttrCfg.enabled&&list.some(item=>item.craftProtected||item.__equipmentCraftProtected||window.EquipmentCraft?.protectedEquip?.(item)))throw Error('存在洗炼或强化保护装备，暂停出售');
      if (list.length === 0) return;

      const batch = list.slice(0, chestSellBatchSize(CONFIG.sellBatchSize));

      const uids = batch
        .map(item => Number(item.uid))
        .filter(uid => Number.isFinite(uid) && uid > 0);

      if (uids.length === 0) {
        throw new Error("装备UID无效，无法出售");
      }

      const reply = await sendRpc(
        10002,
        {
          uids,
          type: CONFIG.sellType,
          decomposes: []
        },
        "出售装备"
      );

      console.log("出售返回:", reply);

      if (
        !reply ||
        !Array.isArray(reply.uids) ||
        Number(reply.result) !== 0
      ) {
        throw new Error(
          `出售未完整成功: ${JSON.stringify(reply)}`
        );
      }

      const confirmed = new Set(
        reply.uids.map(uid => Number(uid))
      );

      if (confirmed.size !== uids.length) {
        throw new Error(
          `出售数量不一致：提交${uids.length}件，` +
          `确认${confirmed.size}件`
        );
      }

      const currentList = model.getOpenList();

      for (let i = currentList.length - 1; i >= 0; i--) {
        if (confirmed.has(Number(currentList[i].uid))) {
          currentList.splice(i, 1);
        }
      }

      soldEquipment += confirmed.size;

      console.log(
        `出售完成：本批${confirmed.size}件，` +
        `累计${soldEquipment}件`
      );
      addUiMetric(
        "chestSell",
        confirmed.size,
        `出售装备 ${confirmed.size} 件，累计 ${soldEquipment} 件`,
        "success"
      );

      closeRewardPopups();

      // 每次出售完成后等待
      await sleep(chestDelay(CONFIG.waitAfterSellMs));
    }
  }

  function buildCandidateCounts(
    requestedCount,
    chestCapacity
  ) {
    const candidates = [];

    const primaryCount = CONFIG.respectChestCapacity
      ? Math.min(requestedCount, chestCapacity)
      : requestedCount;

    candidates.push(primaryCount);

    if (CONFIG.fallbackWhenRejected) {
      [
        Math.min(requestedCount, chestCapacity),
        ...CONFIG.fallbackCounts
      ].forEach(count => {
        if (
          Number.isInteger(count) &&
          count > 0 &&
          count <= requestedCount &&
          !candidates.includes(count)
        ) {
          candidates.push(count);
        }
      });
    }

    return candidates;
  }

  async function tryOpenBoxes(
    requestedCount,
    chestCapacity
  ) {
    const candidates = buildCandidateCounts(
      requestedCount,
      chestCapacity
    );

    for (const count of candidates) {
      const stockBefore = getBoxStock();
      const listCountBefore = getValidOpenList().length;

      console.log(
        `尝试开启${count}个宝箱，` +
        `当前库存${stockBefore}个`
      );

      const reply = await sendRpc(
        10000,
        {
          count
        },
        `开启${count}个宝箱`
      );

      console.log("开箱返回:", reply);

      if (
        reply &&
        Number(reply.result) === 0 &&
        Array.isArray(reply.rewards)
      ) {
        addUiMetric(
          "chestOpen",
          count,
          `开箱成功 ${count} 个，库存剩余 ${getBoxStock()} 个`,
          "success"
        );
        return {
          count,
          reply
        };
      }

      const stockChanged =
        getBoxStock() < stockBefore;

      const listChanged =
        getValidOpenList().length > listCountBefore;

      // 回包异常，但服务端已实际扣箱或新增装备
      if (stockChanged || listChanged) {
        console.warn(
          "服务端返回异常结果，但库存或装备列表已经变化，" +
          "按成功处理"
        );

        return {
          count,
          reply
        };
      }

      const hasNextCandidate =
        candidates.indexOf(count) < candidates.length - 1;

      if (
        reply &&
        Number(reply.result) === 1 &&
        hasNextCandidate
      ) {
        console.warn(
          `服务端拒绝开启${count}个宝箱，` +
          `准备尝试较小数量`
        );

        // 服务端拒绝后，降低数量前等待
        await sleep(chestDelay(CONFIG.serverRejectRetryDelayMs));
        continue;
      }

      throw new Error(
        `开箱失败: ${JSON.stringify(reply)}`
      );
    }

    throw new Error("所有候选开箱数量均被服务端拒绝");
  }

  const existingEquipment = getValidOpenList();
  let startupEquipReplaced = 0;

  if (existingEquipment.length > 0) {
    if (chestSupremeAttrCfg.enabled || chestReplaceThreshold > 0) {
      uiLog(
        "开始前比较 " + existingEquipment.length +
        " 件已有装备，达标时先替换",
        "info"
      );
      startupEquipReplaced = await equipBetterEquipment(existingEquipment);
    }
    if (!CONFIG.sellExistingEquipment) {
      console.error(
        `开始前已有${existingEquipment.length}件装备，` +
        "当前参数禁止自动出售"
      );
      return;
    }

    console.warn(
      `检测到${existingEquipment.length}件已有装备，` +
      "先按要求直接出售"
    );

    try {
      await sellAllCurrentEquipment();
    } catch (error) {
      console.error("出售已有装备失败，停止:", error);
      return;
    }
  }

  const initialStock = getBoxStock();
  const tier = model.getBoxTier();
  const chestCapacity =
    Number(model.getChestCount(tier)) || 1;

  console.log("开始连续开宝箱", {
    宝箱数量: initialStock,
    宝箱阶级: tier,
    当前单次上限: chestCapacity,
    每批期望数量: CONFIG.boxesPerBatch,
    开箱档位: `${chestSpeed}x`,
    实际倍率: `${chestProfile().factor}x`,
    批次间隔: `${chestDelay(CONFIG.batchGapMs)}ms`,
    出售间隔: `${chestDelay(CONFIG.waitAfterSellMs)}ms`,
    出售批量: chestSellBatchSize(CONFIG.sellBatchSize),
    启动前替换装备: startupEquipReplaced,
    已有装备已处理: existingEquipment.length
  });

  if (initialStock <= 0) {
    console.warn("当前没有宝箱");
    return;
  }

  // 没有总批次上限，一直运行到宝箱库存为0
  while (!STOP.chest) {
    beginLoggedOperation();

    const stockBefore = getBoxStock();

    if (stockBefore <= 0) {
      console.log("宝箱已经全部开完");
      break;
    }

    try {
      const requestedCount = Math.min(
        CONFIG.boxesPerBatch,
        stockBefore
      );

      const result = await tryOpenBoxes(
        requestedCount,
        chestCapacity
      );

      const equipment = await waitForOpenEquipment(
        stockBefore
      );

      if (
        getBoxStock() >= stockBefore &&
        equipment.length === 0
      ) {
        throw new Error(
          "宝箱库存和装备列表均未变化，停止以避免死循环"
        );
      }

      openedBoxes += result.count;
      completedBatches++;

      equippedUpgrades += await equipBetterEquipment(equipment);

      console.log(
        `开箱完成：本批${result.count}个，` +
        `累计${openedBoxes}个，` +
        `本批开出装备${equipment.length}件`
      );

      closeRewardPopups();

      // 穿戴已确认，再出售换下的旧装备及本批剩余装备
      await sellAllCurrentEquipment();

      var leftAfterSell = getValidOpenList();
      if (leftAfterSell.length > 0) {
        throw new Error("出售后仍有装备残留，停止");
      }

      recoverBatchGapAfterSuccess();

      // 每批开箱并出售完成后等待
      await sleep(chestDelay(adaptiveBatchGapMs));
    } catch (error) {
      addUiMetric(
        "error",
        1,
        `第${completedBatches + 1}批异常：` + getErrorMessage(error),
        "error"
      );
      console.error(
        `第${completedBatches + 1}批异常，停止:`,
        error
      );
      break;
    }
  }

  try {
    if (!chestSwapPending && getValidOpenList().length > 0) {
      console.warn("检测到残留装备，最后再出售一次");
      await sellAllCurrentEquipment();
    }
  } catch (error) {
    console.error("最后出售装备失败:", error);
  }

  console.log("开宝箱执行结束", {
    本次开箱数量: openedBoxes,
    完成批次: completedBatches,
    出售装备数量: soldEquipment,
    装备替换数量: equippedUpgrades,
    宝箱剩余: getBoxStock(),
    未处理装备: getValidOpenList().length,
    累计限频: rateLimitCount,
    开箱档位: `${chestSpeed}x`,
    实际倍率: `${chestProfile().factor}x`,
    最终批次间隔: `${chestDelay(adaptiveBatchGapMs)}ms`,
    最终出售批量: chestSellBatchSize(CONFIG.sellBatchSize)
  });
  chestLastResult = {
    openedBoxes,
    completedBatches,
    equippedUpgrades,
    rateLimitCount,
    speed: chestSpeed,
    factor: chestProfile().factor,
    elapsedMs: Date.now() - chestRunStartedAt
  };

  }

  function equipPartName(part) {
    var names = window.OpenBoxConst &&
      window.OpenBoxConst.partChineseName;
    return names && names[part] || ("部位" + part);
  }

  function getEquipmentRefinePlan() {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    var equipModel = g && g.EquipModel;
    var cfg = g && g.Config;
    if (!model || !equipModel || !cfg) {
      throw new Error("装备数据尚未加载");
    }
    var refineTierKeys = Object.keys(
      cfg.KnightsRefineConfig || {}
    ).map(Number).filter(Number.isFinite).sort(function(a, b) {
      return a - b;
    });
    var maxStar = refineTierKeys.length
      ? refineTierKeys[refineTierKeys.length - 1]
      : 0;
    var stones = Number(
      model.getItemCountById(EQUIP_REFINE_STONE_ID)
    ) || 0;
    var rows = [];
    for (var part = 1; part <= 12; part++) {
      var equip = model.getEquipByPart(part);
      if (!equip) continue;
      var itemCfg = cfg.KnightsItemConfig[equip.id] || {};
      var eligible = false;
      try {
        eligible = !!equipModel.checkRefineOpenById(equip.id);
      } catch (e) {}
      var star = 0;
      try {
        star = Number(equipModel.getLvBySlot(part)) || 0;
      } catch (e) {}
      var tier = cfg.KnightsRefineConfig[star] || {};
      var costs = (tier.cost || []).filter(function(cost) {
        return cost && Number(cost.id) > 0 && Number(cost.count) > 0;
      });
      var row = {
        part: part,
        name: equipPartName(part),
        uid: Number(equip.uid) || 0,
        itemId: Number(equip.id) || 0,
        quality: Number(itemCfg.quality) || 0,
        star: star,
        maxStar: maxStar,
        eligible: eligible,
        costs: costs,
        affordable: false,
        maxed: !eligible || !costs.length
      };
      if (eligible && costs.length) {
        row.affordable = costs.every(function(cost) {
          return (Number(model.getItemCountById(cost.id)) || 0) >=
            Number(cost.count);
        });
      }
      rows.push(row);
    }
    return {
      stones: stones,
      maxStar: maxStar,
      rows: rows,
      candidates: rows.filter(function(row) {
        return !row.maxed;
      }).sort(function(a, b) {
        return a.star - b.star || a.part - b.part;
      })
    };
  }

  function equipRefineSleep(ms) {
    return new Promise(function(resolve) {
      setTimeout(resolve, ms);
    });
  }

  function closeEquipRefinePopups() {
    try {
      if (window.ViewManager && window.ViewManager.closeEasy) {
        [
          "OpenBoxGetEquipLayer",
          "OpenBoxRewardLayer",
          "CommonRewardLayer"
        ].forEach(function(name) {
          try { window.ViewManager.closeEasy(name); } catch (e) {}
        });
      }
    } catch (e) {}
  }

  async function requestEquipRefine(type, valid) {
    var g = window.GameGlobalYDXZ;
    for (var attempt = 1; attempt <= 6; attempt++) {
      if(valid&&!valid())throw Error("一键开箱精炼已停止");
      var reply;
      try {
        reply = await Promise.race([
          new Promise(function(resolve, reject) {
            g.EquipModel.Rpc(
              10009,
              { type: Number(type) },
              resolve,
              reject
            );
          }),
          new Promise(function(_, reject) {
            setTimeout(function() {
              reject(new Error("精炼请求超时"));
            }, 12000);
          })
        ]);
      } catch (error) {
        if (String(getErrorMessage(error)).indexOf("action_rate_limited") < 0) {
          throw error;
        }
        reply = { error: "action_rate_limited" };
      }
      if (
        reply &&
        String(reply.error || reply.message || "").indexOf(
          "action_rate_limited"
        ) >= 0
      ) {
        equipRefineAdaptiveGapMs = Math.min(
          1500,
          Math.max(
            EQUIP_REFINE_REQUEST_GAP_MS,
            equipRefineAdaptiveGapMs + 120
          )
        );
        var waitMs = Math.min(
          60000,
          Math.max(
            equipRefineAdaptiveGapMs,
            Number(reply.retryAfterMs) ||
            Number(reply.data && reply.data.retryAfterMs) ||
            EQUIP_REFINE_REQUEST_GAP_MS * Math.pow(2, attempt - 1)
          )
        );
        addUiMetric(
          "rateLimit",
          1,
          "装备精炼限频，后续间隔调整为" +
            equipRefineAdaptiveGapMs + "ms" +
            (
              reply && (
                Number(reply.retryAfterMs) ||
                Number(reply.data && reply.data.retryAfterMs)
              )
                ? "（服务器冷却" +
                  (
                    Number(reply.retryAfterMs) ||
                    Number(reply.data && reply.data.retryAfterMs)
                  ) + "ms）"
                : "（本地退避）"
            ),
          "warn"
        );
        await equipRefineSleep(waitMs);
        continue;
      }
      return reply;
    }
    throw new Error("装备精炼连续限频");
  }

  async function refineEquipmentOnce(type, valid) {
    var g = window.GameGlobalYDXZ;
    var beforeStar = Number(g.EquipModel.getLvBySlot(type)) || 0;
    var beforeStone = Number(
      g.OpenBoxModel.getItemCountById(EQUIP_REFINE_STONE_ID)
    ) || 0;
    var reply = await requestEquipRefine(type, valid);
    if (
      !reply ||
      (reply.result !== undefined && Number(reply.result) !== 0) ||
      !reply.slot
    ) {
      throw new Error("精炼结果未确认，已停止以避免重复扣除");
    }
    if (typeof g.OpenBoxModel.updateEquipByPart === "function") {
      g.OpenBoxModel.updateEquipByPart(type, reply.slot);
    }
    try {
      g.MessageCenter.ins().dispatch(25);
    } catch (e) {}
    var end = Date.now() + 5000;
    while (Date.now() < end && !STOP.equipRefine) {
      var star = Number(g.EquipModel.getLvBySlot(type)) || 0;
      var stones = Number(
        g.OpenBoxModel.getItemCountById(EQUIP_REFINE_STONE_ID)
      ) || 0;
      if (star > beforeStar || stones < beforeStone) {
        return {
          starBefore: beforeStar,
          starAfter: star,
          stoneBefore: beforeStone,
          stoneAfter: stones
        };
      }
      await equipRefineSleep(120);
    }
    throw new Error("精炼状态未变化，请手动核对；不会自动重发");
  }

  function equipmentRecycleType(model) {
    if (equipRefineRecycleMode === "sell") return 0;
    var ready = false;
    try {
      ready = model.isSystemOpen(8, false) &&
        !model.checkElfResolutionTimeLimit() &&
        Number(model.getSurplusElfResolutionCount()) > 0;
    } catch (e) {}
    if (equipRefineRecycleMode === "decompose" && !ready) {
      throw new Error("分解未解锁或今日分解额度已满");
    }
    return ready ? 1 : 0;
  }

  async function recycleEquipmentForRefine() {
    var g = window.GameGlobalYDXZ;
    var model = g.OpenBoxModel;
    var total = 0;
    while (!STOP.equipRefine) {
      var list = (model.getOpenList() || []).filter(function(item) {
        return item && Number.isFinite(Number(item.uid));
      });
      if (!list.length) return total;
      if (list.some(function(item) {
        try {
          return window.EquipmentCraft &&
            window.EquipmentCraft.protectedEquip &&
            window.EquipmentCraft.protectedEquip(item);
        } catch (e) {
          return false;
        }
      })) {
        throw new Error("存在洗炼/强化保护装备，请先手动核对");
      }
      var type = equipmentRecycleType(model);
      var limit = chestSellBatchSize(20);
      if (type === 1) {
        try {
          limit = Math.min(
            limit,
            20,
            Number(model.getSurplusElfResolutionCount()) || 0
          );
        } catch (e) {
          limit = Math.min(limit, 20);
        }
      }
      if (limit <= 0) return total;
      var uids = list.slice(0, limit).map(function(item) {
        return Number(item.uid);
      });
      var reply = await Promise.race([
        new Promise(function(resolve, reject) {
          model.Rpc(
            10002,
            { uids: uids, type: type, decomposes: [] },
            resolve,
            reject
          );
        }),
        new Promise(function(_, reject) {
          setTimeout(function() {
            reject(new Error("装备回收请求超时"));
          }, 12000);
        })
      ]);
      if (
        !reply ||
        Number(reply.result) !== 0 ||
        !Array.isArray(reply.uids) ||
        !reply.uids.length
      ) {
        throw new Error(
          (type === 1 ? "分解" : "出售") + "装备结果未确认"
        );
      }
      var confirmed = new Set(reply.uids.map(Number));
      var open = model.getOpenList();
      for (var i = open.length - 1; i >= 0; i--) {
        if (confirmed.has(Number(open[i].uid))) open.splice(i, 1);
      }
      try {
        g.MessageCenter.ins().dispatch(23, type, reply.items || []);
        g.MessageCenter.ins().dispatch(16);
        g.MessageCenter.ins().dispatch(18);
      } catch (e) {}
      total += reply.uids.length;
      addUiMetric(
        "chestSell",
        reply.uids.length,
        (type === 1 ? "分解装备 " : "出售装备 ") +
          reply.uids.length + " 件",
        "success"
      );
      await equipRefineSleep(chestDelay(60));
    }
    return total;
  }

  async function runChestExchange(){
    if(!featureAllowed("equipRefine"))return;
    const g=window.GameGlobalYDXZ;
    if(!g?.EquipModel)throw Error("请先进入游戏主城");
    const alive=()=>!STOP.chestExchange && box.isConnected && __consoleAllowed() && featureState("chest").enabled && featureState("equipRefine").enabled;
    const report=(text,level)=>{st.textContent="一键开箱："+text;uiLog(st.textContent,level||"info")};
    function gameRpc(model,tag,data,ms){
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error("一键开箱请求超时")),ms);
        try{model.Rpc(tag,data,r=>{clearTimeout(timer);resolve(r)},()=>{clearTimeout(timer);reject(Error("一键开箱请求失败"))})}
        catch(e){clearTimeout(timer);reject(e)}
      });
    }
    const sleep=equipRefineSleep;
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
    if(window.__ydChestExchange)throw Error("已有一键开箱进行中");
    const lock=window.__ydChestExchange={};
    try{
      await convertDailyChests(g,alive,report,async valid=>{
        STOP.equipRefine=false;
        try{await runEquipRefine(valid)}finally{STOP.equipRefine=true}
      });
    }finally{if(window.__ydChestExchange===lock)delete window.__ydChestExchange}
  }
  async function runEquipRefine(valid) {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || !g.EquipModel) {
      throw new Error("装备数据尚未加载");
    }
    var refined = 0;
    var stonesSpent = 0;
    var recycled = 0;
    var maxSteps = Number(equipRefineMaxSteps) || 0;
    equipRefineLastResult = null;
    uiLog(
      "一键精炼开始：最低星级优先，神石不保留",
      "info"
    );
    if (!valid && (model.getOpenList() || []).length > 0) {
      recycled = await recycleEquipmentForRefine();
    }
    while (!STOP.equipRefine && (!valid || valid())) {
      if (maxSteps > 0 && refined >= maxSteps) {
        uiLog("达到本次强化上限 " + maxSteps + " 次", "info");
        break;
      }
      var plan = getEquipmentRefinePlan();
      if (!plan.candidates.length) {
        uiLog("没有可继续精炼的已穿戴装备", "warn");
        break;
      }
      var affordable = plan.candidates.filter(function(row) {
        return row.affordable;
      });
      if (affordable.length) {
        var row = affordable[0];
        var result = await refineEquipmentOnce(row.part,valid);
        refined++;
        stonesSpent += Math.max(
          0,
          result.stoneBefore - result.stoneAfter
        );
        addUiMetric(
          "equipRefine",
          1,
          row.name + " 精炼 " + result.starBefore + "→" +
            (result.starAfter || result.starBefore),
          "success"
        );
        if (refined % 10 === 0 || maxSteps > 0) {
          uiLog(
            "装备精炼 " + refined + " 次，最低星级优先",
            "info"
          );
        }
        await equipRefineSleep(equipRefineAdaptiveGapMs);
        continue;
      }
      var otherMissing = false;
      plan.candidates[0].costs.forEach(function(cost) {
        if (
          Number(cost.id) !== EQUIP_REFINE_STONE_ID &&
          (Number(model.getItemCountById(cost.id)) || 0) <
            Number(cost.count)
        ) {
          otherMissing = true;
        }
      });
      if (otherMissing) {
        uiLog("精炼缺少至尊神石以外的材料，停止", "warn");
        break;
      }
      uiLog(
        "至尊神石不足，剩余 " + plan.stones,
        "warn"
      );
      break;
    }
    var finalPlan = getEquipmentRefinePlan();
    equipRefineLastResult = {
      refined,
      recycled,
      stonesSpent,
      stonesLeft: finalPlan.stones
    };
    uiLog(
      "装备精炼结束：精炼 " + refined + " 次 · 回收 " +
      recycled + " 件 · 消耗神石 " +
      stonesSpent + " · 剩余 " + finalPlan.stones,
      "success"
    );
    st.textContent =
      "精炼结束：精炼" + refined + "次 · 神石剩余" +
      finalPlan.stones;
    renderStopSummary("一键精炼汇总");
  }

  function redeemCodeResultText(result) {
    var messageIds = {
      1: 888102010048,
      2: 888102010049,
      3: 888102010054
    };
    try {
      if (window.CC && window.CC.ConvertLanguageToText) {
        var translated = window.CC.ConvertLanguageToText(messageIds[result]);
        if (translated && String(translated) !== String(messageIds[result])) {
          return String(translated);
        }
      }
    } catch (e) {}
    if (result === 2) return "该兑换码已经领取过";
    if (result === 3) return "兑换码已失效或已过期";
    return "兑换码无效或当前不可用";
  }

  function rewardSummaryText(rewards) {
    return (rewards || []).map(function(reward) {
      var cfg = window.GameGlobalYDXZ &&
        window.GameGlobalYDXZ.Config.KnightsItemConfig[reward.id];
      var name = "道具" + reward.id;
      try {
        if (cfg) {
          name = window.OpenBoxUtil.ConvertLanguageToText(cfg.name);
        }
      } catch (e) {}
      return name + "×" + (reward.count || reward.num || 0);
    }).join("、");
  }

  async function requestRedeemCode(code) {
    var g = window.GameGlobalYDXZ;
    if (!g || !g.FuliModel || typeof g.FuliModel.Rpc !== "function") {
      throw new Error("兑换码接口尚未加载");
    }
    for (var attempt = 1; attempt <= 6; attempt++) {
      var reply;
      try {
        reply = await Promise.race([
          new Promise(function(resolve, reject) {
            g.FuliModel.Rpc(
              10080,
              { redeemcode: code },
              resolve,
              reject
            );
          }),
          new Promise(function(_, reject) {
            setTimeout(function() {
              reject(new Error("兑换码请求超时"));
            }, 12000);
          })
        ]);
      } catch (error) {
        if (
          String(getErrorMessage(error)).indexOf("action_rate_limited") < 0
        ) {
          throw error;
        }
        reply = { error: "action_rate_limited" };
      }
      if (
        reply &&
        String(reply.error || reply.message || "").indexOf(
          "action_rate_limited"
        ) >= 0
      ) {
        var waitMs = Math.min(
          60000,
          Math.max(
            1000,
            Number(reply.retryAfterMs) ||
            Number(reply.data && reply.data.retryAfterMs) ||
            1000 * Math.pow(2, attempt - 1)
          )
        );
        addUiMetric("rateLimit", 1, "兑换码领取限频", "warn");
        await equipRefineSleep(waitMs);
        continue;
      }
      return reply;
    }
    throw new Error("兑换码领取连续限频");
  }

  async function runRedeemCodes() {
    var g = window.GameGlobalYDXZ;
    var success = 0;
    var failed = 0;
    redeemLastResult = null;
    uiLog("开始按顺序领取 " + REDEEM_CODES.length + " 个兑换码", "info");
    for (var i = 0; i < REDEEM_CODES.length && !STOP.redeemCodes; i++) {
      var item = REDEEM_CODES[i];
      st.textContent =
        "兑换码 " + (i + 1) + "/" + REDEEM_CODES.length +
        "：" + item.code;
      var reply;
      try {
        reply = await requestRedeemCode(item.code);
      } catch (error) {
        failed++;
        uiLog(
          item.code + "（" + item.label + "）请求失败：" +
          getErrorMessage(error),
          "error",
          "error"
        );
        await equipRefineSleep(900);
        continue;
      }
      if (reply && Number(reply.result) === 0) {
        success++;
        var rewards = rewardSummaryText(reply.rewards);
        var voucher = Number(reply.voucherAmount) || 0;
        if (voucher > 0) {
          rewards += (rewards ? "、" : "") + "代金券×" + voucher;
          try {
            g.MessageCenter.ins().dispatch(
              "VOUCHER_BALANCE_UPDATE",
              { force: true }
            );
          } catch (e) {}
        }
        addUiMetric(
          "redeemCode",
          1,
          item.code + " 领取成功" +
            (rewards ? "：" + rewards : ""),
          "success"
        );
        uiLog(
          item.code + "（" + item.label + "）领取成功" +
            (rewards ? "：" + rewards : ""),
          "success"
        );
      } else {
        failed++;
        var resultCode = reply ? Number(reply.result) : -1;
        var reason = resultCode >= 1 && resultCode <= 3
          ? redeemCodeResultText(resultCode)
          : String(
              reply && (reply.message || reply.error) ||
              "服务器未返回有效结果"
            );
        uiLog(
          item.code + "（" + item.label + "）：" + reason,
          resultCode === 2 ? "warn" : "error",
          resultCode === 2 ? "normal" : "error"
        );
        if (resultCode !== 2) {
          addUiMetric(
            "error",
            1,
            item.code + " 兑换失败：" + reason,
            "error"
          );
        }
      }
      await equipRefineSleep(900);
    }
    uiLog(
      "兑换码领取结束：成功 " + success + " 个，失败/已领取 " +
      failed + " 个",
      "success"
    );
    redeemLastResult = { success, failed };
    st.textContent =
      "兑换码领取结束：成功" + success +
      "个，失败/已领取" + failed + "个";
  }

  var ARTIFACT_RETAIN_KEY = "yd_console_artifact_retain_v1";
  var ARTIFACT_QUALITY_LABELS = {
    3: "精良的及以上（蓝 · 品质3）",
    4: "稀有的及以上（紫 · 品质4）",
    5: "史诗的及以上（金 · 品质5）",
    6: "传说的及以上（橙 · 品质6）",
    7: "完美的及以上（红 · 品质7）"
  // 品质简写（对齐游戏内自动锻造文案）
  };
  var ARTIFACT_SKILL_QUALITY_LABELS = {
    "-1": "不限技能品质",
    3: "精良的及以上（蓝 · 品质3）",
    4: "稀有的及以上（紫 · 品质4）",
    5: "史诗的及以上（金 · 品质5）",
    6: "传说的及以上（橙 · 品质6）"
  };
  function loadArtifactRetainConfig() {
    var def = { enabled: true, followGame: true, equipQuality: 7, skillQuality: -1, operator: "&&", upgradeArtifact: false };
    try {
      var raw = JSON.parse(localStorage.getItem(ARTIFACT_RETAIN_KEY) || "null");
      if (raw && typeof raw === "object") {
        def.enabled = raw.enabled !== false;
        def.followGame = raw.followGame !== false;
        var eq = Number(raw.equipQuality);
        if ([3, 4, 5, 6, 7].indexOf(eq) >= 0) def.equipQuality = eq;
        var sk = Number(raw.skillQuality);
        if ([-1, 3, 4, 5, 6].indexOf(sk) >= 0) def.skillQuality = sk;
        if (raw.operator === "||" || raw.operator === "&&") def.operator = raw.operator;
        def.upgradeArtifact = !!raw.upgradeArtifact;
      }
    } catch (_) {}
    return def;
  }
  function saveArtifactRetainConfig(cfg) {
    try { localStorage.setItem(ARTIFACT_RETAIN_KEY, JSON.stringify(cfg)); } catch (_) {}
  }
  function getEffectiveArtifactRetain(G) {
    var cfg = loadArtifactRetainConfig();
    var eqQ = cfg.equipQuality, skQ = cfg.skillQuality, op = cfg.operator, fromGame = false;
    if (cfg.followGame) {
      try {
        var ds = window.ArtifactDelegateSetting && typeof window.ArtifactDelegateSetting.ins === "function"
          ? window.ArtifactDelegateSetting.ins()
          : null;
        if (ds && typeof ds.getQuality === "function") {
          var gEq = Number(ds.getQuality(0));
          var gSk = Number(ds.getQuality(1));
          if (Number.isFinite(gEq) && gEq > 0) eqQ = gEq;
          if (Number.isFinite(gSk)) skQ = gSk;
          if (ds.operator === "||" || ds.operator === "&&") op = ds.operator;
          fromGame = true;
        }
      } catch (_) {}
    }
    return { enabled: cfg.enabled, followGame: cfg.followGame, fromGame: fromGame, equipQuality: eqQ, skillQuality: skQ, operator: op, upgradeArtifact: cfg.upgradeArtifact };
  }
  // 完全对齐游戏内 ArtifactMakingPanel.isCanDecomposeEquip 判定逻辑
  function shouldKeepArtifact(artifact, G) {
    var eff = getEffectiveArtifactRetain(G);
    var artCfg = G && G.Config && G.Config.KnightsArtifactConfig && G.Config.KnightsArtifactConfig[artifact && artifact.id];
    var artQ = artCfg ? Number(artCfg.quality) || 0 : 0;
    var skMap = (G && G.Config && G.Config.KnightsArtifactSkill) || {};
    var skills = Array.isArray(artifact && artifact.skills) ? artifact.skills : [];
    var maxSkQ = 0;
    for (var i = 0; i < skills.length; i++) {
      var sc = skMap[skills[i] && skills[i].id];
      var q = sc ? Number(sc.quality) || 0 : 0;
      if (q > maxSkQ) maxSkQ = q;
    }
    if (!eff.enabled) return { keep: false, artQ: artQ, maxSkQ: maxSkQ, eff: eff };
    var cond0 = !artCfg || artQ >= eff.equipQuality;
    var cond1 = eff.skillQuality === -1;
    if (!cond1) {
      for (var j = 0; j < skills.length; j++) {
        var sc2 = skMap[skills[j] && skills[j].id];
        if (!sc2 || Number(sc2.quality) >= eff.skillQuality) { cond1 = true; break; }
      }
    }
    var keep = eff.operator === "||" ? (cond0 || cond1) : (cond0 && cond1);
    return { keep: keep, artQ: artQ, maxSkQ: maxSkQ, eff: eff };
  }
  function artifactRetainSummaryText() {
    var eff = getEffectiveArtifactRetain(window.GameGlobalYDXZ);
    if (!eff.enabled) return "锻造保留：关（全部自动分解）";
    var skTxt = eff.skillQuality === -1 ? "技能不限" : ("技能" + ({3:"精良",4:"稀有",5:"史诗",6:"传说"}[eff.skillQuality] || eff.skillQuality) + "及以上");
    var opTxt = eff.operator === "||" ? "或" : "且";
    return "锻造保留：" + (({3:"精良",4:"稀有",5:"史诗",6:"传说",7:"完美"}[eff.equipQuality] || ("品质" + eff.equipQuality)) + "及以上") + " " + opTxt + " " + skTxt + (eff.fromGame ? "（同步游戏）" : "");
  }
  function openArtifactRetainPanel() {
    var old = document.getElementById("yd_artifact_retain_panel");
    if (old) old.remove();
    var cfg = loadArtifactRetainConfig();
    var eff = getEffectiveArtifactRetain(window.GameGlobalYDXZ);
    var panel = document.createElement("div");
    panel.id = "yd_artifact_retain_panel";
    panel.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:350px;z-index:2147483600;background:#141f18;color:#efe7d4;border:1px solid #8a9b75;border-radius:12px;padding:14px;box-shadow:0 12px 40px #000b;font:12px/1.6 sans-serif";
    panel.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'>" +
        "<b style='font-size:15px;color:#ffd48f'>神器锻造保留设置（同步游戏逻辑）</b>" +
        "<button id='yd_ar_close' type='button' style='padding:3px 9px;border:1px solid #6f7668;border-radius:6px;background:#283127;color:#ddd'>关闭</button>" +
      "</div>" +
      "<label style='display:block;margin:6px 0'><input id='yd_ar_en' type='checkbox'> 开启按条件保留（关闭则全部自动分解）</label>" +
      "<label style='display:block;margin:6px 0'><input id='yd_ar_game' type='checkbox'> 自动同步游戏内「自动锻造」委托筛选设置</label>" +
      "<div style='font-size:11px;color:#9fc4a2;margin:0 0 8px 18px'>" + (eff.fromGame ? ("当前游戏内设置：" + (({3:"精良",4:"稀有",5:"史诗",6:"传说",7:"完美"}[eff.equipQuality] || ("品质" + eff.equipQuality)) + "的及以上") + " " + (eff.operator === "||" ? "或" : "且") + " " + (eff.skillQuality === -1 ? "技能不限" : ("技能" + ({3:"精良",4:"稀有",5:"史诗",6:"传说"}[eff.skillQuality] || eff.skillQuality) + "的及以上"))) : "未检测到游戏内委托设置，将使用下方手动配置") + "</div>" +
      "<div id='yd_ar_manual' style='padding:8px;border:1px solid #354738;border-radius:8px;background:#0e1712;margin-bottom:8px'>" +
        "<div style='margin-bottom:6px'>装备品质：<select id='yd_ar_eq' style='background:#18241d;color:#eee;border:1px solid #4d6352;border-radius:5px;padding:3px 6px'>" +
          [3,4,5,6,7].map(function(q){ return "<option value='"+q+"'>"+ARTIFACT_QUALITY_LABELS[q]+"</option>"; }).join("") +
        "</select></div>" +
        "<div style='margin-bottom:6px'>技能品质：<select id='yd_ar_sk' style='background:#18241d;color:#eee;border:1px solid #4d6352;border-radius:5px;padding:3px 6px'>" +
          [-1,3,4,5,6].map(function(q){ return "<option value='"+q+"'>"+ARTIFACT_SKILL_QUALITY_LABELS[q]+"</option>"; }).join("") +
        "</select></div>" +
        "<div>条件关系：<select id='yd_ar_op' style='background:#18241d;color:#eee;border:1px solid #4d6352;border-radius:5px;padding:3px 6px'>" +
          "<option value='&&'>同时满足（&&，与游戏默认一致）</option>" +
          "<option value='||'>满足其一（||）</option>" +
        "</select></div>" +
      "</div>" +
      "<label style='display:block;margin:6px 0 10px'><input id='yd_ar_upg' type='checkbox'> 锻造时启用「强化/升级锻造」（消耗神铁 12800000）</label>" +
      "<button id='yd_ar_save' type='button' style='width:100%;padding:8px;border:1px solid #78b37f;border-radius:7px;background:#245230;color:#fff;font-weight:bold;cursor:pointer'>保存保留配置</button>";
    document.body.appendChild(panel);
    var elEn = panel.querySelector("#yd_ar_en"), elGame = panel.querySelector("#yd_ar_game"), elEq = panel.querySelector("#yd_ar_eq"), elSk = panel.querySelector("#yd_ar_sk"), elOp = panel.querySelector("#yd_ar_op"), elUpg = panel.querySelector("#yd_ar_upg"), elMan = panel.querySelector("#yd_ar_manual");
    elEn.checked = cfg.enabled; elGame.checked = cfg.followGame; elEq.value = String(cfg.equipQuality); elSk.value = String(cfg.skillQuality); elOp.value = cfg.operator; elUpg.checked = !!cfg.upgradeArtifact;
    function syncDim() { elMan.style.opacity = elGame.checked ? "0.55" : "1"; }
    syncDim();
    elGame.onchange = syncDim;
    panel.querySelector("#yd_ar_close").onclick = function () { panel.remove(); };
    panel.querySelector("#yd_ar_save").onclick = function () {
      saveArtifactRetainConfig({
        enabled: elEn.checked,
        followGame: elGame.checked,
        equipQuality: Number(elEq.value) || 7,
        skillQuality: Number(elSk.value),
        operator: elOp.value === "||" ? "||" : "&&",
        upgradeArtifact: elUpg.checked
      });
      var artFeat = FEATURES.find(function(f){ return f.name === "神器"; });
      if (artFeat) {
        var btn = artFeat.buttons.find(function(b){ return b.key === "artifactRetainConfig"; });
        if (btn) btn.text = artifactRetainSummaryText();
      }
      uiLog("已保存神器锻造保留配置：" + artifactRetainSummaryText(), "info");
      st.textContent = artifactRetainSummaryText();
      renderConsole();
      panel.remove();
    };
  }

  async function runArtifact() {

  // ============================================================
  //                     可调参数
  //        以下时间单位全部为毫秒，1000 = 1秒
  // ============================================================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    // 0 = 不限制次数，一直锻造到材料不足
    // 大于0时，只执行指定次数
    maxRuns: 0,

    // 是否勾选游戏中的“升级锻造”
    // false = 普通锻造
    // true  = 使用升级材料进行升级锻造
    upgradeArtifact: false,

    // 每完成一次“锻造并分解”后等待的时间
    gapMs: 50,

    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 100,

    // 单次请求最长等待时间
    requestTimeoutMs: 15000,

    // 遇到限频后的最大重试次数
    maxRateLimitRetries: 6,

    // 首次限频等待时间，后续按2倍递增
    rateLimitBaseCooldownMs: 2000,

    // 单次限频最长等待时间
    rateLimitMaxCooldownMs: 60000,

    // 限频等待附加的随机抖动上限
    rateLimitJitterMs: 300,

    // 冒烟测试模式
    // true 时只锻造1次并分解，不会持续运行
    dryRunOnce: false
  };
  // ============================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const artifactModel = G.ArtifactModel;
  const itemModel = G.OpenBoxModel;
  const messageCenter = G.MessageCenter;
  const sleep = ms => new Promise(resolve => ydWorkerSetTimeout(resolve, ms));

  const UPGRADE_ITEM_ID = 12800000;

  let completedRuns = 0;
  let rateLimitCount = 0;
  let totalSellRewards = [];

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);

    const fallbackWaitMs =
      CONFIG.rateLimitBaseCooldownMs *
      Math.pow(2, attempt - 1);

    const limitedWaitMs = Math.min(
      CONFIG.rateLimitMaxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return limitedWaitMs +
      Math.floor(Math.random() * CONFIG.rateLimitJitterMs);
  }

  async function sendRpc(tag, payload, label) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            artifactModel.Rpc(tag, payload, resolve, reject);
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          await sleep(waitMs);
          continue;
        }

        return reply;
      } catch (error) {
        if (!isRateLimited(error)) {
          throw error;
        }

        rateLimitCount++;
        const waitMs = rateLimitWaitMs(error, attempt);

        console.warn(
          `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
          `等待${waitMs}ms后重试`,
          error
        );

        await sleep(waitMs);
      }
    }

    throw new Error(
      `${label}连续限频，达到最大重试次数`
    );
  }

  function closeForgeTip() {
    try {
      G.ViewManager.closeEasy("ArtifactMakeRewardTip");
    } catch (_) {}
  }

  function syncForgeResult(reply, upgrade) {
    const artifact = reply?.artifact;

    if (
      !artifact ||
      !Number.isFinite(Number(artifact.uid)) ||
      !Number.isFinite(Number(artifact.id))
    ) {
      throw new Error(
        `锻造返回中没有有效神器: ${JSON.stringify(reply)}`
      );
    }

    const info = artifactModel._info;
    const artifactData = info?.artifactData;

    if (!artifactData || !Array.isArray(artifactData.artifacts)) {
      throw new Error("神器数据尚未加载，无法同步锻造结果");
    }

    if (Number(reply.level) >= 0) {
      artifactData.level = Number(reply.level);
    }

    if (Number(reply.exp) >= 0) {
      artifactData.exp = Number(reply.exp);
    } else {
      artifactData.exp +=
        Number(
          G.Config.KnightsArtifactBaseConfig.forgeExp
        ) || 0;
    }

    if (
      Array.isArray(reply.newMinerals) &&
      reply.newMinerals.length > 0
    ) {
      artifactModel.unlockNewMineHoleInfos(reply.newMinerals);
    }

    const existing = artifactModel.getArtifact(
      Number(artifact.uid)
    );

    if (!existing) {
      artifactData.artifacts.push(artifact);
    }

    try {
      messageCenter.dispatch(175);
    } catch (error) {
      console.warn("刷新锻造界面失败:", error);
    }

    closeForgeTip();

    console.log("锻造成功:", {
      uid: artifact.uid,
      id: artifact.id,
      upgrade
    });

    return artifact;
  }

  async function forgeOnce() {
    if (!artifactModel.checkData()) {
      throw new Error("神器数据尚未加载");
    }

    if (artifactModel.checkArtifactIsFull()) {
      throw new Error("神器背包已满，无法继续锻造");
    }

    if (!artifactModel.checkMaterialEnough()) {
      throw new Error("锻造材料不足");
    }

    if (CONFIG.upgradeArtifact) {
      const needCount =
        Number(artifactModel.getUpgradeItemNeedCount()) || 0;

      if (
        !itemModel.checkItemEnough(
          UPGRADE_ITEM_ID,
          needCount,
          false
        )
      ) {
        throw new Error("升级锻造材料不足");
      }
    }

    const reply = await sendRpc(
      10903,
      {
        upgrade: Boolean(CONFIG.upgradeArtifact)
      },
      "神器锻造"
    );

    console.log("锻造返回:", reply);

    if (
      !reply ||
      (reply.result && Number(reply.result) !== 0)
    ) {
      throw new Error(
        `锻造失败: ${JSON.stringify(reply)}`
      );
    }

    return syncForgeResult(
      reply,
      Boolean(CONFIG.upgradeArtifact)
    );
  }

  function removeLocalArtifact(uid) {
    const artifacts = artifactModel.getAllArtifact();
    const targetUid = Number(uid);

    for (let i = artifacts.length - 1; i >= 0; i--) {
      if (Number(artifacts[i].uid) === targetUid) {
        artifacts.splice(i, 1);
      }
    }

    try {
      messageCenter.dispatch(177);
    } catch (error) {
      console.warn("刷新神器列表失败:", error);
    }
  }

  async function decomposeArtifact(artifact) {
    const uid = Number(artifact.uid);

    if (!Number.isFinite(uid) || uid <= 0) {
      throw new Error("神器UID无效，无法分解");
    }

    const reply = await sendRpc(
      10905,
      {
        uids: [uid]
      },
      "神器分解"
    );

    console.log("分解返回:", reply);

    if (
      !reply ||
      (
        reply.result !== undefined &&
        Number(reply.result) !== 0
      ) ||
      !Array.isArray(reply.rewards)
    ) {
      throw new Error(
        `神器分解失败: ${JSON.stringify(reply)}`
      );
    }

    removeLocalArtifact(uid);

    totalSellRewards.push(...reply.rewards);

    console.log(
      `神器已分解：uid=${uid}，` +
      `奖励${reply.rewards.length}项`
    );

    return reply;
  }

  const initialArtifactCount =
    artifactModel.getAllArtifact().length;
  const initialInventoryMax =
    artifactModel.getArtifactInventoryMax();
  const initialMakeLevel =
    artifactModel.getMakeLv();

  console.log("开始自动锻造并分解神器", {
    锻造等级: initialMakeLevel,
    已有神器: initialArtifactCount,
    神器容量: initialInventoryMax,
    锻造模式: CONFIG.upgradeArtifact
      ? "升级锻造"
      : "普通锻造",
    最大次数: CONFIG.maxRuns === 0
      ? "直到材料耗尽"
      : CONFIG.maxRuns,
    间隔: `${CONFIG.gapMs}ms`
  });

  var retainStartCfg = getEffectiveArtifactRetain(G);
  CONFIG.upgradeArtifact = !!retainStartCfg.upgradeArtifact;
  let keptRuns = 0;
  let decomposedRuns = 0;

  while (!STOP.artifact) {
    beginLoggedOperation();

    if (
      CONFIG.dryRunOnce &&
      completedRuns >= 1
    ) {
      console.log("冒烟测试完成，停止");
      break;
    }

    if (
      CONFIG.maxRuns > 0 &&
      completedRuns >= CONFIG.maxRuns
    ) {
      console.log(`已达到最大次数${CONFIG.maxRuns}，停止`);
      break;
    }

    try {
      console.log(
        `第${completedRuns + 1}次锻造开始`
      );

      const artifact = await forgeOnce();
      const decision = shouldKeepArtifact(artifact, G);

      completedRuns++;
      addUiMetric(
        "artifactForge",
        1,
        `神器锻造成功，累计 ${completedRuns} 次`,
        "success"
      );

      if (decision.keep) {
        keptRuns++;
        try { artifactModel.haveNewArtifact = true; } catch (_) {}
        const keepMsg = `✨ 保留神器 uid=${artifact.uid}（品质${decision.artQ} / 最高技能品质${decision.maxSkQ}，已保留 ${keptRuns} 件）`;
        console.log(keepMsg);
        uiLog(keepMsg, "info");
        if (artifactModel.checkArtifactIsFull()) {
          uiLog(`神器背包已满（本次保留 ${keptRuns} 件，分解 ${decomposedRuns} 件），自动停止`, "warn");
          break;
        }
      } else {
        await decomposeArtifact(artifact);
        decomposedRuns++;
        addUiMetric(
          "artifactDecompose",
          1,
          `神器分解完成，累计 ${decomposedRuns} 件（保留 ${keptRuns} 件）`,
          "success"
        );
      }

      if (
        completedRuns === 1 ||
        completedRuns % CONFIG.logEvery === 0
      ) {
        console.log("当前累计", {
          完成次数: completedRuns,
          剩余材料足够:
            artifactModel.checkMaterialEnough(),
          神器数量:
            artifactModel.getAllArtifact().length,
          累计限频: rateLimitCount
        });
      }
    } catch (error) {
      addUiMetric(
        "error",
        1,
        `第${completedRuns + 1}次锻造或分解失败：` +
        getErrorMessage(error),
        "error"
      );
      console.error(
        `第${completedRuns + 1}次锻造或分解失败，停止:`,
        error
      );
      break;
    }

    await sleep(CONFIG.gapMs);
  }

  const rewardSummary = {};

  for (const reward of totalSellRewards) {
    const id = Number(reward?.id);
    const count = Number(reward?.count ?? reward?.num) || 0;

    if (!Number.isFinite(id) || id <= 0) continue;

    rewardSummary[id] =
      (rewardSummary[id] || 0) + count;
  }

  console.log("自动锻造执行结束", {
    完成次数: completedRuns,
    剩余神器:
      artifactModel.getAllArtifact().length,
    剩余材料足够:
      artifactModel.checkMaterialEnough(),
    累计限频: rateLimitCount,
    分解奖励汇总: rewardSummary
  });

  }
  async function runNormDice() {

  // ==================== 可调参数 ====================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    maxRounds: Math.max(
      1,
      Math.floor(secretDiamondBudget / (50 * 10))
    ),                               // 由本次钻石上限决定，每轮约500钻石
    drawCount: 10,                   // 每次抽取数量
    gapMs: secretDiceProfile().gapMs,
    maxAdaptiveGapMs: 500,           // 连续限频后的最大间隔
    maxConcurrency: secretDiceProfile().concurrency,

    autoClaimRewards: secretClaimRewards, // 开关开启时并行领取
    autoPurchase: secretAutoPurchase, // 骰子不足时是否自动购买
    purchaseBatch: 9999,             // 每次尝试购买9999颗
    maxDiamondSpend: secretDiamondBudget, // 本次最多消耗钻石
    expectedDicePrice: 50,           // 每颗骰子预期50钻石

    maxRateLimitRetries: 6,          // 单次操作最多重试次数
    requestTimeoutMs: 12000,         // 单次请求超时
    baseCooldownMs: 2000,            // 首次限频等待
    maxCooldownMs: 60000,            // 单次最大冷却时间
    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 100
  };
  // ===================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const activityModel = G.OpenBoxActivityModel;
  const sleep = ms => new Promise(resolve => ydWorkerSetTimeout(resolve, ms));
  const getActivity = () => activityModel.GetActivityDataByType(36);

  let activity = getActivity();

  if (!activity) {
    console.error("未找到秘境寻宝活动，请先进入秘境寻宝页面");
    return;
  }

  let spentDiamonds = 0;
  let purchasedDice = 0;
  let adaptiveGapMs = CONFIG.gapMs;
  let adaptiveConcurrency = CONFIG.maxConcurrency;
  let consecutiveSuccess = 0;
  let rateLimitCount = 0;

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function isTimeout(value) {
    const text = getErrorMessage(value).toLowerCase();

    return (
      text.includes("request_timeout") ||
      text.includes("socket_unavailable") ||
      text.includes("timeout") ||
      text.includes("timed out")
    );
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function makeSnapshot() {
    const current = getActivity();
    const costItem = current?.getBaseConfig()?.cost;
    const claimed = Array.isArray(current?.recordList)
      ? current.recordList.map(Number).sort((a, b) => a - b).join(",")
      : "";

    return {
      score: Number(current?.score) || 0,
      diceCount:
        costItem
          ? Number(G.OpenBoxModel.getItemCountById(costItem.id)) || 0
          : 0,
      claimed
    };
  }

  function stateChanged(before, after) {
    return (
      after.score !== before.score ||
      after.diceCount !== before.diceCount ||
      after.claimed !== before.claimed
    );
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);
    const fallbackWaitMs =
      CONFIG.baseCooldownMs * Math.pow(2, attempt - 1);

    const waitMs = Math.min(
      CONFIG.maxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return waitMs + Math.floor(Math.random() * 300);
  }

  function increaseGapAfterLimit() {
    consecutiveSuccess = 0;
    adaptiveConcurrency = 1;
    adaptiveGapMs = Math.min(
      CONFIG.maxAdaptiveGapMs,
      Math.max(40, adaptiveGapMs + Math.max(25, Math.round(adaptiveGapMs * 0.25)))
    );

    console.warn(`后续请求间隔调整为${adaptiveGapMs}ms，并发降为1`);
  }

  let lastAppliedDiceSpeed = secretDiceSpeed;
  function syncLiveDiceSpeed() {
    if (secretDiceSpeed !== lastAppliedDiceSpeed) {
      lastAppliedDiceSpeed = secretDiceSpeed;
      const prof = secretDiceProfile();
      CONFIG.gapMs = prof.gapMs;
      CONFIG.maxConcurrency = prof.concurrency;
      adaptiveGapMs = prof.gapMs;
      adaptiveConcurrency = prof.concurrency;
      consecutiveSuccess = 0;
    }
  }

  function reduceGapAfterSuccess() {
    consecutiveSuccess++;

    if (consecutiveSuccess >= 30) {
      consecutiveSuccess = 0;
      if (adaptiveGapMs > CONFIG.gapMs) {
        adaptiveGapMs = Math.max(
          CONFIG.gapMs,
          adaptiveGapMs - 10
        );
      } else if (adaptiveConcurrency < CONFIG.maxConcurrency) {
        adaptiveConcurrency++;
      }
    }
  }

  function closePopups() {
    const view = G.ViewManager;

    view.closeEasy("OpenBoxCommonGetRewardWin");

    setTimeout(() => {
      try {
        view.closeEasy("PleasanceGuessPanel");
        view.closeEasy("PleasanceGuessResultPanel");
        view.closeEasy("PleasanceGuessRewardPanel");
      } catch (error) {
        console.warn("关闭猜数弹窗失败:", error);
      }
    }, 0);
  }

  async function sendActivityRequest(
    module,
    index,
    label,
    checkStateAfterTimeout
  ) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      activity = getActivity() || activity;
      const before = makeSnapshot();

      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            activityModel.sendActivityReward(
              activity.id,
              module,
              index,
              0,
              resolve,
              reject
            );
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        return reply;
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(error, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`,
            error
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        if (checkStateAfterTimeout && isTimeout(error)) {
          console.error(
            `${label}请求超时，等待状态同步，不立即重发`
          );

          await sleep(2500);
          const after = makeSnapshot();

          if (stateChanged(before, after)) {
            console.warn(`${label}超时后状态发生变化，认定已执行`);
            return {
              result: 0,
              message: "confirmed_by_state_after_timeout",
              before,
              after
            };
          }

          throw new Error(
            `${label}超时且状态没有变化，停止以避免重复操作`
          );
        }

        throw error;
      }
    }

    return {
      result: -1,
      error: "rate_limited_retry_exhausted"
    };
  }

  async function claimFreeDice() {
    if (!CONFIG.autoClaimRewards) return;
    if (typeof activity.getPoolSaveDiceCount !== "function") return;
    if (activity.getPoolSaveDiceCount() <= 0) return;

    console.log("领取已恢复的免费骰子");

    const reply = await sendActivityRequest(
      5,
      0,
      "领取免费骰子",
      false
    );

    console.log("免费骰子领取结果:", reply);
    await sleep(150);
  }

  async function claimMilestoneRewards() {
    if (!CONFIG.autoClaimRewards) return;

    for (let count = 0; count < 100; count++) {
      activity = getActivity() || activity;

      const nextStep = activity.getFirstUnclaimedBoxStep();
      const score = Number(activity.getStep()) || 0;

      // 当前没有达到下一档奖励
      if (nextStep > score) break;

      console.log(`领取寻宝进度奖励，档位：${nextStep}`);

      let reply = null;
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          reply = await sendActivityRequest(
            2,
            nextStep,
            `领取${nextStep}档奖励`,
            false
          );
        } catch (error) {
          console.warn(
            `领取${nextStep}档奖励暂时异常（${attempt}/4）`,
            error
          );
          await sleep(400 * attempt);
          continue;
        }
        if (
          reply &&
          (
            reply.result === 0 ||
            reply.message === "pleasance_milestone_already_claimed"
          )
        ) {
          break;
        }
        console.warn(
          `领取${nextStep}档奖励未成功，等待状态同步（${attempt}/4）`,
          reply
        );
        await sleep(400 * attempt);
      }

      console.log("进度奖励领取结果:", reply);

      if (
        !reply ||
        (
          reply.result !== 0 &&
          reply.message !== "pleasance_milestone_already_claimed"
        )
      ) {
        console.warn("进度奖励暂时未领取成功，稍后继续检查");
        await sleep(2000);
        continue;
      }

      const waitEnd = Date.now() + 2500;
      let advanced = false;
      while (Date.now() < waitEnd && !STOP.claim) {
        await sleep(120);
        activity = getActivity() || activity;
        if (activity.getFirstUnclaimedBoxStep() !== nextStep) {
          advanced = true;
          break;
        }
      }
      if (!advanced) {
        console.warn("领奖状态仍在同步，稍后继续检查");
        await sleep(500);
        break;
      }
    }
  }

  async function claimAllAvailableRewards() {
    if (!CONFIG.autoClaimRewards) return;
    if (ACTIVE.claim) return;

    await claimFreeDice();
    await claimMilestoneRewards();

    // 进度宝箱也可能触发奖励弹窗
    await closePopups();
  }

  async function buyDice(requestedCount) {
    if (!CONFIG.autoPurchase) {
      console.warn("自动购买骰子已关闭");
      return false;
    }

    const base = activity.getBaseConfig();
    const shopId = base.shop;
    const goods = G.Config.KnightsShopGoodsConfig?.[shopId];
    const unitPrice = Number(goods?.costCount?.[0]);

    // 仅允许普通钻石兑换骰子
    if (
      !goods ||
      Number(goods.payId) > 0 ||
      !Array.isArray(goods.costId) ||
      goods.costId.length !== 1 ||
      Number(goods.costId[0]) !== 10300000 ||
      Number(goods.showAwardType) !== Number(base.cost.id) ||
      Number(goods.count) !== 1
    ) {
      console.error("购买配置不是钻石兑换骰子，停止补购", {
        shopId,
        goods
      });
      return false;
    }

    if (unitPrice !== CONFIG.expectedDicePrice) {
      console.error(
        `骰子当前价格是${unitPrice}钻，` +
        `不是预期的${CONFIG.expectedDicePrice}钻`
      );
      return false;
    }

    const remainingBudget =
      CONFIG.maxDiamondSpend - spentDiamonds;

    const diamonds =
      Number(G.OpenBoxModel.getItemCountById(10300000)) || 0;

    let remainingShopLimit = Number.POSITIVE_INFINITY;

    if (Number(goods.limit) > 0) {
      const records =
        G.OpenBoxModel.info?.rechargeinfo?.records || [];

      const record = records.find(
        row => Number(row.id) === Number(shopId)
      );

      const alreadyBought = Number(record?.count) || 0;

      remainingShopLimit = Math.max(
        0,
        Number(goods.limit) - alreadyBought
      );
    }

    const affordableCount = Math.floor(
      Math.min(remainingBudget, diamonds) / unitPrice
    );

    const purchaseCount = Math.min(
      requestedCount,
      affordableCount,
      remainingShopLimit
    );

    if (!Number.isInteger(purchaseCount) || purchaseCount <= 0) {
      console.error("钻石、预算或商店限购不足，停止补购", {
        剩余预算: remainingBudget,
        当前钻石: diamonds,
        剩余商店限购: remainingShopLimit
      });
      return false;
    }

    const totalCost = purchaseCount * unitPrice;

    console.log(
      `补购${purchaseCount}颗骰子，消耗${totalCost}钻石`
    );

    const reply = await new Promise((resolve, reject) => {
      G.OpenBoxModel.Rpc(
        10020,
        {
          index: shopId,
          count: purchaseCount
        },
        resolve,
        reject
      );
    });

    console.log("购买返回:", reply);

    if (!reply || reply.result !== 0) {
      console.error("购买骰子失败:", reply);
      return false;
    }

    const granted = (reply.items || []).reduce((sum, item) => {
      return sum + (
        item && Number(item.id) === Number(base.cost.id)
          ? Number(item.count) || 0
          : 0
      );
    }, 0);

    if (granted !== purchaseCount) {
      console.error(
        `购买结果异常：到账${granted}颗，预期${purchaseCount}颗`
      );
      return false;
    }

    spentDiamonds += totalCost;
    purchasedDice += purchaseCount;

    G.OpenBoxModel.recordGoodsId?.(
      shopId,
      purchaseCount
    );
    addUiMetric(
      "diceBought",
      purchaseCount,
      `补购骰子 ${purchaseCount} 颗，消耗 ${totalCost} 钻石`,
      "success"
    );

    console.log(
      `补购成功：累计${purchasedDice}颗，` +
      `累计消耗${spentDiamonds}钻石`
    );

    return true;
  }

  console.log("开始普通骰子十连", {
    活动ID: activity.id,
    是否领取奖励: CONFIG.autoClaimRewards,
    是否自动购买: CONFIG.autoPurchase,
    钻石预算: CONFIG.maxDiamondSpend,
    初始间隔: `${adaptiveGapMs}ms`
  });

  closePopups();
  await claimAllAvailableRewards();

  for (let i = 1; i <= CONFIG.maxRounds; ) {
    beginLoggedOperation();
    syncLiveDiceSpeed();

    if (STOP.norm) {
      console.warn(`已手动停止，在第${i}轮之前`);
      break;
    }

    activity = getActivity() || activity;

    const base = activity.getBaseConfig();
    const costItem = base.cost;
    const required =
      (Number(costItem.count) || 1) * CONFIG.drawCount;

    let currentDice =
      Number(G.OpenBoxModel.getItemCountById(costItem.id)) || 0;

    if (currentDice < required) {
      console.warn(
        `骰子不足：需要${required}颗，当前${currentDice}颗`
      );

      if (!(await refillSecret648("norm",activity,costItem.id,required)) && !(await buyDice(CONFIG.purchaseBatch))) {
        console.error("无法补购骰子，停止");
        break;
      }

      await sleep(150);

      currentDice =
        Number(G.OpenBoxModel.getItemCountById(costItem.id)) || 0;

      if (currentDice < required) {
        console.error("补购后骰子仍然不足，停止");
        break;
      }
    }

    const remainRounds = CONFIG.maxRounds - i + 1;
    const affordable = Math.max(1, Math.floor(currentDice / required));
    const batch = Math.max(1, Math.min(adaptiveConcurrency, remainRounds, affordable));

    try {
      const replies = batch === 1
        ? [await sendActivityRequest(0, CONFIG.drawCount, "普通十连", true)]
        : await Promise.all(Array.from({ length: batch }, () => sendActivityRequest(0, CONFIG.drawCount, "普通十连", false)));

      let failedReply = null, okCount = 0;
      for (const reply of replies) {
        if (!reply || reply.result !== 0) failedReply = reply;
        else { okCount++; reduceGapAfterSuccess(); }
      }

      if (okCount > 0) {
        i += okCount;
        addUiMetric("normalDraw", okCount, `普通十连完成第 ${i - 1} 次（并发×${batch}）`, "success");
      }

      if (i <= batch + 1 || (i - 1) % CONFIG.logEvery < batch || adaptiveGapMs !== CONFIG.gapMs) {
        console.log(`第${i - 1}/${CONFIG.maxRounds}次十连`, { 本批并发: batch, 当前间隔: `${adaptiveGapMs}ms`, 累计限频: rateLimitCount });
      }

      if (failedReply) {
        addUiMetric("error", 1, `普通十连第${i}次失败：` + getErrorMessage(failedReply), "error");
        console.error("十连失败，停止:", failedReply);
        break;
      }

      if ((i - 1) % 5 < batch) closePopups();
      activity = getActivity() || activity;
      if (CONFIG.autoClaimRewards && !ACTIVE.claim && (activity.getFirstUnclaimedBoxStep() <= Number(activity.getStep()) || (i - 1) % 20 < batch)) {
        await claimAllAvailableRewards();
      }
    } catch (error) {
      addUiMetric("error", 1, `普通十连第${i}次异常：` + getErrorMessage(error), "error");
      console.error(`第${i}次十连异常，停止:`, error);
      break;
    }

    if (adaptiveGapMs > 0) await sleep(adaptiveGapMs);
  }
  closePopups();

  const latest = getActivity();

  console.log("普通骰子执行结束", {
    当前步数: latest?.score,
    购买骰子: purchasedDice,
    消耗钻石: spentDiamonds,
    剩余预算: CONFIG.maxDiamondSpend - spentDiamonds,
    累计限频: rateLimitCount,
    最终间隔: `${adaptiveGapMs}ms`
  });

  }
  async function runGoldDice() {

  // ==================== 可调参数 ====================
  const CONFIG = {
    // 日志开关：
    // "normal" = 输出全部日志
    // "errors" = 只输出错误
    // "silent" = 完全不输出日志
    logMode: "normal",

    maxRuns: 0,                      // 0 = 不限制，黄金骰子耗尽后停止
    goldPoint: 6,                    // 固定指定6点
    gapMs: secretDiceProfile().gapMs,
    maxAdaptiveGapMs: 500,           // 连续限频后的最大间隔
    maxConcurrency: secretDiceProfile().concurrency,

    autoClaimRewards: secretClaimRewards, // 开关开启时自动领取

    maxRateLimitRetries: 6,          // 单次操作最多重试次数
    requestTimeoutMs: 12000,         // 单次请求超时
    baseCooldownMs: 2000,            // 首次限频等待
    maxCooldownMs: 60000,            // 单次最大冷却时间
    // 日志采样间隔：
    // 1 = 每次操作都打印
    // 100 = 每100次操作打印一次
    logEvery: 20
  };
  // ===================================================

  // 当前日志模式。运行时可在控制台调整：
  // window.__ydLogMode = "normal" / "errors" / "silent"
  window.__ydLogMode = CONFIG.logMode;

  let logOperationCount = 0;
  let logCurrentOperation = CONFIG.logEvery === 1;

  // 每轮业务操作开始时调用，决定本轮是否输出日志
  function beginLoggedOperation() {
    logOperationCount++;
    const interval = Math.max(
      1,
      Math.floor(Number(CONFIG.logEvery) || 1)
    );
    logCurrentOperation =
      window.__ydLogMode === "normal" &&
      (
        interval === 1 ||
        logOperationCount % interval === 0
      );
  }

  // 局部 console，统一接管本脚本的日志输出
  const scriptConsole = Object.freeze({
    log: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.log(...args);
      }
    },
    warn: (...args) => {
      if (
        window.__ydLogMode === "normal" &&
        logCurrentOperation
      ) {
        window.console.warn(...args);
      }
    },
    error: (...args) => {
      if (window.__ydLogMode !== "silent") {
        window.console.error(...args);
      }
    }
  });
  const console = scriptConsole;

  const G = window.GameGlobalYDXZ;
  const activityModel = G.OpenBoxActivityModel;
  const sleep = ms => new Promise(resolve => ydWorkerSetTimeout(resolve, ms));
  const getActivity = () => activityModel.GetActivityDataByType(36);

  let activity = getActivity();

  if (!activity) {
    console.error("未找到秘境寻宝活动，请先进入秘境寻宝页面");
    return;
  }

  let adaptiveGapMs = CONFIG.gapMs;
  let adaptiveConcurrency = CONFIG.maxConcurrency;
  let consecutiveSuccess = 0;
  let rateLimitCount = 0;

  function getErrorMessage(error) {
    if (typeof error === "string") return error;

    try {
      return (
        error?.message ||
        error?.error ||
        error?.reason ||
        JSON.stringify(error)
      );
    } catch {
      return String(error);
    }
  }

  function isRateLimited(value) {
    return getErrorMessage(value).includes("action_rate_limited");
  }

  function isTimeout(value) {
    const text = getErrorMessage(value).toLowerCase();

    return (
      text.includes("request_timeout") ||
      text.includes("socket_unavailable") ||
      text.includes("timeout") ||
      text.includes("timed out")
    );
  }

  function getRetryAfterMs(value) {
    const retryAfter =
      Number(value?.retryAfterMs) ||
      Number(value?.data?.retryAfterMs) ||
      0;

    return Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : 0;
  }

  function makeSnapshot() {
    const current = getActivity();
    const goldItem = current?.getBaseConfig()?.optionalItem;
    const claimed = Array.isArray(current?.recordList)
      ? current.recordList.map(Number).sort((a, b) => a - b).join(",")
      : "";

    return {
      score: Number(current?.score) || 0,
      goldCount:
        goldItem
          ? Number(G.OpenBoxModel.getItemCountById(goldItem.id)) || 0
          : 0,
      claimed
    };
  }

  function stateChanged(before, after) {
    return (
      after.score !== before.score ||
      after.goldCount !== before.goldCount ||
      after.claimed !== before.claimed
    );
  }

  function withTimeout(promise, timeoutMs) {
    let timer = null;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("request_timeout");
        error.code = "REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    });

    return Promise.race([promise, timeout])
      .finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
  }

  function rateLimitWaitMs(value, attempt) {
    const serverWaitMs = getRetryAfterMs(value);
    const fallbackWaitMs =
      CONFIG.baseCooldownMs * Math.pow(2, attempt - 1);

    const waitMs = Math.min(
      CONFIG.maxCooldownMs,
      Math.max(1000, serverWaitMs || fallbackWaitMs)
    );

    return waitMs + Math.floor(Math.random() * 300);
  }

  function increaseGapAfterLimit() {
    consecutiveSuccess = 0;
    adaptiveConcurrency = 1;
    adaptiveGapMs = Math.min(
      CONFIG.maxAdaptiveGapMs,
      Math.max(40, adaptiveGapMs + Math.max(25, Math.round(adaptiveGapMs * 0.25)))
    );

    console.warn(`后续请求间隔调整为${adaptiveGapMs}ms，并发降为1`);
  }

  let lastAppliedDiceSpeed = secretDiceSpeed;
  function syncLiveDiceSpeed() {
    if (secretDiceSpeed !== lastAppliedDiceSpeed) {
      lastAppliedDiceSpeed = secretDiceSpeed;
      const prof = secretDiceProfile();
      CONFIG.gapMs = prof.gapMs;
      CONFIG.maxConcurrency = prof.concurrency;
      adaptiveGapMs = prof.gapMs;
      adaptiveConcurrency = prof.concurrency;
      consecutiveSuccess = 0;
    }
  }

  function reduceGapAfterSuccess() {
    consecutiveSuccess++;

    if (consecutiveSuccess >= 30) {
      consecutiveSuccess = 0;
      if (adaptiveGapMs > CONFIG.gapMs) {
        adaptiveGapMs = Math.max(
          CONFIG.gapMs,
          adaptiveGapMs - 10
        );
      } else if (adaptiveConcurrency < CONFIG.maxConcurrency) {
        adaptiveConcurrency++;
      }
    }
  }

  function closePopups() {
    const view = G.ViewManager;

    view.closeEasy("OpenBoxCommonGetRewardWin");

    setTimeout(() => {
      try {
        view.closeEasy("PleasanceGuessPanel");
        view.closeEasy("PleasanceGuessResultPanel");
        view.closeEasy("PleasanceGuessRewardPanel");
      } catch (error) {
        console.warn("关闭猜数弹窗失败:", error);
      }
    }, 0);
  }

  async function sendActivityRequest(
    module,
    index,
    label,
    checkStateAfterTimeout
  ) {
    for (
      let attempt = 1;
      attempt <= CONFIG.maxRateLimitRetries;
      attempt++
    ) {
      activity = getActivity() || activity;
      const before = makeSnapshot();

      try {
        const reply = await withTimeout(
          new Promise((resolve, reject) => {
            activityModel.sendActivityReward(
              activity.id,
              module,
              index,
              0,
              resolve,
              reject
            );
          }),
          CONFIG.requestTimeoutMs
        );

        if (isRateLimited(reply)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(reply, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        return reply;
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimitCount++;
          const waitMs = rateLimitWaitMs(error, attempt);

          console.warn(
            `${label}触发限频 ${attempt}/${CONFIG.maxRateLimitRetries}，` +
            `等待${waitMs}ms后重试`,
            error
          );

          increaseGapAfterLimit();
          await sleep(waitMs);

          if (checkStateAfterTimeout) {
            const after = makeSnapshot();

            if (stateChanged(before, after)) {
              console.warn(`${label}状态已经变化，不再重发`);
              return {
                result: 0,
                message: "state_changed_during_rate_limit",
                before,
                after
              };
            }
          }

          continue;
        }

        if (checkStateAfterTimeout && isTimeout(error)) {
          console.error(
            `${label}请求超时，等待状态同步，不立即重发`
          );

          await sleep(2500);
          const after = makeSnapshot();

          if (stateChanged(before, after)) {
            console.warn(`${label}超时后状态发生变化，认定已执行`);
            return {
              result: 0,
              message: "confirmed_by_state_after_timeout",
              before,
              after
            };
          }

          throw new Error(
            `${label}超时且状态没有变化，停止以避免重复操作`
          );
        }

        throw error;
      }
    }

    return {
      result: -1,
      error: "rate_limited_retry_exhausted"
    };
  }

  async function claimMilestoneRewards() {
    if (!CONFIG.autoClaimRewards) return;

    for (let count = 0; count < 100; count++) {
      activity = getActivity() || activity;

      const nextStep = activity.getFirstUnclaimedBoxStep();
      const score = Number(activity.getStep()) || 0;

      if (nextStep > score) break;

      console.log(`领取寻宝进度奖励，档位：${nextStep}`);

      let reply = null;
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          reply = await sendActivityRequest(
            2,
            nextStep,
            `领取${nextStep}档奖励`,
            false
          );
        } catch (error) {
          console.warn(
            `领取${nextStep}档奖励暂时异常（${attempt}/4）`,
            error
          );
          await sleep(400 * attempt);
          continue;
        }
        if (
          reply &&
          (
            reply.result === 0 ||
            reply.message === "pleasance_milestone_already_claimed"
          )
        ) {
          break;
        }
        console.warn(
          `领取${nextStep}档奖励未成功，等待状态同步（${attempt}/4）`,
          reply
        );
        await sleep(400 * attempt);
      }

      console.log("进度奖励领取结果:", reply);

      if (
        !reply ||
        (
          reply.result !== 0 &&
          reply.message !== "pleasance_milestone_already_claimed"
        )
      ) {
        console.warn("进度奖励暂时未领取成功，稍后继续检查");
        await sleep(2000);
        continue;
      }

      const waitEnd = Date.now() + 2500;
      let advanced = false;
      while (Date.now() < waitEnd && !STOP.claim) {
        await sleep(120);
        activity = getActivity() || activity;
        if (activity.getFirstUnclaimedBoxStep() !== nextStep) {
          advanced = true;
          break;
        }
      }
      if (!advanced) {
        console.warn("领奖状态仍在同步，稍后继续检查");
        await sleep(500);
        break;
      }
    }

    await closePopups();
  }

  const initialConfig = activity.getBaseConfig();
  const initialGoldItem = initialConfig.optionalItem;
  const initialGoldCount =
    initialGoldItem
      ? Number(G.OpenBoxModel.getItemCountById(initialGoldItem.id)) || 0
      : 0;

  console.log("开始黄金骰子固定6点", {
    活动ID: activity.id,
    是否领取奖励: CONFIG.autoClaimRewards,
    黄金骰子ID: initialGoldItem?.id,
    当前数量: initialGoldCount,
    初始间隔: `${adaptiveGapMs}ms`
  });

  closePopups();
  if (!ACTIVE.claim) await claimMilestoneRewards();

  for (let i = 1; CONFIG.maxRuns <= 0 || i <= CONFIG.maxRuns; ) {
    beginLoggedOperation();
    syncLiveDiceSpeed();

    if (STOP.gold) {
      console.warn(`已手动停止，在第${i}次之前`);
      break;
    }

    activity = getActivity() || activity;

    const base = activity.getBaseConfig();
    const goldItem = base.optionalItem;

    if (!goldItem || !goldItem.id) {
      console.error("活动配置中没有黄金骰子");
      break;
    }

    const consumePerUse = Number(goldItem.count) || 1;
    let goldCount =
      Number(G.OpenBoxModel.getItemCountById(goldItem.id)) || 0;

    if (goldCount < consumePerUse && !await refillSecret648("gold",activity,goldItem.id,consumePerUse)) {
      console.warn(
        `黄金骰子不足：每次需要${consumePerUse}个，` +
        `当前${goldCount}个`
      );
      break;
    }
    goldCount = Number(G.OpenBoxModel.getItemCountById(goldItem.id)) || 0;

    const remainRuns = CONFIG.maxRuns > 0 ? (CONFIG.maxRuns - i + 1) : 999999;
    const affordable = Math.max(1, Math.floor(goldCount / consumePerUse));
    const batch = Math.max(1, Math.min(adaptiveConcurrency, remainRuns, affordable));

    try {
      const replies = batch === 1
        ? [await sendActivityRequest(1, CONFIG.goldPoint, "黄金骰子", true)]
        : await Promise.all(Array.from({ length: batch }, () => sendActivityRequest(1, CONFIG.goldPoint, "黄金骰子", false)));

      let failedReply = null, okCount = 0;
      for (const reply of replies) {
        if (!reply || reply.result !== 0) failedReply = reply;
        else { okCount++; reduceGapAfterSuccess(); }
      }

      if (okCount > 0) {
        i += okCount;
        addUiMetric("goldDraw", okCount, `黄金骰子完成第 ${i - 1} 次（并发×${batch}）`, "success");
      }

      if (i <= batch + 1 || (i - 1) % CONFIG.logEvery < batch || adaptiveGapMs !== CONFIG.gapMs) {
        console.log(`第${i - 1}次黄金骰子（不限次数）：${CONFIG.goldPoint}点`, { 本批并发: batch, 当前间隔: `${adaptiveGapMs}ms`, 累计限频: rateLimitCount });
      }

      if (failedReply) {
        addUiMetric("error", 1, `黄金骰子第${i}次失败：` + getErrorMessage(failedReply), "error");
        console.error("黄金骰子请求失败，停止:", failedReply);
        break;
      }

      if ((i - 1) % 6 < batch) closePopups();
      activity = getActivity() || activity;
      if (CONFIG.autoClaimRewards && !ACTIVE.claim && activity.getFirstUnclaimedBoxStep() <= Number(activity.getStep())) {
        await claimMilestoneRewards();
      }
    } catch (error) {
      addUiMetric("error", 1, `黄金骰子第${i}次异常：` + getErrorMessage(error), "error");
      console.error(`第${i}次黄金骰子异常，停止:`, error);
      break;
    }

    if (adaptiveGapMs > 0) await sleep(adaptiveGapMs);
  }
  closePopups();

  const latest = getActivity();
  const finalGoldItem = latest?.getBaseConfig()?.optionalItem;
  const finalGoldCount =
    finalGoldItem
      ? Number(G.OpenBoxModel.getItemCountById(finalGoldItem.id)) || 0
      : 0;

  console.log("黄金骰子执行结束", {
    当前步数: latest?.score,
    黄金骰子剩余: finalGoldCount,
    累计限频: rateLimitCount,
    最终间隔: `${adaptiveGapMs}ms`
  });

  }

  async function runClaimRewards() {
    const G = window.GameGlobalYDXZ;
    const activityModel = G && G.OpenBoxActivityModel;
    if (!activityModel) throw new Error("秘境寻宝数据未加载");
    const sleepClaim = function(ms) {
      return new Promise(function(resolve) { setTimeout(resolve, ms); });
    };
    const activityId = function() {
      var current = activityModel.GetActivityDataByType(36);
      if (!current) throw new Error("请先进入秘境寻宝页面");
      return current;
    };
    async function requestReward(module, index, label) {
      for (var attempt = 1; attempt <= 6; attempt++) {
        var current = activityId();
        var reply;
        try {
          reply = await Promise.race([
            new Promise(function(resolve, reject) {
              activityModel.sendActivityReward(
                current.id, module, index, 0, resolve, reject
              );
            }),
            new Promise(function(_, reject) {
              setTimeout(function() {
                reject(new Error(label + "请求超时"));
              }, 12000);
            })
          ]);
        } catch (error) {
          var errorText = String(
            error && (error.message || error.error || error.reason) || error
          );
          if (errorText.indexOf("action_rate_limited") < 0) throw error;
          reply = { error: "action_rate_limited" };
        }
        if (
          reply &&
          String(reply.error || reply.message || "").indexOf(
            "action_rate_limited"
          ) >= 0
        ) {
          var retryAfter = Math.min(
            60000,
            Math.max(
              1000,
              Number(reply.retryAfterMs) ||
              Number(reply.data && reply.data.retryAfterMs) ||
              1000 * Math.pow(2, attempt - 1)
            )
          );
          addUiMetric(
            "rateLimit",
            1,
            label + "限频，等待" + retryAfter + "ms",
            "warn"
          );
          await sleepClaim(retryAfter);
          continue;
        }
        return reply;
      }
      throw new Error("领取奖励连续限频");
    }

    var activity = activityId();
    var claimed = 0;
    do {
      try {
        activity = activityId();
        if (
          typeof activity.getPoolSaveDiceCount === "function" &&
          activity.getPoolSaveDiceCount() > 0 &&
          !STOP.claim
        ) {
          try {
            var freeReply = await requestReward(5, 0, "领取免费骰子");
            if (freeReply && freeReply.result === 0) {
              claimed++;
              addUiMetric("claimReward", 1, "领取免费骰子", "success");
            }
          } catch (freeError) {
            if (STOP.claim) break;
            uiLog(
              "免费骰子暂时未领取，继续领取进度奖励：" + getErrorMessage(freeError),
              "warn"
            );
          }
          await sleepClaim(150);
        }

        for (var count = 0; count < 100 && !STOP.claim; count++) {
          activity = activityModel.GetActivityDataByType(36) || activity;
          var nextStep = activity.getFirstUnclaimedBoxStep();
          var score = Number(activity.getStep()) || 0;
          if (nextStep > score) break;
          var reply = null;
          for (var attempt = 1; attempt <= 4; attempt++) {
            try {
              reply = await requestReward(
                2,
                nextStep,
                "领取" + nextStep + "档奖励"
              );
            } catch (claimError) {
              if (STOP.claim) break;
              uiLog(
                "领取" + nextStep + "档奖励暂时异常（" +
                attempt + "/4）：" + getErrorMessage(claimError),
                "warn"
              );
              await sleepClaim(500 * attempt);
              continue;
            }
            if (
              reply &&
              (
                reply.result === 0 ||
                reply.message === "pleasance_milestone_already_claimed"
              )
            ) {
              break;
            }
            uiLog(
              "领取" + nextStep + "档奖励暂未成功，等待同步后重试（" +
              attempt + "/4）",
              "warn"
            );
            await sleepClaim(500 * attempt);
          }
          if (STOP.claim) break;
          if (
            !reply ||
            (
              reply.result !== 0 &&
              reply.message !== "pleasance_milestone_already_claimed"
            )
          ) {
            uiLog("奖励状态暂未确认，稍后自动继续检查", "warn");
            await sleepClaim(1200);
            continue;
          }
          if (reply.result === 0) {
            claimed++;
            addUiMetric(
              "claimReward",
              1,
              "领取秘境进度奖励 " + nextStep + " 档",
              "success"
            );
          }
          var waitEnd = Date.now() + 2500;
          var advanced = false;
          while (Date.now() < waitEnd && !STOP.claim) {
            await sleepClaim(120);
            activity = activityModel.GetActivityDataByType(36) || activity;
            if (activity.getFirstUnclaimedBoxStep() !== nextStep) {
              advanced = true;
              break;
            }
          }
          if (!advanced) {
            uiLog("领奖状态仍在同步，稍后继续检查", "warn");
            await sleepClaim(500);
            break;
          }
        }
      } catch (error) {
        if (STOP.claim) break;
        uiLog(
          "秘境界面领奖暂时异常，稍后自动继续：" + getErrorMessage(error),
          "warn"
        );
        await sleepClaim(1500);
      }
      if (!secretClaimRewards || STOP.claim) break;
      await sleepClaim(1200);
    } while (!STOP.claim && secretClaimRewards);
    uiLog("秘境奖励领取结束，本次共处理 " + claimed + " 项", "success");
  }

  function collectSecret648GiftRows() {
    var g = window.GameGlobalYDXZ;
    if (!g || !g.Config) return [];
    var cfg = g.Config;
    var activity = null;
    try {
      activity = g.OpenBoxActivityModel.GetActivityDataByType(36);
    } catch (e) {}
    if (!activity) return [];
    var goodsRows = cfg.KnightsShopGoodsConfig || {};
    var packageRows = cfg.KnightsPackageConfig || {};
    var payRows = cfg.PayItemsConfig || {};
    var lootRows = cfg.KnightsLootConfig || {};
    var shopRows =
      cfg.KnightsActivityType36ShopConfig &&
      cfg.KnightsActivityType36ShopConfig[activity.id] || {};
    var base = {};
    try {
      base = activity.getBaseConfig() || {};
    } catch (e) {}
    var diceId = Number(base.cost && base.cost.id) || 14800000;
    function text(id) {
      try { return String(window.OpenBoxUtil.ConvertLanguageToText(id)); }
      catch (e) { return String(id); }
    }
    function itemName(id) {
      var item = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
      return item ? text(item.name) : ("道具" + id);
    }
    var result = [];
    var seen = {};
    Object.keys(shopRows).forEach(function(key) {
      var shopRow = shopRows[key] || {};
      var id = Number(shopRow.shopId);
      if (!id || seen[id]) return;
      var goods = goodsRows[id];
      var pack = packageRows[id] || {};
      if (!goods || Number(goods.switch) === 0) return;
      if (goods.costId && goods.costId.length) return;
      var payId = Number(goods.payId) || id;
      var pay = payRows[payId] || {};
      if (Number(pay.cash) !== 648) return;
      var bought = 0;
      try {
        bought = Math.max(
          Number(g.OpenBoxModel.getBuyItemCount(id)) || 0,
          Number(g.OpenBoxModel.getBuyItemCount(payId)) || 0
        );
      } catch (e) {}
      try {
        bought = Math.max(
          bought,
          Number(activity.buyRecords && activity.buyRecords[id]) || 0
        );
        if (typeof activity.getBuyCount === "function") {
          bought = Math.max(bought, Number(activity.getBuyCount(id)) || 0);
        }
      } catch (e) {}
      var limit = Number(shopRow.limit);
      if (!Number.isFinite(limit)) limit = Number(goods.limit);
      if (!Number.isFinite(limit) || limit < 0) limit = 99;
      var remaining = Math.max(0, limit - bought);
      if (remaining <= 0) return;
      var rewards = [];
      var itemIds = pack.item || [];
      var itemCounts = pack.count || [];
      for (var i = 0; i < itemIds.length && i < 4; i++) {
        rewards.push(itemName(itemIds[i]) + "×" + (itemCounts[i] || 0));
      }
      var diceAmount = 0;
      var lootIds = goods.lootId || [];
      for (var li = 0; li < lootIds.length; li++) {
        var loot = lootRows[lootIds[li]];
        if (!loot) continue;
        var lootItems = loot.randomItemId || [];
        var lootCounts = loot.randomItemNum || [];
        var probabilities = loot.randomItemProbability || [];
        for (var ii = 0; ii < lootItems.length; ii++) {
          if (
            Number(lootItems[ii]) === diceId &&
            Number(probabilities[ii]) === 1
          ) {
            diceAmount += Number(lootCounts[ii]) || 0;
          }
        }
      }
      if (!diceAmount) {
        for (var pi = 0; pi < itemIds.length; pi++) {
          if (Number(itemIds[pi]) === diceId) {
            diceAmount += Number(itemCounts[pi]) || 0;
          }
        }
      }
      seen[id] = true;
      result.push({
        id: id,
        shopId: id,
        payId: payId,
        cash: Number(pay.cash) || 0,
        name: pay.nameCN || text(pack.itemDesc && pack.itemDesc[0]) ||
          ("648档礼包 " + id),
        rewards: rewards.join(" · "),
        remaining: remaining,
        limit: limit,
        rewardIds: itemIds.map(Number),
        diceAmount: diceAmount
      });
    });
    return result;
  }

  let secret648Busy=false;
  function secretIdentity(){
    const g=window.GameGlobalYDXZ,u=window.UserInfo;
    let a;try{a=g?.OpenBoxActivityModel?.GetActivityDataByType(36)}catch{return null}
    if(!u?.ServerID||!u.openId||!g?.actorModel?.actorID||!a?.id)return null;
    const key=u.ServerID+":"+g.actorModel.actorID;
    return {g,a,user:u.openId,sid:u.ServerID,actor:String(g.actorModel.actorID),
      receipt:"yd_secret_648_receipt:"+key,settings:"yd_secret_648_units:"+key+":"+a.id};
  }
  function secretUnits(x=secretIdentity()){
    if(!x)return 0;
    const qty=Number(window.localStorage.getItem(x.settings));
    return Number.isSafeInteger(qty)&&qty>0&&qty<=9999?qty:0;
  }
  function secret648Label(){
    const n=secretUnits();
    return "648 礼包补购："+(n?"剩余上限 "+n+" 份":"关");
  }
  async function refillSecret648(kind,activity,itemId,required){
    const x=secretIdentity(),qty=secretUnits(x);
    if(!qty)return false;
    if(secret648Busy)throw Error("秘境礼包正在补购，未重复下单");
    if(!x||x.a!==activity)throw Error("秘境活动已变化");
    const recharge=window.YDPetGrowth?.rechargeModel(x.g);
    if(!window.VOUCHER_API||!recharge?.applyVoucherPayResult)throw Error("代金券接口未就绪，未购买");
    const stock=()=>Number(x.g.OpenBoxModel.getItemCountById(itemId))||0;
    function verify(){
      const current=secretIdentity();
      if(current?.g!==x.g||current.settings!==x.settings||current.user!==x.user||current.a!==x.a||
        STOP[kind]||!ACTIVE[kind]||!__consoleAllowed()||!featureAllowed("secret648Gift"))throw Error("补购已停止或角色、活动发生变化");
    }
    const storage=window.localStorage;
    secret648Busy=true;
    try{
      verify();
      if(storage.getItem(x.receipt))throw Error("上笔秘境订单待核对，请先检查到账记录");
      if(stock()>=required)return true;
      const match=()=>collectSecret648GiftRows().find(r=>r.cash===648&&r.diceAmount>0&&r.rewardIds.includes(+itemId));
      const first=match();
      if(!first)throw Error("未找到包含所需骰子的 648 礼包或已达限购");
      const target=Math.min(qty,first.remaining);
      let bought=0,expectedRemain=qty;
      while(bought<target){
        verify();
        if(secretUnits(x)!==expectedRemain)throw Error("补购设置已更改，停止剩余订单");
        const row=match();
        if(!row||row.payId!==first.payId)throw Error("礼包已变化或限购已满");
        const n=Math.min(99,target-bought,row.remaining);
        if(!Number.isSafeInteger(n)||n<1)throw Error("礼包剩余份数异常");
        if(storage.getItem(x.receipt))throw Error("有待核对订单，未重复下单");
        const before=stock();
        const order=JSON.stringify({payId:row.payId,count:n,cost:n*648,time:Date.now()});
        storage.setItem(x.receipt,order);
        uiLog("秘境补购 "+row.name+" ×"+n+" · "+(n*648)+" 券","info");
        const response=await window.fetch(window.VOUCHER_API,{method:"POST",headers:{"Content-Type":"application/json"},
          signal:AbortSignal.timeout(30000),body:JSON.stringify({action:"pay",key:window.VOUCHER_KEY||"",username:x.user,playerId:x.actor,payId:row.payId,count:n,serverId:x.sid})});
        const reply=await response.json(),d=reply?.data;
        if(reply?.ok===false&&/余额不足/.test(reply.msg)){storage.removeItem(x.receipt);throw Error("代金券余额不足")}
        if(!response.ok||!reply?.ok||+d?.payId!==row.payId||+d.count!==n||![648,648*n].includes(+d.cost)||String(d.playerId)!==x.actor||
          (d.serverId!=null&&+d.serverId!==+x.sid))throw Error("秘境购买回执未确认，请核对订单");
        const current=secretIdentity();
        if(current?.g!==x.g||current.settings!==x.settings)throw Error("角色或活动已变化，请核对订单");
        recharge.applyVoucherPayResult(d,row.payId,n);
        for(let i=0;i<60&&stock()<=before;i++)await new Promise(r=>setTimeout(r,200));
        if(stock()<=before||secretIdentity()?.settings!==x.settings)throw Error("骰子到账未确认，暂停补购，请核对订单");
        storage.removeItem(x.receipt);
        bought+=n;
        expectedRemain=Math.max(0,expectedRemain-n);
        storage.setItem(x.settings,String(expectedRemain));
        try{renderConsole();}catch{}
        uiLog("秘境礼包已到账 · 本次 "+bought+"/"+target+" 份 · "+bought*648+" 券 · 剩余上限 "+expectedRemain+" 份","success");
        if(bought<target)await new Promise(r=>setTimeout(r,1350));
      }
      verify();
      if(stock()<required)throw Error("补购后骰子仍不足，已停止");
      return true;
    }finally{secret648Busy=false}
  }
  function openSecret648GiftPanel() {
    if(!featureAllowed("secret648Gift"))return;
    const x=secretIdentity();
    if(!x){st.textContent="请先打开秘境寻宝";return}
    document.getElementById("yd_secret_648_panel")?.remove();
    const box=document.createElement("div");
    box.id="yd_secret_648_panel";
    box.style.cssText="position:fixed;top:80px;right:16px;width:340px;max-width:90vw;box-sizing:border-box;z-index:2147483600;background:#14231a;color:#eff6df;padding:16px;border:2px solid #d7b46a;border-radius:14px;font:14px/1.65 sans-serif";
    box.innerHTML='<button style="float:right" id="yd_secret_648_close">关闭</button><b style="font-size:17px;color:#ffe6a8">秘境 · 648 礼包补购</b><p data-pack></p><label>总补购上限 <input type="number" min="0" max="9999" step="1" style="width:78px;background:#20372b;color:white;padding:6px"> 份</label><div data-sum style="color:#ffd982;margin:8px 0"></div><div>0 关闭 · 每笔最多 99 份，按剩余限购拆单。普通和黄金骰子共用，启用后替代钻石补骰。</div><p style="color:#ffcb98">每笔到账后自动扣减剩余上限，买满即归零停止，不再重复扣券。仅对当前角色本期活动生效。</p><button data-reset hidden>已核对上笔订单，解除暂停</button><button data-save style="width:100%;padding:9px;background:#286140;color:white;border-radius:8px">保存设置</button>';
    const input=box.querySelector('input'),sum=box.querySelector('[data-sum]'),reset=box.querySelector('[data-reset]');
    const row=collectSecret648GiftRows().find(r=>r.diceAmount>0);
    box.querySelector('[data-pack]').textContent=row?row.name+" · 剩 "+row.remaining+" 份 · "+row.rewards:"当前未找到可购的 648 礼包";
    input.value=secretUnits(x);
    input.oninput=()=>{
      const n=input.valueAsNumber;
      sum.textContent=!Number.isInteger(n)||n<0||n>9999?"请输入 0 到 9999 的整数":n?"总上限最多 "+n*648+" 券 · 预计 "+Math.ceil(n/99)+" 笔":"不自动购买礼包";
    };
    input.oninput();
    reset.hidden=!window.localStorage.getItem(x.receipt);
    reset.onclick=()=>{if(!secret648Busy&&secretIdentity()?.settings===x.settings){window.localStorage.removeItem(x.receipt);reset.hidden=true}};
    box.querySelector('#yd_secret_648_close').onclick=()=>box.remove();
    box.querySelector('[data-save]').onclick=()=>{
      const n=input.valueAsNumber;
      if(!Number.isInteger(n)||n<0||n>9999)return input.oninput();
      if(secretIdentity()?.settings!==x.settings){sum.textContent="角色或活动已变化，请重新打开";return}
      window.localStorage.setItem(x.settings,String(n));
      box.remove();uiLog(secret648Label(),"info");renderConsole();
    };
    document.body.appendChild(box);
  }

  function findOpenSoulNode(skinNames) {
    var stage = null;
    try {
      stage = window.egret && window.egret.MainContext &&
        window.egret.MainContext.instance &&
        window.egret.MainContext.instance.stage;
    } catch (e) {}
    if (!stage) return 0;

    var found = null;
    var wanted = {};
    skinNames.forEach(function(name){ wanted[name] = true; });
    function visit(node) {
      if (!node || found) return;
      try {
        if (wanted[node.skinName]) {
          found = node;
          return;
        }
      } catch (e) {}
      for (var i = 0; i < (node.numChildren || 0); i++) visit(node.getChildAt(i));
    }
    visit(stage);
    return found;
  }

  function findOpenSoulUid(skinNames) {
    var found = findOpenSoulNode(skinNames);
    return found ? Number(found._uid || found.cardUid || 0) : 0;
  }

  function einherjarAttributeConfig(type) {
    var g = window.GameGlobalYDXZ;
    return g && g.Config && g.Config.KnightsAttributeConfig &&
      g.Config.KnightsAttributeConfig[type] || null;
  }

  function einherjarAttrName(type) {
    var attr = einherjarAttributeConfig(type);
    if (!attr) return "属性" + type;
    try {
      return String(window.OpenBoxUtil.ConvertLanguageToText(attr.name));
    } catch (e) {
      return attr.name == null ? ("属性" + type) : String(attr.name);
    }
  }

  function einherjarAttrValue(type, value) {
    var attr = einherjarAttributeConfig(type);
    return attr && Number(attr.type) === 2
      ? (Number(value || 0) / 100).toFixed(2) + "%"
      : String(Number(value || 0));
  }

  function einherjarAttrText(attr) {
    if (!attr) return "";
    return einherjarAttrName(attr.type) + " +" +
      einherjarAttrValue(attr.type, attr.value);
  }

  function einherjarWaitFor(test, timeoutMs) {
    var end = Date.now() + (timeoutMs || 5000);
    return new Promise(function(resolve) {
      function check() {
        var value = false;
        try { value = test(); } catch (e) {}
        if (value || Date.now() >= end) {
          resolve(!!value);
          return;
        }
        setTimeout(check, 120);
      }
      check();
    });
  }

  function einherjarPanelStyle() {
    return "position:fixed;top:42px;right:12px;z-index:2147483600;width:400px;" +
      "max-width:calc(100vw - 20px);max-height:90vh;overflow:auto;box-sizing:border-box;" +
      "padding:12px;border:2px solid #d7b46a;border-radius:12px;" +
      "background:rgba(19,29,24,.99);color:#e8e1d0;font:13px/1.45 sans-serif;" +
      "box-shadow:0 10px 36px #000c";
  }

  function openEinherjarRefinePanel() {
    if (!featureAllowed("einherjarRefine")) return;
    var G = window.GameGlobalYDXZ;
    var model = G && G.EinherjarModel;
    if (!model || !model.einherjarInfo) {
      uiLog("战魂数据未加载，请先进入战魂页面", "warn");
      st.textContent = "请先进入战魂页面";
      return;
    }
    var old = document.getElementById("yd_einherjar_refine_panel");
    if (old) old.remove();
    var heroes = model.getHeroList ? model.getHeroList() : [];
    if (!heroes.length) {
      uiLog("没有读取到战魂", "warn");
      st.textContent = "没有读取到战魂";
      return;
    }
    var wearing = model.getWearingEinherjarInfo
      ? model.getWearingEinherjarInfo()
      : null;
    var starSettingKey = "yd_einherjar_star_lock_v1";
    var savedStarSetting = {};
    try {
      savedStarSetting = JSON.parse(
        window.localStorage.getItem(starSettingKey) || "{}"
      );
    } catch (e) {}
    var starThreshold = Number(savedStarSetting.starThreshold);
    if (starThreshold !== 7 && starThreshold !== 8) starThreshold = 7;
    var box = document.createElement("div");
    box.id = "yd_einherjar_refine_panel";
    box.style.cssText = einherjarPanelStyle();
    box.style.height = "min(760px,92vh)";
    box.style.display = "flex";
    box.style.flexDirection = "column";
    box.style.overflow = "hidden";
    box.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center'>" +
        "<b style='color:#ffe6a8;font-size:18px'>战魂洗练</b>" +
        "<button type='button' id='er_close' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<div style='color:#9fb3a7;font-size:11px;margin:6px 0 10px'>" +
        "从第1条补到10条；选择红星及以上会保留7、8星，选择彩星及以上只保留8星。" +
      "</div>" +
      "<div id='er_star_config' style='display:flex;gap:10px;align-items:center;margin:6px 0;padding:8px;" +
      "border:1px solid #40584a;border-radius:7px;background:#18261c'>" +
        "<span style='color:#cfc7b2'>锁定星级</span>" +
        "<select id='er_star_threshold' style='flex:1;padding:6px;background:#111a13;" +
        "color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
          "<option value='7'" + (starThreshold === 7 ? " selected" : "") +
          ">红星及以上（7、8星）</option>" +
          "<option value='8'" + (starThreshold === 8 ? " selected" : "") +
          ">彩星及以上（仅8星）</option>" +
        "</select>" +
      "</div>" +
      "<div style='margin:7px 0'><span style='color:#cfc7b2'>选择战魂</span>" +
        "<select id='er_hero' style='width:100%;margin-top:4px;padding:7px;background:#111a13;" +
        "border:1px solid #587064;border-radius:7px;color:#f2ead4'>" +
        heroes.map(function(hero) {
          var cfg = G.Config.EinherjarConfig[hero.id] || {};
          var name = String(
            window.OpenBoxUtil.ConvertText ? window.OpenBoxUtil.ConvertText(cfg.name) :
            (window.OpenBoxUtil.ConvertLanguageToText(cfg.name) || hero.id)
          );
          return "<option value='" + hero.uid + "'>" + name +
            " · 品质" + hero.quality + " · " +
            (hero.attrLocal || []).length + "/" + hero.refineMaxLevel +
            (wearing && wearing.uid === hero.uid ? " · 已穿戴" : "") +
            "</option>";
        }).join("") +
      "</select></div>" +
      "<div id='er_attrs' style='margin:8px 0;padding:8px;border:1px solid #354231;" +
      "border-radius:8px;background:#131d16;min-height:42px'></div>" +
      "<div id='er_st' style='margin:8px 0;padding:7px;border:1px solid #354231;" +
      "border-radius:7px;background:#1b281d;color:#9fd8ff;min-height:42px'>就绪</div>" +
      "<div style='display:flex;gap:8px'>" +
        "<button id='er_start' type='button' style='flex:1;padding:9px;border:1px solid #8ecf9b;" +
        "border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>开始洗练</button>" +
        "<button id='er_stop' type='button' style='flex:1;padding:9px;border:1px solid #c87555;" +
        "border-radius:8px;background:#4a251c;color:#ffd2b7'>停止</button>" +
      "</div>";
    document.body.appendChild(box);
    var heroSelect = box.querySelector("#er_hero");
    var starThresholdSelect = box.querySelector("#er_star_threshold");
    var attrBox = box.querySelector("#er_attrs");
    var status = box.querySelector("#er_st");
    attrBox.style.flex = "1";
    attrBox.style.minHeight = "0";
    attrBox.style.overflowY = "auto";
    var running = false;
    var runToken = 0;
    function saveStarSetting() {
      starThreshold = Number(starThresholdSelect.value) === 8 ? 8 : 7;
      try {
        window.localStorage.setItem(starSettingKey, JSON.stringify({
          starThreshold: starThreshold
        }));
      } catch (e) {}
      renderHero();
    }
    function isAllowedStar(attr) {
      var star = Number(attr && attr.starLv);
      return star >= starThreshold;
    }
    function starLabel(star) {
      star = Number(star);
      return star === 7 ? "红星" : (star === 8 ? "彩星" : star + "星");
    }
    if (wearing) heroSelect.value = String(wearing.uid);

    function currentHero() {
      return model.getHero ? model.getHero(Number(heroSelect.value)) : null;
    }
    function renderHero() {
      var hero = currentHero();
      if (!hero) {
        attrBox.textContent = "没有选择战魂";
        return;
      }
      var rows = (hero.attrLocal || []).slice().sort(function(a, b) {
        return Number(a.serverAttrIndex) - Number(b.serverAttrIndex);
      });
      attrBox.innerHTML = rows.length
        ? rows.map(function(attr, index) {
            var star = Number(attr.starLv);
            var color = star === 8 ? "#ff8fb7" :
              (star === 7 ? "#ff6f61" : "#9aa5a0");
            return "<div style='display:flex;gap:7px;padding:4px 2px;border-bottom:" +
              "1px solid #26352b;white-space:nowrap;min-width:0'><span style='width:32px;" +
              "color:#8fa99a'>" +
              (attr.serverAttrIndex != null ? attr.serverAttrIndex : index) +
              "</span><span style='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis'>" + einherjarAttrText(
                attr.mainAttrList && attr.mainAttrList[0]
              ) + "</span><span style='color:" + color + "'>" +
              starLabel(attr.starLv) + (attr.isLock ? " · 锁" : "") + "</span></div>";
          }).join("")
        : "<span style='color:#8fa99a'>暂无属性，将从第1条开始洗练</span>";
    }
    function itemCount(id) {
      try {
        return Number(G.OpenBoxModel.getItemCountById(id)) || 0;
      } catch (e) {
        return 0;
      }
    }
    function hasCost(cost) {
      return !!cost && Number(cost.id) > 0 && Number(cost.count) > 0 &&
        itemCount(cost.id) >= Number(cost.count);
    }
    function refineCost(hero) {
      try {
        return G.Config.EinherjarRefineConfig[(hero.attrLocal || []).length]
          [hero.quality].refineCost[0];
      } catch (e) {
        return null;
      }
    }
    function rollbackCostMap(hero, attrs) {
      var map = {};
      attrs.forEach(function(attr) {
        var config = G.Config.EinherjarRefineStarConfig[attr.starLv] &&
          G.Config.EinherjarRefineStarConfig[attr.starLv][hero.quality];
        var normalCost = config && config.rollBackCost && config.rollBackCost[0];
        map[attr.serverAttrIndex] = hasCost(normalCost) ? 0 : 1;
      });
      return map;
    }

    async function run() {
      if (!featureAllowed("einherjarRefine")) return;
      if (running) return;
      var hero = currentHero();
      if (!hero) return;
      running = true;
      var token = ++runToken;
      var uid = Number(hero.uid);
      var rounds = 0;
      status.textContent = "开始洗练，只保留彩星结果";
      while (running && token === runToken) {
        hero = model.getHero(uid);
        if (!hero) {
          status.textContent = "战魂数据已丢失，停止";
          break;
        }
        var attrs = hero.attrLocal || [];
        var maxLevel = Number(hero.refineMaxLevel) || 10;
        renderHero();
        if (attrs.length >= maxLevel) {
          var low = attrs.filter(function(attr) {
            return !isAllowedStar(attr);
          });
          if (!low.length) {
            status.textContent = "完成：战魂已达到 " + attrs.length +
              " 条目标星（红星 " + attrs.filter(function(attr) {
                return Number(attr.starLv) === 7;
              }).length + "，彩星 " + attrs.filter(function(attr) {
                return Number(attr.starLv) === 8;
              }).length + "）";
            uiLog("战魂洗练完成：" + einherjarAttrName(
              attrs[0] && attrs[0].mainAttrList && attrs[0].mainAttrList[0].type
            ) + "，共" + attrs.length + "条目标星", "success");
            break;
          }
          var lockedLow = low.filter(function(attr) { return attr.isLock; });
          for (var li = 0; li < lockedLow.length && running; li++) {
            model.clickChangeRefiningLock(uid, lockedLow[li].serverAttrIndex);
            await einherjarWaitFor(function() {
              var row = (model.getHero(uid).attrLocal || []).filter(function(attr) {
                return Number(attr.serverAttrIndex) === Number(lockedLow[li].serverAttrIndex);
              })[0];
              return row && !row.isLock;
            }, 3000);
          }
          if (!running || token !== runToken) break;
          hero = model.getHero(uid);
          low = (hero.attrLocal || []).filter(function(attr) {
            return !isAllowedStar(attr) && !attr.isLock;
          });
          if (!low.length) {
            status.textContent = "存在无法解锁的非彩星属性，请手动处理";
            break;
          }
          var costMap = rollbackCostMap(hero, low);
          var beforeBack = hero.attrLocal.length;
          status.textContent = "返洗 " + low.length + " 条非目标星结果";
          model.requestBackRefining(uid, costMap);
          var removed = await einherjarWaitFor(function() {
            var next = model.getHero(uid);
            return next && next.attrLocal.length < beforeBack;
          }, 8000);
          if (!removed) {
            status.textContent = "返洗未完成，已停止，请检查材料或网络";
            break;
          }
          continue;
        }
        var cost = refineCost(hero);
        if (!hasCost(cost)) {
          status.textContent = "洗练材料不足，已停止";
          uiLog("战魂洗练材料不足，已停止", "error");
          break;
        }
        var beforeCount = hero.attrLocal.length;
        status.textContent = "正在洗第 " + (beforeCount + 1) + "/" + maxLevel + " 条";
        model.requestRefining(uid);
        var added = await einherjarWaitFor(function() {
          var next = model.getHero(uid);
          return next && next.attrLocal.length > beforeCount;
        }, 8000);
        if (!added) {
          status.textContent = "新增属性未返回，已停止";
          break;
        }
        var addedAttr = model.getHero(uid).attrLocal[beforeCount];
        rounds++;
        if (addedAttr && isAllowedStar(addedAttr) && !addedAttr.isLock) {
          model.clickChangeRefiningLock(uid, addedAttr.serverAttrIndex);
          await einherjarWaitFor(function() {
            var row = (model.getHero(uid).attrLocal || []).filter(function(attr) {
              return Number(attr.serverAttrIndex) === Number(addedAttr.serverAttrIndex);
            })[0];
            return row && row.isLock;
          }, 3000);
        }
        addUiMetric("einherjarRefine", 1,
          rounds % 10 === 0 ? "战魂洗练累计 " + rounds + " 次" : "", "info");
        status.textContent = "已完成 " + rounds + " 次，当前 " +
          model.getHero(uid).attrLocal.length + "/" + maxLevel +
          " 条，保留 " + model.getHero(uid).attrLocal.filter(function(attr) {
            return isAllowedStar(attr);
          }).length + " 条目标星";
        renderHero();
        await new Promise(function(resolve) { setTimeout(resolve, 160); });
      }
      running = false;
      renderHero();
    }
    starThresholdSelect.addEventListener("change", saveStarSetting);
    heroSelect.addEventListener("change", renderHero);
    box.querySelector("#er_start").onclick = function() { run(); };
    box.querySelector("#er_stop").onclick = function() {
      runToken++;
      running = false;
      status.textContent = "已停止";
    };
    box.querySelector("#er_close").onclick = function() {
      runToken++;
      running = false;
      box.remove();
    };
    renderHero();
  }

  function openEinherjarColorRefinePanel() {
    if (!featureAllowed("einherjarColorRefine")) return;
    var G = window.GameGlobalYDXZ;
    var model = G && G.EinherjarModel;
    if (!model || !model.einherjarInfo) {
      uiLog("战魂数据未加载，请先进入战魂页面", "warn");
      st.textContent = "请先进入战魂页面";
      return;
    }
    var old = document.getElementById("yd_einherjar_color_panel");
    if (old) old.remove();
    var heroes = model.getHeroList ? model.getHeroList() : [];
    var eligibleHeroes = heroes.filter(function(hero) {
      return (hero.attrLocal || []).some(function(attr) {
        return Number(attr.starLv) === 8 &&
          !!model.getRefineResetState(hero.uid, attr.serverAttrIndex);
      });
    });
    if (!eligibleHeroes.length) {
      uiLog("没有可进行彩星洗练的战魂", "warn");
      st.textContent = "没有可进行彩星洗练的战魂";
      return;
    }
    var settingKey = "yd_einherjar_color_refine_v1";
    var saved = {};
    try { saved = JSON.parse(window.localStorage.getItem(settingKey) || "{}"); } catch (e) {}
    function buildAttributePool(group) {
      var pool = G.Config.EinherjarRefineValueConfig &&
        G.Config.EinherjarRefineValueConfig[group] || {};
      var result = Object.keys(pool).map(function(type) {
        var cfg = G.Config.KnightsAttributeConfig &&
          G.Config.KnightsAttributeConfig[type];
        return cfg && cfg.name
          ? { type: Number(type), name: einherjarAttrName(Number(type)), cfg: cfg }
          : null;
      }).filter(Boolean);
      result.sort(function(a, b) {
        return Number(a.cfg.showOrder || 0) - Number(b.cfg.showOrder || 0) ||
          a.type - b.type;
      });
      return result;
    }
    var mainAttrs = buildAttributePool(1);
    var subAttrs = buildAttributePool(2);
    if (!mainAttrs.length) {
      mainAttrs = buildAttributePool(2);
    }
    if (!subAttrs.length) {
      subAttrs = mainAttrs.slice();
    }
    var attrs = subAttrs.slice();
    attrs.sort(function(a, b) {
      return Number(a.cfg.showGroup || 99) - Number(b.cfg.showGroup || 99) ||
        Number(a.cfg.showOrder || 0) - Number(b.cfg.showOrder || 0) ||
        a.type - b.type;
    });
    function hasType(list, type) {
      return list.some(function(attr) { return attr.type === Number(type); });
    }
    var initialHero = eligibleHeroes.find(function(hero) {
      return Number(hero.uid) === Number(saved.heroUid);
    }) || eligibleHeroes[0];
    var initialAttrs = (initialHero.attrLocal || []).filter(function(attr) {
      return Number(attr.starLv) === 8 &&
        !!model.getRefineResetState(initialHero.uid, attr.serverAttrIndex);
    });
    var initialAttr = initialAttrs[0];
    var initialMain = initialAttr &&
      initialAttr.mainAttrList && initialAttr.mainAttrList[0];
    var initialSubs = initialAttr && initialAttr.subAttrList || [];
    var defaultMainType = hasType(mainAttrs, saved.mainType)
      ? Number(saved.mainType)
      : (initialMain && hasType(mainAttrs, initialMain.type)
        ? Number(initialMain.type)
        : mainAttrs[0] && mainAttrs[0].type);
    var defaultSubTypes = [0, 1, 2].map(function(index) {
      var savedType = saved.subTypes && saved.subTypes[index];
      if (hasType(subAttrs, savedType)) return Number(savedType);
      var row = initialSubs[index];
      if (row && hasType(subAttrs, row.type)) return Number(row.type);
      return subAttrs[index] && subAttrs[index].type;
    });
    function options(list, selected) {
      return list.map(function(attr) {
        var unit = Number(attr.cfg.type) === 2 ? "百分比" : "固定值";
        return "<option value='" + attr.type + "'" +
          (Number(selected) === attr.type ? " selected" : "") + ">" +
          attr.name + "（" + unit + "）</option>";
      }).join("");
    }
    var box = document.createElement("div");
    box.id = "yd_einherjar_color_panel";
    box.style.cssText = einherjarPanelStyle();
    box.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center'>" +
        "<b style='color:#ffe6a8;font-size:18px'>彩星洗练</b>" +
        "<button type='button' id='ec_close' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<div style='color:#9fb3a7;font-size:11px;margin:6px 0 10px'>" +
        "反复重洗一条彩星属性；主词条类型和数值达标，且总匹配词条数达到要求时保留。" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:90px 1fr;gap:7px;align-items:center'>" +
        "<span>战魂</span><select id='ec_hero' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        eligibleHeroes.map(function(hero) {
          var cfg = G.Config.EinherjarConfig[hero.id] || {};
          var name;
          try { name = window.OpenBoxUtil.ConvertLanguageToText(cfg.name); }
          catch (e) { name = hero.id; }
          return "<option value='" + hero.uid + "'>" + name + " · " + hero.quality + "品质</option>";
        }).join("") +
        "</select>" +
        "<span>彩星属性</span><select id='ec_attr' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'></select>" +
        "<span>主词条</span><select id='ec_main' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        options(mainAttrs, defaultMainType) + "</select>" +
        "<span>副词条 1</span><select id='ec_sub1' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        options(subAttrs, defaultSubTypes[0]) + "</select>" +
        "<span>副词条 2</span><select id='ec_sub2' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        options(subAttrs, defaultSubTypes[1]) + "</select>" +
        "<span>副词条 3</span><select id='ec_sub3' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        options(subAttrs, defaultSubTypes[2]) + "</select>" +
        "<span>满足词条数</span><select id='ec_keepcount' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        [1,2,3,4].map(function(n) {
          return "<option value='" + n + "'" + (Number(saved.keepCount) === n ? " selected" : "") + ">" + n + " 条</option>";
        }).join("") + "</select>" +
        "<span>主词最低值</span><select id='ec_minmain' style='padding:6px;background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        [9.5,9.6,9.7,9.8,9.9,9.99].map(function(n) {
          return "<option value='" + n + "'" + (Number(saved.minMain) === n ? " selected" : "") + ">" +
            n.toFixed(n === 9.99 ? 2 : 1) + "%（" +
            "大于等于）</option>";
        }).join("") + "</select>" +
      "</div>" +
      "<div id='ec_current' style='margin:9px 0;padding:8px;border:1px solid #354231;border-radius:8px;background:#131d16'></div>" +
      "<div id='ec_st' style='margin:8px 0;padding:7px;border:1px solid #354231;border-radius:7px;background:#1b281d;color:#9fd8ff;min-height:42px'>就绪</div>" +
      "<div style='display:flex;gap:8px'>" +
        "<button id='ec_start' type='button' style='flex:1;padding:9px;border:1px solid #8ecf9b;border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>开始彩星洗练</button>" +
        "<button id='ec_stop' type='button' style='flex:1;padding:9px;border:1px solid #c87555;border-radius:8px;background:#4a251c;color:#ffd2b7'>停止</button>" +
      "</div>";
    document.body.appendChild(box);
    var heroSelect = box.querySelector("#ec_hero");
    var attrSelect = box.querySelector("#ec_attr");
    var mainSelect = box.querySelector("#ec_main");
    var subSelects = [
      box.querySelector("#ec_sub1"),
      box.querySelector("#ec_sub2"),
      box.querySelector("#ec_sub3")
    ];
    var keepCountSelect = box.querySelector("#ec_keepcount");
    var minMainSelect = box.querySelector("#ec_minmain");
    var currentBox = box.querySelector("#ec_current");
    var status = box.querySelector("#ec_st");
    var running = false;
    var token = 0;
    function itemCount(id) {
      try {
        return Number(G.OpenBoxModel.getItemCountById(id)) || 0;
      } catch (e) {
        return 0;
      }
    }
    function hasCost(cost) {
      return !!cost && Number(cost.id) > 0 && Number(cost.count) > 0 &&
        itemCount(cost.id) >= Number(cost.count);
    }
    function selectedHero() {
      return model.getHero(Number(heroSelect.value));
    }
    function eligibleAttrs() {
      var hero = selectedHero();
      if (!hero) return [];
      return (hero.attrLocal || []).filter(function(attr) {
        return Number(attr.starLv) === 8 &&
          !!model.getRefineResetState(hero.uid, attr.serverAttrIndex);
      });
    }
    function refreshAttrs() {
      var rows = eligibleAttrs();
      attrSelect.innerHTML = rows.map(function(attr) {
        return "<option value='" + attr.serverAttrIndex + "'>" +
          (attr.serverAttrIndex + 1) + " · " +
          einherjarAttrText(attr.mainAttrList && attr.mainAttrList[0]) +
          " · " + (Number(attr.starLv) === 8 ? "彩星" : attr.starLv + "星") +
          "</option>";
      }).join("");
      refreshCurrent();
    }
    function selectedAttrState() {
      var hero = selectedHero();
      var index = Number(attrSelect.value);
      return hero ? model.getRefineResetState(hero.uid, index) : null;
    }
    function conditionFromUi() {
      var mainType = Number(mainSelect.value);
      var subTypes = subSelects.map(function(select) { return Number(select.value); });
      var keepCount = Number(keepCountSelect.value);
      var minMain = Number(minMainSelect.value);
      return {
        mainType: mainType,
        subTypes: subTypes,
        desired: [mainType].concat(subTypes),
        keepCount: keepCount,
        minMain: minMain,
        minMainRaw: Math.round(minMain * 100)
      };
    }
    function evaluate(attr, condition) {
      var main = attr && attr.mainAttrList && attr.mainAttrList[0];
      var all = attr ? [main].concat(attr.subAttrList || []) : [];
      var desired = {};
      condition.desired.forEach(function(type) { if (type) desired[type] = true; });
      var matchCount = all.filter(function(row) {
        return row && desired[Number(row.type)];
      }).length;
      var mainOk = !!main &&
        Number(main.type) === condition.mainType &&
        Number(main.value) >= condition.minMainRaw;
      return {
        main: main,
        matchCount: matchCount,
        mainOk: mainOk,
        kept: mainOk && matchCount >= condition.keepCount
      };
    }
    function refreshCurrent() {
      var state = selectedAttrState();
      if (!state) {
        currentBox.textContent = "当前没有可重洗的彩星属性";
        return;
      }
      var result = evaluate(state.attr, conditionFromUi());
      currentBox.innerHTML =
        "<div><b style='color:#ffd9e6'>" + einherjarAttrText(result.main) +
        "</b> · " + (Number(state.attr.starLv) === 8 ? "彩星" : state.attr.starLv + "星") + "</div>" +
        "<div style='color:#9fb3a7;margin-top:4px'>" +
        (state.attr.subAttrList || []).map(einherjarAttrText).join(" · ") +
        "</div><div style='margin-top:5px;color:" +
        (result.kept ? "#76e59c" : "#ffbd7c") + "'>匹配 " +
        result.matchCount + "/" + (conditionFromUi().keepCount) +
        "，主词条" + (result.mainOk ? "达标" : "未达标") + "</div>";
    }
    async function start() {
      if (!featureAllowed("einherjarColorRefine")) return;
      if (running) return;
      var hero = selectedHero();
      var index = Number(attrSelect.value);
      var condition = conditionFromUi();
      var selectedState = hero &&
        model.getRefineResetState(hero.uid, index);
      if (!hero || !selectedState || Number(selectedState.attr.starLv) !== 8) {
        status.textContent = "请选择可洗练的彩星属性";
        return;
      }
      running = true;
      var runToken = ++token;
      var rounds = 0;
      try {
        window.localStorage.setItem(settingKey, JSON.stringify({
          heroUid: Number(hero.uid),
          mainType: condition.mainType,
          subTypes: condition.subTypes,
          keepCount: condition.keepCount,
          minMain: condition.minMain
        }));
      } catch (e) {}
      uiLog("彩星洗练开始：" + condition.mainType + "，目标" +
        condition.keepCount + "条，最低" + condition.minMain.toFixed(1) + "%", "info");
      while (running && runToken === token) {
        var state = model.getRefineResetState(hero.uid, index);
        if (!state) {
          status.textContent = "属性已不可洗练，停止";
          break;
        }
        if (!hasCost(state.cost)) {
          status.textContent = "洗练材料不足，已停止";
          uiLog("彩星洗练材料不足，已停止", "error");
          break;
        }
        var expected = model.refineResetFingerprint(state.attr);
        status.textContent = "正在彩星洗练第 " + (rounds + 1) + " 次";
        var response = await Promise.race([
          new Promise(function(resolve) {
            model.requestRefiningReset(hero.uid, index, expected, resolve);
          }),
          new Promise(function(resolve) {
            setTimeout(function() { resolve({ result: 1, reason: "洗练请求超时" }); }, 15000);
          })
        ]);
        if (response && response.result !== undefined && Number(response.result) !== 0) {
          status.textContent = "彩星洗练失败：" + (response.reason || response.message || "请求失败");
          break;
        }
        var nextState = model.getRefineResetState(hero.uid, index);
        if (!nextState || !nextState.attr) {
          status.textContent = "洗练结果读取失败，停止";
          break;
        }
        rounds++;
        var result = evaluate(nextState.attr, condition);
        status.textContent = "第 " + rounds + " 次：匹配 " + result.matchCount +
          " 条，主词条 " + einherjarAttrValue(result.main && result.main.type, result.main && result.main.value) +
          (result.kept ? "，已保留" : "，继续洗练");
        refreshCurrent();
        addUiMetric("einherjarRefine", 1,
          rounds % 10 === 0 ? "彩星洗练累计 " + rounds + " 次" : "", "info");
        if (result.kept) {
          uiLog("彩星洗练完成：第" + rounds + "次命中，匹配" +
            result.matchCount + "条", "success");
          break;
        }
        if (rounds >= 100000) {
          status.textContent = "达到10万次上限，停止";
          break;
        }
        await new Promise(function(resolve) { setTimeout(resolve, 160); });
      }
      running = false;
      refreshCurrent();
    }
    heroSelect.addEventListener("change", refreshAttrs);
    attrSelect.addEventListener("change", refreshCurrent);
    [mainSelect, keepCountSelect, minMainSelect].concat(subSelects).forEach(function(select) {
      select.addEventListener("change", refreshCurrent);
    });
    box.querySelector("#ec_start").onclick = start;
    box.querySelector("#ec_stop").onclick = function() {
      token++;
      running = false;
      status.textContent = "已停止";
    };
    box.querySelector("#ec_close").onclick = function() {
      token++;
      running = false;
      box.remove();
    };
    if (saved.heroUid) heroSelect.value = String(saved.heroUid);
    refreshAttrs();
  }

  async function refillComposeMaterials(G,needs,enabled,active,log,wait){
    const ob=G.OpenBoxModel, goods=G.Config.KnightsShopGoodsConfig||{};
    function stock(id){
      const value=Number(ob.getItemCountById(id));
      if(!Number.isSafeInteger(value)||value<0)throw Error("库存未确认，暂停补购");
      return value;
    }
    function check(){
      if(!active())throw Error("已停止或角色、神器发生变化");
    }
    const orders=[];
    for(const [name,mat,item,shop,price] of needs){
      if(Number(mat?.id)!==item||!Number.isSafeInteger(+mat.count)||+mat.count<=0)throw Error(name+"配方未确认");
      const missing=+mat.count-stock(item);
      if(missing<=0)continue;
      if(!enabled)throw Error(name+"不足，自动补购已关闭");
      const g=goods[shop];
      if(!g||+g.switch!==1||+g.showAwardType!==item||+g.payId!==0||+g.count!==1||
         g.costId?.length!==1||+g.costId[0]!==10300000||g.costCount?.length!==1||+g.costCount[0]!==price)
        throw Error(name+"商店未开放或价格变化，暂停补购");
      orders.push({name,item,shop,price,need:+mat.count,missing});
    }
    if(!orders.length)return;
    check();
    const total=orders.reduce((sum,o)=>sum+o.missing*o.price,0);
    if(stock(10300000)<total)throw Error("补购需 "+total+" 钻，当前 "+stock(10300000)+" 钻，不足以补齐本次材料");
    for(const {name,item,shop,price,need,missing} of orders){
      check();
      const qty=need-stock(item);
      if(qty<=0)continue;
      if(qty>missing||stock(10300000)<qty*price)throw Error("库存或钻石发生变化，暂停补购");
      log("补购 "+name+" ×"+qty+" · "+qty*price+" 钻","info");
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error(name+"购买超时，请核对库存，未重发")),15000);
        function finish(result,failed){
          clearTimeout(timer);
          if(failed||!result||result.error||Number(result.result??0)!==0)
            reject(Error(name+"购买未成功确认 · "+(result?.message||result?.error||result?.result||"请核对商店和库存")));
          else resolve();
        }
        try{ob.Rpc(10020,{index:shop,count:qty},r=>finish(r,false),e=>finish(e,true))}
        catch(e){clearTimeout(timer);reject(e)}
      });
      for(let i=0;i<40;i++){
        check();
        if(stock(item)>=need)break;
        await wait(200);
      }
      check();
      if(stock(item)<need)throw Error(name+"到账未确认，请核对库存，未重发");
      log(name+" 已到账 · 当前 "+stock(item),"success");
    }
  }
  function openArtifactComposePanel() {
    if (!featureAllowed("artifactCompose")) return;
    var G = window.GameGlobalYDXZ;
    var model = G && G.ArtifactModel;
    if (!model || typeof model.getAllArtifact !== "function") {
      uiLog("神器数据未加载，请先进入神器页面", "warn");
      st.textContent = "请先进入神器页面";
      return;
    }
    var old = document.getElementById("yd_artifact_compose_panel");
    if (old) old.remove();
    var settingKey = "yd_artifact_compose_settings_v1";
    var saved = {};
    try {
      saved = JSON.parse(window.localStorage.getItem(settingKey) || "{}");
    } catch (e) {}
    var QUALITY = {
      6: "传说",
      7: "完美",
      8: "超凡"
    };
    function artifactList(quality) {
      return (model.getAllArtifact(false) || []).filter(function(artifact) {
        var config = G.Config.KnightsArtifactConfig &&
          G.Config.KnightsArtifactConfig[artifact.id];
        return artifact && !artifact.lock && config &&
          Number(config.quality) === Number(quality);
      });
    }
    function attrValue(attr) {
      return attr ? Number(attr.value) || 0 : 0;
    }
    function targetScore(artifact, attrType) {
      var rows = (artifact.attrs || []).filter(function(attr) {
        return Number(attr.type) === Number(attrType);
      });
      return {
        count: rows.length,
        value: rows.reduce(function(sum, attr) {
          return sum + attrValue(attr);
        }, 0)
      };
    }
    function superOptionText(artifact, attrType) {
      var config = G.Config.KnightsArtifactConfig[artifact.id] || {};
      var score = targetScore(artifact, attrType);
      return artifactName(artifact) + " · Lv." + (config.lv || 1) +
        " · " + einherjarAttrName(attrType) + "总和" + score.value +
        "（" + score.count + "条） · #" + artifact.uid;
    }
    function scoreCompare(a, b, attrType) {
      var sa = targetScore(a, attrType);
      var sb = targetScore(b, attrType);
      return sb.value - sa.value || sa.count - sb.count ||
        Number(a.uid) - Number(b.uid);
    }
    function scoreCompareForRight(a, b, attrType) {
      var sa = targetScore(a, attrType);
      var sb = targetScore(b, attrType);
      return sa.value - sb.value || sa.count - sb.count ||
        Number(a.uid) - Number(b.uid);
    }
    function artifactQuality(artifact) {
      var config = artifact && G.Config.KnightsArtifactConfig &&
        G.Config.KnightsArtifactConfig[artifact.id];
      return Number(config && config.quality) || 0;
    }
    function composeResultCompare(a, b, attrType) {
      var sa = targetScore(a, attrType);
      var sb = targetScore(b, attrType);
      return sb.value - sa.value ||
        artifactQuality(b) - artifactQuality(a) ||
        sa.count - sb.count ||
        Number(a.uid) - Number(b.uid);
    }
    function artifactSkillKey(artifact) {
      return (artifact.skills || []).map(function(skill) {
        return {
          id: Number(skill && skill.id) || 0,
          value: Number(skill && skill.value) || 0,
          lv: Number(skill && (skill.lv || skill.level)) || 0
        };
      }).sort(function(a, b) {
        return a.id - b.id || a.value - b.value || a.lv - b.lv;
      }).map(function(skill) {
        return skill.id + ":" + skill.value + ":" + skill.lv;
      }).join(",");
    }
    function findCurrentArtifact(artifact, excludeUid) {
      if (!artifact) return null;
      var rows = model.getAllArtifact(false) || [];
      return rows.find(function(row) {
        return Number(row.uid) === Number(artifact.uid) &&
          Number(row.uid) !== Number(excludeUid || 0);
      }) || null;
    }
    function findChosenArtifact(expected, beforeUids, attrType) {
      var rows = model.getAllArtifact(false) || [];
      var exact = rows.find(function(row) {
        return Number(row.uid) === Number(expected.uid);
      });
      if (exact) return exact;
      var added = rows.filter(function(row) {
        return !beforeUids[Number(row.uid)];
      });
      var pool = added.filter(function(row) {
        return Number(row.id) === Number(expected.id);
      });
      if (!pool.length && added.length === 1) pool = added;
      if (!pool.length) return null;
      pool.sort(function(a, b) {
        return composeResultCompare(a, b, attrType);
      });
      return pool[0];
    }
    function findReplacementMain(reference, attrType, excludeUid) {
      var quality = artifactQuality(reference);
      var pool = artifactList(quality).filter(function(artifact) {
        return Number(artifact.uid) !== Number(excludeUid || 0);
      });
      if (!pool.length) return null;
      var sameId = pool.filter(function(artifact) {
        return Number(artifact.id) === Number(reference.id);
      });
      (sameId.length ? sameId : pool).sort(function(a, b) {
        return scoreCompare(a, b, attrType);
      });
      return (sameId.length ? sameId : pool)[0];
    }
    function findReplacementSub(reference, attrType, mainUid) {
      return artifactList(artifactQuality(reference)).filter(function(artifact) {
        return Number(artifact.uid) !== Number(mainUid);
      }).sort(function(a, b) {
        return scoreCompareForRight(a, b, attrType);
      })[0] || null;
    }
    function attrLabel(attr) {
      return einherjarAttrName(attr.type) + " +" +
        einherjarAttrValue(attr.type, attr.value);
    }
    function textOf(id) {
      try {
        return String(window.OpenBoxUtil.ConvertLanguageToText(id));
      } catch (e) {
        return String(id == null ? "" : id);
      }
    }
    function artifactName(artifact) {
      var item = G.Config.KnightsItemConfig &&
        G.Config.KnightsItemConfig[artifact.id];
      return item && item.name ? textOf(item.name) : ("神器 #" + artifact.uid);
    }
    function artifactSkillNames(artifact) {
      return artifactSkillRows(artifact).map(function(skill) {
        return skill.name + "（数值" + skill.value + "）";
      });
    }
    function artifactSkillRows(artifact) {
      return (artifact.skills || []).map(function(skill) {
        var config = G.Config.KnightsArtifactSkill &&
          G.Config.KnightsArtifactSkill[skill.id];
        var name = config && config.name ? textOf(config.name) : ("词条" + skill.id);
        return {
          name: name,
          value: Number(skill.value) || 0
        };
      });
    }
    function artifactSkillHtml(artifact) {
      var rows = artifactSkillRows(artifact);
      if (!rows.length) {
        return "<div style='min-height:20px;color:#7f8b91'>无词条</div>";
      }
      return rows.map(function(skill, index) {
        return "<div class='ac-skill-row' style='display:grid;grid-template-columns:minmax(0,1fr) auto;" +
          "gap:5px;align-items:start;min-height:20px;padding:2px 0;color:#e3c4df;" +
          "white-space:normal;overflow-wrap:anywhere'>" +
          "<span class='ac-skill-name' style='min-width:0'>" + (index + 1) + ". " +
          skill.name + "</span>" +
          "<b class='ac-skill-value' style='color:#ffcfde;white-space:nowrap'>" +
          skill.value + "</b></div>";
      }).join("");
    }
    function artifactBaseAttrs(artifact) {
      var config = G.Config.KnightsArtifactConfig[artifact.id] || {};
      return (config.type || []).map(function(type, index) {
        return {
          type: type,
          value: (config.value || [])[index] || 0
        };
      });
    }
    function artifactAttributeLinesHtml(attributes, primaryType) {
      if (!attributes || !attributes.length) {
        return "<div class='ac-attribute-line' style='color:#7f8b91'>无</div>";
      }
      return attributes.map(function(attr) {
        var primary = primaryType != null &&
          Number(attr.type) === Number(primaryType);
        return "<div class='ac-attribute-line" + (primary ? " ac-primary" : "") +
          "' style='padding:2px 0;color:" +
          (primary ? "#ff6b6b" : "#aebac5") + ";white-space:normal;" +
          "overflow-wrap:anywhere'>" + attrLabel(attr) + "</div>";
      }).join("");
    }
    function artifactCardHtml(artifact, label) {
      if (!artifact) return "";
      var config = G.Config.KnightsArtifactConfig[artifact.id] || {};
      var quality = Number(config.quality) || 0;
      var type = currentType();
      var score = targetScore(artifact, type);
      return "<div style='min-width:0;flex:1 1 160px;padding:7px;border:2px solid #8b7448;" +
        "border-radius:8px;background:linear-gradient(180deg,#2d3442,#171c25);" +
        "box-shadow:inset 0 1px 0 #ffffff1a;box-sizing:border-box;overflow:visible'>" +
        "<div style='display:flex;justify-content:space-between;gap:8px;align-items:center'>" +
          "<b style='color:#ffd77d'>" + label + "</b>" +
          "<span style='color:#c9bda0;font-size:10px'>#" + artifact.uid + "</span>" +
        "</div>" +
        "<div style='margin-top:4px;color:#f3ead7;font-weight:bold'>" +
          artifactName(artifact) + "</div>" +
        "<div style='color:#8fc6ff;font-size:10px'><b class='ac-quality-label'>" +
          "品阶：" + QUALITY[quality] + "（" + quality + "）</b> · Lv." +
          (config.lv || 1) + "</div>" +
        "<div style='margin:5px 0;padding:4px 6px;border:1px solid #87653f;" +
        "border-radius:5px;background:#5a351f;color:#ff6b6b;white-space:normal;" +
        "overflow-wrap:anywhere'>" +
          "<b class='ac-primary'>" + einherjarAttrName(type) + "总和：" +
          score.value + "（" + score.count + "条）</b></div>" +
        "<div style='font-size:10px;line-height:1.45'>" +
          "<div style='color:#8fc6ff;font-weight:bold;margin-top:3px'>基础属性</div>" +
          artifactAttributeLinesHtml(artifactBaseAttrs(artifact), null) +
          "<div style='color:#8fc6ff;font-weight:bold;margin-top:5px'>特殊属性</div>" +
          artifactAttributeLinesHtml(artifact.attrs || [], type) +
        "</div>" +
        "<div style='color:#d9a7d2;font-size:10px;line-height:1.5;margin-top:3px'>" +
          "<b>词条</b>" + artifactSkillHtml(artifact) +
        "</div></div>";
    }
    function artifactSummaryHtml(artifact) {
      var type = currentType();
      var score = targetScore(artifact, type);
      var skills = artifactSkillRows(artifact).map(function(skill, index) {
        return (index + 1) + "." + skill.name + "(" + skill.value + ")";
      });
      return "<div style='padding:6px;margin:4px 0;border:1px solid #3c4b55;" +
        "border-radius:7px;background:#1a232b'>" +
        "<div style='display:flex;justify-content:space-between;gap:8px'>" +
          "<b style='color:#eedbb5'>" + artifactName(artifact) + "</b>" +
          "<span style='color:#ffbd7c'>" + einherjarAttrName(type) +
          "总和" + score.value + "（" + score.count + "条）</span>" +
        "</div>" +
        "<div style='color:#9fb0bb;font-size:10px;margin-top:3px'>#" +
          artifact.uid + " · " + (artifact.attrs || []).map(attrLabel).join(" · ") +
        "</div><div style='color:#d49bcf;font-size:10px;margin-top:2px'>词条：" +
          (skills.length ? skills.join(" · ") : "无") + "</div></div>";
    }
    function artifactLogText(artifact, attrType) {
      if (!artifact) return "无";
      var config = G.Config.KnightsArtifactConfig[artifact.id] || {};
      var score = targetScore(artifact, attrType);
      var attrs = (artifact.attrs || []).map(attrLabel).join("、") || "无";
      var skills = artifactSkillNames(artifact);
      return artifactName(artifact) + " #" + artifact.uid +
        "（" + (QUALITY[config.quality] || "品质" + config.quality) +
        " Lv." + (config.lv || 1) + "）" +
        "，目标" + einherjarAttrName(attrType) + "总和" + score.value +
        "/" + score.count + "条，特殊[" + attrs + "]，词条[" +
        (skills.length ? skills.join("、") : "无") + "]";
    }
    function artifactLogParts(artifact, label, attrType) {
      if (!artifact) return [{ text: label + "：无" }];
      var config = G.Config.KnightsArtifactConfig[artifact.id] || {};
      var score = targetScore(artifact, attrType);
      var parts = [{
        text: label + "：" + artifactName(artifact) + " #" + artifact.uid +
          "（品阶" + (QUALITY[config.quality] || "品质" + config.quality) +
          "（" + config.quality + "）" +
          " Lv." + (config.lv || 1) + "），全部特殊："
      }];
      var attrs = artifact.attrs || [];
      if (!attrs.length) {
        parts.push({ text: "无" });
      } else {
        attrs.forEach(function(attr, index) {
          if (index > 0) parts.push({ text: "、" });
          parts.push({
            text: attrLabel(attr),
            primary: Number(attr.type) === Number(attrType)
          });
        });
      }
      parts.push({
        text: "；主属性" + einherjarAttrName(attrType) + "总和" +
          score.value + "（" + score.count + "条）",
        primary: true
      });
      var skills = artifactSkillNames(artifact);
      parts.push({
        text: "；词条[" + (skills.length ? skills.join("、") : "无") + "]"
      });
      return parts;
    }
    var allUsable = (model.getAllArtifact(false) || []).filter(function(artifact) {
      var config = G.Config.KnightsArtifactConfig &&
        G.Config.KnightsArtifactConfig[artifact.id];
      return artifact && config && Number(config.quality) >= 6;
    });
    var attrTypes = {};
    allUsable.forEach(function(artifact) {
      (artifact.attrs || []).forEach(function(attr) {
        if (attr && attr.type) attrTypes[Number(attr.type)] = true;
      });
    });
    var availableTypes = Object.keys(attrTypes).map(Number);
    if (!availableTypes.length) {
      uiLog("没有读取到可用于合成比较的神器特殊属性", "warn");
      st.textContent = "没有读取到神器特殊属性";
      return;
    }
    availableTypes.sort(function(a, b) { return a - b; });
    var defaultType = availableTypes.indexOf(Number(saved.attrType)) >= 0
      ? Number(saved.attrType)
      : availableTypes[0];
    var superOptions = artifactList(8).sort(function(a, b) {
      return scoreCompare(a, b, defaultType);
    });
    var defaultSuperUid = superOptions.some(function(artifact) {
      return Number(artifact.uid) === Number(saved.superUid);
    }) ? Number(saved.superUid) : 0;
    var defaultUseChaos = saved.useChaos !== false;
    var defaultUseStone = saved.useStone !== false;
    var defaultAutoForge = saved.autoForge === true;
    var defaultKeepLegend = saved.keepLegend !== false;
    var defaultDelayMs = Number(saved.delayMs);
    if ([500, 1500, 2500, 4000, 6000].indexOf(defaultDelayMs) < 0) {
      defaultDelayMs = 2500;
    }
    var box = document.createElement("div");
    box.id = "yd_artifact_compose_panel";
    box.style.cssText = einherjarPanelStyle();
    box.style.width = "min(860px,calc(100vw - 16px))";
    box.style.height = "auto";
    box.style.maxHeight = "calc(100vh - 16px)";
    box.style.display = "flex";
    box.style.flexDirection = "column";
    box.style.overflowY = "auto";
    box.style.overflowX = "hidden";
    box.innerHTML =
      "<div id='ac_drag' style='display:flex;justify-content:space-between;align-items:center;" +
      "cursor:move;user-select:none'>" +
        "<b style='color:#ffe6a8;font-size:18px'>神器自动合成</b>" +
        "<button type='button' id='ac_close' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<div style='color:#9fb3a7;font-size:11px;margin:6px 0 10px'>" +
        "未指定时只做传说/完美升阶；指定主神器后，即使没有新超凡，也会继续用它处理库存中的其他超凡。" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:100px 1fr;gap:8px;align-items:center;padding:9px;" +
      "border:1px solid #40584a;border-radius:8px;background:#18261c'>" +
        "<span>主属性</span><select id='ac_attr' style='padding:7px;background:#111a13;" +
        "color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        availableTypes.map(function(type) {
          return "<option value='" + type + "'" +
            (type === defaultType ? " selected" : "") + ">" +
            einherjarAttrName(type) + "</option>";
        }).join("") + "</select>" +
        "<span>超凡主神器</span><select id='ac_supermain' style='padding:7px;background:#111a13;" +
        "color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        "<option value='0'" + (defaultSuperUid === 0 ? " selected" : "") +
        ">不指定（只升阶，不重洗超凡）</option>" +
        superOptions.map(function(artifact) {
          return "<option value='" + artifact.uid + "'" +
            (Number(artifact.uid) === defaultSuperUid ? " selected" : "") + ">" +
            superOptionText(artifact, defaultType) + "</option>";
        }).join("") + "</select>" +
      "</div>" +
      "<div style='display:flex;gap:16px;margin:8px 0;padding:8px;border:1px solid #40584a;" +
      "border-radius:8px;background:#18261c;align-items:center;flex-wrap:wrap'>" +
        "<label><input id='ac_use_chaos' type='checkbox' " +
        (defaultUseChaos ? "checked" : "") + "> 使用混沌火焰</label>" +
        "<label><input id='ac_use_stone' type='checkbox' " +
        (defaultUseStone ? "checked" : "") + "> 使用百炼石</label>" +
        "<label><input id='ac_refill' type='checkbox' " + (saved.refill !== false ? "checked" : "") +
        "> 缺料自动补购（火焰 500 钻/个，百炼石 300 钻/个，按次补齐）</label>" +
        "<button id='ac_forge_toggle' type='button' data-enabled='" +
        (defaultAutoForge ? "1" : "0") + "' style='padding:5px 9px;" +
        "border:1px solid #8ea27c;border-radius:6px;background:" +
        (defaultAutoForge ? "#315a34" : "#293029") + ";color:#e6f3df'>打造神器：" +
        (defaultAutoForge ? "开启" : "关闭") + "</button>" +
        "<label><input id='ac_keep_legend' type='checkbox' " +
        (defaultKeepLegend ? "checked" : "") + "> 保留黄色（传说+完美）</label>" +
        "<span style='color:#cfc7b2'>间隔</span>" +
        "<select id='ac_delay' style='padding:5px;background:#111a13;color:#f2ead4;" +
        "border:1px solid #587064;border-radius:6px'>" +
        [500,1500,2500,4000,6000].map(function(ms) {
          return "<option value='" + ms + "'" +
            (defaultDelayMs === ms ? " selected" : "") + ">" +
            (ms / 1000).toFixed(1) + " 秒</option>";
        }).join("") + "</select>" +
      "</div>" +
      "<div id='ac_preview' style='margin:8px 0;padding:8px;border:1px solid #7f6b45;" +
      "border-radius:8px;background:linear-gradient(180deg,#232936,#161b23);" +
      "flex:0 0 auto;overflow:visible'></div>" +
      "<div id='ac_summary' style='margin:8px 0;padding:8px;border:1px solid #354231;" +
      "border-radius:8px;background:#131d16;flex:0 1 170px;min-height:74px;" +
      "overflow:auto'></div>" +
      "<div id='ac_st' style='margin:8px 0;padding:7px;border:1px solid #354231;" +
      "border-radius:7px;background:#1b281d;color:#9fd8ff;min-height:42px'>就绪</div>" +
      "<div style='display:flex;gap:8px'>" +
        "<button id='ac_start' type='button' style='flex:1;padding:9px;border:1px solid #8ecf9b;" +
        "border-radius:8px;background:#28653e;color:#eaffed;font-weight:bold'>开始自动合成</button>" +
        "<button id='ac_stop' type='button' style='flex:1;padding:9px;border:1px solid #c87555;" +
        "border-radius:8px;background:#4a251c;color:#ffd2b7'>停止</button>" +
      "</div>";
    document.body.appendChild(box);
    var attrSelect = box.querySelector("#ac_attr");
    var superMainSelect = box.querySelector("#ac_supermain");
    var useChaosInput = box.querySelector("#ac_use_chaos");
    var useStoneInput = box.querySelector("#ac_use_stone");
    var refillInput = box.querySelector("#ac_refill");
    var composeActor,composeServer;
    var forgeToggle = box.querySelector("#ac_forge_toggle");
    var keepLegendInput = box.querySelector("#ac_keep_legend");
    var delaySelect = box.querySelector("#ac_delay");
    var previewBox = box.querySelector("#ac_preview");
    var summaryBox = box.querySelector("#ac_summary");
    var status = box.querySelector("#ac_st");
    var running = false;
    var runToken = 0;
    var summaryRenderPending = false;
    var previewState = {
      left: null,
      right: null,
      candidates: [],
      chosenUid: 0,
      chosenArtifact: null,
      chosenIndex: -1
    };
    function currentType() {
      return Number(attrSelect.value);
    }
    function composeDelayMs() {
      return Math.max(500, Number(delaySelect.value) || 2500);
    }
    function composeCancelled() {
      return !running || !ACTIVE.artifactCompose || STOP.artifactCompose;
    }
    function autoForgeEnabled() {
      return forgeToggle.getAttribute("data-enabled") === "1";
    }
    function renderAutoForgeToggle() {
      var enabled = autoForgeEnabled();
      forgeToggle.textContent = "打造神器：" + (enabled ? "开启" : "关闭");
      forgeToggle.style.background = enabled ? "#315a34" : "#293029";
      forgeToggle.style.borderColor = enabled ? "#9ed79f" : "#8ea27c";
      keepLegendInput.disabled = !enabled;
      keepLegendInput.parentNode.style.opacity = enabled ? "1" : "0.55";
    }
    function closeArtifactForgeTip() {
      try {
        G.ViewManager.closeEasy("ArtifactMakeRewardTip");
      } catch (e) {}
    }
    function composeArtifactRpc(tag, payload, label) {
      return new Promise(function(resolve, reject) {
        var timer = setTimeout(function() {
          reject(new Error(label + "请求超时"));
        }, 20000);
        function finishError(error) {
          clearTimeout(timer);
          reject(error);
        }
        try {
          model.Rpc(tag, payload, function(reply) {
            clearTimeout(timer);
            resolve(reply);
          }, finishError);
        } catch (e) {
          finishError(e);
        }
      });
    }
    function addForgedArtifactLocally(artifact, reply) {
      var uid = Number(artifact.uid);
      var exists = false;
      try {
        exists = !!model.getArtifact(uid);
      } catch (e) {}
      if (!exists) {
        try {
          exists = (model.getAllArtifact(false) || []).some(function(row) {
            return Number(row.uid) === uid;
          });
        } catch (e) {}
      }
      try {
        var data = model._info && model._info.artifactData;
        if (data && Array.isArray(data.artifacts)) {
          if (Number(reply.level) >= 0) data.level = Number(reply.level);
          if (Number(reply.exp) >= 0) data.exp = Number(reply.exp);
          if (!exists) data.artifacts.push(artifact);
        }
      } catch (e) {}
      try {
        G.MessageCenter.dispatch(175);
      } catch (e) {}
      closeArtifactForgeTip();
    }
    function removeArtifactLocally(uid) {
      var targetUid = Number(uid);
      try {
        var list = model.getAllArtifact();
        for (var i = list.length - 1; i >= 0; i--) {
          if (Number(list[i].uid) === targetUid) list.splice(i, 1);
        }
      } catch (e) {}
      try {
        var data = model._info && model._info.artifactData;
        if (data && Array.isArray(data.artifacts)) {
          for (var j = data.artifacts.length - 1; j >= 0; j--) {
            if (Number(data.artifacts[j].uid) === targetUid) {
              data.artifacts.splice(j, 1);
            }
          }
        }
      } catch (e) {}
      try {
        G.MessageCenter.dispatch(177);
      } catch (e) {}
    }
    async function decomposeForCompose(artifact) {
      var reply = await composeArtifactRpc(
        10905,
        { uids: [Number(artifact.uid)] },
        "神器分解"
      );
      if (!reply || (reply.result !== undefined && Number(reply.result) !== 0)) {
        throw new Error("神器分解失败：" + JSON.stringify(reply || {}));
      }
      removeArtifactLocally(artifact.uid);
      addUiMetric("artifactDecompose", 1, "", "success");
    }
    function shouldKeepForgedArtifact(artifact, keepLegend) {
      var config = G.Config.KnightsArtifactConfig &&
        G.Config.KnightsArtifactConfig[artifact.id];
      var quality = Number(config && config.quality) || 0;
      return quality >= 7 || (keepLegend && quality === 6);
    }
    async function sellForgeTrashIfFull(keepLegend) {
      if (!model.checkArtifactIsFull()) return true;
      var rows = (model.getAllArtifact(false) || []).filter(function(artifact) {
        return artifact && !artifact.lock &&
          !shouldKeepForgedArtifact(artifact, keepLegend);
      }).sort(function(a, b) {
        var ca = G.Config.KnightsArtifactConfig[a.id] || {};
        var cb = G.Config.KnightsArtifactConfig[b.id] || {};
        return (Number(ca.quality) || 0) - (Number(cb.quality) || 0);
      });
      for (var i = 0; i < rows.length && model.checkArtifactIsFull(); i++) {
        await decomposeForCompose(rows[i]);
      }
      return !model.checkArtifactIsFull();
    }
    async function forgeForCompose(keepLegend) {
      try {
        if (!model.checkData()) return { ok: false, reason: "神器数据尚未加载" };
        if (!model.checkMaterialEnough()) {
          return { ok: false, reason: "锻造材料不足" };
        }
        if (model.checkArtifactIsFull()) {
          var freed = await sellForgeTrashIfFull(keepLegend);
          if (!freed) return { ok: false, reason: "神器背包已满且没有可出售神器" };
        }
        var reply = await composeArtifactRpc(10903, { upgrade: false }, "神器锻造");
        var artifact = reply && reply.artifact;
        if (!artifact || !Number(artifact.uid) || !Number(artifact.id) ||
          (reply.result !== undefined && Number(reply.result) !== 0)) {
          return {
            ok: false,
            reason: "锻造返回中没有有效神器：" + JSON.stringify(reply || {})
          };
        }
        addForgedArtifactLocally(artifact, reply);
        addUiMetric("artifactForge", 1, "", "success");
        var config = G.Config.KnightsArtifactConfig[artifact.id] || {};
        var quality = Number(config.quality) || 0;
        var qualityName = QUALITY[quality] || ("品质" + quality);
        if (shouldKeepForgedArtifact(artifact, keepLegend)) {
          uiLog("自动打造补货：保留" + qualityName + "神器 #" + artifact.uid, "success");
          return { ok: true, kept: true, quality: quality, artifact: artifact };
        }
        await decomposeForCompose(artifact);
        uiLog(
          "自动打造补货：" + qualityName + "神器 #" + artifact.uid +
          "不符合保留条件，已出售/分解",
          "info"
        );
        return { ok: true, kept: false, quality: quality, artifact: artifact };
      } catch (e) {
        return { ok: false, reason: getErrorMessage(e) };
      }
    }
    function setComposeActive(active) {
      if (!active && !box.isConnected) return;
      ACTIVE.artifactCompose = !!active;
      if (active) STOP.artifactCompose = false;
      refreshStatus();
      renderConsole();
    }
    function waitComposeDelay(ms) {
      return new Promise(function(resolve) {
        var end = Date.now() + ms;
        function check() {
          if (composeCancelled() || Date.now() >= end) {
            resolve();
          } else {
            setTimeout(check, 100);
          }
        }
        check();
      });
    }
    function setPreview(left, right, candidates, chosen, chosenIndex) {
      previewState = {
        left: left || null,
        right: right || null,
        candidates: candidates || [],
        chosenUid: chosen ? Number(chosen.uid) : 0,
        chosenArtifact: chosen || null,
        chosenIndex: chosenIndex == null ? -1 : Number(chosenIndex)
      };
      renderPreview();
    }
    function renderPreview() {
      var left = previewState.left;
      var right = previewState.right;
      var candidates = previewState.candidates.slice(0, 3);
      var chosenIndex = previewState.chosenIndex;
      var chosenCandidate = previewState.chosenArtifact;
      if (!chosenCandidate && previewState.chosenUid) {
        chosenIndex = previewState.candidates.findIndex(function(candidate) {
          return Number(candidate.uid) === previewState.chosenUid;
        });
        chosenCandidate = previewState.candidates[chosenIndex] || null;
      }
      var composed = candidates.length > 0;
      var slots = composed
        ? [left, candidates[1] || null, candidates[2] || null]
        : [left, right, null];
      var labels = composed
        ? ["1 · 结果1 · 左神器", "2 · 结果2", "3 · 结果3"]
        : ["1 · 左神器", "2 · 右神器", "3 · 合成后显示结果3"];
      var chosenSlot = 0;
      if (composed && chosenCandidate && chosenIndex >= 0 && chosenIndex < 3) {
        slots[chosenIndex] = chosenCandidate;
        chosenSlot = chosenIndex + 1;
      }
      var keepText = chosenCandidate
        ? "保留结果：结果 " + chosenSlot +
          " · " + artifactName(chosenCandidate) + " · #" + chosenCandidate.uid
        : "保留结果：待生成";
      var slotsHtml = slots.map(function(artifact, index) {
        var slot = index + 1;
        var chosen = chosenSlot === slot;
        var label = labels[index] + (chosen ? " · 保留" : "");
        if (!artifact) {
          return "<div data-ac-slot='" + slot + "' style='min-width:0;min-height:232px;" +
            "display:flex;align-items:center;justify-content:center;padding:8px;" +
            "box-sizing:border-box;border:1px dashed #4d5862;border-radius:8px;" +
            "color:#6f7980;background:#151a20;text-align:center'>" +
            label + " · 空</div>";
        }
        return "<div data-ac-slot='" + slot + "' style='min-width:0;min-height:232px;" +
          "padding:" + (chosen ? "3px" : "0") + ";box-sizing:border-box;" +
          "border-radius:10px;" +
          (chosen ? "box-shadow:0 0 0 3px #77df9a;" : "") + "'>" +
          artifactCardHtml(artifact, label) + "</div>";
      }).join("");
      previewBox.innerHTML =
        "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;" +
        "color:#9fb0bb;font-size:10px'>" +
          "<span style='font-weight:bold'>" +
          (composed ? "合成后：左神器 + 结果2 + 结果3" : "准备合成：左神器 + 右神器 + 空框") +
          "<br><span style='font-weight:normal;color:#8fa5b4'>" +
          "保留排序：主属性总和最高 → 品阶最高 → 词条数最少</span>" +
          "</span>" +
          "<b style='min-width:0;text-align:right;color:" +
          (chosenCandidate ? "#a8f4bd" : "#7f8b91") + ";overflow-wrap:anywhere'>" +
          keepText + "</b>" +
        "</div>" +
        "<div id='ac_results' style='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));" +
        "gap:7px;margin-top:5px;align-items:stretch'>" + slotsHtml + "</div>";
    }
    function refreshSuperOptions(forceUid) {
      var selectedUid = Number(forceUid || superMainSelect.value) || 0;
      var type = currentType();
      var options = artifactList(8).sort(function(a, b) {
        return scoreCompare(a, b, type);
      });
      if (!options.some(function(artifact) {
        return Number(artifact.uid) === selectedUid;
      })) selectedUid = 0;
      superMainSelect.innerHTML =
        "<option value='0'" + (selectedUid === 0 ? " selected" : "") +
        ">不指定（只升阶，不重洗超凡）</option>" +
        options.map(function(artifact) {
          return "<option value='" + artifact.uid + "'" +
            (Number(artifact.uid) === selectedUid ? " selected" : "") + ">" +
            superOptionText(artifact, type) + "</option>";
        }).join("");
    }
    function renderSummary() {
      var type = currentType();
      var html = "";
      [6,7,8].forEach(function(quality) {
        var list = artifactList(quality).sort(function(a, b) {
          return scoreCompare(a, b, type);
        });
        html += "<div style='display:flex;justify-content:space-between;margin:5px 0;" +
          "color:#ffd67d;font-weight:bold'><span>" + QUALITY[quality] +
          "（品质" + quality + "）</span><span>" + list.length + " 把</span></div>";
        list.slice(0, 5).forEach(function(artifact) {
          var score = targetScore(artifact, type);
          html += artifactSummaryHtml(artifact);
        });
      });
      var locked = (model.getAllArtifact(false) || []).filter(function(artifact) {
        return artifact.lock;
      }).length;
      summaryBox.innerHTML = html +
        "<div style='margin-top:7px;color:#8fa99a'>已锁定并排除：" + locked + " 把</div>";
    }
    function scheduleSummaryRender() {
      if (summaryRenderPending) return;
      summaryRenderPending = true;
      setTimeout(function() {
        summaryRenderPending = false;
        renderSummary();
      }, 250);
    }
    function itemCount(id) {
      try {
        return Number(G.OpenBoxModel.getItemCountById(id)) || 0;
      } catch (e) {
        return 0;
      }
    }
    function chooseBestComposeResult(composeList, attrType, preserveSkillsArtifact) {
      if (!composeList || !composeList.length) return -1;
      var eligible = composeList.map(function(artifact, index) {
        return { artifact: artifact, index: index };
      });
      if (preserveSkillsArtifact) {
        var expectedSkills = artifactSkillKey(preserveSkillsArtifact);
        eligible = eligible.filter(function(row) {
          return artifactSkillKey(row.artifact) === expectedSkills;
        });
        if (!eligible.length) {
          var originalIndex = composeList.findIndex(function(artifact) {
            return Number(artifact.uid) === Number(preserveSkillsArtifact.uid);
          });
          return originalIndex >= 0 ? originalIndex : 0;
        }
      }
      var best = eligible[0].index;
      for (var i = 1; i < eligible.length; i++) {
        var row = eligible[i];
        if (composeResultCompare(row.artifact, composeList[best], attrType) < 0) {
          best = row.index;
        }
      }
      return best;
    }
    async function composeOnce(main, sub, attrType, useChaos, useStone, preserveSkills) {
      var requestedMainUid = Number(main.uid);
      var requestedSubUid = Number(sub.uid);
      var currentMain = findCurrentArtifact(main);
      if (!currentMain) {
        currentMain = findReplacementMain(main, attrType, sub.uid);
      }
      var currentSub = findCurrentArtifact(sub, currentMain && currentMain.uid);
      if (!currentSub && currentMain) {
        currentSub = findReplacementSub(sub, attrType, currentMain.uid);
      }
      if (!currentMain || !currentSub) {
        return Promise.resolve({
          ok: false,
          reason: "没有足够的未锁定神器可自动补齐左右位置"
        });
      }
      main = currentMain;
      sub = currentSub;
      if (Number(main.uid) !== requestedMainUid ||
        Number(sub.uid) !== requestedSubUid) {
        setPreview(main, sub, [], null);
        uiLog(
          "检测到神器 UID/库存变化，已自动替换为左 #" + main.uid +
          "、右 #" + sub.uid + " 并继续合成",
          "warn"
        );
        if (preserveSkills && artifactQuality(main) === 8) {
          refreshSuperOptions(main.uid);
        }
      }
      var mainConfig = G.Config.KnightsArtifactConfig[main.id];
      var composeConfig = G.Config.KnightsArtifactComposeConfig &&
        G.Config.KnightsArtifactComposeConfig[mainConfig.quality];
      var advanced = composeConfig && composeConfig.advancedMaterial;
      var catalyst = composeConfig && composeConfig.catalyst;
      const token=runToken,needs=[];
      if(useChaos)needs.push(["混沌火焰",advanced,14300000,1022,500]);
      if(useStone)needs.push(["百炼石",catalyst,14400000,1023,300]);
      function valid(){
        if(token!==runToken||composeCancelled()||!box.isConnected||!composeActor||
          G!==window.GameGlobalYDXZ||G.actorModel?.actorID!==composeActor||
          window.UserInfo?.ServerID!==composeServer||!featureAllowed("artifactCompose"))return false;
        const left=findCurrentArtifact(main),right=findCurrentArtifact(sub,main.uid);
        return left&&right&&!left.lock&&!right.lock&&left.id===main.id&&right.id===sub.id;
      }
      try{
        await refillComposeMaterials(G,needs,refillInput.checked,valid,uiLog,waitComposeDelay);
        if(!valid())throw Error("已停止或角色、神器发生变化");
        for(const [name,mat] of needs)if(itemCount(mat.id)<mat.count)throw Error(name+"库存变化，暂停合成");
      }catch(e){return {ok:false,reason:e.message||String(e)}}
      uiLogRich(artifactLogParts(main, "合成前 1（左）", attrType), "info");
      uiLogRich(artifactLogParts(sub, "合成前 2（右）", attrType), "info");
      uiLog(
        "合成选项：混沌火焰=" + (useChaos ? "开" : "关") +
        "，百炼石=" + (useStone ? "开" : "关"),
        "info"
      );
      return new Promise(function(resolve) {
        var settled = false;
        var timer = setTimeout(function() {
          if (settled) return;
          settled = true;
          resolve({ ok: false, reason: "合成请求超时" });
        }, 20000);
        function finish(result) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(result);
        }
        try {
          model.SendComposeArtifactReq(
            main.uid,
            sub.uid,
            useChaos,
            useStone,
            function(response) {
              var list = response && response.composeList ||
                model.composeList || [];
              if (!list.length) {
                finish({ ok: false, reason: "合成后没有候选神器" });
                return;
              }
              list.forEach(function(artifact, index) {
                uiLogRich(
                  artifactLogParts(artifact, "合成后 " + (index + 1), attrType),
                  "info"
                );
              });
              var bestIndex = chooseBestComposeResult(
                list,
                attrType,
                preserveSkills ? main : null
              );
              try {
                var preserveSuffix = preserveSkills
                  ? (
                    artifactSkillKey(list[bestIndex]) === artifactSkillKey(main)
                      ? "；已校验4词条与主神器一致"
                      : "；无相同4词条候选，保留原主神器"
                  )
                  : "";
                uiLogRich(
                  artifactLogParts(
                    list[bestIndex],
                    "选择保留结果 " + (bestIndex + 1),
                    attrType
                  ).concat([{
                    text: preserveSuffix
                  }]),
                  "success"
                );
                var beforeChooseUids = {};
                (model.getAllArtifact(false) || []).forEach(function(artifact) {
                  beforeChooseUids[Number(artifact.uid)] = true;
                });
                model.SendChooseArtifactReq(bestIndex);
              } catch (e) {
                finish({ ok: false, reason: getErrorMessage(e) });
                return;
              }
              einherjarWaitFor(function() {
                return !model.composeList &&
                  !!findChosenArtifact(
                    list[bestIndex],
                    beforeChooseUids,
                    attrType
                  );
              }, 8000).then(function(selected) {
                var actualChosen = findChosenArtifact(
                  list[bestIndex],
                  beforeChooseUids,
                  attrType
                );
                if (selected && actualChosen &&
                  Number(actualChosen.uid) !== Number(list[bestIndex].uid)) {
                  uiLog(
                    "实际保留 UID 已更新：#" + list[bestIndex].uid +
                    " → #" + actualChosen.uid + "，下一轮自动使用新 UID",
                    "success"
                  );
                }
                finish(selected && actualChosen
                  ? {
                    ok: true,
                    chosen: actualChosen,
                    chosenIndex: bestIndex,
                    candidates: list
                  }
                  : { ok: false, reason: "选择合成结果后未找到实际保留的神器" });
              });
            }
          );
        } catch (e) {
          finish({ ok: false, reason: getErrorMessage(e) });
        }
      });
    }
    async function runSuperStage(
      fixedMain,
      attrType,
      useChaos,
      useStone,
      initialRight
    ) {
      var nextRight = initialRight || null;
      while (!composeCancelled()) {
        var currentFixedMain = findCurrentArtifact(fixedMain) ||
          findReplacementMain(fixedMain, attrType, nextRight && nextRight.uid);
        if (!currentFixedMain) {
          status.textContent = "超凡主神器已变化，但库存中没有可继续使用的超凡神器";
          uiLog(status.textContent, "warn");
          return { ok: false, main: fixedMain };
        }
        if (Number(currentFixedMain.uid) !== Number(fixedMain.uid)) {
          uiLog(
            "超凡主神器 UID 已变化，自动切换为 #" + currentFixedMain.uid,
            "warn"
          );
          fixedMain = currentFixedMain;
          refreshSuperOptions(fixedMain.uid);
        }
        var right = nextRight;
        nextRight = null;
        if (right && Number(right.uid) === Number(fixedMain.uid)) right = null;
        if (!right) {
          var supers = artifactList(8).filter(function(artifact) {
            return Number(artifact.uid) !== Number(fixedMain.uid);
          }).sort(function(a, b) {
            return scoreCompareForRight(a, b, attrType);
          });
          right = supers[0] || null;
        }
        if (!right) {
          status.textContent = "超凡特殊属性处理完成：没有其他未锁定超凡神器";
          setPreview(fixedMain, null, [], null);
          uiLog(status.textContent, "success");
          return { ok: true, main: fixedMain };
        }
        var previousMain = fixedMain;
        setPreview(fixedMain, right, [], null);
        status.textContent = "重洗超凡特殊属性：主 #" + fixedMain.uid +
          " / 副 #" + right.uid;
        var superResult = await composeOnce(
          fixedMain,
          right,
          attrType,
          useChaos,
          useStone,
          true
        );
        if (!superResult.ok) {
          status.textContent = "合成停止：" + superResult.reason;
          uiLog(status.textContent, "error");
          return { ok: false, main: fixedMain };
        }
        fixedMain = superResult.chosen;
        setPreview(
          previousMain,
          right,
          superResult.candidates,
          fixedMain,
          superResult.chosenIndex
        );
        refreshSuperOptions(fixedMain.uid);
        addUiMetric(
          "artifactCompose",
          1,
          "超凡特殊属性重洗：保留 #" + fixedMain.uid,
          "success"
        );
        scheduleSummaryRender();
        await waitComposeDelay(composeDelayMs());
      }
      return { ok: false, main: fixedMain };
    }
    async function start() {
      if (!featureAllowed("artifactCompose")) return;
      if (running) return;
      var attrType = currentType();
      composeActor=G.actorModel?.actorID;composeServer=window.UserInfo?.ServerID;
      var selectedSuperUid = Number(superMainSelect.value) || 0;
      var useChaos = !!useChaosInput.checked;
      var useStone = !!useStoneInput.checked;
      var autoForge = autoForgeEnabled();
      var keepLegend = !!keepLegendInput.checked;
      if (autoForge && typeof model.Rpc !== "function") {
        status.textContent = "当前页面不支持自动打造补货";
        return;
      }
      running = true;
      setComposeActive(true);
      var token = ++runToken;
      var totalComposes = 0;
      try {
        window.localStorage.setItem(settingKey, JSON.stringify({
          attrType: attrType,
          superUid: selectedSuperUid,
          useChaos: useChaos,
          useStone: useStone,
          refill: refillInput.checked,
          delayMs: composeDelayMs(),
          autoForge: autoForge,
          keepLegend: keepLegend
        }));
      } catch (e) {}

      var selectedSuperMain = null;
      if (selectedSuperUid) {
        selectedSuperMain = (model.getAllArtifact(false) || []).find(function(artifact) {
          return Number(artifact.uid) === selectedSuperUid;
        });
        if (!selectedSuperMain || selectedSuperMain.lock) {
          status.textContent = "指定的超凡主神器不可用";
          running = false;
          setComposeActive(false);
          return;
        }
        setPreview(selectedSuperMain, null, [], null);
      }

      var stopMessage = "";
      while (!composeCancelled() && token === runToken) {
        var quality = artifactList(6).length >= 2
          ? 6
          : (artifactList(7).length >= 2 ? 7 : 0);
        if (!quality) {
          if (selectedSuperMain) {
            var otherSupers = artifactList(8).filter(function(artifact) {
              return Number(artifact.uid) !== Number(selectedSuperMain.uid);
            });
            if (otherSupers.length) {
              status.textContent = "继续使用预设超凡主神器处理其他未锁定超凡神器";
              refreshSuperOptions(selectedSuperMain.uid);
              var superStage = await runSuperStage(
                selectedSuperMain,
                attrType,
                useChaos,
                useStone,
                null
              );
              if (!superStage.ok) {
                stopMessage = status.textContent;
                break;
              }
              selectedSuperMain = superStage.main;
              selectedSuperUid = Number(selectedSuperMain.uid);
              if (!autoForgeEnabled()) {
                stopMessage = "超凡特殊属性处理完成";
                break;
              }
              continue;
            }
          }
          if (!autoForgeEnabled()) {
            stopMessage = "停止：没有符合条件、可继续合成的完美神器";
            break;
          }
          status.textContent = "神器资源不足，正在自动打造补货";
          var supply = await forgeForCompose(!!keepLegendInput.checked);
          if (!supply.ok) {
            stopMessage = "自动打造停止：" + supply.reason;
            break;
          }
          await waitComposeDelay(500);
          continue;
        }

        var list = artifactList(quality).sort(function(a, b) {
          return scoreCompare(a, b, attrType);
        });
        if (list.length < 2) continue;
        var main = list[0];
        var sub = list.slice(1).sort(function(a, b) {
          return scoreCompareForRight(a, b, attrType);
        })[0];
        setPreview(main, sub, [], null);
        status.textContent = "合成 " + QUALITY[quality] + "：左 #" +
          main.uid + "（总和" + targetScore(main, attrType).value + "） / 右 #" +
          sub.uid + "（总和" + targetScore(sub, attrType).value + "）";
        var result = await composeOnce(
          main,
          sub,
          attrType,
          useChaos,
          useStone,
          false
        );
        if (!result.ok) {
          stopMessage = "合成停止：" + result.reason;
          break;
        }
        totalComposes++;
        addUiMetric("artifactCompose", 1,
          "神器合成：" + QUALITY[quality] + "，保留 #" + result.chosen.uid,
          "success");
        setPreview(
          main,
          sub,
          result.candidates,
          result.chosen,
          result.chosenIndex
        );
        scheduleSummaryRender();
        var chosenConfig = G.Config.KnightsArtifactConfig[result.chosen.id];
        if (chosenConfig && Number(chosenConfig.quality) === 8) {
          setPreview(
            main,
            sub,
            result.candidates,
            result.chosen,
            result.chosenIndex
          );
          if (selectedSuperMain) {
            status.textContent = "已合成超凡：预设主神器放左，新超凡放右";
            uiLog(status.textContent, "success");
            refreshSuperOptions(selectedSuperMain.uid);
            var immediateSuper = await runSuperStage(
              selectedSuperMain,
              attrType,
              useChaos,
              useStone,
              result.chosen
            );
            if (!immediateSuper.ok) {
              stopMessage = status.textContent;
              break;
            }
            selectedSuperMain = immediateSuper.main;
            selectedSuperUid = Number(selectedSuperMain.uid);
            if (!autoForgeEnabled()) {
              stopMessage = "超凡特殊属性处理完成";
              break;
            }
            continue;
          }
          status.textContent = "已合成超凡，保留结果并继续处理剩余完美神器";
          uiLog(status.textContent, "success");
        }
        await waitComposeDelay(composeDelayMs());
      }
      if (token !== runToken) return;
      if (composeCancelled()) {
        running = false;
        setComposeActive(false);
        renderSummary();
        return;
      }
      if (stopMessage) {
        status.textContent = stopMessage;
        uiLog(stopMessage, /停止/.test(stopMessage) ? "warn" : "success");
      }
      running = false;
      setComposeActive(false);
      renderSummary();
    }
    attrSelect.addEventListener("change", function() {
      refreshSuperOptions();
      renderSummary();
      renderPreview();
    });
    superMainSelect.addEventListener("change", function() {
      setPreview(null, null, [], null);
      renderSummary();
    });
    forgeToggle.addEventListener("click", function() {
      forgeToggle.setAttribute(
        "data-enabled",
        autoForgeEnabled() ? "0" : "1"
      );
      renderAutoForgeToggle();
      status.textContent = autoForgeEnabled()
        ? "自动打造补货已开启；合成缺资源时会先打造再继续"
        : "自动打造补货已关闭；合成缺少资源时会停止";
    });
    keepLegendInput.addEventListener("change", function() {
      status.textContent = keepLegendInput.checked
        ? "打造补货会保留传说和完美神器"
        : "打造补货只保留完美神器，其他神器会出售/分解";
    });
    box.querySelector("#ac_start").onclick = start;
    box.querySelector("#ac_stop").onclick = function() {
      runToken++;
      running = false;
      STOP.artifactCompose = true;
      setComposeActive(false);
      status.textContent = "已停止（当前合成请求返回后退出）";
    };
    box.querySelector("#ac_close").onclick = function() {
      runToken++;
      running = false;
      STOP.artifactCompose = true;
      setComposeActive(false);
      box.remove();
    };
    var dragHandle = box.querySelector("#ac_drag");
    var dragging = false, dragX = 0, dragY = 0;
    function beginDrag(event) {
      if (event.target.closest && event.target.closest("button")) return;
      var point = event.touches ? event.touches[0] : event;
      var rect = box.getBoundingClientRect();
      dragging = true;
      dragX = point.clientX - rect.left;
      dragY = point.clientY - rect.top;
      document.addEventListener("mousemove", movePanel);
      document.addEventListener("mouseup", endDrag);
      document.addEventListener("touchmove", movePanel, { passive: false });
      document.addEventListener("touchend", endDrag);
      if (event.cancelable) event.preventDefault();
    }
    function movePanel(event) {
      if (!dragging) return;
      var point = event.touches ? event.touches[0] : event;
      box.style.left = Math.max(
        4,
        Math.min(window.innerWidth - box.offsetWidth - 4, point.clientX - dragX)
      ) + "px";
      box.style.top = Math.max(
        4,
        Math.min(window.innerHeight - 60, point.clientY - dragY)
      ) + "px";
      box.style.right = "auto";
      if (event.cancelable) event.preventDefault();
    }
    function endDrag() {
      dragging = false;
      document.removeEventListener("mousemove", movePanel);
      document.removeEventListener("mouseup", endDrag);
      document.removeEventListener("touchmove", movePanel);
      document.removeEventListener("touchend", endDrag);
    }
    dragHandle.addEventListener("mousedown", beginDrag);
    dragHandle.addEventListener("touchstart", beginDrag, { passive: false });
    renderAutoForgeToggle();
    renderSummary();
    renderPreview();
  }

  function openMeritShopPanel() {
    if (!featureAllowed("meritShop")) return;
    var old = document.getElementById("yd_merit_shop_panel");
    if (old) old.remove();
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    var cfg = g && g.Config;
    if (!model || !cfg) {
      alert("游戏未加载");
      return;
    }
    function text(id) {
      try { return String(window.OpenBoxUtil.ConvertLanguageToText(id)); }
      catch (e) { return String(id == null ? "" : id); }
    }
    function itemName(id) {
      var item = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
      return item ? text(item.name) : ("道具" + id);
    }
    function rewardName(goods) {
      var pack = cfg.KnightsPackageConfig && cfg.KnightsPackageConfig[goods.id];
      if (pack && pack.item && pack.item.length) {
        return pack.item.map(function(id, index) {
          return itemName(id) + "×" + (Number(pack.count && pack.count[index]) || 0);
        }).join(" · ");
      }
      if (Number(goods.showAwardType) > 0) return itemName(goods.showAwardType);
      return "商品 #" + goods.id;
    }
    function goodsCosts(goods) {
      return (goods.costId || []).map(function(id, index) {
        return {
          id: Number(id),
          name: itemName(Number(id)),
          count: Number(goods.costCount && goods.costCount[index]) || 0
        };
      }).filter(function(cost) {
        return cost.id > 0 && cost.count > 0;
      });
    }
    function shopRowsForType(type) {
      var result = [];
      var seen = {};
      (type.shopList || []).forEach(function(shopId) {
        var shop = cfg.KnightsShopConfig && cfg.KnightsShopConfig[shopId];
        if (!shop) return;
        (shop.goods || []).forEach(function(goodsId, index) {
          var id = Number(goodsId);
          if (!id || seen[id]) return;
          var goods = cfg.KnightsShopGoodsConfig && cfg.KnightsShopGoodsConfig[id];
          if (!goods || Number(goods.switch) === 0) return;
          var costs = goodsCosts(goods);
          if (!costs.length || Number(goods.payId) > 0) return;
          try {
            if (typeof model.isOpenGoods === "function" && !model.isOpenGoods(id)) {
              return;
            }
          } catch (e) {}
          var limit = Number(goods.limit);
          var bought = 0;
          try { bought = Number(model.getBuyItemCount(id)) || 0; } catch (e) {}
          seen[id] = true;
          result.push({
            goodsId: id,
            shopId: Number(shop.id),
            order: Number(shop.order && shop.order[index]) || index + 1,
            name: rewardName(goods),
            goodsCount: Math.max(1, Number(goods.count) || 1),
            costs: costs,
            limit: Number.isFinite(limit) ? limit : -1,
            bought: bought,
            limitReset: Number(goods.limitReset)
          });
        });
      });
      return result.sort(function(a, b) {
        return a.shopId - b.shopId || a.order - b.order || a.goodsId - b.goodsId;
      });
    }
    var groups = Object.keys(cfg.KnightsShopTypeConfig || {}).map(function(key) {
      var type = cfg.KnightsShopTypeConfig[key] || {};
      var rows = shopRowsForType(type);
      if (!rows.length) return null;
      var typeName = text(type.tabName);
      var shopNames = (type.shopList || []).map(function(shopId) {
        var shop = cfg.KnightsShopConfig && cfg.KnightsShopConfig[shopId];
        return shop ? text(shop.name) : "";
      });
      var currencyNames = (type.moneyType || []).map(function(id) {
        return itemName(Number(id));
      });
      return {
        id: Number(type.id),
        name: typeName,
        rows: rows,
        searchText: [typeName].concat(shopNames, currencyNames).join(" ")
      };
    }).filter(Boolean);
    var meritGroups = groups.filter(function(group) {
      return /功勋|军功|战功|荣耀|荣誉/.test(group.searchText);
    });
    var visibleGroups = meritGroups.length ? meritGroups : groups;
    if (!visibleGroups.length) {
      uiLog("没有读取到可购买的非付费商店", "warn");
      st.textContent = "没有读取到功勋商店商品";
      return;
    }
    var selectedGroup = visibleGroups[0];
    var running = false;
    var runToken = 0;
    var settingKey = "yd_merit_shop_settings_v1";
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(settingKey) || "{}"); } catch (e) {}
    var savedGroup = visibleGroups.find(function(group) {
      return Number(group.id) === Number(saved.shopType);
    });
    if (savedGroup) selectedGroup = savedGroup;
    var targetInputValue = Math.max(
      1,
      Math.min(1000000, Math.floor(Number(saved.target) || 1000000))
    );

    var box = document.createElement("div");
    box.id = "yd_merit_shop_panel";
    box.style.cssText =
      "position:fixed;top:44px;right:12px;z-index:2147483600;" +
      "width:min(660px,calc(100vw - 16px));max-height:calc(100vh - 56px);" +
      "overflow:auto;box-sizing:border-box;padding:12px;border:2px solid #d7b46a;" +
      "border-radius:12px;background:rgba(18,27,22,.99);color:#e8e1d0;" +
      "font:13px/1.4 sans-serif;box-shadow:0 10px 36px #000c";
    box.innerHTML =
      "<div id='ms_drag' style='display:flex;justify-content:space-between;" +
      "align-items:center;cursor:move;user-select:none;margin-bottom:8px'>" +
        "<b style='color:#ffe6a8;font-size:18px'>功勋商店自动购买</b>" +
        "<button id='ms_close' type='button' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<div style='color:#9fb3a7;font-size:11px;margin-bottom:8px'>" +
        "直接调用商店购买接口，不逐次弹出确认。每批最多 99999 个。" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:82px 1fr 100px 1fr;" +
      "gap:7px;align-items:center;padding:8px;border:1px solid #40584a;" +
      "border-radius:8px;background:#18261c;margin-bottom:8px'>" +
        "<span>商店</span><select id='ms_group' style='padding:6px;" +
        "background:#111a13;color:#f2ead4;border:1px solid #587064;border-radius:6px'>" +
        visibleGroups.map(function(group) {
          return "<option value='" + group.id + "'" +
            (group.id === selectedGroup.id ? " selected" : "") + ">" +
            escapeHtml(group.name || ("商店" + group.id)) + "</option>";
        }).join("") + "</select>" +
        "<span>每件目标</span><input id='ms_target' type='number' min='1' " +
        "max='10000000' step='99999' value='" + targetInputValue + "' " +
        "style='width:100%;padding:6px;box-sizing:border-box;background:#111a13;" +
        "color:#fff;border:1px solid #587064;border-radius:6px'>" +
      "</div>" +
      "<div style='display:flex;gap:8px;margin-bottom:8px'>" +
        "<button id='ms_select_all' type='button' style='flex:1'>全选</button>" +
        "<button id='ms_select_none' type='button' style='flex:1'>全不选</button>" +
      "</div>" +
      "<div id='ms_rows' style='max-height:45vh;overflow:auto;border:1px solid #40584a;" +
      "border-radius:8px;background:#131d16;padding:7px'></div>" +
      "<div id='ms_status' style='margin:8px 0;padding:7px;border:1px solid #354231;" +
      "border-radius:7px;background:#1b281d;color:#9fd8ff;min-height:40px'>就绪</div>" +
      "<div style='display:flex;gap:8px'>" +
        "<button id='ms_start' type='button' style='flex:1;padding:9px;" +
        "border:1px solid #8ecf9b;border-radius:8px;background:#28653e;" +
        "color:#eaffed;font-weight:bold'>开始自动购买</button>" +
        "<button id='ms_stop' type='button' style='flex:1;padding:9px;" +
        "border:1px solid #c87555;border-radius:8px;background:#4a251c;" +
        "color:#ffd2b7'>停止</button>" +
      "</div>";
    document.body.appendChild(box);
    var groupSelect = box.querySelector("#ms_group");
    var targetInput = box.querySelector("#ms_target");
    var rowsBox = box.querySelector("#ms_rows");
    var status = box.querySelector("#ms_status");
    var startButton = box.querySelector("#ms_start");
    var stopButton = box.querySelector("#ms_stop");

    function readTarget() {
      return Math.max(1, Math.min(10000000,
        Math.floor(Number(targetInput.value) || 1000000)));
    }
    function saveSettings() {
      try {
        localStorage.setItem(settingKey, JSON.stringify({
          shopType: Number(groupSelect.value),
          target: readTarget()
        }));
      } catch (e) {}
    }
    function selectedGroupValue() {
      return visibleGroups.find(function(group) {
        return Number(group.id) === Number(groupSelect.value);
      }) || visibleGroups[0];
    }
    function remainingLimit(row) {
      try { row.bought = Number(model.getBuyItemCount(row.goodsId)) || 0; }
      catch (e) {}
      if (row.limit < 0) return Infinity;
      return Math.max(0, row.limit - row.bought);
    }
    function renderRows() {
      var group = selectedGroupValue();
      rowsBox.innerHTML = group.rows.map(function(row) {
        var remaining = remainingLimit(row);
        var limitText = row.limit < 0
          ? "不限购"
          : "剩余 " + remaining.toLocaleString() + " / 上限 " +
            row.limit.toLocaleString();
        return "<label style='display:grid;grid-template-columns:20px 1fr auto;" +
          "gap:8px;align-items:center;padding:7px;margin-bottom:6px;" +
          "border:1px solid #3f5147;border-radius:7px;background:#1a2720'>" +
          "<input type='checkbox' class='ms-good-check' data-goods-id='" +
          row.goodsId + "' checked>" +
          "<span style='min-width:0'><b style='color:#ffe6a8'>" +
          escapeHtml(row.name) + "</b><br><small style='color:#93a39a'>" +
          escapeHtml(row.costs.map(function(cost) {
            return cost.name + "×" + cost.count;
          }).join(" + ")) + " · " + limitText + "</small></span>" +
          "<span style='text-align:right;color:#8fc6ff'>每批≤99999</span></label>";
      }).join("");
      saveSettings();
    }
    function selectedRows() {
      var group = selectedGroupValue();
      var ids = {};
      Array.prototype.forEach.call(
        rowsBox.querySelectorAll(".ms-good-check:checked"),
        function(input) { ids[Number(input.getAttribute("data-goods-id"))] = true; }
      );
      return group.rows.filter(function(row) { return ids[row.goodsId]; });
    }
    function sleep(ms) {
      return new Promise(function(resolve) {
        var end = Date.now() + ms;
        function check() {
          if (STOP.gift || !running || Date.now() >= end) resolve();
          else ydWorkerSetTimeout(check, 50);
        }
        check();
      });
    }
    function buyBatch(goodsId, count) {
      return new Promise(function(resolve, reject) {
        var timer = setTimeout(function() {
          reject(new Error("购买请求超时，结果未确认"));
        }, 20000);
        try {
          model.Rpc(10020, { index: goodsId, count: count },
            function(reply) { clearTimeout(timer); resolve(reply); },
            function(error) { clearTimeout(timer); reject(error); });
        } catch (e) {
          clearTimeout(timer);
          reject(e);
        }
      });
    }
    function affordableCount(row) {
      return row.costs.reduce(function(result, cost) {
        var balance = 0;
        try { balance = Number(model.getItemCountById(cost.id)) || 0; }
        catch (e) {}
        return Math.min(result, Math.floor(balance / cost.count));
      }, Infinity);
    }
    async function start() {
      if (!featureAllowed("meritShop")) return;
      if (running) return;
      var rows = selectedRows();
      if (!rows.length) {
        status.textContent = "请至少勾选一种商品";
        return;
      }
      running = true;
      STOP.gift = false;
      var token = ++runToken;
      var target = readTarget();
      var grandTotal = 0;
      var lastSkip = "";
      var lastError = "";
      saveSettings();
      startButton.textContent = "停止自动购买";
      startButton.style.background = "#752f29";
      startButton.style.borderColor = "#e07368";
      uiLog(
        "开始自动购买功勋商店：" + selectedGroupValue().name +
        "，每件目标 " + target + "，每批最多99999",
        "info"
      );
      for (var ri = 0; ri < rows.length && running &&
        !STOP.gift && token === runToken; ri++) {
        var row = rows[ri];
        var purchased = 0;
        while (running && !STOP.gift && token === runToken) {
          var remainLimit = remainingLimit(row);
          var remainTarget = Math.max(0, target - purchased);
          var affordable = affordableCount(row);
          var quantity = Math.min(99999, remainLimit, remainTarget, affordable);
          if (quantity <= 0) {
            status.textContent = row.name + "跳过：剩余限购 " +
              (remainLimit === Infinity ? "不限" : remainLimit) +
              "，余额可买 " + (affordable === Infinity ? "不限" : affordable) +
              "，目标剩余 " + remainTarget;
            lastSkip = status.textContent;
            uiLog(status.textContent, "warn");
            break;
          }
          status.textContent = "正在购买 " + row.name + "：本商品已买 " +
            purchased + " / " + target + "，本批 " + quantity;
          var reply = null;
          try {
            reply = await buyBatch(row.goodsId, quantity);
          } catch (e) {
            status.textContent = "购买停止：" + getErrorMessage(e);
            lastError = status.textContent;
            uiLog(status.textContent, "error");
            running = false;
            break;
          }
          if (!reply || Number(reply.result) !== 0) {
            var message = reply && (reply.message || reply.reason) ||
              JSON.stringify(reply || {});
            status.textContent = "商品 " + row.name + " 停止：" + message;
            uiLog(status.textContent, "warn");
            break;
          }
          try { model.recordGoodsId?.(row.goodsId, quantity); } catch (e) {}
          purchased += quantity;
          grandTotal += quantity;
          addUiMetric(
            "giftBuy",
            quantity,
            "功勋商店购买：" + row.name + "，累计 " + purchased,
            "success"
          );
          await sleep(90);
        }
      }
      if (token !== runToken) return;
      running = false;
      startButton.textContent = "开始自动购买";
      startButton.style.background = "#28653e";
      startButton.style.borderColor = "#8ecf9b";
      renderRows();
      if (STOP.gift) {
        status.textContent = "已停止，本次共购买 " + grandTotal;
      } else if (lastError) {
        status.textContent = lastError;
      } else if (!grandTotal && lastSkip) {
        status.textContent = "未购买：" + lastSkip;
      } else {
        status.textContent = "自动购买完成，本次共购买 " + grandTotal;
        uiLog(status.textContent, "success");
      }
    }
    groupSelect.addEventListener("change", function() {
      renderRows();
      status.textContent = "已切换：" + selectedGroupValue().name;
    });
    targetInput.addEventListener("change", saveSettings);
    box.querySelector("#ms_select_all").onclick = function() {
      Array.prototype.forEach.call(rowsBox.querySelectorAll(
        ".ms-good-check"
      ), function(input) { input.checked = true; });
    };
    box.querySelector("#ms_select_none").onclick = function() {
      Array.prototype.forEach.call(rowsBox.querySelectorAll(
        ".ms-good-check"
      ), function(input) { input.checked = false; });
    };
    startButton.onclick = function() {
      if (running) {
        runToken++;
        STOP.gift = true;
        running = false;
        status.textContent = "正在停止...";
        return;
      }
      start().catch(function(error) {
        running = false;
        STOP.gift = true;
        status.textContent = "自动购买异常：" + getErrorMessage(error);
        uiLog(status.textContent, "error");
      });
    };
    stopButton.onclick = function() {
      runToken++;
      STOP.gift = true;
      running = false;
      status.textContent = "已停止";
    };
    box.querySelector("#ms_close").onclick = function() {
      runToken++;
      STOP.gift = true;
      running = false;
      box.remove();
    };
    var drag = false, dragX = 0, dragY = 0;
    var dragHandle = box.querySelector("#ms_drag");
    dragHandle.addEventListener("mousedown", function(event) {
      if (event.target.closest("button")) return;
      var rect = box.getBoundingClientRect();
      drag = true;
      dragX = event.clientX - rect.left;
      dragY = event.clientY - rect.top;
    });
    document.addEventListener("mousemove", function(event) {
      if (!drag) return;
      box.style.left = Math.max(4, Math.min(
        window.innerWidth - box.offsetWidth - 4,
        event.clientX - dragX
      )) + "px";
      box.style.top = Math.max(4, Math.min(
        window.innerHeight - 60,
        event.clientY - dragY
      )) + "px";
      box.style.right = "auto";
    });
    document.addEventListener("mouseup", function() { drag = false; });
    renderRows();
  }

  // Game runs on HTTP. Hash the fixed-length ASCII challenge in a single SHA256 block.
  function giftDigest(path) {
    const w=new Int32Array(64), h=[], k=[];
    for(let p=2;k.length<64;p++){
      let prime=true;
      for(let d=2;d*d<=p;d++) if(p%d===0){prime=false;break;}
      if(prime){if(h.length<8)h.push(Math.sqrt(p)*4294967296|0); k.push(Math.cbrt(p)*4294967296|0);}
    }
    for(let i=0;i<=path.length;i++)w[i>>2]|=(i===path.length?128:path.charCodeAt(i))<<(24-8*(i%4));
    w[15]=path.length*8;
    const r=(a,b)=>(a>>>b)|(a<<(32-b));
    let [a,b,c,d,e,f,g,j]=h;
    for(let i=0;i<64;i++){
      if(i>=16){
        const x=w[i-15],y=w[i-2];
        w[i]=w[i-16]+(r(x,7)^r(x,18)^(x>>>3))+w[i-7]+(r(y,17)^r(y,19)^(y>>>10));
      }
      const u=j+(r(e,6)^r(e,11)^r(e,25))+((e&f)^(~e&g))+k[i]+w[i];
      const v=(r(a,2)^r(a,13)^r(a,22))+((a&b)^(a&c)^(b&c));
      j=g;g=f;f=e;e=d+u|0;d=c;c=b;b=a;a=u+v|0;
    }
    return [a,b,c,d,e,f,g,j].map((x,i)=>((x+h[i])>>>0).toString(16).padStart(8,"0")).join("");
  }
  async function giftAccess(){
    try{
      if(location.origin!=="http://yx.21-d.com:81"||!featureState("giftPanel").enabled||!serverAllowed())return false;
      const path="/check/"+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
      const res=await fetch("http://127.0.0.1:28761"+path,{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(2000)});
      if(!res.ok)return false;
      const sig=await res.text();
      if(!/^[a-f0-9]{512}$/.test(sig))return false;
      const n=BigInt("0xc629b0774d1e4472b74ea8a8f62810599ececd04a9abd3fcd24f041d8abb182a75ebd51fb2b3b5367c8600b2dfda99019e0cb5853a06b0ee1510a27a84fa1edcda8cdfae4a71a0552ee715805d3fa866d052e5cc82df44716f5d5baac7f18ee27c620cf5100c7e33cf8b6b903660b3e388b9cadbc40ece5f20a2dc79980a7bdee90cc6b604486cac20c174d89e3bc298fb472bde50dc9fd588bbdce6721659e4a42b5b746e3a24851f2e792b3b392bf2019ccb6041b962a22233b88a3e38193298b27f56b54d9bf532bd22be3c965715ce522dd2fed35f77e043f1cf875441b79446cf081b83380bbbeaa9f7cef7a1558f2654718d30c9ed2c9b84c92b9a6b63"),s=BigInt("0x"+sig);
      let t=s;
      for(let i=0;i<16;i++)t=t*t%n;
      return (t*s%n).toString(16)==="1"+"ff".repeat(202)+"003031300d060960864801650304020105000420"+giftDigest(path);
    }catch(_){return false;}
  }
  var giftReady=false,giftClosed=false,giftTimer;
  async function checkGiftEntry(){
    const ok=await giftAccess();
    if(giftClosed)return;
    if(!ok)document.querySelector("#yd_gift_panel #gp_close")?.click();
    if(giftReady!==ok){giftReady=ok;if(activeFeature<0)renderConsole();}
    if(ok)giftTimer=setTimeout(checkGiftEntry,30000);
  }
  async function openGiftPanel() {
    if(giftClosed||document.getElementById("yd_gift_panel")||!await giftAccess()||giftClosed||document.getElementById("yd_gift_panel"))return;

    if (!featureAllowed("giftPanel")) return;
    var g = window.GameGlobalYDXZ;
    if (!g) { alert("游戏未加载"); return; }
    var cfg = g.Config || {};
    var util = window.OpenBoxUtil;
    var shopNames = {
      41: "每日礼包",
      42: "战魂礼包",
      43: "群雄礼包",
      44: "魂卡礼包",
      45: "战宠礼包",
      46: "魔兽礼包",
      47: "秘宝礼包",
      48: "套装礼包",
      49: "幻铠礼包"
    };
    var rows = [];
    var running = false;

    function T(id) {
      try { return util.ConvertLanguageToText(id); } catch (e) { return id == null ? "" : String(id); }
    }
    function itemName(id) {
      var item = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
      return item ? T(item.name) : ("道具" + id);
    }
    function boughtCount(id, payId) {
      var model = g.OpenBoxModel;
      var a = 0, b = 0;
      try { a = Number(model.getBuyItemCount(id)) || 0; } catch (e) {}
      try { b = payId ? Number(model.getBuyItemCount(payId)) || 0 : 0; } catch (e) {}
      return Math.max(a, b);
    }
    function collectGifts() {
      var result = [];
      const seen=new Set();
      for (var shopId = 41; shopId <= 50; shopId++) {
        var shop = cfg.KnightsShopConfig && cfg.KnightsShopConfig[shopId];
        if(shopId===50)shop={goods:Object.keys(cfg.KnightsPackageConfig||{})};
        if (!shop || !Array.isArray(shop.goods)) continue;
        for (var i = 0; i < shop.goods.length; i++) {
          var id = Number(shop.goods[i]);
          var goods = cfg.KnightsShopGoodsConfig && cfg.KnightsShopGoodsConfig[id];
          var pack = cfg.KnightsPackageConfig && cfg.KnightsPackageConfig[id];
          if (!pack||seen.has(id))continue;
          seen.add(id);
          goods=goods||{};
          const day=Number(pack.OpenDay)||0;
          var pay = cfg.PayItemsConfig && cfg.PayItemsConfig[goods.payId];
          var bought = boughtCount(id, goods.payId);
          var limit = Number(goods.limit);
          if (!Number.isFinite(limit) || limit < 0) limit = 0;
          var remaining = Math.max(0, Math.min(99, limit - bought));
          var costId = goods.costId && goods.costId.length ? goods.costId[0] : 0;
          var costCount = goods.costCount && goods.costCount.length ? Number(goods.costCount[0]) || 0 : 0;
          var isPaid = !costCount && Number(goods.payId) > 0;
          var superDay = 0;
          try { superDay = Number(g.OpenBoxModel.getMonthCardSuperDay()) || 0; } catch (e) {}
          var canClaimFree = !isPaid && costCount <= 0 && superDay > 0;
          var name = pay && pay.nameCN ? String(pay.nameCN) : "";
          const payName=name;
          const titles=(pack.itemDesc||[]).map(T).filter(x=>typeof x==="string"&&x.trim()&&!/^\d+$/.test(x));
          const fullTitle=titles.find(x=>x.length<=36&&/礼包|礼盒|补给|特惠/.test(x)&&!/[<>\n]/.test(x));
          name=fullTitle||payName||titles[0];
          if (!name) name = "礼包 " + id;
          var rewards = [];
          for (var ri = 0; ri < (pack.item || []).length ; ri++) {
            rewards.push(itemName(pack.item[ri]) + "×" + (pack.count[ri] || 0));
          }
          var priceText = "免费/条件领取";
          if (isPaid) priceText = pay?.cash ? pay.cash+"券" : "价格未知";
          else if (costCount > 0) priceText = itemName(costId) + "×" + costCount;
          const category=shopNames[shopId]||(["秘境寻宝","海岛","千里独行","上古","降魔","家园","幻铠","魂卡","魔兽","战宠","群雄","秘宝","战魂","宝石","限时","成长","回归","自选"].find(k=>name.includes(k))||"其他活动");
          const cash=Number(pay?.cash)||0;
          const locked=day>(Number(window.GameServer?.serverOpenDay)||0);
          const view=shopId===50||locked||!limit||!g.OpenBoxModel?.info?.rechargeinfo||goods.switch===0||(isPaid?!cash:!costCount&&(!canClaimFree||!(g.OpenBoxModel?.getBoxOpenCount?.()>=100)));
          const state=view?"view":remaining?"ready":"sold";
          if(!goods.id)priceText="价格未知";
          result.push({
            category,cash,state,kind:isPaid?String(cash):costCount?"coin":"free",
            status:view?(locked?"开服第"+day+"天":"仅展示"):remaining?"剩余 "+remaining:"已售罄",
            search:[id,category,name,payName,...titles,...rewards,...(pack.item||[]),priceText].join(" ").toLowerCase(),
            id: id,
            shopId: shopId,
            
            name: name,
            rewards: rewards.join(" · "),
            priceText: priceText,
            isPaid: isPaid,
            payId: Number(goods.payId) || 0,
            costId: costId,
            costCount: costCount,
            bought: bought,
            limit: limit,
            remaining: remaining,
            canClaimFree: canClaimFree
          });
        }
      }
      return result;
    }

    var box = document.createElement("div");
    box.style.cssText = "position:fixed;top:34px;right:10px;z-index:1000001;background:#151d16;color:#e6e0cf;padding:10px;border:2px solid #d7b46a;border-radius:10px;font:12px/1.4 sans-serif;width:min(520px,calc(100vw - 20px));max-height:92vh;overflow:auto;box-shadow:0 8px 34px #000b";
    box.id="yd_gift_panel";
    box.style.width="min(630px,96vw)";
    box.style.boxSizing="border-box";
    box.innerHTML=`<style>
    #yd_gift_panel button,#yd_gift_panel select,#yd_gift_panel input{border:1px solid #485b4c;border-radius:7px;background:#202e25;color:#eee9d9;font:13px sans-serif;padding:7px;cursor:pointer}
    #yd_gift_panel button:hover,#yd_gift_panel button.on{background:#285946;border-color:#78cfa4;color:white}
    #yd_gift_panel input[type=checkbox]{width:18px;height:18px;accent-color:#49b78d}
    #yd_gift_panel .bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:7px 0}
    #yd_gift_panel label:has(:checked){background:#244536}
    #yd_gift_panel button:disabled{opacity:.5;cursor:default}
    </style>
    <div class="bar"><b style="font-size:18px;color:#ffe2a3;flex:1">礼包中心</b><button id="gp_refresh">刷新</button><button id="gp_close">关闭</button></div>
    <div id="gp_cat" class="bar"></div>
    <div class="bar"><input type="search" style="flex:1;min-width:135px;cursor:text" id="gp_search" placeholder="搜礼包、道具、编号，空格组合"><select id="gp_kind"><option value="">全部价格</option><option value="free">免费 / 条件</option><option value="coin">游戏货币</option></select><select id="gp_stock"><option value="">全部状态</option><option value="ready">可提交</option><option value="sold">已售罄</option><option value="view">仅展示</option></select></div>
    <div class="bar"><button id="gp_all">全选筛选结果</button><button id="gp_none">清空选择</button><span id="gp_count" style="color:#9cdebd"></span></div>
    <div style="color:#b5c3b8">更改筛选会清空选择。活动及特殊礼包仅供查询，开放情况以游戏为准。</div>
    <div id="gp_list" style="max-height:48vh;overflow:auto;margin:7px 0"></div>
    <div id="gp_st" style="color:#ffc782"></div>
    <button id="gp_buy" style="width:100%;background:#256348;padding:10px;font-weight:bold">购买所选</button>`;
    document.body.appendChild(box);
    const el=id=>box.querySelector("#gp_"+id);
    const listBox=el("list"),st=el("st");
    let category="";
    function selectedRows(){
      return Array.from(listBox.querySelectorAll("[data-gift]:checked:not(:disabled)"),input=>{
        const row=rows.find(x=>x.id===Number(input.dataset.gift));
        const qty=Number(input.parentNode.querySelector("[data-qty]").value);
        return {...row,qty};
      });
    }
    function summary(){
      const picked=selectedRows();
      el("count").textContent="显示 "+listBox.querySelectorAll("[data-gift]").length+" / "+rows.length+" · 已选 "+picked.length+" 种";
      el("buy").disabled=running||!picked.length;
    }
    function render(){
      const terms=el("search").value.trim().toLowerCase().split(/\s+/);
      const view=rows.filter(r=>(!category||category===r.category)&&(!el("kind").value||r.kind===el("kind").value)&&(!el("stock").value||r.state===el("stock").value)&&terms.every(t=>r.search.includes(t)));
      listBox.innerHTML=view.map(r=>{
        const disabled=r.state==="ready"?"":"disabled";
        return `<label style="display:flex;align-items:center;gap:7px;padding:9px 5px;border-bottom:1px solid #364538;cursor:pointer">
        <input type="checkbox" data-gift="${r.id}" ${disabled}>
        <span style="flex:1;min-width:0;overflow-wrap:anywhere"><b style="color:#ffe5ae;font-size:14px">${escapeHtml(r.name)}</b> <small>${escapeHtml(r.category)} · #${r.id}</small><br>
        <span style="color:#b6cbbf">${escapeHtml(r.rewards)}</span></span>
        <span style="text-align:right;color:#ffc680">${escapeHtml(r.priceText)}<br><span style="color:#9bc2d6">${escapeHtml(r.status)}</span></span>
        <input type="number" data-qty min="1" max="${r.remaining||1}" value="1" style="width:45px" ${disabled}></label>`;
      }).join("")||"<p>没有匹配的礼包</p>";
      listBox.scrollTop=0;summary();
    }
    function refresh(){
      rows=collectGifts();
      el("cat").replaceChildren();
      for(const c of ["",...new Set(rows.map(r=>r.category))]){
        const btn=document.createElement("button");
        btn.textContent=c||"全部";btn.className=c===category?"on":"";
        btn.onclick=()=>{if(!running){category=c;refresh();}};
        el("cat").appendChild(btn);
      }
      const prev=el("kind").value;
      el("kind").options.length=3;
      for(const n of [...new Set(rows.filter(r=>r.isPaid&&r.cash).map(r=>r.cash))].sort((a,b)=>a-b))el("kind").add(new Option(n+"券",String(n)));
      el("kind").value=prev;
      render();
    }
    el("search").oninput=el("kind").onchange=el("stock").onchange=render;
    listBox.onchange=summary;
    async function requireAccess(){
      if(!await giftAccess()||giftClosed||STOP.giftPanel||!box.isConnected||window.GameGlobalYDXZ!==g)throw Error("本机校验失效或操作已停止");
    }
    async function wait(ms) { return new Promise(function(resolve){ setTimeout(resolve, ms); }); }
    async function waitBought(row, before, timeoutMs) {
      var end = Date.now() + timeoutMs;
      while (Date.now() < end) {
        if (STOP.giftPanel||!box.isConnected) return false;
        await wait(500);
        if (boughtCount(row.id, row.payId) > before) return true;
      }
      return false;
    }
    async function buySelected() {
      if (!featureAllowed("giftPanel")) return;
      if (running) return;
      var chosen = selectedRows();
      if (!chosen.length) { st.textContent = "请先勾选要购买的礼包"; return; }

      if(chosen.some(r=>!Number.isInteger(r.qty)||r.qty<1||r.qty>r.remaining)){st.textContent="请检查购买份数，需为限购范围内的正整数";return;}
      var coinRows = chosen.filter(function(row){ return !row.isPaid && row.costCount > 0; });
      var paidRows = chosen.filter(function(row){ return row.isPaid; });
      var freeRows = chosen.filter(function(row){ return !row.isPaid && row.costCount <= 0 && row.canClaimFree; });
      var skippedRows = chosen.filter(function(row){ return !row.isPaid && row.costCount <= 0 && !row.canClaimFree; });
      var paidTotal = paidRows.reduce(function(sum, row) {
        return sum + (Number(g.Config.PayItemsConfig[row.payId] && g.Config.PayItemsConfig[row.payId].cash) || 0) * row.qty;
      }, 0);
      var message = "将购买 " + chosen.length + " 种礼包：\n" +
        "游戏货币礼包 " + coinRows.length + " 种\n" +
        "付费礼包 " + paidRows.length + " 种，合计 " + paidTotal + " 券" + "\n" +
        "可一键领取礼包 " + freeRows.length + " 种\n" +
        "需广告/特殊条件礼包 " + skippedRows.length + " 种（跳过）\n\n" +
        "可能直接扣除代金券。确定开始吗？";
      if (!window.confirm(message)) return;

      running = true;summary();
      STOP.giftPanel = false;
      var purchased = 0;
      try {
        await requireAccess();
        const fresh=collectGifts();
        if(chosen.some(r=>!fresh.some(x=>x.id===r.id&&x.state==="ready"&&x.remaining>=r.qty&&x.priceText===r.priceText&&x.payId===r.payId)))throw Error("库存或价格已变化，请刷新后重选");
        var batchRows = coinRows.concat(freeRows);
        if (batchRows.length) {
          st.textContent = "正在提交 " + batchRows.length + " 种礼包...";
          if (g.OpenBoxModel && typeof g.OpenBoxModel.sendBuyItemsRequest === "function") {
            g.OpenBoxModel.sendBuyItemsRequest(
              batchRows.map(function(row){ return row.id; }),
              batchRows.map(function(row){ return row.qty; })
            );
          } else {
            for (var ci = 0; ci < batchRows.length; ci++) {
              await requireAccess();g.OpenBoxModel.sendBuyItem(batchRows[ci].id, batchRows[ci].qty);
              await wait(700);
            }
          }
          await wait(1600);
          purchased += batchRows.length;
        }
        for (var pi = 0; pi < paidRows.length; pi++) {
          await requireAccess();var row = paidRows[pi];
          var recharge = g.RechargeModel;
          if (!recharge || typeof recharge.sendRecharge !== "function") {
            throw Error("付费接口未就绪："+row.name);
          }
          var before = boughtCount(row.id, row.payId); if(before+row.qty>row.limit)throw Error(row.name+" 剩余份数变化，请刷新");
          st.textContent = "付费礼包 " + (pi + 1) + "/" + paidRows.length + "：" + row.name +
            " ×" + row.qty + "，等待购买记录更新";
          recharge.sendRecharge(row.payId, row.qty);
          var ok = await waitBought(row, before, 60000);
          if (!ok) {
            refresh();st.textContent = STOP.giftPanel
              ? "批量购买已停止"
              : "未检测到支付完成，已暂停：" + row.name + "。剩余付费礼包未发起";
            return;
          }
          purchased++;
          refresh();
        }
        refresh();
        st.textContent = "已提交，请核对到账： " + purchased + " 种礼包" +
          (skippedRows.length ? "；跳过 " + skippedRows.length + " 个需广告/特殊条件礼包" : "");
      } catch (e) {
        st.textContent = "批量购买出错：" + (e && e.message || e);
      } finally {
        running = false;summary();
      }
    }

    box.querySelector("#gp_close").onclick = function(){ STOP.giftPanel = true; if (box.parentNode) box.parentNode.removeChild(box); };
    box.querySelector("#gp_refresh").onclick = function(){ if (!running) refresh(); };
    box.querySelector("#gp_all").onclick = function() {
      Array.prototype.forEach.call(listBox.querySelectorAll("input[data-gift]"), function(input) {
        if (!input.disabled) input.checked = true;
      });
      summary();st.textContent = "已选择 " + selectedRows().length + " 种可购买礼包";
    };
    box.querySelector("#gp_none").onclick = function() {
      Array.prototype.forEach.call(listBox.querySelectorAll("input[data-gift]"), function(input) { input.checked = false; });
      summary();st.textContent = "已取消全部选择";
    };
    box.querySelector("#gp_buy").onclick = function(){ if (__consoleAllowed()) buySelected(); };
    refresh();
  }

  function openSoulPanel(preferredUid) {
    if (!featureAllowed("soulRefine")) return;
    var existing = document.getElementById("yd_soul_panel");
    if (existing) {
      if (existing.dataset.busy) { alert("请先停止当前魂卡任务"); return; }
      existing.remove();
    }

  var g = window.GameGlobalYDXZ;
  if (!g) { alert("游戏未加载"); return; }
  var cfg = g.Config, model = g.SoulCardModel, util = window.OpenBoxUtil;
  function T(id){ try { return util.ConvertLanguageToText(id); } catch(e){ return id; } }
  function attrName(type){ var c = cfg.KnightsAttributeConfig[type]; return T(c && c.name); }
  function isTop(type, value, line){ try { return model.getIsTopAttrValue(type, value, line); } catch(e){ return false; } }
  function isRedOrTop(type, value, line){ return attrTierIndex(type, value, line) === 6; }
  function attrValueText(value){
    return (Number(value || 0) / 100).toFixed(2) + "%";
  }
  var ATTR_TIER_COLORS = [
    "#9aa7b2",
    "#39d778",
    "#3aa6ff",
    "#b45cff",
    "#ffdf32", "#ff881c", "#ff5049"
  ];

  function attrTierIndex(type, value, line){
    try {
      if (typeof model.getSoulCardAttrTierImage === "function") {
        var image = model.getSoulCardAttrTierImage(
          Number(type),
          Number(value),
          Number(line)
        );
        var matched = /dian([1-7])/.exec(String(image || ""));
        if (matched) return Number(matched[1]) - 1;
      }
    } catch (e) {}

    try {
      var table = cfg.SoulCardEntryColorConfig &&
        cfg.SoulCardEntryColorConfig[Number(type)];
      if (!table) return 0;
      var keys = Object.keys(table).map(Number).sort(function(a, b){
        return a - b;
      });
      if (!keys.length) return 0;
      var first = table[keys[0]], last = table[keys[keys.length - 1]];
      var min = Number(
        line === 0 ? first.min : line === 1 ? first.awakeMin : first.divineMin
      );
      var max = Number(
        line === 0 ? last.max : line === 1 ? last.awakeMax : last.divineMax
      );
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
        return 0;
      }
      var ratio = (Number(value) - min) / (max - min);
      var thresholds = cfg.SoulCardBaseConfig &&
        cfg.SoulCardBaseConfig.entryColor || [];
      for (var i = thresholds.length - 1; i >= 0; i--) {
        if (ratio >= Number(thresholds[i])) return i;
      }
    } catch (e) {}
    return 0;
  }

  function attrColor(type, value, line){
    return ATTR_TIER_COLORS[
      Math.max(0, Math.min(
        ATTR_TIER_COLORS.length - 1,
        attrTierIndex(type, value, line)
      ))
    ];
  }
  function attrHtml(attr, line){
    if (!attr) return "";
    var color = attrColor(attr.type, attr.value, line);
    return (
      "<span style='color:" + color + "'>●</span> " +
      "<span style='color:" + color + "'>" + attrName(attr.type) + "</span> " +
      "<span style='color:" + color + ";font-weight:bold'>" +
      attrValueText(attr.value) + "</span>"
    );
  }

  function soulAttrText(attrs, line){
    return (attrs || []).map(function(attr){
      return attrName(attr.type) + " " + attrValueText(attr.value) +
        (isTop(attr.type, attr.value, line) ? "★" : "");
    }).join(" · ") || "无";
  }

  function recordSoulRefineDetail(mode, card, round, extra){
    if (!card) return;
    pushBounded(UI_REFINE_DETAILS, {
      time: uiNow(),
      mode: mode,
      round: round,
      card: cur ? cur.name : String(card.id || ""),
      target: extra && extra.target || "",
      locks: extra && extra.locks || "",
      baseCurrent: soulAttrText(card.baseAttr, 0),
      baseWashed: soulAttrText(card.baseQuenchAttr, 0),
      awakeCurrent: soulAttrText(card.awakeAttr, 1),
      awakeWashed: soulAttrText(card.awakeQuenchAttr, 1),
      divineCurrent: soulAttrText(card.divineAttr, 2),
      divineWashed: soulAttrText(card.divineQuenchAttr, 2)
    });
  }

  function computeSoulRefineLocks(card, pendingBase, pendingAwake, baseTarget, awakeTarget, maxLock){
    var baseLock = [];
    var awakeLock = [];
    var awakeSource = pendingAwake && pendingAwake.length
      ? pendingAwake
      : (card.awakeAttr || []);
    var baseSource = pendingBase && pendingBase.length
      ? pendingBase
      : (card.baseAttr || []);
    var baseLocked = {};
    var awakeLocked = {};
    function remaining() {
      return Math.max(0, Number(maxLock || 0) - baseLock.length - awakeLock.length);
    }
    function addAwake(index) {
      if (!awakeLocked[index] && remaining() > 0) {
        awakeLocked[index] = true;
        awakeLock.push(index);
      }
    }
    function addBase(index) {
      if (!baseLocked[index] && remaining() > 0) {
        baseLocked[index] = true;
        baseLock.push(index);
      }
    }

    // 仅原生 dian7 是红色。觉醒未全部达标时不锁基础魂力。
    for (var i = 0; i < awakeSource.length; i++) {
      var awakeAttr = awakeSource[i];
      if (
        awakeAttr &&
        Number(awakeAttr.type) === awakeTarget &&
        isRedOrTop(awakeAttr.type, awakeAttr.value, 1)
      ) {
        addAwake(i);
      }
    }

    var awakeAllRed = awakeSource.length > 0 && awakeLock.length >= awakeSource.length;

    if (awakeAllRed || !awakeSource.length) {
      // 名额有限时保留品质最高的基础目标词条。
      baseSource.map(function(a,i){return {attr:a,index:i};})
        .filter(function(x){return x.attr && Number(x.attr.type)===baseTarget;})
        .sort(function(a,b){return Number(b.attr.value)-Number(a.attr.value);})
        .forEach(function(x){addBase(x.index);});
    }
    return { base: baseLock, awake: awakeLock };
  }

  function syncNativeSoulLocks(baseLocks, awakeLocks){
    var nativePanel = findOpenSoulNode(["SoulCardQuenchingPanelSkin"]);
    if (!nativePanel) return false;
    baseLocks = baseLocks || [];
    awakeLocks = awakeLocks || [];
    nativePanel.baseAttrLockPos = {};
    nativePanel.awakeAttrLosckPos = {};
    baseLocks.forEach(function(index){
      nativePanel.baseAttrLockPos[index] = true;
    });
    awakeLocks.forEach(function(index){
      nativePanel.awakeAttrLosckPos[index] = true;
    });
    nativePanel.lockAttrCount = baseLocks.length + awakeLocks.length;
    if (cur && cur.maxLock) nativePanel.maxLockAttrCount = cur.maxLock;
    try {
      if (typeof nativePanel.refreshUI === "function") {
        nativePanel.refreshUI(cur && cur.uid, false);
      } else if (typeof nativePanel.upDateInfoUI === "function") {
        nativePanel.upDateInfoUI();
      }
    } catch (e) {}
    return true;
  }

  function getEquippedCards(){
    var base = model._baseInfo, result = [];
    if (!base || !base.pages) return result;
    var pageKeys = Object.keys(base.pages);
    for (var ki = 0; ki < pageKeys.length; ki++) {
      var pageKey = pageKeys[ki], page = base.pages[pageKey], equips = page && page.equips;
      if (!equips) continue;
      var slotKeys = Object.keys(equips);
      for (var si = 0; si < slotKeys.length; si++) {
        var uid = equips[slotKeys[si]];
        if (!uid) continue;
        var card = model.getSoulCardByUid(uid);
        if (!card) continue;
        var c2 = cfg.SoulCardConfig[card.id];
        result.push({ page: Number(pageKey), uid: uid, id: card.id, name: T(c2 && c2.nameDesc), lv: card.lv || 0, star: card.starLv || 0 });
      }
    }
    return result;
  }
  preferredUid = preferredUid || findOpenSoulUid(["SoulCardEvolvePanelSkin", "SoulCardQuenchingPanelSkin"]);
  var equipped = getEquippedCards();
  if (preferredUid) {
    var prefCard = model.getSoulCardByUid(Number(preferredUid));
    if (prefCard && !equipped.some(function(x){ return Number(x.uid) === Number(preferredUid); })) {
      var pc2 = cfg.SoulCardConfig[prefCard.id];
      equipped.unshift({ page: 0, uid: prefCard.uid, id: prefCard.id, name: T(pc2 && pc2.nameDesc) + " [背包]", lv: prefCard.lv || 0, star: prefCard.starLv || 0 });
    }
  }
  if (!equipped.length) { alert("没有读到镶嵌的魂卡"); return; }
  var initialUid = preferredUid ? Number(preferredUid) : findOpenSoulUid(["SoulCardQuenchingPanelSkin"]);
  var autoLoadedCard = !!initialUid;
  if (!initialUid) initialUid = equipped[0].uid;

  var box = document.createElement("div");
  box.id = "yd_soul_panel";
  box.style.cssText = "position:fixed;top:40px;right:10px;z-index:999999;background:#1a2118;color:#e6e0cf;padding:10px;border:2px solid #d7b46a;border-radius:10px;font:12px/1.45 sans-serif;width:380px;max-height:88vh;overflow:auto;box-shadow:0 6px 30px #0008";
  if (!document.getElementById("yd_soul_panel_style")) {
    var soulStyle = document.createElement("style");
    soulStyle.id = "yd_soul_panel_style";
    soulStyle.textContent =
      "#yd_soul_panel .yd-soul-field{display:grid;grid-template-columns:82px minmax(0,1fr);" +
      "gap:8px;align-items:center;margin:6px 0;color:#d8d2c3}" +
      "#yd_soul_panel .yd-soul-select{width:100%;min-width:0;height:32px;box-sizing:border-box;" +
      "padding:5px 30px 5px 10px;border:1px solid #587064;border-radius:7px;" +
      "background-color:#1b2a25;background-image:" +
      "linear-gradient(45deg,transparent 50%,#d9c77a 50%)," +
      "linear-gradient(135deg,#d9c77a 50%,transparent 50%);" +
      "background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%;" +
      "background-size:5px 5px,5px 5px;background-repeat:no-repeat;" +
      "color:#f3ead2;font:13px sans-serif;outline:none;color-scheme:dark;" +
      "-webkit-appearance:none;appearance:none;box-shadow:inset 0 1px 0 #ffffff0d}" +
      "#yd_soul_panel .yd-soul-select:hover{border-color:#c8a95d;background-color:#24382f}" +
      "#yd_soul_panel .yd-soul-select:focus{border-color:#e0c06a;" +
      "box-shadow:0 0 0 2px #e0c06a33}" +
      "#yd_soul_panel .yd-soul-select option{background:#1b2118;color:#f3ead2}" +
      "#yd_soul_panel .yd-soul-select-compact{width:92px}" +
      "#yd_soul_panel button{min-height:34px;min-width:96px;padding:7px 16px;" +
      "border:1px solid #7d6a43;border-radius:8px;cursor:pointer;" +
      "background:linear-gradient(180deg,#4b3a1d,#2b2214);" +
      "color:#ffe6a8;font:bold 13px sans-serif;text-shadow:0 1px 2px #000;" +
      "box-shadow:inset 0 1px 0 #ffffff18,0 2px 5px #0008;transition:.12s}" +
      "#yd_soul_panel button:hover{filter:brightness(1.15);transform:translateY(-1px)}" +
      "#yd_soul_panel button:active{transform:translateY(1px);box-shadow:inset 0 2px 5px #0008}" +
      "#yd_soul_panel button:disabled{opacity:.45;cursor:not-allowed;transform:none}" +
      "#yd_soul_panel #sk_goBA,#yd_soul_panel #sk_goD{min-width:152px;" +
      "border-color:#7cf2a2;background:linear-gradient(180deg,#35d86f,#178743);" +
      "color:#fff;text-shadow:0 1px 2px #064c25}" +
      "#yd_soul_panel #sk_stop{border-color:#e18e7c;" +
      "background:linear-gradient(180deg,#7a3b30,#431f1a);color:#ffd6cb}" +
      "#yd_soul_panel #sk_close{border-color:#6c7467;" +
      "background:linear-gradient(180deg,#343b32,#20251f);color:#ddd8ca}";
    document.head.appendChild(soulStyle);
  }
  var groups = { 1: [], 2: [], 3: [] };
  equipped.forEach(function(c){
    var cfg2 = cfg.SoulCardConfig[c.id];
    var ct = cfg2 && cfg2.cardType;
    if (groups[ct]) groups[ct].push(c);
  });
  var cardOpts = "";
  [[1, "攻击"], [2, "防御"], [3, "特殊"]].forEach(function(g){
    if (!groups[g[0]].length) return;
    cardOpts += "<optgroup label='" + g[1] + "（" + groups[g[0]].length + "张）'>";
    groups[g[0]].forEach(function(c){
      cardOpts += "<option value='" + c.uid + "'>" + c.name + " +" + c.lv + " " + ("★".repeat(Math.min(c.star,8))) + " (" + c.uid + ")</option>";
    });
    cardOpts += "</optgroup>";
  });
  box.innerHTML =
    "<div id='sk_drag' style='cursor:move;user-select:none;color:#ffe6a8;font-size:16px;font-weight:bold;margin:-2px 0 6px;padding:2px 0'>魂卡洗练与淬炼</div>" +
    "<div class='yd-soul-field'><span>选择魂卡</span><select id='sk_card' class='yd-soul-select'>" + cardOpts + "</select></div>" +
    "<div id='sk_attrs' style='margin:4px 0;padding:5px;background:linear-gradient(180deg,rgba(24,43,58,.82),rgba(19,34,46,.9));border:1px solid rgba(154,187,211,.25);border-radius:7px'></div>" +
    "<div id='sk_evolve' style='margin:8px 0;display:flex;gap:6px;align-items:center'>" +
    "<label style='cursor:pointer;padding:6px;flex:1'><input type='checkbox' id='sk_all' style='accent-color:#38d49a;vertical-align:middle'> 全选未满</label>" +
    "<button id='sk_evolve_go' style='background:#20564b;border-color:#5cb89d'>淬炼所选</button></div>" +
    "<div id='sk_body'></div>" +
    "<div id='sk_st' style='margin:6px 0;color:#9fd8ff;min-height:32px'>就绪</div>" +
    "<button id='sk_stop'>停止</button> <button id='sk_close'>关闭</button>";
  document.body.appendChild(box);

  var body = box.querySelector("#sk_body");
  var attrBox = box.querySelector("#sk_attrs");
  var st = box.querySelector("#sk_st");
  var cardSel = box.querySelector("#sk_card");
  var running = false, cur = null;
  var refineLocks = { base: [], awake: [] };

  function slp(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function makeOptions(baseId){
    if (!baseId) return [];
    var vc = cfg.SoulCardEntryValueConfig[baseId];
    return (vc && vc.entryAttr || []).map(function(a){ return { type: a.id, name: attrName(a.id) }; });
  }
  function selHtml(label, opts){
    var s = "<div class='yd-soul-field'><span>" + label + "</span>" +
      "<select class='yd-soul-select'>";
    opts.forEach(function(o){ s += "<option value='" + o.type + "'>" + o.name + "</option>"; });
    return s + "</select></div>";
  }

  var selected = {}, mode = "", canEvolve = featureState("soulEvolve").enabled;
  var tools = box.querySelector("#sk_evolve"), all = box.querySelector("#sk_all"), go = box.querySelector("#sk_evolve_go");
  function updateSelection(){
    var inputs = attrBox.querySelectorAll("input[data-key]:not(:disabled)");
    var n = attrBox.querySelectorAll("input[data-key]:checked:not(:disabled)").length;
    all.checked = n > 0 && n === inputs.length;
    all.indeterminate = n > 0 && n < inputs.length;
    all.disabled = !inputs.length;
    go.disabled = !n;
    go.textContent = "淬炼所选（" + n + "）";
  }
  attrBox.onchange = function(e){
    if (!mode && e.target.dataset.key) { selected[e.target.dataset.key] = e.target.checked; updateSelection(); }
  };
  all.onchange = function(){
    attrBox.querySelectorAll("input[data-key]:not(:disabled)").forEach(function(input){
      selected[input.dataset.key] = input.checked = all.checked;
    });
    updateSelection();
  };
  async function startTask(kind, task){
    if (mode || !cur) return;
    mode = box.dataset.busy = kind;
    cardSel.disabled = true;
    body.querySelectorAll("button,select").forEach(function(el){el.disabled=true});
    try { renderAttrs(); await task(); }
    catch(e){ st.textContent = "已停止 · " + e.message; }
    finally {
      running = false;
      mode = "";
      delete box.dataset.busy;
      cardSel.disabled = false;
      body.querySelectorAll("button,select").forEach(function(el){el.disabled=false});
      renderAttrs();
    }
  }
  go.onclick = function(){return startTask("evolve",runSelected)};
  function cardRows(card){
    var cardCfg = cfg.SoulCardConfig[card.id];
    var groups2 = [
      { line: 0, prefix: "魂", attrs: card.baseAttr || [] },
      { line: 1, prefix: "觉", attrs: card.awakeAttr || [] },
      { line: 2, prefix: "天", attrs: card.divineAttr || [] }
    ];
    var rows = [];
    groups2.forEach(function(group){
      group.attrs.forEach(function(attr, index){
        var key = group.line + ":" + index;
        var max = Number(model.getEvolveMax(attr.type, cardCfg.quality, group.line)) || 0;
        var isMax = !!model.getEvolveAttrIsMax(attr.type, cardCfg.quality, attr.value, group.line);
        if (selected[key] === undefined) selected[key] = !isMax;
        rows.push({
          key: key, line: group.line, index: index, prefix: group.prefix,
          attr: attr, name: attrName(attr.type), max: max, isMax: isMax, selected: selected[key] !== false
        });
      });
    });
    return rows;
  }
  function costState(){
    var costs = cur && cur.qualityCfg && cur.qualityCfg.evolveCost;
    var missing = [];
    if (!costs || !costs.length) return { ok: false, missing: missing };
    for (var i = 0; i < costs.length; i++) {
      var need = Number(costs[i].count || 0);
      var have = Number(g.OpenBoxModel.getItemCountById(costs[i].id) || 0);
      if (have < need) missing.push({ id: costs[i].id, need: need, have: have });
    }
    return { ok: missing.length === 0, missing: missing };
  }

  function missingCostText(missing){
    if (!missing.length) return "材料配置缺失";
    return missing.map(function(item){
      return "道具" + item.id + " 需要" + item.need + "，现有" + item.have;
    }).join("；");
  }

  async function runSelected(){
    if (running || !cur || !__consoleAllowed()) return;
    if (!featureAllowed("soulEvolve")) return;
    if (!model.isOpenEvolve || !model.isOpenEvolve(cur.quality)) { st.textContent = "品质不足"; return; }
    var startCard = model.getSoulCardByUid(cur.uid);
    if (!startCard) { st.textContent = "读不到卡"; return; }
    if ((startCard.baseQuenchAttr || []).length || (startCard.awakeQuenchAttr || []).length || (startCard.divineQuenchAttr || []).length) {
      st.textContent = "请先处理洗练的保留/替换"; return;
    }
    var allRows = cardRows(startCard);
    var selectedRows = allRows.filter(function(row){ return row.selected; });
    var chosen = selectedRows.filter(function(row){ return !row.isMax; });
    if (!selectedRows.length) { st.textContent = "未选择任何词条"; return; }
    if (!chosen.length) { st.textContent = "所选词条均已满值，无需淬炼"; return; }
    var cost = costState();
    if (!cost.ok) {
      st.textContent = "淬炼材料不足，无法开始：" + missingCostText(cost.missing);
      return;
    }

    running = true;
    uiLog("魂卡淬炼开始", "info");
    var stopMessage = "";
    for (var ci = 0; ci < chosen.length && running; ci++) {
      var row = chosen[ci], guard = 0;
      while (running) {
        var card = model.getSoulCardByUid(cur.uid);
        if (!card) { st.textContent = "魂卡数据丢失"; running = false; break; }
        var attrs = row.line === 0 ? card.baseAttr : (row.line === 1 ? card.awakeAttr : card.divineAttr);
        var attr = attrs && attrs[row.index];
        if (!attr || attr.type !== row.attr.type) { st.textContent="词条已变化，停止淬炼"; running = false; break; }
        if (model.getEvolveAttrIsMax(attr.type, cur.quality, attr.value, row.line)) break;
        cost = costState();
        if (!cost.ok) {
          stopMessage = "淬炼材料不足，已停止：" + missingCostText(cost.missing);
          running = false;
          break;
        }
        var before = Number(attr.value) || 0;
        st.textContent = "正在淬炼 " + row.prefix + (row.index + 1) + " " + row.name + "，当前 " +
          attrValueText(before) + " / " + attrValueText(row.max);
        model.sendSoulCardEvolve(cur.uid, row.index, row.line);
        addUiMetric(
          "soulEvolve",
          1,
          UI_STATS.soulEvolve % 10 === 0
            ? "魂卡淬炼累计 " + UI_STATS.soulEvolve + " 次"
            : "",
          "info"
        );
        var updated = false;
        for (var wait = 0; running && wait < 24; wait++) {
          await slp(100);
          card = model.getSoulCardByUid(cur.uid);
          attrs = card && (row.line === 0 ? card.baseAttr : (row.line === 1 ? card.awakeAttr : card.divineAttr));
          attr = attrs && attrs[row.index];
          if (attr && Number(attr.value) !== before) { updated = true; break; }
        }
        renderAttrs();
        if (!running) return;
        if (!updated) { st.textContent = "淬炼没有响应，已停止"; running = false; break; }
        guard++;
        if (guard >= 1000) { st.textContent = "单条达到1000次上限，停止"; running = false; break; }
        await slp(90);
      }
    }
    if (!running && !stopMessage) return;
    running = false;
    renderAttrs();
    st.textContent = stopMessage || "所选词条已全部淬炼满值";
    renderStopSummary("魂卡淬炼结束");
  }
  var COL = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 3px;box-sizing:border-box";
  function cell(txt, color){ return "<div style='" + COL + ";width:168px;color:" + color + "'>" + txt + "</div>"; }
  function renderAttrs(){
    if (!cur) return;
    var c = model.getSoulCardByUid(cur.uid);
    if (!c) { attrBox.textContent = "读不到卡"; return; }
    var showChecks = canEvolve && !mode;
    tools.style.display = showChecks ? "flex" : "none";
    var rows = {};
    if (showChecks) cardRows(c).forEach(function(row){rows[row.key]=row});
    function block(name, curArr, newArr, li, lockIndexes){
      curArr = curArr || []; newArr = newArr || [];
      lockIndexes = lockIndexes || [];
      if (!curArr.length && !newArr.length) return "";
      var html =
        "<div style='margin-top:7px'>" +
          "<div style='display:flex;align-items:center;gap:7px;margin:0 3px 4px;color:#fff;font-weight:bold;text-shadow:0 1px 2px #000'>" +
            "<span style='flex:1;height:1px;background:linear-gradient(90deg,transparent,#8ea6c9)'></span>" +
            "<span style='white-space:nowrap'>" + name + "</span>" +
            "<span style='flex:1;height:1px;background:linear-gradient(90deg,#8ea6c9,transparent)'></span>" +
          "</div>" +
          "<div style='padding:3px 5px;background:rgba(31,48,60,.72);border:1px solid rgba(154,187,211,.22);border-radius:7px'>";
      var n = Math.max(curArr.length, newArr.length);
      for (var i = 0; i < n; i++) {
        var a = curArr[i], b = newArr[i];
        var lockMark = a && lockIndexes.indexOf(i) >= 0
          ? "<span style='color:#d7e3e9;text-shadow:0 0 2px #000'>🔒</span>"
          : "";
        var row = rows[li+":"+i];
        if (row) lockMark = row.isMax ? "<span title='已满值' style='color:#e9c573'>满</span>" :
          "<input type='checkbox' aria-label='淬炼"+name+"第"+(i+1)+"条' data-key='"+row.key+"' style='width:16px;height:16px;margin:0;cursor:pointer;accent-color:#38d49a' "+(row.selected?"checked":"")+">";
        html +=
          "<div style='display:grid;grid-template-columns:20px 1fr 20px 1fr;gap:4px;align-items:center;min-height:21px;border-bottom:1px solid rgba(154,187,211,.12)'>" +
            "<div style='text-align:center'>" + lockMark + "</div>" +
            "<div style='min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" +
              (a ? attrHtml(a, li) : "") + "</div>" +
            "<div style='color:#35f08b;font-weight:bold;text-align:center'>" +
              (a || b ? "➜" : "") + "</div>" +
            "<div style='min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" +
              (b ? attrHtml(b, li) : "") + "</div>" +
          "</div>";
      }
      return html + "</div></div>";
    }
    var html = block("魂力", c.baseAttr, c.baseQuenchAttr, 0, refineLocks.base)
      + block("觉醒魂力", c.awakeAttr, c.awakeQuenchAttr, 1, refineLocks.awake)
      + block("天赐", c.divineAttr, c.divineQuenchAttr, 2, []);
    attrBox.innerHTML = html || "（无属性）";
    if (showChecks) updateSelection();
  }

  function loadCard(uid, autoLoaded){
    var card = model.getSoulCardByUid(uid);
    if (!card) { st.textContent = "读不到卡"; return; }
    var cardCfg = cfg.SoulCardConfig[card.id];
    var entry = cfg.SoulCardEntryConfig[card.id] || {};
    var qc = cfg.SoulCardQualityConfig[cardCfg.quality] || {};
    refineLocks.base = [];
    refineLocks.awake = [];
    syncNativeSoulLocks([], []);
    selected = {};
    cur = { quality: cardCfg.quality, qualityCfg: qc, uid: uid, id: card.id, name: T(cardCfg.nameDesc), maxLock: Number(qc.entryLockCountLimit) || 0,
      hasDivine: !!entry.divineEntryBase,
      baseOpts: makeOptions(entry.normalEntryBase), awakeOpts: makeOptions(entry.awakeEntryBase), divineOpts: makeOptions(entry.divineEntryBase) };
    cardSel.value = String(uid);
    var html = "<div style='color:#9fc6a0;font-size:11px'>锁定上限：" + cur.maxLock + "（先锁觉醒红色目标，觉醒全部达标后才锁魂力目标）</div>" +
      "<div style='color:#ffd27a'>— 魂力 + 觉醒 —</div>" +
      selHtml("魂力目标", cur.baseOpts) + selHtml("觉醒目标", cur.awakeOpts) +
      "<button id='sk_goBA'>开始洗 魂力+觉醒</button>";
    if (cur.hasDivine) {
      html += "<div style='margin-top:5px;color:#ffd27a'>— 天赐（无锁定，达到最少条数就替换） —</div>" +
        selHtml("天赐目标", cur.divineOpts) +
      "<div class='yd-soul-field'><span>最少条数</span><select id='sk_divmin' class='yd-soul-select yd-soul-select-compact'>" +
        "<option value='1'>1条</option><option value='2'>2条</option><option value='3' selected>3条</option></select></div>" +
        "<button id='sk_goD'>开始洗 天赐</button>";
    }
    body.innerHTML = html;
    if (cur.hasDivine) {
      var divineTarget = body.querySelectorAll("select")[2];
      var emptyTarget = document.createElement("option");
      emptyTarget.value = "";
      emptyTarget.textContent = "空（任意相同属性）";
      divineTarget.insertBefore(emptyTarget, divineTarget.firstChild);
    }
    body.querySelector("#sk_goBA").onclick = function(){return startTask("wash",runBaseAwake)};
    if (cur.hasDivine) body.querySelector("#sk_goD").onclick = function(){return startTask("wash",runDivine)};
    renderAttrs();
    st.textContent = (autoLoaded ? "已自动带入当前打开的魂卡：" : "已选择魂卡：") + cur.name + " (uid=" + uid + ")";
  }

  function normalizeCosts(value){
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.reduce(function(all, item){
        return all.concat(normalizeCosts(item));
      }, []);
    }
    if (typeof value === "object") {
      var id = Number(value.id || value.costId) || 0;
      var count = Number(value.count || value.costCount) || 0;
      return id > 0 && count > 0 ? [{ id: id, count: count }] : [];
    }
    return [];
  }

  function soulQualityConfig(){
    var cardCfg = cur && cfg.SoulCardConfig[cur.id];
    return cardCfg && cfg.SoulCardQualityConfig[cardCfg.quality] || {};
  }

  function quenchCosts(divine, lockCount){
    var quality = soulQualityConfig();
    if (divine) return normalizeCosts(quality.divineRemodelCost);
    var costs = [{
      id: Number(cfg.SoulCardBaseConfig.remodelCostMaterial) || 0,
      count: Number(quality.remodelCost) || 0
    }];
    if (lockCount > 0) {
      costs = costs.concat(normalizeCosts(
        quality.entryLockCost && quality.entryLockCost[lockCount - 1]
      ));
    }
    return costs.filter(function(cost){ return cost.id > 0 && cost.count > 0; });
  }

  function missingQuenchCosts(costs){
    return costs.filter(function(cost){
      return (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0) < cost.count;
    });
  }

  function missingQuenchText(costs){
    if (!costs.length) return "材料配置缺失";
    return costs.map(function(cost){
      return "道具" + cost.id + " 需要" + cost.count + "，现有" +
        (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0);
    }).join("；");
  }

  function materialSnapshot(costs){
    var snapshot = {};
    costs.forEach(function(cost){
      snapshot[cost.id] =
        (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0);
    });
    return snapshot;
  }

  function materialConsumed(before, costs){
    return costs.some(function(cost){
      return (Number(g.OpenBoxModel.getItemCountById(cost.id)) || 0) <
        (Number(before[cost.id]) || 0);
    });
  }

  async function waitForMaterialConsumed(before, costs, timeoutMs){
    var end = Date.now() + (timeoutMs || 2000);
    while (Date.now() < end) {
      if (materialConsumed(before, costs)) return true;
      await slp(100);
    }
    return materialConsumed(before, costs);
  }

  async function runBaseAwake(){
    if (running || !cur) return;
    if (!featureAllowed("soulRefine")) return;
    running = true;
    var sels = body.querySelectorAll("select");
    var tb = Number(sels[0].value), ta = Number(sels[1].value);
    var baseLock = [], awakeLock = [], rounds = 0;
    uiLog("魂卡魂力/觉醒洗练开始", "info");
    while (running) {
      var c = model.getSoulCardByUid(cur.uid);
      var bq = c.baseQuenchAttr || [], aq = c.awakeQuenchAttr || [];
      var awakeTotal = (c.awakeAttr || []).length;
      if (bq.length || aq.length) {
        if (!running) break;
        model.sendSoulCardQuenchSelect(cur.uid, 0, false);
        for (var sync=0;running && sync<60;sync++) {
          await slp(100);
          c=model.getSoulCardByUid(cur.uid);
          if(c && !(c.baseQuenchAttr||[]).length && !(c.awakeQuenchAttr||[]).length) break;
        }
        if(!running) break;
        if(sync===60){st.textContent="替换结果未同步，已暂停洗练";running=false;break;}
      }
      var baseArr = c.baseAttr || [], awakeArr = c.awakeAttr || [];
      var baseRight = baseArr.filter(function(a){ return Number(a.type) === tb; }).length;
      var awakeRedRight = awakeArr.filter(function(a){ return Number(a.type) === ta && isRedOrTop(a.type, a.value, 1); }).length;
      renderAttrs();
      if (baseRight === baseArr.length && awakeRedRight === awakeArr.length) {
        refineLocks.base = [];
        refineLocks.awake = [];
        syncNativeSoulLocks([], []);
        renderAttrs();
        st.innerHTML = cur.name + " 魂力+觉醒(下面全红) 完成！共 " + rounds + " 次";
        running = false; break;
      }
      var locks = computeSoulRefineLocks(c, [], [], tb, ta, cur.maxLock);
      baseLock = locks.base;
      awakeLock = locks.awake;
      refineLocks.base = baseLock.slice();
      refineLocks.awake = awakeLock.slice();
      syncNativeSoulLocks(baseLock, awakeLock);
      renderAttrs();
      var costs = quenchCosts(false, baseLock.length + awakeLock.length);
      var missing = missingQuenchCosts(costs);
      if (missing.length) {
        st.textContent = "洗练材料不足，已停止：" + missingQuenchText(missing);
        uiLog(
          "魂卡洗练材料不足，已停止：" + missingQuenchText(missing),
          "error",
          "error"
        );
        running = false;
        break;
      }
      var beforeMaterials = materialSnapshot(costs);
      model.sendSoulCardQuench(cur.uid, false, baseLock.slice(), awakeLock.slice(), false);
      if (!(await waitForMaterialConsumed(beforeMaterials, costs, 2200))) {
        st.textContent = "洗练未扣除材料或请求失败，已停止";
        uiLog(
          "魂卡洗练请求未成功，未扣除材料，已停止",
          "error",
          "error"
        );
        running = false;
        break;
      }
      await slp(100);
      var afterCard = model.getSoulCardByUid(cur.uid);
      recordSoulRefineDetail(
        "魂力+觉醒",
        afterCard,
        rounds + 1,
        {
          target: attrName(tb) + " / " + attrName(ta),
          locks: "魂力" + baseLock.length + " · 觉醒" + awakeLock.length
        }
      );
      rounds++;
      addUiMetric(
        "soulRefine",
        1,
        UI_STATS.soulRefine % 10 === 0
          ? "魂卡洗练累计 " + UI_STATS.soulRefine + " 次"
          : "",
        "info"
      );
      st.textContent = cur.name + " 第" + rounds + "次 | 下面红 " + awakeRedRight + "/" + awakeTotal + " · 锁 觉" + awakeLock.length + " 魂" + baseLock.length + " | 上面类型对 " + baseRight + "/" + baseArr.length;
      renderAttrs();
      if (rounds >= 8000) { st.textContent = "达到8000次，停止"; running = false; break; }
    }
    renderStopSummary("魂卡魂力/觉醒结束");
  }

  async function runDivine(){
    if (running || !cur || !cur.hasDivine) return;
    if (!featureAllowed("soulRefine")) return;
    running = true;
    var divSel = body.querySelector("#sk_divmin");
    var minCount = divSel ? Number(divSel.value) : 3;
    var targetValue = body.querySelectorAll("select")[2].value;
    var td = targetValue === "" ? null : Number(targetValue);
    var targetLabel = td === null ? "任意相同属性" : attrName(td);
    var rounds = 0;
    refineLocks.base = [];
    refineLocks.awake = [];
    syncNativeSoulLocks([], []);
    uiLog("魂卡天赐洗练开始", "info");
    while (running) {
      var costs = quenchCosts(true, 0);
      var missing = missingQuenchCosts(costs);
      if (missing.length) {
        st.textContent = "天赐洗练材料不足，已停止：" + missingQuenchText(missing);
        uiLog(
          "魂卡天赐洗练材料不足，已停止：" + missingQuenchText(missing),
          "error",
          "error"
        );
        running = false;
        break;
      }
      var beforeMaterials = materialSnapshot(costs);
      model.sendSoulCardDivine(cur.uid);
      if (!(await waitForMaterialConsumed(beforeMaterials, costs, 2200))) {
        st.textContent = "天赐洗练未扣除材料或请求失败，已停止";
        uiLog(
          "魂卡天赐洗练请求未成功，未扣除材料，已停止",
          "error",
          "error"
        );
        running = false;
        break;
      }
      await slp(100);
      var c = model.getSoulCardByUid(cur.uid);
      recordSoulRefineDetail(
        "天赐",
        c,
        rounds + 1,
        {
          target: targetLabel + " ≥" + minCount,
          locks: "无锁定"
        }
      );
      var dq = c.divineQuenchAttr || [];
      var counts = {};
      dq.forEach(function (attr) {
        counts[attr.type] = (counts[attr.type] || 0) + 1;
      });
      var okCount = td === null ? Object.keys(counts).reduce(function (max, type) {
        return Math.max(max, counts[type]);
      }, 0) : (counts[td] || 0);
      renderAttrs();
      if (okCount >= minCount) {
        model.sendSoulCardDivineSelect(cur.uid, 0);
        await slp(200);
        renderAttrs();
        st.innerHTML = cur.name + " 天赐 达成！（" + targetLabel + " " + okCount + "/" + dq.length + "，要求≥" + minCount + "）共 " + rounds + " 次";
        running = false; break;
      } else {
        model.sendSoulCardDivineSelect(cur.uid, -1);
      }
      rounds++;
      addUiMetric(
        "soulRefine",
        1,
        UI_STATS.soulRefine % 10 === 0
          ? "魂卡天赐洗练累计 " + UI_STATS.soulRefine + " 次"
          : "",
        "info"
      );
      st.textContent = cur.name + " 天赐 第" + rounds + "次 | " + targetLabel + " " + okCount + "/" + dq.length + "（需≥" + minCount + "，不判断颜色）";
      await slp(300);
      if (rounds >= 20000) { st.textContent = "达到20000次，停止"; running = false; break; }
    }
    renderStopSummary("魂卡天赐洗练结束");
  }

  cardSel.onchange = function(){ if (running) { st.textContent = "运行中不能换卡"; return; } loadCard(Number(cardSel.value)); };
  box.querySelector("#sk_stop").onclick = function(){ running = false; st.textContent = "已停止"; renderStopSummary(mode==="evolve"?"魂卡淬炼停止":"魂卡洗练停止"); };
  box.querySelector("#sk_close").onclick = function(){ running = false; if (box.parentNode) box.parentNode.removeChild(box); };

  var skDragHeader = box.querySelector("#sk_drag");
  var skDragging = false, skDragX = 0, skDragY = 0;
  function skMoveBox(e){
    if (!skDragging) return;
    var point = e.touches ? e.touches[0] : e;
    var width = box.offsetWidth || 380;
    box.style.left = Math.max(
      6,
      Math.min(window.innerWidth - width - 6, point.clientX - skDragX)
    ) + "px";
    box.style.top = Math.max(
      6,
      Math.min(window.innerHeight - 60, point.clientY - skDragY)
    ) + "px";
    box.style.right = "auto";
    if (e.cancelable) e.preventDefault();
  }
  function skEndDrag(){
    skDragging = false;
    document.removeEventListener("mousemove", skMoveBox);
    document.removeEventListener("mouseup", skEndDrag);
    document.removeEventListener("touchmove", skMoveBox);
    document.removeEventListener("touchend", skEndDrag);
  }
  function skBeginDrag(e){
    var point = e.touches ? e.touches[0] : e;
    var rect = box.getBoundingClientRect();
    skDragging = true;
    skDragX = point.clientX - rect.left;
    skDragY = point.clientY - rect.top;
    document.addEventListener("mousemove", skMoveBox);
    document.addEventListener("mouseup", skEndDrag);
    document.addEventListener("touchmove", skMoveBox, { passive: false });
    document.addEventListener("touchend", skEndDrag);
    if (e.cancelable) e.preventDefault();
  }
  skDragHeader.addEventListener("mousedown", skBeginDrag);
  skDragHeader.addEventListener("touchstart", skBeginDrag, { passive: false });

  loadCard(initialUid, autoLoadedCard);
  console.log("[魂卡洗练] 镶嵌卡数量=" + equipped.length);

  }
  var box = document.createElement("div");
  box.id = "yd_console_box";
  box.style.cssText = "position:fixed;top:46px;right:12px;z-index:999998;background:#151d16;color:#e6e0cf;padding:11px;border:2px solid #d7b46a;border-radius:12px;font:13px/1.4 sans-serif;width:304px;max-height:90vh;overflow:auto;box-shadow:0 8px 34px #000b";
  box.innerHTML =
    "<div id='yd_drag' style='display:flex;align-items:flex-start;cursor:move;user-select:none;margin:-3px -3px 7px;padding:3px;color:#ffe6a8'>" +
      "<div style='flex:1'>" +
        "<div style='font-size:17px;font-weight:bold'>跃动控制台</div>" +
        "<div id='yd_version_line' style='font-size:9px;line-height:1.45;color:#9b9f91'>版本读取中...</div>" +
      "</div>" +
      "<div style='display:flex;gap:5px;align-items:center'>" +
        "<button id='yd_console_min' type='button' title='最小化' style='height:28px;padding:0 8px;border:1px solid #6b715f;border-radius:7px;background:#282d25;color:#e8d9a8;font-size:12px;cursor:pointer'>最小化</button>" +
        "<button id='yd_settings_toggle' type='button' title='设置' style='width:30px;height:28px;padding:0;border:1px solid #6b715f;border-radius:7px;background:#282d25;color:#e8d9a8;font-size:18px;line-height:24px;cursor:pointer'>⚙</button>" +
      "</div>" +
    "</div>" +
    "<div id='yd_settings_panel' style='display:none;position:absolute;right:8px;top:47px;width:226px;padding:10px;border:1px solid #7d6a43;border-radius:10px;background:#151d16;box-shadow:0 8px 26px #000d;z-index:20;box-sizing:border-box'>" +
      "<div style='color:#ffe6a8;font-weight:bold;margin-bottom:7px'>日志与记录设置</div>" +
      "<div id='yd_log_filters' style='display:flex;gap:10px;align-items:center;margin-bottom:8px;color:#c8c5b8;font-size:11px'>" +
        "<span style='color:#788575'>日志：</span>" +
        "<label><input type='checkbox' data-log-type='normal'> 正常</label>" +
        "<label><input type='checkbox' data-log-type='rateLimit'> 限频</label>" +
        "<label><input type='checkbox' data-log-type='error'> 报错</label>" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:1fr 1fr;gap:6px'>" +
        "<button id='yd_open_report' type='button' style='padding:6px;border:1px solid #5f816d;border-radius:7px;background:#20352a;color:#b8f0c9;font-size:11px'>打开HTML</button>" +
        "<button id='yd_download_report' type='button' style='padding:6px;border:1px solid #6b715f;border-radius:7px;background:#282d25;color:#d8d2c3;font-size:11px'>下载HTML</button>" +
      "</div>" +
      "<div style='margin-top:6px;color:#788575;font-size:9px'>记录仅保存在当前页面内存；导出时才生成HTML文件。</div>" +
      "<button id='yd_settings_close' type='button' style='width:100%;margin-top:8px;padding:5px;border:1px solid #465141;border-radius:6px;background:#222c21;color:#c8c5b8;font-size:11px'>关闭设置</button>" +
    "</div>" +
    "<div id='yd_priority_panel' style='display:none;position:absolute;left:8px;right:8px;top:54px;padding:10px;border:1px solid #7d6a43;border-radius:10px;background:#151d16;box-shadow:0 8px 26px #000d;z-index:21;box-sizing:border-box'>" +
      "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:7px'>" +
        "<span style='color:#ffe6a8;font-weight:bold'>装备属性优先级</span>" +
        "<button id='yd_priority_close' type='button' style='padding:3px 8px;border:1px solid #6b715f;border-radius:5px;background:#282d25;color:#d8d2c3'>关闭</button>" +
      "</div>" +
      "<div style='color:#9b9f91;font-size:10px;margin-bottom:7px'>上移/下移只交换相邻两项，数字越小优先级越高。</div>" +
      "<div id='yd_priority_rows'></div>" +
    "</div>" +
    "<div id='yd_st' style='margin:5px 0 8px;padding:6px 8px;border:1px solid #354231;border-radius:7px;background:#1e281d;color:#9fd8ff;min-height:30px;box-sizing:border-box'>就绪（可并行；普通/黄金骰子互斥）</div>" +
    "<div id='yd_content'></div>" +
    "<div id='yd_stats' style='margin-top:8px;padding:7px 8px;border:1px solid #354231;border-radius:7px;background:#172018;color:#e6e0cf'></div>" +
    "<div id='yd_log' style='margin-top:7px;padding:4px 8px;border:1px solid #354231;border-radius:7px;background:#111811;max-height:112px;overflow:auto'></div>" +
    "<div style='display:flex;gap:6px;margin-top:8px'>" +
      "<button id='yd_stop' style='flex:1;padding:7px 3px;border:1px solid #c87555;border-radius:7px;background:#4a251c;color:#ffd2b7;font-weight:bold'>全部停止</button>" +
      "<button id='yd_close' style='flex:1;padding:7px 3px;border:1px solid #6b715f;border-radius:7px;background:#282d25;color:#c8c5b8'>关闭面板</button>" +
    "</div>";
  document.body.appendChild(box);
  var st = box.querySelector("#yd_st");
  var content = box.querySelector("#yd_content");
  var versionLine = box.querySelector("#yd_version_line");
  var settingsToggle = box.querySelector("#yd_settings_toggle");
  var settingsPanel = box.querySelector("#yd_settings_panel");
  var priorityPanel = box.querySelector("#yd_priority_panel");
  var priorityRows = box.querySelector("#yd_priority_rows");
  function currentVersionSummary() {
    var control = featureControl();
    var buildTime = window.__YD_RUNTIME_BUILD__ || "未知";
    var controlVersion = control && control.controlVersion ||
      window.__YD_CONTROL_VERSION__ || "旧缓存";
    var source = String(window.__YD_CONTROL_SOURCE__ || "");
    var sourceLabel = source.indexOf("ghfast.top") >= 0 ? "ghfast" :
      source.indexOf("githack") >= 0 ? "githack" :
      source.indexOf("raw.githubusercontent.com") >= 0 ? "GitHub raw" :
      source.indexOf("jsdelivr") >= 0 ? "jsDelivr" : "未知";
    var serverId = currentServerCompareId();
    return "运行包：" + buildTime +
      " · 配置：" + controlVersion +
      " · 来源：" + sourceLabel +
      " · 区服：" + (serverId ? serverId + "区" : "未读取");
  }
  function updateVersionLine() {
    versionLine.textContent = currentVersionSummary();
  }
  versionLine.setAttribute("data-control-version",
    String(featureControl() && featureControl().controlVersion || 0));
  versionLine.setAttribute("data-runtime-build",
    String(window.__YD_RUNTIME_BUILD__ || ""));
  updateVersionLine();
  var versionTimer=setInterval(updateVersionLine, 1000);
  function setSettingsVisible(visible) {
    settingsPanel.style.display = visible ? "block" : "none";
  }
  settingsToggle.onclick = function (event) {
    event.stopPropagation();
    setPriorityPanelVisible(false);
    setSettingsVisible(settingsPanel.style.display !== "block");
  };
  settingsToggle.addEventListener("mousedown", function (event) {
    event.stopPropagation();
  });
  settingsToggle.addEventListener("touchstart", function (event) {
    event.stopPropagation();
  }, { passive: true });
  box.querySelector("#yd_settings_close").onclick = function () {
    setSettingsVisible(false);
  };
  function setPriorityPanelVisible(visible) {
    priorityPanel.style.display = visible ? "block" : "none";
  }
  function renderPriorityPanel() {
    priorityRows.innerHTML = CHEST_BASE_PRIORITY.map(function(type, index) {
      var attr = chestPriorityAttr(type);
      return (
        "<div style='display:grid;grid-template-columns:24px 1fr 34px 34px;gap:5px;" +
        "align-items:center;margin:4px 0;padding:5px;border:1px solid #465141;" +
        "border-radius:6px;background:#1b251a'>" +
        "<span style='color:#ffd67d;font-weight:bold;text-align:center'>" +
        (index + 1) + "</span>" +
        "<span style='color:#f0e8d3;font-weight:bold'>" + attr.label + "</span>" +
        "<button type='button' data-priority-move='-1' data-priority-slot='" + index +
        "' " + (index === 0 ? "disabled" : "") +
        " style='padding:3px;border:1px solid #586353;border-radius:5px;" +
        "background:#2b3428;color:#d8d2c3'>↑</button>" +
        "<button type='button' data-priority-move='1' data-priority-slot='" + index +
        "' " + (index === CHEST_BASE_PRIORITY.length - 1 ? "disabled" : "") +
        " style='padding:3px;border:1px solid #586353;border-radius:5px;" +
        "background:#2b3428;color:#d8d2c3'>↓</button>" +
        "</div>"
      );
    }).join("");
    Array.prototype.forEach.call(
      priorityRows.querySelectorAll("button[data-priority-move]"),
      function(button) {
        button.onclick = function() {
          var slot = Number(button.getAttribute("data-priority-slot"));
          var delta = Number(button.getAttribute("data-priority-move"));
          if (!moveChestPriority(slot, delta)) return;
          var chestFeature = FEATURES.find(function(feature) {
            return feature.name === "开箱";
          });
          if (chestFeature) {
            var priorityAction = chestFeature.buttons.find(function(action) {
              return action.key === "chestPriorityConfig";
            });
            if (priorityAction) priorityAction.text = chestPrioritySummaryText();
          }
          renderPriorityPanel();
          renderConsole();
          st.textContent = chestPrioritySummaryText();
          uiLog(chestPrioritySummaryText(), "info");
        };
      }
    );
  }
  box.querySelector("#yd_priority_close").onclick = function () {
    setPriorityPanelVisible(false);
  };
  Array.prototype.forEach.call(
    box.querySelectorAll("#yd_log_filters input[data-log-type]"),
    function (input) {
      var type = input.getAttribute("data-log-type");
      input.checked = UI_LOG_FILTERS[type] !== false;
      input.onchange = function () {
        UI_LOG_FILTERS[type] = !!input.checked;
        try {
          window.localStorage.setItem(
            UI_LOG_FILTER_KEY,
            JSON.stringify(UI_LOG_FILTERS)
          );
        } catch (e) {}
        renderUiLog();
      };
    }
  );
  resetUiSession();
  uiLog("控制台就绪，等待操作", "info");
  installPetDragGuard();
  var petGuardAttempts = 0;
  var petGuardTimer = setInterval(function() {
    petGuardAttempts++;
    if (installPetDragGuard() || petGuardAttempts >= 120) {
      clearInterval(petGuardTimer);
    }
  }, 500);
  var clickScope=new AbortController();
  document.addEventListener("click", function(event) {
    var button = event.target && event.target.closest
      ? event.target.closest("button")
      : null;
    if (!button) return;
    if (
      button.closest("#yd_console_box") ||
      /^(yd_|sk_|se_)/.test(button.id || "")
    ) {
      recordUiClick(button);
    }
  }, {capture:true,signal:clickScope.signal});
  document.addEventListener("click", function (event) {
    if (
      settingsPanel.style.display === "block" &&
      !settingsPanel.contains(event.target) &&
      !settingsToggle.contains(event.target)
    ) {
      setSettingsVisible(false);
    }
  }, {signal:clickScope.signal});
  function openPartnerTrainPanel() {
    var existing = document.getElementById("yd_partner_panel");
    if (existing) { existing.remove(); return; }
    var g = window.GameGlobalYDXZ;
    if (!g || !g.PartnerModel || !g.OpenBoxModel) {
      st.textContent = "战宠模块未就绪，请先进入游戏主城";
      return;
    }

    function pText(id) {
      try {
        if (window.OpenBoxUtil && typeof window.OpenBoxUtil.ConvertLanguageToText === "function") {
          return String(window.OpenBoxUtil.ConvertLanguageToText(id) || id);
        }
      } catch (e) {}
      return String(id || "");
    }
    function pRpc(cmd, payload, timeoutMs) {
      return new Promise(function (resolve, reject) {
        var sock = window.GameSocket && window.GameSocket.ins ? window.GameSocket.ins() : null;
        if (!sock || typeof sock.Rpc !== "function") { reject(new Error("GameSocket未就绪")); return; }
        var done = false;
        var t = setTimeout(function () {
          if (done) return;
          done = true;
          reject(new Error("RPC " + cmd + " 超时"));
        }, timeoutMs || 12000);
        try {
          sock.Rpc(cmd, payload, function (res) {
            if (done) return;
            done = true;
            clearTimeout(t);
            resolve(res);
          }, null, function (err) {
            if (done) return;
            done = true;
            clearTimeout(t);
            reject(err || new Error("RPC " + cmd + " 失败"));
          });
        } catch (e) {
          if (!done) { done = true; clearTimeout(t); reject(e); }
        }
      });
    }
    function pSleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function escHtml(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    var TYPE_NAMES = { 1: "猪", 2: "兔", 3: "狗", 4: "猫" };
    var Q_NAMES = { 2: "绿", 3: "蓝", 4: "紫", 5: "黄", 6: "橙", 7: "红", 8: "神赐" };
    var MUT_Q_NAMES = { 2: "优秀", 3: "精良", 4: "稀有", 5: "史诗", 6: "传说", 7: "神话", 8: "绝世" };
    var MUT_Q_COLORS = { 2: "#7be382", 3: "#75bfff", 4: "#d59bff", 5: "#ffd26a", 6: "#ff9e5e", 7: "#ff6b6b", 8: "#ff88d1" };

    function getPCfg(id) { return (g.Config && g.Config.PartnerConfig && g.Config.PartnerConfig[id]) || {}; }
    function getBaseCfg() { return (g.Config && g.Config.PartnerBaseConfig) || {}; }
    function getFeedCfg() { return (g.Config && g.Config.PartnerFeedConfig) || {}; }
    function getMutCfg() { return (g.Config && g.Config.PartnerMutationConfig) || {}; }
    function getLvCfg() { return (g.Config && g.Config.PartnerLevelConfig) || {}; }
    function getItemCnt(id) { try { return Number(g.OpenBoxModel.getItemCountById(Number(id))) || 0; } catch (e) { return 0; } }

    function partnerListSorted() {
      var pm = g.PartnerModel;
      var map = (pm && pm.partners) || {};
      var arr = Object.keys(map).map(function (k) { return map[k]; }).filter(Boolean);
      arr.sort(function (a, b) {
        var ca = getPCfg(a.id), cb = getPCfg(b.id);
        return (Number(cb.quality || 0) - Number(ca.quality || 0)) ||
          (Number(cb.star || 0) - Number(ca.star || 0)) ||
          (Number(b.elementLayer || 0) - Number(a.elementLayer || 0)) ||
          (Number(b.lv || 0) - Number(a.lv || 0)) ||
          (Number(a.uid || 0) - Number(b.uid || 0));
      });
      return arr;
    }

    function partnerTag(uid) {
      var pm = g.PartnerModel;
      if (!pm || !pm.outbounds) return "";
      var mainP = typeof pm.getMainPosPartner === "function" ? pm.getMainPosPartner() : null;
      if (mainP && Number(mainP.uid) === Number(uid)) return "[出战]";
      if (typeof pm.isInOutbound === "function" && pm.isInOutbound(uid)) return "[助战]";
      return "";
    }

    function partnerLabel(p) {
      if (!p) return "未知战宠";
      var c = getPCfg(p.id);
      var sp = TYPE_NAMES[Number(c.type)] || ("类" + (c.type || 0));
      var qn = Q_NAMES[Number(c.quality)] || ("Q" + (c.quality || 0));
      var stStr = Number(c.star || 0) + "星" + (Number(p.elementLayer || 0) > 0 ? ("-" + p.elementLayer + "层") : "");
      return sp + "·" + qn + stStr + " Lv." + Number(p.lv || 1) + " 成长" + Number(p.growth || 0) + "/" + Number(c.growthValue || 0) + " " + partnerTag(p.uid) + " (#" + p.uid + ")";
    }

    function mutName(type, quality) {
      var mc = getMutCfg();
      var byT = mc[type] || mc[String(type)];
      if (!byT) return "技能#" + type;
      var row = byT[quality] || byT[String(quality)] || byT[Object.keys(byT)[0]];
      var nm = row && row.name ? pText(row.name) : ("技能#" + type);
      return nm;
    }

    function updateLocalPartner(uid, respPartner) {
      var pm = g.PartnerModel;
      if (!pm || !pm._partners || !respPartner) return;
      try {
        var oldP = pm._partners[uid];
        if (oldP && typeof oldP.constructor === "function" && oldP.constructor !== Object) {
          pm._partners[uid] = new oldP.constructor(respPartner);
        } else {
          pm._partners[uid] = Object.assign(oldP || {}, respPartner);
        }
      } catch (e) {}
    }

    var box = document.createElement("div");
    box.id = "yd_partner_panel";
    box.style.cssText =
      "position:fixed;top:64px;right:270px;z-index:2147483647;width:430px;max-height:84vh;overflow:auto;" +
      "background:#152019;border:2px solid #59b385;border-radius:12px;padding:12px;color:#edf5ef;" +
      "font:12px/1.45 sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.65)";
    box.innerHTML =
      "<div id='yd_pt_drag' style='display:flex;align-items:center;justify-content:space-between;cursor:move;user-select:none;margin:-2px 0 8px;padding-bottom:6px;border-bottom:1px solid #2e4838'>" +
        "<div style='font-size:15px;font-weight:bold;color:#7ce6b8'>战宠喂养控制台（指定技能 / 进阶 / 反吞）</div>" +
        "<button id='yd_pt_close' type='button' style='padding:2px 8px;border:1px solid #6b8876;border-radius:6px;background:#24352a;color:#dfeee4;cursor:pointer'>关闭</button>" +
      "</div>" +
      "<div style='display:flex;gap:6px;align-items:center;margin-bottom:6px'>" +
        "<span style='white-space:nowrap;color:#a8d5ba'>目标战宠:</span>" +
        "<select id='yd_pt_target' style='flex:1;padding:4px;background:#101a14;color:#ffe6a8;border:1px solid #486b56;border-radius:5px'></select>" +
        "<button id='yd_pt_refresh' type='button' style='padding:4px 8px;border:1px solid #5c8a6e;border-radius:5px;background:#203628;color:#d6f5e2;cursor:pointer'>刷新</button>" +
      "</div>" +
      "<div id='yd_pt_info' style='padding:6px 8px;background:#101913;border:1px solid #2c4435;border-radius:6px;margin-bottom:8px;font-size:11px;color:#cde8d7'></div>" +
      "<div style='margin-bottom:8px'>" +
        "<div style='display:flex;align-items:center;justify-content:space-between;margin-bottom:4px'>" +
          "<span style='color:#a8d5ba;font-weight:bold'>当前技能（点击可锁定/解锁）</span>" +
          "<label style='font-size:11px;color:#d9c896'>心愿品质: " +
            "<select id='yd_pt_wish' style='padding:2px 4px;background:#101a14;color:#ffe6a8;border:1px solid #486b56;border-radius:4px'>" +
              "<option value='2'>优秀+</option><option value='3'>精良+</option><option value='4'>稀有+</option><option value='5'>史诗+</option>" +
            "</select>" +
          "</label>" +
        "</div>" +
        "<div id='yd_pt_skills' style='display:flex;flex-wrap:wrap;gap:5px;padding:6px;background:#101913;border:1px solid #2c4435;border-radius:6px;min-height:28px'></div>" +
      "</div>" +
      "<div style='padding:8px;background:#101913;border:1px solid #2c4435;border-radius:8px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px'>" +
        "<div style='font-weight:bold;color:#8ef2c1'>① 自动喂养 · 指定技能 · 自动进阶</div>" +
        "<label style='display:flex;align-items:center;gap:6px'>喂养果子: <select id='yd_pt_fruit' style='flex:1;padding:4px;background:#16241b;color:#fff;border:1px solid #486b56;border-radius:4px'></select></label>" +
        "<label style='display:flex;align-items:center;gap:6px'>技能策略: " +
          "<select id='yd_pt_mode' style='flex:1;padding:4px;background:#16241b;color:#ffe6a8;border:1px solid #486b56;border-radius:4px'>" +
            "<option value='target'>指定技能（刷到目标技能替换未锁最低槽）</option>" +
            "<option value='upgrade'>品质提升（遇到更高品质且不重复自动替换）</option>" +
            "<option value='keep'>保留现有（空槽填入，槽满一律放弃，纯冲成长）</option>" +
          "</select>" +
        "</label>" +
        "<div id='yd_pt_target_skill_row' style='display:flex;flex-direction:column;gap:5px'>" +
          "<div style='display:flex;gap:6px;align-items:center'>" +
            "<span>指定技能:</span>" +
            "<select id='yd_pt_skill' style='flex:1;padding:4px;background:#16241b;color:#ffd27a;border:1px solid #486b56;border-radius:4px'></select>" +
            "<select id='yd_pt_minq' style='width:78px;padding:4px;background:#16241b;color:#fff;border:1px solid #486b56;border-radius:4px'>" +
              "<option value='2'>优秀+</option><option value='3'>精良+</option><option value='4'>稀有+</option><option value='5' selected>史诗+</option><option value='6'>传说+</option><option value='7'>神话+</option>" +
            "</select>" +
          "</div>" +
          "<div style='display:flex;gap:12px;font-size:11px;color:#cde8d7'>" +
            "<label><input id='yd_pt_autolock' type='checkbox' checked> 刷出后自动锁定</label>" +
            "<label><input id='yd_pt_autostop' type='checkbox' checked> 刷出后自动停止</label>" +
          "</div>" +
        "</div>" +
        "<div style='display:flex;gap:8px;align-items:center;flex-wrap:wrap'>" +
          "<label><input id='yd_pt_evolve' type='checkbox' checked> 成长满自动进阶</label>" +
          "<select id='yd_pt_goal' style='flex:1;padding:3px 4px;background:#16241b;color:#ffe6a8;border:1px solid #486b56;border-radius:4px'>" +
            "<option value='3-9'>目标：神赐 3-9（3星9层满阶）</option>" +
            "<option value='803'>目标：神赐 3星</option>" +
            "<option value='800'>目标：神赐 0星</option>" +
            "<option value='none'>仅喂养不进阶</option>" +
          "</select>" +
        "</div>" +
        "<div style='display:flex;gap:8px;margin-top:2px'>" +
          "<button id='yd_pt_start' type='button' style='flex:1;padding:7px;border:1px solid #7ce6b8;border-radius:7px;background:#1f6845;color:#edfff6;font-weight:bold;cursor:pointer'>开始自动喂养 / 进阶</button>" +
          "<button id='yd_pt_stop' type='button' style='width:84px;padding:7px;border:1px solid #e07368;border-radius:7px;background:#6b2a25;color:#ffe6e3;font-weight:bold;cursor:pointer'>停止</button>" +
        "</div>" +
      "</div>" +
      "<div style='padding:8px;background:#101913;border:1px solid #2c4435;border-radius:8px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px'>" +
        "<div style='font-weight:bold;color:#ffb879'>② 战宠反吞（主战宠吸收同品种低品战宠成长值）</div>" +
        "<label style='display:flex;align-items:center;gap:6px'>被吞战宠: <select id='yd_pt_sub' style='flex:1;padding:4px;background:#16241b;color:#ffd8b0;border:1px solid #6b5438;border-radius:4px'></select></label>" +
        "<div style='display:flex;gap:8px'>" +
          "<button id='yd_pt_swallow_one' type='button' style='flex:1;padding:6px;border:1px solid #e0a35c;border-radius:6px;background:#593b1a;color:#ffebd4;font-weight:bold;cursor:pointer'>单次反吞所选</button>" +
          "<button id='yd_pt_swallow_all' type='button' style='flex:1;padding:6px;border:1px solid #e07368;border-radius:6px;background:#5e2924;color:#ffe2de;font-weight:bold;cursor:pointer'>批量反吞同种非出战</button>" +
        "</div>" +
        "<div style='font-size:10px;color:#9eb5a6'>安全保护：自动排除出战/助战中及神赐(品质8)战宠；反吞前需确认。</div>" +
      "</div>" +
      "<div id='yd_pt_log' style='padding:6px 8px;background:#0d1410;border:1px solid #263b2d;border-radius:6px;max-height:110px;overflow:auto;font-size:11px;color:#b8d9c4'>就绪</div>";

    document.body.appendChild(box);

    // 拖动支持
    (function () {
      var drag = box.querySelector("#yd_pt_drag");
      var sx = 0, sy = 0, sl = 0, stTop = 0, dragging = false;
      drag.onmousedown = function (ev) {
        if (ev.target && ev.target.tagName === "BUTTON") return;
        dragging = true;
        var rect = box.getBoundingClientRect();
        box.style.right = "auto";
        box.style.left = rect.left + "px";
        box.style.top = rect.top + "px";
        sx = ev.clientX; sy = ev.clientY; sl = rect.left; stTop = rect.top;
        ev.preventDefault();
      };
      document.addEventListener("mousemove", function (ev) {
        if (!dragging) return;
        box.style.left = (sl + ev.clientX - sx) + "px";
        box.style.top = Math.max(8, stTop + ev.clientY - sy) + "px";
      });
      document.addEventListener("mouseup", function () { dragging = false; });
    })();

    var running = false;
    var elTarget = box.querySelector("#yd_pt_target");
    var elInfo = box.querySelector("#yd_pt_info");
    var elSkills = box.querySelector("#yd_pt_skills");
    var elWish = box.querySelector("#yd_pt_wish");
    var elFruit = box.querySelector("#yd_pt_fruit");
    var elMode = box.querySelector("#yd_pt_mode");
    var elSkillRow = box.querySelector("#yd_pt_target_skill_row");
    var elSkill = box.querySelector("#yd_pt_skill");
    var elMinQ = box.querySelector("#yd_pt_minq");
    var elAutoLock = box.querySelector("#yd_pt_autolock");
    var elAutoStop = box.querySelector("#yd_pt_autostop");
    var elEvolve = box.querySelector("#yd_pt_evolve");
    var elGoal = box.querySelector("#yd_pt_goal");
    var elSub = box.querySelector("#yd_pt_sub");
    var elLog = box.querySelector("#yd_pt_log");

    function pLog(msg, color) {
      var line = document.createElement("div");
      line.style.color = color || "#b8d9c4";
      line.textContent = "[" + new Date().toTimeString().slice(0, 8) + "] " + msg;
      elLog.insertBefore(line, elLog.firstChild);
      while (elLog.children.length > 40) elLog.removeChild(elLog.lastChild);
    }

    function fillSkillOptions() {
      var mc = getMutCfg();
      var prev = elSkill.value;
      var keys = Object.keys(mc).map(Number).filter(Boolean).sort(function (a, b) { return a - b; });
      elSkill.innerHTML = keys.map(function (t) {
        return "<option value='" + t + "'>" + escHtml(mutName(t, 5) + " (" + t + ")") + "</option>";
      }).join("");
      if (prev && elSkill.querySelector("option[value='" + prev + "']")) elSkill.value = prev;
    }

    function fillFruitOptions() {
      var fc = getFeedCfg();
      var prev = elFruit.value || "all";
      var ic = (g.Config && g.Config.KnightsItemConfig) || {};
      var ids = Object.keys(fc).map(Number).filter(function (id) {
        return id > 0 && Number(fc[id] && fc[id].growth || 0) > 0 && getItemCnt(id) > 0;
      }).sort(function (a, b) {
        return (Number(fc[b].growth || 0) - Number(fc[a].growth || 0)) || (a - b);
      });
      var opts = "<option value='all'>自动使用全部果子（高成长优先，共 " + ids.reduce(function (s, id) { return s + getItemCnt(id); }, 0) + " 个）</option>";
      ids.forEach(function (id) {
        var nm = (ic[id] && ic[id].name) ? pText(ic[id].name) : ("果子#" + id);
        opts += "<option value='" + id + "'>" + escHtml(nm + " (+" + fc[id].growth + "成长) ×" + getItemCnt(id)) + "</option>";
      });
      elFruit.innerHTML = opts;
      if (elFruit.querySelector("option[value='" + prev + "']")) elFruit.value = prev;
    }

    function renderSelectedPartner() {
      var uid = Number(elTarget.value || 0);
      var pm = g.PartnerModel;
      var p = uid && pm && pm.partners ? pm.partners[uid] : null;
      if (!p) {
        elInfo.textContent = "未选择战宠";
        elSkills.innerHTML = "";
        elSub.innerHTML = "<option value='0'>无可用被吞战宠</option>";
        return;
      }
      var c = getPCfg(p.id);
      var base = getBaseCfg();
      var unlockArr = Array.isArray(base.mutationUnlock) ? base.mutationUnlock : [3, 4, 5, 6, 7, 7, 8, 8];
      var maxSlots = unlockArr.filter(function (q) { return Number(c.quality || 0) >= Number(q); }).length;
      elInfo.innerHTML =
        "<div><b>" + escHtml(partnerLabel(p)) + "</b></div>" +
        "<div>进阶门槛: 最低 <b>" + Number(c.growthLimit || 0) + "</b> / 满值 <b>" + Number(c.growthValue || 0) + "</b> | 技能槽位: " +
        ((p.mutationList && p.mutationList.length) || 0) + "/" + maxSlots +
        (p.temp ? (" | <span style='color:#ff9e5e'>待确认技能: " + escHtml(mutName(p.temp.type, p.temp.quality)) + "</span>") : "") + "</div>";

      elWish.value = String(pm.mutationWishQuality || 2);

      // 技能列表 + 点击锁定/解锁
      var list = Array.isArray(p.mutationList) ? p.mutationList : [];
      if (!list.length) {
        elSkills.innerHTML = "<span style='color:#7d9486;font-size:11px'>暂无技能</span>";
      } else {
        elSkills.innerHTML = list.map(function (m, idx) {
          var q = Number(m && m.quality || 2);
          var col = MUT_Q_COLORS[q] || "#fff";
          var locked = !!(m && m.isLock);
          return "<button type='button' class='yd_pt_sk_btn' data-idx='" + idx + "' data-lock='" + (locked ? "1" : "0") + "' " +
            "style='padding:3px 7px;border:1px solid " + (locked ? "#ffd26a" : "#3a5645") + ";border-radius:5px;background:" +
            (locked ? "#3b321b" : "#18271e") + ";color:" + col + ";font-size:11px;cursor:pointer'>" +
            (locked ? "🔒" : "🔓") + escHtml((MUT_Q_NAMES[q] || ("Q" + q)) + "·" + mutName(m.type, q)) + "</button>";
        }).join("");
        Array.prototype.slice.call(elSkills.querySelectorAll(".yd_pt_sk_btn")).forEach(function (btn) {
          btn.onclick = async function () {
            var idx = Number(btn.getAttribute("data-idx"));
            var nextLock = btn.getAttribute("data-lock") !== "1";
            try {
              var res = await pRpc(13208, { uid: uid, index: idx, isLock: nextLock }, 8000);
              if (res && res.partner) updateLocalPartner(uid, res.partner);
              pLog((nextLock ? "已锁定" : "已解锁") + " 第 " + (idx + 1) + " 个技能", "#ffe6a8");
              renderSelectedPartner();
            } catch (e) {
              pLog("切换技能锁定失败：" + (e && e.message || e), "#ff8a80");
            }
          };
        });
      }

      // 填充可反吞战宠列表（同品种、非当前主战宠、品质 < 8、非出战/助战）
      var subs = partnerListSorted().filter(function (sp) {
        if (!sp || Number(sp.uid) === uid) return false;
        var sc = getPCfg(sp.id);
        if (Number(sc.type) !== Number(c.type)) return false;
        if (Number(sc.quality || 0) >= 8) return false;
        if (typeof pm.isInOutbound === "function" && pm.isInOutbound(sp.uid)) return false;
        return true;
      });
      if (!subs.length) {
        elSub.innerHTML = "<option value='0'>无同品种可反吞战宠（需非出战且低于神赐）</option>";
      } else {
        elSub.innerHTML = subs.map(function (sp) {
          var sc = getPCfg(sp.id);
          var gain = Number(sp.growth || 0) + Number(sc.feedGrowthValue || 0);
          return "<option value='" + sp.uid + "'>" + escHtml(partnerLabel(sp) + " → +" + gain + "成长") + "</option>";
        }).join("");
      }
    }

    function refreshAll() {
      var prev = Number(elTarget.value || 0);
      var arr = partnerListSorted();
      elTarget.innerHTML = arr.map(function (p) {
        return "<option value='" + p.uid + "'>" + escHtml(partnerLabel(p)) + "</option>";
      }).join("");
      if (prev && elTarget.querySelector("option[value='" + prev + "']")) {
        elTarget.value = String(prev);
      } else if (arr.length) {
        // 默认优先选猪
        var pig = arr.find(function (p) { return Number(getPCfg(p.id).type) === 1; });
        elTarget.value = String(pig ? pig.uid : arr[0].uid);
      }
      fillFruitOptions();
      fillSkillOptions();
      renderSelectedPartner();
    }

    elTarget.onchange = function () { renderSelectedPartner(); };
    elMode.onchange = function () {
      elSkillRow.style.display = elMode.value === "target" ? "flex" : "none";
    };
    elWish.onchange = async function () {
      var q = Number(elWish.value || 2);
      try {
        var res = await pRpc(13209, { quality: q }, 8000);
        if (res && res.result === 0) {
          g.PartnerModel.mutationWishQuality = q;
          pLog("心愿品质已设为：" + (MUT_Q_NAMES[q] || q) + "及以上", "#8ef2c1");
        } else {
          pLog("心愿品质设置失败", "#ff8a80");
        }
      } catch (e) {
        pLog("心愿品质设置异常：" + (e && e.message || e), "#ff8a80");
      }
    };
    box.querySelector("#yd_pt_refresh").onclick = function () { refreshAll(); pLog("已刷新战宠与果子数据"); };
    box.querySelector("#yd_pt_close").onclick = function () { running = false; box.remove(); };
    box.querySelector("#yd_pt_stop").onclick = function () { running = false; pLog("已请求停止战宠自动化", "#ffd27a"); };

    // 单次反吞
    box.querySelector("#yd_pt_swallow_one").onclick = async function () {
      if (running) { pLog("请先停止自动喂养再执行反吞", "#ffd27a"); return; }
      var mainUid = Number(elTarget.value || 0);
      var subUid = Number(elSub.value || 0);
      if (!mainUid || !subUid) { pLog("请选择有效的主战宠与被吞战宠", "#ffd27a"); return; }
      var mainP = g.PartnerModel.partners[mainUid];
      var subP = g.PartnerModel.partners[subUid];
      if (!mainP || !subP) { refreshAll(); return; }
      if (!window.confirm("确认执行战宠反吞？\n\n主战宠（保留）：" + partnerLabel(mainP) + "\n被吞战宠（消耗消失）：" + partnerLabel(subP))) return;
      try {
        var res = await pRpc(13205, { main: mainUid, sub: subUid }, 12000);
        if (res && res.partner) {
          updateLocalPartner(mainUid, res.partner);
          if (g.PartnerModel._partners) delete g.PartnerModel._partners[subUid];
          pLog("反吞成功！主战宠成长值已提升 → " + Number(res.partner.growth || 0), "#8ef2c1");
          refreshAll();
        } else {
          pLog("反吞失败：" + JSON.stringify(res || {}), "#ff8a80");
        }
      } catch (e) {
        pLog("反吞异常：" + (e && e.message || e), "#ff8a80");
      }
    };

    // 批量反吞同种非出战
    box.querySelector("#yd_pt_swallow_all").onclick = async function () {
      if (running) { pLog("请先停止自动喂养再执行批量反吞", "#ffd27a"); return; }
      var mainUid = Number(elTarget.value || 0);
      var mainP = g.PartnerModel.partners[mainUid];
      if (!mainP) return;
      var mc = getPCfg(mainP.id);
      var subs = partnerListSorted().filter(function (sp) {
        if (!sp || Number(sp.uid) === mainUid) return false;
        var sc = getPCfg(sp.id);
        if (Number(sc.type) !== Number(mc.type)) return false;
        if (Number(sc.quality || 0) >= 8) return false;
        if (typeof g.PartnerModel.isInOutbound === "function" && g.PartnerModel.isInOutbound(sp.uid)) return false;
        return true;
      });
      if (!subs.length) { pLog("没有可批量反吞的同品种非出战战宠", "#ffd27a"); return; }
      if (!window.confirm("确认批量反吞 " + subs.length + " 只同品种低品质非出战战宠到：\n" + partnerLabel(mainP) + "\n\n（已自动排除出战/助战及神赐战宠）")) return;
      var okCnt = 0;
      for (var i = 0; i < subs.length; i++) {
        try {
          var res = await pRpc(13205, { main: mainUid, sub: subs[i].uid }, 12000);
          if (res && res.partner) {
            updateLocalPartner(mainUid, res.partner);
            if (g.PartnerModel._partners) delete g.PartnerModel._partners[subs[i].uid];
            okCnt++;
          }
          await pSleep(260);
        } catch (e) {
          pLog("批量反吞中断：" + (e && e.message || e), "#ff8a80");
          break;
        }
      }
      pLog("批量反吞完成：共反吞 " + okCnt + "/" + subs.length + " 只", "#8ef2c1");
      refreshAll();
    };

    // 自动喂养 / 指定技能 / 自动进阶主循环
    box.querySelector("#yd_pt_start").onclick = async function () {
      if (running) return;
      var uid = Number(elTarget.value || 0);
      if (!uid || !g.PartnerModel.partners[uid]) { pLog("请先选择目标战宠", "#ffd27a"); return; }
      running = true;
      var mode = elMode.value;
      var targetSkill = Number(elSkill.value || 0);
      var minSkillQ = Number(elMinQ.value || 2);
      var autoLock = !!elAutoLock.checked;
      var autoStop = !!elAutoStop.checked;
      var doEvolve = !!elEvolve.checked && elGoal.value !== "none";
      var goalMode = elGoal.value;
      var chosenFruit = elFruit.value;

      function reachedGoal(p) {
        var c = getPCfg(p.id);
        if (goalMode === "3-9") return Number(c.quality || 0) >= 8 && Number(c.star || 0) >= 3 && Number(p.elementLayer || 0) >= 9;
        if (goalMode === "803") return Number(c.quality || 0) * 100 + Number(c.star || 0) >= 803;
        if (goalMode === "800") return Number(c.quality || 0) * 100 + Number(c.star || 0) >= 800;
        return true;
      }

      var fed = 0, evolved = 0, rl = 0;
      pLog("开始自动培养：模式=" + mode + (mode === "target" ? ("(" + mutName(targetSkill, minSkillQ) + " " + (MUT_Q_NAMES[minSkillQ] || minSkillQ) + "+)") : "") + (doEvolve ? (" + 自动进阶(" + goalMode + ")") : ""), "#8ef2c1");

      try {
        for (var step = 0; step < 20000 && running; step++) {
          var p = g.PartnerModel.partners[uid];
          var c = p && getPCfg(p.id);
          if (!p || !c) { pLog("目标战宠不存在，已停止", "#ff8a80"); break; }

          // 1. 处理待确认变异技能 p.temp
          if (p.temp && Number(p.temp.type) > 0) {
            var cand = p.temp;
            var base = getBaseCfg();
            var unlockArr = Array.isArray(base.mutationUnlock) ? base.mutationUnlock : [3, 4, 5, 6, 7, 7, 8, 8];
            var maxSlots = unlockArr.filter(function (q) { return Number(c.quality || 0) >= Number(q); }).length;
            var mList = Array.isArray(p.mutationList) ? p.mutationList : [];
            var hasDup = mList.some(function (m) { return m && Number(m.type) === Number(cand.type); });
            var chooseIdx = -1;
            var hitTarget = false;

            if (mode === "target") {
              if (Number(cand.type) === targetSkill && Number(cand.quality || 0) >= minSkillQ && !hasDup) {
                if (mList.length < maxSlots) {
                  chooseIdx = mList.length;
                } else {
                  for (var si = 0; si < mList.length; si++) {
                    var sk = mList[si];
                    if (!sk.isLock && (chooseIdx === -1 || Number(sk.quality || 0) < Number(mList[chooseIdx].quality || 0))) {
                      chooseIdx = si;
                    }
                  }
                }
                if (chooseIdx >= 0) hitTarget = true;
              }
            } else if (mode === "upgrade") {
              if (!hasDup) {
                if (mList.length < maxSlots) {
                  chooseIdx = mList.length;
                } else {
                  for (var ui = 0; ui < mList.length; ui++) {
                    var usk = mList[ui];
                    if (!usk.isLock && Number(usk.quality || 0) < Number(cand.quality || 0) &&
                      (chooseIdx === -1 || Number(usk.quality || 0) < Number(mList[chooseIdx].quality || 0))) {
                      chooseIdx = ui;
                    }
                  }
                }
              }
            } else {
              // keep: 空槽填入，槽满放弃
              if (!hasDup && mList.length < maxSlots) chooseIdx = mList.length;
            }

            var mRes = await pRpc(13203, { uid: uid, index: chooseIdx, candidateType: Number(cand.type) }, 10000);
            if (mRes && mRes.partner) updateLocalPartner(uid, mRes.partner);
            if (chooseIdx >= 0) {
              pLog("保留技能：" + (MUT_Q_NAMES[cand.quality] || ("Q" + cand.quality)) + "·" + mutName(cand.type, cand.quality) + " → 槽位 " + (chooseIdx + 1), "#ffe6a8");
              if (hitTarget && autoLock) {
                try {
                  var lkRes = await pRpc(13208, { uid: uid, index: chooseIdx, isLock: true }, 8000);
                  if (lkRes && lkRes.partner) updateLocalPartner(uid, lkRes.partner);
                  pLog("已自动锁定目标技能槽位 " + (chooseIdx + 1), "#8ef2c1");
                } catch (e) {}
              }
              if (hitTarget && autoStop) {
                pLog("已刷出指定技能，自动停止！", "#8ef2c1");
                renderSelectedPartner();
                break;
              }
            }
            await pSleep(160);
            continue;
          }

          // 2. 自动进阶检查
          var fc = getFeedCfg();
          var pickFruit = 0;
          if (chosenFruit !== "all") {
            if (getItemCnt(Number(chosenFruit)) > 0) pickFruit = Number(chosenFruit);
          } else {
            var allF = Object.keys(fc).map(Number).filter(function (id) {
              return id > 0 && Number(fc[id] && fc[id].growth || 0) > 0 && getItemCnt(id) > 0;
            }).sort(function (a, b) {
              return (Number(fc[b].growth || 0) - Number(fc[a].growth || 0)) || (a - b);
            });
            if (allF.length) pickFruit = allF[0];
          }

          if (doEvolve && !reachedGoal(p)) {
            var fullG = Number(c.growthValue || 0) > 0 && Number(p.growth || 0) >= Number(c.growthValue);
            var minG = Number(c.growthLimit || 0) > 0 && Number(p.growth || 0) >= Number(c.growthLimit);
            if (fullG || (!pickFruit && minG)) {
              var th = Array.isArray(getBaseCfg().elementEvolve) && getBaseCfg().elementEvolve.length >= 2 ? getBaseCfg().elementEvolve : [7, 2];
              var isEl = Number(c.quality || 0) > th[0] || (Number(c.quality || 0) === th[0] && Number(c.star || 0) >= th[1]);
              var eRes = await pRpc(isEl ? 13206 : 13201, isEl ? { uid: uid, items: [] } : { uid: uid }, 12000);
              if (eRes && !eRes.result && eRes.partner) {
                updateLocalPartner(uid, eRes.partner);
                evolved++;
                rl = 0;
                pLog("进阶成功 → " + partnerLabel(g.PartnerModel.partners[uid]), "#8ef2c1");
                renderSelectedPartner();
                await pSleep(300);
                continue;
              } else if (eRes && /action_rate_limited/i.test(String(eRes.result || ""))) {
                rl++;
                await pSleep(Math.min(6000, 2200 + rl * 1000));
                continue;
              } else {
                pLog("进阶未成功：" + JSON.stringify(eRes || {}), "#ffd27a");
                break;
              }
            }
          }

          // 若目标仅进阶且已达成且非刷技能模式，结束
          if (doEvolve && mode === "keep" && reachedGoal(p)) {
            pLog("已达到设定进阶目标（" + goalMode + "），自动停止！", "#8ef2c1");
            break;
          }

          // 3. 喂果子
          if (!pickFruit) {
            pLog("果子已耗尽，停止培养（累计喂果 ×" + fed + "，进阶 ×" + evolved + "）", "#ffd27a");
            break;
          }
          var lvc = getLvCfg();
          if (Object.keys(lvc).length > 0 && !lvc[p.lv]) {
            pLog("战宠已达等级上限 Lv." + p.lv + "，停止喂果", "#ffd27a");
            break;
          }
          var fRes = await pRpc(13200, { uid: uid, itemId: pickFruit }, 10000);
          if (fRes && fRes.partner) {
            updateLocalPartner(uid, fRes.partner);
            fed++;
            rl = 0;
            if (fed === 1 || fed % 15 === 0) {
              renderSelectedPartner();
              fillFruitOptions();
            }
            await pSleep(160);
          } else if (fRes && /action_rate_limited/i.test(String(fRes.result || ""))) {
            rl++;
            pLog("触发频率限制，退避等待...", "#ffd27a");
            await pSleep(Math.min(6000, 2200 + rl * 1000));
          } else {
            pLog("喂果返回异常：" + JSON.stringify(fRes || {}), "#ff8a80");
            break;
          }
        }
      } catch (e) {
        if (/action_rate_limited/i.test(String(e && e.message || e))) {
          pLog("触发频率限制，已暂停，可重新点击开始", "#ffd27a");
        } else {
          pLog("自动培养异常：" + (e && e.message || e), "#ff8a80");
        }
      } finally {
        running = false;
        refreshAll();
        pLog("本次结束：共喂果 ×" + fed + "，进阶 ×" + evolved);
      }
    };

    refreshAll();
  }

  var PET_REFINE_TARGETS = {30103:"高级攻击百分比",20103:"中级攻击百分比",30102:"高级血量百分比",20102:"中级血量百分比"};
  function petRefineHits(skills) {
    return new Set((skills || []).filter(function(s) { return !!PET_REFINE_TARGETS[Number(s.id)]; }).map(function(s) { return Number(s.id); })).size;
  }
  async function runBattlePetRefine(g, alive, log) {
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
    if(petRefineHits(pet.passiveSkillList)===4) { log("当前技能已命中4/4，无需洗练");return; }
    log("开始洗练出战魔兽；金币模式，命中任意3种替换并继续，4种齐全即停");
    while(alive()) {
      pet=checkedPet();
      var preview=pet.refiningSkillList||[];
      if(petRefineHits(preview)>=3) {
        var expected=preview.map(function(s){return Number(s.id);});
        var applied=await rpc(11410,{uid:uid,giveup:false});
        if(!Array.isArray(applied.passiveSkillList) || petRefineHits(applied.passiveSkillList)<3 || expected.join(',')!==applied.passiveSkillList.map(function(s){return Number(s.id);}).join(',')) throw new Error("替换结果与预期不符，请核对");
        current=signature(applied.passiveSkillList);
        var hits=petRefineHits(applied.passiveSkillList);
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
      log("洗练第"+attempts+"次 · 目标命中"+petRefineHits(w.refiningSkillList)+"/4");
      await new Promise(function(resolve){ydWorkerSetTimeout(resolve,350);});
    }
    log("已停止；未替换未达标的技能");
  }
  var petSkillInlinePanel = null;
  var petGrowthInlinePanel = null;
  function openPetGrowthInline(parent) {
    if(petGrowthInlinePanel){parent.appendChild(petGrowthInlinePanel);return;}
    if(!window.YDPetGrowthPanel){uiLog('请重新加载最新版跃动控制台','error');return;}
    petGrowthInlinePanel=window.YDPetGrowthPanel(parent,{
      alive:function(){return ACTIVE.petGrowth&&!STOP.petGrowth&&document.getElementById('yd_console_box')===box&&__consoleAllowed();},
      running:function(){return !!ACTIVE.petGrowth;},
      start:function(){if(ACTIVE.petGrowth||!featureAllowed('petGrowth'))return false;if(ACTIVE.petSkill){uiLog('请先停止魔兽技能洗练','warn');return false;}ACTIVE.petGrowth=true;STOP.petGrowth=false;return true;},
      stop:function(){STOP.petGrowth=true;},finish:function(){ACTIVE.petGrowth=false;},
      log:function(t){uiLog('魔兽定向成长：'+t,'info');}
    });
  }
  function openPetSkillInline(parent) {
    if(petSkillInlinePanel){parent.appendChild(petSkillInlinePanel);return;}
    var panel=document.createElement("div");petSkillInlinePanel=panel;
    panel.style.cssText="padding:12px;margin-top:10px;border:1px solid #52664b;border-radius:9px;background:#1c2c20;color:#cfe3ca;font:12px/1.7 sans-serif";
    panel.innerHTML="<b style='color:#ffe3a0'>出战魔兽 · 技能洗练</b><p>高级/中级攻击百分比、高级/中级血量百分比，命中任意三种替换并继续，四种齐全即停。重复词条只算一种。</p><div style='color:#a6bc9f'>使用金币洗练；金币不足、切换出战魔兽或技能方案时停止。</div><p><button data-go style='padding:8px 14px;background:#315b39;color:#eaffed;border:1px solid #789771;border-radius:6px'>检查并开始</button> <button data-stop style='padding:8px 14px;background:#59392b;color:#ffe4c6;border:1px solid #977156;border-radius:6px'>停止洗练</button></p><div data-status style='color:#ffd987;overflow-wrap:anywhere'>待检查</div>";
    parent.appendChild(panel);
    panel.querySelector('[data-go]').onclick=async function(){
      if(ACTIVE.petSkill || ACTIVE.petGrowth || !featureAllowed('petSkill'))return;
      ACTIVE.petSkill=true;STOP.petSkill=false;this.disabled=true;
      function log(t){panel.querySelector('[data-status]').textContent=t;uiLog('魔兽技能：'+t,'info');}
      try{await runBattlePetRefine(window.GameGlobalYDXZ,function(){return !STOP.petSkill&&!!document.getElementById('yd_console_box');},log);}catch(e){log('已停止：'+(e.message||e));}finally{ACTIVE.petSkill=false;panel.querySelector('[data-go]').disabled=false;}
    };
    panel.querySelector('[data-stop]').onclick=function(){STOP.petSkill=true;};
  }

  function openSoulOneClickPanel() {
    if (!featureAllowed("soulOneClick")) return;
    var old = document.getElementById("yd_soul_oneclick_panel");
    if (old) old.remove();
    var g = window.GameGlobalYDXZ;
    if (!g || !g.SoulCardModel || !g.Config) { alert("魂卡数据未加载"); return; }
    var model = g.SoulCardModel, cfg = g.Config, util = window.OpenBoxUtil;
    function T(id){ try { return util.ConvertLanguageToText(id); } catch(e){ return String(id || ""); } }
    function cardCfg(card){ return (cfg.SoulCardConfig && card && cfg.SoulCardConfig[card.id]) || {}; }
    function cardName(card){ return T(cardCfg(card).nameDesc) || ("魂卡#" + (card && card.id)); }
    function cardQuality(card){ return Number(cardCfg(card).quality) || 0; }
    function getEquippedUidSet(){
      var set = {}, base = model._baseInfo;
      if (base && base.pages) {
        Object.keys(base.pages).forEach(function(pk){
          var eq = base.pages[pk] && base.pages[pk].equips;
          if (!eq) return;
          Object.keys(eq).forEach(function(sk){ if (eq[sk]) set[Number(eq[sk])] = true; });
        });
      }
      return set;
    }
    function getAllRealCards(){
      return (model._baseInfo && Array.isArray(model._baseInfo.realSoulCards)) ? model._baseInfo.realSoulCards.slice() : [];
    }
    function cardLabel(card, eqSet){
      var q = cardQuality(card);
      var qTag = q >= 8 ? "[超凡]" : (q === 7 ? "[红卡]" : ("[品" + q + "]"));
      var posTag = eqSet[Number(card.uid)] ? "已镶嵌" : "背包";
      return qTag + " " + cardName(card) + " +" + (card.lv || 0) + " " + (card.starLv || 0) + "星 (" + posTag + " · " + card.uid + ")";
    }

    var p = document.createElement("div");
    p.id = "yd_soul_oneclick_panel";
    p.style.cssText = "position:fixed;top:40px;right:12px;z-index:999999;background:#16201a;color:#e8e2d0;padding:12px;border:2px solid #d7b46a;border-radius:10px;font:12px/1.5 sans-serif;width:420px;max-height:90vh;overflow:auto;box-shadow:0 8px 32px #0009";
    p.innerHTML =
      "<div id='soc_drag' style='display:flex;justify-content:space-between;align-items:center;cursor:move;margin-bottom:8px'>" +
        "<b style='font-size:15px;color:#ffe39e'>魂卡一键养成（突破/强化/觉醒）</b>" +
        "<div style='display:flex;gap:6px'><button id='soc_refresh' type='button' style='padding:3px 8px;border:1px solid #6b7c6e;border-radius:5px;background:#233228;color:#dce8dd'>刷新</button><button id='soc_close' type='button' style='padding:3px 8px;border:1px solid #6f7668;border-radius:5px;background:#2d2525;color:#f0d0d0'>关闭</button></div>" +
      "</div>" +
      "<div style='margin:6px 0'><div style='color:#bcd0be;margin-bottom:3px'>1. 选择目标红卡（也支持已觉醒超凡卡直接联动洗练/淬炼）：</div>" +
        "<select id='soc_target' style='width:100%;padding:6px;background:#101914;color:#f3ead2;border:1px solid #566e5e;border-radius:6px'></select>" +
      "</div>" +
      "<div style='margin:8px 0;padding:8px;border:1px solid #35493a;border-radius:8px;background:#0f1712'>" +
        "<div style='color:#ffd68a;font-weight:bold;margin-bottom:4px'>觉醒材料配置（需 3 张红卡：1 张同名 + 2 张任意红卡）</div>" +
        "<div style='font-size:11px;color:#98b09c;margin-bottom:6px'>不选则自动随便挑选未镶嵌、优先 0星+0 的空闲红卡；觉醒完成后立即停止</div>" +
        "<div style='margin:4px 0'>材料1（同名红卡）：<select id='soc_m1' style='width:100%;margin-top:2px;padding:5px;background:#16221b;color:#eee;border:1px solid #496050;border-radius:5px'></select></div>" +
        "<div style='margin:4px 0'>材料2（任意红卡）：<select id='soc_m2' style='width:100%;margin-top:2px;padding:5px;background:#16221b;color:#eee;border:1px solid #496050;border-radius:5px'></select></div>" +
        "<div style='margin:4px 0'>材料3（任意红卡）：<select id='soc_m3' style='width:100%;margin-top:2px;padding:5px;background:#16221b;color:#eee;border:1px solid #496050;border-radius:5px'></select></div>" +
      "</div>" +
      "<div style='display:flex;gap:8px;margin:8px 0'>" +
        "<button id='soc_step1' type='button' style='flex:1;padding:8px;border:1px solid #7fc989;border-radius:7px;background:#21542f;color:#fff;font-weight:bold;cursor:pointer'>第一步：突破5星 → 强化+20 → 觉醒超凡</button>" +
        "<button id='soc_stop' type='button' style='padding:8px 12px;border:1px solid #d47972;border-radius:7px;background:#682924;color:#ffeceb;font-weight:bold;cursor:pointer'>停止</button>" +
      "</div>" +
        "<button id='soc_step2' type='button' style='width:100%;padding:7px;border:1px solid #8c78d6;border-radius:7px;background:#2d264a;color:#e6dcff;font-weight:bold;cursor:pointer'>第二步：魂卡洗练与淬炼</button>" +
      "<div id='soc_st' style='padding:6px 8px;border-radius:6px;background:#101a14;color:#ffe6a8;margin-top:6px'>待命中：请选择红卡并点击第一步</div>" +
      "<pre id='soc_log' style='margin:6px 0 0;padding:7px;height:130px;overflow:auto;background:#0a100d;border:1px solid #2b3c31;border-radius:6px;font:11px/1.5 monospace;color:#b8d4be;white-space:pre-wrap'></pre>";
    document.body.appendChild(p);

    var selTarget = p.querySelector("#soc_target");
    var selM1 = p.querySelector("#soc_m1"), selM2 = p.querySelector("#soc_m2"), selM3 = p.querySelector("#soc_m3");
    var stEl = p.querySelector("#soc_st"), logEl = p.querySelector("#soc_log");
    var running = false, logs = [];
    function slog(msg){
      stEl.textContent = msg;
      logs.push("[" + new Date().toLocaleTimeString() + "] " + msg);
      if (logs.length > 80) logs.shift();
      logEl.textContent = logs.join("\n");
      logEl.scrollTop = logEl.scrollHeight;
      uiLog("魂卡一键：" + msg, "info");
    }
    var slp = function(ms){ return typeof wait === "function" ? wait(ms) : new Promise(function(r){ setTimeout(r, ms); }); };

    function getSameRedPool(targetCard){
      var list = typeof model.getTopBreachMaterial === "function" ? (model.getTopBreachMaterial(targetCard.id) || []) : getAllRealCards();
      var eqSet = getEquippedUidSet();
      return list.filter(function(c){
        return c && Number(c.uid) !== Number(targetCard.uid) && Number(c.id) === Number(targetCard.id) && cardQuality(c) === 7 && !eqSet[Number(c.uid)];
      }).sort(function(a, b){ return (Number(a.starLv)||0) - (Number(b.starLv)||0) || (Number(a.lv)||0) - (Number(b.lv)||0); });
    }
    function getAnyRedPool(targetCard){
      var eqSet = getEquippedUidSet();
      var seen = {}, res = [];
      var others = typeof model.getBreachOtherMaterial === "function" ? (model.getBreachOtherMaterial(targetCard.id) || []) : [];
      var sames = getSameRedPool(targetCard);
      others.concat(sames).concat(getAllRealCards()).forEach(function(c){
        if (!c || seen[c.uid]) return;
        if (Number(c.uid) === Number(targetCard.uid)) return;
        if (cardQuality(c) !== 7 || eqSet[Number(c.uid)]) return;
        seen[c.uid] = true;
        res.push(c);
      });
      return res.sort(function(a, b){
        var sameA = Number(a.id) === Number(targetCard.id) ? 1 : 0;
        var sameB = Number(b.id) === Number(targetCard.id) ? 1 : 0;
        return sameA - sameB || (Number(a.starLv)||0) - (Number(b.starLv)||0) || (Number(a.lv)||0) - (Number(b.lv)||0);
      });
    }

    function fillMaterialSelects(){
      var uid = Number(selTarget.value) || 0;
      var card = model.getSoulCardByUid(uid);
      var eqSet = getEquippedUidSet();
      var prev1 = selM1.value, prev2 = selM2.value, prev3 = selM3.value;
      var autoOpt = "<option value='0'>自动随便选（优先 0星+0 空闲红卡）</option>";
      if (!card) { selM1.innerHTML = selM2.innerHTML = selM3.innerHTML = autoOpt; return; }
      var samePool = getSameRedPool(card);
      var anyPool = getAnyRedPool(card);
      selM1.innerHTML = autoOpt + samePool.map(function(c){ return "<option value='"+c.uid+"'>"+cardLabel(c, eqSet)+"</option>"; }).join("");
      var anyHtml = autoOpt + anyPool.map(function(c){ return "<option value='"+c.uid+"'>"+cardLabel(c, eqSet)+"</option>"; }).join("");
      selM2.innerHTML = anyHtml;
      selM3.innerHTML = anyHtml;
      if (prev1 && selM1.querySelector("option[value='"+prev1+"']")) selM1.value = prev1;
      if (prev2 && selM2.querySelector("option[value='"+prev2+"']")) selM2.value = prev2;
      if (prev3 && selM3.querySelector("option[value='"+prev3+"']")) selM3.value = prev3;
    }

    function refreshCardList(keepUid){
      var eqSet = getEquippedUidSet();
      var all = getAllRealCards().filter(function(c){ var q = cardQuality(c); return q === 7 || q === 8; });
      all.sort(function(a, b){
        var qa = cardQuality(a), qb = cardQuality(b);
        if (qa !== qb) return qa - qb;
        var ea = eqSet[Number(a.uid)] ? 0 : 1, eb = eqSet[Number(b.uid)] ? 0 : 1;
        if (ea !== eb) return ea - eb;
        return (Number(b.starLv)||0) - (Number(a.starLv)||0) || (Number(b.lv)||0) - (Number(a.lv)||0);
      });
      var prev = keepUid || Number(selTarget.value) || findOpenSoulUid(["SoulCardBreachPanelSkin", "SoulCardStrengthenPanelSkin", "SoulCardQuenchingPanelSkin", "SoulCardEvolvePanelSkin"]) || 0;
      selTarget.innerHTML = all.length
        ? all.map(function(c){ return "<option value='"+c.uid+"'>"+cardLabel(c, eqSet)+"</option>"; }).join("")
        : "<option value='0'>未找到红卡或超凡魂卡</option>";
      if (prev && selTarget.querySelector("option[value='"+prev+"']")) selTarget.value = String(prev);
      fillMaterialSelects();
    }

    async function runStep1(){
      if (running) return;
      var uid = Number(selTarget.value) || 0;
      var card = model.getSoulCardByUid(uid);
      if (!card) { slog("请先选择一张目标红卡"); return; }
      running = true;
      p.querySelector("#soc_step1").disabled = true;
      try {
        if (cardQuality(card) >= 8) {
          slog("该魂卡已是超凡魂卡，无需觉醒！请直接点第二步进行洗练或淬炼");
          return;
        }
        if (cardQuality(card) !== 7) {
          slog("当前选中不是红卡（品质" + cardQuality(card) + "），已停止");
          return;
        }
        var reserved = {};
        [Number(selM1.value), Number(selM2.value), Number(selM3.value)].forEach(function(u){ if (u > 0) reserved[u] = true; });

        // 1. 突破满星 5 星
        var targetStar = Number(cfg.SoulCardBaseConfig && cfg.SoulCardBaseConfig.starLimited) || 5;
        slog("开始第1步：" + cardName(card) + "（当前 " + (card.starLv || 0) + "星 +" + (card.lv || 0) + "）");
        while (running) {
          card = model.getSoulCardByUid(uid);
          if (!card) throw new Error("未读取到目标魂卡");
          if ((Number(card.starLv) || 0) >= targetStar) break;
          var pool = getSameRedPool(card);
          var nonReserved = pool.filter(function(c){ return !reserved[Number(c.uid)]; });
          var mat = (nonReserved.length ? nonReserved : pool)[0];
          if (!mat) throw new Error("同名红卡不足，无法继续突破（当前 " + card.starLv + "/" + targetStar + "星）");
          var prevStar = Number(card.starLv) || 0;
          slog("突破升星：" + prevStar + "星 → 消耗同名卡 uid=" + mat.uid);
          model.onSoulCardStarUpGrade(uid, [mat.uid]);
          var okStar = false;
          for (var w1 = 0; w1 < 30; w1++) {
            await slp(120);
            var curC = model.getSoulCardByUid(uid);
            if (curC && (Number(curC.starLv) || 0) > prevStar) { okStar = true; break; }
          }
          if (!okStar) throw new Error("突破升星超时未响应，已停止");
          await slp(120);
        }
        if (!running) { slog("已手动停止"); return; }
        card = model.getSoulCardByUid(uid);
        slog("突破完成：当前 " + card.starLv + "星，开始强化到 +20");

        // 2. 强化到 +20（区分：材料不足直接停；强化概率失败属正常现象，自动继续重试）
        var targetLv = 20, enhanceFails = 0, enhanceTries = 0;
        function levelUpOnceRpc(cardUid, costMap) {
          return new Promise(function(resolve) {
            var origRpc = model.Rpc, settled = false, delivered = false;
            var timer = setTimeout(function(){
              if (settled) return; settled = true;
              resolve({ timeout: true });
            }, 15000);
            model.Rpc = function(tag, payload, ok, fail) {
              if (Number(tag) !== 11101) return origRpc.apply(this, arguments);
              return origRpc.call(this, tag, payload, function(r) {
                if (delivered) return; delivered = true;
                if (ok) try { ok(r); } catch (_) {}
                if (!settled) { settled = true; clearTimeout(timer); resolve({ ok: !!(r && Number(r.result) === 0), reply: r }); }
              }, function(err) {
                if (delivered) return; delivered = true;
                if (fail) try { fail(err); } catch (_) {}
                if (!settled) { settled = true; clearTimeout(timer); resolve({ netErr: true, err: err }); }
              });
            };
            try {
              model.onSoulCardLevelUpGrade(cardUid, costMap);
            } catch (e) {
              if (!settled) { settled = true; clearTimeout(timer); resolve({ netErr: true, err: e }); }
            } finally {
              model.Rpc = origRpc;
            }
          });
        }
        while (running) {
          card = model.getSoulCardByUid(uid);
          if (!card) throw new Error("未读取到目标魂卡");
          var curLv = Number(card.lv) || 0;
          if (curLv >= targetLv) break;
          var limitLv = typeof model.getCardLimitLv === "function" ? Number(model.getCardLimitLv(card.id, card.starLv)) : 20;
          if (curLv >= limitLv) throw new Error("已达当前星级等级上限 +" + limitLv);
          if (typeof model.getStrengthenMaterial !== "function" || !g.OpenBoxModel || typeof g.OpenBoxModel.getItemCountById !== "function") throw new Error("魂卡材料接口未就绪");
          var costMap = model.getStrengthenMaterial(card.id, curLv);
          if (!costMap) throw new Error("魂卡强化材料不足（当前 +" + curLv + "/" + targetLv + "）");
          var costs = Object.keys(costMap).map(function(id){return {id:id, before:Number(g.OpenBoxModel.getItemCountById(id)), need:Number(costMap[id])};});
          if (!costs.length || costs.some(function(x){return !Number.isFinite(x.before)||!(x.need>0);})) throw new Error("魂卡材料数据不完整");
          if (costs.some(function(x){return x.before<x.need;})) throw new Error("魂卡强化材料不足（当前 +" + curLv + "）");
          enhanceTries++;
          var resLv = await levelUpOnceRpc(uid, costMap);
          if (!running) break;
          if (resLv.timeout || resLv.netErr) throw new Error("强化 +" + (curLv + 1) + " 请求未确认，请核对等级和材料，避免重复消耗");
          var reply=resLv.reply, code=reply && reply.result!=null ? Number(reply.result) : -1;
          if (code!==0 && code!==1) throw new Error("强化请求异常（结果码 " + code + "）" + (reply && reply.errInfo || ""));
          var synced=false, after;
          for (var poll=0;running && poll<100;poll++) {
            after=model.getSoulCardByUid(uid);
            if (!after) throw new Error("目标魂卡未找到");
            synced=code===0 ? Number(after.lv)>curLv : costs.some(function(x){return Number(g.OpenBoxModel.getItemCountById(x.id))<x.before;});
            if (synced) break;
            await slp(100);
          }
          if (!running) break;
          if (!synced) throw new Error((code===0?"等级":"强化失败后的材料扣减")+"未同步，请核对后继续"+(reply.errInfo?"（"+reply.errInfo+"）":""));
          if (code===1) {
            enhanceFails++;
            slog("冲击 +" + (curLv+1) + " 概率失败，已扣料，重新检查剩余材料（累计失败 " + enhanceFails + " 次）");
          } else {
            slog("强化成功：+" + after.lv + "/" + targetLv + "（累计尝试 " + enhanceTries + " 次，失败 " + enhanceFails + " 次）");
          }
          await slp(90);
        }
        if (!running) { slog("已手动停止"); return; }

        // 3. 觉醒成超凡魂卡（消耗 1 同名红卡 + 2 任意红卡 + 觉醒石）
        card = model.getSoulCardByUid(uid);
        var pCardCost = (cfg.SoulCardBaseConfig && cfg.SoulCardBaseConfig.promoteCardCost) || [1, 2];
        var needSame = Number(pCardCost[0]) || 1, needOther = Number(pCardCost[1]) || 2;
        var pItemCost = (cfg.SoulCardBaseConfig && cfg.SoulCardBaseConfig.promoteItemCost) || [];
        for (var ic = 0; ic < pItemCost.length; ic++) {
          var it = pItemCost[ic];
          if (g.OpenBoxModel && !g.OpenBoxModel.checkItemEnough(it.id, it.count, false)) {
            throw new Error("觉醒道具不足（itemId=" + it.id + "，需 " + it.count + "）");
          }
        }
        var usedUids = {}; usedUids[uid] = true;
        var sameUids = [], otherUids = [];
        var pickM1 = Number(selM1.value) || 0;
        if (pickM1 > 0 && !usedUids[pickM1] && model.getSoulCardByUid(pickM1)) {
          sameUids.push(pickM1); usedUids[pickM1] = true;
        }
        var sameAvail = getSameRedPool(card);
        for (var si = 0; si < sameAvail.length && sameUids.length < needSame; si++) {
          var su = Number(sameAvail[si].uid);
          if (!usedUids[su]) { sameUids.push(su); usedUids[su] = true; }
        }
        if (sameUids.length < needSame) throw new Error("觉醒所需同名红卡不足（需 " + needSame + " 张）");

        [Number(selM2.value) || 0, Number(selM3.value) || 0].forEach(function(mu){
          if (mu > 0 && otherUids.length < needOther && !usedUids[mu] && model.getSoulCardByUid(mu)) {
            otherUids.push(mu); usedUids[mu] = true;
          }
        });
        var anyAvail = getAnyRedPool(card);
        for (var ai = 0; ai < anyAvail.length && otherUids.length < needOther; ai++) {
          var au = Number(anyAvail[ai].uid);
          if (!usedUids[au]) { otherUids.push(au); usedUids[au] = true; }
        }
        if (otherUids.length < needOther) throw new Error("觉醒所需任意红卡不足（还缺 " + (needOther - otherUids.length) + " 张）");

        slog("开始觉醒超凡：消耗同名卡[" + sameUids.join(",") + "] + 任意红卡[" + otherUids.join(",") + "]");
        model.sendSoulCardPromote(uid, sameUids, otherUids);
        var okPromote = false;
        for (var w3 = 0; w3 < 35; w3++) {
          await slp(150);
          var curC3 = model.getSoulCardByUid(uid);
          if (curC3 && cardQuality(curC3) >= 8) { okPromote = true; break; }
        }
        if (!okPromote) throw new Error("觉醒超凡超时未确认，请在游戏内核对");
        refreshCardList(uid);
        slog("✅ 觉醒超凡完成并已停止！现在可点击「第二步：魂卡洗练与淬炼」");
      } catch (err) {
        slog("❌ 停止：" + (err && err.message || err));
      } finally {
        running = false;
        p.querySelector("#soc_step1").disabled = false;
      }
    }

    selTarget.onchange = fillMaterialSelects;
    p.querySelector("#soc_refresh").onclick = function(){ refreshCardList(Number(selTarget.value) || 0); slog("已刷新魂卡与材料列表"); };
    p.querySelector("#soc_step1").onclick = runStep1;
    p.querySelector("#soc_stop").onclick = function(){ running = false; slog("已请求停止"); };
    p.querySelector("#soc_step2").onclick = function(){
      var uid = Number(selTarget.value) || 0;
      if (!uid) { alert("请先选择目标魂卡"); return; }
      openSoulPanel(uid);
    };
    p.querySelector("#soc_close").onclick = function(){ running = false; p.remove(); };

    var dh = p.querySelector("#soc_drag"), drag = false, dx = 0, dy = 0;
    dh.onmousedown = function(e){ if (e.target.tagName === "BUTTON") return; drag = true; var r = p.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; p.style.right = "auto"; p.style.left = r.left + "px"; p.style.top = r.top + "px"; };
    window.addEventListener("mousemove", function(e){ if (!drag) return; p.style.left = (e.clientX - dx) + "px"; p.style.top = (e.clientY - dy) + "px"; });
    window.addEventListener("mouseup", function(){ drag = false; });

    refreshCardList();
  }

  var gemInlinePanel = null;
  function openGemPanel(parent) {
    if (gemInlinePanel) { parent.appendChild(gemInlinePanel); return; }
    var panel = document.createElement("div");
    panel.id = "yd_gem_panel";
    panel.style.cssText = "margin-top:10px;padding:12px;background:linear-gradient(145deg,#203226,#152219);color:#eaffed;border:1px solid #4b6652;border-radius:10px;font:12px/1.6 sans-serif";
    panel.innerHTML = "<style>#yd_gem_panel select{width:100%;box-sizing:border-box;margin-top:4px;padding:8px;background:#101c14;color:#eaffed;border:1px solid #52694d;border-radius:7px;font:13px sans-serif}#yd_gem_panel button{padding:10px 8px;border:1px solid #66896b;border-radius:8px;color:#eff8e9;background:#2b5136;font:bold 12px sans-serif;cursor:pointer}#yd_gem_panel button:disabled{opacity:.45;cursor:wait}#yd_gem_panel #yg_stop{background:#563429;border-color:#9b6a4a}</style>" +
      "<div style='color:#91e5dd;font-weight:bold;font-size:14px'>宝石养成</div><div style='color:#a8b9a7;margin:4px 0 12px'>用券购买并合成6级，再按组合逐级合成。</div>" +
      "<div style='display:grid;grid-template-columns:1fr 1fr;gap:10px'><label style='color:#c6d8bd'>双色组合<select id='yg_combo'></select></label><label style='color:#c6d8bd'>目标等级<select id='yg_level'></select></label></div>" +
      "<div style='display:grid;gap:8px;margin:14px 0'><button id='yg_buy'>① 用完宝石券 · 合成6级</button><div style='display:grid;grid-template-columns:2fr 1fr;gap:8px'><button id='yg_compose'>② 按组合合成</button><button id='yg_stop'>停止宝石</button></div></div>" +
      "<div id='yg_status' role='status' style='padding:8px 10px;border-radius:7px;background:#101b13;color:#ffd987;overflow-wrap:anywhere'>待启动</div><details style='margin-top:9px;color:#a4b79d'><summary style='cursor:pointer'>宝石执行记录</summary><pre id='yg_log' style='white-space:pre-wrap;overflow-wrap:anywhere;max-height:150px;overflow:auto;font:11px/1.5 monospace;color:#bed9c4'></pre></details>";
    gemInlinePanel = panel;
    parent.appendChild(panel);
    function sleep(ms) { return new Promise(function(resolve) { ydWorkerSetTimeout(resolve, ms); }); }
    function game() { var g = window.GameGlobalYDXZ; if (!g || !g.JewelModel || !g.OpenBoxModel) throw new Error("游戏数据未就绪"); return g; }
    function log(text) { var el = panel.querySelector("#yg_log"); el.textContent = (el.textContent + text + "\n").split("\n").slice(-100).join("\n"); el.scrollTop = el.scrollHeight; panel.querySelector("#yg_status").textContent = text; uiLog("宝石：" + text, "info"); }
    function isRunning() { return ACTIVE.gem && !STOP.gem && !!document.getElementById("yd_console_box"); }
    function invokeRpc(start, label) {
      return new Promise(function(resolve, reject) {
        var settled = false;
        var timer = setTimeout(function() { if (!settled) { settled = true; reject(new Error(label + "超时，不自动重发")); } }, 15000);
        function finish(err, reply) { if (settled) return; settled = true; clearTimeout(timer); if (err) reject(err); else if (!reply || reply.error || (reply.result !== undefined && Number(reply.result) !== 0)) reject(new Error(label + "失败：" + JSON.stringify(reply))); else resolve(reply); }
        try { start(function(r) { finish(null, r); }, function(e) { finish(e || new Error(label + "失败")); }); } catch (e) { finish(e); }
      });
    }
    var GEM_COLORS = ["", "红", "黄", "蓝", "绿"];
    var GEM_COMBOS = [[1, 3], [3, 2], [3, 4], [1, 4], [1, 2], [2, 4]];
    var gemComboIndex = 0;
    var gemTargetLevel = 7;

    function gemComboText() {
        var combo = GEM_COMBOS[gemComboIndex];
        return GEM_COLORS[combo[0]] + GEM_COLORS[combo[1]];
    }

    async function runGemBuyAll(token) {
        var g = game();
        var shop = g.Config.KnightsShopConfig && g.Config.KnightsShopConfig[3];
        if (!shop || !shop.goods) throw new Error("宝石商城未就绪，请先打开宝石界面");
        var goodsId = null;
        for (var i = 0; i < shop.goods.length; i++) {
            var goods = g.Config.KnightsShopGoodsConfig[shop.goods[i]];
            if (goods && Array.isArray(goods.costId) && goods.costId.indexOf(10800000) >= 0) {
                goodsId = shop.goods[i];
                break;
            }
        }
        if (!goodsId) throw new Error("未找到宝石券商品");
        var gc = g.Config.KnightsShopGoodsConfig[goodsId];
        var unit = Number(gc.costCount && gc.costCount[0]) || 1;
        var tickets = Number(g.OpenBoxModel.getItemCountById(10800000)) || 0;
        var count = Math.floor(tickets / unit);
        if (count <= 0) throw new Error("宝石券不足");
        log("宝石买光：可买 " + count + " 个(单价" + unit + "券)，每次 999");
        var perBatch = 999;
        var purchased = 0;
        while (isRunning(token) && purchased < count) {
            var batch = Math.min(perBatch, count - purchased);
            var reply = await invokeRpc(function (resolve, reject) {
                g.OpenBoxModel.Rpc(10020, { index: goodsId, count: batch }, resolve, reject);
            }, "宝石购买");
            if (!reply || reply.error || (reply.result !== undefined && Number(reply.result) !== 0)) {
                log("购买失败:" + (reply && (reply.error || reply.result)) + "，已买 " + purchased);
                break;
            }
            purchased += batch;
            log("已购买 " + purchased + "/" + count + "（本次" + batch + "）");
            await sleep(90);
        }
        log("购买结束，共 " + purchased + " 个，等待到账后合成6级");
        await sleep(900);
        if (!isRunning(token)) return;
        await invokeRpc(function (resolve, reject) {
            g.JewelModel.Rpc(10014, { level: 6 }, resolve, reject);
        }, "合成6级");
        log("已合成到6级");
    }

    async function runGemCombine(token) {
        var g = game();
        var combo = GEM_COMBOS[gemComboIndex];
        var colorA = combo[0], colorB = combo[1];
        var comboName = GEM_COLORS[colorA] + GEM_COLORS[colorB];
        log("双色合成开始: " + comboName);
        var targetId = findTargetGemId(7, colorA, colorB);
        if (!targetId) { log("没有 7 级 " + comboName + " 配方"); return; }
        for (var level = 7; level <= gemTargetLevel && isRunning(token); level++) {
            if (level > 7) {
                targetId = findNextLevelTarget(targetId, level);
                if (!targetId) { log(level + "级找不到升级配方"); return; }
            }
            var rounds = 0;
            while (isRunning(token)) {
                var row = g.Config.KnightsGemConfig[targetId];
                if (!row || !row.composeCost) break;
                var enough = true;
                for (var ci = 0; ci < row.composeCost.length; ci++) {
                    var cost = row.composeCost[ci];
                    if ((g.JewelModel.getItemCountById(cost.id) || 0) < cost.count) { enough = false; break; }
                }
                if (!enough) { log(level + "级 " + comboName + " 材料不足，跳过"); break; }
                var beforeCounts = {};
                row.composeCost.forEach(function(cost) { beforeCounts[cost.id] = g.JewelModel.getItemCountById(cost.id) || 0; });
                var reply = await invokeRpc(function (resolve, reject) {
                    g.JewelModel.Rpc(10015, { id: targetId }, resolve, reject);
                }, level + "级合成");
                if (!reply || reply.error || (reply.result !== undefined && Number(reply.result) !== 0)) {
                    log(level + "级合成失败:" + (reply && (reply.error || reply.result)));
                    return;
                }
                var changed = row.composeCost.some(function(cost) { return (g.JewelModel.getItemCountById(cost.id) || 0) < beforeCounts[cost.id]; });
                if (!changed) throw new Error("合成后材料未减少，停止以避免重复请求，请刷新游戏核对");
                rounds++;
                log("合成" + level + "级 " + comboName + " 第" + rounds + "次");
                await sleep(90);
            }
        }
        log("双色合成结束");
    }

    function findTargetGemId(level, colorA, colorB) {
        var g = game();
        var cfg = g.Config.KnightsGemConfig;
        for (var id in cfg) {
            var row = cfg[id];
            if (!row || row.quality !== level) continue;
            if (!row.composeCost || !row.composeCost.length) continue;
            var colors = {};
            var ok = true;
            for (var ci = 0; ci < row.composeCost.length; ci++) {
                var cost = row.composeCost[ci];
                var mat = cfg[cost.id];
                if (!mat || mat.colour == null) { ok = false; break; }
                colors[mat.colour] = (colors[mat.colour] || 0) + cost.count;
            }
            if (!ok) continue;
            var keys = Object.keys(colors).map(Number);
            if (keys.length === 2 && keys.indexOf(colorA) >= 0 && keys.indexOf(colorB) >= 0) return Number(id);
        }
        return null;
    }

    function findNextLevelTarget(prevTargetId, level) {
        var g = game();
        var cfg = g.Config.KnightsGemConfig;
        for (var id in cfg) {
            var row = cfg[id];
            if (!row || row.quality !== level) continue;
            if (!row.composeCost || !row.composeCost.length) continue;
            for (var ci = 0; ci < row.composeCost.length; ci++) {
                if (row.composeCost[ci].id === prevTargetId) return Number(id);
            }
        }
        return null;
    }

    var comboSelect = panel.querySelector("#yg_combo"), levelSelect = panel.querySelector("#yg_level");
    GEM_COMBOS.forEach(function(c, i) { var o = document.createElement("option"); o.value = i; o.textContent = GEM_COLORS[c[0]] + GEM_COLORS[c[1]]; comboSelect.appendChild(o); });
    [7, 8, 9, 10].forEach(function(lv) { var o = document.createElement("option"); o.value = lv; o.textContent = lv + "级"; levelSelect.appendChild(o); });
    try { var saved = JSON.parse(localStorage.getItem("yd_console_gem_v1") || "{}"); if (GEM_COMBOS[saved.combo]) gemComboIndex = Number(saved.combo); if ([7,8,9,10].indexOf(Number(saved.level)) >= 0) gemTargetLevel = Number(saved.level); } catch (e) {}
    comboSelect.value = gemComboIndex; levelSelect.value = gemTargetLevel;
    async function start(fn) {
      if (ACTIVE.gem || !featureAllowed("gemPanel")) return;
      gemComboIndex = Number(comboSelect.value); gemTargetLevel = Number(levelSelect.value);
      try { localStorage.setItem("yd_console_gem_v1", JSON.stringify({combo:gemComboIndex,level:gemTargetLevel})); } catch (e) {}
      STOP.gem = false; ACTIVE.gem = true; comboSelect.disabled = levelSelect.disabled = true;
      panel.querySelector("#yg_buy").disabled = panel.querySelector("#yg_compose").disabled = true;
      try { await fn(); log(STOP.gem ? "任务已停止" : "本次任务结束"); } catch (e) { log("已停止：" + (e.message || e)); } finally { ACTIVE.gem = false; comboSelect.disabled = levelSelect.disabled = false; panel.querySelector("#yg_buy").disabled = panel.querySelector("#yg_compose").disabled = false; }
    }
    panel.querySelector("#yg_buy").onclick = function() { start(runGemBuyAll); };
    panel.querySelector("#yg_compose").onclick = function() { start(runGemCombine); };
    panel.querySelector("#yg_stop").onclick = function() { STOP.gem = true; log("已请求停止，等待当前请求返回"); };
  }

  var NAME = { chestExchange:"一键开箱", chess:"千里独行", bulwark: "上古自动化", bulwarkFire: "上古自动用气", dragonTD: "密卷伏龙全自动", arenaPvp: "角斗场全自动", starWish: "海底寻宝", petSkill: "魔兽技能洗练", gem: "宝石", chest: "开箱", artifact: "神器锻造", artifactCompose: "神器合成", norm: "普通骰子", gold: "黄金骰子", claim: "领取奖励", equipRefine: "一键精炼", redeemCodes: "兑换码" };
  NAME.petGrowth = "魔兽定向进阶强化";
  var STOP_LABELS = {
    bulwarkFire: "停止自动用气",
    starWish: "停止海底寻宝",
    chest: "停止开箱",
    artifact: "停止神器锻造",
    artifactCompose: "停止神器合成",
    norm: "停止普通骰子",
    gold: "停止黄金骰子",
    chestExchange: "停止一键开箱",
    equipRefine: "停止一键精炼",
    redeemCodes: "停止领取兑换码"
  };
  function findBulwarkBattleView(){
    var root=window.egret&&window.egret.MainContext&&window.egret.MainContext.instance&&window.egret.MainContext.instance.stage;
    if(!root)return null;
    var stack=[root];
    while(stack.length){
      var n=stack.pop(),cls="";
      try{cls=window.egret.getQualifiedClassName(n);}catch(_){}
      if(!n._close&&(cls==="BulwarkBattlePanel"||String(n.skinName||"")==="BulwarkBattlePanelSkin"))return n;
      var ch=n.$children||n.children;
      if(ch)for(var i=0;i<ch.length;i++)stack.push(ch[i]);
    }
    return null;
  }
  async function buyBulwarkFirePack(g, wantQty){
    var m=g&&g.BulwarkModel,act=m&&typeof m.getActivityData==="function"&&m.getActivityData();
    var giftCfg=act&&typeof act.getGiftCfg==="function"&&act.getGiftCfg();
    var pkgCfg=g&&g.Config&&g.Config.KnightsPackageConfig||{};
    var goodsCfg=g&&g.Config&&g.Config.KnightsShopGoodsConfig||{};
    if(!giftCfg)return {ok:false,msg:"未读取到上古礼包配置"};
    var candidates=[];
    for(var k in giftCfg){
      var row=giftCfg[k];if(!row)continue;
      var shopId=Number(row.shopId)||0,pkg=pkgCfg[shopId];
      if(!pkg||!Array.isArray(pkg.item))continue;
      var idx=pkg.item.indexOf(15460006);
      if(idx<0)continue;
      var goods=goodsCfg[pkg.ShopGoodsId];if(!goods)continue;
      var limit=Number(row.limit)||0;
      var bought=typeof act.getGiftBuyCount==="function"?Number(act.getGiftBuyCount(shopId))||0:0;
      var rem=limit>0?Math.max(0,limit-bought):9999;
      if(limit>0&&rem<=0)continue;
      var rewardNum=Array.isArray(pkg.count)?Number(pkg.count[idx])||1:1;
      candidates.push({shopId:shopId,goodsId:Number(goods.id)||0,payId:Number(goods.payId)||0,rem:rem,rewardNum:rewardNum});
    }
    if(!candidates.length)return {ok:false,msg:"上古补气礼包已售罄或未找到含15460006礼包"};
    candidates.sort(function(a,b){return (b.rewardNum-a.rewardNum)||(b.payId-a.payId);});
    var pick=candidates[0];
    var qty=Math.max(1,Math.min(99,Number(wantQty)||99,pick.rem));
    var before=Number(g.OpenBoxModel&&g.OpenBoxModel.getItemCountById(15460006))||0;
    if(pick.payId>0){
      var rm=g.RechargeModel;
      var recharge=(rm&&typeof rm.applyVoucherPayResult==="function")?rm:(rm&&rm.constructor&&typeof rm.constructor.applyVoucherPayResult==="function"?rm.constructor:null);
      var user=window.UserInfo&&window.UserInfo.openId,sid=window.UserInfo&&window.UserInfo.ServerID,actor=String(g.actorModel&&g.actorModel.actorID||"");
      if(!window.VOUCHER_API||typeof window.fetch!=="function"||!recharge||!user||!sid||!actor){
        return {ok:false,msg:"代金券静默支付接口未就绪，未弹窗购买"};
      }
      try{
        var resp=await window.fetch(window.VOUCHER_API,{
          method:"POST",
          headers:{"Content-Type":"application/json"},
          signal:typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function"?AbortSignal.timeout(30000):undefined,
          body:JSON.stringify({action:"pay",key:window.VOUCHER_KEY||"",username:user,playerId:actor,payId:pick.payId,count:qty,serverId:Number(sid)})
        });
        var reply=await resp.json(),d=reply&&reply.data;
        if(reply&&reply.ok===false)return {ok:false,msg:String(reply.msg||"代金券支付失败")};
        if(!resp.ok||!reply||!reply.ok||!d||Number(d.payId)!==pick.payId||Number(d.count)!==qty||String(d.playerId)!==actor){
          return {ok:false,msg:"代金券购买回执未确认，请核对订单"};
        }
        recharge.applyVoucherPayResult(d,pick.payId,qty);
      }catch(e){
        return {ok:false,msg:e&&e.message?e.message:String(e)};
      }
    }else if(g.OpenBoxModel&&typeof g.OpenBoxModel.sendBuyGoods==="function"){
      g.OpenBoxModel.sendBuyGoods(pick.goodsId,qty);
    }else{
      return {ok:false,msg:"未找到可用的礼包购买接口"};
    }
    var after=before;
    for(var w=0;w<40;w++){
      await (typeof wait==="function"?wait(150):new Promise(function(r){setTimeout(r,150);}));
      after=Number(g.OpenBoxModel&&g.OpenBoxModel.getItemCountById(15460006))||0;
      if(after>before)break;
    }
    if(after>before)return {ok:true,qty:qty,gained:after-before,now:after};
    return {ok:false,msg:"购买礼包×"+qty+"后库存未增加，请核对到账"};
  }
  async function runBulwarkAutoFire(){
    uiLog("已开启上古自动用气（手打专用）：有气自动放 · 不足100%自动补气 · 没道具自动买礼包×99","info");
    var lastUiAt=0,lastChargeAt=0,buyCooldownUntil=0;
    try{
      while(!STOP.bulwarkFire&&__consoleAllowed()&&featureAllowed("bulwarkFire")&&document.getElementById("yd_console_box")===box){
        var view=findBulwarkBattleView();
        var game=view&&view.game;
        var fire=game&&game.fire;
        var g0=window.GameGlobalYDXZ;
        var inOpeningLose=false;
        try{
          var bs=window.YDBulwark&&window.YDBulwark.getStatus&&window.YDBulwark.getStatus();
          var rd=Number(g0&&g0.BulwarkModel&&g0.BulwarkModel.info&&g0.BulwarkModel.info.round)||0;
          if(bs&&bs.running&&bs.mode==="opening"&&rd>=2)inOpeningLose=true;
        }catch(_){}
        if(fire&&game.result===0&&!game._isPause&&!inOpeningLose){
          var now=Date.now();
          var cap=Number(fire.capacity)||0;
          var ene=Number(fire.energy)||0;
          var itemCnt=Number(g0&&g0.OpenBoxModel&&g0.OpenBoxModel.getItemCountById(15460006))||0;
          // 1. 气不足100%时自动补气；补气道具(15460006)用完时自动买礼包×99
          if(cap>0&&ene<cap&&!fire.waiting&&now-lastChargeAt>=600){
            if(itemCnt<=0&&now>=buyCooldownUntil){
              uiLog("补气道具不足，自动购买上古补气礼包 ×99…","info");
              var buyRes=await buyBulwarkFirePack(g0,99);
              if(buyRes.ok){
                itemCnt=buyRes.now;
                uiLog("已自动购买补气礼包 ×"+buyRes.qty+"（获得 +"+buyRes.gained+"，当前库存 "+buyRes.now+"）","info");
              }else{
                buyCooldownUntil=Date.now()+10000;
                uiLog("自动买补气礼包未成功："+buyRes.msg+"（10秒后重试）","warn");
              }
            }
            if(itemCnt>0&&!STOP.bulwarkFire&&game.result===0&&!fire.waiting){
              lastChargeAt=Date.now();
              try{
                await fire.charge();
                itemCnt=Number(g0&&g0.OpenBoxModel&&g0.OpenBoxModel.getItemCountById(15460006))||0;
              }catch(_){}
            }
          }
          // 2. 持续按住释放万法无竭
          var cost=fire.levelConfig?Number(fire.levelConfig.frameCost)||1:1;
          if(game.result===0&&!game._isPause&&fire.energy>=cost&&!fire.active){
            try{fire.hold(true);if(typeof view.updateFireUI==="function")view.updateFireUI();}catch(_){}
          }
          if(now-lastUiAt>=600){
            lastUiAt=now;
            st.textContent="上古自动用气中：Lv."+(fire.level||1)+" · 能量 "+Math.floor(fire.energy||0)+"/"+cap+" · 补气道具 "+itemCnt;
          }
        }else{
          var now2=Date.now();
          if(now2-lastUiAt>=1000){
            lastUiAt=now2;
            st.textContent=inOpeningLose?"上古自动用气：刷开局速败阶段自动避让":"上古自动用气已待命：进入上古战斗后自动释放+补气";
          }
        }
        await (typeof wait==="function"?wait(150):new Promise(function(r){setTimeout(r,150);}));
      }
    }finally{
      try{
        var vEnd=findBulwarkBattleView();
        if(vEnd&&vEnd.game&&vEnd.game.fire){
          vEnd.game.fire.hold(false);
          if(typeof vEnd.updateFireUI==="function")vEnd.updateFireUI();
        }
      }catch(_){}
      uiLog("已停止上古自动用气","warn");
    }
  }
  var FN = { chestExchange:runChestExchange, bulwarkFire: runBulwarkAutoFire, chest: runChest, artifact: runArtifact, norm: runNormDice, gold: runGoldDice, claim: runClaimRewards, equipRefine: runEquipRefine, redeemCodes: runRedeemCodes };
  var bulwarkLoading=null;
  async function openBulwarkConsole(){
    if(!__consoleAllowed()||!featureAllowed("bulwark"))return;
    window.__YD_BULWARK_CONSOLE_HOST__={
      canRun:function(){return document.getElementById("yd_console_box")===box&&__consoleAllowed()&&featureAllowed("bulwark");},
      onStatus:function(info){var changed=!!ACTIVE.bulwark!==!!info.running;ACTIVE.bulwark=!!info.running;STOP.bulwark=!info.running;if(changed){refreshStatus();renderConsole();}if(info.running)st.textContent="上古："+info.action;}
    };
    var oldEntry=document.getElementById("yd_bulwark_launcher");if(oldEntry)oldEntry.remove();
    if(window.YDBulwark&&window.YDBulwark.version==="console-v22-nezha4-lv6"){window.YDBulwark.openPanel();return;}
    if(!bulwarkLoading){
      st.textContent="正在加载上古阵容与技能配置…";
      bulwarkLoading=(async function(){
        var urls=[
          "https://gh-proxy.com/https://raw.githubusercontent.com/15279676722/mytool-dist/b6d6acf18a989bfdd8c306a5412aed654f42a8ca/bulwark.protected.js",
          "https://cdn.jsdelivr.net/gh/15279676722/mytool-dist@b6d6acf18a989bfdd8c306a5412aed654f42a8ca/bulwark.protected.js",
          "https://raw.githubusercontent.com/15279676722/mytool-dist/b6d6acf18a989bfdd8c306a5412aed654f42a8ca/bulwark.protected.js"
        ];
        var code="",lastErr=null;
        for(var ui=0;ui<urls.length;ui++){
          try{var r=await fetch(urls[ui],{cache:"no-store"});if(r.ok){code=await r.text();if(code&&code.length>1000)break;}else lastErr=new Error("HTTP "+r.status);}catch(er){lastErr=er;}
        }
        if(!code)throw lastErr||new Error("上古脚本拉取失败");
        if(document.getElementById("yd_console_box")!==box)return;
        (0,window.eval)(code);uiLog("已打开上古战场全自动策略面板","info");
      })().catch(function(e){st.textContent="上古加载失败："+e.message;uiLog(st.textContent,"error");}).finally(function(){bulwarkLoading=null;});
    }
    await bulwarkLoading;
  }
  var dragonTDLoading=null;
  async function openDragonTDConsole(){
    if(!__consoleAllowed()||!featureAllowed("dragonTD"))return;
    window.__YD_DRAGONT_CONSOLE_HOST__={
      canRun:function(){return document.getElementById("yd_console_box")===box&&__consoleAllowed()&&featureAllowed("dragonTD");},
      onStatus:function(info){var changed=!!ACTIVE.dragonTD!==!!info.running;ACTIVE.dragonTD=!!info.running;STOP.dragonTD=!info.running;if(changed){refreshStatus();renderConsole();}if(info.running)st.textContent="密卷伏龙："+info.action;}
    };
    if(window.YDDragonTD&&window.YDDragonTD.version==="dragontd-v5"){window.YDDragonTD.openPanel();return;}
    if(!dragonTDLoading){
      st.textContent="正在加载密卷伏龙全自动模块…";
      dragonTDLoading=(async function(){
        var urls=[
          "https://cdn.jsdelivr.net/gh/15279676722/mytool-dist@7b95e6c13e95fe13c749756976d847bc496c9407/dragontd.protected.js",
          "https://raw.githubusercontent.com/15279676722/mytool-dist/7b95e6c13e95fe13c749756976d847bc496c9407/dragontd.protected.js"
        ];
        var code="",lastErr=null;
        for(var ui=0;ui<urls.length;ui++){
          try{var r=await fetch(urls[ui],{cache:"no-store"});if(r.ok){code=await r.text();if(code&&code.length>1000)break;}else lastErr=new Error("HTTP "+r.status);}catch(er){lastErr=er;}
        }
        if(!code)throw lastErr||new Error("密卷伏龙脚本拉取失败");
        if(document.getElementById("yd_console_box")!==box)return;
        (0,window.eval)(code);uiLog("已打开密卷伏龙全自动：普通/困难/地狱自动配装+走位+选词条","info");
      })().catch(function(e){st.textContent="密卷伏龙加载失败："+e.message;uiLog(st.textContent,"error");}).finally(function(){dragonTDLoading=null;});
    }
    await dragonTDLoading;
  }
  var arenaPvpLoading=null;
  async function openArenaPvpConsole(tabKey){
    if(!__consoleAllowed()||!featureAllowed("arenaPvp"))return;
    window.__YD_ARENA_PVP_HOST__={
      canRun:function(){return document.getElementById("yd_console_box")===box&&__consoleAllowed()&&featureAllowed("arenaPvp");},
      onStatus:function(info){var changed=!!ACTIVE.arenaPvp!==!!info.running;ACTIVE.arenaPvp=!!info.running;STOP.arenaPvp=!info.running;if(changed){refreshStatus();renderConsole();}if(info.running)st.textContent="角斗场："+info.action;}
    };
    if(window.YDArenaPvP&&window.YDArenaPvP.version==="arena-pvp-v12"){window.YDArenaPvP.openPanel(tabKey);return;}
    if(!arenaPvpLoading){
      st.textContent="正在加载角斗场5大PK全自动模块…";
      arenaPvpLoading=(async function(){
        var urls=[
          "https://cdn.jsdelivr.net/gh/15279676722/mytool-dist@624da4b91ea54c975fad60ab4f885fb22cf56e1e/arena_pvp.protected.js",
          "https://raw.githubusercontent.com/15279676722/mytool-dist/624da4b91ea54c975fad60ab4f885fb22cf56e1e/arena_pvp.protected.js"
        ];
        var code="",lastErr=null;
        for(var ui=0;ui<urls.length;ui++){
          try{var r=await fetch(urls[ui],{cache:"no-store"});if(r.ok){code=await r.text();if(code&&code.length>1000)break;}else lastErr=new Error("HTTP "+r.status);}catch(er){lastErr=er;}
        }
        if(!code)throw lastErr||new Error("角斗场模块拉取失败");
        if(document.getElementById("yd_console_box")!==box)return;
        (0,window.eval)(code);
        if(tabKey&&window.YDArenaPvP)window.YDArenaPvP.openPanel(tabKey);
        uiLog("已打开角斗场5大PK全自动总控","info");
      })().catch(function(e){st.textContent="角斗场加载失败："+e.message;uiLog(st.textContent,"error");}).finally(function(){arenaPvpLoading=null;});
    }
    await arenaPvpLoading;
  }
  var chessOwner=null;
  var activityTab=-1,drawPanels={};
  STOP.eggDraw=STOP.moonDraw=STOP.starWish=STOP.spellUpgrade=false;
  ACTIVE.eggDraw=ACTIVE.moonDraw=ACTIVE.starWish=ACTIVE.spellUpgrade=false;
  NAME.spellUpgrade="法术一键升级";
  STOP_LABELS.spellUpgrade="停止法术升级";

  function analyzeSpellNeeds(){
    var g=window.GameGlobalYDXZ,ob=g&&g.OpenBoxModel,wm=g&&g.WarlordModel,cfg=g&&g.Config||{};
    if(!ob||!wm||typeof wm.getWarlordList!=="function")throw new Error("群雄/背包模块未就绪，请先进入游戏");
    var itemsCfg=cfg.KnightsItemConfig||{},selCfg=cfg.KnightsUseItemSelectConfig||{};
    function txt(v,fb){try{return (window.CommonUtils&&CommonUtils.ConvertLanguageToText&&CommonUtils.ConvertLanguageToText(v))||(cfg.KnightsLangConfig&&cfg.KnightsLangConfig[v])||String(v||fb||"");}catch(e){return String(fb||"");}}
    var randomPacks=[],purplePacks=[],bluePacks=[];
    var purpleOptByFrag={},blueOptByFrag={};
    Object.keys(itemsCfg).forEach(function(k){
      var it=itemsCfg[k];if(!it)return;
      var nm=txt(it.name,"");
      if(!/法术/.test(nm)||!/包|箱|袋|卡/.test(nm))return;
      var cnt=Number(ob.getItemCountById(it.id))||0;
      if(Number(it.useType)===5){
        var sRow=selCfg[it.useArg];
        var opts=Array.isArray(sRow&&(sRow.rewards||sRow.items||sRow.selects))?(sRow.rewards||sRow.items||sRow.selects):[];
        var has3=opts.some(function(o){return Number(o&&o.count)>=3;});
        var packInfo={id:Number(it.id),name:nm,count:cnt,opts:opts};
        if(has3||/卡牌选择包/.test(nm)){
          purplePacks.push(packInfo);
          opts.forEach(function(o,idx){
            var fid=Number(o&&(o.id||o.itemId));if(!fid)return;
            if(!purpleOptByFrag[fid])purpleOptByFrag[fid]={packId:packInfo.id,idx:idx,give:Number(o.count)||1};
          });
        }else if(/精良/.test(nm)||opts.length){
          bluePacks.push(packInfo);
          opts.forEach(function(o,idx){
            var fid=Number(o&&(o.id||o.itemId));if(!fid)return;
            if(!blueOptByFrag[fid])blueOptByFrag[fid]={packId:packInfo.id,idx:idx,give:Number(o.count)||1};
          });
        }
      }else if(Number(it.useType)>0&&/随机|包|箱|袋/.test(nm)){
        randomPacks.push({id:Number(it.id),name:nm,count:cnt});
      }
    });
    function fragIdOf(c){
      var list=[].concat(c.activateCost||[]);
      var sk=Object.keys(c.starUpCost||{});if(sk.length)list=list.concat(c.starUpCost[sk[0]]||[]);
      var lk=Object.keys(c.levelUpCost||{});if(lk.length)list=list.concat(c.levelUpCost[lk[0]]||[]);
      for(var i=0;i<list.length;i++){var id=Number(list[i]&&list[i].id);if(id>0&&(purpleOptByFrag[id]||blueOptByFrag[id]))return id;}
      for(var j=0;j<list.length;j++){var id2=Number(list[j]&&list[j].id);if(id2>0&&id2!==101&&id2!==102&&id2!==15500002)return id2;}
      return 0;
    }
    function costFor(map,lv,fid){
      var keys=Object.keys(map||{}).map(Number).filter(function(n){return !isNaN(n);}).sort(function(a,b){return a-b;});
      for(var i=0;i<keys.length;i++){
        if(keys[i]>=lv){
          var arr=map[keys[i]]||[];
          for(var j=0;j<arr.length;j++)if(Number(arr[j].id)===fid)return Number(arr[j].count)||0;
          return 0;
        }
      }
      return 0;
    }
    var spells=[];
    (wm.getWarlordList()||[]).forEach(function(w){
      var c=w&&(w.Config||w.config);if(!c)return;
      var fid=fragIdOf(c);
      var isSpell=Number(c.type)===3||!!(fid&&(purpleOptByFrag[fid]||blueOptByFrag[fid]));
      if(!isSpell||!fid)return;
      var isBlue=!!blueOptByFrag[fid]||(purpleOptByFrag[fid]&&purpleOptByFrag[fid].give>=3);
      var actNeed=0;
      if(!(Number(w.uid)>0)&&Array.isArray(c.activateCost)){
        c.activateCost.forEach(function(x){if(Number(x.id)===fid)actNeed+=Number(x.count)||0;});
      }
      var curLv=Number(w.uid)>0?(Number(w.lv||w.level)||0):0;
      var curStar=Number(w.uid)>0?(Number(w.star)||0):0;
      var lvKeys=Object.keys(c.levelUpCost||{}).map(Number).filter(function(n){return !isNaN(n);});
      var stKeys=Object.keys(c.starUpCost||{}).map(Number).filter(function(n){return !isNaN(n);});
      var maxLv=lvKeys.length?Math.max.apply(null,lvKeys):curLv;
      var maxStar=stKeys.length?Math.max.apply(null,stKeys):curStar;
      var lvNeed=0;for(var l=curLv;l<maxLv;l++)lvNeed+=costFor(c.levelUpCost,l,fid);
      var stNeed=0;for(var s=curStar;s<maxStar;s++)stNeed+=costFor(c.starUpCost,s,fid);
      var have=Number(ob.getItemCountById(fid))||0;
      var totalReq=actNeed+lvNeed+stNeed;
      var need=Math.max(0,totalReq-have);
      spells.push({w:w,id:w.id,name:txt(c.name,"#"+w.id),fid:fid,isBlue:isBlue,curLv:curLv,maxLv:maxLv,curStar:curStar,maxStar:maxStar,have:have,need:need});
    });
    var haveRandom=randomPacks.reduce(function(s,p){return s+p.count;},0);
    var havePurple=purplePacks.reduce(function(s,p){return s+p.count;},0);
    var haveBlue=bluePacks.reduce(function(s,p){return s+p.count;},0);
    var needPurple=0,needBlue=0,blueRem=0,blueTriples=0;
    spells.forEach(function(sp){
      if(sp.need<=0)return;
      if(sp.isBlue){needBlue+=sp.need;blueRem+=sp.need%3;blueTriples+=Math.floor(sp.need/3);}
      else{needPurple+=sp.need;}
    });
    var remBlueAfterBluePack=Math.max(0,needBlue-haveBlue);
    var purpleForBlue=0;
    if(remBlueAfterBluePack>0){
      var bLeft=haveBlue;
      var modUsed=Math.min(bLeft,blueRem);bLeft-=modUsed;
      var modLeft=blueRem-modUsed;
      var triNeed=Math.max(0,blueTriples-Math.floor(bLeft/3));
      purpleForBlue=triNeed+Math.ceil(modLeft/3);
    }
    var reqPurple=needPurple+purpleForBlue;
    var enough=havePurple>=reqPurple;
    var missingPurple=Math.max(0,reqPurple-havePurple);
    return {spells:spells,randomPacks:randomPacks,purplePacks:purplePacks,bluePacks:bluePacks,purpleOptByFrag:purpleOptByFrag,blueOptByFrag:blueOptByFrag,haveRandom:haveRandom,havePurple:havePurple,haveBlue:haveBlue,needPurple:needPurple,needBlue:needBlue,reqPurple:reqPurple,enough:enough,missingPurple:missingPurple};
  }

  function spellSummaryText(rep){
    var unmax=rep.spells.filter(function(s){return s.need>0;});
    if(!unmax.length)return "全部 "+rep.spells.length+" 个法术已满级满星！";
    var head="法术缺口（共 "+unmax.length+"/"+rep.spells.length+" 未满）：稀有缺 "+rep.needPurple+" 张，精良缺 "+rep.needBlue+" 张｜背包：随机包 "+rep.haveRandom+"，紫包 "+rep.havePurple+"，蓝包 "+rep.haveBlue+"｜";
    if(rep.enough)return head+"✅ 足够全部拉满！";
    return head+"❌ 暂不够拉满，还差约 "+rep.missingPurple+" 个紫包（法术卡牌选择包）";
  }

  async function runSpellUpgradeAuto(mode){
    if(ACTIVE.spellUpgrade)return;
    ACTIVE.spellUpgrade=true;STOP.spellUpgrade=false;refreshStatus();renderConsole();
    var st=document.getElementById("yd_status")||{};
    try{
      var g=window.GameGlobalYDXZ,ob=g&&g.OpenBoxModel,wm=g&&g.WarlordModel;
      if(mode==="check"){
        var rep0=analyzeSpellNeeds();
        var msg0=spellSummaryText(rep0);
        st.textContent=msg0;uiLog(msg0,rep0.enough?"success":"warn");
        rep0.spells.filter(function(s){return s.need>0;}).slice(0,25).forEach(function(s){
          uiLog("  · "+(s.isBlue?"[蓝]":"[紫]")+" "+s.name+"（Lv."+s.curLv+"/"+s.maxLv+" "+s.curStar+"★/"+s.maxStar+"★）：缺 "+s.need+" 张","info");
        });
        return;
      }
      var forceAvg=(mode==="avg");
      // 1. 先开光随机法术包
      var rep=analyzeSpellNeeds();
      var randOpened=0;
      for(var i=0;i<rep.randomPacks.length&&!STOP.spellUpgrade;i++){
        var rp=rep.randomPacks[i];
        while(!STOP.spellUpgrade){
          var cnt=Number(ob.getItemCountById(rp.id))||0;if(cnt<=0)break;
          var batch=Math.min(cnt,99);
          st.textContent="法术升级：正在开随机包 "+rp.name+" ×"+batch+"…";
          await new Promise(function(res){ob.Rpc(10025,{index:rp.id,count:batch,selects:null},res,res);});
          randOpened+=batch;
          await new Promise(function(r){setTimeout(r,260);});
        }
      }
      if(randOpened>0)uiLog("法术升级：已开完随机法术包 ×"+randOpened,"success");
      // 2. 重新核算精确缺口
      rep=analyzeSpellNeeds();
      var msg=spellSummaryText(rep);
      st.textContent=msg;uiLog(msg,rep.enough?"success":"warn");
      var unmax=rep.spells.filter(function(s){return s.need>0;});
      if(!unmax.length)return;
      if(!rep.enough&&!forceAvg){
        unmax.forEach(function(s){uiLog("  · "+(s.isBlue?"[蓝]":"[紫]")+" "+s.name+"：缺 "+s.need+" 张","info");});
        uiLog("法术升级：自选包暂不够拉满，已保留全部自选包未开启（如需先平均升级请点「确认开完自选包并平均升级」）","warn");
        return;
      }
      async function openSelectPack(packId,optIdx,qty,label){
        while(qty>0&&!STOP.spellUpgrade){
          var b=Math.min(qty,99);
          st.textContent="法术升级：自选 "+label+" ×"+b+"…";
          await new Promise(function(res){ob.Rpc(10025,{index:packId,count:b,selects:[optIdx]},res,res);});
          qty-=b;
          await new Promise(function(r){setTimeout(r,260);});
        }
      }
      // 3. 开自选包（严格不超每个法术的 need）
      if(rep.enough){
        for(var pi=0;pi<unmax.length&&!STOP.spellUpgrade;pi++){
          var sp=unmax[pi];if(sp.isBlue||sp.need<=0)continue;
          var opt=rep.purpleOptByFrag[sp.fid];if(!opt)continue;
          await openSelectPack(opt.packId,opt.idx,sp.need,sp.name);
        }
        var bSpells=unmax.filter(function(s){return s.isBlue&&s.need>0;});
        for(var bi=0;bi<bSpells.length&&!STOP.spellUpgrade;bi++){
          var bs=bSpells[bi],remNeed=bs.need;
          var pOpt=rep.purpleOptByFrag[bs.fid],bOpt=rep.blueOptByFrag[bs.fid];
          var bAvail=bOpt?(Number(ob.getItemCountById(bOpt.packId))||0):0;
          if(bOpt&&bAvail>0&&remNeed%3>0){
            var useMod=Math.min(bAvail,remNeed%3);
            await openSelectPack(bOpt.packId,bOpt.idx,useMod,bs.name);
            remNeed-=useMod;bAvail-=useMod;
          }
          if(pOpt&&remNeed>=3){
            var pAvail=Number(ob.getItemCountById(pOpt.packId))||0;
            var useP=Math.min(pAvail,Math.floor(remNeed/3));
            if(useP>0){await openSelectPack(pOpt.packId,pOpt.idx,useP,bs.name);remNeed-=useP*3;}
          }
          if(bOpt&&remNeed>0){
            var bAvail2=Number(ob.getItemCountById(bOpt.packId))||0;
            var useB=Math.min(bAvail2,remNeed);
            if(useB>0){await openSelectPack(bOpt.packId,bOpt.idx,useB,bs.name);remNeed-=useB;}
          }
          if(pOpt&&remNeed>0){
            var pAvail2=Number(ob.getItemCountById(pOpt.packId))||0;
            if(pAvail2>0){await openSelectPack(pOpt.packId,pOpt.idx,1,bs.name);remNeed=0;}
          }
        }
      }else{
        for(var round=0;round<200&&!STOP.spellUpgrade;round++){
          var cur=analyzeSpellNeeds();
          var openedAny=false;
          var blues=cur.spells.filter(function(s){return s.isBlue&&s.need>0;}).sort(function(a,b){return a.curStar-b.curStar||a.curLv-b.curLv;});
          if(cur.haveBlue>0&&blues.length){
            var b0=blues[0],bo=cur.blueOptByFrag[b0.fid];
            if(bo){var qB=Math.min(cur.haveBlue,b0.need,10);if(qB>0){await openSelectPack(bo.packId,bo.idx,qB,b0.name);openedAny=true;}}
          }
          var purples=cur.spells.filter(function(s){return !s.isBlue&&s.need>0;}).sort(function(a,b){return a.curStar-b.curStar||a.curLv-b.curLv;});
          var pTarget=purples[0]||blues[0];
          if(cur.havePurple>0&&pTarget){
            var po=cur.purpleOptByFrag[pTarget.fid];
            if(po){
              var maxPacks=pTarget.isBlue?Math.max(1,Math.floor(pTarget.need/3)):pTarget.need;
              var qP=Math.min(cur.havePurple,maxPacks,10);
              if(qP>0){await openSelectPack(po.packId,po.idx,qP,pTarget.name);openedAny=true;}
            }
          }
          if(!openedAny)break;
        }
      }
      // 4. 自动激活 + 升星 + 升级全部法术
      var actCnt=0,starCnt=0,lvCnt=0;
      for(var step=0;step<1500&&!STOP.spellUpgrade;step++){
        var cur2=analyzeSpellNeeds();
        var did=false;
        for(var k=0;k<cur2.spells.length&&!STOP.spellUpgrade;k++){
          var w=cur2.spells[k].w,c=w&&(w.Config||w.config);
          if(!c)continue;
          if(!(Number(w.uid)>0)&&Array.isArray(c.activateCost)&&c.activateCost.every(function(x){return (Number(ob.getItemCountById(x.id))||0)>=Number(x.count||0);})){
            try{wm.sendWarlordActive(w.id);actCnt++;did=true;await new Promise(function(r){setTimeout(r,200);});}catch(e){}
            break;
          }
          if(Number(w.uid)>0&&typeof w.IsMaxStar==="function"&&!w.IsMaxStar()&&typeof w.checkStarUpCostEnough==="function"&&w.checkStarUpCostEnough()){
            try{wm.sendWarlordStarUp(w.uid);starCnt++;did=true;await new Promise(function(r){setTimeout(r,150);});}catch(e){}
            break;
          }
          if(Number(w.uid)>0&&typeof w.IsLimitMaxLevel==="function"&&!w.IsLimitMaxLevel()&&typeof w.checkLevelUpCostEnough==="function"&&w.checkLevelUpCostEnough()){
            try{wm.sendWarlordUpgrade(w.uid);lvCnt++;did=true;await new Promise(function(r){setTimeout(r,120);});}catch(e){}
            break;
          }
        }
        if(!did)break;
        if((actCnt+starCnt+lvCnt)%10===0)st.textContent="法术强化中：激活 "+actCnt+" · 升星 "+starCnt+" · 升级 "+lvCnt+"…";
      }
      var fin=analyzeSpellNeeds();
      st.textContent="法术强化完成：激活 "+actCnt+" · 升星 "+starCnt+" · 升级 "+lvCnt+"｜"+spellSummaryText(fin);
      uiLog(st.textContent,"success");
    }catch(e){
      st.textContent="法术一键升级出错："+(e&&e.message||e);
      uiLog(st.textContent,"error");
    }finally{
      ACTIVE.spellUpgrade=false;STOP.spellUpgrade=false;refreshStatus();renderConsole();
    }
  }
  async function runStarWishAuto(){
    if(ACTIVE.starWish)return;
    ACTIVE.starWish=true;STOP.starWish=false;refreshStatus();renderConsole();
    try{
      var g=window.GameGlobalYDXZ,am=g&&g.OpenBoxActivityModel;
      var act=am&&typeof am.GetActivityDataByType==="function"?am.GetActivityDataByType(64):null;
      if(!act)throw new Error("未找到海底寻宝活动（Type 64），请确认活动已开启");
      // 1. 先领取所有已开奖但未领的奖励（含历史天数）
      var sm=act.extra&&act.extra.selectedMap||{};
      var claimed=0;
      for(var dk in sm){
        if(STOP.starWish)break;
        var day=Number(dk);if(!day||!act.hasLotteryResult(day))continue;
        var cards=act.getConfirmedCards(day)||{};
        for(var ci in cards){
          if(STOP.starWish)break;
          var card=cards[ci];
          if(card&&Number(card.status)===0){
            act.sendClaimRewardRequest(Number(ci),day);
            claimed++;
            await new Promise(function(r){setTimeout(r,350);});
          }
        }
      }
      if(claimed>0)uiLog("海底寻宝：已自动领取 "+claimed+" 份历史/开奖奖励","success");
      // 2. 自动买光所有可购礼包（先免费礼包 546400，再每日礼包 546401）
      var shopMap=typeof act.getShopCfgMap==="function"?act.getShopCfgMap():(g.Config&&g.Config.KnightsActivityType64ShopConfig&&g.Config.KnightsActivityType64ShopConfig[act.id]||{});
      var pkgCfg=g.Config&&g.Config.KnightsPackageConfig||{};
      var goodsCfg=g.Config&&g.Config.KnightsShopGoodsConfig||{};
      var entries=Object.keys(shopMap||{}).map(function(k){
        var row=shopMap[k];if(!row)return null;
        var sid=Number(row.shopId)||Number(k)||0;
        var pkg=pkgCfg[sid],goods=goodsCfg[(pkg&&pkg.ShopGoodsId)||sid]||goodsCfg[sid];
        var payId=Number(goods&&goods.payId)||0;
        var limit=Number(row.limit)||0;
        var bought=typeof act.getPackageBuyCount==="function"?Number(act.getPackageBuyCount(sid))||0:0;
        var rem=limit>0?Math.max(0,limit-bought):0;
        return {shopId:sid,goodsId:Number(goods&&goods.id)||sid,payId:payId,limit:limit,bought:bought,rem:rem};
      }).filter(function(x){return x&&x.rem>0;}).sort(function(a,b){return (a.payId>0?1:0)-(b.payId>0?1:0);});
      var rm=g.RechargeModel;
      var recharge=(rm&&typeof rm.applyVoucherPayResult==="function")?rm:(rm&&rm.constructor&&typeof rm.constructor.applyVoucherPayResult==="function"?rm.constructor:null);
      for(var ei=0;ei<entries.length&&!STOP.starWish;ei++){
        var it=entries[ei];
        var beforeT=Number(act.getTicketCount())||0,beforeB=Number(act.getPackageBuyCount(it.shopId))||0;
        if(it.payId>0){
          var user=window.UserInfo&&window.UserInfo.openId,sv=window.UserInfo&&window.UserInfo.ServerID,actor=String(g.actorModel&&g.actorModel.actorID||"");
          if(!window.VOUCHER_API||typeof window.fetch!=="function"||!recharge||!user||!sv||!actor){
            uiLog("海底寻宝：代金券接口未就绪，跳过付费礼包 #"+it.shopId,"warn");continue;
          }
          st.textContent="海底寻宝：正在买光每日礼包 ×"+it.rem+"…";
          uiLog("海底寻宝：购买礼包 #"+it.shopId+" ×"+it.rem,"info");
          var resp=await window.fetch(window.VOUCHER_API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"pay",key:window.VOUCHER_KEY||"",username:user,playerId:actor,payId:it.payId,count:it.rem,serverId:Number(sv)})});
          var reply=await resp.json(),d=reply&&reply.data;
          if(!resp.ok||!reply||!reply.ok||!d||Number(d.payId)!==it.payId||String(d.playerId)!==actor){
            uiLog("海底寻宝：礼包 #"+it.shopId+" 购买未成功（"+String(reply&&reply.msg||"回执异常")+"）","warn");continue;
          }
          recharge.applyVoucherPayResult(d,it.payId,it.rem);
          for(var wi=0;wi<40;wi++){
            await new Promise(function(r){setTimeout(r,150);});
            if((Number(act.getTicketCount())||0)>beforeT||(Number(act.getPackageBuyCount(it.shopId))||0)>beforeB)break;
          }
          uiLog("海底寻宝：礼包 #"+it.shopId+" ×"+it.rem+" 已购完（当前罗盘 "+(Number(act.getTicketCount())||0)+"）","success");
        }else if(g.OpenBoxModel&&typeof g.OpenBoxModel.sendBuyGoods==="function"){
          st.textContent="海底寻宝：正在领取免费礼包…";
          g.OpenBoxModel.sendBuyGoods(it.goodsId,it.rem);
          for(var wf=0;wf<25;wf++){
            await new Promise(function(r){setTimeout(r,150);});
            if((Number(act.getTicketCount())||0)>beforeT||(Number(act.getPackageBuyCount(it.shopId))||0)>beforeB)break;
          }
          uiLog("海底寻宝：免费礼包 #"+it.shopId+" ×"+it.rem+" 已领取（当前罗盘 "+(Number(act.getTicketCount())||0)+"）","success");
        }
      }
      // 3. 随机生成不重复 8 位密码（1~5），把所有寻宝罗盘全部提交完（不限10格）
      if(typeof act.isBeforeConfirmDeadline==="function"&&!act.isBeforeConfirmDeadline()){
        st.textContent="海底寻宝：礼包已买光，当前已过选号截止时间";
        uiLog(st.textContent,"warn");
        return;
      }
      var submitted=0;
      while(!STOP.starWish){
        var confirmed=Number(act.getConfirmedCardCount())||0;
        var tickets=Number(act.getTicketCount())||0;
        if(tickets<=0){
          st.textContent="海底寻宝：寻宝罗盘已全部用完（本次提交 "+submitted+" 格，今日累计 "+confirmed+" 格）";
          uiLog(st.textContent,"success");
          break;
        }
        var totalGoal=confirmed+tickets;
        var existing=new Set();
        var todayCards=act.getConfirmedCards()||{};
        for(var tk in todayCards){
          if(todayCards[tk]&&Array.isArray(todayCards[tk].select))existing.add(todayCards[tk].select.join(","));
        }
        var seq=null;
        for(var tries=0;tries<30;tries++){
          var cand=[];
          for(var p=0;p<8;p++)cand.push(Math.floor(Math.random()*5)+1);
          if(!existing.has(cand.join(","))){seq=cand;break;}
        }
        if(!seq){seq=[];for(var p2=0;p2<8;p2++)seq.push(Math.floor(Math.random()*5)+1);}
        st.textContent="海底寻宝：提交第 "+(confirmed+1)+"/"+totalGoal+" 格密码 ["+seq.join(",")+"]…";
        await act.sendSelectRequest(seq);
        var ok=false;
        for(var ws=0;ws<30;ws++){
          await new Promise(function(r){setTimeout(r,150);});
          if((Number(act.getConfirmedCardCount())||0)>confirmed){ok=true;break;}
        }
        if(!ok){
          uiLog("海底寻宝：第 "+(confirmed+1)+" 格提交未确认，已停止核对","warn");
          break;
        }
        submitted++;
        uiLog("海底寻宝：第 "+(confirmed+1)+"/"+totalGoal+" 格已提交，密码 ["+seq.join(",")+"]","success");
        await new Promise(function(r){setTimeout(r,300);});
      }
    }catch(e){
      st.textContent="海底寻宝出错："+(e&&e.message||e);
      uiLog(st.textContent,"error");
    }finally{
      ACTIVE.starWish=false;STOP.starWish=false;refreshStatus();renderConsole();
    }
  }
  NAME.eggDraw="幸运扭蛋";NAME.moonDraw="月光宝盒";
  let homePanel=null;
  NAME.homeAuto="家园";STOP.homeAuto=ACTIVE.homeAuto=false;
  var FEATURES = [
    {name:"活动",icon:"活",color:"#ffd67d",note:"海底寻宝 · 密卷伏龙 · 千里独行 · 上古战场 · 幸运扭蛋 · 月光宝盒",activities:[
    {name:"海底寻宝",icon:"海",color:"#68d6ff",note:"自动领历史奖 · 买光免费+每日礼包 · 随机生成不重复8位密码把罗盘全部用完",buttons:[{key:"starWish",text:"一键买光礼包并随机填满全部方案",note:"买光免费/每日礼包 → 逐格生成1~5随机密码提交，直到全部寻宝罗盘用完"}]},
    {name:"法术一键升级",icon:"术",color:"#c9a8ff",note:"先开随机法术包 → 精确算齐21个法术激活/升星/升级缺口（严格不超开）",buttons:[
      {key:"spellCheck",text:"检测法术缺口（不开包）",note:"只读计算当前稀有/精良法术缺口与差多少自选包，不消耗任何道具"},
      {key:"spellUpgrade",text:"一键满级（不够则留自选包）",note:"先开随机包；够全拉满才按缺口精确开自选包并拉满，不够则保留自选包"},
      {key:"spellUpgradeAvg",text:"确认开完自选包并平均升级",note:"开光随机包与自选包，按星级/等级从低到高平均升级（单法术绝不超上限）"}
    ]},
    {name:"密卷伏龙",icon:"龙",color:"#7fe0c3",note:"普通/困难/地狱30关全自动 · 按关配装(回旋镖/一阳指/旋转刀锋) · 卡箱走位与选词条",buttons:[{key:"dragonTD",text:"打开密卷伏龙全自动面板",note:"自动切换每关核心武器 · 自动走位/瞄准 · 自动选最优词条"}]},
    {name:"千里独行",icon:"车",color:"#f5cc7d",note:"高分双步 · 省券走法 · 按需补购",buttons:[{key:"chess",text:"自动跑分"}]},
    {name:"上古战场",icon:"战",color:"#b6d8b4",note:"开局刷技能无缝衔接推关 · 7×5 格子阵容 · 丹药升4级 · 翻车复活 · 全程用气",buttons:[{key:"bulwark",text:"打开上古战场全自动面板",note:"功能开关自由组合 · 可视化格子阵容 · 刷开局/全自动推关"}]},
    {name:"幸运扭蛋",icon:"蛋",color:"#7ce6b8",note:"自动开扭蛋宝箱 · 最多三连 · 保底单抽",draw:52,buttons:[]},
    {name:"月光宝盒",icon:"月",color:"#c6a8ff",note:"优先十连 · 候选领第1项 · 自动兑换",draw:57,buttons:[]}
    ]},
    {name:"角斗场",icon:"斗",color:"#ffcf70",note:"巅峰角斗场 · 群雄天梯 · 异界争锋 · 双塔奇兵 · 战宠塔防",buttons:[
      {key:"arenaCrossSports",text:"巅峰角斗场（挑软柿子/冲榜/守榜）",note:"战力筛选对手 · 打不过自动刷新 · 定时守榜"},
      {key:"arenaCardWar",text:"群雄天梯（自动换牌/出牌连打）",note:"随机匹配 · 内置AI自动出牌 · 结算连打"},
      {key:"arenaAutoChess",text:"异界争锋（4人自走棋 ProMax AI）",note:"随机匹配 · 官方ProMax AI买卡合星布阵 · 自动准备"},
      {key:"arenaDefenceTower",text:"双塔奇兵（自动选卡/合星/升塔）",note:"随机匹配 · 自动领段位首达奖励 · 连打"},
      {key:"arenaMinionTower",text:"战宠塔防（自动召唤/同阶合成）",note:"随机匹配 · 自动召唤合星 · 结算连打"}
    ]},
    { name:"家园",icon:"园",color:"#9fd886",note:"选种施肥 · 主线领奖 · 训练场均衡升级",buttons:[{key:"homeAuto"}]},
    { name: "魔兽", icon: "兽", color: "#d7b2ff", note: "指定魔兽觉醒强化 · 吞噬10阶 · 出战技能洗练", buttons: [{key:"petGrowth",text:"指定魔兽进阶强化",note:"目标/材料自选 · 璀璨+25 · 吞噬10阶"},{key:"petSkill",text:"出战魔兽技能洗练",note:"金币洗练"}] },
    { name: "宝石", icon: "石", color: "#91e5dd", note: "宝石券买光 · 合成6级 · 六种双色组合 · 7～10级", buttons: [
      { key: "gemPanel", text: "宝石购买与组合合成", note: "与安卓App一致 · 独立配置与停止" }
    ] },
    { name: "秘境寻宝", icon: "宝", color: "#ffd67d", note: "普通骰子 · 黄金骰子 · 领奖 · 钻石上限", buttons: [
      { key: "norm", text: "普通骰子十连", note: "步数玩法 · 连续执行" },
      { key: "gold", text: "黄金骰子冲6点", note: "目标点数 · 自动领奖" },
      { key: "secretDiceSpeed", get text(){return secretDiceSpeedText()}, note: "普通/黄金骰子共用 · 1~3x稳定单发 · 5/8x并发极速（运行中即时生效）" },
      { key: "secretClaim", text: secretClaimText(), note: "与普通/黄金骰子并行领取免费骰子和进度奖励" },
      { key: "secretPurchase", text: secretPurchaseText(), note: "自动补购开关与钻石上限统一设置" },
      { key: "secret648Gift", get text(){return secret648Label()}, note: "配置总补购上限 · 买完自动清零不再复购" }
    ] },
    { name: "魂卡", icon: "卡", color: "#c6a8ff", note: "一键突破强化觉醒 · 洗练属性 · 淬炼提升", buttons: [
      { key: "soulOneClick", text: "魂卡一键养成（突破/强化/觉醒）", note: "红卡5星→+20→觉醒超凡(可配3张材料) · 联动洗练与淬炼" },
      { key: "soul", text: "魂卡洗练与淬炼", note: "勾选词条淬炼 · 洗练时自动隐藏勾选框" }
    ] },
    { name: "战魂", icon: "魂", color: "#ff9fc8", note: "彩星洗练 · 主副词条筛选", buttons: [
      { key: "einherjarRefine", text: "战魂洗练", note: "从第1条补到10条 · 只保留彩星结果" },
      { key: "einherjarColorRefine", text: "彩星洗练", note: "主词条数值 + 1-4条词条匹配" }
    ] },
    { name: "开箱", icon: "箱", color: "#8fc6ff", note: "自动出售 · 装备择优替换 · 1~15倍", buttons: [
      { key: "chestExchange", text: "一键开箱 · 每日100万", note: "按剩余额度将宝箱转为经验和神石，不产装备 · 到账后按精炼上限执行" },
      { key: "chest", text: "开箱50并出售", note: "批量开箱 · 自动清理" },
      { key: "chestSpeed", text: chestSpeedText(), note: "1~5x稳定 · 8/10/15x极速" },
      { key: "chestReplaceThreshold", text: chestUpgradeText(), note: "0关；1-4按优先级前N项严格提升判定" },
      { key: "chestPriorityConfig", text: chestPrioritySummaryText(), note: "打开后可上移/下移调整" },
      { key: "chestSupremeAttr", text: chestSupremeAttrText(), note: "命中属性后换装，可选要求战力提升，出售旧装后继续开箱" },
      { key: "equipRefineRecycle", text: equipRefineRecycleText(), note: "自动分解额度用完后改为出售" },
      { key: "equipRefine", text: "一键精炼", note: "最低精炼星级优先 · 神石全部用完" },
      { key: "equipRefineLimit", text: equipRefineLimitText(), note: "防止误操作，可选择全部" }
    ] },
    { name: "神器", icon: "器", color: "#ffb879", note: "锻造保留/分解 · 自动合成", buttons: [
      { key: "artifact", text: "神器锻造（按规则保留/分解）", note: "命中保留规则不分解 · 其余自动分解" },
      { key: "artifactRetainConfig", text: artifactRetainSummaryText(), note: "同步游戏内委托筛选逻辑（神器品质 &&/|| 技能品质）" },
      { key: "artifactCompose", text: "自动合成神器", note: "传说→完美→超凡 · 按主属性择优保留" }
    ] },
    { name: "战宠", icon: "宠", color: "#7ce6b8", note: "指定技能 · 自动喂养 · 进阶 · 战宠反吞", buttons: [
      { key: "partnerTrain", text: "战宠喂养控制台", note: "选战宠 · 指定技能/锁技能 · 进阶到3-9 · 战宠反吞" }
    ] },
    { name: "福利", icon: "码", color: "#ffcf70", note: "一键领取兑换码 · 失败自动继续", buttons: [
      { key: "redeemCodes", text: "领取全部兑换码", note: "按固定顺序领取 · 已领取/失效会记录提示" },
      { key: "meritShop", text: "功勋商店自动购买", note: "整店商品 · 每批99999 · 自动连续购买" }
    ] }
  ];
  var activeFeature = -1;

  function actionStyle(running, stopping) {
    return "display:block;width:100%;margin:3px 0;padding:7px 9px;border:1px solid " +
      (running ? (stopping ? "#f0b15e" : "#e07368") : "#4a5845") +
      ";border-radius:7px;background:" +
      (running ? (stopping ? "#6b4620" : "#752f29") : "#222c21") +
      ";color:#f1ead8;text-align:left;font:12px sans-serif;box-sizing:border-box";
  }

  function renderConsole() {
    content.innerHTML = "";
    if (activeFeature < 0) {
      if(giftReady){
        const entry=document.createElement("button");
        entry.id="yd_gift_entry";entry.type="button";
        entry.style.cssText="width:100%;padding:11px;border:1px solid #967942;border-radius:9px;background:#302d1f;color:#ffdf9d;text-align:left;font:bold 14px sans-serif;cursor:pointer";
        entry.textContent="礼包中心　·　分类查询与批量购买　›";
        entry.onclick=openGiftPanel;content.appendChild(entry);
      }
      FEATURES.forEach(function(feature, featureIndex) {
        var button = document.createElement("button");
        button.type = "button";
        button.style.cssText = "display:flex;align-items:center;width:100%;margin:5px 0;padding:8px;border:1px solid #465141;border-radius:9px;background:#1c261b;color:#f1ead8;text-align:left;font:12px sans-serif;box-sizing:border-box";
        button.innerHTML =
          "<div style='width:38px;height:38px;line-height:38px;text-align:center;border:1px solid " +
          feature.color + ";border-radius:9px;background:#273024;color:" + feature.color +
          ";font-weight:bold;font-size:16px'>" + feature.icon + "</div>" +
          "<div style='flex:1;margin-left:9px'>" +
            "<div style='font-weight:bold;color:" + feature.color + ";font-size:14px'>" + feature.name + "</div>" +
            "<div style='font-size:10px;color:#939b8b;margin-top:1px'>" + feature.note + "</div>" +
          "</div>" +
          "<div style='color:#8e9384;font-size:18px'>›</div>";
        button.onclick = function() {
          if (!__consoleAllowed()) return;
          activeFeature = featureIndex;
          activityTab = -1;
          renderConsole();
        };
        content.appendChild(button);
      });
      return;
    }

    var feature = FEATURES[activeFeature];
    var subActivity = feature.activities && activityTab >= 0 ? feature.activities[activityTab] : null;
    var head = document.createElement("div");
    head.style.cssText = "display:flex;align-items:center;padding:5px 2px 7px;border-bottom:1px solid #354231";
    head.innerHTML =
      "<button id='yd_back' type='button' style='width:58px;padding:5px;border:1px solid #6f7668;border-radius:6px;background:#282d25;color:#d5d0c2'>‹ 返回</button>" +
      "<div style='flex:1;margin-left:9px'>" +
        "<div style='font-size:14px;font-weight:bold;color:" + (subActivity ? (subActivity.color || feature.color) : feature.color) + "'>" + (subActivity ? (feature.name + " · " + subActivity.name) : feature.name) + "</div>" +
        "<div style='font-size:10px;color:#8e9384'>" + (subActivity ? (subActivity.note || "活动详情") : (feature.activities ? (feature.activities.length + " 个活动 · 点击进入") : feature.buttons.length + " 个子功能")) + "</div>" +
      "</div>";
    content.appendChild(head);
    head.querySelector("#yd_back").onclick = function() {
      if (feature.activities && activityTab >= 0) {
        activityTab = -1;
      } else {
        activeFeature = -1;
      }
      renderConsole();
    };

    if(feature.activities){
      if(activityTab<0){
        feature.activities.forEach((item,i)=>{
          const isRunning=!!(item.draw?ACTIVE[item.draw===52?"eggDraw":"moonDraw"]:item.name==="千里独行"?ACTIVE.chess:item.name==="上古战场"?(ACTIVE.bulwarkFire||ACTIVE.bulwark):false);
          const color=item.color||"#ffd67d";
          const icon=item.icon||item.name.slice(0,1);
          const btn=document.createElement("button");
          btn.type="button";
          btn.style.cssText="display:flex;align-items:center;width:100%;margin:5px 0;padding:8px;border:1px solid "+(isRunning?"#70c5a7":"#465141")+";border-radius:9px;background:"+(isRunning?"#1c382e":"#1c261b")+";color:#f1ead8;text-align:left;font:12px sans-serif;box-sizing:border-box;cursor:pointer";
          btn.innerHTML=
            "<div style='width:36px;height:36px;line-height:36px;text-align:center;border:1px solid "+color+";border-radius:9px;background:#273024;color:"+color+";font-weight:bold;font-size:15px'>"+icon+"</div>"+
            "<div style='flex:1;margin-left:9px'>"+
              "<div style='font-weight:bold;color:"+color+";font-size:14px'>"+item.name+(isRunning?" <span style=\'font-size:11px;color:#7ef0be;font-weight:normal\'>· 运行中</span>":"")+"</div>"+
              "<div style='font-size:10px;color:#939b8b;margin-top:1px'>"+(item.note||"点击进入活动")+"</div>"+
            "</div>"+
            "<div style='color:#8e9384;font-size:18px'>›</div>";
          btn.onclick=()=>{activityTab=i;renderConsole();};
          content.appendChild(btn);
        });
        return;
      }
      feature=feature.activities[activityTab];
    }
    if(feature.name==="家园"){
      if(!featureAllowed("homeAuto"))return;
      if(!homePanel){
        homePanel=document.createElement("div");
        window.YDHome.mount(homePanel,{
          log:t=>uiLog("家园 · "+t),
          start:()=>{if(ACTIVE.homeAuto||!featureAllowed("homeAuto"))return false;STOP.homeAuto=false;ACTIVE.homeAuto=true;refreshStatus();return true},
          alive:()=>!STOP.homeAuto&&box.isConnected&&featureState("homeAuto").enabled&&__consoleAllowed(),
          stop:()=>{STOP.homeAuto=true},
          end:()=>{ACTIVE.homeAuto=false;refreshStatus()}
        });
      }
      content.appendChild(homePanel);return;
    }
    if(feature.draw){
      const type=feature.draw,key=type===52?'eggDraw':'moonDraw';
      if(!featureAllowed(key))return;
      if(!drawPanels[key]){
        const panel=drawPanels[key]=document.createElement('div');
        window.YDActivityDraw.mount(panel,type,{
          start:()=>{if(ACTIVE[key]||!__consoleAllowed()||!featureAllowed(key))return false;STOP[key]=false;ACTIVE[key]=true;refreshStatus();return true},
          alive:()=>!STOP[key]&&box.isConnected&&featureState(key).enabled&&__consoleAllowed(),
          stop:()=>{STOP[key]=true},
          end:()=>{ACTIVE[key]=false;refreshStatus()},
          log:t=>uiLog(NAME[key]+' · '+t)
        });
      }
      content.appendChild(drawPanels[key]);return;
    }
    if (feature.name === "千里独行") {
      if(!featureAllowed("chess"))return;
      if(chessOwner){content.appendChild(chessOwner.panel);return}
      const owner={panel:document.createElement('div')};
      content.appendChild(owner.panel);
      try {
        window.YDChessRunner.mount(owner.panel,{
          log:(t,level)=>uiLog("千里独行 · "+t,level),
          ready:()=>!chessOwner,
          start:()=>{chessOwner=owner;STOP.chess=false;ACTIVE.chess=true;refreshStatus()},
          alive:()=>chessOwner===owner&&!STOP.chess&&box.isConnected&&__consoleAllowed()&&featureState("chess").enabled,
          stop:()=>{if(chessOwner===owner){chessOwner=null;ACTIVE.chess=false;refreshStatus()}}
        });
      } catch(e){st.textContent="千里独行加载失败 · "+e.message}
      return;
    }
    if (feature.name === "魔兽") {
      var tabs=document.createElement('div'),body=document.createElement('div');
      tabs.style.cssText='display:flex;gap:7px;margin-top:10px';
      tabs.innerHTML='<button data-growth style="padding:8px;border-radius:6px;background:#3d3151;color:#e9d6ff;border:1px solid #76618c">进阶强化</button><button data-skill style="padding:8px;border-radius:6px;background:#243d2b;color:#d9e9cf;border:1px solid #57745d">技能洗练</button>';
      content.appendChild(tabs);content.appendChild(body);
      tabs.querySelector('[data-growth]').onclick=function(){if(featureAllowed('petGrowth')){body.textContent='';openPetGrowthInline(body);}};
      tabs.querySelector('[data-skill]').onclick=function(){if(featureAllowed('petSkill')){body.textContent='';openPetSkillInline(body);}};
      tabs.querySelector('[data-growth]').click();
      return;
    }
    if (feature.name === "宝石") {
      if (featureAllowed("gemPanel")) openGemPanel(content);
      return;
    }
    feature.buttons.forEach(function(item) {
      var button = document.createElement("button");
      button.type = "button";
      if (item.key) button.setAttribute("data-action-key", item.key);
      var controlled = featureState(item.key);
      var taskRunning = !!ACTIVE[item.key];
      var taskStopping = !!STOP[item.key];
      var actionText = (item.key === "bulwark" || item.key === "dragonTD") && taskRunning ? ("查看" + (item.key === "dragonTD" ? "密卷伏龙" : "上古策略") + "（运行中）") : !controlled.enabled && !taskRunning
        ? "【已失效】" + item.text
        : taskRunning
        ? (taskStopping ? "正在停止..." : (STOP_LABELS[item.key] || "停止任务"))
        : item.text;
      button.style.cssText = actionStyle(taskRunning, taskStopping);
      if (!controlled.enabled && !taskRunning) {
        button.style.opacity = "0.48";
      }
      button.innerHTML =
        "<div style='font-weight:bold;color:" +
        (taskRunning ? "#ffe0d7" : "#ffe3a0") + "'>" + actionText + "</div>" +
        "<div style='font-size:10px;color:#939b8b;margin-top:1px'>" + item.note + "</div>";
      button.onclick = function() {
        if (!__consoleAllowed()) return;
        if(item.key==="bulwark"){openBulwarkConsole();return;}
        if(item.key==="dragonTD"){openDragonTDConsole();return;}
        if(item.key==="arenaCrossSports"){openArenaPvpConsole("crossSports");return;}
        if(item.key==="arenaCardWar"){openArenaPvpConsole("cardWar");return;}
        if(item.key==="arenaAutoChess"){openArenaPvpConsole("autoChess");return;}
        if(item.key==="arenaDefenceTower"){openArenaPvpConsole("defenceTower");return;}
        if(item.key==="arenaMinionTower"){openArenaPvpConsole("minionTower");return;}
        if(item.key==="starWish"){if(ACTIVE.starWish){STOP.starWish=true;uiLog("请求停止：海底寻宝","warn");refreshStatus();renderConsole();}else{runStarWishAuto();}return;}
        if(item.key==="spellCheck"){runSpellUpgradeAuto("check");return;}
        if(item.key==="spellUpgrade"){if(ACTIVE.spellUpgrade){STOP.spellUpgrade=true;uiLog("请求停止：法术一键升级","warn");refreshStatus();renderConsole();}else{runSpellUpgradeAuto("max");}return;}
        if(item.key==="spellUpgradeAvg"){if(ACTIVE.spellUpgrade){STOP.spellUpgrade=true;uiLog("请求停止：法术一键升级","warn");refreshStatus();renderConsole();}else{runSpellUpgradeAuto("avg");}return;}
        if (ACTIVE[item.key]) {
          STOP[item.key] = true;
          st.textContent = item.key === "chest"
            ? "开箱正在停止：当前批装备出售完成后结束"
            : "正在停止：" + NAME[item.key];
          uiLog("请求停止：" + NAME[item.key], "warn");
          if (item.key === "artifactCompose") {
            var composePanel = document.getElementById("yd_artifact_compose_panel");
            if (composePanel) composePanel.remove();
          }
          renderConsole();
          return;
        }
        if (!featureAllowed(item.key)) return;
        if (item.key === "gemPanel") {
          try { openGemPanel(content); } catch(e) { st.textContent = "宝石面板出错：" + (e.message || e); }
        } else if (item.key === "soulOneClick") {
          try { openSoulOneClickPanel(); } catch(e) { st.textContent = "魂卡一键养成出错：" + (e && e.message || e); }
        } else if (item.key === "soul") {
          try { openSoulPanel(); } catch(e) { st.textContent = "魂卡面板出错：" + (e && e.message || e); }
        } else if (item.key === "einherjarRefine") {
          try { openEinherjarRefinePanel(); } catch(e) { st.textContent = "战魂洗练出错：" + (e && e.message || e); }
        } else if (item.key === "einherjarColorRefine") {
          try { openEinherjarColorRefinePanel(); } catch(e) { st.textContent = "彩星洗练出错：" + (e && e.message || e); }
        } else if (item.key === "secretClaim") {
          secretClaimRewards = !secretClaimRewards;
          item.text = secretClaimText();
          var claimTitle = button.querySelector("div");
          if (claimTitle) claimTitle.textContent = item.text;
          saveSecretSettings();
          if (secretClaimRewards) {
            ensureAutoClaim();
          } else {
            STOP.claim = true;
            ACTIVE.claim = false;
            refreshStatus();
          }
          uiLog(secretClaimText(), "info");
          st.textContent = secretClaimText();
        } else if (item.key === "secretPurchase") {
          openSecretPurchasePanel();
        } else if (item.key === "secret648Gift") {
          openSecret648GiftPanel();
        } else if (item.key === "secretDiceSpeed") {
          var dsIdx = SECRET_DICE_SPEEDS.indexOf(secretDiceSpeed);
          setSecretDiceSpeed(SECRET_DICE_SPEEDS[(dsIdx + 1) % SECRET_DICE_SPEEDS.length]);
          var dsTitle = button.querySelector("div");
          if (dsTitle) dsTitle.textContent = secretDiceSpeedText();
          st.textContent = secretDiceSpeedText() + ((ACTIVE.norm || ACTIVE.gold) ? "，当前任务立即生效" : "");
          uiLog("秘境" + secretDiceSpeedText(), "info");
        } else if (item.key === "artifactRetainConfig") {
          try { openArtifactRetainPanel(); } catch(e) {
            st.textContent = "神器保留设置面板出错：" + (e && e.message || e);
          }
        } else if (item.key === "artifactCompose") {
          try { openArtifactComposePanel(); } catch(e) {
            st.textContent = "神器合成面板出错：" + (e && e.message || e);
          }
        } else if (item.key === "meritShop") {
          try { openMeritShopPanel(); } catch(e) {
            st.textContent = "功勋商店面板出错：" + (e && e.message || e);
          }
        } else if (item.key === "partnerTrain") {
          try { openPartnerTrainPanel(); } catch(e) {
            st.textContent = "战宠喂养面板出错：" + (e && e.message || e);
          }
        } else if (item.key === "chestReplaceThreshold") {
          chestReplaceThreshold = chestReplaceThreshold >= 4
            ? 0
            : chestReplaceThreshold + 1;
          item.text = chestUpgradeText();
          var equipTitle = button.querySelector("div");
          if (equipTitle) equipTitle.textContent = item.text;
          saveChestUpgradeSettings();
          uiLog(
            chestReplaceThreshold
              ? "替换更优装备设为 " + chestReplaceThreshold + " 条"
              : "替换更优装备已关闭",
            "info"
          );
          st.textContent = chestUpgradeText();
        } else if (item.key === "chestPriorityConfig") {
          setSettingsVisible(false);
          renderPriorityPanel();
          setPriorityPanelVisible(true);
          st.textContent = chestPrioritySummaryText();
        } else if (item.key === "chestSupremeAttr") {
          openChestSupremeAttrPanel(button, item);
        } else if (item.key === "chestSpeed") {
          var speedIndex = CHEST_SPEEDS.indexOf(chestSpeed);
          setChestSpeed(CHEST_SPEEDS[(speedIndex + 1) % CHEST_SPEEDS.length]);
          item.text = chestSpeedText();
          var speedTitle = button.querySelector("div");
          if (speedTitle) speedTitle.textContent = item.text;
          refreshStatus();
          st.textContent = "开箱倍速已设为 " + chestSpeed + "x" +
            (ACTIVE.chest ? "，当前任务立即生效" : "");
          uiLog(
            "开箱倍速切换为 " + chestSpeed + "x（实际约" +
            chestProfile().factor + "x）",
            "info"
          );
        } else if (item.key === "equipRefineRecycle") {
          cycleEquipRefineRecycleMode();
          item.text = equipRefineRecycleText();
          var recycleTitle = button.querySelector("div");
          if (recycleTitle) recycleTitle.textContent = item.text;
          st.textContent = item.text;
        } else if (item.key === "equipRefineLimit") {
          cycleEquipRefineLimit();
          item.text = equipRefineLimitText();
          var limitTitle = button.querySelector("div");
          if (limitTitle) limitTitle.textContent = item.text;
          st.textContent = item.text;
        } else {
          start(item.key);
        }
      };
      content.appendChild(button);
    });
  }

  function refreshStatus() {
    var list = [];
    for (var k in ACTIVE) {
      if (ACTIVE[k]) list.push(k === "chest" ? NAME[k] + " " + chestSpeed + "x" : NAME[k]);
    }
    st.textContent = list.length ? ("运行中：" + list.join("、")) : "就绪（可并行；普通/黄金骰子互斥）";
  }
  function ensureAutoClaim() {
    if (!secretClaimRewards || ACTIVE.claim) return;
    if (!featureAllowed("secretClaim")) return;
    ACTIVE.claim = true;
    STOP.claim = false;
    uiLog("自动领取奖励已随任务启动", "info");
    refreshStatus();
    Promise.resolve().then(runClaimRewards).catch(function(error) {
      uiLog("自动领取奖励异常：" + getErrorMessage(error), "error");
    }).finally(function() {
      ACTIVE.claim = false;
      refreshStatus();
    });
  }
  function start(kind) {
    if (!__consoleAllowed()) return;
    if (!featureAllowed(kind)) return;
    if (ACTIVE[kind]) { st.textContent = NAME[kind] + " 已在运行"; return; }
    if (
      (["chest","equipRefine","chestExchange"].includes(kind) && (ACTIVE.chestExchange||window.__ydChestExchange)) ||
      (kind==="chestExchange" && (ACTIVE.chest||ACTIVE.equipRefine)) ||
      (kind === "equipRefine" && ACTIVE.chest) ||
      (kind === "chest" && ACTIVE.equipRefine)
    ) {
      st.textContent = "请先停止当前的开箱或一键精炼任务";
      return;
    }
    if (kind === "norm" && ACTIVE.gold) { STOP.gold = true; }
    if (kind === "gold" && ACTIVE.norm) { STOP.norm = true; }
    if (kind === "norm" || kind === "gold") ensureAutoClaim();
    ACTIVE[kind] = true; STOP[kind] = false; refreshStatus();
    renderConsole();
    uiLog("启动任务：" + NAME[kind], "info");
    Promise.resolve().then(FN[kind]).then(function(){
      ACTIVE[kind] = false;
      STOP[kind] = true;
      refreshStatus();
      renderConsole();
      uiLog("任务结束：" + NAME[kind], "success");
      if (kind === "chest" && chestLastResult) {
        const sec = Math.max(0.1, chestLastResult.elapsedMs / 1000).toFixed(1);
        st.textContent =
          "开箱结束：" + chestLastResult.completedBatches + "批 · " +
          chestLastResult.speed + "档（约" + chestLastResult.factor + "x） · " +
          "替换" + chestLastResult.equippedUpgrades + "件 · " +
          "限频" + chestLastResult.rateLimitCount + "次 · 用时" + sec + "秒";
      }
      if (kind === "equipRefine" && equipRefineLastResult) {
        st.textContent =
          "一键精炼结束：精炼" + equipRefineLastResult.refined +
          "次 · 回收" + equipRefineLastResult.recycled +
          "件 · 消耗神石" + equipRefineLastResult.stonesSpent +
          " · 剩余" + equipRefineLastResult.stonesLeft;
      }
      if (kind === "redeemCodes" && redeemLastResult) {
        st.textContent =
          "兑换码领取结束：成功" + redeemLastResult.success +
          "个，失败/已领取" + redeemLastResult.failed + "个";
      }
      if (!Object.keys(ACTIVE).some(function (key) { return ACTIVE[key]; })) {
        renderStopSummary("任务结束汇总");
      }
    }).catch(function(e){
      ACTIVE[kind] = false;
      STOP[kind] = true;
      refreshStatus();
      renderConsole();
      st.textContent = NAME[kind] + " 出错：" + (e && e.message || e);
      addUiMetric(
        "error",
        1,
        NAME[kind] + "异常：" + (e && e.message || e),
        "error"
      );
      if (!Object.keys(ACTIVE).some(function (key) { return ACTIVE[key]; })) {
        renderStopSummary("任务异常停止汇总");
      }
    });
  }
  box.querySelector("#yd_stop").onclick = function(){
    if(window.YDBulwark)window.YDBulwark.stop("跃动控制台：全部停止");if(window.YDDragonTD)window.YDDragonTD.stop("跃动控制台：全部停止");if(window.YDArenaPvP)window.YDArenaPvP.stop("跃动控制台：全部停止");
    var activeBeforeStop = Object.keys(ACTIVE)
      .filter(function (key) { return ACTIVE[key]; })
      .map(function (key) { return NAME[key]; });
    for (var k in STOP) STOP[k] = true;
    var chestWasActive = ACTIVE.chest;
    for (var activeKey in ACTIVE) {
      if (activeKey !== "chest" && activeKey !== "chestExchange") ACTIVE[activeKey] = false;
    }
    uiLog(
      activeBeforeStop.length
        ? "请求停止：" + activeBeforeStop.join("、")
        : "当前没有运行任务",
      "warn"
    );
    if (chestWasActive) {
      refreshStatus();
      st.textContent = "开箱正在停止：当前批装备出售完成后结束";
    } else {
      ACTIVE.chest = false;
      refreshStatus();
      st.textContent = activeBeforeStop.length ? "已停止全部" : "当前没有运行任务";
    }
    renderStopSummary("停止汇总");
    renderConsole();
  };
  box.querySelector("#yd_open_report").onclick = openSessionReport;
  box.querySelector("#yd_download_report").onclick = downloadSessionReport;
  box.querySelector("#yd_close").onclick = function(){ giftClosed=true;clearTimeout(giftTimer);document.querySelector("#yd_gift_panel #gp_close")?.click();clearInterval(versionTimer);clearInterval(petGuardTimer);clickScope.abort();if(ydSubObs)ydSubObs.disconnect();if(ydBgWorker)ydBgWorker.terminate();if(window.YDBulwark)window.YDBulwark.dispose();if(window.YDDragonTD)window.YDDragonTD.dispose();if(window.YDArenaPvP)window.YDArenaPvP.dispose();delete window.__YD_BULWARK_CONSOLE_HOST__;delete window.__YD_DRAGONT_CONSOLE_HOST__;delete window.__YD_ARENA_PVP_HOST__;for (var k in STOP) STOP[k] = true; for (var k2 in ACTIVE) ACTIVE[k2] = false; if (box.parentNode) box.parentNode.removeChild(box); };

  var dragHeader = box.querySelector("#yd_drag");
  var dragging = false, dragX = 0, dragY = 0;
  function moveBox(e) {
    if (!dragging) return;
    var point = e.touches ? e.touches[0] : e;
    box.style.left = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, point.clientX - dragX)) + "px";
    box.style.top = Math.max(0, Math.min(window.innerHeight - 60, point.clientY - dragY)) + "px";
    box.style.right = "auto";
    if (e.cancelable) e.preventDefault();
  }
  function endDrag() {
    dragging = false;
    document.removeEventListener("mousemove", moveBox);
    document.removeEventListener("mouseup", endDrag);
    document.removeEventListener("touchmove", moveBox);
    document.removeEventListener("touchend", endDrag);
  }
  function beginDrag(e) {
    var point = e.touches ? e.touches[0] : e;
    var rect = box.getBoundingClientRect();
    dragging = true;
    dragX = point.clientX - rect.left;
    dragY = point.clientY - rect.top;
    document.addEventListener("mousemove", moveBox);
    document.addEventListener("mouseup", endDrag);
    document.addEventListener("touchmove", moveBox, { passive: false });
    document.addEventListener("touchend", endDrag);
    if (e.cancelable) e.preventDefault();
  }
  dragHeader.addEventListener("mousedown", beginDrag);
  dragHeader.addEventListener("touchstart", beginDrag, { passive: false });

  renderConsole();
  uiLog("加载成功｜" + currentVersionSummary(), "success");
  renderUiLog();
  renderUiStats();

  // 跃动控制台主面板 + 所有子面板（战宠/魂卡/战魂/神器/秘境/功勋/至尊保留等）通用最小化/展开
  function bindConsolePanelMinimize(panelEl, btnEl, headerEl) {
    if (!panelEl || !btnEl || btnEl.getAttribute("data-yd-min-bound")) return;
    btnEl.setAttribute("data-yd-min-bound", "1");
    var minimized = false;
    var saved = {};
    btnEl.addEventListener("click", function (ev) {
      ev.stopPropagation();
      minimized = !minimized;
      var header = headerEl || panelEl.firstElementChild;
      if (minimized) {
        saved.width = panelEl.style.width;
        saved.maxHeight = panelEl.style.maxHeight;
        saved.height = panelEl.style.height;
        saved.overflow = panelEl.style.overflow;
        saved.padding = panelEl.style.padding;
        for (var i = 0; i < panelEl.children.length; i++) {
          var ch = panelEl.children[i];
          if (ch === header || ch.tagName === "STYLE") continue;
          ch.setAttribute("data-yd-min-prev", ch.style.display || "");
          ch.style.display = "none";
        }
        panelEl.style.maxHeight = "none";
        panelEl.style.height = "auto";
        panelEl.style.overflow = "visible";
        panelEl.style.padding = "7px 10px";
        btnEl.textContent = "展开";
      } else {
        for (var j = 0; j < panelEl.children.length; j++) {
          var ch2 = panelEl.children[j];
          if (ch2 === header || ch2.tagName === "STYLE") continue;
          var prev = ch2.getAttribute("data-yd-min-prev");
          ch2.style.display = prev != null ? prev : "";
          ch2.removeAttribute("data-yd-min-prev");
        }
        panelEl.style.width = saved.width || "";
        panelEl.style.maxHeight = saved.maxHeight || "";
        panelEl.style.height = saved.height || "";
        panelEl.style.overflow = saved.overflow || "";
        panelEl.style.padding = saved.padding || "";
        btnEl.textContent = "最小化";
      }
    });
  }

  bindConsolePanelMinimize(box, box.querySelector("#yd_console_min"), box.querySelector("#yd_drag"));

  var SUB_PANEL_IDS = {
    yd_chest_sup_attr_modal: 1,
    yd_secret_purchase_panel: 1,
    yd_einherjar_refine_panel: 1,
    yd_einherjar_color_panel: 1,
    yd_artifact_compose_panel: 1,
    yd_merit_shop_panel: 1,
    yd_soul_evolve_panel: 1,
    yd_soul_panel: 1,
    yd_partner_panel: 1,
    yd_gift_panel: 1
  };
  function enhanceSubPanelWithMinimize(el) {
    if (!el || !el.id || !SUB_PANEL_IDS[el.id]) return;
    if (el.querySelector(".yd-sub-min-btn")) return;
    var header = null;
    for (var i = 0; i < el.children.length; i++) {
      if (el.children[i].tagName !== "STYLE") { header = el.children[i]; break; }
    }
    if (!header) return;
    var closeBtn = null;
    var btns = header.querySelectorAll("button");
    for (var b = btns.length - 1; b >= 0; b--) {
      if (/关闭|×|✕/.test(btns[b].textContent || "")) { closeBtn = btns[b]; break; }
    }
    var minBtn = document.createElement("button");
    minBtn.type = "button";
    minBtn.className = "yd-sub-min-btn";
    minBtn.textContent = "最小化";
    minBtn.style.cssText =
      "padding:3px 8px;margin-right:6px;border:1px solid #6b715f;border-radius:6px;" +
      "background:#282d25;color:#e8d9a8;font-size:12px;cursor:pointer";
    if (closeBtn && closeBtn.parentNode) {
      closeBtn.parentNode.insertBefore(minBtn, closeBtn);
    } else {
      header.appendChild(minBtn);
    }
    bindConsolePanelMinimize(el, minBtn, header);
  }
  if (typeof window.MutationObserver === "function" && document.body) {
    var ydSubObs = new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        for (var i = 0; i < m.addedNodes.length; i++) {
          var n = m.addedNodes[i];
          if (n && n.nodeType === 1) enhanceSubPanelWithMinimize(n);
        }
      });
    });
    ydSubObs.observe(document.body, { childList: true });
  }

  checkGiftEntry();
  console.log("[跃动控制台] 已加载（并行版）");
})();
