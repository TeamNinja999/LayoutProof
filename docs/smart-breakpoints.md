# Smart Breakpoints

LayoutProof reads the main page's loaded CSS media conditions through Chromium DevTools at the first (smallest) base width, after any click and wait. It keeps all base widths, adds the pixel before and after each integer threshold plus the threshold itself, and removes duplicates. Fractional thresholds get the two surrounding integers.

Try it from a built checkout:

```sh
node dist/cli.js examples/broken.html --widths 768 --smart --fail-on never
```

The sample uses a 480px rule. Expect 479, 480, 481 and 768px. Compare 480 to 481 in the HTML report. Without the flag, the same command checks only 768px.

## Limits

Smart mode looks for literal pixel values in width, min-width, max-width and width comparisons. It skips explicitly print-only queries. A width condition can be found even if another condition such as height is inactive. This is a list of candidate widths, not proof that a style changed.

Per page, LayoutProof takes the first 12 distinct supported boundaries in ascending order within 100–4096px and keeps the total at or below 256 widths. The report shows skipped counts when a cap is reached. No matches means the base scan runs unchanged. In JSON, see `results[].smart.breakpoints`, `results[].smart.skipped` and the sorted `samples`.

Rules loaded only at other sizes, CSS calculations, em/rem units, container queries and JavaScript breakpoints can be missed. Specify those widths manually. Every additional width loads the page again, including any requested click. Use safe interactions only.

## Field checks · 17 December 2026

Chrome 158, headless, 900px high. Initial page state, no clicks. All six local projects used 320, 390, 768 and 1440 as their base widths.

| Project | CSS boundaries (px) | Total widths | Widths with findings |
| --- | --- | ---: | ---: |
| RatioKit | 790 | 7 | 0 |
| ReadmeProof | 760 | 7 | 0 |
| RepoTree | 360, 420, 540, 790, 791, 960 | 20 | 0 |
| PaletteLab | 360, 370, 540, 570, 840, 841, 1050 | 23 | 0 |
| ImageDiet | 360, 370, 540, 550, 840, 841, 1050 | 23 | 0 |
| CodeFrame | 360, 370, 540, 550, 880, 881, 1080 | 23 | 0 |

Four live pages used 360, 768 and 1280 as their base widths. Site content can change. Findings are measurements for review.

| Page | Total widths | Observations |
| --- | ---: | --- |
| [Wikipedia](https://www.wikipedia.org/) | 26 | Warnings at 239–241px. At 481px the page was 16px wider than the viewport and the scanner flagged clipped text. All three base widths were clear. |
| [W3C Before demo](https://www.w3.org/WAI/demos/bad/before/home.html) | 3 | No supported breakpoints. Overflow at 360 and 768px, plus overlap at 360px. |
| [Example Domain](https://example.com/) | 3 | No supported breakpoints or findings. |
| [LayoutProof demo](https://teamninja999.github.io/LayoutProof/) | 9 | 570 and 880px detected. No findings. The embedded sample's 480px rule belongs to its own frame. |
