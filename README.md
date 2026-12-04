# mytool 私有源码

本目录只维护网页版和起号脚本源码。

## 保留文件

- `console.js`：网页版日常自动化源码。
- `starter.js`：注册登录与起号源码。
- `功能整理_网页版与APP.md`：功能说明。
- `.gitignore`：阻止功能开关和 IDE 临时文件进入私有仓库。

## 公开分发

保护包、加载器和功能开关统一放在同级目录：

```text
..\mytool-dist
```

不要在私有源码目录中保存以下副本：

- `console.protected.js`
- `starter.protected.js`
- `loader.js`
- `starter_loader.js`
- `feature_control.js`

功能开关只修改：

```text
..\mytool-dist\feature_control.js
```
