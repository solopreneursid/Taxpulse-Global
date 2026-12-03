# TaxPulse calculator-first rebuild — Phase 1 candidate

The product is a simple mobile-first global tax calculator, not a financial planning dashboard. Preserve existing financial tools and existing deployment while the replacement is accepted. Use one income field, clear country and tax-year scope, instant local results, optional assumptions and bracket breakdown, no account, no third-party requests, no persisted salary input.

## Development preview
Run Node 22+ with npm test and npm run dev. Open /tax-calculator.html. The existing homepage, sitemap and service worker remain unchanged. After installing the repository's browser-test dependency and Chromium, run node scripts/tax-calculator-browser-check.mjs against the running preview. This is a draft, not a public statutory release. A noindex header is not authentication; do not promote the branch preview to a public production route.

## Scope
England resident, full-year ordinary employment income, UK tax year 2026–27 only. Candidate snapshot uses HMRC https://www.gov.uk/income-tax-rates, checked 2026-12-03. This is annual income tax, not PAYE withholding or take-home salary. Excludes other income, pensions, reliefs, NI and student loans. Monthly amount assumes 12 equal months. Penny rounding is an estimate; personal allowance taper uses integer minor units. No independent statutory approval claimed. Existing signed release eligibility gate remains mandatory. The separate frontend candidate calculation must be reconciled with the existing statutory engine before production to avoid two authoritative implementations.

## Regulatory updates
The existing source-watch script checks bounded GOV.UK source content digests. It observes changes but cannot validate new legislation or publish rules. Next: establish archived baselines and official-source mappings per jurisdiction; separate enacted/future/proposed rules; normalize approved rule snapshots and enforce schema, dates, signatures, independent review, regression fixtures and rollback. Auto-publish only machine-verifiable changes within approved policies. Quarantine new calculation logic, conflicting sources and unavailable evidence. Never silently fall back to stale or unapproved rates. No new paid services, credentials or automatic production deployment authorized.

## Release acceptance
Run full existing test suite and browser checks at 320, 390, 768 and 1280 px. Validate accessibility and current statutory source independently, reconcile engine, verify hosted preview and handle existing service-worker caches before changing the homepage. Add production source/last-verified metadata and verified jurisdiction selector. Retain historical snapshots; refuse unsupported years. Expand salary/NI, VAT/GST and additional countries only after equivalent verification. The live homepage is not replaced by this candidate.
