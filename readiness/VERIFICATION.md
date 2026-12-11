# Readiness verification

This suite covers the new browser-local workspace. It neither authorizes the legacy statutory calculator nor validates a live filing.

| Workflow | Verified fixture / invariant |
| --- | --- |
| Dashboard and evidence | Built-in fictional organizations; exact date checks, current windows, evidence references required for readiness, and refusal of invalid backups. |
| Compare Records | Existing sample CSVs distinguish unique matches, duplicates, wrong currencies, missing rows and differing amounts. Formula-like fields are neutralized in exported spreadsheets. |
| Review Replay | Two versions of fictional data: A100 goes from INR 10,000 to INR 9,500; B201 disappears; C309 is added. Exact decimal delta, rich source references, and re-review only when a relevant record changes. |
| Payout Explainer | PAY-101 source rows roll up to INR 8,705 versus a supplied INR 8,700 bank credit. Distinct same-price transactions are distinguished by provided transaction references. Currency and duplicates cannot silently pass. |
| Close Rollover | Existing fictional checklist becomes an open obligation in a new period; dates must be supplied, no references or completed checks carry over, and duplicates are rejected as a batch. |
| Invoice Response Inbox | Synthetic response CSV: repeated IR-105 rows are both flagged, code R42 requires mapping, and export includes the original status, source line and reviewer note. |
| Asset verification | Direct HTTP entry point, module content types, offline build checksums, no legacy API/route or write access. |

Run `npm run test:readiness` and `npm run build:readiness`. No test requests government, taxpayer, bank or payment-provider data. Keep provider-native imports, filing, statutory advice, identity-based signing and central organization accounts out of this preview.
