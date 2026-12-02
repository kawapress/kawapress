# Benchmark: KawaPress vs VitePress vs Vuesho

This package generates one site per generator from one seeded fixture, measures them on the same machine, and writes a report to `bench/results/`.

The fixture lives in `src/fixture.ts`. It only uses Markdown that every generator understands: frontmatter, headings, paragraphs, lists, tables, `ts` and `bash` code fences, inline code and internal links. A fixed seed makes every run byte-identical, so numbers stay comparable over time. Vuesho renders the frontmatter title as the page heading and has no hero layout, so its pages leave out their own `# Title` line and its home page is a plain page with the same title and text (`src/sites.ts`).

## What is measured

Every generator is installed the way a user installs it: from npm, with `npm install`, into a directory of its own under `bench/.sites/<tool>/`, and nothing is linked from this workspace.

- **KawaPress** is packed from this checkout with the release scripts (`scripts/release/pack.mjs`), so the run measures the exact files a release would publish, compiled modules included. `--kawapress 0.10.0` installs that release from npm instead, which gives a before/after comparison.
- **VitePress** is the version the `bench` catalog pins.
- **Vuesho** is the version `VUESHO_VERSION` in `src/install.ts` pins, with the `recommendedPreset()` that `create-vuesho` writes. The OG image plugin the template also adds is left out, because neither other site generates OG images.

All tools run on the Node that runs the benchmark, so they share one runtime. Vuesho needs Node 24 or newer; with an older Node, leave it out with `--tools kawapress,vitepress`.

## Run it

```sh
pnpm bench                                  # 50, 500 and 2000 guide pages, 3 runs each
pnpm bench --sizes 50 --runs 1              # a quick run
pnpm bench --sizes 500 --runs 5 --lighthouse
pnpm bench --sizes 50,500 --kawapress 0.10.0 # the release on npm instead of this checkout
```

| Option | Meaning |
| --- | --- |
| `--sizes 50,500` | Guide page counts to measure. Every size also gets one home page. |
| `--runs 3` | Runs per measurement. The median is reported, and every run is listed. |
| `--tools kawapress,vitepress,vuesho` | Generators to compare. KawaPress always runs, the others are compared against it. |
| `--kawapress local` | `local` packs this checkout; a version such as `0.10.0` installs that release from npm. |
| `--lighthouse` | Also score the home page with Lighthouse. Needs Chrome and takes noticeably longer. |

The installs and generated sites go to `bench/.sites/<tool>/` and `bench/.sites/<tool>/<size>/` and are ignored by git; every run reinstalls them. The report is written to `bench/results/<date>-<shortsha>.md` and `.json`, with `-kawapress-<version>` appended when a release from npm was measured.

Three things make a run fail on purpose instead of producing misleading numbers:

- **Ports 5173 and 4173 must be free.** Every dev and preview server uses them, and `kawapress dev` has no port flag yet. If something else is listening (a running docs site, for example), stop it first: `lsof -ti :5173 | xargs kill -9`.
- **Chromium must be installed.** Dev ready is measured in a real browser, and Playwright downloads no browser on its own. Install the one Playwright expects with `pnpm --dir bench exec playwright install chromium`; the benchmark prints the same command when it cannot start the browser.
- **Lighthouse needs Chrome.** Install Chrome or run without `--lighthouse`.

## How to read the report

- **Cold build**: build output and caches (Vite's, and VitePress' and Vuesho's own) are deleted before every run, then `kawapress build`, `vitepress build` or `vuesho build` runs as a child process. The table reports the median and every single run.
- **Dev ready**: the dev server is spawned, then a headless Chromium opens the home page of whichever loopback address is listening, and the run ends when the home page heading is visible on screen. That is what a reader waits for, and it is the number to compare. Caches are deleted before every run, so this is a cold start as well, and every run gets a fresh browser context so no HTTP cache survives. The process tree is killed afterwards.
- **Dev first HTML response**: recorded on the same page load, at the moment the HTML document for `/` arrived. It is the metric older reports were built on and stays in the table for that reason. On its own it flatters a tool that answers with an empty shell and renders in the browser afterwards, which is exactly what VitePress dev does, while KawaPress and Vuesho dev render on the server and answer with the finished page. So both numbers are reported: one describes the first byte, the other describes the first readable page. Caches and browser state are cold for every tool, and every run starts at the same moment, the spawning of the dev command. Reports written before the browser measurement are not comparable with these numbers.
- **First paint size**: the built home page and one guide page are measured. The HTML document itself plus every `<script type="module">`, `modulepreload` link and stylesheet it references are collected, and relative imports of those chunks are followed, because the browser downloads them too. The document counts because generators put data into it: VitePress inlines its page manifest (`__VP_HASH_MAP__`, `__VP_SITE_DATA__`) in the HTML, so only counting external files would understate it. `HTML + JS + CSS` is everything one first paint downloads; the rows under it break the number down. Raw, gzip (level 9) and brotli (quality 11).
- **Hydration done**: measured on the built site, served by each tool's own preview command, in a headless Chromium with a fresh browser context per run. It starts at the document navigation and ends when Vue marks the container as mounted (`__vue_app__`), the mark every tool sets inside `app.mount()`. The page polls for that mark per animation frame, so no build output is patched and every tool is measured the same way, with the same one-frame resolution.
- **Client navigation**: on the same page load, the benchmark clicks the sidebar link of the next guide page and stops when that page's heading is on screen. The waiting happens inside the page (per animation frame), so the number is what a reader experiences rather than a polling interval of the benchmark. One navigation of a local site takes a few dozen milliseconds, so every run navigates three times between the two pages and reports the median; the HTTP cache is disabled for the run and each click starts from an idle page, which keeps the three samples comparable.
- **Per extra page**: how many bytes one more page adds to a guide page load, computed from the smallest and the largest size of the run: the difference of the guide page's HTML plus JS, divided by the page difference. A page manifest that grows with the site is the usual reason, so this is the price of adding content.
- **Lighthouse**: desktop preset, performance and accessibility of the home page, served by each tool's own preview command.
- **Δ**: relative difference of KawaPress against each other tool, one column per tool, of the median duration or of the gzip size for the size rows. Negative means KawaPress is smaller or faster.

The report also records the machine (CPU, cores, RAM, OS, Node), the versions it compared and how each was installed, plus the capabilities each tool enables by default, because those change what is being measured. KawaPress and Vuesho generate LLM artifacts (`llms.txt`, `llms-full.txt` and one `.md` per page) during the build; VitePress does not.

Unfavorable numbers are part of the result and are never filtered out.

## Layout

```text
src/
  fixture.ts            seeded content generator (pure)
  install.ts            installs every generator from npm, packing KawaPress first
  sites.ts              writes one site per generator and describes its commands
  browser.ts            headless Chromium shared by the dev measurement
  measure-build.ts      cold build timing
  measure-dev.ts        dev readiness timing, once until the page is visible and once until the first HTML response
  measure-page-load.ts  built site timing: hydration done and one client navigation
  measure-size.ts       first paint HTML/JS/CSS size accounting (pure parts tested)
  measure-lighthouse.ts Lighthouse run behind --lighthouse
  report.ts             Markdown + JSON report formatting (pure)
  run.ts                CLI entry
  results/              committed reports
```

The benchmark is not part of CI: numbers from shared CI machines are not comparable across runs.
