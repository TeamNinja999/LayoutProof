import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { parse, widthsFor } from "../dist/options.js";
import { scan } from "../dist/scan.js";
import { planWidths } from "../dist/smart.js";
import { detect } from "../dist/detect.js";
import { render } from "../dist/report.js";
import { createServer } from "node:http";

function run(...args) {
  const result = spawnSync(process.execPath, ["dist/cli.js", ...args], { encoding: "utf8", timeout: 60000 });
  assert.ifError(result.error);
  return result;
}

test("widths are sorted, inclusive on step boundaries and deduplicated", () => {
  assert.deepEqual(widthsFor("375,320:380:20,320"), [320,340,360,375,380]);
  for (const arg of ["", "320,", "500:300:1", "320:400:0", "320:600:1", "1e3", "9000"])
    assert.throws(() => widthsFor(arg));
});

test("smart widths cover fractional and chained ranges, preserve base widths and respect limits", () => {
  const plan = planWidths([480, 768], [
    "(min-width:480px)", "(480px <= width < 700.5px)", "(max-width: 480px)",
    "print and (width: 800px), screen and (width > 100px)", "(width:4096px)",
    "(max-height: 500px)", "(min-device-width:900px)", "(min-width: 30em)"
  ]);
  assert.deepEqual(plan.breakpoints, [100,480,700.5,4096]);
  assert.deepEqual(plan.widths, [100,101,479,480,481,700,701,768,4095,4096]);
  const many = Array.from({length: 14}, (_, i) => '(width:' + (500+i*10) + 'px)');
  assert.equal(planWidths([360], many).skipped, 2);
  assert.equal(planWidths(Array.from({length:255}, (_,i) => 100+i), many).skipped, 14);
});

