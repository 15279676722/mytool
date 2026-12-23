# 发布速查

各端发布版本由 scripts/release-time.cjs 生成，使用北京时间 YYYYMMDDHHmm。独立配置、内置脚本、总控各显示实际版本。网页 loader 的 release 保留毫秒协议，与运行包同一分钟。不要手填功能名作为版本号。同一组件同一分钟再次发布需等下一分钟。起号发布成功后保留 modules/published-starter.json，供总控打包识别相同源码。

命令在 mytool 根目录运行。先检查源仓库与同级 ../mytool-dist 的分支、暂存区和目标文件。构建脚本可能直接提交暂存区，避免夹带其他工作。只发布已授权且测试通过的改动。

| 改动 | 流程 |
|---|---|
| 文档 | 校验路径及 git diff --check，仅提交源文档 |
| 起号脚本 | node --check starter.js，再运行相关测试。node build/build-starter.js --label <短标签> --push 会构建、提交运行包、更新 starter_loader.js 并推送。确认其中 commit 和 loaderVersion |
| 网页独立模块 | node scripts/build-controller.cjs arena_pvp --local 验证。换成 --push 发布并回填模块版本和全部地址，然后发布网页控制台。dragontd 和 bulwark 同理 |
| 网页控制台 | 核对 console.js 的 __YD_RUNTIME_BUILD__。node scripts/build-console.js --local 验证构建。正式发布用 node scripts/build-console.js --push --label=<短标签> --note="<说明>"，核对 loader.js 指向新包 |
| 安卓在线助手 | node tests/android-modes.cjs 和 node tests/tower-secret.cjs。node scripts/build-android-modes.cjs 构建并验签，将 build/console-app/ 下对应 .jqa 复制到 ../mytool-dist/android/assistant.jqa，单独提交推送。仅助手变化无需重打 APK |
| Windows 总控 | 在根目录运行 node scripts/build-fleet.cjs，自动写入总控和内置脚本版本并生成 SEA blob，再使用 postject 打包，运行 node tests/fleet-open.cjs <exe路径>。保留旧版与账号配置 |

将尖括号占位内容替换为实际值。发布后比较 git ls-remote origin HEAD 和本地提交，分别说明构建、模拟测试、真机验证和线上状态。远端推送成功不代表所有客户端都已更新。重注可能停止用户任务。
