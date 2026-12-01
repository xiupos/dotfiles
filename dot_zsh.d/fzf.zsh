# after ~/.config/shell/mise.sh, which puts fzf on PATH
(( $+commands[fzf] )) || return 0

if (( $+commands[fd] )); then
  export FZF_DEFAULT_COMMAND='fd --type f --hidden --follow --exclude .git'
  export FZF_CTRL_T_COMMAND=$FZF_DEFAULT_COMMAND
  export FZF_ALT_C_COMMAND='fd --type d --hidden --follow --exclude .git'
fi
export FZF_CTRL_T_OPTS="--preview '~/.config/fzf/preview.sh {}'"
export FZF_ALT_C_OPTS="--preview 'ls -A --color=always {}'"

# ^T files, ^R history, M-c cd
source <(fzf --zsh)

# rga-fzf <query>: search contents (PDFs too) with ripgrep-all, open the chosen file
rga-fzf() {
  local prefix='rga --files-with-matches' file
  file=$(
    FZF_DEFAULT_COMMAND="$prefix ${(q)1}" fzf --sort --disabled --query "$1" \
      --bind "change:reload:$prefix {q}" \
      --preview 'test -n {} && rga --pretty --context 5 {q} {}' \
      --preview-window '50%:wrap'
  ) || return
  if [[ -n $DISPLAY$WAYLAND_DISPLAY ]] && (( $+commands[xdg-open] )); then
    xdg-open "$file"
  else
    print -r -- "$file"
  fi
}
