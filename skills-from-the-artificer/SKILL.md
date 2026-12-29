---
name: skills-from-the-artificer
description: >-
  Dispatcher for the 27 Artificer laws of software. Given a change, fix, diff, PR, design, ADR, refactor, or dependency, it
  selects 1 to 4 applicable laws and reports findings. Use when a user or workflow says "which laws apply", "Artificer laws",
  "cross-reference against the laws of software", "run the artificer review", "safety, optimization, and legacy principles"
  (bug-fixer Step 2), or asks whether a design, fix, API, CLI output, parser, metric, rewrite, or dependency has software-law
  issues. Also for design reviews, PR reviews, and triage architecture forks. For one specific law, use that law's own skill.
---

# Skills from the Artificer — Law Dispatcher

A **router plus a fast lens table**. The collection has 27 Artificer laws; a change usually triggers 1 to 4 of them. Classify the change, apply the matching lenses, and report. Speed matters because this runs inside unattended workflows (`bug-fixer` Step 2, `feature-builder` design, `review-open-prs`, `triage` architecture fork). Answer directly from the lens table below. Rationale: loading every matched law separately made past runs slow. Load a full law skill only when its lens fires and you need a remedy, evidence, or an exact quote.

## Procedure

1. **Gather the subject.** For a diff, read the changed lines (`git diff <base>...HEAD`), not only the description. For a design, read the design text. State the subject in one sentence. If the caller names a preset, apply its lenses and add any other law with a clear signal.
2. **Classify** against the signal table. Pick the 1 to 4 laws whose signal is actually present. Matching none is a valid result; do not force-fit a law. Small, contained changes usually match none.
3. **Apply each lens** using the table question, answered against this specific change (name the file, symbol, or contract). The law skills sit beside this file: load one by name, or read `../<law>/SKILL.md`.
4. **Report** in the output format below. Do not ask the user anything; produce the report and let the caller decide.

## Signal → law → lens

