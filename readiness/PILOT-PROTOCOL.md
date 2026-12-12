# TaxPulse Global: Week 3–4 pilot protocol

**Status: preparation only.** No practice is enrolled and no live data has been received. This protocol compares a preparation workflow with the firm's usual process. It does not file, amend or pay a return, determine tax treatment or provide assurance that a return is correct.

## 1. Authorize one case before collecting anything

Complete this in the firm's own system. Do not include the firm's identity or this approval record in shared pilot results.

- Firm approval reference: `____` · named data owner: `____` · authorized operator and independent checking practitioner: `____`
- Case code: `____` · country and workflow: `____` · agreed period, entity scope and file formats: `____`
- Approved device, verified TaxPulse build and browser profile: `____` · local pilot retention/deletion date and owner: `____`
- Tick before a run: [ ] the firm verified its right to use the selected records and obtained any permissions it requires; [ ] the firm approved sanitized inputs and local processing; [ ] only aggregate results may be shared unless separately authorized; [ ] no portal credentials or live filing/payment are involved.

If authorization, safe redaction, local device isolation or the scope cannot be confirmed, mark the case **Blocked**. Use the bundled synthetic demo instead. The pilot staff must never ask a client to upload originals, sign in to a tax portal for the pilot team or grant access to client records.

## 2. Prepare the two exact inputs

| Path | Input A | Input B | Match the scope before measuring |
| --- | --- | --- | --- |
| **India: GST Review / books comparison (INR)** | One complete, document-level **GSTR-2B UTF-8 JSON** for the same recipient GSTIN and period; a firm-authorized operator downloads it from GST Portal and locally extracts the JSON if bundled in a ZIP. No Excel-only, summary-only or partial statement. | One **purchase-register UTF-8 CSV/TSV** with one row per document from the same recipient and period. For manual mapping retain supplier, type (`INV`, `CRN`, `DBN`), document number/date, gross and taxable amounts, IGST, CGST, SGST/UTGST and cess. Map recipient/period where present. Enter zero only for confirmed unused tax components. | Record the period (`YYYY-MM` or `MMYYYY`), snapshot/time, covered categories and exclusions. The supported named **Dynamics 365 Purchase Register (B2B CSV)** preset compares regular B2B fields only and cannot check gross invoice value. If testing revision mode, use earlier and revised JSON snapshots for the same recipient/period and record them as a separate comparison. A match does not establish credit eligibility. |
| **UK: Country Review / VAT workpaper (GBP)** | **Left:** independent accountant's VAT workpaper, mapped into the TaxPulse UTF-8 CSV/TSV template with columns `reference,amount` and one source value per supplied `BOX1`–`BOX9`. | **Right:** Excel export of the saved **Xero UK VAT Return snapshot**, same organization and period, kept in firm custody. Map its reported totals to a second `reference,amount` CSV/TSV unless the pinned build has a specifically named workbook import; if it does, use a new sanitized values-only `.xlsx` and record which path ran. Do not use a custom date transaction report or assume a portal CSV; that report is not the return snapshot and may omit late claims. | Record exact VAT period, same entity/group and selected basis/scheme, reported adjustments, conventions and covered boxes. Preserve supplied values, including explicit zero, and never copy one side into the other or infer a missing box. Native workbook compatibility remains unverified until tested with approved representative files. |

See [GST Review limits and exclusions](GST-REVIEW.md) and [Country Review limits](COUNTRY-REVIEW.md). At intake, verify file type, complete scope and that either import path is actually offered by the pinned build. The authorities' download formats are not an app compatibility promise. Record the source provider/report version, sheet or document section, file-check result, and transformations privately. Keep originals in the firm. Include preparation in the measurement. Never use an export from this pilot for filing.

