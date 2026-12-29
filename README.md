# 智迹全球版

## [下载智迹 4.1 内测版 · Windows x64](https://github.com/erliu231/zhiji-global/releases/download/windows-v4.1.0-beta.1/Zhiji-Beta-4.1.0-x64.exe)

免登录，可与 3.0 并存。发帖、评价和回复仅在本机保存，参加线上社区仍需邀请。[内测版说明与校验值](https://github.com/erliu231/zhiji-global/releases/tag/windows-v4.1.0-beta.1)

## [下载智迹全球版 3.0 · Windows x64 安装包](https://github.com/erliu231/zhiji-global/releases/download/windows-v3.0.0/Zhiji-Global-3.0.0-x64.exe)

适用于 Windows 10/11 x64，需 .NET Framework 4.8 和现代浏览器。安装包约 35.4 MiB，内置 Node.js 运行环境。双击后确认安装，桌面将出现「智迹全球版 3.0」。优先使用 Edge 独立窗口，没有 Edge 时使用默认浏览器。

- 首次启动即可查看内置快照。联网后从公开来源刷新，日期以各榜单显示为准。公开来源可能暂时不可用。
- 关注与收藏保存在当前浏览器，清除站点数据会删除这些记录。数据库位于 %LOCALAPPDATA%\ZhijiGlobalData。桌面版不含云端身份同步、后台早报任务和 4.1 内测社区。
- 服务仅监听本机 127.0.0.1:37653，关闭页面后空闲约 5 分钟退出。再次使用请从桌面快捷方式启动。
- 从 Windows 设置的「应用」中卸载，个人数据会保留。安装包未经代码签名，可在[发布页](https://github.com/erliu231/zhiji-global/releases/tag/windows-v3.0.0)核对 SHA-256。

## 网页版同步与检查

- 星标、关注和收藏按身份同步。第一次打开新版时，浏览器里原来的星标会加入同步队列。没有登录身份的本地预览只使用浏览器存储。提醒权限仍由每台电脑单独决定。
- 榜单按北京时间保存最近约一个月的每日排名，可在新电脑上对照同一地区和测试组合。新增记录从首次成功采集开始。只有数据较完整且日期合理时才更新快照。
- 管理员在「同步与设置 → 来源监测」可看上次完整获取时间。连续三次没有取到完整数据时出现提醒，成功恢复后自动解除。早报保留可核实的内容。
- 关闭网页后，定时访问覆盖统计即可触发服务器按缓存周期检查固定的公开来源。统计仅返回各组的数量和时间，不含公告、身份、收藏或邀请。每组半小时内最多触发一次后台采集。用 `node scripts/check-sources.mjs <站点根网址>` 检查并回读计数。单独部署时需要绑定自己的定时任务。
- [智迹 4.1 内测代码](https://github.com/erliu231/zhiji-global/tree/beta-4.1) 单独维护。两个版本使用独立的数据库迁移，请勿把预览数据库混用。

追踪国内外智能体和模型的版本变化，支持按产品关注、查阅更新日历和离线阅读。仓库包含前端、服务端、数据库迁移和解析测试。

## GitHub 自动任务

- 推送到 `main`、`beta-4.1` 或向它们提交合并请求后，自动运行测试、类型检查与构建。代码发布和站点上线分开进行。
- 北京时间每天 07:37，自动读取 4.1 分支并用公开来源制作榜单和开源项目发布记录快照。在 Actions 页选择「智迹 4.1 每日榜单与版本备份」的成功记录下载，保留 30 天。缺失数据会重试，未通过核对的结果不会替换上次备份。任务只有仓库读取权限，不接触站点数据库和用户数据。

## 3.0 全球榜单和智能体库

- 首页新增全球榜单，支持全球、国内和海外筛选、同榜对比和按版本添加星标。通过站点路径 `/#ranks` 直达榜单，`/#library` 打开目录。
- [产品目录](lib/products.ts) 与原有 24 款产品合计 115 个条目。新增 37 个开源项目展示最近最多五条 GitHub 发布记录，13 个关联模型索引，40 个提供官网链接，另有 1 个已停用产品提供历史公告。模型索引和目录分开计数。
- 综合、数学推理、编程和性价比数据来自 [modelgrep](https://modelgrep.com/api)，前台每小时检查。综合榜使用 Artificial Analysis 智力指数。编程分按相同测试组合比较。性价比取综合分至少 30 的模型，按综合分除以 300 万输入加 100 万输出 Token 标价排序。
- 智能体执行榜使用 [Terminal-Bench 4.1](https://www.tbench.ai/?version=4.1) 的任务完成率，每 6 小时检查。推理速度榜采用 [TokenDyno](https://tokendyno.com/data/) 按服务商统计的近 24 小时平均值，每 15 分钟检查。训练计算量来自 [Epoch AI](https://epoch.ai/data/ai-models-documentation/estimation)，每日检查，包含估算值，无法表示实时 GPU 性能。TokenDyno 和 Epoch AI 数据依 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用，已筛选和排序。
- 页面打开时也会检查更新。来源不可用时沿用上次的完整记录。前三提醒需在榜单中开启，仅在前台运行，系统通知还需本机授权。原有的云端早报与重要更新任务保持原有范围。
- 本地预览辅助脚本仅操作预览数据库。首次运行测试使用 `node --test tests/*.test.mjs`，需要更新内置公开数据时执行 `node scripts/rank-data.mjs`。不要将个人信息或服务凭据加入快照。

## 收录与同步

- 初始收录 24 款产品，国内和海外各 12 款。可按编程开发、办公协作、个人助理及通用模型筛选，支持中英文名、别名与版本号搜索。
- 65 条精选记录均附原文。28 个更新来源的名称和链接见 [产品与来源](lib/catalog.ts)。网页、GitHub、RSS 与商店的解析规则在 [模型](lib/collect.ts) 和 [智能体](lib/agents.ts) 两个文件里。
- 自动导入 2026 年 12 月 23 日之后的发布。首批已收录的标签见 [基准清单](lib/baseline.ts)。公告时间、测试版本和正式版本分开记录。ChatGPT 日志同时追踪 dots，千问 Go! 只收录明确提及它的更新和单独核实的公告。应用商店查询仅返回指定地区当前版本。部分海外公告保留原文，可能因日志改版、访问限制或轮询间隔漏收。
- 首页可手动刷新。打开应用、回到前台且距上次检查超过 1 分钟，以及持续在前台每 15 分钟会检查更新。普通请求复用 10 分钟内的结果，手动刷新复用 1 分钟内的结果。服务器为每个来源保留最近 300 条自动记录。来源失败时显示已有记录，齿轮面板可查每个来源的状态与上次成功时间。

## 提醒与隐私

点右上角铃铛查看近 7 天记录，选择全部产品、仅我的关注或关闭。系统弹窗需要用户在本机开启并授予浏览器通知权限。首次成功检查建立基准，后续发现新记录才提示。同版本重复公告尽量合并，多个新版本可合为一条通知。页面关闭后不执行站内轮询。

私有站点按登录用户同步关注、星标和收藏，本地未登录预览则保存在浏览器中。设备保存上次检查结果、提醒偏好和阅读状态。离线阅读器提供最近 100 条公开摘要，不缓存身份接口、凭据或登录后的页面。清除站点数据会删除设备缓存。

## 部署说明

仓库使用本地开发配置，未绑定线上站点。服务端依赖 Cloudflare Workers 和 D1。生产环境需要单独配置数据库、身份验证与站点访问权限。仅从受信任的身份网关获取用户身份，禁止客户端直接提供用户身份请求头。

## 早报、中文解读与提醒

- 每日早报按北京时间的昨日公告日期整理。首页可以打开最近七期，重要更新排在前面。没有同步导读时，会按实际收录情况自动汇总。数据库按日期保存导读和中文解读，客户端读取最近 31 期。
- 详情提供使用建议、重要性依据和可用的英文摘录。未整理的海外记录先展示本地关键词提要，支持浏览器内置 Translator 的设备可在详情中翻译摘录。首次启用可能需要下载语言包。自动提要和译文可能有误，涉及适用范围、费用和版本限制时请核对原文。
- 重要性规则见 [解读模块](lib/insight.ts)。提醒范围和“只提醒重要更新”可叠加。关闭或过滤时仍会记住检查过的版本，重新开启后不会集中补发。
- 本机早报通知默认关闭。在铃铛里开启系统通知和早报通知后，北京时间上午 8 点至 12 点，应用在前台并且昨日有符合范围的条目时每天提醒一次。点击可进入早报。早报弹窗遵循本机关注范围和重要性过滤，早报页面仍列出全部收录条目。
- 关闭页面后需要另行配置消息任务。建议每天早上 8 点按北京时间整理昨日公告，每小时独立检查重要消息。推送代码不会自动部署或创建、修改这些任务。
- 在仅限所有者的私密 Sites 环境，可将早报任务关联到站点。通过受信任的服务请求读取 `GET /api/digest?prepare=1`，按照返回的 `instructions` 刷新来源、写入中文摘要并回读。服务请求应携带平台服务认证和 `X-Zhiji-Brief: 1`，不能使用浏览器用户身份。
- 早报同步接口依赖私有站点平台的服务认证，仅处理已收录的公开公告，不读取个人收藏。服务端根据公告日期和编号验证输入，重复提交会覆盖当期。部署到其他环境或更改站点受众之前，必须另行配置服务端身份验证或禁用写入。不要将服务凭据传入前端、源码或定时任务文本。

## 本地开发

使用 Node.js 24、npm 和 Git。第一次运行时为本地数据库按顺序应用三份迁移。旧数据库只执行还未应用的迁移。

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_lying_longshot.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_black_groot.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_sync_sources.sql
npm run dev
```

在 http://127.0.0.1:5173/ 预览。执行以下命令验证解析、去重、基准、提醒范围与类型。

```sh
node --test tests/*.test.mjs
node node_modules/typescript/bin/tsc --noEmit
```

部分品牌图标来自 [Lobe Icons](https://github.com/lobehub/lobe-icons)，许可见 [MIT License](public/brands/LICENSE.txt)。产品名称和标识归各自权利人所有。


