---
name: moores-law
description: >-
  Apply Moore's Law when a plan assumes hardware or cloud capacity gets faster or cheaper: capacity budgets, "hardware will
  catch up", "memory gets cheaper every year", "CI runners will be faster by then", or "cloud keeps getting cheaper". Splits
  the claim by resource, because CPU, memory, storage, and AI chips move in different directions. Use wirths-law for bloat.
---

# Moore's Law

> "The complexity for minimum component costs has increased at a rate of roughly a factor of two per year."
> — Gordon Moore, "Cramming more components onto integrated circuits", *Electronics*, 19 April 1965

## The core idea

Moore's sentence is about **cost**: how many components a chip should hold for each component to be cheapest. In 1975, he changed the pace to a doubling about every two years. The often-quoted "18 months" was an Intel colleague's estimate of performance, not Moore's.

It never promised faster programs, and it no longer promises cheaper transistors. Density still grows, yet transistor cost stayed roughly flat since about 2012, according to a Google talk [reported by Tom's Hardware](https://www.tomshardware.com/tech-industry/manufacturing/chips-arent-getting-cheaper-the-cost-per-transistor-stopped-dropping-a-decade-ago-at-28nm). Not everyone agrees. Ask "**which resource, at what price, by when?**" instead of "is it dead?"

## State of play (December 2026: verify before relying on it)

| Resource | Direction |
|---|---|
| Single-thread CPU speed | Nearly flat: about 3% a year by 2015, against 52% a year around 1990 |
| Transistor cost | Roughly flat |
| DRAM | **Rising steeply.** Contract prices rose 45 to 50% in Q4 2025 and 93 to 98% in Q1 2026. TrendForce forecast more rises for every later quarter of 2026, smaller ones in 2027, and falling prices in 2028 |
| SSD (NAND) | Forecast to rise steeply through 2026, then [fall during 2027](https://www.trendforce.com/presscenter/news/20261119-13314.html) |
| Cloud VMs | Mixed. [OVHcloud](https://blog.ovhcloud.com/en/posts/pricing-evolution-of-public-cloud-bare-metal-and-vps-at-ovhcloud/) and Hetzner raised prices in 2026; AWS list prices for existing types [mostly held](https://costpulse.io/aws-price-changes/amazon-elastic-compute-cloud/) |
| AI chips | Still improving: about 1.5 times the performance per dollar each year |
| A fixed level of LLM quality | Falling fast, mostly through better models and competition, not hardware |

## How to apply it

1. **Name the limiting resource:** single-core CPU, memory, disk, network, or GPU. A forecast about "compute" is not usable.
2. **Budget at today's price.** Include a case where the price rises, especially for memory-heavy designs.
3. **Calculate the math.** Four times the memory on a flat budget requires a 75% price drop. Over five years, 3% annual growth gives 1.16 times speed; a two-year doubling gives 5.7 times.
4. **Record any price-drop trigger:** write "enable when a 2 TB node costs under X." Until then, ship for today's price.
5. **Compare cost per unit of work:** a newer instance can cost more per hour yet cost less per task.
6. **Optimize software first.** You control index size, disk tiering, and algorithm choice.

## Limits

- Long trends hide long pauses. Even AI chip gains came in bursts.
- More cores help only parallel work. Clock speeds stopped rising as Dennard scaling (constant power per unit area) faded, from the mid-2000s to about 2012.
- "It was impossible five years ago" can hold true for reasons other than hardware.

## Key questions to surface

1. Which resource is the limit, and how has its price changed in the last two years?
2. What happens to this plan if that price doubles?
3. Does the design work, perhaps smaller, on hardware we can buy today?
4. Who checks the assumption again, and when?

Sources: [Moore 1965](https://www.computerhistory.org/semiconductor/assets/media/classic-papers-pdfs/Moore_1965_Article.pdf), [Hennessy and Patterson](https://cacm.acm.org/research/a-new-golden-age-for-computer-architecture/), TrendForce on DRAM ([Q4 2025](https://www.trendforce.com/presscenter/news/20260226-12937.html), [Q1 2026](https://www.trendforce.com/presscenter/news/20260601-13070.html), [outlook](https://www.trendforce.com/presscenter/news/20261127-13327.html)), [Epoch AI](https://epoch.ai/data-insights/chip-performance-per-dollar)
