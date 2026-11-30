# @kawapress/plugin-typedoc

TypeDoc integration for KawaPress: TypeScript API reference pages read from source.

[![npm version](https://img.shields.io/npm/v/@kawapress/plugin-typedoc?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/plugin-typedoc) · [简体中文](https://github.com/kawapress/kawapress/blob/main/packages/plugin-typedoc/README-zh-CN.md)

`@kawapress/plugin-typedoc` is part of [KawaPress](https://github.com/kawapress/kawapress), a Vue-first static site generator.

## Features

- API pages are generated at build time from your exports and JSDoc: an overview, one page per module, one page per symbol. No generated `.md` files to commit.
- Reader order: a symbol page says what it does, gives an example to copy, spells out the fields you pass in place, and folds the full type signature away. Overloads are tabs titled with `@usage`. Symbols are grouped by `@category`, so a reader finds "write a plugin" before "interface".
- `@example` blocks are compiled with Twoslash: a wrong example fails the build and names the symbol.
- `<ApiSignature of="my-lib!myFunction" />` shows a signature inside any article and follows the source.
- API snapshots per version give an "API changes" page: added, changed, deprecated, removed.
- An Agent Skill (`SKILL.md` plus one reference per module) comes from the same data.
- JSDoc translations live in `api-i18n/<lang>/`; `kawapress-typedoc translations` creates and updates the files.
- Pages are ordinary Markdown pages, so the sidebar, search, sitemap and `llms.txt` have them. Fixed texts are Chinese or English by page language.

## Install

```sh
npm install --save-dev @kawapress/plugin-typedoc typedoc typescript
```

`typedoc` and TypeScript 6 are peer dependencies; TypeScript 7 does not offer the JavaScript API the analysis needs yet.

## Usage

```ts
import typedocPlugin from '@kawapress/plugin-typedoc'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    typedocPlugin({
      entries: {
        'my-lib': '../src/index.ts',
        'my-lib/node': '../src/node.ts',
      },
    }),
  ],
})
```

The pages are `/api/`, `/api/my-lib/`, `/api/my-lib/myFunction` and `/api/my-lib-node/`, once per locale.

Describe the API with JSDoc:

```ts
/**
 * Creates a site.
 * @category Sites
 * @since 1.2.0
 * @example
 * ```ts
 * import { createSite } from 'my-lib'
 *
 * createSite('docs')
 * ```
 */
export function createSite(name: string): Site
```

### API changes

```sh
npx kawapress-typedoc snapshot
```

writes `api-snapshots/<package>/<version>.json` for the current package versions and keeps a snapshot that exists unless `--force` is given. A build never writes snapshots. The changes page appears once snapshots exist.

### Agent Skill

```ts
typedocPlugin({
  entries: { 'my-lib': '../src/index.ts' },
  skill: { name: 'my-lib-api', description: 'Look up the my-lib API before writing code that uses it.' },
})
```

The build writes `api/skill/SKILL.md` and `api/skill/references/<module>.md`. `npx kawapress-typedoc skill --out <dir>` writes the same files into a folder of your repository.

## Options

| Option | Description |
| --- | --- |
| `entries` | Required. Module name to entry source file, relative to the site root. |
| `tsconfig` | tsconfig for the analysis. Default: the nearest one above the first entry. |
| `route` | Where the pages are mounted, default `api/`. |
| `locales` | Generate pages for these locales only. Default: all. |
| `categoryOrder` | Order of `@category` groups. |
| `snapshotDir` | Snapshot folder, default `api-snapshots`. |
| `skill` | `{ name, description }` to produce the Agent Skill. |

## Limitations

- Only TypeScript sources and `.d.ts` files are analyzed, not plain JavaScript.
- The packages imported in examples must resolve from the site, so make your package a dependency of the docs site.
- The browser bundle contains neither `typescript` nor `typedoc`.

## Documentation

[Documentation](https://kawapress.dev/en/plugins/typedoc) · [Report a problem](https://github.com/kawapress/kawapress/issues)

## License

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors
