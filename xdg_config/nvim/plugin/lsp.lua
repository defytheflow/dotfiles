vim.diagnostic.config {
  severity_sort = true,
  virtual_text = true,
  float = {
    border = "rounded",
    source = "always",
  }
}

vim.keymap.set("n", "[d", function()
  vim.diagnostic.jump { count = -1, float = true }
end, { desc = "Go to previous [D]iagnostic message" })

vim.keymap.set("n", "]d", function()
  vim.diagnostic.jump { count = 1, float = true }
end, { desc = "Go to next [D]iagnostic message" })

vim.keymap.set("n", "<leader>e", vim.diagnostic.open_float, { desc = "Show diagnostics in a floating window" })
-- vim.keymap.set("n", "<leader>q", vim.diagnostic.setloclist, { desc = "Open diagnostics list" })

vim.keymap.set("n", "[E", function()
  vim.diagnostic.jump { count = -1, float = true, severity = vim.diagnostic.severity.ERROR }
end, { desc = "Go to previous [E]rror" })

vim.keymap.set("n", "]E", function()
  vim.diagnostic.jump { count = 1, float = true, severity = vim.diagnostic.severity.ERROR }
end, { desc = "Go to next [E]rror" })

local function format_buffer()
  -- gopls organizes imports through a separate code action; apply its edits before formatting.
  if vim.bo.filetype == "go" then
    for _, client in ipairs(vim.lsp.get_clients { bufnr = 0, name = "gopls" }) do
      local params = vim.lsp.util.make_range_params(0, client.offset_encoding)
      params.context = { diagnostics = {}, only = { "source.organizeImports" } }
      local response, err = client:request_sync("textDocument/codeAction", params, 3000, 0)
      if not response or response.err then
        vim.notify("Could not organize Go imports: " .. vim.inspect(err or (response and response.err)),
          vim.log.levels.WARN)
        return
      end
      for _, action in ipairs(response.result or {}) do
        if action.edit then
          vim.lsp.util.apply_workspace_edit(action.edit, client.offset_encoding)
        end
      end
    end
  end
  vim.lsp.buf.format()
end

-- Jump to the implementation in TypeScript/JavaScript, with normal LSP definitions as a fallback.
-- This makes gd open React component code instead of an import or React's FC declaration.
local function goto_definition()
  local client = vim.lsp.get_clients { bufnr = 0, name = "ts_ls" }[1]
  if not client then
    vim.lsp.buf.definition()
    return
  end

  -- TypeScript's source lookup follows React component imports instead of stopping at FC types.
  local params = vim.lsp.util.make_position_params(0, client.offset_encoding)
  client:exec_cmd({
    command = "_typescript.goToSourceDefinition",
    arguments = { params.textDocument.uri, params.position },
  }, { bufnr = vim.api.nvim_get_current_buf() }, function(err, locations)
    if not err and locations and #locations == 1 then
      vim.lsp.util.show_document(locations[1], client.offset_encoding, { focus = true })
    else
      vim.lsp.buf.definition()
    end
  end)
end

