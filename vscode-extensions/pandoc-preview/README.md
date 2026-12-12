# Pandoc Preview

VS Code 標準の Markdown プレビューを、Pandoc（`-d article-ja` / `-d book-ja` など）の出力に近づける拡張。

- ` ```tikz ` のブロックを、本物の pdflatex で描いた図にする
- 段落に1つだけの画像を、alt をキャプションにした図にする
- PDF の画像を PNG にして表示する
- 脚注を文書の末尾ではなく、参照した節の終わりに出す
- `::: theorem` などの div を、定理・定義・証明の見出し付きで出す

図・定理の番号の表示と `[@fig:…]`、`[@thm:…]` の解決はしない（PDF では pandoc-crossref と LaTeX が行う）。

## TikZ の図

````md
```{.tikz #fig:circle caption="半径 $r$ の円"}
\begin{tikzpicture} \draw (0,0) circle (1); \end{tikzpicture}
```

```tikz
\begin{tikzcd} A \arrow[r, "f"] & B \end{tikzcd}
```
````

- 先頭のクラスが `tikz` のフェンスが対象（` ```tikz {#fig:x} ` の形も可）。中身は環境（`tikzpicture`、`tikzcd`、`\xymatrix{…}` など）だけを書き、
  プリアンブルや `\begin{document}` は書かない。
- `#id`（参照するなら `fig:` で始める）か `caption` があれば番号付きの図、どちらもなければ番号なしの図。
- `caption` は Markdown（数式、強調、引用 `[@key]`）。引用符の中で `\` がエスケープになるのは ASCII 記号の前だけ（`\alpha` はそのまま。Pandoc と同じ）。
  バッククォートを書くときはフェンスを `~~~{.tikz …}` にする（CommonMark は ```` ``` ```` の行にバッククォートを許さない）。
- 中身の Unicode の数学記号（`α`、`⊗`、`ℋ` など）は、数式と同じく `unicode-math.lua` の表で LaTeX のコマンドに変える（`$α$` → `$\alpha$`、
  tikz-cd のラベル `"Φ"` も）。中身全体が対象なので、数式の外に書いた `α` も変わる。
- エディタでは、これらのフェンスの中身を LaTeX として色付けする（`syntaxes/tikz-fence.tmLanguage.json` の文法注入）。

**Pandoc では**（`~/.local/share/pandoc/filters/tikz.lua`）、番号付きの図は `Figure` 要素になり、pandoc-crossref が番号を振って `[@fig:…]` を `\cref` にする。
番号なしの図は `\begin{figure}\centering … \end{figure}`。

**プレビューでは**、図ごとに pdflatex → pdftocairo で SVG を作って埋め込む。

- 入力が止まって 0.5 秒ほどで描き直し、その間は直前の図を薄く表示する。結果はキャッシュし、同じ図は二度コンパイルしない。
- エラーは TeX のログの該当部分を枠で表示する。
- ダークテーマでは図の黒を文字色に、白を背景色にする（薄い塗りの上の黒文字は読みにくくなるので、気になれば `tikz.preview.adaptToTheme` をオフ）。
- 信頼されていないワークスペースでは描画しない。

プリアンブルは Pandoc のテンプレートの冒頭に合わせ、`standalone` クラスに `xcolor`、`amsmath`、`fontenc`、`lmodern`、
（和文用の）`bxcjkjatype` を読み込み、`tikz.preamble.files` を `\input` する。mylatexformat でフォーマットにダンプして速くする（1枚 約 0.6 秒）。

必要なもの：`pdflatex`（TeX Live。`standalone`、`mylatexformat`、`bxcjkjatype`）、`pdftocairo`（poppler）、
和文には `font-ja.sty` の TTF（chezmoi の `.chezmoiexternal.toml` で `TEXMFHOME` に入る）。

| 設定 | 既定値 | 説明 |
|---|---|---|
| `tikz.preamble.files` | `~/.local/share/pandoc/includes/` の `common.sty`、`font-ja.sty` | `\input` するファイル。`~`、`${workspaceFolder}`、ワークスペースからの相対パス。プロジェクト独自の `.sty` はワークスペース設定で足す |
| `tikz.preamble.extra` | `""` | 追加の LaTeX |
| `tikz.preamble.japanese` | `true` | `bxcjkjatype` を読み込む |
| `tikz.unicodeMath` | `~/.local/share/pandoc/filters/unicode-math.lua` | Unicode の記号の表を読むフィルタ（Pandoc と同じファイル）。空なら変換しない |
| `tikz.preview.adaptToTheme` | `true` | ダークテーマに合わせて黒と白を置き換える |
| `tikz.preview.scale` | `1.3` | PDF での大きさに対する表示倍率 |
| `tikz.render.delay` / `timeout` / `concurrency` | `500` / `20000` / `2` | 描画までの待ち（ms）、pdflatex を止めるまで（ms）、同時に描く数 |
| `tikz.path.pdflatex` / `tikz.path.pdftocairo` | `pdflatex` / `pdftocairo` | |

コマンド：**TikZ: Clear Rendered Figure Cache**（キャッシュを消す）、**TikZ: Rebuild Preamble Format**
（`\input` の先でさらに読むファイルを変えたときに使う）、**TikZ: Show Log**。

## 画像の図

```md
![曲線．$x(τ)$ は **パラメータ** $τ$ で表される．](img/curve.svg){#fig:curve}
```

- 段落に画像が1つだけで alt が空でなければ図にして、alt を Markdown としてキャプションに描く（Pandoc の implicit_figures）。
  文中の画像、alt が空の画像、リンクの中の画像、詰まったリストの中の画像は図にしない。
- 画像の直後の `{#fig:x}` などの Pandoc の属性は、本文から消す（プレビューでは使わない）。
- pandoc-crossref のサブ図（`<div id="fig:…">` の中で画像を並べた段落）は、画像をそれぞれ普通の図にして縦に並べる
  （横には並べない）。div の最後の段落（全体のキャプション）は普通の段落のまま。`<div>` の後と `</div>` の前には空行が要る
  （ないと CommonMark では中身が生の HTML になる）。
- `src` がローカルの `.pdf` の画像（`![…](outputs/fig.pdf)`）は、`pdftocairo` で 1 ページ目を PNG にして表示する。
  PDF を書き換えると描き直す。信頼されていないワークスペースでは変換しない。

## 定理

```md
::: {.theorem #thm:noether title="Noether の定理"}
連続的な対称性があれば保存量がある．
:::

::: proof
…
:::

[@thm:noether] より…
```

- クラスは LaTeX の環境名：`theorem`（定理）、`lemma`（補題）、`proposition`（命題）、`corollary`（系）、
  `definition`（定義）、`example`（例）、`remark`（注意）、`proof`（証明）。クラスだけなら `::: proof` とも書ける。
- `title` は Markdown。amsthm の `\begin{theorem}[…]` にあたり、`proof` では「証明」の代わりの見出しになる。
- Pandoc と同じく、`:::` の前には空行が要る。div は入れ子にできる。

**Pandoc では**（`~/.local/share/pandoc/filters/fenced-divs.lua`）、amsthm の環境になる。

- 番号は節ごとで、全種類で1つの通し番号（定理 1.1、定義 1.2、…）。環境は `common.sty`、和文の名前は `amsthm-ja.sty`。
- これらの div の id への引用は `\cref` になる。`[@thm:x]` → 「定理 1.1」、`[@Thm:x]` → `\Cref`、`[-@thm:x]` → 番号だけ。
  id の接頭辞は何でもよいが、`thm:`、`lem:`、`def:` などが読みやすい。

**プレビューでは**、見出し（「定理（Noether の定理）．」）を本文の頭に置く。番号は出さない（節番号も出さないため）。

## 脚注

脚注の記法（`[^1]`、`^[…]`）は Markdown Footnotes 拡張（`bierner.markdown-footnotes`）が担い、この拡張はその出力を並べ替えるだけ。

- 各脚注を、最初に参照した箇所の次の見出し（リストや引用の中の見出しは数えない）の直前にまとめて出す。最後の節の脚注は文書の末尾。
  番号は文書全体の通し番号のまま。
- 脚注の中からしか参照されない脚注は、参照元の脚注と一緒に出す。

PDF では脚注はページの下に出る。プレビューにはページがないので、近い位置として節の終わりにしている。

## やらないこと

図番号・参照の解決、PNG / PDF への書き出し、` ```{=latex} ` の中の TikZ のプレビュー、subfig、
`::: {#fig:x}` で囲む書き方（`caption` 属性で足りる）。
