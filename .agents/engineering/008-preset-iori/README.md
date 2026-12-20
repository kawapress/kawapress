# 008 iori 博客预设

- 状态：done（`0.10.2` 发布 `@kawapress/preset-iori` 0.1.0，官方文档见 `docs/guide/presets.md` 与 `docs/plugins/iori.md`）
- 关联规约：`.agents/specs/preset-iori/`；`core-product` 的「五、Preset」「6.2 Token」「8 类型扩展点」
- 相关规则：`.agents/rules/parallel-delivery.md`、`.agents/rules/plugin-naming.md`

## 目标与范围

新增 `@kawapress/preset-iori`；核心统一 nagi 与 iori 同名的 `themeConfig` 字段类型；`e2e/fixtures/blog-site` 示例站。文档站的“其他预设”章节在本单元合入后单独做。

## 顺序

1. **核心与 nagi**：`SiteLogo`、`NavItem`、`SocialLink`、`FooterConfig`、`Appearance` 类型移到 `kawapress` 并导出；nagi 改为引用它们，`footer` 放宽为 `boolean | FooterConfig`，旧的 `footerLicenseText` 等继续可用。
2. **包骨架**：`iori()` 组合插件、选项校验（`hostname` 缺失时关掉 feed/og-image/sitemap 并警告一次）、Zod frontmatter schema、`posts.dir` 下缺 `date` 报错。
3. **文章索引**：`virtual:kawapress-iori-posts`，阅读时长，`usePosts()` / `usePost()`。
4. **页面生成**：`api.pages()` 生成归档、标签总览、每个标签一页；站点已有同路由文件时跳过（路由写成 `/[...archive]/` 这类带剩余参数的模板，生成函数才能返回空列表）。
5. **UI**：Layout / NotFound、首页、归档、标签、文章、项目、普通页；Token 映射；深浅色切换；脚注转边注（markdown 层）与开关；引文出处。
6. **字体**：构建期按页面子集化（霞鹜新晰黑 / 文楷），dev 同样按页子集、内存提供；Lighthouse 不得低于系统字体，实测记录在规约“字体”一节。
7. **验证**：单元测试、`pnpm lint`、`pnpm typecheck`、e2e 夹具（dev + build）、浅深色与 390px 截图。

## 风险

- `themeConfig` 是全局接口合并，iori 与 nagi 同名字段类型不一致会让同时依赖两者的工程类型检查失败；第 1 步先做并加类型测试。
- 生成侧代码在构建中不能用动态 `import()`（见并行交付规则）。
- 字体：整套切片会让 Lighthouse 掉到 69（实测），只能按页子集化；新晰黑、新致宋为 IPA 许可，产物须附许可文本。
- `api.pages()` 必须在 `setup()` 里调用：在 `configResolved()` 里调用不会报错，但页面注册表已经建好，页面静默丢失。iori 因此从 `iori()` 收到的用户配置读 `posts`，站点值在生成时惰性读取。核心是否应对迟到的调用报错，待后续单元决定。