local on_attach = function(client, bufnr)
  if client:supports_method("textDocument/inlayHint") then
    vim.lsp.inlay_hint.enable(true, { bufnr = bufnr })
  end

  local map = function(mode)
    return function(keys, func, desc)
      if desc then
        desc = "LSP: " .. desc
      end
      vim.keymap.set(mode, keys, func, { buffer = bufnr, desc = desc })
    end
  end

  local nmap = map("n")
  local xmap = map("x")

  -- DISPLAY TOGGLES

  if client:supports_method("textDocument/documentHighlight") then
    local function set_reference_highlights(enabled)
      local group = vim.api.nvim_create_augroup("lsp_reference_highlights_" .. bufnr, { clear = true })
      vim.b[bufnr].reference_highlights = enabled
      if enabled then
        vim.api.nvim_create_autocmd("CursorHold", {
          group = group,
          buffer = bufnr,
          callback = vim.lsp.buf.document_highlight,
        })
        vim.api.nvim_create_autocmd({ "CursorMoved", "InsertEnter", "BufLeave" }, {
          group = group,
          buffer = bufnr,
          callback = vim.lsp.buf.clear_references,
        })
      end
    end

    if vim.b[bufnr].reference_highlights == nil then
      set_reference_highlights(true)
    end

    nmap("<leader>lH", function()
      local enabled = not vim.b[bufnr].reference_highlights
      set_reference_highlights(enabled)
      vim.lsp.buf.clear_references()
      if enabled then vim.lsp.buf.document_highlight() end
      vim.notify("Reference highlights: " .. (enabled and "enabled" or "disabled"))
    end, "Toggle [L]SP reference [H]ighlights")
  end

  nmap("<leader>li", function()
    local enabled = not vim.diagnostic.config().virtual_text
    vim.diagnostic.config { virtual_text = enabled }
    vim.notify("Inline diagnostics: " .. (enabled and "enabled" or "disabled"))
  end, "Toggle [L]SP [I]nline diagnostics")

  if client:supports_method("textDocument/inlayHint") then
    nmap("<leader>lh", function()
      local enabled = not vim.lsp.inlay_hint.is_enabled { bufnr = bufnr }
      vim.lsp.inlay_hint.enable(enabled, { bufnr = bufnr })
      vim.notify("Inlay hints: " .. (enabled and "enabled" or "disabled"))
    end, "Toggle [L]SP inlay [H]ints")
  end

  nmap("<leader>lb", function()
    vim.cmd.Lspsaga("winbar_toggle")
  end, "Toggle [B]readcrumbs")

  -- SERVER MANAGEMENT

  nmap("<leader>lr", function()
    vim.cmd("lsp restart")
  end, "[R]estart")

  -- OUTLINE

  nmap("<leader>O", function()
    vim.cmd.Lspsaga("outline")
  end, "[O]utline")

  -- RENAME

  nmap("<leader>rn", function()
    vim.cmd.Lspsaga("rename") -- vim.lsp.buf.rename
  end, "[R]e[n]ame")

  vim.keymap.set("n", "<leader>rN", function()
    return ":IncRename " .. vim.fn.expand("<cword>")
  end, { expr = true, buffer = bufnr, desc = "LSP: [R]e[n]ame" })

  -- PEEK

  nmap("<leader>pd", function()
    vim.cmd.Lspsaga("peek_definition")
  end, "[P]eek [D]efinition")

  nmap("<leader>pr", function()
    vim.cmd.Lspsaga("finder")
  end, "[P]eek [R]eferences")

  nmap("<leader>pi", function()
    vim.cmd.Lspsaga("incoming_calls")
  end, "[P]eek [I]ncoming calls")

  -- CODE ACTIONS

  nmap("<leader>ca", function()
    vim.cmd.Lspsaga("code_action") -- vim.lsp.buf.code_action
  end, "[C]ode [A]ction")

  xmap("<leader>ca", function()
    vim.cmd.Lspsaga("code_action") -- vim.lsp.buf.code_action
  end, "[C]ode [A]ction")

  -- DEFINITIONS

  nmap("gd", goto_definition, "[G]oto [D]efinition")

  nmap("gD", function()
    vim.cmd.vsplit()
    goto_definition()
  end, "[G]oto [D]efinition in vertical split")

  nmap("gt", vim.lsp.buf.type_definition, "[G]oto [T]ype [D]efinition")

  -- REFERENCES

  nmap("gr", function()
    require("telescope.builtin").lsp_references {
      fname_width = 50,
      layout_config = {
        preview_cutoff = 0,
        preview_height = 0.6,
        width = 0.95,
        height = 0.95,
      },
    }
  end, "[G]oto [R]eferences")

  nmap("gR", function()
    require("trouble").open("lsp_references")
  end, "[G]oto [R]eferences")

  -- IMPLEMENTATIONS

  nmap("gI", require("telescope.builtin").lsp_implementations, "[G]oto [I]mplementation")

  -- CALL LISTS

  nmap("<leader>ci", function()
    require("trouble").open("lsp_incoming_calls")
  end, "[C]alls [I]ncoming")

  nmap("<leader>co", function()
    require("trouble").open("lsp_outgoing_calls")
  end, "[C]alls [O]utgoing")

  -- SYMBOLS

  nmap("<leader>ds", function()
    require("telescope.builtin").lsp_document_symbols {
      fname_width = 50,
      symbol_width = 40,
    }
  end, "[D]ocument [S]ymbols")

  nmap("<leader>ws", function()
    require("telescope.builtin").lsp_dynamic_workspace_symbols {
      fname_width = 50,
      symbol_width = 40,
    }
  end, "[W]orkspace [S]ymbols")

  -- DOCUMENTATION

  nmap("K", function()
    vim.lsp.buf.hover { border = "rounded" }
  end, "Hover Documentation")

  nmap("<C-k>", function()
    vim.lsp.buf.signature_help { border = "rounded" }
  end, "Signature Documentation")

  -- WORKSPACE MANAGEMENT

  nmap("<leader>wa", vim.lsp.buf.add_workspace_folder, "[W]orkspace [A]dd Folder")
  nmap("<leader>wr", vim.lsp.buf.remove_workspace_folder, "[W]orkspace [R]emove Folder")
  nmap("<leader>wl", function()
    print(vim.inspect(vim.lsp.buf.list_workspace_folders()))
  end, "[W]orkspace [L]ist Folders")

  -- FORMATTING

  vim.api.nvim_buf_create_user_command(bufnr, "Format", function(_)
    vim.lsp.buf.format()
  end, { desc = "Format current buffer with LSP" })

  nmap("<leader>f", format_buffer, "Format")
  xmap("<leader>f", vim.lsp.buf.format, "Format")
