import type { Report, Images } from "./scan.js";

type Data = { report: Report; photos: string[][] };

// Runs inside the saved HTML. Put page-derived strings in text nodes only.
function viewer({ report, photos }: Data) {
  const byId = (id: string) => document.getElementById(id)!;
  const make = (tag: string, value: string, cls = "") => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = value;
    return el;
  };
  const all = report.results.flatMap(r => r.samples);
  const first = report.results.findIndex(r => r.samples.some(s => s.findings.length));
  byId("browser").textContent = report.browser;
  if (report.click) byId("state").textContent = "After clicking " + report.click;
  byId("total").textContent = all.length + " viewports";
  byId("clear").textContent = all.filter(s => !s.findings.length).length + " clear";
  byId("affected").textContent = all.filter(s => s.findings.length).length + " with findings";
  function selectTarget(i: number) {
    const result = report.results[i];
    const selected = result.samples.findIndex(s => s.findings.length);
    [...byId("targets").children].forEach((el,n) => el.setAttribute("aria-pressed", String(n === i)));
    byId("path").textContent = result.target;
    if (result.smart) {
      const { breakpoints, skipped } = result.smart;
      byId("path").append(make("div", "Smart Breakpoints: " +
        (breakpoints.length ? breakpoints.join(", ") + "px" : "none found") +
        (skipped ? " · " + skipped + " skipped (scan limit)" : "")));
    }
    byId("widths").replaceChildren();
    function selectWidth(j: number) {
      const { width, findings } = result.samples[j];
      [...byId("widths").children].forEach((el,n) => el.setAttribute("aria-pressed", String(n === j)));
      byId("size").textContent = width + " × " + report.height;
      const img = new Image();
      img.alt = "Viewport at " + width + " pixels";
      img.src = "data:image/jpeg;base64," + photos[i][j];
      const frame = byId("frame");
      frame.style.width = "min(100%, " + width + "px, " + (width / report.height * 60) + "vh)";
      frame.replaceChildren(img);
      byId("list").replaceChildren();
      byId("count").textContent = String(findings.length);
      if (!findings.length) {
        byId("list").append(make("strong", "No issues detected", "pass"),
          make("p", "All four checks passed at this width. Review other states separately."));
      }
      for (const finding of findings) {
        const card = make("article", "", finding.severity);
        card.append(make("strong", finding.rule), make("code", finding.selector), make("p", finding.detail));
        if (finding.related) card.append(make("code", finding.related));
        byId("list").append(card);
        const rect = finding.rect;
        const marker = make("div", "", "marker " + finding.severity);
        Object.assign(marker.style, {
          left: rect.x / width * 100 + "%", top: rect.y / report.height * 100 + "%",
          width: rect.width / width * 100 + "%", height: rect.height / report.height * 100 + "%"
        });
        frame.append(marker);
        if (rect.y >= report.height || rect.y + rect.height <= 0) card.append(make("small", "Outside preview"));
      }
    }
    result.samples.forEach((sample, j) => {
      const button = make("button", String(sample.width), sample.findings.length ? "flag" : "");
      button.onclick = () => selectWidth(j);
      button.title = sample.width + "px · " + sample.findings.length + " findings";
      byId("widths").append(button);
    });
    selectWidth(Math.max(0, selected));
  }
  report.results.forEach((r, i) => {
    const name = r.target.replace(/\/index\.html?$/i, "").split("/").pop() || r.target;
    const button = make("button", name, r.samples.some(s => s.findings.length) ? "flag" : "");
    button.title = r.target;
    button.onclick = () => selectTarget(i);
    byId("targets").append(button);
  });
  selectTarget(Math.max(0, first));
}

export function render(report: Report, images: Images) {
  const photos = report.results.map(r => r.samples.map(s => images.get(s)));
  const data = JSON.stringify({ report, photos }).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'unsafe-inline'">
<title>LayoutProof · Scan report</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f4f7fa;color:#10223b;font:15px/1.5 system-ui,sans-serif}
header{background:#081832;color:white}
.wrap{width:min(1190px,93%);margin:auto;padding:22px 0}
header .wrap,.row,nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header .wrap,.row{justify-content:space-between}
b{font-size:24px;letter-spacing:-1px}
b span{color:#29efb7}
#browser,small{font:12px ui-monospace,monospace;opacity:.8}
h1{font-size:clamp(26px,3vw,36px);letter-spacing:-1.5px;margin:0}
nav{gap:6px}
button{cursor:pointer;color:#334760;background:white;border:1px solid #d4dfe7;border-radius:8px;font:600 14px system-ui;padding:8px 13px;overflow-wrap:anywhere}
button:hover{border-color:#147b69}
button[aria-pressed=true]{background:#10223b;border-color:#10223b;color:white}
.flag:before{content:"";display:inline-block;width:7px;height:7px;border-radius:100%;background:#f18a36;margin-right:6px}
#targets{margin:20px 0 14px}
#path,code{display:block;overflow-wrap:anywhere;font:13px/1.6 ui-monospace,monospace}
#path{color:#486074;margin-bottom:18px}
#widths button{padding:6px 10px;font:13px ui-monospace,monospace}
main{display:grid;grid-template-columns:minmax(0,2fr) minmax(270px,1fr);gap:18px;margin:20px 0}
section,aside{background:white;border-radius:14px;border:1px solid #dce4ec;min-width:0;overflow:hidden}
h2{font-size:16px;margin:0;padding:16px 20px;border-bottom:1px solid #e1e8ef}
h2 span{float:right;font:14px/24px ui-monospace,monospace;color:#486074}
#desk{padding:24px;background:radial-gradient(#becbd8 1px,transparent 1px) 0 0/16px 16px,#eaf0f6}
#frame{position:relative;overflow:hidden;margin:auto;box-shadow:0 4px 18px #18345022}
img{width:100%;display:block}
.marker{position:absolute;box-shadow:inset 0 0 0 2px currentColor;background:#ffa60022}
#list{padding:20px}
p{margin:6px 0;color:#4b617a}
article+article{margin-top:16px;padding-top:16px;border-top:1px solid #e1e8ef}
code{color:#243e5b;margin-top:5px}
.warning{color:#a65706}.error{color:#ce343a}.pass{color:#08775e}
.row div{display:flex;flex-wrap:wrap;gap:16px;font-weight:600;font-size:14px}
@media(max-width:760px){main{grid-template-columns:1fr}#desk{padding:14px}}
</style>
<header><div class="wrap"><b>Layout<span>Proof</span></b><span id="browser"></span></div></header>
<div class="wrap">
<div class="row"><h1>Scan report</h1><div><span id="total"></span><span class="pass" id="clear"></span><span id="affected"></span></div></div>
<nav id="targets" aria-label="Projects"></nav><div id="path"></div>
<nav id="widths" aria-label="Viewport widths in pixels"></nav>
<main>
<section><h2>Viewport preview <span id="size"></span></h2><div id="desk"><div id="frame"></div></div></section>
<aside><h2>Findings <span id="count"></span></h2><div id="list" aria-live="polite"></div></aside>
</main>
<small><span id="state">Initial page load</span> · CSS pixels · Orange dots indicate findings</small>
</div>
<script>(${viewer.toString()})(${data})</script>
</html>`;
}
