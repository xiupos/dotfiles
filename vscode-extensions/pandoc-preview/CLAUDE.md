# pandoc-preview

共通のルールは `../CLAUDE.md`。仕様は `README.md`（実装を変えたら README も直す）。

## 守ること

- **TikZ の記法は Pandoc フィルタと一致させる。** 変えるときは chezmoi ソースの
  `private_dot_local/private_share/pandoc/filters/tikz.lua` も同じに変え、両方を確かめる。
  ラベルなしの ` ```tikz ` の出力（`\begin{figure}\centering … \end{figure}`）は既存の文書が使っているので変えない。
- **定理のクラスは Pandoc と一致させる。** `src/theorem.ts` の `NAMES`、`fenced-divs.lua` の `THEOREMS`、`common.sty` の `\newtheorem`、
  `amsthm-ja.sty` と `cleveref-ja.sty` の名前を一緒に変える。
- **画像の図になる条件は Pandoc に合わせる。** 変えるときは `test/fixtures/figures.md` を `pandoc -t native` に通し、
  `Figure` になる画像が一致することを確かめる。
- VS Code の Markdown エンジンはトークンを文書のバージョンごとにキャッシュする。TikZ の結果は render の段階
  （`renderer.rules.fence`）で参照する。
- `test/fixtures/` は Pandoc と拡張のテストで共有する。dotfiles は公開リポジトリなので、未公開の原稿をコピーしない。
- テストのプリアンブルは chezmoi **ソース**の `pandoc/includes/` を使う（ホームの適用済みのコピーに依存しない）。
- 拡張のバージョンはキャッシュのキーに入っている。TikZ の描画結果が変わる変更をしたら `version` を上げる。

## 検証

- `npm test`（約 5 秒。pdflatex で `test/fixtures/` を描く）と `npm run typecheck`。VS Code の中で確かめる手順は `../CLAUDE.md`。
- Pandoc 側：実際の文書と同じ defaults（例：`-d book-ja --lua-filter ja-spacing.lua`）で `test/fixtures/` を PDF にし、
  `pdftotext` で図番号と参照、`pdftoppm` で見た目を確かめる。
- ホームではなく chezmoi ソースの Pandoc 設定で動かすには：
  - ソースの `pandoc/` を一時ディレクトリの `pandoc/` にコピーし（`include-files.lua` はホームから）、
    `XDG_DATA_HOME` をその一時ディレクトリにする。`--data-dir` だけだと defaults の継承先がホームから読まれる。
  - mise の pandoc / pandoc-crossref の**実体**を PATH の先頭に置く。`XDG_DATA_HOME` を変えたまま `mise exec` を呼ぶと
    mise がツールを入れ直す。
