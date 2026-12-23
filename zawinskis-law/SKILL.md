---
name: zawinskis-law
description: >-
  Apply Zawinski's Law when a product, tool or change grows past its purpose: feature creep, "let's also add...", one more
  integration, a CLI that wants to become a platform, adding chat or mail to something else. Trigger on "should we add
  messaging?", "every app becomes a platform", "why does this tool do so much?". For work that grows because there is time for
  it, use parkinsons-law.
---

# Zawinski's Law

> "Every program attempts to expand until it can read mail. Those programs which cannot so expand are replaced by ones which can."
> — Jamie Zawinski, mid-1990s, as the "Law of Software Envelopment". A similar joke about programs at MIT was on Usenet in 1989

## The core idea

People quote the first sentence as a warning about bloat. The second one matters as much: the programs that **do not** grow get replaced.

Zawinski is [quoted](https://en.wikipedia.org/wiki/Jamie_Zawinski) as saying in 2020 that he meant platforms. An application that people live in all day is under pressure to do everything they need during that day. The pressure is real, and refusing it can lose. So the question is not "is this feature creep?" but "**is this a place people live in, or a tool they call?**"

| | A place people live in | A tool people or programs call |
|---|---|---|
| Examples | Editor, browser, chat, notes | CLI, library, script, build step, hook |
| Growth is | Expected. Plan it | Usually a mistake |
| Do | Offer a plugin or API seam. Give each addition an owner, a switch and its own load cost | Stay small. Offer clean input and output so that callers can combine it |

## How to apply it

1. **Say in one sentence what the thing is for.** Does the change serve that sentence, or a new one?
2. **Ask whether a caller could do it outside.** If output from this tool plus another tool gives the result, offer the hook, not the feature.
3. **Prefer integration to absorption.** Connecting to a mail service is not the same as becoming a mail client.
4. **Split the pull request.** "While I was there" additions get their own change and their own reason.
5. **When you add, look for something to retire.** Removing a feature breaks its users, so plan it with `hyrums-law`.

## Examples, both ways

- **Grew into it:** Grammarly bought the mail client Superhuman in 2025 and took its name for the whole suite.
- **Grew and withdrew:** Notion launched a mail app in April 2025 and announced in June 2026 that it would close its inbox that September, because more than half of its users managed mail without opening it. The integration stays; the absorbed application goes.

## Limits

- A feature inside the purpose is not creep, however large it is.
- A bug fix does not fire this law just because it touches several files.
- Users asking for something is evidence of a need, not of the place where it belongs.

## Key questions to surface

1. Do people live here or call this?
2. Could this live outside, and what hook would make that possible?
3. What does it cost everyone who never uses it: load time, attack surface, settings?
4. Who owns it in two years?

Sources: [Zawinski's page](https://www.jwz.org/hacks/), [Jargon File](http://www.catb.org/jargon/html/Z/Zawinskis-Law.html), [Grammarly to Superhuman](https://www.grammarly.com/blog/company/announcing-company-rebrand-to-superhuman/), [Notion Mail closing](https://arstechnica.com/gadgets/2026/06/notion-killing-skiff-influenced-email-app-since-most-users-use-ai-agents-instead/)
