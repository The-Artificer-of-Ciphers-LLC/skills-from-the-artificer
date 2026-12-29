---
name: kernighans-law
description: >-
  Apply Kernighan's Law when code is clever, dense, or hard to debug: nested ternaries, long regexes, one-liners, tricks, or
  generated code nobody fully follows. Trigger on "this clever solution", "look at this one-liner", "why is this code so hard
  to debug?", or a review where the author cannot explain a line. Judges directness, not length.
---

# Kernighan's Law

> "Everyone knows that debugging is twice as hard as writing a program in the first place. So if you're as clever as you can be when you write it, how will you ever debug it?"
> — Brian Kernighan and P. J. Plauger, *The Elements of Programming Style*, 2nd ed., 1978, ch. 2 (1st ed. 1974)

## The core idea

Debugging demands more than writing: you must hold what the code does and what it must do in your head, often under pressure. Code written at the limit of your ability leaves no room for that. Write below your limit in code that other people will fix.

"Twice as hard" is a figure of speech, not a measurement.

## Clever or just short?

The book advises: "Say what you mean, simply and directly". That rule cuts both ways. The same chapter replaces a ten-line minimum-of-three with one library call. Length is not the measure.

- **Direct:** code states the intent, uses an existing library function, and reads once from top to bottom.
- **Clever:** the reader must trace execution mentally to learn what the code does.
- **Padded:** ten lines where one well-known call suffices. Padded code is also hard to trust.

## Evidence

- Assignments used as values, `?:`, `i++` in expressions, and operator-precedence tricks caused programmers to misread short C snippets. Removing those patterns raised correct answers from 47% to 73% (Gopstein et al., 2017).
- In Stack Overflow's 2025 survey, 66% of developers named AI answers that are "almost right, but not quite" as a frustration. Additionally, 45% said that debugging AI-generated code takes longer. The person debugging it did not write it, so the law applies in full.

## How to apply it

1. **Name the line and problem:** explain the flaw (e.g., "the third branch runs when both flags are unset"). "Too clever" alone is not a finding.
2. **Offer the direct version:** propose a named variable, early return, lookup table, parser, or library function.
3. **Contain necessary tricks:** isolate any required trick in one named function with a test and a reason comment. Example: "Compare in constant time to avoid leaking match length." Restating the code is not a reason.
4. **Reproduce bugs before rewriting.** If code is already broken, write a failing test first, then simplify under that test. Rewriting first can hide or move the bug.
5. **Do not merge generated code you cannot debug:** request a simpler version, or require an explanation comment and test.

## When cleverness is acceptable

- A measured hot path (see `knuths-optimization-principle`) that is contained and tested.
- An idiom that everyone in this codebase already knows. Familiar is not clever.
- Learning projects, where working at your limit expands your skill.

## Key questions to surface

1. Could someone other than the author find a bug here at 2 a.m.?
2. Which line needs explanation, and can a name or a test explain it?
3. Does a standard function already exist for this task?
4. What does the cleverness buy, and did anyone measure that gain?

Sources: *The Elements of Programming Style*, 2nd ed., p. 10, [Gopstein et al.](https://ssl.engineering.nyu.edu/papers/gopstein_atoms_fse_2017.pdf), [Stack Overflow 2025](https://survey.stackoverflow.co/2025/ai)
