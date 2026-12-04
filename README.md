# TaxPulse Global — canonical development

Product calculator: `public/rebuild/`; build: `node scripts/build-rebuild.mjs`; portable mirror: `node scripts/build-hatchable-preview.mjs`. No production approval or automated deployment. See PHASE1-CONSOLIDATION.md and docs/phase1-consolidation.md. Legacy main at `archive/pre-consolidation-2026-12-04` retains original evidence and release tooling; scheduled legacy workflows use its exact pinned commit. Historical research notes below are not current product claims.

# TaxPulse Global — greenfield Stage 1
Independent market-validation prototype. No previous source, dependencies, database schema, credentials, or statutory rates are reused. Legacy history remains in the parent commit for audit; this tree is a replacement, not a production cutover.

## Run
Node.js 22+, no installed runtime dependencies.
```sh
npm test
npm run dev
```
Open http://127.0.0.1:8787. Targeted entry links use ?market=IN&experiment=reserve (market IN/US/GB; experiment career/reserve/mobility). Local preview deliberately disables analytics; all three workflows remain functional. Numbers are supplied by the visitor, calculated in integer minor units, and never transmitted. No statutory liability, currency exchange, advice, filing or payment functionality is claimed.

## Isolated hosted study
Use a separate Cloudflare Worker and D1 database, not any legacy resource. Review current provider quotas and budget first. With an authorized Wrangler installation, create a new D1 database, copy wrangler.example.jsonc to wrangler.jsonc, insert the actual database ID, apply migration remotely, set a high-entropy STUDY_ADMIN_TOKEN via Wrangler secret, configure an isolated preview route, and deploy with STUDY_ENABLED=false. The example is intentionally non-deployable until configured. Verify authenticated report access, cross-origin rejection, data deletion, migration, backup/restore, cron cleanup, consent, accessibility and abuse controls. Configure provider-side rate limits on /api/event and /api/erase before setting STUDY_ENABLED=true and redeploying. Do not route the legacy domain or enable collection before these checks. GET /api/report requires Bearer token and returns aggregated counts. Do not expose tokens to the browser. No credentials committed.

## Stage gate
See research/evidence.json and research/protocol.md. No genuine user measurements or search-volume estimates are available yet; a flagship product and launch jurisdiction remain undecided. The existing production version must be inventoried, backed up and retired separately after acceptance; do not delete user data or change legacy services from this branch.

## Static preview
Deploy `public/` only. The static API status file deliberately disables collection; no Worker or database is invoked. `/research.html` imports an aggregate report locally to review sample gates, without sending data. `_headers` applies CSP and noindex to static preview. Do not enable live analytics until the configured isolated Worker, budget and abuse controls are verified. See `research/market-assessment.md` for updated desk research.

## Zero-new-infrastructure volunteer pilot
The optional response download is available after each calculation. Research participants can share the JSON file with an inviting researcher; /research.html imports and summarizes volunteer responses locally. It is not live event analytics. No automated publication, payment or email collection. See research/pilot-plan.md and research/search-demand.json. Browser checks run on GitHub Actions; manual hosted checks may use TEST_BASE_URL with scripts/browser-check.mjs after installing the pinned test-only Playwright dependency.

## Campaign traffic
Nine noindex campaign pages use a manually enabled optional Cloudflare Web Analytics beacon on landing pages only. It is not loaded on financial-entry pages. Site registration confirmed; beacon delivery still requires live verification. Cloudflare Web Analytics is free; no Worker or D1 collection has been activated. View traffic in the Cloudflare Web Analytics dashboard. The public beacon token is a site identifier, not an administration credential.

## Private pilot storage
The isolated D1 database has migrations 0001 and 0002 applied. It is disabled for public events by default. Use only authorized private D1 access for controlled pilot imports; validate with public/pilot.mjs, hash the UUID before storage, use parameterized inserts, reject conflicting duplicates, delete on request, purge after 60 days. No public endpoint or cron is enabled. See research/operations-2026-12-01.md.

## Stage 2 foundation
See docs/stage2-architecture.md. Public /workspace.html provides client-side cash-flow scenarios and explicit export. Platform API and migrations/platform are independent and disabled by default; platform.wrangler.example.jsonc requires actual deployment configuration. No statutory calculation or public account activation. Run npm test and node scripts/market-review.mjs. Stage 1 remains operational.

## Stage 2/3 acceptance candidate
Private invite-only session login and draft England 2026–27 statutory module. No public deployment or approved statutory computation. See docs/stage3-candidate.md. Run npm test and node scripts/source-watch.mjs (external official sources, read-only).

Stage 3 draft now includes narrow BR withholding, a private tax-aware scenario adapter, signed review eligibility gate and a bounded scheduled monitor. No public tax outputs or public account enrollment. See docs/stage3-candidate.md.
