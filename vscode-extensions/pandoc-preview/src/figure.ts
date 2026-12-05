// markdown-it plugin: Pandoc implicit figures. No vscode dependency
//
//   ![Caption with *Markdown* and $math$](img.png){#fig:x}
//
// - An image with non-empty alt text alone in a paragraph becomes <figure>, with the
//   alt text rendered as inline Markdown in <figcaption> (Pandoc's implicit_figures).
//   Images in tight list items (Pandoc: Plain, not Para) and in links stay inline
// - In `<div id="fig:...">` (pandoc-crossref subfigures), each such image is a figure
// - Pandoc attributes `{...}` right after an image are removed from the text (unused here)
// - Local `.pdf` images are drawn by `renderPdf` as data-URI PNGs: the webview cannot show PDFs
//   or read the extension's cache, and SVG is slow for dense plots

import { parseAttrs } from "./tikz.ts";

export type PdfRenderer = (src: string, alt: string, env: any) => string | undefined;

/** A local PDF path (no URL scheme) */
export const isLocalPdf = (src: string) => !/^[a-z][\w+.-]*:/i.test(src) && /\.pdf$/i.test(src.replace(/[?#].*$/, ""));

export function figurePlugin(md: any, renderPdf?: PdfRenderer): void {
  md.core.ruler.after("inline", "pandoc_figure", (state: any) => {
    const tokens = state.tokens;
    let subfigures = false; // in <div id="fig:...">
    tokens.forEach((t: any, i: number) => {
      if (t.type === "html_block") {
        if (/^<div\b[^>]*\bid=["']?fig:/i.test(t.content)) subfigures = true;
        else if (/^<\/div>/i.test(t.content.trim())) subfigures = false;
      }
      if (t.type !== "inline") return;
      // Drop attributes: valid `{...}` at the start of the text right after an image
      t.children.forEach((img: any, k: number) => {
        const next = t.children[k + 1];
        const m = img.type === "image" && next?.type === "text" && next.content.match(/^\{([^{}]*)\}/);
        if (m && parseAttrs(m[1])) next.content = next.content.slice(m[0].length);
      });
      // Figure: the only (non-blank) child of a visible paragraph is an image with alt text
      // Subfigures: several such images in <div id="fig:...">
      const rest = t.children.filter((c: any) => c.type !== "softbreak" && !(c.type === "text" && !c.content.trim()));
      const [open, close] = [tokens[i - 1], tokens[i + 1]];
      if (open?.type !== "paragraph_open" || open.hidden || close?.type !== "paragraph_close") return;
      if (!rest.length || (rest.length > 1 && !subfigures)) return;
      if (!rest.every((c: any) => c.type === "image" && c.children.length)) return;
      const figure = rest.length > 1 ? "subfigures" : "single";
      for (const t of [...rest, open, close]) t.meta = { ...t.meta, figure };
    });
  });

  // Keep the previous rules: VS Code's image rule resolves `src`
  const rules = md.renderer.rules;
  const call = (rule: any, tokens: any[], idx: number, options: any, env: any, self: any) =>
    rule ? rule(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options);
  const { paragraph_open, paragraph_close, image } = rules;

  rules.paragraph_open = (tokens: any[], idx: number, options: any, env: any, self: any) => {
    const t = tokens[idx];
    if (!t.meta?.figure) return call(paragraph_open, tokens, idx, options, env, self);
    const sub = t.meta.figure === "subfigures";
    t.attrJoin("class", sub ? "pandoc-subfigures" : "pandoc-figure");
    return `<${sub ? "div" : "figure"}${self.renderAttrs(t)}>`;
  };
  rules.paragraph_close = (tokens: any[], idx: number, options: any, env: any, self: any) => {
    const f = tokens[idx].meta?.figure;
    return f ? (f === "subfigures" ? "</div>\n" : "</figure>\n") : call(paragraph_close, tokens, idx, options, env, self);
  };
  rules.image = (tokens: any[], idx: number, options: any, env: any, self: any) => {
    const t = tokens[idx];
    const src = t.attrGet("src") ?? "";
    const pdf = renderPdf && isLocalPdf(src) ? renderPdf(src, self.renderInlineAsText(t.children, options, env), env) : undefined;
    const html = pdf ?? call(image, tokens, idx, options, env, self);
    if (!t.meta?.figure) return html;
    const figure = `${html}<figcaption>${self.renderInline(t.children, options, env)}</figcaption>`;
    return t.meta.figure === "subfigures" ? `<figure class="pandoc-figure">${figure}</figure>` : figure;
  };
}
