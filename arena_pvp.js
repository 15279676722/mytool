(function (w) {
  'use strict';
  if (w.YDArenaPvP && typeof w.YDArenaPvP.dispose === 'function') w.YDArenaPvP.dispose();

  const KEY = 'yd_arena_pvp_v1';
  const MODE_META = {
    crossSports:  { name: '巅峰角斗场', icon: '巅', color: '#ffd67d', desc: '战力筛选挑必赢对手 · 自动刷新列表 · 冲榜/守榜' },
    cardWar:      { name: '群雄天梯',   icon: '群', color: '#ff9fc8', desc: '随机匹配 · 起手换牌 · 内置AI自动出牌 · 连打' },
    autoChess:    { name: '异界争锋',   icon: '弈', color: '#7fe0c3', desc: '4人随机匹配自走棋 · 官方ProMax AI买卡合星布阵 · 秒点准备' },
    defenceTower: { name: '双塔奇兵',   icon: '塔', color: '#9fd0ff', desc: '随机匹配双塔PK · 自动选卡/合成/升塔 · 自动领段位首奖' },
    minionTower:  { name: '战宠塔防',   icon: '宠', color: '#b6e68a', desc: '随机匹配战宠塔防 · 自动召唤/同阶合成/放技能 · 连打' }
  };

  const defaults = () => ({
    activeTab: 'crossSports',
    maxGames: 20,
    keepTickets: 0,
    // 巅峰角斗场
    csMaxPowerRatio: 95,
    csTargetRank: 10,
    csAllowDiamondRefresh: true,
    csMaxRefresh: 3,
    csGuardEnabled: false,
    csGuardMinutes: 10,
    // 群雄天梯
    cwLineupIndex: 0,
    cwMaxFails: 5,
    // 异界争锋
    acMaxFails: 5,
    // 双塔奇兵
    dtAutoClaimReward: true,
    dtMaxFails: 5,
    // 战宠塔防
    mnMaxFails: 5
  });

  let cfg = defaults();
  try { Object.assign(cfg, JSON.parse(w.localStorage.getItem(KEY) || '{}')); } catch (_) {}
  function saveCfg() { try { w.localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) {} }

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
    acAI: null,
    acSessionRef: null
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function alive(token) { return state.running && token === state.token; }
  function log(msg) {
    state.action = msg;
    state.logs.push('[' + new Date().toLocaleTimeString() + '] ' + msg);
    if (state.logs.length > 120) state.logs.shift();
    renderStatus();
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
    if (!btn || !btn.visible || btn.enabled === false) return false;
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
      if (g.OpenBoxModel && g.OpenBoxModel.info && Number(g.OpenBoxModel.info.power) > 0) return Number(g.OpenBoxModel.info.power);
      if (g.SelfPowerCache && Number(g.SelfPowerCache.power) > 0) return Number(g.SelfPowerCache.power);
      if (g.OpenBoxModel && typeof g.OpenBoxModel.getPower === 'function') return Number(g.OpenBoxModel.getPower()) || 0;
    } catch (_) {}
    return 0;
  }

  // ==================== 1. 巅峰角斗场 (OpenBoxCrossSportsModel) ====================
  async function tickCrossSports(g, token) {
    const model = g.OpenBoxCrossSportsModel;
    if (!model) throw Error('未读取到巅峰角斗场模块');
    if (g.CkFightingModel && g.CkFightingModel.isInFight) {
      state.action = '巅峰角斗场战斗中，等待结算…';
      renderStatus();
      return;
    }
    if (closeCommonRewardOrResultPopups()) {
      await sleep(300);
      return;
    }

    const data = model.getArenaTopData && model.getArenaTopData();
    if (!data) {
      if (typeof model.requestArenaTopInfo === 'function') model.requestArenaTopInfo(false, false);
      state.action = '正在同步巅峰角斗场数据…';
      renderStatus();
      return;
    }

    const tickets = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(10500002)) || 0;
    if (tickets <= Math.max(0, Number(cfg.keepTickets) || 0)) {
      stop('巅峰角斗场：挑战券已达保留下限（剩余 ' + tickets + ' 张），停止');
      return;
    }

    const myRank = Number(typeof model.GetArenaRank === 'function' ? model.GetArenaRank() : (data.myRank || 0)) || 0;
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

    const list = Array.isArray(data.challengelist) ? data.challengelist : [];
    const nowMs = (w.DateUtil && w.DateUtil.serverTimeMilli) || Date.now();
    const myPower = getMyPower(g);
    const maxPower = myPower > 0 ? myPower * (Number(cfg.csMaxPowerRatio) || 95) / 100 : Infinity;

    const valid = list.filter((op) => {
      if (!op || !op.playerId) return false;
      const cd = typeof model.GetArenaChallengeTime === 'function' ? Number(model.GetArenaChallengeTime(op.playerId)) || 0 : 0;
      return cd < nowMs;
    });

    const beatable = valid
      .filter((op) => (Number(op.power) || 0) <= maxPower)
      .sort((a, b) => (Number(a.rankNum || a.rank) || 99999) - (Number(b.rankNum || b.rank) || 99999) || (Number(a.power) || 0) - (Number(b.power) || 0));

    let target = beatable[0] || null;
    if (!target) {
      const serverSec = Math.floor(nowMs / 1000);
      const refreshAt = Number(data.refreshtime) || 0;
      if (cfg.csAllowDiamondRefresh && state.stats.refreshes < (Number(cfg.csMaxRefresh) || 3) && refreshAt <= serverSec) {
        if (g.OpenBoxModel && g.OpenBoxModel.checkItemEnough(10300000, 20, false)) {
          state.stats.refreshes++;
          log('巅峰角斗场：当前对手战力偏高，消耗20钻刷新列表（第 ' + state.stats.refreshes + ' 次）');
          model.sendRefreshArenaTopChanllengeList();
          await sleep(1000);
          return;
        }
      }
      // 刷新次数用完或CD中，挑战力最低的兜底或等待CD
      if (valid.length && state.stats.refreshes >= (Number(cfg.csMaxRefresh) || 3)) {
        target = valid.slice().sort((a, b) => (Number(a.power) || 0) - (Number(b.power) || 0))[0];
      } else {
        state.action = '巅峰角斗场：等待对手刷新冷却…';
        renderStatus();
        return;
      }
    }

    if (!target) return;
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
    await sleep(1500);
  }

  // ==================== 2. 群雄天梯 (CardWarModel) ====================
  async function tickCardWar(g, token) {
    const model = g.CardWarModel;
    if (!model) throw Error('未读取到群雄天梯模块');

    // 1. 起手换牌弹窗：换掉费用>=4的卡手牌，立刻确认
    const handPop = findView('CardWarBattleChangeHandCardPanel');
    if (handPop) {
      try {
        if (Array.isArray(handPop._cardList) && Array.isArray(handPop._changeIdxList)) {
          handPop._changeIdxList.length = 0;
          for (let i = 0; i < handPop._cardList.length; i++) {
            const c = handPop._cardList[i];
            if (c && Number(c.cost) >= 4) handPop._changeIdxList.push(i);
          }
        }
        if (handPop.confirmBtn) tapBtn(handPop.confirmBtn);
        else if (typeof handPop.onConfirmClick === 'function') handPop.onConfirmClick();
        else if (typeof handPop.CloseSelf === 'function') handPop.CloseSelf();
        log('群雄天梯：已完成起手换牌');
      } catch (_) {}
      await sleep(500);
      return;
    }

    // 2. 结算弹窗自动关闭
    const resPop = findView(['CardWarBattleResultPanel', 'CardWarResultPanel', 'CardWarSettlePanel']);
    if (resPop) {
      if (resPop.confirmBtn) tapBtn(resPop.confirmBtn);
      else if (typeof resPop.CloseSelf === 'function') resPop.CloseSelf();
      log('群雄天梯：已关闭结算页');
      await sleep(600);
      return;
    }

    // 3. 战斗进行中：调用官方 CardWarBattleAIManager 为我方算最优出牌并点准备
    const battlePanel = findView('CardWarBattleMainPanel');
    const bm = w.CardWarBattleManager && typeof w.CardWarBattleManager.ins === 'function' ? w.CardWarBattleManager.ins() : null;
    const ai = w.CardWarBattleAIManager && typeof w.CardWarBattleAIManager.ins === 'function' ? w.CardWarBattleAIManager.ins() : null;
    if (battlePanel && bm) {
      if (bm._phase === 99) {
        if (typeof battlePanel.CloseSelf === 'function') battlePanel.CloseSelf();
        await sleep(500);
        return;
      }
      // 我方准备出牌阶段（readyBtn 可点击时）
      if (battlePanel.readyBtn && battlePanel.readyBtn.visible && battlePanel.readyBtn.enabled !== false && Date.now() - state.lastActionAt > 450) {
        state.lastActionAt = Date.now();
        let played = false;
        try {
          if (ai && typeof ai.calcAiResultDataList === 'function') {
            const plan = ai.calcAiResultDataList(true);
            if (Array.isArray(plan) && plan.length > 0) {
              const card = plan[0];
              const pos = typeof ai.getRandomEmptyBlockPos === 'function' ? ai.getRandomEmptyBlockPos(true) : { row: 1, col: 1 };
              if (card && pos && typeof bm.useHandCard === 'function') {
                bm.useHandCard(card, pos.row, pos.col, true);
                played = true;
              }
            }
          }
          // 兜底：从手牌里挑费用最高且出得起的牌打到空位
          if (!played && Array.isArray(bm.selfHandCardDataList)) {
            const curCost = Number(bm.selfCost) || 0;
            const playable = bm.selfHandCardDataList.filter((c) => c && Number(c.cost) <= curCost).sort((a, b) => Number(b.cost) - Number(a.cost));
            const pos = ai && typeof ai.getRandomEmptyBlockPos === 'function' ? ai.getRandomEmptyBlockPos(true) : null;
            if (playable.length && pos && typeof bm.useHandCard === 'function') {
              bm.useHandCard(playable[0], pos.row, pos.col, true);
              played = true;
            }
          }
        } catch (_) {}
        if (!played) {
          tapBtn(battlePanel.readyBtn);
          state.action = '群雄天梯：第 ' + (bm.turnCount || 1) + ' 回合出牌完毕，开始交锋';
          renderStatus();
        }
        await sleep(350);
        return;
      }
      state.action = '群雄天梯战斗中（第 ' + (bm.turnCount || 1) + ' 回合）…';
      renderStatus();
      return;
    }

    // 4. 战斗外：检查排位券并自动匹配开打
    if (model._isFight) {
      state.action = '群雄天梯匹配中…';
      renderStatus();
      return;
    }
    const multi = typeof model.multipleChallengeData === 'function' ? model.multipleChallengeData() : null;
    if (multi && typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
      stop('群雄天梯：挑战券不足，已停止');
      return;
    }
    state.stats.games++;
    const mult = (multi && Number(multi.multiple)) || 1;
    const lineupIdx = Number(cfg.cwLineupIndex) || Number(model.lineupIndex) || 0;
    log('群雄天梯第 ' + state.stats.games + ' 场：开始随机匹配（阵容 #' + (lineupIdx + 1) + '，倍率 ' + mult + '）');
    model.sendBattleStart(lineupIdx, mult);
    await sleep(1500);
  }

  // ==================== 3. 异界争锋 (AutoChessModel + ProMax AI) ====================
  async function tickAutoChess(g, token) {
    const model = w.AutoChessModel && typeof w.AutoChessModel.ins === 'function' ? w.AutoChessModel.ins() : null;
    if (!model) throw Error('未读取到异界争锋模块，请先打开一次异界争锋');

    // 1. 结算页自动关闭
    const settle = findView('AutoChessSettlePanel');
    if (settle) {
      state.acAI = null;
      state.acSessionRef = null;
      if (settle.confirmBtn) tapBtn(settle.confirmBtn);
      else if (settle.closeBtn) tapBtn(settle.closeBtn);
      else if (typeof settle.CloseSelf === 'function') settle.CloseSelf();
      log('异界争锋：本局结算完成，准备下一场');
      await sleep(800);
      return;
    }

    // 2. 战斗内：挂载官方 AutoChessCardPlayerAIProMax 自动买卡/合星/布阵 + 秒点准备
    const bp = findView('AutoChessBattlePanel');
    if (bp) {
      const cm = bp._AutoChessCardManager;
      const selfIdx = (w.AutoChessCardConst && w.AutoChessCardConst.SelfIndex) || 0;
      const selfPlayer = cm && cm.players && cm.players[selfIdx];
      if (cm && selfPlayer) {
        if (state.acSessionRef !== cm) {
          state.acSessionRef = cm;
          state.acAI = w.AutoChessCardPlayerAIProMax ? new w.AutoChessCardPlayerAIProMax(selfPlayer) : null;
          if (state.acAI) log('异界争锋：已接入官方 ProMax AI 接管买卡/合星/布阵');
        }
        // 准备阶段（非战斗中）：执行 AI 决策，决策完成后自动点准备
        if (!bp._isInBattle && Date.now() - state.lastActionAt > 260) {
          state.lastActionAt = Date.now();
          if (state.acAI && typeof state.acAI.decideAction === 'function') {
            try { state.acAI.decideAction(cm); } catch (_) {}
            if (state.acAI._doneForRound) {
              if (bp.readyBtn && bp.readyBtn.visible && bp.readyBtn.enabled !== false) {
                tapBtn(bp.readyBtn);
              } else if (typeof bp.onReadyBtnClick === 'function') {
                try { bp.onReadyBtnClick(); } catch (_) {}
              }
            }
          }
          state.action = '异界争锋第 ' + (cm.round || 1) + ' 回合：AI 自动买卡/合星/布阵中…';
          renderStatus();
          return;
        }
        state.action = '异界争锋第 ' + (cm.round || 1) + ' 回合对战观战中…';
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
    const ent = findView('AutoChessEntrancePanel');
    if (ent) {
      const tickets = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(10500008)) || 0;
      if (tickets <= Math.max(0, Number(cfg.keepTickets) || 0)) {
        stop('异界争锋：排位入场券已达保留下限（剩余 ' + tickets + ' 张），停止');
        return;
      }
      state.stats.games++;
      log('异界争锋第 ' + state.stats.games + ' 场：发起4人随机匹配（剩余券 ' + tickets + '）');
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

  // ==================== 4. 双塔奇兵 (DefenceTowerModel) ====================
  async function tickDefenceTower(g, token) {
    const model = g.DefenceTowerModel;
    if (!model) throw Error('未读取到双塔奇兵模块');

    // 1. 结算页自动关闭 + 领段位首达奖励
    const endPop = findView(['DefenceTowerRankBattleEndPanel', 'DefenceTowerBattleEndPanel']);
    if (endPop) {
      if (endPop.certainBtn && endPop.certainBtn.visible) tapBtn(endPop.certainBtn);
      else if (typeof endPop.CloseSelf === 'function') endPop.CloseSelf();
      log('双塔奇兵：本场结算完成');
      await sleep(600);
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

    // 2. 匹配/入场动画等待
    if (findView(['DefenceTowerBattleMatchingPanel', 'DefenceTowerBattleMatchedPanel'])) {
      state.action = '双塔奇兵随机匹配中…';
      renderStatus();
      return;
    }

    // 3. 局内运营：优先选卡上阵/合成，金币够升塔，不满意刷新
    const layer = findView('DefenceTowerBattleLayer');
    if (layer) {
      if (Date.now() - state.lastActionAt > 400) {
        state.lastActionAt = Date.now();
        const coin = Number(g.DefenceTowerRewardManager && g.DefenceTowerRewardManager.MyCoin) || 0;
        const bdm = g.DefenceTowerBattleDataManager;
        let acted = false;
        // 3a. 尝试点击 3 张候选英雄卡中星级/收益最高的（优先能升级已上阵英雄的）
        try {
          const cards = layer.heroCardList || layer._heroCardCellList || [];
          const listComp = layer.cardList || layer.heroList;
          const items = Array.isArray(cards) && cards.length
            ? cards
            : (listComp && listComp.numElements ? Array.from({ length: listComp.numElements }, (_, i) => listComp.getElementAt(i)) : []);
          let bestCell = null, bestScore = -1;
          for (const cell of items) {
            if (!cell || !cell.visible || !cell.data) continue;
            const hid = Number(cell.data.id || cell.data.heroId) || 0;
            if (!hid) continue;
            const curStar = bdm && typeof bdm.GetHeroStarByHeroId === 'function' ? Number(bdm.GetHeroStarByHeroId(hid, 1)) || 0 : 0;
            const sc = (curStar > 0 ? 1000 + curStar * 100 : 500) + (Number(cell.data.quality) || 0) * 10;
            if (sc > bestScore) { bestScore = sc; bestCell = cell; }
          }
          if (bestCell && tapBtn(bestCell)) acted = true;
        } catch (_) {}

        // 3b. 金币足够时升塔
        if (!acted && bdm && typeof layer.OnUpgradeClick === 'function') {
          const lv = Number(bdm.GetTowerLevel(1)) || 1;
          const cost = Number(g.Config.TowerDefenseBaseConfig && g.Config.TowerDefenseBaseConfig.LevelUpCost[lv - 1]) || 0;
          if (cost > 0 && coin >= cost) {
            try { layer.OnUpgradeClick(); acted = true; } catch (_) {}
          }
        }

        // 3c. 金币富裕时刷新候选
        if (!acted && bdm && typeof layer.OnRefreshClick === 'function') {
          const refCost = Number(bdm.GetHeroRefreshCostNum && bdm.GetHeroRefreshCostNum()) || 999999;
          if (coin >= refCost * 2) {
            try { layer.OnRefreshClick(); } catch (_) {}
          }
        }
      }
      const coinNow = Number(g.DefenceTowerRewardManager && g.DefenceTowerRewardManager.MyCoin) || 0;
      state.action = '双塔奇兵对战中（金币 ' + coinNow + '）· 自动选卡/合星/升塔';
      renderStatus();
      return;
    }

    // 4. 战斗外：检查门票并自动开排位
    const multi = model.multipleChallengeData;
    if (multi && typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
      stop('双塔奇兵：挑战券不足，已停止');
      return;
    }
    state.stats.games++;
    const teamId = typeof model.GetBattleTeamId === 'function' ? model.GetBattleTeamId() : 1;
    const mult = (multi && Number(multi.multiple)) || 1;
    log('双塔奇兵第 ' + state.stats.games + ' 场：开始随机匹配（队伍 ' + teamId + '，倍率 ' + mult + '）');
    model.sendRankBattleStart(teamId, mult);
    await sleep(1500);
  }

  // ==================== 5. 战宠塔防 (MinionModel) ====================
  async function tickMinionTower(g, token) {
    const model = g.MinionModel;
    if (!model) throw Error('未读取到战宠塔防模块');

    // 1. 结算页自动关闭
    const endPop = findView(['MinionBattleEndPanel', 'MinionBattlePveEndPanel']);
    if (endPop) {
      if (typeof endPop.onCloseClick === 'function') endPop.onCloseClick();
      else if (typeof endPop.CloseSelf === 'function') endPop.CloseSelf();
      log('战宠塔防：本场结算完成');
      await sleep(700);
      return;
    }

    // 2. 匹配中等待
    if (findView(['MinionBattleMatchingPanel', 'MinionBattleMatchedPanel'])) {
      state.action = '战宠塔防随机匹配中…';
      renderStatus();
      return;
    }

    // 3. 局内运营：自动召唤战宠 + 自动同阶合成 + 自动释放技能
    const bp = findView('MinionBattlePanel');
    if (bp) {
      if (Date.now() - state.lastActionAt > 350) {
        state.lastActionAt = Date.now();
        // 3a. 召唤战宠
        if (bp.summonBtn && bp.summonBtn.visible && bp.summonBtn.enabled !== false) {
          tapBtn(bp.summonBtn);
        }
        // 3b. 同职业同星级自动合成（复刻 MinionAIMgr 对我方阵营 camp=1 的合成逻辑）
        try {
          const em = w.MinionEntityMgr && typeof w.MinionEntityMgr.ins === 'function' ? w.MinionEntityMgr.ins() : null;
          if (em && typeof em.getHeroUidsByCamp === 'function' && typeof em.heroCompUp === 'function') {
            const uids = em.getHeroUidsByCamp(1) || [];
            const buckets = {};
            for (let i = 0; i < uids.length; i++) {
              const ent = em.getEntityByUid(uids[i]);
              if (!ent || !ent.data) continue;
              const key = String(ent.career) + '_' + String(ent.data.lv || ent.lv || 1);
              (buckets[key] = buckets[key] || []).push(uids[i]);
            }
            for (const k in buckets) {
              if (buckets[k].length >= 2) {
                em.heroCompUp(buckets[k][0], buckets[k][1]);
                break;
              }
            }
          }
        } catch (_) {}
      }
      state.action = '战宠塔防对战中 · 自动召唤/合成战宠';
      renderStatus();
      return;
    }

    // 4. 战斗外：检查开放与门票并开启排位匹配
    if (typeof model.checkRankOpen === 'function' && !model.checkRankOpen(false)) {
      stop('战宠塔防：当前不在排位开放时间，已停止');
      return;
    }
    const multi = model.multipleChallengeData;
    if (multi && typeof multi.haveEnoughTickets === 'function' && !multi.haveEnoughTickets(false)) {
      stop('战宠塔防：挑战券不足，已停止');
      return;
    }
    state.stats.games++;
    const mult = (multi && Number(multi.multiple)) || 1;
    log('战宠塔防第 ' + state.stats.games + ' 场：开始随机匹配（倍率 ' + mult + '）');
    model.sendMinionTowerStart(mult, '', () => {});
    await sleep(1500);
  }

  // ==================== 主循环调度 ====================
  async function tick(token) {
    if (!alive(token)) return;
    state.busy = true;
    try {
      const host = w.__YD_ARENA_PVP_HOST__;
      if (host && typeof host.canRun === 'function' && !host.canRun()) throw Error('角斗场全自动已停止或区服切换');
      const g = w.GameGlobalYDXZ;
      if (!g) throw Error('游戏尚未就绪');

      if (cfg.maxGames > 0 && state.stats.games >= Number(cfg.maxGames)) {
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
    }
    if (alive(token)) state.timer = setTimeout(() => tick(token), 400);
  }

  function startMode(modeKey) {
    if (state.running || state.busy) { log('请先停止当前运行中的模式'); return; }
    if (!MODE_META[modeKey]) return;
    state.mode = modeKey;
    state.running = true;
    state.stats = { games: 0, wins: 0, fails: 0, refreshes: 0 };
    state.acAI = null;
    state.acSessionRef = null;
    const tok = ++state.token;
    log('启动「' + MODE_META[modeKey].name + '」全自动（上限 ' + (cfg.maxGames > 0 ? cfg.maxGames + ' 场' : '不限') + '）');
    tick(tok);
  }

  function stop(reason) {
    state.running = false;
    state.token++;
    clearTimeout(state.timer);
    state.timer = null;
    log(reason || '已停止角斗场全自动');
  }

  function renderStatus() {
    const host = w.__YD_ARENA_PVP_HOST__;
    if (host && typeof host.onStatus === 'function') host.onStatus({ running: state.running, mode: state.mode, action: state.action });
    if (!state.panel) return;
    const st = state.panel.querySelector('[data-ap-status]');
    const lg = state.panel.querySelector('[data-ap-logs]');
    const bStart = state.panel.querySelector('[data-ap-start]');
    if (st) st.textContent = (state.running ? '运行中 [' + (MODE_META[state.mode] ? MODE_META[state.mode].name : '') + '] · ' : '已停止 · ') + state.action;
    if (lg) { lg.textContent = state.logs.slice(-45).join('\n'); lg.scrollTop = lg.scrollHeight; }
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
    panel.style.cssText = 'position:fixed;right:18px;top:36px;width:min(540px,95vw);max-height:90vh;overflow:auto;z-index:2147483002;background:#121b22;color:#e5eef5;border:1px solid #7aa6c4;border-radius:14px;padding:14px;box-shadow:0 14px 48px #000b;font:13px/1.5 system-ui;box-sizing:border-box';
    panel.innerHTML =
      '<div data-ap-drag style="display:flex;justify-content:space-between;align-items:center;cursor:move;margin-bottom:8px">' +
        '<b style="font-size:17px;color:#ffd98a">角斗场 5大PK全自动总控</b>' +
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
      const cur = cfg.activeTab || 'crossSports';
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
        extraHtml =
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">' +
            '<label>只打战力≤自身 <input data-f="csMaxPowerRatio" type="number" min="50" max="200" style="width:58px"> %</label>' +
            '<label>目标排名 ≤ <input data-f="csTargetRank" type="number" min="0" max="9999" style="width:62px">（0不限）</label>' +
          '</div>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">' +
            '<label><input data-f="csAllowDiamondRefresh" type="checkbox"> 打不过自动20钻刷新（最多 <input data-f="csMaxRefresh" type="number" min="0" max="20" style="width:45px"> 次）</label>' +
          '</div>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">' +
            '<label><input data-f="csGuardEnabled" type="checkbox"> 达标后开启定时守榜（每 <input data-f="csGuardMinutes" type="number" min="1" max="120" style="width:45px"> 分钟巡检）</label>' +
          '</div>';
      } else if (cur === 'cardWar') {
        extraHtml =
          '<div style="margin-top:6px"><label>出战卡组编号（0=当前默认，0~2）：<input data-f="cwLineupIndex" type="number" min="0" max="5" style="width:52px"></label></div>' +
          '<div style="font-size:11px;color:#93b3c7;margin-top:4px">起手自动换掉≥4费卡手牌，我方回合调用游戏内置 AI 自动出牌并点准备，结算后自动连打。</div>';
      } else if (cur === 'autoChess') {
        extraHtml =
          '<div style="font-size:11px;color:#93b3c7;margin-top:6px">自动4人随机匹配，局内直接接入游戏官方 ProMax 自走棋 AI 自动买卡/凑羁绊/3合1升星/布阵，操作完毕立即点准备加速节奏。</div>';
      } else if (cur === 'defenceTower') {
        extraHtml =
          '<div style="margin-top:6px"><label><input data-f="dtAutoClaimReward" type="checkbox"> 每场结束后自动检测并领取段位首达奖励</label></div>' +
          '<div style="font-size:11px;color:#93b3c7;margin-top:4px">随机匹配进局后自动优先合星/上阵高品魂卡英雄、金币够自动升塔，结算后自动连打。</div>';
      } else if (cur === 'minionTower') {
        extraHtml =
          '<div style="font-size:11px;color:#93b3c7;margin-top:6px">随机匹配进局后自动召唤战宠、同职业同星级自动合成升星，结算后自动退出并开下一把。</div>';
      }

      bodyEl.innerHTML =
        '<div style="color:' + meta.color + ';font-weight:bold;margin-bottom:4px">' + meta.name + '</div>' +
        '<div style="font-size:11px;color:#95b1c4;margin-bottom:8px">' + meta.desc + '</div>' +
        '<div style="display:flex;gap:14px;flex-wrap:wrap">' +
          '<label>最多连打场次 <input data-f="maxGames" type="number" min="0" max="999" style="width:58px">（0不限）</label>' +
          '<label>保留最少挑战券 <input data-f="keepTickets" type="number" min="0" max="999" style="width:58px"></label>' +
        '</div>' +
        extraHtml;

      bodyEl.querySelectorAll('input').forEach((inp) => {
        if (inp.type !== 'checkbox') inp.style.cssText += ';background:#0b1318;color:#eaf4fb;border:1px solid #3c596e;border-radius:5px;padding:3px 6px';
        const k = inp.dataset.f;
        if (!k) return;
        if (inp.type === 'checkbox') inp.checked = !!cfg[k];
        else inp.value = String(cfg[k] != null ? cfg[k] : '');
        inp.onchange = () => {
          cfg[k] = inp.type === 'checkbox' ? inp.checked : Number(inp.value);
          saveCfg();
        };
      });
      panel.querySelector('[data-ap-start]').textContent = '启动「' + meta.name + '」全自动';
    }

    w._ydArenaRenderTab = renderTab;
    panel.querySelector('[data-ap-start]').onclick = () => startMode(cfg.activeTab || 'crossSports');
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
    version: 'arena-pvp-v1',
    openPanel,
    startMode,
    stop,
    dispose() { stop('脚本已更新'); if (state.panel) state.panel.remove(); state.panel = null; },
    getStatus() { return { running: state.running, mode: state.mode, action: state.action, stats: state.stats }; }
  };
  openPanel();
})(window);
