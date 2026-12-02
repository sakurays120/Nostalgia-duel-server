# 变更说明：测试基线清零 + 默认 profile 统一为 goat

日期：2026-12-02 ｜ 分支：`goat-rule1` ｜ 范围：4 个 commit（`2e4098c` → `7e7d808`）

## 概要

本轮工作解决了分支上遗留的 **16 个失败测试套件（27 个失败用例）**，让全量测试恢复全绿
（**208 套件 / 1561 用例全部通过**），并把 goat 确立为**正式资源锁格式**与**全链路默认
profile**。除资源锁生成器外，全部改动只涉及测试与配置，未动对战业务逻辑。

> 前置说明：这 16 个失败套件是历史基线（goat 分支演进过程中测试契约未同步），
> 经逐一排查确认与本轮之前的 Web 对战页、录像播放页、卡图改动无关。

## 四个 commit

### 1. `2e4098c` 测试预期跟进 goat 分支（13 个套件，只改测试）

| 类型 | 套件 | 改法 |
|---|---|---|
| goat 已纳入格式体系 | NostalgiaFormat / NostalgiaJoinStrategy / DirectNostalgiaRankedJoin / ResourcePoolResolver / PlayerInfoMessage / GetResourceVersionController | 更新断言：goat `rule=1`、2011 profile 开放 goat、PIN 放宽为 4–6 位字母数字、mock lock 补 goat 摘要 |
| 套件语义本就只针对 2011/2005 后卡 | NostalgiaArchetypeEffects / historical-rulings coverage / NostalgiaWasmDuel / NostalgiaSetcodeCompatibility / token-creation | 遍历改回 1103/1109（六武众、剑斗兽、Gorz 等卡 goat 卡池本就不存在） |
| 慢机超时 | RoomActionQueue | 压力测试超时放宽到 30s（逻辑正确，慢机 7.7s 完成） |

### 2. `aa48aed` ArchitectureGuard 允许清单

`SimulateReplayPlayback.ts`（录像回放重模拟）的 5 条对 `@ygopro/*` 层依赖加入
`KNOWN_COUPLINGS`，并注明待回放模拟下沉到 ygopro 层后移除。

### 3. `63ba0f8` goat 升级为正式资源锁格式（含业务代码改动）

`src/ygopro/ygopro/NostalgiaResourceGenerator.ts`：

- **goat 白名单改用 `formats/goat/cards.cdb` 独立派生**。原因：goat CDB 有 75 张卡不在
  2011 base（73 个 token + `71650854`/`82301904` 两张实卡），白名单校验必须用 goat 自己
  的数据库。lflist 缺 `$whitelist` 且缺 goat CDB 时保留原有 "GOAT needs a curated" 报错。
- **边界检查删除 goat 占位分支**：任何 profile 下 goat 目录都要求完整资源
  （README / lflist.conf / cards.cdb / lock.json / script）。
- **固定卡池契约新增 `goat: 1740`**（`EXPECTED_NOSTALGIA_POOL_SIZES`）。
- **修复 token 校验隐藏 bug**：`validateBaseTokens` 的 goat 过滤器在 2011 profile 下把
  token 引用集过滤残缺，导致 55 个 base token 被误报"未被脚本引用"。实测 base 脚本引用
  79/79 全覆盖、goat CDB 152 个 token 为超集，过滤器在两个 profile 下都不需要。

资源锁文件：

- `formats/goat/lock.json`：`scripts.sha256` 同步当前脚本内容（`2fc917… → dc93b1…`）。
- **`lock.json`（root，2011 profile）重新生成**：仅新增 goat 格式段（19 行），
  1103/1109 段未变。

测试：fixture 建完整 goat 目录（1740 卡池），固定池断言加 goat，"GOAT 占位"用例重写为
"goat 目录多余条目拒绝"。

### 4. `7e7d808` 默认 profile 统一为 goat

检查发现的不一致：运行时 `src/config` 默认已是 `"goat"`（docker-compose 未覆盖
`NOSTALGIA_PROFILE`），但 `jest.config.js` 强制 `2011`，另有 6 处库函数默认参数为
`"2011"`。本轮统一：

- `jest.config.js` 测试环境默认 → `goat`
- `getActiveNostalgiaFormatIds`、资源锁 write/check/边界检查、
  `resolveBaseDatabaseDirectory`、`resolveResourceLockPath` 共 6 处默认参数 → `goat`
- 生产代码全部显式传 `config.resources.profile`，默认参数改动**不影响生产路径**
- 12 个 2011 多格式语义的套件显式设置 profile（join 策略、ranked 加入、join handler、
  socket-server 集成 ×4、ResourceLoader、版本控制器 mock、资源生成器 root-lock 用例）

## 行为变化（团队需知）

1. **未设置 `NOSTALGIA_PROFILE` 时，运行时默认 goat**（此前已如此，本轮只是让测试与
   库函数默认值对齐，消除"默认行为与生产不一致"的隐患）。
2. **goat 是资源锁的正式格式**：root lock 与 goat lock 都把 goat 卡池（1740 张）、
   lflist、脚本哈希纳入完整性校验；`formats/goat/` 目录在任何 profile 下都要求完整资源，
   不再接受"仅占位"状态。
3. **2011 profile 的 root lock 校验恢复可用**（此前因 token 校验 bug 一直处于损坏状态）。

## 验证结果

- `npm run lint`、`npm run build` 通过
- **全量测试 208 套件 / 1561 用例全部通过**（修复前：16 套件 / 27 用例失败）
- 资源锁两条校验路径通过：
  - `npm run check:nostalgia-resources`（goat profile）→ integrity check passed
  - root lock（2011 profile）check OK

## 部署注意事项

1. 服务器需重新 `npm run build` 并重启。
2. **两个资源锁文件必须随代码一起同步**：`nostalgia-resources/lock.json`（root）与
   `nostalgia-resources/ygopro/formats/goat/lock.json`。锁与资源内容严格逐字节校验，
   只更新代码不同步锁会导致启动时 `resource lock drift` 拒载。
3. `NOSTALGIA_PROFILE` 显式配置不受影响；未配置时默认 goat（与宝塔现有部署一致）。
4. 卡图文件名此前已补齐 8 位（`cards/card_img_full/goat/`，182 张重命名），部署若从
   git 拉取会自动带过去；Web 对战页/录像播放页引用的是补零后的路径。

## 后续事项（可选）

- 回放重模拟逻辑（`SimulateReplayPlayback.ts`）可择期下沉到 `src/ygopro` 层，
  届时移除 `KNOWN_COUPLINGS` 中的 5 条豁免。
- 1103/1109 的白名单数量契约（5197/5310）与 goat（1740）已在
  `assertFixedPoolSizes` 中固化，后续改卡池需同步更新该契约与 root lock。
