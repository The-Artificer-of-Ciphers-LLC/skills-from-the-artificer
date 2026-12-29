---
name: zawinskis-law
description: >-
  Apply Zawinski's Law when a product, tool, or change grows past its purpose, such as feature creep, extra
  integrations, a CLI becoming a platform, or adding chat or mail. Trigger on "should we add messaging?", "every app
  becomes a platform", and "why does this tool do so much?". For work that grows to fill available time, use
  parkinsons-law.
---

# Zawinski's Law

> "Every program attempts to expand until it can read mail. Those programs which cannot so expand are replaced by ones which can."
> — Jamie Zawinski, mid-1990s, as the "Law of Software Envelopment". A similar joke about programs at MIT appeared on Usenet in 1989.

## The core idea

People quote the first sentence as a warning about bloat. The second sentence matters equally: new tools replace programs that **do not** grow.

In 2020, [Zawinski stated](https://en.wikipedia.org/wiki/Jamie_Zawinski) that he meant platforms. Users spend all day inside some applications, so they ask those applications to handle every daily task. That pressure is real, and refusing it can lose users. Do not ask whether a change is feature creep. Instead, ask this question: **do people live in this product, or do they call it as a tool?**

| | A place where people live | A tool that people or programs call |
|---|---|---|
| Examples | Editor, browser, chat, notes | CLI, library, script, build step, hook |
| Growth | Expected; plan it deliberately | Usually a mistake |
| Action | Offer a plugin or API seam. Assign each addition an owner, a switch, and its own load cost | Keep the tool small. Provide clean input and output so callers can combine it |

## How to apply it

1. **State the purpose in one sentence.** Verify whether the change serves that sentence or starts a new one.
2. **Ask whether a caller can run it outside.** If another tool can use this output, offer a hook.
3. **Prefer integration over absorption.** Connecting to a mail service differs from becoming a mail client.
4. **Split the pull request.** Give unrelated additions their own change and their own justification.
5. **Retire an existing feature when you add one.** Removing a feature breaks its users, so plan the removal with `hyrums-law`.

## Examples, both ways

- **Expanded into a suite:** Grammarly bought the mail client Superhuman in 2025 and adopted its name for the entire suite.
- **Expanded and withdrew:** Notion launched a mail app in April 2025 and announced in June 2026 that it would close its inbox that September. More than half of Notion users managed mail without opening the inbox. The integration remains, while the absorbed application ends.

## Limits

- A feature inside the core purpose is not creep, regardless of its size.
- A bug fix does not trigger this law simply because it modifies several files.
- User requests prove that a need exists, not that the feature belongs inside this product.

## Key questions to surface

1. Do people live in this product, or do they call it?
2. Can this capability live outside, and which hook enables that integration?
3. What does this addition cost users who never use it, including load time, attack surface, and settings?
4. Who owns this feature two years from now?

Sources: [Zawinski's page](https://www.jwz.org/hacks/), [Jargon File](http://www.catb.org/jargon/html/Z/Zawinskis-Law.html), [Grammarly to Superhuman](https://www.grammarly.com/blog/company/announcing-company-rebrand-to-superhuman/), [Notion Mail closing](https://arstechnica.com/gadgets/2026/06/notion-killing-skiff-influenced-email-app-since-most-users-use-ai-agents-instead/)
