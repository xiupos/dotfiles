function Div(el)
  if el.classes[1] == "screen" then
    table.insert(
      el.content, 1,
      pandoc.RawBlock("latex", "\\begin{tcolorbox}"))
    table.insert(
      el.content,
      pandoc.RawBlock("latex", "\\end{tcolorbox}"))
  elseif el.classes[1] == "proof" then
    table.insert(
      el.content, 1,
      pandoc.RawBlock("latex", "\\begin{proof}"))
    table.insert(
      el.content,
      pandoc.RawBlock("latex", "\\end{proof}"))
  end
  return el
end
