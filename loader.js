// loader.js —— 先加载功能控制文件，再加载 console.js

(function () {
    const base = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@88a34d8dc7a7200ea36b8497b8ef667e8f3ea717';
    const stamp = '?t=' + Date.now();
    function load(path) {
        return fetch(base + '/' + path + stamp).then((response) => {
            if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
            return response.text();
        });
    }
    Promise.all([load('feature_control.js'), load('console.js')])
        .then(([control, code]) => {
            eval(control);
            eval(code);
        })
        .catch((e) => console.error('[loader] 加载失败:', e));
})();
