# Diátaxis for a skills repository

A skills repository contains one directory per skill, each with a `SKILL.md`. It has two audiences: humans who browse and install skills, and the model that reads `SKILL.md`. Diátaxis governs the human-facing documentation.

**Origin tags used below:**
- `[dx]`: stated by `diataxis.fr` (page named).
- `[compass]`: derived by applying the compass to this repository's content.
- `[sc]`: `skill-creator` guidance, not Diátaxis.
- `[judgment]`: this repository's own choice, unverified.

Diátaxis does not impose implementation constraints (https://diataxis.fr/), so folder names and file layout are always `[judgment]`.

## Map the usual README sections

A typical skills README is one flat file (observed in one community repository; see `evidence.md`). The classification column is `[compass]`, and the destination column is `[judgment]`. Split or link sections as shown below:

| Typical section | Quadrant | Where it belongs |
| --- | --- | --- |
| "What are skills / why host them" | Explanation | `docs/explanation/` page ("About skills"), one-paragraph pitch in README |
| Skills catalog table (name, what it does) | Reference | README table or `docs/reference/catalog.md`; one line per skill, same shape every row |
| SKILL.md frontmatter and layout spec | Reference | `docs/reference/skill-format.md` |
| `evals.json` schema | Reference | `docs/reference/evals.md` |
| "Install with the CLI" / "copy manually" | How-to | `docs/how-to/install-skills.md` (goal-titled, branches for global vs project) |
| Installing skills that ship agents or hooks | How-to | One how-to per variant, linked from the install page |
| "Create your own skill" | Tutorial (first skill) + How-to (specific tasks) | Tutorial: build one tiny skill end to end. How-tos: add an eval, add a hook, publish |
| "How skills work / why triggers matter" | Explanation | `docs/explanation/how-skills-trigger.md` |
| Design notes, research (`docs/research/`) | Explanation | Keep; link from the pages they justify |
| Per-skill hook/agent `README.md` | Mixed, usually how-to + reference | Install steps as how-to, config keys as reference; keep short |

Do not create these folders ahead of content `[dx /how-to-use-diataxis/]`. Create a page only when you move or write real material into it. A documentation tree with some missing quadrants is acceptable `[judgment]`.

## Where material tends to land [judgment]

Diátaxis states that you should organize documentation around the four needs (https://diataxis.fr/). It also states that structure forms as pieces improve (`/how-to-use-diataxis/`). It names no directory layout; the tree below is a suggestion:

```
README.md                 # pitch, catalog (reference), 3 quick links
docs/
  tutorials/              # write-your-first-skill.md
  how-to/                 # install-skills.md, add-evals.md, publish.md
  reference/              # skill-format.md, evals.md, catalog.md
  explanation/            # how-skills-trigger.md, why-laws-pack.md
```

Keep `README.md` as the front door `[judgment]`. Include a summary, the catalog table, and goal links ("Install", "Write a skill", "Look something up", "Understand why"). Keep install commands in one place and link to them elsewhere so they do not drift. Linking instead of repeating is `[dx /tutorials/, /how-to-guides/]`; the drift rationale is `[judgment]`.

## Publishing checklist

Verify each check for every page that you publish:

- [ ] Assign the page to one quadrant `[dx /map/]`. Start how-to titles with "How to <goal>" `[dx /how-to-guides/]`. Frame explanation titles as "About <topic>" `[dx /explanation/]`. State what will be built in tutorial titles, such as "Let's create a simple game in Python" `[dx /start-here/]`. Keep reference titles plain and consistent `[judgment]`.
- [ ] Run tutorial steps from start to finish and verify that the final result matches the stated result `[dx /tutorials/]`.
- [ ] Verify that all commands are copy-pasteable and use real paths in this repository.
- [ ] Keep reference rows in a consistent shape with no narrative text `[dx /reference/]`.
- [ ] Replace repeated explanation with cross-links `[dx /start-here/]`.
- [ ] Verify that each catalog entry matches its `SKILL.md` `description` `[judgment]`.
- [ ] Remove or avoid empty placeholder pages `[dx /how-to-use-diataxis/]`.

## Per-skill docs

- **`SKILL.md` frontmatter `description`:** This field is the main trigger surface read by the model. Write it using tasks and trigger phrases, not features `[one blog, metavert.io; low confidence]`. State what the skill does and when to use it `[sc]`. A slightly pushy tone helps, because skills tend to undertrigger `[sc]`.
- **`SKILL.md` body:** These are instructions for the model. Do not turn the body into a human tutorial `[judgment]`. Keep it under 500 lines, move bulky detail to `references/`, and state when to read each reference file `[sc]`.
- **Human docs for a skill:** If a skill ships hooks or agents, write a short `README.md` `[compass]`. Include an install how-to and a configuration reference table. Put rationale in a linked explanation page, not between install steps `[dx /how-to-guides/]`.
- **Catalog one-liner:** Derive the one-liner from the first sentence of `description` `[judgment]`. Keep it factual because a catalog is reference `[compass, dx /reference/]`.

Evidence note: a flat, mixed README is common among skill repositories. One community repository combined What/Why, structure, catalog, how-to-use, create-your-own, and format specification in one file. The task-and-trigger description advice rests on one blog. The ">99% of SKILL.md files have smells" figure rests on one non-peer-reviewed preprint. See `evidence.md`.
