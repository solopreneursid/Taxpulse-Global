# GST Review: private acceptance candidate

This is a pre-filing document comparison. It does not access the GST portal, submit a return, verify the source's signature/checksum, or decide tax credit eligibility. The production release is not enabled. Readiness tests and built-in examples are synthetic, not firm sign-off.

## Run a review

1. Open **GST Review**. Choose one recipient GSTIN and reporting period (YYYY-MM or MMYYYY). Use the document JSON downloaded as described in the [GST portal's GSTR-2B guide](https://tutorial.gst.gov.in/userguide/returns/Manual_gstr2b.htm). If downloaded as a ZIP, extract it on an authorized machine first. Start with a single statement, not paginated pieces or a summary.
2. Compare it with a one-document-per-row purchase register in CSV/TSV, or with a second statement JSON for the same scope. Enter zero in unused CSV tax fields rather than leaving them blank. Map recipient GSTIN and reporting period if present; otherwise the report records that the operator declared the purchase register scope.
3. Inspect **Exceptions** and **Import and coverage issues** before exporting. Rejected rows use physical CSV line numbers or a 0-based JSON pointer. A non-empty unsupported section is listed as excluded; its records are not represented in totals. A malformed container, ambiguous header, invalid file encoding or mismatched scope blocks the run.
4. Export the review CSV locally. It contains source file names and exact-byte SHA-256 fingerprints, the rule version, source counts and totals, plus every accepted source position, including every duplicate. Keep it on an authorized device. In spreadsheets, import identifier columns as text to preserve leading zeroes; the export is a review report, not a statutory upload template.

## Coverage and limits

- Supported document sections: B2B invoices, B2B invoice amendments, credit/debit notes, and note amendments (`b2b`, `b2ba`, `cdnr`, `cdnra`). Amendments are manual review against books. Revision mode compares like sections and shows changes to original references and selected portal-reported fields without deciding what those fields mean for credit eligibility.
- A unique exact key requires supplier GSTIN, document kind and document number. Dates, gross value, taxable value, IGST, CGST, SGST/UTGST and cess are checked separately. No fuzzy merging, rounding tolerance, matching across currencies, credit-note sign changes or netting. Totals preserve signs as supplied. Optional tax components omitted by the supported JSON item shape are zero; unsupported tax containers are rejected. Compare totals independently before relying on a result. A rejected row with a readable document identity holds related records for manual review, rather than showing an automatic match or a missing record.
- JSON accepts document containers and amount shapes represented by the [provider’s published sample structure](https://docs.enriched-api.vayana.com/routes/basic/gstn/apis/returns/Gstr-Download-Lite-Api/gstr-2b/). This is implementation evidence, not a portal conformance claim. Excel is not directly imported; use the portal JSON and export the purchase register as CSV or TSV. Imports, ISD, e-commerce, reversals and unknown sections remain outside this release. An absent section is not verified as complete merely because it did not occur in the file.
- Up to **24 MiB and 50,000 documents per file**, plus JSON depth/detail safeguards. The generic Bulk CSV workflow retains its separate limits. File contents, hashes and results are held in session memory; clear the workflow or leave the view to terminate the worker. Exported copies persist wherever the operator saves them.

## Release gates

| Gate | Evidence needed | Status |
| --- | --- | --- |
| Automated correctness and coverage | Expected outputs checked for exact amounts, scope errors, credit/debit notes, amendments, duplicate/partial/malformed records and source lineage | Built into readiness tests |
| Native format and accounting accuracy | Independently checked portal downloads and matching accounting exports, covering 10 authorized and redacted client-periods across 2–3 CA firms | Pending partner data and qualified review |
| Capacity and privacy | Prove expected volume on supported office laptops; verify requests and storage on the hosted target; review security and resolve serious findings | Week 2 engineering checks recorded below; office device and production host sign-off pending |
| Pilot value | Parallel close, no false automatic matches or silently lost rows, median review-time target 30% lower | Pending pilot |
| Production cutover | Approved scope and privacy notice, health checks, support ownership, rollback rehearsal and founder approval | Not authorized for public launch |

For the pilot, use a common redaction mapping on both files and preserve types, dates, sign, precision, identifiers with leading zeroes and duplicate structure. Keep originals under the firm's control. Record scope, accepted/rejected counts, supplied totals, independently expected outcomes, reviewed exceptions and baseline/TaxPulse elapsed times. Do not send client files through email or ordinary support tickets.

## Week 1 handoff: named accounting export

For the **Dynamics 365 Purchase Register (B2B CSV)** preset, open the India Purchase Register report described in [Microsoft's export instructions](https://learn.microsoft.com/en-us/dynamics365/finance/localizations/india/apac-ind-gst-new-gstr-offline-tool-anx1-purchase-register#purchase-register-report-data). Save its purchase-register sheet as UTF‑8 CSV if your export is Excel. Keep invoice numbers as text so leading zeroes survive export. Select the preset in GST Review; other CSV formats still use the manual mapper.

The preset reads the documented headings and can locate the header below the report's recipient GSTIN, financial year and tax-period cells shown in [Microsoft's published report example](https://learn.microsoft.com/en-us/dynamics365/finance/localizations/media/new-offline-tool-009.png). It checks supplied scope, validates the total-tax column against the four tax components, and retains physical CSV lines. Only regular B2B invoices on both sides are compared with this preset. Unsupported rows are shown with their source positions. The layout does not provide gross invoice value, so TaxPulse reports **Compared fields agree; gross not checked**, never a full match. Use manual column mapping when you have a register that includes gross values and supported credit/debit notes.

### Week 1 acceptance checks

- Import GSTR-2B JSON and one purchase-register CSV for the same entity and period.
- Detect differences and missing sides, preserve duplicate records, and make bad or unsupported rows visible.
- Compare earlier and revised GST JSONs; expand **Before and after** on changed rows for exact field values.
- Export a reviewer CSV with positions, exact source hashes, coverage and comparison rule version.
- Verify the named preset against a synthetic fixture based on the publicly documented export headings and preamble. A current authorized, redacted export pair is still required for independent compatibility and accounting validation before live use.


## Week 2: correctness, data handling and desktop capacity

### Acceptance evidence (2026-12-12 UTC)

| Check | Result |
| --- | --- |
| Hand-calculated books control | Invented valid, rejected and out-of-scope records; accepted document gross ₹277.370003 vs ₹249.050003, IGST ₹38.32 vs ₹34.00; each accepted position accounted for and all six money columns checked. Signed credit/debit values, combined line items, same invoice number from different suppliers, shifted tax components, manual amendment, and both missing sides exercised. |
| Revised statement control | Original reference, gross and IGST changes reported separately. A readable identity on a rejected row prevents a false match or missing-side result; rejected balances are not silently netted. |
| Full capacity in desktop Chrome 156/Linux | 50,000 records per file at 23,700,100 and 25,100,152 bytes. 49,500 exact matches, 500 seeded differences, no rejects. 2.043 seconds for the Worker review, 0.732 seconds to prepare CSV, measured once in the cloud QA browser. Passed paging, local download, clear, navigate-away, and rejection of a file one byte over the limit. This is not a device/SLA claim. |
| GST data handling in the browser | Exercised synthetic file selection, book comparison, revision and export. Observed no non-asset page resource requests or app console events; local/session storage contents and cookies, database/cache registrations and service worker registrations were unchanged. Closing GST Review removed local file selections and rendered results. No client files used. |
| Network and data boundaries | No app API, third-party scripts, analytics, support submission or persistent storage in the GST module graph. Automated graph tripwire plus embedded CSP blocks page connections, form sends and external scripts. Preview server and deployable header file apply CSP to the Worker response too; verify headers on the exact production host before public use. Hosting providers can still see ordinary page and asset requests. Downloads persist where saved. |
| Independent validation | Technical checks against manually calculated fictional data are complete. Portal export compatibility, accounting correctness on real files, and typical accounting-office device performance still need the redacted pilot. |

### Supported limit

Use a current desktop browser. The GST tool enforces **both** 50,000 records and 24 MiB for each input (whichever comes first); extra JSON detail limits apply. Large files from slower devices may still need a smaller scope. Split books data by entity or reporting period only when you have the corresponding complete statement for each scope. Do not pass partial JSON pieces off as a complete monthly statement. Limits for the separate generic Bulk CSV tool are not GST limits.

### Applicable security controls

Used [OWASP ASVS 5.0](https://asvs.owasp.org/) as a checklist reference, not an ASVS level, certification or penetration test. Covered input validation and fail-closed scope and parse checks, frontend resource restrictions, HTML/text and CSV output handling, bounded processing, and local data protection. This is a static review tool: API auth, application sessions, database controls and payment controls do not apply to this GST flow. Host sign-in and logs are platform controls, not app claims. On the launch target verify HTTPS, security headers for HTML and workers, no data-bearing egress, support instructions, and owner/pilot access and rollback. Do not send real files, report screenshots, or exported CSVs to ordinary support. Use non-sensitive diagnostics such as version, device/browser, input format and sizes.

### Reproduce

- `npm run test:readiness` covers the exact data oracle, hard limits and local-only module graph.
- For browser QA, use `node readiness/scripts/prepare-gst-browser-qa.mjs <new-private-local-qa-directory>`. Serve its `dist/` through a **local-only** static preview, open GST Review, and select **Run Week 2 browser checks**. The harness uses invented files, runs the actual GST Worker and UI, and is never included in the release build. Test CSV downloads may be created locally.
