# GST Review: private acceptance candidate

This is a pre-filing document comparison. It does not access the GST portal, submit a return, verify the source's signature/checksum, or decide tax credit eligibility. The production release is not enabled. Readiness tests and built-in examples are synthetic, not firm sign-off.

## Run a review

1. Open **GST Review**. Choose one recipient GSTIN and reporting period (YYYY-MM or MMYYYY). Use the document JSON downloaded as described in the [GST portal's GSTR-2B guide](https://tutorial.gst.gov.in/userguide/returns/Manual_gstr2b.htm). If downloaded as a ZIP, extract it on an authorized machine first. Start with a single statement, not paginated pieces or a summary.
2. Compare it with a one-document-per-row purchase register in CSV/TSV, or with a second statement JSON for the same scope. Enter zero in unused CSV tax fields rather than leaving them blank. Map recipient GSTIN and reporting period if present; otherwise the report records that the operator declared the purchase register scope.
3. Inspect **Exceptions** and **Import and coverage issues** before exporting. Rejected rows use physical CSV line numbers or a 0-based JSON pointer. A non-empty unsupported section is listed as excluded; its records are not represented in totals. A malformed container, ambiguous header, invalid file encoding or mismatched scope blocks the run.
4. Export the review CSV locally. It contains source file names and exact-byte SHA-256 fingerprints, the rule version, source counts and totals, plus every accepted source position, including every duplicate. Keep it on an authorized device. In spreadsheets, import identifier columns as text to preserve leading zeroes; the export is a review report, not a statutory upload template.

## Coverage and limits

- Supported document sections: B2B invoices, B2B invoice amendments, credit/debit notes, and note amendments (`b2b`, `b2ba`, `cdnr`, `cdnra`). Amendments are manual review against books. Revision mode compares like sections and shows changes to original references and selected portal-reported fields without deciding what those fields mean for credit eligibility.
- A unique exact key requires supplier GSTIN, document kind and document number. Dates, gross value, taxable value, IGST, CGST, SGST/UTGST and cess are checked separately. No fuzzy merging, rounding tolerance, matching across currencies, credit-note sign changes or netting. Totals preserve signs as supplied. Optional tax components omitted by the supported JSON item shape are zero; unsupported tax containers are rejected. Compare totals independently before relying on a result.
- JSON accepts document containers and amount shapes represented by the [provider’s published sample structure](https://docs.enriched-api.vayana.com/routes/basic/gstn/apis/returns/Gstr-Download-Lite-Api/gstr-2b/). This is implementation evidence, not a portal conformance claim. Excel is not directly imported; use the portal JSON and export the purchase register as CSV or TSV. Imports, ISD, e-commerce, reversals and unknown sections remain outside this release. An absent section is not verified as complete merely because it did not occur in the file.
- Up to **24 MiB and 50,000 documents per file**, plus JSON depth/detail safeguards. The generic Bulk CSV workflow retains its separate limits. File contents, hashes and results are held in session memory; clear the workflow or leave the view to terminate the worker. Exported copies persist wherever the operator saves them.

## Release gates

| Gate | Evidence needed | Status |
| --- | --- | --- |
| Automated correctness and coverage | Expected outputs checked for exact amounts, scope errors, credit/debit notes, amendments, duplicate/partial/malformed records and source lineage | Built into readiness tests |
| Native format and accounting accuracy | Independently checked portal downloads and matching accounting exports, covering 10 authorized and redacted client-periods across 2–3 CA firms | Pending partner data and qualified review |
| Capacity and privacy | Prove expected volume on supported office laptops; verify requests and storage on the hosted target; review security and resolve serious findings | Cloud synthetic checks are not office-device or independent assurance |
| Pilot value | Parallel close, no false automatic matches or silently lost rows, median review-time target 30% lower | Pending pilot |
| Production cutover | Approved scope and privacy notice, health checks, support ownership, rollback rehearsal and founder approval | Not authorized for public launch |

For the pilot, use a common redaction mapping on both files and preserve types, dates, sign, precision, identifiers with leading zeroes and duplicate structure. Keep originals under the firm's control. Record scope, accepted/rejected counts, supplied totals, independently expected outcomes, reviewed exceptions and baseline/TaxPulse elapsed times. Do not send client files through email or ordinary support tickets.
