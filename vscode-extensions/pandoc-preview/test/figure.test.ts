import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import MarkdownIt from "markdown-it";
import { figurePlugin, isLocalPdf } from "../src/figure.ts";
import { pdfToPng } from "../src/tex.ts";

const md = new MarkdownIt({ html: true }); // as in VS Code
const pdfs: [string, string][] = [];
figurePlugin(md, (src, alt) => (pdfs.push([src, alt]), `<img src="data:image/png;base64,x" alt="${alt}">`));
const html = md.render(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "figures.md"), "utf8"));
const figures = [...html.matchAll(/<figure[^>]*>[\s\S]*?<\/figure>/g)].map((m) => m[0]);
const top = figures.filter((f) => !/alt="(左|右)の図"/.test(f)); // outside the subfigure block

test("an image alone in a paragraph becomes a figure with a Markdown caption", () => {
  assert.equal(top.length, 3);
  assert.match(figures[0], /^<figure class="pandoc-figure"><img /);
  assert.match(figures[0], /<figcaption>曲線．.*<strong>パラメータ<\/strong>/);
  assert.match(figures[1], /<figcaption>キャプションだけの図<\/figcaption>/);
});

test("attributes are removed from the text, other braces are kept", () => {
  assert.doesNotMatch(html, /\{#fig|\{\.icon|<img [^>]*id=| class="icon"/);
  assert.match(html, /文中の画像 <img [^>]*> は図にならず，属性は消える．<img [^>]*>\{属性ではない\} の括弧は残る/);
});

test("empty alt, linked images and tight lists stay inline (as in Pandoc)", () => {
  assert.match(html, /<p><img src="img\/box.svg" alt=""><\/p>/);
  assert.match(html, /<a [^>]*><img [^>]*alt="リンクの中の画像"/);
  assert.match(html, /<li><img [^>]*alt="リストの中の画像"/);
});

test("local PDF images go to the PDF renderer, and are figures as usual", () => {
  assert.deepEqual(pdfs, [["img/box.pdf", "PDF の図"]]);
  assert.match(figures[2], /^<figure class="pandoc-figure"><img src="data:image\/png;base64,x" alt="PDF の図"><figcaption>PDF の図<\/figcaption>/);
  assert.ok(isLocalPdf("a%20b.pdf?x#p=2") && !isLocalPdf("https://example.com/a.pdf") && !isLocalPdf("a.pdf.png"));
});

test("pdftocairo turns a PDF image into a PNG", async () => {
  const r = await pdfToPng(path.join(import.meta.dirname, "fixtures", "img", "box.pdf"), { pdflatex: "", pdftocairo: "pdftocairo", timeout: 20000 });
  assert.ok(r.ok && "png" in r, JSON.stringify(r));
  assert.ok(Buffer.from(r.png, "base64").subarray(1, 4).toString() === "PNG" && r.width > 0);
});

test("in <div id=\"fig:...\">, each image of a paragraph becomes a figure; elsewhere they stay inline", () => {
  assert.match(
    html,
    /<div class="pandoc-subfigures"><figure class="pandoc-figure"><img [^>]*alt="左の図"><figcaption>左の図<\/figcaption><\/figure>\n<figure class="pandoc-figure"><img [^>]*alt="右の図"><figcaption>右の図<\/figcaption><\/figure><\/div>/,
  );
  assert.match(html, /<p>全体のキャプション.<\/p>/);
  assert.match(html, /<p><img [^>]*alt="外の段落の"> <img [^>]*alt="2枚は図にならない"><\/p>/);
});
