---
name: postels-law
description: >-
  Apply Postel's Law (the robustness principle) when deciding input strictness: API request bodies, parsers, file formats,
  protocols, or config loaders. Trigger on "how strict should our API be?", "should we accept slightly malformed input?",
  "how do we handle unknown fields?", or "just ignore the parse error". Covers why modern guidance limits it. Use
  hyrums-law when changing output.
---

# Postel's Law (Robustness Principle)

> "be conservative in what you do, be liberal in what you accept from others."
> — Jon Postel, RFC 761 (TCP), January 1980

The familiar phrasing "Be liberal in what you accept, and conservative in what you send" comes from RFC 1122, 1989.

## The core idea

Postel wrote for engineers implementing one protocol from a text with multiple interpretations. Send only what is clearly valid, and do not fail because a peer read the specification differently. RFC 760 limits the second half: accept a datagram you can interpret "where the meaning is still clear".

The first half aged well. The second half needs care.

## Why modern guidance limits it

RFC 9413 (IAB, June 2023) states that ignoring faulty or ambiguous input is almost always wrong. Three reasons:

- **Errors become the standard.** Once a sloppy sender succeeds, nobody fixes it, and every later receiver must copy that tolerance.
- **Two parsers disagree.** If a proxy and a server read the same bytes differently, an attacker can exploit the gap. SMTP smuggling (December 2023) spoofed mail this way because servers accepted non-standard line endings.
- **Failures go silent.** A swallowed parse error becomes wrong data, or an empty policy that means "allow everything".

HTML shows the right path: its standard now defines exact parser behavior for broken markup. Specified tolerance is predictable; guessing is not.

SQL injection is not an example. Injected SQL is usually valid; use parameterized queries, not stricter parsing.

## How to apply it

Classify the input before choosing:

| Input | Action |
|---|---|
| Well-formed but unknown (new field or enum value) | Ignore or preserve it by a documented rule; this is extensibility |
| Unknown key in a human-written config file or command | Warn or reject: it is probably a typo |
| Malformed or ambiguous | Reject with a specific error: location and expected format |
| Bytes two parsers in the chain could read differently | Always reject |
| Security, auth, money, policy | Fail closed; never substitute a default |
| Human-typed input (forms, dates, phone numbers) | Normalize once at the edge, and show what you understood |
| Legacy sender you cannot change | Accept that case, specify it, log it, set an end date |

- Parse once at the boundary and pass on only the validated form.
- Be strict from the first release. Tightening later breaks working senders (see `hyrums-law`), so it requires a warning period.
- Conservative sending means more than valid output: avoid legal but obscure features too.

## Limits

- If you cannot update peers (embedded devices, old partners), tolerance may be the only option. RFC 9413 assumes you can deploy fixes.
- An unauthenticated endpoint may drop bad packets silently, because answering each one enables denial of service.

## Key questions to surface

1. Is this input unknown, malformed, or ambiguous? Each requires a different answer.
2. If we accept it, will the sender ever learn that it is wrong?
3. Does anything else in the chain parse the same bytes, and would it agree with us?
4. What does the system do when parsing fails, and is that state safe?

Sources: [RFC 761](https://www.rfc-editor.org/rfc/rfc761.txt), [RFC 9413](https://www.rfc-editor.org/rfc/rfc9413.txt), [SMTP smuggling](https://www.postfix.org/smtp-smuggling.html), [HTML parsing](https://html.spec.whatwg.org/multipage/parsing.html)
