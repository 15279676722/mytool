(function (w) {
  'use strict';
  if (w.YDDragonTD && typeof w.YDDragonTD.dispose === 'function') w.YDDragonTD.dispose();

  const KEY = 'yd_dragontd_auto_v1';
  const STAGE_STRATEGIES = {
    1:  { main: [4, 6], label: '1关：主回旋镖(一阳指) · 先最左2金箱再最右', move: 'left_2box_then_right', wordPref: 'boomerang' },
    2:  { main: [5],    label: '2关：主旋转刀锋(体积与转数) · 打两边卡箱子', move: 'aim_sides',            wordPref: 'blade_size_speed' },
    3:  { main: [4, 6], label: '3关：主回旋镖(一阳指) · 走中间卡箱子',       move: 'center',               wordPref: 'boomerang' },
    4:  { main: [5],    label: '4关：主旋转刀锋 · 打左边卡箱子',             move: 'aim_left',             wordPref: 'blade_balanced' },
    5:  { main: [4, 6], label: '5关：主回旋镖(一阳指) · 先最左2金箱再最右', move: 'left_2box_then_right', wordPref: 'boomerang' },
    6:  { main: [5],    label: '6关：主旋转刀锋 · 打上面卡箱子',             move: 'aim_up',               wordPref: 'blade_balanced' },
    7:  { main: [5],    label: '7关：主旋转刀锋 · 打上面卡箱子',             move: 'aim_up',               wordPref: 'blade_balanced' },
    8:  { main: [4, 6], label: '8关：主回旋镖(一阳指) · 先最右2金箱再最左', move: 'right_2box_then_left', wordPref: 'boomerang' },
    9:  { main: [4, 6], label: '9关：主回旋镖(一阳指) · 最右边卡箱子',       move: 'right',                wordPref: 'boomerang' },
    10: { main: [5],    label: '10关：主旋转刀锋(体积与数量) · 打下面卡箱子', move: 'aim_down',            wordPref: 'blade_size_count' }
  };

  const MODE_LABELS = { all: '普通 → 困难 → 地狱（全通）', '1': '仅普通模式（1-10关）', '2': '仅困难模式（11-20关）', '3': '仅地狱模式（21-30关）' };
  const defaults = () => ({ mode: 'all', speed: 3, freeRevive: true, maxRetries: 2, autoClaimEnergy: true, autoRefresh: true, useRefreshItem: true, maxRefreshPerBox: 1, maxTicketsPerRun: 6 });
  let cfg = defaults();
  try { Object.assign(cfg, JSON.parse(w.localStorage.getItem(KEY) || '{}')); } catch (_) {}

  const state = {
    running: false,
    busy: false,
    token: 0,
    timer: null,
    panel: null,
    logs: [],
    action: '未启动',
    curLevel: 0,
    boxSelectCount: 0,
    ticketsUsedInRun: 0,
    retriesMap: {},
    aimFlip: 0,
    lastAimAt: 0,
    lastWordActionAt: 0,
    lastSettleAt: 0
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function alive(token) { return state.running && token === state.token; }
  function saveCfg() { try { w.localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) {} }
  function log(msg) {
    state.action = msg;
    state.logs.push('[' + new Date().toLocaleTimeString() + '] ' + msg);
    if (state.logs.length > 100) state.logs.shift();
    renderStatus();
  }

  function getEnv() {
    const g = w.GameGlobalYDXZ;
    const model = w.DragonTDModel && typeof w.DragonTDModel.ins === 'function' ? w.DragonTDModel.ins() : null;
    const mgr = w.DragonTDGameManager && typeof w.DragonTDGameManager.ins === 'function' ? w.DragonTDGameManager.ins() : null;
    if (!g || !g.Config || !model || !mgr) throw Error('密卷伏龙模块尚未初始化，请先在游戏内点开一次「密卷伏龙」');
    if (!model.info) throw Error('密卷伏龙数据尚未同步，请先进入密卷伏龙主界面');
    return { g, cfgData: g.Config, model, mgr, bc: w.DragonTDBattleConst || { GameWidth: 720, GameHeight: 1280, WallWidth: 620, GameSpeed: { 1: 1, 2: 2, 3: 3 } } };
  }

  function T(cfgData, id) {
    try { return String((cfgData.KnightsLangConfig && cfgData.KnightsLangConfig[id]) || id || ''); } catch (_) { return String(id || ''); }
  }

  function weaponName(cfgData, wid) {
    const wc = cfgData.DragonTDWeaponConfig && cfgData.DragonTDWeaponConfig[wid];
    const lv1 = wc && (wc[1] || wc['1'] || Object.values(wc)[0]);
    return lv1 ? T(cfgData, lv1.name) : ('武器#' + wid);
  }

  function stageIdxOf(levelId) {
    return ((Number(levelId) - 1) % 10) + 1;
  }

  function modeNameOf(levelId) {
    const id = Number(levelId);
    if (id >= 1 && id <= 10) return '普通';
    if (id >= 11 && id <= 20) return '困难';
    if (id >= 21 && id <= 30) return '地狱';
    return '无尽';
  }

  function getTargetModes() {
    if (cfg.mode === 'all') return [1, 2, 3];
    const n = Number(cfg.mode);
    return [1, 2, 3].includes(n) ? [n] : [1, 2, 3];
  }

  function findNextUnpassedLevel(model) {
    const modes = getTargetModes();
    for (const m of modes) {
      if (!model.isModeUnlocked(m)) continue;
      const ids = model.getLevelIdsByMode(m) || [];
      for (const lv of ids) {
        if (!model.isLevelPassed(lv)) return lv;
      }
    }
    return 0;
  }

  function pickWeaponsForStage(env, stageIdx) {
    const { model, cfgData } = env;
    const strat = STAGE_STRATEGIES[stageIdx] || STAGE_STRATEGIES[1];
    const limit = Number(cfgData.DragonTDBaseConfig && cfgData.DragonTDBaseConfig.outboundLimit) || 6;
    const fillerRank = { 8: 1, 7: 2, 6: 3, 5: 4, 4: 5, 10: 6, 9: 7, 11: 8, 3: 9, 2: 10, 1: 11 };
    const unlocked = [];
    const wCfg = cfgData.DragonTDWeaponConfig || {};
    for (const k in wCfg) {
      const wid = Number(k);
      const lv = Number(model.getWeaponLv(wid)) || 0;
      if (lv > 0) {
        const q = Number((wCfg[k][lv] || wCfg[k][1] || {}).quality) || 0;
        unlocked.push({ wid, lv, q, rank: fillerRank[wid] || 99 });
      }
    }
    unlocked.sort((a, b) => b.q - a.q || b.lv - a.lv || a.rank - b.rank);
    const unlockedSet = new Set(unlocked.map((x) => x.wid));

    const chosen = [];
    // 1号位固定必带弓箭（wid=1），游戏要求满编才能开战且初始武器为弓箭
    if (unlockedSet.has(1)) chosen.push(1);
    // 紧接着上阵本关核心武器
    for (const wid of strat.main) {
      if (unlockedSet.has(wid) && !chosen.includes(wid)) chosen.push(wid);
    }
    // 其余空位必须用已解锁的最强武器补满至上限（6格）
    for (const u of unlocked) {
      if (chosen.length >= limit) break;
      if (!chosen.includes(u.wid)) chosen.push(u.wid);
    }
    return chosen.slice(0, limit);
  }

  function rpcOutbound(model, weaponId, slotIdx) {
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve(false); } }, 4000);
      try {
        model.requestOutboundWeapon(weaponId, slotIdx, () => {
          if (!done) { done = true; clearTimeout(timer); resolve(true); }
        });
      } catch (_) {
        if (!done) { done = true; clearTimeout(timer); resolve(false); }
      }
    });
  }

  async function equipWeaponsForLevel(env, levelId, token) {
    const { model, cfgData } = env;
    const stageIdx = stageIdxOf(levelId);
    const want = pickWeaponsForStage(env, stageIdx);
    const limit = Number(cfgData.DragonTDBaseConfig && cfgData.DragonTDBaseConfig.outboundLimit) || 6;
    const targetSlots = [];
    for (let i = 0; i < limit; i++) targetSlots.push(want[i] || 0);

    // 1. 先卸下 1..limit-1 槽位中位置不对的武器（0号槽游戏禁止卸空，直接覆盖替换）
    let changed = false;
    for (let i = 1; i < limit; i++) {
      if (!alive(token)) return false;
      const cur = Number((model.info && model.info.outbounds && model.info.outbounds[i]) || 0);
      if (cur !== 0 && cur !== targetSlots[i]) {
        await rpcOutbound(model, 0, i);
        changed = true;
        await sleep(120);
      }
    }
    // 2. 设置 0号槽（固定弓箭），再依次装满 1..limit-1 槽位
    for (let i = 0; i < limit; i++) {
      if (!alive(token)) return false;
      const cur = Number((model.info && model.info.outbounds && model.info.outbounds[i]) || 0);
      if (targetSlots[i] !== 0 && cur !== targetSlots[i]) {
        await rpcOutbound(model, targetSlots[i], i);
        changed = true;
        await sleep(120);
      }
    }
    // 3. 校验是否已满足满编条件（isOutboundFull）
    if (typeof model.isOutboundFull === 'function' && !model.isOutboundFull()) {
      for (let i = 0; i < limit; i++) {
        if (!alive(token)) return false;
        const cur = Number((model.info && model.info.outbounds && model.info.outbounds[i]) || 0);
        if (cur === 0 && targetSlots[i] !== 0) {
          await rpcOutbound(model, targetSlots[i], i);
          changed = true;
          await sleep(150);
        }
      }
    }
    if (changed) {
      log('已为' + modeNameOf(levelId) + '第' + stageIdx + '关满编配装（' + want.length + '/' + limit + '）：' + want.map((id) => weaponName(cfgData, id)).join(' + '));
    }
    if (typeof model.isOutboundFull === 'function' && !model.isOutboundFull()) {
      throw Error('上阵秘卷未满编（当前 ' + model.getOutboundWeaponCount() + '/' + limit + '），请先在游戏内检查秘卷槽位');
    }
    return true;
  }

  function scoreWord(wordCfg, stageIdx) {
    if (!wordCfg) return -1e9;
    const strat = STAGE_STRATEGIES[stageIdx] || STAGE_STRATEGIES[1];
    const id = Number(wordCfg.id) || 0;
    const wid = Number(wordCfg.weaponId) || 0;
    const q = Number(wordCfg.quality) || 0;
    const isWeaponUnlock = Number(wordCfg.type) === 1;

    // 1. 武器解锁词条：主武器绝对最优先
    if (isWeaponUnlock) {
      if (wid === strat.main[0]) return 100000;
      if (strat.main.includes(wid)) return 90000;
      return 30000 + q * 100;
    }

    // 2. 按关卡武器定位精准加权
    let score = q * 1000;
    if (strat.main.includes(wid)) score += 20000;
    else if (wid === 4 || wid === 5 || wid === 6) score += 5000;

    if (strat.wordPref === 'boomerang') {
      // 回旋镖 + 一阳指：极巨化(413) > 镖数(410/409) > 一指双辉(614)/超级光柱(613) > 攻速频率(412/411/404/610/609) > 延时(612/611) > 伤害/暴伤
      const bonus = { 413: 15000, 410: 13000, 409: 11000, 614: 12000, 613: 11500, 412: 9500, 411: 9000, 610: 8800, 609: 8200, 612: 8000, 404: 7500, 611: 7200, 402: 6000, 602: 5800, 408: 5500, 608: 5400 };
      score += bonus[id] || 0;
    } else if (strat.wordPref === 'blade_size_speed') {
      // 2关：主旋转刀锋（体积与转数）
      const bonus = { 513: 15000, 512: 14000, 511: 12000, 504: 11500, 503: 10000, 510: 9500, 509: 8500, 502: 6500, 508: 6000, 506: 5500 };
      score += bonus[id] || 0;
    } else if (strat.wordPref === 'blade_size_count') {
      // 10关：主旋转刀锋（体积与数量）
      const bonus = { 513: 15000, 512: 14000, 510: 13500, 511: 12000, 509: 11500, 504: 9000, 503: 7500, 502: 6500, 508: 6000 };
      score += bonus[id] || 0;
    } else {
      // 4/6/7关：主旋转刀锋均衡
      const bonus = { 513: 15000, 512: 13500, 510: 13000, 511: 11500, 509: 11000, 504: 9500, 503: 8000, 502: 6500, 508: 6000 };
      score += bonus[id] || 0;
    }
    return score;
  }

  function collectLiveSegments(env, game) {
    const { bc, cfgData } = env;
    const segs = (game.unitManager && game.unitManager.monsterSegmentList) || [];
    const gameW = Number(bc.GameWidth) || 720;
    const wallW = Number(bc.WallWidth) || 620;
    const wallH = Number(bc.WallHeight) || 1100;
    const left = gameW / 2 - wallW / 2 - 20;
    const right = gameW / 2 + wallW / 2 + 20;
    const out = [];
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (!seg || seg.isDestroy) continue;
      const info = seg.info || (w.DragonTDMonsterSegmentInfoComponent ? seg.getComponent(w.DragonTDMonsterSegmentInfoComponent) : null);
      if (!info || info.isDead) continue;
      const hp = typeof info.getHp === 'function' ? Number(info.getHp()) : 1;
      if (!(hp > 0)) continue;
      const pos = typeof info.getPosition === 'function' ? info.getPosition() : seg.position;
      if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) continue;
      // 过滤尚未进入画面内的蛇节
      if (pos.x < left || pos.x > right || pos.y < -20 || pos.y > wallH + 120) continue;
      const boxId = Number(info.boxId) || 0;
      const boxCfg = boxId > 0 && cfgData.DragonTDBoxConfig ? cfgData.DragonTDBoxConfig[boxId] : null;
      const boxPriority = boxId > 0 ? (Number(boxCfg && (boxCfg.type || boxCfg.quality)) || boxId) : 0;
      out.push({ x: pos.x, y: pos.y, hp, boxId, boxPriority, segIndex: Number(info.segIndex) || 0 });
    }
    return out;
  }

  function applyBattleControl(env, game, levelId) {
    const { bc } = env;
    const player = game.unitManager && game.unitManager.player;
    if (!player || !player.position || !game.commandComponent) return;

    const now = Date.now();
    if (now - state.lastAimAt < 100) return;
    state.lastAimAt = now;

    const p = player.position;
    const gameW = Number(bc.GameWidth) || 720;
    const wallW = Number(bc.WallWidth) || 620;
    const minX = gameW / 2 - wallW / 2 + 24;
    const maxX = gameW / 2 + wallW / 2 - 24;
    const attackMode = Number(game.levelComponent && game.levelComponent.attackMode) || 1;
    const segs = collectLiveSegments(env, game);
    if (!segs.length) return;

    if (attackMode === 2) {
      // 360° 中心炮台模式（2/4/6/7/10关等）：实时锁定最优宝箱 / 贴脸威胁
      // 1. 优先处理贴脸威胁（距离玩家 < 165px 的蛇节）
      let urgent = null, urgentDist = 1e9;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < 165 && d < urgentDist) { urgentDist = d; urgent = s; }
      }
      if (urgent) {
        game.commandComponent.onTouchPlayer({ x: urgent.x, y: urgent.y });
        return;
      }

      // 2. 主动找箱子打：综合血量低（最快开箱滚雪球）、距离近、射线无高血量遮挡
      const boxes = segs.filter((s) => s.boxId > 0);
      if (boxes.length > 0) {
        let best = boxes[0], bestScore = -1e12;
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          const dx = b.x - p.x, dy = b.y - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          // 检测从玩家到该箱子的射线上是否有其他蛇节挡在前面
          let blockedCount = 0;
          const ux = dx / dist, uy = dy / dist;
          for (let j = 0; j < segs.length; j++) {
            const o = segs[j];
            if (o === b) continue;
            const ox = o.x - p.x, oy = o.y - p.y;
            const proj = ox * ux + oy * uy;
            if (proj > 20 && proj < dist - 28) {
              const perp = Math.abs(ox * uy - oy * ux);
              if (perp < 34) blockedCount++;
            }
          }
          // 越低血量、越近、越无遮挡的箱子得分越高
          const sc = 100000 - Math.log2(b.hp + 1) * 9000 - dist * 18 - blockedCount * 14000 + b.boxPriority * 800;
          if (sc > bestScore) { bestScore = sc; best = b; }
        }
        game.commandComponent.onTouchPlayer({ x: best.x, y: best.y });
        return;
      }

      // 3. 场上暂时没有箱子：打离玩家最近且血量最低的蛇节，尽快推进把下一个箱子拉出来
      let target = segs[0], bestScore = -1e12;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const dist = Math.hypot(s.x - p.x, s.y - p.y);
        const sc = -dist * 2.5 - Math.log2(s.hp + 1) * 400;
        if (sc > bestScore) { bestScore = sc; target = s; }
      }
      game.commandComponent.onTouchPlayer({ x: target.x, y: target.y });
      return;
    }

    // 底部左右移动向上射击模式（1/3/5/8/9关等）：实时走位对准箱子与底部威胁
    const above = segs.filter((s) => s.y < p.y - 10);
    const pool = above.length ? above : segs;

    // 1. 紧急防漏：有蛇节逼近底部防线（距离玩家 y < 220）优先移动到它正下方击退
    let danger = null, maxY = -1e9;
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      if (s.y > p.y - 220 && s.y > maxY) { maxY = s.y; danger = s; }
    }
    if (danger) {
      const tx = Math.max(minX, Math.min(maxX, danger.x));
      game.commandComponent.onTouchPlayer({ x: tx, y: p.y });
      return;
    }

    // 2. 主动找箱子打：优先选正下方无遮挡、血量最低、位置偏下（最容易直接打爆）的箱子
    const boxes = pool.filter((s) => s.boxId > 0);
    if (boxes.length > 0) {
      let best = boxes[0], bestScore = -1e12;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        let blockedBelow = 0;
        for (let j = 0; j < pool.length; j++) {
          const o = pool[j];
          if (o === b) continue;
          if (o.y > b.y + 20 && Math.abs(o.x - b.x) < 40) blockedBelow++;
        }
        const moveDist = Math.abs(b.x - p.x);
        const sc = 100000 - blockedBelow * 16000 - Math.log2(b.hp + 1) * 8500 + b.y * 22 - moveDist * 6 + b.boxPriority * 800;
        if (sc > bestScore) { bestScore = sc; best = b; }
      }
      const tx = Math.max(minX, Math.min(maxX, best.x));
      game.commandComponent.onTouchPlayer({ x: tx, y: p.y });
      return;
    }

    // 3. 场上无箱子：对准最靠下（最接近底部）且血量较低的蛇节输出
    let target = pool[0], bestScore = -1e12;
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      const sc = s.y * 3 - Math.log2(s.hp + 1) * 350 - Math.abs(s.x - p.x) * 0.4;
      if (sc > bestScore) { bestScore = sc; target = s; }
    }
    const tx = Math.max(minX, Math.min(maxX, target.x));
    game.commandComponent.onTouchPlayer({ x: tx, y: p.y });
  }

  async function tick(token) {
    if (!alive(token)) return;
    state.busy = true;
    try {
      const host = w.__YD_DRAGONT_CONSOLE_HOST__;
      if (host && typeof host.canRun === 'function' && !host.canRun()) throw Error('密卷伏龙功能已停止或区服切换');
      const env = getEnv();
      const { g, cfgData, model, mgr } = env;
      if (!model.isOpen()) throw Error('密卷伏龙活动当前未开启');

      const game = mgr.battle;

      // 1. 正在战斗内：处理开局提示、选词条、结算、复活、倍速、走位/瞄准
      if (game && !game.isDestroy) {
        const levelId = Number((game.levelComponent && game.levelComponent.levelId) || state.curLevel) || 1;
        state.curLevel = levelId;
        const stageIdx = stageIdxOf(levelId);
        const vm = game.viewManager;

        // 1a. 胜利结算页
        const winView = vm && w.DragonTDSettleWinViewComponent ? vm.getComponent(w.DragonTDSettleWinViewComponent) : null;
        if (winView && !winView.isDestroy) {
          if (Date.now() - state.lastSettleAt > 700) {
            state.lastSettleAt = Date.now();
            log('✅ ' + modeNameOf(levelId) + '第' + stageIdx + '关通关！退出结算继续下一关');
            winView.onConfirmBtnClick();
          }
          return;
        }

        // 1b. 失败结算页
        const failView = vm && w.DragonTDSettleFailViewComponent ? vm.getComponent(w.DragonTDSettleFailViewComponent) : null;
        if (failView && !failView.isDestroy) {
          if (Date.now() - state.lastSettleAt > 700) {
            state.lastSettleAt = Date.now();
            state.retriesMap[levelId] = (state.retriesMap[levelId] || 0) + 1;
            log('⚠ ' + modeNameOf(levelId) + '第' + stageIdx + '关未通关（第 ' + state.retriesMap[levelId] + ' 次失败）');
            failView.onConfirmBtnClick();
          }
          return;
        }

        // 1c. 复活弹窗
        const revView = vm && w.DragonTDRevivalViewComponent ? vm.getComponent(w.DragonTDRevivalViewComponent) : null;
        if (revView && !revView.isDestroy && !revView._requesting) {
          const revCost = revView.reviveComponent && revView.reviveComponent.getReviveCost();
          if (cfg.freeRevive && !revCost && revView.reviveComponent && revView.reviveComponent.canRevive()) {
            log('触发免费复活，继续战斗');
            revView.onRevivalBtnClick();
          } else {
            log('无免费复活次数，放弃复活（不消耗复活道具）');
            revView.onGiveUpBtnClick();
          }
          return;
        }

        // 1d. 词条/武器选择弹窗（未出本关核心武器词条时可适当刷新）
        const wsView = vm && w.DragonTDWordSelectViewComponent ? vm.getComponent(w.DragonTDWordSelectViewComponent) : null;
        if (wsView && !wsView.isDestroy) {
          if (wsView.isInteractable() && Array.isArray(wsView._curWords) && wsView._curWords.length > 0 && Date.now() - state.lastWordActionAt > 450) {
            state.lastWordActionAt = Date.now();
            const wMap = cfgData.DragonTDWordConfig || {};
            const strat = STAGE_STRATEGIES[stageIdx] || STAGE_STRATEGIES[1];
            const wrc = wsView.wordRefreshComponent;

            // 判断是否需要刷新：本轮 3 个选项均无本关核心武器词条
            let shouldRefresh = false;
            let refreshCost = null;
            if (cfg.autoRefresh && wrc && typeof wsView.isShowRefreshGroup === 'function' && wsView.isShowRefreshGroup()) {
              const isWeaponPop = typeof wsView.isWeaponWord === 'function' && wsView.isWeaponWord();
              const hasCoreInChoices = wsView._curWords.some((wid) => {
                const wc = wMap[wid];
                return wc && strat.main.includes(Number(wc.weaponId));
              });
              const haveMap = wrc.haveWeaponMap;
              const missingCoreWeapon = isWeaponPop && strat.main.some((mw) => !(haveMap && typeof haveMap.has === 'function' && haveMap.has(mw)));
              const needCore = isWeaponPop ? (missingCoreWeapon && !hasCoreInChoices) : !hasCoreInChoices;
              const perBoxLimit = isWeaponPop ? Math.max(Number(cfg.maxRefreshPerBox) || 0, 2) : (Number(cfg.maxRefreshPerBox) || 0);
              const usedInBox = Number(wrc.refreshCount) || 0;
              if (needCore && usedInBox < perBoxLimit) {
                refreshCost = typeof wrc.getRefreshCost === 'function' ? wrc.getRefreshCost() : null;
                if (!refreshCost) {
                  shouldRefresh = true;
                } else if (cfg.useRefreshItem) {
                  const maxTickets = Math.max(0, Number(cfg.maxTicketsPerRun != null ? cfg.maxTicketsPerRun : 6));
                  const ownedTickets = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(refreshCost.id)) || 0;
                  if (ownedTickets >= refreshCost.count && state.ticketsUsedInRun + refreshCost.count <= maxTickets) {
                    shouldRefresh = true;
                  }
                }
              }
            }

            if (shouldRefresh) {
              const isFree = !refreshCost;
              if (!isFree) state.ticketsUsedInRun += Number(refreshCost.count) || 1;
              log('自动刷新词条（' + (isFree ? '免费' : ('耗券×' + refreshCost.count + ' · 本局 ' + state.ticketsUsedInRun + '/' + cfg.maxTicketsPerRun)) + ' · 寻找本关核心武器技能）');
              wsView.setRequesting(true);
              wrc.requestRefresh(isFree, (newWords) => {
                if (wsView.isDestroy) return;
                wsView.setRequesting(false);
                wsView.updateWordList(newWords);
                wsView.updateCostUI();
                wsView.wordList.selectedIndex = -1;
                wsView.playRefreshAnim();
              }, () => {
                if (!wsView.isDestroy) wsView.setRequesting(false);
              });
              return;
            }

            let bestIdx = 0, bestScore = -1e12;
            for (let i = 0; i < wsView._curWords.length; i++) {
              const wc = wMap[wsView._curWords[i]];
              const sc = scoreWord(wc, stageIdx);
              if (sc > bestScore) { bestScore = sc; bestIdx = i; }
            }
            const pickedId = wsView._curWords[bestIdx];
            const pickedCfg = wMap[pickedId];
            if (pickedCfg) {
              if (Number(pickedCfg.type) !== 1) state.boxSelectCount++;
              log('自动选词条：' + T(cfgData, pickedCfg.name) + '（' + modeNameOf(levelId) + '第' + stageIdx + '关 · 已开箱 ' + state.boxSelectCount + ' 次）');
              wsView.onWordListClick({ itemIndex: bestIdx, item: { wordConfig: pickedCfg } });
            }
          }
          return;
        }

        // 1e. 开局提示阶段
        const phase = game.stateComponent ? game.stateComponent.phase : 0;
        if (phase === 1) {
          const rc = game.reconnectComponent;
          if (!rc || !rc.isReconnect() || rc.isAllArrived()) {
            try { game.commandComponent.onStartTipClosed(); } catch (_) {}
          }
          state.action = modeNameOf(levelId) + '第' + stageIdx + '关 · 开局准备中…';
          renderStatus();
          return;
        }

        // 1f. 战斗进行中：设置倍速 + 按本关攻略走位/瞄准
        if (phase === 2 && game.stateComponent.isInCombat()) {
          try {
            const speedMap = env.bc.GameSpeed || {};
            const maxSpdKey = Math.max(...Object.keys(speedMap).map(Number).filter((n) => n > 0), 1);
            const wantSpd = Math.min(Number(cfg.speed) || 3, maxSpdKey);
            if (game.gameSpeedComponent && game.gameSpeedComponent.gameSpeedLevel !== wantSpd) {
              game.gameSpeedComponent.setGameSpeed(wantSpd);
            }
          } catch (_) {}
          applyBattleControl(env, game, levelId);
          const kills = game.levelComponent ? game.levelComponent.getAllBeKillMonsterSegmentCount() : 0;
          state.action = '战斗中：' + modeNameOf(levelId) + '第' + stageIdx + '关 · 已击破 ' + kills + ' 节 · 开箱 ' + state.boxSelectCount + ' 次';
          renderStatus();
          return;
        }

        state.action = modeNameOf(levelId) + '第' + stageIdx + '关 · 阶段 ' + phase;
        renderStatus();
        return;
      }

      // 2. 战斗外：顺手领体力池 + 选下一未通关关卡 + 自动配装 + 开战
      const act = model.getActivityData && model.getActivityData();
      if (cfg.autoClaimEnergy && act && typeof act.calculatePoolEnergyCount === 'function' && act.calculatePoolEnergyCount() > 0) {
        try {
          g.OpenBoxActivityModel.sendActivityReward(act.id, 2, null);
          log('已领取密卷伏龙体力池体力');
          await sleep(300);
        } catch (_) {}
      }

      const nextLevel = findNextUnpassedLevel(model);
      if (!nextLevel) {
        stop('🎉 所选模式（' + (MODE_LABELS[cfg.mode] || cfg.mode) + '）已全部通关！');
        return;
      }

      const fails = state.retriesMap[nextLevel] || 0;
      if (fails > Number(cfg.maxRetries || 2)) {
        stop('⚠ ' + modeNameOf(nextLevel) + '第' + stageIdxOf(nextLevel) + '关已连续失败 ' + fails + ' 次，已安全停止，请提升武器/属性后再试');
        return;
      }

      const energyId = Number(cfgData.DragonTDBaseConfig && cfgData.DragonTDBaseConfig.energy) || 15470005;
      const costEnergy = Number(cfgData.DragonTDBaseConfig && cfgData.DragonTDBaseConfig.gameCost) || 10;
      const curEnergy = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(energyId)) || 0;
      if (curEnergy < costEnergy) {
        stop('体力不足（当前 ' + curEnergy + '/' + costEnergy + '），已停止');
        return;
      }

      const okEquip = await equipWeaponsForLevel(env, nextLevel, token);
      if (!okEquip || !alive(token)) return;

      const sIdx = stageIdxOf(nextLevel);
      state.curLevel = nextLevel;
      state.boxSelectCount = 0;
      state.ticketsUsedInRun = 0;
      state.aimFlip = 0;
      log('开始闯关：' + modeNameOf(nextLevel) + '第' + sIdx + '关（' + STAGE_STRATEGIES[sIdx].label + '）');

      const started = await new Promise((resolve) => {
        let settled = false;
        const tm = setTimeout(() => { if (!settled) { settled = true; resolve(false); } }, 6000);
        try {
          model.requestStartGame(nextLevel, (ok) => {
            if (!settled) { settled = true; clearTimeout(tm); resolve(!!ok); }
          });
        } catch (_) {
          if (!settled) { settled = true; clearTimeout(tm); resolve(false); }
        }
      });
      if (!started) throw Error('进入' + modeNameOf(nextLevel) + '第' + sIdx + '关失败（请确认体力足够或无未结束战斗）');
    } catch (e) {
      stop('停止：' + (e && e.message || String(e)));
      return;
    } finally {
      state.busy = false;
      renderStatus();
      if (alive(token)) state.timer = setTimeout(() => tick(token), 120);
    }
  }

  function stop(reason) {
    state.running = false;
    state.token++;
    clearTimeout(state.timer);
    state.timer = null;
    log(reason || '已停止密卷伏龙全自动');
  }

  function renderStatus() {
    const host = w.__YD_DRAGONT_CONSOLE_HOST__;
    if (host && typeof host.onStatus === 'function') host.onStatus({ running: state.running, action: state.action });
    if (!state.panel) return;
    const st = state.panel.querySelector('[data-dt-status]');
    const lg = state.panel.querySelector('[data-dt-logs]');
    const bStart = state.panel.querySelector('[data-dt-start]');
    if (st) st.textContent = (state.running ? '运行中 · ' : '已停止 · ') + state.action;
    if (lg) { lg.textContent = state.logs.slice(-40).join('\n'); lg.scrollTop = lg.scrollHeight; }
    if (bStart) bStart.disabled = state.running || state.busy;
  }

  function openPanel() {
    if (state.panel) { state.panel.style.display = 'block'; renderStatus(); return; }
    const panel = w.document.createElement('section');
    state.panel = panel;
    panel.id = 'yd_dragontd_panel';
    panel.style.cssText = 'position:fixed;right:18px;top:40px;width:min(500px,94vw);max-height:88vh;overflow:auto;z-index:2147483001;background:#121f1c;color:#e3efe9;border:1px solid #6db8a0;border-radius:14px;padding:15px;box-shadow:0 12px 45px #000a;font:13px/1.5 system-ui;box-sizing:border-box';
    const guideHtml = Object.keys(STAGE_STRATEGIES).map((k) => '<div>• ' + STAGE_STRATEGIES[k].label + '</div>').join('');
    panel.innerHTML =
      '<div data-dt-drag style="display:flex;justify-content:space-between;align-items:center;cursor:move;margin-bottom:8px">' +
        '<b style="font-size:17px;color:#9cf2d4">密卷伏龙 · 全自动闯关（普通/困难/地狱）</b>' +
        '<button data-dt-hide type="button" style="padding:4px 10px;border:1px solid #5f8c7d;border-radius:6px;background:#1f3831;color:#dff5ec;cursor:pointer">收起</button>' +
      '</div>' +
      '<div data-dt-status style="padding:8px 10px;border-radius:8px;background:#1b2f2a;color:#ffe6a8;margin-bottom:10px">未启动</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px">' +
        '<label>闯关范围：<select data-dt-mode style="background:#0d1714;color:#eaf6f0;border:1px solid #486e62;border-radius:6px;padding:5px 8px">' +
          '<option value="all">普通 → 困难 → 地狱（自动全通30关）</option>' +
          '<option value="1">仅普通模式（1-10关）</option>' +
          '<option value="2">仅困难模式（11-20关）</option>' +
          '<option value="3">仅地狱模式（21-30关）</option>' +
        '</select></label>' +
        '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center">' +
          '<label>倍速：<select data-dt-speed style="background:#0d1714;color:#eaf6f0;border:1px solid #486e62;border-radius:6px;padding:4px 7px"><option value="1">1倍</option><option value="2">2倍</option><option value="3">3倍</option></select></label>' +
          '<label>单关失败重试：<input data-dt-retry type="number" min="0" max="10" style="width:52px;background:#0d1714;color:#eaf6f0;border:1px solid #486e62;border-radius:6px;padding:4px 6px"> 次</label>' +
        '</div>' +
        '<div style="font-size:12px;color:#9fd8c4;background:#0e1916;border:1px solid #2e4a41;border-radius:6px;padding:6px 8px">配装规则：1号位必带弓箭 + 本关核心武器，自动用最强已解锁秘卷补满 6 格；局内词条仍优先强化本关主武器</div>' +
        '<label><input data-dt-refresh type="checkbox"> 未出本关核心武器技能时自动刷新（优先用免费刷新）</label>' +
        '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding-left:18px">' +
          '<label><input data-dt-ticket type="checkbox"> 允许用刷新券</label>' +
          '<label>单箱最多刷 <input data-dt-refbox type="number" min="0" max="5" style="width:44px;background:#0d1714;color:#eaf6f0;border:1px solid #486e62;border-radius:6px;padding:3px 5px"> 次</label>' +
          '<label>单局上限 <input data-dt-refticket type="number" min="0" max="50" style="width:48px;background:#0d1714;color:#eaf6f0;border:1px solid #486e62;border-radius:6px;padding:3px 5px"> 张</label>' +
        '</div>' +
        '<label><input data-dt-revive type="checkbox"> 失败时自动使用免费复活（绝不消耗付费复活道具）</label>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-bottom:10px">' +
        '<button data-dt-start type="button" style="flex:1;padding:9px;border:1px solid #7fe0b2;border-radius:8px;background:#1d593b;color:#fff;font-weight:bold;cursor:pointer">开始全自动闯关</button>' +
        '<button data-dt-stop type="button" style="padding:9px 16px;border:1px solid #e0827a;border-radius:8px;background:#6b2924;color:#ffeceb;font-weight:bold;cursor:pointer">停止</button>' +
      '</div>' +
      '<details style="margin-bottom:8px;padding:7px 10px;border:1px solid #2e4a41;border-radius:8px;background:#0e1916"><summary style="cursor:pointer;color:#9fd8c4;font-weight:bold">查看内置 1-10 关武器与卡箱子走位表</summary><div style="font-size:11px;color:#b8d4c8;margin-top:6px;line-height:1.6">' + guideHtml + '</div></details>' +
      '<pre data-dt-logs style="margin:0;padding:8px;height:150px;overflow:auto;background:#08100e;border:1px solid #263d36;border-radius:8px;font:11px/1.55 monospace;color:#b7d9cc;white-space:pre-wrap"></pre>';
    w.document.body.appendChild(panel);

    const f = (s) => panel.querySelector(s);
    f('[data-dt-mode]').value = String(cfg.mode || 'all');
    f('[data-dt-speed]').value = String(cfg.speed || 3);
    f('[data-dt-retry]').value = String(cfg.maxRetries != null ? cfg.maxRetries : 2);
    f('[data-dt-refresh]').checked = cfg.autoRefresh !== false;
    f('[data-dt-ticket]').checked = cfg.useRefreshItem !== false;
    f('[data-dt-refbox]').value = String(cfg.maxRefreshPerBox != null ? cfg.maxRefreshPerBox : 1);
    f('[data-dt-refticket]').value = String(cfg.maxTicketsPerRun != null ? cfg.maxTicketsPerRun : 6);
    f('[data-dt-revive]').checked = cfg.freeRevive !== false;

    function readUi() {
      cfg.mode = f('[data-dt-mode]').value || 'all';
      cfg.speed = Math.max(1, Math.min(3, Number(f('[data-dt-speed]').value) || 3));
      cfg.maxRetries = Math.max(0, Math.min(10, Number(f('[data-dt-retry]').value) || 0));
      cfg.autoRefresh = !!f('[data-dt-refresh]').checked;
      cfg.useRefreshItem = !!f('[data-dt-ticket]').checked;
      cfg.maxRefreshPerBox = Math.max(0, Math.min(5, Number(f('[data-dt-refbox]').value) || 0));
      cfg.maxTicketsPerRun = Math.max(0, Math.min(50, Number(f('[data-dt-refticket]').value) || 0));
      cfg.freeRevive = !!f('[data-dt-revive]').checked;
      saveCfg();
    }

    f('[data-dt-start]').onclick = () => {
      if (state.running || state.busy) return;
      readUi();
      try { getEnv(); } catch (e) { log(e.message); return; }
      state.running = true;
      state.retriesMap = {};
      state.boxSelectCount = 0;
      state.ticketsUsedInRun = 0;
      const tok = ++state.token;
      log('启动密卷伏龙全自动：' + (MODE_LABELS[cfg.mode] || cfg.mode));
      tick(tok);
    };
    f('[data-dt-stop]').onclick = () => stop('手动停止');
    f('[data-dt-hide]').onclick = () => { panel.style.display = 'none'; };

    const dh = f('[data-dt-drag]');
    let drag = false, dx = 0, dy = 0;
    dh.onmousedown = (e) => { if (e.target.tagName === 'BUTTON') return; drag = true; const r = panel.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; panel.style.right = 'auto'; panel.style.left = r.left + 'px'; panel.style.top = r.top + 'px'; };
    w.addEventListener('mousemove', (e) => { if (!drag) return; panel.style.left = (e.clientX - dx) + 'px'; panel.style.top = (e.clientY - dy) + 'px'; });
    w.addEventListener('mouseup', () => { drag = false; });

    renderStatus();
  }

  w.YDDragonTD = {
    version: 'dragontd-v5',
    openPanel,
    stop,
    dispose() { stop('脚本已更新'); if (state.panel) state.panel.remove(); state.panel = null; },
    getStatus() { return { running: state.running, action: state.action, curLevel: state.curLevel }; }
  };
  openPanel();
})(window);
