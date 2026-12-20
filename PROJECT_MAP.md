# 项目速查

从源码仓库根目录运行命令。按问题选一行，再用 rg 搜索符号。

| 需求 | 源码与定位词 | 验证入口 |
|---|---|---|
| 起号、日常、任务进度 | starter.js，getFleetSnapshot、fleetLiveTasks、dailyTaskStillAlive | tests/fleet-main-progress.cjs |
| 魔兽仓库、合成、助战 | starter.js，runPetAutoEnhance、realEmptySlots、pullFromPetWarehouse、waitForWarehouse | tests/starter-pet.cjs、tests/pet-refine.cjs |
| 秘宝招募 | starter.js，runRarityAutoRecruit、rarityCrystalBlock | tests/starter-pet.cjs 中的星淬晶用例 |
| Windows 总控、海岛、监控 | fleet-launcher/launcher.js，healthFor、canRecover、recoverNetwork、restoreSocket、liveProgress | tests/fleet-health.cjs、tests/fleet-network.cjs、tests/fleet-recovery104.cjs、tests/fleet-dashboard.cjs |
| 网页版跃动控制台 | console.js，按菜单文案查找。共用代码见 shared/console-core.js、scripts/console-source.cjs | scripts/build-console.js --local |
| 双塔阵容、秘境补购 | arena_pvp.js，DEFAULT_DT_HEROES。console.js，refillSecret648 | tests/tower-secret.cjs、tests/secret648.cjs |
| 其他活动与养成 | chess-runner.js、activity-draw.js、home-runner.js、pet-growth.js、pet-growth-panel.js | 按模块在 tests 中查找 |
| 安卓原菜单、活动与角斗场 | android/app-base.js、android/modes-panel.js。scripts/android-modes.cjs 提取网页逻辑 | tests/android-modes.cjs、tests/tower-secret.cjs |

完整功能见 [项目需求](docs/跃动助手项目需求文档.md)，按标题定位。网页和安卓共用部分业务逻辑，修改被提取函数的边界后要验证安卓构建。运行包和加载器对应关系见 [发布流程](RELEASE.md)。
