---
name: greenspuns-tenth-rule
description: >-
  Apply Greenspun's Tenth Rule when a config file, template, rules engine, or workflow format turns into a programming language:
  `if:`, loops, variables, or expressions in YAML or JSON, a homegrown DSL, or an expression evaluator. Trigger on "our config
  has conditionals now", "we built our own rules engine", or "users want a bit of scripting". Also flags running untrusted
  expressions.
---

# Greenspun's Tenth Rule

> "Any sufficiently complicated C or Fortran program contains an ad-hoc, informally-specified bug-ridden slow implementation of half of Common Lisp."
> — Philip Greenspun, about 1993. There are no other nine; he wanted a memorable name

Robert Morris added: "Including Common Lisp." Using a high-level language does not exempt a project.

## The core idea

Greenspun joked about programs in low-level languages that badly reimplement features of a higher-level language. Today this appears most often as a **data format that grows into a programming language**. Each addition looks small: a flag, a condition on the flag, a variable, and then a loop. Nobody planned to design a language, so it lacks a specification, clear error messages, a debugger, and tests.

## Four ways out, cheapest first

1. **Move logic to code.** When developers edit a bundled file, a config language adds no value. An `if` statement in the host language already has tests, types, and a debugger.
2. **Keep the format strictly as data.** Enumerate the supported cases (`retry: weekdays`) and validate them against a schema.
3. **Adopt an existing small language.** Use CEL for conditions, or Starlark, Jsonnet, or Lua for richer logic. Pick the least powerful language that solves the problem.
4. **Design a language deliberately.** Write the grammar, error messages, resource limits, and test suite, and assign an owner. CEL and Starlark are proven small languages.

## Rule author determines the security risk

| Author | Safe choice |
|---|---|
| Internal developers | Any option, but question why it is not ordinary code |
| Trusted staff | A bounded language with validation at save time |
| Customers, or input customers can influence | A language with no unbounded loops, no file or network access, an allowlist of names, and strict time and memory limits. Never use the host language's `eval` |

Embedding Python or JavaScript for untrusted authors runs their code on your server. Rationale: n8n filtered JavaScript expressions, yet attackers found critical sandbox escapes in December 2025 and January 2026. In Log4Shell (2021), a lookup language ran on attacker-controlled log text. Trace every path where external data can reach an evaluator.

## Limits

- The rule critiques accidental languages, not deliberate DSLs.
- One conditional in a config file is not yet a language. The rule triggers when conditions combine, or when variables and loops appear.
- Using an established tool's built-in logic (CI `if:`, Terraform, or SQL) is not inventing a language.

## Key questions to surface

1. Who writes these rules, and could a few lines of ordinary code replace them?
2. Which existing small language fits this use case, and what does it lack?
3. What prevents a rule from looping forever or reading unauthorized data?
4. When a rule fails, what error does its author see?

Sources: [Greenspun](https://philip.greenspun.com/research/), [The Configuration Complexity Clock](http://mikehadlow.blogspot.com/2012/05/configuration-complexity-clock.html), [CEL in Kubernetes](https://kubernetes.io/docs/reference/using-api/cel/), [Starlark](https://github.com/bazelbuild/starlark/blob/master/spec.md), [n8n escape](https://research.jfrog.com/post/achieving-remote-code-execution-on-n8n-via-sandbox-escape/), [Log4j security](https://logging.apache.org/security.html)
