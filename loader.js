// loader.js —— 先加载功能控制文件，再加载 console.js

(function () {
    const base = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@3b57f38f017928a71c8205d73f0761a7d5ab6002';
    const controlUrl = 'https://raw.githubusercontent.com/15279676722/mytool/master/feature_control.js';
    const stamp = '?t=' + Date.now();
    function loadFromVersion(path) {
        return fetch(base + '/' + path + stamp).then((response) => {
            if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
            return response.text();
        });
    }
    function loadControl() {
        return fetch(controlUrl + stamp, { cache: 'no-store' }).then((response) => {
            if (!response.ok) throw new Error('feature_control.js HTTP ' + response.status);
            return response.text();
        }).catch((error) => {
            console.warn('[loader] GitHub 原始文件读取失败，尝试 jsDelivr:', error);
            return fetch(
                'https://cdn.jsdelivr.net/gh/15279676722/mytool@master/feature_control.js' + stamp,
                { cache: 'no-store' }
            ).then((response) => {
                if (!response.ok) throw new Error('feature_control.js HTTP ' + response.status);
                return response.text();
            });
        });
    }
    Promise.all([loadControl(), loadFromVersion('console.js')])
        .then(([control, code]) => {
            eval(control);
            eval(code);
        })
        .catch((e) => console.error('[loader] 加载失败:', e));
})();
