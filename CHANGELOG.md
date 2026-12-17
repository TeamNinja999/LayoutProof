# Release notes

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
