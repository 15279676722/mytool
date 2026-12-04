# mytool

浏览器控制台工具。

## 使用

在目标网页按 F12 打开控制台,粘贴下面这行回车:

```js
fetch('https://cdn.jsdelivr.net/gh/15279676722/mytool@7b07c8e/loader.js').then(r=>r.text()).then(eval)
```

注册登录与起号使用独立脚本：

```js
fetch('https://cdn.jsdelivr.net/gh/15279676722/mytool@065d21a/starter_loader.js').then(r=>r.text()).then(eval)
```

首次粘贴时 Chrome 会要求输入 `allow pasting`,照做即可。

`loader.js` 会先从 GitHub raw refs 地址读取 `master` 的 `feature_control.js`,再加载固定版本的混淆运行包 `console.protected.js`。

公开仓库只发布混淆后的运行包。源码文件仅保留在本地，不进入当前公开版本。

功能开关位于 `feature_control.js`:

- `enabled: false`:全部功能失效。
- `features` 中某一项为 `false`:只停止对应功能。
- 缺少控制文件或控制参数不是严格的 `true`:拒绝执行,不会放行。
- `allowedServerIds: [9]`:只允许当前 `UserInfo.ServerID` 为 9 的账号使用；增加区服时写成 `[9, 10, 11]`。
- 修改 `feature_control.js` 并提交到 `master` 后，重新运行加载地址即可生效，不需要清 jsDelivr 缓存或重新发布加载器。

`loader.js` 通过固定提交版本加载脚本,避免 `@master` 的 CDN 缓存继续返回旧脚本。更新脚本后需要同时修改并推送 `loader.js` 中的提交版本。

## 更新不生效?

jsDelivr 默认缓存 12 小时。`loader.js` 里已加时间戳,但 `loader.js` 自己也会被缓存。改完后访问一次下面两个地址强制清缓存:

```
https://purge.jsdelivr.net/gh/15279676722/mytool@master/loader.js
https://purge.jsdelivr.net/gh/15279676722/mytool@master/feature_control.js
https://purge.jsdelivr.net/gh/15279676722/mytool@master/console.protected.js
```
