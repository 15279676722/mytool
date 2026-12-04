(function (window) {
  "use strict";

  if (window.__YD_STARTER_LOADED__) return;
  window.__YD_STARTER_LOADED__ = true;

  var running = false;
  var runToken = 0;
  var panel = null;
  var statusEl = null;
  var startButton = null;
  var secretPassword = "";
  var redeemStopped = false;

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

  async function registerViaGameUi(
    account, password, inviteCode, allowExisting, token
  ) {
    var registerUI = findRegistrationDisplay();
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
      await Promise.resolve(loginToken.onRegClick());
      registerUI = await waitFor(function () {
        return findRegistrationDisplay();
      }, 30000, function () {
        ensureRunning(token);
      });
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
    var AuthClass = await waitFor(function () {
      return resolveGameBinding("Zit");
    }, 20000);
    var auth = AuthClass && typeof AuthClass.getInst === "function"
      ? AuthClass.getInst() : null;
    if (!auth || typeof auth.RegisterAccount !== "function") {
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
    var AitClass = resolveGameBinding("Ait");
    var ait = AitClass && AitClass.Instance;
    if (!ait) throw new Error("未找到登录流程控制器");
    try { ait.insertOrUpdateAccountInfo(account, password); } catch (e) {}
    setStatus("登录成功，正在进入游戏...", "success");
    await Promise.resolve(ait.onLoginOK());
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
    [
      "OpenBoxCommonGetRewardWin",
      "PleasanceGuessPanel",
      "PleasanceGuessResultPanel",
      "ArtifactMakeRewardTip"
    ].forEach(function (name) {
      try { g.ViewManager.closeEasy(name); } catch (e) {}
    });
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

  async function runStarter(token) {
    var accountInput = panel.querySelector("#ys_account");
    var passwordInput = panel.querySelector("#ys_password");
    var inviteInput = panel.querySelector("#ys_invite");
    var codesInput = panel.querySelector("#ys_codes");
    var existingInput = panel.querySelector("#ys_existing");
    var account = accountInput.value.trim();
    secretPassword = passwordInput.value;
    var inviteCode = inviteInput.value.trim();
    if (account.length < 6) throw new Error("账号至少需要 6 位");
    if (secretPassword.length < 6) throw new Error("密码至少需要 6 位");
    setStatus("开始起号：" + maskAccount(account) +
      (inviteCode ? "，已填写邀请码" : ""));
    await registerAndLogin(
      account,
      secretPassword,
      inviteCode,
      existingInput.checked,
      token
    );
    await waitMainScene(token);
    closeStartupPopups();
    var redeemResult = { skipped: true, success: 0, failed: 0 };
    if (codesInput.checked) {
      redeemResult = await redeemCodes(token);
    }
    var taskText = mainTaskText();
    setStatus(
      "起号第一版完成。已登录并进入主城。" +
      (codesInput.checked && !redeemResult.skipped
        ? "兑换码成功 " + redeemResult.success +
          "，失败/已领取 " + redeemResult.failed + "。"
        : "") +
      taskText,
      "success"
    );
    window.console.log("[YDStarter]", taskText);
  }

  function resetStartButton() {
    if (!startButton) return;
    startButton.textContent = "开始注册并登录";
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
      "width:min(560px,calc(100vw - 18px));max-height:90vh;overflow:auto;" +
      "box-sizing:border-box;padding:13px;border:2px solid #d7b46a;" +
      "border-radius:12px;background:rgba(17,26,21,.995);color:#e8e1d0;" +
      "font:13px/1.45 sans-serif;box-shadow:0 10px 36px #000c";
    panel.innerHTML =
      "<div style='display:flex;justify-content:space-between;align-items:center'>" +
        "<b style='font-size:18px;color:#ffe6a8'>自动注册登录与起号 · 独立版</b>" +
        "<button id='ys_close' type='button' style='padding:5px 9px'>关闭</button>" +
      "</div>" +
      "<div style='font-size:11px;color:#aeb9aa;margin:7px 0 10px'>" +
        "账号信息只保存在当前页面内存；密码不入日志、不写 localStorage。" +
        "验证码、实名、用户协议或区服选择出现时会暂停。" +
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
      "padding:9px;border:1px solid #40584a;border-radius:8px;background:#18261c'>" +
        "<label><input id='ys_existing' type='checkbox' checked> 账号已存在时直接登录</label>" +
        "<label><input id='ys_codes' type='checkbox' checked> 进入主城后领取兑换码</label>" +
      "</div>" +
      "<div id='ys_status' style='margin:9px 0;padding:8px;border:1px solid #354231;" +
      "border-radius:7px;background:#1b281d;color:#9fd8ff;min-height:54px'>" +
      "等待填写账号信息</div>" +
      "<button id='ys_start' type='button' style='display:block;width:100%;padding:11px;" +
      "border:1px solid #8ecf9b;border-radius:8px;background:#28653e;" +
      "color:#eaffed;font:bold 15px sans-serif'>开始注册并登录</button>" +
      "<div style='margin-top:8px;color:#8f9b8d;font-size:11px'>" +
      "本脚本只负责注册、登录、初始兑换码和主线状态识别；日常任务请使用 console.js。</div>";
    document.body.appendChild(panel);
    statusEl = panel.querySelector("#ys_status");
    startButton = panel.querySelector("#ys_start");
    var passwordInput = panel.querySelector("#ys_password");
    var inviteInput = panel.querySelector("#ys_invite");
    startButton.onclick = async function () {
      if (running) {
        runToken++;
        running = false;
        redeemStopped = true;
        resetStartButton();
        setStatus("已停止", "warn");
        return;
      }
      var accountInput = panel.querySelector("#ys_account");
      if (!accountInput.value.trim() || !passwordInput.value) {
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
        } else {
          setStatus("起号停止：" + errorText(error), "error");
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
    redrawLauncher: createLauncher
  };
})(window);
