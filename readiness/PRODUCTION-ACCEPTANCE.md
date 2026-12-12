# TaxPulse Global: production acceptance for pre-filing review

**Status: release candidate only.** Workflow-specific qualification is still open. Existing public review scope and its redacted-file guard may ship reliability updates without activating additional capabilities. The
release target is pre-filing review, not tax advice, statutory
calculation, filing, or automatic submission. Retain all six country packs.
Qualify a named workflow and a named export format at a time, not a country
as a whole. Other jurisdictions can still use the generic planning tools.

## Complete customer journey

1. Start a blank workspace and add an organization and a period.
2. Import the two named exports for a supported jurisdiction. The app must
   reject or clearly surface bad scope, missing columns and ambiguity.
3. Resolve exceptions against their source records. Explain unsupported checks.
4. Download a review packet that an accountant can use and reproduce.
5. Save and reopen the workspace; recover it in a different browser from a
   passphrase-protected backup. Store any downloaded review files separately.

The working copy remains browser-local and unencrypted by the app. A backup
covers organizations, obligations, evidence checklist metadata and notes; it
does not include source files, analysis results or any cloud history. Profiles,
shared editing, payments and automatic tax filing are not implied by a
successful beta or by this release candidate.

## Acceptance by workflow

| Track | Intended review | Independent evidence still needed |
| --- | --- | --- |
| India | GSTR-2B vs purchase register; revision comparison | Authorized native GST and named accounting export, independently checked matches, adjustments and exclusions |
| UK | VAT boxes vs an independent workpaper | Authorized native accounting export and completed VAT workpaper, including adjustments and invalid/wrong period controls |
| UAE | VAT201 supplied boxes 12–14 vs workpaper | Authorized report and workpaper with practitioner-checked expectations |
| Australia | BAS G1/1A/1B vs workpaper | Authorized report and workpaper with practitioner-checked expectations |
| France | E-invoice response status vs sales snapshot | Authorized export pair from a named provider with independently expected lifecycle cases |
| US | California, Texas, New York, Florida separately | Authorized records for each offered state/scope, independently expected direct, marketplace and refund cases |

Use authorized redacted historical files, with expected results written down
by a practitioner before the app runs. Do not put client records, backup
passphrases or screenshots containing real data in GitHub or support tickets.
Record build, provider, export format, cases, aggregate counts and approver
separately. No incorrectly auto-matched records, silent row loss, unexplained
totals or unresolved privacy/data-loss issues are acceptable. Time the entire
process, including prep, corrections and handoff; speed can't substitute for
correctness.

## Common technical gates

- **Recovery:** test backup creation, backup tampering/wrong passphrase, restore
  in a fresh browser, cancellation, storage failure and stale tabs. The prior
  asset and local copy must remain usable if replacement fails. Reload any old
  version tabs before testing concurrent editing, because old beta scripts do
  not use the lock. Legacy JSON can still be restored; old beta versions cannot
  read the new encrypted files.
- **Privacy:** no source files, passphrases, tax values or notes leave the
  browser. Verify network behavior of the hosted artifact, including rejected
  imports, cancellation, errors and export. Document what the browser can
  retain and what users must not enter. Before allowing sensitive data,
  complete practitioner-approved handling and an independent security review.
- **Device and limits:** test Chrome, Firefox and Safari where supported;
  desktop and mobile on representative customer devices. Publish reliable
  limits per workflow; a synthetic stress case is not a customer-device result.
- **Operations:** get exact source + artifact digests into the release record,
  test the staged artifact, verify a working and monitored support route, rehearse
  rollback, and verify the unchanged beta until the release gates pass.
  Production activation requires named, workflow-specific approval. Do not
  loosen the public beta guard using fixture-only or automated evidence.

## Recovery format

Files ending in .taxpulse contain version 1 JSON with a random 16-byte salt,
random 12-byte AES-GCM IV and authenticated ciphertext. The non-exportable key
is derived from an exact case-sensitive passphrase in Web Crypto via
PBKDF2-HMAC-SHA-256 (600,000 iterations). There is no password recovery or server
copy. Failed validation or authentication does not replace local data.
For detailed QA see the automated recovery tests and Chromium smoke test in
this repository. See [MDN Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
and [OWASP Cryptographic Storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
for the underlying primitives; the implementation is not independently audited.
