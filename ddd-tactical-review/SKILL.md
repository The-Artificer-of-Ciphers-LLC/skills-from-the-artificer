---
name: ddd-tactical-review
description: >-
  Review or design domain-layer code using Eric Evans's Domain-Driven Design (2003) tactical building blocks: entities, value
  objects, aggregates, repositories, factories, and domain services. Use when asked "should this be an entity or a value
  object", "where does this invariant live", "what is the aggregate boundary", "is this model anemic", or "review my domain
  model", or when domain code mixes identity, validation, and persistence in one class. Use this skill even if DDD is not
  mentioned. For context boundaries, use `ddd-strategic-audit` first.
---

# DDD Tactical Review

Tactical DDD defines how to shape objects inside one bounded context. Settle the context first (`ddd-strategic-audit`); an aggregate drawn across two models indicates a missing boundary. These are design heuristics from a 2003 book, not rigid laws. State the trade-off whenever you deviate from them.

## The decision, per concept

For each domain concept, ask these questions in order:

1. **Does it have an identity that persists as its attributes change?** Two orders with identical contents are still distinct orders. If yes, model it as an **entity**: compare by identity, assign a stable id, and model its lifecycle.
2. **Is it defined solely by its attributes and interchangeable when equal?** Examples include money, a date range, or an address. If yes, model it as a **value object**: prefer immutability, compare by value, and replace instead of mutating. Immutability is the standard default, not an absolute rule.
3. **Cluster consistency?** If yes, model an **aggregate** with one **root** entity. External code holds references only to the root. It modifies the cluster through the root.
4. **Operation outside entities or values?** Model a stateless **domain service** named in the ubiquitous language. Use services sparingly: if most behavior lives in services, the model is anemic.

Supporting building blocks: a **repository** provides collection-like access to aggregate roots (one per aggregate, not per table). A **factory** encapsulates complex creation so an object is never created in an invalid state.

## Aggregate boundary checks

- **Invariant test**: the boundary encloses the objects that must satisfy a rule together within one transaction. Draw boundaries around invariants, not around data relationships.
- **Small by default**: large aggregates increase lock contention and loading cost. Prefer small aggregates and reference other aggregates by identity.
- **One aggregate per transaction** is the standard guidance. Needing to update two aggregates atomically suggests either a wrong boundary or a case for eventual consistency. Make that choice explicit.
- **Root-only access**: flag code that reaches inside an aggregate and mutates a child directly.

## Smells to report

- **Anemic model**: entities act as bags of getters and setters while rules live in "manager" or "service" classes.
- **Primitive obsession**: raw strings and numbers appear where a value object should enforce validation (email, currency amount, or quantity with a unit).
- **Identity confusion**: a value object has an id, or an entity is compared by attributes.
- **Leaky persistence**: ORM concerns (lazy proxies, table shapes) dictate the domain shape.
- **Non-domain terminology**: domain code uses names that differ from the context's ubiquitous language.

Domain events (facts published by an aggregate) entered the vocabulary after the 2003 book. Suggest them when other components must react to a change without coupling to the aggregate. Note that events are a later addition.

## Output

```
## Tactical review
Context: <bounded context reviewed>
Classification: <concept — entity / value object / aggregate root / service — reason>
Aggregate boundaries: <root — members — invariant it protects — concerns>
Smells: <smell — file:line — suggested direction>
Trade-offs accepted: <deviations judged reasonable, and why>
```
