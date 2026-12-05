-- Terminal editor for quick edits; VSCode does the heavy work

vim.g.mapleader = " "
-- yazi.nvim opens directories instead
vim.g.loaded_netrwPlugin = 1

local o = vim.opt
o.number = true
o.signcolumn = "yes"
o.mouse = "a"
o.clipboard = "unnamedplus"
o.undofile = true
o.ignorecase = true
o.smartcase = true
o.expandtab = true
o.shiftwidth = 2
o.tabstop = 2
o.scrolloff = 5
o.splitright = true
o.splitbelow = true
o.list = true
o.listchars = { tab = "» ", trail = "·", nbsp = "␣" }

local map = vim.keymap.set
map("n", "<Esc>", "<Cmd>nohlsearch<CR>", { desc = "Clear search highlight" })
map("n", "<Leader>w", "<Cmd>write<CR>", { desc = "Save" })

-- foot applies its alpha only to the default background, so leave it unset;
-- floats keep their own background to stay readable
local function clear_bg()
  for _, group in ipairs({ "Normal", "WinSeparator" }) do
    vim.api.nvim_set_hl(0, group, vim.tbl_extend("force", vim.api.nvim_get_hl(0, { name = group }), { bg = "NONE" }))
  end
end
vim.api.nvim_create_autocmd("ColorScheme", { callback = clear_bg })
clear_bg()

vim.api.nvim_create_autocmd("TextYankPost", {
  callback = function() vim.hl.on_yank() end,
})

local gh = function(repo) return "https://github.com/" .. repo end
vim.pack.add({
  gh("ibhagwan/fzf-lua"),
  gh("lewis6991/gitsigns.nvim"),
  gh("nvim-lua/plenary.nvim"),
  gh("folke/which-key.nvim"),
  { src = gh("mikavilpas/yazi.nvim"), version = vim.version.range("*") },
})

local fzf = require("fzf-lua")
fzf.setup()
map("n", "<Leader>f", fzf.files, { desc = "Find files" })
map("n", "<Leader>g", fzf.live_grep, { desc = "Grep files" })
map("n", "<Leader>b", fzf.buffers, { desc = "Switch buffer" })
map("n", "<Leader>h", fzf.help_tags, { desc = "Search help" })
map("n", "<Leader>/", fzf.blines, { desc = "Search in buffer" })
map("n", "<Leader>k", fzf.keymaps, { desc = "Search keymaps" })

require("gitsigns").setup()
require("which-key").setup()

-- Set up after UIEnter so `nvim .` can open yazi's float
vim.api.nvim_create_autocmd("UIEnter", {
  callback = function()
    require("yazi").setup({
      open_for_directories = true,
      integrations = { grep_in_directory = "fzf-lua", grep_in_selected_files = "fzf-lua" },
    })
  end,
})
map("n", "<Leader>e", "<Cmd>Yazi<CR>", { desc = "Yazi at current file" })
map("n", "<Leader>E", "<Cmd>Yazi cwd<CR>", { desc = "Yazi at working directory" })