test("smart mode finds a one-pixel regression in linked CSS without scanning iframe rules", async t => {
  const dir = await mkdtemp(join(tmpdir(), "lp-smart-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, "index.html"), '<!doctype html><link rel="stylesheet" href="screen.css"><main>Test</main><iframe src="frame.html"></iframe>');
  await writeFile(join(dir, "screen.css"), '@media (width: 611px) { main { width: 900px } }');
  await writeFile(join(dir, "frame.html"), '<style>@media (max-width:777px){body{color:red}}</style>');
  const base = run(dir, "--widths", "390,768", "--json", "-");
  assert.equal(base.status, 0, base.stderr);
  assert.equal(JSON.parse(base.stdout).results[0].smart, undefined);
  const smart = run(dir, join(dir,"frame.html"), "--smart", "--widths", "390,768", "--json", "-");
  assert.equal(smart.status, 1, smart.stderr);
  const [first, second] = JSON.parse(smart.stdout).results;
  assert.deepEqual(first.smart.breakpoints, [611]);
  assert.deepEqual(first.samples.map(s => s.width), [390,610,611,612,768]);
  assert.deepEqual(first.samples.filter(s => s.findings.length).map(s => s.width), [611]);
  assert.deepEqual(second.smart.breakpoints, [777]);
});

test("invalid args return 2 and the help command works without launching a browser", async () => {
  assert.equal(run("--widths", "0", "example.html").status, 2);
  assert.equal(run("--help").status, 0);
  assert.equal(run("--version").stdout.trim(), JSON.parse(await readFile("package.json", "utf8")).version);
  assert.throws(() => parse(["examples", "--report", "examples/index.html"]));
  assert.throws(() => parse(["examples", "--fail-on", "silent"]));
});

test("detects four distinct problems only at the broken breakpoint", () => {
  const result = run("examples/broken.html", "--widths", "480,481", "--json", "-");
  assert.equal(result.status, 1, result.stderr);
  const [narrow, wide] = JSON.parse(result.stdout).results[0].samples;
  assert.deepEqual(narrow.findings.map(f => [f.rule, f.selector]).sort(), [
    ["clipped-text","#trip"], ["covered-control","#book"], ["page-overflow","#tracks"], ["text-overlap","#day"]
  ]);
  assert.deepEqual(wide.findings, []);
});

test("warnings are advisory by default, threshold is configurable, reports never replace files", async t => {
  const dir = await mkdtemp(join(tmpdir(), "lp-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, "index.html"), '<!doctype html><p style="overflow:hidden;width:30px">Documentation</p>');
  const target = [dir, "--widths", "375"];
  const file = join(dir, "out.json");
  assert.equal(run(...target, "--json", file).status, 0);
  const original = await readFile(file, "utf8");
  assert.match(original, /clipped-text/);
  assert.equal(run(...target, "--fail-on", "warning").status, 1);
  assert.equal(run(...target, "--json", file).status, 2);
  assert.equal(await readFile(file, "utf8"), original);
  assert.equal(run("examples/broken.html", "--widths", "360", "--fail-on", "never").status, 0);
});

test("HTTP scans wait for application content, omit query strings and reject HTTP errors", async t => {
  const server = createServer((req,res) => {
    if (req.url.startsWith("/missing")) {
      res.writeHead(404, { "content-type":"text/html" });
      res.end("<h1>Page missing</h1>");
      return;
    }
    res.setHeader("content-type","text/html");
    res.end('<!doctype html><body><main>Loading</main><script>setTimeout(()=>document.querySelector("main").style.width="700px",80)</script>');
  });
  await new Promise(done => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const { options } = parse([origin, "--widths", "375", "--wait", "150"]);
  const { report } = await scan([origin + "/?token=private"], options);
  assert.equal(report.results[0].target, origin + "/");
  assert.equal(report.results[0].samples[0].findings[0].rule, "page-overflow");
  await assert.rejects(scan([origin + "/missing"], options), /404/);
});

test("browser rules and standalone HTML report", async t => {
  const browser = await chromium.launch().catch(() => chromium.launch({ channel:"chrome" }))
    .catch(() => chromium.launch({ channel:"msedge" }));
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:390,height:800}});
  const inspect = async body => {
    await page.setContent("<!doctype html><body>" + body);
    return page.evaluate(detect);
  };
  await t.test("interactive demo isolates the 480px breakpoint and toggles example fixes", async () => {
    const files = new Map([["index.html","text/html"],["site.js","text/javascript"],["sample.html","text/html"],["site.css","text/css"],["mark.png","image/png"]]);
    await page.route("https://layoutproof.test/**", async route => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!files.has(file)) return route.abort();
      await route.fulfill({path: "docs/" + file, contentType: files.get(file) + (file.endsWith(".png") ? "" : "; charset=utf-8")});
    });
    await page.goto("https://layoutproof.test/index.html");
    const count = n => page.waitForFunction(value => document.querySelectorAll("#marks > div").length === value, n, {timeout: 5000});
    await count(4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.click("#fixed");
    await count(0);
    await page.click("#broken");
    await count(4);
    await page.click('.presets [data-set="481"]');
    await count(0);
    await page.goto("about:blank");
  });
  await t.test("intentional cropping, scroll regions, line clamping and hidden UI stay quiet", async () => {
    const issues = await inspect(`
      <div style="overflow:auto;width:200px"><div style="width:900px">Scroll</div></div>
      <p style="width:60px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Long text here</p>
      <div style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;width:70px">Line one and two</div>
      <div style="display:none;width:800px">Hidden</div>
      <button><span>Confirm</span></button>
      <label><input type="checkbox"> Read</label>`);
    assert.deepEqual(issues, []);
  });
  await t.test("offscreen skip links and image replacement text stay quiet", async () => {
    const issues = await inspect(`
      <nav style="position:absolute;top:-320px">
        <a style="position:absolute" href="#a">Skip navigation</a>
        <a style="position:absolute" href="#b">Skip navigation</a>
      </nav>
      <div style="overflow:hidden;width:200px">
        <div style="text-indent:-10000px;overflow:hidden;width:150px">Wordmark</div>
        <div style="text-indent:-9999px;width:22px">Search</div>
      </div>`);
    assert.deepEqual(issues, []);
  });
  await t.test("visible collisions and modest negative indents still warn", async () => {
    const issues = await inspect(`
      <div id="cut" style="text-indent:-12px;overflow:hidden">Description</div>
      <div style="position:absolute;top:80px">First label</div>
      <div style="position:absolute;top:80px">Second label</div>`);
    assert.deepEqual(issues.map(i => i.rule), ["clipped-text", "text-overlap"]);
  });
  await t.test("vertical clipping and RTL overflow retain selectors", async () => {
    assert.equal((await inspect('<div id="clip" style="height:15px;overflow:hidden">Alpha<br>Beta</div>'))[0].selector, "#clip");
    await page.setContent('<!doctype html><html dir="rtl"><body><main id="wide" style="width:680px">مرحبا</main>');
    const [issue] = await page.evaluate(detect);
    assert.equal(issue.rule, "page-overflow");
    assert.equal(issue.selector, "#wide");
  });
  await t.test("native modal backgrounds are inert but dialog content is checked", async () => {
    const issues = await inspect(`
      <button>Behind modal</button>
      <dialog><p id="message" style="width:40px;overflow:hidden">Congratulations</p></dialog>
      <script>document.querySelector('dialog').showModal()</script>`);
    assert.deepEqual(issues.map(f => f.selector), ["#message"]);
  });
  await t.test("local report switches widths and treats page strings as plain text", async () => {
    const dir = await mkdtemp(join(tmpdir(),"lp-html-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const opts = parse(["examples/broken.html", "--report", "out.html", "--widths", "360,768"]);
    const { report, images } = await scan(opts.inputs, opts.options);
    report.results[0].target = "</script><div id=untrusted>";
    const out = join(dir, "demo.html");
    await writeFile(out, render(report, images));
    await page.goto(pathToFileURL(out).href);
    assert.equal(await page.locator("#untrusted").count(), 0);
    assert.equal(await page.locator("article").count(), 4);
    assert.equal(await page.locator("#frame img").evaluate(el => el.naturalWidth), 360);
    await page.getByRole("button", {name:"768"}).click();
    assert.equal(await page.locator("#count").innerText(), "0");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });
});
