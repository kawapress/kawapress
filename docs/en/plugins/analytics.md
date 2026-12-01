---
title: Analytics
description: Integrate Google Analytics, Plausible, Umami, and Cloudflare Web Analytics through a single config, with accurate tracking across SPA-style in-site navigation.
---

# Analytics

Once a site goes live, you want to know how readers discover and navigate your pages. `@kawapress/plugin-analytics` brings the most common analytics providers behind one unified config—injecting the required scripts while ensuring client-side route transitions are counted accurately.

Four providers are supported:

- Google Analytics (GA4)
- Plausible
- Umami
- Cloudflare Web Analytics

## Install and enable {#enable-the-plugin}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-analytics
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-analytics
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-analytics
```
:::

```ts
import analyticsPlugin from '@kawapress/plugin-analytics'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    analyticsPlugin({
      google: { id: 'G-XXXXXXX' },
      plausible: { domain: 'example.com' },
    }),
  ],
})
```

At least one provider must be configured; otherwise, the build fails. You can enable multiple providers simultaneously, and each reports independently.

## Options {#options}

| Option | Description |
| --- | --- |
| `google.id` | GA4 measurement ID, starting with `G-`. |
| `plausible.domain` | Domain registered in Plausible, without protocol or path. |
| `plausible.src` | Script URL (defaults to `https://plausible.io/js/script.js`). Override when self-hosting. |
| `umami.websiteId` | Website ID from your Umami dashboard. |
| `umami.src` | Script URL (required because Umami has no single official host). |
| `cloudflare.token` | Site token from Cloudflare Web Analytics. |
| `dev` | Defaults to `false`. Set to `true` to inject analytics scripts during `kawapress dev` as well. |

Options are validated when loading config—invalid values (such as a `google.id` not starting with `G-` or a missing `umami.src`) fail the build and name the offending option. Universal Analytics (`UA-` IDs) has been retired and is not supported.

## Providers {#services}

### Google Analytics {#google}

Copy your `G-` measurement ID from **Admin → Data streams** in Google Analytics:

```ts
analyticsPlugin({ google: { id: 'G-XXXXXXX' } })
```

The plugin disables gtag's automatic `send_page_view` and explicitly dispatches a `page_view` event (with `page_location` and `page_title`) on every page display—including the initial load—so each visit is counted exactly once.

### Plausible {#plausible}

```ts
analyticsPlugin({ plausible: { domain: 'example.com' } })
```

For self-hosted Plausible instances, specify your custom script URL:

```ts
analyticsPlugin({
  plausible: { domain: 'example.com', src: 'https://stats.example.com/js/script.js' },
})
```

Plausible's script monitors browser History API transitions natively, so in-site navigation works automatically.

### Umami {#umami}

```ts
analyticsPlugin({
  umami: {
    websiteId: 'your-website-id',
    src: 'https://umami.example.com/script.js',
  },
})
```

Umami's script also tracks in-site navigation automatically.

### Cloudflare Web Analytics {#cloudflare}

```ts
analyticsPlugin({ cloudflare: { token: 'your-site-token' } })
```

The plugin writes `"spa": true` into the beacon configuration so Cloudflare records client-side route transitions as page views.

## Behavior during development {#development}

By default, only production builds (`kawapress build`) include analytics scripts; `kawapress dev` injects nothing so local browsing never pollutes your metrics.

To test your analytics integration locally, enable `dev: true`:

```ts
analyticsPlugin({ google: { id: 'G-XXXXXXX' }, dev: true })
```

## Runtime behavior {#what-happens-in-the-browser}

- All scripts load with `async` or `defer` and never block rendering.
- When using only Plausible, Umami, or Cloudflare, zero runtime JavaScript is added to your client bundle. Only Google Analytics registers a tiny router hook to report `page_view` events.
- Changing only the query string or URL hash does not trigger an extra page view.

## Limitations {#limitations}

- Does not include a cookie banner or consent management. If local privacy laws apply to your site, manage consent separately before enabling tracking providers.
- No custom event tracking API is provided yet.
- Analytics scripts are third-party resources; if a reader's browser or blocker stops them, the page continues working normally without counting the visit.
