![LayoutProof](assets/banner.png)

# <img src="assets/icon.png" width="40" height="40" align="absmiddle" alt=""> LayoutProof

Find the screen widths where a page breaks. LayoutProof opens a URL or local HTML file in Chromium, measures the rendered layout, and highlights potential problems in a standalone report. No account, API key or reference screenshots required.

**[Example page](examples/broken.html) · [Test results](docs/validation.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)**

## Try the demo

From a source checkout with Node.js 22 or later and npm, run

```sh
npm ci
npm run build
npx playwright install chromium
node dist/cli.js examples/broken.html --widths 320,360,390,480,481,768,1024,1280 --report reports/demo.html --fail-on never
```

Open `reports/demo.html` in a browser. Select **480** and then **481**. The demo deliberately breaks four things on the smaller side of that boundary. The report shows the elements involved, measurements and screenshots. All data stays in the file.

![LayoutProof report showing the four intentional problems on the demo page](assets/report.png)

## Check your project

Start your usual development server, then run

```sh
node dist/cli.js http://localhost:3000 --widths 320:1440:40 --report reports/home.html
```

For static sites, pass an HTML file or a directory containing `index.html`. Use a server for apps that need HTTP, modules or server-side routes. Check multiple pages in a single run.

```sh
node dist/cli.js ./public ./public/about.html --json reports/pages.json
node dist/cli.js http://localhost:3000 --click "#menu" --wait 250 --widths 375,768
node dist/cli.js http://localhost:3000 --json - --fail-on warning
```

Use a fresh path for each report. LayoutProof refuses to overwrite existing files. To try the installed command from a local checkout, run `npm link` after building and use `layoutproof` in place of `node dist/cli.js`.

## What gets checked

| Rule | Level | Evidence |
| --- | --- | --- |
| `page-overflow` | Error | Document scroll width exceeds the viewport by more than 2 CSS pixels. The selector is a likely contributor. |
| `clipped-text` | Warning | A text fragment crosses a hidden or clipped edge. Intentional ellipses and line clamps are excluded. |
| `covered-control` | Warning | Five interior pointer samples across a visible control all hit other elements. |
| `text-overlap` | Warning | Text from separate elements intersects by more than 4px horizontally and 45% of the shorter fragment vertically. |

A warning asks for a visual review. Overlay designs, transforms, decorative text and intentional cropping can trigger warnings. LayoutProof scopes control and text checks to the active native modal when one is open.

## CLI reference

| Option | Behavior |
| --- | --- |
| `--widths` | Comma-separated widths or `start:end:step` ranges. The endpoint is included when the step lands on it. Up to 256 distinct widths, each 100–4096px. Defaults to 320, 375, 390, 430, 768, 1024, 1280 and 1440. |
| `--height` | Viewport height in CSS pixels, 100–4096. Default 900. |
| `--browser` | `auto` tries Playwright Chromium, installed Chrome and Edge in order. Select `chromium`, `chrome` or `msedge` to pin the browser. |
| `--click` | Click one unique Playwright locator before measuring. Use a safe action, since the click repeats for every target and width. |
| `--wait` | Extra settling time after loading or clicking, in milliseconds. Default 0. |
| `--timeout` | Deadline for navigation, optional interaction and measurement at each width. Default 30000ms. |
| `--report` | Create an offline HTML file with one viewport screenshot per sample. Large sweeps produce large files. |
| `--json` | Write JSON without screenshots. Pass `-` for machine-readable stdout. |
| `--fail-on` | Fail on `error` (default), `warning` (either level), or `never` (report only). |
| `--help`, `--version` | Display usage or the installed version. |

Exit codes are **0** below the selected threshold, **1** when findings meet it, and **2** for invalid arguments, load failures or output errors. Scan failures stop the run. Reports include per-target samples with width, findings, CSS selectors and bounding rectangles in viewport coordinates.

## Scope and privacy

Each sample starts in a new browser context with reduced motion requested. LayoutProof waits for load, the optional click and delay, fonts and two animation frames. It runs desktop Chromium at different viewport sizes. Device emulation, scroll-through testing, iframes, shadow DOM, canvas internals, CSS source mapping and automatic fixes are outside this release. Only sampled widths and states are checked. A clean report can still miss issues.

The scanner has no telemetry or hosted service. The page runs its own scripts and can make network requests. Use trusted targets. Inspect reports before sharing them, especially screenshots, paths, selectors and private page content.

## Development

Run `npm test` to compile TypeScript and run the browser and CLI tests. The browser-side rules live in [detect.ts](src/detect.ts), navigation in [scan.ts](src/scan.ts) and the offline viewer in [report.ts](src/report.ts). See the [contribution guide](CONTRIBUTING.md) for how to reproduce a missed issue or false positive.
