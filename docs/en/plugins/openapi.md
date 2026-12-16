---
title: OpenAPI
description: Generate HTTP API reference docs from OpenAPI 3.x specs with example-first operation pages, a resource map, interactive Arazzo journeys, mock "Try it", and versioned API change pages.
tags: [new]
---

# OpenAPI

HTTP API references often suffer from three common issues: field tables live separately from example payloads, forcing readers to bounce back and forth; operations appear as isolated cards, leaving readers to figure out the call sequence themselves; and breaking or additive changes between versions get buried in prose changelogs.

`@kawapress/plugin-openapi` reads an OpenAPI 3.0 or 3.1 specification at build time and generates structured reference pages directly, with no generated `.md` files to check into source control.

This guide walks step by step from a single spec file to an interactive API reference readers can immediately put to use. Every step is live in this site's **[sample blog API](/en/openapi-demo/)**—a compact API with just three resources (posts, images, and comments) whose source specs live on [GitHub](https://github.com/kawapress/kawapress/tree/main/docs/examples/blog-api). Keep it open alongside this guide as you read.

## Step 1: Install and point to your spec {#install}

```sh
npm install --save-dev @kawapress/plugin-openapi
```

```ts
import openapiPlugin from '@kawapress/plugin-openapi'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    openapiPlugin({
      spec: './blog.yaml',
      workflows: './publish-post.arazzo.yaml',
    }),
  ],
})
```

This generates the following pages:

```text
/openapi/                                    Resource map: resources × actions, journeys, models
/openapi/posts/                              Resource page: operations belonging to the resource
/openapi/posts/create-post                   Operation page (kebab-cased operationId)
/openapi/webhooks/post-published             Webhook details
/openapi/models/                             Model index
/openapi/models/Post                         Model details and referencing operations
/openapi/journeys/                           Journey index
/openapi/journeys/publish-post-with-cover    Journey page
/openapi/changes                             API changes (generated with two or more snapshots)
```

In the sample: [resource map](/en/openapi-demo/) · [posts resource](/en/openapi-demo/posts/) · [Post model](/en/openapi-demo/models/Post) · [webhook](/en/openapi-demo/webhooks/post-published)

Each operation's resource is derived from its first tag, or its first path segment if it has no tags. Every locale receives its own copy (such as `/en/openapi/`), and built-in UI labels adapt automatically between Chinese and English.

Because these are standard Markdown pages, they work automatically with search, the sitemap, `llms.txt`, and per-page `.md` files. The automatic sidebar sorts alphabetically by path; if you want a two-level "resource → operation" hierarchy, configure it manually in `themeConfig.sidebar`.

The introductory copy at the top of the resource map comes from `info.description` in your spec. The sample uses it for a brief orientation guide—a handy place to point readers in the right direction for your own API as well.

## Step 2: Make example payloads the documentation {#operation-page}

Each operation gets a dedicated page laid out from top to bottom: HTTP method and path (with one-click curl copy and "Try it"), description, parameters, request body, responses, and code samples.

Request and response bodies open in the payload view by default:

- Examples come from the spec's `example` or `examples` fields. If none are defined, the plugin synthesizes one from the schema and notes this above the payload; the build also summarizes operations missing examples.
- Gray inline annotations at the end of each line show types and constraints, with `required` highlighted in red, deprecated fields struck through, and version badges shown for fields with a known introduction version.
- Click any line (or focus it and press Enter) to expand its full path, type, constraints, default value, and description.
- Arrays display their first element and collapse remaining items into "N more".

Use the view switcher in the top-right corner to toggle to the **field list** (nested paths, where named models expand on first appearance and link to their model page thereafter) or **TypeScript declarations**.

In the sample:

- [Create a draft](/en/openapi-demo/posts/create-post): uses full spec examples; `title` is marked required in the request body—click its line to inspect length limits.
- [Get a post](/en/openapi-demo/posts/get-post): `cover` in the response carries a version badge (`Since 1.1.0`), while the deprecated `excerpt` field is struck through.
- [List posts](/en/openapi-demo/posts/list-posts): has no response example in the spec, so the payload is synthesized from the schema and labeled accordingly.