end

-- Formats code on save
vim.api.nvim_create_autocmd("BufWritePre", {
  group = vim.api.nvim_create_augroup("vimrc_go_format", { clear = true }),
  pattern = "*.go",
  callback = function(event)
    if #vim.lsp.get_clients { bufnr = event.buf, name = "gopls" } > 0 then
      vim.lsp.buf.format { bufnr = event.buf, name = "gopls", async = false }
    end
  end,
})

local servers = {
  clangd = {},
  pyright = {},
  rust_analyzer = {},
  ts_ls = {
    typescript = {
      inlayHints = {
        includeInlayParameterNameHints = "literals",
        includeInlayVariableTypeHints = true,
        includeInlayFunctionLikeReturnTypeHints = true,
        includeInlayFunctionParameterTypeHints = true,
        includeInlayEnumMemberValueHints = true,
        -- includeInlayPropertyDeclarationTypeHints = true,
      },
    },
    javascript = {
      inlayHints = {
        -- includeInlayParameterNameHints = "literals",
        includeInlayVariableTypeHints = false,
        includeInlayFunctionLikeReturnTypeHints = false,
        -- includeInlayFunctionParameterTypeHints = true,
      },
    },
  },
  tailwindcss = {
    tailwindCSS = {
      experimental = {
        classRegex = {
          { "cva\\(((?:[^()]|\\([^()]*\\))*)\\)", "[\"'`]([^\"'`]*).*?[\"'`]" },
          { "cx\\(((?:[^()]|\\([^()]*\\))*)\\)",  "(?:'|\"|`)([^']*)(?:'|\"|`)" }
        },
      },
    },
  },
  ruff = {},
  eslint = {},
  -- stylelint_lsp = { filetypes = { "css", "less", "scss", "vue" } },
  -- cssmodules_ls = {},
  -- Show inferred types and parameter names to make Go code easier to follow.
  gopls = {
    gopls = {
      hints = {
        assignVariableTypes = true,
        parameterNames = true,
        rangeVariableTypes = true,
      },
    },
  },
  emmet_language_server = {},
  html = { filetypes = { "html", "twig", "hbs" } },
  cssls = {},
  lua_ls = {
    Lua = {
      diagnostics = { globals = { "vim" } },
      workspace = { checkThirdParty = false },
      telemetry = { enable = false },
    },
  },
  intelephense = {},
  phpactor = {},
  sqlls = {},
  jsonls = {},
}

