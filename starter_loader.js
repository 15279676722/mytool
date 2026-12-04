// starter_loader.js —— 单独加载注册登录与起号脚本

(function () {
  const url =
    "https://cdn.jsdelivr.net/gh/15279676722/mytool@" +
    "d43dbb7d38db7541a253da39da204e494ca33d02" +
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
