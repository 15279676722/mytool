(function (win) {
    "use strict";

    if (win.__JQ_AUTOMATION_LOADED__) return;
    win.__JQ_AUTOMATION_LOADED__ = true;

    var CONFIG = {
        activityType: 36,
        normalDrawCount: 10,
        goldPoint: 6,
        actionGapMs: 100,
        requestTimeoutMs: 15000,
        maxRateLimitRetries: 6,
        rateLimitBaseCooldownMs: 2000,
        rateLimitMaxCooldownMs: 60000,
        rateLimitJitterMs: 300,

        normalAutoBuyDice: false,
        autoSecretGift: false,
        autoHuntGift: false,
        normalBuyBatch: 9999,
        normalMaxDiamondSpend: 5000000,
        expectedDicePrice: 50,
        claimMilestoneRewards: false,
        logEvery: 1,

        chestSpeedGear: 1,
        chestBatchSize: 50,
        chestSellBatchSize: 20,
        chestGapMs: 100,

        equipRefineRecycleMode: "auto",
        equipRefineMaxSteps: 0,
        equipRefineRequestGapMs: 350,

        artifactUpgrade: false,
        artifactGapMs: 100,
        artifactComposeGapMs: 500,
        artifactComposeAutoForge: true,
        artifactComposeKeepLegend: true,
        artifactComposeUseChaos: true,
        artifactComposeUseStone: true,
        artifactComposeAttrType: 0,
        artifactComposeSuperUid: 0,

        meritShopType: 0,
        meritShopTarget: 1000000,

        huntCount: 15,
        huntReadyWaitMs: 3200,
        huntGapMs: 100,
        huntMinimumBaitStock: 16,
        basicBaitId: 30400001,
        maxConsecutiveNoCatch: 10,
        noCatchRetryDelayMs: 1200
    };

    var state = {
        active: "",
        stopped: false,
        runCount: 0,
        logs: [],
        spentDiamonds: 0,
        boughtDice: 0,
        rateLimitCount: 0,
        equipRefineCount: 0,
        equipRefineStones: 0
    };

    var CHEST_SPEEDS = [1, 2, 3, 5];
    var CHEST_PROFILES = {
        1: { factor: 1, sellBatch: 20 },
        2: { factor: 1.2, sellBatch: 20 },
        3: { factor: 1.4, sellBatch: 25 },
        5: { factor: 1.5, sellBatch: 50 }
    };
    var EQUIP_REFINE_STONE_ID = 14600000;
    var EQUIP_REFINE_RECYCLE_MODES = ["auto", "sell", "decompose"];
    var EQUIP_REFINE_LIMITS = [50, 100, 500, 1000, 0];
    var SOUL_PANEL_SCALE = 1.42;
    var FEATURE_HELP = {
        "魔兽": "魔兽自动化包含：\n合成目标：选择自动合成要保留到的品质。\n自动开蛋：开启后才自动消耗所选择的蛋。\n蛋种：选择要开启的魔兽蛋。\n经验喂养：开启后把经验精灵喂给指定魔兽。\n喂养目标：选择经验喂养对象。\n开始养成：启动魔兽合成、开蛋和喂养任务；任务启动后可以关闭面板继续运行。",
        "群雄": "群雄自动化当前尚未加入。该分类保留用于后续扩展，不会发起任何游戏操作。",
        "秘宝": "秘宝自动化当前尚未加入。该分类保留用于后续扩展，不会发起任何游戏操作。",
        "魂卡": "打开魂卡洗练：选择当前魂卡和目标词条，自动洗练魂力、觉醒魂力或天赐。\n魂力与觉醒魂力：必须先把下方4条觉醒魂力全部洗成目标属性且为红色并锁满；此时才锁定上方魂力中的第一条红色目标词条，共5条锁。剩余上方词条不锁定、不判断颜色，只检查最终属性类型，直到洗练完成。\n天赐：全程不考虑颜色，只判断目标词条数量是否达到设定值。\n打开魂卡淬炼：对魂力、觉醒魂力和天赐逐条提升数值，当前词条满值后自动切换下一条。\n所有洗练和淬炼都可以在子面板中单独停止。",
        "宝箱": "按以下顺序操作：\n1. 开始开箱：批量开启宝箱并自动处理本批装备。\n2. 开箱倍速：可在任务运行中切换，后续开箱和出售批次立即采用新倍速。\n3. 装备回收：选择优先分解、仅出售或仅分解；优先分解会在额度用完后自动出售。\n4. 一键精炼：先按回收方式处理当前待处理装备，再用现有至尊神石精炼已穿戴装备。\n5. 精炼次数：设置本次最多精炼次数，选择“全部”会一直用到神石不足或装备满级。\n精炼始终选择当前星级最低的已穿戴装备，同星级按部位顺序轮流。",
        "秘境寻宝": "普通骰子十连：连续执行普通骰子十连。\n黄金骰子6点：使用黄金骰子并固定选择6点。\n普通自动补骰：普通骰子不足时允许用钻石补购。\n钻石上限：限制本次普通骰子补购最多消耗多少钻石。\n领取进度奖励：开启后自动领取达到条件的进度宝箱。\n秘境礼包自动购买：自动购买符合条件且不需要付费的秘境礼包。\n缺骰补购：当前角色本期有效，优先648，售罄或用完额度后再补328。点击档位选择总份数，启用后缺骰自动扣券。\n购买648/328档礼包：手动购买需要确认。",
        "神器": "神器锻造并分解：自动执行神器锻造，随后分解新产出的神器。材料不足、结果不明确或数据未同步时会停止，避免重复消耗。",
        "礼包": "扫描全部礼包并购买：读取商店、活动和活动礼包配置，可按类型筛选。付费礼包仍需逐笔在游戏支付窗口确认；不会绕过支付确认。",
        "宝石": "宝石买光并合成：自动购买一轮宝石并合成到设定等级。\n按组合合成：使用当前选定的宝石组合进行合成。\n目标等级：切换自动合成目标。\n组合设置：切换宝石融合组合。",
        "捕猎": "捕猎15倍：优先使用库存足够的诱饵，自动捕猎并出售猎物。\n捕猎礼包自动购买：自动购买符合条件且不需额外付费的捕猎礼包。"
    };

    var nextTaskToken = 1;
    var tasksByName = {};
    var tasksByToken = {};
    var taskButtons = {};
    var claimRewardsBusy = false;
    var equipRefineAdaptiveGapMs = CONFIG.equipRefineRequestGapMs;

    var ui = win.eui;
    var egret = win.egret;
    var stage = null;
    var root = null;
    var panel = null;
    var panelVisible = false;
    var statusLabel = null;
    var toggleButton = null;
    var toggleLabel = null;
    var buyButton = null;
    var claimButton = null;
    var budgetButton = null;
    var domRoot = null;
    var domPanel = null;
    var domToggleLabel = null;
    var domStatus = null;
    var giftPanel = null;
    var giftRowsLayer = null;
    var giftStatusLabel = null;
    var giftPageLabel = null;
    var giftCatalog = [];
    var giftSelected = {};
    var giftPage = 0;
    var giftCategoryFilter = "全部";
    var giftRunning = false;
    var autoGiftNextAt = { secret: 0, hunt: 0 };

    var SETTINGS_KEY = "jq_automation_settings_v1";
    var BUDGET_OPTIONS = [
        500000,
        1000000,
        5000000,
        10000000,
        50000000,
        500000000
    ];

    function sleep(ms) {
        return new Promise(function (resolve) {
            setTimeout(resolve, ms);
        });
    }

    function isWebVersion() {
        var protocol = String(
            win.location && win.location.protocol || ""
        ).toLowerCase();
        return protocol === "http:" || protocol === "https:";
    }

    function removeWebGiftPanel() {
        if (!isWebVersion() || !win.document) return;
        var existing = win.document.getElementById("jq_gift_panel");
        if (existing && existing.parentNode) {
            existing.parentNode.removeChild(existing);
        }
    }

    function errorText(error) {
        if (typeof error === "string") return error;
        try {
            return error && (
                error.message ||
                error.error ||
                error.reason ||
                JSON.stringify(error)
            ) || String(error);
        } catch (_) {
            return String(error);
        }
    }

    function isRateLimited(value) {
        return errorText(value).indexOf("action_rate_limited") >= 0;
    }

    function isTimeout(value) {
        var text = errorText(value).toLowerCase();
        return (
            text.indexOf("request_timeout") >= 0 ||
            text.indexOf("socket_unavailable") >= 0 ||
            text.indexOf("timeout") >= 0 ||
            text.indexOf("timed out") >= 0
        );
    }

    function isHuntNotReady(value) {
        return !!value && (
            value.error === "hunt_not_ready" ||
            value.message === "hunt_not_ready" ||
            errorText(value).indexOf("hunt_not_ready") >= 0
        );
    }

    function retryAfter(value) {
        var valueMs =
            Number(value && value.retryAfterMs) ||
            Number(value && value.data && value.data.retryAfterMs) ||
            0;
        return valueMs > 0 ? valueMs : 0;
    }

    function chestProfile(gear) {
        return CHEST_PROFILES[Number(gear)] || CHEST_PROFILES[1];
    }

    function chestDelay(ms, gear) {
        return Math.max(
            0,
            Math.round((Number(ms) || 0) / chestProfile(gear).factor)
        );
    }

    function chestSellBatchSize(baseSize, gear) {
        return Math.min(
            50,
            Math.max(
                Number(baseSize) || 1,
                chestProfile(gear).sellBatch
            )
        );
    }

    function chestSpeedButtonText() {
        var gear = CONFIG.chestSpeedGear;
        return (
            "开箱倍速：" + gear + "x（实际约" +
            chestProfile(gear).factor + "x）"
        );
    }

    function cycleChestSpeed() {
        var index = CHEST_SPEEDS.indexOf(CONFIG.chestSpeedGear);
        CONFIG.chestSpeedGear =
            CHEST_SPEEDS[(index + 1) % CHEST_SPEEDS.length];
    }

    function equipRefineRecycleText() {
        var labels = {
            auto: "优先分解",
            sell: "仅出售",
            decompose: "仅分解"
        };
        return "装备回收：" +
            (labels[CONFIG.equipRefineRecycleMode] || "优先分解");
    }

    function equipRefineLimitText() {
        return "精炼次数：" +
            (CONFIG.equipRefineMaxSteps
                ? CONFIG.equipRefineMaxSteps + "次"
                : "全部");
    }

    function cycleEquipRefineRecycleMode() {
        var index = EQUIP_REFINE_RECYCLE_MODES.indexOf(
            CONFIG.equipRefineRecycleMode
        );
        CONFIG.equipRefineRecycleMode =
            EQUIP_REFINE_RECYCLE_MODES[
                (index + 1) % EQUIP_REFINE_RECYCLE_MODES.length
            ];
    }

    function cycleEquipRefineLimit() {
        var index = EQUIP_REFINE_LIMITS.indexOf(
            CONFIG.equipRefineMaxSteps
        );
        CONFIG.equipRefineMaxSteps =
            EQUIP_REFINE_LIMITS[
                (index + 1) % EQUIP_REFINE_LIMITS.length
            ];
    }

    function rateCooldownWaitMs(value, attempt) {
        var serverWaitMs = retryAfter(value);
        var jitterMs = Math.floor(
            Math.random() * CONFIG.rateLimitJitterMs
        );
        if (serverWaitMs > 0) {
            return Math.min(
                CONFIG.rateLimitMaxCooldownMs,
                serverWaitMs + 100 + jitterMs
            );
        }
        return Math.min(
            CONFIG.rateLimitMaxCooldownMs,
            Math.max(
                1000,
                CONFIG.rateLimitBaseCooldownMs *
                Math.pow(2, attempt - 1)
            )
        ) + jitterMs;
    }

    function loadSettings() {
        try {
            var raw = win.localStorage.getItem(SETTINGS_KEY);
            if (!raw) return;
            var saved = JSON.parse(raw);

            if (typeof saved.normalAutoBuyDice === "boolean") {
                CONFIG.normalAutoBuyDice = saved.normalAutoBuyDice;
            }
            if (typeof saved.autoSecretGift === "boolean") {
                CONFIG.autoSecretGift = saved.autoSecretGift;
            }
            if (typeof saved.autoHuntGift === "boolean") {
                CONFIG.autoHuntGift = saved.autoHuntGift;
            }
            if (typeof saved.claimMilestoneRewards === "boolean") {
                CONFIG.claimMilestoneRewards =
                    saved.claimMilestoneRewards;
            }
            if (typeof saved.artifactComposeAutoForge === "boolean") {
                CONFIG.artifactComposeAutoForge =
                    saved.artifactComposeAutoForge;
            }
            if (typeof saved.artifactComposeKeepLegend === "boolean") {
                CONFIG.artifactComposeKeepLegend =
                    saved.artifactComposeKeepLegend;
            }
            if (typeof saved.artifactComposeUseChaos === "boolean") {
                CONFIG.artifactComposeUseChaos =
                    saved.artifactComposeUseChaos;
            }
            if (typeof saved.artifactComposeUseStone === "boolean") {
                CONFIG.artifactComposeUseStone =
                    saved.artifactComposeUseStone;
            }
            if ([200, 500, 1000, 2500, 4000].indexOf(
                Number(saved.artifactComposeGapMs)
            ) >= 0) {
                CONFIG.artifactComposeGapMs =
                    Number(saved.artifactComposeGapMs);
            }
            if (Number(saved.artifactComposeAttrType) > 0) {
                CONFIG.artifactComposeAttrType =
                    Number(saved.artifactComposeAttrType);
            }
            if (Number(saved.artifactComposeSuperUid) > 0) {
                CONFIG.artifactComposeSuperUid =
                    Number(saved.artifactComposeSuperUid);
            }
            if (Number(saved.meritShopType) > 0) {
                CONFIG.meritShopType = Number(saved.meritShopType);
            }
            if (Number(saved.meritShopTarget) > 0) {
                CONFIG.meritShopTarget = Math.min(
                    1000000,
                    Math.floor(Number(saved.meritShopTarget))
                );
            }
            if (
                EQUIP_REFINE_RECYCLE_MODES.indexOf(
                    saved.equipRefineRecycleMode
                ) >= 0
            ) {
                CONFIG.equipRefineRecycleMode =
                    saved.equipRefineRecycleMode;
            }
            var equipLimit = Number(saved.equipRefineMaxSteps);
            if (EQUIP_REFINE_LIMITS.indexOf(equipLimit) >= 0) {
                CONFIG.equipRefineMaxSteps = equipLimit;
            }
            var chestGear = Number(saved.chestSpeedGear);
            if (CHEST_SPEEDS.indexOf(chestGear) >= 0) {
                CONFIG.chestSpeedGear = chestGear;
            }

            var budget = Number(saved.normalMaxDiamondSpend);
            if (
                Number.isFinite(budget) &&
                BUDGET_OPTIONS.indexOf(budget) >= 0
            ) {
                CONFIG.normalMaxDiamondSpend = budget;
            }
        } catch (_) {}
    }

    function saveSettings() {
        try {
            win.localStorage.setItem(
                SETTINGS_KEY,
                JSON.stringify({
                    normalAutoBuyDice:
                        CONFIG.normalAutoBuyDice,
                    autoSecretGift:
                        CONFIG.autoSecretGift,
                    autoHuntGift:
                        CONFIG.autoHuntGift,
                    claimMilestoneRewards:
                        CONFIG.claimMilestoneRewards,
                    equipRefineRecycleMode:
                        CONFIG.equipRefineRecycleMode,
                    equipRefineMaxSteps:
                        CONFIG.equipRefineMaxSteps,
                    chestSpeedGear:
                        CONFIG.chestSpeedGear,
                    normalMaxDiamondSpend:
                        CONFIG.normalMaxDiamondSpend,
                    artifactComposeAutoForge:
                        CONFIG.artifactComposeAutoForge,
                    artifactComposeKeepLegend:
                        CONFIG.artifactComposeKeepLegend,
                    artifactComposeUseChaos:
                        CONFIG.artifactComposeUseChaos,
                    artifactComposeUseStone:
                        CONFIG.artifactComposeUseStone,
                    artifactComposeGapMs:
                        CONFIG.artifactComposeGapMs,
                    artifactComposeAttrType:
                        CONFIG.artifactComposeAttrType,
                    artifactComposeSuperUid:
                        CONFIG.artifactComposeSuperUid,
                    meritShopType:
                        CONFIG.meritShopType,
                    meritShopTarget:
                        CONFIG.meritShopTarget
                })
            );
        } catch (_) {}
    }

    function formatDiamondBudget(value) {
        var number = Number(value) || 0;
        if (number >= 100000000) {
            return (number / 100000000) + "亿";
        }
        if (number >= 10000) {
            return (number / 10000) + "万";
        }
        return String(number);
    }

    function budgetButtonText() {
        return (
            "补购上限：" +
            formatDiamondBudget(CONFIG.normalMaxDiamondSpend) +
            "钻"
        );
    }

    function cycleDiamondBudget() {
        var current = BUDGET_OPTIONS.indexOf(
            CONFIG.normalMaxDiamondSpend
        );
        var next = (current + 1) % BUDGET_OPTIONS.length;
        CONFIG.normalMaxDiamondSpend = BUDGET_OPTIONS[next];
        if (budgetButton) {
            if (budgetButton.label.textContent !== undefined) {
                budgetButton.label.textContent = budgetButtonText();
            } else {
                budgetButton.label.text = budgetButtonText();
            }
        }
        saveSettings();
    }

    function game() {
        return win.GameGlobalYDXZ;
    }

    function giftText(id) {
        if (id == null || id === "") return "";
        try {
            return String(win.OpenBoxUtil.ConvertLanguageToText(id));
        } catch (_) {
            return String(id);
        }
    }

    function giftItemName(id) {
        var cfg = game() && game().Config;
        var item = cfg && cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
        return item ? giftText(item.name) : ("道具" + id);
    }

    function inferGiftCategory(text) {
        text = String(text || "");
        if (text.indexOf("捕猎") >= 0) return "捕猎礼包";
        if (text.indexOf("秘宝") >= 0 || text.indexOf("秘境") >= 0) return "秘境礼包";
        if (text.indexOf("魂卡") >= 0 || text.indexOf("魂力") >= 0) return "魂卡礼包";
        if (text.indexOf("战宠") >= 0 || text.indexOf("魔兽") >= 0) return "魔兽礼包";
        if (text.indexOf("宝石") >= 0) return "宝石礼包";
        if (text.indexOf("神器") >= 0) return "神器礼包";
        if (text.indexOf("战魂") >= 0) return "战魂礼包";
        if (text.indexOf("套装") >= 0) return "套装礼包";
        if (text.indexOf("幻铠") >= 0) return "幻铠礼包";
        return "";
    }

    function collectGiftCatalog() {
        var g = game();
        var cfg = g && g.Config || {};
        var goodsRows = cfg.KnightsShopGoodsConfig || {};
        var packRows = cfg.KnightsPackageConfig || {};
        var payRows = cfg.PayItemsConfig || {};
        var result = [];
        var seen = {};
        var shopNames = {
            41: "每日礼包", 42: "战魂礼包", 43: "群雄礼包",
            44: "魂卡礼包", 45: "战宠礼包", 46: "魔兽礼包",
            47: "秘宝礼包", 48: "套装礼包", 49: "幻铠礼包"
        };
        var tableLabels = {
            KnightsActivityType6ShopConfig: "每日活动礼包",
            KnightsActivityType10ShopConfig: "活动礼包",
            KnightsActivityType36ShopConfig: "秘境寻宝礼包",
            KnightsActivityType37ShopConfig: "排行活动礼包",
            KnightsActivityType39ShopConfig: "一锤定音礼包",
            KnightsActivityType48ShopConfig: "珍宝塔礼包",
            KnightsActivityType54ShopConfig: "飞刀夺宝礼包",
            KnightsActivityType56ShopConfig: "公会活动礼包",
            KnightsActivityType57ShopConfig: "时空宝盒礼包",
            KnightsActivityType59ShopConfig: "活动59礼包",
            KnightsActivityType60ShopConfig: "活动60礼包"
        };

        function pushGift(id, categoryHint) {
            id = Number(id);
            if (!id || seen[id]) return;
            var goods = goodsRows[id];
            var pack = packRows[id];
            if (!goods || !pack) return;
            var pay = payRows[goods.payId] || payRows[id] || {};
            var packageName = "";
            if (pack.itemDesc && pack.itemDesc.length) {
                packageName = giftText(pack.itemDesc[0]);
            }
            var name = pay.nameCN || packageName || ("礼包 " + id);
            var category = inferGiftCategory(name + " " + categoryHint) ||
                categoryHint || "其他礼包";
            var costIds = goods.costId || [];
            var costCounts = goods.costCount || [];
            var costId = costIds.length ? Number(costIds[0]) : 0;
            var costCount = costCounts.length ? Number(costCounts[0]) || 0 : 0;
            var costOk = costIds.length > 0;
            var costParts = [];
            var payId = Number(goods.payId) || 0;
            var isPaid = !costCount && payId > 0;
            var cash = Number(pay.cash) || 0;
            var currentCost = 0;
            for (var ci = 0; ci < costIds.length; ci++) {
                var needCost = Number(costCounts[ci]) || 0;
                var haveCost = 0;
                try { haveCost = Number(g.OpenBoxModel.getItemCountById(costIds[ci])) || 0; } catch (_) {}
                if (ci === 0) currentCost = haveCost;
                if (haveCost < needCost) costOk = false;
                costParts.push(giftItemName(costIds[ci]) + "×" + needCost);
            }
            var bought = 0;
            try { bought = Math.max(Number(g.OpenBoxModel.getBuyItemCount(id)) || 0, payId ? Number(g.OpenBoxModel.getBuyItemCount(payId)) || 0 : 0); } catch (_) {}
            var limit = Number(goods.limit);
            if (!Number.isFinite(limit) || limit < 0) limit = 99;
            var remaining = Math.max(0, limit - bought);
            var rewards = [];
            var itemIds = pack.item || [];
            var itemCounts = pack.count || [];
            for (var ri = 0; ri < itemIds.length && ri < 4; ri++) {
                rewards.push(giftItemName(itemIds[ri]) + "×" + (itemCounts[ri] || 0));
            }
            var priceText = "免费/条件领取";
            if (isPaid) priceText = "¥" + (cash / 10).toFixed(1);
            else if (costParts.length) priceText = costParts.join(" + ");
            seen[id] = true;
            result.push({
                id: id,
                category: category,
                name: name,
                rewards: rewards.join(" · "),
                priceText: priceText,
                costId: costId,
                costCount: costCount,
                currentCost: currentCost,
                payId: payId,
                cash: cash,
                isPaid: isPaid,
                limited: remaining <= 0,
                remaining: remaining,
                canAutoBuy: remaining > 0 && !isPaid && costParts.length > 0 && costOk
            });
        }

        function scanShopNode(node, sourceKey, hint, depth) {
            if (!node || depth > 4) return;
            if (Array.isArray(node)) {
                for (var ai = 0; ai < node.length; ai++) scanShopNode(node[ai], sourceKey, hint, depth + 1);
                return;
            }
            if (typeof node !== "object") return;
            if (Number.isFinite(Number(node.shopId))) pushGift(node.shopId, hint);
            if (Number.isFinite(Number(node.ShopGoodsId))) pushGift(node.ShopGoodsId, hint);
            for (var key in node) {
                if (key === "goods" || key === "packageIds" || key === "packageId" || key === "shopIds") {
                    var value = node[key];
                    if (Array.isArray(value)) {
                        for (var vi = 0; vi < value.length; vi++) {
                            if (value[vi] && typeof value[vi] === "object") {
                                scanShopNode(value[vi], sourceKey, hint, depth + 1);
                            } else {
                                pushGift(value[vi], hint);
                            }
                        }
                    } else {
                        scanShopNode(value, sourceKey, hint, depth + 1);
                    }
                }
            }
        }

        for (var sourceKey in cfg) {
            if (!/ShopConfig$/.test(sourceKey) || !cfg[sourceKey] || typeof cfg[sourceKey] !== "object") continue;
            var table = cfg[sourceKey];
            for (var rowKey in table) {
                var hint = tableLabels[sourceKey] || sourceKey.replace(/^Knights|ShopConfig$/g, "");
                if (sourceKey === "KnightsShopConfig" && shopNames[Number(rowKey)]) {
                    hint = shopNames[Number(rowKey)];
                }
                scanShopNode(table[rowKey], sourceKey, hint, 0);
            }
        }

        for (var goodsId in goodsRows) {
            if (packRows[goodsId]) pushGift(goodsId, "其他礼包");
        }

        result.sort(function (a, b) {
            if (a.category !== b.category) return a.category.localeCompare(b.category);
            return a.id - b.id;
        });
        giftCatalog = result;
        return result;
    }

    async function maybeBuyAutoGift(kind, token) {
        var enabled = kind === "secret" ? CONFIG.autoSecretGift : CONFIG.autoHuntGift;
        if (!enabled || !isRunning(token)) return;
        var now = Date.now();
        if (now < (autoGiftNextAt[kind] || 0)) return;
        autoGiftNextAt[kind] = now + 300000;
        var needle = kind === "secret" ? ["秘境", "秘宝"] : ["捕猎"];
        var rows = collectGiftCatalog().filter(function (row) {
            if (!row.canAutoBuy) return false;
            for (var i = 0; i < needle.length; i++) {
                if (row.category.indexOf(needle[i]) >= 0 || row.name.indexOf(needle[i]) >= 0) return true;
            }
            return false;
        });
        if (!rows.length) {
            log((kind === "secret" ? "秘境" : "捕猎") + "礼包：暂无可自动购买项目");
            return;
        }
        for (var i = 0; i < rows.length && i < 8; i++) {
            ensureRunning(token);
            var row = rows[i];
            try {
                var accepted = gCallBuyGoods(row.id, 1);
                if (accepted === false) throw new Error("资源不足或未开放");
                log("自动购买" + row.category + " " + row.name);
                await sleep(350);
            } catch (error) {
                log("礼包购买失败 " + row.name + "：" + errorText(error));
            }
        }
    }

    function gCallBuyGoods(id, count) {
        var g = game();
        var model = g && g.OpenBoxModel;
        if (!model || typeof model.sendBuyGoods !== "function") {
            throw new Error("购买接口未就绪");
        }
        return model.sendBuyGoods(id, count || 1);
    }

    function collectSecret648GiftRows() {
        var g = game();
        var cfg = g && g.Config;
        if (!cfg) return [];
        var activity = null;
        try {
            activity = g.OpenBoxActivityModel.GetActivityDataByType(36);
        } catch (_) {}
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
        } catch (_) {}
        var diceId = Number(base.cost && base.cost.id) || 14800000;

        function text(id) {
            try {
                return String(win.OpenBoxUtil.ConvertLanguageToText(id));
            } catch (_) {
                return id == null ? "" : String(id);
            }
        }

        function itemName(id) {
            var item = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
            return item ? text(item.name) : ("道具" + id);
        }

        function boughtCount(id, payId) {
            var model = g.OpenBoxModel;
            var byId = 0;
            var byPayId = 0;
            try { byId = Number(model.getBuyItemCount(id)) || 0; } catch (_) {}
            try { byPayId = Number(model.getBuyItemCount(payId)) || 0; } catch (_) {}
            return Math.max(byId, byPayId);
        }

        var result = [];
        var seen = {};
        Object.keys(shopRows).forEach(function (key) {
            var shopRow = shopRows[key] || {};
            var id = Number(shopRow.shopId);
            if (!id || seen[id]) return;
            var goods = goodsRows[id];
            var pack = packageRows[id] || {};
            if (!goods || Number(goods.switch) === 0) return;
            if (goods.costId && goods.costId.length) return;
            var payId = Number(goods.payId) || id;
            var pay = payRows[payId] || {};
            if (![648,328].includes(Number(pay.cash))) return;
            var limit = Number(shopRow.limit);
            if (!Number.isFinite(limit)) limit = Number(goods.limit);
            if (!Number.isFinite(limit) || limit < 0) limit = 99;
            var bought = 0;
            try {
                bought = Number(activity.buyRecords && activity.buyRecords[id]) || 0;
            } catch (_) {}
            try {
                if (typeof activity.getBuyCount === "function") {
                    bought = Math.max(bought, Number(activity.getBuyCount(id)) || 0);
                }
            } catch (_) {}
            bought = Math.max(bought, boughtCount(id, payId));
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
            var desc = pack.itemDesc && pack.itemDesc.length ? text(pack.itemDesc[0]) : "";
            seen[id] = true;
            result.push({
                id: id,
                shopId: id,
                payId: payId,
                cash: Number(pay.cash) || 648,
                name: pay.nameCN || desc || (pay.cash+"档礼包 " + id),
                rewards: rewards.join(" · "),
                remaining: remaining,
                limit: limit,
                diceAmount: diceAmount
            });
        });
        result.sort(function (a, b) { return a.id - b.id; });
        return result;
    }

    function openSecret648GiftPanel() {
        var g = game();
        var doc = win.document;
        if (!g || !doc || !doc.body) {
            var loadMessage = "648/328档礼包面板打开失败：游戏尚未加载完成";
            log(loadMessage);
            try { if (typeof win.alert === "function") win.alert(loadMessage); } catch (_) {}
            return;
        }
        var existing = doc.getElementById("jq_secret_648_panel");
        if (existing) {
            existing.style.display = "block";
            return;
        }
        var rows = collectSecret648GiftRows();
        if (!rows.length) {
            var emptyMessage =
                "没有找到可购买的648/328档礼包。\n" +
                "请确认当前已进入秘境寻宝活动，礼包未售罄且活动商店已加载。";
            log("没有找到可购买的648/328档礼包，可能已限购或活动未开放");
            try { if (typeof win.alert === "function") win.alert(emptyMessage); } catch (_) {}
            return;
        }

        function escapeHtml(value) {
            return String(value == null ? "" : value)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;");
        }

        function boughtCount(row) {
            var model = g.OpenBoxModel;
            var byId = 0;
            var byPayId = 0;
            try { byId = Number(model.getBuyItemCount(row.id)) || 0; } catch (_) {}
            try { byPayId = Number(model.getBuyItemCount(row.payId)) || 0; } catch (_) {}
            return Math.max(byId, byPayId);
        }

        function voucherAvailable() {
            return !!(
                win.VOUCHER_API &&
                win.fetch &&
                win.UserInfo &&
                win.UserInfo.openId &&
                win.UserInfo.ServerID &&
                g.actorModel &&
                g.actorModel.actorID &&
                g.RechargeModel &&
                typeof g.RechargeModel.applyVoucherPayResult === "function"
            );
        }

        function receiptKey() {
            return "jq_secret_648_receipt:" +
                String(win.UserInfo && win.UserInfo.ServerID || "") + ":" +
                String(g.actorModel && g.actorModel.actorID || "");
        }

        function readReceipt() {
            try {
                return JSON.parse(win.localStorage.getItem(receiptKey()) || "null");
            } catch (_) {
                return null;
            }
        }

        function saveReceipt(receipt) {
            win.localStorage.setItem(receiptKey(), JSON.stringify(receipt));
        }

        function clearReceipt() {
            try { win.localStorage.removeItem(receiptKey()); } catch (_) {}
        }

        var useVoucher = voucherAvailable();
        var box = doc.createElement("div");
        box.id = "jq_secret_648_panel";
        box.style.cssText =
            "position:fixed;left:50%;top:70px;transform:translateX(-50%);" +
            "width:min(430px,calc(100vw - 18px));max-height:84vh;overflow:auto;" +
            "z-index:2147483601;box-sizing:border-box;padding:12px;" +
            "border:2px solid #d7b46a;border-radius:12px;" +
            "background:rgba(18,29,22,.99);color:#e6e0cf;font:13px/1.4 sans-serif;" +
            "box-shadow:0 10px 36px #000c;touch-action:manipulation;";
        box.innerHTML =
            "<div id='jq_secret_648_drag' style='display:flex;justify-content:space-between;" +
            "align-items:center;cursor:move;user-select:none;margin-bottom:8px'>" +
                "<b style='color:#ffe6a8;font-size:18px'>秘境 · 648/328档礼包</b>" +
                "<button id='jq_secret_648_close' type='button' style='padding:6px 11px;" +
                "border:1px solid #9b5c50;border-radius:6px;background:#4a251c;" +
                "color:#ffd2c4'>关闭</button>" +
            "</div>" +
            "<div style='color:#9fb3bf;font-size:11px;margin-bottom:8px'>" +
            "仅扫描当前秘境活动的 648/328 档礼包；支付方式：" +
            (useVoucher ? "代金券直购" : "游戏支付窗口") + "。" +
            "</div>" +
            "<div id='jq_secret_648_status' style='margin-bottom:8px;padding:7px;" +
            "border:1px solid #354231;border-radius:6px;background:#1e281d;" +
            "color:#9fd8ff'>选择要购买的礼包。每笔都需要二次确认，失败不会自动重试。</div>" +
            "<div style='display:grid;gap:6px;margin-bottom:10px'>" +
            rows.map(function (row) {
                return (
                    "<label style='display:grid;grid-template-columns:20px 1fr 68px;gap:7px;" +
                    "align-items:center;padding:9px;border:1px solid #40584a;" +
                    "border-radius:7px;background:#1b2b21'>" +
                    "<input type='radio' name='jq_secret_648' data-pay-id='" + row.payId +
                    "' data-row-id='" + row.id + "'>" +
                    "<span><b style='color:#ffd2df'>" + escapeHtml(row.name) + "</b><br>" +
                    "<small style='color:#93a39a'>" +
                    escapeHtml(
                        (row.diceAmount ? "骰子×" + row.diceAmount + " · " : "") +
                        row.rewards
                    ) + "</small></span>" +
                    "<span style='text-align:right;color:#ffbd7c'>" +
                    (useVoucher ? row.cash+"券" : "游戏支付") + "<br>剩余" +
                    row.remaining + "</span></label>"
                );
            }).join("") +
            "</div>" +
            "<button id='jq_secret_648_buy' type='button' style='display:block;width:100%;" +
            "padding:11px;border:1px solid #8ecf9b;border-radius:8px;" +
            "background:#28653e;color:#eaffed;font-size:15px;font-weight:bold'>" +
            (useVoucher ? "购买所选礼包 1 份" : "打开游戏支付窗口") + "</button>" +
            "<button id='jq_secret_648_clear_receipt' type='button' style='display:none;" +
            "width:100%;margin-top:7px;padding:8px;border:1px solid #9b5c50;" +
            "border-radius:7px;background:#3d2922;color:#ffd2c4'>已核对，清除待确认记录</button>";
        doc.body.appendChild(box);

        var status = box.querySelector("#jq_secret_648_status");
        var buyButton = box.querySelector("#jq_secret_648_buy");
        var clearReceiptButton = box.querySelector("#jq_secret_648_clear_receipt");
        var running = false;
        var requestSent = false;
        var dragging = false;
        var dragX = 0;
        var dragY = 0;

        function close() {
            running = false;
            if (box.parentNode) box.parentNode.removeChild(box);
        }

        function resetBuyButton() {
            buyButton.disabled = false;
            buyButton.style.opacity = "1";
            buyButton.textContent = useVoucher
                ? "购买所选礼包 1 份"
                : "打开游戏支付窗口";
        }

        function lockForReceipt(message) {
            requestSent = true;
            buyButton.disabled = true;
            buyButton.style.opacity = ".6";
            buyButton.textContent = "请核对，本次未重试";
            clearReceiptButton.style.display = "block";
            if (message) status.textContent = message;
        }

        box.querySelector("#jq_secret_648_close").onclick = close;
        clearReceiptButton.onclick = function () {
            if (
                typeof win.confirm !== "function" ||
                !win.confirm("确认已经在游戏内核对过上一笔秘境礼包余额和到账情况？\\n清除后可以重新购买。")
            ) return;
            clearReceipt();
            requestSent = false;
            clearReceiptButton.style.display = "none";
            resetBuyButton();
            status.textContent = "待确认记录已清除，可以重新选择礼包。";
        };
        if (readReceipt()) {
            lockForReceipt("检测到上一笔代金券购买尚未确认，请先核对余额和骰子到账。");
        }

        buyButton.onclick = async function () {
            if (running || requestSent) return;
            var checked = box.querySelector("input[name='jq_secret_648']:checked");
            if (!checked) {
                status.textContent = "请先选择一个648/328档礼包";
                return;
            }
            var payId = Number(checked.getAttribute("data-pay-id"));
            var row = rows.filter(function (item) {
                return Number(item.payId) === payId;
            })[0];
            if (!row) return;
            var recharge = g.RechargeModel;
            if (
                !useVoucher &&
                (!recharge || typeof recharge.sendRecharge !== "function")
            ) {
                status.textContent = "当前环境不支持代金券直购，支付接口也未就绪";
                log("秘境礼包支付接口未就绪");
                return;
            }
            var message =
                "确认购买“" + row.name + "”" + row.cash + "档礼包？\n" +
                (useVoucher
                    ? "将消耗 " + row.cash + " 代金券购买 1 份。"
                    : "将打开游戏支付窗口，实际金额以支付页为准。") +
                "\n本次只会发起一次请求，结果未确认时不会自动重试。";
            if (typeof win.confirm !== "function" || !win.confirm(message)) return;

            requestSent = true;
            running = true;
            buyButton.disabled = true;
            buyButton.style.opacity = ".6";
            buyButton.textContent = "等待支付结果...";
            var before = boughtCount(row);
            status.textContent = useVoucher
                ? "正在使用代金券购买“" + row.name + "”..."
                : "已打开“" + row.name + "”支付窗口，请在游戏中确认";
            log("发起秘境礼包购买：" + row.name + "（不会自动重试）");

            if (useVoucher) {
                var playerId = String(g.actorModel.actorID);
                var serverId = win.UserInfo.ServerID;
                var receipt = {
                    playerId: playerId,
                    serverId: serverId,
                    payId: row.payId,
                    count: 1,
                    cost: row.cash,
                    time: Date.now()
                };
                try {
                    saveReceipt(receipt);
                } catch (error) {
                    running = false;
                    requestSent = false;
                    resetBuyButton();
                    status.textContent = "无法保存购买记录，本次未购买";
                    log("秘境礼包未购买：无法保存核对记录");
                    return;
                }
                clearReceiptButton.style.display = "block";
                var controller = win.AbortController ? new win.AbortController() : null;
                var timeoutId = null;
                try {
                    var response = await Promise.race([
                        win.fetch(win.VOUCHER_API, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                action: "pay",
                                key: win.VOUCHER_KEY || "",
                                username: win.UserInfo.openId,
                                playerId: playerId,
                                payId: row.payId,
                                count: 1,
                                serverId: serverId
                            }),
                            signal: controller ? controller.signal : undefined
                        }),
                        new Promise(function (_, reject) {
                            timeoutId = setTimeout(function () {
                                if (controller) controller.abort();
                                reject(new Error("购买请求超时"));
                            }, 30000);
                        })
                    ]);
                    var reply = await response.json();
                    if (!reply || !reply.ok) {
                        var data = reply && reply.data || {};
                        var insufficient =
                            Number(data.need) === row.cash &&
                            data.balance !== null &&
                            Number.isFinite(Number(data.balance)) &&
                            Number(data.balance) < row.cash;
                        if (insufficient) {
                            clearReceipt();
                            clearReceiptButton.style.display = "none";
                            requestSent = false;
                            resetBuyButton();
                            status.textContent = "代金券余额不足，本次未扣除";
                            log("秘境礼包未购买：代金券余额不足");
                        } else {
                            running = false;
                            lockForReceipt(
                                "购买结果未确认，请核对代金券余额和骰子到账；本次未重试。"
                            );
                            log(
                                "秘境礼包结果未确认：" +
                                String(reply && reply.msg || "接口未返回成功") +
                                "，未重试"
                            );
                        }
                        return;
                    }
                    var paid = reply.data || {};
                    if (
                        Number(paid.payId) !== Number(row.payId) ||
                        Number(paid.count) !== 1 ||
                        Number(paid.cost) !== row.cash ||
                        String(paid.playerId) !== playerId
                    ) {
                        throw new Error("购买回执校验失败");
                    }
                    g.RechargeModel.applyVoucherPayResult(paid, row.payId, 1);
                    clearReceipt();
                    log("秘境礼包购买成功：" + row.name);
                    close();
                    return;
                } catch (error) {
                    running = false;
                    lockForReceipt(
                        "购买结果未确认，请核对代金券余额和骰子到账；本次未重试。"
                    );
                    log(
                        "秘境礼包请求异常：" + errorText(error) +
                        "，已保留核对记录且未重试"
                    );
                    return;
                } finally {
                    if (timeoutId) clearTimeout(timeoutId);
                }
            }

            try {
                recharge.sendRecharge(row.payId, 1);
            } catch (error) {
                status.textContent =
                    "发起购买出错，请核对是否已打开支付：" + errorText(error);
                log("秘境礼包请求异常：" + errorText(error));
                lockForReceipt("请核对支付结果，本次不会自动重试。");
                running = false;
                return;
            }

            var end = Date.now() + 60000;
            while (Date.now() < end && running) {
                await sleep(700);
                if (boughtCount(row) > before) {
                    log("秘境礼包购买成功：" + row.name);
                    close();
                    return;
                }
            }
            if (running) {
                status.textContent =
                    "60秒内未检测到购买完成。请到游戏礼包页核对；本次不会自动重试。";
                log("秘境礼包未确认成功：" + row.name + "，未重试");
                lockForReceipt("请核对支付结果，本次不会自动重试。");
                running = false;
            }
        };

        var dragHandle = box.querySelector("#jq_secret_648_drag");
        function beginDrag(clientX, clientY) {
            var rect = box.getBoundingClientRect();
            dragging = true;
            dragX = clientX - rect.left;
            dragY = clientY - rect.top;
        }
        dragHandle.addEventListener("mousedown", function (event) {
            beginDrag(event.clientX, event.clientY);
        });
        dragHandle.addEventListener("touchstart", function (event) {
            var point = event.touches[0];
            if (point) beginDrag(point.clientX, point.clientY);
        }, { passive: true });
        function move(event) {
            if (!dragging) return;
            var point = event.touches ? event.touches[0] : event;
            if (!point) return;
            box.style.transform = "none";
            box.style.left = Math.max(
                6,
                Math.min(win.innerWidth - box.offsetWidth - 6, point.clientX - dragX)
            ) + "px";
            box.style.top = Math.max(
                6,
                Math.min(win.innerHeight - 80, point.clientY - dragY)
            ) + "px";
            if (event.cancelable) event.preventDefault();
        }
        function endDrag() {
            dragging = false;
            doc.removeEventListener("mousemove", move);
            doc.removeEventListener("mouseup", endDrag);
            doc.removeEventListener("touchmove", move);
            doc.removeEventListener("touchend", endDrag);
        }
        dragHandle.addEventListener("mousedown", function () {
            doc.addEventListener("mousemove", move);
            doc.addEventListener("mouseup", endDrag);
        });
        dragHandle.addEventListener("touchstart", function () {
            doc.addEventListener("touchmove", move, { passive: false });
            doc.addEventListener("touchend", endDrag);
        }, { passive: true });
    }

    function isRunning(token) {
        var task = tasksByToken[token];
        return !!(task && task.running);
    }

    function ensureRunning(token) {
        if (!isRunning(token)) {
            var error = new Error("任务已停止");
            error.code = "TASK_STOPPED";
            throw error;
        }
    }

    function renderLogs() {
        var equipSummary = state.equipRefineCount
            ? " · 强化：" + state.equipRefineCount +
              "次 · 神石：" + state.equipRefineStones
            : "";
        var text =
            "任务：" + (state.active || "未运行") +
            "  次数：" + state.runCount +
            equipSummary +
            "\n" + state.logs.join("\n");
        if (domStatus) {
            domStatus.textContent = text;
        }
        if (statusLabel) {
            statusLabel.text =
                "任务：" + (state.active || "未运行") +
                " · 次数：" + state.runCount +
                equipSummary +
                (state.logs.length ? "\n" + state.logs[state.logs.length - 1] : "");
        }
    }

    function patchAssistantTips() {
        try {
            var ut = win.UserTips && win.UserTips.ins ? win.UserTips.ins() : null;
            if (!ut || ut._jqTipPatched) return;
            var orig = ut.showTips;
            if (typeof orig !== "function") return;
            ut.showTips = function (msg) {
                try {
                    var text = typeof msg === "string" ? msg : "";
                    if (text.indexOf("助手") >= 0 && (text.indexOf("确认") >= 0 || text.indexOf("稍候") >= 0)) return;
                } catch (e) {}
                return orig.apply(this, arguments);
            };
            ut._jqTipPatched = true;
            try { console.log("[JQAutomation] 已屏蔽助手确认提示"); } catch (e) {}
        } catch (e) {}
    }
    setInterval(patchAssistantTips, 1200);

    function log(message) {
        state.logs.push(String(message));
        while (state.logs.length > 5) state.logs.shift();
        renderLogs();
    }

    function activeTaskNames() {
        var names = [];
        for (var name in tasksByName) {
            if (
                Object.prototype.hasOwnProperty.call(
                    tasksByName,
                    name
                ) &&
                tasksByName[name].running
            ) {
                names.push(name);
            }
        }
        return names;
    }

    function refreshActiveTasks() {
        var names = activeTaskNames();
        state.active = names.join(" + ");
        state.stopped = names.length === 0;
        renderLogs();
    }

    function taskButtonText(name, running, stopping) {
        var labels = {
            "捕猎": "捕猎 15倍",
            "普通骰子": "普通骰子十连",
            "黄金骰子": "黄金骰子6点",
            "领取奖励": "领取进度奖励",
            "开箱并出售": "开始开箱",
            "装备均衡强化": "一键精炼",
            "神器锻造": "神器锻造并分解"
        };
        if (stopping) return "停止中：" + name;
        return running
            ? "停止：" + name
            : (labels[name] || name);
    }

    function updateTaskButton(name) {
        var button = taskButtons[name];
        var task = tasksByName[name];
        if (button) {
            button.text = taskButtonText(
                name,
                !!(task && task.running),
                !!(task && task.stopping)
            );
        }
    }

    function updateAllTaskButtons() {
        Object.keys(taskButtons).forEach(updateTaskButton);
    }

    function setTaskLabel() {
        if (domToggleLabel) {
            domToggleLabel.textContent =
                state.active ? "运行中" : "自动化";
        }
        if (toggleLabel) {
            toggleLabel.text =
                state.active ? "运行中" : "自动化";
        }
    }

    function removeTask(token) {
        var task = tasksByToken[token];
        if (!task) return null;
        task.running = false;
        delete tasksByToken[token];
        if (tasksByName[task.name] === task) {
            delete tasksByName[task.name];
        }
        updateTaskButton(task.name);
        return task;
    }

    function stopTask(name) {
        var task = tasksByName[name];
        if (!task) return;
        if (task.stopping) return;
        if (name === "开箱并出售") {
            task.stopping = true;
            updateTaskButton(name);
            log("开箱正在停止：当前批装备出售完成后结束");
            refreshActiveTasks();
            setTaskLabel();
            return;
        }
        removeTask(task.token);
        log("停止：" + name);
        refreshActiveTasks();
        setTaskLabel();
    }

    function stopAll() {
        var names = activeTaskNames();
        var chestStopping = false;
        Object.keys(tasksByToken).forEach(function (token) {
            var task = tasksByToken[Number(token)];
            if (
                task &&
                task.name === "开箱并出售" &&
                task.running
            ) {
                task.stopping = true;
                chestStopping = true;
                updateTaskButton(task.name);
                return;
            }
            removeTask(Number(token));
        });
        if (!chestStopping) {
            tasksByName = {};
            tasksByToken = {};
        }
        updateAllTaskButtons();
        refreshActiveTasks();
        setTaskLabel();
        log(
            chestStopping
                ? "开箱正在停止：当前批装备出售完成后结束"
                : names.length
                ? "已停止：" + names.join("、")
                : "当前没有运行任务"
        );
    }

    function startTask(name, runner) {
        var existing = tasksByName[name];
        if (existing && existing.running) {
            stopTask(name);
            return;
        }
        if (
            (
                name === "装备均衡强化" &&
                tasksByName["开箱并出售"] &&
                tasksByName["开箱并出售"].running
            ) ||
            (
                name === "开箱并出售" &&
                tasksByName["装备均衡强化"] &&
                tasksByName["装备均衡强化"].running
            )
        ) {
            log("请先停止当前的开箱/均衡强化任务");
            return;
        }

        // 普通骰子和黄金骰子修改同一份活动状态，必须互斥。
        var diceNames = ["普通骰子", "黄金骰子"];
        if (diceNames.indexOf(name) >= 0) {
            diceNames.forEach(function (diceName) {
                if (diceName !== name) stopTask(diceName);
            });
            state.spentDiamonds = 0;
            state.boughtDice = 0;
        }

        if (activeTaskNames().length === 0) {
            state.runCount = 0;
            state.spentDiamonds = 0;
            state.boughtDice = 0;
            state.rateLimitCount = 0;
            state.logs = [];
        }

        var token = nextTaskToken++;
        var task = {
            name: name,
            token: token,
            running: true
        };
        tasksByName[name] = task;
        tasksByToken[token] = task;
        state.stopped = false;
        refreshActiveTasks();
        updateTaskButton(name);
        setTaskLabel();
        log("启动：" + name);

        Promise.resolve()
            .then(function () {
                return runner(token);
            })
            .then(function () {
                if (!tasksByToken[token]) return;
                removeTask(token);
                log("完成：" + name);
                refreshActiveTasks();
                setTaskLabel();
            })
            .catch(function (error) {
                if (error && error.code === "TASK_STOPPED") return;
                if (!tasksByToken[token]) return;
                removeTask(token);
                log("停止：" + errorText(error));
                refreshActiveTasks();
                setTaskLabel();
            });
    }

    function closeRewardPanels() {
        var names = [
            "OpenBoxCommonGetRewardWin",
            "PleasanceGuessPanel",
            "PleasanceGuessResultPanel",
            "PleasanceGuessRewardPanel",
            "ArtifactMakeRewardTip",
            "OpenBoxFishingRewardPanel"
        ];

        for (var i = 0; i < names.length; i++) {
            try {
                game().ViewManager.closeEasy(names[i]);
            } catch (_) {}
        }
    }

    function withTimeout(promise, timeoutMs) {
        var timer = 0;
        var timeout = new Promise(function (_, reject) {
            timer = setTimeout(function () {
                var error = new Error("request_timeout");
                error.code = "REQUEST_TIMEOUT";
                reject(error);
            }, timeoutMs);
        });

        function clearRequestTimer() {
            if (timer) clearTimeout(timer);
        }

        return Promise.race([promise, timeout]).then(
            function (value) {
                clearRequestTimer();
                return value;
            },
            function (error) {
                clearRequestTimer();
                throw error;
            }
        );
    }

    async function invokeRpc(invoke, label) {
        var rateAttempt = 0;

        while (true) {
            try {
                var reply = await withTimeout(
                    new Promise(function (resolve, reject) {
                        invoke(resolve, reject);
                    }),
                    CONFIG.requestTimeoutMs
                );

                if (!isRateLimited(reply)) return reply;

                rateAttempt++;
                state.rateLimitCount++;
                if (rateAttempt > CONFIG.maxRateLimitRetries) {
                    throw new Error(label + "连续限频");
                }

                var waitMs = rateCooldownWaitMs(reply, rateAttempt);

                log(label + "限频，等待" + waitMs + "ms");
                await sleep(waitMs);
            } catch (error) {
                if (!isRateLimited(error)) throw error;

                rateAttempt++;
                state.rateLimitCount++;
                if (rateAttempt > CONFIG.maxRateLimitRetries) {
                    throw new Error(label + "连续限频");
                }

                var errorWaitMs = rateCooldownWaitMs(
                    error,
                    rateAttempt
                );

                log(label + "限频，等待" + errorWaitMs + "ms");
                await sleep(errorWaitMs);
            }
        }
    }

    function rpc(model, tag, payload, label) {
        return invokeRpc(function (resolve, reject) {
            model.Rpc(tag, payload, resolve, reject);
        }, label);
    }

    function getActivity() {
        return game().OpenBoxActivityModel.GetActivityDataByType(
            CONFIG.activityType
        );
    }

    function makeDiceSnapshot() {
        var activity = getActivity();
        var costItem = activity && activity.getBaseConfig().cost;
        var claimed = activity && Array.isArray(activity.recordList)
            ? activity.recordList.map(Number).sort(function (a, b) { return a - b; })
            : [];
        return {
            score: Number(activity && activity.score) || 0,
            dice: costItem
                ? Number(
                    game().OpenBoxModel.getItemCountById(costItem.id)
                ) || 0
                : 0,
            claimed: claimed.join(",")
        };
    }

    function snapshotChanged(before, after) {
        return (
            before.score !== after.score ||
            before.dice !== after.dice ||
            before.claimed !== after.claimed
        );
    }

    async function activityRequest(token, module, index, label) {
        var activity = getActivity();
        if (!activity) throw new Error("请先进入秘境寻宝页面");

        var rateAttempt = 0;

        for (;;) {
            ensureRunning(token);
            var before = makeDiceSnapshot();
            var reply;

            try {
                reply = await withTimeout(
                    new Promise(function (resolve, reject) {
                        game().OpenBoxActivityModel.sendActivityReward(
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
            } catch (error) {
                if (!isRateLimited(error)) {
                    if (isTimeout(error)) {
                        log(label + "超时，等待状态同步");
                        await sleep(2500);
                        if (
                            snapshotChanged(
                                before,
                                makeDiceSnapshot()
                            )
                        ) {
                            log(label + "超时后状态已变化，不重发");
                            return {
                                result: 0,
                                message:
                                    "confirmed_by_state_after_timeout"
                            };
                        }
                        throw new Error(
                            label + "超时且状态未变化"
                        );
                    }
                    throw error;
                }
                rateAttempt++;
            }

            if (reply && !isRateLimited(reply)) return reply;
            if (reply) rateAttempt++;

            if (rateAttempt > CONFIG.maxRateLimitRetries) {
                throw new Error(label + "连续限频");
            }

            var waitMs = Math.min(
                CONFIG.rateLimitMaxCooldownMs,
                Math.max(
                    1000,
                    retryAfter(reply) ||
                    CONFIG.rateLimitBaseCooldownMs *
                    Math.pow(2, rateAttempt - 1)
                )
            ) + Math.floor(
                Math.random() * CONFIG.rateLimitJitterMs
            );

            log(label + "限频，等待" + waitMs + "ms");
            await sleep(waitMs);

            if (snapshotChanged(before, makeDiceSnapshot())) {
                return {
                    result: 0,
                    message: "state_changed_after_limit"
                };
            }
        }
    }

    async function claimActivityRewards(token, force) {
        if (!force && !CONFIG.claimMilestoneRewards) return 0;
        if (claimRewardsBusy) return 0;
        claimRewardsBusy = true;

        var handled = 0;
        try {
            var activity = getActivity();
            if (!activity) {
                if (force) throw new Error("请先进入秘境寻宝页面");
                return 0;
            }

            if (
                typeof activity.getPoolSaveDiceCount === "function" &&
                activity.getPoolSaveDiceCount() > 0
            ) {
                try {
                    var freeReply = await activityRequest(
                        token, 5, 0, "领取免费骰子"
                    );
                    if (freeReply && freeReply.result === 0) handled++;
                } catch (freeError) {
                    ensureRunning(token);
                    log(
                        "免费骰子领取暂时失败，继续领取进度奖励：" +
                        errorText(freeError)
                    );
                }
            }

            for (var i = 0; i < 100; i++) {
                ensureRunning(token);
                activity = getActivity() || activity;
                var nextStep = activity.getFirstUnclaimedBoxStep();
                var score = Number(activity.getStep()) || 0;
                if (nextStep > score) break;

                var reply = null;
                for (var attempt = 1; attempt <= 4; attempt++) {
                    ensureRunning(token);
                    try {
                        reply = await activityRequest(
                            token,
                            2,
                            nextStep,
                            "领取奖励"
                        );
                    } catch (claimError) {
                        ensureRunning(token);
                        log(
                            "领取" + nextStep + "档奖励暂时异常，第" +
                            attempt + "次：" + errorText(claimError)
                        );
                        await sleep(500 * attempt);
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
                    log(
                        "领取" + nextStep + "档奖励未成功，等待状态同步后重试" +
                        "（" + attempt + "/4）"
                    );
                    await sleep(500 * attempt);
                }

                if (
                    !reply ||
                    (
                        reply.result !== 0 &&
                        reply.message !== "pleasance_milestone_already_claimed"
                    )
                ) {
                    log("领取" + nextStep + "档奖励暂未完成，稍后自动继续");
                    break;
                }
                if (reply.result === 0) handled++;

                var waitEnd = Date.now() + 2500;
                var advanced = false;
                while (Date.now() < waitEnd && isRunning(token)) {
                    await sleep(150);
                    var latest = getActivity();
                    if (
                        latest &&
                        latest.getFirstUnclaimedBoxStep() !== nextStep
                    ) {
                        advanced = true;
                        break;
                    }
                }
                if (
                    !advanced &&
                    reply.message === "pleasance_milestone_already_claimed"
                ) {
                    log("领奖状态仍在同步，稍后继续检查");
                    break;
                }
            }
            return handled;
        } finally {
            claimRewardsBusy = false;
        }
    }

    async function runClaimRewards(token) {
        var total = 0;
        do {
            ensureRunning(token);
            try {
                var handled = await claimActivityRewards(token, true);
                total += handled;
                if (handled > 0) {
                    log("本次领取秘境奖励 " + handled + " 项");
                }
            } catch (error) {
                if (!isRunning(token)) return;
                log("秘境界面领奖异常，稍后自动继续：" + errorText(error));
            }
            if (!CONFIG.claimMilestoneRewards) break;
            await sleep(1200);
        } while (isRunning(token) && CONFIG.claimMilestoneRewards);
        log("秘境进度奖励领取结束，本次共 " + total + " 项");
    }

    function getDiceGoods(activity) {
        var base = activity.getBaseConfig();
        var goods = game().Config.KnightsShopGoodsConfig[base.shop];
        return {
            base: base,
            goods: goods,
            unitPrice: Number(goods && goods.costCount && goods.costCount[0])
        };
    }

    async function buyDice(token, activity) {
        var info = getDiceGoods(activity);
        var base = info.base;
        var goods = info.goods;
        var unitPrice = info.unitPrice;

        if (
            !goods ||
            Number(goods.payId) > 0 ||
            !Array.isArray(goods.costId) ||
            goods.costId.length !== 1 ||
            Number(goods.costId[0]) !== 10300000 ||
            Number(goods.showAwardType) !== Number(base.cost.id) ||
            Number(goods.count) !== 1
        ) {
            throw new Error("骰子补购配置异常");
        }

        if (unitPrice !== CONFIG.expectedDicePrice) {
            throw new Error(
                "骰子价格异常：" + unitPrice + "钻"
            );
        }

        var diamonds = Number(
            game().OpenBoxModel.getItemCountById(10300000)
        ) || 0;
        var budget = CONFIG.normalMaxDiamondSpend - state.spentDiamonds;
        var count = Math.min(
            CONFIG.normalBuyBatch,
            Math.floor(Math.min(diamonds, budget) / unitPrice)
        );

        if (count <= 0) throw new Error("钻石或补购预算不足");

        var reply = await rpc(
            game().OpenBoxModel,
            10020,
            { index: base.shop, count: count },
            "补购骰子"
        );

        if (!reply || reply.result !== 0) {
            throw new Error("补购骰子失败");
        }

        state.spentDiamonds += count * unitPrice;
        state.boughtDice += count;
        game().OpenBoxModel.recordGoodsId &&
            game().OpenBoxModel.recordGoodsId(base.shop, count);

        log(
            "补购" + count + "颗，消耗" +
            (count * unitPrice) + "钻"
        );
    }

    function secretAllowed(){
        var policy=win.YDAppPolicy;
        return policy && policy.enabled && policy.features.secret648Gift===true &&
            policy.allowedServerIds.includes(Number(win.UserInfo?.ServerID)/1000);
    }
    async function refillDicePacks(token,activity,id,need){
        var api=win.YDNativeModes.secret;
        var identity=api.identity();
        if(!api.units(identity)&&!api.units(identity,328))return false;
        return api.refill({alive:function(){return isRunning(token)&&secretAllowed()},log:log},activity,id,need);
    }
    function dicePackTitle(cash){
        var n=0;
        try{n=win.YDNativeModes.secret.units(undefined,cash)}catch(e){}
        return (n?"☑ ":"☐ ")+cash+" 档缺骰补购 · "+(n?"剩余 "+n+" 份":"关闭")+(cash===648?"（优先）":"（第二顺位）");
    }
    async function runNormalDice(token) {
        var model = game().OpenBoxActivityModel;

        while (isRunning(token)) {
            var activity = getActivity();
            if (!activity) throw new Error("请先进入秘境寻宝页面");
            await maybeBuyAutoGift("secret", token);

            var costItem = activity.getBaseConfig().cost;
            var need = (Number(costItem.count) || 1) *
                CONFIG.normalDrawCount;
            var stock = Number(
                game().OpenBoxModel.getItemCountById(costItem.id)
            ) || 0;

            if (stock < need && !await refillDicePacks(token,activity,costItem.id,need)) {
                if (!CONFIG.normalAutoBuyDice) {
                    throw new Error("骰子不足，补购开关未开启");
                }
                await buyDice(token, activity);
                await sleep(200);
                stock = Number(
                    game().OpenBoxModel.getItemCountById(costItem.id)
                ) || 0;
                if (stock < need) throw new Error("补购后骰子仍不足");
            }

            var reply = await activityRequest(
                token,
                0,
                CONFIG.normalDrawCount,
                "普通十连"
            );

            if (!reply || reply.result !== 0) {
                throw new Error("普通十连失败");
            }

            state.runCount++;
            log("普通十连 " + state.runCount + " 次");
            closeRewardPanels();
            if (!(tasksByName["领取奖励"] && tasksByName["领取奖励"].running)) {
                await claimActivityRewards(token);
            }
            await sleep(CONFIG.actionGapMs);
        }
    }

    async function runGoldDice(token) {
        while (isRunning(token)) {
            var activity = getActivity();
            if (!activity) throw new Error("请先进入秘境寻宝页面");
            await maybeBuyAutoGift("secret", token);

            var goldItem = activity.getBaseConfig().optionalItem;
            if (!goldItem || !goldItem.id) {
                throw new Error("未找到黄金骰子配置");
            }

            var stock = Number(
                game().OpenBoxModel.getItemCountById(goldItem.id)
            ) || 0;
            var need = Number(goldItem.count) || 1;

            if (stock < need && !await refillDicePacks(token,activity,goldItem.id,need)) {
                throw new Error("黄金骰子不足");
            }

            var reply = await activityRequest(
                token,
                1,
                CONFIG.goldPoint,
                "黄金骰子"
            );

            if (!reply || reply.result !== 0) {
                throw new Error("黄金骰子失败");
            }

            state.runCount++;
            log("黄金骰子 " + state.runCount + " 次");
            closeRewardPanels();
            if (!(tasksByName["领取奖励"] && tasksByName["领取奖励"].running)) {
                await claimActivityRewards(token);
            }
            await sleep(CONFIG.actionGapMs);
        }
    }

    function getOpenEquipment() {
        return (game().OpenBoxModel.getOpenList() || []).filter(
            function (item) {
                return item && Number.isFinite(Number(item.uid));
            }
        );
    }

    function isChestStopping(token) {
        var task = tasksByToken[token];
        return !!(task && task.stopping);
    }

    async function sellEquipmentList(token, gear) {
        while (isRunning(token)) {
            var list = getOpenEquipment();
            if (!list.length) return;
            gear = CONFIG.chestSpeedGear;

            var batch = list.slice(
                0,
                chestSellBatchSize(CONFIG.chestSellBatchSize, gear)
            );
            var uids = batch.map(function (item) {
                return Number(item.uid);
            });

            var reply = await rpc(
                game().OpenBoxModel,
                10002,
                {
                    uids: uids,
                    type: 0,
                    decomposes: []
                },
                "出售装备"
            );

            if (
                !reply ||
                reply.result !== 0 ||
                !Array.isArray(reply.uids)
            ) {
                throw new Error("出售装备失败");
            }

            var confirmed = {};
            reply.uids.forEach(function (uid) {
                confirmed[Number(uid)] = true;
            });

            var current = game().OpenBoxModel.getOpenList();
            for (var i = current.length - 1; i >= 0; i--) {
                if (confirmed[Number(current[i].uid)]) {
                    current.splice(i, 1);
                }
            }

            log("出售装备 " + reply.uids.length + " 件");
            await sleep(chestDelay(100, CONFIG.chestSpeedGear));
        }
    }

    function equipmentPartName(part) {
        var names = win.OpenBoxConst && win.OpenBoxConst.partChineseName;
        return names && names[part] || ("部位" + part);
    }

    function equipmentRefineCost(row) {
        var cfg = game().Config.KnightsRefineConfig || {};
        var tier = cfg[row.star] || {};
        return (tier.cost || []).filter(function (cost) {
            return cost && Number(cost.id) > 0 && Number(cost.count) > 0;
        });
    }

    function getEquipmentRefinePlan() {
        var g = game();
        var model = g && g.OpenBoxModel;
        var equipModel = g && g.EquipModel;
        var cfg = g && g.Config;
        if (!model || !equipModel || !cfg) {
            throw new Error("装备数据尚未加载");
        }
        var refineTierKeys = Object.keys(
            cfg.KnightsRefineConfig || {}
        ).map(Number).filter(function (value) {
            return Number.isFinite(value);
        }).sort(function (a, b) { return a - b; });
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
            } catch (_) {}
            var star = 0;
            try { star = Number(equipModel.getLvBySlot(part)) || 0; } catch (_) {}
            var row = {
                part: part,
                name: equipmentPartName(part),
                uid: Number(equip.uid) || 0,
                itemId: Number(equip.id) || 0,
                quality: Number(itemCfg.quality) || 0,
                star: star,
                maxStar: maxStar,
                eligible: eligible,
                costs: [],
                affordable: false,
                maxed: !eligible
            };
            if (eligible) {
                row.costs = equipmentRefineCost(row);
                if (!row.costs.length) row.maxed = true;
                row.affordable = row.costs.length > 0 &&
                    row.costs.every(function (cost) {
                        return (Number(
                            model.getItemCountById(cost.id)
                        ) || 0) >= Number(cost.count);
                    });
            }
            rows.push(row);
        }
        var candidates = rows.filter(function (row) {
            return !row.maxed;
        }).sort(function (a, b) {
            return a.star - b.star || a.part - b.part;
        });
        return {
            stones: stones,
            maxStar: maxStar,
            rows: rows,
            candidates: candidates
        };
    }

    async function requestEquipRefine(token, type) {
        var g = game();
        for (var attempt = 1; attempt <= 6; attempt++) {
            ensureRunning(token);
            var reply;
            try {
                reply = await withTimeout(
                    new Promise(function (resolve, reject) {
                        g.EquipModel.Rpc(
                            10009,
                            { type: Number(type) },
                            resolve,
                            reject
                        );
                    }),
                    CONFIG.requestTimeoutMs
                );
            } catch (error) {
                if (!isRateLimited(error)) throw error;
                reply = error;
            }
            if (!isRateLimited(reply)) return reply;

            equipRefineAdaptiveGapMs = Math.min(
                1500,
                Math.max(
                    CONFIG.equipRefineRequestGapMs,
                    equipRefineAdaptiveGapMs + 120
                )
            );
            var serverWaitMs = retryAfter(reply);
            var waitMs = Math.min(
                60000,
                Math.max(
                    equipRefineAdaptiveGapMs,
                    serverWaitMs,
                    CONFIG.equipRefineRequestGapMs *
                        Math.pow(2, attempt - 1)
                )
            );
            state.rateLimitCount++;
            log(
                "装备精炼限频，后续间隔调整为" +
                equipRefineAdaptiveGapMs + "ms" +
                (serverWaitMs
                    ? "（服务器冷却" + serverWaitMs + "ms）"
                    : "（本地退避）")
            );
            await sleep(waitMs);
        }
        throw new Error("装备精炼连续限频");
    }

    async function refineEquipmentOnce(token, row) {
        ensureRunning(token);
        var g = game();
        var beforeStar = Number(row.star) || 0;
        var beforeStone = Number(
            g.OpenBoxModel.getItemCountById(EQUIP_REFINE_STONE_ID)
        ) || 0;
        var reply = await requestEquipRefine(token, row.part);
        if (
            !reply ||
            (
                reply.result !== undefined &&
                Number(reply.result) !== 0
            ) ||
            !reply.slot
        ) {
            throw new Error("精炼结果未确认，已停止以避免重复扣除");
        }
        try {
            g.OpenBoxModel.updateEquipByPart(row.part, reply.slot);
        } catch (_) {}
        try { win.MessageCenter.ins().dispatch(25); } catch (_) {}

        var end = Date.now() + 5000;
        while (Date.now() < end && isRunning(token)) {
            var star = 0;
            try {
                star = Number(g.EquipModel.getLvBySlot(row.part)) || 0;
            } catch (_) {}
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
            await sleep(120);
        }
        throw new Error(
            "精炼回包已收到但状态未变化，请手动核对；不会自动重发"
        );
    }

    function chooseEquipmentRecycleType(model) {
        var mode = CONFIG.equipRefineRecycleMode;
        if (mode === "sell") return 0;
        var decomposeReady = false;
        try {
            decomposeReady =
                model.isSystemOpen(8, false) &&
                !model.checkElfResolutionTimeLimit() &&
                Number(model.getSurplusElfResolutionCount()) > 0;
        } catch (_) {}
        if (mode === "decompose" && !decomposeReady) {
            throw new Error("分解未解锁或今日分解额度已满");
        }
        return decomposeReady ? 1 : 0;
    }

    async function recycleEquipmentForRefine(token, gear) {
        var g = game();
        var model = g.OpenBoxModel;
        var total = 0;
        while (isRunning(token)) {
            var list = getOpenEquipment();
            if (!list.length) return total;
            var protectedItem = list.filter(function (item) {
                try {
                    return win.EquipmentCraft &&
                        win.EquipmentCraft.protectedEquip &&
                        win.EquipmentCraft.protectedEquip(item);
                } catch (_) {
                    return false;
                }
            })[0];
            if (protectedItem) {
                throw new Error("存在洗炼/强化保护装备，请先手动核对");
            }

            var type = chooseEquipmentRecycleType(model);
            var limit = chestSellBatchSize(CONFIG.chestSellBatchSize, gear);
            if (type === 1) {
                try {
                    limit = Math.min(
                        limit,
                        20,
                        Number(model.getSurplusElfResolutionCount()) || 0
                    );
                } catch (_) {
                    limit = Math.min(limit, 20);
                }
            }
            if (limit <= 0) return total;
            var batch = list.slice(0, limit);
            var uids = batch.map(function (item) {
                return Number(item.uid);
            });
            var reply = await rpc(
                model,
                10002,
                { uids: uids, type: type, decomposes: [] },
                type === 1 ? "分解装备" : "出售装备"
            );
            if (
                !reply ||
                Number(reply.result) !== 0 ||
                !Array.isArray(reply.uids) ||
                !reply.uids.length
            ) {
                throw new Error(
                    (type === 1 ? "分解" : "出售") +
                    "装备结果未确认"
                );
            }
            var confirmed = {};
            reply.uids.forEach(function (uid) {
                confirmed[Number(uid)] = true;
            });
            var open = model.getOpenList();
            for (var i = open.length - 1; i >= 0; i--) {
                if (confirmed[Number(open[i].uid)]) open.splice(i, 1);
            }
            try {
                win.MessageCenter.ins().dispatch(23, type, reply.items || []);
                win.MessageCenter.ins().dispatch(16);
                win.MessageCenter.ins().dispatch(18);
            } catch (_) {}
            total += reply.uids.length;
            log(
                (type === 1 ? "分解" : "出售") +
                "装备 " + reply.uids.length + " 件"
            );
            await sleep(chestDelay(CONFIG.chestGapMs, gear));
        }
        return total;
    }

    async function runEquipRefine(token) {
        var g = game();
        var model = g.OpenBoxModel;
        var gear = CONFIG.chestSpeedGear;
        var maxSteps = Number(CONFIG.equipRefineMaxSteps) || 0;
        state.equipRefineCount = 0;
        state.equipRefineStones = 0;
        equipRefineAdaptiveGapMs = CONFIG.equipRefineRequestGapMs;
        var recycled = 0;

        if (getOpenEquipment().length) {
            recycled = await recycleEquipmentForRefine(token, gear);
        }

        while (isRunning(token)) {
            if (maxSteps > 0 && state.equipRefineCount >= maxSteps) {
                log("达到本次强化上限 " + maxSteps + " 次");
                break;
            }
            var plan = getEquipmentRefinePlan();
            if (!plan.candidates.length) {
                log("没有可继续精炼的已穿戴装备");
                break;
            }
            var affordable = plan.candidates.filter(function (row) {
                return row.affordable;
            });
            if (affordable.length) {
                var row = affordable[0];
                var result = await refineEquipmentOnce(token, row);
                state.equipRefineCount++;
                state.equipRefineStones += Math.max(
                    0,
                    result.stoneBefore - result.stoneAfter
                );
                log(
                    "均衡精炼 " + row.name +
                    " " + result.starBefore + "→" +
                    (result.starAfter || result.starBefore) +
                    "（累计" + state.equipRefineCount + "次）"
                );
                await sleep(equipRefineAdaptiveGapMs);
                continue;
            }

            var blockedByOtherMaterial = false;
            plan.candidates.slice(0, 1).forEach(function (row) {
                row.costs.forEach(function (cost) {
                    if (
                        Number(cost.id) !== EQUIP_REFINE_STONE_ID &&
                        (Number(model.getItemCountById(cost.id)) || 0) <
                            Number(cost.count)
                    ) {
                        blockedByOtherMaterial = true;
                    }
                });
            });
            if (blockedByOtherMaterial) {
                log("精炼缺少至尊神石以外的材料，停止");
                break;
            }
            log(
                "至尊神石不足，当前剩余 " + plan.stones
            );
            break;
        }

        var finalPlan = getEquipmentRefinePlan();
        log(
            "装备均衡强化结束：强化 " + state.equipRefineCount +
            " 次 · 回收 " + recycled + " 件 · 消耗神石 " +
            state.equipRefineStones +
            " · 剩余神石 " + finalPlan.stones
        );
    }

    async function runChest(token) {
        var model = game().OpenBoxModel;
        var gear = CONFIG.chestSpeedGear;
        var profile = chestProfile(gear);
        var completedBatches = 0;
        var rateLimitBefore = state.rateLimitCount;

        if (getOpenEquipment().length) {
            log("先出售已有装备");
            gear = CONFIG.chestSpeedGear;
            profile = chestProfile(gear);
            await sellEquipmentList(token, gear);
        }

        while (isRunning(token) && !isChestStopping(token)) {
            gear = CONFIG.chestSpeedGear;
            profile = chestProfile(gear);
            var stock = Number(model.getItemCountById(10400000)) || 0;
            if (stock <= 0) {
                log("宝箱已开完");
                break;
            }

            var capacity = Number(
                model.getChestCount(model.getBoxTier())
            ) || 1;
            var count = Math.min(
                stock,
                CONFIG.chestBatchSize,
                capacity
            );

            var reply = await rpc(
                model,
                10000,
                { count: count },
                "开启宝箱"
            );

            if (!reply || reply.result !== 0) {
                throw new Error("开箱失败");
            }

            var waitUntil = Date.now() + 6000;
            while (
                Date.now() < waitUntil &&
                getOpenEquipment().length === 0
            ) {
                ensureRunning(token);
                await sleep(chestDelay(80, gear));
            }

            gear = CONFIG.chestSpeedGear;
            profile = chestProfile(gear);
            await sellEquipmentList(token, gear);
            closeRewardPanels();
            state.runCount += count;
            completedBatches++;
            log(
                "开箱并出售 " + count + " 个 · " +
                gear + "档（约" + profile.factor + "x）"
            );
            await sleep(chestDelay(CONFIG.chestGapMs, CONFIG.chestSpeedGear));
        }

        log(
            "开箱结束：" + completedBatches + "批 · " +
            gear + "档（约" + profile.factor + "x） · 限频" +
            Math.max(
                0,
                state.rateLimitCount - rateLimitBefore
            ) + "次"
        );
    }

    function applyArtifactForge(reply) {
        var artifact = reply && reply.artifact;
        if (!artifact) throw new Error("锻造结果缺少神器");

        var model = game().ArtifactModel;
        var data = model._info && model._info.artifactData;
        if (!data || !Array.isArray(data.artifacts)) {
            throw new Error("神器数据尚未加载");
        }

        if (Number(reply.level) >= 0) data.level = Number(reply.level);
        if (Number(reply.exp) >= 0) {
            data.exp = Number(reply.exp);
        } else {
            data.exp += Number(
                game().Config.KnightsArtifactBaseConfig.forgeExp
            ) || 0;
        }

        if (Array.isArray(reply.newMinerals)) {
            model.unlockNewMineHoleInfos(reply.newMinerals);
        }

        if (!model.getArtifact(Number(artifact.uid))) {
            data.artifacts.push(artifact);
        }

        game().MessageCenter.dispatch(175);
        closeRewardPanels();
        return artifact;
    }

    async function runArtifact(token) {
        var model = game().ArtifactModel;

        while (isRunning(token)) {
            if (!model.checkData()) {
                throw new Error("请先进入神器锻造页面");
            }
            if (model.checkArtifactIsFull()) {
                throw new Error("神器背包已满");
            }
            if (!model.checkMaterialEnough()) {
                throw new Error("锻造材料不足");
            }

            var reply = await rpc(
                model,
                10903,
                { upgrade: !!CONFIG.artifactUpgrade },
                "神器锻造"
            );

            if (
                !reply ||
                (reply.result && Number(reply.result) !== 0)
            ) {
                throw new Error("神器锻造失败");
            }

            var artifact = applyArtifactForge(reply);
            var uid = Number(artifact.uid);

            var sellReply = await rpc(
                model,
                10905,
                { uids: [uid] },
                "分解神器"
            );

            if (
                !sellReply ||
                (
                    sellReply.result !== undefined &&
                    Number(sellReply.result) !== 0
                )
            ) {
                throw new Error("神器分解失败");
            }

            var artifacts = model.getAllArtifact();
            if (Array.isArray(artifacts)) {
                for (var i = artifacts.length - 1; i >= 0; i--) {
                    if (Number(artifacts[i].uid) === uid) {
                        artifacts.splice(i, 1);
                    }
                }
            } else if (typeof model.RemoveArtifact === "function") {
                model.RemoveArtifact(uid);
            }
            game().MessageCenter.dispatch(177);
            closeRewardPanels();

            state.runCount++;
            log("锻造并分解神器 " + state.runCount + " 次");
            await sleep(CONFIG.artifactGapMs);
        }
    }

    function escapeUiText(value) {
        return String(value == null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function openArtifactComposePanel() {
        var g = game();
        var model = g && g.ArtifactModel;
        if (!model || !model._info) {
            log("请先进入神器页面");
            return;
        }
        var old = win.document.getElementById("jq-artifact-compose");
        if (old) old.remove();
        var panelEl = win.document.createElement("div");
        panelEl.id = "jq-artifact-compose";
        panelEl.style.cssText =
            "position:fixed;right:6px;top:8px;width:min(680px,96vw);" +
            "max-height:94vh;overflow:auto;box-sizing:border-box;padding:12px;" +
            "border:2px solid #d7b46a;border-radius:12px;" +
            "background:rgba(17,29,23,.99);color:#e8e1d0;" +
            "font:13px/1.4 sans-serif;z-index:2147483600;";
        panelEl.innerHTML =
            "<div style='display:flex;justify-content:space-between;margin-bottom:8px'>" +
              "<b style='font-size:18px;color:#ffe6a8'>神器自动合成</b>" +
              "<button id='jq-ac-close' type='button'>关闭</button></div>" +
            "<div style='display:grid;grid-template-columns:88px 1fr;gap:7px;" +
              "padding:8px;border:1px solid #40584a;border-radius:8px;background:#18261c'>" +
              "<span>主属性</span><select id='jq-ac-attr'></select>" +
              "<span>超凡主神器</span><select id='jq-ac-super'></select></div>" +
            "<div style='display:flex;flex-wrap:wrap;gap:12px;margin:8px 0;padding:8px;" +
              "border:1px solid #40584a;border-radius:8px;background:#18261c'>" +
              "<label><input id='jq-ac-chaos' type='checkbox'> 混沌火焰</label>" +
              "<label><input id='jq-ac-stone' type='checkbox'> 百炼石</label>" +
              "<label><input id='jq-ac-forge' type='checkbox'> 自动打造补货</label>" +
              "<label><input id='jq-ac-legend' type='checkbox'> 保留黄色（传说+完美）</label>" +
              "<label>间隔 <select id='jq-ac-gap'>" +
                "<option value='200'>0.2秒</option><option value='500'>0.5秒</option>" +
                "<option value='1000'>1秒</option><option value='2500'>2.5秒</option>" +
                "<option value='4000'>4秒</option></select></label></div>" +
            "<div id='jq-ac-preview' style='padding:8px;border:1px solid #7f6b45;" +
              "border-radius:8px;background:#161b23'></div>" +
            "<div id='jq-ac-status' style='margin:8px 0;padding:7px;" +
              "border:1px solid #354231;border-radius:7px;background:#1b281d;" +
              "color:#9fd8ff;min-height:38px'>就绪</div>" +
            "<button id='jq-ac-start' type='button' style='width:100%;padding:10px;" +
              "border:1px solid #8ecf9b;border-radius:8px;background:#28653e;" +
              "color:#eaffed;font:bold 15px sans-serif'>开始自动合成</button>";
        win.document.body.appendChild(panelEl);

        var attrSelect = panelEl.querySelector("#jq-ac-attr");
        var superSelect = panelEl.querySelector("#jq-ac-super");
        var chaosInput = panelEl.querySelector("#jq-ac-chaos");
        var stoneInput = panelEl.querySelector("#jq-ac-stone");
        var forgeInput = panelEl.querySelector("#jq-ac-forge");
        var legendInput = panelEl.querySelector("#jq-ac-legend");
        var gapSelect = panelEl.querySelector("#jq-ac-gap");
        var preview = panelEl.querySelector("#jq-ac-preview");
        var statusEl = panelEl.querySelector("#jq-ac-status");
        var startButton = panelEl.querySelector("#jq-ac-start");
        var currentToken = 0;
        var previewState = {
            left: null,
            right: null,
            candidates: [],
            chosen: null,
            chosenIndex: -1
        };

        function textOf(id) {
            try {
                return String(win.OpenBoxUtil.ConvertLanguageToText(id));
            } catch (_) {
                return String(id == null ? "" : id);
            }
        }
        function itemName(id) {
            var row = g.Config.KnightsItemConfig &&
                g.Config.KnightsItemConfig[id];
            return row ? textOf(row.name) : ("神器#" + id);
        }
        function attrName(type) {
            var row = g.Config.KnightsAttributeConfig &&
                g.Config.KnightsAttributeConfig[type];
            return row ? textOf(row.name) : ("属性" + type);
        }
        function attrValue(type, value) {
            var row = g.Config.KnightsAttributeConfig &&
                g.Config.KnightsAttributeConfig[type];
            return row && Number(row.type) === 2
                ? (Number(value || 0) / 100).toFixed(2) + "%"
                : String(Number(value || 0));
        }
        function attrLabel(attr) {
            return attrName(attr.type) + " +" +
                attrValue(attr.type, attr.value);
        }
        function artifactQuality(artifact) {
            var row = artifact && g.Config.KnightsArtifactConfig &&
                g.Config.KnightsArtifactConfig[artifact.id];
            return Number(row && row.quality) || 0;
        }
        function artifactList(quality) {
            return (model.getAllArtifact(false) || []).filter(function(row) {
                return row && !row.lock &&
                    artifactQuality(row) === Number(quality);
            });
        }
        function targetScore(artifact, type) {
            var rows = (artifact.attrs || []).filter(function(attr) {
                return Number(attr.type) === Number(type);
            });
            return {
                count: rows.length,
                value: rows.reduce(function(sum, attr) {
                    return sum + (Number(attr.value) || 0);
                }, 0)
            };
        }
        function scoreCompare(a, b, type) {
            var sa = targetScore(a, type);
            var sb = targetScore(b, type);
            return sb.value - sa.value || sa.count - sb.count ||
                Number(a.uid) - Number(b.uid);
        }
        function resultCompare(a, b, type) {
            var sa = targetScore(a, type);
            var sb = targetScore(b, type);
            return sa.value - sb.value ||
                artifactQuality(b) - artifactQuality(a) ||
                sa.count - sb.count || 0;
        }
        function skillRows(artifact) {
            return (artifact.skills || []).map(function(skill) {
                var row = g.Config.KnightsArtifactSkill &&
                    g.Config.KnightsArtifactSkill[skill.id];
                return {
                    name: row ? textOf(row.name) : ("词条" + skill.id),
                    value: Number(skill.value) || 0
                };
            });
        }
        function skillKey(artifact) {
            return (artifact.skills || []).map(function(skill) {
                return Number(skill.id) + ":" + Number(skill.value) + ":" +
                    Number(skill.lv || skill.level || 0);
            }).sort().join(",");
        }
        function attrLines(rows, type) {
            if (!rows.length) return "<div style='color:#7f8b91'>无</div>";
            return rows.map(function(attr) {
                var primary = Number(attr.type) === Number(type);
                return "<div style='padding:1px 0;color:" +
                    (primary ? "#ff6b6b" : "#aebac5") + "'>" +
                    escapeUiText(attrLabel(attr)) + "</div>";
            }).join("");
        }
        function cardHtml(artifact, label) {
            if (!artifact) {
                return "<div style='min-height:250px;display:flex;align-items:center;" +
                    "justify-content:center;border:1px dashed #52606d;" +
                    "border-radius:8px;color:#75818a'>" + label + " · 空</div>";
            }
            var type = Number(attrSelect.value) || 0;
            var score = targetScore(artifact, type);
            var config = g.Config.KnightsArtifactConfig[artifact.id] || {};
            var base = (config.type || []).map(function(attrType, index) {
                return {
                    type: attrType,
                    value: (config.value || [])[index] || 0
                };
            });
            var skills = skillRows(artifact);
            return "<div style='min-width:0;padding:7px;border:2px solid #8b7448;" +
                "border-radius:8px;background:#1d2430'>" +
                "<div style='display:flex;justify-content:space-between'>" +
                "<b style='color:#ffd77d'>" + escapeUiText(label) + "</b>" +
                "<span style='color:#aaa'>#" + artifact.uid + "</span></div>" +
                "<div style='font-weight:bold;color:#f3ead7'>" +
                escapeUiText(itemName(artifact.id)) + "</div>" +
                "<div style='font-size:10px;color:#8fc6ff'>品阶：" +
                ({6:"传说",7:"完美",8:"超凡"}[artifactQuality(artifact)] ||
                    ("品质" + artifactQuality(artifact))) +
                "（" + artifactQuality(artifact) + "） · Lv." +
                (config.lv || 1) + "</div>" +
                "<div style='margin:4px 0;padding:4px;color:#ff6b6b;" +
                "background:#5a351f;border-radius:5px'><b>" +
                escapeUiText(attrName(type)) + "总和：" + score.value +
                "（" + score.count + "条）</b></div>" +
                "<div style='font-size:10px'><b style='color:#8fc6ff'>基础属性</b>" +
                attrLines(base, null) + "<b style='color:#8fc6ff'>特殊属性</b>" +
                attrLines(artifact.attrs || [], type) +
                "<b style='color:#d9a7d2'>词条</b>" +
                (skills.length ? skills.map(function(skill, index) {
                    return "<div style='display:flex;justify-content:space-between'>" +
                        "<span>" + (index + 1) + ". " +
                        escapeUiText(skill.name) + "</span><b>" +
                        skill.value + "</b></div>";
                }).join("") : "<div style='color:#7f8b91'>无词条</div>") +
                "</div></div>";
        }
        function renderPreview() {
            var composed = previewState.candidates.length > 0;
            var candidates = previewState.candidates.slice(0, 3);
            var slots = composed
                ? [previewState.left, candidates[1] || null, candidates[2] || null]
                : [previewState.left, previewState.right, null];
            if (previewState.chosen && previewState.chosenIndex >= 0) {
                slots[previewState.chosenIndex] = previewState.chosen;
            }
            var labels = composed
                ? ["1 · 结果1 · 左神器", "2 · 结果2", "3 · 结果3"]
                : ["1 · 左神器", "2 · 右神器", "3 · 空"];
            preview.innerHTML =
                "<div style='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));" +
                "gap:7px'>" +
                slots.map(function(artifact, index) {
                    var chosen = previewState.chosen &&
                        Number(artifact && artifact.uid) ===
                        Number(previewState.chosen.uid);
                    return "<div style='min-width:0;" +
                        (chosen ? "box-shadow:0 0 0 3px #77df9a;" : "") + "'>" +
                        cardHtml(artifact, labels[index] + (chosen ? " · 保留" : "")) +
                        "</div>";
                }).join("") + "</div>";
        }
        function setPreview(left, right, candidates, chosen, chosenIndex) {
            previewState = {
                left: left || null,
                right: right || null,
                candidates: candidates || [],
                chosen: chosen || null,
                chosenIndex: chosenIndex == null ? -1 : chosenIndex
            };
            renderPreview();
        }
        function refreshOptions() {
            var artifacts = (model.getAllArtifact(false) || []).filter(function(row) {
                return row && artifactQuality(row) >= 6;
            });
            var types = {};
            artifacts.forEach(function(row) {
                (row.attrs || []).forEach(function(attr) {
                    if (attr && attr.type) types[Number(attr.type)] = true;
                });
            });
            var ids = Object.keys(types).map(Number).sort(function(a, b) {
                return a - b;
            });
            if (!ids.length) throw new Error("没有可用于合成比较的神器属性");
            var selectedType = Number(CONFIG.artifactComposeAttrType);
            if (ids.indexOf(selectedType) < 0) selectedType = ids[0];
            attrSelect.innerHTML = ids.map(function(type) {
                return "<option value='" + type + "'" +
                    (type === selectedType ? " selected" : "") + ">" +
                    escapeUiText(attrName(type)) + "</option>";
            }).join("");
            var supers = artifactList(8).sort(function(a, b) {
                return scoreCompare(a, b, selectedType);
            });
            var selectedUid = Number(CONFIG.artifactComposeSuperUid);
            if (!supers.some(function(row) {
                return Number(row.uid) === selectedUid;
            })) selectedUid = 0;
            superSelect.innerHTML = "<option value='0'>不指定</option>" +
                supers.map(function(row) {
                    var score = targetScore(row, selectedType);
                    return "<option value='" + row.uid + "'" +
                        (Number(row.uid) === selectedUid ? " selected" : "") + ">" +
                        escapeUiText(itemName(row.id)) + " · #" + row.uid +
                        " · " + escapeUiText(attrName(selectedType)) +
                        "总和" + score.value + "（" + score.count + "条）</option>";
                }).join("");
            renderPreview();
        }
        function currentArtifact(reference, excludeUid) {
            return (model.getAllArtifact(false) || []).find(function(row) {
                return Number(row.uid) === Number(reference.uid) &&
                    Number(row.uid) !== Number(excludeUid || 0);
            }) || null;
        }
        function replacementMain(reference, excludeUid, type) {
            var rows = artifactList(artifactQuality(reference)).filter(function(row) {
                return Number(row.uid) !== Number(excludeUid || 0);
            });
            rows.sort(function(a, b) { return scoreCompare(a, b, type); });
            return rows[0] || null;
        }
        function chosenArtifact(expected, beforeUids, type) {
            var rows = model.getAllArtifact(false) || [];
            var exact = rows.find(function(row) {
                return Number(row.uid) === Number(expected.uid);
            });
            if (exact) return exact;
            var added = rows.filter(function(row) {
                return !beforeUids[Number(row.uid)];
            });
            var sameId = added.filter(function(row) {
                return Number(row.id) === Number(expected.id);
            });
            var pool = sameId.length
                ? sameId
                : (added.length === 1 ? added : []);
            pool.sort(function(a, b) { return resultCompare(a, b, type); });
            return pool[0] || null;
        }
        async function waitFor(test, timeoutMs) {
            var end = Date.now() + timeoutMs;
            while (Date.now() < end) {
                ensureRunning(currentToken);
                var value = test();
                if (value) return value;
                await sleep(100);
            }
            return null;
        }
        async function composeOnce(main, sub, type, useChaos, useStone, preserve) {
            var currentMain = currentArtifact(main) ||
                replacementMain(main, sub.uid, type);
            var currentSub = currentMain &&
                currentArtifact(sub, currentMain.uid);
            if (!currentMain || !currentSub) {
                throw new Error("没有足够未锁定神器自动补齐左右位置");
            }
            main = currentMain;
            sub = currentSub;
            var beforeChoose = {};
            var reply = await invokeRpc(function(resolve, reject) {
                try {
                    model.SendComposeArtifactReq(
                        main.uid, sub.uid, useChaos, useStone, resolve
                    );
                } catch (error) { reject(error); }
            }, "神器合成");
            var list = reply && reply.composeList || model.composeList || [];
            if (!list.length) throw new Error("合成后没有候选神器");
            var eligible = list.map(function(artifact, index) {
                return { artifact: artifact, index: index };
            });
            if (preserve) {
                var key = skillKey(main);
                eligible = eligible.filter(function(row) {
                    return skillKey(row.artifact) === key;
                });
                if (!eligible.length) {
                    var original = list.findIndex(function(row) {
                        return Number(row.uid) === Number(main.uid);
                    });
                    eligible = [{ artifact: list[Math.max(0, original)], index: Math.max(0, original) }];
                }
            }
            var best = eligible[0];
            for (var i = 1; i < eligible.length; i++) {
                if (resultCompare(eligible[i].artifact, best.artifact, type) < 0) {
                    best = eligible[i];
                }
            }
            (model.getAllArtifact(false) || []).forEach(function(row) {
                beforeChoose[Number(row.uid)] = true;
            });
            model.SendChooseArtifactReq(best.index);
            var actual = await waitFor(function() {
                return !model.composeList &&
                    chosenArtifact(list[best.index], beforeChoose, type);
            }, 8000);
            if (!actual) throw new Error("选择结果后未找到实际保留神器");
            log("保留结果 " + (best.index + 1) + "，实际 UID #" + actual.uid);
            return {
                chosen: actual,
                chosenIndex: best.index,
                candidates: list
            };
        }
        async function removeArtifact(uid) {
            var rows = model.getAllArtifact();
            if (Array.isArray(rows)) {
                for (var i = rows.length - 1; i >= 0; i--) {
                    if (Number(rows[i].uid) === Number(uid)) rows.splice(i, 1);
                }
            } else if (typeof model.RemoveArtifact === "function") {
                model.RemoveArtifact(uid);
            }
            try { g.MessageCenter.dispatch(177); } catch (_) {}
        }
        async function forgeSupply() {
            if (!model.checkData()) throw new Error("神器数据尚未加载");
            if (!model.checkMaterialEnough()) throw new Error("锻造材料不足");
            if (model.checkArtifactIsFull()) {
                var junk = (model.getAllArtifact(false) || []).filter(function(row) {
                    var q = artifactQuality(row);
                    return !row.lock &&
                        q < (legendInput.checked ? 6 : 7);
                });
                if (!junk.length) throw new Error("神器背包已满且没有可出售神器");
                var junkReply = await rpc(model, 10905,
                    { uids: [Number(junk[0].uid)] }, "清理神器");
                if (!junkReply || Number(junkReply.result) !== 0) {
                    throw new Error("清理神器失败");
                }
                await removeArtifact(junk[0].uid);
            }
            var reply = await rpc(model, 10903, { upgrade: false }, "神器补货");
            if (!reply || (reply.result !== undefined && Number(reply.result) !== 0)) {
                throw new Error("神器补货失败");
            }
            var artifact = applyArtifactForge(reply);
            var quality = artifactQuality(artifact);
            var keep = quality >= 7 || (legendInput.checked && quality === 6);
            if (keep) {
                log("补货保留" + ({6:"传说",7:"完美",8:"超凡"}[quality] ||
                    ("品质" + quality)) + " #" + artifact.uid);
            } else {
                var sell = await rpc(model, 10905,
                    { uids: [Number(artifact.uid)] }, "分解补货神器");
                if (!sell || (sell.result !== undefined && Number(sell.result) !== 0)) {
                    throw new Error("分解补货神器失败");
                }
                await removeArtifact(artifact.uid);
            }
        }
        async function runSuperStage(fixedMain, type, useChaos, useStone, initialRight) {
            var nextRight = initialRight || null;
            while (isRunning(currentToken)) {
                var currentMain = currentArtifact(fixedMain) ||
                    replacementMain(fixedMain, nextRight && nextRight.uid, type);
                if (!currentMain) {
                    throw new Error("超凡主神器已变化且库存无可用神器");
                }
                fixedMain = currentMain;
                var right = nextRight;
                nextRight = null;
                if (right && Number(right.uid) === Number(fixedMain.uid)) right = null;
                if (!right) {
                    right = artifactList(8).filter(function(row) {
                        return Number(row.uid) !== Number(fixedMain.uid);
                    }).sort(function(a, b) {
                        var sa = targetScore(a, type);
                        var sb = targetScore(b, type);
                        return sa.value - sb.value || sa.count - sb.count;
                    })[0] || null;
                }
                if (!right) {
                    setPreview(fixedMain, null, [], null, -1);
                    return { ok: true, main: fixedMain };
                }
                setPreview(fixedMain, right, [], null, -1);
                statusEl.textContent = "超凡重洗：主 #" + fixedMain.uid +
                    " / 副 #" + right.uid;
                var result = await composeOnce(
                    fixedMain, right, type, useChaos, useStone, true
                );
                fixedMain = result.chosen;
                setPreview(fixedMain, right, result.candidates,
                    result.chosen, result.chosenIndex);
                CONFIG.artifactComposeSuperUid = Number(fixedMain.uid);
                saveSettings();
                refreshOptions();
                state.runCount++;
                await sleep(Number(gapSelect.value) || 500);
            }
            return { ok: false, main: fixedMain };
        }
        async function runCompose(token) {
            currentToken = token;
            var type = Number(attrSelect.value);
            var selectedUid = Number(superSelect.value) || 0;
            var selectedMain = selectedUid
                ? (model.getAllArtifact(false) || []).find(function(row) {
                    return Number(row.uid) === selectedUid;
                })
                : null;
            if (selectedUid && !selectedMain) throw new Error("指定的超凡主神器不可用");
            while (isRunning(token)) {
                var quality = artifactList(6).length >= 2
                    ? 6 : (artifactList(7).length >= 2 ? 7 : 0);
                if (!quality) {
                    if (selectedMain) {
                        var supers = artifactList(8).filter(function(row) {
                            return Number(row.uid) !== Number(selectedMain.uid);
                        });
                        if (supers.length) {
                            var stage = await runSuperStage(
                                selectedMain, type,
                                chaosInput.checked, stoneInput.checked, null
                            );
                            selectedMain = stage.main;
                            if (!stage.ok) break;
                            if (!forgeInput.checked) break;
                            continue;
                        }
                    }
                    if (!forgeInput.checked) break;
                    statusEl.textContent = "资源不足，正在打造补货";
                    await forgeSupply();
                    await sleep(500);
                    continue;
                }
                var list = artifactList(quality).sort(function(a, b) {
                    return scoreCompare(a, b, type);
                });
                var main = list[0];
                var sub = list.slice(1).sort(function(a, b) {
                    var sa = targetScore(a, type);
                    var sb = targetScore(b, type);
                    return sa.value - sb.value || sa.count - sb.count;
                })[0];
                setPreview(main, sub, [], null, -1);
                statusEl.textContent = "合成 " + ({6:"传说",7:"完美"}[quality]) +
                    "：左 #" + main.uid + " / 右 #" + sub.uid;
                var result = await composeOnce(
                    main, sub, type,
                    chaosInput.checked, stoneInput.checked, false
                );
                setPreview(main, sub, result.candidates,
                    result.chosen, result.chosenIndex);
                state.runCount++;
                log("合成" + ({6:"传说",7:"完美"}[quality]) +
                    "，保留 #" + result.chosen.uid);
                if (artifactQuality(result.chosen) === 8 && selectedMain) {
                    var superStage = await runSuperStage(
                        selectedMain, type,
                        chaosInput.checked, stoneInput.checked,
                        result.chosen
                    );
                    selectedMain = superStage.main;
                    if (!superStage.ok || !forgeInput.checked) break;
                    continue;
                }
                await sleep(Number(gapSelect.value) || 500);
            }
            if (isRunning(token)) {
                statusEl.textContent = "任务结束，本次合成 " + state.runCount + " 次";
            }
        }
        function resetButton() {
            startButton.textContent = "开始自动合成";
            startButton.style.background = "#28653e";
            startButton.style.borderColor = "#8ecf9b";
        }
        attrSelect.addEventListener("change", function() {
            CONFIG.artifactComposeAttrType = Number(attrSelect.value);
            CONFIG.artifactComposeSuperUid = 0;
            saveSettings();
            refreshOptions();
        });
        superSelect.addEventListener("change", function() {
            CONFIG.artifactComposeSuperUid = Number(superSelect.value) || 0;
            saveSettings();
        });
        [chaosInput, stoneInput, forgeInput, legendInput].forEach(function(input) {
            input.addEventListener("change", function() {
                CONFIG.artifactComposeUseChaos = !!chaosInput.checked;
                CONFIG.artifactComposeUseStone = !!stoneInput.checked;
                CONFIG.artifactComposeAutoForge = !!forgeInput.checked;
                CONFIG.artifactComposeKeepLegend = !!legendInput.checked;
                saveSettings();
            });
        });
        gapSelect.addEventListener("change", function() {
            CONFIG.artifactComposeGapMs = Number(gapSelect.value);
            saveSettings();
        });
        startButton.addEventListener("click", function() {
            if (isRunning(currentToken)) {
                stopTask("神器合成");
                resetButton();
                statusEl.textContent = "已停止";
                return;
            }
            startButton.textContent = "停止自动合成";
            startButton.style.background = "#752f29";
            startButton.style.borderColor = "#e07368";
            startTask("神器合成", function(token) {
                return runCompose(token).finally(function() {
                    resetButton();
                });
            });
        });
        panelEl.querySelector("#jq-ac-close").addEventListener("click", function() {
            if (isRunning(currentToken)) stopTask("神器合成");
            panelEl.remove();
        });
        chaosInput.checked = !!CONFIG.artifactComposeUseChaos;
        stoneInput.checked = !!CONFIG.artifactComposeUseStone;
        forgeInput.checked = !!CONFIG.artifactComposeAutoForge;
        legendInput.checked = !!CONFIG.artifactComposeKeepLegend;
        gapSelect.value = String(CONFIG.artifactComposeGapMs);
        refreshOptions();
    }

    function openMeritShopPanel() {
        var g = game(), cfg = g && g.Config, model = g && g.OpenBoxModel;
        if (!cfg || !model) {
            log("游戏尚未加载");
            return;
        }
        var old = win.document.getElementById("jq-merit-shop");
        if (old) old.remove();
        function textOf(id) {
            try { return String(win.OpenBoxUtil.ConvertLanguageToText(id)); }
            catch (_) { return String(id == null ? "" : id); }
        }
        function itemName(id) {
            var row = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
            return row ? textOf(row.name) : ("道具" + id);
        }
        function costs(goods) {
            return (goods.costId || []).map(function(id, index) {
                return {
                    id: Number(id),
                    name: itemName(Number(id)),
                    count: Number(goods.costCount && goods.costCount[index]) || 0
                };
            }).filter(function(row) { return row.id && row.count > 0; });
        }
        function goodsRows(type) {
            var rows = [], seen = {};
            (type.shopList || []).forEach(function(shopId) {
                var shop = cfg.KnightsShopConfig && cfg.KnightsShopConfig[shopId];
                (shop && shop.goods || []).forEach(function(goodsId, index) {
                    var id = Number(goodsId), goods = cfg.KnightsShopGoodsConfig[id];
                    if (!id || seen[id] || !goods || Number(goods.switch) === 0) return;
                    var price = costs(goods);
                    if (!price.length || Number(goods.payId) > 0) return;
                    seen[id] = true;
                    var pack = cfg.KnightsPackageConfig && cfg.KnightsPackageConfig[id];
                    rows.push({
                        goodsId: id,
                        order: Number(shop.order && shop.order[index]) || index,
                        name: pack && pack.item ? pack.item.map(function(itemId, at) {
                            return itemName(itemId) + "×" +
                                Number(pack.count && pack.count[at] || 0);
                        }).join(" · ") : itemName(Number(goods.showAwardType)),
                        costs: price,
                        limit: Number.isFinite(Number(goods.limit))
                            ? Number(goods.limit)
                            : -1
                    });
                });
            });
            return rows.sort(function(a, b) {
                return a.order - b.order || a.goodsId - b.goodsId;
            });
        }
        var groups = Object.keys(cfg.KnightsShopTypeConfig || {}).map(function(key) {
            var type = cfg.KnightsShopTypeConfig[key];
            var rows = goodsRows(type);
            if (!rows.length) return null;
            var label = textOf(type.tabName);
            var search = [label].concat((type.moneyType || []).map(itemName)).join(" ");
            return { id: Number(type.id), name: label, rows: rows, search: search };
        }).filter(Boolean);
        var meritGroups = groups.filter(function(group) {
            return /功勋|军功|战功|荣耀|荣誉/.test(group.search);
        });
        var visible = meritGroups.length ? meritGroups : groups;
        if (!visible.length) {
            log("没有找到可购买的功勋商店");
            return;
        }
        var selected = visible.find(function(group) {
            return group.id === Number(CONFIG.meritShopType);
        }) || visible[0];
        var panelEl = win.document.createElement("div");
        panelEl.id = "jq-merit-shop";
        panelEl.style.cssText =
            "position:fixed;right:6px;top:8px;width:min(640px,96vw);" +
            "max-height:94vh;overflow:auto;box-sizing:border-box;padding:12px;" +
            "border:2px solid #d7b46a;border-radius:12px;" +
            "background:rgba(17,29,23,.99);color:#e8e1d0;" +
            "font:13px/1.4 sans-serif;z-index:2147483600;";
        panelEl.innerHTML =
            "<div style='display:flex;justify-content:space-between;margin-bottom:8px'>" +
              "<b style='color:#ffe6a8;font-size:18px'>功勋商店自动购买</b>" +
              "<button id='jq-ms-close' type='button'>关闭</button></div>" +
            "<div style='font-size:11px;color:#9fb3a7;margin-bottom:8px'>" +
              "直接调用购买接口，不逐次确认；每批最多999。</div>" +
            "<div style='display:grid;grid-template-columns:70px 1fr 80px 1fr;" +
              "gap:7px;align-items:center;padding:8px;border:1px solid #40584a;" +
              "border-radius:8px;background:#18261c'>" +
              "<span>商店</span><select id='jq-ms-group'>" +
              visible.map(function(group) {
                  return "<option value='" + group.id + "'" +
                      (group.id === selected.id ? " selected" : "") + ">" +
                      escapeUiText(group.name || ("商店" + group.id)) + "</option>";
              }).join("") + "</select><span>每件目标</span>" +
              "<input id='jq-ms-target' type='number' min='1' max='1000000' value='" +
              CONFIG.meritShopTarget + "'></div>" +
            "<div id='jq-ms-rows' style='max-height:46vh;overflow:auto;margin-top:8px;" +
              "padding:6px;border:1px solid #40584a;border-radius:8px;background:#131d16'></div>" +
            "<div id='jq-ms-status' style='margin:8px 0;padding:7px;" +
              "border:1px solid #354231;border-radius:7px;background:#1b281d;" +
              "color:#9fd8ff;min-height:38px'>就绪</div>" +
            "<button id='jq-ms-start' type='button' style='width:100%;padding:10px;" +
              "border:1px solid #8ecf9b;border-radius:8px;background:#28653e;" +
              "color:#eaffed;font:bold 15px sans-serif'>开始自动购买</button>";
        win.document.body.appendChild(panelEl);
        var groupSelect = panelEl.querySelector("#jq-ms-group");
        var targetInput = panelEl.querySelector("#jq-ms-target");
        var rowsBox = panelEl.querySelector("#jq-ms-rows");
        var statusEl = panelEl.querySelector("#jq-ms-status");
        var startButton = panelEl.querySelector("#jq-ms-start");
        var token = 0;
        function currentGroup() {
            return visible.find(function(group) {
                return group.id === Number(groupSelect.value);
            }) || visible[0];
        }
        function renderRows() {
            rowsBox.innerHTML = currentGroup().rows.map(function(row) {
                var bought = Number(model.getBuyItemCount(row.goodsId)) || 0;
                var remain = row.limit < 0 ? "不限" : Math.max(0, row.limit - bought);
                return "<label style='display:grid;grid-template-columns:20px 1fr;" +
                    "gap:7px;padding:7px;margin-bottom:5px;border:1px solid #3f5147;" +
                    "border-radius:7px;background:#1a2720'>" +
                    "<input class='jq-ms-good' type='checkbox' data-id='" +
                    row.goodsId + "' checked><span><b style='color:#ffe6a8'>" +
                    escapeUiText(row.name) + "</b><br><small style='color:#93a39a'>" +
                    row.costs.map(function(cost) {
                        return escapeUiText(cost.name + "×" + cost.count);
                    }).join(" + ") + " · 剩余" + remain + "</small></span></label>";
            }).join("");
        }
        function selectedRows() {
            var ids = {};
            Array.prototype.forEach.call(
                rowsBox.querySelectorAll(".jq-ms-good:checked"),
                function(input) { ids[Number(input.getAttribute("data-id"))] = true; }
            );
            return currentGroup().rows.filter(function(row) {
                return ids[row.goodsId];
            });
        }
        function affordable(row) {
            return row.costs.reduce(function(result, cost) {
                var balance = Number(model.getItemCountById(cost.id)) || 0;
                return Math.min(result, Math.floor(balance / cost.count));
            }, Infinity);
        }
        async function runPurchase(runToken) {
            var target = Math.max(1, Math.min(1000000,
                Math.floor(Number(targetInput.value) || 1000000)));
            CONFIG.meritShopTarget = target;
            CONFIG.meritShopType = currentGroup().id;
            saveSettings();
            var rows = selectedRows();
            var total = 0;
            for (var i = 0; i < rows.length && isRunning(runToken); i++) {
                var row = rows[i], boughtThisRun = 0;
                while (isRunning(runToken)) {
                    var bought = Number(model.getBuyItemCount(row.goodsId)) || 0;
                    var remaining = row.limit < 0
                        ? Infinity : Math.max(0, row.limit - bought);
                    var count = Math.min(
                        999, target - boughtThisRun, remaining, affordable(row)
                    );
                    if (count <= 0) break;
                    statusEl.textContent = "正在购买 " + row.name +
                        "：本商品 " + boughtThisRun + "/" + target +
                        "，本批 " + count;
                    var reply = await rpc(model, 10020,
                        { index: row.goodsId, count: count }, "功勋商店购买");
                    if (!reply || Number(reply.result) !== 0) {
                        throw new Error("购买失败：" +
                            errorText(reply && (reply.message || reply)));
                    }
                    try { model.recordGoodsId(row.goodsId, count); } catch (_) {}
                    boughtThisRun += count;
                    total += count;
                    state.runCount += count;
                    log("功勋商店购买 " + row.name + " " + count + " 个");
                    await sleep(100);
                }
            }
            if (isRunning(runToken)) {
                statusEl.textContent = "自动购买完成，本次共购买 " + total;
                log("功勋商店合计购买 " + total + " 个");
            }
        }
        function resetButton() {
            startButton.textContent = "开始自动购买";
            startButton.style.background = "#28653e";
            startButton.style.borderColor = "#8ecf9b";
        }
        groupSelect.addEventListener("change", function() {
            CONFIG.meritShopType = currentGroup().id;
            saveSettings();
            renderRows();
        });
        startButton.addEventListener("click", function() {
            if (isRunning(token)) {
                stopTask("功勋商店");
                resetButton();
                statusEl.textContent = "已停止";
                return;
            }
            startButton.textContent = "停止自动购买";
            startButton.style.background = "#752f29";
            startButton.style.borderColor = "#e07368";
            startTask("功勋商店", function(runToken) {
                token = runToken;
                return runPurchase(runToken).finally(function() {
                    if (state.token === runToken) resetButton();
                });
            });
        });
        panelEl.querySelector("#jq-ms-close").addEventListener("click", function() {
            if (isRunning(token)) stopTask("功勋商店");
            panelEl.remove();
        });
        renderRows();
    }

    function ecText(id) {
        try { return String(win.OpenBoxUtil.ConvertLanguageToText(id)); }
        catch (_) { return String(id == null ? "" : id); }
    }
    function ecItemName(id) {
        var cfg = game().Config;
        var row = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
        return row ? ecText(row.name) : ("物品" + id);
    }
    function ecAttrName(type) {
        var cfg = game().Config;
        var row = cfg.KnightsAttributeConfig &&
            cfg.KnightsAttributeConfig[type];
        return row ? ecText(row.name) : ("属性" + type);
    }
    function ecAttrValue(type, value) {
        var cfg = game().Config;
        var row = cfg.KnightsAttributeConfig &&
            cfg.KnightsAttributeConfig[type];
        return row && Number(row.type) === 2
            ? (Number(value || 0) / 100).toFixed(2) + "%"
            : String(Number(value || 0));
    }
    function ecAttrLabel(attr) {
        return ecAttrName(attr.type) + " +" +
            ecAttrValue(attr.type, attr.value);
    }
    function ecQuality(artifact) {
        var row = artifact && game().Config.KnightsArtifactConfig &&
            game().Config.KnightsArtifactConfig[artifact.id];
        return Number(row && row.quality) || 0;
    }
    function ecArtifacts(quality) {
        return (game().ArtifactModel.getAllArtifact(false) || [])
            .filter(function(row) {
                return row && !row.lock && ecQuality(row) === Number(quality);
            });
    }
    function ecScore(artifact, type) {
        var rows = (artifact.attrs || []).filter(function(attr) {
            return Number(attr.type) === Number(type);
        });
        return {
            count: rows.length,
            value: rows.reduce(function(sum, attr) {
                return sum + (Number(attr.value) || 0);
            }, 0)
        };
    }
    function ecScoreCompare(a, b, type) {
        var sa = ecScore(a, type), sb = ecScore(b, type);
        return sb.value - sa.value || sa.count - sb.count ||
            Number(a.uid) - Number(b.uid);
    }
    function ecResultCompare(a, b, type) {
        var sa = ecScore(a, type), sb = ecScore(b, type);
        return sa.value - sb.value ||
            ecQuality(b) - ecQuality(a) ||
            sa.count - sb.count;
    }
    function ecSkills(artifact) {
        return (artifact.skills || []).map(function(skill) {
            var row = game().Config.KnightsArtifactSkill &&
                game().Config.KnightsArtifactSkill[skill.id];
            return {
                name: row ? ecText(row.name) : ("词条" + skill.id),
                value: Number(skill.value) || 0
            };
        });
    }
    function ecSkillKey(artifact) {
        return (artifact.skills || []).map(function(skill) {
            return Number(skill.id) + ":" + Number(skill.value) + ":" +
                Number(skill.lv || skill.level || 0);
        }).sort().join(",");
    }
    function ecCardText(artifact, label, type) {
        if (!artifact) return label + "\n\n空";
        var config = game().Config.KnightsArtifactConfig[artifact.id] || {};
        var score = ecScore(artifact, type);
        var base = (config.type || []).map(function(attrType, index) {
            return {
                type: attrType,
                value: (config.value || [])[index] || 0
            };
        });
        return label + "\n" + ecItemName(artifact.id) + "  #" + artifact.uid +
            "\n品阶：" +
            ({6:"传说",7:"完美",8:"超凡"}[ecQuality(artifact)] ||
                ("品质" + ecQuality(artifact))) +
            "（" + ecQuality(artifact) + "） Lv." + (config.lv || 1) +
            "\n" + ecAttrName(type) + "总和：" + score.value +
            "（" + score.count + "条）" +
            "\n基础：" + (base.length
                ? base.map(ecAttrLabel).join("、") : "无") +
            "\n特殊：" + ((artifact.attrs || []).length
                ? artifact.attrs.map(ecAttrLabel).join("、") : "无") +
            "\n词条：" + (ecSkills(artifact).length
                ? ecSkills(artifact).map(function(skill, index) {
                    return (index + 1) + "." + skill.name + "(" + skill.value + ")";
                }).join("、")
                : "无");
    }
    function ecRenderComposePreview(ui, state) {
        var composed = state.candidates && state.candidates.length > 0;
        var candidates = (state.candidates || []).slice(0, 3);
        var slots = composed
            ? [state.left, candidates[1] || null, candidates[2] || null]
            : [state.left, state.right, null];
        if (state.chosen && state.chosenIndex >= 0) {
            slots[state.chosenIndex] = state.chosen;
        }
        var labels = composed
            ? ["1 · 结果1 · 左神器", "2 · 结果2", "3 · 结果3"]
            : ["1 · 左神器", "2 · 右神器", "3 · 空"];
        slots.forEach(function(artifact, index) {
            ui.cards[index].text = ecCardText(artifact, labels[index], ui.attrType());
        });
    }
    function ecApplyComposePreview(ui, state) {
        if (ui && ui.setPreview) ui.setPreview(state);
        else ecRenderComposePreview(ui, state);
    }
    function ecCurrentArtifact(reference, excludeUid) {
        return (game().ArtifactModel.getAllArtifact(false) || []).find(
            function(row) {
                return Number(row.uid) === Number(reference.uid) &&
                    Number(row.uid) !== Number(excludeUid || 0);
            }
        ) || null;
    }
    function ecReplacementMain(reference, excludeUid, type) {
        return ecArtifacts(ecQuality(reference)).filter(function(row) {
            return Number(row.uid) !== Number(excludeUid || 0);
        }).sort(function(a, b) {
            return ecScoreCompare(a, b, type);
        })[0] || null;
    }
    function ecFindChosen(expected, beforeUids, type) {
        var rows = game().ArtifactModel.getAllArtifact(false) || [];
        var exact = rows.find(function(row) {
            return Number(row.uid) === Number(expected.uid);
        });
        if (exact) return exact;
        var added = rows.filter(function(row) {
            return !beforeUids[Number(row.uid)];
        });
        var sameId = added.filter(function(row) {
            return Number(row.id) === Number(expected.id);
        });
        var pool = sameId.length
            ? sameId
            : (added.length === 1 ? added : []);
        pool.sort(function(a, b) { return ecResultCompare(a, b, type); });
        return pool[0] || null;
    }
    async function ecWaitFor(test, timeoutMs, token) {
        var end = Date.now() + timeoutMs;
        while (Date.now() < end) {
            ensureRunning(token);
            var value = test();
            if (value) return value;
            await sleep(100);
        }
        return null;
    }
    async function ecComposeOnce(main, sub, type, chaos, stone, preserve, token) {
        var currentMain = ecCurrentArtifact(main) ||
            ecReplacementMain(main, sub.uid, type);
        var currentSub = currentMain &&
            ecCurrentArtifact(sub, currentMain.uid);
        if (!currentMain || !currentSub) {
            throw new Error("没有足够未锁定神器自动补齐左右位置");
        }
        main = currentMain;
        sub = currentSub;
        var composeModel = game().ArtifactModel;
        var reply = await invokeRpc(function(resolve, reject) {
            try {
                composeModel.SendComposeArtifactReq(
                    main.uid, sub.uid, chaos, stone, resolve
                );
            } catch (error) { reject(error); }
        }, "神器合成");
        var list = reply && reply.composeList || composeModel.composeList || [];
        if (!list.length) throw new Error("合成后没有候选神器");
        var eligible = list.map(function(artifact, index) {
            return { artifact: artifact, index: index };
        });
        if (preserve) {
            var expectedSkills = ecSkillKey(main);
            eligible = eligible.filter(function(row) {
                return ecSkillKey(row.artifact) === expectedSkills;
            });
            if (!eligible.length) {
                var originalIndex = list.findIndex(function(row) {
                    return Number(row.uid) === Number(main.uid);
                });
                eligible = [{
                    artifact: list[Math.max(0, originalIndex)],
                    index: Math.max(0, originalIndex)
                }];
            }
        }
        var best = eligible[0];
        for (var i = 1; i < eligible.length; i++) {
            if (ecResultCompare(
                eligible[i].artifact, best.artifact, type
            ) < 0) best = eligible[i];
        }
        var before = {};
        (composeModel.getAllArtifact(false) || []).forEach(function(row) {
            before[Number(row.uid)] = true;
        });
        composeModel.SendChooseArtifactReq(best.index);
        var actual = await ecWaitFor(function() {
            return !composeModel.composeList &&
                ecFindChosen(list[best.index], before, type);
        }, 8000, token);
        if (!actual) throw new Error("选择结果后未找到实际保留神器");
        return {
            chosen: actual,
            chosenIndex: best.index,
            candidates: list
        };
    }
    async function ecRemoveArtifact(uid) {
        var rows = game().ArtifactModel.getAllArtifact();
        if (Array.isArray(rows)) {
            for (var i = rows.length - 1; i >= 0; i--) {
                if (Number(rows[i].uid) === Number(uid)) rows.splice(i, 1);
            }
        }
        try { game().MessageCenter.dispatch(177); } catch (_) {}
    }
    async function ecForgeSupply(keepLegend) {
        var model = game().ArtifactModel;
        if (!model.checkData()) throw new Error("神器数据尚未加载");
        if (!model.checkMaterialEnough()) throw new Error("锻造材料不足");
        if (model.checkArtifactIsFull()) {
            var junk = (model.getAllArtifact(false) || []).filter(function(row) {
                return !row.lock &&
                    ecQuality(row) < (keepLegend ? 6 : 7);
            });
            if (!junk.length) throw new Error("神器背包已满且无可清理神器");
            await rpc(model, 10905,
                { uids: [Number(junk[0].uid)] }, "清理神器");
            await ecRemoveArtifact(junk[0].uid);
        }
        var reply = await rpc(model, 10903, { upgrade: false }, "神器补货");
        if (!reply || (reply.result !== undefined && Number(reply.result) !== 0)) {
            throw new Error("神器补货失败");
        }
        var artifact = applyArtifactForge(reply);
        var quality = ecQuality(artifact);
        if (quality >= 7 || (keepLegend && quality === 6)) {
            log("补货保留" +
                ({6:"传说",7:"完美",8:"超凡"}[quality] || quality) +
                " #" + artifact.uid);
            return;
        }
        await rpc(model, 10905,
            { uids: [Number(artifact.uid)] }, "分解补货神器");
        await ecRemoveArtifact(artifact.uid);
    }
    async function ecRunSuperStage(
        ui, token, fixedMain, type, chaos, stone, initialRight
    ) {
        var nextRight = initialRight || null;
        while (isRunning(token)) {
            fixedMain = ecCurrentArtifact(fixedMain) ||
                ecReplacementMain(fixedMain, nextRight && nextRight.uid, type);
            if (!fixedMain) throw new Error("超凡主神器已变化且库存无可用神器");
            var right = nextRight;
            nextRight = null;
            if (right && Number(right.uid) === Number(fixedMain.uid)) right = null;
            if (!right) {
                right = ecArtifacts(8).filter(function(row) {
                    return Number(row.uid) !== Number(fixedMain.uid);
                }).sort(function(a, b) {
                    var sa = ecScore(a, type), sb = ecScore(b, type);
                    return sa.value - sb.value || sa.count - sb.count;
                })[0] || null;
            }
            if (!right) {
                ecApplyComposePreview(ui, {
                    left: fixedMain, right: null, candidates: [], chosen: null,
                    chosenIndex: -1
                });
                return { ok: true, main: fixedMain };
            }
            ui.status.text = "超凡重洗：主 #" + fixedMain.uid +
                " / 副 #" + right.uid;
            var result = await ecComposeOnce(
                fixedMain, right, type, chaos, stone, true, token
            );
            fixedMain = result.chosen;
            CONFIG.artifactComposeSuperUid = Number(fixedMain.uid);
            saveSettings();
            ecApplyComposePreview(ui, {
                left: fixedMain,
                right: right,
                candidates: result.candidates,
                chosen: result.chosen,
                chosenIndex: result.chosenIndex
            });
            state.runCount++;
            await sleep(CONFIG.artifactComposeGapMs);
        }
        return { ok: false, main: fixedMain };
    }
    async function ecRunComposeLoop(ui, token) {
        var type = ui.attrType();
        var selectedMain = ui.selectedSuper();
        while (isRunning(token)) {
            var quality = ecArtifacts(6).length >= 2
                ? 6 : (ecArtifacts(7).length >= 2 ? 7 : 0);
            if (!quality) {
                if (selectedMain) {
                    var supers = ecArtifacts(8).filter(function(row) {
                        return Number(row.uid) !== Number(selectedMain.uid);
                    });
                    if (supers.length) {
                        var stage = await ecRunSuperStage(
                            ui, token, selectedMain, type,
                            ui.chaos(), ui.stone(), null
                        );
                        selectedMain = stage.main;
                        if (!stage.ok || !ui.autoForge()) break;
                        continue;
                    }
                }
                if (!ui.autoForge()) break;
                ui.status.text = "神器资源不足，正在自动打造补货";
                await ecForgeSupply(ui.keepLegend());
                await sleep(500);
                continue;
            }
            var list = ecArtifacts(quality).sort(function(a, b) {
                return ecScoreCompare(a, b, type);
            });
            var main = list[0];
            var sub = list.slice(1).sort(function(a, b) {
                var sa = ecScore(a, type), sb = ecScore(b, type);
                return sa.value - sb.value || sa.count - sb.count;
            })[0];
            ecApplyComposePreview(ui, {
                left: main, right: sub, candidates: [],
                chosen: null, chosenIndex: -1
            });
            ui.status.text = "合成" +
                ({6:"传说",7:"完美"}[quality]) +
                "：左 #" + main.uid + " / 右 #" + sub.uid;
            var result = await ecComposeOnce(
                main, sub, type, ui.chaos(), ui.stone(), false, token
            );
            ecApplyComposePreview(ui, {
                left: main,
                right: sub,
                candidates: result.candidates,
                chosen: result.chosen,
                chosenIndex: result.chosenIndex
            });
            state.runCount++;
            log("合成" + ({6:"传说",7:"完美"}[quality]) +
                "，保留 #" + result.chosen.uid);
            if (ecQuality(result.chosen) === 8 && selectedMain) {
                var nextStage = await ecRunSuperStage(
                    ui, token, selectedMain, type,
                    ui.chaos(), ui.stone(), result.chosen
                );
                selectedMain = nextStage.main;
                if (!nextStage.ok || !ui.autoForge()) break;
                continue;
            }
            await sleep(CONFIG.artifactComposeGapMs);
        }
        if (isRunning(token)) {
            ui.status.text = "任务结束，本次合成 " + state.runCount + " 次";
        }
    }
    function showArtifactComposePanelEgret() {
        if (!stage || !egret) throw new Error("游戏界面尚未加载");
        var old = stage.getChildByName && stage.getChildByName(
            "JQArtifactComposeEgret"
        );
        if (old) stage.removeChild(old);
        var panelEl = new egret.Sprite();
        panelEl.name = "JQArtifactComposeEgret";
        panelEl.width = 620;
        panelEl.height = 740;
        panelEl.touchEnabled = true;
        var shade = new egret.Shape();
        shade.graphics.beginFill(0x151d16, 0.995);
        shade.graphics.lineStyle(2, 0xd7b46a);
        shade.graphics.drawRoundRect(0, 0, 620, 740, 14, 14);
        shade.graphics.endFill();
        panelEl.addChild(shade);
        var title = new egret.TextField();
        title.text = "神器自动合成";
        title.x = 20; title.y = 12; title.width = 440; title.height = 42;
        title.size = 25; title.bold = true; title.textColor = 0xffe6a8;
        panelEl.addChild(title);
        soulBtn(panelEl, "关闭", 522, 8, 78, 40, function() {
            if (uiToken && isRunning(uiToken)) {
                stopTask("神器合成");
            }
            if (panelEl.parent) panelEl.parent.removeChild(panelEl);
        }, 0x4a2e29, 0xa1665b, 0xffd6cb);
        var uiToken = 0;
        var mainAttrs = [];
        var superRows = [];
        var attrIndex = 0, superIndex = 0;
        function refreshLists() {
            var artifacts = (game().ArtifactModel.getAllArtifact(false) || [])
                .filter(function(row) { return row && ecQuality(row) >= 6; });
            var seen = {};
            artifacts.forEach(function(row) {
                (row.attrs || []).forEach(function(attr) {
                    if (attr && attr.type) seen[Number(attr.type)] = true;
                });
            });
            mainAttrs = Object.keys(seen).map(Number).sort(function(a, b) {
                return a - b;
            });
            attrIndex = Math.max(0, mainAttrs.indexOf(
                Number(CONFIG.artifactComposeAttrType)
            ));
            superRows = [{ uid: 0, label: "不指定" }].concat(
                ecArtifacts(8).map(function(row) {
                    return { uid: Number(row.uid), row: row, label: null };
                })
            );
            superIndex = Math.max(0, superRows.findIndex(function(item) {
                return item.uid === Number(CONFIG.artifactComposeSuperUid);
            }));
            updateOptionLabels();
        }
        var cardFrames = [];
        var cards = [];
        for (var c = 0; c < 3; c++) {
            var frame = new egret.Shape();
            frame.graphics.beginFill(0x1d2430, 1);
            frame.graphics.lineStyle(2, 0x8b7448);
            frame.graphics.drawRoundRect(18 + c * 198, 210, 184, 300, 8, 8);
            frame.graphics.endFill();
            panelEl.addChild(frame);
            cardFrames.push(frame);
            var card = new egret.TextField();
            card.x = 23 + c * 198; card.y = 216;
            card.width = 174; card.height = 288;
            card.size = 10; card.lineSpacing = 2;
            card.wordWrap = true; card.textColor = 0xd8e2e8;
            card.text = "待选择";
            panelEl.addChild(card);
            cards.push(card);
        }
        var attrButton = soulBtn(panelEl, "", 20, 62, 280, 42, function() {
            if (!mainAttrs.length) return;
            soulPick(
                "选择主属性",
                mainAttrs.map(function(type, index) {
                    return { value: index, label: ecAttrName(type) };
                }),
                attrIndex,
                function(index) {
                    attrIndex = Number(index) || 0;
                    CONFIG.artifactComposeAttrType = mainAttrs[attrIndex];
                    saveSettings();
                    updateOptionLabels();
                    renderCurrentPreview();
                }
            );
        }, 0x28362b, 0x6f9176, 0xe9f4e9);
        var superButton = soulBtn(panelEl, "", 320, 62, 280, 42, function() {
            if (!superRows.length) return;
            soulPick(
                "选择超凡主神器",
                superRows.map(function(item, index) {
                    if (!item.uid) {
                        return { value: index, label: "不指定" };
                    }
                    var row = item.row || ecArtifacts(8).find(function(artifact) {
                        return Number(artifact.uid) === item.uid;
                    });
                    return {
                        value: index,
                        label: (row ? ecItemName(row.id) : "#" + item.uid) +
                            "  #" + item.uid
                    };
                }),
                superIndex,
                function(index) {
                    superIndex = Number(index) || 0;
                    CONFIG.artifactComposeSuperUid =
                        superRows[superIndex].uid;
                    saveSettings();
                    updateOptionLabels();
                }
            );
        }, 0x28362b, 0x6f9176, 0xe9f4e9);
        function toggleButton(text, checked, x, y, key) {
            var btn = soulBtn(panelEl, text + "：" + (checked ? "开" : "关"),
                x, y, 280, 42, function() {
                    CONFIG[key] = !CONFIG[key];
                    btn.label.text = text + "：" + (CONFIG[key] ? "开" : "关");
                    saveSettings();
                }, 0x28362b, 0x6f9176, 0xe9f4e9);
            return btn;
        }
        var chaosButton = toggleButton("混沌火焰",
            CONFIG.artifactComposeUseChaos, 20, 110, "artifactComposeUseChaos");
        var stoneButton = toggleButton("百炼石",
            CONFIG.artifactComposeUseStone, 320, 110, "artifactComposeUseStone");
        var forgeButton = toggleButton("自动打造补货",
            CONFIG.artifactComposeAutoForge, 20, 520, "artifactComposeAutoForge");
        var legendButton = toggleButton("保留黄色",
            CONFIG.artifactComposeKeepLegend, 320, 520, "artifactComposeKeepLegend");
        var gaps = [200, 500, 1000, 2500, 4000];
        var gapIndex = Math.max(0, gaps.indexOf(CONFIG.artifactComposeGapMs));
        var gapButton = soulBtn(panelEl, "间隔：" + (gaps[gapIndex] / 1000) + "秒",
            20, 158, 280, 42, function() {
                soulPick(
                    "选择合成间隔",
                    gaps.map(function(value, index) {
                        return {
                            value: index,
                            label: (value / 1000).toFixed(1) + " 秒"
                        };
                    }),
                    gapIndex,
                    function(index) {
                        gapIndex = Number(index) || 0;
                        CONFIG.artifactComposeGapMs = gaps[gapIndex];
                        gapButton.label.text =
                            "间隔：" + (gaps[gapIndex] / 1000) + "秒  ▾";
                        saveSettings();
                    }
                );
            }, 0x3b4027, 0x8e985b, 0xf4f2d7);
        var hint = new egret.TextField();
        hint.text = "点击带 ▾ 的选项可直接选择";
        hint.x = 320; hint.y = 166; hint.width = 280; hint.height = 28;
        hint.size = 13; hint.textColor = 0x9fb3a7;
        hint.textAlign = egret.HorizontalAlign.CENTER;
        hint.verticalAlign = egret.VerticalAlign.MIDDLE;
        panelEl.addChild(hint);
        var status = new egret.TextField();
        status.x = 20; status.y = 572; status.width = 580; status.height = 58;
        status.size = 14; status.textColor = 0x9fd8ff;
        status.text = "就绪";
        panelEl.addChild(status);
        var startButton = soulBtn(panelEl, "开始自动合成", 20, 642, 580, 54,
            function() {
                if (uiToken && isRunning(uiToken)) {
                    stopTask("神器合成");
                    startButton.label.text = "开始自动合成";
                    status.text = "已停止";
                    return;
                }
                startButton.label.text = "停止自动合成";
                startTask("神器合成", function(token) {
                    uiToken = token;
                    return ecRunComposeLoop({
                        attrType: function() {
                            return mainAttrs[attrIndex] || 0;
                        },
                        selectedSuper: function() {
                            var item = superRows[superIndex];
                            return item && item.uid
                                ? (item.row || ecArtifacts(8).find(function(row) {
                                    return Number(row.uid) === item.uid;
                                }))
                                : null;
                        },
                        chaos: function() {
                            return !!CONFIG.artifactComposeUseChaos;
                        },
                        stone: function() {
                            return !!CONFIG.artifactComposeUseStone;
                        },
                        autoForge: function() {
                            return !!CONFIG.artifactComposeAutoForge;
                        },
                        keepLegend: function() {
                            return !!CONFIG.artifactComposeKeepLegend;
                        },
                        status: status,
                        cards: cards,
                        setPreview: function(value) {
                            lastPreview = value;
                            renderCurrentPreview();
                        }
                    }, token).finally(function() {
                        startButton.label.text = "开始自动合成";
                    });
                });
            }, 0x28653e, 0x8ecf9b, 0xeaffed);
        var lastPreview = {
            left: null, right: null, candidates: [], chosen: null,
            chosenIndex: -1
        };
        function renderCurrentPreview() {
            ecRenderComposePreview({
                attrType: function() { return mainAttrs[attrIndex] || 0; },
                cards: cards
            }, lastPreview);
        }
        function updateOptionLabels() {
            var type = mainAttrs[attrIndex] || 0;
            attrButton.label.text = "主属性：" + ecAttrName(type) + "  ▾";
            var superItem = superRows[superIndex];
            if (!superItem || !superItem.uid) {
                superButton.label.text = "超凡主神器：不指定  ▾";
            } else {
                var row = superItem.row || ecArtifacts(8).find(function(item) {
                    return Number(item.uid) === superItem.uid;
                });
                superButton.label.text = "超凡主神器：" +
                    (row ? ecItemName(row.id) : "#" + superItem.uid) +
                    " #" + superItem.uid + "  ▾";
            }
        }
        refreshLists();
        gapButton.label.text =
            "间隔：" + (gaps[gapIndex] / 1000) + "秒  ▾";
        panelEl.x = Math.max(4, Math.round((stage.stageWidth - 620) / 2));
        panelEl.y = Math.max(8, Math.round((stage.stageHeight - 740) / 2));
        stage.addChild(panelEl);
        [egret.TouchEvent.TOUCH_BEGIN, egret.TouchEvent.TOUCH_MOVE,
         egret.TouchEvent.TOUCH_END, egret.TouchEvent.TOUCH_TAP]
            .forEach(function(type) {
                panelEl.addEventListener(type, function(event) {
                    event.stopPropagation();
                }, null);
            });
    }

    function ecMeritGroups() {
        var cfg = game().Config;
        function costs(goods) {
            return (goods.costId || []).map(function(id, index) {
                return {
                    id: Number(id),
                    name: ecItemName(Number(id)),
                    count: Number(goods.costCount && goods.costCount[index]) || 0
                };
            }).filter(function(row) { return row.id && row.count > 0; });
        }
        function rowsFor(type) {
            var rows = [], seen = {};
            (type.shopList || []).forEach(function(shopId) {
                var shop = cfg.KnightsShopConfig && cfg.KnightsShopConfig[shopId];
                (shop && shop.goods || []).forEach(function(goodsId, index) {
                    var id = Number(goodsId);
                    var goods = cfg.KnightsShopGoodsConfig[id];
                    if (!id || seen[id] || !goods || Number(goods.switch) === 0)
                        return;
                    var price = costs(goods);
                    if (!price.length || Number(goods.payId) > 0) return;
                    var pack = cfg.KnightsPackageConfig &&
                        cfg.KnightsPackageConfig[id];
                    seen[id] = true;
                    rows.push({
                        goodsId: id,
                        order: Number(shop.order && shop.order[index]) || index,
                        name: pack && pack.item
                            ? pack.item.map(function(itemId, at) {
                                return ecItemName(itemId) + "×" +
                                    Number(pack.count && pack.count[at] || 0);
                            }).join(" · ")
                            : ecItemName(Number(goods.showAwardType)),
                        costs: price,
                        limit: Number.isFinite(Number(goods.limit))
                            ? Number(goods.limit) : -1
                    });
                });
            });
            return rows.sort(function(a, b) {
                return a.order - b.order || a.goodsId - b.goodsId;
            });
        }
        return Object.keys(cfg.KnightsShopTypeConfig || {}).map(function(key) {
            var type = cfg.KnightsShopTypeConfig[key];
            var rows = rowsFor(type);
            if (!rows.length) return null;
            var name = ecText(type.tabName);
            var search = [name].concat(
                (type.moneyType || []).map(ecItemName)
            ).join(" ");
            return {
                id: Number(type.id),
                name: name,
                rows: rows,
                search: search
            };
        }).filter(Boolean);
    }
    function ecMeritAffordable(row) {
        return row.costs.reduce(function(result, cost) {
            var balance = Number(
                game().OpenBoxModel.getItemCountById(cost.id)
            ) || 0;
            return Math.min(result, Math.floor(balance / cost.count));
        }, Infinity);
    }
    async function ecRunMeritPurchase(ui, token) {
        var target = ui.target();
        var total = 0;
        var rows = ui.rows();
        for (var i = 0; i < rows.length && isRunning(token); i++) {
            var row = rows[i], boughtThisRun = 0;
            while (isRunning(token)) {
                var bought = Number(
                    game().OpenBoxModel.getBuyItemCount(row.goodsId)
                ) || 0;
                var remainLimit = row.limit < 0
                    ? Infinity : Math.max(0, row.limit - bought);
                var count = Math.min(
                    999,
                    target - boughtThisRun,
                    remainLimit,
                    ecMeritAffordable(row)
                );
                if (!(count > 0)) break;
                ui.status.text = "正在购买 " + row.name +
                    "：本商品 " + boughtThisRun + "/" + target +
                    "，本批 " + count;
                var reply = await rpc(
                    game().OpenBoxModel,
                    10020,
                    { index: row.goodsId, count: count },
                    "功勋商店购买"
                );
                if (!reply || Number(reply.result) !== 0) {
                    throw new Error("购买失败：" +
                        errorText(reply && (reply.message || reply)));
                }
                try {
                    game().OpenBoxModel.recordGoodsId(row.goodsId, count);
                } catch (_) {}
                boughtThisRun += count;
                total += count;
                state.runCount += count;
                log("功勋商店购买 " + row.name + " " + count + " 个");
                await sleep(100);
            }
        }
        if (isRunning(token)) {
            ui.status.text = "自动购买完成，本次共购买 " + total;
            log("功勋商店合计购买 " + total + " 个");
        }
    }
    function showMeritShopPanelEgret() {
        if (!stage || !egret) throw new Error("游戏界面尚未加载");
        var old = stage.getChildByName && stage.getChildByName(
            "JQMeritShopEgret"
        );
        if (old) stage.removeChild(old);
        var allGroups = ecMeritGroups();
        var matched = allGroups.filter(function(group) {
            return /功勋|军功|战功|荣耀|荣誉/.test(group.search);
        });
        var groups = matched.length ? matched : allGroups;
        if (!groups.length) {
            log("没有找到可购买的功勋商店");
            return;
        }
        var groupIndex = Math.max(0, groups.findIndex(function(group) {
            return group.id === Number(CONFIG.meritShopType);
        }));
        var targets = [999, 9990, 99900, 999999, 1000000];
        var targetIndex = Math.max(0, targets.indexOf(
            Number(CONFIG.meritShopTarget)
        ));
        var panelEl = new egret.Sprite();
        panelEl.name = "JQMeritShopEgret";
        panelEl.width = 600;
        panelEl.height = 980;
        panelEl.touchEnabled = true;
        var shade = new egret.Shape();
        shade.graphics.beginFill(0x151d16, 0.995);
        shade.graphics.lineStyle(2, 0xd7b46a);
        shade.graphics.drawRoundRect(0, 0, 600, 980, 14, 14);
        shade.graphics.endFill();
        panelEl.addChild(shade);
        var title = new egret.TextField();
        title.text = "功勋商店自动购买";
        title.x = 20; title.y = 12; title.width = 440; title.height = 42;
        title.size = 25; title.bold = true; title.textColor = 0xffe6a8;
        panelEl.addChild(title);
        var uiToken = 0;
        soulBtn(panelEl, "关闭", 500, 8, 80, 42, function() {
            if (uiToken && isRunning(uiToken)) stopTask("功勋商店");
            if (panelEl.parent) panelEl.parent.removeChild(panelEl);
        }, 0x4a2e29, 0xa1665b, 0xffd6cb);
        var hint = new egret.TextField();
        hint.x = 20; hint.y = 60; hint.width = 560; hint.height = 28;
        hint.size = 14; hint.textColor = 0x9fb3a7;
        hint.text = "整店商品；每批最多999；直接购买，不逐次确认";
        panelEl.addChild(hint);
        var groupButton = soulBtn(panelEl, "", 20, 96, 270, 48, function() {
            soulPick(
                "选择商店分类",
                groups.map(function(group, index) {
                    return { value: index, label: group.name };
                }),
                groupIndex,
                function(index) {
                    groupIndex = Number(index) || 0;
                    CONFIG.meritShopType = groups[groupIndex].id;
                    saveSettings();
                    updateLabels();
                    renderRows();
                }
            );
        }, 0x28362b, 0x6f9176, 0xe9f4e9);
        var targetButton = soulBtn(panelEl, "", 310, 96, 270, 48, function() {
            soulPick(
                "选择每件商品目标数量",
                targets.map(function(target, index) {
                    return {
                        value: index,
                        label: target.toLocaleString() + " 个"
                    };
                }),
                targetIndex,
                function(index) {
                    targetIndex = Number(index) || 0;
                    CONFIG.meritShopTarget = targets[targetIndex];
                    saveSettings();
                    updateLabels();
                }
            );
        }, 0x3b4027, 0x8e985b, 0xf4f2d7);
        var rowsText = new egret.TextField();
        rowsText.x = 22; rowsText.y = 158;
        rowsText.width = 556; rowsText.height = 610;
        rowsText.size = 13; rowsText.lineSpacing = 5;
        rowsText.wordWrap = true; rowsText.textColor = 0xd8e2e8;
        panelEl.addChild(rowsText);
        var status = new egret.TextField();
        status.x = 22; status.y = 776; status.width = 556; status.height = 54;
        status.size = 14; status.textColor = 0x9fd8ff;
        status.text = "就绪";
        panelEl.addChild(status);
        var startButton = soulBtn(panelEl, "开始自动购买", 20, 842, 560, 54,
            function() {
                if (uiToken && isRunning(uiToken)) {
                    stopTask("功勋商店");
                    startButton.label.text = "开始自动购买";
                    status.text = "已停止";
                    return;
                }
                startButton.label.text = "停止自动购买";
                startTask("功勋商店", function(token) {
                    uiToken = token;
                    return ecRunMeritPurchase({
                        rows: function() {
                            return groups[groupIndex].rows;
                        },
                        target: function() {
                            return targets[targetIndex];
                        },
                        status: status
                    }, token).finally(function() {
                        startButton.label.text = "开始自动购买";
                    });
                });
            }, 0x28653e, 0x8ecf9b, 0xeaffed);
        function updateLabels() {
            groupButton.label.text =
                "商店：" + groups[groupIndex].name + "  ▾";
            targetButton.label.text =
                "每件目标：" + targets[targetIndex] + "  ▾";
        }
        function renderRows() {
            var rows = groups[groupIndex].rows;
            rowsText.text = rows.map(function(row, index) {
                var bought = Number(
                    game().OpenBoxModel.getBuyItemCount(row.goodsId)
                ) || 0;
                var remain = row.limit < 0
                    ? "不限" : Math.max(0, row.limit - bought);
                return (index + 1) + ". " + row.name + "\n    " +
                    row.costs.map(function(cost) {
                        return cost.name + "×" + cost.count;
                    }).join(" + ") + "   剩余：" + remain;
            }).join("\n\n");
        }
        updateLabels();
        renderRows();
        panelEl.x = Math.max(4, Math.round((stage.stageWidth - 600) / 2));
        panelEl.y = Math.max(8, Math.round((stage.stageHeight - 980) / 2));
        stage.addChild(panelEl);
        [egret.TouchEvent.TOUCH_BEGIN, egret.TouchEvent.TOUCH_MOVE,
         egret.TouchEvent.TOUCH_END, egret.TouchEvent.TOUCH_TAP]
            .forEach(function(type) {
                panelEl.addEventListener(type, function(event) {
                    event.stopPropagation();
                }, null);
            });
    }
    function fishList() {
        var fishing = game().FishingModel;
        return (
            fishing.info &&
            fishing.info.fish &&
            fishing.info.fish.fishList ||
            []
        ).filter(function (fish) {
            return fish && Number.isFinite(Number(fish.uid));
        });
    }

    function dispatchFishing() {
        [356, 357, 433, 434].forEach(function (event) {
            try {
                game().MessageCenter.dispatch(event);
            } catch (_) {}
        });
    }

    function baitStock(id) {
        return Number(game().OpenBoxModel.getItemCountById(id)) || 0;
    }

    function specialBaitIds() {
        var config = game().Config.KnightsFishBaitConfig || {};
        return Object.keys(config)
            .map(Number)
            .filter(function (id) {
                return id !== CONFIG.basicBaitId &&
                    baitStock(id) >= CONFIG.huntMinimumBaitStock;
            })
            .sort(function (a, b) {
                return baitStock(b) - baitStock(a);
            });
    }

    async function switchBait(id) {
        var fishing = game().FishingModel;
        var reply = await invokeRpc(function (resolve, reject) {
            fishing.fishRpc(
                10822,
                { id: id },
                resolve,
                reject
            );
        }, "切换饵料");

        if (
            !reply ||
            (reply.result !== undefined && Number(reply.result) !== 0)
        ) {
            throw new Error("切换饵料失败");
        }

        fishing.changeNowBait(id);
        game().MessageCenter.dispatch(358);
        game().MessageCenter.dispatch(430);
        log("切换饵料 " + id + "，库存 " + baitStock(id));
    }

    async function ensureBait() {
        var fishing = game().FishingModel;
        var current = Number(fishing.getNowBait()) || 0;
        var stock = current > 0 ? baitStock(current) : 0;

        if (
            current > 0 &&
            current !== CONFIG.basicBaitId &&
            stock > 0
        ) {
            return;
        }

        var candidates = specialBaitIds();
        if (candidates.length) {
            await switchBait(candidates[0]);
        } else if (
            current !== CONFIG.basicBaitId &&
            baitStock(CONFIG.basicBaitId) > 0
        ) {
            await switchBait(CONFIG.basicBaitId);
        }
    }

    async function fishSell(token, uids) {
        var fishing = game().FishingModel;
        var valid = uids.map(Number).filter(function (uid) {
            return Number.isFinite(uid) && uid > 0;
        });
        if (!valid.length) return;

        var notReadyCount = 0;

        for (;;) {
            ensureRunning(token);
            var reply = await invokeRpc(function (resolve, reject) {
                fishing.fishRpc(
                    10810,
                    { type: 0, sells: valid },
                    resolve,
                    reject
                );
            }, "出售猎物");

            if (isHuntNotReady(reply)) {
                notReadyCount++;
                if (notReadyCount > 10) {
                    throw new Error("猎物结算尚未就绪");
                }
                await sleep(retryAfter(reply) || 1000);
                continue;
            }

            if (
                !reply ||
                (reply.result !== undefined && Number(reply.result) !== 0)
            ) {
                throw new Error("出售猎物失败");
            }

            if (reply.slots) fishing.info.slots = reply.slots;
            if (reply.fish) fishing.info.fish = reply.fish;
            else fishing.removeFishByUids(valid);

            if (reply.orders) fishing.dailyOrders = reply.orders;
            else if (reply.updateOrderMap) {
                fishing.FishDealReceviedOrders(reply.updateOrderMap);
            }
            if (reply.activityOrders) {
                fishing.activityOrders = reply.activityOrders;
            } else if (reply.updateActivityOrderMap) {
                fishing.FishDealActivityReceviedOrders(
                    reply.updateActivityOrderMap
                );
            }

            dispatchFishing();
            closeRewardPanels();
            return valid.length;
        }
    }

    async function runHunt(token) {
        var fishing = game().FishingModel;
        var noCatch = 0;

        if (!fishing.info) {
            throw new Error("请先进入捕猎页面");
        }

        while (isRunning(token)) {
            await maybeBuyAutoGift("hunt", token);
            await ensureBait();
            ensureRunning(token);

            try {
                var leftover = fishList();
                if (leftover && leftover.length > 0) {
                    log("先出售残留猎物 " + leftover.length + " 条");
                    await fishSell(token, leftover.map(function (f) { return f.uid; }));
                    await sleep(500);
                    ensureRunning(token);
                }
            } catch (leftErr) { log("清理残留失败: " + leftErr.message); }

            var energy = Number(
                game().OpenBoxModel.getItemCountById(12300000)
            ) || 0;
            var energyCost = Number(
                game().Config.KnightsSettingConfig.FishCostEnergy
            ) || 1;
            if (energy < energyCost) {
                throw new Error("捕猎体力不足(当前" + energy + ")");
            }
            try {
                var curBait = fishing.getNowBait ? Number(fishing.getNowBait()) : -1;
                log("捕猎诊断 饵料=" + curBait + " 库存=" + (curBait > 0 ? baitStock(curBait) : 0) + " 体力=" + energy + " 待处理=" + fishList().length);
            } catch (diagErr) {}

            var autoMulti = 1;
            try {
                var afm = fishing.atuoFishingModel;
                if (afm && typeof afm.getOpenMuti === "function") autoMulti = Number(afm.getOpenMuti()) || 1;
            } catch (e) {}
            log("捕猎倍数: " + autoMulti);
            var result = await invokeRpc(function (resolve, reject) {
                fishing.fishRpc(
                    10811,
                    { count: autoMulti },
                    resolve,
                    reject
                );
            }, "捕猎");

            if (!result) throw new Error("捕猎无返回");

            if (Number(result.result) !== 0) {
                var emptyCatch =
                    Number(result.count) === 0 &&
                    Number(result.costEnergy) === 0 &&
                    result.data &&
                    Array.isArray(result.data.fishList) &&
                    result.data.fishList.length === 0;

                if (!emptyCatch) {
                    throw new Error("捕猎失败:" + (result.error || result.err || result.result));
                }

                noCatch++;
                log("空捕 " + noCatch + "/" +
                    CONFIG.maxConsecutiveNoCatch);

                if (noCatch >= CONFIG.maxConsecutiveNoCatch) {
                    throw new Error("连续空捕次数过多");
                }

                await sleep(CONFIG.noCatchRetryDelayMs);
                continue;
            }

            noCatch = 0;
            if (result.slots) fishing.info.slots = result.slots;
            if (result.data) fishing.info.fish = result.data;
            dispatchFishing();

            var caught = fishList();
            var caughtCount = caught.length;

            if (caughtCount > 0) {
                await sleep(CONFIG.huntReadyWaitMs);
                await fishSell(
                    token,
                    caught.map(function (fish) {
                        return fish.uid;
                    })
                );
            }

            state.runCount++;
            log("捕猎 " + state.runCount + " 次，出售 " + caughtCount + " 条");
            await sleep(CONFIG.huntGapMs);
        }
    }

    // ---------- 魔兽合成 ----------
    var petComposeTarget = 8;

    function petProtected(model, pet, table) {
        if (!pet || pet.uid <= 0) return true;
        if (pet.inBag) return true;
        if (pet.slot != null && pet.slot < 0) return true;
        if (pet.lock) return true;
        if (Number(pet.star) > 0) return true;
        if (model.petSlot && model.petSlot.uid === pet.uid) return true;
        try {
            if (model.checkIsAssist && model.checkIsAssist(pet.uid)) return true;
        } catch (e) {}
        return false;
    }

    var petEggId = 0;
    var petAutoEgg = false;
    var petFeedUid = 0;

    function feedTargetLabel() {
        try {
            var g = game();
            if (!petFeedUid) return "自动";
            var model = g && g.PetModel;
            var p = model && model.getPetByUid ? model.getPetByUid(petFeedUid) : null;
            if (!p) return "自动";
            var tb = g.Config && g.Config.KnightsWarcraftConfig;
            var c = tb && tb[p.id];
            var nm2 = "";
            try {
                if (c && c.name != null) {
                    nm2 = (win.OpenBoxUtil && win.OpenBoxUtil.ConvertLanguageToText) ? win.OpenBoxUtil.ConvertLanguageToText(c.name) : String(c.name);
                }
            } catch (ne) {}
            if (!nm2) nm2 = "魔兽" + p.id;
            return nm2 + " Lv" + (p.lv || 0);
        } catch (e) { return "自动"; }
    }

    function pickFeedTarget() {
        try {
            var g = game();
            var model = g && g.PetModel;
            var cfg = g && g.Config;
            if (!model || !cfg) return;
            var tb = cfg.KnightsWarcraftConfig, qt = cfg.KnightsWarcraftQualityConfig;
            var pets = model.petList || [];
            var candidates = [];
            for (var i = 0; i < pets.length; i++) {
                var p = pets[i];
                if (!p || p.uid <= 0 || p.inBag) continue;
                var c = tb && tb[p.id];
                if (!c || c.type !== 1) continue;
                var q = qt && qt[c.quality];
                if (!q) continue;
                if (Number(p.lv || 0) >= Number(q.gradeLimit || 0)) continue;
                candidates.push(p.uid);
            }
            if (!candidates.length) { petFeedUid = 0; return; }
            var idx = candidates.indexOf(petFeedUid);
            petFeedUid = candidates[(idx + 1) % candidates.length];
        } catch (e) {}
    }

    function petQualityLabel(q) {
        try {
            if (win.OpenBoxUtil && typeof win.OpenBoxUtil.getQualityName === "function") {
                var n = win.OpenBoxUtil.getQualityName(q);
                if (n) return n;
            }
        } catch (e) {}
        return "品质" + q;
    }

    function petEggLabel() {
        try {
            var g = game();
            var eggs = g && g.Config && g.Config.KnightsWarcraftEggConfig;
            if (!petEggId || !eggs || !eggs[petEggId]) return "未选";
            var stock = (g.OpenBoxModel && g.OpenBoxModel.getItemCountById) ? (g.OpenBoxModel.getItemCountById(petEggId) || 0) : 0;
            var nm = "";
            try {
                var itemCfg = g.Config.KnightsItemConfig && g.Config.KnightsItemConfig[petEggId];
                if (itemCfg && itemCfg.name != null) {
                    nm = (win.OpenBoxUtil && win.OpenBoxUtil.ConvertLanguageToText) ? win.OpenBoxUtil.ConvertLanguageToText(itemCfg.name) : String(itemCfg.name);
                }
            } catch (nameErr) {}
            if (!nm) nm = eggs[petEggId].name || ("蛋" + petEggId);
            return nm + "(" + stock + ")";
        } catch (e) { return "未选"; }
    }

    function cyclePetEgg() {
        var g = game();
        if (!g) return;
        var eggs = g.Config && g.Config.KnightsWarcraftEggConfig;
        if (!eggs) return;
        var ids = Object.keys(eggs).map(Number);
        if (!ids.length) return;
        var start = ids.indexOf(petEggId);
        for (var i = 1; i <= ids.length; i++) {
            var id = ids[(start + i) % ids.length];
            if ((g.OpenBoxModel.getItemCountById(id) || 0) > 0) { petEggId = id; return; }
        }
        petEggId = ids[0];
    }

    function findSameIdPair(model, cfg, targetQuality) {
        try {
            var tb = cfg.KnightsWarcraftConfig, qt = cfg.KnightsWarcraftQualityConfig;
            var pets = (model.petList || []).filter(function (p) {
                if (!p || p.uid <= 0 || p.inBag) return false;
                if (p.slot != null && p.slot < 0) return false;
                if (p.lock) return false;
                var c = tb && tb[p.id];
                return c && c.type === 1 && c.star === 0 && c.quality < targetQuality;
            });
            pets.sort(function (a, b) { return (tb[a.id].quality - tb[b.id].quality) || ((a.slot || 0) - (b.slot || 0)); });
            for (var i = 0; i < pets.length; i++) {
                for (var j = i + 1; j < pets.length; j++) {
                    if (pets[i].id !== pets[j].id) continue;
                    try {
                        if (model.checkCompOrUpgrade(pets[i].uid, pets[j].uid) === 6) return [pets[i], pets[j]];
                    } catch (e) {}
                }
            }
        } catch (err) {}
        return null;
    }

    function sendWarcraft(model, action) {
        return new Promise(function (resolve, reject) {
            var orig = model.Rpc, done = false, timer = null;
            function restore() { try { model.Rpc = orig; } catch (e) {} }
            timer = setTimeout(function () {
                if (done) return; done = true; restore();
                reject(new Error("魔兽操作超时"));
            }, 12000);
            model.Rpc = function (tag, data, cb) {
                var expected = action.kind === "hatch" ? 11400 : 11401;
                if (tag !== expected) return orig.apply(this, arguments);
                return orig.call(this, tag, data, function (reply) {
                    if (done) return;
                    done = true; clearTimeout(timer); restore();
                    resolve(reply);
                });
            };
            try {
                if (action.kind === "hatch") model.sendWarcraftSummonRequest(action.eggId);
                else model.sendWarcraftCompRequest(action.uid, action.materialUid, action.kind === "compose");
            } catch (e) {
                if (done) return;
                done = true; clearTimeout(timer); restore();
                reject(e);
            }
        });
    }

    async function runPetCompose(token) {
        var g = game();
        var model = g.PetModel;
        var cfg = g.Config;
        var api = win.PetAutoCompose;
        if (!model || !cfg || !model.petList) throw new Error("魔兽数据未就绪，请先打开魔兽界面");
        if (!api || typeof api.nextAction !== "function") throw new Error("内置助手未就绪");
        if (petAutoEgg && !petEggId) { try { cyclePetEgg(); } catch (eggErr) {} }
        var inventory = function (id) { return g.OpenBoxModel.getItemCountById(id); };
        var opt = { targetQuality: Math.min(petComposeTarget, 8), feedUid: petFeedUid || 0, refineUid: 0, eggId: petAutoEgg ? (petEggId || 0) : 0 };
        log("魔兽养成开始，目标 " + petQualityLabel(petComposeTarget) + "，开蛋 " + (petAutoEgg ? "开" : "关") + "，喂养 " + (petFeedUid ? "开" : "关"));
        var roundCount = 0, eggCount = 0, failCount = 0;
        while (isRunning(token)) {
            var action = null;
            try { action = api.nextAction(model, cfg, inventory, opt); } catch (e) { log("判定异常:" + e.message); break; }
            if (!action) { log("等待魔兽数据"); await sleep(600); continue; }
            if (action.stop) { log(action.stop); break; }
            if (action.wait) { log(action.wait); break; }
            if (action.kind !== "compose" && action.kind !== "feed" && action.kind !== "hatch") break;

            var isCrossSpecies = false;
            if (action.kind === "compose") {
                try {
                    var pa0 = model.getPetByUid(action.uid), pb0 = model.getPetByUid(action.materialUid);
                    if (pa0 && pb0 && pa0.id !== pb0.id) isCrossSpecies = true;
                    if (pa0 && pb0 && pa0.id !== pb0.id) {
                        var same = findSameIdPair(model, cfg, Math.min(petComposeTarget, 8));
                        if (same) {
                            log("改用同种合成: " + same[0].id + " + " + same[1].id);
                            action = { kind: "compose", uid: same[0].uid, materialUid: same[1].uid };
                        } else {
                            log("仅有异种配方，尝试异种合成");
                        }
                    }
                } catch (sameErr) {}
            }


            var isHatch = action.kind === "hatch";
            var payload, tag, label;
            if (isHatch) {
                tag = 11400; payload = { itemId: action.eggId }; label = "开蛋";
            } else {
                if (!model.getPetByUid || !model.getPetByUid(action.uid) || !model.getPetByUid(action.materialUid)) {
                    log("魔兽数据已变化，重新判定"); action = null; await sleep(400); continue;
                }
                tag = 11401; payload = { uid: action.uid, materialUid: action.materialUid };
                label = action.kind === "compose" ? "合成" : "喂养";

            }
            var reply = null;
            try {
                reply = await new Promise(function (resolve, reject) {
                    var settled = false;
                    var timer = setTimeout(function () { if (!settled) { settled = true; reject(new Error("响应超时")); } }, 12000);
                    try {
                        if (api && typeof api.request === "function") {
                            api.request(model, action, function (err, r) {
                                if (settled) return;
                                settled = true; clearTimeout(timer);
                                if (err) reject(err); else resolve(r);
                            });
                        } else {
                            model.Rpc(tag, payload, function (r) {
                                if (settled) return;
                                settled = true; clearTimeout(timer); resolve(r);
                            }, reject);
                        }
                    } catch (e) {
                        if (!settled) { settled = true; clearTimeout(timer); reject(e); }
                    }
                });
            } catch (rpErr) { log(label + "异常:" + rpErr.message); break; }

            if (isHatch) {
                if (!reply || reply.error) { log("开蛋失败:" + (reply && (reply.error || reply.result))); break; }
                eggCount++;
                if (eggCount % 5 === 0) log("已开蛋 " + eggCount + " 次");
            } else {
                if (!reply || !reply.warcraft) {
                    if (isCrossSpecies) { log("异种合成被服务端拒绝，跳过"); break; }
                    failCount++;
                    if (failCount >= 3) { log(label + "连续被拒绝:" + (reply && reply.result)); break; }
                    // 静默重试，不刷屏
                    await sleep(400);
                    continue;
                }
                failCount = 0;
                roundCount++;
                if (roundCount % 10 === 0) log("魔兽" + label + "已 " + roundCount + " 次");
            }
            await sleep(90);
            if (roundCount + eggCount >= 800) break;
        }
        log("魔兽养成结束：合成/喂养 " + roundCount + " 次，开蛋 " + eggCount + " 次");
    }
    // ---------- 宝石功能 ----------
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
            if (!reply || reply.error || reply.result) {
                log("购买失败:" + (reply && (reply.error || reply.result)) + "，已买 " + purchased);
                break;
            }
            purchased += batch;
            log("已购买 " + purchased + "/" + count + "（本次" + batch + "）");
            await sleep(90);
        }
        log("购买结束，共 " + purchased + " 个，等待到账后合成6级");
        await sleep(900);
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
        for (var level = 7; level <= gemTargetLevel; level++) {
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
                var reply = await invokeRpc(function (resolve, reject) {
                    g.JewelModel.Rpc(10015, { id: targetId }, resolve, reject);
                }, level + "级合成");
                if (!reply || reply.result) {
                    log(level + "级合成失败:" + (reply && (reply.error || reply.result)));
                    return;
                }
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
function makeButton(parent, text, y, handler, color) {
        var group = new egret.Sprite();
        group.x = 20;
        group.y = y;
        group.width = 380;
        group.height = 50;
        group.touchEnabled = true;
        group.touchChildren = true;

        var bg = new egret.Shape();
        bg.graphics.beginFill(color || 0x2b2119, 0.96);
        bg.graphics.lineStyle(1, 0xc8a35a);
        bg.graphics.drawRoundRect(0, 0, 380, 50, 8, 8);
        bg.graphics.endFill();
        bg.touchEnabled = true;
        group.addChild(bg);

        var label = new egret.TextField();
        label.text = text;
        label.width = 380;
        label.height = 50;
        label.size = 18;
        label.bold = true;
        label.textColor = 0xffe3a0;
        label.textAlign = egret.HorizontalAlign.CENTER;
        label.verticalAlign = egret.VerticalAlign.MIDDLE;
        label.touchEnabled = false;
        group.addChild(label);

        bg.addEventListener(
            egret.TouchEvent.TOUCH_TAP,
            handler,
            bg
        );

        parent.addChild(group);
        return { group: group, label: label };
    }

    function openGiftPanel() {
        if (isWebVersion()) {
            removeWebGiftPanel();
            return;
        }
        var g = game();
        var doc = win.document;
        if (!g || !doc || !doc.body) {
            log("礼包面板打开失败：游戏未加载");
            return;
        }
        if (doc.getElementById("jq_gift_panel")) {
            doc.getElementById("jq_gift_panel").style.display = "block";
            return;
        }

        var cfg = g.Config || {};
        var util = win.OpenBoxUtil;
        var shopNames = {
            41: "每日礼包", 42: "战魂礼包", 43: "群雄礼包",
            44: "魂卡礼包", 45: "战宠礼包", 46: "魔兽礼包",
            47: "秘宝礼包", 48: "套装礼包", 49: "幻铠礼包"
        };
        var giftRows = [];
        var running = false;
        var stopped = false;

        function text(id) {
            try { return util.ConvertLanguageToText(id); }
            catch (e) { return id == null ? "" : String(id); }
        }
        function itemName(id) {
            var item = cfg.KnightsItemConfig && cfg.KnightsItemConfig[id];
            return item ? text(item.name) : ("道具" + id);
        }
        function boughtCount(id, payId) {
            var model = g.OpenBoxModel;
            var a = 0, b = 0;
            try { a = Number(model.getBuyItemCount(id)) || 0; } catch (e) {}
            try { b = payId ? Number(model.getBuyItemCount(payId)) || 0 : 0; } catch (e) {}
            return Math.max(a, b);
        }
        function scanGifts() {
            var superDay = 0;
            try { superDay = Number(g.OpenBoxModel.getMonthCardSuperDay()) || 0; } catch (e) {}
            return collectGiftCatalog().map(function (row) {
                row.canClaimFree = !row.isPaid && row.costCount <= 0 && superDay > 0;
                row.bought = Math.max(0, Number(row.limit) - Number(row.remaining));
                return row;
            });
        }

        var box = doc.createElement("div");
        box.id = "jq_gift_panel";
        box.style.cssText =
            "position:fixed;right:8px;top:24px;width:min(560px,calc(100vw - 16px));" +
            "max-height:92vh;overflow:auto;z-index:2147483600;box-sizing:border-box;" +
            "padding:12px;border:2px solid #d7b46a;border-radius:10px;" +
            "background:rgba(18,27,18,.99);color:#e6e0cf;font:13px/1.4 sans-serif;" +
            "box-shadow:0 8px 34px #000b;touch-action:manipulation;";
        box.innerHTML =
            "<div style='display:flex;justify-content:space-between;align-items:center'>" +
                "<div><div style='color:#ffe6a8;font-size:19px;font-weight:bold'>礼包清单与批量购买</div>" +
                "<div style='color:#9b9f91;font-size:11px'>所有礼包按类型列出；支付类仍需逐笔完成支付确认</div></div>" +
                "<button id='jq_gift_close' style='padding:7px 12px'>关闭</button></div>" +
            "<div id='jq_gift_status' style='margin:8px 0;padding:7px;border:1px solid #354231;border-radius:6px;background:#1e281d;color:#9fd8ff'>正在读取礼包...</div>" +
            "<div style='display:flex;gap:6px;margin:7px 0'>" +
                "<button id='jq_gift_all' style='flex:1;padding:7px'>全选可购买</button>" +
                "<button id='jq_gift_none' style='flex:1;padding:7px'>全不选</button>" +
                "<button id='jq_gift_refresh' style='flex:1;padding:7px'>刷新</button></div>" +
            "<div id='jq_gift_list' style='max-height:60vh;overflow:auto'></div>" +
            "<button id='jq_gift_buy' style='display:block;width:100%;margin-top:9px;padding:10px;border:1px solid #c8a35a;border-radius:7px;background:#60451f;color:#ffe3a0;font-weight:bold'>批量购买已勾选礼包</button>";
        doc.body.appendChild(box);

        var listBox = box.querySelector("#jq_gift_list");
        var status = box.querySelector("#jq_gift_status");
        function selectedRows() {
            return giftRows.filter(function(row) {
                var input = listBox.querySelector("input[data-jq-gift='" + row.id + "']");
                if (!input || !input.checked) return false;
                var qtyInput = listBox.querySelector("input[data-jq-qty='" + row.id + "']");
                var qty = Number(qtyInput && qtyInput.value) || 1;
                row.qty = Math.max(1, Math.min(row.remaining, Math.floor(qty)));
                return true;
            });
        }
        function render() {
            var html = "", category = "";
            giftRows.forEach(function(row) {
                if (row.category !== category) {
                    category = row.category;
                    html += "<div style='margin:9px 1px 4px;color:#ffd67d;font-weight:bold'>" + category + "</div>";
                }
                var disabled = row.remaining <= 0;
                html +=
                    "<label style='display:flex;align-items:center;gap:7px;padding:7px;margin:3px 0;border:1px solid #354231;border-radius:7px;background:" +
                    (disabled ? "#232720" : "#1b251a") + ";color:" + (disabled ? "#777f70" : "#e6e0cf") + "'>" +
                    "<input type='checkbox' data-jq-gift='" + row.id + "' " + (disabled ? "disabled" : "") + ">" +
                    "<div style='flex:1;min-width:0'><div style='font-weight:bold;color:" + (disabled ? "#777f70" : "#f0e8d3") + "'>" +
                    row.name + "</div><div style='font-size:10px;color:#8f9787;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" +
                    row.rewards + "</div></div><div style='width:100px;text-align:right;color:" + (row.isPaid ? "#ffbd7c" : "#a8d98d") + "'>" +
                    row.priceText + "</div><div style='width:70px;text-align:right;color:#8fb4ff'>" +
                    (disabled ? "已限购" : "剩余 " + row.remaining) + "</div><input data-jq-qty='" + row.id +
                    "' type='number' min='1' max='" + Math.max(1, row.remaining) + "' value='1' " +
                    (disabled ? "disabled" : "") + " style='width:46px;padding:3px;background:#111811;color:#e6e0cf;border:1px solid #465141;border-radius:4px'></label>";
            });
            listBox.innerHTML = html || "<div style='padding:12px;color:#9b9f91'>没有读取到礼包</div>";
            status.textContent = "共识别 " + giftRows.length + " 个礼包，其中可购买 " +
                giftRows.filter(function(row){ return row.remaining > 0; }).length + " 个";
        }
        function refresh() { giftRows = scanGifts(); render(); }
        function wait(ms) { return new Promise(function(resolve){ setTimeout(resolve, ms); }); }
        async function waitBought(row, before, timeoutMs) {
            var end = Date.now() + timeoutMs;
            while (Date.now() < end && !stopped) {
                await wait(500);
                if (boughtCount(row.id, row.payId) > before) return true;
            }
            return false;
        }
        async function buySelected() {
            if (running) return;
            var chosen = selectedRows();
            if (!chosen.length) { status.textContent = "请先勾选礼包"; return; }
            var coinRows = chosen.filter(function(row){ return !row.isPaid && row.costCount > 0; });
            var freeRows = chosen.filter(function(row){ return !row.isPaid && row.costCount <= 0 && row.canClaimFree; });
            var paidRows = chosen.filter(function(row){ return row.isPaid; });
            var skippedRows = chosen.filter(function(row){ return !row.isPaid && row.costCount <= 0 && !row.canClaimFree; });
            var paidTotal = paidRows.reduce(function(sum, row) {
                var pay = cfg.PayItemsConfig && cfg.PayItemsConfig[row.payId];
                return sum + (Number(pay && pay.cash) || 0) * row.qty / 10;
            }, 0);
            var message = "将处理 " + chosen.length + " 种礼包：\n游戏货币礼包 " +
                coinRows.length + " 种\n可一键领取礼包 " + freeRows.length + " 种\n付费礼包 " +
                paidRows.length + " 种，合计约 ¥" + paidTotal.toFixed(2) + "\n需广告/特殊条件礼包 " +
                skippedRows.length + " 种（跳过）\n\n付费礼包仍需逐笔完成游戏支付确认。确定开始吗？";
            if (typeof win.confirm !== "function" || !win.confirm(message)) return;

            running = true;
            stopped = false;
            var processed = 0;
            try {
                var batchRows = coinRows.concat(freeRows);
                if (batchRows.length) {
                    status.textContent = "正在提交 " + batchRows.length + " 种礼包...";
                    if (g.OpenBoxModel && typeof g.OpenBoxModel.sendBuyItemsRequest === "function") {
                        g.OpenBoxModel.sendBuyItemsRequest(
                            batchRows.map(function(row){ return row.id; }),
                            batchRows.map(function(row){ return row.qty; })
                        );
                    } else {
                        for (var ci = 0; ci < batchRows.length; ci++) {
                            g.OpenBoxModel.sendBuyItem(batchRows[ci].id, batchRows[ci].qty);
                            await wait(700);
                        }
                    }
                    await wait(1600);
                    processed += batchRows.length;
                }
                for (var pi = 0; pi < paidRows.length; pi++) {
                    var row = paidRows[pi];
                    var recharge = g.RechargeModel;
                    if (!recharge || typeof recharge.sendRecharge !== "function") {
                        status.textContent = "无法调用付费接口，未购买：" + row.name;
                        break;
                    }
                    var before = boughtCount(row.id, row.payId);
                    status.textContent = "付费礼包 " + (pi + 1) + "/" + paidRows.length +
                        "：" + row.name + " ×" + row.qty + "，请在支付窗口确认";
                    recharge.sendRecharge(row.payId, row.qty);
                    var ok = await waitBought(row, before, 60000);
                    if (!ok) {
                        status.textContent = stopped ? "批量购买已停止" : "未检测到支付完成，已暂停：" + row.name;
                        refresh();
                        return;
                    }
                    processed++;
                    refresh();
                }
                refresh();
                status.textContent = "批量处理完成：已处理 " + processed + " 种礼包" +
                    (skippedRows.length ? "，跳过 " + skippedRows.length + " 个需广告/特殊条件礼包" : "");
            } catch (e) {
                status.textContent = "批量购买出错：" + (e && e.message || e);
            } finally {
                running = false;
            }
        }

        box.querySelector("#jq_gift_close").onclick = function() { stopped = true; box.style.display = "none"; };
        box.querySelector("#jq_gift_refresh").onclick = function() { if (!running) refresh(); };
        box.querySelector("#jq_gift_all").onclick = function() {
            Array.prototype.forEach.call(listBox.querySelectorAll("input[data-jq-gift]"), function(input) {
                if (!input.disabled) input.checked = true;
            });
            status.textContent = "已选择 " + selectedRows().length + " 种礼包";
        };
        box.querySelector("#jq_gift_none").onclick = function() {
            Array.prototype.forEach.call(listBox.querySelectorAll("input[data-jq-gift]"), function(input) {
                input.checked = false;
            });
            status.textContent = "已取消全部选择";
        };
        box.querySelector("#jq_gift_buy").onclick = function() { buySelected(); };
        refresh();
    }

    function showGiftPanel() {
        if (!stage) return;
        if (giftPanel) {
            giftPanel.visible = true;
            try { stage.addChild(giftPanel); } catch (_) {}
            giftCatalog = collectGiftCatalog();
            giftPage = 0;
            renderGiftPage();
            return;
        }

        var panelW = 470, panelH = 690, pageSize = 7;
        giftPanel = new egret.Sprite();
        giftPanel.width = panelW;
        giftPanel.height = panelH;
        giftPanel.touchEnabled = true;

        var bg = new egret.Shape();
        bg.graphics.beginFill(0x151d16, 0.99);
        bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, panelW, panelH, 12, 12);
        bg.graphics.endFill();
        bg.touchEnabled = true;
        giftPanel.addChild(bg);

        var title = new egret.TextField();
        title.text = "全部礼包 · 多选购买";
        title.x = 18; title.y = 10; title.width = 370; title.height = 28;
        title.size = 19; title.bold = true; title.textColor = 0xffe6a8;
        giftPanel.addChild(title);

        var hint = new egret.TextField();
        hint.text = "扫描商店、活动礼包与捕猎/秘境礼包；付费项目仍需支付确认";
        hint.x = 18; hint.y = 39; hint.width = 430; hint.height = 22;
        hint.size = 11; hint.textColor = 0x9b9f91;
        giftPanel.addChild(hint);

        soulBtn(giftPanel, "关闭", 394, 8, 58, 30, function () {
            giftRunning = false;
            giftPanel.visible = false;
        }, 0x6d3028);

        giftStatusLabel = new egret.TextField();
        giftStatusLabel.x = 18; giftStatusLabel.y = 68; giftStatusLabel.width = 434; giftStatusLabel.height = 42;
        giftStatusLabel.size = 12; giftStatusLabel.lineSpacing = 2; giftStatusLabel.wordWrap = true;
        giftStatusLabel.textColor = 0x9fd8ff; giftStatusLabel.text = "正在扫描礼包...";
        giftPanel.addChild(giftStatusLabel);

        giftRowsLayer = new egret.Sprite();
        giftRowsLayer.x = 0; giftRowsLayer.y = 114; giftRowsLayer.width = panelW; giftRowsLayer.height = 400;
        giftPanel.addChild(giftRowsLayer);

        soulBtn(giftPanel, "上一页", 18, 526, 74, 34, function () {
            if (giftPage > 0) { giftPage--; renderGiftPage(); }
        });
        soulBtn(giftPanel, "下一页", 152, 526, 74, 34, function () {
            var filtered = filteredGiftRows();
            var pages = Math.max(1, Math.ceil(filtered.length / pageSize));
            if (giftPage + 1 < pages) { giftPage++; renderGiftPage(); }
        });
        giftPageLabel = new egret.TextField();
        giftPageLabel.x = 94; giftPageLabel.y = 526; giftPageLabel.width = 54; giftPageLabel.height = 34;
        giftPageLabel.size = 12; giftPageLabel.textColor = 0xe6e0cf;
        giftPageLabel.textAlign = egret.HorizontalAlign.CENTER; giftPageLabel.verticalAlign = egret.VerticalAlign.MIDDLE;
        giftPanel.addChild(giftPageLabel);
        soulBtn(giftPanel, "全选本页", 230, 526, 82, 34, function () {
            var start = giftPage * pageSize;
            filteredGiftRows().slice(start, start + pageSize).forEach(function (row) {
                if (row.remaining > 0) giftSelected[row.id] = true;
            });
            renderGiftPage();
        });
        var categoryBtn = soulBtn(giftPanel, "分类：全部", 316, 526, 136, 34, function () {
            var cats = giftCategoryNames();
            var idx = cats.indexOf(giftCategoryFilter);
            giftCategoryFilter = cats[(idx + 1) % cats.length];
            giftPage = 0;
            categoryBtn.label.text = "分类：" + giftCategoryFilter;
            renderGiftPage();
        });

        soulBtn(giftPanel, "购买已选礼包", 18, 574, 434, 42, buySelectedGifts, 0x2f6d2f);
        soulBtn(giftPanel, "全部停止", 18, 626, 212, 38, stopAll, 0x7a2a2a);
        soulBtn(giftPanel, "关闭面板", 240, 626, 212, 38, function () {
            giftRunning = false;
            giftPanel.visible = false;
        });

        function giftRowView(row, index) {
            var item = new egret.Sprite();
            item.x = 18; item.y = index * 53; item.width = 434; item.height = 48;
            item.touchEnabled = true;
            var selected = !!giftSelected[row.id];
            var disabled = row.remaining <= 0;
            var rowBg = new egret.Shape();
            rowBg.graphics.beginFill(disabled ? 0x232720 : (selected ? 0x29402b : 0x1f281d), 0.98);
            rowBg.graphics.lineStyle(1, disabled ? 0x545c50 : (selected ? 0xa8cf7a : 0x465141));
            rowBg.graphics.drawRoundRect(0, 0, 434, 48, 7, 7);
            rowBg.graphics.endFill();
            rowBg.touchEnabled = true;
            item.addChild(rowBg);

            var check = new egret.Shape();
            check.graphics.beginFill(selected ? 0x78a859 : 0x333a30, 1);
            check.graphics.lineStyle(1, selected ? 0xe1f4bd : 0x75806c);
            check.graphics.drawRoundRect(9, 15, 18, 18, 4, 4);
            check.graphics.endFill();
            check.touchEnabled = false;
            item.addChild(check);

            var category = new egret.TextField();
            category.text = row.category;
            category.x = 36; category.y = 4; category.width = 98; category.height = 19;
            category.size = 10; category.textColor = 0xffd67d;
            category.touchEnabled = false;
            item.addChild(category);

            var name = new egret.TextField();
            name.text = row.name;
            name.x = 36; name.y = 23; name.width = 210; name.height = 20;
            name.size = 12; name.bold = true; name.textColor = disabled ? 0x777f70 : 0xf1ead8;
            name.touchEnabled = false;
            item.addChild(name);

            var price = new egret.TextField();
            price.text = row.priceText;
            price.x = 250; price.y = 4; price.width = 105; price.height = 18;
            price.size = 10; price.textAlign = egret.HorizontalAlign.RIGHT;
            price.textColor = row.isPaid ? 0xffbd7c : 0xa8d98d;
            price.touchEnabled = false;
            item.addChild(price);

            var limit = new egret.TextField();
            limit.text = disabled ? "已限购" : ("剩余" + row.remaining);
            limit.x = 360; limit.y = 4; limit.width = 63; limit.height = 18;
            limit.size = 10; limit.textAlign = egret.HorizontalAlign.RIGHT;
            limit.textColor = disabled ? 0x777f70 : 0x8fb4ff;
            limit.touchEnabled = false;
            item.addChild(limit);

            var reward = new egret.TextField();
            reward.text = row.rewards || ("礼包ID " + row.id);
            reward.x = 250; reward.y = 23; reward.width = 173; reward.height = 20;
            reward.size = 9; reward.textAlign = egret.HorizontalAlign.RIGHT;
            reward.textColor = 0x8f9787;
            reward.touchEnabled = false;
            item.addChild(reward);

            rowBg.addEventListener(egret.TouchEvent.TOUCH_TAP, function (event) {
                if (event && event.stopPropagation) event.stopPropagation();
                if (disabled || giftRunning) return;
                giftSelected[row.id] = !giftSelected[row.id];
                renderGiftPage();
            }, rowBg);
            return item;
        }

        function filteredGiftRows() {
            return giftCatalog.filter(function (row) {
                return giftCategoryFilter === "全部" || row.category === giftCategoryFilter;
            });
        }

        function giftCategoryNames() {
            var seen = {}, categories = ["全部"];
            for (var i = 0; i < giftCatalog.length; i++) {
                if (!seen[giftCatalog[i].category]) {
                    seen[giftCatalog[i].category] = true;
                    categories.push(giftCatalog[i].category);
                }
            }
            return categories;
        }

        function renderGiftPage() {
            if (!giftRowsLayer) return;
            while (giftRowsLayer.numChildren) giftRowsLayer.removeChildAt(0);
            if (!giftCatalog.length) giftCatalog = collectGiftCatalog();
            var filtered = filteredGiftRows();
            var pages = Math.max(1, Math.ceil(filtered.length / pageSize));
            if (giftPage >= pages) giftPage = pages - 1;
            var start = giftPage * pageSize;
            var rows = filtered.slice(start, start + pageSize);
            for (var i = 0; i < rows.length; i++) giftRowsLayer.addChild(giftRowView(rows[i], i));
            if (!rows.length) {
                var empty = new egret.TextField();
                empty.text = "没有扫描到礼包配置";
                empty.x = 18; empty.y = 24; empty.width = 434; empty.height = 30;
                empty.size = 14; empty.textColor = 0x9b9f91;
                empty.textAlign = egret.HorizontalAlign.CENTER;
                giftRowsLayer.addChild(empty);
            }
            var selected = giftCatalog.filter(function (row) { return giftSelected[row.id] && row.remaining > 0; }).length;
            giftPageLabel.text = (giftPage + 1) + "/" + pages;
            giftStatusLabel.text = "共扫描 " + giftCatalog.length + " 个礼包，当前分类 " +
                giftCategoryFilter + "（" + filtered.length + "），已选 " + selected +
                " 个\n购买会调用游戏原有购买接口，付费礼包需要自行确认";
        }

        async function buySelectedGifts() {
            if (giftRunning) return;
            var chosen = giftCatalog.filter(function (row) {
                return giftSelected[row.id] && row.remaining > 0;
            });
            if (!chosen.length) {
                giftStatusLabel.text = "请先勾选要购买的礼包";
                return;
            }
            var paidTotal = chosen.reduce(function (sum, row) {
                return sum + (row.isPaid ? Number(row.cash) / 10 : 0);
            }, 0);
            var message = "将购买 " + chosen.length + " 个礼包。\n" +
                "游戏货币/免费礼包 " + chosen.filter(function (row) { return !row.isPaid; }).length +
                " 个\n付费礼包 " + chosen.filter(function (row) { return row.isPaid; }).length +
                " 个，合计约 ¥" + paidTotal.toFixed(2) + "\n\n确定开始吗？";
            if (typeof win.confirm === "function" && !win.confirm(message)) return;
            giftRunning = true;
            var done = 0;
            try {
                for (var i = 0; i < chosen.length; i++) {
                    var row = chosen[i];
                    if (row.isPaid) {
                        var recharge = game().RechargeModel;
                        if (!recharge || typeof recharge.sendRecharge !== "function") {
                            throw new Error("付费接口未就绪：" + row.name);
                        }
                        giftStatusLabel.text = "打开支付确认：" + row.name + "，支付后继续勾选购买";
                        recharge.sendRecharge(row.payId, 1);
                        break;
                    }
                    giftStatusLabel.text = "正在购买 " + row.name + "（" + (i + 1) + "/" + chosen.length + "）";
                    var accepted = gCallBuyGoods(row.id, 1);
                    if (accepted === false) throw new Error("资源不足或礼包未开放：" + row.name);
                    done++;
                    giftSelected[row.id] = false;
                    await sleep(500);
                }
                giftCatalog = collectGiftCatalog();
                giftStatusLabel.text = "已处理 " + done + " 个礼包";
            } catch (error) {
                giftStatusLabel.text = "购买停止：" + errorText(error);
            } finally {
                giftRunning = false;
                renderGiftPage();
            }
        }

        giftCatalog = collectGiftCatalog();
        giftPanel.x = Math.max(8, (stage.stageWidth - panelW) / 2);
        giftPanel.y = Math.max(8, (stage.stageHeight - panelH) / 2);
        giftPanel.visible = false;
        stage.addChild(giftPanel);
        var giftDragging = false, giftDragX = 0, giftDragY = 0;
        giftPanel.addEventListener(egret.TouchEvent.TOUCH_BEGIN, function (event) {
            if (event.stageY - giftPanel.y < 48) {
                giftDragging = true;
                giftDragX = event.stageX - giftPanel.x;
                giftDragY = event.stageY - giftPanel.y;
            }
        }, giftPanel);
        giftPanel.addEventListener(egret.TouchEvent.TOUCH_MOVE, function (event) {
            if (!giftDragging) return;
            giftPanel.x = Math.max(0, Math.min(stage.stageWidth - giftPanel.width, event.stageX - giftDragX));
            giftPanel.y = Math.max(0, Math.min(stage.stageHeight - giftPanel.height, event.stageY - giftDragY));
        }, giftPanel);
        giftPanel.addEventListener(egret.TouchEvent.TOUCH_END, function () {
            giftDragging = false;
        }, giftPanel);
        giftPanel.visible = true;
        renderGiftPage();
        log("礼包扫描完成，共 " + giftCatalog.length + " 个");
    }

    function domButton(parent, text, handler) {
        var button = win.document.createElement("button");
        button.type = "button";
        button.style.cssText =
            "display:block;width:100%;min-height:42px;margin:0 0 8px;" +
            "padding:8px 10px;border:1px solid #c8a35a;border-radius:7px;" +
            "background:#2b2119;color:#ffe3a0;font:bold 16px sans-serif;" +
            "box-sizing:border-box;";
        var label = win.document.createElement("span");
        label.textContent = text;
        button.appendChild(label);
        button.addEventListener("click", function (event) {
            if (event && event.stopPropagation) event.stopPropagation();
            handler();
        });
        parent.appendChild(button);
        return { button: button, label: label };
    }

    function setDomPanelVisible(visible) {
        panelVisible = !!visible;
        if (domPanel) {
            domPanel.style.display = panelVisible ? "block" : "none";
        }
    }

    function buildDomUI() {
        if (domRoot) return true;
        if (!win.document || !win.document.body) return false;

        domRoot = win.document.createElement("div");
        domRoot.id = "jq-automation-root";
        domRoot.style.cssText =
            "position:fixed;right:0;top:0;width:0;height:0;" +
            "z-index:2147483002;";

        var toggle = win.document.createElement("button");
        toggle.type = "button";
        toggle.style.cssText =
            "position:fixed;right:6px;top:38%;width:64px;height:64px;" +
            "border:2px solid #e9c06d;border-radius:50%;" +
            "background:rgba(111,73,24,.96);color:#fff1c2;" +
            "font:bold 14px sans-serif;z-index:2147483003;";
        domToggleLabel = win.document.createElement("span");
        domToggleLabel.textContent = "自动化";
        toggle.appendChild(domToggleLabel);
        toggle.addEventListener("click", function (event) {
            if (event && event.stopPropagation) event.stopPropagation();
            setDomPanelVisible(!panelVisible);
        });

        domPanel = win.document.createElement("div");
        domPanel.style.cssText =
            "display:none;position:fixed;right:6px;top:3%;width:300px;" +
            "max-width:calc(100vw - 12px);max-height:90vh;overflow-y:auto;" +
            "padding:14px;box-sizing:border-box;border:2px solid #dbbd73;" +
            "border-radius:12px;background:rgba(17,24,32,.98);" +
            "color:#d7e7ee;font:14px sans-serif;z-index:2147483004;" +
            "touch-action:manipulation;";

        var title = win.document.createElement("div");
        title.textContent = "跃动自动化助手（可多开）";
        title.style.cssText =
            "margin:0 0 10px;color:#ffe6a8;font:bold 20px sans-serif;";
        domPanel.appendChild(title);

        var hint = win.document.createElement("div");
        hint.textContent =
            "先加载对应玩法页面，再启动任务；可同时运行多个任务。";
        hint.style.cssText =
            "margin:0 0 10px;color:#aabac2;font-size:13px;";
        domPanel.appendChild(hint);

        domButton(domPanel, "捕猎 15倍", function () {
            startTask("捕猎", runHunt);
        });
        domButton(domPanel, "普通骰子十连", function () {
            startTask("普通骰子", runNormalDice);
        });
        domButton(domPanel, "黄金骰子6点", function () {
            startTask("黄金骰子", runGoldDice);
        });
        domButton(domPanel, "开始开箱", function () {
            startTask("开箱并出售", runChest);
        });
        var domChestSpeedButton = domButton(
            domPanel,
            chestSpeedButtonText(),
            function () {
                cycleChestSpeed();
                domChestSpeedButton.label.textContent =
                    chestSpeedButtonText();
                saveSettings();
                log(
                    "开箱档位：" + CONFIG.chestSpeedGear +
                    "档，实际约" +
                    chestProfile(CONFIG.chestSpeedGear).factor +
                    "x"
                );
            }
        );
        domButton(domPanel, "一键精炼", function () {
            startTask("装备均衡强化", runEquipRefine);
        });
        var domEquipRecycleButton = domButton(
            domPanel,
            equipRefineRecycleText(),
            function () {
                cycleEquipRefineRecycleMode();
                domEquipRecycleButton.label.textContent =
                    equipRefineRecycleText();
                saveSettings();
            }
        );
        var domEquipLimitButton = domButton(
            domPanel,
            equipRefineLimitText(),
            function () {
                cycleEquipRefineLimit();
                domEquipLimitButton.label.textContent =
                    equipRefineLimitText();
                saveSettings();
            }
        );
        domButton(domPanel, "神器锻造并分解", function () {
            startTask("神器锻造", runArtifact);
        });

        buyButton = domButton(
            domPanel,
            "普通自动补骰：" +
                (CONFIG.normalAutoBuyDice ? "开" : "关"),
            function () {
                CONFIG.normalAutoBuyDice =
                    !CONFIG.normalAutoBuyDice;
                buyButton.label.textContent =
                    "普通自动补骰：" +
                    (CONFIG.normalAutoBuyDice ? "开" : "关");
                saveSettings();
            }
        );

        budgetButton = domButton(
            domPanel,
            budgetButtonText(),
            cycleDiamondBudget
        );

        domButton(domPanel, "立即领取进度奖励", function () {
            startTask("领取奖励", runClaimRewards);
        });

        claimButton = domButton(
            domPanel,
            "领取进度奖励：" +
                (CONFIG.claimMilestoneRewards ? "开" : "关"),
            function () {
                CONFIG.claimMilestoneRewards =
                    !CONFIG.claimMilestoneRewards;
                claimButton.label.textContent =
                    "领取进度奖励：" +
                    (CONFIG.claimMilestoneRewards ? "开" : "关");
                saveSettings();
                if (CONFIG.claimMilestoneRewards) {
                    startTask("领取奖励", runClaimRewards);
                } else {
                    stopTask("领取奖励");
                }
            }
        );

        var stopButton = domButton(
            domPanel,
            "全部停止",
            stopAll
        );
        stopButton.button.style.borderColor = "#e58b7a";
        stopButton.button.style.color = "#ffd1c8";

        var close = domButton(
            domPanel,
            "关闭面板",
            function () {
                setDomPanelVisible(false);
            }
        );
        close.button.style.marginBottom = "10px";

        domStatus = win.document.createElement("pre");
        domStatus.textContent = "任务：未运行";
        domStatus.style.cssText =
            "margin:0;min-height:72px;white-space:pre-wrap;" +
            "word-break:break-all;color:#d7e7ee;font:13px/1.4 monospace;";
        domPanel.appendChild(domStatus);

        domRoot.appendChild(toggle);
        domRoot.appendChild(domPanel);
        win.document.body.appendChild(domRoot);
        setDomPanelVisible(false);
        console.log("[JQAutomation] DOM UI ready");
        return true;
    }

    function buildUI() {
        stage = egret.MainContext.instance.stage;
        if (!stage || root) return;

        root = new egret.Sprite();
        root.touchEnabled = false;
        root.touchChildren = true;

        toggleButton = new egret.Sprite();
        toggleButton.width = 74;
        toggleButton.height = 74;
        toggleButton.touchEnabled = true;
        toggleButton.touchChildren = true;

        var toggleBg = new egret.Shape();
        toggleBg.graphics.beginFill(0x6f4918, 0.95);
        toggleBg.graphics.lineStyle(2, 0xe9c06d);
        toggleBg.graphics.drawCircle(37, 37, 35);
        toggleBg.graphics.endFill();
        toggleBg.touchEnabled = true;
        toggleButton.addChild(toggleBg);

        toggleLabel = new egret.TextField();
        toggleLabel.text = "自动化";
        toggleLabel.width = 74;
        toggleLabel.height = 74;
        toggleLabel.size = 17;
        toggleLabel.bold = true;
        toggleLabel.textColor = 0xfff1c2;
        toggleLabel.textAlign = egret.HorizontalAlign.CENTER;
        toggleLabel.verticalAlign = egret.VerticalAlign.MIDDLE;
        toggleLabel.touchEnabled = false;
        toggleButton.addChild(toggleLabel);

        toggleBg.addEventListener(
            egret.TouchEvent.TOUCH_TAP,
            function (event) {
                if (event && event.stopPropagation) event.stopPropagation();
                if (panelVisible) {
                    panelVisible = false;
                    panel.visible = false;
                    return;
                }
                // 等当前触摸事件结束后再显示，避免同一次点击穿透到面板按钮。
                setTimeout(function () {
                    panelVisible = true;
                    panel.visible = true;
                }, 60);
            },
            toggleBg
        );
        stage.addChild(toggleButton);

        panel = new egret.Sprite();
        panel.width = 600;
        panel.height = 1120;
        panel.touchEnabled = true;

        var shade = new egret.Shape();
        shade.graphics.beginFill(0x151d16, 0.99);
        shade.graphics.lineStyle(2, 0xd7b46a);
        shade.graphics.drawRoundRect(0, 0, 600, 1120, 14, 14);
        shade.graphics.endFill();
        shade.touchEnabled = true;
        panel.addChild(shade);

        var title = new egret.TextField();
        title.text = "跃动控制台";
        title.x = 18;
        title.y = 12;
        title.width = 450;
        title.height = 40;
        title.size = 26;
        title.bold = true;
        title.textColor = 0xffe6a8;
        panel.addChild(title);
        soulBtn(panel, "关闭", 528, 8, 56, 34, function () {
            panelVisible = false;
            panel.visible = false;
        }, 0x343b32, 0x6c7467, 0xddd8ca);

        var subtitle = new egret.TextField();
        subtitle.text = "按玩法分类 · 点击进入子菜单";
        subtitle.x = 22; subtitle.y = 48; subtitle.width = 556; subtitle.height = 20;
        subtitle.size = 14; subtitle.textColor = 0x9b9f91;
        panel.addChild(subtitle);

        var statusBg = new egret.Shape();
        statusBg.graphics.beginFill(0x1e281d, 0.98);
        statusBg.graphics.lineStyle(1, 0x354231);
        statusBg.graphics.drawRoundRect(20, 74, 560, 60, 8, 8);
        statusBg.graphics.endFill();
        statusBg.touchEnabled = false;
        panel.addChild(statusBg);

        // ===== 一级按总功能，点进去后再显示该功能的小功能 =====
        var featureMenu = new egret.Sprite();
        featureMenu.x = 0;
        featureMenu.y = 136;
        featureMenu.width = 600;
        featureMenu.height = 910;
        panel.addChild(featureMenu);

        var detailLayer = new egret.Sprite();
        detailLayer.x = 0;
        detailLayer.y = 136;
        detailLayer.width = 600;
        detailLayer.height = 910;
        detailLayer.visible = false;
        panel.addChild(detailLayer);

        const openModes=win.createModePanel(win,detailLayer,featureMenu,showFeatureMenu,soulBtn,startTask,stopTask,isRunning,log,()=>{panelVisible=false;panel.visible=false;});
        var FEATURES = [
            { name:"活动",icon:"活",color:0xffd67d,note:"寻宝 · 伏龙 · 独行 · 上古 · 扭蛋 · 宝盒",direct:()=>openModes(0) },
            { name:"角斗场",icon:"斗",color:0x83d6ed,note:"巅峰 · 群雄 · 异界 · 双塔 · 战宠塔防",direct:()=>openModes(1) },
            { name: "魔兽", icon: "兽", color: 0xa8d98f, note: "合成 · 开蛋 · 培养 · 进化", direct: function () { setTimeout(showPetPanel, 60); }, actions: [
                { text: "打开魔兽自动化", run: function () { setTimeout(showPetPanel, 60); } }
            ] },
            { name: "群雄", icon: "雄", color: 0x9b9f91, note: "当前版本暂无自动化功能", disabled: true, actions: [] },
            { name: "秘宝", icon: "秘", color: 0x9b9f91, note: "当前版本暂无自动化功能", disabled: true, actions: [] },
            { name: "魂卡", icon: "卡", color: 0xc6a8ff, note: "洗练属性 · 淬炼提升", actions: [
                { text: "打开魂卡洗练", run: function () { setTimeout(showSoulPanel, 60); } },
                { text: "打开魂卡淬炼", run: function () { setTimeout(showSoulEvolvePanel, 60); } }
            ] },
            { name: "战魂", icon: "魂", color: 0xff9fc8, note: "红星/彩星 · 战魂属性重洗", actions: [
                { text: "打开战魂洗练", run: function () { setTimeout(showEinherjarRefinePanelEgret, 60); } },
                { text: "打开彩星洗练", run: function () { setTimeout(showEinherjarColorPanelEgret, 60); } }
            ] },
            { name: "宝箱", icon: "箱", color: 0x8fc6ff, note: "开箱 · 出售 · 装备均衡强化", actions: [
                { text: "开始开箱", task: "开箱并出售", run: function () { startTask("开箱并出售", runChest); } },
                { text: chestSpeedButtonText(), action: "chestSpeed" },
                { text: equipRefineRecycleText(), action: "equipRefineRecycle" },
                { text: "一键精炼", task: "装备均衡强化", run: function () { startTask("装备均衡强化", runEquipRefine); } },
                { text: equipRefineLimitText(), action: "equipRefineLimit" },
                { text: "功勋商店自动购买", run: function () { setTimeout(showMeritShopPanelEgret, 60); } }
            ] },
            { name: "秘境寻宝", icon: "宝", color: 0xffd67d, note: "骰子 · 进度奖励 · 秘境礼包", actions: [
                { text: "普通骰子十连", task: "普通骰子", run: function () { startTask("普通骰子", runNormalDice); } },
                { text: "黄金骰子6点", task: "黄金骰子", run: function () { startTask("黄金骰子", runGoldDice); } },
                { text: "立即领取进度奖励", task: "领取奖励", run: function () { startTask("领取奖励", runClaimRewards); } },
                { text: "普通自动补骰：" + (CONFIG.normalAutoBuyDice ? "开" : "关"), action: "buyDice" },
                { text: budgetButtonText(), action: "budget" },
                { text: "领取进度奖励：" + (CONFIG.claimMilestoneRewards ? "开" : "关"), action: "claim" },
                { text: "秘境礼包自动购买：" + (CONFIG.autoSecretGift ? "开" : "关"), action: "autoSecretGift" },
                { text:"", diceTier:648 },
                { text:"", diceTier:328 },
                { text: "购买648/328档礼包", run: function () { setTimeout(openSecret648GiftPanel, 60); } }
            ] },
            { name: "神器", icon: "器", color: 0xffb879, note: "锻造装备 · 自动分解", actions: [
                { text: "神器锻造并分解", task: "神器锻造", run: function () { startTask("神器锻造", runArtifact); } },
                { text: "神器自动合成", run: function () { setTimeout(showArtifactComposePanelEgret, 60); } }
            ] },
            { name: "礼包", icon: "礼", color: 0xff9fc8, note: "全分类礼包 · 多选购买", actions: [
                { text: "扫描全部礼包并购买", run: function () { setTimeout(showGiftPanel, 60); } }
            ] },
            { name: "宝石", icon: "石", color: 0x8ed1c3, note: "购买 · 合成 · 目标设置", actions: [
                { text: "宝石买光+合成6级", task: "宝石买光", run: function () { startTask("宝石买光", runGemBuyAll); } },
                { text: "按组合合成宝石", task: "宝石合成", run: function () { startTask("宝石合成", runGemCombine); } },
                { text: "合成目标等级设置", action: "gemLevel" },
                { text: "合成组合设置", action: "gemCombo" }
            ] },
            { name: "捕猎", icon: "猎", color: 0xf2c66d, note: "捕猎 · 礼包补充", actions: [
                { text: "捕猎 15倍", task: "捕猎", run: function () { startTask("捕猎", runHunt); } },
                { text: "捕猎礼包自动购买：" + (CONFIG.autoHuntGift ? "开" : "关"), action: "autoHuntGift" }
            ] }
        ];
        function showFeatureMenu() {
            detailLayer.visible = false;
            detailLayer.removeChildren();
            featureMenu.visible = false;
            setTimeout(function () {
                featureMenu.visible = true;
            }, 80);
        }

        function showFeature(feature) {
            if (feature.disabled) {
                statusLabel.text = feature.name + "：当前版本暂无自动化功能";
                log(feature.name + "自动化暂未加入");
                return;
            }
            featureMenu.visible = false;
            detailLayer.removeChildren();
            detailLayer.visible = true;

            var backButton = soulBtn(detailLayer, "‹ 返回", 20, 0, 92, 44, showFeatureMenu);
            backButton.label.size = 15;
            var featureTitle = new egret.TextField();
            featureTitle.text = feature.icon + "  " + feature.name;
            featureTitle.x = 120;
            featureTitle.y = 0;
            featureTitle.width = 286;
            featureTitle.height = 44;
            featureTitle.size = 22;
            featureTitle.bold = true;
            featureTitle.textColor = feature.color || 0xffe6a8;
            featureTitle.textAlign = egret.HorizontalAlign.CENTER;
            featureTitle.verticalAlign = egret.VerticalAlign.MIDDLE;
            detailLayer.addChild(featureTitle);
            var helpButton = soulBtn(detailLayer, "?", 414, 0, 56, 44, function () {
                openFeatureHelp(feature.name);
            }, 0x344638, 0x6f9a79, 0xdfffe5);
            helpButton.label.size = 19;
            var closeButton = soulBtn(detailLayer, "关闭", 480, 0, 100, 44, function () {
                panelVisible = false;
                panel.visible = false;
            }, 0x4a2e29, 0xa1665b, 0xffd6cb);
            closeButton.label.size = 14;

            feature.actions.forEach(function (action, index) {
                if(action.diceTier) action.text=dicePackTitle(action.diceTier);
                var isOptionMenu = [
                    "budget", "gemLevel", "gemCombo", "chestSpeed",
                    "equipRefineRecycle", "equipRefineLimit"
                ].indexOf(action.action) >= 0;
                var button = soulBtn(
                    detailLayer,
                    action.text + (isOptionMenu ? "  ▾" : ""),
                    20, 54 + index * 58, 560, 50,
                    function () {
                    if(action.diceTier){
                        var api=win.YDNativeModes.secret, x=api.identity(), cash=action.diceTier;
                        if(!x||!secretAllowed()){statusLabel.text="请先进入已授权的秘境活动";return}
                        var counts=[0,1,2,5,10,20,50,99];
                        soulPick(cash+" 档缺骰自动扣券 · 本期总上限",counts.map(function(n){
                            return {value:n,label:n?n+" 份 · 最多 "+(n*cash)+" 券":"关闭"};
                        }),api.units(x,cash),function(value){
                            if(api.busy()||x.settings!==api.identity()?.settings){statusLabel.text="补购中或角色变化，请重新设置";return}
                            if(!counts.includes(Number(value)))return;
                            win.localStorage.setItem(cash===648?x.settings:x.settings+":328",String(value));
                            button.label.text=dicePackTitle(cash);
                        });
                    } else if (action.action === "buyDice") {
                        CONFIG.normalAutoBuyDice = !CONFIG.normalAutoBuyDice;
                        action.text = "普通自动补骰：" + (CONFIG.normalAutoBuyDice ? "开" : "关");
                        button.label.text = action.text;
                        saveSettings();
                    } else if (action.action === "autoSecretGift") {
                        CONFIG.autoSecretGift = !CONFIG.autoSecretGift;
                        action.text = "秘境礼包自动购买：" + (CONFIG.autoSecretGift ? "开" : "关");
                        button.label.text = action.text;
                        saveSettings();
                    } else if (action.action === "autoHuntGift") {
                        CONFIG.autoHuntGift = !CONFIG.autoHuntGift;
                        action.text = "捕猎礼包自动购买：" + (CONFIG.autoHuntGift ? "开" : "关");
                        button.label.text = action.text;
                        saveSettings();
                    } else if (action.action === "budget") {
                        var budgetIndex = Math.max(
                            0,
                            BUDGET_OPTIONS.indexOf(
                                CONFIG.normalMaxDiamondSpend
                            )
                        );
                        soulPick(
                            "选择本次钻石消耗上限",
                            BUDGET_OPTIONS.map(function(value, index) {
                                return {
                                    value: index,
                                    label: formatDiamondBudget(value) + " 钻石"
                                };
                            }),
                            budgetIndex,
                            function(index) {
                                CONFIG.normalMaxDiamondSpend =
                                    BUDGET_OPTIONS[Number(index) || 0];
                                action.text = budgetButtonText();
                                button.label.text = action.text + "  ▾";
                                saveSettings();
                            }
                        );
                    } else if (action.action === "claim") {
                        CONFIG.claimMilestoneRewards = !CONFIG.claimMilestoneRewards;
                        action.text = "领取进度奖励：" + (CONFIG.claimMilestoneRewards ? "开" : "关");
                        button.label.text = action.text;
                        saveSettings();
                        if (CONFIG.claimMilestoneRewards) {
                            startTask("领取奖励", runClaimRewards);
                        } else {
                            stopTask("领取奖励");
                        }
                    } else if (action.action === "gemLevel") {
                        soulPick(
                            "选择宝石目标等级",
                            [7, 8, 9, 10].map(function(level) {
                                return {
                                    value: level,
                                    label: "合成到 " + level + " 级"
                                };
                            }),
                            gemTargetLevel,
                            function(level) {
                                gemTargetLevel = Number(level) || 7;
                                button.label.text =
                                    "宝石合成到：" + gemTargetLevel + " 级  ▾";
                            }
                        );
                    } else if (action.action === "gemCombo") {
                        soulPick(
                            "选择宝石合成组合",
                            GEM_COMBOS.map(function(combo, index) {
                                return {
                                    value: index,
                                    label: GEM_COLORS[combo[0]] +
                                        GEM_COLORS[combo[1]]
                                };
                            }),
                            gemComboIndex,
                            function(index) {
                                gemComboIndex = Number(index) || 0;
                                button.label.text =
                                    "宝石组合：" + gemComboText() + "  ▾";
                            }
                        );
                    } else if (action.action === "chestSpeed") {
                        var chestIndex = Math.max(
                            0,
                            CHEST_SPEEDS.indexOf(CONFIG.chestSpeedGear)
                        );
                        soulPick(
                            "选择开箱倍速",
                            CHEST_SPEEDS.map(function(gear, index) {
                                return {
                                    value: index,
                                    label: gear + "x（实际约" +
                                        chestProfile(gear).factor + "x）"
                                };
                            }),
                            chestIndex,
                            function(index) {
                                CONFIG.chestSpeedGear =
                                    CHEST_SPEEDS[Number(index) || 0];
                                action.text = chestSpeedButtonText() + "  ▾";
                                button.label.text = action.text;
                                saveSettings();
                                log(
                                    "开箱档位：" + CONFIG.chestSpeedGear +
                                    "档，实际约" +
                                    chestProfile(CONFIG.chestSpeedGear).factor +
                                    "x" +
                                    (
                                        tasksByName["开箱并出售"] &&
                                        tasksByName["开箱并出售"].running
                                            ? "（下一批立即生效）"
                                            : ""
                                    )
                                );
                            }
                        );
                    } else if (action.action === "equipRefineRecycle") {
                        soulPick(
                            "选择装备回收方式",
                            ["优先分解", "仅出售", "仅分解"].map(
                                function(label, index) {
                                    return { value: index, label: label };
                                }
                            ),
                            Math.max(
                                0,
                                EQUIP_REFINE_RECYCLE_MODES.indexOf(
                                    CONFIG.equipRefineRecycleMode
                                )
                            ),
                            function(index) {
                                CONFIG.equipRefineRecycleMode =
                                    EQUIP_REFINE_RECYCLE_MODES[
                                        Number(index) || 0
                                    ];
                                action.text =
                                    equipRefineRecycleText() + "  ▾";
                                button.label.text = action.text;
                                saveSettings();
                            }
                        );
                    } else if (action.action === "equipRefineLimit") {
                        soulPick(
                            "选择精炼次数",
                            EQUIP_REFINE_LIMITS.map(function(limit, index) {
                                return {
                                    value: index,
                                    label: limit ? limit + " 次" : "全部"
                                };
                            }),
                            Math.max(
                                0,
                                EQUIP_REFINE_LIMITS.indexOf(
                                    CONFIG.equipRefineMaxSteps
                                )
                            ),
                            function(index) {
                                CONFIG.equipRefineMaxSteps =
                                    EQUIP_REFINE_LIMITS[
                                        Number(index) || 0
                                    ];
                                action.text =
                                    equipRefineLimitText() + "  ▾";
                                button.label.text = action.text;
                                saveSettings();
                            }
                        );
                    } else if (action.run) {
                        action.run();
                    }
                    },
                    action.task ? 0x7a332b : 0x2b2119,
                    action.task ? 0xd47b6d : 0xc8a35a,
                    action.task ? 0xfff1ed : 0xe9e2cf
                );
                button.label.size = 16;
                if (action.task) taskButtons[action.task] = button.label;
            });
        }

        FEATURES.forEach(function (feature, index) {
            var item = new egret.Sprite();
            item.x = 18; item.y = index * 68; item.scaleY = 0.87; item.width = 564; item.height = 70; item.touchEnabled = true;
            var rowBg = new egret.Shape();
            rowBg.graphics.beginFill(feature.disabled ? 0x20241f : 0x1c261b, 0.98);
            rowBg.graphics.lineStyle(1, feature.disabled ? 0x50564c : 0x54624e);
            rowBg.graphics.drawRoundRect(0, 0, 564, 70, 10, 10);
            rowBg.graphics.endFill();
            rowBg.touchEnabled = true;
            item.addChild(rowBg);

            var iconBg = new egret.Shape();
            iconBg.graphics.beginFill(0x273024, 0.98);
            iconBg.graphics.lineStyle(1, feature.color);
            iconBg.graphics.drawRoundRect(12, 10, 56, 56, 10, 10);
            iconBg.graphics.endFill();
            iconBg.touchEnabled = false;
            item.addChild(iconBg);

            var icon = new egret.TextField();
            icon.text = feature.icon; icon.x = 12; icon.y = 10; icon.width = 56; icon.height = 56;
            icon.size = 25; icon.bold = true; icon.textColor = feature.color;
            icon.textAlign = egret.HorizontalAlign.CENTER; icon.verticalAlign = egret.VerticalAlign.MIDDLE;
            icon.touchEnabled = false;
            item.addChild(icon);

            var featureName = new egret.TextField();
            featureName.text = feature.name;
            featureName.x = 88; featureName.y = 8; featureName.width = 400; featureName.height = 34;
            featureName.size = 22; featureName.bold = true; featureName.textColor = feature.color;
            featureName.touchEnabled = false;
            item.addChild(featureName);

            var note = new egret.TextField();
            note.text = feature.note;
            note.x = 88; note.y = 45; note.width = 430; note.height = 22;
            note.size = 15; note.textColor = feature.disabled ? 0x7c8378 : 0xa4ad9b; note.touchEnabled = false;
            item.addChild(note);

            var arrow = new egret.TextField();
            arrow.text = feature.disabled ? "·" : "›";
            arrow.x = 526; arrow.y = 10; arrow.width = 24; arrow.height = 56;
            arrow.size = 27; arrow.textColor = 0x8e9384;
            arrow.textAlign = egret.HorizontalAlign.CENTER; arrow.verticalAlign = egret.VerticalAlign.MIDDLE;
            arrow.touchEnabled = false;
            item.addChild(arrow);

            rowBg.addEventListener(egret.TouchEvent.TOUCH_TAP, function (event) {
                if (event && event.stopPropagation) event.stopPropagation();
                if (feature.direct) {
                    log("打开：" + feature.name);
                    feature.direct();
                    return;
                }
                showFeature(feature);
            }, rowBg);
            featureMenu.addChild(item);
        });

        statusLabel = new egret.TextField();
        statusLabel.x = 28;
        statusLabel.y = 80;
        statusLabel.width = 544;
        statusLabel.height = 50;
        statusLabel.size = 14;
        statusLabel.lineSpacing = 2;
        statusLabel.wordWrap = true;
        statusLabel.textColor = 0x9fd8ff;
        statusLabel.text = "任务：未运行";
        statusLabel.touchEnabled = false;
        panel.addChild(statusLabel);

        var checkingConnection = false;
        soulBtn(panel, "连接检查", 376, 8, 132, 34, async function () {
            if (checkingConnection) return;
            var g = game();
            function report(msg) {
                statusLabel.text = msg;
                console.log("[JQCheck] " + msg);
            }
            if (!g || !g.OpenBoxModel || !g.actorModel || !g.actorModel.actorID) {
                report("请先进入游戏主城再检查");
                return;
            }
            checkingConnection = true;
            try {
                report("正在读取三军状态…");
                var model = g.CampWarModel || g.OpenBoxModel;
                var r = await rpc(model, 11800, {}, "读取三军状态");
                if (r && !r.error && (r.result == null || Number(r.result) === 0) && r.stage != null) {
                    report("RPC 连接正常 · 三军阶段 " + r.stage);
                } else {
                    report("收到回包，三军状态未确认 · 返回码 " + (r && r.result));
                }
            } catch(e) {
                report("RPC 检查失败，请确认角色在线和活动状态");
            } finally {
                checkingConnection = false;
            }
        }, 0x284b41, 0x5c9986, 0xd8ffed);

        // 底部操作
        var stopAllButton = soulBtn(panel, "全部停止", 20, 1058, 270, 48, stopAll, 0x7a3b30, 0xe18e7c, 0xffd6cb);
        stopAllButton.label.size = 16;
        var closeMainButton = soulBtn(panel, "关闭面板", 310, 1058, 270, 48, function () {
            panelVisible = false;
            panel.visible = false;
        }, 0x343b32, 0x6c7467, 0xddd8ca);
        closeMainButton.label.size = 16;

        panel.visible = false;
        stage.addChild(panel);
        var mainDrag = false, mainDX = 0, mainDY = 0;
        panel.addEventListener(egret.TouchEvent.TOUCH_BEGIN, function (e) {
            if (e.stageY - panel.y < 50) { mainDrag = true; mainDX = e.stageX - panel.x; mainDY = e.stageY - panel.y; }
        }, panel);
        panel.addEventListener(egret.TouchEvent.TOUCH_MOVE, function (e) {
            if (!mainDrag) return;
            panel.x = Math.max(0, Math.min(stage.stageWidth - panel.width, e.stageX - mainDX));
            panel.y = Math.max(0, Math.min(stage.stageHeight - panel.height, e.stageY - mainDY));
        }, panel);
        panel.addEventListener(egret.TouchEvent.TOUCH_END, function () { mainDrag = false; }, panel);

        [egret.TouchEvent.TOUCH_BEGIN,
         egret.TouchEvent.TOUCH_MOVE,
         egret.TouchEvent.TOUCH_END,
         egret.TouchEvent.TOUCH_TAP].forEach(function (type) {
            panel.addEventListener(type, function (event) {
                event.stopPropagation();
            }, null);
        });

        resizeUI();
        stage.addEventListener(egret.Event.RESIZE, resizeUI, null);

        setInterval(function () {
            try {
                var st = egret.MainContext.instance.stage;
                if (!st) return;
                if (st !== stage) stage = st;
                if (root && root.parent !== st) st.addChild(root);
                if (toggleButton && toggleButton.parent !== st) st.addChild(toggleButton);
                if (panel && panel.parent !== st) st.addChild(panel);
                if (petPanel && petPanel.parent !== st) st.addChild(petPanel);
                if (giftPanel && giftPanel.visible && giftPanel.parent !== st) st.addChild(giftPanel);
                resizeUI();
            } catch (e) {}
        }, 1500);
    }

    var petPanel = null, petTargetBtn2 = null, petEggToggleBtn = null, petEggBtn2 = null, petFeedBtn = null, petFeedBtn2 = null;

    function soulPickCard(onPick) {
        if (!stage) return;
        var g = game();
        var layer = new egret.Sprite(); layer.touchEnabled = true;
        var mask = new egret.Shape();
        mask.graphics.beginFill(0x000000, 0.65); mask.graphics.drawRect(0, 0, stage.stageWidth, stage.stageHeight); mask.graphics.endFill();
        mask.touchEnabled = true; layer.addChild(mask);
        var boxW = 420, boxH = 580;
        var box = new egret.Sprite();
        box.x = Math.max(8, (stage.stageWidth - boxW) / 2);
        box.y = Math.max(8, (stage.stageHeight - boxH) / 2);
        box.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(0x1a2118, 0.99); bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, boxW, boxH, 10, 10); bg.graphics.endFill(); bg.touchEnabled = true;
        box.addChild(bg);
        var title = new egret.TextField();
        title.text = "选择魂卡"; title.x = 16; title.y = 8; title.width = 300; title.height = 28;
        title.size = 18; title.bold = true; title.textColor = 0xffe6a8; box.addChild(title);
        function close() { if (layer.parent) layer.parent.removeChild(layer); }
        var tabNames = ["攻击", "防御", "特殊"];
        var curTab = 1;
        var listGroup = new egret.Sprite();
        listGroup.x = 0; listGroup.y = 92; listGroup.width = boxW; listGroup.height = boxH - 130;
        box.addChild(listGroup);
        var tabLabels = [];
        function renderList() {
            var n = listGroup.numChildren;
            for (var i = n - 1; i >= 0; i--) listGroup.removeChildAt(i);
            var arr = [];
            for (var i = 0; i < soulCards.length; i++) {
                var cfg2 = g.Config.SoulCardConfig[soulCards[i].id];
                if (cfg2 && cfg2.cardType === curTab) arr.push({ card: soulCards[i], idx: i });
            }
            for (var t = 0; t < tabLabels.length; t++) tabLabels[t].textColor = (t + 1 === curTab) ? 0xffe08a : 0x9a8f78;
            if (!arr.length) {
                var tt = new egret.TextField();
                tt.text = "本页无卡"; tt.x = 16; tt.y = 10; tt.width = boxW - 32; tt.height = 30;
                tt.size = 14; tt.textColor = 0x888888; listGroup.addChild(tt); return;
            }
            for (var i = 0; i < arr.length; i++) {
                (function (item, k) {
                    var col = k % 2, row = Math.floor(k / 2);
                    var btn = new egret.Sprite();
                    btn.x = 16 + col * 196; btn.y = row * 38; btn.width = 190; btn.height = 32; btn.touchEnabled = true;
                    var b = new egret.Shape();
                    var on = item.idx === soulCardIndex;
                    b.graphics.beginFill(on ? 0x37502e : 0x2b3327, 0.97);
                    b.graphics.lineStyle(1, on ? 0xa8cf7a : 0x6f7f5f);
                    b.graphics.drawRoundRect(0, 0, 190, 32, 6, 6); b.graphics.endFill(); b.touchEnabled = true;
                    btn.addChild(b);
                    var l = new egret.TextField();
                    l.text = item.card.name + " +" + item.card.lv + " " + ("★".repeat(Math.min(item.card.star, 8)));
                    l.width = 190; l.height = 32; l.size = 12;
                    l.textColor = on ? 0xffe08a : 0xe6e0cf;
                    l.textAlign = egret.HorizontalAlign.CENTER; l.verticalAlign = egret.VerticalAlign.MIDDLE; l.touchEnabled = false;
                    btn.addChild(l);
                    b.addEventListener(egret.TouchEvent.TOUCH_TAP, function () { close(); try { onPick(item.idx); } catch (e) {} }, b);
                    listGroup.addChild(btn);
                })(arr[i], i);
            }
        }
        for (var ti = 0; ti < 3; ti++) {
            (function (tabIndex) {
                var sp = new egret.Sprite();
                sp.x = 16 + tabIndex * 132; sp.y = 46; sp.width = 126; sp.height = 36; sp.touchEnabled = true;
                var b = new egret.Shape();
                b.graphics.beginFill(0x2b2119, 0.96); b.graphics.lineStyle(1, 0xc8a35a);
                b.graphics.drawRoundRect(0, 0, 126, 36, 6, 6); b.graphics.endFill(); b.touchEnabled = true;
                sp.addChild(b);
                var l = new egret.TextField();
                l.text = tabNames[tabIndex]; l.width = 126; l.height = 36; l.size = 15; l.bold = true;
                l.textColor = 0xffe6a8; l.textAlign = egret.HorizontalAlign.CENTER; l.verticalAlign = egret.VerticalAlign.MIDDLE; l.touchEnabled = false;
                sp.addChild(l); tabLabels.push(l);
                b.addEventListener(egret.TouchEvent.TOUCH_TAP, function () { curTab = tabIndex + 1; renderList(); }, b);
                box.addChild(sp);
            })(ti);
        }
        var cancel = new egret.Sprite();
        cancel.x = 16; cancel.y = boxH - 42; cancel.width = boxW - 32; cancel.height = 32; cancel.touchEnabled = true;
        var cb = new egret.Shape();
        cb.graphics.beginFill(0x4a3a2a, 0.97); cb.graphics.lineStyle(1, 0x9a7f5a);
        cb.graphics.drawRoundRect(0, 0, boxW - 32, 32, 6, 6); cb.graphics.endFill(); cb.touchEnabled = true;
        cancel.addChild(cb);
        var cl = new egret.TextField();
        cl.text = "取消"; cl.width = boxW - 32; cl.height = 32; cl.size = 14;
        cl.textColor = 0xe6e0cf; cl.textAlign = egret.HorizontalAlign.CENTER; cl.verticalAlign = egret.VerticalAlign.MIDDLE; cl.touchEnabled = false;
        cancel.addChild(cl);
        cb.addEventListener(egret.TouchEvent.TOUCH_TAP, close, cb);
        box.addChild(cancel);
        renderList();
        layer.addChild(box);
        stage.addChild(layer);
    }
    function openFeatureHelp(title) {
        if (!stage) return;
        var layer = new egret.Sprite();
        layer.touchEnabled = true;
        var mask = new egret.Shape();
        mask.graphics.beginFill(0x000000, 0.72);
        mask.graphics.drawRect(0, 0, stage.stageWidth, stage.stageHeight);
        mask.graphics.endFill();
        mask.touchEnabled = true;
        layer.addChild(mask);

        var boxW = Math.min(660, stage.stageWidth - 32);
        var boxH = Math.min(860, stage.stageHeight - 70);
        var box = new egret.Sprite();
        box.x = Math.max(8, (stage.stageWidth - boxW) / 2);
        box.y = Math.max(8, (stage.stageHeight - boxH) / 2);
        box.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(0x1a2118, 0.995);
        bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, boxW, boxH, 12, 12);
        bg.graphics.endFill();
        bg.touchEnabled = true;
        box.addChild(bg);

        var titleLabel = new egret.TextField();
        titleLabel.text = title + " · 功能说明";
        titleLabel.x = 22;
        titleLabel.y = 14;
        titleLabel.width = boxW - 44;
        titleLabel.height = 38;
        titleLabel.size = 24;
        titleLabel.bold = true;
        titleLabel.textColor = 0xffe6a8;
        box.addChild(titleLabel);

        var body = new egret.TextField();
        body.text = FEATURE_HELP[title] || "该功能暂无详细说明。";
        body.x = 24;
        body.y = 66;
        body.width = boxW - 48;
        body.height = boxH - 142;
        body.size = 18;
        body.lineSpacing = 7;
        body.wordWrap = true;
        body.textColor = 0xe6e0cf;
        box.addChild(body);

        function close() {
            if (layer.parent) layer.parent.removeChild(layer);
        }
        var closeButton = soulBtn(
            box, "关闭说明", 24, boxH - 62, boxW - 48, 44, close,
            0x4a3325, 0xb98f5b, 0xffe3bd
        );
        closeButton.label.size = 17;
        layer.addChild(box);
        stage.addChild(layer);
    }

    function soulPick(title, options, current, onPick) {
        if (!stage) return;
        var layer = new egret.Sprite(); layer.touchEnabled = true;
        var mask = new egret.Shape();
        mask.graphics.beginFill(0x000000, 0.6); mask.graphics.drawRect(0, 0, stage.stageWidth, stage.stageHeight); mask.graphics.endFill();
        mask.touchEnabled = true; layer.addChild(mask);
        var cols = 2, rows = Math.ceil(options.length / cols), rowH = 62;
        var boxW = Math.min(620, stage.stageWidth - 30);
        var boxH = 70 + rows * rowH + 58;
        var optionW = Math.floor((boxW - 52) / 2);
        var box = new egret.Sprite();
        box.x = Math.max(8, (stage.stageWidth - boxW) / 2);
        box.y = Math.max(8, (stage.stageHeight - boxH) / 2);
        box.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(0x1a2118, 0.99); bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, boxW, boxH, 10, 10); bg.graphics.endFill(); bg.touchEnabled = true;
        box.addChild(bg);
        var t = new egret.TextField();
        t.text = title; t.x = 20; t.y = 10; t.width = boxW - 40; t.height = 34;
        t.size = 25; t.bold = true; t.textColor = 0xffe6a8; box.addChild(t);
        function close() { if (layer.parent) layer.parent.removeChild(layer); }
        for (var i = 0; i < options.length; i++) {
            (function (opt, idx) {
                var col = idx % cols, row = Math.floor(idx / cols);
                var btn = new egret.Sprite();
                btn.x = 20 + col * (optionW + 12); btn.y = 56 + row * rowH;
                btn.width = optionW; btn.height = 48; btn.touchEnabled = true;
                var b = new egret.Shape();
                var on = opt.value === current;
                b.graphics.beginFill(on ? 0x37502e : 0x2b3327, 0.97);
                b.graphics.lineStyle(1, on ? 0xa8cf7a : 0x6f7f5f);
                b.graphics.drawRoundRect(0, 0, optionW, 48, 8, 8); b.graphics.endFill(); b.touchEnabled = true;
                btn.addChild(b);
                var l = new egret.TextField();
                l.text = opt.label; l.width = optionW; l.height = 48; l.size = 19; l.bold = on;
                l.textColor = on ? 0xffe08a : 0xe6e0cf;
                l.textAlign = egret.HorizontalAlign.CENTER; l.verticalAlign = egret.VerticalAlign.MIDDLE; l.touchEnabled = false;
                btn.addChild(l);
                b.addEventListener(egret.TouchEvent.TOUCH_TAP, function () { close(); try { onPick(opt.value); } catch (e) {} }, b);
                box.addChild(btn);
            })(options[i], i);
        }
        var cancel = new egret.Sprite();
        cancel.x = 20; cancel.y = boxH - 52; cancel.width = boxW - 40; cancel.height = 42; cancel.touchEnabled = true;
        var cb = new egret.Shape();
        cb.graphics.beginFill(0x4a3a2a, 0.97); cb.graphics.lineStyle(1, 0x9a7f5a);
        cb.graphics.drawRoundRect(0, 0, boxW - 40, 42, 8, 8); cb.graphics.endFill(); cb.touchEnabled = true;
        cancel.addChild(cb);
        var cl = new egret.TextField();
        cl.text = "取消"; cl.width = boxW - 40; cl.height = 42; cl.size = 18;
        cl.textColor = 0xe6e0cf; cl.textAlign = egret.HorizontalAlign.CENTER; cl.verticalAlign = egret.VerticalAlign.MIDDLE; cl.touchEnabled = false;
        cancel.addChild(cl);
        cb.addEventListener(egret.TouchEvent.TOUCH_TAP, close, cb);
        box.addChild(cancel);
        layer.addChild(box);
        stage.addChild(layer);
    }
    function soulBtn(parent, text, x, y, w, h, handler, color, borderColor, textColor) {
        var sp = new egret.Sprite(); sp.x = x; sp.y = y; sp.width = w; sp.height = h; sp.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(color || 0x2b2119, 0.96);
        bg.graphics.lineStyle(1, borderColor || 0xc8a35a);
        bg.graphics.drawRoundRect(0, 0, w, h, 6, 6); bg.graphics.endFill(); bg.touchEnabled = true;
        sp.addChild(bg);
        var t = new egret.TextField(); t.text = text; t.width = w; t.height = h; t.size = 13; t.bold = true;
        t.textColor = textColor || 0xe9e2cf; t.textAlign = egret.HorizontalAlign.CENTER;
        t.verticalAlign = egret.VerticalAlign.MIDDLE; t.touchEnabled = false;
        sp.addChild(t);
        bg.addEventListener(egret.TouchEvent.TOUCH_BEGIN, function(){ sp.alpha = 0.82; }, bg);
        bg.addEventListener(egret.TouchEvent.TOUCH_END, function(){ sp.alpha = 1; }, bg);
        bg.addEventListener(egret.TouchEvent.TOUCH_CANCEL, function(){ sp.alpha = 1; }, bg);
        bg.addEventListener(egret.TouchEvent.TOUCH_TAP, function(event){
            if (event && event.stopPropagation) event.stopPropagation();
            try { handler(); } catch(e){}
        }, bg);
        parent.addChild(sp); return { group: sp, label: t };
    }

    function showSoulPanel() {
        if (!soulPanel) {
            buildSoulPanel();
        } else {
            soulCards = loadSoulCards();
            var curUid = findCurrentQuenchUid();
            if (curUid) {
                for (var ci = 0; ci < soulCards.length; ci++) {
                    if (soulCards[ci].uid === curUid) { soulCardIndex = ci; break; }
                }
            }
            loadSoulCardOptions();
            refreshSoulButtons();
        }
        if (soulPanel) { soulPanel.visible = true; try { if (stage) stage.addChild(soulPanel); } catch(e){} }
    }

    function refreshSoulButtons() {
        if (!soulCards.length) return;
        var c = soulCards[soulCardIndex];
        if (soulCardBtn) soulCardBtn.text = "卡: P" + (c.page+1) + "-" + c.name + " +" + c.lv + " " + ("★".repeat(Math.min(c.star,8))) + "(" + c.uid + ")  ▾";
        if (soulBaseBtn) soulBaseBtn.text = "魂力目标: " + soulNameOf(soulBaseOpts, soulTargetBase) + "  ▾";
        if (soulAwakeBtn) soulAwakeBtn.text = "觉醒目标: " + soulNameOf(soulAwakeOpts, soulTargetAwake) + "  ▾";
        if (soulDivineBtn) soulDivineBtn.text = soulDivineOpts.length ? ("天赐目标: " + soulNameOf(soulDivineOpts, soulTargetDivine) + "  ▾") : "天赐目标: 无  ▾";
        if (soulMinBtn) soulMinBtn.text = "天赐最少: " + soulDivineMin + "条  ▾";
        renderSoulAttrs();
    }

    function buildSoulPanel() {
        if (!stage || soulPanel) return;
        soulCards = loadSoulCards();
        if (!soulCards.length) { log("没有读到镶嵌的魂卡"); return; }
        var curUid = findCurrentQuenchUid();
        if (curUid) {
            for (var ci = 0; ci < soulCards.length; ci++) {
                if (soulCards[ci].uid === curUid) { soulCardIndex = ci; log("自动带入当前打开魂卡 uid=" + curUid); break; }
            }
        }
        loadSoulCardOptions();

        soulPanel = new egret.Sprite();
        soulPanel.width = 440; soulPanel.height = 610; soulPanel.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(0x142124, 0.98); bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, 440, 610, 12, 12); bg.graphics.endFill(); bg.touchEnabled = true;
        soulPanel.addChild(bg);

        var title = new egret.TextField();
        title.text = "魂卡洗练"; title.x = 16; title.y = 8; title.width = 280; title.height = 28;
        title.size = 20; title.bold = true; title.textColor = 0xffe6a8;
        soulPanel.addChild(title);
        var soulHelp = soulBtn(soulPanel, "?", 306, 6, 56, 30, function(){
            openFeatureHelp("魂卡");
        }, 0x344638, 0x6f9a79, 0xdfffe5);
        soulHelp.label.size = 18;
        soulBtn(soulPanel, "关闭", 370, 6, 60, 30, function(){ soulRunning = false; soulPanel.visible = false; }, 0x343b32, 0x6c7467, 0xddd8ca);

        var sel = soulBtn(soulPanel, "", 16, 42, 408, 34, function(){
            if (soulRunning) return;
            soulPickCard(function(idx){
                soulCardIndex = idx; loadSoulCardOptions(); refreshSoulButtons();
            });
        }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulCardBtn = sel.label;

        var attrsBg = new egret.Shape();
        attrsBg.graphics.beginFill(0x172a36, 0.92);
        attrsBg.graphics.lineStyle(1, 0x5e7b8d, 0.65);
        attrsBg.graphics.drawRoundRect(16, 82, 408, 288, 8, 8);
        attrsBg.graphics.endFill();
        soulPanel.addChild(attrsBg);
        soulAttrsLayer = new egret.Sprite();
        soulAttrsLayer.x = 20; soulAttrsLayer.y = 86;
        soulAttrsLayer.width = 400; soulAttrsLayer.height = 280;
        soulPanel.addChild(soulAttrsLayer);

        var baseB = soulBtn(soulPanel, "", 16, 380, 200, 32, function(){
            if (soulRunning) return;
            soulPick("魂力目标", soulBaseOpts.map(function(o){ return { value: o.type, label: o.name }; }), soulTargetBase, function(v){ soulTargetBase = v; refreshSoulButtons(); });
        }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulBaseBtn = baseB.label;
        var awakeB = soulBtn(soulPanel, "", 228, 380, 196, 32, function(){
            if (soulRunning) return;
            soulPick("觉醒目标", soulAwakeOpts.map(function(o){ return { value: o.type, label: o.name }; }), soulTargetAwake, function(v){ soulTargetAwake = v; refreshSoulButtons(); });
        }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulAwakeBtn = awakeB.label;

        var divB = soulBtn(soulPanel, "", 16, 418, 200, 32, function(){
            if (soulRunning || !soulDivineOpts.length) return;
            soulPick("天赐目标", soulDivineOpts.map(function(o){ return { value: o.type, label: o.name }; }), soulTargetDivine, function(v){ soulTargetDivine = v; refreshSoulButtons(); });
        }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulDivineBtn = divB.label;
        var minB = soulBtn(soulPanel, "", 228, 418, 196, 32, function(){
            if (soulRunning) return;
            soulPick("天赐最少条数", [{value:1,label:"至少1条"},{value:2,label:"至少2条"},{value:3,label:"至少3条"}], soulDivineMin, function(v){ soulDivineMin = v; refreshSoulButtons(); });
        }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulMinBtn = minB.label;

        soulBtn(soulPanel, "开始洗 魂力+觉醒", 16, 460, 200, 36, runSoulRefine, 0x35d86f, 0x7cf2a2, 0xffffff);
        soulBtn(soulPanel, "开始洗 天赐", 228, 460, 196, 36, runSoulDivine, 0x35d86f, 0x7cf2a2, 0xffffff);
        soulBtn(soulPanel, "停止", 16, 502, 408, 32, function(){ soulRunning = false; if (soulStatus) soulStatus.text = "已停止"; }, 0x7a3b30, 0xe18e7c, 0xffd6cb);

        var statusLbl = new egret.TextField();
        statusLbl.text = "就绪"; statusLbl.x = 16; statusLbl.y = 542; statusLbl.width = 408; statusLbl.height = 60;
        statusLbl.size = 12; statusLbl.wordWrap = true; statusLbl.textColor = 0x9fd8ff;
        soulPanel.addChild(statusLbl); soulStatus = statusLbl;

        refreshSoulButtons();
        soulPanel.scaleX = SOUL_PANEL_SCALE;
        soulPanel.scaleY = SOUL_PANEL_SCALE;
        soulPanel.x = Math.max(8, (stage.stageWidth - 440 * SOUL_PANEL_SCALE) / 2);
        soulPanel.y = Math.max(12, (stage.stageHeight - 610 * SOUL_PANEL_SCALE) / 2);
        soulPanel.visible = false;
        stage.addChild(soulPanel);
        var soulDrag = false, soulDX = 0, soulDY = 0;
        soulPanel.addEventListener(egret.TouchEvent.TOUCH_BEGIN, function (e) {
            if (e.stageY - soulPanel.y < 44 * SOUL_PANEL_SCALE) { soulDrag = true; soulDX = e.stageX - soulPanel.x; soulDY = e.stageY - soulPanel.y; }
        }, soulPanel);
        soulPanel.addEventListener(egret.TouchEvent.TOUCH_MOVE, function (e) {
            if (!soulDrag) return;
            soulPanel.x = Math.max(0, Math.min(stage.stageWidth - soulPanel.width * SOUL_PANEL_SCALE, e.stageX - soulDX));
            soulPanel.y = Math.max(0, Math.min(stage.stageHeight - soulPanel.height * SOUL_PANEL_SCALE, e.stageY - soulDY));
        }, soulPanel);
        soulPanel.addEventListener(egret.TouchEvent.TOUCH_END, function () { soulDrag = false; }, soulPanel);
        log("魂卡面板已就绪，镶嵌卡 " + soulCards.length + " 张");
    }

    function findCurrentEvolveUid() {
        if (!stage) return 0;
        var found = null;
        function find(node) {
            if (!node || found) return;
            try {
                if (node.skinName === "SoulCardEvolvePanelSkin") {
                    found = node;
                    return;
                }
            } catch (e) {}
            for (var i = 0; i < (node.numChildren || 0); i++) find(node.getChildAt(i));
        }
        find(stage);
        return found ? (found._uid || 0) : 0;
    }

    function soulEvolveValueText(type, value) {
        var g = game();
        var cfg = g && g.Config && g.Config.KnightsAttributeConfig[type];
        if (cfg && Number(cfg.type) === 2) return (Number(value || 0) / 100).toFixed(2) + "%";
        return String(Number(value || 0));
    }

    function soulEvolveCardInfo() {
        if (!soulCards.length) return null;
        if (soulEvolveCardIndex < 0 || soulEvolveCardIndex >= soulCards.length) soulEvolveCardIndex = 0;
        return soulCards[soulEvolveCardIndex];
    }

    function soulEvolveRows() {
        var info = soulEvolveCardInfo();
        if (!info) return [];
        var g = game();
        var model = g && g.SoulCardModel;
        var card = model && model.getSoulCardByUid(info.uid);
        var cardCfg = g && g.Config && g.Config.SoulCardConfig[info.id];
        if (!card || !cardCfg) return [];
        var groups = [
            { line: 0, prefix: "魂", attrs: card.baseAttr || [] },
            { line: 1, prefix: "觉", attrs: card.awakeAttr || [] },
            { line: 2, prefix: "天", attrs: card.divineAttr || [] }
        ];
        var rows = [];
        for (var gi = 0; gi < groups.length; gi++) {
            var group = groups[gi];
            for (var ai = 0; ai < group.attrs.length; ai++) {
                var attr = group.attrs[ai];
                var key = group.line + ":" + ai;
                if (soulEvolveSelected[key] === undefined) soulEvolveSelected[key] = true;
                var maxValue = 0;
                var isMax = false;
                try {
                    maxValue = Number(model.getEvolveMax(attr.type, cardCfg.quality, group.line)) || 0;
                    isMax = !!model.getEvolveAttrIsMax(attr.type, cardCfg.quality, attr.value, group.line);
                } catch (e) {}
                rows.push({
                    key: key,
                    line: group.line,
                    index: ai,
                    prefix: group.prefix,
                    type: attr.type,
                    name: soulAttrName(attr.type),
                    value: Number(attr.value) || 0,
                    max: maxValue,
                    isMax: isMax,
                    selected: soulEvolveSelected[key] !== false
                });
            }
        }
        return rows;
    }

    function soulEvolveMissingCosts(qualityCfg) {
        var costs = qualityCfg && qualityCfg.evolveCost;
        if (!costs || !costs.length) {
            return [{ id: 0, required: 0, current: 0, missing: 0 }];
        }
        var g = game();
        var missing = [];
        for (var i = 0; i < costs.length; i++) {
            var required = Number(costs[i].count || 0);
            var current = 0;
            try { current = Number(g.OpenBoxModel.getItemCountById(costs[i].id) || 0); } catch (e) {}
            if (current < required) {
                missing.push({
                    id: Number(costs[i].id) || 0,
                    required: required,
                    current: current,
                    missing: required - current
                });
            }
        }
        return missing;
    }

    function soulEvolveItemName(id) {
        var g = game();
        var item = g && g.Config && g.Config.KnightsItemConfig[id];
        return item ? soulT(item.name) : ("道具" + id);
    }

    function soulEvolveCostText(missing) {
        return missing.map(function (cost) {
            return soulEvolveItemName(cost.id) + " 需要" + cost.required +
                "，现有" + cost.current + "，还差" + cost.missing;
        }).join("；");
    }

    function soulEvolveHasCost(qualityCfg) {
        return soulEvolveMissingCosts(qualityCfg).length === 0;
    }

    function refreshSoulEvolveUI() {
        if (!soulEvolvePanel || !soulEvolveRowsLayer || !soulCards.length) return;
        var info = soulEvolveCardInfo();
        if (!info) return;
        if (soulEvolveCardBtn) {
            soulEvolveCardBtn.text = "卡: P" + (info.page + 1) + "-" + info.name + " +" + info.lv +
                " " + ("★".repeat(Math.min(info.star, 8))) + "(" + info.uid + ")  ▾";
        }

        while (soulEvolveRowsLayer.numChildren) soulEvolveRowsLayer.removeChildAt(0);
        var rows = soulEvolveRows();
        var selectedCount = 0, maxCount = 0;
        var sectionNames = { 0: "魂力", 1: "觉醒魂力", 2: "天赐" };
        var y = 0;
        [0, 1, 2].forEach(function(line) {
            var lineRows = rows.filter(function(row){ return row.line === line; });
            if (!lineRows.length) return;
            var sectionTitle = new egret.TextField();
            sectionTitle.text = sectionNames[line];
            sectionTitle.x = 16; sectionTitle.y = y;
            sectionTitle.width = 408; sectionTitle.height = 18;
            sectionTitle.size = 13; sectionTitle.bold = true;
            sectionTitle.textColor = 0xffffff;
            sectionTitle.textAlign = egret.HorizontalAlign.CENTER;
            sectionTitle.verticalAlign = egret.VerticalAlign.MIDDLE;
            soulEvolveRowsLayer.addChild(sectionTitle);
            var leftLine = new egret.Shape();
            leftLine.graphics.lineStyle(1, 0x8ea6c9, 0.6);
            leftLine.graphics.moveTo(16, y + 9); leftLine.graphics.lineTo(155, y + 9);
            soulEvolveRowsLayer.addChild(leftLine);
            var rightLine = new egret.Shape();
            rightLine.graphics.lineStyle(1, 0x8ea6c9, 0.6);
            rightLine.graphics.moveTo(285, y + 9); rightLine.graphics.lineTo(424, y + 9);
            soulEvolveRowsLayer.addChild(rightLine);
            y += 20;

            lineRows.forEach(function(row) {
                if (row.selected) selectedCount++;
                if (row.isMax) maxCount++;
                var item = new egret.Sprite();
                item.x = 16; item.y = y; item.width = 408; item.height = 25;
                item.touchEnabled = true;
                var rowBg = new egret.Shape();
                rowBg.graphics.beginFill(row.selected ? 0x1d3541 : 0x1a2932, 0.9);
                rowBg.graphics.lineStyle(1, row.selected ? 0x718fa2 : 0x405663, 0.7);
                rowBg.graphics.drawRoundRect(0, 0, 408, 25, 5, 5);
                rowBg.graphics.endFill();
                rowBg.touchEnabled = true;
                item.addChild(rowBg);

                var check = new egret.Shape();
                check.graphics.beginFill(row.selected ? 0x2a9b58 : 0x243039, 1);
                check.graphics.lineStyle(1, row.selected ? 0x8df0ae : 0x62717a);
                check.graphics.drawRoundRect(7, 6, 13, 13, 3, 3);
                check.graphics.endFill();
                if (row.selected) {
                    check.graphics.lineStyle(2, 0xffffff);
                    check.graphics.moveTo(10, 12);
                    check.graphics.lineTo(12.5, 14.5);
                    check.graphics.lineTo(17, 9.5);
                }
                check.touchEnabled = false;
                item.addChild(check);

                soulTierIcon(
                    item, 29, 0, row.type, row.value, row.line, 25
                );

                var name = new egret.TextField();
                name.text = row.name;
                name.x = 36; name.y = 0; name.width = 82; name.height = 25;
                name.size = 11; name.textColor = 0xe7edf2;
                name.verticalAlign = egret.VerticalAlign.MIDDLE;
                item.addChild(name);

                var current = new egret.TextField();
                current.text = soulEvolveValueText(row.type, row.value);
                current.x = 116; current.y = 0; current.width = 68; current.height = 25;
                current.size = 11; current.bold = true; current.textColor = 0x6cff62;
                current.textAlign = egret.HorizontalAlign.RIGHT;
                current.verticalAlign = egret.VerticalAlign.MIDDLE;
                item.addChild(current);

                var maximum = new egret.TextField();
                maximum.text = " / " + soulEvolveValueText(row.type, row.max) +
                    (row.isMax ? " 已满" : "");
                maximum.x = 186; maximum.y = 0; maximum.width = 108; maximum.height = 25;
                maximum.size = 10;
                maximum.textColor = row.isMax ? 0xffd65c : 0x9fb3bf;
                maximum.verticalAlign = egret.VerticalAlign.MIDDLE;
                item.addChild(maximum);

                var track = new egret.Shape();
                track.graphics.beginFill(0x0f1c23, 0.9);
                track.graphics.drawRoundRect(300, 16, 95, 4, 2, 2);
                track.graphics.endFill();
                item.addChild(track);
                var ratio = row.max > 0 ? Math.max(0, Math.min(1, row.value / row.max)) : 0;
                var color = soulAttrColor(row.type, row.value, row.line);
                var fill = new egret.Shape();
                fill.graphics.beginFill(color, 1);
                fill.graphics.drawRoundRect(300, 16, Math.max(2, 95 * ratio), 4, 2, 2);
                fill.graphics.endFill();
                item.addChild(fill);

                rowBg.addEventListener(egret.TouchEvent.TOUCH_TAP, function (event) {
                    if (event && event.stopPropagation) event.stopPropagation();
                    if (soulEvolveRunning || row.isMax) return;
                    soulEvolveSelected[row.key] = !row.selected;
                    refreshSoulEvolveUI();
                }, rowBg);
                soulEvolveRowsLayer.addChild(item);
                y += 27;
            });
            y += 3;
        });
        if (soulEvolveStatus) {
            soulEvolveStatus.text = "已选 " + selectedCount + "/" + rows.length +
                " 条，满值 " + maxCount + " 条" + (soulEvolveRunning ? "，淬炼中..." : "");
        }
    }

    function setAllSoulEvolveSelected(selected) {
        if (soulEvolveRunning) return;
        var rows = soulEvolveRows();
        for (var i = 0; i < rows.length; i++) {
            if (!rows[i].isMax) soulEvolveSelected[rows[i].key] = !!selected;
        }
        refreshSoulEvolveUI();
    }

    async function runSoulEvolve() {
        if (soulEvolveRunning) return;
        var info = soulEvolveCardInfo();
        var g = game();
        var model = g && g.SoulCardModel;
        var cfg = g && g.Config && g.Config.SoulCardConfig[info && info.id];
        if (!info || !model || !cfg) {
            if (soulEvolveStatus) soulEvolveStatus.text = "读不到魂卡";
            return;
        }
        var qualityCfg = g.Config.SoulCardQualityConfig[cfg.quality] || {};
        if (!model.isOpenEvolve || !model.isOpenEvolve(cfg.quality)) {
            if (soulEvolveStatus) soulEvolveStatus.text = "品质不足，完美及以上才能淬炼";
            return;
        }

        var initialCard = model.getSoulCardByUid(info.uid);
        if (!initialCard) {
            if (soulEvolveStatus) soulEvolveStatus.text = "读不到魂卡";
            return;
        }
        if ((initialCard.baseQuenchAttr || []).length || (initialCard.awakeQuenchAttr || []).length ||
            (initialCard.divineQuenchAttr || []).length) {
            if (soulEvolveStatus) soulEvolveStatus.text = "请先处理洗练的保留/替换";
            return;
        }

        var chosen = [];
        var allRows = soulEvolveRows();
        var selected = allRows.filter(function (row) { return row.selected; });
        for (var i = 0; i < allRows.length; i++) {
            if (allRows[i].selected && !allRows[i].isMax) chosen.push(allRows[i]);
        }
        if (!selected.length) {
            if (soulEvolveStatus) soulEvolveStatus.text = "未选择任何词条";
            return;
        }
        if (!chosen.length) {
            if (soulEvolveStatus) soulEvolveStatus.text = "所选词条均已满值，无需淬炼";
            return;
        }
        var missingCosts = soulEvolveMissingCosts(qualityCfg);
        if (missingCosts.length) {
            if (soulEvolveStatus) {
                soulEvolveStatus.text = "淬炼材料不足，无法开始：" + soulEvolveCostText(missingCosts);
            }
            return;
        }

        soulEvolveRunning = true;
        var stoppedByError = false;
        for (var ci = 0; ci < chosen.length && soulEvolveRunning; ci++) {
            var row = chosen[ci];
            var guard = 0;
            while (soulEvolveRunning) {
                var card = model.getSoulCardByUid(info.uid);
                if (!card) {
                    if (soulEvolveStatus) soulEvolveStatus.text = "魂卡数据丢失";
                    stoppedByError = true;
                    break;
                }
                var attrs = row.line === 0 ? card.baseAttr : (row.line === 1 ? card.awakeAttr : card.divineAttr);
                var attr = attrs && attrs[row.index];
                if (!attr) {
                    stoppedByError = true;
                    break;
                }
                if (model.getEvolveAttrIsMax(attr.type, cfg.quality, attr.value, row.line)) break;
                var currentMissing = soulEvolveMissingCosts(qualityCfg);
                if (currentMissing.length) {
                    if (soulEvolveStatus) {
                        soulEvolveStatus.text = "淬炼材料不足，已停止：" + soulEvolveCostText(currentMissing);
                    }
                    stoppedByError = true;
                    break;
                }

                var beforeValue = Number(attr.value) || 0;
                if (soulEvolveStatus) {
                    soulEvolveStatus.text = "正在淬炼 " + row.prefix + (row.index + 1) + " " + row.name +
                        "，当前 " + soulEvolveValueText(attr.type, beforeValue) +
                        " / " + soulEvolveValueText(attr.type, row.max);
                }
                try {
                    model.sendSoulCardEvolve(info.uid, row.index, row.line);
                } catch (e) {
                    if (soulEvolveStatus) soulEvolveStatus.text = "淬炼请求失败";
                    stoppedByError = true;
                    break;
                }

                var updated = false;
                for (var wait = 0; wait < 24; wait++) {
                    await sleep(100);
                    card = model.getSoulCardByUid(info.uid);
                    attrs = card && (row.line === 0 ? card.baseAttr : (row.line === 1 ? card.awakeAttr : card.divineAttr));
                    attr = attrs && attrs[row.index];
                    if (attr && Number(attr.value) !== beforeValue) {
                        updated = true;
                        break;
                    }
                }
                refreshSoulEvolveUI();
                if (!updated) {
                    if (soulEvolveStatus) soulEvolveStatus.text = "淬炼没有响应，已停止";
                    stoppedByError = true;
                    break;
                }
                guard++;
                if (guard >= 1000) {
                    if (soulEvolveStatus) soulEvolveStatus.text = "单条达到1000次上限，停止";
                    stoppedByError = true;
                    break;
                }
                await sleep(90);
            }
            if (stoppedByError) break;
        }
        soulEvolveRunning = false;
        refreshSoulEvolveUI();
        if (!stoppedByError && soulEvolveStatus) {
            var latestCard = model.getSoulCardByUid(info.uid);
            var allChosenMax = latestCard && chosen.every(function (row) {
                var attrs = row.line === 0 ? latestCard.baseAttr :
                    (row.line === 1 ? latestCard.awakeAttr : latestCard.divineAttr);
                var attr = attrs && attrs[row.index];
                return attr && model.getEvolveAttrIsMax(attr.type, cfg.quality, attr.value, row.line);
            });
            soulEvolveStatus.text = allChosenMax ?
                "所选词条已全部淬炼满值" : "淬炼已停止，所选词条尚未全部满值";
        }
    }

    function showSoulEvolvePanel() {
        if (!soulEvolvePanel) {
            buildSoulEvolvePanel();
        } else {
            soulCards = loadSoulCards();
            var curUid = findCurrentEvolveUid() || findCurrentQuenchUid();
            if (curUid) {
                for (var ci = 0; ci < soulCards.length; ci++) {
                    if (soulCards[ci].uid === curUid) { soulEvolveCardIndex = ci; break; }
                }
            }
            refreshSoulEvolveUI();
        }
        if (soulEvolvePanel) {
            soulEvolvePanel.visible = true;
            try { if (stage) stage.addChild(soulEvolvePanel); } catch (e) {}
        }
    }

    function buildSoulEvolvePanel() {
        if (!stage || soulEvolvePanel) return;
        soulCards = loadSoulCards();
        if (!soulCards.length) { log("没有读到镶嵌的魂卡"); return; }
        var curUid = findCurrentEvolveUid() || findCurrentQuenchUid();
        soulEvolveCardIndex = 0;
        if (curUid) {
            for (var ci = 0; ci < soulCards.length; ci++) {
                if (soulCards[ci].uid === curUid) { soulEvolveCardIndex = ci; break; }
            }
        }
        soulEvolveSelected = {};

        soulEvolvePanel = new egret.Sprite();
        soulEvolvePanel.width = 440;
        soulEvolvePanel.height = 650;
        soulEvolvePanel.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(0x142124, 0.98);
        bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, 440, 650, 12, 12);
        bg.graphics.endFill();
        bg.touchEnabled = true;
        soulEvolvePanel.addChild(bg);

        var title = new egret.TextField();
        title.text = "魂卡淬炼（属性提升）";
        title.x = 16;
        title.y = 8;
        title.width = 270;
        title.height = 28;
        title.size = 19;
        title.bold = true;
        title.textColor = 0xffe6a8;
        soulEvolvePanel.addChild(title);
        var evolveHelp = soulBtn(soulEvolvePanel, "?", 306, 6, 56, 30, function () {
            openFeatureHelp("魂卡");
        }, 0x344638, 0x6f9a79, 0xdfffe5);
        evolveHelp.label.size = 18;
        soulBtn(soulEvolvePanel, "关闭", 370, 6, 60, 30, function () {
            soulEvolveRunning = false;
            soulEvolvePanel.visible = false;
        }, 0x343b32, 0x6c7467, 0xddd8ca);

        var cardPick = soulBtn(soulEvolvePanel, "", 16, 42, 408, 34, function () {
            if (soulEvolveRunning) return;
            soulCardIndex = soulEvolveCardIndex;
            soulPickCard(function (idx) {
                soulEvolveCardIndex = idx;
                soulEvolveSelected = {};
                refreshSoulEvolveUI();
            });
        }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulEvolveCardBtn = cardPick.label;

        var hint = new egret.TextField();
        hint.text = "默认全选；按顺序逐条淬炼，当前词条满值后自动切换下一条";
        hint.x = 16;
        hint.y = 80;
        hint.width = 408;
        hint.height = 22;
        hint.size = 11;
        hint.textColor = 0xaabac2;
        soulEvolvePanel.addChild(hint);

        soulEvolveRowsLayer = new egret.Sprite();
        soulEvolveRowsLayer.x = 0;
        soulEvolveRowsLayer.y = 105;
        soulEvolveRowsLayer.width = 440;
        soulEvolveRowsLayer.height = 344;
        soulEvolvePanel.addChild(soulEvolveRowsLayer);

        soulBtn(soulEvolvePanel, "全选", 16, 456, 200, 30, function () { setAllSoulEvolveSelected(true); }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulBtn(soulEvolvePanel, "全不选", 228, 456, 196, 30, function () { setAllSoulEvolveSelected(false); }, 0x1b2a25, 0x587064, 0xf3ead2);
        soulBtn(soulEvolvePanel, "开始淬炼所选", 16, 496, 408, 34, runSoulEvolve, 0x35d86f, 0x7cf2a2, 0xffffff);
        soulBtn(soulEvolvePanel, "停止", 16, 534, 408, 30, function () {
            soulEvolveRunning = false;
            if (soulEvolveStatus) soulEvolveStatus.text = "已停止";
        }, 0x7a3b30, 0xe18e7c, 0xffd6cb);

        soulEvolveStatus = new egret.TextField();
        soulEvolveStatus.text = "就绪";
        soulEvolveStatus.x = 16;
        soulEvolveStatus.y = 574;
        soulEvolveStatus.width = 408;
        soulEvolveStatus.height = 62;
        soulEvolveStatus.size = 12;
        soulEvolveStatus.lineSpacing = 2;
        soulEvolveStatus.wordWrap = true;
        soulEvolveStatus.textColor = 0x9fd8ff;
        soulEvolvePanel.addChild(soulEvolveStatus);

        refreshSoulEvolveUI();
        soulEvolvePanel.scaleX = SOUL_PANEL_SCALE;
        soulEvolvePanel.scaleY = SOUL_PANEL_SCALE;
        soulEvolvePanel.x = Math.max(8, (stage.stageWidth - 440 * SOUL_PANEL_SCALE) / 2);
        soulEvolvePanel.y = Math.max(12, (stage.stageHeight - 650 * SOUL_PANEL_SCALE) / 2);
        soulEvolvePanel.visible = false;
        stage.addChild(soulEvolvePanel);

        var drag = false, dragX = 0, dragY = 0;
        soulEvolvePanel.addEventListener(egret.TouchEvent.TOUCH_BEGIN, function (e) {
            if (e.stageY - soulEvolvePanel.y < 44 * SOUL_PANEL_SCALE) {
                drag = true;
                dragX = e.stageX - soulEvolvePanel.x;
                dragY = e.stageY - soulEvolvePanel.y;
            }
        }, soulEvolvePanel);
        soulEvolvePanel.addEventListener(egret.TouchEvent.TOUCH_MOVE, function (e) {
            if (!drag) return;
            soulEvolvePanel.x = Math.max(0, Math.min(stage.stageWidth - soulEvolvePanel.width * SOUL_PANEL_SCALE, e.stageX - dragX));
            soulEvolvePanel.y = Math.max(0, Math.min(stage.stageHeight - soulEvolvePanel.height * SOUL_PANEL_SCALE, e.stageY - dragY));
        }, soulEvolvePanel);
        soulEvolvePanel.addEventListener(egret.TouchEvent.TOUCH_END, function () { drag = false; }, soulEvolvePanel);
        log("魂卡淬炼面板已就绪，镶嵌卡 " + soulCards.length + " 张");
    }

    function showPetPanel() {
        if (!petPanel) buildPetPanel();
        if (petPanel) {
            petPanel.visible = true;
            try { if (stage) stage.addChild(petPanel); } catch (e) {}
        }
    }

    // ---------- 魂卡洗练 ----------
    var soulCards = [], soulCardIndex = 0;
    var soulBaseOpts = [], soulAwakeOpts = [], soulDivineOpts = [];
    var soulTargetBase = 0, soulTargetAwake = 0, soulTargetDivine = 0, soulDivineMin = 3;
    var soulPanel = null, soulCardBtn = null, soulBaseBtn = null, soulAwakeBtn = null, soulDivineBtn = null, soulMinBtn = null;
    var soulAttrCur = null, soulAttrNew = null, soulAttrsLayer = null, soulStatus = null;
    var soulRefineLocks = { base: [], awake: [] };
    var soulRunning = false;
    var soulEvolvePanel = null, soulEvolveCardBtn = null, soulEvolveRowsLayer = null, soulEvolveStatus = null;
    var soulEvolveCardIndex = 0, soulEvolveSelected = {}, soulEvolveRunning = false;

    function soulT(id) { try { return win.OpenBoxUtil.ConvertLanguageToText(id); } catch(e){ return id; } }
    function einherjarAttributeConfig(type) {
        var g = game();
        return g && g.Config && g.Config.KnightsAttributeConfig &&
            g.Config.KnightsAttributeConfig[type] || null;
    }
    function einherjarAttrName(type) {
        var attr = einherjarAttributeConfig(type);
        if (!attr) return "属性" + type;
        try {
            return String(win.OpenBoxUtil.ConvertLanguageToText(attr.name));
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
        return attr
            ? einherjarAttrName(attr.type) + " +" +
                einherjarAttrValue(attr.type, attr.value)
            : "";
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
    function soulAttrName(type) { var g = game(); var c = g && g.Config && g.Config.KnightsAttributeConfig[type]; return soulT(c && c.name); }
    function soulIsTop(type, value, line) {
        try {
            return game().SoulCardModel.getIsTopAttrValue(type, value, line);
        } catch (e) {
            return false;
        }
    }
    var SOUL_TIER_COLORS = [
        0x9aa7b2, 0x39d778, 0x3aa6ff, 0xb45cff,
        0xff9f1c, 0xff4f5e, 0xffd84d
    ];
    function soulTierImageName(type, value, line) {
        var g = game();
        var model = g && g.SoulCardModel;
        try {
            if (model && typeof model.getSoulCardAttrTierImage === "function") {
                return String(model.getSoulCardAttrTierImage(
                    Number(type), Number(value), Number(line)
                ) || "");
            }
        } catch (e) {}
        return "";
    }
    function soulTierIndex(type, value, line) {
        var g = game();
        try {
            var matched = /dian([1-7])/.exec(
                soulTierImageName(type, value, line)
            );
            if (matched) return Number(matched[1]) - 1;
        } catch (e) {}
        try {
            var table = g.Config.SoulCardEntryColorConfig &&
                g.Config.SoulCardEntryColorConfig[Number(type)];
            if (!table) return 0;
            var keys = Object.keys(table).map(Number).sort(function(a, b){ return a - b; });
            if (!keys.length) return 0;
            var first = table[keys[0]], last = table[keys[keys.length - 1]];
            var min = Number(line === 0 ? first.min : line === 1 ? first.awakeMin : first.divineMin);
            var max = Number(line === 0 ? last.max : line === 1 ? last.awakeMax : last.divineMax);
            if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return 0;
            var ratio = (Number(value) - min) / (max - min);
            var thresholds = g.Config.SoulCardBaseConfig &&
                g.Config.SoulCardBaseConfig.entryColor || [];
            for (var i = thresholds.length - 1; i >= 0; i--) {
                if (ratio >= Number(thresholds[i])) return i;
            }
        } catch (e) {}
        return 0;
    }
    function soulAttrColor(type, value, line) {
        return SOUL_TIER_COLORS[
            Math.max(0, Math.min(
                SOUL_TIER_COLORS.length - 1,
                soulTierIndex(type, value, line)
            ))
        ];
    }
    function soulTierIcon(parent, x, rowY, type, value, line, rowHeight) {
        var imageName = soulTierImageName(type, value, line);
        if (imageName) {
            try {
                var icon = win.eui && win.eui.Image
                    ? new win.eui.Image()
                    : new egret.Bitmap();
                icon.source = imageName;
                icon.width = 11;
                icon.height = 11;
                icon.x = x - 5;
                icon.y = rowY + (rowHeight - 11) / 2;
                icon.touchEnabled = false;
                parent.addChild(icon);
                return;
            } catch (e) {}
        }
        try {
            var resources = win.RES || (typeof RES !== "undefined" ? RES : null);
            var texture = resources && resources.getRes
                ? resources.getRes(imageName)
                : null;
            if (texture) {
                var icon = new egret.Bitmap(texture);
                var sourceWidth = Number(texture.textureWidth) || 25;
                var scale = 11 / sourceWidth;
                icon.scaleX = icon.scaleY = scale;
                icon.x = x - 5;
                icon.y = rowY + (rowHeight - 11) / 2;
                icon.touchEnabled = false;
                parent.addChild(icon);
                return;
            }
        } catch (e) {}
        var shape = new egret.Shape();
        shape.graphics.beginFill(soulAttrColor(type, value, line));
        shape.graphics.drawCircle(x, rowY + rowHeight / 2, 3.5);
        shape.graphics.endFill();
        shape.touchEnabled = false;
        parent.addChild(shape);
    }
    function soulAttrValueText(value) {
        return (Number(value || 0) / 100).toFixed(2) + "%";
    }

    function computeSoulRefineLocks(card, pendingBase, pendingAwake, baseTarget, awakeTarget, maxLock) {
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

        // 先锁下面觉醒魂力中的红色目标词条。
        for (var i = 0; i < awakeSource.length; i++) {
            var awakeAttr = awakeSource[i];
            if (
                awakeAttr &&
                awakeAttr.type === awakeTarget &&
                soulIsTop(awakeAttr.type, awakeAttr.value, 1)
            ) {
                addAwake(i);
            }
        }

        // 只有下面4条已全部锁满，才锁上面第一条红色目标词条。
        if (awakeLock.length >= awakeSource.length && baseLock.length < 1) {
            for (var bi = 0; bi < baseSource.length; bi++) {
                var baseAttr = baseSource[bi];
                if (
                    baseAttr &&
                    baseAttr.type === baseTarget &&
                    soulIsTop(baseAttr.type, baseAttr.value, 0) &&
                    awakeLock.length + baseLock.length < maxLock
                ) {
                    addBase(bi);
                    break;
                }
            }
        }
        return { base: baseLock, awake: awakeLock };
    }

    function findCurrentQuenchPanel() {
        if (!stage) return 0;
        var found = null;
        function find(node) {
            if (!node || found) return;
            try { if (node.skinName === "SoulCardQuenchingPanelSkin") { found = node; return; } } catch (e) {}
            for (var i = 0; i < (node.numChildren || 0); i++) find(node.getChildAt(i));
        }
        find(stage);
        return found;
    }

    function findCurrentQuenchUid() {
        var found = findCurrentQuenchPanel();
        return found ? (found._uid || 0) : 0;
    }

    function syncNativeSoulLocks(baseLocks, awakeLocks) {
        var panel = findCurrentQuenchPanel();
        if (!panel) return false;
        baseLocks = baseLocks || [];
        awakeLocks = awakeLocks || [];
        panel.baseAttrLockPos = {};
        panel.awakeAttrLosckPos = {};
        baseLocks.forEach(function(index){ panel.baseAttrLockPos[index] = true; });
        awakeLocks.forEach(function(index){ panel.awakeAttrLosckPos[index] = true; });
        panel.lockAttrCount = baseLocks.length + awakeLocks.length;
        try {
            if (typeof panel.refreshUI === "function") {
                panel.refreshUI(panel._uid, false);
            } else if (typeof panel.upDateInfoUI === "function") {
                panel.upDateInfoUI();
            }
        } catch (e) {}
        return true;
    }

    function loadSoulCards() {
        var g = game(); if (!g) return [];
        var model = g.SoulCardModel; if (!model) return [];
        var base = model._baseInfo; if (!base || !base.pages) return [];
        var result = [], pk = Object.keys(base.pages);
        for (var i = 0; i < pk.length; i++) {
            var page = base.pages[pk[i]]; var equips = page && page.equips; if (!equips) continue;
            var sk = Object.keys(equips);
            for (var j = 0; j < sk.length; j++) {
                var uid = equips[sk[j]]; if (!uid) continue;
                var card = model.getSoulCardByUid(uid); if (!card) continue;
                var c2 = g.Config.SoulCardConfig[card.id];
                result.push({ page: Number(pk[i]), uid: uid, id: card.id, name: soulT(c2 && c2.nameDesc), lv: card.lv||0, star: card.starLv||0 });
            }
        }
        return result;
    }

    function soulMakeOpts(baseId) {
        if (!baseId) return [];
        var g = game(); var vc = g.Config.SoulCardEntryValueConfig[baseId];
        return (vc && vc.entryAttr || []).map(function(a){ return { type: a.id, name: soulAttrName(a.id) }; });
    }

    function loadSoulCardOptions() {
        if (!soulCards.length) return;
        var g = game(); var c = soulCards[soulCardIndex];
        var card = g.SoulCardModel.getSoulCardByUid(c.uid); if (!card) return;
        var entry = g.Config.SoulCardEntryConfig[card.id] || {};
        soulBaseOpts = soulMakeOpts(entry.normalEntryBase);
        soulAwakeOpts = soulMakeOpts(entry.awakeEntryBase);
        soulDivineOpts = soulMakeOpts(entry.divineEntryBase);
        soulTargetBase = soulBaseOpts[0] ? soulBaseOpts[0].type : 0;
        soulTargetAwake = soulAwakeOpts[0] ? soulAwakeOpts[0].type : 0;
        soulTargetDivine = soulDivineOpts[0] ? soulDivineOpts[0].type : 0;
        soulRefineLocks.base = [];
        soulRefineLocks.awake = [];
        syncNativeSoulLocks([], []);
    }

    function soulCycle(arr, cur) {
        if (!arr.length) return 0;
        var idx = -1;
        for (var i = 0; i < arr.length; i++) if (arr[i].type === cur) { idx = i; break; }
        return arr[(idx + 1) % arr.length].type;
    }
    function soulNameOf(arr, type) {
        for (var i = 0; i < arr.length; i++) if (arr[i].type === type) return arr[i].name;
        return "?";
    }

    function renderSoulAttrs() {
        if (!soulAttrsLayer || !soulCards.length) return;
        var g = game(); var card = soulCards[soulCardIndex];
        var c = g.SoulCardModel.getSoulCardByUid(card.uid); if (!c) return;
        soulAttrsLayer.removeChildren();

        var rowHeight = 20;
        var layerWidth = 400;
        var y = 0;
        var sections = [
            { name: "魂力", line: 0, cur: c.baseAttr || [], next: c.baseQuenchAttr || [], locks: soulRefineLocks.base },
            { name: "觉醒魂力", line: 1, cur: c.awakeAttr || [], next: c.awakeQuenchAttr || [], locks: soulRefineLocks.awake },
            { name: "天赐", line: 2, cur: c.divineAttr || [], next: c.divineQuenchAttr || [], locks: [] }
        ];

        function text(parent, value, x, rowY, w, color, align) {
            var label = new egret.TextField();
            label.text = value; label.x = x; label.y = rowY;
            label.width = w; label.height = rowHeight;
            label.size = 11; label.textColor = color;
            label.textAlign = align || egret.HorizontalAlign.LEFT;
            label.verticalAlign = egret.VerticalAlign.MIDDLE;
            label.touchEnabled = false;
            parent.addChild(label);
            return label;
        }
        function dot(parent, x, rowY, color) {
            var shape = new egret.Shape();
            shape.graphics.beginFill(color);
            shape.graphics.drawCircle(x, rowY + rowHeight / 2, 3.5);
            shape.graphics.endFill();
            shape.touchEnabled = false;
            parent.addChild(shape);
        }
        function lock(parent, rowY) {
            var shape = new egret.Shape();
            shape.graphics.lineStyle(1, 0xd7e3e9);
            shape.graphics.moveTo(5, rowY + 9);
            shape.graphics.lineTo(5, rowY + 5);
            shape.graphics.lineTo(11, rowY + 5);
            shape.graphics.lineTo(11, rowY + 9);
            shape.graphics.beginFill(0xd7e3e9);
            shape.graphics.drawRoundRect(3, rowY + 9, 10, 7, 2, 2);
            shape.graphics.endFill();
            shape.touchEnabled = false;
            parent.addChild(shape);
        }
        function attrCell(parent, attr, rowY, line, x, locked) {
            if (!attr) return;
            if (locked) lock(parent, rowY);
            soulTierIcon(
                parent, x + 5, rowY, attr.type, attr.value, line, rowHeight
            );
            text(
                parent, soulAttrName(attr.type),
                x + 14, rowY, 82, 0xe7edf2
            );
            text(
                parent,
                soulAttrValueText(attr.value),
                x + 96,
                rowY,
                58,
                0x6cff62,
                egret.HorizontalAlign.RIGHT
            );
        }

        sections.forEach(function(section) {
            var length = Math.max(section.cur.length, section.next.length);
            if (!length) return;
            var sectionHeight = 24 + length * rowHeight;
            var panelBg = new egret.Shape();
            panelBg.graphics.beginFill(0x1c3342, 0.78);
            panelBg.graphics.lineStyle(1, 0x7896aa, 0.25);
            panelBg.graphics.drawRoundRect(0, y, layerWidth, sectionHeight, 6, 6);
            panelBg.graphics.endFill();
            soulAttrsLayer.addChild(panelBg);

            var title = text(
                soulAttrsLayer, section.name, 120, y + 2, 160,
                0xffffff, egret.HorizontalAlign.CENTER
            );
            title.size = 13; title.bold = true;
            var lineLeft = new egret.Shape();
            lineLeft.graphics.lineStyle(1, 0x8ea6c9, 0.65);
            lineLeft.graphics.moveTo(18, y + 13);
            lineLeft.graphics.lineTo(112, y + 13);
            soulAttrsLayer.addChild(lineLeft);
            var lineRight = new egret.Shape();
            lineRight.graphics.lineStyle(1, 0x8ea6c9, 0.65);
            lineRight.graphics.moveTo(288, y + 13);
            lineRight.graphics.lineTo(382, y + 13);
            soulAttrsLayer.addChild(lineRight);

            for (var i = 0; i < length; i++) {
                var rowY = y + 24 + i * rowHeight;
                var row = new egret.Sprite();
                row.y = rowY;
                soulAttrsLayer.addChild(row);
                attrCell(
                    row, section.cur[i], 0, section.line, 16,
                    section.locks.indexOf(i) >= 0
                );
                text(
                    row, "→", 178, 0, 18, 0x35f08b,
                    egret.HorizontalAlign.CENTER
                ).bold = true;
                attrCell(row, section.next[i], 0, section.line, 202, false);
            }
            y += sectionHeight + 4;
        });
    }

    async function runSoulRefine() {
        if (soulRunning) return;
        soulRunning = true;
        var g = game(); var model = g.SoulCardModel;
        var cardInfo = soulCards[soulCardIndex]; var uid = cardInfo.uid;
        var tb = soulTargetBase, ta = soulTargetAwake;
        var baseLock = [], awakeLock = [], rounds = 0;
        var qc = g.Config.SoulCardQualityConfig[g.Config.SoulCardConfig[cardInfo.id].quality] || {};
        var maxLock = Number(qc.entryLockCountLimit) || 0;
        while (soulRunning) {
            var c = model.getSoulCardByUid(uid); if (!c) break;
            var bq = c.baseQuenchAttr || [], aq = c.awakeQuenchAttr || [];
            var awakeTotal = (c.awakeAttr || []).length;
            var locks = computeSoulRefineLocks(c, bq, aq, tb, ta, maxLock);
            baseLock = locks.base;
            awakeLock = locks.awake;
            soulRefineLocks.base = baseLock.slice();
            soulRefineLocks.awake = awakeLock.slice();
            syncNativeSoulLocks(baseLock, awakeLock);
            renderSoulAttrs();
            model.sendSoulCardQuenchSelect(uid, 0, false);
            await sleep(300);
            c = model.getSoulCardByUid(uid);
            var baseArr = c.baseAttr || [], awakeArr = c.awakeAttr || [];
            var baseRight = baseArr.filter(function(a){ return a.type === tb; }).length;
            var awakeRight = awakeArr.filter(function(a){ return a.type === ta; }).length;
            renderSoulAttrs();
            if (soulStatus) soulStatus.text = "魂力+觉醒 第" + rounds + "次 | 优先锁 觉" + awakeLock.length + "/" + awakeTotal + " 魂" + baseLock.length + " | 类型对 魂" + baseRight + "/" + baseArr.length;
            if (baseRight === baseArr.length && awakeRight === awakeArr.length) {
                soulRefineLocks.base = [];
                soulRefineLocks.awake = [];
                syncNativeSoulLocks([], []);
                renderSoulAttrs();
                if (soulStatus) soulStatus.text = "魂力+觉醒 完成！共 " + rounds + " 次";
                break;
            }
            model.sendSoulCardQuench(uid, false, baseLock.slice(), awakeLock.slice(), false);
            rounds++;
            if (rounds >= 8000) break;
            await sleep(300);
            renderSoulAttrs();
        }
        soulRunning = false;
    }

    async function runSoulDivine() {
        if (soulRunning) return;
        if (!soulDivineOpts.length) { if (soulStatus) soulStatus.text = "此卡无天赐"; return; }
        soulRunning = true;
        var g = game(); var model = g.SoulCardModel;
        var uid = soulCards[soulCardIndex].uid;
        var td = soulTargetDivine, minCount = soulDivineMin, rounds = 0;
        soulRefineLocks.base = [];
        soulRefineLocks.awake = [];
        syncNativeSoulLocks([], []);
        renderSoulAttrs();
        while (soulRunning) {
            model.sendSoulCardDivine(uid);
            await sleep(320);
            var c = model.getSoulCardByUid(uid); if (!c) break;
            var dq = c.divineQuenchAttr || [];
            var okCount = dq.filter(function(a){ return a.type === td; }).length;
            renderSoulAttrs();
            if (soulStatus) soulStatus.text = "天赐 第" + rounds + "次 | 目标" + okCount + "/" + dq.length + "(需≥" + minCount + "，不判断颜色)";
            if (okCount >= minCount) { model.sendSoulCardDivineSelect(uid, 0); await sleep(200); renderSoulAttrs(); if (soulStatus) soulStatus.text = "天赐 达成！"; break; }
            model.sendSoulCardDivineSelect(uid, -1);
            rounds++;
            if (rounds >= 20000) break;
            await sleep(300);
        }
        soulRunning = false;
    }

    function showEinherjarRefinePanelEgret() {
        if (!stage || !egret) throw new Error("游戏界面尚未加载");
        var g = game();
        var model = g && g.EinherjarModel;
        if (!model || !model.einherjarInfo) {
            log("战魂数据未加载，请先进入战魂页面");
            return;
        }
        var heroes = model.getHeroList ? model.getHeroList() : [];
        if (!heroes.length) {
            log("没有读取到战魂");
            return;
        }
        var old = stage.getChildByName &&
            stage.getChildByName("JQEinherjarRefineEgret");
        if (old) stage.removeChild(old);
        var settingKey = "jq_einherjar_star_lock_v1";
        var saved = {};
        try {
            saved = JSON.parse(win.localStorage.getItem(settingKey) || "{}");
        } catch (e) {}
        var starThreshold = Number(saved.starThreshold) === 8 ? 8 : 7;
        var wearing = model.getWearingEinherjarInfo
            ? model.getWearingEinherjarInfo()
            : null;
        var heroIndex = Math.max(0, heroes.findIndex(function(hero) {
            return wearing && Number(hero.uid) === Number(wearing.uid);
        }));
        var running = false;
        var runToken = 0;

        function heroLabel(hero) {
            var cfg = g.Config.EinherjarConfig[hero.id] || {};
            return soulT(cfg.name) + " · 品质" + hero.quality +
                " · " + (hero.attrLocal || []).length + "/" +
                hero.refineMaxLevel +
                (wearing && Number(wearing.uid) === Number(hero.uid)
                    ? " · 已穿戴" : "");
        }
        function currentHero() {
            var item = heroes[heroIndex];
            return item && model.getHero ? model.getHero(item.uid) : null;
        }
        function isAllowed(attr) {
            return Number(attr && attr.starLv) >= starThreshold;
        }
        function starLabel(star) {
            star = Number(star);
            return star === 7 ? "红星" :
                (star === 8 ? "彩星" : star + "星");
        }

        var panel = new egret.Sprite();
        panel.name = "JQEinherjarRefineEgret";
        panel.width = 620;
        panel.height = 820;
        panel.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(0x142124, 0.995);
        bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, 620, 820, 14, 14);
        bg.graphics.endFill();
        panel.addChild(bg);
        var title = new egret.TextField();
        title.text = "战魂洗练";
        title.x = 20; title.y = 10; title.width = 430; title.height = 40;
        title.size = 25; title.bold = true; title.textColor = 0xffe6a8;
        panel.addChild(title);
        soulBtn(panel, "关闭", 522, 8, 78, 40, function() {
            runToken++;
            running = false;
            if (panel.parent) panel.parent.removeChild(panel);
        }, 0x4a2e29, 0xa1665b, 0xffd6cb);

        var starButton = soulBtn(panel, "", 20, 60, 280, 42, function() {
            if (running) return;
            soulPick(
                "选择锁定星级",
                [
                    { value: 7, label: "红星及以上（保留7、8星）" },
                    { value: 8, label: "彩星（只保留8星）" }
                ],
                starThreshold,
                function(value) {
                    starThreshold = Number(value) === 8 ? 8 : 7;
                    starButton.label.text =
                        "锁定：" + (starThreshold === 8
                            ? "彩星（8星）" : "红星及以上")
                        + "  ▾";
                    try {
                        win.localStorage.setItem(
                            settingKey,
                            JSON.stringify({ starThreshold: starThreshold })
                        );
                    } catch (e) {}
                    renderHero();
                }
            );
        }, 0x28362b, 0x6f9176, 0xe9f4e9);
        starButton.label.text = "锁定：" +
            (starThreshold === 8 ? "彩星（8星）" : "红星及以上") + "  ▾";

        var heroButton = soulBtn(panel, "", 320, 60, 280, 42, function() {
            if (running) return;
            soulPick(
                "选择战魂",
                heroes.map(function(hero, index) {
                    return { value: index, label: heroLabel(hero) };
                }),
                heroIndex,
                function(index) {
                    heroIndex = Number(index) || 0;
                    heroButton.label.text =
                        "战魂：" + heroLabel(heroes[heroIndex]) + "  ▾";
                    renderHero();
                }
            );
        }, 0x28362b, 0x6f9176, 0xe9f4e9);
        heroButton.label.text =
            "战魂：" + heroLabel(heroes[heroIndex]) + "  ▾";

        var attrsText = new egret.TextField();
        attrsText.x = 22; attrsText.y = 116;
        attrsText.width = 576; attrsText.height = 474;
        attrsText.size = 13; attrsText.lineSpacing = 7;
        attrsText.wordWrap = true; attrsText.textColor = 0xe7edf2;
        panel.addChild(attrsText);
        var status = new egret.TextField();
        status.x = 22; status.y = 602;
        status.width = 576; status.height = 68;
        status.size = 14; status.lineSpacing = 3;
        status.wordWrap = true; status.textColor = 0x9fd8ff;
        status.text = "就绪";
        panel.addChild(status);
        var startButton = soulBtn(
            panel, "开始战魂洗练", 20, 690, 280, 50,
            function() { run(); }, 0x28653e, 0x8ecf9b, 0xeaffed
        );
        soulBtn(
            panel, "停止", 320, 690, 280, 50,
            function() {
                runToken++;
                running = false;
                status.text = "已停止";
            }, 0x7a3b30, 0xe18e7c, 0xffd6cb
        );

        function renderHero() {
            var hero = currentHero();
            if (!hero) {
                attrsText.text = "没有选择战魂";
                return;
            }
            var rows = (hero.attrLocal || []).slice().sort(function(a, b) {
                return Number(a.serverAttrIndex) -
                    Number(b.serverAttrIndex);
            });
            attrsText.text = rows.map(function(attr, index) {
                return (attr.serverAttrIndex != null
                    ? attr.serverAttrIndex + 1 : index + 1) + ". " +
                    einherjarAttrText(
                        attr.mainAttrList && attr.mainAttrList[0]
                    ) + "   " + starLabel(attr.starLv) +
                    (attr.isLock ? " · 已锁" : "");
            }).join("\n") ||
                "暂无属性，将从第1条开始洗练。";
        }

        function itemCount(id) {
            try {
                return Number(g.OpenBoxModel.getItemCountById(id)) || 0;
            } catch (e) { return 0; }
        }
        function hasCost(cost) {
            return !!cost && Number(cost.id) > 0 &&
                Number(cost.count) > 0 &&
                itemCount(cost.id) >= Number(cost.count);
        }
        function refineCost(hero) {
            try {
                return g.Config.EinherjarRefineConfig[
                    (hero.attrLocal || []).length
                ][hero.quality].refineCost[0];
            } catch (e) { return null; }
        }
        function rollbackCostMap(hero, attrs) {
            var result = {};
            attrs.forEach(function(attr) {
                var cfg = g.Config.EinherjarRefineStarConfig[
                    attr.starLv
                ] && g.Config.EinherjarRefineStarConfig[
                    attr.starLv
                ][hero.quality];
                var cost = cfg && cfg.rollBackCost &&
                    cfg.rollBackCost[0];
                result[attr.serverAttrIndex] = hasCost(cost) ? 0 : 1;
            });
            return result;
        }

        async function run() {
            if (running) return;
            var hero = currentHero();
            if (!hero) return;
            running = true;
            var token = ++runToken;
            var uid = Number(hero.uid);
            var rounds = 0;
            startButton.label.text = "停止战魂洗练";
            while (running && token === runToken) {
                hero = model.getHero(uid);
                if (!hero) {
                    status.text = "战魂数据已丢失，停止";
                    break;
                }
                var attrs = hero.attrLocal || [];
                var maxLevel = Number(hero.refineMaxLevel) || 10;
                renderHero();
                if (attrs.length >= maxLevel) {
                    var low = attrs.filter(function(attr) {
                        return !isAllowed(attr);
                    });
                    if (!low.length) {
                        status.text = "完成：已达到 " + attrs.length +
                            " 条目标星（红星 " +
                            attrs.filter(function(attr) {
                                return Number(attr.starLv) === 7;
                            }).length + "，彩星 " +
                            attrs.filter(function(attr) {
                                return Number(attr.starLv) === 8;
                            }).length + "）";
                        break;
                    }
                    var lockedLow = low.filter(function(attr) {
                        return attr.isLock;
                    });
                    for (var li = 0; li < lockedLow.length && running; li++) {
                        var row = lockedLow[li];
                        model.clickChangeRefiningLock(
                            uid, row.serverAttrIndex
                        );
                        await einherjarWaitFor(function() {
                            var next = model.getHero(uid) || {};
                            var current = (next.attrLocal || []).filter(
                                function(attr) {
                                    return Number(attr.serverAttrIndex) ===
                                        Number(row.serverAttrIndex);
                                }
                            )[0];
                            return current && !current.isLock;
                        }, 3000);
                    }
                    if (!running || token !== runToken) break;
                    hero = model.getHero(uid);
                    low = (hero.attrLocal || []).filter(function(attr) {
                        return !isAllowed(attr) && !attr.isLock;
                    });
                    if (!low.length) {
                        status.text =
                            "存在无法解锁的非目标星，请手动处理";
                        break;
                    }
                    var costMap = rollbackCostMap(hero, low);
                    var before = (hero.attrLocal || []).length;
                    status.text = "返洗 " + low.length +
                        " 条非目标星结果";
                    model.requestBackRefining(uid, costMap);
                    var removed = await einherjarWaitFor(function() {
                        var next = model.getHero(uid);
                        return next &&
                            next.attrLocal.length < before;
                    }, 8000);
                    if (!removed) {
                        status.text = "返洗未完成，已停止";
                        break;
                    }
                    continue;
                }
                var cost = refineCost(hero);
                if (!hasCost(cost)) {
                    status.text = "洗练材料不足，已停止";
                    break;
                }
                var beforeCount = attrs.length;
                status.text = "正在洗第 " +
                    (beforeCount + 1) + "/" + maxLevel + " 条";
                model.requestRefining(uid);
                var added = await einherjarWaitFor(function() {
                    var next = model.getHero(uid);
                    return next &&
                        next.attrLocal.length > beforeCount;
                }, 8000);
                if (!added) {
                    status.text = "新增属性未返回，已停止";
                    break;
                }
                var refreshed = model.getHero(uid);
                var addedAttr = refreshed.attrLocal[beforeCount];
                rounds++;
                if (addedAttr && isAllowed(addedAttr) &&
                    !addedAttr.isLock) {
                    model.clickChangeRefiningLock(
                        uid, addedAttr.serverAttrIndex
                    );
                    await einherjarWaitFor(function() {
                        var next = model.getHero(uid) || {};
                        var current = (next.attrLocal || []).filter(
                            function(attr) {
                                return Number(attr.serverAttrIndex) ===
                                    Number(addedAttr.serverAttrIndex);
                            }
                        )[0];
                        return current && current.isLock;
                    }, 3000);
                }
                status.text = "已完成 " + rounds +
                    " 次，当前 " + refreshed.attrLocal.length +
                    "/" + maxLevel + " 条";
                renderHero();
                await sleep(160);
            }
            running = false;
            startButton.label.text = "开始战魂洗练";
            renderHero();
        }

        panel.x = Math.max(4, Math.round((stage.stageWidth - 620) / 2));
        panel.y = Math.max(8, Math.round((stage.stageHeight - 820) / 2));
        stage.addChild(panel);
        [egret.TouchEvent.TOUCH_BEGIN, egret.TouchEvent.TOUCH_MOVE,
         egret.TouchEvent.TOUCH_END, egret.TouchEvent.TOUCH_TAP]
            .forEach(function(type) {
                panel.addEventListener(type, function(event) {
                    event.stopPropagation();
                }, null);
            });
        renderHero();
    }

    function showEinherjarColorPanelEgret() {
        if (!stage || !egret) throw new Error("游戏界面尚未加载");
        var g = game();
        var model = g && g.EinherjarModel;
        if (!model || !model.einherjarInfo) {
            log("战魂数据未加载，请先进入战魂页面");
            return;
        }
        var heroes = model.getHeroList ? model.getHeroList() : [];
        var eligible = heroes.filter(function(hero) {
            return (hero.attrLocal || []).some(function(attr) {
                return Number(attr.starLv) === 8 &&
                    !!model.getRefineResetState(
                        hero.uid, attr.serverAttrIndex
                    );
            });
        });
        if (!eligible.length) {
            log("没有可进行彩星洗练的战魂");
            return;
        }
        var old = stage.getChildByName &&
            stage.getChildByName("JQEinherjarColorEgret");
        if (old) stage.removeChild(old);
        var settingKey = "jq_einherjar_color_refine_v1";
        var saved = {};
        try {
            saved = JSON.parse(win.localStorage.getItem(settingKey) || "{}");
        } catch (e) {}
        function buildPool(group) {
            var pool = g.Config.EinherjarRefineValueConfig &&
                g.Config.EinherjarRefineValueConfig[group] || {};
            return Object.keys(pool).map(function(type) {
                var cfg = g.Config.KnightsAttributeConfig &&
                    g.Config.KnightsAttributeConfig[type];
                return cfg && cfg.name
                    ? {
                        type: Number(type),
                        name: einherjarAttrName(Number(type)),
                        cfg: cfg
                    }
                    : null;
            }).filter(Boolean).sort(function(a, b) {
                return Number(a.cfg.showOrder || 0) -
                    Number(b.cfg.showOrder || 0) || a.type - b.type;
            });
        }
        var mainAttrs = buildPool(1);
        var subAttrs = buildPool(2);
        if (!mainAttrs.length) mainAttrs = buildPool(2);
        if (!subAttrs.length) subAttrs = mainAttrs.slice();
        function contains(list, type) {
            return list.some(function(attr) {
                return attr.type === Number(type);
            });
        }
        var heroIndex = Math.max(0, eligible.findIndex(function(hero) {
            return Number(hero.uid) === Number(saved.heroUid);
        }));
        var attrIndex = 0;
        var mainType = contains(mainAttrs, saved.mainType)
            ? Number(saved.mainType)
            : mainAttrs[0] && mainAttrs[0].type;
        var subTypes = [0, 1, 2].map(function(index) {
            var type = saved.subTypes && saved.subTypes[index];
            return contains(subAttrs, type)
                ? Number(type)
                : subAttrs[index] && subAttrs[index].type;
        });
        var keepCount = [1, 2, 3, 4].indexOf(
            Number(saved.keepCount)
        ) >= 0 ? Number(saved.keepCount) : 1;
        var minMain = [9.5, 9.6, 9.7, 9.8, 9.9, 9.99].indexOf(
            Number(saved.minMain)
        ) >= 0 ? Number(saved.minMain) : 9.5;
        var running = false;
        var runToken = 0;
        var panel = new egret.Sprite();
        panel.name = "JQEinherjarColorEgret";
        panel.width = 640;
        panel.height = 760;
        panel.touchEnabled = true;
        var bg = new egret.Shape();
        bg.graphics.beginFill(0x142124, 0.995);
        bg.graphics.lineStyle(2, 0xd7b46a);
        bg.graphics.drawRoundRect(0, 0, 640, 760, 14, 14);
        bg.graphics.endFill();
        panel.addChild(bg);
        var title = new egret.TextField();
        title.text = "彩星洗练";
        title.x = 20; title.y = 10; title.width = 430; title.height = 40;
        title.size = 25; title.bold = true; title.textColor = 0xffe6a8;
        panel.addChild(title);
        soulBtn(panel, "关闭", 542, 8, 78, 40, function() {
            runToken++;
            running = false;
            if (panel.parent) panel.parent.removeChild(panel);
        }, 0x4a2e29, 0xa1665b, 0xffd6cb);

        var heroButton = soulBtn(panel, "", 20, 60, 290, 42,
            function() { chooseHero(); },
            0x28362b, 0x6f9176, 0xe9f4e9);
        var attrButton = soulBtn(panel, "", 330, 60, 290, 42,
            function() { chooseAttr(); },
            0x28362b, 0x6f9176, 0xe9f4e9);
        var mainButton = soulBtn(panel, "", 20, 110, 290, 42,
            function() { chooseMain(); },
            0x28362b, 0x6f9176, 0xe9f4e9);
        var keepButton = soulBtn(panel, "", 330, 110, 290, 42,
            function() { chooseKeepCount(); },
            0x28362b, 0x6f9176, 0xe9f4e9);
        var subButtons = [0, 1, 2].map(function(index) {
            var x = index % 2 === 0 ? 20 : 330;
            var y = 160 + Math.floor(index / 2) * 50;
            return soulBtn(panel, "", x, y, 290, 42,
                function() { chooseSub(index); },
                0x28362b, 0x6f9176, 0xe9f4e9);
        });
        var minButton = soulBtn(panel, "", 330, 210, 290, 42,
            function() { chooseMinMain(); },
            0x3b4027, 0x8e985b, 0xf4f2d7);
        var currentText = new egret.TextField();
        currentText.x = 22; currentText.y = 270;
        currentText.width = 596; currentText.height = 250;
        currentText.size = 13; currentText.lineSpacing = 7;
        currentText.wordWrap = true; currentText.textColor = 0xe7edf2;
        panel.addChild(currentText);
        var status = new egret.TextField();
        status.x = 22; status.y = 540;
        status.width = 596; status.height = 70;
        status.size = 14; status.lineSpacing = 3;
        status.wordWrap = true; status.textColor = 0x9fd8ff;
        status.text = "就绪";
        panel.addChild(status);
        var startButton = soulBtn(
            panel, "开始彩星洗练", 20, 630, 290, 50,
            function() { run(); }, 0x28653e, 0x8ecf9b, 0xeaffed
        );
        soulBtn(panel, "停止", 330, 630, 290, 50,
            function() {
                runToken++;
                running = false;
                status.text = "已停止";
            }, 0x7a3b30, 0xe18e7c, 0xffd6cb);

        function heroLabel(hero) {
            var cfg = g.Config.EinherjarConfig[hero.id] || {};
            return soulT(cfg.name) + " · 品质" + hero.quality;
        }
        function currentHero() {
            return eligible[heroIndex];
        }
        function eligibleAttrs() {
            var hero = currentHero();
            return hero ? (hero.attrLocal || []).filter(function(attr) {
                return Number(attr.starLv) === 8 &&
                    !!model.getRefineResetState(
                        hero.uid, attr.serverAttrIndex
                    );
            }) : [];
        }
        function chooseHero() {
            if (running) return;
            soulPick(
                "选择战魂",
                eligible.map(function(hero, index) {
                    return { value: index, label: heroLabel(hero) };
                }),
                heroIndex,
                function(index) {
                    heroIndex = Number(index) || 0;
                    attrIndex = 0;
                    refresh();
                }
            );
        }
        function chooseAttr() {
            if (running) return;
            var rows = eligibleAttrs();
            soulPick(
                "选择彩星属性",
                rows.map(function(attr, index) {
                    return {
                        value: index,
                        label: (attr.serverAttrIndex + 1) + " · " +
                            einherjarAttrText(
                                attr.mainAttrList &&
                                attr.mainAttrList[0]
                            )
                    };
                }),
                attrIndex,
                function(index) {
                    attrIndex = Number(index) || 0;
                    refresh();
                }
            );
        }
        function chooseMain() {
            if (running) return;
            soulPick(
                "选择主词条",
                mainAttrs.map(function(attr) {
                    return {
                        value: attr.type,
                        label: attr.name + "（" +
                            (Number(attr.cfg.type) === 2
                                ? "百分比" : "固定值") + "）"
                    };
                }),
                mainType,
                function(type) {
                    mainType = Number(type);
                    refresh();
                }
            );
        }
        function chooseSub(index) {
            if (running) return;
            soulPick(
                "选择副词条 " + (index + 1),
                subAttrs.map(function(attr) {
                    return {
                        value: attr.type,
                        label: attr.name + "（" +
                            (Number(attr.cfg.type) === 2
                                ? "百分比" : "固定值") + "）"
                    };
                }),
                subTypes[index],
                function(type) {
                    subTypes[index] = Number(type);
                    refresh();
                }
            );
        }
        function chooseKeepCount() {
            if (running) return;
            soulPick(
                "满足词条数",
                [1, 2, 3, 4].map(function(value) {
                    return { value: value, label: value + " 条" };
                }),
                keepCount,
                function(value) {
                    keepCount = Number(value) || 1;
                    refresh();
                }
            );
        }
        function chooseMinMain() {
            if (running) return;
            soulPick(
                "主词条最低值（大于等于）",
                [9.5, 9.6, 9.7, 9.8, 9.9, 9.99].map(function(value) {
                    return {
                        value: value,
                        label: value.toFixed(value === 9.99 ? 2 : 1) + "%"
                    };
                }),
                minMain,
                function(value) {
                    minMain = Number(value) || 9.5;
                    refresh();
                }
            );
        }
        function selectedState() {
            var hero = currentHero();
            var rows = eligibleAttrs();
            attrIndex = Math.max(0, Math.min(attrIndex, rows.length - 1));
            var attr = rows[attrIndex];
            return hero && attr
                ? model.getRefineResetState(
                    hero.uid, attr.serverAttrIndex
                )
                : null;
        }
        function condition() {
            return {
                mainType: Number(mainType),
                subTypes: subTypes.slice(),
                desired: [Number(mainType)].concat(subTypes),
                keepCount: Number(keepCount),
                minMain: Number(minMain),
                minMainRaw: Math.round(Number(minMain) * 100)
            };
        }
        function evaluate(attr, rule) {
            var main = attr && attr.mainAttrList &&
                attr.mainAttrList[0];
            var all = attr
                ? [main].concat(attr.subAttrList || [])
                : [];
            var desired = {};
            rule.desired.forEach(function(type) {
                if (type) desired[type] = true;
            });
            var matchCount = all.filter(function(row) {
                return row && desired[Number(row.type)];
            }).length;
            var mainOk = !!main &&
                Number(main.type) === rule.mainType &&
                Number(main.value) >= rule.minMainRaw;
            return {
                main: main,
                matchCount: matchCount,
                mainOk: mainOk,
                kept: mainOk && matchCount >= rule.keepCount
            };
        }
        function saveSettings() {
            try {
                win.localStorage.setItem(settingKey, JSON.stringify({
                    heroUid: Number(currentHero().uid),
                    mainType: mainType,
                    subTypes: subTypes,
                    keepCount: keepCount,
                    minMain: minMain
                }));
            } catch (e) {}
        }
        function refresh() {
            var hero = currentHero();
            var rows = eligibleAttrs();
            attrIndex = Math.max(0, Math.min(attrIndex, rows.length - 1));
            var attrRow = rows[attrIndex];
            heroButton.label.text =
                "战魂：" + heroLabel(hero) + "  ▾";
            attrButton.label.text = attrRow
                ? "属性：" + (attrRow.serverAttrIndex + 1) + " · " +
                    einherjarAttrText(
                        attrRow.mainAttrList && attrRow.mainAttrList[0]
                    ) + "  ▾"
                : "属性：无  ▾";
            mainButton.label.text =
                "主词条：" + einherjarAttrName(mainType) + "  ▾";
            keepButton.label.text =
                "满足：" + keepCount + " 条  ▾";
            subButtons.forEach(function(button, index) {
                button.label.text =
                    "副词条" + (index + 1) + "：" +
                    einherjarAttrName(subTypes[index]) + "  ▾";
            });
            minButton.label.text =
                "主词最低：" + minMain.toFixed(
                    minMain === 9.99 ? 2 : 1
                ) + "%  ▾";
            var state = selectedState();
            if (!state || !state.attr) {
                currentText.text = "当前没有可重洗的彩星属性";
                return;
            }
            var result = evaluate(state.attr, condition());
            currentText.text =
                "主词条：" + einherjarAttrText(result.main) +
                "\n副词条：" +
                (state.attr.subAttrList || [])
                    .map(einherjarAttrText).join(" · ") +
                "\n\n匹配 " + result.matchCount + " / " +
                keepCount + " 条；主词条" +
                (result.mainOk ? "达到最低值" : "未达到最低值") +
                "\n结果：" + (result.kept
                    ? "满足条件，可保留"
                    : "未满足，继续洗练");
        }
        function stateCost(state) {
            return state && state.cost || null;
        }
        function hasCost(cost) {
            if (!cost || Number(cost.id) <= 0 ||
                Number(cost.count) <= 0) return false;
            try {
                return (Number(
                    g.OpenBoxModel.getItemCountById(cost.id)
                ) || 0) >= Number(cost.count);
            } catch (e) { return false; }
        }
        async function run() {
            if (running) return;
            var hero = currentHero();
            var rows = eligibleAttrs();
            var attrRow = rows[attrIndex];
            if (!hero || !attrRow) {
                status.text = "请选择可洗练的彩星属性";
                return;
            }
            var rule = condition();
            var index = attrRow.serverAttrIndex;
            running = true;
            var token = ++runToken;
            var rounds = 0;
            startButton.label.text = "停止彩星洗练";
            saveSettings();
            while (running && token === runToken) {
                var state = model.getRefineResetState(hero.uid, index);
                if (!state) {
                    status.text = "属性已不可洗练，停止";
                    break;
                }
                if (!hasCost(stateCost(state))) {
                    status.text = "洗练材料不足，已停止";
                    break;
                }
                var expected =
                    model.refineResetFingerprint(state.attr);
                status.text = "正在洗练第 " + (rounds + 1) + " 次";
                var response = await Promise.race([
                    new Promise(function(resolve) {
                        model.requestRefiningReset(
                            hero.uid, index, expected, resolve
                        );
                    }),
                    new Promise(function(resolve) {
                        setTimeout(function() {
                            resolve({
                                result: 1,
                                reason: "洗练请求超时"
                            });
                        }, 15000);
                    })
                ]);
                if (response && response.result !== undefined &&
                    Number(response.result) !== 0) {
                    status.text = "彩星洗练失败：" +
                        (response.reason || response.message ||
                            "请求失败");
                    break;
                }
                var next = model.getRefineResetState(
                    hero.uid, index
                );
                if (!next || !next.attr) {
                    status.text = "洗练结果读取失败，停止";
                    break;
                }
                rounds++;
                var result = evaluate(next.attr, rule);
                refresh();
                status.text = "第 " + rounds + " 次：匹配 " +
                    result.matchCount + " 条，主词条 " +
                    einherjarAttrValue(
                        result.main && result.main.type,
                        result.main && result.main.value
                    ) + (result.kept
                        ? "，已满足条件"
                        : "，继续洗练");
                if (result.kept) {
                    status.text += "，已停止";
                    break;
                }
                if (rounds >= 100000) {
                    status.text = "达到10万次上限，停止";
                    break;
                }
                await sleep(160);
            }
            running = false;
            startButton.label.text = "开始彩星洗练";
            refresh();
        }

        panel.x = Math.max(4, Math.round((stage.stageWidth - 640) / 2));
        panel.y = Math.max(8, Math.round((stage.stageHeight - 760) / 2));
        stage.addChild(panel);
        [egret.TouchEvent.TOUCH_BEGIN, egret.TouchEvent.TOUCH_MOVE,
         egret.TouchEvent.TOUCH_END, egret.TouchEvent.TOUCH_TAP]
            .forEach(function(type) {
                panel.addEventListener(type, function(event) {
                    event.stopPropagation();
                }, null);
            });
        refresh();
    }

    function buildPetPanel() {
        if (!stage || petPanel) return;
        petPanel = new egret.Sprite();
        petPanel.width = 420;
        petPanel.height = 720;
        petPanel.touchEnabled = true;

        var bg = new egret.Shape();
        bg.graphics.beginFill(0x2a1e14, 0.98);
        bg.graphics.lineStyle(2, 0xdbbd73);
        bg.graphics.drawRoundRect(0, 0, 420, 720, 14, 14);
        bg.graphics.endFill();
        bg.touchEnabled = true;
        petPanel.addChild(bg);

        var title = new egret.TextField();
        title.text = "魔兽";
        title.x = 20; title.y = 12; title.width = 248; title.height = 42;
        title.size = 23; title.bold = true; title.textColor = 0xffe6a8;
        petPanel.addChild(title);
        var petHelp = soulBtn(petPanel, "?", 278, 10, 56, 38, function () {
            openFeatureHelp("魔兽");
        }, 0x344638, 0x6f9a79, 0xdfffe5);
        petHelp.label.size = 19;

        var closeBtn = new egret.Sprite();
        closeBtn.x = 346; closeBtn.y = 10; closeBtn.width = 62; closeBtn.height = 38;
        closeBtn.touchEnabled = true;
        var cbg = new egret.Shape();
        cbg.graphics.beginFill(0x7a2a2a, 0.95);
        cbg.graphics.lineStyle(1, 0xe0a0a0);
        cbg.graphics.drawRoundRect(0, 0, 62, 38, 7, 7);
        cbg.graphics.endFill();
        cbg.touchEnabled = true;
        closeBtn.addChild(cbg);
        var cl = new egret.TextField();
        cl.text = "关闭"; cl.width = 62; cl.height = 38; cl.size = 16; cl.bold = true; cl.textColor = 0xffffff;
        cl.textAlign = egret.HorizontalAlign.CENTER; cl.verticalAlign = egret.VerticalAlign.MIDDLE; cl.touchEnabled = false;
        closeBtn.addChild(cl);
        cbg.addEventListener(egret.TouchEvent.TOUCH_TAP, function () { petPanel.visible = false; }, cbg);
        petPanel.addChild(closeBtn);

        var tip = new egret.TextField();
        tip.text = "默认只合成，开蛋可单独开启";
        tip.x = 20; tip.y = 58; tip.width = 380; tip.height = 22;
        tip.size = 13; tip.textColor = 0x9fc6a0;
        petPanel.addChild(tip);

        var y = 92;
        petTargetBtn2 = makeButton(petPanel, "合成目标：" + petQualityLabel(petComposeTarget) + "  ▾", y, function () {
            soulPick(
                "选择魔兽合成目标",
                [1, 2, 3, 4, 5, 6, 7, 8].map(function(quality) {
                    return {
                        value: quality,
                        label: petQualityLabel(quality)
                    };
                }),
                petComposeTarget,
                function(quality) {
                    petComposeTarget = Number(quality) || 1;
                    petTargetBtn2.label.text =
                        "合成目标：" + petQualityLabel(petComposeTarget) + "  ▾";
                }
            );
        });
        y += 60;

        petEggToggleBtn = makeButton(petPanel, "自动开蛋：" + (petAutoEgg ? "开" : "关"), y, function () {
            petAutoEgg = !petAutoEgg;
            petEggToggleBtn.label.text = "自动开蛋：" + (petAutoEgg ? "开" : "关");
        });
        y += 60;

        petEggBtn2 = makeButton(petPanel, "蛋种：" + petEggLabel() + "  ▾", y, function () {
            var g = game();
            var eggs = g && g.Config && g.Config.KnightsWarcraftEggConfig;
            if (!eggs) return;
            soulPick(
                "选择魔兽蛋种",
                Object.keys(eggs).map(Number).map(function(id) {
                    var item = g.Config.KnightsItemConfig &&
                        g.Config.KnightsItemConfig[id];
                    var name = "";
                    try {
                        name = item && item.name != null
                            ? win.OpenBoxUtil.ConvertLanguageToText(item.name)
                            : "";
                    } catch (e) {}
                    if (!name) name = eggs[id].name || ("蛋" + id);
                    var stock = Number(
                        g.OpenBoxModel.getItemCountById(id)
                    ) || 0;
                    return {
                        value: id,
                        label: name + "（库存" + stock + "）"
                    };
                }),
                petEggId,
                function(id) {
                    petEggId = Number(id) || 0;
                    petEggBtn2.label.text =
                        "蛋种：" + petEggLabel() + "  ▾";
                }
            );
        });
        y += 60;

        petFeedBtn = makeButton(petPanel, "经验喂养：" + (petFeedUid ? "开" : "关"), y, function () {
            if (petFeedUid) {
                petFeedUid = 0;
                petFeedBtn.label.text = "经验喂养：关";
            } else {
                pickFeedTarget();
                petFeedBtn.label.text = "经验喂养：" + (petFeedUid ? "开" : "无可用目标");
                if (petFeedBtn2) petFeedBtn2.label.text = "喂养目标：" + feedTargetLabel();
            }
        });
        y += 60;

        petFeedBtn2 = makeButton(petPanel, "喂养目标：" + feedTargetLabel() + "  ▾", y, function () {
            var g = game();
            var model = g && g.PetModel;
            var config = g && g.Config;
            if (!model || !config) return;
            var table = config.KnightsWarcraftConfig;
            var qualityTable = config.KnightsWarcraftQualityConfig;
            var options = [{ value: 0, label: "自动选择" }];
            (model.petList || []).forEach(function(pet) {
                if (!pet || pet.uid <= 0 || pet.inBag) return;
                var cfg = table && table[pet.id];
                if (!cfg || cfg.type !== 1) return;
                var quality = qualityTable && qualityTable[cfg.quality];
                if (!quality || Number(pet.lv || 0) >= Number(quality.gradeLimit || 0))
                    return;
                var name = "";
                try {
                    name = cfg.name != null
                        ? win.OpenBoxUtil.ConvertLanguageToText(cfg.name)
                        : "";
                } catch (e) {}
                options.push({
                    value: Number(pet.uid),
                    label: (name || ("魔兽" + pet.id)) +
                        " Lv" + Number(pet.lv || 0)
                });
            });
            soulPick(
                "选择经验喂养目标",
                options,
                petFeedUid,
                function(uid) {
                    petFeedUid = Number(uid) || 0;
                    if (petFeedBtn2) {
                        petFeedBtn2.label.text =
                            "喂养目标：" + feedTargetLabel() + "  ▾";
                    }
                    if (petFeedBtn) {
                        petFeedBtn.label.text =
                            "经验喂养：" + (petFeedUid ? "开" : "关");
                    }
                }
            );
        });
        y += 60;

        makeButton(petPanel, "开始养成", y, function () {
            startTask("魔兽合成", runPetCompose);
            petPanel.visible = false;
        }, 0x2f6d2f);
        y += 60;

        makeButton(petPanel, "返回", y, function () {
            petPanel.visible = false;
        });

        [egret.TouchEvent.TOUCH_BEGIN,
         egret.TouchEvent.TOUCH_MOVE,
         egret.TouchEvent.TOUCH_END,
         egret.TouchEvent.TOUCH_TAP].forEach(function (type) {
            petPanel.addEventListener(type, function (e) { e.stopPropagation(); }, null);
        });
        var petDragging = false, petDragX = 0, petDragY = 0;
        petPanel.addEventListener(egret.TouchEvent.TOUCH_BEGIN, function (e) {
            if (e.stageY - petPanel.y < 58) {
                petDragging = true;
                petDragX = e.stageX - petPanel.x;
                petDragY = e.stageY - petPanel.y;
            }
        }, petPanel);
        petPanel.addEventListener(egret.TouchEvent.TOUCH_MOVE, function (e) {
            if (!petDragging) return;
            petPanel.x = Math.max(0, Math.min(stage.stageWidth - petPanel.width, e.stageX - petDragX));
            petPanel.y = Math.max(0, Math.min(stage.stageHeight - petPanel.height, e.stageY - petDragY));
        }, petPanel);
        petPanel.addEventListener(egret.TouchEvent.TOUCH_END, function () {
            petDragging = false;
        }, petPanel);

        petPanel.visible = false;
        stage.addChild(petPanel);
        resizeUI();
    }

    function resizeUI() {
        if (!stage || !root) return;
        var width = stage.stageWidth;
        var height = stage.stageHeight;

        if (toggleButton) {
            toggleButton.x = width - 84;
            toggleButton.y = Math.round(height * 0.60);
        }

        if (panel) {
            panel.x = Math.max(8, width - 612);
            panel.y = Math.max(12, Math.round((height - 1120) / 2));
        }
        if (petPanel) {
            petPanel.x = Math.max(8, width - 432);
            petPanel.y = Math.max(12, Math.round((height - 720) / 2));
        }
        if (giftPanel) {
            giftPanel.x = Math.max(8, Math.round((width - 470) / 2));
            giftPanel.y = Math.max(8, Math.round((height - 690) / 2));
        }

        root.width = width;
        root.height = height;
    }

    function boot() {
        if (
            !win.egret ||
            !win.egret.MainContext ||
            !win.egret.MainContext.instance ||
            !win.egret.MainContext.instance.stage
        ) {
            return false;
        }

        egret = win.egret;
        buildUI();
        return !!root;
    }

    loadSettings();
    removeWebGiftPanel();
    console.log(
        "[JQAutomation] script loaded; readyState=" +
        (
            win.document &&
            win.document.readyState
        )
    );

    var bootAttempts = 0;
    var bootTimer = setInterval(function () {
        bootAttempts++;
        try {
            if (boot()) {
                clearInterval(bootTimer);
                console.log("[JQAutomation] Egret UI ready");
                try { if(win.__JQ_SIGNED_VERSION__)win.egret.ExternalInterface.call("jqAssistantReady",win.__JQ_SIGNED_VERSION__); }catch(e){console.warn("[JQAutomation] confirmation unavailable");}
            } else if (bootAttempts % 20 === 0) {
                console.log(
                    "[JQAutomation] waiting for Egret stage"
                );
            }
        } catch (error) {
            console.error(
                "[JQAutomation] Egret UI failed: " +
                errorText(error) +
                " stack=" +
                (
                    error && error.stack ||
                    "none"
                ) +
                " egret=" + typeof win.egret +
                " mainContext=" +
                !!(
                    win.egret &&
                    win.egret.MainContext
                ) +
                " stage=" +
                !!(
                    win.egret &&
                    win.egret.MainContext &&
                    win.egret.MainContext.instance &&
                    win.egret.MainContext.instance.stage
                )
            );
        }
    }, 300);

    win.JQAutomation = {
        config: CONFIG,
        state: state,
        startTask: startTask,
        stopTask: stopTask,
        stopAll: stopAll,
        runChest: runChest,
        runEquipRefine: runEquipRefine,
        getEquipmentRefinePlan: getEquipmentRefinePlan,
        runClaimRewards: runClaimRewards,
        openGiftPanel: openGiftPanel,
        showGiftPanel: showGiftPanel,
        collectGiftCatalog: collectGiftCatalog,
        collectSecret648GiftRows: collectSecret648GiftRows,
        openSecret648GiftPanel: openSecret648GiftPanel,
        openArtifactComposePanel: openArtifactComposePanel,
        openMeritShopPanel: openMeritShopPanel,
        showArtifactComposePanelEgret: showArtifactComposePanelEgret,
        showMeritShopPanelEgret: showMeritShopPanelEgret,
        showEinherjarRefinePanelEgret: showEinherjarRefinePanelEgret,
        showEinherjarColorPanelEgret: showEinherjarColorPanelEgret
    };
})(window);
