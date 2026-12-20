---
title: 你好，KawaPress
date: "2026-12-20"
description: 用 Markdown、边注与 Vue 开启个人博客。
tags:
  - KawaPress
  - 博客
---

# 你好，KawaPress

这是你的第一篇文章，写在 `posts/hello-kawapress.md` 里。`posts/` 目录下的每一篇 Markdown 都会自动出现在首页、[文章归档](/posts/)和对应的[标签页](/tags/)中。[^1]

> 好的工具会安静地退到身后，让你专心把话说清楚。

## 写一篇新文章

在 `posts/` 下新建一个 `.md` 文件，填上 `title` 和带引号的 `date`：

```yaml
---
title: 这周学到的一件事
date: "2026-12-21"
tags:
  - 笔记
---
```

准备好发布时，运行 `kawapress build`，静态站点会生成到 `dist` 目录。

[^1]: 脚注在宽屏下会作为边注排在正文右侧，在窄屏下则回到段落下方。
