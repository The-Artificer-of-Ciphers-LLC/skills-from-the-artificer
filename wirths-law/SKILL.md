---
name: wirths-law
description: >-
  Apply Wirth's Law when software is slow, heavy, or bloated as a whole: memory use, startup time, bundle size, a large
  dependency for a small feature, or a web wrapper around a simple app. Trigger on "why is this app so slow?", "it uses too
  much RAM", or "users will have faster machines". Use knuths-optimization-principle for one function; use moores-law for
  hardware cost forecasts.
---

# Wirth's Law

> "Software is getting slower more rapidly than hardware becomes faster."
> — Niklaus Wirth, "A Plea for Lean Software", *IEEE Computer*, February 1995, crediting Martin Reiser

## The core idea

Hardware gains disappear into software that does more than users need. Wirth called the law half a joke that nobody can prove or refute, yet he took the causes seriously:

- **Features added uncritically**, because customers judge by the feature list.
- **Monolithic design:** the software loads every feature for everyone, used or not.
- **Time pressure**, which he saw as the main cause. Shipping comes first, and cleanup never happens.

He did not blame high-level languages or abstraction. His own example, the Oberon system, used both.

## Where it shows today

- **Web wrappers:** WhatsApp for Windows moved from a native app to a web wrapper in November 2025. In one site's test, memory during scrolling rose from about 250 MB to about 1.2 GB with the same features.
- **Page weight:** the median mobile home page tripled in ten years, from 845 KB (2015) to 2,559 KB (2025, chart value).
- **Latency:** a 1983 Apple IIe displayed a typed character in 30 ms. Many machines from 2014 to 2017 took 100 to 200 ms.
- **Layers multiply:** if each layer keeps 80% of speed, two layers keep 64%.

## How to apply it

1. **Set a budget** for startup, memory, bundle size, and one key action. Check it in CI and treat a breach as a bug.
2. **Ask who pays.** For each feature or dependency, check whether it is essential and whether every user loads it. Keep a small core and load the rest on demand; that was Wirth's own remedy.
3. **Measure on a user's machine**, not on a development machine. CPU-heavy pages worsened on cheap phones even where networks improved.
4. **Profile before blaming a framework:** in [one measurement](https://lleg.dev/posts/electron-vs-tauri-empty-window-memory/), an empty Electron window used 100 MB private memory. Most of a 1 GB app comes from app code.
5. **Weigh the dependency**, not only its features: transitive packages, startup work, and unused code. Rewriting it yourself is rarely the answer; a smaller library or lazy import often is.

## Limits

- The law is a trend, not a verdict. Networks, for example, grew faster than typical pages.
- Trading some speed for safety or faster delivery can be right. Make that choice explicit with a number beside it.
- Slow software is not always bloated. Throttling, a container CPU limit, or a slow disk can cause it.
- "Next year's hardware will fix it" is weaker than usual: memory prices rose steeply in 2026 (see `moores-law`).

## Key questions to surface

1. What does this cost every user at startup, including those who never use it?
2. How did our memory, size, and startup time change over the last ten releases?
3. How does it feel on a three-year-old, mid-range device?
4. Which part can load on demand, or be removed?

Sources: [Wirth 1995](https://people.inf.ethz.ch/wirth/Articles/LeanSoftware.pdf), [HTTP Archive 2025](https://almanac.httparchive.org/en/2025/page-weight), [Dan Luu on input lag](https://danluu.com/input-lag/) and [slow devices](https://danluu.com/slow-device/), [WhatsApp test](https://www.windowslatest.com/2025/11/22/i-tested-the-new-whatsapp-for-windows-11-a-web-wrapper-and-its-a-performance-nightmare/)
