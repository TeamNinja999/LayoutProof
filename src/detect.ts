export type Rule = "page-overflow" | "clipped-text" | "covered-control" | "text-overlap";
export type Finding = {
  rule: Rule;
  severity: "error" | "warning";
  selector: string;
  related?: string;
  detail: string;
  rect: { x: number; y: number; width: number; height: number };
};

// Playwright serializes this function. Keep all runtime helpers inside it.
export function detect(): Finding[] {
  const findings: Finding[] = [];
  const root = document.documentElement;
  const viewport = root.clientWidth;
  const tolerance = 2; // Ignore subpixel rounding and glyph overhang.
  const styles = new Map<Element, CSSStyleDeclaration>();
  function style(el: Element) {
    if (!styles.has(el)) styles.set(el, getComputedStyle(el));
    return styles.get(el)!;
  }

  function selector(el: Element) {
    const names: string[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      if (n.id && document.getElementById(n.id) === n) {
        names.unshift("#" + CSS.escape(n.id));
        break;
      }
      let label = CSS.escape(n.localName);
      const siblings = n.parentElement?.children;
      if (siblings && siblings.length > 1) {
        const same = [...siblings].filter(s => s.localName === n!.localName);
        if (same.length > 1) label += ":nth-of-type(" + (same.indexOf(n) + 1) + ")";
      }
      names.unshift(label);
      if (n === document.body) break;
    }
    return names.join(" > ");
  }

  const seen = new Set<string>();
  function add(rule: Rule, el: Element, detail: string, related?: Element) {
    const key = selector(el);
    const other = related && selector(related);
    const id = JSON.stringify([rule, key, other]);
    if (seen.has(id)) return;
    seen.add(id);
    const r = el.getBoundingClientRect();
    findings.push({
      rule, severity: rule === "page-overflow" ? "error" : "warning",
      selector: key, related: other, detail,
      rect: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }
    });
  }

  // The page behind a native modal is intentionally inert and may be covered.
  const modal = document.activeElement?.closest<HTMLDialogElement>("dialog:modal") ??
    document.querySelector<HTMLDialogElement>("dialog:modal");
  const scope = modal ?? document.body;
  const elements = [...scope.querySelectorAll<HTMLElement>("*")].filter(el =>
    el instanceof HTMLElement && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  );
  const scroller = document.scrollingElement ?? root;
  const excess = scroller.scrollWidth - viewport;
  if (excess > tolerance) {
    const rtl = style(root).direction === "rtl";
    let candidate: Element = root;
    let furthest = tolerance;
    for (const el of [scope, ...elements]) {
      const r = el.getBoundingClientRect();
      const spill = rtl ? -r.left : r.right - viewport;
      if (spill <= furthest || style(el).position === "fixed") continue;
      let contained = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (style(p).overflowX !== "visible" || style(p).position === "fixed") {
          contained = true;
          break;
        }
      }
      if (!contained) { candidate = el; furthest = spill; }
    }
    add("page-overflow", candidate, "Document is " + excess + "px wider than the viewport.");
  }

  // Test five interior points. Ignore nested icons, labels and scrollable offscreen content.
  const covered = new Set<HTMLElement>();
  for (const el of elements) {
    if (!el.matches('button, a[href], input, select, textarea, [role="button"]') ||
        el.matches(":disabled") || el.closest("[inert]") || style(el).pointerEvents === "none") continue;
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.top < 0 || r.bottom > root.clientHeight ||
        r.left < 0 || r.right > viewport) continue;
    const points = [[.5,.5],[.2,.3],[.8,.3],[.2,.7],[.8,.7]];
    const hits = points.map(([x,y]) => document.elementFromPoint(r.x + r.width*x, r.y + r.height*y));
    if (hits.every(hit => hit && !el.contains(hit) && !hit.contains(el) &&
        !(hit.closest("label")?.control === el))) {
      covered.add(el);
      add("covered-control", el, "Another element intercepts all five pointer samples.", hits[0]!);
    }
  }

  // Measure rendered text fragments, not the enclosing boxes (which often intentionally overlap).
  const text: { el: HTMLElement; rect: DOMRect }[] = [];
  const range = document.createRange();
  for (const el of [scope, ...elements]) {
    if (el.closest("select,textarea,script,style,noscript,[aria-hidden=true]") ||
        (covered.size && [...covered].some(control => control.contains(el)))) continue;
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width < 2 || rect.height < 2) continue;
        // Image replacement can move a label far outside even an ancestor's clip.
        // Keep ordinary hanging indents and any partially visible text measurable.
        if (rect.right <= 0 && parseFloat(style(el).textIndent) <= -1000) continue;
        let visible = true;
        for (let p: HTMLElement | null = el; p && p !== root; p = p.parentElement) {
          const s = style(p);
          if (s.display === "inline" || (s.overflowX === "visible" && s.overflowY === "visible")) continue;
          const box = p.getBoundingClientRect();
          const x = box.left + p.clientLeft;
          const y = box.top + p.clientTop;
          const dx = Math.max(x - rect.left, rect.right - x - p.clientWidth);
          const dy = Math.max(y - rect.top, rect.bottom - y - p.clientHeight);
          const clipX = dx > tolerance && ["hidden", "clip"].includes(s.overflowX);
          const clipY = dy > tolerance && ["hidden", "clip"].includes(s.overflowY);
          if (clipX || clipY) {
            if (box.width > 3 && box.height > 3 && s.textOverflow !== "ellipsis" &&
                s.webkitLineClamp === "none" && s.clipPath === "none") {
              add("clipped-text", p, "Text crosses the " + (clipX ? "horizontal" : "vertical") +
                " clipping edge by " + Math.round(clipX ? dx : dy) + "px.");
            }
            visible = false;
            break;
          }
          if ((dx > tolerance && s.overflowX !== "visible") ||
              (dy > tolerance && s.overflowY !== "visible")) { visible = false; break; }
        }
        // Skip links may be parked above the document until focused.
        if (visible && rect.bottom + window.scrollY > 0 && rect.right > 0 && rect.left < viewport) {
          text.push({ el, rect });
        }
      }
    }
  }

  text.sort((a,b) => a.rect.top - b.rect.top);
  for (let i = 0; i < text.length; i++) {
    const a = text[i];
    for (let j = i + 1; j < text.length && text[j].rect.top < a.rect.bottom; j++) {
      const b = text[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
      const h = Math.min(a.rect.bottom, b.rect.bottom) - b.rect.top;
      if (w > 4 && h > Math.min(a.rect.height, b.rect.height) * .45) {
        add("text-overlap", a.el, "Text intersects another label by " + Math.round(w) + " × " +
          Math.round(h) + "px.", b.el);
      }
    }
  }
  return findings;
}
