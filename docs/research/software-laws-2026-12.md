# The 24 law skills and their dispatcher (December 2026)

Whether the law skills still work, what was wrong in them, and what was added. Checked 22 and 23 December 2026. Prices, sizes and legal
positions carry that date; check them again before relying on them. Brooks's Law, Chesterton's Fence and Amdahl's Law were added on
23 December, which makes 27; the counts of 24 below describe the first review.

## Contents

- [Result in short](#result-in-short)
- [What was tested](#what-was-tested)
- [What was wrong](#what-was-wrong)
- [What was added](#what-was-added)
- [Dispatcher and the workflows that call it](#dispatcher-and-the-workflows-that-call-it)
- [Three laws added](#three-laws-added-23-december-2026)
- [Not verified](#not-verified)
- [Sources not linked in the skills](#sources-not-linked-in-the-skills)

## Result in short

- **Loading and choosing worked.** All 25 skills install and are valid, and the right one was picked for every request tried.
- **The content was the problem.** 12 of the 24 opening quotes were credited to the wrong person or date, or were a paraphrase
  shown as the original; 3 more were incomplete. Several skills gave advice that was wrong or the reverse of their own source.
- An agent that followed the old texts gave a wrong or incomplete answer to 12 of 16 questions. With the new texts it gave none. The
  questions were chosen where the research had found problems, so this shows that the errors mattered, not how common they were.

## What was tested

| Check | Before | After |
|---|---|---|
| `skills` CLI 1.12.2: found, and installed for Claude Code, Codex and Antigravity into an empty home folder | 77 found; all 25 law skills in each | Same |
| Frontmatter valid, name matches the folder, description under 1,024 characters, body under 24,000 bytes | Yes | Yes. Law descriptions went from about 535 characters to about 370; the dispatcher's from 975 to 668 |
| README list, dispatcher table, presets and the phase gate's list name the same 24 laws | Yes | Yes, and `gsd-phase-gate-laws.test.sh` now fails if they drift |
| Choosing a skill from the full list of 77, 36 requests, 7 of which need no law | 35 right; "review this pull request for security problems" loaded two law skills it did not need | 36 right. 8 new requests: 8 right |
| The same with descriptions cut to 200 characters, as in Codex | The same picks (same agent, so not independent) | 44 right (separate agent) |
| Dispatcher on 16 changes, 4 of which should fire nothing | 16 right | 16 right. 4 new changes: 4 right |
| Dispatcher output accepted by the phase gate's check | 16 of 16 | 20 of 20 |
| 16 questions answered only from the law skill's text | 4 right and complete | 16 right |

How: fresh agents that had only the skill text or the skill list, one run each, with the answers judged by the author of the
change. That is enough to find gross errors, not to measure rates. It was not run inside live Claude Code, Codex or Antigravity
sessions, because none was signed in here. The dispatcher cases are kept in `skills-from-the-artificer/evals/evals.json`.

After the second trial an independent fact check of the new texts against the research notes found 39 points. All were
corrected; the trials were not repeated after that.

## What was wrong

### Advice that led to a wrong decision

| Skill | It said | The source says |
|---|---|---|
| `choose-boring-technology` | "Prefer addition over replacement": keep the old tool running | McKinley: for overlapping tools, "we're committed to migrating", with a timeline |
| `goodharts-law` | Leading indicators are harder to fake than lagging ones | The other way round, and the skill's own "outcomes over outputs" agreed |
| `hyrums-law` | Write tests that encode details you do not want locked in | That locks them in. Vary them on purpose instead |
| `postels-law` | Permissive SQL parsing enabled injection | Injected SQL is usually valid. The fix is parameterized queries |
| `cunninghams-law` | Post a statement you know to be wrong | Cunningham disowns the saying. The skill now asks for an honest best guess with its confidence |
| `conways-law` | Design the teams before the architecture | Conway puts a preliminary system concept first |
| `shirky-principle` | Resistance from a team that would lose its role "is the Shirky dynamic" | An incentive is not a proof. Check the objection first |
| `norvigs-law` | Doubt any "the market will 2x" | Norvig: "it all depends on what you count". Revenue and units can double |
| `parkinsons-law` | "Perfectionism is proportional to deadline pressure" | Backwards |
| `kernighans-law` | Model comment: XOR swap "to avoid an allocation" | A temporary allocates nothing, and an XOR swap of a variable with itself gives zero (run with gcc 13.3) |
| `knuths-optimization-principle` | "Algorithmic improvements first", as step 5 of 5 | Now a design step, before measuring |
| `lady-lovelaces-objection` | The person who prompts and curates is part of the creative process, with no word on ownership | US Copyright Office: prompts alone, and picking an output, are not enough |

### Quotes and credits

| Skill | Was | Is |
|---|---|---|
| `goodharts-law` | Goodhart, 1975 | Strathern, 1997, after Hoskin, 1996. Goodhart's own sentence is different |
| `cunninghams-law` | Cunningham, about 1980 | Steven McGeady, 2010 |
| `linuss-law` | Attributed to Torvalds | Written by Eric Raymond, about users testing released code, not about review |
| `postels-law` | RFC 760, with wording that is not in it | RFC 761 |
| `kerckhoffs-principle` | A modern paraphrase dated 1883 | Translation of his second requirement |
| `galls-law`, `conways-law`, `wirths-law`, `peter-principle`, `fitts-law` | Paraphrases shown as the author's words | The original sentence, or the paraphrase with its real author |
| `lady-lovelaces-objection` | 1842, one word missing, and replies by Turing that are not in his paper | 1843, the full sentence, his actual replies |
| `doerrs-law` | Doerr, about 2015 | Quoted by Cagan in 2015; Doerr has said it about founders since 2000 |
| `kernighans-law`, `peter-principle` | Co-author missing | Plauger; Hull |
| `norvigs-law` | Cut short | With "(in any number of months)" |
| `hyrums-law` | "2012", no source | Undated; named by Titus Winters |

### Facts

- `moores-law`: the pace went from one year to two, never "from 18 months"; transistors are not "a few atoms wide"; program speed did not
  double every two years for five decades. It never said that prices can rise.
- `leaky-abstractions`: looping over the lines of a large file does not run out of memory. It does when the file has no line breaks.
- `hofstadters-law`: a month is not twenty one-week tasks; the planning fallacy was defined the wrong way round.
- `fitts-law`: Apple now lists 44 pt as the default and 28 pt as the minimum; Android and web sizes were missing; the Windows Start button is centered by default.
- `galls-law`: "3 to 5 times longer" for rewrites has no source.
- `zawinskis-law`: Slack and Teams had at launch what the skill said they grew into.

## What was added

Every skill now says when the law does not apply. The additions most likely to change a decision:

- **AI agents**, where a law applies to them directly: editing tests to pass (`goodharts-law`), three copies of one model as one reviewer
  (`linuss-law`), system prompts as secrets (`kerckhoffs-principle`), code nobody could debug (`kernighans-law`), and never stating a guess to a
  model as fact (`cunninghams-law`).
- **`postels-law`**: a table that separates unknown input from malformed input, after RFC 9413.
- **`moores-law`**: the direction of each resource. DRAM contract prices rose 93 to 98% in one quarter of 2026.
- **`fitts-law`**: current minimum sizes for Apple, Android and WCAG 2.2.
- **`greenspuns-tenth-rule`**: choosing by who writes the rules, because an expression language for customers is remote code.
- **`hofstadters-law` and `parkinsons-law`**: one rule that settles their conflict. Commit to the late date, plan for the middle, keep one visible buffer.
- **`galls-law`**: evolve, port, replace piece by piece or rewrite, and what each does to old behavior.
- **Evidence for and against**, with sample sizes, where studies exist.

## Dispatcher and the workflows that call it

- It pointed to `<law>/SKILL.md`, which does not exist from its own folder once installed. Now `../<law>/SKILL.md`, or by name.
- The lens questions carry the corrections above, because the dispatcher usually answers without opening the law skill.
- `design-review` now includes `hyrums-law`: `feature-builder` asks for it by name.
- It asks for exact names (`**hyrums-law**`). The gate refuses "Hyrum's Law" in bold, and also a bold "None fire".
- `feature-builder` and `triage-review` called it without a preset; they now pass `design-review`.
- `pi-tools/automation/bug-fixer.md` had a free-form laws section; it now shows the shared shape.

## Three laws added (23 December 2026)

| Skill | Original wording, and where it was read | Common mistake it avoids |
|---|---|---|
| `brooks-law` | *The Mythical Man-Month*, 1975, p. 25, and Brooks's 1995 review of it, pp. 273 to 275; read in hosted copies of the book, so the skill links the publisher's page, which does not show the text | Quoting the law without "Oversimplifying outrageously", or as if adding people never helps |
| `chestertons-fence` | *The Thing*, 1929, chapter 4; two transcriptions agree | Crediting Chesterton with the short "Don't ever take a fence down" version, and reading it as a ban on removal |
| `amdahls-law` | AFIPS 1967, p. 483; full text | Crediting the printed paper with the formula. It has none; Amdahl described the formula in 2007 |

What each adds to a decision:

- **`brooks-law`**: compare ramp-up with the time left, price less scope or a new date first, and assign work to agents instead of letting them pick it.
- **`chestertons-fence`**: find the reason, then decide. If nobody knows it, switch off in a way that can be undone, wait, delete. Proven unused is enough.
- **`amdahls-law`**: work out the most a change can gain before building it, for CI shards, parallel agents and faster coding alike.

**Neighbors.** The descriptions of `parkinsons-law`, `hyrums-law` and `knuths-optimization-principle` now point to the new laws.
`parkinsons-law` no longer triggers on "we need more people", which is as often a late project.

**Dispatcher and gate.** Three new rows. `chestertons-fence` joins `consolidation-review`, `brooks-law` joins `planning-review`. The gate
takes its count from its own list, and `gsd-phase-gate-laws.test.sh` now also checks the README list and every place that states a number.
`bugfix-review` is unchanged: the dispatcher adds a law outside the preset when its signal is present.

**Trials**, done as above, one run each, by fresh agents who saw no expected answers:

| Check | Result |
|---|---|
| Choosing from all 80 skills, 28 requests: 12 meant for the new laws, 12 for a neighbor or the dispatcher, 4 for none or another skill | 28 as intended; no pick changed with descriptions cut to 200 characters (same agent, so not independent) |
| Dispatcher on the 19 old cases and 5 new ones | 24 as intended. The new laws fired on 3 new cases and on none of the old ones |
| Install of the three by name for Claude Code, Codex and Antigravity into an empty home folder | Installed and linked |

A separate fact check found 20 points in the first draft, all corrected. The trials ran before those corrections, which changed neither
descriptions nor the dispatcher.

**Not verified for these three**

- Hsia et al. (1999), Abdel-Hamid and Madnick (1989) and Sornette et al. (2014) were read as abstracts or excerpts; Stutzke (1994) only as Brooks retells it.
- The 14% for coding is the average in a chart of a survey with an 8% response rate; the same paper's text gives about 11%.
- The figures from Mieczkowski et al. are from the December 2026 version. The March version had 1.36 and 0.88 where the skill now has 1.26 and 0.85.
- The 29% of patches that kept removed code is the authors' estimate, made with an AI classifier.
- One search found no study of whether looking for the reason first prevents failures.

Further sources: [Brooks's Law in system dynamics, 2012](https://doi.org/10.2298/csis110525003f), [Sornette et al.](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0103023),
[Google's automatic deletion](https://testing.googleblog.com/2023/04/sensenmann-code-deletion-at-scale.html), [LWN on the Debian bug](https://lwn.net/Articles/282230/)

## Not verified

- Gall's book, Goodhart's 1975 paper, Hoskin's 1996 chapter and Shirky's talk were read only as quoted by others. The skills say so for the quotes.
- The first edition (1974) of *The Elements of Programming Style*; the second was read.
- Some papers were read only as abstracts, among them McIntosh et al. (`linuss-law`) and Kim et al. (`doerrs-law`).
- TrendForce's figures from Q2 2026 on are its forecasts. Cloud price changes come partly from trackers and news.
- *Allen v. Perlmutter* was pending by secondary reports; the docket was not read.
- No study was found of the Peter Principle among engineers, of missionary against mercenary teams, or of wrong answers against questions among developers.

## Sources not linked in the skills

The skills link their main sources. These back statements that carry no link there:

- Hoskin and Goodhart: [Chrystal and Mizen](https://www.academia.edu/76823011/Goodharts_Law_its_origins_meaning_and_implications_for_monetary_policy)
- Conway's later wording, and the name: [melconway.com](https://www.melconway.com/Home/Conways_Law.html); Inverse Conway: [LeRoy](https://jonnyleroy.com/2011/02/03/dealing-with-creaky-legacy-platforms/)
- `Deprecation` and `Sunset`: [RFC 9745](https://www.rfc-editor.org/info/rfc9745/), [RFC 8594](https://www.rfc-editor.org/rfc/rfc8594)
- Go's frozen error text: [request.go](https://go.dev/src/net/http/request.go)
- Password hashing: [OWASP cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- Apple's 44 pt hit area: [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- Moore on 1975 and "18 months": [1975 speech](https://files.serialport.org/Intel/download.intel.com/sites/channel/museum/Moores_Law/Articles-Press_Releases/Gordon_Moore_1975_Speech.pdf), [interview](https://files.serialport.org/Intel/download.intel.com/sites/channel/museum/Moores_Law/Video-Transcripts/Excepts_A_Conversation_with_Gordon_Moore.pdf)
- Layers multiplying (80%, 64%): [Leiserson et al., 2020](https://www.science.org/doi/10.1126/science.aam9744)
- Redis licence and Valkey: [2024](https://redis.io/blog/redis-adopts-dual-source-available-licensing/), [Valkey](https://www.linuxfoundation.org/press/linux-foundation-launches-open-source-valkey-community), [2025](https://redis.io/blog/agplv3/)
- Greenspun on the name: [his answer, 2003](https://philip.greenspun.com/bboard/q-and-a-fetch-msg?msg_id=000tgU&topic=Ask+Philip&topic_id=22); Morris: [Paul Graham's quotes](https://paulgraham.com/quotes.html)
- MIT mail joke, 1989: [rec.humor.funny](https://www.netfunny.com/rhf/jokes/89q3/mit.595.html)
- Time cues: [Brannon et al., 1999](https://link.springer.com/article/10.3758/BF03210823)
- McGeady's account: [Meta-Wiki](https://meta.wikimedia.org/wiki/Cunningham%27s_Law)
