# Contributing to LayoutProof

Use Node.js 22 or later. Run `npm ci`, `npx playwright install chromium` and `npm test`. For a manual check, build with `npm run build` and run `node dist/cli.js examples/broken.html --widths 480,481`. The demo should exit with code 1.

## Reporting a problem

Share a minimal public HTML/CSS example, the exact command, browser version, operating system, expected behavior and observed result. For a false positive, describe why the layout is intentional. Check screenshots and URLs for private data before posting them.

## Changing a rule

1. Add a small regression case to the tests. Include both the broken layout and an intentional design that should remain clear.
2. Keep runtime dependencies of the browser function inside `detect`. Playwright evaluates it in the page.
3. Return a stable rule name, selector and actionable measurement. Treat ambiguous visual judgments as warnings.
4. Run the suite and include the relevant before and after results in the pull request. Update the README when flags or thresholds change.
