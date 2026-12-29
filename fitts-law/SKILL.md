---
name: fitts-law
description: >-
  Apply Fitts's Law when sizing or placing interactive controls: buttons, icons, menus, close buttons, toolbars, and touch
  targets. Trigger on "is this button too small?", "where should this control go?", "people keep hitting the wrong thing", or
  "users miss this link". Provides current minimum target sizes for iOS, Android, and the web.
---

# Fitts's Law

> "The time to acquire a target is a function of the distance to and size of the target."
> — Bruce Tognazzini's summary of Paul Fitts, *Journal of Experimental Psychology*, 1954

## The core idea

Reaching a target takes longer when the target is distant or small. Fitts measured arm movements with a stylus and found that movement difficulty grows with `log2(2D/W)`, where `D` is distance and `W` is target width.

Two practical results follow:
- **Enlarging a tiny target helps most.** Because the curve is logarithmic, each doubling of size saves roughly equal time, and small targets cause most misses.
- **The law governs speed, not safety.** Make frequent, safe actions large and close. Make destructive actions slower to hit intentionally.

## Minimum sizes (verified December 2026)

| Platform | Target | Minimum |
|---|---|---|
| iOS, iPadOS, watchOS | 44 × 44 pt | 28 × 28 pt |
| macOS | 28 × 28 pt | 20 × 20 pt |
| visionOS | 60 × 60 pt | 28 × 28 pt |
| Android (Material) | 48 × 48 dp, with 8 dp between targets | |
| Web, WCAG 2.2 | 44 × 44 CSS px (AAA, 2.5.5) | 24 × 24 CSS px (AA, 2.5.8), with exceptions for spacing, inline links, and others |

- The **hit area** can exceed the visible icon. Placing a 24 dp icon inside a 48 dp hit target is standard practice.
- Use the platform unit and verify both width and height.
- On the web, a 16 px icon can pass AA via the spacing exception. A 24 px circle centered on it must touch no other target or exclusion circle. In a row of small icons, space centers at least 24 px apart. Padding each icon to 24 × 24 px passes directly.
- Apple's 28 pt is a minimum control size. Apple's Buttons guidance still recommends a hit area of at least 44 pt (60 pt on visionOS).

## How to apply Fitts's Law

1. List the three most frequent actions on the screen, and verify they are the easiest to hit.
2. Place the next likely action near the previous one. The pointer's current position is the closest target, which is why context menus work well.
3. Separate destructive actions using distance, a different screen area, or an undo flow.
4. Enlarge the hit area before redesigning the layout.
5. On touch screens, place frequent controls within thumb reach and away from the outer edge.

**Screen edges** act as infinite-width targets for a mouse because the edge stops pointer movement. This effect requires a full-screen or docked window, no adjacent display on that side, and a hit area reaching the last pixel. It does not apply to touch screens or web pages inside a window.

## Limits

- The law assumes users already know where the target is. Finding, reading, and scrolling to a target are separate problems.
- For fingers on small targets, the simple formula is too lenient. In one study, finger taps missed a 4.8 mm target roughly 25% of the time (Bi et al., 2013). Taps missed a 7.2 mm target roughly 7% of the time.
- If every control is large, nothing stands out.

## Key questions to surface

1. How large is the hit area in the platform unit, in both width and height?
2. What sits next to the target, and what happens if a user hits it by mistake?
3. How far is the target from where the hand or pointer already rests?
4. Does the target remain usable with larger text on the smallest supported screen?

Sources: [Fitts 1954](https://www.cs.princeton.edu/courses/archive/fall08/cos436/FittsJEP1954.pdf), [Tognazzini](https://www.asktog.com/columns/022DesignedToGiveFitts.html), [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Material](https://m3.material.io/foundations/designing/structure), [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [Bi et al.](https://www3.cs.stonybrook.edu/~xiaojun/pdf/FFitts.pdf)
