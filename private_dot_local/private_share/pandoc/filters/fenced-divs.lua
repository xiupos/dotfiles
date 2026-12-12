-- fenced-divs.lua -- divs as LaTeX environments, and references to theorems
--
--   ::: {.theorem #thm:x title="name"}  -> \begin{theorem}[name]\label{thm:x}
--   [@thm:x]  -> \cref{thm:x}  ([@Thm:x] -> \Cref, [-@thm:x] -> \labelcref)
--
-- Before unicode-math.lua, for math in titles. Spec: vscode-extensions/pandoc-preview/README.md

local THEOREMS = {
  theorem = true, lemma = true, proposition = true, corollary = true,
  definition = true, example = true, remark = true, proof = true,
}

local function environment(class)
  return class == "screen" and "tcolorbox" or THEOREMS[class] and class
end

local ids = {} -- of theorems

local function raw(text)
  return pandoc.RawInline("latex", text)
end

local function collect(el)
  if THEOREMS[el.classes[1]] and el.identifier ~= "" then
    ids[el.identifier] = true
  end
end

local function cite(el)
  local labels, upper = {}, false
  for _, c in ipairs(el.citations) do
    local id = c.id:sub(1, 1):lower() .. c.id:sub(2)
    if not ids[c.id] and not ids[id] then
      return nil -- a citation for biblatex
    end
    upper = upper or not ids[c.id]
    table.insert(labels, ids[c.id] and c.id or id)
  end
  local cmd = el.citations[1].mode == "SuppressAuthor" and "labelcref" or upper and "Cref" or "cref"
  return raw("\\" .. cmd .. "{" .. table.concat(labels, ",") .. "}")
end

-- Into the paragraph itself: a blank line would break the run-in head and push the QED box down
local function attach(blocks, i, inlines, append)
  local b = blocks[i]
  if b and (b.t == "Para" or b.t == "Plain") then
    if append then b.content:extend(inlines) else b.content = inlines .. b.content end
  else
    blocks:insert(append and #blocks + 1 or 1, pandoc.Plain(inlines))
  end
end

local function div(el)
  local env, theorem = environment(el.classes[1]), THEOREMS[el.classes[1]]
  if not env then
    return nil
  end
  local head = pandoc.Inlines({ raw("\\begin{" .. env .. "}") })
  local title = theorem and el.attributes["title"]
  if title then
    local inlines = pandoc.utils.blocks_to_inlines(pandoc.read(title, "markdown").blocks)
    head = head .. { raw("[{") } .. inlines:walk({ Cite = cite }) .. { raw("}]") }
  end
  if theorem and el.identifier ~= "" then
    head:insert(raw("\\label{" .. el.identifier .. "}"))
  end
  local blocks = el.content
  attach(blocks, 1, head)
  attach(blocks, #blocks, { raw("\\end{" .. env .. "}") }, true)
  return blocks
end

return {
  { Div = collect },
  { Div = div, Cite = cite },
}
