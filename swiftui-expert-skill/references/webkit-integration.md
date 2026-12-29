# WebKit Integration in SwiftUI

> `WebView` and `WebPage` require iOS 26, macOS 26, or visionOS 26. They are **unavailable on watchOS and tvOS**. A few members require the 27 releases and are noted inline. Both types are `@MainActor`. A `WebPage` can drive only one `WebView` at a time.

## Contents

- [WebView](#webview)
- [WebPage](#webpage)
- [Configuration and Data Stores](#configuration-and-data-stores)
- [Loading Content](#loading-content)
- [Observing Navigation](#observing-navigation)
- [Deciding Navigation Policy](#deciding-navigation-policy)
- [Calling JavaScript](#calling-javascript)
- [Find Navigator](#find-navigator)
- [View Modifiers](#view-modifiers)
- [Exporting Page Content](#exporting-page-content)
- [Custom URL Schemes](#custom-url-schemes)

---

## WebView

`WebView` has two initializers: one for a bare URL, and one backed by a `WebPage`.

```swift
import SwiftUI
import WebKit

WebView(url: URL(string: "https://www.swift.org"))
```

`WebView(url:)` is sufficient for read-only display, and the view reloads when the URL changes. Use the `WebPage` initializer when you need the page title, loading state, back-forward list, JavaScript, or navigation policy.

## WebPage

`WebPage` is an observable `@MainActor` class that owns the web content. Because it is observable, reading its properties in a `body` updates the view automatically.

```swift
struct BrowserView: View {
    @State private var page = WebPage()

    var body: some View {
        NavigationStack {
            WebView(page)
                .navigationTitle(page.title)
        }
        .onAppear {
            page.load(URL(string: "https://www.apple.com"))
        }
    }
}
```

Observable properties include `url`, `title` (a non-optional `String`), `isLoading`, `estimatedProgress`, `backForwardList`, `serverTrust`, and `customUserAgent`. Note that `title` is not optional, so do not write `if let title = page.title`.

```swift
ProgressView(value: page.estimatedProgress)
    .opacity(page.isLoading ? 1 : 0)
```

## Configuration and Data Stores

`WebPage.Configuration` is a value type applied at initialization. Changing it afterwards has no effect on an existing page.

```swift
var configuration = WebPage.Configuration()
configuration.loadsSubresources = true
configuration.defaultNavigationPreferences.allowsContentJavaScript = true
configuration.websiteDataStore = .nonPersistent()

let page = WebPage(configuration: configuration)
```

`websiteDataStore` is a `WKWebsiteDataStore`. Use `.default()` to share cookies and caches with other pages in the app. Use `.nonPersistent()` for private browsing where no data survives the session. `defaultNavigationPreferences` supplies the baseline `NavigationPreferences` (JavaScript, `ContentMode`) for every navigation. A `NavigationDeciding` type can override it per navigation.

Set `page.customUserAgent` on the page itself, not on the configuration.

## Loading Content

Every `load` overload returns an `AsyncSequence` of `WebPage.NavigationEvent` values, so you can iterate it to follow that navigation. The result is discardable, so ignore it when you do not need it. If the `Task` that iterates the sequence is canceled, the page stops loading.

```swift
page.load(URLRequest(url: url))
page.load(html: "<h1>Hello</h1>", baseURL: URL(string: "https://example.com")!)
page.load(data, mimeType: "text/html", characterEncoding: .utf8, baseURL: baseURL)
page.load(simulatedRequest: request, responseHTML: html)
page.reload(fromOrigin: false)
page.stopLoading()
```

`baseURL` resolves relative links. For `load(html:baseURL:)`, it defaults to `about:blank`. Back-forward navigation loads an item from the list:

```swift
if let backItem = page.backForwardList.backItem {
    page.load(backItem)
}
```

## Observing Navigation

`page.navigations` is an `AsyncSequence` of `NavigationEvent` covering all navigations. The per-call sequence returned by `load` covers only that single call. Cases are `.startedProvisionalNavigation`, `.receivedServerRedirect`, `.committed`, and `.finished`. Failures throw `WebPage.NavigationError` values (`.failedProvisionalNavigation`, `.pageClosed`, `.webContentProcessTerminated`, `.invalidURL`).

```swift
.task {
    do {
        for try await event in page.navigations {
            if event == .finished { await indexPage() }
        }
    } catch {
        // handle NavigationError
    }
}
```

A thrown error ends the `navigations` sequence. To continue observing after a failure, read `page.navigations` again and start a new loop.

For simple loading indicators, prefer the observable `page.isLoading` and `page.estimatedProgress` properties over the event stream.

## Deciding Navigation Policy

Conform a type to `WebPage.NavigationDeciding` and pass it to the initializer. Every requirement has a default implementation, so implement only what you need.

```swift
struct LinkPolicy: WebPage.NavigationDeciding {
    func decidePolicy(
        for action: WebPage.NavigationAction,
        preferences: inout WebPage.NavigationPreferences
    ) async -> WKNavigationActionPolicy {
        guard action.request.url?.host() != "blocked.example.com" else { return .cancel }
        preferences.allowsContentJavaScript = true
        return .allow
    }

    func decidePolicy(
        for response: WebPage.NavigationResponse
    ) async -> WKNavigationResponsePolicy {
        (response.response as? HTTPURLResponse)?.statusCode == 200 ? .allow : .cancel
    }
}

let page = WebPage(navigationDecider: LinkPolicy())
```

`decideAuthenticationChallengeDisposition(for:)` handles `URLAuthenticationChallenge`. `willSubmit(formInfo:)` (iOS, macOS, and visionOS 27+) runs before a form submits. It can read the values, but it cannot change or stop the submission, which waits for the method to return. On visionOS 27, `WebPage.ImmersiveEnvironment` represents an immersive environment that a website provides. `allowsImmersiveEnvironments` on the configuration controls that feature. A separate `dialogPresenter:` parameter takes a `WebPage.DialogPresenting` type for JavaScript alerts, confirms, and prompts.

## Calling JavaScript

```swift
let result = try await page.callJavaScript(
    """
    const meta = document.querySelector('meta[name="description"]');
    return meta ? meta.getAttribute('content') : '';
    """
)
let description = result as? String
```

`callJavaScript(_:arguments:in:contentWorld:)` takes a **function body**, so use `return` to produce a value. `arguments` is a `[String: Any]` dictionary whose keys become in-scope variables. Pass values through `arguments` instead of interpolating strings. `in:` targets a `WebPage.FrameInfo`. `contentWorld:` takes a `WKContentWorld` (`.page`, `.defaultClient`, or a custom world) to isolate script globals from the page globals. A body with no `return` gives `nil`, while an explicit JavaScript `null` gives `NSNull`.

## Find Navigator

`WebView` participates in the standard SwiftUI find navigator:

```swift
WebView(page)
    .findNavigator(isPresented: $isSearching)
```

## View Modifiers

Apply these modifiers to `WebView`:

| Modifier | Purpose |
|---|---|
| `webViewBackForwardNavigationGestures(_:)` | `.automatic` / `.enabled` / `.disabled` swipe navigation |
| `webViewMagnificationGestures(_:)` | Pinch-to-zoom behavior |
| `webViewLinkPreviews(_:)` | Long-press / force-touch link previews |
| `webViewTextSelection(_:)` | Takes a `TextSelectability`, such as `.enabled` |
| `webViewElementFullscreenBehavior(_:)` | Allows HTML element fullscreen |
| `webViewContentBackground(_:)` | Takes a `Visibility`; hide it to show a custom background behind the page |
| `webViewContextMenu(menu:)` | macOS only; builds a menu from `WebView.ActivatedElementInfo` (its `linkURL`) |
| `webViewScrollPosition(_:)` | Binds a `ScrollPosition` |
| `webViewOnScrollGeometryChange(for:of:action:)` | Observes `ScrollGeometry` changes |
| `webViewScrollInputBehavior(_:for:)` | Enables or disables a `ScrollInputKind` |

On macOS:

```swift
WebView(page)
    .webViewContentBackground(.hidden)
    .background(.regularMaterial)
    .webViewContextMenu { element in
        if let url = element.linkURL {
            ShareLink(item: url)
        }
    }
```

## Exporting Page Content

`WebPage` conforms to `Transferable`, so users can drag or share it directly. For explicit exports, call `exported(as:)` with a `WebPage.ExportedContentConfiguration`:

```swift
let pdf = try await page.exported(as: .pdf(region: .contents))
let png = try await page.exported(as: .image(region: .rect(bounds), snapshotWidth: 1024))
```

`Region` is either `.contents` or `.rect(_:)`. Both factories accept `allowTransparentBackground` and return `Data`.

Without a configuration, pass a content type to the `Transferable` method of the same name. This also supports web archives:

```swift
let pdf = try await page.exported(as: .pdf)
let archive = try await page.exported(as: .webArchive)
```

Wait for the navigation to finish before you export.

## Custom URL Schemes

`URLSchemeHandler` replies with an `AsyncSequence` of `URLSchemeTaskResult` values: first a `.response`, then one or more `.data` elements. Register handlers in the `urlSchemeHandlers` dictionary on the configuration, keyed by `URLScheme`.

```swift
struct AssetSchemeHandler: URLSchemeHandler {
    func reply(for request: URLRequest) -> AsyncThrowingStream<URLSchemeTaskResult, any Error> {
        AsyncThrowingStream { continuation in
            guard let url = request.url else {
                continuation.finish(throwing: URLError(.badURL))
                return
            }
            let html = "<h1>\(url.path())</h1>"
            continuation.yield(.response(URLResponse(
                url: url,
                mimeType: "text/html",
                expectedContentLength: -1,
                textEncodingName: "utf-8"
            )))
            continuation.yield(.data(Data(html.utf8)))
            continuation.finish()
        }
    }
}

var configuration = WebPage.Configuration()
if let scheme = URLScheme("myapp") {
    configuration.urlSchemeHandlers[scheme] = AssetSchemeHandler()
}
let page = WebPage(configuration: configuration)
```

`URLScheme(_:)` is failable: it returns `nil` for an invalid scheme or one that WebKit already handles, such as `https`. When WebKit no longer needs the resource, it cancels the task that iterates the sequence. Honor `Task` cancellation inside the handler rather than implementing a separate stop callback.
