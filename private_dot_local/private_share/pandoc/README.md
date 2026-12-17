# Pandoc

```bash
# 英文レポート / 和文レポート
pandoc -d article test.md -o test.pdf
pandoc -d article-ja test.md -o test.pdf

# 英文書籍 / 和文書籍
-pandoc -d book test.md -o test.pdf
pandoc -d book-ja test.md -o test.pdf
```

## Overleaf

```bash
pandoc -d article-ja -d overleaf test.md -o main.tex
```

- `main.tex` だけで pdfLaTeX でコンパイルできる。文献は `filecontents*` で埋め込まれる
- 源ノ明朝・源ノ角ゴシックがなければ IPAex になる

## 文献の引用

| 書き方 | PDF |
|---|---|
| `[@Kugo:1989]` | [1] |
| `[@Kugo:1989; @Peskin:1995ev]` | [1, 2] |
| `[@Peskin:1995ev, p. 82]` | [2, p. 82] |
| `@Kugo:1989 によれば` | 九後 [1] によれば |

- キーは Refdir (`$REFDIR`、なければ `~/Literature`)。ないキーは INSPIRE から追加される
- スタイルは `hepja` (`includes/hepja.sty`)。`langid = {japanese}` の文献は『書名』などの和文の書き方

## 定理環境

```md
::: {.theorem #thm:noether title="Noether の定理"}
連続的な対称性があれば保存量がある．
:::

::: proof
…
:::
```

| 書き方 | PDF |
|---|---|
| `::: {.theorem title="…"}` | **定理 1.2** (…). |
| `[@thm:noether]` / `[@Thm:noether]` / `[-@thm:noether]` | 定理 1.2 / 文頭用 / 1.2 |

- クラスは `theorem`、`lemma`、`proposition`、`corollary`、`definition`、`example`、`remark`、`proof`
- 番号は節ごとの通し番号
