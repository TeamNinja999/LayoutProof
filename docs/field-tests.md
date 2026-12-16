# What LayoutProof found on public pages

LayoutProof 0.2.0 checked seven public URLs at **360, 768 and 1280 CSS pixels** on December 17, 2026 (Cairo time). Each visit opened a fresh Chrome 158 window in headless mode, 800px high. We used the scanner extracted from the Windows MSI, with no logins, clicks or changes to the pages. Results can change with the page, fonts and browser.

## Results

Each number is the extra horizontal scroll width measured in pixels. A dash means none of the four rules triggered. Five of the 21 samples had findings.

| Page | 360 | 768 | 1280 | What to inspect |
| --- | ---: | ---: | ---: | --- |
| [W3C WAI Before demo](https://www.w3.org/WAI/demos/bad/before/home.html) | +440 | +32 | — | 800px table and a navigation text overlap warning at 360 |
| [Paul Graham essays](https://www.paulgraham.com/articles.html) | +178 | — | — | The essay list extends beyond the narrow viewport |
| [Space Jam 1996 archive](https://www.spacejam.com/1996/) | +148 | — | — | Part of the fixed-width navigation graphic lies outside the screenshot |
| [Tcl/Tk](https://www.tcl-lang.org/) | +962 | — | — | Document-level reading only. Needs investigation below the fold |
| [Berkshire Hathaway](https://www.berkshirehathaway.com/) | — | — | — | No finding at the sampled sizes |
| [RepoTree](https://teamninja999.github.io/RepoTree/) | — | — | — | Initial screen only |
| [Example Domain](https://example.com/) | — | — | — | Simple comparison page |

The [raw JSON](field-results.json) contains the exact measurements, rectangles and selectors. A separate attempt to load CERN's historic WWW project page stopped at a browser certificate error. That page is excluded from the counts.

## Compare the evidence

The [W3C demonstration](https://www.w3.org/WAI/demos/bad/) deliberately illustrates accessibility barriers. Its table starts at the left of the document and is 800px wide. The red outline shows where the table begins. The right side continues beyond the visible frame. Notice the overlapping navigation text above the table.

![W3C Before demo with the overflowing table and overlapping navigation marked](../assets/w3c.png)

On the essays page, the text runs past the right edge. The screenshot records the visible area of a scrollable document. A reader may still reach the rest by scrolling sideways.

![Report showing the 178px overflow on the essays page](../assets/essays.png)

A fixed layout on an archival page may be intentional. The Tcl/Tk screenshot looked readable at the top despite the large scroll width. The fallback selector `html` means LayoutProof could not attribute the measurement to one element. Check the full scrollable area manually before changing CSS.

## Reproduce a check

From a [built checkout](../README.md#run-from-source), run

```sh
node dist/cli.js https://www.w3.org/WAI/demos/bad/before/home.html --widths 360,768,1280 --height 800 --report reports/w3c.html --fail-on never
```

Use **Quick check** in the Windows app to compare the same three widths at its default 900px height. Avoid comparing pixel counts across different heights without checking the page's height-based styles.

Page content shown in the screenshots belongs to the respective sites. These examples document specific observations and do not imply endorsement or a complete audit.
