# 模块维护

运行时仍加载原来的三个入口。源码按原有执行顺序拆成 .jsinc 文件，部分文件共享闭包或处于同一个 HTML 模板内，不能单独执行或统一格式化。每个目录的 order.json 是拼接顺序，文件之间不插入任何字符。

| 目标 | 编辑目录 | 兼容入口 |
|---|---|---|
| starter | modules/starter | starter.js |
| console | modules/console | console.js |
| fleet | modules/fleet | fleet-launcher/launcher.js |

在 mytool 根目录执行以下命令。

- 定位函数可用 `rg -n -M 160 -g '*.jsinc' -g '!**/assets/**' 'huntStep' modules/starter`。查看旧入口的符号时，修改对应片段即可。
- 修改片段后运行 `node scripts/assemble.cjs starter`。可以换成 console、fleet，省略目标会合并全部。新增片段需要把相对路径写入对应的 order.json。
- 提交时同时包含修改的模块、顺序清单（若变化）、modules/outputs.json 和更新后的兼容入口。不要手改校验值。
- 运行 `node scripts/assemble.cjs --check` 检查合并结果和语法，再运行 `node tests/assemble.cjs` 及对应业务测试。前者只检查，后者在临时目录验证。
- 如果旧入口有手工更改，工具会停止覆盖。先把这些更改迁移到片段中，核对合并内容与当前入口完全一致后运行合并命令更新校验值。两个位置都有改动时先备份，再逐项对照。
- 原有起号和网页构建命令自动合并对应模块。Windows SEA 打包前使用 `node scripts/build-fleet.cjs` 自动合并并生成带版本信息的 blob。

## 常用位置

- 起号养成位于 starter/growth，捕猎 hunting、魔兽 pet、群雄 warlord、秘宝 treasure。礼包、代金券和资源购买还需检查 starter/shop。
- 日常注册和调度位于 starter/daily，日常面板在 starter/ui/daily，总控上报在 starter/fleet/report。
- 网页活动位于 console/activities，养成位于 console/growth，礼包位于 console/shop。原有独立活动脚本和 shared/console-core.js 保持原位置。
- Windows 总控监控在 fleet/monitor，页面在 fleet/dashboard，海岛在 fleet/island，大型内嵌地图在 fleet/assets。这里的相对目录均从 modules 开始。

这是源码拆分。运行时的变量作用域、初始化顺序、任务注册、轮询和支付流程保持原样。修改跨模块共享状态前需要检查所有调用处。
