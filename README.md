# mytool

浏览器控制台工具箱。

## 一键加载(推荐)

在目标网页按 F12 打开控制台,粘贴下面这行,按提示选择脚本:

```js
fetch('https://cdn.jsdelivr.net/gh/15279676722/mytool@master/loader.js').then(r=>r.text()).then(eval)
```

首次粘贴时 Chrome 会要求输入 `allow pasting` 才允许粘贴,照做即可。

## 单独运行某个脚本

如果只想跑指定脚本,不走加载器:

```js
fetch('https://cdn.jsdelivr.net/gh/15279676722/mytool@master/console.js').then(r=>r.text()).then(eval)
```

## 脚本列表

| 名称 | 文件 | 说明 |
|---|---|---|
| `console` | `console.js` | 总控制台 |

## 添加新脚本

1. 把新 `.js` 文件 push 到仓库根目录
2. 在 `loader.js` 的 `scripts` 对象里登记一行
3. 在 README 的"脚本列表"里加一行

## 更新不生效?

jsDelivr 默认缓存 12 小时。`loader.js` 已经自动加时间戳绕缓存,但如果用户直接 fetch `console.js`,可以在浏览器里访问一次下面这个 URL 强制清缓存:

```
https://purge.jsdelivr.net/gh/15279676722/mytool@master/console.js
```