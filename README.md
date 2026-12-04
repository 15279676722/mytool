# mytool

浏览器控制台工具。

## 使用

在目标网页按 F12 打开控制台,粘贴下面这行回车:

```js
(async () => {
  const prefix = 'https://gh-proxy.com/https://';
  const feed = await fetch(
    prefix + 'github.com/15279676722/mytool/commits/master.atom?t=' + Date.now(),
    { cache: 'no-store' }
  ).then(r => r.text());
  const sha = /Commit\/([0-9a-f]{40})/.exec(feed)[1];
  const code = await fetch(
    prefix + 'raw.githubusercontent.com/15279676722/mytool/' + sha +
      '/loader.js?t=' + Date.now(),
    { cache: 'no-store' }
  ).then(r => r.text());
  eval(code);
})();
```

注册登录与起号使用独立脚本：

```js
fetch('https://gh-proxy.com/https://raw.githubusercontent.com/15279676722/mytool/refs/heads/master/starter_loader.js?t=' + Date.now()).then(r=>r.text()).then(eval)
```

首次粘贴时 Chrome 会要求输入 `allow pasting`,照做即可。

`loader.js` 会先从 GitHub raw refs 地址读取 `master` 的 `feature_control.js`,再加载固定版本的混淆运行包 `console.protected.js`。

公开仓库只发布混淆后的运行包。源码文件仅保留在本地，不进入当前公开版本。

功能开关位于 `feature_control.js`:

- `controlVersion`:每次修改开关文件都必须递增，加载器会选择多个来源中版本号最大的文件。
- `enabled: false`:全部功能失效。
- `features` 中某一项为 `false`:只停止对应功能。
- 缺少控制文件或控制参数不是严格的 `true`:拒绝执行,不会放行。
- `allowedServerIds: [9]`:只允许当前 `UserInfo.ServerID` 为 9 的账号使用；增加区服时写成 `[9, 10, 11]`。
- 修改 `feature_control.js` 并提交到 `master` 后，重新运行加载地址即可生效，不需要清 jsDelivr 缓存或重新发布加载器。

玩家的加载地址固定不变，从 `master` 实时读取最新 `loader.js`；加载器内部再加载固定版本的混淆运行包。更新业务逻辑时只需要重新生成混淆包、提交并更新 `loader.js` 内的固定 SHA，玩家仍使用同一个地址。

## 更新不生效?

加载地址带有时间戳并禁止浏览器缓存，正常情况下重新运行一次即可读取最新开关。若 GitHub raw 暂时不可用，加载器会自动尝试 `raw.githack.com` 和 jsDelivr 备用地址。