## Step 3: Let readers try requests {#try-it}

The "Try it" panel lets readers edit path parameters, query parameters, and request bodies, then send a request:

- **Mock** (default): validates the request against the schema right in the browser, listing every issue with required fields, types, ranges, or lengths. Valid requests return the example from the first 2xx response without making any network calls.
- **Server**: enabled when you set `tryIt: { server: 'https://sandbox.example.com' }`, sending live requests to that URL. Auth tokens remain in page memory only; CORS headers must be configured by the target server.

In the sample: open **Try it** on [Create a draft](/en/openapi-demo/posts/create-post), remove `title`, and click **Send** to see the missing required field error; set it to an empty string to see the minimum length validation instead.

## Step 4: Explain call order with journeys {#journeys}

Real integrations rarely stop at a single endpoint. Readers need to know which request comes first, which follows next, and how values returned from one response feed into subsequent requests. Describe that sequence in an Arazzo 1.x workflow file and pass it via `workflows` to generate an interactive journey page for each workflow.

In the sample, publishing a post with a cover image takes four calls: create a draft → import the cover image → attach it as the cover → publish. Here are the first three steps:

```yaml
workflows:
  - workflowId: publishPostWithCover
    summary: Publish a post with a cover image
    inputs:
      type: object
      properties:
        title:
          type: string
        coverSource:
          type: string
    steps:
      - stepId: createDraft
        operationId: createPost
        requestBody:
          payload:
            title: $inputs.title
        outputs:
          postId: $response.body#/id
      - stepId: importCover
        operationId: createImage
        requestBody:
          payload:
            source_url: $inputs.coverSource
        outputs:
          imageId: $response.body#/id
      - stepId: setCover
        operationId: updatePost
        parameters:
          - name: post_id
            in: path
            value: $steps.createDraft.outputs.postId
        requestBody:
          payload:
            cover_image_id: $steps.importCover.outputs.imageId
```

A journey page is not a static diagram—it is a hands-on console where readers walk through the flow themselves, mocked entirely in the browser with no network calls:

- **Step-by-step execution**: click **Send step N** to inspect realistic requests and responses one step at a time, or click **Run all steps** to play through the entire sequence.
- **Values in hand**: the side panel tracks `inputs` and every output extracted from previous steps. Once a value arrives, it populates the panel and shares a matching highlight color between the producing response and consuming requests; missing values are highlighted in red as "not yet".
- **Edit inputs and replay**: `inputs` are editable inline (for instance, changing the post title). Editing clears progress and replays responses using the updated values.
- **Skip ahead to see failure modes**: later steps can be expanded and sent out of order. When a prerequisite value is missing, the console returns the operation's 4xx example from the spec along with a note identifying which earlier step produces the missing value; request bodies are validated against the schema as well.
- **Copy runnable code**: after finishing the flow, copy the entire multi-step sequence as curl or JavaScript, wired up with the exact same variable passing shown on the page.

In the sample: open [Publish a post with a cover image](/en/openapi-demo/journeys/publish-post-with-cover). Try expanding step 3 and clicking **Try it now** first to see what happens without a `postId`, then walk through the flow starting from step 1.

A step can target an operation via `operationId` (including `$sourceDescriptions.<name>.<operationId>`) or `operationPath`. Nested steps that invoke another workflow are not yet supported. Referencing an unknown operation or an output from a later step fails the build. Each journey's `.md` output renders as a clean step-by-step text walkthrough for AI assistants.

## Step 5: Reference the API from guides {#references}

Guide pages can reference operations, schemas, and journeys directly:

```md
Call :api{op=createPost} to create a draft; it returns a :api{schema=Post}. The whole flow is in :api{journey=publishPostWithCover}.

<OpenApiOperation op="createPost" />
```

Call :api{op=createPost} to create a draft; it returns a :api{schema=Post}. The whole flow is in :api{journey=publishPostWithCover}.

<OpenApiOperation op="createPost" />

