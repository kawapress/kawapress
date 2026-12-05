---
title: 把 Markdown 变成 Vue 组件的那一刻
date: "2026-12-02"
updated: "2026-12-04"
tags: [KawaPress, Vue]
description: 从一行 Markdown 到一个能水合的 Vue 组件，中间发生了什么。
---

# 把 Markdown 变成 Vue 组件的那一刻

写静态站点生成器的时候，最常被问到的问题是：Markdown 到底在哪一步变成了组件？[^1]

答案比想象中朴素。编译器把每个页面当成一个单文件组件的模板，剩下的交给 Vue。

> 好的工具应该让人忘记它的存在。
>
> — 某位不愿透露姓名的编辑器作者

## 编译的三步

1. 解析 frontmatter，校验它的形状。
2. 用 markdown-exit 渲染正文，插件在这里加上自己的规则。[^2]
3. 把结果包成 `<template>`，交给 `@vitejs/plugin-vue`。

```ts
export default iori({
  title: '青川',
  fonts: { body: 'lxgw-neo-xihei', quote: 'lxgw-neo-zhisong' },
})
```

## 为什么这样做

因为水合需要服务端和客户端渲染出一模一样的树，而 Vue 的编译器已经把这件事做好了。

[^1]: 另一个常见问题是它和 VitePress 有什么不同。
[^2]: 边注就是在这一步，由一条核心规则挪到正文旁边的。
