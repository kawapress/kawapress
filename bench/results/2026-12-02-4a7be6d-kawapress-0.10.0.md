# KawaPress benchmark

Generated at 2026-12-02T14:40:15.095Z by `pnpm bench` on a single machine.
Every site is written from the same seeded fixture (`bench/src/fixture.ts`), so only the generator differs.
A size is the number of guide pages; the home page is generated in addition to them.
Every generator is installed from npm into a directory of its own and runs on the Node listed below; KawaPress from this checkout is packed with the release scripts first, so the published files are measured.

## Machine

| Item | Value |
| --- | --- |
| CPU | Intel(R) Xeon(R) Processor @ 2.30GHz |
| Cores | 4 |
| RAM | 16 GiB |
| OS | Linux 6.18.44-fc-v1098 (x64) |
| Node | v24.23.0 |
| KawaPress | 0.10.0 (npm kawapress@0.10.0, git 4a7be6d-dirty) |
| Lighthouse | not run |

## How to read the numbers

- **Cold build**: build output and Vite caches are deleted before every run. The median of all runs is reported together with every single run.
- **Dev ready**: the dev server is started, then a headless Chromium opens `/` and the run ends once the home page heading is on screen. The page is retried until the server answers. A dev server that answers with an empty shell and renders in the browser, as VitePress does, is measured until the reader sees the page. Caches are deleted before every run.
- **Dev first HTML response**: recorded on the same page load as `Dev ready`, at the moment the HTML document for `/` arrived. It is kept because older reports used it; on its own it flatters tools that send a shell and paint later, so compare `Dev ready`. Reports written before the browser measurement are not comparable with these numbers.
- **First paint size**: the built home page and one guide page are measured. The HTML document itself plus every module script, module preload and stylesheet it references are counted, and relative imports of those chunks are followed because the browser downloads them too. The document is included because the generators inline data into it, VitePress its page manifest for example. `HTML + JS + CSS` is everything one first paint downloads; the rows below it break that down. Raw, gzip (level 9) and brotli (quality 11).
- **Hydration done / Client navigation**: measured on the built site, served by each tool's own preview command, in a headless Chromium with a fresh context per run. `Hydration done` starts at the document navigation and ends when Vue marks the container as mounted (`__vue_app__`), a mark every tool sets inside `app.mount()`, so no build output is patched. `Client navigation` clicks the sidebar link of the next page and ends when that page's heading is on screen; the page itself watches for it per animation frame, and every run navigates three times and reports the median, because a single navigation of a local site is small enough to drown in scheduler noise.
- **Per extra page**: how many bytes one more page adds, taken from the smallest and the largest size of this run: the difference of the guide page's HTML and JS, divided by the page difference.
- **Lighthouse**: desktop preset, performance and accessibility of the home page, served by each tool's own preview command. Runs only with `--lighthouse`.

## What each tool enables by default

| Capability | KawaPress |
| --- | --- |
| Local search | on, built into the preset |
| LLM artifacts | on, `llms.txt`, `llms-full.txt` and one `.md` per page |
| Sitemap | off, needs `sitemap.hostname` |
| OG images | none |
| Markdown extras | containers, GitHub alerts, code groups, Shiki with twoslash |
| Home page | hero layout |
| Theme | nagi preset, overlayscrollbars sidebar |

## 50 guide pages (+1 home)

| Metric | KawaPress |
| --- | --- |
| Cold build, median of 3 runs | 4.46 s |
| Cold build, all runs | 5.78 s, 4.46 s, 4.09 s |
| Dev ready, median of 3 runs | 3.11 s |
| Dev ready, all runs | 3.16 s, 2.87 s, 3.11 s |
| Dev first HTML response, median of 3 runs | 3.06 s |
| Dev first HTML response, all runs | 3.11 s, 2.81 s, 3.06 s |
| Hydration done, median of 3 runs | 89 ms |
| Hydration done, all runs | 89 ms, 87 ms, 90 ms |
| Client navigation, median of 3 runs | 14 ms |
| Client navigation, all runs | 16 ms, 14 ms, 13 ms |
| Home page first paint, HTML + JS + CSS, raw / gzip / brotli | 256.1 kB / 77.0 kB / 68.3 kB |
| Home page HTML, raw / gzip / brotli | 6.9 kB / 2.3 kB / 1.9 kB |
| Home page JS, raw / gzip / brotli | 167.2 kB / 60.1 kB / 53.5 kB |
| Home page CSS, raw / gzip / brotli | 82.0 kB / 14.5 kB / 12.9 kB |
| Guide page first paint, HTML + JS + CSS, raw / gzip / brotli | 287.5 kB / 81.3 kB / 71.8 kB |
| Guide page HTML, raw / gzip / brotli | 28.9 kB / 5.2 kB / 4.3 kB |
| Guide page JS, raw / gzip / brotli | 176.7 kB / 61.5 kB / 54.6 kB |
| Guide page CSS, raw / gzip / brotli | 82.0 kB / 14.5 kB / 12.9 kB |

## 500 guide pages (+1 home)

| Metric | KawaPress |
| --- | --- |
| Cold build, median of 3 runs | 28.37 s |
| Cold build, all runs | 28.05 s, 28.77 s, 28.37 s |
| Dev ready, median of 3 runs | 2.88 s |
| Dev ready, all runs | 2.94 s, 2.88 s, 2.67 s |
| Dev first HTML response, median of 3 runs | 2.83 s |
| Dev first HTML response, all runs | 2.88 s, 2.83 s, 2.63 s |
| Hydration done, median of 3 runs | 139 ms |
| Hydration done, all runs | 174 ms, 123 ms, 139 ms |
| Client navigation, median of 3 runs | 21 ms |
| Client navigation, all runs | 22 ms, 21 ms, 21 ms |
| Home page first paint, HTML + JS + CSS, raw / gzip / brotli | 295.4 kB / 85.1 kB / 73.4 kB |
| Home page HTML, raw / gzip / brotli | 6.9 kB / 2.3 kB / 1.9 kB |
| Home page JS, raw / gzip / brotli | 206.6 kB / 68.3 kB / 58.6 kB |
| Home page CSS, raw / gzip / brotli | 82.0 kB / 14.5 kB / 12.9 kB |
| Guide page first paint, HTML + JS + CSS, raw / gzip / brotli | 409.0 kB / 93.3 kB / 79.2 kB |
| Guide page HTML, raw / gzip / brotli | 111.0 kB / 9.1 kB / 6.6 kB |
| Guide page JS, raw / gzip / brotli | 216.0 kB / 69.7 kB / 59.7 kB |
| Guide page CSS, raw / gzip / brotli | 82.0 kB / 14.5 kB / 12.9 kB |

## Per extra page

How many bytes one more page adds to a guide page load, measured between the smallest and the largest size above.

| Metric | KawaPress |
| --- | --- |
| Guide page HTML + JS, gzip, per extra page (50 → 500 pages) | 27.4 B |
