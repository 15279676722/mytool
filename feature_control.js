// ============================================================
// 网页版辅助功能开关
//
// true  = 允许使用
// false = 该功能失效
//
// 修改后直接提交到 GitHub 的 master 分支。
// 用户停止旧任务、关闭面板并重新运行加载地址后生效。
// ============================================================
(function (window) {
  "use strict";

  window.YDFeatureControl = {
    // 功能配置版本。每次修改本文件（开关、区服、提示文字）时，
    // 请把这个数字往上加 1。加载器会读取多个来源并选择版本号最大的文件。
    controlVersion: 202612040007,

    // 总开关：
    // true  = 所有功能按下面的分项开关执行
    // false = 所有功能全部失效（优先级最高）
    enabled: true,

    // 功能失效时，玩家看到的提示文字。可以自行改成别的内容。
    deniedMessage: "该功能已失效，请联系管理员",

    // 允许使用辅助的区服 ID 数组。
    // 默认只允许 9 区；要增加区服就写成 [9, 10, 11]。
    // 数组为空、读不到当前区服、或当前区服不在数组内时，所有功能都不可用。
    allowedServerIds: [9],

    // 区服不匹配时显示的提示文字。
    serverDeniedMessage: "当前账号所在区服未获授权，请联系qq2043037861",

    features: {
      // ---------- 秘境寻宝 ----------
      // 普通骰子十连
      normalDice: true,
      // 黄金骰子冲 6 点
      goldDice: true,
      // 自动领取秘境奖励
      secretClaim: true,
      // 骰子不足时自动补购
      secretPurchase: true,
      // 秘境 648 档礼包购买
      secret648Gift: true,

      // ---------- 魂卡 ----------
      // 魂卡洗练（魂力 + 觉醒 + 天赐）
      soulRefine: true,
      // 魂卡淬炼
      soulEvolve: true,

      // ---------- 战魂 ----------
      // 战魂洗练：补属性、保留红星或彩星
      einherjarRefine: true,
      // 彩星洗练：主词条、副词条、最低值筛选
      einherjarColorRefine: true,

      // ---------- 开箱和装备 ----------
      // 批量开箱并自动出售
      chestOpen: true,
      // 切换开箱倍速
      chestSpeed: true,
      // 设置装备替换条件
      chestReplaceThreshold: true,
      // 调整装备属性优先级
      chestPriorityConfig: true,
      // 设置装备回收方式（出售/分解）
      equipRefineRecycle: true,
      // 一键精炼
      equipRefine: true,
      // 设置一键精炼次数上限
      equipRefineLimit: true,

      // ---------- 神器 ----------
      // 神器锻造并自动分解
      artifactForge: true,
      // 神器自动合成
      artifactCompose: false,

      // ---------- 福利和商店 ----------
      // 扫描并购买礼包
      giftPanel: true,
      // 一键领取兑换码
      redeemCodes: true,
      // 功勋商店自动购买
      meritShop: true
    }
  };
})(window);
