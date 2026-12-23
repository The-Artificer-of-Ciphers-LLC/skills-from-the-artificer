---
name: cunninghams-law
description: >-
  Apply Cunningham's Law when wording a request for feedback, an answer or a correction: a forum or Slack question, a pull
  request description, an RFC. Trigger on "nobody is answering my question", "how should I word this?", "I want feedback on
  this", "how do I get people to respond?". Turns an open question into an honest best guess that is easy to correct. Never
  posts something known to be false.
---

# Cunningham's Law

> "The best way to get the right answer on the Internet is not to ask a question, it's to post the wrong answer."
> — Steven McGeady, 2010, who named it after Ward Cunningham

Cunningham denies it: "I never suggested asking questions by posting wrong answers. This is a misquote that disproves itself by propagating through the internet as Cunningham's Law."

## The core idea

It is easier to correct something concrete than to answer from nothing. That part is useful. Posting a falsehood on purpose is not: someone may believe it, it stays searchable, and it costs you trust, or it costs the person whose name you are writing under.

So keep the concreteness and drop the lie: **post your honest best guess, say how sure you are, and say what would prove it wrong.**

## How to write it

1. **The guess:** one specific claim that can be checked.
2. **The confidence:** "I think", "about 70% sure", "I have not checked".
3. **What you tried or read**, in a line.
4. **The question**, with a real question mark, to a named person or group.

| Instead of | Write |
|---|---|
| "Does anyone know how our Redis persistence is set up?" | "I think staging runs append-only mode (`appendonly yes`), but I have only read the template. @platform, is that right, and does production match?" |
| "Thoughts on the design?" | "I chose one queue per tenant because of noisy neighbors. The weak point is the number of queues at 10,000 tenants. Is that a real problem?" |
| "What should we do about flaky tests?" | "Proposal: quarantine after three failures, with an owner and a two-week limit. What does this break?" |

In a pull request, state the decision you are least sure of and what you rejected. That gives reviewers something concrete to answer.

## What the evidence says

It is thin, and part of it points the other way. In a study of 282 people posting variants of one request on Facebook, **questions** got a response 88% of the time and **statements** 76%. Short posts and a named audience did better (Teevan et al., 2011). It did not test wrong answers. One [reporter](https://theoutline.com/post/8084/i-spent-a-week-being-wrong-online) who spent a week being wrong online was mostly ignored.

## Limits

- **Do not aim it at an AI model.** Models can lean towards what you assert. In a 2023 study a wrong hint cut one model's accuracy by up to 27% and barely moved another. Ask neutrally and leave your guess out.
- A confident guess anchors people. When you want independent views, collect them first and show yours after.
- Where a wrong statement could be acted on at once (incidents, security, medicine, money, a production change), check first or ask a plain question.
- If your guess was wrong, edit the original so that the wrong version does not live on.

## Key questions to surface

1. What is my honest best guess, and how sure am I?
2. What would change my mind?
3. Who exactly can answer, and did I name them?
4. If nobody replies and somebody believes this, what happens?

Sources: [McGeady, New York Times](https://archive.nytimes.com/schott.blogs.nytimes.com/2010/05/31/jurisimprudence/), [Cunningham's denial (video)](https://www.youtube.com/watch?v=fclyQt6R5Dc), [Teevan et al.](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/et_techreport.pdf), [Sharma et al. on sycophancy](https://arxiv.org/abs/2310.13548)
