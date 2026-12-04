// starter_loader.js —— 单独加载注册登录与起号脚本

(function () {
  const url =
    "https://cdn.jsdelivr.net/gh/15279676722/mytool@" +
    "d8958c2d866b5f84f88b4b81fb946cd20f38ad9f" +
    "/starter.js?t=" + Date.now();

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
      eval(code);
    })
    .catch((error) =>
      console.error("[starter_loader] 加载失败:", error)
    );
})();
