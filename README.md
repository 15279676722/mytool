# mytool

浏览器控制台工具。

## 使用

在目标网页按 F12 打开控制台,粘贴下面这行回车:

```js
fetch('https://cdn.jsdelivr.net/gh/15279676722/mytool@26ca8fd/loader.js').then(r=>r.text()).then(eval)
```

注册登录与起号使用独立脚本：

```js
fetch('https://cdn.jsdelivr.net/gh/15279676722/mytool@065d21a/starter_loader.js').then(r=>r.text()).then(eval)
```

首次粘贴时 Chrome 会要求输入 `allow pasting`,照做即可。

`loader.js` 通过固定提交版本加载 `console.js`,避免 `@master` 的 CDN 缓存继续返回旧脚本。更新脚本后需要同时修改并推送 `loader.js` 中的提交版本。

## 更新不生效?

jsDelivr 默认缓存 12 小时。`loader.js` 里已加时间戳,但 `loader.js` 自己也会被缓存。改完后访问一次下面两个地址强制清缓存:

```
https://purge.jsdelivr.net/gh/15279676722/mytool@master/loader.js
https://purge.jsdelivr.net/gh/15279676722/mytool@master/console.js
```
