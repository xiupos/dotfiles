import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import MarkdownIt from "markdown-it";
import { theoremPlugin } from "../src/theorem.ts";

const md = new MarkdownIt({ html: true }); // as in VS Code
theoremPlugin(md);
const html = md.render(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "theorems.md"), "utf8"));
const divs = [...html.matchAll(/<div class="pandoc-theorem (\w+)[^"]*"([^>]*)><span class="pandoc-theorem-head">(.*?)<\/span>/g)];

test("each theorem div gets its name and title", () => {
  assert.deepEqual(
    divs.map((d) => d[1]),
    ["definition", "theorem", "proof", "lemma", "proof", "corollary", "proposition", "example", "remark"],
  );
  assert.match(divs[0][2], /id="def:group"/);
  assert.equal(divs[1][3], "定理（単位元の一意性．$e ∈ G$）．");
  assert.equal(divs[2][3], "証明．");
  assert.equal(divs[4][3], "[@lem:inv] の証明．"); // a proof title replaces the name
});

test("the content is Markdown and other divs are left alone", () => {
  assert.match(html, /<strong>群<\/strong>であるとは/);
  assert.match(html, /<li>結合律<\/li>/);
  assert.match(html, /<p>::: {.screen}/);
});

test("nested divs and unclosed fences", () => {
  const nested = md.render("::: theorem\na\n\n::: {.screen}\nb\n:::\n\nc\n:::\n\nd\n");
  assert.match(nested, /<p>c<\/p>\n<\/div>\n<p>d<\/p>/);
  assert.match(md.render("::: remark\na\n"), /<p>a<\/p>\n<\/div>/);
  assert.match(md.render("text\n::: remark\na\n:::\n"), /^<p>text\n::: remark/); // needs a blank line before, as in Pandoc
});