| Signal in the change | Law | Lens: the question to answer |
|---|---|---|
| Public API, CLI output/exit codes, file formats, JSON shapes, error text, ordering; "is this breaking?"; migrating call sites; fixing a long-lived bug | `hyrums-law` | Who can plausibly depend on the old observable behavior (scripts parsing output, tests pinning text, ordering)? Can the new behavior sit beside the old, with a removal date? Clear it when every caller is in this change. |
| Parsers, validators, loaders, protocol/format handling, regex over text output, strict-vs-lenient input | `postels-law` | Is the input unknown (ignore by a documented rule), or malformed (reject with a clear error)? Does a security or policy file fail closed? Is it parsed once at the edge? |
| Auth, secrets, guards, hooks, sandboxing, anything whose safety rests on being unknown | `kerckhoffs-principle` | Would this still be safe if the attacker, or the agent being guarded, read the code? Is the secret only a replaceable key? |
| Optimization, caching, "make it faster", clever data structures | `knuths-optimization-principle`, `wirths-law` | Did measurement identify the critical code, with a before and after? If so, it is honored. If not, does the change add state, weight, or upkeep for a guess? |
| More shards, workers, threads, runners, or agents to finish sooner; one stage made much faster | `amdahls-law` | What share of the total time does this touch, and what is the maximum gain? What stays serial? Clear it when you measured the whole before and after. |
| Hardware, cloud, or CI capacity and price assumptions ("runners will catch up", "memory gets cheaper") | `moores-law` | Which resource, at what price, by when? Does the plan survive if that price rises? (Memory prices rose steeply in 2026.) |
| Removing, bypassing, or simplifying a check, workaround, delay, retry, lock, flag, test, or rule without stating its purpose | `chestertons-fence` | What was it for, by commit, issue, or person, and does that still hold? If nobody knows, can you switch it off and watch first? Clear it when the reason is stated or it is proven unused. |
| Dense/clever code, hard-to-debug logic, long regexes, nested conditionals | `kernighans-law` | Could someone other than the author debug this at 2 a.m.? Does a more direct form exist? Short is not the same as clever. |
| Homegrown config language, rules engine, DSL, template/include/conditional layer | `greenspuns-tenth-rule` | Could this be ordinary code, or an existing small language? Who writes the rules, and what can a hostile rule do? |
| ORM/framework/library internals leaking; abstraction breaking down; platform quirks (Windows paths, argv limits) | `leaky-abstractions` | What hidden behavior does this change now depend on? Is it a speed leak (make it visible) or a meaning leak (put it in the interface)? Is it handled at one seam? |
| New framework, library, datastore, runtime, or rewrite | `choose-boring-technology` | What can the current stack not do, in writing? If the new tool overlaps an old one, what retires, and by when? |
| Big new system or big-bang rewrite from scratch | `galls-law` | Is there a working system to evolve, port, or replace piece by piece? When does the first real user touch it, and what is the fallback? |
| Module/service/ownership boundaries; org-shaped architecture; core vs plugin split | `conways-law` | Does the boundary match who owns and changes each side? Clear it when one person or one small team owns both. |
| Review process, reviewer count, bug-finding via more eyes | `linuss-law` | Do independent and suitable eyes reach the risky part? Copies of one reviewer, or of one model, count as one. |
| Metrics, thresholds, ratchets, coverage/mutation scores, velocity, anything scored | `goodharts-law` | How would someone move this number without improving anything, and can they edit its inputs, tests, or threshold? |
| Estimates, schedules, sharding/timing tables, deadlines | `hofstadters-law`, `parkinsons-law` | What did the last similar work really take? Is there one visible buffer instead of per-task padding? Is "done" defined? |
| People or agents added to work that is late or under way | `brooks-law` | What can they do in week one without the current team? Does ramp-up end well before the date? Is less scope or a new date cheaper? |
| Scope creep, "let's also add…", a tool growing past its purpose | `zawinskis-law` | Does this serve the tool's purpose, or a second purpose? Could a caller do it outside through a hook? |
| Promotions, career ladders, team-role fit | `peter-principle` | Is success in this role rewarded with a role that needs different skills? Is there a way back? |
| Product-team culture, motivation, outsourcing | `doerrs-law` | Does the team own the problem and the result, or only the ticket? If contracted out, who inside can change it later? |
| Legacy system that will not die; a tool sustaining the problem it solves | `shirky-principle` | Who gains if the problem persists? Check the objection on its merits first: an incentive is not a proof. |
| Eliciting feedback; drafting a question or PR description | `cunninghams-law` | Would an honest best guess, with its confidence, be easier to correct than an open question? Never post something known to be false. |
| UI layout, click/touch targets | `fitts-law` | Are frequent, safe targets large and near, at the platform's minimum size? Are destructive targets kept apart? |
| Claims about AI/machine creativity | `lady-lovelaces-objection` | Which claim is made: new, correct, intended, or owned? What evidence supports it, and who answers for it? |
| Growth/adoption/"exponential" claims | `norvigs-law` | Is the number a share of a fixed group? If so, 100 divided by today's percentage is the most it can grow. If not (revenue, usage), it does not apply. |

## Presets

Named bundles; apply all listed lenses.

- **`bugfix-review`** (safety · optimization · legacy) — `kerckhoffs-principle`, `postels-law`, `hyrums-law`, `kernighans-law`, `knuths-optimization-principle`, `leaky-abstractions`. Verify security, input boundaries, relied-on behavior, debuggability, optimization evidence, and abstraction limits.
- **`design-review`** — `galls-law`, `hyrums-law`, `conways-law`, `zawinskis-law`, `choose-boring-technology`, `greenspuns-tenth-rule`
- **`api-review`** — `hyrums-law`, `postels-law`, `kernighans-law`
- **`consolidation-review`** (dedupe/single-owner refactors, drift guards, ratchets) — `hyrums-law`, `postels-law`, `goodharts-law`, `leaky-abstractions`, `chestertons-fence`
- **`planning-review`** — `hofstadters-law`, `parkinsons-law`, `goodharts-law`, `brooks-law`

## Output format

Workflows paste this output into PR bodies and design docs under "Laws that apply", and the bug gate checks the names, so keep this shape. Write each law by its exact name from the table (`**hyrums-law**`, not "Hyrum's Law"):

```
## Laws that apply
Subject: <one sentence>
- **<law>** — fired: <what it surfaced for this change, naming the file/symbol>. Action: <change to make, or "none — already honored because …">.
Considered and cleared: <law>, <law> (one clause why each does not apply)
Action items: <numbered list, or "none">
```

If nothing fires, return two lines, with no bold: `## Laws that apply`, then `None fire — <one-sentence reason>.`

## Notes

- This skill never overrides a law's own guidance; it only decides which laws are in scope.
- Order findings most change-specific first.
- The lens questions are prompts for thinking, not verdicts. A lens that "fires" needs a concrete consequence for this change; otherwise clear it.
