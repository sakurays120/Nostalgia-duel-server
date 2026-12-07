# Nostalgia Duel Server · GOAT

`goat-rule1` 是面向 YGOPro 客户端的独立 GOAT 服务端分支。赛制采用 2005 年 4 月 TCG 禁限卡表 `2005.4.1 W/O Exarion`、大师规则 1、8000 LP 和三局两胜制，支持局间换备、观战、录像和可选的排位天梯。GOAT 卡池白名单包含 1,740 个卡号，其中 1,718 个可入组。详见 [GOAT 卡池与资源说明](./nostalgia-resources/ygopro/formats/goat/README.md)。

## 最近已完成的修改

以下按 2026 年 12 月 1 日至 7 日已纳入 `goat-rule1` 的提交整理。代码链接指向提交时的完整差异，实际运行版本以部署的提交为准。

| 日期 | 修改部分 | 已实现内容 | 代码查阅 |
| --- | --- | --- | --- |
| 2026-12-07 | 伤害步骤与录像兼容 | 加入 GOAT 六个伤害子步骤的处理时序。战斗伤害诱发先独立结算，再处理反转效果。补充伤害计算时的发动顺序、每段连锁限制和录像规则位，保留历史核心供旧录像回放。 | [587d054](https://github.com/sakurays120/Nostalgia-duel-server/commit/587d05431265f0a429c3d884bedd6c29858b48de) · [09f39de](https://github.com/sakurays120/Nostalgia-duel-server/commit/09f39ded92ccbbca8ae1c2bd39f1df3435517fd4) |
| 2026-12-06 | 诱发效果的触发状态 | 保留公开区域怪兽效果满足条件时的区域、表示形式和玩家信息，覆盖翻开后回手或重新盖放、暗杀者送墓后回到卡组顶等场景。 | [1bb909a](https://github.com/sakurays120/Nostalgia-duel-server/commit/1bb909af621294f7358fe89287e00a69450719a1) |
| 2026-12-06 | 结束阶段手牌调整 | 因手牌上限弃牌后开放响应，支持相关卡片发动及后续诱发效果，处理完毕后重新检查手牌上限。 | [fc19fb4](https://github.com/sakurays120/Nostalgia-duel-server/commit/fc19fb422af462cecc96cbdb40cb6b9aad29ad49) |
| 2026-12-03～04 | 决斗计算器 | 新增单文件计算器并接入 GOAT 导航，加入 LP 输入、硬币、骰子、记录回滚、自定义数字键盘、格式选择和查卡功能，统一为霓虹科技样式。 | [783d022](https://github.com/sakurays120/Nostalgia-duel-server/commit/783d022cacf63a2623f5156ac6943a8b6ae747e0) · [ae95dbe](https://github.com/sakurays120/Nostalgia-duel-server/commit/ae95dbe55689807b509a45bfaf15314f9b61f486) · [dce79e5](https://github.com/sakurays120/Nostalgia-duel-server/commit/dce79e5678a0c60790a7652c73e9755cd7e06902) · [7f6be52](https://github.com/sakurays120/Nostalgia-duel-server/commit/7f6be5254c288b1b07cce74ce658b34af29f981d) |
| 2026-12-03～04 | 查卡与排行榜导航 | 加入卡片规则查询接口、搜索列表和详情页面，补全中文规则字段与卡名，支持详情中英切换，调整移动端导航和使用率、卡组胜率页面的入口样式。 | [d279792](https://github.com/sakurays120/Nostalgia-duel-server/commit/d2797922dc895de054e3dfa6a99cd1ada537901c) · [5bcf9e6](https://github.com/sakurays120/Nostalgia-duel-server/commit/5bcf9e63e82cc05836a68463c97738ed9601cbd6) · [16488ab](https://github.com/sakurays120/Nostalgia-duel-server/commit/16488abe02321e874b8f6fd8a0df15eece5c8c1e) · [8735d3e](https://github.com/sakurays120/Nostalgia-duel-server/commit/8735d3e0c9a5ec5082416edbe83f15bfdd140ba5) · [955ae41](https://github.com/sakurays120/Nostalgia-duel-server/commit/955ae4126983401f64ab9a0e363ab3fa517abab8) · [d436ec8](https://github.com/sakurays120/Nostalgia-duel-server/commit/d436ec89c0f0bb25dcf3c0fd2b51ac8860e0d186) |
| 2026-12-01～03 | 网页录像播放 | 调整播放页面和场地区域显示，修正区域归属与守备表示方向，卡组和额外卡组使用卡背及数量显示，卡图统一读取本地 GOAT 资源。 | [7c630f0](https://github.com/sakurays120/Nostalgia-duel-server/commit/7c630f0acacab2bd2428d7095989574b9c7d643d) · [b175813](https://github.com/sakurays120/Nostalgia-duel-server/commit/b175813adf176094454d14a0dc308206db006be5) · [a6b2aaa](https://github.com/sakurays120/Nostalgia-duel-server/commit/a6b2aaa800ca14f89a9b20f6f121f4943a5f5354) · [ccdeac4](https://github.com/sakurays120/Nostalgia-duel-server/commit/ccdeac47d051783eb40725c7a23a7c068023cc14) · [e3de234](https://github.com/sakurays120/Nostalgia-duel-server/commit/e3de234cec6a77c081bdfc0002ff1f95aa41ca71) |
| 2026-12-01～03 | 资源锁与默认环境 | 默认环境统一为 GOAT，升级 GOAT 资源锁格式并调整 2011 校验，固定资源文件的换行方式以保证跨平台哈希一致。 | [63ba0f8](https://github.com/sakurays120/Nostalgia-duel-server/commit/63ba0f82857aed2996a34770a4758aeb0a0ad1f5) · [7e7d808](https://github.com/sakurays120/Nostalgia-duel-server/commit/7e7d808c5e5c7fbfc6b266515dae63ea127a8a1a) · [af5fc91](https://github.com/sakurays120/Nostalgia-duel-server/commit/af5fc9135cc7060fc0ec92ef4ccfefd1d1d48d07) |

完整历史见 [goat-rule1 提交记录](https://github.com/sakurays120/Nostalgia-duel-server/commits/goat-rule1)。

## 玩家接入

使用兼容协议版本 `0x1362` 的 YGOPro 客户端。主机地址与端口以服务器公告为准。自行部署时，默认决斗端口为 TCP `706` 或 WebSocket `4002`。

| 用途 | 客户端「主机密码」 | 玩家名 |
| --- | --- | --- |
| 好友约战 | `goat#1001` 等，`#` 后填十进制房间号 | 昵称 |
| 天梯排位 | 留空、`TT` 或 `goat#TT`，均进入 GOAT 排位队列 | `昵称$PIN`，例如 `玩家A$Ab123` |

好友约战时，双方填写相同房间号。观战者填写同一房间标识，满员后以观战身份加入。排位由服主启用，首次使用新昵称加入时注册账号，之后使用相同的昵称和 PIN 登录。PIN 支持 4–6 位英文字母或数字，区分大小写。`昵称$PIN` 的完整输入最多占 20 个 UTF-16 码元。双方提交合法卡组并准备后，由房主点击开始。

## 天梯、录像与卡组统计

在部署实例的网页地址下打开 `/leaderboards/goat?tab=ladder`，可查看赛季榜和总榜。完整排位比赛结束后，战绩和积分按 GOAT 赛制保存。

- 打开榜单页面的「录像下载」标签，可以按昵称或卡组类型筛选，再选择「观看录像」或「下载 .yrp」。该页面也公开排位双方第一局初始卡组的类型与可下载的 `.ydk`。网页回放由服务端 WASM 核心重演已保存的录像，GOAT 回放可使用仓库随附的历史核心。用客户端本地打开 `.yrp` 时，客户端核心需识别 GOAT 录像写入的规则位。详见 [GOAT 决斗核心](./vendor/goat-core/README.md)。
- 「使用率」和「卡组胜率」基于天梯每场比赛第一局的初始卡组。分类器按 YDK 模板核对主卡组、额外卡组和副卡组各自的卡号及张数，允许加入模板外的卡。命中多个模板时，选三组总张数最少的模板。总张数相同时按模板目录顺序选取。未命中归为「其他」。

## GOAT 规则与历史裁定

GOAT 房间使用独立的 [WASM 决斗核心](./vendor/goat-core/README.md)，支持召唤成功后的起动效果优先权。攻击卷回允许改选攻击怪兽，两只攻击力均为 0 的攻击表示怪兽交战时双方进入战斗破坏判定，战斗伤害为 0。回合玩家若在同回合取得对手刚在其场上召唤或特殊召唤的怪兽，可在主要阶段按通常限制手动变更其表示形式。

先满足条件的强制诱发效果先进入连锁。同一时点满足的强制效果仍按回合玩家优先和玩家选序处理。用己方《三眼怪》或通过《灵魂交错》用对方的《三眼怪》解放召唤《炎帝 泰斯塔罗斯》时，均为 C1《三眼怪》、C2《炎帝 泰斯塔罗斯》。

| 卡号 | 卡名 | GOAT 裁定 |
| --- | --- | --- |
| 31786629 | 雷龙 | 卡组没有同名卡时仍可丢弃发动。有可加入手牌的同名卡时，选择 1 至 2 张加入手牌并展示。 |
| 63519819 / 64631466 | 千眼纳祭神 / 纳祭之魔 | 吸收效果处理时，发动者已离场或变成里侧表示，原对象留在对方场上。 |
| 6733059 | 死灵之巢 | 翻开发动时只翻卡。表侧存在后，可在合法时点除外自己墓地的怪兽作为代价，处理时选 1 只等等级的表侧怪兽破坏。 |
| 80604091 | 血之代偿 | 表侧存在后，可在自己的主要阶段或对方战斗阶段的适用时点支付 500 LP，进行 1 次通常召唤或盖放。 |
| 93016201 | 王宫的弹压 | 翻开发动时只翻卡。表侧存在后，双方均可在合法时点支付 800 LP，无效不入连锁的特殊召唤，或连锁无效包含特殊召唤的效果。 |
| 45986603 | 强夺 | 被夺取的怪兽翻为里侧表示后，仍由夺取方控制。 |
| 39537362 | 旅人的试练 | 战斗阶段开始时提示可翻开发动。翻开时只进行卡片发动，已表侧存在后可在对方攻击宣言时发动效果。 |
| 21598948 | 怪兽箱 | 战斗阶段开始时提示可翻开发动。翻开时只进行卡片发动，已表侧存在后在对方攻击宣言时处理效果。 |
| 52860176 | 凭依的血魂 | 处理时按剩余怪兽区数量取得控制权。符合条件的怪兽多于空位时，发动者必须选满空位，剩余怪兽破坏。没有空位时，符合条件的怪兽全部破坏。 |

死灵之巢与王宫的弹压的修正见分支提交 [`d7b0141`](https://github.com/sakurays120/Nostalgia-duel-server/commit/d7b0141c0ab6e1d7036cd28afd590dd68b3290dd)。裁定来源及早期脚本记录见 [GOAT 历史裁定台账](./docs/goat/historical-card-rulings.md)。

### 控制权转移裁定核对

| 场景 | 当前 GOAT 核心行为 |
| --- | --- |
| 处理控制权转移时，接收方已无可用怪兽区 | 已实现。WASM 对局验证了连锁《活死人的呼声》填满最后一格时，《精神操作》和《强夺》的对象会破坏。 |
| B 在 A 的回合发动《替罪羊》，A 用《强夺》取得一只羊衍生物 | 已实现。A 当回合即可在主要阶段把该衍生物改成攻击表示。 |
| A 用《过浅墓穴》让 B 里侧特殊召唤《神圣魔术师》，再用《精神操作》取得控制权 | 已实现。A 当回合即可翻转召唤该怪兽。 |
| 对手用卡片效果直接把怪兽特殊召唤到回合玩家场上 | 尚未实现立即手动变更表示形式。WASM 对局使用《扰乱三人组》验证，核心仍保留当回合的表示形式限制。 |

## 本地启动

需要 Node.js **24.11.0 或更高版本**。默认启动 GOAT 约战，关闭排位和 Redis，无需部署数据库。

```bash
git clone --branch goat-rule1 --single-branch https://github.com/sakurays120/Nostalgia-duel-server.git
cd Nostalgia-duel-server
npm ci
cp .env.example .env
npm start
```

在兼容客户端连接 `127.0.0.1:706`，主机密码填 `goat#1001`。开发时可用 `npm run dev` 启动。配置项见 [.env.example](./.env.example)。

| 默认端口 | 配置变量 | 用途 |
| --- | --- | --- |
| `706` | `YGOPRO_PORT` | YGOPro TCP 决斗 |
| `4002` | `YGOPRO_WEBSOCKET_PORT` | YGOPro WebSocket 决斗 |
| `7922` | `HTTP_PORT` | 网页榜单、录像与 HTTP API |
| `4000` | `WEBSOCKET_PORT` | 实时 API 的 WebSocket |

## Docker 部署

首次部署时运行 `cp .env.example .env`。将 `.env` 中的 `SERVER_IMAGE` 指向由本分支构建的镜像，填写 `ADMIN_API_KEY`。也可在本机构建镜像并将其标签填入 `SERVER_IMAGE`。

```bash
docker build -t nostalgia-duel-server:goat .
```

### 仅约战

保持 `RANK_ENABLED=false` 和 `USE_REDIS=false`，使用单服务 Compose 配置。

```bash
docker compose -f docker-compose.cloud.yaml up -d
```

### 开启排位

使用 [排位 Compose 配置](./docker-compose.cloud.ranked.yaml)，同目录保留 [init.sql](./init.sql)。在 `.env` 中填写 `POSTGRES_PASSWORD` 与持久化目录绝对路径 `POSTGRES_DATA_DIR`，并核对 `POSTGRES_USER`、`POSTGRES_DB` 与现有数据库配置。该配置启用排位，使用 PostgreSQL 16，数据库端口仅绑定宿主回环地址。

```bash
docker compose -f docker-compose.cloud.ranked.yaml up -d postgres
docker compose -f docker-compose.cloud.ranked.yaml run --rm nostalgia-duel-server npm run migration:run:prod
docker compose -f docker-compose.cloud.ranked.yaml up -d
```

使用默认端口时，在部署主机访问 `http://127.0.0.1:7922/leaderboards/goat?tab=ladder` 核对天梯。数据库迁移也会导入 GOAT 卡组类型。需要发布使用率和卡组胜率时，运行以下命令。

```bash
docker compose -f docker-compose.cloud.ranked.yaml exec -T nostalgia-duel-server npm run rebuild:usage
```

在可访问同一数据库的源码环境中，可用 `npm run backfill:replay-decks -- --format=goat --dry-run` 预览历史录像回填，再用 `--execute` 替换 `--dry-run` 执行，完成后重建统计。录像可恢复第一局的主卡组和额外卡组，副卡组标记为未知。

## 资源与验证

卡库、禁限卡表、Lua 脚本、资源锁和决斗核心随应用一起发布和回滚。GOAT 先读取本赛制的 Lua 覆盖脚本，再回退到共用基础脚本。服务启动前校验资源锁，部署后可通过 `GET /api/resources/version` 核对实际启用的赛制和资源摘要。1103/1109 的裁定记录见 [2011 OCG 历史裁定台账](./docs/historical-card-rulings.md)。

```bash
npm run lint
npm test
npm run check:nostalgia-resources
```

资源检查会先构建项目。对已启动的本地 GOAT 实例执行 `npm run smoke:duel -- 706`，可验证约战、观战、真实 WASM 开局与换备。开启排位后，可在本地测试数据库上执行 `npm run smoke:ranked -- 706 7922`。排位冒烟会创建临时账号并写入战绩。

## 许可证

本项目由 [EDOpro-server-ts](https://github.com/diangogav/EDOpro-server-ts) 派生，采用 [MIT 许可证](./LICENSE)。
