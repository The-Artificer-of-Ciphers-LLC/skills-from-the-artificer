# Swift Charts Accessibility, Fallback, and Resources

## Contents

- [Accessibility](#accessibility)
  - [Meaningful Labels](#meaningful-labels)
  - [Custom Audio Graphs](#custom-audio-graphs)
- [Composite Example](#composite-example)
- [Fallback Strategies](#fallback-strategies)
  - [Version Breakdown](#version-breakdown)
- [WWDC Sessions](#wwdc-sessions)
- [Summary Checklist](#summary-checklist)

---

## Accessibility

Swift Charts provides built-in accessibility support. VoiceOver users receive three rotor actions automatically:

- **Describe Chart** — provides an overview of axes and data series
- **Audio Graph** — provides sonification where pitch represents data values
- **Chart Detail** — provides an interactive mode for exploring individual data points

### Meaningful Labels

Always use clear, descriptive strings in `.value(_, _)` calls. VoiceOver reads these labels, and the Audio Graph uses them.

```swift
// Good — descriptive labels
LineMark(
    x: .value("Date", entry.date),
    y: .value("Daily Steps", entry.count)
)

// Bad — generic labels
LineMark(
    x: .value("X", entry.date),
    y: .value("Y", entry.count)
)
```

### Custom Audio Graphs

Swift Charts builds an audio graph automatically. Supply a custom audio graph when you need a custom title, summary, or value wording, or when you draw the chart without Swift Charts. Put `makeChartDescriptor()` in a small type that conforms to `AXChartDescriptorRepresentable`, and attach it with `.accessibilityChartDescriptor(_:)`. A separate type avoids actor-isolation errors in Swift 6, because a `View` is `@MainActor` and the protocol is not. If the data changes, also implement `updateChartDescriptor(_:)`.

No date axis type exists. The x-axis is an `AXNumericDataAxisDescriptor` or an `AXCategoricalDataAxisDescriptor`. Convert dates to numbers and format them in the description closure:

```swift
struct StepsChart: View {
    let steps: [DailySteps]  // sorted by date

    var body: some View {
        Chart(steps) { day in
            LineMark(x: .value("Date", day.date), y: .value("Steps", day.count))
        }
        .accessibilityChartDescriptor(StepsChartDescriptor(steps: steps))
    }
}

struct StepsChartDescriptor: AXChartDescriptorRepresentable {
    let steps: [DailySteps]

    func makeChartDescriptor() -> AXChartDescriptor {
        let days = steps.map(\.date.timeIntervalSinceReferenceDate)
        let maxCount = Double(steps.map(\.count).max() ?? 0)

        let xAxis = AXNumericDataAxisDescriptor(
            title: "Date",
            range: (days.first ?? 0)...(days.last ?? 0),
            gridlinePositions: []
        ) { value in
            Date(timeIntervalSinceReferenceDate: value)
                .formatted(date: .abbreviated, time: .omitted)
        }
        let yAxis = AXNumericDataAxisDescriptor(
            title: "Steps", range: 0...maxCount, gridlinePositions: []
        ) { "\(Int($0)) steps" }
        let series = AXDataSeriesDescriptor(
            name: "Daily Steps", isContinuous: true,
            dataPoints: zip(days, steps).map { AXDataPoint(x: $0, y: Double($1.count)) }
        )
        return AXChartDescriptor(
            title: "Daily Step Count", summary: nil,
            xAxis: xAxis, yAxis: yAxis, additionalAxes: [], series: [series]
        )
    }
}
```

## Composite Example

This example shows a scrollable bar chart with range selection that combines multiple iOS 17+ APIs:

```swift
@State private var selectedRange: ClosedRange<Int>?

Chart(weeklyRevenue) { week in
    BarMark(x: .value("Week", week.index), y: .value("Revenue", week.revenue))
        .foregroundStyle(by: .value("Region", week.region))
}
.chartScrollableAxes(.horizontal)
.chartXVisibleDomain(length: 8)
.chartXSelection(range: $selectedRange)
.chartXAxis {
    AxisMarks(values: .stride(by: 1)) { value in
        AxisGridLine()
        AxisValueLabel {
            if let week = value.as(Int.self) {
                Text("W\(week)")
            }
        }
    }
}
```

## Fallback Strategies

Gate advanced APIs with `#available` and provide a fallback without the gated features. You do not need to duplicate the chart for a gated modifier. Instead, put the check in a `ViewModifier`. For gated marks, branch inside a `@ChartContentBuilder` function.

```swift
struct WeekSelection: ViewModifier {
    @Binding var range: ClosedRange<Int>?

    func body(content: Content) -> some View {
        if #available(iOS 17, macOS 14, *) {
            content.chartXSelection(range: $range)
        } else {
            content
        }
    }
}
```

### Version Breakdown

- iOS 16+: `Chart`, custom axes, scales, `BarMark`, `LineMark`, `AreaMark`, `PointMark`, `RectangleMark`, `RuleMark`, `ChartProxy`, `chartOverlay`, `chartBackground`
- iOS 17+: `SectorMark`, `chartXSelection`, `chartYSelection`, `chartAngleSelection`, `chartScrollableAxes`, visible-domain scrolling APIs, `chartGesture`
- iOS 18+: `AreaPlot`, `BarPlot`, `LinePlot`, `PointPlot`, `RectanglePlot`, `RulePlot`, `SectorPlot`, function plotting
- iOS 26+: `Chart3D`, `SurfacePlot`, Z-axis marks, 3D camera and pose APIs (not on tvOS or watchOS)

## WWDC Sessions

- [Hello Swift Charts](https://developer.apple.com/videos/play/wwdc2022/10136/) (WWDC 2022) — introduction to the framework
- [Swift Charts: Raise the bar](https://developer.apple.com/videos/play/wwdc2022/10137/) (WWDC 2022) — marks, composition, customization
- [Design an effective chart](https://developer.apple.com/videos/play/wwdc2022/110340/) (WWDC 2022) — chart design principles
- [Design app experiences with charts](https://developer.apple.com/videos/play/wwdc2022/110342/) (WWDC 2022) — integrating charts into app UX
- [Explore pie charts and interactivity in Swift Charts](https://developer.apple.com/videos/play/wwdc2023/10037/) (WWDC 2023) — SectorMark, selection, scrolling
- [Swift Charts: Vectorized and function plots](https://developer.apple.com/videos/play/wwdc2024/10155/) (WWDC 2024) — LinePlot, AreaPlot, function plotting
- [Bring Swift Charts to the third dimension](https://developer.apple.com/videos/play/wwdc2025/313/) (WWDC 2025) — Chart3D, SurfacePlot, 3D marks

## Summary Checklist

- [ ] Include `import Charts` in files that use chart types.
- [ ] Match the deployment target to the APIs used. Use iOS 16+ (`Chart`), iOS 17+ (`SectorMark`, selection), iOS 18+ (plots), or iOS 26+ (`Chart3D`).
- [ ] Use `Identifiable` for chart data models, or provide `Chart(data, id:)`.
- [ ] Represent all chart families with the correct mark type.
- [ ] Use `AxisMarks` for axes when default ticks are too dense or unclear.
- [ ] Set `chartXScale` or `chartYScale` when fixed domains matter.
- [ ] Apply chart-wide modifiers to `Chart`, not to individual marks.
- [ ] Use `foregroundStyle(by:)` for categorical series instead of manual per-mark colors.
- [ ] Use `chartXSelection(value:)` or `chartYSelection(value:)` for single-value selection.
- [ ] Use `chartXSelection(range:)` or `chartYSelection(range:)` for range selection.
- [ ] Use `chartAngleSelection(value:)` for `SectorMark` selection.
- [ ] Guard iOS 17+, iOS 18+, and iOS 26+ APIs with `#available`.
- [ ] Use descriptive `.value()` labels for VoiceOver and Audio Graph accessibility.
