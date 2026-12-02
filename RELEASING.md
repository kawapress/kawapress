# 发布 KawaPress

KawaPress 有 26 个公开包，分两类：

- **核心版本组**：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi`。三个包互相依赖，实际上是一个产品，始终使用同一个版本号，一起发布。
- **插件**：其余每个插件有自己的版本号，有改动时单独发布，不跟着核心或别的插件升版本。

一次发布由 `scripts/release.mjs` 把全部包打包、校验，然后只发布「npm 上还没有这个版本」的包，其余的原样跳过，按依赖顺序发布。所以要发哪个包，只需要提高它自己的版本号。

打包前，脚本在临时暂存副本里把每个包 `src` 下的 TypeScript 模块编译成同目录的 `.js`，并把 `package.json` 里 exports 的 `import`/`default` 指向它们（`types` 仍指向源码）。仓库本身不会出现这些 `.js`，也不需要手动构建；规则见 `.agents/specs/core-product/` 的工程约定。

真正的发布在 GitHub Actions 里跑，走 npm 的 trusted publishing（OIDC）：工作流不需要、也不应该保存任何 npm token，npm 从 GitHub 的短期身份令牌里认出「这是 `kawapress/kawapress` 的 `release.yml`，跑在 `npm` 环境里」，然后才允许发布，并自动带上 provenance（来源证明）。推送 `v*` tag 之后全程自动，不需要人工介入。

发布成功后，同一个工作流还会把带 `@kawapress/` 前缀的包镜像到 GitHub Packages（`npm.pkg.github.com`），这样仓库页面右侧的 Packages 列表里能看到它们。认证用工作流自带的 `GITHUB_TOKEN`（job 权限 `packages: write`），不需要额外配置任何 token。GitHub 要求包的 scope 和仓库所有者同名，所以不带 scope 的 `kawapress` 和 `create-kawapress` 不会出现在那里。镜像只用来展示，用户仍然从 npmjs.com 安装；已经存在的版本会被跳过，重跑是安全的。

下面分成两部分：**只做一次的准备**，和**每次发版的固定动作**。

---

## 一、只做一次的准备

### 1. 创建 GitHub 环境 `npm`，只允许 `v*` tag 部署

发布 job 跑在名为 `npm` 的 environment 里。npm 的 trusted publisher 也绑定这个环境名，所以只有跑在这个环境里的发布才会被 npm 接受。环境不设审批人，只限制部署来源：只有 `v*` tag 触发的运行能进入它，其他分支即使改了 `release.yml` 也发不出去。

```sh
gh api --method PUT repos/kawapress/kawapress/environments/npm --input - <<'JSON'
{
  "reviewers": [],
  "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true }
}
JSON
gh api --method POST repos/kawapress/kawapress/environments/npm/deployment-branch-policies \
  -f name='v*' -f type=tag
