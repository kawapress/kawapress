---
title: Comments
description: Host page discussions in GitHub Discussions and embed them cleanly with Giscus—no database or auth backend required.
---

# Comments

Readers often finish a doc with a follow-up question or a helpful tip to share. `@kawapress/plugin-comments` adds a comment thread to the bottom of documentation pages, storing discussions in GitHub Discussions so your site needs no database or login system.

Under the hood, it uses [Giscus](https://giscus.app) to render a GitHub Discussions category inside an iframe; readers sign in with their own GitHub accounts to comment.

## Prepare a repository {#prepare-the-repository}

1. Choose a public GitHub repository to host discussions (it does not have to be the same repository as your docs).
2. Open **Settings → General → Features** in that repository and enable **Discussions**.
3. Create a discussion category in **Discussions** (for example, `Comments`). Using the **Announcements** type is recommended so only maintainers and the Giscus bot can create threads while everyone can reply.
4. Install the [giscus app](https://github.com/apps/giscus) and grant it access to the repository.

## Copy the four IDs {#copy-the-four-ids}

Visit [giscus.app](https://giscus.app) and enter `your-name/your-repo` under **Repository**. After picking a category, the page generates a snippet similar to:

```html
<script
  src="https://giscus.app/client.js"
  data-repo="your-name/your-repo"
  data-repo-id="R_kgDOxxxxxxx"
  data-category="Comments"
  data-category-id="DIC_kwDOxxxxxxx"
  data-mapping="pathname"
  ...
></script>
```

Copy these four attributes into your plugin config:

| Option | Source attribute |
| --- | --- |
| `repo` | `data-repo`, e.g. `your-name/your-repo` |
| `repoId` | `data-repo-id` |
| `category` | `data-category`, the discussion category name |
| `categoryId` | `data-category-id` |

`repoId` and `categoryId` are GitHub node IDs rather than URLs or display names—copy them verbatim.

## Install and enable {#enable-the-plugin}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-comments
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-comments
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-comments
```
:::

```ts
import commentsPlugin from '@kawapress/plugin-comments'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    commentsPlugin({
      giscus: {
        repo: 'your-name/your-repo',
        repoId: 'R_kgDOxxxxxxx',
        category: 'Comments',
        categoryId: 'DIC_kwDOxxxxxxx',
      },
    }),
  ],
})
```

Rebuild your site and every documentation page will display a comment thread at the bottom. If any of the four required IDs is missing, the build fails and reports the empty field.

## Options {#options}

All `giscus` options other than the four IDs are optional:

| Option | Default | Description |
| --- | --- | --- |
| `mapping` | `'pathname'` | How pages map to discussions: `pathname`, `url`, `title`, or `og:title`. |
| `strict` | `false` | Require exact title matching between the page and discussion. |
| `reactionsEnabled` | `true` | Show the reaction bar above the thread. |
| `inputPosition` | `'bottom'` | Place the comment box above (`'top'`) or below (`'bottom'`) the thread. |
| `loading` | `'lazy'` | Iframe loading strategy: `'lazy'` or `'eager'`. |

`mapping` determines which discussion corresponds to each page. The default `'pathname'` works well for most sites. The `'specific'` and `'number'` modes require manually assigning a discussion ID to every page and are not currently supported.

### Customize the heading {#customize-the-heading}

The section heading adapts to the site language ("评论" on Chinese pages, "Comments" elsewhere). Use `labels` to override it globally, or `localeLabels` for specific locales:

```ts
commentsPlugin({
  giscus: { repo, repoId, category, categoryId },
  labels: { heading: 'Discussion' },
  localeLabels: {
    en: { heading: 'Reader notes' },
  },
})
```

Keys in `localeLabels` match your `locales` config, with `root` representing the default locale.

## Disable comments on a single page {#turn-comments-off-for-one-page}

Set `comments: false` in page frontmatter to hide the comment section on that page:

```md
---
title: Changelog
comments: false
---
```

## Runtime behavior {#what-happens-in-the-browser}

- Built HTML contains only a heading and an empty placeholder container, keeping static page payloads lightweight.
- `https://giscus.app/client.js` loads lazily only once the comment container scrolls within 200px of the viewport—readers who just skim the content pay zero script cost.
- Toggling between light and dark themes updates the Giscus widget in place without reloading the iframe.
- Client-side route transitions automatically mount the discussion matching the new page.
- Widget UI language follows your locale's `lang` setting (`zh-CN` for Chinese, `en` for all other locales).
- Comments append to the `doc` outlet (rendered only by documentation layouts), so home and plain pages never display them.
- Plugins targeting the same outlet follow the order of your `plugins` array. Place `commentsPlugin()` after `lastUpdatedPlugin()` to render comments below the last-updated bar.

## Limitations {#limitations}

- Relies on a third-party script hosted at `giscus.app`. On restricted networks, documentation content still renders normally without the comment thread.
- Does not expose comment counts; query the GitHub API directly if needed.
- Disabling comments on a page removes the container completely, leaving no empty spacing.
