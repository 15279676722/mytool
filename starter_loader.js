// starter_loader.js —— 单独加载注册登录与起号脚本

(function () {
  const runtimeToken =
    "yd-starter-20261204-b63f2d1e9a7c4f68-03a5e17c";
  const url =
    "https://cdn.jsdelivr.net/gh/15279676722/mytool@" +
    "6d1bca68054597d602e717dce9e41cfdb90e36b1" +
    "/starter.protected.js?t=" + Date.now();

  function removePreviousVersion() {
    const stopButton = document.getElementById("ys_start");
    if (stopButton && stopButton.textContent.includes("停止")) {
      stopButton.click();
    }
    ["yd_starter_panel", "yd_starter_toggle"].forEach((id) => {
      document.getElementById(id)?.remove();
    });
    try {
      delete window.__YD_STARTER_LOADED__;
    } catch (error) {
      window.__YD_STARTER_LOADED__ = false;
    }
  }

  fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.text();
    })
    .then((code) => {
      removePreviousVersion();
      window.__YD_PROTECTED_RUNTIME__ = {
        token: runtimeToken,
        issuedAt: Date.now()
      };
      try {
        eval(code);
      } finally {
        delete window.__YD_PROTECTED_RUNTIME__;
      }
    })
    .catch((error) =>
      console.error("[starter_loader] 加载失败:", error)
    );
})();
