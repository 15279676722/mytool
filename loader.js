// loader.js —— 直接加载并运行 console.js

(function () {
    const url = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@deb5197cf2d52e9704e73751dc115de5b1f9ebfa/console.js?t=' + Date.now();
    fetch(url)
        .then((r) => {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.text();
        })
        .then((code) => eval(code))
        .catch((e) => console.error('[loader] 加载失败:', e));
})();
