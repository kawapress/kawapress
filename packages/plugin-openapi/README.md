# @kawapress/plugin-openapi

HTTP API reference for KawaPress, read from an OpenAPI 3.0 / 3.1 spec, with Arazzo journeys.

[![npm version](https://img.shields.io/npm/v/@kawapress/plugin-openapi?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/plugin-openapi) · [简体中文](https://github.com/kawapress/kawapress/blob/main/packages/plugin-openapi/README-zh-CN.md)

`@kawapress/plugin-openapi` is part of [KawaPress](https://github.com/kawapress/kawapress), a Vue-first static site generator.

## Features

- Pages are generated at build time from the spec: a resource map, one page per resource, operation, webhook and model. No generated `.md` files to commit.
- The payload is the documentation: request and response bodies are example JSON with the type and constraints at the end of each line; click a line for its description. A field list and TypeScript declarations are two more views.
- Arazzo 1.x workflows become journey pages that show how values flow from one step's response into the next step's request, and run with mocks.
- "Try it" checks the request against the schema in the browser and answers with the example response; a real server is optional.
- `:api{op=createOrder}` and `<OpenApiOperation op="createOrder" />` refer to operations and models inside any article; a missing target fails the build.
- API snapshots per version give an "API changes" page (breaking, added, deprecated) and since versions on fields.
- Pages are ordinary Markdown pages, so search, the sitemap and `llms.txt` have them. Fixed texts are Chinese or English by page language.

## Install

```sh
npm install --save-dev @kawapress/plugin-openapi
```

## Usage

```ts
import openapiPlugin from '@kawapress/plugin-openapi'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    openapiPlugin({
      spec: './openapi.yaml',
      workflows: './order-flow.arazzo.yaml',
    }),
  ],
})
```

The pages are `/openapi/`, `/openapi/<resource>/`, `/openapi/<resource>/<operation>`, `/openapi/models/<Model>`, `/openapi/journeys/<workflow>` and `/openapi/changes`, once per locale.

### API changes

```sh
npx kawapress-openapi snapshot --spec ./openapi.yaml
```

writes `openapi-snapshots/<info.version>.json` and keeps a snapshot that exists unless `--force` is given. A build never writes snapshots. The changes page appears once there are two snapshots.

## Options

| Option | Description |
| --- | --- |
| `spec` | Required. OpenAPI 3.0 / 3.1 document, JSON or YAML, relative to the site root. |
| `workflows` | Arazzo 1.x files. |
| `route` | Where the pages are mounted, default `openapi/`. |
| `locales` | Generate pages for these locales only. Default: all. |
| `snapshotDir` | Snapshot folder, default `openapi-snapshots`. |
| `tryIt` | `false` turns "Try it" off; `{ server }` adds a real server next to the mock. |
| `samples` | Code sample languages and order, default `['curl', 'javascript', 'python']`. |

## Limitations

- `$ref` must point inside the document; bundle a multi-file spec first (for example `redocly bundle`).
- Arazzo steps that call another workflow are not supported yet.
- The mock checks types, required fields, enums, ranges, lengths and patterns, not every JSON Schema keyword.

## Documentation

[Documentation](https://kawapress.dev/en/plugins/openapi) · [Report a problem](https://github.com/kawapress/kawapress/issues)

## License

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors
