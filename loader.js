// loader.js —— 先加载功能控制文件，再加载 console.js

(function () {
    const base = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@f9d14b346f019d1699d97a4ebf9093d7d73b9e12';
    const controlUrls = [
        'https://gh-proxy.com/https://raw.githubusercontent.com/15279676722/mytool/refs/heads/master/feature_control.js',
        'https://ghfast.top/https://raw.githubusercontent.com/15279676722/mytool/refs/heads/master/feature_control.js',
        'https://raw.githubusercontent.com/15279676722/mytool/refs/heads/master/feature_control.js',
        'https://raw.githack.com/15279676722/mytool/master/feature_control.js',
        'https://cdn.jsdelivr.net/gh/15279676722/mytool@master/feature_control.js'
    ];
    const commitFeedUrl =
        'https://gh-proxy.com/https://github.com/15279676722/mytool/commits/master.atom';
    const stamp = '?t=' + Date.now();
    const runtimeToken = 'yd-20261204-7f1c9e3b6a2d4f50-b1e7a934';
    function loadFromVersion(path) {
        return fetch(base + '/' + path + stamp).then((response) => {
            if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
            return response.text();
        });
    }
    function closePreviousConsole() {
        const closeButton = document.getElementById('yd_close');
        if (closeButton) closeButton.click();
        [
            'yd_console_box',
            'yd_soul_panel',
            'yd_soul_evolve_panel',
            'yd_einherjar_refine_panel',
            'yd_einherjar_color_panel',
            'yd_artifact_compose_panel',
            'yd_merit_shop_panel',
            'yd_gift_panel',
            'yd_secret_648_panel',
            'yd_secret_purchase_panel'
        ].forEach((id) => document.getElementById(id)?.remove());
        return new Promise((resolve) => setTimeout(resolve, 80));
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
            ).concat([
                loadLatestControlFromCommit().catch((error) => {
                    console.warn('[loader] 最新提交开关读取失败:', error);
                    return null;
                })
            ])
        ).then((items) => {
            const valid = items.filter(Boolean);
            if (!valid.length) throw new Error('所有开关文件地址均读取失败');
            valid.sort((a, b) =>
                (b.version - a.version) || (a.index - b.index)
            );
            return valid[0];
        });
    }
    function loadLatestControlFromCommit() {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        return fetch(commitFeedUrl + stamp, {
            cache: 'no-store',
            mode: 'cors',
            signal: controller.signal
        }).then((response) => {
            if (!response.ok) {
                throw new Error('commit feed HTTP ' + response.status);
            }
            return response.text();
        }).then((feed) => {
            const match = /Commit\/([0-9a-f]{40})/.exec(feed);
            if (!match) throw new Error('最新 commit SHA 解析失败');
            const url =
                'https://gh-proxy.com/https://raw.githubusercontent.com/' +
                '15279676722/mytool/' + match[1] +
                '/feature_control.js';
            return loadControlUrl(url, -1);
        }).finally(() => clearTimeout(timer));
    }
    Promise.all([loadControl(), loadFromVersion('console.protected.js')])
        .then(([controlResult, code]) => {
            eval(controlResult.code);
            window.__YD_CONTROL_SOURCE__ = controlResult.url;
            window.__YD_CONTROL_VERSION__ = controlResult.version;
            return closePreviousConsole().then(() => {
                window.__YD_PROTECTED_RUNTIME__ = {
                    token: runtimeToken,
                    issuedAt: Date.now()
                };
                try {
                    eval(code);
                } finally {
                    delete window.__YD_PROTECTED_RUNTIME__;
                }
                const versionInfo = {
                    runtimeBuild: window.__YD_RUNTIME_BUILD__ || '未知',
                    controlVersion:
                        window.YDFeatureControl &&
                        window.YDFeatureControl.controlVersion || '旧缓存',
                    controlSource: controlResult.url,
                    serverId: Number(
                        window.UserInfo && window.UserInfo.ServerID || 0
                    ) || '未读取'
                };
                window.__YD_LOADER_VERSION_INFO__ = versionInfo;
                console.log('[YD] 已加载版本', versionInfo);
            });
        })
        .catch((e) => console.error('[loader] 加载失败:', e));
})();
