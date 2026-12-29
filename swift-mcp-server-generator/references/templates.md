# Swift MCP Server Templates

This reference provides complete file templates for the `swift-mcp-server-generator` skill. Copy the section you need, and rename `MyMCPServer` and `my-mcp-server`. The templates use MCP Swift SDK 1.x (`modelcontextprotocol/swift-sdk`). SDK 1.x requires Swift 6.2.3 or later on macOS 15 or later, or on Linux.

## Contents

- [Package.swift Template](#packageswift-template)
- [main.swift Template](#mainswift-template)
- [Server.swift Template](#serverswift-template)
- [ToolDefinitions.swift Template](#tooldefinitionsswift-template)
- [ToolHandlers.swift Template](#toolhandlersswift-template)
- [ResourceDefinitions.swift Template](#resourcedefinitionsswift-template)
- [ResourceHandlers.swift Template](#resourcehandlersswift-template)
- [PromptDefinitions.swift Template](#promptdefinitionsswift-template)
- [PromptHandlers.swift Template](#prompthandlersswift-template)
- [ServerTests.swift Template](#servertestsswift-template)
- [README.md Template](#readmemd-template)

## Package.swift Template

```swift
// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "MyMCPServer",
    platforms: [.macOS(.v15)],
    dependencies: [
        .package(url: "https://github.com/modelcontextprotocol/swift-sdk.git", from: "1.0.0"),
        .package(url: "https://github.com/apple/swift-log.git", from: "1.5.0"),
        .package(url: "https://github.com/swift-server/swift-service-lifecycle.git", from: "2.3.0"),
    ],
    targets: [
        .executableTarget(
            name: "MyMCPServer",
            dependencies: [
                .product(name: "MCP", package: "swift-sdk"),
                .product(name: "Logging", package: "swift-log"),
                .product(name: "ServiceLifecycle", package: "swift-service-lifecycle"),
            ]
        ),
        .testTarget(
            name: "MyMCPServerTests",
            dependencies: [
                "MyMCPServer",
                .product(name: "MCP", package: "swift-sdk"),
            ]
        ),
    ]
)
```

## main.swift Template

The `addTool` method and the other `add...` methods form the high-level API of SDK 1.x. SDK 1.x removed the `withMethodHandler` method from SDK 0.x. Use `setHandler(for:_:)` for low-level handling.

```swift
import Foundation
import Logging
import MCP
import ServiceLifecycle

struct MCPService: Service {
    let server: Server

    func run() async throws {
        try await server.start(transport: StdioTransport())
        try await withTaskCancellationOrGracefulShutdownHandler {
            // Returns when the client closes the connection or `stop()` was called.
            try await server.waitUntilFinished()
        } onCancelOrGracefulShutdown: {
            Task { await server.stop() }
        }
    }
}

// stdout carries the protocol, so every log line goes to stderr.
let logLevel = ProcessInfo.processInfo.environment["LOG_LEVEL"].flatMap { Logger.Level($0) } ?? .info
LoggingSystem.bootstrap { label in
    var handler = StreamLogHandler.standardError(label: label)
    handler.logLevel = logLevel
    return handler
}

let service = ServiceGroupConfiguration.ServiceConfiguration(
    service: MCPService(server: try await makeServer()),
    // A client that disconnects is a normal end, not a failure.
    successTerminationBehavior: .gracefullyShutdownGroup
)
let serviceGroup = ServiceGroup(
    configuration: ServiceGroupConfiguration(
        services: [service],
        gracefulShutdownSignals: [.sigterm, .sigint],
        logger: Logger(label: "com.example.mcp-server")
    )
)
try await serviceGroup.run()
```

## Server.swift Template

```swift
import MCP

/// Builds the server with every tool, resource and prompt registered.
///
/// Leave `capabilities` out: the SDK derives them from what is registered.
func makeServer() async throws -> Server {
    let server = Server(name: "my-mcp-server", version: "1.0.0")
    await registerTools(on: server)
    try await registerResources(on: server)
    await registerPrompts(on: server)
    return server
}
```

## ToolDefinitions.swift Template

```swift
import MCP

let greetTool = Tool(
    name: "greet",
    description: "Generate a greeting message",
    inputSchema: [
        "type": "object",
        "properties": [
            "name": ["type": "string", "description": "Name to greet"]
        ],
        "required": ["name"],
    ]
)

let calculateTool = Tool(
    name: "calculate",
    description: "Add, subtract, multiply or divide two numbers",
    inputSchema: [
        "type": "object",
        "properties": [
            "operation": [
                "type": "string",
                "enum": ["add", "subtract", "multiply", "divide"],
                "description": "Operation to perform",
            ],
            "a": ["type": "number", "description": "First operand"],
            "b": ["type": "number", "description": "Second operand"],
        ],
        "required": ["operation", "a", "b"],
    ]
)
```

## ToolHandlers.swift Template

```swift
import MCP

struct GreetArguments: Decodable, Sendable {
    let name: String
}

struct CalculateArguments: Decodable, Sendable {
    enum Operation: String, Decodable, Sendable {
        case add, subtract, multiply, divide
    }

    let operation: Operation
    let a: Double
    let b: Double
}

/// Arguments that do not decode become an `isError` result, so the model can correct its call.
func registerTools(on server: Server) async {
    await server.addTool(greetTool, arguments: GreetArguments.self) { arguments, _ in
        .text("Hello, \(arguments.name)! Welcome to MCP.")
    }
    await server.addTool(calculateTool, arguments: CalculateArguments.self) { arguments, _ in
        calculate(arguments)
    }
}

func calculate(_ arguments: CalculateArguments) -> CallTool.Result {
    let (a, b) = (arguments.a, arguments.b)
    switch arguments.operation {
    case .add: return .text("\(a + b)")
    case .subtract: return .text("\(a - b)")
    case .multiply: return .text("\(a * b)")
    case .divide:
        // The tool ran and failed: return an error result. Throw `MCPError` for a wrong request.
        guard b != 0 else { return .error("Division by zero") }
        return .text("\(a / b)")
    }
}
```

## ResourceDefinitions.swift Template

```swift
import MCP

let configResource = Resource(
    name: "Configuration",
    uri: "resource://config",
    description: "Server configuration",
    mimeType: "application/json"
)

let noteTemplate = Resource.Template(
    uriTemplate: "note://{id}",
    name: "Note",
    description: "A note by its id",
    mimeType: "text/plain"
)
```

## ResourceHandlers.swift Template

```swift
import MCP

/// Shared mutable state lives in an actor.
actor NoteStore {
    private var notes = ["welcome": "Notes added at runtime show up here."]

    func note(id: String) -> String? { notes[id] }
    func save(_ text: String, id: String) { notes[id] = text }
}

func registerResources(on server: Server, notes: NoteStore = NoteStore()) async throws {
    await server.addResource(configResource) { _ in
        [
            .text(
                #"{"serverName": "my-mcp-server", "version": "1.0.0"}"#,
                uri: configResource.uri,
                mimeType: "application/json")
        ]
    }

    try await server.addResourceTemplate(noteTemplate) { uri, variables, _ in
        // Template variables come from the client. Before you use one in a file path, resolve
        // the path and check that it stays inside the folder you serve.
        guard let id = variables["id"], let text = await notes.note(id: id) else {
            throw MCPError.resourceNotFound(uri: uri)
        }
        return [.text(text, uri: uri, mimeType: "text/plain")]
    }
}
```

## PromptDefinitions.swift Template

```swift
import MCP

let codeReviewPrompt = Prompt(
    name: "code-review",
    description: "Ask for a code review",
    arguments: [
        Prompt.Argument(name: "language", description: "Programming language", isRequired: true),
        Prompt.Argument(name: "focus", description: "What to look at first"),
    ]
)
```

## PromptHandlers.swift Template

```swift
import MCP

/// The SDK rejects a call without the required arguments before the handler runs.
func registerPrompts(on server: Server) async {
    await server.addPrompt(codeReviewPrompt) { arguments, _ in
        let language = arguments["language"] ?? ""
        let focus = arguments["focus"] ?? "correctness"
        return GetPrompt.Result(
            messages: [
                .user("Review this \(language) code. Focus on \(focus)."),
                .assistant("Paste the code and I will review it."),
            ],
            description: "Code review for \(language)")
    }
}
```

## ServerTests.swift Template

The tests connect a client to the server in the same process. This setup tests the schemas, argument decoding, and handlers together.

```swift
import MCP
import Testing

@testable import MyMCPServer

/// Runs `body` with a client connected to a fresh server in the same process.
/// A `Server` accepts one client only, so each test makes its own.
private func withClient(_ body: (Client) async throws -> Void) async throws {
    let server = try await makeServer()
    let (clientTransport, serverTransport) = InMemoryTransport.makePair()
    // Start the server first: messages sent before it is connected are dropped.
    try await server.start(transport: serverTransport)
    let client = Client(name: "test-client", version: "1.0.0")
    try await client.connect(transport: clientTransport)
    try await body(client)
    await client.disconnect()
    await server.stop()
}

@Test func greets() async throws {
    try await withClient { client in
        let result = try await client.callTool(name: "greet", arguments: ["name": "Swift"])
        #expect(!result.isError)
        #expect(result.content == [.text("Hello, Swift! Welcome to MCP.")])
    }
}

@Test(arguments: [("add", "7.0"), ("subtract", "3.0"), ("multiply", "10.0"), ("divide", "2.5")])
func calculates(operation: String, expected: String) async throws {
    try await withClient { client in
        let result = try await client.callTool(
            name: "calculate", arguments: ["operation": .string(operation), "a": 5, "b": 2])
        #expect(result.content == [.text(expected)])
    }
}

@Test func divisionByZeroIsAnErrorResult() {
    #expect(calculate(CalculateArguments(operation: .divide, a: 1, b: 0)).isError)
}

@Test func wrongArgumentsAreAnErrorResult() async throws {
    try await withClient { client in
        let result = try await client.callTool(name: "calculate", arguments: ["operation": "modulo"])
        #expect(result.isError)
    }
}

@Test func readsResources() async throws {
    try await withClient { client in
        let config = try await client.readResource(uri: "resource://config")
        #expect(config.contents.count == 1)
        await #expect(throws: MCPError.self) {
            try await client.readResource(uri: "note://missing")
        }
    }
}

@Test func promptNeedsItsRequiredArgument() async throws {
    try await withClient { client in
        let prompt = try await client.getPrompt(name: "code-review", arguments: ["language": "Swift"])
        #expect(prompt.messages.count == 2)
        await #expect(throws: MCPError.self) {
            try await client.getPrompt(name: "code-review", arguments: [:])
        }
    }
}
```

## README.md Template

````markdown
# MyMCPServer

A Model Context Protocol server built with Swift.

## Features

- Tools: greet, calculate
- Resources: configuration, notes by id
- Prompts: code-review
- Graceful shutdown with ServiceLifecycle
- Structured logging with swift-log, on stderr

## Requirements

- Swift 6.2.3 or later (Xcode 26.2 or later)
- macOS 15 or later, or Linux

## Build and run

```sh
swift build -c release
swift run                    # speaks MCP on stdin and stdout
LOG_LEVEL=debug swift run    # more detail on stderr
swift test
```

## Project structure

- `Sources/MyMCPServer/main.swift` - Entry point with ServiceLifecycle
- `Sources/MyMCPServer/Server.swift` - Registers tools, resources and prompts
- `Sources/MyMCPServer/Tools/` - Tool definitions and handlers
- `Sources/MyMCPServer/Resources/` - Resource definitions and handlers
- `Sources/MyMCPServer/Prompts/` - Prompt definitions and handlers
- `Tests/` - Tests through an in-memory client

## Dependencies

- [MCP Swift SDK](https://github.com/modelcontextprotocol/swift-sdk) - MCP protocol implementation
- [swift-log](https://github.com/apple/swift-log) - Structured logging
- [swift-service-lifecycle](https://github.com/swift-server/swift-service-lifecycle) - Graceful shutdown

## License

MIT
````