The [GST Portal GSTR-2B FAQ](https://tutorial.gst.gov.in/userguide/returns/FAQ_gstr2b.htm) documents Excel/JSON download options. [Xero](https://central.xero.com/0/article/The-VAT-Return) documents exporting a return to Excel or PDF, and [HMRC VAT Notice 700/12](https://www.gov.uk/guidance/how-to-fill-in-and-submit-your-vat-return-vat-notice-70012) defines the VAT boxes. The pilot takes prepared figures and does not decide how to fill those boxes.

## 3. Make a safe, irreversible redacted copy

1. Work inside the firm's approved environment. Keep originals, access credentials, raw/reversible mappings and the inspection notes with the firm. Start a **new** CSV/JSON/XLSX containing only required fields; do not mask text in a copy with colouring, hidden columns or a black box.
2. Replace identifiers with random, case-specific tokens. Use identical replacements for matching source references within the same case. India needs fictitious, parser-shaped GSTINs, matched consistently in the selector, JSON and purchase register; preserve supplier distinctions and applicable original references on credit/debit notes and amendments. Verify replacements are not real identifiers. Never send the lookup or make tokens directly reversible from the old text. Preserve intentionally repeated references, leading zeroes/stable types and the distinction between blank and explicit zero.
3. Drop or replace names, addresses, registration numbers (GSTIN/VAT registration), tax references, email, phone, bank/payment details, URLs, free text, filenames and organisation metadata. Examine dates, exact figures and uncommon transaction patterns for indirect identification; if the firm cannot make the case safely anonymous without breaking the comparison, use explicitly synthetic data. If amount/date transformation is needed, apply it consistently across both sources without breaking period membership, duplicate relationships, totals or known mismatches; independently recompute the expected result on the sanitized pair.
4. For workbooks, write values into fresh supported sheets, not formulas referencing original workbooks. Remove hidden rows/sheets not intentionally in scope, comments, tracked changes, external links, named ranges, document properties, attachments, images and macros. Audit the **saved** file and its metadata. Record numbers of in-scope, excluded and invalid rows, and explain every deliberate exclusion.
5. A second person opens the saved pair, searches for original identifiers and checks ordinary re-identification risks. Record their approval before import. Use an approved dedicated browser/profile with no cloud sync for pilot records. If any sensitive data gets imported accidentally, stop immediately and follow the firm's incident process before resuming. See the [ICO guidance on effective anonymisation](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/how-do-we-ensure-anonymisation-is-effective/) for why removing names alone is insufficient.

## 4. Run a blind comparison, then check the evidence

**Week 3:** On the pinned build, run a synthetic clean case plus deliberate exceptions for both paths. Use a separately identified authorized calibration case for each path to settle source mapping and instructions, then lock both before running blind holdouts wherever feasible. Do not count calibration or synthetic runs toward the blind value measure. Include clean and exception-heavy real cases, where approved. The revised India and UK pilot targets **10 authorized, redacted client-periods across 2–3 accounting firms** (aim for five per market). Use different periods for calibration and holdout when feasible. Each pack must earn its own qualification. Report what was covered, actual counts and limitations. If a small sample or a single practice is all that can be secured, report preliminary results rather than declaring the gate passed.

1. **Freeze the expected answer:** The checking practitioner records row counts per input, scoped totals per field/box, expected pairings/unmatched/ambiguous groups and any unsupported inputs before looking at the app result. Preserve their dated private answer key. For UK, record the expected value from each source and each box difference. For India, record original and redacted counts before matching and which cases are unresolved. The app operator does not see the answer key.
2. **Run the comparison:** The firm runs TaxPulse in its own approved browser; the pilot team never receives the case files. Use the same sanitized pair in both workflows. Start timing before required file preparation, including locating and selecting inputs, converting formats, mapping columns, import repairs/retries, variance triage, review and producing the final accepted report. Include redaction in both if needed for the same trial and log it separately; do not charge the baseline for app-only prep or exclude app-only prep from the app total. Record active minutes and waiting time separately. Have different operators run the methods when feasible, or alternate the first method across cases; do not use an already completed reconciliation as the second method's shortcut. Use normal firm process as baseline, not a deliberately weaker one.
3. **Verify results:** Reconcile input counts to accepted plus explicitly excluded/rejected rows. Review every automatic match against the answer key and account for every in-scope row or box in the export. Confirm money fields in the correct currency and compare outputs to the frozen expected totals. Label ambiguous rows as review needed, never as failures just for being ambiguous. Open/reload the reports as a practitioner would. No silent overwrites; note every re-import and correction.
4. **Keep support safe:** Support gets only build ID, case code, sanitized error type, steps, counts and synthetic reproduction. No private columns, screenshots of live data, raw logs, client names, exports, credential requests or recordings. If a necessary bug cannot be reproduced on synthetic data, the firm investigates locally; pause the case rather than transfer live inputs. Confirm cleanup of downloads, saved browser data, temporary files and pilot copies on the scheduled date, without deleting firm's original records.

**Week 4:** Close findings on the same settings. Repeat corrected tests and record old/new builds; do not replace the failed attempt or cherry-pick successful reruns. Ask authorized volunteers whether they would use the tool again for another period, and separately record whether a firm made a paid commitment and repeated the workflow. No outreach, billing or enrollments are authorized by this document.

## 5. Record status and decide whether to continue

| Status | Meaning |
| --- | --- |
| Not started | No run attempted. |
| Blocked | An authorization, privacy, access or source-format prerequisite is not satisfied; report the reason. |
| Completed, needs review | App and baseline ran; independent evidence check is pending or disagrees. A result with expected clearly flagged exceptions can later pass. |
| Verified | Independent practitioner confirmed all scoped results and evidence; no disqualifying incident or loss. |
| Failed | A wrong match, silent row/box loss, serious security/data loss, incorrect output, or clear reproduction of another disqualifying issue occurred. Preserve the result. |
| Out of scope | Input/scheme/workflow outside the published slice; record why and count it separately. |

**Hard gates:** Zero wrong automatic matches and zero silent lost or duplicated rows/boxes across the tested cases. Zero serious exposure, security or data-loss incidents. Each reported total and row/box disposition is independently traceable; unsupported files are explicitly rejected. Pause on any hard-gate failure and retry fixes on a separate build. No pilot gate authorizes real filing or a public launch.

**Adoption measures:** Aim for **at least 30% median per-case time saved** across comparable verified real cases on the measured active workflow, including prep. For each paired case with baseline greater than zero, report `100 × (baseline minutes − app minutes) / baseline minutes`; retain negative savings, and report sample size by country, all blocked/failed cases, both medians and wait time. Do not combine synthetic data with the paid adoption denominator. Record separately: repeat interest; next period agreed; payment or concrete paid commitment independently verified; paid repeat completed. One actual paid repeat is stronger evidence than a quote, free use, test payment or a verbal yes. Never enter payer details in shared results.

## Copyable results workbook

Copy these headers into three separate local tables. Share only partner-approved aggregates, pseudonymous case codes and safe defect summaries.

~~~csv
case_code,market,workflow,pilot_build,case_kind,calibration_or_holdout,entity_period_scope_checked,authorized_y_n,status,block_reason,input_a_format,input_b_format,a_rows,b_rows,in_scope_rows_or_boxes,explicitly_excluded_or_rejected,expected_exact,expected_diff,expected_ambiguous,expected_unmatched,wrong_auto_matches,silent_missing_or_duplicate_items,serious_incident_y_n,source_totals_checked_y_n,output_reviewed_y_n,baseline_prep_min,baseline_review_export_min,app_prep_min,app_review_export_min,baseline_total_active_min,app_total_active_min,baseline_wait_min,app_wait_min,saved_pct,evidence_ref,cleanup_confirmed_y_n
~~~

~~~csv
case_code,pilot_build,issue_code,severity,expected_behavior,observed_behavior,synthetic_repro_ref,status,fix_build,verified_by_role
~~~

~~~csv
practice_code,market,case_count_attempted,case_count_verified,repeat_interest,repeat_period_agreed,paid_commitment_verified,paid_repeat_completed,evidence_ref
~~~

**Firm-only evidence checklist:** authorization and redaction approval; two sanitized input files and scoped transformation notes; independently frozen expected cases, counts and totals; both timed activity logs; final reviewed export and discrepancy notes; pinned build and correction history; incident/cleanup status; permission-safe record of any paid repeat. In shared reports use references, not client records, monetary transaction values or access links.
