# Instruments Trace Inspection

Use this reference whenever the user references an Xcode Instruments `.trace`
file. A target SwiftUI source file is **optional**. If a file is provided, cite
specific lines. Without a file, the trace still surfaces view names, hot
symbols, and high-severity events.

The bundled parser reads five lanes for SwiftUI responsiveness: Time Profiler,
Hangs, Animation Hitches, SwiftUI updates, and the SwiftUI cause graph. It also
exposes three discovery modes (`--list-logs`, `--list-signposts`, `--fanin-for`)
plus a `--window` flag to focus inspection on a precise slice of the trace.

## Contents

- [When to invoke](#when-to-invoke)
- [Choosing a tool](#choosing-a-tool)
- [The CLI modes](#the-cli-modes)
- [Composition pattern: scoping to a slice](#composition-pattern-scoping-to-a-slice)
- [JSON shape](#json-shape)
- [Interpretation guide](#interpretation-guide)
- [Recommended output format for the user](#recommended-output-format-for-the-user)

## When to invoke

Invoke this reference when any of these signals appear:

- Message contains a path ending in `.trace`.
- User mentions "hangs", "hitches", "jank", "slow view", or performance
  issues alongside an Instruments recording.
- User asks to focus inspection "after / before / between / during" a log
  message or signpost.

Triggering does **not** require a SwiftUI source file. If a source file is
present, ground recommendations in specific lines; otherwise, base them on the
view names and symbols that the trace reveals.

## Choosing a tool

Xcode 27.3 adds `xctrace triage` (a report of the hangs in a trace) and extends
`xctrace show` with text, Markdown, and object-graph output. Run `xctrace help` to
confirm that your version has them; if it does not, use the bundled parser for
everything.

| Question | Tool |
|----------|------|
| Which hangs happened, and what was the main thread doing? | `xctrace triage`, then `xctrace show` |
| What caused a SwiftUI update, as a graph? | `xctrace show --object-graph`, or the parser's `--fanin-for` |
| Hitches, SwiftUI updates, log or signpost windows, correlations | `analyze_trace.py` |

### Hang triage with `xctrace`

```bash
# 1. Check the options in your version.
xcrun xctrace help triage
xcrun xctrace help show

# 2. Report the hangs.
xcrun xctrace triage <trace> --style hangs --format markdown

# 3. See what the trace holds.
xcrun xctrace export --input <trace> --toc

# 4. Drill into one hang with `xctrace show`. It can print call trees, summaries,
#    lists, and source annotated with costs. Use the track, call tree, and time
#    range from the triage report.
```

- `xctrace export` also accepts `--time-start`, `--time-end`, and `--duration`
  (Xcode 27+), so you can export only the hang.
- Call trees can run to hundreds of kilobytes, so write them to a file and
  search for your module frames.
- `triage` needs Hangs and Time Profiler data. A section that reads `N/A` may
  mean the template did not record that data; check `xctrace export --toc` before
  treating it as absent.
- For blocked hangs, record with `--template "System Trace" --instrument Hangs`,
  which adds a System Call Trace track. These traces grow quickly, so keep
  recordings short.

### SwiftUI cause graph with `xctrace` (Xcode 27.3+)

`xctrace show` can print the SwiftUI Cause & Effect Graph:

```bash
xcrun xctrace show <trace> --object-graph "<graph name>" \
  --seed <node-id> --depth 2 --format markdown
```

Take the graph name and node IDs from the tool's own output. `--format markdown`
draws the graph as a Mermaid diagram and lists backtraces; `--format json` is for
scripts.

### Hang tiers

Apple's tools report a hang from 250 ms by default, and `triage` prints a tier
for each hang. Apple does not document the limits, so trust the printed label
and treat these values as approximate:

| Tier | Longer than |
|------|-------------|
| Potential Interaction Delay | 33 ms |
| Brief Unresponsiveness | 100 ms |
| Microhang | 250 ms |
| Hang | 500 ms |
| Severe Hang | 2 s |

The parser's `severity_buckets` use different boundaries (`lt_250ms`,
`250ms_1s`, `gt_1s`), so do not compare the two directly.

Classify a hang before reading its call tree. High main-thread CPU means a busy
hang, so focus on the time profile; low CPU means a blocked hang, so focus on
system calls. Some hangs are both.

**Low CPU is not proof of a blocked app**. A main thread also shows low CPU when
it cannot get scheduled, such as a simulator on a loaded Mac. If the machine was busy during recording, re-record on a quiet machine or a physical
device before blaming app code. This also applies to `main_running_coverage_pct`
below.

## The CLI modes

The scripts live alongside this skill at `scripts/` and need only the Python 3
stdlib and `xctrace` (which ships with Xcode at `/usr/bin/xctrace`).

### 1. Full inspection (default)

```bash
python3 "${SKILL_DIR}/scripts/analyze_trace.py" \
  --trace "/path/to/file.trace" \
  --top 10 --top-hitches 5 \
  [--window START_MS:END_MS] \
  --json-only
```

- `--json-only` returns structured data; omit it for JSON + markdown summary;
  `--markdown-only` prints a digest for chat.
- `--output <path>` writes `<path>.json` and `<path>.md` instead of stdout.
- `--window START_MS:END_MS` (optional) restricts every lane and every
  correlation to that time slice.
- `--run N` selects a specific run when the trace contains more than one
  recording session. Single-run traces do not need it; multi-run traces require
  it and error with available run numbers if omitted. Run `--list-runs` to dump
  per-run metadata (template, duration, start/end dates, schemas) before
  analyzing.

### 2. `--list-logs` — find os_log timestamps

```bash
python3 "${SKILL_DIR}/scripts/analyze_trace.py" --trace <path> --list-logs \
  [--log-subsystem com.myapp.net] \
  [--log-category "Network"] \
  [--log-type Fault] \
  [--log-message-contains "loaded feed"] \
  [--log-limit 10] \
  [--window START_MS:END_MS]
```

This command returns JSON `{ "logs": [...], "count": N }`. Each log entry
includes `time_ms`, `type`, `subsystem`, `category`, `process`, the formatted
`message` (with args substituted), and raw `format_string`. All filters use AND
logic; `--log-message-contains` performs a case-insensitive substring match.

### 3. `--list-signposts` — find signpost intervals

```bash
python3 "${SKILL_DIR}/scripts/analyze_trace.py" --trace <path> --list-signposts \
  [--signpost-name-contains "ImageDecode"] \
  [--signpost-subsystem com.myapp.feed] \
  [--signpost-category "Rendering"] \
  [--window START_MS:END_MS]
```

This command returns JSON `{ "intervals": [...], "events": [...] }`. Intervals
are paired `begin`/`end` signposts with `start_ms`, `end_ms`, `duration_ms`,
`name`, `subsystem`, `category`, `process`, and `signpost_id`. Single-point
events (and any unpaired begins) go into `events`. All filters use AND logic;
`--signpost-name-contains` performs a case-insensitive substring match.

### 4. `--fanin-for` — who keeps invalidating this view?

```bash
python3 "${SKILL_DIR}/scripts/analyze_trace.py" --trace <path> \
  --fanin-for "TextStyleModifier" \
  [--window START_MS:END_MS] \
  [--top 10]
```

This command returns JSON `{ "matches": [...] }`. Each match names a destination
node whose fmt string contains the substring (case-insensitive) and lists its
top incoming source nodes ranked by edge count. Use this after the `swiftui` lane
names an expensive view and you want to know why it keeps getting invalidated.
For the example above, the top source is
`closure #1 in UserDefaultObserver.Target.GraphAttribute.send()`, which is the
canonical signature of an `@AppStorage` / `UserDefaults` feedback storm.

## Composition pattern: scoping to a slice

When the user says "focus on X", "between A and B", or "during signpost Y",
compose the three modes:

1. **Discover**: Call `--list-logs` or `--list-signposts` with filters that
   match the user description, and select the matching entries.
2. **Build the window**: Take `time_ms` (logs) or `start_ms`/`end_ms`
   (intervals) and form `--window START:END`.
3. **Analyze**: Call the default mode with `--window`.

Examples:

- *"Focus on the section after the log saying 'loaded feed'."*
  Run `--list-logs --log-message-contains "loaded feed"`, take the entry's
  `time_ms`, and set window = `[that_ms, end_of_trace_ms]` (or use the trace
  `duration_s × 1000`).
- *"Between the 'begin-sync' log and the 'done-sync' log."*:
  Run two `--list-logs` calls, pick both timestamps, and set window =
  `[first, second]`.
- *"During the signpost 'ImageDecode'."*
  Run `--list-signposts --signpost-name-contains "ImageDecode"`, pick the
  interval, and set window = `[start_ms, end_ms]`.

## JSON shape

```json
{
  "trace": "...",
  "xctrace_version": "26.4 (...)",
  "template": "SwiftUI",
  "duration_s": 14.83,
  "schemas_available": [...],
  "lanes": [
    { "lane": "time-profiler", "available": true, "schema_used": "time-profile",
      "metrics": { "total_samples": N, "total_weight_ms": ms, "processes": [...] },
      "top_offenders": [ { "symbol", "weight_ms", "percent", "samples", "thread" } ] },
    { "lane": "hangs", "available": true, "schema_used": "potential-hangs",
      "metrics": { "count", "total_duration_ms", "worst_duration_ms",
                   "severity_buckets": {"lt_250ms","250ms_1s","gt_1s"} },
      "top_offenders": [ { "start_ms", "duration_ms", "hang_type", "thread" } ] },
    { "lane": "hitches", "available": true, "schema_used": "hitches",
      "metrics": { "count", "total_hitch_ms", "worst_hitch_ms",
                   "narrative_breakdown": {...}, "system_hitches", "app_hitches" },
      "top_offenders": [ { "start_ms", "hitch_duration_ms", "narrative", "is_system" } ] },
    { "lane": "swiftui", "available": true, "schemas_used": [...],
      "metrics": { "total_events", "unique_views", "total_duration_ms",
                   "severity_breakdown": {"Very Low":N,"Moderate":N,"High":N},
                   "update_type_breakdown": {"View Body Updates":N, ...} },
      "top_offenders": [ { "view", "total_ms", "count", "avg_ms" } ],
      "high_severity_events": [ { "view", "severity", "duration_ms", "category",
                                   "update_type", "description" } ] },
    { "lane": "swiftui-causes", "available": true, "schema_used": "swiftui-causes",
      "metrics": { "total_edges", "unique_sources", "unique_destinations",
                   "top_labels": {...} },
      "top_sources":      [ { "source", "edges", "top_destinations": [...] } ],
      "top_destinations": [ { "destination", "edges", "top_sources":      [...] } ] }
  ],
  "correlations": [
    {
      "trigger": { "lane": "hangs"|"hitches", "start_ms", "end_ms", "duration_ms",
                   "hang_type"|"frame_duration_ms" },
      "time_profiler_main_thread": {
        "samples_in_window": N, "samples_on_main": M,
        "main_running_coverage_pct": 0–100,
        "hot_symbols": [ { "symbol", "samples", "weight_ms", "percent_of_main" } ]
      },
      "swiftui_overlapping_updates": [ { "view", "duration_ms", "start_ms" } ]
    }
  ]
}
```

## Interpretation guide

### `main_running_coverage_pct` is the key diagnostic

Time Profiler samples the main thread every ~1 ms. For a correlation window of
`N` ms, expect ~`N` main-thread running samples if main were fully CPU-bound.
Coverage is the ratio of observed main-thread samples to that expectation.

- **< 25% coverage**: The main thread was **blocked** (I/O, lock, sync XPC,
  `Thread.sleep`, a semaphore, or a `DispatchQueue.sync` wait). An `await` does
  not block the main thread; it suspends and leaves the thread free. The visible
  `hot_symbols` show the moments when main was executing. Look there for the
  code that initiates the blocking work, not the work itself. Common fix:
  replace the blocking call with an async API, or move it to a `@concurrent`
  function or a background actor.
- **≥ 75% coverage**: Main was **CPU-bound** the whole time, and `hot_symbols`
  point directly at the expensive work. Common fixes: hoist computation out of
  view bodies, cache derived values, avoid per-frame allocation, debounce
  `onChange`.
- **25–75%**: Mix of computation and intermittent I/O; show both hot symbols and
  note that main was partially blocked.

### High-severity SwiftUI events → reference routing

When `swiftui.high_severity_events[].description` matches one of these values,
route to the corresponding reference:

| description      | Likely cause              | Route to                            |
|------------------|---------------------------|-------------------------------------|
| `onChange`       | Expensive `.onChange` body | `references/performance-patterns.md`, `references/state-management.md` |
| `Gesture`        | Heavy gesture handler     | `references/performance-patterns.md` |
| `Action Callback`| Button/tap handler work   | `references/performance-patterns.md` |
| `Update`         | View body recomputation   | `references/view-structure.md`, `references/performance-patterns.md` |
| `Creation`       | View init cost            | `references/view-structure.md`      |
| `Layout`         | GeometryReader churn      | `references/layout-best-practices.md` |

### Mapping trace findings to source code

If the user gave a specific file, use it to confirm and cite lines. Otherwise,
the trace itself tells you which views and symbols to look up.

1. **From `swiftui.top_offenders` and `high_severity_events`**: Use the `view`
   string as your search key. If a target file is open, search it. Otherwise,
   advise the user to search their project for that type or module name. A
   partial match (prefix or generic stripping) usually indicates a subview.
2. **From `correlations[].time_profiler_main_thread.hot_symbols`**: Treat symbols
   starting with the user module name (or in Swift free-function form) as
   candidates. System frames (`swift_`, `dyld`, `objc_`, `CA*`, `CF*`, `NS*`,
   `__open`, `pthread*`) identify what the code did. Usually, fix the user-code
   caller one frame up. State that clearly. Suggest searching the project for
   callers of the equivalent Swift API (such as `FileHandle`, `Data(contentsOf:)`,
   or `JSONDecoder.decode(from: Data)` for `__open`).
3. **From `hitches[].narrative`**: Apple pre-attributes each hitch. The string
   `"Potentially expensive app update(s)"` means SwiftUI blamed the app (user
   code is in scope). Absence of narrative usually means a system hitch or a
   hitch below the threshold.
4. **Correlating hitches with SwiftUI updates**: The
   `swiftui_overlapping_updates` list on each hitch names the views rendering
   during the dropped frame. Prioritize those views.

### Cause graph: finding *why* updates keep happening

The `swiftui` lane tells you *what* is expensive, while the `swiftui-causes`
lane tells you *why* it keeps triggering. Each edge represents a source node
propagating to a destination node in SwiftUI's attribute graph.

Signatures to watch for in `top_sources`:

- **`closure #1 in UserDefaultObserver.Target.GraphAttribute.send()`**: An
  `@AppStorage` / `UserDefaults` write is fanning out to every reader. If the
  destination list contains multiple `@AppStorage <Type>.<prop>` entries with
  thousands of edges each, you have a feedback storm. Read each key once at a
  high level and pass values down. Alternatively, wrap settings in a single
  `@Observable` so only genuine readers invalidate. Route to
  `references/state-management.md` and `references/performance-patterns.md`.
- **`EnvironmentWriter: …` with thousands of edges**: A modifier (often
  `.hoverEffect` or custom environment keys) is applied too widely and gets
  re-installed during every layout pass. Route to `references/view-structure.md`.
- **`View Creation / Reuse` as the #1 source**: The hierarchy is replacing
  children rather than mutating in place. Look for ID instability (missing or
  unstable `.id(…)` on ForEach, type-erased `AnyView` wrappers, conditional
  structure swaps). Route to `references/list-patterns.md` and
  `references/view-structure.md`.

When a specific view in `swiftui.high_severity_events` keeps appearing, run
`--fanin-for "<view name>"` to see the ranked list of sources invalidating it.

### Picking targets from a full-trace inspection

Prioritize targets from most actionable to least actionable:

1. **Any `hangs` with `main_running_coverage_pct < 25%`**: Blocking-I/O smells;
   nearly always fixable by moving work off the main thread.
2. **Any `hangs` with `main_running_coverage_pct ≥ 75%`**: CPU-bound main-thread
   work; fix the top `hot_symbols`.
3. **`swiftui-causes.top_sources` with > ~1k edges**: Structural invalidation
   bugs (feedback storms, over-applied modifiers). These fixes are often cheaper
   than per-view optimizations and collapse many downstream high-severity
   updates together.
4. **`hitches` with `narrative == "Potentially expensive app update(s)"` and
   overlapping `swiftui_overlapping_updates`**: Specific views to restructure.
5. **`swiftui.high_severity_events`**: `onChange`, `Gesture`, or `Action
   Callback` with `duration_ms > ~16` are frame-dropping handlers. For any that
   keep firing, run `--fanin-for` to find the source.
6. **`swiftui.top_offenders`**: Heaviest views by total body time, even without
   triggering hitches; candidates for view extraction or memoization (`equatable`,
   `@ViewBuilder` extraction).

## Recommended output format for the user

After running the parser, structure your response as follows:

1. **One-line summary**: "Found N hangs, worst Wms; K hitches; J high-severity SwiftUI updates."
2. **Root-cause findings**: For each prioritized target, write one paragraph with
   the trace evidence (coverage %, hot symbol, overlapping view). Include a
   citation from `references/…` for the fix pattern.
3. **Plan**: List numbered, file-specific edits. Cite line numbers in the user's Swift file when known. Do not edit the file unless the user asked for edits.
