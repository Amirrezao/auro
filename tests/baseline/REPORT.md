# Baseline measurements

Lab numbers from the built site, fonts blocked, software rendering. Compare against later runs, not against the field.

## Lighthouse

| Form | Page | Perf | A11y | Best practice | SEO | FCP ms | LCP ms | TBT ms | CLS | Weight kB |
|---|---|---|---|---|---|---|---|---|---|---|
| mobile | / | 79 | 96 | 100 | 100 | 1534 | 5137 | 151 | 0 | 1437.3 |
| mobile | collection/ | 85 | 95 | 100 | 100 | 1531 | 4236 | 8 | 0 | 1102.1 |
| mobile | piece/solenne/ | 96 | 96 | 100 | 100 | 2198 | 2198 | 70 | 0 | 610.5 |
| mobile | bespoke/ | 97 | 94 | 100 | 100 | 1681 | 2326 | 25 | 0 | 230.1 |
| mobile | checkout/ | 99 | 93 | 100 | 63 | 1386 | 2050 | 0 | 0 | 179.3 |
| desktop | / | 100 | 96 | 100 | 100 | 433 | 433 | 0 | 0.001 | 1437.3 |
| desktop | collection/ | 99 | 95 | 100 | 100 | 433 | 1026 | 0 | 0.001 | 1102.1 |
| desktop | piece/solenne/ | 99 | 96 | 100 | 100 | 436 | 884 | 0 | 0.001 | 610.5 |
| desktop | bespoke/ | 100 | 94 | 100 | 100 | 556 | 556 | 0 | 0 | 230.1 |
| desktop | checkout/ | 100 | 93 | 100 | 63 | 392 | 475 | 0 | 0.001 | 179.3 |

## What Lighthouse flags

- /: mainthread-work-breakdown (0), color-contrast (0), unused-css-rules (0), unused-javascript (0), cache-insight (0), image-delivery-insight (0), network-dependency-tree-insight (0), render-blocking-insight (0), largest-contentful-paint (0.24), unsized-images (0.5), document-latency-insight (0.5), interactive (0.69)
- collection/: color-contrast (0), heading-order (0), unused-css-rules (0), cache-insight (0), image-delivery-insight (0), lcp-discovery-insight (0), network-dependency-tree-insight (0), render-blocking-insight (0), largest-contentful-paint (0.43), unused-javascript (0.5), document-latency-insight (0.5), interactive (0.8)
- piece/solenne/: mainthread-work-breakdown (0), color-contrast (0), unused-css-rules (0), unused-javascript (0), cache-insight (0), network-dependency-tree-insight (0), render-blocking-insight (0), unsized-images (0.5), document-latency-insight (0.5), image-delivery-insight (0.5), first-contentful-paint (0.78)
- bespoke/: color-contrast (0), heading-order (0), unused-css-rules (0), unused-javascript (0), cache-insight (0), network-dependency-tree-insight (0), render-blocking-insight (0), document-latency-insight (0.5)
- checkout/: color-contrast (0), heading-order (0), unused-css-rules (0), unused-javascript (0), is-crawlable (0), cache-insight (0), network-dependency-tree-insight (0), render-blocking-insight (0), document-latency-insight (0.5)

## Device matrix (all pages per device)

| Device | Worst LCP ms | Worst CLS | Long tasks | Heaviest page kB | Pages with sideways scroll | Targets under 24px | Pages with errors |
|---|---|---|---|---|---|---|---|
| iphone-se | 748 | 0 | 9 | 1433.7 | 0 | 79 | 0 |
| iphone-15 | 716 | 0 | 6 | 1433.7 | 0 | 79 | 0 |
| pixel-8 | 680 | 0 | 5 | 1433.7 | 0 | 79 | 0 |
| galaxy-s24 | 684 | 0 | 3 | 1433.7 | 0 | 79 | 0 |
| ipad-pro-11 | 732 | 0 | 8 | 1433.7 | 0 | 52 | 0 |
| laptop | 664 | 0 | 9 | 1433.7 | 0 | 52 | 0 |
| desktop | 672 | 0.003 | 10 | 1433.7 | 0 | 52 | 0 |
