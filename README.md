# TaxPulse Global

**Current product:** a tax-readiness workspace for accountants and finance teams. Organize client work, compare supplied records, explain payout exceptions, and export a traceable review pack before filing elsewhere.

The new product lives in [readiness/app](readiness/app). Existing calculators, statutory-review evidence, deployment workflows, open pull requests and account/payment code remain isolated and historical. The [pre-cutover archive](https://github.com/solopreneursid/Taxpulse-Global/tree/archive/pre-readiness-cutover-2026-12-11) preserves their exact former entry point and includes the previous README. This repository migration does not change any domain or publish the legacy calculators.

## Run and verify

Requires Node.js 22+. The new workspace has no runtime or test package dependencies.

```sh
npm start                 # New workspace at http://127.0.0.1:8787
npm run test:readiness    # Readiness tests only
npm run build:readiness   # Standalone preview in dist-readiness/
npm test                  # Full suite, including unchanged legacy code
```

The historical development command, `npm run dev`, remains unchanged for compatibility with existing legacy checks. Use `npm start` or `npm run dev:readiness` for the new product. The local server is for development on an approved computer, not production hosting.

## What works

- **Readiness dashboard:** organizations, manually entered dates, evidence checklists, readiness validation, and a filterable work queue.
- **Bulk CSV:** reconcile two source files using configurable column maps, exact amount comparison, and paged results in a local background worker. See [large-file limits and verification](readiness/BULK-CSV.md).
- **Compare Records:** exact comparison of two standardized CSV files; reports missing, mismatched and ambiguous records with source positions.
- **Review Replay:** compare two revisions for the same organization and period. Flag changes, record a disposition, and export the result with source positions and optional file hashes. A file hash proves which bytes were compared, not official provenance.
- **Payout Explainer:** compare supplied settlement and bank records using exact amounts, reference and currency. No tax determination, exchange-rate lookup, proof of deposit, or live provider connection.
- **Close Rollover:** copy obligation structure and evidence requirements into a new period. Enter new dates yourself. Prior decisions, evidence references, completion checks and deadline sources stay in the old period.
- **Invoice Response Inbox:** triage a normalized invoice response CSV. Preserve supplied reasons and source lines, flag unknown statuses and repeated references, and export a review queue. No official code interpretation or resubmission.
- **Use-case Lab:** worked examples and the sources behind each workflow.
- **Handoff and backups:** print review packets, export CSV, and export or validate a JSON workspace backup.

## Source data and release boundaries

Use only authorized files on a trusted device. The regression tests exercise the same fictional cases included in the UI and additional edge cases; they are not customer validation or statutory acceptance. Bulk CSV files stay in browser memory and are not stored on the site. Local workspace records are not an encrypted vault. Do not share exported data outside your authorized workflow. Review Replay and Payout Explainer notes are session-only unless exported.

The static preview build has no database, background jobs, portal credentials, tax rules or live payments. No connector or accountant advice is bundled. Do not switch a live route or activate legacy tax calculations based on these checks. Keep the legacy deployment and the new private preview separate until a rollback and release review is complete.

See [readiness verification notes](readiness/VERIFICATION.md) for coverage, sample inputs and remaining limits.
