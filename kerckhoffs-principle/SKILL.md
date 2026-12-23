---
name: kerckhoffs-principle
description: >-
  Apply Kerckhoffs's Principle when a design's safety rests on something being unknown: a hidden URL, an undocumented flag, a
  secret algorithm, a system prompt, a guard an agent could read. Trigger on "security through obscurity", "nobody knows about
  it", "we keep the algorithm secret", "is an unlisted admin URL good enough?", homegrown encryption, and where to put a
  secret. For a full vulnerability review, use a security review instead.
---

# Kerckhoffs's Principle

> "The system must not require secrecy and can be stolen by the enemy without causing trouble."
> — Auguste Kerckhoffs, *La cryptographie militaire*, January 1883 (translated by Fabien Petitcolas)

The common "secure even if everything about the system, except the key, is public knowledge" is a modern paraphrase. Claude Shannon's version (1949): assume "that the enemy knows the system being used".

## The core idea

Assume the attacker has your source code, your diagrams and your documentation. The only thing they lack is the **key**: something small, specific and easy to replace. If learning how the system works is enough to break it, then the design is the secret, and you cannot rotate a design.

Bruce Schneier's working version: count the secrets, keep them few, and treat anything that must stay secret as part of the key, with storage, access control and rotation.

## Where it goes wrong today

- **Hidden paths and flags.** An undocumented endpoint, a bypass file or a debug header is found by anyone who can read the code, the traffic or the logs. That includes AI agents working in the repository.
- **System prompts.** OWASP (LLM07:2025) says that a system prompt is not a secret and not a security control. Put authorization in code.
- **Keys in shipped code.** Treat a key in an app bundle or a repository as public. Strong encryption does not help.
- **Secret algorithms.** TETRA police and infrastructure radio kept its ciphers under NDA for over 20 years. Researchers who reverse-engineered them reported in July 2023 that one cut its 80-bit key to something breakable on consumer hardware in minutes.

## How to apply it

1. **Publish it in your head.** If posting this file would break security, move the protection into a key, a permission check or a server the caller cannot edit.
2. **Use public, reviewed algorithms** through a well-known library. For passwords use Argon2id; OWASP keeps bcrypt for legacy systems.
3. **Make the key replaceable.** Know where it lives, who can read it, and how you rotate it today.
4. **Make the algorithm replaceable too.** NIST deprecates RSA and elliptic-curve cryptography after 2030 and disallows them after 2035 (IR 8547, October 2026), in favor of post-quantum algorithms.
5. **Keep it usable.** Kerckhoffs also asked for a system that is easy to operate. People go around one that is not.

## Limits

- The test is "would it survive disclosure?", not "disclose it". You need not publish your internal architecture.
- Obscurity is fine as an extra layer that cuts noise. It fails as the only layer: every unlisted endpoint still needs authentication.
- A good key does not save a bad protocol. Implementation and key handling break more often than ciphers.
- Being open makes review possible. It does not mean that anyone reviewed it (see `linuss-law`).

## Key questions to surface

1. If an attacker read this code, what could they do that they cannot do now?
2. What exactly is secret here, and can we change it within an hour?
3. Can the thing being guarded also edit or read the guard?
4. Are we relying on a standard algorithm and library, or on something of our own?

Sources: [Kerckhoffs 1883](https://www.petitcolas.net/kerckhoffs), [Schneier 2002](https://www.schneier.com/crypto-gram/archives/2002/0515.html), [OWASP LLM07](https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/), [TETRA:BURST](https://www.midnightblue.nl/research/tetraburst), [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final)
