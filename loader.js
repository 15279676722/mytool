// loader.js —— 直接加载并运行 console.js

(function () {
    const url = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@02183ecf563ad561060b92df6e596f169cb01c5c/console.js?t=' + Date.now();
    fetch(url)
        .then((r) => {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.text();
        })
        .then((code) => eval(code))
        .catch((e) => console.error('[loader] 加载失败:', e));
})();
