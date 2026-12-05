-- Hex dump previewer; Reledia/hexyl.yazi uses APIs removed from yazi
local M = {}

function M:peek(job)
	local child, err = Command("hexyl")
		:arg({ "--border", "none", "--terminal-width", tostring(job.area.w), tostring(job.file.path) })
		:stdout(Command.PIPED)
		:stderr(Command.NULL)
		:spawn()
	if not child then
		return require("empty").msg(job, "Failed to start `hexyl`: " .. tostring(err))
	end

	local limit, i, lines = job.area.h, 0, {}
	repeat
		local line, event = child:read_line()
		if event ~= 0 then
			break
		end
		i = i + 1
		if i > job.skip then
			lines[#lines + 1] = line
		end
	until i >= job.skip + limit
	child:start_kill()

	if job.skip > 0 and i < job.skip + limit then
		ya.emit("peek", { math.max(0, i - limit), only_if = job.file.url, upper_bound = true })
	else
		ya.preview_widget(job, ui.Text.parse(table.concat(lines)):area(job.area))
	end
end

function M:seek(job) require("code"):seek(job) end

function M:spot(job) require("file"):spot(job) end

return M
