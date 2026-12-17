import { parseArgs } from "node:util";
import { resolve } from "node:path";

export const help = `LayoutProof  •  Responsive layout checks in Chromium

Usage: layoutproof <url | file.html | directory>... [options]

  --widths <list>     320,375,390,430,768,1024,1280,1440 or start:end:step
  --smart             Also check both sides of up to 12 CSS width breakpoints (px)
  --height <px>       Viewport height (default 900)
  --click <selector>  Click one matching element before checking the layout
  --wait <ms>         Additional delay after page load (default 0)
  --timeout <ms>      Scan deadline per viewport (default 30000)
  --browser <name>    auto, chromium, chrome or msedge (default auto)
  --report <file>     Write standalone HTML with screenshots
  --json <file|->     Write JSON to a file or stdout
  --fail-on <level>   error (default), warning or never
  -v, --version       Print the version
  -h, --help          Show this help

Exit codes: 0 below threshold, 1 findings at threshold, 2 scan or usage error.`;

function number(value: string, min: number, max: number, name: string) {
  if (!/^\d+$/.test(value) || +value < min || +value > max) {
    throw new Error(name + " must be an integer between " + min + " and " + max);
  }
  return +value;
}

export function widthsFor(spec: string) {
  const width = (v: string) => number(v, 100, 4096, "Width");
  const widths = new Set<number>();
  for (const piece of spec.split(",")) {
    const parts = piece.trim().split(":");
    if (parts.length === 1) widths.add(width(parts[0]));
    else {
      if (parts.length !== 3) throw new Error("Ranges use start:end:step");
      const min = width(parts[0]), max = width(parts[1]);
      const step = number(parts[2], 1, 4096, "Step");
      if (max < min) throw new Error("Width range is reversed");
      for (let i = min; i <= max; i += step) widths.add(i);
    }
  }
  if (widths.size > 256) throw new Error("Use at most 256 widths per run.");
  return [...widths].sort((a,b) => a-b);
}

export function parse(argv: string[]) {
  const str = { type: "string" } as const;
  const { values: v, positionals: inputs } = parseArgs({
    args: argv, allowPositionals: true,
    options: {
      smart: { type: "boolean" },
      widths: str, height: str, browser: str, wait: str, timeout: str, json: str, report: str, click: str,
      "fail-on": str, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" }
    }
  });
  if (v.help) return "help";
  if (v.version) return "version";
  if (v.click !== undefined && !v.click.trim()) throw new Error("Provide a selector for --click");
  if (!inputs.length) throw new Error("Provide a URL, HTML file or directory. See --help.");
  const browser = v.browser ?? "auto";
  if (browser !== "auto" && browser !== "chrome" && browser !== "msedge" && browser !== "chromium")
    throw new Error("Invalid --browser");
  const fail = v["fail-on"] ?? "error";
  if (!["warning","error","never"].includes(fail)) throw new Error("Invalid --fail-on");
  if (v.report !== undefined && !/\.html?$/i.test(v.report)) throw new Error("Use a .html report path");
  if (v.json !== undefined && v.json !== "-" && !/\.json$/i.test(v.json)) throw new Error("Use a .json path or -");
  if (v.report && inputs.some(input => [resolve(input),resolve(input,"index.html")].includes(resolve(v.report!))))
    throw new Error("Report would overwrite a scan target");
  return {
    inputs, fail, json: v.json, html: v.report,
    options: {
      smart: v.smart, browser: browser as "auto" | "chrome" | "msedge" | "chromium",
      click: v.click, screenshots: !!v.report, widths: widthsFor(v.widths ?? "320,375,390,430,768,1024,1280,1440"),
      height: number(v.height ?? "900", 100, 4096, "Height"),
      wait: number(v.wait ?? "0", 0, 120000, "Wait"),
      timeout: number(v.timeout ?? "30000", 1, 300000, "Timeout")
    }
  };
}
