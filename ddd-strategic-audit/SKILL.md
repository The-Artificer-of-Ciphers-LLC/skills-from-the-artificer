---
name: ddd-strategic-audit
description: >-
  Audit a codebase or design with Domain-Driven Design strategic concepts from Eric Evans (2003): bounded contexts, context
  maps, and ubiquitous language. Use when asked to find or check module or service boundaries, "what are our bounded contexts",
  "draw a context map", "why does Customer mean three things", when one term has different meanings across the code, when teams
  or services conflict over models, or when extracting a glossary from code and docs. Use this skill even if DDD is not named.
  It diagnoses and maps; it does not write GLOSSARY.md or ADRs.
---

# DDD Strategic Audit

Strategic DDD identifies where one consistent model ends, where another begins, and how those models relate. This skill locates those boundaries in an existing codebase and reports them. It **discovers and diagnoses** boundaries; recording the outcome in `GLOSSARY.md`, `GLOSSARY-MAP.md`, and ADRs is a separate step handled by the `domain-modeling` skill if installed.

## Core ideas

- **Bounded context**: a boundary inside which each term has exactly one meaning and the model is internally consistent. It bounds both the model and the language.
- **Ubiquitous language**: the shared vocabulary used by domain experts and code within one context. The same words appear in conversation, tests, and identifiers.
- **Context map**: a description of how contexts relate and which context must adapt. Common relationships: shared kernel, customer/supplier, conformist, anti-corruption layer (ACL), open host service / published language, and separate ways.

## Step 1: Extract the language

Gather candidate terms from identifiers, table and column names, API fields, test names, docs, and issue titles. For each frequent noun, record every distinct meaning found and its location (`file:line` or path). A term with multiple meanings is a **context signal**. It indicates either an undeclared boundary or a naming accident.

## Step 2: Find candidate contexts

Look for evidence that a boundary exists or should exist:

- The same term carries different fields, invariants, or lifecycles in different places (for example, `Customer` in billing versus support).
- Translation code already exists, such as mappers, DTO conversions, or adapters between two models.
- Different teams or release cadences own the two sides (see `conways-law`).
- A single model stretches across multiple uses through flags and nullable fields.

Look for evidence against splitting: one consistent meaning throughout, changes that always land together, and a single owner. Do not invent contexts merely to appear thorough.

## Step 3: Map the relationships

For each pair of neighboring contexts, state the dependency direction, the relationship type, and the translation point. Flag these problems:

- **Model leakage**: one context uses another context's types directly, so changes propagate across the boundary. Suggest an ACL at the receiving edge.
- **Unclear ownership**: two contexts both write the same concept with no declared owner.
- **Missing translation**: the same word crosses a boundary with different meanings and no conversion.

## Boundaries versus deployment

A bounded context is a model boundary, not a deployment unit. A microservice is a natural candidate for one context, but the mapping is not one-to-one in either direction. Research does not support a strict rule that a context must never span services. Do not report "context X is split across services" as a defect by itself. Report it only when the language or invariants diverge across the split, or when ownership is unclear.

## Output

```
## Strategic audit
Scope: <repo / area>
Terms with multiple meanings: <term — meaning A (where) vs meaning B (where)>
Candidate contexts: <name — evidence — owner if known>
Context map: <A -> B : relationship, translation point>
Problems: <leakage / unclear ownership / missing translation, with file:line>
Confidence: <high/med/low, and what was not examined>
Next: <glossary entries and ADRs to write with `domain-modeling`>
```
