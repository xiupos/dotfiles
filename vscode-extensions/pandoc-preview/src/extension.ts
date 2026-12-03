import * as fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";
import { ResultCache, Scheduler } from "./cache.ts";
import { figurePlugin } from "./figure.ts";
import { footnotePlugin } from "./footnote.ts";
import { tikzPlugin, type TikzBlock } from "./tikz.ts";
import { loadUnicodeMath, type UnicodeMath } from "./unicode.ts";
import { buildPreamble, compile, pdfToPng, resolvePath, Formats, PDF_DPI, sha256, type Preamble, type Result } from "./tex.ts";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Unique ids (pdftocairo always uses glyph-0-0, clip-0, ...) and the display size. */
function prepareSvg(svg: string, prefix: string, scale: number): string {
  return svg
    .replace(/^<\?xml[^>]*>\s*/, "")
    .replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\b(width|height)="([\d.]+)(\w*)"/g, (_, a, n, u) => `${a}="${(+n * scale).toFixed(3)}${u}"`))
    .replace(/\bid="([^"]+)"/g, `id="${prefix}-$1"`)
    .replace(/\b((?:xlink:)?href)="#([^"]+)"/g, `$1="#${prefix}-$2"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`);
}

const errorHtml = (r: { message: string; detail: string }, what = "TikZ") =>
  `<div class="tikz-error"><div class="tikz-error-title">${what}: ${esc(r.message)}</div>${r.detail ? `<pre>${esc(r.detail)}</pre>` : ""}</div>`;

