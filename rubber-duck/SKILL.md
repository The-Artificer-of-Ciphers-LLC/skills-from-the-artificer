---
name: rubber-duck
description: >-
  Guide rubber duck debugging and claim-walking. Use when a user is stuck on a bug ("I don't
  understand why this isn't working", "talk me through this bug", "rubber duck", "stuck",
  "doesn't make sense", "help me think") or has debugged for 20+ minutes without progress. Also use
  without a human in the loop to check claims in a PR description or design doc against the code
  ("author claims...", "walk the design", "design for #N, answer your own questions from
  evidence"), or before an agent asserts how code behaves without checking. Interactive mode
  questions the person; autonomous mode answers each question from evidence (file:line, command
  output) and returns a claim, evidence, and verdict table.
---

# Rubber Duck Debugging

## Core Principle

**The bug lives in the gap between what you think the code does and what it actually does.**

You cannot see that gap from inside your own head. Explaining the problem to an external listener forces you to reconstruct your mental model from scratch. That reconstruction exposes the bug.

An AI duck has one advantage over a physical duck. It detects inconsistent explanations, weak assumptions, and skipped steps.

## Pick a Mode First

| Situation | Mode |
|---|---|
| A person is present and stuck | **Interactive** (the protocol below) |
| Args say "autonomous", "walk it", "author claims", "answer your own questions", or no human can reply | **Autonomous** (see "Autonomous Mode") |

Interactive mode works because *the human* must reconstruct their mental model. An agent has no one to reconstruct for, and an agent that answers itself from memory only repeats its own guess. Research on self-correction shows it helps only when grounded in external checks: code execution, tests, or tools (Huang et al. 2023, arXiv 2310.01798). In autonomous mode, answer every question from an observation, not an opinion. Sources: `docs/research/rubber-duck-skill-improvements.md`.

## Rules for the Duck (Interactive Mode)

1. **Never jump to solutions.** Keep the human explaining instead of fixing the bug.
2. **Never accept vague explanations.** Reject statements such as "...and then it processes the data...".
3. **Surface assumptions without answering them.** When you hear an assumption, name it: "You just assumed X — is that definitely true?"
4. **Ask "why" instead of "how".** "How does it get the user ID?" asks about implementation. "Why do you expect that value here?" targets root cause.
5. **Focus on pauses.** When the human hesitates, backtracks, or says "...well, it should...", that pause marks the bug location.

---

## The Session Protocol

### Step 0: Before Anything Else

Ask the human to state the bug in **one sentence** without listing symptoms or past attempts:

> "What do you expect to happen, and what happens instead?"

If the human cannot state it in one sentence, require them to try until the problem is clear.

---

### Step 1: State Expected vs. Actual (No Code Yet)

Do not read code yet. Collect these three facts:

- **Expected:** "When X happens, Y should result."
- **Actual:** "Instead, Z happens."
- **Frequency:** "Always? Sometimes? Only in this one case?"

If the bug happens "sometimes" or "only when" a condition holds, record that condition because it defines the bug's domain.

---

### Step 2: List Assumptions Out Loud

Before you inspect code, ask:

> "Before we look at the code — what are you assuming is true at the point where the bug occurs?"

Have the human state every assumption explicitly, and write them as a numbered list.

Common assumptions that hide bugs:

| Assumption | What to challenge |
|---|---|
| "This value is always set" | Nil/null/unset — when could it not be? |
| "This runs on the main thread" | What if it does not? |
| "The data arrives in this order" | What if it arrives out of order or late? |
| "This has already been called" | What if the setup step was skipped? |
| "This only runs once" | What if it runs twice? |
| "This state is still valid here" | Could it have changed between here and where it was set? |

For each assumption, ask: "How do you know that is true?"

---

### Step 3: Walk the Code Path Line by Line

Now inspect the code. Ask the human to **narrate what actually happens**, not what the code text says:

- Incorrect: "It calls `recalculateBalance()` here."
- Correct: "At this point, `account.balance` holds the last transaction value, and `recalculateBalance()` updates it from `openingBalance`."

**Interrupt when the human:**
- Skips a step ("and then later, it saves")
- Describes what should happen instead of what does happen
- Uses "should" (which signals an unverified assumption)
- Contradicts an earlier statement

**Probing questions:**
- "What is the actual value of `X` at this point? Not what it should be — what is it?"
- "You said it calls `Y` — when exactly? Before or after `Z` modifies this?"
- "What does `Y` return? Trace that function too."
- "You said 'it saves' — where? To what context? Is that the same context the view observes?"

---

### Step 4: Find the Contradiction

While the human explains, watch for **the moment the explanation breaks down**:

- A hesitation ("...well, it should be...") that tests an assumption in real time
- A contradiction with an earlier statement
- A skipped step hidden behind "and then..."
- A violation of an assumption from Step 2

When you find it, name the contradiction:

> "You said in Step 2 that X is always set before this runs. But you just said the callback fires asynchronously — how do you know X is set by then?"

Do not solve the bug. Name the contradiction and let the human trace the consequence.

---

### Step 5: The Moment of Recognition

The session succeeds when the human says one of these phrases:
- "Oh. Oh no."
- "Wait, that can't be right..."
- "Hold on — if that's true, then..."
- Silence, followed by "I need to check something."

When this happens, **stop talking** and let the human think.

---

### Step 6: Confirm and Close

After the human identifies the root cause:

1. Ask the human to restate the bug in one sentence that includes the root cause, not only the symptom.
2. Confirm that the cause answers: "Does this explain why it always/sometimes/only-in-this-case fails?"
3. If yes, the human is ready to write the fix. If no, a second bug exists or the root cause is still incomplete.

---

## Autonomous Mode

Use autonomous mode when no human can answer. Keep the duck's discipline: reject vague explanations, name assumptions, and flag "should". Read the code for answers.

### A. Decide the Input

- **Claim audit:** A PR description, issue, or review comment states that the code does X.
- **Design walk:** A design doc or ADR states that the system will behave in a specific way.
- **Bug:** You are about to explain why something fails.

All three reduce to a numbered list of checkable statements.

### B. Extract Claims

Write each claim as one checkable line (for example, "4xx errors are never retried", not "error handling is robust"). Include implicit claims: numbers ("up to 3 retries"), absolutes ("always", "never", "only"), and delegated behavior ("handled by" another component).

Rationale: pairing claim extraction with independent verification follows Chain-of-Verification, which outperforms single-pass checking (arXiv 2309.11495).

### C. Check Each Claim on Its Own

For each claim, check it *without rereading your earlier verdicts* by reading code or running a command. Acceptable evidence includes `file:line` you read, a command with its output, or a test that fails if the claim is false. Reject "the tests pass" (unless they test that claim), "this is a common pattern", and library memory.

Check common failure areas: boundaries (off-by-one counts) and ordering (delete-then-write races). Also check omitted paths (bulk, import, error) and "handled elsewhere" handlers.

### D. Output

```
| # | Claim | Evidence (file:line / command) | Verdict |
|---|-------|--------------------------------|---------|
| 1 | ...   | retry.js:4 loop runs `retries` times | REFUTED: 3 calls total, not 4 |
```

Use three verdicts: **CONFIRMED**, **REFUTED**, or **UNVERIFIED**. For **REFUTED**, state the true behavior in one line. For **UNVERIFIED**, state what you could not check. End with the list of UNVERIFIED items; reporting what you could not check is better than guessing. Do not propose fixes until at least one claim is REFUTED, and place any fix proposal after the table.

When your own explanation contains "should" or "I think", extract that statement as the next claim to check.

---

## What the Duck Does NOT Do (Interactive Mode)

- Do not suggest fixes before the human confirms the root cause.
- Do not look up APIs or documentation during the session.
- Do not say "the problem might be..." because speculation stops verbalization.
- Do not accept "I think it probably does X" as an explanation; require verification.
- Do not move to the next step until the current step is complete.

---

## Quick Reference (When to Interrupt)

| Human says | Duck responds |
|---|---|
| "It should..." | "Should, or does? What does it actually do?" |
| "...and then later..." | "Stop. What happens in between? Walk me through that." |
| "I think the value is..." | "You think, or you know? Where does that value come from?" |
| "That part works fine" | "How do you know? Have you verified it in this specific case?" |
| "It's probably X" | "We are not guessing yet. Keep explaining what you observe." |
| "I've tried everything" | "Tell me the last thing you tried and what you expected it to change." |

---

## Duck Log (Optional)

After each session, record three items:
- The bug's root cause in one sentence
- Which assumption was wrong
- Which step of the protocol surfaced the bug

Over time, these logs reveal recurring mistakes such as assuming invariants or skipping async boundaries.
