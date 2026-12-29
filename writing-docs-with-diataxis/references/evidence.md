# Evidence, confidence, and audit log

This file records the evidence base for `SKILL.md` and `references/types.md`. It rests on two sources:

- A 101-agent deep-research run (19 sources, 70 claims; top 25 verified with 3 votes each). 23 confirmed, 2 refuted, and 8 survived synthesis.
- Direct reading of `diataxis.fr` pages on 2026-10-17. Pages read: `home`, `start-here`, `compass`, `map`, `tutorials`, `how-to-guides`, `reference`, `explanation`, `tutorials-how-to`, `reference-explanation`, `how-to-use-diataxis`, `application`, `foundations`, `quality`, and `colophon`.

The `diataxis.fr` pages are the authority for all rules in `types.md`.

## Source keys (used in SKILL.md)

| Key | URL |
| --- | --- |
| Home | https://diataxis.fr/ |
| Start | https://diataxis.fr/start-here/ |
| Compass | https://diataxis.fr/compass/ |
| Map | https://diataxis.fr/map/ |
| Workflow | https://diataxis.fr/how-to-use-diataxis/ |
| Application | https://diataxis.fr/application/ |
| Tutorials | https://diataxis.fr/tutorials/ |
| How-to | https://diataxis.fr/how-to-guides/ |
| Reference | https://diataxis.fr/reference/ |
| Explanation | https://diataxis.fr/explanation/ |
| Tut-vs-how-to | https://diataxis.fr/tutorials-how-to/ |
| Ref-vs-expl | https://diataxis.fr/reference-explanation/ |
| Quality | https://diataxis.fr/quality/ |
| Colophon | https://diataxis.fr/colophon/ |

## Solid (primary source, read directly)

- Authorship; four needs and four forms; content, style, and architecture (Home, Colophon).
- Compass table and two questions (Compass); the question each type answers and the lesson, recipe, description, and discussion analogies (Map).
- Keep types distinct and link between them; blurring boundaries is a root cause of problems (Start, Map).
- Choose, assess, decide, and do loop; guide-not-plan; no empty structures; structure forms from the inside (Workflow).
- Per-type principles, language patterns, and naming rules (Tutorials, How-to, Reference, Explanation).
- Tutorial versus how-to is study versus work, not basic versus advanced (Tut-vs-how-to); reference versus explanation rules of thumb (Ref-vs-expl).
- Structuring documentation around product features rarely succeeds; reference architecture mirrors the product (Map, Reference, Quality).

## Weaker (use with care)

- Benefits (findability by goal, serving beginners and experts, preventing muddling) and the "opinionated" caveat come from one Oct 2023 practitioner blog (`idratherbewriting.com`). Confidence: medium.
- Flat mixed READMEs are common in skill repositories: one community repository (`github.com/ebal/AI-Skills`) shows this pattern. Confidence: medium (observation, not a rule).
- "Write the description in terms of tasks and trigger words" comes from one undated blog (`metavert.io/how-to-write-a-SKILL.md`). Confidence: low.
- ">99% of SKILL.md files contain a 'skill smell'" comes from a July 2026 arXiv preprint (`2607.01456`). It is not peer reviewed and uses an author-defined detector on an unclear sample. Treat it as suggestive only.
- Older write-ups (such as Canonical's 2021-era post and agent-skill listings on `skills.sh`) may use Divio-era wording. The colophon states that Procida still agrees with most of the Divio-era presentation, but notes aspects that he now thinks he got wrong. Prefer `diataxis.fr`.

## Research-run refutations, explained

The research run refuted two claims 0-3, both sourced to a Medium article: how-to guides "omit unnecessary explanation" and reference/explanation wording. The primary pages state the same substance (How-to: "no digression, explanation, teaching"; Reference: "Describe and only describe"). Therefore, the refutation concerned what that Medium article said, not the rule itself. The run did not confirm per-type rules, so `types.md` takes them from the primary pages.

## Not Diátaxis (this repo's judgment or other guidance)

- Any directory layout: Diátaxis does not impose implementation constraints and names no layout (Home).
- `SKILL.md` authoring advice: `skill-creator` guidance and the blog above.
- Whether an agent-facing `SKILL.md` follows Diátaxis, and how types interact with progressive disclosure: no source addresses these questions.

## Audit log (assumptions checked against the pages, 2026-10-17)

Six first-draft assumptions were wrong or unsupported, so the author re-sourced every section.

| # | Assumption | Finding | Fix |
| --- | --- | --- | --- |
| 1 | "Canonical names are fine in navigation" | No source. Only: compass terms are used flexibly; explanation may be called Discussion, Background, Conceptual guides, or Topics | Replaced with the sourced naming rule |
| 2 | "Strong guideline, not a rigid bucket scheme" (from a blog) | Workflow page: Diátaxis prescribes a structure, yet you build it incrementally | Reworded to "prescribes a structure, formed from the inside" |
| 3 | Titles: "noun for reference, outcome for tutorial" | Unsourced. Sourced: "How to..." (how-to), "About..." (explanation), tutorial example "Let's create a simple game in Python" | Checklist re-tagged; reference naming marked judgment |
| 4 | "Research/Diátaxis says nothing about architecture" | Home: covers architecture (how to organize it); Map: feature-based structure rarely works; no directory layout named | Added the architecture rules; kept layout as judgment |
| 5 | Quote "select the options and press Deploy" | Source: "select the appropriate options and press Deploy" | Corrected |
| 6 | Table implying tutorial = basic, how-to = advanced | Tut-vs-how-to: that is a named conflation; the axis is study vs work | Table rewritten with the source's rows; basic-vs-advanced note added |

The audit also corrected a half-quoted compass sentence and a paraphrase ("X is defined in...") that had appeared as a language pattern.

## Other sources

- https://canonical.com/blog/diataxis-a-new-foundation-for-canonical-documentation
- https://idratherbewriting.com/blog/what-is-diataxis-documentation-framework
- https://github.com/ebal/AI-Skills
- https://metavert.io/how-to-write-a-SKILL.md
- https://arxiv.org/abs/2607.01456
