---
name: fitts-law
description: >-
  Apply Fitts's Law when sizing or placing something people click or tap: buttons, icons, menus, close buttons, toolbars,
  touch targets. Trigger on "is this button too small?", "where should this control go?", "people keep hitting the wrong
  thing", "users miss this link". Gives the current minimum sizes for iOS, Android and the web.
---

# Fitts's Law

> "The time to acquire a target is a function of the distance to and size of the target."
> — Bruce Tognazzini's summary of Paul Fitts, *Journal of Experimental Psychology*, 1954

## The core idea

Reaching a target takes longer when it is far away or small. Fitts measured arm movements with a stylus and found that the difficulty grows with `log2(2D/W)`, where D is the distance and W the size of the target.

Two results matter in practice:
- **Growing a tiny target helps most.** The curve is logarithmic, so each doubling of the size saves about the same time, and small targets also cause most of the misses.
- **It is about speed, not about consequences.** Bigger and closer is right for frequent, safe actions. Make dangerous ones slower to hit, on purpose.

## Minimum sizes (checked December 2026)

| Platform | Aim for | Floor |
|---|---|---|
| iOS, iPadOS, watchOS | 44 × 44 pt | 28 × 28 pt |
| macOS | 28 × 28 pt | 20 × 20 pt |
| visionOS | 60 × 60 pt | 28 × 28 pt |
| Android (Material) | 48 × 48 dp, with 8 dp between targets | |
| Web, WCAG 2.2 | 44 × 44 CSS px (AAA, 2.5.5) | 24 × 24 CSS px (AA, 2.5.8), with exceptions for spacing, inline links and others |

- The **hit area** can be larger than what is drawn. A 24 dp icon in a 48 dp target is normal.
- Use the platform's unit and check both width and height.
- On the web, a 16 px icon can pass AA through the spacing exception: a 24 px circle centered on it must touch no other target, and no such circle around another small target. In a row of small icons, that means centers at least 24 px apart. Padding each to 24 × 24 passes outright.
- Apple's 28 pt is a minimum control size. Its Buttons page still asks for a hit area of at least 44 pt (60 pt on visionOS).

## How to apply it

1. List the three most frequent actions on the screen. Are they the easiest to hit?
2. Put the next step near the last one. The pointer's own position is the closest target of all, which is why context menus work.
3. Keep destructive actions apart: distance, a different place, or an undo.
4. Enlarge the hit area before you redesign the layout.
5. On touch, keep frequent controls within reach of the thumb and away from the very edge.

**Screen edges** work as very large targets for a mouse, because the pointer stops there. That needs a full-screen or docked window, no second display on that side, and a hit area that reaches the last pixel. It does not hold for touch, or for a web page inside a window.

## Limits

- It assumes that people know where the target is. Finding it, reading it and scrolling to it are different problems.
- For fingers on small targets the simple formula is too kind. In one study, taps missed a 4.8 mm target about a quarter of the time and a 7.2 mm target about 7% of the time (Bi et al., 2013).
- If everything is large, nothing stands out.

## Key questions to surface

1. How large is the hit area, in the platform's unit, in both directions?
2. What sits next to it, and what happens if that is hit by mistake?
3. How far is it from where the hand or pointer already is?
4. Does this still hold with larger text, on the smallest supported screen?

Sources: [Fitts 1954](https://www.cs.princeton.edu/courses/archive/fall08/cos436/FittsJEP1954.pdf), [Tognazzini](https://www.asktog.com/columns/022DesignedToGiveFitts.html), [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Material](https://m3.material.io/foundations/designing/structure), [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [Bi et al.](https://www3.cs.stonybrook.edu/~xiaojun/pdf/FFitts.pdf)
