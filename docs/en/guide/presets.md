---
description: Learn how KawaPress presets work, how to switch presets, and how to author your own preset with definePreset.
---

# Presets

Out of the box, KawaPress ships with nagi (凪), a built-in preset for documentation sites. When you want to run a personal blog or switch to a completely different layout and plugin stack, you can use another preset—such as the second official preset, [iori (庵)](/en/plugins/iori)—or wrap your own with `definePreset()`.

## What Is a Preset and How to Switch {#what-is-a-preset}

In KawaPress, a preset is not a separate runtime layer. It is a configuration factory that bundles default site settings with an ordered list of plugins (a theme, Markdown extensions, syntax highlighting, and more) so a site can start writing without wiring every plugin by hand.

Switching presets does not require a `presets` array—simply replace the outer config function in `kawapress.config.ts`:

```ts
// Built-in documentation preset: nagi
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

```ts
// Personal blog preset: iori
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: 'My Blog',
})
```

With any preset, you can still append plugins through `plugins` or replace a built-in plugin in place by passing another plugin with the same `name` (see [Plugin System](/en/plugins/plugin-system#replace-a-preset-plugin)).

## nagi vs iori {#nagi-vs-iori}

The two official presets target different kinds of sites:

| Aspect | nagi (凪) | iori (庵) |
| --- | --- | --- |
| Purpose | Technical documentation and project sites | Minimalist personal blogs |
| Installation | Built into `kawapress`, imported from `kawapress/nagi` | Installed separately as `@kawapress/preset-iori` |
| Layout | Top bar, left sidebar tree, doc body, right table of contents, plus `home` and `page` layouts | Quiet single-column reading layout (`640px` prose width), no sidebar |
| Generated pages | Markdown files on disk only | Generates the archive, tag overview, and per-tag pages (a Markdown file on the same route replaces one) |
| Built-in extras | Local search, code groups, `llms.txt`, Shiki Twoslash, language menu | Post index and reading time, sidenotes, a project list, per-page font subsetting, image zoom, RSS/Atom/JSON feeds, and OG share images |

Both presets share the same core content plugins (containers, GitHub alerts, badges, table of contents, emoji, UnoCSS, code blocks, Shiki) and map their palettes to the 17 core `--kawa-*` design tokens, so official and third-party plugins work across both.

See [iori Blog Preset](/en/plugins/iori) for the full guide.

## Writing Your Own Preset {#writing-your-own-preset}

KawaPress exports `definePreset()` (returning `KawapressPreset`) from `'kawapress'` so you can bundle defaults and plugins into a reusable preset function:

```ts
import { codeBlockPlugin } from '@kawapress/plugin-code-block'
import { shikiPlugin } from '@kawapress/plugin-shiki'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export const myPreset = definePreset({
  plugins: [
    myThemePlugin(),
    codeBlockPlugin(),
    shikiPlugin(),
  ],
})
```

`definePreset()` handles merging consistently:

- Top-level config fields from the user override the preset's defaults.
- Preset plugins run first and user plugins are appended after them; if a user passes a plugin with the same `name` as a preset plugin, it replaces the preset's plugin in its original position.

When your preset needs its own top-level options (the way `nagi()` accepts `search` / `llms` or `iori()` accepts `hostname` / `fonts`), wrap `definePreset()` inside a function that maps those options to plugins:

```ts
import type { KawapressConfig } from 'kawapress'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export interface MyPresetConfig extends KawapressConfig {
  accent?: string
}

export function myPreset(userConfig: MyPresetConfig = {}): MyPresetConfig {
  const { accent, ...siteConfig } = userConfig
  const createConfig = definePreset({
    plugins: [
      myThemePlugin({ accent }),
    ],
  })
  return createConfig(siteConfig)
}
```

When augmenting `ThemeConfig`, reuse the shared types exported by `kawapress` (`SiteLogo`, `NavItem`, `SocialLink`, `AppearancePreference`, `FooterConfig`) for `logo`, `nav`, `socialLinks`, `appearance`, and `footer` so multiple presets can be installed in the same TypeScript project without conflicting declarations.

To build the theme plugin inside your preset (`Layout`, `NotFound`, `<KawaOutlet>`, and `--kawa-*` tokens), see [Theme Development](/en/plugins/theme-development).
