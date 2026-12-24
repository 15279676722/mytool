(function (w) {
  'use strict';
  if (w.YDArenaPvP && typeof w.YDArenaPvP.dispose === 'function') w.YDArenaPvP.dispose();

  const KEY = 'yd_arena_pvp_v2';
  const RESUME_KEY = 'yd_arena_pvp_autoresume_v1';
  const MN_STATS_KEY = 'yd_arena_pvp_mn_stats_v1';
  const CW_STATS_KEY = 'yd_arena_pvp_cw_stats_v1';
  const CW_SHU_CATALOG_KEY = 'yd_cw_shu_cards_v1';
  const MODE_META = {
    crossSports:  { name: '巅峰角斗场', icon: '巅', color: '#ffd67d', desc: '战力筛选挑必赢对手 · 自动20钻刷新 · 冲榜/守榜' },
    defenceTower: { name: '双塔奇兵',   icon: '塔', color: '#9fd0ff', desc: '可配置核心卡组（默认：斯巴达/敖丙/尼德霍格）· 优先合星升塔' },
    minionTower:  { name: '战宠塔防',   icon: '宠', color: '#b6e68a', desc: '开局4抽攒币放兔爆金 · 按勾选保留输出宠并合成/清理腾位宠 · 护盾危急自动开' },
    cardWar:      { name: '群雄天梯',   icon: '群', color: '#ff9fc8', desc: '蜀国战术AI：智能起手换牌 · 我方12策略站位/精准施法 · 防漏行与斩杀检测 · 胜率统计' },
    autoChess:    { name: '异界争锋',   icon: '弈', color: '#7fe0c3', desc: '按来牌凑羁绊 · 同等强度优先刺客 · 争取前二' }
  };

  const DEFAULT_DT_HEROES = ['斯巴达', '敖丙', '尼德霍格'];
  const DEFAULT_AC_CARDS = ['魅影', '高渐离', '黑无常', '李元霸', '重甲骑士', '精灵刺客'];
  const DEFAULT_AC_CORES = ['魅影', '高渐离', '黑无常'];
  const MINION_SPECIES = [
    { type: 1, name: '猪' },
    { type: 2, name: '兔' },
    { type: 3, name: '狗' },
    { type: 4, name: '猫' }
  ];

  const defaults = () => ({
    activeTab: 'defenceTower',
    maxGames: 20,
    keepTickets: 0,
    // 1. 巅峰角斗场
    csMaxPowerRatio: 95,
    csTargetRank: 10,
    csAllowDiamondRefresh: true,
    csMaxRefresh: 3,
    csFightLowest: false,
    csBuyTickets: false,
    csFast: false,
    csGuardEnabled: false,
    csGuardMinutes: 10,
    // 2. 双塔奇兵
    dtAutoClaimReward: true,
    dtCoreHeroes: DEFAULT_DT_HEROES.join(','),
    dtRefreshForCore: true,
    dtMaxRefreshPerWave: 1,
    dtTargetTowerLv: 3,
    dtBuyTickets: false,
    // 3. 战宠塔防
    mnBuyTickets: false,
    mnOpenerSummons: 4,
    mnOpenerRabbitCoin: 480,
    mnKeepTypes: [1, 3],   // 默认保留 猪(1) + 狗(3) 打伤害
    mnMergeTypes: [2, 4],  // 默认优先合成 兔(2) + 猫(4)
    mnMinRabbitKeep: 2,    // 辅助兔硬保留 2 只
    mnCatMergeEnemyLv: 3,  // 干扰猫优先在对面出现 >=3 星战宠时合成降级
    mnAutoCatSkill: true,
    mnAutoDogPigSkill: true,
    mnEmergencyEmptySlots: 1,
    mnEmergencySlots: 1,
    mnMinKeepCount: 8,
    mnShieldTriggerPct: 90,
    mnPetLoadout: {
      1: { career: '102', skillIndex: '0' },
      2: { career: '203', skillIndex: '1' },
      3: { career: '301', skillIndex: '1' },
      4: { career: '402', skillIndex: '0' }
    },
    mnSkillBuffMinUnits: 4,
    mnSkillDebuffMinMonsters: 6,
    mnSkillDmgMinMonsters: 8,
    mnSkillDmgProgressPct: 60,
    mnOvernightGuard: true,
    mnRestartMinutes: 60,
    mnDisconnectSec: 25,
    // 4. 群雄天梯
    cwCampId: 1,           // 1=蜀国（默认）, 2=吴国, 3=魏国
    cwSmartRow: true,
    cwAutoDeck: true,      // 蜀国出战前自动按已拥有卡牌搭配最优「蜀国+群雄百搭」卡组
    cwBuyTickets: false,   // 挑战券不足自动买10票
    cwWeiV2: true,
    cwProbe: true,
    cwPredictEnemy: true,  // P2 解阵引擎：预判敌方AI本回合上阵并逐行模拟选最优解阵
    // 5. 异界争锋
    acSmart: true,
    acUseCustomLineup: true,
    acTargetCards: DEFAULT_AC_CARDS.join(','),
    acCoreCards: DEFAULT_AC_CORES.join(','),
    acPivotRound: 6
  });

  let cfg = defaults();
  try {
    const saved = JSON.parse(w.localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') Object.assign(cfg, saved);
    if (cfg.dtCoreHeroes === '爱丽丝,伊斯塔尔,阿波罗,希尔芙') {
      cfg.dtCoreHeroes = DEFAULT_DT_HEROES.join(',');
      if(cfg.dtTargetTowerLv == 4) cfg.dtTargetTowerLv=3;
      if(cfg.dtMaxRefreshPerWave == 2) cfg.dtMaxRefreshPerWave=1;
    }
  } catch (_) {}
  function saveCfg() { try { w.localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) {} }

  function defaultMnStats() {
    return { started: 0, finished: 0, wins: 0, losses: 0, totalDurMs: 0, lastDurMs: 0, restarts: 0, sinceAt: Date.now(), records: [] };
  }
  let mnStats = defaultMnStats();
  try {
    const sm = JSON.parse(w.localStorage.getItem(MN_STATS_KEY) || '{}');
    if (sm && typeof sm === 'object') Object.assign(mnStats, sm);
  } catch (_) {}
  function saveMnStats() {
    try { w.localStorage.setItem(MN_STATS_KEY, JSON.stringify(mnStats)); } catch (_) {
      log('战绩未能保存到本机，请检查存储空间');
    }
    w.__YD_ARENA_PVP_HOST__?.onMinionStats?.();
  }
  function resetMnStats() {
    if (state.running || state.busy) return false;
    mnStats = defaultMnStats();
    saveMnStats();
    return true;
  }
  function fmtMnStatsLine() {
    const fin = Number(mnStats.finished) || 0;
    const wCnt = Number(mnStats.wins) || 0;
    const lCnt = Number(mnStats.losses) || 0;
    const rate = fin > 0 ? ((wCnt * 100) / fin).toFixed(1) + '%' : '-';
    const avg = fin > 0 && mnStats.totalDurMs > 0 ? fmtDur(mnStats.totalDurMs / fin) : '-';
    return '累计战绩（重启保留）：开 ' + (mnStats.started || 0) + ' 局 · 结 ' + fin + ' 局 · 胜 ' + wCnt + ' / 负 ' + lCnt + '（胜率 ' + rate + '）· 均耗时 ' + avg + (mnStats.restarts > 0 ? ' · 自动重启 ' + mnStats.restarts + ' 次' : '');
  }

  const state = {
    running: false,
    mode: '',
    busy: false,
    token: 0,
    timer: null,
    panel: null,
    action: '未启动',
    logs: [],
    stats: { games: 0, wins: 0, fails: 0, refreshes: 0 },
    lastActionAt: 0,
    // 异界争锋单局状态
    acAI: null,
    acSessionRef: null,
    acLineupApplied: false,
    // 战宠塔防单局状态
    mnSessionRef: null,
    mnRabbitOpened: false,
    mnMatchStartAt: 0,
    mnMatchDurations: [],
    // 夜间全自动守护状态
    startedAt: 0,
    disconnectSince: 0,
    pendingSafeRestart: false,
    reloading: false,
    // 双塔奇兵单波刷新计数
    dtRefreshCount: 0,
    dtLastCardSig: ''
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function alive(token) { return state.running && token === state.token; }
  function log(msg) {
    state.action = msg;
    state.logs.push('[' + new Date().toLocaleTimeString() + '] ' + msg);
    if (state.logs.length > 140) state.logs.shift();
    renderStatus();
  }

  function parseNameList(str) {
    return String(str || '')
      .split(/[,，、\s\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function langText(id) {
    if (id == null || id === '') return '';
    if (typeof id === 'string' && !/^\d+$/.test(id)) return id;
    try {
      const fns = [
        w.CommonUtils && w.CommonUtils.ConvertLanguageToText,
        w.UIUtils && w.UIUtils.ConvertLanguageToText,
        w.LanguageManager && w.LanguageManager.ConvertLanguageToText,
        w.GameGlobalYDXZ && w.GameGlobalYDXZ.LanguageModel && w.GameGlobalYDXZ.LanguageModel.getText
      ];
      for (const fn of fns) {
        if (typeof fn === 'function') {
          const r = fn(Number(id));
          if (r && String(r) !== String(id)) return String(r);
        }
      }
      const g = w.GameGlobalYDXZ;
      if (g && g.Config) {
        const lk = g.Config.LanguageConfig || g.Config.LangConfig || g.Config.KnightsLangConfig;
        if (lk && lk[id]) {
          const v = lk[id];
          return typeof v === 'string' ? v : String(v.cn || v.zh || v.text || v.desc || v.value || id);
        }
      }
    } catch (_) {}
    return String(id);
  }

  function findView(names) {
    const arr = Array.isArray(names) ? names : [names];
    const root = w.egret && w.egret.MainContext && w.egret.MainContext.instance && w.egret.MainContext.instance.stage;
    if (!root) return null;
    const stack = [root];
    while (stack.length) {
      const n = stack.pop();
      if (!n || n._close) continue;
      let cls = '';
      try { cls = w.egret.getQualifiedClassName(n); } catch (_) {}
      const skin = String(n.skinName || '');
      for (let i = 0; i < arr.length; i++) {
        if (cls === arr[i] || skin === arr[i] || skin === arr[i] + 'Skin') return n;
      }
      const ch = n.$children || n.children;
      if (ch) for (let i = 0; i < ch.length; i++) stack.push(ch[i]);
    }
    return null;
  }

  function tapBtn(btn) {
    if (!btn || !btn.visible || btn.enabled === false || btn.touchEnabled === false) return false;
    try {
      if (w.egret && w.egret.TouchEvent) {
        btn.dispatchEventWith(w.egret.TouchEvent.TOUCH_TAP, true);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function closeCommonRewardOrResultPopups() {
    const pop = findView(['CommonRewardPanel', 'OpenBoxPvpResultPanel', 'CkPvpResultPanel', 'ArenaResultPanel', 'FightResultPanel']);
    if (pop) {
      if (typeof pop.CloseSelf === 'function') pop.CloseSelf();
      else if (pop.confirmBtn) tapBtn(pop.confirmBtn);
      else if (pop.closeBtn) tapBtn(pop.closeBtn);
      return true;
    }
    return false;
  }

  function getMyPower(g) {
    try {
      const ob = g && g.OpenBoxModel;
      if (ob) {
        if (typeof ob.getServerPower === 'function') {
          const p = Number(ob.getServerPower()) || 0;
          if (p > 0) return p;
        }
        const p2 = Number(ob._serverPower) || Number(ob.SelfPowerCache) || Number(ob.attrCachePower) || 0;
        if (p2 > 0) return p2;
      }
      if (w.AttrPowerUtil && typeof w.AttrPowerUtil.getSelfPower === 'function') {
        const p3 = Number(w.AttrPowerUtil.getSelfPower()) || 0;
        if (p3 > 0) return p3;
      }
      if (g && g.SelfPowerCache && Number(g.SelfPowerCache.power) > 0) return Number(g.SelfPowerCache.power);
      if (ob && ob.info && Number(ob.info.power) > 0) return Number(ob.info.power);
    } catch (_) {}
    return 0;
  }

  // ==================== 1. 巅峰角斗场 (OpenBoxCrossSportsModel) ====================
  function csRank(g, model, data) {
    const id = g.actorModel?.actorID;
    const index = id == null ? -1 : (data.ranklist || []).findIndex(row => String(row.dbid) === String(id));
    return index >= 0 ? index + 1 : Number(model.GetArenaRank?.() || data.myRank) || 0;
  }

  function csClock() {
    const clock = w.GameServer || w.DateUtil;
    return Number(clock?.serverTimeMilli) || Number(clock?.serverTime) * 1000 || Date.now();
  }

  function csTicketOffer(g) {
    const index = Number(g?.Config?.KnightItemShopGoodsConfig?.[10500002]?.goodsId);
    const item = g?.Config?.KnightsShopGoodsConfig?.[index];
    const count = 100 / Number(item?.count);
    const price = Number(item?.costCount?.[0]);
    if (!Number.isSafeInteger(index) || index <= 0 || !Number.isInteger(count) || count < 1 ||
        Number(item?.switch) !== 1 || Number(item.showAwardType) !== 10500002 || Number(item.payId || 0) !== 0 ||
        item.costId?.length !== 1 || Number(item.costId[0]) !== 10300000 || item.costCount?.length !== 1 ||
        !Number.isSafeInteger(price) || price <= 0) return null;
    return { index, count, total: price * count, limit: Number(item.limit) || 0 };
  }

  function csBuyBatch(g, tickets) {
    const offer = csTicketOffer(g), ob = g.OpenBoxModel;
    if (!offer || typeof ob.sendBuyItem !== 'function') return stop('巅峰角斗场：无法确认钻石购券商品，停止购买');
    const { index, count, total, limit } = offer;
    if (limit > 0 && (typeof ob.getRechargeRecordInfo !== 'function' ||
        limit - Number(ob.getRechargeRecordInfo(index)?.count || 0) < count)) {
      return stop('巅峰角斗场：可购额度不足100张，停止购买');
    }
    if (!(Number(ob.getItemCountById(10300000)) >= total)) return stop('巅峰角斗场：购买100张需要' + total + '钻，余额不足');
    state.csPending = { phase:'购券', tickets, deadline:Date.now()+15000 };
    log('巅峰角斗场：申请购买100张挑战券，共' + total + '钻，等待到账');
    ob.sendBuyItem(index, count);
  }

  async function buyModeTickets10(g, label, multi, token) {
    const ob = g && g.OpenBoxModel;
    if (!ob || typeof ob.sendBuyItem !== 'function') {
      stop(label + '：无法找到购券接口，已停止');
      return false;
    }
    const itemMap = (g.Config && g.Config.KnightItemShopGoodsConfig) || {};
    const goodsMap = (g.Config && g.Config.KnightsShopGoodsConfig) || {};
    let ticketId = Number(
      (multi && (multi.ticketItemId || multi.costItemId || multi.costId || multi.itemId || multi._costId)) ||
      (multi && multi.config && (multi.config.costId || multi.config.itemId)) ||
      0
    );
    if (!ticketId) {
      const kw = label.indexOf('双塔') >= 0 ? /双塔|塔防|defence/i : /战宠|塔防|minion/i;
      const ic = (g.Config && g.Config.KnightsItemConfig) || {};
      const lang = (g.Config && g.Config.KnightsLangConfig) || {};
      for (const tid in itemMap) {
        const it = ic[tid];
        const nm = it && it.name != null ? String(lang[it.name] || it.name) : '';
        if (/挑战券|门票/.test(nm) && kw.test(nm)) { ticketId = Number(tid); break; }
      }
    }
    const goodsId = ticketId && itemMap[ticketId] ? Number(itemMap[ticketId].goodsId) : 0;
    const item = goodsId ? goodsMap[goodsId] : null;
    if (!ticketId || !item || Number(item.switch) !== 1 || Number(item.payId || 0) !== 0 ||
        !Array.isArray(item.costId) || Number(item.costId[0]) !== 10300000 ||
        !Array.isArray(item.costCount) || !(Number(item.costCount[0]) > 0)) {
      stop(label + '：无法确认自动购券商品，请手动购票');
      return false;
    }
    const perPack = Math.max(1, Number(item.count) || 1);
    const count = Math.max(1, Math.round(10 / perPack));
    const total = Number(item.costCount[0]) * count;
    const limit = Number(item.limit) || 0;
    if (limit > 0 && typeof ob.getRechargeRecordInfo === 'function' &&
        limit - Number(ob.getRechargeRecordInfo(goodsId)?.count || 0) < count) {
      stop(label + '：今日可购挑战券额度不足10张，已停止');
      return false;
    }
    const diamonds = Number(ob.getItemCountById(10300000)) || 0;
    if (diamonds < total) {
      stop(label + '：购买' + (count * perPack) + '张挑战券需要' + total + '钻，余额不足(' + diamonds + ')');
      return false;
    }
    const before = Number(ob.getItemCountById(ticketId)) || 0;
    log(label + '：挑战券不足，自动购买 ' + (count * perPack) + ' 张（消耗 ' + total + ' 钻）…');
    ob.sendBuyItem(goodsId, count);
    for (let i = 0; i < 24 && alive(token); i++) {
      await sleep(250);
      const after = Number(ob.getItemCountById(ticketId)) || 0;
      if (after > before) {
        log(label + '：购券成功，当前 ' + after + ' 张');
        return true;
      }
    }
    stop(label + '：购券未确认到账，已停止避免重复扣钻');
    return false;
  }

  function csBlocked(g, model, data, tickets) {
    let pending = state.csPending;
    const layer = findView(['CkServerFightingLayer','CkServerFightingTestLayer']);
    const result = findView('CkServerPvPFightingEndWin');
    const now = Date.now();
    if (pending && now > pending.deadline) {
      stop('巅峰角斗场：' + pending.phase + '超时，已停止，避免重复挑战或扣钻');
      return true;
    }
    if (pending?.phase === '购券') {
      closeCommonRewardOrResultPopups();
      if (tickets >= pending.tickets + 100) {
        state.csPending = null;
        log('巅峰角斗场：100张挑战券已到账，当前' + tickets + '张');
      }
      return true;
    }
    if (pending?.phase === '极速挑战') {
      if (now < pending.next || tickets >= pending.tickets) return true;
      state.csPending = pending = null;
    }
    if (pending?.phase === '刷新') {
      if (csClock() < pending.next || !data) return true;
      state.csPending = null;
      if (Array.isArray(data.challengelist) && data.challengelist !== pending.list) {
        log('巅峰角斗场：对手列表已更新');
      } else {
        log('巅峰角斗场：' + (Number(data.refreshtime) * 1000 > csClock() ? '游戏提示冷却中' : '尚未确认换人') + '，本次已计入尝试次数');
      }
      pending = null;
    }
    if (cfg.csFast && !pending) {
      const battle = (result || layer)?.battleData;
      if (!result && !layer || Number(battle?.type) === 109 && !battle?.isVcr) return false;
    }
    if (result || layer) {
      if (pending) pending.quietSince = 0;
      const battle = (result || layer).battleData;
      if (Number(battle?.type) !== 109 || battle.isVcr) {
        state.action = '等待其他战斗退出…';
        return true;
      }
      if (result) {
        if (pending && pending.phase === '战斗') {
          pending.win = battle.win;
          pending.settled = true;
        }
        // The official close button also notifies the battle layer to leave.
        if (state.csClosed !== result && tapBtn(result.closeBtn)) state.csClosed = result;
        state.action = '巅峰角斗场：结算完成，正在退场…';
      } else if (!layer.isSkip && !layer.isFinish && layer.closeBtn?.visible) {
        tapBtn(layer.closeBtn);
      }
      return true;
    }
    state.csClosed = null;
    if (g.CkFightingModel?.isInFight) {
      if (pending) pending.quietSince = 0;
      state.action = '巅峰角斗场战斗中，等待结算…';
      return true;
    }
    if (closeCommonRewardOrResultPopups()) return true;
    if (!pending) return false;
    if (pending.phase === '战斗') {
      const last = g.CkFightingModel?.lastFightData;
      if (!pending.settled) {
        if (!last || last === pending.last || Number(last.type) !== 109 || last.isVcr || tickets >= pending.tickets) return true;
        if (!pending.quietSince) pending.quietSince = now;
        if (now - pending.quietSince < 2000) return true;
        pending.win = last.win;
      }
      if (model._arenaTopRequestPending) return true;
      pending.phase = '战后同步';
      pending.data = data;
      pending.deadline = now + 15000;
      state.action = '巅峰角斗场：同步排名、挑战券和对手…';
      model.requestArenaTopInfo(!findView(['OpenBoxCrossSportsRankPanel','OpenBoxCrossSportsPanel']), false);
      return true;
    }
    if (!data || data === pending.data || model._arenaTopRequestPending || !Array.isArray(data.challengelist) || tickets >= pending.tickets) return true;
    state.csPending = null;
    const rank = csRank(g, model, data);
    const outcome = pending.win == null ? '已结算' : Number(pending.win) === 1 ? '胜利' : '失败';
    if (pending.win != null) state.stats[Number(pending.win) === 1 ? 'wins' : 'fails']++;
    log('巅峰角斗场第 ' + state.stats.games + ' 场：' + outcome + '，排名 ' + (pending.rank || '未上榜') + ' → ' + (rank || '未上榜') + '，剩余券 ' + tickets);
    return true;
  }

  async function tickCrossSports(g, token) {
    const model = g.OpenBoxCrossSportsModel;
    if (!model) throw Error('未读取到巅峰角斗场模块');
    const data = model.getArenaTopData?.();
    const tickets = Number(g.OpenBoxModel?.getItemCountById(10500002));
    if (!Number.isInteger(tickets) || tickets < 0) throw Error('巅峰角斗场：未读到挑战券数量');
    if (csBlocked(g, model, data, tickets)) return;
    if (cfg.maxGames > 0 && state.stats.games >= Number(cfg.maxGames)) {
      stop('已达到设定场次上限（' + cfg.maxGames + ' 场），自动停止');
      return;
    }
    if (!data || model._arenaTopRequestPending) {
      if (!model._arenaTopRequestPending) model.requestArenaTopInfo(false, false);
      state.action = '正在同步巅峰角斗场数据…';
      return;
    }
    const needsTickets = tickets <= Math.max(0, Number(cfg.keepTickets) || 0);
    if (needsTickets && !cfg.csBuyTickets) {
      stop('巅峰角斗场：挑战券已达保留下限（剩余 ' + tickets + ' 张），停止');
      return;
    }

    const myRank = csRank(g, model, data);
    if (cfg.csTargetRank > 0 && myRank > 0 && myRank <= Number(cfg.csTargetRank)) {
      if (cfg.csGuardEnabled) {
        state.action = '巅峰守榜中：当前第 ' + myRank + ' 名（达标 ≤' + cfg.csTargetRank + '），稍后自动巡检';
        renderStatus();
        await sleep(Math.max(30000, (Number(cfg.csGuardMinutes) || 10) * 60000));
        if (alive(token) && typeof model.requestArenaTopInfo === 'function') model.requestArenaTopInfo(false, false);
        return;
      }
      stop('🎉 巅峰角斗场已达目标排名（当前第 ' + myRank + ' 名 ≤ ' + cfg.csTargetRank + '）');
      return;
    }

    const rawList = Array.isArray(data.challengelist) ? data.challengelist : [];
    const list = rawList.map((s) => {
      if (!s) return null;
      const pid = s.playerId || s.dbid;
      if (!pid && pid !== 0) return null;
      const isRobot = Number(pid) < 1e4;
      const robotCfg = isRobot && g.Config && g.Config.KnightsBaseRobotConfig && g.Config.KnightsBaseRobotConfig[pid];
      return {
        playerId: pid,
        name: isRobot ? (robotCfg ? langText(robotCfg.namelangid) : ('机器人#' + pid)) : (s.name || String(pid)),
        headId: isRobot ? (robotCfg ? robotCfg.picture : 0) : (s.headId || s.headid || 0),
        headurl: isRobot ? '' : (s.headurl || ''),
        frame: isRobot ? 0 : (s.frame || 0),
        rankNum: Number(s.rankNum != null ? s.rankNum : s.score) || 0,
        power: Number(s.power) || 0,
        lv: Number(s.level || s.lv) || 0,
        isRobot
      };
    }).filter(Boolean);
    const nowMs = csClock();
    const myPower = getMyPower(g);
    if (!(myPower > 0)) { stop('巅峰角斗场：未读到自身战力，暂停挑战'); return; }
    const maxPower = myPower * Number(cfg.csMaxPowerRatio ?? 95) / 100;

    const valid = list.filter((op) => {
      const cd = typeof model.GetArenaChallengeTime === 'function' ? Number(model.GetArenaChallengeTime(op.playerId)) || 0 : 0;
      return cd < nowMs;
    });

    const beatable = valid
      .filter((op) => op.power > 0 && op.power <= maxPower)
      .sort((a, b) => b.rankNum - a.rankNum || a.power - b.power);

    const cap = Math.max(0, Number(cfg.csMaxRefresh ?? 3));
    let target = beatable[0];
    if (!target && cfg.csFightLowest && cfg.csAllowDiamondRefresh && cap > 0 && state.stats.refreshes >= cap) {
      target = valid.filter(op => Number.isFinite(op.power) && op.power > 0)
        .sort((a, b) => a.power - b.power)[0];
      if (target) log('巅峰角斗场：刷新次数已用完，解除本场战力限制，挑战可选对手中战力最低者');
    }
    if (!target) {
      const lowest = Math.min(...valid.filter(o => o.power > 0).map(o => o.power));
      const reason = Number.isFinite(lowest)
        ? '对手战力偏高（自身 ' + Math.round(myPower / 10000) + '万，最低对手 ' + Math.round(lowest / 10000) + '万）'
        : '暂无可挑战对手';
      if (!cfg.csAllowDiamondRefresh || state.stats.refreshes >= cap) {
        stop('巅峰角斗场：没有符合战力限制的对手，' + (cfg.csAllowDiamondRefresh ? '刷新次数已用完' : '未开启刷新') + '，停止挑战');
        return;
      }
      if (!g.OpenBoxModel.checkItemEnough(10300000, 20, false)) {
        stop('巅峰角斗场：钻石不足，停止刷新');
        return;
      }
      if (needsTickets && !(Number(g.OpenBoxModel.getItemCountById(10300000)) >= csTicketOffer(g)?.total + 20)) {
        stop('巅峰角斗场：无法确认刷新后仍能买足100张券，停止刷新');
        return;
      }
      state.csPending = { phase:'刷新', list:data.challengelist, next:nowMs+1000, deadline:Date.now()+15000 };
      state.stats.refreshes++;
      log('巅峰角斗场：' + reason + '，尝试20钻刷新（第 ' + state.stats.refreshes + '/' + cap + ' 次）');
      model.sendRefreshArenaTopChanllengeList();
      return;
    }
    if (needsTickets) return csBuyBatch(g, tickets);
    state.csPending = cfg.csFast
      ? { phase:'极速挑战', tickets, next:Date.now()+1500, deadline:Date.now()+15000 }
      : { phase:'战斗', tickets, rank:myRank, last:g.CkFightingModel?.lastFightData, deadline:Date.now()+120000 };
    state.stats.refreshes = 0;
    state.stats.games++;
    log('巅峰角斗场第 ' + state.stats.games + ' 场：挑战 ' + (target.name || target.playerId) + '（战力 ' + Math.round((Number(target.power) || 0) / 10000) + '万，剩余券 ' + tickets + '）');
    try {
      g.CkFightingModel.pvpFightData = {
        heroData: {
          name: g.OpenBoxModel.info.name,
          headId: g.OpenBoxModel.getHeadId(),
          headurl: g.OpenBoxModel.getHeadUrl(),
          frame: g.HeadFrameModel ? g.HeadFrameModel.frameId : 0,
          rankNum: model.GetArenaScore(),
          addNum: 0
        },
        enemyData: {
          name: target.name,
          headId: target.headId,
          headurl: target.headurl,
          frame: target.frame,
          rankNum: target.rankNum,
          addNum: 0
        }
      };
      g.OpenBoxModel.StartSeverPVPFight(109, target.playerId);
    } catch (e) {
      throw Error('发起巅峰挑战失败：' + (e && e.message || e));
    }
  }

  // ==================== 2. 双塔奇兵 (DefenceTowerModel · 核心卡组策略) ====================
  function getDtHeroName(g, hid, cell) {
    try {
      if (cell && cell.nameLab && cell.nameLab.text) return String(cell.nameLab.text).trim();
      if (cell && cell.heroNameLab && cell.heroNameLab.text) return String(cell.heroNameLab.text).trim();
      const hCfg = g.Config && g.Config.TowerDefenseHeroConfig && g.Config.TowerDefenseHeroConfig[hid];
      if (hCfg) {
        const n = langText(hCfg.nameDesc || hCfg.name);
        if (n && !/^\d+$/.test(n)) return n.trim();
        const itemCfg = hCfg.itemId && g.Config && g.Config.KnightsItemConfig && g.Config.KnightsItemConfig[hCfg.itemId];
        if (itemCfg) {
          const n2 = langText(itemCfg.name || itemCfg.desc);
          if (n2 && !/^\d+$/.test(n2)) return n2.trim();
        }
      }
    } catch (_) {}
    return '';
  }

  function listDtSelectableHeroes(g) {
    const out = [];
    try {
      const tbl = g && g.Config && g.Config.TowerDefenseHeroConfig;
      if (!tbl) return out;
      const seenNameQuality = new Set();
      for (const k in tbl) {
        const h = tbl[k];
        if (!h) continue;
        const q = Number(h.quality) || 0;
        const hid = Number(h.id || k);
        const name = getDtHeroName(g, hid, null);
        if (!name) continue;
        const key = name + '_' + q;
        if (seenNameQuality.has(key)) continue;
        seenNameQuality.add(key);
        out.push({ hid, name, quality: q });
      }
      out.sort((a, b) => b.quality - a.quality || a.hid - b.hid);
    } catch (_) {}
    return out;
  }

  async function tickDefenceTower(g, token) {
    const model = g.DefenceTowerModel;
    if (!model) throw Error('未读取到双塔奇兵模块');

    // 1. 结算页自动关闭（有超月卡优先点免广告双倍 watchBtn，否则点 certainBtn / skipRankView，并确保关闭战场层）+ 领段位首达奖励
    const endPop = findView(['DefenceTowerRankBattleEndPanel', 'DefenceTowerBattleEndPanel']);
    if (endPop) {
      state.dtRefreshCount = 0;
      state.dtLastCardSig = '';
      const hasSuperMonth = !!(g.OpenBoxModel && typeof g.OpenBoxModel.getMonthCardSuperDay === 'function' && Number(g.OpenBoxModel.getMonthCardSuperDay()) > 0);
      let closedBy = '';
      if (hasSuperMonth && endPop.watchBtn && endPop.watchBtn.visible && tapBtn(endPop.watchBtn)) {
        closedBy = '（已领免广告双倍奖励）';
      } else if (endPop.certainBtn && endPop.certainBtn.visible && tapBtn(endPop.certainBtn)) {
        closedBy = '';
      } else if (typeof endPop.skipRankView === 'function') {
        endPop.skipRankView();
      } else {
        if (typeof endPop.CloseSelf === 'function') endPop.CloseSelf();
        const blLeft = findView('DefenceTowerBattleLayer');
        if (blLeft) {
          if (w.ViewManager && typeof w.ViewManager.ins === 'function') {
            try { w.ViewManager.ins().close(blLeft); } catch (_) {}
          }
          if (typeof blLeft.CloseSelf === 'function') {
            try { blLeft.CloseSelf(); } catch (_) {}
          }
        }
      }
      log('双塔奇兵：本场结算完成' + closedBy);
      await sleep(700);
      // 兜底：若战场层仍残留在屏幕上且结算页已消失，强制关闭战场层防止卡死
      const leftoverLayer = findView('DefenceTowerBattleLayer');
      if (leftoverLayer && !findView(['DefenceTowerRankBattleEndPanel', 'DefenceTowerBattleEndPanel'])) {
        try {
          if (w.ViewManager && typeof w.ViewManager.ins === 'function') w.ViewManager.ins().close(leftoverLayer);
          else if (typeof leftoverLayer.CloseSelf === 'function') leftoverLayer.CloseSelf();
        } catch (_) {}
      }
      if (cfg.dtAutoClaimReward && typeof model.cehckRankFirstRewardRed === 'function' && model.cehckRankFirstRewardRed()) {
        try {
          const list = model.getRankFirstRewardsData ? model.getRankFirstRewardsData() : [];
          for (const r of list) {
            if (r && r.canGet && typeof model.sendRankReward === 'function') {
              model.sendRankReward(r.id);
              log('双塔奇兵：已领取段位首达奖励 #' + r.id);
            }
          }
        } catch (_) {}
      }
      return;
    }

    // 2. 匹配中等待
    if (findView(['DefenceTowerBattleMatchingPanel', 'DefenceTowerBattleMatchedPanel'])) {
      state.action = '双塔奇兵随机匹配中…';
      renderStatus();
      return;
    }

    // 3. 局内运营：优先核心卡（默认 斯巴达/敖丙/尼德霍格），未命中可刷新，金币够自动升塔
    const layer = findView('DefenceTowerBattleLayer');
    if (layer) {
      const coreNames = parseNameList(cfg.dtCoreHeroes);
      if (Date.now() - state.lastActionAt > 360) {
        state.lastActionAt = Date.now();
        const coin = Number(g.DefenceTowerRewardManager && g.DefenceTowerRewardManager.MyCoin) || 0;
        const bdm = g.DefenceTowerBattleDataManager;
        const em = g.DefenceTowerEntityManager;
        let acted = false;

        const curCount = em && typeof em.GetHeroCount === 'function' ? Number(em.GetHeroCount(1)) || 0 : 0;
        const maxCount = bdm && typeof bdm.GetHeroMaxCount === 'function' ? Number(bdm.GetHeroMaxCount(1)) || 0 : 0;
        const lv = bdm && typeof bdm.GetTowerLevel === 'function' ? Number(bdm.GetTowerLevel(1)) || 1 : 1;
        const lvCosts = g.Config && g.Config.TowerDefenseBaseConfig && g.Config.TowerDefenseBaseConfig.LevelUpCost;
        const rawUpgradeCost = lvCosts && Number(lvCosts[lv - 1]) || 0;
        const targetLv = Math.max(1, Math.min(6, Math.floor(Number(cfg.dtTargetTowerLv) || 3)));
        const upgradeCost = lv < targetLv ? rawUpgradeCost : 0;
        const isTowerFull = maxCount > 0 && curCount >= maxCount;

        // 3a. 升塔优先判断：如果场上人数已满且金币足够升塔，先升塔腾格子
        try {
          if (bdm && em && typeof layer.OnUpgradeClick === 'function') {
            if (upgradeCost > 0 && coin >= upgradeCost && (isTowerFull || !(layer.heroList && layer.heroList.visible))) {
              layer.OnUpgradeClick();
              acted = true;
              log('双塔奇兵：升级战车塔至 Lv.' + (lv + 1) + '（耗金 ' + upgradeCost + '）');
            }
          }
        } catch (_) {}

        // 3b. 候选英雄三选一
        let holdingForExpand = false;
        if (!acted && layer.heroList && layer.heroList.visible) {
          try {
            const listComp = layer.heroList;
            const n = listComp.numElements || 0;
            const candidates = [];
            for (let i = 0; i < n; i++) {
              const cell = listComp.getElementAt(i);
              if (!cell || !cell.visible || !cell.data) continue;
              const hid = Number(cell.data.id || cell.data.heroId || cell.data) || 0;
              if (!hid) continue;
              const name = getDtHeroName(g, hid, cell);
              const coreIdx = coreNames.findIndex((cn) => name && (name === cn || name.includes(cn) || cn.includes(name)));
              const curStar = bdm && typeof bdm.GetHeroStarByHeroId === 'function' ? Number(bdm.GetHeroStarByHeroId(hid, 1)) || 0 : 0;
              const hCfg = g.Config && g.Config.TowerDefenseHeroConfig && g.Config.TowerDefenseHeroConfig[hid];
              const maxStar = (hCfg && Number(hCfg.maxStar)) || 4;
              const quality = (hCfg && Number(hCfg.quality)) || Number(cell.data.quality) || 0;
              const isMaxed = curStar >= maxStar;
              // 检查空位是否满了（新英雄需要空位，已上阵英雄直接升星不需要空位）
              const canPick = !isMaxed && (curStar > 0 || !isTowerFull);

              let score = 0;
              if (coreIdx >= 0) {
                score += 20000 - coreIdx * 200; // 核心卡最高优先
                // 同名核心卡（如爱丽丝既有红卡又有超凡）绝对优先选超凡(quality>=7)
                if (quality >= 7) score += 8000;
                else if (quality === 6) score += 1000;
                if (curStar > 0) score += 2000 + curStar * 500; // 已上阵核心优先升星
              } else {
                if (curStar > 0) score += 1200 + curStar * 200;
                else score += 300 + quality * 80;
              }
              candidates.push({ i, cell, hid, name, quality, coreIdx, curStar, isMaxed, canPick, score });
            }

            const sig = candidates.map((c) => c.hid).join(',');
            if (sig && sig !== state.dtLastCardSig) {
              state.dtLastCardSig = sig;
              state.dtRefreshCount = 0;
            }

            const pickable = candidates.filter((c) => c.canPick).sort((a, b) => b.score - a.score);
            const hasPickableCore = pickable.some((c) => c.coreIdx >= 0);
            const waitingCoreForSlot = candidates.some((c) => c.coreIdx >= 0 && !c.isMaxed && !c.canPick);

            // 关键修复：如果候选里已经刷到了未上阵的核心卡，但因为战车格子满了暂时选不了，且还能扩建 → 锁住当前候选卡攒钱扩建！绝不刷掉核心卡！
            if (waitingCoreForSlot && !hasPickableCore && upgradeCost > 0) {
              holdingForExpand = true;
              acted = true;
            }

            // 若候选里完全没有核心卡（包括等格子的核心卡）且未达刷新上限，才花金币刷新
            if (!acted && !hasPickableCore && !waitingCoreForSlot && cfg.dtRefreshForCore && coreNames.length > 0 && state.dtRefreshCount < (Number(cfg.dtMaxRefreshPerWave) || 1) && typeof layer.OnRefreshClick === 'function') {
              const refCost = bdm && typeof bdm.GetHeroRefreshCostNum === 'function' ? Number(bdm.GetHeroRefreshCostNum()) : 999999;
              if (coin >= refCost && (!isTowerFull || upgradeCost <= 0)) {
                state.dtRefreshCount++;
                layer.OnRefreshClick();
                acted = true;
                log('双塔奇兵：候选未出核心卡，花费 ' + refCost + ' 金刷新（第 ' + state.dtRefreshCount + ' 次）');
              }
            }

            if (!acted && pickable.length > 0 && layer.m_fsmState !== 2) {
              const best = pickable[0];
              // 关键修复：heroList 是 eui.List，必须直接调用 layer.OnItemClick({ item, itemIndex })，不能用 TOUCH_TAP
              if (typeof layer.OnItemClick === 'function') {
                listComp.selectedIndex = best.i;
                listComp.selectedItem = best.cell.data;
                layer.OnItemClick({ item: best.cell.data, itemIndex: best.i });
                acted = true;
              } else if (tapBtn(best.cell)) {
                acted = true;
              }
              if (acted) {
                log('双塔奇兵：选择 ' + (best.coreIdx >= 0 ? '★核心 ' : '') + (best.name || '#' + best.hid) + (best.curStar > 0 ? '（升至 ' + (best.curStar + 1) + ' 星）' : '（上阵）'));
              }
            }
          } catch (_) {}
        }

        // 3c. 当前没有候选卡（heroList 不可见）时：
        // 若战车已满员且还能扩建（upgradeCost > 0），先攒钱扩建战车，不乱花金币刷卡；有空位或已满级才主动点刷新出卡
        if (!acted && !holdingForExpand && (!layer.heroList || !layer.heroList.visible) && layer.m_fsmState !== 2 && typeof layer.OnRefreshClick === 'function') {
          try {
            if (!isTowerFull || upgradeCost <= 0) {
              const refCost = bdm && typeof bdm.GetHeroRefreshCostNum === 'function' ? Number(bdm.GetHeroRefreshCostNum()) : 999999;
              if (refCost >= 0 && coin >= refCost) {
                layer.OnRefreshClick();
                acted = true;
                log('双塔奇兵：自动点击刷新出卡（耗金 ' + refCost + '）');
              }
            }
          } catch (_) {}
        }
        state.action = '双塔奇兵对战中（金币 ' + coin + (holdingForExpand ? ' · 锁核心卡攒钱扩建 ' + coin + '/' + upgradeCost : (isTowerFull && upgradeCost > 0 ? ' · 满员攒钱扩建 ' + coin + '/' + upgradeCost : '')) + '）· 核心卡：' + (coreNames.join('/') || '自动');
      }
      renderStatus();
      return;
    }

    // 4. 战斗外：检查门票并通过官方匹配弹窗进入排位（不能裸发 sendRankBattleStart，否则无监听不会进局）
    const multi = model.multipleChallengeData;
    if (multi && typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
      if (!cfg.dtBuyTickets) { stop('双塔奇兵：挑战券不足，已停止'); return; }
      const bought = await buyModeTickets10(g, '双塔奇兵', multi, token);
      if (!bought) return;
      if (typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
        stop('双塔奇兵：购券后仍不足，已停止');
        return;
      }
    }
    state.stats.games++;
    const teamId = typeof model.GetBattleTeamId === 'function' ? model.GetBattleTeamId() : 1;
    log('双塔奇兵第 ' + state.stats.games + ' 场：打开官方匹配界面（队伍 ' + teamId + '，核心：' + parseNameList(cfg.dtCoreHeroes).join('/') + '）');
    try {
      if (g.DefenceTowerBattleDataManager) g.DefenceTowerBattleDataManager.BattleType = 2; // 2 = 排位模式（DefenceTowerBattleMatchingPanel 判定字段）
      const startPop = findView('DefenceTowerStartBattlePanel');
      let matchView = null;
      if (startPop && startPop.battleBtn && tapBtn(startPop.battleBtn)) {
        matchView = findView('DefenceTowerBattleMatchingPanel');
      } else if (w.ViewManager && w.DefenceTowerBattleMatchingPanel) {
        matchView = w.ViewManager.ins().open(w.DefenceTowerBattleMatchingPanel);
      } else {
        const mult = (multi && Number(multi.multiple)) || 1;
        model.sendRankBattleStart(teamId, mult);
      }
      // 修复游戏自身面板复用 bug：第 2 场起 _isFisrtMatch 会残留为 false 导致永远不发匹配请求
      if (matchView) {
        matchView._isFisrtMatch = true;
        if (matchView.cancelBtn) matchView.cancelBtn.visible = true;
      }
    } catch (e) {
      throw Error('双塔奇兵发起匹配失败：' + (e && e.message || e));
    }
    await sleep(1800);
  }

  // ==================== 3. 战宠塔防 (MinionModel · 开局4抽攒480兔爆金 + 留猫狗合猪兔 + 技能循环) ====================
  function getMinionEntityType(g, ent) {
    try {
      const hid = ent.data && (ent.data.id || ent.data.heroId);
      const car = ent.career || (ent.data && ent.data.career);
      const pCfg = g.Config && g.Config.MinionPartnerConfig && g.Config.MinionPartnerConfig[hid] && g.Config.MinionPartnerConfig[hid][car];
      if (pCfg && pCfg.type) return Number(pCfg.type);
      if (car >= 100 && car < 500) return Math.floor(car / 100);
    } catch (_) {}
    return 0;
  }

  function calcRabbitEconomyTarget(g, bdm) {
    try {
      const ph = bdm && typeof bdm.getPoolHeroByType === 'function' ? bdm.getPoolHeroByType(1, 2) : null;
      if (!ph || !ph.skillId) return { target: 0, cap: 0, mult: 0, lv: 0, isEconomy: false };
      const skId = Number(ph.skillId);
      const skCfg = g && g.Config && g.Config.MinionUniqueSkillConfig && g.Config.MinionUniqueSkillConfig[skId];
      const buffId = skCfg && Array.isArray(skCfg.buffList) ? Number(skCfg.buffList[0]) : skId;
      const bfCfg = g && g.Config && g.Config.MinionSkillBuffConfig && g.Config.MinionSkillBuffConfig[buffId];
      if (bfCfg && Number(bfCfg.effectType) === 34 && Array.isArray(bfCfg.param) && bfCfg.param.length >= 2) {
        const rate = Number(bfCfg.param[0]) || 10000;
        const cap = Number(bfCfg.param[1]) || 0;
        if (rate > 0 && cap > 0) {
          return {
            target: Math.ceil((cap * 10000) / rate),
            cap,
            mult: rate / 10000,
            lv: Number(skCfg && skCfg.lv) || 0,
            isEconomy: true
          };
        }
      }
      // 兜底表（2101..2106）
      const fallback = { 2101: [200, 200, 1, 1], 2102: [250, 300, 1.2, 2], 2103: [300, 420, 1.4, 3], 2104: [400, 640, 1.6, 4], 2105: [400, 800, 2, 5], 2106: [480, 1200, 2.5, 6] };
      if (fallback[skId]) {
        const f = fallback[skId];
        return { target: f[0], cap: f[1], mult: f[2], lv: f[3], isEconomy: true };
      }
    } catch (_) {}
    return { target: 0, cap: 0, mult: 0, lv: 0, isEconomy: false };
  }

  function isDogShieldSkill(g, bdm) {
    try {
      const ph = bdm && typeof bdm.getPoolHeroByType === 'function' ? bdm.getPoolHeroByType(1, 3) : null;
      if (!ph || !ph.skillId) return false;
      const skId = Number(ph.skillId);
      const skCfg = g && g.Config && g.Config.MinionUniqueSkillConfig && g.Config.MinionUniqueSkillConfig[skId];
      const buffTbl = g && g.Config && g.Config.MinionSkillBuffConfig;
      const buffIds = skCfg && Array.isArray(skCfg.buffList) && skCfg.buffList.length ? skCfg.buffList : [skId];
      for (let i = 0; i < buffIds.length; i++) {
        const bf = buffTbl && buffTbl[Number(buffIds[i])];
        if (bf && Number(bf.effectType) === 22) return true;
      }
      const nm = skCfg && skCfg.name != null ? langText(skCfg.name) : '';
      if (/护盾|守护/.test(nm)) return true;
    } catch (_) {}
    return false;
  }

  function getCamp1Monsters(em) {
    const out = [];
    if (!em) return out;
    if (Array.isArray(em._monsterEntityList)) {
      for (let i = 0; i < em._monsterEntityList.length; i++) {
        const m = em._monsterEntityList[i];
        if (!m || m.isDie || (typeof m.isActivate === 'function' && !m.isActivate())) continue;
        const camp = Number((m.data && m.data.camp) != null ? m.data.camp : m.camp);
        if (camp === 1) out.push(m);
      }
      return out;
    }
    const uids = typeof em.getMonsetrUidsByCamp === 'function'
      ? (em.getMonsetrUidsByCamp(1) || [])
      : (typeof em.getMonsterUidsByCamp === 'function' ? (em.getMonsterUidsByCamp(1) || []) : []);
    for (let i = 0; i < uids.length; i++) {
      const m = em.getEntityByUid(uids[i]);
      if (m && !m.isDie && (typeof m.isActivate !== 'function' || m.isActivate())) out.push(m);
    }
    return out;
  }

  function assessMinionDanger(g, em, bdm) {
    const out = {
      shieldVal: 0,
      curHp: 0,
      totalDis: 0,
      monsterCount: 0,
      maxProgress: 0,
      minRemainSec: Infinity,
      needShieldNow: false,
      holdCdForShield: false,
      reason: ''
    };
    try {
      const life = em && typeof em.getLifeEntityByCamp === 'function' ? em.getLifeEntityByCamp(1) : null;
      out.shieldVal = Number(life && life.shield && life.shield.value) || 0;
      out.curHp = Number(life && (life.curHp != null ? life.curHp : life._curHp)) || 0;
      const mm = w.MinionMapMgr && typeof w.MinionMapMgr.ins === 'function' ? w.MinionMapMgr.ins() : null;
      const disArr = mm && mm._monsterMoveDis && mm._monsterMoveDis[1];
      const totalDis = Array.isArray(disArr) && disArr.length ? Number(disArr[disArr.length - 1]) || 0 : 0;
      out.totalDis = totalDis;
      const monsters = getCamp1Monsters(em);
      const moveAttrKey = w.MinionConst && w.MinionConst.AttrType && w.MinionConst.AttrType.moveSpeed;
      const triggerNum = Math.max(50, Math.min(99, Number(cfg.mnShieldTriggerPct) || 90));
      const triggerPct = triggerNum / 100;
      const holdPct = Math.max(0.40, triggerPct - 0.15);
      for (let i = 0; i < monsters.length; i++) {
        const m = monsters[i];
        out.monsterCount++;
        const moved = Number(m.data && m.data.movedDis) || 0;
        let speed = 0;
        if (typeof m.getFinAttrValue === 'function' && moveAttrKey != null) {
          speed = Number(m.getFinAttrValue(moveAttrKey)) || 0;
        }
        if (!(speed > 0)) speed = Number(m.data && m.data.attrData && m.data.attrData.moveSpeed) || 0;
        const progress = totalDis > 0 ? Math.max(0, Math.min(1, moved / totalDis)) : (moved > 0 ? Math.min(1, moved / 1600) : 0);
        const remainSec = totalDis > 0 && speed > 0 ? Math.max(0, (totalDis - moved) / speed) : Infinity;
        if (progress > out.maxProgress) out.maxProgress = progress;
        if (remainSec < out.minRemainSec) out.minRemainSec = remainSec;
      }
      if (out.shieldVal <= 0) {
        out.holdCdForShield = out.maxProgress >= holdPct;
        out.needShieldNow = out.maxProgress >= triggerPct;
        if (out.needShieldNow) {
          const secTxt = Number.isFinite(out.minRemainSec) ? ('距基地 ' + out.minRemainSec.toFixed(1) + '秒') : '';
          const pctTxt = '进度 ' + Math.round(out.maxProgress * 100) + '% ≥ ' + triggerNum + '%';
          out.reason = '局势危险开护盾（' + [pctTxt, secTxt, '场上' + out.monsterCount + '怪'].filter(Boolean).join(' · ') + '）';
        }
      }
    } catch (_) {}
    return out;
  }

  function tryCastMinionSkill(g, bp, em, bdm, targetType, reasonLabel) {
    try {
      const life = em && typeof em.getLifeEntityByCamp === 'function' ? em.getLifeEntityByCamp(1) : null;
      if (!life || typeof life.useUniqueSkill !== 'function') return false;
      if (Number(life.uniqueSkillCD) > 0 || Number(life._uniqueSkillCD) > 0) return false;
      const ph = bdm && typeof bdm.getPoolHeroByType === 'function' ? bdm.getPoolHeroByType(1, targetType) : null;
      if (!ph || !ph.skillId) return false;
      const skCfg = g.Config && g.Config.MinionUniqueSkillConfig && g.Config.MinionUniqueSkillConfig[ph.skillId];
      const maxUse = (skCfg && Number(skCfg.useCount)) || 1;
      const usedBefore = typeof life.getUseSkillCountByType === 'function' ? (Number(life.getUseSkillCountByType(ph.skillId)) || 0) : 0;
      if (usedBefore >= maxUse) return false;
      life.useUniqueSkill(ph.skillId, targetType);
      const usedAfter = typeof life.getUseSkillCountByType === 'function' ? (Number(life.getUseSkillCountByType(ph.skillId)) || 0) : (usedBefore + 1);
      if (usedAfter > usedBefore || Number(life._uniqueSkillCD) > 0 || Number(life.uniqueSkillCD) > 0) {
        const spName = (MINION_SPECIES.find((s) => s.type === targetType) || { name: targetType }).name;
        log('战宠塔防：已释放【' + spName + '】技能 #' + ph.skillId + (reasonLabel ? '（' + reasonLabel + '）' : ''));
        return true;
      }
    } catch (_) {}
    return false;
  }

  function saveResumeFlag(modeKey, reason) {
    try {
      w.localStorage.setItem(RESUME_KEY, JSON.stringify({
        mode: modeKey,
        enabled: true,
        ts: Date.now(),
        reason: reason || ''
      }));
    } catch (_) {}
  }

  function clearResumeFlag() {
    try { w.localStorage.removeItem(RESUME_KEY); } catch (_) {}
  }

  function getGameNetStatus() {
    try {
      if (w.navigator && w.navigator.onLine === false) return { online: false, reason: '浏览器离线' };
      const Sock = w.GameSocket || (w.egret && typeof w.egret.getDefinitionByName === 'function' && w.egret.getDefinitionByName('GameSocket'));
      if (Sock && typeof Sock.ins === 'function') {
        const ins = Sock.ins();
        if (ins) {
          if (ins.connected === false) return { online: false, reason: '游戏连接已断开' };
          if (typeof ins.GetSocketState === 'function') {
            const st = Number(ins.GetSocketState());
            if (st !== 3) return { online: false, reason: 'Socket未连接(状态' + st + ')' };
          }
        }
      }
      const g = w.GameGlobalYDXZ;
      if (!g || !g.actorModel || !g.actorModel.actorID) return { online: false, reason: '角色未在线' };
      return { online: true, reason: '网络正常' };
    } catch (_) {
      return { online: true, reason: '网络正常' };
    }
  }

  function triggerAutoReload(reason) {
    if (state.reloading) return;
    state.reloading = true;
    const modeKey = state.mode || 'minionTower';
    if (modeKey === 'minionTower') {
      mnStats.restarts = (Number(mnStats.restarts) || 0) + 1;
      saveMnStats();
    }
    saveResumeFlag(modeKey, reason);
    state.running = false;
    state.token++;
    clearTimeout(state.timer);
    state.timer = null;
    log('夜间守护：' + reason + '，2.5秒后自动刷新页面并续打【' + (MODE_META[modeKey] ? MODE_META[modeKey].name : modeKey) + '】…');
    renderStatus();
    setTimeout(() => {
      try { w.location.reload(); } catch (_) {}
    }, 2500);
  }

  function fmtDur(ms) {
    const sec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? (m + '分' + (s < 10 ? '0' : '') + s + '秒') : (s + '秒');
  }

  async function tickMinionTower(g, token) {
    const model = g.MinionModel;
    if (!model) throw Error('未读取到战宠塔防模块');

    // 1. 结算页自动关闭
    const endPop = findView(['MinionBattleEndPanel', 'MinionBattlePveEndPanel']);
    if (endPop) {
      if (state.mnLastEnd === endPop) return;
      state.mnLastEnd = endPop;
      state.mnAwaiting = 0;
      let durMs = state.mnMatchStartAt > 0 ? (Date.now() - state.mnMatchStartAt) : 0;
      const bdm0 = w.MinionBattleDataMgr && typeof w.MinionBattleDataMgr.ins === 'function' ? w.MinionBattleDataMgr.ins() : null;
      if (!(durMs > 0)) {
        try {
          if (bdm0 && typeof bdm0.getBattleTime === 'function') durMs = Number(bdm0.getBattleTime(6)) || 0;
        } catch (_) {}
      }
      let isWin = null;
      try {
        if (typeof endPop._isWin === 'boolean') isWin = endPop._isWin;
        else if (endPop.currentState === 'win' || endPop.currentState === 'lose') isWin = endPop.currentState === 'win';
        else if (endPop.playerScore && endPop.playerScore.data && typeof endPop.playerScore.data.win === 'boolean') isWin = endPop.playerScore.data.win;
        else if (bdm0 && bdm0.settlementType != null) isWin = Number(bdm0.settlementType) === 0;
      } catch (_) {}
      state.mnSessionRef = null;
      state.mnRabbitOpened = false;
      state.mnMatchStartAt = 0;
      // The game renders fvalue as the signed change after rank protection.
      const score = endPop.playerScore?.data;
      const delta = Number.isFinite(score?.fvalue) ? score.fvalue : null;
      const before = Number.isFinite(score?.cvalue) ? score.cvalue : null;
      const readMinionEnemy = (b, pop) => {
        const info = (b && (b.enemyInfo || (typeof b.getEnemyInfo === 'function' ? b.getEnemyInfo() : null))) || null;
        const name = (info && typeof info.name === 'string' && info.name.trim()) ||
          (pop && pop.enemyName && typeof pop.enemyName.text === 'string' && pop.enemyName.text.trim()) || '';
        const isAi = info ? (info.dbid == null || Number(info.dbid) === 0 || Number(info.point) < 0) : null;
        const point = (info && Number.isFinite(Number(info.point)) && Number(info.point) > 0) ? Number(info.point) : null;
        let ePower = null, sPower = null;
        try {
          if (b && typeof b.getCampPower === 'function') {
            const ep = Number(b.getCampPower(2)), sp = Number(b.getCampPower(1));
            if (Number.isFinite(ep) && ep > 0) ePower = ep;
            if (Number.isFinite(sp) && sp > 0) sPower = sp;
          }
        } catch (_) {}
        if (!name && point == null && ePower == null) return null;
        return { name: name || '未知对手', isAi, point, ePower, sPower };
      };
      const curEnemy = readMinionEnemy(bdm0, endPop);
      const enemy = curEnemy ? Object.assign({}, state.mnEnemy || {}, curEnemy) : (state.mnEnemy || null);
      state.mnEnemy = null;
      mnStats.finished = (Number(mnStats.finished) || 0) + 1;
      if (!Array.isArray(mnStats.records)) mnStats.records = [];
      const rec = { no: mnStats.finished, at: Date.now(), win: isWin, delta, before, duration: durMs };
      if (enemy) rec.enemy = enemy;
      mnStats.records.push(rec);
      if (isWin === true) mnStats.wins = (Number(mnStats.wins) || 0) + 1;
      else if (isWin === false) mnStats.losses = (Number(mnStats.losses) || 0) + 1;
      if (durMs > 0) {
        mnStats.totalDurMs = (Number(mnStats.totalDurMs) || 0) + durMs;
        mnStats.lastDurMs = durMs;
        state.mnMatchDurations.push(durMs);
      }
      saveMnStats();
      const resTxt = (isWin === true ? '【胜】' : (isWin === false ? '【负】' : '【结】')) +
        (delta == null ? '分差未返回' : (delta>0?'+':'')+delta+'分');
      const oppTxt = enemy ? (' · 对手 ' + enemy.name + (enemy.isAi ? '[AI]' : '') +
        (enemy.point != null ? '(' + enemy.point + '分)' : '') +
        (enemy.ePower != null ? ' 战力' + enemy.ePower + (enemy.sPower != null ? '/我' + enemy.sPower : '') : '')) : '';
      if (typeof endPop.onCloseClick === 'function') endPop.onCloseClick();
      else if (typeof endPop.CloseSelf === 'function') endPop.CloseSelf();
      const avg = mnStats.finished > 0 && mnStats.totalDurMs > 0 ? fmtDur(mnStats.totalDurMs / mnStats.finished) : '-';
      log('战宠塔防：第 ' + mnStats.finished + ' 局' + resTxt + oppTxt + (durMs > 0 ? ' · 耗时 ' + fmtDur(durMs) : '') + '（累计 胜' + mnStats.wins + '/负' + mnStats.losses + '，均耗时 ' + avg + '）');
      await sleep(700);
      if (state.pendingSafeRestart && cfg.mnOvernightGuard) {
        triggerAutoReload('本局已结算，执行到点安全重启');
      }
      return;
    }

    // 2. 匹配中等待
    const mnMatch = findView(['MinionBattleMatchingPanel', 'MinionBattleMatchedPanel']);
    if (mnMatch) {
      state.mnLastEnd = null;
      state.mnAwaiting = Date.now();
      if (Number(mnMatch._curWaitTime) >= 12 && mnMatch.cancelBtn && !mnMatch.cancelBtn.visible) {
        state.action = '战宠塔防：跨服匹配无响应（如开着极速开箱请先暂停开箱，或稍后重试）';
      } else {
        state.action = '战宠塔防随机匹配中…（' + (Number(mnMatch._curWaitTime) || 0) + '秒）';
      }
      renderStatus();
      return;
    }

    // 3. 局内运营：严格执行用户 2.1 ~ 2.5 战术
    const bp = findView('MinionBattlePanel');
    if (bp) {
      if (state.mnLastEnd) return;
      state.mnAwaiting = Date.now();
      const em = w.MinionEntityMgr && typeof w.MinionEntityMgr.ins === 'function' ? w.MinionEntityMgr.ins() : null;
      const bdm = w.MinionBattleDataMgr && typeof w.MinionBattleDataMgr.ins === 'function' ? w.MinionBattleDataMgr.ins() : null;
      const rabbitEco = calcRabbitEconomyTarget(g, bdm);

      if (state.mnSessionRef !== bp) {
        state.mnSessionRef = bp;
        state.mnRabbitOpened = false;
        state.mnMatchStartAt = Date.now();
        try {
          const info0 = bdm && (bdm.enemyInfo || (typeof bdm.getEnemyInfo === 'function' ? bdm.getEnemyInfo() : null));
          const ep0 = bdm && typeof bdm.getCampPower === 'function' ? Number(bdm.getCampPower(2)) : NaN;
          const sp0 = bdm && typeof bdm.getCampPower === 'function' ? Number(bdm.getCampPower(1)) : NaN;
          state.mnEnemy = info0 ? {
            name: (typeof info0.name === 'string' && info0.name.trim()) || '未知对手',
            isAi: info0.dbid == null || Number(info0.dbid) === 0 || Number(info0.point) < 0,
            point: Number.isFinite(Number(info0.point)) && Number(info0.point) > 0 ? Number(info0.point) : null,
            ePower: Number.isFinite(ep0) && ep0 > 0 ? ep0 : null,
            sPower: Number.isFinite(sp0) && sp0 > 0 ? sp0 : null
          } : null;
        } catch (_) { state.mnEnemy = null; }
        mnStats.started = (Number(mnStats.started) || 0) + 1;
        saveMnStats();
        log('战宠塔防：累计第 ' + mnStats.started + ' 局开始计时');
        const ecoTip = rabbitEco.isEconomy
          ? ('Lv.' + rabbitEco.lv + '兔技能 ' + rabbitEco.mult + '倍上限' + rabbitEco.cap + ' → 自动攒' + rabbitEco.target + '币爆金')
          : '未携带经济兔技能，直接进入召唤合成循环';
        log('战宠塔防：进入对局，开局4抽 · ' + ecoTip);
      }
      // 关键修复：coin 是加密 DefData 对象，必须通过 bdm.getCoin(1) 读取真实金币数值！
      let coin = 0;
      try {
        if (bdm && typeof bdm.getCoin === 'function') coin = Number(bdm.getCoin(1)) || 0;
        else if (bdm && bdm._campDataMap && bdm._campDataMap[1] && bdm._campDataMap[1].coin) {
          const cObj = bdm._campDataMap[1].coin;
          coin = typeof cObj.getValue === 'function' ? Number(cObj.getValue()) || 0 : Number(cObj) || 0;
        }
      } catch (_) {}
      const summonCount = bdm && typeof bdm.getSummonCount === 'function' ? Number(bdm.getSummonCount(1)) || 0 : 0;
      const summonCost = bdm && typeof bdm.getSummonCost === 'function' ? Number(bdm.getSummonCost(1)) || 0 : 0;
      const emptySits = bdm && typeof bdm.getEmptySitCount === 'function' ? Number(bdm.getEmptySitCount(1)) : 99;
      const hasRabbitInPool = !!(bdm && typeof bdm.getPoolHeroByType === 'function' && bdm.getPoolHeroByType(1, 2));

      function doMinionSummon() {
        if (bp.summonBtn && bp.summonBtn.visible && bp.summonBtn.enabled !== false && tapBtn(bp.summonBtn)) return true;
        if (typeof bp.onSummonBtnClick === 'function') { try { bp.onSummonBtnClick(); return true; } catch (_) {} }
        if (typeof bp.onSummonClick === 'function') { try { bp.onSummonClick(); return true; } catch (_) {} }
        return false;
      }

      if (Date.now() - state.lastActionAt > 280) {
        state.lastActionAt = Date.now();
        const openerSummons = 4;
        const rabbitTargetCoin = rabbitEco.isEconomy ? rabbitEco.target : 0;
        const mergeTypes = Array.isArray(cfg.mnMergeTypes) ? cfg.mnMergeTypes.map(Number) : [1, 2];
        const keepTypes = Array.isArray(cfg.mnKeepTypes) ? cfg.mnKeepTypes.map(Number) : [3, 4];

        let phaseText = '';
        let holdingForRabbit = false;

        const dogIsShield = isDogShieldSkill(g, bdm);
        const danger = (cfg.mnAutoDogPigSkill && dogIsShield) ? assessMinionDanger(g, em, bdm) : null;
        let emergencyShieldUsed = false;
        if (danger && danger.needShieldNow) {
          emergencyShieldUsed = tryCastMinionSkill(g, bp, em, bdm, 3, danger.reason);
        }

        // 2.1 开局阶段：固定先召唤 4 次，再按兔子经济技能当前等级的精确上限阈值攒币爆金
        if (!state.mnRabbitOpened && hasRabbitInPool && rabbitTargetCoin > 0) {
          if (summonCount < openerSummons) {
            phaseText = '开局召唤中 (' + summonCount + '/' + openerSummons + ')';
            if (summonCost === 0 || coin >= summonCost) {
              doMinionSummon();
            }
          } else if (coin < rabbitTargetCoin) {
            holdingForRabbit = true;
            phaseText = '攒币等Lv.' + rabbitEco.lv + '兔技能 (' + coin + '/' + rabbitTargetCoin + ' → 爆' + rabbitEco.cap + '金)';
          } else {
            // 金币已达标，释放兔子技能！
            const ok = tryCastMinionSkill(g, bp, em, bdm, 2, '攒够' + coin + '币爆' + rabbitEco.cap + '金');
            if (ok) {
              state.mnRabbitOpened = true;
              phaseText = '兔子技能已爆' + rabbitEco.cap + '金，进入召唤合成循环';
            } else {
              holdingForRabbit = true;
              phaseText = '金币已够(' + coin + ')，等待兔子技能CD就绪';
            }
          }
        }

        // 2.2 ~ 2.5 正常召唤合成 + 技能释放循环
        if (!holdingForRabbit && (state.mnRabbitOpened || !hasRabbitInPool || rabbitTargetCoin <= 0)) {
          phaseText = '召唤合成循环（金币 ' + coin + '，空位 ' + emptySits + '）';
          if (danger && danger.holdCdForShield) {
            phaseText += ' · 预留CD护盾';
          }

          // 2.3 技能释放优先级：狗护盾危急 > 兔【灾厄降临】(怪≥8/Boss/进度≥55%) > 猫【磨爪】 > 猪【重伤意志】
          let skillUsed = emergencyShieldUsed;
          const holdForShield = !!(danger && danger.holdCdForShield);
          if (!skillUsed && hasRabbitInPool && !rabbitEco.isEconomy && !holdForShield) {
            const c1Monsters = getCamp1Monsters(em);
            const hasBoss = c1Monsters.some((m) => !!(m.isBoss || (m.data && (m.data.isBoss || Number(m.data.monsterType || m.data.type) >= 2))));
            const maxProg = danger ? danger.maxProgress : assessMinionDanger(g, em, bdm).maxProgress;
            if (c1Monsters.length >= 8 || hasBoss || maxProg >= 0.55) {
              const reason = hasBoss ? 'Boss出场' : (c1Monsters.length >= 8 ? ('怪潮' + c1Monsters.length + '只') : ('进度' + Math.round(maxProg * 100) + '%'));
              skillUsed = tryCastMinionSkill(g, bp, em, bdm, 2, '灾厄降临-' + reason);
            }
          }
          if (!skillUsed && cfg.mnAutoCatSkill && !holdForShield) {
            skillUsed = tryCastMinionSkill(g, bp, em, bdm, 4, '随机升级/磨爪');
          }
          if (!skillUsed && cfg.mnAutoDogPigSkill && !holdForShield) {
            const hasEnemy = getCamp1Monsters(em).length > 0 || summonCount >= 6;
            if (hasEnemy) {
              skillUsed = (!dogIsShield && tryCastMinionSkill(g, bp, em, bdm, 3, '狗技能输出')) || tryCastMinionSkill(g, bp, em, bdm, 1, '猪技能控场/爆发');
            }
          }

          // 2.2 合成：优先合成全等级 猪/兔；其次空位紧缺时合成低星 猫/狗；满格且无可合对子时兜底卖出最高星 猪/兔
          let merged = false;
          const spLabel = (tp) => (MINION_SPECIES.find((s) => s.type === tp) || { name: '战宠#' + tp }).name;
          if (em && typeof em.getHeroUidsByCamp === 'function' && typeof em.heroCompUp === 'function') {
            const uids = em.getHeroUidsByCamp(1) || [];
            const mergePairs = [];
            const keepPairs = [];
            const allMergeUnits = [];
            let keepUnitCount = 0;
            let rabbitUnitCount = 0;
            const buckets = {};
            const maxMergeLv = Number(g.Config && g.Config.MinionSettingConfig && g.Config.MinionSettingConfig.maxMergeLevel) || 7;
            // 检测对面(camp=2)是否已有 >=3 星战宠（供干扰猫决定是否立即合成降级）
            const catTargetLv = cfg.mnCatMergeEnemyLv == null ? 3 : Math.max(1, Number(cfg.mnCatMergeEnemyLv) || 3);
            let enemyHasHighPet = false;
            try {
              const eUids = em.getHeroUidsByCamp(2) || [];
              for (let ei = 0; ei < eUids.length; ei++) {
                const eEnt = em.getEntityByUid(eUids[ei]);
                if (!eEnt || !eEnt.data) continue;
                const eLv = Number(eEnt.compLv || eEnt.data.compLv || eEnt.data.lv || eEnt.lv || 1);
                if (eLv >= catTargetLv) { enemyHasHighPet = true; break; }
              }
            } catch (_) {}
            for (let i = 0; i < uids.length; i++) {
              const ent = em.getEntityByUid(uids[i]);
              if (!ent || !ent.data) continue;
              if (typeof ent.isActivate === 'function' && !ent.isActivate()) continue;
              // 关键修复：游戏内合成星级字段是 compLv（不是 data.lv），且达到 maxMergeLevel 不可再合
              const lv = Number(ent.compLv || ent.data.compLv || ent.data.lv || ent.lv || 1);
              const car = Number(ent.career || 0);
              const spType = getMinionEntityType(g, ent);
              if (spType === 2) rabbitUnitCount++;
              if (mergeTypes.includes(spType)) {
                allMergeUnits.push({ ent, uid: uids[i], lv, spType });
              } else if (keepTypes.includes(spType)) {
                keepUnitCount++;
              }
              if (lv >= maxMergeLv) continue;
              const key = car + '_' + lv;
              if (!buckets[key]) buckets[key] = { uids: [], lv, spType };
              buckets[key].uids.push(uids[i]);
            }
            for (const k in buckets) {
              const b = buckets[k];
              if (b.uids.length < 2) continue;
              if (mergeTypes.includes(b.spType) || !keepTypes.includes(b.spType)) {
                mergePairs.push(b);
              } else {
                keepPairs.push(b);
              }
            }
            const canSummonNow = summonCost === 0 || coin >= summonCost;
            const minKeep = cfg.mnMinKeepCount == null || isNaN(Number(cfg.mnMinKeepCount)) ? 8 : Math.max(0, Math.min(15, Math.floor(Number(cfg.mnMinKeepCount))));
            const minRabbitKeep = cfg.mnMinRabbitKeep == null ? 2 : Math.max(0, Math.min(10, Math.floor(Number(cfg.mnMinRabbitKeep))));
            const emSlots = cfg.mnEmergencySlots == null || isNaN(Number(cfg.mnEmergencySlots)) ? 1 : Math.max(0, Math.min(6, Math.floor(Number(cfg.mnEmergencySlots))));
            // 卖位候选：优先卖兔子(仅当场上兔 > 3 时可卖)，再卖猫；均按星级从低到高卖
            const sellableMergeUnits = allMergeUnits
              .filter((u) => u.ent && typeof u.ent.sell === 'function' && (typeof u.ent.isActivate !== 'function' || u.ent.isActivate()) && !(u.spType === 2 && rabbitUnitCount <= 3))
              .sort((a, b) => {
                const spPrio = (t) => (t === 2 ? 0 : (t === 4 ? 1 : 2));
                return (spPrio(a.spType) - spPrio(b.spType)) || (a.lv - b.lv);
              });
            // 优先1：合成腾位宠（对面已有>=3星战宠时最优先合干扰猫降级；硬保留至少2只辅助兔）
            mergePairs.sort((a, b) => {
              const aCatPrio = (a.spType === 4 && enemyHasHighPet) ? 0 : 1;
              const bCatPrio = (b.spType === 4 && enemyHasHighPet) ? 0 : 1;
              return (aCatPrio - bCatPrio) || (a.lv - b.lv);
            });
            for (let i = 0; i < mergePairs.length && !merged; i++) {
              const p = mergePairs[i];
              // 兔(2)硬保护：合成后不足 minRabbitKeep 只则绝不合成
              if (p.spType === 2 && rabbitUnitCount - 1 < minRabbitKeep) continue;
              // 猫(4)干扰等待：对面尚未出现 >=3 星战宠且空位充足时，暂缓合成留待降级
              if (p.spType === 4 && !enemyHasHighPet && emptySits > emSlots) continue;
              if (em.heroCompUp(p.uids[0], p.uids[1])) {
                merged = true;
                const reason = p.spType === 4 && enemyHasHighPet ? ' · 对面有≥' + catTargetLv + '星宠干扰降级' : '';
                log('战宠塔防：合成【' + spLabel(p.spType) + '】' + p.lv + '星 → ' + (p.lv + 1) + '星（空位 ' + emptySits + reason + '）');
              }
            }
            // 优先2（保留宠保底保护）：场上保留宠不足保底且满格+金币够召唤时，优先卖占坑腾位宠（优先非保护兔）
            if (!merged && emptySits === 0 && canSummonNow && keepUnitCount < minKeep && sellableMergeUnits.length > 0) {
              const victim = sellableMergeUnits[0];
              try {
                victim.ent.sell();
                merged = true;
                log('战宠塔防：保保留宠(' + keepUnitCount + '/' + minKeep + ')，满格且够召唤(' + coin + '/' + summonCost + ')，优先卖占坑最高星【' + spLabel(victim.spType) + '】' + victim.lv + '星腾位');
              } catch (e) {
                log('战宠塔防：保保留宠卖出异常：' + (e && e.message || e));
              }
            }
            // 优先3：保留宠数量已达保底（或已无腾位宠可卖）且空位紧缺时，才合成低星保留宠腾位升星
            if (!merged && emptySits <= emSlots && keepPairs.length > 0 && (keepUnitCount >= minKeep || sellableMergeUnits.length === 0)) {
              keepPairs.sort((a, b) => a.lv - b.lv);
              for (let i = 0; i < keepPairs.length && !merged; i++) {
                const p = keepPairs[i];
                if (em.heroCompUp(p.uids[0], p.uids[1])) {
                  merged = true;
                  log('战宠塔防：腾位合成【' + spLabel(p.spType) + '】' + p.lv + '星 → ' + (p.lv + 1) + '星（保留宠' + keepUnitCount + '只，空位 ' + emptySits + '）');
                }
              }
            }
            // 兜底4：满格且场上无任何可合成对子，且金币已够下次召唤 -> 卖出星级最高的猪或兔腾出空位
            if (!merged && emptySits === 0 && canSummonNow && sellableMergeUnits.length > 0) {
              const victim = sellableMergeUnits[0];
              try {
                victim.ent.sell();
                merged = true;
                log('战宠塔防：满格且金币够召唤(' + coin + '/' + summonCost + ')，兜底卖出最高星【' + spLabel(victim.spType) + '】' + victim.lv + '星腾位');
              } catch (e) {
                log('战宠塔防：兜底卖出异常：' + (e && e.message || e));
              }
            }
          }

          // 持续召唤
          if (!merged && emptySits > 0) {
            if (summonCost === 0 || coin >= summonCost) {
              doMinionSummon();
            }
          }
        }

        const elapsedTxt = state.mnMatchStartAt > 0 ? (' · 已打 ' + fmtDur(Date.now() - state.mnMatchStartAt)) : '';
        const restartTxt = state.pendingSafeRestart ? ' · ⏳待本局结束后安全重启' : '';
        state.action = '战宠塔防 · ' + phaseText + elapsedTxt + restartTxt;
        renderStatus();
      }
      return;
    }

    if (state.mnAwaiting) {
      if (Date.now()-state.mnAwaiting > 30000) stop('战宠塔防：未收到匹配或结算结果，已停止，未推测胜负');
      return;
    }
    if (cfg.maxGames > 0 && state.stats.games >= Number(cfg.maxGames)) {
      stop('已达到设定场次上限（' + cfg.maxGames + ' 场），自动停止');
      return;
    }
    if (state.pendingSafeRestart && cfg.mnOvernightGuard) {
      triggerAutoReload('当前未在对局中，执行到点安全重启');
      return;
    }

    // 3.5 自动打开战宠塔防入口界面（无需手动先点进战宠塔防页面，任何页面/重启进主城后均可直接启动）
    let entPanel = findView('MinionEntrancePanel');
    if (!entPanel) {
      const EntCls = w.MinionEntrancePanel || (w.egret && typeof w.egret.getDefinitionByName === 'function' && w.egret.getDefinitionByName('MinionEntrancePanel'));
      if (w.ViewManager && typeof w.ViewManager.ins === 'function' && EntCls) {
        log('战宠塔防：当前不在战宠塔防页面，自动打开入口页…');
        try { w.ViewManager.ins().open(EntCls); } catch (_) {}
        await sleep(1500);
        return;
      }
    }

    // 4. 战斗外：严格校验并切换职业与主动技能，等待回包生效后再匹配
    try {
      const obList = model._towerInfo && model._towerInfo.outboundList;
      const loadout = (cfg.mnPetLoadout && typeof cfg.mnPetLoadout === 'object') ? cfg.mnPetLoadout : {};
      if (Array.isArray(obList)) {
        let needWait = false;
        for (let idx = 0; idx < MINION_SPECIES.length; idx++) {
          const spType = MINION_SPECIES[idx].type;
          const spName = MINION_SPECIES[idx].name;
          const slot = obList[spType - 1];
          const want = loadout[spType] || {};
          if (!slot) continue;
          if (want.career !== '' && want.career != null && Number(slot.career) !== Number(want.career)) {
            if (typeof model.sendMinionChangeCareer === 'function') {
              log('战宠塔防：检测到【' + spName + '】当前职业 ' + slot.career + ' ≠ 配置 ' + want.career + '，正在切换…');
              model.sendMinionChangeCareer(spType, Number(want.career));
              needWait = true;
              for (let wTry = 0; wTry < 6; wTry++) {
                await sleep(250);
                if (Number(obList[spType - 1] && obList[spType - 1].career) === Number(want.career)) break;
              }
            } else {
              log('战宠塔防：无法切换【' + spName + '】职业（未找到 sendMinionChangeCareer 接口）');
            }
          }
          if (want.skillIndex !== '' && want.skillIndex != null && Number(slot.skillIndex) !== Number(want.skillIndex)) {
            if (typeof model.sendMinionChangeSkillIndex === 'function') {
              log('战宠塔防：检测到【' + spName + '】当前技能 #' + slot.skillIndex + ' ≠ 配置 #' + want.skillIndex + '，正在切换…');
              model.sendMinionChangeSkillIndex(spType, Number(want.skillIndex));
              needWait = true;
              for (let wTry = 0; wTry < 6; wTry++) {
                await sleep(250);
                if (Number(obList[spType - 1] && obList[spType - 1].skillIndex) === Number(want.skillIndex)) break;
              }
            } else {
              log('战宠塔防：无法切换【' + spName + '】技能（未找到 sendMinionChangeSkillIndex 接口）');
            }
          }
        }
        if (needWait) await sleep(300);
      }
    } catch (e) {
      log('战宠塔防：开局前校验/切换职业技能异常：' + (e && e.message || e));
    }

    if (typeof model.checkRankOpen === 'function' && !model.checkRankOpen(false)) {
      stop('战宠塔防：当前不在排位开放时间，已停止');
      return;
    }
    const multi = model.multipleChallengeData;
    if (multi && typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
      if (!cfg.mnBuyTickets) { stop('战宠塔防：挑战券不足，已停止'); return; }
      const bought = await buyModeTickets10(g, '战宠塔防', multi, token);
      if (!bought) return;
      if (typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
        stop('战宠塔防：购券后仍不足，已停止');
        return;
      }
    }
    state.stats.games++;
    state.mnLastEnd = null;
    state.mnAwaiting = Date.now();
    const mult = (multi && Number(multi.multiple)) || 1;
    log('战宠塔防第 ' + state.stats.games + ' 场：打开官方随机匹配（倍率 ' + mult + '）');
    try {
      if (w.MinionGameMgr && typeof w.MinionGameMgr.ins === 'function') w.MinionGameMgr.ins().battleType = 2; // 2 = 排位模式
      const ent = findView('MinionEntrancePanel');
      let matchView = null;
      if (ent && ent.startBtn && tapBtn(ent.startBtn)) {
        matchView = findView('MinionBattleMatchingPanel');
      } else if (w.ViewManager && w.MinionBattleMatchingPanel) {
        matchView = w.ViewManager.ins().open(w.MinionBattleMatchingPanel);
      } else {
        model.sendMinionTowerStart(mult, undefined, () => {});
      }
      if (matchView && matchView.cancelBtn) matchView.cancelBtn.visible = true;
    } catch (e) {
      throw Error('战宠塔防发起匹配失败：' + (e && e.message || e));
    }
    await sleep(1800);
  }

  // ==================== 4. 群雄天梯 (CardWarModel · 蜀国 P0战绩导出 + P1战术AI) ====================
  const CARDWAR_CAMPS = { 1: '蜀国', 2: '吴国', 3: '魏国' };
  const defaultCwStats = () => ({ finished: 0, wins: 0, losses: 0, lastGameId: 0, records: [] });
  function loadCwStats() {
    try {
      const raw = JSON.parse(localStorage.getItem(CW_STATS_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          finished: Number(raw.finished) || 0,
          wins: Number(raw.wins) || 0,
          losses: Number(raw.losses) || 0,
          lastGameId: Number(raw.lastGameId) || 0,
          records: Array.isArray(raw.records) ? raw.records.slice(0, 50) : []
        };
      }
    } catch (_) {}
    return defaultCwStats();
  }
  let cwStats = loadCwStats();
  function saveCwStats() {
    try { localStorage.setItem(CW_STATS_KEY, JSON.stringify(cwStats)); } catch (_) {}
    w.__YD_ARENA_PVP_HOST__?.onCardWarStats?.();
  }
  function cwStatsSummary() {
    const known = cwStats.wins + cwStats.losses;
    const rate = known > 0 ? (100 * cwStats.wins / known).toFixed(1) + '%' : '—';
    return '共 ' + cwStats.finished + ' 局 · ' + cwStats.wins + '胜/' + cwStats.losses + '负 · 胜率 ' + rate;
  }
  function cwRecentText() {
    if (!cwStats.records || !cwStats.records.length) return '暂无逐局记录（结算后自动显示对手名与双方血量）';
    return cwStats.records.slice(0, 6).map((r) => {
      const res = r.win ? '胜' : '负';
      const opp = r.enemyName || '未知对手';
      const camp = CARDWAR_CAMPS[Number(r.otherCamp)] ? ('[' + CARDWAR_CAMPS[Number(r.otherCamp)] + ']') : '';
      const eHp = r.otherMaxHp ? (r.otherHp + '/' + r.otherMaxHp) : String(r.otherHp);
      const sHp = r.selfMaxHp ? (r.selfHp + '/' + r.selfMaxHp) : String(r.selfHp);
      return '#' + r.no + ' [' + res + '] 对手：' + opp + camp + ' · 敌血 ' + eHp + ' / 我血 ' + sHp + ' · ' + (r.turns || 1) + '回合';
    }).join('\n');
  }

  let cwShuExported = false;
  function exportShuCardWarCatalog(g) {
    if (cwShuExported && Array.isArray(w.__YD_CW_SHU_CARDS__) && w.__YD_CW_SHU_CARDS__.length) return w.__YD_CW_SHU_CARDS__;
    try {
      const cfgAll = g && g.Config;
      const cardTbl = cfgAll && cfgAll.CardWarBattleCardConfig;
      if (!cardTbl) return [];
      const skillTbl = (cfgAll && cfgAll.CardWarBattleSkillConfig) || {};
      const buffTbl = (cfgAll && cfgAll.CardWarBattleBuffConfig) || {};
      const langTbl = (cfgAll && cfgAll.KnightsLangConfig) || {};
      const tr = (k) => {
        if (k == null || k === '') return '';
        const v = langTbl[k] != null ? langTbl[k] : langTbl[String(k)];
        return typeof v === 'string' ? v : (v && v.text) ? String(v.text) : String(k);
      };
      const kwKeys = ['armor', 'combo', 'firstAtk', 'protect', 'avoid', 'slow', 'suck', 'invincibleBody', 'armorPierce', 'spellPower', 'overDamage'];
      const list = Object.keys(cardTbl).map((k) => cardTbl[k]).filter((c) => c && Number(c.camp) === 1 && Number(c.level) === 1).map((c) => {
        const kws = {};
        for (const kw of kwKeys) if (Number(c[kw]) > 0) kws[kw] = Number(c[kw]);
        const skillDescs = [];
        for (const sid of (Array.isArray(c.skill) ? c.skill : [])) {
          const sk = skillTbl[sid];
          if (!sk || !Array.isArray(sk.buff)) continue;
          for (const b of sk.buff) {
            const bf = buffTbl[b && b.id];
            if (bf && bf.desc != null) {
              const txt = tr(bf.desc);
              if (txt && !skillDescs.includes(txt)) skillDescs.push(txt);
            }
          }
        }
        return {
          id: Number(c.id),
          name: tr(c.name) || String(c.id),
          desc: tr(c.desc) || '',
          type: Number(c.type),
          quality: Number(c.quality),
          cost: Number(c.cost),
          atk: Number(c.atk),
          hp: Number(c.hp),
          range: Number(c.range),
          layStrategy: Number(c.layStrategy),
          danger: Number(c.danger),
          baseValue: Number(c.baseValue),
          keywords: kws,
          skillDescs
        };
      }).sort((a, b) => a.cost - b.cost || b.quality - a.quality || a.id - b.id);
      if (list.length) {
        cwShuExported = true;
        w.__YD_CW_SHU_CARDS__ = list;
        try { localStorage.setItem(CW_SHU_CATALOG_KEY, JSON.stringify(list)); } catch (_) {}
      }
      return list;
    } catch (_) { return []; }
  }

  // 群雄落牌观察。只读取本次决策已有的预测和交锋阶段的副本。
  const arenaRevision = '__ARENA_REV__';
  const probeKey = 'yd.cw.probe.1';
  let samples = [], pendingProbe, probeTimer, probeWarning = '';
  try {
    const saved = JSON.parse(localStorage.getItem(probeKey));
    if (Array.isArray(saved)) samples = saved.slice(-30);
  } catch (_) {}

  let matchPoint, observation;
  function probeCard(c) {
    const config=w.GameGlobalYDXZ?.Config;
    const lang=config?.KnightsLangConfig?.[config?.CardWarBattleCardConfig?.[c.id]?.name];
    return {uid:c.uid,id:c.id,name:String(lang?.text||lang||c.id),magic:!!c.checkIsMagic?.(),cost:c.cost};
  }
  function probeBoard(bm) {
    const side = self => {
      const map=self?bm.selfSetCardDataMap:bm.otherSetCardDataMap;
      const cards=[];
      for (const row of Object.values(map||{})) for (const cell of Object.values(row||{})) {
        if (!Array.isArray(cell)) continue;
        for (const c of cell) if (c && !c.isDie && !c.checkIsMagic?.()) {
          const {uid,id,row,col,hp,atk,armor,avoid,protect,invincibleBody}=c;
          cards.push({uid,id,row,col,hp,atk,armor,avoid,protect,invincibleBody});
        }
      }
      return {hp:self?bm.selfPlayerHp:bm.otherPlayerHp,cards,
        bagua:bm.getBaGuaZhenData?.(self)?.continueTurn || 0};
    };
    return {self:side(true),enemy:side(false)};
  }
  function summarizeTurns(game) {
    let budget=0,used=0,passes=0,turns=0,observed=0,out=0,remaining=0;
    for(const t of game.rounds) {
      if (t.cost>0 && t.remaining>=0 && t.remaining<=t.cost && Array.isArray(t.selfActual)) {
        budget+=t.cost;used+=t.cost-t.remaining;turns++;
        if(!t.selfActual.length)passes++;
      }
      if(t.lastPhase>=7 && t.after?.enemy && t.before?.enemy && t.actual) {
        const survivors=new Set(t.after.enemy.cards.map(x=>x.uid));
        const started=new Set(t.before.enemy.cards.concat(t.actual.filter(x=>!x.magic)).map(x=>x.uid));
        t.enemyOut=Array.from(started).filter(uid=>!survivors.has(uid)).length;
        t.enemyLeft=survivors.size;observed++;out+=t.enemyOut;remaining+=t.enemyLeft;
      }
    }
    return {budget,used,turns,passes,utilization:budget?used/budget:null,observed,out,averageLeft:observed?remaining/observed:null};
  }
  function probeGroups(games) {
    const out={};
    for (const g of games) {
      if (!g.mode || typeof g.win!=='boolean') continue;
      const k=g.mode+' 对 '+(['未知','蜀','吴','魏'][g.otherCamp]||'未知');
      const a=out[k] ||= {games:0,wins:0,turns:0,points:0,scored:0};
      a.games++; a.wins+=Number(g.win); a.turns+=g.rounds.length;
      if (Number.isFinite(g.delta)) {a.points+=g.delta;a.scored++;}
    }
    for (const a of Object.values(out)) {
      a.winRate=a.wins/a.games; a.averageTurns=a.turns/a.games;
      a.averagePoints=a.scored?a.points/a.scored:null;
    }
    return out;
  }
  // 只读取客户端已经生成的动作和战报，不改写游戏方法。
  function stopObservation() {
    if (observation) clearInterval(observation.timer);
    observation=null;
  }
  function observeCombat(bm,t) {
    stopObservation();
    const seen=new WeakSet(), start=Date.now();
    const events=t.events=[];
    const scan=a=>{
      if (!a || typeof a!=='object'||seen.has(a)) return;
      seen.add(a);
      if (Array.isArray(a)) {a.forEach(scan);return;}
      if (a.actionList) a.actionList.forEach(scan);
      const type=({4:'施法',5:'受伤',8:'回手',25:'控制',33:'复制',34:'沉默'})[a._type];
      if (!type) return;
      for (const c of a.setCardDataList || a.dataList || [a.targetData||a.data]) {
        if (c?.uid!=null) events.push({type,uid:c.uid,id:c.id,self:c.isSelf,damage:a.damage,hp:c.hp});
      }
    };
    const tick=()=>{
      try {
        if (Date.now()-start>60000 || Number(bm.turnCount)!==t.turn ||
            (bm._gameStartTime && Number(bm._gameStartTime)!==t.id)) { stopObservation();saveProbe();return; }
        if (bm._phase<6) return;
        const action=w.CardWarBattleActionManager?.ins?.();
        if (action) {
          scan(action._showingActionList?.slice());
          scan(action._showActionQueue?.slice());
        }
        if (t.lastPhase!==bm._phase) {
          t.lastPhase=bm._phase;
          t.after=probeBoard(bm);
          const logFor=self=>(bm.getBattleRecordDataList?.(self)||[]).map(x=>({
            event:x.type===2?'阵亡':'技能',id:x.cardId,buff:x.param?.[0]}));
          t.battle={self:logFor(true),enemy:logFor(false)};
          if (bm._phase>=7) {stopObservation();saveProbe();}
        }
      } catch (_) {stopObservation();}
    };
    observation={timer:setInterval(tick,80)};
    tick();
  }

  function measureProbe(games) {
    let turns=0, missed=0, exact=0, cards=0, hits=0, units=0, unitHits=0, spells=0, spellHits=0;
    let settled=0, wins=0, points=0, scored=0;
    for (const game of games) {
      if (typeof game.win === 'boolean') { settled++; if (game.win) wins++; }
      if (Number.isFinite(game.delta)) { scored++; points+=game.delta; }
      for (const t of game.rounds) {
        if (!t.actual || !t.predicted) { missed++; continue; }
        turns++;
        const expected = new Map(t.predicted.map(x => [x.uid,x]));
        cards += expected.size;
        let ok = true;
        for (const a of t.actual) {
          const p = expected.get(a.uid);
          if (p) { hits++; expected.delete(a.uid); } else cards++;
          const same = !!p && p.row===a.row && p.col===a.col && p.posIsSelf===a.posIsSelf;
          if (!same) ok=false;
          if (a.magic) { spells++; if (same) spellHits++; }
          else { units++; if (same) unitHits++; }
        }
        if (ok && !expected.size) exact++;
      }
    }
    return {games:games.length,turns,missed,exact,cards,hits,units,unitHits,spells,spellHits,settled,wins,points,scored};
  }

  function showProbe() {
    const el=state.panel?.querySelector('[data-probe-result]');
    if (!el) return;
    const m=measureProbe(samples);
    const rate=(n,d)=>d ? (100*n/d).toFixed(1)+'% ('+n+'/'+d+')' : '—';
    const last=samples[samples.length-1]?.rounds.slice(-1)[0];
    const groups=Object.entries(probeGroups(samples)).map(([k,a])=>k+' '+rate(a.wins,a.games)+' · 场均 '+a.averageTurns.toFixed(1)+' 回合 · 场均积分 '+(a.averagePoints?.toFixed(1)??'—'));
    const stats=samples.slice(-1)[0]?.metrics;
    const moves=list=>list ? list.map(x=>x.name+'@'+(x.posIsSelf?'我':'敌')+(x.row+1)+'行'+(x.col+1)+'列').join('、')||'空过' : '未采集';
    el.textContent=(cfg.cwProbe && cfg.cwPredictEnemy ? '' : '采集暂停，需同时开启测试与 P2\n')+
      '策略 '+arenaRevision+' · '+m.games+' 局 · 有效 '+m.turns+' 回合 · 未采集 '+m.missed+' · 整回合一致 '+rate(m.exact,m.turns)+
      '\n出牌重合 '+rate(m.hits,m.cards)+' · 武将位置 '+rate(m.unitHits,m.units)+' · 法术目标 '+rate(m.spellHits,m.spells)+
      '\n胜率 '+rate(m.wins,m.settled)+' · 净积分 '+(m.scored ? (m.points>0?'+':'')+m.points+'（'+m.scored+' 局）':'—')+
      (stats?'\n最近一局 · 用费 '+rate(stats.used,stats.budget)+' · 空过 '+stats.passes+' · 敌方离场 '+stats.out+' · 平均余敌 '+(stats.averageLeft?.toFixed(1)??'—'):'')+
      (groups.length?'\n'+groups.join('\n'):'')+
      (last?'\n第 '+last.turn+' 回合 · '+(last.reason||('预测 '+moves(last.predicted)+'\n实际 '+moves(last.actual))):'')+probeWarning;
  }

  function saveProbe() {
    for(const game of samples) if (!game.metrics || game.win==null || game===samples[samples.length-1]) game.metrics=summarizeTurns(game);
    try { localStorage.setItem(probeKey,JSON.stringify(samples)); probeWarning=''; }
    catch (_) { probeWarning='\n本地存储失败，请及时导出'; }
    showProbe();
    w.__YD_ARENA_PVP_HOST__?.onCardWarStats?.();
  }

  function finishProbe(actual,reason) {
    if (probeTimer!=null) clearInterval(probeTimer);
    probeTimer=null;
    const t=pendingProbe;
    pendingProbe=null;
    if (!t) return;
    try {
      const game=samples.find(x=>x.id===t.id);
      if (!game || game.rounds.some(x=>x.turn===t.turn)) return;
      t.actual=actual; t.reason=reason; game.rounds.push(t);
      saveProbe();
      const m=measureProbe([{rounds:[game.rounds[game.rounds.length-1]]}]);
      log('群雄测试 第'+t.turn+'回合 '+(reason || ('出牌重合 '+m.hits+'/'+m.cards+'，位置一致 '+(m.unitHits+m.spellHits)+'/'+actual.length)));
    } catch (_) {}
  }

  function probeMoves(list,hand) {
    return list.map(x=>{
      const card=hand.find(c=>c.uid===x.uid);
      if (!card || !Number.isInteger(x.row) || !Number.isInteger(x.col) || x.posIsSelf==null) throw Error('落牌字段缺失');
      return {...card,row:x.row,col:x.col,posIsSelf:!!x.posIsSelf};
    });
  }

  function beginProbe(bm,hand,pred) {
    try {
      if (!cfg.cwProbe || !cfg.cwPredictEnemy) return;
      const id=Number(bm._gameStartTime || state.cwLastSnap?.gameId);
      const turn=Number(bm.turnCount);
      if (!id || !turn || (pendingProbe?.id===id && pendingProbe.turn===turn)) return;
      if (pendingProbe) finishProbe(null,'已换回合');
      let game=samples.find(x=>x.id===id);
      if (!game) {
        const selfCamp=Number(bm._selfCamp||cfg.cwCampId||0);
        game={id,arenaRevision,rounds:[],selfCamp,otherCamp:Number(bm._otherCamp||0),
          mode:selfCamp===3?(cfg.cwWeiV2?'魏V2':'魏旧版'):['未知','蜀','吴'][selfCamp],
          startPoint:matchPoint??w.GameGlobalYDXZ?.CardWarModel?.point};
        matchPoint=undefined;
        samples.push(game);
        if (samples.length>30) samples.shift();
      }
      if (game.rounds.some(x=>x.turn===turn)) return;
      const cards=(hand || bm.otherHandCardDataList || []).filter(Boolean).map(probeCard);
      pendingProbe={id,turn,hand:cards,predicted:pred ? probeMoves(pred,cards) : null,
        selfHand:(bm.selfHandCardDataList||[]).filter(Boolean).map(probeCard),
        cost:bm.selfCost,before:probeBoard(bm)};
      if (!pred) pendingProbe.reason='本回合未生成预测';
      const start=Date.now();
      probeTimer=setInterval(()=>{
        try {
          if (Number(bm.turnCount)!==turn || Number(bm._gameStartTime||state.cwLastSnap?.gameId)!==id || Date.now()-start>30000)
            return finishProbe(null,'未读到交锋记录');
          if (bm._phase>=5 && bm._phase<=8) {
            const list=bm.otherReadyRecordDataList || bm._otherReadyRecordDataList;
            if (Array.isArray(list)) {
              const t=pendingProbe;
              const self=bm.selfReadyRecordDataList||bm._selfReadyRecordDataList||[];
              t.selfActual=self.map(x=>({ ...t.selfHand.find(c=>c.uid===x.uid),uid:x.uid,row:x.row,col:x.col,posIsSelf:x.posIsSelf }));
              t.remaining=Number(t.cost)-t.selfActual.reduce((n,x)=>n+Number(x.cost||0),0);
              t.actual=probeMoves(list,cards);
              finishProbe(t.actual,t.reason);
              if (typeof bm.getBattleRecordDataList==='function') observeCombat(bm,t);
            }
          }
        } catch (_) { finishProbe(null,'无法核对落牌'); }
      },50);
    } catch (_) { finishProbe(null,'无法读取手牌'); }
  }

  function settleProbe(id,win,model) {
    try {
      if (pendingProbe?.id===id) finishProbe(null,'结算前未采集');
      const game=samples.find(x=>x.id===id);
      if (!game) return;
      game.win=win;
      if (model?._isFight!==true && Number.isFinite(model?.point) && Number.isFinite(game.startPoint)) {
        game.endPoint=model.point;
        game.delta=game.endPoint-game.startPoint;
      }
      saveProbe();
    } catch (_) {}
  }

  function bindProbe(root) {
    const button=root.querySelector('[data-probe-export]');
    if (!button) return;
    showProbe();
    button.onclick=()=>{
      const report={rules:'出牌按 UID 交集/并集，位置按实际出牌计，含阵营、行列（从0开始）。整回合忽略顺序，含双方预测与实际均为空。',summary:measureProbe(samples),byCamp:probeGroups(samples),samples};
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
      a.download='群雄落牌-'+Date.now()+'.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    root.querySelector('[data-probe-clear]').onclick=()=>{
      if (!w.confirm('清空本浏览器的群雄落牌测试记录？')) return;
      stopObservation(); clearInterval(probeTimer); pendingProbe=null; samples=[]; saveProbe();
    };
  }

  function snapshotCardWarBattle(g, bm) {
    if (!bm) return;
    try {
      const m = g && g.CardWarModel;
      const head = bm._otherHeadData || (typeof bm.getHeadData === 'function' ? bm.getHeadData(false) : null) || (m && m._enemyInfo) || null;
      const enemyName = (head && typeof head.name === 'string' && head.name.trim()) ||
        (m && m._enemyInfo && typeof m._enemyInfo.name === 'string' && m._enemyInfo.name.trim()) ||
        (m && m._enemyInfo && m._enemyInfo.dbid != null ? ('机器人#' + m._enemyInfo.dbid + '[AI]') : '');
      const selfHp = Number(bm.selfPlayerHp ?? bm._selfPlayerHp);
      const otherHp = Number(bm.otherPlayerHp ?? bm._otherPlayerHp);
      const selfMaxHp = Number(bm.selfBasePlayerHp ?? bm._selfBasePlayerHp) || 0;
      const otherMaxHp = Number(bm._otherBasePlayerHp ?? (m && m._enemyInfo && m._enemyInfo.hp)) || 0;
      const gameId = Number(bm._gameStartTime || 0) || (state.cwLastSnap && state.cwLastSnap.gameId) || Date.now();
      state.cwLastSnap = {
        gameId,
        selfCamp: Number(bm._selfCamp || cfg.cwCampId || 1),
        otherCamp: Number(bm._otherCamp || (state.cwLastSnap && state.cwLastSnap.otherCamp) || 0),
        enemyName: enemyName || (state.cwLastSnap && state.cwLastSnap.enemyName) || '未知对手',
        selfHp: Number.isFinite(selfHp) ? selfHp : (state.cwLastSnap ? state.cwLastSnap.selfHp : 0),
        otherHp: Number.isFinite(otherHp) ? otherHp : (state.cwLastSnap ? state.cwLastSnap.otherHp : 0),
        selfMaxHp: selfMaxHp || (state.cwLastSnap && state.cwLastSnap.selfMaxHp) || 0,
        otherMaxHp: otherMaxHp || (state.cwLastSnap && state.cwLastSnap.otherMaxHp) || 0,
        turns: Number(bm.turnCount || bm._turnCount || (state.cwLastSnap && state.cwLastSnap.turns) || 1)
      };
    } catch (_) {}
  }

  function recordCardWarSettlement(bm, resPop, g) {
    try {
      if (bm) snapshotCardWarBattle(g, bm);
      const snap = state.cwLastSnap || {};
      const gameId = Number((bm && bm._gameStartTime) || snap.gameId || 0) || Date.now();
      if (cwStats.lastGameId === gameId) {
        const prev=samples.find(x=>x.id===gameId);
        if (resPop && prev && prev.delta==null) settleProbe(gameId,prev.win,g?.CardWarModel);
        return;
      }
      let win = null;
      if (resPop) {
        if (typeof resPop._result === 'number') win = resPop._result === 0;
        else if (resPop.currentState === 'win') win = true;
        else if (resPop.currentState === 'defeated' || resPop.currentState === 'lose') win = false;
      }
      if (win === null && bm) {
        const res = typeof bm.calGameResult === 'function' ? Number(bm.calGameResult()) : -1;
        if (res === 0) win = true;
        else if (res === 1) win = false;
      }
      const selfHp = Number(snap.selfHp ?? (bm && (bm.selfPlayerHp ?? bm._selfPlayerHp)) ?? 0);
      const otherHp = Number(snap.otherHp ?? (bm && (bm.otherPlayerHp ?? bm._otherPlayerHp)) ?? 0);
      if (win === null) {
        if (otherHp <= 0 && selfHp > 0) win = true;
        else if (selfHp <= 0 && otherHp > 0) win = false;
      }
      if (win === null) return;
      settleProbe(gameId,win,g?.CardWarModel);
    cwStats.lastGameId = gameId;
      cwStats.finished++;
      if (win) cwStats.wins++;
      else cwStats.losses++;
      const rec = {
        no: cwStats.finished,
        at: Date.now(),
        selfCamp: Number(snap.selfCamp || cfg.cwCampId || 1),
        otherCamp: Number(snap.otherCamp || 0),
        enemyName: snap.enemyName || '未知对手',
        turns: Number(snap.turns || 1),
        selfHp: win ? selfHp : Math.min(selfHp, 0),
        otherHp: win ? Math.min(otherHp, 0) : otherHp,
        selfMaxHp: Number(snap.selfMaxHp || 0),
        otherMaxHp: Number(snap.otherMaxHp || 0),
        win
      };
      cwStats.records.unshift(rec);
      if (cwStats.records.length > 50) cwStats.records.length = 50;
      saveCwStats();
      const eHpTxt = rec.otherMaxHp ? (rec.otherHp + '/' + rec.otherMaxHp) : String(rec.otherHp);
      const sHpTxt = rec.selfMaxHp ? (rec.selfHp + '/' + rec.selfMaxHp) : String(rec.selfHp);
      log('群雄天梯战绩：第 ' + cwStats.finished + ' 局' + (win ? '【胜】' : '【负】') +
        ' 对手 ' + rec.enemyName + '(' + (CARDWAR_CAMPS[rec.otherCamp] || '敌') + ')' +
        ' · 敌血 ' + eHpTxt + ' / 我血 ' + sHpTxt + ' · ' + rec.turns + '回合｜' + cwStatsSummary());
      renderStatus();
    } catch (_) {}
  }

  // 纯白板及实战低收益卡黑名单（常规选卡阶段排除）
  const AUTO_DECK_VANILLA_BAN = new Set([103301, 104301, 203301, 203302, 204303, 303301, 304303]);
  // 群雄卡严格白名单：只允许 吕布(407104)、荆轲/李寻欢(407402/407102)、狄青/叶孤城(406404/406104)、貂蝉(407105)，其余群雄全部不上
  const NEUTRAL_DECK_WHITELIST = new Set([407104, 407402, 407102, 406404, 406104, 407105]);
  const AUTO_DECK_PRIORITY = {
    // ===== 蜀国 (camp=1) =====
    108101: 990, // 刘备
    107107: 975, 107407: 975, // 诸葛亮 / 周一仙
    106107: 970, // 马谡
    107101: 965, // 赵云
    107105: 960, 107405: 960, // 关羽 / 菩提老祖
    107106: 955, 107406: 955, // 张飞 / 牛魔王
    107104: 950, // 孙尚香
    107108: 945, // 庞统
    107109: 940, // 姜维
    106101: 935, // 法正
    106106: 930, 106406: 930, // 黄月英 / 白晶晶
    107103: 920, // 马超
    104306: 910, // 幻术师
    104302: 905, // 蜀国弓手
    103302: 885, // 蜀国步兵
    106104: 870, // 关银屏
    106103: 860, // 马岱
    103202: 850, 103201: 840, 104202: 830, 104203: 820, 104201: 810,
    107102: 800, 106105: 785, 104304: 775, 104303: 750, 104204: 720, 106102: 700,
    // ===== 吴国 (camp=2) =====
    208101: 990, // 吴国主公光环
    207101: 975, 207404: 975, // 5费 d6 核心橙将
    207105: 965, 207405: 965, // 7费 6/7 霸体橙将
    207107: 960, 207407: 960, // 9费 13/12 终结橙将
    207102: 950, // 6费 1/11 超级前排
    207104: 945, // 6费 2/6 后排大核
    207103: 940, // 3费 1/4 核心
    207106: 935, 207406: 935, // 3费 0/4 后排辅助
    207109: 925, // 3费 3/1 先攻
    207108: 915, // 7费 6/10
    206106: 905, 206406: 905, // 2费 2/3 吸血
    206104: 895, // 4费 4/8 肉盾
    206107: 890, // 4费 3/5 吸血
    206102: 880, // 8费 6/13
    206101: 870, // 2费 3/2
    206103: 860, // 6费 4/6 吸血
    204304: 850, // 3费 3/3 护甲1
    204306: 830, 204302: 810, 204305: 800, 204301: 790,
    // ===== 魏国 (camp=3) =====
    308101: 990, // 魏国主公(2费光环)
    307108: 975, // 9费 d6 终结橙将
    307107: 970, 307407: 970, // 10费 d6 核弹橙将
    307103: 965, // 8费 10/10 护甲2
    307101: 960, 307401: 960, // 5费 d5 核心
    307102: 955, // 5费 d5 核心
    307104: 950, // 3费 先攻+隐匿
    307106: 945, 307406: 945, // 2费 1/4 法强2
    307105: 935, // 6费 6/7 破甲+溢出
    307109: 920, 307409: 920, // 6费 0/12 法强1
    306105: 905, // 7费 4/10 d5
    306103: 895, // 4费 3/3 d4
    306106: 885, 306406: 885, // 4费 3/4 法强1
    306101: 880, // 5费 4/9 溢出
    306107: 870, // 5费 6/6
    306104: 865, // 3费 3/2
    304302: 855, // 2费 2/1 先攻
    304304: 830, 304305: 820, 304301: 800,
    // ===== 群雄白名单核心 (camp=4) =====
    407104: 980, // 吕布
    407102: 960, 407402: 960, // 李寻欢 / 荆轲
    406104: 945, 406404: 945, // 叶孤城 / 狄青
    407105: 935  // 貂蝉
  };

  // 魏国24张按武将本体匹配，保留账号当前皮肤和等级。
  const weiSpellDeck = [
    [307106,'曹植'], [308101,'曹操'], [307104,'张辽'], [306104,'夏侯渊'],
    [304304,'魏国史官'], [306103,'徐晃'], [307101,'甄姬'], [307102,'许褚'],
    [307109,'荀彧'], [407105,'貂蝉'], [407102,'荆轲/李寻欢'], [307108,'郭嘉'], [307107,'司马懿'],
    [303201,'沉默术',2], [304201,'巨斧重击',2], [303202,'声东击西',2],
    [304202,'精准打击',2], [304204,'星坠术',2], [304203,'魅惑术']
  ];

  function buildAutoShuDeck(g, model, lineupIdx, campOverride) {
    const wm = g && g.WarlordModel;
    const cfgAll = g && g.Config;
    const cardTbl = cfgAll && cfgAll.CardWarBattleCardConfig;
    const setting = (cfgAll && cfgAll.CardWarSettingConfig) || {};
    if (!wm || !cardTbl || typeof wm.getWarlordList !== 'function' || typeof model.compCardwarHeroId !== 'function') return null;

    const mainCamp = [1, 2, 3].includes(Number(campOverride)) ? Number(campOverride)
      : ([1, 2, 3].includes(Math.floor(Number(lineupIdx) / 10)) ? Math.floor(Number(lineupIdx) / 10) : 1);

    let targetCount = 24;
    try {
      const ndc = setting.newDeckCardsCount;
      if (ndc && typeof ndc === 'object') {
        for (const cntKey of Object.keys(ndc)) {
          if (Array.isArray(ndc[cntKey]) && ndc[cntKey].map(Number).includes(Number(lineupIdx))) {
            targetCount = Number(cntKey) || 24;
            break;
          }
        }
      } else if (Number(lineupIdx) % 10 >= 4) {
        targetCount = 32;
      }
    } catch (_) {}
    const minMain = typeof model.getMinMainCardCount === 'function'
      ? (Number(model.getMinMainCardCount(targetCount)) || Math.ceil(targetCount / 2))
      : Math.max(12, Math.ceil(targetCount / 2));
    const takeMap = setting.typeTakeCount || { 1: 1, 2: 2, 3: 2 };

    const owned = [];
    const seenWarlord = new Set();
    for (const a of (wm.getWarlordList() || [])) {
      if (!a || !(Number(a.uid) > 0)) continue;
      if (seenWarlord.has(Number(a.id))) continue;
      seenWarlord.add(Number(a.id));
      const cardId = Number(model.compCardwarHeroId(a.id, a.star || 0, a.skinId || 0));
      const meta = cardTbl[cardId];
      if (!meta) continue;
      const camp = Number(meta.camp);
      if (camp !== mainCamp && camp !== 4) continue;
      const cost = Number(meta.cost || 0);
      if (cost <= 0 || cost >= 99) continue;
      const bid = Math.floor(cardId / 100);
      const lv = Number(meta.level || (cardId % 100) || 1);
      const maxTake = Math.max(1, Number(takeMap[meta.type] || takeMap[String(meta.type)] || 1));
      const tier = AUTO_DECK_PRIORITY[bid] || (500 + Number(meta.quality || 3) * 35 + Number(meta.danger || 1) * 18);
      // 技能/法术卡按真实等级计分，且 lv < 5 禁止进入常规选卡池
      const lowSpellBan = Number(meta.type) === 2 && lv < 5;
      const banPenalty = (AUTO_DECK_VANILLA_BAN.has(bid) || lowSpellBan) ? -600 : 0;
      const score = tier + lv * 45 + Number(meta.quality || 3) * 18 + banPenalty;
      owned.push({ cardId, warlordId: Number(a.id), bid, camp, cost, type: Number(meta.type), lv, maxTake, score, lowSpellBan });
    }
    if (mainCamp === 3 && targetCount === 24) {
      const cardIds = [], missing = [];
      let mainCnt = 0;
      for (const [base, label, count = 1] of weiSpellDeck) {
        const swap = cfg.cwWeiV2 && base===304304;
        const id = swap ? 307105 : base, name = swap ? '典韦' : label;
        const item = owned.find(x => x.warlordId === id || x.bid === id ||
          Number(cardTbl[x.cardId].warlordId) === id || (id === 407102 && x.bid === 407402));
        if (!item || item.maxTake < count) {
          missing.push(name);
          continue;
        }
        if (item.camp === mainCamp) mainCnt += count;
        for (let i = 0; i < count; i++) cardIds.push(item.cardId);
      }
      if (missing.length || cardIds.length !== targetCount || mainCnt < minMain) {
        log('魏国法术流未组齐，保留原卡组：' + (missing.join('、') || '数量限制'));
        return null;
      }
      return { cardIds, targetCount, mainCamp, mainCnt, shuCnt: mainCnt, neuCnt: targetCount - mainCnt, preset: cfg.cwWeiV2?'魏国法术流 V2':'魏国法术流' };
    }
    if (!owned.length) return null;

    const mainPool = owned.filter((x) => x.camp === mainCamp).sort((a, b) => b.score - a.score || a.cost - b.cost);
    const neuPool = owned.filter((x) => x.camp === 4 && NEUTRAL_DECK_WHITELIST.has(x.bid)).sort((a, b) => b.score - a.score || a.cost - b.cost);
    const totalMainCap = mainPool.reduce((s, x) => s + x.maxTake, 0);
    const totalAllCap = totalMainCap + neuPool.reduce((s, x) => s + x.maxTake, 0);
    if (totalMainCap < minMain || totalAllCap < targetCount) return null;

    const deck = [];
    const used = new Map();
    const wantNeu = Math.min(4, neuPool.length); // 群雄只带白名单内的吕布/荆轲/狄青/貂蝉，最多4张
    const wantMain = Math.min(totalMainCap, targetCount - wantNeu);
    const maxLowCost = Math.ceil(targetCount * 0.42);
    const maxHighCost = Math.ceil(targetCount * 0.42);
    let lowCnt = 0, highCnt = 0, mainCnt = 0;

    const tryAdd = (item, limitCopies, relaxCurve) => {
      if (deck.length >= targetCount) return false;
      const cur = used.get(item.cardId) || 0;
      const cap = Math.min(item.maxTake, limitCopies || item.maxTake);
      if (cur >= cap) return false;
      if (!relaxCurve) {
        if (item.cost <= 3 && lowCnt >= maxLowCost) return false;
        if (item.cost >= 6 && highCnt >= maxHighCost) return false;
      }
      deck.push(item.cardId);
      used.set(item.cardId, cur + 1);
      if (item.cost <= 3) lowCnt++;
      if (item.cost >= 6) highCnt++;
      if (item.camp === mainCamp) mainCnt++;
      return true;
    };

    // 1. 先放入群雄白名单核心（吕布/荆轲/狄青/貂蝉，最多4张）
    for (const it of neuPool) {
      if (deck.length - mainCnt >= wantNeu) break;
      tryAdd(it, 1, true);
    }

    // 2. 先保证本阵营 2~3 费平滑曲线（排除纯白板兵与 lv<5 低级法术）
    const mainClean = mainPool.filter((x) => !AUTO_DECK_VANILLA_BAN.has(x.bid) && !x.lowSpellBan);
    const twoCostSeeds = mainClean.filter((x) => x.cost <= 2).sort((a, b) => b.score - a.score);
    for (const it of twoCostSeeds) {
      if (lowCnt >= Math.max(4, Math.round(targetCount * 0.18))) break;
      tryAdd(it, it.maxTake, false);
    }
    const lowSeeds = mainClean.filter((x) => x.cost === 3).sort((a, b) => b.score - a.score);
    for (const it of lowSeeds) {
      if (lowCnt >= Math.max(9, Math.round(targetCount * 0.38))) break;
      tryAdd(it, it.type === 1 ? 1 : 2, false);
    }

    // 3. 填满本阵营目标核心张数（先每张各 1 份保证多样性，再补 2 份优质兵种/高星法术）
    for (const it of mainClean) {
      if (mainCnt >= wantMain) break;
      tryAdd(it, 1, false);
    }
    for (const it of mainClean) {
      if (mainCnt >= wantMain) break;
      tryAdd(it, it.maxTake, false);
    }

    // 4. 兜底补齐：先从非低级法术/非白板本阵营池补满，实在不足再从全本阵营池补齐（绝不引入白名单外群雄卡）
    for (const it of mainClean) {
      if (deck.length >= targetCount) break;
      while (deck.length < targetCount && tryAdd(it, it.maxTake, true)) {}
    }
    for (const it of mainPool) {
      if (deck.length >= targetCount) break;
      while (deck.length < targetCount && tryAdd(it, it.maxTake, true)) {}
    }

    if (deck.length !== targetCount || mainCnt < minMain) return null;
    deck.sort((a, b) => Number(cardTbl[a].cost || 0) - Number(cardTbl[b].cost || 0) || a - b);
    return { cardIds: deck, targetCount, mainCamp, shuCnt: mainCnt, mainCnt, neuCnt: deck.length - mainCnt };
  }

  let cwAutoDeckAppliedKey = '';
  function ensureAutoShuDeckApplied(g, model, lineupIdx, force, campOverride) {
    if (!force && cfg.cwAutoDeck === false) return false;
    try {
      const built = buildAutoShuDeck(g, model, lineupIdx, campOverride);
      if (!built) return false;
      const campName = CARDWAR_CAMPS[built.mainCamp] || '蜀国';
      const curCardIds = typeof model.getCardIdLineup === 'function' ? (model.getCardIdLineup(lineupIdx) || []) : [];
      const curSorted = curCardIds.slice().sort((a, b) => a - b);
      const nextSorted = built.cardIds.slice().sort((a, b) => a - b);
      const same = curSorted.length === nextSorted.length && curSorted.every((v, i) => Number(v) === Number(nextSorted[i]));
      const key = lineupIdx + ':' + nextSorted.join(',');
      if (!same && typeof model.sendChangeLineup === 'function') {
        model.sendChangeLineup(lineupIdx, built.cardIds, false);
        cwAutoDeckAppliedKey = key;
        const langTbl = (g.Config && g.Config.KnightsLangConfig) || {};
        const cardTbl = (g.Config && g.Config.CardWarBattleCardConfig) || {};
        const preview = built.cardIds.filter((id) => Number((cardTbl[id] && cardTbl[id].type) || 0) === 1).slice(0, 8).map((id) => {
          const nm = cardTbl[id] && cardTbl[id].name;
          const v = langTbl[nm] != null ? langTbl[nm] : langTbl[String(nm)];
          return typeof v === 'string' ? v : (v && v.text) ? String(v.text) : String(id);
        }).join('、');
        log('群雄天梯：已提交自动组牌：' + (built.preset || campName) + '卡组 #' + lineupIdx + '（共' + built.targetCount + '张：' + campName + built.mainCnt + '+群雄' + built.neuCnt + '｜核心：' + preview + '…）');
        return true;
      }
      if (cwAutoDeckAppliedKey !== key) {
        cwAutoDeckAppliedKey = key;
        log('群雄天梯：当前' + campName + '卡组 #' + lineupIdx + ' 已使用' + (built.preset || '自动搭配') + '（' + campName + built.mainCnt + '+群雄' + built.neuCnt + '）');
      }
      return false;
    } catch (_) { return false; }
  }

  function resolveCardWarLineupIndex(g, model) {
    const wantCamp = [1, 2, 3].includes(Number(cfg.cwCampId)) ? Number(cfg.cwCampId) : 1;
    const order = [wantCamp, 1, 2, 3].filter((v, i, a) => a.indexOf(v) === i);
    try {
      for (const camp of order) {
        if (typeof model.getLocalIndex === 'function' && typeof model.getLineupByIndex === 'function' && typeof model.getLocalLineupIndex === 'function') {
          const localIdx = model.getLocalIndex(camp);
          const deck = model.getLineupByIndex(camp, localIdx);
          if (Array.isArray(deck) && deck.length > 0) {
            return { camp, lineupIdx: model.getLocalLineupIndex(camp) };
          }
        }
      }
      if (typeof model.getLocalLineupIndex === 'function') {
        return { camp: wantCamp, lineupIdx: model.getLocalLineupIndex(wantCamp) };
      }
    } catch (_) {}
    return { camp: wantCamp, lineupIdx: Number(model.lineupIndex) || 1 };
  }

  function weiActive(bm) {
    return !!cfg.cwWeiV2 && Number(bm?._selfCamp || cfg.cwCampId) === 3;
  }

  function weiId(card, table) {
    const key = Number(table[card.id]?.warlordId || Math.floor(card.id / 100));
    return ({407402:407102,307406:307106,307407:307107,307401:307101,307409:307109,107407:107107})[key] || key;
  }

  function weiMulligan(cards, bm, table) {
    const enemy = bm?.otherHandCardDataList || [];
    const counter = enemy.some(c => c && (c.avoid || c.protect));
    const wide = enemy.filter(c => c && c.cost <= 3 && !c.checkIsMagic?.()).length >= 3;
    const cheap = cards.some(c => c && c.cost <= 2 && !c.checkIsMagic?.() && table[c.id]?.type !== 2);
    const seen = new Set(), change = [];
    let keptSpell = false;
    cards.forEach((c,i) => {
      if (!c) return;
      const k = weiId(c,table);
      const spell = c.checkIsMagic?.() || table[c.id]?.type === 2;
      let keep = c.cost <= 2 || k === 307104;
      if (cheap && (k === 307105 && counter || k === 306103 && wide ||
          k === 304202 && Number(bm?._otherCamp) === 1)) keep = true;
      if (seen.has(k) || (!cheap && spell && keptSpell)) keep = false;
      if (!keep) change.push(i);
      else { seen.add(k); if (spell) keptSpell = true; }
    });
    return change;
  }

  // 仅对魏国 V2 评估。每种组合独立复制战场，不修改游戏卡牌或再次调用 AI。
  function planWei(ctx) {
    const {bm, combos, cfgTbl, predictedEnemyByRow, forecast, getRowRoles,
      selfSpellPower, selfHp, otherHp, selfCost, pickPositionForCard} = ctx;
    const id = c => weiId(c,cfgTbl);
    const lv = c => Math.max(1,Math.min(6,Number(cfgTbl[c.id]?.level || c.id%100 || 1)));
    const magic = c => c.checkIsMagic?.() || cfgTbl[c.id]?.type === 2;
    const rows = [0,1,2];
    const units = side => rows.reduce((all,r)=>all.concat(getRowRoles(r,side,null)),[]);
    const friendly = units(true);
    const immune = c => c.avoid > 0 || c.protect > 0;
    const hard = c => immune(c) || c.invincibleBody > 0;
    const bagua = bm.getBaGuaZhenData?.(false);
    const reduce = Number(bagua?.reduceDmg || 0);
    const risk = c => {
      const k = id(c);
      if (k===107107 && c.isPredicted && !bagua) return 2800;
      const core = ({307106:640,307101:600,307108:750,307107:700,306103:460,
        307109:450,407105:400,108101:480,407102:590,307104:470,107105:540})[k];
      return (core || 90 + 35*Number(cfgTbl[c.id]?.danger || 1)) + 9*(c.atk||0);
    };
    const rivals = predictedEnemyByRow.reduce((all,row)=>all.concat(row),units(false)).map(c=>({
      id:c.id,uid:c.uid,row:c.row,col:c.col,hp:Number(c.hp||cfgTbl[c.id]?.hp||1),
      atk:Number(c.atk||0),firstAtk:c.firstAtk,avoid:c.avoid,protect:c.protect,
      invincibleBody:c.invincibleBody,isPredicted:c.isPredicted,value:risk(c)
    }));
    // 法正按准备阶段已有单位定行。并列时保留 AI 原行，不改动原始预测样本。
    let fazheng=null;
    const density=rows.map(r=>friendly.filter(x=>x.row===r).length);
    for (const x of rivals.filter(c=>c.isPredicted && id(c)===106101)) {
      const free=r=>rows.filter(col=>!rivals.some(y=>y!==x && y.row===r && y.col===col));
      const available=rows.filter(r=>free(r).length && density[r]>0);
      if (!available.length) continue;
      const max=Math.max(...available.map(r=>density[r]));
      const tied=available.filter(r=>density[r]===max);
      x.row=tied.includes(x.row)?x.row:tied[0];
      const cells=free(x.row);
      if (!cells.includes(x.col)) x.col=cells[0];
      const exposed=friendly.filter(c=>c.row===x.row&&!hard(c)).length;
      if (!exposed) continue;
      x.value+=exposed*660;
      fazheng={row:x.row,cells,uid:x.uid,exposed};
    }
    if (fazheng && pendingProbe?.turn===Number(bm.turnCount)) pendingProbe.fazheng=fazheng;
    const watch = (bm.otherHandCardDataList||[]).some(c=>c && id(c)===107107) &&
      !rivals.some(c=>c.isPredicted && id(c)===107107) && !bagua;
    const targeted = new Set(forecast.filter(x=>x.posIsSelf).map(x=>x.row*3+x.col));
    const attacks = rivals.reduce((s,x)=>s+x.atk,0);
    const known = new Set([303201,303202,304201,304202,304203,304204]);
    const order = k => ({303201:0,304202:1,304203:2,303202:3,304204:4,304201:5})[k] ?? 6;
    const exposed=rows.filter(r=>!friendly.some(x=>x.row===r)).reduce((n,r)=>n+rivals
      .filter(x=>x.row===r).reduce((v,x)=>v+x.atk*(x.isPredicted ? 0.45 : 1),0),0);
    // 空过也承担漏行伤害，避免低血量时所有非致胜方案都低于零而放弃出牌。
    let best = [], high = -exposed*10-(exposed>=selfHp?3500:0);
    let bestRank=exposed>=selfHp?-1:0, bestSpent=0;
    for (const combo of combos) {
      const heroes = combo.filter(c=>!magic(c));
      const spells = combo.filter(magic).sort((a,b)=>order(id(a))-order(id(b)));
      const enemy = rivals.map(x=>({...x}));
      const alive = () => enemy.filter(x=>x.hp>0);
      const own = friendly.concat(heroes);
      const has = k => own.some(c=>id(c)===k);
      const space = 9-own.length;
      const power = selfSpellPower + heroes.reduce((n,c)=>n+Number(c.spellPower ?? cfgTbl[c.id]?.spellPower ?? 0),0);
      const virtual = new Map(), records = [], casts = [];
      let points = 0, ship = 0, slots = space, spent = 0, selfLoss = 0;
      const play = (c,p) => {
        spent+=Number(c.cost);
        records.push({uid:c.uid,row:p.row,col:p.col,isSelf:true,posIsSelf:!!p.posIsSelf});
      };
      const hit = (x,d) => {
        if (!x || immune(x)) return 0;
        const worth = x.silenced ? Math.min(175,x.value) : x.value;
        if (d>=x.hp) return worth * (id(x)===407105 && !x.silenced ? .25 : 1);
        return Math.min(worth*.48, d*13) - (id(x)===307109 ? 95 : 0);
      };
      const engine=own.some(c=>[307104,307106,306103,306104].includes(id(c)));
      const repeat=own.some(c=>[307104,307106].includes(id(c)));
      const cover = fazheng && fazheng.exposed>=2 && fazheng.cells.length>1 &&
        spells.filter(c=>id(c)===303201).length>=2;
      for (const card of spells) {
        const k=id(card), level=lv(card);
        if (!known.has(k)) continue;
        if (k===304203 && (slots<=0 || selfHp<=selfLoss+(level===6?0:7-level))) continue;
        let pick=null;
        const offer = (x,score,d=0,face=0) => {
          if (score>0 && (!pick || score>pick.score)) pick={x,score,d,face};
        };
        const pool=alive();
        const dmg=base=>Math.max(0,base+power-reduce);
        if (k===303201 && cover && casts.some(([c,p])=>id(c)===303201 && p.row===fazheng.row)) continue;
        if (k===304201) {
          for (const row of rows) {
            const line=pool.filter(x=>x.row===row).sort((a,b)=>a.col-b.col);
            const x=line[0], d=dmg(2+level);
            if (!x) offer({row,col:0},(2+level+power)*21+(ship+2+level+power>=otherHp && !rivals.some(y=>y.isPredicted)?9000:0),0,2+level+power);
            else if (!immune(x)) offer(x,(hit(x,d)+(d>=x.hp?310:0))*(x.uid===fazheng?.uid ? 0.95 : x.isPredicted ? 0.48 : 1),d);
          }
        } else for (const x of pool) {
          // 103 类指定法术必须有已落场目标。沉默术是区域 303，可预铺。
          if (x.isPredicted && k!==303201) continue;
          // 指定已在场单位只作为第二段的起点，免疫本身不计伤害。
          if (immune(x)) {
            if (k===303202 || k===304204) {
              const rest=pool.filter(y=>y!==x);
              const d=dmg(k===303202?[0,3,4,5,6,8,10][level]:3+Math.ceil(level/2));
              const gain=rest.reduce((n,y)=>n+Math.max(0,hit(y,d)),0);
              if (gain>0 && (k===303202 || engine || gain>=450))
                offer(x,gain/(k===303202?rest.length:3));
            }
            continue;
          }
          if (k===303201 && !x.silenced) {
            const d=dmg(level);
            const bonus = x.invincibleBody>0 ? 220 : 0;
            const intercept=x.uid===fazheng?.uid;
            offer(x,(Math.max(hit(x,d),x.value*.84)+bonus)*(intercept ? 0.78 : x.isPredicted ? 0.46 : 1),d);
          } else if (k===304202 && !hard(x)) {
            offer(x,(x.silenced?155:x.value)*(id(x)===407105&&!x.silenced ? 0.25 : 1)+(slots>0&&level>1?65:0),x.hp);
          } else if (k===304203 && !hard(x)) {
            offer(x,x.value*1.65-18*(level===6?0:7-level),x.hp);
          } else if (k===303202) {
            const rest=pool.filter(y=>y.row!==x.row || y.col!==x.col);
            const second=dmg([0,3,4,5,6,8,10][level]);
            // 无双/免疫也占随机候选位，计入分母，伤害收益为零。
            const avg=rest.reduce((n,y)=>n+hit(y,second),0)/Math.max(1,rest.length);
            const d=dmg(level>=5?2:1);
            offer(x,hit(x,d)+avg,d);
          } else if (k===304204) {
            const d=dmg([0,10,15,20,25,30,40][level]);
            offer(x,hit(x,d)+pool.reduce((n,y)=>n+(y===x?0:hit(y,dmg(3+Math.ceil(level/2)))/3),0),d);
          }
        }
        if (!pick && k===303201 && engine && (repeat || !casts.length)) {
          for (const row of rows) for (const col of rows) {
            if (pool.some(y=>y.row===row&&y.col===col) ||
                casts.some(([,p])=>p.row===row&&p.col===col)) continue;
            offer({row,col},20+pool.filter(y=>y.isPredicted&&y.row===row&&!immune(y)).length*30);
          }
        }
        if (!pick) continue;
        const {x,d,score,face}=pick;
        if (watch && !(engine && k===303201) && [303201,304202].includes(k) && score<330 && selfHp>attacks) continue;
        if (k===303201) { x.silenced=true; x.invincibleBody=0; }
        if (k===304203) { slots--; selfLoss+=level===6?0:7-level; }
        if (k===304202 && level>1 && slots>0) slots--;
        if (k===303202) {
          const rest=pool.filter(y=>y.row!==x.row || y.col!==x.col);
          if (rest.length===1 && !immune(rest[0])) rest[0].hp-=dmg([0,3,4,5,6,8,10][level]);
        }
        if (!face) x.hp-=d;
        ship+=face;
        points+=score+12;
        casts.push([card,{row:x.row,col:x.col,posIsSelf:false}]);
      }
      // 沉默按格生效，不能当作整行命中。高风险时用第二张覆盖不同空格。
      if (cover) {
        const first=casts.find(([c,p])=>id(c)===303201 && p.row===fazheng.row && fazheng.cells.includes(p.col));
        const extra=spells.find(c=>id(c)===303201 && !casts.some(([a])=>a.uid===c.uid));
        if (first && extra) {
          casts.push([extra,{row:fazheng.row,col:fazheng.cells.find(c=>c!==first[1].col),posIsSelf:false}]);
          points+=fazheng.exposed*215;
        }
      }
      const left=alive(), locked=left.filter(immune), usable=left.filter(x=>!hard(x));
      const expected=usable.reduce((n,x)=>n+Math.min(720,x.value),0)/Math.max(1,left.length);
      const useMagic=casts.length>0;
      // 先按法术后的幸存单位估算随机控制/回手，不重复计算同一目标。
      const sima=heroes.some(c=>id(c)===307107);
      const freeAfterCopy=sima?Math.max(0,slots-left.length):slots;
      const ctrl=Math.min(freeAfterCopy,own.filter(c=>id(c)===307108).length);
      const kills=own.filter(c=>id(c)===407102 && (lv(c)===6 ||
        (lv(c)>=3?own.length<=left.length:own.length<left.length))).length;
      const returns=useMagic?own.reduce((n,c)=>n+(id(c)===306103?(lv(c)===6?2:1):0),0):0;
      const chance=usable.length/Math.max(1,left.length);
      const randomOut=Math.min(usable.length,(ctrl+kills+returns)*chance);
      const removed=enemy.filter(x=>x.hp<=0).reduce((n,x)=>n+(x.isPredicted?0.55:1),0);
      const cleared=removed+randomOut;
      points+=cleared*310;
      if (left.length===randomOut && cleared>0) points+=225;
      for(const x of enemy) {
        if(!x.isPredicted || !(x.silenced || x.hp<=0)) continue;
        if([106101,107107,307107,307108,407102].includes(id(x))) points+=330;
      }
      const directShip=ship;
      const cao=own.find(c=>id(c)===307106);
      if (cao) {
        const damage=(1+casts.length)*Math.ceil(lv(cao)/2);
        ship+=damage; points+=damage*16;
      }
      if (useMagic && has(307101)) points+=casts.length*48;
      if (returns) points+=expected*Math.min(usable.length,returns);
      if (useMagic && has(306104) && left.length) points+=115;
      if (has(307104)) points+=casts.length*50;
      for (const c of heroes) {
        const k=id(c), level=lv(c);
        let value=110+Number(c.atk||0)*11+Number(c.hp||0)*5;
        if (k===307107) {
          const copies=Math.min(slots,left.length);
          const avgCopy=left.length?left.reduce((n,x)=>n+Math.max(480,Math.min(760,x.value)),0)/left.length:0;
          value=copies ? value+(copies>=2?500:260)+copies*(avgCopy*1.65+260)-25*(6-level) : -800;
        } else if (k===307108) value=freeAfterCopy>0&&usable.length?250+expected*1.75:-150;
        else if (k===407102) value+=level===6 || (level>=3?own.length<=left.length:own.length<left.length) ? expected+100 : 0;
        else if (k===307105) value+=locked.length?480:0;
        else if (k===307106) value+=380;
        else if (k===308101) value+=200+own.filter(x=>cfgTbl[x.id]?.camp===3).length*36;
        else if (k===307101) value+=145;
        else if (k===307102) value+=120;
        else if (k===307109) value+=left.length*45;
        else if (k===306103 && !useMagic) value-=140;
        points+=value;
        // 典韦有全场优先目标时，不需要与其对位。先比较先攻风险，再比较普通站位分。
        const crossRow=k===307105 && locked.length>0;
        let pos=null;
        for (const row of rows) {
          const line=left.filter(x=>x.row===row).sort((a,b)=>a.col-b.col);
          const target=line[0];
          const danger=line.reduce((n,x)=>n+(x.atk+(bagua?.increaseDmg||0))*(x.isPredicted ? 0.45 : 1),0);
          const first=line.filter(x=>x.firstAtk>0).reduce((n,x)=>n+x.atk,0);
          const occupied=col=>virtual.has(row+'_'+col)||friendly.some(x=>x.row===row&&x.col===col);
          for (const col of rows) {
            if (occupied(col)) continue;
            const shield=rows.some(n=>n<col&&occupied(n));
            const lethal=!shield&&danger>=Number(c.hp||1);
            const safe=col*8+(shield?45:0)-(lethal?155:0)-(targeted.has(row*3+col)&&!immune(c)?180:0);
            let score=safe;
            if ([307106,307101,308101,307108].includes(k)) score=safe*(k===307106?1.6:1.2);
            if ([306103,306104].includes(k)) score=105-row*44-col*10-(!shield&&first>=c.hp?220:0)+safe*.24;
            if (k===307109) score=(col===0?70:0)+line.length*52+Math.min(danger,20)-(target&&id(target)===407104?300:0);
            if (k===407105) score=lethal&&usable.length?140-col*22:safe*.4;
            if (k===307102) score+=!target?130:0;
            if (k===307107 && level===6) score=col===0?20:0;
            if (crossRow) {
              score-=Math.min(100,danger*(shield?1:3));
            } else if ([307104,407102,307105].includes(k)) {
              const atk=Number(c.atk||0)+(k===307104?casts.length*Math.ceil(level/2):0);
              if (!target) score+=atk*6;
              else score+=(immune(target)?140:0)+(atk>=target.hp?100:0);
            }
            if (row===fazheng?.row && !hard(c)) score-=185;
            if (!shield && col===0 && danger>=selfHp && selfHp>0) score+=340;
            const incoming=first+line.filter(x=>x.firstAtk>0).length*(bagua?.increaseDmg||0);
            const risk=!crossRow || !incoming ? 0 : shield ? 1 : incoming>=c.hp ? 3 : 2;
            if (!pos || risk<pos.risk || (risk===pos.risk && score>pos.score))
              pos={row,col,posIsSelf:true,score,risk};
          }
        }
        if (!pos) continue;
        virtual.set(pos.row+'_'+pos.col,c);
        points+=pos.score;
        play(c,pos);
      }
      for (const [c,p] of casts) play(c,p);
      // 随机生成的其他法术沿用通用选位，禁止对敌方免疫单位定点施法。
      for (const c of spells.filter(c=>!known.has(id(c)))) {
        const p=pickPositionForCard(c,virtual,{openedBaGua:false},null);
        if (!p || (!p.posIsSelf && rivals.some(x=>x.row===p.row&&x.col===p.col&&hard(x)))) continue;
        points+=Number(p.exScore||0)+20;
        play(c,p);
      }
      if (!records.length) continue;
      const simaCopies=heroes.some(c=>id(c)===307107)?Math.min(slots,left.length):0;
      const rawExposure=rows.reduce((n,r)=>n+(friendly.some(c=>c.row===r)||rows.some(col=>virtual.has(r+'_'+col))?0:
        left.filter(x=>x.row===r).reduce((v,x)=>v+x.atk*(x.isPredicted ? 0.45 : 1),0)),0);
      const exposure=simaCopies>0?rawExposure*Math.max(0,1-simaCopies/3):rawExposure;
      points-=exposure*10+(exposure>=selfHp-selfLoss?3500:0);
      // 空行巨斧在出兵位置不确定时不能当作确定斩杀。曹植需存活至回合结束。
      const finish=directShip>=otherHp && otherHp>0 && !rivals.some(x=>x.isPredicted);
      const danger=exposure>=selfHp-selfLoss;
      const rank=finish?2:danger?-1:0;
      if (ship>=otherHp && otherHp>0 && !danger) points+=600;
      // 只给实际打出的牌计费，收益接近时优先利用剩余费用。
      points+=spent*9;
      const prefer=finish ? spent<bestSpent : points>high || (points===high && spent>bestSpent);
      if (rank>bestRank || (rank===bestRank && prefer)) {
        bestRank=rank; bestSpent=spent;
        best=records; high=points;
        best._estimate={spent,remaining:selfCost-spent,enemyCount:rivals.length,expectedOut:+cleared.toFixed(2),directShip,finish};
        best._planSummary='魏国 V2 · '+spent+'/'+selfCost+'费 · 预计解阵'+cleared.toFixed(1)+' · 余'+(selfCost-spent)+'费'+(fazheng?' · 防法正第'+(fazheng.row+1)+'行':'')+
          (watch?' · 留牌防诸葛亮':rivals.some(x=>id(x)===107107&&x.isPredicted)?' · 诸葛亮预警':'');
      }
    }
    if (!best.length) best._planSummary='魏国 V2 空过 · '+selfCost+'费 · '+(combos.length?'没有可获益的合法目标或组合':'费用或空位不足');
    return best;
  }

  function chooseCardWarMulliganIndices(cardList,bm) {
    if (!Array.isArray(cardList) || !cardList.length) return [];
    const cfgTbl = (w.GameGlobalYDXZ && w.GameGlobalYDXZ.Config && w.GameGlobalYDXZ.Config.CardWarBattleCardConfig) || {};
    if (weiActive(bm)) return weiMulligan(cardList,bm,cfgTbl);
    let lowCount = 0;
    for (const c of cardList) {
      if (c && Number(c.cost) <= 2) lowCount++;
    }
    let keptFourCostHero = 0;
    const change = [];
    for (let i = 0; i < cardList.length; i++) {
      const c = cardList[i];
      if (!c) continue;
      const cost = Number(c.cost || 0);
      const meta = cfgTbl[c.id] || {};
      const isMagic = (typeof c.checkIsMagic === 'function' && c.checkIsMagic()) || Number(meta.type) === 2;
      if (cost <= 2) continue;
      if (cost === 3) {
        const bid = Math.floor(Number(c.id || 0) / 100);
        // 若起手一张 2 费都没有，除马谡(106107)/孙尚香(107104)外其余 3 费也换掉全力找 2 费，避免第 1 回合空过
        if (lowCount === 0 && bid !== 106107 && bid !== 107104) {
          change.push(i);
          continue;
        }
        // 3费纯增益/条件法术在无场面时偏卡手，武将保留
        if (isMagic && (Number(meta.layStrategy) === 8 || Number(meta.layStrategy) === 7)) change.push(i);
        continue;
      }
      if (cost === 4) {
        const strongHero = !isMagic && (Number(meta.baseValue || 0) >= 450 || Number(meta.danger || 0) >= 4 || Number(meta.quality || 0) >= 7);
        if (strongHero && lowCount >= 1 && keptFourCostHero < 1) {
          keptFourCostHero++;
          continue;
        }
        change.push(i);
        continue;
      }
      // >= 5 费一律换掉，避免前期卡手
      change.push(i);
    }
    return change;
  }

  function planSelfCardWarRecords(bm, ai) {
    const rows = (w.CardWarBattleManager && w.CardWarBattleManager.Ground_Block_Row_Count) || 3;
    const cols = (w.CardWarBattleManager && w.CardWarBattleManager.Ground_Block_Col_Count) || 3;
    const cfgTbl = (w.GameGlobalYDXZ && w.GameGlobalYDXZ.Config && w.GameGlobalYDXZ.Config.CardWarBattleCardConfig) || {};
    const hand = Array.isArray(bm.selfHandCardDataList) ? bm.selfHandCardDataList.filter(Boolean) : [];
    const selfCost = Number(bm.selfCost) || 0;
    if (!hand.length || selfCost <= 0) return [];

    const readCellRoles = (r, c, isSelf) => {
      const map = isSelf ? bm.selfSetCardDataMap : bm.otherSetCardDataMap;
      const cell = map && map[r] && map[r][c];
      if (!Array.isArray(cell)) return [];
      return cell.filter((x) => x && !x.isDie && !(typeof x.checkIsMagic === 'function' && x.checkIsMagic()));
    };
    const getLiveRole = (r, c, isSelf, virtualSelf) => {
      const list = readCellRoles(r, c, isSelf);
      if (list.length) return list[0];
      if (isSelf && virtualSelf) {
        const v = virtualSelf.get(r + '_' + c);
        if (v) return v;
      }
      return null;
    };
    const getRowRoles = (r, isSelf, virtualSelf) => {
      const out = [];
      for (let c = 0; c < cols; c++) {
        const role = getLiveRole(r, c, isSelf, virtualSelf);
        if (role) out.push(role);
      }
      return out;
    };
    const isRowEmpty = (r, isSelf, virtualSelf) => getRowRoles(r, isSelf, virtualSelf).length === 0;
    const isTargetable = (role) => !!role && !(Number(role.avoid || 0) > 0) && !(Number(role.protect || 0) > 0);
    const getDangerVal = (role) => {
      if (!role) return 0;
      if (typeof role.getDanger === 'function') return Number(role.getDanger()) || 0;
      return Number((cfgTbl[role.id] && cfgTbl[role.id].danger) || 1);
    };
    const getUseScoreVal = (card) => {
      if (!card) return 0;
      if (typeof card.getUseScore === 'function') return Number(card.getUseScore()) || 0;
      return Number((cfgTbl[card.id] && cfgTbl[card.id].baseValue) || (Number(card.cost || 0) * 100));
    };

    // 统计我方真实空位（修复原生 calcAiResultDataList 数错敌方空格的 bug）
    let selfEmptyCount = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!readCellRoles(r, c, true).length) selfEmptyCount++;
      }
    }

    const selfHp = Number(bm.selfPlayerHp ?? bm._selfPlayerHp ?? 20);
    const otherHp = Number(bm.otherPlayerHp ?? bm._otherPlayerHp ?? 20);
    const selfSpellPower = typeof bm.getSpellPower === 'function' ? (Number(bm.getSpellPower(true)) || 0) : 0;

    // 计算当前双方各行战力，判断是否低血/漏行
    let curSelfBoardHp = 0, curEnemyBoardAtk = 0;
    const baseEnemyRowAtk = [0, 0, 0];
    const baseSelfRowCount = [0, 0, 0];
    for (let r = 0; r < rows; r++) {
      const sRoles = getRowRoles(r, true, null);
      const eRoles = getRowRoles(r, false, null);
      baseSelfRowCount[r] = sRoles.length;
      for (const sr of sRoles) curSelfBoardHp += Number(sr.hp || 0);
      for (const er of eRoles) {
        const ea = Number(er.atk || 0) * (Number(er.slow || 0) > 0 ? 0 : Math.max(1, Number(er.atkCnt || 1)));
        baseEnemyRowAtk[r] += ea;
        curEnemyBoardAtk += ea;
      }
    }
    const selfHpLow = selfHp <= 10 || curEnemyBoardAtk >= curSelfBoardHp + selfHp;
    const otherHpLow = otherHp <= 10;

    // P2：预判敌方AI本回合即将落地的牌（只读不改状态），用于精准解阵与逐行交战模拟
    let forecast = [];
    const predictedEnemyByRow = [[], [], []];
    if (cfg.cwPredictEnemy !== false && ai && typeof ai.calcAiReadyRecordData === 'function') {
      try {
        const predRecs = ai.calcAiReadyRecordData() || [];
        const oHand = Array.isArray(bm.otherHandCardDataList) ? bm.otherHandCardDataList : [];
        forecast = predRecs;
        beginProbe(bm,oHand,predRecs);
        for (const pr of predRecs) {
          if (!pr || pr.posIsSelf) continue; // 敌方单位落在 posIsSelf=false
          const ec = oHand.find((x) => x && x.uid === pr.uid);
          if (!ec || (typeof ec.checkIsMagic === 'function' && ec.checkIsMagic())) continue;
          const rr = Number(pr.row);
          if (rr >= 0 && rr < rows) {
            predictedEnemyByRow[rr].push({
              id: ec.id, uid: ec.uid, row: rr, col: Number(pr.col || 0),
              atk: Number(ec.atk || 0), hp: Number(ec.hp || 0), armor: Number(ec.armor || 0),
              cost: Number(ec.cost || 0), danger: getDangerVal(ec),
              firstAtk: Number(ec.firstAtk || 0), overDamage: Number(ec.overDamage || 0),
              slow: Number(ec.slow || 0), atkCnt: Math.max(1, Number(ec.atkCnt || 1)),
              avoid: Number(ec.avoid || 0), protect: Number(ec.protect || 0),
              invincibleBody: Number(ec.invincibleBody || 0),
              isPredicted: true
            });
          }
        }
      } catch (_) {}
    }

    // 把预判敌方入场单位合并入每行敌方攻击力参考，并提供含预判敌军的整行读取函数
    for (let r = 0; r < rows; r++) {
      for (const pe of predictedEnemyByRow[r]) {
        baseEnemyRowAtk[r] += Number(pe.atk || 0) * (pe.slow > 0 ? 0 : pe.atkCnt);
      }
    }
    const getEnemyRowWithPred = (r) => {
      const live = getRowRoles(r, false, null);
      if (!predictedEnemyByRow[r].length) return live;
      const out = live.slice();
      for (const pe of predictedEnemyByRow[r]) {
        if (!out.some((x) => Number(x.col) === Number(pe.col))) out.push(pe);
      }
      return out.sort((a, b) => Number(a.col || 0) - Number(b.col || 0));
    };

    // 简明逐行交战模拟器：评估我方出牌组合在本回合交锋后的净收益（阵亡价值差 + 血量差 + 核心保活）
    const evalComboCombat = (orderedCards, virtualSelf, comboState) => {
      const baGuaSelf = hasBaGuaNow || comboState.openedBaGua;
      const hasLiuBei = orderedCards.some((c) => baseIdOf(c) === 108101);
      const hasJiJie = orderedCards.some((c) => baseIdOf(c) === 104203);
      const hasWanJian = orderedCards.some((c) => baseIdOf(c) === 104201);
      const sCount = totalSelfBaseCount + virtualSelf.size;
      const eCount = totalEnemyCount + predictedEnemyByRow[0].length + predictedEnemyByRow[1].length + predictedEnemyByRow[2].length;
      const jiJieBuff = hasJiJie ? (sCount > eCount ? 2 : 1) : 0;

      // 构造每行双方战斗单位拷贝（按列从前到后）
      let faceToEnemy = 0, faceToSelf = 0, enemyKillVal = 0, selfLossVal = 0, backlineKeepBonus = 0;
      for (let r = 0; r < rows; r++) {
        const sUnits = [];
        for (let c = 0; c < cols; c++) {
          const live = readCellRoles(r, c, true)[0];
          const virt = !live ? virtualSelf.get(r + '_' + c) : null;
          const u = live || virt;
          if (!u) continue;
          const bid = baseIdOf(u);
          const meta = cfgTbl[u.id] || {};
          const lbBonus = (virt && hasLiuBei && Number(meta.camp) === 1 && bid !== 108101) ? 1 : 0;
          const jwBonus = (virt && bid === 107109 && baGuaSelf) ? 3 : 0;
          sUnits.push({
            bid, col: c, isNew: !!virt,
            atk: Number(u.atk || meta.atk || 0) + lbBonus + jwBonus + jiJieBuff + (baGuaSelf ? 3 : 0),
            hp: Number(u.hp || meta.hp || 0) + lbBonus + jwBonus + jiJieBuff,
            armor: Number(u.armor || meta.armor || 0) + (baGuaSelf ? 3 : 0),
            firstAtk: Number(u.firstAtk || meta.firstAtk || 0),
            overDamage: Number(u.overDamage || meta.overDamage || 0),
            slow: Number(u.slow || meta.slow || 0),
            invincible: Number(u.invincibleBody || meta.invincibleBody || 0) + (virt && bid === 107109 && baGuaSelf ? 1 : 0),
            val: Number(u.cost || meta.cost || 2) * 35 + getDangerVal(u) * 30
          });
        }

        const eUnits = [];
        for (let c = 0; c < cols; c++) {
          const live = readCellRoles(r, c, false)[0];
          if (live) {
            eUnits.push({
              bid: baseIdOf(live), col: c,
              atk: Number(live.atk || 0), hp: Number(live.hp || 0), armor: Number(live.armor || 0),
              firstAtk: Number(live.firstAtk || 0), overDamage: Number(live.overDamage || 0),
              slow: Number(live.slow || 0), avoid: Number(live.avoid || 0), protect: Number(live.protect || 0),
              invincible: Number(live.invincibleBody || 0),
              val: Number(live.cost || 2) * 35 + getDangerVal(live) * 30
            });
          }
        }
        for (const pe of predictedEnemyByRow[r]) {
          if (!eUnits.some((x) => x.col === pe.col)) {
            eUnits.push({
              bid: baseIdOf(pe), col: pe.col,
              atk: pe.atk, hp: pe.hp, armor: pe.armor,
              firstAtk: pe.firstAtk, overDamage: pe.overDamage,
              slow: pe.slow, avoid: pe.avoid, protect: pe.protect, invincible: pe.invincibleBody,
              val: pe.cost * 35 + pe.danger * 30
            });
          }
        }
        eUnits.sort((a, b) => a.col - b.col);

        // 入场即刻解阵效果：万箭齐发、赵云、法正、幻术师、楚留香/韩信
        if (hasWanJian) {
          for (const eu of eUnits) {
            if (!eu.avoid && !eu.protect) eu.hp -= (2 + selfSpellPower);
          }
        }
        for (const su of sUnits) {
          if (!su.isNew) continue;
          if (su.bid === 107101) { // 赵云横排打4
            for (const eu of eUnits) if (!eu.avoid && !eu.protect && !eu.invincible) eu.hp -= 4;
          } else if (su.bid === 106101) { // 法正横排全回手
            for (const eu of eUnits) if (!eu.avoid && !eu.protect && !eu.invincible) { enemyKillVal += eu.val * 0.85; eu.hp = 0; }
          } else if (su.bid === 104306) { // 幻术师横排休整
            for (const eu of eUnits) if (!eu.avoid && !eu.protect) eu.slow = 1;
          } else if (su.bid === 407103 || su.bid === 407403) { // 楚留香/韩信横排全灭
            for (const eu of eUnits) { enemyKillVal += eu.val; eu.hp = 0; }
            for (const su2 of sUnits) if (su2 !== su) { selfLossVal += su2.val; su2.hp = 0; }
          }
        }
        // 清理入场即死的敌军
        for (let i = eUnits.length - 1; i >= 0; i--) {
          if (eUnits[i].hp <= 0) { enemyKillVal += eUnits[i].val; eUnits.splice(i, 1); }
        }
        for (let i = sUnits.length - 1; i >= 0; i--) {
          if (sUnits[i].hp <= 0) sUnits.splice(i, 1);
        }

        // 模拟前排对撞
        const sFront = sUnits[0], eFront = eUnits[0];
        if (sFront && !eFront) {
          for (const su of sUnits) if (su.slow <= 0) faceToEnemy += Math.max(0, su.atk);
        } else if (!sFront && eFront) {
          for (const eu of eUnits) if (eu.slow <= 0) faceToSelf += Math.max(0, eu.atk);
        } else if (sFront && eFront) {
          // 吕布攻击前直接消灭敌方首位
          if (sFront.bid === 407104 && sFront.slow <= 0) {
            enemyKillVal += eFront.val;
            eFront.hp = 0;
          } else if (eFront.bid === 407104 && eFront.slow <= 0) {
            const isDeathTrigger = sFront.bid === 107108 || sFront.bid === 407105 || sFront.bid === 406103 || sFront.bid === 406403;
            const feedPenalty = isDeathTrigger ? 0.15 : (sFront.val >= 220 ? 1.65 : 0.85);
            selfLossVal += sFront.val * feedPenalty;
            if (isDeathTrigger) enemyKillVal += eFront.val * 0.55; // 貂蝉/庞统接吕布反手血赚
            sFront.hp = 0;
          } else {
            const sDmg = sFront.slow <= 0 ? Math.max(0, sFront.atk - eFront.armor) : 0;
            const eDmg = eFront.slow <= 0 ? (sFront.invincible > 0 ? 0 : Math.max(0, eFront.atk - sFront.armor)) : 0;
            if (sFront.firstAtk > 0 && eFront.firstAtk <= 0) {
              eFront.hp -= sDmg;
              if (eFront.hp > 0) sFront.hp -= eDmg;
            } else if (eFront.firstAtk > 0 && sFront.firstAtk <= 0) {
              sFront.hp -= eDmg;
              if (sFront.hp > 0) eFront.hp -= sDmg;
            } else {
              eFront.hp -= sDmg;
              sFront.hp -= eDmg;
            }
            if (eFront.hp <= 0) {
              enemyKillVal += eFront.val;
              if (sFront.overDamage > 0 && eFront.hp < 0) faceToEnemy += Math.abs(eFront.hp);
            }
            if (sFront.hp <= 0) {
              const deathReward = (sFront.bid === 107108 || sFront.bid === 407105 || sFront.bid === 406103 || sFront.bid === 406403) ? 0.25 : 1.0;
              selfLossVal += sFront.val * deathReward;
              if (eFront.overDamage > 0 && sFront.hp < 0) faceToSelf += Math.abs(sFront.hp);
            }
          }
          // 补算该行后排第 2、3 格单位的后续输出（连击/打穿补刀）
          for (let ui = 1; ui < sUnits.length; ui++) {
            const su = sUnits[ui];
            if (su.slow > 0 || su.atk <= 0) continue;
            const eAlive = eUnits.find((x) => x.hp > 0);
            if (!eAlive) { faceToEnemy += su.atk; }
            else {
              const d2 = Math.max(0, su.atk - eAlive.armor);
              eAlive.hp -= d2;
              if (eAlive.hp <= 0) enemyKillVal += eAlive.val;
            }
          }
          for (let ui = 1; ui < eUnits.length; ui++) {
            const eu = eUnits[ui];
            if (eu.slow > 0 || eu.atk <= 0) continue;
            const sAlive = sUnits.find((x) => x.hp > 0);
            if (!sAlive) { faceToSelf += eu.atk; }
            else {
              const d2 = sAlive.invincible > 0 ? 0 : Math.max(0, eu.atk - sAlive.armor);
              sAlive.hp -= d2;
              if (sAlive.hp <= 0) selfLossVal += sAlive.val;
            }
          }
        }
        // 核心后排光环/成长卡存活加分
        for (const su of sUnits) {
          if (su.hp > 0 && isBacklineProtect(su.bid)) backlineKeepBonus += 65;
        }
      }

      const lethal = (otherHp > 0 && faceToEnemy >= otherHp) ? 6000 : 0;
      const selfDeadPenalty = (selfHp > 0 && faceToSelf >= selfHp) ? -4500 : 0;
      // 补算后期核心大哥的非面板大招收益（避免8~9费时算法偏向出2张小怪而憋住诸葛亮/狄青/张飞/荆轲/关羽）
      let finisherBonus = 0;
      const avgEnemyVal = eCount > 0 ? 320 : 0;
      for (const c of orderedCards) {
        const bid = baseIdOf(c);
        if (bid === 107107 || bid === 107407) {
          // 诸葛亮/周一仙：抽2牌 + 3回合八卦阵全队+3伤/-3伤
          finisherBonus += 280 + Math.max(1, sCount) * 95;
        } else if (bid === 406104 || bid === 406404) {
          // 叶孤城/狄青：入场直接消灭1名随机敌军 + 攻击前随机打5
          finisherBonus += (eCount > 0 ? avgEnemyVal * 1.15 : 80) + 180;
        } else if (bid === 107106 || bid === 107406) {
          // 张飞/牛魔王：高血护甲站场 + 每回合全体护甲友军+1/+1+连击1
          finisherBonus += 220 + Math.max(1, sCount) * 70;
        } else if (bid === 407102 || bid === 407402) {
          // 李寻欢/荆轲：先攻7/5 + 人少直接秒杀随机敌军
          finisherBonus += (sCount < eCount ? avgEnemyVal * 0.95 : 120) + 110;
        } else if (bid === 107105 || bid === 107405) {
          // 关羽/菩提老祖：魔免连击2溢出终结
          finisherBonus += 240;
        } else if (bid === 407104) {
          // 吕布：持续白吃前排大怪威慑
          finisherBonus += 160;
        } else {
          const meta = cfgTbl[c.id] || {};
          if (Number(meta.quality || 0) >= 7 && Number(c.cost || 0) >= 7 && getDangerVal(c) >= 5) {
            // 吴国/魏国高费核心橙将大招保底估值
            finisherBonus += 220;
          }
        }
      }
      return enemyKillVal * 1.15 - selfLossVal * 1.05 +
        faceToEnemy * (otherHpLow ? 60 : 22) -
        faceToSelf * (selfHpLow ? 95 : 42) +
        backlineKeepBonus + finisherBonus + lethal + selfDeadPenalty;
    };
    const combos = [];
    const comboLimit=weiActive(bm)?1023:400; // 10 张手牌的全部非空子集，含剩余费用可用的追加牌
    const dfsHand = hand.slice().sort((a, b) => Number(b.cost || 0) - Number(a.cost || 0));
    for (let i = 0; i < dfsHand.length; i++) {
      const card = dfsHand[i];
      const cost = Number(card.cost || 0);
      if (cost > selfCost) continue;
      const isMagic = typeof card.checkIsMagic === 'function' && card.checkIsMagic();
      if (!isMagic && selfEmptyCount < 1) continue;
      combos.push([card]);
    }
    const dfs = (idx, leftCost, heroCnt, cur) => {
      if (cur.length > 1) combos.push(cur.slice());
      if (combos.length >= comboLimit) return;
      for (let i = idx; i < dfsHand.length; i++) {
        const card = dfsHand[i];
        const cost = Number(card.cost || 0);
        if (cost > leftCost) continue;
        const isMagic = typeof card.checkIsMagic === 'function' && card.checkIsMagic();
        if (!isMagic && heroCnt + 1 > selfEmptyCount) continue;
        cur.push(card);
        dfs(i + 1, leftCost - cost, heroCnt + (isMagic ? 0 : 1), cur);
        cur.pop();
      }
    };
    dfs(0, selfCost, 0, []);

    // 辅助：卡牌基 ID（屏蔽 1~6 级后缀，所有等级通用）
    const baseIdOf = (c) => Math.floor(Number((c && c.id) || 0) / 100);
    const hasBaGuaNow = typeof bm.isHaveBaGuaZhen === 'function' ? !!bm.isHaveBaGuaZhen(true) : false;
    const isBaGuaOpener = (bid) => bid === 107107 || bid === 107407; // 诸葛亮 / 周一仙
    const isBacklineProtect = (bid) => [108101, 208101, 308101, 107104, 106106, 106406, 106102, 107102, 207106, 207406, 207104, 307106, 307406, 406107, 406105, 406405, 406102, 406402].includes(bid);
    const totalEnemyCount = [0, 1, 2].reduce((s, r) => s + getRowRoles(r, false, null).length, 0);
    const totalSelfBaseCount = baseSelfRowCount[0] + baseSelfRowCount[1] + baseSelfRowCount[2];

    const pickPositionForCard = (card, virtualSelf, comboState, forceRow) => {
      const meta = cfgTbl[card.id] || {};
      const bid = baseIdOf(card);
      const strat = Number(meta.layStrategy || 5);
      const isMagic = typeof card.checkIsMagic === 'function' && card.checkIsMagic();
      const curSelfCount = totalSelfBaseCount + virtualSelf.size;

      if (!isMagic) {
        const empties = [];
        for (let r = 0; r < rows; r++) {
          if (forceRow != null && r !== forceRow) continue;
          for (let c = 0; c < cols; c++) {
            if (!getLiveRole(r, c, true, virtualSelf)) empties.push({ row: r, col: c, posIsSelf: true });
          }
        }
        if (!empties.length) return null;

        // 专属1：楚留香(407103)/韩信(407403) —— 入场消灭横排双方单位，严防炸死己方主力
        if (bid === 407103 || bid === 407403) {
          let best = null, bestNet = -1e9;
          for (const pos of empties) {
            const eVal = getEnemyRowWithPred(pos.row).reduce((s, er) => s + Number(er.cost || 2) * 20 + getDangerVal(er) * 25, 0);
            const sVal = getRowRoles(pos.row, true, virtualSelf).reduce((s, sr) => s + Number(sr.cost || 2) * 22 + getDangerVal(sr) * 25, 0);
            const net = eVal - sVal + (pos.col === 0 ? 15 : 0);
            if (net > bestNet) { bestNet = net; best = { ...pos, exScore: net }; }
          }
          return bestNet >= 40 ? best : null;
        }

        // 专属2：吕布(407104) —— 攻击前消灭敌方横排首位，专吃敌方最肉/最高费前排（含预判落地）
        if (bid === 407104) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            const eRoles = getEnemyRowWithPred(pos.row);
            const front = eRoles[0];
            const killVal = front ? (Number(front.hp || 0) * 18 + Number(front.armor || 0) * 25 + Number(front.cost || 0) * 22 + getDangerVal(front) * 30) : 0;
            const colScore = (cols - 1 - pos.col) * 20;
            const sc = killVal + colScore;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: Math.round(killVal * 0.6) }; }
          }
          if (best) return best;
        }

        // 专属3：赵云(107101) —— 入场横排全体打4，优先清最多 hp<=4 的敌方横排（含预判落地）
        if (bid === 107101) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            const eRoles = getEnemyRowWithPred(pos.row).filter((er) => isTargetable(er) && !(Number(er.invincibleBody || 0) > 0));
            let val = 0;
            for (const er of eRoles) {
              const effHp = Number(er.hp || 0);
              val += effHp <= 4 ? (getDangerVal(er) * 45 + Number(er.cost || 2) * 25 + 60) : (getDangerVal(er) * 20 + 25);
            }
            const colScore = (cols - 1 - pos.col) * 18;
            const sc = val + colScore;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: Math.round(val * 0.5) }; }
          }
          if (best) return best;
        }

        // 专属4：法正(106101) —— 入场对方横排全部回手，专解高费/多怪大排（含预判落地，避开只弹庞统送回手）
        if (bid === 106101) {
          let best = null, bestVal = -1;
          for (const pos of empties) {
            const eRoles = getEnemyRowWithPred(pos.row).filter((er) => isTargetable(er) && !(Number(er.invincibleBody || 0) > 0));
            if (!eRoles.length) continue;
            const rowCost = eRoles.reduce((s, er) => s + Number(er.cost || 2), 0);
            const rowDanger = eRoles.reduce((s, er) => s + getDangerVal(er), 0);
            if (rowCost < 5 && eRoles.length < 2) continue;
            const val = rowCost * 35 + rowDanger * 30 + eRoles.length * 40 + pos.col * 10;
            if (val > bestVal) { bestVal = val; best = { ...pos, exScore: Math.round(val * 0.55) }; }
          }
          return best;
        }

        // 专属5：幻术师(104306) —— 入场横排全部休整1回合，专废敌方总攻最高行（含预判落地）
        if (bid === 104306) {
          let best = null, bestAtk = -1;
          for (const pos of empties) {
            const eRoles = getEnemyRowWithPred(pos.row).filter((er) => isTargetable(er) && !(Number(er.slow || 0) > 0));
            const rowAtk = eRoles.reduce((s, er) => s + Number(er.atk || 0) * Math.max(1, Number(er.atkCnt || 1)), 0);
            const sc = rowAtk * 35 + eRoles.length * 20 + pos.col * 10;
            if (sc > bestAtk) { bestAtk = sc; best = { ...pos, exScore: rowAtk * 25 }; }
          }
          if (best && bestAtk > 0) return best;
        }

        // 专属6：庞统(107108) —— 亡语传火：必须有其他友军才下，放前排对敌方高攻怪送死
        if (bid === 107108) {
          if (curSelfCount <= 0) return null;
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            const eAtk = baseEnemyRowAtk[pos.row];
            const canDie = eAtk >= Number(card.hp || meta.hp || 2) ? 120 : 0;
            const sc = (cols - 1 - pos.col) * 70 + canDie + eAtk * 15;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: canDie ? 90 : 20 }; }
          }
          return best;
        }

        // 专属7：貂蝉(407105) —— 亡语策反：敌方有单位时放前排送死策反，空场不下
        if (bid === 407105) {
          if (totalEnemyCount <= 0) return null;
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            const eAtk = baseEnemyRowAtk[pos.row];
            const sc = (cols - 1 - pos.col) * 75 + eAtk * 22;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: totalEnemyCount >= 1 ? 85 : 0 }; }
          }
          return best;
        }

        // 专属8：傅红雪(406103)/廉颇(406403) —— 亡语对敌横排打3，放前排对敌横排 hp<=3 最多行
        if (bid === 406103 || bid === 406403) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            const eRoles = getRowRoles(pos.row, false, null).filter(isTargetable);
            const kills = eRoles.filter((er) => Number(er.hp || 0) <= 3).length;
            const sc = (cols - 1 - pos.col) * 65 + kills * 90 + eRoles.length * 30;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: kills * 55 + eRoles.length * 15 }; }
          }
          return best;
        }

        // 专属9：核心后排光环/成长卡强制藏后排盾后，且严禁摆到敌方关羽/吕布/马超等致命行送死
        if (isBacklineProtect(bid)) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            let sc = pos.col * 90;
            const frontRole = pos.col >= 1 ? getLiveRole(pos.row, pos.col - 1, true, virtualSelf) : null;
            const hasFront = !!frontRole;
            if (hasFront) sc += 120;
            if (isRowEmpty(pos.row, true, virtualSelf) && baseEnemyRowAtk[pos.row] >= Number(card.hp || meta.hp || 1)) sc -= 140;
            const eRowPred = getEnemyRowWithPred(pos.row);
            const hasKiller = eRowPred.some((er) => {
              const ebid = baseIdOf(er);
              return ebid === 107105 || ebid === 107405 || ebid === 407104 || ebid === 107103 || Number(er.overDamage || 0) > 0;
            });
            if (hasKiller && (!hasFront || Number(frontRole.hp || 0) <= 4)) sc -= 320;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: (hasFront ? 45 : 0) + (bid === 108101 ? 120 : 0) }; }
          }
          return best;
        }

        // 专属10：姜维(107109) —— 八卦阵联动（场上有八卦阵或本回合已预摆诸葛亮/周一仙时获得巨额联动加分）
        const jiangweiBonus = (bid === 107109 && (hasBaGuaNow || comboState.openedBaGua)) ? 240 : 0;

        // 10: rowFirstWord（其他入场对同行首位打伤/沉默/减速的强卡）
        if (strat === 10) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            const eRoles = getRowRoles(pos.row, false, null).filter((er) => isTargetable(er) && !(Number(er.invincibleBody || 0) > 0));
            const rowDanger = eRoles.reduce((s, er) => s + getDangerVal(er), 0);
            const firstBonus = eRoles.length ? getDangerVal(eRoles[0]) * 35 : 0;
            const hp = Number(card.hp || meta.hp || 0), atk = Number(card.atk || meta.atk || 0);
            const isTank = hp >= atk * 1.4 || Number(card.armor || meta.armor || 0) >= 2;
            const colScore = isTank ? (2 - pos.col) * 12 : pos.col * 12;
            const sc = rowDanger * 30 + firstBonus + colScore;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: rowDanger * 25 + jiangweiBonus }; }
          }
          if (best) return best;
        }

        // 3: combo（连击核心位，如关羽/菩提老祖/诸葛亮/周一仙，使用我方视角 getComboCntByPos）
        if (strat === 3) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            let comboCnt = 0;
            try { if (typeof bm.getComboCntByPos === 'function') comboCnt = Number(bm.getComboCntByPos(pos.row, pos.col, true)) || 0; } catch (_) {}
            const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            for (const [dr, dc] of dirs) {
              const nr = pos.row + dr, nc = pos.col + dc;
              if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && virtualSelf.has(nr + '_' + nc)) comboCnt++;
            }
            const isTank = Number(card.hp || meta.hp || 0) >= Number(card.atk || meta.atk || 0) * 1.4 || Number(card.armor || meta.armor || 0) >= 2;
            const protectBonus = (pos.col >= 1 && getLiveRole(pos.row, pos.col - 1, true, virtualSelf)) ? 18 : 0;
            const leakBonus = (isRowEmpty(pos.row, true, virtualSelf) && baseEnemyRowAtk[pos.row] > 0) ? baseEnemyRowAtk[pos.row] * 14 : 0;
            const sc = comboCnt * 120 + (isTank ? (2 - pos.col) * 15 : pos.col * 15) + protectBonus + leakBonus;
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: comboCnt * 45 + (isBaGuaOpener(bid) ? 140 : 0) }; }
          }
          if (best) return best;
        }

        // 1: frontCol（前排肉盾：优先 col=0，优先堵住敌方高攻漏行或保护我方后排）
        if (strat === 1) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            let sc = (cols - 1 - pos.col) * 80;
            if (pos.col <= 1) {
              if (isRowEmpty(pos.row, true, virtualSelf) && baseEnemyRowAtk[pos.row] > 0) {
                sc += baseEnemyRowAtk[pos.row] * (selfHpLow ? 45 : 25);
              }
              if (pos.col + 1 < cols && getLiveRole(pos.row, pos.col + 1, true, virtualSelf)) sc += 55;
              if (otherHpLow && isRowEmpty(pos.row, false, null)) sc += 30;
            }
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: Math.max(0, Math.round(sc / 4)) + jiangweiBonus }; }
          }
          return best;
        }

        // 2: backCol / 4: backColAtk（后排辅助/召唤/输出：优先 col=2 或前方有肉盾）
        if (strat === 2 || strat === 4) {
          let best = null, bestSc = -1e9;
          for (const pos of empties) {
            let sc = pos.col * 75;
            const hasFront = pos.col >= 1 && !!getLiveRole(pos.row, pos.col - 1, true, virtualSelf);
            if (hasFront) sc += 90;
            if (strat === 4) {
              if (otherHpLow && isRowEmpty(pos.row, false, null)) sc += 65;
              if (selfHpLow && isRowEmpty(pos.row, true, virtualSelf) && baseEnemyRowAtk[pos.row] > 0) sc += 55;
            } else {
              if (isRowEmpty(pos.row, true, virtualSelf) && baseEnemyRowAtk[pos.row] >= Number(card.hp || meta.hp || 1)) sc -= 60;
            }
            if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: (hasFront ? 35 : 0) + jiangweiBonus }; }
          }
          return best;
        }

        // 5 或其他武将：按坦度/射程智能摆前/后排并兼顾堵漏行
        let best = null, bestSc = -1e9;
        const hp = Number(card.hp || meta.hp || 0), atk = Number(card.atk || meta.atk || 0);
        const isTank = hp >= atk * 1.5 || Number(card.armor || meta.armor || 0) >= 1;
        const isRanged = Number(meta.range || 1) >= 2;
        for (const pos of empties) {
          let sc = (isTank && !isRanged) ? (cols - 1 - pos.col) * 60 : pos.col * 50;
          if (isRowEmpty(pos.row, true, virtualSelf) && baseEnemyRowAtk[pos.row] > 0) {
            sc += baseEnemyRowAtk[pos.row] * (selfHpLow ? 35 : 18);
          }
          if (otherHpLow && isRowEmpty(pos.row, false, null)) sc += 40;
          if (!isTank && pos.col >= 1 && getLiveRole(pos.row, pos.col - 1, true, virtualSelf)) sc += 40;
          if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: jiangweiBonus }; }
        }
        return best;
      }

      // ===== 法术卡：按我方视角严格匹配目标阵营、专属联动和 12 种策略 =====
      const tType = typeof bm.checkCardTargetUseType === 'function' ? Number(bm.checkCardTargetUseType(card.id)) : 2;
      const sides = tType === 103 ? [false, true] : (tType === 2 || tType === 102) ? [false] : [true];
      const needRole = ai && typeof ai.checkCardNeedOrderRole === 'function' && ai.checkCardNeedOrderRole(card.id);
      const validPositions = [];
      for (const side of sides) {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (needRole && !getLiveRole(r, c, side, side ? virtualSelf : null)) continue;
            validPositions.push({ row: r, col: c, posIsSelf: side });
          }
        }
      }
      if (!validPositions.length) return null;

      // 专属法术A：万箭齐发(104201) —— 敌方全场打2，按敌方全部3行计算总击杀与压血收益
      if (bid === 104201) {
        const dmg = 2 + selfSpellPower;
        let killVal = 0, hitVal = 0, cnt = 0;
        for (let r = 0; r < rows; r++) {
          for (const er of getRowRoles(r, false, null).filter(isTargetable)) {
            cnt++;
            const dg = getDangerVal(er) + 1;
            hitVal += dg;
            if (Number(er.hp || 0) <= dmg) killVal += dg;
          }
        }
        if (killVal >= 3 || cnt >= 3) return { row: 1, col: 1, posIsSelf: false, exScore: killVal * 55 + hitVal * 15 };
        return null;
      }

      // 专属法术B：提振士气(103202) —— 目标+0/+1，若目标有护甲额外得霸体！强制优先贴护甲友军
      if (bid === 103202) {
        let best = null, bestSc = -1;
        for (const pos of validPositions) {
          if (!pos.posIsSelf) continue;
          const sr = getLiveRole(pos.row, pos.col, true, virtualSelf);
          if (!isTargetable(sr)) continue;
          const hasArmor = Number(sr.armor || (cfgTbl[sr.id] && cfgTbl[sr.id].armor) || 0) > 0;
          const sc = (hasArmor ? 220 : 0) + getDangerVal(sr) * 8 + Number(sr.atk || 0) * 6 + Number(sr.hp || 0) * 4;
          if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: hasArmor ? 160 : 25 }; }
        }
        return best;
      }

      // 专属法术C：连续攻击(104204) —— 给高攻/溢出伤害友军加连击1
      if (bid === 104204) {
        let best = null, bestSc = -1;
        for (const pos of validPositions) {
          if (!pos.posIsSelf) continue;
          const sr = getLiveRole(pos.row, pos.col, true, virtualSelf);
          if (!isTargetable(sr) || Number(sr.slow || 0) > 0) continue;
          const overBonus = Number(sr.overDamage || (cfgTbl[sr.id] && cfgTbl[sr.id].overDamage) || 0) > 0 ? 80 : 0;
          const sc = Number(sr.atk || 0) * 20 + overBonus + Number(sr.hp || 0) * 5;
          if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: Math.min(180, Math.round(sc * 0.6)) }; }
        }
        return best;
      }

      // 专属法术D：集结力量(104203) —— 全场友军+1/+1，己方人数多额外+1/+1
      if (bid === 104203) {
        if (curSelfCount < 2) return null;
        const outnumber = curSelfCount > totalEnemyCount;
        return { row: 1, col: 1, posIsSelf: true, exScore: curSelfCount * (outnumber ? 75 : 35) };
      }

      // 专属法术E：后备增援(404202) —— 抽2牌+船血+2，手牌>=9不爆牌
      if (bid === 404202) {
        if (hand.length >= 9) return null;
        const urgent = (selfHp <= 14 ? 90 : 0) + (hand.length <= 4 ? 70 : 0);
        return { row: 1, col: 1, posIsSelf: true, exScore: urgent };
      }

      // 7: aoeDamage（行 AOE 如炬石轰 404201：优先击杀最多 danger，其次打最高 danger 行，无合法目标不空放）
      if (strat === 7) {
        let baseDmg = bid === 404201 ? 3 : 0;
        try {
          const p = typeof bm.getBuffEffectParam === 'function' ? bm.getBuffEffectParam(card.id, 2) : null;
          if (Array.isArray(p) && p.length) baseDmg = Number(p[0]) || baseDmg;
        } catch (_) {}
        const dmg = baseDmg + selfSpellPower;
        let bestKill = null, bestKillSc = 0;
        let bestHit = null, bestHitSc = 0;
        for (const pos of validPositions) {
          if (pos.posIsSelf) continue;
          const eRoles = getRowRoles(pos.row, false, null).filter(isTargetable);
          if (!eRoles.length) continue;
          let killDanger = 0, hitDanger = 0;
          for (const er of eRoles) {
            const dg = getDangerVal(er) + 1;
            hitDanger += dg;
            if (dmg > 0 && Number(er.hp || 0) <= dmg) killDanger += dg;
          }
          if (killDanger > bestKillSc) { bestKillSc = killDanger; bestKill = { ...pos, exScore: killDanger * 60 + 80 }; }
          if (hitDanger > bestHitSc) { bestHitSc = hitDanger; bestHit = { ...pos, exScore: hitDanger * 20 - 40 }; }
        }
        return bestKill || (bestHitSc >= 3 ? bestHit : null);
      }

      // 9: singleDamage（单体伤害：优先斩杀 hp<=dmg 中 danger 最高的敌人）
      if (strat === 9) {
        let baseDmg = 0;
        try {
          const p = typeof bm.getBuffEffectParam === 'function' ? bm.getBuffEffectParam(card.id, 2) : null;
          if (Array.isArray(p) && p.length) baseDmg = Number(p[0]) || 0;
        } catch (_) {}
        const dmg = baseDmg + selfSpellPower;
        let bestKill = null, bestKillSc = -1;
        let bestHit = null, bestHitSc = -1;
        for (const pos of validPositions) {
          if (pos.posIsSelf) continue;
          const er = getLiveRole(pos.row, pos.col, false, null);
          if (!isTargetable(er)) continue;
          const dg = getDangerVal(er) + Number((cfgTbl[er.id] && cfgTbl[er.id].quality) || 0);
          if (dmg > 0 && Number(er.hp || 0) <= dmg && dg > bestKillSc) {
            bestKillSc = dg;
            bestKill = { ...pos, exScore: dg * 45 + 60 };
          }
          if (dg > bestHitSc) {
            bestHitSc = dg;
            bestHit = { ...pos, exScore: dg * 18 };
          }
        }
        return bestKill || bestHit;
      }

      // 6: silent / 11: defInvincibleBody（沉默/驱散：瞄准敌方最高 danger+quality 且无魔免目标）
      if (strat === 6 || strat === 11) {
        let best = null, bestSc = -1;
        for (const pos of validPositions) {
          if (pos.posIsSelf) continue;
          const er = getLiveRole(pos.row, pos.col, false, null);
          if (!isTargetable(er)) continue;
          if (strat === 11 && Number(er.invincibleBody || 0) > 0) continue;
          const dg = getDangerVal(er);
          const sc = dg * 2 + Number((cfgTbl[er.id] && cfgTbl[er.id].quality) || 0);
          if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: dg * 35 }; }
        }
        return best;
      }

      // 8: singleBuff（友军单体/群体增益：给场上或刚预摆的我方最强非魔免单位，没人时不空放）
      if (strat === 8) {
        let best = null, bestSc = -1;
        for (const pos of validPositions) {
          if (!pos.posIsSelf) continue;
          const sr = getLiveRole(pos.row, pos.col, true, virtualSelf);
          if (!isTargetable(sr)) continue;
          const canAtkBonus = Number(sr.slow || 0) > 0 ? 0 : 12;
          const sc = getDangerVal(sr) * 3 + Number(sr.atk || 0) * 2 + Number(sr.hp || 0) + canAtkBonus;
          if (sc > bestSc) { bestSc = sc; best = { ...pos, exScore: Math.min(180, sc * 5) }; }
        }
        if (best) return best;
        if (!needRole && curSelfCount >= 2) {
          return { row: 1, col: 1, posIsSelf: true, exScore: curSelfCount * 45 };
        }
        return null;
      }

      // 12: highCost（瞄准敌方最高费用非魔免单位）
      if (strat === 12) {
        let best = null, bestCost = -1;
        for (const pos of validPositions) {
          if (pos.posIsSelf) continue;
          const eRoles = getRowRoles(pos.row, false, null).filter((er) => isTargetable(er) && !(Number(er.invincibleBody || 0) > 0));
          for (const er of eRoles) {
            const ec = Number(er.cost || 0);
            if (ec > bestCost) { bestCost = ec; best = { row: er.row, col: er.col, posIsSelf: false, exScore: ec * 30 }; }
          }
        }
        return best;
      }

      // 其他法术（如 103201 援军召唤2步兵）
      if (needRole) return validPositions[0];
      return { row: Math.floor(rows / 2), col: Math.floor(cols / 2), posIsSelf: sides[0], exScore: bid === 103201 ? 35 : 0 };
    };

    let weiFallback="";
    if (weiActive(bm)) {
      try {
        return planWei({bm,combos,cfgTbl,predictedEnemyByRow,forecast,getRowRoles,
          selfSpellPower,selfHp,otherHp,selfCost,pickPositionForCard});
      } catch (err) { weiFallback='【V2 回退通用策略】'+String(err.message||err)+' '; log(weiFallback); }
    }
    const cardPlayOrderRank = (c) => {
      const bid = baseIdOf(c);
      if (bid === 108101 || bid === 208101 || bid === 308101) return 10; // 三阵营主公(刘备/孙权/曹操)最先下吃光环
      if (isBaGuaOpener(bid)) return 20; // 诸葛亮/周一仙先开八卦阵，再下姜维
      if (bid === 103201 || bid === 104305) return 30; // 援军/民兵统领先铺场凑人数优势
      const isMagic = typeof c.checkIsMagic === 'function' && c.checkIsMagic();
      if (!isMagic && bid !== 107109) return 40; // 普通武将（先于姜维和增益法术）
      if (bid === 107109) return 50; // 姜维在八卦阵之后入场
      if (bid === 104203) return 80; // 集结力量在铺场后施放
      return isMagic ? 70 : 45;
    };

    let bestRecords = [];
    let bestTotalScore = -1e12;

    for (const combo of combos) {
      // 按专属联动顺序排序（刘备 → 诸葛亮/周一仙 → 铺场/武将 → 姜维 → 增益/群体法术）
      const ordered = combo.slice().sort((a, b) => {
        const ra = cardPlayOrderRank(a), rb = cardPlayOrderRank(b);
        if (ra !== rb) return ra - rb;
        return Number(b.cost || 0) - Number(a.cost || 0);
      });
      // 三行真搜索：对首张非纯法术核心卡枚举 [null(默认最优), 0, 1, 2] 三个战线，用逐行交战模拟器挑净收益最高摆法
      const firstHeroIdx = ordered.findIndex((c) => !(typeof c.checkIsMagic === 'function' && c.checkIsMagic()));
      const rowTrials = firstHeroIdx >= 0 ? [null, 0, 1, 2] : [null];
      for (const trialRow of rowTrials) {
        const virtualSelf = new Map();
        const comboState = { openedBaGua: false };
        const recs = [];
        let score = 0;
        let costUsed = 0;

        for (let oi = 0; oi < ordered.length; oi++) {
          const card = ordered[oi];
          const pos = pickPositionForCard(card, virtualSelf, comboState, oi === firstHeroIdx ? trialRow : null);
          if (!pos) continue;
          const isMagic = typeof card.checkIsMagic === 'function' && card.checkIsMagic();
          const bid = baseIdOf(card);
          if (!isMagic) virtualSelf.set(pos.row + '_' + pos.col, card);
          if (isBaGuaOpener(bid)) comboState.openedBaGua = true;
          costUsed += Number(card.cost || 0);
          score += getUseScoreVal(card) + (Number(pos.exScore) || 0);
          recs.push({ uid: card.uid, row: pos.row, col: pos.col, isSelf: true, posIsSelf: pos.posIsSelf });
        }
        if (!recs.length) continue;

        const combatDelta = evalComboCombat(ordered, virtualSelf, comboState);
        // 压低静态 baseValue 权重，让真实逐行交战模拟(combatDelta)主导决策
        const totalScore = score * 0.4 + combatDelta + costUsed * 25;
        if (totalScore > bestTotalScore) {
          bestTotalScore = totalScore;
          bestRecords = recs;
          bestRecords._combatDelta = Math.round(combatDelta);
        }
      }
    }
    try {
      const langTbl = (w.GameGlobalYDXZ && w.GameGlobalYDXZ.Config && w.GameGlobalYDXZ.Config.KnightsLangConfig) || {};
      const cardNameOf = (cid) => {
        const nm = cfgTbl[cid] && cfgTbl[cid].name;
        const v = nm != null ? (langTbl[nm] != null ? langTbl[nm] : langTbl[String(nm)]) : null;
        return typeof v === 'string' ? v : (v && v.text) ? String(v.text) : String(cid);
      };
      const colTxt = (c) => (c === 0 ? '前' : c === 2 ? '后' : '中');
      const predList = [];
      for (let r = 0; r < rows; r++) {
        for (const pe of predictedEnemyByRow[r]) predList.push('行' + (r + 1) + colTxt(pe.col) + ':' + cardNameOf(pe.id));
      }
      const playList = bestRecords.map((rec) => {
        const c = hand.find((x) => x && x.uid === rec.uid);
        const side = rec.posIsSelf ? ('行' + (rec.row + 1) + colTxt(rec.col)) : ('敌行' + (rec.row + 1));
        return side + ':' + (c ? cardNameOf(c.id) : rec.uid);
      });
      const delta = Number(bestRecords._combatDelta || 0);
      const tag = delta >= 4000 ? '【斩杀】' : (predList.length ? '【P2解阵】' : '【P1战术】');
      bestRecords._planSummary = tag +
        (predList.length ? (' 预判敌[' + predList.join(', ') + '] →') : '') +
        ' 我方[' + (playList.length ? playList.join(', ') : '留牌') + ']' +
        '（模拟评 ' + (delta >= 0 ? '+' : '') + delta + '）';
    } catch (_) {}
    if (weiFallback) bestRecords._planSummary=weiFallback+(bestRecords._planSummary||'空过');
    return bestRecords;
  }

  function patchCardWarObjPoolGuard() {
    try {
      const EM = w.CardWarBattleEntityManager;
      const proto = EM && EM.prototype;
      if (!proto || typeof proto.addObjPoolNode !== 'function' || proto.__ydObjPoolGuarded) return;
      const raw = proto.addObjPoolNode;
      proto.addObjPoolNode = function (node) {
        const bm = w.CardWarBattleManager && typeof w.CardWarBattleManager.ins === 'function' ? w.CardWarBattleManager.ins() : null;
        if (!bm || !bm.panel || !bm.panel.objPoolGr) {
          try { if (node && typeof node.removeFromParent === 'function') node.removeFromParent(); } catch (_) {}
          return;
        }
        return raw.call(this, node);
      };
      proto.__ydObjPoolGuarded = true;
    } catch (_) {}
  }

  async function tickCardWar(g, token) {
    const model = g.CardWarModel;
    if (!model) throw Error('未读取到群雄天梯模块');
    patchCardWarObjPoolGuard();
    exportShuCardWarCatalog(g);

    // 1. 起手换牌弹窗：按蜀国费用曲线智能换牌，立刻确认
    const handPop = findView('CardWarBattleChangeHandCardPanel');
    if (handPop) {
      try {
        const bmHand = w.CardWarBattleManager && typeof w.CardWarBattleManager.ins === 'function' ? w.CardWarBattleManager.ins() : null;
        let firstCards = null;
        if (bmHand && typeof bmHand.getFirsthHandCardDataList === 'function') {
          firstCards = bmHand.getFirsthHandCardDataList(true);
        }
        if ((!Array.isArray(firstCards) || !firstCards.length) && handPop.list && handPop.list.dataProvider && Array.isArray(handPop.list.dataProvider.source)) {
          firstCards = handPop.list.dataProvider.source.map((x) => x && x.cardData).filter(Boolean);
        }
        if ((!Array.isArray(firstCards) || !firstCards.length) && Array.isArray(handPop._cardList)) {
          firstCards = handPop._cardList;
        }
        const pickedIdx = Array.isArray(firstCards) && firstCards.length ? chooseCardWarMulliganIndices(firstCards,bmHand) : [];
        const pickedDesc = pickedIdx.length
          ? pickedIdx.map((i) => firstCards[i] ? (firstCards[i].cost + '费') : ('#' + i)).join('、')
          : '保留全手';
        if (Array.isArray(handPop._changeIdxList)) {
          handPop._changeIdxList.length = 0;
          for (const idx of pickedIdx) handPop._changeIdxList.push(idx);
        }
        if (bmHand && typeof bmHand.changeFirstHandCardData === 'function') {
          bmHand.changeFirstHandCardData(pickedIdx, true);
          if (typeof handPop.CloseSelf === 'function') handPop.CloseSelf();
          else if (handPop.confirmBtn) tapBtn(handPop.confirmBtn);
        } else if (handPop.confirmBtn) {
          tapBtn(handPop.confirmBtn);
        } else if (typeof handPop.onConfirmClick === 'function') {
          handPop.onConfirmClick();
        } else if (typeof handPop.CloseSelf === 'function') {
          handPop.CloseSelf();
        }
        log('群雄天梯：已完成蜀国智能起手换牌（换 ' + pickedIdx.length + ' 张：' + pickedDesc + '）');
      } catch (_) {}
      await sleep(500);
      return;
    }

    // 2. 结算弹窗自动关闭并记录胜负（含对手名与双方血量）
    const resPop = findView(['CardWarBattleResultPanel', 'CardWarResultPanel', 'CardWarSettlePanel', 'CardWarSettlementPanel']);
    if (resPop) {
      const bmSettle = w.CardWarBattleManager && typeof w.CardWarBattleManager.ins === 'function' ? w.CardWarBattleManager.ins() : null;
      recordCardWarSettlement(bmSettle, resPop, g);
      if (resPop.confirmBtn) tapBtn(resPop.confirmBtn);
      else if (typeof resPop.CloseSelf === 'function') resPop.CloseSelf();
      log('群雄天梯：已关闭结算页');
      await sleep(600);
      return;
    }

    // 3. 战斗进行中
    const battlePanel = findView('CardWarBattleMainPanel');
    const bm = w.CardWarBattleManager && typeof w.CardWarBattleManager.ins === 'function' ? w.CardWarBattleManager.ins() : null;
    const ai = w.CardWarBattleAIManager && typeof w.CardWarBattleAIManager.ins === 'function' ? w.CardWarBattleAIManager.ins() : null;
    if (battlePanel && bm) {
      snapshotCardWarBattle(g, bm);
      if (bm._phase === 99) {
        recordCardWarSettlement(bm, null, g);
        if (typeof battlePanel.CloseSelf === 'function') battlePanel.CloseSelf();
        await sleep(500);
        return;
      }
      // 自动切到最高 3 倍速
      try {
        if (Number(bm.gameShowSpeed || 1) < 3) {
          bm.gameShowSpeed = 3;
          if (typeof battlePanel.updateSpeedBtn === 'function') battlePanel.updateSpeedBtn();
        }
      } catch (_) {}
      if (battlePanel.readyBtn && battlePanel.readyBtn.visible && battlePanel.readyBtn.enabled !== false && Date.now() - state.lastActionAt > 450) {
        state.lastActionAt = Date.now();
        let playedCount = 0;
        let planSummary = '',estimate;
        try {
          if (typeof bm.addReadyRecordData === 'function') {
            const records = planSelfCardWarRecords(bm, ai);
            estimate=records._estimate;
            planSummary = (records && records._planSummary) || '';
            for (const rec of records) {
              bm.addReadyRecordData(rec, true);
              playedCount++;
            }
          }
        } catch (err) { planSummary='出牌异常：'+String(err.message||err); }
        beginProbe(bm,null,null);
        if (pendingProbe && pendingProbe.turn===Number(bm.turnCount)) {
          pendingProbe.plan=planSummary; pendingProbe.estimate=estimate;
          pendingProbe.strategy=planSummary.startsWith('【V2 回退')?'fallback':planSummary.startsWith('魏国 V2')?'V2':'general';
        }
        if (playedCount > 0 || planSummary) {
          log('群雄天梯第 ' + (bm.turnCount || 1) + ' 回合：' + (planSummary || ('自动上阵/施法 ' + playedCount + ' 张牌')));
          if (playedCount > 0) await sleep(260);
        }
        tapBtn(battlePanel.readyBtn);
        state.action = '群雄天梯：第 ' + (bm.turnCount || 1) + ' 回合出牌完毕，开始交锋｜' + cwStatsSummary();
        renderStatus();
        await sleep(350);
        return;
      }
      state.action = '群雄天梯战斗中（第 ' + (bm.turnCount || 1) + ' 回合 · ' + (CARDWAR_CAMPS[Number(cfg.cwCampId)] || '蜀国') + '）｜' + cwStatsSummary();
      renderStatus();
      return;
    }

    // 4. 战斗外：等待匹配动画或通过官方 CardWarMatchingPanel 发起匹配（不能裸发 sendBattleStart，否则无监听只扣票不进局）
    if (findView(['CardWarMatchingPanel', 'CardWarMatchedPanel']) || model._isFight) {
      state.action = '群雄天梯匹配/进场中…';
      renderStatus();
      return;
    }
    const multi = typeof model.multipleChallengeData === 'function' ? model.multipleChallengeData() : null;
    if (multi && typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
      if (!cfg.cwBuyTickets) {
        stop('群雄天梯：挑战券不足，已停止');
        return;
      }
      const bought = await buyModeTickets10(g, '群雄天梯', multi, token);
      if (!bought) return;
      if (typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
        stop('群雄天梯：购券后仍不足，已停止');
        return;
      }
    }
    state.stats.games++;
    const mult = (multi && Number(multi.multiple)) || 1;
    matchPoint=model.point;
    const picked = resolveCardWarLineupIndex(g, model);
    const lineupIdx = picked.lineupIdx;
    if (cfg.cwAutoDeck !== false) {
      ensureAutoShuDeckApplied(g, model, lineupIdx, false, picked.camp);
    }
    log('群雄天梯第 ' + state.stats.games + ' 场：打开官方匹配界面（' + (CARDWAR_CAMPS[picked.camp] || '蜀国') + '卡组 #' + lineupIdx + '，倍率 ' + mult + '）');
    try {
      if (w.CardWarBattleManager && typeof w.CardWarBattleManager.ins === 'function') w.CardWarBattleManager.ins()._battleType = 2; // 2 = 天梯排位（battleType 为只读 getter）
      let matchView = null;
      if (w.ViewManager && w.CardWarMatchingPanel) {
        matchView = w.ViewManager.ins().open(w.CardWarMatchingPanel, lineupIdx);
      } else {
        model.sendBattleStart(lineupIdx, mult);
      }
      // 修复游戏自身面板复用 bug：第 2 场起 _isFisrtMatch 会残留为 false 导致卡在匹配中
      if (matchView) {
        matchView._isFisrtMatch = true;
        if (matchView.cancelBtn) matchView.cancelBtn.visible = true;
      }
    } catch (e) {
      throw Error('群雄天梯发起匹配失败：' + (e && e.message || e));
    }
    await sleep(1800);
  }

  // ==================== 5. 异界争锋 (AutoChessModel · 可配置4刺客2斗士 + 前期打工) ====================
  function resolveAutoChessCustomLineup() {
    const targetNames = parseNameList(cfg.acTargetCards);
    const coreNames = parseNameList(cfg.acCoreCards);
    if (!targetNames.length) return null;
    try {
      const cfgMgr = (w.AutoChessConfigMgr && typeof w.AutoChessConfigMgr.ins === 'function' && w.AutoChessConfigMgr.ins()) ||
        (w.GameGlobalYDXZ && w.GameGlobalYDXZ.Config);
      const cardTable = cfgMgr && (cfgMgr.AutoChessCardConfig || cfgMgr.AutoChessChessConfig);
      if (!cardTable) return null;
      const cards = [];
      const cores = [];
      const matchedNames = [];
      for (const idKey in cardTable) {
        const c = cardTable[idKey];
        if (!c) continue;
        const name = langText(c.name || c.nameId || c.heroName);
        if (!name) continue;
        if (targetNames.some((tn) => name === tn || name.includes(tn))) {
          cards.push(Number(c.id || idKey));
          matchedNames.push(name);
          if (coreNames.some((cn) => name === cn || name.includes(cn))) {
            cores.push(Number(c.id || idKey));
          }
        }
      }
      if (cards.length > 0) {
        return {
          id: 9999,
          cards,
          cores: cores.length ? cores : cards.slice(0, 3),
          matchedNames
        };
      }
    } catch (_) {}
    return null;
  }

  // 智能部署只评估自己场上、候补区和商店明牌。重复角色只计算一次羁绊。
  function acPlan(player, bonds, round, opponents) {
    const rows = (cards, putType) => Object.entries(cards || {}).filter(([,c])=>c?.config)
      .map(([i,c])=>({c,id:Number(c.config.id),putType,putIndex:Number(i)}));
    const field=rows(player.mapCards,2), bench=rows(player.boardCards,1), owned=field.concat(bench);
    const limit=Number(player.cardLimit), mana=Number(player.costCount);
    if(!(limit>0) || !Number.isFinite(mana))return null;
    const counts=new Map();
    for(const p of opponents||[])if(p && p!==player && !p.isDead){
      for(const v of rows(p.mapCards,2).concat(rows(p.boardCards,1)))
        counts.set(v.id,(counts.get(v.id)||0)+2**Math.max(0,(v.c.star||1)-1));
    }
    function power(row){
      const c=row.c, level=player.getCardLevel?.(row.id)||c.level||1;
      const base=Number(c.config.baseScore?.[level-1])||Number(c.config.baseScore?.[0])||0;
      return (base||Math.max(1,Number(c.cost)||1))*2**Math.max(0,(c.star||1)-1);
    }
    const unit=field.length?field.reduce((n,v)=>n+power(v),0)/field.length:1;
    function score(team){
      let value=0;const distinct=new Set(),links=new Map();
      for(const v of team){
        value+=power(v)/unit;
        if(distinct.has(v.id))continue;
        distinct.add(v.id);
        for(const id of v.c.config.bond||[])links.set(+id,(links.get(+id)||0)+1);
      }
      for(const [id,n] of links){
        const b=bonds[id];if(!b)continue;
        const tier=b.seniorCount>0&&n>=b.seniorCount?2:b.juniorCount>0&&n>=b.juniorCount?1:0;
        if(tier)value+=(tier===2?0.58:0.30)*n*(id===101?1.1:1);
        else if(n+1===Number(b.juniorCount))value+=0.04;
      }
      return value;
    }
    const current=score(field);
    // 枚举候补与场上的组合，能识别同时换两张才能成型的阵容。
    function bestTeam(pool){
      const size=Math.min(limit,pool.length);
      let best=-Infinity,team=[];const picked=[];
      function visit(start){
        if(picked.length===size){
          const points=score(picked);
          if(points>best+1e-6){best=points;team=picked.slice();}
          return;
        }
        for(let i=start;i<=pool.length-size+picked.length;i++){
          picked.push(pool[i]);visit(i+1);picked.pop();
        }
      }
      visit(0);return {team,best};
    }
    const chosen=bestTeam(owned);
    const incoming=chosen.team.find(v=>v.putType===1);
    if(incoming && (field.length<limit || chosen.best>current+0.03)){
      const out=field.find(v=>!chosen.team.includes(v));
      return {kind:out?'swap':'move',card:incoming,out};
    }
    const shop=rows(player.handCards,0);
    let pick=null,priority=-Infinity;
    for(const card of shop){
      const price=Number(card.c.cost);
      if(!Number.isFinite(price)||price>mana||price<0)continue;
      const same=owned.filter(v=>v.id===card.id);
      const merge=same.some(v=>v.c.star===card.c.star && v.c.star<4);
      const gain=bestTeam([...owned,card]).best-current;
      const fit=field.some(v=>(v.c.config.bond||[]).some(b=>card.c.config.bond?.includes(b)));
      const assassin=card.c.config.bond?.some(b=>+b===101);
      const blocked=(counts.get(card.id)||0)>=2;
      const danger=player.maxHp>0 && player.Hp/player.maxHp<=0.35;
      const reserve=!blocked && !danger && (same.length>0 || (fit && bench.length<2 && price<=2));
      if(!merge && field.length>=limit && gain<0.05 && !reserve)continue;
      const weight=(merge?(field.some(f=>f.id===card.id)?2.2:0.6):0)+gain+(assassin?0.07:0)+(fit?0.08:0)-price*0.055-
        (blocked&&!merge&&gain<0.1?0.3:0)+(round<=3 && price<=2?0.12:0);
      if(weight>priority){priority=weight;pick={kind:'buy',card,merge};}
    }
    // 商店只在购买后换牌。场满且缺少提升时，保留至少两点法力，用低费牌换一批来牌。
    if(!pick && mana>=3 && field.length>=limit){
      const cheap=shop.filter(v=>v.c.cost>0&&v.c.cost<=Math.min(2,mana-2))
        .sort((a,b)=>a.c.cost-b.c.cost)[0];
      if(cheap)pick={kind:'buy',card:cheap};
    }
    const full=bench.length>0&&player.getDefaultBoardCardPutDownIndex?.()===-1;
    if(pick && (!full||pick.merge||field.length<limit))return pick;
    if(full){
      // 仅腾出一个候补位，保留高星、对子及仍可能上场的候选。
      const spare=bench.filter(v=>v.c.star===1&&!field.some(f=>f.id===v.id)&&v.id!==pick?.card.id&&
        (owned.filter(o=>o.id===v.id).length===1))
        .sort((a,b)=>power(a)-power(b));
      if(spare.length && (pick||Object.keys(player.rewards||{}).length))return {kind:'sell',card:spare[0]};
    }
    return null;
  }

  function acDeploy(bp,cm,p,idx,round,g){
    if(cm.state!==1||cm.isPaused||bp._hasSettleGame||bp._nowPlayerIndex!==idx||p.isDead)return '等待部署';
    const rewards=Object.keys(p.rewards||{}).sort((a,b)=>Number(p.rewards[b].type===1)-Number(p.rewards[a].type===1));
    for(const k of rewards){
      if(cm.checkCanClaimReward(idx,+k)){bp._checkTouchReward(+k);return '领取回合奖励';}
    }
    const action=acPlan(p,g.Config?.AutoChessBondConfig||w.GlobalConfig?.ins?.()?.AutoChessBondConfig||{},round,Object.values(cm.players||cm._players||{}));
    if(!action){
      for(const [key,c] of Object.entries(p.mapCards)){
        const preferred=c?.config?.location;
        const hex=w.HexCoordSystem;
        if(!preferred?.length||!hex?.MAX_COLS)continue;
        const row=i=>Math.floor((i-hex.SELF_INDEX_BEGIN)/hex.MAX_COLS)+1;
        if(preferred.includes(row(+key)))continue;
        const pos=p.getLocationMapCardPutDownIndex(c);
        if(pos<0||p.mapCards[pos]||!preferred.includes(row(pos)))continue;
        const from={putType:2,putIndex:+key},to={putType:2,putIndex:pos};
        bp.uiModelLayer.moveCardEntity(from,to);
        cm.moveCardEntity(idx,from,to);
        return '调整站位';
      }
      return '阵容就绪';
    }
    const {kind,card,out}=action;
    const label=langText(card.c.config.name)||'#'+card.id;
    const from={putType:card.putType,putIndex:card.putIndex};
    if(kind==='buy'){
      if(!bp._autoChessCardCell?.[card.putIndex]?.data||p.handCards[card.putIndex]!==card.c)return '等待商店同步';
      bp._onCardCellClick(card.putIndex);
      return (action.merge?'合成 ':'招募 ')+label;
    }
    if(kind==='sell'){bp._sallCard(from);return '出售候补 '+label;}
    const pos=out?out.putIndex:p.getLocationMapCardPutDownIndex(card.c);
    if(!(pos>=0))return '等待上阵位置';
    const to={putType:2,putIndex:pos};
    const method=out?'exchangeCardEntity':'moveCardEntity';
    bp.uiModelLayer[method](from,to);
    cm[method](idx,from,to);
    bp._updateLimitLabel();bp._updateFetterInfo();
    return (out?'换阵 ':'上阵 ')+label;
  }

  function acRecord(g,settle,model){
    const result=settle.playerList?.dataProvider?.source;
    const actor=g.actorModel?.actorID;
    const rank=Number(result?.find?.(v=>actor!=null&&String(v.head?.dbid)===String(actor))?.rank);
    if(!(rank>=1&&rank<=4))return '';
    const now=model.getScore?.(),delta=Number.isFinite(now)&&Number.isFinite(state.acScore)?now-state.acScore:null;
    const key='yd_ac_rank_'+actor;
    let stats;
    try{stats=JSON.parse(w.localStorage.getItem(key));}catch(_){}
    if(!Array.isArray(stats?.ranks))stats={ranks:[0,0,0,0]};
    stats.ranks[rank-1]++;
    const n=stats.ranks.reduce((a,b)=>a+b,0);
    const msg='第'+rank+'名 · '+(delta==null?'积分待同步':(delta>=0?'+':'')+delta+'分')+' · 累计'+n+'局，前二率'+Math.round((stats.ranks[0]+stats.ranks[1])*100/n)+'%';
    try{w.localStorage.setItem(key,JSON.stringify(stats));}catch(_){}
    state.acSummary=msg;
    return msg;
  }

  async function tickAutoChess(g, token) {
    const model = w.AutoChessModel && typeof w.AutoChessModel.ins === 'function' ? w.AutoChessModel.ins() : null;
    if (!model) throw Error('未读取到异界争锋模块，请先打开一次异界争锋');

    // 1. 结算页自动关闭
    const settle = findView('AutoChessSettlePanel');
    if (settle) {
      if(state.acSettled===settle)return;
      const summary=acRecord(g,settle,model);
      state.acSettled=settle;
      state.acAI = null;
      state.acSessionRef = null;
      state.acLineupApplied = false;
      if(typeof settle.onLeaveBtnClick==='function')settle.onLeaveBtnClick();
      else if (settle.confirmBtn) tapBtn(settle.confirmBtn);
      else if (settle.closeBtn) tapBtn(settle.closeBtn);
      else if (typeof settle.CloseSelf === 'function') settle.CloseSelf();
      state.acScore=null;state.acMatchingAt=0;
      log('异界争锋：'+(summary||'已结算，排名未读取')+'，准备下一场');
      await sleep(800);
      return;
    }

    // 2. 战斗内：挂载官方 ProMax AI + 注入用户配置阵容（默认 4刺客2斗士），前期打工过渡
    const bp = findView('AutoChessBattlePanel');
    if (bp) {
      const cm = bp._AutoChessCardManager;
      const selfIdx = (w.AutoChessCardConst && w.AutoChessCardConst.SelfIndex != null) ? w.AutoChessCardConst.SelfIndex : 0;
      // 关键修复：AutoChessCardManager 上玩家表叫 _players（不是 players），回合数叫 _roundIndex（不是 round）！
      const playersMap = cm && (cm._players || cm.players);
      const selfPlayer = playersMap && playersMap[selfIdx];
      if (cm && selfPlayer) {
        if (state.acSessionRef !== cm) {
          state.acSessionRef = cm;
          state.acSettled=null;state.acMatchingAt=0;
          state.stats.games++;
          if(state.acScore==null)state.acScore=model.getScore?.();
          state.acLineupApplied = false;
          state.acAI = !cfg.acSmart && w.AutoChessCardPlayerAIProMax ? new w.AutoChessCardPlayerAIProMax(selfPlayer) : null;
          if (state.acAI) log('异界争锋：已接入 ProMax AI（前期打工 → 目标：' + (cfg.acUseCustomLineup ? parseNameList(cfg.acTargetCards).join('/') : '官方自适应') + '）');
        }

        // 在过渡回合到来时（默认第6回合，支持自定义）锁定目标 4刺客2斗士 阵容
        const curRound = Number(cm._roundIndex != null ? cm._roundIndex : cm.round) || 1;
        if(cfg.acSmart){
          const phase=cm.state===1?acDeploy(bp,cm,selfPlayer,selfIdx,curRound,g):cm.state===3?'对战中':'回合切换中';
          state.action='异界争锋 · 第'+curRound+'回合 · 法力'+selfPlayer.costCount+' · '+phase;
          return;
        }
        const pivotRound = Math.max(1, Number(cfg.acPivotRound) || 6);
        if (state.acAI && cfg.acUseCustomLineup && curRound >= pivotRound && !state.acLineupApplied) {
          const custom = resolveAutoChessCustomLineup();
          if (custom) {
            state.acAI._finalLineup = { id: custom.id, cards: custom.cards, cores: custom.cores };
            state.acAI._candidateLineups = [state.acAI._finalLineup];
            state.acLineupApplied = true;
            log('异界争锋第 ' + curRound + ' 回合：已锁定目标阵容 [' + custom.matchedNames.join(' / ') + ']');
          }
        }

        if (cm.state===1 && !cm.isPaused && Date.now() - state.lastActionAt > 250) {
          state.lastActionAt = Date.now();
          if (state.acAI && typeof state.acAI.decideAction === 'function') {
            try {
              // 关键修复：官方 decideAction 入参必须是 { round, level, cardManager }！
              const ctx = { round: curRound, level: 1, cardManager: cm };
              if (cfg.acUseCustomLineup && state.acLineupApplied && curRound < 6 && typeof state.acAI._runProMaxPhase === 'function') {
                const act = state.acAI._runProMaxPhase(ctx);
                if (!act) state.acAI._doneForRound = true;
                else if (typeof bp.doPlayerAction === 'function') bp.doPlayerAction(act);
                else if (w.AutoChessEventMgr && w.AutoChessEventMgr.ins) w.AutoChessEventMgr.ins().dispatch(304, act);
              } else {
                state.acAI.decideAction(ctx);
              }
            } catch (_) {}
            if (state.acAI._doneForRound) {
              if (bp.readyBtn && bp.readyBtn.visible && bp.readyBtn.enabled !== false) {
                tapBtn(bp.readyBtn);
              } else if (typeof bp.onReadyBtnClick === 'function') {
                try { bp.onReadyBtnClick(); } catch (_) {}
              }
            }
          }
          state.action = '异界争锋第 ' + curRound + ' 回合（金币 ' + (Number(selfPlayer.costCount) || 0) + '）：' + (curRound < pivotRound ? '前期打工保血' : '凑目标阵容中（' + (cfg.acUseCustomLineup ? '4刺2斗/自定义' : '自适应') + '）');
          renderStatus();
          return;
        }
        state.action = '异界争锋第 ' + curRound + ' 回合对战观战中…';
        renderStatus();
        return;
      }
      state.action = '异界争锋载入中…';
      renderStatus();
      return;
    }

    // 3. 匹配中等待
    if (findView('AutoChessMatchPanel') || model._isRankFight) {
      state.action = '异界争锋4人随机匹配中…';
      renderStatus();
      return;
    }

    // 4. 战斗外：打开入口或点击排位匹配
    if(cfg.maxGames>0 && state.stats.games>=Number(cfg.maxGames))return stop('异界争锋已完成设定场次');
    const ent = findView('AutoChessEntrancePanel');
    if (ent) {
      if(model.info?.practiceCompleted===false)return stop('异界争锋：请先完成游戏要求的练习赛');
      if(model.canStartRankMatch && !model.canStartRankMatch())return stop('异界争锋：当前不在排位开放时间');
      if(state.acMatchingAt && Date.now()-state.acMatchingAt<10000)return;
      const tickets = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(10500008)) || 0;
      if (tickets <= Math.max(0, Number(cfg.keepTickets) || 0)) {
        stop('异界争锋：排位入场券已达保留下限（剩余 ' + tickets + ' 张），停止');
        return;
      }
      state.acMatchingAt=Date.now();state.acScore=model.getScore?.();
      log('异界争锋第 ' + (state.stats.games+1) + ' 场：发起4人随机匹配（剩余券 ' + tickets + '）');
      if (typeof ent.onRankModeBtnClick === 'function') ent.onRankModeBtnClick();
      else if (ent.rankModeBtn) tapBtn(ent.rankModeBtn);
      await sleep(1500);
      return;
    }

    if (w.ViewManager && w.AutoChessEntrancePanel) {
      w.ViewManager.ins().open(w.AutoChessEntrancePanel);
      await sleep(800);
    } else {
      throw Error('请先打开异界争锋主界面');
    }
  }

  // ==================== 主循环调度 ====================
  async function tick(token) {
    if (!alive(token)) return;
    state.busy = true;
    try {
      const host = w.__YD_ARENA_PVP_HOST__;
      if (host && typeof host.canRun === 'function' && !host.canRun()) throw Error('角斗场全自动已停止或区服切换');

      // 夜间全自动守护（5大模式通用）：实时分析在线/断网状态 + 到点安全重启（绝不强行打断正在进行中的对局）
      if (cfg.mnOvernightGuard) {
        const net = getGameNetStatus();
        if (!net.online) {
          if (!state.disconnectSince) {
            state.disconnectSince = Date.now();
            log('夜间守护：检测到掉线/断网（' + net.reason + '），开始计时等待恢复…');
          }
          const downSec = Math.floor((Date.now() - state.disconnectSince) / 1000);
          const limitSec = Math.max(10, Number(cfg.mnDisconnectSec) || 25);
          state.action = '⚠️ 检测到掉线(' + net.reason + ') · 已断 ' + downSec + '/' + limitSec + '秒';
          renderStatus();
          if (downSec >= limitSec) {
            triggerAutoReload('断网/掉线超过 ' + limitSec + ' 秒（' + net.reason + '）');
          }
          return;
        } else if (state.disconnectSince > 0) {
          log('夜间守护：网络连接已恢复正常，继续挂机');
          state.disconnectSince = 0;
        }
        const g0 = w.GameGlobalYDXZ;
        const inAnyBattle = !!state.csPending || !!findView(['CardWarBattleMainPanel', 'AutoChessBattlePanel', 'DefenceTowerBattleLayer', 'MinionBattlePanel']) || !!(g0 && g0.CkFightingModel && g0.CkFightingModel.isInFight);
        const restartMin = Math.max(0, Number(cfg.mnRestartMinutes) || 0);
        if (state.pendingSafeRestart && !inAnyBattle) {
          triggerAutoReload('本局已结束，执行到点安全重启');
          return;
        }
        if (restartMin > 0 && state.startedAt > 0 && (Date.now() - state.startedAt) >= restartMin * 60000) {
          if (inAnyBattle) {
            if (!state.pendingSafeRestart) {
              state.pendingSafeRestart = true;
              log('夜间守护：已连续挂机 ' + restartMin + ' 分钟，当前正在对局中，将在本局结束后安全重启');
            }
          } else {
            triggerAutoReload('已连续挂机满 ' + restartMin + ' 分钟，执行定时安全重启');
            return;
          }
        }
      }

      const g = w.GameGlobalYDXZ;
      if (!g) throw Error('游戏尚未就绪');

      if (state.mode !== 'autoChess' && state.mode !== 'crossSports' && state.mode !== 'minionTower' && cfg.maxGames > 0 && state.stats.games >= Number(cfg.maxGames)) {
        const inBattle = findView(['CardWarBattleMainPanel', 'AutoChessBattlePanel', 'DefenceTowerBattleLayer', 'MinionBattlePanel']) || (g.CkFightingModel && g.CkFightingModel.isInFight);
        if (!inBattle) {
          stop('已达到设定场次上限（' + cfg.maxGames + ' 场），自动停止');
          return;
        }
      }

      if (state.mode === 'crossSports') await tickCrossSports(g, token);
      else if (state.mode === 'cardWar') await tickCardWar(g, token);
      else if (state.mode === 'autoChess') await tickAutoChess(g, token);
      else if (state.mode === 'defenceTower') await tickDefenceTower(g, token);
      else if (state.mode === 'minionTower') await tickMinionTower(g, token);
    } catch (e) {
      stop('停止：' + (e && e.message || String(e)));
      return;
    } finally {
      state.busy = false;
      renderStatus();
      if (alive(token)) state.timer = setTimeout(() => tick(token), state.mode === 'minionTower' ? 180 : 350);
    }
  }

  function startMode(modeKey) {
    if (state.running || state.busy) { log('请先停止当前运行中的模式'); return; }
    if (!MODE_META[modeKey]) return;
    state.csPending = null;
    state.csClosed = null;
    state.mode = modeKey;
    state.running = true;
    state.stats = { games: 0, wins: 0, fails: 0, refreshes: 0 };
    state.acAI = null;
    state.acSessionRef = null;
    state.acLineupApplied = false;
    state.acMatchingAt=0;state.acSettled=null;state.acScore=null;state.acSummary='';
    state.mnSessionRef = null;
    state.mnAwaiting = 0;
    state.mnRabbitOpened = false;
    state.dtRefreshCount = 0;
    state.dtLastCardSig = '';
    state.startedAt = Date.now();
    state.disconnectSince = 0;
    state.pendingSafeRestart = false;
    state.reloading = false;
    if (cfg.mnOvernightGuard) {
      saveResumeFlag(modeKey, '挂机中');
    } else {
      clearResumeFlag();
    }
    const tok = ++state.token;
    log('启动「' + MODE_META[modeKey].name + '」全自动（上限 ' + (cfg.maxGames > 0 ? cfg.maxGames + ' 场' : '不限') + (cfg.mnOvernightGuard ? ' · 夜间守护已开启' : '') + '）');
    tick(tok);
  }

  function stop(reason, preserveResume) {
    stopObservation(); matchPoint=undefined;
    finishProbe(null,"已停止");
    state.running = false;
    state.token++;
    clearTimeout(state.timer);
    state.timer = null;
    if (!preserveResume) clearResumeFlag();
    log(reason || '已停止角斗场全自动');
  }

  function renderStatus() {
    const host = w.__YD_ARENA_PVP_HOST__;
    if (host && typeof host.onStatus === 'function') host.onStatus({ running: state.running, mode: state.mode, action: state.action });
    if (!state.panel) return;
    const st = state.panel.querySelector('[data-ap-status]');
    const lg = state.panel.querySelector('[data-ap-logs]');
    const bStart = state.panel.querySelector('[data-ap-start]');
    const mnStatsEl = state.panel.querySelector('[data-mn-stats]');
    const cwStatsEl = state.panel.querySelector('[data-cw-stats]');
    const cwRecentEl = state.panel.querySelector('[data-cw-recent]');
    if (st) st.textContent = (state.running ? '运行中 [' + (MODE_META[state.mode] ? MODE_META[state.mode].name : '') + '] · ' : '已停止 · ') + state.action;
    const acStatsEl=state.panel.querySelector('[data-ac-stats]');
    if(acStatsEl)acStatsEl.textContent=state.acSummary||'结算后显示名次、积分变化和本角色累计前二率';
    if (mnStatsEl) mnStatsEl.textContent = fmtMnStatsLine();
    if (cwStatsEl) cwStatsEl.textContent = '累计战绩：' + cwStatsSummary();
    if (cwRecentEl) cwRecentEl.textContent = cwRecentText();
    if (lg) { lg.textContent = state.logs.slice(-50).join('\n'); lg.scrollTop = lg.scrollHeight; }
    if (bStart) bStart.disabled = state.running || state.busy;
  }

  function openPanel(defaultTab) {
    if (defaultTab && MODE_META[defaultTab]) { cfg.activeTab = defaultTab; saveCfg(); }
    if (state.panel) {
      state.panel.style.display = 'block';
      if (typeof w._ydArenaRenderTab === 'function') w._ydArenaRenderTab();
      renderStatus();
      return;
    }
    const panel = w.document.createElement('section');
    state.panel = panel;
    panel.id = 'yd_arena_pvp_panel';
    panel.style.cssText = 'position:fixed;right:18px;top:30px;width:min(560px,95vw);max-height:92vh;overflow:auto;z-index:2147483002;background:#121b22;color:#e5eef5;border:1px solid #7aa6c4;border-radius:14px;padding:14px;box-shadow:0 14px 48px #000b;font:13px/1.5 system-ui;box-sizing:border-box';
    panel.innerHTML =
      '<div data-ap-drag style="display:flex;justify-content:space-between;align-items:center;cursor:move;margin-bottom:8px">' +
        '<b style="font-size:16px;color:#ffd98a">角斗场 5大PK全自动 · 阵容战术版</b>' +
        '<button data-ap-hide type="button" style="padding:4px 10px;border:1px solid #5c7b91;border-radius:6px;background:#1c303d;color:#dcecf7;cursor:pointer">收起</button>' +
      '</div>' +
      '<div data-ap-tabs style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"></div>' +
      '<div data-ap-status style="padding:8px 10px;border-radius:8px;background:#1a2b36;color:#ffe6a8;margin-bottom:10px">未启动</div>' +
      '<div data-ap-body style="padding:10px;border:1px solid #2b4252;border-radius:10px;background:#0e171d;margin-bottom:10px"></div>' +
      '<div style="display:flex;gap:8px;margin-bottom:10px">' +
        '<button data-ap-start type="button" style="flex:1;padding:9px;border:1px solid #7fe0b2;border-radius:8px;background:#1d593b;color:#fff;font-weight:bold;cursor:pointer">启动当前模式全自动</button>' +
        '<button data-ap-stop type="button" style="padding:9px 16px;border:1px solid #e0827a;border-radius:8px;background:#6b2924;color:#ffeceb;font-weight:bold;cursor:pointer">停止</button>' +
      '</div>' +
      '<pre data-ap-logs style="margin:0;padding:8px;height:150px;overflow:auto;background:#080e12;border:1px solid #223542;border-radius:8px;font:11px/1.55 monospace;color:#b7d3e3;white-space:pre-wrap"></pre>';
    w.document.body.appendChild(panel);

    const tabsEl = panel.querySelector('[data-ap-tabs]');
    const bodyEl = panel.querySelector('[data-ap-body]');

    function renderTab() {
      const cur = cfg.activeTab || 'defenceTower';
      tabsEl.innerHTML = Object.keys(MODE_META).map((k) => {
        const m = MODE_META[k], active = k === cur;
        return '<button type="button" data-tab="' + k + '" style="padding:6px 10px;border-radius:7px;cursor:pointer;font-weight:bold;font-size:12px;border:1px solid ' + (active ? m.color : '#365063') + ';background:' + (active ? '#233b4d' : '#14222b') + ';color:' + (active ? m.color : '#a4bece') + '">' + m.name + '</button>';
      }).join('');
      tabsEl.querySelectorAll('button').forEach((b) => {
        b.onclick = () => { cfg.activeTab = b.dataset.tab; saveCfg(); renderTab(); };
      });

      const meta = MODE_META[cur];
      let extraHtml = '';
      if (cur === 'crossSports') {
        const offer = csTicketOffer(w.GameGlobalYDXZ);
        extraHtml =
          '<div style="margin-top:6px"><label><input data-f="csFast" type="checkbox"> 极速模式（不退场，不等动画，画面可能滞后）</label></div>' +
          '<div style="margin-top:6px"><label><input data-f="csBuyTickets" type="checkbox"> 允许钻石买券（到保留量时每次买100张，' + (offer ? '每批' + offer.total + '钻' : '按商店价格') + '，可重复购买）</label></div>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px">' +
            '<label>只打战力≤自身 <input data-f="csMaxPowerRatio" type="number" min="50" max="200" style="width:58px"> %</label>' +
            '<label>目标排名 ≤ <input data-f="csTargetRank" type="number" min="0" max="9999" style="width:62px">（0不限）</label>' +
          '</div>' +
          '<div style="margin-top:6px"><label><input data-f="csAllowDiamondRefresh" type="checkbox"> 打不过自动20钻刷新（最多 <input data-f="csMaxRefresh" type="number" min="0" max="20" style="width:45px"> 次）</label></div>' +
          '<div style="margin-top:6px"><label><input data-f="csFightLowest" type="checkbox"> 刷新次数用完后挑战最低战力对手 <span style="color:#ffd27a">（允许超过战力上限）</span></label></div>' +
          '<div style="margin-top:6px"><label><input data-f="csGuardEnabled" type="checkbox"> 达标后开启定时守榜（每 <input data-f="csGuardMinutes" type="number" min="1" max="120" style="width:45px"> 分钟巡检）</label></div>';
      } else if (cur === 'defenceTower') {
        const dtSelected = new Set(parseNameList(cfg.dtCoreHeroes));
        const heroChoices = listDtSelectableHeroes(w.GameGlobalYDXZ);
        // 按名称去重展示（全部品质均可选；若同时有超凡和红卡，标注「超凡优先」且局内优先选超凡）
        const byName = new Map();
        for (const h of heroChoices) {
          const prev = byName.get(h.name);
          if (!prev) byName.set(h.name, { name: h.name, maxQ: h.quality });
          else if (h.quality > prev.maxQ) prev.maxQ = h.quality;
        }
        const uniqueList = Array.from(byName.values()).sort((a, b) => b.maxQ - a.maxQ);
        const qBadge = (q) => {
          if (q >= 7) return '<span style="color:#ffd479;font-size:10px">[超凡优先]</span>';
          if (q === 6) return '<span style="color:#ff8f8f;font-size:10px">[红]</span>';
          if (q === 5) return '<span style="color:#ffb86c;font-size:10px">[橙]</span>';
          if (q === 4) return '<span style="color:#c792ea;font-size:10px">[紫]</span>';
          if (q === 3) return '<span style="color:#7fc8ff;font-size:10px">[蓝]</span>';
          return '<span style="color:#8ce09b;font-size:10px">[绿]</span>';
        };
        const chipsHtml = uniqueList.length
          ? uniqueList.map((u) => {
              const checked = dtSelected.has(u.name);
              return '<label style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:6px;cursor:pointer;font-size:12px;border:1px solid ' + (checked ? '#7fc8ff' : '#2d4759') + ';background:' + (checked ? '#1d3b52' : '#101d26') + '">' +
                '<input type="checkbox" data-dt-hero="' + u.name + '"' + (checked ? ' checked' : '') + '> ' + u.name + ' ' + qBadge(u.maxQ) + '</label>';
            }).join('')
          : '<div style="font-size:11px;color:#95b1c4">暂未读取到魂卡表，可先点开一次双塔奇兵界面或点击「恢复默认3核」</div>';
        extraHtml =
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">' +
            '<span>勾选核心优先卡（同名卡自动优先选超凡）：</span>' +
            '<button data-preset-dt type="button" style="padding:3px 8px;border:1px solid #5987a8;border-radius:6px;background:#193142;color:#b8e1ff;cursor:pointer;font-size:11px">恢复默认3核</button>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;max-height:130px;overflow:auto;padding:6px;border:1px solid #223847;border-radius:8px;background:#0a1217">' + chipsHtml + '</div>' +
          '<div style="font-size:11px;color:#8ec5e8;margin-top:4px">当前已选：' + (Array.from(dtSelected).join(' / ') || '未选（按品质自动选）') + '</div>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px;align-items:center">' +
            '<label>目标人口(1-6)：<input data-f="dtTargetTowerLv" type="number" min="1" max="6" style="width:44px">（到指定人口后不再扩建，全力刷星）</label>' +
            '<label><input data-f="dtRefreshForCore" type="checkbox"> 没出核心卡先花金币刷新（单波最多 <input data-f="dtMaxRefreshPerWave" type="number" min="0" max="10" style="width:42px"> 次）</label>' +
          '</div>' +
          '<div style="margin-top:6px;display:flex;gap:12px;flex-wrap:wrap"><label><input data-f="dtAutoClaimReward" type="checkbox"> 结算后自动领取段位首达奖励</label><label><input data-f="dtBuyTickets" type="checkbox"> 挑战券不足自动买10票</label></div>';
      } else if (cur === 'minionTower') {
        const keepSet = new Set((cfg.mnKeepTypes || [3, 4]).map(Number));
        const mergeSet = new Set((cfg.mnMergeTypes || [1, 2]).map(Number));
        const loadoutCfg = (cfg.mnPetLoadout && typeof cfg.mnPetLoadout === 'object') ? cfg.mnPetLoadout : {};
        const gNow = w.GameGlobalYDXZ || {};
        const mnModel = gNow.MinionModel || null;
        const obList = (mnModel && mnModel._towerInfo && Array.isArray(mnModel._towerInfo.outboundList)) ? mnModel._towerInfo.outboundList : [];
        const skTbl = (gNow.Config && gNow.Config.MinionUniqueSkillConfig) || {};
        const ptTbl = (gNow.Config && gNow.Config.MinionPartnerConfig) || {};
        const loadoutRows = MINION_SPECIES.map((s) => {
          const slot = obList[s.type - 1] || null;
          const want = loadoutCfg[s.type] || {};
          const careerOpts = [{ v: '', label: '保持当前' }];
          const skillOpts = [{ v: '', label: '保持当前' }];
          try {
            const seenCar = new Set();
            const carCfgTbl = (gNow.Config && gNow.Config.MinionCareerConfig) || {};
            const carTypeMap = {
              1: '控制', 2: '输出', 3: '干扰', 4: '辅助', 5: '增益',
              101: '控制', 102: '输出', 103: '干扰',
              201: '输出', 202: '辅助', 203: '增益',
              301: '输出', 302: '控制', 303: '干扰',
              401: '辅助', 402: '增益', 403: '干扰'
            };
            const resolveCareerLabel = (ck, row) => {
              const cc = carCfgTbl[ck] || carCfgTbl[Number(ck)];
              if (cc && cc.name != null) return langText(cc.name) + '(' + ck + ')';
              if (row && row.careerName != null) return langText(row.careerName) + '(' + ck + ')';
              if (row && row.jobName != null) return langText(row.jobName) + '(' + ck + ')';
              const sub = Number(ck) % 100;
              const nm = carTypeMap[Number(ck)] || carTypeMap[sub] || ('职业' + ck);
              return nm + '(' + ck + ')';
            };
            const rawCars = (mnModel && typeof mnModel.getCareerListById === 'function' ? mnModel.getCareerListById(s.type) : null) || [];
            if (Array.isArray(rawCars) && rawCars.length) {
              rawCars.forEach((item) => {
                const ck = String((item && typeof item === 'object') ? (item.career != null ? item.career : item.id) : item);
                if (!ck || ck === 'undefined' || seenCar.has(ck)) return;
                seenCar.add(ck);
                let row = (item && typeof item === 'object') ? item : null;
                if (!row && ptTbl) {
                  for (const pk in ptTbl) {
                    const sub = ptTbl[pk];
                    if (sub && sub[ck]) { row = sub[ck]; break; }
                  }
                }
                careerOpts.push({ v: ck, label: resolveCareerLabel(ck, row) });
              });
            }
            if (careerOpts.length === 1 && ptTbl) {
              Object.keys(ptTbl).forEach((pk) => {
                const sub = ptTbl[pk];
                if (!sub || typeof sub !== 'object') return;
                Object.keys(sub).forEach((ck) => {
                  const row = sub[ck];
                  if (!row || Number(row.type) !== s.type || seenCar.has(ck)) return;
                  seenCar.add(ck);
                  careerOpts.push({ v: String(ck), label: resolveCareerLabel(ck, row) });
                });
              });
            }
            if (careerOpts.length === 1) {
              [1, 2, 3].forEach((subIdx) => {
                const ck = String(s.type * 100 + subIdx);
                careerOpts.push({ v: ck, label: resolveCareerLabel(ck, null) });
              });
            }
            if (slot && slot.career != null && !careerOpts.some((o) => o.v === String(slot.career))) {
              careerOpts.push({ v: String(slot.career), label: resolveCareerLabel(slot.career, null) });
            }

            // 从 MinionUniqueSkillConfig 按 type*1000 + skillIndex*100 + lv 提取该宠所有主动技能
            // 注意：狗(type=3)游戏内真实 skillIndex 与 ID 百位相反：#0=剑如雨下(3101)，#1=正义守护(3001)
            const skByIdx = {};
            Object.keys(skTbl).forEach((skId) => {
              const idNum = Number(skId);
              if (!(idNum >= 1000) || Math.floor(idNum / 1000) !== s.type) return;
              let sIdx = Math.floor((idNum % 1000) / 100);
              if (s.type === 3 && (sIdx === 0 || sIdx === 1)) sIdx = sIdx === 0 ? 1 : 0;
              const row = skTbl[skId];
              if (!skByIdx[sIdx] || Number(row && row.lv || 0) < Number(skByIdx[sIdx].lv || 999)) {
                skByIdx[sIdx] = { idx: sIdx, name: row && row.name != null ? langText(row.name) : ('技能#' + sIdx), lv: Number(row && row.lv || 0) };
              }
            });
            Object.keys(skByIdx).sort((a, b) => Number(a) - Number(b)).forEach((k) => {
              const it = skByIdx[k];
              skillOpts.push({ v: String(it.idx), label: '#' + it.idx + ' ' + it.name });
            });
            if (skillOpts.length === 1 && slot && slot.skillIndex != null) {
              skillOpts.push({ v: String(slot.skillIndex), label: '当前(#' + slot.skillIndex + ')' });
            }
          } catch (_) {}
          const curCarVal = want.career != null ? String(want.career) : '';
          const curSkVal = want.skillIndex != null ? String(want.skillIndex) : '';
          const selStyle = 'background:#0b1318;color:#eaf4fb;border:1px solid #3c596e;border-radius:4px;padding:2px 4px;font-size:11px';
          const escHtml = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
          return '<div style="display:flex;gap:6px;align-items:center;margin-top:4px;font-size:11px">' +
            '<span style="width:24px;color:#b6e68a">' + s.name + '</span>' +
            '<label>职业:<select data-mn-career="' + s.type + '" style="' + selStyle + '">' +
              careerOpts.map((o) => '<option value="' + escHtml(o.v) + '"' + (curCarVal === o.v ? ' selected' : '') + '>' + escHtml(o.label) + '</option>').join('') +
            '</select></label>' +
            '<label>主动:<select data-mn-skill="' + s.type + '" style="' + selStyle + '">' +
              skillOpts.map((o) => '<option value="' + escHtml(o.v) + '"' + (curSkVal === o.v ? ' selected' : '') + '>' + escHtml(o.label) + '</option>').join('') +
            '</select></label>' +
          '</div>';
        }).join('');
        extraHtml =
          '<details style="margin-top:8px;padding:6px 8px;border:1px solid #2b4459;border-radius:6px;background:#0a151e">' +
            '<summary style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;list-style:none;font-size:11px;color:#9ed0ff">' +
              '<span>▸ 战宠职业与主动技能（默认：猪102/#0 · 兔203/#1 · 狗301/#1 · 猫402/#0）</span>' +
              '<button data-mn-refresh-loadout type="button" style="padding:1px 6px;border:1px solid #3c596e;border-radius:4px;background:#102230;color:#d6ecff;cursor:pointer;font-size:10px">刷新列表</button>' +
            '</summary>' +
            '<div style="margin-top:6px">' + loadoutRows + '</div>' +
          '</details>' +
          '<div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
            '<span>尽量保留打伤害：</span>' +
            MINION_SPECIES.map((s) => '<label><input type="checkbox" data-mn-keep="' + s.type + '"' + (keepSet.has(s.type) ? ' checked' : '') + '> ' + s.name + '</label>').join('') +
          '</div>' +
          '<div style="margin-top:6px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
            '<span>直接合成腾位：</span>' +
            MINION_SPECIES.map((s) => '<label><input type="checkbox" data-mn-merge="' + s.type + '"' + (mergeSet.has(s.type) ? ' checked' : '') + '> ' + s.name + '</label>').join('') +
          '</div>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px;align-items:center">' +
            '<label><input data-f="mnAutoCatSkill" type="checkbox"> 猫技能好了直接放（升级/增益）</label>' +
            '<label><input data-f="mnAutoDogPigSkill" type="checkbox"> 狗/猪技能找机会放（护盾危急自动开）</label>' +
            '<label><input data-f="mnBuyTickets" type="checkbox"> 挑战券不足自动买10票</label>' +
          '</div>' +
          '<div style="margin-top:6px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
            '<label>空位 ≤ <input data-f="mnEmergencySlots" type="number" min="0" max="6" style="width:44px"> 时合低星保留宠(默认1)</label>' +
            '<label>保留宠保底 ≥ <input data-f="mnMinKeepCount" type="number" min="0" max="15" style="width:44px"> 只(不足优先卖腾位宠)</label>' +
            '<label>护盾触发进度 ≥ <input data-f="mnShieldTriggerPct" type="number" min="50" max="99" style="width:48px">% (默认90%)</label>' +
          '</div>' +
          '<div style="margin-top:6px;padding:6px 8px;border:1px solid #2b4459;border-radius:6px;background:#0a151e;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
            '<span data-mn-stats style="color:#ffd97d;font-size:11px">' + fmtMnStatsLine() + '</span>' +
            '<button data-mn-reset-stats type="button" style="padding:2px 8px;border:1px solid #594141;border-radius:5px;background:#2a1919;color:#ffb4b4;cursor:pointer;font-size:11px">清零战绩</button>' +
          '</div>' +
          '<div style="margin-top:4px;font-size:11px;color:#93b3c7">开局自动4抽 → 携带经济兔时自动算满额攒币爆金 → 否则直接进入召唤合成与技能释放循环（未指定职业/技能时保持游戏当前配置）。</div>';
      } else if (cur === 'cardWar') {
        extraHtml =
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px;align-items:center">' +
            '<label>出战阵营：<select data-f="cwCampId" style="background:#0b1318;color:#eaf4fb;border:1px solid #3c596e;border-radius:5px;padding:3px 6px">' +
              '<option value="1">蜀国（默认推荐）</option>' +
              '<option value="2">吴国</option>' +
              '<option value="3">魏国</option>' +
            '</select></label>' +
            '<label><input data-f="cwWeiV2" type="checkbox"> 魏国法术流 V2（24张用典韦替换史官，取消恢复旧策略）</label>' +
            '<label><input data-f="cwAutoDeck" type="checkbox"> 自动组牌（魏国24张使用法术流，缺卡保留原卡组）</label>' +
            '<label><input data-f="cwPredictEnemy" type="checkbox"> 预判敌方上阵解阵(P2)</label>' +
            '<div style="flex-basis:100%;padding:6px"><label><input data-f="cwProbe" type="checkbox"> 落牌测试（本机最近30局）</label> ' +
            '<button data-probe-export>导出 JSON</button> <button data-probe-clear>清空测试</button>' +
            '<div data-probe-result style="white-space:pre-wrap;font-size:13px;line-height:1.6;color:#9adbe8"></div></div>' +
            '<label><input data-f="cwBuyTickets" type="checkbox"> 挑战券不足自动买10票</label>' +
            '<button data-cw-autodeck type="button" style="padding:3px 8px;border:1px solid #59a88c;border-radius:5px;background:#194235;color:#b8ffe6;cursor:pointer;font-size:11px">立即自动配卡</button>' +
            '<button data-cw-reset-stats type="button" style="padding:3px 8px;border:1px solid #597288;border-radius:5px;background:#13212c;color:#cfe7f7;cursor:pointer;font-size:11px">清零战绩</button>' +
          '</div>' +
          '<div data-cw-stats style="font-size:11px;color:#ffd6e8;margin-top:6px">累计战绩：' + cwStatsSummary() + '</div>' +
          '<pre data-cw-recent style="margin:4px 0 0;padding:5px 7px;max-height:92px;overflow:auto;background:#0a1218;border:1px solid #223542;border-radius:6px;font:11px/1.45 monospace;color:#d6e9f5;white-space:pre-wrap">' + cwRecentText() + '</pre>' +
          '<div style="font-size:11px;color:#93b3c7;margin-top:4px">开战前自动按已拥有卡牌和星级搭配最优「蜀国+群雄百搭」卡组并保存；局内启用专属联动、自动3倍速与解阵AI。</div>';
      } else if (cur === 'autoChess') {
        extraHtml =
          '<div style="margin-top:8px"><label><input data-f="acSmart" type="checkbox"> 智能凑羁绊 · 争取前二</label></div>' +
          '<div style="font-size:12px;color:#9ccac1;margin:5px 0">按商店来牌、星级和上阵羁绊调整阵容，强度接近时优先刺客。关闭后使用下方策略。</div>' +
          '<div data-ac-stats style="font-size:12px;color:#ffd885"></div>' +
          '<details><summary style="cursor:pointer;margin-top:8px">原有阵容设置（关闭智能模式后生效）</summary>' +
          '<div style="margin-top:8px"><label><input data-f="acUseCustomLineup" type="checkbox"> 启用指定目标阵容（取消勾选则由官方 ProMax AI 自适应）</label></div>' +
          '<div style="margin-top:6px">目标阵容（逗号分隔，默认预置 4刺客2斗士）：</div>' +
          '<div style="display:flex;gap:6px;margin-top:4px">' +
            '<input data-f="acTargetCards" type="text" style="flex:1">' +
            '<button data-preset-ac type="button" style="padding:4px 8px;border:1px solid #59a88c;border-radius:6px;background:#194235;color:#b8ffe6;cursor:pointer;font-size:11px">恢复4刺2斗</button>' +
          '</div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;align-items:center">' +
            '<label>主C核心卡：<input data-f="acCoreCards" type="text" style="width:170px"></label>' +
            '<label>第 <input data-f="acPivotRound" type="number" min="1" max="12" style="width:44px"> 回合起锁阵（前期打工保血）</label>' +
          '</div>' +
          '<div style="font-size:11px;color:#93b3c7;margin-top:4px">默认4刺2斗：魅影 + 高渐离 + 黑无常 + 精灵刺客（4刺客） + 李元霸 + 重甲骑士（2斗士）。前5回合自动找强卡打工，第6回合起锁阵凑齐。</div></details>';
      }

      bodyEl.innerHTML =
        '<div style="color:' + meta.color + ';font-weight:bold;margin-bottom:3px">' + meta.name + '</div>' +
        '<div style="font-size:11px;color:#95b1c4;margin-bottom:8px">' + meta.desc + '</div>' +
        '<div style="display:flex;gap:14px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid #1e3240">' +
          '<label>最多连打场次 <input data-f="maxGames" type="number" min="0" max="999" style="width:56px">（0不限）</label>' +
          '<label>保留最少挑战券 <input data-f="keepTickets" type="number" min="0" max="999" style="width:56px"></label>' +
        '</div>' +
        '<div style="margin-top:6px;padding:6px 8px;border:1px solid #29493b;border-radius:6px;background:#0b1a14">' +
          '<label><input data-f="mnOvernightGuard" type="checkbox"> 夜间全自动守护（5大模式通用：断线检测 + 到点安全重启 + 重启自动续打）</label>' +
          '<div style="margin-top:4px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
            '<label>定时重启 <input data-f="mnRestartMinutes" type="number" min="0" max="720" style="width:52px"> 分钟(0=仅断线重启)</label>' +
            '<label>断线超 <input data-f="mnDisconnectSec" type="number" min="10" max="300" style="width:48px"> 秒自动刷新</label>' +
          '</div>' +
        '</div>' +
        extraHtml;

      bodyEl.querySelectorAll('input[data-f], select[data-f]').forEach((inp) => {
        if (inp.type !== 'checkbox') inp.style.cssText += ';background:#0b1318;color:#eaf4fb;border:1px solid #3c596e;border-radius:5px;padding:3px 6px';
        const k = inp.dataset.f;
        if (!k) return;
        if (inp.type === 'checkbox') inp.checked = !!cfg[k];
        else inp.value = String(cfg[k] != null ? cfg[k] : '');
        inp.onchange = () => {
          if (inp.type === 'checkbox') cfg[k] = inp.checked;
          else if (inp.type === 'number') cfg[k] = Number(inp.value);
          else cfg[k] = inp.value;
          if (k==="cwProbe" || k==="cwPredictEnemy") { stopObservation(); finishProbe(null,"设置已切换"); showProbe(); }
          saveCfg();
        };
      });

      // 战宠职业与主动技能下拉绑定
      bodyEl.querySelectorAll('select[data-mn-career]').forEach((sel) => {
        sel.onchange = () => {
          const tp = Number(sel.dataset.mnCareer);
          if (!cfg.mnPetLoadout || typeof cfg.mnPetLoadout !== 'object') cfg.mnPetLoadout = {};
          if (!cfg.mnPetLoadout[tp]) cfg.mnPetLoadout[tp] = { career: '', skillIndex: '' };
          cfg.mnPetLoadout[tp].career = sel.value;
          saveCfg();
        };
      });
      bodyEl.querySelectorAll('select[data-mn-skill]').forEach((sel) => {
        sel.onchange = () => {
          const tp = Number(sel.dataset.mnSkill);
          if (!cfg.mnPetLoadout || typeof cfg.mnPetLoadout !== 'object') cfg.mnPetLoadout = {};
          if (!cfg.mnPetLoadout[tp]) cfg.mnPetLoadout[tp] = { career: '', skillIndex: '' };
          cfg.mnPetLoadout[tp].skillIndex = sel.value;
          saveCfg();
        };
      });
      const bRefreshMn = bodyEl.querySelector('[data-mn-refresh-loadout]');
      if (bRefreshMn) bRefreshMn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); renderTab(); };

      // 战宠保留/合成多选绑定
      bodyEl.querySelectorAll('input[data-mn-keep]').forEach((cb) => {
        cb.onchange = () => {
          const vals = [];
          bodyEl.querySelectorAll('input[data-mn-keep]:checked').forEach((x) => vals.push(Number(x.dataset.mnKeep)));
          cfg.mnKeepTypes = vals;
          saveCfg();
        };
      });
      bodyEl.querySelectorAll('input[data-mn-merge]').forEach((cb) => {
        cb.onchange = () => {
          const vals = [];
          bodyEl.querySelectorAll('input[data-mn-merge]:checked').forEach((x) => vals.push(Number(x.dataset.mnMerge)));
          cfg.mnMergeTypes = vals;
          saveCfg();
        };
      });

      // 双塔奇兵核心卡多选勾选绑定
      bodyEl.querySelectorAll('input[data-dt-hero]').forEach((cb) => {
        cb.onchange = () => {
          const vals = [];
          bodyEl.querySelectorAll('input[data-dt-hero]:checked').forEach((x) => vals.push(x.dataset.dtHero));
          cfg.dtCoreHeroes = vals.join(',');
          saveCfg();
          renderTab();
        };
      });

      const bResetMn = bodyEl.querySelector('[data-mn-reset-stats]');
      if (bResetMn) bResetMn.onclick = () => { mnStats = defaultMnStats(); saveMnStats(); renderStatus(); log('战宠塔防：已清零累计战绩记录'); };
      bindProbe(bodyEl);
      const bResetCw = bodyEl.querySelector('[data-cw-reset-stats]');
      if (bResetCw) bResetCw.onclick = () => { cwStats = defaultCwStats(); saveCwStats(); renderTab(); renderStatus(); log('群雄天梯：已清零累计战绩记录'); };
      const bAutoDeckCw = bodyEl.querySelector('[data-cw-autodeck]');
      if (bAutoDeckCw) bAutoDeckCw.onclick = () => {
        const gNow = w.GameGlobalYDXZ, mNow = gNow && gNow.CardWarModel;
        if (!mNow) { log('群雄天梯：请先进入游戏主城', 'warn'); return; }
        const p = resolveCardWarLineupIndex(gNow, mNow);
        const ok = ensureAutoShuDeckApplied(gNow, mNow, p.lineupIdx, true, p.camp);
        if (!ok) log('群雄天梯：当前' + (CARDWAR_CAMPS[p.camp] || '') + '卡组已是最优或可用卡牌不足', 'info');
      };
      const bPresetDt = bodyEl.querySelector('[data-preset-dt]');
      if (bPresetDt) bPresetDt.onclick = () => { cfg.dtCoreHeroes = DEFAULT_DT_HEROES.join(','); cfg.dtTargetTowerLv=3; cfg.dtMaxRefreshPerWave=1; saveCfg(); renderTab(); };
      const bPresetAc = bodyEl.querySelector('[data-preset-ac]');
      if (bPresetAc) bPresetAc.onclick = () => { cfg.acTargetCards = DEFAULT_AC_CARDS.join(','); cfg.acCoreCards = DEFAULT_AC_CORES.join(','); cfg.acPivotRound = 6; saveCfg(); renderTab(); };

      panel.querySelector('[data-ap-start]').textContent = '启动「' + meta.name + '」全自动';
    }

    w._ydArenaRenderTab = renderTab;
    panel.querySelector('[data-ap-start]').onclick = () => startMode(cfg.activeTab || 'defenceTower');
    panel.querySelector('[data-ap-stop]').onclick = () => stop('手动停止');
    panel.querySelector('[data-ap-hide]').onclick = () => { panel.style.display = 'none'; };

    const dh = panel.querySelector('[data-ap-drag]');
    let drag = false, dx = 0, dy = 0;
    dh.onmousedown = (e) => { if (e.target.tagName === 'BUTTON') return; drag = true; const r = panel.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; panel.style.right = 'auto'; panel.style.left = r.left + 'px'; panel.style.top = r.top + 'px'; };
    w.addEventListener('mousemove', (e) => { if (!drag) return; panel.style.left = (e.clientX - dx) + 'px'; panel.style.top = (e.clientY - dy) + 'px'; });
    w.addEventListener('mouseup', () => { drag = false; });

    renderTab();
    renderStatus();
  }

  w.YDArenaPvP = {
    version: 'arena-pvp-v58',
    openPanel,
    startMode,
    stop,
    cardWarStats: () => Object.assign({}, cwStats, { summary: cwStatsSummary() }),
    exportShuCards: () => exportShuCardWarCatalog(w.GameGlobalYDXZ),
    _testCardWar: { chooseCardWarMulliganIndices, planSelfCardWarRecords, buildAutoShuDeck, ensureAutoShuDeckApplied },
    dispose() { stop('脚本已更新', true); if (state.panel) state.panel.remove(); state.panel = null; },
    getStatus() { return { running: state.running, mode: state.mode, action: state.action, stats: state.stats }; }
  };
  openPanel();
})(window);
