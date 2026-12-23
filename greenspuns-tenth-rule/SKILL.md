---
name: greenspuns-tenth-rule
description: >-
  Apply Greenspun's Tenth Rule when a config file, template, rules engine or workflow format is turning into a programming
  language: `if:`, loops, variables or expressions in YAML or JSON, a homegrown DSL, an expression evaluator. Trigger on "our
  config has conditionals now", "we built our own rules engine", "users want a bit of scripting". Also flags running untrusted
  expressions.
---

# Greenspun's Tenth Rule

> "Any sufficiently complicated C or Fortran program contains an ad-hoc, informally-specified bug-ridden slow implementation of half of Common Lisp."
> — Philip Greenspun, about 1993. There are no other nine; he wanted a memorable name

Robert Morris added: "Including Common Lisp." A high-level language does not exempt you.

## The core idea

Greenspun joked about programs in low-level languages that rebuild, badly, what a better language already has. The usual form today is a **data format that learns to compute**. Each step is reasonable: a flag, then a condition on the flag, then a variable, then a loop. Nobody decided to design a language, so it has no specification, no error messages, no debugger and no tests.

## Four ways out, cheapest first

1. **Put the logic back in code.** If only developers edit the file, and it ships with the program, the config language buys nothing. An `if` in the host language already has tests, types and a debugger.
2. **Keep it as data.** Name the few cases people need (`retry: weekdays`) and validate them against a schema.
3. **Use an existing small language.** CEL for conditions; Starlark, Jsonnet or Lua for more. Choose the least powerful one that does the job.
4. **Design one on purpose.** Write the grammar, the error messages, the limits and a test suite, and give it an owner. Good small languages exist: CEL and Starlark are two.

## Who writes the rules decides the danger

| Author | Safe choice |
|---|---|
| Your own developers | Anything, but ask why it is not just code |
| Trusted staff | A bounded language, with validation when they save |
| Customers, or text that customers can influence | A language with no loops without end, no file or network access, a list of allowed names, and limits on time and memory. Never the host language's `eval` |

Embedding Python or JavaScript for untrusted authors means running their code on your server. The workflow tool n8n put a filter in front of JavaScript expressions, and critical escapes were found in December 2025 and again in January 2026. In Log4Shell (2021) a small lookup language ran on text that attackers could get logged. Find every place where outside data can reach the evaluator.

## Limits

- The rule is a joke about accidental languages, not a ban on DSLs.
- One conditional in a config file is not yet a language. It fires when conditions combine, or when variables and loops arrive.
- Using an established format's own logic (CI `if:`, Terraform, SQL) is not building one.

## Key questions to surface

1. Who writes these rules, and could the same change be a few lines of ordinary code?
2. Which existing language covers this, and what is missing from it?
3. What stops a rule from looping forever or reading something it should not?
4. When a rule is wrong, what does its author see?

Sources: [Greenspun](https://philip.greenspun.com/research/), [The Configuration Complexity Clock](http://mikehadlow.blogspot.com/2012/05/configuration-complexity-clock.html), [CEL in Kubernetes](https://kubernetes.io/docs/reference/using-api/cel/), [Starlark](https://github.com/bazelbuild/starlark/blob/master/spec.md), [n8n escape](https://research.jfrog.com/post/achieving-remote-code-execution-on-n8n-via-sandbox-escape/), [Log4j security](https://logging.apache.org/security.html)
