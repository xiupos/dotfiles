-- Embed the cited entries of Refdir as \jobname-refdir.bib, for Overleaf.
-- After pandoc-crossref, which turns its own references into links
local keys, seen = {}, {}

function Cite(el)
  for _, c in ipairs(el.citations) do
    if not seen[c.id] then seen[c.id] = true; keys[#keys + 1] = c.id end
  end
end

function Pandoc(doc)
  if #keys == 0 or not FORMAT:match('latex') then return nil end
  local aux = os.tmpname()
  local f = io.open(aux, 'w')
  for _, k in ipairs(keys) do f:write('\\citation{' .. k .. '}\n') end
  f:close()
  local lib = os.getenv('REFDIR') or (os.getenv('HOME') .. '/Literature')
  local bib = pandoc.pipe('refdir', { '--library', lib, 'bib', aux }, '')
  os.remove(aux)
  -- filecontents* in the body: biber reads the file after the first run
  doc.blocks:insert(1, pandoc.RawBlock('latex',
    '\\begin{filecontents*}[overwrite]{\\jobname-refdir.bib}\n' .. bib
    .. '\\end{filecontents*}'))
  return doc
end
