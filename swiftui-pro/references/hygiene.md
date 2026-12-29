# Hygiene

- Never commit secrets such as API keys to the repository.
- Include code comments and documentation comments where the logic is not self-evident.
- Write unit tests for core application logic; use UI tests only where unit tests are not possible.
- Never use `@AppStorage` to store usernames, passwords, or other sensitive data; use the keychain instead.
- If SwiftLint is configured, ensure it returns zero warnings and zero errors.
- Report any missing launch-screen declaration. Check for `UILaunchScreen` in `Info.plist`, `INFOPLIST_KEY_UILaunchScreen_Generation`, or an existing launch-screen storyboard configuration. App Store Connect rejects iOS 27 SDK builds without a launch screen. Leave project-setting changes to the developer rather than fixing them automatically.
- Report any app still using the `UIApplicationDelegate` window life cycle. Apps built with the iOS 27 SDK must adopt the scene-based life cycle or they fail to launch. Apps starting from a SwiftUI `App` with a `WindowGroup` or other scene already comply. Check UIKit apps hosting SwiftUI views for `UIApplicationSceneManifest` in `Info.plist` or `application(_:configurationForConnecting:options:)`.
- Flag `UIRequiresFullScreen` in `Info.plist`. With the iOS 27 SDK, it no longer prevents resizing. Each size change now arrives in one step, so code relying on it must adapt, including during iPhone Duo folds. Do not delete it or add `UIRequiresFullScreenIgnoredStartingWithVersion` without a request, because either change alters app behavior.
- If Xcode MCP is configured, prefer its tools over generic alternatives. For example, `RenderPreview` captures images of rendered SwiftUI previews for inspection, and `DocumentationSearch` searches Apple's documentation for current usage.
