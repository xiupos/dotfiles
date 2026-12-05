# OSC 7 for foot; tmux passthrough
_osc7() {
  local esc=$'\e' seq=$'\e]7;file://'"$HOST${PWD// /%20}"$'\e\\'
  if [[ -n $TMUX ]]; then
    printf '\ePtmux;%s\e\\' "${seq//$esc/$esc$esc}"
  else
    printf '%s' "$seq"
  fi
}
autoload -Uz add-zsh-hook
add-zsh-hook -Uz chpwd _osc7
_osc7
