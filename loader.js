// loader.js —— 先加载功能控制文件，再加载 console.js

(function () {
    const base = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@f9d14b346f019d1699d97a4ebf9093d7d73b9e12';
    const controlUrls = [
        'https://ghfast.top/https://raw.githubusercontent.com/15279676722/mytool/refs/heads/master/feature_control.js',
        'https://raw.githubusercontent.com/15279676722/mytool/refs/heads/master/feature_control.js',
        'https://raw.githack.com/15279676722/mytool/master/feature_control.js',
        'https://cdn.jsdelivr.net/gh/15279676722/mytool@master/feature_control.js'
    ];
    const stamp = '?t=' + Date.now();
    const runtimeToken = 'yd-20261204-7f1c9e3b6a2d4f50-b1e7a934';
    function loadFromVersion(path) {
        return fetch(base + '/' + path + stamp).then((response) => {
            if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
            return response.text();
        });
    }
    function parseControlVersion(code) {
        const match = /controlVersion\s*:\s*(\d+)/.exec(code);
        return match ? Number(match[1]) : 0;
    }
    function loadControlUrl(url, index) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        return fetch(url + stamp, {
            cache: 'no-store',
            mode: 'cors',
            signal: controller.signal
        }).then((response) => {
            if (!response.ok) {
                throw new Error('feature_control.js HTTP ' + response.status);
            }
            return response.text().then((code) => ({
                code,
                url,
                index,
                version: parseControlVersion(code)
            }));
        }).finally(() => clearTimeout(timer));
    }
    function loadControl() {
        return Promise.all(
            controlUrls.map((url, index) =>
                loadControlUrl(url, index).catch((error) => {
                    console.warn('[loader] 开关文件地址失败:', url, error);
                    return null;
                })
            )
        ).then((items) => {
            const valid = items.filter(Boolean);
            if (!valid.length) throw new Error('所有开关文件地址均读取失败');
            valid.sort((a, b) =>
                (b.version - a.version) || (a.index - b.index)
            );
            return valid[0];
        });
    }
    Promise.all([loadControl(), loadFromVersion('console.protected.js')])
        .then(([controlResult, code]) => {
            eval(controlResult.code);
            window.__YD_CONTROL_SOURCE__ = controlResult.url;
            window.__YD_CONTROL_VERSION__ = controlResult.version;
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
