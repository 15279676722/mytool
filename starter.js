(function (window) {
  "use strict";

  if (window.__YD_STARTER_LOADED__) return;
  window.__YD_STARTER_LOADED__ = true;

  var running = false;
  var runToken = 0;
  var panel = null;
  var statusEl = null;
  var startButton = null;
  var logEl = null;
  var progressEl = null;
  var secretPassword = "";
  var redeemStopped = false;
  var lastClickedButton = "";
  var lastClickedAt = 0;
  var logLines = [];
  var OPEN_BOX_ITEM_ID = 10400000;
  var chestRequestRunning = false;
  var sellRequestRunning = false;
  var stageRequestRunning = false;
  var arenaRequestRunning = false;
  var boxGrowthRunning = false;
  var lastChestFailure = "";
  var GOLD_ITEM_ID = 10100000;
  var SPEED_TICKET_ITEM_ID = 10700000;
  var ARENA_TICKET_ITEM_ID = 10500000;
  var GOLD_MARKET_ITEM_ID = 10100001;
  var DIAMOND_ITEM_ID = 10300000;
  var GOLD_PURCHASE_DIAMOND_BUDGET = 100000;
  var SPEED_PURCHASE_DIAMOND_BUDGET = 150000;
  var keptEquipmentUids = {};
  var keepEquipRunning = false;
  var lockedEquipParts = {};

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

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function setStatus(text, level) {
    if (!statusEl) return;
    statusEl.textContent = String(text);
    statusEl.style.color = level === "error" ? "#ff9c8d" :
      (level === "success" ? "#a8df9b" :
        (level === "warn" ? "#ffd27a" : "#9fd8ff"));
  }

  function starterVersionText() {
    var build = window.__YD_STARTER_BUILD__ ||
      window.__YD_RUNTIME_BUILD__ || "未知";
    var loaderVersion = window.__YD_STARTER_LOADER_VERSION__ || "未知";
    return "起号包：" + build + " · 加载器：" + loaderVersion;
  }

  function starterOption(id) {
    if (!panel) return false;
    var input = panel.querySelector("#" + id);
    return !!(input && input.checked);
  }

  function addLog(text, level) {
    var line = "[" + new Date().toLocaleTimeString("zh-CN", {
      hour12: false
    }) + "] " + String(text || "");
    logLines.push({ text: line, level: level || "info" });
    if (logLines.length > 120) logLines.shift();
    window.console.log("[YDStarter] " + text);
    if (!logEl) return;
    logEl.innerHTML = logLines.slice(-80).map(function (item) {
      var color = item.level === "error" ? "#ff9c8d" :
        item.level === "success" ? "#a8df9b" :
        item.level === "warn" ? "#ffd27a" : "#a9c6d9";
      return "<div style='color:" + color + ";white-space:pre-wrap'>" +
        escapeHtml(item.text) + "</div>";
    }).join("");
    logEl.scrollTop = logEl.scrollHeight;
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

  function ensureRunning(token) {
    if (!running || token !== runToken) {
      var error = new Error("起号任务已停止");
      error.code = "STARTER_STOPPED";
      throw error;
    }
  }

  function responseMessage(reply, fallback) {
    return String(
      reply && (reply.strMsgTxt || reply.message || reply.msg || reply.error) ||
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
    setStatus("正在查找游戏注册接口...");
    var hasAuthConstructor =
      !!resolveGameBinding("Zit") || !!resolveGameBinding("HttpLogic");
    var auth = hasAuthConstructor
      ? await waitFor(authClient, 20000)
      : null;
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
    if (Number(registered.iResult) !== 0) {
      var registerMessage = responseMessage(registered, "注册失败");
      if (!allowExisting || !isAccountExistsMessage(registerMessage)) {
        throw new Error(registerMessage);
      }
      setStatus("账号已存在，切换为直接登录...", "warn");
    } else {
      setStatus("注册成功，正在登录...", "success");
    }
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

  async function waitMainScene(token) {
    var lastLoginClick = 0;
    var game = await waitFor(function () {
      var g = window.GameGlobalYDXZ;
      if (g && g.actorModel && g.actorModel.actorID) return g;
      if (findGameDisplay("RealNameView")) {
        throw new Error("请先在游戏中手动完成实名认证");
      }
      if (findGameDisplay("AgeTipsUI")) {
        throw new Error("请先在游戏中手动完成年龄确认");
      }
      var loginUI = findGameDisplay("LoginUI");
      if (loginUI && typeof loginUI._OnClickLogin === "function" &&
        Date.now() - lastLoginClick > 1800) {
        try {
          if (loginUI.userCheckBox && !loginUI.userCheckBox.selected) {
            loginUI.userCheckBox.selected = true;
            if (typeof loginUI._OnClickBox === "function") {
              loginUI._OnClickBox();
            }
          }
        } catch (e) {}
        lastLoginClick = Date.now();
        try { loginUI._OnClickLogin(); } catch (e) {}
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

  async function redeemCodes(token) {
    var g = window.GameGlobalYDXZ;
    if (!g || !g.FuliModel || typeof g.FuliModel.Rpc !== "function") {
      setStatus("兑换码接口尚未加载，已跳过", "warn");
      return { success: 0, failed: 0, skipped: true };
    }
    var success = 0;
    var failed = 0;
    redeemStopped = false;
    for (var i = 0; i < REDEEM_CODES.length && !redeemStopped; i++) {
      ensureRunning(token);
      var row = REDEEM_CODES[i];
      setStatus("领取兑换码 " + (i + 1) + "/" +
        REDEEM_CODES.length + "：" + row.code);
      try {
        var reply = await Promise.race([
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
        if (reply && Number(reply.result) === 0) success++;
        else failed++;
      } catch (e) {
        failed++;
      }
      await sleep(650);
    }
    return { success: success, failed: failed, skipped: false };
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
    "CkServerFightingEndWin"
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
    var endNames = ["CkServerPvPFightingEndWin", "CkServerFightingEndWin"];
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
        if (lang && lang[value]) return String(lang[value]);
      }
    } catch (e) {}
    try {
      if (window.OpenBoxUtil &&
        typeof window.OpenBoxUtil.ConvertLanguageToText === "function") {
        return String(window.OpenBoxUtil.ConvertLanguageToText(value));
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
    var preferred = /(challenge|fight|battle|start|continue|receive|recieve|award|get|confirm|goBtn|goButton)/i;
    var blocked = /(buy|pay|purchase|recharge|advert|adBtn|delete|sell|giveup|reset|skip|lock)/i;
    var best = null;
    var bestScore = -1;
    walkGameDisplays(function (display) {
      var keys = [];
      try { keys = Object.keys(display); } catch (e) { return null; }
      keys.forEach(function (key) {
        if (!preferred.test(key) || blocked.test(key)) return;
        var button;
        try { button = display[key]; } catch (e) { return; }
        if (!button || typeof button !== "object" ||
          typeof button.dispatchEvent !== "function") return;
        try {
          if (button.visible === false || button.touchEnabled === false) return;
        } catch (e) {}
        var score = /challenge|fight|battle/i.test(key) ? 4 :
          /receive|recieve|award|get/i.test(key) ? 3 :
          /start|continue|confirm/i.test(key) ? 2 : 1;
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
      addLog("自动操作游戏按钮：" + best.key);
      return true;
    }
    return false;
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
        await sleep(500);
      } catch (error) {
        addLog("穿戴装备失败：" + errorText(error), "error");
      }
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

  async function sellTaskEquipment(task, config, token) {
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.sendSellEquip !== "function" ||
      typeof model.getOpenList !== "function") return false;
    try {
      var kept = await keepHighPowerEquipment(token);
      if (kept > 0) await sleep(400);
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
      if (!chestRequestRunning) {
        addLog("没有可出售装备，自动开启1个宝箱补充", "warn");
        openTaskChest(task, { type: 1 });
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
    var item = candidates[0];
    ensureRunning(token);
    addLog(
      "自动出售任务装备 UID " + item.uid +
      "（品质 " +
      Number((g.Config.KnightsItemConfig[item.id] || {}).quality || 0) +
      "）"
    );
    sellRequestRunning = true;
    try {
      var started = model.sendSellEquip([item], 0, []);
      if (started === false) {
        sellRequestRunning = false;
        addLog("装备出售正在处理中，稍后重试", "warn");
        return false;
      }
      await sleep(1000);
      try { model.refreshTask(); } catch (e) {}
      sellRequestRunning = false;
      return true;
    } catch (error) {
      sellRequestRunning = false;
      addLog("出售任务装备失败：" + errorText(error), "error");
      return false;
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
          model,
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

  async function upgradeChestForStarter(token, reason) {
    if (boxGrowthRunning) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.getBoxInfo !== "function" ||
      typeof model.Rpc !== "function") return false;
    boxGrowthRunning = true;
    var changed = false;
    var boughtGoldOnce = false;
    var boughtSpeedOnce = false;
    try {
      addLog("检查宝箱等级：" + (reason || "自动成长"));
      for (var step = 0; step < 100; step++) {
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
          addLog("宝箱等级已达到配置上限", "success");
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
          await sleep(250);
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
          await sleep(150);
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
          await sleep(150);
          continue;
        }
      }

      if (model.info && model.info.raidinfo) {
        addLog("检查宝箱升阶");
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
            addLog("宝箱升阶已达到配置上限", "success");
            break;
          }
          var tasksReady = (rankConfig.task || []).every(function (taskId) {
            var progress = model.getTask && model.getTask(5, taskId);
            return !progress || Number(progress.status) !== 1;
          });
          if (!tasksReady) {
            addLog("宝箱升阶暂停：前置升阶任务尚未完成", "warn");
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

  function equipKeptItem(model, equip, part, previous) {
    return new Promise(function (resolve) {
      var settled = false;
      var timer = null;
      function finish(ok) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve(ok);
      }
      timer = setTimeout(function () {
        var worn = null;
        try { worn = model.getEquipByPart(part); } catch (e) {}
        finish(!!(worn && Number(worn.uid) === Number(equip.uid)));
      }, 4000);
      try {
        model.Rpc(10001, { uid: Number(equip.uid) }, function (reply) {
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            finish(false);
            return;
          }
          try { model.updateEquipByPart(part, equip); } catch (e) {}
          var openList = model.getOpenList() || [];
          for (var index = 0; index < openList.length; index++) {
            if (Number(openList[index].uid) !== Number(equip.uid)) continue;
            var proto = null;
            try {
              proto = previous && previous.getProtoData
                ? previous.getProtoData()
                : previous;
            } catch (e) {}
            if (proto) openList[index] = proto;
            else openList.splice(index, 1);
            break;
          }
          try { model.refreshTask(); } catch (e) {}
          finish(true);
        });
      } catch (e) {
        finish(false);
      }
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
        var lv = Number(equip.lv) || 0;
        var score = quality * 1000000 + lv * 1000 +
          Math.min(999, comparePower);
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
        if (token !== undefined) ensureRunning(token);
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
        if (lockedEquipParts[best.part]) {
          keptEquipmentUids[equip.uid] = true;
          addLog("保留高战力装备 部位 " + best.part + " " + label +
            "，该部位未解锁，留在背包", "success");
          continue;
        }
        var worn = await equipKeptItem(model, equip, best.part, previousOf(
          model, best.part));
        if (worn) {
          equippedCount++;
          addLog("已穿戴高战力装备 部位 " + best.part + " " + label,
            "success");
        } else {
          lockedEquipParts[best.part] = true;
          keptEquipmentUids[equip.uid] = true;
          addLog("保留高战力装备 部位 " + best.part + " " + label +
            "，该部位暂不可穿戴", "success");
        }
        await sleep(300);
      }
      if (equippedCount > 0) refreshComparePower(model);
    } catch (error) {
      addLog("保留高战力装备异常：" + errorText(error), "warn");
    } finally {
      keepEquipRunning = false;
    }
    return equippedCount;
  }

  function previousOf(model, part) {
    var previous = null;
    try { previous = model.getEquipByPart(part); } catch (e) {}
    return previous;
  }

  function openTaskChest(task, config) {
    if (!isOpenBoxTask(task, config) || chestRequestRunning) return false;
    var g = window.GameGlobalYDXZ;
    var model = g && g.OpenBoxModel;
    if (!model || typeof model.Rpc !== "function") {
      if (lastChestFailure !== "missing") {
        lastChestFailure = "missing";
        addLog(
          "未找到网页版开箱接口 OpenBoxModel.Rpc，已停止重复无效点击",
          "error"
        );
      }
      return false;
    }
    var stock = 0;
    try {
      stock = Number(
        g.OpenBoxModel.getItemCountById(OPEN_BOX_ITEM_ID)
      ) || 0;
    } catch (e) {}
    if (stock <= 0) {
      if (lastChestFailure !== "empty") {
        lastChestFailure = "empty";
        addLog("任务宝箱库存为 0，等待游戏同步", "warn");
      }
      return false;
    }
    lastChestFailure = "";
    var remaining = 1;
    var target = Number(config && config.targetValue1) || 0;
    if (target > 0) {
      remaining = Math.max(1, target - (Number(task.progress) || 0));
    }
    var capacity = 1;
    try {
      capacity = Number(
        model.getChestCount(model.getBoxTier())
      ) || 1;
    } catch (e) {}
    var openCount = Math.max(
      1,
      Math.min(stock, remaining, capacity)
    );
    chestRequestRunning = true;
    var requestRunToken = runToken;
    addLog(
      "自动开启 " + openCount + " 个任务宝箱（库存 " +
      stock + "，单次上限 " + capacity + "）"
    );
    closeStartupPopups();
    setTimeout(function () {
      if (!running || requestRunToken !== runToken) {
        chestRequestRunning = false;
        return;
      }
      var settled = false;
      var timeout = setTimeout(function () {
        if (settled) return;
        settled = true;
        chestRequestRunning = false;
        addLog("开启宝箱请求超时，将重新尝试", "warn");
      }, 8000);
      try {
        model.Rpc(10000, { count: openCount }, function (reply) {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          chestRequestRunning = false;
          if (reply && reply.result !== undefined &&
            Number(reply.result) !== 0) {
            addLog("开启宝箱失败：" +
              responseMessage(reply, "未知原因"), "error");
          } else {
            addLog(
              "任务宝箱已开启 " + openCount +
              " 个，等待主线进度更新",
              "success"
            );
          }
          setTimeout(function () {
            if (running && requestRunToken === runToken) {
              keepHighPowerEquipment(runToken);
              closeStartupPopups();
            }
          }, 500);
        });
      } catch (error) {
        settled = true;
        clearTimeout(timeout);
        chestRequestRunning = false;
        addLog("开启宝箱请求异常：" + errorText(error), "error");
      }
    }, 250);
    return true;
  }

  async function runMainTaskAutomation(token) {
    var lastTaskId = 0;
    var lastStatus = 0;
    var lastProgress = -1;
    var progressChangedAt = Date.now();
    var nextPopupCloseAt = 0;
    var nextGuideStartAt = 0;
    var nextFallbackClickAt = 0;
    var nextChestAt = 0;
    var nextEquipAt = 0;
    var nextSellAt = 0;
    var nextStageAt = 0;
    var nextArenaAt = 0;
    var nextChestGrowthAt = Date.now() + 60000;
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
        nextPopupCloseAt = now + 2500;
      }
      if (handleBattleLayers()) {
        await sleep(350);
        continue;
      }
      var guideDriven = driveCurrentGuide(token);
      var task = currentMainTask();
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
        if (hadPreviousTask) {
          await upgradeChestForStarter(token, "任务完成");
          nextChestGrowthAt = Date.now() + 60000;
        }
      }
      if (progress !== lastProgress || status !== lastStatus) {
        lastProgress = progress;
        lastStatus = status;
        progressChangedAt = now;
      }
      if (status === 10) {
        claimMainTask(task);
        await sleep(700);
        continue;
      }
      if (mainTaskChainComplete(task, g.OpenBoxModel.info.taskinfo.tasks)) {
        addLog("当前主线任务链已全部完成", "success");
        setStatus("起号完成：主线任务链已经全部完成", "success");
        updateStarterProgress(task);
        return { complete: true };
      }
      var config = null;
      try {
        config = g.Config.KnightsMainTaskConfig[task.id] || null;
      } catch (e) {}
      if (now >= nextChestGrowthAt && !boxGrowthRunning) {
        await upgradeChestForStarter(token, "定时检查");
        nextChestGrowthAt = Date.now() + 60000;
        continue;
      }
      if (now >= nextChestAt &&
        openTaskChest(task, config)) {
        nextChestAt = now + 1800;
        await sleep(500);
        continue;
      }
      if (isEquipTask(task, config) && now >= nextEquipAt) {
        var equippedSomething = await equipTaskItems(
          task, config, token
        );
        nextEquipAt = now + (equippedSomething ? 900 : 2500);
        if (equippedSomething) {
          await sleep(350);
          continue;
        }
      }
      if (isSellEquipTask(task, config) &&
        !sellRequestRunning &&
        now >= nextSellAt) {
        var soldSomething = await sellTaskEquipment(
          task, config, token
        );
        nextSellAt = now + (soldSomething ? 1200 : 2500);
        if (soldSomething) {
          await sleep(350);
          continue;
        }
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
        addLog("任务暂时没有进度变化，继续自动等待/重试：" +
          mainTaskSummary(task), "warn");
        progressChangedAt = now;
      }
      await sleep(450);
    }
    return { complete: false };
  }

  async function runStarter(token) {
    var accountInput = panel.querySelector("#ys_account");
    var passwordInput = panel.querySelector("#ys_password");
    var inviteInput = panel.querySelector("#ys_invite");
    var account = accountInput.value.trim();
    secretPassword = passwordInput.value;
    var inviteCode = inviteInput.value.trim();
    if (alreadyInGame()) {
      setStatus("检测到当前账号已经登录，跳过注册和登录流程", "success");
      addLog("检测到当前账号已经登录，直接使用当前角色", "success");
      closeStartupPopups();
      await waitMainScene(token);
    } else {
      if (account.length < 6) throw new Error("账号至少需要 6 位");
      if (secretPassword.length < 6) throw new Error("密码至少需要 6 位");
      setStatus("开始起号：" + maskAccount(account) +
        (inviteCode ? "，已填写邀请码" : ""));
      addLog("开始注册/登录账号 " + maskAccount(account));
      await registerAndLogin(
        account,
        secretPassword,
        inviteCode,
        true,
        token
      );
      addLog("登录成功，等待进入游戏主城", "success");
      await waitMainScene(token);
    }
    closeStartupPopups();
    addLog("已进入游戏主城", "success");
    var redeemResult = starterOption("ys_codes")
      ? await redeemCodes(token)
      : { skipped: true, success: 0, failed: 0 };
    addLog(
      redeemResult.skipped
        ? "兑换码自动领取已关闭"
        : "兑换码处理完成：成功 " + redeemResult.success +
          "，失败/已领取 " + redeemResult.failed,
      redeemResult.skipped
        ? "info"
        : (redeemResult.success > 0 ? "success" : "warn")
    );
    await upgradeChestForStarter(token, "兑换码领取后");
    setStatus("账号已进入游戏，正在自动推进主线任务...");
    var taskResult = await runMainTaskAutomation(token);
    var taskText = mainTaskText();
    setStatus(
      taskResult.complete
        ? "起号完成：主线任务链已全部完成。"
        : "起号已停止。",
      "success"
    );
    addLog("起号结束：" + taskText, taskResult.complete ? "success" : "warn");
  }

  function resetStartButton() {
    if (!startButton) return;
    startButton.textContent = "开始起号";
    startButton.style.background = "#28653e";
    startButton.style.borderColor = "#8ecf9b";
  }

  function openPanel() {
    if (panel) {
      panel.style.display = "block";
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
        "<button id='ys_close' type='button' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<div style='font-size:11px;color:#aeb9aa;margin:7px 0 10px'>" +
        "填写账号、密码和邀请码后只点一次“开始起号”。之后自动完成注册/登录、" +
        "兑换码、主线引导、任务奖励、阶段战斗和弹窗处理。" +
        "账号信息只保存在当前页面内存；密码不入日志、不写 localStorage。" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:74px 1fr;gap:8px;" +
      "padding:9px;border:1px solid #40584a;border-radius:8px;background:#18261c'>" +
        "<span>账号</span><input id='ys_account' autocomplete='off' " +
        "style='padding:7px;background:#101710;color:#fff;border:1px solid #587064;border-radius:6px'>" +
        "<span>密码</span><input id='ys_password' type='password' " +
        "autocomplete='new-password' style='padding:7px;background:#101710;color:#fff;" +
        "border:1px solid #587064;border-radius:6px'>" +
        "<span>邀请码</span><input id='ys_invite' autocomplete='off' " +
        "style='padding:7px;background:#101710;color:#fff;border:1px solid #587064;border-radius:6px'>" +
      "</div>" +
      "<div style='display:flex;flex-wrap:wrap;gap:14px;margin:9px 0;" +
      "padding:9px;border:1px solid #40584a;border-radius:8px;" +
      "background:#18261c;color:#cfd8ca;font-size:11px'>" +
        "<label><input id='ys_codes' type='checkbox' checked> 自动领取兑换码</label>" +
        "<label><input id='ys_buy_gold' type='checkbox'> 金币不足自动购买（每轮10万钻石）</label>" +
        "<label><input id='ys_buy_speed' type='checkbox'> 加速券不足自动购买（每轮15万钻石）</label>" +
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
    addLog("加载成功｜" + starterVersionText(), "success");
    var passwordInput = panel.querySelector("#ys_password");
    var inviteInput = panel.querySelector("#ys_invite");
    startButton.onclick = async function () {
      if (running) {
        runToken++;
        running = false;
        redeemStopped = true;
        resetStartButton();
        setStatus("已停止", "warn");
        addLog("用户停止起号", "warn");
        return;
      }
      var accountInput = panel.querySelector("#ys_account");
      if (!alreadyInGame() &&
        (!accountInput.value.trim() || !passwordInput.value)) {
        setStatus("请先填写账号和密码", "error");
        return;
      }
      running = true;
      var token = ++runToken;
      startButton.textContent = "停止起号";
      startButton.style.background = "#752f29";
      startButton.style.borderColor = "#e07368";
      try {
        await runStarter(token);
      } catch (error) {
        if (error && error.code === "STARTER_STOPPED") {
          setStatus("已停止", "warn");
          addLog("起号任务已停止", "warn");
        } else {
          setStatus("起号停止：" + errorText(error), "error");
          addLog("起号出错：" + errorText(error), "error");
          window.console.error("[YDStarter]", error);
        }
      } finally {
        running = false;
        runToken++;
        secretPassword = "";
        passwordInput.value = "";
        inviteInput.value = "";
        resetStartButton();
      }
    };
    panel.querySelector("#ys_close").onclick = function () {
      runToken++;
      running = false;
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

  if (document.body) createLauncher();
  else document.addEventListener("DOMContentLoaded", createLauncher);

  window.YDStarter = {
    openPanel: openPanel,
    redeemCodes: redeemCodes,
    redrawLauncher: createLauncher,
    version: starterVersionText
  };
})(window);
