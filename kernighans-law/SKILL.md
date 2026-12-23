---
name: kernighans-law
description: >-
  Apply Kernighan's Law when code is clever, dense or hard to debug: nested ternaries, long regexes, one-liners, tricks,
  generated code nobody fully follows. Trigger on "this clever solution", "look at this one-liner", "why is this code so hard
  to debug?", or a review where the author cannot explain a line. Judges directness, not length.
---

# Kernighan's Law

> "Everyone knows that debugging is twice as hard as writing a program in the first place. So if you're as clever as you can be when you write it, how will you ever debug it?"
> — Brian Kernighan and P. J. Plauger, *The Elements of Programming Style*, 2nd ed., 1978, ch. 2 (1st ed. 1974)

## The core idea

Debugging asks more of you than writing did: you must hold what the code does and what it should do in your head, usually under pressure. Code written at the limit of your ability leaves no room for that. Write below your limit in code that other people will have to fix.

"Twice as hard" is a figure of speech, not a measurement.

## Clever or just short?

The book's advice is "Say what you mean, simply and directly", and it cuts both ways. The same pages replace a ten-line minimum-of-three with one library call. Length is not the measure.

- **Direct:** the code states the intent, uses the library function that exists, and reads once from top to bottom.
- **Clever:** the reader has to run it in their head to learn what it does.
- **Padded:** ten lines where one well-known call would do. That is also hard to trust.

## Evidence

- Small patterns such as an assignment used as a value, `?:`, `i++` inside an expression and reliance on operator precedence made programmers misread short C snippets. Removing them raised correct answers from 47% to 73% (Gopstein et al., 2017).
- In Stack Overflow's 2025 survey, 66% of developers named AI answers that are "almost right, but not quite" as a frustration, and 45% said that debugging AI-generated code takes longer. The person debugging it never wrote it, so the law applies in full.

## How to apply it

1. **Name the line and the reader's problem**, for example "the third branch only runs when both flags are unset, and nothing says so". "Too clever" alone is not a finding.
2. **Offer the direct version**: a named intermediate value, an early return, a lookup table, a parser instead of a long regex, the library function.
3. **If the trick must stay**, contain it in one function with a name, a test, and a comment that says why. A good one: "Compare in constant time: an early exit would leak how many characters matched." A restatement of the code is not a reason.
4. **When it is already broken**, reproduce the bug with a failing test first, then simplify under that test. Rewriting first can hide the bug or move it.
5. **Do not merge generated code that you could not debug.** Ask for a simpler version, or for the explanation as a comment and a test.

## When cleverness is fine

- A measured hot path (see `knuths-optimization-principle`), contained and tested.
- An idiom that everyone in this codebase already knows. Familiar is not clever.
- Learning projects: working at your limit is how the limit moves.

## Key questions to surface

1. Could someone other than the author find a bug here at 2 a.m.?
2. Which line needs explaining, and can a name or a test explain it?
3. Is there a standard function for this?
4. What does the cleverness buy, and is that measured?

Sources: *The Elements of Programming Style*, 2nd ed., p. 10, [Gopstein et al.](https://ssl.engineering.nyu.edu/papers/gopstein_atoms_fse_2017.pdf), [Stack Overflow 2025](https://survey.stackoverflow.co/2025/ai)
