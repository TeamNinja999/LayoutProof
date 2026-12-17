# Release notes

## 0.4.0 · Smart Breakpoints

Add `--smart` to check both sides of pixel-based CSS breakpoints alongside your normal widths. The scanner lists the discovered boundaries in the terminal, HTML and JSON. Existing scans keep their previous defaults.

- CLI: `npx layoutproof@0.4.0 https://example.com --smart --report smart.html`
- GitHub Action: use `TeamNinja999/LayoutProof@v0.4.0` with `smart: 'true'`.
- Windows: select **Smart Breakpoints** or try the bundled example. Both x64 downloads are unsigned and require Chrome or Edge and .NET Framework 4.8. Check SHA256SUMS.txt before installing.

Across six projects, Smart Breakpoints added 79 checks to the original 24. On Wikipedia, the scanner measured 16px of horizontal overflow at 481px, outside our three baseline widths. Results vary by page and browser. [Test results and limitations](https://github.com/TeamNinja999/LayoutProof/blob/v0.4.0/docs/smart-breakpoints.md)

## 0.3.1 · Fewer false positives

- Ignore overlap between skip links parked above the document and clipping of labels moved far offscreen with negative text indentation.
- Regression tests still flag visible label collisions and ordinary text clipping.
- In 33 viewport checks across six projects and five public pages, the update removed nine false warnings on MDN and Wikipedia. The other four findings remained.

Use `npx layoutproof@0.3.1 https://example.com` or `TeamNinja999/LayoutProof@v0.3.1`. The Windows installer and portable ZIP include the same updated scanner as the CLI, GitHub Action and interactive demo.

## 0.3.0 · GitHub Action

- Check an HTML file, directory or URL on a GitHub-hosted Ubuntu runner with Chrome.
- Choose viewport widths and a failure threshold. The defaults check 320, 390, 768 and 1440 pixels and fail on errors.
- Download HTML and JSON reports from the workflow run for seven days, including when layout findings fail the check.
- The scanner and Windows app are unchanged. Windows downloads remain on v0.2.0.
