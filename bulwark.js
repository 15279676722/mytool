(function (w) {
  'use strict';
  if (w.YDBulwark) w.YDBulwark.dispose();
  const KEY = 'yd_bulwark_strategy_v1';
  const DEFAULT_ORDER = [11,10,23,22,4,1,2,12,25,13,24,3,19,27,31,34,35,15,14,20,21,9,18,30,26,32,33,7,6,29,28,5,17,16,8];
  const HERO_PALETTE = {
    1001: { name: '后羿', short: '羿', bg: '#2e6b57', border: '#7be3be' },
    1002: { name: '孙悟空', short: '猴', bg: '#735622', border: '#ffd27a' },
    1003: { name: '哪吒', short: '吒', bg: '#753430', border: '#ff968a' },
    1004: { name: '杨戬', short: '戬', bg: '#2c4c73', border: '#8ec4ff' },
    1005: { name: '雷震子', short: '雷', bg: '#503978', border: '#caa6ff' },
    1006: { name: '盘古', short: '古', bg: '#69442b', border: '#ffb784' },
    1101: { name: '巨灵神', short: '巨', bg: '#4e5c2b', border: '#c7e37b' }
  };
  const state = {
    busy: false, running: false, unconfirmed: false, mode: 'normal', opening: null,
    owner: null, actor: '', token: 0, timer: null, panel: null, logs: [],
    action: '未启动', refreshed: 0, lastRound: 0, rejected: new Set(), parkedNezha: new Set(),
    nezhaRetired: false, fullUnlockRelayoutDone: false, relayoutMoved: new Set(),
    lastChargeAt: 0, buyBusy: false, buyCooldownUntil: 0, elixirCooldownUntil: 0, reviveCooldownUntil: 0
  };
  const defaults = () => ({
    stopRound: 149,
    order: DEFAULT_ORDER.slice(),
    disabled: [],
    speed: 3,
    autoSkill: true,
    autoFire: true,
    autoLayout: true,
    autoRevive: true,
    refreshPerRound: 30,
    openingEnabled: false,
    openingTargets: [],
    openingDiamondLimit: 0,
    openingHeroes: '1003',
    openingContinue: true,
    blueprint: []
  });
  let cfg = defaults();
  try { Object.assign(cfg, JSON.parse(w.localStorage.getItem(KEY) || '{}')); } catch (_) {}

  function normalizeBlueprint(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set(), out = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const id = Number(item.id), row = Number(item.row), col = Number(item.col);
      if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(row) || !Number.isInteger(col)) continue;
      if (row < 0 || row >= 12 || col < 0 || col >= 12) continue;
      const k = row + ':' + col + ':' + id;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ id, row, col });
    }
    return out;
  }

  function normalize(raw, ids) {
    const c = Object.assign(defaults(), raw), valid = new Set(ids.map(Number));
    c.order = [...new Set((Array.isArray(c.order) ? c.order : DEFAULT_ORDER).map(Number).filter(id => valid.has(id)))];
    ids.forEach(id => { if (!c.order.includes(id)) c.order.push(id); });
    c.disabled = [...new Set((Array.isArray(c.disabled) ? c.disabled : []).map(Number).filter(id => valid.has(id)))];
    c.openingTargets = [...new Set((Array.isArray(c.openingTargets) ? c.openingTargets : []).map(Number).filter(id => valid.has(id)))];
    const openingLimit = Number(c.openingDiamondLimit);
    c.openingDiamondLimit = Number.isFinite(openingLimit) ? Math.max(0, Math.floor(openingLimit)) : 0;
    const validOH = ['1003', '1101,1003', '1101', '1001', '1002', '1005', '1004', '1006', '0'];
    c.openingHeroes = validOH.includes(String(c.openingHeroes)) ? String(c.openingHeroes) : '1003';
    c.stopRound = Math.max(1, Math.min(9999, Math.floor(Number(c.stopRound) || 149)));
    c.refreshPerRound = Math.max(0, Math.min(99, Math.floor(Number(c.refreshPerRound) || 0)));
    c.speed = [1, 2, 3].includes(Number(c.speed)) ? Number(c.speed) : 3;
    c.autoSkill = c.autoSkill !== false;
    c.autoFire = !!c.autoFire;
    c.autoLayout = c.autoLayout !== false;
    c.autoRevive = c.autoRevive !== false;
    c.openingEnabled = !!c.openingEnabled;
    c.openingContinue = c.openingContinue !== false;
    c.blueprint = normalizeBlueprint(c.blueprint);
    return c;
  }

  function game() {
    const g = w.GameGlobalYDXZ;
    if (!g || !g.BulwarkModel) throw Error('请先进入上古战场玩法');
    return g;
  }
  function text(g, key) { return String((g.Config.KnightsLangConfig || {})[key] || key || ''); }
  function heroName(g, heroId) {
    const id = Number(heroId);
    const hc = g && g.Config && g.Config.BulwarkHeroConfig && g.Config.BulwarkHeroConfig[id];
    const row = hc && (hc[1] || Object.values(hc)[0]);
    if (row && row.name) return text(g, row.name);
    return (HERO_PALETTE[id] && HERO_PALETTE[id].name) || ('神灵#' + id);
  }
  function heroCatalog(g) {
    const raw = (g && g.Config && g.Config.BulwarkHeroConfig) || {};
    const ids = Object.keys(raw).map(Number).filter(id => id > 0).sort((a, b) => a - b);
    const list = ids.length ? ids : [1001, 1002, 1005, 1003, 1101, 1004, 1006];
    return list.map(id => {
      const p = HERO_PALETTE[id] || { name: '神灵#' + id, short: String(id).slice(-1), bg: '#35505e', border: '#8ec4db' };
      const name = heroName(g, id);
      const cells = footprint(g, { id, level: 1 }, 0, 0);
      return { id, name, short: name.slice(0, 1) || p.short, bg: p.bg, border: p.border, cells: cells.length || 1 };
    });
  }
  function catalog(g) {
    return Object.values(g.Config.BulwarkAbilityConfig || {}).map(a => ({
      id: Number(a.id), name: text(g, a.name), desc: text(g, a.desc),
      limit: Number(a.limit), heroId: Number(a.param && a.param.id) || 0
    }));
  }
  function cleanCfg(g) { cfg = normalize(cfg, catalog(g).map(a => a.id)); return cfg; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function log(t) {
    state.action = t;
    state.logs.push('[' + new Date().toLocaleTimeString() + '] ' + t);
    if (state.logs.length > 120) state.logs.shift();
    renderStatus();
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function alive(token) { return state.running && token === state.token; }
  function uidPos(row, col) { return (row << 16) | col; }
  function decode(pos) { return { row: (pos >> 16) & 65535, col: pos & 65535 }; }

  function footprint(g, hero, row, col) {
    const hc = ((g && g.Config && g.Config.BulwarkHeroConfig || {})[hero.id] || {})[hero.level || 1]
      || Object.values(((g && g.Config && g.Config.BulwarkHeroConfig || {})[hero.id] || {}))[0];
    const shape = (g && g.Config && g.Config.BulwarkShapeConfig || {})[hero.shapeId || (hc && hc.shapeId)];
    if (!shape || !Array.isArray(shape.shape)) return [{ row, col }];
    return shape.shape.map(p => ({ row: row + Number(p[0]), col: col + Number(p[1]) }));
  }
  function hasReachedTarget(round, target) { return Number(round) > Number(target); }
  function chooseAbility(offered, c, counts, definitions) {
    const disabled = new Set(c.disabled), rank = new Map(c.order.map((id, i) => [id, i]));
    return offered.map(x => Number(x && typeof x === 'object' ? x.id : x)).filter(id => {
      const a = definitions[id];
      return a && !disabled.has(id) && (Number(a.limit) < 0 || Number(counts[id] || 0) < Number(a.limit));
    }).sort((a, b) => (rank.has(a) ? rank.get(a) : 1e9) - (rank.has(b) ? rank.get(b) : 1e9) || a - b)[0] || null;
  }
  function openingChoice(offered, targets) {
    const ids = offered.map(x => Number(x && typeof x === 'object' ? x.id : x)).filter(id => id > 0);
    return { ids, matched: ids.filter(id => targets.includes(id)), fallback: ids[0] || null };
  }
  function board(g, m) {
    const base = g.Config.BulwarkBaseConfig, unlocked = new Set(m.getunlockGrids().map(Number)), heroes = (m.info.heroInfos || []), deployed = heroes.filter(h => Number(h.id) > 0 && h.pos >= 0), occupied = new Set();
    deployed.forEach(h => { const p = decode(h.pos); footprint(g, h, p.row, p.col).forEach(pt => occupied.add(uidPos(pt.row, pt.col))); });
    return { base, unlocked, heroes, deployed, occupied };
  }

  function blueprintCoveredCells(g, blueprint, ignoreIndex = -1) {
    const map = new Map();
    (blueprint || []).forEach((slot, idx) => {
      if (idx === ignoreIndex) return;
      footprint(g, { id: slot.id, level: 1 }, slot.row, slot.col).forEach(pt => {
        map.set(uidPos(pt.row, pt.col), { slot, idx });
      });
    });
    return map;
  }
  function canPlaceBlueprintItem(g, blueprint, id, row, col) {
    const base = (g && g.Config && g.Config.BulwarkBaseConfig) || { maxRow: 7, maxCol: 5 };
    const maxRow = Number(base.maxRow) || 7, maxCol = Number(base.maxCol) || 5;
    const cells = footprint(g, { id, level: 1 }, row, col);
    if (!cells.length || cells.some(p => p.row < 0 || p.col < 0 || p.row >= maxRow || p.col >= maxCol)) return false;
    const covered = blueprintCoveredCells(g, blueprint);
    return !cells.some(p => covered.has(uidPos(p.row, p.col)));
  }
  function buildDefaultBlueprint(g, withWukong = true) {
    const base = (g && g.Config && g.Config.BulwarkBaseConfig) || { maxRow: 7, maxCol: 5 };
    const maxRow = Number(base.maxRow) || 7, maxCol = Number(base.maxCol) || 5;
    const bp = [];
    if (withWukong) {
      // 优先匹配截图站位：孙悟空占 D2(1,3), E2(1,4), E3(2,4)
      const targetCells = new Set([uidPos(1, 3), uidPos(1, 4), uidPos(2, 4)]);
      let best = null;
      for (let r = 0; r < maxRow; r++) {
        for (let c = 0; c < maxCol; c++) {
          if (!canPlaceBlueprintItem(g, bp, 1002, r, c)) continue;
          const cells = footprint(g, { id: 1002, level: 1 }, r, c);
          const overlap = cells.filter(pt => targetCells.has(uidPos(pt.row, pt.col))).length;
          const dist = Math.abs(r - 1) + Math.abs(c - 3);
          if (!best || overlap > best.overlap || (overlap === best.overlap && dist < best.dist)) {
            best = { id: 1002, row: r, col: c, overlap, dist };
          }
        }
      }
      if (best) bp.push({ id: 1002, row: best.row, col: best.col });
    }
    // 其余 32 格全铺后羿 (1001)
    for (let r = 0; r < maxRow; r++) {
      for (let c = 0; c < maxCol; c++) {
        if (canPlaceBlueprintItem(g, bp, 1001, r, c)) bp.push({ id: 1001, row: r, col: c });
      }
    }
    return bp;
  }
  function effectiveBlueprint(g, c) {
    if (c && Array.isArray(c.blueprint) && c.blueprint.length) return c.blueprint;
    return buildDefaultBlueprint(g, true);
  }
  function blueprintHeroIds(c) {
    if (c && Array.isArray(c.blueprint) && c.blueprint.length) {
      return [...new Set(c.blueprint.map(s => Number(s.id)).filter(n => n > 0))];
    }
    return [1001, 1002];
  }
  function maxHeroLevel(g, heroId) {
    const levels = Object.keys((g && g.Config && g.Config.BulwarkHeroConfig || {})[heroId] || { 6: 1 }).map(Number).filter(n => n > 0);
    return levels.length ? Math.max(...levels) : 6;
  }
  function count2x2Blocks(unlocked, maxRow, maxCol) {
    let n = 0;
    for (let r = 0; r < maxRow - 1; r++) {
      for (let c = 0; c < maxCol - 1; c++) {
        if (unlocked.has(uidPos(r, c)) && unlocked.has(uidPos(r + 1, c)) && unlocked.has(uidPos(r, c + 1)) && unlocked.has(uidPos(r + 1, c + 1))) n++;
      }
    }
    return n;
  }

  function placements(g, h, b, expand, preferCells) {
    const options = [], base = b.base, maxRow = Number(base.maxRow) || 7, maxCol = Number(base.maxCol) || 5;
    const centerR = (maxRow - 1) / 2, centerC = (maxCol - 1) / 2;
    const base2x2 = expand ? count2x2Blocks(b.unlocked, maxRow, maxCol) : 0;
    for (let row = 0; row < maxRow; row++) for (let col = 0; col < maxCol; col++) {
      const cells = footprint(g, h, row, col);
      if (!cells.length || cells.some(p => p.row < 0 || p.col < 0 || p.row >= maxRow || p.col >= maxCol)) continue;
      if (expand) {
        if (cells.some(p => b.unlocked.has(uidPos(p.row, p.col)))) continue;
        if (!cells.some(p => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([r, c]) => b.unlocked.has(uidPos(p.row + r, p.col + c))))) continue;
      } else if (cells.some(p => !b.unlocked.has(uidPos(p.row, p.col)) || b.occupied.has(uidPos(p.row, p.col)))) continue;
      let gain2x2 = 0;
      if (expand) {
        const nextSet = new Set(b.unlocked);
        cells.forEach(p => nextSet.add(uidPos(p.row, p.col)));
        gain2x2 = count2x2Blocks(nextSet, maxRow, maxCol) - base2x2;
      }
      const hitPref = preferCells ? cells.filter(p => preferCells.has(uidPos(p.row, p.col))).length : 0;
      const distance = cells.reduce((n, p) => n + Math.abs(p.row - centerR) + Math.abs(p.col - centerC), 0) / cells.length;
      options.push({ row, col, pos: uidPos(row, col), distance, hitPref, gain2x2 });
    }
    return options.sort((a, b) => (b.gain2x2 - a.gain2x2) || (b.hitPref - a.hitPref) || (a.distance - b.distance) || (a.row - b.row) || (a.col - b.col));
  }

  function isNezhaWorkerNeeded(g, m, c) {
    // 阶段二（后羿成型期）单向不可逆：一旦开始下哪吒或全盘满格后羿成型，本局永久不再新上哪吒
    if (state.nezhaRetired) return false;
    const b = board(g, m), bp = effectiveBlueprint(g, c);
    const maxRow = Number(b.base.maxRow) || 7, maxCol = Number(b.base.maxCol) || 5;
    // 场上 + 暂存区合并统计哪吒数量，绝不凑出第5个哪吒
    const ownedNezha = b.heroes.filter(h => Number(h.id) === 1003 && h.pos !== -1);
    const nezha6 = ownedNezha.filter(h => Number(h.level) >= 6).length;
    const targetCount = bp.length;
    const wantedSet = new Set(blueprintHeroIds(c));
    const deployedWanted = b.deployed.filter(h => wantedSet.has(Number(h.id)));
    if (deployedWanted.length >= targetCount) {
      state.nezhaRetired = true;
      return false;
    }
    // 35格全解锁后：只要场上已有 >=16 个6级后羿（不要求0个4/5级），或暂存区已有被换下的6级哪吒，即使中途重载脚本也立刻锁入阶段二
    if (b.unlocked.size >= maxRow * maxCol) {
      const hy6 = b.deployed.filter(h => Number(h.id) === 1001 && Number(h.level) >= 6).length;
      const stagedNz6 = b.heroes.some(h => Number(h.id) === 1003 && h.pos === -2 && Number(h.level) >= 6);
      if (hy6 >= 16 || (stagedNz6 && hy6 >= 10)) {
        state.nezhaRetired = true;
        return false;
      }
    }
    // 仅在 4 只哪吒全部达到 6 级后停止打工招募（有 4/5 级哪吒时仍需继续拿哪吒合成到 4 只满级 6 级）
    if (nezha6 >= 4) return false;
    return true;
  }

  function findElixirCandidate(g, m, c, view) {
    // 丹药始终自动升至4级（丹药仅对 <4 级有效）；绝不对无法上阵/无法合成/无法暂存的刷新区卡浪费丹药！
    const b = board(g, m), wanted = new Set(blueprintHeroIds(c));
    const needNezha = isNezhaWorkerNeeded(g, m, c);
    const ownedNezha = b.heroes.filter(h => Number(h.id) === 1003 && h.pos !== -1);
    const deployedNezhaCount = b.deployed.filter(h => Number(h.id) === 1003).length;
    const stagedNezhaCount = b.heroes.filter(h => Number(h.id) === 1003 && h.pos === -2).length;
    const canStageNezha = needNezha && (ownedNezha.length < 4 || (!ownedNezha.some(x => Number(x.level) === 4) && stagedNezhaCount < 1));
    const wukong6 = b.heroes.some(h => Number(h.id) === 1002 && h.pos !== -1 && Number(h.level) >= 6);
    const freeStaging = getFreeStagingSlots(m, view);
    const canUseRefreshHero = (h) => {
      const id = Number(h.id);
      // 1. 升到4级后能否直接与场上/暂存区已有4级同卡合成？
      if (b.heroes.some(t => t.uid !== h.uid && Number(t.id) === id && Number(t.level) === 4)) return true;
      // 2. 棋盘能否直接放得下它？（哪吒已满4只上阵时不可再直接放第5只）
      if (!(id === 1003 && deployedNezhaCount >= 4) && placements(g, h, b, false).length > 0) return true;
      // 3. 后羿或未满4只的哪吒：即使棋盘满格，只要场上有可替换卡或可合成腾位的4/5级后羿，就能上阵
      if (id === 1001) {
        if (b.deployed.some(d => Number(d.id) === 1003 || !wanted.has(Number(d.id)))) return true;
        const depHy = b.deployed.filter(d => Number(d.id) === 1001);
        if (depHy.filter(d => Number(d.level) === 4).length >= 2 || depHy.filter(d => Number(d.level) === 5).length >= 2) return true;
      }
      if (id === 1003 && deployedNezhaCount < 4) {
        const depHy = b.deployed.filter(d => Number(d.id) === 1001);
        if (depHy.filter(d => Number(d.level) === 4).length >= 2 || depHy.filter(d => Number(d.level) === 5).length >= 2) return true;
      }
      // 4. 暂存区还有空位可以保存（哪吒未满4只，或需要1只4级暂存作为5->6合成素材）
      if (freeStaging > 0 && (id !== 1003 || canStageNezha)) return true;
      return false;
    };
    const canUpgrade = h => {
      const id = Number(h.id), lv = Number(h.level);
      if (lv >= 4 || id <= 0) return false;
      if (id === 1002 && wukong6) return false;
      if (!wanted.has(id) && !(id === 1003 && needNezha)) return false;
      // 刷新区(-1)的卡：先确认能出战/合成/暂存再用丹药，避免升完级又被刷新扔掉
      if (Number(h.pos) === -1 && !canUseRefreshHero(h)) return false;
      return true;
    };
    const deployedLow = b.deployed.filter(canUpgrade)
      .sort((a, b) => Number(a.id !== 1001) - Number(b.id !== 1001) || Number(b.level) - Number(a.level));
    if (deployedLow.length) return deployedLow[0];
    // 暂存区(-2)优先于刷新区(-1)升级
    const benchLow = b.heroes.filter(h => h.pos < 0 && canUpgrade(h))
      .sort((a, b) => Number(a.pos !== -2) - Number(b.pos !== -2) || Number(a.id !== 1001) - Number(b.id !== 1001) || Number(b.level) - Number(a.level));
    if (benchLow.length) return benchLow[0];
    return null;
  }

  function getFreeStagingSlots(m, view) {
    const used = (m.getStagingHeroInfoList ? m.getStagingHeroInfoList() : []).length;
    const list = view && view.stagingLayer && view.stagingLayer.stagingItemList;
    const unlocked = Array.isArray(list) && list.length ? list.filter(n => n && n.data && !n.data.isLock).length : 0;
    return Math.max(0, unlocked - used);
  }

  function planReady(g, m, c, view) {
    const b = board(g, m), bench = b.heroes.filter(h => h.pos < 0), refreshBench = b.heroes.filter(h => h.pos === -1);
    const bp = effectiveBlueprint(g, c);
    const wanted = blueprintHeroIds(c), wantedSet = new Set(wanted);
    const freeStaging = getFreeStagingSlots(m, view);
    const bpCells = new Set(blueprintCoveredCells(g, bp).keys());
    const wukongSlot = bp.find(s => s.id === 1002);
    const wukongCells = wukongSlot ? new Set(footprint(g, { id: 1002, level: 1 }, wukongSlot.row, wukongSlot.col).map(pt => uidPos(pt.row, pt.col))) : new Set();

    // 1. 优先用空地块扩格（优先凑 2x2 完整方块以方便前期放哪吒）
    for (const h of bench.filter(h => Number(h.id) === 0)) {
      for (const p of placements(g, h, b, true, bpCells)) {
        const key = 'expand:' + h.uid + ':' + p.pos;
        if (!state.rejected.has(key)) return { kind: '扩格', method: 'sendHeroUnlockGirdRequest', args: [h.uid, p.row, p.col], tag: 14708, key, hero: h, target: p };
      }
    }

    // 1.5 全格解锁（35/35）触发一次定向重排：确保悟空精准归位蓝图格 + 哪吒紧凑靠边消碎格
    const totalGridCells = (Number(b.base.maxRow) || 7) * (Number(b.base.maxCol) || 5);
    if (b.unlocked.size >= totalGridCells && !state.fullUnlockRelayoutDone) {
      const maxRow = Number(b.base.maxRow) || 7, maxCol = Number(b.base.maxCol) || 5;
      // 1.5a 悟空归位到蓝图精确格（若挡路卡无空位可挪，借暂存区中转一次）
      const depWk = b.deployed.filter(h => Number(h.id) === 1002);
      if (depWk.length === 1 && wukongSlot) {
        const wk = depWk[0], wkPos = uidPos(wukongSlot.row, wukongSlot.col);
        if (Number(wk.pos) !== wkPos) {
          const blockers = b.deployed.filter(h => {
            if (h.uid === wk.uid) return false;
            const dp = decode(h.pos);
            return footprint(g, h, dp.row, dp.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col)));
          });
          if (!blockers.length) {
            const key = 'relayout_wk:' + wk.uid + ':' + wkPos;
            if (!state.rejected.has(key)) return { kind: '全解锁重排·悟空归位', method: 'sendHeroChangePosRequest', args: [[wk.uid], [wkPos]], tag: 14704, key, hero: wk, target: { row: wukongSlot.row, col: wukongSlot.col, pos: wkPos } };
          } else {
            const rm = blockers[0];
            const alt = placements(g, rm, b, false).find(p => !footprint(g, rm, p.row, p.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col))));
            if (alt) {
              const key = 'relayout_wk_shift:' + rm.uid + ':' + alt.pos;
              if (!state.rejected.has(key)) return { kind: '全解锁重排·挪位给悟空', method: 'sendHeroChangePosRequest', args: [[rm.uid], [alt.pos]], tag: 14704, key, hero: rm, target: alt };
            }
            if (freeStaging > 0) {
              const key = 'relayout_wk_stage:' + rm.uid;
              if (!state.rejected.has(key)) return { kind: '全解锁重排·暂存腾悟空位', method: 'sendHeroChangePosRequest', args: [[rm.uid], [-2]], tag: 14704, key, hero: rm };
            }
          }
        }
      }
      // 1.5b 哪吒紧凑靠边对齐（把散在棋盘中间的2×2哪吒挪到角落/边缘空2×2，消除碎格）
      if (!state.nezhaRetired) {
        const edgeScore = (r, col) => ((r === 0 || r === maxRow - 2) ? 2 : 0) + ((col === 0 || col === maxCol - 2) ? 2 : 0) + (r % 2 === 0 ? 1 : 0);
        const depNz = b.deployed.filter(h => Number(h.id) === 1003 && !state.relayoutMoved.has(h.uid));
        for (const nz of depNz) {
          const curP = decode(nz.pos);
          const curScore = edgeScore(curP.row, curP.col);
          if (curScore >= 4) { state.relayoutMoved.add(nz.uid); continue; }
          const cands = placements(g, nz, b, false)
            .filter(p => !footprint(g, nz, p.row, p.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col))))
            .map(p => ({ p, sc: edgeScore(p.row, p.col) }))
            .sort((a, b) => b.sc - a.sc);
          if (cands.length && cands[0].sc > curScore) {
            const pick = cands[0].p;
            const key = 'relayout_nz:' + nz.uid + ':' + pick.pos;
            if (!state.rejected.has(key)) {
              state.relayoutMoved.add(nz.uid);
              return { kind: '全解锁重排·哪吒靠边对齐', method: 'sendHeroChangePosRequest', args: [[nz.uid], [pick.pos]], tag: 14704, key, hero: nz, target: pick };
            }
          }
          state.relayoutMoved.add(nz.uid);
        }
      }
      state.fullUnlockRelayoutDone = true;
      log('35格全解锁定向重排完成（悟空精准归位 + 哪吒靠边对齐）');
    }

    // 2. 孙悟空 (1002) 处理：只需要 1 个 6 级并站蓝图位 (默认 D2/E2/E3)，已有 6 级后所有新猴子全部忽略不要
    const deployedWukong = b.deployed.filter(h => Number(h.id) === 1002);
    const benchWukong = bench.filter(h => Number(h.id) === 1002).sort((a, b) => Number(b.level) - Number(a.level));
    const wkMax = maxHeroLevel(g, 1002);
    const hasWukong6 = b.heroes.some(h => Number(h.id) === 1002 && h.pos !== -1 && Number(h.level) >= wkMax);
    if (wantedSet.has(1002)) {
      // 2a. 尚未拥有 6 级猴子前才合成（已有 6 级后，新刷出的猴子全部不要）
      if (!hasWukong6) {
        for (const bw of benchWukong) {
          const lv = Number(bw.level);
          if (lv >= wkMax) continue;
          const tw = deployedWukong.find(t => Number(t.level) === lv);
          if (tw) return { kind: '悟空合成', method: 'sendHeroCompRequest', args: [tw.uid, bw.uid], tag: 14705, key: 'wk_merge:' + bw.uid };
        }
        if (deployedWukong.length > 1) {
          for (const w1 of deployedWukong) {
            const w2 = deployedWukong.find(t => t.uid !== w1.uid && Number(t.level) === Number(w1.level) && Number(w1.level) < wkMax);
            if (w2) return { kind: '悟空合成', method: 'sendHeroCompRequest', args: [w1.uid, w2.uid], tag: 14705, key: 'wk_dmerge:' + w2.uid };
          }
        }
        const benchWkOrdered = benchWukong.slice().sort((a, b) => Number(a.pos !== -2) - Number(b.pos !== -2) || Number(b.level) - Number(a.level));
        for (const w1 of benchWkOrdered) {
          const lv = Number(w1.level);
          if (lv >= wkMax) continue;
          const w2 = benchWkOrdered.find(t => t.uid !== w1.uid && Number(t.level) === lv);
          if (w2) return { kind: '暂存/备战悟空合成', method: 'sendHeroCompRequest', args: [w1.uid, w2.uid], tag: 14705, key: 'wk_bmerge:' + w2.uid };
        }
      }
      // 2b. 场上还没悟空且备战区有悟空 -> 优先放蓝图精确位
      if (!deployedWukong.length && benchWukong.length) {
        const wk = benchWukong[0];
        if (wukongSlot) {
          const wkPos = uidPos(wukongSlot.row, wukongSlot.col);
          const wkFoot = footprint(g, wk, wukongSlot.row, wukongSlot.col);
          if (wkFoot.every(pt => b.unlocked.has(uidPos(pt.row, pt.col)))) {
            const blockers = b.deployed.filter(h => {
              const dp = decode(h.pos);
              return footprint(g, h, dp.row, dp.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col)));
            });
            if (!blockers.length) {
              const key = 'wk_place:' + wk.uid + ':' + wkPos;
              if (!state.rejected.has(key)) return { kind: '悟空上阵', method: 'sendHeroChangePosRequest', args: [[wk.uid], [wkPos]], tag: 14704, key, hero: wk, target: { row: wukongSlot.row, col: wukongSlot.col, pos: wkPos } };
            } else {
              const rm = blockers[0];
              // 尽量把挡路的卡挪到其他空位或暂存/撤下
              const alt = placements(g, rm, b, false).find(p => !footprint(g, rm, p.row, p.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col))));
              if (alt) return { kind: '挪位给悟空', method: 'sendHeroChangePosRequest', args: [[rm.uid], [alt.pos]], tag: 14704, key: 'wk_move:' + rm.uid + ':' + alt.pos, hero: rm, target: alt };
              const dest = freeStaging > 0 && Number(rm.id) === 1001 ? -2 : -1;
              const key = 'wk_clear:' + rm.uid + ':' + dest;
              if (!state.rejected.has(key)) return { kind: '撤位给悟空', method: 'sendHeroChangePosRequest', args: [[rm.uid], [dest]], tag: 14704, key, hero: rm };
            }
          }
        }
        const anyPos = placements(g, wk, b, false)[0];
        if (anyPos) return { kind: '悟空临时上阵', method: 'sendHeroChangePosRequest', args: [[wk.uid], [anyPos.pos]], tag: 14704, key: 'wk_tmp:' + wk.uid + ':' + anyPos.pos, hero: wk, target: anyPos };
      }
      // 2c. 若悟空之前临时上阵在别处，且 D2/E2/E3 已全部解锁，则将其归位到蓝图精确位
      if (deployedWukong.length === 1 && wukongSlot) {
        const wk = deployedWukong[0], wkPos = uidPos(wukongSlot.row, wukongSlot.col);
        if (Number(wk.pos) !== wkPos) {
          const wkFoot = footprint(g, wk, wukongSlot.row, wukongSlot.col);
          if (wkFoot.every(pt => b.unlocked.has(uidPos(pt.row, pt.col)))) {
            const blockers = b.deployed.filter(h => {
              if (h.uid === wk.uid) return false;
              const dp = decode(h.pos);
              return footprint(g, h, dp.row, dp.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col)));
            });
            if (!blockers.length) {
              const key = 'wk_home:' + wk.uid + ':' + wkPos;
              if (!state.rejected.has(key)) return { kind: '悟空归位', method: 'sendHeroChangePosRequest', args: [[wk.uid], [wkPos]], tag: 14704, key, hero: wk, target: { row: wukongSlot.row, col: wukongSlot.col, pos: wkPos } };
            } else {
              const rm = blockers[0];
              const alt = placements(g, rm, b, false).find(p => !footprint(g, rm, p.row, p.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col))));
              if (alt) {
                const key = 'wk_home_shift:' + rm.uid + ':' + alt.pos;
                if (!state.rejected.has(key)) return { kind: '挪位给悟空归位', method: 'sendHeroChangePosRequest', args: [[rm.uid], [alt.pos]], tag: 14704, key, hero: rm, target: alt };
              }
            }
          }
        }
      }
    }

    // 3. 前期哪吒 (1003, 2x2) 打工逻辑：积极合 4->5->6，最多上阵 4 个 6 级哪吒
    const needNezha = isNezhaWorkerNeeded(g, m, c);
    const deployedNezha = b.deployed.filter(h => Number(h.id) === 1003);
    const benchNezha = bench.filter(h => Number(h.id) === 1003).sort((a, b) => Number(b.level) - Number(a.level));
    if (needNezha) {
      const nzMax = maxHeroLevel(g, 1003);
      // 3a. 备战哪吒与场上同级哪吒合成 (4->5->6)
      for (const bn of benchNezha) {
        const lv = Number(bn.level);
        if (lv < 4 || lv >= nzMax) continue;
        const tn = deployedNezha.find(t => Number(t.level) === lv);
        if (tn) return { kind: '哪吒合成', method: 'sendHeroCompRequest', args: [tn.uid, bn.uid], tag: 14705, key: 'nz_merge:' + bn.uid };
      }
      // 3b. 场上两个同级 <6 哪吒直接合成升级并腾出 2x2 空位
      for (const n1 of deployedNezha) {
        const lv = Number(n1.level);
        if (lv < 4 || lv >= nzMax) continue;
        const n2 = deployedNezha.find(t => t.uid !== n1.uid && Number(t.level) === lv);
        if (n2) return { kind: '哪吒合成', method: 'sendHeroCompRequest', args: [n1.uid, n2.uid], tag: 14705, key: 'nz_dmerge:' + n2.uid };
      }
      // 3c. 暂存/备战区两个同级哪吒合成（优先把结果留在暂存区 -2）
      const benchNzOrdered = benchNezha.slice().sort((a, b) => Number(a.pos !== -2) - Number(b.pos !== -2) || Number(b.level) - Number(a.level));
      for (const b1 of benchNzOrdered) {
        const lv = Number(b1.level);
        if (lv < 4 || lv >= nzMax) continue;
        const b2 = benchNzOrdered.find(t => t.uid !== b1.uid && Number(t.level) === lv);
        if (b2) return { kind: '暂存/备战哪吒合成', method: 'sendHeroCompRequest', args: [b1.uid, b2.uid], tag: 14705, key: 'nz_bmerge:' + b2.uid };
      }
      // 3d. 上阵打工哪吒（最多 4 个，优先避开悟空蓝图格；已被替换让位给后羿的哪吒本关不再拉回棋盘）
      const deployableNezha = benchNezha.filter(nz => !state.parkedNezha.has(nz.uid));
      if (deployedNezha.length < 4 && deployableNezha.length) {
        const nz = deployableNezha[0];
        const opts = placements(g, nz, b, false);
        const pick = opts.find(p => !footprint(g, nz, p.row, p.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col)))) || opts[0];
        if (pick) return { kind: '哪吒打工上阵', method: 'sendHeroChangePosRequest', args: [[nz.uid], [pick.pos]], tag: 14704, key: 'nz_place:' + nz.uid + ':' + pick.pos, hero: nz, target: pick };
        // 若棋盘有2x2解锁区域但被单个非哪吒卡挡了一角，先挪走腾出2x2；若因后羿铺满放不下哪吒，优先把场上后羿 4->5 / 5->6 平均合成腾位
        const maxRow = Number(b.base.maxRow) || 7, maxCol = Number(b.base.maxCol) || 5;
        for (let r = 0; r < maxRow; r++) {
          for (let col = 0; col < maxCol; col++) {
            const foot = footprint(g, nz, r, col);
            if (!foot.length || foot.some(pt => pt.row < 0 || pt.col < 0 || pt.row >= maxRow || pt.col >= maxCol || !b.unlocked.has(uidPos(pt.row, pt.col)))) continue;
            if (foot.some(pt => wukongCells.has(uidPos(pt.row, pt.col)))) continue;
            const footSet = new Set(foot.map(pt => uidPos(pt.row, pt.col)));
            const blockers = b.deployed.filter(d => {
              const dp = decode(d.pos);
              return footprint(g, d, dp.row, dp.col).some(pt => footSet.has(uidPos(pt.row, pt.col)));
            });
            if (blockers.length === 1 && Number(blockers[0].id) !== 1003 && Number(blockers[0].id) !== 1002) {
              const blk = blockers[0];
              const alt = placements(g, blk, b, false).find(p => !footprint(g, blk, p.row, p.col).some(pt => footSet.has(uidPos(pt.row, pt.col)) || wukongCells.has(uidPos(pt.row, pt.col))));
              if (alt) {
                const key = 'nz_shift:' + blk.uid + ':' + alt.pos;
                if (!state.rejected.has(key)) return { kind: '挪位腾2×2给哪吒', method: 'sendHeroChangePosRequest', args: [[blk.uid], [alt.pos]], tag: 14704, key, hero: blk, target: alt };
              }
            }
          }
        }
        // 哪吒仍放不下 -> 优先把场上后羿按 4->5 再 5->6 平均合成腾出空格给哪吒上阵
        const hyOnBoard = b.deployed.filter(d => Number(d.id) === 1001);
        const hyMax = maxHeroLevel(g, 1001);
        for (const lv of [4, 5]) {
          if (lv >= hyMax) continue;
          const pair = hyOnBoard.filter(d => Number(d.level) === lv);
          if (pair.length >= 2) return { kind: '后羿合成腾位给哪吒', method: 'sendHeroCompRequest', args: [pair[0].uid, pair[1].uid], tag: 14705, key: 'nz_hy_merge:' + pair[1].uid };
        }
      }
    }

    // 4. 后羿 (1001) 与其他蓝图神灵逻辑：
    //    30关前有空位直接铺4级后羿不合成；30关起慢慢把4级后羿全部平均合到5级（再平均合6级）
    const curRound = Number(m.info && m.info.round) || 0;
    if (curRound >= 30) {
      const hyMax30 = maxHeroLevel(g, 1001);
      const hyDep = b.deployed.filter(d => Number(d.id) === 1001);
      const hyBench = bench.filter(h => Number(h.id) === 1001);
      // 30关后优先把4级后羿合成5级（先备战+场上，再场上+场上）
      if (4 < hyMax30) {
        const b4 = hyBench.find(h => Number(h.level) === 4);
        const d4 = hyDep.find(d => Number(d.level) === 4);
        if (b4 && d4) return { kind: '30关后后羿升5级', method: 'sendHeroCompRequest', args: [d4.uid, b4.uid], tag: 14705, key: 'r30_hy4_bd:' + b4.uid };
        const d4List = hyDep.filter(d => Number(d.level) === 4);
        if (d4List.length >= 2) return { kind: '30关后后羿升5级', method: 'sendHeroCompRequest', args: [d4List[0].uid, d4List[1].uid], tag: 14705, key: 'r30_hy4_dd:' + d4List[1].uid };
      }
    }
    const targetBench = bench.filter(h => wantedSet.has(Number(h.id)) && Number(h.id) !== 1002)
      .sort((a, b) => Number(a.pos !== -2) - Number(b.pos !== -2) || Number(a.id !== 1001) - Number(b.id !== 1001) || Number(b.level) - Number(a.level));

    if (targetBench.length) {
      const h = targetBench[0], hid = Number(h.id);
      const slotList = bp.filter(s => s.id === hid);
      const slotPosSet = new Set(slotList.map(s => uidPos(s.row, s.col)));
      // 4a. 优先直接放到蓝图空位（有空位就不合成！）
      const allPos = placements(g, h, b, false, slotPosSet);
      const safePos = allPos.find(p => !footprint(g, h, p.row, p.col).some(pt => wukongCells.has(uidPos(pt.row, pt.col)))) || allPos[0];
      if (safePos) {
        return { kind: '上阵', method: 'sendHeroChangePosRequest', args: [[h.uid], [safePos.pos]], tag: 14704, key: 'place:' + h.uid + ':' + safePos.pos, hero: h, target: safePos };
      }

      // 4b. 场上放不下新后羿了 -> 先撤掉既非蓝图也非哪吒的开局杂卡（如巨灵神）
      const junk = b.deployed.find(d => !wantedSet.has(Number(d.id)) && Number(d.id) !== 1003 && !state.rejected.has('trash:' + d.uid));
      if (junk) return { kind: '撤下过渡卡', method: 'sendHeroChangePosRequest', args: [[junk.uid], [-1]], tag: 14704, key: 'trash:' + junk.uid, hero: junk };

      // 4c. 场上没空位了 -> 触发合成（先 4+4->5，再 5+5->6）
      const hMax = maxHeroLevel(g, hid);
      const sameDeployed = b.deployed.filter(d => Number(d.id) === hid);
      // 优先把备战区的新卡和场上同级合并（例如新4级 + 场上4级 -> 5级）
      if (Number(h.level) >= 4 && Number(h.level) < hMax) {
        const matchDep = sameDeployed.find(d => Number(d.level) === Number(h.level));
        if (matchDep) return { kind: '满格合成', method: 'sendHeroCompRequest', args: [matchDep.uid, h.uid], tag: 14705, key: 'full_merge:' + h.uid };
      }
      // 否则把场上两张同级合并腾出空位（优先 4+4->5，再 5+5->6）
      for (const lv of [4, 5]) {
        if (lv >= hMax) continue;
        const pair = sameDeployed.filter(d => Number(d.level) === lv);
        if (pair.length >= 2) return { kind: '满格合成腾位', method: 'sendHeroCompRequest', args: [pair[0].uid, pair[1].uid], tag: 14705, key: 'board_merge:' + pair[1].uid };
      }
      // 暂存区/备战区两张同级蓝图卡也直接合成（例如暂存4级 + 备战4级 -> 暂存5级）
      const sameBench = targetBench.filter(x => Number(x.id) === hid);
      for (const b1 of sameBench) {
        const lv = Number(b1.level);
        if (lv >= hMax) continue;
        const b2 = sameBench.find(t => t.uid !== b1.uid && Number(t.level) === lv);
        if (b2) return { kind: '暂存/备战合成', method: 'sendHeroCompRequest', args: [b1.uid, b2.uid], tag: 14705, key: 'bench_merge:' + b2.uid };
      }

      // 4d. 场上已满且无法再合出空位 -> 替换打工哪吒腾出 4 格：
      //     保护：若只剩 6 级满星哪吒且手头待上阵后羿 < 3 个、暂存区还有空位，先把后羿存进暂存区攒够再换，避免换掉 6 级哪吒留出 3 个空格掉战力
      if (deployedNezha.length) {
        const dropNz = deployedNezha.slice().sort((a, b) => Number(a.level) - Number(b.level))
          .find(nz => !state.rejected.has('replace_nz:' + nz.uid));
        if (dropNz) {
          const waitingHouYi = targetBench.filter(x => Number(x.id) === 1001).length;
          if (Number(dropNz.level) >= 6 && waitingHouYi < 3 && freeStaging > 0 && Number(h.pos) === -1) {
            const skey = 'stage:' + h.uid;
            if (!state.rejected.has(skey)) return { kind: '暂存攒后羿', method: 'sendHeroChangePosRequest', args: [[h.uid], [-2]], tag: 14704, key: skey, hero: h };
          }
          if (!state.nezhaRetired) {
            state.nezhaRetired = true;
            log('进入阶段二（后羿成型期）：开始逐步撤下打工哪吒，本局不再新上哪吒');
          }
          state.parkedNezha.add(dropNz.uid);
          // 阶段二撤下的哪吒直接丢回 -1，不占用宝贵的暂存位（暂存位全部留给后羿）
          return { kind: '撤下哪吒腾4格', method: 'sendHeroChangePosRequest', args: [[dropNz.uid], [-1]], tag: 14704, key: 'replace_nz:' + dropNz.uid, hero: dropNz };
        }
      }
    }

    // 5. 后期收尾：暂存区有空位保存有用卡（已有6级猴子后绝不再把新猴子放进暂存区；哪吒仅在未满4只或需1只4级升5->6素材时暂存）
    if (freeStaging > 0) {
      const ownedNezha = b.heroes.filter(x => Number(x.id) === 1003 && x.pos !== -1);
      const stagedNezhaCount = b.heroes.filter(x => Number(x.id) === 1003 && x.pos === -2).length;
      const canStageNezha = needNezha && (ownedNezha.length < 4 || (!ownedNezha.some(x => Number(x.level) === 4) && stagedNezhaCount < 1));
      const keep = refreshBench
        .filter(h => {
          const id = Number(h.id);
          if (id === 1002 && hasWukong6) return false;
          if (id === 1003 && !canStageNezha) return false;
          return (wantedSet.has(id) || id === 1003) && !state.rejected.has('stage:' + h.uid);
        })
        .sort((a, b) => Number(b.id === 1001) - Number(a.id === 1001) || Number(b.level) - Number(a.level))[0];
      if (keep) return { kind: '放入暂存区', method: 'sendHeroChangePosRequest', args: [[keep.uid], [-2]], tag: 14704, key: 'stage:' + keep.uid, hero: keep };
    }
    return null;
  }

  function parseOpeningCoreIds(c) {
    return String(c && c.openingHeroes || '').split(',').map(Number).filter(n => n > 0);
  }
  function planOpeningReady(g, m, c, view) {
    const b = board(g, m), bench = b.heroes.filter(h => h.pos < 0), refreshBench = b.heroes.filter(h => h.pos === -1);
    const coreIds = parseOpeningCoreIds(c);
    // 开局只拿：哪吒(1003)、后羿(1001)、孙悟空(1002)（若用户手动改选了其他开局核心则一并允许）
    const allowedSet = new Set([1003, 1001, 1002, ...coreIds]);
    const prio = [...coreIds, 1003, 1001, 1002].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
    const rank = h => { const i = prio.indexOf(Number(h.id)); return i < 0 ? 99 : i; };
    const ownedWukongs = b.heroes.filter(h => Number(h.id) === 1002 && (h.pos >= 0 || h.pos === -2));
    const isAllowed = h => allowedSet.has(Number(h.id));
    const combatBench = bench.filter(h => Number(h.id) > 0 && isAllowed(h)).sort((a, b) => rank(a) - rank(b) || Number(b.level) - Number(a.level));
    const freeStaging = getFreeStagingSlots(m, view);

    // 1. 允许的卡（哪吒/后羿/猴子）优先与场上同级合成
    for (const h of combatBench) {
      const maxLv = Math.max(...Object.keys((g.Config.BulwarkHeroConfig || {})[h.id] || { 1: 1 }).map(Number));
      const target = b.deployed.find(t => Number(t.id) === Number(h.id) && Number(t.level) === Number(h.level) && Number(t.level) < maxLv);
      if (target) return { kind: '开局合成', method: 'sendHeroCompRequest', args: [target.uid, h.uid], tag: 14705, key: 'om_merge:' + h.uid };
    }
    // 2. 备战区允许卡同级合成（哪吒/后羿/猴子）
    for (const h of combatBench) {
      const maxLv = Math.max(...Object.keys((g.Config.BulwarkHeroConfig || {})[h.id] || { 1: 1 }).map(Number));
      const other = combatBench.find(t => t.uid !== h.uid && Number(t.id) === Number(h.id) && Number(t.level) === Number(h.level) && Number(h.level) < maxLv);
      if (other) return { kind: '开局合成', method: 'sendHeroCompRequest', args: [h.uid, other.uid], tag: 14705, key: 'om_bmerge:' + other.uid };
    }
    // 3. 优先扩格（腾出更多格子放哪吒和后羿）
    for (const h of refreshBench.filter(h => Number(h.id) === 0)) {
      for (const p of placements(g, h, b, true)) { const key = 'expand:' + h.uid + ':' + p.pos; if (!state.rejected.has(key)) return { kind: '扩格', method: 'sendHeroUnlockGirdRequest', args: [h.uid, p.row, p.col], tag: 14708, key, hero: h, target: p }; }
    }
    // 4. 哪吒（开局核心）优先上阵；若放不下，优先挪/丢多余猴子或杂卡，绝不丢后羿（后羿最多挪入暂存区）
    if (coreIds.length) {
      const coreBench = combatBench.filter(h => coreIds.includes(Number(h.id)));
      for (const h of coreBench) {
        const p = placements(g, h, b, false)[0];
        if (p) return { kind: '核心开局上阵', method: 'sendHeroChangePosRequest', args: [[h.uid], [p.pos]], tag: 14704, key: 'om_core:' + h.uid + ':' + p.pos, hero: h, target: p };
      }
      if (coreBench.length) {
        const canFitWithout = (cand) => {
          const occ = new Set();
          b.deployed.filter(h => h.uid !== cand.uid).forEach(h => { const dp = decode(h.pos); footprint(g, h, dp.row, dp.col).forEach(pt => occ.add(uidPos(pt.row, pt.col))); });
          const sim = { base: b.base, unlocked: b.unlocked, occupied: occ };
          return coreBench.some(ch => placements(g, ch, sim, false).length > 0);
        };
        // 4a. 先考虑撤下/暂存非后羿、非核心卡（猴子可看情况丢，其他杂卡直接丢）
        const dropable = b.deployed
          .filter(h => !coreIds.includes(Number(h.id)) && Number(h.id) !== 1001 && !state.rejected.has('drop_om:' + h.uid))
          .sort((a, b) => Number(a.id === 1002) - Number(b.id === 1002) || Number(a.level) - Number(b.level))
          .find(canFitWithout);
        if (dropable) {
          const dest = (Number(dropable.id) === 1002 && ownedWukongs.length <= 1 && freeStaging > 0) ? -2 : -1;
          return { kind: dest === -2 ? '猴子暂存腾位给哪吒' : '撤下腾位给哪吒', method: 'sendHeroChangePosRequest', args: [[dropable.uid], [dest]], tag: 14704, key: 'drop_om:' + dropable.uid, hero: dropable };
        }
        // 4b. 若只有后羿挡住哪吒且暂存区有空位，把后羿安全挪进暂存区（绝不丢弃后羿）
        if (freeStaging > 0) {
          const houyiMove = b.deployed
            .filter(h => Number(h.id) === 1001 && !state.rejected.has('stage:' + h.uid))
            .sort((a, b) => Number(a.level) - Number(b.level))
            .find(canFitWithout);
          if (houyiMove) return { kind: '后羿暂存腾位给哪吒', method: 'sendHeroChangePosRequest', args: [[houyiMove.uid], [-2]], tag: 14704, key: 'stage:' + houyiMove.uid, hero: houyiMove };
        }
      }
    }
    // 5. 其他允许卡上阵（后羿必拿；猴子仅在还没有猴子时上阵1个，最终只要1个猴子）
    for (const h of refreshBench.filter(h => Number(h.id) > 0 && isAllowed(h)).sort((a, b) => rank(a) - rank(b) || Number(b.level) - Number(a.level))) {
      if (Number(h.id) === 1002 && ownedWukongs.length >= 1) continue;
      const p = placements(g, h, b, false)[0];
      if (p) return { kind: '开局上阵', method: 'sendHeroChangePosRequest', args: [[h.uid], [p.pos]], tag: 14704, key: 'om_place:' + h.uid + ':' + p.pos, hero: h, target: p };
    }
    // 6. 暂存区只放后羿(优先) / 哪吒 / 第1个猴子，绝不把杨戬等杂卡放进暂存区！
    if (freeStaging > 0) {
      const stagePick = refreshBench
        .filter(h => Number(h.id) > 0 && isAllowed(h) && !(Number(h.id) === 1002 && ownedWukongs.length >= 1) && !state.rejected.has('stage:' + h.uid))
        .sort((a, b) => Number(b.id === 1001) - Number(a.id === 1001) || rank(a) - rank(b) || Number(b.level) - Number(a.level))[0];
      if (stagePick) return { kind: '放入暂存区', method: 'sendHeroChangePosRequest', args: [[stagePick.uid], [-2]], tag: 14704, key: 'stage:' + stagePick.uid, hero: stagePick };
    }
    return null;
  }

  function fightStartPlan(m, kind) {
    if (typeof m.sendFightStartRequest === 'function') return { kind, method: 'sendFightStartRequest', args: [], tag: 14701 };
    if (typeof m.startRound === 'function') return { kind, method: 'startRound', args: [false], tag: 14701 };
    throw Error(kind + '缺少开战接口（sendFightStartRequest / startRound）');
  }
  function findView(name) {
    const root = w.egret && w.egret.MainContext && w.egret.MainContext.instance.stage; if (!root) return null;
    const stack = [root];
    while (stack.length) {
      const n = stack.pop(); let cls = ''; try { cls = w.egret.getQualifiedClassName(n); } catch (_) {}
      if (!n._close && (cls === name || String(n.skinName || '') === name + 'Skin')) return n;
      const children = n.$children || n.children; if (children) for (const c of children) stack.push(c);
    }
    return null;
  }
  function heroRecordsSignature(list) {
    return (list || []).map(h => [Number(h.uid), Number(h.id), Number(h.level), Number(h.pos), Number(h.shapeId || 0)].join(':')).sort().join('|');
  }
  function synchronizeReadyView(m, view) {
    const layer = view.compBagLayer, operate = view.readyOperate;
    if (!layer || !operate) throw Error('备战棋盘尚未初始化');
    const deployed = m.getBagHeroInfoList(), nodes = layer.heroItemList || [];
    if (heroRecordsSignature(deployed) !== heroRecordsSignature(nodes.map(n => n.data))) {
      if (typeof layer.removeRefreshItem !== 'function' || typeof layer.initRefreshList !== 'function') throw Error('当前版本缺少棋盘同步接口，停止开战');
      if (typeof operate.updateUnlockTileData === 'function') operate.updateUnlockTileData();
      nodes.slice().forEach(n => layer.removeRefreshItem(n.data.uid));
      layer.initRefreshList();
      if (typeof layer.updateTileWithData === 'function') layer.updateTileWithData();
      if (typeof layer.updateTileList === 'function') layer.updateTileList(false);
      if (typeof layer.resetTipShow === 'function') layer.resetTipShow();
    }
    const fall = view.fallLayer, refresh = m.getRefreshHeroInfoList();
    if (fall && heroRecordsSignature(refresh) !== heroRecordsSignature((fall.refreshList || []).map(n => n.data))) {
      fall.updateRefreshList(); if (typeof fall.updateRefreshItemPos === 'function') fall.updateRefreshItemPos();
    }
    const staging = view.stagingLayer, staged = m.getStagingHeroInfoList();
    if (staging) {
      const current = (staging.stagingItemList || []).map(n => n.data && n.data.heroInfo).filter(Boolean);
      if (heroRecordsSignature(staged) !== heroRecordsSignature(current)) {
        (staging.stagingItemList || []).forEach((n, i) => n.updateData({ heroInfo: staged[i] ? staging.deepCopyHeroInfo(staged[i]) : null, isLock: n.data.isLock }));
      }
    }
  }
  function verifyReadyView(m, view) {
    const expected = m.getBagHeroInfoList(), actual = view.compBagLayer && view.compBagLayer.heroItemList || [];
    if (!expected.length || expected.some(h => Number(h.id) <= 0)) throw Error('没有已确认的出战神灵，停止开战');
    if (heroRecordsSignature(expected) !== heroRecordsSignature(actual.map(n => n.data)))
      throw Error('上阵数据与画面不一致（数据' + expected.length + ' / 画面' + actual.length + '），停止开战');
    if (actual.some(n => !n.hero || !n.hero.heroSpine || !n.hero.modelGr)) throw Error('上阵神灵画面尚未就绪，停止开战');
    return actual.length;
  }

  async function native(m, plan) {
    return new Promise((resolve, reject) => {
      const original = m.Rpc; let captured = false, settled = false, applied = false;
      const signature = () => JSON.stringify(m.info && [m.info.heroInfos, m.info.posList, m.info.fightStartTime, m.info.round, m.info.isDie, m.info.exp, m.info.reliveBit]);
      const before = signature();
      const timer = setTimeout(() => finish(Error(plan.kind + '等待服务器确认超时，已停止，避免重复消耗')), 30000);
      function finish(err, r) { if (settled) return; settled = true; clearTimeout(timer); if (err && captured && !err.rejectedReply) state.unconfirmed = true; err ? reject(err) : resolve(r); }
      m.Rpc = function (tag, payload, ok, fail) {
        if (Number(tag) !== plan.tag) return original.apply(this, arguments);
        captured = true;
        return original.call(this, tag, payload, r => {
          if (settled) return;
          if (!r || r.result != null && Number(r.result) !== 0) {
            if (!applied) { applied = true; if (ok) try { ok(r); } catch (_) {} }
            finish(Object.assign(Error(plan.kind + '未成功：' + (r && (r.errInfo || r.error || r.message || r.desc || r.result) || '无回包')), { rejectedReply: r }));
            return;
          }
          try {
            if (!applied) { applied = true; if (ok) ok(r); }
            Promise.resolve().then(() => Promise.resolve()).then(() => {
              if (settled) return;
              if (signature() === before) { finish(Error(plan.kind + '回包未更新状态，已停止以避免重复操作')); return; }
              finish(null, r);
            });
          } catch (e) { finish(e); }
        }, e => { if (fail) try { fail(e); } catch (_) {} finish(Error(plan.kind + '网络异常：' + String(e))); });
      };
      try {
        if (typeof m[plan.method] !== 'function') { finish(Error(plan.kind + '接口不存在：' + plan.method)); return; }
        m[plan.method].apply(m, plan.args);
        if (!captured) finish(Error(plan.kind + '未发起请求'));
      } catch (e) { finish(e); } finally { m.Rpc = original; }
    });
  }

  function getRechargeModel(g) {
    const model = g && g.RechargeModel;
    if (model && typeof model.applyVoucherPayResult === 'function') return model;
    const type = model && model.constructor;
    return type && typeof type.applyVoucherPayResult === 'function' ? type : null;
  }

  async function buyItemPack(g, itemId, wantQty) {
    if (state.buyBusy) return { ok: false, msg: '上一笔礼包购买进行中' };
    state.buyBusy = true;
    try {
      const targetId = Number(itemId) || 0;
      if (!targetId) return { ok: false, msg: '道具ID无效' };
      const m = g && g.BulwarkModel, act = m && typeof m.getActivityData === 'function' && m.getActivityData();
      const giftCfg = act && typeof act.getGiftCfg === 'function' && act.getGiftCfg();
      const pkgCfg = g && g.Config && g.Config.KnightsPackageConfig || {};
      const goodsCfg = g && g.Config && g.Config.KnightsShopGoodsConfig || {};
      if (!giftCfg) return { ok: false, msg: '未读取到上古战场礼包配置' };
      const cands = [];
      for (const k in giftCfg) {
        const row = giftCfg[k]; if (!row) continue;
        const shopId = Number(row.shopId) || 0, pkg = pkgCfg[shopId];
        if (!pkg || !Array.isArray(pkg.item)) continue;
        const idx = pkg.item.indexOf(targetId); if (idx < 0) continue;
        const goods = goodsCfg[pkg.ShopGoodsId]; if (!goods) continue;
        const limit = Number(row.limit) || 0;
        const bought = typeof act.getGiftBuyCount === 'function' ? Number(act.getGiftBuyCount(shopId)) || 0 : 0;
        const rem = limit > 0 ? Math.max(0, limit - bought) : 9999;
        if (limit > 0 && rem <= 0) continue;
        const rewardNum = Array.isArray(pkg.count) ? Number(pkg.count[idx]) || 1 : 1;
        cands.push({ shopId, goodsId: Number(goods.id) || 0, payId: Number(goods.payId) || 0, rem, rewardNum });
      }
      if (!cands.length) return { ok: false, msg: '未找到含道具 ' + targetId + ' 的可购礼包或已售罄' };
      cands.sort((a, b) => (b.rewardNum - a.rewardNum) || (b.payId - a.payId));
      const pick = cands[0], qty = Math.max(1, Math.min(99, Number(wantQty) || 99, pick.rem));
      const before = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(targetId)) || 0;
      if (pick.payId > 0) {
        const recharge = getRechargeModel(g);
        const user = w.UserInfo && w.UserInfo.openId;
        const sid = w.UserInfo && w.UserInfo.ServerID;
        const actor = String(g.actorModel && g.actorModel.actorID || '');
        if (!w.VOUCHER_API || typeof w.fetch !== 'function' || !recharge || !user || !sid || !actor) {
          return { ok: false, msg: '代金券静默支付接口未就绪，未弹窗购买' };
        }
        const resp = await w.fetch(w.VOUCHER_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(30000) : undefined,
          body: JSON.stringify({
            action: 'pay',
            key: w.VOUCHER_KEY || '',
            username: user,
            playerId: actor,
            payId: pick.payId,
            count: qty,
            serverId: Number(sid)
          })
        });
        const reply = await resp.json(), d = reply && reply.data;
        if (reply && reply.ok === false) {
          const msg = String(reply.msg || '代金券支付失败');
          return { ok: false, msg, insufficient: /余额不足/.test(msg) };
        }
        if (!resp.ok || !reply || !reply.ok || !d || Number(d.payId) !== pick.payId || Number(d.count) !== qty || String(d.playerId) !== actor) {
          return { ok: false, msg: '代金券购买回执未确认，请核对订单' };
        }
        recharge.applyVoucherPayResult(d, pick.payId, qty);
      } else if (g.OpenBoxModel && typeof g.OpenBoxModel.sendBuyGoods === 'function') {
        g.OpenBoxModel.sendBuyGoods(pick.goodsId, qty);
      } else {
        return { ok: false, msg: '未找到可用的礼包购买接口' };
      }
      let after = before;
      for (let i = 0; i < 40; i++) {
        await sleep(150);
        after = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(targetId)) || 0;
        if (after > before) break;
      }
      if (after > before) return { ok: true, qty, gained: after - before, now: after };
      return { ok: false, msg: '购买礼包×' + qty + '后库存未增加，请核对到账' };
    } catch (e) {
      return { ok: false, msg: e && e.message ? e.message : String(e) };
    } finally {
      state.buyBusy = false;
    }
  }
  function buyFirePack(g, wantQty) { return buyItemPack(g, 15460006, wantQty); }

  async function maintainAutoFire(g, view, token) {
    if (!cfg.autoFire || !view || !view.game || view.game.result !== 0) return;
    const fire = view.game.fire;
    if (!fire || view.game._isPause) return;
    const now = Date.now(), cap = Number(fire.capacity) || 0, ene = Number(fire.energy) || 0;
    let itemCnt = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(15460006)) || 0;
    if (cap > 0 && ene < cap && !fire.waiting && now - state.lastChargeAt >= 600) {
      if (itemCnt <= 0 && now >= state.buyCooldownUntil) {
        log('补气道具不足，自动购买礼包 ×99…');
        const res = await buyItemPack(g, 15460006, 99);
        if (res.ok) { itemCnt = res.now; log('已买补气礼包 ×' + res.qty + '（+' + res.gained + '，库存 ' + res.now + '）'); }
        else { const cd = res.insufficient ? 60000 : 10000; state.buyCooldownUntil = Date.now() + cd; log('买补气礼包未成功（' + res.msg + '），' + (cd / 1000) + '秒后重试'); }
      }
      if (itemCnt > 0 && alive(token) && view.game && view.game.result === 0 && !fire.waiting) {
        state.lastChargeAt = Date.now();
        try { await fire.charge(); } catch (_) {}
      }
    }
    const cost = fire.levelConfig ? Number(fire.levelConfig.frameCost) || 1 : 1;
    if (view.game && view.game.result === 0 && !view.game._isPause && fire.energy >= cost && !fire.active) {
      try { fire.hold(true); if (typeof view.updateFireUI === 'function') view.updateFireUI(); } catch (_) {}
    }
  }

  function openingStartCheck(m, view) {
    if (!m || !m.info) throw Error('请先打开上古战场主页或第1关');
    const round = Number(m.info && m.info.round) || 0;
    if (round > 1) throw Error('开局刷技能只接管第1关或尚未开局的挑战，请先手动结束当前挑战');
    if (round === 1 && !m.info.isDie) {
      const chosen = view && view.game && view.game.chooseAbilitiyMap;
      if (chosen && chosen[1] != null || Object.keys(m.info.abilityMap || {}).length) throw Error('本局已选择过技能，停止接管，避免结束已有阵容');
    }
  }
  function battleViewsReady(view) { return view && !view._close && !(view.clickMaskGr && view.clickMaskGr.visible) && !view._bulwarkUnlockPending; }
  async function startOpeningBattle(m, view, empty, token) {
    synchronizeReadyView(m, view);
    if (empty) { if (m.getBagHeroInfoList().length || view.compBagLayer.heroItemList.length) throw Error('撤阵数据与画面尚未清空'); }
    else for (let i = 0; i < 15; i++) { try { verifyReadyView(m, view); break; } catch (e) { if (i === 14) throw e; await sleep(100); if (!alive(token)) return; } }
    if (!alive(token)) return;
    view.clickMaskGr.visible = true;
    try {
      await native(m, fightStartPlan(m, empty ? '空阵容开战' : '开局开战'));
      if (view._close) throw Error('战斗页面已关闭');
      view.compBagLayer.touchChildren = false; view.compBagLayer.touchEnabled = false;
      await view.startFight();
      if (!view.game) throw Error('战斗尚未生成');
      if (!empty && view.game.result === 0 && (!view.game.entityMgr || !view.game.entityMgr.getAliveHeroList().length)) throw Error('未生成出战神灵，停止核对');
    } finally { if (!view._close) view.clickMaskGr.visible = false; }
  }
  function openOpeningBattle() {
    const main = findView('BulwarkMainPanel');
    if (main && typeof main.enterBulwarkBattle === 'function') { main.enterBulwarkBattle(false); return; }
    const manager = w.ViewManager, panel = w.BulwarkBattlePanel;
    if (!manager || typeof manager.ins !== 'function' || !panel) throw Error('未找到上古战场入口，请打开上古战场主页');
    manager.ins().open(panel, false);
  }

  async function tickOpening(g, m, view, token) {
    const o = state.opening, round = Number(m.info && m.info.round) || 0;
    if (!cfg.openingTargets.length) throw Error('请至少勾选一个开局目标技能');
    if (m.info && m.info.isDie) {
      if (m.isInFighting() || view && view.clickMaskGr && view.clickMaskGr.visible) { state.action = '等待失败结算确认'; return; }
      log('第' + o.attempt + '局已失败，结算后重开（不复活）');
      await native(m, { kind: '失败结算', method: 'sendSettleRequest', args: [], tag: 14703 });
      if (Number(m.info.round) !== 0) throw Error('失败结算未清空本局，停止核对');
      if (view && !view._close) { if (view.game && typeof view.endGame === 'function') view.endGame(); view.CloseSelf(); }
      const revive = findView('BulwarkRevivePanel'); if (revive) revive.CloseSelf();
      return;
    }
    if (!round) {
      const main = findView('BulwarkMainPanel');
      if (main && main._activityData && main._activityData.isReachGameplayEndTime()) throw Error('上古战场活动已结束');
      if (typeof m.canFreePlay !== 'function') throw Error('无法确认免费开局次数');
      const cost = m.canFreePlay() ? { id: 0, count: 0 } : g.Config.BulwarkBaseConfig.gameCost;
      if (!cost || !Number.isFinite(Number(cost.count)) || Number(cost.count) < 0) throw Error('开局费用配置无效');
      const diamonds = Number(cost.count) > 0 ? Number(cost.count) : 0;
      if (diamonds && Number(cost.id) !== 10300000) throw Error('开局消耗不是钻石，停止核对');
      if (o.spent + diamonds > cfg.openingDiamondLimit) throw Error('免费次数已用完，本次开局钻石上限不足（需' + diamonds + '，已用' + o.spent + ' / ' + cfg.openingDiamondLimit + '）');
      if (diamonds && Number(g.OpenBoxModel.getItemCountById(cost.id)) < diamonds) throw Error('开局钻石不足');
      if (!alive(token)) return;
      o.spent += diamonds;
      try { await native(m, { kind: '重新开局', method: 'sendStartRequest', args: [], tag: 14700 }); }
      catch (e) { if (e.rejectedReply) o.spent -= diamonds; throw e; }
      if (Number(m.info.round) !== 1 || m.info.isDie) throw Error('重开后状态异常，停止核对');
      o.attempt++; o.missed = false; o.weakFallback = false; state.refreshed = 0; state.rejected.clear();
      log('第' + o.attempt + '局开始；本次开局耗钻 ' + o.spent + '/' + cfg.openingDiamondLimit);
      if (alive(token)) { o.awaitViewUntil = Date.now() + 15000; openOpeningBattle(); }
      return;
    }
    if (!view) { if (o.awaitViewUntil && Date.now() < o.awaitViewUntil) { state.action = '等待上古战场战斗页面打开'; return; } throw Error('请打开当前上古战场战斗页面'); }
    o.awaitViewUntil = 0;
    const selection = findView('BulwarkAbilitySelectPanel');
    if (selection && selection._game && selection.abilityList) {
      const provider = selection.abilityList.dataProvider, items = provider && (provider.source || Array.from({ length: provider.length || 0 }, (_, i) => provider.getItemAt(i)));
      if (!items || !items.length) { state.action = '等待开局候选技能'; return; }
      const result = openingChoice(items, cfg.openingTargets), level = Number(selection._level), current = selection._game;
      if (round === 1 && level === 1 && !o.missed) {
        if (current.chooseAbilitiyMap[1] != null) throw Error('开局技能已经被选择，停止接管');
        log('第' + o.attempt + '局1级候选：' + result.ids.map(id => text(g, g.Config.BulwarkAbilityConfig[id].name)).join(' / '));
        if (result.matched.length) {
          if (cfg.openingContinue) {
            const best = chooseAbility(result.matched, cfg, current.getCurAbilityMap ? current.getCurAbilityMap() : {}, g.Config.BulwarkAbilityConfig) || result.matched[0];
            log('命中开局目标（' + text(g, g.Config.BulwarkAbilityConfig[best].name) + '），已自动选择并转入后续推关');
            current.chooseAbility(level, best);
            selection.CloseSelf();
            state.mode = 'normal'; state.opening = null; state.lastRound = 0; state.refreshed = 0; state.rejected.clear();
            return;
          }
          if (typeof current.pause === 'function') current.pause();
          stop('命中开局目标：' + result.matched.map(id => text(g, g.Config.BulwarkAbilityConfig[id].name)).join('、') + '；保留候选弹窗，请手动选择');
          return;
        }
        o.missed = true; log('未命中，任选一个技能打完第1关；赢则下一关撤阵速败重开');
      } else if (!o.missed) throw Error('已经错过1级技能选择，停止接管');
      if (!result.fallback) throw Error('候选技能为空');
      if (current.chooseAbilitiyMap[level] == null) { current.chooseAbility(level, result.fallback); selection.CloseSelf(); }
      return;
    }
    if (m.isInFighting()) {
      // 刷开局阶段绝不自动用气/买气，避免浪费
      if (view.game && view.game.result === 0) {
        view._battleSpeed = cfg.speed; view.game.setSpeed(cfg.speed);
        if (view.game.fire) view.game.fire.hold(false);
      }
      state.action = '刷开局第' + o.attempt + '局 · 第' + round + '关 · ' + (o.missed ? '未命中，等待本局自然结束' : '等待1级技能候选');
      return;
    }
    if (!battleViewsReady(view)) return;
    synchronizeReadyView(m, view);
    if (round >= 2) {
      if (!o.missed) throw Error('第1关结束但未确认开局技能，停止以免误结束本局');
      const b2 = board(g, m), heroes = m.getBagHeroInfoList();
      const cellCnt = h => { const f = footprint(g, h, 0, 0); return f.length || 99; };
      const allCombat = b2.heroes.filter(h => Number(h.id) > 0).sort((a, b) => cellCnt(a) - cellCnt(b) || Number(a.level) - Number(b.level) || Number(a.id) - Number(b.id));
      const keep = allCombat[0] || null;
      const toRemove = heroes.find(h => !keep || h.uid !== keep.uid);
      if (toRemove) {
        log('第' + round + '关撤下多余神灵 #' + toRemove.uid + '（仅留占格最小单神灵速败重开）');
        await native(m, { kind: '撤下神灵', method: 'sendHeroChangePosRequest', args: [[toRemove.uid], [-1]], tag: 14704 });
        synchronizeReadyView(m, view); return;
      }
      if (!heroes.length) {
        const pick = allCombat.map(h => ({ h, p: placements(g, h, b2, false)[0], cells: cellCnt(h) })).find(x => x.p);
        if (!pick) throw Error('无法放置占格最小神灵');
        log('第' + round + '关上阵占格最小神灵（占' + pick.cells + '格 Lv.' + pick.h.level + '），关闭技能等待失败重开');
        await native(m, { kind: '占格最小单神灵上阵', method: 'sendHeroChangePosRequest', args: [[pick.h.uid], [pick.p.pos]], tag: 14704 });
        synchronizeReadyView(m, view); return;
      }
      await startOpeningBattle(m, view, false, token);
      log('第' + round + '关已单神灵开战（关闭技能），等待失败结算后自动重开'); return;
    }
    const b = board(g, m), plan = planOpeningReady(g, m, cfg, view);
    if (plan) {
      try { await native(m, plan); synchronizeReadyView(m, view); }
      catch (e) { if ((plan.kind === '扩格' || plan.kind === '放入暂存区' || plan.kind === '后羿暂存腾位给哪吒' || plan.kind === '猴子暂存腾位给哪吒' || plan.kind === '撤下腾位给哪吒') && e.rejectedReply) state.rejected.add(plan.key); else throw e; }
      return;
    }
    const coreIds = parseOpeningCoreIds(cfg);
    const hasCore = !coreIds.length || b.deployed.some(h => coreIds.includes(Number(h.id)));
    const boardHasRoom = b.occupied.size < b.unlocked.size;
    const tooWeak = b.deployed.length < 2 && b.deployed.every(h => Number(h.level) <= 1);
    if (!b.deployed.length || !hasCore || boardHasRoom || tooWeak) {
      const coins = Number(g.OpenBoxModel.getItemCountById(b.base.coinItem));
      if (state.refreshed < cfg.refreshPerRound && coins >= Number(b.base.refreshCoin)) {
        state.refreshed++;
        log('第1关刷新补强阵容（第' + state.refreshed + '次，剩余铜钱' + coins + '）');
        await native(m, { kind: '开局刷新', method: 'sendBattleRefreshRequest', args: [], tag: 14707 });
        synchronizeReadyView(m, view); return;
      }
      // 兜底：若已刷完所有铜钱仍无任何可上阵的哪吒/后羿/猴子，仅上阵1个备用神灵防止空阵开战报错
      if (!b.deployed.length) {
        const fb = b.heroes.filter(h => h.pos < 0 && Number(h.id) > 0).map(h => ({ h, p: placements(g, h, b, false)[0] })).find(x => x.p);
        if (fb) {
          await native(m, { kind: '兜底开局上阵', method: 'sendHeroChangePosRequest', args: [[fb.h.uid], [fb.p.pos]], tag: 14704, hero: fb.h, target: fb.p });
          synchronizeReadyView(m, view); return;
        }
      }
      if (!b.deployed.length) throw Error('没有可上阵神灵，无法进入第1关');
    }
    await startOpeningBattle(m, view, false, token); log('第' + o.attempt + '局第1关开战，等待1级技能');
  }

  function needsMoreRefresh(g, m, c) {
    const b = board(g, m), base = b.base, bp = effectiveBlueprint(g, c);
    if (b.unlocked.size < Number(base.maxRow) * Number(base.maxCol)) return true;
    // 只要还有打工哪吒未替换完，继续刷新找后羿
    if (b.deployed.some(h => Number(h.id) === 1003)) return true;
    const wantedSet = new Set(blueprintHeroIds(c));
    if (b.deployed.some(h => !wantedSet.has(Number(h.id)))) return true;
    // 检查蓝图数量与等级是否全部满 6 级
    const needCounts = new Map();
    bp.forEach(s => needCounts.set(s.id, (needCounts.get(s.id) || 0) + 1));
    for (const [id, need] of needCounts.entries()) {
      const maxLv = Math.min(6, maxHeroLevel(g, id));
      const okCnt = b.deployed.filter(h => Number(h.id) === id && Number(h.level) >= maxLv).length;
      if (okCnt < need) return true;
    }
    return false;
  }

  function stop(reason) {
    state.running = false; state.token++; clearTimeout(state.timer); state.timer = null;
    const view = findView('BulwarkBattlePanel'); if (view && view.game && view.game.fire) view.game.fire.hold(false);
    log(reason || '已停止；当前已开始的战斗由游戏继续结算');
  }
  function renderStatus() {
    const host = w.__YD_BULWARK_CONSOLE_HOST__; if (host && typeof host.onStatus === 'function') host.onStatus({ running: state.running, action: state.action });
    if (!state.panel) return;
    const status = state.panel.querySelector('[data-status]'), logs = state.panel.querySelector('[data-logs]');
    if (status) status.textContent = (state.running ? '运行中 · ' : '已停止 · ') + state.action;
    if (logs) { const follow = logs.scrollHeight - logs.scrollTop - logs.clientHeight < 25; logs.textContent = state.logs.slice(-40).join('\n'); if (follow) logs.scrollTop = logs.scrollHeight; }
    const startBtn = state.panel.querySelector('[data-start]');
    if (startBtn) startBtn.disabled = state.running || state.busy;
  }

  async function tick(token) {
    if (!alive(token)) return;
    state.busy = true;
    try {
      const host = w.__YD_BULWARK_CONSOLE_HOST__; if (host && typeof host.canRun === 'function' && !host.canRun()) throw Error('上古战场功能已停止或当前区服不可用');
      const g = game(), m = g.BulwarkModel, view = findView('BulwarkBattlePanel'); cleanCfg(g);
      if (state.owner && (g !== state.owner || String(g.actorModel && g.actorModel.actorID || '') !== state.actor)) throw Error('角色已切换，停止上古战场脚本');
      if (state.mode === 'opening') {
        await tickOpening(g, m, view, token);
      } else {
        if (!view || !m.info) throw Error('请打开上古战场备战/战斗页面，再启动脚本');
        const round = Number(m.info.round) || 0;
        if (hasReachedTarget(round, cfg.stopRound)) { stop('已通关第' + cfg.stopRound + '关，不再进入下一关'); return; }
        if (!round) throw Error('当前没有进行中的上古战场挑战，请先手动进入一局，或勾选「启用开局刷目标技能」后点击开始');

        // 1. 战败处理：勾选自动复活且本局未复活过 → 买复活道具(如不足) + 复活 → 回到备战期用复活金币刷新更新阵容
        if (m.info.isDie) {
          if (m.isInFighting() || view && view.clickMaskGr && view.clickMaskGr.visible) { state.action = '等待战败结算确认'; return; }
          const canRevive = cfg.autoRevive && (typeof m.hasRelive !== 'function' || !m.hasRelive());
          if (!canRevive) { stop('本局已战败' + (cfg.autoRevive ? '且复活次数已用完' : '') + '，已停止'); return; }
          const riseId = Number(g.Config.BulwarkBaseConfig && g.Config.BulwarkBaseConfig.riseCost) || 0;
          if (riseId) {
            let riseCnt = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(riseId)) || 0;
            if (riseCnt < 1 && Date.now() >= state.reviveCooldownUntil) {
              log('复活道具不足，自动购买复活礼包…');
              const buyRes = await buyItemPack(g, riseId, 1);
              if (buyRes.ok) { riseCnt = buyRes.now; log('已买复活礼包（库存 ' + buyRes.now + '）'); }
              else { state.reviveCooldownUntil = Date.now() + 8000; stop('复活道具不足且购买未成功：' + buyRes.msg); return; }
            }
          }
          log('第' + round + '关翻车，自动复活并准备用复活金币更新阵容…');
          await native(m, { kind: '战败复活', method: 'sendReliveRequest', args: [], tag: 14706 });
          const revivePanel = findView('BulwarkRevivePanel');
          if (revivePanel) {
            try { if (typeof revivePanel._reviveCall === 'function') revivePanel._reviveCall(); } catch (_) {}
            try { revivePanel.CloseSelf(); } catch (_) {}
          }
          state.refreshed = 0; state.rejected.clear();
          log('复活成功，返回备战期刷新金币并更新阵容');
          return;
        }

        if (round !== state.lastRound) {
          if (round <= 1) { state.nezhaRetired = false; state.fullUnlockRelayoutDone = false; state.relayoutMoved.clear(); }
          state.lastRound = round; state.refreshed = 0; state.rejected.clear(); state.parkedNezha.clear();
          log('当前第 ' + round + ' 关，目标通关 ' + cfg.stopRound + ' 关');
        }

        // 2. 自动选技能（按开关）
        const selection = findView('BulwarkAbilitySelectPanel');
        if (selection && selection._game && selection.abilityList) {
          if (cfg.autoSkill) {
            const provider = selection.abilityList.dataProvider, items = provider && (provider.source || Array.from({ length: provider.length || 0 }, (_, i) => provider.getItemAt(i)));
            if (items && items.length) {
              const picked = chooseAbility(items, cfg, selection._game.getCurAbilityMap(), g.Config.BulwarkAbilityConfig);
              if (!picked) { stop('本次候选技能全部被禁用，请在配置中调整后继续'); return; }
              const level = selection._level, currentGame = selection._game;
              if (currentGame.chooseAbilitiyMap[level] == null) {
                log('候选：' + items.map(x => text(g, g.Config.BulwarkAbilityConfig[x.id].name)).join(' / ') + ' → 选择 ' + text(g, g.Config.BulwarkAbilityConfig[picked].name));
                currentGame.chooseAbility(level, picked); selection.CloseSelf();
              }
            }
          } else {
            state.action = '第' + round + '关 · 等待手动选择技能';
          }
          return;
        }

        // 3. 战斗进行中：锁倍速 + 全程自动用气/补气/买99气
        if (m.isInFighting() || (view.game && view.game.result === 0)) {
          if (view.game && view.game.result === 0) {
            try {
              if (view._battleSpeed !== cfg.speed) {
                view._battleSpeed = cfg.speed;
                if (view.bulwarkSpeedBtn && cfg.speed === 3) view.bulwarkSpeedBtn.source = 'ui_battle_bm_beisu03';
              }
              view.game.setSpeed(cfg.speed);
            } catch (_) {}
            await maintainAutoFire(g, view, token);
          }
          state.action = '第' + round + '关战斗中 · ' + cfg.speed + '倍速' + (cfg.autoFire ? ' · 自动用气' : '') + (cfg.autoSkill ? ' · 自动选技' : '');
          renderStatus();
          return;
        }

        // 4. 备战期：若未勾选「自动布阵与开战」，则待命等玩家手动布阵开战（即原半自动体验）
        if (!cfg.autoLayout) {
          state.action = '第' + round + '关备战待命（手动布阵/开战；战斗中自动按开关执行）';
          renderStatus();
          return;
        }

        // 5. 全自动备战：丹药升4级 → 扩格/蓝图上阵/清理过渡卡 → 花光金币刷新 → 自动开战
        if (battleViewsReady(view)) {
          synchronizeReadyView(m, view);
          // 5a. 检查是否有 <4 级的目标神灵需要吃丹药直接升到 4 级（丹药不足自动买，不设上限）
          const elixirHero = findElixirCandidate(g, m, cfg, view);
          if (elixirHero) {
            const upId = Number(g.Config.BulwarkBaseConfig && g.Config.BulwarkBaseConfig.upgradeCost) || 0;
            if (upId) {
              let upCnt = Number(g.OpenBoxModel && g.OpenBoxModel.getItemCountById(upId)) || 0;
              if (upCnt < 1) {
                if (Date.now() < state.elixirCooldownUntil) { state.action = '等待补购升星丹药冷却…'; return; }
                log('升星丹药不足，自动购买礼包 ×99…');
                const buyRes = await buyItemPack(g, upId, 99);
                if (buyRes.ok) { upCnt = buyRes.now; log('已买升星丹药礼包 ×' + buyRes.qty + '（+' + buyRes.gained + '，库存 ' + buyRes.now + '）'); }
                else { const cd = buyRes.insufficient ? 60000 : 8000; state.elixirCooldownUntil = Date.now() + cd; log('买丹药礼包未成功（' + buyRes.msg + '），' + (cd / 1000) + '秒后重试'); return; }
              }
            }
            log('第' + round + '关 · 丹药升级 ' + heroName(g, elixirHero.id) + ' Lv.' + elixirHero.level + ' → Lv.' + (Number(elixirHero.level) + 1));
            await native(m, { kind: '丹药升级', method: 'sendHeroUpgradeRequest', args: [elixirHero.uid], tag: 14709 });
            synchronizeReadyView(m, view);
            return;
          }

          // 5b. 扩格 / 蓝图上阵 / 合成 / 暂存
          const plan = planReady(g, m, cfg, view);
          if (plan) {
            log('第' + round + '关 · ' + plan.kind + (plan.hero ? ' ' + (Number(plan.hero.id) === 0 ? '地块' : heroName(g, plan.hero.id)) : '') + (plan.target ? ' → ' + String.fromCharCode(65 + plan.target.col) + (plan.target.row + 1) : ''));
            try { await native(m, plan); synchronizeReadyView(m, view); }
            catch (e) { if (['扩格', '放入暂存区', '暂存攒后羿', '撤下腾位', '撤下过渡卡', '哪吒换入暂存区', '撤下哪吒腾4格', '挪位腾2×2给哪吒', '悟空归位', '挪位给悟空归位'].includes(plan.kind) && e.rejectedReply) { state.rejected.add(plan.key); log(plan.kind + '未通过，尝试其他方案'); } else throw e; }
            return;
          }

          // 5c. 每一关的金币都刷新，直到金币用完或阵容毕业
          const base = g.Config.BulwarkBaseConfig, coins = Number(g.OpenBoxModel.getItemCountById(base.coinItem));
          if (needsMoreRefresh(g, m, cfg) && state.refreshed < cfg.refreshPerRound && coins >= Number(base.refreshCoin)) {
            log('第' + round + '关 · 刷新神灵 ' + (++state.refreshed) + '/' + cfg.refreshPerRound + '（剩余铜钱 ' + coins + '）');
            await native(m, { kind: '刷新', method: 'sendBattleRefreshRequest', args: [], tag: 14707 });
            synchronizeReadyView(m, view);
            return;
          }

          // 5d. 开战前画面同步与核对
          const boardState = board(g, m);
          if (!boardState.deployed.length) throw Error('场上没有出战神灵，且本轮刷新已结束，请手动补位');
          synchronizeReadyView(m, view);
          for (let wait = 0; wait < 15; wait++) {
            try { verifyReadyView(m, view); break; } catch (e) { if (wait === 14) throw e; await sleep(100); }
            if (!alive(token)) return;
          }
          if (!alive(token)) return;
          const confirmedCount = verifyReadyView(m, view);
          log('第' + round + '关开战（已核对 ' + confirmedCount + ' 位神灵上阵）');
          view.clickMaskGr.visible = true;
          try {
            await native(m, fightStartPlan(m, '开战'));
            if (view._close) throw Error('开战页面已关闭，请重新进入本局');
            view.compBagLayer.touchChildren = false; view.compBagLayer.touchEnabled = false;
            await view.startFight();
            const entities = view.game && view.game.entityMgr && view.game.entityMgr.getAliveHeroList();
            if (!entities || entities.length === 0) throw Error('战斗未生成出战神灵，已停止；请重新进入挑战核对');
            log('战斗已启动：实际出战 ' + entities.length + ' 位神灵');
          } finally { if (!view._close) view.clickMaskGr.visible = false; }
        }
      }
    } catch (e) { stop(e.message || String(e)); } finally {
      state.busy = false; renderStatus();
      if (alive(token)) state.timer = setTimeout(() => tick(token), (state.mode === 'normal' && cfg.autoFire) ? 180 : 380);
    }
  }

  function save() { cleanCfg(game()); w.localStorage.setItem(KEY, JSON.stringify(cfg)); log('上古战场策略已保存；运行中会在下一次操作时生效'); }

  function openPanel() {
    let g; try { g = game(); cleanCfg(g); } catch (e) { w.alert(e.message); return; }
    if (state.panel) { state.panel.style.display = 'block'; return; }
    const panel = w.document.createElement('section'); state.panel = panel; panel.id = 'yd_bulwark_automation';
    panel.style.cssText = 'position:fixed;right:18px;top:30px;width:min(740px,95vw);max-height:92vh;overflow:auto;z-index:2147483000;background:#111e24;color:#d9e8eb;border:1px solid #8da79a;border-radius:16px;padding:18px;box-shadow:0 15px 60px #0008;font:14px/1.55 system-ui;box-sizing:border-box';
    panel.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:21px;color:#ffe0a1">上古战场 · 全自动策略面板</b><button data-hide>收起</button></div>' +
      '<p data-status style="padding:10px;background:#233637;border-radius:8px"></p>' +
      '<section style="padding:12px;border:1px solid #456862;border-radius:10px;background:#17292c;margin-bottom:12px">' +
        '<b style="color:#a8f0d4">运行功能开关（自由组合：关闭「自动布阵与开战」即为原半自动）</b>' +
        '<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-top:8px">' +
          '<label><input data-auto-skill type="checkbox"> 自动选技能</label>' +
          '<label><input data-fire type="checkbox"> 全程自动用气（缺气自动买×99，刷开局不用）</label>' +
          '<label><input data-auto-layout type="checkbox"> 自动布阵与开战</label>' +
          '<label><input data-auto-revive type="checkbox"> 翻车自动复活续打</label>' +
        '</div>' +
        '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:8px">' +
          '<label>通关后停止 <input data-stop type="number" min="1" max="9999" style="width:68px"></label>' +
          '<label>每关最多刷新 <input data-refresh type="number" min="0" max="99" style="width:55px"></label>' +
          '<label>倍速 <select data-speed><option>1</option><option>2</option><option>3</option></select></label>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
          '<button data-start style="background:#1f6148;border-color:#7ce3be;color:#f4fff9">开始推关</button>' +
          '<button data-stop-run style="background:#6e2f34;border-color:#d88088">停止</button>' +
          '<button data-save>保存配置</button>' +
          '<button data-reset-order>恢复默认技能排序</button>' +
          '<button data-export>导出</button>' +
          '<button data-import>导入</button>' +
          '<input data-file type="file" accept="application/json" style="display:none">' +
        '</div>' +
      '</section>' +
      '<section style="margin-bottom:12px;padding:12px;border:1px solid #7d8861;border-radius:10px;background:#20302b">' +
        '<label style="display:inline-flex;align-items:center;gap:6px;color:#ffe0a1;font-weight:bold;cursor:pointer"><input data-opening-enabled type="checkbox"> 启用开局刷目标技能（刷开局阶段不用气，避免浪费）</label>' +
        '<div style="font-size:12px;color:#b9c7b1;margin:6px 0">开启后点击顶部开始按钮会自动先刷开局：未命中时打完第1关、下一关仅留占格最小单神灵速败→结算→重开；若已在第2关及以后则自动跳过刷开局直接续推。</div>' +
        '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">' +
          '<label style="color:#9ef2cc"><input data-opening-continue type="checkbox"> <b>命中目标后自动选最高优先级技能并无缝继续推关</b></label>' +
          '<label>本次开局钻石上限 <input data-opening-budget type="number" min="0" step="150" style="width:92px"></label>' +
          '<label>开局优先神灵 <select data-opening-hero><option value="1003">仅哪吒（默认 · 只拿哪吒/后羿/猴子）</option><option value="1101,1003">巨灵神 / 哪吒</option><option value="1101">仅巨灵神</option><option value="1001">后羿</option><option value="1002">孙悟空</option><option value="1005">雷震子</option><option value="1004">杨戬</option><option value="1006">盘古</option><option value="0">任意神灵（不刷新）</option></select></label>' +
        '</div>' +
        '<div data-opening-summary style="margin:7px 0;color:#f6dc9e"></div>' +
        '<div data-opening-skills style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:150px;overflow:auto"></div>' +
      '</section>' +
      '<section style="margin-bottom:12px;padding:12px;border:1px solid #59728a;border-radius:10px;background:#162531">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<b style="color:#9fd8ff">最终阵容格子配置（7×5 棋盘 · 默认 32后羿 + 1孙悟空，前期自动哪吒2×2打工过渡）</b>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap"><button data-bp-std>默认 32后羿+悟空</button><button data-bp-full>一键全后羿</button><button data-bp-clear>清空(用默认)</button></div>' +
        '</div>' +
        '<div data-bp-palette style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"></div>' +
        '<div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">' +
          '<div data-bp-grid style="display:grid;grid-template-columns:repeat(5,48px);gap:4px;background:#0c1720;padding:8px;border-radius:8px;border:1px solid #2e485c"></div>' +
          '<div style="flex:1;min-width:200px"><div data-bp-summary style="font-size:13px;color:#cfe4f2"></div><div style="font-size:12px;color:#8aa7bc;margin-top:6px">操作：先在上方选一个神灵，再点左侧网格放置（按游戏真实占格形状铺放）；点击已放神灵或选「橡皮擦」可移除。</div></div>' +
        '</div>' +
      '</section>' +
      '<section style="margin-top:12px;padding:12px;border:1px solid #49666e;border-radius:10px;background:#13232a">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<b style="color:#ffe0a1">技能优先级配置（左侧按英雄/公共筛选拖入右侧，右侧可上下拖动重排）</b>' +
          '<div style="display:flex;gap:6px"><button data-queue-clear style="background:#5a2b30;border-color:#c9767e">清空右侧</button><button data-queue-reset>恢复默认35项</button></div>' +
        '</div>' +
        '<div data-skill-tabs style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"></div>' +
        '<div class="yd-skill-board" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:start">' +
          '<div style="background:#0d1920;border:1px solid #2d4652;border-radius:8px;padding:8px">' +
            '<div style="font-size:12px;color:#9fc5d6;margin-bottom:6px"><b>技能池</b> · 拖到右侧或点「+」按顺序加入</div>' +
            '<div data-skill-pool style="max-height:320px;overflow:auto;display:flex;flex-direction:column;gap:5px"></div>' +
          '</div>' +
          '<div data-skill-dropzone style="background:#0d1c19;border:1px dashed #4a8c76;border-radius:8px;padding:8px;min-height:180px">' +
            '<div style="font-size:12px;color:#92e8c1;margin-bottom:6px"><b>最终优先级队列</b>（<span data-queue-count>0</span> 项 · #1 最优先 · 可上下拖动排序）</div>' +
            '<div data-skills style="max-height:320px;overflow:auto;display:flex;flex-direction:column;gap:5px;min-height:120px"></div>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<pre data-logs style="white-space:pre-wrap;max-height:140px;overflow:auto;background:#0a1419;padding:10px;border-radius:8px;font:12px/1.6 monospace"></pre>';

    const style = w.document.createElement('style');
    style.textContent = '#yd_bulwark_automation input:not([type=checkbox]),#yd_bulwark_automation select{background:#0e1b21;color:#dfedeb;border:1px solid #426261;border-radius:6px;padding:5px;box-sizing:border-box}#yd_bulwark_automation input[type=checkbox]{accent-color:#80c8ac}#yd_bulwark_automation button{background:#294641;color:#e5f0ec;border:1px solid #668a7b;border-radius:7px;padding:6px 10px;cursor:pointer}#yd_bulwark_automation button:disabled{opacity:.5;cursor:default}@media(max-width:640px){#yd_bulwark_automation .yd-skill-board{grid-template-columns:1fr!important}}.yd-drag-over{outline:2px solid #7ce3be!important;background:#1a3d33!important}.yd-drop-before{border-top:2px solid #7ce3be!important}';
    panel.appendChild(style);
    w.document.body.appendChild(panel);

    const field = s => panel.querySelector(s);
    let brushId = 1001; // 0 = 橡皮擦

    field('[data-stop]').value = cfg.stopRound;
    field('[data-refresh]').value = cfg.refreshPerRound;
    field('[data-speed]').value = cfg.speed;
    field('[data-auto-skill]').checked = cfg.autoSkill;
    field('[data-fire]').checked = cfg.autoFire;
    field('[data-auto-layout]').checked = cfg.autoLayout;
    field('[data-auto-revive]').checked = cfg.autoRevive;
    field('[data-opening-enabled]').checked = cfg.openingEnabled;
    field('[data-opening-continue]').checked = cfg.openingContinue;
    field('[data-opening-budget]').value = cfg.openingDiamondLimit;
    field('[data-opening-hero]').value = String(cfg.openingHeroes);

    function updateStartButtonLabel() {
      const btn = field('[data-start]');
      if (!btn) return;
      if (field('[data-opening-enabled]').checked) {
        btn.textContent = field('[data-opening-continue]').checked ? '开始（刷开局→推关）' : '开始（仅刷开局）';
      } else {
        btn.textContent = '开始推关';
      }
    }

    function read() {
      cfg.stopRound = Number(field('[data-stop]').value);
      cfg.refreshPerRound = Number(field('[data-refresh]').value);
      cfg.speed = Number(field('[data-speed]').value);
      cfg.autoSkill = field('[data-auto-skill]').checked;
      cfg.autoFire = field('[data-fire]').checked;
      cfg.autoLayout = field('[data-auto-layout]').checked;
      cfg.autoRevive = field('[data-auto-revive]').checked;
      cfg.openingEnabled = field('[data-opening-enabled]').checked;
      cfg.openingContinue = field('[data-opening-continue]').checked;
      cfg.openingDiamondLimit = Number(field('[data-opening-budget]').value);
      cfg.openingHeroes = String(field('[data-opening-hero]').value || '1003');
      cleanCfg(g);
    }

    function renderBlueprintUI() {
      const heroes = heroCatalog(g);
      const pal = field('[data-bp-palette]');
      pal.innerHTML = heroes.map(h =>
        '<button type="button" data-brush="' + h.id + '" style="background:' + (brushId === h.id ? h.bg : '#1c2b35') + ';border:2px solid ' + (brushId === h.id ? '#fff' : h.border) + ';color:#fff;font-size:12px;padding:4px 8px">' + esc(h.name) + ' (' + h.cells + '格)</button>'
      ).join('') + '<button type="button" data-brush="0" style="background:' + (brushId === 0 ? '#682e34' : '#1c2b35') + ';border:2px solid ' + (brushId === 0 ? '#fff' : '#8a5258') + ';color:#ffd9d9;font-size:12px;padding:4px 8px">橡皮擦</button>';

      const base = (g.Config && g.Config.BulwarkBaseConfig) || { maxRow: 7, maxCol: 5 };
      const maxRow = Number(base.maxRow) || 7, maxCol = Number(base.maxCol) || 5;
      const gridEl = field('[data-bp-grid]');
      gridEl.style.gridTemplateColumns = 'repeat(' + maxCol + ',48px)';
      const covered = blueprintCoveredCells(g, cfg.blueprint);
      let html = '';
      for (let r = 0; r < maxRow; r++) {
        for (let c = 0; c < maxCol; c++) {
          const hit = covered.get(uidPos(r, c));
          const coord = String.fromCharCode(65 + c) + (r + 1);
          if (hit) {
            const p = HERO_PALETTE[hit.slot.id] || { bg: '#35505e', border: '#8ec4db' };
            const isAnchor = hit.slot.row === r && hit.slot.col === c;
            const nm = heroName(g, hit.slot.id);
            html += '<button type="button" data-cell-r="' + r + '" data-cell-c="' + c + '" title="' + esc(nm) + ' @ ' + coord + '（点击移除）" style="height:38px;padding:0;font-size:11px;line-height:1.2;background:' + p.bg + ';border:1px solid ' + p.border + ';color:#fff;border-radius:6px">' + (isAnchor ? '<b>' + esc(nm.slice(0, 2)) + '</b>' : '·') + '<br><span style="font-size:9px;opacity:.75">' + coord + '</span></button>';
          } else {
            html += '<button type="button" data-cell-r="' + r + '" data-cell-c="' + c + '" title="点击放置 @ ' + coord + '" style="height:38px;padding:0;font-size:10px;background:#16242f;border:1px dashed #375166;color:#6e8ea6;border-radius:6px">' + coord + '</button>';
          }
        }
      }
      gridEl.innerHTML = html;

      const counts = new Map();
      cfg.blueprint.forEach(s => counts.set(s.id, (counts.get(s.id) || 0) + 1));
      const summary = cfg.blueprint.length
        ? '已配置 ' + cfg.blueprint.length + ' 个位置（占 ' + covered.size + '/' + (maxRow * maxCol) + ' 格）：' + [...counts.entries()].map(([id, n]) => heroName(g, id) + ' ×' + n).join('、')
        : '当前使用默认蓝图：32 后羿 + 1 孙悟空（D2/E2/E3），前期自动用最多 4 个 6 级哪吒(2×2)打工过渡，后期逐步全换 6 级后羿';
      field('[data-bp-summary]').textContent = summary;
    }

    field('[data-bp-palette]').onclick = e => {
      const b = e.target.closest('[data-brush]'); if (!b) return;
      brushId = Number(b.dataset.brush); renderBlueprintUI();
    };
    field('[data-bp-grid]').onclick = e => {
      const cell = e.target.closest('[data-cell-r]'); if (!cell) return;
      const r = Number(cell.dataset.cellR), c = Number(cell.dataset.cellC);
      const covered = blueprintCoveredCells(g, cfg.blueprint);
      const hit = covered.get(uidPos(r, c));
      if (hit) {
        cfg.blueprint.splice(hit.idx, 1);
        save(); renderBlueprintUI(); return;
      }
      if (brushId > 0) {
        if (!canPlaceBlueprintItem(g, cfg.blueprint, brushId, r, c)) {
          log('该位置空间不足或与其他神灵重叠，无法放置 ' + heroName(g, brushId));
          return;
        }
        cfg.blueprint.push({ id: brushId, row: r, col: c });
        save(); renderBlueprintUI();
      }
    };
    field('[data-bp-full]').onclick = () => { cfg.blueprint = buildDefaultBlueprint(g, false); save(); renderBlueprintUI(); };
    field('[data-bp-std]').onclick = () => { cfg.blueprint = buildDefaultBlueprint(g, true); save(); renderBlueprintUI(); };
    field('[data-bp-clear]').onclick = () => { cfg.blueprint = []; save(); renderBlueprintUI(); };

    function openingRows() {
      const list = field('[data-opening-skills]'), scroll = list.scrollTop;
      list.innerHTML = catalog(g).map(a => '<label title="' + esc(a.desc) + '" style="font-size:12px"><input type="checkbox" data-opening-skill="' + a.id + '" ' + (cfg.openingTargets.includes(a.id) ? 'checked' : '') + '> ' + esc(a.name) + ' <small style="color:#8ca29c">#' + a.id + '</small></label>').join('');
      list.scrollTop = scroll;
      field('[data-opening-summary]').textContent = '已选 ' + cfg.openingTargets.length + ' 个目标：' + catalog(g).filter(a => cfg.openingTargets.includes(a.id)).map(a => a.name).join('、');
    }
    field('[data-opening-skills]').onchange = e => {
      const id = Number(e.target.dataset.openingSkill); if (!id) return;
      cfg.openingTargets = e.target.checked ? [...new Set(cfg.openingTargets.concat(id))] : cfg.openingTargets.filter(x => x !== id);
      save(); openingRows();
    };

    let skillTab = 'all', dragSkillId = 0;
    function getActiveQueue() {
      const dis = new Set(cfg.disabled);
      return cfg.order.filter(id => !dis.has(id));
    }
    function setActiveQueue(nextActive) {
      const allIds = catalog(g).map(a => a.id);
      const activeSet = new Set(nextActive);
      const inactive = allIds.filter(id => !activeSet.has(id));
      cfg.order = [...nextActive, ...inactive];
      cfg.disabled = inactive;
    }
    function insertSkillToQueue(id, beforeId) {
      id = Number(id); if (!id) return;
      const q = getActiveQueue().filter(x => x !== id);
      if (beforeId && beforeId !== id) {
        const idx = q.indexOf(Number(beforeId));
        if (idx >= 0) q.splice(idx, 0, id);
        else q.push(id);
      } else {
        q.push(id);
      }
      setActiveQueue(q);
      save(); rows();
    }
    function removeSkillFromQueue(id) {
      id = Number(id); if (!id) return;
      setActiveQueue(getActiveQueue().filter(x => x !== id));
      save(); rows();
    }
    function rows() {
      const all = catalog(g), map = new Map(all.map(a => [a.id, a]));
      const activeQueue = getActiveQueue();
      const activeRank = new Map(activeQueue.map((id, i) => [id, i + 1]));

      // Dynamic Hero Tabs (All, Common, each hero with skills)
      const heroIds = [...new Set(all.map(a => a.heroId).filter(id => id > 0))].sort((a, b) => a - b);
      const tabItems = [
        { key: 'all', label: '全部 (' + all.length + ')' },
        { key: '0', label: '公共技能 (' + all.filter(a => a.heroId === 0).length + ')' },
        ...heroIds.map(hid => ({ key: String(hid), label: heroName(g, hid) + ' (' + all.filter(a => a.heroId === hid).length + ')' }))
      ];
      field('[data-skill-tabs]').innerHTML = tabItems.map(t =>
        '<button type="button" data-stab="' + t.key + '" style="font-size:12px;padding:4px 9px;' + (skillTab === t.key ? 'background:#1f6148;border-color:#7ce3be;color:#fff' : 'background:#182b33;border-color:#3a5966;color:#b8d4df') + '">' + esc(t.label) + '</button>'
      ).join('');

      // Left Pool
      const poolEl = field('[data-skill-pool]'), pScroll = poolEl.scrollTop;
      const filtered = all.filter(a => skillTab === 'all' || String(a.heroId) === skillTab);
      poolEl.innerHTML = filtered.map(a => {
        const rk = activeRank.get(a.id);
        const tag = a.heroId ? heroName(g, a.heroId) : '公共';
        return '<div draggable="true" data-pool-skill="' + a.id + '" style="display:flex;align-items:center;gap:6px;padding:6px 8px;border:1px solid ' + (rk ? '#2a423b' : '#355461') + ';border-radius:7px;background:' + (rk ? '#111f1c' : '#162933') + ';cursor:grab;opacity:' + (rk ? '.68' : '1') + '">' +
          '<div style="flex:1;min-width:0"><div style="font-size:13px"><b>' + esc(a.name) + '</b> <small style="color:#8db6c7">[' + esc(tag) + ']</small></div><div style="font-size:11px;color:#93b0bc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(a.desc) + '">' + esc(a.desc) + '</div></div>' +
          (rk ? '<span style="font-size:11px;color:#7ce3be;white-space:nowrap">#' + rk + '</span>' : '<button type="button" data-add-skill="' + a.id + '" style="padding:2px 8px;font-size:12px;background:#1f6148;border-color:#7ce3be">+</button>') +
        '</div>';
      }).join('') || '<div style="color:#7895a3;font-size:12px;padding:12px;text-align:center">该分类下暂无技能</div>';
      poolEl.scrollTop = pScroll;

      // Right Final Priority Queue
      const host = field('[data-skills]'), qScroll = host.scrollTop;
      field('[data-queue-count]').textContent = String(activeQueue.length);
      host.innerHTML = activeQueue.map((id, i) => {
        const a = map.get(id); if (!a) return '';
        const tag = a.heroId ? heroName(g, a.heroId) : '公共';
        return '<div data-skill="' + id + '" style="display:flex;align-items:center;gap:5px;padding:6px 8px;border:1px solid #3c6958;border-radius:7px;background:#152c25;cursor:grab;user-select:none">' +
          '<span style="min-width:24px;font-weight:bold;color:#ffe0a1;font-size:12px">#' + (i + 1) + '</span>' +
          '<div style="flex:1;min-width:0"><div style="font-size:13px"><b>' + esc(a.name) + '</b> <small style="color:#8cccb5">[' + esc(tag) + ']</small></div><div style="font-size:11px;color:#9bbdb1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(a.desc) + '">' + esc(a.desc) + '</div></div>' +
          '<button type="button" data-up-skill="' + id + '" title="上移一位" style="padding:2px 6px;font-size:11px">↑</button>' +
          '<button type="button" data-down-skill="' + id + '" title="下移一位" style="padding:2px 6px;font-size:11px">↓</button>' +
          '<button type="button" data-top-skill="' + id + '" title="移到最前" style="padding:2px 6px;font-size:11px">顶</button>' +
          '<button type="button" data-del-skill="' + id + '" title="移出队列" style="padding:2px 6px;font-size:11px;background:#5e2b31;border-color:#b86a73">×</button>' +
        '</div>';
      }).join('') || '<div style="color:#7da697;font-size:12px;padding:24px 8px;text-align:center">请从左侧拖动技能到这里，或点「+」按顺序加入</div>';
      host.scrollTop = qScroll;
    }

    field('[data-skill-tabs]').onclick = e => {
      const b = e.target.closest('[data-stab]'); if (!b) return;
      skillTab = b.dataset.stab; rows();
    };
    field('[data-skill-pool]').onclick = e => {
      const b = e.target.closest('[data-add-skill]'); if (!b) return;
      insertSkillToQueue(Number(b.dataset.addSkill), 0);
    };
    field('[data-skill-pool]').ondragstart = e => {
      const card = e.target.closest('[data-pool-skill]'); if (!card) return;
      dragSkillId = Number(card.dataset.poolSkill);
      if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', String(dragSkillId)); }
    };

    const dropZone = field('[data-skill-dropzone]');
    const queueEl = field('[data-skills]');
    function clearDropStyles() {
      dropZone.classList.remove('yd-drag-over');
      queueEl.querySelectorAll('.yd-drop-before').forEach(el => el.classList.remove('yd-drop-before'));
      queueEl.querySelectorAll('[data-skill]').forEach(el => { el.style.opacity = ''; });
    }
    // 鼠标拖拽排序（绕过 Egret 全局 dragstart 拦截，100% 可用）
    let mouseDragId = 0, mouseDragTargetId = 0, mouseDragMoved = false, mouseDownY = 0;
    queueEl.addEventListener('mousedown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const card = e.target.closest('[data-skill]'); if (!card) return;
      e.stopPropagation();
      mouseDragId = Number(card.dataset.skill);
      mouseDragTargetId = 0;
      mouseDragMoved = false;
      mouseDownY = e.clientY;
    });
    w.addEventListener('mousemove', e => {
      if (!mouseDragId) return;
      if (!mouseDragMoved && Math.abs(e.clientY - mouseDownY) < 6) return;
      mouseDragMoved = true;
      clearDropStyles();
      const srcEl = queueEl.querySelector('[data-skill="' + mouseDragId + '"]');
      if (srcEl) srcEl.style.opacity = '0.45';
      const elUnder = w.document.elementFromPoint(e.clientX, e.clientY);
      const overCard = elUnder && elUnder.closest ? elUnder.closest('[data-skill]') : null;
      if (overCard && queueEl.contains(overCard)) {
        const tid = Number(overCard.dataset.skill);
        if (tid !== mouseDragId) {
          overCard.classList.add('yd-drop-before');
          mouseDragTargetId = tid;
        } else {
          mouseDragTargetId = 0;
        }
      } else {
        mouseDragTargetId = 0;
      }
    });
    w.addEventListener('mouseup', () => {
      if (!mouseDragId) return;
      const sid = mouseDragId, tid = mouseDragTargetId, moved = mouseDragMoved;
      mouseDragId = 0; mouseDragTargetId = 0; mouseDragMoved = false;
      clearDropStyles();
      if (moved && sid && tid && sid !== tid) {
        insertSkillToQueue(sid, tid);
      }
    });
    dropZone.ondragover = e => {
      e.preventDefault();
      dropZone.classList.add('yd-drag-over');
      queueEl.querySelectorAll('.yd-drop-before').forEach(el => el.classList.remove('yd-drop-before'));
      const overCard = e.target.closest('[data-skill]');
      if (overCard) overCard.classList.add('yd-drop-before');
    };
    dropZone.ondragleave = e => {
      if (!dropZone.contains(e.relatedTarget)) clearDropStyles();
    };
    dropZone.ondrop = e => {
      e.preventDefault();
      const id = dragSkillId || Number(e.dataTransfer && e.dataTransfer.getData('text/plain'));
      const overCard = e.target.closest('[data-skill]');
      const beforeId = overCard ? Number(overCard.dataset.skill) : 0;
      clearDropStyles();
      dragSkillId = 0;
      if (id) insertSkillToQueue(id, beforeId);
    };
    queueEl.onclick = e => {
      const del = e.target.closest('[data-del-skill]');
      if (del) { removeSkillFromQueue(Number(del.dataset.delSkill)); return; }
      const up = e.target.closest('[data-up-skill]');
      if (up) {
        const id = Number(up.dataset.upSkill), q = getActiveQueue(), idx = q.indexOf(id);
        if (idx > 0) { const tmp = q[idx - 1]; q[idx - 1] = q[idx]; q[idx] = tmp; setActiveQueue(q); save(); rows(); }
        return;
      }
      const down = e.target.closest('[data-down-skill]');
      if (down) {
        const id = Number(down.dataset.downSkill), q = getActiveQueue(), idx = q.indexOf(id);
        if (idx >= 0 && idx < q.length - 1) { const tmp = q[idx + 1]; q[idx + 1] = q[idx]; q[idx] = tmp; setActiveQueue(q); save(); rows(); }
        return;
      }
      const top = e.target.closest('[data-top-skill]');
      if (top) {
        const id = Number(top.dataset.topSkill), q = getActiveQueue().filter(x => x !== id);
        q.unshift(id); setActiveQueue(q); save(); rows();
      }
    };
    field('[data-queue-clear]').onclick = () => { setActiveQueue([]); save(); rows(); log('已清空技能优先级队列，请从左侧按顺序拖入'); };
    field('[data-queue-reset]').onclick = () => { cfg.order = DEFAULT_ORDER.slice(); cfg.disabled = []; save(); rows(); log('已恢复为默认35项技能优先级排序'); };
    field('[data-save]').onclick = () => { read(); save(); };
    field('[data-reset-order]').onclick = () => { cfg.order = DEFAULT_ORDER.slice(); cfg.disabled = []; save(); rows(); log('已恢复为默认35项技能优先级排序'); };

    function startRun() {
      const host = w.__YD_BULWARK_CONSOLE_HOST__; if (host && typeof host.canRun === 'function' && !host.canRun()) { log('上古战场功能当前不可用'); return; }
      if (state.unconfirmed) { log('上一请求结果待核对，请刷新游戏确认状态后重新加载控制台；不会自动重发'); return; }
      if (state.busy || state.running) { log('请先停止当前上古战场脚本并等待操作确认'); return; }
      read(); save();
      let mode = 'normal';
      if (cfg.openingEnabled) {
        if (!cfg.openingTargets.length) { log('已启用刷开局，请先勾选至少一个开局目标技能（或取消勾选刷开局）'); return; }
        const view = findView('BulwarkBattlePanel');
        const round = Number(g.BulwarkModel && g.BulwarkModel.info && g.BulwarkModel.info.round) || 0;
        let canOpening = false;
        try { openingStartCheck(g.BulwarkModel, view); canOpening = true; } catch (e) {
          if (cfg.openingContinue && round >= 1 && view) {
            log('当前已在第 ' + round + ' 关（或已选开局技能），自动跳过刷开局直接继续推关');
            mode = 'normal';
          } else {
            log(e.message); return;
          }
        }
        if (canOpening) {
          if (!view && !findView('BulwarkMainPanel')) { log('请先打开上古战场主页或第1关'); return; }
          mode = 'opening';
          state.opening = { attempt: round > 0 ? 1 : 0, spent: 0, missed: false, weakFallback: false, awaitViewUntil: 0 };
        } else {
          state.opening = null;
        }
      } else {
        state.opening = null;
      }
      state.mode = mode; state.owner = g; state.actor = String(g.actorModel && g.actorModel.actorID || ''); state.running = true;
      const token = ++state.token; state.lastRound = 0; state.refreshed = 0; state.rejected.clear(); state.parkedNezha.clear(); state.nezhaRetired = false; state.fullUnlockRelayoutDone = false; state.relayoutMoved.clear();
      log(mode === 'opening'
        ? '开始刷开局：' + (cfg.openingContinue ? '命中后自动无缝转入推关' : '命中后暂停手选') + '；开局阶段不用气；钻石上限 ' + cfg.openingDiamondLimit
        : '开始上古战场推关（至通关' + cfg.stopRound + '关）：' + [cfg.autoLayout ? '自动布阵开战' : '手动布阵开战', cfg.autoSkill ? '自动选技' : '', cfg.autoFire ? '全程用气' : '', '自动丹药升4级', cfg.autoRevive ? '翻车复活' : ''].filter(Boolean).join(' + '));
      tick(token);
    }

    field('[data-opening-enabled]').onchange = () => { read(); save(); updateStartButtonLabel(); };
    field('[data-opening-continue]').onchange = () => { read(); save(); updateStartButtonLabel(); };
    field('[data-start]').onclick = () => startRun();
    field('[data-stop-run]').onclick = () => stop();
    field('[data-hide]').onclick = () => { panel.style.display = 'none'; };
    field('[data-export]').onclick = () => {
      read();
      const a = w.document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify({ version: 2, config: cfg }, null, 2)], { type: 'application/json' }));
      a.href = url; a.download = '上古战场策略.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    field('[data-import]').onclick = () => field('[data-file]').click();
    field('[data-file]').onchange = async e => {
      try {
        const f = e.target.files[0]; if (!f) return; if (f.size > 1000000) throw Error('配置文件过大');
        const data = JSON.parse(await f.text()); cfg = normalize(data.config || data, catalog(g).map(a => a.id));
        save(); panel.remove(); state.panel = null; openPanel();
      } catch (e) { log('导入失败：' + e.message); }
    };
    renderBlueprintUI(); rows(); openingRows(); updateStartButtonLabel(); renderStatus();
  }

  const button = w.document.createElement('button');
  button.id = 'yd_bulwark_launcher'; button.textContent = '上古战场';
  button.style.cssText = 'position:fixed;right:18px;bottom:150px;z-index:2147482999;background:#173c39;color:#ffe0a1;border:1px solid #aaad7d;border-radius:10px;padding:10px 16px;font-weight:bold;cursor:pointer';
  button.onclick = openPanel;
  if (!w.__YD_BULWARK_CONSOLE_HOST__) w.document.body.appendChild(button);

  w.YDBulwark = {
    version: 'console-v22-nezha4-lv6',
    openPanel, stop,
    dispose() { stop('脚本已更新'); button.remove(); if (state.panel) state.panel.remove(); state.panel = null; },
    getConfig() { return JSON.parse(JSON.stringify(cfg)); },
    getStatus() { return { running: state.running, mode: state.mode, action: state.action, opening: state.opening && { attempt: state.opening.attempt, spent: state.opening.spent, missed: state.opening.missed }, logs: state.logs.slice(-30) }; },
    core: {
      native, normalize, normalizeBlueprint, blueprintHeroIds, blueprintCoveredCells, canPlaceBlueprintItem, buildDefaultBlueprint, findElixirCandidate,
      hasReachedTarget, chooseAbility, openingChoice, openingStartCheck, tickOpening, buyItemPack, buyFirePack,
      placements, footprint, planReady, planOpeningReady, fightStartPlan, uidPos, decode, defaults, synchronizeReadyView, verifyReadyView
    }
  };
  openPanel();
})(window);
