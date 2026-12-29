---
name: writing-docs-with-diataxis
description: Write, restructure, or audit documentation with the Diátaxis framework (tutorial, how-to guide, reference, explanation). Use when you write or reorganize a README, documentation site, or docs for a repository or skill collection; when a page mixes teaching, instructions, specifications, and background; or when a user asks where content belongs, why a README is messy, how to write a getting-started guide, how to document a skill, CLI, or API, or mentions Diátaxis, Diataxis, docs structure, or docs information architecture.
---

# writing-docs-with-diataxis

Every section below ends with `Source:` tags. Keys resolve to `diataxis.fr` pages in the list at the bottom. The `evidence.md` file states how strong each source is. Content tagged `[repo judgment]` is not Diátaxis; do not present it as Diátaxis.

Diátaxis (Daniele Procida) solves problems of documentation content (what to write), style (how to write it), and architecture (how to organize it). It identifies four distinct user needs and four corresponding forms of documentation. Crossing or blurring these boundaries causes most documentation problems. Most documentation problems put two user needs on one page.
Source: [Home] [Start] [Map] [Colophon]

## 1. The compass: classify before you write or edit

Ask two questions about the content or about what the reader needs:

1. **Action or cognition?** Does the content inform what the user *does* (practical steps) or what the user *knows* (theoretical knowledge)?
2. **Acquisition or application?** Is the user at *study* or at *work*?

| If the content... | ...and serves the user's... | ...it is |
| --- | --- | --- |
| informs action | acquisition of skill | a **tutorial** (a lesson; learning-oriented) |
| informs action | application of skill | a **how-to guide** (a recipe; goal-oriented) |
| informs cognition | application of skill | **reference** (a description; information-oriented) |
| informs cognition | acquisition of skill | **explanation** (a discussion; understanding-oriented) |

Test the content by the question that the reader asks:

- **Tutorial:** "Can you teach me to...?"
- **How-to guide:** "How do I...?"
- **Reference:** "What is...?"
- **Explanation:** "Why...?"

Use the compass terms flexibly while you find your bearings. Apply the compass to a whole page or to a single sentence. Run this check when you feel doubt, because intuition can give an immediate answer that is wrong.
Source: [Compass] [Map] [Start]

## 2. Write to the type (one-screen version)

Full principles, language patterns, and checklists are in `references/types.md`. Read the section for the type that you write.

- **Tutorial:** A lesson where the learner learns by doing something meaningful and achievable. The writer holds almost all responsibility for success. State the destination ("In this tutorial we will..."), not "you will learn...". Give a visible result at every step and narrate what to expect. Minimize explanation to one clause and a link. Stay concrete, ignore options and alternatives, and test the steps by watching real users do them.
- **How-to guide:** Directions for an already-competent user with a real goal ("how to configure reconnection back-off policies"). Define it by the user's task, not by what a tool can do. Include action only, with no teaching or digression. Favor practical usability over completeness. Branch where needed ("If you want x, do y") and prepare the user for the unexpected. Start the title with "How to...".
- **Reference:** Neutral, austere, authoritative description of the machinery, led by the product. Mirror the structure of the product, use standard patterns, give short examples, and state warnings. Describe and only describe; link out for instruction and explanation.
- **Explanation:** Discussion that deepens understanding through context, reasons, history, alternatives, opinion, and perspective. Bind it to a topic and imagine "About..." before the title. Do not let it absorb instructions or specifications.
Source: [Tutorials] [How-to] [Reference] [Explanation]

## 3. Rules that matter in practice

