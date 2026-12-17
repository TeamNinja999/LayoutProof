![LayoutProof](assets/banner.png)

# <img src="assets/icon.png" width="40" height="40" align="absmiddle" alt=""> LayoutProof

**Find the screen widths where your page breaks.** Paste a URL or choose an HTML file. LayoutProof checks for sideways scrolling, cut-off text, overlapping labels and blocked buttons. You get an offline report with marked screenshots and the CSS selectors to inspect.

**[Try the live demo](https://teamninja999.github.io/LayoutProof/) · [Download for Windows x64](https://github.com/TeamNinja999/LayoutProof/releases/download/v0.4.0/LayoutProof-Windows-x64.msi) · [Portable ZIP](https://github.com/TeamNinja999/LayoutProof/releases/download/v0.4.0/LayoutProof-Portable-x64.zip) · [Real website tests](docs/field-tests.md)**

## New in v0.4.0 · Smart Breakpoints

Your CSS changes at 790px. Your usual tests run at 768 and 1024. Add one flag to check **789, 790 and 791px** alongside your usual widths.

```sh
npx layoutproof https://example.com --smart --report smart.html
```

Replace the URL with your site. Try the [one-pixel demo](https://teamninja999.github.io/LayoutProof/) or read the [field results](docs/smart-breakpoints.md). On Windows, select **Smart Breakpoints** in the screen widths menu. For GitHub Actions, add `smart: 'true'` under `with`.

## Try it with npx

Use Node.js 22+ with npm and Chrome or Edge installed. [LayoutProof on npm](https://www.npmjs.com/package/layoutproof) checks eight viewport widths by default.

```sh
npx layoutproof https://example.com
```

Replace the URL with your page. To check both sides of a CSS breakpoint and save an annotated report, run:

```sh
npx layoutproof https://example.com --widths 480,481 --report layout.html
```

Open `layout.html` in your browser. Choose a new filename for each run. For pull requests, use the [GitHub Action](https://github.com/marketplace/actions/layoutproof).

## See a one-pixel difference

[Open the interactive demo](https://teamninja999.github.io/LayoutProof/). At **480 px**, the trail card extends past the edge, the meeting point is cut off, two labels overlap and a notice blocks the button. Choose **481** to leave the broken CSS breakpoint. Switch back to **480** and select **Apply fixes** to compare the corrected layout at the same width.

[![LayoutProof shows four issues at 480px, none at 481px, and the fixes at 480px](assets/demo.gif)](https://teamninja999.github.io/LayoutProof/)

[View the still image](assets/interactive.png)

The demo runs the detection rules in your browser on a built-in example. Each finding expands to explain the problem. The example has hand-written fixes. To scan other sites, use the desktop app or the CLI.

## Scan your first page without writing code

1. On **Windows 10 or 11 x64**, make sure Chrome or Edge is installed. [Download the installer](https://github.com/TeamNinja999/LayoutProof/releases/download/v0.4.0/LayoutProof-Windows-x64.msi), open the MSI and follow the setup prompts. Launch **LayoutProof** from Start. Node.js and Playwright are included.
2. Prefer a portable copy? [Download the ZIP](https://github.com/TeamNinja999/LayoutProof/releases/download/v0.4.0/LayoutProof-Portable-x64.zip), extract the entire archive, open the **app** folder and double-click **LayoutProof.exe**. Keep the files together.
3. Paste a trusted page address, use **Browse** to select an HTML file, or select **Try broken page** to practice. **Quick check** covers 360, 768 and 1280 px. **Mobile** checks five narrower widths. **Full check** covers eight widths.
4. Choose **Scan page**. When the scan finishes, your browser opens the report. Use **Open reports folder** to return to earlier scans.

<img src="assets/desktop.png" width="646" alt="Windows app with a page address field, width presets, Scan page and Try broken page buttons">

This is an unsigned Windows build. Windows may show an unknown publisher warning. Use the [release page](https://github.com/TeamNinja999/LayoutProof/releases/latest) to check the published SHA-256 hashes. If your device requires signed apps, use the web demo or a source checkout. The desktop app uses .NET Framework 4.8. For macOS or Linux, use the [CLI](#run-from-source).

## Read the report

![The report marks a wide card in red and three warnings in amber](assets/report.png)

- **Choose a width.** Orange dots mark samples with findings. Compare nearby widths to narrow down the breakpoint.
- **Match the outline to a finding.** Red marks page overflow. Amber marks warnings that need a visual check. The CSS selector identifies a likely element to inspect.
- **Confirm the cause.** In the example, the 510px card starts 28px from the left. Its right edge sits at 538px, so it exceeds a 480px window by 58px. Letting the card size itself to its container fixes that case.
- **Scan again.** Check the width that failed and its neighbors. Smart mode adds nearby widths automatically for supported CSS breakpoints.

## Tests on real websites

We scanned **seven public pages at three widths**. At 360px, the [W3C demonstration](https://www.w3.org/WAI/demos/bad/before/home.html) showed an 800px table extending 440px beyond the viewport. At 768px, only 32px extended past the edge. The same page produced no findings at 1280px.

![LayoutProof report on W3C's intentionally inaccessible Before demonstration at 360px](assets/w3c.png)

See the [measurements, screenshots and interpretation](docs/field-tests.md) and [earlier tests across 284 layouts](docs/validation.md). Some historic sites intentionally use fixed widths. A finding tells you where to look.

## Run from source

With Git, Node.js 22 or later and npm installed, run

```sh
git clone https://github.com/TeamNinja999/LayoutProof.git
cd LayoutProof
npm ci
npm run build
npx playwright install chromium
node dist/cli.js examples/broken.html --widths 320,360,390,480,481,768,1024,1280 --report reports/demo.html --fail-on never
```

Open `reports/demo.html` in a browser. Select **480** and then **481**. The demo deliberately breaks four things on the smaller side of that boundary. The report shows the elements involved, measurements and screenshots. All data stays in the file.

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

## GitHub Action

Save this as `.github/workflows/layoutproof.yml`. For a built site, add your build step after checkout and set `target` to its HTML file.

~~~yaml
name: LayoutProof
on: [push, pull_request]
permissions:
  contents: read
jobs:
  layout:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: TeamNinja999/LayoutProof@v0.4.0
        with:
          smart: 'true'
          target: index.html
          widths: '320,390,768,1440'
          fail-on: error
~~~

Pin the Action to a reviewed commit for production. Use GitHub-hosted Ubuntu with Chrome. The Action builds its own CLI with Node 24. It accepts one file, directory or URL. Choose `warning` for stricter checks or `never` to report findings without failing. Scan errors still fail.

Open **Actions → run → Artifacts → layoutproof-report** and extract the ZIP to view report.html and report.json. Reports may contain screenshots and page content. Scan public test data only. Artifacts expire after seven days. Set a unique `artifact-name` for each invocation in a matrix.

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
| `--smart` | Keep the base widths and check up to 12 CSS width breakpoints per page. Extra widths also repeat any `--click`. See [scope and limits](docs/smart-breakpoints.md). |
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

Run `npm run demo` to rebuild the browser sample from the CLI detector, then serve `docs/` over HTTP. The checked-in sample powers GitHub Pages. See [Windows packaging](desktop/README.md) for the installer build and verification steps. LayoutProof is [MIT licensed](LICENSE).

Run `npm test` to compile TypeScript and run the browser and CLI tests. The browser-side rules live in [detect.ts](src/detect.ts), navigation in [scan.ts](src/scan.ts) and the offline viewer in [report.ts](src/report.ts). See the [contribution guide](CONTRIBUTING.md) for how to reproduce a missed issue or false positive.