require("neodev").setup()

local capabilities = vim.lsp.protocol.make_client_capabilities()
capabilities = require("cmp_nvim_lsp").default_capabilities(capabilities)
-- Let file explorers request import updates before renaming or moving files.
capabilities.workspace = { fileOperations = { willRename = true, didRename = true } }

for server_name, settings in pairs(servers) do
  vim.lsp.config(server_name, {
    capabilities = capabilities,
    on_attach = on_attach,
    settings = settings,
    filetypes = settings.filetypes,
  })
end

-- gopls reports canceled inlay hints as errors, which can interrupt a Go save.
vim.lsp.config("gopls", {
  handlers = {
    ["textDocument/inlayHint"] = function(err, ...)
      if err and err.code == 0 and err.message == "getting file for InlayHint: context canceled" then return end
      return vim.lsp.handlers["textDocument/inlayHint"](err, ...)
    end,
  },
})

vim.lsp.config("intelephense", {
  init_options = {
    globalStoragePath = os.getenv('HOME') .. '/.local/share/intelephense',
  },
})

vim.lsp.config("jsonls", {
  capabilities = require('cmp_nvim_lsp').default_capabilities(),
  settings = {
    json = {
      schemas = {
        {
          fileMatch = { "tsconfig.json" },
          url = "http://json.schemastore.org/tsconfig"
        }
      }
    }
  }
})

vim.lsp.config("ts_ls", {
  capabilities = capabilities,
  -- Keep hints visible without clickable links: TypeScript 5.3.3 crashes on destructured parameter types.
  init_options = { preferences = { interactiveInlayHints = false } },
  on_attach = function(client, bufnr)
    on_attach(client, bufnr)
    require("twoslash-queries").attach(client, bufnr)
  end
})

-- NOTE: mason can't install it
vim.lsp.config("sourcekit", {
  capabilities = capabilities,
  on_attach = on_attach,
})
vim.lsp.enable("sourcekit")

-- NOTE: mason throws an error trying to install it
vim.lsp.config("ocamllsp", {
  capabilities = capabilities,
  on_attach = on_attach,
})
vim.lsp.enable("ocamllsp")

require("mason-lspconfig").setup {
  ensure_installed = vim.tbl_keys(servers),
}

local cmp = require("cmp")
local luasnip = require("luasnip")

require("luasnip.loaders.from_vscode").lazy_load {
  paths = { os.getenv("DOTFILES_HOME") .. "/vscode/snippets" }
}

luasnip.config.setup {}