```

核对：`gh api repos/kawapress/kawapress/environments/npm/deployment-branch-policies --jq '.branch_policies[] | .name + " " + .type'` 应输出 `v* tag`。

### 2. 给 npm 账号开两步验证

打开 <https://www.npmjs.com/settings/~/profile> → Two-factor authentication → 打开（Authorization 级别就够 publish 用）。

本地 `npm login` 之后，第一次运行写入类命令时 npm 会在浏览器里问你一次，之后有 5 分钟免打扰窗口。

### 3. 新增公开包时，先在 npm 上占位（bootstrap）

npm 的 trusted publishing 只能给**已经存在**的包配置，而 `release.yml` 会把所有包放在一次运行里发出去，缺一个就会中途失败——这是最难收拾的失败方式。所以每新增一个公开包，都要先手工在 npm 上占一个位置。

```sh
git switch main && git pull
npm login                      # 需要是 @kawapress 组织成员、kawapress 包 owner
pnpm release --bootstrap --version 0.0.1
```

`--bootstrap` 只发布「npm 上还查不到」的包，已经存在的包一律跳过。包内容走同一套暂存目录和 tarball 校验，发完会提示你接着跑 `pnpm release:trust --apply`。

**占位版本固定用 `0.0.1`，不要用要正式发布的版本号。**

- 占位只在 `--bootstrap` 时用 `--version` 指定，所有缺失的包都会被临时当作这个版本打包，不要求等于仓库里已提交的版本，所以新包的 `package.json` 里可以直接写将来要发的 `0.1.0`。
- 如果占位直接用 `0.1.0`，这个版本号就被一次「本地打包」永久占住了。之后 CI 用 Node 22 重新打包同样的代码，压缩结果大概率不是逐字节相同，npm 会直接拒绝：「0.1.0 已存在且内容不同」。而且 trusted publishing 要求配置好后 2 天内有一次**通过 CI 的成功发布**，被「已存在」跳过的包就永远等不到这一次发布。
- 占位包里 `kawapress` 等依赖会变成 `0.0.1`，那是 npm 上真实存在的早期版本，占位包不会因此装不上。
- 结论：**占位发 `0.0.1`，带真实内容的第一个版本（例如 `0.1.0`）一定留给 CI 去发。**

`--bootstrap` 会跳过 lint/typecheck/test/构建（这一步只是占坑，内容马上会被正式版本覆盖），但 tarball 校验一样跑。

新包第一次发布时，npm 会自己在 `0.0.1` 之前加一个 `0.0.0-stage` 版本（说明是 "Temporary package placeholder for staged publishing"），这是 npm 的行为，不是发布脚本发的。它不带 `latest` 标签，不影响安装，不用处理。

### 4. 配置 trusted publisher

一条命令搞定全部包，重复跑是安全的：

```sh
pnpm release:trust                                     # 只汇报：哪些包要改，不动任何东西
pnpm release:trust --apply                             # 真正让需要的包信任当前仓库的 release.yml
pnpm release:trust @kawapress/plugin-openapi --apply   # 只处理指定的包
pnpm release:trust --all                               # 不跳过，逐个读取全部包的配置
```

读配置要两步验证，所以它先做一次不需要登录的公开检查：如果某个包的最新版本是本仓库的 `release.yml` 通过 trusted publishing 发布的（看 npm 上的发布者和 provenance），说明配置已经能用，直接跳过。npm 上还查不到的包（还没 bootstrap）也跳过并提示。平时新增一个包，只有这个新包需要读配置和验证。

剩下的包，它先读 npm 上现有的配置，再决定怎么做：

- 已经是正确配置（仓库、`release.yml`、`npm` 环境、发布权限都对）的包，不碰。
- 没有配置的包，新建。
- 配置过期的包（比如仓库换了所有者，指向旧仓库），先撤销旧的，再新建。

npm 要求这类账号级操作必须做两步验证，这一步脚本无法代劳：第一次读取时 npm 会在终端里给一个链接，在浏览器里点一下确认，之后 5 分钟内的全部调用都免验证。所以**需要你在终端前点一次**。

几个容易踩的点：

- 配好之后 **2 天内必须完成第一次通过 CI 的成功发布**，否则这条 trust 配置会被 npm 自动清掉，需要再跑一次 `pnpm release:trust --apply`。
- 仓库改名或转移所有者之后，所有包都要用 `pnpm release:trust --all --apply` 再跑一次（配置里记的是旧仓库）。
- 手工检查：`npm trust list <包名>`。

### 5. 第一次 CI 发布成功之后，关掉 token 发布

把全部包的发布权限都改成「必须两步验证，不接受绕过两步验证的 token」（网页上的 Require two-factor authentication and disallow bypass 2fa tokens）：

```sh
pnpm release:lock            # 只汇报：哪些包已锁定、哪些还要锁，不改任何东西
pnpm release:lock --apply    # 只对还没锁定的包执行，每个包一次两步验证
```

它对每个还没锁定的包执行 `npm access set mfa=publish <包名>`，每条之间停 2 秒。CI 走的是 OIDC，不受这个设置影响。

npm 只能设置这个选项，不能读回来（`npm access` 没有对应的读命令，registry 也拒绝读取），所以已锁定的包记在仓库里的 `scripts/release/locked-packages.json`：

- `--apply` 每锁好一个包就立刻写进这份记录，中途失败也不会丢进度。跑完把这个文件提交到 `main`。
- 记录里已有的包直接跳过，不调用 npm，也就不会再要两步验证。以后新增公开包，只有新包需要验证一次。
- npm 上还查不到的包（还没 bootstrap）会被跳过并提示，等占位发布之后再跑。
- 如果某些包已经锁过（手工在网页上改的，或者是这份记录出现之前锁的），在网页上确认之后用 `pnpm release:lock --record` 把它们写进记录，不调用 npm。
- 怀疑记录和 npm 不一致（比如有人在网页上改回去了），用 `pnpm release:lock --apply --all` 对全部包重新执行一遍。

这一步做完，只有 CI 的 OIDC 和带两步验证的人工操作能发布，长期 token 彻底没用。要等第一次 CI 发布成功再改，否则万一需要救火，你会连手工发布的路都没有。

---

## 二、每次发版的固定动作

以「发 `plugin-mermaid` 的 0.2.1」为例：

```sh
# 1. 改版本号（只改 package.json，不发布）。可以一次写多个包。
pnpm release:prepare @kawapress/plugin-mermaid=0.2.1

# 2. 写更新日志：在 CHANGELOG.md 和 CHANGELOG.zh-CN.md 顶部加这个版本的一节，
#    并更新两份文件底部的版本链接。写法见下面的「发布说明」一节。

