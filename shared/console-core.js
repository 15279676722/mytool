// Single-role console. Host owns the view, game instance and permissions.
(function (root, factory) {
  if (typeof module === "object" && module.exports && typeof window === "undefined") module.exports = factory();
  else root.YDConsoleCore = factory();
})(typeof window === "undefined" ? this : window, function () {
  "use strict";
  const LIMITS = Object.freeze([50, 100, 500, 1000, 0]);
  const CATALOG = Object.freeze({
    spellCheck: ["bulwarkAutomation"],
    redeemCodes: ["redeemCodes"],
    chestExchange: ["chestOpen", "equipRefine"],
    equipRefine: ["equipRefine"],
    equipRefineLimit: ["equipRefineLimit"]
  });
  const STONE = 14600000;
  const REDEEM_CODES = [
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

  function limitText(n) {
    if (LIMITS.indexOf(n) < 0) throw Error("精炼次数设置无效，请重新选择");
    return n ? n + " 次" : "全部";
  }
  function number(value, label) {
    if (value == null || value === "" || !Number.isSafeInteger(Number(value)) || Number(value) < 0)
      throw Error(label + "未同步");
    return Number(value);
  }
  function amount(ob, id) {
    return number(ob.getItemCountById(id), "背包数据");
  }
  function quote(q, stock) {
    if (!q || q.result !== 0) throw Error(q && q.message || "查询失败，请检查助手功能是否开放");
    if (![q.day, q.used, q.limit, q.available].every(n => Number.isSafeInteger(n) && n >= 0))
      throw Error("未读到有效额度");
    const limit = Math.min(1000000, q.limit);
    const remaining = Math.max(0, limit - q.used);
    return {day:q.day, used:q.used, limit, remaining, stock, count: Math.min(remaining, stock, q.available)};
  }
  function send(model, tag, payload, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("请求超时，结果待核对")), ms);
      const finish = fn => value => { clearTimeout(timer); fn(value); };
      try { model.Rpc(tag, payload, finish(resolve), finish(reject)); }
      catch (e) { finish(reject)(e); }
    });
  }
  function message(e) {
    return String(e && (e.error || e.message || e.msg) || e || "请求失败");
  }
  // Keep the selected fragments separate. A pack can only target one spell.
  // Prefer scarce options, then single-use types. Reserve one-unit remainders
  // before using flexible packs. Only return success for a concrete allocation.
  function allocate(spells, purple, blue) {
    const packs = purple.concat(blue).map(p => ({...p, left:p.count}));
    const plan = [], shortages = [];
    const requests = spells.filter(s => s.need > 0).map(s => {
      const choices = [];
      packs.forEach(p => p.opts.forEach((o, idx) => {
        if (o && Number(o.id || o.itemId) === s.fid) {
          const give = number(o.count == null ? 1 : o.count, "自选包产出");
          if (give) choices.push({p, idx, give});
        }
      }));
      return {s, choices, left:s.need};
    });
    requests.sort((a,b) => a.choices.length-b.choices.length || Number(a.s.isBlue)-Number(b.s.isBlue));
    function take(r, options, demand) {
      for (const opt of options) {
        const n = Math.min(opt.p.left, Math.floor(demand / opt.give));
        if (n <= 0) continue;
        plan.push({fid:r.s.fid, name:r.s.name, packId:opt.p.id, idx:opt.idx, give:opt.give, count:n});
        opt.p.left -= n;
        r.left -= n * opt.give;
        demand -= n * opt.give;
      }
    }
    for (const r of requests) {
      r.choices.sort((a,b) => b.give-a.give || a.p.opts.length-b.p.opts.length);
      const largest = r.choices.find(o => o.p.left > 0);
      if (largest) take(r, r.choices.filter(o => o.give === 1), r.left % largest.give);
    }
    for (const r of requests) {
      take(r, r.choices, r.left);
      if (r.left) shortages.push({fid:r.s.fid, name:r.s.name, count:r.left});
    }
    return {enough:shortages.length === 0, plan, shortages};
  }
  function analyzeSpellNeeds(g, translate){
    var ob=g&&g.OpenBoxModel,wm=g&&g.WarlordModel,cfg=g&&g.Config||{};
    if(!ob||typeof ob.getItemCountById!=="function"||!wm||typeof wm.getWarlordList!=="function")throw new Error("群雄/背包模块未就绪，请先进入游戏");
    var itemsCfg=cfg.KnightsItemConfig||{},selCfg=cfg.KnightsUseItemSelectConfig||{};
    function txt(v,fb){try{return (translate && translate(v))||(cfg.KnightsLangConfig&&cfg.KnightsLangConfig[v])||String(v||fb||"");}catch(e){return String(fb||"");}}
    var randomPacks=[],purplePacks=[],bluePacks=[];
    var purpleOptByFrag={},blueOptByFrag={};
    Object.keys(itemsCfg).forEach(function(k){
      var it=itemsCfg[k];if(!it)return;
      var nm=txt(it.name,"");
      if(!/法术/.test(nm)||!/包|箱|袋|卡/.test(nm))return;
      var cnt=amount(ob, it.id);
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
      if(!isSpell)return;
      if(!fid)throw Error("法术碎片配置未就绪");
      var isBlue=!!blueOptByFrag[fid]||(purpleOptByFrag[fid]&&purpleOptByFrag[fid].give>=3);
      var actNeed=0;
      if(!(Number(w.uid)>0)&&Array.isArray(c.activateCost)){
        c.activateCost.forEach(function(x){if(Number(x.id)===fid)actNeed+=Number(x.count)||0;});
      }
      var curLv=Number(w.uid)>0?(Number(w.lv||w.level)||0):0;
      var curStar=Number(w.uid)>0?(Number(w.star)||0):0;
      var maxLv=(typeof w.getMaxLevel==="function"?Number(w.getMaxLevel()):0)||Number(c.maxLevel||c.maxLv||0)||60;
      var maxStar=(typeof w.getMaxStar==="function"?Number(w.getMaxStar()):0)||Number(c.maxStar||0)||20;
      if(maxLv>60&&c.maxLevel)maxLv=Number(c.maxLevel);
      if(maxStar>25&&c.maxStar)maxStar=Number(c.maxStar);
      var lvNeed=0;for(var l=curLv;l<maxLv;l++)lvNeed+=costFor(c.levelUpCost,l,fid);
      var stNeed=0;for(var s=curStar;s<maxStar;s++)stNeed+=costFor(c.starUpCost,s,fid);
      var have=amount(ob, fid);
      var totalReq=actNeed+lvNeed+stNeed;
      var need=Math.max(0,totalReq-have);
      spells.push({w:w,id:w.id,name:txt(c.name,"#"+w.id),fid:fid,isBlue:isBlue,curLv:curLv,maxLv:maxLv,curStar:curStar,maxStar:maxStar,have:have,need:need});
    });
    var haveRandom=randomPacks.reduce(function(s,p){return s+p.count;},0);
    var havePurple=purplePacks.reduce(function(s,p){return s+p.count;},0);
    var haveBlue=bluePacks.reduce(function(s,p){return s+p.count;},0);

    if (!spells.length) throw Error("暂无可读取的法术，请先进入主城并等待群雄数据加载");
    const needBlue = spells.reduce((n,s) => n + (s.isBlue ? s.need : 0), 0);
    const needPurple = spells.reduce((n,s) => n + (!s.isBlue ? s.need : 0), 0);
    return Object.assign({spells,randomPacks,purplePacks,bluePacks,purpleOptByFrag,blueOptByFrag,
      haveRandom,havePurple,haveBlue,needPurple,needBlue}, allocate(spells, purplePacks, bluePacks));
  }
  function spellSummaryText(rep) {
    const missing = rep.spells.filter(s => s.need > 0).length;
    const head = "法术 " + rep.spells.length + " 种（" + missing + " 未满）：稀有缺 " + rep.needPurple + " 张，精良缺 " + rep.needBlue +
      " 张｜随机包 " + rep.haveRandom + "，紫包 " + rep.havePurple + "，蓝包 " + rep.haveBlue + "｜";
    if (!missing) return head + "✅ 全部法术已满级满星";
    if (rep.enough) return head + "✅ 自选包足够精确拉满";
    const shortBlue = (rep.shortages || []).reduce((n, x) => {
      const sp = rep.spells.find(s => s.fid === x.fid);
      return n + (sp && sp.isBlue ? x.count : 0);
    }, 0);
    const shortPurple = (rep.shortages || []).reduce((n, x) => {
      const sp = rep.spells.find(s => s.fid === x.fid);
      return n + (sp && !sp.isBlue ? x.count : 0);
    }, 0);
    const needMorePurple = shortPurple + Math.ceil(shortBlue / 3);
    return head + "❌ 还差 " + (shortPurple ? ("稀有 " + shortPurple + " 张") : "") + (shortPurple && shortBlue ? " + " : "") + (shortBlue ? ("精良 " + shortBlue + " 张") : "") + "（约差 " + needMorePurple + " 个紫自选包）";
  }

  function getEquipmentRefinePlan(g, names) {
    var model = g && g.OpenBoxModel;
    var equipModel = g && g.EquipModel;
    var cfg = g && g.Config;
    if (!model || !equipModel || !cfg || !cfg.KnightsRefineConfig || !model.getEquipByPart ||
        !equipModel.getLvBySlot || !equipModel.checkRefineOpenById) {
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
    var stones = amount(model, STONE);
    var rows = [];
    for (var part = 1; part <= 12; part++) {
      var equip = model.getEquipByPart(part);
      if (!equip) continue;
      var itemCfg = (cfg.KnightsItemConfig || {})[equip.id] || {};
      var eligible = !!equipModel.checkRefineOpenById(equip.id);
      var star = number(equipModel.getLvBySlot(part), "装备星级");
      var tier = cfg.KnightsRefineConfig[star] || {};
      var costs = (tier.cost || []).filter(function(cost) {
        return cost && Number(cost.id) > 0 && Number(cost.count) > 0;
      });
      var row = {
        part: part,
        name: names && names[part] || "部位" + part,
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


  function create(host) {
    const sleep = host.sleep || (ms => new Promise(r => setTimeout(r,ms)));
    const emit = host.log || (() => {});
    const metric = host.metric || (() => {});
    const locks = new Set();
    const keyFor = id => ["chestExchange","equipRefine","chest","quota"].includes(id) ? "equipment" : id;
    function busy(id) { return locks.has(keyFor(id)); }
    function requireAccess(id) {
      const keys = CATALOG[id === "quota" ? "chestExchange" : id];
      if (!keys || !keys.every(k => host.allowed(k))) throw Error("当前区服或功能未授权，请检查账号选区。");
    }
    function session(id, active) {
      const log = (text,level) => emit(text,level,id);
      const g = host.game(), actor = g && g.actorModel && g.actorModel.actorID, server = host.server();
      if (!actor || !server) throw Error("请先进入游戏主城");
      requireAccess(id);
      const ob = g.OpenBoxModel, eq = g.EquipModel, fuli = g.FuliModel;
      function check() {
        if (!active()) throw Error("任务已停止");
        if (g !== host.game() || server !== host.server() || !g.actorModel || actor !== g.actorModel.actorID ||
            (id === "redeemCodes" ? g.FuliModel !== fuli : g.OpenBoxModel !== ob || g.EquipModel !== eq))
          throw Error("角色或场景已切换，已停止，请核对上次操作");
        requireAccess(id);
      }
      async function wait(ms) {
        for (let left=ms; left>0; left-=250) { check(); await sleep(Math.min(left,250)); }
        check();
      }
      async function rpc(model,tag,data,timeout=12000,retry=false) {
        if (!model || typeof model.Rpc !== "function") throw Error("当前功能接口未就绪");
        for (let attempt=0; attempt<6; attempt++) {
          check();
          let r;
          try { r = await (host.send || send)(model,tag,data,timeout); }
          catch (e) {
            if (!message(e).includes("action_rate_limited")) throw Error(message(e));
            r = e;
          }
          check();
          if (!message(r).includes("action_rate_limited")) return r;
          if (!retry || attempt===5) throw Error("请求限频，稍后再试");
          const delay = Math.max(1000,Number(r.retryAfterMs || (r.data && r.data.retryAfterMs)) || 1000*Math.pow(2,attempt));
          if (delay>60000) throw Error("限频等待超过一分钟，稍后再试");
          metric("rateLimit",1,"限频等待","warn");
          log("限频，等待 " + Math.ceil(delay/1000) + " 秒","warn");
          await wait(delay);
        }
      }
      check();
      return {g,ob,eq,fuli,check,wait,rpc,log};
    }
    function plan(g) { return getEquipmentRefinePlan(g, host.names && host.names()); }
    function idle(ob) {
      if (ob.getAutoModel && (ob.getAutoModel() || {}).isOpen)
        throw Error("游戏自动开箱正在运行，关闭后再试");
    }
    async function query(ctx) {
      const {ob,rpc} = ctx;
      if (!ob || !ob.getItemCountById) throw Error("角色或宝箱数据未就绪");
      const q = await rpc(ob,10154,{count:0},8000);
      return Object.assign(quote(q,amount(ob,10400000)), {stones:amount(ob,STONE)});
    }
    async function exchange(ctx,limit) {
      const {g, ob, eq, rpc, wait, check,log} = ctx;
      if (!ob || !eq || !eq.Rpc) throw Error("开箱或精炼接口未就绪");
      idle(ob);
      plan(g); // Validate refine support before consuming chests.
      log("查询今日可转换箱数");
      const q = await query(ctx);
      check();
      if (!q.remaining) return log("今日额度已用完，已转 " + q.used + " 箱");
      if (!q.count) return log("无可转换宝箱，今日剩余额度 " + q.remaining);
      idle(ob);
      log("今日已转 " + q.used + " 箱，本次转换 " + q.count + " 箱");
      let receipt;
      try { receipt = await rpc(ob,10154,{count:q.count,day:q.day,used:q.used},8000); }
      catch (e) { throw Error("转换未确认，不重复发送，下次先查额度（" + message(e) + "）"); }
      if (!receipt || receipt.result !== 0) throw Error(receipt && receipt.message || "转换未确认");
      if (receipt.day !== q.day || !Number.isSafeInteger(receipt.converted) || receipt.converted <= 0 || receipt.converted > q.count)
        throw Error("转换回执异常，请核对今日额度");
      const summary = "转换 " + receipt.converted + " 箱" +
        (Number.isSafeInteger(receipt.experience) ? "，经验 +" + receipt.experience : "");
      const expected = receipt.supremeStones;
      if (expected === 0) return log(summary + "，本次无至尊神石");
      if (!Number.isSafeInteger(expected) || expected < 0) throw Error(summary + "，神石回执异常，暂停精炼");
      for (let i=0; i<=40; i++) {
        const delta = amount(ob,STONE) - q.stones;
        if (delta >= expected) {
          log(summary + "，至尊神石到账 +" + delta + "，开始平均精炼");
          return refine(ctx,limit,false);
        }
        if (i<40) await wait(200);
      }
      throw Error(summary + "，神石到账待确认，跳过本次精炼");
    }
    async function recycle(ctx, mode) {
      const {ob, rpc, wait, check,log} = ctx;
      let total=0;
      while (true) {
        check();
        idle(ob);
        const open = ob.getOpenList ? ob.getOpenList() : [];
        if (!open || !open.length) return total;
        if (!Array.isArray(open) || open.some(x => !x || !Number.isSafeInteger(Number(x.uid)) ||
            Number(x.uid)<=0 || host.protected(x))) throw Error("开箱位存在受保护或未知装备，请先核对");
        const available = mode !== "sell" && ob.isSystemOpen && ob.isSystemOpen(8,false) &&
          !ob.checkElfResolutionTimeLimit() ? Number(ob.getSurplusElfResolutionCount()) : 0;
        if (mode === "decompose" && !(available > 0)) throw Error("分解未解锁或今日分解额度已满");
        const type = available>0 ? 1 : 0;
        const n = Math.min(20,host.sellBatch(),type ? available : 20);
        const uids = open.slice(0,n).map(x => Number(x.uid));
        if (!uids.length) throw Error("无法读取回收数量");
        const r = await rpc(ob,10002,{uids,type,decomposes:[]});
        if (!r || r.result !== 0 || !Array.isArray(r.uids) || !r.uids.length ||
            r.uids.some(uid => !uids.includes(Number(uid)))) throw Error("装备回收未确认，请核对");
        const confirmed = new Set(r.uids.map(Number));
        const list = ob.getOpenList();
        for (let i=list.length-1;i>=0;i--) if (confirmed.has(Number(list[i].uid))) list.splice(i,1);
        total += confirmed.size;
        host.dispatch(23,type,r.items || []); host.dispatch(16); host.dispatch(18);
        const msg = (type ? "分解" : "出售") + "装备 " + confirmed.size + " 件";
        metric("chestSell",confirmed.size,msg,"success");
        log(msg);
        await wait(100);
      }
    }
    async function refine(ctx,limit,standalone,mode) {
      const {g,eq,ob,check,wait,rpc,log} = ctx;
      if (!eq || !eq.Rpc || !ob || !ob.getItemCountById) throw Error("装备数据尚未加载");
      plan(g);
      idle(ob);
      const recycled = standalone ? await recycle(ctx,mode) : 0;
      let refined=0, stonesSpent=0, reason="";
      while (!limit || refined<limit) {
        check();
        idle(ob);
        const current = plan(g);
        const row = current.candidates.find(x => x.affordable);
        if (!row) {
          if (!current.candidates.length) reason="没有可继续精炼的已穿戴装备";
          else reason=current.candidates[0].costs.some(c => Number(c.id)!==STONE && amount(ob,c.id)<c.count)
            ? "精炼缺少其他材料" : "至尊神石不足";
          break;
        }
        const r = await rpc(eq,10009,{type:row.part},12000,true);
        if (!r || (r.result !== undefined && r.result !== 0) || !r.slot) throw Error("精炼结果未确认，停止以免重复扣除");
        if (ob.updateEquipByPart) ob.updateEquipByPart(row.part,r.slot);
        host.dispatch(25);
        let after, stones;
        for (let j=0;j<=40;j++) {
          check();
          after = number(eq.getLvBySlot(row.part),"装备星级");
          stones = amount(ob,STONE);
          if (after>row.star || stones<current.stones) break;
          if (j===40) throw Error("精炼回包后数据未变化，请核对，不自动重发");
          await wait(120);
        }
        refined++;
        stonesSpent += Math.max(0,current.stones-stones);
        const msg = row.name + " 精炼 " + row.star + "→" + after + "，累计 " + refined + " 次";
        metric("equipRefine",1,msg,"success");
        if (host.progress) host.progress({refined,stonesSpent,stonesLeft:stones,recycled});
        if (refined===1 || refined%10===0 || limit) log(msg);
        if (limit && refined===limit) break;
        await wait(350);
      }
      check();
      const stonesLeft = amount(ob,STONE);
      log((reason || "达到本次上限") + "，精炼 " + refined + " 次，消耗神石 " + stonesSpent + "，剩余 " + stonesLeft);
      return {refined,stonesSpent,stonesLeft,recycled,reason};
    }
    async function redeem(ctx) {
      const {g,fuli,rpc,wait,check,log} = ctx;
      if (!fuli || !fuli.Rpc) throw Error("兑换码接口尚未加载");
      const result={success:0,failed:0,used:0,expired:0};
      for (let i=0; i<REDEEM_CODES.length; i++) {
        if (i) await wait(900);
        check();
        const item=REDEEM_CODES[i], code=item.code;
        let r;
        try { r=await rpc(fuli,10080,{redeemcode:code},12000,true); }
        catch (e) { check(); r={message:message(e)}; }
        const status=r && r.result!=null ? Number(r.result) : -1;
        const prefix=(i+1)+"/"+REDEEM_CODES.length+" "+code+" ";
        if (status===0) {
          result.success++;
          const rewards=(Array.isArray(r.rewards)?r.rewards:[]).map(v=>{
            const cfg=g.Config && g.Config.KnightsItemConfig && g.Config.KnightsItemConfig[v.id];
            return (cfg && host.text(cfg.name) || "道具"+v.id)+"×"+(v.count || v.num || 0);
          });
          if (Number(r.voucherAmount)>0) {
            rewards.push("代金券×"+r.voucherAmount);
            host.dispatch("VOUCHER_BALANCE_UPDATE",{force:true});
          }
          metric("redeemCode",1,code+" 领取成功","success");
          log(prefix+"领取成功 "+rewards.join("、"),"success");
        } else {
          result.failed++;
          if (status===2) result.used++;
          if (status===3) result.expired++;
          const reason = ({1:"兑换码无效",2:"已领取",3:"已过期"})[status] ||
            (r && (r.error || r.message)) || "结果未确认";
          if (status!==2) metric("error",1,code+" "+reason,"error");
          log(prefix+reason,status===2?"warn":"error");
        }
      }
      log("兑换码成功 "+result.success+"，已领 "+result.used+"，过期 "+result.expired+
        "，失败 "+(result.failed-result.used-result.expired));
      return result;
    }
    async function run(id, opts={}) {
      const key=keyFor(id);
      if (locks.has(key)) throw Error("相同任务或开箱操作仍在处理，请稍后再试");
      const ctx=session(id,opts.active || (()=>true));
      locks.add(key);
      try {
        if (id==="spellCheck") return analyzeSpellNeeds(ctx.g,host.text);
        if (id==="redeemCodes") return await redeem(ctx);
        if (id==="quota") return await query(ctx);
        const limit = opts.limit;
        limitText(limit);
        if (id==="equipRefineLimit") return limit;
        if (id==="chestExchange") return await exchange(ctx,limit);
        if (id==="equipRefine") return await refine(ctx,limit,true,opts.recycle || "auto");
        throw Error("未知功能");
      } finally { locks.delete(key); }
    }
    return {run,busy,requireAccess,plan:()=>plan(host.game())};
  }
  function forGame(win, host) {
    return create(Object.assign({
      game:()=>win.GameGlobalYDXZ,
      server:()=>Number(win.UserInfo && win.UserInfo.ServerID),
      names:()=>win.OpenBoxConst && win.OpenBoxConst.partChineseName,
      text:v=>{
        try {
          const util=win.CommonUtils && win.CommonUtils.ConvertLanguageToText ? win.CommonUtils : win.OpenBoxUtil;
          return util && util.ConvertLanguageToText(v);
        } catch (_) { return ""; }
      },
      protected:item=>win.EquipmentCraft && win.EquipmentCraft.protectedEquip && win.EquipmentCraft.protectedEquip(item),
      dispatch:(...args)=>{
        try { (win.GameGlobalYDXZ.MessageCenter || win.MessageCenter).ins().dispatch(...args); } catch (_) {}
      }
    },host));
  }
  return Object.freeze({create,forGame,quote,allocate,analyzeSpellNeeds,spellSummaryText,limitText,LIMITS,CATALOG});
});
