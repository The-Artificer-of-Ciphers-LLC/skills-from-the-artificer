# Per-type principles (from diataxis.fr)

Source pages (all at `https://diataxis.fr`): `/tutorials/`, `/how-to-guides/`, `/reference/`, `/explanation/`, `/tutorials-how-to/`, `/reference-explanation/`, `/map/`, and `/compass/`. Each section names its source page. Quoted text is verbatim; unquoted text is a close paraphrase of that page.

## Contents

- [Tutorials](#tutorials)
- [How-to guides](#how-to-guides)
- [Reference](#reference)
- [Explanation](#explanation)
- [Tutorial vs how-to](#tutorial-vs-how-to)
- [Reference vs explanation](#reference-vs-explanation)
- [The four types at a glance](#the-four-types-at-a-glance)
- [Checklists](#checklists)

## Tutorials

Source: `/tutorials/`

A tutorial is an experience that takes place under the guidance of a tutor and is always learning-oriented. Its purpose is not to help the user get something done, but to help them learn. The learner learns by doing; what they do is not necessarily what they learn.

The exercise must have four qualities: meaningful, successful, logical, and usefully complete. It must give a sense of achievement and cover every needed action, concept, and tool.

Principles:

- **Do not try to teach.** Give the learner things to do instead of teaching by telling. Avoid abstraction, generalization, explanation, choices, and extra information.
- **Show where the learner is going.** Write "In this tutorial we will create and deploy...". Do not write "you will learn...", which is presumptuous.
- **Deliver visible results early and often.** Ensure every step produces a comprehensible result, however small.
- **Maintain a narrative of the expected.** Write "You will notice that..." and show exact expected output. Flag signs of going wrong and warn of surprising actions such as long logs.
- **Point out what the learner should notice.** Mention observations in passing to close loops of learning.
- **Target the feeling of doing.** Tie purpose and action together.
- **Encourage and permit repetition.** Make steps repeatable where possible.
- **Minimize explanation.** Write one clause ("We are using HTTPS because it is more secure") and a link.
- **Focus on the concrete.** Move from particular action to particular result so patterns emerge from examples.
- **Ignore options and alternatives.** Follow one single path.
- **Aspire to perfect reliability.** The tutor must work for every user, every time. Find flaws only by observing real users follow the tutorial.

Language patterns: use first-person plural ("We..."); "In this tutorial, we will..."; "First, do x. Now, do y."; "The output should look something like..."; "Notice that... Let us check...". End with a closing line that mildly admires what the learner achieved.

Cost warning: tutorials are hard to maintain because product changes cascade through the whole journey.

## How-to guides

Source: `/how-to-guides/`

A how-to guide gives directions that guide the reader through a problem or towards a result. It is goal-oriented and helps the user get something done correctly and safely.

- **Address problems, not machinery.** Define the guide by user goals, not by tool operations. "How to build a web application" is too open-ended; "how to configure reconnection back-off policies" is a concrete goal. Do not write what a competent user already knows.
- **Keep characteristics focused.** Focus on tasks or problems, assume the user knows what they want, and include action only. Omit digression, explanation, and teaching; link to explanation or reference if needed.
- **Address real-world complexity.** Adapt to variations, allow forks and overlap, and rely on user judgment. A how-to guide is not always a linear procedure; actions include thinking and judgment.
- **Omit the unnecessary.** Favor practical usability over completeness. Unlike a tutorial, a how-to guide does not need to be end-to-end; it starts and ends somewhere meaningful.
- **Use logical sequence and flow.** Order steps by necessity or by what prepares the user's environment and thinking. Avoid context-switching and mind pace and rhythm.
- **Name by goal.** Good: "How to integrate application performance monitoring". Bad: "Integrating...". Very bad: "Application performance monitoring".

Language patterns: "This guide shows you how to..."; "If you want x, do y. To achieve w, do z."; "Refer to the x reference guide for a full list of options."

## Reference

Source: `/reference/`

Reference material gives technical descriptions of the machinery and how to operate it. It is information-oriented and led by the product, not by user needs. Readers consult reference material rather than reading it straight through.

- **Describe and only describe.** Keep the tone austere, neutral, objective, and factual. Resist explaining, instructing, discussing, or opining; link to how-to guides, explanation, and tutorials instead.
- **Adopt standard patterns.** Use consistent layouts and familiar formats so readers can scan quickly.
- **Respect the structure of the machinery.** Mirror the product's structure like a map and territory, without forcing an unnatural structure.
- **Provide illustrative examples.** Give examples that illustrate without explaining.
- **Separate description from tasks.** Reference describes how something works or its correct usage. It must not show how to perform tasks.
- **Do not rely solely on auto-generated reference.** Auto-generated reference stays accurate to the code, but it does not replace the rest of the documentation.

Language patterns: state facts about the machinery ("Django's default logging configuration inherits Python's defaults"). Use "Sub-commands are: a, b, c" and list options, flags, limitations, and error messages. Write warnings as "You must use a." or "You must not apply b unless c."

## Explanation

Source: `/explanation/`

Explanation is a discursive treatment of a subject that permits reflection. It is understanding-oriented, takes a higher and wider view than other types, and answers "Can you tell me about...?". It is less urgent than the other types, not less important.

- **Make connections.** Connect ideas, even outside the immediate topic.
- **Provide context.** Cover design decisions, historical reasons, technical constraints, implications, and examples.
- **Talk about the subject.** Discuss the bigger picture, history, choices, alternatives, possibilities, and reasons why.
- **Admit opinion and perspective.** Weigh alternatives and counter-examples.
- **Keep it closely bounded.** Prevent explanation from absorbing instruction and technical description; put those elsewhere.
- **Use a "why" question to bound scope.** Scope is open-ended, so a real or imagined "why" question helps draw lines.
- **Name with "About...".** Titles read as "About..." (such as "About user authentication"). Alternative section names are Discussion, Background, Conceptual guides, and Topics.

Language patterns: "The reason for x is because historically, y..."; "W is better than z, because..."; "Some users prefer w (because z). This can be a good approach, but...".

## Tutorial vs how-to

Source: `/tutorials-how-to/`

Both types use practical, ordered sequences, which makes them easy to confuse. Mixing them is the single most common conflation in software product documentation. Their needs differ:

| | Tutorial | How-to guide |
| --- | --- | --- |
| User is at | study | work |
| Purpose | help the pupil acquire basic competence; a learning experience | help the already-competent user perform a task correctly |
| Path | managed, a single line, no choices or alternatives | forks and branches ("If this, then that") |
| Setting | contrived learning environment; eliminates the unexpected | the real world; prepares the user for the unexpected |
| Safety | must be safe: always possible to go back and start again | cannot promise safety; often one chance to get it right |
| Responsibility | the teacher's | the user's |
| Detail | explicit about basics (where to type, how long to wait); concrete and particular | relies on implicit knowledge; general, since cases differ |

**The difference is not basic versus advanced.** A tutorial can present something complex or advanced, and a how-to guide can cover something basic or well-known. The difference lies in the need they serve: the user's study or their work. A recipe is not a substitute for a cooking lesson. A user who expects a recipe but receives a lesson will feel disappointed and annoyed (`/how-to-guides/`).

## Reference vs explanation

Source: `/reference-explanation/`

Both types hold theoretical knowledge with no steps, so the split is again work versus study. Use two rules of thumb:

- Lists, tables of things, and dry, unmemorable facts are probably reference.
- Material that you can read away from work, or an answer to "Can you tell me more about <topic>?", is probably explanation.

Ask the real test: does someone read this while working, or after stepping away from work? When reference expands with examples, it slides into explanation and hurts both types.

## The four types at a glance

Source: `/map/`

| | Tutorials | How-to guides | Reference | Explanation |
| --- | --- | --- | --- | --- |
| what they do | introduce, educate, lead | guide | state, describe, inform | explain, clarify, discuss |
| answers the question | "Can you teach me to...?" | "How do I...?" | "What is...?" | "Why...?" |
| oriented to | learning | goals | information | understanding |
| form | a lesson | a series of steps | dry description | discursive explanation |
| analogy | teaching a child to cook | a recipe in a cookery book | information on a food packet | an article on culinary social history |

## Checklists

- **Tutorial:** State the destination without "you will learn". Give each step a visible result and show expected output. Reduce explanation to a clause and a link, omit options, and have another person run it end-to-end.
- **How-to:** Title starts with "How to" and names a user goal; assumes competence; no teaching; conditionals where reality forks; links out for options and rationale.
- **Reference:** Every entry has the same shape; nothing narrative; structure mirrors the product; examples are illustrative; warnings present where needed.
- **Explanation:** Bounded by a topic or "why" question; contains reasons, context, and alternatives; no step lists or option tables.
