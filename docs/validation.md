# LayoutProof 0.1.0 validation

The Windows test run used Node.js 24.18.0, Playwright 1.66.0 and Chrome 158.0.8127.108. Each project was loaded from a local checkout of the listed commit. The browser used CSS pixels and a fresh context for each sample.

| Project | Initial state at 900px high | Initial state at 768px high | Help dialog at 844px high | Findings |
| --- | ---: | ---: | ---: | ---: |
| [RepoTree](https://github.com/TeamNinja999/RepoTree/tree/c68a92c95252236ac83d2674d4acc716c5cdd6b1) | 51 | 14 | 6 | 0 |
| [ImageDiet](https://github.com/TeamNinja999/ImageDiet/tree/4c91125a26d6582d9d7fe4a249ffa4e4d128f6e0) | 51 | 14 | 6 | 0 |
| [PaletteLab](https://github.com/TeamNinja999/PaletteLab/tree/fdf73f626fce45da6daa4eda1e4ddef1daa04d9a) | 51 | 14 | 6 | 0 |
| [CodeFrame](https://github.com/TeamNinja999/CodeFrame/tree/a7062d8e7b19257a8648464b9dea041a0df1054c) | 51 | 14 | 6 | 0 |

The 284 sampled layouts include widths immediately before, at and after the projects' CSS width breakpoints. No rule triggered on these samples. The run does not cover every possible state, browser or device.

## Reproduce the scans

Place the four repositories alongside LayoutProof, check out the linked commits, then run the following from a built LayoutProof checkout. The last command clicks the help button once per sample.

```sh
node dist/cli.js ../RepoTree ../ImageDiet ../PaletteLab ../CodeFrame --widths 320,359,360,361,369,370,371,375,390,412,419,420,421,430,480,539,540,541,549,550,551,569,570,571,600,768,789,790,791,820,839,840,841,879,880,881,912,959,960,961,1024,1049,1050,1051,1079,1080,1081,1280,1366,1440,1920 --height 900 --json reports/desktop-height.json --report reports/desktop-height.html
node dist/cli.js ../RepoTree ../ImageDiet ../PaletteLab ../CodeFrame --widths 320,375,390,768,790,791,840,841,880,881,1024,1280,1366,1440 --height 768 --json reports/laptop-height.json --report reports/laptop-height.html
node dist/cli.js ../RepoTree ../ImageDiet ../PaletteLab ../CodeFrame --widths 320,375,390,768,1024,1440 --height 844 --click '#help' --wait 300 --json reports/dialogs.json --report reports/dialogs.html
```

## Positive controls

At 390 × 844, each app started with zero findings. For each test, a temporary style or element was injected into the live browser page and removed before the next test. All four apps triggered the intended rule for each of the following changes, for 16 successful checks.

- Set the main heading's minimum width to 650px.
- Constrain the heading to 50px with no wrapping, hidden overflow and clipped text.
- Cover the viewport with an opaque fixed element above the controls.
- Place a second text label directly over the heading.

These are synthetic checks of detection behavior. For a repeatable example without the four checkouts, run `npm test` or compare the [demo](../examples/broken.html) at 480 and 481px.
