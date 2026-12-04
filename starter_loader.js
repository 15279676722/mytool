// starter_loader.js —— 单独加载注册登录与起号脚本

(function () {
  const url =
    "https://cdn.jsdelivr.net/gh/15279676722/mytool@" +
    "e05d0bbffa7b170c620470d6e0f61bbb0074f8f4" +
    "/starter.js?t=" + Date.now();
  fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.text();
    })
    .then((code) => eval(code))
    .catch((error) =>
      console.error("[starter_loader] 加载失败:", error)
    );
})();
