---
name: swift-mcp-server-generator
description: >-
  Generates a complete Model Context Protocol server project in Swift with the official MCP Swift
  SDK package. Use when a user asks to create, scaffold, or start an MCP server in Swift, or to
  expose a Swift library or app to AI agents as MCP tools.
---

# Swift MCP Server Generator

Generate a complete, production-ready MCP server in Swift with the official Swift SDK package.

The templates use SDK 1.x (released December 2026). SDK 1.x requires Swift 6.2.3 or later on macOS 15 or later, or on Linux. SDK 0.x used different handler names, so do not mix samples from older sources. Before you edit an existing server, check `Package.resolved`. Read `docs/migration.md` in the SDK to migrate a server to 1.x.

## Generation checklist

When a user asks you to create a Swift MCP server, complete each item in this checklist:

- [ ] Ask the user for the project name and a one-line description.
- [ ] Generate every file in the project structure from [`references/templates.md`](references/templates.md), and rename `MyMCPServer` throughout.
  (Omit the `Resources/` or `Prompts/` group only if the user states the server does not need it.)
- [ ] Keep shared state in actors, and use `async`/`await` without completion handlers.
- [ ] Configure `swift-log` logging and `ServiceLifecycle` graceful shutdown in `main.swift`, and do not print to stdout.
- [ ] Return `.error("...")` when a tool fails so the model can correct its call. Throw `MCPError` for an invalid request.
- [ ] Decode tool arguments into a `Decodable` struct that matches the `inputSchema` of the tool.
- [ ] Omit `capabilities` from `Server(...)` because the SDK derives them from registered handlers.
- [ ] Add doc comments to public APIs, and follow Swift naming conventions (`camelCase` and `PascalCase`).
- [ ] Write one test per tool, resource, and prompt in `ServerTests.swift` using the in-memory client.
- [ ] Run `swift build` and `swift test` cleanly before handoff, and report their output.
- [ ] Verify that every added tool satisfies all safety rules below.

If the user requests a feature outside the templates, adapt the closest template instead of inventing a new project layout.

## Safety

An MCP server runs with the permissions of the user, and the caller is a model that can process untrusted text. Follow these rules:

- **Validate all arguments.** Check arguments in the handler. Resolve each file path and verify that it stays inside the served folder. Never pass an argument into a shell command string; use `Process` with an argument list, or avoid a shell.
- **Use read-only tools by default.** A tool that writes, deletes, sends, or spends requires an explicit user request. Give it a clear description and destructive `annotations`.
- **Keep secrets out of the project.** Read secrets from the environment or the Keychain. Do not log secrets or return them in a result.
- **Restrict dependencies.** Use only the three packages in the template from their listed URLs. Ask the user before you add another dependency, and commit `Package.resolved`.
- **Leave installation to the user.** Stay inside the project folder. Ask the user before you copy the binary to `/usr/local/bin` or register the server with an agent. Registration starts the server automatically.

## Project structure

Generate the complete project with this layout:

```
my-mcp-server/
├── Package.swift
├── Sources/
│   └── MyMCPServer/
│       ├── main.swift
│       ├── Server.swift
│       ├── Tools/
│       │   ├── ToolDefinitions.swift
│       │   └── ToolHandlers.swift
│       ├── Resources/
│       │   ├── ResourceDefinitions.swift
│       │   └── ResourceHandlers.swift
│       └── Prompts/
│           ├── PromptDefinitions.swift
│           └── PromptHandlers.swift
├── Tests/
│   └── MyMCPServerTests/
│       └── ServerTests.swift
└── README.md
```

## Templates

Each file has a complete template in [`references/templates.md`](references/templates.md). Read only the sections you need:

| File | Section in `references/templates.md` |
|---|---|
| `Package.swift` | Package.swift Template |
| `Sources/MyMCPServer/main.swift` | main.swift Template |
| `Sources/MyMCPServer/Server.swift` | Server.swift Template |
| `Sources/MyMCPServer/Tools/ToolDefinitions.swift` | ToolDefinitions.swift Template |
| `Sources/MyMCPServer/Tools/ToolHandlers.swift` | ToolHandlers.swift Template |
| `Sources/MyMCPServer/Resources/ResourceDefinitions.swift` | ResourceDefinitions.swift Template |
| `Sources/MyMCPServer/Resources/ResourceHandlers.swift` | ResourceHandlers.swift Template |
| `Sources/MyMCPServer/Prompts/PromptDefinitions.swift` | PromptDefinitions.swift Template |
| `Sources/MyMCPServer/Prompts/PromptHandlers.swift` | PromptHandlers.swift Template |
| `Tests/MyMCPServerTests/ServerTests.swift` | ServerTests.swift Template |
| `README.md` | README.md Template |

## Build and Run

```sh
# Build
swift build

# Run
swift run

# Test
swift test

# Release build
swift build -c release

# Install (ask first: this writes outside the project)
swift build -c release
cp .build/release/MyMCPServer /usr/local/bin/
```

## Connect to an Agent

Show these commands to the user, or run them after the user approves.

For Claude Code, run: `claude mcp add my-mcp-server -- /path/to/MyMCPServer`.
For Codex, run: `codex mcp add my-mcp-server -- /path/to/MyMCPServer`.

### Claude Desktop

Add this entry to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "my-mcp-server": {
      "command": "/path/to/MyMCPServer"
    }
  }
}
```
