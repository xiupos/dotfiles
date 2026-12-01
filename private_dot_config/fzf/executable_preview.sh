#!/bin/sh
# fzf preview: images and a PDF's first page as sixel, directories as a listing, the rest as text
f=$1
size=${FZF_PREVIEW_COLUMNS:-80}x${FZF_PREVIEW_LINES:-24}

if [ -d "$f" ]; then
  exec ls -A --color=always -- "$f"
fi

case $(file -b --mime-type -- "$f") in
  image/*)         exec chafa -f sixels -s "$size" -- "$f" ;;
  application/pdf)
    if command -v pdftoppm >/dev/null 2>&1; then
      pdftoppm -png -r 72 -f 1 -l 1 "$f" | exec chafa -f sixels -s "$size" -
    else
      exec file -b -- "$f"
    fi ;;
  *)               exec head -n 200 -- "$f" ;;
esac