export function activate(context: vscode.ExtensionContext) {
  const out = vscode.window.createOutputChannel("TikZ");
  const log = (msg: string) => out.appendLine(`[${new Date().toISOString()}] ${msg}`);
  const storage = context.globalStorageUri.fsPath;
  const version: string = context.extension.packageJSON.version;
  const cache = new ResultCache(path.join(storage, "svg"));
  const formats = new Formats(path.join(storage, "fmt"), log);
  /** Last successful SVG per figure (document + fence line), shown faded while re-rendering. */
  const lastGood = new Map<string, string>();
  let notified = false;
  /** unicode-math.lua, read again when its path or mtime changes. */
  let unicodeMath: { key: string; um: UnicodeMath } | undefined;
  function getUnicodeMath(file: string, workspace: string | undefined): UnicodeMath | undefined {
    if (!file.trim()) return undefined;
    const p = resolvePath(file, workspace, "unicode-math filter (setting tikz.unicodeMath)");
    const key = `${p}:${fs.statSync(p).mtimeMs}`;
    if (unicodeMath?.key !== key) unicodeMath = { key, um: loadUnicodeMath(p) };
    return unicodeMath.um;
  }

  let refreshTimer: NodeJS.Timeout | undefined;
  const refresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => vscode.commands.executeCommand("markdown.preview.refresh"), 100);
  };
  const scheduler = new Scheduler(
    cache,
    () => vscode.workspace.getConfiguration("tikz").get("render.concurrency", 2),
    (r: Result) => {
      if (!r.ok && r.transient === "missing-command" && !notified) {
        notified = true;
        vscode.window.showErrorMessage(`TikZ: ${r.message}`);
      }
      refresh();
    },
  );

  function renderFigure(block: TikzBlock, env: any, md: any): string {
    const doc: vscode.Uri | undefined = env.currentDocument instanceof vscode.Uri ? env.currentDocument : undefined;
    const c = vscode.workspace.getConfiguration("tikz", doc);
    const caption = block.caption?.trim()
      ? `<figcaption>${md
          .renderInline(block.caption, env)
          .replace(/ data-line="\d+"/g, "") // lines of the caption source, not of the document
          .replace(/<span id="markdown-mermaid"[^>]*><\/span>/g, "")}</figcaption>` // marker the built-in Mermaid plugin adds to every render
      : "";
    const figure = (state: string, body: string) =>
      `<figure class="tikz-figure code-line${c.get("preview.adaptToTheme", true) ? " tikz-adapt" : ""}" data-line="${block.line}" data-tikz-state="${state}">` +
      `<div class="tikz-body">${body}</div>${caption}</figure>\n`;

    if (!vscode.workspace.isTrusted) {
      return figure("untrusted", `<div class="tikz-placeholder">TikZ: not rendered in an untrusted workspace</div><pre><code>${esc(block.code)}</code></pre>`);
    }
    const workspace = (doc && vscode.workspace.getWorkspaceFolder(doc)?.uri.fsPath) ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    let preamble: Preamble;
    let code = block.code;
    try {
      preamble = buildPreamble({ files: c.get("preamble.files", []), extra: c.get("preamble.extra", ""), japanese: c.get("preamble.japanese", true) }, workspace);
      code = getUnicodeMath(c.get("unicodeMath", ""), workspace)?.convert(code) ?? code;
    } catch (e) {
      return figure("error", errorHtml({ message: String((e as Error).message), detail: "" }));
    }

    const slot = `${doc ?? ""}#${block.line}`;
    const key = sha256(version, preamble.hash, code);
    const result = cache.get(key);
    if (result?.ok && "svg" in result) {
      const svg = prepareSvg(result.svg, `tikz-${key.slice(0, 10)}`, c.get("preview.scale", 1.3));
      lastGood.set(slot, svg);
      return figure("ok", svg);
    }
    const stale = lastGood.has(slot) ? `<div class="tikz-stale">${lastGood.get(slot)}</div>` : "";
    if (result && !result.ok) return figure("error", errorHtml(result) + stale);

    const tex = { pdflatex: c.get("path.pdflatex", "pdflatex"), pdftocairo: c.get("path.pdftocairo", "pdftocairo"), timeout: c.get("render.timeout", 20000) };
    const dirs = [workspace, doc?.scheme === "file" ? path.dirname(doc.fsPath) : undefined].filter((d) => d !== undefined);
    scheduler.request(slot, key, c.get("render.delay", 500), () => compile(code, preamble, formats, tex, dirs));
    return figure("pending", stale || `<div class="tikz-placeholder">Rendering TikZ…</div>`);
  }

  /** A local PDF image as PNG, or undefined for the usual image rule. */
  function renderPdf(src: string, alt: string, env: any): string | undefined {
    const doc: vscode.Uri | undefined = env.currentDocument instanceof vscode.Uri ? env.currentDocument : undefined;
    if (!vscode.workspace.isTrusted || doc?.scheme !== "file") return undefined;
    let file: string;
    let stat: fs.Stats;
    try {
      file = path.resolve(path.dirname(doc.fsPath), decodeURIComponent(src.replace(/[?#].*$/, "")));
      stat = fs.statSync(file);
    } catch {
      return undefined; // missing file
    }
    const c = vscode.workspace.getConfiguration("tikz", doc);
    const slot = `${doc}#pdf:${file}`;
    const key = sha256(version, "pdf", file, String(stat.mtimeMs), String(stat.size));
    const result = cache.get(key);
    if (result?.ok && "png" in result) {
      const img = `<img src="data:image/png;base64,${result.png}" alt="${esc(alt)}" width="${Math.round((result.width * 96) / PDF_DPI)}">`;
      lastGood.set(slot, img);
      return img;
    }
    const stale = lastGood.has(slot) ? `<span class="tikz-stale">${lastGood.get(slot)}</span>` : "";
    if (result && !result.ok) return errorHtml(result, "PDF") + stale;
    const tex = { pdflatex: "", pdftocairo: c.get("path.pdftocairo", "pdftocairo"), timeout: c.get("render.timeout", 20000) };
    scheduler.request(slot, key, 0, () => pdfToPng(file, tex));
    return stale || `<span class="tikz-placeholder">Rendering PDF…</span>`;
  }

  context.subscriptions.push(
    out,
    vscode.commands.registerCommand("tikz.clearCache", () => {
      scheduler.cancelAll();
      cache.clear();
      lastGood.clear();
      refresh();
    }),
    vscode.commands.registerCommand("tikz.rebuildFormat", () => {
      scheduler.cancelAll();
      formats.clear();
      cache.clear();
      refresh();
    }),
    vscode.commands.registerCommand("tikz.showLog", () => out.show()),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration("tikz")) return;
      cache.dropTransient();
      notified = false;
      refresh();
    }),
    vscode.workspace.onDidGrantWorkspaceTrust(refresh),
    { dispose: () => scheduler.cancelAll() },
  );

  return {
    extendMarkdownIt(md: any) {
      tikzPlugin(md, (block, env) => renderFigure(block, env, md));
      figurePlugin(md, renderPdf);
      footnotePlugin(md);
      return md;
    },
  };
}

export function deactivate() {}
