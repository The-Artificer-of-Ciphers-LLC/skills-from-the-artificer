---
name: cunninghams-law
description: >-
  Apply Cunningham's Law when wording a request for feedback, an answer, or a correction: a forum or Slack question, a pull
  request description, or an RFC. Trigger on "nobody is answering my question", "how should I word this?", "I want feedback on
  this", or "how do I get people to respond?". Converts an open question into an honest best guess that is easy to correct.
  Never posts statements known to be false.
---

# Cunningham's Law

> "The best way to get the right answer on the Internet is not to ask a question, it's to post the wrong answer."
> — Steven McGeady, 2010, who named it after Ward Cunningham

Cunningham denies the quote: "I never suggested asking questions by posting wrong answers. This is a misquote that disproves itself by propagating through the internet as Cunningham's Law."

## The core idea

Correcting a concrete claim is easier than answering from a blank slate. However, posting a deliberate falsehood is harmful. Readers may believe it, search indexes preserve it, and it damages your credibility or someone else's reputation.

Keep the concreteness and drop the falsehood. Post your honest best guess, state your confidence, and state what would prove it wrong.

## How to write a request

1. **State your guess:** one specific, verifiable claim.
2. **State your confidence:** for example, "I think", "approximately 70% sure", or "I have not verified this".
3. **Summarize what you checked** in one line.
4. **Ask a direct question** with a question mark, addressed to a named person or group.

| Instead of | Write |
|---|---|
| "Does anyone know how our Redis persistence is set up?" | "I think staging runs append-only mode (`appendonly yes`), based on the template. @platform, is that right, and does production match?" |
| "Thoughts on the design?" | "I chose one queue per tenant to isolate noisy neighbors. The risk is queue count at 10,000 tenants. Is that a real problem?" |
| "What should we do about flaky tests?" | "Proposal: quarantine after three failures, with an owner and a two-week limit. What does this break?" |

In a pull request, state the decision you are least confident about and the alternatives you rejected. That gives reviewers a concrete point to evaluate.

## What the evidence says

Evidence is limited and mixed. In a study of 282 people posting variants of one request on Facebook, **questions** received a response 88% of the time and **statements** 76%. Short posts and a named audience improved response rates (Teevan et al., 2011). That study did not test wrong answers. One [reporter](https://theoutline.com/post/8084/i-spent-a-week-being-wrong-online) who spent a week posting wrong claims online was mostly ignored.

## Limits

- **Do not apply this to an AI model.** Models exhibit sycophancy toward user assertions. In a 2023 study, a wrong hint cut one model's accuracy by up to 27% and barely moved another. Ask neutrally and omit your guess.
- A confident guess anchors human readers. When you want independent views, collect them first and share your guess afterward.
- When readers might act on a wrong claim immediately (incidents, security, medicine, money, or production changes), verify first or ask a plain question.
- If your guess turns out to be wrong, edit the original post so the error does not persist.

## Key questions to surface

1. What is my honest best guess, and how confident am I?
2. What evidence would change my mind?
3. Who specifically can answer, and did I name them?
4. If nobody replies and someone trusts this claim, what happens?

Sources: [McGeady, New York Times](https://archive.nytimes.com/schott.blogs.nytimes.com/2010/05/31/jurisimprudence/), [Cunningham's denial (video)](https://www.youtube.com/watch?v=fclyQt6R5Dc), [Teevan et al.](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/et_techreport.pdf), [Sharma et al. on sycophancy](https://arxiv.org/abs/2310.13548)
