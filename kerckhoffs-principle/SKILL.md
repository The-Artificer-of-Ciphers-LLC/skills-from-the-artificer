---
name: kerckhoffs-principle
description: >-
  Apply Kerckhoffs's Principle when a design's safety depends on something unknown: a hidden URL, an undocumented flag, a
  secret algorithm, a system prompt, or a guard an agent can read. Trigger on "security through obscurity", "nobody knows
  about it", "we keep the algorithm secret", "is an unlisted admin URL good enough?", homegrown encryption, and secret
  placement. For a full vulnerability review, use a security review instead.
---

# Kerckhoffs's Principle

> "The system must not require secrecy and can be stolen by the enemy without causing trouble."
> — Auguste Kerckhoffs, *La cryptographie militaire*, January 1883 (translated by Fabien Petitcolas)

The common phrase "secure even if everything about the system, except the key, is public knowledge" is a modern paraphrase. Claude Shannon's version (1949) states: assume "that the enemy knows the system being used".

## The core idea

Assume the attacker has your source code, your diagrams, and your documentation. The attacker lacks only the **key**: something small, specific, and easy to replace. If knowledge of how the system works is enough to break it, the design is the secret. You cannot rotate a design.

Bruce Schneier's working rule: count the secrets, keep them few, and treat anything that must stay secret as part of the key. Give every secret proper storage, access control, and rotation.

## Where it goes wrong today

- **Hidden paths and flags:** anyone who reads the code, traffic, or logs can find an undocumented endpoint, bypass file, or debug header. That includes AI agents that work in the repository.
- **System prompts:** OWASP (LLM07:2025) states that a system prompt is not a secret and not a security control. Put authorization in code.
- **Keys in shipped code:** treat a key in an app bundle or repository as public. Strong encryption does not protect an exposed key.
- **Secret algorithms:** TETRA police and infrastructure radio kept its ciphers under NDA for over 20 years. Researchers reverse-engineered them and reported in July 2023 that one cipher cut its 80-bit key to a weakness breakable on consumer hardware in minutes.

## How to apply it

1. **Test against disclosure:** if publishing this file breaks security, move protection to a key, permission check, or server.
2. **Use public, reviewed algorithms** through a well-known library. Use Argon2id for passwords; OWASP keeps bcrypt for legacy systems.
3. **Make the key replaceable.** Track where the key lives, who can read it, and how you rotate it today.
4. **Make the algorithm replaceable:** NIST deprecates RSA and elliptic-curve cryptography after 2030, disallowing them after 2035 (IR 8547, October 2026).
5. **Keep the system usable.** Kerckhoffs also required a system that is easy to operate. Users bypass a system that blocks normal work.

## Limits

- The test is "would it survive disclosure?", not "disclose it". You do not need to publish internal architecture.
- Obscurity is acceptable as an extra layer that reduces noise. It fails as the only layer: every unlisted endpoint still needs authentication.
- A good key does not save a bad protocol. Implementation and key handling fail more often than ciphers.
- Openness enables review. It does not guarantee that anyone reviewed the code (see `linuss-law`).

## Key questions to surface

1. If an attacker reads this code, what can they do that they cannot do now?
2. What exactly is secret here, and can we replace it within an hour?
3. Can the entity under guard also edit or read the guard?
4. Do we rely on a standard algorithm and library, or on a custom design?

Sources: [Kerckhoffs 1883](https://www.petitcolas.net/kerckhoffs), [Schneier 2002](https://www.schneier.com/crypto-gram/archives/2002/0515.html), [OWASP LLM07](https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/), [TETRA:BURST](https://www.midnightblue.nl/research/tetraburst), [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final)
