---
name: hyrums-law
description: >-
  Apply Hyrum's Law when you change any observable system behavior: an API, CLI output, exit codes, JSON, error text, ordering,
  or timing. Trigger on "is this a breaking change?", "can we change this behavior?", "can I drop this endpoint?", "users
  depend on a bug we fixed", deprecation, versioning, and backward compatibility. Use postels-law to decide input strictness;
  use chestertons-fence before you remove an unknown behavior.
---

# Hyrum's Law

> "With a sufficient number of users of an API, it does not matter what you promise in the contract: all observable behaviors of your system will be depended on by somebody."
> — Hyrum Wright, [hyrumslaw.com](https://www.hyrumslaw.com/); named by Titus Winters

## The core idea

Your documented interface is not the real interface. The real interface is everything a caller can observe: ordering, error text, whitespace, exit codes, timing, log lines, and bugs. The risk increases when you have more callers and fewer visible callers.

The law is a cost estimate, not a ban. *Software Engineering at Google* states that you can mitigate the effect, not eradicate it. Weigh the value of a change against the cost to find and fix what it breaks.

## Real examples

- **Archive checksums:** in January 2023, GitHub upgraded Git. Compressed bytes of source archives changed, while contents stayed the same. Builds that pinned checksums failed, so GitHub rolled back. GitHub had not promised stable bytes, and had not stated that clearly.
- **Error text:** Go's `net/http` carries the comment "Due to Hyrum's law, this text cannot be changed" above `http: request body too large`. Callers lacked a typed error to check, so they matched the string.
- **A fixed bug:** callers who worked around a bug can fail when you fix it.

A planned, documented break (Python 2 to 3) is an ordinary breaking change, not Hyrum's Law.

## How to apply it

**Before you change something observable**
1. List what changes for a caller, including order, text, and timing, not only the signature.
2. Find the callers. If you can see all callers (one repository or team), update them in the same pull request.
3. If you cannot see all callers, add the new behavior beside the old, announce it, and set a removal date. For HTTP APIs, use the `Deprecation` (RFC 9745) and `Sunset` (RFC 8594) headers.
4. Keep unrelated renames and rewording out of a bug fix.

**When you design an interface**
- Expose less. Ship typed errors and stable codes from day one, so callers do not parse prose.
- Vary unpromised behavior on purpose. Go randomizes map iteration so code that relies on order fails early.
- Test what you promise. Do not assert incidental details in tests: shuffle the order in tests and compare without order.
- State what is unstable. A label does not stop dependence, but it shortens the later discussion.

## Limits

- Versioning does not disable the law. It applies inside a version too, and `/v1` must run until its last user leaves.
- With few, known callers, the law barely applies. Do not build a deprecation process for a private function.
- "Somebody might depend on it" is not a finding. Name the plausible dependent: a script that parses output, a test that pins text, or a downstream package.

## Key questions to surface

1. What can a caller observe that changes after this edit?
2. Who can plausibly depend on it, and can we see them?
3. Can we add the new behavior without removing the old behavior?
4. Who does the migration work, the callers or us?
5. Do our own tests pin something we never meant to promise?

Sources: [GitHub on archive checksums](https://blog.github.com/open-source/git/update-on-the-future-stability-of-source-code-archives-and-hashes/), [Go 1 map order](https://go.dev/doc/go1), [Software Engineering at Google, ch. 1](https://abseil.io/resources/swe-book/html/ch01.html)
