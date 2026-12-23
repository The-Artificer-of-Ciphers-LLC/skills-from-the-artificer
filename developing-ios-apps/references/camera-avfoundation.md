# Camera / AVFoundation Reference

## Contents

- [Camera Preview Implementation](#camera-preview-implementation)
- [Common Issues and Solutions](#common-issues-and-solutions)
- [Debugging with Console.app](#debugging-with-consoleapp)
- [Camera + Audio Conflict](#camera--audio-conflict)

## Camera Preview Implementation

### Complete Working Example

Needs iOS 17 and compiles in the Swift 6 language mode. It has the shape of Apple's AVCam sample: an actor owns the session, and a main-actor model tells the UI what happened. A `@MainActor` class that starts the session from `DispatchQueue.global()` does not compile in Swift 6 mode, because `AVCaptureSession` is not `Sendable`.

```swift
import SwiftUI
import AVFoundation

// MARK: - Session

actor CameraService {
    enum CameraError: LocalizedError {
        case noCamera, cannotAddInput, permissionDenied

        var errorDescription: String? {
            switch self {
            case .noCamera: "No camera available"
            case .cannotAddInput: "The camera cannot be used in this session"
            case .permissionDenied: "Camera permission denied"
            }
        }
    }

    // startRunning() blocks, so this actor runs on its own queue instead of the shared thread pool.
    private let queue = DispatchSerialQueue(label: "com.app.camera-session")
    nonisolated var unownedExecutor: UnownedSerialExecutor { queue.asUnownedSerialExecutor() }

    // The preview layer needs the session on the main actor. It only displays it:
    // every change to the session stays inside this actor.
    nonisolated(unsafe) let session = AVCaptureSession()
    private var isConfigured = false

    func start() async throws {
        guard await isAuthorized else { throw CameraError.permissionDenied }
        if !isConfigured { try configure() }
        if !session.isRunning { session.startRunning() }
    }

    func stop() {
        if session.isRunning { session.stopRunning() }
    }

    private func configure() throws {
        guard let device = AVCaptureDevice.default(
            .builtInWideAngleCamera, for: .video, position: .front
        ) else { throw CameraError.noCamera }
        let input = try AVCaptureDeviceInput(device: device)

        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.sessionPreset = .high
        guard session.canAddInput(input) else { throw CameraError.cannotAddInput }
        session.addInput(input)
        isConfigured = true
    }

    private var isAuthorized: Bool {
        get async {
            switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .authorized: true
            case .notDetermined: await AVCaptureDevice.requestAccess(for: .video)
            default: false
            }
        }
    }
}

// MARK: - Model for the UI

@MainActor @Observable
final class CameraModel {
    private(set) var isRunning = false
    private(set) var errorMessage: String?
    let service = CameraService()

    func start() async {
        do {
            try await service.start()
            isRunning = true
            errorMessage = nil
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func stop() async {
        await service.stop()
        isRunning = false
    }
}

// MARK: - SwiftUI View

struct CameraPreviewView: UIViewRepresentable {
    let session: AVCaptureSession

    func makeUIView(context: Context) -> CameraPreviewUIView {
        let view = CameraPreviewUIView()
        view.backgroundColor = .black
        view.session = session
        return view
    }

    func updateUIView(_ uiView: CameraPreviewUIView, context: Context) {}
}

final class CameraPreviewUIView: UIView {
    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }

    var previewLayer: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }

    var session: AVCaptureSession? {
        get { previewLayer.session }
        set {
            previewLayer.session = newValue
            previewLayer.videoGravity = .resizeAspectFill
            configureMirroring()
        }
    }

    private func configureMirroring() {
        guard let connection = previewLayer.connection,
              connection.isVideoMirroringSupported else { return }
        // CRITICAL: Must disable automatic adjustment BEFORE setting manual mirroring
        // Without this, iOS throws: "Cannot be set when automaticallyAdjustsVideoMirroring is YES"
        connection.automaticallyAdjustsVideoMirroring = false
        connection.isVideoMirrored = true
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        previewLayer.frame = bounds
    }
}

// MARK: - Usage in SwiftUI

struct ContentView: View {
    @State private var camera = CameraModel()

    var body: some View {
        ZStack {
            // CRITICAL: Use GeometryReader for proper sizing
            GeometryReader { geo in
                CameraPreviewView(session: camera.service.session)
                    .frame(width: geo.size.width, height: geo.size.height)
            }
            .ignoresSafeArea()

            // Overlay content here
        }
        .task { await camera.start() }
        .onDisappear {
            Task { await camera.stop() }
        }
    }
}
```

## Common Issues and Solutions

### Issue: Camera preview shows nothing

**Debug steps:**

1. Check if running on simulator (camera not available):
```swift
#if targetEnvironment(simulator)
logger.warning("Camera not available on simulator")
#endif
```

2. Add logging to trace execution:
```swift
logger.info("Permission status: \(AVCaptureDevice.authorizationStatus(for: .video).rawValue)")
logger.info("Session running: \(session.isRunning)")
logger.info("Preview layer bounds: \(previewLayer.bounds)")
```

3. Verify Info.plist has camera permission:
```xml
<key>NSCameraUsageDescription</key>
<string>Camera access for preview</string>
```

### Issue: UIViewRepresentable has zero size

**Cause**: In ZStack, UIViewRepresentable doesn't expand like SwiftUI views.

**Solution**: Wrap in GeometryReader with explicit frame:
```swift
GeometryReader { geo in
    CameraPreviewView(session: session)
        .frame(width: geo.size.width, height: geo.size.height)
}
```

### Issue: Preview layer connection is nil

**Cause**: Connection isn't established until session is running and layer is in view hierarchy.

**Solution**: Configure mirroring in layoutSubviews:
```swift
override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer.frame = bounds
    // Retry mirroring here
    configureMirroring()
}

private func configureMirroring() {
    guard let conn = previewLayer.connection,
          conn.isVideoMirroringSupported else { return }
    conn.automaticallyAdjustsVideoMirroring = false
    conn.isVideoMirrored = true
}
```

### Issue: Crash on setVideoMirrored

**Error**: `*** -[AVCaptureConnection setVideoMirrored:] Cannot be set when automaticallyAdjustsVideoMirroring is YES`

**Cause**: iOS automatically adjusts mirroring by default. Setting `isVideoMirrored` while automatic adjustment is enabled throws an exception.

**Solution**: Always disable automatic adjustment first:
```swift
// WRONG - crashes on some devices
connection.isVideoMirrored = true

// CORRECT - disable automatic first
connection.automaticallyAdjustsVideoMirroring = false
connection.isVideoMirrored = true
```

**Affected Devices**: Primarily older devices (iPhone X, etc.) but can affect any device.

### Issue: Swift 6 concurrency errors with AVCaptureSession

**Errors**: "main actor-isolated property 'session' can not be referenced from a Sendable closure", or "cannot access property 'session' with non-Sendable type from nonisolated deinit"

**Cause**: `AVCaptureSession` is not `Sendable`, so it cannot be passed between the main actor and a background queue.

**Solution**: Give the session to one actor, as in the example above, and stop it with an explicit `stop()` call instead of from `deinit`. With an iOS 16 deployment target, leave out `queue` and `unownedExecutor` (both need iOS 17) and use `ObservableObject` for the model.

### Issue: Preview is rotated or stretched

**Cause**: The angle was fixed for one orientation. iPad windows and iPhone Duo change shape while the app runs.

**Solution**: Use `AVCaptureDevice.RotationCoordinator` (iOS 17) with the device and the preview layer, observe `videoRotationAngleForHorizonLevelPreview`, and set it as the connection's `videoRotationAngle`. `videoOrientation` is deprecated.

## Debugging with Console.app

1. Open Console.app
2. Select your device
3. Filter by:
   - Subsystem: `com.yourapp`
   - Category: `Camera`
4. Log each step of `start()` (permission result, device found, input added, session running) and look for the first one that is missing.

## Camera + Audio Conflict

If using AudioKit or AVAudioEngine, camera audio input may conflict.

**Solution**: Use video-only input, no audio:
```swift
// Only add video input, skip audio
let videoInput = try AVCaptureDeviceInput(device: videoDevice)
session.addInput(videoInput)
// Do NOT add audio input
```
