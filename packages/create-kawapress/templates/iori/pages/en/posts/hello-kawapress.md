---
title: Hello, KawaPress
date: "2026-12-20"
description: Starting a personal blog with Markdown, sidenotes, and Vue.
tags:
  - KawaPress
  - Blog
---

# Hello, KawaPress

This is your first post, written in `posts/hello-kawapress.md`. Every Markdown file under `posts/` becomes an entry on the home page, in the [archive](/posts/), and on its [tag pages](/tags/).[^1]

> Good tools get out of the way so you can focus on the words.

## Writing a new post

Create another `.md` file in `posts/` with a `title` and a quoted `date`:

```yaml
---
title: What I learned this week
date: "2026-12-21"
tags:
  - Notes
---
```

When you are ready to publish, run `kawapress build` to generate the static site in `dist`.

[^1]: Footnotes render as sidenotes in the margin on wide screens, and inline below the paragraph on smaller screens.