# 3. 提交并推 main（版本号和更新日志放在同一个提交里；发 kawapress 时 API 快照是新文件，要先 git add）
git add -A docs/api-snapshots
git commit -am "chore: 发布 plugin-mermaid 0.2.1"
git push origin main

# 4. 等 main 上的 CI 变绿（Actions → CI）

# 5. 打 tag，推 tag —— 这一步触发发布工作流，之后全自动
git tag v2026-05-30-mermaid
git push origin v2026-05-30-mermaid

# 6. 等 Actions → Release 跑完，核对结果
npm view @kawapress/plugin-mermaid version

# 7. 在 GitHub 上创建 Release，正文用更新日志里这个版本的那一节
gh release create v2026-05-30-mermaid --title "0.2.1" --notes-file <正文文件>
```

几条规则：

- 包名必须写完整的 npm 名（`@kawapress/plugin-mermaid`、`kawapress`）。目录名等简写一律拒绝，避免以后重名时发错包。
- 新版本必须高于该包当前的版本。
- **tag 只负责启动工作流，不表示版本号**：任何以 `v` 开头、没用过的名字都行，例如 `v2026-05-30`、`v0.3.0`。每次发布用一个新 tag。发布哪些包、发哪个版本，由已提交的各 `package.json` 决定。
- 发 `kawapress` 时，`release:prepare` 在改完版本号后会运行 `kawapress-typedoc snapshot`，把新版本的 API 快照写进 `docs/api-snapshots/kawapress/<版本>.json`，随版本号和更新日志放进同一个提交。文档站的 API 变更页靠这些快照生成；快照只记签名，不记注释。命令失败时版本号已经改好，按报错处理后手动运行 `pnpm --dir docs exec kawapress-typedoc snapshot`，再提交。
- 核心版本组的三个包必须一起写、写同一个版本，否则 `release:prepare` 报错。`create-kawapress` 里的 `kawapressVersion` 记着新建站点要装的核心版本，`release:prepare` 会自动把它改成 `kawapress` 的新版本。
- **每个包可以有自己的 README**：在 `packages/<目录>/` 下放 `README.md` 和 `README-zh-CN.md`，发布时原样打进包里。缺哪个就用仓库根目录的 `README.md` / `README.zh-CN.md` 补上，所以没写的包不受影响。中文版必须叫 `README-zh-CN.md`（用短横线）：npm 在包页面上展示第一个匹配 `README.*` 的文件，叫 `README.zh-CN.md` 会排在 `README.md` 前面，把中文版当成主页面。
- 插件对 `kawapress` 的 peer 依赖写成明确的兼容范围，例如 `"kawapress": "workspace:>=0.8.3 <0.10.0"`，发布后就是 `>=0.8.3 <0.10.0`。核心发新版本时，范围内的插件不用跟着发。核心的新版本超出某个插件的范围时，`release:prepare` 会报错：确认插件和新核心兼容后，放宽它的范围，并给这个插件也升一个版本。只有插件用到了核心新增的 API 时，才提高范围的下限。
- 其余包之间的依赖仍用 `workspace:^`，发布后变成 `^<对方当时的版本>`。例如 `preset-nagi` 依赖的内置插件发了新的小版本（0.x 阶段 `^` 不跨小版本），要让 nagi 用上它，就要给核心版本组也发一个版本。
- `release:prepare` 会列出「当前版本发布以后又改过、却没有升版本号」的包（测试文件的改动不算）。每个包和发布它当前版本的那个 tag 比较，而不是和最近一个 tag 比较，因为一次发布只发升了版本号的包。这只是提醒：这些改动这次不会发出去，需要的话把它们也写进这次的版本号列表。

`release.yml` 里有两个 job：

- `verify`：跑 lint / typecheck / test / 构建文档，再给每个包打 tarball 并逐个校验（README、不含测试文件、`workspace:`/`catalog:` 都换成了真实范围、导出目标存在），然后 `npm publish --dry-run` 一遍。它没有任何发布权限，也不需要 token。
- `publish`：`verify` 通过后自动启动，跑在 `npm` 环境里，同一个 tag、同一套校验，真实发布。

### 版本号已经在 npm 上时

脚本对每个包按 npm 上的情况分四种处理：

| npm 上的情况 | 处理 |
| --- | --- |
| 没有这个版本 | 发布 |
| 有，且 tarball 内容一致 | 续跑，只核对 dist-tag |
| 有，但内容不一致 | **跳过**，打印警告，不碰它的 dist-tag |
| 标签已指向该版本，元数据还没同步 | 等待元数据 |

"内容不一致"不等于源码有改动：同样的源码在不同机器上打出的 tarball 不一定逐字节相同。想把某个包的新源码发出去，必须升版本号。

这条规则让每次发布只动改过版本号的包：没提高版本号的包，哪怕源码改了也会被跳过，运行日志会列出这些「原样跳过」的包。想发布它的新源码，就提高它的版本号。

### 版本号怎么选

| 场景 | 版本号 | dist-tag |
| --- | --- | --- |
| 正式版 | `0.1.0` | `latest`（自动） |
| 测试版 | `0.1.0-beta.1` | `beta`（自动） |
| 其它预发布名 | `0.1.0-experimental.1` | `next` |

### 发失败了怎么办

- **报 `is not yet reported as latest`**：npm 已经接受了发布，但还没对外报告新的 `latest`。脚本发完后会并发等待所有包的标签，最多 15 分钟，通常足够；超时就重跑失败的 job（`gh run rerun <run-id> --failed`），已发布的包会被识别为 `(resumed)`。
- **中途失败（比如第 9 个包网络超时）**：直接重跑同一个工作流即可。脚本会先在 npm 上核对每个包，已经发好的、内容和本地 tarball 一致的就跳过（输出里会标 `(resumed)`），只补剩下的。**不要**改版本号重来。
- **报 `missing from npm`**：有包在 npm 上还不存在，回到第一节第 3 步补。
- **报 `already exists with different contents`**：这个版本号已经被别人（或自己手工）发过、且内容和这次打包不一样。这种情况下同一个版本号永远发不上去，只能换一个新版本号。
- **报 dist-tag 倒退**：说明 registry 上 `latest` 已经指向更高的版本，脚本拒绝把它挪回去。检查是不是重复发了旧版本。
- **tag 打错了**：`git push origin :<tag>` 删掉远程 tag，本地 `git tag -d <tag>`，改好再打。已经发出去的 npm 版本删不掉（npm 也不建议删），只能发新版本。

### 本地还能手工发布吗

能，但只用于救火和 bootstrap：

```sh
npm login
pnpm release --publish     # 会要求手输 publish 确认
```

这条路径和 CI 完全一致（同样的暂存、打包、校验、依赖顺序、dist-tag 保护），唯一区别是认证靠你的 npm 登录态，发布产物没有 provenance。正式版本请走 CI。

想先看一遍再决定？`pnpm release --dry-run`：跑全部质量检查和 tarball 校验，只是不推送。

---

## 三、发布说明

每个版本有两处公开记录，内容一致：

- **`CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`**：仓库里的长期记录，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，按版本倒序，每个版本写日期（`YYYY-MM-DD`）。
- **GitHub Release**：正文直接取自上面那个版本的一节。Release 的 tag 要用实际推送的那个 tag，标题用版本号。

每次发布写一节，标题用发布日期加主要的包和版本，例如 `## 2026-12-01 — kawapress 0.9.0, plugin-feed 0.1.1`；只发了一个插件时，标题就是那个插件和版本。节首用一个列表写清这次发布了哪些包、各自什么版本。每条变化前面注明属于哪个包，例如「**plugin-feed**：……」，核心版本组的变化不用注明。

