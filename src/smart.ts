import type { Page } from "playwright";

// Read Chromium's parsed media conditions, including linked local stylesheets.
// Page scripts cannot read cssRules on those sheets under file://.
export async function discover(page: Page, base: number[]) {
  const session = await page.context().newCDPSession(page);
  try {
    const { frameTree } = await session.send("Page.getFrameTree");
    const mainSheets = new Set<string>();
    session.on("CSS.styleSheetAdded", ({ header }) => {
      if (header.frameId === frameTree.frame.id) mainSheets.add(header.styleSheetId);
    });
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { medias } = await session.send("CSS.getMediaQueries");
    return planWidths(base, medias.filter(m => !m.styleSheetId || mainSheets.has(m.styleSheetId)).map(m => m.text));
  } finally {
    await session.detach();
  }
}

export function planWidths(base: number[], conditions: string[]) {
  const found = new Set<number>();
  for (const condition of conditions) {
    for (const query of condition.split(",")) {
      if (/^\s*(?:only\s+)?(?:print|speech)\b/i.test(query)) continue;
      // A chained range has two edges. CDP's expressions list only exposes one.
      const after = /(?:^|[\s(])(?:min-|max-)?width\s*(?::|[<>]=?|=)\s*(\d+(?:\.\d+)?)px\b/gi;
      const before = /(?:^|[\s(])(\d+(?:\.\d+)?)px\s*(?:[<>]=?|=)\s*width\b/gi;
      for (const pattern of [after, before]) {
        for (const match of query.matchAll(pattern)) {
          const value = Number(match[1]);
          if (value >= 100 && value <= 4096) found.add(value);
        }
      }
    }
  }
  const widths = new Set(base);
  const breakpoints: number[] = [];
  for (const value of [...found].sort((a,b) => a-b)) {
    const adjacent = Number.isInteger(value) ? [value-1, value, value+1] : [Math.floor(value), Math.ceil(value)];
    const extra = adjacent.filter(w => w >= 100 && w <= 4096 && !widths.has(w));
    if (breakpoints.length === 12 || widths.size + extra.length > 256) break;
    breakpoints.push(value);
    for (const width of extra) widths.add(width);
  }
  return { widths: [...widths].sort((a,b) => a-b), breakpoints, skipped: found.size - breakpoints.length };
}
