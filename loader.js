// loader.js —— 先加载功能控制文件，再加载 console.js

(function () {
    const base = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@af024ac9fdbfe2cd75738468e7efbec6806a9ec7';
    const controlUrl = 'https://github.com/15279676722/mytool/raw/refs/heads/master/feature_control.js';
    const stamp = '?t=' + Date.now();
    const runtimeToken = 'yd-20261204-7f1c9e3b6a2d4f50-b1e7a934';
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
    Promise.all([loadControl(), loadFromVersion('console.protected.js')])
        .then(([control, code]) => {
            eval(control);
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
        .catch((e) => console.error('[loader] 加载失败:', e));
})();
