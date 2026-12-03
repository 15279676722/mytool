// loader.js —— 脚本一键加载器
// 用法:控制台粘贴 fetch 命令后,按提示输入脚本名即可

(function () {
    const BASE = 'https://cdn.jsdelivr.net/gh/15279676722/mytool@master';

    // 新脚本在这里登记一下就行
    const scripts = {
        console: 'console.js',
        // 示例:help: 'help.js',
    };

    const names = Object.keys(scripts);
    const choice = prompt(
        '选择要运行的脚本:\n\n' +
        names.map((n, i) => `  ${i + 1}. ${n}`).join('\n') +
        '\n\n(输入名字或序号)',
        names[0]
    );
    if (!choice) {
        console.warn('[loader] 已取消');
        return;
    }

    // 允许输名字或序号
    const idx = Number(choice);
    const key = Number.isInteger(idx) && idx >= 1 && idx <= names.length
        ? names[idx - 1]
        : choice.trim();
    const file = scripts[key];
    if (!file) {
        console.error(`[loader] 未知脚本:${choice},可选:${names.join(', ')}`);
        return;
    }

    // 带时间戳绕 CDN 缓存(改完立刻生效)
    const url = `${BASE}/${file}?t=${Date.now()}`;
    console.info(`[loader] 正在加载 ${key} -> ${url}`);
    fetch(url)
        .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.text();
        })
        .then((code) => {
            try {
                eval(code);
                console.info(`[loader] ${key} 已加载`);
            } catch (e) {
                console.error(`[loader] ${key} 执行出错:`, e);
            }
        })
        .catch((e) => console.error('[loader] 加载失败:', e));
})();