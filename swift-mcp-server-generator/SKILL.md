---
name: swift-mcp-server-generator
description: >-
  Generate a complete Model Context Protocol server project in Swift using the official MCP
  Swift SDK package. Use when asked to create, scaffold or start an MCP server in Swift, or to
  expose a Swift library or app to AI agents as MCP tools.
---

# Swift MCP Server Generator

Generate a complete, production-ready MCP server in Swift using the official Swift SDK package.

The templates use SDK 1.x (released December 2026), which needs Swift 6.2.3 or later and macOS 15 or later, or Linux. SDK 0.x had different handler names, so do not mix samples from older sources: check `Package.resolved` before you edit an existing server, and read the SDK's `docs/migration.md` to move it to 1.x.

## Generation checklist

When asked to create a Swift MCP server, work through this list and tick each item as it is done:

- [ ] Ask for the project name and a one-line description
- [ ] Generate every file in the structure below from [`references/templates.md`](references/templates.md), renaming `MyMCPServer` throughout (drop the `Resources/` or `Prompts/` group only if the user says the server does not need it)
- [ ] Shared state lives in actors; async/await throughout, no completion handlers
- [ ] swift-log logging and ServiceLifecycle graceful shutdown wired in `main.swift`; nothing prints to stdout, which carries the protocol
- [ ] A tool that ran and failed returns `.error("...")`, so the model can correct its call; a wrong request throws `MCPError`
- [ ] Tool arguments decode into a `Decodable` struct that matches the tool's `inputSchema`
- [ ] `capabilities` left out of `Server(...)`: the SDK derives them from what is registered
- [ ] Public APIs carry doc comments; Swift naming conventions (camelCase / PascalCase)
- [ ] A test per tool, resource and prompt in `ServerTests.swift`, through the in-memory client
- [ ] `swift build` and `swift test` run clean before handing over; report their output
- [ ] The safety points below hold for every tool that was added

If the user wants something the templates do not cover, adapt the closest template rather than inventing a different project shape.

## Safety

An MCP server runs with the user's permissions, and its caller is a model that may have read hostile text. Build it for that:

- **Arguments are untrusted.** Check them in the handler. Resolve a file path and make sure it stays inside the folder you serve. Never put an argument into a shell command string: use `Process` with an argument list, or no shell at all.
- **Read-only first.** A tool that writes, deletes, sends or spends needs the user's request for that tool, a description that says so, and `annotations` that mark it as destructive.
- **No secrets in the project.** Read them from the environment or the Keychain. Do not log them or return them in a result.
- **Dependencies:** the three packages in the template, from the addresses given there. Ask before adding another, and commit `Package.resolved`.
- **Installing is the user's step.** Stay inside the project folder. Ask before copying the binary to `/usr/local/bin` or registering the server with an agent, because it then starts by itself.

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

## Connecting it to an agent

Show these to the user, or run them after their yes.

Claude Code: `claude mcp add my-mcp-server -- /path/to/MyMCPServer`. Codex: `codex mcp add my-mcp-server -- /path/to/MyMCPServer`.

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "my-mcp-server": {
      "command": "/path/to/MyMCPServer"
    }
  }
}
```
