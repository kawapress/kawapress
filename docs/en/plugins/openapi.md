---
title: OpenAPI
description: Generate HTTP API reference docs from OpenAPI 3.x specs with example-first operation pages, a resource map, Arazzo journeys readers can walk through, mock "Try it", and versioned API change pages.
---

# OpenAPI

HTTP API references often suffer from three common issues: field tables live separately from example payloads, forcing readers to bounce back and forth; operations appear as isolated cards, leaving readers to figure out the call sequence themselves; and breaking or additive changes between versions get buried in prose changelogs.

`@kawapress/plugin-openapi` reads an OpenAPI 3.0 or 3.1 specification at build time and generates structured reference pages directly, with no generated `.md` files to check into source control.

This page goes from one spec file to API docs a reader can actually get started with, one step at a time. Every step can be seen in this site's **[sample blog API](/en/openapi-demo/)**: it has just three resources (posts, images and comments), and its spec files are on [GitHub](https://github.com/kawapress/kawapress/tree/main/docs/examples/blog-api). Keep the sample open as you read.

## Step 1: Install and point at your spec {#install}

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

See it in the sample: [resource map](/en/openapi-demo/) · [posts resource](/en/openapi-demo/posts/) · [Post model](/en/openapi-demo/models/Post) · [webhook](/en/openapi-demo/webhooks/post-published)

Each operation's resource is derived from its first tag, or its first path segment if it has no tags. Every locale receives its own copy (such as `/en/openapi/`), and built-in UI labels follow the locale in Chinese or English.

Because these are standard Markdown pages, they work automatically with search, the sitemap, `llms.txt`, and per-page `.md` files. The automatic sidebar sorts alphabetically by path; if you want a two-level "resource → operation" hierarchy, configure it manually in `themeConfig.sidebar`.

The text at the top of the resource map is the spec's `info.description`. The sample uses it for a short "how to read this example" guide; your API can point readers the right way there too.

## Step 2: Let example payloads be the docs {#operation-page}

Each operation gets a dedicated page laid out from top to bottom: HTTP method and path (with one-click curl copy and "Try it"), description, parameters, request body, responses, and code samples.

Request and response bodies open in the payload view by default:

- Examples come from the spec's `example` or `examples` fields. If none are defined, the plugin synthesizes one from the schema and notes this above the payload; the build also summarizes operations missing examples.
- Gray inline annotations at the end of each line show types and constraints, with `required` highlighted in red, deprecated fields struck through, and version badges shown for fields with a known introduction version.
- Click any line (or focus it and press Enter) to expand its full path, type, constraints, default value, and description.
- Arrays display their first element and collapse remaining items into "N more".

Use the view switcher in the top-right corner to toggle to the **field list** (nested paths, where named models expand on first appearance and link to their model page thereafter) or **TypeScript declarations**.

See it in the sample:

- [Create a draft](/en/openapi-demo/posts/create-post): the spec has full examples. `title` is marked required in the request body; click its line to see the length limits.
- [Get a post](/en/openapi-demo/posts/get-post): `cover` in the response carries a version badge (added in 1.1.0), and the deprecated `excerpt` is struck through.
- [List posts](/en/openapi-demo/posts/list-posts): the spec has no response example, so the payload is synthesized from the schema and says so.

## Step 3: Let readers try it {#try-it}

The "Try it" panel lets readers edit path parameters, query parameters, and request bodies, then send a request:

- **Mock** (default): validates the request against the schema right in the browser, listing every issue with required fields, types, ranges, or lengths. Valid requests return the example from the first 2xx response without making any network calls.
- **Server**: enabled when you set `tryIt: { server: 'https://sandbox.example.com' }`, sending live requests to that URL. Auth tokens remain in page memory only; CORS headers must be configured by the target server.

See it in the sample: open "Try it" on [Create a draft](/en/openapi-demo/posts/create-post), delete `title` and send. The panel reports the missing required field; set it to an empty string and it reports the length instead.

## Step 4: Show the call order with journeys {#journeys}

Real integrations rarely stop at a single endpoint. What readers want to know is which call comes first, which comes next, and where a value from one response goes in the next request. Write that down as an Arazzo 1.x workflow, pass it in `workflows`, and the plugin generates a journey page for each workflow.

Publishing a post with a cover image in the sample takes four calls: create a draft → import the cover → set it as the cover → publish. Here are the first three:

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

A journey page is not a static diagram. It is a console where readers walk the flow themselves, all mocked in the browser with no real requests:

- **Send step by step**: the reader clicks "Send step N" and sees a real-shaped request and response for each step, or uses "Run all steps" to watch the whole thing.
- **Values in hand**: a side panel lists the `inputs` and every value the steps' `outputs` pick out. When a value arrives it lands in the panel, and one colour marks where it sits in the response and where later requests use it. Requests show values not received yet in red.
- **Change an input and run again**: `inputs` are editable, for example a different title. Editing clears the progress, and the responses carry the new value when sent again.
- **Skip ahead and see what happens**: later steps can be opened and sent early. Without a value from an earlier step, the reader gets the operation's 4xx example from the spec and a note naming the missing value and the step it comes from. Request bodies are also checked against the schema.
- **Take the code with you**: after the last step, the whole flow can be copied as curl or JavaScript, passing values between calls just like the page does.

See it in the sample: [Publish a post with a cover image](/en/openapi-demo/journeys/publish-post-with-cover). Open step 3 and press "Try it now" first to see what happens without a `postId`, then walk the flow from step 1.

A step can target an operation via `operationId` (including `$sourceDescriptions.<name>.<operationId>`) or `operationPath`. Nested steps that invoke another workflow are not yet supported. Referencing an unknown operation or an output from a later step fails the build. The journey page's `.md` output is a step-by-step text version, handy for AI assistants.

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

See it in the sample: [API changes](/en/openapi-demo/changes). The sample has three snapshots. 1.1 added images and covers and deprecated `cover_url`; 2.0 removed `cover_url` and switched paging from `page` to `cursor`, so those show up as breaking changes.

## Multiple languages {#i18n}

With a single `spec` file, every locale shares the same spec, so descriptions read the same in every language. To give each language its own prose, pass one spec per locale; `workflows` works the same way:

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

- Keys are the locale keys from the site's `locales`, and `root` is required. Locales without their own entry use the `root` one.
- The specs of different locales should be translations of one API: the same operations, fields and types, with only `summary`, `description` and other prose translated. The build warns when a locale's spec differs in shape from the `root` one.
- Page paths come from tag names and operationIds. When you translate tag names, give each tag an `x-slug` so every locale keeps the same paths and switching languages stays on the same operation:

```yaml
tags:
  - name: 文章
    x-slug: posts
    description: 撰写、修改和发布文章。
```

Snapshots record shape only, so all locales share them; run the snapshot command against the `root` spec. The sample blog API is set up this way: switch to 简体中文 and [the same operation page](/openapi-demo/posts/create-post) shows Chinese descriptions at the same path.

## Options {#options}

```ts
interface OpenApiPluginOptions {
  /** OpenAPI 3.0 / 3.1 specification file (JSON or YAML), relative to the site root; or one per locale. */
  spec: string | Record<string, string>
  /** Arazzo 1.x workflow file(s); or one set per locale. */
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