一节更新日志按这个顺序写，没有内容的小节整节省略：

1. **破坏性变更**（Breaking changes）：放在最前面。写出旧名字和新名字，并按用户身份（站点作者、插件作者、主题作者）分别说明要做什么，附一段 `diff` 示例。
2. **新增**（Added）、**变更**（Changed）、**修复**（Fixed）：每条一句话，写用户能看到的变化，不写内部实现。
3. **迁移**（Migration）：有破坏性变更时，给出编号的升级步骤。

写作规则：

- 只写事实：这个版本改了什么，用户需要做什么。不写夸奖，不写「大幅提升」「全新」这类词。
- 只描述这个版本和上个版本之间的差别，不写开发过程。
- 版本号发错、没有发出去的 tag，不进更新日志。
- 同一个变化在中文和英文两份里都要有，意思一致。

## 四、相关文件

| 文件 | 作用 |
| --- | --- |
| `.github/workflows/release.yml` | tag 触发的发布工作流（`verify` + `publish`） |
| `scripts/release.mjs` | 入口，其余逻辑在 `scripts/release/` |
| `scripts/release/ci.mjs` | CI 模式判定：tag / 版本 / HEAD 校验，缺包报错文案 |
| `scripts/release/pack.mjs` | 暂存目录、打包、tarball 校验 |
| `scripts/release/github-packages.mjs` | 把带 scope 的包镜像到 GitHub Packages |
| `scripts/release/registry.mjs` | 已发布内容、dist-tag、缺包检查 |
| `CHANGELOG.md`、`CHANGELOG.zh-CN.md` | 每个版本的变更记录，中英文各一份 |
| `.github/release.yml` | GitHub 自动生成 Release 说明时的分类 |
| `scripts/trust-publishers.mjs` | `pnpm release:trust`，读取并校准全部包的 trusted publisher |
