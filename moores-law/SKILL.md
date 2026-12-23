---
name: moores-law
description: >-
  Apply Moore's Law when a plan assumes that hardware or cloud capacity gets faster or cheaper: capacity budgets, "hardware
  will catch up", "memory gets cheaper every year", "CI runners will be faster by then", "cloud keeps getting cheaper". Splits
  the claim by resource, because CPU, memory, storage and AI chips now move in different directions. For software bloat use
  wirths-law.
---

# Moore's Law

> "The complexity for minimum component costs has increased at a rate of roughly a factor of two per year."
> — Gordon Moore, "Cramming more components onto integrated circuits", *Electronics*, 19 April 1965

## The core idea

Moore's sentence is about **cost**: how many components a chip should hold for each to be cheapest. In 1975 he changed the pace to a doubling about every two years. The often quoted "18 months" was an Intel colleague's estimate of performance, not Moore's.

It never promised faster programs, and it no longer promises cheaper transistors. Density still grows, but cost per transistor has been roughly flat since about 2012, according to a Google engineer's 2023 talk [as reported by Tom's Hardware](https://www.tomshardware.com/tech-industry/manufacturing/chips-arent-getting-cheaper-the-cost-per-transistor-stopped-dropping-a-decade-ago-at-28nm); not everyone agrees. So the useful question is not "is it dead?" but "**which resource, at what price, by when?**"

## State of play (December 2026: check again before you rely on it)

| Resource | Direction |
|---|---|
| Single-thread CPU speed | Nearly flat: about 3% a year by 2015, against 52% a year around 1990 |
| Transistor cost | Roughly flat |
| DRAM | **Rising steeply.** Contract prices rose 45 to 50% in Q4 2025 and 93 to 98% in Q1 2026. TrendForce forecast more rises for every later quarter of 2026, smaller ones in 2027, and falling prices in 2028 |
| SSD (NAND) | Forecast to rise steeply through 2026, then to [fall during 2027](https://www.trendforce.com/presscenter/news/20261119-13314.html) |
| Cloud VMs | Mixed. [OVHcloud](https://blog.ovhcloud.com/en/posts/pricing-evolution-of-public-cloud-bare-metal-and-vps-at-ovhcloud/) and Hetzner raised prices in 2026; AWS list prices for existing types [mostly held](https://costpulse.io/aws-price-changes/amazon-elastic-compute-cloud/) |
| AI chips | Still improving: about 1.5 times the performance per dollar each year |
| A fixed level of LLM quality | Falling fast, mostly through better models and competition, not hardware |

## How to apply it

1. **Name the resource** that limits the feature: CPU on one core, memory, disk, network, GPU. A forecast about "compute" is not usable.
2. **Budget at today's price.** Add a case where the price goes up, above all for memory-heavy designs.
3. **Do the arithmetic.** Four times the memory on a flat budget needs a 75% price fall. Over five years, 3% a year gives 1.16 times the speed; a true two-year doubling gives 5.7 times.
4. **If the plan needs a fall, write down the trigger:** "we enable this when a 2 TB node costs under X". Until then, ship what works at today's price.
5. **Compare cost per unit of work, not per hour.** A newer instance type can cost more and still be cheaper, or simply cost more.
6. **Try the software side first.** A smaller index, a tier on disk or a better algorithm is under your control.

## Limits

- Long trends hide long pauses. Even AI chip gains came in bursts.
- More cores help only work that runs in parallel. Clock speeds stopped rising as Dennard scaling (constant power for a given chip area) faded, from the mid-2000s to about 2012.
- "It was impossible five years ago" can be true for reasons other than hardware.

## Key questions to surface

1. Which resource is the limit, and what has its price done in the last two years?
2. What happens to this plan if that price doubles?
3. Does the design work, perhaps smaller, on hardware we can buy today?
4. Who checks the assumption again, and when?

Sources: [Moore 1965](https://www.computerhistory.org/semiconductor/assets/media/classic-papers-pdfs/Moore_1965_Article.pdf), [Hennessy and Patterson](https://cacm.acm.org/research/a-new-golden-age-for-computer-architecture/), TrendForce on DRAM ([Q4 2025](https://www.trendforce.com/presscenter/news/20260226-12937.html), [Q1 2026](https://www.trendforce.com/presscenter/news/20260601-13070.html), [outlook](https://www.trendforce.com/presscenter/news/20261127-13327.html)), [Epoch AI](https://epoch.ai/data-insights/chip-performance-per-dollar)