- `:api{op=<operationId>}`, `:api{schema=<model>}`, and `:api{journey=<workflowId>}` render inline links with summary hover cards.
- `<OpenApiOperation op="..." />` renders an operation card listing required request fields by default; pass `fields="title,tags"` to choose specific fields.
- `<OpenApiSchema name="..." />` embeds a model's payload view inline.

Referencing a nonexistent operation, model, or journey fails the build and identifies the page. Editing the OpenAPI spec updates the rendered pages automatically in the dev server.

## Step 6: Track API changes {#changes}

The plugin captures the structural shape of each API version as a snapshot, recording parameters, request fields, response statuses, field types, and required flags per operation. Prose descriptions are excluded, so editing documentation text never registers as an API change.

```sh
npx kawapress-openapi snapshot --spec ./blog.yaml
```

Run this command after releasing a version (once `info.version` is updated) to write `openapi-snapshots/<version>.json` and commit it alongside your code. Existing snapshots for the same version are kept unless you pass `--force`.

Once two or more snapshots exist, the changes page lists differences newest version first:

- **Breaking**: removed operations, fields, or response statuses; changed field types; newly required request fields; or optional inputs made required.
- **Added**: new operations, new optional request fields, and new response fields or statuses.
- **Deprecated**: operations or fields newly marked `deprecated`.
- **Compatible changes**: backward-compatible changes such as required inputs becoming optional.

If a field omits `x-since`, the plugin infers its introduction version from the earliest snapshot containing it and displays it in both the payload view and the resource map. The build warns in the console whenever the current spec differs from the latest snapshot.

In the sample: [API changes](/en/openapi-demo/changes). The sample ships three snapshots (1.0, 1.1, and 2.0): 1.1 added images and covers while deprecating `cover_url`; 2.0 removed `cover_url` and switched pagination from `page` to `cursor`, both surfaced under breaking changes.

## Multiple languages {#i18n}

With a single `spec` file, all locales share the same descriptions. To localize operation prose per language, pass a locale map to `spec` (and similarly to `workflows`):

```ts
openapiPlugin({
  spec: {
    root: './openapi.zh.yaml',
    en: './openapi.yaml',
  },
  workflows: {
    root: './publish-post.zh.arazzo.yaml',
    en: './publish-post.arazzo.yaml',
  },
})
```

- Keys match your site's `locales` config and must include `root`; any omitted locale falls back to `root`.
- Localized specs should translate the same underlying API—keeping operations, fields, and types identical while translating `summary`, `description`, and other prose. The build logs a warning if a locale spec diverges structurally from `root`.
- Page routes derive from tag names and `operationId`. When translating tag names, add `x-slug` to each tag so URLs stay identical across locales and language switching lands on the exact same operation:

```yaml
tags:
  - name: 文章
    x-slug: posts
    description: 撰写、修改和发布文章。
```

Because snapshots capture structure only, all locales share one snapshot set—run the snapshot command against your `root` spec. The sample blog API uses this setup: switching to 简体中文 keeps the URL structure intact while displaying Chinese descriptions on [the same operation page](/openapi-demo/posts/create-post).

## Options {#options}

```ts
interface OpenApiPluginOptions {
  /** OpenAPI 3.0 / 3.1 specification file (JSON or YAML), relative to the site root, or a per-locale map. */
  spec: string | Record<string, string>
  /** Arazzo 1.x workflow file(s), or a per-locale map. */
  workflows?: string | string[] | Record<string, string | string[]>
  /** Route prefix where pages are mounted. Defaults to `openapi/`. */
  route?: string
  /** Restrict page generation to specific locales. Defaults to all locales. */
  locales?: string[]
  /** Snapshot directory. Defaults to `openapi-snapshots`. */
  snapshotDir?: string
  /** "Try it" panel: mock-only by default; pass `{ server }` to enable live requests, or `false` to disable. */
  tryIt?: false | { server?: string }
  /** Languages and order of generated code samples. Defaults to `['curl', 'javascript', 'python']`. */
  samples?: ('curl' | 'javascript' | 'python')[]
}
```

`$ref` pointers must resolve within the same document (`#/components/...`). If your specification is split across multiple files, bundle it into a single document first using a tool such as `redocly bundle`.
