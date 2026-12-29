# SwiftUI iOS Version Compatibility

## Contents

- [iOS 17 vs iOS 16 API Differences](#ios-17-vs-ios-16-api-differences)
- [iOS 26 and iOS 27](#ios-26-and-ios-27)
- [Conditional Compilation](#conditional-compilation)
- [Minimum Deployment Targets by Feature](#minimum-deployment-targets-by-feature)

## iOS 17 vs iOS 16 API Differences

### View Modifiers

#### onChange

```swift
// iOS 17+ (dual parameter)
.onChange(of: value) { oldValue, newValue in
    // Can compare old and new
}

// iOS 16 (single parameter)
.onChange(of: value) { newValue in
    // Only new value available
}
```

#### sensoryFeedback (iOS 17+)

```swift
// iOS 17+
.sensoryFeedback(.impact, trigger: triggerValue)

// iOS 16 fallback
UIImpactFeedbackGenerator(style: .medium).impactOccurred()
```

### Views

#### ContentUnavailableView (iOS 17+)

```swift
// iOS 17+
ContentUnavailableView(
    "No Results",
    systemImage: "magnifyingglass",
    description: Text("Try a different search")
)

// iOS 16 fallback
VStack(spacing: 16) {
    Image(systemName: "magnifyingglass")
        .font(.system(size: 48))
        .foregroundStyle(.secondary)
    Text("No Results")
        .font(.title2.bold())
    Text("Try a different search")
        .font(.subheadline)
        .foregroundStyle(.secondary)
}
.frame(maxWidth: .infinity, maxHeight: .infinity)
```

#### Inspector (iOS 17+)

```swift
// iOS 17+
.inspector(isPresented: $showInspector) {
    InspectorContent()
}

// iOS 16 fallback: Use sheet or sidebar
.sheet(isPresented: $showInspector) {
    InspectorContent()
}
```

### Observation

#### @Observable Macro (iOS 17+)

```swift
// iOS 17+ with @Observable
@Observable
class ViewModel {
    var count = 0
}

struct ContentView: View {
    @State private var viewModel = ViewModel()
    var body: some View {
        Text("\(viewModel.count)")
    }
}

// iOS 16 with ObservableObject
class ViewModel: ObservableObject {
    @Published var count = 0
}

struct ContentView: View {
    @StateObject private var viewModel = ViewModel()
    var body: some View {
        Text("\(viewModel.count)")
    }
}
```

### Audio

#### AVAudioApplication (iOS 17+)

```swift
// iOS 17+
let permission = AVAudioApplication.shared.recordPermission
AVAudioApplication.requestRecordPermission { granted in }

// iOS 16
let permission = AVAudioSession.sharedInstance().recordPermission
AVAudioSession.sharedInstance().requestRecordPermission { granted in }
```

### Animations

#### Symbol Effects (iOS 17+)

```swift
// iOS 17+
Image(systemName: "heart.fill")
    .symbolEffect(.bounce, value: isFavorite)

// iOS 16 fallback
Image(systemName: "heart.fill")
    .scaleEffect(isFavorite ? 1.2 : 1.0)
    .animation(.spring(), value: isFavorite)
```

### Data

#### SwiftData (iOS 17+)

```swift
// iOS 17+ with SwiftData
@Model
class Item {
    var name: String
    var timestamp: Date
}

// iOS 16: Use CoreData or third-party (Realm)
// CoreData: NSManagedObject subclass
// Realm: Object subclass with @Persisted properties
```

## iOS 26 and iOS 27

### What changes with the SDK, not with the deployment target

These behaviors apply when you build the app with Xcode 27, regardless of the minimum iOS deployment target:

- `@State` is a macro. SwiftUI initializes a class default value once, even on iOS 17. You cannot assign a property that has a default value inside `init`.
- Apple deprecates `PreviewProvider`, `FileDocument`, and `ReferenceFileDocument` in favor of `#Preview` and `Document` or `ReadableDocument` (iOS 27).
- Standard bars, sheets, and controls use Liquid Glass on iOS 26 and later. The iOS 27 SDK ignores the `UIDesignRequiresCompatibility` key that previously disabled Liquid Glass.

### What needs an availability check

```swift
extension View {
    @ViewBuilder
    func glassCard() -> some View {
        if #available(iOS 26, *) {
            glassEffect(.regular, in: .rect(cornerRadius: 16))
        } else {
            background(.regularMaterial, in: .rect(cornerRadius: 16))
        }
    }
}
```

For rules on how to use these APIs, see the `swiftui-expert-skill` and `swiftui-pro` skills.

## Conditional Compilation

Use `#available` for features that must call iOS 17 APIs when available:

```swift
if #available(iOS 17.0, *) {
    ContentUnavailableView("Title", systemImage: "icon")
} else {
    LegacyEmptyView()
}
```

Use `#available` inside a `ViewBuilder` extension for view modifiers:

```swift
extension View {
    @ViewBuilder
    func onChangeCompat<V: Equatable>(of value: V, perform: @escaping (V) -> Void) -> some View {
        if #available(iOS 17.0, *) {
            self.onChange(of: value) { _, newValue in
                perform(newValue)
            }
        } else {
            self.onChange(of: value, perform: perform)
        }
    }
}
```

## Minimum Deployment Targets by Feature

| Feature | Minimum iOS |
|---------|-------------|
| SwiftUI basics | 13.0 |
| @StateObject | 14.0 |
| AsyncImage | 15.0 |
| .searchable | 15.0 |
| NavigationStack | 16.0 |
| .navigationDestination | 16.0 |
| @Observable | 17.0 |
| ContentUnavailableView | 17.0 |
| SwiftData | 17.0 |
| .onChange (dual param) | 17.0 |
| `Tab` in TabView, `sidebarAdaptable` | 18.0 |
| glassEffect, GlassEffectContainer, tabBarMinimizeBehavior, WebView | 26.0 |
| ToolbarOverflowMenu, reorderable(), dragContainer | 27.0 |
| onHingeChange (iPhone Duo) | 27.1 |
