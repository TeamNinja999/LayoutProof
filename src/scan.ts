import { chromium, type Browser, type Page } from "playwright";
import { stat } from "node:fs/promises";
import { resolve, relative, join } from "node:path";
import { pathToFileURL } from "node:url";
import { detect, type Finding } from "./detect.js";
import { discover } from "./smart.js";

export type Options = {
  smart?: boolean;
  widths: number[];
  height: number;
  wait: number;
  timeout: number;
  browser: "auto" | "chromium" | "chrome" | "msedge";
  screenshots: boolean;
  click?: string;
};
export type Sample = { width: number; findings: Finding[] };
export type Result = { target: string; samples: Sample[]; smart?: { breakpoints: number[]; skipped: number } };
export type Report = { browser: string; height: number; click?: string; results: Result[] };
export type Images = Map<Sample, string>;

async function targetFor(input: string) {
  if (/^https?:\/\//i.test(input)) {
    const url = new URL(input);
    if (url.username || url.password) throw new Error("Use a URL without embedded credentials.");
    return { url: url.href, label: url.origin + url.pathname };
  }
  let file = resolve(input);
  if ((await stat(file)).isDirectory()) file = join(file, "index.html");
  if (!(await stat(file)).isFile() || !/\.html?$/i.test(file)) {
    throw new Error("Expected an HTML file, directory with index.html or HTTP(S) URL.");
  }
  return { url: pathToFileURL(file).href, label: relative(process.cwd(), file).replaceAll("\\", "/") };
}

async function launch(choice: Options["browser"]): Promise<Browser> {
  const errors: string[] = [];
  for (const channel of choice === "auto" ? ["chromium", "chrome", "msedge"] : [choice]) {
    try {
      return await chromium.launch({
        channel: channel === "chromium" ? undefined : channel,
        chromiumSandbox: process.platform === "win32"
      });
    } catch (error) { errors.push(String(error).split("\n")[0]); }
  }
  throw new Error("Cannot start a browser. Run npx playwright install chromium.\n" + errors.join("\n"));
}

async function inspect(page: Page, url: string, options: Options) {
  const response = await page.goto(url, { waitUntil: "load" });
  if (response && !response.ok()) throw new Error("HTTP " + response.status());
  if (options.click) await page.locator(options.click).click();
  if (options.wait) await page.waitForTimeout(options.wait);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    if (!document.body) throw new Error("No document body");
  });
  return page.evaluate(detect);
}

export async function scan(inputs: string[], options: Options) {
  const targets = await Promise.all(inputs.map(targetFor));
  const browser = await launch(options.browser);
  const report: Report = { browser: "Chromium " + browser.version(), height: options.height, click: options.click, results: [] };
  const images: Images = new Map();
  try {
    for (const { url, label } of targets) {
      const samples: Sample[] = [];
      let smart: Result["smart"];
      const pending = [...options.widths];
      for (const width of pending) {
        // A fresh context exercises initial-load breakpoints without leaking cookies across samples.
        const page = await browser.newPage({
          viewport: { width, height: options.height }, reducedMotion: "reduce", acceptDownloads: false
        });
        page.setDefaultTimeout(options.timeout);
        let timer: NodeJS.Timeout | undefined;
        try {
          const deadline = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("Scan timed out")), options.timeout);
          });
          const findings = await Promise.race([inspect(page, url, options), deadline]);
          if (options.smart && !smart) {
            const { widths, breakpoints, skipped } = await Promise.race([discover(page, options.widths), deadline]);
            smart = { breakpoints, skipped };
            // Reuse this first sample, including its click, instead of loading twice.
            pending.push(...widths.filter(w => !options.widths.includes(w)));
          }
          const sample = { width, findings };
          samples.push(sample);
          if (options.screenshots) {
            const data = await page.screenshot({ type: "jpeg", quality: 78 });
            images.set(sample, data.toString("base64"));
          }
        } catch (error) {
          throw new Error(label + " at " + width + "px — " + String(error).split("\n")[0]);
        } finally {
          clearTimeout(timer);
          await page.close();
        }
      }
      samples.sort((a,b) => a.width - b.width);
      report.results.push({ target: label, samples, smart });
    }
    return { report, images };
  } finally { await browser.close(); }
}
