---
name: postels-law
description: >-
  Apply Postel's Law (the robustness principle) when deciding how strict to be about input: API request bodies, parsers, file
  formats, protocols, config loaders. Trigger on "how strict should our API be?", "should we accept slightly malformed input?",
  "how do we handle unknown fields?", "just ignore the parse error". Covers why modern guidance limits it. For changing what
  you send to existing users, use hyrums-law.
---

# Postel's Law (Robustness Principle)

> "be conservative in what you do, be liberal in what you accept from others."
> — Jon Postel, RFC 761 (TCP), January 1980

The familiar "Be liberal in what you accept, and conservative in what you send" is RFC 1122, 1989.

## The core idea

Postel was writing for people implementing one protocol from a text that could be read more than one way. Send only what is clearly valid, and do not fall over because a peer read the text differently. RFC 760 limits the second half: accept a datagram you can interpret "where the meaning is still clear".

The first half has aged well. The second half needs care.

## Why modern guidance limits it

RFC 9413 (IAB, June 2023) says that ignoring faulty or ambiguous input is almost always the wrong answer. Three reasons:

- **Errors become the standard.** Once a sloppy sender works, nobody fixes it, and every later receiver has to copy the tolerance.
- **Two parsers disagree.** If your proxy and your server read the same bytes differently, an attacker can use the difference. SMTP smuggling (December 2023) spoofed mail this way, because servers accepted non-standard line endings.
- **Failures go quiet.** A swallowed parse error turns into wrong data, or into an empty policy that means "allow everything".

HTML shows the good way out: its standard now defines exactly what a parser does with broken markup. Specified tolerance is predictable; guessing is not.

SQL injection is not an example. The injected SQL is usually valid; the fix is parameterized queries, not stricter parsing.

## How to apply it

Sort the input before choosing:

| Input | Do this |
|---|---|
| Well-formed but unknown (a new field or enum value) | Ignore or preserve it, by a documented rule. This is extensibility, not sloppiness |
| An unknown key in a config file or command that a person wrote | Warn or reject: it is probably a typo |
| Malformed or ambiguous | Reject with a specific error: where, what was expected |
| Something two parsers in the chain could read differently | Always reject |
| Security, auth, money, policy | Fail closed. Never substitute a default |
| Typed by a person (forms, dates, phone numbers) | Normalize once at the edge, and show what you understood |
| A legacy sender you cannot change | Accept that one case, specify it, log it, set an end date |

- Parse once at the boundary and pass on only the validated form.
- Be strict from the first release. Tightening later breaks senders who already work (see `hyrums-law`), so it needs a warning period.
- Conservative sending is more than valid output: avoid legal but obscure features too.

## Limits

- If you cannot update the peers (devices, old partners), tolerance may be the only choice. RFC 9413 assumes you can deploy fixes.
- An unauthenticated endpoint may have to drop bad packets silently, since answering each one can be used for denial of service.

## Key questions to surface

1. Is this input unknown, malformed or ambiguous? Each has a different answer.
2. If we accept it, will the sender ever learn that it is wrong?
3. Does anything else in the chain parse the same bytes, and would it agree with us?
4. What does the system do when parsing fails, and is that state safe?

Sources: [RFC 761](https://www.rfc-editor.org/rfc/rfc761.txt), [RFC 9413](https://www.rfc-editor.org/rfc/rfc9413.txt), [SMTP smuggling](https://www.postfix.org/smtp-smuggling.html), [HTML parsing](https://html.spec.whatwg.org/multipage/parsing.html)