---@diagnostic disable-next-line: missing-fields
cmp.setup {
  snippet = {
    expand = function(args)
      luasnip.lsp_expand(args.body)
    end,
  },
  mapping = cmp.mapping.preset.insert {
    ["<C-n>"] = cmp.mapping.select_next_item(),
    ["<C-p>"] = cmp.mapping.select_prev_item(),
    ["<C-b>"] = cmp.mapping.scroll_docs(-4),
    ["<C-f>"] = cmp.mapping.scroll_docs(4),
    ["<C-e>"] = cmp.mapping.abort(),
    ["<A-i>"] = cmp.mapping.complete(),
    ["<CR>"] = cmp.mapping.confirm {
      behavior = cmp.ConfirmBehavior.Replace,
      select = true,
    },
    ["<Tab>"] = cmp.mapping(function(fallback)
      if cmp.visible() then
        cmp.confirm {
          behavior = cmp.ConfirmBehavior.Replace,
          select = true,
        }
      elseif luasnip.expand_or_locally_jumpable() then
        luasnip.expand_or_jump()
      else
        fallback()
      end
    end, { "i", "s" }),
    ["<S-Tab>"] = cmp.mapping(function(fallback)
      if luasnip.locally_jumpable(-1) then
        luasnip.jump(-1)
      else
        fallback()
      end
    end, { "i", "s" }),
  },
  sources = {
    { name = "nvim_lsp" },
    { name = "nvim_lsp_signature_help" },
    --[[
      Priority is set so that snippets appear above other options.
      Useful for "console.log" to appear above `import log from "node:console"`.
    ]] --
    -- { name = "luasnip", priority = 10 }, -- because of this when you press <c-space> snippets appear first and you need to scroll to see the properties and options, fuck
    { name = "luasnip" },
    { name = "buffer" },
    { name = "path" },
    { name = "emoji" },
  }
}

require("lspsaga").setup {
  ui = {
    foldericon = false,
  },
  symbol_in_winbar = {
    enable = true,
    show_file = true,
    folder_level = 5,
  },
  lightbulb = {
    virtual_text = false,
  },
  outline = {
    auto_preview = false, -- don't display symbol preview in the outline window
  },
  definition = {
    width = 1,
  },
}

-- Keep breadcrumbs text-only and padded after Lspsaga refreshes them.
local format_saga_breadcrumbs = vim.schedule_wrap(function()
  for _, win in ipairs(vim.api.nvim_list_wins()) do
    local bar = vim.wo[win].winbar
    if bar:find("%%#Saga") then
      local text = bar
      for _, kind in pairs(require("lspsaga.lspkind").kind) do
        text = text:gsub(vim.pesc(kind[2]), "")
      end
      if text:sub(1, 2) ~= "  " then text = "  " .. text end
      if text ~= bar then vim.wo[win].winbar = text end
    end
  end
end)

local breadcrumb_group = vim.api.nvim_create_augroup("SagaBreadcrumbPadding", { clear = true })
vim.api.nvim_create_autocmd({ "VimEnter", "BufWinEnter", "LspAttach", "CursorMoved" }, {
  group = breadcrumb_group,
  callback = format_saga_breadcrumbs,
})
vim.api.nvim_create_autocmd("User", {
  group = breadcrumb_group,
  pattern = "SagaSymbolUpdate",
  callback = format_saga_breadcrumbs,
})
vim.api.nvim_create_autocmd("OptionSet", {
  group = breadcrumb_group,
  pattern = "winbar",
  callback = format_saga_breadcrumbs,
})

local null_ls = require("null-ls")

null_ls.setup {
  debug = false,
  sources = {
    -- require("none-ls.diagnostics.flake8"),
    null_ls.builtins.formatting.isort,
    null_ls.builtins.diagnostics.mypy,
    -- null_ls.builtins.formatting.black,
    null_ls.builtins.formatting.sql_formatter.with {
      filetypes = { "sql", "mysql", }
    },
    null_ls.builtins.formatting.prettier,
    null_ls.builtins.diagnostics.phpstan.with {
      method = require("null-ls").methods.DIAGNOSTICS_ON_SAVE,
      to_temp_file = false,
      args = { "analyze", "--error-format", "json", "--no-progress", "$FILENAME" }
    }
  },
  on_attach = function(_, bufnr)
    local desc = "Format current buffer with none-ls"

    vim.api.nvim_buf_create_user_command(bufnr, "Format", function(_)
      vim.lsp.buf.format()
    end, { desc = desc })

    vim.keymap.set("n", "<leader>f", format_buffer, { buffer = bufnr, desc = desc })
    vim.keymap.set("x", "<leader>f", vim.lsp.buf.format, { buffer = bufnr, desc = desc })
  end
}
