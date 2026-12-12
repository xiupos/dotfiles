// markdown-it plugin: theorem divs (`::: {.theorem title="…"}`) as in fenced-divs.lua. No vscode dependency
//
// - Unnumbered, like the sections in the preview
// - The rule goes first, before markdown-it-container's, which may also claim `proof`

import { parseAttrs, renderAttr } from "./tikz.ts";

export const NAMES: Record<string, string> = {
  theorem: "定理",
  lemma: "補題",
  proposition: "命題",
  corollary: "系",
  definition: "定義",
  example: "例",
  remark: "注意",
  proof: "証明",
};

const OPEN = /^:{3,}\s*(?:\{([^{}]*)\}|([^\s{}:]+))\s*:*\s*$/;
const CLOSE = /^:{3,}\s*$/;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The attributes of an opening fence (`::: {…}` or `::: class`) */
function openFence(line: string) {
  const m = OPEN.exec(line);
  return m && (m[1] !== undefined ? parseAttrs(m[1]) : { id: undefined, classes: [m[2]], attrs: {} as Record<string, string> });
}

export function theoremPlugin(md: any): void {
  md.block.ruler.before("table", "pandoc_theorem", (state: any, start: number, endLine: number, silent: boolean) => {
    const line = (n: number) => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]);
    const indented = (n: number) => state.sCount[n] - state.blkIndent >= 4;
    const a = indented(start) ? undefined : openFence(line(start));
    const kind = a?.classes[0];
    if (!kind || !(kind in NAMES)) return false;
    if (silent) return true;

    // Unclosed: to the end of the container, as in Pandoc
    let end = start;
    for (let depth = 1; ++end < endLine; ) {
      if (line(end) && state.sCount[end] < state.blkIndent) break;
      if (indented(end)) continue;
      if (CLOSE.test(line(end))) depth--;
      else if (OPEN.test(line(end))) depth++;
      if (!depth) break;
    }

    const [parentType, lineMax] = [state.parentType, state.lineMax];
    Object.assign(state, { parentType: "pandoc_theorem", lineMax: end });
    const open = state.push("pandoc_theorem_open", "div", 1);
    Object.assign(open, { block: true, map: [start, end], meta: { kind, id: a.id, title: a.attrs.title } });
    state.md.block.tokenize(state, start + 1, end);
    state.push("pandoc_theorem_close", "div", -1).block = true;
    Object.assign(state, { parentType, lineMax, line: Math.min(end + 1, endLine) });
    return true;
  });

  md.renderer.rules.pandoc_theorem_open = (tokens: any[], idx: number, _options: any, env: any) => {
    const { map, meta } = tokens[idx];
    const title = meta.title?.trim() ? renderAttr(md, meta.title, env) : "";
    // As in amsthm, a proof title replaces the name
    const head = meta.kind === "proof" && title ? title : NAMES[meta.kind] + (title ? `（${title}）` : "");
    const id = meta.id ? ` id="${esc(meta.id)}"` : "";
    return `<div class="pandoc-theorem ${meta.kind} code-line"${id} data-line="${map[0]}"><span class="pandoc-theorem-head">${head}．</span>\n`;
  };
  md.renderer.rules.pandoc_theorem_close = () => "</div>\n";
}
