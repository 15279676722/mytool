# 发布速查

命令在 mytool 根目录运行。先检查源仓库与同级 ../mytool-dist 的分支、暂存区和目标文件。构建脚本可能直接提交暂存区，避免夹带其他工作。只发布已授权且测试通过的改动。

| 改动 | 流程 |
|---|---|
| 文档 | 校验路径及 git diff --check，仅提交源文档 |
| 起号脚本 | node --check starter.js，再运行相关测试。node build/build-starter.js --label <短标签> --push 会构建、提交运行包、更新 starter_loader.js 并推送。确认其中 commit 和 loaderVersion |
| 网页角斗场 | 更新 arena_pvp.js 版本，生成并提交 dist 的 arena_pvp.protected.js，使用该提交完整 SHA 更新 console.js 两个地址和模块版本检查，然后发布网页包 |
| 网页控制台 | 核对 console.js 的 __YD_RUNTIME_BUILD__。node scripts/build-console.js --local 验证构建。正式发布用 node scripts/build-console.js --push --label=<短标签> --note="<说明>"，核对 loader.js 指向新包 |
| 安卓在线助手 | node tests/android-modes.cjs 和 node tests/tower-secret.cjs。node scripts/build-android-modes.cjs <12位递增时间版本> 构建并验签，将 build/console-app/ 下对应 .jqa 复制到 ../mytool-dist/android/assistant.jqa，单独提交推送。仅助手变化无需重打 APK |
| Windows 总控 | 修改 fleet-launcher/launcher.js 后同步版本及 tests/fleet-open.cjs。使用 Node SEA 和 postject 打包，核对内置 starter37 资产与版本，运行 node tests/fleet-open.cjs <exe路径>。保留旧版与账号配置 |

将尖括号占位内容替换为实际值。发布后比较 git ls-remote origin HEAD 和本地提交，分别说明构建、模拟测试、真机验证和线上状态。远端推送成功不代表所有客户端都已更新。重注可能停止用户任务。
