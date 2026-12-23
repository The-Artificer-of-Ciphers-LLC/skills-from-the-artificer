---
name: wirths-law
description: >-
  Apply Wirth's Law when software is slow, heavy or bloated as a whole: memory use, start-up time, bundle size, a large
  dependency for a small feature, a web wrapper around a simple app. Trigger on "why is this app so slow?", "it uses too much
  RAM", "users will have faster machines". For one optimization in one function use knuths-optimization-principle; for forecasts
  of hardware cost use moores-law.
---

# Wirth's Law

> "Software is getting slower more rapidly than hardware becomes faster."
> — Niklaus Wirth, "A Plea for Lean Software", *IEEE Computer*, February 1995, crediting Martin Reiser

## The core idea

Hardware gains disappear into software that does more than its users need. Wirth called the law half a joke that can be neither proved nor refuted, but he was serious about the causes:

- **Features taken in uncritically**, because customers judge by the list.
- **Monolithic design:** every feature is loaded for everyone, used or not.
- **Time pressure**, which he thought was the main reason. Shipping comes first and cleaning up never comes.

He did not blame high-level languages or abstraction. His own example, the Oberon system, used both.

## Where it shows today

- **Web wrappers:** WhatsApp for Windows moved from a native app to a web wrapper in November 2025. In one site's test, memory while scrolling went from about 250 MB to about 1.2 GB, with the same features.
- **Page weight:** the median mobile home page tripled in ten years, from 845 KB (2015) to 2,559 KB (2025, chart value).
- **Latency:** a 1983 Apple IIe put a typed character on screen in 30 ms. Many machines from 2014 to 2017 took 100 to 200 ms.
- **Layers multiply:** if each layer keeps 80% of the speed, two layers keep 64%.

## How to apply it

1. **Set a budget** for start-up, memory, bundle size and one key action. Check it in CI and treat a breach as a bug.
2. **Ask who pays.** For each feature or dependency: is it essential, and does every user load it? Keep a small core and load the rest on demand. That was Wirth's own remedy.
3. **Measure on a machine your users have**, not on the development machine. CPU-heavy pages have become worse on cheap phones even where networks improved.
4. **Profile before you blame a framework.** In [one measurement](https://lleg.dev/posts/electron-vs-tauri-empty-window-memory/) an empty Electron window took about 100 MB of private memory, or about 330 MB with shared pages. Most of a 1 GB app is what the app does with the engine.
5. **Weigh the dependency**, not only its features: transitive packages, start-up work, unused code. Rewriting it yourself is rarely the answer; a smaller library or a lazy import often is.

## Limits

- The law is a trend, not a verdict. Networks, for one, have grown faster than typical pages.
- Trading some speed for safety or faster delivery can be right. Make it a choice with a number beside it.
- Slow software is not always bloated. Throttling, a container CPU limit or a slow disk can be the cause.
- "Next year's hardware will fix it" is weaker than usual: memory prices rose steeply in 2026 (see `moores-law`).

## Key questions to surface

1. What does this cost every user at start-up, including those who never use it?
2. How has our memory, size and start-up time changed over the last ten releases?
3. How does it feel on a three-year-old, mid-range device?
4. Which part could load on demand, or go?

Sources: [Wirth 1995](https://people.inf.ethz.ch/wirth/Articles/LeanSoftware.pdf), [HTTP Archive 2025](https://almanac.httparchive.org/en/2025/page-weight), [Dan Luu on input lag](https://danluu.com/input-lag/) and [slow devices](https://danluu.com/slow-device/), [WhatsApp test](https://www.windowslatest.com/2025/11/22/i-tested-the-new-whatsapp-for-windows-11-a-web-wrapper-and-its-a-performance-nightmare/)
