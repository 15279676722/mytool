// 网页版功能授权/开关配置。
// enabled=false：全部功能失效。
// features 中对应值为 false：只停止该功能。
(function (window) {
  "use strict";

  window.YDFeatureControl = {
    enabled: true,
    deniedMessage: "该功能已失效，请联系管理员",
    features: {
      normalDice: true,
      goldDice: true,
      secretClaim: true,
      secretPurchase: true,
      secret648Gift: true,

      soulRefine: true,
      soulEvolve: true,
      einherjarRefine: true,
      einherjarColorRefine: true,

      chestOpen: true,
      chestSpeed: true,
      chestReplaceThreshold: true,
      chestPriorityConfig: true,
      equipRefineRecycle: true,
      equipRefine: true,
      equipRefineLimit: true,

      artifactForge: true,
      artifactCompose: true,
      giftPanel: true,
      redeemCodes: true,
      meritShop: true
    }
  };
})(window);
