#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { help, parse } from "./options.js";
import { scan, type Report } from "./scan.js";
import { render } from "./report.js";

async function save(path: string, data: string) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data, { flag: "wx" });
}

function summary(report: Report) {
  const lines = ["LayoutProof  /  " + report.browser + "  /  " + report.height + "px high"];
  for (const result of report.results) {
    lines.push("", result.target + "  ·  " + result.samples.length + " widths");
    if (result.smart) {
      const { breakpoints, skipped } = result.smart;
      lines.push("  Smart Breakpoints: " + (breakpoints.length ? breakpoints.join(", ") + "px" : "none found") +
        (skipped ? " · " + skipped + " skipped (scan limit)" : ""));
    }
    const groups = new Map<string, { message: string; widths: number[] }>();
    for (const { width, findings } of result.samples) {
      for (const f of findings) {
        const key = JSON.stringify([f.rule, f.selector, f.related]);
        if (!groups.has(key)) groups.set(key, {
          message: f.severity.toUpperCase() + "  " + f.rule + "  " + f.selector +
            (f.related ? " / " + f.related : "") + "\n    " + f.detail, widths: []
        });
        groups.get(key)!.widths.push(width);
      }
    }
    if (!groups.size) lines.push("  No findings");
    for (const { message, widths } of groups.values()) {
      lines.push("  " + message + " (at " + widths[0] + "px)", "    Detected at " + widths.join(", ") + "px");
    }
  }
  const samples = report.results.flatMap(r => r.samples);
  lines.push("", samples.length + " viewports checked, " + samples.filter(s => s.findings.length).length + " with findings");
  return lines.join("\n").replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, "");
}

async function main() {
  const args = parse(process.argv.slice(2));
  if (args === "help") return console.log(help);
  if (args === "version") {
    const pkg = await readFile(new URL("../package.json", import.meta.url), "utf8");
    return console.log(JSON.parse(pkg).version);
  }
  const { report, images } = await scan(args.inputs, args.options);
  if (args.html) await save(args.html, render(report, images));
  if (args.json && args.json !== "-") await save(args.json, JSON.stringify(report, null, 2) + "\n");
  if (args.json === "-") console.log(JSON.stringify(report));
  else {
    console.log(summary(report));
    if (args.html) console.log("HTML  " + args.html);
    if (args.json) console.log("JSON  " + args.json);
  }
  if (args.fail !== "never" && report.results.some(r =>
    r.samples.some(s => s.findings.some(f => args.fail === "warning" || f.severity === "error"))
  )) process.exitCode = 1;
}

main().catch(error => {
  console.error("LayoutProof: " + (error instanceof Error ? error.message : String(error)));
  process.exitCode = 2;
});
