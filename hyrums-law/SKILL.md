---
name: hyrums-law
description: >-
  Apply Hyrum's Law when changing anything other people or programs can observe: an API, CLI output, exit codes, JSON, error
  text, ordering or timing. Trigger on "is this a breaking change?", "can we change this behavior?", "can I drop this
  endpoint?", "users depend on a bug we fixed", deprecation, versioning and backward compatibility. For how strict to be about
  input you receive, use postels-law; for removing something whose purpose nobody knows, use chestertons-fence.
---

# Hyrum's Law

> "With a sufficient number of users of an API, it does not matter what you promise in the contract: all observable behaviors of your system will be depended on by somebody."
> — Hyrum Wright, [hyrumslaw.com](https://www.hyrumslaw.com/); named by Titus Winters

## The core idea

Your documented interface is not the real interface. The real one is everything a caller can observe: ordering, error text, whitespace, exit codes, timing, log lines, even bugs. The more callers you have, and the fewer of them you can see, the more of it is in use.

The law is a cost estimate, not a ban. *Software Engineering at Google* puts it this way: it can be mitigated but never eradicated, so weigh the value of a change against finding and fixing what it breaks.

## Real examples

- **Archive checksums:** in January 2023 GitHub upgraded Git, and the compressed bytes of source archives changed while the contents stayed the same. Builds that pinned checksums broke, and GitHub rolled back. It had never promised stable bytes, but had not said so clearly.
- **Error text:** Go's `net/http` carries the comment "Due to Hyrum's law, this text cannot be changed" above `http: request body too large`. Presumably callers had no typed error to check, so they matched the string.
- **A fixed bug:** callers who worked around a bug can break when you fix it.

A planned, documented break (Python 2 to 3) is an ordinary breaking change, not Hyrum's Law.

## How to apply it

**Before changing something observable**
1. List what changes for a caller, including order, text and timing, not only the signature.
2. Find the callers. If you can see them all (one repository, one team), change them in the same pull request and skip the ceremony.
3. If you cannot see them, add the new behavior beside the old, announce it, and set a removal date. HTTP APIs have headers for this: `Deprecation` (RFC 9745) and `Sunset` (RFC 8594).
4. Keep unrelated renames and rewording out of a bug fix.

**When designing**
- Expose less. Ship typed errors and stable codes from day one, so nobody has to parse prose.
- Make unpromised behavior vary on purpose. Go randomizes map iteration so that code relying on the order fails early.
- Test what you promise. A test that asserts an incidental detail locks it in: shuffle the order in tests and compare without it.
- Say what is unstable. A label does not stop dependence, but it makes the later conversation shorter.

## Limits

- Versioning does not switch the law off. It applies inside a version too, and `/v1` has to run until its last user leaves.
- With few, known callers it barely applies. Do not build a deprecation process for a private function.
- "Somebody might depend on it" is not a finding. Name the plausible dependent: a script parsing the output, a test pinning the text, a downstream package.

## Key questions to surface

1. What can a caller observe that is different after this change?
2. Who could plausibly depend on it, and can we see them?
3. Is there a way to add the new behavior without removing the old?
4. Who does the migration work, them or us?
5. Are our own tests pinning something we never meant to promise?

Sources: [GitHub on archive checksums](https://blog.github.com/open-source/git/update-on-the-future-stability-of-source-code-archives-and-hashes/), [Go 1 map order](https://go.dev/doc/go1), [Software Engineering at Google, ch. 1](https://abseil.io/resources/swe-book/html/ch01.html)