- **Keep the types distinct and link between them.** For a tutorial concept, write one sentence ("We use HTTPS for security") and add a link. If a how-to guide needs every option, link to reference. Source: [Tutorials] [Start]
- **Avoid the tutorial-versus-how-to conflation.** Tutorials and how-to guides differ by study versus work, not by basic versus advanced. A tutorial can present complex topics, and a how-to guide can cover basic tasks. A tutorial uses a contrived, single path that is safe to restart. A how-to guide uses the real world, includes forks and branches, and prepares for the unexpected. Source: [Tut-vs-how-to]
- **Separate reference from explanation.** If content is a list or table of facts, it is probably reference. If a reader would read it away from work, it is probably explanation. Keep examples in reference illustrative so they do not expand into explanation. Source: [Ref-vs-expl]
- **Do not organize around product features.** Feature-based documentation rarely succeeds; organize around the four user needs. Reference mirrors the structure of the product. Source: [Map] [Reference]
- **Guide, do not plan.** Diátaxis prescribes a structure, but do not build empty skeletons such as `tutorials/`, `how-to/`, `reference/`, and `explanation/` first. Form the structure from the inside as you improve individual pieces. Source: [Workflow]
- **Follow naming rules.** How-to titles state what they show ("How to integrate application performance monitoring", not "Application performance monitoring"). Explanation titles read as "About...". You can name the explanation section Discussion, Background, Conceptual guides, or Topics. Source: [How-to] [Explanation]
- **Remember that readers do not move in order.** A user can enter anywhere, and their need changes moment to moment. Make each page stand as its own type. Source: [Map]

## 4. Apply Diátaxis to existing docs: the loop

1. **Choose** a small piece of content in front of you. Do not hunt for problems.
2. **Assess** a paragraph or sentence. Determine what user need it serves, how well it serves that need, and whether its language fits.
3. **Decide** the single next action that gives an immediate improvement.
4. **Do** the action, publish or commit it as complete, and repeat the loop.

Publish each small step immediately. Do not batch changes into a large reorganization, and do not tear down docs to restart. Documentation is never finished, but it can always be complete. Applying Diátaxis exposes gaps. Reference that mirrors the code reveals missing features. Removing explanation from a tutorial reveals missing steps. Do not wait to understand everything before you start.
Source: [Workflow] [Quality] [Application]

## 5. Common failures to check for

- A page that mixes tutorial, philosophy, parameter listing, and troubleshooting (a typical flat README). [Start] [Map]
- A "tutorial" that is a how-to guide, or a how-to guide that tries to teach. [Tut-vs-how-to]
- A tutorial loaded with explanation, choices, or alternatives, or one that does not work reliably. [Tutorials]
- A how-to guide defined by tool operations ("select the appropriate options and press Deploy") instead of a user goal. [How-to]
- A how-to guide titled like a feature instead of a goal. [How-to]
- Reference with instruction, opinion, or digressions, or auto-generated reference treated as complete documentation. [Reference]
- Explanation scattered across other sections, or explanation that absorbs instructions and specifications. [Explanation]

## 6. Documenting a skills repository

Read `references/skills-repo.md` for this repository or any collection of agent skills. Its README-section-to-quadrant mapping applies the compass. Its layout and `SKILL.md` rules carry origin tags: `[diataxis.fr]`, `[skill-creator]`, or `[repo judgment]`.

## Workflow when asked to "document X" or "fix the docs"

1. Read the existing documentation. List each section or page with its quadrant in a quick table using the compass rather than intuition.
2. Name mixed pages and unmet user needs. Do not create empty pages for missing quadrants.
3. Run the loop (Section 4) on the highest-value piece first. Make real edits, not only a plan.
4. For each moved or new piece, verify three checks. Confirm a single type, matching language and title, and links instead of repeated explanation.
5. Report what changed and what remains, ranked by priority.

## Sources (diataxis.fr, fetched 2026-10-17)

- [Home] https://diataxis.fr/ · [Start] /start-here/ · [Compass] /compass/ · [Map] /map/ · [Workflow] /how-to-use-diataxis/ · [Application] /application/
- [Tutorials] /tutorials/ · [How-to] /how-to-guides/ · [Reference] /reference/ · [Explanation] /explanation/
- [Tut-vs-how-to] /tutorials-how-to/ · [Ref-vs-expl] /reference-explanation/ · [Quality] /quality/ · [Colophon] /colophon/
